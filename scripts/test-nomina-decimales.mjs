/*
 * 💵 PRUEBA AUTOMATIZADA: Decimales (coma , y punto .) en Bonos, Deducciones y campos de Nómina (09/12/2026)
 *
 * Verifica:
 * 1. Tecleo carácter por carácter de «767,00», «767.00», «767,50», «767.50» y «0,05» en Bonos y Deducciones
 *    sin perder la coma/punto ni inflar el monto ×100 a «76700».
 * 2. Alta, edición y eliminación de filas intermedias conservando el texto crudo de las demás filas.
 * 3. Cálculo exacto con céntimos en devengado, bonos, deducciones, total US$ y conversión a Bs.
 * 4. Tope de jornadas en «Por persona» (`ajustarCantidadJornadaConTope`) sin borrar «1,» ni «1,5».
 * 5. Candados sobre PagoPersonalScreen, NominaScreen, PagoPorPersona, TabuladorCargos y ManualScreen.
 *
 *   node scripts/test-nomina-decimales.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

require.extensions['.ts'] = (m, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  m._compile(out, filename);
};

const {
  textosInicialesLineasNomina,
  valorCampoLineaNomina,
  editarMontoLineaNomina,
  agregarLineaMontoNomina,
  quitarLineaMontoNomina,
  normalizarLineasParaGuardar,
  ajustarCantidadJornadaConTope,
  sumarLineasNomina,
  totalRenglonOf,
} = require(path.join(ROOT, 'src/lib/horasExtrasNomina.ts'));
const { calcularVesDesdeUsd } = require(path.join(ROOT, 'src/lib/nominaBimonetario.ts'));

const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

let pass = 0;
let fail = 0;
const fallas = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    fallas.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
};
const ok = (name, cond) => eq(name, Boolean(cond), true);

/** Simula teclear carácter por carácter sobre un campo controlado que relee `valorCampoLineaNomina`. */
function simularTecleo(secuenciaTeclas) {
  let state = agregarLineaMontoNomina([], []);
  const historialVista = [];
  for (const ch of secuenciaTeclas) {
    const actualEnPantalla = valorCampoLineaNomina(state.raws, 0, state.lines[0].amount);
    state = editarMontoLineaNomina(state.lines, state.raws, 0, actualEnPantalla + ch);
    historialVista.push(valorCampoLineaNomina(state.raws, 0, state.lines[0].amount));
  }
  return {
    vistaFinal: valorCampoLineaNomina(state.raws, 0, state.lines[0].amount),
    montoFinal: state.lines[0].amount,
    historialVista,
  };
}

// ── 1) CASO REAL REPORTADO EN CAPTURA: «767,00» NO SE PEGA COMO «76700» ──────
{
  const rComa = simularTecleo(['7', '6', '7', ',', '0', '0']);
  eq('⭐ teclear 767,00 conserva cada carácter en pantalla', rComa.historialVista, [
    '7',
    '76',
    '767',
    '767,',
    '767,0',
    '767,00',
  ]);
  eq('⭐ 767,00 vale exactamente 767 (jamás 76700)', rComa.montoFinal, 767);

  const rPunto = simularTecleo(['7', '6', '7', '.', '0', '0']);
  eq('⭐ teclear 767.00 conserva el punto y los ceros', rPunto.vistaFinal, '767.00');
  eq('⭐ 767.00 vale exactamente 767', rPunto.montoFinal, 767);

  const rCentComa = simularTecleo(['7', '6', '7', ',', '5', '0']);
  eq('⭐ 767,50 conserva texto y calcula 767.5', [rCentComa.vistaFinal, rCentComa.montoFinal], ['767,50', 767.5]);

  const rCentPunto = simularTecleo(['7', '6', '7', '.', '5', '0']);
  eq('⭐ 767.50 conserva texto y calcula 767.5', [rCentPunto.vistaFinal, rCentPunto.montoFinal], ['767.50', 767.5]);

  const rCeroCent = simularTecleo(['0', ',', '0', '5']);
  eq('⭐ 0,05 conserva «0,» intermedio y calcula 0.05', [rCeroCent.historialVista, rCeroCent.montoFinal], [
    ['0', '0,', '0,0', '0,05'],
    0.05,
  ]);

  const rDobleSep = simularTecleo(['1', '2', ',', '5', '0', '.', '9']);
  eq('un segundo separador accidental se ignora sin inflar el monto', [rDobleSep.vistaFinal, rDobleSep.montoFinal], [
    '12,509',
    12.51,
  ]);
}

