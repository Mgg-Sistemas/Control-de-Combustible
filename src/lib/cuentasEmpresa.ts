// 🏢 Resolución y filtrado de empresa en Cuentas por Pagar y por Cobrar.
// Permite vincular cuentas a una empresa (deudora o receptora) y filtrar por una o varias.
import { norm, matchNorm } from './text';
import type { Cuenta, Company, InventoryRequirement, PurchaseOrder } from '../types/database';

export const ID_SIN_EMPRESA = '__sin_empresa__';
export const NOMBRE_SIN_EMPRESA = 'Sin empresa asignada';

export interface InfoEmpresaCuenta {
  id: string;
  name: string;
}

/** Inyecta la etiqueta [EMPRESA:id:nombre] en la nota de la cuenta */
export function inyectarEmpresaEnNota(
  notaActual: string | null | undefined,
  empresaId: string | null | undefined,
  empresaNombre?: string | null | undefined
): string | null {
  const base = (notaActual || '').replace(/\[EMPRESA:[^\]]+\]/gi, '').trim();
  if (!empresaId || empresaId === ID_SIN_EMPRESA) return base || null;
  const tag = `[EMPRESA:${empresaId}:${(empresaNombre || '').trim()}]`;
  return base ? `${base}\n${tag}` : tag;
}

/** Extrae la etiqueta [EMPRESA:id:nombre] si existe en la nota */
export function extraerEmpresaDeNota(nota?: string | null): InfoEmpresaCuenta | null {
  if (!nota) return null;
  const match = nota.match(/\[EMPRESA:([^:]+):([^\]]*)\]/i);
  if (match) {
    const id = match[1].trim();
    const name = match[2].trim();
    if (id) return { id, name: name || 'Empresa' };
  }
  return null;
}

/** Quita la etiqueta [EMPRESA:...] de la nota para que no ensucie la vista */
export function limpiarEmpresaDeNota(nota?: string | null): string {
  if (!nota) return '';
  return nota.replace(/\[EMPRESA:[^\]]+\]/gi, '').trim();
}

interface CompaniesLookupIdx {
  byId: Map<string, Company>;
  byNormName: Map<string, Company>;
  sortedNorm: Array<{
    co: Company;
    nName: string;
    hasGolden: boolean;
    hasLiccione: boolean;
    hasIlusiones: boolean;
    hasGuaira: boolean;
    hasCantera: boolean;
  }>;
}

const companiesIdxCache = new WeakMap<readonly Company[], CompaniesLookupIdx>();
const reqsEmpresaIdxCache = new WeakMap<
  readonly InventoryRequirement[],
  { byId: Map<string, InventoryRequirement>; byCodeUpper: Map<string, InventoryRequirement> }
>();
const ordersEmpresaIdxCache = new WeakMap<readonly PurchaseOrder[], Map<string, PurchaseOrder>>();

function getCompaniesIdx(companies: readonly Company[]): CompaniesLookupIdx {
  const hit = companiesIdxCache.get(companies);
  if (hit) return hit;
  const byId = new Map<string, Company>();
  const byNormName = new Map<string, Company>();
  for (const co of companies) {
    if (co.id) byId.set(co.id, co);
    if (co.name) {
      const nn = norm(co.name);
      if (nn && !byNormName.has(nn)) byNormName.set(nn, co);
    }
  }
  const sortedNorm = [...companies]
    .filter((co) => Boolean(co.name) && !co.hidden && !co.food_only)
    .sort((a, b) => (b.name || '').length - (a.name || '').length)
    .map((co) => {
      const nName = norm(co.name);
      return {
        co,
        nName,
        hasGolden: nName.includes('golden'),
        hasLiccione: nName.includes('liccione'),
        hasIlusiones: nName.includes('ilusiones'),
        hasGuaira: nName.includes('guaira'),
        hasCantera: nName.includes('cantera'),
      };
    });
  const built: CompaniesLookupIdx = { byId, byNormName, sortedNorm };
  companiesIdxCache.set(companies, built);
  return built;
}

