import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

function loadTs(rel) {
  const abs = path.join(ROOT, rel);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  m._compile(out, abs);
  return m.exports;
}

const {
  filtrarEncargadosCocina,
  limpiarNombreEncargado,
  normalizarTextoEncargado,
  resolverEncargadoSeleccion,
  validarNombreEncargado,
} = loadTs('src/lib/comidaEncargados.ts');

let okCount = 0;
let failCount = 0;
function ok(label, cond, extra = '') {
  if (cond) {
    okCount++;
    console.log(`  ✓ ${label}`);
  } else {
    failCount++;
    console.error(`  ✗ ${label}${extra ? ` (${extra})` : ''}`);
  }
}

console.log('🍽️ Probando Encargados exclusivos de Cocina...');

const lista = [
  { id: '1', name: 'CARLOS NUÑEZ', active: true },
  { id: '2', name: 'Ángel Pérez', active: true },
  { id: '3', name: 'Inactivo Viejo', active: false },
  { id: '4', name: 'Rubén Jaramillo', active: true },
];

ok('limpiarNombreEncargado colapsa espacios', limpiarNombreEncargado('  Juan   Pérez \n ') === 'Juan Pérez');
ok('normalizarTextoEncargado quita acentos y mayúsculas', normalizarTextoEncargado('Ángel NUÑEZ') === 'angel nunez');

const todos = filtrarEncargadosCocina(lista, '');
ok('filtrarEncargadosCocina excluye inactivos', todos.length === 3 && !todos.some((e) => e.id === '3'));
ok('filtrarEncargadosCocina ordena alfabéticamente', todos[0].id === '2' && todos[1].id === '1' && todos[2].id === '4');

const busq = filtrarEncargadosCocina(lista, 'angel');
ok('buscador encuentra sin acentos ni mayúsculas', busq.length === 1 && busq[0].id === '2');

ok('validarNombreEncargado rechaza vacío', validarNombreEncargado('   ', lista) !== null);
ok('validarNombreEncargado rechaza duplicado sin importar acentos', validarNombreEncargado('angel perez', lista) !== null);
ok('validarNombreEncargado permite editar el mismo registro', validarNombreEncargado('Ángel Pérez', lista, '2') === null);
ok('validarNombreEncargado acepta nombre nuevo limpio', validarNombreEncargado('María González', lista) === null);

ok('check Sin encargado fuerza null aunque haya id', resolverEncargadoSeleccion(true, '2') === null);
ok('sin check Sin encargado conserva el id elegido', resolverEncargadoSeleccion(false, '2') === '2');
ok('sin check y sin id devuelve null', resolverEncargadoSeleccion(false, '') === null);

const dbSrc = fs.readFileSync(path.join(ROOT, 'src/lib/comidaEncargadosDb.ts'), 'utf8');
ok('comidaEncargadosDb usa tabla exclusiva comida_encargados', dbSrc.includes("'comida_encargados'") && !dbSrc.includes("'encargados'"));

console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)`);
if (failCount > 0) process.exit(1);
