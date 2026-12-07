/**
 * Lectura, comparación y restauración de horas reales por turno (Día / Noche)
 * a partir de los tramos cerrados en `machine_work_segments`.
 *
 * Mantiene `machine_rounds` (`day_hours`, `night_hours`, `hours_stopped`,
 * `overtime_hours`) como fuente única de verdad para Control, Reportes y Pagos,
 * evitando resucitar jornadas anuladas manualmente (`0 h`) y permitiendo en Control
 * ver/editar horas reales decimales y restaurarlas cuando fueron sobrescritas por
 * botones fijos de 6 h / 12 h.
 */

import { leerNumero } from './numeros';
import { workedFromShifts } from './hours';

export const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export type SegmentoTramo = {
  machinery_id?: string | null;
  round_date?: string | null;
  shift?: string | null;
  hours?: number | string | null;
  source?: string | null;
  notes?: string | null;
};

export type ResumenTramosDia = {
  /** Suma de horas trabajadas en tramos reales de día (sin ajustes manuales). */
  diaReal: number;
  /** Suma de horas trabajadas en tramos reales de noche (sin ajustes manuales). */
  nocheReal: number;
  /** true si existe al menos un tramo de cierre anticipado / cierre manual en día. */
  tieneCierreAnticipadoDia: boolean;
  /** true si existe al menos un tramo de cierre anticipado / cierre manual en noche. */
  tieneCierreAnticipadoNoche: boolean;
  /** true si existe algún tramo de cierre real en día o noche (hours > 0). */
  tieneTramosReales: boolean;
  /** true si hubo ajuste manual posterior en día. */
  tieneAjusteDia: boolean;
  /** true si hubo ajuste manual posterior en noche. */
  tieneAjusteNoche: boolean;
};

const FUENTES_AJUSTE = new Set(['ajuste_manual', 'no_trabajo_correction']);
const FUENTES_CIERRE_ANTICIPADO = new Set(['manual_finish_early', 'manual_finish']);

/**
 * Resume los tramos reales de un conjunto de segmentos (por máquina y fecha,
 * o agrupados por `${machinery_id}|${round_date}`).
 */
export function resumirTramosPorClave(
  segmentos: readonly SegmentoTramo[] | null | undefined,
): Map<string, ResumenTramosDia> {
  const mapa = new Map<string, ResumenTramosDia>();
  for (const s of segmentos ?? []) {
    const mid = String(s?.machinery_id ?? '').trim();
    const fecha = String(s?.round_date ?? '').slice(0, 10);
    if (!mid || !fecha) continue;
    const key = `${mid}|${fecha}`;
    const cur = mapa.get(key) ?? {
      diaReal: 0,
      nocheReal: 0,
      tieneCierreAnticipadoDia: false,
      tieneCierreAnticipadoNoche: false,
      tieneTramosReales: false,
      tieneAjusteDia: false,
      tieneAjusteNoche: false,
    };
    const turno = s?.shift === 'night' ? 'night' : 'day';
    const src = String(s?.source ?? '').trim();
    const h = Number(s?.hours) || 0;

    if (FUENTES_AJUSTE.has(src)) {
      if (turno === 'night') cur.tieneAjusteNoche = true;
      else cur.tieneAjusteDia = true;
    } else if (h > 0) {
      if (turno === 'night') {
        cur.nocheReal = r2(Math.min(24, cur.nocheReal + h));
        if (src === 'manual_finish_early') cur.tieneCierreAnticipadoNoche = true;
      } else {
        cur.diaReal = r2(Math.min(24, cur.diaReal + h));
        if (src === 'manual_finish_early') cur.tieneCierreAnticipadoDia = true;
      }
      if (FUENTES_CIERRE_ANTICIPADO.has(src) || h > 0) {
        cur.tieneTramosReales = true;
      }
    }
    mapa.set(key, cur);
  }
  return mapa;
}

export type DesfaseTramosInfo = {
  /** Hay tramos reales cuyo día/noche difieren de lo guardado en machine_rounds. */
  hayDesfase: boolean;
  /** Parece que alguien tildó turno fijo (6/12) + parada sobre un cierre anticipado. */
  posibleSobreescrituraFija: boolean;
  diaGuardado: number;
  nocheGuardada: number;
  paradaGuardada: number;
  trabajadasGuardadas: number;
  diaReal: number;
  nocheReal: number;
  trabajadasReales: number;
};

