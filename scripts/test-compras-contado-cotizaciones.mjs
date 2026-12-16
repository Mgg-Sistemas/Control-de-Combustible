// Prueba unitaria para cotizaciones múltiples y comparativa en Compras de Contado / Urgentes.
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
  JSON,
};
vm.runInNewContext(js, sandbox, { filename: 'comprasDirectas.js' });

const {
  extraerCotizacionesContado,
  inyectarCotizacionesContado,
  limpiarNotaFotoProducto,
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

const cotizaciones = [
  { id: 'c1', proveedor_nombre: 'FERRETERIA A', supplier_id: 's1', monto_total: 120, moneda: 'USD', es_ganadora: true },
  { id: 'c2', proveedor_nombre: 'FERRETERIA B', supplier_id: 's2', monto_total: 145, moneda: 'USD', es_ganadora: false },
];

const notaConCotiz = inyectarCotizacionesContado('Compra urgente de repuestos', cotizaciones);
assert(notaConCotiz.includes('[[CONTADO_COTIZACIONES:'), 'Debe inyectar marca de cotizaciones');
assert(limpiarNotaFotoProducto(notaConCotiz) === 'Compra urgente de repuestos', 'limpiarNotaFotoProducto debe ocultar la marca interna');

const extraidas = extraerCotizacionesContado(notaConCotiz);
assert(extraidas.length === 2, `Debe extraer 2 cotizaciones, extrajo ${extraidas.length}`);
assert(extraidas.find((c) => c.es_ganadora)?.id === 'c1', 'Debe conservar la cotización ganadora c1');

const notaVacia = inyectarCotizacionesContado(notaConCotiz, []);
assert(extraerCotizacionesContado(notaVacia).length === 0, 'Al vaciar cotizaciones debe devolver []');

console.log(`test-compras-contado-cotizaciones: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
