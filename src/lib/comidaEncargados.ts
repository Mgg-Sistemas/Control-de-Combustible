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
