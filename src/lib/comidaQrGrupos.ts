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
const LIMITE_SUFFIX_RE = /\|LIMITE:(\d+)$/i;

/** Separa el filtro base y el límite opcional de comidas (`|LIMITE:N`) guardado en `filtro_valor`. */
export function extraerFiltroBaseYLimite(filtro?: string | null): { base: string; limite: number | null } {
  const raw = String(filtro ?? '').trim();
  if (!raw) return { base: '', limite: null };
  const m = raw.match(LIMITE_SUFFIX_RE);
  if (!m) return { base: raw, limite: null };
  const lim = parseInt(m[1], 10);
  const base = raw.slice(0, m.index).trim();
  return { base, limite: Number.isFinite(lim) && lim > 0 ? lim : null };
}

/** Combina el filtro base con un límite opcional de comidas sin requerir columnas nuevas en BD. */
export function combinarFiltroBaseYLimite(base?: string | null, limite?: number | null): string | null {
  const cleanBase = extraerFiltroBaseYLimite(base).base;
  const lim = limite != null && Number.isFinite(Number(limite)) ? Math.floor(Number(limite)) : 0;
  if (lim > 0) return `${cleanBase}|LIMITE:${lim}`;
  return cleanBase || null;
}

export function obtenerLimiteComidasGrupoQr(grupo: Pick<ComidaQrGrupo, 'filtro_valor'>): number | null {
  return extraerFiltroBaseYLimite(grupo.filtro_valor).limite;
}

export function cupoEfectivoGrupoQr(
  grupo: Pick<ComidaQrGrupo, 'filtro_valor'>,
  totalIntegrantes: number,
): number {
  const lim = obtenerLimiteComidasGrupoQr(grupo);
  return lim != null && lim > 0 ? lim : Math.max(0, totalIntegrantes);
}

export function codificarFiltroAparte(aparteId: string): string {
  return `${PREFIX_FILTRO_APARTE}${String(aparteId ?? '').trim()}`;
}

export function extraerIdAparteDeFiltro(filtro?: string | null): string | null {
  const s = extraerFiltroBaseYLimite(filtro).base;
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
  id?: string | null;
  employee_id?: string | null;
  meal_type?: string | null;
  meals?: number | null;
  delivered_at?: string | null;
  note?: string | null;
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
  const filtroNorm = normalizarTextoQrGrupo(extraerFiltroBaseYLimite(grupo.filtro_valor).base);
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
  yaRetiraron: { emp: EmpleadoGrupoQr; entregaId?: string | null; meals: number; delivered_at?: string | null; note?: string | null }[];
} {
  const yaMap = new Map<string, { id: string | null; meals: number; delivered_at: string | null; note: string | null }>();
  for (const r of entregasHoy ?? []) {
    if (!r || !r.employee_id || String(r.meal_type ?? '') !== mealType) continue;
    const eid = String(r.employee_id);
    const prev = yaMap.get(eid);
    const m = Math.max(1, Number(r.meals) || 1);
    yaMap.set(eid, {
      id: (r.id ? String(r.id) : null) ?? prev?.id ?? null,
      meals: (prev?.meals ?? 0) + m,
      delivered_at: r.delivered_at ?? prev?.delivered_at ?? null,
      note: r.note ?? prev?.note ?? null,
    });
  }
  const listos: EmpleadoGrupoQr[] = [];
  const yaRetiraron: { emp: EmpleadoGrupoQr; entregaId?: string | null; meals: number; delivered_at?: string | null; note?: string | null }[] = [];
  for (const emp of integrantes) {
    const ya = yaMap.get(emp.id);
    if (ya) yaRetiraron.push({ emp, entregaId: ya.id, meals: ya.meals, delivered_at: ya.delivered_at, note: ya.note });
    else listos.push(emp);
  }
  return { listos, yaRetiraron };
}

export type ResumenComidaGrupoDia = {
  cupoLimite: number;
  retirados: number;
  adicionalesCupo: number;
  disponibles: number;
  totalRaciones: number;
  extras: number;
};

export function tagCupoAdicionalGrupoQr(grupoId: string): string {
  return `[QR_GRUPO_ADICIONAL:${limpio(grupoId)}]`;
}

/**
 * Calcula el estatus sincronizado del grupo para un día dado (cruzando retiros
 * hechos por carnet individual Y por QR grupal): cupo retirado/disponible por
 * comida + detalle por trabajador para mostrar en el listado del carnet grupal.
 * Si se pasa `limiteComidas` (ej. 50 para un grupo de 40), el cupo disponible se
 * calcula sobre ese límite opcional.
 */