function getReqsEmpresaIdx(reqs: readonly InventoryRequirement[]) {
  const hit = reqsEmpresaIdxCache.get(reqs);
  if (hit) return hit;
  const byId = new Map<string, InventoryRequirement>();
  const byCodeUpper = new Map<string, InventoryRequirement>();
  for (const r of reqs) {
    if (r.id) byId.set(r.id, r);
    const cu = (r.code || '').toUpperCase();
    if (cu && !byCodeUpper.has(cu)) byCodeUpper.set(cu, r);
  }
  const built = { byId, byCodeUpper };
  reqsEmpresaIdxCache.set(reqs, built);
  return built;
}

function getOrdersEmpresaIdx(orders: readonly PurchaseOrder[]) {
  const hit = ordersEmpresaIdxCache.get(orders);
  if (hit) return hit;
  const byId = new Map<string, PurchaseOrder>();
  for (const o of orders) {
    if (o.id) byId.set(o.id, o);
  }
  ordersEmpresaIdxCache.set(orders, byId);
  return byId;
}

/**
 * Resuelve la empresa asociada a una Cuenta considerando:
 * 1. Etiqueta [EMPRESA:id:nombre] en nota
 * 2. `c.company_id` (para por_cobrar o enlaces directos)
 * 3. `c.order_id` cruzado con Requerimientos o PurchaseOrders
 * 4. Código REQ-xxxx en concepto o nota cruzado con Requerimientos
 * 5. Mención de la razón social o nombre de la empresa en el concepto o nota
 */
export function resolverEmpresaDeCuenta(
  c: Partial<Cuenta> | null | undefined,
  contexto?: {
    companies?: readonly Company[];
    requirements?: readonly InventoryRequirement[];
    orders?: readonly PurchaseOrder[];
  }
): InfoEmpresaCuenta {
  if (!c) return { id: ID_SIN_EMPRESA, name: NOMBRE_SIN_EMPRESA };

  const companies = contexto?.companies || [];
  const requirements = contexto?.requirements || [];
  const orders = contexto?.orders || [];

  const compIdx = companies.length > 0 ? getCompaniesIdx(companies) : null;

  const buscarCompany = (idOrName?: string | null): Company | undefined => {
    if (!idOrName || !compIdx) return undefined;
    const clean = idOrName.trim();
    return compIdx.byId.get(clean) || compIdx.byNormName.get(norm(clean));
  };

  // 1. Etiqueta explícita en nota
  const deNota = extraerEmpresaDeNota(c.nota);
  if (deNota) {
    const matched = buscarCompany(deNota.id);
    if (matched) return { id: matched.id, name: matched.name };
    return deNota;
  }

  // 2. company_id directo en la cuenta
  if (c.company_id) {
    const matched = buscarCompany(c.company_id);
    if (matched) return { id: matched.id, name: matched.name };
  }

  const reqIdx = requirements.length > 0 ? getReqsEmpresaIdx(requirements) : null;

  // 2b. inventory_requirement_id directo en la cuenta
  if (c.inventory_requirement_id && reqIdx) {
    const reqDir = reqIdx.byId.get(c.inventory_requirement_id);
    if (reqDir?.company_id) {
      const matched = buscarCompany(reqDir.company_id);
      if (matched) return { id: matched.id, name: matched.name };
    }
  }

  // 3. order_id cruzado con Requerimientos o PurchaseOrders
  if (c.order_id) {
    const req = reqIdx?.byId.get(c.order_id);
    if (req?.company_id) {
      const matched = buscarCompany(req.company_id);
      if (matched) return { id: matched.id, name: matched.name };
    }
    const ord = orders.length > 0 ? getOrdersEmpresaIdx(orders).get(c.order_id) : undefined;
    if (ord?.company_id) {
      const matched = buscarCompany(ord.company_id);
      if (matched) return { id: matched.id, name: matched.name };
    }
  }

  // 4. Mención de código de requerimiento REQ-#### en concepto o nota
  const textoCompleto = `${c.concepto || ''} ${c.nota || ''}`;
  if (reqIdx && (textoCompleto.includes('REQ-') || textoCompleto.includes('req-'))) {
    const reqMatch = textoCompleto.match(/REQ-\d+/i);
    if (reqMatch) {
      const reqCode = reqMatch[0].toUpperCase();
      const req = reqIdx.byCodeUpper.get(reqCode);
      if (req?.company_id) {
        const matched = buscarCompany(req.company_id);
        if (matched) return { id: matched.id, name: matched.name };
      }
    }
  }

  // 5. Mención textual del nombre de alguna de las empresas del catálogo
  if (textoCompleto.trim() && compIdx && compIdx.sortedNorm.length > 0) {
    const nTexto = norm(textoCompleto);
    const tGolden = nTexto.includes('golden');
    const tLiccione = nTexto.includes('liccione');
    const tIlusiones = nTexto.includes('ilusiones');
    const tGuaira = nTexto.includes('guaira');
    const tCantera = nTexto.includes('cantera');
    for (const item of compIdx.sortedNorm) {
      if (item.nName.length >= 3 && nTexto.includes(item.nName)) {
        return { id: item.co.id, name: item.co.name };
      }
      if (tGolden && item.hasGolden) return { id: item.co.id, name: item.co.name };
      if (tLiccione && item.hasLiccione) return { id: item.co.id, name: item.co.name };
      if (tIlusiones && item.hasIlusiones) return { id: item.co.id, name: item.co.name };
      if (tGuaira && item.hasGuaira) return { id: item.co.id, name: item.co.name };
      if (tCantera && item.hasCantera) return { id: item.co.id, name: item.co.name };
    }
  }

  return { id: ID_SIN_EMPRESA, name: NOMBRE_SIN_EMPRESA };
}

