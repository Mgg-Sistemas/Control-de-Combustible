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
import {
  OPCIONES_COMIDA_COMO_ANTES,
  OPCIONES_COMIDA_COMPLETO,
  OpcionesComida,
} from './comidaReporteOpciones';

export type PestanaComida = 'hoy' | 'cobro' | 'reportes' | 'hielo_agua' | 'gestion';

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
    { key: 'hielo_agua', icon: '🧊', label: 'Hielo y agua' },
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

/** Compara las entregas totales de un día con el día anterior (Opción C). */
export function compararDiaComida(
  hoyTotal: number,
  ayerTotal: number | null | undefined,
): {
  delta: number;
  pct: number | null;
  direccion: 'sube' | 'baja' | 'igual';
  texto: string;
} | null {
  if (ayerTotal === null || ayerTotal === undefined || !Number.isFinite(ayerTotal)) return null;
  const h = Math.max(0, Math.round(Number(hoyTotal) || 0));
  const a = Math.max(0, Math.round(Number(ayerTotal) || 0));
  if (h === 0 && a === 0) return null;
  const delta = h - a;
  const pct = a > 0 ? Math.round((delta / a) * 100) : null;
  if (delta === 0) {
    return { delta: 0, pct: 0, direccion: 'igual', texto: '➖ Igual que ayer' };
  }
  if (delta > 0) {
    return {
      delta,
      pct,
      direccion: 'sube',
      texto: `📈 +${delta} vs. ayer${pct !== null ? ` (+${pct}%)` : ''}`,
    };
  }
  return {
    delta,
    pct,
    direccion: 'baja',
    texto: `📉 ${delta} vs. ayer${pct !== null ? ` (${pct}%)` : ''}`,
  };
}

/** Calcula la proporción (%) de cada turno de comida para las barras visuales (Opción C). */
export function proporcionesTurnosComida<T extends { key: string; label: string; color: string; icon: string }>(
  porTurno: Record<string, number>,
  turnos: readonly T[],
): (T & { cantidad: number; pct: number })[] {
  const suma = turnos.reduce((acc, t) => acc + Math.max(0, Number(porTurno[t.key]) || 0), 0);
  return turnos.map((t) => {
    const cantidad = Math.max(0, Number(porTurno[t.key]) || 0);
    const pct = suma > 0 ? Math.round((cantidad / suma) * 100) : 0;
    return { ...t, cantidad, pct };
  });
}

