// ============================================================================
// ✅ CHECK MÁQUINA — ESTATUS, FILTROS Y RESUMEN (21/12/2026).
//
// Helper puro compartido entre:
//   - src/components/CheckMaquinaModal.tsx (PC / Inspecciones)
//   - src/screens/SupervisorScreen.tsx (Vista de inspector / Teléfono)
//
// Resuelve dos inconsistencias detectadas con los casos de:
//   1) Carlos Ely Arienta (3 asignadas, las 3 inactivas o en espera): la lista
//      de inspectores contaba 3, pero «SUYAS» salía vacía («Sin resultados»).
//   2) Javier López (18 día): «Resumen» ocultaba averiadas, inactivas y en
//      espera de instrucciones, y no mostraba el estatus actual de cada fila.
//
// Reglas:
//   · «SUYAS» y «Resumen» incluyen TODAS las máquinas realmente asignadas
//     (activas, averiadas, inactivas y en espera de instrucciones).
//   · «Todas» y «Pendientes» siguen mostrando solo las máquinas operativas
//     (active !== false && operational !== false && !en_espera) para no
//     asignar por error máquinas fuera de servicio.
// ============================================================================
import { cmpText } from './text';

export type EstadoCheckKey = 'activa' | 'averiada' | 'inactiva' | 'en_espera';
export type EstadoCheckFiltro = 'todas' | EstadoCheckKey;

export type MaquinaEstadoMin = {
  id: string;
  code?: string | null;
  active?: boolean | null;
  operational?: boolean | null;
  en_espera?: boolean | null;
};

export type SlotAsignacionMin = { id: string | null; name: string };
export type MapaAsignaciones = Record<string, { day?: SlotAsignacionMin; night?: SlotAsignacionMin }>;

export type InfoEstadoCheck = {
  key: EstadoCheckKey;
  label: string;
  shortLabel: string;
  icon: string;
  /** true solo si está activa, operativa y NO está en espera (asignable a nuevos inspectores). */
  asignable: boolean;
};

export type ConteoEstadosCheck = {
  total: number;
  activas: number;
  averiadas: number;
  inactivas: number;
  enEspera: number;
  noOperativas: number;
};

/** Clasifica una máquina según su estatus real en Catálogo. */
export function estadoCheckMaquina(m: MaquinaEstadoMin | null | undefined): InfoEstadoCheck {
  if (m?.active === false) {
    return { key: 'inactiva', label: 'INACTIVA', shortLabel: 'INACTIVA', icon: '⛔', asignable: false };
  }
  if (m?.en_espera === true) {
    return { key: 'en_espera', label: 'EN ESPERA DE INSTRUCCIONES', shortLabel: 'EN ESPERA', icon: '⏸️', asignable: false };
  }
  if (m?.operational === false) {
    return { key: 'averiada', label: 'AVERIADA', shortLabel: 'AVERIADA', icon: '🔴', asignable: false };
  }
  return { key: 'activa', label: 'ACTIVA', shortLabel: 'ACTIVA', icon: '🟢', asignable: true };
}

/** ¿La máquina está activa, operativa y fuera de espera? (elegible para nuevas asignaciones) */
export function necesitaInspectorCheck(m: MaquinaEstadoMin | null | undefined): boolean {
  return !!m && m.active !== false && m.operational !== false && !m.en_espera;
}

/** Cuenta máquinas por estatus (una sola vez por id único). */
export function contarEstadosMaquinas<T extends MaquinaEstadoMin>(lista: T[]): ConteoEstadosCheck {
  const vistos = new Set<string>();
  let activas = 0;
  let averiadas = 0;
  let inactivas = 0;
  let enEspera = 0;
  for (const m of lista) {
    if (!m || vistos.has(m.id)) continue;
    vistos.add(m.id);
    const est = estadoCheckMaquina(m).key;
    if (est === 'inactiva') inactivas++;
    else if (est === 'en_espera') enEspera++;
    else if (est === 'averiada') averiadas++;
    else activas++;
  }
  const noOperativas = averiadas + inactivas + enEspera;
  return {
    total: activas + noOperativas,
    activas,
    averiadas,
    inactivas,
    enEspera,
    noOperativas,
  };
}

/**
 * Texto compacto de desglose cuando hay máquinas no operativas, ej.:
 *   "3 inactiva(s)" · "2 averiada(s) · 1 en espera" · "" (si todas están activas)
 */
