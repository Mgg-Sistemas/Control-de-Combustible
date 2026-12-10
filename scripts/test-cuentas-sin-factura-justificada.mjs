// Pruebas unitarias de «Sin factura justificada» y optimización de buscador/paginado en Por Pagar (10-dic-2026).
// Ejecutar: node scripts/test-cuentas-sin-factura-justificada.mjs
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

const F = loadTs('src/lib/cuentasFactura.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Validación de motivo obligatorio
check('validarMotivoSinFactura rechaza vacío', Boolean(F.validarMotivoSinFactura('')));
check('validarMotivoSinFactura rechaza < 5 chars', Boolean(F.validarMotivoSinFactura('abc')));
check('validarMotivoSinFactura acepta motivo válido', F.validarMotivoSinFactura('Pago viejo sin soporte') === null);

// 2. Inserción, extracción y remoción en nota
const nota1 = F.aplicarSinFacturaJustificadaEnNota('Nota original de prueba', {
  motivo: 'Mano de obra informal',
  autor: 'Antoni Vargas',
  fecha: '2026-12-10',
});
check('aplicarSinFacturaJustificadaEnNota conserva la nota previa', nota1.includes('Nota original de prueba'));
const info = F.extraerSinFacturaJustificada(nota1);
check('extraerSinFacturaJustificada lee motivo, autor y fecha',
  info && info.motivo === 'Mano de obra informal' && info.autor === 'Antoni Vargas' && info.fecha === '2026-12-10',
  JSON.stringify(info));

const notaSin = F.quitarSinFacturaJustificadaEnNota(nota1);
check('quitarSinFacturaJustificadaEnNota limpia la marca sin borrar la nota previa', notaSin === 'Nota original de prueba', notaSin);
check('extraerSinFacturaJustificada devuelve null tras quitar', F.extraerSinFacturaJustificada(notaSin) === null);

// 3. Conteo detallado y filtrado en 4 categorías
const lista = [
  { id: '1', tieneFacturaSubida: true, sinFacturaJustificada: null },
  { id: '2', tieneFacturaSubida: false, sinFacturaJustificada: null },
  { id: '3', tieneFacturaSubida: false, sinFacturaJustificada: info },
  { id: '4', tieneFacturaSubida: false, sinFacturaJustificada: info },
];
const cnt = F.contarCuentasPorFacturaDetalle(lista);
check('contarCuentasPorFacturaDetalle separa conFactura(1), sinFactura(1), sinFacturaJustificada(2)',
  cnt.total === 4 && cnt.conFactura === 1 && cnt.sinFactura === 1 && cnt.sinFacturaJustificada === 2,
  JSON.stringify(cnt));

check('filtrarCuentasPorFactura sin_factura excluye las justificadas',
  F.filtrarCuentasPorFactura(lista, 'sin_factura').map((x) => x.id).join(',') === '2');
check('filtrarCuentasPorFactura sin_factura_justificada devuelve solo las justificadas',
  F.filtrarCuentasPorFactura(lista, 'sin_factura_justificada').map((x) => x.id).join(',') === '3,4');
check('etiquetaFiltroFactura devuelve texto para sin_factura_justificada',
  F.etiquetaFiltroFactura('sin_factura_justificada') === 'Sin factura justificada');

// 4. Verificación en CuentasScreen (debounce y paginado de 50)
const scr = fs.readFileSync(path.resolve('src/screens/CuentasScreen.tsx'), 'utf8');
check('CuentasScreen usa qInput con debounce', /const \[qInput, setQInput\]/.test(scr) && /setTimeout\(\(\) => setQ\(qInput\), 180\)/.test(scr));
check('CuentasScreen pagina tarjetas de 50 en 50', /lista\.slice\(0, limiteTarjetasCxp\)/.test(scr) && /Ver todas/.test(scr));

console.log(`test-cuentas-sin-factura-justificada: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