// ── 2) MÚLTIPLES FILAS, APERTURA Y BORRADO INTERMEDIO ────────────────────────
{
  const guardadas = [
    { label: 'Bono transporte', amount: 15.5 },
    { label: 'Bono puntualidad', amount: 0 },
  ];
  const initRaws = textosInicialesLineasNomina(guardadas);
  eq('textos iniciales al abrir ficha', initRaws, ['15.5', '']);

  let st = { lines: guardadas.map((x) => ({ ...x })), raws: initRaws };
  st = agregarLineaMontoNomina(st.lines, st.raws);
  st = editarMontoLineaNomina(st.lines, st.raws, 2, '767,25');
  eq('tercera fila conserva 767,25', [valorCampoLineaNomina(st.raws, 2, st.lines[2].amount), st.lines[2].amount], [
    '767,25',
    767.25,
  ]);

  // Al quitar la fila del medio (índice 1), la fila 2 pasa a índice 1 conservando su texto crudo «767,25»
  st = quitarLineaMontoNomina(st.lines, st.raws, 1);
  eq('quitar fila intermedia no desalinea los textos crudos', st.raws, ['15.5', '767,25']);
  eq('quitar fila intermedia conserva los montos exactos', st.lines.map((l) => l.amount), [15.5, 767.25]);

  // Fila completamente vacía se descarta al guardar; fila con concepto o monto > 0 se conserva redondeada
  st = agregarLineaMontoNomina(st.lines, st.raws);
  const limpias = normalizarLineasParaGuardar(st.lines);
  eq('normalizarLineasParaGuardar descarta vacías y redondea céntimos', limpias, [
    { label: 'Bono transporte', amount: 15.5 },
    { label: '', amount: 767.25 },
  ]);
}

// ── 3) CÁLCULO EXACTO DE TOTALES EN US$ Y CONVERSIÓN A BS ────────────────────
{
  const abraham = {
    source: 'manual',
    overridden: true,
    precio_semana: '150',
    precio_dia: '21,4285',
    precio_noche: '0',
    precio_hora: '0',
    semanas: '1',
    dias: '0',
    dias_noche: '0',
    horas: '0',
    bonos: [
      { label: 'Bono especial', amount: 767.5 },
      { label: 'Ajuste céntimos', amount: 0.1 + 0.2 }, // prueba anti-drift IEEE 754
    ],
    deducciones: [{ label: 'Retención', amount: 17.8 }],
  };
  eq('suma de bonos redondeada a céntimos sin drift flotante', sumarLineasNomina(abraham.bonos), 767.8);
  eq('total período = 150 + 767.80 - 17.80 = 900.00', totalRenglonOf(abraham, 'semana', 'borrador'), 900);
  eq('conversión a Bs exacta con tasa decimal 48.25', calcularVesDesdeUsd(12.5, 48.25), 603.13);
}

// ── 4) JORNADAS EN «POR PERSONA» RESPETAN EL TOPE SIN COMERSE LA COMA ────────
{
  eq('⭐ escribir «1,» con tope 7 conserva la coma', ajustarCantidadJornadaConTope('1,', 7), {
    texto: '1,',
    valor: 1,
  });
  eq('⭐ escribir «1,5» con tope 7 conserva media jornada', ajustarCantidadJornadaConTope('1,5', 7), {
    texto: '1,5',
    valor: 1.5,
  });
  eq('borrar el campo deja vacío sin clavar un 0', ajustarCantidadJornadaConTope('', 7), {
    texto: '',
    valor: 0,
  });
  eq('si supera el tope del rango, recorta al máximo', ajustarCantidadJornadaConTope('9,5', 7), {
    texto: '7',
    valor: 7,
  });
}

// ── 5) CANDADOS SOBRE LAS PANTALLAS Y EL MANUAL ──────────────────────────────
{
  const pagoScr = sinComentarios(leer('src/screens/PagoPersonalScreen.tsx'));
  const nomScr = sinComentarios(leer('src/screens/NominaScreen.tsx'));
  const porPer = sinComentarios(leer('src/components/PagoPorPersona.tsx'));
  const tabCar = sinComentarios(leer('src/components/TabuladorCargos.tsx'));
  const manual = leer('src/screens/ManualScreen.tsx');

  ok('⭐ PagoPersonalScreen ya no repinta Bonos/Deducciones con String(l.amount)', !pagoScr.includes('String(l.amount)'));
  ok('⭐ NominaScreen ya no repinta Asignaciones/Deducciones con String(l.amount)', !nomScr.includes('String(l.amount)'));
  ok('PagoPersonalScreen usa valorCampoLineaNomina y editarMontoLineaNomina',
    pagoScr.includes('valorCampoLineaNomina(') && pagoScr.includes('editarMontoLineaNomina('));
  ok('NominaScreen usa valorCampoLineaNomina y editarMontoLineaNomina',
    nomScr.includes('valorCampoLineaNomina(') && nomScr.includes('editarMontoLineaNomina('));
  ok('PagoPorPersona usa ajustarCantidadJornadaConTope y leerNumero',
    porPer.includes('ajustarCantidadJornadaConTope(') && porPer.includes('leerNumero'));
  ok('TabuladorCargos usa leerNumero y teclado decimal',
    tabCar.includes('leerNumero') && tabCar.includes('keyboardType="decimal-pad"') && tabCar.includes('inputMode="decimal"'));
  ok('Todos los campos de la ficha del trabajador en PagoPersonalScreen tienen teclado decimal',
    !/keyboardType="numeric"/.test(pagoScr));
  ok('ManualScreen documenta decimales con coma y punto en Nómina (09/12/2026)',
    manual.includes('DECIMALES CON COMA Y PUNTO EN BONOS, DEDUCCIONES Y TARIFAS DE NÓMINA (09/12/2026)'));
}

if (fail > 0) {
  console.error(`\n❌ test-nomina-decimales · ${fail} fallo(s), ${pass} ok`);
  fallas.forEach((f) => console.error(f));
  process.exit(1);
}
console.log(`\n✅ test-nomina-decimales · ${pass} verificaciones ok · 0 fallos`);
