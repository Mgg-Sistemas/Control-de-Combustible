// 📑 RESUMEN DE OC Y SV (Órdenes de Compra y Servicios) — Con estado de factura y materiales opcionales.
// Lógica 100% pura (sin React ni Supabase) para probarla directo en Node.

export type TipoResumenOcSv = 'OC' | 'REQ' | 'CD' | 'SV';
export type EstadoFacturaOcSv = 'con_factura' | 'sin_factura' | 'justificada';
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
  codigo: string;
  fecha: string; // YYYY-MM-DD
  empresaId?: string | null;
  empresaNombre: string;
  proveedor: string;
  proveedorRif?: string | null;
  statusCategoria: CategoriaStatusOcSv;
  statusLabel: string;
  estadoFactura: EstadoFacturaOcSv;
  numeroFactura?: string | null;
  facturaMotivo?: string | null;
  montoUsd: number;
  abonadoUsd: number;
  saldoUsd: number;
  montoBs?: number | null;
  materiales: MaterialResumenOcSv[];
}

export interface FiltrosResumenOcSv {
  desde?: string;
  hasta?: string;
  empresaId?: string;
  tipoFiltro: 'todas' | 'oc' | 'sv';
  statusFiltro: 'todos' | 'pagadas' | 'por_pagar' | 'aprobadas' | 'en_revision';
  facturaFiltro: 'todas' | EstadoFacturaOcSv;
  busqueda?: string;
}

export interface OpcionesSalidaResumenOcSv {
  /** Por defecto false: solo muestra monto. Al activar agrega materiales/renglones. */
  incluirMateriales: boolean;
  /** Por defecto false: muestra solo USD. Al activar agrega equivalente en Bs. */
  incluirBs: boolean;
  periodoLabel: string;
  empresaLabel: string;
  filtrosTexto?: string;
  tasaBcv?: number | null;
  logoDataUri?: string | null;
}

export interface TotalesResumenOcSv {
  total: number;
  totalUsd: number;
  totalBs: number;
  ocCount: number;
  ocUsd: number;
  svCount: number;
  svUsd: number;
  conFacturaCount: number;
  conFacturaUsd: number;
  sinFacturaCount: number;
  sinFacturaUsd: number;
  justificadaCount: number;
  justificadaUsd: number;
}

export const FILTROS_RESUMEN_OC_SV_DEFECTO: FiltrosResumenOcSv = {
  desde: '',
  hasta: '',
  empresaId: 'todas',
  tipoFiltro: 'todas',
  statusFiltro: 'todos',
  facturaFiltro: 'todas',
  busqueda: '',
};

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

/** Extrae el N° de factura desde los bloques `[FACTURA_CUENTA: Numero: ...]` si existe. */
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
  if (f.estadoFactura === 'justificada') return 'Justificada';
  return 'No';
}

export function etiquetaTipoResumen(t: TipoResumenOcSv): string {
  if (t === 'SV') return 'SV';
  if (t === 'CD') return 'CD';
  if (t === 'REQ') return 'REQ';
  return 'OC';
}

