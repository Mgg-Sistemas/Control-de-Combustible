// 🧪 Pruebas unitarias de Resumen OC y SV (28-dic-2026)
// Verifica:
// 1. Cero duplicación entre cuentas ↔ servicios ↔ requerimientos ↔ compras directas.
// 2. Detección exacta de factura (Sí + N° / Justificada / No).
// 3. Clasificación correcta de Status (Pagada, Abonada, Por pagar, Esperando aprobación, Aprobada, En revisión).
// 4. Filtros por fecha, tipo (OC/SV), status, factura y búsqueda.
// 5. HTML PDF: por defecto solo monto (sin materiales), y al activar incluirMateriales muestra los renglones.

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

console.log('\n📑 Probando Resumen OC y SV (Facturas y Materiales opcionales):\n');

const suppliers = [
  { id: 's1', name: 'CHUTO DIESEL', rif: 'J-50209610-8' },
  { id: 's2', name: 'TALLER EL RAYO', rif: 'V-12345678-9' },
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
    documento: 'F-0045',
    factura_url: 'https://storage.test/f0045.pdf',
    supplier_id: 's1',
    company_id: 'e1',
    order_id: 'ord-1',
    inventory_requirement_id: 'r1',
    monto: 174,
    _abonado: 0,
    fecha_emision: '2026-12-23',
    nota: '[APROBADO_CXP: Estado: aprobado | Por: Diana]',
  },
  {
    id: 'c2',
    estado: 'pendiente',
    documento: 'SRV-0010',
    servicio_id: 'srv1',
    supplier_id: 's2',
    company_id: 'e1',
    monto: 320,
    _abonado: 100,
    fecha_emision: '2026-12-24',
    nota: '',
  },
  {
    id: 'c3',
    estado: 'pagada',
    documento: 'REQ-0900',
    supplier_id: 's3',
    company_id: 'e2',
    monto: 85,
    _abonado: 85,
    fecha_emision: '2026-12-20',
    nota: '[SIN_FACTURA_JUSTIFICADA: Motivo: Proveedor informal]',
  },
  {
    id: 'c4',
    estado: 'pendiente',
    documento: 'OC-0099',
    supplier_id: 's1',
    company_id: 'e1',
    monto: 500,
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
    total: 320,
    numero_factura: '000987',
    factura_url: 'https://storage.test/srv1.jpg',
    estado_flujo: 'aprobado_por_pagar',
    items: [{ detalle: 'Cambio de empacadura', qty: 1, price: 320, machine_label: 'JUMBO 01 · PLACA: ABC123', tipo_gasto: 'mano_obra' }],
  },
  {
    id: 'srv2',
    code: 'SRV-0011',
    service_date: '2026-12-27',
    company_id: 'e2',
    supplier_id: 's2',
    total: 150,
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
    items: [{ name: 'PALANCA PITMAN ASTRA', qty: 1, unit: 'UND', price_usd: 174 }],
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
];

const comprasDirectas = [
  {
    id: 'cd1',
    code: 'CD-0223',
    created_at: '2026-12-26T09:00:00Z',
    company_id: 'e1',
    supplier_id: 's3',
    total: 200,
    factura_url: null,
    items: [{ name: 'DISCO DE CORTE', qty: 100, unit: 'UND', price: 2 }],
  },
];

const filas = M.construirFilasResumenOcSv({
  cuentas,
  servicios,
  requerimientos,
  comprasDirectas,
  suppliers,
  companies,
  tasaBcv: 949.22,
});

// 1. Conteo sin duplicados: 4 cuentas + srv2 + r2 + cd1 = 7
ok('No duplica srv1 ni r1 con sus cuentas', filas.length === 7);

const fOc = filas.find((x) => x.codigo === 'REQ-0500');
ok('REQ-0500 vinculado a cuenta con order_id se clasifica como OC', fOc?.tipo === 'OC');
ok('REQ-0500 detecta factura Sí · F-0045', fOc?.estadoFactura === 'con_factura' && fOc?.numeroFactura === 'F-0045');
ok('REQ-0500 status Aprobada · Por pagar', fOc?.statusLabel === 'Aprobada · Por pagar');

