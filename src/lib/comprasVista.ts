// 🗂️ Lógica pura para las vistas de Compras (Actual · Kanban · Lista) (18-nov-2026)
//
// Módulo 100% puro (sin React Native ni Supabase) para poder probarlo en Node.
// Clasifica Solicitudes, Requerimientos y Cuentas por Pagar en columnas Kanban
// mutuamente excluyentes sin dejar ninguna orden huérfana, y arma filas de Lista
// con totales exactos.

export type ModoVistaCompras = 'actual' | 'kanban' | 'lista';

export type ContextoVistaCompras =
  | 'solicitudes'
  | 'requerimientos'
  | 'por_pagar'
  | 'directas'
  | 'servicios';

export const MODO_VISTA_DEFAULT: ModoVistaCompras = 'actual';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const memoriaVista = new Map<string, string>();

function claveStorageVista(contexto: ContextoVistaCompras, userId?: string | null): string {
  const uid = String(userId ?? '').trim() || 'anon';
  return `compras_vista_${contexto}_${uid}`;
}

export function normalizarModoVista(
  v: unknown,
  permitidos: readonly ModoVistaCompras[] = ['actual', 'kanban', 'lista'],
): ModoVistaCompras {
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'kanban' && permitidos.includes('kanban')) return 'kanban';
  if (s === 'lista' && permitidos.includes('lista')) return 'lista';
  if (s === 'actual' && permitidos.includes('actual')) return 'actual';
  return MODO_VISTA_DEFAULT;
}

export function tonoDeEstadoReq(
  codigo?: string | null,
): 'warning' | 'info' | 'success' | 'danger' | 'neutral' {
  const c = String(codigo ?? '').trim().toLowerCase();
  if (c === 'rechazado' || c === 'cancelado') return 'danger';
  if (c === 'aclaratoria_solicitada') return 'warning';
  if (c === 'esperando_proveedor' || c === 'esperando_cotizacion' || c === 'esperando_aprobacion_gg' || c === 'pendiente') {
    return 'warning';
  }
  if (c === 'recibido' || c === 'despachado' || c === 'entrega_directa' || c === 'esperando_recepcion' || c === 'pagado') {
    return 'success';
  }
  return 'info';
}

function getDefaultStorage(): StorageLike | null {
  try {
    const g = globalThis as any;
    if (g && g.window && g.window.localStorage) {
      return g.window.localStorage as StorageLike;
    }
  } catch {
    // ignore
  }
  return null;
}

export function obtenerVistaPreferidaCompras(
  contexto: ContextoVistaCompras,
  userId?: string | null,
  storage?: StorageLike | null,
  permitidos: readonly ModoVistaCompras[] = ['actual', 'kanban', 'lista'],
): ModoVistaCompras {
  const key = claveStorageVista(contexto, userId);
  try {
    const st = storage ?? getDefaultStorage();
    const raw = st ? st.getItem(key) : memoriaVista.get(key) ?? null;
    return normalizarModoVista(raw, permitidos);
  } catch {
    return MODO_VISTA_DEFAULT;
  }
}

export function guardarVistaPreferidaCompras(
  contexto: ContextoVistaCompras,
  modo: ModoVistaCompras,
  userId?: string | null,
  storage?: StorageLike | null,
  permitidos: readonly ModoVistaCompras[] = ['actual', 'kanban', 'lista'],
): ModoVistaCompras {
  const limpio = normalizarModoVista(modo, permitidos);
  const key = claveStorageVista(contexto, userId);
  memoriaVista.set(key, limpio);
  try {
    const st = storage ?? getDefaultStorage();
    if (st) st.setItem(key, limpio);
  } catch {
    // ignore
  }
  return limpio;
}

export interface ColumnaKanbanDef {
  id: string;
  titulo: string;
  icono: string;
  tono: 'warning' | 'info' | 'success' | 'danger' | 'neutral';
}

