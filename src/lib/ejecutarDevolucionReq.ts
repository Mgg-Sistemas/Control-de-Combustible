// ── ↩️ EJECUTAR DEVOLUCIÓN DE «POR PAGAR» A «REQUERIMIENTO» (21-dic-2026) ──
// Lógica compartida entre RequerimientoTab.tsx y CuentasScreen.tsx (Por Pagar).
// Busca TODAS las cuentas vinculadas (por inventory_requirement_id, order_id,
// código REQ-#### o cuentaIdHint), verifica `.select('id')` en cada UPDATE para
// nunca fallar en silencio ante RLS, anula cuentas y órdenes no recibidas sin
// borrar histórico ni PDFs, y devuelve el requerimiento a estado 'pendiente'.

import type { InventoryRequirement } from '../types/database';
import { supabase } from './supabase';
import { invalidateTableCache } from './tableCache';
import { extraerReciboPagoCuenta } from './cuentasPago';
import { anexarEventoHistorial } from './comprasHistorico';
import {
  coincideCuentaConRequerimiento,
  limpiarItemsAlDevolverReq,
  numeroReqDeCodigo,
  prepararObservacionesDevolucionReq,
  validarDevolucionPorPagarARequerimiento,
} from './requerimientoDevolucion';

type CuentaMin = {
  id: string;
  tipo?: string | null;
  estado?: string | null;
  nota?: string | null;
  inventory_requirement_id?: string | null;
  order_id?: string | null;
  documento?: string | null;
  concepto?: string | null;
};

export interface ParamsEjecutarDevolucionReq {
  req: InventoryRequirement;
  /** Cuando se ejecuta desde una tarjeta de Por Pagar, garantiza incluir esa cuenta. */
  cuentaIdHint?: string | null;
  tienePermiso: boolean;
  motivo: string;
  desmarcarCotizacionElegida: boolean;
  limpiarPreciosYProveedor: boolean;
  actorNombre: string;
  actorId: string | null;
  fechaIso: string;
}

export interface ResultadoEjecutarDevolucionReq {
  ok: boolean;
  error?: string;
  cuentasAnuladas?: number;
}

