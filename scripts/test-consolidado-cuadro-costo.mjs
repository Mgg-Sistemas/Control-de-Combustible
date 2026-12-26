// Prueba unitaria: Cuadro resumen opcional de costo (4 filas: Maquinaria %, Acarreo %, Total a Pagar, costo $/ton)
// en PDF y Excel oficial de Reportes -> Consolidado.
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

const C = cargarTs('src/lib/reporteConsolidado.ts');
const E = cargarTs('src/lib/controlMaquinariaExcel.ts');
const A = cargarTs('src/lib/ayudasConsolidado.ts');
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

// Datos exactos equivalentes al caso AJJE Corte #14 (13-12-2026 al 20-12-2026)
const filasAjje = [
  {
    id: 'm1',
    code: 'Jumbo 320',
    marca: 'Caterpillar',
    modelo: '320D2L',
    placa: 'CAT0320CCBPR01095',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'FRENTE CASTRO MAR',
    montos: { horometros: 3354.17 },
    cant: { horometros: 40.25 },
  },
  {
    id: 'm2',
    code: 'Jumbo 330',
    marca: 'Caterpillar',
    modelo: '320D2L',
    placa: 'CAT0320DCZBH00579',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'FRENTE CASTRO MAR',
    montos: { horometros: 1450.0 },
    cant: { horometros: 17.4 },
  },
  {
    id: 'm3',
    code: 'Payloader',
    marca: 'Caterpillar',
    modelo: '966H',
    placa: 'CAT0966HMAY103902',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'FRENTE CASTRO MAR',
    montos: { horometros: 1845.83 },
    cant: { horometros: 44.3 },
  },
  {
    id: 'm4',
    code: 'Jumbo 320',
    marca: 'Caterpillar',
    modelo: '320D2L',
    placa: 'CAT00320GDP01067',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'RESIDENCIA PALMA REAL',
    montos: { horometros: 4372.5 },
    cant: { horometros: 52.47 },
  },
  {
    id: 'm5',
    code: 'Jumbo 330',
    marca: 'Caterpillar',
    modelo: '323 DL',
    placa: 'CAT003223ETSP21435',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'RESIDENCIA PALMA REAL',
    montos: { horometros: 2316.67 },
    cant: { horometros: 27.8 },
  },
  {
    id: 'c1',
    code: 'CAMION VOLTEO TORONTO',
    placa: 'A01AJJE',
    empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A',
    frente: 'RESIDENCIA PALMA REAL',
    montos: { peso: 2579.96 },
    cant: { peso: 1289980 },
  },
];

const viajesAjje = [
  { frente_nombre: 'RESIDENCIA PALMA REAL', peso_neto_kg: 1289980, material_nombre: 'Escombros' },
];

// 1. Apagado por defecto: no altera PDF, archivo ni Excel
const opOff = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO };
assert(opOff.cuadroCostoResumen === false, 'cuadroCostoResumen debe nacer apagado (false)');
const htmlOff = C.cuerpoConsolidado({
  filas: filasAjje,
  desde: '2026-12-13',
  hasta: '2026-12-20',
  viajesTon: viajesAjje,
}, opOff);
assert(!htmlOff.includes('class="costo-box"'), 'Apagado no debe imprimir el cuadro COSTO');
assert(!C.sufijoArchivoConsolidado(opOff).includes('cuadro resumen de costo'), 'Apagado no debe agregar sufijo al nombre de archivo');

