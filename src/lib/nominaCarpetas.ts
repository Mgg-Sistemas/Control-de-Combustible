// 📁 CARPETAS / GRUPOS DE PERÍODOS EN PAGO A PERSONAL (08-dic-2026)
// Lógica pura sin dependencias de red para:
// - Validar nombres de carpetas sin duplicados activos
// - Agrupar períodos por carpeta activa (dejando en "sueltos" los sin carpeta o huérfanos)
// - Filtrar por búsqueda (coincide por período, fecha, estado O nombre de la carpeta)
// - Totalizar por grupo en US$ y en Bs. (respetando la tasa propia de cada período)

import type { StaffPayFolder, StaffPayPeriod } from '../types/database';
import { norm } from './text';
import { calcularVesDesdeUsd, round2 } from './nominaBimonetario';
import { PAGO_STATUS_META } from './statusMeta';

export const MAX_NOMBRE_CARPETA = 80;

export const COLORES_CARPETA: ReadonlyArray<{ label: string; hex: string }> = [
  { label: 'Azul', hex: '#1E3A5F' },
  { label: 'Esmeralda', hex: '#0F766E' },
  { label: 'Morado', hex: '#7C3AED' },
  { label: 'Ámbar', hex: '#B45309' },
  { label: 'Cielo', hex: '#0369A1' },
  { label: 'Gris', hex: '#475569' },
  { label: 'Rojo', hex: '#DC2626' },
];

export type FiltroVistaCarpetas = 'todos' | 'carpetas' | 'sueltos';

export type TotalGrupoCarpetas = {
  cantidad: number;
  totalUsd: number;
  totalVes: number;
  conTasaCount: number;
  sinTasaCount: number;
  borradores: number;
  aprobadas: number;
  pagadas: number;
  dateFrom: string | null;
  dateTo: string | null;
};

export type GrupoCarpeta = {
  folder: StaffPayFolder;
  items: StaffPayPeriod[];
  totalEnCarpeta: number;
  totales: TotalGrupoCarpetas;
};

export type ResultadoAgrupacionCarpetas = {
  carpetas: GrupoCarpeta[];
  sueltos: StaffPayPeriod[];
  totalesSueltos: TotalGrupoCarpetas;
  totalCarpetasActivas: number;
  totalPeriodosEnCarpetas: number;
  totalPeriodosSueltos: number;
};

const TYPE_LABEL_BUSQ: Record<string, string> = { dia: 'Día', semana: 'Semana', quincena: 'Quincena' };
const MODE_LABEL_BUSQ: Record<string, string> = { hora: 'Por hora', dia: 'Por día', semana: 'Por semana' };

function fmtDMYLocal(iso?: string | null): string {
  const [y, m, d] = String(iso || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso || '');
}

export function limpioNombreCarpeta(v: unknown): string {
  return String(v ?? '').trim().replace(/\s+/g, ' ');
}

/** Valida nombre de carpeta nueva o renombrada. Devuelve mensaje de error o null si es válido. */
export function validarNombreCarpeta(
  nombre: unknown,
  existentes: ReadonlyArray<Pick<StaffPayFolder, 'id' | 'name' | 'archived'>> = [],
  omitirId?: string | null,
): string | null {
  const limpio = limpioNombreCarpeta(nombre);
  if (!limpio) return 'Escribe un nombre para la carpeta (ej. "1era Semana de Diciembre").';
  if (limpio.length > MAX_NOMBRE_CARPETA) {
    return `El nombre de la carpeta no puede superar ${MAX_NOMBRE_CARPETA} caracteres.`;
  }
  const nk = norm(limpio);
  const dup = existentes.find((f) => !f.archived && f.id !== omitirId && norm(f.name) === nk);
  if (dup) return `Ya existe una carpeta activa llamada "${dup.name}".`;
  return null;
}

/** Suma montos en US$ y Bs., conteo de estados y rango de fechas de un conjunto de períodos. */
export function sumarPeriodosCarpeta(
  periodos: ReadonlyArray<StaffPayPeriod>,
  resolverTasa: (p: StaffPayPeriod) => number | null,
): TotalGrupoCarpetas {
  let totalUsd = 0;
  let totalVes = 0;
  let conTasaCount = 0;
  let sinTasaCount = 0;
  let borradores = 0;
  let aprobadas = 0;
  let pagadas = 0;
  let dateFrom: string | null = null;
  let dateTo: string | null = null;

  for (const p of periodos) {
    const usdAmt = Number(p.total_amount) || 0;
    totalUsd += usdAmt;
    const tasa = resolverTasa(p);
    if (tasa && tasa > 0) {
      totalVes += calcularVesDesdeUsd(usdAmt, tasa);
      conTasaCount += 1;
    } else {
      sinTasaCount += 1;
    }
    if (p.status === 'borrador') borradores += 1;
    else if (p.status === 'aprobada') aprobadas += 1;
    else if (p.status === 'pagada') pagadas += 1;

    if (p.date_from && (!dateFrom || p.date_from < dateFrom)) dateFrom = p.date_from;
    if (p.date_to && (!dateTo || p.date_to > dateTo)) dateTo = p.date_to;
  }

  return {
    cantidad: periodos.length,
    totalUsd: round2(totalUsd),
    totalVes: round2(totalVes),
    conTasaCount,
    sinTasaCount,
    borradores,
    aprobadas,
    pagadas,
    dateFrom,
    dateTo,
  };
}

