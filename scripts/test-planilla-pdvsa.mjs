// Pruebas unitarias de la Planilla Oficial PDVSA (07-dic-2026).
// Ejecutar: node scripts/test-planilla-pdvsa.mjs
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

const pdvsa = loadTs('src/lib/planillaPdvsa.ts');
const pdfGen = loadTs('src/lib/planillaPdvsaPdf.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const tanques = [
  { id: 't-r', name: 'R TANQUE DE COMBUSTIBLE', fuel: 'diesel', responsable: 'ROBINSSON ROA', active: true },
  { id: 't-w', name: 'W TANQUE DE COMBUSTIBLE', fuel: 'diesel', responsable: 'WILDEIBER ROA', active: true },
  { id: 't-g', name: 'TANQUE GASOLINA', fuel: 'gasolina', responsable: null, active: true },
];

const perfiles = new Map([
  ['u-rob', { id: 'u-rob', full_name: 'ROBINSSON ROA', role: 'operador' }],
  ['u-wil', { id: 'u-wil', full_name: 'WILDEIBER ROA', role: 'operador' }],
  ['u-sup', { id: 'u-sup', full_name: 'SUPERVISOR X', role: 'supervisor' }],
]);

const empresas = new Map([
  ['c1', { id: 'c1', name: 'GOBERNACIÓN DE LA GUAIRA', rif: 'G-20000123-4' }],
  ['c2', { id: 'c2', name: 'CORPOELEC', rif: 'G-20009999-1' }],
]);

const empleados = [
  { id: 'e1', first_name: 'Robinson', last_name: 'Roa', cedula: '18555111' },
  { id: 'e2', first_name: 'Wildeiber', last_name: 'Roa', cedula: '20444222' },
  { id: 'e3', first_name: 'Carlos', last_name: 'Méndez', cedula: '15123456' },
];

const despachos = [
  // Surtido en tanque de Robinson (aunque lo haya corregido/cargado un supervisor)
  {
    id: 'd1', dispatch_date: '2026-12-07', created_at: '2026-12-07T10:00:00Z', created_by: 'u-sup',
    tank_id: 't-r', liters: 120, driver_operator: 'Carlos Mendez',
    tank: tanques[0],
    machine: { code: 'EX-01', plate: 'ABC123', clasificacion: 'EXCAVADORA', company_id: 'c1' },
  },
  // Surtido en tanque sin responsable: cae al respaldo por usuario (WILDEIBER ROA)
  {
    id: 'd2', dispatch_date: '2026-12-07', created_at: '2026-12-07T11:00:00Z', created_by: 'u-wil',
    tank_id: 't-g', liters: 45, driver_operator: 'José Pérez',
    tank: tanques[2],
    vehicle: { plate: 'XYZ987', vehicle_type: 'CAMIONETA', company_id: 'c2' },
  },
  // Surtido en tanque de Wildeiber
  {
    id: 'd3', dispatch_date: '2026-12-07', created_at: '2026-12-07T12:00:00Z', created_by: 'u-wil',
    tank_id: 't-w', liters: 80, driver_operator: 'Pedro León',
    tank: tanques[1],
    apoyo_nombre: 'CAMIÓN VOLTEO APOYO', apoyo_placa: 'AP-01', apoyo_empresa: 'ALCALDÍA DE VARGAS',
  },
  // Ajuste manual de tanque: debe excluirse siempre
  {
    id: 'd4', dispatch_date: '2026-12-07', created_at: '2026-12-07T13:00:00Z', created_by: 'u-rob',
    tank_id: 't-r', liters: 500, driver_operator: '[AJUSTE_TANQUE] Ajuste', note: '[AJUSTE_TANQUE]',
    tank: tanques[0],
  },
];

// 1. Exclusión de ajustes manuales
check('esDespachoValidoPlanilla excluye [AJUSTE_TANQUE]', !pdvsa.esDespachoValidoPlanilla(despachos[3]));
check('esDespachoValidoPlanilla acepta despacho real', pdvsa.esDespachoValidoPlanilla(despachos[0]));

// 2. Resolución por tanque con respaldo en usuario
const r1 = pdvsa.resolverChoferSurtido(despachos[0], perfiles);
check('Despacho en tanque de Robinson va a ROBINSSON ROA aunque lo registre supervisor', r1.clave === 'ROBINSSON ROA', JSON.stringify(r1));
const r2 = pdvsa.resolverChoferSurtido(despachos[1], perfiles);
check('Despacho en tanque sin responsable cae al usuario created_by (WILDEIBER ROA)', r2.clave === 'WILDEIBER ROA', JSON.stringify(r2));

