/*
 * Pruebas unitarias y de integración para:
 *  1) 👨‍👩‍👧‍👦 Carga Familiar / Hijos de Empleados (`src/lib/empleadosCargaFamiliar.ts`,
 *     buscador `empleadosBuscar.ts`, `ficha.ts` y `empleadosReporte.ts`).
 *  2) 📂 Rediseño limpio de tarjetas en `EmpleadosScreen.tsx` (4 botones principales,
 *     menú agrupado «📂 Documentos y Actas» con los 6 documentos y gestión de foto
 *     con Cámara + Galería + Quitar al tocar el avatar).
 *
 * Ejecutar con:
 *   node scripts/test-empleados-carga-familiar-y-documentos.mjs
 */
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
function resolveTsPath(baseDir, specifier) {
  const candidates = [
    path.resolve(baseDir, specifier),
    path.resolve(baseDir, specifier + '.ts'),
    path.resolve(baseDir, specifier + '.tsx'),
    path.resolve(baseDir, specifier, 'index.ts'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`No se pudo resolver ${specifier} desde ${baseDir}`);
}

// Stubs livianos para módulos que importan assets de React Native / Expo (p. ej. pdf.ts)
const STUBS = {
  [path.join(ROOT, 'src', 'lib', 'pdf.ts')]: {
    pdfDocument: ({ title, subtitle, body, extraCss }) =>
      `<!doctype html><html><head><style>${extraCss || ''}</style></head><body><h1>${title}</h1><h2>${subtitle || ''}</h2>${body}</body></html>`,
  },
};

function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (STUBS[abs]) return STUBS[abs];
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const target = resolveTsPath(path.dirname(abs), id);
      return loadTs(target);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0;
let fail = 0;
const failures = [];

function eq(name, got, want) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) {
    pass++;
  } else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
}

function ok(name, cond) {
  eq(name, Boolean(cond), true);
}

const CF = loadTs('src/lib/empleadosCargaFamiliar.ts');
const Buscar = loadTs('src/lib/empleadosBuscar.ts');
const Ficha = loadTs('src/lib/ficha.ts');
const Rep = loadTs('src/lib/empleadosReporte.ts');

// ── 1) Cálculo de edad (fecha de nacimiento vs edad manual, bebés de 0 años, fechas inválidas) ──
{
  eq('cumpleaños ya pasó en el año', CF.calcularEdadDesdeFecha('2018-04-15', '2026-11-30'), 8);
  eq('cumpleaños exactamente hoy', CF.calcularEdadDesdeFecha('2018-11-30', '2026-11-30'), 8);
  eq('cumpleaños aún no llega este año', CF.calcularEdadDesdeFecha('2018-12-05', '2026-11-30'), 7);
  eq('bebé recién nacido (0 años no se pierde por falsy)', CF.calcularEdadDesdeFecha('2026-08-10', '2026-11-30'), 0);
  eq('acepta formato DD/MM/YYYY', CF.calcularEdadDesdeFecha('15/04/2019', '2026-11-30'), 7);
  eq('fecha futura devuelve null', CF.calcularEdadDesdeFecha('2028-01-01', '2026-11-30'), null);
  eq('fecha inexistente (31 feb) devuelve null', CF.calcularEdadDesdeFecha('2020-02-31', '2026-11-30'), null);

  const conFecha = CF.normalizarFamiliar({
    nombre: '  mateo   alonzo ',
    parentesco: 'hijo',
    fechaNacimiento: '2019-05-10',
    edadManual: 4, // desactualizada: debe mandar la fecha de nacimiento (7 años en nov-2026)
    sexo: 'M',
  });
  eq('nombre normalizado en mayúsculas', conFecha.nombre, 'MATEO ALONZO');
  eq('prioriza fechaNacimiento sobre edadManual', CF.edadEfectivaFamiliar(conFecha, '2026-11-30'), 7);
  eq('etiqueta Hijo cuando sexo=M', CF.etiquetaParentescoFamiliar(conFecha), 'Hijo');
  eq('detalle legible completo', CF.formatearDetalleFamiliar(conFecha, '2026-11-30'), 'MATEO ALONZO (Hijo · 7 años)');

  const soloEdadManual = CF.normalizarFamiliar({
    nombre: 'sofia alonzo',
    parentesco: 'hijo',
    edadManual: '1',
    sexo: 'F',
  });
  eq('cae a edadManual cuando no hay fechaNacimiento', CF.edadEfectivaFamiliar(soloEdadManual, '2026-11-30'), 1);
  eq('singular 1 año', CF.formatearEdadFamiliar(soloEdadManual, '2026-11-30'), '1 año');
  eq('etiqueta Hija cuando sexo=F', CF.etiquetaParentescoFamiliar(soloEdadManual), 'Hija');

  const bebeCero = CF.normalizarFamiliar({
    nombre: 'lucas alonzo',
    parentesco: 'hijo',
    edadManual: 0,
  });
  eq('edad manual 0 años se respeta', CF.formatearEdadFamiliar(bebeCero, '2026-11-30'), '0 años');

  const pareja = CF.normalizarFamiliar({
    nombre: 'maria perez',
    parentesco: 'pareja',
    sexo: 'F',
  });
  eq('pareja sin edad muestra solo parentesco', CF.formatearDetalleFamiliar(pareja, '2026-11-30'), 'MARIA PEREZ (Esposa / Pareja)');
}

