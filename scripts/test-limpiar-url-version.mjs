// 🧪 Pruebas unitarias de limpieza de parámetros de cache-busting (?_v=..., ?v=<ts>) en URLs web (28-dic-2026).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-limpiar-url-'));
const src = fs
  .readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8')
  .replace(/import\s+\{\s*Platform\s*\}\s+from\s+['"]react-native['"];?/, "const Platform = { OS: 'web' };");

const out = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.ES2020,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;

const dest = path.join(TMP, 'version.mjs');
fs.writeFileSync(dest, out, 'utf8');
const V = await import(pathToFileURL(dest).href);

let okCount = 0;
let failCount = 0;
const ok = (name, cond, detail = '') => {
  if (cond) okCount++;
  else {
    failCount++;
    console.error(`  ✗ ${name}${detail ? ` (${detail})` : ''}`);
  }
};

console.log('\n🔗 Probando limpieza de URLs sin «?_v=...» (src/lib/version.ts):\n');

// 1. Casos básicos
ok('Elimina ?_v=... de /compras',
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras?_v=1798473027145') === '/compras');

ok('Elimina ?v=<timestamp> proveniente de ErrorBoundary',
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras?v=1798473027145') === '/compras');

ok('Elimina múltiples params temporales (_v, _t, _cb, _reload)',
  V.limpiarUrlCacheBust('https://soslaguaira.com/reportes?_v=111&_t=222&_cb=333&_reload=1') === '/reportes');

// 2. Preserva params legítimos y hash
ok('Preserva otros query params legítimos y el #hash',
  V.limpiarUrlCacheBust('https://soslaguaira.com/cocina?comida=emp-1&_v=1798473027145&login=1#resumen') === '/cocina?comida=emp-1&login=1#resumen');

ok('Preserva ?v=detalle cuando v no es timestamp numérico',
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras?v=detalle') === null);

ok('Elimina _v pero conserva ?v=detalle si ambos vienen juntos',
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras?v=detalle&_v=1798473027145') === '/compras?v=detalle');

ok('Devuelve null cuando la URL ya está limpia (evita llamadas innecesarias y bucles)',
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras') === null &&
  V.limpiarUrlCacheBust('https://soslaguaira.com/compras?empresa=gt#top') === null &&
  V.limpiarUrlCacheBust('') === null);

// 3. limpiarUrlCacheBustEnNavegador usando window simulado (sin reload)
let replaceCalls = 0;
let reloadCalls = 0;
let lastUrl = '';
const fakeWin = {
  location: {
    href: 'https://soslaguaira.com/compras?_v=1798473027145#lista',
    reload() { reloadCalls++; },
    replace() { reloadCalls++; },
  },
  history: {
    replaceState(_state, _title, url) {
      replaceCalls++;
      lastUrl = String(url);
      fakeWin.location.href = `https://soslaguaira.com${lastUrl}`;
    },
  },
};

const r1 = V.limpiarUrlCacheBustEnNavegador(fakeWin);
ok('Llama history.replaceState(null, "", "/compras#lista") una sola vez y sin reload',
  r1 === true && replaceCalls === 1 && lastUrl === '/compras#lista' && reloadCalls === 0);

const r2 = V.limpiarUrlCacheBustEnNavegador(fakeWin);
ok('Segunda llamada sobre URL ya limpia NO vuelve a llamar replaceState ni recargar',
  r2 === false && replaceCalls === 1 && reloadCalls === 0);

// Preserva history.state existente de React Navigation (botón Atrás/Adelante)
let savedState = null;
const fakeWinConEstado = {
  location: { href: 'https://soslaguaira.com/compras?_v=1798473027145' },
  history: {
    state: { navKey: 'compras-1' },
    replaceState(st, _t, url) {
      savedState = st;
      fakeWinConEstado.location.href = `https://soslaguaira.com${url}`;
    },
  },
};
const r3 = V.limpiarUrlCacheBustEnNavegador(fakeWinConEstado);
ok('Preserva history.state existente al limpiar la URL (no rompe Atrás/Adelante)',
  r3 === true && savedState?.navKey === 'compras-1' && fakeWinConEstado.location.href === 'https://soslaguaira.com/compras');

// 4. Comprobación estática: forceReloadLatest sigue usando _v para saltar caché
const rawVersion = fs.readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8');
ok('Mecanismo de recarga automática (forceReloadLatest) sigue usando _v intacto',
  rawVersion.includes("url.searchParams.set('_v', String(Date.now()));"));

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
