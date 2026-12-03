import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();

function cargarTs(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  const tsCode = fs.readFileSync(fullPath, 'utf8');
  const jsCode = ts.transpileModule(tsCode, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', jsCode);
  fn((p) => {
    if (p === '../lib/numeros' || p === './numeros') return { leerNumero: (v) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; } };
    return {};
  }, mod, mod.exports);
  return mod.exports;
}

test('itemActaDesdeInventario autocompleta descripción, serial/código y valor de reposición', () => {
  const { itemActaDesdeInventario } = cargarTs('src/lib/actaCompromiso.ts');
  const r = itemActaDesdeInventario({ name: '  Taladro  ', sku: ' SKU-1 ', avg_cost: 125.5 });
  assert.deepEqual(r, { nombre: 'Taladro', serial: 'SKU-1', valor_usd: 125.5 });
});

test('itemActaDesdeInventario mantiene manual cuando faltan datos', () => {
  const { itemActaDesdeInventario } = cargarTs('src/lib/actaCompromiso.ts');
  const r = itemActaDesdeInventario({ name: 'Guantes', sku: '', avg_cost: null });
  assert.deepEqual(r, { nombre: 'Guantes', serial: null, valor_usd: null });
});

test('itemActaDesdeInventario ignora costos inválidos o cero', () => {
  const { itemActaDesdeInventario } = cargarTs('src/lib/actaCompromiso.ts');
  assert.equal(itemActaDesdeInventario({ name: 'A', avg_cost: 0 }).valor_usd, null);
  assert.equal(itemActaDesdeInventario({ name: 'A', avg_cost: 'no' }).valor_usd, null);
  assert.equal(itemActaDesdeInventario({ name: 'A', avg_cost: '12,5' }).valor_usd, 12.5);
});
