// 📑 RESUMEN DE OC Y SV (Órdenes de Compra y Servicios) — Fiscal en Bs (Neto + IVA + Retención + Factura).
// Lógica 100% pura (sin React ni Supabase) para probarla directo en Node.

export type TipoResumenOcSv = 'OC' | 'REQ' | 'CD' | 'SV';
export type EstadoFacturaOcSv = 'con_factura' | 'sin_factura' | 'justificada';
export type CondicionPagoOcSv = 'contado' | 'credito' | 'no_definida';
export type CategoriaStatusOcSv =
  | 'pagada'
  | 'abonada'
  | 'por_pagar'
  | 'esperando_aprobacion'
  | 'aprobada'
  | 'en_revision'
  | 'recibida';

export interface MaterialResumenOcSv {
  nombre: string;
  cantidad: number;
  unidad?: string | null;
  subtotalUsd?: number;
}

export interface FilaResumenOcSv {
  id: string;
  tipo: TipoResumenOcSv;
  /** Código OC o SV (prioriza SRV-####, CD-####, OC-...; evita REQ-#### cuando hay orden/servicio). */
  codigo: string;
  /** Referencia de requerimiento origen si difiere de `codigo` (opcional, solo informativo). */
  codigoOrigen?: string | null;
  fecha: string; // YYYY-MM-DD (emisión / registro)
  fechaPago: string | null; // YYYY-MM-DD (fecha en que se realizó el pago)
  empresaId?: string | null;
  empresaNombre: string;
  proveedor: string;
  proveedorRif?: string | null;
  condicionPago: CondicionPagoOcSv;
  statusCategoria: CategoriaStatusOcSv;
  /** Ej: "Aprobada · De contado", "Por pagar · A crédito", "Pagada · De contado". */
  statusLabel: string;
  estadoFactura: EstadoFacturaOcSv;
  numeroFactura?: string | null;
  facturaMotivo?: string | null;
  /** Retención ISLR aplicada (Sí / No). */
  tieneRetencion: boolean;
  retencionPct?: number | null;
  retencionBs?: number | null;
  retencionUsd?: number | null;
  /** Impuestos y montos separados (en Bs como moneda principal y USD opcional). */
  llevaIva: boolean;
  alicuotaIva: number;
  /** Etiqueta general del impuesto aplicado (ej. "IVA 16%", "IGTF 3%", "Sin impuestos"). */
  impuestoLabel?: string;
  netoBs: number;
  ivaBs: number;
  totalBs: number;
  netoUsd: number;
  ivaUsd: number;
  totalUsd: number;
  /** Alias de compatibilidad para código existente */
  montoUsd: number;
  montoBs: number;
  abonadoUsd: number;
  saldoUsd: number;
  materiales: MaterialResumenOcSv[];
}

export type OrdenResumenOcSv = 'codigo' | 'fecha';

export interface FiltrosResumenOcSv {
  desde?: string;
  hasta?: string;
  empresaId?: string;
  tipoFiltro: 'todas' | 'oc' | 'sv';
  statusFiltro: 'todos' | 'aprobadas' | 'contado' | 'credito' | 'por_pagar' | 'pagadas' | 'en_revision';
  facturaFiltro: 'todas' | EstadoFacturaOcSv;
  retencionFiltro?: 'todas' | 'si' | 'no';
  busqueda?: string;
  /** Por defecto 'codigo' (orden numérico natural OC-2026-0001, 0002, ...). */
  ordenarPor?: OrdenResumenOcSv;
}

export type ColumnaResumenOcSv =
  | 'codigo'
  | 'fechaPago'
  | 'proveedor'
  | 'rif'
  | 'materiales'
  | 'brutoBs'
  | 'impuestosBs'
  | 'netoBs'
  | 'brutoUsd'
  | 'impuestosUsd'
  | 'netoUsd'
  | 'retencion'
  | 'factura'
  | 'status';

export const COLUMN_ORDER_STORAGE_KEY_OC_SV = 'resumenOcSv.columnOrder.v1';

/** Orden por defecto: Status al final (después de Factura). */
export const COLUMNAS_RESUMEN_OC_SV_DEFECTO: readonly ColumnaResumenOcSv[] = [
  'codigo',
  'fechaPago',
  'proveedor',
  'rif',
  'materiales',
  'brutoBs',
  'impuestosBs',
  'netoBs',
  'brutoUsd',
  'impuestosUsd',
  'netoUsd',
  'retencion',
  'factura',
  'status',
];

export const META_COLUMNAS_RESUMEN_OC_SV: Record<
  ColumnaResumenOcSv,
  {
    label: string;
    shortLabel: string;
    align: 'left' | 'center' | 'right';
    pdfWidth?: string;
    opcional?: 'materiales' | 'usd';
  }
> = {
  codigo: { label: 'Código OC - SV', shortLabel: 'Código OC - SV', align: 'left', pdfWidth: '88px' },
  fechaPago: { label: 'Fecha de pago', shortLabel: 'Fecha pago', align: 'center', pdfWidth: '68px' },
  proveedor: { label: 'Nombre proveedor', shortLabel: 'Proveedor', align: 'left' },
  rif: { label: 'RIF - CI', shortLabel: 'RIF - CI', align: 'center', pdfWidth: '88px' },
  materiales: { label: 'Materiales / Detalle', shortLabel: 'Materiales', align: 'left', opcional: 'materiales' },
  brutoBs: { label: 'Monto Bruto (Bs)', shortLabel: 'Bruto (Bs)', align: 'right', pdfWidth: '88px' },
  impuestosBs: { label: 'Impuestos (Bs)', shortLabel: 'Impuestos (Bs)', align: 'right', pdfWidth: '88px' },
  netoBs: { label: 'Monto Neto (Bs)', shortLabel: 'Neto (Bs)', align: 'right', pdfWidth: '92px' },
  brutoUsd: { label: 'Monto Bruto ($)', shortLabel: 'Bruto ($)', align: 'right', pdfWidth: '68px', opcional: 'usd' },
  impuestosUsd: { label: 'Impuestos ($)', shortLabel: 'Imp. ($)', align: 'right', pdfWidth: '64px', opcional: 'usd' },
  netoUsd: { label: 'Monto Neto ($)', shortLabel: 'Neto ($)', align: 'right', pdfWidth: '68px', opcional: 'usd' },
  retencion: { label: 'Retención', shortLabel: 'Retención', align: 'center', pdfWidth: '64px' },
  factura: { label: 'Factura', shortLabel: 'Factura', align: 'center', pdfWidth: '74px' },
  status: { label: 'Status', shortLabel: 'Status', align: 'center', pdfWidth: '112px' },
};

const SET_COLUMNAS_OC_SV = new Set<string>(COLUMNAS_RESUMEN_OC_SV_DEFECTO);

/** Normaliza un orden guardado (descarta inválidas, evita duplicados y completa columnas faltantes). */
export function normalizarOrdenColumnasOcSv(raw: unknown): ColumnaResumenOcSv[] {
  const out: ColumnaResumenOcSv[] = [];
  const vistas = new Set<ColumnaResumenOcSv>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && SET_COLUMNAS_OC_SV.has(item)) {
        const key = item as ColumnaResumenOcSv;
        if (!vistas.has(key)) {
          vistas.add(key);
          out.push(key);
        }
      }
    }
  }
  for (const def of COLUMNAS_RESUMEN_OC_SV_DEFECTO) {
    if (!vistas.has(def)) {
      vistas.add(def);
      out.push(def);
    }
  }
  return out;
}

/** Devuelve únicamente las columnas activas/visibles respetando el orden personalizado. */
export function columnasVisiblesResumenOcSv(
  orden: ReadonlyArray<ColumnaResumenOcSv> | undefined,
  op: { incluirMateriales?: boolean; incluirUsd?: boolean },
): ColumnaResumenOcSv[] {
  const norm = normalizarOrdenColumnasOcSv(orden);
  return norm.filter((k) => {
    if (k === 'materiales' && !op.incluirMateriales) return false;
    if ((k === 'brutoUsd' || k === 'impuestosUsd' || k === 'netoUsd') && !op.incluirUsd) return false;
    return true;
  });
}

