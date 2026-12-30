import type { DirectPurchase, InventoryRequirement, PurchaseLine, RequirementLine, Supplier } from '../types/database';
import {
  calcularRetencionIslr,
  leerIslrDeNota,
  aplicarIslrEnNota,
  resolverIslrEfectivoEnCadena,
  netoPendienteProveedor,
  type DesgloseIslr,
} from './islrRetencion';
import { extraerCapturaPago, limpiarNotasUsuario, type CapturaPagoInfo } from './proveedorPago';
import type { CotizacionAlternativa } from './cotizaciones';
import {
  normalizarPlan,
  lineaParte,
  bloquesBancoDelPlan,
  type PlanPago,
  type PartePlan,
  type EstadoParte,
} from './planPago';

export interface FotoProductoData {
  url: string;
  name: string;
}

export interface ContadoUrgenteMeta {
  autorizadoPor?: string | null;
  autorizadoEmployeeId?: string | null;
  pagadoPor?: string | null;
  pagadoEmployeeId?: string | null;
  frente?: string | null;
  moneda?: 'USD' | 'VES' | null;
  totalBs?: number | null;
  tasaBcv?: number | null;
  salidaInmediata?: boolean | null;
}

function cleanMetaField(s?: string | null): string {
  return String(s ?? '')
    .replace(/\|/g, '/')
    .replace(/\]/g, ')')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Empaqueta los metadatos operativos de una Compra de Contado / Urgente en la nota
 * sin requerir columnas nuevas que puedan fallar si no existe migración previa.
 */
export function inyectarContadoMetaEnNota(
  notaActual?: string | null,
  meta?: ContadoUrgenteMeta | null,
): string | null {
  const base = String(notaActual ?? '')
    .replace(/\[CONTADO_META:[^\]]*\]/gi, '')
    .trim();
  if (!meta) return base || null;

  const aut = cleanMetaField(meta.autorizadoPor);
  const autId = cleanMetaField(meta.autorizadoEmployeeId);
  const pag = cleanMetaField(meta.pagadoPor);
  const pagId = cleanMetaField(meta.pagadoEmployeeId);
  const frente = cleanMetaField(meta.frente);
  const moneda = meta.moneda === 'VES' ? 'VES' : meta.moneda === 'USD' ? 'USD' : '';
  const totalBs = Number(meta.totalBs) > 0 ? String(Math.round(Number(meta.totalBs) * 100) / 100) : '';
  const tasa = Number(meta.tasaBcv) > 0 ? String(Math.round(Number(meta.tasaBcv) * 10000) / 10000) : '';
  const salida =
    meta.salidaInmediata === true ? '1' : meta.salidaInmediata === false ? '0' : '';

  if (!aut && !pag && !frente && !moneda && !totalBs && !salida) {
    return base || null;
  }

  const tag = `[CONTADO_META: AutorizadoPor: ${aut} | AutorizadoId: ${autId} | PagadoPor: ${pag} | PagadoId: ${pagId} | Frente: ${frente} | Moneda: ${moneda} | TotalBs: ${totalBs} | Tasa: ${tasa} | SalidaInmediata: ${salida}]`;
  return base ? `${base}\n${tag}` : tag;
}

/**
 * Extrae los metadatos operativos de una Compra de Contado / Urgente desde la nota.
 */
export function extraerContadoMeta(nota?: string | null): ContadoUrgenteMeta | null {
  if (!nota) return null;
  const m = String(nota).match(/\[CONTADO_META:\s*([^\]]*)\]/i);
  if (!m || !m[1]) return null;

  const pares = m[1].split('|');
  const kv: Record<string, string> = {};
  for (const par of pares) {
    const idx = par.indexOf(':');
    if (idx <= 0) continue;
    const k = par.slice(0, idx).trim().toLowerCase();
    const v = par.slice(idx + 1).trim();
    kv[k] = v;
  }

  const totalBsNum = Number(kv['totalbs']);
  const tasaNum = Number(kv['tasa']);
  const monedaRaw = (kv['moneda'] || '').toUpperCase();
  const salidaRaw = kv['salidainmediata'];

  const out: ContadoUrgenteMeta = {
    autorizadoPor: kv['autorizadopor'] || null,
    autorizadoEmployeeId: kv['autorizadoid'] || null,
    pagadoPor: kv['pagadopor'] || null,
    pagadoEmployeeId: kv['pagadoid'] || null,
    frente: kv['frente'] || null,
    moneda: monedaRaw === 'VES' ? 'VES' : monedaRaw === 'USD' ? 'USD' : null,
    totalBs: Number.isFinite(totalBsNum) && totalBsNum > 0 ? totalBsNum : null,
    tasaBcv: Number.isFinite(tasaNum) && tasaNum > 0 ? tasaNum : null,
    salidaInmediata: salidaRaw === '1' ? true : salidaRaw === '0' ? false : null,
  };

  if (
    !out.autorizadoPor &&
    !out.pagadoPor &&
    !out.frente &&
    !out.moneda &&
    !out.totalBs &&
    out.salidaInmediata === null
  ) {
    return null;
  }
  return out;
}

/**
 * Empaqueta la nota del usuario con la foto del producto comprado (defensivo sin requerir columnas nativas)
 */
export function empaquetarNotaConFotoProducto(
  notaUsuario?: string | null,
  foto?: FotoProductoData | null
): string | null {
  const limpio = limpiarNotaFotoProducto(notaUsuario);
  if (!foto || !foto.url) return limpio || null;
  const tag = `[FOTO PRODUCTO: Url: ${foto.url.trim()} | Nombre: ${(foto.name || 'Foto del producto').trim()}]`;
  return limpio ? `${limpio}\n${tag}` : tag;
}

/**
 * Limpia la nota para mostrar solo el texto escrito por el usuario sin etiquetas técnicas
 */
export function extraerCotizacionesContado(nota?: string | null): CotizacionAlternativa[] {
  if (!nota) return [];
  const m = String(nota).match(/\[\[CONTADO_COTIZACIONES:([\s\S]*?):FIN_COTIZACIONES\]\]/i);
  if (!m?.[1]) return [];
  try {
    const parsed = JSON.parse(m[1]);
    return Array.isArray(parsed) ? (parsed as CotizacionAlternativa[]) : [];
  } catch {
    return [];
  }
}

export function inyectarCotizacionesContado(
  nota: string | null | undefined,
  cotizaciones: readonly CotizacionAlternativa[],
): string {
  const sinTag = String(nota || '')
    .replace(/\[\[CONTADO_COTIZACIONES:[\s\S]*?:FIN_COTIZACIONES\]\]/gi, '')
    .trim();
  if (!cotizaciones || cotizaciones.length === 0) return sinTag;
  const tag = `[[CONTADO_COTIZACIONES:${JSON.stringify(cotizaciones)}:FIN_COTIZACIONES]]`;
  return [sinTag, tag].filter(Boolean).join('\n');
}

export function inyectarPlanPagoContadoEnNota(
  nota: string | null | undefined,
  plan: PlanPago | null,
  opts?: { explicitoOff?: boolean },
): string | null {
  const sinTag = String(nota ?? '')
    .replace(/\[\[CONTADO_PLAN_PAGO:[\s\S]*?:FIN_PLAN_PAGO\]\]/gi, '')
    .trim();
  const normPlan = plan ? normalizarPlan(plan) : null;
  if (normPlan) {
    const tag = `[[CONTADO_PLAN_PAGO:${encodeURIComponent(JSON.stringify(normPlan))}:FIN_PLAN_PAGO]]`;
    return sinTag ? `${sinTag}\n${tag}` : tag;
  }
  if (opts?.explicitoOff) {
    const tag = '[[CONTADO_PLAN_PAGO:OFF:FIN_PLAN_PAGO]]';
    return sinTag ? `${sinTag}\n${tag}` : tag;
  }
  return sinTag || null;
}

export function extraerPlanPagoContado(nota?: string | null): { plan: PlanPago | null; desactivado: boolean } {
  if (!nota) return { plan: null, desactivado: false };
  const m = String(nota).match(/\[\[CONTADO_PLAN_PAGO:([\s\S]*?):FIN_PLAN_PAGO\]\]/i);
  if (!m || !m[1]) return { plan: null, desactivado: false };
  const raw = m[1].trim();
  if (raw.toUpperCase() === 'OFF') return { plan: null, desactivado: true };
  try {
    const decoded = raw.startsWith('%7B') || raw.startsWith('%5B') ? decodeURIComponent(raw) : raw;
    return { plan: normalizarPlan(JSON.parse(decoded)), desactivado: false };
  } catch {
    try {
      return { plan: normalizarPlan(JSON.parse(raw)), desactivado: false };
    } catch {
      return { plan: null, desactivado: false };
    }
  }
}

export function resolverPlanPagoEfectivoContado(params: {
  compraNote?: string | null;
  cuentaPlanPago?: unknown;
  reqPlanPago?: unknown;
}): PlanPago | null {
  const deNota = extraerPlanPagoContado(params.compraNote);
  if (deNota.desactivado) return null;
  const deCuenta = normalizarPlan(params.cuentaPlanPago);
  if (deCuenta) return deCuenta;
  if (deNota.plan) return deNota.plan;
  return normalizarPlan(params.reqPlanPago);
}

export function limpiarNotaFotoProducto(nota?: string | null): string {
  if (!nota) return '';
  return nota
    .replace(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi, '')
    .replace(/\[\[CONTADO_PLAN_PAGO:[\s\S]*?:FIN_PLAN_PAGO\]\]/gi, '')
    .replace(/\[FOTO PRODUCTO:[^\]]+\]/gi, '')
    .replace(/\[CONDICIONES_PAGO:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_META:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_METODOS_PROV:[^\]]*\]/gi, '')
    .replace(/\[ORIGEN_REQ_ID:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_ANULADA:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_ITEMS_BACKUP:[\s\S]*?:FIN_ITEMS_BACKUP\]/gi, '')
    .replace(/\[\[CONTADO_COTIZACIONES:[\s\S]*?:FIN_COTIZACIONES\]\]/gi, '')
    .replace(/\[RECIBO_PAGO:[^\]]+\]/gi, '')
    .replace(/\[FACTURA_CUENTA:[^\]]+\]/gi, '')
    .replace(/\[SIN_FACTURA_JUSTIFICADA:[^\]]+\]/gi, '')
    .replace(/\[APROBACION_CXP:[^\]]+\]/gi, '')
    .replace(/\[APROBADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[REVISION_CONTADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[EMPRESA_ID:[^\]]+\]/gi, '')
    .replace(/\[EMPRESA:[^\]]+\]/gi, '')
    .replace(/\[IVA_CUENTA:[^\]]*\]/gi, '')
    .replace(/\[ISLR:[^\]]*\]/gi, '')
    .trim();
}

/**
 * Extrae la foto del producto desde la compra directa (desde columnas dedicadas, desde el primer item o desde notas)
 */