// 2. Cálculo exacto AJJE Corte #14
const opOn = {
  ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
  cuadroCostoResumen: true,
  soloEmpresas: ['INVERSIONES AJJE MAQUINARIAS, C.A'],
};
const cc = C.calcularCuadroCostoResumen({
  filas: filasAjje,
  viajesTon: viajesAjje,
}, opOn);
assert(cc.tituloEmpresa === 'INVERSIONES AJJE MAQUINARIAS, C.A', `Título esperado AJJE, obtenido ${cc.tituloEmpresa}`);
assert(cc.costoMaquinaria === 13339.17, `Costo Maquinaria esperado 13339.17, obtenido ${cc.costoMaquinaria}`);
assert(cc.pctMaquinaria === '83,79%', `% Maquinaria esperado 83,79%, obtenido ${cc.pctMaquinaria}`);
assert(cc.costoAcarreo === 2579.96, `Costo Acarreo esperado 2579.96, obtenido ${cc.costoAcarreo}`);
assert(cc.pctAcarreo === '16,21%', `% Acarreo esperado 16,21%, obtenido ${cc.pctAcarreo}`);
assert(cc.totalPagar === 15919.13, `Total a Pagar esperado 15919.13, obtenido ${cc.totalPagar}`);
assert(cc.pctTotal === '100,00%', `% Total esperado 100,00%, obtenido ${cc.pctTotal}`);
assert(cc.toneladas === 1289.98, `Toneladas esperadas 1289.98, obtenido ${cc.toneladas}`);
assert(cc.costoPorTon === 12.34, `costo $/ton esperado 12.34, obtenido ${cc.costoPorTon}`);

// 3. Renderizado en PDF (completo, soloResumenEjecutivo y sin resumen)
const htmlOn = C.cuerpoConsolidado({
  filas: filasAjje,
  desde: '2026-12-13',
  hasta: '2026-12-20',
  viajesTon: viajesAjje,
}, opOn);
assert(htmlOn.includes('class="costo-box"'), 'Encendido debe imprimir tabla costo-box');
assert(htmlOn.includes('Resumen de costo'), 'Debe contener título Resumen de costo');
assert(htmlOn.includes('INVERSIONES AJJE MAQUINARIAS, C.A'), 'Debe mostrar el nombre de la empresa');
assert(htmlOn.includes('Costo Operativo Maquinaria') && htmlOn.includes('83,79%'), 'Debe mostrar fila Maquinaria y 83,79%');
assert(htmlOn.includes('Costo acarreo') && htmlOn.includes('16,21%'), 'Debe mostrar fila Acarreo y 16,21%');
assert(htmlOn.includes('Total a Pagar') && htmlOn.includes('100,00%'), 'Debe mostrar fila Total a Pagar y 100,00%');
assert(htmlOn.includes('Costo $/ton') && htmlOn.includes('$12,34 /t'), 'Debe mostrar fila Costo $/ton y $12,34 /t');
assert(C.sufijoArchivoConsolidado(opOn).includes('con cuadro resumen de costo'), 'Sufijo debe anunciar cuadro resumen de costo');

const htmlSoloRes = C.cuerpoConsolidado({
  filas: filasAjje,
  desde: '2026-12-13',
  hasta: '2026-12-20',
  viajesTon: viajesAjje,
}, { ...opOn, soloResumenEjecutivo: true });
assert(htmlSoloRes.includes('class="costo-box"'), 'Con soloResumenEjecutivo también debe salir el cuadro COSTO');

const htmlSinRes = C.cuerpoConsolidado({
  filas: filasAjje,
  desde: '2026-12-13',
  hasta: '2026-12-20',
  viajesTon: viajesAjje,
}, { ...opOn, resumen: false });
assert(htmlSinRes.includes('class="costo-box"'), 'Aunque resumen esté apagado, cuadroCostoResumen debe salir');

// 4. Reglas de privacidad y casos borde: sinEmpresas, sinPagos, 0 toneladas, múltiples empresas
const ccSinEmp = C.calcularCuadroCostoResumen({ filas: filasAjje, viajesTon: viajesAjje }, { ...opOn, sinEmpresas: true });
assert(ccSinEmp.tituloEmpresa === 'RESUMEN DE COSTO', `Con sinEmpresas debe usar RESUMEN DE COSTO, obtenido ${ccSinEmp.tituloEmpresa}`);

