// Prueba unitaria: Modalidad «Quincena fija» reversible en Control de Pago a Personal
// Verifica cálculo fijo (sin importar 15 o 16 días), sugerencia desde ficha/mensual/semanal,
// reversibilidad sin pérdida de jornadas, coexistencia con horas extras/bonos/deducciones/[TOTAL_EXACTO],
// y renderizado correcto en Reporte PDF, Consolidado Golden/Liccione y Recibos en lote.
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

const H = cargarTs('src/lib/horasExtrasNomina.ts');
const R = cargarTs('src/lib/pagoPersonalReportePdf.ts');
const D = cargarTs('src/lib/nominaDistribucionEmpresas.ts');
const L = cargarTs('src/lib/nominaRecibosLote.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

// 1. Sugerencia automática de precio quincena (ejemplo real de Antoni Vargas: $150/sem = $300/quinc; $600/mes = $300/quinc)
assert(H.sugerirPrecioQuincenaNomina({ precioQuincenaFicha: 320, precioMesFicha: 600, precioSemana: 150 }) === 320, 'Prioriza precio_quincena de ficha');
assert(H.sugerirPrecioQuincenaNomina({ precioQuincenaFicha: 0, precioMesFicha: 600, precioSemana: 150 }) === 300, '$600 mensual → $300 quincenal');
assert(H.sugerirPrecioQuincenaNomina({ precioQuincenaFicha: 0, precioMesFicha: 0, precioSemana: 150, precioDia: 21.4285 }) === 300, '$150 semanal → $300 quincenal');
assert(H.sugerirPrecioQuincenaNomina({ precioDia: 20 }) === 300, 'Respaldo 15 × precio_dia si no tiene semana ni mes');

// 2. Caso exacto de la captura: Antoni Vargas con 16 jornadas × $21.4285 ($342.86) vs Quincena fija ($300.00)
const antoniPorDia = {
  id: 'it1', employee_id: 'e1', person_name: 'ANTONI VARGAS', cargo: 'ANALISTA DE SISTEMAS',
  source: 'manual', overridden: true,
  precio_hora: 0, precio_dia: 21.4285, precio_noche: 0, precio_semana: 150,
  dias: 16, dias_noche: 0, horas: 0, semanas: 0,
  bonos: [], deducciones: [], nota: 'Nota del analista',
};

assert(H.devengadoBaseOf(antoniPorDia, 'dia') === 342.86, `Por día (16d) debe ser 342.86, llegó ${H.devengadoBaseOf(antoniPorDia, 'dia')}`);

const notaQf = H.inyectarQuincenaFijaEnNota(antoniPorDia.nota, 300, 1);
const antoniQf = { ...antoniPorDia, nota: notaQf };
const qfParsed = H.extraerQuincenaFijaNomina(antoniQf.nota);
assert(qfParsed && qfParsed.precioQuincena === 300 && qfParsed.quincenas === 1, 'Extrae [QUINCENA_FIJA: 300.00|1] correctamente');
assert(H.devengadoBaseOf(antoniQf, 'dia') === 300, `Quincena fija (con 16 días guardados!) debe ser 300, llegó ${H.devengadoBaseOf(antoniQf, 'dia')}`);
assert(H.totalRenglonOf(antoniQf, 'dia', 'borrador') === 300, 'Total renglón en quincena fija = 300');
assert(H.notaVisibleNomina(antoniQf.nota) === 'Nota del analista', 'Nota visible oculta etiqueta técnica y conserva texto libre');
assert(H.desgloseBaseTexto(antoniQf, 'dia').includes('1 quinc.'), 'Desglose muestra "1 quinc."');

// 3. Reversibilidad 100%: quitar [QUINCENA_FIJA] devuelve EXACTAMENTE $342.86 (16d intactos!)
const antoniRevertido = { ...antoniQf, nota: H.quitarQuincenaFijaDeNota(antoniQf.nota) };
assert(H.extraerQuincenaFijaNomina(antoniRevertido.nota) === null, 'Etiqueta eliminada al revertir');
assert(H.devengadoBaseOf(antoniRevertido, 'dia') === 342.86, 'Al revertir vuelve exacto a $342.86');
assert(antoniRevertido.dias === 16 && antoniRevertido.precio_dia === 21.4285, 'Jornadas y precio día intactos');

// 4. Media quincena (0.5) + horas extras + bonos - deducciones
const antoniMedia = {
  ...antoniPorDia,
  precio_hora: 10,
  horas: 2,
  bonos: [{ label: 'Bono', amount: 25 }],
  deducciones: [{ label: 'Adelanto', amount: 15 }],
  nota: H.armarNotaNomina({
    textoLibre: 'Media quincena',
    quincenaFija: { precioQuincena: 300, quincenas: 0.5 },
  }),
};
// Base = 150 + H.Ext (2*10=20) = 170 devengado + 25 bono - 15 ded = 180 total
assert(H.devengadoBaseOf(antoniMedia, 'dia') === 150, 'Media quincena base = 150');
assert(H.devengadoTotalOf(antoniMedia, 'dia', 'borrador') === 170, 'Devengado con horas extras = 170');
assert(H.totalRenglonOf(antoniMedia, 'dia', 'borrador') === 180, 'Total con bonos y deducciones = 180');

// 5. Coexistencia con [TOTAL_EXACTO]
const notaDoble = H.armarNotaNomina({
  textoLibre: 'Ajuste especial',
  quincenaFija: { precioQuincena: 300, quincenas: 1 },
  totalExacto: 310,
});
assert(H.extraerQuincenaFijaNomina(notaDoble)?.precioQuincena === 300, 'Conserva QUINCENA_FIJA junto a TOTAL_EXACTO');
assert(H.extraerTotalExactoNomina(notaDoble) === 310, 'Conserva TOTAL_EXACTO junto a QUINCENA_FIJA');
assert(H.notaVisibleNomina(notaDoble) === 'Ajuste especial', 'notaVisibleNomina limpia ambas etiquetas');
assert(H.totalRenglonOf({ ...antoniQf, nota: notaDoble }, 'dia', 'borrador') === 310, 'TOTAL_EXACTO sigue teniendo prioridad si se fija explícitamente');

// 6. Reporte PDF + Combinado Golden/Liccione + Recibo Lote muestran «Quinc. fija» / «Quincena fija»
const periodo = {
  id: 'p1', name: 'NOMINA GENERAL 2DA QUINCENA', period_type: 'quincena',
  date_from: '2026-12-16', date_to: '2026-12-31', mode: 'dia', status: 'borrador',
};
const itemPdf = { ...antoniQf, devengado: 300, total: 300 };

const docRep = R.construirReportePagoPersonalPdf({
  periodo, empresaPeriodo: 'SOS LA GUAIRA', items: [itemPdf], tasaPeriodo: 950,
  cargoOf: (c) => String(c || 'SIN CARGO').toUpperCase(), paidOf: () => 0, saldoOf: (i) => i.total,
});
assert(docRep.body.includes('Quinc. fija') && docRep.body.includes('1 quinc.'), 'Reporte PDF imprime Quinc. fija y 1 quinc.');

const docGt = D.construirPdfCombinadoGtLic({
  periodos: [periodo],
  entries: [{ item: itemPdf, periodName: periodo.name, mode: 'dia', status: 'borrador', tasa: 950 }],
  cargoOf: (c) => String(c || 'SIN CARGO').toUpperCase(),
  tasaReferencia: 950,
  opciones: { empresasIncluidas: new Set(['golden', 'compartidos', 'liccione']), incluirDetallePersonal: true, mostrarPrecioYCant: true },
});
assert(docGt.body.includes('Quinc. fija') && docGt.body.includes('1 quinc.'), 'PDF combinado Golden/Liccione imprime Quinc. fija');

const htmlRec = L.armarRecibosLotePagoPersonal({
  empresaNombre: 'SOS LA GUAIRA', periodoNombre: periodo.name, periodoTipoLabel: 'Quincena',
  modoPago: 'dia', modoLabel: 'Por día', unidadModo: 'd', fechaDesde: periodo.date_from, fechaHasta: periodo.date_to,
  tasaPeriodo: 950,
  items: [{
    id: 'it1', person_name: 'ANTONI VARGAS', cargo: 'ANALISTA DE SISTEMAS', cedula: '123', source: 'manual',
    total: 300, devengadoBase: 300, desgloseBaseTxt: '📅 1 quinc. × $300,00', devengadoTotal: 300,
    devengadoDescTxt: '📅 1 quinc. × $300,00', horasExtrasCant: 0, horasExtrasPrecio: 0, horasExtrasMonto: 0,
    precioNocheEfectivo: 0, diasNocheEfectivos: 0, precioModoSimple: 0, cantidadModoSimple: 0,
    quincenaFija: { precio: 300, cantidad: 1 }, pagado: 0, saldo: 300, abonos: [],
  }],
});
assert(htmlRec.includes('Quincena fija') && htmlRec.includes('1 quinc.'), 'Recibo en lote imprime Quincena fija');

// 7. Verificación de cableado en PagoPersonalScreen.tsx
const screenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(screenSrc.includes('📅 Quincena fija'), 'Botón y selector «📅 Quincena fija» presente');
assert(screenSrc.includes('📋 Crear copia paralela'), 'Botón de copia paralela sin tocar original presente');
assert(screenSrc.includes('aplicarQfEnPeriodoActual') && screenSrc.includes('revertirQfEnPeriodoActual'), 'Acciones de aplicar y revertir cableadas');

console.log(`Resultado: ${ok} ok, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
