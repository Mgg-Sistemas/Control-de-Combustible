/*
 * ⚡ HOMOLOGAR ACCIONES DE POR PAGAR EN COMPRAS DE CONTADO / URGENTES (14-dic-2026).
 *
 * Verifica:
 * 1. Anulación sin DELETE (`inyectarAnulacionContadoEnNota`, `extraerAnulacionContado`, `esCompraDirectaAnulada`):
 *    - Respalda monto original e ítems originales en la nota, oculta etiquetas técnicas al usuario
 *      y emite reversos aditivos de salida inmediata (`calcularDeltasSalidaInmediataContado([], false, prevMovs)`).
 * 2. Resolución exacta de liquidación (`resolverEstadoLiquidacionContado`):
 *    - Histórica sin cuenta espejo -> `pagada` ($0 saldo).
 *    - Con cuenta espejo `pendiente` sin abonos -> `pendiente` (saldo completo).
 *    - Con cuenta espejo `pendiente` y abonos parciales -> `abonada` (saldo restante exacto).
 *    - Con abonos que cubren el total o `estado: 'pagada'` -> `pagada` ($0 saldo).
 *    - Anulada -> `anulada` ($0 saldo).
 * 3. Edición de ítems e Histórico de movimientos (`purchaseLinesARequirementLines` + `calcularDiffItemsCompra` + `construirTimelineExpediente`).
 * 4. Exclusión de anuladas y no-duplicidad de gasto en `inteligenciaFlota` y `ReporteComprasModal`.
 * 5. Presencia de los 4 bloques homologados en `CompraContadoAccionesBlock.tsx` + `ComprasScreen.tsx`,
 *    cámara + galería en todos los soportes, `flexWrap: 'wrap'` y CERO `DELETE` sobre `direct_purchases` o `cuentas`.
 *
 *   node scripts/test-compras-contado-homologar-cxp.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (
    request === '__STUB_PDF__' ||
    ((request === './pdf' || request === '../lib/pdf') &&
      parent &&
      parent.filename &&
      parent.filename.includes(path.join('src', 'lib')))
  ) {
    return {
      pdfDocument: (opts) =>
        `<!doctype html><html><head><title>${opts.title || ''}</title></head><body>${opts.body || ''}</body></html>`,
      urlToDataUri: async (u) => u,
      exportPdf: async () => {},
    };
  }
  return origLoad.call(this, request, parent, isMain);
};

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
  inyectarAnulacionContadoEnNota,
  extraerAnulacionContado,
  esCompraDirectaAnulada,
  limpiarNotaFotoProducto,
  resolverEstadoLiquidacionContado,
  purchaseLinesARequirementLines,
  calcularDeltasSalidaInmediataContado,
} = require(path.join(ROOT, 'src/lib/comprasDirectas.ts'));

const {
  anexarEventoHistorial,
  calcularDiffItemsCompra,
  construirTimelineExpediente,
} = require(path.join(ROOT, 'src/lib/comprasHistorico.ts'));

const {
  inyectarFacturaEnCuentaNota,
  limpiarNotaCuentasVisual,
} = require(path.join(ROOT, 'src/lib/cuentasPago.ts'));

const {
  aplicarSinFacturaJustificadaEnNota,
} = require(path.join(ROOT, 'src/lib/cuentasFactura.ts'));

const { consolidarEventosFlota } = require(path.join(ROOT, 'src/lib/inteligenciaFlota.ts'));
const { COLUMNAS_DIRECTAS } = require(path.join(ROOT, 'src/lib/comprasVista.ts'));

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

// ── 1. Anulación sin DELETE + limpieza visual de todas las etiquetas técnicas ──
const itemsOrig = [
  { description: 'ACEITE HIDRÁULICO ISO 68', qty: 4, unit: 'PAILA', price: 75 },
  { description: 'FILTRO DE ACEITE CAT', qty: 2, unit: 'UND', price: 25, exento: true },
];
let notaCompuesta = 'Urgente para excavadora en frente CDT';
notaCompuesta = inyectarContadoMetaEnNota(notaCompuesta, {
  autorizadoPor: 'MOISÉS',
  pagadoPor: 'LENISKA',
  frente: 'CDT',
  moneda: 'USD',
  salidaInmediata: true,
});
notaCompuesta = inyectarFacturaEnCuentaNota(notaCompuesta, {
  numero: 'F-8812',
  empresa: 'LUBRICANTES C.A.',
  fecha: '2026-12-14',
  url: 'https://example.com/fac1.jpg',
  tipo: 'image',
  nombre: 'fac1.jpg',
});
notaCompuesta = aplicarSinFacturaJustificadaEnNota(notaCompuesta, {
  motivo: 'Compra de emergencia con recibo manual',
  autor: 'Diana',
  fecha: '2026-12-14T12:00:00Z',
});
notaCompuesta = anexarEventoHistorial(notaCompuesta, {
  tipo: 'req_creado',
  fecha: '2026-12-14T11:00:00Z',
  usuarioNombre: 'Gabriela',
  origen: 'por_pagar',
  titulo: 'Compra urgente creada',
  detalle: 'Compra urgente creada',
});
const notaAnulada = inyectarAnulacionContadoEnNota(notaCompuesta, {
  por: 'Diana',
  fecha: '2026-12-14T15:00:00Z',
  motivo: 'Cargada por duplicado con proveedor equivocado',
  montoOriginalUsd: 350,
  itemsOriginales: itemsOrig,
});

const infoAnul = extraerAnulacionContado(notaAnulada);
ok(
  'extraerAnulacionContado recupera motivo, autor, montoOriginalUsd e itemsOriginales intactos',
  Boolean(
    infoAnul &&
      infoAnul.motivo === 'Cargada por duplicado con proveedor equivocado' &&
      infoAnul.por === 'Diana' &&
      infoAnul.montoOriginalUsd === 350 &&
      Array.isArray(infoAnul.itemsOriginales) &&
      infoAnul.itemsOriginales.length === 2 &&
      infoAnul.itemsOriginales[0].description === 'ACEITE HIDRÁULICO ISO 68'
  ),
  infoAnul,
);
ok('esCompraDirectaAnulada detecta la compra anulada', esCompraDirectaAnulada({ note: notaAnulada }) === true);
ok('esCompraDirectaAnulada da false en compra activa', esCompraDirectaAnulada({ note: notaCompuesta }) === false);
ok(
  'limpiarNotaFotoProducto oculta [[HISTORIAL_COMPRA]], [CONTADO_ANULADA], [CONTADO_ITEMS_BACKUP], [FACTURA_CUENTA] y [SIN_FACTURA_JUSTIFICADA]',
  limpiarNotaFotoProducto(notaAnulada) === 'Urgente para excavadora en frente CDT',
  limpiarNotaFotoProducto(notaAnulada),
);
ok(
  'limpiarNotaCuentasVisual no expone etiquetas técnicas crudas',
  !limpiarNotaCuentasVisual(notaCompuesta).includes('[[HISTORIAL_COMPRA'),
);

// Reverso aditivo de salida inmediata al anular (items deseados = [], salidaInmediata = false)
const reversoAnulacion = calcularDeltasSalidaInmediataContado([], false, [
  { item_id: 'it-aceite', kind: 'salida', qty: 4 },
  { item_id: 'it-filtro', kind: 'salida', qty: 2 },
]);
ok(
  'Anular compra con salida inmediata emite 2 entradas de reverso aditivo sin DELETE ni alterar PMP',
  reversoAnulacion.length === 2 &&
    reversoAnulacion.every((d) => d.kind === 'entrada' && d.esReverso === true && d.unit_cost === null) &&
    reversoAnulacion.find((d) => d.item_id === 'it-aceite')?.qty === 4 &&
    reversoAnulacion.find((d) => d.item_id === 'it-filtro')?.qty === 2,
  reversoAnulacion,
);

// ── 2. Estados de liquidación (`resolverEstadoLiquidacionContado`) ──
const compraBase = { id: 'cd-500', total: 300, note: 'Compra urgente' };

const estHistorica = resolverEstadoLiquidacionContado(compraBase, null, []);
ok(
  'Compra histórica sin cuenta espejo se resuelve como pagada con saldo $0',
  estHistorica.situacion === 'pagada' && estHistorica.saldoUsd === 0 && estHistorica.abonadoUsd === 300,
  estHistorica,
);

const ctaPendiente = { id: 'cta-500', estado: 'pendiente', monto: 300, nota: '[COMPRA_DIRECTA_ID:cd-500]' };
const estPendiente = resolverEstadoLiquidacionContado(compraBase, ctaPendiente, []);
ok(
  'Compra con cuenta espejo pendiente sin abonos -> pendiente con saldo $300',
  estPendiente.situacion === 'pendiente' && estPendiente.saldoUsd === 300 && estPendiente.abonadoUsd === 0,
  estPendiente,
);

const estAbonada = resolverEstadoLiquidacionContado(compraBase, ctaPendiente, [
  { id: 'ab-1', cuenta_id: 'cta-500', monto: 120.5, fecha: '2026-12-14' },
]);
ok(
  'Compra con abono parcial de $120.50 sobre $300 -> abonada con saldo $179.50',
  estAbonada.situacion === 'abonada' && estAbonada.abonadoUsd === 120.5 && estAbonada.saldoUsd === 179.5,
  estAbonada,
);

const estCubierta = resolverEstadoLiquidacionContado(compraBase, ctaPendiente, [
  { id: 'ab-1', cuenta_id: 'cta-500', monto: 120.5, fecha: '2026-12-14' },
  { id: 'ab-2', cuenta_id: 'cta-500', monto: 179.5, fecha: '2026-12-14' },
]);
ok(
  'Compra cuyos abonos cubren el 100% -> pagada con saldo $0',
  estCubierta.situacion === 'pagada' && estCubierta.saldoUsd === 0 && estCubierta.abonadoUsd === 300,
  estCubierta,
);

const estAnul = resolverEstadoLiquidacionContado(
  { ...compraBase, total: 0, note: notaAnulada },
  { ...ctaPendiente, estado: 'anulada' },
  [],
);
ok(
  'Compra anulada -> situacion anulada con saldo $0',
  estAnul.situacion === 'anulada' && estAnul.saldoUsd === 0,
  estAnul,
);

// ── 3. Modificación de ítems + Histórico de movimientos ──
const itemsAntesConId = [
  { item_id: 'it-aceite', description: 'ACEITE HIDRÁULICO ISO 68', qty: 4, unit: 'PAILA', price: 75 },
  { item_id: 'it-filtro', description: 'FILTRO DE ACEITE CAT', qty: 2, unit: 'UND', price: 25, exento: true },
];
const itemsDespues = [
  { item_id: 'it-aceite', description: 'ACEITE HIDRÁULICO ISO 68', qty: 6, unit: 'PAILA', price: 75 }, // subió de 4 a 6
  { item_id: 'it-manguera', description: 'MANGUERA ALTA PRESIÓN 1/2', qty: 1, unit: 'UND', price: 80 }, // agregado; se quitó FILTRO
  { item_id: 'it-abrazadera', description: 'ABRAZADERA REFORZADA', qty: 2, unit: 'UND', price: 10 }, // agregado extra
];
const diffItems = calcularDiffItemsCompra(
  purchaseLinesARequirementLines(itemsAntesConId),
  purchaseLinesARequirementLines(itemsDespues),
);
ok(
  'calcularDiffItemsCompra con purchaseLinesARequirementLines detecta agregados, eliminados y modificados con montos exactos',
  diffItems.hayCambios === true &&
    diffItems.cambiosItems.filter((x) => x.accion === 'agregado').length === 2 &&
    diffItems.cambiosItems.filter((x) => x.accion === 'eliminado').length === 1 &&
    diffItems.cambiosItems.filter((x) => x.accion === 'modificado').length === 1 &&
    diffItems.montoAntesUsd === 350 &&
    diffItems.montoDespuesUsd === 550,
  diffItems,
);

const notaHist = anexarEventoHistorial('Nota limpia', {
  tipo: 'items_modificados',
  fecha: '2026-12-14T16:00:00Z',
  usuarioNombre: 'Gabriela',
  origen: 'por_pagar',
  titulo: 'Ítems modificados',
  detalle: diffItems.resumenTexto,
  cambiosItems: diffItems.cambiosItems,
});
const timeline = construirTimelineExpediente({
  req: null,
  cuenta: {
    id: 'cta-500',
    tipo: 'por_pagar',
    estado: 'pendiente',
    concepto: 'Compra urgente CD-0500',
    monto: 530,
    nota: notaHist,
    created_at: '2026-12-14T10:00:00Z',
  },
  abonos: [{ id: 'ab-1', cuenta_id: 'cta-500', monto: 100, fecha: '2026-12-14', metodo: 'PAGO MÓVIL', referencia: '998811' }],
});
ok(
  'TimelineExpediente cuenta modificaciones de ítems y abonos registrados en compra de contado',
  Array.isArray(timeline) &&
    timeline.filter((e) => e.tipo === 'items_modificados').length === 1 &&
    timeline.some((e) => e.tipo === 'abono_registrado' || e.tipo === 'pago_registrado'),
  timeline,
);

// ── 4. Exclusión de compras directas anuladas en Inteligencia de Flota y Reporte de Compras ──
const eventosFlota = consolidarEventosFlota(
  {
    machinery: [{ id: 'm-1', code: 'CAT-320D', plate: 'A11BC2D', company_id: 'co-1' }],
    vehicles: [],
    suppliers: [{ id: 's-1', name: 'PROV TEST' }],
    cuentas: [],
    requirements: [],
    directPurchases: [
      {
        id: 'cd-activa',
        code: 'CD-0001',
        company_id: 'co-1',
        supplier_id: 's-1',
        machinery_id: 'm-1',
        total: 200,
        items: [{ description: 'CORREA', qty: 1, price: 200 }],
        note: 'Activa',
        created_at: '2026-12-14T12:00:00Z',
      },
      {
        id: 'cd-anulada',
        code: 'CD-0002',
        company_id: 'co-1',
        supplier_id: 's-1',
        machinery_id: 'm-1',
        total: 950,
        items: [{ description: 'BOMBA ANULADA', qty: 1, price: 950 }],
        note: notaAnulada,
        created_at: '2026-12-14T13:00:00Z',
      },
    ],
  },
  { desde: '2026-12-01', hasta: '2026-12-31' },
);
const sumaFlotaUsd = eventosFlota.reduce((s, e) => s + (Number(e.montoUsd) || 0), 0);
ok(
  'Inteligencia de Flota suma solo la compra directa activa ($200) e ignora la anulada ($950)',
  eventosFlota.length === 1 && sumaFlotaUsd === 200,
  { len: eventosFlota.length, sumaFlotaUsd },
);

const repComprasSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReporteComprasModal.tsx'), 'utf8');
ok(
  'ReporteComprasModal evita duplicar compras directas con cuenta espejo y excluye anuladas',
  repComprasSrc.includes('cdIdsProcesados') && repComprasSrc.includes('esCompraDirectaAnulada(cd)'),
);

// ── 5. Columnas Kanban y Verificación Estática de los 4 Bloques Homologados + CERO DELETE ──
ok(
  'COLUMNAS_DIRECTAS incluye pendiente_pago, por_revision, revisada y anulada',
  ['pendiente_pago', 'por_revision', 'revisada', 'anulada'].every((id) => COLUMNAS_DIRECTAS.some((c) => c.id === id)),
);

const blockSrc = fs.readFileSync(path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');
const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
const manualSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');

ok('ComprasScreen integra CompraContadoAccionesBlock en ComprasDirectasTab', comprasSrc.includes('<CompraContadoAccionesBlock'));
ok('Bloque 1: Plan de Pago + TimelineExpedienteBox presentes', blockSrc.includes('📋 PLAN DE PAGO') && blockSrc.includes('<PlanPagoModal') && blockSrc.includes('<TimelineExpedienteBox'));
ok(
  'Bloque 2: Subir Factura(s), Sin factura (justificado) y Subir Comprobante(s) con cámara + galería',
  blockSrc.includes('Subir Factura(s)') &&
    blockSrc.includes('Sin factura (justificado)') &&
    blockSrc.includes('Subir Comprobante(s) de Pago') &&
    blockSrc.includes('takePhotoAndUpload') &&
    blockSrc.includes('pickAndUploadDocFiles') &&
    blockSrc.includes('validarMotivoSinFactura'),
);
ok(
  'Bloque 3: Modificar Ítems (Quitar / Agregar), Recibo de pago y Mensaje / PDF de pago',
  blockSrc.includes('Modificar Ítems (Quitar / Agregar)') &&
    blockSrc.includes('Recibo de pago') &&
    blockSrc.includes('reciboCuentaHtml') &&
    blockSrc.includes('Mensaje / PDF de pago') &&
    blockSrc.includes('<MensajeCuentaModal'),
);
ok(
  'Bloque 4: Marcar pagada / Volver a pendiente, Registrar abono y Anular',
  blockSrc.includes('Marcar pagada') &&
    blockSrc.includes('Volver a pendiente') &&
    blockSrc.includes('Registrar abono') &&
    blockSrc.includes('⛔ Anular'),
);
ok(
  'Regla sagrada: CERO DELETE sobre direct_purchases o cuentas en CompraContadoAccionesBlock',
  !/from\(['"]direct_purchases['"]\)\.delete/.test(blockSrc) &&
    !/from\(['"]cuentas['"]\)\.delete/.test(blockSrc),
);
ok(
  'ManualScreen documenta las acciones homologadas con fecha 14/12/2026',
  manualSrc.includes('14/12/2026') && manualSrc.includes('ACCIONES HOMOLOGADAS DE POR PAGAR EN COMPRAS DE CONTADO / URGENTES'),
);

console.log(`\n⚡ Homologación Compras de Contado ↔ Por Pagar: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
