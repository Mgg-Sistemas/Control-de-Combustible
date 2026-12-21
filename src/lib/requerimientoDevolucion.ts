// ── ↩️ DEVOLVER REQUERIMIENTO DE «POR PAGAR» A «REQUERIMIENTO» (19-dic-2026) ──
// Lógica pura y auditable para revertir un requerimiento que ya había sido enviado
// a Por Pagar (status = 'aprobado') y devolverlo a estado 'pendiente' en Requerimiento,
// anulando su cuenta pendiente y orden no recibida, con candados de seguridad.

import type { RequirementLine } from '../types/database';
import { inyectarAprobacionCxpEnNota } from './cuentasPago';
import { anexarEventoHistorial, inyectarEnvioCxpEnTexto } from './comprasHistorico';
import { empaquetarCotizacionesEnTexto, extraerCotizacionesDeTexto } from './cotizaciones';

export const MODULO_DEVOLVER_REQ = 'compras_devolver_requerimiento';

export interface ContextoValidacionDevolucion {
  tienePermiso: boolean;
  reqStatus: string | null | undefined;
  cuentaEstado?: string | null;
  abonosCount?: number;
  tieneComprobantePago?: boolean;
  ordenRecibida?: boolean;
}

export interface ResultadoValidacionDevolucion {
  ok: boolean;
  motivoBloqueo?: string;
}

/**
 * Valida todas las reglas de seguridad antes de permitir devolver un requerimiento
 * desde Por Pagar hacia Requerimiento (Pendiente).
 */
export function validarDevolucionPorPagarARequerimiento(
  ctx: ContextoValidacionDevolucion,
): ResultadoValidacionDevolucion {
  if (!ctx.tienePermiso) {
    return {
      ok: false,
      motivoBloqueo: 'No tienes permiso para devolver requerimientos de Por Pagar a Requerimiento.',
    };
  }
  const st = String(ctx.reqStatus ?? '').trim().toLowerCase();
  const ctaSt = String(ctx.cuentaEstado ?? '').trim().toLowerCase();
  if (st === 'recibido' || ctx.ordenRecibida) {
    return {
      ok: false,
      motivoBloqueo: 'No se puede devolver: este requerimiento ya fue recibido en Inventario.',
    };
  }
  if (st === 'rechazado' || st === 'enviado_contado') {
    return {
      ok: false,
      motivoBloqueo: 'No se puede devolver un requerimiento rechazado o ya convertido a Compra de Contado.',
    };
  }
  const cuentaViva = ctaSt === 'pendiente' || ctaSt === 'vencida';
  if (st !== 'aprobado' && !(st === 'pendiente' && cuentaViva)) {
    return {
      ok: false,
      motivoBloqueo: 'Solo se pueden devolver requerimientos que estén actualmente en «Por Pagar».',
    };
  }
  if (ctaSt === 'pagada') {
    return {
      ok: false,
      motivoBloqueo: 'No se puede devolver: la cuenta vinculada en Por Pagar ya fue pagada.',
    };
  }
  if (ctaSt === 'parcial' || (Number(ctx.abonosCount) || 0) > 0) {
    return {
      ok: false,
      motivoBloqueo: 'No se puede devolver: la cuenta en Por Pagar ya tiene abonos o pagos parciales registrados.',
    };
  }
  if (ctx.tieneComprobantePago) {
    return {
      ok: false,
      motivoBloqueo: 'No se puede devolver: la cuenta en Por Pagar ya tiene un comprobante de pago adjunto.',
    };
  }
  return { ok: true };
}

/** Normaliza un código `REQ-0574` → `REQ-574` para cruzar sin importar ceros a la izquierda. */
export function codigoReqCanonico(code: string | null | undefined): string {
  const s = String(code ?? '').trim();
  if (!s) return '';
  const m = s.match(/^REQ-0*(\d+)$/i);
  return m ? `REQ-${parseInt(m[1], 10)}` : s.toUpperCase();
}

/** Número entero de un código `REQ-0574` → `'574'` (o `''` si no aplica). */
export function numeroReqDeCodigo(code: string | null | undefined): string {
  const m = String(code ?? '').trim().match(/^REQ-0*(\d+)$/i);
  return m ? String(parseInt(m[1], 10)) : '';
}

/**
 * ¿Esta cuenta pertenece al requerimiento indicado?
 * Revisa en orden: `inventory_requirement_id`, `order_id` (igual al req o a alguna orden del req)
 * y mención exacta al código canónico `REQ-####` en `documento`/`concepto`/`nota`.
 */
