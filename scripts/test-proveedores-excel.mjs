/*
 * 🏭 PROVEEDORES POR EXCEL (03-dic-2026).
 *
 * Fija lo que promete la plantilla:
 *   · descargar la base en el MISMO formato que se vuelve a subir;
 *   · distinguir proveedores con el mismo RIF por la columna `id`;
 *   · sin `id`, buscar por RIF y marcar error si hay más de uno;
 *   · actualizar sin borrar datos cuando una columna opcional viene vacía;
 *   · si una fila queda mal, no se guarda ninguna.
 *
 *   node scripts/test-proveedores-excel.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const XLSX = require('xlsx-js-style');

require.extensions['.ts'] = function (mod, fn) {
  mod._compile(ts.transpileModule(fs.readFileSync(fn, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true } }).outputText, fn);
};
const P = require(path.join(ROOT, 'src/lib/proveedoresExcel.ts'));

let ok = 0; const fallas = [];
const check = (c, m, x) => { if (c) ok++; else fallas.push('  ✗ ' + m + (x !== undefined ? '  ' + JSON.stringify(x) : '')); };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m, { esperado: b, obtenido: a });
const libro = (aoa, hoja = 'Proveedores') => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), hoja);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
};

// ── Encabezados ──────────────────────────────────────────────────────────────
eq(P.campoDeEncabezado('RIF'), 'rif', 'reconoce RIF en mayúsculas');
eq(P.campoDeEncabezado('Nombre / Razón Social'), 'nombre', 'reconoce el nombre con acentos y barras');
eq(P.campoDeEncabezado('NOMBRE COMERCIAL'), 'nombre_comercial', 'no confunde nombre comercial con nombre');
eq(P.campoDeEncabezado('Teléfono'), 'telefono', 'reconoce teléfono con tilde');
eq(P.campoDeEncabezado('Correo electrónico'), 'correo', 'reconoce correo electrónico');
eq(P.campoDeEncabezado('Dirección fiscal'), 'direccion', 'reconoce dirección fiscal');
eq(P.campoDeEncabezado('Condición de pago'), 'condicion_pago', 'reconoce condición de pago');
eq(P.campoDeEncabezado('Moneda preferida'), 'moneda_preferida', 'reconoce moneda preferida');
eq(P.campoDeEncabezado('ID (no cambiar)'), 'id', 'reconoce el id interno');
eq(P.campoDeEncabezado('Otra cosa'), null, 'ignora columnas que no son de la plantilla');

// ── RIF, condición y moneda ─────────────────────────────────────────────────
eq(P.normalizarRif('J-50.129.999-3'), P.normalizarRif('j501299993'), 'el RIF se compara sin guiones ni puntos');
eq(P.condicionDeCelda(''), 'CONTADO', 'condición vacía = contado');
eq(P.condicionDeCelda('CRÉDITO 30'), 'CREDITO_30', 'acepta crédito con tilde y espacio');
eq(P.condicionDeCelda('credito_60'), 'CREDITO_60', 'acepta credito_60');
eq(P.condicionDeCelda('contra entrega'), 'CONTRA_ENTREGA', 'acepta contra entrega');
eq(P.condicionDeCelda('30 días'), 'CREDITO_30', 'acepta 30 días');
eq(P.condicionDeCelda('a la vuelta'), null, 'rechaza una condición inventada');
eq(P.monedaDeCelda(''), 'USD', 'moneda vacía = USD');
eq(P.monedaDeCelda('Bs.'), 'VES', 'acepta Bs.');
eq(P.monedaDeCelda('bolívares'), 'VES', 'acepta bolívares');
eq(P.monedaDeCelda('€'), 'EUR', 'acepta el símbolo de euro');
eq(P.monedaDeCelda('USDT'), 'USD', 'USDT se guarda como USD');
eq(P.monedaDeCelda('COP'), 'COP', 'acepta otra moneda de 3 letras');
eq(P.monedaDeCelda('pesos'), null, 'rechaza una moneda sin código');

// ── Leer la plantilla del cliente (título encima + filas de ejemplo) ────────
const plantillaCliente = libro([
  ['Carga de proveedores — Minería Internacional TS', '', '', '', '', '', '', '', '', ''],
  ['Borre las dos filas de ejemplo…', '', '', '', '', '', '', '', '', ''],
  ['', '', '', '', '', '', '', '', '', ''],
  ['rif', 'nombre', 'nombre_comercial', 'contacto', 'telefono', 'correo', 'direccion', 'condicion_pago', 'moneda_preferida', 'notas'],
  ['J-12345678-9', 'Ferreteria Industrial C.A.', 'Ferreindustrial', 'Luis Marcano', '0286-9515000', 'ventas@ferreindustrial.com', 'Puerto Ordaz', 'CREDITO_30', 'USD', ''],
  ['V-87654321-0', 'Jose Ramirez', '', '', '0414-1234567', '', '', 'CONTADO', 'VES', ''],
]);
const leidaCliente = P.leerExcelProveedores(plantillaCliente);
check(!leidaCliente.error, 'lee la plantilla del cliente aunque el encabezado no esté en la fila 1', leidaCliente.error);
eq(leidaCliente.filas.length, 2, 'lee las dos filas de ejemplo');
eq(leidaCliente.filas[0].n, 5, 'conserva el número de fila real de Excel');
eq(leidaCliente.filas[0].rif, 'J-12345678-9', 'lee el RIF de la primera fila');

const vacia = P.leerExcelProveedores(libro([[...P.COLUMNAS_PROVEEDORES]]));
check(!!vacia.error && vacia.filas.length === 0, 'una plantilla vacía no inventa filas', vacia.error);

// ── Validación: nuevo, actualiza, ambiguo ───────────────────────────────────
const existentes = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'FERRETERIA UNO', rif: 'J-50129999-3', phone: '0414-1111111', email: 'uno@x.com', condicion_pago: 'CREDITO_30', moneda_preferida: 'USD', notas: 'vieja' },
  { id: '22222222-2222-4222-8222-222222222222', name: 'FERRETERIA DOS', rif: 'J-44444444-4', phone: '0414-2222222', condicion_pago: 'CONTADO', moneda_preferida: 'VES' },
  { id: '33333333-3333-4333-8333-333333333333', name: 'SIN RIF', rif: null, phone: '0414-3333333', condicion_pago: 'CONTADO', moneda_preferida: 'USD' },
  // Dos personas distintas con el MISMO RIF: así están en la base real.
  { id: '44444444-4444-4444-8444-444444444444', name: 'DUPLICADA A', rif: 'J-77777777-7', condicion_pago: 'CONTADO', moneda_preferida: 'USD' },
  { id: '55555555-5555-4555-8555-555555555555', name: 'DUPLICADA B', rif: 'J77777777-7', condicion_pago: 'CONTADO', moneda_preferida: 'USD' },
];

const filas = [
  { n: 2, rif: 'J-90000000-1', nombre: 'NUEVO PROVEEDOR', condicion_pago: '', moneda_preferida: '' },
  { n: 3, rif: 'j-501299993', nombre: 'FERRETERIA UNO CORREGIDA', telefono: '', correo: 'nuevo@x.com', notas: '', condicion_pago: '', moneda_preferida: '' },
  { n: 4, rif: 'J77777777-7', nombre: 'OTRA CON EL MISMO RIF' },
  { n: 5, id: '22222222-2222-4222-8222-222222222222', rif: 'J-44444444-4', nombre: 'FERRETERIA DOS CORREGIDA', moneda_preferida: 'EUR' },
  { n: 6, id: '33333333-3333-4333-8333-333333333333', rif: '', nombre: 'SIN RIF CORREGIDO', telefono: '' },
  { n: 7, rif: '', nombre: 'SIN RIF NUEVO' },
  { n: 8, rif: 'J-90000000-2', nombre: '', condicion_pago: 'CREDITO_30' },
  { n: 9, rif: 'J-90000000-3', nombre: 'MAL CONDICIÓN', condicion_pago: 'A LA VUELTA' },
  { n: 10, rif: 'J-90000000-4', nombre: 'MAL MONEDA', moneda_preferida: 'pesos' },
];
const v = P.validarFilasProveedores(filas, existentes);

eq(v[0].estado, 'nuevo', 'una fila con RIF desconocido se crea');
eq(v[0].guardar?.condicion_pago, 'CONTADO', 'al crear, condición vacía = CONTADO');
eq(v[0].guardar?.moneda_preferida, 'USD', 'al crear, moneda vacía = USD');
eq(v[0].guardar?.id, undefined, 'una fila nueva no lleva id');

eq(v[1].estado, 'actualiza', 'una fila con RIF conocido actualiza');
eq(v[1].guardar?.id, '11111111-1111-4111-8111-111111111111', 'actualiza el proveedor que tiene ese RIF');
eq(v[1].guardar?.telefono, '0414-1111111', 'una columna vacía NO borra el teléfono viejo');
eq(v[1].guardar?.notas, 'vieja', 'una columna vacía NO borra las notas viejas');
eq(v[1].guardar?.condicion_pago, 'CREDITO_30', 'una condición vacía deja la que ya tenía');
eq(v[1].guardar?.correo, 'nuevo@x.com', 'lo que sí viene se actualiza');

eq(v[2].estado, 'error', 'sin id, un RIF repetido en la base es ambiguo');
check(v[2].errores.join(' ').includes('Hay 2 proveedores'), 'el error dice cuántos proveedores tienen ese RIF');
eq(v[2].guardar, null, 'la fila ambigua no se puede guardar');

eq(v[3].estado, 'actualiza', 'con id se distingue el proveedor correcto aunque comparta RIF');
eq(v[3].guardar?.id, '22222222-2222-4222-8222-222222222222', 'actualiza exactamente el id indicado');
eq(v[3].guardar?.nombre, 'FERRETERIA DOS CORREGIDA', 'actualiza el nombre del id indicado');
eq(v[3].guardar?.moneda_preferida, 'EUR', 'lo que viene en la fila manda');

eq(v[4].estado, 'actualiza', 'un proveedor sin RIF se puede corregir con su id');
eq(v[4].guardar?.rif, '', 'el RIF vacío se conserva vacío si el proveedor no tenía');
eq(v[4].guardar?.telefono, '0414-3333333', 'una columna vacía conserva el teléfono del proveedor sin RIF');

eq(v[5].estado, 'error', 'sin id, un proveedor nuevo sin RIF no entra');
eq(v[6].estado, 'error', 'sin nombre no entra');
eq(v[7].estado, 'error', 'una condición inventada no entra');
eq(v[8].estado, 'error', 'una moneda inventada no entra');

// Dos filas que apuntan al mismo proveedor: las DOS quedan en error.
const dup = P.validarFilasProveedores([
  { n: 2, rif: 'J-44444444-4', nombre: 'UNA', id: '22222222-2222-4222-8222-222222222222' },
  { n: 3, rif: 'J-44444444-4', nombre: 'DOS', id: '22222222-2222-4222-8222-222222222222' },
], existentes);
check(dup[0].estado === 'error' && dup[1].estado === 'error', 'dos filas al mismo proveedor bloquean la carga completa');
check(dup[0].errores.join(' ').includes('filas 2 y 3'), 'el error nombra las dos filas');

// ── La base descargada se puede volver a subir ──────────────────────────────
const base = existentes.map((p) => ({
  ...p,
  nombre_comercial: p.rif === 'J-50129999-3' ? 'COMERCIAL UNO' : null,
  contacto: null,
  address: null,
  tags: null,
  active: true,
  created_at: '2026-01-01T00:00:00Z',
}));
const bytesBase = XLSX.write(P.libroProveedores(base), { type: 'array', bookType: 'xlsx' });
const leidaBase = P.leerExcelProveedores(bytesBase);
check(!leidaBase.error, 'la base descargada se vuelve a leer', leidaBase.error);
eq(leidaBase.filas.length, 5, 'la base descargada trae todos los proveedores');
eq(leidaBase.filas[0].id, '44444444-4444-4444-8444-444444444444', 'la base descargada trae el id (ordenada por nombre)');
const revalidada = P.validarFilasProveedores(leidaBase.filas, base);
check(revalidada.every((f) => f.estado === 'actualiza'), 'toda la base descargada se reconoce como actualización (sin falsos nuevos)');
check(revalidada.every((f) => f.errores.length === 0), 'toda la base descargada pasa la validación, incluso con RIF repetido');

// La plantilla vacía sí tiene las 11 columnas y no tiene datos.
const wbVacia = P.libroProveedores(null);
check(wbVacia.SheetNames.includes('Proveedores') && wbVacia.SheetNames.includes('Instrucciones') && wbVacia.SheetNames.includes('Ejemplos'), 'la plantilla trae Proveedores, Instrucciones y Ejemplos');
const aoaVacia = XLSX.utils.sheet_to_json(wbVacia.Sheets['Proveedores'], { header: 1, defval: '' });
eq(aoaVacia.length, 1, 'la hoja de carga de la plantilla vacía solo tiene el encabezado');
eq(aoaVacia[0][0], 'rif', 'la primera columna se llama rif');
eq(aoaVacia[0][10], 'id', 'la última columna es el id interno');

// ── La pantalla usa la librería y guarda TODO o NADA ─────────────────────────
const compras = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
check(compras.includes("from '../lib/proveedoresExcel'"), 'ComprasScreen usa la librería de Excel de proveedores');
check(compras.includes('descargarPlantillaProveedores'), 'la pantalla ofrece la plantilla vacía');
check(compras.includes('descargarBaseProveedores'), 'la pantalla ofrece descargar la base actual');
check(compras.includes('subirExcelProveedores'), 'la pantalla ofrece la carga masiva');
check(compras.includes("supabase.rpc('suppliers_upsert_bulk'"), 'la carga se guarda por la RPC transaccional');
check(compras.includes("f.estado === 'error' || !f.guardar"), 'la pantalla bloquea la carga si alguna fila tiene error');
check(compras.includes('nombre_comercial: nombreComercial.trim()'), 'el formulario guarda el nombre comercial');
check(compras.includes('contacto: contacto.trim()'), 'el formulario guarda la persona de contacto');
check(compras.includes('condicion_pago: condicionPago'), 'el formulario guarda la condición de pago');
check(compras.includes('moneda_preferida: monedaPreferida'), 'el formulario guarda la moneda preferida');
check(compras.includes('notas: notasProveedor.trim()'), 'el formulario guarda las notas del proveedor');

const tipos = fs.readFileSync(path.join(ROOT, 'src/types/database.ts'), 'utf8');
for (const campo of ['nombre_comercial', 'contacto', 'condicion_pago', 'moneda_preferida', 'notas']) {
  check(tipos.includes(`${campo}?: string | null;`), `Supplier tiene ${campo}`);
}

// ── Cierre ───────────────────────────────────────────────────────────────────
if (fallas.length) {
  console.log(`\n${ok} ok, ${fallas.length} fallas\n${fallas.join('\n')}\n`);
  process.exit(1);
}
console.log(`\n${ok} pasaron, 0 fallaron\n✅ Proveedores por Excel en orden.\n`);
