/*
 * Pruebas del rediseño visual y mejoras de Distribución de Comida (23-dic-2026):
 *   1. 4 pestañas limpias según permisos (`pestanasComidaDisponibles`).
 *   2. Búsqueda insensible a acentos/mayúsculas (`filtrarListaComidaPorTexto`).
 *   3. Interruptor «Con descuento / Sin descuento» (`descuentosEfectivos`, `calcularValorEntregasComida`, `alcanceEnPalabras`).
 *   4. Integración en `ComidaScreen.tsx`, `CobroComidasResumen.tsx`, `ComidaReporteModal.tsx` y `ComidaHieloAguaCard.tsx`.
 *   5. Finales de línea en LF (sin CRLF).
 *
 *   node scripts/test-comida-rediseno-visual.mjs
 */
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
function loadTs(abs) {
  const full = abs.endsWith('.ts') ? abs : `${abs}.ts`;
  if (cache.has(full)) return cache.get(full);
  const out = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(`${target}.ts`)) return loadTs(`${target}.ts`);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(full, m.exports);
  return m.exports;
}

const vista = loadTs(path.join(ROOT, 'src/lib/comidaVista.ts'));
const rep = loadTs(path.join(ROOT, 'src/lib/comidaReporte.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${JSON.stringify(got)}\n    esperado: ${JSON.stringify(want)}`);
  }
};
const ok = (name, cond) => eq(name, !!cond, true);

// 1. Pestañas según permiso
eq(
  'Usuario con permiso completo ve las 5 pestañas: hoy, cobro, reportes, hielo_agua, gestion',
  vista.pestanasComidaDisponibles({ canCobro: true }).map((t) => t.key),
  ['hoy', 'cobro', 'reportes', 'hielo_agua', 'gestion'],
);
eq(
  'Usuario sin permiso de cobro ve 4 pestañas: hoy, reportes, hielo_agua, gestion (sin cobro)',
  vista.pestanasComidaDisponibles({ canCobro: false }).map((t) => t.key),
  ['hoy', 'reportes', 'hielo_agua', 'gestion'],
);

// 2. Búsqueda rápida insensible a tildes y mayúsculas
const personas = [
  { name: 'José Pérez', cedula: '12345678' },
  { name: 'María Rodríguez', cedula: '87654321' },
  { name: 'Carlos Gómez', cedula: '11223344' },
];
eq(
  'Búsqueda sin tildes encuentra José Pérez',
  vista.filtrarListaComidaPorTexto(personas, 'jose perez', (p) => [p.name, p.cedula]).map((p) => p.name),
  ['José Pérez'],
);
eq(
  'Búsqueda por cédula encuentra María Rodríguez',
  vista.filtrarListaComidaPorTexto(personas, '8765', (p) => [p.name, p.cedula]).map((p) => p.name),
  ['María Rodríguez'],
);
eq(
  'Búsqueda vacía devuelve toda la lista',
  vista.filtrarListaComidaPorTexto(personas, '   ', (p) => [p.name]).length,
  3,
);

// 3. Con descuento / Sin descuento (precio fijo)
const precios = [
  { id: 'p1', categoria: 'desayuno', precio: 5, desde: '2026-01-01', hasta: null },
  { id: 'p2', categoria: 'almuerzo', precio: 8, desde: '2026-01-01', hasta: null },
];
const descuentos = [
  {
    id: 'd1',
    categoria: 'almuerzo',
    tipo: 'fijo',
    valor: 2,
    desde: '2026-01-01',
    hasta: null,
    alcance_tipo: 'encargado',
    alcance_id: 'enc-1',
    alcance_nombre: 'Encargado VIP',
    activo: true,
  },
];
const empresasEnt = [
  { company_id: 'c1', company_name: 'GOLDEN TOUCH', meal_type: 'desayuno', meal_date: '2026-12-23', delivered: 10 },
];
const personasEnt = [
  { employee_id: 'e1', employee_name: 'Pedro', meal_type: 'almuerzo', distribution_date: '2026-12-23', meals: 2, encargado_id: 'enc-1' },
];

