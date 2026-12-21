// ============================================================================
// ✅ CHECK MÁQUINA — ESTATUS, INACTIVAS, EN ESPERA Y AVERIADAS (21/12/2026)
//
// Blinda `src/lib/checkMaquinaResumen.ts` para los dos casos reportados:
//   1) Carlos Ely Arienta: 3 máquinas asignadas (todas inactivas o en espera)
//      deben salir en SUYAS y coincidir con el contador de la lista principal.
//   2) Javier López: 18 máquinas en Día mezclando activas, averiadas, inactivas
//      y en espera — Resumen debe mostrar TODAS con su estatus y desglose.
//
//   node scripts/test-check-maquina-estatus.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function loadTs(abs) {
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const p = path.resolve(path.dirname(abs), id);
      for (const c of [p + '.ts', p + '.tsx', path.join(p, 'index.ts')]) if (fs.existsSync(c)) return loadTs(c);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

const L = loadTs(path.join(ROOT, 'src/lib/checkMaquinaResumen.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else { fail++; failures.push(`✗ ${name}\n    esperado: ${w}\n    obtenido: ${g}`); }
};
const ok = (name, cond, extra = '') => {
  if (cond) pass++;
  else { fail++; failures.push(`✗ ${name}${extra ? `\n    ${extra}` : ''}`); }
};

// ── Datos inventados con la forma real de los dos casos ────────────────────
const machines = [
  // Caso 1: Carlos (3 asignadas: 2 inactivas + 1 en espera)
  { id: 'c1', code: 'VOLTEO A', active: false, operational: true, en_espera: false },
  { id: 'c2', code: 'VOLTEO B', active: false, operational: false, en_espera: false },
  { id: 'c3', code: 'JUMBO C', active: true, operational: true, en_espera: true },
  // Caso 2: Javier (18 día: 13 activas + 2 averiadas + 1 inactiva + 2 en espera)
  ...Array.from({ length: 13 }, (_, i) => ({
    id: `j_act_${i + 1}`, code: `MAQ ${String(i + 1).padStart(2, '0')}`, active: true, operational: true, en_espera: false,
  })),
  { id: 'j_av_1', code: 'RETRO AV 1', active: true, operational: false, en_espera: false },
  { id: 'j_av_2', code: 'RETRO AV 2', active: true, operational: false, en_espera: false },
  { id: 'j_in_1', code: 'PALA IN 1', active: false, operational: true, en_espera: false },
  { id: 'j_es_1', code: 'TORONTO ESP 1', active: true, operational: true, en_espera: true },
  { id: 'j_es_2', code: 'TORONTO ESP 2', active: true, operational: true, en_espera: true },
  // Otra sin asignar (activa) y otra sin asignar (en espera)
  { id: 'u1', code: 'PENDIENTE ACTIVA', active: true, operational: true, en_espera: false },
  { id: 'u2', code: 'NO ASIGNABLE ESP', active: true, operational: true, en_espera: true },
];

const assignMap = {
  c1: { day: { id: 'carlos', name: 'CARLOS EJEMPLO' } },
  c2: { night: { id: 'carlos', name: 'CARLOS EJEMPLO' } },
  c3: { day: { id: 'carlos', name: 'CARLOS EJEMPLO' }, night: { id: 'carlos', name: 'CARLOS EJEMPLO' } },
  ...Object.fromEntries(
    machines.filter((m) => m.id.startsWith('j_')).map((m) => [m.id, { day: { id: 'javier', name: 'JAVIER EJEMPLO' } }]),
  ),
  // Id huérfano que no existe en `machines` no debe descuadrar el contador
  fantasma: { day: { id: 'carlos', name: 'CARLOS EJEMPLO' } },
};

const faltaTurno = (m) => {
  if (!L.necesitaInspectorCheck(m)) return { day: false, night: false };
  const s = assignMap[m.id] || {};
  return { day: !s.day?.id, night: !s.night?.id };
};
const siempre = () => true;

// ── 1) Clasificación de estatus (prioridad: inactiva > en_espera > averiada > activa)
eq('1.1 inactiva gana sobre operational=false', L.estadoCheckMaquina(machines[1]).key, 'inactiva');
eq('1.2 en espera', L.estadoCheckMaquina(machines[2]).key, 'en_espera');
eq('1.3 averiada', L.estadoCheckMaquina({ id: 'x', active: true, operational: false, en_espera: false }).key, 'averiada');
eq('1.4 activa', L.estadoCheckMaquina({ id: 'y', active: true, operational: true, en_espera: false }).key, 'activa');
eq('1.5 etiquetas claras', [
  L.estadoCheckMaquina({ id: '1', active: false }).label,
  L.estadoCheckMaquina({ id: '2', active: true, en_espera: true }).label,
  L.estadoCheckMaquina({ id: '3', active: true, operational: false }).label,
  L.estadoCheckMaquina({ id: '4', active: true, operational: true }).label,
], ['INACTIVA', 'EN ESPERA DE INSTRUCCIONES', 'AVERIADA', 'ACTIVA']);

// ── 2) Caso Carlos: lista principal == SUYAS == Resumen
const carlosResumen = L.resumenInspectorLista(machines, assignMap, 'carlos');
eq('2.1 Carlos: total real = 3 (ignora huérfano)', carlosResumen.total, 3);
eq('2.2 Carlos: 2 inactivas + 1 en espera = 3 no operativas', [carlosResumen.inactivas, carlosResumen.enEspera, carlosResumen.noOperativas], [2, 1, 3]);
eq('2.3 Carlos: desglose legible', L.textoDesgloseEstados(carlosResumen), '2 inactiva(s) · 1 en espera');

const carlosSuyas = L.filtrarMaquinasCheck({
  machines, assignMap, checkFilter: 'mine', inspectorId: 'carlos', matchSearch: siempre, faltaTurno,
});
eq('2.4 Carlos: SUYAS muestra las 3 máquinas (no vacío)', carlosSuyas.map((m) => m.id).sort(), ['c1', 'c2', 'c3']);

const carlosSoloEspera = L.filtrarMaquinasCheck({
  machines, assignMap, checkFilter: 'mine', inspectorId: 'carlos', estadoFilter: 'en_espera', matchSearch: siempre, faltaTurno,
});
eq('2.5 Carlos: filtro rápido En espera devuelve solo c3', carlosSoloEspera.map((m) => m.id), ['c3']);

// ── 3) Protección de «Todas» y «Pendientes» (no asignar máquinas no operativas)
const todas = L.filtrarMaquinasCheck({
  machines, assignMap, checkFilter: 'all', inspectorId: 'carlos', matchSearch: siempre, faltaTurno,
});
ok('3.1 Todas no incluye inactivas, en espera ni averiadas', todas.every((m) => L.necesitaInspectorCheck(m)));
eq('3.2 Todas incluye solo 13 activas de Javier + 1 pendiente activa', todas.length, 14);

const pend = L.filtrarMaquinasCheck({
  machines, assignMap, checkFilter: 'pending', inspectorId: 'carlos', matchSearch: siempre, faltaTurno,
});
ok('3.3 Pendientes excluye no asignables (u2) y solo incluye activas con turno faltante',
  !pend.some((m) => m.id === 'u2') && pend.every((m) => L.necesitaInspectorCheck(m)) && pend.some((m) => m.id === 'u1'),
  JSON.stringify(pend.map((m) => m.id)));

// ── 4) Caso Javier: Resumen incluye las 18 en Día con su desglose exacto
const grupos = L.agruparResumenPorInspector(machines, assignMap);
eq('4.1 Resumen tiene ambos inspectores ordenados', grupos.map((g) => g.name), ['CARLOS EJEMPLO', 'JAVIER EJEMPLO']);
const gCarlos = grupos[0];
const gJavier = grupos[1];
eq('4.2 Resumen Carlos: 2 día, 2 noche, 3 únicas', [gCarlos.day.length, gCarlos.night.length, gCarlos.estados.total], [2, 2, 3]);
eq('4.3 Resumen Javier: 18 día, 0 noche, 18 únicas', [gJavier.day.length, gJavier.night.length, gJavier.estados.total], [18, 0, 18]);
eq('4.4 Resumen Javier: desglose de no operativas', L.textoDesgloseEstados(gJavier.estados), '2 averiada(s) · 1 inactiva(s) · 2 en espera');
ok('4.5 Resumen cuenta activas en 0 si todas son no operativas', gCarlos.estados.activas === 0 && L.textoDesgloseEstados({ total: 2, activas: 2, averiadas: 0, inactivas: 0, enEspera: 0, noOperativas: 0 }) === '');

console.log(`${fail === 0 ? '✅' : '❌'} test-check-maquina-estatus · ${pass} ok · ${fail} fallando`);
if (fail) { console.log('\n' + failures.join('\n')); process.exit(1); }
