// ENCARGADOS EXCLUSIVOS DE COCINA (03-dic-2026).
// Lógica pura sin imports de React ni Supabase para probarse en Node directo.

export type EncargadoCocina = {
  id: string;
  name: string;
  active: boolean;
};

export const MAX_NOMBRE_ENCARGADO = 80;

/** Limpia espacios múltiples y saltos de línea. */
export function limpiarNombreEncargado(v: unknown): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/** Normaliza texto para buscar y comparar sin mayúsculas ni acentos. */
export function normalizarTextoEncargado(v: unknown): string {
  return limpiarNombreEncargado(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Filtra los encargados activos del catálogo de Cocina por el texto del buscador,
 * ordenados alfabéticamente en español.
 */
export function filtrarEncargadosCocina(
  lista: readonly EncargadoCocina[] | null | undefined,
  busqueda: unknown,
): EncargadoCocina[] {
  const q = normalizarTextoEncargado(busqueda);
  return [...(lista ?? [])]
    .filter((e) => e && e.active !== false)
    .filter((e) => !q || normalizarTextoEncargado(e.name).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/**
 * Valida el nombre antes de crear o editar un encargado de Cocina.
 * Devuelve el motivo del error o null si es válido.
 */
export function validarNombreEncargado(
  nombre: unknown,
  existentes: readonly EncargadoCocina[] | null | undefined,
  idPropio?: string | null,
): string | null {
  const limpio = limpiarNombreEncargado(nombre);
  if (!limpio) return 'Escribe el nombre del encargado.';
  if (limpio.length < 2) return 'El nombre del encargado es muy corto.';
  if (limpio.length > MAX_NOMBRE_ENCARGADO) return `El nombre no puede pasar de ${MAX_NOMBRE_ENCARGADO} caracteres.`;

  const norm = normalizarTextoEncargado(limpio);
  const dup = (existentes ?? []).find(
    (e) => e && e.id !== idPropio && e.active !== false && normalizarTextoEncargado(e.name) === norm,
  );
  if (dup) return `Ya existe un encargado en Cocina llamado «${dup.name}».`;
  return null;
}

/** Si está marcado el check «Sin encargado», devuelve null; si no, el id elegido. */
export function resolverEncargadoSeleccion(
  sinEncargado: boolean,
  encargadoId: string | null | undefined,
): string | null {
  if (sinEncargado) return null;
  const limpio = String(encargadoId ?? '').trim();
  return limpio || null;
}

/** Asignación de un empleado de nómina bajo supervisión de un encargado de Cocina (07-dic-2026). */
export type EncargadoEmpleadoAsignacion = {
  employee_id: string;
  encargado_id: string;
  assigned_at?: string | null;
  assigned_by_nombre?: string | null;
};

/** Construye un mapa employee_id → encargado_id. */
export function mapaEncargadoPorEmpleado(
  asignaciones: readonly EncargadoEmpleadoAsignacion[] | null | undefined,
): Map<string, string> {
  const m = new Map<string, string>();
  for (const a of asignaciones ?? []) {
    if (!a) continue;
    const eid = String(a.employee_id ?? '').trim();
    const enc = String(a.encargado_id ?? '').trim();
    if (eid && enc) m.set(eid, enc);
  }
  return m;
}

/**
 * Resuelve el encargado de una entrega (empleado o contacto):
 *   1) Si la entrega trae `encargado_id` congelado (snapshot del día), manda ese.
 *   2) Si no, si es contacto usa `encargadoPorContacto`.
 *   3) Si es empleado de nómina usa `encargadoPorEmpleado`.
 */
export function resolverEncargadoDeEntrega(
  entrega: { encargado_id?: string | null; contacto_id?: string | null; employee_id?: string | null },
  encargadoPorContacto?: Map<string, string | null> | null,
  encargadoPorEmpleado?: Map<string, string | null> | null,
): string | null {
  const snap = String(entrega.encargado_id ?? '').trim();
  if (snap) return snap;
  const cid = String(entrega.contacto_id ?? '').trim();
  if (cid) {
    const cEnc = String(encargadoPorContacto?.get(cid) ?? '').trim();
    return cEnc || null;
  }
  const eid = String(entrega.employee_id ?? '').trim();
  if (eid) {
    const eEnc = String(encargadoPorEmpleado?.get(eid) ?? '').trim();
    return eEnc || null;
  }
  return null;
}

/** Cuenta cuántos empleados y cuántos contactos activos tiene asignados cada encargado. */
export function contarAsignadosPorEncargado(
  asignaciones: readonly EncargadoEmpleadoAsignacion[] | null | undefined,
  contactos: readonly { encargado_id?: string | null; active?: boolean | null }[] | null | undefined,
): Map<string, { empleados: number; contactos: number }> {
  const m = new Map<string, { empleados: number; contactos: number }>();
  const ensure = (id: string) => {
    let cur = m.get(id);
    if (!cur) { cur = { empleados: 0, contactos: 0 }; m.set(id, cur); }
    return cur;
  };
  for (const a of asignaciones ?? []) {
    const enc = String(a?.encargado_id ?? '').trim();
    if (enc) ensure(enc).empleados++;
  }
  for (const c of contactos ?? []) {
    if (!c || c.active === false) continue;
    const enc = String(c.encargado_id ?? '').trim();
    if (enc) ensure(enc).contactos++;
  }
  return m;
}
