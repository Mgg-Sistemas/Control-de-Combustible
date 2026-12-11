// Pruebas unitarias de pago final exacto y tarifas con hasta 6 decimales en Nómina (11-dic-2026).
// Ejecutar: node scripts/test-nomina-pago-exacto.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  cache.set(full, mod.exports);
  const req = (spec) => {
    const resolved = path.resolve(path.dirname(full), spec.endsWith('.ts') ? spec : spec + '.ts');
    return loadTs(resolved);
  };
  vm.runInNewContext(out, { module: mod, exports: mod.exports, require: req, console, Intl, Math, Number, String, Array, Object, Boolean });
  cache.set(full, mod.exports);
  return mod.exports;
}

const H = loadTs('src/lib/horasExtrasNomina.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Tarifas prorrateadas con 6 decimales (evita desfases de céntimos como 400 / 180)
const tar = H.calcularTarifaProrrateada(400, 180);
check('calcularTarifaProrrateada(400, 180) conserva 6 decimales (2.222222)', tar === 2.222222, String(tar));
check('redondearTarifaNomina conserva 6 decimales', H.redondearTarifaNomina('1.1111119') === 1.111112);

const devExacto = H.devengadoBaseOf({ dias: 90, precio_dia: tar }, 'dia');
check('90 días × 2.222222 = $200.00 exacto (antes con 2.22 daba $199.80)', devExacto === 200, String(devExacto));

// 2. Total exacto en nota: inyectar, extraer, limpiar y prioridad sobre fórmula
const notaCon = H.inyectarTotalExactoEnNota('Bono navideño ajustado', 115.56);
check('extraerTotalExactoNomina lee 115.56', H.extraerTotalExactoNomina(notaCon) === 115.56, notaCon);
check('notaSinTotalExacto conserva solo la observación libre', H.notaSinTotalExacto(notaCon) === 'Bono navideño ajustado');

const itemConExacto = {
  dias: 52,
  precio_dia: 2.22,
  bonos: [],
  deducciones: [],
  nota: notaCon,
};
check('totalRenglonOf devuelve el monto exacto fijado ($115.56) aunque la fórmula dé distinto',
  H.totalRenglonOf(itemConExacto, 'dia', 'borrador') === 115.56,
  String(H.totalRenglonOf(itemConExacto, 'dia', 'borrador')));

const itemSinExacto = { ...itemConExacto, nota: H.notaSinTotalExacto(notaCon) };
check('Sin TOTAL_EXACTO vuelve al cálculo automático (52 × 2.22 = 115.44)',
  H.totalRenglonOf(itemSinExacto, 'dia', 'borrador') === 115.44,
  String(H.totalRenglonOf(itemSinExacto, 'dia', 'borrador')));

// 3. Verificación en PagoPersonalScreen.tsx
const scr = fs.readFileSync(path.resolve('src/screens/PagoPersonalScreen.tsx'), 'utf8');
check('PagoPersonalScreen integra Pago final exacto y calculadora prorrateada',
  /Pago final exacto/.test(scr) && /calcularTarifaProrrateada/.test(scr) && /inyectarTotalExactoEnNota/.test(scr));

console.log(`test-nomina-pago-exacto: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