export function extraerFotoProducto(c: Partial<DirectPurchase> | null | undefined): FotoProductoData | null {
  if (!c) return null;

  // 1. Si viene como campo de primer nivel
  if (c.foto_producto_url) {
    return { url: c.foto_producto_url, name: c.foto_producto_name || 'Foto del producto' };
  }

  // 2. Si viene en el primer renglón de items (jsonb)
  if (Array.isArray(c.items) && c.items[0]?.image_url) {
    return { url: c.items[0].image_url, name: 'Foto del producto' };
  }

  // 3. Si viene empaquetado en la nota
  const nota = c.note || '';
  const match = nota.match(/\[FOTO PRODUCTO:\s*Url:\s*([^|]+)\|\s*Nombre:\s*([^\]]+)\]/i);
  if (match) {
    const url = match[1].trim();
    if (url && url !== 'null' && url !== 'undefined') {
      return { url, name: match[2].trim() || 'Foto del producto' };
    }
  }

  return null;
}

export interface ResumenMontosContado {
  moneda: 'USD' | 'VES';
  tasaUsada: number;
  subtotalUsd: number;
  baseImponibleUsd: number;
  ivaUsd: number;
  totalUsd: number;
  subtotalBs: number;
  baseImponibleBs: number;
  ivaBs: number;
  totalBs: number;
}

/**
 * Determina si una Compra de Contado fue cargada realmente en Bolívares (`VES`).
 * Importante: `normalizarRenglonCompraContado` también guarda `price_bs` y `total_bs`
 * de referencia en compras `USD`, por lo que NO se debe asumir `VES` solo porque
 * exista `price_bs > 0` cuando la moneda explícita es `USD`.
 */
export function esCompraContadoEnVes(
  meta: Pick<ContadoUrgenteMeta, 'moneda'> | null | undefined,
  items?: readonly PurchaseLine[] | null,
): boolean {
  if (meta?.moneda === 'VES') return true;
  if (meta?.moneda === 'USD') return false;
  const list = Array.isArray(items) ? items : [];
  if (list.some((l) => l?.currency === 'VES')) return true;
  if (list.some((l) => l?.currency === 'USD')) return false;
  return list.some((l) => ((Number(l?.price_bs) || 0) > 0 || (Number(l?.total_bs) || 0) > 0) && !(Number(l?.price) > 0));
}

export interface TasaResueltaCompraContado {
  /** Tasa que debe aplicarse para mostrar/recalcular esta compra. */
  tasaEfectiva: number;
  /** Fecha YYYY-MM-DD asociada a `tasaEfectiva` (fecha de la tasa del día o fecha histórica). */
  fechaTasa: string | null;
  /** true = usa la tasa BCV vigente del día; false = conserva la tasa histórica guardada. */
  usaTasaHoy: boolean;
  /** true = la compra ya está cerrada/pagada/anulada y debe conservar su tasa histórica. */
  esHistorica: boolean;
  /** Tasa guardada originalmente en la compra (si existe). */
  tasaOriginal: number | null;
  /** Monto en Bs resultante de aplicar la regla correcta (histórico fijo si cerrada en VES; recalculado si abierta). */
  totalBs: number;
  /** Etiqueta legible de origen de la tasa (para transparencia en UI/PDF). */
  etiquetaOrigen: string;
}

/**
 * Resuelve la tasa y el total en Bs de una Compra de Contado respetando la regla operativa:
 * - Compras nuevas o abiertas (`pendiente` / `abonada`): actualizan automáticamente a la tasa BCV vigente del día.
 * - Compras históricas ya cerradas/pagadas/anuladas: conservan intacta su tasa y sus Bs originales.
 */
export function resolverTasaCompraContado(params: {
  situacion: EstadoLiquidacionContado['situacion'] | 'nueva';
  moneda: 'USD' | 'VES';
  totalUsd: number;
  meta?: Pick<ContadoUrgenteMeta, 'moneda' | 'tasaBcv' | 'totalBs'> | null;
  items?: readonly PurchaseLine[] | null;
  tasaBcvHoy: number | null | undefined;
  fechaTasaHoy?: string | null;
  fechaCompra?: string | null;
  /** Override manual (ej. cuando el usuario cambia el toggle «Ver a tasa de ese día / de hoy»). */
  forzarTasaDiaCompra?: boolean;
}): TasaResueltaCompraContado {
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
  const esHistorica = params.situacion === 'pagada' || params.situacion === 'anulada';
  const tasaHoy = Number(params.tasaBcvHoy) > 0 ? Number(params.tasaBcvHoy) : 0;
  const tasaLinea = (params.items ?? []).find((l) => (Number(l?.exchange_rate) || 0) > 0)?.exchange_rate ?? null;
  const tasaOriginalNum =
    Number(params.meta?.tasaBcv) > 0
      ? Number(params.meta!.tasaBcv)
      : Number(tasaLinea) > 0
        ? Number(tasaLinea)
        : null;
  const fechaOrig = params.fechaCompra ? String(params.fechaCompra).slice(0, 10) : null;
  const fechaHoy = params.fechaTasaHoy ? String(params.fechaTasaHoy).slice(0, 10) : null;

  const usarOriginal =
    params.forzarTasaDiaCompra != null
      ? Boolean(params.forzarTasaDiaCompra && tasaOriginalNum && tasaOriginalNum > 0)
      : Boolean(esHistorica && tasaOriginalNum && tasaOriginalNum > 0);

  const tasaEfectiva = usarOriginal
    ? tasaOriginalNum!
    : (tasaHoy > 0 ? tasaHoy : (tasaOriginalNum ?? 0));
  const usaTasaHoy = !usarOriginal && tasaHoy > 0;
  const fechaTasa = usaTasaHoy ? fechaHoy : (fechaOrig || fechaHoy);

  const totalUsdNum = Number(params.totalUsd) || 0;
  const bsFijoHistorico =
    usarOriginal && params.moneda === 'VES' && Number(params.meta?.totalBs) > 0
      ? r2(Number(params.meta!.totalBs))
      : null;
  const totalBs = bsFijoHistorico != null
    ? bsFijoHistorico
    : (tasaEfectiva > 0 ? r2(totalUsdNum * tasaEfectiva) : 0);

  const etiquetaOrigen = usaTasaHoy
    ? 'Tasa BCV del día'
    : esHistorica
      ? 'Tasa histórica de pago'
      : 'Tasa registrada';

  return {
    tasaEfectiva,
    fechaTasa,
    usaTasaHoy,
    esHistorica,
    tasaOriginal: tasaOriginalNum,
    totalBs,
    etiquetaOrigen,
  };
}

/**
 * Normaliza un renglón de Compra de Contado asegurando que `price` quede SIEMPRE
 * en USD (para el costo unitario del trigger de inventario en Supabase) mientras
 * preserva los montos exactos en Bolívares si fue cargado en `VES`.
 */
export function normalizarRenglonCompraContado(
  line: PurchaseLine,
  monedaFormulario: 'USD' | 'VES',
  tasaBcv: number | null | undefined,
): PurchaseLine {
  const qty = Math.max(0, Number(line.qty) || 0);
  const tasa = Number(tasaBcv) > 0 ? Number(tasaBcv) : Number(line.exchange_rate) || 0;

  if (monedaFormulario === 'VES') {
    const modo = line.modo_precio === 'total' ? 'total' : 'unidad';
    const subBs =
      modo === 'total' && (Number(line.total_bs) || 0) > 0
        ? Math.round((Number(line.total_bs) || 0) * 100) / 100
        : Math.round(qty * (Number(line.price_bs) || 0) * 100) / 100;
    const unitBs = qty > 0 ? Math.round((subBs / qty) * 10000) / 10000 : Number(line.price_bs) || 0;
    const unitUsd = tasa > 0 ? Math.round((unitBs / tasa) * 1000000) / 1000000 : Number(line.price) || 0;
    return {
      ...line,
      price: unitUsd,
      currency: 'VES',
      modo_precio: modo,
      price_bs: unitBs,
      total_bs: subBs,
      exchange_rate: tasa > 0 ? tasa : null,
    };
  }

  const unitUsd = Number(line.price) || 0;
  return {
    ...line,
    price: unitUsd,
    currency: 'USD',
    modo_precio: 'unidad',
    price_bs: tasa > 0 ? Math.round(unitUsd * tasa * 100) / 100 : null,
    total_bs: tasa > 0 ? Math.round(qty * unitUsd * tasa * 100) / 100 : null,
    exchange_rate: tasa > 0 ? tasa : null,
  };
}

/**
 * Calcula los totales exactos en USD y Bs de una Compra de Contado / Urgente
 * respetando renglones exentos de IVA y sin deriva de redondeo cuando se carga en Bs.
 */
export function calcularResumenCompraContado(
  items: readonly PurchaseLine[],
  monedaFormulario: 'USD' | 'VES',
  tasaBcv: number | null | undefined,
  alicuotaIva: number,
): ResumenMontosContado {
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
  const alic = Math.min(100, Math.max(0, Number(alicuotaIva) || 0));
  const tasa = Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;
  const normItems = (items || []).map((l) => normalizarRenglonCompraContado(l, monedaFormulario, tasa));

  const subtotalUsdRaw = normItems.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const baseUsdRaw = normItems.reduce(
    (s, l) => s + (l.exento ? 0 : (Number(l.qty) || 0) * (Number(l.price) || 0)),
    0,
  );
  const ivaUsd = r2((baseUsdRaw * alic) / 100);
  const subtotalUsd = r2(subtotalUsdRaw);
  const baseImponibleUsd = r2(baseUsdRaw);
  const totalUsd = r2(subtotalUsdRaw + ivaUsd);

  if (monedaFormulario === 'VES') {
    const subBsRaw = normItems.reduce((s, l) => {
      const q = Number(l.qty) || 0;
      const totL =
        l.modo_precio === 'total' && (Number(l.total_bs) || 0) > 0
          ? Number(l.total_bs) || 0
          : q * (Number(l.price_bs) || 0);
      return s + totL;
    }, 0);
    const baseBsRaw = normItems.reduce((s, l) => {
      if (l.exento) return s;
      const q = Number(l.qty) || 0;
      const totL =
        l.modo_precio === 'total' && (Number(l.total_bs) || 0) > 0
          ? Number(l.total_bs) || 0
          : q * (Number(l.price_bs) || 0);
      return s + totL;
    }, 0);
    const subtotalBs = r2(subBsRaw);
    const baseImponibleBs = r2(baseBsRaw);
    const ivaBs = r2((baseImponibleBs * alic) / 100);
    const totalBs = r2(subtotalBs + ivaBs);
    return {
      moneda: 'VES',
      tasaUsada: tasa,
      subtotalUsd,
      baseImponibleUsd,
      ivaUsd,
      totalUsd,
      subtotalBs,
      baseImponibleBs,
      ivaBs,
      totalBs,
    };
  }

  const subtotalBs = tasa > 0 ? r2(subtotalUsd * tasa) : 0;
  const baseImponibleBs = tasa > 0 ? r2(baseImponibleUsd * tasa) : 0;
  const ivaBs = tasa > 0 ? r2(ivaUsd * tasa) : 0;
  const totalBs = tasa > 0 ? r2(totalUsd * tasa) : 0;

  return {
    moneda: 'USD',
    tasaUsada: tasa,
    subtotalUsd,
    baseImponibleUsd,
    ivaUsd,
    totalUsd,
    subtotalBs,
    baseImponibleBs,
    ivaBs,
    totalBs,
  };
}

