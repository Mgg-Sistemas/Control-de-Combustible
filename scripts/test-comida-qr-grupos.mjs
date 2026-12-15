// Pruebas unitarias de QR grupales / por departamento en Comida (14-dic-2026).
// Ejecutar: node scripts/test-comida-qr-grupos.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const tsCache = new Map();
function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (tsCache.has(full)) return tsCache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  const localRequire = (spec) => {
    const target = path.resolve(path.dirname(full), spec);
    const tsPath = target.endsWith('.ts') ? target : `${target}.ts`;
    return loadTs(tsPath);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Intl,
    Map,
    Set,
    Number,
    Math,
    String,
    Array,
    Object,
    Boolean,
    RegExp,
  });
  tsCache.set(full, mod.exports);
  return mod.exports;
}

const Q = loadTs('src/lib/comidaQrGrupos.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const empleados = [
  { id: 'e1', first_name: 'Carlos', last_name: 'Rojas', cedula: '123', cargo: 'OPERADORES DE MAQUINARIA', department: 'OPERACIONES', status: 'activo' },
  { id: 'e2', first_name: 'Luis', last_name: 'Mora', cedula: '456', cargo: 'OPERADOR DE RETRO', department: 'OPERACIONES', status: 'activo' },
  { id: 'e3', first_name: 'Pedro', last_name: 'Díaz', cedula: '789', cargo: 'OPERADOR', department: 'OPERACIONES', status: 'inactivo' },
  { id: 'e4', first_name: 'Ana', last_name: 'Gómez', cedula: '321', cargo: 'ANALISTA', department: 'ADMINISTRATIVO', status: 'activo' },
  { id: 'e5', first_name: 'José', last_name: 'Pérez', cedula: '654', cargo: 'MECÁNICO', department: 'TALLER', status: 'activo' },
];

// 1. Modo auto_cargo con inclusión y exclusión manual (y excluye inactivos automáticamente)
const grpOperadores = { id: 'g1', nombre: 'Operadores', modo: 'auto_cargo', filtro_valor: 'OPERADOR', active: true };
const miembros = [
  { grupo_id: 'g1', employee_id: 'e5', tipo: 'incluir' }, // incluir mecánico manualmente
  { grupo_id: 'g1', employee_id: 'e2', tipo: 'excluir' }, // excluir a Luis manualmente
];

const ints = Q.resolverIntegrantesGrupoQr(grpOperadores, empleados, miembros);
check('auto_cargo incluye e1 (operador activo) + e5 (incluido), excluye e3 (inactivo) y e2 (excluido)',
  ints.map((x) => x.id).join(',') === 'e1,e5',
  JSON.stringify(ints.map((x) => x.id)));

// 1b. Filtro exacto 'OPERADORES DE MAQUINARIA' excluye 'OPERADOR VIAL'
const grpSoloMaq = { id: 'g-maq', nombre: 'Operadores Maquinaria', modo: 'auto_cargo', filtro_valor: 'OPERADORES DE MAQUINARIA', active: true };
const intsMaq = Q.resolverIntegrantesGrupoQr(grpSoloMaq, [
  ...empleados,
  { id: 'e6', first_name: 'Mario', last_name: 'Soto', cedula: '999', cargo: 'OPERADOR VIAL', department: 'OPERACIONES', status: 'activo' },
], []);
check('auto_cargo OPERADORES DE MAQUINARIA incluye solo e1 y excluye OPERADOR VIAL (e6)',
  intsMaq.length === 1 && intsMaq[0].id === 'e1',
  JSON.stringify(intsMaq.map((x) => x.id)));

// 2. Modo auto_depto (escalable a otros departamentos)
const grpAdmin = { id: 'g2', nombre: 'Administración', modo: 'auto_depto', filtro_valor: 'ADMINISTRATIVO', active: true };
const intsAdmin = Q.resolverIntegrantesGrupoQr(grpAdmin, empleados, []);
check('auto_depto agrupa departamento ADMINISTRATIVO (Ana)', intsAdmin.length === 1 && intsAdmin[0].id === 'e4');

