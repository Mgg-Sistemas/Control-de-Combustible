// 🕐 Candado: la planilla CONTROL DE HORÓMETROS del inspector (actualizado 01-dic-2026).
//
// Reglas vigiladas:
//  · la librería es SOLO LECTURA (no escribe nada en la base);
//  · el PDF en Carta Vertical (letter portrait) trae identificados los horómetros de
//    AMBOS turnos: Horómetro Inicial Día, Horómetro Final Día, Total Día,
//    Horómetro Inicial Noche, Horómetro Final Noche, Total Noche y Total Ambos;
//  · calcula y muestra la Sumatoria para el Día, la Sumatoria para la Noche y la
//    Sumatoria de Ambos (en cuadro resumen, subtotales por grupo y SUMATORIA GENERAL);
//  · lecturas incompletas quedan EN BLANCO (nunca inventa un 0 de horómetro) y lecturas
//    marcadas inválidas no duplican horas en las sumatorias;
//  · lo oculto en opciones del PDF no deja rastro en el papel y va al nombre del archivo;
//  · todo texto de usuario se escapa en HTML;
//  · la pantalla solo deja editar la OBSERVACIÓN (un solo TextInput en el modal) y el modal
//    queda al FINAL del render.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
const failures = [];
const ok = (name, cond, extra = '') => {
  if (cond) pass++;
  else {
    fail++;
    failures.push(name + (extra ? ` -> ${extra}` : ''));
  }
};
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  ok(name, g === w, `obtenido=${g} esperado=${w}`);
};

const lib = leer('src/lib/controlHorometrosInspectorPdf.ts');
const scr = leer('src/screens/SupervisorScreen.tsx');

