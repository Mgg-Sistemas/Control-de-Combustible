// 🕐 CONTROL DE HORÓMETROS — el PDF del formato de papel del inspector (actualizado 01-dic-2026).
//
// Incluye en una misma planilla Carta Vertical (letter portrait):
//  · Horómetro Inicial Día, Horómetro Final Día y Sumatoria/Horas Día por máquina;
//  · Horómetro Inicial Noche, Horómetro Final Noche y Sumatoria/Horas Noche por máquina;
//  · Sumatoria Ambos (Día + Noche) por máquina;
//  · Sumatoria General del Turno Día, Sumatoria General del Turno Noche y Sumatoria de Ambos
//    (tanto en el cuadro resumen superior como en subtotales por grupo y pie de tabla).
//
// Reglas innegociables:
//  · SOLO LECTURA: este archivo no escribe nada en la base.
//  · Sin lectura → celda EN BLANCO (nunca se inventa un 0 de horómetro).
//  · Lectura marcada inválida por la base (ej. retroceso o solapamiento) → muestra los números
//    cargados para que se puedan auditar, avisa con ⚠️ y no infla las sumatorias con horas dobles.
//  · Lo que se apaga en las opciones del PDF no deja rastro en el papel.
//  · Lo vigila scripts/test-control-horometros-inspector.mjs.
import { supabase, selectAllRows } from './supabase';
import { pdfDocument, exportPdf } from './pdf';
import { cmpText } from './text';
import { machineLabel as etiquetaMaquina } from './machineLabel';
import { computeInspectorData } from './inspectorReport';
import { cargarLecturasHorometro } from './horometroTrabajoDb';
import { listAsignacionesHasta, FRENTES_MAQUINARIA } from './camionViajes';
import { vigentesAlDia } from './frentesReporte';

const CARACAS_TZ = 'America/Caracas';
const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const dmy = (iso: string) => { const [y, m, d] = (iso || '').split('-'); return y && m && d ? `${d}/${m}/${y}` : iso; };
const r2 = (n: number) => Math.round(n * 100) / 100;

export type ChoTurno = 'day' | 'night' | 'both';

/** Día de la semana (Caracas) en mayúsculas: "JUEVES" — la casilla DÍA del papel. */
export function diaSemanaCaracas(iso: string): string {
  try {
    const d = new Date(`${iso}T12:00:00-04:00`);
    const txt = new Intl.DateTimeFormat('es-VE', { weekday: 'long', timeZone: CARACAS_TZ }).format(d);
    return txt.toUpperCase();
  } catch { return ''; }
}

/** "HH:MM am/pm" (Caracas) de un instante ISO; '' si no hay. */
const horaCaracas = (iso: string | null | undefined): string => {
  if (!iso) return '';
  try { return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso)); } catch { return ''; }
};

/** Horómetro legible (es-VE). '' si no hay lectura: el papel queda en blanco, no en 0. */
export const horoTxt = (n: number | null | undefined): string =>
  n == null || !Number.isFinite(n) ? '' : n.toLocaleString('es-VE', { maximumFractionDigits: 2 });

/** Horas de sumatoria legibles (es-VE) con sufijo opcional. */
export const horasSumaTxt = (n: number | null | undefined, conUnidad = false): string => {
  if (n == null || !Number.isFinite(n)) return '';
  const txt = r2(n).toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return conUnidad ? `${txt} h` : txt;
};

/**
 * Calcula las horas trabajadas por horómetro en un turno (`final − inicial`).
 * Si falta inicial o final devuelve `null` (en blanco). Si la lectura fue marcada
 * inválida por la base o `final < inicial`, devuelve `{ horas: null, invalida: true }`
 * para no duplicar ni distorsionar la sumatoria.
 */
export function calcularHorasLecturaTurno(
  lec?: { inicial: number | null; final: number | null; valida?: boolean } | null,
): { horas: number | null; invalida: boolean } {
  if (!lec) return { horas: null, invalida: false };
  if (lec.valida === false) return { horas: null, invalida: true };
  if (lec.inicial == null || lec.final == null || !Number.isFinite(lec.inicial) || !Number.isFinite(lec.final)) {
    return { horas: null, invalida: false };
  }
  if (lec.final < lec.inicial) return { horas: null, invalida: true };
  return { horas: r2(lec.final - lec.inicial), invalida: false };
}

export type ResumenSumatoriasHorometros = {
  totalDia: number;
  totalNoche: number;
  totalAmbos: number;
  conLecturaDia: number;
  conLecturaNoche: number;
  conLecturaAlguno: number;
};

/**
 * Calcula la sumatoria total para el turno Día, para el turno Noche y la sumatoria de Ambos.
 */
