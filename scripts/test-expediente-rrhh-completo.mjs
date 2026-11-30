/*
 * Pruebas unitarias y de integración para el Expediente Integral de RRHH y Soportes Digitales:
 *  - `src/lib/expedienteRrhh.ts` (RIF, Pago Móvil / Banco 20 dígitos / Binance / TRC20, Salud 3 estados,
 *    Instrucción 01..07, Domicilio detallado, Soportes digitales sin DELETE físico, Vigencia de carnet,
 *    Cumpleañeros del día y serialización en `payroll_companies`).
 *  - `src/lib/hojaIngresoPdf.ts` (Hoja de Ingreso + Lista de Copias a Consignar en 2 páginas, llena/en blanco, escape XSS).
 *  - `src/lib/carnet.ts`, `src/lib/ficha.ts`, `src/lib/empleadosReporte.ts`, `src/lib/empleadosBuscar.ts`.
 *  - Verificación estática de `ExpedienteRrhhModal.tsx`, `expedienteRrhhStorage.ts`, `EmployeeCardScreen.tsx` y `EmpleadosScreen.tsx`.
 *
 * Ejecutar con:
 *   node scripts/test-expediente-rrhh-completo.mjs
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

// ── 1. Lógica pura de `expedienteRrhh.ts` ──
const expMod = loadTs('src/lib/expedienteRrhh.ts');

eq('RIF normaliza v279047543 a V-27904754-3', expMod.normalizarRifPersonal('v279047543'), 'V-27904754-3');
eq('RIF normaliza con espacios y minúsculas', expMod.normalizarRifPersonal(' e 81234567 1 '), 'E-81234567-1');
eq('RIF vacío devuelve cadena vacía', expMod.normalizarRifPersonal('   '), '');

// Validaciones de métodos de pago
eq(
  'Pago Móvil válido pasa sin error',
  expMod.validarMetodoPagoRrhh({
    id: '1',
    tipo: 'pago_movil',
    banco: '0102 - BANCO DE VENEZUELA',
    telefono: '0414-3103426',
    cedula: '27904754',
  }),
  null
);
ok(
  'Pago Móvil con teléfono inválido da error',
  Boolean(
    expMod.validarMetodoPagoRrhh({
      id: '2',
      tipo: 'pago_movil',
      banco: '0102 - BANCO DE VENEZUELA',
      telefono: '0212-3310000',
      cedula: '27904754',
    })
  )
);
eq(
  'Transferencia de 20 dígitos coincidente con código de banco pasa',
  expMod.validarMetodoPagoRrhh({
    id: '3',
    tipo: 'transferencia',
    banco: '0134 - BANESCO',
    cuenta: '01340031880311099999',
    titular: 'JUAN PEREZ',
    cedula: '27904754',
  }),
  null
);
ok(
  'Transferencia cuyo prefijo no coincide con el banco da error',
  Boolean(
    expMod.validarMetodoPagoRrhh({
      id: '4',
      tipo: 'transferencia',
      banco: '0102 - BANCO DE VENEZUELA',
      cuenta: '01340031880311099999',
      titular: 'JUAN PEREZ',
      cedula: '27904754',
    })
  )
);
eq(
  'Binance con usuario/correo válido pasa',
  expMod.validarMetodoPagoRrhh({ id: '5', tipo: 'binance', binanceUsuario: 'juan.perez@gmail.com' }),
  null
);
eq(
  'TRC20 válida de 34 caracteres Base58 empezando en T pasa',
  expMod.validarMetodoPagoRrhh({
    id: '6',
    tipo: 'trc20',
    trc20Direccion: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL',
  }),
  null
);
ok(
  'TRC20 con longitud o carácter inválido (0/O/I/l) es rechazada',
  Boolean(
    expMod.validarMetodoPagoRrhh({
      id: '7',
      tipo: 'trc20',
      trc20Direccion: 'T0OIl12345678901234567890123456789',
    })
  )
);
ok(
  'formatearMetodoPagoParaCopiar genera bloque legible para Binance',
  expMod
    .formatearMetodoPagoParaCopiar({ id: '5', tipo: 'binance', binanceUsuario: '192837465' })
    .includes('192837465')
);

// Salud en 3 estados (null / false / true)
const saludNo = expMod.normalizarSaludRrhh({
  tieneAlergias: false,
  alergiasDetalle: 'Penicilina vieja que debe limpiarse',
  tieneEnfermedad: true,
  enfermedadDetalle: 'Asma leve',
});
eq('Salud: marcar No limpia automáticamente el detalle residual', saludNo.alergiasDetalle, '');
eq('Salud: marcar Sí conserva el detalle', saludNo.enfermedadDetalle, 'Asma leve');
eq('textoCondicionSalud null -> Sin indicar', expMod.textoCondicionSalud(null, ''), 'Sin indicar');
eq('textoCondicionSalud false -> No', expMod.textoCondicionSalud(false, 'algo'), 'No');
eq('textoCondicionSalud true -> Sí · detalle', expMod.textoCondicionSalud(true, 'Polvo'), 'Sí · Polvo');

// Grados de instrucción (01..07) + sueldo con coma decimal
eq('Grado universitario devuelve código 05', expMod.etiquetaGradoInstruccionRrhh('universitario'), '05 · Universitario');
const expNorm = expMod.normalizarExpedienteRrhh({
  rif: 'v198887776',
  paisNacimiento: 'venezuela',
  carnetVence: '2027-06-30',
  gradoInstruccion: 'tsu',
  tituloObtenido: 'tsu en administracion',
  ultimoTrabajo: { empresa: 'constructora norte', cargo: 'asistente', duracion: '2 años', sueldo: '380,50', moneda: 'USD' },
  domicilio: {
    calleAvenida: 'av soublette',
    casaEdificio: 'res mar azul',
    pisoNivel: '3',
    numeroInmueble: '3-B',
    puntoReferencia: 'frente a la plaza',
    parroquia: 'la guaira',
    municipio: 'vargas',
    estado: 'la guaira',
    condicionInmueble: 'alquilada',
    tipoVivienda: 'apartamento',
    tiempoResidencia: '4 años',
  },
  soportes: [
    { id: 's1', tipo: 'cedula', nombreArchivo: 'ci.pdf', url: 'https://x/ci.pdf', kind: 'pdf', fecha: '2026-11-30' },
    { id: 's2', tipo: 'rif', nombreArchivo: 'rif.pdf', url: 'https://x/rif.pdf', kind: 'pdf', fecha: '2026-11-30' },
    { id: 's3', tipo: 'cv', nombreArchivo: 'cv.pdf', url: 'https://x/cv.pdf', kind: 'pdf', fecha: '2026-11-30', anulado: true },
  ],
});
eq('normalizarExpedienteRrhh convierte sueldo con coma decimal', expNorm.ultimoTrabajo.sueldo, 380.5);
eq('normalizarExpedienteRrhh normaliza RIF', expNorm.rif, 'V-19888777-6');
ok(
  'componerDireccionCompleta arma línea con piso, número, referencia y parroquia',
  expMod.componerDireccionCompleta(expNorm.domicilio).includes('PISO/NIVEL 3, N° 3-B, (REF: FRENTE A LA PLAZA), PQ. LA GUAIRA')
);

// Soportes activos vs anulados (regla: nada se borra físicamente)
eq('soportes conserva el registro anulado en el arreglo completo', expNorm.soportes.length, 3);
eq('soportesActivosExpediente excluye los marcados con anulado: true', expMod.soportesActivosExpediente(expNorm).length, 2);
const rec = expMod.resumenRecaudosExpediente(expNorm);
eq('resumenRecaudosExpediente cuenta 2/4 básicos cuando CV fue anulado', rec.cargadosBasicos, 2);
eq('resumenRecaudosExpediente reporta faltantes CV y Tipiaje', rec.faltantesBasicos, ['CV', 'Tipiaje']);

// Vigencia de carnet
eq('estadoVigenciaCarnet sin fecha', expMod.estadoVigenciaCarnet('', '2026-11-30').estado, 'sin_fecha');
eq('estadoVigenciaCarnet vigente (>30 días)', expMod.estadoVigenciaCarnet('2027-06-30', '2026-11-30').estado, 'vigente');
eq('estadoVigenciaCarnet por_vencer (<=30 días)', expMod.estadoVigenciaCarnet('2026-12-15', '2026-11-30').estado, 'por_vencer');
eq('estadoVigenciaCarnet vencido', expMod.estadoVigenciaCarnet('2026-11-29', '2026-11-30').estado, 'vencido');

// Cumpleañeros del día
const cumple = expMod.obtenerCumpleanerosHoy(
  [
    { id: 'e1', first_name: 'ANA', last_name: 'GOMEZ', birth_date: '1996-11-30', status: 'activo', cargo: 'ANALISTA' },
    { id: 'e2', first_name: 'LUIS', last_name: 'DIAZ', birth_date: '1990-11-30', status: 'inactivo', cargo: 'OBRERO' },
    { id: 'e3', first_name: 'PEDRO', last_name: 'RUIZ', birth_date: '1992-05-14', status: 'activo', cargo: 'CHOFER' },
  ],
  '2026-11-30'
);
eq('obtenerCumpleanerosHoy devuelve solo empleados activos que cumplen hoy', cumple.length, 1);
eq('obtenerCumpleanerosHoy calcula edad cumplida exacta', cumple[0].edadCumplida, 30);

// Serialización en payroll_companies
const payloadRow = expMod.construirPayloadExpedienteEmpresa('emp-99', expNorm);
const mapaExtraido = expMod.extraerMapaExpedienteDeEmpresas([{ id: 'r1', name: payloadRow }]);
eq('extraerMapaExpedienteDeEmpresas reconstruye RIF y domicilio', mapaExtraido['emp-99'].rif, 'V-19888777-6');

// ── 2. Carga familiar ampliada (`empleadosCargaFamiliar.ts`) ──
const famMod = loadTs('src/lib/empleadosCargaFamiliar.ts');
const famNorm = famMod.normalizarFamiliar({
  parentesco: 'hijo',
  nombre: 'Sofía Pérez',
  edad: 9,
  cedula: '35111222',
  estudia: true,
  condicionMedica: true,
  observacion: 'Usa lentes',
  soportes: [
    { id: 'sf1', tipo: 'partida_nacimiento', url: 'https://x/pn.pdf', nombre: 'pn.pdf', kind: 'pdf', fecha: '2026-11-30' },
  ],
});
eq('normalizarFamiliar preserva cédula, estudia, condición médica y soportes', famNorm?.cedula, '35111222');
eq('normalizarFamiliar preserva arreglo de soportes del familiar', famNorm?.soportes?.length, 1);
eq('normalizarFamiliar preserva estudia=true', famNorm?.estudia, true);
ok(
  'formatearDetalleCompletoFamiliar muestra C.I. y etiquetas médicas/estudio',
  famMod.formatearDetalleCompletoFamiliar(famNorm).includes('C.I. 35111222') &&
    famMod.formatearDetalleCompletoFamiliar(famNorm).includes('Estudia')
);

// ── 3. Hoja de Ingreso PDF de 2 páginas (`hojaIngresoPdf.ts`) ──
const hojaMod = loadTs('src/lib/hojaIngresoPdf.ts');
const empMock = {
  id: 'emp-99',
  first_name: 'CARLOS <script>alert(1)</script>',
  last_name: 'MENDOZA',
  cedula: '20111222',
  ficha_number: '0412',
  cargo: 'OPERADOR',
  department: 'OPERACIONES',
  hire_date: '2026-11-01',
  birth_date: '1994-03-10',
  blood_type: 'O+',
  phone: '0412-5551122',
  status: 'activo',
  expediente_rrhh: expNorm,
  carga_familiar: [famNorm],
};
const htmlLleno = hojaMod.generarHojaIngresoHtml({
  emp: empMock,
  exp: expNorm,
  cargaFamiliar: [famNorm],
  opciones: { incluirSegundaHojaChecklist: true },
});
ok('Hoja de ingreso incluye Página 1 (PLANILLA DE INGRESO)', htmlLleno.includes('PLANILLA DE INGRESO Y FICHA DE PERSONAL'));
ok('Hoja de ingreso incluye Página 2 (LISTA DE DOCUMENTOS A CONSIGNAR)', htmlLleno.includes('LISTA DE DOCUMENTOS A CONSIGNAR'));
ok('Hoja de ingreso escapa inyección HTML/XSS', !htmlLleno.includes('<script>alert(1)</script>') && htmlLleno.includes('&lt;script&gt;'));
ok('Hoja de ingreso marca como digital los soportes activos subidos (Cédula y RIF)', htmlLleno.includes('(Cargado en digital)'));

const htmlBlanco = hojaMod.generarHojaIngresoHtml({
  emp: empMock,
  exp: expNorm,
  cargaFamiliar: [famNorm],
  opciones: { modoEnBlanco: true, incluirSegundaHojaChecklist: true },
});
ok('Hoja de ingreso en modo enBlanco omite datos personales para llenar a mano', !htmlBlanco.includes('20111222'));

// ── 4. Carnet, Ficha, Buscador y Reporte ──
const carnetMod = loadTs('src/lib/carnet.ts');
const carnetConVence = carnetMod.carnetHtml(empMock, { qrSvg: '<svg></svg>' });
ok('Carnet muestra Vence: 30/06/2027 cuando tiene carnetVence', carnetConVence.includes('30/06/2027'));
const carnetSinVence = carnetMod.carnetHtml({ ...empMock, expediente_rrhh: {} }, { qrSvg: '<svg></svg>' });
ok('Carnet tradicional sin carnetVence no agrega fila Vence', !carnetSinVence.includes('>Vence<'));

const fichaMod = loadTs('src/lib/ficha.ts');
const fichaHtml = fichaMod.fichaEmpleadoHtml(empMock);
ok('Ficha PDF incluye RIF, grado de instrucción y soportes digitales', fichaHtml.includes('V-19888777-6') && fichaHtml.includes('04 · TSU') && fichaHtml.includes('Soportes digitales en expediente'));

const buscarMod = loadTs('src/lib/empleadosBuscar.ts');
ok(
  'Buscador encuentra al empleado por su RIF o por la cédula de un hijo',
  buscarMod.coincideEmpleado({ ...empMock, rif: 'V-19888777-6', carga_familiar: [famNorm] }, '19888777') &&
    buscarMod.coincideEmpleado({ ...empMock, rif: 'V-19888777-6', carga_familiar: [famNorm] }, '35111222')
);

const repMod = loadTs('src/lib/empleadosReporte.ts');
eq('Reporte tiene rif y gradoInstruccion apagados por defecto', repMod.OPCIONES_REPORTE_EMPLEADOS_DEFECTO.rif, false);
eq('Reporte tiene gradoInstruccion apagado por defecto', repMod.OPCIONES_REPORTE_EMPLEADOS_DEFECTO.gradoInstruccion, false);
const repConRif = repMod.cuerpoReporteEmpleados({
  empleados: [{ ...empMock, rif: 'V-19888777-6', grado_instruccion: '04 · TSU' }],
  opciones: { rif: true, gradoInstruccion: true },
});
ok('Reporte renderiza columnas RIF e Instrucción cuando se activan', repConRif.body.includes('V-19888777-6') && repConRif.body.includes('04 · TSU'));

// ── 5. Verificaciones de seguridad, UX y reglas no negociables en código fuente ──
const modalSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'ExpedienteRrhhModal.tsx'), 'utf8');
const storageSrc = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'expedienteRrhhStorage.ts'), 'utf8');
const cardScreenSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'EmployeeCardScreen.tsx'), 'utf8');
const empScreenSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'EmpleadosScreen.tsx'), 'utf8');

ok('ExpedienteRrhhModal ofrece siempre Cámara + Galería/PDF (Regla 4)', modalSrc.includes('📷 Cámara') && modalSrc.includes('🖼️ Galería / PDF'));
ok('expedienteRrhhStorage verifica .select("id") contra rechazos silenciosos de RLS', storageSrc.includes(".select('id')"));
ok('expedienteRrhhStorage nunca hace DELETE físico', !storageSrc.includes('.delete('));
ok('EmployeeCardScreen protege datos sensibles del expediente con !isAnonSession', cardScreenSrc.includes('!anon && data ? leerExpedienteRrhhEmpleado'));
ok('EmpleadosScreen conserva los 4 botones limpios y suma Expediente RRHH dentro de Documentos y Actas', empScreenSrc.includes('📋 Expediente RRHH y Soportes') && empScreenSrc.includes('🎂 Cumpleañero'));

if (fail > 0) {
  console.error(`\nFALLARON ${fail} pruebas:\n` + failures.join('\n'));
  process.exit(1);
}
console.log(`✅ OK — ${pass}/${pass} pruebas de Expediente Integral RRHH, Soportes Digitales y Hoja de Ingreso pasaron.`);
