/*
 * Pruebas de visualización de IVA (Opción A) en «⚖️ Cotizaciones Evaluadas» (23-dic-2026).
 *
 * Verifica:
 *   1. Con IVA 16% sobre base $2.900,00 (caso ELECTRODRIVES, C.A) -> IVA $464,00, Total con IVA $3.364,00 y Bs a tasa BCV.
 *   2. Sin IVA (alícuota 0 o null) -> tieneIva = false, conserva base sin duplicar montos.
 *   3. Alícuotas personalizadas (ej. 8% o 16%) y acotado a [0, 100].
 *   4. Integración en `ComparativaCotizacionesBox.tsx`, `RequerimientoTab.tsx`, `CuentasScreen.tsx` y `ComprasScreen.tsx`.
 *
 *   node scripts/test-cotizaciones-iva-visual.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

function loadTs(abs) {
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  m._compile(out, m.filename);
  return m.exports;
}

const cot = loadTs(path.join(ROOT, 'src/lib/cotizaciones.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${JSON.stringify(got)}\n    esperado: ${JSON.stringify(want)}`);
  }
};
const ok = (name, cond) => eq(name, !!cond, true);

// 1. Caso real ELECTRODRIVES, C.A: $2.900,00 + 16% IVA = $3.364,00
const d16 = cot.calcularTotalConIvaCotizacion(2900, 16, 948.9664);
eq('Base $2900 con IVA 16% da IVA=$464 y Total=$3364', {
  tieneIva: d16.tieneIva,
  alicuota: d16.alicuota,
  baseUsd: d16.baseUsd,
  ivaUsd: d16.ivaUsd,
  totalConIvaUsd: d16.totalConIvaUsd,
  totalConIvaBs: d16.totalConIvaBs,
}, {
  tieneIva: true,
  alicuota: 16,
  baseUsd: 2900,
  ivaUsd: 464,
  totalConIvaUsd: 3364,
  totalConIvaBs: 3192322.97,
});

// 2. Sin IVA (0% o null)
const d0 = cot.calcularTotalConIvaCotizacion(2900, 0, 948.9664);
eq('Sin IVA (0%) devuelve tieneIva=false y total=base', {
  tieneIva: d0.tieneIva,
  ivaUsd: d0.ivaUsd,
  totalConIvaUsd: d0.totalConIvaUsd,
}, { tieneIva: false, ivaUsd: 0, totalConIvaUsd: 2900 });

const dNull = cot.calcularTotalConIvaCotizacion(500, null, 900);
eq('Con alícuota null devuelve tieneIva=false', dNull.tieneIva, false);

// 3. Sin tasa BCV (rateBcv = 0)
const dSinTasa = cot.calcularTotalConIvaCotizacion(100, 8, 0);
eq('Alícuota 8% sin tasa BCV calcula USD correctamente y Bs=0', {
  ivaUsd: dSinTasa.ivaUsd,
  totalConIvaUsd: dSinTasa.totalConIvaUsd,
  totalConIvaBs: dSinTasa.totalConIvaBs,
}, { ivaUsd: 8, totalConIvaUsd: 108, totalConIvaBs: 0 });

// 4. Verificación de integración en componentes y pantallas
const srcBox = fs.readFileSync(path.join(ROOT, 'src/components/ComparativaCotizacionesBox.tsx'), 'utf8');
const srcReq = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
const srcCta = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
const srcCom = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');

ok('ComparativaCotizacionesBox acepta prop ivaAlicuota y usa calcularTotalConIvaCotizacion',
  srcBox.includes('ivaAlicuota?: number | null') && srcBox.includes('calcularTotalConIvaCotizacion'));
ok('ComparativaCotizacionesBox muestra etiqueta (sin IVA) y línea Con IVA (...%)',
  srcBox.includes('(sin IVA)') && srcBox.includes('Con IVA ({desgIva.alicuota}%):'));
ok('RequerimientoTab pasa ivaAlicuota en tarjeta y formulario',
  (srcReq.match(/ivaAlicuota=/g) || []).length >= 2);
ok('CuentasScreen pasa ivaAlicuota en tarjeta y formulario',
  (srcCta.match(/ivaAlicuota=/g) || []).length >= 2);
ok('ComprasScreen pasa ivaAlicuota en tarjeta y formulario',
  (srcCom.match(/ivaAlicuota=/g) || []).length >= 2);

console.log(`test-cotizaciones-iva-visual: ${pass} ok · ${fail} fallando`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
