// Prueba unitaria: Reporte General Consolidado por Empresas / Grupos de Control de Pago a Personal
// Verifica agrupación sin duplicados, totales USD/Bs, distribución porcentual exactas,
// filtros (selección parcial, ocultar en $0), modos Resumido/Detallado y modelo visual Comida.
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

const C = cargarTs('src/lib/pagoPersonalConsolidadoPdf.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const periodo = {
  name: 'NOMINA GENERAL 2DA QUINCENA DE DICIEMBRE',
  period_type: 'quincena',
  date_from: '2026-12-16',
  date_to: '2026-12-31',
  mode: 'dia',
  status: 'borrador',
};

const gruposConfig = [
  { id: 'carbozulia', label: 'Carbozulia', color: '#7C3AED', tipo: 'empresa', valor: 'carbozul', builtin: true },
  { id: 'seguridad', label: 'Seguridad', color: '#0891B2', tipo: 'cargo', valor: 'SEGURIDAD', builtin: true },
  { id: 'operadores', label: 'Operadores de Maquinaria', color: '#2563EB', tipo: 'departamento', valor: 'operadores' },
  { id: 'alimentacion', label: 'Alimentación', color: '#D97706', tipo: 'departamento', valor: 'alimentacion' },
  { id: 'trituradora', label: 'Trituradora', color: '#16A34A', tipo: 'departamento', valor: 'trituradora' },
];

const items = [
  {
    id: '1', employee_id: 'e1', person_name: 'CARLOS PEREZ', cargo: 'OPERADOR',
    precio_dia: 40, precio_noche: 0, dias: 10, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [{ label: 'Bono', amount: 100 }], deducciones: [], devengado: 400, total: 500,
  },
  {
    id: '2', employee_id: 'e2', person_name: 'LUIS GOMEZ', cargo: 'AYUDANTE',
    precio_dia: 20, precio_noche: 0, dias: 10, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 200, total: 200,
  },
  {
    id: '3', employee_id: 'e3', person_name: 'PEDRO RUIZ', cargo: 'SEGURIDAD',
    precio_dia: 30, precio_noche: 0, dias: 10, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 300, total: 300,
  },
  {
    id: '4', employee_id: 'e4', person_name: 'MARIA LOPEZ', cargo: 'COCINERA',
    precio_dia: 25, precio_noche: 0, dias: 0, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [], devengado: 0, total: 0,
  },
  {
    id: '5', employee_id: 'e5', person_name: 'ANA TORRES', cargo: 'ANALISTA',
    precio_dia: 50, precio_noche: 0, dias: 10, dias_noche: 0, horas: 0, precio_hora: 0, semanas: 0, precio_semana: 0,
    bonos: [], deducciones: [{ label: 'Adelanto', amount: 50 }], devengado: 500, total: 450,
  },
];

const statusById = new Map([
  ['e1', 'activo'],
  ['e2', 'activo'],
  ['e3', 'activo'],
  ['e4', 'activo'],
  ['e5', 'activo'],
]);

const grupoById = new Map([
  ['e1', 'carbozulia'],
  ['e2', 'operadores'],
  ['e3', 'seguridad'],
  ['e4', 'alimentacion'],
  // e5 sin grupo -> Plantilla base
]);

const empFichaById = new Map([
  ['e1', 'CARBOZULIA'],
  ['e2', 'GOLDEN TOUCH 1127 C.A.'],
  ['e3', 'SOS LA GUAIRA'],
  ['e4', 'SOS LA GUAIRA'],
  ['e5', 'CONSTRUCCIONES LICCIONE, C.A.'],
]);

const cargoOf = (c) => String(c || 'SIN CARGO').toUpperCase();
const empresaDe = (it) => empFichaById.get(it.employee_id) || 'Sin empresa';

// 1. Agrupación por grupos de nómina sin duplicar personal ni dinero
const grupos = C.construirGruposConsolidadoNomina({
  items,
  mode: 'dia',
  status: 'borrador',
  criterio: 'grupos',
  gruposConfig,
  statusById,
  statusLoaded: true,
  grupoById,
  empresaDe,
  cargoOf,
});

assert(grupos.length === 6, `Esperados 6 buckets (5 grupos + Plantilla base), llegó ${grupos.length}`);
const sumaTotalBuckets = grupos.reduce((s, g) => s + g.totalUsd, 0);
const sumaPersBuckets = grupos.reduce((s, g) => s + g.personas, 0);
assert(sumaTotalBuckets === 1450, `Suma de buckets debe cuadrar exacto en $1450, llegó ${sumaTotalBuckets}`);
assert(sumaPersBuckets === 5, `Suma de personas debe ser 5 sin duplicados, llegó ${sumaPersBuckets}`);

const gCarb = grupos.find((g) => g.id === 'carbozulia');
const gPlant = grupos.find((g) => g.id === 'plantilla');
const gAlim = grupos.find((g) => g.id === 'alimentacion');
assert(gCarb && gCarb.totalUsd === 500 && gCarb.bonosUsd === 100 && gCarb.devengadoUsd === 400, 'Carbozulia cuadra devengado/bonos/total');
assert(gPlant && gPlant.totalUsd === 450 && gPlant.deduccionesUsd === 50, 'Plantilla base cuadra deducciones y total');
assert(gAlim && gAlim.personas === 1 && gAlim.conPago === 0 && gAlim.totalUsd === 0, 'Alimentación detecta 1 persona con 0 pago');

