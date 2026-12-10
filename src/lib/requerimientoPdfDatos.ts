// 📄 LOS DATOS DEL PDF DE UN REQUERIMIENTO, en UN solo sitio (04-nov-2026). Antes
// vivían dentro de RequerimientoTab; ahora Por Pagar también descarga el mismo
// papel («en Por Pagar deberían poder descargar o ver el PDF así como en
// Requerimientos»), y dos copias terminarían diciendo cosas distintas.
import type { InventoryRequirement, Supplier } from '../types/database';
import { urlToDataUri } from './pdf';
import { limpiarObservacionesFormatos } from './formatosAdjuntos';
import { destinoLabel } from './requerimientoPersonas';
import { extraerAprobacionCxp, resolverAlicuotaIvaRequerimiento, type AprobacionCxpInfo } from './cuentasPago';
import { fmtFechaAprobacionLegible } from './cuentasEmpresa';
import {
  claveProveedorReq,
  desgloseProveedoresReq,
  FIRMA_CHELY_INFO,
  resolverFirmanteCompra,
  type DesgloseProveedorReq,
  type FirmanteCompraInfo,
  type ReqPdfData,
  type ReqPdfItem,
} from './requerimiento';

/** Estado del requerimiento en palabras cortas (lo que sale en el subtítulo). */
export const REQ_ESTADO_CORTO: Record<string, string> = {
  pendiente: 'Pendiente',
  aprobado: 'Aprobado',
  esperando_recepcion: 'Esperando Recepción',
  pagado: 'Esperando Recepción',
  rechazado: 'Rechazado',
  recibido: 'Recibido',
  aclaratoria_solicitada: 'En Aclaratoria',
};