export const COLUMNAS_SOLICITUDES: readonly ColumnaKanbanDef[] = [
  { id: 'por_cotizar', titulo: 'Pendientes por Convertir', icono: '📥', tono: 'warning' },
  { id: 'aclaratoria', titulo: 'En Aclaratoria', icono: '⚠️', tono: 'danger' },
  { id: 'en_gestion', titulo: 'En Requerimientos / Gestión', icono: '🔄', tono: 'info' },
  { id: 'aprobacion_gg', titulo: 'Por Pagar · Aprobación GG', icono: '👔', tono: 'warning' },
  { id: 'finalizadas', titulo: 'Por Pagar / Pagado / Almacén', icono: '💳', tono: 'success' },
  { id: 'rechazadas', titulo: 'Rechazadas / Canceladas', icono: '⛔', tono: 'danger' },
];

export const COLUMNAS_REQUERIMIENTOS: readonly ColumnaKanbanDef[] = [
  { id: 'por_completar', titulo: 'Falta Prov. / Precio / Aclaratoria', icono: '🏢', tono: 'warning' },
  { id: 'listo_por_pagar', titulo: 'Listos para Por Pagar', icono: '✅', tono: 'info' },
  { id: 'esperando_aprobacion_gg', titulo: 'Esperando Aprobación GG', icono: '👔', tono: 'warning' },
  { id: 'en_por_pagar', titulo: 'En Por Pagar (Esperando Pago)', icono: '💸', tono: 'info' },
  { id: 'esperando_recepcion', titulo: 'Pagado · Por Recibir', icono: '📦', tono: 'success' },
  { id: 'completado', titulo: 'Recibidos / Despachados', icono: '🏁', tono: 'success' },
  { id: 'enviado_contado', titulo: 'Enviados a Contado', icono: '⚡', tono: 'info' },
  { id: 'rechazado', titulo: 'Rechazados / Cancelados', icono: '⛔', tono: 'danger' },
];

export const COLUMNAS_DIRECTAS: readonly ColumnaKanbanDef[] = [
  { id: 'pendiente_pago', titulo: 'Pendientes / Abonadas', icono: '⏳', tono: 'info' },
  { id: 'por_revision', titulo: 'Pagadas · Por revisión', icono: '🔎', tono: 'warning' },
  { id: 'revisada', titulo: 'Revisadas', icono: '✅', tono: 'success' },
  { id: 'anulada', titulo: 'Anuladas', icono: '⛔', tono: 'neutral' },
];

export const COLUMNAS_POR_PAGAR: readonly ColumnaKanbanDef[] = [
  { id: 'esperando_aprobacion', titulo: 'Esperando Aprobación', icono: '👔', tono: 'warning' },
  { id: 'vencida', titulo: 'Vencidas', icono: '🔴', tono: 'danger' },
  { id: 'por_pagar', titulo: 'Pendientes / Por Vencer', icono: '⏳', tono: 'info' },
  { id: 'por_revision', titulo: 'Pagadas · Por Revisión', icono: '🔎', tono: 'warning' },
  { id: 'pagada', titulo: 'Pagadas', icono: '✅', tono: 'success' },
  { id: 'anulada', titulo: 'Anuladas', icono: '⛔', tono: 'neutral' },
];

export function columnasDeContexto(contexto: ContextoVistaCompras): readonly ColumnaKanbanDef[] {
  if (contexto === 'solicitudes') return COLUMNAS_SOLICITUDES;
  if (contexto === 'requerimientos') return COLUMNAS_REQUERIMIENTOS;
  if (contexto === 'por_pagar') return COLUMNAS_POR_PAGAR;
  if (contexto === 'directas') return COLUMNAS_DIRECTAS;
  return [];
}