export function calcularSumatoriasControlHorometros(
  filas: readonly Pick<FilaControlHorometros, 'horasDia' | 'horasNoche' | 'horasAmbos'>[],
): ResumenSumatoriasHorometros {
  let totalDia = 0;
  let totalNoche = 0;
  let conLecturaDia = 0;
  let conLecturaNoche = 0;
  let conLecturaAlguno = 0;

  for (const f of filas) {
    const tieneD = f.horasDia != null && Number.isFinite(f.horasDia);
    const tieneN = f.horasNoche != null && Number.isFinite(f.horasNoche);
    if (tieneD) {
      totalDia += f.horasDia!;
      conLecturaDia += 1;
    }
    if (tieneN) {
      totalNoche += f.horasNoche!;
      conLecturaNoche += 1;
    }
    if (tieneD || tieneN) conLecturaAlguno += 1;
  }

  totalDia = r2(totalDia);
  totalNoche = r2(totalNoche);
  return {
    totalDia,
    totalNoche,
    totalAmbos: r2(totalDia + totalNoche),
    conLecturaDia,
    conLecturaNoche,
    conLecturaAlguno,
  };
}

/** Una fila de la planilla, ya resuelta con Día, Noche y Ambos. */
export type FilaControlHorometros = {
  machineryId: string;
  inspector?: string;        // inspector asignado (si difiere en día/noche muestra ambos o el principal)
  inspectorDia?: string;
  inspectorNoche?: string;
  etiqueta: string;          // nombre + discriminante (para la pantalla)
  empresa: string;
  placaSerial: string;       // placa, o serial si no hay placa
  codigo: string;            // nombre de la máquina (línea pequeña bajo la placa)
  // ☀️ Turno Día
  horoIniDia: string;
  horoFinDia: string;
  horasDia: number | null;
  horasDiaTxt: string;
  diaInvalida: boolean;
  horaIniDia: string;
  horaFinDia: string;
  // 🌙 Turno Noche
  horoIniNoche: string;
  horoFinNoche: string;
  horasNoche: number | null;
  horasNocheTxt: string;
  nocheInvalida: boolean;
  horaIniNoche: string;
  horaFinNoche: string;
  // ∑ Ambos turnos (Día + Noche)
  horasAmbos: number | null;
  horasAmbosTxt: string;
  // Alias del turno principal consultado (retrocompatibilidad)
  horoInicio: string;
  horaInicio: string;
  horoFinal: string;
  horaFinal: string;
  frente: string;            // todos los frentes planificados de la jornada
  obsSugerida: string;       // motivo de avería/parada ya registrado (editable)
};

/**
 * Reúne las filas de la planilla para un inspector (o varios), día de negocio y alcance de turno
 * ('both' por defecto une las asignaciones de Día y Noche sin duplicar máquinas, y en TODOS los
 * casos trae tanto el horómetro de Día como el horómetro de Noche de cada máquina).
 */
