// Prueba unitaria: Pestaña «🚫 Inactivos» (Apartado de Inactivos) dentro de Control de Pago a Personal.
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

const A = cargarTs('src/lib/nominaApartadoInactivos.ts');
const G = cargarTs('src/lib/nominaGrupos.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const rows = [
  { id: 'e1', first_name: 'CARLOS', last_name: 'PÉREZ', cedula: '111', cargo: 'SEGURIDAD', department: 'SEGURIDAD', status: 'inactivo', payroll_company_name: 'SOS LA GUAIRA' },
  { id: 'e2', first_name: 'ANA', last_name: 'GÓMEZ', cedula: '222', cargo: 'OPERADOR', department: 'OPERACIONES', status: 'suspendido', payroll_company_name: 'CARBOZULIA' },
  { id: 'e3', first_name: 'LUIS', last_name: 'TORRES', cedula: '333', cargo: 'ANALISTA', department: 'ADMINISTRACION', status: 'inactivo', payroll_company_name: 'GOLDEN TOUCH 1127 C.A.' },
  { id: 'e4', first_name: 'MARÍA', last_name: 'ACTIVA', cedula: '444', cargo: 'ANALISTA', department: 'ADMINISTRACION', status: 'activo', payroll_company_name: 'SOS LA GUAIRA' },
  { id: 'e5', first_name: 'PEDRO', last_name: 'OTRO', cedula: '555', cargo: 'ANALISTA', department: 'ADMINISTRACION', status: 'otro', payroll_company_name: 'SOS LA GUAIRA' },
];

// 1. extraerCatalogoInactivos usa la misma regla que Empleados (esInactivoEstado: excluye activo y otro)
const inactivos = A.extraerCatalogoInactivos(rows);
assert(inactivos.length === 3, `Debe extraer exactamente 3 inactivos/suspendidos, obtuvo ${inactivos.length}`);
assert(inactivos[0].id === 'e2' && inactivos[1].id === 'e1' && inactivos[2].id === 'e3', 'Debe ordenar A→Z por nombre completo');

// 2. Resumen por grupo de origen + conteo en período
const enPeriodo = new Set(['e1']);
const res = A.resumirApartadoInactivos({
  inactivos,
  gruposConfig: G.DEFAULT_GRUPOS_APARTADOS,
  enPeriodoEmployeeIds: enPeriodo,
  deptoDeEmpleado: (e) => e.department || 'Sin departamento',
});
assert(res.total === 3 && res.enPeriodo === 1, 'Total=3 y enPeriodo=1');
assert(res.porGrupo.seguridad === 1 && res.porGrupo.carbozulia === 1 && res.sinGrupo === 1, 'Debe clasificar 1 Seguridad, 1 Carbozulia y 1 Plantilla general');

// 3. Filtrado por subgrupo, empresa, búsqueda y separación enPeriodo vs fueraDePeriodo
const fTodos = A.filtrarCatalogoInactivos({
  inactivos,
  grupoDeId: res.grupoDeId,
  inactivoGrupoSel: 'todos',
  enPeriodoEmployeeIds: enPeriodo,
  empresaSel: new Set(),
  deptoSel: new Set(),
  cargoSel: new Set(),
  query: '',
  cargoOf: (c) => String(c || 'SIN CARGO'),
  deptoDeEmpleado: (e) => e.department || 'Sin departamento',
});
assert(fTodos.enPeriodoIds.has('e1') && fTodos.enPeriodoIds.size === 1, 'Debe separar e1 en enPeriodoIds');
assert(fTodos.fueraDePeriodo.length === 2, 'Debe dejar 2 fueraDePeriodo');

const fGolden = A.filtrarCatalogoInactivos({
  inactivos,
  grupoDeId: res.grupoDeId,
  inactivoGrupoSel: 'todos',
  enPeriodoEmployeeIds: enPeriodo,
  empresaSel: new Set(['GOLDEN TOUCH 1127 C.A.']),
  deptoSel: new Set(),
  cargoSel: new Set(),
  query: '',
  cargoOf: (c) => String(c || 'SIN CARGO'),
  deptoDeEmpleado: (e) => e.department || 'Sin departamento',
});
assert(fGolden.todosFiltrados.length === 1 && fGolden.todosFiltrados[0].id === 'e3', 'Filtro por empresa debe devolver solo e3');

const fSubGrupo = A.filtrarCatalogoInactivos({
  inactivos,
  grupoDeId: res.grupoDeId,
  inactivoGrupoSel: 'carbozulia',
  enPeriodoEmployeeIds: enPeriodo,
  empresaSel: new Set(),
  deptoSel: new Set(),
  cargoSel: new Set(),
  query: '',
  cargoOf: (c) => String(c || 'SIN CARGO'),
  deptoDeEmpleado: (e) => e.department || 'Sin departamento',
});
assert(fSubGrupo.todosFiltrados.length === 1 && fSubGrupo.todosFiltrados[0].id === 'e2', 'Subfiltro Carbozulia debe devolver solo e2');

const fBusqueda = A.filtrarCatalogoInactivos({
  inactivos,
  grupoDeId: res.grupoDeId,
  inactivoGrupoSel: 'todos',
  enPeriodoEmployeeIds: enPeriodo,
  empresaSel: new Set(),
  deptoSel: new Set(),
  cargoSel: new Set(),
  query: '333',
  cargoOf: (c) => String(c || 'SIN CARGO'),
  deptoDeEmpleado: (e) => e.department || 'Sin departamento',
});
assert(fBusqueda.todosFiltrados.length === 1 && fBusqueda.todosFiltrados[0].id === 'e3', 'Búsqueda por cédula debe devolver e3');

// 4. Integración en PagoPersonalScreen.tsx
const src = fs.readFileSync(path.resolve('src/screens/PagoPersonalScreen.tsx'), 'utf8');
assert(src.includes('🚫 Inactivos ·'), 'Debe mostrar la pastilla roja «🚫 Inactivos · N»');
assert(src.includes('Apartado de Inactivos'), 'Debe incluir banner de Apartado de Inactivos');
assert(src.includes('＋ Incluir en período'), 'Debe ofrecer botón directo para incluir inactivo en el período');
assert(src.includes('extraerCatalogoInactivos') && src.includes('filtrarCatalogoInactivos'), 'Debe usar los helpers puros de nominaApartadoInactivos');

console.log(`test-nomina-apartado-inactivos-periodo: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
