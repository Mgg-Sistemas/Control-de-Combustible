/*
 * ════════════════════════════════════════════════════════════════════════════
 * 🕒 HORAS REALES POR TURNO Y TRAMOS DE CIERRE MANUAL ANTICIPADO — 07-dic-2026
 *
 * Verifica:
 * 1. `resumirTramosPorClave` suma correctamente tramos reales (`manual_finish_early`
 *    y `manual_finish`) de Día y Noche sin contar ajustes manuales ni duplicar.
 * 2. Caso real JUMBO 320 · 05/12/2026 (10,07 h día + 6,8 h noche = 16,87 h):
 *    detecta el desfase cuando en Control quedaron fijos 12 h / 6 h + 1,3 h parada.
 * 3. Caso real JUMBO 320 · 03/12/2026 (ajuste manual a 0 h en ambos turnos):
 *    NO marca desfase accidental cuando Control anuló a propósito a 0 h.
 * 4. `leerHorasTurnoManual` acepta coma y punto, redondea a 2 decimales y rechaza
 *    valores negativos o > 24 h.
 * 5. `jornadaPorMaquina` preserva exactamente `10,07`, `6,8` y `16,87` en PDF.
 * 6. Pantallas actualizadas (`ControlMaquinariaScreen`, `ReportsScreen`, `ManualScreen`).
 *
 *   node scripts/test-jornada-tramos-reales.mjs
 * ════════════════════════════════════════════════════════════════════════════
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function cargar(rel) {
  const abs = path.resolve(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs).exports;
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  const orig = m.require.bind(m);
  m.require = (reqPath) => {
    if (reqPath.startsWith('.')) {
      const targetTs = path.resolve(path.dirname(abs), reqPath + '.ts');
      if (fs.existsSync(targetTs)) return cargar(path.relative(ROOT, targetTs));
    }
    return orig(reqPath);
  };
  cache.set(abs, m);
  m._compile(out, abs);
  return m.exports;
}

const tramosLib = cargar('src/lib/jornadaTramosReales.ts');
const jpm = cargar('src/lib/jornadaPorMaquina.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('\n🧪 Pruebas de Horas Reales por Turno y Tramos de Cierre Anticipado:\n');

test('1. Suma tramos reales ignorando ajuste_manual (caso JUMBO 320 · 05/12/2026)', () => {
  const segs = [
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'day', hours: 10.07, source: 'manual_finish_early' },
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'night', hours: 6.8, source: 'manual_finish_early' },
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'day', hours: 1.93, source: 'ajuste_manual' },
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'night', hours: -0.8, source: 'ajuste_manual' },
  ];
  const mapa = tramosLib.resumirTramosPorClave(segs);
  const res = mapa.get('m1|2026-12-05');
  assert.equal(res.diaReal, 10.07);
  assert.equal(res.nocheReal, 6.8);
  assert.equal(res.tieneCierreAnticipadoDia, true);
  assert.equal(res.tieneCierreAnticipadoNoche, true);
  assert.equal(res.tieneAjusteDia, true);
});

test('2. Detecta sobreescritura con turno fijo 12h / 6h + parada 1.3h', () => {
  const mapa = tramosLib.resumirTramosPorClave([
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'day', hours: 10.07, source: 'manual_finish_early' },
    { machinery_id: 'm1', round_date: '2026-12-05', shift: 'night', hours: 6.8, source: 'manual_finish_early' },
  ]);
  const desf = tramosLib.detectarDesfaseConTramos({
    dayHours: 12,
    nightHours: 6,
    stoppedHours: 1.3,
    overtimeHours: 0,
    tramos: mapa.get('m1|2026-12-05'),
  });
  assert.equal(desf?.hayDesfase, true);
  assert.equal(desf?.posibleSobreescrituraFija, true);
  assert.equal(desf?.diaReal, 10.07);
  assert.equal(desf?.nocheReal, 6.8);
  assert.equal(desf?.trabajadasGuardadas, 16.7);
  assert.equal(desf?.trabajadasReales, 16.87);
});

test('3. Respeta anulación deliberada a 0h en Control (03/12/2026)', () => {
  const mapa = tramosLib.resumirTramosPorClave([
    { machinery_id: 'm1', round_date: '2026-12-03', shift: 'day', hours: 10.2, source: 'manual_finish_early' },
    { machinery_id: 'm1', round_date: '2026-12-03', shift: 'day', hours: -10.2, source: 'ajuste_manual' },
  ]);
  const desf = tramosLib.detectarDesfaseConTramos({
    dayHours: 0,
    nightHours: 0,
    stoppedHours: 0,
    tramos: mapa.get('m1|2026-12-03'),
  });
  assert.equal(desf?.hayDesfase, false);
  assert.equal(desf?.posibleSobreescrituraFija, false);
});

test('4. leerHorasTurnoManual acepta coma y punto y valida rango 0..24', () => {
  assert.deepEqual(tramosLib.leerHorasTurnoManual('10,07'), { ok: true, horas: 10.07 });
  assert.deepEqual(tramosLib.leerHorasTurnoManual('6.8'), { ok: true, horas: 6.8 });
  assert.deepEqual(tramosLib.leerHorasTurnoManual('0'), { ok: true, horas: 0 });
  assert.equal(tramosLib.leerHorasTurnoManual('25').ok, false);
  assert.equal(tramosLib.leerHorasTurnoManual('-2').ok, false);
  assert.equal(tramosLib.leerHorasTurnoManual('abc').ok, false);
});

test('5. htmlPorMaquina y resumirPorMaquina conservan exactamente 10.07 y 6.8 en PDF', () => {
  const resumen = jpm.resumirPorMaquina(
    [
      {
        id: 'm1',
        code: 'JUMBO 320',
        serial: 'CAT00320CPAB05827',
        tipo: 'CATERPILLAR 320C',
        clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
        company: 'INVERSIONES AJJE MAQUINARIAS, C.A.',
        encargado: 'TEST',
        estado: 'trabajo',
        porDia: [
          { fecha: '2026-12-05', dia: 10.07, noche: 6.8, trabajadas: 16.87, precioJornada: 100, monto: (16.87 / 12) * 100 },
        ],
      },
    ],
    { modo: 'rango', desde: '2026-12-05', hasta: '2026-12-05' },
  );
  assert.equal(resumen.horasDia, 10.07);
  assert.equal(resumen.horasNoche, 6.8);
  assert.equal(resumen.horas, 16.87);
  const html = jpm.htmlPorMaquina(resumen, { money: false, conDetalleDiario: true, dmy: (s) => s });
  assert.ok(html.includes('10') && (html.includes('10,07') || html.includes('10.07')));
  assert.ok(html.includes('6,8') || html.includes('6.8'));
  assert.ok(html.includes('16,87') || html.includes('16.87'));
});

test('6. Pantallas integradas (ControlMaquinariaScreen, ReportsScreen, ManualScreen)', () => {
  const ctrl = fs.readFileSync(path.join(ROOT, 'src/screens/ControlMaquinariaScreen.tsx'), 'utf8');
  assert.ok(ctrl.includes('restaurarDesdeTramosReales'));
  assert.ok(ctrl.includes('setShiftManual'));
  assert.ok(ctrl.includes('Usar tramos reales'));

  const rep = fs.readFileSync(path.join(ROOT, 'src/screens/ReportsScreen.tsx'), 'utf8');
  assert.ok(rep.includes('roundsTramosAlerts'));
  assert.ok(rep.includes('detectarDesfaseConTramos'));

  const man = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');
  assert.ok(man.includes('07/12/2026'));
});

console.log(`\n✅ ${passed} pruebas pasaron correctamente.\n`);