/**
 * Filtra una cuenta según las empresas seleccionadas en `empresaSel`.
 * Si `empresaSel` está vacío, pasan todas las cuentas.
 */
export function pasaFiltroEmpresas(
  empresaIdDeCuenta: string,
  empresaSel: ReadonlySet<string>
): boolean {
  if (empresaSel.size === 0) return true;
  return empresaSel.has(empresaIdDeCuenta);
}

export type FiltroEstadoCxp =
  | 'todos'
  | 'esperando_aprobacion'
  | 'mayor_mil'
  | 'esperando_pago'
  | 'vencida'
  | 'prioridad_alta'
  | 'por_revision'
  | 'pagada';

export interface CuentaKpiMin {
  situacion: string;
  saldo: number;
  monto?: number | string | null;
}

export interface TotalesKpiCuentas {
  etiquetaPrincipal: string;
  pendiente: number;
  nPrincipal?: number;
  vencido: number;
  nVencidas: number;
  porVencer: number;
  nPorVencer: number;
}

const ETIQUETA_ESTADO_CXP: Record<Exclude<FiltroEstadoCxp, 'todos'>, string> = {
  esperando_aprobacion: 'TOTAL ESPERANDO APROBACIÓN',
  mayor_mil: 'TOTAL PAGO > $1,000 USD',
  esperando_pago: 'TOTAL ESPERANDO PAGO',
  vencida: 'TOTAL VENCIDAS',
  prioridad_alta: 'TOTAL PRIORIDAD ALTA',
  por_revision: 'TOTAL PAGADAS · POR REVISIÓN',
  pagada: 'TOTAL PAGADAS',
};

/**
 * Calcula los montos en USD de las tarjetas KPI superiores de Cuentas por Pagar.
 * - Con `filtroEstado === 'todos'` (o fuera de Por Pagar), mantiene el resumen
 *   general pendiente / vencido / por vencer sobre `porEmpresas`.
 * - Con un estado seleccionado, calcula los totales en USD sobre `visibles`
 *   (usando `monto` para `pagada`, donde `saldo` es 0, y `saldo` en los demás).
 */
