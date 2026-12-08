// Pruebas unitarias de validación del formulario de Empleados (08-dic-2026):
//   1) N° de cuenta bancaria: 20 dígitos obligatorios si se escribe algo (aviso rojo e impide guardar)
//   2) fecha_egreso arranca en blanco (defaultValue: '') en EmpleadosScreen + soporte en RecordForm
// Ejecutar: node scripts/test-empleado-cuenta-y-egreso.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(out, { module: mod, exports: mod.exports, console, String, Number, Math, Array, Object, Boolean });
  return mod.exports;
}

const val = loadTs('src/lib/empleadoFormularioValidacion.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Validación de 20 dígitos
check('Vacío es válido (campo opcional)', val.validarCuentaBancaria20Digitos('') === null && val.validarCuentaBancaria20Digitos('   ') === null);
check('Exactamente 20 dígitos es válido', val.validarCuentaBancaria20Digitos('01020123456789012345') === null);
check('20 dígitos con espacios/guiones es válido', val.validarCuentaBancaria20Digitos('0102-0123-4567-8901-2345') === null);

const m19 = val.validarCuentaBancaria20Digitos('0102012345678901234');
check('19 dígitos indica que falta 1 dígito (19 de 20)', Boolean(m19) && m19.includes('Falta 1 dígito') && m19.includes('19 de 20'), m19);

const m15 = val.validarCuentaBancaria20Digitos('010201234567890');
check('15 dígitos indica que faltan 5 dígitos (15 de 20)', Boolean(m15) && m15.includes('Faltan 5 dígitos') && m15.includes('15 de 20'), m15);

const m21 = val.validarCuentaBancaria20Digitos('010201234567890123456');
check('21 dígitos indica que sobra 1 dígito (21 de 20)', Boolean(m21) && m21.includes('Sobra 1 dígito') && m21.includes('21 de 20'), m21);

const mLetras = val.validarCuentaBancaria20Digitos('abc');
check('Solo letras devuelve error (0 de 20)', Boolean(mLetras) && mLetras.includes('0 de 20'), mLetras);

// 2. Verificación estática en EmpleadosScreen.tsx y RecordForm.tsx
const empSrc = fs.readFileSync(path.resolve('src/screens/EmpleadosScreen.tsx'), 'utf8');
const rfSrc = fs.readFileSync(path.resolve('src/components/RecordForm.tsx'), 'utf8');

check('EmpleadosScreen define fecha_egreso con defaultValue vacío', /key:\s*'fecha_egreso'[^}]*defaultValue:\s*''/.test(empSrc));
check('EmpleadosScreen conecta validarCuentaBancaria20Digitos en bank_account', /key:\s*'bank_account'[\s\S]{0,250}validarCuentaBancaria20Digitos/.test(empSrc));
check('RecordForm respeta defaultValue en campos date', /f\.type === 'date'\)\s*o\[f\.key\]\s*=\s*f\.defaultValue !== undefined/.test(rfSrc));
check('RecordForm bloquea guardado cuando inlineError devuelve mensaje', /typeof f\.inlineError === 'function'[\s\S]{0,180}setError\(inlineMsg\);\s*\n\s*return;/.test(rfSrc));

console.log(`test-empleado-cuenta-y-egreso: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
