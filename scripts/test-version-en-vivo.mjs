// 🧪 Pruebas unitarias del banner «🚀 Versión en vivo» en Auditoría (30-dic-2026).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-version-en-vivo-'));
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

console.log('\n🚀 Probando «Versión en vivo» (src/lib/version.ts + CI + AuditScreen):\n');

// 1. Formateo de fecha en hora Caracas (DD-MM-AAAA HH:mm)
const f1 = V.formatearFechaVersionCaracas('2026-12-30T16:23:39Z');
ok('formatearFechaVersionCaracas convierte UTC a Caracas (12:23)', f1 === '30-12-2026 12:23', f1);

const f2 = V.formatearFechaVersionCaracas('2026-12-30T04:05:00Z');
ok('formatearFechaVersionCaracas maneja medianoche como 00:05 y no 24:05', f2 === '30-12-2026 00:05', f2);

ok('formatearFechaVersionCaracas devuelve "" ante fecha inválida o vacía',
  V.formatearFechaVersionCaracas('') === '' &&
  V.formatearFechaVersionCaracas('no-es-fecha') === '');

// 2. obtenerVersionEnVivo
ok('obtenerVersionEnVivo devuelve null en dev sin hash ni título',
  V.obtenerVersionEnVivo({ buildId: 'dev', hash: '', titulo: '' }) === null);

const info = V.obtenerVersionEnVivo({
  hash: '4cf35eb0',
  autor: 'Mgg-Sistemas',
  titulo: 'retenciones: prueba',
  fechaIso: '2026-12-30T16:23:39Z',
});
ok('obtenerVersionEnVivo devuelve todos los campos con fechaFmt Caracas',
  Boolean(info) &&
  info.hash === '4cf35eb0' &&
  info.autor === 'Mgg-Sistemas' &&
  info.titulo === 'retenciones: prueba' &&
  info.fechaIso === '2026-12-30T16:23:39Z' &&
  info.fechaFmt === '30-12-2026 12:23',
  JSON.stringify(info));

const fallback = V.obtenerVersionEnVivo({
  buildId: 'abcdef1234567890',
  hash: '',
  autor: '',
  titulo: '',
  fechaIso: '',
});
ok('obtenerVersionEnVivo usa buildId truncado a 8 chars como fallback si hash está vacío',
  Boolean(fallback) && fallback.hash === 'abcdef12',
  JSON.stringify(fallback));

// 3. Candados estáticos
const versionSrc = fs.readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8');
ok('version.ts usa accesos literales process.env.EXPO_PUBLIC_COMMIT_*',
  versionSrc.includes('process.env.EXPO_PUBLIC_COMMIT_HASH') &&
  versionSrc.includes('process.env.EXPO_PUBLIC_COMMIT_AUTHOR') &&
  versionSrc.includes('process.env.EXPO_PUBLIC_COMMIT_TITLE') &&
  versionSrc.includes('process.env.EXPO_PUBLIC_COMMIT_DATE'));

const ymlSrc = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-web.yml'), 'utf8');
ok('deploy-web.yml usa fetch-depth: 10 y filtra github-actions[bot]',
  ymlSrc.includes('fetch-depth: 10') &&
  ymlSrc.includes('github-actions[bot]') &&
  ymlSrc.includes('EXPO_PUBLIC_COMMIT_HASH=') &&
  ymlSrc.includes('EXPO_PUBLIC_COMMIT_AUTHOR') &&
  ymlSrc.includes('EXPO_PUBLIC_COMMIT_TITLE') &&
  ymlSrc.includes('EXPO_PUBLIC_COMMIT_DATE='));

const deployMjsSrc = fs.readFileSync(path.join(ROOT, 'scripts/deploy.mjs'), 'utf8');
ok('scripts/deploy.mjs inyecta EXPO_PUBLIC_COMMIT_HASH y metadatos',
  deployMjsSrc.includes('EXPO_PUBLIC_COMMIT_HASH') &&
  deployMjsSrc.includes('EXPO_PUBLIC_COMMIT_AUTHOR') &&
  deployMjsSrc.includes('EXPO_PUBLIC_COMMIT_TITLE') &&
  deployMjsSrc.includes('EXPO_PUBLIC_COMMIT_DATE'));

const auditSrc = fs.readFileSync(path.join(ROOT, 'src/screens/AuditScreen.tsx'), 'utf8');
const bannerUsos = (auditSrc.match(/\{versionEnVivoBanner\}/g) || []).length;
ok('AuditScreen muestra 🚀 Versión en vivo en ambas pestañas (Bitácora y Usuarios)',
  auditSrc.includes('🚀 Versión en vivo') && bannerUsos === 2,
  `usos=${bannerUsos}`);

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
