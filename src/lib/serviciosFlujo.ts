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
import type { EstadoFlujoServicio, ServicioRecord } from '../types/database';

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