export function calcularTotalesKpiCxp(
  porEmpresas: readonly CuentaKpiMin[],
  visibles: readonly CuentaKpiMin[],
  tipo: 'por_pagar' | 'por_cobrar',
  filtroEstado: FiltroEstadoCxp
): TotalesKpiCuentas {
  if (tipo !== 'por_pagar' || filtroEstado === 'todos') {
    const t: TotalesKpiCuentas = {
      etiquetaPrincipal: 'TOTAL PENDIENTE',
      pendiente: 0,
      vencido: 0,
      nVencidas: 0,
      porVencer: 0,
      nPorVencer: 0,
    };
    porEmpresas.forEach((c) => {
      if (c.situacion === 'anulada' || c.situacion === 'pagada') return;
      const saldo = Number(c.saldo) || 0;
      t.pendiente += saldo;
      if (c.situacion === 'vencida') { t.vencido += saldo; t.nVencidas += 1; }
      if (c.situacion === 'por_vencer') { t.porVencer += saldo; t.nPorVencer += 1; }
    });
    return t;
  }

  const t: TotalesKpiCuentas = {
    etiquetaPrincipal: ETIQUETA_ESTADO_CXP[filtroEstado],
    pendiente: 0,
    nPrincipal: visibles.length,
    vencido: 0,
    nVencidas: 0,
    porVencer: 0,
    nPorVencer: 0,
  };

  if (filtroEstado === 'pagada' || filtroEstado === 'por_revision') {
    visibles.forEach((c) => {
      t.pendiente += Number(c.monto) || 0;
    });
    return t;
  }

  visibles.forEach((c) => {
    if (c.situacion === 'anulada' || c.situacion === 'pagada') return;
    const saldo = Number(c.saldo) || 0;
    t.pendiente += saldo;
    if (c.situacion === 'vencida') { t.vencido += saldo; t.nVencidas += 1; }
    if (c.situacion === 'por_vencer') { t.porVencer += saldo; t.nPorVencer += 1; }
  });
  return t;
}

export interface CuentaTarjetaFiltroMin {
  situacion: string;
  saldo: number;
  monto?: number | string | null;
  aprobacionEstado?: string | null;
  esMayorAMil?: boolean | null;
  prioridad?: string | null;
  requiereAprobacionPendiente?: boolean | null;
}

export interface ResumenTarjetaFiltroCxp {
  key: FiltroEstadoCxp;
  count: number;
  totalUsd: number;
}

export type TarjetaConfigurableCxp =
  | FiltroEstadoCxp
  | 'kpi_principal'
  | 'kpi_vencido'
  | 'kpi_por_vencer';

export const TARJETAS_CONFIGURABLES_CXP_KEYS: readonly TarjetaConfigurableCxp[] = [
  'kpi_principal',
  'kpi_vencido',
  'kpi_por_vencer',
  'todos',
  'esperando_aprobacion',
  'mayor_mil',
  'esperando_pago',
  'vencida',
  'prioridad_alta',
  'por_revision',
  'pagada',
] as const;

/** Parsea de forma segura la lista guardada de tarjetas ocultas por usuario. */
export function parsearTarjetasOcultasCxp(raw: string | null | undefined): TarjetaConfigurableCxp[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const validas = new Set<string>(TARJETAS_CONFIGURABLES_CXP_KEYS);
    return Array.from(new Set(arr.filter((x): x is TarjetaConfigurableCxp => typeof x === 'string' && validas.has(x))));
  } catch {
    return [];
  }
}

/**
 * Alterna la visibilidad de una tarjeta en Por Pagar.
 * Si se oculta la tarjeta cuyo filtro estaba activo, devuelve `nuevoFiltro = 'todos'`
 * para que la lista inferior nunca quede filtrada en silencio por una tarjeta oculta.
 */