/** Agrupa entregas filtradas por fecha ISO ascendente para el gráfico diario del PDF (Opción E). */
export function resumenDiarioComida(params: {
  empresas: readonly EntregaEmpresa[];
  personas: readonly EntregaPersona[];
  precios?: PrecioComida[] | null;
  platoAPrecio?: PlatoAPrecio;
  optsPrecio?: OptsPrecioReporte;
}): { fecha: string; total: number; empresas: number; personas: number; monto: number }[] {
  const m = new Map<string, { fecha: string; total: number; empresas: number; personas: number; monto: number }>();
  const get = (iso: string) => {
    let cur = m.get(iso);
    if (!cur) {
      cur = { fecha: iso, total: 0, empresas: 0, personas: 0, monto: 0 };
      m.set(iso, cur);
    }
    return cur;
  };
  for (const r of params.empresas) {
    const f = String(r.meal_date ?? '').slice(0, 10);
    if (!f) continue;
    const qty = Number(r.delivered) || 0;
    if (!qty) continue;
    const cur = get(f);
    cur.empresas += qty;
    cur.total += qty;
    if (params.precios) {
      const mm = montoDeEmpresa(r, params.precios, params.platoAPrecio, params.optsPrecio);
      if (mm.conPrecio) cur.monto = r2(cur.monto + mm.monto);
    }
  }
  for (const r of params.personas) {
    const f = String(r.distribution_date ?? '').slice(0, 10);
    if (!f) continue;
    const qty = Number(r.meals) || 0;
    if (!qty) continue;
    const cur = get(f);
    cur.personas += qty;
    cur.total += qty;
    if (params.precios) {
      const mm = montoDePersona(r, params.precios, params.platoAPrecio, params.optsPrecio);
      if (mm.conPrecio) cur.monto = r2(cur.monto + mm.monto);
    }
  }
  return Array.from(m.values()).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

export type PlantillaReporteComidaId = 'empresas' | 'grupos_qr' | 'carnet' | 'auditoria';

export type PlantillaReporteComidaMeta = {
  id: PlantillaReporteComidaId;
  icon: string;
  label: string;
  descripcion: string;
};

export const PLANTILLAS_REPORTE_COMIDA: readonly PlantillaReporteComidaMeta[] = [
  {
    id: 'empresas',
    icon: '🏢',
    label: 'Cierre Empresas',
    descripcion: 'Solo empresas (QR) con resumen limpio y montos si aplica',
  },
  {
    id: 'grupos_qr',
    icon: '👥',
    label: 'Carnets Grupales',
    descripcion: 'Resumen enfocado en carnets grupales (QR grupal)',
  },
  {
    id: 'carnet',
    icon: '👤',
    label: 'Control Carnet',
    descripcion: 'Entregas individuales por carnet con cédula y encargado',
  },
  {
    id: 'auditoria',
    icon: '🧾',
    label: 'Auditoría Total',
    descripcion: 'Todo incluido + detalle entrega por entrega, hora y hielo/agua',
  },
];

export type ConfigPlantillaReporteComida = {
  conEmpresas: boolean;
  conPersonas: boolean;
  conGruposQr: boolean;
  conContactos: boolean;
  conHielo: boolean;
  conAgua: boolean;
  conMontoPorComida: boolean;
  conGraficoDiario: boolean;
  opciones: OpcionesComida;
};

/** Devuelve la configuración completa de una plantilla de 1 clic (Opción D). */
export function aplicarPlantillaReporteComida(
  id: PlantillaReporteComidaId,
  puedeVerMontos: boolean,
): ConfigPlantillaReporteComida {
  if (id === 'empresas') {
    return {
      conEmpresas: true,
      conPersonas: false,
      conGruposQr: false,
      conContactos: false,
      conHielo: false,
      conAgua: false,
      conMontoPorComida: puedeVerMontos,
      conGraficoDiario: true,
      opciones: {
        ...OPCIONES_COMIDA_COMPLETO,
        sinMontos: !puedeVerMontos,
        sinPersonas: true,
        sinDetalle: true,
        sinQuien: true,
        sinHora: true,
        sinNotas: true,
      },
    };
  }
  if (id === 'grupos_qr') {
    return {
      conEmpresas: false,
      conPersonas: false,
      conGruposQr: true,
      conContactos: false,
      conHielo: false,
      conAgua: false,
      conMontoPorComida: false,
      conGraficoDiario: false,
      opciones: {
        ...OPCIONES_COMIDA_COMO_ANTES,
        sinEmpresas: true,
        sinPersonas: true,
      },
    };
  }
  if (id === 'carnet') {
    return {
      conEmpresas: false,
      conPersonas: true,
      conGruposQr: false,
      conContactos: false,
      conHielo: false,
      conAgua: false,
      conMontoPorComida: false,
      conGraficoDiario: false,
      opciones: {
        ...OPCIONES_COMIDA_COMO_ANTES,
        sinEmpresas: true,
        sinCedula: false,
        sinEncargado: false,
      },
    };
  }
  // auditoria
  return {
    conEmpresas: true,
    conPersonas: true,
    conGruposQr: true,
    conContactos: true,
    conHielo: true,
    conAgua: true,
    conMontoPorComida: puedeVerMontos,
    conGraficoDiario: true,
    opciones: {
      ...OPCIONES_COMIDA_COMPLETO,
      sinMontos: !puedeVerMontos,
    },
  };
}

export type ClaveDesgloseHero =
  | 'empresas'
  | 'personas'
  | 'valor'
  | 'desayuno'
  | 'almuerzo'
  | 'lunch'
  | 'cena';

export type DesgloseHeroResumen = {
  clave: ClaveDesgloseHero;
  titulo: string;
  totalComidas: number;
  porEmpresa: number;
  porPersona: number;
  empresasUnicas: number;
  personasUnicas: number;
  totalUsd: number | null;
  usdEmpresas: number | null;
  usdPersonas: number | null;
  descuentoAplicadoUsd: number;
  sinPrecio: number;
  /** Top entidades (empresas o personas) para mostrar en el desglose rápido. */
  top: { nombre: string; cantidad: number }[];
  /** Desglose por tipo de comida (usado en Empresas, Personas y Valor estimado). */
  porTipo: { key: string; label: string; cantidad: number; usd: number | null }[];
};

const ETIQ_TIPO_HERO: Record<string, string> = {
  desayuno: '🌅 Desayuno',
  almuerzo: '🍽️ Almuerzo',
  lunch: '🥪 Lunch',
  cena: '🌙 Cena',
  otros: '🧾 Otros (Hielo/Agua/etc.)',
};

const ORDEN_TIPO_HERO = ['desayuno', 'almuerzo', 'lunch', 'cena', 'otros'] as const;

/**
 * Calcula al instante el desglose resumido al tocar cualquier botón interactivo
 * de la tarjeta principal (🏢 Empresas, 👤 Personas, Valor estimado $ o un turno).
 */
export function calcularDesgloseHeroComida(params: {
  clave: ClaveDesgloseHero;
  empresas: readonly EntregaEmpresa[];
  personas: readonly EntregaPersona[];
  precios?: PrecioComida[] | null;
  platoAPrecio?: PlatoAPrecio;
  descuentos?: readonly DescuentoComida[] | null;
  conDescuentos?: boolean;
  encargadoPorContacto?: Map<string, string | null> | null;
  encargadoPorEmpleado?: Map<string, string | null> | null;
}): DesgloseHeroResumen {
  const {
    clave,
    empresas,
    personas,
    precios,
    platoAPrecio,
    descuentos,
    conDescuentos = true,
    encargadoPorContacto,
    encargadoPorEmpleado,
  } = params;

  const esTurno = clave === 'desayuno' || clave === 'almuerzo' || clave === 'lunch' || clave === 'cena';
  const emps = clave === 'personas'
    ? []
    : esTurno
      ? empresas.filter((r) => String(r.meal_type ?? '') === clave)
      : empresas;
  const pers = clave === 'empresas'
    ? []
    : esTurno
      ? personas.filter((r) => String(r.meal_type ?? '') === clave)
      : personas;

  const empMap = new Map<string, { nombre: string; cantidad: number }>();
  const perMap = new Map<string, { nombre: string; cantidad: number }>();
  const tipoCant: Record<string, number> = {};
  const tipoUsd: Record<string, number> = {};

  const descAct = descuentosEfectivos(descuentos, conDescuentos);
  const opts: OptsPrecioReporte | undefined =
    descAct.length || encargadoPorContacto?.size || encargadoPorEmpleado?.size
      ? { descuentos: descAct, encargadoPorContacto, encargadoPorEmpleado }
      : undefined;

  let porEmpresa = 0;
  let porPersona = 0;
  let usdEmpresas = 0;
  let usdPersonas = 0;
  let sinPrecio = 0;

  for (const r of emps) {
    const qty = Math.max(0, Number(r.delivered) || 0);
    if (!qty) continue;
    porEmpresa += qty;
    const k = String(r.company_id ?? r.company_name ?? 'Sin empresa');
    const prev = empMap.get(k) ?? { nombre: String(r.company_name ?? 'Sin empresa'), cantidad: 0 };
    prev.cantidad += qty;
    empMap.set(k, prev);
    const mt = String(r.meal_type || 'otros');
    tipoCant[mt] = (tipoCant[mt] || 0) + qty;
    if (precios) {
      const m = montoDeEmpresa(r, precios, platoAPrecio, opts);
      if (m.conPrecio) {
        usdEmpresas = r2(usdEmpresas + m.monto);
        tipoUsd[mt] = r2((tipoUsd[mt] || 0) + m.monto);
      } else {
        sinPrecio += Math.floor(qty);
      }
    }
  }

  for (const r of pers) {
    const qty = Math.max(0, Number(r.meals) || 0);
    if (!qty) continue;
    porPersona += qty;
    const k = String(r.contacto_id ?? r.employee_id ?? r.cedula ?? r.employee_name ?? 'Sin nombre');
    const prev = perMap.get(k) ?? { nombre: String(r.employee_name ?? 'Sin nombre'), cantidad: 0 };
    prev.cantidad += qty;
    perMap.set(k, prev);
    const mt = String(r.meal_type || 'otros');
    tipoCant[mt] = (tipoCant[mt] || 0) + qty;
    if (precios) {
      const m = montoDePersona(r, precios, platoAPrecio, opts);
      if (m.conPrecio) {
        usdPersonas = r2(usdPersonas + m.monto);
        tipoUsd[mt] = r2((tipoUsd[mt] || 0) + m.monto);
      } else {
        sinPrecio += Math.floor(qty);
      }
    }
  }

  const totalUsd = precios ? r2(usdEmpresas + usdPersonas) : null;
  let descuentoAplicadoUsd = 0;
  if (precios && conDescuentos && descAct.length > 0) {
    const sinDesc = calcularValorEntregasComida({
      empresas: emps,
      personas: pers,
      precios,
      platoAPrecio,
      descuentos,
      conDescuentos: false,
      encargadoPorContacto,
      encargadoPorEmpleado,
    });
    descuentoAplicadoUsd = Math.max(0, r2(sinDesc.totalUsd - (totalUsd ?? 0)));
  }

  const topFuente = clave === 'personas' ? Array.from(perMap.values()) : Array.from(empMap.values());
  const top = topFuente
    .sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, 'es'))
    .slice(0, 5);

  const porTipo = ORDEN_TIPO_HERO
    .filter((k) => (tipoCant[k] || 0) > 0)
    .map((k) => ({
      key: k,
      label: ETIQ_TIPO_HERO[k] ?? k,
      cantidad: tipoCant[k] || 0,
      usd: precios ? r2(tipoUsd[k] || 0) : null,
    }));

  const titulo =
    clave === 'empresas'
      ? '🏢 Desglose por Empresas (QR)'
      : clave === 'personas'
        ? '👤 Desglose por Carnet / Contactos'
        : clave === 'valor'
          ? '💵 Desglose del Valor Estimado'
          : `Desglose de ${ETIQ_TIPO_HERO[clave] ?? clave}`;

  return {
    clave,
    titulo,
    totalComidas: porEmpresa + porPersona,
    porEmpresa,
    porPersona,
    empresasUnicas: empMap.size,
    personasUnicas: perMap.size,
    totalUsd,
    usdEmpresas: precios ? usdEmpresas : null,
    usdPersonas: precios ? usdPersonas : null,
    descuentoAplicadoUsd,
    sinPrecio,
    top,
    porTipo,
  };
}