const dmy = (iso?: string | null): string => {
  const d = new Date(String(iso ?? ''));
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** Los datos de pago de un proveedor en una línea (banco, Pago Móvil, Binance, notas). */
export function textoPagoProveedor(s: Partial<Supplier> | null | undefined): string {
  if (!s) return '';
  const notasLimpias = String(s.payment_notes ?? '')
    .replace(/\[\[CAPTURA_PAGO:[\s\S]*?:FIN_CAPTURA\]\]/g, '')
    .trim();
  const partes = [
    s.bank_name || s.account_number
      ? `🏦 ${s.bank_name ?? ''} Cta: ${s.account_number ?? ''}${s.account_holder ? ` (${s.account_holder}${s.account_id_doc ? ` ${s.account_id_doc}` : ''})` : ''}`.replace(/\s+/g, ' ').trim()
      : '',
    s.pago_movil_phone ? `📱 PM: ${s.pago_movil_bank ?? ''} ${s.pago_movil_phone}${s.pago_movil_id ? ` (${s.pago_movil_id})` : ''}`.replace(/\s+/g, ' ').trim() : '',
    s.binance_id ? `🟡 Binance: ${s.binance_id}` : '',
    notasLimpias ? `📝 ${notasLimpias}` : '',
  ].filter(Boolean);
  return partes.join(' · ');
}

export type BancoProveedorReq = {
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
};

export function bancoDeProveedor(s: Partial<Supplier> | null | undefined, metodoItem?: string | null): BancoProveedorReq | null {
  if (!s && !metodoItem) return null;
  const notasLimpias = String(s?.payment_notes ?? '')
    .replace(/\[\[CAPTURA_PAGO:[\s\S]*?:FIN_CAPTURA\]\]/g, '')
    .trim();
  const instr = [metodoItem ? `Método cotizado: ${metodoItem}` : '', notasLimpias].filter(Boolean).join(' · ') || null;
  const b: BancoProveedorReq = {
    titular: s?.account_holder || s?.name || null,
    rifTitular: s?.account_id_doc || s?.rif || null,
    banco: s?.bank_name || null,
    numeroCuenta: s?.account_number || null,
    tipoCuenta: s?.account_type || null,
    pagoMovilBanco: s?.pago_movil_bank || s?.bank_name || null,
    pagoMovilTelefono: s?.pago_movil_phone || null,
    pagoMovilCedulaRif: s?.pago_movil_id || s?.rif || s?.account_id_doc || null,
    binanceId: s?.binance_id || null,
    instruccionesPago: instr,
  };
  const tieneAlgo = Boolean(
    b.banco || b.numeroCuenta || b.pagoMovilTelefono || b.binanceId || b.instruccionesPago,
  );
  return tieneAlgo ? b : null;
}

/** Datos de pago de TODOS los proveedores del requerimiento, por nombre normalizado. */
export function proveedoresPagoDeReq(r: InventoryRequirement, suppliers: readonly Supplier[]): Record<string, string> {
  const out: Record<string, string> = {};
  const porId = new Map(suppliers.map((s) => [s.id, s]));
  const porNombre = new Map(suppliers.map((s) => [claveProveedorReq(s.name), s]));
  const poner = (s: Supplier | undefined, nombreRenglon?: string | null, metodoItem?: string | null) => {
    const baseTxt = s ? textoPagoProveedor(s) : '';
    const met = String(metodoItem ?? '').trim();
    const txt = [baseTxt, met && !baseTxt.toLowerCase().includes(met.toLowerCase()) ? `💳 ${met}` : ''].filter(Boolean).join(' · ');
    if (!txt) return;
    if (s) out[claveProveedorReq(s.name)] = txt;
    if (nombreRenglon) out[claveProveedorReq(nombreRenglon)] = txt;
  };
  poner(r.supplier_id ? porId.get(r.supplier_id) : undefined);
  for (const it of r.items ?? []) {
    const s = (it.supplier_id ? porId.get(it.supplier_id) : undefined) ?? porNombre.get(claveProveedorReq(it.supplier_name));
    poner(s, it.supplier_name, (it as any).metodo_pago);
  }
  return out;
}

/** Mapa de coordenadas bancarias estructuradas por clave de proveedor normalizada. */
export function proveedoresBancoDeReq(r: InventoryRequirement, suppliers: readonly Supplier[]): Record<string, BancoProveedorReq> {
  const out: Record<string, BancoProveedorReq> = {};
  const porId = new Map(suppliers.map((s) => [s.id, s]));
  const porNombre = new Map(suppliers.map((s) => [claveProveedorReq(s.name), s]));
  const poner = (s: Supplier | undefined, nombreRenglon?: string | null, metodoItem?: string | null) => {
    const b = bancoDeProveedor(s, metodoItem);
    if (!b) return;
    if (s) out[claveProveedorReq(s.name)] = b;
    if (nombreRenglon) out[claveProveedorReq(nombreRenglon)] = b;
  };
  poner(r.supplier_id ? porId.get(r.supplier_id) : undefined);
  for (const it of r.items ?? []) {
    const s = (it.supplier_id ? porId.get(it.supplier_id) : undefined) ?? porNombre.get(claveProveedorReq(it.supplier_name));
    poner(s, it.supplier_name, (it as any).metodo_pago);
  }
  return out;
}

/** Un renglón del requerimiento en el formato del papel (sin la imagen). Con la
 *  lista de proveedores, el renglón que apunta a un proveedor registrado lleva SU
 *  nombre (así dos renglones del mismo proveedor escritos distinto se juntan). */
export function itemPdfDe(it: InventoryRequirement['items'][number], suppliers?: readonly Supplier[]): ReqPdfItem {
  const registrado = it.supplier_id && suppliers ? suppliers.find((s) => s.id === it.supplier_id)?.name : null;
  return {
    name: it.name, unit: it.unit, qty: it.qty, est_price: it.est_price, currency: it.currency,
    isNew: !it.product_id, note: it.note,
    supplier_name: registrado || it.supplier_name || null,
    exento: Boolean(it.exento),
    modo_precio: it.modo_precio || 'unidad',
    price_usd: it.price_usd,
    price_bs: it.price_bs,
    total_usd: it.total_usd,
    total_bs: it.total_bs,
    metodo_pago: (it as any).metodo_pago || null,
    cotizaciones_count: Array.isArray(it.cotizaciones) ? it.cotizaciones.length : 0,
    image: null,
  };
}

export type DesgloseProveedorConBancoReq = DesgloseProveedorReq & {
  banco?: BancoProveedorReq | null;
};

/** 💳 Cuánto pagarle a cada proveedor de un requerimiento (para la pantalla de
 *  Por Pagar): la MISMA cuenta que el desglose del PDF, sin bajar imágenes. */
export function desgloseProveedoresDeReq(
  r: InventoryRequirement,
  suppliers: readonly Supplier[],
  rate: number | null,
  opciones?: { actualizarATasaDelDia?: boolean },
): DesgloseProveedorConBancoReq[] {
  const sel = suppliers.find((s) => s.id === r.supplier_id);
  const bancos = proveedoresBancoDeReq(r, suppliers);
  return desgloseProveedoresReq({
    fecha: '', statusLabel: '', rate,
    proveedor: sel?.name ?? null,
    proveedoresPago: proveedoresPagoDeReq(r, suppliers),
    ivaAlicuota: r.iva_alicuota != null ? Number(r.iva_alicuota) : resolverAlicuotaIvaRequerimiento(r as any),
    items: (r.items ?? []).map((it) => itemPdfDe(it, suppliers)),
    actualizarATasaDelDia: opciones?.actualizarATasaDelDia,
  }).map((g) => ({
    ...g,
    banco: bancos[claveProveedorReq(g.proveedor)] ?? null,
  }));
}

/**
 * Arma los datos del PDF de un requerimiento. Las imágenes de los productos van
 * incrustadas (data-URI) para que salgan sí o sí al imprimir.
 */
export async function armarReqPdfData(r: InventoryRequirement, ctx: {
  suppliers: readonly Supplier[];
  /** Nombre de la empresa por id (o null). */
  companyName: (id: string | null | undefined) => string | null;
  /** Bs por US$ (para lo cargado en Bs). */
  rate: number | null;
  /** Estado en palabras; si no se da, se usa REQ_ESTADO_CORTO. */
  statusLabel?: string;
  /** Si es true, actualiza los Bs con `rate` (tasa del día). */
  actualizarATasaDelDia?: boolean;
  /** Aprobación CXP de la cuenta vinculada en Por Pagar (opcional, complementa r.observaciones). */
  aprobacionCxp?: AprobacionCxpInfo | null;
  /** Nota cruda de la cuenta vinculada en Por Pagar (opcional, para extraer [APROBADO_CXP]). */
  cuentaNota?: string | null;
}): Promise<ReqPdfData> {
  const sel = ctx.suppliers.find((s) => s.id === r.supplier_id);
  const items = await Promise.all((r.items ?? []).map(async (it) => ({
    ...itemPdfDe(it, ctx.suppliers),
    image: it.image_url ? ((await urlToDataUri(it.image_url).catch(() => null)) || it.image_url) : null,
  })));

  const apCxp =
    ctx.aprobacionCxp ??
    extraerAprobacionCxp(ctx.cuentaNota) ??
    extraerAprobacionCxp(r.observaciones) ??
    extraerAprobacionCxp(r.note);

  const stNorm = String(r.status ?? '').trim().toLowerCase();
  const rechazadoOCancelado = stNorm === 'rechazado' || stNorm === 'cancelado';
  const estadoPostAprobacion =
    stNorm === 'aprobado' ||
    stNorm === 'esperando_recepcion' ||
    stNorm === 'pagado' ||
    stNorm === 'recibido' ||
    stNorm === 'despachado' ||
    stNorm === 'entrega_directa';

  let approved = false;
  let decidedBy: string | null = r.decided_by_name ?? null;
  let aprobadoFecha: string | null = null;
  let firmaOverride: FirmanteCompraInfo | null = null;

  if (!rechazadoOCancelado && apCxp?.estado === 'aprobado') {
    approved = true;
    const porCxp = (apCxp.aprobadoPor || '').trim();
    const firmanteCxp = resolverFirmanteCompra(porCxp);
    firmaOverride = firmanteCxp ?? FIRMA_CHELY_INFO;
    if (firmanteCxp) {
      decidedBy = porCxp;
    } else {
      decidedBy = porCxp ? `${porCxp} · JESÚS LOZADA` : 'JESÚS LOZADA';
    }
    aprobadoFecha = fmtFechaAprobacionLegible(apCxp.fecha);
  } else if (!rechazadoOCancelado && estadoPostAprobacion && apCxp?.estado !== 'pendiente') {
    approved = true;
    decidedBy = r.decided_by_name ?? null;
    aprobadoFecha = r.decided_at ? fmtFechaAprobacionLegible(r.decided_at) : null;
  }
  return {
    code: r.code, fecha: dmy(r.created_at), title: r.title, note: r.note,
    company: ctx.companyName(r.company_id),
    empresaPagadora: r.empresa_pagadora_nombre ?? null,
    proveedor: sel?.name ?? null,
    proveedorDatosPago: sel ? {
      banco: sel.bank_name,
      cuenta: sel.account_number,
      titular: sel.account_holder,
      cedulaRif: sel.account_id_doc,
      pagoMovil: sel.pago_movil_phone ? `${sel.pago_movil_bank ?? ''} - ${sel.pago_movil_phone} (${sel.pago_movil_id ?? ''})` : null,
      binance: sel.binance_id,
    } : null,
    proveedoresPago: proveedoresPagoDeReq(r, ctx.suppliers),
    requestedBy: r.requested_by_name, responsable: r.responsable_nombre ?? null,
    statusLabel: ctx.statusLabel ?? REQ_ESTADO_CORTO[r.status] ?? r.status,
    rate: ctx.rate,
    solicitante: r.solicitante_nombre ?? null, autorizadoPor: r.autorizado_nombre ?? null,
    destino: destinoLabel(r.destino_tipo), area: r.area ?? null,
    observaciones: limpiarObservacionesFormatos(r.observaciones) ?? null,
    aclaratoria: r.aclaratoria_motivo ? {
      motivo: r.aclaratoria_motivo,
      solicitadaPor: r.aclaratoria_solicitada_por ?? null,
      fechaSolicitud: r.aclaratoria_fecha_solicitud ? dmy(r.aclaratoria_fecha_solicitud) : null,
      respuesta: r.aclaratoria_respuesta ?? null,
      fechaRespuesta: r.aclaratoria_fecha_respuesta ? dmy(r.aclaratoria_fecha_respuesta) : null,
    } : null,
    approved,
    decidedBy,
    aprobadoFecha,
    firmaOverride,
    ivaAlicuota: r.iva_alicuota != null ? Number(r.iva_alicuota) : resolverAlicuotaIvaRequerimiento(r as any),
    actualizarATasaDelDia: ctx.actualizarATasaDelDia,
    items,
  };
}