export function alternarTarjetaOcultaCxp(
  actuales: readonly TarjetaConfigurableCxp[],
  key: TarjetaConfigurableCxp,
  filtroActivo: FiltroEstadoCxp = 'todos'
): { ocultas: TarjetaConfigurableCxp[]; nuevoFiltro: FiltroEstadoCxp } {
  const set = new Set<TarjetaConfigurableCxp>(actuales);
  let seOculto = false;
  if (set.has(key)) {
    set.delete(key);
  } else {
    set.add(key);
    seOculto = true;
  }
  const nuevoFiltro: FiltroEstadoCxp =
    seOculto && filtroActivo === key ? 'todos' : filtroActivo;
  return { ocultas: Array.from(set), nuevoFiltro };
}

/**
 * Calcula cantidad y monto en USD para cada una de las 7 tarjetas de filtro de Por Pagar:
 * - `todos`: cuentas abiertas (!pagada && !anulada) sumando `saldo`.
 * - `esperando_aprobacion`: abiertas en `esperando_aprobacion` sumando `saldo`.
 * - `mayor_mil`: abiertas con `esMayorAMil` sumando `saldo`.
 * - `esperando_pago`: abiertas en `esperando_pago` sumando `saldo`.
 * - `vencida`: cuentas `vencida` sumando `saldo`.
 * - `prioridad_alta`: abiertas con `prioridad === 'alta'` sumando `saldo`.
 * - `pagada`: cuentas `pagada` sumando `monto` (porque `saldo` es 0 al estar saldadas).
 */
export function calcularTarjetasFiltroCxp(
  cuentas: readonly CuentaTarjetaFiltroMin[]
): Record<FiltroEstadoCxp, ResumenTarjetaFiltroCxp> {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const out: Record<FiltroEstadoCxp, ResumenTarjetaFiltroCxp> = {
    todos: { key: 'todos', count: 0, totalUsd: 0 },
    esperando_aprobacion: { key: 'esperando_aprobacion', count: 0, totalUsd: 0 },
    mayor_mil: { key: 'mayor_mil', count: 0, totalUsd: 0 },
    esperando_pago: { key: 'esperando_pago', count: 0, totalUsd: 0 },
    vencida: { key: 'vencida', count: 0, totalUsd: 0 },
    prioridad_alta: { key: 'prioridad_alta', count: 0, totalUsd: 0 },
    por_revision: { key: 'por_revision', count: 0, totalUsd: 0 },
    pagada: { key: 'pagada', count: 0, totalUsd: 0 },
  };

  for (const c of cuentas || []) {
    if (!c || c.situacion === 'anulada') continue;
    if (c.situacion === 'pagada') {
      const mPag = Number(c.monto) || 0;
      out.pagada.count += 1;
      out.pagada.totalUsd = r2(out.pagada.totalUsd + mPag);
      if (c.requiereAprobacionPendiente) {
        out.por_revision.count += 1;
        out.por_revision.totalUsd = r2(out.por_revision.totalUsd + mPag);
      }
      continue;
    }
    const saldo = Number(c.saldo) || 0;
    out.todos.count += 1;
    out.todos.totalUsd = r2(out.todos.totalUsd + saldo);

    if (c.aprobacionEstado === 'esperando_aprobacion') {
      out.esperando_aprobacion.count += 1;
      out.esperando_aprobacion.totalUsd = r2(out.esperando_aprobacion.totalUsd + saldo);
    }
    if (c.esMayorAMil) {
      out.mayor_mil.count += 1;
      out.mayor_mil.totalUsd = r2(out.mayor_mil.totalUsd + saldo);
    }
    if (c.aprobacionEstado === 'esperando_pago') {
      out.esperando_pago.count += 1;
      out.esperando_pago.totalUsd = r2(out.esperando_pago.totalUsd + saldo);
    }
    if (c.situacion === 'vencida') {
      out.vencida.count += 1;
      out.vencida.totalUsd = r2(out.vencida.totalUsd + saldo);
    }
    if (c.prioridad === 'alta') {
      out.prioridad_alta.count += 1;
      out.prioridad_alta.totalUsd = r2(out.prioridad_alta.totalUsd + saldo);
    }
  }
  return out;
}

export const SIN_FECHA_APROBACION = '__sin_fecha_aprobacion__';

