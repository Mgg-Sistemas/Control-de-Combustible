// Control de Retención de ISLR (Decreto 1808 SENIAT — Golden Touch y general).
//
// Reglas contables (14-dic-2026):
//  1. La retención de ISLR se calcula SIEMPRE sobre la BASE IMPONIBLE, nunca
//     sobre el IVA:
//       Base $100,00 + IVA 16% ($16,00) = Total Factura $116,00
//       Retención ISLR 2% sobre $100,00 = -$2,00
//       Neto a transferir al proveedor  = $114,00
//  2. Si no se pasa la base imponible explícita pero sí el total de factura y
//     la alícuota de IVA (ej. 16%), se despeja: Base = Total / (1 + IVA/100).
//  3. Cuando se marca «Es servicio (Retener ISLR)», por defecto selecciona el
//     concepto 004 (Ejecución de obras y prestaciones de servicios en general — 2%)
//     con porcentaje editable (1%, 3%, 5%, etc.).
//  4. Se guarda como metadato estructurado en `nota` / `note` para propagarse
//     sin fricción entre Solicitudes, Requerimientos, Servicios, Por Pagar y
//     Compras de Contado / Urgentes sin exigir migraciones destructivas.

export interface ConceptoIslr {
  codigo: string;
  nombre: string;
  pct: number;
}

/** Catálogo oficial de conceptos de retención ISLR (001 a 013). */
export const CONCEPTOS_ISLR: readonly ConceptoIslr[] = [
  { codigo: '001', nombre: 'Honorarios profesionales pagados a personas naturales residentes', pct: 0 },
  { codigo: '002', nombre: 'Honorarios profesionales pagados a personas jurídicas domiciliadas', pct: 5 },
  { codigo: '003', nombre: 'Comisiones mercantiles', pct: 5 },
  { codigo: '004', nombre: 'Ejecución de obras y prestaciones de servicios en general', pct: 2 },
  { codigo: '005', nombre: 'Arrendamiento de bienes inmuebles', pct: 5 },
  { codigo: '006', nombre: 'Fletes y transporte de carga', pct: 3 },
  { codigo: '007', nombre: 'Publicidad y propaganda comercial', pct: 5 },
  { codigo: '008', nombre: 'Suministro de combustible y lubricantes', pct: 1 },
  { codigo: '009', nombre: 'Intereses de capitales', pct: 5 },
  { codigo: '010', nombre: 'Primas de seguro y reaseguro', pct: 5 },
  { codigo: '011', nombre: 'Adquisición de fondo de comercio', pct: 5 },
  { codigo: '012', nombre: 'Ganancias fortuitas', pct: 34 },
  { codigo: '013', nombre: 'Gastos de transporte conformados por fletes', pct: 3 },
] as const;

export const CONCEPTO_ISLR_SERVICIO_DEFAULT = '004';
export const ISLR_PCT_SERVICIO_DEFAULT = 2;

export interface ConfigIslr {
  activo: boolean;
  codigo: string;        // ej. '004'
  pct: number;           // ej. 2 (editable)
  empresaPagadora?: string | null;
}

export interface DesgloseIslr {
  activo: boolean;
  codigo: string;
  conceptoNombre: string;
  pct: number;
  totalFacturaUsd: number;
  baseImponibleUsd: number;
  ivaUsd: number;
  retencionUsd: number;
  netoTransferirUsd: number;
  /** Equivalentes en Bs si se proveyó tasaBs o totalFacturaBs. */
  totalFacturaBs: number | null;
  retencionBs: number | null;
  netoTransferirBs: number | null;
}

const r2 = (v: number): number => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

export function buscarConceptoIslr(codigo?: string | null): ConceptoIslr | null {
  if (!codigo) return null;
  const clean = String(codigo).trim().padStart(3, '0');
  return CONCEPTOS_ISLR.find((c) => c.codigo === clean) ?? null;
}

export function etiquetaConceptoIslr(codigo?: string | null, pct?: number | null): string {
  const c = buscarConceptoIslr(codigo);
  const p = Number.isFinite(Number(pct)) ? Number(pct) : c?.pct ?? 0;
  if (c) return `${c.codigo} · ${c.nombre} — ${p}%`;
  return `Retención ISLR — ${p}%`;
}

