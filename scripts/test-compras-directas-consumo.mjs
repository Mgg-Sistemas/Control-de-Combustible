// Pruebas unitarias de reconciliación de inventario en Compras de Contado / Consumo Directo (17-dic-2026).
// Ejecutar: node scripts/test-compras-directas-consumo.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function loadTs(relOrAbsPath) {
  let full = path.resolve(relOrAbsPath);
  if (!fs.existsSync(full) && fs.existsSync(`${full}.ts`)) full = `${full}.ts`;
  if (cache.has(full)) return cache.get(full).exports;
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  cache.set(full, mod);
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      return loadTs(path.resolve(path.dirname(full), spec));
    }
    throw new Error(`Unexpected external import in test: ${spec}`);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Map,
    Set,
    String,
    Array,
    Object,
    Boolean,
    Number,
    Math,
    RegExp,
    Date,
    JSON,
  });
  return mod.exports;
}

const CD = loadTs('src/lib/comprasDirectas.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function saldoNeto(movs, itemId) {
  let s = 0;
  for (const m of movs) {
    if (m.item_id !== itemId) continue;
    if (m.kind === 'entrada') s += Number(m.qty) || 0;
    else if (m.kind === 'salida' || m.kind === 'consumo') s -= Number(m.qty) || 0;
  }
  return Math.round(s * 10000) / 10000;
}

const ACEITE_ID = 'item-aceite-85w140';
const deseados = [{ item_id: ACEITE_ID, qty: 5, unit_cost: 106.6 }];

// 1) Caso CD-0180: el trigger ya creó la ENTRADA (+5) con direct_purchase_id.
// Al reconciliar en modo consumo_directo con prevMovs incluyendo esa entrada,
// debe emitir SOLO la SALIDA (-5) y NO duplicar la entrada.
{
  const prevTrigger = [{ item_id: ACEITE_ID, kind: 'entrada', qty: 5 }];
  const deltas = CD.reconciliarMovimientosContado(deseados, 'consumo_directo', prevTrigger);
  check(
    'Consumo directo con entrada del trigger emite SOLO salida (-5)',
    deltas.length === 1 && deltas[0].kind === 'salida' && deltas[0].qty === 5 && deltas[0].etiqueta === 'salida_consumo',
    JSON.stringify(deltas),
  );
  check(
    'Saldo neto final en Existencias queda en 0',
    saldoNeto([...prevTrigger, ...deltas], ACEITE_ID) === 0,
  );
}

// 2) Idempotencia: si el trigger ya creó ENTRADA (+5) y SALIDA (-5) atómicamente,
// reconciliar de nuevo en modo consumo_directo NO debe emitir movimientos extra.
{
  const prevAmbos = [
    { item_id: ACEITE_ID, kind: 'entrada', qty: 5 },
    { item_id: ACEITE_ID, kind: 'salida', qty: 5 },
  ];
  const deltas = CD.reconciliarMovimientosContado(deseados, 'consumo_directo', prevAmbos);
  check(
    'Idempotencia: con entrada + salida ya creadas por el trigger emite 0 deltas',
    deltas.length === 0,
    JSON.stringify(deltas),
  );
  check(
    'Saldo neto se mantiene en 0',
    saldoNeto([...prevAmbos, ...deltas], ACEITE_ID) === 0,
  );
}

// 3) Toggle Consumo directo (+5, -5) → Dejar en inventario: devuelve +5 al stock.
{
  const prev = [
    { item_id: ACEITE_ID, kind: 'entrada', qty: 5 },
    { item_id: ACEITE_ID, kind: 'salida', qty: 5 },
  ];
  const deltas = CD.reconciliarMovimientosContado(deseados, 'inventario', prev);
  check(
    'Cambio a Dejar en inventario emite reverso_salida (+5)',
    deltas.length === 1 && deltas[0].kind === 'entrada' && deltas[0].qty === 5 && deltas[0].etiqueta === 'reverso_salida',
    JSON.stringify(deltas),
  );
  check(
    'Saldo neto tras cambiar a inventario es +5',
    saldoNeto([...prev, ...deltas], ACEITE_ID) === 5,
  );
}

// 4) Toggle Dejar en inventario (+5) → Consumo directo: emite salida (-5), saldo 0.
{
  const prev = [{ item_id: ACEITE_ID, kind: 'entrada', qty: 5 }];
  const deltas = CD.reconciliarMovimientosContado(deseados, 'consumo_directo', prev);
  check(
    'Cambio de inventario a consumo directo emite salida (-5) y saldo 0',
    deltas.length === 1 && deltas[0].kind === 'salida' && deltas[0].qty === 5 && saldoNeto([...prev, ...deltas], ACEITE_ID) === 0,
    JSON.stringify(deltas),
  );
}

// 5) Anulación: si estaba en inventario (+5) revierte con salida (-5); si era consumo directo (+5, -5) saldo ya es 0.
{
  const prevInv = [{ item_id: ACEITE_ID, kind: 'entrada', qty: 5 }];
  const deltasAnulInv = CD.reconciliarMovimientosContado([], 'inventario', prevInv, true);
  check(
    'Anulación de compra en inventario revierte la entrada del trigger (saldo 0)',
    deltasAnulInv.length === 1 && deltasAnulInv[0].kind === 'salida' && deltasAnulInv[0].qty === 5 && saldoNeto([...prevInv, ...deltasAnulInv], ACEITE_ID) === 0,
    JSON.stringify(deltasAnulInv),
  );

  const prevCd = [
    { item_id: ACEITE_ID, kind: 'entrada', qty: 5 },
    { item_id: ACEITE_ID, kind: 'salida', qty: 5 },
  ];
  const deltasAnulCd = CD.reconciliarMovimientosContado([], 'inventario', prevCd, true);
  check(
    'Anulación de compra en consumo directo mantiene saldo neto 0',
    saldoNeto([...prevCd, ...deltasAnulCd], ACEITE_ID) === 0,
    JSON.stringify(deltasAnulCd),
  );
}

// 6) El metadato de nota inyecta exactamente SalidaInmediata: 1 (leído por el trigger SQL).
{
  const nota = CD.inyectarContadoMetaEnNota('Compra urgente', { salidaInmediata: true, frente: 'CAMIONES CISTERNA' });
  check(
    'Nota contiene marca SalidaInmediata: 1 reconocible por regex SQL',
    /SalidaInmediata:\s*1/i.test(nota),
    nota,
  );
}

console.log(`test-compras-directas-consumo: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
