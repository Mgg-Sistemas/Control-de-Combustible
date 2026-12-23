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

console.log(`test-comida-mejoras-ui-reportes: ${pass} pasaron, ${fail} fallaron`);
if (fail > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