export function textoDesgloseEstados(c: ConteoEstadosCheck): string {
  const partes: string[] = [];
  if (c.averiadas > 0) partes.push(`${c.averiadas} averiada(s)`);
  if (c.inactivas > 0) partes.push(`${c.inactivas} inactiva(s)`);
  if (c.enEspera > 0) partes.push(`${c.enEspera} en espera`);
  return partes.join(' · ');
}

/** Máquinas realmente asignadas a un inspector (cualquier turno, incluyendo inactivas, en espera y averiadas). */
export function maquinasAsignadasDe<T extends MaquinaEstadoMin>(
  machines: T[],
  assignMap: MapaAsignaciones,
  inspectorId: string,
): T[] {
  return machines.filter((m) => {
    const s = assignMap[m.id];
    return !!s && (s.day?.id === inspectorId || s.night?.id === inspectorId);
  });
}

/** Conteo y desglose de un inspector sobre la lista real de máquinas. */
export function resumenInspectorLista<T extends MaquinaEstadoMin>(
  machines: T[],
  assignMap: MapaAsignaciones,
  inspectorId: string,
): ConteoEstadosCheck {
  return contarEstadosMaquinas(maquinasAsignadasDe(machines, assignMap, inspectorId));
}

/**
 * Filtra las máquinas para la pestaña ASIGNAR del Check Máquina:
 *   - 'mine' (SUYAS): TODAS las asignadas al inspector (activas, averiadas, inactivas y en espera),
 *     con filtro opcional por estatus y búsqueda de texto.
 *   - 'all' / 'pending': mantiene solo máquinas asignables (activas, operativas y no en espera).
 */
export function filtrarMaquinasCheck<T extends MaquinaEstadoMin>(opts: {
  machines: T[];
  assignMap: MapaAsignaciones;
  checkFilter: 'mine' | 'all' | 'pending';
  inspectorId: string;
  estadoFilter?: EstadoCheckFiltro;
  matchSearch: (m: T) => boolean;
  faltaTurno: (m: T) => { day: boolean; night: boolean };
}): T[] {
  const { machines, assignMap, checkFilter, inspectorId, estadoFilter = 'todas', matchSearch, faltaTurno } = opts;
  if (checkFilter === 'mine') {
    return maquinasAsignadasDe(machines, assignMap, inspectorId)
      .filter((m) => estadoFilter === 'todas' || estadoCheckMaquina(m).key === estadoFilter)
      .filter(matchSearch);
  }
  return machines.filter((m) => {
    if (!necesitaInspectorCheck(m)) return false;
    if (!matchSearch(m)) return false;
    if (checkFilter === 'pending') {
      const f = faltaTurno(m);
      return f.day || f.night;
    }
    return true;
  });
}

export type GrupoResumenInspector<T extends MaquinaEstadoMin> = {
  id: string;
  name: string;
  day: T[];
  night: T[];
  estados: ConteoEstadosCheck;
};

/**
 * Agrupa TODAS las máquinas asignadas (activas, averiadas, inactivas y en espera)
 * por inspector y turno (☀️ Día / 🌙 Noche), calculando también el conteo único
 * por estatus para la cabecera del acordeón.
 */
export function agruparResumenPorInspector<T extends MaquinaEstadoMin>(
  machines: T[],
  assignMap: MapaAsignaciones,
): GrupoResumenInspector<T>[] {
  const byId: Record<string, { id: string; name: string; day: T[]; night: T[] }> = {};
  const ensure = (id: string, name: string) => (byId[id] ||= { id, name, day: [], night: [] });
  for (const m of machines) {
    const s = assignMap[m.id];
    if (!s) continue;
    if (s.day?.id) ensure(s.day.id, s.day.name).day.push(m);
    if (s.night?.id) ensure(s.night.id, s.night.name).night.push(m);
  }
  return Object.values(byId)
    .map((g) => {
      g.day.sort((a, b) => cmpText(a.code ?? '', b.code ?? ''));
      g.night.sort((a, b) => cmpText(a.code ?? '', b.code ?? ''));
      return {
        ...g,
        estados: contarEstadosMaquinas([...g.day, ...g.night]),
      };
    })
    .sort((a, b) => cmpText(a.name, b.name));
}
