// Pruebas unitarias de control de Hielo (bolsas) y Agua (botellones) (08-dic-2026).
// Ejecutar: node scripts/test-comida-hielo-agua.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath, mocks = {}) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  const req = (spec) => {
    if (spec in mocks) return mocks[spec];
    const resolved = path.resolve(path.dirname(full), spec.endsWith('.ts') ? spec : spec + '.ts');
    return loadTs(resolved, mocks);
  };
  vm.runInNewContext(out, { module: mod, exports: mod.exports, require: req, console, Intl, Date, Map, Set, Number, Math, String, Array, Object, Boolean });
  return mod.exports;
}

const ha = loadTs('src/lib/comidaHieloAgua.ts');
const htmlLib = loadTs('src/lib/comidaReporteHtml.ts');
const opLib = loadTs('src/lib/comidaReporteOpciones.ts');
const repLib = loadTs('src/lib/comidaReporte.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Clasificación de ítems
check('Clasifica "BOLSA DE HIELO" como hielo', ha.clasificarItemHieloAgua('BOLSA DE HIELO') === 'hielo');
check('Clasifica "Hielo" como hielo', ha.clasificarItemHieloAgua('Hielo') === 'hielo');
check('Clasifica "AGUA" como agua', ha.clasificarItemHieloAgua('AGUA') === 'agua');
check('Clasifica "Botellón de agua" como agua', ha.clasificarItemHieloAgua('Botellón de agua') === 'agua');
check('Ignora otros platos como "VASOS" o "CUBIERTOS"', ha.clasificarItemHieloAgua('VASOS') === null && ha.clasificarItemHieloAgua('CUBIERTOS DESECHABLES') === null);

// 2. Conteo de despachado (empresa + persona, solo meal_type='otros')
const entregasEmpresa = [
  { meal_type: 'otros', item_label: 'BOLSA DE HIELO', delivered: 12, meal_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'AGUA', delivered: 5, meal_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'VASOS', delivered: 10, meal_date: '2026-12-08' },
  { meal_type: 'desayuno', item_label: 'AGUA', delivered: 99, meal_date: '2026-12-08' }, // no es 'otros'
];
const entregasPersona = [
  { meal_type: 'otros', item_label: 'HIELO', meals: 3, distribution_date: '2026-12-08' },
  { meal_type: 'otros', item_label: 'BOTELLÓN', meals: 2, distribution_date: '2026-12-08' },
];

const desp = ha.contarDespachadoHieloAgua(entregasEmpresa, entregasPersona);
check('Suma hielo empresa (12) + persona (3) = 15', desp.hielo.total === 15 && desp.hielo.empresa === 12 && desp.hielo.persona === 3, JSON.stringify(desp));
check('Suma agua empresa (5) + persona (2) = 7', desp.agua.total === 7 && desp.agua.empresa === 5 && desp.agua.persona === 2, JSON.stringify(desp));

// 3. Resumen llegadas vs. despachado y saldo (ignora anuladas y otras fechas si fecha está definida)
const entradas = [
  { id: '1', tipo: 'hielo', cantidad: 40, fecha: '2026-12-08' },
  { id: '2', tipo: 'hielo', cantidad: 10, fecha: '2026-12-08', anulada_at: '2026-12-08T12:00:00Z' },
  { id: '3', tipo: 'agua', cantidad: 5, fecha: '2026-12-08' },
  { id: '4', tipo: 'agua', cantidad: 20, fecha: '2026-12-07' }, // otro día
];

const resDia = ha.calcularResumenHieloAgua({ entradas, entregasEmpresa, entregasPersona, fecha: '2026-12-08' });
check('Hielo día: llegaron 40, despachado 15, saldo +25', resDia.hielo.llegaron === 40 && resDia.hielo.despachado === 15 && resDia.hielo.saldo === 25, JSON.stringify(resDia.hielo));
check('Agua día: llegaron 5, despachado 7, saldo -2', resDia.agua.llegaron === 5 && resDia.agua.despachado === 7 && resDia.agua.saldo === -2, JSON.stringify(resDia.agua));

const resRango = ha.calcularResumenHieloAgua({ entradas, entregasEmpresa, entregasPersona });
check('Rango suma entradas de todos los días activos (agua = 25, saldo = +18)', resRango.agua.llegaron === 25 && resRango.agua.saldo === 18, JSON.stringify(resRango.agua));

// 4. Validaciones
check('Validación rechaza cantidad <= 0', Boolean(ha.validarEntradaHieloAgua({ tipo: 'hielo', cantidad: '0', fecha: '2026-12-08' })));
check('Validación rechaza decimal', Boolean(ha.validarEntradaHieloAgua({ tipo: 'agua', cantidad: '2.5', fecha: '2026-12-08' })));
check('Validación rechaza tipo inválido', Boolean(ha.validarEntradaHieloAgua({ tipo: 'otro', cantidad: '5', fecha: '2026-12-08' })));
check('Validación acepta llegada válida', ha.validarEntradaHieloAgua({ tipo: 'hielo', cantidad: '25', fecha: '2026-12-08' }) === null);

// 5. Cuadro en PDF del reporte (conHielo / conAgua)
const baseDatosPdf = {
  filtro: { ...repLib.FILTRO_COMIDA_TODO, desde: '2026-12-08', hasta: '2026-12-08' },
  opciones: opLib.OPCIONES_COMIDA_COMO_ANTES,
  comidas: [{ key: 'almuerzo', label: 'Almuerzo' }],
  gruposEmpresas: [],
  gruposPersonas: [],
  lineas: [],
  totales: { porComida: {}, total: 0, empresas: 0, personas: 0, monto: 0, sinPrecio: 0 },
  resumenHieloAgua: resDia,
};

const pdfAmbos = htmlLib.cuerpoReporteComida({ ...baseDatosPdf, conHielo: true, conAgua: true });
check('PDF con ambos incluye cuadro Hielo y Agua con sus dos filas', pdfAmbos.includes('Control de Hielo') && pdfAmbos.includes('Bolsas de hielo') && pdfAmbos.includes('Botellones de agua'));

const pdfSoloHielo = htmlLib.cuerpoReporteComida({ ...baseDatosPdf, conHielo: true, conAgua: false });
check('PDF solo Hielo incluye Hielo y omite Agua', pdfSoloHielo.includes('Bolsas de hielo') && !pdfSoloHielo.includes('Botellones de agua'));

const pdfNinguno = htmlLib.cuerpoReporteComida({ ...baseDatosPdf, conHielo: false, conAgua: false });
check('PDF sin ninguno omite el cuadro de Hielo y Agua', !pdfNinguno.includes('Control de Hielo'));

// 6. Consumo individual por persona (carnet), agrupación, histórico diario, bitácora y PDF/Excel (26-dic-2026)
const consumosInd = [
  { id: 'c1', employee_id: 'emp-1', employee_name: 'Carlos Pérez', cedula: 'V-1111', company_name: 'GOLDEN TOUCH', tipo: 'agua', cantidad: 2, fecha: '2026-12-08', delivered_at: '2026-12-08T13:00:00Z', nota: 'Frente A', created_by_nombre: 'Cocina 1' },
  { id: 'c2', employee_id: 'emp-1', employee_name: 'Carlos Pérez', cedula: 'V-1111', company_name: 'GOLDEN TOUCH', tipo: 'hielo', cantidad: 1, fecha: '2026-12-08', delivered_at: '2026-12-08T14:00:00Z', nota: '', created_by_nombre: 'Cocina 1' },
  { id: 'c3', employee_id: 'emp-2', employee_name: 'Ana Gómez', cedula: 'V-2222', company_name: 'LA CANTERA', tipo: 'agua', cantidad: 3, fecha: '2026-12-07', delivered_at: '2026-12-07T15:00:00Z', nota: '', created_by_nombre: 'Cocina 2' },
  { id: 'c4', employee_id: 'emp-2', employee_name: 'Ana Gómez', cedula: 'V-2222', company_name: 'LA CANTERA', tipo: 'hielo', cantidad: 5, fecha: '2026-12-08', anulada_at: '2026-12-08T16:00:00Z', anulada_motivo: 'Error de dedo' },
];

const resConInd = ha.calcularResumenHieloAgua({
  entradas,
  entregasEmpresa,
  entregasPersona,
  consumosIndividuales: consumosInd,
  fecha: '2026-12-08',
});
check('Resumen día incluye carnet activo e ignora anulado (hielo carnet=1, total=16, saldo=+24)', resConInd.hielo.despachadoCarnet === 1 && resConInd.hielo.despachado === 16 && resConInd.hielo.saldo === 24, JSON.stringify(resConInd.hielo));
check('Resumen día incluye agua carnet=2 (total=9, saldo=-4)', resConInd.agua.despachadoCarnet === 2 && resConInd.agua.despachado === 9 && resConInd.agua.saldo === -4, JSON.stringify(resConInd.agua));

check('validarConsumoIndividualHieloAgua rechaza sin persona', Boolean(ha.validarConsumoIndividualHieloAgua({ employeeName: '', tipo: 'agua', cantidad: '1', fecha: '2026-12-08' })));
check('validarConsumoIndividualHieloAgua rechaza cantidad 0', Boolean(ha.validarConsumoIndividualHieloAgua({ employeeName: 'Carlos', tipo: 'agua', cantidad: '0', fecha: '2026-12-08' })));
check('validarConsumoIndividualHieloAgua acepta válido', ha.validarConsumoIndividualHieloAgua({ employeeName: 'Carlos', tipo: 'hielo', cantidad: '2', fecha: '2026-12-08' }) === null);

const porCarnet = ha.agruparConsumoPorCarnet({ consumos: consumosInd, entregasPersona: [], incluirContactos: false });
check('agruparConsumoPorCarnet agrupa 2 empleados activos', porCarnet.length === 2, JSON.stringify(porCarnet));
const carlos = porCarnet.find((g) => g.employeeId === 'emp-1');
check('Carlos suma 2 agua + 1 hielo = 3 total en 1 día', Boolean(carlos && carlos.agua === 2 && carlos.hielo === 1 && carlos.total === 3 && carlos.dias === 1));

const soloAguaCarnet = ha.agruparConsumoPorCarnet({ consumos: consumosInd, tipo: 'agua', busqueda: 'ana' });
check('agruparConsumoPorCarnet filtra por tipo y búsqueda insensible a tildes', soloAguaCarnet.length === 1 && soloAguaCarnet[0].employeeId === 'emp-2');

const hist = ha.construirHistoricoDiarioHieloAgua({ entradas, entregasEmpresa, entregasPersona, consumosIndividuales: consumosInd });
check('construirHistoricoDiarioHieloAgua devuelve 2 días ordenados desc', hist.length === 2 && hist[0].fecha === '2026-12-08' && hist[1].fecha === '2026-12-07', JSON.stringify(hist));

const movsCarnet = ha.construirMovimientosHieloAgua({ entradas, entregasEmpresa, entregasPersona, consumosIndividuales: consumosInd, origen: 'carnet', verAnuladas: false });
check('construirMovimientosHieloAgua filtra solo carnet activos (3 registros)', movsCarnet.length === 3, JSON.stringify(movsCarnet));
const movsConAnul = ha.construirMovimientosHieloAgua({ entradas, entregasEmpresa, entregasPersona, consumosIndividuales: consumosInd, origen: 'carnet', verAnuladas: true });
check('construirMovimientosHieloAgua con verAnuladas incluye el anulado (4 registros)', movsConAnul.length === 4);

console.log(`test-comida-hielo-agua: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
