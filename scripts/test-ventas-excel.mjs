// Pruebas unitarias de exportación Excel (.xlsx) del Historial de Ventas.
// Ejecutar: node scripts/test-ventas-excel.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);
const XLSX = nodeRequire('xlsx-js-style');
const cache = new Map();

function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      const target = path.resolve(path.dirname(full), spec);
      const tsPath = target.endsWith('.ts') ? target : `${target}.ts`;
      if (fs.existsSync(tsPath)) return loadTs(tsPath);
    }
    return nodeRequire(spec);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Intl,
    Map,
    Set,
    Number,
    Math,
    String,
    Array,
    Object,
    Boolean,
    Uint8Array,
    Date,
    RegExp,
    Error,
  });
  cache.set(full, mod.exports);
  return mod.exports;
}

const V = loadTs('src/lib/ventas.ts');
const E = loadTs('src/lib/ventasExcel.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const ventas = [
  {
    id: 'v1',
    code: 'VTA-0001',
    doc_kind: 'factura',
    doc_number: 'FAC-0001',
    client_id: 'c1',
    client_name: 'CONSTRUCTORA ALPHA, C.A.',
    client_doc: 'J-12345678-9',
    sale_date: '2026-12-01',
    items: [
      { kind: 'servicio', name: 'Excavación', unit: 'h', qty: 4, price: 50, maquina: 'EX-012' },
      { kind: 'material', name: 'Arena lavada', unit: 'm3', qty: 2, price: 25 },
    ],
    subtotal: 250,
    con_iva: true,
    iva_pct: 16,
    iva_monto: 40,
    total: 290,
    condicion: 'contado',
    payment_method: 'zelle',
    rate_bs: 50,
    total_bs: 14500,
    note: 'Entregado en obra',
  },
  {
    id: 'v2',
    code: 'VTA-0002',
    doc_kind: 'nota_entrega',
    doc_number: 'NE-0010',
    client_id: 'c1',
    client_name: 'CONSTRUCTORA ALPHA, C.A.',
    client_doc: 'J-12345678-9',
    sale_date: '2026-12-05',
    items: [{ kind: 'material', name: 'Piedra picada', unit: 'm3', qty: 10, price: 30 }],
    subtotal: 300,
    con_iva: false,
    iva_pct: 0,
    iva_monto: 0,
    total: 300,
    condicion: 'credito',
    payment_method: null,
    cxc_estado: 'abonada',
    cxc_monto: 300,
    cxc_abonado: 100,
    cxc_saldo: 200,
    rate_bs: 50,
    total_bs: 15000,
    note: null,
  },
  {
    id: 'v3',
    code: 'VTA-0003',
    doc_kind: 'factura',
    doc_number: 'FAC-0002',
    client_id: 'c2',
    client_name: 'INVERSIONES BETA',
    client_doc: 'J-98765432-1',
    sale_date: '2026-12-10',
    items: [{ kind: 'servicio', name: 'Flete', unit: 'viaje', qty: 1, price: 120 }],
    subtotal: 120,
    con_iva: false,
    iva_pct: 0,
    iva_monto: 0,
    total: 120,
    condicion: 'credito',
    payment_method: null,
    cxc_estado: 'sin_enviar',
    rate_bs: 50,
    total_bs: 6000,
    note: 'Pendiente envío',
  },
];

// 1. Nombre de archivo y subtítulo de filtros
const filtro = { desde: '2026-12-01', hasta: '2026-12-14', docKind: 'todas', cobranza: 'todas', metodo: 'todos' };
check(
  'nombreArchivoVentasExcel con rango',
  E.nombreArchivoVentasExcel(filtro) === 'Historial_Ventas_01-12-2026_a_14-12-2026.xlsx',
  E.nombreArchivoVentasExcel(filtro),
);
check(
  'nombreArchivoVentasExcel sin rango',
  E.nombreArchivoVentasExcel({}) === 'Historial_Ventas_Todo.xlsx',
  E.nombreArchivoVentasExcel({}),
);
const sub = E.resumenFiltrosVentasExcel(
  { desde: '2026-12-01', hasta: '2026-12-14', docKind: 'factura', cobranza: 'contado', metodo: 'zelle' },
  'CONSTRUCTORA ALPHA, C.A.',
);
check('resumenFiltros incluye período, doc, estado, método y cliente',
  sub.includes('01/12/2026 a 14/12/2026') &&
  sub.includes('Factura') &&
  sub.includes('Contado') &&
  sub.includes('Zelle') &&
  sub.includes('CONSTRUCTORA ALPHA, C.A.'),
  sub,
);