export interface ItemDeseadoSalidaContado {
  item_id: string;
  qty: number;
  unit_cost: number | null;
}

export interface MovimientoPrevioSalidaContado {
  item_id: string;
  kind: string;
  qty: number;
}

export interface DeltaMovimientoSalidaContado {
  item_id: string;
  kind: 'salida' | 'entrada';
  qty: number;
  unit_cost: number | null;
  esReverso: boolean;
}

/**
 * Conciliación 100% ADITIVA (sin DELETE ni UPDATE sobre movimientos históricos)
 * de la salida inmediata de inventario para una Compra de Contado / Urgente:
 * - Si es nueva y tiene `salidaInmediataActiva = true`: emite `salida` por la cantidad comprada,
 *   dejando el stock neto del estante sin inflar y trazando la entrada + salida.
 * - Si se edita aumentando cantidad: emite `salida` solo por la diferencia.
 * - Si se edita bajando cantidad o apagando `salidaInmediataActiva`: emite `entrada` sin `unit_cost`
 *   (reverso que devuelve al stock disponible sin alterar el costo promedio PMP).
 */
export function calcularDeltasSalidaInmediataContado(
  itemsDeseados: readonly ItemDeseadoSalidaContado[],
  salidaInmediataActiva: boolean,
  movimientosPrevios: readonly MovimientoPrevioSalidaContado[],
): DeltaMovimientoSalidaContado[] {
  const previoPorItem = new Map<string, number>();
  for (const m of movimientosPrevios || []) {
    if (!m?.item_id) continue;
    const q = Number(m.qty) || 0;
    if (!(q > 0)) continue;
    const signo = m.kind === 'salida' || m.kind === 'consumo' ? 1 : m.kind === 'entrada' ? -1 : 0;
    if (signo === 0) continue;
    previoPorItem.set(m.item_id, (previoPorItem.get(m.item_id) || 0) + signo * q);
  }

  const deseadoPorItem = new Map<string, { qty: number; unit_cost: number | null }>();
  if (salidaInmediataActiva) {
    for (const it of itemsDeseados || []) {
      if (!it?.item_id) continue;
      const q = Number(it.qty) || 0;
      if (!(q > 0)) continue;
      const prev = deseadoPorItem.get(it.item_id);
      deseadoPorItem.set(it.item_id, {
        qty: (prev?.qty || 0) + q,
        unit_cost: it.unit_cost != null && Number(it.unit_cost) > 0 ? Number(it.unit_cost) : (prev?.unit_cost ?? null),
      });
    }
  }

  const todosIds = new Set<string>([...previoPorItem.keys(), ...deseadoPorItem.keys()]);
  const out: DeltaMovimientoSalidaContado[] = [];

  for (const itemId of todosIds) {
    const prevNeto = Math.round((previoPorItem.get(itemId) || 0) * 10000) / 10000;
    const des = deseadoPorItem.get(itemId);
    const desQty = Math.round((des?.qty || 0) * 10000) / 10000;
    const delta = Math.round((desQty - prevNeto) * 10000) / 10000;

    if (delta > 0.0001) {
      out.push({
        item_id: itemId,
        kind: 'salida',
        qty: delta,
        unit_cost: des?.unit_cost ?? null,
        esReverso: false,
      });
    } else if (delta < -0.0001) {
      out.push({
        item_id: itemId,
        kind: 'entrada',
        qty: Math.abs(delta),
        unit_cost: null,
        esReverso: true,
      });
    }
  }

  return out;
}

export type ModoInventarioContado = 'inventario' | 'consumo_directo';

export type MovimientoReconciliadoContado = {
  item_id: string;
  kind: 'entrada' | 'salida';
  qty: number;
  unit_cost: number | null;
  esReverso: boolean;
  etiqueta: 'entrada_compra' | 'salida_consumo' | 'reverso_entrada' | 'reverso_salida';
};

/**
 * Reconciliación 100% ADITIVA de movimientos en `inventory_movements` para una Compra de Contado:
 * - Modo `'inventario'` (Dejar en inventario): garantiza que exista la `entrada` por `qty`
 *   (y si antes tenía `salida` por consumo directo, emite reverso de salida para devolver al stock).
 *   Saldo neto en Existencias = `+qty`.
 * - Modo `'consumo_directo'` (Entra y sale de una vez): garantiza que existan AMBOS movimientos:
 *   1) `entrada` por `qty` (con `unit_cost`), y
 *   2) `salida` por `qty` (consumo inmediato en equipo/frente).
 *   Saldo neto en Existencias = `0`.
 * - Anulación (`anulado = true`): revierte tanto entradas como salidas previas. Saldo neto = `0`.
 */
export function reconciliarMovimientosContado(
  itemsDeseados: readonly ItemDeseadoSalidaContado[],
  modo: ModoInventarioContado,
  movimientosPrevios: readonly MovimientoPrevioSalidaContado[],
  anulado = false,
): MovimientoReconciliadoContado[] {
  const entPrev = new Map<string, number>();
  const salPrev = new Map<string, number>();

  for (const m of movimientosPrevios || []) {
    if (!m?.item_id) continue;
    const q = Number(m.qty) || 0;
    if (!(q > 0)) continue;
    if (m.kind === 'entrada') {
      entPrev.set(m.item_id, (entPrev.get(m.item_id) || 0) + q);
    } else if (m.kind === 'salida' || m.kind === 'consumo') {
      salPrev.set(m.item_id, (salPrev.get(m.item_id) || 0) + q);
    }
  }

  const deseadoPorItem = new Map<string, { qty: number; unit_cost: number | null }>();
  if (!anulado) {
    for (const it of itemsDeseados || []) {
      if (!it?.item_id) continue;
      const q = Number(it.qty) || 0;
      if (!(q > 0)) continue;
      const prev = deseadoPorItem.get(it.item_id);
      deseadoPorItem.set(it.item_id, {
        qty: (prev?.qty || 0) + q,
        unit_cost: it.unit_cost != null && Number(it.unit_cost) > 0 ? Number(it.unit_cost) : (prev?.unit_cost ?? null),
      });
    }
  }

  const todosIds = new Set<string>([...entPrev.keys(), ...salPrev.keys(), ...deseadoPorItem.keys()]);
  const out: MovimientoReconciliadoContado[] = [];

  for (const itemId of todosIds) {
    const ePrev = Math.round((entPrev.get(itemId) || 0) * 10000) / 10000;
    const sPrev = Math.round((salPrev.get(itemId) || 0) * 10000) / 10000;
    const des = deseadoPorItem.get(itemId);
    const desQty = Math.round((des?.qty || 0) * 10000) / 10000;
    const cost = des?.unit_cost ?? null;

    const entDeseada = anulado ? 0 : desQty;
    const salDeseada = anulado ? 0 : modo === 'consumo_directo' ? desQty : 0;

    const deltaEnt = Math.round((entDeseada - ePrev) * 10000) / 10000;
    const deltaSal = Math.round((salDeseada - sPrev) * 10000) / 10000;

    if (deltaEnt > 0.0001) {
      out.push({
        item_id: itemId,
        kind: 'entrada',
        qty: deltaEnt,
        unit_cost: cost,
        esReverso: false,
        etiqueta: 'entrada_compra',
      });
    } else if (deltaEnt < -0.0001) {
      out.push({
        item_id: itemId,
        kind: 'salida',
        qty: Math.abs(deltaEnt),
        unit_cost: null,
        esReverso: true,
        etiqueta: 'reverso_entrada',
      });
    }

    if (deltaSal > 0.0001) {
      out.push({
        item_id: itemId,
        kind: 'salida',
        qty: deltaSal,
        unit_cost: cost,
        esReverso: false,
        etiqueta: 'salida_consumo',
      });
    } else if (deltaSal < -0.0001) {
      out.push({
        item_id: itemId,
        kind: 'entrada',
        qty: Math.abs(deltaSal),
        unit_cost: null,
        esReverso: true,
        etiqueta: 'reverso_salida',
      });
    }
  }

  return out;
}

/**
 * Construye el motivo (`reason`) legible y trazable para `inventory_movements`
 * incluyendo la marca `[SALIDA_CONTADO_ID:<uuid>]` para reconciliar futuras ediciones.
 */
export function construirMotivoSalidaContado(opts: {
  cdId: string;
  code?: string | null;
  equipoLabel?: string | null;
  frente?: string | null;
  autorizadoPor?: string | null;
  pagadoPor?: string | null;
  esReverso?: boolean;
}): string {
  const tag = `[SALIDA_CONTADO_ID:${opts.cdId}]`;
  const codigo = (opts.code || 'CONTADO').trim().toUpperCase();
  if (opts.esReverso) {
    return `REVERSO SALIDA INMEDIATA · COMPRA CONTADO ${codigo} ${tag}`.trim();
  }
  const partes = [
    `SALIDA INMEDIATA · COMPRA CONTADO ${codigo}`,
    opts.equipoLabel ? opts.equipoLabel.trim().toUpperCase() : '',
    opts.frente ? `FRENTE: ${opts.frente.trim().toUpperCase()}` : '',
    opts.autorizadoPor ? `AUTORIZÓ: ${opts.autorizadoPor.trim().toUpperCase()}` : '',
    opts.pagadoPor ? `PAGÓ: ${opts.pagadoPor.trim().toUpperCase()}` : '',
  ].filter(Boolean);
  return `${partes.join(' · ')} ${tag}`.trim();
}

/**
 * Construye el payload listo para insertar en `direct_purchases` a partir de un
 * `InventoryRequirement` existente (conservando empresa, proveedor, máquina/vehículo,
 * ítems en USD/Bs, IVA, factura, autorizado, frente/área y nota limpia).
 */