/** Extrae el día AAAA-MM-DD (hora Caracas UTC-4 si trae hora ISO) de aprobación de la cuenta. */
export function fechaAprobacionSoloDiaDe(c: {
  aprobacionInfo?: { estado?: string | null; fecha?: string | null } | null;
  traza?: { aprobadoGerenciaEl?: string | null; reqVinculado?: Record<string, any> | null } | null;
}): string | null {
  const rawAprob =
    c.aprobacionInfo?.estado === 'aprobado' && c.aprobacionInfo?.fecha
      ? String(c.aprobacionInfo.fecha).trim()
      : String(c.traza?.aprobadoGerenciaEl ?? c.traza?.reqVinculado?.approved_at ?? '').trim();
  if (!rawAprob) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawAprob)) return rawAprob;
  const t = Date.parse(rawAprob);
  if (Number.isFinite(t)) {
    return new Date(t - 4 * 3600 * 1000).toISOString().slice(0, 10);
  }
  const m = rawAprob.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

/** Formatea una fecha ISO o YYYY-MM-DD a texto legible para ficha / WhatsApp (ej. "23 nov. 2026, 09:45 a. m."). */
export function fmtFechaAprobacionLegible(raw?: string | null): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-');
    return `${d}/${m}/${y}`;
  }
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return s;
  try {
    return new Intl.DateTimeFormat('es-VE', {
      timeZone: 'America/Caracas',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(t));
  } catch {
    return s.slice(0, 10);
  }
}

export interface ResumenPorFechaAprobacion {
  fecha: string;
  etiqueta: string;
  count: number;
  totalUsd: number;
}

/**
 * Agrupa cuentas por su fecha de aprobación (más reciente primero, sin fecha al final).
 * IMPORTANTE: Conserva en el total aprobado del día las compras que ya fueron pagadas
 * (`situacion === 'pagada'`) siempre que tengan fecha de aprobación registrada, usando
 * `monto` (valor total aprobado) para que pagar una compra el mismo día NUNCA la reste
 * del monto aprobado por Gerencia General.
 */
export function agruparCuentasPorFechaAprobacion(
  cuentas: readonly {
    monto?: number | string | null;
    saldo?: number;
    situacion?: string;
    aprobacionInfo?: { estado?: string | null; fecha?: string | null } | null;
    traza?: { aprobadoGerenciaEl?: string | null; reqVinculado?: Record<string, any> | null } | null;
  }[]
): ResumenPorFechaAprobacion[] {
  const m = new Map<string, { count: number; totalUsd: number }>();
  cuentas.forEach((c) => {
    if (!c || c.situacion === 'anulada') return;
    const fReal = fechaAprobacionSoloDiaDe(c);
    // Las pagadas SIN fecha de aprobación (pagos viejos/directos sin revisión) no inflan "Sin fecha"
    if (c.situacion === 'pagada' && !fReal) return;
    const f = fReal || SIN_FECHA_APROBACION;
    const montoBase = Number(c.monto) > 0 ? Number(c.monto) : Number(c.saldo) || 0;
    const cur = m.get(f) ?? { count: 0, totalUsd: 0 };
    cur.count += 1;
    cur.totalUsd = Math.round((cur.totalUsd + montoBase) * 100) / 100;
    m.set(f, cur);
  });

  return Array.from(m.entries())
    .map(([fecha, info]) => {
      let etiqueta = 'Sin fecha de aprobación';
      if (fecha !== SIN_FECHA_APROBACION) {
        const [y, mo, d] = fecha.split('-');
        etiqueta = `${d}/${mo}/${y}`;
      }
      return { fecha, etiqueta, count: info.count, totalUsd: info.totalUsd };
    })
    .sort((a, b) => {
      if (a.fecha === SIN_FECHA_APROBACION) return 1;
      if (b.fecha === SIN_FECHA_APROBACION) return -1;
      return b.fecha.localeCompare(a.fecha);
    });
}

