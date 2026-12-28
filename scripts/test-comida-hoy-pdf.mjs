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

// 6. Rango de fechas multi-día (Resumido y Detallado)
const empsRango = [
  ...entregasEmpresa,
  { id: 'e5', company_id: 'c1', company_name: 'APOYO GNB', meal_date: '2026-12-28', meal_type: 'almuerzo', delivered: 10, delivered_at: '2026-12-28T16:10:00Z' },
];
const persRango = [
  ...entregasPersona,
  { id: 'p4', employee_id: 'u1', employee_name: 'CARLOS PÉREZ', distribution_date: '2026-12-28', meal_type: 'desayuno', meals: 1, delivered_at: '2026-12-28T11:25:00Z' },
];
const htmlRangoRes = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  hasta: '2026-12-28',
  modo: 'resumido',
  entregasEmpresa: empsRango,
  entregasPersona: persRango,
  puedeVerMontos: true,
  precios,
});
assert(htmlRangoRes.includes('Resumen día por día (2 día(s) con actividad)'), 'Rango debe incluir tabla Resumen día por día');
assert(htmlRangoRes.includes('TOTAL DEL RANGO'), 'Rango debe mostrar TOTAL DEL RANGO');
assert(htmlRangoRes.includes('>69<'), 'Rango debe sumar 69 comidas (58 del 27/12 + 11 del 28/12)');
assert(htmlRangoRes.includes('2 d'), 'Rango debe contar 2 d para APOYO GNB');
assert(!htmlRangoRes.includes('CARLOS PÉREZ'), 'Rango resumido no debe listar personas individualmente');

const htmlRangoDet = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  hasta: '2026-12-28',
  modo: 'detallado',
  entregasEmpresa: empsRango,
  entregasPersona: persRango,
  puedeVerMontos: true,
  precios,
});
assert(htmlRangoDet.includes('CARLOS PÉREZ') && htmlRangoDet.includes('Fechas / Detalle'), 'Rango detallado debe listar personas y Fechas / Detalle');
assert(H.tituloInformeHoyComida('resumido', true).includes('por rango'), 'Título de rango debe indicar por rango');
assert(H.subtituloInformeHoyComida('2026-12-27', 'detallado', '2026-12-28').includes('Del 27/12/2026 al 28/12/2026 (2 días)'), 'Subtítulo de rango');
assert(H.nombreArchivoInformeHoyComida('2026-12-27', 'resumido', '2026-12-28') === 'Informe Comidas Resumido 27-12-2026 a 28-12-2026', 'Nombre de archivo con rango');

const htmlRangoVacio = H.cuerpoInformeHoyComida({
  fecha: '2026-12-20',
  hasta: '2026-12-22',
  entregasEmpresa: [],
  entregasPersona: [],
  puedeVerMontos: true,
  precios,
});
assert(htmlRangoVacio.includes('Sin comidas registradas del 20/12/2026 al 22/12/2026'), 'Rango vacío debe indicar ambas fechas');

// 7. Separación de Carnets Grupales vs Personal individual (sin doble conteo)
const gruposQrMapa = [
  {
    id: 'g-op',
    nombre: 'OPERADORES',
    empleadoIds: new Set(['u1']),
    tagAdicional: '[qr_grupo:g-op]',
    notaPrefijo: 'Despachado por QR grupal: OPERADORES',
  },
  {
    id: 'g-taller',
    nombre: 'TALLER MECÁNICO',
    empleadoIds: new Set(['u9']),
    tagAdicional: '[qr_grupo:g-taller]',
    notaPrefijo: 'Despachado por QR grupal: TALLER MECÁNICO',
  },
];
const persConGrupos = [
  // u1 pertenece a OPERADORES por empleadoIds (2 comidas: desayuno 4 + almuerzo 6 = $10)
  { id: 'gp1', employee_id: 'u1', employee_name: 'CARLOS PÉREZ', distribution_date: '2026-12-27', meal_type: 'desayuno', meals: 1, delivered_at: '2026-12-27T11:30:00Z' },
  { id: 'gp2', employee_id: 'u1', employee_name: 'CARLOS PÉREZ', distribution_date: '2026-12-28', meal_type: 'almuerzo', meals: 1, delivered_at: '2026-12-28T16:20:00Z' },
  // u2 despachado por nota automática de QR grupal TALLER MECÁNICO (1 comida: cena 5 = $5)
  { id: 'gp3', employee_id: 'u2', employee_name: 'LUIS TORRES', distribution_date: '2026-12-27', meal_type: 'cena', meals: 1, note: 'Despachado por QR grupal: TALLER MECÁNICO' },
  // u3 NO pertenece a ningún grupo -> Personal individual (1 comida: almuerzo 6 = $6)
  { id: 'gp4', employee_id: 'u3', employee_name: 'MARÍA GÓMEZ', distribution_date: '2026-12-28', meal_type: 'almuerzo', meals: 1 },
];

