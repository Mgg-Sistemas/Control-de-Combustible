// Pruebas unitarias de supervisión de empleados y contactos por Encargado de Cocina (07-dic-2026).
// Ejecutar: node scripts/test-comida-encargados-empleados.mjs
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

const enc = loadTs('src/lib/comidaEncargados.ts');
const cobro = loadTs('src/lib/cobroComidas.ts');
const reporte = loadTs('src/lib/comidaReporte.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. mapaEncargadoPorEmpleado y contarAsignadosPorEncargado
const asigs = [
  { employee_id: 'emp-1', encargado_id: 'enc-A' },
  { employee_id: 'emp-2', encargado_id: 'enc-A' },
  { employee_id: 'emp-3', encargado_id: 'enc-B' },
];
const mapEmp = enc.mapaEncargadoPorEmpleado(asigs);
check('mapaEncargadoPorEmpleado mapea correctamente', mapEmp.get('emp-1') === 'enc-A' && mapEmp.get('emp-3') === 'enc-B');

const contactos = [
  { id: 'c1', encargado_id: 'enc-A', active: true },
  { id: 'c2', encargado_id: 'enc-A', active: false }, // inactivo no cuenta
  { id: 'c3', encargado_id: 'enc-B', active: true },
];
const cnt = enc.contarAsignadosPorEncargado(asigs, contactos);
check('contarAsignadosPorEncargado cuenta empleados y contactos activos', cnt.get('enc-A').empleados === 2 && cnt.get('enc-A').contactos === 1 && cnt.get('enc-B').empleados === 1 && cnt.get('enc-B').contactos === 1);

// 2. resolverEncargadoDeEntrega: snapshot congelado manda sobre el mapa actual
const mapCon = new Map([['c1', 'enc-A']]);
check('Snapshot encargado_id en entrega vence a asignación actual', enc.resolverEncargadoDeEntrega({ employee_id: 'emp-1', encargado_id: 'enc-OLD' }, mapCon, mapEmp) === 'enc-OLD');
check('Sin snapshot usa encargadoPorEmpleado para nómina', enc.resolverEncargadoDeEntrega({ employee_id: 'emp-1' }, mapCon, mapEmp) === 'enc-A');
check('Sin snapshot usa encargadoPorContacto para contacto', enc.resolverEncargadoDeEntrega({ contacto_id: 'c1' }, mapCon, mapEmp) === 'enc-A');
check('Sin asignación devuelve null', enc.resolverEncargadoDeEntrega({ employee_id: 'emp-999' }, mapCon, mapEmp) === null);

// 3. Reporte PDF: filtrarComidas filtra empleados Y contactos por encargado (respetando snapshot)
const entregas = {
  empresas: [],
  personas: [
    { id: 'd1', employee_id: 'emp-1', employee_name: 'Juan', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 1 },
    { id: 'd2', employee_id: 'emp-3', employee_name: 'Luis', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 1, encargado_id: 'enc-A' }, // snapshot enc-A aunque hoy es enc-B
    { id: 'd3', contacto_id: 'c1', employee_name: 'Ana', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 2 },
    { id: 'd4', employee_id: 'emp-sin', employee_name: 'Pedro', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 1 },
  ],
};
const fEncA = reporte.filtrarComidas(
  entregas,
  { ...reporte.FILTRO_COMIDA_TODO, desde: '2026-12-01', hasta: '2026-12-10', encargados: ['enc-A'] },
  mapCon,
  mapEmp,
);
check('filtrarComidas incluye empleado asignado, empleado con snapshot y contacto de enc-A', fEncA.personas.length === 3 && fEncA.personas.map((x) => x.id).join(',') === 'd1,d2,d3', JSON.stringify(fEncA.personas.map((x) => x.id)));

const fSinEnc = reporte.filtrarComidas(
  entregas,
  { ...reporte.FILTRO_COMIDA_TODO, desde: '2026-12-01', hasta: '2026-12-10', encargados: [reporte.SIN_ENCARGADO_FILTRO] },
  mapCon,
  mapEmp,
);
check('filtrarComidas con Sin encargado devuelve solo Pedro', fSinEnc.personas.length === 1 && fSinEnc.personas[0].id === 'd4');

// 4. Cobro de comidas: eje='encargado' agrupa empleados supervisados bajo su encargado y aplica precio/descuento del encargado
const precios = [
  { id: 'p-gen', categoria: 'almuerzo', precio: 6, desde: '2026-12-01', alcance_tipo: 'general' },
  { id: 'p-enc', categoria: 'almuerzo', precio: 5, desde: '2026-12-01', alcance_tipo: 'encargado', alcance_id: 'enc-A' },
];
const descuentos = [
  { id: 'd-enc', alcance_tipo: 'encargado', alcance_id: 'enc-A', categoria: 'todas', tipo_descuento: 'pct', valor: 10, desde: '2026-12-01' },
];
const fichas = new Map([
  ['emp-1', { companyId: 'EMP1', companyName: 'EMPRESA UNO' }],
  ['emp-sin', { companyId: 'EMP1', companyName: 'EMPRESA UNO' }],
]);
const cuentasEnc = cobro.calcularCobroComidas({
  empresas: [],
  personas: [
    { employee_id: 'emp-1', employee_name: 'Juan', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 2 },
    { employee_id: 'emp-sin', employee_name: 'Pedro', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 1 },
  ],
  empresaDePersona: fichas,
  precios,
  descuentos,
  encargados: new Map([['enc-A', 'Antoni Vargas']]),
  encargadoPorEmpleado: mapEmp,
  eje: 'encargado',
});
const ctaAntoni = cuentasEnc.find((c) => c.clave === 'enc-A');
const ctaSin = cuentasEnc.find((c) => c.clave === cobro.SIN_ENCARGADO);
// Juan: 2 x ($5 - 10% = $4.50) = $9.00, desc $1.00; Pedro: 1 x $6 = $6.00
check('Cobro por encargado agrupa a Juan bajo Antoni con precio especial + descuento ($9)', ctaAntoni && ctaAntoni.nombre === 'Antoni Vargas' && ctaAntoni.monto === 9 && ctaAntoni.descuentoTotal === 1, JSON.stringify(ctaAntoni));
check('Empleado sin encargado queda en Sin encargado a precio general ($6)', ctaSin && ctaSin.monto === 6, JSON.stringify(ctaSin));

// 5. Reporte PDF: agruparPersonas aplica el mismo precio + descuento del encargado a emp-1
const gPer = reporte.agruparPersonas(
  [{ id: 'd1', employee_id: 'emp-1', employee_name: 'Juan', meal_type: 'almuerzo', distribution_date: '2026-12-07', meals: 2 }],
  precios,
  undefined,
  { descuentos, encargadoPorEmpleado: mapEmp },
);
check('Reporte agruparPersonas aplica precio + descuento de encargado a empleado supervisado ($9)', gPer.length === 1 && gPer[0].monto === 9, JSON.stringify(gPer));

console.log(`test-comida-encargados-empleados: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
