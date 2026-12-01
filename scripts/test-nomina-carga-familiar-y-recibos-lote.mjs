/*
 * Pruebas unitarias y de integración para (01-dic-2026):
 *  1) 👨‍👩‍👧‍👦 Filtros, contadores y agrupación por Carga Familiar e Hijos en Nómina
 *     (`src/lib/empleadosCargaFamiliar.ts` + `src/lib/empleadosReporte.ts`).
 *  2) 🖨️ Impresión de TODOS los recibos de pago de una sola vez (1/hoja y 2/hoja con corte)
 *     (`src/lib/nominaRecibosLote.ts`).
 *  3) Cableado en `EmpleadosScreen.tsx`, `PagoPersonalScreen.tsx`, `PagoPorPersona.tsx`,
 *     `NominaScreen.tsx` y `ManualScreen.tsx`.
 *
 * Ejecutar con:
 *   node scripts/test-nomina-carga-familiar-y-recibos-lote.mjs
 */
import assert from 'node:assert/strict';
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
  const full = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (STUBS[full]) return STUBS[full];
  if (cache.has(full)) return cache.get(full).exports;

  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.React,
    },
    fileName: full,
  });

  const mod = new Module(full);
  mod.filename = full;
  mod.paths = Module._nodeModulePaths(path.dirname(full));
  cache.set(full, mod);

  const origRequire = mod.require.bind(mod);
  mod.require = (spec) => {
    if (spec.startsWith('.')) {
      const target = resolveTsPath(path.dirname(full), spec);
      return loadTs(target);
    }
    return origRequire(spec);
  };
  mod._compile(out.outputText, full);
  return mod.exports;
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

console.log('🧪 Ejecutando pruebas de Carga Familiar / Hijos y Recibos en Lote…');

const famLib = loadTs('src/lib/empleadosCargaFamiliar.ts');
const repLib = loadTs('src/lib/empleadosReporte.ts');
const loteLib = loadTs('src/lib/nominaRecibosLote.ts');

const HOY_REF = '2026-12-01';

const PLANTILLA_MOCK = [
  {
    id: 'emp-1',
    nombre: 'CARLOS PÉREZ',
    carga: famLib.limpiarCargaFamiliar([
      { nombre: 'MATEO PÉREZ', parentesco: 'hijo', fechaNacimiento: '2021-05-10', sexo: 'M' }, // 5 años
      { nombre: 'SOFÍA PÉREZ', parentesco: 'hijo', fechaNacimiento: '2010-03-15', sexo: 'F' }, // 16 años
      { nombre: 'LAURA GÓMEZ', parentesco: 'pareja', edadManual: 34, sexo: 'F' },
    ]),
  },
  {
    id: 'emp-2',
    nombre: 'MARÍA RODRÍGUEZ',
    carga: famLib.limpiarCargaFamiliar([
      { nombre: 'ANDRÉS RODRÍGUEZ', parentesco: 'hijo', fechaNacimiento: '2005-01-20', sexo: 'M' }, // 21 años (mayor)
    ]),
  },
  {
    id: 'emp-3',
    nombre: 'JOSÉ HERNÁNDEZ',
    carga: famLib.limpiarCargaFamiliar([
      { nombre: 'CARMEN HERNÁNDEZ', parentesco: 'padres', edadManual: 68, sexo: 'F' },
    ]),
  },
  {
    id: 'emp-4',
    nombre: 'ANA SIN CARGA',
    carga: [],
  },
];

// ── 1) Filtros de Carga Familiar e Hijos ─────────────────────────────────────

test('Contadores globales de carga familiar e hijos cuadran exactamente', () => {
  const res = famLib.contarResumenCargaFamiliar(PLANTILLA_MOCK, (p) => p.carga, HOY_REF);
  assert.equal(res.totalPersonas, 4);
  assert.equal(res.conCarga, 3);
  assert.equal(res.sinCarga, 1);
  assert.equal(res.conHijos, 2);
  assert.equal(res.sinHijos, 2);
  assert.equal(res.conHijosMenores, 1);
  assert.equal(res.conPareja, 1);
  assert.equal(res.conPadres, 1);
  assert.equal(res.totalFamiliares, 5);
  assert.equal(res.totalHijos, 3);
  assert.equal(res.totalHijosMenores, 2);
  assert.equal(res.totalNinos, 2);
  assert.equal(res.totalNinas, 1);
  assert.equal(res.personasConNinos, 2);
  assert.equal(res.personasConNinas, 1);
});

