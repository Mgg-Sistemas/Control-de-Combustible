// Pruebas unitarias de precios por alcance (general/empresa/encargado/contacto)
// y descuentos (% o $ por plato) en Comidas (07-dic-2026).
//
// Ejecutar: node scripts/test-comida-precios-descuentos.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath, mocks = {}) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  const req = (spec) => {
    if (spec in mocks) return mocks[spec];
    const resolved = path.resolve(path.dirname(full), spec.endsWith('.ts') ? spec : spec + '.ts');
    return loadTs(resolved, mocks);
  };
  vm.runInNewContext(out, { module: mod, exports: mod.exports, require: req, console, Intl, Date, Map, Set, Number, Math, String, Array, Object, Boolean });
  return mod.exports;
}

const cobro = loadTs('src/lib/cobroComidas.ts');
const reporte = loadTs('src/lib/comidaReporte.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) {
    ok++;
  } else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Prioridad de precios por alcance: contacto > empresa > encargado > general
const preciosMixtos = [
  { id: 'g1', categoria: 'almuerzo', precio: 6, desde: '2026-12-01', alcance_tipo: 'general', alcance_id: null },
  { id: 'e1', categoria: 'almuerzo', precio: 5.5, desde: '2026-12-01', alcance_tipo: 'encargado', alcance_id: 'enc-1' },
  { id: 'c1', categoria: 'almuerzo', precio: 5, desde: '2026-12-01', alcance_tipo: 'empresa', alcance_id: 'emp-1' },
  { id: 'k1', categoria: 'almuerzo', precio: 4.5, desde: '2026-12-01', alcance_tipo: 'contacto', alcance_id: 'con-1' },
  // Blindado de empresa en rango 12-05..12-07
  { id: 'c2', categoria: 'almuerzo', precio: 4.8, desde: '2026-12-05', hasta: '2026-12-07', alcance_tipo: 'empresa', alcance_id: 'emp-1' },
];

const rGen = cobro.precioComidaEn(preciosMixtos, 'almuerzo', '2026-12-06');
check('Sin contexto usa general ($6)', rGen && rGen.precio === 6, JSON.stringify(rGen));

const rEnc = cobro.precioComidaEn(preciosMixtos, 'almuerzo', '2026-12-06', { encargadoId: 'enc-1' });
check('Encargado vence a general ($5.5)', rEnc && rEnc.precio === 5.5, JSON.stringify(rEnc));

const rEmpBlind = cobro.precioComidaEn(preciosMixtos, 'almuerzo', '2026-12-06', { empresaId: 'emp-1', encargadoId: 'enc-1' });
check('Empresa blindado vence a empresa abierto y encargado ($4.8)', rEmpBlind && rEmpBlind.precio === 4.8, JSON.stringify(rEmpBlind));

const rEmpAbierto = cobro.precioComidaEn(preciosMixtos, 'almuerzo', '2026-12-08', { empresaId: 'emp-1', encargadoId: 'enc-1' });
check('Fuera de rango blindado usa empresa abierto ($5)', rEmpAbierto && rEmpAbierto.precio === 5, JSON.stringify(rEmpAbierto));

const rCon = cobro.precioComidaEn(preciosMixtos, 'almuerzo', '2026-12-06', { contactoId: 'con-1', empresaId: 'emp-1', encargadoId: 'enc-1' });
check('Contacto vence a empresa, encargado y general ($4.5)', rCon && rCon.precio === 4.5, JSON.stringify(rCon));

// 2. Descuentos: porcentaje y monto fijo, por categoría y "todas", y prioridad por alcance
const descuentos = [
  { id: 'd-emp-all', alcance_tipo: 'empresa', alcance_id: 'emp-1', categoria: 'todas', tipo_descuento: 'pct', valor: 10, desde: '2026-12-01', hasta: null },
  { id: 'd-emp-alm', alcance_tipo: 'empresa', alcance_id: 'emp-1', categoria: 'almuerzo', tipo_descuento: 'usd', valor: 1, desde: '2026-12-01', hasta: null },
  { id: 'd-enc-all', alcance_tipo: 'encargado', alcance_id: 'enc-1', categoria: 'todas', tipo_descuento: 'pct', valor: 20, desde: '2026-12-01', hasta: null },
  { id: 'd-con-all', alcance_tipo: 'contacto', alcance_id: 'con-1', categoria: 'todas', tipo_descuento: 'usd', valor: 0.5, desde: '2026-12-01', hasta: null },
  { id: 'd-anulado', alcance_tipo: 'empresa', alcance_id: 'emp-1', categoria: 'desayuno', tipo_descuento: 'pct', valor: 50, desde: '2026-12-01', hasta: null, anulada_at: '2026-12-02T00:00:00Z' },
];

const dEmpAlm = cobro.descuentoComidaEn(descuentos, 'almuerzo', '2026-12-06', { empresaId: 'emp-1' });
check('Descuento específico de categoría vence a "todas"', dEmpAlm && dEmpAlm.id === 'd-emp-alm', JSON.stringify(dEmpAlm));

const dEmpDes = cobro.descuentoComidaEn(descuentos, 'desayuno', '2026-12-06', { empresaId: 'emp-1' });
check('Descuento anulado se ignora y cae a "todas" (10%)', dEmpDes && dEmpDes.id === 'd-emp-all', JSON.stringify(dEmpDes));

const dCon = cobro.descuentoComidaEn(descuentos, 'almuerzo', '2026-12-06', { contactoId: 'con-1', empresaId: 'emp-1' });
check('Descuento de contacto vence a descuento de empresa', dCon && dCon.id === 'd-con-all', JSON.stringify(dCon));

