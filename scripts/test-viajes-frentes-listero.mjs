// Pruebas unitarias de «📊 Viajes por frente» para listeros (17-dic-2026).
// Ejecutar: node scripts/test-viajes-frentes-listero.mjs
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
  });
  return mod.exports;
}

const VR = loadTs('src/lib/viajesResumen.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const UUID_A = 'a39806e9-9757-4999-8249-1b62d087336a';
const UUID_B = '71f0f2ab-6e76-4822-8ec4-42b9d4f25b32';
const UUID_C = '9a5a3e03-6cc0-4aad-8a9a-17f0ef06709e';
const UUID_SIN_CAT = '11111111-2222-3333-4444-555555555555';

const catalogo = [
  { id: UUID_A, nombre: 'Frente Playa Grande' },
  { id: UUID_B, nombre: 'Frente Catia La Mar' },
  { id: UUID_C, nombre: 'Frente Caraballeda' },
];

// 1) Viajes con frenteId (UUID) + frenteNombre → muestra frenteNombre y NUNCA el UUID
{
  const viajes = [
    { frenteId: UUID_A, frenteNombre: 'Frente Playa Grande' },
    { frenteId: UUID_A, frenteNombre: 'Frente Playa Grande' },
    { frenteId: UUID_B, frenteNombre: 'Frente Catia La Mar' },
  ];
  const res = VR.resumirFrentesListero(viajes, catalogo);
  check(
    'Ordena por conteo descendente y usa frenteNombre legible',
    res.length === 2 &&
      res[0].key === UUID_A && res[0].label === 'Frente Playa Grande' && res[0].count === 2 &&
      res[1].key === UUID_B && res[1].label === 'Frente Catia La Mar' && res[1].count === 1,
    JSON.stringify(res),
  );
}

// 2) Viajes con frenteId (UUID) pero frenteNombre vacío → resuelve desde catálogo
{
  const viajes = [
    { frenteId: UUID_C, frenteNombre: null },
    { frenteId: UUID_C, frenteNombre: '' },
  ];
  const res = VR.resumirFrentesListero(viajes, catalogo);
  check(
    'Resuelve el nombre desde catálogo cuando frenteNombre viene vacío',
    res.length === 1 && res[0].key === UUID_C && res[0].label === 'Frente Caraballeda' && res[0].count === 2,
    JSON.stringify(res),
  );
}

// 3) Viaje con UUID que no está en catálogo y sin frenteNombre → NUNCA muestra UUID crudo
{
  const res = VR.resumirFrentesListero([{ frenteId: UUID_SIN_CAT, frenteNombre: null }], catalogo);
  check(
    'Nunca expone UUID crudo si el frente ya no existe en catálogo',
    res.length === 1 && res[0].key === UUID_SIN_CAT && res[0].label === 'Frente sin nombre',
    JSON.stringify(res),
  );
}

// 4) Viajes sin frente → muestra "Sin frente" al final (nunca "__sin_frente__")
{
  const viajes = [
    { frenteId: null, frenteNombre: null },
    { frenteId: null, frenteNombre: null },
    { frenteId: UUID_B, frenteNombre: 'Frente Catia La Mar' },
  ];
  const res = VR.resumirFrentesListero(viajes, catalogo);
  check(
    'Viajes sin frente aparecen como "Sin frente" y al final del listado',
    res.length === 2 &&
      res[0].label === 'Frente Catia La Mar' &&
      res[1].key === VR.SIN_FRENTE && res[1].label === 'Sin frente' && res[1].count === 2,
    JSON.stringify(res),
  );
}

// 5) Viaje solo con nombre congelado (sin frenteId) → muestra nombre limpio (nunca "nombre:...")
{
  const res = VR.resumirFrentesListero([{ frenteId: null, frenteNombre: 'Frente Norte' }], catalogo);
  check(
    'Viaje con solo frenteNombre muestra el nombre limpio sin prefijo "nombre:"',
    res.length === 1 && res[0].key === 'nombre:frente norte' && res[0].label === 'Frente Norte',
    JSON.stringify(res),
  );
}

console.log(`test-viajes-frentes-listero: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
