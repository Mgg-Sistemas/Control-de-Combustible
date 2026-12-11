/*
 * 🏠 INICIO: SIN SPINNER COLGADO Y ACCESO DIRECTO A REGISTRO DE VIAJES (11-dic-2026).
 *
 * Verifica:
 * 1. `loadChart` en DashboardScreen tiene `try / catch` y limpia `chart` a `[]` si falla,
 *    evitando que "Jornadas Totales por Empresa" quede girando indefinidamente.
 * 2. Muestra el acceso directo "🚛 REGISTRO DE VIAJES DE CAMIONES" cuando `canSee('viajes_camiones')`.
 *
 *   node scripts/test-inicio-listeros.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/screens/DashboardScreen.tsx'), 'utf8');

let pass = 0;
let fail = 0;
const failures = [];
const ok = (name, cond) => { if (cond) pass++; else { fail++; failures.push(name); } };

ok('loadChart envuelto en try/catch y resetea setChart([]) si falla', /const loadChart = useCallback\(async[\s\S]*?try\s*\{[\s\S]*?\}\s*catch\s*\{\s*setChart\(\[\]\);\s*setChartTotal\(0\);/.test(src));
ok('DashboardScreen muestra acceso directo a ViajesCamiones si canSee("viajes_camiones")', src.includes("canSee('viajes_camiones')") && src.includes("screen: 'ViajesCamiones'"));

console.log(`\n🏠 Inicio / Listeros: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  failures.forEach((f) => console.log('  ✗ ' + f));
  process.exit(1);
}
