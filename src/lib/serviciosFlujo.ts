/**
 * Lógica pura del flujo de Servicios y Repuestos Externos entre
 * Operaciones (`🔧 Servicio de Maquinaria`) y Compras (`Servicios y Mano de Obra ➔ Por Pagar`).
 *
 * - Los registros creados desde Operaciones nacen en `por_revision_compras` y
 *   NO crean deuda en `cuentas` hasta que un usuario con permiso `full` en Compras (o Admin)
 *   los revise y apruebe (`aprobado_por_pagar`).
 * - Mientras estén en `por_revision_compras` o `observado_por_compras`, el equipo de
 *   Servicios puede editarlos o anularlos (nunca borrar filas).
 * - Los registros históricos sin `estado_flujo` se interpretan como `aprobado_por_pagar`
 *   para mantener compatibilidad total.
 */

import { levelMeets, type PermLevel } from './permissions';
import type { EstadoFlujoServicio, ServicioItem, ServicioRecord } from '../types/database';

export type ModoServiciosTab = 'compras' | 'operaciones';

export const ESTADOS_FLUJO_SERVICIO: Record<
  EstadoFlujoServicio,
  { label: string; shortLabel: string; editablePorOperaciones: boolean; pendienteRevision: boolean }
> = {
  por_revision_compras: {
    label: '⏳ Por Revisión de Jefa de Compras',
    shortLabel: '⏳ Por revisión',
    editablePorOperaciones: true,
    pendienteRevision: true,
  },
  observado_por_compras: {
    label: '⚠️ Observado por Compras (corregir)',
    shortLabel: '⚠️ Observado',
    editablePorOperaciones: true,
    pendienteRevision: true,
  },
  aprobado_por_pagar: {
    label: '✅ Aprobado / En Por Pagar',
    shortLabel: '💸 Aprobado',
    editablePorOperaciones: false,
    pendienteRevision: false,
  },
  anulado: {
    label: '🚫 Anulado por Operaciones',
    shortLabel: '🚫 Anulado',
    editablePorOperaciones: false,
    pendienteRevision: false,
  },
  rechazado: {
    label: '⛔ Rechazado por Compras',
    shortLabel: '⛔ Rechazado',
    editablePorOperaciones: false,
    pendienteRevision: false,
  },
};

/** Estado efectivo retrocompatible (registros históricos sin columna caen en `aprobado_por_pagar`). */
export function estadoFlujoEfectivo(s: Pick<ServicioRecord, 'estado_flujo'> | null | undefined): EstadoFlujoServicio {
  const raw = s?.estado_flujo;
  if (
    raw === 'por_revision_compras'
    || raw === 'observado_por_compras'
    || raw === 'aprobado_por_pagar'
    || raw === 'rechazado'
    || raw === 'anulado'
  ) {
    return raw;
  }
  return 'aprobado_por_pagar';
}

export function esOrigenOperaciones(s: Pick<ServicioRecord, 'origen_area'> | null | undefined): boolean {
  return s?.origen_area === 'operaciones';
}

export function puedeOperacionesEditarServicio(s: Pick<ServicioRecord, 'estado_flujo'> | null | undefined): boolean {
  return ESTADOS_FLUJO_SERVICIO[estadoFlujoEfectivo(s)].editablePorOperaciones;
}

export function esPendienteRevisionCompras(s: Pick<ServicioRecord, 'estado_flujo'> | null | undefined): boolean {
  return ESTADOS_FLUJO_SERVICIO[estadoFlujoEfectivo(s)].pendienteRevision;
}

/** Solo quien tiene permiso `full` en `compras` (ej. Jefa de Compras Diana) o `admin` aprueba y pasa a Por Pagar. */
export function puedeAprobarServiciosAPorPagar(isAdmin: boolean, comprasLevel: PermLevel): boolean {
  return Boolean(isAdmin || levelMeets(comprasLevel, 'full'));
}

/** Solo se sincroniza con `cuentas` (Por Pagar) cuando el flujo ya está aprobado. */
export function puedeSincronizarServicioACxp(s: Pick<ServicioRecord, 'estado_flujo'> | null | undefined): boolean {
  return estadoFlujoEfectivo(s) === 'aprobado_por_pagar';
}

