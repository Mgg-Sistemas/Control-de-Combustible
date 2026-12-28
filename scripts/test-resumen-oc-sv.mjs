// 🧪 Pruebas unitarias de Resumen OC y SV — Fiscal en Bs (Neto, Impuestos, Retención, Factura) (28-dic-2026)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-resumen-oc-sv-'));
const src = fs.readFileSync(path.join(ROOT, 'src/lib/resumenOcSv.ts'), 'utf8');
const out = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.ES2020,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;
const dest = path.join(TMP, 'resumenOcSv.mjs');
fs.writeFileSync(dest, out, 'utf8');
const M = await import(pathToFileURL(dest).href);

let okCount = 0;
let failCount = 0;
const ok = (name, cond) => {
  if (cond) okCount++;
  else {
    failCount++;
    console.error(`  ✗ ${name}`);
  }
};

console.log('\n📑 Probando Resumen OC y SV Fiscal (Bs + Impuestos + Retención + Factura):\n');

const suppliers = [
  { id: 's1', name: 'CHUTO DIESEL', rif: 'J-50209610-8' },
  { id: 's2', name: 'TALLER EL RAYO', rif: null, account_id_doc: 'V-12345678-9' },
  { id: 's3', name: 'FERRETERIA SOL', rif: 'J-40000001-1' },
];
const companies = [
  { id: 'e1', name: 'GOLDEN TOUCH 1127 CA' },
  { id: 'e2', name: 'SOS LA GUAIRA' },
];

const cuentas = [
  {
    id: 'c1',
    estado: 'pendiente',
    documento: 'REQ-0500',
    factura_url: 'https://storage.test/f0045.pdf',
    supplier_id: 's1',
    company_id: 'e1',
    order_id: 'abcd1234-5678-0000-0000-000000000000',
    inventory_requirement_id: 'r1',
    monto: 116,
    alicuota_iva: 16,
    _abonado: 0,
    fecha_emision: '2026-12-23',
    nota: '[APROBADO_CXP: Estado: aprobado | Por: Diana] [CONDICIONES_PAGO: A CRÉDITO 15 DÍAS] [FACTURA_CUENTA: Numero: F-0045 | Url: https://storage.test/f0045.pdf]',
  },
  {
    id: 'c2',
    estado: 'pagada',
    documento: 'SRV-0010',
    servicio_id: 'srv1',
    supplier_id: 's2',
    company_id: 'e1',
    monto: 210,
    alicuota_iva: 16,
    _abonado: 210,
    settled_at: '2026-12-25T14:00:00Z',
    fecha_emision: '2026-12-24',
    nota: '[CONDICIONES_PAGO: CONTADO] [ISLR:2%|004|BASE:181.03|FAC:210.00]',
  },
  {
    id: 'c3',
    estado: 'pagada',
    documento: 'CD-0235',
    supplier_id: 's3',
    company_id: 'e2',
    monto: 85,
    alicuota_iva: 0,
    _abonado: 85,
    _fechaPago: '2026-12-26',
    fecha_emision: '2026-12-20',
    nota: '[CONDICIONES_PAGO: CONTADO] [ISLR:OFF] [SIN_FACTURA_JUSTIFICADA: Motivo: Proveedor informal]',
  },
  {
    id: 'c4',
    estado: 'pendiente',
    documento: 'REQ-0568',
    supplier_id: 's1',
    company_id: 'e1',
    order_id: 'ef001122-0000-0000-0000-000000000000',
    monto: 500,
    alicuota_iva: 0,
    _abonado: 0,
    fecha_emision: '2026-12-26',
    nota: '[APROBADO_CXP: Estado: pendiente | Por: Gabriela]',
  },
];

const servicios = [
  {
    id: 'srv1',
    code: 'SRV-0010',
    service_date: '2026-12-24',
    company_id: 'e1',
    supplier_id: 's2',
    total: 210,
    alicuota_iva: 16,
    numero_factura: '000987',
    factura_url: 'https://storage.test/srv1.jpg',
    estado_flujo: 'aprobado_por_pagar',
    items: [{ detalle: 'Cambio de empacadura', qty: 1, price: 181.03, machine_label: 'JUMBO 01 · PLACA: ABC123', tipo_gasto: 'mano_obra' }],
  },
  {
    id: 'srv2',
    code: 'SRV-0011',
    service_date: '2026-12-27',
    company_id: 'e2',
    supplier_id: 's2',
    total: 150,
    alicuota_iva: 0,
    factura_url: null,
    estado_flujo: 'por_revision_compras',
    items: [{ detalle: 'Revisión de inyectores', qty: 2, price: 75, machine_label: 'CAMION 04 · PLACA: XYZ999', tipo_gasto: 'mano_obra' }],
  },
];

