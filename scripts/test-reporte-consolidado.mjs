// 💰 REPORTE CONSOLIDADO DE PAGOS + receta de jornadas (19-oct-2026).
//
// Dos libs puras bajo prueba:
//  · src/lib/pagoJornadas.ts — el CALCO de la receta de Control de Pagos.
//  · src/lib/reporteConsolidado.ts — juntar, sumar, resumen ejecutivo y papel.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');
const cacheTs = new Map();
function cargarAbs(p) {
  if (cacheTs.has(p)) return cacheTs.get(p);
  const js = ts.transpileModule(fs.readFileSync(p, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  const m = new Module(p);
  m.filename = p;
  m.paths = Module._nodeModulePaths(path.dirname(p));
  cacheTs.set(p, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const abs = path.resolve(path.dirname(p), id);
      for (const c of [abs + '.ts', abs + '.tsx']) if (fs.existsSync(c)) return cargarAbs(c);
    }
    return orig(id);
  };
  m._compile(js, p);
  cacheTs.set(p, m.exports);
  return m.exports;
}
const cargar = (rel) => cargarAbs(path.join(ROOT, rel));
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let pass = 0, fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`); }
};
const ok = (name, cond) => eq(name, !!cond, true);

console.log('\n💰 REPORTE CONSOLIDADO DE PAGOS\n');

// ═══ 1) pagoJornadas: el calco de Control de Pagos ═══════════════════════════
const J = cargar('src/lib/pagoJornadas.ts');

eq('el primer cierre es uno solo (26-jun→05-jul)', [J.periodStartISO('2026-06-28'), J.periodEndISO(J.periodStartISO('2026-06-28'))], ['2026-06-26', '2026-07-05']);
eq('después, semanas de lunes a domingo', [J.periodStartISO('2026-10-14'), J.periodEndISO('2026-10-12')], ['2026-10-12', '2026-10-18']);
eq('un día de puras horas extra vale $0 (como Pagos)', J.horasCobrables({ day: 0, night: 0, stopped: 0, overtime: 3 }), 0);
eq('horas cobrables = día+noche−parada+extras', J.horasCobrables({ day: 10, night: 0, stopped: 2, overtime: 1 }), 9);

const maq = (id, code, precio, empresa = 'ALFA C.A') => ({ id, code, serial: null, plate: `P-${id}`, price_per_hour: precio, company: { id: `c-${empresa}`, name: empresa } });
const ronda = (m, fecha, extra = {}) => ({ round_date: fecha, day_hours: 12, night_hours: 0, hours_stopped: 0, overtime_hours: 0, frozen_price: null, machinery: m, ...extra });

{
  // 12 h a $3.600/jornada = $3.600; dos días = $7.200.
  const filas = J.montosJornadaPorMaquina({ rounds: [ronda(maq('m1', 'JUMBO', 3600), '2026-10-13'), ronda(maq('m1', 'JUMBO', 3600), '2026-10-14')], hist: new Map(), desde: '2026-10-12', hasta: '2026-10-18' });
  eq('⭐ monto = precio × horas/12 (12 h = 1 jornada)', [filas[0].horas, filas[0].monto], [24, 7200]);
}
{
  // Varias rondas el mismo día → el MÁXIMO de cada campo, no la suma.
  const filas = J.montosJornadaPorMaquina({
    rounds: [ronda(maq('m1', 'JUMBO', 1200), '2026-10-13', { day_hours: 8 }), ronda(maq('m1', 'JUMBO', 1200), '2026-10-13', { day_hours: 12, round_no: 2 })],
    hist: new Map(), desde: '2026-10-12', hasta: '2026-10-18',
  });
  eq('⭐ dos rondas el mismo día: gana el máximo (12 h, no 20)', [filas[0].horas, filas[0].monto], [12, 1200]);
}
{
  // frozen_price manda para TODA la semana (priceRango), aunque el actual sea otro.
  const filas = J.montosJornadaPorMaquina({
    rounds: [ronda(maq('m1', 'JUMBO', 9999), '2026-10-13', { frozen_price: 1200 }), ronda(maq('m1', 'JUMBO', 9999), '2026-10-14')],
    hist: new Map(), desde: '2026-10-12', hasta: '2026-10-18',
  });
  eq('⭐ el precio congelado de la semana manda sobre el actual (2 días × $1.200)', filas[0].monto, 2400);
}
{
  // Sin precio: $0 con bandera, no se inventa nada.
  const filas = J.montosJornadaPorMaquina({ rounds: [ronda(maq('m1', 'JUMBO', null), '2026-10-13')], hist: new Map(), desde: '2026-10-12', hasta: '2026-10-18' });
  eq('⭐ sin precio: $0 y bandera (no se inventa)', [filas[0].monto, filas[0].sinPrecio], [0, true]);
}
{
  // El historial: cada día con el precio que regía ESE día.
  const hist = new Map([['m1', [{ desde: '2026-10-14', anterior: 1200, at: 'x' }]]]); // antes del 14 valía 1200; desde el 14, el actual (2400)
  const filas = J.montosJornadaPorMaquina({
    rounds: [ronda(maq('m1', 'JUMBO', 2400), '2026-10-13'), ronda(maq('m1', 'JUMBO', 2400), '2026-10-14')],
    hist, desde: '2026-10-12', hasta: '2026-10-18',
  });
  eq('⭐ cada día se cobra con el precio que regía ese día (1200 + 2400)', filas[0].monto, 3600);
}
{
  const filas = J.montosJornadaPorMaquina({ rounds: [ronda(maq('m1', 'JUMBO', 1200), '2026-06-20')], hist: new Map(), desde: '2026-06-01', hasta: '2026-06-30' });
  eq('las rondas antes del 26-jun no se cobran (piso de Pagos)', filas.length, 0);
}

// ═══ 2) reporteConsolidado: juntar, sumar y el papel ═════════════════════════
const C = cargar('src/lib/reporteConsolidado.ts');
// 🤖 21-oct-2026: nació la SELECCIÓN AUTOMÁTICA (jornada y horómetro son uno u
// otro por máquina; manda el horómetro) y viene PRENDIDA por defecto. Los
// candados históricos de abajo prueban la MECÁNICA CRUDA de sumar fuentes
// (fixtures con jornada+horómetro en la misma fila), así que la apagan a
// propósito; la regla nueva tiene su propia sección al final.
// 🏗️🚛 22-oct-2026: el papel nace en DOS columnas (Maquinaria y Acarreo). Estos
// candados prueban la mecánica FUENTE POR FUENTE (tarjeta «fuente_viajes», el
// respaldo «36 h» de la jornada sola…), así que fijan una columna por fuente;
// lo agrupado tiene su propia sección al final.
const OP = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, seleccionAutomatica: false, columnasPorGrupo: false };
const F = [
  { id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', montos: { jornadas: 1000, horometros: 500 } },
  { id: 'b', code: 'VOLTEO 1', placa: 'BB22', empresa: 'BETA C.A', montos: { viajes: 300, peso: 200 } },
  { id: 'c', code: 'VOLTEO 2', placa: 'CC33', empresa: 'BETA C.A', montos: { viajes: 150 } },
];
const D = { filas: F, desde: '2026-10-12', hasta: '2026-10-18' };

{
  const t = C.totalesConsolidado(F, OP);
  eq('⭐ total general = suma de todo lo que suma', t.total, 2150);
  eq('⭐ subtotales por fuente', t.porFuente, { jornadas: 1000, horometros: 500, viajes: 450, peso: 200 });
  eq('máquinas y empresas contadas', [t.maquinas, t.empresas], [3, 2]);
}
{
  const op = { ...OP, fuentes: { ...OP.fuentes, peso: 'muestra' } };
  eq('⭐ una fuente «sin sumar» se ve pero NO entra al total', C.totalesConsolidado(F, op).total, 1950);
  ok('…y el papel la marca (ref) sin sumarla', C.cuerpoConsolidado(D, op).includes('(ref)'));
  const op2 = { ...OP, fuentes: { ...OP.fuentes, peso: 'oculta' } };
  const html2 = C.cuerpoConsolidado(D, op2);
  ok('⭐ una fuente oculta no deja rastro', !html2.includes('⚖️ Peso') && C.totalesConsolidado(F, op2).total === 1950);
}
{
  const s = C.solapesConsolidado(F, OP);
  eq('⭐ marca los que cobran por DOS fuentes (a: jornada+horómetro, b: viaje+peso)', s.map((x) => x.fila.id).sort(), ['a', 'b']);
  const sinPeso = C.solapesConsolidado(F, { ...OP, fuentes: { ...OP.fuentes, peso: 'oculta' } });
  eq('…y si apago una fuente, ese solape desaparece', sinPeso.map((x) => x.fila.id), ['a']);
}
{
  const e = C.porEmpresaConsolidado(F, OP);
  eq('⭐ por empresa, de mayor a menor', e.map((x) => [x.empresa, x.total]), [['ALFA C.A', 1500], ['BETA C.A', 650]]);
  eq('top de máquinas más costosas', C.topMaquinas(F, OP, 2).map((x) => x.fila.id), ['a', 'b']);
}
{
  const r = C.resumenConsolidado({ ...D, filasAnterior: [{ id: 'a', code: 'J', placa: '', empresa: 'ALFA C.A', montos: { jornadas: 1000 } }] }, OP);
  ok('⭐ el resumen trae el total, las fuentes con su %, y la comparación',
    r.tarjetas.some((x) => x.k === 'total' && x.valor.includes('2.150'))
    && r.tarjetas.some((x) => x.k === 'fuente_viajes' && /% del total/.test(x.nota ?? ''))
    && r.tarjetas.some((x) => x.k === 'comparacion' && x.valor === '+115%'));
  ok('…con el cuadro por empresa, el top 5 y los solapes', ['por_empresa', 'top5', 'solapes'].every((k) => r.cuadros.some((c) => c.k === k)));
  ok('promedio por día del rango (7 días)', r.tarjetas.some((x) => x.k === 'promedio_dia' && (x.nota ?? '').includes('7 día(s)')));
}
{
  const html = C.cuerpoConsolidado(D, { ...OP, sinEmpresas: true });
  ok('⭐ sin empresas: el nombre no sale por ninguna parte', !html.includes('ALFA') && !html.includes('BETA'));
  const filtrado = C.filasElegidas(F, { ...OP, soloMaquinas: ['a'] });
  eq('⭐ el selector de máquinas SÍ saca filas (total cambia)', [filtrado.length, C.totalesConsolidado(F, { ...OP, soloMaquinas: ['a'] }).total], [1, 1500]);
  ok('…y el subtítulo lo dice FILTRADO', /FILTRADO/.test(C.subtituloConsolidado(D, OP, true)));
}
{
  // El resumen editable de frentes aplica tal cual: ocultar y tarjetas propias.
  const html = C.cuerpoConsolidado(D, OP, { ocultos: ['total'], propias: [{ titulo: 'Menos anticipo', valor: '-$2.000' }] });
  ok('⭐ la edición del resumen funciona (ocultar total, tarjeta propia)', !html.includes('TOTAL GENERAL del rango') && html.includes('Menos anticipo'));
}
{
  ok('el sufijo del archivo nombra lo cambiado', /sin peso/.test(C.sufijoArchivoConsolidado({ ...OP, fuentes: { ...OP.fuentes, peso: 'oculta' } }))
    && /por máquina/.test(C.sufijoArchivoConsolidado({ ...OP, agruparPor: 'maquina' }))
    // Con TODO por defecto (selección automática prendida) el nombre va limpio;
    // apagarla cambia la plata y por eso el OP de esta suite (apagada) lo nombra.
    && C.sufijoArchivoConsolidado(C.OPCIONES_CONSOLIDADO_POR_DEFECTO) === ''
    // (21-oct tarde: apagada también re-suma el peso con viajes/jornada, así
    //  que el nombre dice «sumando todas las fuentes».)
    && /sumando todas las fuentes/.test(C.sufijoArchivoConsolidado(OP)));
  ok('texto escapado en el papel', !C.cuerpoConsolidado({ ...D, filas: [{ ...F[0], code: '<script>x</script>' }] }, OP).includes('<script>'));
}

// ═══ 2b) Lo que RESPALDA cada monto: horas, viajes y toneladas ═══════════════
const FC = [
  { id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', montos: { jornadas: 1000, horometros: 500 }, cant: { jornadas: 36, horometros: 10.5 } },
  { id: 'b', code: 'VOLTEO 1', placa: 'BB22', empresa: 'BETA C.A', montos: { viajes: 300, peso: 200 }, cant: { viajes: 12, peso: 48500 } },
];
const DC = { filas: FC, desde: '2026-10-12', hasta: '2026-10-18' };
{
  eq('⭐ cantTexto habla en la unidad de cada fuente', [C.cantTexto('jornadas', 36), C.cantTexto('viajes', 1), C.cantTexto('viajes', 12), C.cantTexto('peso', 48500)], ['36 h', '1 viaje', '12 viajes', '48,50 t']);
  eq('cantTexto en cero o vacío no dice nada', [C.cantTexto('jornadas', 0), C.cantTexto('peso', null)], ['', '']);
  const t = C.totalesConsolidado(FC, OP);
  eq('⭐ los totales traen el respaldo por fuente (horas/viajes/kg)', t.cantPorFuente, { jornadas: 36, horometros: 10.5, viajes: 12, peso: 48500 });
  const html = C.cuerpoConsolidado(DC, OP);
  ok('⭐ el papel muestra el respaldo debajo del monto (36 h, 12 viajes, 48,50 t)', html.includes('36 h') && html.includes('12 viajes') && html.includes('48,50 t'));
  ok('⭐ el cuadro por empresa sale COMPLETO: fuente por fuente, % del total y máquinas', html.includes('% del total') && /<th>Empresa<\/th><th class="r">Máquinas<\/th>/.test(html));
  ok('el papel se parte en secciones (resumen ejecutivo y detalle)', html.includes('📊 Resumen ejecutivo') && /📑 Detalle/.test(html));
  const sin = C.cuerpoConsolidado(DC, { ...OP, sinCantidades: true });
  ok('⭐ apagar las cantidades las quita sin dejar rastro', !sin.includes('36 h') && !sin.includes('48,50 t') && !sin.includes('12 viajes'));
  ok('…y el nombre del archivo lo dice', /sin cantidades/.test(C.sufijoArchivoConsolidado({ ...OP, sinCantidades: true })));
  const viejas = C.cuerpoConsolidado(D, OP);
  ok('una fila sin cantidades sigue valiendo (solo montos)', viejas.includes('TOTAL GENERAL'));
}
{
  // El desglose del solape: cuánto cobra por CADA fuente, no solo los íconos.
  const r = C.resumenConsolidado(DC, OP);
  const solapes = r.cuadros.find((c) => c.k === 'solapes');
  ok('⭐ el solape dice cuánto cobra por cada fuente', solapes.filas.every((f) => /\$/.test(f.clave)));
  const top = r.cuadros.find((c) => c.k === 'top5');
  ok('el top 5 trae el % del total de cada máquina', top.filas.every((f) => /% del total/.test(f.clave)));
  const tarjeta = r.tarjetas.find((x) => x.k === 'fuente_jornadas');
  ok('⭐ la tarjeta por fuente trae su respaldo (36 h)', /36 h/.test(tarjeta.nota ?? ''));
  const rSin = C.resumenConsolidado(DC, { ...OP, sinCantidades: true });
  ok('…y con cantidades apagadas, la tarjeta no lo trae', !/36 h/.test(rSin.tarjetas.find((x) => x.k === 'fuente_jornadas').nota ?? ''));
}
{
  // 🏢 Solo una (o varias) empresas (19-oct-2026, a pedido: «para una sola empresa»).
  const soloBeta = { ...OP, soloEmpresas: ['BETA C.A'] };
  eq('⭐ el filtro por empresa saca las demás y el total cambia',
    [C.filasElegidas(F, soloBeta).length, C.totalesConsolidado(F, soloBeta).total], [2, 650]);
  ok('…sin distinguir mayúsculas ni espacios', C.totalesConsolidado(F, { ...OP, soloEmpresas: ['  beta c.a '] }).total === 650);
  ok('…y el nombre del archivo dice CUÁL empresa', /solo BETA C\.A/.test(C.sufijoArchivoConsolidado(soloBeta))
    && /solo 2 empresas/.test(C.sufijoArchivoConsolidado({ ...OP, soloEmpresas: ['A', 'B'] })));
  ok('el papel filtrado no nombra a las otras empresas', !C.cuerpoConsolidado({ ...D, filas: F }, soloBeta).includes('ALFA'));
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐ la pantalla tiene las pastillas de empresas y marca FILTRADO',
    /soloEmpresas/.test(card) && /\(op\.soloEmpresas \?\? \[\]\)\.length > 0/.test(card));
}
// ═══ 2c) Orden alfabético, categoría y frente (20-oct-2026, a pedido) ════════
const FG = [
  { id: 'a', code: 'ZANJADORA 9', placa: 'Z9', empresa: 'BETA C.A', categoria: 'REMOCIÓN Y EXCAVACIÓN', frente: 'FRENTE NORTE', montos: { jornadas: 100 } },
  { id: 'b', code: 'ALMEJA 1', placa: 'A1', empresa: 'ALFA C.A', categoria: 'MANEJO DE CARGA', frente: 'FRENTE NORTE', montos: { horometros: 200 } },
  { id: 'c', code: 'MARTILLO 2', placa: 'M2', empresa: 'BETA C.A', categoria: 'REMOCIÓN Y EXCAVACIÓN', frente: null, montos: { viajes: 300 } },
];
const DG = { filas: FG, desde: '2026-10-12', hasta: '2026-10-18' };
{
  eq('⭐ el listado va en ORDEN ALFABÉTICO por código, agrupe como agrupe',
    C.filasElegidas(FG, OP).map((f) => f.code), ['ALMEJA 1', 'MARTILLO 2', 'ZANJADORA 9']);
  const soloCat = { ...OP, soloCategorias: ['remoción y excavación'] };
  eq('⭐ el filtro por CATEGORÍA saca las demás (sin distinguir mayúsculas)',
    [C.filasElegidas(FG, soloCat).length, C.totalesConsolidado(FG, soloCat).total], [2, 400]);
  ok('…y el archivo dice cuál', /solo remoción y excavación/.test(C.sufijoArchivoConsolidado(soloCat))
    && /solo 2 categorías/.test(C.sufijoArchivoConsolidado({ ...OP, soloCategorias: ['A', 'B'] })));
  const porCat = C.cuerpoConsolidado(DG, { ...OP, agruparPor: 'categoria' });
  ok('⭐ agrupar por CATEGORÍA parte el papel en bloques con subtotal',
    porCat.includes('📑 Detalle por categoría') && porCat.includes('🏷️ MANEJO DE CARGA')
    && porCat.includes('Subtotal REMOCIÓN Y EXCAVACIÓN') && porCat.includes('TOTAL GENERAL'));
  const porFrente = C.cuerpoConsolidado(DG, { ...OP, agruparPor: 'frente' });
  ok('⭐ agrupar por FRENTE usa el vigente, y sin asignación cae en «Sin frente»',
    porFrente.includes('📑 Detalle por frente de trabajo') && porFrente.includes('⛏️ FRENTE NORTE')
    && porFrente.includes('Subtotal Sin frente'));
  ok('…los bloques salen A→Z (FRENTE NORTE antes que Sin frente)',
    porFrente.indexOf('⛏️ FRENTE NORTE') < porFrente.indexOf('⛏️ Sin frente'));
  ok('el sufijo nombra la agrupación nueva', /por categoría/.test(C.sufijoArchivoConsolidado({ ...OP, agruparPor: 'categoria' }))
    && /por frente/.test(C.sufijoArchivoConsolidado({ ...OP, agruparPor: 'frente' })));
  ok('una fila vieja sin categoría ni frente sigue valiendo',
    C.cuerpoConsolidado(D, { ...OP, agruparPor: 'categoria' }).includes('Subtotal Sin clasificación'));
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐ la pantalla carga la clasificación del catálogo y el frente VIGENTE al final del rango',
    /selectAllRows\('machinery', 'id, clasificacion(?:, encargado)?(?:, operational, en_espera, active, transferida)?'\)/.test(card)
    && /listAsignacionesHasta\(hasta, FRENTES_MAQUINARIA\)/.test(card)
    && /vigentesAlDia\(\(asigsFrente as any\)\.asignaciones \?\? \[\], hasta\)/.test(card));
  // ⛏️🚛 20-oct-2026 (2.ª vuelta): los CAMIONES se asignan en el módulo de
  // viajes (diario), y ese histórico también alimenta el frente del consolidado.
  // La asignación de maquinaria (Reportes → ⛏️ Frentes) manda si hay choque.
  ok('⭐ …y también la asignación de VIAJES para los camiones (sincronizadas)',
    /listAsignacionesHasta\(hasta, FRENTES_VIAJES\)/.test(card)
    && /vigentesAlDia\(\(asigsFrenteViajes as any\)\.asignaciones \?\? \[\], hasta\)/.test(card)
    && /if \(esCamionDeViajes\(code\) \|\| !frentePorId\.get\(id\)\) frentePorId\.set\(id,/.test(card));
  // ⚙️ 27-oct-2026: filtro por estado de maquinaria (Operativa, En espera, Inoperativa / Parada, Inactiva)
  const F_EST = [
    { id: 'm1', code: 'M1', placa: 'P1', empresa: 'A', estado: 'Operativa', montos: { jornadas: 100 }, cant: { jornadas: 10 } },
    { id: 'm2', code: 'M2', placa: 'P2', empresa: 'A', estado: 'En espera', montos: { jornadas: 50 }, cant: { jornadas: 5 } },
    { id: 'm3', code: 'M3', placa: 'P3', empresa: 'A', estado: 'Inoperativa / Parada', montos: { jornadas: 20 }, cant: { jornadas: 2 } },
  ];
  eq('⚙️ filtro soloEstados: solo Operativa', C.filasElegidas(F_EST, { ...OP, soloEstados: ['Operativa'] }).map((f) => f.id), ['m1']);
  eq('⚙️ filtro soloEstados: varias (En espera + Parada)', C.filasElegidas(F_EST, { ...OP, soloEstados: ['En espera', 'Inoperativa / Parada'] }).map((f) => f.id), ['m2', 'm3']);
  ok('⚙️ sufijoArchivoConsolidado nombra el estado',
    /solo operativa/i.test(C.sufijoArchivoConsolidado({ ...OP, soloEstados: ['Operativa'] }))
    && /solo 2 estados/.test(C.sufijoArchivoConsolidado({ ...OP, soloEstados: ['Operativa', 'En espera'] })));
  ok('⚙️ la tarjeta tiene la pastilla SOLO ESTOS ESTADOS',
    /SOLO ESTOS ESTADOS/.test(card) && /soloEstados/.test(card));
  // ⏱️ 27-oct-2026: sinPagos y personalización de título
  const F_HORAS = [
    { id: 'h1', code: 'JUMBO 330', placa: 'PL1', empresa: 'A', montos: { jornadas: 1500, horometros: 0 }, cant: { jornadas: 25 } },
  ];
  const cuerpoSinPagos = C.cuerpoConsolidado({ filas: F_HORAS, desde: '2026-10-01', hasta: '2026-10-07' }, { ...OP, sinPagos: true });
  ok('⏱️ sinPagos: cabecera dice TOTAL HORAS en vez de TOTAL a secas', cuerpoSinPagos.includes('TOTAL HORAS'));
  ok('⏱️ sinPagos: no imprime signo $ en la celda de la máquina', !cuerpoSinPagos.includes('$1.500') && cuerpoSinPagos.includes('25 h'));
  ok('⏱️ sufijoArchivoConsolidado nombra solo horas', /solo horas/.test(C.sufijoArchivoConsolidado({ ...OP, sinPagos: true })));
  ok('⏱️ sufijoArchivoConsolidado nombra sin título', /sin título/.test(C.sufijoArchivoConsolidado({ ...OP, sinTitulo: true })));
  ok('⏱️ nombreArchivoConsolidado adopta título personalizado',
    /Reporte Especial de Horas/.test(C.nombreArchivoConsolidado('2026-10-01', '2026-10-07', { ...OP, tituloDoc: 'Reporte Especial de Horas' })));
  ok('⏱️ la tarjeta tiene el toggle sinPagos y título personalizado',
    /Quitar columna de pagos/.test(card) && /TÍTULO DEL DOCUMENTO/.test(card) && /tituloDoc/.test(card));
  ok('…con sus pastillas de agrupar y el filtro por categoría',
    /🏷️ Por categoría/.test(card) && /⛏️ Por frente/.test(card) && /soloCategorias/.test(card));

  // ⛏️ El filtro por FRENTE (20-oct, mismo día: «poder seleccionar un frente o varios»).
  const soloFrente = { ...OP, soloFrentes: ['frente norte'] };
  eq('⭐ el filtro por FRENTE saca los demás (sin distinguir mayúsculas)',
    [C.filasElegidas(FG, soloFrente).map((f) => f.id).sort().join(','), C.totalesConsolidado(FG, soloFrente).total],
    ['a,b', 300]);
  eq('…y «Sin frente» también se puede marcar (los sin asignación)',
    C.filasElegidas(FG, { ...OP, soloFrentes: ['Sin frente'] }).map((f) => f.id), ['c']);
  ok('…el archivo dice cuál frente', /solo FRENTE NORTE/.test(C.sufijoArchivoConsolidado({ ...OP, soloFrentes: ['FRENTE NORTE'] }))
    && /solo 2 frentes/.test(C.sufijoArchivoConsolidado({ ...OP, soloFrentes: ['A', 'B'] })));
  ok('…y la pantalla tiene sus pastillas (con FILTRADO)',
    /SOLO ESTOS FRENTES/.test(card) && /soloFrentes/.test(card)
    && /\(op\.soloFrentes \?\? \[\]\)\.length > 0/.test(card));
}

{
  // La pantalla CARGA el respaldo de los cuatro motores.
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐ la pantalla pasa horas de jornadas, horas de horómetro, viajes pagados y kg',
    /'jornadas', j\.monto, j\.horas/.test(card) && /'horometros', h\.monto, h\.horas/.test(card)
    && /'viajes', c\.monto, c\.pagados/.test(card) && /'peso', r\.monto, r\.kg/.test(card));
  ok('…y tiene el interruptor de cantidades', /sinCantidades/.test(card));
}

// ═══ 3) Candados de pantalla ═════════════════════════════════════════════════
{
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐ la tarjeta exige el permiso de control_pagos', /moduleLevel\('control_pagos'\)/.test(card) && /levelMeets/.test(card));
  ok('⭐ jornadas usa pagoJornadas (el calco de Pagos), no un cálculo propio', /montosJornadaPorMaquina/.test(card));
  ok('⭐ horómetros entra CON cierres (lo cerrado sale de la foto)', /cierres: cierres\.cierres/.test(card));
  const screen = leer('src/screens/ReportsScreen.tsx');
  ok('⭐ ReportsScreen solo monta la tarjeta (sin nombrar pagoViajes)', /ReporteConsolidadoCard/.test(screen) && !/pagoViajes|PagoViajes/.test(screen));
  ok('…y el botón genérico de generar no aplica al consolidado', /mode !== 'consolidado'/.test(screen));
}

// ═══ 🤖 LA SELECCIÓN AUTOMÁTICA EN TODO EL PAPEL (21-oct-2026, decisión) ═════
// «La idea es que haga la selección automática en ese reporte»: jornada y
// horómetro son uno u otro POR MÁQUINA en el total, las tarjetas y los cuadros.
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO; // nace PRENDIDA
  const FA = [
    // jornada 1200 + horómetro 1150 sumando → se factura el horómetro.
    { id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', montos: { jornadas: 1200, horometros: 1150 }, cant: { jornadas: 12, horometros: 11.5 } },
    // solo jornada → la jornada se queda.
    { id: 'b', code: 'PAYLOADER 1', placa: 'BB22', empresa: 'ALFA C.A', montos: { jornadas: 800 }, cant: { jornadas: 8 } },
    // horómetro con HORAS pero SIN PLATA → la jornada NO se descarta (borde).
    { id: 'c', code: 'JUMBO 330', placa: 'CC33', empresa: 'ALFA C.A', montos: { jornadas: 500, horometros: 0 }, cant: { jornadas: 5, horometros: 4 } },
  ];
  const DA = { filas: FA, desde: '2026-10-19', hasta: '2026-10-21' };
  const t = C.totalesConsolidado(FA, AUTO);
  eq('⭐ el TOTAL factura uno u otro: 1150 + 800 + 500 (nunca 1200+1150)', t.total, 2450);
  eq('⭐ la fuente jornadas pierde SOLO la descartada (queda 800+500)', [t.porFuente.jornadas, t.porFuente.horometros], [1300, 1150]);
  // Las horas del horómetro SIN plata (fila c: 4 h, $0) siguen de respaldo — son
  // horas reales registradas; lo que no existe es el monto.
  eq('* y sus horas de respaldo acompañan (8+5 jornada; 11,5+4 horómetro)', [t.cantPorFuente.jornadas, t.cantPorFuente.horometros], [13, 15.5]);
  // El cuadro de transparencia: quién y cuánto quedó descartado.
  const res = C.resumenConsolidado(DA, AUTO);
  const cu = res.cuadros.find((x) => x.k === 'auto_horometro');
  ok('⭐ el resumen dice QUÉ se descartó (JUMBO 320, $1.200)', !!cu && cu.filas.length === 1 && /JUMBO 320/.test(cu.filas[0].clave) && cu.filas[0].n === 1200);
  // 🧹 21-oct (tarde): la nota introductoria del papel SE QUITÓ a pedido («eso
  // no hace falta») — la regla no se anuncia; el desglose vive solo en el cuadro.
  ok('* el papel NO trae la nota introductoria (ni fecha repetida ni anuncio del 🤖)',
    !/no inventa nada/.test(C.cuerpoConsolidado(DA, AUTO)) && !/mandó el horómetro \(el exacto\)/.test(C.cuerpoConsolidado(DA, AUTO)));
  // Con horómetro de REFERENCIA (no suma) la jornada se queda: nadie factura cero.
  const ref = { ...AUTO, fuentes: { ...AUTO.fuentes, horometros: 'muestra' } };
  eq('⭐ horómetro en referencia NO descarta la jornada (nadie factura cero)', C.totalesConsolidado(FA, ref).total, 2500);
  // Apagada, vuelve la suma cruda y el archivo lo nombra.
  const off = { ...AUTO, seleccionAutomatica: false };
  eq('* apagada vuelve la suma cruda (1200+1150+800+500)', C.totalesConsolidado(FA, off).total, 3650);
  ok('* …y el nombre del archivo lo dice', /sumando todas las fuentes/.test(C.sufijoArchivoConsolidado(off)));
  // Con la selección puesta, jornada+horómetro YA no es pago doble (se resolvió).
  ok('* el ⚠️ de solapes ya no marca jornada+horómetro (quedó resuelto)',
    !C.solapesConsolidado(FA, AUTO).some((x) => x.fuentes.includes('jornadas') && x.fuentes.includes('horometros')));
  // 🧾 SIN EL DESGLOSE (21-oct, a pedido: «que tome lo del horómetro pero que
  // no me salga esa información si no quiero»): la regla SIGUE aplicando, solo
  // deja de imprimirse el cuadro y la cola «sin toneladas».
  const sinDesglose = { ...AUTO, desgloseAutomatico: false };
  eq('⭐ sin desglose el TOTAL sigue siendo uno-u-otro (la regla no se apaga)', C.totalesConsolidado(FA, sinDesglose).total, 2450);
  ok('⭐ …pero el cuadro «Mandó el horómetro» ya no sale',
    !C.resumenConsolidado(DA, sinDesglose).cuadros.some((x) => x.k === 'auto_horometro'));
  ok('* y sin desglose tampoco hay rastro en el cuerpo',
    !/el detalle está en el resumen/.test(C.cuerpoConsolidado(DA, sinDesglose)));
  // La cola «fuera del cuadro: … sin toneladas» del ⚖️ también se apaga.
  const FT = [
    { id: 'a', code: 'M1', placa: '', empresa: 'A', frente: 'TFI', montos: { jornadas: 1000 }, cant: { jornadas: 10 } },
    { id: 'b', code: 'M2', placa: '', empresa: 'A', frente: 'CET', montos: { jornadas: 600 }, cant: { jornadas: 6 } },
  ];
  const DT = { filas: FT, desde: '2026-10-19', hasta: '2026-10-21', viajesTon: [{ frente_nombre: 'TFI', peso_neto_kg: 500000 }] };
  ok('* con desglose, la cola «sin toneladas» sale en el título del ⚖️',
    /fuera del cuadro: CET/.test(C.resumenConsolidado(DT, AUTO).cuadros.find((x) => x.k === 'ton_frente').titulo));
  ok('⭐ sin desglose, el título del ⚖️ queda limpio',
    !/fuera del cuadro/.test(C.resumenConsolidado(DT, sinDesglose).cuadros.find((x) => x.k === 'ton_frente').titulo));

  // La pantalla ofrece los interruptores.
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('* la pantalla tiene su pastilla 🤖', /🤖 Selección automática \(⚖️ el peso manda en el camión/.test(card));
  ok('* y la del desglose, solo visible con la selección prendida',
    /desgloseAutomatico: !p\.desgloseAutomatico/.test(card) && /op\.seleccionAutomatica \? \(/.test(card));
}

// ═══ ⚖️ EL PESO MANDA EN EL CAMIÓN (21-oct-2026, tarde, a pedido) ════════════
// «Si tiene peso, se toma como prioridad el peso — eso es para la categoría de
// remoción de escombros, que serían los camiones; y hay varios de esa categoría
// que solo trabajarían por jornada.»
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO;
  const FP = [
    // Camión con romana: facturó peso, y además traía viajes y jornada → manda el peso.
    { id: 'c1', code: 'CAMION VOLTEO 7', placa: 'AA33', empresa: 'ALFA C.A', montos: { peso: 500, viajes: 300, jornadas: 200 }, cant: { peso: 48500, viajes: 12, jornadas: 12 } },
    // Camión SIN romana que vive de sus viajes → igual que siempre.
    { id: 'c2', code: 'CAMION VOLTEO 9', placa: 'BB44', empresa: 'ALFA C.A', montos: { viajes: 400 }, cant: { viajes: 10 } },
    // Camión de los que «solo trabajarían por jornada» → su jornada se queda.
    { id: 'c3', code: 'CHUTO CON LOWBOY', placa: 'CC55', empresa: 'ALFA C.A', montos: { jornadas: 350 }, cant: { jornadas: 12 } },
    // Una MÁQUINA con jornada y horómetro → la regla vieja intacta (horómetro).
    { id: 'm1', code: 'JUMBO 320', placa: 'DD66', empresa: 'ALFA C.A', montos: { jornadas: 1200, horometros: 1150 }, cant: { jornadas: 12, horometros: 11.5 } },
  ];
  const DP = { filas: FP, desde: '2026-10-19', hasta: '2026-10-21' };
  const t = C.totalesConsolidado(FP, AUTO);
  eq('⭐⭐ el camión con romana factura SOLO el peso (500, no 1000)',
    [t.porFuente.peso, t.porFuente.viajes, t.porFuente.jornadas, t.porFuente.horometros],
    [500, 400, 350, 1150]);
  eq('⭐ total general: peso + viajes del otro + jornada del tercero + horómetro', t.total, 2400);
  // El ⚠️ de solapes ya no marca viaje+peso: quedó resuelto por la selección.
  ok('⭐ el ⚠️ ya no marca viaje+peso (la selección lo resolvió)',
    !C.solapesConsolidado(FP, AUTO).some((x) => x.fuentes.includes('viajes') && x.fuentes.includes('peso')));
  // El cuadro de transparencia: qué facturó y qué quedó fuera.
  const res = C.resumenConsolidado(DP, AUTO);
  const cu = res.cuadros.find((x) => x.k === 'auto_peso');
  ok('⭐⭐ el resumen dice QUÉ descartó el peso (viajes $300 + jornada $200)',
    !!cu && cu.filas.length === 1 && /CAMION VOLTEO 7/.test(cu.filas[0].clave)
    // (el desglose sale en el orden de las fuentes: jornadas antes que viajes)
    && /🕐 \$200,00 \+ 🚛 \$300,00/.test(cu.filas[0].clave) && cu.filas[0].n === 500);
  ok('⭐ sin el desglose, el cuadro no sale (la regla sigue aplicando)',
    !C.resumenConsolidado(DP, { ...AUTO, desgloseAutomatico: false }).cuadros.some((x) => x.k === 'auto_peso')
    && C.totalesConsolidado(FP, { ...AUTO, desgloseAutomatico: false }).total === 2400);
  // Peso de referencia u oculto → nadie factura cero: todo vuelve a sumar.
  eq('⭐ con el peso en referencia el camión vuelve a sus viajes y jornada',
    C.totalesConsolidado(FP, { ...AUTO, fuentes: { ...AUTO.fuentes, peso: 'muestra' } }).total, 2400 - 500 + 300 + 200);
  // Apagada la selección, la suma cruda (y el archivo lo dice).
  eq('* apagada: suma cruda', C.totalesConsolidado(FP, { ...AUTO, seleccionAutomatica: false }).total, 500 + 300 + 200 + 400 + 350 + 1200 + 1150);
  // 📅 El día por día OBEDECE la decisión del rango: el día que el camión hizo
  // viajes pero no pesó, esos viajes igual no se suman (el rango dijo peso).
  const DIAS = [
    { jornada: '2026-10-19', filas: [{ ...FP[0], montos: { viajes: 300, jornadas: 200 }, cant: { viajes: 12, jornadas: 12 } }], viajes: [] },
    { jornada: '2026-10-20', filas: [{ ...FP[0], montos: { peso: 500 }, cant: { peso: 48500 } }], viajes: [] },
  ];
  const ds = C.diasConsolidados(DIAS, AUTO, FP);
  eq('⭐⭐ el día por día congela TAMBIÉN la decisión del peso (0 + 500 = 500)',
    [ds.length, Math.round(ds.reduce((a, x) => a + x.total, 0) * 100) / 100,
      C.totalesConsolidado([FP[0]], AUTO).total],
    [1, 500, 500]);
}

// ═══ ⛏️ EL MISMO NOMBRE = EL MISMO FRENTE (21-oct-2026, pregunta directa) ═════
// Los frentes viven en DOS catálogos escritos a mano (viajes y maquinaria):
// «¿si los nombres son iguales se agrupan?» — SÍ, y sin que una mayúscula o un
// acento los parta en dos. Vale para el bloque del detalle, el filtro y el ⚖️.
{
  const OPF = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, agruparPor: 'frente' };
  const FF = [
    { id: 'a', code: 'JUMBO 1', placa: '', empresa: 'ALFA C.A', frente: 'Túnel', montos: { jornadas: 1000 }, cant: { jornadas: 10 } },
    { id: 'b', code: 'CAMION VOLTEO TORONTO', placa: '', empresa: 'ALFA C.A', frente: 'TUNEL', montos: { viajes: 300 }, cant: { viajes: 3 } },
  ];
  const DF = { filas: FF, desde: '2026-10-19', hasta: '2026-10-21' };
  const cuerpo = C.cuerpoConsolidado(DF, OPF);
  // UN solo bloque (no «Túnel» y «TUNEL» por separado), con la máquina y el camión juntos.
  eq('⭐ «Túnel» y «TUNEL» son UN bloque en el detalle', (cuerpo.match(/⛏️ /g) || []).length, 1);
  ok('* …con la máquina y el camión adentro', /JUMBO 1/.test(cuerpo) && /CAMION VOLTEO TORONTO/.test(cuerpo));
  // El filtro tampoco distingue: marcar «tunel» (sin acento) trae a los dos.
  eq('⭐ el filtro «solo este frente» junta sin mayúsculas ni acentos',
    // (el orden es el A→Z por código: CAMION antes que JUMBO)
    C.filasElegidas(FF, { ...OPF, soloFrentes: ['tunel'] }).map((f) => f.id), ['b', 'a']);
  // Y el ⚖️ costo por tonelada cruza el viaje «túnel» con la máquina «TUNEL».
  const ct = C.costoPorTonelada(
    [{ id: 'a', code: 'JUMBO 1', placa: '', empresa: 'A', frente: 'TUNEL', montos: { jornadas: 1000 }, cant: { jornadas: 10 } }],
    C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
    [{ frente_nombre: 'Túnel', peso_neto_kg: 500000 }],
  );
  eq('⭐ el ⚖️ por frente también cruza sin acentos (un solo frente, $2/t)',
    [ct.porFrente.length, ct.porFrente[0].usdPorTon], [1, 2]);
}

// ═══ 📅 LA OPERACIÓN DÍA POR DÍA (21-oct-2026, a pedido) ═════════════════════
// «Para ese reporte consolidado, que tenga una tabla operativa diaria con un
// desglose o del estilo del de viajes de camiones, y la gráfica también.»
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO; // tabla y gráfico nacen prendidos
  // La misma máquina los dos días; el horómetro solo apareció el segundo día.
  const diaUno = { id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', frente: 'TFI', montos: { jornadas: 1200 }, cant: { jornadas: 12 } };
  const diaDos = { id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', frente: 'TFI', montos: { jornadas: 1200, horometros: 1150 }, cant: { jornadas: 12, horometros: 11.5 } };
  const RANGO = [{ id: 'a', code: 'JUMBO 320', placa: 'AA11', empresa: 'ALFA C.A', frente: 'TFI', montos: { jornadas: 2400, horometros: 1150 }, cant: { jornadas: 24, horometros: 11.5 } }];
  const DIAS = [
    { jornada: '2026-10-19', filas: [diaUno], viajes: [{ frente_nombre: 'TFI', peso_neto_kg: 100000 }] },
    { jornada: '2026-10-20', filas: [diaDos], viajes: [{ frente_nombre: 'TFI', peso_neto_kg: 50000 }, { frente_nombre: 'TFI', peso_neto_kg: null }] },
  ];
  const DDIA = { filas: RANGO, desde: '2026-10-19', hasta: '2026-10-20', viajesTon: [{ frente_nombre: 'TFI', peso_neto_kg: 150000 }], dias: DIAS };

  const ds = C.diasConsolidados(DIAS, AUTO, RANGO);
  eq('⭐⭐ los días van en orden y con su día de la semana (12-oct-2026 fue lunes)',
    ds.map((x) => [x.jornada, x.diaSemana]), [['2026-10-19', 'Lunes'], ['2026-10-20', 'Martes']]);
  // ⭐ EL CANDADO MÁS IMPORTANTE: la decisión 🤖 se congela con el RANGO. La
  //    máquina trajo horómetro un solo día, así que su jornada NO se cobra
  //    NINGÚN día — si el día por día volviera a decidir, el lunes cobraría
  //    jornada ($1.200) y la tabla no sumaría el TOTAL del papel.
  eq('⭐⭐ la suma del día por día = el TOTAL GENERAL del papel (decisión congelada)',
    [Math.round(ds.reduce((s, x) => s + x.total, 0) * 100) / 100, C.totalesConsolidado(RANGO, AUTO).total],
    [1150, 1150]);
  eq('⭐ el lunes quedó sin maquinaria facturando, pero su acarreo sí sale (100 t)',
    [ds[0].total, ds[0].maquinas, ds[0].toneladas, ds[1].total], [0, 0, 100, 1150]);
  eq('⭐ el viaje sin pesar cuenta como viaje y suma 0 t (regla del informe operativo)',
    [ds[1].viajes, ds[1].sinPeso, ds[1].toneladas], [2, 1, 50]);
  eq('⭐ el $/t del día usa SOLO la maquinaria de ese día ($1.150 ÷ 50 t)', ds[1].usdPorTon, 23);
  // Apagada la selección automática, cada día cobra las dos fuentes… y sigue cuadrando.
  const off = { ...AUTO, seleccionAutomatica: false };
  eq('⭐ con la selección apagada el día por día también cuadra (1200 + 2350)',
    [Math.round(C.diasConsolidados(DIAS, off, RANGO).reduce((s, x) => s + x.total, 0) * 100) / 100, C.totalesConsolidado(RANGO, off).total],
    [3550, 3550]);
  // Un día sin nada (ni plata ni viajes) no arrastra una fila de ceros.
  eq('⭐ el día sin operación NO sale (nada de filas de ceros)',
    C.diasConsolidados([...DIAS, { jornada: '2026-10-21', filas: [], viajes: [] }], AUTO, RANGO).length, 2);

  const papel = C.cuerpoConsolidado(DDIA, AUTO);
  ok('⭐ el papel trae la sección, la tabla con su fila TOTAL / PROM. y el gráfico',
    /📅 Operación día por día/.test(papel) && /TOTAL \/ PROM\. · 2 día\(s\) con operación/.test(papel) && /<svg viewBox="0 0 900 260"/.test(papel));
  ok('⭐ la tabla dice la fecha, el día, las máquinas, las toneladas y el $/t',
    /19\/10\/2026/.test(papel) && /Lunes/.test(papel) && /🚜 Máquinas/.test(papel) && /⚖️ Toneladas/.test(papel) && /\$\/t del día/.test(papel));
  ok('* las máquinas del pie son el MÁXIMO del día más cargado, no la suma', /1 \(máx\)/.test(papel));
  ok('* y avisa del viaje sin romana', /1 viaje\(s\) del rango no tienen peso de romana/.test(papel));
  // Sin los datos del día por día (una llamada vieja), la sección no sale.
  ok('⭐ sin días no hay sección (compatibilidad con el papel de antes)',
    !/📅 Operación día por día/.test(C.cuerpoConsolidado({ filas: RANGO, desde: '2026-10-19', hasta: '2026-10-20' }, AUTO)));
  // Las pastillas: cada pieza y cada columna se apaga sin dejar rastro.
  const sinTabla = C.cuerpoConsolidado(DDIA, { ...AUTO, tablaDiaria: false });
  ok('⭐ apagar la tabla deja el gráfico (y no queda ni la fila TOTAL)',
    !/TOTAL \/ PROM\./.test(sinTabla) && /<svg/.test(sinTabla));
  const sinGraf = C.cuerpoConsolidado(DDIA, { ...AUTO, graficoDiario: false });
  ok('⭐ apagar el gráfico deja la tabla', !/<svg/.test(sinGraf) && /TOTAL \/ PROM\./.test(sinGraf));
  ok('⭐ apagar las dos cosas no deja ni el título',
    !/📅 Operación día por día/.test(C.cuerpoConsolidado(DDIA, { ...AUTO, tablaDiaria: false, graficoDiario: false })));
  // (la columna se busca por su <th>: «🚜 Máquinas» también es una tarjeta del resumen)
  ok('⭐ las columnas se apagan una por una, sin rastro',
    !/Lunes/.test(C.cuerpoConsolidado(DDIA, { ...AUTO, sinDiaSemana: true }))
    && !/<th class="r">🚜 Máquinas<\/th>/.test(C.cuerpoConsolidado(DDIA, { ...AUTO, sinMaquinasDia: true }))
    && !/<th class="r">⚖️ Toneladas<\/th>/.test(C.cuerpoConsolidado(DDIA, { ...AUTO, sinToneladasDia: true }))
    && !/\$\/t del día/.test(C.cuerpoConsolidado(DDIA, { ...AUTO, sinCostoTonDia: true })));
  ok('⭐ lo apagado va al NOMBRE del archivo (regla de la casa), no al papel',
    /sin tabla diaria/.test(C.sufijoArchivoConsolidado({ ...AUTO, tablaDiaria: false }))
    && /sin gráfico/.test(C.sufijoArchivoConsolidado({ ...AUTO, graficoDiario: false }))
    && /sin toneladas por día/.test(C.sufijoArchivoConsolidado({ ...AUTO, sinToneladasDia: true }))
    && /sin \$\/t por día/.test(C.sufijoArchivoConsolidado({ ...AUTO, sinCostoTonDia: true }))
    // con la tabla apagada no se nombran sus columnas (no hay qué quitar)
    && !/sin día de la semana/.test(C.sufijoArchivoConsolidado({ ...AUTO, tablaDiaria: false, sinDiaSemana: true })));
  // ⚠️ EL CUADRE SE DICE: si la suma de los días no da el total, el papel lo canta.
  const descuadre = C.cuerpoConsolidado({
    filas: [{ id: 'a', code: 'M1', placa: '', empresa: 'A', montos: { jornadas: 1000 }, cant: { jornadas: 10 } }],
    desde: '2026-10-19', hasta: '2026-10-19',
    dias: [{ jornada: '2026-10-19', filas: [{ id: 'a', code: 'M1', placa: '', empresa: 'A', montos: { jornadas: 900 }, cant: { jornadas: 9 } }], viajes: [] }],
  }, AUTO);
  ok('⭐⭐ un descuadre entre el día por día y el TOTAL se DICE con la diferencia exacta',
    /El día por día suma \$900,00 y el TOTAL GENERAL del papel es \$1\.000,00 \(faltan \$100,00\)/.test(descuadre)
    && /Manda el TOTAL GENERAL/.test(descuadre));

  // El gráfico: barras (plata) + línea (toneladas), con su tope de días.
  eq('el tope del gráfico son 62 días', C.MAX_DIAS_GRAFICO_CONSOLIDADO, 62);
  const svg = C.graficoDiarioConsolidadoSvg(ds, AUTO);
  ok('⭐ el gráfico pinta una barra por día, la línea del acarreo y su leyenda',
    (svg.match(/<rect /g) || []).length === 2 && /<polyline points="/.test(svg)
    && /■ Barra: lo facturado del día · ● Línea: toneladas del acarreo/.test(svg));
  // Sin una sola tonelada (o con las toneladas apagadas) la línea cuenta máquinas.
  const sinTon = C.graficoDiarioConsolidadoSvg(C.diasConsolidados([{ jornada: '2026-10-20', filas: [diaDos], viajes: [] }], AUTO, RANGO), AUTO);
  ok('⭐ sin acarreo la línea cuenta máquinas (no se dibuja un cero inventado)',
    /● Línea: máquinas que facturaron/.test(sinTon));
  const largo = Array.from({ length: 63 }, (_, i) => ({ ...ds[1], jornada: `2026-08-${String((i % 28) + 1).padStart(2, '0')}` }));
  eq('⭐ con más de 62 días el gráfico no sale (serían barras ilegibles)', C.graficoDiarioConsolidadoSvg(largo, AUTO), '');
  ok('…y el papel dice por qué y qué hacer',
    /El gráfico no sale con más de 62 días/.test(C.cuerpoConsolidado({ ...DDIA, dias: largo.map((x) => ({ jornada: x.jornada, filas: [diaDos], viajes: [] })) }, AUTO)));

  // La pantalla: arma el día por día con LOS MISMOS motores (nada nuevo se consulta).
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐⭐ la pantalla corre la MISMA `armar` con el rango de un solo día', /filas: armar\(dd, dd\)/.test(card));
  ok('* …y le pasa los días al papel', /dias: porDia/.test(card));
  ok('* con rangos largos avisa en vez de congelarse', /dias <= MAX_DIAS_GRAFICO_CONSOLIDADO/.test(card));
  ok('* la pantalla tiene las pastillas de la tabla y del gráfico',
    /📅 Tabla operativa diaria/.test(card) && /📈 Gráfico del día por día/.test(card));
}

// ═══ 🏗️🚛 COLUMNAS MAQUINARIA · ACARREO (22-oct-2026, a pedido) ══════════════
// «que a la hora de sacar el reporte solo estén las columnas de maquinaria y
// acarreo… y aun así que yo pueda activar y desactivar las subopciones».
{
  const OPG = { ...OP, columnasPorGrupo: true };
  ok('⭐ nace AGRUPADO (es el pedido)', C.OPCIONES_CONSOLIDADO_POR_DEFECTO.columnasPorGrupo === true);
  const html = C.cuerpoConsolidado(DC, OPG);
  ok('⭐⭐ el papel trae SOLO las columnas Maquinaria y Acarreo',
    html.includes('<th class="r">🏗️ Maquinaria</th>') && html.includes('<th class="r">🚛 Acarreo</th>')
    && !/<th class="r">(🕐 Jornadas|⚙️ Horómetros|🚛 Viajes|⚖️ Peso)/.test(html));
  const cols = C.columnasPapel(OPG);
  const t = C.totalesConsolidado(F, OPG);
  eq('⭐ Maquinaria = jornadas + horómetros; Acarreo = viajes + peso', cols.map((c) => [c.k, C.montoColumna(c, t.porFuente)]), [['maquinaria', 1500], ['acarreo', 650]]);
  // 22-oct-2026, a pedido: «identifique en la columna a que corresponde si es horometro o si es jornada, usa los logitos de informacion para identificarlo»
  eq('⭐ el respaldo identifica cada fuente con su ícono (jornada vs horómetro, viajes vs peso)',
    cols.map((c) => C.cantColumna(c, C.totalesConsolidado(FC, OPG).cantPorFuente)), ['🕐 36 h · ⚙️ 10,5 h', '🚛 12 viajes · ⚖️ 48,50 t']);
  // Las subopciones siguen mandando.
  const horoRef = { ...OPG, fuentes: { ...OPG.fuentes, horometros: 'muestra' } };
  const cR = C.columnasPapel(horoRef);
  eq('⭐ horómetro «sin sumar»: Maquinaria suma solo la jornada', C.montoColumna(cR[0], t.porFuente), 1000);
  ok('…y lo «sin sumar» se dice debajo, sin entrar al monto', C.cuerpoConsolidado(D, horoRef).includes('ref, no suma: ⚙️ $500,00'));
  const sinMaq = { ...OPG, fuentes: { ...OPG.fuentes, jornadas: 'oculta', horometros: 'oculta' } };
  ok('⭐ jornadas y horómetros ocultos: la columna Maquinaria no sale', !C.cuerpoConsolidado(D, sinMaq).includes('🏗️ Maquinaria') && C.columnasPapel(sinMaq).length === 1);
  const acaRef = { ...OPG, fuentes: { ...OPG.fuentes, viajes: 'muestra', peso: 'muestra' } };
  ok('⭐ todo el acarreo «sin sumar»: la columna sale (ref)', C.cuerpoConsolidado(D, acaRef).includes('🚛 Acarreo (ref)') && C.totalesConsolidado(F, acaRef).total === 1500);
  const r = C.resumenConsolidado(D, OPG);
  ok('⭐ las tarjetas del resumen también son Maquinaria y Acarreo',
    r.tarjetas.some((x) => x.k === 'grupo_maquinaria') && r.tarjetas.some((x) => x.k === 'grupo_acarreo') && !r.tarjetas.some((x) => /^fuente_/.test(x.k)));
  ok('el membrete habla de maquinaria + acarreo', /maquinaria \+ acarreo/.test(C.subtituloConsolidado(D, OPG, false)));
  ok('⭐ apagado vuelve a una columna por fuente (y va al nombre del archivo)',
    C.cuerpoConsolidado(D, OP).includes('<th class="r">🕐 Jornadas</th>') && /columnas por fuente/.test(C.sufijoArchivoConsolidado(OP))
    && !/columnas por fuente/.test(C.sufijoArchivoConsolidado(OPG)));
  // Encabezado y filas cuadran: el mismo nº de celdas en cada fila de la matriz.
  const matriz = html.slice(html.indexOf('📑 Detalle'));
  const tablas = matriz.split('<table>').slice(1);
  ok('* cada tabla del detalle cuadra (th = td por fila)', tablas.every((tb) => {
    const nTh = (tb.match(/<th[ >]/g) || []).length;
    const filas = tb.split('<tr').slice(1).filter((x) => !/<th/.test(x) && !/colspan/.test(x));
    return filas.every((f) => (f.match(/<td[ >]/g) || []).length === nTh || nTh === 0);
  }));
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('* la pantalla tiene su interruptor y conserva las 4 pastillas de fuentes',
    /columnasPorGrupo: !p\.columnasPorGrupo/.test(card) && /FUENTES_ORDEN\.map\(\(k\) =>/.test(card));
}

// ═══ ⚖️ COSTO POR TONELADA SOBRE TODO EL ACARREO (22-oct-2026, a pedido) ══════
// «en vez de darme el desglose por lo que acarreó cada frente, que en base a la
// sumatoria de todo lo acarreado en el rango haga las cuentas».
{
  const FT = [
    { id: 'x', code: 'EXCAVADORA 1', placa: '', empresa: 'A', frente: 'CANTERA NORTE', montos: { horometros: 1000 }, cant: { horometros: 10 } },
    { id: 'y', code: 'EXCAVADORA 2', placa: '', empresa: 'A', frente: 'MUELLE SUR', montos: { horometros: 500 }, cant: { horometros: 5 } },
    { id: 'z', code: 'EXCAVADORA 3', placa: '', empresa: 'A', frente: 'PATIO OESTE', montos: { horometros: 300 }, cant: { horometros: 3 } },
  ];
  const VT = [
    { frente_nombre: 'CANTERA NORTE', peso_neto_kg: 600000 },
    { frente_nombre: 'MUELLE SUR', peso_neto_kg: 400000 },
  ];
  const DT = { filas: FT, desde: '2026-10-19', hasta: '2026-10-20', viajesTon: VT };
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO;
  ok('⭐ nace prendido', AUTO.costoTonAcarreoTotal === true);
  const r = C.resumenConsolidado(DT, AUTO);
  const cq = r.cuadros.find((c) => c.k === 'ton_acarreo_total');
  // 1.000 t en total: $1.000 ÷ 1.000 = 1,00 · $500 ÷ 1.000 = 0,50 · $300 ÷ 1.000 = 0,30 · TOTAL $1.800 ÷ 1.000 = 1,80
  eq('⭐⭐ cada frente divide SU maquinaria entre TODO el acarreo, y cierra con el TOTAL', cq?.filas.map((f) => f.n), [1, 0.5, 0.3, 1.8]);
  ok('⭐ el frente con maquinaria y sin toneladas propias SÍ entra (el divisor es el de todos)', cq?.filas.some((f) => /PATIO OESTE/.test(f.clave)));
  ok('⭐ la fila TOTAL es la misma cifra de la tarjeta ⚖️', r.tarjetas.find((x) => x.k === 'costo_ton')?.valor.startsWith('$1,80'));
  ok('* el cuadro frente por frente de antes sigue igual, arriba del nuevo',
    r.cuadros.findIndex((c) => c.k === 'ton_frente') >= 0 && r.cuadros.findIndex((c) => c.k === 'ton_frente') < r.cuadros.findIndex((c) => c.k === 'ton_acarreo_total'));
  const html = C.cuerpoConsolidado(DT, AUTO);
  ok('⭐ en el papel: su título con las toneladas y la fila TOTAL resaltada',
    /Costo por tonelada sobre todo el acarreo del rango \(1\.000,00 t\)/.test(html) && /<tr class="tot"><td>TOTAL — \$1\.800,00 de maquinaria ÷ 1\.000,00 t<\/td>/.test(html));
  ok('⭐ se apaga sola, sin tocar el cuadro de antes',
    !C.resumenConsolidado(DT, { ...AUTO, costoTonAcarreoTotal: false }).cuadros.some((c) => c.k === 'ton_acarreo_total')
    && C.resumenConsolidado(DT, { ...AUTO, costoTonAcarreoTotal: false }).cuadros.some((c) => c.k === 'ton_frente'));
  ok('* sin toneladas en el rango no divide (no inventa)', !C.resumenConsolidado({ ...DT, viajesTon: [] }, AUTO).cuadros.some((c) => c.k === 'ton_acarreo_total'));
  ok('* la pantalla tiene su interruptor', /costoTonAcarreoTotal: !p\.costoTonAcarreoTotal/.test(leer('src/components/ReporteConsolidadoCard.tsx')));
}

// ═══ 🚛⚖️🕐 CAMIÓN CON PESO: POR PESO O POR JORNADA (22-oct-2026, a pedido) ═══
// «que si quiero que esos camiones que tienen peso los quiero en jornada o
// peso, pueda seleccionar todos o uno por uno».
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO;
  const FJ = [
    { id: 'c1', code: 'CAMION VOLTEO 7', placa: 'AA33', empresa: 'ALFA C.A', montos: { peso: 500, viajes: 300, jornadas: 200 }, cant: { peso: 48500, viajes: 12, jornadas: 12 } },
    { id: 'c4', code: 'CAMION VOLTEO 8', placa: 'EE77', empresa: 'ALFA C.A', montos: { peso: 700, jornadas: 250 }, cant: { peso: 60000, jornadas: 12 } },
    // Camión con peso y SIN jornada en el rango (pasarlo a jornada lo deja en $0).
    { id: 'c5', code: 'CAMION VOLTEO 10', placa: 'FF88', empresa: 'ALFA C.A', montos: { peso: 100 }, cant: { peso: 9000 } },
    { id: 'm1', code: 'JUMBO 320', placa: 'DD66', empresa: 'ALFA C.A', montos: { jornadas: 1200 }, cant: { jornadas: 12 } },
  ];
  const DJ = { filas: FJ, desde: '2026-10-19', hasta: '2026-10-21' };
  eq('⭐ la lista de la pantalla: solo los camiones con peso (orden natural 7, 8, 10)', C.camionesConPeso(FJ).map((f) => f.id), ['c1', 'c4', 'c5']);
  eq('⭐ nace vacío: todos por peso, igual que antes', (AUTO.camionesPorJornada ?? []).length, 0);
  eq('* por defecto (todos por peso): 500 + 700 + 100 + 1200', C.totalesConsolidado(FJ, AUTO).total, 2500);
  // Uno por uno: c1 por jornada → su peso y sus viajes no se suman; su jornada sí.
  const uno = { ...AUTO, camionesPorJornada: ['c1'] };
  const t1 = C.totalesConsolidado(FJ, uno);
  eq('⭐⭐ UNO por jornada: c1 factura su jornada ($200) y no su peso ni sus viajes', [t1.porFuente.peso, t1.porFuente.viajes, t1.porFuente.jornadas, t1.total], [800, 0, 1400, 2200]);
  // Todos por jornada.
  const todos = { ...AUTO, camionesPorJornada: ['c1', 'c4', 'c5'] };
  const tT = C.totalesConsolidado(FJ, todos);
  eq('⭐⭐ TODOS por jornada: ningún peso se suma, solo las jornadas', [tT.porFuente.peso, tT.porFuente.jornadas, tT.total], [0, 1650, 1650]);
  ok('⭐ el camión pasado a jornada SIN jornada no desaparece: queda en $0 y se dice',
    C.filasElegidas(FJ, todos).some((f) => f.id === 'c5' && C.totalFila(f, todos) === 0));
  const cu = C.resumenConsolidado(DJ, todos).cuadros.find((x) => x.k === 'auto_jornada_camion');
  ok('⭐ el desglose dice qué camiones se pasaron a jornada y qué se descartó',
    !!cu && cu.filas.length === 3 && cu.filas.some((f) => /CAMION VOLTEO 7.*se facturó \$200,00 por jornada.*⚖️ \$500,00 \+ 🚛 \$300,00|CAMION VOLTEO 7.*se facturó \$200,00 por jornada.*🚛 \$300,00 \+ ⚖️ \$500,00/.test(f.clave))
    && cu.filas.some((f) => /CAMION VOLTEO 10.*sin jornada en el rango: queda en \$0,00/.test(f.clave)));
  ok('* el cuadro «Mandó el peso» ya no lista a los pasados a jornada',
    !(C.resumenConsolidado(DJ, uno).cuadros.find((x) => x.k === 'auto_peso')?.filas ?? []).some((f) => /CAMION VOLTEO 7/.test(f.clave)));
  ok('⭐ cambia la plata: va al nombre del archivo', /1 camión\(es\) con peso por jornada/.test(C.sufijoArchivoConsolidado(uno)) && C.sufijoArchivoConsolidado(AUTO) === '');
  // El día por día obedece la elección del rango (sigue sumando el TOTAL).
  const dias = [{ jornada: '2026-10-19', filas: FJ, viajes: [] }];
  eq('⭐ el día por día obedece la elección (suma lo mismo que el TOTAL)', C.diasConsolidados(dias, uno, FJ)[0].total, 2200);
  // Sin la selección automática nada se descarta y la elección no aplica.
  eq('* sin 🤖 selección automática, la elección no aplica (todo suma)', C.totalesConsolidado(FJ, { ...uno, seleccionAutomatica: false }).total, 500 + 300 + 200 + 700 + 250 + 100 + 1200);
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('* la pantalla tiene «Todos por peso», «Todos por jornada» y una pastilla por camión',
    /⚖️ Todos por peso/.test(card) && /🕐 Todos por jornada/.test(card) && /camionesPeso\.map\(\(f\) =>/.test(card));
}

// ═══ 👤 AGRUPAR Y FILTRAR POR ENCARGADO + ÍCONOS EN COLUMNAS (22-oct-2026, a pedido) ═══
// «colocar algo que me identifique en la columna a que corresponde si es
// horometro o si es jornada, usa los logitos de informaicon para identificrlo,
// ademas coloca para porder agrupar o sacarlo por encargado».
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO;
  const FE = [
    { id: 'm1', code: 'JUMBO 320', placa: 'AA11', empresa: 'LICCIONE', encargado: 'CARLOS PÉREZ', montos: { horometros: 2566.76 }, cant: { horometros: 28 } },
    { id: 'm2', code: 'RETROEXCAVADORA', placa: 'BB22', empresa: 'LICCIONE', encargado: 'CARLOS PÉREZ', montos: { jornadas: 1162.50 }, cant: { jornadas: 31 } },
    { id: 'm3', code: 'MINI SHOWER', placa: 'CC33', empresa: 'LICCIONE', encargado: 'LUIS GÓMEZ', montos: { horometros: 196.65 }, cant: { horometros: 5.9 } },
    { id: 'm4', code: 'CHUTO', placa: 'DD44', empresa: 'LICCIONE', encargado: null, montos: { jornadas: 500 }, cant: { jornadas: 12 } },
  ];
  const DE = { filas: FE, desde: '2026-10-19', hasta: '2026-10-21' };

  // 1) Identificación con ícono en la columna
  const cols = C.columnasPapel(AUTO);
  const colMaq = cols.find((c) => c.k === 'maquinaria');
  ok('⭐ la columna maquinaria identifica horómetros con ⚙️', C.cantColumna(colMaq, FE[0].cant) === '⚙️ 28 h');
  ok('⭐ la columna maquinaria identifica jornadas con 🕐', C.cantColumna(colMaq, FE[1].cant) === '🕐 31 h');
  const htmlDoc = C.cuerpoConsolidado(DE, AUTO);
  ok('⭐ en el HTML del papel sale el ícono bajo el monto (⚙️ 28 h y 🕐 31 h)',
    htmlDoc.includes('<div class="q">⚙️ 28 h</div>') && htmlDoc.includes('<div class="q">🕐 31 h</div>'));

  // 2) Agrupar por encargado
  const opEnc = { ...AUTO, agruparPor: 'encargado' };
  const htmlEnc = C.cuerpoConsolidado(DE, opEnc);
  ok('⭐ agrupar por encargado parte el papel con 👤 y nombre del encargado',
    htmlEnc.includes('<h3>👤 CARLOS PÉREZ</h3>') && htmlEnc.includes('<h3>👤 LUIS GÓMEZ</h3>')
    && htmlEnc.includes('<h3>👤 Sin encargado</h3>'));
  ok('⭐ cada bloque tiene su subtotal por encargado y cierra con TOTAL GENERAL',
    htmlEnc.includes('Subtotal CARLOS PÉREZ') && htmlEnc.includes('TOTAL GENERAL'));
  eq('⭐ el sufijo del archivo dice "por encargado"', /por encargado/.test(C.sufijoArchivoConsolidado(opEnc)), true);

  // 3) Filtrar / sacar por encargado
  const opSoloEnc = { ...AUTO, soloEncargados: ['CARLOS PÉREZ'] };
  eq('⭐ filtrar por encargado trae solo sus máquinas', C.filasElegidas(FE, opSoloEnc).map((f) => f.id), ['m1', 'm2']);
  eq('⭐ el total cambia acorde (2566.76 + 1162.50 = 3729.26)', C.totalesConsolidado(FE, opSoloEnc).total, 3729.26);
  ok('⭐ el sufijo del archivo nombra el encargado filtrado', /solo carlos pérez/.test(C.sufijoArchivoConsolidado(opSoloEnc)));
  const opSinEnc = { ...AUTO, soloEncargados: ['Sin encargado'] };
  eq('⭐ se puede filtrar también por "Sin encargado"', C.filasElegidas(FE, opSinEnc).map((f) => f.id), ['m4']);

  // 4) Pantalla
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐ la pantalla tiene la pastilla 👤 Por encargado', /👤 Por encargado/.test(card));
  ok('⭐ la pantalla tiene el filtro 👤 SOLO ESTOS ENCARGADOS', /SOLO ESTOS ENCARGADOS/.test(card) && /soloEncargados/.test(card));
}

// ═══ ⚠️🔁 LOS HUECOS DEL HORÓMETRO (22-oct-2026, a pedido real) ══════════════
// Caso REAL: JUMBO 330 (serial …03559) cobra por horómetro desde el 14-sep.
// El 15-oct el aparato se dañó y el día quedó en 0 h; esa semana (12 al 18)
// el horómetro SÍ trajo plata los otros tres días — así que la regla
// uno-u-otro de siempre descartaba la jornada de LA SEMANA ENTERA, y el 15-oct
// se quedaba en $0 por los dos lados aunque la máquina trabajó 10,37 h.
// «El horómetro manda sobre la jornada, pero si para días no hay horómetro y
// sí jornada, ¿la toma en cuenta? ... ese cambio tiene sentido y debería ser
// así, correcto? ... dame las dos opciones y que sean checks.»
{
  const AUTO = C.OPCIONES_CONSOLIDADO_POR_DEFECTO; // avisoHuecosHorometro:true, rellenoAutomaticoDia:false
  const JUMBO330 = 'jumbo330';
  const SEMANA = ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18'];
  // Las 3 horas/precio reales del jefe: $83,33/h. Horas de jornada y horómetro
  // de los días con lectura (12,13,14) calcan la realidad; el 15 solo jornada.
  const dia = (fecha, montos, cant) => ({
    jornada: fecha,
    filas: [{ id: JUMBO330, code: 'JUMBO 330', placa: '', empresa: 'ALFA', montos, cant }],
    viajes: [],
  });
  const DIAS = [
    dia('2026-10-12', { jornadas: 880, horometros: 833.30 }, { jornadas: 10.56, horometros: 10 }),
    dia('2026-10-13', { jornadas: 842.50, horometros: 833.30 }, { jornadas: 10.11, horometros: 10 }),
    dia('2026-10-14', { jornadas: 865, horometros: 841.63 }, { jornadas: 10.38, horometros: 10.10 }),
    dia('2026-10-15', { jornadas: 864.17 }, { jornadas: 10.37 }), // el aparato se dañó: 0 horómetro
  ];
  // El total del rango (lo que la pantalla ya sumó con `armar`): jornada =
  // suma de los 4 días; horómetro = suma de los 3 días con lectura.
  const RANGO = [{
    id: JUMBO330, code: 'JUMBO 330', placa: '', empresa: 'ALFA',
    montos: { jornadas: r2(880 + 842.50 + 865 + 864.17), horometros: r2(833.30 + 833.30 + 841.63) },
    cant: { jornadas: r2(10.56 + 10.11 + 10.38 + 10.37), horometros: r2(10 + 10 + 10.10) },
  }];
  function r2(n) { return Math.round(n * 100) / 100; }
  const D = { filas: RANGO, desde: '2026-10-12', hasta: '2026-10-18', dias: DIAS };

  // 1) SIN relleno (como estaba hasta hoy): la semana entera pierde la jornada,
  //    el 15-oct queda en $0 por los dos lados — EXACTO lo que vivimos.
  {
    const t = C.totalesConsolidado(RANGO, AUTO, DIAS);
    eq('⭐⭐ sin relleno: la jornada de TODA la semana se descarta (manda el horómetro)',
      [t.porFuente.jornadas, t.porFuente.horometros], [0, r2(833.30 + 833.30 + 841.63)]);
    const huecos = C.huecosHorometro(C.filasElegidas(RANGO, AUTO, DIAS), AUTO, DIAS);
    eq('⭐⭐ el 15-oct sale como HUECO (horas y monto de la jornada de ese día)',
      huecos.map((h) => [h.jornada, h.horas, h.monto]), [['2026-10-15', 10.37, 864.17]]);
    const res = C.resumenConsolidado(D, AUTO);
    const cu = res.cuadros.find((c) => c.k === 'huecos_horometro');
    ok('⭐⭐ el resumen AVISA el hueco (⚠️, no ✅: el relleno está apagado)',
      !!cu && /⚠️ Días sin horómetro que la jornada sí cubriría \(1\)/.test(cu.titulo) && cu.filas.length === 1);
  }

  // 2) CON relleno automático: el 15-oct SÍ cuenta con su jornada; los otros
  //    tres días siguen por horómetro (nunca los dos el MISMO día).
  const REL = { ...AUTO, rellenoAutomaticoDia: true };
  {
    const t = C.totalesConsolidado(RANGO, REL, DIAS);
    eq('⭐⭐ con relleno: la jornada SOLO trae el hueco del 15-oct (864,17), no la semana entera',
      [t.porFuente.jornadas, t.porFuente.horometros], [864.17, r2(833.30 + 833.30 + 841.63)]);
    eq('⭐ el total general SUMA los dos (nada se pierde ni se duplica)',
      t.total, r2(864.17 + 833.30 + 833.30 + 841.63));
    const elegidas = C.filasElegidas(RANGO, REL, DIAS);
    // Los OTROS tres días (12, 13, 14) sí tenían horómetro: su jornada sigue
    // descartada normal (880 + 842,50 + 865 = 2.587,50) — solo el 15-oct, que
    // SÍ era un hueco, se salva y se reconoce aparte.
    eq('⭐ lo descartado son los 3 días CON horómetro, no los 4 (el hueco se salvó)',
      elegidas[0].jornadaDescartada, 2587.50);
    ok('⭐ el ⚠️ de solapes NO marca jornada+horómetro (es el mismo arreglo, no pago doble)',
      !C.solapesConsolidado(RANGO, REL, DIAS).some((x) => x.fuentes.includes('jornadas') && x.fuentes.includes('horometros')));
    const res = C.resumenConsolidado(D, REL);
    const cu = res.cuadros.find((c) => c.k === 'huecos_horometro');
    ok('⭐⭐ el resumen CONFIRMA el relleno (✅, no ⚠️)',
      !!cu && /✅ Días sin horómetro, rellenados con su jornada \(1\)/.test(cu.titulo));
  }

  // 3) ⭐⭐⭐ EL CUADRE: el día por día debe sumar EXACTO el mismo total,
  //    con relleno y sin relleno — es la misma garantía que ya probamos el
  //    21-oct, ahora con la regla nueva encima.
  for (const [nombre, op] of [['sin relleno', AUTO], ['con relleno', REL]]) {
    const ds = C.diasConsolidados(DIAS, op, RANGO);
    const sumaDias = Math.round(ds.reduce((s, x) => s + x.total, 0) * 100) / 100;
    eq(`⭐⭐ el día por día cuadra con el total general (${nombre})`,
      sumaDias, C.totalesConsolidado(RANGO, op, DIAS).total);
  }
  // Y el día por día, CON relleno, muestra el 15-oct con plata (no en $0).
  {
    const ds = C.diasConsolidados(DIAS, REL, RANGO);
    const d15 = ds.find((x) => x.jornada === '2026-10-15');
    eq('⭐ en la tabla diaria, el 15-oct YA NO sale en $0 (con relleno)', d15.total, 864.17);
    const d15sin = C.diasConsolidados(DIAS, AUTO, RANGO).find((x) => x.jornada === '2026-10-15');
    // Sin relleno, ese día se queda SIN monto en NINGÚN lado (jornada y
    // horómetro en cero): la tabla ni siquiera lo lista — un día de puro $0
    // no arrastra fila (regla del informe operativo). Por ESO hace falta el
    // aviso aparte: en la tabla diaria, el hueco ni se nota.
    ok('* sin relleno, el 15-oct NI SIQUIERA sale en la tabla diaria (nada que mostrar)', d15sin === undefined);
  }

  // 4) Bordes: sin el toggle de aviso, no sale el cuadro (aunque haya huecos).
  ok('⭐ apagando el aviso, el cuadro de huecos no sale aunque haya huecos',
    !C.resumenConsolidado(D, { ...AUTO, avisoHuecosHorometro: false }).cuadros.some((c) => c.k === 'huecos_horometro'));
  // Sin `dias` (papel viejo, sin tabla diaria cargada): no hay cómo saber qué
  // día tuvo o no horómetro — ni avisa ni rellena, se queda como siempre.
  ok('⭐ sin día por día no hay huecos que avisar (no hay cómo distinguir el día)',
    C.huecosHorometro(RANGO, AUTO, null).length === 0
    && C.totalesConsolidado(RANGO, REL, null).porFuente.jornadas === 0);
  // Un día con horómetro Y jornada en $0 (de verdad no trabajó) no es un hueco.
  {
    const SIN_TRABAJO = [...DIAS, { jornada: '2026-10-11', filas: [{ id: JUMBO330, code: 'JUMBO 330', placa: '', empresa: 'ALFA', montos: {}, cant: {} }], viajes: [] }];
    ok('⭐ un día sin jornada NI horómetro no es un hueco (de verdad no trabajó)',
      !C.huecosHorometro(C.filasElegidas(RANGO, AUTO, SIN_TRABAJO), AUTO, SIN_TRABAJO).some((h) => h.jornada === '2026-10-11'));
  }
  // La pantalla: las dos pastillas, y el total en vivo usa `porDia`.
  const card = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('⭐⭐ la pantalla tiene las DOS pastillas pedidas, como checks',
    /⚠️ Avisar días sin horómetro que la jornada sí cubriría/.test(card)
    && /🔁 Rellenar esos días automáticamente con su jornada/.test(card));
  ok('⭐ el total EN VIVO de la pantalla ya usa el día por día (porDia)',
    /totalesConsolidado\(filas, opFull, porDia\)/.test(card));
  // El nombre del archivo dice lo que cambia la plata (el relleno), no el aviso.
  ok('⭐ el relleno automático va al nombre del archivo (cambia la plata)',
    /con relleno automático por día/.test(C.sufijoArchivoConsolidado(REL))
    && !/con relleno automático por día/.test(C.sufijoArchivoConsolidado(AUTO)));
  ok('* apagar el aviso también se dice en el nombre (regla de la casa)',
    /sin aviso de huecos/.test(C.sufijoArchivoConsolidado({ ...AUTO, avisoHuecosHorometro: false })));
  // 2 decimales de horas cuando existen (ej. 11,37 h no se recorta a 11,4 h), manteniendo enteros y 1 decimal limpios.
  eq('⭐⭐ cantTexto muestra hasta 2 decimales en horas (11,37 h) sin ensuciar enteros (36 h) ni 1 decimal (10,5 h)',
    [C.cantTexto('jornadas', 11.37), C.cantTexto('horometros', 11.11), C.cantTexto('jornadas', 36), C.cantTexto('horometros', 10.5)],
    ['11,37 h', '11,11 h', '36 h', '10,5 h']);
}

// 💲 02-nov-2026: jornada con horas pero SIN PRECIO en Control (JUMBO 320 de
// Ferreconstrucciones): salía en $0 y desaparecía del papel. Ahora sale con
// sus horas, en $0, marcada; y el total en plata no cambia.
{
  const SP = { id: 'sp', code: 'JUMBO 320', placa: 'HHKHN623HP0036592', empresa: 'FERRECONSTRUCCIONES 3-G, C.A', montos: { jornadas: 0 }, cant: { jornadas: 23.75 }, sinPrecio: true };
  const opA = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO };
  const el = C.filasElegidas([SP], { ...opA, soloMaquinas: ['sp'] });
  eq('💲 la máquina sin precio NO desaparece', el.length, 1);
  const t = C.totalesConsolidado([...F, SP], OP);
  eq('💲 el total en plata no cambia', t.total, 2150);
  eq('💲 sus horas sí se cuentan', t.cantPorFuente.jornadas, 23.75);
  ok('💲 el papel la marca sin precio', C.cuerpoConsolidado({ filas: [SP], desde: '2026-10-26', hasta: '2026-11-01' }, opA).includes('sin precio en Control'));
  ok('💲 en horas trabajadas no sale la marca de precio', !C.cuerpoConsolidado({ filas: [SP], desde: '2026-10-26', hasta: '2026-11-01' }, { ...opA, sinPagos: true }).includes('sin precio en Control'));
  eq('💲 una fila sin plata NI horas sigue sin salir', C.filasElegidas([{ id: 'z', code: 'X', placa: '', empresa: 'E', montos: { jornadas: 0 } }], opA).length, 0);
}

// 💲📅 03-nov-2026: el MISMO JUMBO 320 (HHKHN623HP0036592), caso real del
// 26/10 al 01/11. Jornada SIN PRECIO (vale $0) los días 30, 31 y 01; el 01
// tiene además horómetro (6,7 h, $446,67). Abajo (por máquina) salía bien:
// 17,11 h de jornada + 6,7 h de horómetro. Arriba (día por día) el 01/11
// sumaba la jornada (6,64 h) Y el horómetro: 6,64 h de más en el total.
{
  const ID = 'hhk';
  const fila = (montos, cant) => ({ id: ID, code: 'JUMBO 320', placa: 'HHKHN623HP0036592', empresa: 'FERRECONSTRUCCIONES 3-G, C.A', montos, cant, sinPrecio: true });
  const DIAS_H = [
    { jornada: '2026-10-30', filas: [fila({ jornadas: 0 }, { jornadas: 7.28 })], viajes: [] },
    { jornada: '2026-10-31', filas: [fila({ jornadas: 0 }, { jornadas: 9.83 })], viajes: [] },
    { jornada: '2026-11-01', filas: [fila({ jornadas: 0, horometros: 446.67 }, { jornadas: 6.64, horometros: 6.7 })], viajes: [] },
  ];
  const RANGO_H = [fila({ jornadas: 0, horometros: 446.67 }, { jornadas: 23.75, horometros: 6.7 })];
  const REL_H = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoAutomaticoDia: true };
  const t = C.totalesConsolidado(RANGO_H, REL_H, DIAS_H);
  eq('💲📅 abajo: 17,11 h de jornada (30 y 31) + 6,7 h de horómetro (01)',
    [t.cantPorFuente.jornadas, t.cantPorFuente.horometros], [17.11, 6.7]);
  const ds = C.diasConsolidados(DIAS_H, REL_H, RANGO_H);
  const hJ = Math.round(ds.reduce((a, d) => a + (d.cant.jornadas ?? 0), 0) * 100) / 100;
  const hH = Math.round(ds.reduce((a, d) => a + (d.cant.horometros ?? 0), 0) * 100) / 100;
  eq('💲📅⭐⭐ arriba (día por día) cuadra con abajo: 17,11 h + 6,7 h (no 23,75 h + 6,7 h)', [hJ, hH], [17.11, 6.7]);
  const d01 = ds.find((d) => d.jornada === '2026-11-01');
  eq('💲📅 el 01/11 solo cuenta el horómetro (la jornada sin precio se descarta ese día)',
    [d01.cant.jornadas ?? 0, d01.cant.horometros], [0, 6.7]);
  eq('💲📅 la plata no cambia', Math.round(ds.reduce((a, d) => a + d.total, 0) * 100) / 100, t.total);
  // Y sin relleno: TODA la jornada sin precio se descarta también en el día por día.
  const AUTO_H = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoAutomaticoDia: false };
  const dsA = C.diasConsolidados(DIAS_H, AUTO_H, RANGO_H);
  eq('💲📅 sin relleno: arriba tampoco suma la jornada (igual que abajo)',
    [Math.round(dsA.reduce((a, d) => a + (d.cant.jornadas ?? 0), 0) * 100) / 100, C.totalesConsolidado(RANGO_H, AUTO_H, DIAS_H).cantPorFuente.jornadas], [0, 0]);
}

// ═══ ☀️🌙📊 14-dic-2026: Desglose Día / Noche, Total Día+Noche y Promedio por equipo ═══
{
  // 1) pagoJornadas: horasTurnosJornadaPorMaquina cuadra exacto Día + Noche === horas
  const roundsT = [
    ronda(maq('mJ1', 'JUMBO 1', 1200), '2026-12-10', { day_hours: 10, night_hours: 0, hours_stopped: 1, overtime_hours: 0 }), // 9 h solo día
    ronda(maq('mJ1', 'JUMBO 1', 1200), '2026-12-11', { day_hours: 0, night_hours: 8, hours_stopped: 0, overtime_hours: 0 }),  // 8 h solo noche
    ronda(maq('mJ2', 'JUMBO 2', 1200), '2026-12-10', { day_hours: 12, night_hours: 12, hours_stopped: 2, overtime_hours: 0 }), // 22 h -> 11 día + 11 noche
  ];
  const totJ = J.montosJornadaPorMaquina({ rounds: roundsT, hist: new Map(), desde: '2026-12-10', hasta: '2026-12-11' });
  const turJ = J.horasTurnosJornadaPorMaquina({ rounds: roundsT, desde: '2026-12-10', hasta: '2026-12-11' });
  eq('☀️🌙 jornada: mJ1 separa 9 h Día + 8 h Noche = 17 h en 2 días',
    [turJ.get('mJ1').horasDia, turJ.get('mJ1').horasNoche, turJ.get('mJ1').diasActivos, totJ.find((x) => x.id === 'mJ1').horas],
    [9, 8, 2, 17]);
  eq('☀️🌙 jornada: mJ2 reparte paradas proporcionalmente (11 h Día + 11 h Noche = 22 h)',
    [turJ.get('mJ2').horasDia, turJ.get('mJ2').horasNoche, turJ.get('mJ2').horasDia + turJ.get('mJ2').horasNoche],
    [11, 11, totJ.find((x) => x.id === 'mJ2').horas]);

  // 2) pagoHorometro: horasTurnosHorometroPorMaquina cuadra Día + Noche === fila.horas
  const H = cargar('src/lib/pagoHorometro.ts');
  const maqsH = [{ id: 'h1', code: 'EXC-01', placa: 'PL-01', empresa: 'GOLDEN', clasificacion: 'EXCAVADORA', marca: 'CAT', modelo: '320' }];
  const preciosH = [{ id: 'p1', machinery_id: 'h1', precio_hora: 100, desde: '2026-12-01', hasta: null }];
  const lectsH = [
    { machineryId: 'h1', roundDate: '2026-12-10', shift: 'day', inicial: 100, final: 110.5, valida: true },
    { machineryId: 'h1', roundDate: '2026-12-10', shift: 'night', inicial: 110.5, final: 118.5, valida: true },
  ];
  const filasH = H.filasPagoHorometro({ maquinas: maqsH, lecturas: lectsH, precios: preciosH, desde: '2026-12-10', hasta: '2026-12-10' });
  const turH = H.horasTurnosHorometroPorMaquina({ maquinas: maqsH, lecturas: lectsH, precios: preciosH, desde: '2026-12-10', hasta: '2026-12-10' });
  eq('☀️🌙 horómetro: 10,5 h Día + 8 h Noche = 18,5 h',
    [turH.get('h1').horasDia, turH.get('h1').horasNoche, filasH[0].horas],
    [10.5, 8, 18.5]);

  // 3) Caso imagen GOLF PARK SUITES: camiones con peso, viajes Día/Noche, Total Ton y Prom. por viaje (Ton)
  const camionesGolf = [
    {
      id: 'c1', code: 'CAMION VOLTEO TORONTO', placa: 'A90BJ5R', empresa: 'GOLDEN', frente: 'GOLF PARK SUITES',
      montos: { peso: 62.8 }, cant: { peso: 31400 },
      acarreoPorFrente: { 'GOLF PARK SUITES': { peso: 62.8, pesoKg: 31400, viajesDia: 1, viajesNoche: 0, pesoDiaKg: 31400, pesoNocheKg: 0, diasActivos: 1 } },
      desgloseTurnos: { viajesDia: 1, viajesNoche: 0, pesoDiaKg: 31400, pesoNocheKg: 0, acarreoDiasActivos: 1 },
    },
    {
      id: 'c2', code: 'CAMION VOLTEO TORONTO', placa: 'A90BH2R', empresa: 'GOLDEN', frente: 'GOLF PARK SUITES',
      montos: { peso: 117.6 }, cant: { peso: 58800 },
      acarreoPorFrente: { 'GOLF PARK SUITES': { peso: 117.6, pesoKg: 58800, viajesDia: 1, viajesNoche: 1, pesoDiaKg: 29400, pesoNocheKg: 29400, diasActivos: 1 } },
      desgloseTurnos: { viajesDia: 1, viajesNoche: 1, pesoDiaKg: 29400, pesoNocheKg: 29400, acarreoDiasActivos: 1 },
    },
  ];
  const opBase = C.OPCIONES_CONSOLIDADO_POR_DEFECTO;
  const opTurnos = { ...opBase, agruparPor: 'frente', desgloseTurnos: true, promedioEquipo: true };

  // Apagado por defecto: ni deja rastro en el papel ni cambia el nombre del archivo.
  eq('☀️🌙 apagado por defecto: sufijo sigue vacío', C.sufijoArchivoConsolidado(opBase), '');
  const htmlApagado = C.cuerpoConsolidado({ filas: camionesGolf, desde: '2026-12-10', hasta: '2026-12-10' }, { ...opBase, agruparPor: 'frente' });
  ok('☀️🌙 apagado por defecto: no salen columnas Día / Noche / Promedio en el papel',
    !htmlApagado.includes('Total Día+Noche') && !htmlApagado.includes('📊 Promedio'));

  // Encendido: sufijo del archivo nombra lo activado
  ok('☀️🌙 encendido: el nombre del archivo lo anuncia',
    /con día-noche y promedio/.test(C.sufijoArchivoConsolidado(opTurnos))
    && /con día-noche/.test(C.sufijoArchivoConsolidado({ ...opBase, desgloseTurnos: true }))
    && /con promedio/.test(C.sufijoArchivoConsolidado({ ...opBase, promedioEquipo: true })));

  const mtC1 = C.metricasTurnosFila(camionesGolf[0], opTurnos, { diasPeriodo: 1 });
  const mtC2 = C.metricasTurnosFila(camionesGolf[1], opTurnos, { diasPeriodo: 1 });
  eq('☀️🌙📊 camión 1: 1 viaje Día, 0 Noche, Total 1, Peso 31,40 t y Promedio 31,40 t/viaje',
    [mtC1.viajesDia, mtC1.viajesNoche, mtC1.viajesTotal, mtC1.pesoTotalTon, mtC1.promTonPorViaje],
    [1, 0, 1, 31.4, 31.4]);
  eq('☀️🌙📊 camión 2: 1 viaje Día + 1 Noche = 2 viajes, Peso 58,80 t y Promedio 29,40 t/viaje',
    [mtC2.viajesDia, mtC2.viajesNoche, mtC2.viajesTotal, mtC2.pesoTotalTon, mtC2.promTonPorViaje],
    [1, 1, 2, 58.8, 29.4]);

  const htmlGolf = C.cuerpoConsolidado({ filas: camionesGolf, desde: '2026-12-10', hasta: '2026-12-10' }, opTurnos);
  ok('☀️🌙📊 PDF agrupado por frente incluye cabecera con viajes, camiones, Día, Noche y Ton a pagar + columnas',
    htmlGolf.includes('GOLF PARK SUITES — 3 viaje(s) · 2 camión(es) · ☀️ Día 2 · 🌙 Noche 1 · A pagar 90,20 t')
    && htmlGolf.includes('<th class="r">☀️ Día</th>')
    && htmlGolf.includes('<th class="r">🌙 Noche</th>')
    && htmlGolf.includes('<th class="r">Total Día+Noche</th>')
    && htmlGolf.includes('<th class="r">📊 Promedio</th>')
    && htmlGolf.includes('31,40 t/viaje')
    && htmlGolf.includes('30,07 t/viaje')); // 90,20 t / 3 viajes en el subtotal ponderado

  // 4) Maquinaria en 1 día con ambos turnos + toneladas de acarreo en su frente (promedio del día y t/h)
  const maqPalma = [{
    id: 'j1', code: 'JUMBO 320', placa: 'CAT00320CPAB0582', empresa: 'GOLDEN', frente: 'RESIDENCIA PALMA REAL',
    montos: { horometros: 1541.67 }, cant: { horometros: 18.5 },
    desgloseTurnos: { horoDia: 10.5, horoNoche: 8, horoDiasActivos: 1 },
  }];
  const viajesPalma = [{ frente_nombre: 'RESIDENCIA PALMA REAL', peso_neto_kg: 366340 }];
  const htmlPalma = C.cuerpoConsolidado(
    { filas: maqPalma, viajesTon: viajesPalma, desde: '2026-12-10', hasta: '2026-12-10' },
    opTurnos,
  );
  ok('☀️🌙📊 maquinaria en 1 día muestra 10,5 h Día, 8 h Noche, 18,5 h Total, promedio 9,25 h/turno y 19,80 t/h en frente',
    htmlPalma.includes('1 máquina(s) · ☀️ Día 10,5 h · 🌙 Noche 8 h · Total 18,5 h')
    && htmlPalma.includes('10,5 h')
    && htmlPalma.includes('8 h')
    && htmlPalma.includes('18,5 h')
    && htmlPalma.includes('9,25 h/turno')
    && htmlPalma.includes('19,80 t/h frente'));

  // 5) Interacción con rellenoAutomaticoDia por turno: Día con horómetro (10 h) + Noche rellenada con jornada (8 h)
  const diasMixto = [{
    jornada: '2026-12-10',
    filas: [{
      id: 'mMix', code: 'EXC-99', placa: 'PL-99', empresa: 'ALFA',
      montos: { horometros: 1000, jornadas: 1600 },
      cant: { horometros: 10, jornadas: 16 },
      desgloseTurnos: { horoDia: 10, horoNoche: 0, horoDiasActivos: 1, jornadaDia: 8, jornadaNoche: 8, jornadaDiasActivos: 1 },
      turnos: {
        horoDiaCubierto: true, horoNocheCubierto: false,
        jornadaSoloDiaHoras: 8, jornadaSoloDiaMonto: 800,
        jornadaSoloNocheHoras: 8, jornadaSoloNocheMonto: 800,
      },
    }],
  }];
  const rangoMixto = [{
    id: 'mMix', code: 'EXC-99', placa: 'PL-99', empresa: 'ALFA',
    montos: { horometros: 1000, jornadas: 1600 },
    cant: { horometros: 10, jornadas: 16 },
    desgloseTurnos: { horoDia: 10, horoNoche: 0, horoDiasActivos: 1, jornadaDia: 8, jornadaNoche: 8, jornadaDiasActivos: 1 },
  }];
  const opRelTurnos = { ...opTurnos, rellenoAutomaticoDia: true, rellenoPorTurnoSuelto: true };
  const elegMix = C.filasElegidas(rangoMixto, opRelTurnos, diasMixto);
  const mtMix = C.metricasTurnosFila(elegMix[0], opRelTurnos, { diasPeriodo: 1 });
  eq('☀️🌙🔁 con relleno por turno: 10 h Día (horómetro) + 8 h Noche (jornada rellenada) = 18 h sin duplicar el Día',
    [mtMix.horasDia, mtMix.horasNoche, mtMix.horasTotal],
    [10, 8, 18]);

  const opRelDiaCompleto = { ...opTurnos, rellenoAutomaticoDia: true };
  const elegDiaComp = C.filasElegidas(rangoMixto, opRelDiaCompleto, diasMixto);
  const mtDiaComp = C.metricasTurnosFila(elegDiaComp[0], opRelDiaCompleto, { diasPeriodo: 1 });
  eq('🔁 por defecto (día completo): si el día ya tuvo horómetro, NO mezcla jornada del otro turno (10 h + 0 h = 10 h)',
    [mtDiaComp.horasDia, mtDiaComp.horasNoche, mtDiaComp.horasTotal],
    [10, 0, 10]);
}

// ═══ ⚖️📊 14-dic-2026: Costo Operativo Toneladas, Participación Porcentual (%) y TOTAL por empresa ═══
{
  // Caso exacto del cuadro Excel RESIDENCIA PALMA REAL (10-12-2026):
  // 6 máquinas + Acarreo por ton = $8.594,68 · Toneladas salidas = 366,34 t · Costo Operativo Real/Ton = $23,46
  const filasPalmaReal = [
    { id: 'j1', code: 'Jumbo 320', placa: 'CAT00320CPAB0582', empresa: 'GOLDEN TOUCH', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 1541.67 }, cant: { horometros: 18.5 } },
    { id: 'j2', code: 'Jumbo 320', placa: 'CAT00320GDP01067', empresa: 'GOLDEN TOUCH', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 1658.33 }, cant: { horometros: 19.9 } },
    { id: 'j3', code: 'Jumbo 320', placa: 'CAT003223ETSF214', empresa: 'GOLDEN TOUCH', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 1683.33 }, cant: { horometros: 20.2 } },
    { id: 'j4', code: 'Jumbo 320', placa: 'CAT0320DJJFZ06753', empresa: 'LA CANTERA', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 1086.67 }, cant: { horometros: 16.3 } },
    { id: 'j5', code: 'Jumbo 320', placa: 'HHKHN623HP00365', empresa: 'LA CANTERA', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 1040.00 }, cant: { horometros: 15.6 } },
    { id: 'j6', code: 'Jumbo Con Martillo', placa: 'DAC331342', empresa: 'LA CANTERA', frente: 'RESIDENCIA PALMA REAL', montos: { horometros: 852.00 }, cant: { horometros: 8.52 } },
    { id: 'ac1', code: 'CAMION VOLTEO ACARREO', placa: 'A01BC2D', empresa: 'GOLDEN TOUCH', frente: 'RESIDENCIA PALMA REAL', montos: { peso: 732.68 }, cant: { peso: 366340 }, acarreoPorFrente: { 'RESIDENCIA PALMA REAL': { peso: 732.68, pesoKg: 366340 } } },
  ];
  const viajesPalmaReal = [{ frente_nombre: 'RESIDENCIA PALMA REAL', peso_neto_kg: 366340 }];
  const datosPalma = {
    filas: filasPalmaReal,
    desde: '2026-12-10',
    hasta: '2026-12-10',
    viajesTon: viajesPalmaReal,
    dias: [{ jornada: '2026-12-10', filas: filasPalmaReal, viajes: viajesPalmaReal }],
  };
  const opPalma = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, agruparPor: 'frente' };
  const resPalma = C.resumenConsolidado(datosPalma, opPalma);
  const tjOpTon = resPalma.tarjetas.find((x) => x.k === 'costo_operativo_ton');
  eq('⚖️ tarjeta Costo operativo real por tonelada da exacto $23,46 /t ($8.594,68 ÷ 366,34 t)', tjOpTon?.valor, '$23,46 /t');

  const htmlPalmaFull = C.cuerpoConsolidado(datosPalma, opPalma);
  ok('📊 ya no existe encabezado "% del total": se renombró a "Participación Porcentual (%)"',
    !htmlPalmaFull.includes('<th class="r">% del total</th>')
    && !htmlPalmaFull.includes('<th class="r">% de horas</th>')
    && htmlPalmaFull.includes('<th class="r">Participación Porcentual (%)</th>'));
  ok('⚖️ columna "Costo Operativo Toneladas" presente en Detalle con los valores exactos por equipo y total ($23,46)',
    htmlPalmaFull.includes('<th class="r">Costo Operativo Toneladas</th>')
    && ['$4,21', '$4,53', '$4,59', '$2,97', '$2,84', '$2,33', '$2,00', '$23,46'].every((v) => htmlPalmaFull.includes(v)));
  ok('📊 Participación Porcentual (%) calcula exacto cada fila del Excel y cierra en 100,00%',
    ['17,94%', '19,29%', '19,59%', '12,64%', '12,10%', '9,91%', '8,52%', '100,00%'].every((p) => htmlPalmaFull.includes(p)));

  // Cuadro «🏢 Cuánto se le paga a cada empresa» trae fila TOTAL abajo con máquinas, montos y 100,00%
  const idxEmp = htmlPalmaFull.indexOf('🏢 Cuánto se le paga a cada empresa');
  const tablaEmp = htmlPalmaFull.slice(idxEmp, htmlPalmaFull.indexOf('</table>', idxEmp) + 8);
  ok('🏢 "Cuánto se le paga a cada empresa" incluye fila TOTAL abajo con 7 máquinas, $8.594,68 y 100,00%',
    tablaEmp.includes('<th class="r">Participación Porcentual (%)</th>')
    && /<tr class="tot"><td>TOTAL<\/td><td class="r">7<\/td>[\s\S]*?\$8\.594,68<\/td><td class="r">100,00%<\/td><\/tr>/.test(tablaEmp));

  // Columnas individuales (Jornadas / Horómetros / Viajes / Peso) y cuadros de horómetro/jornada también llevan Participación Porcentual (%)
  const html4Fuentes = C.cuerpoConsolidado(
    {
      filas: [
        { id: 'm1', code: 'EXC-1', placa: 'P1', empresa: 'EMP A', montos: { jornadas: 600, horometros: 900 }, cant: { jornadas: 10, horometros: 15 } },
        { id: 'm2', code: 'EXC-2', placa: 'P2', empresa: 'EMP B', montos: { jornadas: 300 }, cant: { jornadas: 6 } },
      ],
      desde: '2026-12-10',
      hasta: '2026-12-10',
    },
    { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, columnasPorGrupo: false },
  );
  ok('📊 cuadros de Jornadas / Horómetros (resumen y detalle por fuente) incluyen Participación Porcentual (%)',
    html4Fuentes.includes('<th class="r">🕐 Jornadas</th>')
    && html4Fuentes.includes('<th class="r">⚙️ Horómetros</th>')
    && (html4Fuentes.match(/Participación Porcentual \(%\)/g) || []).length >= 3);

  // Interruptores de apagado limpio + sufijo en nombre de archivo
  const opApagados = {
    ...opPalma,
    sinCostoOperativoTon: true,
    sinParticipacionPorcentual: true,
  };
  const htmlSinNuevas = C.cuerpoConsolidado(datosPalma, opApagados);
  ok('🧹 apagar Costo Operativo Toneladas y Participación Porcentual (%) no deja rastro en el papel',
    !htmlSinNuevas.includes('Costo Operativo Toneladas')
    && !htmlSinNuevas.includes('Participación Porcentual (%)')
    && !htmlSinNuevas.includes('Costo operativo real por tonelada'));
  const sufApagados = C.sufijoArchivoConsolidado(opApagados);
  ok('📁 lo apagado va al nombre del archivo',
    sufApagados.includes('sin costo operativo por tonelada')
    && sufApagados.includes('sin participación porcentual'));
}

// ═══ 🧱🪨 SEPARACIÓN ESCOMBROS VS. TRITURADO (14-dic-2026, a pedido operativo) ═
// «en el reporte le está saliendo Castromán y ese es un frente de Miyamoto…
//  debido a que los frentes son puro acarreo de material triturado… que no se
//  ligue triturado con escombro» + «que me traiga directamente solo lo que esté
//  de categoría escombros, pero tener la opción por si quiero traerme el
//  triturado, o los dos».
{
  eq('🧱+🪨 nace por defecto en Ambos (Escombros y Triturado: tipoMaterial = ambos)',
    C.OPCIONES_CONSOLIDADO_POR_DEFECTO.tipoMaterial, 'ambos');
  eq('🧱+🪨 con el default (ambos), el sufijo del archivo sigue vacío',
    C.sufijoArchivoConsolidado(C.OPCIONES_CONSOLIDADO_POR_DEFECTO), '');
  ok('🪨 al cambiar a solo triturado o solo escombros, el nombre del archivo lo dice',
    /solo triturado/.test(C.sufijoArchivoConsolidado({ ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, tipoMaterial: 'triturado' }))
    && /solo escombros/.test(C.sufijoArchivoConsolidado({ ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, tipoMaterial: 'escombros' })));

  // Clasificador de viajes por material_nombre (y respaldo tipo_viaje_nombre / histórico null)
  eq('🪨 clasificarMaterialViaje reconoce Material triturado, agregados, Escombro e históricos',
    [
      C.clasificarMaterialViaje({ material_nombre: 'Material triturado' }),
      C.clasificarMaterialViaje({ material_nombre: 'Triturado mixto' }),
      C.clasificarMaterialViaje({ material_nombre: 'Piedra picada' }),
      C.clasificarMaterialViaje({ material_nombre: 'Arrocillo' }),
      C.clasificarMaterialViaje({ material_nombre: 'Escombro' }),
      C.clasificarMaterialViaje({ material_nombre: 'ESCOMBROS' }),
      C.clasificarMaterialViaje({ material_nombre: null }),
      C.clasificarMaterialViaje({ material_nombre: null, tipo_viaje_nombre: 'Acarreo material triturado' }),
    ],
    ['triturado', 'triturado', 'triturado', 'triturado', 'escombros', 'escombros', 'escombros', 'triturado']);

  // Caso real (14-dic-2026): Residencia Palma Real + Castro Mar (donde trabajaron Jumbo con Martillo
  // y Payloader con horas/jornada Y además camiones acarreando Material triturado).
  // REGLA CLAVE: el filtro Escombros / Triturado / Ambos afecta SOLO a los camiones (acarreo);
  // TODA la maquinaria con horas o jornada sale SIEMPRE en su frente (Castro Mar nunca desaparece).
  const filasMixtas = [
    {
      id: 'j-palma', code: 'JUMBO 320', placa: 'CAT01', empresa: 'GOLDEN TOUCH',
      categoria: 'REMOCIÓN Y EXCAVACIÓN', frente: 'RESIDENCIA PALMA REAL',
      montos: { horometros: 1500 }, cant: { horometros: 18 },
    },
    {
      id: 'j-castro', code: 'JUMBO CON MARTILLO', placa: 'CAT0320DCZBH00579', empresa: 'GOLDEN TOUCH',
      categoria: 'REMOCIÓN Y EXCAVACIÓN', frente: 'CASTRO MAR',
      montos: { horometros: 116.67 }, cant: { horometros: 1.4 },
    },
    {
      id: 'p-castro', code: 'PAYLOADER', placa: 'CAT0966HMAY103902', empresa: 'INVERSIONES AJJE',
      categoria: 'MANEJO DE CARGA', frente: 'CASTRO MAR', sinPrecio: true,
      montos: { jornadas: 0 }, cant: { jornadas: 6 },
    },
    {
      id: 'c-esc', code: 'CAMION VOLTEO TORONTO 1', placa: 'A11BC2D', empresa: 'GOLDEN TOUCH',
      categoria: 'TRANSPORTE DE ESCOMBROS', frente: 'RESIDENCIA PALMA REAL',
      materialConsolidado: 'escombros',
      montos: { peso: 500 }, cant: { peso: 250000 },
      acarreoPorFrente: { 'RESIDENCIA PALMA REAL': { peso: 500, pesoKg: 250000, viajesCant: 8 } },
    },
    {
      id: 'c-castro', code: 'CAMION VOLTEO TORONTO 2', placa: 'A06CW9J', empresa: 'GOLDEN TOUCH',
      categoria: 'TRANSPORTE DE ESCOMBROS', frente: 'CASTRO MAR',
      materialConsolidado: 'triturado',
      montos: { peso: 513.04 }, cant: { peso: 256520 },
      acarreoPorFrente: { 'CASTRO MAR': { peso: 513.04, pesoKg: 256520, viajesCant: 6 } },
    },
  ];
  const viajesMixtos = [
    { frente_nombre: 'RESIDENCIA PALMA REAL', peso_neto_kg: 250000, material_nombre: 'Escombro' },
    { frente_nombre: 'CASTRO MAR', peso_neto_kg: 256520, material_nombre: 'Material triturado' },
  ];
  const datosMixtos = {
    filas: filasMixtas,
    viajesTon: viajesMixtos,
    desde: '2026-12-13',
    hasta: '2026-12-13',
    dias: [{ jornada: '2026-12-13', filas: filasMixtas, viajes: viajesMixtos }],
  };

  // 1) Solo Escombros: TODA la maquinaria sigue en su frente (incluido CASTRO MAR:
  //    Jumbo con Martillo $116,67 + Payloader $0,00 + Jumbo Palma Real $1.500 = $1.616,67 maq) +
  //    SOLO camión de Escombros ($500, 250 t). El camión de triturado ($513,04) NO entra.
  const opDef = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, agruparPor: 'frente', tipoMaterial: 'escombros' };
  const totEsc = C.totalesConsolidado(filasMixtas, opDef);
  const ctEsc = C.costoPorTonelada(filasMixtas, opDef, viajesMixtos);
  const htmlEsc = C.cuerpoConsolidado(datosMixtos, opDef);
  eq('🧱 Solo Escombros (default): conserva TODA la maquinaria (incluida Castro Mar) y solo camiones de Escombros ($2.116,67 · 4 equipos)',
    [totEsc.total, totEsc.maquinas], [2116.67, 4]);
  eq('🧱 Solo Escombros (default): costoPorTonelada toma las 250 t de Escombro y toda la maquinaria ($1.616,67 ÷ 250 t = $6,47/t)',
    [ctEsc.costo, ctEsc.toneladas, ctEsc.viajes, ctEsc.usdPorTon], [1616.67, 250, 1, 6.47]);
  ok('🧱 Solo Escombros (default): CASTRO MAR SÍ sale con su Jumbo con Martillo y Payloader, pero SIN el camión de triturado A06CW9J',
    htmlEsc.includes('CASTRO MAR')
    && htmlEsc.includes('JUMBO CON MARTILLO')
    && htmlEsc.includes('PAYLOADER')
    && htmlEsc.includes('A11BC2D')
    && !htmlEsc.includes('A06CW9J'));

  // 2) Solo Triturado: TODA la maquinaria sigue intacta en su frente ($1.616,67 maq) +
  //    SOLO el camión de Material triturado ($513,04, 256,52 t). El camión de Escombros NO entra.
  const opTri = { ...opDef, tipoMaterial: 'triturado' };
  const totTri = C.totalesConsolidado(filasMixtas, opTri);
  const ctTri = C.costoPorTonelada(filasMixtas, opTri, viajesMixtos);
  const htmlTri = C.cuerpoConsolidado(datosMixtos, opTri);
  eq('🪨 Solo Triturado: conserva TODA la maquinaria intacta y solo camiones de Triturado ($2.129,71 · 4 equipos)',
    [totTri.total, totTri.maquinas], [2129.71, 4]);
  eq('🪨 Solo Triturado: costoPorTonelada cuenta solo las 256,52 t de Material triturado',
    [ctTri.costo, ctTri.toneladas, ctTri.viajes], [1616.67, 256.52, 1]);
  ok('🪨 Solo Triturado: sale el camión de triturado A06CW9J y NO el de escombro A11BC2D, manteniendo toda la maquinaria',
    htmlTri.includes('A06CW9J') && !htmlTri.includes('A11BC2D') && htmlTri.includes('JUMBO 320') && htmlTri.includes('JUMBO CON MARTILLO'));

  // 3) Ambos (Escombros y Triturado): toda la maquinaria ($1.616,67) + ambos camiones ($500 + $513,04 = $1.013,04) = $2.629,71 y 506,52 t
  const opAmbos = { ...opDef, tipoMaterial: 'ambos' };
  const totAmbos = C.totalesConsolidado(filasMixtas, opAmbos);
  const ctAmbos = C.costoPorTonelada(filasMixtas, opAmbos, viajesMixtos);
  const htmlAmbos = C.cuerpoConsolidado(datosMixtos, opAmbos);
  eq('🧱+🪨 Ambos: suma ambos acarreos de camiones sin duplicar la maquinaria ($2.629,71 · 5 equipos · 506,52 t)',
    [totAmbos.total, totAmbos.maquinas, ctAmbos.toneladas],
    [2629.71, 5, 506.52]);
  ok('🧱+🪨 Ambos: el PDF incluye ambos camiones (A11BC2D y A06CW9J) y toda la maquinaria',
    htmlAmbos.includes('A11BC2D') && htmlAmbos.includes('A06CW9J') && htmlAmbos.includes('CASTRO MAR'));

  // 4) Candados de base y pantalla: pagoViajesDb y pagoPesoDb piden material_nombre y ReporteConsolidadoCard NO filtra filas de maquinaria
  const pvDb = leer('src/lib/pagoViajesDb.ts');
  const ppDb = leer('src/lib/pagoPesoDb.ts');
  const cardSrc = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('🗄️ pagoViajesDb y pagoPesoDb piden material_nombre en camion_viajes',
    /material_nombre/.test(pvDb) && /material_nombre/.test(ppDb));
  ok('🖥️ ReporteConsolidadoCard filtra solo los viajes de camiones y NO elimina filas de maquinaria',
    cardSrc.includes('MATERIALES_CONSOLIDADO_ORDEN.map')
    && cardSrc.includes('cambiarTipoMaterial')
    && cardSrc.includes('pasaFiltroMaterialViaje')
    && !cardSrc.includes('.filter((f) => pasaFiltroMaterialFila'));
}

// ═══ 🧰 CUENTAS POR COBRAR DE SERVICIOS EN EL CONSOLIDADO (14-dic-2026) ══════
{
  const filasCxcTest = [
    { id: 'm-fer', code: 'PAYLOADER XCMG', placa: 'XCMG-50', empresa: 'FERRECONSTRUCCIONES 3-G, C.A', montos: { horometros: 1500 }, cant: { horometros: 18 } },
    { id: 'm-ajje', code: 'JUMBO 320', placa: 'CAT-320', empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A.', montos: { horometros: 1000 }, cant: { horometros: 12 } },
  ];
  const cxcMock = [
    {
      cuentaId: 'cxc-1',
      empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
      codigo: 'VTA-0003',
      documento: 'NE-0003',
      fecha: '2026-12-09',
      cliente: 'FERRECONSTRUCCIONES',
      maquinas: 'PAYLOADER XCMG · PLACA XCMG-50',
      concepto: 'REPARACIÓN DE CAUCHO',
      montoOriginal: 74,
      abonado: 0,
      saldo: 74,
    },
    {
      cuentaId: 'cxc-2',
      empresa: 'FERRECONSTRUCCIONES 3-G, C.A',
      codigo: 'VTA-0005',
      documento: 'NE-0005',
      fecha: '2026-12-11',
      cliente: 'FERRECONSTRUCCIONES',
      maquinas: 'PAYLOADER CAT · PLACA CAT-966',
      concepto: 'PAILAS ACEITE HIDRÁULICO',
      montoOriginal: 240,
      abonado: 0,
      saldo: 240,
    },
  ];

  // 1) Sin tildar ninguna CxC: cero impacto y sufijo vacío
  const ajVacio = C.calcularAjusteCxcConsolidado(filasCxcTest, C.OPCIONES_CONSOLIDADO_POR_DEFECTO, []);
  eq('🧰 sin CxC tildadas: totalCxc = 0 y totalFinal = operación ($2.500)',
    [ajVacio.totalOperacion, ajVacio.totalCxc, ajVacio.totalFinal], [2500, 0, 2500]);

  // 2) Modo por defecto «➕ Sumar al consolidado»: $2.500 + $314 = $2.814
  const opSumar = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, modoCxc: 'sumar', cxcAplicadasCount: 2 };
  const ajSuma = C.calcularAjusteCxcConsolidado(filasCxcTest, opSumar, cxcMock);
  eq('🧰➕ modo sumar: $2.500 operación + $314 CxC = $2.814',
    [ajSuma.modo, ajSuma.totalOperacion, ajSuma.totalCxc, ajSuma.deltaTotal, ajSuma.totalFinal],
    ['sumar', 2500, 314, 314, 2814]);
  const htmlSuma = C.cuerpoConsolidado(
    { filas: filasCxcTest, desde: '2026-12-08', hasta: '2026-12-14', cxcSeleccionadas: cxcMock },
    opSumar,
  );
  ok('🧰➕ PDF en modo sumar incluye tarjetas, código + PLACA de máquina, empresa en $0,00 y total $2.814,00',
    htmlSuma.includes('➕ CUENTAS POR COBRAR (SERVICIOS)')
    && htmlSuma.includes('💰 TOTAL CONSOLIDADO + CXC')
    && htmlSuma.includes('PAYLOADER XCMG · PLACA XCMG-50')
    && htmlSuma.includes('NE-0003')
    && htmlSuma.includes('+$314,00')
    && htmlSuma.includes('$2.814,00')
    && htmlSuma.includes('$1.814,00')); // Ferreconstrucciones: $1.500 + $314 = $1.814
  ok('🧰➕ nombre de archivo indica "con CxC sumadas"',
    C.sufijoArchivoConsolidado(opSumar).includes('con CxC sumadas'));

  // 3) Modo «➖ Descontar del pago» (contratista): $1.500 − $314 = $1.186 al filtrar Ferreconstrucciones
  const opDescontarFerre = {
    ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
    soloEmpresas: ['FERRECONSTRUCCIONES 3-G, C.A'],
    modoCxc: 'descontar',
    cxcAplicadasCount: 2,
  };
  const ajDesc = C.calcularAjusteCxcConsolidado(filasCxcTest, opDescontarFerre, cxcMock);
  eq('🧰➖ modo descontar filtrado por Ferreconstrucciones: $1.500 − $314 = $1.186 neto a pagar',
    [ajDesc.modo, ajDesc.totalOperacion, ajDesc.totalCxc, ajDesc.deltaTotal, ajDesc.totalFinal],
    ['descontar', 1500, 314, -314, 1186]);
  const htmlDesc = C.cuerpoConsolidado(
    { filas: filasCxcTest, desde: '2026-12-08', hasta: '2026-12-14', cxcSeleccionadas: cxcMock },
    opDescontarFerre,
  );
  ok('🧰➖ PDF en modo descontar muestra descuento −$314,00 y Total Neto a Pagar $1.186,00',
    htmlDesc.includes('➖ CUENTAS POR COBRAR (DESCUENTO)')
    && htmlDesc.includes('💰 TOTAL NETO A PAGAR')
    && htmlDesc.includes('−$314,00')
    && htmlDesc.includes('$1.186,00'));
  ok('🧰➖ nombre de archivo indica "con CxC descontadas"',
    C.sufijoArchivoConsolidado(opDescontarFerre).includes('con CxC descontadas'));

  // 4) Si filtro solo AJJE (que no tiene CxC), las CxC tildadas de Ferreconstrucciones NO se filtran al PDF de AJJE
  const opSoloAjje = {
    ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
    soloEmpresas: ['INVERSIONES AJJE MAQUINARIAS, C.A.'],
    modoCxc: 'descontar',
  };
  const ajAjje = C.calcularAjusteCxcConsolidado(filasCxcTest, opSoloAjje, cxcMock);
  eq('🧰 aislamiento por empresa: filtrar AJJE deja CxC en $0 y conserva sus $1.000 intactos',
    [ajAjje.activas.length, ajAjje.totalCxc, ajAjje.totalFinal], [0, 0, 1000]);

  // 5) Candados de UI: pestaña oculta en ComprasScreen y bloque completo en ReporteConsolidadoCard
  const comprasSrc = leer('src/screens/ComprasScreen.tsx');
  const cardCxcSrc = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('🧹 ComprasScreen oculta la pestaña duplicada Cobros de servicio sin borrar código',
    comprasSrc.includes('const MOSTRAR_COBROS_SERVICIO = false;')
    && comprasSrc.includes('veCuentas && MOSTRAR_COBROS_SERVICIO'));
  ok('🖥️ ReporteConsolidadoCard muestra CxC por empresa, empresas en $0,00, Sumar/Descontar y botón Marcar cobrada con confirmación',
    cardCxcSrc.includes('🧰 CUENTAS POR COBRAR (SERVICIOS / MANTENIMIENTO)')
    && cardCxcSrc.includes('➕ Sumar al consolidado')
    && cardCxcSrc.includes('➖ Descontar del pago')
    && cardCxcSrc.includes('EMPRESAS EN $0,00 (SIN CUENTAS POR COBRAR PENDIENTES):')
    && cardCxcSrc.includes('💵 Marcar cobrada'));
}

// ═══ ⏱️ QUITAR LOGOS DE HORÓMETRO Y JORNADA (⚙️ / 🕐) Y MOSTRAR SOLO SUMATORIA DE HORAS (14-dic-2026) ═══
{
  // Réplica exacta de la captura real:
  // · GOLDEN TOUCH: JUMBO CON MARTILLO ($116,67 · horómetro 1,4 h) + camión acarreo ($513,04 · peso 256.520 kg)
  // · INVERSIONES AJJE: PAYLOADER sin precio ($0 · jornada 6 h + horómetro 5,4 h → 11,4 h sumadas)
  // Total maquinaria del día y general: 6 h jornada + 6,8 h horómetro = 12,8 h.
  const filasHoras = [
    {
      id: 'gt-jumbo',
      code: 'JUMBO CON MARTILLO',
      placa: 'CAT0320DCZBH00579',
      empresa: 'GOLDEN TOUCH 1127 CA',
      montos: { horometros: 116.67 },
      cant: { horometros: 1.4 },
    },
    {
      id: 'gt-cam',
      code: 'CAMION VOLTEO TORONTO',
      placa: 'A06CW9J',
      empresa: 'GOLDEN TOUCH 1127 CA',
      montos: { peso: 513.04 },
      cant: { peso: 256520 },
    },
    {
      id: 'ajje-pay',
      code: 'PAYLOADER',
      placa: 'CAT0966HMAY103902',
      empresa: 'INVERSIONES AJJE MAQUINARIAS, C.A.',
      montos: { jornadas: 0, horometros: 0 },
      cant: { jornadas: 6, horometros: 5.4 },
      sinPrecio: true,
    },
  ];
  const diasHoras = [
    {
      jornada: '2026-12-13',
      filas: filasHoras,
      viajes: [{ frente_nombre: 'PLAYA ESCONDIDA', peso_neto_kg: 256520 }],
    },
  ];
  const datosHoras = {
    filas: filasHoras,
    filasAnterior: filasHoras,
    desde: '2026-12-13',
    hasta: '2026-12-13',
    viajesTon: [{ frente_nombre: 'PLAYA ESCONDIDA', peso_neto_kg: 256520 }],
    dias: diasHoras,
  };

  // 1) Apagado por defecto: conserva 🕐 y ⚙️ separados y sufijo vacío
  eq('⏱️ unificarHorasSinIconos nace apagado y no altera el sufijo por defecto',
    [C.OPCIONES_CONSOLIDADO_POR_DEFECTO.unificarHorasSinIconos, C.sufijoArchivoConsolidado(C.OPCIONES_CONSOLIDADO_POR_DEFECTO)],
    [false, '']);
  const htmlConIconos = C.cuerpoConsolidado(datosHoras, C.OPCIONES_CONSOLIDADO_POR_DEFECTO);
  ok('⏱️ apagado conserva el desglose con íconos (🕐 6 h · ⚙️ 6,8 h y ⚙️ 1,4 h)',
    htmlConIconos.includes('🕐 6 h · ⚙️ 6,8 h') && htmlConIconos.includes('⚙️ 1,4 h'));

  // 2) Encendido: elimina todos los ⚙️ y 🕐 del PDF y muestra solo la sumatoria (12,8 h, 11,4 h, 1,4 h)
  const opSinIconos = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, unificarHorasSinIconos: true };
  const htmlSinIconos = C.cuerpoConsolidado(datosHoras, opSinIconos);
  ok('⏱️⭐ encendido: NO queda ni un solo logo ⚙️ ni 🕐 en todo el PDF',
    !htmlSinIconos.includes('⚙️') && !htmlSinIconos.includes('🕐'));
  ok('⏱️⭐ encendido: suma jornada + horómetro en un solo valor de horas (12,8 h total, 11,4 h AJJE, 1,4 h Jumbo) y conserva acarreo (256,52 t)',
    htmlSinIconos.includes('<div class="q">12,8 h</div>')
    && htmlSinIconos.includes('<div class="q">11,4 h</div>')
    && htmlSinIconos.includes('<div class="q">1,4 h</div>')
    && htmlSinIconos.includes('256,52 t'));
  const resSinIconos = C.resumenConsolidado(datosHoras, opSinIconos);
  const tjMaq = resSinIconos.tarjetas.find((x) => x.k === 'grupo_maquinaria');
  ok('⏱️⭐ tarjeta de Maquinaria en Resumen Ejecutivo muestra solo la sumatoria 12,8 h sin ⚙️ ni 🕐',
    !!tjMaq && (tjMaq.nota ?? '').includes('12,8 h') && !/[⚙️🕐]/.test(tjMaq.nota ?? ''));

  // 3) Encendido incluso con columnasPorGrupo=false, seleccionAutomatica=false (solapes) o sinPagos=true: cero ⚙️ / 🕐
  const filasConDescarteYSolape = [
    ...filasHoras,
    {
      id: 'sol-1',
      code: 'EXCAVADORA 320',
      placa: 'EX-320',
      empresa: 'GOLDEN TOUCH 1127 CA',
      montos: { jornadas: 500, horometros: 600 },
      cant: { jornadas: 6, horometros: 7.5 },
    },
  ];
  const htmlAutoSinIconos = C.cuerpoConsolidado(
    { ...datosHoras, filas: filasConDescarteYSolape },
    opSinIconos,
  );
  ok('⏱️ con cuadro Mandó el horómetro activo tampoco quedan íconos ⚙️ ni 🕐',
    !htmlAutoSinIconos.includes('⚙️') && !htmlAutoSinIconos.includes('🕐'));

  const htmlPorFuenteSinIconos = C.cuerpoConsolidado(
    { ...datosHoras, filas: filasConDescarteYSolape },
    { ...opSinIconos, columnasPorGrupo: false, seleccionAutomatica: false },
  );
  ok('⏱️ con columnasPorGrupo=false y seleccionAutomatica=false unifica horas (26,3 h) y no deja ⚙️ ni 🕐',
    !htmlPorFuenteSinIconos.includes('⚙️')
    && !htmlPorFuenteSinIconos.includes('🕐')
    && htmlPorFuenteSinIconos.includes('26,3 h'));

  const htmlSoloHorasSinIconos = C.cuerpoConsolidado(datosHoras, { ...opSinIconos, sinPagos: true });
  ok('⏱️ en modo solo horas (sinPagos) tampoco quedan ⚙️ ni 🕐 y muestra 12,8 h y 11,4 h',
    !htmlSoloHorasSinIconos.includes('⚙️')
    && !htmlSoloHorasSinIconos.includes('🕐')
    && htmlSoloHorasSinIconos.includes('<span class="q-bold">12,8 h</span>')
    && htmlSoloHorasSinIconos.includes('<span class="q-bold">11,4 h</span>'));

  // 4) Sufijo del archivo y candado de UI
  ok('⏱️ el nombre del archivo indica "horas sumadas sin iconos"',
    C.sufijoArchivoConsolidado(opSinIconos).includes('horas sumadas sin iconos'));
  const cardHorasSrc = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('🖥️ ReporteConsolidadoCard expone el interruptor unificarHorasSinIconos',
    cardHorasSrc.includes('unificarHorasSinIconos')
    && cardHorasSrc.includes('Quitar logos de horómetro y jornada'));
}

// ═══ 🎟️↕️ PARIDAD CON INFORME OPERATIVO: FORMATO DE TICKET Y SENTIDO (14-dic-2026) ═══
{
  const maqFija = {
    id: 'maq-jumbo-1',
    code: 'JUMBO 320',
    placa: 'CAT0320',
    empresa: 'GOLDEN TOUCH 1127 CA',
    frente: 'PARCELA 10',
    montos: { horometros: 12000 },
    cant: { horometros: 100 },
  };
  const viajesMixtos = [
    { frente_nombre: 'PARCELA 10', peso_neto_kg: 30000, material_nombre: 'ESCOMBRO', formato_nombre: 'Formato Principal', sentido: 'salida' },
    { frente_nombre: 'PARCELA 10', peso_neto_kg: 25000, material_nombre: 'MATERIAL TRITURADO', formato_nombre: 'Formato Principal', sentido: 'entrada' },
    { frente_nombre: 'PARCELA 10', peso_neto_kg: 40000, material_nombre: 'ESCOMBRO', formato_nombre: 'Miyamoto', sentido: 'salida' },
  ];

  // 1) Helpers de clasificación y filtro compuesto de acarreo
  eq('🎟️ formatoTicketDeViajeConsolidado cae en Formato Principal si no viene formato',
    [C.formatoTicketDeViajeConsolidado({}), C.formatoTicketDeViajeConsolidado({ formato_nombre: 'Miyamoto' })],
    ['Formato Principal', 'Miyamoto']);
  eq('↕️ sentidoDeViajeConsolidado normaliza entrada / salida / Sin sentido',
    [C.sentidoDeViajeConsolidado({ sentido: 'ENTRADA' }), C.sentidoDeViajeConsolidado({ sentido: 'salida' }), C.sentidoDeViajeConsolidado({})],
    ['Entrada', 'Salida', 'Sin sentido']);
  eq('🎟️↕️ pasaFiltroAcarreoViaje combina material + formato + sentido',
    [
      C.pasaFiltroAcarreoViaje(viajesMixtos[0], { tipoMaterial: 'ambos', soloFormatosTicket: ['Formato Principal'] }),
      C.pasaFiltroAcarreoViaje(viajesMixtos[1], { tipoMaterial: 'ambos', soloFormatosTicket: ['Formato Principal'] }),
      C.pasaFiltroAcarreoViaje(viajesMixtos[2], { tipoMaterial: 'ambos', soloFormatosTicket: ['Formato Principal'] }),
      C.pasaFiltroAcarreoViaje(viajesMixtos[1], { tipoMaterial: 'escombros', soloFormatosTicket: ['Formato Principal'] }),
      C.pasaFiltroAcarreoViaje(viajesMixtos[0], { tipoMaterial: 'ambos', soloFormatosTicket: ['Formato Principal'], soloSentidosViaje: ['Salida'] }),
      C.pasaFiltroAcarreoViaje(viajesMixtos[1], { tipoMaterial: 'ambos', soloFormatosTicket: ['Formato Principal'], soloSentidosViaje: ['Salida'] }),
    ],
    [true, true, false, false, true, false]);

  // 2) Paridad con Informe Operativo (Material = Ambos + Formato = Formato Principal → 55 t exactas, conservando 100% maquinaria $12.000)
  const opFmtAmbos = {
    ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
    tipoMaterial: 'ambos',
    soloFormatosTicket: ['Formato Principal'],
  };
  const ctFmtAmbos = C.costoPorTonelada([maqFija], opFmtAmbos, viajesMixtos);
  eq('🎟️⭐ Formato Principal + Ambos da exactamente las toneladas de ese formato (30 t + 25 t = 55 t, 2 viajes) SIN quitar la maquinaria ($12.000)',
    [ctFmtAmbos.toneladas, ctFmtAmbos.viajes, ctFmtAmbos.costo, ctFmtAmbos.usdPorTon],
    [55, 2, 12000, 218.18]);

  // 3) Si además se filtra Sentido = Salida → 30 t (1 viaje), maquinaria intacta ($12.000 → $400/t)
  const opFmtSalida = {
    ...opFmtAmbos,
    soloSentidosViaje: ['Salida'],
  };
  const ctFmtSalida = C.costoPorTonelada([maqFija], opFmtSalida, viajesMixtos);
  eq('↕️⭐ Formato Principal + Salida recorta solo viajes a 30 t (1 viaje) y mantiene maquinaria intacta ($12.000 → $400/t)',
    [ctFmtSalida.toneladas, ctFmtSalida.viajes, ctFmtSalida.costo, ctFmtSalida.usdPorTon],
    [30, 1, 12000, 400]);

  // 4) Tabla diaria (diasConsolidados) también filtra sus viajes por formato/sentido sin perder maquinaria del día
  const diasMixtos = [
    { jornada: '2026-12-01', filas: [maqFija], viajes: viajesMixtos },
  ];
  const dsFmt = C.diasConsolidados(diasMixtos, opFmtAmbos, [maqFija]);
  eq('📅 diasConsolidados respeta soloFormatosTicket en Toneladas del día y $/t del día',
    [dsFmt.length, dsFmt[0].toneladas, dsFmt[0].viajes, dsFmt[0].usdPorTon],
    [1, 55, 2, 218.18]);

  // 5) Sufijo de archivo y candados de lectura de listero_id + resolverFormatoDeViaje
  ok('📄 sufijoArchivoConsolidado refleja formato y sentido activos',
    C.sufijoArchivoConsolidado(opFmtSalida).includes('formato Formato Principal')
    && C.sufijoArchivoConsolidado(opFmtSalida).includes('sentido salida'));

  const cardFmtSrc = leer('src/components/ReporteConsolidadoCard.tsx');
  const dbViajesSrc = leer('src/lib/pagoViajesDb.ts');
  const dbPesoSrc = leer('src/lib/pagoPesoDb.ts');
  ok('🖥️ ReporteConsolidadoCard resuelve formato con leerConfigTique + resolverFormatoDeViaje igual que InformeOperativoCard',
    cardFmtSrc.includes('leerConfigTique')
    && cardFmtSrc.includes('resolverFormatoDeViaje')
    && cardFmtSrc.includes('FORMATO DE TICKET')
    && cardFmtSrc.includes('SENTIDO DEL VIAJE'));
  ok('🗄️ pagoViajesDb y pagoPesoDb incluyen listero_id para paridad 100% en formatos asignados por listero',
    dbViajesSrc.includes('listero_id') && dbPesoSrc.includes('listero_id'));
}

// ═══ ⛏️🏢📋 CUADRO SUPERIOR RESUMEN POR FRENTE, SOLO RESUMEN EJECUTIVO Y MÉTRICAS COMPLETAS POR EMPRESA (15-dic-2026) ═══
{
  // 1) Nacen apagados por defecto para no alterar reportes anteriores ni el sufijo limpio
  eq('⛏️📋 cuadroResumenFrentes y soloResumenEjecutivo nacen apagados por defecto',
    [
      C.OPCIONES_CONSOLIDADO_POR_DEFECTO.cuadroResumenFrentes,
      C.OPCIONES_CONSOLIDADO_POR_DEFECTO.soloResumenEjecutivo,
      C.sufijoArchivoConsolidado(C.OPCIONES_CONSOLIDADO_POR_DEFECTO),
    ],
    [false, false, '']);

  // Escenario multi-empresa y multi-frente:
  // · GOLDEN TOUCH: Jumbo 320 en PARCELA 10 (horómetro 20 h, $2.000) + jornada máquina 2 en PARCELA 10 (10 h, $800)
  //   + Camión Volteo repartido en 2 frentes (PARCELA 10: 300 t = $600; PLAYA ESCONDIDA: 100 t triturado = $200)
  // · CONSTRUCCIONES LICCIONE: Excavadora en CASTRO MAR (horómetro 15 h, $1.500, 0 toneladas)
  const filasEjec = [
    {
      id: 'gt-j1', code: 'JUMBO 320', placa: 'CAT-01', empresa: 'GOLDEN TOUCH 1127 CA',
      frente: 'PARCELA 10', montos: { horometros: 2000 }, cant: { horometros: 20 },
    },
    {
      id: 'gt-p1', code: 'PAYLOADER 966', placa: 'CAT-02', empresa: 'GOLDEN TOUCH 1127 CA',
      frente: 'PARCELA 10', montos: { jornadas: 800 }, cant: { jornadas: 10 },
    },
    {
      id: 'gt-cam1', code: 'CAMION VOLTEO TORONTO', placa: 'A12BC3D', empresa: 'GOLDEN TOUCH 1127 CA',
      frente: 'PARCELA 10',
      montos: { peso: 800 },
      cant: { peso: 400000 },
      acarreoPorFrente: {
        'PARCELA 10': { peso: 600, pesoKg: 300000, viajesCant: 10 },
        'PLAYA ESCONDIDA': { peso: 200, pesoKg: 100000, viajesCant: 4 },
      },
    },
    {
      id: 'lic-ex1', code: 'EXCAVADORA 330', placa: 'LIC-99', empresa: 'CONSTRUCCIONES LICCIONE, C.A',
      frente: 'CASTRO MAR', montos: { horometros: 1500 }, cant: { horometros: 15 },
    },
  ];
  const viajesEjec = [
    { frente_nombre: 'PARCELA 10', peso_neto_kg: 200000, material_nombre: 'ESCOMBRO', formato_nombre: 'Formato Principal' },
    { frente_nombre: 'PARCELA 10', peso_neto_kg: 100000, material_nombre: 'ESCOMBRO', formato_nombre: 'Miyamoto' },
    { frente_nombre: 'PLAYA ESCONDIDA', peso_neto_kg: 100000, material_nombre: 'MATERIAL TRITURADO', formato_nombre: 'Formato Principal' },
  ];
  const datosEjec = {
    filas: filasEjec,
    viajesTon: viajesEjec,
    desde: '2026-12-01',
    hasta: '2026-12-13',
    dias: [{ jornada: '2026-12-01', filas: filasEjec, viajes: viajesEjec }],
  };

  // 2) Apagado por defecto: NO renderiza «⛏️ Resumen por frente de trabajo»
  const htmlDefault = C.cuerpoConsolidado(datosEjec, { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, tipoMaterial: 'ambos' });
  ok('⛏️ apagado por defecto: no aparece el cuadro superior de Resumen por frente',
    !htmlDefault.includes('⛏️ Resumen por frente de trabajo'));

  // 3) Cuadro «🏢 Cuánto se le paga a cada empresa» completado con Horas totales, Toneladas y Costo / Ton ($/t)
  const idxEmp = htmlDefault.indexOf('🏢 Cuánto se le paga a cada empresa');
  const tablaEmp = htmlDefault.slice(idxEmp, htmlDefault.indexOf('</table>', idxEmp) + 8);
  ok('🏢 "Cuánto se le paga a cada empresa" incluye Horas totales, Toneladas y Costo / Ton ($/t)',
    tablaEmp.includes('<th class="r">Horas totales</th>')
    && tablaEmp.includes('<th class="r">Toneladas</th>')
    && tablaEmp.includes('<th class="r">Costo / Ton ($/t)</th>'));
  // GOLDEN TOUCH: 30 h (10 h jornada + 20 h horómetro), 400,00 t, Total $3.600,00 → $9,00 /t
  // LICCIONE: 15 h, 0 t ("—"), Total $1.500,00 → Costo/Ton "—"
  // TOTAL: 4 máquinas, 45 h, 400,00 t, Total $5.100,00 → $12,75 /t ($5.100 ÷ 400 t), 100,00%
  ok('🏢 GOLDEN TOUCH muestra 30 h, 400,00 t y $9,00 /t; LICCIONE sin toneladas muestra "—"; fila TOTAL muestra 45 h, 400,00 t y $12,75 /t',
    tablaEmp.includes('30 h')
    && tablaEmp.includes('400,00 t')
    && tablaEmp.includes('$9,00 /t')
    && tablaEmp.includes('15 h')
    && tablaEmp.includes('45 h')
    && tablaEmp.includes('$12,75 /t')
    && tablaEmp.includes('$5.100,00')
    && tablaEmp.includes('100,00%'));
  {
    const nThEmp = (tablaEmp.match(/<th[ >]/g) || []).length;
    const trsEmp = tablaEmp.split('<tr').slice(1).filter((x) => !/<th/.test(x));
    ok('🏢 th === td en todas las filas (incluyendo fila TOTAL) de Cuánto se le paga a cada empresa',
      nThEmp > 0 && trsEmp.every((r) => (r.match(/<td[ >]/g) || []).length === nThEmp));
  }

  // 4) Encendido «⛏️ Resumen por frente»: sale ARRIBA DEL TODO (antes de Cuánto se le paga a cada empresa) con sus 7 columnas exactas
  const opConFrente = {
    ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO,
    tipoMaterial: 'ambos',
    cuadroResumenFrentes: true,
  };
  const rfAmbos = C.resumenPorFrenteConsolidado(datosEjec, opConFrente);
  eq('⛏️ resumenPorFrenteConsolidado calcula exacto cada frente (PARCELA 10, CASTRO MAR, PLAYA ESCONDIDA) y totales',
    [
      rfAmbos.filas.map((x) => [x.frente, x.maquinas, x.horas, x.toneladas, x.monto, x.costoPorTon, x.participacionPct]),
      rfAmbos.totalMaquinasSuma,
      rfAmbos.totalMaquinasUnicas,
      rfAmbos.totalHoras,
      rfAmbos.totalToneladas,
      rfAmbos.totalMonto,
      rfAmbos.costoPorTonTotal,
    ],
    [
      [
        ['PARCELA 10', 3, 30, 300, 3400, 11.33, '66,67%'],
        ['CASTRO MAR', 1, 15, 0, 1500, null, '29,41%'],
        ['PLAYA ESCONDIDA', 1, 0, 100, 200, 2, '3,92%'],
      ],
      5, // 3 + 1 + 1 (el camión acarreó en 2 frentes)
      4, // 4 equipos únicos
      45,
      400,
      5100,
      12.75,
    ]);

  const htmlConFrente = C.cuerpoConsolidado(datosEjec, opConFrente);
  const idxFr = htmlConFrente.indexOf('⛏️ Resumen por frente de trabajo');
  const idxEmp2 = htmlConFrente.indexOf('🏢 Cuánto se le paga a cada empresa');
  ok('⛏️⭐ el cuadro Resumen por frente sale ARRIBA DEL TODO (antes de Cuánto se le paga a cada empresa)',
    idxFr > 0 && idxEmp2 > idxFr);
  const tablaFr = htmlConFrente.slice(idxFr, htmlConFrente.indexOf('</table>', idxFr) + 8);
  ok('⛏️⭐ contiene las 7 columnas exactas y fila TOTAL con 100,00% y "—" cuando toneladas = 0',
    tablaFr.includes('<th>Frente</th>')
    && tablaFr.includes('<th class="r">Máquinas</th>')
    && tablaFr.includes('<th class="r">Horas</th>')
    && tablaFr.includes('<th class="r">Toneladas</th>')
    && tablaFr.includes('<th class="r">Monto / Costo Operativo ($)</th>')
    && tablaFr.includes('<th class="r">Costo / Ton ($/t)</th>')
    && tablaFr.includes('<th class="r">Participación Porcentual (%)</th>')
    && tablaFr.includes('$11,33 /t')
    && tablaFr.includes('$12,75 /t')
    && tablaFr.includes('66,67%')
    && tablaFr.includes('29,41%')
    && tablaFr.includes('3,92%')
    && tablaFr.includes('<tr class="tot"><td>TOTAL</td>')
    && tablaFr.includes('100,00%'));
  {
    const nThFr = (tablaFr.match(/<th[ >]/g) || []).length;
    const trsFr = tablaFr.split('<tr').slice(1).filter((x) => !/<th/.test(x));
    eq('⛏️ th === td (7 columnas) en cada fila y en la fila TOTAL del Resumen por frente',
      [nThFr, trsFr.every((r) => (r.match(/<td[ >]/g) || []).length === 7)],
      [7, true]);
  }

  // 5) Filtros de material (Solo Escombros) y Formato de Ticket (Formato Principal) se respetan en Toneladas del Resumen por Frente
  const rfEscFmt = C.resumenPorFrenteConsolidado(datosEjec, {
    ...opConFrente,
    tipoMaterial: 'escombros',
    soloFormatosTicket: ['Formato Principal'],
  });
  const p10EscFmt = rfEscFmt.filas.find((x) => x.frente === 'PARCELA 10');
  eq('⛏️🎟️ Resumen por frente respeta material Escombros + Formato Principal (200 t en PARCELA 10)',
    p10EscFmt?.toneladas, 200);

  // 6) Respeto a unificarHorasSinIconos (quitar logos ⚙️ / 🕐) y a sinEmpresas (🏢 Nombres de empresa apagado)
  const htmlSinIconosNiEmp = C.cuerpoConsolidado(datosEjec, {
    ...opConFrente,
    unificarHorasSinIconos: true,
    sinEmpresas: true,
  });
  ok('⏱️🏢 con unificarHorasSinIconos + sinEmpresas: cero íconos ⚙️/🕐, cero nombres de empresa, y el Resumen por frente sigue intacto',
    htmlSinIconosNiEmp.includes('⛏️ Resumen por frente de trabajo')
    && !htmlSinIconosNiEmp.includes('⚙️')
    && !htmlSinIconosNiEmp.includes('🕐')
    && !htmlSinIconosNiEmp.includes('GOLDEN TOUCH')
    && !htmlSinIconosNiEmp.includes('LICCIONE')
    && !htmlSinIconosNiEmp.includes('🏢 Cuánto se le paga a cada empresa'));

  // 7) Toggle «📋 Solo resumen ejecutivo»: imprime Resumen Ejecutivo + cuadros superiores activos y oculta tabla diaria y Detalle inferior
  const opSoloEjec = {
    ...opConFrente,
    soloResumenEjecutivo: true,
  };
  const htmlSoloEjec = C.cuerpoConsolidado(datosEjec, opSoloEjec);
  ok('📋⭐ Solo resumen ejecutivo conserva Resumen Ejecutivo, Resumen por frente y Empresas, pero omite tabla diaria y Detalle máquina por máquina',
    htmlSoloEjec.includes('📊 Resumen ejecutivo')
    && htmlSoloEjec.includes('⛏️ Resumen por frente de trabajo')
    && htmlSoloEjec.includes('🏢 Cuánto se le paga a cada empresa')
    && !htmlSoloEjec.includes('📅 Operación día por día')
    && !htmlSoloEjec.includes('📑 Detalle'));
  ok('📁 sufijoArchivoConsolidado nombra "con resumen por frente" y "solo resumen ejecutivo"',
    C.sufijoArchivoConsolidado(opSoloEjec).includes('con resumen por frente')
    && C.sufijoArchivoConsolidado(opSoloEjec).includes('solo resumen ejecutivo'));

  // 8) Candados de UI en ReporteConsolidadoCard.tsx
  const cardEjecSrc = leer('src/components/ReporteConsolidadoCard.tsx');
  ok('🖥️ ReporteConsolidadoCard expone los interruptores de Resumen por frente y Solo resumen ejecutivo',
    cardEjecSrc.includes('cuadroResumenFrentes')
    && cardEjecSrc.includes('soloResumenEjecutivo')
    && cardEjecSrc.includes('⛏️ Resumen por frente')
    && cardEjecSrc.includes('📋 Solo resumen ejecutivo'));
}

if (fail) {
  console.error(failures.join('\n'));
  console.error(`\n✗ reporte consolidado: ${fail} fallo(s), ${pass} ok`);
  process.exit(1);
}
console.log(`✓ reporte consolidado: ${pass} pruebas ok`);
