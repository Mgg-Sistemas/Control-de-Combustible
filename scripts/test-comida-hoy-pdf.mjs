// Prueba unitaria: Informe PDF diario de la pestaña «📅 Hoy» en Distribución de Comida.
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

function cargarTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id === 'react-native') return { Platform: { OS: 'web' } };
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(target + '.ts')) return cargarTs(target + '.ts');
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const H = cargarTs('src/lib/comidaHoyPdf.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const precios = [
  { id: 'pr1', categoria: 'desayuno', precio: 4, desde: '2026-01-01' },
  { id: 'pr2', categoria: 'almuerzo', precio: 6, desde: '2026-01-01' },
  { id: 'pr3', categoria: 'lunch', precio: 5, desde: '2026-01-01' },
  { id: 'pr4', categoria: 'cena', precio: 5, desde: '2026-01-01' },
  { id: 'pr5', categoria: 'otros', precio: 3, desde: '2026-01-01' },
];

const entregasEmpresa = [
  { id: 'e1', company_id: 'c1', company_name: 'APOYO GNB', meal_date: '2026-12-27', meal_type: 'almuerzo', delivered: 12, delivered_at: '2026-12-27T16:30:00Z' },
  { id: 'e2', company_id: 'c1', company_name: 'APOYO GNB', meal_date: '2026-12-27', meal_type: 'cena', delivered: 12, delivered_at: '2026-12-27T22:15:00Z' },
  { id: 'e3', company_id: 'c1', company_name: 'APOYO GNB', meal_date: '2026-12-27', meal_type: 'otros', delivered: 1, unit_cost: 3, delivered_at: '2026-12-27T19:00:00Z' },
  { id: 'e4', company_id: 'c2', company_name: 'GOLDEN TOUCH 1127 CA', meal_date: '2026-12-27', meal_type: 'desayuno', delivered: 30, delivered_at: '2026-12-27T11:45:00Z' },
];

const entregasPersona = [
  { id: 'p1', employee_id: 'u1', employee_name: 'CARLOS PÉREZ', distribution_date: '2026-12-27', meal_type: 'desayuno', meals: 1, delivered_at: '2026-12-27T11:30:00Z', note: 'TURNO DÍA' },
  { id: 'p2', employee_id: 'u1', employee_name: 'CARLOS PÉREZ', distribution_date: '2026-12-27', meal_type: 'almuerzo', meals: 1, delivered_at: '2026-12-27T16:20:00Z' },
  { id: 'p3', employee_id: 'u2', employee_name: 'MARÍA GÓMEZ', distribution_date: '2026-12-27', meal_type: 'cena', meals: 1, delivered_at: '2026-12-27T22:00:00Z' },
];

// 1. Con permisos de montos (canCobro = true): incluye KPIs, comparativa, turnos + Otros, empresas, personas y montos
const htmlCon = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  entregasEmpresa,
  entregasPersona,
  ayerTotal: 60,
  puedeVerMontos: true,
  precios,
  conDescuentos: true,
});

assert(htmlCon.includes('>58<'), 'Debe mostrar total general 58 comidas (55 emp + 3 pers)');
assert(htmlCon.includes('-2 vs. ayer (-3%)'), 'Debe mostrar comparativa vs. ayer (-2 / -3%)');
assert(htmlCon.includes('APOYO GNB') && htmlCon.includes('GOLDEN TOUCH 1127 CA'), 'Debe listar todas las empresas');
assert(htmlCon.includes('CARLOS PÉREZ') && htmlCon.includes('MARÍA GÓMEZ'), 'Debe listar todas las personas');
assert(htmlCon.includes('Otros'), 'Si hay platos en Otros, debe abrir la columna Otros');
assert(htmlCon.includes('Valor estimado'), 'Con puedeVerMontos debe incluir Valor estimado');
assert(htmlCon.includes('TOTAL EMPRESAS (2)'), 'Debe totalizar las 2 empresas');
assert(htmlCon.includes('TOTAL PERSONAS (2)'), 'Debe totalizar las 2 personas');
// Monto esperado: APOYO GNB (12*6 + 12*5 + 1*3 = 135) + GOLDEN (30*4 = 120) + CARLOS (4+6=10) + MARIA (5) = $270,00
assert(htmlCon.includes('$270,00'), 'Debe calcular valor total exacto $270,00');

// 2. Sin permisos de montos (canCobro = false): NO muestra dinero
const htmlSin = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  entregasEmpresa,
  entregasPersona,
  ayerTotal: 58,
  puedeVerMontos: false,
  precios,
});
assert(!htmlSin.includes('$270,00') && !htmlSin.includes('Valor estimado'), 'Sin puedeVerMontos no debe mostrar montos en $');
assert(htmlSin.includes('Igual que ayer'), 'Si ayerTotal === hoyTotal debe mostrar Igual que ayer');

// 3. Sin entregas en el día: estado vacío limpio
const htmlVacio = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  entregasEmpresa: [],
  entregasPersona: [],
  puedeVerMontos: true,
  precios,
});
assert(htmlVacio.includes('Sin comidas registradas el 27/12/2026'), 'Sin entregas debe mostrar aviso limpio');

// 4. Modo RESUMIDO: incluye KPIs, turnos y empresas, pero omite la tabla individual de personas
const htmlRes = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  modo: 'resumido',
  entregasEmpresa,
  entregasPersona,
  ayerTotal: 60,
  puedeVerMontos: true,
  precios,
});
assert(htmlRes.includes('APOYO GNB') && htmlRes.includes('TOTAL EMPRESAS (2)'), 'Resumido debe incluir tabla de empresas');
assert(!htmlRes.includes('CARLOS PÉREZ') && !htmlRes.includes('MARÍA GÓMEZ'), 'Resumido NO debe listar personas una por una');
assert(htmlRes.includes('Entregas individuales por persona / carnet (resumen)'), 'Resumido debe mostrar bloque resumen de personas');

// 5. Nombre de archivo, título y subtítulo
assert(H.nombreArchivoInformeHoyComida('2026-12-27', 'resumido') === 'Informe Comidas Resumido 27-12-2026', 'Nombre de archivo resumido');
assert(H.nombreArchivoInformeHoyComida('2026-12-27', 'detallado') === 'Informe Comidas Detallado 27-12-2026', 'Nombre de archivo detallado');
assert(H.tituloInformeHoyComida('resumido').includes('Resumido'), 'Título resumido');
assert(H.tituloInformeHoyComida('detallado').includes('Detallado'), 'Título detallado');
assert(H.subtituloInformeHoyComida('2026-12-27', 'resumido').includes('27/12/2026'), 'Subtítulo debe incluir 27/12/2026');

// 6. Verificar que ComidaScreen.tsx conecta ambos botones en la pestaña Hoy
const screenSrc = fs.readFileSync(path.resolve('src/screens/ComidaScreen.tsx'), 'utf8');
assert(screenSrc.includes("generarPdfHoy('resumido')") && screenSrc.includes("generarPdfHoy('detallado')"), 'ComidaScreen debe conectar botones Resumido y Detallado');
assert(screenSrc.includes('PDF Resumido') && screenSrc.includes('PDF Detallado'), 'ComidaScreen debe mostrar textos PDF Resumido y PDF Detallado');

console.log(`test-comida-hoy-pdf: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