const requerimientos = [
  {
    id: 'r1',
    code: 'REQ-0500',
    status: 'aprobado',
    company_id: 'e1',
    supplier_id: 's1',
    created_at: '2026-12-22T10:00:00Z',
    iva_alicuota: 16,
    items: [{ name: 'PALANCA PITMAN ASTRA', qty: 1, unit: 'UND', price_usd: 100 }],
  },
  {
    id: 'r2',
    code: 'REQ-0501',
    status: 'pendiente',
    company_id: 'e2',
    supplier_id: 's3',
    created_at: '2026-12-28T08:00:00Z',
    items: [{ name: 'TORNILLOS HEXAGONALES', qty: 50, unit: 'UND', price_usd: 1.5 }],
  },
  {
    id: 'r3',
    code: 'REQ-0502',
    status: 'recibido',
    company_id: 'e2',
    supplier_id: 's3',
    created_at: '2026-12-27T08:00:00Z',
    items: [{ name: 'GRASA LITIO', qty: 5, unit: 'UND', price_usd: 10 }],
  },
  {
    id: 'r4',
    code: 'REQ-0570',
    status: 'enviado_contado',
    company_id: 'e1',
    supplier_id: 's3',
    created_at: '2026-12-25T08:00:00Z',
    items: [{ name: 'DISCO DE CORTE', qty: 100, unit: 'UND', price_usd: 2 }],
  },
];

const orders = [
  { id: 'abcd1234-5678-0000-0000-000000000000', code: 'OC-2026-0010', inventory_requirement_id: 'r1' },
  { id: 'ef001122-0000-0000-0000-000000000000', code: 'OC-2026-0002', inventory_requirement_id: null },
  { id: '99887766-1122-3344-5566-77889900aabb', code: 'OC-2026-0001', inventory_requirement_id: 'r3' },
  { id: '11223344-5566-7788-9900-aabbccddeeff', code: null, inventory_requirement_id: 'r4' },
];

const comprasDirectas = [
  {
    id: 'cd1',
    code: 'CD-0223',
    created_at: '2026-12-26T09:00:00Z',
    company_id: 'e1',
    supplier_id: 's3',
    total: 200,
    alicuota_iva: 16,
    factura_url: null,
    items: [{ name: 'DISCO DE CORTE', qty: 100, unit: 'UND', price: 2 }],
  },
];

const TASA = 100; // facilita verificar matemáticas exactas en Bs
const filas = M.construirFilasResumenOcSv({
  cuentas,
  servicios,
  requerimientos,
  comprasDirectas,
  orders,
  suppliers,
  companies,
  tasaBcv: TASA,
});

// 1. Cero duplicados (r4 enviado_contado se excluye para no duplicar con CD-0223)
ok('No duplica srv1 ni r1 ni r4 (enviado_contado)', filas.length === 8);
ok('REQ-0570 (enviado_contado) NO aparece duplicado', !filas.some((x) => x.codigo === 'REQ-0570' || x.codigoOrigen === 'REQ-0570'));
const fRecPo = filas.find((x) => x.codigo === 'OC-2026-0001');
ok('REQ recibido sin cuenta pero con purchase_order muestra su code real OC-2026-0001', Boolean(fRecPo) && fRecPo.tipo === 'OC' && fRecPo.codigoOrigen === 'REQ-0502');

// 2. Código OC / SV real (OC-YYYY-####) + REQ origen guardado + orden numérico natural
const fOc = filas.find((x) => x.codigo === 'OC-2026-0010');
ok('Cuenta con order_id usa correlativo real OC-2026-0010 y conserva REQ-0500', Boolean(fOc) && fOc.codigoOrigen === 'REQ-0500');
ok('Orden por defecto es numérico por N° de orden (OC-2026-0001, OC-2026-0002, OC-2026-0010 antes de CD y SRV)',
  filas[0]?.codigo === 'OC-2026-0001' &&
  filas[1]?.codigo === 'OC-2026-0002' &&
  filas[2]?.codigo === 'OC-2026-0010' &&
  filas[3]?.codigo === 'CD-0223' &&
  filas[4]?.codigo === 'CD-0235' &&
  filas[5]?.codigo === 'SRV-0010');