export function etiquetaBadgeFlujoServicio(
  s: Pick<ServicioRecord, 'estado_flujo' | 'origen_area'>,
  cta: { estado?: string | null; saldo?: number | null; monto_pagado?: number | null } | null | undefined,
): { label: string; tone: 'warning' | 'danger' | 'success' | 'info' | 'muted' } {
  const est = estadoFlujoEfectivo(s);
  if (est === 'por_revision_compras') {
    return { label: '⏳ Por Revisión de Jefa de Compras', tone: 'warning' };
  }
  if (est === 'observado_por_compras') {
    return { label: '⚠️ Observado por Compras', tone: 'danger' };
  }
  if (est === 'anulado') {
    return { label: '🚫 Anulado por Operaciones', tone: 'muted' };
  }
  if (est === 'rechazado') {
    return { label: '⛔ Rechazado por Compras', tone: 'danger' };
  }

  // Ya aprobado / flujo tradicional de Compras: combinar con el estado real de Por Pagar (`cuentas`)
  if (!cta) {
    return esOrigenOperaciones(s)
      ? { label: '✅ Aprobado por Compras (sin deuda en CXP)', tone: 'info' }
      : { label: 'Sin enviar a Por Pagar', tone: 'muted' };
  }
  if (cta.estado === 'anulada') return { label: '⛔ CXP Anulada', tone: 'danger' };
  const saldo = Number(cta.saldo ?? 0);
  const abonado = Number(cta.monto_pagado ?? 0);
  if (cta.estado === 'pagada' || saldo <= 0) return { label: '✅ Pagado en Tesorería', tone: 'success' };
  if (abonado > 0) return { label: '🟠 Abonado en Por Pagar', tone: 'warning' };
  return { label: '💸 Autorizado / En Por Pagar', tone: 'info' };
}

export type DesgloseTotalesServicio = {
  subtotalManoObra: number;
  subtotalRepuestos: number;
  cantManoObra: number;
  cantRepuestos: number;
  subtotal: number;
  ivaMonto: number;
  totalConIva: number;
};

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Separa en tiempo real el subtotal de Mano de Obra/Servicios vs. Repuestos provistos por el proveedor. */
export function desglosarTotalesServicio(
  items: ReadonlyArray<Pick<ServicioItem, 'qty' | 'price' | 'tipo_gasto'>>,
  alicuotaIva?: number | null,
): DesgloseTotalesServicio {
  let subtotalManoObra = 0;
  let subtotalRepuestos = 0;
  let cantManoObra = 0;
  let cantRepuestos = 0;

  for (const it of items ?? []) {
    const qty = Number(it.qty) || 0;
    const price = Number(it.price) || 0;
    const monto = qty * price;
    if (it.tipo_gasto === 'repuesto') {
      subtotalRepuestos += monto;
      if (qty > 0) cantRepuestos += 1;
    } else {
      subtotalManoObra += monto;
      if (qty > 0) cantManoObra += 1;
    }
  }

  subtotalManoObra = r2(subtotalManoObra);
  subtotalRepuestos = r2(subtotalRepuestos);
  const subtotal = r2(subtotalManoObra + subtotalRepuestos);
  const ivaNum = Number(alicuotaIva) || 0;
  const ivaMonto = ivaNum > 0 ? r2(subtotal * (ivaNum / 100)) : 0;
  const totalConIva = r2(subtotal + ivaMonto);

  return {
    subtotalManoObra,
    subtotalRepuestos,
    cantManoObra,
    cantRepuestos,
    subtotal,
    ivaMonto,
    totalConIva,
  };
}