// 2. Formateo de ítems con máquina
const itemsTxt = E.formatearItemsVentaExcel(ventas[0].items);
check('formatearItemsVentaExcel incluye cantidad, nombre, precio y máquina',
  itemsTxt.includes('4 h × Excavación ($50.00) [EX-012]') && itemsTxt.includes('2 m3 × Arena lavada ($25.00)'),
  itemsTxt,
);

// 3. Construcción del libro y round-trip binario .xlsx
const bytes = E.generarBytesVentasExcel(ventas, { filtro });
check('generarBytesVentasExcel produce cabecera ZIP PK válida', bytes.length > 500 && bytes[0] === 0x50 && bytes[1] === 0x4b);

const wb = XLSX.read(bytes, { type: 'array' });
check('El libro tiene exactamente 2 hojas: Detalle de Ventas y Resumen',
  wb.SheetNames.length === 2 && wb.SheetNames[0] === 'Detalle de Ventas' && wb.SheetNames[1] === 'Resumen',
  JSON.stringify(wb.SheetNames),
);

// 4. Verificación de Hoja 1 (Detalle de Ventas)
const det = XLSX.utils.sheet_to_json(wb.Sheets['Detalle de Ventas'], { header: 1, raw: true, defval: '' });
check('Encabezados del detalle en fila 4 (índice 3) con 15 columnas', det[3].length === 15 && det[3][0] === 'N° Venta' && det[3][13] === 'Total Bs.');
check('Fila 1 de datos tiene FAC-0001, subtotal 250, IVA 40, total 290, total Bs 14500',
  det[4][1] === 'FAC-0001' && det[4][9] === 250 && det[4][10] === 40 && det[4][11] === 290 && det[4][13] === 14500,
  JSON.stringify(det[4]),
);
check('Fila de TOTALES suma correctamente subtotal (670), IVA (40), total (710) y Bs (35500)',
  det[7][0] === 'TOTALES' && det[7][9] === 670 && det[7][10] === 40 && det[7][11] === 710 && det[7][13] === 35500,
  JSON.stringify(det[7]),
);

// 5. Verificación de Hoja 2 (Resumen)
const res = XLSX.utils.sheet_to_json(wb.Sheets['Resumen'], { header: 1, raw: true, defval: '' });
check('Resumen: Cantidad de ventas = 3', res[5][0] === 'Cantidad de ventas' && res[5][1] === 3, JSON.stringify(res[5]));
check('Resumen: Total Ventas ($) = 710', res[6][0] === 'Total Ventas ($)' && res[6][1] === 710, JSON.stringify(res[6]));
check('Resumen: Total Contado ($) = 290', res[7][0] === 'Total Contado ($)' && res[7][1] === 290, JSON.stringify(res[7]));
check('Resumen: Total Crédito ($) = 420', res[8][0] === 'Total Crédito ($)' && res[8][1] === 420, JSON.stringify(res[8]));
check('Resumen: Total IVA ($) = 40', res[9][0] === 'Total IVA ($)' && res[9][1] === 40, JSON.stringify(res[9]));
check('Resumen: Total Equivalente (Bs.) = 35500', res[10][0] === 'Total Equivalente (Bs.)' && res[10][1] === 35500, JSON.stringify(res[10]));
// Desglose por cliente: fila 14 = CONSTRUCTORA ALPHA (2 ventas, 290 contado, 300 crédito, 590 total, 29500 Bs)
check('Resumen por cliente: primer cliente ordenado por monto total',
  res[14][0] === 'CONSTRUCTORA ALPHA, C.A.' && res[14][2] === 2 && res[14][3] === 290 && res[14][4] === 300 && res[14][5] === 590 && res[14][6] === 29500,
  JSON.stringify(res[14]),
);
// Fila TOTAL de clientes (índice 16)
check('Resumen por cliente: fila TOTAL cuadra con totales generales',
  res[16][0] === 'TOTAL' && res[16][2] === 3 && res[16][3] === 290 && res[16][4] === 420 && res[16][5] === 710 && res[16][6] === 35500,
  JSON.stringify(res[16]),
);

// 6. Respeto de filtros activos (ej. solo crédito)
const filtradasCredito = V.filtrarVentas(ventas, { cobranza: 'credito' });
const wbCred = XLSX.read(E.generarBytesVentasExcel(filtradasCredito, { filtro: { cobranza: 'credito' } }), { type: 'array' });
const resCred = XLSX.utils.sheet_to_json(wbCred.Sheets['Resumen'], { header: 1, raw: true, defval: '' });
check('Al filtrar solo crédito, el Excel solo exporta esas 2 ventas (Total $420, Contado $0)',
  resCred[5][1] === 2 && resCred[6][1] === 420 && resCred[7][1] === 0 && resCred[8][1] === 420,
  JSON.stringify([resCred[5], resCred[6], resCred[7], resCred[8]]),
);

console.log(`test-ventas-excel: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
