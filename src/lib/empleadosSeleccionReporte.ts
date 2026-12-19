// ── ☑️ SELECCIÓN MANUAL DE PERSONAS PARA 📊 REPORTE EN EMPLEADOS (19-dic-2026) ──
// Lógica pura (sin React ni Supabase) para seleccionar empleados específicos por ID,
// conservando la selección al cambiar búsquedas o filtros, y resolver la lista final
// que entra al 📊 Reporte PDF respetando el orden activo (A→Z o Z→A).

export interface EmpleadoSeleccionMin {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
}

/** Alterna la selección de un empleado por ID (inmutable). */
export function toggleSeleccionEmpleado(actual: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(actual);
  if (next.has(id)) next.delete(id);
  else if (id) next.add(id);
  return next;
}

/** Agrega a la selección actual todos los IDs de la lista visible (inmutable). */
export function marcarVisiblesEnSeleccion(
  actual: ReadonlySet<string>,
  visibles: readonly { id: string }[],
): Set<string> {
  const next = new Set(actual);
  for (const e of visibles || []) {
    if (e?.id) next.add(e.id);
  }
  return next;
}

/** Quita de la selección actual todos los IDs de la lista visible (inmutable). */
export function desmarcarVisiblesDeSeleccion(
  actual: ReadonlySet<string>,
  visibles: readonly { id: string }[],
): Set<string> {
  const next = new Set(actual);
  for (const e of visibles || []) {
    if (e?.id) next.delete(e.id);
  }
  return next;
}

/**
 * Resuelve la lista exacta de empleados que entra al 📊 Reporte PDF:
 * - Si `seleccionIds` está vacío → devuelve `visibles` tal cual (comportamiento histórico).
 * - Si `seleccionIds` tiene 1+ IDs → devuelve esos empleados desde `todos` (así no se pierden
 *   personas marcadas antes de usar el buscador), ordenados con `compararOrden` si se provee.
 */
export function resolverEmpleadosParaReporte<T extends EmpleadoSeleccionMin>(
  todos: readonly T[],
  visibles: readonly T[],
  seleccionIds: ReadonlySet<string>,
  compararOrden?: (a: T, b: T) => number,
): { lista: T[]; esSeleccionManual: boolean } {
  if (!seleccionIds || seleccionIds.size === 0) {
    return { lista: [...(visibles || [])], esSeleccionManual: false };
  }
  const elegidos = (todos || []).filter((e) => e?.id && seleccionIds.has(e.id));
  if (compararOrden) elegidos.sort(compararOrden);
  return { lista: elegidos, esSeleccionManual: true };
}

/** Etiqueta legible para mostrar en el encabezado del PDF cuando hay selección manual. */
export function etiquetaSeleccionManualReporte(cantidad: number): string | null {
  const n = Number(cantidad) || 0;
  if (n <= 0) return null;
  return `Selección manual: ${n} persona${n === 1 ? '' : 's'}`;
}
