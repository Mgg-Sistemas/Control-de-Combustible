// 🔗 Prueba de sincronización bidireccional entre Requerimientos / Solicitudes y Por Pagar (caso REQ-0385)
// y bloque plegable de Cuentas por Cobrar en Reporte Consolidado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const base = path.resolve(path.dirname(abs), id);
      for (const ext of ['.ts', '.tsx']) {
        if (fs.existsSync(base + ext)) return loadTs(base + ext);
      }
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
};
const ok = (name, cond) => eq(name, Boolean(cond), true);

const F = loadTs('src/lib/requerimientoFlujo.ts');

// ── 1) Reproducción exacta del caso real REQ-0385 ($314,41) ─────────────────
// En Requerimientos tenía etiqueta vieja `[RECIBO PAGO: ...]` o `status: 'esperando_recepcion'`,
// mientras que en Por Pagar se cambió su estado a `pendiente` (autorizado por Jesús Lozada -> Esperando Pago).
const req0385ConReciboViejo = {
  id: 'uuid-req-0385',
  code: 'REQ-0385',
  title: 'PEDIDO TÉCNICO: CAJA DESINFECTANTE LAS LLAVES',
  status: 'aprobado',
  supplier_id: 'sup-univ',
  company_id: 'co-gt',
  items: [{ name: 'CAJA DESINFECTANTE LAS LLAVES', qty: 1, unit: 'CAJA', est_price: 314.41, currency: 'USD' }],
  observaciones: '[ORIGEN:SOLICITUD] [CONVERTIDO_EN_REQ] [RECIBO PAGO: Url: https://x/r.jpg | Ref: CXP-PAGADA]',
};

const req0385EnEsperandoRecepcion = {
  ...req0385ConReciboViejo,
  id: 'uuid-req-0385-b',
  code: 'REQ-0386',
  status: 'esperando_recepcion',
};

const prov = { id: 'sup-univ', name: 'PROVEDURIA TU UNIVERSO, C.A.' };
const regla = {
  montoLimiteUSD: 0,
  exigirEnTodos: true,
  empresaId: null,
  aprobadoresIds: ['u-chely'],
  aprobadoresNombres: ['JESUS LOZADA'],
  activo: true,
};

// Cuenta en Por Pagar en estado PENDIENTE y ya autorizada por Jesús Lozada (vinculada incluso solo por código REQ-0385 en concepto)
const cuentasPendientes = [
  {
    id: 'cta-0385',
    tipo: 'por_pagar',
    inventory_requirement_id: null, // caso histórico sin FK directa: enlaza por código REQ-0385 en concepto
    concepto: 'REQUERIMIENTO REQ-0385 - PEDIDO TÉCNICO: CAJA DESINFECTANTE',
    estado: 'pendiente',
    monto: 314.41,
    nota: '[APROBADO_CXP: Estado: aprobado | Por: JESUS LOZADA | Fecha: 2026-12-01]',
  },
  {
    id: 'cta-0386',
    tipo: 'por_pagar',
    inventory_requirement_id: 'uuid-req-0385-b',
    concepto: 'REQUERIMIENTO REQ-0386',
    estado: 'pendiente',
    monto: 314.41,
    nota: '[APROBADO_CXP: Estado: pendiente]',
  },
];

const mapaSync = F.indexarSincronizacionCxpPorRequerimiento(
  [req0385ConReciboViejo, req0385EnEsperandoRecepcion],
  cuentasPendientes,
);

ok('1.1 indexarSincronizacionCxpPorRequerimiento enlaza REQ-0385 incluso por código en concepto cuando falta FK',
  mapaSync.get('uuid-req-0385')?.tieneCuentaActiva === true
  && mapaSync.get('uuid-req-0385')?.estaPagadaEnCxp === false
  && mapaSync.get('uuid-req-0385')?.aprobacionCxp?.estado === 'aprobado');

const est0385 = F.calcularEstadoRequerimiento(
  req0385ConReciboViejo,
  50,
  prov,
  regla,
  false,
  mapaSync.get('uuid-req-0385'),
);
eq('1.2 REQ-0385 con cuenta PENDIENTE y autorizada en Por Pagar sale en "aprobado" (En Por Pagar · Esperando Pago), NO en Pagado',
  [est0385.codigo, est0385.short],
  ['aprobado', 'En Por Pagar · Esperando Pago']);