// 3. Modo manual
const grpManual = { id: 'g3', nombre: 'Turno Especial', modo: 'manual', filtro_valor: null, active: true };
const intsManual = Q.resolverIntegrantesGrupoQr(grpManual, empleados, [
  { grupo_id: 'g3', employee_id: 'e4', tipo: 'incluir' },
  { grupo_id: 'g3', employee_id: 'e3', tipo: 'incluir' }, // inactivo nunca entra
]);
check('manual incluye solo activos marcados (e4, no e3 inactivo)', intsManual.length === 1 && intsManual[0].id === 'e4');

// 4. Anti-duplicidad al despachar
const entregasHoy = [
  { employee_id: 'e1', meal_type: 'almuerzo', delivered_at: '2026-12-14T16:10:00Z' },
  { employee_id: 'e5', meal_type: 'desayuno', delivered_at: '2026-12-14T12:00:00Z' },
];
const clasif = Q.clasificarParaDespachoGrupal(ints, entregasHoy, 'almuerzo');
check('clasificarParaDespachoGrupal separa listos (e5) y yaRetiraron (e1) para almuerzo',
  clasif.listos.map((x) => x.id).join(',') === 'e5' && clasif.yaRetiraron.map((x) => x.emp.id).join(',') === 'e1',
  JSON.stringify({ listos: clasif.listos.map((x) => x.id), ya: clasif.yaRetiraron.map((x) => x.emp.id) }));

// 5. Nota automática
check('notaDespachoQrGrupal genera texto esperado', Q.notaDespachoQrGrupal('Operadores') === 'Despachado por QR grupal: Operadores');

// 6. Validaciones
check('validarGrupoQr rechaza nombre vacío', Boolean(Q.validarGrupoQr({ nombre: '', modo: 'manual' }, [])));
check('validarGrupoQr rechaza duplicado activo', Boolean(Q.validarGrupoQr({ nombre: 'operadores', modo: 'auto_cargo', filtroValor: 'OPERADOR' }, [grpOperadores])));
check('validarGrupoQr rechaza auto_cargo sin filtroValor', Boolean(Q.validarGrupoQr({ nombre: 'Taller', modo: 'auto_cargo', filtroValor: '' }, [])));
check('validarGrupoQr acepta grupo válido', Q.validarGrupoQr({ nombre: 'Taller', modo: 'auto_depto', filtroValor: 'TALLER' }, [grpOperadores]) === null);

// 7. Integración en ScanQrScreen y CocinaScreen
const scanSrc = fs.readFileSync(path.resolve('src/screens/ScanQrScreen.tsx'), 'utf8');
const cocSrc = fs.readFileSync(path.resolve('src/screens/CocinaScreen.tsx'), 'utf8');
check('ScanQrScreen exporta parseComidaGrupoId', /export function parseComidaGrupoId/.test(scanSrc));
check('CocinaScreen integra parseComidaGrupoId y ComidaQrGrupoDespachoModal',
  /parseComidaGrupoId/.test(cocSrc) && /ComidaQrGrupoDespachoModal/.test(cocSrc));

// 8. Modo Pestaña Aparte (Nómina)
const gruposAp = [
  { id: 'carbozulia', label: 'Carbozulia', color: '#7C3AED', tipo: 'empresa', valor: 'carbozul', builtin: true },
  { id: 'seguridad', label: 'Seguridad', color: '#0891B2', tipo: 'cargo', valor: 'SEGURIDAD', builtin: true },
  { id: 'nomina_cdt', label: 'NOMINA CDT', color: '#0F766E', tipo: 'empresa', valor: 'NOMINA CDT' },
];
const empsAp = [
  { id: 'a1', first_name: 'Juan', last_name: 'CDT', status: 'activo', payroll_company_name: 'NOMINA CDT', cargo: 'OBRERO' },
  { id: 'a2', first_name: 'Maria', last_name: 'Carbo', status: 'activo', payroll_company_name: 'CARBOZULIA C.A.', cargo: 'ANALISTA' },
  { id: 'a3', first_name: 'Pedro', last_name: 'Inactivo', status: 'inactivo', payroll_company_name: 'NOMINA CDT', cargo: 'OBRERO' },
];
const grpAp = { id: 'gap1', nombre: 'Nómina CDT', modo: 'auto_depto', filtro_valor: Q.codificarFiltroAparte('nomina_cdt'), active: true };
const intsAp = Q.resolverIntegrantesGrupoQr(grpAp, empsAp, [], gruposAp);
check('Modo Pestaña Aparte resuelve solo activos de esa pestaña (a1)',
  intsAp.length === 1 && intsAp[0].id === 'a1',
  JSON.stringify(intsAp.map((x) => x.id)),
);
check('etiquetaModoGrupoQr muestra Pestaña aparte (Nómina): NOMINA CDT',
  Q.etiquetaModoGrupoQr(grpAp.modo, grpAp.filtro_valor, gruposAp) === 'Pestaña aparte (Nómina): NOMINA CDT',
  Q.etiquetaModoGrupoQr(grpAp.modo, grpAp.filtro_valor, gruposAp),
);

