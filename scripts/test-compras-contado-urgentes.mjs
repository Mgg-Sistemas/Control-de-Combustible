/*
 * ⚡ COMPRAS DE CONTADO / URGENTES (11-dic-2026).
 *
 * Verifica:
 * 1. Renombrado visual de la pestaña a «⚡ Compras de Contado / Urgentes» sin tocar la tabla `direct_purchases`.
 * 2. Empaquetado/extracción y limpieza visual de `[CONTADO_META: ...]` (Autorizado por, Pagado por, Frente, Moneda, TotalBs, Tasa, SalidaInmediata).
 * 3. Conversión exacta de renglones y totales en Bolívares (VES) <-> Dólares (USD) con tasa BCV y soporte de exentos/IVA.
 * 4. Fijación de Bolívares reales pagados en `montosBsCuenta` para cuentas de contado en Bs.
 * 5. Conciliación 100% aditiva de salida inmediata de inventario (`calcularDeltasSalidaInmediataContado`) sin DELETE ni inflar stock.
 *
 *   node scripts/test-compras-contado-urgentes.mjs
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
  inyectarContadoMetaEnNota,
  extraerContadoMeta,
  limpiarNotaFotoProducto,
  normalizarRenglonCompraContado,
  calcularResumenCompraContado,
  calcularDeltasSalidaInmediataContado,
  construirMotivoSalidaContado,
  construirPayloadContadoDesdeRequerimiento,
} = require(path.join(ROOT, 'src/lib/comprasDirectas.ts'));
const { montosBsCuenta } = require(path.join(ROOT, 'src/lib/cuentasBs.ts'));
const { limpiarNotaCuentasVisual } = require(path.join(ROOT, 'src/lib/cuentasPago.ts'));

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

// 1. Nombre de pestaña en ComprasScreen.tsx
const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
ok(
  'Pestaña renombrada a "Compras de Contado / Urgentes"',
  comprasSrc.includes("label: 'Compras de Contado / Urgentes'") && comprasSrc.includes('<SectionTitle>⚡ Compras de Contado / Urgentes</SectionTitle>'),
);

// 2. Ida y vuelta de [CONTADO_META] + limpieza visual
const notaBase = 'Cable urgente para trituradora';
const notaConMeta = inyectarContadoMetaEnNota(notaBase, {
  autorizadoPor: 'MOISÉS',
  autorizadoEmployeeId: 'emp-moi',
  pagadoPor: 'LENISKA',
  pagadoEmployeeId: 'emp-len',
  frente: 'CDT',
  moneda: 'VES',
  totalBs: 16000,
  tasaBcv: 50,
  salidaInmediata: true,
});
const metaLeida = extraerContadoMeta(notaConMeta);
ok('extraerContadoMeta lee autorizadoPor, pagadoPor, frente, moneda, totalBs, tasa y salidaInmediata', Boolean(
  metaLeida &&
  metaLeida.autorizadoPor === 'MOISÉS' &&
  metaLeida.pagadoPor === 'LENISKA' &&
  metaLeida.frente === 'CDT' &&
  metaLeida.moneda === 'VES' &&
  metaLeida.totalBs === 16000 &&
  metaLeida.tasaBcv === 50 &&
  metaLeida.salidaInmediata === true
));
ok('limpiarNotaFotoProducto oculta [CONTADO_META]', limpiarNotaFotoProducto(notaConMeta) === notaBase);
ok('limpiarNotaCuentasVisual oculta [CONTADO_META]', limpiarNotaCuentasVisual(notaConMeta) === notaBase);

// 3. Conversión exacta en Bolívares (ej. 2 metros de cable por 16.000 Bs a tasa 50 -> $320)
const lineBs = normalizarRenglonCompraContado(
  { description: 'CABLE #8', qty: 2, unit: 'M', price: 0, modo_precio: 'total', total_bs: 16000 },
  'VES',
  50,
);
ok('normalizarRenglonCompraContado calcula price_bs=8000 y price=160 USD', lineBs.price_bs === 8000 && lineBs.price === 160 && lineBs.total_bs === 16000);
const resBs = calcularResumenCompraContado([lineBs], 'VES', 50, 0);
ok('calcularResumenCompraContado con IVA 0% da totalBs=16000 y totalUsd=320', resBs.totalBs === 16000 && resBs.totalUsd === 320);

// 4. montosBsCuenta respeta los 16.000 Bs fijos de la compra de contado
const bsCuenta = montosBsCuenta({ monto: 320, saldo: 0, nota: notaConMeta }, null, 60, false);
ok('montosBsCuenta conserva los 16.000 Bs fijos aunque la tasa de hoy suba a 60', bsCuenta.fijo === true && bsCuenta.montoBs === 16000 && bsCuenta.tasaEseDia === 50);

// 5. Conciliación aditiva de salida inmediata
const deltasNueva = calcularDeltasSalidaInmediataContado(
  [{ item_id: 'it-cable', qty: 2, unit_cost: 160 }],
  true,
  [],
);
ok('Nueva compra con salida inmediata emite 1 salida por qty=2', deltasNueva.length === 1 && deltasNueva[0].kind === 'salida' && deltasNueva[0].qty === 2 && !deltasNueva[0].esReverso);

const deltasAumento = calcularDeltasSalidaInmediataContado(
  [{ item_id: 'it-cable', qty: 5, unit_cost: 160 }],
  true,
  [{ item_id: 'it-cable', kind: 'salida', qty: 2 }],
);
ok('Edición aumentando de 2 a 5 emite solo delta salida qty=3', deltasAumento.length === 1 && deltasAumento[0].kind === 'salida' && deltasAumento[0].qty === 3);

const deltasApagado = calcularDeltasSalidaInmediataContado(
  [{ item_id: 'it-cable', qty: 2, unit_cost: 160 }],
  false,
  [{ item_id: 'it-cable', kind: 'salida', qty: 2 }],
);
ok('Al desmarcar salida inmediata emite reverso entrada sin unit_cost (no altera PMP)', deltasApagado.length === 1 && deltasApagado[0].kind === 'entrada' && deltasApagado[0].qty === 2 && deltasApagado[0].unit_cost === null && deltasApagado[0].esReverso);

const motivo = construirMotivoSalidaContado({
  cdId: 'cd-1',
  code: 'CD-0099',
  equipoLabel: 'TRITURADORA XCMG 0022 · Placa: S/P',
  frente: 'CDT',
  autorizadoPor: 'MOISÉS',
  pagadoPor: 'LENISKA',
});
ok('construirMotivoSalidaContado incluye [SALIDA_CONTADO_ID:cd-1] y equipo', motivo.includes('[SALIDA_CONTADO_ID:cd-1]') && motivo.includes('XCMG 0022'));

// 6. Conversión de Requerimiento a Compra de Contado / Urgente
const reqSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
ok('RequerimientoTab incluye botón "⚡ Pasar a Compra de Contado"', reqSrc.includes('⚡ Pasar a Compra de Contado') && reqSrc.includes('pasarACompraContado(r)'));
const conv = construirPayloadContadoDesdeRequerimiento(
  {
    id: 'req-99',
    code: 'REQ-0999',
    company_id: 'co-gt',
    supplier_id: 'sup-1',
    machinery_id: 'maq-0022',
    area: 'CDT',
    title: 'Cable urgente trituradora',
    iva_alicuota: 0,
    autorizado_nombre: 'MOISÉS',
    solicitante_nombre: 'LENISKA',
    items: [{ name: 'CABLE #8', unit: 'M', qty: 2, currency: 'VES', modo_precio: 'total', total_bs: 16000, exchange_rate: 50 }],
  },
  { tasaBcv: 50, facturaUrl: 'https://x/fac.pdf', facturaKind: 'pdf', facturaName: 'fac.pdf' },
);
ok('construirPayloadContadoDesdeRequerimiento convierte Bs, equipo, frente y autorizado', Boolean(
  conv.company_id === 'co-gt' &&
  conv.supplier_id === 'sup-1' &&
  conv.machinery_id === 'maq-0022' &&
  conv.total === 320 &&
  conv.factura_url === 'https://x/fac.pdf' &&
  conv.meta.autorizadoPor === 'MOISÉS' &&
  conv.meta.pagadoPor === 'LENISKA' &&
  conv.meta.frente === 'CDT' &&
  conv.meta.totalBs === 16000
));

console.log(`\n⚡ Compras de Contado / Urgentes: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  failures.forEach((f) => console.log('  ' + f));
  process.exit(1);
}
