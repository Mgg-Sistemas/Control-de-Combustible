// Filtros completos para ⚡ Compras de Contado / Urgentes (14-dic-2026).
// Lógica pura (sin React ni Supabase) para probarla en scripts/test-compras-directas-filtros.mjs.
import type { Cuenta, DirectPurchase } from '../types/database';
import { extraerContadoMeta } from './comprasDirectas';
import { extraerSinFacturaJustificada } from './cuentasFactura';

export type MonedaFiltroCd =
  | 'todas'
  | 'BS'
  | 'USDT'
  | 'USD_EFECTIVO'
  | 'ZELLE'
  | 'MIXTO'
  | 'POR_DEFINIR';

export type ModoFechaCd = 'todas' | 'dia' | 'rango';

export type FiltroFacturaCd =
  | 'todas'
  | 'con_factura'
  | 'sin_factura'
  | 'sin_factura_justificada';

const r2 = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

const normTxt = (s?: string | null) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Extrae la fecha YYYY-MM-DD (hora Caracas UTC-4 si trae hora UTC). */
export function fechaIsoCompraDirecta(c: Pick<DirectPurchase, 'created_at'>): string {
  const raw = String(c.created_at ?? '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw.slice(0, 10);
  // Caracas es UTC-4 fijo todo el año
  const ve = new Date(dt.getTime() - 4 * 60 * 60 * 1000);
  const y = ve.getUTCFullYear();
  const m = String(ve.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ve.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Suma o resta días a una fecha ISO YYYY-MM-DD. */
export function desplazarDiasIso(iso: string, deltaDias: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDias));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Primer día del mes de una fecha ISO YYYY-MM-DD. */
export function inicioMesIso(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  return `${iso.slice(0, 7)}-01`;
}

/** Evalúa si una fecha YYYY-MM-DD cumple el filtro de fecha activo. */
export function cumpleFechaCompraDirecta(
  fechaIso: string,
  modo: ModoFechaCd,
  desde: string,
  hasta: string,
): boolean {
  if (modo === 'todas') return true;
  if (!fechaIso) return false;
  if (modo === 'dia') {
    const target = (desde || '').trim().slice(0, 10);
    if (!target) return true;
    return fechaIso === target;
  }
  let d1 = (desde || '').trim().slice(0, 10);
  let d2 = (hasta || '').trim().slice(0, 10);
  if (!d1 && !d2) return true;
  if (d1 && d2 && d1 > d2) {
    const tmp = d1;
    d1 = d2;
    d2 = tmp;
  }
  if (d1 && fechaIso < d1) return false;
  if (d2 && fechaIso > d2) return false;
  return true;
}

/**
 * Clasifica la moneda / método de pago de una compra de contado:
 * BS | USDT | USD_EFECTIVO | ZELLE | MIXTO | POR_DEFINIR
 */
export function clasificarMonedaCompraDirecta(
  c: Pick<DirectPurchase, 'note'>,
  cuenta?: Pick<Cuenta, 'nota' | 'moneda' | 'plan_pago'> | null,
): Exclude<MonedaFiltroCd, 'todas'> {
  const meta = extraerContadoMeta(c.note);
  const encontradas = new Set<Exclude<MonedaFiltroCd, 'todas' | 'MIXTO' | 'POR_DEFINIR'>>();

  // 1. Revisar plan_pago de la cuenta vinculada si existe
  const partes = (cuenta?.plan_pago as any)?.partes;
  if (Array.isArray(partes) && partes.length > 0) {
    for (const p of partes) {
      const m = normTxt(p?.metodo || p?.moneda || '');
      if (m.includes('zelle')) encontradas.add('ZELLE');
      else if (m.includes('usdt') || m.includes('binance')) encontradas.add('USDT');
      else if (m.includes('bs') || m.includes('ves') || m.includes('bolivar') || m.includes('pago_movil') || m.includes('pago movil')) encontradas.add('BS');
      else if (m.includes('efectivo') || m.includes('cash') || m.includes('usd')) encontradas.add('USD_EFECTIVO');
    }
  }

  // 2. Revisar texto de nota / recibo / condiciones de pago
  const texto = normTxt(`${c.note ?? ''} ${cuenta?.nota ?? ''}`);
  if (/\bzelle\b/.test(texto)) encontradas.add('ZELLE');
  if (/\b(usdt|binance)\b/.test(texto)) encontradas.add('USDT');
  if (meta?.moneda === 'VES' || (meta?.totalBs && meta.totalBs > 0) || /\b(pago movil|bolivares|bs\.?|ves)\b/.test(texto)) {
    encontradas.add('BS');
  }
  if (/\b(efectivo|cash|divisas)\b/.test(texto) || (meta?.moneda === 'USD' && encontradas.size === 0)) {
    encontradas.add('USD_EFECTIVO');
  }

  if (encontradas.size > 1) return 'MIXTO';
  if (encontradas.size === 1) return Array.from(encontradas)[0];
  if (meta?.moneda === 'USD') return 'USD_EFECTIVO';
  return 'POR_DEFINIR';
}

/**
 * Clasifica el estado de factura de una compra de contado:
 * 'con_factura' | 'sin_factura_justificada' | 'sin_factura'
 */
export function clasificarFacturaCompraDirecta(
  c: Pick<DirectPurchase, 'factura_url' | 'note'>,
  cuenta?: Pick<Cuenta, 'factura_url' | 'nota'> | null,
): Exclude<FiltroFacturaCd, 'todas'> {
  const tieneUrl = Boolean((c.factura_url && c.factura_url.trim()) || (cuenta?.factura_url && cuenta.factura_url.trim()));
  const tieneTagFactura =
    /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):[^\]]+\]/i.test(String(c.note ?? '')) ||
    /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):[^\]]+\]/i.test(String(cuenta?.nota ?? ''));
  if (tieneUrl || tieneTagFactura) return 'con_factura';

  const just = extraerSinFacturaJustificada(c.note) ?? extraerSinFacturaJustificada(cuenta?.nota);
  if (just) return 'sin_factura_justificada';

  return 'sin_factura';
}