export async function ejecutarDevolucionPorPagarARequerimiento(
  p: ParamsEjecutarDevolucionReq,
): Promise<ResultadoEjecutarDevolucionReq> {
  const { req, cuentaIdHint } = p;

  // 0) Leer requerimiento fresco por si venía desactualizado desde otra pestaña
  const { data: reqVivo, error: errReqVivo } = await supabase
    .from('inventory_requirements')
    .select('id, code, status, observaciones, items, supplier_id')
    .eq('id', req.id)
    .maybeSingle();
  if (errReqVivo) {
    return { ok: false, error: 'No se pudo consultar el estado actual del requerimiento: ' + errReqVivo.message };
  }

  const reqActual = (reqVivo ? { ...req, ...reqVivo } : req) as InventoryRequirement;

  // 1) Buscar órdenes asociadas
  const { data: ordenes, error: errOrdSel } = await supabase
    .from('purchase_orders')
    .select('id, status')
    .eq('inventory_requirement_id', reqActual.id);
  if (errOrdSel) {
    return { ok: false, error: 'No se pudieron consultar las órdenes asociadas: ' + errOrdSel.message };
  }
  const ordenesLista = (ordenes || []) as { id: string; status?: string | null }[];
  const ordenesIds = ordenesLista.map((o) => o.id);

  // 2) Buscar TODAS las cuentas activas posiblemente vinculadas al requerimiento
  //    (Los comprobantes de pago viven en `cuentas.nota` como [RECIBO_PAGO:...];
  //    NO existe la columna `cuentas.recibo_url` en producción.)
  const colsCta = 'id, tipo, estado, nota, inventory_requirement_id, order_id, documento, concepto';
  const consultas: PromiseLike<{ data: any[] | null; error: any }>[] = [
    supabase
      .from('cuentas')
      .select(colsCta)
      .eq('inventory_requirement_id', reqActual.id)
      .eq('tipo', 'por_pagar')
      .neq('estado', 'anulada'),
    supabase
      .from('cuentas')
      .select(colsCta)
      .eq('order_id', reqActual.id)
      .eq('tipo', 'por_pagar')
      .neq('estado', 'anulada'),
  ];
  if (ordenesIds.length > 0) {
    consultas.push(
      supabase
        .from('cuentas')
        .select(colsCta)
        .in('order_id', ordenesIds)
        .eq('tipo', 'por_pagar')
        .neq('estado', 'anulada'),
    );
  }
  if (cuentaIdHint) {
    consultas.push(
      supabase
        .from('cuentas')
        .select(colsCta)
        .eq('id', cuentaIdHint)
        .eq('tipo', 'por_pagar')
        .neq('estado', 'anulada'),
    );
  }
  const numReq = numeroReqDeCodigo(reqActual.code);
  if (numReq) {
    const pat = `%REQ-%${numReq}%`;
    consultas.push(
      supabase
        .from('cuentas')
        .select(colsCta)
        .eq('tipo', 'por_pagar')
        .neq('estado', 'anulada')
        .or(`documento.ilike.${pat},concepto.ilike.${pat},nota.ilike.${pat}`),
    );
  }

  const resultadosCtas = await Promise.all(consultas);
  const errorCtaSel = resultadosCtas.find((res) => res.error)?.error;
  if (errorCtaSel) {
    return { ok: false, error: 'No se pudieron consultar las cuentas en Por Pagar: ' + errorCtaSel.message };
  }

  const ctasPorId = new Map<string, CuentaMin>();
  for (const res of resultadosCtas) {
    for (const row of (res.data || []) as CuentaMin[]) {
      if (coincideCuentaConRequerimiento(row, reqActual, ordenesIds, cuentaIdHint)) {
        ctasPorId.set(row.id, row);
      }
    }
  }
  const ctas = Array.from(ctasPorId.values());

  // 3) Comprobar abonos y comprobantes de pago
  let abonosCount = 0;
  if (ctas.length > 0) {
    const { data: abonos, error: errAb } = await supabase
      .from('cuenta_abonos')
      .select('id')
      .in('cuenta_id', ctas.map((c) => c.id));
    if (errAb) {
      return { ok: false, error: 'No se pudieron verificar los abonos de la cuenta: ' + errAb.message };
    }
    abonosCount = (abonos || []).length;
  }

  const ctaPagada = ctas.find((c) => c.estado === 'pagada');
  const ctaParcial = ctas.find((c) => c.estado === 'parcial');
  const tieneComprobante = ctas.some((c) => Boolean(extraerReciboPagoCuenta(c as any)));
  const ordenRecibida = ordenesLista.some((o) => o.status === 'recibida');

  const val = validarDevolucionPorPagarARequerimiento({
    tienePermiso: p.tienePermiso,
    reqStatus: reqActual.status,
    cuentaEstado: ctaPagada?.estado || ctaParcial?.estado || ctas[0]?.estado || null,
    abonosCount,
    tieneComprobantePago: tieneComprobante,
    ordenRecibida,
  });
  if (!val.ok) {
    return { ok: false, error: val.motivoBloqueo || 'No se puede devolver este requerimiento.' };
  }

  // 4) Anular TODAS las cuentas vinculadas en Por Pagar (verificando .select('id') por RLS)
  let cuentasAnuladas = 0;
  for (const cta of ctas) {
    const notaCta = anexarEventoHistorial(cta.nota || '', {
      at: p.fechaIso,
      by: p.actorNombre,
      byId: p.actorId,
      modulo: 'Por Pagar',
      tipo: 'reabierto_pendiente',
      titulo: `Cuenta anulada: ${reqActual.code || 'REQ'} devuelto a Requerimiento`,
      detalle: `Devuelto por ${p.actorNombre}. Motivo: ${p.motivo}`,
      reqId: reqActual.id,
      reqCode: reqActual.code,
      cuentaId: cta.id,
    });
    const { data: updCta, error: errCta } = await supabase
      .from('cuentas')
      .update({
        estado: 'anulada',
        nota: notaCta || null,
        updated_at: p.fechaIso,
      })
      .eq('id', cta.id)
      .neq('estado', 'pagada')
      .select('id');
    if (errCta) {
      return { ok: false, error: 'No se pudo anular la cuenta en Por Pagar: ' + errCta.message };
    }
    if (!updCta || updCta.length === 0) {
      return {
        ok: false,
        error: 'No se pudo sacar la cuenta de Por Pagar (tu usuario no tiene permiso para actualizar cuentas en Por Pagar o la cuenta ya cambió).',
      };
    }
    cuentasAnuladas++;
  }

  // 5) Anular órdenes de compra activas (no recibidas ni ya anuladas) asociadas
  const ordenesParaAnular = ordenesLista.filter((o) => o.status !== 'recibida' && o.status !== 'anulada');
  if (ordenesParaAnular.length > 0) {
    const { data: updOrd, error: errOrdUpd } = await supabase
      .from('purchase_orders')
      .update({ status: 'anulada' })
      .in('id', ordenesParaAnular.map((o) => o.id))
      .neq('status', 'recibida')
      .neq('status', 'anulada')
      .select('id');
    if (errOrdUpd) {
      return { ok: false, error: 'La cuenta se anuló, pero no se pudo anular la orden de compra: ' + errOrdUpd.message };
    }
    if (!updOrd || updOrd.length === 0) {
      return {
        ok: false,
        error: 'La cuenta se anuló, pero no se pudo anular la orden de compra (sin permiso o ya cambió).',
      };
    }
  }

  // 6) Devolver el requerimiento a estado 'pendiente' (verificando .select('id') por RLS)
  const nuevaObs = prepararObservacionesDevolucionReq(reqActual.observaciones, {
    motivo: p.motivo,
    actorNombre: p.actorNombre,
    actorId: p.actorId,
    reqId: reqActual.id,
    reqCode: reqActual.code,
    fechaIso: p.fechaIso,
    desmarcarCotizacionElegida: p.desmarcarCotizacionElegida,
    limpiarPreciosYProveedor: p.limpiarPreciosYProveedor,
  });

  const patchReq: Record<string, any> = {
    status: 'pendiente',
    decided_by: null,
    decided_at: null,
    observaciones: nuevaObs,
  };
  if (p.limpiarPreciosYProveedor) {
    patchReq.supplier_id = null;
    patchReq.items = limpiarItemsAlDevolverReq(reqActual.items, true);
  }

  const { data: updReq, error: errReq } = await supabase
    .from('inventory_requirements')
    .update(patchReq)
    .eq('id', reqActual.id)
    .select('id');
  if (errReq) {
    return { ok: false, error: 'No se pudo devolver el requerimiento: ' + errReq.message };
  }
  if (!updReq || updReq.length === 0) {
    return {
      ok: false,
      error: 'No se pudo actualizar el requerimiento a Pendiente (sin permiso o no encontrado).',
    };
  }

  invalidateTableCache('inventory_requirements');
  invalidateTableCache('cuentas');
  invalidateTableCache('purchase_orders');

  return { ok: true, cuentasAnuladas };
}