/** Evalúa si un período coincide con la búsqueda (considerando también el nombre de su carpeta). */
export function coincideBusquedaPeriodo(
  p: StaffPayPeriod,
  nq: string,
  folderName?: string | null,
  companyLabel?: string | null,
): boolean {
  if (!nq) return true;
  const texto = [
    p.name,
    TYPE_LABEL_BUSQ[p.period_type] ?? p.period_type,
    fmtDMYLocal(p.date_from),
    fmtDMYLocal(p.date_to),
    MODE_LABEL_BUSQ[p.mode] ?? p.mode,
    PAGO_STATUS_META[p.status]?.label ?? p.status,
    companyLabel ?? '',
    folderName ?? '',
  ].join(' ');
  return norm(texto).includes(nq);
}

/** Orden estándar de períodos: primero sort_order manual ascendente (null=0), luego created_at descendente. */
export function ordenarPeriodos(periodos: ReadonlyArray<StaffPayPeriod>): StaffPayPeriod[] {
  return periodos.slice().sort((a, b) => {
    const sa = a.sort_order ?? 0;
    const sb = b.sort_order ?? 0;
    if (sa !== sb) return sa - sb;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

/**
 * Calcula los nuevos `sort_order` (10, 20, 30...) al subir o bajar un período dentro de una lista.
 * Devuelve únicamente los períodos cuyo `sort_order` cambió para minimizar escrituras en BD.
 */
export function reordenarListaPeriodos(
  lista: ReadonlyArray<StaffPayPeriod>,
  periodId: string,
  direccion: 'subir' | 'bajar',
): Array<{ id: string; sort_order: number }> {
  const idx = lista.findIndex((p) => p.id === periodId);
  if (idx < 0) return [];
  const targetIdx = direccion === 'subir' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= lista.length) return [];

  const reordenada = lista.slice();
  const [moved] = reordenada.splice(idx, 1);
  reordenada.splice(targetIdx, 0, moved);

  const cambios: Array<{ id: string; sort_order: number }> = [];
  reordenada.forEach((p, i) => {
    const nuevo = (i + 1) * 10;
    if ((p.sort_order ?? null) !== nuevo) {
      cambios.push({ id: p.id, sort_order: nuevo });
    }
  });
  return cambios;
}

/** Orden estándar de carpetas activas: sort_order ascendente, luego las más recientes primero. */
export function ordenarCarpetasActivas(folders: ReadonlyArray<StaffPayFolder>): StaffPayFolder[] {
  return folders
    .filter((f) => !f.archived)
    .slice()
    .sort((a, b) => {
      const sa = Number(a.sort_order) || 0;
      const sb = Number(b.sort_order) || 0;
      if (sa !== sb) return sa - sb;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
}

/**
 * Agrupa los períodos en carpetas activas y períodos sueltos.
 * Invariante clave: si un período apunta a una carpeta archivada o inexistente,
 * cae en `sueltos` para que jamás desaparezca de pantalla.
 */
export function agruparPeriodosPorCarpetas(opts: {
  periods: ReadonlyArray<StaffPayPeriod>;
  folders: ReadonlyArray<StaffPayFolder>;
  query?: string;
  filtroVista?: FiltroVistaCarpetas;
  resolverTasa: (p: StaffPayPeriod) => number | null;
  companyName: (id: string | null) => string;
}): ResultadoAgrupacionCarpetas {
  const { periods, folders, query = '', filtroVista = 'todos', resolverTasa, companyName } = opts;
  const nq = norm(query);
  const activas = ordenarCarpetasActivas(folders);
  const carpetaPorId = new Map<string, StaffPayFolder>(activas.map((f) => [f.id, f]));

  const periodosPorCarpeta = new Map<string, StaffPayPeriod[]>();
  for (const f of activas) periodosPorCarpeta.set(f.id, []);

  const allSueltos: StaffPayPeriod[] = [];
  let totalPeriodosEnCarpetas = 0;

  for (const p of periods) {
    const fid = p.folder_id ?? null;
    if (fid && carpetaPorId.has(fid)) {
      periodosPorCarpeta.get(fid)!.push(p);
      totalPeriodosEnCarpetas += 1;
    } else {
      allSueltos.push(p);
    }
  }

  const carpetas: GrupoCarpeta[] = [];
  if (filtroVista !== 'sueltos') {
    for (const f of activas) {
      const todosDeCarpeta = ordenarPeriodos(periodosPorCarpeta.get(f.id) ?? []);
      const matchNombreCarpeta = Boolean(nq && norm(f.name).includes(nq));
      const mostrados = !nq || matchNombreCarpeta
        ? todosDeCarpeta
        : todosDeCarpeta.filter((p) => coincideBusquedaPeriodo(p, nq, f.name, companyName(p.company_id)));

      if (nq && !matchNombreCarpeta && mostrados.length === 0) continue;

      carpetas.push({
        folder: f,
        items: mostrados,
        totalEnCarpeta: todosDeCarpeta.length,
        totales: sumarPeriodosCarpeta(mostrados, resolverTasa),
      });
    }
  }

  const sueltos = filtroVista === 'carpetas'
    ? []
    : ordenarPeriodos(allSueltos.filter((p) => coincideBusquedaPeriodo(p, nq, '', companyName(p.company_id))));

  return {
    carpetas,
    sueltos,
    totalesSueltos: sumarPeriodosCarpeta(sueltos, resolverTasa),
    totalCarpetasActivas: activas.length,
    totalPeriodosEnCarpetas,
    totalPeriodosSueltos: allSueltos.length,
  };
}
