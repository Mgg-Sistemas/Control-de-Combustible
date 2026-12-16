/*
 * ⚡ ESTADO «ENVIADO A COMPRAS DE CONTADO» + VISTAS Y FILTRO DE EMPRESA (11-dic-2026).
 *
 * Verifica:
 * 1. «Pasar a Compra de Contado» deja el requerimiento en `enviado_contado`
 *    (nunca «rechazado») y el estado dinámico lo muestra como tal.
 * 2. Los requerimientos históricos con `[CONVERTIDO_A_CONTADO_ID:...]` que
 *    quedaron en `rechazado` también se presentan como «Enviado a Contado».
 * 3. El estado nuevo cae en una columna Kanban válida y se archiva de la
 *    lista activa sin DELETE (`esRequerimientoEnviadoAContado`).
 * 4. El contexto `directas` tiene columnas Kanban (Por revisión / Revisadas)
 *    y la vista permite actual / kanban / lista.
 * 5. El estado nuevo cuenta como cierre (límites de compras) y el código de
 *    pantalla usa el estado nuevo y el filtro por empresa.
 *
 *   node scripts/test-compras-contado-estado.mjs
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

const flujo = require(path.join(ROOT, 'src/lib/requerimientoFlujo.ts'));
const vista = require(path.join(ROOT, 'src/lib/comprasVista.ts'));
const cp = require(path.join(ROOT, 'src/lib/cuentasPago.ts'));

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

console.log('\n⚡ Probando estado «Enviado a Compras de Contado» y vistas de contado:\n');

const reqBase = {
  id: 'req-1',
  code: 'REQ-0001',
  status: 'enviado_contado',
  items: [
    { name: 'Filtro de aceite', qty: 2, unit: 'und', est_price: 10, supplier_id: 's1' },
  ],
  supplier_id: 's1',
  company_id: 'emp-1',
  observaciones: '\n[CONVERTIDO_A_CONTADO_ID:cd-1]',
  created_at: new Date().toISOString(),
};

// 1. Estado nuevo = «Enviado a Compras de Contado», jamás «Rechazado».
const estNuevo = flujo.calcularEstadoRequerimiento(reqBase, 0, null, null, false);
ok('estado nuevo devuelve codigo enviado_contado', estNuevo.codigo === 'enviado_contado', estNuevo.codigo);
ok('estado nuevo NO se presenta como rechazado', estNuevo.codigo !== 'rechazado');
ok(
  'etiqueta visible es «Enviado a Compras de Contado»',
  String(estNuevo.label).includes('Enviado a Compras de Contado'),
  estNuevo.label,
);

// 2. Compatibilidad con históricos que quedaron en `rechazado` + marcador.
const estHistorico = flujo.calcularEstadoRequerimiento(
  { ...reqBase, status: 'rechazado' },
  0,
  null,
  null,
  false,
);
ok(
  'histórico con [CONVERTIDO_A_CONTADO_ID] se muestra como enviado a contado',
  estHistorico.codigo === 'enviado_contado',
  estHistorico.codigo,
);

// 3. Un rechazo real sigue siendo rechazo (no se confunde).
const estRechazoReal = flujo.calcularEstadoRequerimiento(
  { ...reqBase, status: 'rechazado', observaciones: 'Sin presupuesto' },
  0,
  null,
  null,
  false,
);
ok('rechazo real sigue siendo rechazado', estRechazoReal.codigo === 'rechazado', estRechazoReal.codigo);

// 4. Helper de archivado lógico.
ok(
  'esRequerimientoEnviadoAContado reconoce el estado nuevo',
  flujo.esRequerimientoEnviadoAContado(reqBase) === true,
);
ok(
  'esRequerimientoEnviadoAContado reconoce el marcador histórico',
  flujo.esRequerimientoEnviadoAContado({ ...reqBase, status: 'rechazado' }) === true,
);
ok(
  'esRequerimientoEnviadoAContado no archiva un requerimiento normal',
  flujo.esRequerimientoEnviadoAContado({ ...reqBase, status: 'pendiente', observaciones: '' }) === false,
);
ok(
  'requerimiento con estado nuevo sigue siendo visible en la bandeja (histórico)',
  flujo.esRequerimientoVisibleEnBandejaRequerimientos(reqBase) === true,
);

// 5. Columna Kanban válida para el estado nuevo.
const columnasReq = new Set(vista.COLUMNAS_REQUERIMIENTOS.map((c) => c.id));
const colReq = vista.resolverColumnaRequerimiento({ estadoCodigo: 'enviado_contado', status: 'enviado_contado' });
ok('enviado_contado cae en una columna Kanban válida', columnasReq.has(colReq), colReq);
ok('la columna dedicada se llama enviado_contado', colReq === 'enviado_contado', colReq);

// 6. Columnas del contexto `directas` y modos permitidos.
const columnasDirectas = vista.columnasDeContexto('directas');
ok('contexto directas tiene columnas Kanban', columnasDirectas.length > 0, columnasDirectas.length);
ok(
  'contexto directas incluye Por revisión y Revisadas',
  columnasDirectas.some((c) => c.id === 'por_revision') && columnasDirectas.some((c) => c.id === 'revisada'),
);
ok(
  'la vista de contado permite actual / kanban / lista',
  vista.normalizarModoVista('kanban', ['actual', 'kanban', 'lista']) === 'kanban' &&
    vista.normalizarModoVista('lista', ['actual', 'kanban', 'lista']) === 'lista' &&
    vista.normalizarModoVista('actual', ['actual', 'kanban', 'lista']) === 'actual',
);

// 7. Cuadre del Kanban de contado (mutuamente excluyente, totales exactos).
const mockDirectas = [
  {
    id: 'cd-1',
    origen: 'directas',
    codigo: 'CD-0001',
    titulo: 'Filtro',
    empresaNombre: 'Golden Touch 1127 CA',
    solicitanteNombre: 'Leniska',
    proveedorNombre: 'Proveedor A',
    maquinariaTexto: null,
    itemsCount: 1,
    estadoCodigo: 'por_revision',
    estadoLabel: '🔎 Por revisión',
    estadoTono: 'warning',
    columnaId: 'por_revision',
    montoUsd: 100,
    saldoUsd: 0,
    monedaBadge: null,
    montoBsTexto: null,
    prioridad: null,
    esUrgente: true,
    motivoUrgencia: null,
    fechaIso: '2026-12-11T10:00:00.000Z',
    fechaCorta: '11/12',
    raw: {},
  },
  {
    id: 'cd-2',
    origen: 'directas',
    codigo: 'CD-0002',
    titulo: 'Aceite',
    empresaNombre: 'La Cantera',
    solicitanteNombre: 'Moisés',
    proveedorNombre: 'Proveedor B',
    maquinariaTexto: null,
    itemsCount: 1,
    estadoCodigo: 'revisada',
    estadoLabel: '✅ Revisada',
    estadoTono: 'success',
    columnaId: 'revisada',
    montoUsd: 50,
    saldoUsd: 0,
    monedaBadge: null,
    montoBsTexto: null,
    prioridad: null,
    esUrgente: true,
    motivoUrgencia: null,
    fechaIso: '2026-12-11T09:00:00.000Z',
    fechaCorta: '11/12',
    raw: {},
  },
];
const kanbanDirectas = vista.construirColumnasKanban('directas', mockDirectas);
ok('Kanban directas conserva las 2 compras', kanbanDirectas.resumen.totalItems === 2, kanbanDirectas.resumen.totalItems);
ok('Kanban directas suma el monto exacto', kanbanDirectas.resumen.totalUsd === 150, kanbanDirectas.resumen.totalUsd);
ok(
  'Kanban directas clasifica por revisión y revisada',
  kanbanDirectas.columnas.find((c) => c.id === 'por_revision')?.count === 1 &&
    kanbanDirectas.columnas.find((c) => c.id === 'revisada')?.count === 1,
);

// 8. Código de pantalla: estado nuevo, filtro dedicado y vistas/filtro de empresa.
const reqSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
ok("RequerimientoTab usa status: 'enviado_contado'", reqSrc.includes("status: 'enviado_contado'"));
ok(
  'RequerimientoTab ya NO archiva con status rechazado en pasarACompraContado',
  !/pasarACompraContado[\s\S]{0,2500}status:\s*'rechazado'/.test(reqSrc),
);
ok(
  'RequerimientoTab tiene el chip «Enviado a Compras de Contado»',
  reqSrc.includes('Enviado a Compras de Contado'),
);
ok(
  'RequerimientoTab excluye archivados de la lista activa',
  reqSrc.includes('esRequerimientoEnviadoAContado'),
);
// 🔎 Regla financiera (16-dic-2026): una compra de contado ya se realizó, pagó y
//    registró, por lo que NO se envía a Por Pagar ni a aprobación/revisión de Jesús Lozada.
ok(
  'pasarACompraContado NO crea cuenta en cuentas (no va a Por Pagar ni a revisión de Chely)',
  !reqSrc.includes('const filaCta') && !reqSrc.includes('.insert(filaCta)'),
);

const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
ok(
  'Compras de Contado inicia enviarARevisionChely en false (no va a Por Pagar ni a revisión de Chely)',
  comprasSrc.includes('const [enviarARevisionChely, setEnviarARevisionChely] = useState(false);') &&
    comprasSrc.includes("setEnviarARevisionChely(false); setCdEstadoPagoInicial('pagada');"),
);
ok(
  'Compras de Contado permite Tarjetas / Kanban / Lista',
  comprasSrc.includes("useComprasVista('directas', session?.user?.id, ['actual', 'kanban', 'lista'])") &&
    comprasSrc.includes("permitidos={['actual', 'kanban', 'lista']}"),
);
ok(
  'Compras de Contado tiene filtro por Empresa',
  comprasSrc.includes('Filtrar por una o varias') && comprasSrc.includes('cdEmpresaSel'),
);
ok(
  'Compras de Contado renderiza el tablero Kanban',
  comprasSrc.includes("construirColumnasKanban('directas', itemsVistaDirectas)"),
);

// 9. El estado nuevo cuenta como cierre: no vuelve a sumar como deuda ni
//    bloquea (el trigger req_sync_compra ya se aplicó en la BD para anular la
//    orden/cuenta pendiente anterior — el .sql no se versiona, ver AGENTS.md).
const limitesSrc = fs.readFileSync(path.join(ROOT, 'src/lib/limitesCompras.ts'), 'utf8');
ok(
  "el estado 'enviado_contado' cuenta como cierre en límites de compras",
  /st\s*===\s*'enviado_contado'/.test(limitesSrc),
);

// 10. Candado anti-duplicados en pasarACompraContado (16-dic-2026):
//     bloqueo sincrónico (pasandoContadoRef), botón disabled={busy} y verificación
//     en vivo en BD (inventory_requirements y direct_purchases) antes de insertar.
ok(
  'pasarACompraContado usa bloqueo sincrónico pasandoContadoRef y disabled={busy}',
  reqSrc.includes('pasandoContadoRef') &&
    /if\s*\(busy\s*\|\|\s*pasandoContadoRef\.current\.has\(r\.id\)\)\s*return;/.test(reqSrc) &&
    /disabled=\{busy\}\s*onPress=\{\(\)\s*=>\s*pasarACompraContado\(r\)\}/.test(reqSrc),
);
ok(
  'pasarACompraContado verifica en BD (inventory_requirements y direct_purchases) antes de insertar',
  reqSrc.includes(".from('inventory_requirements')\n        .select('id, status, observaciones')") &&
    reqSrc.includes("ilike('note', `%CONVERTIDO DESDE ${r.code}%`)"),
);

// 11. Ocultar cuentas espejo CD- existentes de Por Pagar (16-dic-2026) para evitar duplicar información
ok(
  'esCuentaEspejoCompraContado detecta CD-xxxx y [COMPRA_DIRECTA_ID:...] solo en por_pagar',
  cp.esCuentaEspejoCompraContado({ tipo: 'por_pagar', documento: 'CD-0194', nota: '' }) === true &&
    cp.esCuentaEspejoCompraContado({ tipo: 'por_pagar', documento: 'FAC-1', nota: '[COMPRA_DIRECTA_ID:abc-1]' }) === true &&
    cp.esCuentaEspejoCompraContado({ tipo: 'por_pagar', documento: 'REQ-0500', nota: 'Cuenta normal' }) === false &&
    cp.esCuentaEspejoCompraContado({ tipo: 'por_cobrar', documento: 'CD-0194', nota: '' }) === false,
);
const cuentasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
ok(
  'CuentasScreen excluye cuentas espejo de Compras de Contado de Por Pagar',
  cuentasSrc.includes('esCuentaEspejoCompraContado(c)'),
);

// Resultado
console.log(`\n${fail === 0 ? '✅' : '❌'} ${pass} correctas, ${fail} fallidas.`);
if (fail > 0) {
  console.error('\nFallos:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
