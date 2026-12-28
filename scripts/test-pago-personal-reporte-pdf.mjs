// Prueba unitaria: Reporte PDF de Control de Pago a Personal (filtro por empresa,
// selección de empresa Golden Touch / Liccione / Ambas, columna % y eliminación de Pagado/Saldo).
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

function cargarTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id === 'react-native') return { Platform: { OS: 'web' } };
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(target + '.ts')) return cargarTs(target + '.ts');
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const R = cargarTs('src/lib/pagoPersonalReportePdf.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const periodo = {
  name: 'NOMINA GENERAL 1ERA QUINCENA DE DICIEMBRE',
  period_type: 'quincena',
  date_from: '2026-12-01',
  date_to: '2026-12-15',
  mode: 'dia',
  status: 'pagada',
};

const items = [
  {
    id: 'i1', employee_id: 'e1', person_name: 'FABIAN MALDONADO', cargo: 'ANALISTA DE TRANSPORTE DE ESCOMBRO',
    precio_dia: 21.43, precio_noche: 0, dias: 9, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 192.86, total: 192.86,
  },
  {
    id: 'i2', employee_id: 'e2', person_name: 'KENNESLY RODRIGUEZ', cargo: 'ANALISTA DE TRANSPORTE DE ESCOMBRO',
    precio_dia: 35.71, precio_noche: 0, dias: 12, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 428.57, total: 428.57,
  },
  {
    id: 'i3', employee_id: 'e3', person_name: 'VIVIAN VELASQUEZ', cargo: 'COORDINADORA DE REMOCIÓN Y EXCAVACIÓN',
    precio_dia: 57.14, precio_noche: 0, dias: 15, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 857.14, total: 857.14,
  },
];

// Total = 192.86 + 428.57 + 857.14 = 1478.57
// % esperados: FABIAN 13,04% · KENNESLY 28,99% · Subtotal Analista 42,03% · VIVIAN 57,97% · TOTAL 100,00%
const paidOf = () => 0;
const saldoOf = (it) => Number(it.total);
const cargoOf = (c) => String(c || 'SIN CARGO').toUpperCase();

// 1. Por defecto: SIN columnas Pagado ni Saldo, CON columna % exacta
const docDefault = R.construirReportePagoPersonalPdf({
  periodo,
  empresaPeriodo: 'SOS LA GUAIRA',
  items,
  tasaPeriodo: 939.76,
  cargoOf,
  paidOf,
  saldoOf,
});
assert(docDefault.totalCols === 9, `Default debe tener 9 columnas (8 base + %), tuvo ${docDefault.totalCols}`);
assert(!docDefault.body.includes('>Pagado<') && !docDefault.body.includes('>Saldo<'), 'Por defecto NO debe mostrar columnas Pagado ni Saldo');
assert(docDefault.body.includes('<th class="pct">%</th>'), 'Por defecto SÍ debe mostrar columna %');
assert(docDefault.body.includes('13,04%'), 'FABIAN debe tener 13,04%');
assert(docDefault.body.includes('28,99%'), 'KENNESLY debe tener 28,99%');
assert(docDefault.body.includes('42,03%'), 'Subtotal ANALISTA debe tener 42,03%');
assert(docDefault.body.includes('57,97%'), 'VIVIAN debe tener 57,97%');
assert(docDefault.body.includes('100,00%'), 'TOTAL debe tener 100,00%');
assert(docDefault.body.includes('colspan="9"'), 'Encabezado de cargo debe usar colspan=9');
assert(docDefault.subtitle.includes('SOS LA GUAIRA'), 'Subtítulo por defecto debe usar empresa del período');
assert(!docDefault.subtitle.includes('/US$/US$'), 'Tasa no debe repetir /US$/US$');
assert(docDefault.logos.golden === false, 'Por defecto no debe encender logo Golden Touch');

