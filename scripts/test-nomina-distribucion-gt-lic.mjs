// Prueba unitaria: Distribución combinada Golden Touch / Compartidos / Liccione en Nómina General
// Verifica clasificación de las 99 personas base, sobrescritura manual guardada en Supabase,
// totales exactos USD/Bs, porcentajes, prorrateo 50/50 opcional y PDF combinado 3 en 1.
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

const D = cargarTs('src/lib/nominaDistribucionEmpresas.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

// 1. Clasificación automática de personal oficial de los 3 informes
assert(D.resolverEmpresaDistribucion({ personName: 'MARIAN MALDONADO' }) === 'golden', 'Marian Maldonado → golden');
assert(D.resolverEmpresaDistribucion({ personName: 'VIVIANA VELASQUEZ' }) === 'golden', 'Viviana Velasquez → golden');
assert(D.resolverEmpresaDistribucion({ personName: 'CARLOS PERDOMO' }) === 'liccione', 'Carlos Perdomo → liccione');
assert(D.resolverEmpresaDistribucion({ personName: 'WALTER YRIARTE' }) === 'liccione', 'Walter Yriarte → liccione');
assert(D.resolverEmpresaDistribucion({ personName: 'AGATHA MENDOZA' }) === 'compartidos', 'Agatha Mendoza → compartidos');
assert(D.resolverEmpresaDistribucion({ personName: 'RAMÓN VILLAMIZAR' }) === 'compartidos', 'Ramón Villamizar (con tilde) → compartidos');
assert(D.resolverEmpresaDistribucion({ personName: 'PERSONA NUEVA TEST' }) === 'sin_asignar', 'Persona nueva sin clasificar → sin_asignar');

// 2. Prioridad de asignación guardada sobre la plantilla base
const mapaCustom = {
  byEmployeeId: { emp99: 'liccione' },
  byName: { 'persona nueva test': 'golden' },
};
assert(
  D.resolverEmpresaDistribucion({ employeeId: 'emp99', personName: 'MARIAN MALDONADO', mapaGuardado: mapaCustom }) === 'liccione',
  'Asignación guardada por employee_id sobreescribe plantilla base',
);
assert(
  D.resolverEmpresaDistribucion({ personName: 'PERSONA NUEVA TEST', mapaGuardado: mapaCustom }) === 'golden',
  'Asignación guardada por nombre clasifica a nuevo ingreso',
);

// 3. Extracción desde fila oculta de payroll_companies
const extraido = D.extraerMapaDistribucionDeEmpresas([
  { name: 'SOS LA GUAIRA' },
  { name: `${D.PREFIX_DISTRIBUCION_GT_LIC}${JSON.stringify(mapaCustom)}` },
]);
assert(extraido.byEmployeeId.emp99 === 'liccione' && extraido.byName['persona nueva test'] === 'golden', 'Serialización en payroll_companies funciona');

// 4. Agrupación y PDF combinado 3 en 1 con montos exactos
const periodo = {
  id: 'per1',
  name: 'NOMINA GENERAL 2DA QUINCENA DE DICIEMBRE',
  period_type: 'quincena',
  date_from: '2026-12-16',
  date_to: '2026-12-31',
  mode: 'dia',
  status: 'borrador',
};

const mkEntry = (id, name, cargo, total) => ({
  item: {
    id, period_id: 'per1', employee_id: `e_${id}`, person_name: name, cargo,
    precio_dia: 25, precio_noche: 0, dias: 16, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: total, total,
  },
  periodName: periodo.name,
  mode: 'dia',
  status: 'borrador',
  tasa: 949.22,
});

const entries = [
  mkEntry('1', 'MARIAN MALDONADO', 'ANALISTA DE TRANSPORTE DE ESCOMBRO', 400),
  mkEntry('2', 'VIVIANA VELASQUEZ', 'COORDINADORA DE REMOCION Y EXCAVACION', 600),
  mkEntry('3', 'AGATHA MENDOZA', 'COORDINADORA DE RRHH', 1500),
  mkEntry('4', 'MOISES MORA', 'COORDINADOR GENERAL', 1500),
  mkEntry('5', 'CARLOS PERDOMO', 'CHOFER DE CISTERNA DE AGUA', 500),
  mkEntry('6', 'DARBI MENDOZA', 'EQUIPO DE CORTE', 500),
  mkEntry('7', 'IGNORADO EN CERO', 'CARBOZULIA', 0),
];
// Golden = $1000 (20%), Compartidos = $3000 (60%), Liccione = $1000 (20%), Total = $5000 (6 pers.)
const cargoOf = (c) => String(c || 'SIN CARGO').toUpperCase();

const pdfRes = D.construirPdfCombinadoGtLic({
  periodos: [periodo],
  entries,
  cargoOf,
  tasaReferencia: 949.22,
  opciones: {
    empresasIncluidas: new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']),
    incluirDetallePersonal: false,
    incluirProrrateo5050: true,
  },
});

assert(pdfRes.totalUsd === 5000, `Total USD debe ser 5000, llegó ${pdfRes.totalUsd}`);
assert(pdfRes.totalPersonas === 6, `Total personas (ignorando $0) debe ser 6, llegó ${pdfRes.totalPersonas}`);
assert(pdfRes.porcentajesPorKey.golden === 20, `Golden debe ser 20%, llegó ${pdfRes.porcentajesPorKey.golden}`);
assert(pdfRes.porcentajesPorKey.compartidos === 60, `Compartidos debe ser 60%, llegó ${pdfRes.porcentajesPorKey.compartidos}`);
assert(pdfRes.porcentajesPorKey.liccione === 20, `Liccione debe ser 20%, llegó ${pdfRes.porcentajesPorKey.liccione}`);
assert(pdfRes.logos.golden === true && pdfRes.logos.bcv === true && pdfRes.logos.sos === true, 'Incluye los 3 logos institucionales');
assert(pdfRes.body.includes('50% / 50%') && pdfRes.body.includes('$2.500,00'), 'Cuadro prorrateo 50/50 calcula $1000 + $1500 = $2500 exacto por empresa');
assert(!pdfRes.body.includes('Detalle combinado por empresa y cargo'), 'Resumido no incluye detalle de personas');

const pdfDet = D.construirPdfCombinadoGtLic({
  periodos: [periodo],
  entries,
  cargoOf,
  tasaReferencia: 949.22,
  opciones: {
    empresasIncluidas: new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']),
    incluirDetallePersonal: true,
    incluirProrrateo5050: false,
    mostrarPrecioYCant: true,
    saltoPaginaAntesDetalle: true,
  },
});

assert(pdfDet.body.includes('Detalle combinado por empresa y cargo'), 'Detallado incluye bloque combinado 3 en 1');
assert(pdfDet.body.includes('GOLDEN TOUCH 1127 C.A.') && pdfDet.body.includes('COMPARTIDOS (GOLDEN TOUCH / LICCIONE)') && pdfDet.body.includes('CONSTRUCCIONES LICCIONE, C.A.'), 'Los 3 bloques empresariales aparecen en el mismo PDF');
assert(pdfDet.body.includes('MARIAN MALDONADO') && pdfDet.body.includes('AGATHA MENDOZA') && pdfDet.body.includes('DARBI MENDOZA'), 'Incluye personal de las 3 empresas');
assert(pdfDet.body.includes('TOTAL GENERAL COMBINADO'), 'Cierra con fila TOTAL GENERAL COMBINADO');
assert(!pdfDet.body.includes('IGNORADO EN CERO'), 'No contamina con renglones en $0,00');

// 5. Filtro parcial (solo Golden + Liccione sin Compartidos → $2000 = 50% / 50%)
const pdfSolo2 = D.construirPdfCombinadoGtLic({
  periodos: [periodo],
  entries,
  cargoOf,
  tasaReferencia: 949.22,
  opciones: {
    empresasIncluidas: new Set(['golden', 'liccione']),
    incluirDetallePersonal: false,
  },
});
assert(pdfSolo2.totalUsd === 2000 && pdfSolo2.porcentajesPorKey.golden === 50 && pdfSolo2.porcentajesPorKey.liccione === 50, 'Selección parcial recalcula el 100% entre las empresas marcadas');

// 6. Cableado en PagoPersonalScreen.tsx
const screenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(screenSrc.includes('Golden / Liccione / Compartidos'), 'Opción Golden / Liccione / Compartidos presente en consolidado de período');
assert(screenSrc.includes('5. 🤝 Combinar desglose Golden Touch'), 'Check de desglose combinado presente en consolidado de períodos');
assert(screenSrc.includes('gtLicEditorOpen'), 'Modal de asignación de personal presente');

console.log(`Resultado: ${ok} ok, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
