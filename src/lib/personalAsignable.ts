// SUPERVISORES Y COORDINADORES ELEGIBLES (09-sep-2026).
//
// Cinco pantallas hacían LA MISMA consulta por su cuenta para ofrecer a quién
// asignarle una máquina o una guardia:
//
//   supabase.from('profiles').select('id, full_name, role')
//     .in('role', ['supervisor', 'coordinador_patio']).order('full_name')
//
// Ninguna dejaba fuera a la gente archivada, así que quien ya no trabaja seguía
// apareciendo como asignable. Es el paso 06 del patrón: la parte que se olvida
// cuando el sistema no tiene una fuente única de usuarios.
//
// Se quita lo APAGADO y lo ARCHIVADO. Al principio solo se quitaba lo archivado,
// porque `profiles.active` no mandaba nada en la base y podía haber gente marcada
// como inactiva que seguía trabajando. Desde el 09-09-2026 eso ya no es así:
// `current_role()` termina en `and p.active`, o sea que una cuenta apagada no
// tiene rol y no pasa ninguna puerta. Ofrecerla como asignable era ofrecer a
// alguien que no puede hacer el trabajo.

import { supabase, selectAllRows } from './supabase';
import { soloEnUso, faltaColumnaArchivo } from './cicloVidaUsuario';
import type { EmpleadoInspectorEstadoMin, PerfilInspectorEstadoMin } from './checkMaquinaResumen';

/** Los roles que pueden recibir una asignación de máquina o de guardia. */
export const ROLES_ASIGNABLES = ['supervisor', 'coordinador_patio'] as const;

/** 🧑‍✈️ Para asignar MÁQUINAS también entra el COORDINADOR DE INSPECTORES
 *  (06-nov-2026, a pedido: «a un coordinador de inspectores se le pueden asignar
 *  máquinas, y salen en la gráfica de eficiencia»). Las guardias y la supervisión
 *  siguen con la lista de siempre: solo cambia a quién se le asigna una máquina. */
export const ROLES_ASIGNABLES_MAQUINAS = [...ROLES_ASIGNABLES, 'coordinador_inspectores'] as const;

export type PersonaAsignable = {
  id: string;
  full_name: string | null;
  role?: string | null;
  cedula?: string | null;
  archivado_en?: string | null;
};

/**
 * Supervisores y coordinadores que se pueden asignar, sin los archivados.
 *
 * `campos` permite pedir algo más (por ejemplo la cédula) sin duplicar la
 * consulta. Si la columna del archivo todavía no existe —porque no se ha
 * corrido el SQL 01— se reintenta sin ella y se devuelve la lista completa,
 * que es exactamente como se comportaba antes. Nunca se queda en blanco.
 */
export async function personalAsignable(campos = 'id, full_name, role', roles: readonly string[] = ROLES_ASIGNABLES): Promise<PersonaAsignable[]> {
  const pedir = async (sel: string) =>
    supabase.from('profiles').select(sel)
      .in('role', roles as string[])
      .eq('active', true)          // apagado = sin rol desde el 09-09-2026
      .order('full_name');

  let { data, error } = await pedir(campos + ', archivado_en');
  if (error && faltaColumnaArchivo(error.message)) {
    ({ data, error } = await pedir(campos));   // sin el SQL corrido: como antes
  }
  if (error) throw error;
  return soloEnUso((data ?? []) as unknown as PersonaAsignable[]);
}

/**
 * Carga el estado real de cuentas (`profiles`) y fichas (`employees`) para que
 * CHECK MÁQUINA pueda identificar y ocultar inspectores inactivos o desincorporados
 * tanto en «📋 Resumen» como en «👮 Asignar». Tolerante si falta `archivado_en`.
 */
export async function cargarEstadoInspectoresParaCheck(): Promise<{
  perfiles: PerfilInspectorEstadoMin[];
  empleados: EmpleadoInspectorEstadoMin[];
}> {
  const pedirPerfiles = async (): Promise<PerfilInspectorEstadoMin[]> => {
    try {
      let { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, active, cedula, archivado_en');
      if (error && faltaColumnaArchivo(error.message)) {
        ({ data, error } = await supabase
          .from('profiles')
          .select('id, full_name, active, cedula'));
      }
      if (error) return [];
      return (data ?? []) as unknown as PerfilInspectorEstadoMin[];
    } catch {
      return [];
    }
  };
  const pedirEmpleados = async (): Promise<EmpleadoInspectorEstadoMin[]> => {
    try {
      const rows = await selectAllRows('employees', 'first_name, last_name, cedula, status');
      return (rows ?? []) as unknown as EmpleadoInspectorEstadoMin[];
    } catch {
      return [];
    }
  };
  const [perfiles, empleados] = await Promise.all([pedirPerfiles(), pedirEmpleados()]);
  return { perfiles, empleados };
}
