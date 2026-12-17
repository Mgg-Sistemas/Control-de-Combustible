// Filtro de asistencia efectiva para el listado y Reporte de Empleados (17-dic-2026).
// Lógica pura (sin React ni Supabase) probada en scripts/test-empleados-asistencia-filtro.mjs.
//
// Combina las dos fuentes reales de trabajo efectivo en el período consultado:
//   1. `attendance` (`employee_id`, `work_date`) — marcas de asistencia por carnet.
//   2. `operator_assignments` (`cedula`, `work_date`) — jornadas asignadas de operadores.
// Un empleado pasa el filtro si registró al menos 1 día trabajado (`work_date`)
// en cualquiera de las dos fuentes dentro del rango seleccionado.

export interface RegistroAsistenciaMin {
  employee_id?: string | null;
  work_date?: string | null;
}

export interface RegistroJornadaMin {
  cedula?: string | null;
  work_date?: string | null;
}

export interface EmpleadoAsistenciaMin {
  id: string;
  cedula?: string | null;
}

export interface IndiceAsistenciaEfectiva {
  diasPorEmpleadoId: Map<string, Set<string>>;
  diasPorCedula: Map<string, Set<string>>;
}

/** Normaliza cédula a solo dígitos (ej. "V-12.345.678" → "12345678"). */
export function normalizarCedulaAsistencia(v?: string | null): string {
  return String(v ?? '').replace(/\D+/g, '');
}

/** Construye el índice de días únicos trabajados por employee_id y por cédula. */
export function construirIndiceAsistenciaEfectiva(params: {
  attendanceRows?: readonly RegistroAsistenciaMin[] | null;
  assignmentRows?: readonly RegistroJornadaMin[] | null;
}): IndiceAsistenciaEfectiva {
  const diasPorEmpleadoId = new Map<string, Set<string>>();
  const diasPorCedula = new Map<string, Set<string>>();

  for (const r of params.attendanceRows ?? []) {
    const eid = String(r?.employee_id ?? '').trim();
    const d = String(r?.work_date ?? '').slice(0, 10);
    if (!eid || !d) continue;
    let set = diasPorEmpleadoId.get(eid);
    if (!set) { set = new Set(); diasPorEmpleadoId.set(eid, set); }
    set.add(d);
  }

  for (const r of params.assignmentRows ?? []) {
    const ci = normalizarCedulaAsistencia(r?.cedula);
    const d = String(r?.work_date ?? '').slice(0, 10);
    if (!ci || !d) continue;
    let set = diasPorCedula.get(ci);
    if (!set) { set = new Set(); diasPorCedula.set(ci, set); }
    set.add(d);
  }

  return { diasPorEmpleadoId, diasPorCedula };
}

/** Cantidad de días únicos trabajados por un empleado en el período (sin duplicar un mismo día). */
export function diasTrabajadosEmpleado(
  emp: EmpleadoAsistenciaMin,
  indice: IndiceAsistenciaEfectiva,
): number {
  const sId = indice.diasPorEmpleadoId.get(emp.id);
  const ci = normalizarCedulaAsistencia(emp.cedula);
  const sCi = ci ? indice.diasPorCedula.get(ci) : undefined;
  if (!sId && !sCi) return 0;
  if (sId && !sCi) return sId.size;
  if (!sId && sCi) return sCi.size;
  const union = new Set<string>(sId);
  for (const d of sCi!) union.add(d);
  return union.size;
}

/** Filtra dejando únicamente a los empleados con al menos 1 día trabajado en el período. */
export function filtrarEmpleadosAsistenciaEfectiva<T extends EmpleadoAsistenciaMin>(
  empleados: readonly T[],
  indice: IndiceAsistenciaEfectiva,
): T[] {
  return empleados.filter((e) => diasTrabajadosEmpleado(e, indice) > 0);
}

const fmtDmy = (iso?: string | null): string => {
  const s = String(iso ?? '').slice(0, 10);
  const [a, m, d] = s.split('-');
  return a && m && d ? `${d}/${m}/${a}` : s;
};

/** Etiqueta legible para la cabecera del PDF y la UI. */
export function etiquetaFiltroAsistenciaEfectiva(
  activo: boolean,
  desde?: string | null,
  hasta?: string | null,
): string | null {
  if (!activo) return null;
  let d1 = String(desde ?? '').slice(0, 10);
  let d2 = String(hasta ?? '').slice(0, 10);
  if (d1 && d2 && d1 > d2) { const tmp = d1; d1 = d2; d2 = tmp; }
  if (d1 && d2) {
    return d1 === d2
      ? `Solo con asistencia efectiva (${fmtDmy(d1)})`
      : `Solo con asistencia efectiva (${fmtDmy(d1)} al ${fmtDmy(d2)})`;
  }
  if (d1) return `Solo con asistencia efectiva (desde ${fmtDmy(d1)})`;
  if (d2) return `Solo con asistencia efectiva (hasta ${fmtDmy(d2)})`;
  return 'Solo con asistencia efectiva';
}
