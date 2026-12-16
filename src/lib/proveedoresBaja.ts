// Lógica pura para validación de dependencias, baja lógica y reasignación/fusión de proveedores (16-dic-2026)
import { norm, cmpText } from './text';
import type { Supplier } from '../types/database';

export interface DependenciasProveedor {
  purchase_orders: number;
  direct_purchases: number;
  cuentas: number;
  inventory_requirements: number;
  servicios: number;
  hose_services: number;
  contactos: number;
  total: number;
}

export const TABLAS_CON_SUPPLIER_ID = [
  'purchase_orders',
  'direct_purchases',
  'cuentas',
  'inventory_requirements',
  'servicios',
  'hose_services',
  'contactos',
] as const;

export type TablaSupplierId = (typeof TABLAS_CON_SUPPLIER_ID)[number];

/** Indica si un proveedor está activo (compatible con registros sin campo `active` explícito). */
export function esProveedorActivo(s: Pick<Supplier, 'active'> | { active?: boolean | null } | null | undefined): boolean {
  return s?.active !== false;
}

/** Construye el objeto de dependencias normalizado y con total acumulado. */
export function crearDependenciasProveedor(
  parcial: Partial<Omit<DependenciasProveedor, 'total'>>,
): DependenciasProveedor {
  const purchase_orders = Math.max(0, Number(parcial.purchase_orders) || 0);
  const direct_purchases = Math.max(0, Number(parcial.direct_purchases) || 0);
  const cuentas = Math.max(0, Number(parcial.cuentas) || 0);
  const inventory_requirements = Math.max(0, Number(parcial.inventory_requirements) || 0);
  const servicios = Math.max(0, Number(parcial.servicios) || 0);
  const hose_services = Math.max(0, Number(parcial.hose_services) || 0);
  const contactos = Math.max(0, Number(parcial.contactos) || 0);
  const total =
    purchase_orders +
    direct_purchases +
    cuentas +
    inventory_requirements +
    servicios +
    hose_services +
    contactos;
  return {
    purchase_orders,
    direct_purchases,
    cuentas,
    inventory_requirements,
    servicios,
    hose_services,
    contactos,
    total,
  };
}

/** Describe en español las dependencias encontradas para un proveedor. */
export function resumirDependenciasProveedor(deps: DependenciasProveedor): {
  partes: string[];
  mensaje: string;
} {
  const partes: string[] = [];
  if (deps.purchase_orders > 0) {
    partes.push(`${deps.purchase_orders} orden(es) de compra`);
  }
  if (deps.direct_purchases > 0) {
    partes.push(`${deps.direct_purchases} compra(s) de contado`);
  }
  if (deps.cuentas > 0) {
    partes.push(`${deps.cuentas} cuenta(s) por pagar/cobrar`);
  }
  if (deps.inventory_requirements > 0) {
    partes.push(`${deps.inventory_requirements} requerimiento(s)`);
  }
  if (deps.servicios > 0) {
    partes.push(`${deps.servicios} servicio(s)`);
  }
  if (deps.hose_services > 0) {
    partes.push(`${deps.hose_services} servicio(s) de mangueras`);
  }
  if (deps.contactos > 0) {
    partes.push(`${deps.contactos} contacto(s)`);
  }
  if (partes.length === 0) {
    return {
      partes: [],
      mensaje: 'Este proveedor no tiene registros vinculados.',
    };
  }
  const lista =
    partes.length === 1
      ? partes[0]
      : `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
  return {
    partes,
    mensaje: `Este proveedor tiene ${lista} asociada(s) y no puede borrarse directamente para no perder el historial.`,
  };
}

/** Traduce errores crudos de PostgreSQL (foreign key 23503) a español claro para el usuario. */
export function formatearErrorFkProveedor(
  errorMsg: string | null | undefined,
  proveedorNombre?: string | null,
  deps?: DependenciasProveedor | null,
): string {
  const raw = String(errorMsg ?? '').trim();
  const nombre = String(proveedorNombre ?? '').trim() || 'Este proveedor';
  if (deps && deps.total > 0) {
    return resumirDependenciasProveedor(deps).mensaje;
  }
  if (/purchase_orders_supplier_id_fkey/i.test(raw)) {
    return `«${nombre}» tiene órdenes de compra asociadas y no puede borrarse directamente. Puedes desactivarlo para ocultarlo o reasignar sus registros a otro proveedor.`;
  }
  if (/direct_purchases/i.test(raw) && /foreign key|23503/i.test(raw)) {
    return `«${nombre}» tiene compras de contado asociadas y no puede borrarse directamente. Puedes desactivarlo o reasignar sus registros a otro proveedor.`;
  }
  if (/cuentas/i.test(raw) && /foreign key|23503/i.test(raw)) {
    return `«${nombre}» tiene cuentas por pagar asociadas y no puede borrarse directamente. Puedes desactivarlo o reasignar sus registros a otro proveedor.`;
  }
  if (/inventory_requirements/i.test(raw) && /foreign key|23503/i.test(raw)) {
    return `«${nombre}» tiene requerimientos asociados y no puede borrarse directamente. Puedes desactivarlo o reasignar sus registros a otro proveedor.`;
  }
  if (/violates foreign key constraint|23503|still referenced from table/i.test(raw)) {
    return `«${nombre}» tiene registros históricos asociados en Compras y no puede borrarse directamente. Puedes desactivarlo para ocultarlo o reasignar sus registros a otro proveedor.`;
  }
  return raw || `No se pudo completar la operación sobre «${nombre}».`;
}

/** Filtra posibles proveedores destino activos para reasignación/fusión, excluyendo el origen. */
export function filtrarProveedoresDestino<
  T extends Pick<Supplier, 'id' | 'name'> & { active?: boolean | null; rif?: string | null; nombre_comercial?: string | null },
>(suppliers: readonly T[], origenId: string, query?: string | null): T[] {
  const qNorm = norm(String(query ?? '').trim());
  return (suppliers ?? [])
    .filter((s) => s.id !== origenId && esProveedorActivo(s))
    .filter((s) => {
      if (!qNorm) return true;
      const hay = norm(`${s.name ?? ''} ${s.nombre_comercial ?? ''} ${s.rif ?? ''}`);
      return qNorm.split(/\s+/).filter(Boolean).every((p) => hay.includes(p));
    })
    .slice()
    .sort((a, b) => cmpText(a.name, b.name));
}
