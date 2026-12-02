import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const leer = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

let pass = 0;
const ok = (msg, cond) => {
  assert.equal(Boolean(cond), true, msg);
  pass++;
};

// 1. Storage Image Transformations sigue apagado y sin otros usos
const fotoRemota = leer('src/lib/fotoRemota.ts');
ok('USAR_TRANSFORMADOR sigue apagado (false)', /export const USAR_TRANSFORMADOR = false;/.test(fotoRemota));

// 2. useTable: cooldown para focus/visibilitychange y verificación de pestaña visible
const useTable = leer('src/hooks/useTable.ts');
ok('useTable define WAKE_COOLDOWN_MS', /WAKE_COOLDOWN_MS/.test(useTable));
ok('useTable chequea !hidden() y cooldown en onWake', /if \(hidden\(\)\) return;/.test(useTable) && /lastFetchAt\.current/.test(useTable));

// 3. useRealtimeRefresh: pausa refetches cuando la pestaña está oculta y agrupa ráfagas
const useRealtime = leer('src/hooks/useRealtime.ts');
ok('useRealtime pausa cuando hidden() y guarda pendingWhileHidden', /pendingWhileHidden/.test(useRealtime) && /visibilitychange/.test(useRealtime));
ok('useRealtime usa debounce 1200 y maxWait 4000 por defecto', /debounceMs \?\? 1200/.test(useRealtime) && /maxWaitMs \?\? 4000/.test(useRealtime));

// 4. AuthContext: canal consolidado auth-sync y cooldown en latido
const auth = leer('src/context/AuthContext.tsx');
ok('AuthContext consolida perfil/permisos/ficha/cop en auth-sync', /const syncTopic = `auth-sync-\$\{uid\}`;/.test(auth));
ok('AuthContext aplica cooldown en latir()', /lastLatidoAt/.test(auth));

// 5. actividadUsuarios: LATIDO_MS de 5 min (< VENTANA_CONECTADO_MIN de 6 min)
const act = leer('src/lib/actividadUsuarios.ts');
ok('LATIDO_MS es 300_000 ms', /export const LATIDO_MS = 300_000;/.test(act));
ok('VENTANA_CONECTADO_MIN es 6 min', /export const VENTANA_CONECTADO_MIN = 6;/.test(act));

// 6. DashboardScreen: salta intervalos cuando la pestaña está oculta y usa useRealtimeRefresh con debounce 5000
const dash = leer('src/screens/DashboardScreen.tsx');
ok('DashboardScreen salta polling cuando visibilityState === hidden', (dash.match(/visibilityState === 'hidden'/g) || []).length >= 2);
ok('DashboardScreen usa useRealtimeRefresh con debounceMs: 5000', /useRealtimeRefresh\(/.test(dash) && /debounceMs:\s*5000/.test(dash) && !/rt-dashboard-counts/.test(dash));

console.log(`✅ test-optimizacion-logs-supabase: todas las verificaciones pasaron (${pass}/${pass}).`);
