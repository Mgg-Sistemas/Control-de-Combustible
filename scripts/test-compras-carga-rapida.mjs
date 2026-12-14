/*
 * ⚡ OPTIMIZACIÓN DE CARGA RÁPIDA EN COMPRAS Y CUENTAS POR PAGAR (10-dic-2026).
 *
 * Verifica:
 * 1. Caché en memoria (`tableCache.ts`):
 *    - Claves deterministas por tabla + select + orderBy + ascending.
 *    - Almacenamiento y recuperación (`getCachedTableRows` / `setCachedTableRows`) con límite LRU seguro.
 *    - Invalidación selectiva por tabla o global (`invalidateTableCache`).
 *    - Deduplicación de consultas simultáneas en vuelo (`dedupeInFlightTableFetch`) y liberación tras terminar o fallar.
 * 2. Integración de `tableCache` en `useTable.ts` y caché de tasas del día en `bcv.ts`.
 * 3. Carga perezosa de `detail` en `ExpandableCard` (`ui.tsx`, `RequerimientoTab.tsx`, `CuentasScreen.tsx`, `ServiciosTab.tsx`).
 * 4. Bitácora `audit_log` bajo demanda (eliminada la descarga bloqueante inicial de 3.000 filas con `changes` al abrir Requerimientos y Por Pagar; consultada por `row_id` al abrir `TimelineExpedienteBox`).
 * 5. Selección liviana de columnas de `employees` en `SolicitudesCompraTab.tsx`, desmontaje de modales cerrados en `ComprasScreen.tsx` y paginado visual de 50 tarjetas en `CuentasScreen.tsx`.
 *
 *   node scripts/test-compras-carga-rapida.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

require.extensions['.ts'] = (m, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
  }).outputText;
  m._compile(out, filename);
};

const {
  buildTableCacheKey,
  getCachedTableRows,
  getCachedTableRowsCompatible,
  setCachedTableRows,
  invalidateTableCache,
  dedupeInFlightTableFetch,
} = require(path.join(ROOT, 'src/lib/tableCache.ts'));
const { resolverEmpresaDeCuenta } = require(path.join(ROOT, 'src/lib/cuentasEmpresa.ts'));
const { resolverCondicionesYNotaCuenta, resolverInfoMetodoPagoPorPagar } = require(path.join(ROOT, 'src/lib/cuentasPago.ts'));
const { resolverDesgloseMaquinasDeCuenta } = require(path.join(ROOT, 'src/lib/serviciosManoObra.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const ok = (name, cond, detail) => {
  if (cond) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}${detail !== undefined ? ` (${JSON.stringify(detail)})` : ''}`);
  }
};

// ── 1. Pruebas unitarias de `tableCache.ts` ───────────────────────────────────
invalidateTableCache();

const k1 = buildTableCacheKey('suppliers', { select: '  * ', orderBy: 'name', ascending: true });
const k2 = buildTableCacheKey('suppliers', { select: '*', orderBy: 'name' });
const k3 = buildTableCacheKey('suppliers', { select: 'id, name', orderBy: 'name' });
const k4 = buildTableCacheKey('suppliers', { select: '*', orderBy: 'name', ascending: false });

ok('buildTableCacheKey normaliza espacios y valores por defecto', k1 === k2);
ok('buildTableCacheKey diferencia columnas seleccionadas distintas', k1 !== k3);
ok('buildTableCacheKey diferencia orden ascendente vs descendente', k1 !== k4);

ok('getCachedTableRows devuelve null cuando no hay caché', getCachedTableRows(k1) === null);
setCachedTableRows(k1, [{ id: 's1', name: 'PROVEEDOR A' }]);
setCachedTableRows(k3, [{ id: 's1', name: 'PROVEEDOR A' }]);
setCachedTableRows(buildTableCacheKey('companies'), [{ id: 'c1', name: 'GOLDEN TOUCH' }]);

ok('getCachedTableRows devuelve las filas guardadas', getCachedTableRows(k1)?.length === 1 && getCachedTableRows(k1)[0].id === 's1');

invalidateTableCache('suppliers');
ok('invalidateTableCache(tabla) limpia solo las variantes de esa tabla', getCachedTableRows(k1) === null && getCachedTableRows(k3) === null);
ok('invalidateTableCache(tabla) conserva otras tablas intactas', getCachedTableRows(buildTableCacheKey('companies'))?.length === 1);

// Límite LRU seguro (80 entradas)
invalidateTableCache();
for (let i = 0; i < 90; i++) {
  setCachedTableRows(`tbl_${i}::*::id::asc`, [{ id: i }]);
}
ok('LRU descarta las entradas más viejas al superar 80 tablas', getCachedTableRows('tbl_0::*::id::asc') === null && getCachedTableRows('tbl_89::*::id::asc')?.[0]?.id === 89);

// Deduplicación en vuelo
let llamadasRed = 0;
const fetchSimulado = () =>
  new Promise((resolve) => {
    llamadasRed += 1;
    setTimeout(() => resolve([{ id: 'req-1' }]), 20);
  });

const [rA, rB, rC] = await Promise.all([
  dedupeInFlightTableFetch('reqs::*', fetchSimulado),
  dedupeInFlightTableFetch('reqs::*', fetchSimulado),
  dedupeInFlightTableFetch('reqs::*', fetchSimulado),
]);
ok('dedupeInFlightTableFetch ejecuta 1 sola llamada de red para 3 consumidores simultáneos', llamadasRed === 1 && rA.length === 1 && rB === rA && rC === rA);

// Una vez resuelta la petición en vuelo, un refetch posterior vuelve a consultar fresco
await dedupeInFlightTableFetch('reqs::*', fetchSimulado);
ok('dedupeInFlightTableFetch libera la llave al terminar para permitir refetch fresco', llamadasRed === 2);

// Si falla una petición en vuelo, también libera la llave para poder reintentar
let intentosFallo = 0;
try {
  await dedupeInFlightTableFetch('err::*', async () => {
    intentosFallo += 1;
    throw new Error('fallo temporal');
  });
} catch {}
const recup = await dedupeInFlightTableFetch('err::*', async () => {
  intentosFallo += 1;
  return ['ok'];
});
ok('dedupeInFlightTableFetch libera la llave tras un error permitiendo recuperación', intentosFallo === 2 && recup[0] === 'ok');

// ── 2. Verificaciones estructurales en hooks y pantallas de Compras ───────────
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const srcUseTable = leer('src/hooks/useTable.ts');
ok('useTable integra getCachedTableRows, setCachedTableRows y dedupeInFlightTableFetch', srcUseTable.includes('getCachedTableRows') && srcUseTable.includes('setCachedTableRows') && srcUseTable.includes('dedupeInFlightTableFetch'));

const srcBcv = leer('src/lib/bcv.ts');
ok('bcv.ts cachea y deduplica la tasa BCV del día', srcBcv.includes('cachedRateHoy') && srcBcv.includes('inFlightEnsureRate') && srcBcv.includes('cachedTasasHoy'));

const srcUi = leer('src/components/ui.tsx');
ok('ExpandableCard soporta detail perezoso como función (() => ReactNode)', srcUi.includes("typeof detail === 'function' ? detail() : detail"));

const srcSol = leer('src/screens/SolicitudesCompraTab.tsx');
ok('SolicitudesCompraTab consulta solo columnas livianas de employees (id, department, grupo)', srcSol.includes("select: 'id, department, grupo'"));

const srcCompras = leer('src/screens/ComprasScreen.tsx');
ok('ComprasScreen monta ReporteComprasModal e InteligenciaFlotaModal solo cuando están abiertos', srcCompras.includes('{modalReporte ? <ReporteComprasModal') && srcCompras.includes('{modalInteligenciaFlota ? <InteligenciaFlotaModal'));

const srcReq = leer('src/screens/RequerimientoTab.tsx');
ok('RequerimientoTab ya NO descarga 3.000 filas de audit_log al montar', !srcReq.includes('.limit(3000)') && srcReq.includes('asegurarAuditLogsReq'));
ok('RequerimientoTab usa detail perezoso y precalcula conteosFiltroReq', srcReq.includes('detail={() => (') && srcReq.includes('conteosFiltroReq'));

const srcCuentas = leer('src/screens/CuentasScreen.tsx');
ok('CuentasScreen ya NO descarga 3.000 filas de audit_log al montar', !srcCuentas.includes('.limit(3000)') && srcCuentas.includes('asegurarAuditLogsCxp'));
ok('CuentasScreen usa detail perezoso y paginado visual de 50 tarjetas', srcCuentas.includes('detail={() => (') && srcCuentas.includes('limiteTarjetasCxp') && srcCuentas.includes('PAGE_CARDS_CXP = 50'));

const srcSrv = leer('src/screens/ServiciosTab.tsx');
ok('ServiciosTab usa detail perezoso en ExpandableCard', srcSrv.includes('detail={() => ('));

const srcHist = leer('src/screens/HistoricoComprasTab.tsx');
ok('TimelineExpedienteBox dispara onOpen al desplegarse', srcHist.includes('onOpen?: () => void') && srcHist.includes('if (next && onOpen) onOpen()'));

// ── 3. Caché compatible entre distintos orderBy + consultas pesadas diferidas + benchmark O(1) ──
invalidateTableCache();
setCachedTableRows(buildTableCacheKey('cuentas', { orderBy: 'created_at', ascending: false }), [
  { id: 'c2', fecha_vencimiento: '2026-12-20', created_at: '2026-12-14' },
  { id: 'c1', fecha_vencimiento: '2026-12-10', created_at: '2026-12-12' },
]);
const compatAsc = getCachedTableRowsCompatible('cuentas', { orderBy: 'fecha_vencimiento', ascending: true });
ok(
  'getCachedTableRowsCompatible reutiliza filas cacheadas de la misma tabla/select y reordena al instante',
  Array.isArray(compatAsc) && compatAsc.length === 2 && compatAsc[0].id === 'c1' && compatAsc[1].id === 'c2',
  compatAsc,
);
ok(
  'getCachedTableRowsCompatible NO mezcla un select distinto',
  getCachedTableRowsCompatible('cuentas', { select: 'id', orderBy: 'fecha_vencimiento' }) === null,
);

ok(
  'RequerimientoTab difiere la vista pesada inventory_levels hasta abrir Crear/Editar o Recibir',
  srcReq.includes('enabled: createOpen || Boolean(recvFor)'),
);
ok(
  'CuentasScreen unifica claves de caché de cuentas e inventory_requirements y difiere contactos a por_cobrar',
  srcCuentas.includes("useTable<Cuenta>('cuentas', { orderBy: 'created_at', ascending: false })") &&
    srcCuentas.includes("useTable<InventoryRequirement>('inventory_requirements', {\n    orderBy: 'created_at',\n    ascending: false,\n  })") &&
    srcCuentas.includes("enabled: tipo === 'por_cobrar'"),
);
ok(
  'SolicitudesCompraTab difiere employees/payroll_companies/vehicles hasta abrir edición y omite itemsVista en modo tarjetas',
  srcSol.includes('enabled: editModalAbiertoFlag') && srcSol.includes("if (modoVista === 'actual') return [];"),
);

// Benchmark de índices O(1) con WeakMap: 1.000 cuentas × 350 máquinas × 300 proveedores × 500 requerimientos
const mockCompanies = [
  { id: 'emp-gt', name: 'GOLDEN TOUCH 1127 CA' },
  { id: 'emp-lic', name: 'CONSTRUCCIONES LICCIONE, C.A' },
];
const mockSuppliers = Array.from({ length: 300 }, (_, i) => ({
  id: `sup-${i}`,
  name: `PROVEEDOR INDUSTRIAL ${i} C.A.`,
  rif: `J-4000${String(i).padStart(4, '0')}-1`,
  bank_name: 'BANESCO',
  account_number: '01340000112233445566',
}));
const mockMachines = Array.from({ length: 350 }, (_, i) => ({
  id: `maq-${i}`,
  code: i % 2 === 0 ? `PAYLOADER ${i}` : `EXCAVADORA ${i}`,
  plate: `A${String(i).padStart(4, '0')}BC`,
  serial: `XUG0050GNRKL${String(1000 + i)}`,
}));
const mockVehicles = Array.from({ length: 60 }, (_, i) => ({
  id: `veh-${i}`,
  plate: `V${String(i).padStart(4, '0')}XY`,
  name: `CAMIONETA ${i}`,
}));
const mockServicios = Array.from({ length: 200 }, (_, i) => ({
  id: `srv-${i}`,
  code: `SRV-${String(i + 1).padStart(4, '0')}`,
  items: [{ qty: 1, price: 120, machine_label: 'PAYLOADER 2 · Placa: A0002BC', destino_tipo: 'maquinaria' }],
}));
const mockReqs = Array.from({ length: 500 }, (_, i) => ({
  id: `req-${i}`,
  code: `REQ-${String(i + 1).padStart(4, '0')}`,
  company_id: i % 2 === 0 ? 'emp-gt' : 'emp-lic',
  supplier_id: `sup-${i % 300}`,
  observaciones: '[CONDICIONES_PAGO: CONTADO · TASA BCV] [ISLR:2%|004|BASE:100.00|FAC:116.00] Cambio de sellos',
  items: [{ name: 'Sello hidráulico', qty: 2, est_price: 50 }],
}));
const mockCuentas = Array.from({ length: 1000 }, (_, i) => ({
  id: `cta-${i}`,
  tipo: 'por_pagar',
  estado: i % 5 === 0 ? 'pagada' : 'pendiente',
  monto: 116,
  inventory_requirement_id: i % 2 === 0 ? `req-${i % 500}` : null,
  supplier_id: i % 3 === 0 ? null : `sup-${i % 300}`,
  contraparte: `PROVEEDOR INDUSTRIAL ${i % 300} C.A.`,
  documento: i % 10 === 0 ? `SRV-${String((i % 200) + 1).padStart(4, '0')}` : `REQ-${String((i % 500) + 1).padStart(4, '0')}`,
  concepto: i % 7 === 0 ? `REPARACION PAYLODER ${1000 + (i % 350)}` : `Compra REQ-${String((i % 500) + 1).padStart(4, '0')}`,
  nota: i % 4 === 0 ? '[ISLR:2%|004|BASE:100.00|FAC:116.00]' : 'Nota operativa limpia',
}));

const t0 = Date.now();
let islrFugas = 0;
for (const c of mockCuentas) {
  const emp = resolverEmpresaDeCuenta(c, { companies: mockCompanies, requirements: mockReqs, orders: [] });
  const cond = resolverCondicionesYNotaCuenta(c, { requirements: mockReqs, orders: [] });
  if (cond.notaLimpia.includes('[ISLR:')) islrFugas += 1;
  resolverInfoMetodoPagoPorPagar(c, {
    suppliers: mockSuppliers,
    requirements: mockReqs,
    contraparteNombre: c.contraparte,
    condicionesPago: cond.condicionesPago,
    notaLimpia: cond.notaLimpia,
    tasaBcv: 50,
    saldoUsd: 114,
  });
  resolverDesgloseMaquinasDeCuenta(c, {
    servicios: mockServicios,
    machinery: mockMachines,
    vehicles: mockVehicles,
  });
  if (!emp.id) throw new Error('Empresa vacía');
}
const elapsedMs = Date.now() - t0;
ok(`Resolución completa de 1.000 cuentas × 350 máquinas × 300 proveedores corre en < 600 ms (${elapsedMs} ms)`, elapsedMs < 600, elapsedMs);
ok('Ninguna notaLimpia filtra etiquetas crudas [ISLR:...]', islrFugas === 0, islrFugas);

console.log(`\n⚡ Compras · Carga Rápida y Caché en Memoria: ${pass} OK · ${fail} FALLO(S)`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
