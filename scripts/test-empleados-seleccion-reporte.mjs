// Pruebas unitarias de selección manual de personas para 📊 Reporte en Empleados (19-dic-2026).
// Ejecutar: node scripts/test-empleados-seleccion-reporte.mjs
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
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    console,
    Map,
    Set,
    String,
    Array,
    Object,
    Boolean,
    Number,
  });
  return mod.exports;
}

const SEL = loadTs('src/lib/empleadosSeleccionReporte.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const todos = [
  { id: 'e1', first_name: 'Carlos', last_name: 'Pérez' },
  { id: 'e2', first_name: 'Ana', last_name: 'Gómez' },
  { id: 'e3', first_name: 'Luis', last_name: 'Díaz' },
  { id: 'e4', first_name: 'María', last_name: 'Rojas' },
];

// 1) toggleSeleccionEmpleado agrega y quita sin mutar el Set original
{
  const s0 = new Set();
  const s1 = SEL.toggleSeleccionEmpleado(s0, 'e1');
  const s2 = SEL.toggleSeleccionEmpleado(s1, 'e2');
  const s3 = SEL.toggleSeleccionEmpleado(s2, 'e1');
  check('toggle agrega y quita inmutablemente', s0.size === 0 && s1.has('e1') && s2.size === 2 && !s3.has('e1') && s3.has('e2'));
}

// 2) marcarVisiblesEnSeleccion conserva selecciones previas de otra búsqueda
{
  const s0 = new Set(['e1']);
  const visibles = [todos[2], todos[3]]; // e3, e4
  const s1 = SEL.marcarVisiblesEnSeleccion(s0, visibles);
  check('marcarVisibles suma sin perder los ya marcados', s1.size === 3 && s1.has('e1') && s1.has('e3') && s1.has('e4'));
  const s2 = SEL.desmarcarVisiblesDeSeleccion(s1, [todos[2]]);
  check('desmarcarVisibles quita solo los visibles', s2.size === 2 && s2.has('e1') && !s2.has('e3') && s2.has('e4'));
}

// 3) Sin selección manual -> usa visibles tal cual
{
  const visibles = [todos[1], todos[3]];
  const res = SEL.resolverEmpleadosParaReporte(todos, visibles, new Set());
  check('Sin selección devuelve visibles sin alterar', !res.esSeleccionManual && res.lista.length === 2 && res.lista[0].id === 'e2');
}

// 4) Con selección manual -> incluye marcados aunque no estén en la búsqueda actual, respetando orden
{
  const visibles = [todos[3]]; // buscando "María"
  const sel = new Set(['e1', 'e2', 'e4']); // e1 y e2 se marcaron antes de buscar "María"
  const res = SEL.resolverEmpleadosParaReporte(todos, visibles, sel, (a, b) => a.first_name.localeCompare(b.first_name, 'es'));
  check(
    'Selección manual resuelve desde todos y respeta orden A→Z',
    res.esSeleccionManual && res.lista.map((x) => x.id).join(',') === 'e2,e1,e4',
    JSON.stringify(res.lista),
  );
}

// 5) Etiqueta singular y plural
check(
  'etiquetaSeleccionManualReporte maneja 0, singular y plural',
  SEL.etiquetaSeleccionManualReporte(0) === null &&
    SEL.etiquetaSeleccionManualReporte(1) === 'Selección manual: 1 persona' &&
    SEL.etiquetaSeleccionManualReporte(5) === 'Selección manual: 5 personas',
);

console.log(`test-empleados-seleccion-reporte: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
