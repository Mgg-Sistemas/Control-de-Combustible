// 🏭 Pruebas de ♻️ ENTRADA DIARIA Y SALDO DE SEGREGACIÓN en CDT (14-dic-2026).
//
// Verifica de extremo a extremo:
//   1. Carga diaria por segregadores (Plástico, Aluminio, Cobre, Tela + otros) en kg y t,
//      conservando 3 decimales en toneladas (1.234 kg = 1,234 t) y opción de inventario inicial.
//   2. Saldo acumulado en patio («Saldo anterior + Recuperado − Salidas = Disponible»),
//      truncando a 0 los déficits de despachos históricos previos sin alterar las salidas.
//   3. Cero contaminación de entradas externas de camiones de escombros (`consolidadoSitio`,
//      `totalesDe`) ni del inventario de `🧱 Bloques` (`entradaInventario`).
//   4. Reflejo en TODOS los reportes y vistas de CDT: Reporte completo, Consolidado (con
//      interruptor de sección), Listado detallado, Registros y Excel.
//
//   node scripts/test-centro-operaciones-segregacion.mjs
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
function loadTs(abs) {
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const p = path.resolve(path.dirname(abs), id);
      for (const c of [p + '.ts', p + '.tsx', path.join(p, 'index.ts')]) if (fs.existsSync(c)) return loadTs(c);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0, fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; failures.push(`✗ ${name}\n    esperado: ${w}\n    obtenido: ${g}`); }
};
const ok = (name, cond, extra = '') => {
  if (cond) pass++; else { fail++; failures.push(`✗ ${name}${extra ? '  -> ' + extra : ''}`); }
};

console.log('🏭 CENTRO DE OPERACIONES · ♻️ SEGREGACIÓN (PLÁSTICO, ALUMINIO, COBRE Y TELA)\n');

const L = loadTs(path.join(ROOT, 'src/lib/centroOperaciones.ts'));
const S = loadTs(path.join(ROOT, 'src/lib/centroOperacionesSegregacion.ts'));
const C = loadTs(path.join(ROOT, 'src/lib/centroOperacionesCarga.ts'));
const P = loadTs(path.join(ROOT, 'src/lib/centroOperacionesPapel.ts'));
const R = loadTs(path.join(ROOT, 'src/lib/centroOperacionesReportes.ts'));
const RC = loadTs(path.join(ROOT, 'src/lib/centroOperacionesReporteCompleto.ts'));
const MB = loadTs(path.join(ROOT, 'src/lib/centroOperacionesMaquinariaBloques.ts'));
const SP = loadTs(path.join(ROOT, 'src/components/centroOperaciones/salidasParteDiario.ts'));

let seq = 0;
const SITIO = 's-cdt';
const mov = (o = {}) => ({
  id: `m${++seq}`,
  sitioId: SITIO,
  fecha: '2026-12-14',
  hora: null,
  tipo: 'entrada',
  unidadId: null,
  unidadTexto: '',
  placa: null,
  transportista: null,
  transportistaId: null,
  origen: null,
  origenId: null,
  destino: null,
  destinoId: null,
  material: null,
  materialId: null,
  capacidadM3: null,
  viajes: null,
  toneladas: null,
  m3: null,
  estado: 'confirmado',
  observacion: null,
  chofer: null,
  km: null,
  vehiculo: null,
  cantidad: null,
  unidadIngresada: null,
  disponibleDesde: null,
  creadoPor: null,
  creadoAt: null,
  editadoPor: null,
  editadoAt: null,
  ...o,
});
const item = (id, clase, nombre, extra = {}) => ({
  id, sitioId: SITIO, clase, nombre, activo: true, lat: null, lng: null, km: null, factorTM3: null, diasDisponible: null, ...extra,
});

const LISTAS = [
  item('m-pl', 'material', 'Plástico'),
  item('m-al', 'material', 'Aluminio'),
  item('m-co', 'material', 'Cobre'),
  item('m-te', 'material', 'Tela'),
  item('m-ca', 'material', 'Cartón'),
  item('m-ac', 'material', 'Acero'),
  item('m-bl', 'material', 'Bloques', { diasDisponible: 7 }),
];

