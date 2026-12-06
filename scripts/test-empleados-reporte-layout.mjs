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
  m.require = (id) => {
    if (id.startsWith('.')) {
      const cand = path.resolve(path.dirname(abs), `${id}.ts`);
      if (fs.existsSync(cand)) return loadTs(cand);
    }
    return orig(id);
  };
  m._compile(out, abs);
  return m.exports;
}

const {
  REPORTE_EMPLEADOS_CSS,
  OPCIONES_REPORTE_EMPLEADOS_DEFECTO,
  cuerpoReporteEmpleados,
} = loadTs('src/lib/empleadosReporte.ts');

let okCount = 0;
let failCount = 0;
function ok(label, cond) {
  if (cond) { okCount++; console.log(`  ✓ ${label}`); }
  else { failCount++; console.error(`  ✗ ${label}`); }
}

console.log('📊 Probando layout vertical del Reporte de Empleados...');

ok('.sec-grid está en bloque vertical (no lado a lado)', /\.sec-grid\{display:block;/.test(REPORTE_EMPLEADOS_CSS) && !/\.sec-grid\{display:flex/.test(REPORTE_EMPLEADOS_CSS));
ok('.sec-box ocupa el 100% del ancho', /\.sec-box\{width:100%;/.test(REPORTE_EMPLEADOS_CSS));
ok('h3.sec protege contra títulos huérfanos (break-after:avoid)', /h3\.sec\{[^}]*break-after:avoid/.test(REPORTE_EMPLEADOS_CSS));
ok('thead se repite y tr no se parte entre páginas', REPORTE_EMPLEADOS_CSS.includes('thead{display:table-header-group}') && REPORTE_EMPLEADOS_CSS.includes('tr{page-break-inside:avoid;break-inside:avoid}'));
ok('.tile se reparte proporcionalmente a lo ancho', /\.tile\{flex:1 1 130px;/.test(REPORTE_EMPLEADOS_CSS));

const empleados = [
  { id: '1', first_name: 'Ana', last_name: 'Muestra', cedula: 'V-00000001', cargo: 'ANALISTA ADMINISTRATIVO', department: 'ADMINISTRATIVO', active: true, salario_mensual: 800 },
  { id: '2', first_name: 'Luis', last_name: 'Muestra', cedula: 'V-00000002', cargo: 'COORDINADOR GENERAL', department: 'ADMINISTRATIVO', active: true, salario_mensual: 2000 },
];

// 1) Ambos resúmenes activos: Departamento sale antes que Cargo
const rAmbos = cuerpoReporteEmpleados({
  empleados,
  opciones: { ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, resumenCargo: true, resumenDepartamento: true, salarioMensual: true, firmas: true },
  firmantes: [{ nombre: 'Director', cargo: 'Gerente', cedula: 'V-00000099' }],
});
const idxDepto = rAmbos.body.indexOf('Resumen por departamento');
const idxCargo = rAmbos.body.indexOf('Resumen por cargo');
ok('con ambos resúmenes activos, Departamento aparece antes que Cargo', idxDepto > -1 && idxCargo > -1 && idxDepto < idxCargo);
ok('incluye bloque de firmas intacto', rAmbos.body.includes('firmas-wrap') && rAmbos.body.includes('Director'));

// 2) Solo Resumen por cargo (sin departamento)
const rSoloCargo = cuerpoReporteEmpleados({
  empleados,
  opciones: { ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, resumenCargo: true, resumenDepartamento: false },
});
ok('con solo Resumen por cargo activo, omite Departamento y renderiza Cargo', rSoloCargo.body.includes('Resumen por cargo') && !rSoloCargo.body.includes('Resumen por departamento'));

// 3) Solo Resumen por departamento (sin cargo)
const rSoloDepto = cuerpoReporteEmpleados({
  empleados,
  opciones: { ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, resumenCargo: false, resumenDepartamento: true },
});
ok('con solo Resumen por departamento activo, omite Cargo y renderiza Departamento', rSoloDepto.body.includes('Resumen por departamento') && !rSoloDepto.body.includes('Resumen por cargo'));

// 4) Muchas columnas (≥9) activa landscape automáticamente sin romper CSS
const rLandscape = cuerpoReporteEmpleados({
  empleados,
  opciones: {
    ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO,
    numeracion: true, empleado: true, cedula: true, rif: true, ficha: true,
    cargo: true, departamento: true, estado: true, telefono: true, salarioMensual: true,
  },
});
ok('con 9+ columnas activa orientación landscape conservando layout vertical', rLandscape.extraCss.includes('size: landscape') && rLandscape.extraCss.includes('.sec-grid{display:block;'));

// 5) Operadores con tarifa diurna y nocturna: Total Por Noche en Resumen por departamento y Mensual Nocturno
const operadores = [
  { id: 'op1', first_name: 'Operador', last_name: 'Uno', cedula: 'V-00000011', cargo: 'OPERADORES DE MAQUINARIA', department: 'OPERACIONES DE MAQUINARIA', active: true, precio_dia: 67.5, precio_noche: 75, precio_semana: 0 },
  { id: 'op2', first_name: 'Operador', last_name: 'Dos', cedula: 'V-00000012', cargo: 'OPERADORES DE MAQUINARIA', department: 'OPERACIONES DE MAQUINARIA', active: true, precio_dia: 67.5, precio_noche: 75, precio_semana: 0 },
];
const rOpDiaNoche = cuerpoReporteEmpleados({
  empleados: operadores,
  opciones: { ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, resumenDepartamento: true, resumenCargo: true, salarioDiario: true, salarioNocturno: true },
});
ok('Resumen por departamento incluye Total Por Día y Total Por Noche',
  rOpDiaNoche.body.includes('>Total Por Día</th>') && rOpDiaNoche.body.includes('>Total Por Noche</th>') && rOpDiaNoche.body.includes('$135,00') && rOpDiaNoche.body.includes('$150,00'));

const rOpMensual = cuerpoReporteEmpleados({
  empleados: operadores,
  opciones: { ...OPCIONES_REPORTE_EMPLEADOS_DEFECTO, resumenDepartamento: true, resumenCargo: true, salarioMensual: true },
});
ok('al filtrar a Mensual en operadores, muestra también Total Mensual Nocturno y Total Mensual (Noche)',
  rOpMensual.body.includes('Total Mensual Nocturno') && rOpMensual.body.includes('>Total Mensual (Noche)</th>') && rOpMensual.body.includes('$3.780,00') && rOpMensual.body.includes('$4.200,00'));

ok('en personal sin tarifa nocturna NO agrega columnas nocturnas',
  !rAmbos.body.includes('Total Mensual Nocturno') && !rAmbos.body.includes('Total Mensual (Noche)'));

console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)`);
if (failCount > 0) process.exit(1);