// 2. Empresas: Golden Touch, Liccione y Ambas
const docGolden = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { empresaMembrete: 'golden' },
});
assert(docGolden.subtitle.includes('GOLDEN TOUCH 1127 C.A.'), 'Golden Touch debe aparecer en subtítulo');
assert(docGolden.body.includes('pp-emp-banner') && docGolden.body.includes('GOLDEN TOUCH 1127 C.A.'), 'Golden Touch debe mostrar banner de empresa');
assert(docGolden.logos.golden === true, 'Golden Touch debe activar logo Golden Touch');
assert(docGolden.fileName.includes('Golden Touch'), 'Nombre de archivo debe incluir Golden Touch');

const docLiccione = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { empresaMembrete: 'liccione' },
});
assert(docLiccione.subtitle.includes('CONSTRUCCIONES LICCIONE, C.A.'), 'Liccione debe aparecer en subtítulo');
assert(docLiccione.body.includes('CONSTRUCCIONES LICCIONE, C.A.'), 'Liccione debe mostrar banner de empresa');
assert(docLiccione.logos.golden === false, 'Solo Liccione no debe encender logo Golden Touch');
assert(docLiccione.fileName.includes('Liccione'), 'Nombre de archivo debe incluir Liccione');

const docAmbas = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { empresaMembrete: 'ambas' },
});
assert(docAmbas.subtitle.includes('GOLDEN TOUCH 1127 C.A. / CONSTRUCCIONES LICCIONE, C.A.'), 'Ambas debe incluir ambas empresas en subtítulo');
assert(docAmbas.body.includes('EMPRESAS:'), 'Ambas debe usar plural EMPRESAS:');
assert(docAmbas.logos.golden === true, 'Ambas debe activar logo Golden Touch');
assert(docAmbas.fileName.includes('Golden Touch y Liccione'), 'Nombre de archivo debe incluir ambas empresas');

// 3. Opt-in: mostrar Pagado y Saldo / ocultar %
const docConPagSal = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { mostrarPagadoYSaldo: true, mostrarPorcentaje: true },
});
assert(docConPagSal.totalCols === 11, 'Con % + Pagado + Saldo debe tener 11 columnas');
assert(docConPagSal.body.includes('>Pagado<') && docConPagSal.body.includes('>Saldo<'), 'Con opt-in debe incluir Pagado y Saldo');
assert(docConPagSal.body.includes('colspan="11"'), 'Colspan debe ajustarse a 11');

const docSinPctSinPagSal = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: null, cargoOf, paidOf, saldoOf,
  opciones: { mostrarPagadoYSaldo: false, mostrarPorcentaje: false },
});
assert(docSinPctSinPagSal.totalCols === 8, 'Sin % ni Pagado/Saldo debe tener 8 columnas');
assert(!docSinPctSinPagSal.body.includes('<th class="pct">%</th>'), 'Sin mostrarPorcentaje no debe incluir columna %');

// 4. Modo compacto: Solo Total USD/Bs y % (oculta Precio, Cant., Devengado, Bonos, Deducc., Pagado y Saldo)
const docSoloTotalPct = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { empresaMembrete: 'golden', ...R.COLUMNAS_PAGO_SOLO_TOTAL_PCT },
});
assert(docSoloTotalPct.totalCols === 4, `Solo Total USD/Bs y % con Cargo debe tener 4 columnas, tuvo ${docSoloTotalPct.totalCols}`);
assert(!docSoloTotalPct.body.includes('>Precio<') && !docSoloTotalPct.body.includes('>Cant.<') && !docSoloTotalPct.body.includes('>Devengado<') && !docSoloTotalPct.body.includes('>Bonos<') && !docSoloTotalPct.body.includes('>Deducc.<'), 'Modo compacto debe ocultar Precio, Cant., Devengado, Bonos y Deducc.');
assert(docSoloTotalPct.body.includes('>Persona<') && docSoloTotalPct.body.includes('>Cargo<') && docSoloTotalPct.body.includes('>Total (USD/Bs)<') && docSoloTotalPct.body.includes('<th class="pct">%</th>'), 'Modo compacto debe conservar Persona, Cargo, Total (USD/Bs) y %');
assert(docSoloTotalPct.body.includes('colspan="4"') && docSoloTotalPct.body.includes('colspan="2"'), 'Colspans en modo compacto (4 total / 2 izquierda)');

