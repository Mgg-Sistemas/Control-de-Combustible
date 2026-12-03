/**
 * Lógica pura para gestionar cuentas por cobrar de Alimentación / Comidas
 * y descuentos (a empresas, aliados o personas/contactos) directamente desde
 * Compras → Por cobrar, sin depender de que alguien envíe primero desde Cocina.
 */

export type TipoDescuentoCxc = 'usd' | 'pct';

export type DescuentoCxcInfo = {
  bruto: number;
  tipo: TipoDescuentoCxc;
  valor: number;
  descuentoUsd: number;
  neto: number;
  motivo: string | null;
  fecha?: string | null;
  aplicadoPor?: string | null;
};

export type ClaseContraparteAlimentacion =
  | 'empresa'
  | 'aliado'
  | 'contacto'
  | 'nomina'
  | 'sin_ficha';

export type AlimentacionItemCxc = {
  label: string;
  cant: number;
  precio: number | null;
  monto: number;
  seCobra: boolean;
};

export type AlimentacionCxcInfo = {
  clave: string;
  nombre: string;
  clase: ClaseContraparteAlimentacion;
  desde: string;
  hasta: string;
  comidas: number;
  bruto: number;
  items?: AlimentacionItemCxc[];
};

const RE_DESCUENTO = /\[DESCUENTO_CXC:\s*([^\]]+)\]/gi;
const RE_ALIMENTACION = /\[ALIMENTACION_CXC:\s*([^\]]+)\]/gi;

export const redondear2 = (n: number): number => {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.round(x * 100) / 100;
};

const limpiarValorTag = (v: string | null | undefined): string =>
  String(v ?? '')
    .replace(/[\[\]|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Calcula el descuento en USD y el neto a cobrar a partir de un monto bruto.
 * Acepta descuento fijo en USD ('usd') o porcentaje ('pct', 0 a 100).
 * Nunca devuelve descuento mayor al bruto ni neto negativo.
 */
export function calcularDescuentoCxc(
  brutoIn: number,
  tipo: TipoDescuentoCxc,
  valorIn: number,
): { bruto: number; descuentoUsd: number; neto: number; porcentajeReal: number } {
  const bruto = redondear2(Math.max(0, Number(brutoIn) || 0));
  const valor = Math.max(0, Number(valorIn) || 0);

  let descuentoUsd = 0;
  if (tipo === 'pct') {
    const pct = Math.min(100, valor);
    descuentoUsd = redondear2((bruto * pct) / 100);
  } else {
    descuentoUsd = redondear2(Math.min(bruto, valor));
  }
  if (descuentoUsd > bruto) descuentoUsd = bruto;

  const neto = redondear2(Math.max(0, bruto - descuentoUsd));
  const porcentajeReal = bruto > 0 ? redondear2((descuentoUsd / bruto) * 100) : 0;
  return { bruto, descuentoUsd, neto, porcentajeReal };
}

/** Extrae el descuento estructurado de `cuentas.nota`, o null si no tiene. */
export function extraerDescuentoDeNota(nota: string | null | undefined): DescuentoCxcInfo | null {
  if (!nota) return null;
  let lastMatch: RegExpExecArray | null = null;
  RE_DESCUENTO.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_DESCUENTO.exec(nota)) !== null) lastMatch = m;
  if (!lastMatch) return null;

  const partes = lastMatch[1].split('|').map((p) => p.trim());
  const map: Record<string, string> = {};
  for (const p of partes) {
    const idx = p.indexOf(':');
    if (idx <= 0) continue;
    const k = p.slice(0, idx).trim().toLowerCase();
    const v = p.slice(idx + 1).trim();
    map[k] = v;
  }

  const bruto = redondear2(Number(map.bruto) || 0);
  const tipo: TipoDescuentoCxc = map.tipo === 'pct' ? 'pct' : 'usd';
  const valor = redondear2(Number(map.valor) || 0);
  const descuentoUsd = redondear2(Number(map.descuento) || 0);
  const neto = redondear2(Number(map.neto) || Math.max(0, bruto - descuentoUsd));
  const motivo = map.motivo && map.motivo !== '—' ? map.motivo : null;
  const fecha = map.fecha && map.fecha !== '—' ? map.fecha : null;
  const aplicadoPor = map.por && map.por !== '—' ? map.por : null;

  if (descuentoUsd <= 0 && valor <= 0) return null;
  return { bruto, tipo, valor, descuentoUsd, neto, motivo, fecha, aplicadoPor };
}

/** Inserta o reemplaza `[DESCUENTO_CXC: ...]` en `nota`. Si `info` es null o 0, lo elimina. */
export function inyectarDescuentoEnNota(
  nota: string | null | undefined,
  info: DescuentoCxcInfo | null,
): string | null {
  const base = String(nota ?? '').replace(RE_DESCUENTO, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!info || info.descuentoUsd <= 0) {
    return base || null;
  }
  const tag =
    `[DESCUENTO_CXC: Bruto: ${redondear2(info.bruto).toFixed(2)}` +
    ` | Tipo: ${info.tipo}` +
    ` | Valor: ${redondear2(info.valor).toFixed(2)}` +
    ` | Descuento: ${redondear2(info.descuentoUsd).toFixed(2)}` +
    ` | Neto: ${redondear2(info.neto).toFixed(2)}` +
    ` | Motivo: ${limpiarValorTag(info.motivo) || '—'}` +
    ` | Fecha: ${limpiarValorTag(info.fecha) || '—'}` +
    ` | Por: ${limpiarValorTag(info.aplicadoPor) || '—'}]`;
  return base ? `${base}\n${tag}` : tag;
}

