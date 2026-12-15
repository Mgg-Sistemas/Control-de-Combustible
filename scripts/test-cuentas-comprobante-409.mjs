import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();

function cargarTs(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  const tsCode = fs.readFileSync(fullPath, 'utf8');
  const jsCode = ts.transpileModule(tsCode, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const dir = path.dirname(fullPath);
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', jsCode);
  fn((p) => {
    if (p.startsWith('./') || p.startsWith('../')) {
      const targetTs = path.resolve(dir, `${p}.ts`);
      if (fs.existsSync(targetTs)) return cargarTs(path.relative(ROOT, targetTs));
    }
    throw new Error(`Dependencia no esperada en lógica pura: ${p}`);
  }, mod, mod.exports, fullPath, dir);
  return mod.exports;
}

const { puedeEnlazarReqIdACuenta, esErrorConflictoReqIdUnico } = cargarTs('src/lib/cuentasPago.ts');

let pass = 0;
const ok = (msg, cond) => {
  assert.equal(Boolean(cond), true, msg);
  pass++;
};

// 1. puedeEnlazarReqIdACuenta evita choque con cuentas_invreq_uniq (409 Conflict)
const cuentas = [
  { id: 'c1', inventory_requirement_id: 'req-100' },
  { id: 'c2', inventory_requirement_id: null },
  { id: 'c3', inventory_requirement_id: null },
];
ok('permite enlazar reqId libre a una cuenta sin requerimiento', puedeEnlazarReqIdACuenta('c2', 'req-200', cuentas));
ok('NO enlaza reqId que ya está asignado a otra cuenta (evita 409 Conflict)', !puedeEnlazarReqIdACuenta('c2', 'req-100', cuentas));
ok('permite conservar su propio reqId en la cuenta que ya lo tiene', puedeEnlazarReqIdACuenta('c1', 'req-100', cuentas));
ok('devuelve false si reqId es nulo o vacío', !puedeEnlazarReqIdACuenta('c2', null, cuentas) && !puedeEnlazarReqIdACuenta('c2', '', cuentas));

// 2. esErrorConflictoReqIdUnico detecta 409 / 23505 / cuentas_invreq_uniq
ok('detecta código Postgres 23505', esErrorConflictoReqIdUnico({ code: '23505', message: 'duplicate key' }));
ok('detecta status HTTP 409', esErrorConflictoReqIdUnico({ status: 409, message: 'Conflict' }));
ok('detecta mención explícita de cuentas_invreq_uniq', esErrorConflictoReqIdUnico({ message: 'violates unique constraint "cuentas_invreq_uniq"' }));
ok('no confunde errores normales de red', !esErrorConflictoReqIdUnico({ status: 500, message: 'Network error' }));

// 3. CuentasScreen usa actualizarCuentaSegura, puedeEnlazarReqIdACuenta y compError visible en modal
const scr = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
ok('CuentasScreen define actualizarCuentaSegura con fallback sin inventory_requirement_id', /const actualizarCuentaSegura = async/.test(scr) && /esErrorConflictoReqIdUnico/.test(scr));
ok('guardarComprobanteDirecto usa puedeEnlazarReqIdACuenta y actualizarCuentaSegura', /puedeEnlazarReqIdACuenta\(comprobanteDe\.id,\s*reqIdComp,\s*todas\)/.test(scr) && /actualizarCuentaSegura\(comprobanteDe\.id,\s*patchCuenta\)/.test(scr));
ok('modal de comprobantes muestra compError visible en pantalla', /\{compError \?/.test(scr) && /setCompError\(msg\)/.test(scr));

console.log(`✅ test-cuentas-comprobante-409: todas las verificaciones pasaron (${pass}/${pass}).`);