/** Detecta si el nombre de una empresa corresponde a Golden Touch (agente de retención). */
export function esEmpresaGoldenTouch(nombreEmpresa?: string | null): boolean {
  const n = String(nombreEmpresa ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return n.includes('golden') && n.includes('touch');
}

/**
 * Calcula el desglose exacto de retención ISLR sobre la BASE IMPONIBLE.
 * - Si se pasa `baseImponibleUsd` (> 0), se usa esa base directamente.
 * - Si no, y `alicuotaIva` > 0, se despeja `base = totalFacturaUsd / (1 + alicuotaIva / 100)`.
 * - Si no hay IVA, `base = totalFacturaUsd`.
 * - Nunca descuenta ISLR sobre el IVA.
 */
export function calcularRetencionIslr(params: {
  totalFacturaUsd: number;
  baseImponibleUsd?: number | null;
  ivaUsd?: number | null;
  alicuotaIva?: number | null;
  pct: number;
  codigo?: string | null;
  activo?: boolean;
  tasaBs?: number | null;
  totalFacturaBs?: number | null;
}): DesgloseIslr {
  const totalFacturaUsd = r2(Math.max(0, Number(params.totalFacturaUsd) || 0));
  const pct = Math.max(0, Math.min(100, Number(params.pct) || 0));
  const activo = params.activo !== false && pct > 0 && totalFacturaUsd > 0;
  const concepto = buscarConceptoIslr(params.codigo) ?? buscarConceptoIslr(CONCEPTO_ISLR_SERVICIO_DEFAULT)!;

  let baseImponibleUsd: number;
  let ivaUsd: number;

  if (params.baseImponibleUsd != null && Number.isFinite(Number(params.baseImponibleUsd)) && Number(params.baseImponibleUsd) > 0) {
    baseImponibleUsd = r2(Math.min(totalFacturaUsd, Number(params.baseImponibleUsd)));
    ivaUsd = params.ivaUsd != null && Number.isFinite(Number(params.ivaUsd))
      ? r2(Math.max(0, Number(params.ivaUsd)))
      : r2(Math.max(0, totalFacturaUsd - baseImponibleUsd));
  } else if (params.alicuotaIva != null && Number(params.alicuotaIva) > 0) {
    const ali = Number(params.alicuotaIva);
    baseImponibleUsd = r2(totalFacturaUsd / (1 + ali / 100));
    ivaUsd = r2(Math.max(0, totalFacturaUsd - baseImponibleUsd));
  } else {
    baseImponibleUsd = totalFacturaUsd;
    ivaUsd = 0;
  }

  const retencionUsd = activo ? r2((baseImponibleUsd * pct) / 100) : 0;
  const netoTransferirUsd = r2(Math.max(0, totalFacturaUsd - retencionUsd));

  // Equivalentes en Bs (si hay tasa o monto fijo en Bs)
  const tasa = Number(params.tasaBs);
  const bsFijo = Number(params.totalFacturaBs);
  let totalFacturaBs: number | null = null;
  let retencionBs: number | null = null;
  let netoTransferirBs: number | null = null;

  if (Number.isFinite(bsFijo) && bsFijo > 0) {
    totalFacturaBs = r2(bsFijo);
    const proporcionRet = totalFacturaUsd > 0 ? retencionUsd / totalFacturaUsd : 0;
    retencionBs = activo ? r2(totalFacturaBs * proporcionRet) : 0;
    netoTransferirBs = r2(Math.max(0, totalFacturaBs - retencionBs));
  } else if (Number.isFinite(tasa) && tasa > 0) {
    totalFacturaBs = r2(totalFacturaUsd * tasa);
    retencionBs = activo ? r2(retencionUsd * tasa) : 0;
    netoTransferirBs = r2(Math.max(0, totalFacturaBs - retencionBs));
  }

  return {
    activo,
    codigo: concepto.codigo,
    conceptoNombre: concepto.nombre,
    pct,
    totalFacturaUsd,
    baseImponibleUsd,
    ivaUsd,
    retencionUsd,
    netoTransferirUsd,
    totalFacturaBs,
    retencionBs,
    netoTransferirBs,
  };
}

// ── Serialización en nota / note (compatible con las 4 tablas) ───────────────
// Formato compacto y legible:
//   [ISLR:2%|004|BASE:100.00|FAC:116.00]
// (BASE y FAC son opcionales; si están, permiten reconstruir el Total Factura
// original incluso cuando `cuenta.monto` guarda el neto a transferir o el total).

const ISLR_TAG_RE = /\[ISLR:([0-9]+(?:\.[0-9]+)?)%(?:\|(\d{3}))?(?:\|BASE:([0-9]+(?:\.[0-9]+)?))?(?:\|FAC:([0-9]+(?:\.[0-9]+)?))?\]/i;
export const ISLR_OFF_TAG = '[ISLR:OFF]';
const ISLR_OFF_RE = /\[ISLR:OFF\]/i;

export interface IslrMetaNota {
  activo: boolean;
  pct: number;
  codigo: string;
  baseImponibleUsd: number | null;
  totalFacturaUsd: number | null;
}

/** Indica si el usuario desactivó explícitamente la retención ISLR en este registro (`[ISLR:OFF]`). */
export function estaIslrDesactivadoEnNota(nota?: string | null): boolean {
  if (!nota) return false;
  return ISLR_OFF_RE.test(String(nota));
}

/** Lee el metadato de retención ISLR desde `nota` / `note`. */
export function leerIslrDeNota(nota?: string | null): IslrMetaNota | null {
  if (!nota) return null;
  if (estaIslrDesactivadoEnNota(nota)) return null;
  const m = String(nota).match(ISLR_TAG_RE);
  if (!m) return null;
  const pct = Number(m[1]);
  if (!Number.isFinite(pct) || pct <= 0) return null;
  const codigo = m[2] || CONCEPTO_ISLR_SERVICIO_DEFAULT;
  const baseImponibleUsd = m[3] != null ? r2(Number(m[3])) : null;
  const totalFacturaUsd = m[4] != null ? r2(Number(m[4])) : null;
  return { activo: true, pct, codigo, baseImponibleUsd, totalFacturaUsd };
}

/**
 * Resuelve la retención ISLR recorriendo una cadena de prioridad (ej. `[compra.note, cuenta.nota, req.observaciones]`).
 * Si un registro prioritario fue guardado explícitamente sin ISLR (`[ISLR:OFF]`), corta la cadena y devuelve `null`
 * para que una cuenta vieja o requerimiento de origen jamás resucite una retención eliminada por el usuario.
 */
export function resolverIslrEfectivoEnCadena(notas: readonly (string | null | undefined)[]): IslrMetaNota | null {
  for (const n of notas) {
    if (!n) continue;
    if (estaIslrDesactivadoEnNota(n)) return null;
    const meta = leerIslrDeNota(n);
    if (meta?.activo) return meta;
  }
  return null;
}

/** Quita la etiqueta técnica `[ISLR:...]` (y `[ISLR:OFF]`) para mostrar la nota limpia al usuario. */
export function limpiarTagIslrDeNota(nota?: string | null): string {
  if (!nota) return '';
  return String(nota)
    .replace(new RegExp(`\\s*${ISLR_TAG_RE.source}`, 'gi'), '')
    .replace(/\s*\[ISLR:OFF\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Inyecta, actualiza o elimina la etiqueta `[ISLR:...]` en `nota` / `note`
 * sin tocar el resto de metadatos ni texto libre.
 * Si se pasa `{ activo: false, explicito: true }`, guarda `[ISLR:OFF]` (oculto al usuario)
 * para impedir que registros secundarios (requerimiento origen o cuenta espejo) resuciten la retención.
 */
export function aplicarIslrEnNota(
  nota: string | null | undefined,
  cfg: {
    activo: boolean;
    explicito?: boolean;
    pct?: number | null;
    codigo?: string | null;
    baseImponibleUsd?: number | null;
    totalFacturaUsd?: number | null;
  } | null,
): string {
  const limpia = limpiarTagIslrDeNota(nota);
  if (!cfg || !cfg.activo) {
    if (cfg && cfg.explicito) {
      return limpia ? `${limpia}\n${ISLR_OFF_TAG}` : ISLR_OFF_TAG;
    }
    return limpia;
  }
  const pct = Number(cfg.pct ?? ISLR_PCT_SERVICIO_DEFAULT);
  if (!Number.isFinite(pct) || pct <= 0) {
    if (cfg.explicito) {
      return limpia ? `${limpia}\n${ISLR_OFF_TAG}` : ISLR_OFF_TAG;
    }
    return limpia;
  }
  const codigo = (cfg.codigo || CONCEPTO_ISLR_SERVICIO_DEFAULT).trim().padStart(3, '0');
  const partes = [`${pct}%`, codigo];
  if (cfg.baseImponibleUsd != null && Number.isFinite(Number(cfg.baseImponibleUsd)) && Number(cfg.baseImponibleUsd) > 0) {
    partes.push(`BASE:${r2(Number(cfg.baseImponibleUsd)).toFixed(2)}`);
  }
  if (cfg.totalFacturaUsd != null && Number.isFinite(Number(cfg.totalFacturaUsd)) && Number(cfg.totalFacturaUsd) > 0) {
    partes.push(`FAC:${r2(Number(cfg.totalFacturaUsd)).toFixed(2)}`);
  }
  const tag = `[ISLR:${partes.join('|')}]`;
  return limpia ? `${limpia}\n${tag}` : tag;
}

/**
 * Si la nota tiene una retención ISLR activa, actualiza su `BASE` y `FAC` cuando cambian
 * los ítems o el total de la compra/servicio; si no tiene ISLR activo, devuelve la nota sin cambios.
 */
export function actualizarMontosIslrEnNota(
  nota: string | null | undefined,
  baseImponibleUsd: number,
  totalFacturaUsd: number,
): string {
  const meta = leerIslrDeNota(nota);
  if (!meta || !meta.activo) return String(nota ?? '');
  return aplicarIslrEnNota(nota, {
    activo: true,
    pct: meta.pct,
    codigo: meta.codigo,
    baseImponibleUsd,
    totalFacturaUsd,
  });
}

/**
 * Resuelve el desglose ISLR de una cuenta/compra a partir de su `nota`, su `monto`
 * (que puede ser el total factura o el neto si ya se descontó) y su `alicuota_iva`.
 * Devuelve `null` si el registro no tiene retención ISLR activa.
 */
export function resolverDesgloseIslrCuenta(params: {
  nota?: string | null;
  montoCuentaUsd: number;
  alicuotaIva?: number | null;
  tasaBs?: number | null;
  totalBs?: number | null;
}): DesgloseIslr | null {
  const meta = leerIslrDeNota(params.nota);
  if (!meta || !meta.activo) return null;
  const totalFacturaUsd =
    meta.totalFacturaUsd != null && meta.totalFacturaUsd > 0
      ? meta.totalFacturaUsd
      : Number(params.montoCuentaUsd) || 0;
  return calcularRetencionIslr({
    totalFacturaUsd,
    baseImponibleUsd: meta.baseImponibleUsd,
    alicuotaIva: params.alicuotaIva,
    pct: meta.pct,
    codigo: meta.codigo,
    activo: true,
    tasaBs: params.tasaBs,
    totalFacturaBs: params.totalBs,
  });
}

/**
 * Saldo neto efectivo pendiente de transferir al proveedor.
 * Si una cuenta guarda el Total Factura en `monto` ($116) y tiene Retención ISLR ($2),
 * el neto total exigible al proveedor es $114. Si ya se abonaron $114, el saldo neto es $0.
 */
export function netoPendienteProveedor(params: {
  montoCuentaUsd: number;
  abonadoUsd?: number | null;
  desgloseIslr?: DesgloseIslr | null;
}): {
  objetivoTransferirUsd: number;
  saldoNetoUsd: number;
  saldadaConRetencion: boolean;
} {
  const monto = r2(Math.max(0, Number(params.montoCuentaUsd) || 0));
  const abonado = r2(Math.max(0, Number(params.abonadoUsd) || 0));
  const d = params.desgloseIslr;
  const objetivoTransferirUsd =
    d && d.activo ? d.netoTransferirUsd : monto;
  const saldoNetoUsd = r2(Math.max(0, objetivoTransferirUsd - abonado));
  const saldadaConRetencion = !!(d && d.activo && saldoNetoUsd <= 0.009);
  return { objetivoTransferirUsd, saldoNetoUsd, saldadaConRetencion };
}

const fmtNum = (v: number): string =>
  r2(v).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Líneas listas para WhatsApp / Tesorería (en $ y Bs si aplica). */
export function lineasTextoIslrTesoreria(
  d: DesgloseIslr,
  empresaRetenedora?: string | null,
): string[] {
  if (!d.activo) return [];
  const quien = esEmpresaGoldenTouch(empresaRetenedora)
    ? 'Golden Touch'
    : (empresaRetenedora?.trim() || 'Golden Touch');
  const out: string[] = [
    `• Total Factura: $${fmtNum(d.totalFacturaUsd)}`,
    `• Menos Retención ISLR (${d.pct}% sobre base $${fmtNum(d.baseImponibleUsd)}): -$${fmtNum(d.retencionUsd)} (retenido por ${quien})`,
  ];
  const bsTxt =
    d.netoTransferirBs != null && d.netoTransferirBs > 0
      ? ` (Bs. ${fmtNum(d.netoTransferirBs)})`
      : '';
  out.push(`• *NETO A TRANSFERIR AL PROVEEDOR: $${fmtNum(d.netoTransferirUsd)}*${bsTxt}`);
  return out;
}