export function construirPayloadContadoDesdeRequerimiento(
  req: {
    id: string;
    code?: string | null;
    company_id?: string | null;
    supplier_id?: string | null;
    machinery_id?: string | null;
    vehicle_id?: string | null;
    area?: string | null;
    title?: string | null;
    note?: string | null;
    observaciones?: string | null;
    iva_alicuota?: number | null;
    autorizado_nombre?: string | null;
    autorizado_employee_id?: string | null;
    solicitante_nombre?: string | null;
    items?: readonly any[] | null;
  },
  opts?: {
    tasaBcv?: number | null;
    facturaUrl?: string | null;
    facturaKind?: 'image' | 'pdf' | null;
    facturaName?: string | null;
    pagadoPor?: string | null;
    salidaInmediata?: boolean;
    notaLimpia?: string | null;
  },
): {
  company_id: string | null;
  supplier_id: string | null;
  category: string;
  items: PurchaseLine[];
  total: number;
  alicuota_iva: number;
  factura_url: string | null;
  factura_type: 'image' | 'pdf' | null;
  factura_name: string | null;
  note: string | null;
  machinery_id: string | null;
  vehicle_id: string | null;
  meta: ContadoUrgenteMeta;
} {
  const tasa = Number(opts?.tasaBcv) > 0 ? Number(opts?.tasaBcv) : 0;
  const alic = Math.min(100, Math.max(0, Number(req.iva_alicuota) || 0));
  const rawItems = Array.isArray(req.items) ? req.items : [];
  const supplierPrincipalId =
    req.supplier_id ??
    (rawItems.find((it) => it && it.supplier_id)?.supplier_id
      ? String(rawItems.find((it) => it && it.supplier_id).supplier_id)
      : null);
  let hayVes = false;

  const items: PurchaseLine[] = rawItems
    .filter((it) => it && String(it.name || it.description || '').trim() && (Number(it.qty) || 0) > 0)
    .map((it) => {
      const qty = Number(it.qty) || 1;
      const isVes = String(it.currency || '').toUpperCase() === 'VES' || (Number(it.price_bs) || 0) > 0 || (Number(it.total_bs) || 0) > 0;
      if (isVes) hayVes = true;
      const rateIt = Number(it.exchange_rate) > 0 ? Number(it.exchange_rate) : tasa;
      let priceUsd = Number(it.price_usd) || 0;
      if (!(priceUsd > 0)) {
        if (it.modo_precio === 'total' && (Number(it.total_usd) || 0) > 0) {
          priceUsd = Math.round(((Number(it.total_usd) || 0) / qty) * 1000000) / 1000000;
        } else if (isVes && rateIt > 0) {
          const pBs = Number(it.price_bs) || (Number(it.total_bs) > 0 ? Number(it.total_bs) / qty : Number(it.est_price) || 0);
          priceUsd = Math.round((pBs / rateIt) * 1000000) / 1000000;
        } else {
          priceUsd = Number(it.est_price) || 0;
        }
      }
      const line: PurchaseLine = {
        description: String(it.name || it.description || '').trim().toUpperCase(),
        qty,
        unit: it.unit ? String(it.unit).trim().toUpperCase() : null,
        price: priceUsd,
        item_id: it.item_id ?? it.product_id ?? null,
        exento: Boolean(it.exento),
        image_url: it.image ?? it.image_url ?? null,
        machinery_id: it.machinery_id ?? req.machinery_id ?? null,
        vehicle_id: it.vehicle_id ?? req.vehicle_id ?? null,
        supplier_id: it.supplier_id ?? supplierPrincipalId ?? null,
        supplier_name: it.supplier_name ? String(it.supplier_name).trim() : null,
        metodo_pago: it.metodo_pago ? String(it.metodo_pago).trim() : null,
      };
      return normalizarRenglonCompraContado(
        {
          ...line,
          price_bs: Number(it.price_bs) || (isVes ? Number(it.est_price) || null : null),
          total_bs: Number(it.total_bs) || null,
          modo_precio: it.modo_precio === 'total' ? 'total' : 'unidad',
          exchange_rate: rateIt > 0 ? rateIt : null,
        },
        isVes ? 'VES' : 'USD',
        rateIt,
      );
    });

  const monedaForm: 'USD' | 'VES' = hayVes ? 'VES' : 'USD';
  const res = calcularResumenCompraContado(items, monedaForm, tasa, alic);
  const meta: ContadoUrgenteMeta = {
    autorizadoPor: req.autorizado_nombre?.trim().toUpperCase() || null,
    autorizadoEmployeeId: req.autorizado_employee_id ?? null,
    pagadoPor: opts?.pagadoPor?.trim().toUpperCase() || req.solicitante_nombre?.trim().toUpperCase() || null,
    frente: req.area?.trim().toUpperCase() || null,
    moneda: monedaForm,
    totalBs: res.totalBs > 0 ? res.totalBs : null,
    tasaBcv: tasa > 0 ? tasa : null,
    salidaInmediata: opts?.salidaInmediata ?? Boolean(req.machinery_id || req.vehicle_id || req.area?.trim()),
  };

  const baseNota = [
    req.code ? `Convertido desde ${req.code}` : '',
    opts?.notaLimpia?.trim() || req.title?.trim() || req.note?.trim() || '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();

  let notaCompuesta = inyectarContadoMetaEnNota(baseNota, meta);
  if (req.id) {
    notaCompuesta = inyectarOrigenReqContadoEnNota(notaCompuesta, req.id);
  }
  const islrReq = leerIslrDeNota(req.observaciones) || leerIslrDeNota(req.note);
  if (islrReq?.activo && islrReq.pct > 0) {
    notaCompuesta = aplicarIslrEnNota(notaCompuesta, {
      activo: true,
      pct: islrReq.pct,
      codigo: islrReq.codigo,
      baseImponibleUsd: res.subtotalUsd,
      totalFacturaUsd: res.totalUsd,
    });
  }

  return {
    company_id: req.company_id ?? null,
    supplier_id: supplierPrincipalId,
    category: 'repuestos',
    items,
    total: res.totalUsd,
    alicuota_iva: alic,
    factura_url: opts?.facturaUrl ?? null,
    factura_type: opts?.facturaKind ?? null,
    factura_name: opts?.facturaName ?? null,
    note: notaCompuesta,
    machinery_id: req.machinery_id ?? null,
    vehicle_id: req.vehicle_id ?? null,
    meta,
  };
}

// ── ⛔ ANULACIÓN AUDITABLE (SIN DELETE) Y ESTADO DE LIQUIDACIÓN DE CONTADO ───

export interface ContadoAnuladaInfo {
  anulada: true;
  por: string;
  fecha: string;
  motivo: string;
  montoOriginalUsd: number;
  itemsOriginales: PurchaseLine[];
}

export function inyectarAnulacionContadoEnNota(
  notaActual: string | null | undefined,
  info: Omit<ContadoAnuladaInfo, 'anulada'> | null,
): string | null {
  const limpia = String(notaActual ?? '')
    .replace(/\[CONTADO_ANULADA:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_ITEMS_BACKUP:[\s\S]*?:FIN_ITEMS_BACKUP\]/gi, '')
    .replace(/\[\[CONTADO_COTIZACIONES:[\s\S]*?:FIN_COTIZACIONES\]\]/gi, '')
    .trim();
  if (!info) return limpia || null;

  const por = cleanMetaField(info.por) || 'USUARIO';
  const fecha = cleanMetaField(info.fecha) || new Date().toISOString();
  const motivo = cleanMetaField(info.motivo) || 'ANULADA';
  const monto = Math.round((Number(info.montoOriginalUsd) || 0) * 100) / 100;
  const tag = `[CONTADO_ANULADA: Por: ${por} | Fecha: ${fecha} | Motivo: ${motivo} | MontoOriginal: ${monto}]`;
  let backupTag = '';
  if (Array.isArray(info.itemsOriginales) && info.itemsOriginales.length > 0) {
    try {
      backupTag = `[CONTADO_ITEMS_BACKUP:${encodeURIComponent(JSON.stringify(info.itemsOriginales))}:FIN_ITEMS_BACKUP]`;
    } catch {
      backupTag = '';
    }
  }
  return [limpia, tag, backupTag].filter(Boolean).join('\n');
}

export function extraerAnulacionContado(nota?: string | null): ContadoAnuladaInfo | null {
  if (!nota) return null;
  const s = String(nota);
  const m = s.match(/\[CONTADO_ANULADA:\s*([^\]]*)\]/i);
  if (!m || !m[1]) return null;
  const kv: Record<string, string> = {};
  for (const par of m[1].split('|')) {
    const idx = par.indexOf(':');
    if (idx <= 0) continue;
    kv[par.slice(0, idx).trim().toLowerCase()] = par.slice(idx + 1).trim();
  }
  let itemsOriginales: PurchaseLine[] = [];
  const mb = s.match(/\[CONTADO_ITEMS_BACKUP:([\s\S]*?):FIN_ITEMS_BACKUP\]/i);
  if (mb && mb[1]) {
    try {
      const parsed = JSON.parse(decodeURIComponent(mb[1].trim()));
      if (Array.isArray(parsed)) itemsOriginales = parsed;
    } catch {
      itemsOriginales = [];
    }
  }
  return {
    anulada: true,
    por: kv['por'] || 'Usuario',
    fecha: kv['fecha'] || '',
    motivo: kv['motivo'] || 'Anulada',
    montoOriginalUsd: Number(kv['montooriginal']) || 0,
    itemsOriginales,
  };
}

export function esCompraDirectaAnulada(
  c?: Pick<DirectPurchase, 'note'> | null,
  ctaEspejo?: { estado?: string | null } | null,
): boolean {
  if (!c) return false;
  if (extraerAnulacionContado(c.note)) return true;
  if (ctaEspejo?.estado === 'anulada') return true;
  return false;
}

export type SituacionPagoContado = 'pendiente' | 'abonada' | 'pagada' | 'anulada';

export interface EstadoLiquidacionContado {
  situacion: SituacionPagoContado;
  totalUsd: number;
  abonadoUsd: number;
  saldoUsd: number;
  tieneCuentaEspejo: boolean;
}

/**
 * Resuelve el estado real de pago de una Compra de Contado / Urgente cruzándola
 * con su cuenta espejo en `cuentas` (`[COMPRA_DIRECTA_ID:<id>]`) y sus `cuenta_abonos`.
 * Si es una compra histórica sin cuenta espejo, se considera pagada de contado ($0 saldo).
 */
export function resolverEstadoLiquidacionContado(
  compra: Pick<DirectPurchase, 'total' | 'note'> & { alicuota_iva?: number | null },
  cuentaEspejo?: { estado?: string | null; monto?: number | null; nota?: string | null; alicuota_iva?: number | null } | null,
  abonos?: readonly { monto?: number | null }[] | null,
): EstadoLiquidacionContado {
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
  const infoAnul = extraerAnulacionContado(compra.note);
  if (infoAnul || cuentaEspejo?.estado === 'anulada') {
    const montoOrig = infoAnul?.montoOriginalUsd || r2(Number(compra.total) || Number(cuentaEspejo?.monto) || 0);
    return {
      situacion: 'anulada',
      totalUsd: montoOrig,
      abonadoUsd: 0,
      saldoUsd: 0,
      tieneCuentaEspejo: Boolean(cuentaEspejo),
    };
  }

  // Fuente de verdad del total: la propia compra (`direct_purchases.total`), cayendo a
  // `cuentaEspejo.monto` solo si la compra no trae monto (> 0). Evita que un monto viejo
  // en `cuentas` descuadre «Saldo por pagar» contra «A pagar» tras editar IVA/ítems.
  const totalUsd = r2(Number(compra.total) > 0 ? Number(compra.total) : Number(cuentaEspejo?.monto) || 0);
  if (!cuentaEspejo) {
    return {
      situacion: 'pagada',
      totalUsd,
      abonadoUsd: totalUsd,
      saldoUsd: 0,
      tieneCuentaEspejo: false,
    };
  }

  const islrMeta = resolverIslrEfectivoEnCadena([compra.note, cuentaEspejo.nota]);
  const alicEff = compra.alicuota_iva ?? cuentaEspejo.alicuota_iva ?? null;
  const desgIslr =
    islrMeta && islrMeta.activo && islrMeta.pct > 0
      ? calcularRetencionIslr({
          totalFacturaUsd: totalUsd,
          baseImponibleUsd: islrMeta.baseImponibleUsd,
          alicuotaIva: alicEff,
          pct: islrMeta.pct,
          codigo: islrMeta.codigo,
          activo: true,
        })
      : null;

  const sumaAbonos = r2((abonos || []).reduce((s, a) => s + (Number(a?.monto) || 0), 0));
  const { objetivoTransferirUsd, saldoNetoUsd } = netoPendienteProveedor({
    montoCuentaUsd: totalUsd,
    abonadoUsd: sumaAbonos,
    desgloseIslr: desgIslr,
  });

  if (cuentaEspejo.estado === 'pagada' || (objetivoTransferirUsd > 0 && sumaAbonos >= objetivoTransferirUsd - 0.005)) {
    return {
      situacion: 'pagada',
      totalUsd,
      abonadoUsd: sumaAbonos > 0 ? Math.min(objetivoTransferirUsd, sumaAbonos) : objetivoTransferirUsd,
      saldoUsd: 0,
      tieneCuentaEspejo: true,
    };
  }

  const saldoUsd = Math.max(0, saldoNetoUsd);
  return {
    situacion: sumaAbonos > 0.005 ? 'abonada' : 'pendiente',
    totalUsd,
    abonadoUsd: sumaAbonos,
    saldoUsd,
    tieneCuentaEspejo: true,
  };
}

