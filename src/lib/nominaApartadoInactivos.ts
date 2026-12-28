// ============================================================================
// 🚫 APARTADO DE INACTIVOS EN CONTROL DE PAGO A PERSONAL (28-dic-2026)
//
// Función PURA (sin React ni Supabase) que replica dentro de cada período de
// nómina la pestaña «🚫 Inactivos» de Empleados, usando la MISMA regla
// (`esInactivoEstado` + `grupoApartado`) para que los conteos coincidan 100%.
//
// Los empleados del Apartado de Inactivos que NO estén en `staff_pay_items`
// nunca alteran el TOTAL DEL PERÍODO ni los conteos de Activos/Todos: solo
// pasan al período si el usuario los incluye explícitamente («＋ Incluir»).
// ============================================================================
import { esInactivoEstado, grupoApartado, type GrupoApartadoConfig } from './nominaGrupos';
import { nombreEmpresaNominaDe } from './pagoPersonalReportePdf';
import { cmpText, norm } from './text';

export type EmpleadoInactivoCatalogo = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  cedula?: string | null;
  cargo?: string | null;
  department?: string | null;
  grupo?: string | null;
  status?: string | null;
  payroll_company_id?: string | null;
  payroll_company_name?: string | null;
  precio_hora?: number | null;
  precio_dia?: number | null;
  precio_noche?: number | null;
  precio_semana?: number | null;
};

export function nombreCompletoInactivo(e: Pick<EmpleadoInactivoCatalogo, 'first_name' | 'last_name'>): string {
  return `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim() || 'Sin nombre';
}

export function extraerCatalogoInactivos<T extends EmpleadoInactivoCatalogo>(rows: readonly T[]): T[] {
  return rows
    .filter((e) => esInactivoEstado(e.status))
    .slice()
    .sort((a, b) => cmpText(nombreCompletoInactivo(a), nombreCompletoInactivo(b)));
}

export type ResumenApartadoInactivos = {
  total: number;
  enPeriodo: number;
  sinGrupo: number;
  porGrupo: Record<string, number>;
  grupoDeId: Map<string, string | null>;
};

export function resumirApartadoInactivos(opts: {
  inactivos: readonly EmpleadoInactivoCatalogo[];
  gruposConfig: readonly GrupoApartadoConfig[];
  enPeriodoEmployeeIds: ReadonlySet<string>;
  deptoDeEmpleado: (e: EmpleadoInactivoCatalogo) => string;
}): ResumenApartadoInactivos {
  const { inactivos, gruposConfig, enPeriodoEmployeeIds, deptoDeEmpleado } = opts;
  const porGrupo: Record<string, number> = {};
  gruposConfig.forEach((g) => { porGrupo[g.id] = 0; });
  const grupoDeId = new Map<string, string | null>();
  let enPeriodo = 0;
  let sinGrupo = 0;

  for (const e of inactivos) {
    if (enPeriodoEmployeeIds.has(e.id)) enPeriodo++;
    const depto = deptoDeEmpleado(e);
    const g = grupoApartado(
      e.payroll_company_name ?? null,
      e.cargo ?? null,
      `${e.department ?? ''} ${depto ?? ''} ${e.grupo ?? ''}`.trim(),
      gruposConfig as GrupoApartadoConfig[],
    );
    grupoDeId.set(e.id, g ?? null);
    if (g && porGrupo[g] !== undefined) porGrupo[g]++;
    else sinGrupo++;
  }

  return {
    total: inactivos.length,
    enPeriodo,
    sinGrupo,
    porGrupo,
    grupoDeId,
  };
}

export function filtrarCatalogoInactivos(opts: {
  inactivos: readonly EmpleadoInactivoCatalogo[];
  grupoDeId: ReadonlyMap<string, string | null>;
  inactivoGrupoSel: string; // 'todos' | '__en_periodo__' | '__ninguno__' | <grupoId>
  enPeriodoEmployeeIds: ReadonlySet<string>;
  empresaSel: ReadonlySet<string>;
  deptoSel: ReadonlySet<string>;
  cargoSel: ReadonlySet<string>;
  query: string;
  cargoOf: (cargo?: string | null) => string;
  deptoDeEmpleado: (e: EmpleadoInactivoCatalogo) => string;
}): {
  todosFiltrados: EmpleadoInactivoCatalogo[];
  enPeriodoIds: Set<string>;
  fueraDePeriodo: EmpleadoInactivoCatalogo[];
} {
  const {
    inactivos,
    grupoDeId,
    inactivoGrupoSel,
    enPeriodoEmployeeIds,
    empresaSel,
    deptoSel,
    cargoSel,
    query,
    cargoOf,
    deptoDeEmpleado,
  } = opts;
  const nq = norm(query);

  const todosFiltrados = inactivos.filter((e) => {
    const g = grupoDeId.get(e.id) ?? null;
    if (inactivoGrupoSel === '__en_periodo__' && !enPeriodoEmployeeIds.has(e.id)) return false;
    if (inactivoGrupoSel === '__ninguno__' && g !== null) return false;
    if (
      inactivoGrupoSel !== 'todos' &&
      inactivoGrupoSel !== '__en_periodo__' &&
      inactivoGrupoSel !== '__ninguno__' &&
      g !== inactivoGrupoSel
    ) {
      return false;
    }
    if (empresaSel.size > 0 && !empresaSel.has(nombreEmpresaNominaDe(e.payroll_company_name))) return false;
    if (deptoSel.size > 0 && !deptoSel.has(deptoDeEmpleado(e))) return false;
    if (cargoSel.size > 0 && !cargoSel.has(cargoOf(e.cargo))) return false;
    if (nq) {
      const hay = norm(`${nombreCompletoInactivo(e)} ${e.cedula ?? ''} ${e.cargo ?? ''} ${e.payroll_company_name ?? ''}`);
      if (!hay.includes(nq)) return false;
    }
    return true;
  });

  const enPeriodoIds = new Set<string>();
  const fueraDePeriodo: EmpleadoInactivoCatalogo[] = [];
  for (const e of todosFiltrados) {
    if (enPeriodoEmployeeIds.has(e.id)) enPeriodoIds.add(e.id);
    else fueraDePeriodo.push(e);
  }
  return { todosFiltrados, enPeriodoIds, fueraDePeriodo };
}
