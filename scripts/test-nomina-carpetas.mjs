// 📁 CARPETAS / GRUPOS DE PERÍODOS EN NÓMINA — Pago a Personal -> Por Período (08-dic-2026)
// Prueba la lógica pura (src/lib/nominaCarpetas.ts) y el cableado en PagoPersonalScreen,
// types, auditoría y manual.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const origLoad = require.extensions['.ts'];
require.extensions['.ts'] = function loadTsExt(mod, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  mod._compile(out, filename);
};

const C = require(path.join(ROOT, 'src/lib/nominaCarpetas.ts'));
if (origLoad) require.extensions['.ts'] = origLoad;

let ok = 0;
const fallas = [];
const check = (cond, msg, extra) => {
  if (cond) ok++;
  else fallas.push('  ✗ ' + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : ''));
};
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg, { esperado: b, obtenido: a });
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const folders = [
  {
    id: 'f-dic-1',
    name: '1era Semana de Diciembre',
    color: '#1E3A5F',
    sort_order: 0,
    archived: false,
    created_by: null,
    created_at: '2026-12-08T10:00:00Z',
    updated_at: '2026-12-08T10:00:00Z',
  },
  {
    id: 'f-nov-cierre',
    name: 'Cierre Noviembre',
    color: '#0F766E',
    sort_order: 0,
    archived: false,
    created_by: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
  },
  {
    id: 'f-vacia',
    name: '2da Semana de Diciembre',
    color: '#7C3AED',
    sort_order: 1,
    archived: false,
    created_by: null,
    created_at: '2026-12-07T10:00:00Z',
    updated_at: '2026-12-07T10:00:00Z',
  },
  {
    id: 'f-arch',
    name: 'Octubre Archivado',
    color: '#475569',
    sort_order: 0,
    archived: true,
    created_by: null,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:00:00Z',
  },
];

const periods = [
  {
    id: 'p-cdt-dic1',
    company_id: null,
    folder_id: 'f-dic-1',
    name: 'NOMINA DEL CDT 1ERA SEMANA DE DICIEMBRE',
    period_type: 'semana',
    date_from: '2026-11-30',
    date_to: '2026-12-06',
    mode: 'semana',
    only_validated: true,
    status: 'pagada',
    total_amount: 7428.63,
    exchange_rate: 936.3518,
    created_by: null,
    created_at: '2026-12-06T12:00:00Z',
  },
  {
    id: 'p-op-dic1',
    company_id: null,
    folder_id: 'f-dic-1',
    name: 'NOMINA DE OPERADORES DE MAQUINARIA 1ERA SEMANA DE DICIEMBRE',
    period_type: 'semana',
    date_from: '2026-11-27',
    date_to: '2026-12-03',
    mode: 'dia',
    only_validated: true,
    status: 'aprobada',
    total_amount: 16057.5,
    exchange_rate: 936.3518,
    created_by: null,
    created_at: '2026-12-05T12:00:00Z',
  },
  {
    id: 'p-seg-nov',
    company_id: null,
    folder_id: 'f-nov-cierre',
    name: 'NOMINA DE SEGURIDAD',
    period_type: 'semana',
    date_from: '2026-11-01',
    date_to: '2026-11-30',
    mode: 'semana',
    only_validated: false,
    status: 'pagada',
    total_amount: 3700,
    exchange_rate: 928.5454,
    created_by: null,
    created_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'p-suelto-1',
    company_id: null,
    folder_id: null,
    name: 'NOMINA PRUEBA BORRADOR',
    period_type: 'dia',
    date_from: '2026-12-08',
    date_to: '2026-12-08',
    mode: 'dia',
    only_validated: true,
    status: 'borrador',
    total_amount: 500,
    exchange_rate: null,
    created_by: null,
    created_at: '2026-12-08T08:00:00Z',
  },
  {
    id: 'p-huerfano-arch',
    company_id: null,
    folder_id: 'f-arch',
    name: 'NOMINA OCTUBRE RESCATADA',
    period_type: 'quincena',
    date_from: '2026-10-16',
    date_to: '2026-10-31',
    mode: 'semana',
    only_validated: true,
    status: 'pagada',
    total_amount: 1200,
    exchange_rate: 900,
    created_by: null,
    created_at: '2026-11-01T08:00:00Z',
  },
];

