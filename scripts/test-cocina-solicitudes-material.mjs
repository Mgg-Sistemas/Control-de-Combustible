// Prueba unitaria: Acceso puntual a «Solicitud de material y repuestos» para usuarios con rol cocina.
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

const CP = cargarTs('src/lib/cocinaPermisos.ts');
const P = cargarTs('src/lib/permissions.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

// 1. Regla base del rol cocina: sin permiso explícito queda CERRADO ('none')
assert(CP.nivelSolicitudesMaterialParaCocina({ role: 'cocina' }) === 'none', 'Rol cocina sin permiso explícito debe quedar en none');
assert(CP.cocinaPuedeVerSolicitudesMaterial({ role: 'cocina' }) === false, 'Rol cocina sin permiso explícito NO debe ver Solicitudes');

// 2. Permiso puntual a Niliani (rol cocina + escritura/lectura/full en solicitudes_material)
assert(CP.nivelSolicitudesMaterialParaCocina({ role: 'cocina', explicit: 'escritura' }) === 'escritura', 'Cocina con permiso explícito escritura debe devolver escritura');
assert(CP.cocinaPuedeVerSolicitudesMaterial({ role: 'cocina', explicit: 'escritura' }) === true, 'Cocina con permiso explícito escritura SÍ ve Solicitudes');
assert(CP.cocinaPuedeVerSolicitudesMaterial({ role: 'cocina', explicit: 'lectura' }) === true, 'Cocina con permiso explícito lectura SÍ ve Solicitudes');
assert(CP.cocinaPuedeVerSolicitudesMaterial({ role: 'cocina', explicit: 'full' }) === true, 'Cocina con permiso explícito full SÍ ve Solicitudes');

// 3. Revocar permiso explícitamente ('none') gana sobre ficha del rol
assert(
  CP.cocinaPuedeVerSolicitudesMaterial({
    role: 'cocina',
    explicit: 'none',
    roleTemplate: { modules: { solicitudes_material: 'escritura' }, vista_telefono: 'auto' },
  }) === false,
  'Explícito none debe revocar incluso si la ficha de rol cocina lo tuviera',
);

// 4. Otros roles NO se alteran (devuelve null para dejar correr la matriz normal)
for (const r of ['admin', 'supervisor', 'analista', 'operador', 'conductor', 'coordinador_patio']) {
  assert(CP.nivelSolicitudesMaterialParaCocina({ role: r }) === null, `Rol ${r} debe devolver null (sin afectar regla normal)`);
  assert(CP.cocinaPuedeVerSolicitudesMaterial({ role: r, explicit: 'escritura' }) === false, `canCocinaSolicitudes solo aplica a rol cocina (no ${r})`);
}

// 5. En Usuarios: para rol cocina, solicitudes_material muestra 'none' por defecto; para otros conserva defaultLevel
assert(
  CP.defaultLevelParaRolEnUsuarios('cocina', 'solicitudes_material', P.defaultLevel('solicitudes_material')) === 'none',
  'En Usuarios, cocina debe ver solicitudes_material en none por defecto',
);
assert(
  CP.defaultLevelParaRolEnUsuarios('analista', 'solicitudes_material', P.defaultLevel('solicitudes_material')) === 'escritura',
  'En Usuarios, analista conserva escritura por defecto',
);

// 6. Integración en AuthContext, Navegación y Pantallas
const authSrc = fs.readFileSync(path.resolve('src/context/AuthContext.tsx'), 'utf8');
assert(authSrc.includes('canCocinaSolicitudes') && authSrc.includes('nivelSolicitudesMaterialParaCocina'), 'AuthContext debe exponer canCocinaSolicitudes y aplicar nivelSolicitudesMaterialParaCocina');

const navSrc = fs.readFileSync(path.resolve('src/navigation/index.tsx'), 'utf8');
assert(navSrc.includes('canCocinaSolicitudes ? (') && navSrc.includes('name="SolicitudMaterial"'), 'CocinaStack debe montar SolicitudMaterial solo cuando canCocinaSolicitudes es true');
assert(navSrc.includes("SolicitudMaterial: 'solicitud-material'"), 'TREE_LINKING.cocina debe incluir solicitud-material');
assert(navSrc.includes("if (role === 'cocina' && !appRole)"), 'HeaderHomeButton debe volver a CocinaHome para rol cocina');

const cocinaSrc = fs.readFileSync(path.resolve('src/screens/CocinaScreen.tsx'), 'utf8');
assert(cocinaSrc.includes('canCocinaSolicitudes') && cocinaSrc.includes("navigation.navigate('SolicitudMaterial')"), 'CocinaScreen debe mostrar acceso a SolicitudMaterial solo con canCocinaSolicitudes');

const comidaSrc = fs.readFileSync(path.resolve('src/screens/ComidaScreen.tsx'), 'utf8');
assert(comidaSrc.includes('<CocinaNavSwitcher active="comida"'), 'ComidaScreen debe incluir CocinaNavSwitcher');

const solSrc = fs.readFileSync(path.resolve('src/screens/SolicitudMaterialScreen.tsx'), 'utf8');
assert(solSrc.includes('<CocinaNavSwitcher active="solicitudes"'), 'SolicitudMaterialScreen debe incluir CocinaNavSwitcher');

const usersSrc = fs.readFileSync(path.resolve('src/screens/UsersScreen.tsx'), 'utf8');
assert(usersSrc.includes('defaultLevelParaRolEnUsuarios'), 'UsersScreen debe usar defaultLevelParaRolEnUsuarios');

console.log(`test-cocina-solicitudes-material: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
