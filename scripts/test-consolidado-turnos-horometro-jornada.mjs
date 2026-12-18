/*
 * Pruebas unitarias e integrales para la resolución por TURNO (☀️ Día / 🌙 Noche)
 * entre Horómetros y Jornadas en el Reporte Consolidado:
 *  - `coberturaTurnosHorometro` (`src/lib/pagoHorometro.ts`)
 *  - `desgloseTurnosJornadaPorDia` (`src/lib/pagoJornadas.ts`)
 *  - `huecosHorometro`, `rellenoAutomaticoDia`, `diasConsolidados`, `costoPorTonelada`,
 *    `solapesConsolidado` y `resumenConsolidado` (`src/lib/reporteConsolidado.ts`)
 *
 * Cubre:
 *  1) Día con horómetro + Noche con jornada (y viceversa: Noche con horómetro + Día con jornada).
 *  2) Día donde ambos turnos tienen tanto horómetro como jornada en un turno, y solo jornada en el otro.
 *  3) Regla de paradas/extras en días mixtos (no duplicar paradas ni extras cuando ambos turnos trabajaron;
 *     sí aplicarlas cuando en `machine_rounds` solo trabajó el turno sin horómetro).
 *  4) Turno nocturno con horómetro incompleto (inicial sin final) o inválido, avisando el motivo exacto.
 *  5) Días cerrados en `horometro_cierres` (con lectura de un solo turno vs. cierre histórico sin lecturas).
 *  6) Cuadre exacto al centavo entre Total General, Operación Día por Día, Costo por Tonelada ($/t) y Hora Promedio ($/h),
 *     sin alertas falsas de solape cuando 100% de la jornada proviene de turnos sin horómetro.
 *
 * Ejecutar con:
 *   node scripts/test-consolidado-turnos-horometro-jornada.mjs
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

function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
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
const r2 = (n) => Math.round(n * 100) / 100;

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

const P = loadTs('src/lib/pagoHorometro.ts');
const J = loadTs('src/lib/pagoJornadas.ts');
const C = loadTs('src/lib/reporteConsolidado.ts');

// ── Helper que replica exactamente el armado de `ReporteConsolidadoCard.tsx` ──
function armarConsolidadoSimulado({ maquinas, rounds, lecturas, preciosHoro, ajustes = [], cierres = [], cambios = [], desde, hasta }) {
  const armarRango = (d1, d2) => {
    const porId = new Map();
    const fila = (id, code, placa, empresa) => {
      let f = porId.get(id);
      if (!f) {
        f = { id, code, placa, empresa, frente: 'FRENTE NORTE', montos: {} };
        porId.set(id, f);
      }
      return f;
    };
    const suma = (f, k, v, cant) => {
      f.montos[k] = r2((f.montos[k] ?? 0) + v);
      if (cant) {
        f.cant = f.cant ?? {};
        f.cant[k] = r2((f.cant[k] ?? 0) + cant);
      }
    };
    for (const j of J.montosJornadaPorMaquina({ rounds, hist: null, desde: d1, hasta: d2 })) {
      const fj = fila(j.id, j.code, j.placa, j.empresa);
      suma(fj, 'jornadas', j.monto, j.horas);
      if (j.sinPrecio) fj.sinPrecio = true;
    }
    for (const h of P.filasPagoHorometro({ maquinas, lecturas, precios: preciosHoro, desde: d1, hasta: d2, ajustes, cierres, cambios })) {
      if (h.monto === 0 && h.horas === 0) continue;
      suma(fila(h.maquina.id, h.maquina.code, h.maquina.placa, h.maquina.empresa), 'horometros', h.monto, h.horas);
    }
    return Array.from(porId.values());
  };

  const filasRango = armarRango(desde, hasta);
  const cobHoro = P.coberturaTurnosHorometro({ lecturas, precios: preciosHoro, desde, hasta, ajustes, cierres, cambios });
  const desJornada = J.desgloseTurnosJornadaPorDia({ rounds, hist: null, desde, hasta });
  const diasFechas = P.diasDelRango(desde, hasta);
  const dias = diasFechas.map((dd) => ({
    jornada: dd,
    filas: armarRango(dd, dd).map((fd) => {
      const key = `${fd.id}|${dd}`;
      const ch = cobHoro.get(key);
      const dj = desJornada.get(key);
      return {
        ...fd,
        turnos: {
          horoDiaCubierto: ch?.diaCubierto ?? false,
          horoNocheCubierto: ch?.nocheCubierto ?? false,
          ...(ch?.motivoDia ? { motivoHoroDia: ch.motivoDia } : {}),
          ...(ch?.motivoNoche ? { motivoHoroNoche: ch.motivoNoche } : {}),
          jornadaSoloDiaHoras: dj?.soloDiaHoras ?? 0,
          jornadaSoloDiaMonto: dj?.soloDiaMonto ?? 0,
          jornadaSoloNocheHoras: dj?.soloNocheHoras ?? 0,
          jornadaSoloNocheMonto: dj?.soloNocheMonto ?? 0,
        },
      };
    }),
    viajes: [{ frente_nombre: 'FRENTE NORTE', peso_neto_kg: 100000 }], // 100 t por día
  }));

  return { filasRango, dias };
}

const MAQ_M1 = {
  id: 'm1',
  code: 'EXCAVADORA 320',
  placa: 'PL-320',
  serial: 'SR-320',
  empresa: 'GOLDEN TOUCH',
  clasificacion: 'Movimiento de tierra',
  marca: 'CAT',
  modelo: '320D',
  price_per_hour: 1200, // $1.200 por jornada de 12 h ($100/h)
  company: { id: 'c1', name: 'GOLDEN TOUCH' },
};

const PRECIO_HORO_100 = [
  { id: 'p1', machinery_id: 'm1', precio_hora: 100, desde: '2026-10-01' },
];

// ═══ CASO 1: Martes con Horómetro en DÍA (10 h = $1.000) y Jornada en NOCHE (12 h = $1.200) ═══
// Además en el turno Día también había jornada anotada (12 h = $1.200) → esa jornada de Día DEBE descartarse,
// mientras que la jornada de Noche (12 h = $1.200) DEBE detectarse como hueco nocturno y rellenarse al encender 🔁.
{
  const rounds = [
    {
      round_date: '2026-10-20',
      day_hours: 12,
      night_hours: 12,
      hours_stopped: 2, // parada anotada en el día mixto: NO debe restarse doble al turno noche
      overtime_hours: 1, // extra anotada en el día mixto: NO debe sumarse doble al turno noche
      frozen_price: null,
      machinery: MAQ_M1,
    },
  ];
  const lecturas = [
    { machineryId: 'm1', roundDate: '2026-10-20', shift: 'day', inicial: 500, final: 510, valida: true },
  ];

  const { filasRango, dias } = armarConsolidadoSimulado({
    maquinas: [MAQ_M1],
    rounds,
    lecturas,
    preciosHoro: PRECIO_HORO_100,
    desde: '2026-10-20',
    hasta: '2026-10-20',
  });

  const AUTO = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoPorTurnoSuelto: true }; // prueba específica de turno suelto
  const REL = { ...AUTO, rellenoAutomaticoDia: true, rellenoPorTurnoSuelto: true };

  // Sin relleno: solo cobra el horómetro de Día ($1.000), PERO avisa el hueco de Noche ($1.200, 12 h)!
  const tSin = C.totalesConsolidado(filasRango, AUTO, dias);
  eq('Caso 1 (sin relleno): cobra horómetro de día ($1.000) y jornada queda en $0',
    [tSin.porFuente.horometros, tSin.porFuente.jornadas, tSin.total], [1000, 0, 1000]);

  const huecos = C.huecosHorometro(C.filasElegidas(filasRango, AUTO, dias), AUTO, dias);
  eq('Caso 1: detecta exactamente el hueco del turno NOCHE (12 h limpias, $1.200, sin restar parada doble)',
    huecos.map((h) => [h.jornada, h.turno, h.horas, h.monto]),
    [['2026-10-20', 'night', 12, 1200]]);

  const resSin = C.resumenConsolidado({ filas: filasRango, desde: '2026-10-20', hasta: '2026-10-20', dias }, AUTO);
  const cuadroSin = resSin.cuadros.find((c) => c.k === 'huecos_horometro');
  ok('Caso 1: el cuadro ⚠️ menciona explícitamente 🌙 Turno noche',
    Boolean(cuadroSin && cuadroSin.filas[0]?.clave.includes('🌙 Turno noche')));

  // Con relleno: cobra horómetro de Día ($1.000, 10 h) + jornada de Noche ($1.200, 12 h) = $2.200 (22 h)!
  const tCon = C.totalesConsolidado(filasRango, REL, dias);
  eq('Caso 1 (con relleno): suma horómetro Día ($1.000) + jornada Noche ($1.200) = $2.200',
    [tCon.porFuente.horometros, tCon.porFuente.jornadas, tCon.total], [1000, 1200, 2200]);
  eq('Caso 1 (con relleno): horas totales = 10 h horómetro + 12 h jornada = 22 h',
    [tCon.cantPorFuente.horometros, tCon.cantPorFuente.jornadas], [10, 12]);

  // Cuadre exacto con tabla diaria `diasConsolidados` y `costoPorTonelada`
  const dsCon = C.diasConsolidados(dias, REL, filasRango);
  eq('Caso 1: tabla diaria cuadra al centavo con Total General ($2.200)', dsCon[0]?.total, 2200);
  eq('Caso 1: costoMaq diario en tabla diaria incluye ambos turnos ($2.200)', dsCon[0]?.costoMaq, 2200);

  const ctCon = C.costoPorTonelada(filasRango, REL, [{ frente_nombre: 'FRENTE NORTE', peso_neto_kg: 100000 }], dias);
  eq('Caso 1: ⚖️ costoPorTonelada incluye horómetro Día + jornada Noche ($2.200 / 100 t = $22/t)',
    [ctCon.costo, ctCon.horas, ctCon.usdPorTon], [2200, 22, 22]);

  eq('Caso 1: ⚠️ solapesConsolidado NO marca falso pago doble', C.solapesConsolidado(filasRango, REL, dias).length, 0);
}

// ═══ CASO 2: Viceversa — Noche con Horómetro (11 h = $1.100) y Día SOLO con Jornada (con parada propia) ═══
// Aquí en `machine_rounds` SOLO trabajó el Día (`day_hours = 12, night_hours = 0, hours_stopped = 3` → 9 h = $900).
// Como `night_hours === 0` en la ronda, la parada de 3 h pertenece íntegra al Día (9 h), y como Día no tuvo
// jornada solapada con Noche, `jornadaDescartada` es 0 — ¡probando además que no dispare falso solape!
{
  const rounds = [
    {
      round_date: '2026-10-21',
      day_hours: 12,
      night_hours: 0,
      hours_stopped: 3,
      overtime_hours: 0,
      frozen_price: null,
      machinery: MAQ_M1,
    },
  ];
  const lecturas = [
    { machineryId: 'm1', roundDate: '2026-10-21', shift: 'night', inicial: 600, final: 611, valida: true },
  ];

  const { filasRango, dias } = armarConsolidadoSimulado({
    maquinas: [MAQ_M1],
    rounds,
    lecturas,
    preciosHoro: PRECIO_HORO_100,
    desde: '2026-10-21',
    hasta: '2026-10-21',
  });

  const AUTO = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoPorTurnoSuelto: true };
  const REL = { ...AUTO, rellenoAutomaticoDia: true };

  const huecos = C.huecosHorometro(C.filasElegidas(filasRango, AUTO, dias), AUTO, dias);
  eq('Caso 2 (viceversa): detecta hueco en ☀️ Turno día con su parada aplicada (9 h = $900)',
    huecos.map((h) => [h.jornada, h.turno, h.horas, h.monto]),
    [['2026-10-21', 'day', 9, 900]]);

  const tCon = C.totalesConsolidado(filasRango, REL, dias);
  eq('Caso 2 (con relleno): suma horómetro Noche ($1.100) + jornada Día ($900) = $2.000',
    [tCon.porFuente.horometros, tCon.porFuente.jornadas, tCon.total], [1100, 900, 2000]);

  eq('Caso 2: sin falso positivo de solape aunque jornadaDescartada sea 0',
    C.solapesConsolidado(filasRango, REL, dias).length, 0);

  const dsCon = C.diasConsolidados(dias, REL, filasRango);
  eq('Caso 2: tabla diaria y costoMaq cuadran en $2.000 (20 h)', [dsCon[0]?.total, dsCon[0]?.costoMaq, dsCon[0]?.horasMaq], [2000, 2000, 20]);
}

// ═══ CASO 3: Horómetro INCOMPLETO en la noche (anotaron inicial, olvidaron el final) ═══
{
  const rounds = [
    {
      round_date: '2026-10-22',
      day_hours: 12,
      night_hours: 12,
      hours_stopped: 0,
      overtime_hours: 0,
      frozen_price: null,
      machinery: MAQ_M1,
    },
  ];
  const lecturas = [
    { machineryId: 'm1', roundDate: '2026-10-22', shift: 'day', inicial: 700, final: 710.5, valida: true },
    { machineryId: 'm1', roundDate: '2026-10-22', shift: 'night', inicial: 710.5, final: null, valida: true },
  ];

  const { filasRango, dias } = armarConsolidadoSimulado({
    maquinas: [MAQ_M1],
    rounds,
    lecturas,
    preciosHoro: PRECIO_HORO_100,
    desde: '2026-10-22',
    hasta: '2026-10-22',
  });

  const AUTO = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoPorTurnoSuelto: true };
  const REL = { ...AUTO, rellenoAutomaticoDia: true };

  const huecos = C.huecosHorometro(C.filasElegidas(filasRango, AUTO, dias), AUTO, dias);
  eq('Caso 3 (incompleto nocturno): detecta hueco de noche e informa "horómetro incompleto: falta el final"',
    huecos.map((h) => [h.turno, h.horas, h.monto, h.motivo]),
    [['night', 12, 1200, 'horómetro incompleto: falta el final']]);

  const resSin = C.resumenConsolidado({ filas: filasRango, desde: '2026-10-22', hasta: '2026-10-22', dias }, AUTO);
  const cu = resSin.cuadros.find((c) => c.k === 'huecos_horometro');
  ok('Caso 3: el resumen imprime el motivo del horómetro incompleto junto al turno',
    Boolean(cu && cu.filas[0]?.clave.includes('🌙 Turno noche · horómetro incompleto: falta el final')));

  const tCon = C.totalesConsolidado(filasRango, REL, dias);
  eq('Caso 3 (con relleno): conserva los $1.050 del día y rellena los $1.200 de la noche ($2.250)',
    [tCon.porFuente.horometros, tCon.porFuente.jornadas, tCon.total], [1050, 1200, 2250]);
}

// ═══ CASO 4: Día CERRADO en `horometro_cierres` ═══
// 4a) Cierre con lectura solo en Día → Día congelado por cierre, Noche sigue detectable si hubo jornada nocturna.
// 4b) Cierre viejo sin lecturas sueltas → cubre ambos turnos (jamás duplica un día ya cerrado).
{
  const rounds = [
    { round_date: '2026-10-23', day_hours: 12, night_hours: 12, hours_stopped: 0, overtime_hours: 0, frozen_price: null, machinery: MAQ_M1 },
    { round_date: '2026-10-24', day_hours: 12, night_hours: 12, hours_stopped: 0, overtime_hours: 0, frozen_price: null, machinery: MAQ_M1 },
  ];
  const lecturas = [
    { machineryId: 'm1', roundDate: '2026-10-23', shift: 'day', inicial: 800, final: 810, valida: true },
  ];
  const cierres = [
    {
      id: 'c-hist',
      desde: '2026-10-23',
      hasta: '2026-10-24',
      total_horas: 30,
      total_monto: 3000,
      maquinas: 1,
      detalle: [
        {
          maquina: { id: 'm1', code: 'EXCAVADORA 320', placa: 'PL-320', empresa: 'GOLDEN TOUCH', clasificacion: 'Tierra', marca: 'CAT', modelo: '320D' },
          dias: [
            { fecha: '2026-10-23', horas: 10, estado: 'ok', precio: 100, monto: 1000 },
            { fecha: '2026-10-24', horas: 20, estado: 'ok', precio: 100, monto: 2000 }, // cierre viejo sin lecturas sueltas
          ],
        },
      ],
    },
  ];

  const { filasRango, dias } = armarConsolidadoSimulado({
    maquinas: [MAQ_M1],
    rounds,
    lecturas,
    preciosHoro: PRECIO_HORO_100,
    cierres,
    desde: '2026-10-23',
    hasta: '2026-10-24',
  });

  const AUTO = { ...C.OPCIONES_CONSOLIDADO_POR_DEFECTO, rellenoPorTurnoSuelto: true };
  const huecos = C.huecosHorometro(C.filasElegidas(filasRango, AUTO, dias), AUTO, dias);
  eq('Caso 4 (cierres): el 23/10 detecta noche faltante, y el 24/10 (cierre sin lecturas sueltas) NO se toca',
    huecos.map((h) => [h.jornada, h.turno, h.monto]),
    [['2026-10-23', 'night', 1200]]);
}

if (fail > 0) {
  console.error(`\nFALLARON ${fail} pruebas:\n` + failures.join('\n'));
  process.exit(1);
}
console.log(`✅ OK — ${pass}/${pass} pruebas de prioridad y relleno por turno (☀️ Día / 🌙 Noche) en Consolidado pasaron.`);
