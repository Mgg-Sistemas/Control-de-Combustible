// Prueba unitaria: Check opcional "Solo maquinaria en Costo Operativo Toneladas"
// (sin prorratear acarreo de camiones en $/t, manteniendo intactos todos los filtros, Acarreo y Totales).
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
const A = cargarTs('src/lib/ayudasConsolidado.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

// Caso real: Construcciones Liccione + acarreo Escombros (14/12 al 20/12/2026)
const filas = [
  {
    id: 'm1',
    code: 'MINI SHOWER',
    placa: 'CLW09L58ASH000105',
    empresa: 'CONSTRUCCIONES LICCIONE, C.A',
    frente: 'CALLE LOS CORALES',
    montos: { horometros: 2003.34 },
    cant: { horometros: 60.1 },
  },
  {
    id: 'm2',
    code: 'PAYLOADER',
    placa: 'CLW009LDTSM001072',
    empresa: 'CONSTRUCCIONES LICCIONE, C.A',
    frente: 'LOS PICAPIEDRA',
    montos: { horometros: 5053.34 },
    cant: { horometros: 75.8 },
  },
  {
    id: 'c1',
    code: 'CAMION VOLTEO TORONTO',
    placa: 'GT01',
    empresa: 'GOLDEN TOUCH 1127 CA',
    frente: 'CALLE LOS CORALES',
    montos: { peso: 1671.6 },
    cant: { peso: 835800 },
    acarreoPorFrente: {
      'CALLE LOS CORALES': { peso: 788.08, pesoKg: 394040, viajesCant: 15 },
      'LOS PICAPIEDRA': { peso: 883.52, pesoKg: 441760, viajesCant: 15 },
    },
  },
  {
    id: 'c2',
    code: 'CAMION VOLTEO TORONTO',
    placa: 'FG01',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'LOS PICAPIEDRA',
    montos: { peso: 937.32 },
    cant: { peso: 468660 },
    acarreoPorFrente: {
      'LOS PICAPIEDRA': { peso: 937.32, pesoKg: 468660, viajesCant: 15 },
    },
  },
  {
    id: 'c3',
    code: 'CAMION VOLTEO TORONTO',
    placa: 'SV01',
    empresa: 'SAVANNA CONSTRUCCIONES, C.A',
    frente: 'LOS PICAPIEDRA',
    montos: { peso: 445.16 },
    cant: { peso: 222580 },
    acarreoPorFrente: {
      'LOS PICAPIEDRA': { peso: 445.16, pesoKg: 222580, viajesCant: 7 },
    },
  },
];

const viajesTon = [
  { frente_nombre: 'CALLE LOS CORALES', peso_neto_kg: 394040, material_nombre: 'Escombros' },
  { frente_nombre: 'LOS PICAPIEDRA', peso_neto_kg: 1133000, material_nombre: 'Escombros' },
];

const baseOp = {
  ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
  agruparPor: 'frente',
  incluirResumenToneladas: true,
  cuadroResumenFrentes: true,
  cuadroCostoResumen: true,
};

// 1. Apagado por defecto: conserva comportamiento actual ($7,08 / $6,46 / $6,62)
assert(C.OPCIONES_CONSOLIDADO_POR_DEFECTO.costoOperativoTonSoloMaquinaria === false, 'Debe nacer false');
const htmlOff = C.cuerpoConsolidado({ filas, desde: '2026-12-14', hasta: '2026-12-20', viajesTon }, baseOp);
assert(htmlOff.includes('$7,08'), 'Apagado debe mantener $7,08 en subtotal Calle Los Corales');
assert(htmlOff.includes('$6,46'), 'Apagado debe mantener $6,46 en subtotal Los Picapiedra');
assert(!C.sufijoArchivoConsolidado(baseOp).includes('costo por ton solo maquinaria'), 'Apagado no debe añadir sufijo');

// 2. Helper montoMaquinariaFila: camiones = 0, maquinaria = horómetros/jornadas que suman
assert(C.montoMaquinariaFila(filas[0], baseOp) === 2003.34, 'Maquinaria m1 debe ser 2003.34');
assert(C.montoMaquinariaFila(filas[1], baseOp) === 5053.34, 'Maquinaria m2 debe ser 5053.34');
assert(C.montoMaquinariaFila(filas[2], baseOp) === 0, 'Camión de acarreo c1 debe devolver 0');

// 3. Encendido: conserva Acarreo y Totales ($2.791,42 / $7.319,34 / $10.110,76),
//    pero Costo Operativo Toneladas muestra SOLO maquinaria ($5,08 / $4,46 / $4,62)
const opOn = { ...baseOp, costoOperativoTonSoloMaquinaria: true };
const htmlOn = C.cuerpoConsolidado({ filas, desde: '2026-12-14', hasta: '2026-12-20', viajesTon }, opOn);

// Extraer subtotales y total del detalle
const subCoralesMatch = htmlOn.match(/Subtotal CALLE LOS CORALES[\s\S]*?<\/tr>/);
const subPicaMatch = htmlOn.match(/Subtotal LOS PICAPIEDRA[\s\S]*?<\/tr>/);
const totGenMatch = htmlOn.match(/<tr class="tot"><td[^>]*>TOTAL GENERAL<\/td>[\s\S]*?<\/tr>/);

assert(!!subCoralesMatch, 'Debe existir fila Subtotal CALLE LOS CORALES');
assert(subCoralesMatch[0].includes('$2.791,42'), 'Subtotal Calle Los Corales debe conservar Total $2.791,42');
assert(subCoralesMatch[0].includes('$788,08'), 'Subtotal Calle Los Corales debe conservar Acarreo $788,08');
assert(subCoralesMatch[0].includes('$5,08'), 'Subtotal Calle Los Corales debe mostrar $5,08 en Costo Operativo Toneladas');
assert(!subCoralesMatch[0].includes('$7,08'), 'Subtotal Calle Los Corales NO debe prorratear $7,08');

assert(!!subPicaMatch, 'Debe existir fila Subtotal LOS PICAPIEDRA');
assert(subPicaMatch[0].includes('$7.319,34'), 'Subtotal Los Picapiedra debe conservar Total $7.319,34');
assert(subPicaMatch[0].includes('$2.266,00'), 'Subtotal Los Picapiedra debe conservar Acarreo $2.266,00');
assert(subPicaMatch[0].includes('$4,46'), 'Subtotal Los Picapiedra debe mostrar $4,46 en Costo Operativo Toneladas');
assert(!subPicaMatch[0].includes('$6,46'), 'Subtotal Los Picapiedra NO debe prorratear $6,46');

assert(!!totGenMatch, 'Debe existir fila TOTAL GENERAL');
assert(totGenMatch[0].includes('$10.110,76'), 'TOTAL GENERAL debe conservar $10.110,76');
assert(totGenMatch[0].includes('$3.054,08'), 'TOTAL GENERAL debe conservar Acarreo $3.054,08');
assert(totGenMatch[0].includes('$4,62'), 'TOTAL GENERAL debe mostrar $4,62 en Costo Operativo Toneladas');
assert(!totGenMatch[0].includes('$6,62'), 'TOTAL GENERAL NO debe prorratear $6,62');

// 4. Resumen por frente consolidado
const rfOn = C.resumenPorFrenteConsolidado({ filas, viajesTon }, opOn);
const rfCorales = rfOn.filas.find((x) => x.frente === 'CALLE LOS CORALES');
const rfPica = rfOn.filas.find((x) => x.frente === 'LOS PICAPIEDRA');
assert(rfCorales && rfCorales.costoPorTon === 5.08 && rfCorales.monto === 2791.42, `Resumen frente Corales esperado 5.08 / 2791.42, obtenido ${rfCorales?.costoPorTon} / ${rfCorales?.monto}`);
assert(rfPica && rfPica.costoPorTon === 4.46 && rfPica.monto === 7319.34, `Resumen frente Picapiedra esperado 4.46 / 7319.34, obtenido ${rfPica?.costoPorTon} / ${rfPica?.monto}`);
assert(rfOn.costoPorTonTotal === 4.62 && rfOn.totalMonto === 10110.76, `Resumen frente Total esperado 4.62 / 10110.76, obtenido ${rfOn.costoPorTonTotal} / ${rfOn.totalMonto}`);

// 5. Cuadro resumen de costo mantiene su fórmula Total a Pagar ÷ Toneladas ($6,62 /t)
const ccOn = C.calcularCuadroCostoResumen({ filas, viajesTon }, opOn);
assert(ccOn.totalPagar === 10110.76 && ccOn.costoPorTon === 6.62, 'Cuadro resumen de costo mantiene Total a Pagar ÷ Toneladas ($6,62)');

// 6. Filas de camiones visibles (sin incluirResumenToneladas): muestra '—' en Costo Operativo Toneladas
const htmlConCam = C.cuerpoConsolidado({ filas, desde: '2026-12-14', hasta: '2026-12-20', viajesTon }, { ...opOn, incluirResumenToneladas: false });
const filaCamMatch = htmlConCam.match(/CAMION VOLTEO TORONTO[\s\S]*?<\/tr>/);
assert(!!filaCamMatch && !filaCamMatch[0].includes('$2,00'), 'Fila de camión visible no debe mostrar $2,00 en Costo Operativo Toneladas');

// 7. Sufijo y tooltip
assert(C.sufijoArchivoConsolidado(opOn).includes('costo por ton solo maquinaria'), 'Sufijo debe anunciar costo por ton solo maquinaria');
assert(typeof A.AYUDAS_CONSOLIDADO.costoOperativoTonSoloMaquinaria === 'string' && A.AYUDAS_CONSOLIDADO.costoOperativoTonSoloMaquinaria.length > 20, 'Tooltip debe existir en AYUDAS_CONSOLIDADO');

console.log(`test-consolidado-costo-ton-solo-maquinaria: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