test('Filtro por carga familiar: con_carga, sin_carga, con_pareja y con_padres', () => {
  const f = (crit) =>
    PLANTILLA_MOCK.filter((p) => famLib.cumpleFiltroCargaFamiliarEHijos(p.carga, crit, HOY_REF)).map((p) => p.id);

  assert.deepEqual(f({ carga: 'todos' }), ['emp-1', 'emp-2', 'emp-3', 'emp-4']);
  assert.deepEqual(f({ carga: 'con_carga' }), ['emp-1', 'emp-2', 'emp-3']);
  assert.deepEqual(f({ carga: 'sin_carga' }), ['emp-4']);
  assert.deepEqual(f({ carga: 'con_pareja' }), ['emp-1']);
  assert.deepEqual(f({ carga: 'con_padres' }), ['emp-3']);
});

test('Filtro por hijos: con_hijos, sin_hijos y menores_18', () => {
  const f = (crit) =>
    PLANTILLA_MOCK.filter((p) => famLib.cumpleFiltroCargaFamiliarEHijos(p.carga, crit, HOY_REF)).map((p) => p.id);

  assert.deepEqual(f({ hijos: 'con_hijos' }), ['emp-1', 'emp-2']);
  assert.deepEqual(f({ hijos: 'sin_hijos' }), ['emp-3', 'emp-4']);
  assert.deepEqual(f({ hijos: 'menores_18' }), ['emp-1']);
  // Combinado: con carga familiar PERO sin hijos -> solo José (tiene a su madre)
  assert.deepEqual(f({ carga: 'con_carga', hijos: 'sin_hijos' }), ['emp-3']);
});

test('Caso borde crítico: sexo + rango de edad evalúan al MISMO hijo/a (no cruzan hijos distintos)', () => {
  const f = (crit) =>
    PLANTILLA_MOCK.filter((p) => famLib.cumpleFiltroCargaFamiliarEHijos(p.carga, crit, HOY_REF)).map((p) => p.id);

  // emp-1 tiene un niño de 5 años y una niña de 16 años.
  // Si filtramos Niñas (F) entre 0 y 10 años, NO debe pasar emp-1:
  assert.deepEqual(f({ sexoHijo: 'F', edadHijoMin: 0, edadHijoMax: 10 }), []);
  // Si filtramos Niñas (F) entre 12 y 17 años, SÍ pasa emp-1:
  assert.deepEqual(f({ sexoHijo: 'F', edadHijoMin: '12', edadHijoMax: '17' }), ['emp-1']);
  // Si el usuario escribe Desde=10 y Hasta=4 al revés (o con coma), invierte solo y encuentra al niño de 5:
  assert.deepEqual(f({ sexoHijo: 'M', edadHijoMin: '10,0', edadHijoMax: '4' }), ['emp-1']);
  // Hijo mayor de 18 (desde 18): encuentra a emp-2 (hijo de 21 años)
  assert.deepEqual(f({ edadHijoMin: 18 }), ['emp-2']);
});

test('Agrupación por hijos y por carga familiar conserva todos los elementos sin perder ninguno', () => {
  const gHijos = famLib.agruparPorCargaFamiliarOHijos(PLANTILLA_MOCK, 'hijos', (p) => p.carga);
  assert.equal(gHijos.length, 2);
  assert.equal(gHijos[0].titulo, 'Con hijos');
  assert.deepEqual(gHijos[0].empleados.map((x) => x.id), ['emp-1', 'emp-2']);
  assert.equal(gHijos[1].titulo, 'Sin hijos');
  assert.deepEqual(gHijos[1].empleados.map((x) => x.id), ['emp-3', 'emp-4']);

  const gCarga = famLib.agruparPorCargaFamiliarOHijos(PLANTILLA_MOCK, 'carga', (p) => p.carga);
  assert.equal(gCarga.length, 2);
  assert.equal(gCarga[0].empleados.length, 3);
  assert.equal(gCarga[1].empleados.length, 1);
});

