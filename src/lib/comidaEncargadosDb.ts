// Lecturas y escrituras del catálogo exclusivo de encargados de Cocina (`comida_encargados`).
// Nunca toca la tabla `encargados` de Mangueras/Fabricación.
import { supabase, selectAllRows } from './supabase';
import { EncargadoCocina, limpiarNombreEncargado } from './comidaEncargados';

export const SIN_PERMISO_ENCARGADO_COCINA =
  'No se guardó: hace falta permiso de escritura o completo en Distribución de comida.';

function mapEncargado(r: any): EncargadoCocina {
  return {
    id: String(r.id),
    name: limpiarNombreEncargado(r.name),
    active: r.active !== false,
  };
}

export async function cargarEncargadosCocina(): Promise<EncargadoCocina[]> {
  const rows = await selectAllRows('comida_encargados', 'id, name, active');
  return (rows as any[])
    .map(mapEncargado)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function crearEncargadoCocina(
  nombre: string,
): Promise<{ encargado?: EncargadoCocina; error?: string }> {
  const limpio = limpiarNombreEncargado(nombre);
  const { data, error } = await supabase
    .from('comida_encargados')
    .insert({ name: limpio, active: true })
    .select('id, name, active');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return { encargado: mapEncargado(data[0]) };
}

export async function editarEncargadoCocina(
  id: string,
  nombre: string,
): Promise<{ encargado?: EncargadoCocina; error?: string }> {
  const limpio = limpiarNombreEncargado(nombre);
  const { data, error } = await supabase
    .from('comida_encargados')
    .update({ name: limpio, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, name, active');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return { encargado: mapEncargado(data[0]) };
}