// 3. Búsqueda de C.I. tolerante a acentos y letras dobles (Robinson / Robinsson)
check('buscarCedulaPorNombre encuentra C.I. sin tildes', pdvsa.buscarCedulaPorNombre('Carlos Mendez', empleados) === '15123456');
check('buscarCedulaPorNombre tolera Robinsson vs Robinson', pdvsa.buscarCedulaPorNombre('ROBINSSON ROA', empleados) === '18555111');

// 4. Opciones de choferes separadas
const opts = pdvsa.extraerOpcionesChoferes(despachos, tanques, perfiles, empleados);
const optRob = opts.find((o) => o.clave === 'ROBINSSON ROA');
const optWil = opts.find((o) => o.clave === 'WILDEIBER ROA');
check('extraerOpcionesChoferes separa Robinson (1 desp, 120 L diésel) y Wildeiber (2 desp, 45 L gas + 80 L diésel)',
  optRob && optRob.conteo === 1 && optRob.diesel === 120 && optRob.ci === '18555111'
  && optWil && optWil.conteo === 2 && optWil.gasolina === 45 && optWil.diesel === 80 && optWil.ci === '20444222',
  JSON.stringify(opts));

// 5. Construcción de filas y overrides
const resRob = pdvsa.construirFilasPlanillaPdvsa(despachos, {
  choferClave: 'ROBINSSON ROA',
  empresasPorId: empresas,
  perfilesPorId: perfiles,
  empleados,
  overrides: { d1: { rifInstitucional: 'G-99999999-9' } },
});
check('Planilla Robinson mapea ente, override de RIF, placa, diésel y C.I. del chofer',
  resRob.filas.length === 1
  && resRob.filas[0].entePublico === 'GOBERNACIÓN DE LA GUAIRA'
  && resRob.filas[0].rifInstitucional === 'G-99999999-9'
  && resRob.filas[0].placa === 'ABC123'
  && resRob.filas[0].diesel === 120
  && resRob.filas[0].gasolina === 0
  && resRob.filas[0].ciChofer === '15123456'
  && resRob.totalDiesel === 120,
  JSON.stringify(resRob));

const resWil = pdvsa.construirFilasPlanillaPdvsa(despachos, {
  choferClave: 'WILDEIBER ROA',
  empresasPorId: empresas,
  perfilesPorId: perfiles,
  empleados,
});
check('Planilla Wildeiber incluye vehículo gasolina (45 L) + máquina de apoyo diésel (80 L)',
  resWil.filas.length === 2 && resWil.totalGasolina === 45 && resWil.totalDiesel === 80 && resWil.filas[1].entePublico === 'ALCALDÍA DE VARGAS',
  JSON.stringify(resWil));

// 6. Paginación oficial en bloques de 15 filas
const p1 = pdvsa.paginarFilasPlanilla(resRob.filas);
check('Con 1 despacho genera 1 hoja de 15 filas numeradas (14 en blanco para firma)', p1.length === 1 && p1[0].length === 15 && p1[0][14].numero === 15 && p1[0][14].fila === null);

const veinte = Array.from({ length: 20 }, (_, i) => ({ ...resRob.filas[0], id: `x${i}`, numero: i + 1 }));
const p2 = pdvsa.paginarFilasPlanilla(veinte);
check('Con 20 despachos pagina en 2 hojas de 15 filas (1..15 y 16..30)', p2.length === 2 && p2[0].length === 15 && p2[1].length === 15 && p2[1][0].numero === 16);

// 7. Generador HTML landscape oficial
const html = pdfGen.construirHtmlPlanillaPdvsa([
  {
    encabezado: {
      estacionServicio: 'Centro de Distribución El Playón',
      codigoSap: 'SAP-001',
      direccion: 'Sector Este, Vía Caraballeda',
      estado: 'La Guaira',
      fecha: '07/12/2026',
      representanteNombre: 'ROBINSSON ROA',
      representanteCi: '18555111',
    },
    filas: resRob.filas,
    totalGasolina: resRob.totalGasolina,
    totalDiesel: resRob.totalDiesel,
  },
]);
check('HTML incluye orientación landscape, título oficial PDVSA, columnas y totales',
  html.includes('letter landscape')
  && html.includes('VOLUMEN DE COMBUSTIBLES DESPACHADOS A ENTES PÚBLICOS DEL ESTADO')
  && html.includes('TOTAL LITROS ENTREGADOS')
  && html.includes('Representante de la E/S:')
  && html.includes('ROBINSSON ROA')
  && html.includes('SAP-001'));

console.log(`test-planilla-pdvsa: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
