/*
 * ✍️ FIRMA DE CHELY EN PDF DE COMPRAS, RESUMEN DIARIO DE APROBACIONES Y
 * BANDEJA «PAGADAS — POR REVISIÓN DE CHELY» (10-dic-2026).
 *
 * Verifica:
 * 1. Resolución de la firma escaneada de Chely / Cheli / Chelli / Jesús Lozada / Gerencia General (`FIRMA_DATA_URI`)
 *    y Dorianne (`FIRMA2_DATA_URI`), sin estampar firma cuando aprueba otro usuario intermedio (ej. Diana) mientras
 *    `[APROBADO_CXP: Estado: pendiente]`.
 * 2. Estampado automático de la firma de Chely en TODOS los PDF de compras aprobadas:
 *    - PDF de Requerimiento (`armarReqPdfData` + `requerimientoHtml`), conservándose cuando el estado pasa a
 *      `esperando_recepcion`, `pagado` o `recibido`, y NUNCA en `pendiente` ni `rechazado`.
 *    - Recibo de Pago (`reciboCuentaHtml` con `firmaAutorizacion`).
 *    - Ficha PDF de Solicitud de Pago (`mensajeCuentasHtml` con `firmaAutorizacion`).
 *    - Orden de Servicio PDF (`generarCuerpoHtmlOrdenServicio` con `firmaAutorizacion`).
 *    - Reporte Consolidado de Cuentas por Pagar (`armarReporteCuentas` con `firmaAutorizacion`).
 * 3. Resumen diario de aprobaciones (`calcularResumenDiarioAprobacionesCxp` y `agruparCuentasPorFechaAprobacion`):
 *    - Conserva el monto total aprobado del día aunque varias compras aprobadas hoy pasen a `pagada` horas después.
 *    - Distingue autorizaciones previas al pago vs. compras de contado revisadas post-pago.
 * 4. Bandeja y columna Kanban de Compras de Contado «Pagadas — Por revisión de Chely» (`por_revision`):
 *    - Cuenta y suma en `tarjetasFiltroCxp.por_revision` usando `monto`, con impacto $0.00 en `TOTAL PENDIENTE`.
 *    - Clasifica en columna Kanban `por_revision` cuando `requiereRevisionPostPago` es true, y pasa a `pagada` una vez revisada.
 *    - Ida y vuelta + limpieza visual de la etiqueta `[REVISION_CONTADO_CXP: ...]`.
 *
 *   node scripts/test-compras-chely-firma-resumen-revision.mjs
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
        `<!doctype html><html><head><title>${opts.title || ''}</title><style>${opts.extraCss || ''}</style></head><body><h1>${opts.title || ''}</h1><h2>${opts.subtitle || ''}</h2>${opts.body || ''}</body></html>`,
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

const { FIRMA_DATA_URI, FIRMA2_DATA_URI } = require(path.join(ROOT, 'src/lib/firmaData.ts'));
const {
  FIRMA_CHELY_INFO,
  resolverFirmanteCompra,
  requerimientoHtml,
} = require(path.join(ROOT, 'src/lib/requerimiento.ts'));
const { armarReqPdfData } = require(path.join(ROOT, 'src/lib/requerimientoPdfDatos.ts'));
const { reciboCuentaHtml } = require(path.join(ROOT, 'src/lib/reciboCuenta.ts'));
const { generarCuerpoHtmlOrdenServicio } = require(path.join(ROOT, 'src/lib/serviciosFlujo.ts'));
const { mensajeCuentasHtml, OPCIONES_MENSAJE_DEFECTO } = require(path.join(ROOT, 'src/lib/cuentaMensaje.ts'));
const { armarReporteCuentas, OPCIONES_CUENTAS_POR_DEFECTO, COLUMNAS_POR_DEFECTO } = require(path.join(ROOT, 'src/lib/cuentasReporte.ts'));
const {
  inyectarAprobacionCxpEnNota,
  extraerRevisionContadoCxp,
  inyectarRevisionContadoCxpEnNota,
  limpiarNotaCuentasVisual,
} = require(path.join(ROOT, 'src/lib/cuentasPago.ts'));
const {
  calcularTotalesKpiCxp,
  calcularTarjetasFiltroCxp,
  agruparCuentasPorFechaAprobacion,
  calcularResumenDiarioAprobacionesCxp,
} = require(path.join(ROOT, 'src/lib/cuentasEmpresa.ts'));
const {
  COLUMNAS_POR_PAGAR,
  resolverColumnaPorPagar,
} = require(path.join(ROOT, 'src/lib/comprasVista.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const ok = (name, cond, detail) => {
  if (cond) {
    pass++;
  } else {
    fail++;
    failures.push(`✗ ${name}${detail !== undefined ? ` (${JSON.stringify(detail)})` : ''}`);
  }
};

// ── 1. Resolución de firmante (Chely / Cheli / Chelli / Jesús Lozada / Dorianne) ──
for (const alias of ['Chely', 'CHELI', 'Chelli', 'Jesús Lozada', 'JESUS LOZADA', 'Gerente General', 'Director General']) {
  const f = resolverFirmanteCompra(alias);
  ok(`resolverFirmanteCompra reconoce "${alias}" con FIRMA_DATA_URI`, Boolean(f && f.img === FIRMA_DATA_URI && f.label === 'Aprobado por Director General'));
}
const fDor = resolverFirmanteCompra('Dorianne');
ok('resolverFirmanteCompra reconoce a Dorianne con FIRMA2_DATA_URI', Boolean(fDor && fDor.img === FIRMA2_DATA_URI && fDor.flip === true));
ok('resolverFirmanteCompra devuelve null para analista/jefa sin firma escaneada ("Diana")', resolverFirmanteCompra('Diana') === null);

// ── 2. Estampado y conservación de firma en PDF de Requerimiento en todos los estados post-aprobación ──
const reqBase = {
  id: 'req-101',
  code: 'REQ-0101',
  created_at: '2026-12-10T12:00:00Z',
  title: 'Aceite hidráulico 68',
  note: 'Reposición urgente',
  company_id: 'co-1',
  supplier_id: 'sup-1',
  requested_by_name: 'Pedro',
  decided_by_name: 'Diana',
  status: 'aprobado',
  observaciones: '[ENVIADO_CXP: Por: Diana]\n[APROBADO_CXP: Estado: pendiente | Por: Diana | Id: u-1 | Fecha: 2026-12-10T12:10:00Z]',
  items: [
    { name: 'PAILA ACEITE HIDRÁULICO 68', unit: 'PAILA', qty: 5, est_price: 80, price_usd: 80, currency: 'USD', exento: false },
  ],
};
const ctxPdf = {
  suppliers: [{ id: 'sup-1', name: 'LUBRICANTES LA GUAIRA C.A.' }],
  companyName: () => 'GOLDEN TOUCH 1127 C.A.',
  rate: 50,
};

// 2a. Enviado a Por Pagar por Diana pero AÚN pendiente de aprobación de Chely → NO lleva firma de Chely
const datosSinChely = await armarReqPdfData(reqBase, ctxPdf);
const htmlSinChely = requerimientoHtml(datosSinChely);
ok('Requerimiento enviado por Diana pero pendiente de Chely NO estampa FIRMA_DATA_URI', !htmlSinChely.includes(FIRMA_DATA_URI) && htmlSinChely.includes('Aprobado por (jefe)'));

// 2b. Aprobado por Chely en Por Pagar → SÍ estampa FIRMA_DATA_URI y conserva la firma en pagado/esperando_recepcion/recibido
const obsAprobChely = inyectarAprobacionCxpEnNota(reqBase.observaciones, {
  estado: 'aprobado',
  aprobadoPor: 'Chely',
  aprobadoPorId: 'u-chely',
  fecha: '2026-12-10T14:30:00Z',
});
for (const st of ['aprobado', 'esperando_recepcion', 'pagado', 'recibido']) {
  const dSt = await armarReqPdfData({ ...reqBase, status: st, observaciones: obsAprobChely }, ctxPdf);
  const hSt = requerimientoHtml(dSt);
  ok(
    `Requerimiento con aprobación de Chely en estado "${st}" estampa FIRMA_DATA_URI y cargo Director General`,
    hSt.includes(FIRMA_DATA_URI) && hSt.includes('Aprobado por Director General') && hSt.includes('CHELY'),
  );
}

// 2c. Incluso si el tag [APROBADO_CXP] vive solo en `cuentaNota` (históricos de Por Pagar) o fue autorizado por admin en nombre de GG
const dViaCuenta = await armarReqPdfData(
  { ...reqBase, status: 'recibido', observaciones: null },
  {
    ...ctxPdf,
    cuentaNota: '[APROBADO_CXP: Estado: aprobado | Por: Admin Sistema | Id: u-adm | Fecha: 2026-12-10T15:00:00Z]',
  },
);
const hViaCuenta = requerimientoHtml(dViaCuenta);
ok('Requerimiento recibido con aprobación CXP en nota de cuenta estampa FIRMA_DATA_URI y referencia a JESÚS LOZADA', hViaCuenta.includes(FIRMA_DATA_URI) && hViaCuenta.includes('JESÚS LOZADA'));

// 2d. Un requerimiento rechazado NUNCA estampa firma aunque tuviera notas previas
const dRechazado = await armarReqPdfData({ ...reqBase, status: 'rechazado', observaciones: obsAprobChely }, ctxPdf);
ok('Requerimiento rechazado NUNCA estampa firma', !requerimientoHtml(dRechazado).includes(FIRMA_DATA_URI));

// ── 3. Firma en Recibo de Pago, Solicitud de Pago PDF, Orden de Servicio y Reporte Consolidado ──
const firmaObj = {
  imgDataUri: FIRMA_CHELY_INFO.img,
  cargoLabel: FIRMA_CHELY_INFO.label,
  nombreFirmante: 'JESÚS LOZADA (CHELY)',
  fechaTexto: '10/12/2026',
};

const htmlReciboFirmado = reciboCuentaHtml({
  tipo: 'por_pagar',
  numero: 'REC-001',
  fecha: '10/12/2026',
  contraparte: 'REPUESTOS EL LITORAL',
  concepto: 'Compra de filtros',
  moneda: 'USD',
  monto: 350,
  abonado: 350,
  saldo: 0,
  situacionLabel: '✅ Pagada',
  abonos: [{ fecha: '10/12/2026', monto: 350, metodo: 'Pago Móvil', referencia: '991122' }],
  firmaAutorizacion: firmaObj,
});
ok('Recibo de pago aprobado estampa FIRMA_DATA_URI y cargo', htmlReciboFirmado.includes(FIRMA_DATA_URI) && htmlReciboFirmado.includes('Aprobado por Director General'));

const htmlReciboSinFirma = reciboCuentaHtml({
  tipo: 'por_pagar',
  numero: 'REC-002',
  fecha: '10/12/2026',
  contraparte: 'REPUESTOS EL LITORAL',
  concepto: 'Pendiente sin aprobar',
  moneda: 'USD',
  monto: 120,
  abonado: 0,
  saldo: 120,
  situacionLabel: '🕓 Pendiente',
  abonos: [],
});
ok('Recibo de pago sin aprobación NO estampa firma y conserva "Por SOS La Guaira"', !htmlReciboSinFirma.includes(FIRMA_DATA_URI) && htmlReciboSinFirma.includes('Por SOS La Guaira'));

const htmlSrvFirmado = generarCuerpoHtmlOrdenServicio({
  servicio: {
    id: 'srv-1',
    code: 'SRV-0045',
    service_date: '2026-12-10',
    company_id: 'co-1',
    supplier_id: 'sup-1',
    total: 480,
    alicuota_iva: 0,
    items: [{ categoria: 'HIDRÁULICO', sistema: 'HIDRÁULICO', tipo: 'REPARACIÓN', detalle: 'Cambio de sellos', qty: 1, price: 480, machine_label: 'JUMBO 0246 · Placa: S/P' }],
  },
  empresaNombre: 'GOLDEN TOUCH 1127 C.A.',
  proveedorNombre: 'TALLER HIDRÁULICO VARGAS',
  estadoLabel: '✅ Pagado en Tesorería',
  firmaAutorizacion: firmaObj,
});
ok('Orden de Servicio aprobada estampa FIRMA_DATA_URI', htmlSrvFirmado.includes(FIRMA_DATA_URI) && htmlSrvFirmado.includes('Aprobado por Director General'));

const htmlFichaPago = mensajeCuentasHtml(
  [
    {
      orden: 'REQ-0101',
      proveedor: 'LUBRICANTES LA GUAIRA C.A.',
      detalle: 'Aceite hidráulico',
      totalUsd: 464,
      saldoUsd: 464,
      firmaAutorizacion: firmaObj,
    },
  ],
  OPCIONES_MENSAJE_DEFECTO,
);
ok('Ficha PDF Solicitud de Pago estampa FIRMA_DATA_URI cuando está aprobada', htmlFichaPago.includes(FIRMA_DATA_URI));

const repArmado = armarReporteCuentas({
  tipo: 'por_pagar',
  cuentas: [
    {
      id: 'c-1',
      contraparte: 'LUBRICANTES LA GUAIRA C.A.',
      empresaNombre: 'GOLDEN TOUCH',
      concepto: 'Aceite hidráulico',
      documento: 'F-100',
      fecha_emision: '2026-12-10',
      fecha_vencimiento: '2026-12-15',
      monto: 464,
      abonado: 0,
      saldo: 464,
      situacion: 'pendiente',
    },
  ],
  op: { ...OPCIONES_CUENTAS_POR_DEFECTO, columnas: { ...COLUMNAS_POR_DEFECTO } },
  tasaBcv: 50,
  hoyISO: '2026-12-10',
  filtrado: true,
  firmaAutorizacion: firmaObj,
});
ok('Reporte consolidado de Cuentas por Pagar estampa FIRMA_DATA_URI cuando todas están aprobadas', repArmado.cuerpo.includes(FIRMA_DATA_URI));

// ── 4. Monto Total Aprobado por Día (NO resta las compras pagadas después el mismo día) ──
const muestraAprobaciones = [
  // Aprobada hoy y sigue esperando pago ($1,200)
  {
    monto: 1200,
    saldo: 1200,
    situacion: 'pendiente',
    aprobacionInfo: { estado: 'aprobado', aprobadoPor: 'Chely', fecha: '2026-12-10T13:00:00Z' },
  },
  // Aprobada hoy y YA FUE PAGADA hoy mismo ($800, saldo 0) -> ¡NO debe restarse del monto aprobado del día!
  {
    monto: 800,
    saldo: 0,
    situacion: 'pagada',
    aprobacionInfo: { estado: 'aprobado', aprobadoPor: 'Chely', fecha: '2026-12-10T15:00:00Z' },
  },
  // Compra de contado pagada y revisada hoy post-pago por Chely ($250, saldo 0)
  {
    monto: 250,
    saldo: 0,
    situacion: 'pagada',
    aprobacionInfo: { estado: 'aprobado', aprobadoPor: 'Chely', fecha: '2026-12-10T18:30:00Z' },
    revisionContadoInfo: { estado: 'revisado', revisadoPor: 'Chely', fecha: '2026-12-10T18:30:00Z' },
  },
  // Compra de contado pagada pero AÚN pendiente de revisión de Chely ($150) -> NO entra en aprobadas
  {
    monto: 150,
    saldo: 0,
    situacion: 'pagada',
    aprobacionInfo: { estado: 'pendiente', aprobadoPor: 'Compras', fecha: '2026-12-10T16:00:00Z' },
    revisionContadoInfo: { estado: 'pendiente', revisadoPor: 'Compras', fecha: '2026-12-10T16:00:00Z' },
  },
  // Aprobada ayer ($500)
  {
    monto: 500,
    saldo: 0,
    situacion: 'pagada',
    aprobacionInfo: { estado: 'aprobado', aprobadoPor: 'Chely', fecha: '2026-12-09T14:00:00Z' },
  },
  // Anulada hoy ($999) -> NUNCA suma
  {
    monto: 999,
    saldo: 999,
    situacion: 'anulada',
    aprobacionInfo: { estado: 'aprobado', aprobadoPor: 'Chely', fecha: '2026-12-10T14:00:00Z' },
  },
];

const resHoy = calcularResumenDiarioAprobacionesCxp(muestraAprobaciones, '2026-12-10');
ok('Resumen diario suma las 3 compras aprobadas el 10/12/2026 ($2,250) sin descontar las ya pagadas', resHoy.totalCount === 3 && resHoy.totalUsd === 2250, resHoy);
ok('Resumen diario separa autorizadas antes de pago (2 · $2,000) vs contado revisadas post-pago (1 · $250)', resHoy.aprobadasPreviasCount === 2 && resHoy.aprobadasPreviasUsd === 2000 && resHoy.revisadasContadoCount === 1 && resHoy.revisadasContadoUsd === 250);
ok('Resumen diario informa cuántas de las aprobadas hoy ya fueron pagadas (2 · $1,050)', resHoy.yaPagadasCount === 2 && resHoy.yaPagadasUsd === 1050);
ok('agruparCuentasPorFechaAprobacion conserva compras ya pagadas con fecha de aprobación', agruparCuentasPorFechaAprobacion(muestraAprobaciones.filter((c) => c.aprobacionInfo?.estado === 'aprobado')).some((g) => g.fecha === '2026-12-09' && g.totalUsd === 500));

// ── 5. Bandeja «Pagadas — Por revisión de Chely» (`por_revision`) con saldo $0 en deuda pendiente ──
const notaConRev = inyectarRevisionContadoCxpEnNota('Compra urgente en ferretería', {
  estado: 'pendiente',
  revisadoPor: 'Gabriela',
  revisadoPorId: 'u-gab',
  fecha: '2026-12-10T14:00:00Z',
  observacion: 'Factura F-9081 pagada de contado',
});
const revExtraida = extraerRevisionContadoCxp(notaConRev);
ok('Etiqueta [REVISION_CONTADO_CXP] hace round-trip exacto', revExtraida?.estado === 'pendiente' && revExtraida?.revisadoPor === 'Gabriela' && revExtraida?.observacion === 'Factura F-9081 pagada de contado');
ok('limpiarNotaCuentasVisual oculta [REVISION_CONTADO_CXP] al usuario', limpiarNotaCuentasVisual(notaConRev) === 'Compra urgente en ferretería');

const muestraBandejas = [
  { situacion: 'pendiente', saldo: 1000, monto: 1000, aprobacionEstado: 'esperando_aprobacion', requiereAprobacionPendiente: true },
  { situacion: 'pagada', saldo: 0, monto: 180, aprobacionEstado: 'pagada', requiereAprobacionPendiente: true },
  { situacion: 'pagada', saldo: 0, monto: 320, aprobacionEstado: 'pagada', requiereAprobacionPendiente: true },
  { situacion: 'pagada', saldo: 0, monto: 900, aprobacionEstado: 'pagada', requiereAprobacionPendiente: false },
];

const tarj = calcularTarjetasFiltroCxp(muestraBandejas);
ok('Tarjeta por_revision cuenta solo las pagadas pendientes de revisión (2 · $500)', tarj.por_revision.count === 2 && tarj.por_revision.totalUsd === 500);
ok('Tarjeta pagada sigue mostrando todas las pagadas (3 · $1,400)', tarj.pagada.count === 3 && tarj.pagada.totalUsd === 1400);
ok('Compras de contado en por_revision tienen impacto $0.00 en TOTAL PENDIENTE', calcularTotalesKpiCxp(muestraBandejas, muestraBandejas, 'por_pagar', 'todos').pendiente === 1000);
const kpiRev = calcularTotalesKpiCxp(
  muestraBandejas,
  muestraBandejas.filter((c) => c.situacion === 'pagada' && c.requiereAprobacionPendiente),
  'por_pagar',
  'por_revision',
);
ok('Al filtrar por_revision el KPI superior muestra TOTAL PAGADAS · POR REVISIÓN ($500)', kpiRev.etiquetaPrincipal === 'TOTAL PAGADAS · POR REVISIÓN' && kpiRev.pendiente === 500 && kpiRev.nPrincipal === 2);

// Kanban
ok('COLUMNAS_POR_PAGAR incluye la columna por_revision', COLUMNAS_POR_PAGAR.some((c) => c.id === 'por_revision'));
ok('resolverColumnaPorPagar envía pagada con requiereRevisionPostPago=true a por_revision', resolverColumnaPorPagar({ situacion: 'pagada', aprobacionEstado: 'pagada', requiereRevisionPostPago: true }) === 'por_revision');
ok('resolverColumnaPorPagar envía pagada ya revisada a pagada', resolverColumnaPorPagar({ situacion: 'pagada', aprobacionEstado: 'pagada', requiereRevisionPostPago: false }) === 'pagada');

// Cableado en pantallas y manual
const srcCuentas = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
const srcCompras = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
const srcManual = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');
ok('CuentasScreen incluye tarjeta MONTO TOTAL APROBADO POR DÍA', srcCuentas.includes('MONTO TOTAL APROBADO POR DÍA'));
ok('CuentasScreen incluye bandeja PAGADAS — POR REVISIÓN DE', srcCuentas.includes('PAGADAS — POR REVISIÓN DE'));
ok('ComprasScreen permite enviar compras directas de contado a revisión de Chely con saldo $0.00', srcCompras.includes('COMPRA_DIRECTA_ID:') && srcCompras.includes('exportarPdfCompraDirecta'));
ok('ManualScreen documenta la actualización del 10/12/2026', srcManual.includes('10/12/2026') && srcManual.includes('PAGADAS — POR REVISIÓN DE CHELY'));

console.log(`\n✍️ Compras · Firma Chely + Resumen Diario + Revisión Contado: ${pass} OK · ${fail} FALLO(S)`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
