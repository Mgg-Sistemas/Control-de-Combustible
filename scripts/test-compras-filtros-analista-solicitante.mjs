// Prueba unitaria para filtros por Analista Responsable y Solicitante / Destinatario en Compras.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const srcPath = path.resolve('src/lib/filtrosComprasResponsables.ts');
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
  Map,
  Set,
  Array,
  Object,
  String,
  Number,
  Boolean,
};
vm.runInNewContext(js, sandbox, { filename: 'filtrosComprasResponsables.js' });

const {
  extraerAnalistaResponsable,
  extraerSolicitanteDestinatario,
  contarPersonasEnLista,
  filtrarPorAnalistaYSolicitante,
  SIN_ASIGNAR_LABEL,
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

const registros = [
  {
    id: '1',
    assigned_analyst_name: '  Doriannis  ',
    observaciones: '[DESTINO_DETALLE: FRENTE: PATIO | PARA: Abraham Alonzo]',
    solicitante_nombre: 'Otro Usuario',
  },
  {
    id: '2',
    analista_nombre: 'doriannis',
    solicitante_nombre: 'Ramón Villamizar',
  },
  {
    id: '3',
    // sin analista
    note: '[CONTADO_META: PagadoPor: Anthony Rivero | Frente: ALMACEN]',
  },
  {
    id: '4',
    analyst_name: 'Carlos Pérez',
    requester_name: 'ABRAHAM ALONZO',
  },
];

assert(extraerAnalistaResponsable(registros[0]) === 'DORIANNIS', 'Debe normalizar analista a mayúsculas');
assert(extraerAnalistaResponsable(registros[2]) === SIN_ASIGNAR_LABEL, 'Sin analista debe devolver SIN ASIGNAR');
assert(extraerSolicitanteDestinatario(registros[0]) === 'ABRAHAM ALONZO', 'Debe priorizar [DESTINO_DETALLE: PARA: ...]');
assert(extraerSolicitanteDestinatario(registros[2]) === 'ANTHONY RIVERO', 'Debe hacer fallback a PagadoPor en CONTADO_META');

const conteoAnalistas = contarPersonasEnLista(registros, extraerAnalistaResponsable, SIN_ASIGNAR_LABEL);
assert(conteoAnalistas[0]?.key === 'DORIANNIS' && conteoAnalistas[0]?.count === 2, 'DORIANNIS debe tener conteo 2');
assert(conteoAnalistas[conteoAnalistas.length - 1]?.key === SIN_ASIGNAR_LABEL, 'SIN ASIGNAR debe ir al final');

const filtrados = filtrarPorAnalistaYSolicitante(registros, 'DORIANNIS', 'ABRAHAM ALONZO');
assert(filtrados.length === 1 && filtrados[0]?.id === '1', 'Filtro combinado debe devolver solo el registro 1');

const todos = filtrarPorAnalistaYSolicitante(registros, 'TODOS', 'TODOS');
assert(todos.length === 4, 'TODOS/TODOS debe devolver los 4 registros');

// Casos reales de Por Pagar y Compras de Contado:
const cxpReal = {
  id: 'cxp-1',
  analista: null,
  nota: '[COMPRAS_RESPONSABLE: Eleniska]',
  traza: { solicitadoPor: 'Departamento de Compras' },
};
assert(extraerAnalistaResponsable(cxpReal) === 'ELENISKA', 'Debe extraer [COMPRAS_RESPONSABLE: ...] en Por Pagar');
assert(extraerSolicitanteDestinatario(cxpReal) === 'DEPARTAMENTO DE COMPRAS', 'Debe extraer traza.solicitadoPor en Por Pagar');

const cdConReqOrigen = {
  id: 'cd-1',
  note: '[CONTADO_META: PagadoPor: Osmar Zambrano | Frente: TALLER]',
  reqOrigen: {
    observaciones: '[COMPRAS_RESPONSABLE: Doriannis]',
  },
};
assert(extraerAnalistaResponsable(cdConReqOrigen) === 'DORIANNIS', 'Debe heredar [COMPRAS_RESPONSABLE: ...] desde reqOrigen');
assert(extraerSolicitanteDestinatario(cdConReqOrigen) === 'OSMAR ZAMBRANO', 'Debe extraer PagadoPor de CONTADO_META');

console.log(`test-compras-filtros-analista-solicitante: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
