import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let pass = 0;
let fail = 0;
function check(label, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    console.error(`  ✗ ${label}\n    ${e.message}`);
  }
}

const eliminados = [
  'src/screens/GeodestaScreen.tsx',
  'src/screens/GeodestaProjectDetail.tsx',
  'src/screens/GeodestaInspections.tsx',
  'src/components/GeodestaMap.tsx',
  'src/components/Terrain3D.tsx',
  'src/lib/geodestaQueue.ts',
  'src/lib/tin.ts',
  'src/lib/geoexport.ts',
  'src/lib/volumes.ts',
  'src/screens/ObrasPublicasScreen.tsx',
  'src/screens/ObrasPublicasDashboardScreen.tsx',
  'src/components/ObrasPublicasAssignModal.tsx',
  'src/components/OpRemovidosModal.tsx',
  'src/lib/obrasPublicas.ts',
  'src/lib/obrasPublicasReport.ts',
  'src/lib/guides/obrasPublicasGuide.ts',
];

check('todos los archivos propios de Geodesta y Obras Públicas fueron eliminados', () => {
  for (const rel of eliminados) {
    assert.equal(fs.existsSync(path.join(root, rel)), false, `Aún existe ${rel}`);
  }
});

check('MoreScreen y permissions ya no exponen Geodesta ni Obras Públicas', () => {
  const more = fs.readFileSync(path.join(root, 'src/screens/MoreScreen.tsx'), 'utf8');
  const perm = fs.readFileSync(path.join(root, 'src/lib/permissions.ts'), 'utf8');
  assert.equal(/Geodesta|ObrasPublicasDashboard|obras_publicas/.test(more), false);
  assert.equal(/key:\s*'geodesta'/.test(perm), false);
});

check('navigation/index.tsx ya no monta rutas de Geodesta ni Obras Públicas', () => {
  const nav = fs.readFileSync(path.join(root, 'src/navigation/index.tsx'), 'utf8');
  assert.equal(/GeodestaScreen|ObrasPublicasScreen|ObrasPublicasTabs|esRolObrasPublicas/.test(nav), false);
});

check('EquiposScreen y GuardButton funcionan sin depender de Obras Públicas', () => {
  const eq = fs.readFileSync(path.join(root, 'src/screens/EquiposScreen.tsx'), 'utf8');
  const gb = fs.readFileSync(path.join(root, 'src/components/GuardButton.tsx'), 'utf8');
  assert.equal(/ObrasPublicasAssignModal|listOpAssignments|opAssignOpen/.test(eq), false);
  assert.equal(/listOpSupervisors/.test(gb), false);
  assert.match(gb, /Supervisor Obras Públicas/);
});

check('Caja y Margen de Ganancia siguen intactos por ahora', () => {
  assert.equal(fs.existsSync(path.join(root, 'src/screens/CajaScreen.tsx')), true);
  assert.equal(fs.existsSync(path.join(root, 'src/screens/MargenGananciaScreen.tsx')), true);
});

console.log(`test-quitar-geodesta-obras: ${pass} pasaron, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