export async function cargarFilasControlHorometros(opts: {
  date: string;
  shift: ChoTurno;
  inspectorName: string;
  inspectorNames?: string[];
}): Promise<{ filas: FilaControlHorometros[]; inspectores: string[] }> {
  const { date, shift, inspectorName, inspectorNames } = opts;
  const [{ data }, lecturas, { asignaciones }, segsRes, roundsRes] = await Promise.all([
    computeInspectorData(date, null),
    cargarLecturasHorometro(date, date),
    listAsignacionesHasta(date, FRENTES_MAQUINARIA),
    // Tramos trabajados del día: primer arranque y último cierre POR TURNO.
    selectAllRows('machine_work_segments', 'machinery_id, started_at, ended_at, shift', (q: any) => q.eq('round_date', date)).catch(() => [] as any[]),
    // Jornada ABIERTA (sin tramo cerrado todavía): la hora de inicio real.
    supabase.from('machine_rounds').select('machinery_id, jornada_start_at, jornada_shift').eq('round_date', date).not('jornada_start_at', 'is', null),
  ]);

  const turnosAsignacion: ('day' | 'night')[] = shift === 'both' ? ['day', 'night'] : [shift];
  const inspectoresSet = new Set<string>();
  for (const t of turnosAsignacion) {
    for (const k of data.get(t)?.keys() ?? []) inspectoresSet.add(k);
  }
  const inspectores = [...inspectoresSet].sort(cmpText);

  const nombresPedidos = (inspectorNames && inspectorNames.length > 0 ? inspectorNames : [inspectorName]).filter(Boolean);
  const machVistas = new Map<string, { m: any; inspectorDia?: string; inspectorNoche?: string; motivos: string[] }>();

  for (const t of turnosAsignacion) {
    for (const nombre of nombresPedidos) {
      const machMap = data.get(t)?.get(nombre);
      if (!machMap) continue;
      const lista = [...machMap.values()].sort((a, b) => cmpText(a.code, b.code));
      for (const m of lista) {
        const prev = machVistas.get(m.id);
        const motivo = (m.estado === 'averia' || m.estado === 'parada') && m.motivo ? String(m.motivo).trim() : '';
        if (!prev) {
          machVistas.set(m.id, {
            m,
            inspectorDia: t === 'day' ? nombre : undefined,
            inspectorNoche: t === 'night' ? nombre : undefined,
            motivos: motivo ? [motivo] : [],
          });
        } else {
          if (t === 'day' && !prev.inspectorDia) prev.inspectorDia = nombre;
          if (t === 'night' && !prev.inspectorNoche) prev.inspectorNoche = nombre;
          if (motivo && !prev.motivos.includes(motivo)) prev.motivos.push(motivo);
        }
      }
    }
  }

  const maquinasConInsp = [...machVistas.values()].sort((a, b) => cmpText(a.m.code, b.m.code));

  // Lecturas por máquina separadas en turno Día y turno Noche
  const lecturaDiaDe = new Map<string, { inicial: number | null; final: number | null; valida: boolean }>();
  const lecturaNocheDe = new Map<string, { inicial: number | null; final: number | null; valida: boolean }>();
  lecturas.forEach((l) => {
    if (l.roundDate !== date) return;
    const item = { inicial: l.inicial, final: l.final, valida: l.valida !== false };
    if (l.shift === 'night') lecturaNocheDe.set(l.machineryId, item);
    else lecturaDiaDe.set(l.machineryId, item);
  });

  // Primer arranque / último cierre de los tramos separados en Día y Noche
  const tramosDiaDe = new Map<string, { ini: number; fin: number }>();
  const tramosNocheDe = new Map<string, { ini: number; fin: number }>();
  ((segsRes ?? []) as any[]).forEach((s) => {
    const st = s.started_at ? new Date(s.started_at).getTime() : NaN;
    const en = s.ended_at ? new Date(s.ended_at).getTime() : NaN;
    if (isNaN(st) || isNaN(en)) return;
    const dest = s.shift === 'night' ? tramosNocheDe : tramosDiaDe;
    const prev = dest.get(s.machinery_id);
    dest.set(s.machinery_id, { ini: prev ? Math.min(prev.ini, st) : st, fin: prev ? Math.max(prev.fin, en) : en });
  });

  // Jornada abierta: hay inicio pero aún no hay cierre.
  const inicioAbiertoDiaDe = new Map<string, string>();
  const inicioAbiertoNocheDe = new Map<string, string>();
  ((roundsRes.data ?? []) as any[]).forEach((r) => {
    if (!r.jornada_start_at) return;
    if (r.jornada_shift === 'night') inicioAbiertoNocheDe.set(r.machinery_id, r.jornada_start_at);
    else inicioAbiertoDiaDe.set(r.machinery_id, r.jornada_start_at);
  });

  // Frente VIGENTE a la fecha (pegajoso).
  const frentesDeMaquina = new Map<string, string[]>();
  vigentesAlDia(asignaciones ?? [], date).forEach((a) => {
    if (!a.machineryId || !a.frenteNombre) return;
    const l = frentesDeMaquina.get(a.machineryId) ?? [];
    if (!l.includes(a.frenteNombre)) l.push(a.frenteNombre);
    frentesDeMaquina.set(a.machineryId, l);
  });

  const filas: FilaControlHorometros[] = maquinasConInsp.map(({ m, inspectorDia, inspectorNoche, motivos }) => {
    const lecDia = lecturaDiaDe.get(m.id);
    const lecNoche = lecturaNocheDe.get(m.id);

    const calcDia = calcularHorasLecturaTurno(lecDia);
    const calcNoche = calcularHorasLecturaTurno(lecNoche);

    const tieneAlguno = calcDia.horas != null || calcNoche.horas != null;
    const horasAmbos = tieneAlguno ? r2((calcDia.horas ?? 0) + (calcNoche.horas ?? 0)) : null;

    const tramoDia = tramosDiaDe.get(m.id);
    const tramoNoche = tramosNocheDe.get(m.id);
    const iniAbDia = inicioAbiertoDiaDe.get(m.id);
    const iniAbNoche = inicioAbiertoNocheDe.get(m.id);

    const horaIniDia = horaCaracas(tramoDia ? new Date(tramoDia.ini).toISOString() : iniAbDia);
    const horaFinDia = horaCaracas(tramoDia ? new Date(tramoDia.fin).toISOString() : null);
    const horaIniNoche = horaCaracas(tramoNoche ? new Date(tramoNoche.ini).toISOString() : iniAbNoche);
    const horaFinNoche = horaCaracas(tramoNoche ? new Date(tramoNoche.fin).toISOString() : null);

    const horoIniDia = horoTxt(lecDia?.inicial);
    const horoFinDia = horoTxt(lecDia?.final);
    const horoIniNoche = horoTxt(lecNoche?.inicial);
    const horoFinNoche = horoTxt(lecNoche?.final);

    const inspector = inspectorDia && inspectorNoche
      ? (inspectorDia === inspectorNoche ? inspectorDia : `☀️ ${inspectorDia} · 🌙 ${inspectorNoche}`)
      : (inspectorDia || inspectorNoche || undefined);

    const usaNocheAlias = shift === 'night';

    return {
      machineryId: m.id,
      inspector,
      inspectorDia,
      inspectorNoche,
      etiqueta: etiquetaMaquina(m),
      empresa: String(m.company ?? '').trim(),
      placaSerial: String(m.plate ?? '').trim() || String(m.serial ?? '').trim(),
      codigo: String(m.code ?? '').trim(),
      horoIniDia,
      horoFinDia,
      horasDia: calcDia.horas,
      horasDiaTxt: calcDia.invalida ? '⚠️' : horasSumaTxt(calcDia.horas),
      diaInvalida: calcDia.invalida,
      horaIniDia,
      horaFinDia,
      horoIniNoche,
      horoFinNoche,
      horasNoche: calcNoche.horas,
      horasNocheTxt: calcNoche.invalida ? '⚠️' : horasSumaTxt(calcNoche.horas),
      nocheInvalida: calcNoche.invalida,
      horaIniNoche,
      horaFinNoche,
      horasAmbos,
      horasAmbosTxt: horasSumaTxt(horasAmbos),
      horoInicio: usaNocheAlias ? horoIniNoche : (horoIniDia || horoIniNoche),
      horaInicio: usaNocheAlias ? horaIniNoche : (horaIniDia || horaIniNoche),
      horoFinal: usaNocheAlias ? horoFinNoche : (horoFinDia || horoFinNoche),
      horaFinal: usaNocheAlias ? horaFinNoche : (horaFinDia || horaFinNoche),
      frente: (frentesDeMaquina.get(m.id) ?? []).join(' + '),
      obsSugerida: motivos.join(' · '),
    };
  });

  return { filas, inspectores };
}

