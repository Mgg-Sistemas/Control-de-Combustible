/*
 * PRUEBA — Evita mostrar como «Autorizó: X» a quien solo creó, editó o reabrió
 * una cuenta / compra de contado que sigue en Estado: pendiente (caso real CD-0223).
 *
 *   node scripts/test-autorizacion-cxp-pendiente.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

// Cargar src/lib/cuentasPago.ts (stubbing only unrelated relative imports if any)
const cache = new Map();
function loadTs(relPath) {
  const abs = path.resolve(ROOT, relPath);
  if (cache.has(abs)) return cache.get(abs).exports;
  if (!fs.existsSync(abs)) return {};
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  cache.set(abs, mod);
  const localReq = (spec) => {
    if (!spec.startsWith('.')) return {};
    const target = path.resolve(path.dirname(abs), spec.endsWith('.ts') ? spec : `${spec}.ts`);
    if (fs.existsSync(target)) return loadTs(path.relative(ROOT, target));
    return {};
  };
  new Function('exports', 'module', 'require', out)(mod.exports, mod, localReq);
  return mod.exports;
}

const { extraerAprobacionCxp, autorAprobadoCxp, fechaAprobadaCxp } = loadTs('src/lib/cuentasPago.ts');

let okCount = 0;
let failCount = 0;
function ok(nombre, cond, detalle = '') {
  if (cond) {
    okCount++;
    console.log(`  ✅ ${nombre}`);
  } else {
    failCount++;
    console.error(`  ❌ ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  }
}

// 1) Caso real CD-0223: tag con Estado: pendiente | Por: Gabriela Gonzalez
const notaPendienteCd0223 =
  'CONVERTIDO DESDE REQ-0570\n[APROBADO_CXP: Estado: pendiente | Por: Gabriela Gonzalez | Id: 73aa2109-955a-46c0-ab78-bddb37203ceb | Fecha: 2026-12-26T13:05:58.556Z]';
const apPend = extraerAprobacionCxp(notaPendienteCd0223);
ok('extraerAprobacionCxp lee estado pendiente de CD-0223', apPend?.estado === 'pendiente');
ok('autorAprobadoCxp devuelve null cuando estado es pendiente (no culpa a Gabriela Gonzalez)', autorAprobadoCxp(apPend) === null, String(autorAprobadoCxp(apPend)));
ok('fechaAprobadaCxp devuelve null cuando estado es pendiente', fechaAprobadaCxp(apPend) === null, String(fechaAprobadaCxp(apPend)));

// 2) Caso real aprobado: sí debe devolver autorizador y fecha
const notaAprobada =
  '[APROBADO_CXP: Estado: aprobado | Por: JESUS LOZADA | Id: abc | Fecha: 2026-12-26T13:10:00.000Z]';
const apOk = extraerAprobacionCxp(notaAprobada);
ok('autorAprobadoCxp devuelve nombre cuando estado es aprobado', autorAprobadoCxp(apOk) === 'JESUS LOZADA');
ok('fechaAprobadaCxp devuelve fecha cuando estado es aprobado', fechaAprobadaCxp(apOk) === '2026-12-26T13:10:00.000Z');
ok('autorAprobadoCxp maneja null/undefined sin error', autorAprobadoCxp(null) === null && autorAprobadoCxp(undefined) === null);

// 3) ComprasScreen no guarda autorCd cuando estado es pendiente
const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
ok(
  'ComprasScreen solo guarda aprobadoPor cuando yaRevisada es true',
  /aprobadoPor:\s*yaRevisada\s*\?\s*autorCd\s*:\s*null/.test(comprasSrc),
);
ok(
  'ComprasScreen solo guarda revisadoPor cuando yaRevisada es true',
  /revisadoPor:\s*yaRevisada\s*\?\s*autorCd\s*:\s*null/.test(comprasSrc),
);

// 4) CuentasScreen usa autorAprobadoCxp en mensaje de WhatsApp, firma y tarjeta
const cuentasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
ok(
  'CuentasScreen usa autorAprobadoCxp en datosMensajeDe',
  cuentasSrc.includes('t?.aprobadoGerenciaPor || autorAprobadoCxp(c.aprobacionInfo)'),
);
ok(
  'CuentasScreen ya no usa c.aprobacionInfo?.aprobadoPor directo sin chequear estado',
  !cuentasSrc.includes('c.aprobacionInfo?.aprobadoPor'),
);

console.log(`\nResultado: ${okCount} ok · ${failCount} fail`);
if (failCount > 0) process.exit(1);