/** Construye una lista unificada, sin duplicados, de OC, REQ, CD y SV. */
export function construirFilasResumenOcSv(input: {
  cuentas: ReadonlyArray<any>;
  servicios: ReadonlyArray<any>;
  requerimientos: ReadonlyArray<any>;
  comprasDirectas: ReadonlyArray<any>;
  suppliers: ReadonlyArray<{ id: string; name?: string | null; rif?: string | null }>;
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

  // Indexar abonos si vienen pre-calculados como `_abonado`
  const reqProcesados = new Set<string>();
  const srvProcesados = new Set<string>();
  const cdProcesados = new Set<string>();
  const filas: FilaResumenOcSv[] = [];
  const tasaRef = Number(input.tasaBcv) || 0;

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

  // 1) Cuentas por pagar (no anuladas) — fuente primaria de estado de pago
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

    const montoUsd = r2(Number(c.monto) || 0);
    const abonadoUsd = r2(Number(c._abonado) || 0);
    const estadoNorm = String(c.estado || '').toLowerCase().trim();
    const estaPagada = estadoNorm === 'pagada' || Boolean(c.settled_at) || (montoUsd > 0 && abonadoUsd >= montoUsd - 0.01);
    const saldoUsd = estaPagada ? 0 : Math.max(0, r2(montoUsd - abonadoUsd));

    const apEstado = extraerEstadoAprobacionCxp(c.nota);
    let statusCategoria: CategoriaStatusOcSv = 'por_pagar';
    let statusLabel = 'Por pagar';
    if (estaPagada) {
      statusCategoria = 'pagada';
      statusLabel = 'Pagada';
    } else if (abonadoUsd > 0.01) {
      statusCategoria = 'abonada';
      statusLabel = 'Abonada';
    } else if (apEstado === 'pendiente') {
      statusCategoria = 'esperando_aprobacion';
      statusLabel = 'Esperando aprobación';
    } else if (apEstado === 'aprobado') {
      statusCategoria = 'por_pagar';
      statusLabel = 'Aprobada · Por pagar';
    }

    let tipo: TipoResumenOcSv = 'OC';
    if (srvVinc || /^SRV-/i.test(String(c.documento || ''))) tipo = 'SV';
    else if (cdVinc || cdId || /^CD-/i.test(String(c.documento || ''))) tipo = 'CD';
    else if (reqVinc && !c.order_id) tipo = 'REQ';

    const codigo =
      srvVinc?.code ||
      cdVinc?.code ||
      reqVinc?.code ||
      (c.documento && String(c.documento).trim()) ||
      (c.order_id ? `OC-${String(c.order_id).slice(0, 8).toUpperCase()}` : `CXP-${String(c.id).slice(0, 6).toUpperCase()}`);

    const fecha = String(
      srvVinc?.service_date || c.fecha_emision || c.settled_at || reqVinc?.created_at || c.created_at || '',
    ).slice(0, 10);

    const bsCalc = input.calcularBsCuentaFn ? input.calcularBsCuentaFn(c, reqVinc) : null;
    const montoBs = bsCalc && bsCalc > 0 ? r2(bsCalc) : tasaRef > 0 ? r2(montoUsd * tasaRef) : null;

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
            ? [{ nombre: String(c.concepto).trim(), cantidad: 1, unidad: 'u.', subtotalUsd: montoUsd }]
            : [];

    filas.push({
      id: c.id,
      tipo,
      codigo,
      fecha: fecha || '—',
      empresaId: empRes.id,
      empresaNombre: empRes.name || 'S.O.S LA GUAIRA',
      proveedor: sup?.name || String(c.contraparte || '').trim() || 'Sin proveedor',
      proveedorRif: sup?.rif || null,
      statusCategoria,
      statusLabel,
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      montoUsd,
      abonadoUsd: estaPagada ? montoUsd : abonadoUsd,
      saldoUsd,
      montoBs,
      materiales,
    });
  }

  // 2) Servicios (SV) que aún NO tienen cuenta en Por Pagar
  for (const s of input.servicios) {
    if (srvProcesados.has(s.id)) continue;
    const estFlujo = String(s.estado_flujo || '').toLowerCase();
    if (estFlujo === 'anulado' || estFlujo === 'rechazado') continue;

    const sup = s.supplier_id ? supMap.get(s.supplier_id) : null;
    const empNombre = (s.company_id ? compMap.get(s.company_id) : null) || 'S.O.S LA GUAIRA';
    const montoUsd = r2(Number(s.total) || 0);
    const fecha = String(s.service_date || s.created_at || '').slice(0, 10);

    let statusCategoria: CategoriaStatusOcSv = 'en_revision';
    let statusLabel = 'En revisión';
    if (estFlujo === 'aprobado_por_pagar') {
      statusCategoria = 'aprobada';
      statusLabel = 'Aprobada';
    } else if (estFlujo === 'observado_por_compras') {
      statusCategoria = 'en_revision';
      statusLabel = 'Observada';
    } else if (estFlujo === 'por_revision_compras') {
      statusCategoria = 'en_revision';
      statusLabel = 'Por revisión compras';
    } else {
      statusCategoria = 'en_revision';
      statusLabel = 'Registrado (sin enviar a CXP)';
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
      empresaId: s.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Sin proveedor',
      proveedorRif: sup?.rif || null,
      statusCategoria,
      statusLabel,
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      montoUsd,
      abonadoUsd: 0,
      saldoUsd: montoUsd,
      montoBs: tasaRef > 0 ? r2(montoUsd * tasaRef) : null,
      materiales: mapItemsSrv(s.items),
    });
  }

  // 3) Requerimientos vigentes sin cuenta en Por Pagar
  for (const r of input.requerimientos) {
    if (reqProcesados.has(r.id)) continue;
    const st = String(r.status || '').toLowerCase();
    if (['rechazado', 'anulado', 'cancelado', 'borrador'].includes(st)) continue;

    const sup = r.supplier_id ? supMap.get(r.supplier_id) : null;
    const empNombre = (r.company_id ? compMap.get(r.company_id) : null) || 'S.O.S LA GUAIRA';
    const materiales = mapItemsReqOCd(r.items);
    const subtotal = materiales.reduce((acc, m) => acc + (m.subtotalUsd || 0), 0);
    const iva = Number(r.iva_alicuota) || 0;
    const base = (Array.isArray(r.items) ? r.items : [])
      .filter((it: any) => !it.exento)
      .reduce((acc: number, it: any) => acc + (Number(it.qty) || 1) * (Number(it.price_usd ?? it.est_price ?? it.price) || 0), 0);
    const montoUsd = r2(subtotal + (base * iva) / 100);
    const fecha = String(r.created_at || '').slice(0, 10);

    let statusCategoria: CategoriaStatusOcSv = 'en_revision';
    let statusLabel = 'Pendiente (cotización)';
    let pagada = false;
    if (st === 'pagado') {
      statusCategoria = 'pagada';
      statusLabel = 'Pagada';
      pagada = true;
    } else if (st === 'recibido') {
      statusCategoria = 'recibida';
      statusLabel = 'Recibida en almacén';
    } else if (st === 'aprobado') {
      statusCategoria = 'aprobada';
      statusLabel = 'Aprobada';
    } else if (st === 'aclaratoria') {
      statusCategoria = 'en_revision';
      statusLabel = 'En aclaratoria';
    } else if (st === 'pendiente_pago') {
      statusCategoria = 'por_pagar';
      statusLabel = 'Por pagar';
    }

    const factura = resolverEstadoFactura({
      facturaUrls: [r.factura_url],
      textos: [r.observaciones, r.note],
    });

    filas.push({
      id: `req-${r.id}`,
      tipo: 'REQ',
      codigo: r.code || 'REQ-S/C',
      fecha: fecha || '—',
      empresaId: r.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Sin proveedor asignado',
      proveedorRif: sup?.rif || null,
      statusCategoria,
      statusLabel,
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      montoUsd,
      abonadoUsd: pagada ? montoUsd : 0,
      saldoUsd: pagada ? 0 : montoUsd,
      montoBs: tasaRef > 0 ? r2(montoUsd * tasaRef) : null,
      materiales,
    });
  }

  // 4) Compras de Contado / Urgentes (CD) sin cuenta espejo
  for (const cd of input.comprasDirectas) {
    if (cdProcesados.has(cd.id)) continue;
    if (input.esCompraDirectaAnuladaFn && input.esCompraDirectaAnuladaFn(cd)) continue;
    const sup = cd.supplier_id ? supMap.get(cd.supplier_id) : null;
    const empNombre = (cd.company_id ? compMap.get(cd.company_id) : null) || 'S.O.S LA GUAIRA';
    const montoUsd = r2(Number(cd.total) || 0);
    const fecha = String(cd.created_at || '').slice(0, 10);

    const factura = resolverEstadoFactura({
      facturaUrls: [cd.factura_url],
      textos: [cd.note],
    });

    filas.push({
      id: `cd-${cd.id}`,
      tipo: 'CD',
      codigo: cd.code || 'CD-S/C',
      fecha: fecha || '—',
      empresaId: cd.company_id || null,
      empresaNombre: empNombre,
      proveedor: sup?.name || 'Proveedor directo',
      proveedorRif: sup?.rif || null,
      statusCategoria: 'pagada',
      statusLabel: 'Pagada (Contado)',
      estadoFactura: factura.estado,
      numeroFactura: factura.numeroFactura,
      facturaMotivo: factura.motivo,
      montoUsd,
      abonadoUsd: montoUsd,
      saldoUsd: 0,
      montoBs: tasaRef > 0 ? r2(montoUsd * tasaRef) : null,
      materiales: mapItemsReqOCd(cd.items),
    });
  }

  // Ordenar por fecha descendente, luego código descendente
  filas.sort((a, b) => {
    const fA = /^\d{4}-\d{2}-\d{2}$/.test(a.fecha) ? a.fecha : '';
    const fB = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha) ? b.fecha : '';
    if (fA !== fB) return fB.localeCompare(fA);
    return b.codigo.localeCompare(a.codigo);
  });

  return filas;
}