export function esOrdenUrgente(params: {
  prioridad?: string | null;
  urgency?: string | null;
  situacion?: string | null;
}): { esUrgente: boolean; motivoUrgencia: string | null } {
  const prio = String(params.prioridad ?? '').trim().toLowerCase();
  const urg = String(params.urgency ?? '').trim().toLowerCase();
  const sit = String(params.situacion ?? '').trim().toLowerCase();

  if (prio === 'alta') return { esUrgente: true, motivoUrgencia: 'Prioridad Alta' };
  if (urg === 'urgente') return { esUrgente: true, motivoUrgencia: 'Urgente / Parada' };
  if (sit === 'vencida') return { esUrgente: true, motivoUrgencia: 'Vencida' };
  return { esUrgente: false, motivoUrgencia: null };
}

/**
 * Clasifica una solicitud o requerimiento en una columna de `solicitudes`.
 * Garantiza que ningún estado conocido quede sin columna.
 */
export function resolverColumnaSolicitud(params: {
  estadoCodigo?: string | null;
  status?: string | null;
  yaConvertido?: boolean;
  requiereAprobacionGG?: boolean;
}): string {
  const cod = String(params.estadoCodigo ?? params.status ?? '').trim().toLowerCase();
  const yaConv = !!params.yaConvertido;
  const reqGG = !!params.requiereAprobacionGG;

  if (cod === 'rechazado' || cod === 'cancelado') return 'rechazadas';
  if (cod === 'aclaratoria_solicitada') return 'aclaratoria';
  if (cod === 'enviado_contado') return 'finalizadas';
  if (!yaConv) {
    if (cod === 'recibido' || cod === 'despachado' || cod === 'entrega_directa') return 'finalizadas';
    if (cod === 'esperando_aprobacion_gg') return 'aprobacion_gg';
    if (cod === 'aprobado' || cod === 'esperando_recepcion' || cod === 'pagado') return 'finalizadas';
    return 'por_cotizar';
  }
  if (cod === 'esperando_aprobacion_gg' || reqGG) return 'aprobacion_gg';
  if (
    cod === 'aprobado' ||
    cod === 'esperando_recepcion' ||
    cod === 'pagado' ||
    cod === 'recibido' ||
    cod === 'despachado' ||
    cod === 'entrega_directa'
  ) {
    return 'finalizadas';
  }
  return 'en_gestion';
}

/**
 * Clasifica un requerimiento en una columna de `requerimientos`.
 * Cubre los 11 valores de `CodigoEstadoDinamico` y los `RequirementStatus`.
 */
export function resolverColumnaRequerimiento(params: {
  estadoCodigo?: string | null;
  status?: string | null;
}): string {
  const cod = String(params.estadoCodigo ?? params.status ?? '').trim().toLowerCase();
  switch (cod) {
    case 'rechazado':
    case 'cancelado':
      return 'rechazado';
    case 'recibido':
    case 'despachado':
    case 'entrega_directa':
      return 'completado';
    case 'esperando_recepcion':
    case 'pagado':
      return 'esperando_recepcion';
    case 'esperando_aprobacion_gg':
      return 'esperando_aprobacion_gg';
    case 'aprobado':
      return 'en_por_pagar';
    case 'enviado_contado':
      return 'enviado_contado';
    case 'esperando_pago':
      return 'listo_por_pagar';
    case 'esperando_proveedor':
    case 'esperando_cotizacion':
    case 'aclaratoria_solicitada':
    case 'pendiente':
    default:
      return 'por_completar';
  }
}

/**
 * Clasifica una cuenta de Por Pagar en una columna mutuamente excluyente.
 */
export function resolverColumnaPorPagar(params: {
  situacion?: string | null;
  aprobacionEstado?: string | null;
  requiereRevisionPostPago?: boolean | null;
}): string {
  const sit = String(params.situacion ?? '').trim().toLowerCase();
  const aprob = String(params.aprobacionEstado ?? '').trim().toLowerCase();

  if (sit === 'anulada') return 'anulada';
  if ((sit === 'pagada' || aprob === 'pagada') && params.requiereRevisionPostPago) return 'por_revision';
  if (sit === 'pagada' || aprob === 'pagada') return 'pagada';
  if (aprob === 'esperando_aprobacion') return 'esperando_aprobacion';
  if (sit === 'vencida') return 'vencida';
  return 'por_pagar';
}