const escHtml = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const usdHtml = (n: number): string =>
  `$${r2(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const CSS_ORDEN_SERVICIO = `
  .srv-meta{display:flex;flex-wrap:wrap;gap:8px;border:1px solid #CBD5E1;background:#F8FAFC;border-radius:6px;padding:8px 10px;margin-bottom:10px;font-size:9.5pt}
  .srv-meta div{flex:1;min-width:190px}
  .srv-sec{font-size:10.5pt;font-weight:800;color:#1E3A5F;margin:10px 0 4px;border-bottom:2px solid #E2E8F0;padding-bottom:3px}
  table.srvt{width:100%;border-collapse:collapse;font-size:9pt;margin-bottom:6px}
  table.srvt th{background:#1E3A5F;color:#fff;padding:5px 6px;text-align:left;font-size:8.5pt}
  table.srvt td{border-bottom:1px solid #E2E8F0;padding:5px 6px;vertical-align:top}
  table.srvt th.r,table.srvt td.r{text-align:right;font-variant-numeric:tabular-nums}
  table.srvt tfoot td{background:#F1F5F9;font-weight:800;color:#1E3A5F}
  .srv-tot{width:280px;margin-left:auto;border-collapse:collapse;font-size:9.5pt;margin-top:8px}
  .srv-tot td{padding:4px 8px;border-bottom:1px solid #E2E8F0}
  .srv-tot td.r{text-align:right;font-weight:700;font-variant-numeric:tabular-nums}
  .srv-tot tr.grand td{background:#1E3A5F;color:#fff;font-weight:900;font-size:10.5pt}
  .srv-nota{margin-top:8px;padding:7px 9px;border-left:3px solid #1E3A5F;background:#F8FAFC;font-size:9pt;white-space:pre-wrap}
  .srv-firma{margin-top:26px;text-align:center;page-break-inside:avoid}
  .srv-firma img{height:auto;max-height:95px;max-width:240px;display:block;margin:0 auto 2px}
  .srv-firma .line{width:290px;margin:0 auto;border-top:1px solid #1a1a1a;padding-top:6px;font-weight:800;font-size:10pt;color:#1E3A5F}
  .srv-firma .cap{font-size:9pt;font-weight:700;color:#334155;margin-top:2px}
`;

/** Genera el HTML imprimible de una orden de servicio diferenciando Mano de Obra y Repuestos del Proveedor. */
export function generarCuerpoHtmlOrdenServicio(opts: {
  servicio: ServicioRecord;
  empresaNombre: string;
  proveedorNombre: string;
  estadoLabel: string;
  condicionesPago?: string | null;
  notaLimpia?: string | null;
  firmaAutorizacion?: {
    imgDataUri: string;
    cargoLabel: string;
    nombreFirmante?: string | null;
    fechaTexto?: string | null;
    flip?: boolean;
  } | null;
}): string {
  const { servicio, empresaNombre, proveedorNombre, estadoLabel, condicionesPago, notaLimpia, firmaAutorizacion } = opts;
  const items = Array.isArray(servicio.items) ? servicio.items : [];
  const moItems = items.filter((it) => it.tipo_gasto !== 'repuesto');
  const repItems = items.filter((it) => it.tipo_gasto === 'repuesto');
  const tot = desglosarTotalesServicio(items, servicio.alicuota_iva);

  const renderTabla = (lista: ServicioItem[], subTotal: number, labelSub: string) => `
    <table class="srvt">
      <thead><tr>
        <th style="width:28px">N°</th>
        <th>Equipo / Destino</th>
        <th>Sistema / Categoría</th>
        <th>Descripción</th>
        <th class="r" style="width:52px">Cant.</th>
        <th class="r" style="width:80px">P. Unit.</th>
        <th class="r" style="width:88px">Monto</th>
      </tr></thead>
      <tbody>
        ${lista.map((it, idx) => {
          const dest = it.machine_label || (it.area_obra ? `OBRA: ${it.area_obra}` : it.categoria);
          const desc = [it.detalle, it.tipo && it.tipo !== it.sistema ? it.tipo : ''].filter(Boolean).join(' · ') || '—';
          const monto = (Number(it.qty) || 0) * (Number(it.price) || 0);
          return `<tr>
            <td>${idx + 1}</td>
            <td><b>${escHtml(dest)}</b></td>
            <td>${escHtml(it.sistema || it.categoria)}</td>
            <td>${escHtml(desc)}</td>
            <td class="r">${escHtml(it.qty)}</td>
            <td class="r">${usdHtml(Number(it.price) || 0)}</td>
            <td class="r"><b>${usdHtml(monto)}</b></td>
          </tr>`;
        }).join('')}
      </tbody>
      <tfoot><tr><td colspan="6" class="r">${escHtml(labelSub)}</td><td class="r">${usdHtml(subTotal)}</td></tr></tfoot>
    </table>`;

  const metaHtml = `<div class="srv-meta">
    <div><b>Código:</b> ${escHtml(servicio.code)}<br/><b>Fecha:</b> ${escHtml(String(servicio.service_date || '').slice(0, 10))}<br/><b>Estado:</b> ${escHtml(estadoLabel)}</div>
    <div><b>Empresa:</b> ${escHtml(empresaNombre)}<br/><b>Mecánico / Proveedor:</b> ${escHtml(proveedorNombre)}${servicio.numero_factura ? `<br/><b>Factura / Talonario:</b> ${escHtml(servicio.numero_factura)}` : ''}</div>
  </div>`;

  const moHtml = moItems.length > 0
    ? `<div class="srv-sec">👷 MANO DE OBRA / SERVICIOS (${moItems.length})</div>${renderTabla(moItems, tot.subtotalManoObra, 'Subtotal Mano de Obra / Servicios:')}`
    : '';
  const repHtml = repItems.length > 0
    ? `<div class="srv-sec">🔩 REPUESTOS / INSUMOS SUMINISTRADOS POR EL PROVEEDOR (${repItems.length})</div>${renderTabla(repItems, tot.subtotalRepuestos, 'Subtotal Repuestos del Proveedor:')}`
    : '';

  const totalesHtml = `<table class="srv-tot">
    <tr><td>Mano de Obra / Servicios</td><td class="r">${usdHtml(tot.subtotalManoObra)}</td></tr>
    <tr><td>Repuestos del Proveedor</td><td class="r">${usdHtml(tot.subtotalRepuestos)}</td></tr>
    <tr><td><b>Subtotal</b></td><td class="r">${usdHtml(tot.subtotal)}</td></tr>
    ${Number(servicio.alicuota_iva) > 0 ? `<tr><td>IVA (${escHtml(servicio.alicuota_iva)}%)</td><td class="r">${usdHtml(tot.ivaMonto)}</td></tr>` : ''}
    <tr class="grand"><td>TOTAL GENERAL</td><td class="r">${usdHtml(tot.totalConIva > 0 ? tot.totalConIva : Number(servicio.total) || 0)}</td></tr>
  </table>`;

  const notasHtml = [
    condicionesPago ? `<div><b>Condiciones de pago:</b> ${escHtml(condicionesPago)}</div>` : '',
    notaLimpia ? `<div><b>Observación / Nota:</b> ${escHtml(notaLimpia)}</div>` : '',
    servicio.observacion_revision ? `<div><b>Revisión Compras:</b> ${escHtml(servicio.observacion_revision)}</div>` : '',
  ].filter(Boolean).join('');

  const firmaHtml =
    firmaAutorizacion && firmaAutorizacion.imgDataUri
      ? `<div class="srv-firma">
          <img src="${firmaAutorizacion.imgDataUri}"${firmaAutorizacion.flip ? ' style="transform:scaleX(-1)"' : ''}/>
          <div class="line">${escHtml(firmaAutorizacion.cargoLabel || 'Aprobado por Director General')}</div>
          ${firmaAutorizacion.nombreFirmante ? `<div class="cap">${escHtml(firmaAutorizacion.nombreFirmante.toUpperCase())}</div>` : ''}
          ${firmaAutorizacion.fechaTexto ? `<div style="font-size:8.5pt;color:#64748B;margin-top:2px">Fecha aprobación: ${escHtml(firmaAutorizacion.fechaTexto)}</div>` : ''}
        </div>`
      : '';

  return `${metaHtml}${moHtml}${repHtml}${totalesHtml}${notasHtml ? `<div class="srv-nota">${notasHtml}</div>` : ''}${firmaHtml}`;
}