/** Filtra el resumen OC / SV según fecha, empresa, tipo, status, factura y búsqueda. */
export function filtrarResumenOcSv(
  filas: ReadonlyArray<FilaResumenOcSv>,
  filtros: FiltrosResumenOcSv,
): FilaResumenOcSv[] {
  const q = normTxt(filtros.busqueda);
  return filas.filter((f) => {
    if (filtros.desde && /^\d{4}-\d{2}-\d{2}$/.test(f.fecha) && f.fecha < filtros.desde) return false;
    if (filtros.hasta && /^\d{4}-\d{2}-\d{2}$/.test(f.fecha) && f.fecha > filtros.hasta) return false;

    if (filtros.empresaId && filtros.empresaId !== 'todas' && f.empresaId !== filtros.empresaId) {
      return false;
    }

    if (filtros.tipoFiltro === 'sv' && f.tipo !== 'SV') return false;
    if (filtros.tipoFiltro === 'oc' && f.tipo === 'SV') return false;

    if (filtros.statusFiltro === 'pagadas' && f.statusCategoria !== 'pagada') return false;
    if (
      filtros.statusFiltro === 'por_pagar' &&
      !['por_pagar', 'abonada', 'esperando_aprobacion'].includes(f.statusCategoria)
    ) {
      return false;
    }
    if (filtros.statusFiltro === 'aprobadas' && f.statusCategoria !== 'aprobada' && f.statusCategoria !== 'recibida') {
      return false;
    }
    if (filtros.statusFiltro === 'en_revision' && f.statusCategoria !== 'en_revision') return false;

    if (filtros.facturaFiltro !== 'todas' && f.estadoFactura !== filtros.facturaFiltro) return false;

    if (q) {
      const hay = [
        f.codigo,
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
}

/** Calcula los KPIs de resumen del subconjunto filtrado. */
export function resumirTotalesOcSv(filas: ReadonlyArray<FilaResumenOcSv>): TotalesResumenOcSv {
  const out: TotalesResumenOcSv = {
    total: 0,
    totalUsd: 0,
    totalBs: 0,
    ocCount: 0,
    ocUsd: 0,
    svCount: 0,
    svUsd: 0,
    conFacturaCount: 0,
    conFacturaUsd: 0,
    sinFacturaCount: 0,
    sinFacturaUsd: 0,
    justificadaCount: 0,
    justificadaUsd: 0,
  };
  for (const f of filas) {
    out.total += 1;
    out.totalUsd = r2(out.totalUsd + f.montoUsd);
    out.totalBs = r2(out.totalBs + (Number(f.montoBs) || 0));
    if (f.tipo === 'SV') {
      out.svCount += 1;
      out.svUsd = r2(out.svUsd + f.montoUsd);
    } else {
      out.ocCount += 1;
      out.ocUsd = r2(out.ocUsd + f.montoUsd);
    }
    if (f.estadoFactura === 'con_factura') {
      out.conFacturaCount += 1;
      out.conFacturaUsd = r2(out.conFacturaUsd + f.montoUsd);
    } else if (f.estadoFactura === 'justificada') {
      out.justificadaCount += 1;
      out.justificadaUsd = r2(out.justificadaUsd + f.montoUsd);
    } else {
      out.sinFacturaCount += 1;
      out.sinFacturaUsd = r2(out.sinFacturaUsd + f.montoUsd);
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

/** Genera el HTML listo para PDF del Resumen OC y SV. */
export function generarResumenOcSvHtml(
  filas: ReadonlyArray<FilaResumenOcSv>,
  op: OpcionesSalidaResumenOcSv,
): string {
  const tot = resumirTotalesOcSv(filas);
  const incMat = Boolean(op.incluirMateriales);
  const incBs = Boolean(op.incluirBs);
  const tasaTxt = op.tasaBcv && op.tasaBcv > 0 ? `Tasa BCV: Bs ${fmtMontoResumen(op.tasaBcv)}` : '';
  const generadoEl = new Date().toLocaleString('es-VE');

  const badgeTipo = (t: TipoResumenOcSv) => {
    const bg = t === 'SV' ? '#EDE9FE' : t === 'CD' ? '#FEF3C7' : t === 'REQ' ? '#E0F2FE' : '#DCFCE7';
    const fg = t === 'SV' ? '#6D28D9' : t === 'CD' ? '#B45309' : t === 'REQ' ? '#0369A1' : '#15803D';
    return `<span class="badge" style="background:${bg};color:${fg}">${esc(etiquetaTipoResumen(t))}</span>`;
  };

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

  const badgeFactura = (f: FilaResumenOcSv) => {
    if (f.estadoFactura === 'con_factura') {
      const sub = f.numeroFactura ? `<div class="sub">${esc(f.numeroFactura)}</div>` : '';
      return `<span class="badge" style="background:#DCFCE7;color:#15803D">✓ Sí</span>${sub}`;
    }
    if (f.estadoFactura === 'justificada') {
      const sub = f.facturaMotivo ? `<div class="sub">${esc(f.facturaMotivo)}</div>` : '';
      return `<span class="badge" style="background:#FEF3C7;color:#B45309">Justificada</span>${sub}`;
    }
    return `<span class="badge" style="background:#FEE2E2;color:#B91C1C">No</span>`;
  };

  const rowsHtml = filas.length === 0
    ? `<tr><td colspan="${7 + (incMat ? 1 : 0) + (incBs ? 1 : 0)}" style="text-align:center;padding:18px;color:#64748B">No hay órdenes ni servicios con los filtros seleccionados.</td></tr>`
    : filas.map((f, i) => {
        const matCell = incMat
          ? `<td class="mat">${
              f.materiales.length === 0
                ? '—'
                : f.materiales.map((m) => `<div>• ${esc(m.nombre)} <span class="qty">(${esc(String(r2(m.cantidad)).replace('.', ','))} ${esc(m.unidad || 'u.')})</span></div>`).join('')
            }</td>`
          : '';
        const bsCell = incBs
          ? `<td class="num">${f.montoBs && f.montoBs > 0 ? `Bs ${fmtMontoResumen(f.montoBs)}` : '—'}</td>`
          : '';
        return `<tr class="${i % 2 === 1 ? 'zebra' : ''}">
          <td class="ctr">${badgeTipo(f.tipo)}</td>
          <td class="cod">${esc(f.codigo)}</td>
          <td class="ctr">${esc(fmtFechaCortaDmy(f.fecha))}</td>
          <td><b>${esc(f.proveedor)}</b>${f.proveedorRif ? `<div class="sub">${esc(f.proveedorRif)}</div>` : ''}</td>
          ${matCell}
          <td class="ctr">${badgeStatus(f)}</td>
          <td class="ctr">${badgeFactura(f)}</td>
          <td class="num">$ ${fmtMontoResumen(f.montoUsd)}</td>
          ${bsCell}
        </tr>`;
      }).join('');

  const colSpanLabel = 6 + (incMat ? 1 : 0);

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Resumen OC y SV</title>
<style>
  @page { size: landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 0; font-size: 10px; }
  .hdr { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #0284C7; padding-bottom: 8px; margin-bottom: 10px; }
  .hdr-l { display: flex; align-items: center; gap: 10px; }
  .hdr img { height: 42px; width: auto; object-fit: contain; }
  .hdr h1 { margin: 0; font-size: 16px; color: #0A2540; letter-spacing: 0.3px; }
  .hdr .meta { font-size: 9.5px; color: #475569; margin-top: 2px; }
  .hdr-r { text-align: right; font-size: 9px; color: #475569; }
  .kpis { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: nowrap; }
  .kpi { flex: 1; border: 1px solid #CBD5E1; border-top: 3px solid #0284C7; border-radius: 6px; padding: 6px 8px; background: #F8FAFC; }
  .kpi.ok { border-top-color: #16A34A; }
  .kpi.warn { border-top-color: #DC2626; }
  .kpi.sv { border-top-color: #7C3AED; }
  .kpi .lbl { font-size: 8px; font-weight: 700; color: #64748B; text-transform: uppercase; }
  .kpi .val { font-size: 13px; font-weight: 900; color: #0A2540; margin-top: 2px; }
  .kpi .sub { font-size: 8.5px; color: #475569; margin-top: 1px; }
  table { width: 100%; border-collapse: collapse; }
  thead th { background: #0A2540; color: #FFFFFF; padding: 6px 5px; font-size: 9px; text-align: left; border: 1px solid #0A2540; }
  thead th.ctr { text-align: center; }
  thead th.num { text-align: right; }
  tbody td { padding: 5px; border: 1px solid #CBD5E1; vertical-align: top; font-size: 9.5px; }
  tbody tr.zebra { background: #F8FAFC; }
  td.ctr { text-align: center; white-space: nowrap; }
  td.cod { font-weight: 800; color: #0A2540; white-space: nowrap; }
  td.num { text-align: right; font-weight: 800; white-space: nowrap; }
  td.mat { font-size: 8.5px; color: #334155; max-width: 260px; }
  .qty { color: #64748B; }
  .sub { font-size: 8px; color: #64748B; margin-top: 1px; }
  .badge { display: inline-block; padding: 2px 6px; border-radius: 99px; font-size: 8.5px; font-weight: 800; white-space: nowrap; }
  tfoot td { background: #E0F2FE; border: 1px solid #0284C7; padding: 6px 5px; font-weight: 900; color: #0A2540; font-size: 10px; }
  tfoot td.num { text-align: right; white-space: nowrap; }
</style>
</head>
<body>
  <div class="hdr">
    <div class="hdr-l">
      ${op.logoDataUri ? `<img src="${op.logoDataUri}" alt="Logo" />` : ''}
      <div>
        <h1>RESUMEN DE ÓRDENES (OC) Y SERVICIOS (SV)</h1>
        <div class="meta"><b>Período:</b> ${esc(op.periodoLabel)} · <b>Empresa:</b> ${esc(op.empresaLabel)}${op.filtrosTexto ? ` · ${esc(op.filtrosTexto)}` : ''}</div>
      </div>
    </div>
    <div class="hdr-r">
      <div><b>Emitido:</b> ${esc(generadoEl)}</div>
      ${tasaTxt ? `<div>${esc(tasaTxt)}</div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="lbl">Total Registros</div><div class="val">${tot.total}</div><div class="sub">$ ${fmtMontoResumen(tot.totalUsd)}</div></div>
    <div class="kpi"><div class="lbl">OC / REQ / CD</div><div class="val">${tot.ocCount}</div><div class="sub">$ ${fmtMontoResumen(tot.ocUsd)}</div></div>
    <div class="kpi sv"><div class="lbl">Servicios (SV)</div><div class="val">${tot.svCount}</div><div class="sub">$ ${fmtMontoResumen(tot.svUsd)}</div></div>
    <div class="kpi ok"><div class="lbl">Con Factura</div><div class="val">${tot.conFacturaCount}</div><div class="sub">$ ${fmtMontoResumen(tot.conFacturaUsd)}</div></div>
    <div class="kpi warn"><div class="lbl">Sin Factura</div><div class="val">${tot.sinFacturaCount}</div><div class="sub">$ ${fmtMontoResumen(tot.sinFacturaUsd)}${tot.justificadaCount > 0 ? ` · ${tot.justificadaCount} just.` : ''}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="ctr" style="width:48px">Tipo</th>
        <th style="width:92px">Código</th>
        <th class="ctr" style="width:70px">Fecha</th>
        <th>Proveedor</th>
        ${incMat ? '<th>Materiales / Detalle</th>' : ''}
        <th class="ctr" style="width:118px">Status</th>
        <th class="ctr" style="width:96px">Factura</th>
        <th class="num" style="width:95px">Monto ($)</th>
        ${incBs ? '<th class="num" style="width:105px">Monto (Bs)</th>' : ''}
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="${colSpanLabel}" style="text-align:right">TOTAL (${tot.total} registros):</td>
        <td class="num">$ ${fmtMontoResumen(tot.totalUsd)}</td>
        ${incBs ? `<td class="num">Bs ${fmtMontoResumen(tot.totalBs)}</td>` : ''}
      </tr>
    </tfoot>
  </table>
</body>
</html>`;
}
