// Prueba unitaria para reconciliarMovimientosContado (Dejar en inventario vs Consumo directo).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const srcPath = path.resolve('src/lib/comprasDirectas.ts');
const src = fs.readFileSync(srcPath, 'utf8');
const js = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
const sandbox = {
  module: mod,
  exports: mod.exports,
  require: () => ({}),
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
vm.runInNewContext(js, sandbox, { filename: 'comprasDirectas.js' });

const { reconciliarMovimientosContado } = mod.exports;

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const items = [{ item_id: 'aceite-w68', qty: 37, unit_cost: 25 }];

// 1. Nueva compra en modo 'inventario' -> solo 1 entrada de 37
const mInv = reconciliarMovimientosContado(items, 'inventario', []);
assert(mInv.length === 1, `modo inventario debe emitir 1 movimiento, emitió ${mInv.length}`);
assert(mInv[0]?.kind === 'entrada' && mInv[0]?.qty === 37, 'modo inventario debe emitir entrada de 37');

// 2. Nueva compra en modo 'consumo_directo' -> 2 movimientos: entrada de 37 + salida de 37
const mCons = reconciliarMovimientosContado(items, 'consumo_directo', []);
assert(mCons.length === 2, `modo consumo_directo debe emitir 2 movimientos, emitió ${mCons.length}`);
assert(mCons.some((m) => m.kind === 'entrada' && m.qty === 37), 'consumo_directo debe incluir entrada de 37');
assert(mCons.some((m) => m.kind === 'salida' && m.qty === 37), 'consumo_directo debe incluir salida de 37');

// 3. Cambio de 'consumo_directo' a 'inventario' (CD-0189) -> no duplica entrada, revierte salida
const prevConsumo = [
  { item_id: 'aceite-w68', kind: 'entrada', qty: 37 },
  { item_id: 'aceite-w68', kind: 'salida', qty: 37 },
];
const mCambioAInv = reconciliarMovimientosContado(items, 'inventario', prevConsumo);
assert(mCambioAInv.length === 1, `cambio a inventario debe emitir 1 movimiento, emitió ${mCambioAInv.length}`);
assert(mCambioAInv[0]?.kind === 'entrada' && mCambioAInv[0]?.esReverso === true && mCambioAInv[0]?.qty === 37, 'cambio a inventario debe revertir salida sin duplicar entrada');

// 4. Cambio de 'inventario' a 'consumo_directo' -> no duplica entrada, solo emite salida
const prevInv = [{ item_id: 'aceite-w68', kind: 'entrada', qty: 37 }];
const mCambioACons = reconciliarMovimientosContado(items, 'consumo_directo', prevInv);
assert(mCambioACons.length === 1, `cambio a consumo_directo debe emitir 1 movimiento, emitió ${mCambioACons.length}`);
assert(mCambioACons[0]?.kind === 'salida' && mCambioACons[0]?.qty === 37, 'cambio a consumo_directo debe emitir salida de 37');

// 5. Anulación de compra en modo 'consumo_directo' -> revierte entrada y salida
const mAnul = reconciliarMovimientosContado(items, 'consumo_directo', prevConsumo, true);
assert(mAnul.length === 2, `anulación debe emitir 2 reversos, emitió ${mAnul.length}`);

console.log(`test-compras-contado-inventario: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
