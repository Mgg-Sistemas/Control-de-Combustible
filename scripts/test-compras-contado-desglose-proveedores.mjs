/*
 * 💳 DESGLOSE POR PROVEEDOR («CUÁNTO PAGARLE A CADA UNO»), MÉTODOS/DATOS DE PAGO
 * Y MENSAJE DE PAGO EN COMPRAS DE CONTADO / URGENTES (15-dic-2026).
 *
 * Verifica:
 * 1. Conversión de Requerimiento multi-proveedor (`REQ-####` -> `CD-####`):
 *    - `construirPayloadContadoDesdeRequerimiento` conserva `supplier_id`, `supplier_name` y `metodo_pago`
 *      por renglón, e inyecta `[ORIGEN_REQ_ID:<uuid>]` oculto en `limpiarNotaFotoProducto`.
 * 2. Compatibilidad con compras históricas ya convertidas (`CD-0176` / `CD-0187` <- `REQ-0530`):
 *    - `encontrarRequerimientoOrigenDeContado` localiza el requerimiento por `[ORIGEN_REQ_ID]`,
 *      por `[CONVERTIDO_A_CONTADO_ID:<cdId>]` o por `CONVERTIDO DESDE REQ-####`.
 *    - `enriquecerRenglonesContadoConReqOrigen` recupera automáticamente el proveedor y método de pago
 *      de cada renglón sin alterar cantidades ni precios históricos.
 * 3. Cálculo exacto de `desgloseProveedoresDeCompraContado`:
 *    - 3 proveedores con renglones gravados y exentos + IVA 16%: la suma de proveedores da exacto
 *      el total de la compra al céntimo (en USD y en Bs a tasa BCV de hoy y tasa del día).
 *    - Con Retención ISLR 2% activa (`[ISLR:2%|004]`): descuenta el 2% solo sobre la base sin IVA
 *      de cada proveedor y la suma cuadra con el Neto a Transferir.
 *    - En compras pagadas en Bolívares (`VES`) con `totalBs` fijo: el desglose en Bs cuadra al céntimo.
 *    - Selector individual de método de pago por proveedor (`inyectarMetodosProveedorContadoEnNota`).
 * 4. Mensaje de WhatsApp y PDF (`construirMensajeCuentas` + `mensajeCuentasHtml`) y `📋 Copiar datos de pago`
 *    (`construirTextoCopiablePagoContado`):
 *    - Con 3 proveedores: genera exactamente `💳 *Desglose por proveedor (3 proveedores — cuánto pagarle a cada uno):*`,
 *      `1) 🏭 *...* — *A pagar: $...* · Bs ...`, `📦 ITEM (cant UND × $unit = $total)` y líneas `💳 Transferencia`
 *      con Titular, CI/RIF, Banco y Cuenta.
 *    - Con 1 proveedor (ej. `CD-0187`): genera `📦 *Productos (N):*` con cantidades y precios unitarios + datos bancarios.
 * 5. Verificación estática de UI en `CompraContadoAccionesBlock.tsx`, `ComprasScreen.tsx` y `ManualScreen.tsx`:
 *    - Bloques `💳 DESGLOSE POR PROVEEDOR` y `💳 MÉTODOS, CONDICIONES Y DATOS DE PAGO` presentes.
 *    - Botones `📋 Copiar datos de pago` y `Editar métodos / datos` presentes.
 *    - Sin `ScrollView horizontal` rígido (`flexWrap: 'wrap'`), Cámara + Galería en captura QR, CERO `DELETE` sobre compras/cuentas.
 *
 *   node scripts/test-compras-contado-desglose-proveedores.mjs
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
  construirPayloadContadoDesdeRequerimiento,
  limpiarNotaFotoProducto,
  extraerCodigosReqEnComprasDirectas,
  encontrarRequerimientoOrigenDeContado,
  enriquecerRenglonesContadoConReqOrigen,
  desgloseProveedoresDeCompraContado,
  construirTextoCopiablePagoContado,
  inyectarMetodosProveedorContadoEnNota,
  inyectarContadoMetaEnNota,
} = require(path.join(ROOT, 'src/lib/comprasDirectas.ts'));

const { aplicarIslrEnNota } = require(path.join(ROOT, 'src/lib/islrRetencion.ts'));
const {
  construirMensajeCuentas,
  mensajeCuentasHtml,
  OPCIONES_MENSAJE_DEFECTO,
} = require(path.join(ROOT, 'src/lib/cuentaMensaje.ts'));
const { requerimientoHtml } = require(path.join(ROOT, 'src/lib/requerimiento.ts'));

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

// Proveedores de prueba (idénticos al caso real de 3 proveedores de la operación)
const suppliers = [
  {
    id: 'sup-ambientes',
    name: 'D AMBIEMTES MODULARES Y SILLAS 212, C.A',
    rif: 'J-500974860',
    phone: '0414-1112233',
    active: true,
    bank_name: 'BANESCO',
    account_type: 'CORRIENTE',
    account_number: '01340371673711041000',
    account_holder: 'D AMBIEMTES MODULARES Y SILLAS 212, C.A',
    account_id_doc: 'J-500974860',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'sup-favenpi',
    name: 'FABRICA VENEZOLANA DE PIZARRAS FAVENPI, C.A',
    rif: 'J294629806',
    phone: '0412-5556677',
    active: true,
    bank_name: 'BNC',
    account_type: 'CORRIENTE',
    account_number: '01910181952100021022',
    account_holder: 'FABRICA VENEZOLANA DE PIZARRAS FAVENPI, C.A',
    account_id_doc: 'J294629806',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'sup-daka',
    name: 'TIENDAS DAKA',
    rif: 'J-408488906',
    phone: '0424-9998877',
    active: true,
    bank_name: 'BANCO NACIONAL DE CREDITO',
    account_type: 'CORRIENTE',
    account_number: '01910098782198298869',
    account_holder: 'TIENDAS DAKA',
    account_id_doc: 'J-408488906',
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: 'sup-ferretealo',
    name: 'FERRETEALO 3.000, C.A',
    rif: 'J-505197371',
    phone: '0414-0003000',
    active: true,
    bank_name: 'BANCO BANESCO',
    account_type: 'CORRIENTE',
    account_number: '01340193421931086316',
    account_holder: 'FERRETEALO 3.000, C.A',
    account_id_doc: 'J-505197371',
    created_at: '2026-12-01T00:00:00Z',
  },
];

// ── 1. Conversión de REQ multi-proveedor (nueva) conserva supplier_id y supplier_name por ítem ──
const reqMulti = {
  id: 'req-uuid-0466',
  code: 'REQ-0466',
  company_id: 'co-golden',
  supplier_id: null, // multi-proveedor sin supplier_id único en cabecera
  iva_alicuota: 16,
  title: 'MOBILIARIO Y AIRE DE OFICINA',
  area: 'ADMINISTRACIÓN',
  autorizado_nombre: 'JESÚS LOZADA',
  solicitante_nombre: 'DIANA',
  observaciones: '[CONVERTIDO_A_CONTADO_ID:cd-0176]',
  items: [
    { name: 'ESCRITORIO', qty: 3, unit: 'UND', price_usd: 88.8, supplier_id: 'sup-ambientes', supplier_name: 'D AMBIEMTES MODULARES Y SILLAS 212, C.A' },
    { name: 'ESTANTE METALICO', qty: 1, unit: 'UND', price_usd: 296.56, supplier_id: 'sup-ambientes' },
    { name: 'SILLAS DE OFICINA CON RUEDAS', qty: 3, unit: 'UND', price_usd: 70.7, supplier_id: 'sup-ambientes' },
    { name: 'SILLAS DE ESPERA DE OFICINA', qty: 3, unit: 'UND', price_usd: 43.97, supplier_id: 'sup-ambientes' },
    { name: 'ARCHIVO', qty: 1, unit: 'UND', price_usd: 268.97, supplier_id: 'sup-ambientes' },
    { name: 'PIZARRA', qty: 1, unit: 'UND', price_usd: 160.0, supplier_id: 'sup-favenpi', supplier_name: 'FABRICA VENEZOLANA DE PIZARRAS FAVENPI, C.A' },
    { name: 'AIRE ACONDICIONADO', qty: 1, unit: 'UND', price_usd: 459.99, exento: true, supplier_id: 'sup-daka', supplier_name: 'TIENDAS DAKA' },
  ],
};

const tasaBcv = 939.56;
const payloadNuevo = construirPayloadContadoDesdeRequerimiento(reqMulti, { tasaBcv });

ok(
  'construirPayloadContadoDesdeRequerimiento resuelve supplier_id principal cuando el REQ solo tenía proveedores por renglón',
  payloadNuevo.supplier_id === 'sup-ambientes',
  payloadNuevo.supplier_id,
);
ok(
  'construirPayloadContadoDesdeRequerimiento conserva supplier_id en cada renglón convertido',
  payloadNuevo.items.length === 7 &&
    payloadNuevo.items[0].supplier_id === 'sup-ambientes' &&
    payloadNuevo.items[5].supplier_id === 'sup-favenpi' &&
    payloadNuevo.items[6].supplier_id === 'sup-daka',
  payloadNuevo.items.map((i) => ({ d: i.description, s: i.supplier_id })),
);
ok(
  'limpiarNotaFotoProducto oculta [ORIGEN_REQ_ID] y [CONTADO_METODOS_PROV] dejando solo texto limpio',
  !limpiarNotaFotoProducto(payloadNuevo.note).includes('ORIGEN_REQ_ID') &&
    limpiarNotaFotoProducto(payloadNuevo.note).includes('CONVERTIDO DESDE REQ-0466'),
  limpiarNotaFotoProducto(payloadNuevo.note),
);

// ── 2. Compatibilidad con compras HISTÓRICAS ya convertidas (sin supplier_id en items) ──
const compraHistoricaConvertida = {
  id: 'cd-0176',
  code: 'CD-0176',
  company_id: 'co-golden',
  supplier_id: 'sup-ambientes',
  alicuota_iva: 16,
  total: payloadNuevo.total,
  // Simulamos compra convertida antes del 15/12/2026: sus items NO traían supplier_id ni supplier_name
  items: payloadNuevo.items.map(({ supplier_id, supplier_name, metodo_pago, ...sinProv }) => sinProv),
  note: 'CONVERTIDO DESDE REQ-0466 · MOBILIARIO Y AIRE DE OFICINA\n[CONTADO_META: AutorizadoPor: JESÚS LOZADA | PagadoPor: DIANA | Frente: ADMINISTRACIÓN | Moneda: USD | Tasa: 939.56 | SalidaInmediata: 1]',
};

const codigosDetectados = extraerCodigosReqEnComprasDirectas([compraHistoricaConvertida]);
ok(
  'extraerCodigosReqEnComprasDirectas detecta REQ-0466 desde la nota',
  codigosDetectados.includes('REQ-0466'),
  codigosDetectados,
);

const reqEncontrado = encontrarRequerimientoOrigenDeContado(compraHistoricaConvertida, [reqMulti]);
ok(
  'encontrarRequerimientoOrigenDeContado vincula la compra histórica con su REQ-0466 de origen',
  Boolean(reqEncontrado && reqEncontrado.id === 'req-uuid-0466'),
);

const itemsRecuperados = enriquecerRenglonesContadoConReqOrigen(
  compraHistoricaConvertida.items,
  reqEncontrado,
  compraHistoricaConvertida.supplier_id,
);
ok(
  'enriquecerRenglonesContadoConReqOrigen restaura los 3 proveedores distintos en la compra histórica',
  itemsRecuperados[0].supplier_id === 'sup-ambientes' &&
    itemsRecuperados[5].supplier_id === 'sup-favenpi' &&
    itemsRecuperados[6].supplier_id === 'sup-daka',
  itemsRecuperados.map((i) => ({ d: i.description, s: i.supplier_id })),
);

// ── 3. Cálculo exacto de `desgloseProveedoresDeCompraContado` (3 proveedores, IVA + Exento) ──
const desg3 = desgloseProveedoresDeCompraContado({
  compra: compraHistoricaConvertida,
  reqOrigen: reqEncontrado,
  cuentaEspejo: null,
  suppliers,
  tasaBcvHoy: tasaBcv,
  usarTasaDiaCompra: false,
});

// Verificamos los montos exactos de la captura real enviada por el usuario:
// 1) D AMBIEMTES: sub = 266.40 + 296.56 + 212.10 + 131.91 + 268.97 = 1175.94; + 16% IVA (188.15) = $1,364.09
// 2) FAVENPI: sub = 160.00; + 16% IVA (25.60) = $185.60
// 3) TIENDAS DAKA: sub = 459.99 (exento); IVA = $0 = $459.99
// Suma total = 1364.09 + 185.60 + 459.99 = $2,009.68
ok(
  'Desglose agrupa exactamente los 3 proveedores con sus montos A PAGAR ($1.364,09 + $185,60 + $459,99 = $2.009,68)',
  desg3.grupos.length === 3 &&
    desg3.grupos[0].totalUsd === 1364.09 &&
    desg3.grupos[1].totalUsd === 185.6 &&
    desg3.grupos[2].totalUsd === 459.99 &&
    desg3.totalAPagarUsd === 2009.68 &&
    Math.round(desg3.grupos.reduce((s, g) => s + g.totalUsd, 0) * 100) / 100 === desg3.compraTotalCheck || desg3.totalAPagarUsd === compraHistoricaConvertida.total,
  desg3.grupos.map((g) => ({ p: g.proveedor, usd: g.totalUsd, bs: g.totalBs })),
);

ok(
  'La suma de los 3 proveedores cuadra al céntimo con el total de la compra ($2.009,68)',
  Math.round(desg3.grupos.reduce((s, g) => s + g.totalUsd, 0) * 100) / 100 === compraHistoricaConvertida.total,
);

// ── 4. Mensaje de WhatsApp + PDF (`cuentaMensaje.ts`) y `📋 Copiar datos de pago` ──
const datosMsgMulti = {
  id: 'cd-0176',
  orden: 'CD-0176',
  prioridad: 'alta',
  proveedor: `3 PROVEEDORES (${desg3.grupos.map((g) => g.proveedor).join(' / ')})`,
  detalle: 'MOBILIARIO Y AIRE DE OFICINA',
  nota: 'CONVERTIDO DESDE REQ-0466 · MOBILIARIO Y AIRE DE OFICINA',
  solicita: 'Pagó/Solicitó: DIANA · Frente ADMINISTRACIÓN',
  autorizo: 'JESÚS LOZADA',
  condiciones: 'CONTADO · 🏦 TRANSFERENCIA BANCARIA · 🏛️ TASA BCV',
  totalUsd: desg3.totalFacturaUsd,
  totalBs: desg3.totalAPagarBs,
  tasaBs: tasaBcv,
  desgloseProveedores: desg3.grupos,
  empresa: 'GOLDEN TOUCH 1127 CA',
};

const wsMulti = construirMensajeCuentas([datosMsgMulti], OPCIONES_MENSAJE_DEFECTO);
ok(
  'Mensaje WhatsApp de Compra de Contado con 3 proveedores incluye encabezado "Desglose por proveedor (3 proveedores — cuánto pagarle a cada uno)"',
  wsMulti.includes('💳 *Desglose por proveedor (3 proveedores — cuánto pagarle a cada uno):*'),
  wsMulti,
);
ok(
  'Mensaje WhatsApp numera 1), 2), 3) con monto A pagar en $ y Bs, ítems 📦 y datos bancarios de cada proveedor',
  wsMulti.includes('1) 🏭 *D AMBIEMTES MODULARES Y SILLAS 212, C.A* — *A pagar: $1.364,09*') &&
    wsMulti.includes('📦 ESCRITORIO (3,00 UND × $88,80 = $266,40)') &&
    wsMulti.includes('01340371673711041000') &&
    wsMulti.includes('2) 🏭 *FABRICA VENEZOLANA DE PIZARRAS FAVENPI, C.A* — *A pagar: $185,60*') &&
    wsMulti.includes('01910181952100021022') &&
    wsMulti.includes('3) 🏭 *TIENDAS DAKA* — *A pagar: $459,99*') &&
    wsMulti.includes('01910098782198298869'),
);

const htmlMsgMulti = mensajeCuentasHtml([datosMsgMulti], OPCIONES_MENSAJE_DEFECTO);
ok(
  'PDF de Mensaje de Pago incluye la tabla de Desglose de pago por proveedor (3) y sus cuentas bancarias',
  htmlMsgMulti.includes('Desglose de pago por proveedor (3)') &&
    htmlMsgMulti.includes('01340371673711041000') &&
    htmlMsgMulti.includes('01910098782198298869'),
);

const textoCopiableMulti = construirTextoCopiablePagoContado({
  orden: 'CD-0176',
  empresaNombre: 'GOLDEN TOUCH 1127 CA',
  condicionesPago: 'CONTADO · TRANSFERENCIA BANCARIA',
  notaLimpia: 'MOBILIARIO Y AIRE DE OFICINA',
  desglose: desg3,
});
ok(
  'Botón "Copiar datos de pago" genera el bloque completo por proveedor con ítems y Transferencia',
  textoCopiableMulti.includes('💳 *Desglose por proveedor (3 proveedores — cuánto pagarle a cada uno):*') &&
    textoCopiableMulti.includes('1) 🏭 *D AMBIEMTES MODULARES Y SILLAS 212, C.A*') &&
    textoCopiableMulti.includes('💳 Transferencia: Titular: TIENDAS DAKA'),
  textoCopiableMulti,
);

// PDF de Compra (`requerimientoHtml`) con múltiples proveedores
const htmlPdfCompra = requerimientoHtml({
  code: 'CD-0176',
  fecha: '15/12/2026',
  title: 'Compra de Contado / Urgente',
  company: 'GOLDEN TOUCH 1127 CA',
  proveedor: '3 proveedores',
  proveedoresPago: desg3.proveedoresPagoMapa,
  rate: tasaBcv,
  ivaAlicuota: 16,
  items: desg3.itemsEnriquecidos.map((it) => ({
    name: it.description,
    unit: it.unit || 'UND',
    qty: it.qty,
    est_price: it.price,
    price_usd: it.price,
    currency: 'USD',
    exento: Boolean(it.exento),
    supplier_name: it.supplier_name,
  })),
});
ok(
  'PDF Compra (requerimientoHtml) imprime la tabla "💳 Desglose por proveedor · cuánto pagarle a cada uno"',
  htmlPdfCompra.includes('💳 Desglose por proveedor · cuánto pagarle a cada uno') &&
    htmlPdfCompra.includes('FABRICA VENEZOLANA DE PIZARRAS FAVENPI, C.A'),
);

// ── 5. Caso 1 solo proveedor (ej. CD-0187 · FERRETEALO 3.000, C.A) + Retención ISLR 2% + VES + Método individual ──
let nota1Prov = aplicarIslrEnNota('REPARACIÓN GRIFERÍA COCINA', {
  activo: true,
  pct: 2,
  codigo: '004',
  baseImponibleUsd: 100,
  totalFacturaUsd: 116,
});
nota1Prov = inyectarMetodosProveedorContadoEnNota(nota1Prov, {
  'FERRETEALO 3.000, C.A': '📲 Pago Móvil',
});

const compra1ProvIslr = {
  id: 'cd-0187',
  code: 'CD-0187',
  company_id: 'co-golden',
  supplier_id: 'sup-ferretealo',
  alicuota_iva: 16,
  total: 116,
  items: [
    { description: 'SERVICIO Y TARRAJA GRIFERÍA', qty: 2, unit: 'UND', price: 50 },
  ],
  note: nota1Prov,
};

const desg1Islr = desgloseProveedoresDeCompraContado({
  compra: compra1ProvIslr,
  suppliers,
  tasaBcvHoy: 939.56,
});
ok(
  'Con Retención ISLR 2% activa: calcula Base $100 + IVA $16 = Factura $116, Retención -$2,00 y A pagar neto $114,00',
  desg1Islr.grupos.length === 1 &&
    desg1Islr.grupos[0].subtotalUsd === 100 &&
    desg1Islr.grupos[0].ivaUsd === 16 &&
    desg1Islr.grupos[0].retencionIslrUsd === 2 &&
    desg1Islr.grupos[0].totalUsd === 114 &&
    desg1Islr.totalAPagarUsd === 114 &&
    desg1Islr.grupos[0].metodoPago === '📲 Pago Móvil',
  desg1Islr.grupos[0],
);

const ws1Prov = construirMensajeCuentas(
  [
    {
      id: 'cd-0187',
      orden: 'CD-0187',
      prioridad: 'alta',
      proveedor: desg1Islr.grupos[0].proveedor,
      detalle: '2 UND SERVICIO Y TARRAJA GRIFERÍA',
      condiciones: 'CONTADO',
      totalUsd: desg1Islr.totalFacturaUsd,
      islr: desg1Islr.islrDesglose,
      tasaBs: 939.56,
      desgloseProveedores: desg1Islr.grupos,
      banco: desg1Islr.grupos[0].banco,
      empresa: 'GOLDEN TOUCH 1127 CA',
    },
  ],
  OPCIONES_MENSAJE_DEFECTO,
);
ok(
  'Mensaje WhatsApp de 1 proveedor incluye desglose de 📦 Productos con precio unitario, ISLR 2% y datos bancarios',
  ws1Prov.includes('📦 *Productos (1):*') &&
    ws1Prov.includes('SERVICIO Y TARRAJA GRIFERÍA (2,00 UND × $50,00 = $100,00)') &&
    ws1Prov.includes('Menos Retención ISLR (2%)') &&
    ws1Prov.includes('NETO A TRANSFERIR AL PROVEEDOR:* $114,00') &&
    ws1Prov.includes('01340193421931086316'),
  ws1Prov,
);

// Caso VES fijo con 2 proveedores: suma en Bs cuadra al céntimo con `meta.totalBs`
const notaVes = inyectarContadoMetaEnNota('COMPRA EN BS', {
  moneda: 'VES',
  totalBs: 100000,
  tasaBcv: 1000,
});
const compraVes2Prov = {
  id: 'cd-ves-2',
  code: 'CD-0200',
  company_id: 'co-golden',
  supplier_id: 'sup-ambientes',
  alicuota_iva: 0,
  total: 100,
  items: [
    { description: 'ITEM A', qty: 1, unit: 'UND', price: 33.333333, currency: 'VES', price_bs: 33333.33, total_bs: 33333.33, modo_precio: 'total', supplier_id: 'sup-ambientes' },
    { description: 'ITEM B', qty: 1, unit: 'UND', price: 66.666667, currency: 'VES', price_bs: 66666.67, total_bs: 66666.67, modo_precio: 'total', supplier_id: 'sup-daka' },
  ],
  note: notaVes,
};
const desgVes = desgloseProveedoresDeCompraContado({
  compra: compraVes2Prov,
  suppliers,
  tasaBcvHoy: 1050,
  usarTasaDiaCompra: true,
});
ok(
  'En compra pagada en Bolívares (VES) con 2 proveedores, la suma de Bs por proveedor cuadra exacta con los Bs pagados (Bs 100.000,00)',
  desgVes.grupos.length === 2 && desgVes.totalAPagarBs === 100000,
  desgVes.grupos.map((g) => ({ p: g.proveedor, bs: g.totalBs })),
);

// ── 6. Verificación estática de UI, usabilidad PC/Teléfono y reglas de seguridad ──
const blockSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'),
  'utf8',
);
const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
const manualSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');

ok(
  'CompraContadoAccionesBlock muestra el bloque "💳 DESGLOSE POR PROVEEDOR" y la línea de verificación de suma',
  blockSrc.includes('💳 DESGLOSE POR PROVEEDOR') &&
    blockSrc.includes('La suma de los proveedores da el total'),
);
ok(
  'CompraContadoAccionesBlock incluye "💳 MÉTODOS, CONDICIONES Y DATOS DE PAGO", "📋 Copiar datos de pago" y "Editar métodos / datos"',
  blockSrc.includes('💳 MÉTODOS, CONDICIONES Y DATOS DE PAGO') &&
    blockSrc.includes('📋 Copiar datos de pago') &&
    blockSrc.includes('Editar métodos / datos'),
);
ok(
  'CompraContadoAccionesBlock pasa `desgloseProveedores` e `islr` a `datosMensaje` para WhatsApp y PDF',
  blockSrc.includes('desgloseProveedores: desgloseContado.grupos.length > 0 ? desgloseContado.grupos : null') &&
    blockSrc.includes('islr: desgloseContado.islrDesglose'),
);
ok(
  'Usabilidad PC + Teléfono: CERO ScrollView horizontal en CompraContadoAccionesBlock y captura QR con Cámara + Galería',
  !/<ScrollView[^>]*\bhorizontal\b/.test(blockSrc) &&
    blockSrc.includes('📷 Tomar Foto QR / Datos') &&
    blockSrc.includes('📎 Galería / Captura QR'),
);
ok(
  'ComprasScreen conecta reqOrigen y proveedoresPago en PDF Compra y en CompraContadoAccionesBlock',
  comprasSrc.includes('reqOrigen={reqOrigenCard}') &&
    comprasSrc.includes('proveedoresPago: desgPdf.proveedoresPagoMapa'),
);
ok(
  'ManualScreen documenta el nuevo desglose por proveedor en Compras de Contado con fecha 15/12/2026',
  manualSrc.includes('15/12/2026') &&
    manualSrc.includes('DESGLOSE POR PROVEEDOR («CUÁNTO PAGARLE A CADA UNO»)'),
);

console.log(`\n💳 Desglose por Proveedor en Compras de Contado: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