const htmlGrpRes = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  hasta: '2026-12-28',
  modo: 'resumido',
  entregasEmpresa: empsRango,
  entregasPersona: persConGrupos,
  gruposQrMapa,
  puedeVerMontos: true,
  precios,
});
// Total = 65 emp + 3 grupales + 1 individual = 69 comidas (sin doble conteo)
assert(htmlGrpRes.includes('>69<'), 'Con carnets grupales el total general debe seguir siendo 69 (sin doble conteo)');
assert(htmlGrpRes.includes('👥 Carnets grupales'), 'Resumido debe incluir KPI / columna Carnets grupales');
assert(htmlGrpRes.includes('Entregas por carnet grupal (2)'), 'Resumido debe mostrar tabla Entregas por carnet grupal (2)');
assert(htmlGrpRes.includes('OPERADORES') && htmlGrpRes.includes('TALLER MECÁNICO'), 'Resumido debe listar ambos carnets grupales');
assert(htmlGrpRes.includes('TOTAL CARNETS GRUPALES (2)'), 'Resumido debe totalizar los 2 carnets grupales');
assert(htmlGrpRes.includes('Personal individual / otros carnets (resumen)'), 'Resumido debe mostrar bloque resumen solo para personal individual');
assert(!htmlGrpRes.includes('CARLOS PÉREZ') && !htmlGrpRes.includes('MARÍA GÓMEZ'), 'Resumido NO debe listar personas individuales ni integrantes por nombre');

const htmlGrpDet = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  hasta: '2026-12-28',
  modo: 'detallado',
  entregasEmpresa: empsRango,
  entregasPersona: persConGrupos,
  gruposQrMapa,
  puedeVerMontos: true,
  precios,
});
assert(htmlGrpDet.includes('Entregas por carnet grupal (2)'), 'Detallado debe incluir resumen por carnet grupal');
assert(htmlGrpDet.includes('Detalle de personal por carnet grupal'), 'Detallado debe incluir subtablas de personal por carnet grupal');
assert(htmlGrpDet.includes('SUBTOTAL OPERADORES (1)') && htmlGrpDet.includes('SUBTOTAL TALLER MECÁNICO (1)'), 'Detallado debe subtotalizar cada carnet grupal');
assert(htmlGrpDet.includes('Personal individual / otros carnets (1)'), 'Detallado debe separar personal individual (solo MARÍA GÓMEZ)');
assert(htmlGrpDet.includes('TOTAL PERSONAL INDIVIDUAL (1)'), 'Detallado debe totalizar solo el personal individual');
assert(htmlGrpDet.includes('CARLOS PÉREZ') && htmlGrpDet.includes('LUIS TORRES') && htmlGrpDet.includes('MARÍA GÓMEZ'), 'Detallado debe mostrar todas las personas en su bloque correspondiente');

// 7b. Respaldo por nota automática sin pasar gruposQrMapa
const htmlGrpNotaFallback = H.cuerpoInformeHoyComida({
  fecha: '2026-12-27',
  modo: 'resumido',
  entregasEmpresa: [],
  entregasPersona: [
    { id: 'fn1', employee_id: 'u2', employee_name: 'LUIS TORRES', distribution_date: '2026-12-27', meal_type: 'cena', meals: 1, note: 'Despachado por QR grupal: SEGURIDAD' },
  ],
  puedeVerMontos: true,
  precios,
});
assert(htmlGrpNotaFallback.includes('Entregas por carnet grupal (1)') && htmlGrpNotaFallback.includes('SEGURIDAD'), 'Debe detectar carnet grupal por nota automática aunque no llegue gruposQrMapa');

// 8. Verificar que ComidaScreen.tsx conecta selector Un día / Por rango, botones y mapa de carnets grupales
const screenSrc = fs.readFileSync(path.resolve('src/screens/ComidaScreen.tsx'), 'utf8');
assert(screenSrc.includes("generarPdfHoy('resumido')") && screenSrc.includes("generarPdfHoy('detallado')"), 'ComidaScreen debe conectar botones Resumido y Detallado');
assert(screenSrc.includes('PDF Resumido') && screenSrc.includes('PDF Detallado'), 'ComidaScreen debe mostrar textos PDF Resumido y PDF Detallado');
assert(screenSrc.includes('Por rango de fechas') && screenSrc.includes('modoFechaHoy'), 'ComidaScreen debe tener selector Un día / Por rango de fechas en Hoy');
assert(screenSrc.includes('gruposQrMapaPdf') && screenSrc.includes('cargarGruposQrMapaPdf'), 'ComidaScreen debe cargar y pasar gruposQrMapaPdf al informe PDF');

console.log(`test-comida-hoy-pdf: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
