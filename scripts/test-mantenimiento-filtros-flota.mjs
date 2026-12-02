/*
 * 🎛️ FILTROS DE FLOTA EN MANTENIMIENTO Y SERVICIO (01-dic-2026).
 *
 * Verifica la lógica pura de filtrado combinable por Empresa, Categoría de maquinaria,
 * Encargado, Inspector asignado (día/noche), Modelo/Tipo, Sector/Zona y Operatividad,
 * así como la integración en pantalla y las reglas de usabilidad PC/Teléfono.
 *
 *   node scripts/test-mantenimiento-filtros-flota.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

require.extensions['.ts'] = (m, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  m._compile(out, filename);
};

const {
  SIN_EMPRESA_KEY,
  SIN_CATEGORIA_KEY,
  SIN_ENCARGADO_KEY,
  SIN_INSPECTOR_KEY,
  SIN_TIPO_KEY,
  SIN_SECTOR_KEY,
  FILTROS_MANTENIMIENTO_VACIOS,
  claveFiltroTexto,
  construirOpcionesFiltroMantenimiento,
  toggleValorFiltro,
  seleccionarMultiplesFiltro,
  resumenBotonDimension,
  buscarOpcionesFiltro,
  contarFiltrosActivosMantenimiento,
  hayFiltrosActivosMantenimiento,
  obtenerChipsFiltrosActivos,
  pasaFiltrosMantenimientoMaquina,
  pasaFiltrosRegistroPorMaquina,
} = require(path.join(ROOT, 'src/lib/mantenimientoFiltros.ts'));

let pass = 0;
let fail = 0;
const failures = [];

function eq(name, got, want) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
}
function ok(name, cond) {
  eq(name, Boolean(cond), true);
}

console.log('🎛️ Probando filtros de flota en Mantenimiento y Servicio...\n');

// 1. Normalización de claves (unifica mayúsculas, tildes y espacios dobles, conservando ñ)
eq('claveFiltroTexto unifica Alberto / ALBERTO / álberto', claveFiltroTexto('  Álberto '), 'alberto');
eq('claveFiltroTexto conserva ñ y quita tildes', claveFiltroTexto('REMOCIÓN Y EXCAVACIÓN · Nuñez'), 'remocion y excavacion · nuñez');
ok('claveFiltroTexto distingue ñ de n', claveFiltroTexto('Nuñez') !== claveFiltroTexto('Nunez'));

// 2. Catálogo real simulado con casos de borde de producción
const flota = [
  {
    id: 'm1',
    code: 'EXC-01',
    company: 'GOLDEN TOUCH 1127 CA',
    clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
    encargado: 'Alberto',
    tipo: 'Excavadora 320D',
    referencia: 'CARIBE',
    operational: true,
  },
  {
    id: 'm2',
    code: 'EXC-02',
    company: 'GOLDEN TOUCH 1127 CA',
    clasificacion: 'remocion y excavacion',
    encargado: 'ALBERTO',
    tipo: 'Excavadora 320D',
    referencia: 'CARIBE',
    operational: false,
  },
  {
    id: 'm3',
    code: 'VOL-10',
    company: 'CARBOZULIA',
    clasificacion: 'TRANSPORTE DE ESCOMBROS',
    encargado: 'CHELI',
    tipo: 'Volteo Mack',
    referencia: 'CATIA LA MAR',
    operational: true,
  },
  {
    id: 'm4',
    code: 'LUM-05',
    company: 'Sin empresa',
    clasificacion: null,
    encargado: null,
    tipo: null,
    referencia: '',
    operational: true,
  },
];

const ctx = {
  asigByMachine: {
    m1: { day: 'Pedro Pérez', night: 'Juan Gómez' },
    m2: { day: 'PEDRO PEREZ', night: 'PEDRO PEREZ' },
    m3: { night: 'María Rodríguez' },
  },
  obtenerSector: (m) => m.referencia || 'Sin zona',
};

const catalogo = construirOpcionesFiltroMantenimiento(flota, ctx);

// Unificación de duplicados por mayúscula/tilde
eq('empresas detectadas (2 + Sin empresa al final)', catalogo.empresas.map((o) => [o.key, o.count]), [
  ['carbozulia', 1],
  ['golden touch 1127 ca', 2],
  [SIN_EMPRESA_KEY, 1],
]);
eq('categorías unifican REMOCIÓN Y EXCAVACIÓN con remocion y excavacion', catalogo.categorias.map((o) => [o.label, o.count]), [
  ['REMOCIÓN Y EXCAVACIÓN', 2],
  ['TRANSPORTE DE ESCOMBROS', 1],
  ['Sin categoría', 1],
]);
eq('encargados unifican Alberto y ALBERTO en una sola opción con conteo 2', catalogo.encargados.map((o) => [o.key, o.label, o.count]), [
  ['alberto', 'ALBERTO', 2],
  ['cheli', 'CHELI', 1],
  [SIN_ENCARGADO_KEY, 'Sin encargado', 1],
]);
eq('inspectores unifican Pedro Pérez y PEDRO PEREZ sin contar doble mismo turno día/noche', catalogo.inspectores.map((o) => [o.key, o.count]), [
  ['juan gomez', 1],
  ['maria rodriguez', 1],
  ['pedro perez', 2],
  [SIN_INSPECTOR_KEY, 1],
]);
ok('modelos incluyen Sin modelo / tipo al final', catalogo.tipos[catalogo.tipos.length - 1].key === SIN_TIPO_KEY);
ok('sectores incluyen Sin zona / referencia al final', catalogo.sectores[catalogo.sectores.length - 1].key === SIN_SECTOR_KEY);

// 3. Filtros vacíos dejan pasar toda la flota
eq('filtros vacíos = 0 activos', contarFiltrosActivosMantenimiento(FILTROS_MANTENIMIENTO_VACIOS), 0);
ok('hayFiltrosActivosMantenimiento es false en vacío', !hayFiltrosActivosMantenimiento(FILTROS_MANTENIMIENTO_VACIOS));
eq(
  'sin filtros pasan las 4 máquinas',
  flota.filter((m) => pasaFiltrosMantenimientoMaquina(m, FILTROS_MANTENIMIENTO_VACIOS, ctx)).map((m) => m.id),
  ['m1', 'm2', 'm3', 'm4'],
);

// 4. Multi-selección OR dentro de la misma dimensión (2 empresas)
const fDosEmpresas = {
  ...FILTROS_MANTENIMIENTO_VACIOS,
  empresas: ['golden touch 1127 ca', 'carbozulia'],
};
eq(
  'OR entre empresas seleccionadas trae m1, m2 y m3',
  flota.filter((m) => pasaFiltrosMantenimientoMaquina(m, fDosEmpresas, ctx)).map((m) => m.id),
  ['m1', 'm2', 'm3'],
);

// 5. Combinación AND entre Empresa + Categoría + Encargado + Inspector + Operatividad
const fCombinado = {
  ...FILTROS_MANTENIMIENTO_VACIOS,
  empresas: ['golden touch 1127 ca'],
  categorias: ['remocion y excavacion'],
  encargados: ['alberto'],
  inspectores: ['juan gomez'], // solo m1 tiene a Juan Gómez en turno noche
};
eq(
  'AND entre Empresa + Categoría + Encargado + Inspector deja exactamente m1',
  flota.filter((m) => pasaFiltrosMantenimientoMaquina(m, fCombinado, ctx)).map((m) => m.id),
  ['m1'],
);

const fNoOperativa = {
  ...FILTROS_MANTENIMIENTO_VACIOS,
  encargados: ['alberto'],
  operatividad: 'no_operativa',
};
eq(
  'Encargado ALBERTO + Solo no operativas deja exactamente m2',
  flota.filter((m) => pasaFiltrosMantenimientoMaquina(m, fNoOperativa, ctx)).map((m) => m.id),
  ['m2'],
);

// 6. Filtros «Sin ...»
const fSinEncargado = { ...FILTROS_MANTENIMIENTO_VACIOS, encargados: [SIN_ENCARGADO_KEY] };
eq(
  'Filtro Sin encargado encuentra m4',
  flota.filter((m) => pasaFiltrosMantenimientoMaquina(m, fSinEncargado, ctx)).map((m) => m.id),
  ['m4'],
);

// 7. Respaldo para registros históricos cuya máquina fue desactivada
const machById = new Map(flota.map((m) => [m.id, m]));
ok(
  'registro histórico de máquina inactiva pasa si coincide su empresa de respaldo',
  pasaFiltrosRegistroPorMaquina(
    { machineryId: 'm-inactiva', fallbackCompany: 'CARBOZULIA', fallbackTipo: 'Volteo' },
    machById,
    { ...FILTROS_MANTENIMIENTO_VACIOS, empresas: ['carbozulia'] },
    ctx,
  ),
);
ok(
  'registro histórico de máquina inactiva NO se cuela cuando se filtra por un encargado específico',
  !pasaFiltrosRegistroPorMaquina(
    { machineryId: 'm-inactiva', fallbackCompany: 'CARBOZULIA', fallbackTipo: 'Volteo' },
    machById,
    { ...FILTROS_MANTENIMIENTO_VACIOS, encargados: ['cheli'] },
    ctx,
  ),
);

// 8. Buscador rápido de opciones, toggle, multi-selección y resumen en botones
eq('toggleValorFiltro agrega y quita limpiamente', toggleValorFiltro(toggleValorFiltro([], 'alberto'), 'alberto'), []);
eq(
  'seleccionarMultiplesFiltro une varias selecciones sin duplicar claves',
  seleccionarMultiplesFiltro(['alberto'], ['alberto', 'cheli', SIN_ENCARGADO_KEY]),
  ['alberto', 'cheli', SIN_ENCARGADO_KEY],
);
eq(
  'resumenBotonDimension con 0, 1 y 2+ opciones seleccionadas',
  [
    resumenBotonDimension([], catalogo.empresas, { genero: 'F' }),
    resumenBotonDimension(['carbozulia'], catalogo.empresas, { genero: 'F' }),
    resumenBotonDimension(['carbozulia', 'golden touch 1127 ca'], catalogo.empresas, { genero: 'F' }),
    resumenBotonDimension(['alberto', 'cheli'], catalogo.encargados, { genero: 'M' }),
  ],
  ['Todas (3)', 'CARBOZULIA', '2 seleccionadas', '2 seleccionados'],
);
eq('buscarOpcionesFiltro ignora mayúsculas y tildes', buscarOpcionesFiltro(catalogo.inspectores, 'maria').map((o) => o.key), ['maria rodriguez']);
const chips = obtenerChipsFiltrosActivos(fCombinado, catalogo);
eq('obtenerChipsFiltrosActivos devuelve 4 chips legibles', chips.length, 4);
ok('chip de encargado muestra ALBERTO', chips.some((c) => c.dimension === 'encargados' && c.label === 'ALBERTO'));

// 9. Verificación estática de arquitectura y reglas UX (PC y Teléfono)
const srcBar = fs.readFileSync(path.join(ROOT, 'src/components/MantenimientoFiltrosBar.tsx'), 'utf8');
const srcScreen = fs.readFileSync(path.join(ROOT, 'src/screens/MantenimientoMaquinariaScreen.tsx'), 'utf8');
const srcServTab = fs.readFileSync(path.join(ROOT, 'src/screens/ServicioRegistroTab.tsx'), 'utf8');
const srcInfTab = fs.readFileSync(path.join(ROOT, 'src/screens/InformeTecnicoTab.tsx'), 'utf8');

ok('MantenimientoFiltrosBar NO usa ScrollView horizontal (regla PC/mouse)', !/ScrollView[^>]*horizontal/.test(srcBar));
ok('MantenimientoFiltrosBar usa flexWrap: wrap para mostrar pastillas clicables en PC y móvil', /flexWrap:\s*'wrap'/.test(srcBar));
ok(
  'MantenimientoFiltrosBar expone botones individuales visibles de Empresa, Encargado y Categoría maquinaria',
  srcBar.includes("titulo: 'Empresa'") && srcBar.includes("titulo: 'Encargado'") && srcBar.includes("titulo: 'Categoría maquinaria'"),
);
ok('MantenimientoFiltrosBar muestra casillas visuales ☑ / ☐ para multi-selección clara', srcBar.includes("'☑' : '☐'"));
ok('MantenimientoFiltrosBar incluye buscador rápido de empresas, encargados, categorías y modelos', /Buscar empresa/.test(srcBar) && /Buscar encargado/.test(srcBar) && /Buscar categoría/.test(srcBar) && /Buscar modelo/.test(srcBar));
ok('MantenimientoMaquinariaScreen monta MantenimientoFiltrosBar', /<MantenimientoFiltrosBar/.test(srcScreen));
ok('MantenimientoMaquinariaScreen carga asignaciones de inspectores desde load()', /listInspectorAssignments\(\)/.test(srcScreen));
ok('ServicioRegistroTab e InformeTecnicoTab respetan allowedMachineIds', /allowedMachineIds/.test(srcServTab) && /allowedMachineIds/.test(srcInfTab));

console.log(`✅ test-mantenimiento-filtros-flota: ${pass} pasaron, ${fail} fallaron.`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