/**
 * Detecta si la fila de `machine_rounds` difiere de los tramos reales cerrados en
 * `machine_work_segments` (p. ej. guardó 12h / 6h + parada 1.3 en vez de 10.07h / 6.8h).
 * Respeta explícitamente cuando Control puso ambos turnos en 0 (anulación total).
 */
export function detectarDesfaseConTramos(opts: {
  dayHours: number | null | undefined;
  nightHours: number | null | undefined;
  stoppedHours?: number | null | undefined;
  overtimeHours?: number | null | undefined;
  tramos: ResumenTramosDia | null | undefined;
}): DesfaseTramosInfo | null {
  const tr = opts.tramos;
  if (!tr || !tr.tieneTramosReales) return null;
  const diaGuardado = r2(Number(opts.dayHours) || 0);
  const nocheGuardada = r2(Number(opts.nightHours) || 0);
  const paradaGuardada = r2(Number(opts.stoppedHours) || 0);
  const extraGuardado = r2(Number(opts.overtimeHours) || 0);
  const trabajadasGuardadas = r2(workedFromShifts(diaGuardado, nocheGuardada, paradaGuardada, extraGuardado));

  const diaReal = r2(tr.diaReal);
  const nocheReal = r2(tr.nocheReal);
  const trabajadasReales = r2(workedFromShifts(diaReal, nocheReal, 0, extraGuardado));

  const diffDia = Math.abs(diaGuardado - diaReal) > 0.02;
  const diffNoche = Math.abs(nocheGuardada - nocheReal) > 0.02;
  const tieneAnticipado = tr.tieneCierreAnticipadoDia || tr.tieneCierreAnticipadoNoche;

  // Si ambos turnos se ajustaron explícitamente a 0 y hubo ajuste manual, lo tratamos
  // como anulado adrede (no es una sobreescritura accidental por botón 6/12).
  const anuladoTotal =
    diaGuardado === 0 &&
    nocheGuardada === 0 &&
    (tr.tieneAjusteDia || tr.tieneAjusteNoche);

  const esFijo = (h: number) => h === 6 || h === 12;
  const algunFijoDistinto =
    (diffDia && diaReal > 0 && esFijo(diaGuardado) && Math.abs(diaReal - diaGuardado) > 0.05) ||
    (diffNoche && nocheReal > 0 && esFijo(nocheGuardada) && Math.abs(nocheReal - nocheGuardada) > 0.05);

  const posibleSobreescrituraFija =
    !anuladoTotal &&
    tieneAnticipado &&
    (algunFijoDistinto || (paradaGuardada > 0 && (diffDia || diffNoche)));

  return {
    hayDesfase: !anuladoTotal && (diffDia || diffNoche || (paradaGuardada > 0 && tieneAnticipado)),
    posibleSobreescrituraFija,
    diaGuardado,
    nocheGuardada,
    paradaGuardada,
    trabajadasGuardadas,
    diaReal,
    nocheReal,
    trabajadasReales,
  };
}

/**
 * Parsea la entrada numérica de horas por turno (acepta coma o punto).
 * Devuelve un número redondeado a 2 decimales entre 0 y 24, o `null` si está vacío o inválido.
 */
export function leerHorasTurnoManual(texto: string): { ok: true; horas: number } | { ok: false; error: string } {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return { ok: false, error: 'Escribe una cantidad de horas (ej. 10,07 o 6.8).' };
  // Verificar caracteres válidos (dígitos, punto o coma solamente; rechaza negativos o letras).
  if (!/^\d+([.,]\d+)?$/.test(limpio)) {
    return { ok: false, error: 'Formato inválido. Usa solo números con punto o coma (ej. 10,07).' };
  }
  const val = leerNumero(limpio);
  if (!Number.isFinite(val) || val < 0) {
    return { ok: false, error: 'Las horas no pueden ser negativas.' };
  }
  if (val > 24) {
    return { ok: false, error: 'Un turno no puede superar las 24 horas.' };
  }
  return { ok: true, horas: r2(val) };
}