const resolverTasa = (p) => (p.exchange_rate && p.exchange_rate > 0 ? p.exchange_rate : 950);
const companyName = () => 'SOS LA GUAIRA';

// ── 1) Validación de nombres ──
check(C.validarNombreCarpeta('   ', folders) !== null, 'rechaza nombre vacío o solo espacios');
check(C.validarNombreCarpeta('1era   semana de diciembre', folders) !== null, 'rechaza duplicado ignorando mayúsculas/espacios');
check(C.validarNombreCarpeta('1era Semana de Diciembre', folders, 'f-dic-1') === null, 'permite conservar mismo nombre al editar esa carpeta');
check(C.validarNombreCarpeta('Octubre Archivado', folders) === null, 'permite reutilizar nombre de una carpeta archivada');
check(C.validarNombreCarpeta('A'.repeat(85), folders) !== null, 'rechaza nombres mayores a 80 caracteres');
eq(C.limpioNombreCarpeta('  Cierre   Noviembre  '), 'Cierre Noviembre', 'normaliza espacios internos y extremos');

// ── 2) Agrupación y totales bimonetarios por carpeta ──
const resTodos = C.agruparPeriodosPorCarpetas({
  periods,
  folders,
  query: '',
  filtroVista: 'todos',
  resolverTasa,
  companyName,
});

eq(resTodos.totalCarpetasActivas, 3, 'cuenta 3 carpetas activas (excluye archivada)');
eq(resTodos.carpetas.map((g) => g.folder.id), ['f-dic-1', 'f-nov-cierre', 'f-vacia'], 'ordena carpetas por sort_order asc y created_at desc');
eq(resTodos.totalPeriodosEnCarpetas, 3, '3 períodos en carpetas activas');
eq(resTodos.sueltos.map((p) => p.id), ['p-suelto-1', 'p-huerfano-arch'], 'período en carpeta archivada cae en sueltos sin perderse');

const gDic = resTodos.carpetas[0];
eq(gDic.totales.cantidad, 2, '1era Semana de Diciembre agrupa 2 períodos');
eq(gDic.totales.totalUsd, 23486.13, 'suma US$ exacta ($7428.63 + $16057.50)');
// 7428.63 * 936.3518 = 6955810.59, 16057.50 * 936.3518 = 15035469.51 => sum = 21991280.10
eq(gDic.totales.totalVes, 21991280.1, 'suma Bs exacta usando la tasa de cada período');
// Sueltos: p-suelto-1 ($500 * 950 BCV = 475000) + p-huerfano-arch ($1200 * 900 propia = 1080000) => 1555000
eq(resTodos.totalesSueltos.totalVes, 1555000, 'suma Bs combinando período con tasa propia y período con tasa del día');
eq(gDic.totales.pagadas, 1, 'cuenta 1 pagada en f-dic-1');
eq(gDic.totales.aprobadas, 1, 'cuenta 1 aprobada en f-dic-1');
eq(gDic.totales.dateFrom, '2026-11-27', 'fecha mínima de carpeta');
eq(gDic.totales.dateTo, '2026-12-06', 'fecha máxima de carpeta');

const gVacia = resTodos.carpetas[2];
eq(gVacia.totales.cantidad, 0, 'carpeta vacía sigue visible con 0 períodos cuando no hay búsqueda');
eq(gVacia.totales.totalUsd, 0, 'carpeta vacía suma $0');

