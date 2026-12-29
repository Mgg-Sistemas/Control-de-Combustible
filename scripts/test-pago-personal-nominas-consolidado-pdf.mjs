// Prueba unitaria: Reporte Consolidado de Nóminas seleccionadas (vista «Por período»)
// Verifica filtrado por búsqueda/carpeta/estado, totales USD/Bs respetando tasa individual,
// porcentajes exactos, ordenamiento, título personalizado y modos Resumido / Detallado.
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

const N = cargarTs('src/lib/pagoPersonalNominasConsolidadoPdf.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const folderById = new Map([
  ['f1', { id: 'f1', name: 'NOMINA GENERAL', color: '#1E3A5F', archived: false }],
  ['f2', { id: 'f2', name: 'NOMINAS DE ALIMENTACION', color: '#16A34A', archived: false }],
  ['f3', { id: 'f3', name: 'NOMINA CDT', color: '#0891B2', archived: false }],
  ['fArch', { id: 'fArch', name: 'ARCHIVADA', color: '#64748B', archived: true }],
]);

const periods = [
  {
    id: 'p1', name: 'NOMINA GENERAL 2DA QUINCENA DE DICIEMBRE', folder_id: 'f1',
    period_type: 'quincena', mode: 'dia', date_from: '2026-12-16', date_to: '2026-12-31',
    status: 'borrador', total_amount: 500, exchange_rate: 950,
  },
  {
    id: 'p2', name: 'NOMINA CDT 2DA QUINCENA DE DICIEMBRE', folder_id: 'f3',
    period_type: 'quincena', mode: 'dia', date_from: '2026-12-16', date_to: '2026-12-31',
    status: 'pagada', total_amount: 300, exchange_rate: 940,
  },
  {
    id: 'p3', name: 'NOMINA DE ALIMENTACION 2DA QUINCENA DE DICIEMBRE', folder_id: 'f2',
    period_type: 'quincena', mode: 'dia', date_from: '2026-12-16', date_to: '2026-12-31',
    status: 'aprobada', total_amount: 200, exchange_rate: 950,
  },
  {
    id: 'p4', name: 'NOMINA EN CERO PRUEBA', folder_id: 'fArch',
    period_type: 'semana', mode: 'dia', date_from: '2026-12-01', date_to: '2026-12-07',
    status: 'borrador', total_amount: 0, exchange_rate: null,
  },
];

const resolverTasa = (p) => (p.exchange_rate ? Number(p.exchange_rate) : null);

// 1. Filtrado en el selector por texto, carpeta y estado
const filtTxt = N.filtrarPeriodosParaConsolidado({
  periods, folderById, query: 'alimentacion', folderFilter: 'todas', statusFilter: 'todos',
});
assert(filtTxt.length === 1 && filtTxt[0].id === 'p3', 'Filtro por texto encuentra Alimentación');

const filtFolder = N.filtrarPeriodosParaConsolidado({
  periods, folderById, query: '', folderFilter: 'sueltos', statusFilter: 'todos',
});
assert(filtFolder.length === 1 && filtFolder[0].id === 'p4', 'Carpeta archivada cuenta como suelto');

const filtStatus = N.filtrarPeriodosParaConsolidado({
  periods, folderById, query: '', folderFilter: 'todas', statusFilter: 'pagada',
});
assert(filtStatus.length === 1 && filtStatus[0].id === 'p2', 'Filtro por estado Pagada funciona');

// 2. Consolidado Resumido de 3 nóminas ($500 + $300 + $200 = $1000)
const docRes = N.construirReporteConsolidadoNominasPdf({
  periods: [periods[0], periods[1], periods[2]],
  folderById,
  resolverTasa,
  empresaBase: 'SOS LA GUAIRA',
  opciones: { modo: 'resumido', orden: 'monto_desc' },
});

// Bs esperado = 500*950 + 300*940 + 200*950 = 475000 + 282000 + 190000 = 947000
assert(docRes.totalGeneralUsd === 1000, `Total USD debe ser 1000, llegó ${docRes.totalGeneralUsd}`);
assert(docRes.totalGeneralVes === 947000, `Total Bs respetando tasa individual debe ser 947000, llegó ${docRes.totalGeneralVes}`);
assert(docRes.porcentajesPorId.p1 === 50, `p1 debe ser 50%, llegó ${docRes.porcentajesPorId.p1}`);
assert(docRes.porcentajesPorId.p2 === 30, `p2 debe ser 30%, llegó ${docRes.porcentajesPorId.p2}`);
assert(docRes.porcentajesPorId.p3 === 20, `p3 debe ser 20%, llegó ${docRes.porcentajesPorId.p3}`);
assert(docRes.body.includes('ch-kpis') && docRes.body.includes('ch-bar-wrap'), 'Usa modelo visual KPI + barra de Comida');
assert(docRes.body.includes('50,00%') && docRes.body.includes('30,00%') && docRes.body.includes('20,00%') && docRes.body.includes('100,00%'), 'Imprime porcentajes exactos');
assert(docRes.body.includes('Tasa aplicada'), 'Muestra columna Tasa aplicada cuando hay tasas distintas');
assert(!docRes.body.includes('/US$/US$') && !docRes.body.includes('/ US$ / US$'), 'Sin duplicar /US$ en tasas');
assert(!docRes.body.includes('Resumen consolidado por carpeta'), 'Modo Resumido no incluye tablas extra de Detallado');

// 3. Consolidado Detallado con ocultarEnCero, título personalizado, orden alfabético y membrete Liccione
const docDet = N.construirReporteConsolidadoNominasPdf({
  periods,
  folderById,
  resolverTasa,
  empresaBase: 'SOS LA GUAIRA',
  opciones: {
    modo: 'detallado',
    ocultarEnCero: true,
    tituloPersonalizado: 'Cierre 2da Quincena Diciembre',
    orden: 'alfabetico',
    empresaMembrete: 'liccione',
  },
});

assert(docDet.filas.length === 3, `ocultarEnCero deja 3 nóminas, llegaron ${docDet.filas.length}`);
assert(docDet.filas[0].id === 'p2', 'Orden alfabético pone NOMINA CDT primero');
assert(docDet.title.includes('Cierre 2da Quincena Diciembre'), 'Respeta título personalizado');
assert(docDet.body.includes('CONSTRUCCIONES LICCIONE, C.A.'), 'Muestra banner de Liccione');
assert(docDet.body.includes('Resumen consolidado por carpeta'), 'Detallado incluye resumen por carpeta');
assert(docDet.body.includes('Resumen por estado de nómina'), 'Detallado incluye resumen por estado');
assert(docDet.carpetasResumen.length === 3, 'Agrupa las 3 carpetas correctamente');

// 4. Selección vacía
const docVacio = N.construirReporteConsolidadoNominasPdf({
  periods: [],
  folderById,
  resolverTasa,
  empresaBase: 'SOS LA GUAIRA',
});
assert(docVacio.filas.length === 0 && docVacio.body.includes('No hay nóminas seleccionadas'), 'Maneja selección vacía');

// 5. Cableado en PagoPersonalScreen.tsx
const screenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(screenSrc.includes('📊 Reporte consolidado'), 'Botón «📊 Reporte consolidado» presente en vista Por período');
assert(screenSrc.includes('📊 Generar Reporte PDF'), 'Botón directo presente en barra Suma seleccionada');
assert(screenSrc.includes('📊 Reporte carpeta'), 'Botón rápido presente en tarjeta de carpeta');
assert(screenSrc.includes('consNomModalOpen'), 'Modal de consolidado de nóminas cableado');

console.log(`Resultado: ${ok} ok, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
