import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const cand = path.resolve(path.dirname(abs), `${id}.ts`);
      if (fs.existsSync(cand)) return loadTs(cand);
    }
    return orig(id);
  };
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

// Pruebas de filtro por encargado y columna Encargado en reporte PDF
const reporte = loadTs('src/lib/comidaReporte.ts');
const opciones = loadTs('src/lib/comidaReporteOpciones.ts');
const html = loadTs('src/lib/comidaReporteHtml.ts');

const entregas = {
  empresas: [],
  personas: [
    { contacto_id: 'c1', employee_name: 'Contacto Uno', meal_type: 'almuerzo', distribution_date: '2026-12-03', meals: 2 },
    { contacto_id: 'c2', employee_name: 'Contacto Dos', meal_type: 'almuerzo', distribution_date: '2026-12-03', meals: 3 },
  ],
};
const encPorContacto = new Map([['c1', 'e1'], ['c2', null]]);

const fSoloEnc1 = reporte.filtrarComidas(
  entregas,
  { ...reporte.FILTRO_COMIDA_TODO, desde: '2026-12-01', hasta: '2026-12-05', encargados: ['e1'] },
  encPorContacto,
);
ok('filtro por encargado deja solo contactos de ese encargado', fSoloEnc1.personas.length === 1 && fSoloEnc1.personas[0].contacto_id === 'c1');

const fSinEnc = reporte.filtrarComidas(
  entregas,
  { ...reporte.FILTRO_COMIDA_TODO, desde: '2026-12-01', hasta: '2026-12-05', encargados: [reporte.SIN_ENCARGADO_FILTRO] },
  encPorContacto,
);
ok('filtro Sin encargado deja solo contactos sin encargado', fSinEnc.personas.length === 1 && fSinEnc.personas[0].contacto_id === 'c2');

const alc = reporte.alcanceEnPalabras(
  { ...reporte.FILTRO_COMIDA_TODO, encargados: ['e1', reporte.SIN_ENCARGADO_FILTRO] },
  { encargados: new Map([['e1', 'Carlos Nuñez']]) },
);
ok('alcanceEnPalabras incluye Encargados (contactos)', alc.some((x) => x.includes('Carlos Nuñez') && x.includes('Sin encargado')));

const gP = reporte.agruparPersonas(entregas.personas, [], new Map());
const t = reporte.totalesDeGrupos([], gP);
const docConEnc = html.cuerpoReporteComida({
  filtro: reporte.FILTRO_COMIDA_TODO,
  opciones: opciones.OPCIONES_COMIDA_COMPLETO,
  comidas: [{ key: 'almuerzo', label: 'Almuerzo' }],
  gruposEmpresas: [],
  gruposPersonas: gP,
  encargados: new Map([['c1', 'Carlos Nuñez']]),
  lineas: [],
  totales: t,
});
ok('PDF incluye columna Encargado cuando no está oculta', docConEnc.includes('>Encargado</th>') && docConEnc.includes('Carlos Nuñez'));

const docSinEnc = html.cuerpoReporteComida({
  filtro: reporte.FILTRO_COMIDA_TODO,
  opciones: { ...opciones.OPCIONES_COMIDA_COMPLETO, sinEncargado: true },
  comidas: [{ key: 'almuerzo', label: 'Almuerzo' }],
  gruposEmpresas: [],
  gruposPersonas: gP,
  encargados: new Map([['c1', 'Carlos Nuñez']]),
  lineas: [],
  totales: t,
});
ok('pastilla 🚫 Encargado oculta columna Encargado en el PDF', !docSinEnc.includes('>Encargado</th>'));

console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)`);
if (failCount > 0) process.exit(1);
