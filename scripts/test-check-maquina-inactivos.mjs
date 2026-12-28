// Prueba unitaria: Check «Ocultar inspectores inactivos / desincorporados» en CHECK MÁQUINA (PC y Teléfono).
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

const C = cargarTs('src/lib/checkMaquinaResumen.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const PLACEHOLDER = '00000000-0000-0000-0000-000000000001';

const inspectores = [
  { id: 'u-act', name: 'DANIEL PÉREZ' },
  { id: 'u-off', name: 'PEDRO APAGADO' },
  { id: 'u-arch', name: 'LUIS ARCHIVADO' },
  { id: 'u-del', name: 'MARIO BORRADO' },
  { id: 'u-desinc-ced', name: 'CARLOS DESINCORPORADO' },
  { id: 'u-desinc-nom', name: 'JOSÉ SUSPENDIDO' },
  { id: 'u-homonimo', name: 'JUAN PÉREZ' },
  { id: PLACEHOLDER, name: 'MAQUINAS FALTANTES' },
];

const perfiles = [
  { id: 'u-act', full_name: 'DANIEL PÉREZ', active: true, cedula: 'V-11.111.111', archivado_en: null },
  { id: 'u-off', full_name: 'PEDRO APAGADO', active: false, cedula: '22222222', archivado_en: null },
  { id: 'u-arch', full_name: 'LUIS ARCHIVADO', active: true, cedula: '33333333', archivado_en: '2026-12-01T10:00:00Z' },
  // u-del no existe en profiles
  { id: 'u-desinc-ced', full_name: 'CARLOS DESINCORPORADO', active: true, cedula: 'V-44.444.444', archivado_en: null },
  { id: 'u-desinc-nom', full_name: 'JOSÉ SUSPENDIDO', active: true, cedula: null, archivado_en: null },
  { id: 'u-homonimo', full_name: 'JUAN PÉREZ', active: true, cedula: null, archivado_en: null },
];

const empleados = [
  { first_name: 'DANIEL', last_name: 'PÉREZ', cedula: '11111111', status: 'activo' },
  { first_name: 'CARLOS', last_name: 'DESINCORPORADO', cedula: '44444444', status: 'inactivo' },
  { first_name: 'JOSE', last_name: 'SUSPENDIDO', cedula: '55555555', status: 'suspendido' },
  // Homónimo: uno inactivo viejo y uno activo nuevo → NO debe marcarse desincorporado
  { first_name: 'JUAN', last_name: 'PÉREZ', cedula: '66666661', status: 'inactivo' },
  { first_name: 'JUAN', last_name: 'PÉREZ', cedula: '66666662', status: 'activo' },
];

const inactivos = C.resolverInspectoresInactivos({
  inspectores,
  perfiles,
  empleados,
  placeholderId: PLACEHOLDER,
});

assert(!inactivos.has('u-act'), 'Inspector activo no debe marcarse inactivo');
assert(inactivos.get('u-off') === 'usuario_inactivo', 'Perfil active=false debe ser usuario_inactivo');
assert(inactivos.get('u-arch') === 'usuario_inactivo', 'Perfil archivado_en debe ser usuario_inactivo');
assert(inactivos.get('u-del') === 'usuario_inactivo', 'Perfil eliminado debe ser usuario_inactivo');
assert(inactivos.get('u-desinc-ced') === 'desincorporado', 'Empleado status=inactivo por cédula debe ser desincorporado');
assert(inactivos.get('u-desinc-nom') === 'desincorporado', 'Empleado status=suspendido por nombre normalizado debe ser desincorporado');
assert(!inactivos.has('u-homonimo'), 'Si existe empleado activo con el mismo nombre, no debe ocultarse por error');
assert(!inactivos.has(PLACEHOLDER), 'El placeholder MAQUINAS FALTANTES nunca debe marcarse inactivo');

// 2. Filtrado con check ON vs OFF
const conOcultar = C.filtrarInspectoresPorActividad(inspectores, true, inactivos);
assert(conOcultar.visibles.length === 3, `Con check ON deben quedar 3 visibles (activo, homónimo, placeholder), quedaron ${conOcultar.visibles.length}`);
assert(conOcultar.ocultos === 5 && conOcultar.totalInactivos === 5, 'Debe reportar 5 ocultos y 5 inactivos');

const sinOcultar = C.filtrarInspectoresPorActividad(inspectores, false, inactivos);
assert(sinOcultar.visibles.length === 8 && sinOcultar.ocultos === 0 && sinOcultar.totalInactivos === 5, 'Con check OFF debe mostrar los 8 y mantener totalInactivos=5');

// 3. Sin datos cargados todavía: nunca oculta a ciegas
const sinDatos = C.resolverInspectoresInactivos({ inspectores, perfiles: [], empleados: [] });
assert(sinDatos.size === 0, 'Sin perfiles ni empleados cargados no debe ocultar a nadie');

// 4. Etiquetas legibles
assert(C.etiquetaMotivoInactivo('desincorporado')?.includes('Desincorporado'), 'Etiqueta desincorporado');
assert(C.etiquetaMotivoInactivo('usuario_inactivo')?.includes('Inactivo'), 'Etiqueta usuario_inactivo');
assert(C.etiquetaMotivoInactivo(null) === null, 'Sin motivo devuelve null');

// 5. Integración en CheckMaquinaModal.tsx y SupervisorScreen.tsx
for (const file of ['src/components/CheckMaquinaModal.tsx', 'src/screens/SupervisorScreen.tsx']) {
  const src = fs.readFileSync(path.resolve(file), 'utf8');
  assert(src.includes('Ocultar inspectores inactivos / desincorporados'), `${file} debe mostrar el check de ocultar inactivos/desincorporados`);
  assert(src.includes('resolverInspectoresInactivos') && src.includes('filtrarInspectoresPorActividad'), `${file} debe usar el helper puro de checkMaquinaResumen`);
  assert(src.includes('cargarEstadoInspectoresParaCheck'), `${file} debe cargar estado de profiles y employees`);
}

console.log(`test-check-maquina-inactivos: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
