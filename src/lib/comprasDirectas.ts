import type { DirectPurchase, PurchaseLine, RequirementLine } from '../types/database';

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
export function limpiarNotaFotoProducto(nota?: string | null): string {
  if (!nota) return '';
  return nota
    .replace(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi, '')
    .replace(/\[FOTO PRODUCTO:[^\]]+\]/gi, '')
    .replace(/\[CONDICIONES_PAGO:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_META:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_ANULADA:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_ITEMS_BACKUP:[\s\S]*?:FIN_ITEMS_BACKUP\]/gi, '')
    .replace(/\[RECIBO_PAGO:[^\]]+\]/gi, '')
    .replace(/\[FACTURA_CUENTA:[^\]]+\]/gi, '')
    .replace(/\[SIN_FACTURA_JUSTIFICADA:[^\]]+\]/gi, '')
    .replace(/\[APROBACION_CXP:[^\]]+\]/gi, '')
    .replace(/\[REVISION_CONTADO_CXP:[^\]]+\]/gi, '')
    .replace(/\[EMPRESA_ID:[^\]]+\]/gi, '')
    .replace(/\[IVA_CUENTA:[^\]]+\]/gi, '')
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
        item_id: it.item_id ?? null,
        exento: Boolean(it.exento),
        image_url: it.image ?? it.image_url ?? null,
        machinery_id: it.machinery_id ?? req.machinery_id ?? null,
        vehicle_id: it.vehicle_id ?? req.vehicle_id ?? null,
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

  return {
    company_id: req.company_id ?? null,
    supplier_id: req.supplier_id ?? null,
    category: 'repuestos',
    items,
    total: res.totalUsd,
    alicuota_iva: alic,
    factura_url: opts?.facturaUrl ?? null,
    factura_type: opts?.facturaKind ?? null,
    factura_name: opts?.facturaName ?? null,
    note: inyectarContadoMetaEnNota(baseNota, meta),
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
  compra: Pick<DirectPurchase, 'total' | 'note'>,
  cuentaEspejo?: { estado?: string | null; monto?: number | null } | null,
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

  const totalUsd = r2(Number(cuentaEspejo?.monto) > 0 ? Number(cuentaEspejo?.monto) : Number(compra.total) || 0);
  if (!cuentaEspejo) {
    return {
      situacion: 'pagada',
      totalUsd,
      abonadoUsd: totalUsd,
      saldoUsd: 0,
      tieneCuentaEspejo: false,
    };
  }

  const sumaAbonos = r2((abonos || []).reduce((s, a) => s + (Number(a?.monto) || 0), 0));
  if (cuentaEspejo.estado === 'pagada' || (totalUsd > 0 && sumaAbonos >= totalUsd - 0.005)) {
    return {
      situacion: 'pagada',
      totalUsd,
      abonadoUsd: sumaAbonos > 0 ? Math.min(totalUsd, sumaAbonos) : totalUsd,
      saldoUsd: 0,
      tieneCuentaEspejo: true,
    };
  }

  const saldoUsd = Math.max(0, r2(totalUsd - sumaAbonos));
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
    }));
}