ok('PDF muestra el REQ-0500 debajo de OC-2026-0010',
  M.generarResumenOcSvHtml(filas, {
    incluirMateriales: false,
    incluirUsd: false,
    periodoLabel: 'Histórico',
    empresaLabel: 'Todas',
  }).includes('OC-2026-0010<div class="sub">REQ-0500</div>'));
ok('OC-ABCD1234 status incluye Aprobada y A crédito', fOc?.statusLabel.includes('Aprobada') && fOc?.statusLabel.includes('A crédito'));
ok('OC-ABCD1234 separa Neto 10.000 Bs + Imp. 1.600 Bs = Total 11.600 Bs',
  fOc?.netoBs === 10000 && fOc?.ivaBs === 1600 && fOc?.totalBs === 11600);
ok('OC-ABCD1234 detecta factura Sí · F-0045', fOc?.estadoFactura === 'con_factura' && fOc?.numeroFactura === 'F-0045');
ok('OC-ABCD1234 retención No', fOc?.tieneRetencion === false);

// 3. Servicio con ISLR + IVA + Fecha de pago + RIF de respaldo
const fSrv1 = filas.find((x) => x.codigo === 'SRV-0010');
ok('SRV-0010 es SV y trae fechaPago 2026-12-25', fSrv1?.tipo === 'SV' && fSrv1?.fechaPago === '2026-12-25');
ok('SRV-0010 usa account_id_doc cuando rif es null', fSrv1?.proveedorRif === 'V-12345678-9');
ok('SRV-0010 detecta retención ISLR 2% = Sí', fSrv1?.tieneRetencion === true && fSrv1?.retencionPct === 2);
ok('SRV-0010 status Pagada · De contado', fSrv1?.statusLabel === 'Pagada · De contado');
ok('SRV-0010 hereda N° factura 000987', fSrv1?.estadoFactura === 'con_factura' && fSrv1?.numeroFactura === '000987');

// 4. [ISLR:OFF] → Retención No, y _fechaPago de abono
const fCd235 = filas.find((x) => x.codigo === 'CD-0235');
ok('CD-0235 con [ISLR:OFF] marca retención No', fCd235?.tieneRetencion === false);
ok('CD-0235 usa _fechaPago de abono', fCd235?.fechaPago === '2026-12-26');
ok('CD-0235 justificada muestra No (Just.)', M.etiquetaFacturaResumen(fCd235) === 'No (Just.)');

// 5. Servicio sin cuenta sí sale
const fSrv2 = filas.find((x) => x.codigo === 'SRV-0011');
ok('SRV-0011 sin cuenta aparece con fechaPago null', Boolean(fSrv2) && fSrv2.fechaPago === null);

// 6. Filtros por condición y retención
const soloCred = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, statusFiltro: 'credito' });
ok('Filtro statusFiltro=credito devuelve 1 (OC-2026-0010)', soloCred.length === 1 && soloCred[0].codigo === 'OC-2026-0010');

const soloCont = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, statusFiltro: 'contado' });
ok('Filtro statusFiltro=contado devuelve CD + SRV-0010 (3)', soloCont.length === 3);

const conRet = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, retencionFiltro: 'si' });
ok('Filtro retencionFiltro=si devuelve 1 (SRV-0010)', conRet.length === 1 && conRet[0].codigo === 'SRV-0010');

const sinRet = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, retencionFiltro: 'no' });
ok('Filtro retencionFiltro=no devuelve 7', sinRet.length === 7);

// 7. Totales generales: Neto + Impuestos = Total General (Bs)
const tot = M.resumirTotalesOcSv(filas);
ok('Total General Bs === Total Neto Bs + Total Impuestos Bs',
  Math.abs(tot.totalBs - (tot.totalNetoBs + tot.totalIvaBs)) < 0.05);
ok('Total con retención cuenta 1', tot.conRetencionCount === 1);

// 8. HTML PDF: orden por defecto (Status al final después de Factura), Monto Bruto / Monto Neto, Total General arriba
const htmlDef = M.generarResumenOcSvHtml(filas, {
  incluirMateriales: false,
  incluirUsd: false,
  periodoLabel: 'Histórico',
  empresaLabel: 'Todas',
});
ok('PDF incluye Total General superior como Monto Neto con impuestos incluidos',
  htmlDef.includes('TOTAL GENERAL — MONTO NETO (CON IMPUESTOS INCLUIDOS)') &&
  htmlDef.includes('Monto Bruto (sin imp.):'));