// 9. Descuento cruzado (Individual -> Grupal), cupo del día y nota de excepción Comida Extra
const cupo = Q.resumenCupoDiaGrupoQr(ints, [
  { id: 'd1', employee_id: 'e1', meal_type: 'almuerzo', meals: 2, delivered_at: '2026-12-15T16:10:00Z', note: '[EXCEPCIÓN COMIDA EXTRA +1]' },
  { id: 'd2', employee_id: 'e5', meal_type: 'desayuno', meals: 1, delivered_at: '2026-12-15T12:00:00Z' },
]);
check('resumenCupoDiaGrupoQr descuenta retiros individuales del cupo grupal y detecta extras',
  cupo.porComida.almuerzo.retirados === 1 &&
  cupo.porComida.almuerzo.disponibles === 1 &&
  cupo.porComida.almuerzo.totalRaciones === 2 &&
  cupo.porComida.almuerzo.extras === 1 &&
  cupo.porEmpleado.get('e1')?.length === 1,
  JSON.stringify(cupo.porComida),
);
const notaEx = Q.construirNotaComidaExtra('Despachado por QR grupal: Operadores', {
  autor: 'Cocina 1',
  motivo: 'Turno extendido',
  origen: 'Carnet individual',
});
check('construirNotaComidaExtra preserva nota previa y registra trazabilidad de excepción',
  notaEx.includes('Despachado por QR grupal: Operadores') &&
  notaEx.includes('EXCEPCIÓN COMIDA EXTRA +1') &&
  notaEx.includes('Por: Cocina 1') &&
  notaEx.includes('Motivo: Turno extendido'),
  notaEx,
);

// 10. Límite opcional de comidas por carnet grupal (ej. 40 integrantes -> límite 50)
const fLim = Q.combinarFiltroBaseYLimite('OPERADORES DE MAQUINARIA', 50);
check('combinarFiltroBaseYLimite y extraerFiltroBaseYLimite preservan base y límite',
  fLim === 'OPERADORES DE MAQUINARIA|LIMITE:50' &&
  Q.extraerFiltroBaseYLimite(fLim).base === 'OPERADORES DE MAQUINARIA' &&
  Q.extraerFiltroBaseYLimite(fLim).limite === 50,
  fLim,
);
const grpConLim = { ...grpOperadores, filtro_valor: fLim };
check('resolverIntegrantesGrupoQr sigue funcionando igual cuando filtro_valor trae |LIMITE:50',
  Q.resolverIntegrantesGrupoQr(grpConLim, empleados, []).length === 1,
);
check('cupoEfectivoGrupoQr devuelve 50 cuando límite está activo y 2 cuando no',
  Q.cupoEfectivoGrupoQr(grpConLim, 2) === 50 && Q.cupoEfectivoGrupoQr(grpOperadores, 2) === 2,
);
const cupoLim = Q.resumenCupoDiaGrupoQr(ints, [
  { id: 'd1', employee_id: 'e1', meal_type: 'almuerzo', meals: 1 },
  { id: 'd2', employee_id: null, meal_type: 'almuerzo', meals: 3, note: `Cupo ${Q.tagCupoAdicionalGrupoQr(grpConLim.id)}` },
], { limiteComidas: 50, grupoId: grpConLim.id });
check('resumenCupoDiaGrupoQr con límite 50 descuenta retiros individuales (1) + adicionales (3) = 46 disponibles',
  cupoLim.cupoLimite === 50 &&
  cupoLim.porComida.almuerzo.retirados === 1 &&
  cupoLim.porComida.almuerzo.adicionalesCupo === 3 &&
  cupoLim.porComida.almuerzo.disponibles === 46,
  JSON.stringify(cupoLim.porComida.almuerzo),
);

console.log(`test-comida-qr-grupos: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