const est0386 = F.calcularEstadoRequerimiento(
  req0385EnEsperandoRecepcion,
  50,
  prov,
  regla,
  false,
  mapaSync.get('uuid-req-0385-b'),
);
eq('1.3 REQ-0386 con status=esperando_recepcion pero cuenta PENDIENTE sin aprobar en Por Pagar sale en "esperando_aprobacion_gg"',
  est0386.codigo,
  'esperando_aprobacion_gg');

// ── 2) Cuando en Por Pagar la cuenta pasa a PAGADA, Requerimientos refleja Pagado ──
const mapaPagada = F.indexarSincronizacionCxpPorRequerimiento(
  [req0385ConReciboViejo],
  [{ ...cuentasPendientes[0], estado: 'pagada' }],
);
const estPagada = F.calcularEstadoRequerimiento(
  { ...req0385ConReciboViejo, observaciones: '[ORIGEN:SOLICITUD] [CONVERTIDO_EN_REQ]' },
  50,
  prov,
  regla,
  true,
  mapaPagada.get('uuid-req-0385'),
);
eq('2.1 Cuando Por Pagar marca la cuenta como pagada, Requerimientos pasa a "esperando_recepcion" (Pagado · Esperando Recepción)',
  estPagada.codigo,
  'esperando_recepcion');

// ── 3) Cuentas anuladas viejas no pisan a la cuenta activa pendiente ─────────
const mapaConAnuladaYActiva = F.indexarSincronizacionCxpPorRequerimiento(
  [req0385ConReciboViejo],
  [
    { id: 'cta-vieja-pagada-anulada', tipo: 'por_pagar', inventory_requirement_id: 'uuid-req-0385', estado: 'anulada', monto: 314.41 },
    { ...cuentasPendientes[0], id: 'cta-activa-pend', estado: 'pendiente' },
  ],
);
eq('3.1 Una cuenta anulada vieja no altera el estado pendiente de la cuenta activa',
  [mapaConAnuladaYActiva.get('uuid-req-0385')?.tieneCuentaActiva, mapaConAnuladaYActiva.get('uuid-req-0385')?.estaPagadaEnCxp],
  [true, false]);

// ── 4) Candados de UI en RequerimientoTab, CuentasScreen y ReporteConsolidadoCard ──
const reqTabSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
const cxpSrc = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
const solSrc = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudesCompraTab.tsx'), 'utf8');
const cardConsolidadoSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReporteConsolidadoCard.tsx'), 'utf8');

ok('4.1 RequerimientoTab muestra "⏳ Pendiente por Pago" en REQ_STATUS y filtra por estDinamico.codigo (no esconde aprobado si estDinamico es pagado)',
  reqTabSrc.includes("aprobado: { label: '⏳ Pendiente por Pago'")
  && reqTabSrc.includes("short: '⏳ Pendiente por Pago'")
  && reqTabSrc.includes("if (s === 'aprobado') return estDinamico.codigo !== 'aprobado';")
  && reqTabSrc.includes('Cambiar estado y sincronizar con Por Pagar'));

ok('4.2 CuentasScreen invalida tableCache y limpia recibo al reabrir o eliminar abonos',
  cxpSrc.includes('invalidarCachesSyncCompras()')
  && cxpSrc.includes('resolverReqIdDeCuenta')
  && cxpSrc.includes('quedaPendienteTrasEliminar'));

ok('4.3 SolicitudesCompraTab también sincroniza estados en vivo con cuentas de Por Pagar',
  solSrc.includes('indexarSincronizacionCxpPorRequerimiento'));

ok('4.4 ReporteConsolidadoCard tiene el bloque de Cuentas por Cobrar plegable y cerrado por defecto (verCxcPanel = false)',
  cardConsolidadoSrc.includes('const [verCxcPanel, setVerCxcPanel] = useState(false);')
  && cardConsolidadoSrc.includes('onPress={() => setVerCxcPanel((v) => !v)}')
  && cardConsolidadoSrc.includes('{verCxcPanel ? ('));

if (fail > 0) {
  console.error(failures.join('\n'));
  console.error(`\n✗ test-sync-requerimientos-por-pagar: ${fail} fallo(s), ${pass} ok`);
  process.exit(1);
}
console.log(`✅ test-sync-requerimientos-por-pagar · ${pass} ok · 0 fallando`);