export interface ResumenDiarioAprobacionesCxp {
  fecha: string;
  etiquetaFecha: string;
  totalCount: number;
  totalUsd: number;
  aprobadasPreviasCount: number;
  aprobadasPreviasUsd: number;
  revisadasContadoCount: number;
  revisadasContadoUsd: number;
  yaPagadasCount: number;
  yaPagadasUsd: number;
  diasConAprobaciones: ResumenPorFechaAprobacion[];
}

/**
 * Calcula el resumen diario de compras aprobadas por Gerencia General (Chely) en una fecha
 * `YYYY-MM-DD` (hora Caracas), separando aprobaciones previas al pago vs. revisiones post-pago
 * de compras de contado, sin descontar las que ya fueron pagadas posteriormente.
 */
export function calcularResumenDiarioAprobacionesCxp(
  cuentas: readonly {
    monto?: number | string | null;
    saldo?: number;
    situacion?: string;
    aprobacionInfo?: { estado?: string | null; fecha?: string | null } | null;
    revisionContadoInfo?: { estado?: string | null; fecha?: string | null } | null;
    traza?: { aprobadoGerenciaEl?: string | null; reqVinculado?: Record<string, any> | null } | null;
  }[],
  fechaObjetivoIso: string,
): ResumenDiarioAprobacionesCxp {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const fTarget = String(fechaObjetivoIso || '').trim();
  const [yy, mm, dd] = fTarget.split('-');
  const etiquetaFecha = yy && mm && dd ? `${dd}/${mm}/${yy}` : fTarget;

  let totalCount = 0;
  let totalUsd = 0;
  let aprobadasPreviasCount = 0;
  let aprobadasPreviasUsd = 0;
  let revisadasContadoCount = 0;
  let revisadasContadoUsd = 0;
  let yaPagadasCount = 0;
  let yaPagadasUsd = 0;

  for (const c of cuentas || []) {
    if (!c || c.situacion === 'anulada') continue;
    // Solo contar aprobaciones efectivas (no pendientes de aprobación)
    const tieneAprobEfectiva =
      c.aprobacionInfo?.estado === 'aprobado' ||
      c.revisionContadoInfo?.estado === 'revisado' ||
      (!c.aprobacionInfo && Boolean(c.traza?.aprobadoGerenciaEl || c.traza?.reqVinculado?.approved_at));
    if (!tieneAprobEfectiva) continue;

    const fDia = fechaAprobacionSoloDiaDe(c);
    if (!fDia || fDia !== fTarget) continue;

    const montoUsd = Number(c.monto) > 0 ? Number(c.monto) : Number(c.saldo) || 0;
    totalCount += 1;
    totalUsd = r2(totalUsd + montoUsd);

    if (c.revisionContadoInfo?.estado === 'revisado') {
      revisadasContadoCount += 1;
      revisadasContadoUsd = r2(revisadasContadoUsd + montoUsd);
    } else {
      aprobadasPreviasCount += 1;
      aprobadasPreviasUsd = r2(aprobadasPreviasUsd + montoUsd);
    }

    if (c.situacion === 'pagada') {
      yaPagadasCount += 1;
      yaPagadasUsd = r2(yaPagadasUsd + montoUsd);
    }
  }

  const soloAprobadas = (cuentas || []).filter((c) => {
    if (!c || c.situacion === 'anulada') return false;
    return (
      c.aprobacionInfo?.estado === 'aprobado' ||
      c.revisionContadoInfo?.estado === 'revisado' ||
      (!c.aprobacionInfo && Boolean(c.traza?.aprobadoGerenciaEl || c.traza?.reqVinculado?.approved_at))
    );
  });
  const diasConAprobaciones = agruparCuentasPorFechaAprobacion(soloAprobadas).filter(
    (g) => g.fecha !== SIN_FECHA_APROBACION,
  );

  return {
    fecha: fTarget,
    etiquetaFecha,
    totalCount,
    totalUsd,
    aprobadasPreviasCount,
    aprobadasPreviasUsd,
    revisadasContadoCount,
    revisadasContadoUsd,
    yaPagadasCount,
    yaPagadasUsd,
    diasConAprobaciones,
  };
}


