// Pruebas unitarias de resolución de Formato de Ticket respetando Operación (Miyamoto / TFI) (17-dic-2026).
// Ejecutar: node scripts/test-formato-ticket-operacion.mjs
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
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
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
    JSON,
  });
  return mod.exports;
}

const TC = loadTs('src/lib/tiqueConfig.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const fmtPrincipal = TC.crearFormatoDefecto(undefined, []);
const fmtMiyamoto = {
  id: 'fmt_miyamoto',
  nombre: 'MIYAMOTO',
  esDefecto: false,
  config: TC.CONFIG_POR_DEFECTO,
  listeroIds: ['listero-glender', 'listero-breiner'],
};
const formatos = [fmtPrincipal, fmtMiyamoto];
const asignaciones = {
  'listero-glender': 'fmt_miyamoto',
  'listero-breiner': 'fmt_miyamoto',
};

// 1) Caso real 17/11: Glender (ahora asignado a MIYAMOTO) tiene un viaje de TFI → NO debe caer en MIYAMOTO
{
  const res = TC.resolverFormatoDeViaje(
    { folio: '1001', listeroId: 'listero-glender', proyectoOperacion: 'tfi' },
    formatos,
    asignaciones,
    {},
  );
  check(
    'Viaje TFI de listero reasignado a MIYAMOTO cae en Formato Principal (no en MIYAMOTO)',
    res.id === fmtPrincipal.id && res.nombre === fmtPrincipal.nombre,
    JSON.stringify(res),
  );
}

// 2) Viaje con responsableNombre = 'TFI' (aunque proyectoOperacion sea null) → NO cae en MIYAMOTO
{
  const res = TC.resolverFormatoDeViaje(
    { folio: '1002', listeroId: 'listero-glender', proyectoOperacion: null, responsableNombre: 'TFI' },
    formatos,
    asignaciones,
    {},
  );
  check(
    'Viaje con responsable TFI nunca se clasifica en formato MIYAMOTO',
    res.id === fmtPrincipal.id,
    JSON.stringify(res),
  );
}

// 3) Viaje de Breiner con proyectoOperacion = 'miyamoto' → SÍ resuelve a MIYAMOTO
{
  const res = TC.resolverFormatoDeViaje(
    { folio: '1003', listeroId: 'listero-breiner', proyectoOperacion: 'miyamoto' },
    formatos,
    asignaciones,
    {},
  );
  check(
    'Viaje MIYAMOTO de listero MIYAMOTO resuelve correctamente a MIYAMOTO',
    res.id === 'fmt_miyamoto' && res.nombre === 'MIYAMOTO',
    JSON.stringify(res),
  );
}

// 4) Folio sellado explícitamente en foliosFormatos siempre tiene prioridad absoluta
{
  const res = TC.resolverFormatoDeViaje(
    { folio: '1004', listeroId: 'listero-glender', proyectoOperacion: 'tfi' },
    formatos,
    asignaciones,
    { '1004': 'fmt_miyamoto' },
  );
  check(
    'Folio sellado en foliosFormatos mantiene prioridad sobre fallback',
    res.id === 'fmt_miyamoto',
    JSON.stringify(res),
  );
}

// 5) Si existe un formato TFI explícito y el viaje es TFI, elige ese formato TFI
{
  const fmtTfi = {
    id: 'fmt_tfi',
    nombre: 'TFI',
    esDefecto: false,
    config: TC.CONFIG_POR_DEFECTO,
    listeroIds: [],
  };
  const res = TC.resolverFormatoDeViaje(
    { folio: '1005', listeroId: 'listero-glender', proyectoOperacion: 'tfi' },
    [fmtPrincipal, fmtMiyamoto, fmtTfi],
    asignaciones,
    {},
  );
  check(
    'Si existe formato TFI en catálogo, viaje TFI elige formato TFI',
    res.id === 'fmt_tfi' && res.nombre === 'TFI',
    JSON.stringify(res),
  );
}

console.log(`test-formato-ticket-operacion: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