// 2. Consolidado parcial (solo 3 empresas: Carbozulia $500, Seguridad $300, Operadores $200 = $1000)
const docParcial = C.construirReporteConsolidadoEmpresasPdf({
  periodo,
  empresaPeriodo: 'SOS LA GUAIRA',
  gruposDisponibles: grupos,
  selectedIds: new Set(['carbozulia', 'seguridad', 'operadores']),
  tasaPeriodo: 950,
  totalPeriodoUsd: 1450,
  criterio: 'grupos',
  opciones: { modo: 'resumido' },
});

assert(docParcial.totalGeneralUsd === 1000, `Total consolidado parcial debe ser 1000, llegó ${docParcial.totalGeneralUsd}`);
assert(docParcial.totalPersonas === 3, `Total personas consolidado parcial debe ser 3, llegó ${docParcial.totalPersonas}`);
assert(docParcial.porcentajesPorId.carbozulia === 50, `Carbozulia debe ser 50%, llegó ${docParcial.porcentajesPorId.carbozulia}`);
assert(docParcial.porcentajesPorId.seguridad === 30, `Seguridad debe ser 30%, llegó ${docParcial.porcentajesPorId.seguridad}`);
assert(docParcial.porcentajesPorId.operadores === 20, `Operadores debe ser 20%, llegó ${docParcial.porcentajesPorId.operadores}`);
assert(docParcial.gruposIncluidos[0].id === 'carbozulia', 'Orden por defecto es mayor a menor monto');
assert(docParcial.body.includes('ch-kpis') && docParcial.body.includes('ch-bar-wrap'), 'Usa el modelo visual KPI + barra proporcional de Comida');
assert(docParcial.body.includes('50,00%') && docParcial.body.includes('30,00%') && docParcial.body.includes('20,00%'), 'Imprime porcentajes exactos en tabla y leyenda');
assert(docParcial.body.includes('100,00%'), 'Fila TOTAL imprime 100,00%');
assert(docParcial.body.includes('950.000,00') || docParcial.body.includes('Bs 950.000,00'), 'Incluye equivalencia en Bolívares');
assert(!docParcial.body.includes('Desglose por cargo en cada empresa'), 'Modo resumido no incluye subtablas por cargo');

// 3. Ocultar empresas en $0,00 + modo Detallado + membrete Golden Touch
const docDet = C.construirReporteConsolidadoEmpresasPdf({
  periodo,
  empresaPeriodo: 'SOS LA GUAIRA',
  gruposDisponibles: grupos,
  selectedIds: new Set(['carbozulia', 'alimentacion', 'trituradora', 'plantilla']),
  tasaPeriodo: 950,
  totalPeriodoUsd: 1450,
  criterio: 'grupos',
  opciones: {
    modo: 'detallado',
    ocultarEnCero: true,
    empresaMembrete: 'golden',
    orden: 'alfabetico',
  },
});

assert(docDet.gruposIncluidos.length === 2, `Con ocultarEnCero deben quedar 2 grupos, llegaron ${docDet.gruposIncluidos.length}`);
assert(docDet.gruposIncluidos[0].id === 'carbozulia' && docDet.gruposIncluidos[1].id === 'plantilla', 'Orden alfabético A→Z funciona');
assert(docDet.logos.golden === true, 'Membrete Golden Touch activa logo Golden');
assert(docDet.body.includes('GOLDEN TOUCH 1127 C.A.'), 'Banner de empresa muestra Golden Touch');
assert(docDet.body.includes('Desglose por cargo en cada empresa'), 'Modo detallado incluye subtablas por cargo');
assert(docDet.body.includes('OPERADOR') && docDet.body.includes('ANALISTA'), 'Subtablas detalladas muestran cargos');
assert(docDet.body.includes('Devengado ($)') && docDet.body.includes('Bonos ($)') && docDet.body.includes('Deducc. ($)'), 'Modo detallado muestra columnas de cálculo');

// 4. Criterio por empresa de ficha (`payroll_company`)
const gruposEmpFicha = C.construirGruposConsolidadoNomina({
  items,
  mode: 'dia',
  status: 'borrador',
  criterio: 'empresa_ficha',
  gruposConfig,
  statusById,
  statusLoaded: true,
  grupoById,
  empresaDe,
  cargoOf,
});

assert(gruposEmpFicha.length === 4, `Esperadas 4 empresas de ficha, llegaron ${gruposEmpFicha.length}`);
const sumaEmpFicha = gruposEmpFicha.reduce((s, g) => s + g.totalUsd, 0);
assert(sumaEmpFicha === 1450, `Suma por empresa de ficha cuadra en $1450, llegó ${sumaEmpFicha}`);

// 5. Selección vacía devuelve estado vacío controlado sin crashear
const docVacio = C.construirReporteConsolidadoEmpresasPdf({
  periodo,
  empresaPeriodo: 'SOS LA GUAIRA',
  gruposDisponibles: grupos,
  selectedIds: new Set(),
  tasaPeriodo: null,
  criterio: 'grupos',
});
assert(docVacio.totalGeneralUsd === 0 && docVacio.body.includes('No hay empresas seleccionadas'), 'Selección vacía manejada limpiamente');

// 6. Verificación de cableado en PagoPersonalScreen.tsx (botonera simétrica + botón nuevo + modal)
const screenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(screenSrc.includes('📊 Consolidado empresas'), 'Botón «📊 Consolidado empresas» presente en PagoPersonalScreen');
assert(screenSrc.includes('consolidadoModalOpen'), 'Modal del consolidado cableado en PagoPersonalScreen');
assert(screenSrc.includes('minHeight: 42'), 'Botones de acción configurados con altura simétrica uniforme');
assert(screenSrc.includes('📄 PDF Resumido') && screenSrc.includes('📋 PDF Detallado'), 'Opciones PDF Resumido y PDF Detallado presentes en el modal');

console.log(`Resultado: ${ok} ok, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
