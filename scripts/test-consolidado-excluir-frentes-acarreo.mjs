import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

function cargarTs(relPath) {
  const full = path.resolve(ROOT, relPath);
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
      if (fs.existsSync(target + '.ts')) return cargarTs(path.relative(ROOT, target + '.ts'));
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const C = cargarTs('src/lib/reporteConsolidado.ts');

let pass = 0;
const ok = (msg, cond) => {
  assert.equal(Boolean(cond), true, msg);
  pass++;
};

// Escenario real del usuario (Ferreconstrucciones 3-G, Corte #14):
// - 2 máquinas en QUINTA RABICOM ($2.260,01) + otras máquinas ($16.580,83) = $18.840,84
// - Camión 98WGBI: 458,20 T ($916,40) en otros frentes
// - Camión A74AB3P: 470,60 T ($941,20) en QUINTA RABICOM + 259,40 T ($518,80) en otros frentes = 730,00 T ($1.460,00)
// Total sin excluir: $18.840,84 Maquinaria + $2.376,40 Acarreo (1.188,20 T) = $21.217,24
// Excluyendo viajes/toneladas de QUINTA RABICOM:
//   Maquinaria sigue intacta: $18.840,84 (incluyendo los 2 Jumbos de QUINTA RABICOM)
//   Acarreo baja a: $2.376,40 - $941,20 = $1.435,20 (717,60 T)
//   Total: $20.276,04
const filas = [
  {
    id: 'm1',
    code: 'JUMBO 320',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'QUINTA RABICOM',
    montos: { horometros: 1093.34 },
    cant: { horometros: 16.4 },
  },
  {
    id: 'm2',
    code: 'JUMBO CON MARTILLO',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'QUINTA RABICOM',
    montos: { horometros: 1166.67 },
    cant: { horometros: 14 },
  },
  {
    id: 'm3',
    code: 'PAYLOADER',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'OTRO FRENTE',
    montos: { horometros: 16580.83 },
    cant: { horometros: 222.5 },
  },
  {
    id: 'c1',
    code: 'CAMION VOLTEO TORONTO',
    placa: '98WGBI',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'OTRO FRENTE',
    montos: { peso: 916.40 },
    cant: { peso: 458200 },
    acarreoPorFrente: {
      'OTRO FRENTE': { peso: 916.40, pesoKg: 458200, viajes: 0, viajesCant: 17 },
    },
  },
  {
    id: 'c2',
    code: 'CAMION VOLTEO TORONTO',
    placa: 'A74AB3P',
    empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
    frente: 'QUINTA RABICOM',
    montos: { peso: 1460.00 },
    cant: { peso: 730000 },
    acarreoPorFrente: {
      'QUINTA RABICOM': { peso: 941.20, pesoKg: 470600, viajes: 0, viajesCant: 20 },
      'OTRO FRENTE': { peso: 518.80, pesoKg: 259400, viajes: 0, viajesCant: 7 },
    },
  },
];

const viajes = [
  { frente_nombre: 'QUINTA RABICOM', peso_neto_kg: 470600 },
  { frente_nombre: 'OTRO FRENTE', peso_neto_kg: 259400 },
  { frente_nombre: 'OTRO FRENTE', peso_neto_kg: 458200 },
];

const opDefault = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO };
assert.deepEqual(opDefault.excluirFrentesAcarreo, [], 'excluirFrentesAcarreo debe iniciar vacío');
pass++;

const totSinEx = C.totalesConsolidado(filas, opDefault);
assert.equal(totSinEx.porFuente.horometros, 18840.84);
assert.equal(totSinEx.porFuente.peso, 2376.40);
pass++;

const opEx = { ...opDefault, excluirFrentesAcarreo: ['QUINTA RABICOM'] };
const totEx = C.totalesConsolidado(filas, opEx);
assert.equal(totEx.porFuente.horometros, 18840.84, 'Maquinaria de QUINTA RABICOM debe mantenerse intacta');
assert.equal(totEx.porFuente.peso, 1435.20, 'Acarreo debe restar los $941,20 de QUINTA RABICOM');
assert.equal(totEx.cantPorFuente.peso, 717600, 'Toneladas deben bajar de 1.188,20 T a 717,60 T');
assert.equal(totEx.total, 20276.04, 'Total general debe ser Maquinaria + Acarreo restante');
pass++;

