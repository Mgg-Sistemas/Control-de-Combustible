// Helpers puros de visualización, pestañas, búsqueda y valor estimado del día
// para el módulo Distribución de Comida (23-dic-2026).
// Sin React ni Supabase para probarlos directo en Node.

import { DescuentoComida, PrecioComida } from './cobroComidas';
import {
  EntregaEmpresa,
  EntregaPersona,
  OptsPrecioReporte,
  PlatoAPrecio,
  montoDeEmpresa,
  montoDePersona,
} from './comidaReporte';

export type PestanaComida = 'hoy' | 'cobro' | 'reportes' | 'gestion';

export type DefinicionPestanaComida = {
  key: PestanaComida;
  icon: string;
  label: string;
};

/** Pestañas visibles del módulo según permisos del usuario. */
export function pestanasComidaDisponibles(opts: { canCobro: boolean }): DefinicionPestanaComida[] {
  const base: DefinicionPestanaComida[] = [
    { key: 'hoy', icon: '📅', label: 'Hoy' },
  ];
  if (opts.canCobro) {
    base.push({ key: 'cobro', icon: '💵', label: 'Cobro y precios' });
  }
  base.push(
    { key: 'reportes', icon: '📊', label: 'Reportes' },
    { key: 'gestion', icon: '🛠️', label: 'Gestión y QR' },
  );
  return base;
}

/** Normaliza texto para búsqueda rápida insensible a acentos y mayúsculas. */
export function normalizarBusquedaComida(v: unknown): string {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Filtra una lista por texto libre evaluando uno o varios campos. */
export function filtrarListaComidaPorTexto<T>(
  items: readonly T[],
  consulta: string,
  campos: (item: T) => readonly (string | null | undefined)[],
): T[] {
  const q = normalizarBusquedaComida(consulta);
  if (!q) return [...items];
  return items.filter((it) =>
    campos(it).some((c) => normalizarBusquedaComida(c).includes(q)),
  );
}

/** Devuelve los descuentos activos solo si el interruptor «Con descuentos» está encendido. */
export function descuentosEfectivos(
  descuentos: readonly DescuentoComida[] | null | undefined,
  conDescuentos: boolean,
): DescuentoComida[] {
  if (!conDescuentos || !descuentos?.length) return [];
  return [...descuentos];
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Calcula el valor total en USD de las entregas (empresa + persona) usando exactamente
 * las mismas reglas de `comidaReporte.ts` (`montoDeEmpresa` / `montoDePersona`).
 * Permite alternar entre precio con descuentos y precio fijo sin descuentos.
 */
export function calcularValorEntregasComida(params: {
  empresas: readonly EntregaEmpresa[];
  personas: readonly EntregaPersona[];
  precios: PrecioComida[] | null | undefined;
  platoAPrecio?: PlatoAPrecio;
  descuentos?: readonly DescuentoComida[] | null;
  conDescuentos?: boolean;
  encargadoPorContacto?: Map<string, string | null> | null;
  encargadoPorEmpleado?: Map<string, string | null> | null;
}): {
  totalUsd: number;
  sinPrecio: number;
  descuentoAplicadoUsd: number;
} {
  const {
    empresas,
    personas,
    precios,
    platoAPrecio,
    descuentos,
    conDescuentos = true,
    encargadoPorContacto,
    encargadoPorEmpleado,
  } = params;
  if (!precios) return { totalUsd: 0, sinPrecio: 0, descuentoAplicadoUsd: 0 };

  const descAct = descuentosEfectivos(descuentos, conDescuentos);
  const optsCon: OptsPrecioReporte | undefined =
    descAct.length || encargadoPorContacto?.size || encargadoPorEmpleado?.size
      ? { descuentos: descAct, encargadoPorContacto, encargadoPorEmpleado }
      : undefined;

  const sumar = (opts?: OptsPrecioReporte) => {
    let totalUsd = 0;
    let sinPrecio = 0;
    for (const r of empresas) {
      const m = montoDeEmpresa(r, precios, platoAPrecio, opts);
      if (m.conPrecio) totalUsd = r2(totalUsd + m.monto);
      else sinPrecio += Math.floor(Number(r.delivered) || 0);
    }
    for (const r of personas) {
      const m = montoDePersona(r, precios, platoAPrecio, opts);
      if (m.conPrecio) totalUsd = r2(totalUsd + m.monto);
      else sinPrecio += Math.floor(Number(r.meals) || 0);
    }
    return { totalUsd, sinPrecio };
  };

  const res = sumar(optsCon);
  let descuentoAplicadoUsd = 0;
  if (conDescuentos && descAct.length > 0) {
    const optsSin: OptsPrecioReporte | undefined =
      encargadoPorContacto?.size || encargadoPorEmpleado?.size
        ? { descuentos: [], encargadoPorContacto, encargadoPorEmpleado }
        : undefined;
    const sinDesc = sumar(optsSin);
    descuentoAplicadoUsd = Math.max(0, r2(sinDesc.totalUsd - res.totalUsd));
  }

  return {
    totalUsd: res.totalUsd,
    sinPrecio: res.sinPrecio,
    descuentoAplicadoUsd,
  };
}