ok('PDF usa columnas Código OC - SV, Fecha de pago, Nombre proveedor, RIF - CI, Monto Bruto (Bs), Impuestos (Bs), Monto Neto (Bs), Retención, Factura, Status',
  htmlDef.includes('Código OC - SV') &&
  htmlDef.includes('Fecha de pago') &&
  htmlDef.includes('Nombre proveedor') &&
  htmlDef.includes('RIF - CI') &&
  htmlDef.includes('Monto Bruto (Bs)') &&
  htmlDef.includes('Impuestos (Bs)') &&
  htmlDef.includes('Monto Neto (Bs)') &&
  htmlDef.includes('Retención') &&
  htmlDef.includes('Factura') &&
  htmlDef.includes('Status'));
ok('PDF no usa encabezado antiguo Total c/Imp. (Bs)', !htmlDef.includes('Total c/Imp. (Bs)'));
ok('PDF deja Status al final (después de Factura)',
  htmlDef.indexOf('<th class="ctr" style="width:74px">Factura</th>') <
  htmlDef.indexOf('<th class="ctr" style="width:112px">Status</th>'));
ok('PDF por defecto omite Materiales y USD', !htmlDef.includes('Materiales / Detalle') && !htmlDef.includes('PALANCA PITMAN ASTRA') && !htmlDef.includes('Monto Bruto ($)'));

const htmlFull = M.generarResumenOcSvHtml(filas, {
  incluirMateriales: true,
  incluirUsd: true,
  periodoLabel: 'Histórico',
  empresaLabel: 'Todas',
});
ok('PDF con checks incluye Materiales y Monto Bruto / Neto ($)',
  htmlFull.includes('Materiales / Detalle') &&
  htmlFull.includes('PALANCA PITMAN ASTRA') &&
  htmlFull.includes('Monto Bruto ($)') &&
  htmlFull.includes('Monto Neto ($)'));

// 9. Reordenamiento de columnas (drag & drop + normalización + desplazamiento visible)
const defCols = [...M.COLUMNAS_RESUMEN_OC_SV_DEFECTO];
ok('Orden por defecto tiene status al final después de factura',
  defCols[defCols.length - 1] === 'status' && defCols[defCols.length - 2] === 'factura');

const movido = M.moverColumnaResumenOcSv(defCols, 'status', 'codigo');
ok('moverColumnaResumenOcSv mueve status al inicio', movido[0] === 'status' && movido[1] === 'codigo');

const visCustom = M.columnasVisiblesResumenOcSv(movido, { incluirMateriales: false, incluirUsd: false });
const htmlReord = M.generarResumenOcSvHtml(filas, {
  incluirMateriales: false,
  incluirUsd: false,
  ordenColumnas: movido,
  periodoLabel: 'Histórico',
  empresaLabel: 'Todas',
});
ok('PDF respeta orden personalizado de columnas (Status antes de Código OC - SV)',
  visCustom[0] === 'status' &&
  htmlReord.indexOf('>Status</th>') < htmlReord.indexOf('>Código OC - SV</th>'));

const normRoto = M.normalizarOrdenColumnasOcSv(['invalida', 'factura', 'factura', 'codigo']);
ok('normalizarOrdenColumnasOcSv descarta inválidas/duplicados y completa faltantes',
  normRoto[0] === 'factura' &&
  normRoto[1] === 'codigo' &&
  normRoto.length === defCols.length &&
  new Set(normRoto).size === defCols.length);

// Desplazar con columnas opcionales ocultas en medio (brutoBs -> impuestosBs sin saltar a materiales oculto)
const visSinOpc = M.columnasVisiblesResumenOcSv(defCols, { incluirMateriales: false, incluirUsd: false });
const desp = M.desplazarColumnaResumenOcSv(defCols, visSinOpc, 'brutoBs', -1);
const visDesp = M.columnasVisiblesResumenOcSv(desp, { incluirMateriales: false, incluirUsd: false });
ok('desplazarColumnaResumenOcSv salta columnas ocultas y coloca brutoBs antes de rif',
  visDesp.indexOf('brutoBs') === visDesp.indexOf('rif') - 1);