// 4b. También se puede ocultar Cargo → solo 3 columnas (Persona | Total USD/Bs | %)
const doc3Cols = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items, tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
  opciones: { ...R.COLUMNAS_PAGO_SOLO_TOTAL_PCT, mostrarCargo: false },
});
assert(doc3Cols.totalCols === 3, `Sin Cargo debe tener 3 columnas, tuvo ${doc3Cols.totalCols}`);
assert(!doc3Cols.body.includes('<th>Cargo</th>'), 'Sin mostrarCargo no debe mostrar columna Cargo');
assert(doc3Cols.body.includes('colspan="3"') && doc3Cols.body.includes('colspan="1"'), 'Colspans en 3 columnas (3 total / 1 izquierda)');

// 5. Casos borde: lista vacía y total $0,00 (sin NaN%)
const docVacio = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items: [], tasaPeriodo: 939.76, cargoOf, paidOf, saldoOf,
});
assert(docVacio.body.includes('Sin personal') && docVacio.body.includes('0,00%') && !docVacio.body.includes('NaN'), 'Lista vacía debe mostrar Sin personal y 0,00% sin NaN');

// 6. Filtrado y conteo por empresa de nómina
const mapaEmp = new Map([['e1', 'GOLDEN TOUCH 1127 C.A.'], ['e2', 'CONSTRUCCIONES LICCIONE, C.A.'], ['e3', '']]);
const empDe = (it) => mapaEmp.get(it.employee_id) ?? '';
const disp = R.contarEmpresasNominaDisponibles(items, empDe);
assert(disp.length === 3, 'Debe listar 3 buckets de empresa (Liccione, Golden Touch, Sin empresa)');
assert(disp[2].empresa === R.SIN_EMPRESA_NOMINA, 'Sin empresa debe quedar al final');
const soloGolden = R.filtrarItemsPorEmpresasNomina(items, new Set(['GOLDEN TOUCH 1127 C.A.']), empDe);
assert(soloGolden.length === 1 && soloGolden[0].id === 'i1', 'Filtro por Golden Touch debe devolver solo a FABIAN');
const ambasEmp = R.filtrarItemsPorEmpresasNomina(items, new Set(['GOLDEN TOUCH 1127 C.A.', 'CONSTRUCCIONES LICCIONE, C.A.']), empDe);
assert(ambasEmp.length === 2, 'Filtro por Golden Touch + Liccione debe devolver 2 personas');
const todasEmp = R.filtrarItemsPorEmpresasNomina(items, new Set(), empDe);
assert(todasEmp.length === 3, 'Set vacío debe devolver las 3 personas');

// 7. Integración en PagoPersonalScreen.tsx
const screenSrc = fs.readFileSync(path.resolve('src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(screenSrc.includes('Filtrar por empresa'), 'PagoPersonalScreen debe incluir desplegable Filtrar por empresa');
assert(screenSrc.includes('Configurar Reporte PDF'), 'PagoPersonalScreen debe abrir modal Configurar Reporte PDF');
assert(screenSrc.includes('construirReportePagoPersonalPdf'), 'PagoPersonalScreen debe usar construirReportePagoPersonalPdf');
assert(screenSrc.includes('Solo Total USD/Bs y %') && screenSrc.includes('Pagado y Saldo'), 'Modal debe incluir atajo Solo Total USD/Bs y % y checks por columna');

console.log(`test-pago-personal-reporte-pdf: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