export type ChoColumnasConfig = {
  num: boolean;
  empresa: boolean;
  placaSerial: boolean;
  nombreMaquina: boolean;
  horoIniDia: boolean;
  horoFinDia: boolean;
  horasDia: boolean;
  horoIniNoche: boolean;
  horoFinNoche: boolean;
  horasNoche: boolean;
  horasAmbos: boolean;
  horasReloj: boolean;
  frente: boolean;
  observacion: boolean;
};

export type ChoLogosConfig = {
  bcv: boolean;
  sos: boolean;
  golden: boolean;
  renace: boolean;
  jhenzaen: boolean;
};

export type ChoAgrupacion = 'empresa' | 'inspector' | 'ninguno';

export type ChoOpcionesPdf = {
  columnas: ChoColumnasConfig;
  logos: ChoLogosConfig;
  agruparPor: ChoAgrupacion;
  mostrarResumen: boolean;
  mostrarSubtotales: boolean;
  mostrarFirma: boolean;
};

export const CHO_OPCIONES_DEFECTO: ChoOpcionesPdf = {
  columnas: {
    num: true,
    empresa: true,
    placaSerial: true,
    nombreMaquina: true,
    horoIniDia: true,
    horoFinDia: true,
    horasDia: true,
    horoIniNoche: true,
    horoFinNoche: true,
    horasNoche: true,
    horasAmbos: true,
    horasReloj: false,
    frente: true,
    observacion: true,
  },
  logos: { bcv: true, sos: true, golden: false, renace: false, jhenzaen: false },
  agruparPor: 'empresa',
  mostrarResumen: true,
  mostrarSubtotales: true,
  mostrarFirma: true,
};

/**
 * Construye el HTML completo y el nombre de archivo sugerido para el PDF de Control de Horómetros.
 * Separado y puro para poder probar el HTML, las sumatorias y el ocultamiento de columnas sin red.
 */