// ── 1. Rubros base, formulario en lote y conversión kg ↔ t sin perder kilos ──
{
  eq('1.1 los cuatro rubros base en orden', L.RUBROS_SEGREGADOS, ['Plástico', 'Aluminio', 'Cobre', 'Tela']);
  const f0 = S.formLoteSegregacionNuevo();
  eq('1.1 unidad por defecto: kg', f0.unidad, 'kg');
  eq('1.1 recién abierto no tiene cambios sin guardar', S.loteSegregacionSinGuardar(f0), false);

  const lote = {
    ...f0,
    plastico: '1234',
    aluminio: '95',
    cobre: '40',
    tela: '220',
    observacion: 'Cuadrilla turno día <A> & "B"',
  };
  eq('1.1 detecta cambios sin guardar', S.loteSegregacionSinGuardar(lote), true);
  const v = S.validarLoteSegregacion(lote, '2026-12-14', LISTAS);
  eq('1.1 lote válido sin errores y con 4 renglones', [v.errores, v.renglones.length], [[], 4]);
  eq('⭐ 1.1 1234 kg de Plástico se guarda como 1,234 t (3 decimales, sin perder kilos)',
    [v.renglones[0].tipo, v.renglones[0].material, v.renglones[0].materialId, v.renglones[0].toneladas, v.renglones[0].unidadIngresada, v.renglones[0].origen],
    ['produccion', 'Plástico', 'm-pl', 1.234, 'kg', 'Segregación']);
  eq('1.1 Aluminio 95 kg → 0,095 t · Cobre 40 kg → 0,04 t · Tela 220 kg → 0,22 t',
    v.renglones.slice(1).map((r) => [r.material, r.materialId, r.toneladas]),
    [['Aluminio', 'm-al', 0.095], ['Cobre', 'm-co', 0.04], ['Tela', 'm-te', 0.22]]);
  ok('1.1 todos los renglones generados son esRecuperacionSegregada',
    v.renglones.every((r) => L.esRecuperacionSegregada(mov(r))));

  // Inventario inicial + otro material de la lista (Cartón) en toneladas
  const loteIni = {
    ...S.formLoteSegregacionNuevo('t'),
    plastico: '1,5',
    otroMaterial: { texto: 'Cartón', listaId: 'm-ca' },
    otroCantidad: '0,35',
    esInicial: true,
  };
  const vi = S.validarLoteSegregacion(loteIni, '2026-12-14', LISTAS);
  eq('1.2 inventario inicial en t + otro material (Cartón)', [vi.errores, vi.renglones.map((r) => [r.material, r.toneladas, r.origen])],
    [[], [['Plástico', 1.5, 'Inventario inicial en patio'], ['Cartón', 0.35, 'Inventario inicial en patio']]]);

  // Validaciones de errores
  ok('1.3 lote vacío pide al menos un material', S.validarLoteSegregacion(f0, '2026-12-14', LISTAS).errores.length === 1);
  ok('1.3 Acero en otro material se rechaza hacia su bloque 6',
    S.validarLoteSegregacion({ ...f0, otroMaterial: { texto: 'Acero', listaId: null }, otroCantidad: '50' }, '2026-12-14', LISTAS).errores.some((e) => /Acero/i.test(e)));
  ok('1.3 Bloques en otro material se rechaza hacia su bloque 🧱',
    S.validarLoteSegregacion({ ...f0, otroMaterial: { texto: 'Bloques', listaId: 'm-bl' }, otroCantidad: '50' }, '2026-12-14', LISTAS).errores.some((e) => /Bloques/i.test(e)));
  ok('1.3 0,4 kg da 0 t → no se guarda',
    S.validarLoteSegregacion({ ...f0, cobre: '0,4' }, '2026-12-14', LISTAS).errores.some((e) => /da 0/.test(e)));
  ok('1.3 avisoKgSegregacion advierte si escriben «1.500» en kg',
    /1500/.test(S.avisoKgSegregacion('1.500', 'kg') ?? ''));

  // Edición individual
  const guardado = mov({ id: 'rec-1', ...v.renglones[0] });
  const fe = S.formEditSegregacionDesde(guardado);
  eq('1.4 editar recupera los 1234 kg exactos', [fe.material.texto, fe.cantidad, fe.unidad, fe.esInicial], ['Plástico', '1234', 'kg', false]);
  const ve = S.validarEditSegregacion({ ...fe, cantidad: '1300', esInicial: true }, '2026-12-15', LISTAS, guardado);
  eq('1.4 guardar edición conserva la fecha original del renglón y actualiza peso/origen',
    [ve.errores, ve.datos.id, ve.datos.fecha, ve.datos.toneladas, ve.datos.origen],
    [[], 'rec-1', '2026-12-14', 1.3, 'Inventario inicial en patio']);
}