const htmlSinPagos = C.cuerpoConsolidado({
  filas: filasAjje,
  desde: '2026-12-13',
  hasta: '2026-12-20',
  viajesTon: viajesAjje,
}, { ...opOn, sinPagos: true });
assert(!htmlSinPagos.includes('class="costo-box"'), 'Con sinPagos no debe imprimir cuadro de dinero');

const ccSinTon = C.calcularCuadroCostoResumen({
  filas: filasAjje.filter((f) => f.id !== 'c1'),
  viajesTon: [],
}, opOn);
assert(ccSinTon.toneladas === 0 && ccSinTon.costoPorTon === null, 'Sin toneladas, costoPorTon debe ser null');

const ccMulti = C.calcularCuadroCostoResumen({
  filas: [
    ...filasAjje,
    { id: 'm6', code: 'EXC-99', placa: 'EX99', empresa: 'OTRA EMPRESA C.A', frente: 'FRENTE CASTRO MAR', montos: { horometros: 500 }, cant: { horometros: 5 } },
  ],
  viajesTon: viajesAjje,
}, { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, cuadroCostoResumen: true });
assert(ccMulti.tituloEmpresa === 'CONSOLIDADO GENERAL', `Con varias empresas debe decir CONSOLIDADO GENERAL, obtenido ${ccMulti.tituloEmpresa}`);

// 5. Excel oficial (hoja Resumen)
const filasExcel = [
  { equipo: 'Jumbo 320', modelo: 'Caterpillar 320D2L', serialPlaca: 'CAT0320CCBPR01095', precioHora: 83.33, precioJornada: 1000, dias: [{ fecha: '2026-12-13', dia: 40.25, noche: 0 }] },
];
const wbOff = E.buildControlMaquinariaWorkbook({
  titulo: 'Consolidado',
  rangoLabel: '13/12/2026 al 20/12/2026',
  filas: filasExcel,
  fechas: ['2026-12-13'],
  nombreArchivo: 'test-off',
});
const rowsResOff = XLSX.utils.sheet_to_json(wbOff.Sheets['Resumen'], { header: 1 });
assert(!rowsResOff.some((r) => r.includes('COSTO')), 'Excel sin cuadroCostoResumen no debe incluir bloque COSTO');

const wbOn = E.buildControlMaquinariaWorkbook({
  titulo: 'Consolidado',
  rangoLabel: '13/12/2026 al 20/12/2026',
  filas: filasExcel,
  fechas: ['2026-12-13'],
  nombreArchivo: 'test-on',
  cuadroCostoResumen: cc,
});
const rowsResOn = XLSX.utils.sheet_to_json(wbOn.Sheets['Resumen'], { header: 1 });
const flatCells = rowsResOn.flat();
assert(flatCells.includes('COSTO'), 'Excel Resumen debe incluir encabezado COSTO');
assert(flatCells.includes('INVERSIONES AJJE MAQUINARIAS, C.A'), 'Excel Resumen debe incluir empresa');
assert(flatCells.includes('Costo Operativo Maquinaria') && flatCells.includes(13339.17), 'Excel Resumen debe incluir Maquinaria 13339.17');
assert(flatCells.includes('Costo acarreo') && flatCells.includes(2579.96), 'Excel Resumen debe incluir Acarreo 2579.96');
assert(flatCells.includes('Total a Pagar') && flatCells.includes(15919.13), 'Excel Resumen debe incluir Total a Pagar 15919.13');
assert(flatCells.includes('costo $/ton') && flatCells.includes(12.34), 'Excel Resumen debe incluir costo $/ton 12.34');

// 6. Leyenda / tooltip en ayudasConsolidado
assert(typeof A.AYUDAS_CONSOLIDADO.cuadroCostoResumen === 'string' && A.AYUDAS_CONSOLIDADO.cuadroCostoResumen.length > 20, 'AYUDAS_CONSOLIDADO debe incluir cuadroCostoResumen');

console.log(`test-consolidado-cuadro-costo: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