test('Etiqueta de filtro familiar y reflejo en el Reporte PDF de Empleados', () => {
  const lbl = famLib.etiquetaFiltroCargaFamiliar({
    carga: 'con_carga',
    hijos: 'menores_18',
    sexoHijo: 'F',
    edadHijoMin: 0,
    edadHijoMax: 12,
  });
  assert.equal(lbl, 'Con carga familiar · Hijos menores de 18 años · Hijas hembras (Niñas) · Edad hijo: 0 a 12 años');

  const rep = repLib.cuerpoReporteEmpleados({
    empleados: [
      {
        id: 'emp-1',
        first_name: 'CARLOS',
        last_name: 'PÉREZ',
        cedula: 'V-15000111',
        cargo: 'OPERADOR',
        status: 'activo',
        carga_familiar: PLANTILLA_MOCK[0].carga,
      },
    ],
    estadoTxt: 'Activos',
    empresaTxt: 'Todas',
    cargoTxt: 'Todos los cargos',
    cargaFamiliarTxt: 'Con hijos',
    opciones: { cargaFamiliar: true, cabeceraFiltros: true, cuadrosResumen: true, listadoPersonas: true },
  });
  assert.ok(rep.body.includes('<b>Carga familiar / hijos:</b> Con hijos'));
  assert.ok(rep.body.includes('Con hijos (2 hijos)'));
  assert.ok(rep.body.includes('MATEO PÉREZ'));
});

// ── 2) Impresión de TODOS los recibos de pago de una sola vez ────────────────

test('filtrarRecibosImprimibles separa renglones con monto > 0 de renglones en $0', () => {
  const filas = [
    { id: '1', total: 120 },
    { id: '2', total: 0 },
    { id: '3', total: 85.5 },
  ];
  const rAuto = loteLib.filtrarRecibosImprimibles(filas, (x) => x.total, true);
  assert.deepEqual(rAuto.imprimibles.map((x) => x.id), ['1', '3']);
  assert.deepEqual(rAuto.omitidosSinMonto.map((x) => x.id), ['2']);

  const rManual = loteLib.filtrarRecibosImprimibles(filas, (x) => x.total, false);
  assert.equal(rManual.imprimibles.length, 3);
  assert.equal(rManual.omitidosSinMonto.length, 0);
});

test('armarRecibosLotePagoPersonal genera 1 página por recibo (sin hoja blanca extra) y escapa HTML', () => {
  const html1 = loteLib.armarRecibosLotePagoPersonal({
    empresaNombre: 'SOS LA GUAIRA',
    periodoNombre: 'SEMANA 48',
    periodoTipoLabel: 'Semana',
    modoPago: 'dia',
    modoLabel: 'Por día',
    unidadModo: 'día(s)',
    fechaDesde: '2026-11-24',
    fechaHasta: '2026-11-30',
    tasaPeriodo: 50,
    porHoja: 1,
    items: [
      {
        id: 'i1',
        person_name: 'PEDRO <script>alert(1)</script>',
        cargo: 'OPERADOR DE RETROEXCAVADORA',
        cedula: 'V-18222333',
        source: 'auto',
        precio_dia: 20,
        dias: 5,
        precioNocheEfectivo: 25,
        diasNocheEfectivos: 1,
        precioModoSimple: 20,
        cantidadModoSimple: 6,
        jornadas_validadas: 6,
        jornadas_pendientes: 0,
        horasExtrasCant: 2,
        horasExtrasPrecio: 5,
        horasExtrasMonto: 10,
        devengadoBase: 125,
        desgloseBaseTxt: '5 ☀️ × $20.00 + 1 🌙 × $25.00',
        devengadoTotal: 135,
        devengadoDescTxt: '6 días',
        bonos: [{ label: 'Asistencia perfecta', amount: 15 }],
        deducciones: [{ label: 'Adelanto', amount: 10 }],
        total: 140,
        pagado: 40,
        saldo: 100,
        abonos: [{ item_id: 'i1', fecha: '2026-11-28', metodo: 'Pago Móvil', monto: 40 }],
      },
      {
        id: 'i2',
        person_name: 'LUISA MARTÍNEZ',
        cargo: 'COCINERA',
        cedula: 'V-20111222',
        source: 'manual',
        precio_dia: 15,
        dias: 6,
        precioNocheEfectivo: 15,
        diasNocheEfectivos: 0,
        precioModoSimple: 15,
        cantidadModoSimple: 6,
        horasExtrasCant: 0,
        horasExtrasPrecio: 0,
        horasExtrasMonto: 0,
        devengadoBase: 90,
        desgloseBaseTxt: '6 días',
        devengadoTotal: 90,
        devengadoDescTxt: '6 días × $15.00',
        bonos: [],
        deducciones: [],
        total: 90,
        pagado: 0,
        saldo: 90,
        abonos: [],
      },
      {
        id: 'i3',
        person_name: 'RAMÓN DÍAZ',
        cargo: 'MECÁNICO',
        cedula: 'V-14999888',
        source: 'manual',
        precio_dia: 25,
        dias: 6,
        precioNocheEfectivo: 25,
        diasNocheEfectivos: 0,
        precioModoSimple: 25,
        cantidadModoSimple: 6,
        horasExtrasCant: 0,
        horasExtrasPrecio: 0,
        horasExtrasMonto: 0,
        devengadoBase: 150,
        desgloseBaseTxt: '6 días',
        devengadoTotal: 150,
        devengadoDescTxt: '6 días × $25.00',
        bonos: [],
        deducciones: [],
        total: 150,
        pagado: 150,
        saldo: 0,
        abonos: [],
      },
    ],
  });

  // 3 recibos a 1/hoja = 3 <section class="pagina-lote">
  const nPaginas1 = (html1.match(/<section class="pagina-lote">/g) || []).length;
  assert.equal(nPaginas1, 3);
  assert.ok(html1.includes('.pagina-lote:last-child{page-break-after:auto'));
  assert.ok(!html1.includes('<script>alert(1)</script>'), 'Debe escapar etiquetas HTML peligrosas');
  assert.ok(html1.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html1.includes('Recibo 1 de 3'));
  assert.ok(html1.includes('Recibo 3 de 3'));
  assert.ok(html1.includes('Bs 7.000,00'), 'Debe incluir equivalente en Bs');
  assert.ok(!html1.includes('/ US$ / US$'), 'No debe duplicar la unidad / US$ en la tasa');
  assert.ok(html1.includes('Recibí conforme'));
});

