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
import { cmpText, norm } from './text';
import { esDesincorporado } from './staffPayEstado';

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

export type MotivoInspectorInactivo = 'usuario_inactivo' | 'desincorporado';

export type PerfilInspectorEstadoMin = {
  id: string;
  full_name?: string | null;
  active?: boolean | null;
  archivado_en?: string | null;
  cedula?: string | null;
};

export type EmpleadoInspectorEstadoMin = {
  first_name?: string | null;
  last_name?: string | null;
  cedula?: string | null;
  status?: string | null;
};

const soloDigitos = (v?: string | null) => String(v ?? '').replace(/\D+/g, '');

const nombreEmpleadoNorm = (e: EmpleadoInspectorEstadoMin) =>
  norm(`${e.first_name ?? ''} ${e.last_name ?? ''}`.trim());

/**
 * Identifica qué inspectores (por `inspector_id`) están INACTIVOS o DESINCORPORADOS:
 *  1) Cuenta desactivada (`profiles.active === false`), archivada (`archivado_en != null`)
 *     o eliminada de `profiles` → `'usuario_inactivo'`.
 *  2) Ficha en `employees` con `status` desincorporado (`'inactivo'` o `'suspendido'`),
 *     cruzando primero por cédula (solo dígitos) y como respaldo por nombre completo
 *     normalizado (solo si no existe otro empleado activo con el mismo nombre) → `'desincorporado'`.
 *
 * El placeholder del sistema (`placeholderId`, p. ej. `🤖 MAQUINAS FALTANTES`) NUNCA se
 * marca como inactivo/desincorporado.
 */
export function resolverInspectoresInactivos(opts: {
  inspectores: readonly { id: string; name?: string | null }[];
  perfiles: readonly PerfilInspectorEstadoMin[];
  empleados: readonly EmpleadoInspectorEstadoMin[];
  placeholderId?: string | null;
}): Map<string, MotivoInspectorInactivo> {
  const { inspectores, perfiles, empleados, placeholderId } = opts;
  const out = new Map<string, MotivoInspectorInactivo>();
  if (!inspectores.length) return out;
  // Si todavía no llegó ni un solo perfil ni empleado, no ocultamos a nadie a ciegas.
  if (perfiles.length === 0 && empleados.length === 0) return out;

  const perfilById = new Map<string, PerfilInspectorEstadoMin>();
  for (const p of perfiles) {
    if (p?.id) perfilById.set(p.id, p);
  }

  // Índices de empleados por cédula y por nombre completo normalizado.
  // Si existe un empleado ACTIVO con la misma cédula o nombre, prevalece sobre un registro viejo inactivo.
  const empByCed = new Map<string, { activo: boolean; desinc: boolean }>();
  const empByName = new Map<string, { activo: boolean; desinc: boolean }>();
  for (const e of empleados) {
    const st = String(e?.status ?? '').trim().toLowerCase();
    const desinc = esDesincorporado(st);
    const activo = st === 'activo';
    const ced = soloDigitos(e?.cedula);
    if (ced) {
      const cur = empByCed.get(ced) ?? { activo: false, desinc: false };
      if (activo) cur.activo = true;
      if (desinc) cur.desinc = true;
      empByCed.set(ced, cur);
    }
    const nm = nombreEmpleadoNorm(e);
    if (nm) {
      const cur = empByName.get(nm) ?? { activo: false, desinc: false };
      if (activo) cur.activo = true;
      if (desinc) cur.desinc = true;
      empByName.set(nm, cur);
    }
  }

  for (const insp of inspectores) {
    const id = insp?.id;
    if (!id || (placeholderId && id === placeholderId)) continue;

    if (perfiles.length > 0) {
      const perf = perfilById.get(id);
      if (!perf || perf.active === false || !!perf.archivado_en) {
        out.set(id, 'usuario_inactivo');
        continue;
      }
      const ced = soloDigitos(perf.cedula);
      if (ced && empByCed.has(ced)) {
        const stCed = empByCed.get(ced)!;
        if (stCed.desinc && !stCed.activo) {
          out.set(id, 'desincorporado');
          continue;
        }
        // Si tiene cédula y está activo en nómina, no hacemos fallback ambiguo por nombre.
        if (stCed.activo) continue;
      }
      const nm = norm(perf.full_name || insp.name || '');
      if (nm && empByName.has(nm)) {
        const stNm = empByName.get(nm)!;
        if (stNm.desinc && !stNm.activo) {
          out.set(id, 'desincorporado');
        }
      }
    } else if (empleados.length > 0) {
      const nm = norm(insp.name || '');
      if (nm && empByName.has(nm)) {
        const stNm = empByName.get(nm)!;
        if (stNm.desinc && !stNm.activo) {
          out.set(id, 'desincorporado');
        }
      }
    }
  }

  return out;
}

/** Filtra una lista de inspectores o grupos de Resumen ocultando inactivos/desincorporados si el check está activo. */
export function filtrarInspectoresPorActividad<T extends { id: string }>(
  lista: readonly T[],
  ocultarInactivos: boolean,
  inactivosMap: ReadonlyMap<string, MotivoInspectorInactivo>,
): { visibles: T[]; ocultos: number; totalInactivos: number } {
  let totalInactivos = 0;
  for (const item of lista) {
    if (inactivosMap.has(item.id)) totalInactivos++;
  }
  if (!ocultarInactivos) {
    return { visibles: [...lista], ocultos: 0, totalInactivos };
  }
  const visibles = lista.filter((item) => !inactivosMap.has(item.id));
  return { visibles, ocultos: lista.length - visibles.length, totalInactivos };
}

export function etiquetaMotivoInactivo(motivo?: MotivoInspectorInactivo | null): string | null {
  if (motivo === 'desincorporado') return '🚫 Desincorporado';
  if (motivo === 'usuario_inactivo') return '⛔ Inactivo';
  return null;
}
