/*
 * Pruebas automatizadas para los 3 selectores en lista buscable (30-nov-2026):
 *  1) 🏢 Autocompletado + Creación de Área/Departamento (`construirCatalogoAreas`, `filtrarAreasAutocompletar`)
 *  2) 🏭 Lista vertical buscable de Proveedores (`filtrarContrapartesLista`, `SupplierListPicker`)
 *  3) 🔗 Selector compacto inteligente para atar Orden / Solicitud en Por Pagar (`prepararOrdenesVinculables`, `OrderLinkPicker`)
 *
 * Ejecutar con:
 *   node scripts/test-selectores-compras-y-areas.mjs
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
function resolveTsPath(baseDir, specifier) {
  const candidates = [
    path.resolve(baseDir, specifier),
    path.resolve(baseDir, specifier + '.ts'),
    path.resolve(baseDir, specifier + '.tsx'),
    path.resolve(baseDir, specifier, 'index.ts'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`No se pudo resolver ${specifier} desde ${baseDir}`);
}

function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      return loadTs(resolveTsPath(path.dirname(abs), id));
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0;
let fail = 0;
const failures = [];

function eq(name, got, want) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) {
    pass++;
  } else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
}

function ok(name, cond) {
  eq(name, Boolean(cond), true);
}

const S = loadTs('src/lib/selectoresCompras.ts');

// ── 1) Catálogo y autocompletado de Área / Departamento (caso real «CDT») ──
{
  const catalogo = S.construirCatalogoAreas(
    ['Administración', 'MANEJO DE CARGA CDT', '__carga_familiar__:123:[]'],
    ['cdt', 'CDT QUINCENAL', '__nomina_habilidades__:{}'],
    ['Taller Mecánico', 'ADMINISTRACION', 'Planta']
  );

  ok('omite filas internas con prefijo __', !catalogo.some((x) => x.startsWith('__')));
  eq('deduplica acentos y mayúsculas/minúsculas', catalogo, [
    'ADMINISTRACIÓN',
    'CDT',
    'CDT QUINCENAL',
    'MANEJO DE CARGA CDT',
    'PLANTA',
    'TALLER MECÁNICO',
  ]);

  const busqCdt = S.filtrarAreasAutocompletar(catalogo, 'cdt');
  eq('al escribir CDT sugiere primero las que empiezan por CDT y luego las que contienen CDT', busqCdt.opciones, [
    'CDT',
    'CDT QUINCENAL',
    'MANEJO DE CARGA CDT',
  ]);
  eq('CDT ya existe exactamente así que no duplica propuesta nueva', busqCdt.coincideExacta, true);
  eq('nuevaPropuesta es null cuando coincide exacta', busqCdt.nuevaPropuesta, null);

  const busqNueva = S.filtrarAreasAutocompletar(catalogo, 'cdt patio norte');
  eq('cuando escribe un área nueva sin coincidencia ofrece crearla', busqNueva.opciones, []);
  eq('nuevaPropuesta trae el texto normalizado en mayúsculas', busqNueva.nuevaPropuesta, 'CDT PATIO NORTE');
}

// ── 2) Filtrado en lista de Proveedores por nombre, RIF y rubro ──
{
  const provs = [
    { id: '1', name: 'FERRETERIA ALEPPO PB, C.A.', rif: 'J-40111222-3', tags: ['FERRETERIA'] },
    { id: '2', name: "ATLANTA'S CENTRO FERRETERO", rif: 'J-31299888-1', tags: ['REPUESTOS'] },
    { id: '3', name: 'ACE TIRES C.A', rif: 'J-50012345-0', tags: ['CAUCHOS'] },
  ];

  const sinFiltro = S.filtrarContrapartesLista(provs, '');
  eq('sin búsqueda ordena proveedores alfabéticamente', sinFiltro.map((p) => p.id), ['3', '2', '1']);

  const porNombre = S.filtrarContrapartesLista(provs, 'ferret atlanta');
  eq('busca por palabras en cualquier orden', porNombre.map((p) => p.id), ['2']);

  const porRif = S.filtrarContrapartesLista(provs, '40111222');
  eq('encuentra proveedor por RIF', porRif.map((p) => p.id), ['1']);
}

// ── 3) Preparación y filtrado inteligente de Órdenes vinculables en Por Pagar ──
{
  const suppliers = [
    { id: 'sup-1', name: 'ACE TIRES C.A' },
    { id: 'sup-2', name: 'FERRETERIA ALEPPO PB, C.A.' },
  ];
  const requirements = [
    { id: 'req-10', code: 'REQ-0010', title: 'Cauchos para volteo', items: [{ name: 'CAUCHO 11R22.5', qty: 4 }] },
    { id: 'req-25', code: 'REQ-0025', title: 'Discos de corte', items: [{ name: 'DISCO DE CORTE 7"', qty: 10 }, { name: 'ELECTRODO 6013', qty: 5 }, { name: 'GUANTES', qty: 2 }] },
  ];
  const orders = [
    { id: 'ord-old', supplier_id: 'sup-1', inventory_requirement_id: 'req-10', total: 1200, created_at: '2026-10-05T12:00:00Z' },
    { id: 'ord-new', supplier_id: 'sup-2', inventory_requirement_id: 'req-25', total: 85.5, created_at: '2026-11-29T15:30:00Z' },
  ];

  // Sin proveedor elegido → salen todas, más reciente primero
  const libre = S.prepararOrdenesVinculables({
    orders,
    requirements,
    suppliers,
    contraparteId: null,
    soloDelProveedor: true,
    query: '',
  });
  eq('ordena de más reciente a más antigua', libre.filtradas.map((o) => o.id), ['ord-new', 'ord-old']);
  eq('resuelve código REQ del requerimiento vinculado', libre.filtradas[0].codigoTxt, 'REQ-0025');
  ok('resume ítems con (+N más)', libre.filtradas[0].resumenTxt.includes('(+1 más)'));

  // Con proveedor sup-1 elegido → acota automáticamente a las de sup-1
  const deSup1 = S.prepararOrdenesVinculables({
    orders,
    requirements,
    suppliers,
    contraparteId: 'sup-1',
    soloDelProveedor: true,
    query: '',
  });
  eq('usandoFiltroProveedor activo cuando el proveedor tiene órdenes', deSup1.usandoFiltroProveedor, true);
  eq('muestra solo la orden del proveedor elegido', deSup1.filtradas.map((o) => o.id), ['ord-old']);

  // Permite ver todas desactivando soloDelProveedor y buscar por código o repuesto
  const verTodas = S.prepararOrdenesVinculables({
    orders,
    requirements,
    suppliers,
    contraparteId: 'sup-1',
    soloDelProveedor: false,
    query: 'req-0025 disco',
  });
  eq('al pedir Ver todas y buscar REQ-0025 encuentra la otra orden', verTodas.filtradas.map((o) => o.id), ['ord-new']);
}

// ── 4) Verificación estructural en las pantallas modificadas ──
{
  const archivos = [
    ['src/components/SelectoresComprasList.tsx', ['export function AreaDepartmentPicker', 'export function SupplierListPicker', 'export function OrderLinkPicker']],
    ['src/screens/SolicitudMaterialScreen.tsx', ['AreaDepartmentPicker', 'catalogoAreas']],
    ['src/screens/SolicitudesCompraTab.tsx', ['AreaDepartmentPicker', 'catalogoAreas']],
    ['src/screens/RequerimientoTab.tsx', ['AreaDepartmentPicker']],
    ['src/screens/CuentasScreen.tsx', ['SupplierListPicker', 'OrderLinkPicker']],
    ['src/screens/ComprasScreen.tsx', ['SupplierListPicker']],
    ['src/screens/ServiciosTab.tsx', ['SupplierListPicker']],
    ['src/screens/AiresAcondicionadosTab.tsx', ['SupplierListPicker']],
  ];

  for (const [rel, tokens] of archivos) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const tk of tokens) {
      ok(`${rel} incluye ${tk}`, txt.includes(tk));
    }
  }
}

if (fail > 0) {
  console.error(`\nFALLARON ${fail} prueba(s) de ${pass + fail}:\n` + failures.join('\n'));
  process.exit(1);
} else {
  console.log(`✓ ${pass} pruebas pasaron exitosamente (Selectores de Área, Proveedores en Lista y Órdenes vinculables).`);
}