test('armarRecibosLotePagoPersonal en modo 2 recibos/hoja agrupa de 2 en 2 con línea de corte', () => {
  const mk = (id, name) => ({
    id,
    person_name: name,
    cargo: 'OPERADOR',
    cedula: 'V-1',
    precio_dia: 20,
    dias: 5,
    precioNocheEfectivo: 20,
    diasNocheEfectivos: 0,
    precioModoSimple: 20,
    cantidadModoSimple: 5,
    horasExtrasCant: 0,
    horasExtrasPrecio: 0,
    horasExtrasMonto: 0,
    devengadoBase: 100,
    desgloseBaseTxt: '5 días',
    devengadoTotal: 100,
    devengadoDescTxt: '5 días',
    total: 100,
    pagado: 0,
    saldo: 100,
    abonos: [],
  });
  const html2 = loteLib.armarRecibosLotePagoPersonal({
    empresaNombre: 'SOS LA GUAIRA',
    periodoNombre: 'QUINCENA 1',
    periodoTipoLabel: 'Quincena',
    modoPago: 'dia',
    modoLabel: 'Por día',
    unidadModo: 'día(s)',
    fechaDesde: '2026-11-16',
    fechaHasta: '2026-11-30',
    porHoja: 2,
    items: [mk('1', 'UNO'), mk('2', 'DOS'), mk('3', 'TRES')],
  });
  // 3 recibos a 2/hoja = 2 hojas físicas y 1 sola línea de corte (la 2da hoja lleva solo el 3er recibo)
  const nPaginas2 = (html2.match(/<section class="pagina-lote modo-2">/g) || []).length;
  const nCortes = (html2.match(/✂ CORTE AQUÍ/g) || []).length;
  assert.equal(nPaginas2, 2);
  assert.equal(nCortes, 1);
});

test('armarRecibosLoteNominaEmpresa y armarRecibosLotePorPersona generan lotes completos con firmas', () => {
  const htmlNom = loteLib.armarRecibosLoteNominaEmpresa({
    empresaNombre: 'GOLDEN TOUCH',
    periodoNombre: 'NOVIEMBRE Q2',
    fechaDesde: '2026-11-16',
    fechaHasta: '2026-11-30',
    tasaPeriodo: 48.5,
    porHoja: 1,
    items: [
      {
        id: 'n1',
        employee_name: 'MIGUEL TORRES',
        cargo: 'ANALISTA',
        ficha_number: '045',
        cedula: 'V-19000111',
        hire_date: '2024-02-10',
        base_amount: 100,
        additions: [{ label: 'Bono transporte', amount: 20 }],
        deductions: [{ label: 'FAOV', amount: 5 }],
        net_amount: 115,
      },
      {
        id: 'n2',
        employee_name: 'ELENA RIVAS',
        cargo: 'CONTADORA',
        ficha_number: '012',
        cedula: 'V-16333444',
        hire_date: '2023-08-01',
        base_amount: 150,
        additions: [],
        deductions: [],
        net_amount: 150,
      },
    ],
  });
  assert.equal((htmlNom.match(/<section class="pagina-lote">/g) || []).length, 2);
  assert.ok(htmlNom.includes('MIGUEL TORRES'));
  assert.ok(htmlNom.includes('ELENA RIVAS'));
  assert.ok(htmlNom.includes('Recibí conforme'));

  const htmlPer = loteLib.armarRecibosLotePorPersona({
    tasaDia: 50,
    porHoja: 2,
    entradas: [
      {
        empleadoNombre: 'JORGE MEDINA',
        cedula: 'V-12345678',
        ficha: '101',
        cargo: 'CHOFER',
        bancoNombre: 'BANESCO',
        bancoCuenta: '01340000111122223333',
        periodoTexto: '24/11/2026 → 30/11/2026',
        frecuenciaDetalle: 'Diario · 6 ☀️',
        metodo: 'Transferencia',
        concepto: 'Semana trabajada',
        montoUsd: 120,
        fechaPagoIso: '2026-11-30',
      },
      {
        empleadoNombre: 'RAÚL CASTRO',
        cedula: 'V-22333444',
        ficha: '102',
        cargo: 'AYUDANTE',
        periodoTexto: '24/11/2026 → 30/11/2026',
        frecuenciaDetalle: 'Semanal · 1 sem.',
        metodo: 'Pago móvil',
        montoUsd: 80,
        fechaPagoIso: '2026-11-30',
      },
    ],
  });
  assert.equal((htmlPer.match(/<section class="pagina-lote modo-2">/g) || []).length, 1);
  assert.equal((htmlPer.match(/✂ CORTE AQUÍ/g) || []).length, 1);
  assert.ok(htmlPer.includes('JORGE MEDINA'));
  assert.ok(htmlPer.includes('RAÚL CASTRO'));
});