// ── 2. Clasificación de salidas de Cobre y Tela + saldo acumulado en patio ──
{
  eq('2.1 salidas de Cobre y Tela sin m³ van al bloque aluminioPlastico',
    [SP.claseDeSalida(mov({ tipo: 'salida', material: 'Cobre', toneladas: 0.2, unidadIngresada: 'kg', viajes: 1 })),
      SP.claseDeSalida(mov({ tipo: 'salida', material: 'Tela', toneladas: 0.5, viajes: 1 }))],
    ['aluminioPlastico', 'aluminioPlastico']);

  // Despacho histórico previo sin entradas registradas (ej. Plástico 2.000 kg el mes pasado)
  // + saldo previo positivo en Aluminio (500 kg recuperados − 200 kg despachados = 300 kg)
  const anteriores = [
    mov({ fecha: '2026-11-20', tipo: 'salida', material: 'Plástico', toneladas: 2.0, unidadIngresada: 't', viajes: 1 }),
    mov({ fecha: '2026-12-10', tipo: 'produccion', material: 'Aluminio', toneladas: 0.5, unidadIngresada: 'kg', origen: 'Segregación' }),
    mov({ fecha: '2026-12-11', tipo: 'salida', material: 'Aluminio', toneladas: 0.2, unidadIngresada: 'kg', viajes: 1 }),
  ];
  const periodo = [
    mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Plástico', toneladas: 0.45, unidadIngresada: 'kg', origen: 'Segregación', observacion: 'Turno día' }),
    mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Aluminio', toneladas: 0.15, unidadIngresada: 'kg', origen: 'Segregación' }),
    mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Cobre', toneladas: 0.085, unidadIngresada: 'kg', origen: 'Segregación' }),
    mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Tela', toneladas: 0.31, unidadIngresada: 'kg', origen: 'Segregación' }),
    mov({ fecha: '2026-12-14', tipo: 'salida', material: 'Aluminio', toneladas: 0.1, unidadIngresada: 'kg', transportista: 'Recicladora Norte', destino: 'Planta Centro', viajes: 1, vehiculo: 'externo' }),
    mov({ fecha: '2026-12-14', tipo: 'salida', material: 'Cobre', toneladas: 0.025, unidadIngresada: 'kg', transportista: 'Nosotros', vehiculo: 'propio', viajes: 1 }),
  ];

  const saldo = L.calcularSaldoSegregacion(periodo, anteriores);
  eq('2.2 no está vacío', saldo.vacio, false);
  eq('⭐ 2.2 saldo por rubro: Plástico parte en 0 (no arrastra -2000 kg históricos), Aluminio arrastra +300 kg',
    saldo.rubros.map((r) => [r.material, r.saldoAnteriorKg, r.recuperadoKg, r.despachadoKg, r.disponibleKg]),
    [
      ['Plástico', 0, 450, 0, 450],
      ['Aluminio', 300, 150, 100, 350],
      ['Cobre', 0, 85, 25, 60],
      ['Tela', 0, 310, 0, 310],
    ]);
  eq('2.2 totales exactos en kg y toneladas',
    [saldo.totales.saldoAnteriorKg, saldo.totales.recuperadoKg, saldo.totales.despachadoKg, saldo.totales.disponibleKg, saldo.totales.disponibleTon],
    [300, 995, 125, 1170, 1.17]);
  ok('2.2 deja aviso informativo neutro sobre el despacho histórico previo de Plástico',
    saldo.avisos.some((a) => /Plástico/.test(a) && /0 kg/.test(a)));

  // Aviso al intentar despachar más de lo disponible
  ok('2.3 avisoDespachoSobreSaldo avisa si piden 500 kg de Plástico habiendo 450 kg',
    /450/.test(S.avisoDespachoSobreSaldo('Plástico', 0.5, saldo) ?? ''));
  eq('2.3 avisoDespachoSobreSaldo calla si piden ≤ disponible (400 kg)', S.avisoDespachoSobreSaldo('Plástico', 0.4, saldo), null);
}