export function resumenCupoDiaGrupoQr(
  integrantes: readonly EmpleadoGrupoQr[],
  entregasDia: readonly EntregaDiaMin[] | null | undefined,
  opts?: { limiteComidas?: number | null; grupoId?: string | null },
): {
  cupoLimite: number;
  porComida: Record<'desayuno' | 'almuerzo' | 'lunch' | 'cena', ResumenComidaGrupoDia>;
  porEmpleado: Map<string, { mealType: string; meals: number; delivered_at: string | null; note: string | null }[]>;
} {
  const idsGrupo = new Set(integrantes.map((e) => e.id));
  const cupoLimite =
    opts?.limiteComidas != null && opts.limiteComidas > 0
      ? Math.floor(opts.limiteComidas)
      : integrantes.length;
  const tagAdic = opts?.grupoId ? tagCupoAdicionalGrupoQr(opts.grupoId) : null;
  const porEmpleado = new Map<string, { mealType: string; meals: number; delivered_at: string | null; note: string | null }[]>();
  const vistosPorComida: Record<string, Set<string>> = {
    desayuno: new Set(),
    almuerzo: new Set(),
    lunch: new Set(),
    cena: new Set(),
  };
  const racionesPorComida: Record<string, number> = {
    desayuno: 0,
    almuerzo: 0,
    lunch: 0,
    cena: 0,
  };
  const adicionalesPorComida: Record<string, number> = {
    desayuno: 0,
    almuerzo: 0,
    lunch: 0,
    cena: 0,
  };

  for (const r of entregasDia ?? []) {
    if (!r) continue;
    const mt = String(r.meal_type ?? '').trim().toLowerCase();
    const meals = Math.max(1, Number(r.meals) || 1);
    if (r.employee_id) {
      const eid = String(r.employee_id);
      if (!idsGrupo.has(eid)) continue;
      const arr = porEmpleado.get(eid) ?? [];
      arr.push({ mealType: mt, meals, delivered_at: r.delivered_at ?? null, note: r.note ?? null });
      porEmpleado.set(eid, arr);
      if (mt in vistosPorComida) {
        vistosPorComida[mt].add(eid);
        racionesPorComida[mt] += meals;
      }
    } else if (tagAdic && String(r.note ?? '').includes(tagAdic) && mt in adicionalesPorComida) {
      adicionalesPorComida[mt] += meals;
      racionesPorComida[mt] += meals;
    }
  }

  const mk = (mt: 'desayuno' | 'almuerzo' | 'lunch' | 'cena'): ResumenComidaGrupoDia => {
    const retirados = vistosPorComida[mt].size;
    const adicionalesCupo = adicionalesPorComida[mt];
    const totalRaciones = racionesPorComida[mt];
    const consumidoCupo = retirados + adicionalesCupo;
    return {
      cupoLimite,
      retirados,
      adicionalesCupo,
      disponibles: Math.max(0, cupoLimite - consumidoCupo),
      totalRaciones,
      extras: Math.max(0, totalRaciones - consumidoCupo),
    };
  };

  return {
    cupoLimite,
    porComida: {
      desayuno: mk('desayuno'),
      almuerzo: mk('almuerzo'),
      lunch: mk('lunch'),
      cena: mk('cena'),
    },
    porEmpleado,
  };
}

/** Construye la nota auditable al autorizar una comida extra (+1) por excepción. */
export function construirNotaComidaExtra(
  notaActual: string | null | undefined,
  opts: { autor?: string | null; motivo?: string | null; origen?: string | null },
): string {
  const base = limpio(notaActual);
  const partes = ['EXCEPCIÓN COMIDA EXTRA +1'];
  if (limpio(opts.origen)) partes.push(limpio(opts.origen));
  if (limpio(opts.autor)) partes.push(`Por: ${limpio(opts.autor)}`);
  if (limpio(opts.motivo)) partes.push(`Motivo: ${limpio(opts.motivo)}`);
  const tag = `[${partes.join(' · ')}]`;
  return base ? `${base} | ${tag}` : tag;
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
  if ((modo === 'auto_cargo' || modo === 'auto_depto') && !limpio(extraerFiltroBaseYLimite(String(input.filtroValor ?? '')).base)) {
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
  const { base } = extraerFiltroBaseYLimite(filtro);
  if (esGrupoPorAparte(modo, filtro)) {
    const id = extraerIdAparteDeFiltro(filtro);
    const cfg = (gruposApartados ?? []).find((g) => g.id === id);
    return `Pestaña aparte (Nómina): ${cfg?.label || id || '—'}`;
  }
  if (modo === 'auto_cargo') return `Automático por cargo: ${limpio(base) || '—'}`;
  if (modo === 'auto_depto') return `Automático por departamento: ${limpio(base) || '—'}`;
  return 'Lista manual';
}