const fSrv1 = filas.find((x) => x.codigo === 'SRV-0010');
ok('SRV-0010 se clasifica como SV', fSrv1?.tipo === 'SV');
ok('SRV-0010 hereda factura de servicio y N° 000987', fSrv1?.estadoFactura === 'con_factura' && fSrv1?.numeroFactura === '000987');
ok('SRV-0010 con abono parcial marca Abonada', fSrv1?.statusCategoria === 'abonada' && fSrv1?.statusLabel === 'Abonada');
ok('SRV-0010 conserva materiales con placa', fSrv1?.materiales[0]?.nombre.includes('ABC123'));

const fSrv2 = filas.find((x) => x.codigo === 'SRV-0011');
ok('SRV-0011 sin cuenta sí aparece directo desde servicios', Boolean(fSrv2) && fSrv2.tipo === 'SV');
ok('SRV-0011 detecta sin_factura y status Por revisión compras', fSrv2?.estadoFactura === 'sin_factura' && fSrv2?.statusLabel === 'Por revisión compras');

const fJust = filas.find((x) => x.codigo === 'REQ-0900');
ok('REQ-0900 detecta factura justificada', fJust?.estadoFactura === 'justificada' && fJust?.facturaMotivo?.includes('Proveedor informal'));
ok('REQ-0900 pagada', fJust?.statusCategoria === 'pagada');

const fEsp = filas.find((x) => x.codigo === 'OC-0099');
ok('OC-0099 con APROBADO_CXP pendiente marca Esperando aprobación', fEsp?.statusCategoria === 'esperando_aprobacion');

// 2. Filtros
const soloSv = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, tipoFiltro: 'sv' });
ok('Filtro tipoFiltro=sv deja exactamente 2 servicios', soloSv.length === 2);

const sinFac = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, facturaFiltro: 'sin_factura' });
ok('Filtro facturaFiltro=sin_factura excluye con_factura y justificada', sinFac.every((x) => x.estadoFactura === 'sin_factura') && sinFac.length === 4);

const porFecha = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, desde: '2026-12-26', hasta: '2026-12-28' });
ok('Filtro por fecha 26-28 dic devuelve 4 registros', porFecha.length === 4);

const porPag = M.filtrarResumenOcSv(filas, { ...M.FILTROS_RESUMEN_OC_SV_DEFECTO, statusFiltro: 'por_pagar' });
ok('Filtro por_pagar incluye por_pagar, abonada y esperando_aprobacion', porPag.length === 3);

// 3. Totales
const tot = M.resumirTotalesOcSv(filas);
ok('Totales cuadran OC + SV = Total', tot.ocCount + tot.svCount === tot.total);
ok('Totales monto USD exacto', Math.abs(tot.totalUsd - (174 + 320 + 85 + 500 + 150 + 75 + 200)) < 0.01);

// 4. HTML PDF: por defecto SIN materiales; con check SÍ incluye materiales
const htmlSinMat = M.generarResumenOcSvHtml(filas, {
  incluirMateriales: false,
  incluirBs: false,
  periodoLabel: 'Histórico completo',
  empresaLabel: 'Todas las empresas',
});
ok('PDF por defecto omite columna Materiales / Detalle', !htmlSinMat.includes('<th>Materiales / Detalle</th>'));
ok('PDF por defecto omite nombres de materiales', !htmlSinMat.includes('PALANCA PITMAN ASTRA') && !htmlSinMat.includes('DISCO DE CORTE'));
ok('PDF por defecto omite columna Monto (Bs)', !htmlSinMat.includes('Monto (Bs)'));

const htmlConMat = M.generarResumenOcSvHtml(filas, {
  incluirMateriales: true,
  incluirBs: true,
  periodoLabel: 'Histórico completo',
  empresaLabel: 'Todas las empresas',
});
ok('PDF con incluirMateriales muestra columna y materiales', htmlConMat.includes('Materiales / Detalle') && htmlConMat.includes('PALANCA PITMAN ASTRA') && htmlConMat.includes('ABC123'));
ok('PDF con incluirBs muestra columna Monto (Bs)', htmlConMat.includes('Monto (Bs)'));

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
