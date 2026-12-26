/*
 * Pruebas de mejoras visuales, plantillas 1 clic, PDF ejecutivo (tarjetas KPI,
 * título personalizado, gráfico diario) y exportación Excel de Distribución de Comida (23-dic-2026).
 *
 *   node scripts/test-comida-mejoras-ui-reportes.mjs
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
const XLSX = require('xlsx-js-style');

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
  m.require = (id) => (id.startsWith('.') ? loadTs(path.join(path.dirname(abs), id) + '.ts') : orig(id));
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
};
const ok = (name, cond) => eq(name, !!cond, true);

const VISTA = loadTs('src/lib/comidaVista.ts');
const OPC = loadTs('src/lib/comidaReporteOpciones.ts');
const REP = loadTs('src/lib/comidaReporte.ts');
const HTML = loadTs('src/lib/comidaReporteHtml.ts');
const EXCEL = loadTs('src/lib/comidaReporteExcel.ts');

// ── 1) Comparativa vs ayer (Opción C) ────────────────────────────────────────
{
  const sube = VISTA.compararDiaComida(120, 100);
  eq('compararDiaComida sube delta', sube.delta, 20);
  eq('compararDiaComida sube pct', sube.pct, 20);
  eq('compararDiaComida sube dir', sube.direccion, 'sube');
  ok('compararDiaComida sube texto', sube.texto.includes('+20') && sube.texto.includes('+20%'));

  const baja = VISTA.compararDiaComida(80, 100);
  eq('compararDiaComida baja delta', baja.delta, -20);
  eq('compararDiaComida baja dir', baja.direccion, 'baja');

  const igual = VISTA.compararDiaComida(50, 50);
  eq('compararDiaComida igual dir', igual.direccion, 'igual');

  eq('compararDiaComida sin ayer devuelve null', VISTA.compararDiaComida(50, null), null);
  eq('compararDiaComida ambos cero devuelve null', VISTA.compararDiaComida(0, 0), null);
}

// ── 2) Proporciones por turno (Opción C) ─────────────────────────────────────
{
  const turnos = [
    { key: 'desayuno', label: 'Desayuno', color: '#f59e0b', icon: '☀️' },
    { key: 'almuerzo', label: 'Almuerzo', color: '#16a34a', icon: '🍽️' },
    { key: 'lunch', label: 'Lunch', color: '#2563eb', icon: '🥪' },
    { key: 'cena', label: 'Cena', color: '#7c3aed', icon: '🌙' },
  ];
  const res = VISTA.proporcionesTurnosComida({ desayuno: 25, almuerzo: 50, lunch: 0, cena: 25 }, turnos);
  eq('proporcion desayuno 25%', res[0].pct, 25);
  eq('proporcion almuerzo 50%', res[1].pct, 50);
  eq('proporcion lunch 0%', res[2].pct, 0);
  eq('proporcion cena 25%', res[3].pct, 25);

  const vacio = VISTA.proporcionesTurnosComida({}, turnos);
  ok('sin entregas todas las proporciones en 0%', vacio.every((x) => x.pct === 0));
}

// ── 3) Plantillas 1 clic (Opción D) ──────────────────────────────────────────
{
  eq('hay 4 plantillas rápidas', VISTA.PLANTILLAS_REPORTE_COMIDA.length, 4);

  const empCon = VISTA.aplicarPlantillaReporteComida('empresas', true);
  ok('plantilla empresas activa solo empresas', empCon.conEmpresas && !empCon.conPersonas && !empCon.conGruposQr && !empCon.conContactos);
  ok('plantilla empresas con permiso muestra montos', !empCon.opciones.sinMontos && empCon.conMontoPorComida);

  const empSin = VISTA.aplicarPlantillaReporteComida('empresas', false);
  ok('plantilla empresas sin permiso fuerza sinMontos', empSin.opciones.sinMontos && !empSin.conMontoPorComida);

  const grp = VISTA.aplicarPlantillaReporteComida('grupos_qr', true);
  ok('plantilla grupos_qr activa solo carnets grupales', grp.conGruposQr && !grp.conEmpresas && !grp.conPersonas);

  const carnet = VISTA.aplicarPlantillaReporteComida('carnet', true);
  ok('plantilla carnet activa personas con cedula y encargado', carnet.conPersonas && !carnet.opciones.sinCedula && !carnet.opciones.sinEncargado);

  const aud = VISTA.aplicarPlantillaReporteComida('auditoria', true);
  ok('plantilla auditoria incluye todo y detalle', aud.conEmpresas && aud.conPersonas && aud.conGruposQr && aud.conContactos && !aud.opciones.sinDetalle && aud.conHielo && aud.conAgua);
}

// ── 4) Serie diaria, PDF ejecutivo (Opción E) y Excel (Opción G) ─────────────
{
  const precios = [
    { id: 'p1', categoria: 'desayuno', precio: 3, desde: '2026-01-01', hasta: null, anulada_at: null, alcance_tipo: 'general', alcance_id: null },
    { id: 'p2', categoria: 'almuerzo', precio: 5, desde: '2026-01-01', hasta: null, anulada_at: null, alcance_tipo: 'general', alcance_id: null },
  ];
  const empresas = [
    { id: 'e1', company_id: 'c1', company_name: 'EMPRESA A', meal_type: 'desayuno', meal_date: '2026-12-20', delivered: 10, unit_cost: 0, delivered_at: '2026-12-20T12:00:00Z', created_by_name: 'Cocina', note: '' },
    { id: 'e2', company_id: 'c1', company_name: 'EMPRESA A', meal_type: 'almuerzo', meal_date: '2026-12-21', delivered: 20, unit_cost: 0, delivered_at: '2026-12-21T16:00:00Z', created_by_name: 'Cocina', note: '' },
  ];
  const personas = [
    { id: 'd1', employee_id: 'u1', employee_name: 'Juan Perez', cedula: 'V-111', meal_type: 'almuerzo', distribution_date: '2026-12-21', meals: 2, delivered_at: '2026-12-21T16:10:00Z', created_by_name: 'Cocina', note: '' },
  ];

  const serie = VISTA.resumenDiarioComida({ empresas, personas, precios });
  eq('serie diaria orden cronológico 2 días', serie.map((x) => x.fecha), ['2026-12-20', '2026-12-21']);
  eq('día 1 total 10', serie[0].total, 10);
  eq('día 1 monto $30', serie[0].monto, 30);
  eq('día 2 total 22', serie[1].total, 22);
  eq('día 2 monto $110', serie[1].monto, 110);

  const filtro = {
    desde: '2026-12-20',
    hasta: '2026-12-21',
    empresas: [],
    personas: [],
    gruposQr: [],
    comidas: [],
    encargados: [],
    conEmpresas: true,
    conPersonas: true,
    conGruposQr: false,
    conContactos: false,
  };
  const cat = [
    { key: 'desayuno', label: 'Desayuno' },
    { key: 'almuerzo', label: 'Almuerzo' },
  ];
  const gE = REP.agruparEmpresas(empresas, precios);
  const gP = REP.agruparPersonas(personas, precios);
  const tot = REP.totalesDeGrupos(gE, gP);
  const lineas = REP.lineasDetalle({ empresas, personas }, precios);

  const datosBase = {
    filtro,
    opciones: OPC.OPCIONES_COMIDA_COMPLETO,
    comidas: cat,
    gruposEmpresas: gE,
    gruposPersonas: gP,
    cedulas: REP.cedulasPorClave(personas),
    lineas,
    totales: tot,
    porDia: serie,
    conGraficoDiario: true,
    tituloPersonalizado: 'CIERRE SEMANAL COCINA CORTE 14',
  };

  eq('título personalizado manda sobre default', HTML.tituloReporteComida(null, datosBase.tituloPersonalizado), 'CIERRE SEMANAL COCINA CORTE 14');
  eq('título vacío mantiene default', HTML.tituloReporteComida(null, '   '), '🍽️ Control de entregas de comida');

  const htmlCon = HTML.cuerpoReporteComida(datosBase);
  ok('PDF ejecutivo pinta tarjetas kpi-card', htmlCon.includes('kpi-card'));
  ok('PDF ejecutivo pinta gráfico diario SVG', htmlCon.includes('<svg') && htmlCon.includes('Entregas por día'));
  ok('PDF con montos muestra valor total $140.00', htmlCon.includes('$140.00'));

  const htmlSin = HTML.cuerpoReporteComida({
    ...datosBase,
    opciones: { ...OPC.OPCIONES_COMIDA_COMPLETO, sinMontos: true },
  });
  ok('PDF sinMontos NO incluye símbolo $ en ninguna parte', !htmlSin.includes('$'));

  // Excel multi-hoja
  const wb = EXCEL.construirLibroReporteComidaExcel(datosBase);
  eq('Excel crea hojas Resumen, Empresas, Personas, Detalle', wb.SheetNames, ['Resumen', 'Empresas', 'Personas', 'Detalle']);
  const bytes = EXCEL.generarBytesReporteComidaExcel(datosBase);
  ok('Excel genera archivo ZIP/XLSX válido (cabecera PK)', bytes.length > 500 && bytes[0] === 0x50 && bytes[1] === 0x4b);

  const wbReleido = XLSX.read(bytes, { type: 'array' });
  const resumenRows = XLSX.utils.sheet_to_json(wbReleido.Sheets['Resumen'], { header: 1 });
  eq('Excel hoja Resumen tiene título personalizado', resumenRows[0][0], 'CIERRE SEMANAL COCINA CORTE 14');
  ok('Excel hoja Resumen incluye total 32 comidas', resumenRows.some((r) => r[0] === 'Comidas entregadas' && r[1] === 32));

  const wbSinMontos = EXCEL.construirLibroReporteComidaExcel({
    ...datosBase,
    opciones: { ...OPC.OPCIONES_COMIDA_COMPLETO, sinMontos: true, sinDetalle: true },
  });
  eq('Excel sinDetalle omite hoja Detalle', wbSinMontos.SheetNames, ['Resumen', 'Empresas', 'Personas']);
  const resSinMontos = XLSX.utils.sheet_to_json(wbSinMontos.Sheets['Resumen'], { header: 1 });
  ok('Excel sinMontos omite fila Valor total ($)', !resSinMontos.some((r) => String(r[0] ?? '').includes('Valor total')));
}

// ── 5) Desglose interactivo de botones del resumen + Hielo/Agua anclado 1 vez ─
{
  const precios = [
    { id: 'p1', categoria: 'desayuno', precio: 4, desde: '2026-01-01', hasta: null, anulada_at: null, alcance_tipo: 'general', alcance_id: null },
    { id: 'p2', categoria: 'almuerzo', precio: 6, desde: '2026-01-01', hasta: null, anulada_at: null, alcance_tipo: 'general', alcance_id: null },
  ];
  const empresas = [
    { id: 'e1', company_id: 'c1', company_name: 'EMPRESA ALPHA', meal_type: 'desayuno', meal_date: '2026-12-23', delivered: 15, unit_cost: 0 },
    { id: 'e2', company_id: 'c2', company_name: 'EMPRESA BETA', meal_type: 'desayuno', meal_date: '2026-12-23', delivered: 5, unit_cost: 0 },
    { id: 'e3', company_id: 'c1', company_name: 'EMPRESA ALPHA', meal_type: 'almuerzo', meal_date: '2026-12-23', delivered: 10, unit_cost: 0 },
  ];
  const personas = [
    { id: 'd1', employee_id: 'u1', employee_name: 'Carlos Ruiz', meal_type: 'desayuno', distribution_date: '2026-12-23', meals: 3 },
    { id: 'd2', employee_id: 'u2', employee_name: 'Ana Silva', meal_type: 'almuerzo', distribution_date: '2026-12-23', meals: 2 },
  ];

  const desDesayuno = VISTA.calcularDesgloseHeroComida({ clave: 'desayuno', empresas, personas, precios });
  eq('desglose turno desayuno total = 23', desDesayuno.totalComidas, 23);
  eq('desglose turno desayuno emp=20 pers=3', [desDesayuno.porEmpresa, desDesayuno.porPersona], [20, 3]);
  eq('desglose turno desayuno top #1 = EMPRESA ALPHA (15)', desDesayuno.top[0], { nombre: 'EMPRESA ALPHA', cantidad: 15 });
  eq('desglose turno desayuno totalUsd = $92', desDesayuno.totalUsd, 92);

  const desEmp = VISTA.calcularDesgloseHeroComida({ clave: 'empresas', empresas, personas, precios });
  eq('desglose empresas solo cuenta empresas (30)', desEmp.totalComidas, 30);
  eq('desglose empresas únicas = 2', desEmp.empresasUnicas, 2);
  eq('desglose empresas porPersona = 0', desEmp.porPersona, 0);

  const desPers = VISTA.calcularDesgloseHeroComida({ clave: 'personas', empresas, personas, precios });
  eq('desglose personas solo cuenta carnet (5)', desPers.totalComidas, 5);
  eq('desglose personas top #1 = Carlos Ruiz', desPers.top[0], { nombre: 'Carlos Ruiz', cantidad: 3 });

  const desValor = VISTA.calcularDesgloseHeroComida({ clave: 'valor', empresas, personas, precios });
  eq('desglose valor totalUsd = $164', desValor.totalUsd, 164);
  eq('desglose valor empresas=$140 personas=$24', [desValor.usdEmpresas, desValor.usdPersonas], [140, 24]);
  eq('desglose valor porTipo tiene desayuno y almuerzo', desValor.porTipo.map((x) => x.key), ['desayuno', 'almuerzo']);

  const scrComida = fs.readFileSync(path.join(ROOT, 'src/screens/ComidaScreen.tsx'), 'utf8');
  const vecesHieloAgua = (scrComida.match(/<ComidaHieloAguaCard\b/g) || []).length;
  eq('ComidaHieloAguaCard no se repite embebida en ComidaScreen (ahora vive en su pestaña dedicada)', vecesHieloAgua, 0);
  ok('ComidaScreen renderiza ComidaHieloAguaPanel en la pestaña hielo_agua', scrComida.includes("tab === 'hielo_agua'") && scrComida.includes('<ComidaHieloAguaPanel'));
  ok('ComidaScreen conserva finales de línea LF (sin CRLF)', !scrComida.includes('\r\n'));

  const HA_EXP = loadTs('src/lib/comidaHieloAguaExport.ts');
  const HA = loadTs('src/lib/comidaHieloAgua.ts');
  const dExport = {
    desde: '2026-12-20',
    hasta: '2026-12-26',
    resumen: HA.calcularResumenHieloAgua({ entradas: [], entregasEmpresa: [], entregasPersona: [], consumosIndividuales: [] }),
    porCarnet: [],
    historicoDiario: [],
    movimientos: [],
  };
  const pdfHa = HA_EXP.cuerpoPdfHieloAgua(dExport);
  ok('PDF independiente Hielo/Agua pinta tarjetas KPI', pdfHa.includes('Hielo despachado') && pdfHa.includes('Agua despachada'));
  const wbHa = HA_EXP.construirLibroHieloAguaExcel(dExport);
  eq('Excel Hielo/Agua crea 4 hojas', wbHa.SheetNames, ['Resumen', 'Por Carnet', 'Histórico Diario', 'Movimientos']);
  const bytesHa = HA_EXP.generarBytesHieloAguaExcel(dExport);
  ok('Excel Hielo/Agua genera ZIP válido (PK)', bytesHa.length > 500 && bytesHa[0] === 0x50 && bytesHa[1] === 0x4b);
}

console.log(`test-comida-mejoras-ui-reportes: ${pass} pasaron, ${fail} fallaron`);
if (fail > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