export interface ConteoFacturasCd {
  total: number;
  conFactura: number;
  sinFactura: number;
  sinFacturaJustificada: number;
}

export function contarFacturasComprasDirectas<T extends Pick<DirectPurchase, 'factura_url' | 'note'>>(
  compras: T[],
  cuentaDe: (c: T) => Pick<Cuenta, 'factura_url' | 'nota'> | null | undefined,
): ConteoFacturasCd {
  let conFactura = 0;
  let sinFactura = 0;
  let sinFacturaJustificada = 0;
  for (const c of compras) {
    const est = clasificarFacturaCompraDirecta(c, cuentaDe(c));
    if (est === 'con_factura') conFactura++;
    else if (est === 'sin_factura_justificada') sinFacturaJustificada++;
    else sinFactura++;
  }
  return { total: compras.length, conFactura, sinFactura, sinFacturaJustificada };
}

export interface ResumenDiaCd {
  diaIso: string;
  count: number;
  totalUsd: number;
  totalBs: number;
  diasRecientes: Array<{ diaIso: string; count: number; totalUsd: number }>;
}

/**
 * Calcula el resumen diario de Compras de Contado / Urgentes (para la tarjeta superior
 * «MONTO TOTAL POR DÍA» + chips de días recientes).
 */
export function resumenComprasDirectasPorDia<T extends Pick<DirectPurchase, 'created_at' | 'total' | 'note'>>(
  comprasActivas: T[],
  diaSeleccionadoIso: string,
  tasaBcv?: number | null,
  maxDiasRecientes = 6,
): ResumenDiaCd {
  const porDia = new Map<string, { count: number; totalUsd: number; totalBs: number }>();
  const tasa = Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;

  for (const c of comprasActivas) {
    const dia = fechaIsoCompraDirecta(c);
    if (!dia) continue;
    const usdVal = Number(c.total) || 0;
    const meta = extraerContadoMeta(c.note);
    const bsVal =
      meta?.totalBs && meta.totalBs > 0
        ? meta.totalBs
        : tasa > 0
          ? r2(usdVal * tasa)
          : 0;
    const cur = porDia.get(dia) ?? { count: 0, totalUsd: 0, totalBs: 0 };
    cur.count += 1;
    cur.totalUsd = r2(cur.totalUsd + usdVal);
    cur.totalBs = r2(cur.totalBs + bsVal);
    porDia.set(dia, cur);
  }

  const sel = porDia.get(diaSeleccionadoIso) ?? { count: 0, totalUsd: 0, totalBs: 0 };
  const diasRecientes = Array.from(porDia.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, maxDiasRecientes)
    .map(([diaIso, v]) => ({ diaIso, count: v.count, totalUsd: v.totalUsd }));

  return {
    diaIso: diaSeleccionadoIso,
    count: sel.count,
    totalUsd: sel.totalUsd,
    totalBs: sel.totalBs,
    diasRecientes,
  };
}
