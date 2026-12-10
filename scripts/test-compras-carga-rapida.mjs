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
  setCachedTableRows,
  invalidateTableCache,
  dedupeInFlightTableFetch,
} = require(path.join(ROOT, 'src/lib/tableCache.ts'));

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

console.log(`\n⚡ Compras · Carga Rápida y Caché en Memoria: ${pass} OK · ${fail} FALLO(S)`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