/** Extrae el metadato `[ALIMENTACION_CXC: ...]` de `cuentas.nota`, o null si no existe. */
export function extraerAlimentacionDeNota(nota: string | null | undefined): AlimentacionCxcInfo | null {
  if (!nota) return null;
  let lastMatch: RegExpExecArray | null = null;
  RE_ALIMENTACION.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_ALIMENTACION.exec(nota)) !== null) lastMatch = m;
  if (!lastMatch) return null;

  const partes = lastMatch[1].split('|').map((p) => p.trim());
  const map: Record<string, string> = {};
  for (const p of partes) {
    const idx = p.indexOf(':');
    if (idx <= 0) continue;
    const k = p.slice(0, idx).trim().toLowerCase();
    const v = p.slice(idx + 1).trim();
    map[k] = v;
  }

  const clave = map.clave || '';
  const nombre = map.nombre || '';
  const claseRaw = map.clase || 'empresa';
  const clase: ClaseContraparteAlimentacion =
    claseRaw === 'aliado' ||
    claseRaw === 'contacto' ||
    claseRaw === 'nomina' ||
    claseRaw === 'sin_ficha'
      ? claseRaw
      : 'empresa';
  const desde = map.desde || '';
  const hasta = map.hasta || '';
  const comidas = Math.max(0, Math.round(Number(map.comidas) || 0));
  const bruto = redondear2(Number(map.bruto) || 0);
  const items: AlimentacionItemCxc[] = [];
  if (map.items) {
    for (const rawIt of map.items.split(';')) {
      const cols = rawIt.split('~');
      if (cols.length < 4) continue;
      const label = cols[0].trim();
      if (!label) continue;
      const cant = Math.max(0, Math.round(Number(cols[1]) || 0));
      const precio = cols[2] === '-' || cols[2] === '' ? null : redondear2(Number(cols[2]) || 0);
      const monto = redondear2(Number(cols[3]) || 0);
      const seCobra = cols[4] !== '0';
      items.push({ label, cant, precio, monto, seCobra });
    }
  }

  if (!clave && !nombre) return null;
  return { clave, nombre, clase, desde, hasta, comidas, bruto, ...(items.length > 0 ? { items } : {}) };
}

/** Inserta o reemplaza `[ALIMENTACION_CXC: ...]` en `nota`. */
export function inyectarAlimentacionEnNota(
  nota: string | null | undefined,
  info: AlimentacionCxcInfo | null,
): string | null {
  const base = String(nota ?? '').replace(RE_ALIMENTACION, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!info) return base || null;
  const itemsStr = (info.items ?? [])
    .map((it) => {
      const lbl = limpiarValorTag(it.label).replace(/[~;]/g, ' ');
      const pr = it.precio === null ? '-' : redondear2(it.precio).toFixed(2);
      return `${lbl}~${Math.max(0, Math.round(it.cant))}~${pr}~${redondear2(it.monto).toFixed(2)}~${it.seCobra ? 1 : 0}`;
    })
    .join(';');
  const tag =
    `[ALIMENTACION_CXC: Clave: ${limpiarValorTag(info.clave)}` +
    ` | Nombre: ${limpiarValorTag(info.nombre)}` +
    ` | Clase: ${info.clase}` +
    ` | Desde: ${limpiarValorTag(info.desde)}` +
    ` | Hasta: ${limpiarValorTag(info.hasta)}` +
    ` | Comidas: ${Math.max(0, Math.round(info.comidas))}` +
    ` | Bruto: ${redondear2(info.bruto).toFixed(2)}` +
    (itemsStr ? ` | Items: ${itemsStr}` : '') +
    `]`;
  return base ? `${base}\n${tag}` : tag;
}

/** Devuelve líneas legibles del desglose de menú con o sin precio para recibos, PDF y WhatsApp. */
export function formatearDesgloseMenuTexto(
  nota: string | null | undefined,
  opts?: { incluirPrecio?: boolean },
): string[] {
  const meta = extraerAlimentacionDeNota(nota);
  if (!meta?.items || meta.items.length === 0) return [];
  const conPrecio = opts?.incluirPrecio !== false;
  return meta.items.map((it) => {
    if (!conPrecio) {
      return `${it.label}: ${it.cant} und${it.seCobra ? '' : ' (interno)'}`;
    }
    const pTxt = it.precio === null ? 'Sin precio' : `$${it.precio.toFixed(2)}`;
    const mTxt = it.precio === null ? '—' : `$${it.monto.toFixed(2)}`;
    return `${it.label}: ${it.cant} × ${pTxt} = ${mTxt}${it.seCobra ? '' : ' (interno)'}`;
  });
}

/** Limpia los tags internos de Alimentación y Descuento para mostrar la nota limpia al usuario. */
export function limpiarTagsCxcVisual(nota: string | null | undefined): string {
  if (!nota) return '';
  return String(nota)
    .replace(RE_DESCUENTO, '')
    .replace(RE_ALIMENTACION, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Indica si una cuenta por cobrar corresponde a Alimentación / Comidas. */
export function esCuentaAlimentacion(
  nota: string | null | undefined,
  concepto?: string | null,
): boolean {
  if (extraerAlimentacionDeNota(nota)) return true;
  const c = String(concepto ?? '').toLowerCase();
  return c.includes('alimentaci') || c.includes('comida') || c.includes('comedor');
}

/** Clave única lógica de período + entidad para evitar duplicar cobros de alimentación. */
export function claveAlimentacionPeriodo(clave: string, desde: string, hasta: string): string {
  return `${String(clave).trim()}__${String(desde).trim()}__${String(hasta).trim()}`;
}