// 3. Regla confirmada por el usuario: si tiene AMBOS (precio especial + descuento), se aplican AMBOS
const pAmbos = cobro.precioDeEntrega(
  preciosMixtos,
  'almuerzo',
  '2026-12-08',
  null,
  null,
  { empresaId: 'emp-1' },
  descuentos,
);
// Precio especial empresa abierto = $5.00; descuento específico almuerzo = -$1.00 => $4.00
check('Precio especial ($5) + descuento fijo ($1) = $4', pAmbos && pAmbos.precio === 4 && pAmbos.precioBase === 5 && pAmbos.descuentoUnit === 1, JSON.stringify(pAmbos));

const pAmbosPorc = cobro.precioDeEntrega(
  [
    { id: 'g-des', categoria: 'desayuno', precio: 5, desde: '2026-12-01' },
    { id: 'e-des', categoria: 'desayuno', precio: 4, desde: '2026-12-01', alcance_tipo: 'empresa', alcance_id: 'emp-1' },
  ],
  'desayuno',
  '2026-12-08',
  null,
  null,
  { empresaId: 'emp-1' },
  descuentos,
);
// Precio especial empresa = $4.00; descuento "todas" 10% = -$0.40 => $3.60
check('Precio especial ($4) + descuento porcentaje (10%) = $3.60', pAmbosPorc && pAmbosPorc.precio === 3.6 && pAmbosPorc.descuentoUnit === 0.4, JSON.stringify(pAmbosPorc));

// Descuento mayor al precio nunca deja precio negativo (piso $0)
const ap = cobro.aplicarDescuentoUnitario(1.5, { tipo_descuento: 'usd', valor: 5 });
check('Descuento mayor al precio deja precio en 0', ap.precioFinal === 0 && ap.descuentoUnit === 1.5, JSON.stringify(ap));

// 4. Integración en calcularCobroComidas: acumula monto neto y descuentoTotal
const cuentasCobro = cobro.calcularCobroComidas({
  empresas: [
    { company_id: 'emp-1', company_name: 'ACME', meal_type: 'almuerzo', meal_date: '2026-12-08', delivered: 10 },
  ],
  personas: [
    // Contacto con encargado enc-1 (20% descuento) y precio de encargado $5.50 => $4.40 x 2 = $8.80 (desc $2.20)
    { employee_id: null, contacto_id: 'con-2', employee_name: 'PEDRO', meal_type: 'almuerzo', distribution_date: '2026-12-08', meals: 2, cobrar_a: 'contacto' },
  ],
  empresaDePersona: new Map(),
  precios: preciosMixtos,
  descuentos,
  encargadoPorContacto: new Map([['con-2', 'enc-1']]),
});

const ctaAcme = cuentasCobro.find((c) => c.clave === 'emp-1');
check('Cobro ACME: 10 almuerzos x ($5 - $1) = $40 y desc $10', ctaAcme && ctaAcme.monto === 40 && ctaAcme.descuentoTotal === 10, JSON.stringify(ctaAcme));

const ctaPedro = cuentasCobro.find((c) => c.clave === 'contacto:con-2');
check('Cobro contacto con encargado: 2 x ($5.50 - 20%) = $8.80 y desc $2.20', ctaPedro && ctaPedro.monto === 8.8 && ctaPedro.descuentoTotal === 2.2, JSON.stringify(ctaPedro));

// 5. Integración en comidaReporte (agruparEmpresas, agruparPersonas, lineasDetalle)
const gEmp = reporte.agruparEmpresas(
  [{ company_id: 'emp-1', company_name: 'ACME', meal_type: 'almuerzo', meal_date: '2026-12-08', delivered: 10 }],
  preciosMixtos,
  undefined,
  { descuentos },
);
check('Reporte agruparEmpresas aplica precio especial + descuento ($40)', gEmp.length === 1 && gEmp[0].monto === 40, JSON.stringify(gEmp));

const gPer = reporte.agruparPersonas(
  [{ id: 'p1', employee_id: null, contacto_id: 'con-2', employee_name: 'PEDRO', meal_type: 'almuerzo', distribution_date: '2026-12-08', meals: 2, cobrar_a: 'contacto' }],
  preciosMixtos,
  undefined,
  { descuentos, encargadoPorContacto: new Map([['con-2', 'enc-1']]) },
);
check('Reporte agruparPersonas aplica precio encargado + descuento ($8.80)', gPer.length === 1 && gPer[0].monto === 8.8, JSON.stringify(gPer));

// 6. Validación de descuento
check('Validación rechaza porcentaje > 100', Boolean(cobro.validarDescuentoComida({ alcanceTipo: 'empresa', alcanceId: 'emp-1', tipoDescuento: 'pct', valor: 120, desde: '2026-12-07' })));
check('Validación rechaza sin alcanceId', Boolean(cobro.validarDescuentoComida({ alcanceTipo: 'empresa', alcanceId: '', tipoDescuento: 'pct', valor: 10, desde: '2026-12-07' })));
check('Validación rechaza hasta < desde', Boolean(cobro.validarDescuentoComida({ alcanceTipo: 'empresa', alcanceId: 'emp-1', tipoDescuento: 'usd', valor: 1, desde: '2026-12-10', hasta: '2026-12-05' })));
check('Validación acepta descuento válido', cobro.validarDescuentoComida({ alcanceTipo: 'empresa', alcanceId: 'emp-1', tipoDescuento: 'pct', valor: 15, desde: '2026-12-07', hasta: '2026-12-31' }) === null);

console.log(`test-comida-precios-descuentos: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