const ctEx = C.costoPorTonelada(filas, opEx, viajes);
assert.equal(ctEx.toneladas, 717.60, 'costoPorTonelada debe excluir las 470,60 T de QUINTA RABICOM');
assert.equal(ctEx.viajes, 2, 'costoPorTonelada debe contar solo viajes fuera del frente excluido');
pass++;

const resTonEx = C.resumenToneladasSinCamionesConsolidado(
  [
    { machinery_id: 'c2', peso_neto_kg: 470600, frente_nombre: 'QUINTA RABICOM', round_date: '2026-12-18', material_nombre: 'Escombros' },
    { machinery_id: 'c2', peso_neto_kg: 259400, frente_nombre: 'OTRO FRENTE', round_date: '2026-12-18', material_nombre: 'Escombros' },
    { machinery_id: 'c1', peso_neto_kg: 458200, frente_nombre: 'OTRO FRENTE', round_date: '2026-12-19', material_nombre: 'Escombros' },
  ],
  new Map([['c1', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A', placa: '98WGBI' }], ['c2', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A', placa: 'A74AB3P' }]]),
  { desde: '2026-12-14', hasta: '2026-12-20', excluirFrentesAcarreo: ['QUINTA RABICOM'] },
);
assert.equal(resTonEx.totalToneladas, 717.60, 'Resumen sin camiones debe excluir las 470,60 T de QUINTA RABICOM');
pass++;

ok('sufijoArchivoConsolidado incluye el frente excluido', C.sufijoArchivoConsolidado(opEx).includes('sin viajes de QUINTA RABICOM'));

// Si un camión SOLO trabajó en QUINTA RABICOM, desaparece de filasElegidas al excluir ese frente
const soloEnQuinta = filas.map((f) =>
  f.id === 'c1'
    ? { ...f, frente: 'QUINTA RABICOM', acarreoPorFrente: { 'QUINTA RABICOM': { peso: 916.40, pesoKg: 458200, viajes: 0, viajesCant: 17 } } }
    : f
);
const elegidasSoloQ = C.filasElegidas(soloEnQuinta, opEx);
ok('camión que solo trabajó en el frente excluido se omite al quedar sin acarreo ni maquinaria', !elegidasSoloQ.some((x) => x.id === 'c1'));

// Si también se enciende `excluirMaquinariaDeFrentesExcluidos`, quita las 2 máquinas asignadas a QUINTA RABICOM ($2.260,01)
// y mantiene intactos los 2 camiones ($1.435,20 / 717,60 T) incluso si la ficha del camión decía QUINTA RABICOM.
const opExCompleto = { ...opEx, excluirMaquinariaDeFrentesExcluidos: true };
const totExCompleto = C.totalesConsolidado(filas, opExCompleto);
assert.equal(totExCompleto.porFuente.horometros, 16580.83, 'Con excluirMaquinariaDeFrentesExcluidos se restan los $2.260,01 de QUINTA RABICOM');
assert.equal(totExCompleto.porFuente.peso, 1435.20, 'Acarreo fuera de QUINTA RABICOM ($1.435,20) NO debe desaparecer aunque el frente vigente del camión sea QUINTA RABICOM');
assert.equal(totExCompleto.cantPorFuente.peso, 717600, 'Toneladas de camiones fuera de QUINTA RABICOM deben seguir en 717,60 T');
assert.equal(totExCompleto.maquinas, 3, 'Quedan PAYLOADER + 98WGBI + A74AB3P (3 equipos)');
pass++;

ok('sufijoArchivoConsolidado distingue exclusión completa vs solo viajes', C.sufijoArchivoConsolidado(opExCompleto).includes('sin QUINTA RABICOM (maq. y viajes)'));

const resFrentesEx = C.resumenPorFrenteConsolidado({ filas, viajesTon: viajes }, opExCompleto);
ok('QUINTA RABICOM desaparece del resumen por frente cuando se excluyen maquinaria y viajes', !resFrentesEx.filas.some((x) => x.frente.toUpperCase().includes('QUINTA')));

console.log(`✅ test-consolidado-excluir-frentes-acarreo: todas las verificaciones pasaron (${pass}/${pass}).`);