// ── 2) Limpieza de lista («No tiene» = [], descarta tarjetas en blanco) y serialización multi-equipo ──
{
  const mezclada = CF.limpiarCargaFamiliar([
    { nombre: '   ', parentesco: 'hijo', edadManual: 5 }, // tarjeta en blanco → se descarta
    { nombre: 'juan perez', parentesco: 'hijo', edadManual: 9, sexo: 'M' },
    { nombre: 'carmen gomez', parentesco: 'padres', edadManual: 62, sexo: 'F' },
  ]);
  eq('descarta renglones vacíos y conserva válidos', mezclada.length, 2);
  eq('resumen de conteo separa hijos y familiares', CF.resumenConteoCargaFamiliar(mezclada), '1 hijo(a) + 1 familiar');
  eq('limpiar lista vacía (interruptor No)', CF.limpiarCargaFamiliar('[]'), []);

  const payload1 = CF.construirPayloadCargaFamiliarEmpresa('emp-01', mezclada);
  const payload2 = CF.construirPayloadCargaFamiliarEmpresa('emp-02', []);
  const mapaExtraido = CF.extraerMapaCargaFamiliarDeEmpresas([
    { id: '1', name: 'SOS LA GUAIRA' },
    { id: '2', name: payload1 },
    { id: '3', name: payload2 },
  ]);
  eq('extrae carga familiar de emp-01 desde payroll_companies', mapaExtraido['emp-01'].length, 2);
  eq('extrae arreglo vacío de emp-02 cuando marcó No', mapaExtraido['emp-02'], []);
  eq('leerCargaFamiliarEmpleado combina mapa', CF.leerCargaFamiliarEmpleado({ id: 'emp-01' }, mapaExtraido).length, 2);
}

// ── 3) Buscador de empleados encuentra también por nombre de hijo / carga familiar ──
{
  const emp = {
    first_name: 'ABRAHAM',
    last_name: 'ALONZO',
    cedula: '27904754',
    cargo: 'AUXILIAR ADMINISTRATIVO',
    carga_familiar: [{ nombre: 'MATEO ALONZO', parentesco: 'hijo', edadManual: 6 }],
  };
  ok('encuentra al trabajador buscando el nombre de su hijo', Buscar.coincideEmpleado(emp, 'mateo', ['SOS LA GUAIRA']));
  ok('sigue encontrando por cédula y apellido', Buscar.coincideEmpleado(emp, 'alonzo 2790', ['SOS LA GUAIRA']));
}

