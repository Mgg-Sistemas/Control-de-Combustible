// Pruebas unitarias de control de Hielo (bolsas) y Agua (botellones) (08-dic-2026).
// Ejecutar: node scripts/test-comida-hielo-agua.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(out, { module: mod, exports: mod.exports, console, Intl, Date, Map, Set, Number, Math, String, Array, Object, Boolean });
  return mod.exports;
}

const ha = loadTs('src/lib/comidaHieloAgua.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Clasificación de ítems
check('Clasifica "BOLSA DE HIELO" como hielo', ha.clasificarItemHieloAgua('BOLSA DE HIELO') === 'hielo');
check('Clasifica "Hielo" como hielo', ha.clasificarItemHieloAgua('Hielo') === 'hielo');
check('Clasifica "AGUA" como agua', ha.clasificarItemHieloAgua('AGUA') === 'agua');
check('Clasifica "Botellón de agua" como agua', ha.clasificarItemHieloAgua('Botellón de agua') === 'agua');
check('Ignora otros platos como "VASOS" o "CUBIERTOS"', ha.clasificarItemHieloAgua('VASOS') === null && ha.clasificarItemHieloAgua('CUBIERTOS DESECHABLES') === null);

// 2. Conteo de despachado (empresa + persona, solo meal_type='otros')
const entregasEmpresa = [
  { meal_type: 'otros', item_label: 'BOLSA DE HIELO', delivered: 12, meal_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'AGUA', delivered: 5, meal_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'VASOS', delivered: 10, meal_date: '2026-12-08' },
  { meal_type: 'desayuno', item_label: 'AGUA', delivered: 99, meal_date: '2026-12-08' }, // no es 'otros'
];
const entregasPersona = [
  { meal_type: 'otros', item_label: 'HIELO', meals: 3, distribution_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'BOTELLÓN', meals: 2, distribution_date: '2026-12-08' },
];

const desp = ha.contarDespachadoHieloAgua(entregasEmpresa, entregasPersona);
check('Suma hielo empresa (12) + persona (3) = 15', desp.hielo.total === 15 && desp.hielo.empresa === 12 && desp.hielo.persona === 3, JSON.stringify(desp));
check('Suma agua empresa (5) + persona (2) = 7', desp.agua.total === 7 && desp.agua.empresa === 5 && desp.agua.persona === 2, JSON.stringify(desp));

// 3. Resumen llegadas vs. despachado y saldo (ignora anuladas y otras fechas si fecha está definida)
const entradas = [
  { id: '1', tipo: 'hielo', cantidad: 40, fecha: '2026-12-08' },
  { id: '2', tipo: 'hielo', cantidad: 10, fecha: '2026-12-08', anulada_at: '2026-12-08T12:00:00Z' },
  { id: '3', tipo: 'agua', cantidad: 5, fecha: '2026-12-08' },
  { id: '4', tipo: 'agua', cantidad: 20, fecha: '2026-12-07' }, // otro día
];

const resDia = ha.calcularResumenHieloAgua({ entradas, entregasEmpresa, entregasPersona, fecha: '2026-12-08' });
check('Hielo día: llegaron 40, despachado 15, saldo +25', resDia.hielo.llegaron === 40 && resDia.hielo.despachado === 15 && resDia.hielo.saldo === 25, JSON.stringify(resDia.hielo));
check('Agua día: llegaron 5, despachado 7, saldo -2', resDia.agua.llegaron === 5 && resDia.agua.despachado === 7 && resDia.agua.saldo === -2, JSON.stringify(resDia.agua));

const resRango = ha.calcularResumenHieloAgua({ entradas, entregasEmpresa, entregasPersona });
check('Rango suma entradas de todos los días activos (agua = 25, saldo = +18)', resRango.agua.llegaron === 25 && resRango.agua.saldo === 18, JSON.stringify(resRango.agua));

// 4. Validaciones
check('Validación rechaza cantidad <= 0', Boolean(ha.validarEntradaHieloAgua({ tipo: 'hielo', cantidad: '0', fecha: '2026-12-08' })));
check('Validación rechaza decimal', Boolean(ha.validarEntradaHieloAgua({ tipo: 'agua', cantidad: '2.5', fecha: '2026-12-08' })));
check('Validación rechaza tipo inválido', Boolean(ha.validarEntradaHieloAgua({ tipo: 'otro', cantidad: '5', fecha: '2026-12-08' })));
check('Validación acepta llegada válida', ha.validarEntradaHieloAgua({ tipo: 'hielo', cantidad: '25', fecha: '2026-12-08' }) === null);

console.log(`test-comida-hielo-agua: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