// ── 3) Búsqueda y filtros de vista ──
const resBusqCarpeta = C.agruparPeriodosPorCarpetas({
  periods,
  folders,
  query: 'cierre noviembre',
  filtroVista: 'todos',
  resolverTasa,
  companyName,
});
eq(resBusqCarpeta.carpetas.map((g) => g.folder.id), ['f-nov-cierre'], 'buscar por nombre de carpeta muestra esa carpeta');
eq(resBusqCarpeta.carpetas[0].items.length, 1, 'muestra todos los períodos dentro de la carpeta buscada');
eq(resBusqCarpeta.sueltos.length, 0, 'oculta sueltos que no coinciden');

const resBusqPeriodo = C.agruparPeriodosPorCarpetas({
  periods,
  folders,
  query: 'CDT',
  filtroVista: 'todos',
  resolverTasa,
  companyName,
});
eq(resBusqPeriodo.carpetas.map((g) => g.folder.id), ['f-dic-1'], 'buscar CDT encuentra la carpeta que lo contiene');
eq(resBusqPeriodo.carpetas[0].items.map((p) => p.id), ['p-cdt-dic1'], 'solo lista el período coincidente dentro de la carpeta');
eq(resBusqPeriodo.carpetas[0].totalEnCarpeta, 2, 'conserva totalEnCarpeta = 2 para indicar filtro parcial');
eq(resBusqPeriodo.carpetas[0].totales.totalUsd, 7428.63, 'recalcula total mostrado de la carpeta filtrada');

const resSoloSueltos = C.agruparPeriodosPorCarpetas({
  periods,
  folders,
  query: '',
  filtroVista: 'sueltos',
  resolverTasa,
  companyName,
});
eq(resSoloSueltos.carpetas.length, 0, 'filtro sueltos no renderiza carpetas');
eq(resSoloSueltos.sueltos.length, 2, 'filtro sueltos muestra los 2 sueltos');

// ── 3b) Orden manual de nóminas (`sort_order`) ──
const car1 = { id: 'c-nov4', name: 'CARBOZULIA 4TA NOV', created_at: '2026-11-30T10:00:00Z', sort_order: null };
const car2 = { id: 'c-nov3', name: 'CARBOZULIA 3ERA NOV', created_at: '2026-11-23T10:00:00Z', sort_order: null };
const carOctTarde = { id: 'c-oct-viat', name: 'CARBOZULIA VIATICOS OCTUBRE', created_at: '2026-12-08T09:46:00Z', sort_order: null };
const ordenInicial = C.ordenarPeriodos([car2, car1, carOctTarde]);
eq(ordenInicial.map((x) => x.id), ['c-oct-viat', 'c-nov4', 'c-nov3'], 'sin orden manual, la recién creada sale arriba');

const cambios1 = C.reordenarListaPeriodos(ordenInicial, 'c-oct-viat', 'bajar');
eq(cambios1, [
  { id: 'c-nov4', sort_order: 10 },
  { id: 'c-oct-viat', sort_order: 20 },
  { id: 'c-nov3', sort_order: 30 },
], 'bajar viáticos de octubre asigna sort_order 10, 20, 30');

const conOrden1 = ordenInicial.map((p) => {
  const c = cambios1.find((x) => x.id === p.id);
  return c ? { ...p, sort_order: c.sort_order } : p;
});
const ordenTrasPaso1 = C.ordenarPeriodos(conOrden1);
eq(ordenTrasPaso1.map((x) => x.id), ['c-nov4', 'c-oct-viat', 'c-nov3'], 'viáticos pasa debajo de 4ta nov');

const cambios2 = C.reordenarListaPeriodos(ordenTrasPaso1, 'c-oct-viat', 'bajar');
eq(cambios2, [
  { id: 'c-nov3', sort_order: 20 },
  { id: 'c-oct-viat', sort_order: 30 },
], 'segundo bajar actualiza solo los 2 renglones intercambiados');