// ── 3) Verificación de cableado en las 4 pantallas de Nómina + Manual ────────

test('Cableado completo en EmpleadosScreen, PagoPersonalScreen, PagoPorPersona, NominaScreen y ManualScreen', () => {
  const empSrc = fs.readFileSync(path.join(ROOT, 'src/screens/EmpleadosScreen.tsx'), 'utf8');
  const pagoPerSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PagoPersonalScreen.tsx'), 'utf8');
  const pagoPersonaSrc = fs.readFileSync(path.join(ROOT, 'src/components/PagoPorPersona.tsx'), 'utf8');
  const nomSrc = fs.readFileSync(path.join(ROOT, 'src/screens/NominaScreen.tsx'), 'utf8');
  const manSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');

  assert.ok(empSrc.includes('Carga familiar e hijos'), 'EmpleadosScreen debe mostrar el bloque de filtro Carga familiar e hijos');
  assert.ok(empSrc.includes("['hijos', '👶 Por hijos']"), 'EmpleadosScreen debe permitir agrupar por hijos');
  assert.ok(empSrc.includes('cumpleFiltroCargaFamiliarEHijos'), 'EmpleadosScreen debe aplicar cumpleFiltroCargaFamiliarEHijos');

  assert.ok(pagoPerSrc.includes('Todos los recibos'), 'PagoPersonalScreen debe tener el botón Todos los recibos');
  assert.ok(pagoPerSrc.includes('armarRecibosLotePagoPersonal'), 'PagoPersonalScreen debe usar armarRecibosLotePagoPersonal');
  assert.ok(pagoPerSrc.includes('Filtrar por carga familiar e hijos'), 'PagoPersonalScreen debe permitir filtrar por carga familiar e hijos');

  assert.ok(pagoPersonaSrc.includes('armarRecibosLotePorPersona'), 'PagoPorPersona debe usar armarRecibosLotePorPersona');
  assert.ok(pagoPersonaSrc.includes('Todos los recibos'), 'PagoPorPersona debe permitir imprimir todos los recibos del historial');
  assert.ok(pagoPersonaSrc.includes('cumpleFiltroCargaFamiliarEHijos'), 'PagoPorPersona debe filtrar por carga familiar e hijos');

  assert.ok(nomSrc.includes('Todos los recibos'), 'NominaScreen debe tener el botón Todos los recibos');
  assert.ok(nomSrc.includes('armarRecibosLoteNominaEmpresa'), 'NominaScreen debe usar armarRecibosLoteNominaEmpresa');
  assert.ok(nomSrc.includes('cumpleFiltroCargaFamiliarEHijos'), 'NominaScreen debe filtrar por carga familiar e hijos');

  assert.ok(manSrc.includes('FILTRAR Y AGRUPAR POR CARGA FAMILIAR E HIJOS EN NÓMINA (01/12/2026)'));
  assert.ok(manSrc.includes('IMPRIMIR TODOS LOS RECIBOS DE PAGO DE UNA SOLA VEZ (01/12/2026)'));
});

console.log(`\n✅ ${passed}/${passed} pruebas pasaron sin errores.`);
