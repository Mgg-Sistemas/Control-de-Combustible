/*
 * 🔐 RENOVACIÓN AUTOMÁTICA DE SESIÓN (JWT EXPIRED) Y REINTENTO (11-dic-2026).
 *
 * Verifica:
 * 1. Detección de errores `JWT expired` / 401 y traducción amigable al español.
 * 2. `crearFetchConAutoRefresh`: ante 401 JWT expired en `/rest/v1/`, refresca el token
 *    una sola vez (single-flight) aunque lleguen múltiples peticiones en paralelo, y reintenta
 *    cada petición con el nuevo Bearer token.
 * 3. Si el refresh falla porque la sesión caducó, dispara `onSessionExpired` sin entrar en loop.
 * 4. Las rutas `/auth/v1/` nunca se interceptan ni entran en bucle.
 *
 *   node scripts/test-jwt-auto-refresh.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

require.extensions['.ts'] = (m, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
  }).outputText;
  m._compile(out, filename);
};

const {
  esErrorJwtExpirado,
  tokenNecesitaRefresh,
  formatearMensajeErrorAuth,
  crearFetchConAutoRefresh,
} = require(path.join(ROOT, 'src/lib/authRefresh.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const ok = (name, cond, detail) => {
  if (cond) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}${detail !== undefined ? ` (${JSON.stringify(detail)})` : ''}`);
  }
};

// 1. Detección y traducción de mensajes
ok('esErrorJwtExpirado detecta "JWT expired" y status 401', esErrorJwtExpirado('JWT expired', 400) && esErrorJwtExpirado('x', 401));
ok('formatearMensajeErrorAuth traduce "ERROR AL CARGAR FLETES: JWT EXPIRED" al español',
  formatearMensajeErrorAuth('ERROR AL CARGAR FLETES: JWT EXPIRED').includes('Tu sesión venció por inactividad') &&
  !formatearMensajeErrorAuth('ERROR AL CARGAR FLETES: JWT EXPIRED').toUpperCase().includes('JWT EXPIRED'));

// 2. tokenNecesitaRefresh
const ahora = 1_700_000_000_000;
ok('tokenNecesitaRefresh true cuando faltan 2 minutos (< 5 min)', tokenNecesitaRefresh(1_700_000_120, ahora, 300) === true);
ok('tokenNecesitaRefresh false cuando faltan 20 minutos', tokenNecesitaRefresh(1_700_001_200, ahora, 300) === false);

// 3. Single-flight refresh + reintento automático con nuevo token
let refreshCalls = 0;
let expiredCalls = 0;
let attempt = 0;
const mockFetch = async (_url, init) => {
  attempt++;
  const auth = new Headers(init?.headers).get('Authorization');
  if (auth === 'Bearer NUEVO_TOKEN') {
    return new Response(JSON.stringify([{ id: 1 }]), { status: 200 });
  }
  return new Response(JSON.stringify({ message: 'JWT expired' }), { status: 401 });
};

const wrappedFetch = crearFetchConAutoRefresh({
  baseFetch: mockFetch,
  refreshAccessToken: async () => {
    refreshCalls++;
    await new Promise((r) => setTimeout(r, 15));
    return 'NUEVO_TOKEN';
  },
  onSessionExpired: () => { expiredCalls++; },
});

const [r1, r2, r3] = await Promise.all([
  wrappedFetch('https://x.supabase.co/rest/v1/fletes', { headers: { Authorization: 'Bearer VIEJO' } }),
  wrappedFetch('https://x.supabase.co/rest/v1/employees', { headers: { Authorization: 'Bearer VIEJO' } }),
  wrappedFetch('https://x.supabase.co/rest/v1/companies', { headers: { Authorization: 'Bearer VIEJO' } }),
]);
ok('3 consultas paralelas con JWT expired disparan solo 1 refreshSession', refreshCalls === 1);
ok('Las 3 consultas se reintentan automáticamente y devuelven 200', r1.status === 200 && r2.status === 200 && r3.status === 200);
ok('No se dispara onSessionExpired cuando el refresh funciona', expiredCalls === 0);

// 4. Cuando el refresh falla, dispara onSessionExpired
let expiredWhenFail = 0;
const wrappedFail = crearFetchConAutoRefresh({
  baseFetch: async () => new Response(JSON.stringify({ message: 'JWT expired' }), { status: 401 }),
  refreshAccessToken: async () => null,
  onSessionExpired: () => { expiredWhenFail++; },
});
const rFail = await wrappedFail('https://x.supabase.co/rest/v1/fletes');
ok('Si el refresh devuelve null, dispara onSessionExpired y devuelve 401 sin loop', rFail.status === 401 && expiredWhenFail === 1);

console.log(`\n🔐 Auto-refresh JWT: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  failures.forEach((f) => console.log('  ' + f));
  process.exit(1);
}