// ── 3. Cero contaminación de camiones de escombros y de bloques ──
{
  const camionEscombro = mov({ fecha: '2026-12-14', tipo: 'entrada', transportista: 'Transporte Uno', origen: 'Frente Playa', viajes: 3, toneladas: 60 });
  const recPlastico = mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Plástico', toneladas: 0.5, unidadIngresada: 'kg', origen: 'Segregación' });
  const recCobre = mov({ fecha: '2026-12-14', tipo: 'produccion', material: 'Cobre', toneladas: 0.08, unidadIngresada: 'kg', origen: 'Segregación' });

  const cSolo = L.consolidadoSitio([camionEscombro], 'cantidad');
  const cConSeg = L.consolidadoSitio([camionEscombro, recPlastico, recCobre], 'cantidad');
  eq('⭐ 3.1 la recuperación segregada NO altera viajes ni toneladas recibidas de escombros en consolidadoSitio',
    cConSeg, cSolo);

  const matBloques = MB.materialDeBloques(LISTAS);
  const invBloques = MB.entradaInventario([recPlastico, recCobre], matBloques);
  eq('⭐ 3.2 la recuperación segregada NO entra al inventario de 🧱 Bloques ni genera avisos falsos',
    invBloques, { producciones: [], salidas: [], avisos: [] });
}