eq(C.reordenarListaPeriodos(ordenTrasPaso1, 'c-nov4', 'subir'), [], 'subir el primero no hace cambios');
eq(C.reordenarListaPeriodos(ordenTrasPaso1, 'c-nov3', 'bajar'), [], 'bajar el último no hace cambios');

const conOrdenFinal = ordenTrasPaso1.map((p) => {
  const c = cambios2.find((x) => x.id === p.id);
  return c ? { ...p, sort_order: c.sort_order } : p;
});
eq(C.ordenarPeriodos(conOrdenFinal).map((x) => x.id), ['c-nov4', 'c-nov3', 'c-oct-viat'], 'viáticos de octubre queda ubicado en octubre al final');

// ── 4) Verificación estática en pantalla, tipos, auditoría y manual ──
const pantalla = leer('src/screens/PagoPersonalScreen.tsx');
const typesTs = leer('src/types/database.ts');
const auditMod = leer('src/lib/auditModulos.ts');
const auditScr = leer('src/screens/AuditScreen.tsx');
const manual = leer('src/screens/ManualScreen.tsx');

check(typesTs.includes('export interface StaffPayFolder') && typesTs.includes('folder_id?: string | null;') && typesTs.includes('sort_order?: number | null;'), 'database.ts define StaffPayFolder, folder_id y sort_order en StaffPayPeriod');
check(auditMod.includes("staff_pay_folders: 'nomina'"), 'auditModulos.ts registra staff_pay_folders en nomina');
check(auditScr.includes("staff_pay_folders: 'Carpeta de nómina'"), 'AuditScreen.tsx muestra etiqueta legible para carpetas de nómina');
check(manual.includes('08/12/2026') && manual.includes('SUMA PARCIAL'), 'ManualScreen.tsx documenta las carpetas, suma parcial y orden manual con fecha 08/12/2026');
check(
  pantalla.includes('Sumar seleccionados') &&
    pantalla.includes('Suma seleccionada') &&
    pantalla.includes('Limpiar selección') &&
    pantalla.includes('resumenSumaSeleccionada'),
  'PagoPersonalScreen integra modo Sumar seleccionados con totalización en US$ y Bs.',
);
check(
  pantalla.includes('moverOrdenPeriodo') &&
    pantalla.includes('reordenarListaPeriodos') &&
    pantalla.includes('▲ Subir') &&
    pantalla.includes('▼ Bajar') &&
    pantalla.includes('↕️ Ordenar'),
  'PagoPersonalScreen integra modo Ordenar manual con ▲ Subir / ▼ Bajar',
);

check(
  pantalla.includes("useTable<StaffPayFolder>('staff_pay_folders'") &&
    pantalla.includes('agruparPeriodosPorCarpetas') &&
    pantalla.includes('Nueva carpeta') &&
    pantalla.includes('Agrupar períodos') &&
    pantalla.includes('Incluir períodos'),
  'PagoPersonalScreen integra creación de carpetas, vista colapsable y asignación múltiple',
);
check(
  pantalla.includes("from('staff_pay_folders')") &&
    pantalla.includes("archived: true") &&
    !pantalla.includes("from('staff_pay_folders').delete("),
  'PagoPersonalScreen archiva carpetas suavemente (archived=true) sin DELETE físico',
);
check(
  pantalla.includes('Períodos sueltos sin carpeta') &&
    pantalla.includes('Carpeta / Grupo (opcional)') &&
    pantalla.includes('Cambiar carpeta'),
  'PagoPersonalScreen mantiene visibles los períodos sueltos y permite asignar carpeta al crear o desde el detalle',
);
check(!pantalla.includes('<ScrollView horizontal'), 'PagoPersonalScreen no usa ScrollView horizontal rígido');

console.log(`test-nomina-carpetas: ${ok} checks ok${fallas.length ? `, ${fallas.length} fallas` : ''}`);
if (fallas.length) {
  console.error(fallas.join('\n'));
  process.exit(1);
}
