// QR GRUPALES / POR DEPARTAMENTO EN DISTRIBUCIÓN DE COMIDA (14-dic-2026).
// Lógica pura (sin React ni Supabase) para pruebas directas en Node.
//
// Permite agrupar empleados (ej. Operadores, y a futuro cualquier departamento)
// en un solo código QR (`?comida_grupo=<id>`):
//   · modo 'auto_cargo': incluye automáticamente empleados activos por Cargo + excepciones manuales.
//   · modo 'auto_depto': incluye automáticamente empleados activos por Departamento + excepciones manuales.
//   · modo 'manual': lista 100% manual.
// Al escanear el QR en Cocina, marca cada integrante en `food_distributions`
// evitando duplicidades si ya retiró esa comida ese día.
import { grupoApartado, type GrupoApartadoConfig } from './nominaGrupos';

export type ModoGrupoQr = 'auto_cargo' | 'auto_depto' | 'manual';
export const PREFIX_FILTRO_APARTE = 'APARTE:';

export function codificarFiltroAparte(aparteId: string): string {
  return `${PREFIX_FILTRO_APARTE}${String(aparteId ?? '').trim()}`;
}

export function extraerIdAparteDeFiltro(filtro?: string | null): string | null {
  const s = String(filtro ?? '').trim();
  if (!s.toUpperCase().startsWith(PREFIX_FILTRO_APARTE)) return null;
  const id = s.slice(PREFIX_FILTRO_APARTE.length).trim();
  return id || null;
}

export function esGrupoPorAparte(modo: ModoGrupoQr, filtro?: string | null): boolean {
  return modo === 'auto_depto' && Boolean(extraerIdAparteDeFiltro(filtro));
}

export type ComidaQrGrupo = {
  id: string;
  nombre: string;
  modo: ModoGrupoQr;
  /** Texto de Cargo (para auto_cargo, ej. "OPERADOR") o Departamento (para auto_depto). */
  filtro_valor?: string | null;
  active: boolean;
  created_at?: string | null;
  created_by_nombre?: string | null;
};

export type ComidaQrGrupoMiembro = {
  grupo_id: string;
  employee_id: string;
  tipo: 'incluir' | 'excluir';
};

export type EmpleadoGrupoQr = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  cedula?: string | null;
  cargo?: string | null;
  department?: string | null;
  status?: string | null;
  payroll_company_id?: string | null;
  payroll_company_name?: string | null;
};

export type EntregaDiaMin = {
  employee_id?: string | null;
  meal_type?: string | null;
  delivered_at?: string | null;
};

const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

export function normalizarTextoQrGrupo(v: unknown): string {
  return limpio(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:]+$/g, '')
    .trim()
    .toUpperCase();
}

export function nombreCompletoEmpleadoQr(e: EmpleadoGrupoQr): string {
  return limpio(`${e.first_name ?? ''} ${e.last_name ?? ''}`) || 'Sin nombre';
}

/** Solo empleados activos pueden recibir comida en un despacho grupal. */
export function empleadoActivoParaQrGrupo(e: EmpleadoGrupoQr | null | undefined): boolean {
  if (!e || !limpio(e.id)) return false;
  const st = normalizarTextoQrGrupo(e.status || 'ACTIVO');
  if (!st) return true;
  if (st.includes('INACTIVO') || st.includes('SUSPEND') || st.includes('DESINCORP') || st.includes('RETIR') || st.includes('BAJA')) {
    return false;
  }
  return true;
}