/** Mueve una columna arrastrada (`origen`) a la posición de `destino`. */
export function moverColumnaResumenOcSv(
  orden: ReadonlyArray<ColumnaResumenOcSv>,
  origen: ColumnaResumenOcSv,
  destino: ColumnaResumenOcSv,
): ColumnaResumenOcSv[] {
  const norm = normalizarOrdenColumnasOcSv(orden);
  if (origen === destino) return norm;
  const fromIdx = norm.indexOf(origen);
  const toIdx = norm.indexOf(destino);
  if (fromIdx < 0 || toIdx < 0) return norm;
  const next = [...norm];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

/** Desplaza una columna visible un puesto hacia la izquierda (-1) o derecha (+1) respecto a sus vecinas visibles. */
export function desplazarColumnaResumenOcSv(
  ordenCompleto: ReadonlyArray<ColumnaResumenOcSv>,
  ordenVisibles: ReadonlyArray<ColumnaResumenOcSv>,
  clave: ColumnaResumenOcSv,
  delta: -1 | 1,
): ColumnaResumenOcSv[] {
  const visIdx = ordenVisibles.indexOf(clave);
  const targetIdx = visIdx + delta;
  if (visIdx < 0 || targetIdx < 0 || targetIdx >= ordenVisibles.length) {
    return normalizarOrdenColumnasOcSv(ordenCompleto);
  }
  return moverColumnaResumenOcSv(ordenCompleto, clave, ordenVisibles[targetIdx]);
}

export interface OpcionesSalidaResumenOcSv {
  /** Por defecto false: solo muestra montos. Al activar agrega materiales/renglones. */
  incluirMateriales: boolean;
  /** Por defecto false: el interés principal es en Bolívares (Bs). Al activar añade columnas en $ USD. */
  incluirUsd: boolean;
  /** Alias opcional legado (ignorado en favor de Bs siempre visible). */
  incluirBs?: boolean;
  /** Orden personalizado de columnas (drag & drop). */
  ordenColumnas?: ReadonlyArray<ColumnaResumenOcSv>;
  /** Orden de las filas al imprimir/exportar (por defecto 'codigo': orden numérico de OC / SV). */
  ordenarPor?: OrdenResumenOcSv;
  periodoLabel: string;
  empresaLabel: string;
  filtrosTexto?: string;
  tasaBcv?: number | null;
  logoDataUri?: string | null;
}

export interface TotalesResumenOcSv {
  total: number;
  totalNetoBs: number;
  totalIvaBs: number;
  totalBs: number;
  totalNetoUsd: number;
  totalIvaUsd: number;
  totalUsd: number;
  totalRetencionBs: number;
  ocCount: number;
  ocBs: number;
  ocUsd: number;
  svCount: number;
  svBs: number;
  svUsd: number;
  conFacturaCount: number;
  conFacturaBs: number;
  conFacturaUsd: number;
  sinFacturaCount: number;
  sinFacturaBs: number;
  sinFacturaUsd: number;
  justificadaCount: number;
  justificadaBs: number;
  justificadaUsd: number;
  conRetencionCount: number;
}

export const FILTROS_RESUMEN_OC_SV_DEFECTO: FiltrosResumenOcSv = {
  desde: '',
  hasta: '',
  empresaId: 'todas',
  tipoFiltro: 'todas',
  statusFiltro: 'todos',
  facturaFiltro: 'todas',
  retencionFiltro: 'todas',
  busqueda: '',
  ordenarPor: 'codigo',
};

/** Compara códigos de orden en orden numérico natural: OC-2026-0001..0304 -> CD- -> SRV- -> REQ-. */
export function compararCodigoOcSv(a?: string | null, b?: string | null): number {
  const parse = (raw?: string | null) => {
    const s = String(raw ?? '').trim().toUpperCase();
    const mOcYr = /^OC-(\d{4})-(\d+)$/.exec(s);
    if (mOcYr) return { rank: 0, yr: Number(mOcYr[1]), num: Number(mOcYr[2]), raw: s };
    const mOc = /^OC-(\d+)$/.exec(s);
    if (mOc) return { rank: 0, yr: 0, num: Number(mOc[1]), raw: s };
    if (s.startsWith('OC-')) return { rank: 0, yr: 9999, num: 999999999, raw: s };
    const mCd = /^CD-(\d+)$/.exec(s);
    if (mCd) return { rank: 1, yr: 0, num: Number(mCd[1]), raw: s };
    const mSrv = /^(?:SRV|SV)-(\d+)$/.exec(s);
    if (mSrv) return { rank: 2, yr: 0, num: Number(mSrv[1]), raw: s };
    const mReq = /^REQ-(\d+)$/.exec(s);
    if (mReq) return { rank: 3, yr: 0, num: Number(mReq[1]), raw: s };
    const mCxpYr = /^CXP-(\d{4})-(\d+)$/.exec(s);
    if (mCxpYr) return { rank: 4, yr: Number(mCxpYr[1]), num: Number(mCxpYr[2]), raw: s };
    const mCxp = /^CXP-(\d+)$/.exec(s);
    if (mCxp) return { rank: 4, yr: 0, num: Number(mCxp[1]), raw: s };
    if (s.startsWith('CXP-')) return { rank: 4, yr: 9999, num: 999999999, raw: s };
    return { rank: 5, yr: 0, num: 0, raw: s };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa.rank !== pb.rank) return pa.rank - pb.rank;
  if (pa.yr !== pb.yr) return pa.yr - pb.yr;
  if (pa.num !== pb.num) return pa.num - pb.num;
  return pa.raw.localeCompare(pb.raw, 'es');
}

export function ordenarFilasResumenOcSv(
  filas: ReadonlyArray<FilaResumenOcSv>,
  ordenarPor: OrdenResumenOcSv = 'codigo',
): FilaResumenOcSv[] {
  const copia = [...filas];
  if (ordenarPor === 'fecha') {
    copia.sort((a, b) => {
      const fA = /^\d{4}-\d{2}-\d{2}$/.test(a.fecha) ? a.fecha : '';
      const fB = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : '';
      if (fA !== fB) return fB.localeCompare(fA);
      return compararCodigoOcSv(a.codigo, b.codigo);
    });
    return copia;
  }
  copia.sort((a, b) => compararCodigoOcSv(a.codigo, b.codigo));
  return copia;
}

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export const fmtMontoResumen = (n: number): string => {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0,00';
  const [ent, dec] = r2(num).toFixed(2).split('.');
  return `${ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
};

export const fmtFechaCortaDmy = (iso?: string | null): string => {
  const s = String(iso ?? '').slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s || '—';
};

const normTxt = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const esUrlHttp = (u?: unknown): boolean => /^https?:\/\//i.test(String(u ?? '').trim());

/** Detecta si un bloque de texto tiene alguna URL de factura subida. */
function tieneUrlFacturaEnTexto(texto?: string | null): boolean {
  if (!texto) return false;
  const re = /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):\s*([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    const cuerpo = m[1] || '';
    const mUrl = cuerpo.match(/(?:^|\|)\s*Url:\s*([^|\]]*)/i);
    if (mUrl && esUrlHttp(mUrl[1])) return true;
    const mArch = cuerpo.match(/(?:^|\|)\s*Archivos:\s*([^|\]]*)/i);
    if (mArch && /https?:\/\//i.test(mArch[1])) return true;
  }
  const reFmt = /\[\[FORMATOS_ADJUNTOS:([\s\S]*?):FIN_FORMATOS\]\]/gi;
  let mf: RegExpExecArray | null;
  while ((mf = reFmt.exec(texto)) !== null) {
    if (/https?:\/\//i.test(mf[1]) && /factura/i.test(mf[1])) return true;
  }
  return false;
}

/** Extrae el N° de factura desde `[FACTURA_CUENTA: Numero: ...]`. */
function extraerNumeroFacturaDeTexto(texto?: string | null): string | null {
  if (!texto) return null;
  const re = /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):\s*([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  let ultimo: string | null = null;
  while ((m = re.exec(texto)) !== null) {
    const mNum = m[1].match(/(?:^|\|)\s*(?:Numero|N[uú]mero|Factura|Nro):\s*([^|\]]+)/i);
    const val = mNum?.[1]?.trim();
    if (val && val !== '—' && val !== '-') ultimo = val;
  }
  return ultimo;
}

/** Extrae motivo si está marcada `[SIN_FACTURA_JUSTIFICADA: Motivo: ...]`. */
function extraerJustificacionSinFactura(texto?: string | null): string | null {
  if (!texto) return null;
  const m = String(texto).match(/\[SIN_FACTURA_JUSTIFICADA:\s*([^\]]*)\]/i);
  if (!m) return null;
  const mMot = m[1].match(/(?:^|\|)\s*Motivo:\s*([^|\]]+)/i);
  return (mMot?.[1] || m[1] || 'Sin factura justificada').trim();
}

/** Extrae estado de aprobación de `[APROBADO_CXP: Estado: ...]`. */
function extraerEstadoAprobacionCxp(nota?: string | null): 'aprobado' | 'pendiente' | 'rechazado' | null {
  if (!nota) return null;
  const re = /\[APROBADO_CXP:\s*([^\]]*)\]/gi;
  let last: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(nota))) !== null) last = m[1];
  if (!last) return null;
  const mEst = last.match(/Estado:\s*([^|\]]+)/i);
  const est = String(mEst?.[1] || '').toLowerCase().trim();
  if (est === 'aprobado') return 'aprobado';
  if (est === 'rechazado' || est === 'devuelto') return 'rechazado';
  if (est === 'pendiente') return 'pendiente';
  return null;
}

/** Extrae alícuota IVA desde `[IVA_CUENTA: 16]`. */
function extraerIvaDeNota(nota?: string | null): number | null {
  if (!nota) return null;
  const m = String(nota).match(/\[IVA_CUENTA:\s*(\d+(?:[.,]\d+)?)\s*\]/i);
  if (!m?.[1]) return null;
  const v = Number(m[1].replace(',', '.'));
  return Number.isFinite(v) && v >= 0 ? v : null;
}

/** Extrae condición de pago (Contado / Crédito) desde notas/tags. */
export function detectarCondicionPagoOcSv(textos: ReadonlyArray<string | null | undefined>, esCd = false): CondicionPagoOcSv {
  for (const raw of textos) {
    if (!raw) continue;
    const m = String(raw).match(/\[CONDICIONES_PAGO:\s*([^\]]*)\]/i);
    const foco = normTxt(m?.[1] || raw);
    if (/\bcredit/.test(foco)) return 'credito';
    if (/\bcontad/.test(foco)) return 'contado';
  }
  return esCd ? 'contado' : 'no_definida';
}

/** Detecta si tiene retención ISLR activa (respetando `[ISLR:OFF]`). */
export function detectarRetencionIslr(textos: ReadonlyArray<string | null | undefined>): {
  activo: boolean;
  pct: number | null;
} {
  for (const raw of textos) {
    if (!raw) continue;
    const s = String(raw);
    if (/\[ISLR:\s*OFF\s*\]/i.test(s)) return { activo: false, pct: null };
    const m = s.match(/\[ISLR:\s*(\d+(?:[.,]\d+)?)\s*%/i);
    if (m?.[1]) {
      const pct = Number(m[1].replace(',', '.'));
      if (Number.isFinite(pct) && pct > 0) return { activo: true, pct };
    }
    const m2 = s.match(/\[ISLR_RETENCION:[^\]]*pct\s*[:=]\s*(\d+(?:[.,]\d+)?)/i);
    if (m2?.[1]) {
      const pct = Number(m2[1].replace(',', '.'));
      if (Number.isFinite(pct) && pct > 0) return { activo: true, pct };
    }
  }
  return { activo: false, pct: null };
}

/** Desglosa Neto / IVA / Total respetando ítems exentos cuando existen. */
export function desglosarNetoIva(params: {
  total: number;
  alicuotaIva: number;
  items?: ReadonlyArray<any> | null;
}): { neto: number; iva: number; total: number; llevaIva: boolean } {
  const total = r2(Math.max(0, Number(params.total) || 0));
  const aliq = Number(params.alicuotaIva) > 0 ? Number(params.alicuotaIva) : 0;
  if (!(aliq > 0) || total <= 0) {
    return { neto: total, iva: 0, total, llevaIva: false };
  }

  // Si tenemos los renglones con marca `exento`, calculamos la proporción gravable exacta
  if (Array.isArray(params.items) && params.items.length > 0) {
    let baseGrav = 0;
    let exento = 0;
    for (const it of params.items) {
      const qty = Number(it.qty) || 1;
      const u = Number(it.price_usd ?? it.est_price ?? it.price) || 0;
      const lin = qty * u;
      if (lin <= 0) continue;
      if (it.exento) exento += lin;
      else baseGrav += lin;
    }
    const sumaItems = baseGrav + exento;
    if (sumaItems > 0) {
      const totalConIvaItems = baseGrav * (1 + aliq / 100) + exento;
      if (totalConIvaItems > 0) {
        const factor = total / totalConIvaItems;
        const iva = r2(baseGrav * (aliq / 100) * factor);
        const neto = r2(Math.max(0, total - iva));
        return { neto, iva, total, llevaIva: iva > 0 };
      }
    }
  }

  const neto = r2(total / (1 + aliq / 100));
  const iva = r2(total - neto);
  return { neto, iva, total, llevaIva: iva > 0 };
}

const pareceCodigoOrden = (doc?: string | null): boolean =>
  /^(REQ|SRV|SV|CD|OC|CTA|SP|OS)-/i.test(String(doc ?? '').trim());

/**
 * Resuelve si un registro tiene factura subida, está justificado sin factura, o no tiene factura.
 */
export function resolverEstadoFactura(params: {
  facturaUrls?: ReadonlyArray<string | null | undefined>;
  textos?: ReadonlyArray<string | null | undefined>;
  numeroFacturaExplicito?: string | null;
  documento?: string | null;
}): { estado: EstadoFacturaOcSv; numeroFactura: string | null; motivo: string | null } {
  const tieneUrlDirecta = (params.facturaUrls ?? []).some((u) => esUrlHttp(u));
  const tieneUrlTexto = (params.textos ?? []).some((t) => tieneUrlFacturaEnTexto(t));

  let numeroFactura: string | null = String(params.numeroFacturaExplicito ?? '').trim() || null;
  if (!numeroFactura) {
    for (const t of params.textos ?? []) {
      const n = extraerNumeroFacturaDeTexto(t);
      if (n) {
        numeroFactura = n;
        break;
      }
    }
  }
  if (!numeroFactura && params.documento && !pareceCodigoOrden(params.documento)) {
    const d = String(params.documento).trim();
    if (d && d !== '—' && d !== '-') numeroFactura = d;
  }

  if (tieneUrlDirecta || tieneUrlTexto) {
    return { estado: 'con_factura', numeroFactura, motivo: null };
  }

  for (const t of params.textos ?? []) {
    const mot = extraerJustificacionSinFactura(t);
    if (mot) {
      return { estado: 'justificada', numeroFactura: null, motivo: mot };
    }
  }

  return { estado: 'sin_factura', numeroFactura: null, motivo: null };
}

export function etiquetaFacturaResumen(f: Pick<FilaResumenOcSv, 'estadoFactura' | 'numeroFactura'>): string {
  if (f.estadoFactura === 'con_factura') {
    return f.numeroFactura ? `Sí · ${f.numeroFactura}` : 'Sí';
  }
  if (f.estadoFactura === 'justificada') return 'No (Just.)';
  return 'No';
}

export function etiquetaTipoResumen(t: TipoResumenOcSv): string {
  if (t === 'SV') return 'SV';
  if (t === 'CD') return 'CD';
  if (t === 'REQ') return 'REQ';
  return 'OC';
}

/** Construye etiqueta legible de status combinando estado real + condición (De contado / A crédito). */
function armarStatusLabel(base: string, cond: CondicionPagoOcSv): string {
  if (cond === 'contado' && !/contado/i.test(base)) return `${base} · De contado`;
  if (cond === 'credito' && !/cr[eé]dito/i.test(base)) return `${base} · A crédito`;
  return base;
}

/** Construye una lista unificada, sin duplicados, de OC, REQ, CD y SV con IVA y Retención. */
export function construirFilasResumenOcSv(input: {
  cuentas: ReadonlyArray<any>;
  servicios: ReadonlyArray<any>;
  requerimientos: ReadonlyArray<any>;
  comprasDirectas: ReadonlyArray<any>;
  orders?: ReadonlyArray<{ id: string; code?: string | null; inventory_requirement_id?: string | null }>;
  suppliers: ReadonlyArray<{
    id: string;
    name?: string | null;
    rif?: string | null;
    account_id_doc?: string | null;
    pago_movil_id?: string | null;
  }>;
  companies: ReadonlyArray<{ id: string; name?: string | null }>;
  tasaBcv?: number | null;
  resolverEmpresaCuenta?: (c: any) => { id: string | null; name: string };
  esCompraDirectaAnuladaFn?: (cd: any) => boolean;
  calcularBsCuentaFn?: (c: any, req: any) => number | null;
}): FilaResumenOcSv[] {
  const supMap = new Map(input.suppliers.map((s) => [s.id, s]));
  const compMap = new Map(input.companies.map((c) => [c.id, c.name || 'Empresa']));
  const reqMap = new Map(input.requerimientos.map((r) => [r.id, r]));
  const srvMap = new Map(input.servicios.map((s) => [s.id, s]));
  const srvPorCodigo = new Map<string, any>();
  for (const s of input.servicios) {
    if (s.code) srvPorCodigo.set(String(s.code).trim().toUpperCase(), s);
  }
  const cdMap = new Map(input.comprasDirectas.map((cd) => [cd.id, cd]));
  const poPorId = new Map<string, { id: string; code?: string | null }>();
  const poPorReqId = new Map<string, { id: string; code?: string | null }>();
  for (const po of input.orders ?? []) {
    if (!po?.id) continue;
    poPorId.set(po.id, po);
    if (po.inventory_requirement_id && !poPorReqId.has(po.inventory_requirement_id)) {
      poPorReqId.set(po.inventory_requirement_id, po);
    }
  }

  const reqProcesados = new Set<string>();
  const srvProcesados = new Set<string>();
  const cdProcesados = new Set<string>();
  const filas: FilaResumenOcSv[] = [];
  const tasaRef = Number(input.tasaBcv) || 0;

  const rifDeSup = (sup: any): string | null => {
    if (!sup) return null;
    const r = String(sup.rif || sup.account_id_doc || sup.pago_movil_id || '').trim();
    return r || null;
  };

  const mapItemsReqOCd = (items: any): MaterialResumenOcSv[] =>
    (Array.isArray(items) ? items : []).map((it: any) => {
      const qty = Number(it.qty) || 1;
      const u = Number(it.price_usd ?? it.est_price ?? it.price) || 0;
      return {
        nombre: String(it.name || it.description || 'Ítem').trim(),
        cantidad: qty,
        unidad: it.unit || 'u.',
        subtotalUsd: r2(qty * u),
      };
    });

  const mapItemsSrv = (items: any): MaterialResumenOcSv[] =>
    (Array.isArray(items) ? items : []).map((l: any) => {
      const qty = Number(l.qty) || 1;
      const u = Number(l.price) || 0;
      const base = String(l.detalle || l.item_name || `${l.sistema || l.categoria || 'Servicio'}${l.tipo ? ` · ${l.tipo}` : ''}`).trim();
      const label = l.machine_label ? `${base} (${l.machine_label})` : base;
      return {
        nombre: label,
        cantidad: qty,
        unidad: l.tipo_gasto === 'repuesto' ? 'und' : 'serv',
        subtotalUsd: r2(qty * u),
      };
    });

  // 1) Cuentas por pagar (no anuladas)
  for (const c of input.cuentas) {
    if (String(c.estado || '').toLowerCase() === 'anulada') continue;

    const notaStr = String(c.nota || '');
    const mCd = notaStr.match(/\[COMPRA_DIRECTA_ID:([^\]]+)\]/i);
    const cdId = mCd?.[1]?.trim() || null;
    const cdVinc = cdId ? cdMap.get(cdId) : null;

    const reqVinc = c.inventory_requirement_id ? reqMap.get(c.inventory_requirement_id) : null;
    if (reqVinc && ['rechazado', 'anulado', 'cancelado'].includes(String(reqVinc.status || '').toLowerCase())) {
      continue;
    }

    const srvIdDirect = c.servicio_id || null;
    let srvVinc = srvIdDirect ? srvMap.get(srvIdDirect) : null;
    if (!srvVinc) {
      const docUp = String(c.documento || '').trim().toUpperCase();
      if (/^SRV-/i.test(docUp) && srvPorCodigo.has(docUp)) {
        srvVinc = srvPorCodigo.get(docUp);
      }
    }
    if (srvVinc && ['anulado', 'rechazado'].includes(String(srvVinc.estado_flujo || '').toLowerCase())) {
      continue;
    }

    if (reqVinc) reqProcesados.add(reqVinc.id);
    if (srvVinc) srvProcesados.add(srvVinc.id);
    if (cdId) cdProcesados.add(cdId);

    const sup =
      (c.supplier_id ? supMap.get(c.supplier_id) : null) ||
      (srvVinc?.supplier_id ? supMap.get(srvVinc.supplier_id) : null) ||
      (reqVinc?.supplier_id ? supMap.get(reqVinc.supplier_id) : null) ||
      (cdVinc?.supplier_id ? supMap.get(cdVinc.supplier_id) : null);

    const empRes = input.resolverEmpresaCuenta
      ? input.resolverEmpresaCuenta(c)
      : { id: c.company_id || null, name: (c.company_id ? compMap.get(c.company_id) : null) || 'S.O.S LA GUAIRA' };

    const totalUsd = r2(Number(c.monto) || 0);
    const abonadoUsd = r2(Number(c._abonado) || 0);
    const estadoNorm = String(c.estado || '').toLowerCase().trim();
    const estaPagada = estadoNorm === 'pagada' || Boolean(c.settled_at) || (totalUsd > 0 && abonadoUsd >= totalUsd - 0.01);
    const saldoUsd = estaPagada ? 0 : Math.max(0, r2(totalUsd - abonadoUsd));

    const esCd = Boolean(cdVinc || cdId || /^CD-/i.test(String(c.documento || '')));
    const cond = detectarCondicionPagoOcSv([c.nota, srvVinc?.note, cdVinc?.note, reqVinc?.observaciones], esCd);
    const apEstado = extraerEstadoAprobacionCxp(c.nota);

    let statusCategoria: CategoriaStatusOcSv = 'por_pagar';
    let baseStatus = 'Por pagar';
    if (estaPagada) {
      statusCategoria = 'pagada';
      baseStatus = 'Pagada';
    } else if (abonadoUsd > 0.01) {
      statusCategoria = 'abonada';
      baseStatus = 'Abonada';
    } else if (apEstado === 'pendiente') {
      statusCategoria = 'esperando_aprobacion';
      baseStatus = 'Esperando aprobación';
    } else if (apEstado === 'aprobado') {
      statusCategoria = 'por_pagar';
      baseStatus = 'Aprobada · Por pagar';
    }

    let tipo: TipoResumenOcSv = 'OC';
    if (srvVinc || /^SRV-/i.test(String(c.documento || ''))) tipo = 'SV';
    else if (esCd) tipo = 'CD';
    else if (reqVinc && !c.order_id) tipo = 'REQ';

    // Código OC / SV (usa correlativo real OC-YYYY-#### de purchase_orders cuando existe; si no, CD-/SRV-/respaldo)
    const docTrim = String(c.documento || '').trim();
    const poVinc = c.order_id ? poPorId.get(c.order_id) : (reqVinc ? poPorReqId.get(reqVinc.id) : null);
    const poCode = poVinc?.code && String(poVinc.code).trim() ? String(poVinc.code).trim() : null;
    let codigo = '';
    let codigoOrigen: string | null = null;
    if (srvVinc?.code) {
      codigo = srvVinc.code;
    } else if (cdVinc?.code) {
      codigo = cdVinc.code;
      codigoOrigen = reqVinc?.code || null;
    } else if (poCode) {
      codigo = poCode;
      codigoOrigen = reqVinc?.code && reqVinc.code !== poCode ? reqVinc.code : (docTrim && docTrim !== poCode ? docTrim : null);
    } else if (/^CD-|^SRV-|^OC-/i.test(docTrim)) {
      codigo = docTrim;
      codigoOrigen = reqVinc?.code && reqVinc.code !== docTrim ? reqVinc.code : null;
    } else if (c.order_id) {
      codigo = `OC-${String(c.order_id).slice(0, 8).toUpperCase()}`;
      codigoOrigen = reqVinc?.code || (docTrim || null);
    } else if (reqVinc?.code) {
      codigo = reqVinc.code;
    } else if (c.code && String(c.code).trim()) {
      codigo = String(c.code).trim();
      codigoOrigen = docTrim && docTrim.toUpperCase() !== codigo.toUpperCase() ? docTrim : null;
    } else {
      codigo = docTrim || `CXP-${String(c.id).slice(0, 6).toUpperCase()}`;
    }

    const fecha = String(
      srvVinc?.service_date || c.fecha_emision || c.settled_at || reqVinc?.created_at || c.created_at || '',
    ).slice(0, 10);

    const fechaPagoRaw = c.settled_at || (estaPagada || abonadoUsd > 0 ? c._fechaPago || null : null);
    const fechaPago = fechaPagoRaw ? String(fechaPagoRaw).slice(0, 10) : null;

    const bsCalc = input.calcularBsCuentaFn ? input.calcularBsCuentaFn(c, reqVinc) : null;
    const totalBs = r2(bsCalc && bsCalc > 0 ? bsCalc : tasaRef > 0 ? totalUsd * tasaRef : 0);

    const aliq =
      (Number(c.alicuota_iva) > 0 ? Number(c.alicuota_iva) : null) ??
      extraerIvaDeNota(c.nota) ??
      (Number(srvVinc?.alicuota_iva) > 0 ? Number(srvVinc.alicuota_iva) : null) ??
      (Number(cdVinc?.alicuota_iva) > 0 ? Number(cdVinc.alicuota_iva) : null) ??
      (Number(reqVinc?.iva_alicuota) > 0 ? Number(reqVinc.iva_alicuota) : null) ??
      0;

    const rawItems = srvVinc?.items ?? cdVinc?.items ?? reqVinc?.items ?? null;
    const desgUsd = desglosarNetoIva({ total: totalUsd, alicuotaIva: aliq, items: rawItems });
    const desgBs = desglosarNetoIva({ total: totalBs, alicuotaIva: aliq, items: rawItems });

    const ret = detectarRetencionIslr([c.nota, srvVinc?.note, cdVinc?.note, reqVinc?.observaciones]);
    const retUsd = ret.activo && ret.pct ? r2((desgUsd.neto * ret.pct) / 100) : 0;
    const retBs = ret.activo && ret.pct ? r2((desgBs.neto * ret.pct) / 100) : 0;

    const factura = resolverEstadoFactura({
      facturaUrls: [c.factura_url, srvVinc?.factura_url, cdVinc?.factura_url],
      textos: [c.nota, reqVinc?.observaciones, srvVinc?.note, cdVinc?.note],
      numeroFacturaExplicito: srvVinc?.numero_factura || null,
      documento: c.documento,
    });

    const materiales = srvVinc
      ? mapItemsSrv(srvVinc.items)
      : cdVinc
        ? mapItemsReqOCd(cdVinc.items)
        : reqVinc && Array.isArray(reqVinc.items) && reqVinc.items.length > 0
          ? mapItemsReqOCd(reqVinc.items)
          : c.concepto
            ? [{ nombre: String(c.concepto).trim(), cantidad: 1, unidad: 'u.', subtotalUsd: totalUsd }]
            : [];

    filas.push({
      id: c.id,
      tipo,
      codigo,
      codigoOrigen,
      fecha: fecha || '—',
      fechaPago,
      empresaId: empRes.id,
      empresaNombre: empRes.name || 'S.O.S LA GUAIRA',
      proveedor: sup?.name || String(c.contraparte || '').trim() || 'Sin proveedor',
      proveedorRif: rifDeSup(sup),
      condicionPago: cond,
      statusCategoria,
      statusLabel: armarStatusLabel(baseStatus, cond),
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      tieneRetencion: ret.activo,
      retencionPct: ret.pct,
      retencionBs: ret.activo ? retBs : null,
      retencionUsd: ret.activo ? retUsd : null,
      llevaIva: desgBs.llevaIva || desgUsd.llevaIva,
      alicuotaIva: aliq,
      impuestoLabel: desgBs.llevaIva || desgUsd.llevaIva ? `IVA ${aliq}%` : 'Sin impuestos',
      netoBs: desgBs.neto,
      ivaBs: desgBs.iva,
      totalBs,
      netoUsd: desgUsd.neto,
      ivaUsd: desgUsd.iva,
      totalUsd,
      montoUsd: totalUsd,
      montoBs: totalBs,
      abonadoUsd: estaPagada ? totalUsd : abonadoUsd,
      saldoUsd,
      materiales,
    });
  }

  // 2) Servicios (SV) sin cuenta en Por Pagar
  for (const s of input.servicios) {
    if (srvProcesados.has(s.id)) continue;
    const estFlujo = String(s.estado_flujo || '').toLowerCase();
    if (estFlujo === 'anulado' || estFlujo === 'rechazado') continue;

    const sup = s.supplier_id ? supMap.get(s.supplier_id) : null;
    const empNombre = (s.company_id ? compMap.get(s.company_id) : null) || 'S.O.S LA GUAIRA';
    const totalUsd = r2(Number(s.total) || 0);
    const totalBs = r2(tasaRef > 0 ? totalUsd * tasaRef : 0);
    const fecha = String(s.service_date || s.created_at || '').slice(0, 10);
    const cond = detectarCondicionPagoOcSv([s.note], false);
    const aliq = Number(s.alicuota_iva) > 0 ? Number(s.alicuota_iva) : 0;
    const desgUsd = desglosarNetoIva({ total: totalUsd, alicuotaIva: aliq, items: s.items });
    const desgBs = desglosarNetoIva({ total: totalBs, alicuotaIva: aliq, items: s.items });
    const ret = detectarRetencionIslr([s.note]);
    const retUsd = ret.activo && ret.pct ? r2((desgUsd.neto * ret.pct) / 100) : 0;
    const retBs = ret.activo && ret.pct ? r2((desgBs.neto * ret.pct) / 100) : 0;

    let statusCategoria: CategoriaStatusOcSv = 'en_revision';
    let baseStatus = 'En revisión';
    if (estFlujo === 'aprobado_por_pagar') {
      statusCategoria = 'aprobada';
      baseStatus = 'Aprobada';
    } else if (estFlujo === 'observado_por_compras') {
      statusCategoria = 'en_revision';
      baseStatus = 'Observada';
    } else if (estFlujo === 'por_revision_compras') {
      statusCategoria = 'en_revision';
      baseStatus = 'Por revisión compras';
    } else {
      statusCategoria = 'en_revision';
      baseStatus = 'Registrado';
    }

    const factura = resolverEstadoFactura({
      facturaUrls: [s.factura_url],
      textos: [s.note],
      numeroFacturaExplicito: s.numero_factura || null,
    });

    filas.push({
      id: `srv-${s.id}`,
      tipo: 'SV',
      codigo: s.code || 'SRV-S/C',
      fecha: fecha || '—',
      fechaPago: null,
      empresaId: s.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Sin proveedor',
      proveedorRif: rifDeSup(sup),
      condicionPago: cond,
      statusCategoria,
      statusLabel: armarStatusLabel(baseStatus, cond),
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      tieneRetencion: ret.activo,
      retencionPct: ret.pct,
      retencionBs: ret.activo ? retBs : null,
      retencionUsd: ret.activo ? retUsd : null,
      llevaIva: desgBs.llevaIva || desgUsd.llevaIva,
      alicuotaIva: aliq,
      impuestoLabel: desgBs.llevaIva || desgUsd.llevaIva ? `IVA ${aliq}%` : 'Sin impuestos',
      netoBs: desgBs.neto,
      ivaBs: desgBs.iva,
      totalBs,
      netoUsd: desgUsd.neto,
      ivaUsd: desgUsd.iva,
      totalUsd,
      montoUsd: totalUsd,
      montoBs: totalBs,
      abonadoUsd: 0,
      saldoUsd: totalUsd,
      materiales: mapItemsSrv(s.items),
    });
  }

  // 3) Requerimientos vigentes sin cuenta en Por Pagar
  for (const r of input.requerimientos) {
    if (reqProcesados.has(r.id)) continue;
    const st = String(r.status || '').toLowerCase();
    // Excluir rechazados/anulados/cancelados/borradores y los ya convertidos a Compra de Contado (CD-####)
    if (['rechazado', 'anulado', 'cancelado', 'borrador', 'enviado_contado'].includes(st)) continue;

    const poVinc = poPorReqId.get(r.id) || null;
    const poCode = poVinc?.code && String(poVinc.code).trim() ? String(poVinc.code).trim() : null;
    const tipoReq: TipoResumenOcSv = poVinc ? 'OC' : 'REQ';
    const codigoReq = poCode || (poVinc ? `OC-${String(poVinc.id).slice(0, 8).toUpperCase()}` : (r.code || 'REQ-S/C'));
    const codigoOrigenReq = poVinc ? (r.code || null) : null;

    const sup = r.supplier_id ? supMap.get(r.supplier_id) : null;
    const empNombre = (r.company_id ? compMap.get(r.company_id) : null) || 'S.O.S LA GUAIRA';
    const materiales = mapItemsReqOCd(r.items);
    const subtotal = materiales.reduce((acc, m) => acc + (m.subtotalUsd || 0), 0);
    const aliq = Number(r.iva_alicuota) > 0 ? Number(r.iva_alicuota) : 0;
    const base = (Array.isArray(r.items) ? r.items : [])
      .filter((it: any) => !it.exento)
      .reduce((acc: number, it: any) => acc + (Number(it.qty) || 1) * (Number(it.price_usd ?? it.est_price ?? it.price) || 0), 0);
    const totalUsd = r2(subtotal + (base * aliq) / 100);
    const totalBs = r2(tasaRef > 0 ? totalUsd * tasaRef : 0);
    const desgUsd = desglosarNetoIva({ total: totalUsd, alicuotaIva: aliq, items: r.items });
    const desgBs = desglosarNetoIva({ total: totalBs, alicuotaIva: aliq, items: r.items });
    const cond = detectarCondicionPagoOcSv([r.observaciones, r.note], false);
    const ret = detectarRetencionIslr([r.observaciones, r.note]);
    const retUsd = ret.activo && ret.pct ? r2((desgUsd.neto * ret.pct) / 100) : 0;
    const retBs = ret.activo && ret.pct ? r2((desgBs.neto * ret.pct) / 100) : 0;
    const fecha = String(r.created_at || '').slice(0, 10);

    let statusCategoria: CategoriaStatusOcSv = 'en_revision';
    let baseStatus = 'En cotización';
    let pagada = false;
    if (st === 'pagado') {
      statusCategoria = 'pagada';
      baseStatus = 'Pagada';
      pagada = true;
    } else if (st === 'recibido') {
      statusCategoria = 'recibida';
      baseStatus = 'Recibida';
    } else if (st === 'aprobado') {
      statusCategoria = 'aprobada';
      baseStatus = 'Aprobada';
    } else if (st === 'aclaratoria') {
      statusCategoria = 'en_revision';
      baseStatus = 'En aclaratoria';
    } else if (st === 'pendiente_pago') {
      statusCategoria = 'por_pagar';
      baseStatus = 'Por pagar';
    }

    const factura = resolverEstadoFactura({
      facturaUrls: [r.factura_url],
      textos: [r.observaciones, r.note],
    });

    filas.push({
      id: `req-${r.id}`,
      tipo: tipoReq,
      codigo: codigoReq,
      codigoOrigen: codigoOrigenReq,
      fecha: fecha || '—',
      fechaPago: null,
      empresaId: r.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Sin proveedor asignado',
      proveedorRif: rifDeSup(sup),
      condicionPago: cond,
      statusCategoria,
      statusLabel: armarStatusLabel(baseStatus, cond),
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      tieneRetencion: ret.activo,
      retencionPct: ret.pct,
      retencionBs: ret.activo ? retBs : null,
      retencionUsd: ret.activo ? retUsd : null,
      llevaIva: desgBs.llevaIva || desgUsd.llevaIva,
      alicuotaIva: aliq,
      impuestoLabel: desgBs.llevaIva || desgUsd.llevaIva ? `IVA ${aliq}%` : 'Sin impuestos',
      netoBs: desgBs.neto,
      ivaBs: desgBs.iva,
      totalBs,
      netoUsd: desgUsd.neto,
      ivaUsd: desgUsd.iva,
      totalUsd,
      montoUsd: totalUsd,
      montoBs: totalBs,
      abonadoUsd: pagada ? totalUsd : 0,
      saldoUsd: pagada ? 0 : totalUsd,
      materiales,
    });
  }

  // 4) Compras de Contado / Urgentes (CD) sin cuenta espejo
  for (const cd of input.comprasDirectas) {
    if (cdProcesados.has(cd.id)) continue;
    if (input.esCompraDirectaAnuladaFn && input.esCompraDirectaAnuladaFn(cd)) continue;
    const sup = cd.supplier_id ? supMap.get(cd.supplier_id) : null;
    const empNombre = (cd.company_id ? compMap.get(cd.company_id) : null) || 'S.O.S LA GUAIRA';
    const totalUsd = r2(Number(cd.total) || 0);
    const totalBs = r2(tasaRef > 0 ? totalUsd * tasaRef : 0);
    const fecha = String(cd.created_at || '').slice(0, 10);
    const aliq = Number(cd.alicuota_iva) > 0 ? Number(cd.alicuota_iva) : 0;
    const desgUsd = desglosarNetoIva({ total: totalUsd, alicuotaIva: aliq, items: cd.items });
    const desgBs = desglosarNetoIva({ total: totalBs, alicuotaIva: aliq, items: cd.items });
    const cond = detectarCondicionPagoOcSv([cd.note], true);
    const ret = detectarRetencionIslr([cd.note]);
    const retUsd = ret.activo && ret.pct ? r2((desgUsd.neto * ret.pct) / 100) : 0;
    const retBs = ret.activo && ret.pct ? r2((desgBs.neto * ret.pct) / 100) : 0;

    const factura = resolverEstadoFactura({
      facturaUrls: [cd.factura_url],
      textos: [cd.note],
    });

    filas.push({
      id: `cd-${cd.id}`,
      tipo: 'CD',
      codigo: cd.code || 'CD-S/C',
      fecha: fecha || '—',
      fechaPago: fecha || null,
      empresaId: cd.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Proveedor directo',
      proveedorRif: rifDeSup(sup),
      condicionPago: cond,
      statusCategoria: 'pagada',
      statusLabel: armarStatusLabel('Pagada', cond),
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      tieneRetencion: ret.activo,
      retencionPct: ret.pct,
      retencionBs: ret.activo ? retBs : null,
      retencionUsd: ret.activo ? retUsd : null,
      llevaIva: desgBs.llevaIva || desgUsd.llevaIva,
      alicuotaIva: aliq,
      impuestoLabel: desgBs.llevaIva || desgUsd.llevaIva ? `IVA ${aliq}%` : 'Sin impuestos',
      netoBs: desgBs.neto,
      ivaBs: desgBs.iva,
      totalBs,
      netoUsd: desgUsd.neto,
      ivaUsd: desgUsd.iva,
      totalUsd,
      montoUsd: totalUsd,
      montoBs: totalBs,
      abonadoUsd: totalUsd,
      saldoUsd: 0,
      materiales: mapItemsReqOCd(cd.items),
    });
  }

  return ordenarFilasResumenOcSv(filas, 'codigo');
}

/** Filtra y ordena el resumen OC / SV según fecha, empresa, tipo, status, factura, retención, búsqueda y criterio de orden. */
export function filtrarResumenOcSv(
  filas: ReadonlyArray<FilaResumenOcSv>,
  filtros: FiltrosResumenOcSv,
): FilaResumenOcSv[] {
  const q = normTxt(filtros.busqueda);
  const filtradas = filas.filter((f) => {
    const fRef = /^\d{4}-\d{2}-\d{2}$/.test(f.fecha) ? f.fecha : '';
    if (filtros.desde && fRef && fRef < filtros.desde) return false;
    if (filtros.hasta && fRef && fRef > filtros.hasta) return false;

    if (filtros.empresaId && filtros.empresaId !== 'todas' && f.empresaId !== filtros.empresaId) {
      return false;
    }

    if (filtros.tipoFiltro === 'sv' && f.tipo !== 'SV') return false;
    if (filtros.tipoFiltro === 'oc' && f.tipo === 'SV') return false;

    if (filtros.statusFiltro === 'pagadas' && f.statusCategoria !== 'pagada') return false;
    if (filtros.statusFiltro === 'contado' && f.condicionPago !== 'contado') return false;
    if (filtros.statusFiltro === 'credito' && f.condicionPago !== 'credito') return false;
    if (
      filtros.statusFiltro === 'por_pagar' &&
      !['por_pagar', 'abonada', 'esperando_aprobacion'].includes(f.statusCategoria)
    ) {
      return false;
    }
    if (filtros.statusFiltro === 'aprobadas' && f.statusCategoria !== 'aprobada' && f.statusCategoria !== 'recibida' && !/aprobada/i.test(f.statusLabel)) {
      return false;
    }
    if (filtros.statusFiltro === 'en_revision' && f.statusCategoria !== 'en_revision') return false;

    if (filtros.facturaFiltro !== 'todas' && f.estadoFactura !== filtros.facturaFiltro) return false;

    if (filtros.retencionFiltro === 'si' && !f.tieneRetencion) return false;
    if (filtros.retencionFiltro === 'no' && f.tieneRetencion) return false;

    if (q) {
      const hay = [
        f.codigo,
        f.codigoOrigen,
        f.proveedor,
        f.proveedorRif,
        f.empresaNombre,
        f.statusLabel,
        f.numeroFactura,
        ...f.materiales.map((m) => m.nombre),
      ].some((v) => normTxt(v).includes(q));
      if (!hay) return false;
    }

    return true;
  });
  return ordenarFilasResumenOcSv(filtradas, filtros.ordenarPor ?? 'codigo');
}

/** Calcula los KPIs de resumen (Total General con IVA incluido en la parte superior). */
export function resumirTotalesOcSv(filas: ReadonlyArray<FilaResumenOcSv>): TotalesResumenOcSv {
  const out: TotalesResumenOcSv = {
    total: 0,
    totalNetoBs: 0,
    totalIvaBs: 0,
    totalBs: 0,
    totalNetoUsd: 0,
    totalIvaUsd: 0,
    totalUsd: 0,
    totalRetencionBs: 0,
    ocCount: 0,
    ocBs: 0,
    ocUsd: 0,
    svCount: 0,
    svBs: 0,
    svUsd: 0,
    conFacturaCount: 0,
    conFacturaBs: 0,
    conFacturaUsd: 0,
    sinFacturaCount: 0,
    sinFacturaBs: 0,
    sinFacturaUsd: 0,
    justificadaCount: 0,
    justificadaBs: 0,
    justificadaUsd: 0,
    conRetencionCount: 0,
  };
  for (const f of filas) {
    out.total += 1;
    out.totalNetoBs = r2(out.totalNetoBs + f.netoBs);
    out.totalIvaBs = r2(out.totalIvaBs + f.ivaBs);
    out.totalBs = r2(out.totalBs + f.totalBs);
    out.totalNetoUsd = r2(out.totalNetoUsd + f.netoUsd);
    out.totalIvaUsd = r2(out.totalIvaUsd + f.ivaUsd);
    out.totalUsd = r2(out.totalUsd + f.totalUsd);
    if (f.tieneRetencion) {
      out.conRetencionCount += 1;
      out.totalRetencionBs = r2(out.totalRetencionBs + (Number(f.retencionBs) || 0));
    }
    if (f.tipo === 'SV') {
      out.svCount += 1;
      out.svBs = r2(out.svBs + f.totalBs);
      out.svUsd = r2(out.svUsd + f.totalUsd);
    } else {
      out.ocCount += 1;
      out.ocBs = r2(out.ocBs + f.totalBs);
      out.ocUsd = r2(out.ocUsd + f.totalUsd);
    }
    if (f.estadoFactura === 'con_factura') {
      out.conFacturaCount += 1;
      out.conFacturaBs = r2(out.conFacturaBs + f.totalBs);
      out.conFacturaUsd = r2(out.conFacturaUsd + f.totalUsd);
    } else if (f.estadoFactura === 'justificada') {
      out.justificadaCount += 1;
      out.justificadaBs = r2(out.justificadaBs + f.totalBs);
      out.justificadaUsd = r2(out.justificadaUsd + f.totalUsd);
    } else {
      out.sinFacturaCount += 1;
      out.sinFacturaBs = r2(out.sinFacturaBs + f.totalBs);
      out.sinFacturaUsd = r2(out.sinFacturaUsd + f.totalUsd);
    }
  }
  return out;
}

export function formatearMaterialesTexto(materiales: ReadonlyArray<MaterialResumenOcSv>): string {
  if (!materiales || materiales.length === 0) return '—';
  return materiales
    .map((m) => {
      const qTxt = Number.isFinite(m.cantidad) ? String(r2(m.cantidad)).replace('.', ',') : '1';
      const uTxt = m.unidad ? ` ${m.unidad}` : '';
      return `${qTxt}${uTxt} ${m.nombre}`;
    })
    .join('; ');
}

/** Genera el HTML listo para PDF del Resumen OC y SV (en Bolívares por defecto + USD opcional + Materiales opcional + columnas reordenables). */
export function generarResumenOcSvHtml(
  filas: ReadonlyArray<FilaResumenOcSv>,
  op: OpcionesSalidaResumenOcSv,
): string {
  const filasOrd = ordenarFilasResumenOcSv(filas, op.ordenarPor ?? 'codigo');
  const tot = resumirTotalesOcSv(filasOrd);
  const incMat = Boolean(op.incluirMateriales);
  const incUsd = Boolean(op.incluirUsd);
  const cols = columnasVisiblesResumenOcSv(op.ordenColumnas, { incluirMateriales: incMat, incluirUsd: incUsd });
  const tasaTxt = op.tasaBcv && op.tasaBcv > 0 ? `Tasa BCV ref.: Bs ${fmtMontoResumen(op.tasaBcv)}` : '';
  const generadoEl = new Date().toLocaleString('es-VE');

  const badgeStatus = (f: FilaResumenOcSv) => {
    let bg = '#F1F5F9';
    let fg = '#334155';
    if (f.statusCategoria === 'pagada') { bg = '#DCFCE7'; fg = '#15803D'; }
    else if (f.statusCategoria === 'abonada') { bg = '#FEF3C7'; fg = '#B45309'; }
    else if (f.statusCategoria === 'esperando_aprobacion') { bg = '#FFEDD5'; fg = '#C2410C'; }
    else if (f.statusCategoria === 'por_pagar') { bg = '#DBEAFE'; fg = '#1D4ED8'; }
    else if (f.statusCategoria === 'aprobada' || f.statusCategoria === 'recibida') { bg = '#CCFBF1'; fg = '#0F766E'; }
    return `<span class="badge" style="background:${bg};color:${fg}">${esc(f.statusLabel)}</span>`;
  };

  const badgeSiNo = (si: boolean, extra?: string | null, warnLabel?: string) => {
    if (si) {
      return `<span class="badge" style="background:#DCFCE7;color:#15803D">Sí</span>${extra ? `<div class="sub">${esc(extra)}</div>` : ''}`;
    }
    if (warnLabel) {
      return `<span class="badge" style="background:#FEF3C7;color:#B45309">${esc(warnLabel)}</span>${extra ? `<div class="sub">${esc(extra)}</div>` : ''}`;
    }
    return `<span class="badge" style="background:#FEE2E2;color:#B91C1C">No</span>`;
  };

  const renderTh = (c: ColumnaResumenOcSv): string => {
    const meta = META_COLUMNAS_RESUMEN_OC_SV[c];
    const cls = meta.align === 'center' ? ' class="ctr"' : meta.align === 'right' ? ' class="num"' : '';
    const st = meta.pdfWidth ? ` style="width:${meta.pdfWidth}"` : '';
    return `<th${cls}${st}>${esc(meta.label)}</th>`;
  };

  const renderTd = (c: ColumnaResumenOcSv, f: FilaResumenOcSv): string => {
    switch (c) {
      case 'codigo':
        return `<td class="cod">${esc(f.codigo)}${f.codigoOrigen && f.codigoOrigen !== f.codigo ? `<div class="sub">${esc(f.codigoOrigen)}</div>` : ''}</td>`;
      case 'fechaPago':
        return `<td class="ctr">${f.fechaPago ? esc(fmtFechaCortaDmy(f.fechaPago)) : '—'}</td>`;
      case 'proveedor':
        return `<td><b>${esc(f.proveedor)}</b></td>`;
      case 'rif':
        return `<td class="ctr">${esc(f.proveedorRif || '—')}</td>`;
      case 'materiales':
        return `<td class="mat">${
          f.materiales.length === 0
            ? '—'
            : f.materiales.map((m) => `<div>• ${esc(m.nombre)} <span class="qty">(${esc(String(r2(m.cantidad)).replace('.', ','))} ${esc(m.unidad || 'u.')})</span></div>`).join('')
        }</td>`;
      case 'brutoBs':
        return `<td class="num">Bs ${fmtMontoResumen(f.netoBs)}</td>`;
      case 'impuestosBs':
        return `<td class="num">${
          f.llevaIva
            ? `Bs ${fmtMontoResumen(f.ivaBs)}<div class="sub">Sí (${esc(f.impuestoLabel || `IVA ${f.alicuotaIva}%`)})</div>`
            : 'Bs 0,00<div class="sub">No</div>'
        }</td>`;
      case 'netoBs':
        return `<td class="num">Bs ${fmtMontoResumen(f.totalBs)}</td>`;
      case 'brutoUsd':
        return `<td class="num">$ ${fmtMontoResumen(f.netoUsd)}</td>`;
      case 'impuestosUsd':
        return `<td class="num">$ ${fmtMontoResumen(f.ivaUsd)}</td>`;
      case 'netoUsd':
        return `<td class="num">$ ${fmtMontoResumen(f.totalUsd)}</td>`;
      case 'retencion': {
        const retExtra = f.tieneRetencion && f.retencionPct ? `ISLR ${f.retencionPct}%` : null;
        return `<td class="ctr">${badgeSiNo(f.tieneRetencion, retExtra)}</td>`;
      }
      case 'factura':
        return `<td class="ctr">${badgeSiNo(f.estadoFactura === 'con_factura', f.numeroFactura || f.facturaMotivo, f.estadoFactura === 'justificada' ? 'No (Just.)' : undefined)}</td>`;
      case 'status':
        return `<td class="ctr">${badgeStatus(f)}</td>`;
    }
  };

  const rowsHtml = filasOrd.length === 0
    ? `<tr><td colspan="${cols.length}" style="text-align:center;padding:18px;color:#64748B">No hay órdenes ni servicios con los filtros seleccionados.</td></tr>`
    : filasOrd.map((f, i) => `<tr class="${i % 2 === 1 ? 'zebra' : ''}">${cols.map((c) => renderTd(c, f)).join('')}</tr>`).join('');

  // Fila de totales alineada exactamente con el orden activo de columnas (funciona tras cualquier arrastre)
  const numericSet = new Set<ColumnaResumenOcSv>(['brutoBs', 'impuestosBs', 'netoBs', 'brutoUsd', 'impuestosUsd', 'netoUsd']);
  let labelPlaced = false;
  const totalCellsHtml = cols.map((c) => {
    switch (c) {
      case 'brutoBs':
        return `<td class="num">Bs ${fmtMontoResumen(tot.totalNetoBs)}</td>`;
      case 'impuestosBs':
        return `<td class="num">Bs ${fmtMontoResumen(tot.totalIvaBs)}</td>`;
      case 'netoBs':
        return `<td class="num">Bs ${fmtMontoResumen(tot.totalBs)}</td>`;
      case 'brutoUsd':
        return `<td class="num">$ ${fmtMontoResumen(tot.totalNetoUsd)}</td>`;
      case 'impuestosUsd':
        return `<td class="num">$ ${fmtMontoResumen(tot.totalIvaUsd)}</td>`;
      case 'netoUsd':
        return `<td class="num">$ ${fmtMontoResumen(tot.totalUsd)}</td>`;
      case 'retencion':
        return `<td class="ctr">${tot.conRetencionCount} ret.</td>`;
      case 'factura':
        return `<td class="ctr">${tot.conFacturaCount} fact.</td>`;
      default:
        if (!labelPlaced && !numericSet.has(c)) {
          labelPlaced = true;
          return `<td>TOTAL (${tot.total})</td>`;
        }
        return '<td></td>';
    }
  }).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Resumen OC y SV</title>
<style>
  @page { size: landscape; margin: 9mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 0; font-size: 9.5px; }
  .hdr { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0284C7; padding-bottom: 6px; margin-bottom: 8px; }
  .hdr-l { display: flex; align-items: center; gap: 10px; }
  .hdr img { height: 40px; width: auto; object-fit: contain; }
  .hdr h1 { margin: 0; font-size: 15px; color: #0A2540; letter-spacing: 0.3px; }
  .hdr .meta { font-size: 9px; color: #475569; margin-top: 2px; }
  .hdr-r { text-align: right; font-size: 8.5px; color: #475569; }
  .banner { background: #0A2540; color: #fff; border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .banner .ttl { font-size: 9px; color: #bae6fd; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; }
  .banner .big { font-size: 17px; font-weight: 900; color: #FFFFFF; margin-top: 1px; }
  .banner .bd { font-size: 9.5px; color: #E2E8F0; text-align: right; }
  .kpis { display: flex; gap: 7px; margin-bottom: 8px; }
  .kpi { flex: 1; border: 1px solid #CBD5E1; border-top: 3px solid #0284C7; border-radius: 5px; padding: 5px 7px; background: #F8FAFC; }
  .kpi.ok { border-top-color: #16A34A; }
  .kpi.warn { border-top-color: #DC2626; }
  .kpi.sv { border-top-color: #7C3AED; }
  .kpi .lbl { font-size: 7.5px; font-weight: 700; color: #64748B; text-transform: uppercase; }
  .kpi .val { font-size: 12px; font-weight: 900; color: #0A2540; margin-top: 1px; }
  .kpi .sub { font-size: 8px; color: #475569; }
  table { width: 100%; border-collapse: collapse; }
  thead th { background: #0A2540; color: #FFFFFF; padding: 5px 4px; font-size: 8.5px; text-align: left; border: 1px solid #0A2540; }
  thead th.ctr { text-align: center; }
  thead th.num { text-align: right; }
  tbody td { padding: 4px; border: 1px solid #CBD5E1; vertical-align: top; font-size: 8.8px; }
  tbody tr.zebra { background: #F8FAFC; }
  td.ctr { text-align: center; white-space: nowrap; }
  td.cod { font-weight: 800; color: #0A2540; white-space: nowrap; }
  td.num { text-align: right; font-weight: 700; white-space: nowrap; }
  td.mat { font-size: 8px; color: #334155; max-width: 240px; }
  .qty { color: #64748B; }
  .sub { font-size: 7.5px; color: #64748B; margin-top: 1px; font-weight: 400; }
  .badge { display: inline-block; padding: 1px 5px; border-radius: 99px; font-size: 7.8px; font-weight: 800; white-space: nowrap; }
  tfoot td { background: #E0F2FE; border: 1px solid #0284C7; padding: 5px 4px; font-weight: 900; color: #0A2540; font-size: 9px; }
  tfoot td.num { text-align: right; white-space: nowrap; }
</style>
</head>
<body>
  <div class="hdr">
    <div class="hdr-l">
      ${op.logoDataUri ? `<img src="${op.logoDataUri}" alt="Logo" />` : ''}
      <div>
        <h1>RESUMEN DE ÓRDENES DE COMPRA (OC) Y SERVICIOS (SV)</h1>
        <div class="meta"><b>Período:</b> ${esc(op.periodoLabel)} · <b>Empresa:</b> ${esc(op.empresaLabel)}${op.filtrosTexto ? ` · ${esc(op.filtrosTexto)}` : ''}</div>
      </div>
    </div>
    <div class="hdr-r">
      <div><b>Emitido:</b> ${esc(generadoEl)}</div>
      ${tasaTxt ? `<div>${esc(tasaTxt)}</div>` : ''}
    </div>
  </div>

  <!-- Total General (Monto Neto con Impuestos incluidos) en la parte superior para cuadrar con facturas -->
  <div class="banner">
    <div>
      <div class="ttl">TOTAL GENERAL — MONTO NETO (CON IMPUESTOS INCLUIDOS) — PARA CUADRAR CON FACTURAS</div>
      <div class="big">Bs ${fmtMontoResumen(tot.totalBs)}${incUsd ? ` &nbsp;·&nbsp; $ ${fmtMontoResumen(tot.totalUsd)}` : ''}</div>
    </div>
    <div class="bd">
      <div>Monto Bruto (sin imp.): <b>Bs ${fmtMontoResumen(tot.totalNetoBs)}</b></div>
      <div>Total Impuestos: <b>Bs ${fmtMontoResumen(tot.totalIvaBs)}</b></div>
      ${tot.conRetencionCount > 0 ? `<div>Retenciones ISLR (${tot.conRetencionCount}): <b>Bs ${fmtMontoResumen(tot.totalRetencionBs)}</b></div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Registros</div><div class="val">${tot.total}</div><div class="sub">OC/CD: ${tot.ocCount} · SV: ${tot.svCount}</div></div>
    <div class="kpi sv"><div class="lbl">OC / CD</div><div class="val">Bs ${fmtMontoResumen(tot.ocBs)}</div><div class="sub">SV: Bs ${fmtMontoResumen(tot.svBs)}</div></div>
    <div class="kpi ok"><div class="lbl">Con Factura (Sí)</div><div class="val">${tot.conFacturaCount}</div><div class="sub">Bs ${fmtMontoResumen(tot.conFacturaBs)}</div></div>
    <div class="kpi warn"><div class="lbl">Sin Factura (No)</div><div class="val">${tot.sinFacturaCount + tot.justificadaCount}</div><div class="sub">Bs ${fmtMontoResumen(tot.sinFacturaBs + tot.justificadaBs)}${tot.justificadaCount > 0 ? ` (${tot.justificadaCount} just.)` : ''}</div></div>
    <div class="kpi"><div class="lbl">Con Retención</div><div class="val">${tot.conRetencionCount}</div><div class="sub">Bs ${fmtMontoResumen(tot.totalRetencionBs)}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        ${cols.map(renderTh).join('')}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr>
        ${totalCellsHtml}
      </tr>
    </tfoot>
  </table>
</body>
</html>`;
}