/**
 * Convierte `PurchaseLine[]` al formato `RequirementLine[]` esperado por `calcularDiffItemsCompra`
 * para reutilizar exactamente el mismo motor de auditoría de modificación de ítems de Por Pagar.
 */
export function purchaseLinesARequirementLines(items?: readonly PurchaseLine[] | null): RequirementLine[] {
  return (items || [])
    .filter((l) => l && String(l.description || '').trim() && (Number(l.qty) || 0) > 0)
    .map((l) => ({
      product_id: l.item_id ?? null,
      name: String(l.description || '').trim().toUpperCase(),
      qty: Number(l.qty) || 0,
      unit: String(l.unit || 'UND').trim().toUpperCase(),
      price_usd: Number(l.price) || 0,
      est_price: Number(l.price) || 0,
      currency: l.currency || 'USD',
      exento: Boolean(l.exento),
      supplier_id: l.supplier_id ?? null,
      supplier_name: l.supplier_name ?? null,
      ...(l.price_bs != null ? { price_bs: l.price_bs } : {}),
      ...(l.total_bs != null ? { total_bs: l.total_bs } : {}),
      modo_precio: l.modo_precio ?? 'unidad',
    }));
}

// ── 💳 DESGLOSE POR PROVEEDOR («CUÁNTO PAGARLE A CADA UNO») EN COMPRAS DE CONTADO ──

export function claveProveedorContado(nombre: unknown): string {
  return String(nombre ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, '');
}

export function inyectarOrigenReqContadoEnNota(
  notaActual: string | null | undefined,
  reqId: string | null | undefined,
): string | null {
  const base = String(notaActual ?? '').replace(/\[ORIGEN_REQ_ID:[^\]]*\]/gi, '').trim();
  const cleanId = cleanMetaField(reqId);
  if (!cleanId) return base || null;
  const tag = `[ORIGEN_REQ_ID:${cleanId}]`;
  return base ? `${base}\n${tag}` : tag;
}

export function extraerOrigenReqContado(nota?: string | null): string | null {
  if (!nota) return null;
  const m = String(nota).match(/\[ORIGEN_REQ_ID:\s*([^\]]+)\]/i);
  return m && m[1] ? m[1].trim() || null : null;
}

export function inyectarMetodosProveedorContadoEnNota(
  notaActual: string | null | undefined,
  metodosPorClave: Record<string, string> | null | undefined,
): string | null {
  const base = String(notaActual ?? '').replace(/\[CONTADO_METODOS_PROV:[^\]]*\]/gi, '').trim();
  if (!metodosPorClave) return base || null;
  const limpio: Record<string, string> = {};
  for (const [k, v] of Object.entries(metodosPorClave)) {
    const kk = claveProveedorContado(k);
    const vv = String(v ?? '').trim();
    if (kk && vv) limpio[kk] = vv;
  }
  if (Object.keys(limpio).length === 0) return base || null;
  try {
    const tag = `[CONTADO_METODOS_PROV:${encodeURIComponent(JSON.stringify(limpio))}]`;
    return base ? `${base}\n${tag}` : tag;
  } catch {
    return base || null;
  }
}

