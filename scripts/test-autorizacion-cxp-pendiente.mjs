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

const {
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  autorAprobadoCxp,
  fechaAprobadaCxp,
  extraerRevisionContadoCxp,
  inyectarRevisionContadoCxpEnNota,
  autorRevisadoContadoCxp,
  fechaRevisadaContadoCxp,
} = loadTs('src/lib/cuentasPago.ts');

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

// 5) Caso real CD-0210: ambos tags en pendiente con Por: Gabriela Gonzalez
const notaPendienteCd0210 =
  'CONVERTIDO DESDE REQ-0499\n[REVISION_CONTADO_CXP: Estado: pendiente | Por: Gabriela Gonzalez | Id: 73aa2109-955a-46c0-ab78-bddb37203ceb | Fecha: 2026-12-21T22:06:39.527Z | Obs: Compra de contado CD-0210]\n[APROBADO_CXP: Estado: pendiente | Por: Gabriela Gonzalez | Id: 73aa2109-955a-46c0-ab78-bddb37203ceb | Fecha: 2026-12-21T22:06:39.527Z]';
const apCd0210 = extraerAprobacionCxp(notaPendienteCd0210);
const revCd0210 = extraerRevisionContadoCxp(notaPendienteCd0210);
ok('CD-0210: autorAprobadoCxp devuelve null en pendiente', autorAprobadoCxp(apCd0210) === null);
ok('CD-0210: fechaAprobadaCxp devuelve null en pendiente', fechaAprobadaCxp(apCd0210) === null);
ok('CD-0210: autorRevisadoContadoCxp devuelve null en pendiente', autorRevisadoContadoCxp(revCd0210) === null);
ok('CD-0210: fechaRevisadaContadoCxp devuelve null en pendiente', fechaRevisadaContadoCxp(revCd0210) === null);

// Caso revisado real sí devuelve autor y fecha
const revOk = extraerRevisionContadoCxp(
  '[REVISION_CONTADO_CXP: Estado: revisado | Por: JESUS LOZADA | Id: xyz | Fecha: 2026-12-29T15:00:00.000Z | Obs: OK]',
);
ok('autorRevisadoContadoCxp devuelve nombre en revisado', autorRevisadoContadoCxp(revOk) === 'JESUS LOZADA');
ok('fechaRevisadaContadoCxp devuelve fecha en revisado', fechaRevisadaContadoCxp(revOk) === '2026-12-29T15:00:00.000Z');

// 6) Inyectores jamás guardan nombre/Id cuando estado es pendiente
const notaInyAp = inyectarAprobacionCxpEnNota('base', {
  estado: 'pendiente',
  aprobadoPor: 'Gabriela Gonzalez',
  aprobadoPorId: '73aa2109',
  fecha: '2026-12-29T15:00:00.000Z',
});
ok('inyectarAprobacionCxpEnNota limpia Por/Id cuando estado=pendiente', !notaInyAp.includes('Gabriela Gonzalez') && !notaInyAp.includes('73aa2109'));
const notaInyRev = inyectarRevisionContadoCxpEnNota('base', {
  estado: 'pendiente',
  revisadoPor: 'Gabriela Gonzalez',
  revisadoPorId: '73aa2109',
  fecha: '2026-12-29T15:00:00.000Z',
  observacion: 'CD',
});
ok('inyectarRevisionContadoCxpEnNota limpia Por/Id cuando estado=pendiente', !notaInyRev.includes('Gabriela Gonzalez') && !notaInyRev.includes('73aa2109'));

// 7) CompraContadoAccionesBlock, ComprasScreen, ReporteCuentasModal, RequerimientoTab, requerimientoFlujo
const blockSrc = fs.readFileSync(path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');
ok(
  'CompraContadoAccionesBlock usa autorAprobadoCxp/autorRevisadoContadoCxp y no lee apEspejo?.aprobadoPor crudo',
  !blockSrc.includes('apEspejo?.aprobadoPor') &&
    !blockSrc.includes('revEspejo?.revisadoPor') &&
    !blockSrc.includes('apEspejo?.fecha') &&
    !blockSrc.includes('revEspejo?.fecha'),
);
ok(
  'ComprasScreen (exportarPdfCompraDirecta) no lee apCta?.aprobadoPor crudo',
  !comprasSrc.includes('apCta?.aprobadoPor') && !comprasSrc.includes('revCta?.revisadoPor'),
);
const repModalSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReporteCuentasModal.tsx'), 'utf8');
ok('ReporteCuentasModal no lee refAp?.aprobadoPor crudo', !repModalSrc.includes('refAp?.aprobadoPor'));
const reqTabSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
ok('RequerimientoTab no lee aprobacionCxp?.aprobadoPor crudo', !reqTabSrc.includes('aprobacionCxp?.aprobadoPor'));
const reqFlujoSrc = fs.readFileSync(path.join(ROOT, 'src/lib/requerimientoFlujo.ts'), 'utf8');
ok(
  'requerimientoFlujo solo muestra Autorizado por cuando apCxp?.estado === aprobado',
  reqFlujoSrc.includes("apCxp?.estado === 'aprobado' && apCxp?.aprobadoPor"),
);

console.log(`\nResultado: ${okCount} ok · ${failCount} fail`);
if (failCount > 0) process.exit(1);
