// Lecturas y escrituras del catálogo exclusivo de encargados de Cocina (`comida_encargados`).
// Nunca toca la tabla `encargados` de Mangueras/Fabricación.
import { supabase, selectAllRows } from './supabase';
import { EncargadoCocina, EncargadoEmpleadoAsignacion, limpiarNombreEncargado } from './comidaEncargados';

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

export async function cambiarEstadoEncargadoCocina(
  id: string,
  active: boolean,
): Promise<{ encargado?: EncargadoCocina; error?: string }> {
  const { data, error } = await supabase
    .from('comida_encargados')
    .update({ active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, name, active');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return { encargado: mapEncargado(data[0]) };
}

const esTablaFaltante = (e: any) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /relation .* does not exist|could not find the table|schema cache/i.test(String(e?.message ?? ''));

export async function cargarAsignacionesEncargadoEmpleados(): Promise<{
  asignaciones: EncargadoEmpleadoAsignacion[];
  sinTabla: boolean;
}> {
  try {
    const rows = await selectAllRows(
      'comida_encargado_empleados',
      'employee_id, encargado_id, assigned_at, assigned_by_nombre',
      undefined,
      'employee_id',
    );
    const asignaciones: EncargadoEmpleadoAsignacion[] = (rows as any[]).map((r) => ({
      employee_id: String(r.employee_id),
      encargado_id: String(r.encargado_id),
      assigned_at: r.assigned_at ?? null,
      assigned_by_nombre: r.assigned_by_nombre ?? null,
    }));
    return { asignaciones, sinTabla: false };
  } catch (e: any) {
    if (esTablaFaltante(e)) return { asignaciones: [], sinTabla: true };
    throw e;
  }
}

export async function asignarEmpleadoAEncargado(opts: {
  employeeId: string;
  encargadoId: string;
  assignedBy?: string | null;
  assignedByNombre?: string | null;
}): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_encargado_empleados')
    .upsert(
      {
        employee_id: opts.employeeId,
        encargado_id: opts.encargadoId,
        assigned_at: new Date().toISOString(),
        assigned_by: opts.assignedBy ?? null,
        assigned_by_nombre: opts.assignedByNombre ?? null,
      },
      { onConflict: 'employee_id' },
    )
    .select('employee_id');
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_encargado_empleados en Supabase (corre el SQL de encargados).' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return {};
}

export async function quitarEmpleadoDeEncargado(employeeId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_encargado_empleados')
    .delete()
    .eq('employee_id', employeeId)
    .select('employee_id');
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_encargado_empleados en Supabase.' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return {};
}

export async function asignarContactoAEncargado(
  contactoId: string,
  encargadoId: string | null,
): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_contactos')
    .update({ encargado_id: encargadoId })
    .eq('id', contactoId)
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_ENCARGADO_COCINA };
  return {};
}