export function coincideCuentaConRequerimiento(
  cta: {
    id?: string | null;
    tipo?: string | null;
    inventory_requirement_id?: string | null;
    order_id?: string | null;
    documento?: string | null;
    concepto?: string | null;
    nota?: string | null;
  },
  req: { id: string; code?: string | null },
  ordenesIds: readonly string[] = [],
  cuentaIdHint?: string | null,
): boolean {
  if (!cta) return false;
  if (cta.tipo && cta.tipo !== 'por_pagar') return false;
  if (cuentaIdHint && cta.id === cuentaIdHint) return true;
  if (cta.inventory_requirement_id && cta.inventory_requirement_id === req.id) return true;
  if (cta.order_id && (cta.order_id === req.id || ordenesIds.includes(cta.order_id))) return true;
  const numCanon = codigoReqCanonico(req.code);
  if (!numCanon || !/^REQ-\d+$/.test(numCanon)) return false;
  const hay = `${cta.documento || ''} ${cta.concepto || ''} ${cta.nota || ''}`;
  const regex = /\bREQ-0*(\d+)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(hay)) !== null) {
    if (`REQ-${parseInt(m[1], 10)}` === numCanon) return true;
  }
  return false;
}

/** Valida que el motivo obligatorio tenga contenido real. */
export function validarMotivoDevolucionReq(motivo: string | null | undefined): { ok: boolean; limpio: string; error?: string } {
  const limpio = String(motivo ?? '').trim().replace(/\s+/g, ' ');
  if (limpio.length < 5) {
    return {
      ok: false,
      limpio,
      error: 'Escribe un motivo claro (mínimo 5 caracteres) explicando por qué se devuelve a Requerimiento.',
    };
  }
  return { ok: true, limpio };
}

/**
 * Limpia las marcas de envío/aprobación en Por Pagar (`[APROBADO_CXP]` y `[ENVIADO_CXP]`),
 * opcionalmente desmarca la cotización elegida (conservando los PDFs adjuntos),
 * y anexa el evento auditable `reabierto_pendiente` al historial del requerimiento.
 */
export function prepararObservacionesDevolucionReq(
  observacionesActuales: string | null | undefined,
  opts: {
    motivo: string;
    actorNombre: string;
    actorId: string | null;
    reqId: string;
    reqCode?: string | null;
    fechaIso: string;
    desmarcarCotizacionElegida: boolean;
    limpiarPreciosYProveedor: boolean;
  },
): string | null {
  let obs: string | null = observacionesActuales ?? null;
  obs = inyectarAprobacionCxpEnNota(obs, null);
  obs = inyectarEnvioCxpEnTexto(obs, null);

  if (opts.desmarcarCotizacionElegida) {
    const cots = extraerCotizacionesDeTexto(obs);
    if (cots.length > 0 && cots.some((c) => c.is_selected)) {
      const actualizadas = cots.map((c) => ({ ...c, is_selected: false }));
      obs = empaquetarCotizacionesEnTexto(obs, actualizadas);
    }
  }

  const extras: string[] = [];
  if (opts.desmarcarCotizacionElegida) extras.push('cotización elegida desmarcada');
  if (opts.limpiarPreciosYProveedor) extras.push('proveedor y precios limpiados');

  obs = anexarEventoHistorial(obs, {
    at: opts.fechaIso,
    by: opts.actorNombre,
    byId: opts.actorId,
    modulo: 'Requerimientos',
    tipo: 'reabierto_pendiente',
    titulo: 'Devuelto de Por Pagar a Requerimiento',
    detalle: `Motivo: ${opts.motivo}${extras.length > 0 ? ` · (${extras.join(', ')})` : ''}`,
    reqId: opts.reqId,
    reqCode: opts.reqCode ?? null,
  });

  return obs || null;
}

/**
 * Si el usuario marcó «Limpiar proveedor y precios actuales», reinicia `est_price`
 * y proveedor por renglón para dejar el requerimiento listo para recotizar desde cero.
 */
export function limpiarItemsAlDevolverReq(
  items: readonly RequirementLine[] | null | undefined,
  limpiarPreciosYProveedor: boolean,
): RequirementLine[] {
  const lista = Array.isArray(items) ? items : [];
  if (!limpiarPreciosYProveedor) return lista.map((it) => ({ ...it }));
  return lista.map((it) => ({
    ...it,
    est_price: 0,
    supplier_id: null,
    supplier_name: null,
  }));
}