export interface OrdenVistaItem<T = any> {
  id: string;
  origen: ContextoVistaCompras;
  codigo: string;
  /** Código de origen / referencia (p. ej. REQ-0575 cuando el código principal ya es OC-2026-0304). */
  codigoSecundario?: string | null;
  titulo: string;
  empresaNombre: string;
  solicitanteNombre: string;
  proveedorNombre: string;
  maquinariaTexto: string | null;
  itemsCount: number;
  estadoCodigo: string;
  estadoLabel: string;
  estadoTono: 'warning' | 'info' | 'success' | 'danger' | 'neutral';
  columnaId: string;
  montoUsd: number;
  saldoUsd: number;
  monedaBadge: string | null;
  montoBsTexto: string | null;
  prioridad: string | null;
  esUrgente: boolean;
  motivoUrgencia: string | null;
  fechaIso: string;
  fechaCorta: string;
  raw: T;
}

export interface ColumnaKanbanConItems<T = any> {
  id: string;
  titulo: string;
  icono: string;
  tono: 'warning' | 'info' | 'success' | 'danger' | 'neutral';
  items: OrdenVistaItem<T>[];
  count: number;
  totalUsd: number;
  totalSaldoUsd: number;
  urgentesCount: number;
}

export interface ResumenVistaCompras {
  totalItems: number;
  totalUsd: number;
  totalSaldoUsd: number;
  totalUrgentes: number;
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function construirColumnasKanban<T>(
  contexto: ContextoVistaCompras,
  items: OrdenVistaItem<T>[],
): { columnas: ColumnaKanbanConItems<T>[]; resumen: ResumenVistaCompras } {
  const defs = columnasDeContexto(contexto);
  const mapa = new Map<string, OrdenVistaItem<T>[]>();
  for (const d of defs) mapa.set(d.id, []);

  for (const it of items) {
    const colId = mapa.has(it.columnaId) ? it.columnaId : defs[0]?.id;
    if (colId) mapa.get(colId)!.push(it);
  }

  const columnas: ColumnaKanbanConItems<T>[] = defs.map((d) => {
    const list = mapa.get(d.id) ?? [];
    // Dentro de cada columna, urgentes primero y luego más recientes
    const ordenados = [...list].sort((a, b) => {
      if (a.esUrgente !== b.esUrgente) return a.esUrgente ? -1 : 1;
      return String(b.fechaIso || '').localeCompare(String(a.fechaIso || ''));
    });
    const totalUsd = r2(ordenados.reduce((s, x) => s + (Number(x.montoUsd) || 0), 0));
    const totalSaldoUsd = r2(ordenados.reduce((s, x) => s + (Number(x.saldoUsd) || 0), 0));
    const urgentesCount = ordenados.filter((x) => x.esUrgente).length;
    return {
      ...d,
      items: ordenados,
      count: ordenados.length,
      totalUsd,
      totalSaldoUsd,
      urgentesCount,
    };
  });

  const resumen: ResumenVistaCompras = {
    totalItems: items.length,
    totalUsd: r2(items.reduce((s, x) => s + (Number(x.montoUsd) || 0), 0)),
    totalSaldoUsd: r2(items.reduce((s, x) => s + (Number(x.saldoUsd) || 0), 0)),
    totalUrgentes: items.filter((x) => x.esUrgente).length,
  };

  return { columnas, resumen };
}

export interface OrdenCompraRef {
  id?: string | null;
  code?: string | null;
  status?: string | null;
  inventory_requirement_id?: string | null;
}

export interface IndiceCodigosOc {
  porOrderId: Map<string, string>;
  porReqId: Map<string, string>;
}

/** Indexa correlativos oficiales OC-YYYY-#### (ignora vacíos y órdenes anuladas).
 *  Si un requerimiento tiene más de una orden con código, prioriza `recibida`. */
export function indexarCodigosOc(orders: readonly OrdenCompraRef[] | null | undefined): IndiceCodigosOc {
  const porOrderId = new Map<string, string>();
  const porReqId = new Map<string, string>();
  const statusPorReqId = new Map<string, string>();
  for (const o of orders || []) {
    const code = String(o?.code ?? '').trim();
    if (!code) continue;
    const st = String(o?.status ?? '').trim().toLowerCase();
    if (st === 'anulada') continue;
    if (o?.id) porOrderId.set(o.id, code);
    const reqId = o?.inventory_requirement_id;
    if (reqId) {
      const prevSt = statusPorReqId.get(reqId);
      if (!porReqId.has(reqId) || (st === 'recibida' && prevSt !== 'recibida')) {
        porReqId.set(reqId, code);
        statusPorReqId.set(reqId, st);
      }
    }
  }
  return { porOrderId, porReqId };
}

/** Resuelve el código oficial OC-YYYY-#### de una cuenta por su order_id o inventory_requirement_id. */
export function resolverCodigoOcDeCuenta(params: {
  orderId?: string | null;
  reqId?: string | null;
  indice: IndiceCodigosOc;
}): string | null {
  if (params.orderId) {
    const byOrder = params.indice.porOrderId.get(params.orderId);
    if (byOrder) return byOrder;
  }
  if (params.reqId) {
    const byReq = params.indice.porReqId.get(params.reqId);
    if (byReq) return byReq;
  }
  return null;
}

/** Devuelve el código principal a mostrar (OC-YYYY-#### → REQ-#### → CXP-YYYY-#### → documento) y su referencia secundaria. */
export function formatearCodigosCompra(params: {
  ocCode?: string | null;
  reqCode?: string | null;
  cuentaCode?: string | null;
  fallbackDoc?: string | null;
  fallback?: string;
}): { codigoPrincipal: string; codigoOrigen: string | null } {
  const oc = String(params.ocCode ?? '').trim();
  const req = String(params.reqCode ?? '').trim();
  const cxp = String(params.cuentaCode ?? '').trim();
  const doc = String(params.fallbackDoc ?? '').trim();
  const fb = params.fallback ?? 'CTA';
  if (oc) {
    const origen = req && req.toUpperCase() !== oc.toUpperCase() ? req : null;
    return { codigoPrincipal: oc, codigoOrigen: origen };
  }
  if (req) {
    return { codigoPrincipal: req, codigoOrigen: null };
  }
  if (cxp) {
    const origen = doc && doc.toUpperCase() !== cxp.toUpperCase() ? doc : null;
    return { codigoPrincipal: cxp, codigoOrigen: origen };
  }
  return {
    codigoPrincipal: doc || fb,
    codigoOrigen: null,
  };
}

export function construirFilasLista<T>(
  items: OrdenVistaItem<T>[],
): { filas: OrdenVistaItem<T>[]; resumen: ResumenVistaCompras } {
  const filas = [...items].sort((a, b) => {
    if (a.esUrgente !== b.esUrgente) return a.esUrgente ? -1 : 1;
    return String(b.fechaIso || '').localeCompare(String(a.fechaIso || ''));
  });

  const resumen: ResumenVistaCompras = {
    totalItems: filas.length,
    totalUsd: r2(filas.reduce((s, x) => s + (Number(x.montoUsd) || 0), 0)),
    totalSaldoUsd: r2(filas.reduce((s, x) => s + (Number(x.saldoUsd) || 0), 0)),
    totalUrgentes: filas.filter((x) => x.esUrgente).length,
  };

  return { filas, resumen };
}
