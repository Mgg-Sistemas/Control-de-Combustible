import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const cache = new Map();
function loadTs(relPath) {
  const full = path.resolve(root, relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: full,
  });
  const mod = { exports: {} };
  cache.set(full, mod.exports);
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      const base = path.resolve(path.dirname(full), spec);
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return loadTs(path.relative(root, cand));
        }
      }
    }
    throw new Error(`No se pudo resolver ${spec} desde ${relPath}`);
  };
  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', outputText);
  fn(mod.exports, localRequire, mod, full, path.dirname(full));
  cache.set(full, mod.exports);
  return mod.exports;
}

let pass = 0;
let fail = 0;
function check(label, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    console.error(`  ✗ ${label}\n    ${e.message}`);
  }
}

let F = null;
check('existe src/lib/cuentasFactura.ts', () => {
  assert.equal(fs.existsSync(path.resolve(root, 'src/lib/cuentasFactura.ts')), true);
  F = loadTs('src/lib/cuentasFactura.ts');
});

check('detecta factura subida por factura_url, tag en nota o tag en requerimiento', () => {
  assert.ok(F, 'módulo no cargado');
  assert.equal(F.cuentaTieneFacturaSubida({ factura_url: 'https://ejemplo.com/f1.pdf', nota: null }), true);
  assert.equal(
    F.cuentaTieneFacturaSubida({
      factura_url: null,
      nota: '[FACTURA PROVEEDOR: NRO: 001 | URL: https://ejemplo.com/f2.jpg | TIPO: image | NOMBRE: f2.jpg]',
    }),
    true,
  );
  assert.equal(
    F.cuentaTieneFacturaSubida(
      { factura_url: null, nota: 'Compra sin archivo en cuenta' },
      { observaciones: '[FACTURA PROVEEDOR: NRO: 002 | URL: https://ejemplo.com/f3.pdf | TIPO: pdf | NOMBRE: f3.pdf]' },
    ),
    true,
  );
});

check('NO confunde comprobante de pago, presupuesto ni texto de documento con factura subida', () => {
  assert.ok(F, 'módulo no cargado');
  assert.equal(
    F.cuentaTieneFacturaSubida({
      factura_url: null,
      nota: '[RECIBO PAGO: URL: https://ejemplo.com/pago.jpg | TIPO: image | NOMBRE: pago.jpg]',
    }),
    false,
  );
  assert.equal(
    F.cuentaTieneFacturaSubida({
      factura_url: '   ',
      nota: 'Documento 000644 sin archivo adjunto',
    }),
    false,
  );
  assert.equal(
    F.cuentaTieneFacturaSubida({
      factura_url: null,
      nota: '[FACTURA PROVEEDOR: NRO: 000644 | URL:  | ARCHIVOS: ]',
    }),
    false,
  );
});

check('contarCuentasPorFactura y filtrarCuentasPorFactura separan con_factura y sin_factura', () => {
  assert.ok(F, 'módulo no cargado');
  const items = [
    { id: 'c1', tieneFacturaSubida: true },
    { id: 'c2', tieneFacturaSubida: false },
    { id: 'c3', tieneFacturaSubida: true },
    { id: 'c4', tieneFacturaSubida: false },
    { id: 'c5', tieneFacturaSubida: false },
  ];
  assert.deepEqual(F.contarCuentasPorFactura(items), { total: 5, conFactura: 2, sinFactura: 3 });
  assert.deepEqual(F.filtrarCuentasPorFactura(items, 'todas').map((x) => x.id), ['c1', 'c2', 'c3', 'c4', 'c5']);
  assert.deepEqual(F.filtrarCuentasPorFactura(items, 'con_factura').map((x) => x.id), ['c1', 'c3']);
  assert.deepEqual(F.filtrarCuentasPorFactura(items, 'sin_factura').map((x) => x.id), ['c2', 'c4', 'c5']);
  assert.equal(F.etiquetaFiltroFactura('todas'), null);
  assert.equal(F.etiquetaFiltroFactura('con_factura'), 'Con factura');
  assert.equal(F.etiquetaFiltroFactura('sin_factura'), 'Sin factura');
});

check('CuentasScreen integra el filtro y etiqueta de factura para Por pagar y Por cobrar', () => {
  const src = fs.readFileSync(path.resolve(root, 'src/screens/CuentasScreen.tsx'), 'utf8');
  assert.match(src, /cuentasFactura/);
  assert.match(src, /filtroFactura/);
  assert.match(src, /Con factura/);
  assert.match(src, /Sin factura/);
  assert.match(src, /cuentaTieneFacturaSubida/);
});

console.log(`test-cuentas-filtro-factura: ${pass} pasaron, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