export function construirHtmlControlHorometros(opts: {
  date: string;
  shift: ChoTurno;
  inspectorName: string;
  inspectorNames?: string[];
  filas: FilaControlHorometros[];
  observaciones: Record<string, string>;
  opciones?: ChoOpcionesPdf;
}): { html: string; fileName: string; sumatorias: ResumenSumatoriasHorometros } {
  const { date, shift, inspectorName, inspectorNames, filas, observaciones } = opts;
  const op: ChoOpcionesPdf = {
    columnas: { ...CHO_OPCIONES_DEFECTO.columnas, ...(opts.opciones?.columnas ?? {}) },
    logos: { ...CHO_OPCIONES_DEFECTO.logos, ...(opts.opciones?.logos ?? {}) },
    agruparPor: opts.opciones?.agruparPor ?? CHO_OPCIONES_DEFECTO.agruparPor,
    mostrarResumen: opts.opciones?.mostrarResumen ?? CHO_OPCIONES_DEFECTO.mostrarResumen,
    mostrarSubtotales: opts.opciones?.mostrarSubtotales ?? CHO_OPCIONES_DEFECTO.mostrarSubtotales,
    mostrarFirma: opts.opciones?.mostrarFirma ?? CHO_OPCIONES_DEFECTO.mostrarFirma,
  };
  const cols = op.columnas;

  const nombres = (inspectorNames && inspectorNames.length > 0 ? inspectorNames : [inspectorName]).filter(Boolean);
  const esMulti = nombres.length > 1;
  const inspectorCabecera = nombres.join(', ') || inspectorName;
  const turnoTxt = shift === 'both'
    ? '☀️🌙 Turno Día y Noche (7:00am–7:00am)'
    : shift === 'day'
      ? '☀️ Turno Día (7:00am–7:00pm) · Horómetros Día y Noche'
      : '🌙 Turno Noche (7:00pm–7:00am) · Horómetros Día y Noche';

  // Ordenar filas según agrupación
  const filasOrdenadas = [...filas];
  if (op.agruparPor === 'empresa') {
    filasOrdenadas.sort((a, b) => {
      const ea = a.empresa || 'Sin empresa';
      const eb = b.empresa || 'Sin empresa';
      if (!a.empresa && b.empresa) return 1;
      if (a.empresa && !b.empresa) return -1;
      const cEmp = cmpText(ea, eb);
      if (cEmp !== 0) return cEmp;
      return cmpText(a.codigo || a.placaSerial, b.codigo || b.placaSerial);
    });
  } else if (op.agruparPor === 'inspector') {
    filasOrdenadas.sort((a, b) => {
      const cInsp = cmpText(a.inspector || '', b.inspector || '');
      if (cInsp !== 0) return cInsp;
      const cEmp = cmpText(a.empresa || 'Sin empresa', b.empresa || 'Sin empresa');
      if (cEmp !== 0) return cEmp;
      return cmpText(a.codigo || a.placaSerial, b.codigo || b.placaSerial);
    });
  }

  const sumatorias = calcularSumatoriasControlHorometros(filasOrdenadas);

  type ColKey = Exclude<keyof ChoColumnasConfig, 'nombreMaquina' | 'horasReloj'>;
  type ColDef = {
    k: ColKey;
    w: number;
    th: string;
    td: (f: FilaControlHorometros, i: number) => string;
  };

  const renderHoroCell = (valor: string, horaReloj: string, cls: string, invalida?: boolean) => {
    const badgeInv = invalida && valor ? ' <span class="inv" title="Lectura por revisar">⚠️</span>' : '';
    const subHora = cols.horasReloj && horaReloj ? `<div class="mini-h">${esc(horaReloj)}</div>` : '';
    return `<td class="c ${cls}">${esc(valor)}${badgeInv}${subHora}</td>`;
  };

  const todasCols: ColDef[] = [
    { k: 'num', w: 3.4, th: '<th class="c">№</th>', td: (_f, i) => `<td class="c num">${i + 1}</td>` },
    { k: 'empresa', w: 11.2, th: '<th>EMPRESA</th>', td: (f) => `<td>${esc(f.empresa)}</td>` },
    {
      k: 'placaSerial',
      w: 12.2,
      th: '<th class="c">PLACA / SERIAL</th>',
      td: (f) => `<td class="c placa-col"><b>${esc(f.placaSerial || '—')}</b>${cols.nombreMaquina && f.codigo ? `<div class="mini">${esc(f.codigo)}</div>` : ''}</td>`,
    },
    {
      k: 'horoIniDia',
      w: 7.8,
      th: '<th class="c th-dia">☀️ HORÓMETRO<br/>INICIAL DÍA</th>',
      td: (f) => renderHoroCell(f.horoIniDia, f.horaIniDia, 'td-dia', f.diaInvalida),
    },
    {
      k: 'horoFinDia',
      w: 7.6,
      th: '<th class="c th-dia">☀️ HORÓMETRO<br/>FINAL DÍA</th>',
      td: (f) => renderHoroCell(f.horoFinDia, f.horaFinDia, 'td-dia', f.diaInvalida),
    },
    {
      k: 'horasDia',
      w: 6.0,
      th: '<th class="c th-dia-sum">☀️ TOTAL<br/>DÍA (h)</th>',
      td: (f) => `<td class="c td-dia-sum">${esc(f.horasDiaTxt)}</td>`,
    },
    {
      k: 'horoIniNoche',
      w: 8.1,
      th: '<th class="c th-noc">🌙 HORÓMETRO<br/>INICIAL NOCHE</th>',
      td: (f) => renderHoroCell(f.horoIniNoche, f.horaIniNoche, 'td-noc', f.nocheInvalida),
    },
    {
      k: 'horoFinNoche',
      w: 7.8,
      th: '<th class="c th-noc">🌙 HORÓMETRO<br/>FINAL NOCHE</th>',
      td: (f) => renderHoroCell(f.horoFinNoche, f.horaFinNoche, 'td-noc', f.nocheInvalida),
    },
    {
      k: 'horasNoche',
      w: 6.2,
      th: '<th class="c th-noc-sum">🌙 TOTAL<br/>NOCHE (h)</th>',
      td: (f) => `<td class="c td-noc-sum">${esc(f.horasNocheTxt)}</td>`,
    },
    {
      k: 'horasAmbos',
      w: 6.5,
      th: '<th class="c th-amb">∑ TOTAL<br/>AMBOS (h)</th>',
      td: (f) => `<td class="c td-amb">${esc(f.horasAmbosTxt)}</td>`,
    },
    { k: 'frente', w: 10.2, th: '<th>FRENTE</th>', td: (f) => `<td>${esc(f.frente)}</td>` },
    { k: 'observacion', w: 13.0, th: '<th>OBSERVACIÓN</th>', td: (f) => `<td class="obs">${esc(String(observaciones[f.machineryId] ?? '').trim())}</td>` },
  ];

  const colsActivas = todasCols.filter((c) => cols[c.k]);
  const colsFinal = colsActivas.length > 0 ? colsActivas : [todasCols[2]];
  const totalPeso = colsFinal.reduce((s, c) => s + c.w, 0) || 100;
  const colCount = colsFinal.length;

  const firstSumIdx = colsFinal.findIndex((c) => c.k === 'horasDia' || c.k === 'horasNoche' || c.k === 'horasAmbos');

  const renderFilaSumatoria = (claseTr: string, rotulo: string, res: ResumenSumatoriasHorometros): string => {
    if (firstSumIdx < 0) return '';
    const celdasDerecha: string[] = [];
    for (let j = firstSumIdx; j < colsFinal.length; j++) {
      const ck = colsFinal[j].k;
      if (ck === 'horasDia') {
        celdasDerecha.push(`<td class="c sum-val sum-dia">${esc(horasSumaTxt(res.totalDia, true))}</td>`);
      } else if (ck === 'horasNoche') {
        celdasDerecha.push(`<td class="c sum-val sum-noc">${esc(horasSumaTxt(res.totalNoche, true))}</td>`);
      } else if (ck === 'horasAmbos') {
        celdasDerecha.push(`<td class="c sum-val sum-amb">${esc(horasSumaTxt(res.totalAmbos, true))}</td>`);
      } else {
        celdasDerecha.push('<td></td>');
      }
    }
    if (firstSumIdx === 0) {
      return `<tr class="${claseTr}"><td colspan="${colCount}" class="tot-lbl">${esc(rotulo)}</td></tr><tr class="${claseTr}">${celdasDerecha.join('')}</tr>`;
    }
    return `<tr class="${claseTr}"><td colspan="${firstSumIdx}" class="tot-lbl">${esc(rotulo)}</td>${celdasDerecha.join('')}</tr>`;
  };

  // Agrupar filas para pintar encabezados y subtotales de grupo limpiamente
  const grupos: Array<{ key: string; titulo: string; filas: FilaControlHorometros[] }> = [];
  if (op.agruparPor === 'ninguno') {
    if (filasOrdenadas.length > 0) grupos.push({ key: '__all__', titulo: '', filas: filasOrdenadas });
  } else {
    for (const f of filasOrdenadas) {
      const key = op.agruparPor === 'empresa' ? (f.empresa || 'Sin empresa') : (f.inspector || inspectorCabecera);
      const prefijo = op.agruparPor === 'empresa' ? '🏢 EMPRESA:' : '👷 INSPECTOR:';
      const ult = grupos[grupos.length - 1];
      if (!ult || ult.key !== key) {
        grupos.push({ key, titulo: `${prefijo} ${key}`, filas: [f] });
      } else {
        ult.filas.push(f);
      }
    }
  }

  let idxGlobal = 0;
  const bloquesHtml = grupos.map((g) => {
    const headerGrupo = g.titulo
      ? `<tr class="grp"><td colspan="${colCount}">${esc(g.titulo)} (${g.filas.length})</td></tr>`
      : '';
    const filasGrupoHtml = g.filas.map((f) => {
      const filaIdx = idxGlobal++;
      return `<tr>
      ${colsFinal.map((c) => c.td(f, filaIdx)).join('\n      ')}
    </tr>`;
    }).join('\n    ');
    const subtotalGrupo = g.titulo && op.mostrarSubtotales && grupos.length > 1
      ? renderFilaSumatoria('subtot', `Subtotal ${g.key}:`, calcularSumatoriasControlHorometros(g.filas))
      : '';
    return [headerGrupo, filasGrupoHtml, subtotalGrupo].filter(Boolean).join('\n    ');
  }).join('\n    ');

  const filaTotalGeneral = filasOrdenadas.length > 0
    ? renderFilaSumatoria('tot-final', `SUMATORIA GENERAL (${filasOrdenadas.length} máquinas):`, sumatorias)
    : '';

  // Cuadro superior de sumatorias (solo muestra las cajas cuyas columnas están encendidas)
  const cajasResumen: string[] = [];
  if (cols.horasDia) {
    cajasResumen.push(`
      <div class="sum-box sum-box-dia">
        <div class="sum-k">☀️ SUMATORIA DÍA</div>
        <div class="sum-v">${esc(horasSumaTxt(sumatorias.totalDia, true))}</div>
        <div class="sum-s">${sumatorias.conLecturaDia} con lectura completa</div>
      </div>`);
  }
  if (cols.horasNoche) {
    cajasResumen.push(`
      <div class="sum-box sum-box-noc">
        <div class="sum-k">🌙 SUMATORIA NOCHE</div>
        <div class="sum-v">${esc(horasSumaTxt(sumatorias.totalNoche, true))}</div>
        <div class="sum-s">${sumatorias.conLecturaNoche} con lectura completa</div>
      </div>`);
  }
  if (cols.horasAmbos) {
    cajasResumen.push(`
      <div class="sum-box sum-box-amb">
        <div class="sum-k">∑ SUMATORIA AMBOS (DÍA + NOCHE)</div>
        <div class="sum-v">${esc(horasSumaTxt(sumatorias.totalAmbos, true))}</div>
        <div class="sum-s">${filasOrdenadas.length} máquinas en planilla</div>
      </div>`);
  }
  const resumenHtml = op.mostrarResumen && cajasResumen.length > 0
    ? `<div class="sum-bar">${cajasResumen.join('')}</div>`
    : '';

  const body = `
    <div class="meta">
      <span>${esMulti ? '<b>INSPECTORES:</b>' : '<b>INSPECTOR:</b>'} ${esc(inspectorCabecera)}</span>
      <span><b>FECHA:</b> ${esc(dmy(date))}</span>
      <span><b>DÍA:</b> ${esc(diaSemanaCaracas(date))}</span>
      <span><b>ALCANCE:</b> ${esc(turnoTxt)}</span>
    </div>
    ${resumenHtml}
    <table class="cho">
      <colgroup>
        ${colsFinal.map((c) => `<col style="width:${(Math.round((c.w / totalPeso) * 1000) / 10)}%"/>`).join('\n        ')}
      </colgroup>
      <thead><tr>
        ${colsFinal.map((c) => c.th).join('\n        ')}
      </tr></thead>
      <tbody>
        ${bloquesHtml || `<tr><td colspan="${colCount}" class="none">Sin máquinas asignadas en este alcance.</td></tr>`}
        ${filaTotalGeneral}
      </tbody>
    </table>
    ${op.mostrarFirma ? `<div class="firma"><div class="linea"></div><div class="rotulo">${esc(esMulti ? `Coordinación · ${nombres.length} inspectores` : `${inspectorCabecera} · Inspector`)}</div></div>` : ''}`;

  const extraCss = `
    @page{size:letter portrait;margin:9mm 7mm}
    @media screen{body{max-width:215.9mm;margin:0 auto;padding:9mm 7mm}}
    .top{gap:10px;align-items:center}
    .brand{gap:10px}
    .logo-box img{height:48px;width:auto}
    .logo-cap{font-size:8.5px;max-width:105px}
    .doc-title{font-size:19px;letter-spacing:.4px;line-height:1.08}
    .doc-sub{font-size:10px;margin-top:3px}
    .emit{font-size:9.5px}
    .rule{margin:7px 0 8px;height:3px}
    .company{font-size:10px;line-height:1.35;margin-bottom:5px}
    .company b{font-size:11px}
    .meta{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:10px;color:#111;margin:2px 0 6px;padding:5px 8px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:4px}
    .meta b{color:#1E3A5F}
    .sum-bar{display:flex;gap:8px;margin:0 0 8px}
    .sum-box{flex:1;border-radius:5px;padding:5px 8px;border:1px solid #CBD5E1}
    .sum-box-dia{background:#FFFBEB;border-color:#FCD34D}
    .sum-box-noc{background:#EEF2FF;border-color:#C7D2FE}
    .sum-box-amb{background:#ECFDF5;border-color:#86EFAC}
    .sum-k{font-size:8px;font-weight:800;letter-spacing:.25px;color:#334155}
    .sum-v{font-size:14px;font-weight:900;color:#0F172A;margin-top:1px;font-variant-numeric:tabular-nums}
    .sum-box-dia .sum-v{color:#92400E}
    .sum-box-noc .sum-v{color:#1E3A8A}
    .sum-box-amb .sum-v{color:#14532D}
    .sum-s{font-size:7.5px;color:#64748B;margin-top:1px}
    table.cho{width:100%;table-layout:fixed;border-collapse:collapse;font-size:8.5px;font-variant-numeric:tabular-nums}
    .cho thead{display:table-header-group}
    .cho tr{page-break-inside:avoid;break-inside:avoid}
    .cho th{background:#EEF2F7;color:#1E3A5F;border:1px solid #94A3B8;padding:3.5px 2px;font-size:7.2px;font-weight:800;letter-spacing:0;line-height:1.15;text-align:left;overflow-wrap:break-word;word-wrap:break-word}
    .cho th.c{text-align:center}
    .cho th.th-dia{background:#FEF3C7;color:#92400E}
    .cho th.th-dia-sum{background:#FDE68A;color:#78350F}
    .cho th.th-noc{background:#E0E7FF;color:#1E3A8A}
    .cho th.th-noc-sum{background:#C7D2FE;color:#1E3A8A}
    .cho th.th-amb{background:#DCFCE7;color:#14532D}
    .cho td{border:1px solid #94A3B8;padding:4px 2.5px;vertical-align:middle;min-height:20px;line-height:1.18;overflow-wrap:break-word;word-wrap:break-word;word-break:break-word}
    .cho .c{text-align:center}
    .cho td.c{white-space:nowrap}
    .cho td.c.placa-col{white-space:normal}
    .cho td.td-dia{background:#FFFDF5}
    .cho td.td-dia-sum{background:#FEF9C3;font-weight:800;color:#78350F}
    .cho td.td-noc{background:#F8FAFF}
    .cho td.td-noc-sum{background:#EEF2FF;font-weight:800;color:#1E3A8A}
    .cho td.td-amb{background:#F0FDF4;font-weight:900;color:#14532D}
    .cho .inv{font-size:8px}
    .cho .num{font-weight:800;font-size:8.2px}
    .cho .mini{color:#4B5563;font-size:7.3px;margin-top:1px;line-height:1.08;white-space:normal;text-align:center}
    .cho .mini-h{color:#64748B;font-size:6.8px;margin-top:1px;line-height:1.05;white-space:nowrap}
    .cho .obs{min-width:0;width:auto}
    .cho .none{color:#6B7280;text-align:center;padding:14px 0}
    .cho tr.grp td{background:#E2E8F0;color:#1E3A5F;font-weight:800;font-size:8.5px;padding:3.5px 6px;letter-spacing:.25px}
    .cho tr.subtot td{background:#F1F5F9;border-top:1.5px solid #64748B;font-size:8.2px;padding:3.5px 3px}
    .cho tr.tot-final td{background:#1E3A5F;color:#FFFFFF;border-color:#1E3A5F;font-size:8.8px;padding:5px 3px}
    .cho .tot-lbl{text-align:right;font-weight:800;padding-right:6px !important;white-space:normal !important}
    .cho .sum-val{font-weight:900;white-space:nowrap}
    .cho tr.subtot .sum-dia{background:#FEF3C7;color:#78350F}
    .cho tr.subtot .sum-noc{background:#E0E7FF;color:#1E3A8A}
    .cho tr.subtot .sum-amb{background:#DCFCE7;color:#14532D}
    .cho tr.tot-final .sum-dia{background:#B45309;color:#FFFFFF}
    .cho tr.tot-final .sum-noc{background:#1D4ED8;color:#FFFFFF}
    .cho tr.tot-final .sum-amb{background:#15803D;color:#FFFFFF}
    .firma{margin-top:26px;width:220px;page-break-inside:avoid;break-inside:avoid}
    .firma .linea{border-top:1px solid #111}
    .firma .rotulo{font-size:9.5px;color:#374151;text-align:center;margin-top:4px}
  `;

  const nombreArchivoInsp = nombres.length > 2 ? `${nombres.length} inspectores` : inspectorCabecera;
  const turnoSlug = shift === 'both' ? 'dia y noche' : shift === 'day' ? 'dia' : 'noche';
  const sufijosArchivo: string[] = [];
  if (op.agruparPor === 'empresa') sufijosArchivo.push('por empresa');
  else if (op.agruparPor === 'inspector') sufijosArchivo.push('por inspector');
  const huboCambioOpciones =
    (Object.keys(CHO_OPCIONES_DEFECTO.columnas) as (keyof ChoColumnasConfig)[]).some(
      (k) => cols[k] !== CHO_OPCIONES_DEFECTO.columnas[k],
    ) ||
    !op.mostrarResumen ||
    !op.mostrarSubtotales ||
    !op.mostrarFirma;
  if (huboCambioOpciones) sufijosArchivo.push('personalizado');
  const sufijoTxt = sufijosArchivo.length ? ` - ${sufijosArchivo.join(' - ')}` : '';

  const html = pdfDocument({
    title: 'CONTROL DE HORÓMETROS',
    subtitle: `👷 ${esMulti && nombres.length > 3 ? `${nombres.length} inspectores` : inspectorCabecera} · ${dmy(date)} · ${turnoTxt}`,
    body,
    extraCss,
    logos: op.logos,
  });

  const fileName = `Control de horometros - ${nombreArchivoInsp} - ${dmy(date)} ${turnoSlug}${sufijoTxt}`;
  return { html, fileName, sumatorias };
}

/**
 * Genera y descarga el PDF de la planilla en formato Carta Vertical (letter portrait).
 */
export async function generarControlHorometrosPdf(opts: {
  date: string;
  shift: ChoTurno;
  inspectorName: string;
  inspectorNames?: string[];
  filas: FilaControlHorometros[];
  observaciones: Record<string, string>;
  opciones?: ChoOpcionesPdf;
}): Promise<void> {
  const { html, fileName } = construirHtmlControlHorometros(opts);
  await exportPdf(html, fileName);
}