// 10. Excel respeta orden personalizado, renombrado y Status al final
const excelSrc = fs.readFileSync(path.join(ROOT, 'src/lib/resumenOcSvExcel.ts'), 'utf8')
  .replace(/from\s+['"]\.\/resumenOcSv['"]/g, "from './resumenOcSv.mjs'")
  .replace(/import\s+\*\s+as\s+XLSX\s+from\s+['"]xlsx-js-style['"];?/, "import XLSX from 'file://" + path.join(ROOT, 'node_modules/xlsx-js-style/dist/xlsx.bundle.js').replace(/\\/g, '/') + "';");
const excelOut = ts.transpileModule(excelSrc, {
  compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;
const excelDest = path.join(TMP, 'resumenOcSvExcel.mjs');
fs.writeFileSync(excelDest, excelOut, 'utf8');
let excelChecked = false;
try {
  const X = await import(pathToFileURL(excelDest).href);
  const wbDef = X.construirLibroResumenOcSvExcel(filas, {
    incluirMateriales: false,
    incluirUsd: false,
    periodoLabel: 'Histórico',
    empresaLabel: 'Todas',
  });
  const wsDef = wbDef.Sheets['Resumen OC y SV'];
  const headerRow = [];
  for (let c = 0; c < 15; c++) {
    const cell = wsDef[Object.keys(wsDef).find((k) => k === String.fromCharCode(65 + c) + '5') || ''];
    if (cell) headerRow.push(cell.v);
  }
  ok('Excel por defecto renombra Monto Bruto (Bs) y Monto Neto (Bs) y pone Status al final',
    headerRow.includes('Monto Bruto (Bs)') &&
    headerRow.includes('Monto Neto (Bs)') &&
    !headerRow.includes('Total c/Imp. (Bs)') &&
    headerRow[headerRow.length - 1] === 'Status');

  const wbReord = X.construirLibroResumenOcSvExcel(filas, {
    incluirMateriales: false,
    incluirUsd: false,
    ordenColumnas: movido,
    periodoLabel: 'Histórico',
    empresaLabel: 'Todas',
  });
  const wsReord = wbReord.Sheets['Resumen OC y SV'];
  ok('Excel respeta orden personalizado (Status en columna A)', wsReord.A5?.v === 'Status');
  excelChecked = true;
} catch (err) {
  console.warn('  (Nota: verificación Excel omitida en Node:', err?.message || err, ')');
}
ok('Verificación Excel ejecutada sin errores', excelChecked);

// 9. Correlativo CXP-YYYY-#### para cuentas manuales y orden numérico OC → CD → SRV → REQ → CXP
const filasCxp = M.construirFilasResumenOcSv({
  cuentas: [
    {
      id: 'cta-man-1',
      code: 'CXP-2026-0088',
      tipo: 'por_pagar',
      estado: 'pendiente',
      documento: null,
      concepto: '24 COPIAS DE LLAVES',
      monto: 57.10,
      moneda: 'USD',
      company_id: 'emp-1',
      supplier_id: 'sup-1',
      fecha_emision: '2026-11-27',
      created_at: '2026-11-27T12:00:00Z',
    },
    {
      id: 'cta-man-2',
      code: 'CXP-2026-0001',
      tipo: 'por_pagar',
      estado: 'pagada',
      documento: '0002',
      concepto: 'Manguera 0002',
      monto: 36,
      moneda: 'USD',
      company_id: 'emp-1',
      supplier_id: 'sup-1',
      fecha_emision: '2026-10-30',
      created_at: '2026-10-30T12:00:00Z',
    },
  ],
  servicios: [],
  requerimientos: [],
  comprasDirectas: [],
  orders: [],
  suppliers,
  companies,
  tasaBcv: TASA,
});
ok('Resumen OC/SV usa CXP-2026-0001 con Ref 0002 y ordena antes que CXP-2026-0088',
  filasCxp[0]?.codigo === 'CXP-2026-0001' &&
  filasCxp[0]?.codigoOrigen === '0002' &&
  filasCxp[1]?.codigo === 'CXP-2026-0088' &&
  filasCxp[1]?.codigoOrigen === null);
ok('Orden numérico ubica OC < CD < SRV < REQ < CXP-2026-0001 < CXP-2026-0088 < CXP-2026-0103',
  M.compararCodigoOcSv('OC-2026-0304', 'CD-0001') < 0 &&
  M.compararCodigoOcSv('CD-0238', 'SRV-0001') < 0 &&
  M.compararCodigoOcSv('SRV-0096', 'REQ-0001') < 0 &&
  M.compararCodigoOcSv('REQ-0575', 'CXP-2026-0001') < 0 &&
  M.compararCodigoOcSv('CXP-2026-0088', 'CXP-2026-0103') < 0);

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