eq('descuentosEfectivos(lista, false) devuelve []', vista.descuentosEfectivos(descuentos, false), []);
eq('descuentosEfectivos(lista, true) devuelve los descuentos activos', vista.descuentosEfectivos(descuentos, true).length, 1);

const conDesc = vista.calcularValorEntregasComida({
  empresas: empresasEnt,
  personas: personasEnt,
  precios,
  descuentos,
  conDescuentos: true,
});
const sinDesc = vista.calcularValorEntregasComida({
  empresas: empresasEnt,
  personas: personasEnt,
  precios,
  descuentos,
  conDescuentos: false,
});
// Empresas: 10 * $5 = $50. Personas: 2 * ($8 - $2) = $12 con desc; 2 * $8 = $16 sin desc.
eq('Valor con descuento = $62 y descuentoAplicadoUsd = $4', {
  totalUsd: conDesc.totalUsd,
  descuentoAplicadoUsd: conDesc.descuentoAplicadoUsd,
  sinPrecio: conDesc.sinPrecio,
}, { totalUsd: 62, descuentoAplicadoUsd: 4, sinPrecio: 0 });
eq('Valor sin descuento (precio fijo) = $66', {
  totalUsd: sinDesc.totalUsd,
  descuentoAplicadoUsd: sinDesc.descuentoAplicadoUsd,
}, { totalUsd: 66, descuentoAplicadoUsd: 0 });

// 4. alcanceEnPalabras audita cuando se omiten descuentos en el PDF
const alcSinDesc = rep.alcanceEnPalabras(
  { desde: '2026-12-23', hasta: '2026-12-23', empresas: [], personas: [], comidas: [], conEmpresas: true, conPersonas: true, conContactos: false },
  { descuentosOmitidos: true },
);
ok('alcanceEnPalabras registra «Descuentos: omitidos (precio fijo sin descuentos).»',
  alcSinDesc.some((l) => l.includes('Descuentos: omitidos')));

// 5. Verificación de componentes e invariantes visuales
const srcComida = fs.readFileSync(path.join(ROOT, 'src/screens/ComidaScreen.tsx'), 'utf8');
const srcCobro = fs.readFileSync(path.join(ROOT, 'src/components/CobroComidasResumen.tsx'), 'utf8');
const srcModal = fs.readFileSync(path.join(ROOT, 'src/components/ComidaReporteModal.tsx'), 'utf8');
const srcHielo = fs.readFileSync(path.join(ROOT, 'src/components/ComidaHieloAguaCard.tsx'), 'utf8');

ok('ComidaScreen usa las 4 pestañas limpias y valor estimado del día',
  srcComida.includes('pestanasComidaDisponibles') && srcComida.includes('VALOR ESTIMADO'));
ok('CobroComidasResumen incluye interruptor Con descuentos / Sin descuentos y lo pasa al PDF',
  srcCobro.includes('🏷️ Con descuentos') && srcCobro.includes('💲 Sin descuentos (precio fijo)') && srcCobro.includes('sin descuentos (precio fijo)'));
ok('ComidaReporteModal incluye acordeón de columnas y switch de descuentos',
  srcModal.includes('Personalizar columnas del PDF (opcional)') && srcModal.includes('descuentosOmitidos'));
ok('ComidaHieloAguaCard soporta modo colapsable con Plegable',
  srcHielo.includes('colapsable?: boolean') && srcHielo.includes('<Plegable'));
ok('ComidaScreen y ComidaReporteModal conservan LF (sin CRLF)',
  !srcComida.includes('\r\n') && !srcModal.includes('\r\n'));

console.log(`test-comida-rediseno-visual: ${pass} ok · ${fail} fallando`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
