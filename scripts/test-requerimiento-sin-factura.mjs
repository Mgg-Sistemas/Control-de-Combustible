// 🧾 Requerimiento → "Sin Factura" (04-dic-2026): verifica que extraerFactura
// devuelve null cuando el requerimiento no tiene factura y no-null cuando sí.
// Esto respalda el filtro y el indicador visual en Compras → Requerimiento.
import assert from 'assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
const loadTs = (srcPath) => {
  if (cache.has(srcPath)) return cache.get(srcPath);
  const out = ts.transpileModule(fs.readFileSync(srcPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  const m = new Module(srcPath);
  m.filename = srcPath;
  m.paths = Module._nodeModulePaths(path.dirname(srcPath));
  cache.set(srcPath, m.exports);
  const origRequire = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const resolved = path.resolve(path.dirname(srcPath), id);
      const candidates = [resolved, `${resolved}.ts`, `${resolved}.tsx`, `${resolved}.js`];
      for (const c of candidates) {
        if (fs.existsSync(c) && !fs.statSync(c).isDirectory()) {
          return loadTs(c);
        }
      }
    }
    if (id === 'expo-print' || id === 'expo-sharing') return {};
    if (id === 'react-native') {
      return { Platform: { OS: 'web' } };
    }
    return origRequire(id);
  };
  m._compile(out, srcPath);
  return m.exports;
};

const exp = loadTs(path.join(ROOT, 'src/lib/requerimientoExpediente.ts'));
const { extraerFactura } = exp;

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✅ ${name}`); } else { fail++; console.log(`  ❌ ${name}`); } };

console.log('🧪 Pruebas: Requerimiento "Sin Factura"');

// Requerimiento base sin nada de factura
const reqSinFactura = {
  id: 'req-1',
  code: 'REQ-0001',
  title: 'Repuestos varios',
  observaciones: 'Solo texto de observación, sin etiqueta de factura.',
  factura_url: null,
  factura_numero: null,
};

// Requerimiento con factura inyectada en observaciones
const reqConFacturaTag = {
  id: 'req-2',
  code: 'REQ-0002',
  title: 'Repuestos con factura',
  observaciones: '[FACTURA PROVEEDOR: Nro: FAC-123 | Empresa: Proveedor X | Fecha: 2026-10-25 | Url: https://storage.supabase.co/fac.jpg | Tipo: image | Nombre: fac.jpg | SubidaPor: Juan | SubidaAt: 2026-10-25T10:00:00Z]',
  factura_url: null,
  factura_numero: null,
};

// Requerimiento con factura_url a nivel de primer nivel
const reqConFacturaUrl = {
  id: 'req-3',
  code: 'REQ-0003',
  title: 'Repuestos con URL',
  observaciones: '',
  factura_url: 'https://storage.supabase.co/fac2.pdf',
  factura_numero: 'FAC-456',
};

// 1. Sin factura → null
const f1 = extraerFactura(reqSinFactura);
ok('requerimiento SIN factura: extraerFactura devuelve null', f1 === null);

// 2. Con tag en observaciones → no null
const f2 = extraerFactura(reqConFacturaTag);
ok('requerimiento con [FACTURA PROVEEDOR] en observaciones: extraerFactura NO es null', f2 !== null);
if (f2) ok('  número extraído: ' + f2.numero, f2.numero === 'FAC-123');

// 3. Con factura_url a nivel de primer nivel → no null
const f3 = extraerFactura(reqConFacturaUrl);
ok('requerimiento con factura_url de primer nivel: extraerFactura NO es null', f3 !== null);
if (f3) ok('  número extraído: ' + f3.numero, f3.numero === 'FAC-456');

// 4. Observaciones vacías → null
const f4 = extraerFactura({ id: 'req-4', code: 'REQ-0004', title: 'Vacío', observaciones: '' });
ok('observaciones vacías: extraerFactura devuelve null', f4 === null);

console.log(`\n${pass} pasó, ${fail} falló.`);
process.exit(fail > 0 ? 1 : 0);
