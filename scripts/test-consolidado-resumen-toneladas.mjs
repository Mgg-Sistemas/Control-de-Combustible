// Prueba unitaria: Resumen opcional de toneladas (sin mostrar camiones) en Reportes -> Consolidado.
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
    if (id === 'expo-file-system' || id === 'expo-sharing') return {};
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(target + '.ts')) return cargarTs(target + '.ts');
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const H = cargarTs('src/lib/horometroTrabajo.ts');
const C = cargarTs('src/lib/reporteConsolidado.ts');
const E = cargarTs('src/lib/controlMaquinariaExcel.ts');
const XLSX = require('xlsx-js-style');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const maquinas = new Map([
  ['c1', { empresa: 'GOLDEN TOUCH 1127 CA', placa: 'A12BC3D' }],
  ['c2', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A', placa: 'Z99YX8W' }],
]);

const viajes = [
  { machinery_id: 'c1', placa_snap: 'A12BC3D', peso_neto_kg: 12000, material_nombre: 'Escombros', registered_at: '2026-12-20T14:00:00Z' },
  { machinery_id: 'c1', placa_snap: 'A12BC3D', peso_neto_kg: 8000, material_nombre: 'Material Triturado', registered_at: '2026-12-20T16:00:00Z' },
  { machinery_id: 'c2', placa_snap: 'Z99YX8W', peso_neto_kg: 15000, material_nombre: 'Escombros', registered_at: '2026-12-20T18:00:00Z' },
  // Fuera de ventana de jornada (antes de las 7am Caracas del 20/12 -> 11:00Z)
  { machinery_id: 'c1', placa_snap: 'A12BC3D', peso_neto_kg: 9000, material_nombre: 'Escombros', registered_at: '2026-12-20T09:00:00Z' },
];

const filasMaq = [
  {
    id: 'exc-1',
    code: 'EXC-01',
    placa: 'EX001',
    empresa: 'GOLDEN TOUCH 1127 CA',
    frente: 'LOS PICAPIEDRA',
    montos: { horometros: 1000 },
    cant: { horometros: 10 },
  },
  {
    id: 'cam-1',
    code: 'CAMION VOLTEO TORONTO',
    placa: '98WGBI',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'LOS PICAPIEDRA',
    montos: { peso: 71.64 },
    cant: { peso: 35820 },
  },
];

// (a) Apagado por defecto: NO renderiza resumen de toneladas ni cambia nombre de archivo
const opOff = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO };
assert(opOff.incluirResumenToneladas === false, 'incluirResumenToneladas debe arrancar false');
const resAmbos = H.resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-20', hasta: '2026-12-20', tipoMaterial: 'ambos' });
const objResAmbos = {
  material: 'ambos',
  totalToneladas: resAmbos.totalToneladas,
  porEmpresa: resAmbos.toneladasPorEmpresa,
  porMaterial: resAmbos.toneladasPorMaterial,
  viajesPesados: resAmbos.viajesPesados,
};
const htmlOff = C.cuerpoConsolidado({
  filas: filasMaq, desde: '2026-12-20', hasta: '2026-12-20', resumenToneladas: objResAmbos,
}, opOff);
assert(!htmlOff.includes('Resumen de toneladas (sin camiones)'), 'Apagado no debe renderizar bloque de toneladas');
assert(!C.sufijoArchivoConsolidado(opOff).includes('resumen toneladas'), 'Apagado no debe añadir sufijo de toneladas');

// (b) Encendido en AMBOS / ESCOMBROS / TRITURADO
assert(resAmbos.totalToneladas === 35, `AMBOS esperado 35t, obtenido ${resAmbos.totalToneladas}`);
assert(resAmbos.viajesPesados === 3, `AMBOS esperado 3 viajes, obtenido ${resAmbos.viajesPesados}`);
const resEsc = H.resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-20', hasta: '2026-12-20', tipoMaterial: 'escombros' });
assert(resEsc.totalToneladas === 27, `ESCOMBROS esperado 27t, obtenido ${resEsc.totalToneladas}`);
const resTri = H.resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-20', hasta: '2026-12-20', tipoMaterial: 'triturado' });
assert(resTri.totalToneladas === 8, `TRITURADO esperado 8t, obtenido ${resTri.totalToneladas}`);

const opOn = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, incluirResumenToneladas: true, resumenToneladasMaterial: 'ambos' };
const htmlOn = C.cuerpoConsolidado({
  filas: filasMaq, desde: '2026-12-20', hasta: '2026-12-20', resumenToneladas: objResAmbos,
}, opOn);
assert(htmlOn.includes('Resumen de toneladas (sin camiones)'), 'Encendido debe renderizar bloque de toneladas');
assert(htmlOn.includes('35,00 t'), 'PDF debe mostrar total 35,00 t');
assert(htmlOn.includes('GOLDEN TOUCH 1127 CA') && htmlOn.includes('FERRECONSTRUCCIONES 3-G, C.A'), 'PDF debe desglosar por empresa');
assert(htmlOn.includes('Escombros') && htmlOn.includes('Material Triturado'), 'PDF debe desglosar por material');
assert(C.sufijoArchivoConsolidado(opOn).includes('resumen toneladas (ambos)'), 'Nombre de archivo debe reflejar resumen toneladas (ambos)');

