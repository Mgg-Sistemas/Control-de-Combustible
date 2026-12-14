// Pruebas unitarias de QR grupales / por departamento en Comida (14-dic-2026).
// Ejecutar: node scripts/test-comida-qr-grupos.mjs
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
  vm.runInNewContext(out, { module: mod, exports: mod.exports, console, Intl, Map, Set, Number, Math, String, Array, Object, Boolean });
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

console.log(`test-comida-qr-grupos: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
