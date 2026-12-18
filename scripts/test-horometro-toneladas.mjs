// Prueba unitaria para toneladas en el reporte de Horómetros / Jornada.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const srcPath = path.resolve('src/lib/horometroTrabajo.ts');
const src = fs.readFileSync(srcPath, 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
const sandbox = {
  module: mod,
  exports: mod.exports,
  require: () => { throw new Error('horometroTrabajo.ts no debe tener imports'); },
  console,
  Date,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Map,
  Set,
};
vm.runInNewContext(js, sandbox, { filename: 'horometroTrabajo.js' });

const {
  resumenToneladasHorometro,
  cuerpoComparativo,
  OPCIONES_COMPARATIVO_COMPLETO,
} = mod.exports;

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
  ['m1', { empresa: 'GOLDEN TOUCH 1127 CA' }],
  ['m2', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A' }],
  ['m3', { empresa: 'GOLDEN TOUCH 1127 CA' }],
]);

const viajes = [
  { machinery_id: 'm1', peso_neto_kg: 12500, material_nombre: 'Escombros', tipo_viaje_nombre: 'Bote', round_date: '2026-12-15' },
  { machinery_id: 'm1', peso_neto_kg: 7500, material_nombre: 'Escombros', tipo_viaje_nombre: 'Bote', round_date: '2026-12-15' },
  { machinery_id: 'm2', peso_neto_kg: 18400, material_nombre: 'Material Triturado', tipo_viaje_nombre: 'Acarreo', round_date: '2026-12-15' },
  { machinery_id: 'm3', peso_neto_kg: 5000, material_nombre: 'Escombros', tipo_viaje_nombre: 'Bote', round_date: '2026-12-14' }, // fuera de rango
];

const resAmbos = resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-15', hasta: '2026-12-15', tipoMaterial: 'ambos' });
assert(resAmbos.totalToneladas === 38.4, `totalToneladas ambos esperado 38.4, obtenido ${resAmbos.totalToneladas}`);
assert(resAmbos.toneladasPorFila.get('m1|2026-12-15') === 20, `m1 esperado 20, obtenido ${resAmbos.toneladasPorFila.get('m1|2026-12-15')}`);
assert(resAmbos.toneladasPorFila.get('m2|2026-12-15') === 18.4, `m2 esperado 18.4, obtenido ${resAmbos.toneladasPorFila.get('m2|2026-12-15')}`);
assert(resAmbos.toneladasPorEmpresa.length === 2, `2 empresas esperadas, obtenido ${resAmbos.toneladasPorEmpresa.length}`);

const resEsc = resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-15', hasta: '2026-12-15', tipoMaterial: 'escombros' });
assert(resEsc.totalToneladas === 20, `totalToneladas escombros esperado 20, obtenido ${resEsc.totalToneladas}`);

const resTri = resumenToneladasHorometro(viajes, maquinas, { desde: '2026-12-15', hasta: '2026-12-15', tipoMaterial: 'triturado' });
assert(resTri.totalToneladas === 18.4, `totalToneladas triturado esperado 18.4, obtenido ${resTri.totalToneladas}`);

const filas = [
  {
    machineryId: 'm1',
    code: 'CAM-01',
    marca: 'MACK',
    modelo: 'GRANITE',
    placa: 'A12BC',
    empresa: 'GOLDEN TOUCH 1127 CA',
    fecha: '2026-12-15',
    horasJornada: 8,
    inicial: 100,
    final: 108,
    horasHorometro: 8,
    diferencia: 0,
    estado: 'cuadra',
    corregida: false,
    cambio: false,
  },
  {
    machineryId: 'm3',
    code: 'EXC-01',
    marca: 'CAT',
    modelo: '320',
    placa: 'EX01',
    empresa: 'GOLDEN TOUCH 1127 CA',
    fecha: '2026-12-15',
    horasJornada: 8,
    inicial: 200,
    final: 208,
    horasHorometro: 8,
    diferencia: 0,
    estado: 'cuadra',
    corregida: false,
    cambio: false,
  },
];

const html = cuerpoComparativo({
  desde: '2026-12-15',
  hasta: '2026-12-15',
  filas,
  toneladasPorFila: resAmbos.toneladasPorFila,
  toneladasPorEmpresa: resAmbos.toneladasPorEmpresa,
  totalToneladas: resAmbos.totalToneladas,
}, OPCIONES_COMPARATIVO_COMPLETO);

assert(html.includes('38,40 t'), 'HTML debe incluir total 38,40 t');
assert(html.includes('GOLDEN TOUCH 1127 CA (t)'), 'HTML debe incluir tarjeta por empresa');
assert(html.includes('<th class="r">Toneladas</th>'), 'HTML debe incluir columna Toneladas');
assert(html.includes('20,00 t'), 'HTML debe incluir 20,00 t para CAM-01');
assert(html.includes('<td class="r">—</td>'), 'HTML debe incluir — para EXC-01 sin viajes');

const htmlSinTon = cuerpoComparativo({
  desde: '2026-12-15',
  hasta: '2026-12-15',
  filas,
  incluirToneladas: false,
  toneladasPorFila: resAmbos.toneladasPorFila,
  toneladasPorEmpresa: resAmbos.toneladasPorEmpresa,
  totalToneladas: resAmbos.totalToneladas,
}, OPCIONES_COMPARATIVO_COMPLETO);
assert(!htmlSinTon.includes('total toneladas'), 'Con incluirToneladas=false no debe renderizar tarjetas de toneladas');
assert(!htmlSinTon.includes('<th class="r">Toneladas</th>'), 'Con incluirToneladas=false no debe renderizar columna Toneladas');

// Viaje real sin round_date (solo registered_at en jornada Caracas 7am-7am) y match por placa_snap
const maquinasConPlaca = new Map([
  ['m1', { empresa: 'GOLDEN TOUCH 1127 CA', placa: 'A12BC' }],
]);
const viajesReal = [
  { machinery_id: null, placa_snap: 'A12BC', peso_neto_kg: 15000, material_nombre: 'Escombros', registered_at: '2026-12-15T14:00:00Z' },
];
const resReal = resumenToneladasHorometro(viajesReal, maquinasConPlaca, { desde: '2026-12-15', hasta: '2026-12-15', tipoMaterial: 'ambos' });
assert(resReal.totalToneladas === 15, `Debe resolver por registered_at y placa_snap (15t), obtenido ${resReal.totalToneladas}`);

const htmlVacio = cuerpoComparativo({
  desde: '2026-12-15',
  hasta: '2026-12-15',
  filas,
  incluirToneladas: true,
  totalToneladas: 0,
  toneladasPorEmpresa: [],
}, OPCIONES_COMPARATIVO_COMPLETO);
assert(htmlVacio.includes('Sin viajes pesados registrados'), 'Con incluirToneladas=true y 0t debe mostrar aviso claro');

console.log(`test-horometro-toneladas: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