export function extraerMetodosProveedorContado(nota?: string | null): Record<string, string> {
  if (!nota) return {};
  const m = String(nota).match(/\[CONTADO_METODOS_PROV:\s*([^\]]+)\]/i);
  if (!m || !m[1]) return {};
  try {
    const parsed = JSON.parse(decodeURIComponent(m[1].trim()));
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const kk = claveProveedorContado(k);
      const vv = String(v ?? '').trim();
      if (kk && vv) out[kk] = vv;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Extrae los códigos `REQ-####` mencionados en las notas de compras de contado
 * (ej. `CONVERTIDO DESDE REQ-0530`) para consultar únicamente esos requerimientos de origen.
 */
export function extraerCodigosReqEnComprasDirectas(
  compras?: readonly Pick<DirectPurchase, 'note'>[] | null,
): string[] {
  const set = new Set<string>();
  for (const c of compras || []) {
    if (!c?.note) continue;
    const matches = String(c.note).match(/\bREQ-\d+\b/gi);
    if (matches) {
      for (const code of matches) set.add(code.toUpperCase());
    }
  }
  return Array.from(set);
}

/**
 * Localiza el requerimiento de origen (`REQ-####`) cuando una compra de contado fue
 * convertida desde `📋 Requerimiento` (compatible con compras históricas y nuevas).
 */
export function encontrarRequerimientoOrigenDeContado<
  T extends {
    id?: string;
    code?: string | null;
    observaciones?: string | null;
    supplier_id?: string | null;
    items?: readonly any[] | null;
    iva_alicuota?: number | null;
    note?: string | null;
  },
>(
  compra?: Pick<DirectPurchase, 'id' | 'note'> | null,
  requirements?: readonly T[] | null,
): T | null {
  if (!compra || !requirements || requirements.length === 0) return null;
  const reqIdTag = extraerOrigenReqContado(compra.note);
  if (reqIdTag) {
    const porId = requirements.find((r) => r?.id === reqIdTag);
    if (porId) return porId;
  }
  if (compra.id) {
    const marca = `[CONVERTIDO_A_CONTADO_ID:${compra.id}]`;
    const porMarca = requirements.find((r) => String(r?.observaciones || '').includes(marca));
    if (porMarca) return porMarca;
  }
  const mCode = String(compra.note || '').match(/\bCONVERTIDO\s+DESDE\s+(REQ-\d+)\b/i) ||
    String(compra.note || '').match(/\b(REQ-\d+)\b/i);
  if (mCode && mCode[1]) {
    const target = mCode[1].toUpperCase();
    const porCode = requirements.find((r) => String(r?.code || '').toUpperCase() === target);
    if (porCode) return porCode;
  }
  return null;
}

function normNombreProductoContado(s: unknown): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

/**
 * Si una compra de contado fue convertida antes de que se copiara `supplier_id`/`supplier_name`
 * en cada renglón (ej. `CD-0176` o `CD-0187`), recupera automáticamente el proveedor y método
 * de pago de cada renglón desde `reqOrigen.items` sin alterar cantidades ni precios.
 */
export function enriquecerRenglonesContadoConReqOrigen(
  items: readonly PurchaseLine[] | null | undefined,
  reqOrigen?: {
    supplier_id?: string | null;
    items?: readonly any[] | null;
  } | null,
  compraSupplierId?: string | null,
): PurchaseLine[] {
  const lista = Array.isArray(items) ? items : [];
  if (lista.length === 0) return [];
  const reqItems = Array.isArray(reqOrigen?.items) ? reqOrigen!.items! : [];
  if (reqItems.length === 0) return lista.map((l) => ({ ...l }));

  const usados = new Set<number>();
  return lista.map((l, idx) => {
    const tieneProvPropio = Boolean(
      (l.supplier_name && String(l.supplier_name).trim()) ||
        (l.supplier_id && (!compraSupplierId || l.supplier_id !== compraSupplierId)),
    );
    const nomL = normNombreProductoContado(l.description);

    let matchIdx = -1;
    // 1. Mismo índice y mismo nombre normalizado
    if (
      idx < reqItems.length &&
      !usados.has(idx) &&
      normNombreProductoContado(reqItems[idx]?.name || reqItems[idx]?.description) === nomL
    ) {
      matchIdx = idx;
    }
    // 2. Cualquier renglón aún no usado con el mismo nombre normalizado
    if (matchIdx < 0 && nomL) {
      for (let j = 0; j < reqItems.length; j++) {
        if (usados.has(j)) continue;
        const nomR = normNombreProductoContado(reqItems[j]?.name || reqItems[j]?.description);
        if (nomR && nomR === nomL) {
          matchIdx = j;
          break;
        }
      }
    }
    // 3. Si tienen exactamente la misma cantidad de renglones y el índice no se ha usado
    if (matchIdx < 0 && lista.length === reqItems.length && !usados.has(idx)) {
      matchIdx = idx;
    }

    if (matchIdx < 0) return { ...l };
    usados.add(matchIdx);
    const rIt = reqItems[matchIdx];
    return {
      ...l,
      supplier_id: tieneProvPropio
        ? (l.supplier_id ?? null)
        : (rIt?.supplier_id ?? l.supplier_id ?? reqOrigen?.supplier_id ?? null),
      supplier_name:
        l.supplier_name && String(l.supplier_name).trim()
          ? String(l.supplier_name).trim()
          : rIt?.supplier_name
            ? String(rIt.supplier_name).trim()
            : null,
      metodo_pago:
        l.metodo_pago && String(l.metodo_pago).trim()
          ? String(l.metodo_pago).trim()
          : rIt?.metodo_pago
            ? String(rIt.metodo_pago).trim()
            : null,
    };
  });
}

export interface BancoProveedorContado {
  titular?: string | null;
  rifTitular?: string | null;
  banco?: string | null;
  numeroCuenta?: string | null;
  tipoCuenta?: string | null;
  pagoMovilBanco?: string | null;
  pagoMovilTelefono?: string | null;
  pagoMovilCedulaRif?: string | null;
  binanceId?: string | null;
  instruccionesPago?: string | null;
}

export interface DatosProveedorPagoContado {
  proveedorId: string | null;
  proveedorNombre: string;
  proveedorRif: string | null;
  proveedorTelefono: string | null;
  banco: string | null;
  numeroCuenta: string | null;
  tipoCuenta: string | null;
  titular: string | null;
  rifTitular: string | null;
  pagoMovilBanco: string | null;
  pagoMovilTelefono: string | null;
  pagoMovilCedulaRif: string | null;
  binanceId: string | null;
  instruccionesPago: string | null;
  capturaPago: CapturaPagoInfo | null;
  tieneCoordenadas: boolean;
}

export interface ItemDesgloseProveedorContado {
  name: string;
  qty: number;
  unit: string;
  uUsd: number;
  lineUsd: number;
  exento: boolean;
}

export interface GrupoDesgloseProveedorContado {
  clave: string;
  proveedorId: string | null;
  proveedor: string;
  renglones: number;
  subtotalUsd: number;
  exentoUsd: number;
  baseGravableUsd: number;
  ivaUsd: number;
  totalFacturaUsd: number;
  islrPct: number;
  retencionIslrUsd: number;
  /** Monto efectivo A PAGAR al proveedor en USD (después de ISLR si aplica). */
  totalUsd: number;
  /** Monto efectivo A PAGAR al proveedor en Bs según tasa activa (hoy o día de la compra). */
  totalBs: number;
  totalBsEseDia: number;
  totalBsHoy: number;
  /** Método de pago individual seleccionado o detectado para este proveedor. */
  metodoPago: string;
  /** Resumen en 1 línea de coordenadas de pago (para tabla PDF y tarjeta). */
  pago: string;
  /** Coordenadas bancarias estructuradas para `cuentaMensaje.ts` (WhatsApp y PDF). */
  banco: BancoProveedorContado | null;
  /** Ficha completa del proveedor (con RIF, teléfono y captura QR) para el bloque de datos de pago. */
  datosResumen: DatosProveedorPagoContado;
  items: ItemDesgloseProveedorContado[];
}

export interface ResultadoDesgloseProveedoresContado {
  grupos: GrupoDesgloseProveedorContado[];
  itemsEnriquecidos: PurchaseLine[];
  proveedoresPagoMapa: Record<string, string>;
  esMonedaVes: boolean;
  tasaDiaCompra: number | null;
  tasaEfectiva: number | null;
  alicuotaIva: number;
  totalFacturaUsd: number;
  totalRetencionIslrUsd: number;
  totalAPagarUsd: number;
  totalAPagarBs: number;
  totalAPagarBsEseDia: number;
  totalAPagarBsHoy: number;
  islrDesglose: DesgloseIslr | null;
}

const MAP_METODO_CORTO_CONTADO: Record<string, string> = {
  efectivo_usd: '💵 Efectivo / Divisas $',
  pago_movil: '📲 Pago Móvil',
  zelle: '💸 Zelle',
  transferencia_usd: '🏦 Transferencia $',
  transferencia: '🏦 Transferencia Bancaria',
  debito: '💳 Punto / Débito',
  binance: '🪙 Binance / USDT',
  credito: '⏳ Crédito',
};

function normalizarEtiquetaMetodoContado(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (MAP_METODO_CORTO_CONTADO[low]) return MAP_METODO_CORTO_CONTADO[low];
  return s;
}

function construirFichaPagoSupplierContado(
  sup: Supplier | null | undefined,
  fallbackNombre: string,
  metodoOverride?: string | null,
): {
  datosResumen: DatosProveedorPagoContado;
  banco: BancoProveedorContado | null;
  pago: string;
  metodoDetectado: string;
} {
  const captura = extraerCapturaPago(sup);
  const notasLimpias = limpiarNotasUsuario(sup?.payment_notes);
  const metNorm = normalizarEtiquetaMetodoContado(metodoOverride);
  const datosResumen: DatosProveedorPagoContado = {
    proveedorId: sup?.id ?? null,
    proveedorNombre: (sup?.name || fallbackNombre || 'PROVEEDOR').trim(),
    proveedorRif: sup?.rif?.trim() || null,
    proveedorTelefono: sup?.phone?.trim() || null,
    banco: sup?.bank_name?.trim() || null,
    numeroCuenta: sup?.account_number?.trim() || null,
    tipoCuenta: sup?.account_type?.trim() || null,
    titular: sup?.account_holder?.trim() || null,
    rifTitular: sup?.account_id_doc?.trim() || sup?.rif?.trim() || null,
    pagoMovilBanco: sup?.pago_movil_bank?.trim() || null,
    pagoMovilTelefono: sup?.pago_movil_phone?.trim() || null,
    pagoMovilCedulaRif: sup?.pago_movil_id?.trim() || sup?.rif?.trim() || null,
    binanceId: sup?.binance_id?.trim() || null,
    instruccionesPago: notasLimpias || null,
    capturaPago: captura,
    tieneCoordenadas: false,
  };
  datosResumen.tieneCoordenadas = Boolean(
    datosResumen.banco ||
      datosResumen.numeroCuenta ||
      datosResumen.pagoMovilTelefono ||
      datosResumen.pagoMovilBanco ||
      datosResumen.binanceId ||
      datosResumen.instruccionesPago ||
      datosResumen.capturaPago?.url,
  );

  const metodoDetectado =
    metNorm ||
    (datosResumen.banco || datosResumen.numeroCuenta
      ? '🏦 Transferencia Bancaria'
      : datosResumen.pagoMovilTelefono || datosResumen.pagoMovilBanco
        ? '📲 Pago Móvil'
        : datosResumen.binanceId
          ? '🪙 Binance / USDT'
          : '');

  const instrBanco = [
    metNorm ? `Método elegido: ${metNorm}` : '',
    notasLimpias,
  ]
    .filter(Boolean)
    .join(' · ') || null;

  const bancoCandidate: BancoProveedorContado = {
    titular: datosResumen.titular || (sup?.name?.trim() || null),
    rifTitular: datosResumen.rifTitular,
    banco: datosResumen.banco,
    numeroCuenta: datosResumen.numeroCuenta,
    tipoCuenta: datosResumen.tipoCuenta,
    pagoMovilBanco: datosResumen.pagoMovilBanco || datosResumen.banco,
    pagoMovilTelefono: datosResumen.pagoMovilTelefono,
    pagoMovilCedulaRif: datosResumen.pagoMovilCedulaRif || datosResumen.rifTitular,
    binanceId: datosResumen.binanceId,
    instruccionesPago: instrBanco,
  };
  const tieneBancoMsg = Boolean(
    bancoCandidate.banco ||
      bancoCandidate.numeroCuenta ||
      bancoCandidate.pagoMovilTelefono ||
      bancoCandidate.binanceId ||
      bancoCandidate.instruccionesPago,
  );

  const partesLinea = [
    datosResumen.banco || datosResumen.numeroCuenta
      ? `🏦 ${datosResumen.banco ?? ''} Cta: ${datosResumen.numeroCuenta ?? ''}${datosResumen.titular ? ` (${datosResumen.titular}${datosResumen.rifTitular ? ` ${datosResumen.rifTitular}` : ''})` : ''}`
          .replace(/\s+/g, ' ')
          .trim()
      : '',
    datosResumen.pagoMovilTelefono
      ? `📱 PM: ${datosResumen.pagoMovilBanco ?? ''} ${datosResumen.pagoMovilTelefono}${datosResumen.pagoMovilCedulaRif ? ` (${datosResumen.pagoMovilCedulaRif})` : ''}`
          .replace(/\s+/g, ' ')
          .trim()
      : '',
    datosResumen.binanceId ? `🟡 Binance: ${datosResumen.binanceId}` : '',
    notasLimpias ? `📝 ${notasLimpias}` : '',
  ].filter(Boolean);
  if (metNorm && !partesLinea.join(' ').toLowerCase().includes(metNorm.toLowerCase())) {
    partesLinea.unshift(`💳 ${metNorm}`);
  }

  return {
    datosResumen,
    banco: tieneBancoMsg ? bancoCandidate : null,
    pago: partesLinea.join(' · '),
    metodoDetectado,
  };
}

/**
 * Calcula el desglose completo por proveedor («cuánto pagarle a cada uno») para una
 * Compra de Contado / Urgente (1 o múltiples proveedores, USD o Bs, con IVA, Exento e ISLR).
 */
export function desgloseProveedoresDeCompraContado(params: {
  compra: Pick<DirectPurchase, 'id' | 'code' | 'supplier_id' | 'items' | 'total' | 'alicuota_iva' | 'note'>;
  reqOrigen?: {
    id?: string;
    code?: string | null;
    supplier_id?: string | null;
    iva_alicuota?: number | null;
    items?: readonly any[] | null;
    observaciones?: string | null;
    note?: string | null;
  } | null;
  cuentaEspejo?: {
    nota?: string | null;
    monto?: number | null;
    alicuota_iva?: number | null;
    supplier_id?: string | null;
  } | null;
  suppliers: readonly Supplier[];
  tasaBcvHoy: number | null;
  /** true = usa la tasa/Bs guardados del día de la compra; false = actualiza Bs a `tasaBcvHoy`. */
  usarTasaDiaCompra?: boolean;
  /** true = compra ya pagada/cerrada/anulada (conserva su tasa original si no se indica `usarTasaDiaCompra`). */
  esHistorica?: boolean;
}): ResultadoDesgloseProveedoresContado {
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
  const { compra, reqOrigen, cuentaEspejo, suppliers } = params;
  const tasaHoy = Number(params.tasaBcvHoy) > 0 ? Number(params.tasaBcvHoy) : 0;

  const meta =
    extraerContadoMeta(compra.note) ||
    (cuentaEspejo?.nota ? extraerContadoMeta(cuentaEspejo.nota) : null);
  const infoAnul =
    extraerAnulacionContado(compra.note) ||
    (cuentaEspejo?.nota ? extraerAnulacionContado(cuentaEspejo.nota) : null);
  const rawLines =
    Array.isArray(compra.items) && compra.items.length > 0
      ? compra.items
      : infoAnul?.itemsOriginales || [];

  const itemsEnriquecidos = enriquecerRenglonesContadoConReqOrigen(
    rawLines,
    reqOrigen,
    compra.supplier_id,
  );

  const esMonedaVes = esCompraContadoEnVes(meta, itemsEnriquecidos);
  const tasaLineas =
    itemsEnriquecidos.find((l) => (Number(l.exchange_rate) || 0) > 0)?.exchange_rate ?? null;
  const tasaDia =
    Number(meta?.tasaBcv) > 0
      ? Number(meta?.tasaBcv)
      : Number(tasaLineas) > 0
        ? Number(tasaLineas)
        : null;
  const usarDia = params.usarTasaDiaCompra ?? (params.esHistorica != null ? Boolean(params.esHistorica) : esMonedaVes);
  const tasaEfectiva = usarDia && tasaDia && tasaDia > 0 ? tasaDia : (tasaHoy > 0 ? tasaHoy : tasaDia);

  const alicuotaIva = Math.min(
    100,
    Math.max(
      0,
      Number(
        compra.alicuota_iva ??
          cuentaEspejo?.alicuota_iva ??
          reqOrigen?.iva_alicuota ??
          0,
      ) || 0,
    ),
  );

  const metodosOverride = {
    ...(cuentaEspejo?.nota ? extraerMetodosProveedorContado(cuentaEspejo.nota) : {}),
    ...extraerMetodosProveedorContado(compra.note),
  };

  const supPorId = new Map<string, Supplier>();
  const supPorClave = new Map<string, Supplier>();
  for (const s of suppliers || []) {
    if (s?.id) supPorId.set(s.id, s);
    const ck = claveProveedorContado(s?.name);
    if (ck && !supPorClave.has(ck)) supPorClave.set(ck, s);
  }

  const fallbackSupId =
    compra.supplier_id || cuentaEspejo?.supplier_id || reqOrigen?.supplier_id || null;
  const fallbackSup = fallbackSupId ? supPorId.get(fallbackSupId) : undefined;
  const fallbackNombre = fallbackSup?.name?.trim() || 'PROVEEDOR';

  type AcumGrupo = {
    clave: string;
    supplier: Supplier | undefined;
    nombre: string;
    renglones: number;
    subUsd: number;
    baseUsd: number;
    subBsEscrito: number;
    baseBsEscrito: number;
    metodoItem: string;
    items: ItemDesgloseProveedorContado[];
  };

  const mapaGrupos = new Map<string, AcumGrupo>();

  const lineasEfectivas: PurchaseLine[] =
    itemsEnriquecidos.length > 0
      ? itemsEnriquecidos
      : [
          {
            description: `COMPRA ${compra.code || 'CONTADO'}`,
            qty: 1,
            unit: 'UND',
            price:
              alicuotaIva > 0
                ? Math.round(((Number(compra.total) || Number(cuentaEspejo?.monto) || 0) / (1 + alicuotaIva / 100)) * 1000000) / 1000000
                : Number(compra.total) || Number(cuentaEspejo?.monto) || 0,
            supplier_id: fallbackSupId,
            supplier_name: fallbackNombre,
          },
        ];

  const itemsConNombreResuelto: PurchaseLine[] = [];

  for (const l of lineasEfectivas) {
    const qty = Number(l.qty) || 0;
    if (!(qty > 0) && lineasEfectivas.length > 1) continue;

    let sup: Supplier | undefined;
    if (l.supplier_id && supPorId.has(l.supplier_id)) {
      sup = supPorId.get(l.supplier_id);
    } else if (l.supplier_name) {
      sup = supPorClave.get(claveProveedorContado(l.supplier_name));
    } else {
      sup = fallbackSup;
    }

    const nombre = (sup?.name || l.supplier_name || fallbackNombre || 'PROVEEDOR').trim();
    const clave = claveProveedorContado(nombre) || 'proveedor';

    itemsConNombreResuelto.push({
      ...l,
      supplier_id: sup?.id ?? l.supplier_id ?? fallbackSupId,
      supplier_name: nombre,
    });

    const uUsdRaw = Number(l.price) || 0;
    const lineUsdRaw = qty * uUsdRaw;
    const lineBsEscrito =
      l.modo_precio === 'total' && (Number(l.total_bs) || 0) > 0
        ? Number(l.total_bs) || 0
        : (Number(l.price_bs) || 0) > 0
          ? (Number(l.price_bs) || 0) * qty
          : (tasaDia || tasaHoy) > 0
            ? lineUsdRaw * Number(tasaDia || tasaHoy)
            : 0;

    const g = mapaGrupos.get(clave) ?? {
      clave,
      supplier: sup,
      nombre,
      renglones: 0,
      subUsd: 0,
      baseUsd: 0,
      subBsEscrito: 0,
      baseBsEscrito: 0,
      metodoItem: '',
      items: [],
    };
    if (!g.supplier && sup) g.supplier = sup;
    if (!g.metodoItem && l.metodo_pago) g.metodoItem = String(l.metodo_pago).trim();
    g.renglones += 1;
    g.subUsd += lineUsdRaw;
    g.subBsEscrito += lineBsEscrito;
    if (!l.exento) {
      g.baseUsd += lineUsdRaw;
      g.baseBsEscrito += lineBsEscrito;
    }
    g.items.push({
      name: String(l.description || 'PRODUCTO').trim(),
      qty: qty || 1,
      unit: String(l.unit || 'UND').trim(),
      uUsd: r2(uUsdRaw),
      lineUsd: r2(lineUsdRaw),
      exento: Boolean(l.exento),
    });
    mapaGrupos.set(clave, g);
  }

  const entradas = Array.from(mapaGrupos.values());
  const sumaSubUsd = r2(entradas.reduce((s, g) => s + g.subUsd, 0));
  const sumaBaseUsd = entradas.reduce((s, g) => s + g.baseUsd, 0);

  // Total factura objetivo: si la compra activa tiene `compra.total` > 0 y coincide (o viene de cabecera),
  // respetamos el centavo exacto del total de la compra para que Σ proveedores === total compra.
  const totalCompraGuardado = infoAnul?.montoOriginalUsd
    ? r2(infoAnul.montoOriginalUsd)
    : r2(Number(compra.total) || Number(cuentaEspejo?.monto) || 0);
  const ivaCalculado = r2((sumaBaseUsd * alicuotaIva) / 100);
  const totalCalculado = r2(sumaSubUsd + ivaCalculado);
  const totalFacturaUsd =
    totalCompraGuardado > 0 && Math.abs(totalCompraGuardado - totalCalculado) <= 0.05
      ? totalCompraGuardado
      : totalCalculado > 0
        ? totalCalculado
        : totalCompraGuardado;
  const ivaTotalUsd = Math.max(0, r2(totalFacturaUsd - sumaSubUsd));

  // Retención ISLR respetando desactivación explícita (`[ISLR:OFF]` en compra/cuenta corta el fallback al REQ)
  const islrMeta = resolverIslrEfectivoEnCadena([
    compra.note,
    cuentaEspejo?.nota,
    reqOrigen?.observaciones,
    reqOrigen?.note,
  ]);

  const totalBsFijoCompra =
    esMonedaVes && Number(meta?.totalBs) > 0 ? r2(Number(meta!.totalBs)) : null;

  const islrDesglose =
    islrMeta && islrMeta.activo && islrMeta.pct > 0
      ? calcularRetencionIslr({
          totalFacturaUsd,
          baseImponibleUsd: sumaSubUsd > 0 ? sumaSubUsd : islrMeta.baseImponibleUsd,
          alicuotaIva,
          pct: islrMeta.pct,
          codigo: islrMeta.codigo,
          activo: true,
          tasaBs: tasaEfectiva,
          totalFacturaBs: usarDia ? totalBsFijoCompra : null,
        })
      : null;

  const totalRetencionIslrUsd = islrDesglose?.activo ? islrDesglose.retencionUsd : 0;
  const islrPct = islrDesglose?.activo ? islrDesglose.pct : 0;

  let ivaAcum = 0;
  let retAcum = 0;
  const idxUltimoGravado = (() => {
    for (let i = entradas.length - 1; i >= 0; i--) {
      if (entradas[i].baseUsd > 0) return i;
    }
    return entradas.length - 1;
  })();

  const proveedoresPagoMapa: Record<string, string> = {};

  const gruposPrelim = entradas.map((g, i) => {
    const subUsd = r2(g.subUsd);
    const baseGravableUsd = r2(g.baseUsd);
    const exentoUsd = Math.max(0, r2(subUsd - baseGravableUsd));
    const ivaUsd =
      ivaTotalUsd <= 0 || baseGravableUsd <= 0
        ? 0
        : i === idxUltimoGravado
          ? Math.max(0, r2(ivaTotalUsd - ivaAcum))
          : r2((g.baseUsd * alicuotaIva) / 100);
    ivaAcum = r2(ivaAcum + ivaUsd);

    const facUsd = r2(subUsd + ivaUsd);
    const retUsd =
      totalRetencionIslrUsd <= 0 || subUsd <= 0
        ? 0
        : i === entradas.length - 1
          ? Math.max(0, r2(totalRetencionIslrUsd - retAcum))
          : r2((subUsd * islrPct) / 100);
    retAcum = r2(retAcum + retUsd);

    const netoUsd = Math.max(0, r2(facUsd - retUsd));
    const facBsDiaRaw = r2(g.subBsEscrito + (g.baseBsEscrito * alicuotaIva) / 100);
    const propNeto = facUsd > 0 ? netoUsd / facUsd : 1;
    const bsDiaPrelim =
      facBsDiaRaw > 0
        ? r2(facBsDiaRaw * propNeto)
        : tasaDia && tasaDia > 0
          ? r2(netoUsd * tasaDia)
          : 0;
    const bsHoy = tasaHoy > 0 ? r2(netoUsd * tasaHoy) : bsDiaPrelim;

    const metOverride = metodosOverride[g.clave] || g.metodoItem || null;
    const ficha = construirFichaPagoSupplierContado(g.supplier, g.nombre, metOverride);
    if (ficha.pago) {
      proveedoresPagoMapa[g.clave] = ficha.pago;
    }

    return {
      clave: g.clave,
      proveedorId: ficha.datosResumen.proveedorId,
      proveedor: ficha.datosResumen.proveedorNombre,
      renglones: g.renglones,
      subtotalUsd: subUsd,
      exentoUsd,
      baseGravableUsd,
      ivaUsd,
      totalFacturaUsd: facUsd,
      islrPct,
      retencionIslrUsd: retUsd,
      totalUsd: netoUsd,
      bsDiaPrelim,
      totalBsHoy: bsHoy,
      metodoPago: ficha.metodoDetectado,
      pago: ficha.pago,
      banco: ficha.banco,
      datosResumen: ficha.datosResumen,
      items: g.items,
    };
  });

  // Ajustar `totalBsEseDia` si la compra fue en VES con `totalBs` fijo para cuadrar al céntimo
  const objetivoBsDia =
    totalBsFijoCompra != null && totalBsFijoCompra > 0
      ? islrDesglose?.activo && totalFacturaUsd > 0
        ? r2(totalBsFijoCompra * ((totalFacturaUsd - totalRetencionIslrUsd) / totalFacturaUsd))
        : totalBsFijoCompra
      : null;

  let acumBsDia = 0;
  const sumaPrelimBsDia = gruposPrelim.reduce((s, g) => s + g.bsDiaPrelim, 0);

  const grupos: GrupoDesgloseProveedorContado[] = gruposPrelim.map((g, i) => {
    let totalBsEseDia = g.bsDiaPrelim;
    if (objetivoBsDia != null && objetivoBsDia > 0) {
      if (i === gruposPrelim.length - 1) {
        totalBsEseDia = Math.max(0, r2(objetivoBsDia - acumBsDia));
      } else if (sumaPrelimBsDia > 0) {
        totalBsEseDia = r2((g.bsDiaPrelim / sumaPrelimBsDia) * objetivoBsDia);
      } else if (totalFacturaUsd - totalRetencionIslrUsd > 0) {
        totalBsEseDia = r2((g.totalUsd / (totalFacturaUsd - totalRetencionIslrUsd)) * objetivoBsDia);
      }
      acumBsDia = r2(acumBsDia + totalBsEseDia);
    }
    const totalBs = usarDia
      ? (totalBsEseDia > 0 ? totalBsEseDia : g.totalBsHoy)
      : (tasaHoy > 0 ? g.totalBsHoy : totalBsEseDia);

    const { bsDiaPrelim: _omit, ...rest } = g;
    return {
      ...rest,
      totalBs,
      totalBsEseDia,
    };
  });

  const totalAPagarUsd = r2(grupos.reduce((s, g) => s + g.totalUsd, 0));
  const totalAPagarBs = r2(grupos.reduce((s, g) => s + g.totalBs, 0));
  const totalAPagarBsEseDia = r2(grupos.reduce((s, g) => s + g.totalBsEseDia, 0));
  const totalAPagarBsHoy = r2(grupos.reduce((s, g) => s + g.totalBsHoy, 0));

  return {
    grupos,
    itemsEnriquecidos: itemsConNombreResuelto,
    proveedoresPagoMapa,
    esMonedaVes,
    tasaDiaCompra: tasaDia,
    tasaEfectiva: tasaEfectiva ?? null,
    alicuotaIva,
    totalFacturaUsd,
    totalRetencionIslrUsd,
    totalAPagarUsd,
    totalAPagarBs,
    totalAPagarBsEseDia,
    totalAPagarBsHoy,
    islrDesglose,
  };
}

function fmtMontoEsContado(n: number): string {
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function detectarModalidadPagoContado(condicionesPago?: string | null) {
  const c = String(condicionesPago ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  if (!c) {
    return { explicito: false, transferencia: true, pagoMovil: true, binance: true, soloDivisas: false };
  }
  const binance = /\b(BINANCE|USDT|TRX|TRC-?20|TRON)\b/.test(c);
  const pagoMovil = /\bPAGO\s*MOVIL\b/.test(c);
  const transferencia = /\bTRANSFERENCIA\b/.test(c);
  const zelle = /\bZELLE\b/.test(c);
  const efectivo = /\b(EFECTIVO|DIVISA|DIVISAS|CASH)\b/.test(c);
  const punto = /\b(PUNTO|DEBITO|BIOPAGO)\b/.test(c);
  const explicito = binance || pagoMovil || transferencia || zelle || efectivo || punto;
  if (!explicito) {
    return { explicito: false, transferencia: true, pagoMovil: true, binance: true, soloDivisas: false };
  }
  const mencionaBs = pagoMovil || transferencia || punto || /\b(TASA\s*BCV|TASA\s*EURO|BOLIVAR|BOLIVARES|BS)\b/.test(c);
  const soloDivisas = (binance || zelle || efectivo) && !mencionaBs;
  return { explicito, transferencia, pagoMovil, binance, soloDivisas };
}

function instrContadoEsSoloBancoBs(instr: string): boolean {
  const normI = instr
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  if (/\b(BINANCE|USDT|TRX|TRC-?20|TRON|WALLET|ZELLE|EFECTIVO|DIVISA|CASH)\b/.test(normI)) return false;
  return /\b(BANESCO|MERCANTIL|PROVINCIAL|BDV|BNC|BANCAMIGA|TESORO|VENEZUELA|EXTERIOR|BANCARIBE|CARONI|PAGO\s*MOVIL|CUENTA\s*(CORRIENTE|AHORRO)|01\d{2})\b/.test(normI);
}

function lineasBancoCopiablesContado(
  d: DatosProveedorPagoContado,
  condicionesPago?: string | null,
  plan?: { partes: PartePlan[] } | null,
): string[] {
  const tienePlan = !!(plan && plan.partes.length > 0);
  const mod = detectarModalidadPagoContado(condicionesPago);
  const usa = tienePlan
    ? bloquesBancoDelPlan(plan!.partes)
    : { transferencia: mod.transferencia, pagoMovil: mod.pagoMovil, binance: mod.binance };
  const out: string[] = [];
  if (usa.transferencia && (d.banco || d.numeroCuenta)) {
    const partes = [
      d.titular || d.proveedorNombre ? `Titular: ${d.titular || d.proveedorNombre}` : '',
      d.rifTitular || d.proveedorRif ? `CI/RIF: ${d.rifTitular || d.proveedorRif}` : '',
      d.banco ? `Banco: ${d.banco}` : '',
      d.numeroCuenta ? `Cuenta${d.tipoCuenta ? ` (${d.tipoCuenta})` : ''}: ${d.numeroCuenta}` : '',
    ].filter(Boolean);
    out.push(`💳 Transferencia: ${partes.join(' · ')}`);
  }
  if (usa.pagoMovil && (d.pagoMovilTelefono || d.pagoMovilBanco)) {
    const partes = [
      d.pagoMovilBanco ? `Banco: ${d.pagoMovilBanco}` : '',
      d.pagoMovilTelefono ? `Teléfono: ${d.pagoMovilTelefono}` : '',
      d.pagoMovilCedulaRif || d.proveedorRif ? `CI/RIF: ${d.pagoMovilCedulaRif || d.proveedorRif}` : '',
    ].filter(Boolean);
    out.push(`📲 Pago móvil: ${partes.join(' · ')}`);
  } else if (!tienePlan && mod.explicito && mod.pagoMovil && !mod.transferencia && !mod.binance) {
    out.push('📲 Pago móvil: Sin Pago móvil registrado en la ficha del proveedor');
  }
  if (usa.binance && d.binanceId) {
    out.push(`🪙 Binance / USDT: ${d.binanceId}`);
  } else if ((tienePlan ? usa.binance && !usa.transferencia && !usa.pagoMovil : mod.explicito && mod.binance && !mod.transferencia && !mod.pagoMovil)) {
    out.push('🪙 Binance / USDT: Sin ID / wallet registrado en la ficha del proveedor');
  }
  if (d.instruccionesPago && ((tienePlan || !mod.soloDivisas) || !instrContadoEsSoloBancoBs(d.instruccionesPago))) {
    out.push(`📝 Datos de pago: ${d.instruccionesPago}`);
  }
  return out;
}

/**
 * Construye el texto estructurado para el botón «📋 Copiar datos de pago» en
 * `⚡ Compras de Contado / Urgentes`, incluyendo el desglose completo por proveedor
 * cuando participan 1 o varios proveedores.
 */
export function construirTextoCopiablePagoContado(params: {
  orden: string;
  empresaNombre?: string | null;
  condicionesPago?: string | null;
  notaLimpia?: string | null;
  desglose: ResultadoDesgloseProveedoresContado;
  saldoPendienteUsd?: number | null;
  plan?: { partes: PartePlan[]; alicuotaIva?: number | null; estados?: EstadoParte[] } | null;
}): string {
  const { orden, empresaNombre, condicionesPago, notaLimpia, desglose, plan } = params;
  const tienePlan = !!(plan && plan.partes.length > 0);
  const grupos = desglose.grupos;
  const varios = grupos.length > 1;
  const objetivoUsd = desglose.totalAPagarUsd;
  const saldo =
    params.saldoPendienteUsd != null &&
    params.saldoPendienteUsd > 0 &&
    params.saldoPendienteUsd < objetivoUsd - 0.005
      ? params.saldoPendienteUsd
      : objetivoUsd;
  const factor = objetivoUsd > 0 && saldo < objetivoUsd - 0.005 ? saldo / objetivoUsd : 1;

  const L: string[] = [];
  L.push(`🔹 *ORDEN:* ${orden || 'CONTADO'}`);
  if (varios) {
    L.push(`🏭 *PROVEEDORES (${grupos.length}):* ${grupos.map((g) => g.proveedor).join(' · ')}`);
  } else if (grupos[0]) {
    L.push(`🏭 *PROVEEDOR:* ${grupos[0].proveedor}`);
    if (grupos[0].datosResumen.proveedorRif) {
      L.push(`🪪 *RIF / C.I.:* ${grupos[0].datosResumen.proveedorRif}`);
    }
    if (grupos[0].datosResumen.proveedorTelefono) {
      L.push(`📞 *TELÉFONO:* ${grupos[0].datosResumen.proveedorTelefono}`);
    }
  }
  if (condicionesPago?.trim()) {
    L.push(`🤝 *CONDICIONES:* ${condicionesPago.trim()}`);
  }
  if (desglose.islrDesglose?.activo) {
    L.push(`💵 *TOTAL FACTURA:* $${fmtMontoEsContado(desglose.totalFacturaUsd)}`);
    L.push(
      `🧾 *MENOS RETENCIÓN ISLR (${desglose.islrDesglose.pct}%):* -$${fmtMontoEsContado(desglose.totalRetencionIslrUsd)}`,
    );
    L.push(`✅ *NETO A TRANSFERIR:* $${fmtMontoEsContado(saldo)}`);
  } else {
    L.push(`💵 *TOTAL A PAGAR:* $${fmtMontoEsContado(saldo)}`);
  }
  const modContado = detectarModalidadPagoContado(condicionesPago);
  if (tienePlan) {
    L.push('💳 *FORMA DE PAGO:*');
    plan!.partes.forEach((p, i) => {
      const est = plan!.estados?.find((e) => e.parte.id === p.id) ?? null;
      L.push(`${i + 1}) ${lineaParte(p, plan!.alicuotaIva, est)}`);
    });
  } else {
    const bsTotal = Math.round(desglose.totalAPagarBs * factor * 100) / 100;
    if (bsTotal > 0 && !modContado.soloDivisas) {
      const tasaTxt =
        desglose.tasaEfectiva && desglose.tasaEfectiva > 0
          ? ` (TASA ${fmtMontoEsContado(desglose.tasaEfectiva)})`
          : '';
      L.push(`💱 *EN BS:* Bs ${fmtMontoEsContado(bsTotal)}${tasaTxt}`);
    }
  }

  if (varios) {
    L.push('');
    L.push(`💳 *Desglose por proveedor (${grupos.length} proveedores — cuánto pagarle a cada uno):*`);
    grupos.forEach((g, idx) => {
      L.push('');
      const gUsd = Math.round(g.totalUsd * factor * 100) / 100;
      const gBs = Math.round(g.totalBs * factor * 100) / 100;
      const condProv = g.metodoPago || condicionesPago;
      const modProv = detectarModalidadPagoContado(condProv);
      const bsSub = gBs > 0 && !tienePlan && !modContado.soloDivisas && !modProv.soloDivisas ? ` · Bs ${fmtMontoEsContado(gBs)}` : '';
      L.push(`${idx + 1}) 🏭 *${g.proveedor}* — *A pagar: $${fmtMontoEsContado(gUsd)}*${bsSub}`);
      for (const it of g.items) {
        L.push(
          `   📦 ${it.name} (${fmtMontoEsContado(it.qty)} ${it.unit || 'UND'} × $${fmtMontoEsContado(it.uUsd)} = $${fmtMontoEsContado(it.lineUsd)})`,
        );
      }
      const lineasB = lineasBancoCopiablesContado(g.datosResumen, condProv, plan);
      if (lineasB.length > 0) {
        for (const lb of lineasB) L.push(`   ${lb}`);
      } else if (g.metodoPago) {
        L.push(`   💳 Método de pago: ${g.metodoPago}`);
      } else {
        L.push('   💳 Método de pago: Sin datos bancarios registrados en la ficha del proveedor');
      }
    });
  } else if (grupos[0]) {
    const unico = grupos[0];
    if (unico.items.length > 0) {
      L.push('');
      L.push(`📦 *Productos (${unico.items.length}):*`);
      for (const it of unico.items) {
        L.push(
          `• ${it.name} (${fmtMontoEsContado(it.qty)} ${it.unit || 'UND'} × $${fmtMontoEsContado(it.uUsd)} = $${fmtMontoEsContado(it.lineUsd)})`,
        );
      }
    }
    const lineasB = lineasBancoCopiablesContado(unico.datosResumen, condicionesPago, plan);
    if (lineasB.length > 0) {
      L.push('');
      for (const lb of lineasB) L.push(lb);
    } else if (unico.metodoPago && (!modContado.soloDivisas || !instrContadoEsSoloBancoBs(unico.metodoPago))) {
      L.push(`💳 *Método de pago:* ${unico.metodoPago}`);
    }
  }

  if (notaLimpia?.trim()) {
    L.push('');
    L.push(`📌 *NOTA:* ${notaLimpia.trim()}`);
  }
  if (empresaNombre?.trim()) {
    L.push('');
    L.push(`🏢 *${empresaNombre.trim()}*`);
  }
  return L.join('\n');
}

