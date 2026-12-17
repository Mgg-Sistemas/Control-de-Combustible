// Pruebas unitarias del filtro de asistencia efectiva en Empleados (17-dic-2026).
// Ejecutar: node scripts/test-empleados-asistencia-filtro.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    console,
    Map,
    Set,
    String,
    Array,
    Object,
    Boolean,
    RegExp,
  });
  return mod.exports;
}

const F = loadTs('src/lib/empleadosAsistenciaFiltro.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

check('normalizarCedulaAsistencia extrae solo dígitos',
  F.normalizarCedulaAsistencia('V-12.345.678') === '12345678' && F.normalizarCedulaAsistencia(null) === '',
);

const indice = F.construirIndiceAsistenciaEfectiva({
  attendanceRows: [
    { employee_id: 'e1', work_date: '2026-12-01' },
    { employee_id: 'e1', work_date: '2026-12-01' }, // entrada + salida mismo día = 1 día
    { employee_id: 'e1', work_date: '2026-12-02' },
  ],
  assignmentRows: [
    { cedula: 'V-12.345.678', work_date: '2026-12-02' }, // mismo día que attendance -> no duplica
    { cedula: '12345678', work_date: '2026-12-03' },
    { cedula: '99887766', work_date: '2026-12-05' },
  ],
});

const empleados = [
  { id: 'e1', cedula: '12345678' },    // 3 días únicos (01, 02, 03)
  { id: 'e2', cedula: 'V-99.887.766' }, // 1 día por operator_assignments (05)
  { id: 'e3', cedula: '55555555' },     // 0 días -> excluido
];

check('diasTrabajadosEmpleado une attendance y operator_assignments sin duplicar el mismo día',
  F.diasTrabajadosEmpleado(empleados[0], indice) === 3 &&
  F.diasTrabajadosEmpleado(empleados[1], indice) === 1 &&
  F.diasTrabajadosEmpleado(empleados[2], indice) === 0,
);

const filtrados = F.filtrarEmpleadosAsistenciaEfectiva(empleados, indice);
check('filtrarEmpleadosAsistenciaEfectiva excluye activos sin asistencias/jornadas',
  filtrados.map((x) => x.id).join(',') === 'e1,e2',
  JSON.stringify(filtrados.map((x) => x.id)),
);

check('etiquetaFiltroAsistenciaEfectiva formatea rango correctamente e invierte si viene al revés',
  F.etiquetaFiltroAsistenciaEfectiva(true, '2026-12-17', '2026-12-01') === 'Solo con asistencia efectiva (01/12/2026 al 17/12/2026)' &&
  F.etiquetaFiltroAsistenciaEfectiva(false, '2026-12-01', '2026-12-17') === null,
);

console.log(`test-empleados-asistencia-filtro: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