// ── 4. Reflejo en TODOS los reportes PDF, Registros y Excel ──
{
  const camion = mov({ fecha: '2026-12-13', tipo: 'entrada', transportista: 'Transporte Uno', origen: 'Frente Sur', viajes: 2, toneladas: 44 });
  const rec1 = mov({ id: 's1', fecha: '2026-12-13', tipo: 'produccion', material: 'Plástico', toneladas: 0.3, unidadIngresada: 'kg', origen: 'Segregación', observacion: 'Turno <día>' });
  const rec2 = mov({ id: 's2', fecha: '2026-12-14', tipo: 'produccion', material: 'Cobre', toneladas: 0.045, unidadIngresada: 'kg', origen: 'Segregación' });
  const sal1 = mov({ id: 's3', fecha: '2026-12-14', tipo: 'salida', material: 'Plástico', toneladas: 0.1, unidadIngresada: 'kg', transportista: 'Recicladora Sur', destino: 'Planta Uno', viajes: 1, vehiculo: 'externo' });
  const todos = [camion, rec1, rec2, sal1];

  // 4.1 Reporte completo
  const mComp = RC.modeloReporteCompleto({
    sitio: 'CDT Prueba',
    desde: '2026-12-13',
    hasta: '2026-12-14',
    hoy: '2026-12-14',
    reportes: [],
    movimientos: todos,
    anteriores: [mov({ fecha: '2026-12-12', tipo: 'produccion', material: 'Tela', toneladas: 0.2, unidadIngresada: 'kg', origen: 'Inventario inicial en patio' })],
    unidades: [],
    listas: LISTAS,
  });
  eq('4.1 Reporte completo: sección aluminioPlastico activa con saldo exacto (200 ant + 345 rec - 100 sal = 445 kg)',
    [mComp.aluminioPlastico.vacio, mComp.aluminioPlastico.segregacion.totales.disponibleKg], [false, 445]);
  const htmlComp = RC.cuerpoReporteCompleto(mComp, {});
  ok('4.1 Reporte completo HTML: muestra tarjetas, tabla de recuperado, desglose por jornada, salidas y saldo en patio',
    htmlComp.includes('Recuperado (segregadores)')
    && htmlComp.includes('345 kg')
    && htmlComp.includes('445 kg')
    && htmlComp.includes('Cobre')
    && htmlComp.includes('Tela')
    && htmlComp.includes('Recicladora Sur')
    && htmlComp.includes('Turno &lt;día&gt;')
    && !htmlComp.includes('Turno <día>'));

  // 4.2 Consolidado (Papel A)
  const opBase = P.OPCIONES_PAPEL_POR_DEFECTO;
  const papelCons = R.armarPapelCop({
    papel: 'consolidado',
    sitio: 'CDT Prueba',
    base: todos,
    rango: { desde: '2026-12-13', hasta: '2026-12-14', corteHora: null },
    filtros: {},
    op: opBase,
    edicion: null,
  });
  ok('4.2 Consolidado PDF: incluye sección de Material segregado con kg y t, sin alterar las 44,00 t de camiones',
    papelCons.cuerpo.includes('Material segregado (recuperado por segregadores vs. despachado)')
    && papelCons.cuerpo.includes('345')
    && papelCons.cuerpo.includes('0,345')
    && papelCons.resumen.tarjetas.find((t) => t.k === 'toneladas')?.valor === '44,00');

  const papelConsOculto = R.armarPapelCop({
    papel: 'consolidado',
    sitio: 'CDT Prueba',
    base: todos,
    rango: { desde: '2026-12-13', hasta: '2026-12-14', corteHora: null },
    filtros: {},
    op: { ...opBase, ocultosSecciones: ['segregacion'] },
    edicion: null,
  });
  ok('4.2 Consolidado PDF: apagar la sección «segregacion» no deja rastro',
    !papelConsOculto.cuerpo.includes('Material segregado'));

  // 4.3 Listado detallado (Papel C)
  const papelList = R.armarPapelCop({
    papel: 'listado',
    sitio: 'CDT Prueba',
    base: todos,
    rango: { desde: '2026-12-13', hasta: '2026-12-14', corteHora: null },
    filtros: {},
    op: opBase,
    edicion: null,
  });
  ok('4.3 Listado PDF: imprime los kilos segregados (0,045 t / 45 kg) y el resumen total de segregación',
    papelList.cuerpo.includes('0,045')
    && papelList.cuerpo.includes('45 kg')
    && papelList.cuerpo.includes('Recuperado segregación: 345 kg'));

  // 4.4 Registros y Excel
  eq('4.4 textoViajesRenglon vacío para recuperación segregada (incluso si viajes fuera 0)',
    [C.textoViajesRenglon(rec1), C.textoViajesRenglon({ ...rec2, viajes: 0 })], ['', '']);
  ok('4.4 dondeSeCorrige dirige al bloque 7 · ♻️ Aluminio y plástico',
    /7 · ♻️ Aluminio y plástico/.test(SP.dondeSeCorrige(rec1) ?? ''));
  eq('4.4 segregadoKgDe suma los kilos recuperados en Registros', C.segregadoKgDe(todos), 345);
  const excel = C.filasExcel([ { ...rec2, viajes: 0 } ]);
  eq('4.4 Excel: Viajes vacío y Toneladas numérico con 3 decimales (0.045)', [excel[1][2], excel[1][8], excel[1][10], excel[1][11]],
    ['Producción', 'Cobre', '', 0.045]);
}

console.log(`${fail === 0 ? '✅' : '❌'} test-centro-operaciones-segregacion · ${pass} ok · ${fail} fallando`);
if (fail) {
  console.log('\n' + failures.join('\n'));
  process.exit(1);
}
console.log('Segregación CDT cumple: entrada diaria de los 4 rubros, saldo en patio sin afectar históricos y reflejo en todos los reportes.');