/** Resuelve la lista final de empleados activos que pertenecen a un QR grupal. */
export function resolverIntegrantesGrupoQr(
  grupo: ComidaQrGrupo,
  empleados: readonly EmpleadoGrupoQr[] | null | undefined,
  miembros: readonly ComidaQrGrupoMiembro[] | null | undefined,
  gruposApartados?: readonly GrupoApartadoConfig[] | null,
): EmpleadoGrupoQr[] {
  const incluidos = new Set<string>();
  const excluidos = new Set<string>();
  for (const m of miembros ?? []) {
    if (!m || m.grupo_id !== grupo.id) continue;
    const eid = limpio(m.employee_id);
    if (!eid) continue;
    if (m.tipo === 'excluir') excluidos.add(eid);
    else incluidos.add(eid);
  }

  const aparteId = esGrupoPorAparte(grupo.modo, grupo.filtro_valor)
    ? extraerIdAparteDeFiltro(grupo.filtro_valor)
    : null;
  const filtroNorm = normalizarTextoQrGrupo(grupo.filtro_valor);
  const res: EmpleadoGrupoQr[] = [];
  for (const emp of empleados ?? []) {
    if (!empleadoActivoParaQrGrupo(emp)) continue;
    if (excluidos.has(emp.id)) continue;

    let entra = incluidos.has(emp.id);
    if (!entra && aparteId) {
      const grpEmp = grupoApartado(
        emp.payroll_company_name ?? null,
        emp.cargo ?? null,
        emp.department ?? null,
        gruposApartados ? [...gruposApartados] : undefined,
      );
      entra = grpEmp === aparteId;
    } else if (!entra && grupo.modo === 'auto_cargo' && filtroNorm) {
      entra = normalizarTextoQrGrupo(emp.cargo).includes(filtroNorm);
    } else if (!entra && grupo.modo === 'auto_depto' && filtroNorm) {
      entra = normalizarTextoQrGrupo(emp.department) === filtroNorm
        || normalizarTextoQrGrupo(emp.department).includes(filtroNorm);
    }
    if (entra) res.push(emp);
  }

  return res.sort((a, b) => nombreCompletoEmpleadoQr(a).localeCompare(nombreCompletoEmpleadoQr(b), 'es'));
}

/** Separa los integrantes en «listos para despachar» y «ya retiraron hoy» (anti-duplicidad). */
export function clasificarParaDespachoGrupal(
  integrantes: readonly EmpleadoGrupoQr[],
  entregasHoy: readonly EntregaDiaMin[] | null | undefined,
  mealType: string,
): {
  listos: EmpleadoGrupoQr[];
  yaRetiraron: { emp: EmpleadoGrupoQr; delivered_at?: string | null }[];
} {
  const yaMap = new Map<string, string | null>();
  for (const r of entregasHoy ?? []) {
    if (!r || !r.employee_id || String(r.meal_type ?? '') !== mealType) continue;
    yaMap.set(String(r.employee_id), r.delivered_at ?? null);
  }
  const listos: EmpleadoGrupoQr[] = [];
  const yaRetiraron: { emp: EmpleadoGrupoQr; delivered_at?: string | null }[] = [];
  for (const emp of integrantes) {
    if (yaMap.has(emp.id)) yaRetiraron.push({ emp, delivered_at: yaMap.get(emp.id) });
    else listos.push(emp);
  }
  return { listos, yaRetiraron };
}

/** Nota automática que queda en cada entrega despachada desde un QR grupal. */
export function notaDespachoQrGrupal(nombreGrupo: string): string {
  return `Despachado por QR grupal: ${limpio(nombreGrupo) || 'Grupo'}`;
}

/** Valida los datos antes de crear o editar un grupo de QR. */
export function validarGrupoQr(
  input: { nombre: unknown; modo: unknown; filtroValor?: unknown },
  existentes: readonly ComidaQrGrupo[] | null | undefined,
  idPropio?: string | null,
): string | null {
  const nom = limpio(input.nombre);
  if (!nom) return 'Escribe el nombre del grupo (ej. Operadores).';
  if (nom.length < 2) return 'El nombre del grupo es muy corto.';
  const modo = String(input.modo ?? '');
  if (modo !== 'auto_cargo' && modo !== 'auto_depto' && modo !== 'manual') {
    return 'Elige el modo de integrantes del grupo.';
  }
  if ((modo === 'auto_cargo' || modo === 'auto_depto') && !limpio(input.filtroValor)) {
    return modo === 'auto_cargo'
      ? 'Indica el cargo a agrupar (ej. OPERADOR).'
      : 'Indica el departamento a agrupar.';
  }
  const norm = normalizarTextoQrGrupo(nom);
  const dup = (existentes ?? []).find(
    (g) => g && g.id !== idPropio && g.active !== false && normalizarTextoQrGrupo(g.nombre) === norm,
  );
  if (dup) return `Ya existe un QR grupal llamado «${dup.nombre}».`;
  return null;
}

export function etiquetaModoGrupoQr(
  modo: ModoGrupoQr,
  filtro?: string | null,
  gruposApartados?: readonly GrupoApartadoConfig[] | null,
): string {
  if (esGrupoPorAparte(modo, filtro)) {
    const id = extraerIdAparteDeFiltro(filtro);
    const cfg = (gruposApartados ?? []).find((g) => g.id === id);
    return `Pestaña aparte (Nómina): ${cfg?.label || id || '—'}`;
  }
  if (modo === 'auto_cargo') return `Automático por cargo: ${limpio(filtro) || '—'}`;
  if (modo === 'auto_depto') return `Automático por departamento: ${limpio(filtro) || '—'}`;
  return 'Lista manual';
}