// ── 1) Solo lectura ──────────────────────────────────────────────────────────
ok('🔒 la librería NO escribe en la base (sin insert/update/delete/upsert/rpc)',
  !/\.(insert|update|delete|upsert|rpc)\(/.test(lib));

// ── 2) Formato y fuentes de datos ────────────────────────────────────────────
ok('📄 título CONTROL DE HORÓMETROS', lib.includes("title: 'CONTROL DE HORÓMETROS'"));
ok('📄 formato Carta Vertical (letter portrait) bien distribuido',
  lib.includes('@page{size:letter portrait') && lib.includes('table-layout:fixed') && !lib.includes('@page{size:A4 landscape}'));
ok('📄 cabecera INSPECTOR / FECHA / DÍA / ALCANCE',
  lib.includes('<b>INSPECTOR:</b>') && lib.includes('<b>FECHA:</b>') && lib.includes('<b>DÍA:</b>') && lib.includes('<b>ALCANCE:</b>'));
[
  'EMPRESA',
  'PLACA / SERIAL',
  '☀️ HORÓMETRO<br/>INICIAL DÍA',
  '☀️ HORÓMETRO<br/>FINAL DÍA',
  '☀️ TOTAL<br/>DÍA (h)',
  '🌙 HORÓMETRO<br/>INICIAL NOCHE',
  '🌙 HORÓMETRO<br/>FINAL NOCHE',
  '🌙 TOTAL<br/>NOCHE (h)',
  '∑ TOTAL<br/>AMBOS (h)',
  'FRENTE',
  'OBSERVACIÓN',
].forEach((col) =>
  ok(`📄 columna ${col.replace('<br/>', ' ')}`, lib.includes(`>${col}</th>`)));

ok('⛏️ el frente sale de la planificación de MAQUINARIA, VIGENTE a la fecha (pegajoso)',
  lib.includes('listAsignacionesHasta(date, FRENTES_MAQUINARIA)')
  && lib.includes('vigentesAlDia(asignaciones ?? [], date)'));
ok('🕐 los horómetros salen de lecturas_horometro_trabajo separando día y noche',
  lib.includes('cargarLecturasHorometro(date, date)')
  && lib.includes('lecturaDiaDe')
  && lib.includes('lecturaNocheDe'));
ok('⏱ las horas reloj salen de machine_work_segments por día y noche',
  lib.includes("selectAllRows('machine_work_segments'"));
ok('👷 misma columna vertebral que su recibo (computeInspectorData)',
  lib.includes('computeInspectorData(date, null)'));
ok('⬜ sin lectura queda EN BLANCO, no en 0',
  /n == null \|\| !Number\.isFinite\(n\) \? ''/.test(lib));

// ── 3) Pantalla: alcance Día y Noche, sumatorias en vivo y observación ───────
ok('🖥 botón en la vista del inspector', scr.includes('Control de horómetros (PDF)'));
ok('🖥 visible para TODO inspector, aun sin turno fijo, y para coordinador/admin',
  scr.includes("const puedeControlHorometros = !!fixedShift || role === 'supervisor' || puedeCoordinar;"));
ok('☀️🌙 abre por defecto en alcance Día y Noche (both)',
  scr.includes("useState<ChoTurno>('both')") && scr.includes('☀️🌙 Día y Noche'));
ok('👥 el selector de inspectores SOLO lo ve el coordinador/admin',
  /\{puedeCoordinar \? \(\(\) => \{[\s\S]*?choInspectoresSel/.test(scr));
ok('👥 la lista de inspectores sale del MISMO cálculo de las filas',
  scr.includes('setChoInspectores(inspectores);') && lib.includes('return { filas, inspectores };'));
ok('👥 permite seleccionar uno o varios inspectores y botón Todos',
  scr.includes('setChoInspectoresSel') && scr.includes('👥 Todos'));
ok('👥 volver a Yo limpia las observaciones',
  scr.includes('onPress={() => { setChoInspectoresSel(null); setChoObs({}); }}'));
ok('👥 el PDF recibe todos los inspectores elegidos y agrupa cuando corresponde',
  scr.includes('inspectorNames: choInspectoresEff')
  && lib.includes('inspectorNames?: string[]')
  && lib.includes('tr class="grp"')
  && lib.includes('machVistas'));
const modal = scr.split('🕐 CONTROL DE HORÓMETROS (al FINAL del render')[1] ?? '';
ok('🖥 el modal existe y queda al FINAL del render (gana el apilado en web)',
  modal.includes('</Screen>') && !modal.includes('<Modal visible={asisScan}'));
ok('📝 la observación es lo único editable (un solo TextInput en el modal)',
  (modal.match(/<TextInput/g) ?? []).length === 1 && modal.includes('choObs[f.machineryId]'));
ok('📝 la sugerencia no pisa lo escrito por el inspector',
  scr.includes('if (f.obsSugerida && !(f.machineryId in next)) next[f.machineryId] = f.obsSugerida;'));
ok('📊 el modal muestra en vivo Sumatoria Día, Sumatoria Noche y Ambos Turnos',
  modal.includes('SUMATORIA DÍA') && modal.includes('SUMATORIA NOCHE') && modal.includes('AMBOS TURNOS'));
ok('⚙️ coordinador/admin puede ocultar/mostrar columnas día/noche, sumatorias, logos y agrupar',
  scr.includes('Opciones del PDF (agrupar, columnas y logos)')
  && scr.includes('puedeCoordinar ? choOpciones : CHO_OPCIONES_DEFECTO')
  && lib.includes('logos: op.logos'));

// ── 4) Prueba de ejecución real de cálculos, sumatorias, ocultamiento y escape ─
function cargarModuloPuro() {
  const stubs = {
    './supabase': { supabase: {}, selectAllRows: async () => [] },
    './pdf': {
      exportPdf: async () => {},
      pdfDocument: ({ title, subtitle, body, extraCss }) => {
        const escTxt = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<!doctype html><html><style>${extraCss || ''}</style><body><h1>${escTxt(title)}</h1><h2>${escTxt(subtitle)}</h2>${body}</body></html>`;
      },
    },
    './text': require(path.join(ROOT, 'src/lib/text.ts')),
    './machineLabel': { machineLabel: (m) => m.code },
    './inspectorReport': { computeInspectorData: async () => ({ data: new Map() }) },
    './horometroTrabajoDb': { cargarLecturasHorometro: async () => [] },
    './camionViajes': { listAsignacionesHasta: async () => ({ asignaciones: [] }), FRENTES_MAQUINARIA: 'maquinaria' },
    './frentesReporte': { vigentesAlDia: () => [] },
  };
  // Permitir require de text.ts
  require.extensions['.ts'] = (mod, filename) => {
    const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
    }).outputText;
    mod._compile(out, filename);
  };
  const srcFile = path.join(ROOT, 'src/lib/controlHorometrosInspectorPdf.ts');
  const transpiled = ts.transpileModule(fs.readFileSync(srcFile, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  const mod = new Module(srcFile);
  mod.filename = srcFile;
  mod.require = (id) => {
    if (id in stubs) return stubs[id];
    throw new Error(`Import inesperado en prueba: ${id}`);
  };
  mod._compile(transpiled, srcFile);
  return mod.exports;
}

const {
  calcularHorasLecturaTurno,
  calcularSumatoriasControlHorometros,
  construirHtmlControlHorometros,
  CHO_OPCIONES_DEFECTO,
  horoTxt,
  horasSumaTxt,
} = cargarModuloPuro();

// Cálculos individuales por turno
eq('lectura válida 1688.5 -> 1699.5 da 11 h', calcularHorasLecturaTurno({ inicial: 1688.5, final: 1699.5, valida: true }), { horas: 11, invalida: false });
eq('lectura válida 1699.5 -> 1711.1 da 11.6 h', calcularHorasLecturaTurno({ inicial: 1699.5, final: 1711.1, valida: true }), { horas: 11.6, invalida: false });
eq('lectura incompleta (solo inicial) queda null y no inválida', calcularHorasLecturaTurno({ inicial: 1500, final: null, valida: true }), { horas: null, invalida: false });
eq('lectura marcada inválida por base (solapamiento) no suma horas y avisa invalida=true', calcularHorasLecturaTurno({ inicial: 447.7, final: 471.1, valida: false }), { horas: null, invalida: true });
eq('lectura con final < inicial se marca inválida', calcularHorasLecturaTurno({ inicial: 500, final: 490, valida: true }), { horas: null, invalida: true });

// Filas de ejemplo: 2 empresas, máquina con ambos turnos, solo día, noche inválida y sin lecturas
const filasDemo = [
  {
    machineryId: 'm1',
    inspector: 'Glender',
    etiqueta: 'JUMBO 320 · P-01',
    empresa: 'GOLDEN TOUCH',
    placaSerial: 'P-01',
    codigo: 'JUMBO 320',
    horoIniDia: horoTxt(1688.5),
    horoFinDia: horoTxt(1699.5),
    horasDia: 11,
    horasDiaTxt: horasSumaTxt(11),
    diaInvalida: false,
    horaIniDia: '07:05 a. m.',
    horaFinDia: '06:50 p. m.',
    horoIniNoche: horoTxt(1699.5),
    horoFinNoche: horoTxt(1711.1),
    horasNoche: 11.6,
    horasNocheTxt: horasSumaTxt(11.6),
    nocheInvalida: false,
    horaIniNoche: '07:10 p. m.',
    horaFinNoche: '06:45 a. m.',
    horasAmbos: 22.6,
    horasAmbosTxt: horasSumaTxt(22.6),
    horoInicio: horoTxt(1688.5),
    horaInicio: '07:05 a. m.',
    horoFinal: horoTxt(1699.5),
    horaFinal: '06:50 p. m.',
    frente: 'CARIBE',
    obsSugerida: '',
  },
  {
    machineryId: 'm2',
    inspector: 'Glender',
    etiqueta: 'PAYLOADER · P-02',
    empresa: 'GOLDEN TOUCH',
    placaSerial: 'P-02',
    codigo: 'PAYLOADER',
    horoIniDia: horoTxt(450),
    horoFinDia: horoTxt(460.5),
    horasDia: 10.5,
    horasDiaTxt: horasSumaTxt(10.5),
    diaInvalida: false,
    horaIniDia: '07:00 a. m.',
    horaFinDia: '05:30 p. m.',
    horoIniNoche: '',
    horoFinNoche: '',
    horasNoche: null,
    horasNocheTxt: '',
    nocheInvalida: false,
    horaIniNoche: '',
    horaFinNoche: '',
    horasAmbos: 10.5,
    horasAmbosTxt: horasSumaTxt(10.5),
    horoInicio: horoTxt(450),
    horaInicio: '07:00 a. m.',
    horoFinal: horoTxt(460.5),
    horaFinal: '05:30 p. m.',
    frente: 'TANAGUARENAS',
    obsSugerida: '',
  },
  {
    machineryId: 'm3',
    inspector: 'Javier',
    etiqueta: 'RETRO · P-03',
    empresa: 'CARBOZULIA',
    placaSerial: 'P-03',
    codigo: 'RETRO',
    horoIniDia: horoTxt(1544.3),
    horoFinDia: horoTxt(1554.8),
    horasDia: 10.5,
    horasDiaTxt: horasSumaTxt(10.5),
    diaInvalida: false,
    horaIniDia: '',
    horaFinDia: '',
    horoIniNoche: horoTxt(447.7),
    horoFinNoche: horoTxt(471.1),
    horasNoche: null,
    horasNocheTxt: '⚠️',
    nocheInvalida: true,
    horaIniNoche: '',
    horaFinNoche: '',
    horasAmbos: 10.5,
    horasAmbosTxt: horasSumaTxt(10.5),
    horoInicio: horoTxt(1544.3),
    horaInicio: '',
    horoFinal: horoTxt(1554.8),
    horaFinal: '',
    frente: 'CORAL <script>x</script>',
    obsSugerida: '',
  },
  {
    machineryId: 'm4',
    inspector: 'Javier',
    etiqueta: 'VOLTEO · P-04',
    empresa: 'CARBOZULIA',
    placaSerial: 'P-04',
    codigo: 'VOLTEO',
    horoIniDia: '',
    horoFinDia: '',
    horasDia: null,
    horasDiaTxt: '',
    diaInvalida: false,
    horaIniDia: '',
    horaFinDia: '',
    horoIniNoche: '',
    horoFinNoche: '',
    horasNoche: null,
    horasNocheTxt: '',
    nocheInvalida: false,
    horaIniNoche: '',
    horaFinNoche: '',
    horasAmbos: null,
    horasAmbosTxt: '',
    horoInicio: '',
    horaInicio: '',
    horoFinal: '',
    horaFinal: '',
    frente: '',
    obsSugerida: '',
  },
];

const sum = calcularSumatoriasControlHorometros(filasDemo);
eq('sumatoria Día exacta (11 + 10.5 + 10.5 = 32)', sum.totalDia, 32);
eq('sumatoria Noche exacta (solo válida 11.6)', sum.totalNoche, 11.6);
eq('sumatoria Ambos exacta (32 + 11.6 = 43.6)', sum.totalAmbos, 43.6);
eq('conteos de lecturas válidas por turno', [sum.conLecturaDia, sum.conLecturaNoche, sum.conLecturaAlguno], [3, 1, 3]);

const { html, fileName } = construirHtmlControlHorometros({
  date: '2026-11-30',
  shift: 'both',
  inspectorName: 'Glender',
  inspectorNames: ['Glender', 'Javier'],
  filas: filasDemo,
  observaciones: { m1: 'Todo bien <b>ok</b>' },
});

ok('PDF incluye cuadro resumen con SUMATORIA DÍA, SUMATORIA NOCHE y SUMATORIA AMBOS',
  html.includes('☀️ SUMATORIA DÍA') && html.includes('🌙 SUMATORIA NOCHE') && html.includes('∑ SUMATORIA AMBOS (DÍA + NOCHE)'));
ok('PDF incluye subtotales por empresa y renglón final SUMATORIA GENERAL',
  html.includes('Subtotal GOLDEN TOUCH:') && html.includes('Subtotal CARBOZULIA:') && html.includes('SUMATORIA GENERAL (4 máquinas):'));
ok('PDF muestra los valores exactos de sumatoria (32 h, 11,6 h y 43,6 h)',
  html.includes('32 h') && html.includes('11,6 h') && html.includes('43,6 h'));
ok('PDF escapa HTML peligroso en frentes y observaciones',
  !html.includes('<script>x</script>') && !html.includes('<b>ok</b>') && html.includes('&lt;script&gt;x&lt;/script&gt;'));
ok('nombre de archivo refleja alcance día y noche', fileName.includes('dia y noche'));

// Lo oculto no deja rastro
const { html: htmlSinNoche, fileName: filePers } = construirHtmlControlHorometros({
  date: '2026-11-30',
  shift: 'both',
  inspectorName: 'Glender',
  filas: filasDemo,
  observaciones: {},
  opciones: {
    ...CHO_OPCIONES_DEFECTO,
    columnas: {
      ...CHO_OPCIONES_DEFECTO.columnas,
      horoIniNoche: false,
      horoFinNoche: false,
      horasNoche: false,
    },
  },
});
ok('al ocultar columnas de Noche no queda ningún rastro en encabezado ni cuadro resumen',
  !htmlSinNoche.includes('INICIAL NOCHE')
  && !htmlSinNoche.includes('FINAL NOCHE')
  && !htmlSinNoche.includes('SUMATORIA NOCHE'));
ok('al personalizar columnas el nombre del archivo lleva "- personalizado"',
  filePers.includes('- personalizado'));

console.log(`\n🕐 Control de horómetros (inspector · día y noche): ${pass} OK · ${fail} FALLO(S)`);
if (fail) { failures.forEach((f) => console.log(`  ✗ ${f}`)); process.exit(1); }
console.log('   La planilla sale con Día, Noche y Sumatorias exactas.');