// ── 4) Ficha PDF y Reporte PDF de Empleados (escape XSS + columna opcional apagada por defecto) ──
{
  const empMock = {
    id: 'emp-xss',
    first_name: 'CARLOS',
    last_name: 'RUIZ',
    cedula: '19888777',
    cargo: 'OPERADOR',
    status: 'activo',
    carga_familiar: [
      { nombre: 'ANA <SCRIPT>ALERT(1)</SCRIPT>', parentesco: 'hijo', edadManual: 5, sexo: 'F' },
    ],
  };

  const htmlFicha = Ficha.fichaEmpleadoHtml(empMock);
  ok('ficha PDF incluye sección Carga familiar / Hijos', htmlFicha.includes('Carga familiar / Hijos (1)'));
  ok('ficha PDF escapa HTML peligroso', !htmlFicha.includes('<SCRIPT>') && htmlFicha.includes('&lt;SCRIPT&gt;'));

  eq('columna cargaFamiliar viene apagada por defecto en el reporte', Rep.OPCIONES_REPORTE_EMPLEADOS_DEFECTO.cargaFamiliar, false);

  const repDefecto = Rep.cuerpoReporteEmpleados({
    empleados: [empMock],
    estadoTxt: 'Activos',
    empresaTxt: 'Todas',
    cargoTxt: 'Todos',
  });
  ok('reporte por defecto no altera columnas habituales', !repDefecto.body.includes('<th>Hijos / Carga familiar</th>'));

  const repConCarga = Rep.cuerpoReporteEmpleados({
    empleados: [empMock],
    estadoTxt: 'Activos',
    empresaTxt: 'Todas',
    cargoTxt: 'Todos',
    opciones: { cargaFamiliar: true },
  });
  ok('reporte con cargaFamiliar=true muestra cabecera y datos', repConCarga.body.includes('<th>Hijos / Carga familiar</th>'));
  ok('reporte escapa HTML en carga familiar', !repConCarga.body.includes('<SCRIPT>') && repConCarga.body.includes('&lt;SCRIPT&gt;'));
}

// ── 5) Verificación estructural de EmpleadosScreen, RecordForm y photo.ts ──
{
  const screenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/EmpleadosScreen.tsx'), 'utf8');
  const formSrc = fs.readFileSync(path.join(ROOT, 'src/components/RecordForm.tsx'), 'utf8');
  const photoSrc = fs.readFileSync(path.join(ROOT, 'src/lib/photo.ts'), 'utf8');

  ok('EmpleadosScreen tiene el botón agrupador 📂 Documentos y Actas', screenSrc.includes('📂 Documentos y Actas'));
  ok('EmpleadosScreen conserva Constancia de trabajo en el menú', screenSrc.includes('📃 Constancia de trabajo'));
  ok('EmpleadosScreen conserva Constancia de carnet en el menú', screenSrc.includes('📄 Const. carnet'));
  ok('EmpleadosScreen conserva Carta Banco Tercero en el menú', screenSrc.includes('🤝 Carta Banco Tercero'));
  ok('EmpleadosScreen conserva Acta de compromiso en el menú', screenSrc.includes('🤝 Acta de compromiso'));
  ok('EmpleadosScreen conserva Acta de recepción en el menú', screenSrc.includes('📥 Acta de recepción'));
  ok('EmpleadosScreen conserva Amonestación en el menú', screenSrc.includes('⚠️ Amonestación'));
  ok('Modal de foto ofrece Cámara Y Galería (Regla 4)', screenSrc.includes('📷 Tomar foto (Cámara)') && screenSrc.includes('🖼️ Elegir de galería'));
  ok('Modal de foto ofrece Quitar foto actual', screenSrc.includes('🗑️ Quitar foto actual'));
  ok('RecordForm define CargaFamiliarField a nivel superior', /\nfunction CargaFamiliarField\b/.test(formSrc));
  ok('photo.ts soporta modos explícitos camera y gallery', photoSrc.includes("mode: 'auto' | 'camera' | 'gallery'"));
}

if (fail > 0) {
  console.error(`\nFALLARON ${fail} prueba(s) de ${pass + fail}:\n` + failures.join('\n'));
  process.exit(1);
} else {
  console.log(`✓ ${pass} pruebas pasaron exitosamente (Carga Familiar + Menú Documentos y Actas + Foto Avatar).`);
}
