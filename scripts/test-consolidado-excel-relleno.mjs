import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

function cargarTs(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  const tsCode = fs.readFileSync(fullPath, 'utf8');
  const jsCode = ts.transpileModule(tsCode, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', jsCode);
  fn((p) => {
    if (p === 'react-native') return { Platform: { OS: 'web' } };
    if (p.startsWith('.')) {
      // try to resolve local ts/js
      const base = path.resolve(path.dirname(fullPath), p);
      for (const ext of ['', '.ts', '.tsx', '.js', '.mjs']) {
        const cand = base + ext;
        if (fs.existsSync(cand)) {
          if (ext === '.ts' || ext === '.tsx') return cargarTs(path.relative(ROOT, cand));
          return require(cand);
        }
      }
      return {};
    }
    try { return require(p); } catch { return {}; }
  }, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

test('relleno automático: sin horómetro usa jornada día y noche', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: false, horoNocheCubierto: false, horoHorasTotal: 0,
    jornadaSoloDiaHoras: 8, jornadaSoloNocheHoras: 4, rellenoAutomaticoDia: true,
  });
  assert.deepEqual(r, { dia: 8, noche: 4 });
});

test('relleno automático por defecto (día completo): horómetro cubre día -> NO mezcla noche de jornada', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: true, horoNocheCubierto: false, horoHorasTotal: 6,
    jornadaSoloDiaHoras: 7, jornadaSoloNocheHoras: 5, rellenoAutomaticoDia: true,
  });
  assert.deepEqual(r, { dia: 6, noche: 0 });
});

test('relleno automático (por turno suelto): horómetro cubre día y falta noche -> conserva noche de jornada', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: true, horoNocheCubierto: false, horoHorasTotal: 6,
    jornadaSoloDiaHoras: 7, jornadaSoloNocheHoras: 5, rellenoAutomaticoDia: true, rellenoPorTurnoSuelto: true,
  });
  assert.deepEqual(r, { dia: 6, noche: 5 });
});

test('relleno automático (por turno suelto): horómetro cubre noche y falta día -> conserva día de jornada', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: false, horoNocheCubierto: true, horoHorasTotal: 3,
    jornadaSoloDiaHoras: 7, jornadaSoloNocheHoras: 5, rellenoAutomaticoDia: true, rellenoPorTurnoSuelto: true,
  });
  assert.deepEqual(r, { dia: 7, noche: 3 });
});

test('sin relleno: jornada sola no rellena', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: false, horoNocheCubierto: false, horoHorasTotal: 0,
    jornadaSoloDiaHoras: 8, jornadaSoloNocheHoras: 4, rellenoAutomaticoDia: false,
  });
  assert.deepEqual(r, { dia: 0, noche: 0 });
});

test('ambos turnos cubiertos por horómetro: usa total horómetro', () => {
  const { resolverHorasConsolidadoDia } = cargarTs('src/lib/reporteConsolidado.ts');
  const r = resolverHorasConsolidadoDia({
    horoDiaCubierto: true, horoNocheCubierto: true, horoHorasTotal: 10.5,
    jornadaSoloDiaHoras: 8, jornadaSoloNocheHoras: 4, rellenoAutomaticoDia: true,
  });
  assert.deepEqual(r, { dia: 10.5, noche: 0 });
});