// (c) En ningún caso aparecen placas ni filas de camiones en el PDF ni en la hoja Resumen Toneladas del Excel,
// pero SÍ se refleja el total acarreado en el TOTAL GENERAL ($1.071,64).
assert(!htmlOn.includes('A12BC3D') && !htmlOn.includes('Z99YX8W'), 'PDF no debe listar placas de camiones');
assert(!htmlOn.includes('CAMION VOLTEO TORONTO') && !htmlOn.includes('98WGBI'), 'PDF con check activo NO debe mostrar filas de camiones en las tablas de detalle');
assert(htmlOn.includes('1.071,64') && htmlOn.includes('71,64'), 'TOTAL GENERAL debe seguir reflejando el total acarreado ($71,64)');
assert(htmlOff.includes('CAMION VOLTEO TORONTO') && htmlOff.includes('98WGBI'), 'Con check apagado las filas de camiones siguen saliendo normal');

const wb = E.buildControlMaquinariaWorkbook({
  titulo: 'Consolidado',
  rangoLabel: '20/12/2026',
  filas: [],
  fechas: ['2026-12-20'],
  nombreArchivo: 'test',
  resumenToneladas: objResAmbos,
});
assert(wb.SheetNames.includes('Resumen Toneladas'), 'Excel debe incluir hoja Resumen Toneladas');
const sheetJson = JSON.stringify(XLSX.utils.sheet_to_json(wb.Sheets['Resumen Toneladas'], { header: 1 }));
assert(sheetJson.includes('35') && !sheetJson.includes('A12BC3D') && !sheetJson.includes('Z99YX8W'), 'Excel Resumen Toneladas debe traer 35t y cero placas de camiones');

// (d) 0 toneladas -> aviso claro sin romper PDF
const htmlVacio = C.cuerpoConsolidado({
  filas: filasMaq,
  desde: '2026-12-20',
  hasta: '2026-12-20',
  resumenToneladas: { material: 'triturado', totalToneladas: 0, porEmpresa: [], porMaterial: [], viajesPesados: 0 },
}, { ...opOn, resumenToneladasMaterial: 'triturado' });
assert(htmlVacio.includes('Sin viajes pesados registrados'), 'Con 0t debe mostrar aviso claro');

// (e) Agrupado por frente con check activo: no muestra fila de camión, pero SÍ refleja el total acarreado del frente en SUBTOTAL
const htmlFrente = C.cuerpoConsolidado({
  filas: filasMaq,
  desde: '2026-12-20',
  hasta: '2026-12-20',
  resumenToneladas: objResAmbos,
}, { ...opOn, agruparPor: 'frente' });
assert(!htmlFrente.includes('CAMION VOLTEO TORONTO') && !htmlFrente.includes('98WGBI'), 'Agrupado por frente con check activo NO debe mostrar filas ni placas de camiones');
assert(htmlFrente.includes('SUBTOTAL LOS PICAPIEDRA') || htmlFrente.includes('Subtotal LOS PICAPIEDRA'), 'Debe renderizar Subtotal LOS PICAPIEDRA');
assert(htmlFrente.includes('71,64') && htmlFrente.includes('35,82'), 'Subtotal del frente debe incluir el total acarreado ($71,64 y 35,82 t) aunque no salgan los camiones');

// (f) Candado SQL: ReporteConsolidadoCard NO puede pedir columnas inexistentes (formato_id/formato_nombre) a camion_viajes
const cardSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/ReporteConsolidadoCard.tsx'), 'utf8');
const idxResumenFn = cardSrc.indexOf('const cargarResumenTonSinCamiones');
const bloqueResumenFn = cardSrc.slice(idxResumenFn, idxResumenFn + 3500);
assert(
  !/'[^'\n]*formato_id[^'\n]*'|"[^"\n]*formato_id[^"\n]*"/.test(bloqueResumenFn) &&
    !/'[^'\n]*formato_nombre[^'\n]*'|"[^"\n]*formato_nombre[^"\n]*"/.test(bloqueResumenFn),
  'cargarResumenTonSinCamiones NO debe pedir formato_id ni formato_nombre en el SELECT de camion_viajes',
);
assert(
  bloqueResumenFn.includes('resolverFormatoDeViaje') && bloqueResumenFn.includes('leerConfigTique'),
  'cargarResumenTonSinCamiones debe resolver formato_id/formato_nombre en memoria con resolverFormatoDeViaje + leerConfigTique',
);

console.log(`test-consolidado-resumen-toneladas: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
