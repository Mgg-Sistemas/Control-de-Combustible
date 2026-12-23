/*
 * Pruebas del filtro y selección de CARNETS GRUPALES (QR grupal) en el
 * Reporte Personalizado de Distribución de Comida (23-dic-2026).
 *
 *   node scripts/test-comida-reporte-grupos-qr.mjs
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

const rep = loadTs(path.join(ROOT, 'src/lib/comidaReporte.ts'));
const html = loadTs(path.join(ROOT, 'src/lib/comidaReporteHtml.ts'));
const opc = loadTs(path.join(ROOT, 'src/lib/comidaReporteOpciones.ts'));
const qr = loadTs(path.join(ROOT, 'src/lib/comidaQrGrupos.ts'));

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

// ── Datos de prueba (reflejan grupos reales de producción) ──────────────────
const gruposMapa = [
  {
    id: 'grp-choferes',
    nombre: 'CHOFERES DE CAMIONES/ GOLDEN TOUCH',
    empleadoIds: new Set(['emp-1', 'emp-2']),
    tagAdicional: qr.tagCupoAdicionalGrupoQr('grp-choferes'),
    notaPrefijo: qr.notaDespachoQrGrupal('CHOFERES DE CAMIONES/ GOLDEN TOUCH'),
  },
  {
    id: 'grp-balanza',
    nombre: 'BALANZA-CDT/GOLDEN TOUCH',
    empleadoIds: new Set(),
    tagAdicional: qr.tagCupoAdicionalGrupoQr('grp-balanza'),
    notaPrefijo: qr.notaDespachoQrGrupal('BALANZA-CDT/GOLDEN TOUCH'),
  },
  {
    id: 'grp-op-corto',
    nombre: 'OPERADORES',
    empleadoIds: new Set(['emp-9']),
    tagAdicional: qr.tagCupoAdicionalGrupoQr('grp-op-corto'),
    notaPrefijo: qr.notaDespachoQrGrupal('OPERADORES'),
  },
  {
    id: 'grp-op-largo',
    nombre: 'OPERADORES DE MAQUINARIA GT/LICCIONE',
    empleadoIds: new Set(['emp-3']),
    tagAdicional: qr.tagCupoAdicionalGrupoQr('grp-op-largo'),
    notaPrefijo: qr.notaDespachoQrGrupal('OPERADORES DE MAQUINARIA GT/LICCIONE'),
  },
];

const entregasPersona = [
  // Integrante de CHOFERES despachado por QR grupal
  {
    id: 'd1', employee_id: 'emp-1', employee_name: 'Carlos Pérez', cedula: '11111',
    meal_type: 'desayuno', distribution_date: '2026-12-23', meals: 1,
    note: 'Despachado por QR grupal: CHOFERES DE CAMIONES/ GOLDEN TOUCH',
  },
  // Integrante de CHOFERES que retiró con su carnet individual (también pertenece al grupo)
  {
    id: 'd2', employee_id: 'emp-2', employee_name: 'Luis Gómez', cedula: '22222',
    meal_type: 'almuerzo', distribution_date: '2026-12-23', meals: 1,
    note: '',
  },
  // Cupo adicional de BALANZA-CDT (sin employee_id, identificado por tag y nota)
  {
    id: 'd3', employee_id: null, employee_name: 'Cupo adicional — BALANZA-CDT/GOLDEN TOUCH', cedula: null,
    meal_type: 'desayuno', distribution_date: '2026-12-23', meals: 4,
    note: `Despachado por QR grupal: BALANZA-CDT/GOLDEN TOUCH · Cupo adicional autorizado ${qr.tagCupoAdicionalGrupoQr('grp-balanza')}`,
  },
  // Integrante histórico de OPERADORES DE MAQUINARIA GT/LICCIONE (ya no está en empleadoIds, solo por nota)
  {
    id: 'd4', employee_id: 'emp-ex', employee_name: 'Pedro Ruíz', cedula: '33333',
    meal_type: 'almuerzo', distribution_date: '2026-12-23', meals: 1,
    note: 'Despachado por QR grupal: OPERADORES DE MAQUINARIA GT/LICCIONE',
  },
  // Empleado fuera de todo carnet grupal
  {
    id: 'd5', employee_id: 'emp-externo', employee_name: 'Ana Soto', cedula: '44444',
    meal_type: 'desayuno', distribution_date: '2026-12-23', meals: 1,
    note: '',
  },
  // Contacto de cocina (nunca debe entrar por carnet grupal)
  {
    id: 'd6', employee_id: null, contacto_id: 'ctc-1', employee_name: 'Visitante Cocina', cedula: '55555',
    meal_type: 'desayuno', distribution_date: '2026-12-23', meals: 2,
    note: '',
  },
];

const precios = [
  { id: 'p1', categoria: 'desayuno', precio: 5, desde: '2026-01-01', hasta: null },
  { id: 'p2', categoria: 'almuerzo', precio: 7, desde: '2026-01-01', hasta: null },
];

// 1. Filtrar por UN carnet grupal específico (CHOFERES)
const fSoloChoferes = {
  desde: '2026-12-23', hasta: '2026-12-23',
  empresas: [], personas: [], comidas: [],
  conEmpresas: false, conPersonas: false, conGruposQr: true, gruposQr: ['grp-choferes'], conContactos: false,
};
const rChoferes = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fSoloChoferes, null, null, gruposMapa);
eq('Solo CHOFERES incluye únicamente a sus 2 integrantes (QR grupal + carnet individual)', rChoferes.personas.map((x) => x.id), ['d1', 'd2']);

// 2. Filtrar por cupo adicional (BALANZA-CDT con 0 integrantes, solo cupo adicional)
const fSoloBalanza = {
  ...fSoloChoferes,
  gruposQr: ['grp-balanza'],
};
const rBalanza = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fSoloBalanza, null, null, gruposMapa);
eq('Solo BALANZA-CDT incluye entrega de cupo adicional por tag', rBalanza.personas.map((x) => x.id), ['d3']);

// 3. Sin colisión de prefijo: OPERADORES NO debe jalar a OPERADORES DE MAQUINARIA GT/LICCIONE
const fSoloOpCorto = {
  ...fSoloChoferes,
  gruposQr: ['grp-op-corto'],
};
const rOpCorto = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fSoloOpCorto, null, null, gruposMapa);
eq('OPERADORES no jala entregas de OPERADORES DE MAQUINARIA GT/LICCIONE', rOpCorto.personas.map((x) => x.id), []);

const fSoloOpLargo = {
  ...fSoloChoferes,
  gruposQr: ['grp-op-largo'],
};
const rOpLargo = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fSoloOpLargo, null, null, gruposMapa);
eq('OPERADORES DE MAQUINARIA GT/LICCIONE sí jala despacho histórico por nota exacta', rOpLargo.personas.map((x) => x.id), ['d4']);

// 4. Selección múltiple (CHOFERES + BALANZA-CDT) sin duplicados
const fMulti = {
  ...fSoloChoferes,
  gruposQr: ['grp-choferes', 'grp-balanza'],
};
const rMulti = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fMulti, null, null, gruposMapa);
eq('Selección múltiple incluye unión de ambos grupos sin duplicar', rMulti.personas.map((x) => x.id), ['d1', 'd2', 'd3']);

// 5. Vacío = TODOS los carnets grupales (excluye empleado fuera de grupos y contactos)
const fTodosGrupos = {
  ...fSoloChoferes,
  gruposQr: [],
};
const rTodos = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fTodosGrupos, null, null, gruposMapa);
eq('gruposQr vacío trae todos los carnets grupales y excluye externo/contacto', rTodos.personas.map((x) => x.id), ['d1', 'd2', 'd3', 'd4']);

// 6. acotarFiltro descarta IDs de carnets grupales que ya no existen
const fAcotado = rep.acotarFiltro(
  { ...fSoloChoferes, gruposQr: ['grp-choferes', 'grp-borrado'] },
  { desde: '2026-12-01', hasta: '2026-12-23', empresas: [], personas: [], gruposQr: ['grp-choferes', 'grp-balanza'] },
);
eq('acotarFiltro descarta carnet grupal inexistente', fAcotado.gruposQr, ['grp-choferes']);

// 7. agruparPorGrupoQr calcula totales y montos por grupo y omite grupos sin entregas
const gQr = rep.agruparPorGrupoQr(rMulti.personas, gruposMapa, fMulti.gruposQr, precios);
eq('agruparPorGrupoQr devuelve 2 grupos ordenados alfabéticamente', gQr.map((g) => g.nombre), [
  'BALANZA-CDT/GOLDEN TOUCH',
  'CHOFERES DE CAMIONES/ GOLDEN TOUCH',
]);
eq('BALANZA-CDT total 4 comidas y $20', { total: gQr[0].total, monto: gQr[0].monto, dias: gQr[0].dias }, { total: 4, monto: 20, dias: 1 });
eq('CHOFERES total 2 comidas y $12', { total: gQr[1].total, monto: gQr[1].monto, dias: 1 }, { total: 2, monto: 12, dias: 1 });

// 8. alcanceEnPalabras y cuerpoReporteComida reflejan carnets grupales
const nombres = {
  gruposQr: new Map(gruposMapa.map((g) => [g.id, g.nombre])),
};
const alcance = rep.alcanceEnPalabras(fMulti, nombres);
ok('alcanceEnPalabras menciona «por carnet grupal»', alcance.some((l) => l.includes('por carnet grupal')));
ok('alcanceEnPalabras lista los carnets grupales elegidos', alcance.some((l) =>
  l.includes('Carnets grupales: solo CHOFERES DE CAMIONES/ GOLDEN TOUCH, BALANZA-CDT/GOLDEN TOUCH.'),
));

const gP = rep.agruparPersonas(rMulti.personas, precios);
const totales = rep.totalesDeGrupos([], gP);
const docHtml = html.cuerpoReporteComida({
  filtro: fMulti,
  opciones: opc.OPCIONES_COMIDA_COMPLETO,
  comidas: [
    { key: 'desayuno', label: 'Desayuno' },
    { key: 'almuerzo', label: 'Almuerzo' },
  ],
  gruposEmpresas: [],
  gruposPersonas: gP,
  gruposQr: gQr,
  lineas: rep.lineasDetalle(rMulti, precios),
  totales,
  nombres,
});
ok('HTML contiene encabezado de tabla «👥 Entregas por carnet grupal»', docHtml.includes('👥 Entregas por carnet grupal'));
ok('HTML contiene columna «Carnet grupal»', docHtml.includes('Carnet grupal'));
ok('HTML contiene KPI de Carnets grupales con valor 2', docHtml.includes('Carnets grupales') && docHtml.includes('<div class="kpi-val">2</div>'));
ok('HTML incluye ambos nombres de grupo en la tabla', docHtml.includes('BALANZA-CDT/GOLDEN TOUCH') && docHtml.includes('CHOFERES DE CAMIONES/ GOLDEN TOUCH'));

// 9. nombreArchivoComida incluye el nombre cuando es un solo carnet grupal
const nomArch = html.nombreArchivoComida(fSoloChoferes, ' sin montos', null, 'CHOFERES DE CAMIONES/ GOLDEN TOUCH');
eq('nombreArchivoComida sanitiza barra y agrega nombre del grupo', nomArch, 'Comidas CHOFERES DE CAMIONES GOLDEN TOUCH 23-12-2026 sin montos');

// 10. Compatibilidad hacia atrás: conGruposQr false mantiene comportamiento previo exacto
const fClasico = {
  desde: '2026-12-23', hasta: '2026-12-23',
  empresas: [], personas: [], comidas: [],
  conEmpresas: true, conPersonas: true, conContactos: true,
};
const rClasico = rep.filtrarComidas({ empresas: [], personas: entregasPersona }, fClasico, null, null, gruposMapa);
eq('Modo clásico sin conGruposQr mantiene todas las entregas de personas/contactos', rClasico.personas.length, 6);
const alcanceClasico = rep.alcanceEnPalabras(fClasico);
ok('alcanceEnPalabras clásico no agrega línea de carnets grupales', !alcanceClasico.some((l) => l.includes('Carnets grupales')));

console.log(`test-comida-reporte-grupos-qr: ${pass} ok · ${fail} fallando`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
