// Prueba unitaria: Campo de nota / observación en «Subir Factura(s)» de Compras de Contado.
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

function cargarTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id === 'react-native') return { Platform: { OS: 'web' } };
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(target + '.ts')) return cargarTs(target + '.ts');
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const CP = cargarTs('src/lib/cuentasPago.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

// 1. Roundtrip: inyectar y extraer nota de factura junto a múltiples archivos
const archivos = [
  { url: 'https://storage.local/fac1.jpg', tipo: 'image', nombre: 'Factura 1.jpg' },
  { url: 'https://storage.local/fac2.pdf', tipo: 'pdf', nombre: 'Factura 2.pdf' },
];
const notaSerializada = CP.inyectarFacturaEnCuentaNota('Nota previa de la compra', {
  numero: 'CD-0204',
  empresa: 'FERRETERIA CENTRAL',
  fecha: '2026-12-17',
  url: archivos[0].url,
  tipo: 'image',
  nombre: archivos[0].nombre,
  archivos,
  subidaPor: 'Gabriela',
  subidaAt: '2026-12-28T13:20:00Z',
  nota: 'Factura original con retención 75% IVA\nEntregada en almacén',
});
assert(typeof notaSerializada === 'string' && notaSerializada.includes('Nota previa de la compra'), 'Debe preservar nota previa de la compra');

const extraida = CP.extraerFacturaCuenta({ nota: notaSerializada, factura_url: archivos[0].url });
assert(extraida && extraida.numero === 'CD-0204', 'Debe extraer N° de factura CD-0204');
assert(extraida && extraida.nota === 'Factura original con retención 75% IVA Entregada en almacén', 'Debe preservar nota de factura (saltos de línea saneados)');
assert(extraida && extraida.archivos?.length === 2, 'Debe conservar los 2 archivos adjuntos al guardar nota');

// 2. Actualizar nota sin perder archivos ni duplicar tags
const notaActualizada = CP.inyectarFacturaEnCuentaNota(notaSerializada, {
  ...extraida,
  nota: 'Corregido | incluye flete [verificado]',
});
const extraida2 = CP.extraerFacturaCuenta({ nota: notaActualizada, factura_url: archivos[0].url });
assert(extraida2 && extraida2.nota === 'Corregido / incluye flete [verificado)', 'Debe sanear caracteres especiales | y ] sin romper el parser');
assert(extraida2 && extraida2.archivos?.length === 2, 'Al editar la nota no debe perder archivos adjuntos');
assert((notaActualizada.match(/\[FACTURA_CUENTA:/g) || []).length === 1, 'No debe duplicar el tag FACTURA_CUENTA');

// 3. Nota vacía / nula funciona sin errores
const sinNota = CP.inyectarFacturaEnCuentaNota(notaActualizada, { ...extraida2, nota: null });
const extraidaSinNota = CP.extraerFacturaCuenta({ nota: sinNota, factura_url: archivos[0].url });
assert(extraidaSinNota && extraidaSinNota.nota === null, 'Sin nota debe devolver nota = null');

// 4. Integración en CompraContadoAccionesBlock.tsx:
//    - estado facNota precargado con facInfo?.nota
//    - guardado en payloadFac y evFac
//    - renderizado DEBAJO de Cancelar / Guardar Factura(s)
//    - visible en la tarjeta cuando existe facInfo?.nota
const src = fs.readFileSync(path.resolve('src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');
assert(src.includes("const [facNota, setFacNota] = useState('')"), 'Debe declarar estado facNota');
assert(src.includes("setFacNota(facInfo?.nota || '')"), 'Debe precargar facNota al abrir el modal');
assert(src.includes('nota: notaFacLimpia || null'), 'Debe guardar facNota dentro de payloadFac');
assert(src.includes('NOTA DE FACTURA') && src.includes('facInfo?.nota'), 'Debe mostrar la nota guardada en la tarjeta');

const idxModal = src.indexOf('MODAL: SUBIR FACTURA(S)');
const idxGuardarBtn = src.indexOf("Guardar Factura(s)", idxModal);
const idxCampoNota = src.indexOf('Nota u observación de la factura (opcional)', idxModal);
const idxFinModal = src.indexOf('MODAL: SIN FACTURA', idxModal);
assert(idxModal > 0 && idxGuardarBtn > idxModal, 'Debe existir el botón Guardar Factura(s) en el modal');
assert(idxCampoNota > idxGuardarBtn && idxCampoNota < idxFinModal, 'El campo de nota debe ubicarse DEBAJO de Cancelar / Guardar Factura(s) dentro del modal');

console.log(`test-compra-contado-factura-nota: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
