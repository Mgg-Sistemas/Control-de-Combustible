// ============================================================================
// 📊 INTELIGENCIA DE FLOTA Y TRAZABILIDAD DE INVERSIÓN POR EQUIPO Y MARCA
// ============================================================================
// Módulo 100% puro (sin red ni llamadas a Supabase):
//  - Unifica Servicios/Mano de Obra (SRV), Cuentas por Pagar directas (ej. Emilio),
//    Requerimientos (REQ), Compras Directas (CD), Órdenes de Servicio de Taller y
//    Servicios Preventivos, EVITANDO DOBLE CONTEO cuando un SRV/REQ genera su CXP.
//  - Calcula el Expediente Integral por Máquina/Vehículo (Mano de Obra vs Repuestos,
//    sistemas reparados, cambios de filtro/aceite, horas trabajadas y $/h).
//  - Calcula el Comparativo Gerencial por Marca/Modelo (ej. Payloader XCMG vs Lovol).
//  - Genera el cuerpo HTML y nombre de archivo de ambos reportes PDF (todo escapado,
//    y cualquier sección/columna apagada no deja rastro en el papel).
// ============================================================================

import type {
  Cuenta,
  DirectPurchase,
  InventoryRequirement,
  ServicioRecord,
  TipoGastoServicio,
} from '../types/database';
import { esCompraDirectaAnulada } from './comprasDirectas';
import {
  detectarEquipoEnTextoLibre,
  detectarSistemaYTipoGasto,
  etiquetaMaquinariaConPlaca,
  etiquetaVehiculoConPlaca,
  extraerRenglonesDeConceptoLibre,
  MaquinariaMin,
  normalizarFamiliaEquipo,
  normalizarMarcaEquipo,
  normTxt,
  placaVisible,
  resolverDesgloseMaquinasDeCuenta,
  cuentaEsDeServicio,
  VehiculoMin,
} from './serviciosManoObra';

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export function escHtmlFlota(t: unknown): string {
  return String(t ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string),
  );
}

function miles(n: number, dec = 2): string {
  const v = Math.round(Math.abs(Number(n) || 0) * 10 ** dec) / 10 ** dec;
  const [ent, d] = v.toFixed(dec).split('.');
  const conPuntos = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${(Number(n) || 0) < 0 && v !== 0 ? '-' : ''}${conPuntos}${d ? `,${d}` : ''}`;
}

export const fmtUsdFlota = (n: number): string => `$${miles(n, 2)}`;
export const fmtBsFlota = (n: number): string => `Bs ${miles(n, 2)}`;
export const fmtFechaFlota = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '').trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
};

export interface TallerOrdenMin {
  id: string;
  machinery_id: string;
  service_date: string;
  origen?: string | null;
  technician?: string | null;
  provider?: string | null;
  intervenciones?: string[] | null;
  problem?: string | null;
  work_done?: string | null;
  notes?: string | null;
  parts?: Array<{ quantity?: number | null; description: string; estado?: string | null }> | null;
}

export interface PreventivoMin {
  id: string;
  machinery_id: string;
  fecha_servicio: string;
  notas?: string | null;
  realizado_por_nombre?: string | null;
  anulado?: boolean | null;
}

export interface LecturaHorasMin {
  machinery_id: string;
  round_date: string;
  horas?: number | null;
  valida?: boolean | null;
}

export interface ProveedorMin {
  id: string;
  name: string;
}

export type FuenteEventoFlota =
  | 'servicio'
  | 'por_pagar'
  | 'requerimiento'
  | 'compra_directa'
  | 'taller'
  | 'preventivo';

export type EstadoPagoEventoFlota = 'pagada' | 'abonada' | 'pendiente' | 'sin_cxp';

export interface EventoEquipoFlota {
  id: string;
  destinoTipo: 'maquinaria' | 'vehiculo';
  machineryId: string | null;
  vehicleId: string | null;
  equipoLabel: string;
  placa: string;
  fecha: string; // AAAA-MM-DD
  fuente: FuenteEventoFlota;
  codigo: string;
  proveedor: string;
  sistema: string;
  tipoGasto: TipoGastoServicio;
  descripcion: string;
  montoUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
  estadoPago: EstadoPagoEventoFlota;
  esCambioFiltroAceite: boolean;
  esFallaCorrectiva: boolean;
  esVinculoDetectado: boolean;
}

export interface EntradaDatosFlota {
  machinery: ReadonlyArray<MaquinariaMin>;
  vehicles: ReadonlyArray<VehiculoMin>;
  suppliers?: ReadonlyArray<ProveedorMin>;
  servicios?: ReadonlyArray<ServicioRecord>;
  cuentas?: ReadonlyArray<Cuenta>;
  abonosPorCuenta?: ReadonlyMap<string, number>;
  requirements?: ReadonlyArray<InventoryRequirement>;
  directPurchases?: ReadonlyArray<DirectPurchase>;
  tallerOrdenes?: ReadonlyArray<TallerOrdenMin>;
  preventivos?: ReadonlyArray<PreventivoMin>;
  lecturasHoras?: ReadonlyArray<LecturaHorasMin>;
}

function isoDia(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return m ? m[1] : '';
}

function dentroDeRango(fecha: string, desde?: string | null, hasta?: string | null): boolean {
  const d = desde ? isoDia(desde) : '';
  const h = hasta ? isoDia(hasta) : '';
  if (!fecha) return !d && !h;
  if (d && fecha < d) return false;
  if (h && fecha > h) return false;
  return true;
}

function calcularPagoCuenta(
  c: Cuenta | null | undefined,
  abonosPorCuenta?: ReadonlyMap<string, number>,
): { estado: EstadoPagoEventoFlota; factorPagado: number } {
  if (!c) return { estado: 'sin_cxp', factorPagado: 0 };
  if (c.estado === 'pagada') return { estado: 'pagada', factorPagado: 1 };
  const monto = Number(c.monto) || 0;
  const ab = abonosPorCuenta?.get(c.id) ?? 0;
  if (monto > 0 && ab >= monto - 0.009) return { estado: 'pagada', factorPagado: 1 };
  if (ab > 0 && monto > 0) return { estado: 'abonada', factorPagado: Math.min(1, ab / monto) };
  return { estado: 'pendiente', factorPagado: 0 };
}

function extraerDespachoMaquinaReq(
  observaciones: string | null | undefined,
  machinery: ReadonlyArray<MaquinariaMin>,
): MaquinariaMin | null {
  if (!observaciones) return null;
  const mCod = observaciones.match(/"maquinariaCodigo"\s*:\s*"([^"]+)"/i);
  const mPl = observaciones.match(/"maquinariaPlaca"\s*:\s*"([^"]+)"/i);
  const cod = mCod?.[1] ? normTxt(mCod[1]) : '';
  const pl = mPl?.[1] ? placaVisible(mPl[1]) : '';
  if (pl && pl !== 'SIN PLACA') {
    const porPlaca = machinery.find((m) => placaVisible(m.plate) === pl);
    if (porPlaca) return porPlaca;
  }
  if (cod) {
    const exactas = machinery.filter((m) => normTxt(m.code) === cod);
    if (exactas.length === 1) return exactas[0];
  }
  return null;
}

function precioLineaReqUsd(it: InventoryRequirement['items'][number], tasaRef = 0): number {
  const qty = Number(it.qty) || 0;
  if (!(qty > 0)) return 0;
  if (it.modo_precio === 'total' && (Number(it.total_usd) || 0) > 0) {
    return r2(Number(it.total_usd) || 0);
  }
  if ((Number(it.price_usd) || 0) > 0) {
    return r2(qty * (Number(it.price_usd) || 0));
  }
  const cur = String(it.currency || 'USD').toUpperCase();
  if (cur === 'USD') {
    return r2(qty * (Number(it.est_price) || 0));
  }
  const rate = Number(it.exchange_rate) || tasaRef || 0;
  return rate > 0 ? r2((qty * (Number(it.est_price) || 0)) / rate) : 0;
}

/**
 * Consolida TODOS los eventos técnicos y económicos de la flota sin duplicar montos.
 */
export function consolidarEventosFlota(
  data: EntradaDatosFlota,
  filtro?: { desde?: string | null; hasta?: string | null },
): EventoEquipoFlota[] {
  const {
    machinery,
    vehicles,
    suppliers = [],
    servicios = [],
    cuentas = [],
    abonosPorCuenta,
    requirements = [],
    directPurchases = [],
    tallerOrdenes = [],
    preventivos = [],
  } = data;

  const supMap = new Map(suppliers.map((s) => [s.id, s.name]));
  const maqMap = new Map(machinery.map((m) => [m.id, m]));
  const vehMap = new Map(vehicles.map((v) => [v.id, v]));

  const cuentasPorPagar = cuentas.filter((c) => c.tipo === 'por_pagar');
  const cuentasConsumidasIds = new Set<string>();
  const eventos: EventoEquipoFlota[] = [];

  // ── 1. SERVICIOS (SRV-####) ─────────────────────────────────────────────────
  for (const srv of servicios) {
    if (!srv || srv.code === 'AC-CATALOG-MASTER') continue;
    const ctaVinc = cuentasPorPagar.find((c) => cuentaEsDeServicio(c, srv)) ?? null;
    if (ctaVinc) {
      cuentasConsumidasIds.add(ctaVinc.id);
      if (ctaVinc.estado === 'anulada') continue; // cuenta anulada en tesorería no suma gasto
    }
    const fecha = isoDia(srv.service_date) || isoDia(srv.created_at);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;

    const montoTotalSrv = r2(ctaVinc ? Number(ctaVinc.monto) || Number(srv.total) || 0 : Number(srv.total) || 0);
    const desglose = resolverDesgloseMaquinasDeCuenta(
      ctaVinc ?? ({
        id: srv.id,
        tipo: 'por_pagar',
        supplier_id: srv.supplier_id,
        company_id: srv.company_id,
        contraparte: null,
        order_id: null,
        servicio_id: srv.id,
        concepto: srv.note || srv.code,
        documento: srv.code,
        factura_url: srv.factura_url,
        prioridad: null,
        monto: montoTotalSrv,
        moneda: 'USD',
        fecha_emision: fecha,
        fecha_vencimiento: null,
        estado: 'pendiente',
        nota: srv.note,
        created_by: srv.created_by,
        created_at: srv.created_at,
        updated_at: srv.created_at,
      } as Cuenta),
      { servicios: [srv], machinery, vehicles },
    );

    const pagoInfo = calcularPagoCuenta(ctaVinc, abonosPorCuenta);
    const provNombre =
      (srv.supplier_id ? supMap.get(srv.supplier_id) : null) ||
      (ctaVinc?.supplier_id ? supMap.get(ctaVinc.supplier_id) : null) ||
      ctaVinc?.contraparte ||
      'Proveedor / Mecánico';

    desglose.forEach((d, idx) => {
      if (d.destino_tipo === 'obra') return; // Obras no son unidades de flota
      let machId = d.machinery_id || null;
      let vehId = d.vehicle_id || null;
      let esDetectado = false;
      if (!machId && !vehId) {
        const detLibre = detectarEquipoEnTextoLibre(`${d.equipo_label} ${d.detalle || ''} ${srv.note || ''}`, machinery, vehicles);
        if (!detLibre) return;
        machId = detLibre.machinery_id;
        vehId = detLibre.vehicle_id;
        esDetectado = true;
      }
      const maq = machId ? maqMap.get(machId) : null;
      const veh = vehId ? vehMap.get(vehId) : null;
      const eqLabel = maq
        ? etiquetaMaquinariaConPlaca(maq)
        : veh
          ? etiquetaVehiculoConPlaca(veh)
          : d.equipo_label;
      const placa = maq ? placaVisible(maq.plate) : veh ? placaVisible(veh.plate) : placaVisible(d.placa);
      const clasif = detectarSistemaYTipoGasto(d.detalle, '', '', d.sistema, d.tipo_gasto);
      const mUsd = r2(d.monto_usd);
      const pagUsd = r2(mUsd * pagoInfo.factorPagado);
      const pendUsd = pagoInfo.estado === 'sin_cxp' ? 0 : Math.max(0, r2(mUsd - pagUsd));

      eventos.push({
        id: `srv:${srv.id}:${idx}`,
        destinoTipo: vehId ? 'vehiculo' : 'maquinaria',
        machineryId: machId,
        vehicleId: vehId,
        equipoLabel: eqLabel,
        placa,
        fecha,
        fuente: 'servicio',
        codigo: srv.numero_factura ? `${srv.code} · Fact. ${srv.numero_factura}` : srv.code,
        proveedor: provNombre,
        sistema: clasif.sistemaPrincipal,
        tipoGasto: clasif.tipoGasto,
        descripcion: d.detalle || clasif.sistemaPrincipal,
        montoUsd: mUsd,
        pagadoUsd: pagUsd,
        pendienteUsd: pendUsd,
        estadoPago: pagoInfo.estado,
        esCambioFiltroAceite: clasif.esCambioFiltroAceite,
        esFallaCorrectiva: !clasif.esCambioFiltroAceite,
        esVinculoDetectado: esDetectado,
      });
    });
  }

  // ── 2. REQUERIMIENTOS APROBADOS / RECIBIDOS / PAGADOS (REQ-####) ────────────
  for (const req of requirements) {
    if (!req || req.status === 'rechazado' || req.status === 'pendiente' || req.status === 'aclaratoria_solicitada') {
      continue;
    }
    const ctaVinc =
      cuentasPorPagar.find(
        (c) =>
          c.inventory_requirement_id === req.id ||
          (req.code && String(c.documento || '').trim().toUpperCase() === req.code.trim().toUpperCase()),
      ) ?? null;
    if (ctaVinc) {
      cuentasConsumidasIds.add(ctaVinc.id);
      if (ctaVinc.estado === 'anulada') continue;
    }

    const fecha = isoDia(ctaVinc?.fecha_emision) || isoDia(req.decided_at) || isoDia(req.created_at);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;

    // Resolver equipo cabecera (explícito -> cuenta -> despacho almacén -> texto libre)
    const maqDesp = extraerDespachoMaquinaReq(req.observaciones, machinery);
    const detCabecera =
      !req.machinery_id && !req.vehicle_id && !ctaVinc?.machinery_id && !ctaVinc?.vehicle_id && !maqDesp
        ? detectarEquipoEnTextoLibre(`${req.title || ''} ${req.note || ''} ${ctaVinc?.concepto || ''}`, machinery, vehicles)
        : null;

    const headMachId = req.machinery_id || ctaVinc?.machinery_id || maqDesp?.id || detCabecera?.machinery_id || null;
    const headVehId = req.vehicle_id || ctaVinc?.vehicle_id || detCabecera?.vehicle_id || null;
    const headEsDetectado = Boolean(!req.machinery_id && !req.vehicle_id && !ctaVinc?.machinery_id && !ctaVinc?.vehicle_id && (maqDesp || detCabecera));

    const itemsReq = Array.isArray(req.items) ? req.items : [];
    const alic = Number(req.iva_alicuota ?? ctaVinc?.alicuota_iva ?? 0) || 0;
    const mTasaNota = String(ctaVinc?.nota || '').match(/\(Bs\s*([\d.]+)\s*por \$\)/);
    const tasaRef = mTasaNota ? Number(mTasaNota[1]) || 0 : 0;

    const lineasConPrecio = itemsReq
      .map((it) => {
        const base = precioLineaReqUsd(it, tasaRef);
        const conIva = !it.exento && alic > 0 ? r2(base * (1 + alic / 100)) : base;
        return { it, monto: conIva };
      })
      .filter((x) => (Number(x.it.qty) || 0) > 0);

    const sumaLineas = lineasConPrecio.reduce((s, x) => s + x.monto, 0);
    const totalObjetivo = ctaVinc && (Number(ctaVinc.monto) || 0) > 0 ? r2(Number(ctaVinc.monto) || 0) : r2(sumaLineas);
    const pagoInfo = calcularPagoCuenta(ctaVinc, abonosPorCuenta);
    const provGeneral =
      (req.supplier_id ? supMap.get(req.supplier_id) : null) ||
      (ctaVinc?.supplier_id ? supMap.get(ctaVinc.supplier_id) : null) ||
      'Proveedor Requerimiento';

    let acum = 0;
    lineasConPrecio.forEach(({ it, monto }, idx) => {
      const mLinea =
        sumaLineas > 0
          ? idx === lineasConPrecio.length - 1
            ? r2(totalObjetivo - acum)
            : r2((monto / sumaLineas) * totalObjetivo)
          : 0;
      acum = r2(acum + mLinea);

      const machId = it.machinery_id || headMachId;
      const vehId = it.vehicle_id || headVehId;
      if (!machId && !vehId) return;

      const maq = machId ? maqMap.get(machId) : null;
      const veh = vehId ? vehMap.get(vehId) : null;
      const eqLabel = maq
        ? etiquetaMaquinariaConPlaca(maq)
        : veh
          ? etiquetaVehiculoConPlaca(veh)
          : it.machine_label || 'EQUIPO · Placa: SIN PLACA';
      const placa = maq ? placaVisible(maq.plate) : veh ? placaVisible(veh.plate) : 'SIN PLACA';
      const clasif = detectarSistemaYTipoGasto(`${it.name} ${it.note || ''} ${req.title || ''}`, 'REPUESTO', 'REPUESTO', it.sistema, 'repuesto');
      const pagUsd = r2(mLinea * pagoInfo.factorPagado);
      const pendUsd = pagoInfo.estado === 'sin_cxp' ? 0 : Math.max(0, r2(mLinea - pagUsd));

      eventos.push({
        id: `req:${req.id}:${idx}`,
        destinoTipo: vehId ? 'vehiculo' : 'maquinaria',
        machineryId: machId,
        vehicleId: vehId,
        equipoLabel: eqLabel,
        placa,
        fecha,
        fuente: 'requerimiento',
        codigo: req.code || 'REQ',
        proveedor: it.supplier_name || (it.supplier_id ? supMap.get(it.supplier_id) : null) || provGeneral,
        sistema: clasif.sistemaPrincipal,
        tipoGasto: 'repuesto',
        descripcion: `${it.name} (${it.qty} ${it.unit || 'und'})`,
        montoUsd: Math.max(0, mLinea),
        pagadoUsd: pagUsd,
        pendienteUsd: pendUsd,
        estadoPago: pagoInfo.estado,
        esCambioFiltroAceite: clasif.esCambioFiltroAceite,
        esFallaCorrectiva: !clasif.esCambioFiltroAceite,
        esVinculoDetectado: Boolean(!it.machinery_id && !it.vehicle_id && headEsDetectado),
      });
    });
  }

  // ── 3. COMPRAS DIRECTAS (CD-####) ───────────────────────────────────────────
  for (const cd of directPurchases) {
    if (!cd || esCompraDirectaAnulada(cd)) continue;
    const ctaVinc =
      cuentasPorPagar.find(
        (c) =>
          (cd.id && String(c.nota || '').includes(`[COMPRA_DIRECTA_ID:${cd.id}]`)) ||
          (cd.code && String(c.documento || '').trim().toUpperCase() === cd.code.trim().toUpperCase()),
      ) ?? null;
    if (ctaVinc) {
      cuentasConsumidasIds.add(ctaVinc.id);
      if (ctaVinc.estado === 'anulada') continue;
    }

    const fecha = isoDia(cd.created_at);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;

    const detCabecera =
      !cd.machinery_id && !cd.vehicle_id
        ? detectarEquipoEnTextoLibre(`${cd.note || ''} ${(cd.items || []).map((x) => x.description).join(' ')}`, machinery, vehicles)
        : null;
    const headMachId = cd.machinery_id || ctaVinc?.machinery_id || detCabecera?.machinery_id || null;
    const headVehId = cd.vehicle_id || ctaVinc?.vehicle_id || detCabecera?.vehicle_id || null;
    const headEsDetectado = Boolean(!cd.machinery_id && !cd.vehicle_id && !ctaVinc?.machinery_id && !ctaVinc?.vehicle_id && detCabecera);

    const itemsCd = (cd.items || []).filter((it) => (Number(it.qty) || 0) > 0);
    const alic = Number(cd.alicuota_iva ?? 0) || 0;
    const lineasBrutas = itemsCd.map((it) => {
      const base = (Number(it.qty) || 0) * (Number(it.price) || 0);
      const monto = !it.exento && alic > 0 ? r2(base * (1 + alic / 100)) : r2(base);
      return { it, monto };
    });
    const sumaBruta = lineasBrutas.reduce((s, x) => s + x.monto, 0);
    const totalCd = r2(Number(cd.total) || sumaBruta);
    const pagoInfo = calcularPagoCuenta(ctaVinc, abonosPorCuenta);
    const provNombre = (cd.supplier_id ? supMap.get(cd.supplier_id) : null) || 'Compra Directa';

    let acum = 0;
    lineasBrutas.forEach(({ it, monto }, idx) => {
      const mLinea =
        sumaBruta > 0
          ? idx === lineasBrutas.length - 1
            ? r2(totalCd - acum)
            : r2((monto / sumaBruta) * totalCd)
          : 0;
      acum = r2(acum + mLinea);

      const machId = it.machinery_id || headMachId;
      const vehId = it.vehicle_id || headVehId;
      if (!machId && !vehId) return;

      const maq = machId ? maqMap.get(machId) : null;
      const veh = vehId ? vehMap.get(vehId) : null;
      const eqLabel = maq
        ? etiquetaMaquinariaConPlaca(maq)
        : veh
          ? etiquetaVehiculoConPlaca(veh)
          : it.machine_label || 'EQUIPO · Placa: SIN PLACA';
      const placa = maq ? placaVisible(maq.plate) : veh ? placaVisible(veh.plate) : 'SIN PLACA';
      const clasif = detectarSistemaYTipoGasto(`${it.description} ${cd.note || ''}`, cd.category, 'REPUESTO', it.sistema, 'repuesto');
      const pagUsd = r2(mLinea * pagoInfo.factorPagado);
      const pendUsd = pagoInfo.estado === 'sin_cxp' ? 0 : Math.max(0, r2(mLinea - pagUsd));

      eventos.push({
        id: `cd:${cd.id}:${idx}`,
        destinoTipo: vehId ? 'vehiculo' : 'maquinaria',
        machineryId: machId,
        vehicleId: vehId,
        equipoLabel: eqLabel,
        placa,
        fecha,
        fuente: 'compra_directa',
        codigo: cd.code || 'CD',
        proveedor: provNombre,
        sistema: clasif.sistemaPrincipal,
        tipoGasto: 'repuesto',
        descripcion: `${it.description} (${it.qty} ${it.unit || 'und'})`,
        montoUsd: Math.max(0, mLinea),
        pagadoUsd: pagUsd,
        pendienteUsd: pendUsd,
        estadoPago: pagoInfo.estado,
        esCambioFiltroAceite: clasif.esCambioFiltroAceite,
        esFallaCorrectiva: !clasif.esCambioFiltroAceite,
        esVinculoDetectado: Boolean(!it.machinery_id && !it.vehicle_id && headEsDetectado),
      });
    });
  }

  // ── 4. CUENTAS POR PAGAR DIRECTAS (ej. Facturero de Emilio sin SRV/REQ/CD) ──
  for (const cta of cuentasPorPagar) {
    if (!cta || cuentasConsumidasIds.has(cta.id) || cta.estado === 'anulada') continue;
    // Si tiene inventory_requirement_id aunque el req no estuviera en la lista filtrada, ya le pertenece a REQ
    if (cta.inventory_requirement_id) continue;

    const fecha = isoDia(cta.fecha_emision) || isoDia(cta.created_at);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;

    const esExplicita = Boolean(
      (Array.isArray(cta.equipos_desglose) && cta.equipos_desglose.length > 0) ||
        cta.machinery_id ||
        cta.vehicle_id,
    );
    const desglose = resolverDesgloseMaquinasDeCuenta(cta, { servicios, machinery, vehicles });
    if (desglose.length === 0) continue;

    const pagoInfo = calcularPagoCuenta(cta, abonosPorCuenta);
    const provNombre = (cta.supplier_id ? supMap.get(cta.supplier_id) : null) || cta.contraparte || 'Proveedor';

    desglose.forEach((d, idx) => {
      if (d.destino_tipo === 'obra') return;
      const machId = d.machinery_id || null;
      const vehId = d.vehicle_id || null;
      if (!machId && !vehId) return;

      const maq = machId ? maqMap.get(machId) : null;
      const veh = vehId ? vehMap.get(vehId) : null;
      const eqLabel = maq
        ? etiquetaMaquinariaConPlaca(maq)
        : veh
          ? etiquetaVehiculoConPlaca(veh)
          : d.equipo_label;
      const placa = maq ? placaVisible(maq.plate) : veh ? placaVisible(veh.plate) : placaVisible(d.placa);
      const clasif = detectarSistemaYTipoGasto(d.detalle || cta.concepto, '', '', d.sistema, d.tipo_gasto);
      const mUsd = r2(d.monto_usd);
      const pagUsd = r2(mUsd * pagoInfo.factorPagado);
      const pendUsd = Math.max(0, r2(mUsd - pagUsd));

      eventos.push({
        id: `cxp:${cta.id}:${idx}`,
        destinoTipo: vehId ? 'vehiculo' : 'maquinaria',
        machineryId: machId,
        vehicleId: vehId,
        equipoLabel: eqLabel,
        placa,
        fecha,
        fuente: 'por_pagar',
        codigo: d.factura_nro || cta.documento || 'CXP',
        proveedor: provNombre,
        sistema: clasif.sistemaPrincipal,
        tipoGasto: clasif.tipoGasto,
        descripcion: d.detalle || cta.concepto,
        montoUsd: mUsd,
        pagadoUsd: pagUsd,
        pendienteUsd: pendUsd,
        estadoPago: pagoInfo.estado,
        esCambioFiltroAceite: clasif.esCambioFiltroAceite,
        esFallaCorrectiva: !clasif.esCambioFiltroAceite,
        esVinculoDetectado: !esExplicita,
      });
    });
  }

  // Conjunto de (machineryId + fecha) que ya registraron cambio de filtro/aceite para no inflar el contador
  const filtrosPorMaquinaDia = new Set<string>();
  for (const ev of eventos) {
    if (ev.esCambioFiltroAceite && ev.machineryId && ev.fecha) {
      filtrosPorMaquinaDia.add(`${ev.machineryId}:${ev.fecha}`);
    }
  }

  // ── 5. ÓRDENES DE SERVICIO DE TALLER (sin dinero · ficha técnica) ───────────
  for (const ord of tallerOrdenes) {
    if (!ord?.machinery_id) continue;
    const fecha = isoDia(ord.service_date);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;
    const maq = maqMap.get(ord.machinery_id);
    if (!maq) continue;

    const partesTxt = (ord.parts || [])
      .map((p) => `${p.quantity ? `${p.quantity}× ` : ''}${p.description}`)
      .join(', ');
    const intervTxt = (ord.intervenciones || []).join(', ');
    const textoCompleto = [intervTxt, ord.problem, ord.work_done, partesTxt, ord.notes].filter(Boolean).join(' · ');
    const clasif = detectarSistemaYTipoGasto(textoCompleto);
    const keyFiltro = `${ord.machinery_id}:${fecha}`;
    const cuentaComoFiltroNuevo = clasif.esCambioFiltroAceite && !filtrosPorMaquinaDia.has(keyFiltro);
    if (cuentaComoFiltroNuevo && fecha) filtrosPorMaquinaDia.add(keyFiltro);

    eventos.push({
      id: `taller:${ord.id}`,
      destinoTipo: 'maquinaria',
      machineryId: ord.machinery_id,
      vehicleId: null,
      equipoLabel: etiquetaMaquinariaConPlaca(maq),
      placa: placaVisible(maq.plate),
      fecha,
      fuente: 'taller',
      codigo: 'TALLER',
      proveedor: ord.provider || ord.technician || 'Taller Interno',
      sistema: clasif.sistemaPrincipal,
      tipoGasto: 'mano_obra',
      descripcion: textoCompleto || 'Servicio registrado en Taller',
      montoUsd: 0,
      pagadoUsd: 0,
      pendienteUsd: 0,
      estadoPago: 'sin_cxp',
      esCambioFiltroAceite: cuentaComoFiltroNuevo,
      esFallaCorrectiva: !clasif.esCambioFiltroAceite,
      esVinculoDetectado: false,
    });
  }

  // ── 6. SERVICIOS PREVENTIVOS (cambios de filtro/aceite por horómetro) ───────
  for (const prev of preventivos) {
    if (!prev?.machinery_id || prev.anulado) continue;
    const fecha = isoDia(prev.fecha_servicio);
    if (!dentroDeRango(fecha, filtro?.desde, filtro?.hasta)) continue;
    const maq = maqMap.get(prev.machinery_id);
    if (!maq) continue;

    const keyFiltro = `${prev.machinery_id}:${fecha}`;
    const cuentaComoFiltroNuevo = !filtrosPorMaquinaDia.has(keyFiltro);
    if (cuentaComoFiltroNuevo && fecha) filtrosPorMaquinaDia.add(keyFiltro);

    eventos.push({
      id: `prev:${prev.id}`,
      destinoTipo: 'maquinaria',
      machineryId: prev.machinery_id,
      vehicleId: null,
      equipoLabel: etiquetaMaquinariaConPlaca(maq),
      placa: placaVisible(maq.plate),
      fecha,
      fuente: 'preventivo',
      codigo: 'PREVENTIVO',
      proveedor: prev.realizado_por_nombre || 'Mantenimiento Preventivo',
      sistema: 'CAMBIO DE FILTROS Y ACEITE',
      tipoGasto: 'mano_obra',
      descripcion: prev.notas || 'Servicio preventivo (cambio de aceite y filtros)',
      montoUsd: 0,
      pagadoUsd: 0,
      pendienteUsd: 0,
      estadoPago: 'sin_cxp',
      esCambioFiltroAceite: cuentaComoFiltroNuevo,
      esFallaCorrectiva: false,
      esVinculoDetectado: false,
    });
  }

  return eventos.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || b.montoUsd - a.montoUsd);
}

// ── VISTA 1: EXPEDIENTE INTEGRAL POR UNIDAD ───────────────────────────────────

export interface ResumenSistemaEquipo {
  sistema: string;
  totalUsd: number;
  manoObraUsd: number;
  repuestosUsd: number;
  eventosCount: number;
}

export interface ExpedienteUnidad {
  destinoTipo: 'maquinaria' | 'vehiculo';
  equipoId: string;
  equipoLabel: string;
  placa: string;
  familia: string;
  marca: string;
  modelo: string;
  serial: string;
  totalInvertidoUsd: number;
  manoObraUsd: number;
  repuestosUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
  intervencionesCount: number;
  fallasCorrectivasCount: number;
  cambiosFiltroAceiteCount: number;
  horasTrabajadas: number;
  costoPorHoraUsd: number | null;
  porSistema: ResumenSistemaEquipo[];
  eventos: EventoEquipoFlota[];
}

export function calcularHorasPorMaquina(
  lecturas: ReadonlyArray<LecturaHorasMin> | undefined,
  filtro?: { desde?: string | null; hasta?: string | null },
): Map<string, number> {
  const m = new Map<string, number>();
  if (!lecturas) return m;
  for (const l of lecturas) {
    if (!l?.machinery_id || l.valida === false) continue;
    const f = isoDia(l.round_date);
    if (!dentroDeRango(f, filtro?.desde, filtro?.hasta)) continue;
    const h = Number(l.horas) || 0;
    if (h > 0) m.set(l.machinery_id, r2((m.get(l.machinery_id) || 0) + h));
  }
  return m;
}

export function construirExpedienteUnidad(
  target: { tipo: 'maquinaria'; maquina: MaquinariaMin } | { tipo: 'vehiculo'; vehiculo: VehiculoMin },
  eventosConsolidados: ReadonlyArray<EventoEquipoFlota>,
  horasPorMaquina?: ReadonlyMap<string, number>,
): ExpedienteUnidad {
  const esMaq = target.tipo === 'maquinaria';
  const equipoId = esMaq ? target.maquina.id : target.vehiculo.id;
  const eventos = eventosConsolidados.filter((e) =>
    esMaq ? e.machineryId === equipoId : e.vehicleId === equipoId,
  );

  let totalInvertidoUsd = 0;
  let manoObraUsd = 0;
  let repuestosUsd = 0;
  let pagadoUsd = 0;
  let pendienteUsd = 0;
  let fallasCorrectivasCount = 0;
  let cambiosFiltroAceiteCount = 0;

  const sisMap = new Map<string, ResumenSistemaEquipo>();

  for (const ev of eventos) {
    totalInvertidoUsd += ev.montoUsd;
    if (ev.tipoGasto === 'repuesto') repuestosUsd += ev.montoUsd;
    else manoObraUsd += ev.montoUsd;
    pagadoUsd += ev.pagadoUsd;
    pendienteUsd += ev.pendienteUsd;
    if (ev.esFallaCorrectiva) fallasCorrectivasCount += 1;
    if (ev.esCambioFiltroAceite) cambiosFiltroAceiteCount += 1;

    const prev = sisMap.get(ev.sistema) ?? {
      sistema: ev.sistema,
      totalUsd: 0,
      manoObraUsd: 0,
      repuestosUsd: 0,
      eventosCount: 0,
    };
    prev.totalUsd = r2(prev.totalUsd + ev.montoUsd);
    if (ev.tipoGasto === 'repuesto') prev.repuestosUsd = r2(prev.repuestosUsd + ev.montoUsd);
    else prev.manoObraUsd = r2(prev.manoObraUsd + ev.montoUsd);
    prev.eventosCount += 1;
    sisMap.set(ev.sistema, prev);
  }

  totalInvertidoUsd = r2(totalInvertidoUsd);
  manoObraUsd = r2(manoObraUsd);
  repuestosUsd = r2(repuestosUsd);
  pagadoUsd = r2(pagadoUsd);
  pendienteUsd = r2(pendienteUsd);

  const horasTrabajadas = esMaq ? r2(horasPorMaquina?.get(equipoId) ?? 0) : 0;
  const costoPorHoraUsd = horasTrabajadas > 0 ? r2(totalInvertidoUsd / horasTrabajadas) : null;

  return {
    destinoTipo: target.tipo,
    equipoId,
    equipoLabel: esMaq ? etiquetaMaquinariaConPlaca(target.maquina) : etiquetaVehiculoConPlaca(target.vehiculo),
    placa: esMaq ? placaVisible(target.maquina.plate) : placaVisible(target.vehiculo.plate),
    familia: esMaq
      ? normalizarFamiliaEquipo(target.maquina.code, target.maquina.clasificacion)
      : String(target.vehiculo.vehicle_type || 'VEHICULO').trim().toUpperCase(),
    marca: esMaq
      ? normalizarMarcaEquipo(target.maquina.marca, target.maquina.modelo, target.maquina.tipo)
      : String(target.vehiculo.brand || 'SIN MARCA').trim().toUpperCase(),
    modelo: esMaq
      ? String(target.maquina.modelo || '').trim().toUpperCase()
      : String(target.vehiculo.model || '').trim().toUpperCase(),
    serial: esMaq
      ? String(target.maquina.serial || '').trim().toUpperCase()
      : String(target.vehiculo.serial || '').trim().toUpperCase(),
    totalInvertidoUsd,
    manoObraUsd,
    repuestosUsd,
    pagadoUsd,
    pendienteUsd,
    intervencionesCount: eventos.length,
    fallasCorrectivasCount,
    cambiosFiltroAceiteCount,
    horasTrabajadas,
    costoPorHoraUsd,
    porSistema: Array.from(sisMap.values()).sort((a, b) => b.totalUsd - a.totalUsd || b.eventosCount - a.eventosCount),
    eventos: eventos.slice(),
  };
}

// ── VISTA 2: COMPARATIVO GERENCIAL POR MARCA Y MODELO (ej. XCMG vs LOVOL) ─────

export interface ResumenUnidadMarca {
  machineryId: string;
  equipoLabel: string;
  placa: string;
  modelo: string;
  serial: string;
  totalInvertidoUsd: number;
  manoObraUsd: number;
  repuestosUsd: number;
  intervencionesCount: number;
  fallasCorrectivasCount: number;
  cambiosFiltroAceiteCount: number;
  horasTrabajadas: number;
  costoPorHoraUsd: number | null;
}

export interface FilaMarcaComparativo {
  marca: string;
  modelosTexto: string;
  unidadesFlota: number;
  unidadesConGasto: number;
  totalInvertidoUsd: number;
  manoObraUsd: number;
  repuestosUsd: number;
  gastoPromedioPorUnidadUsd: number;
  intervencionesCount: number;
  fallasCorrectivasCount: number;
  fallasPromedioPorUnidad: number;
  cambiosFiltroAceiteCount: number;
  horasTrabajadas: number;
  costoPorHoraUsd: number | null;
  sistemaMasCritico: { sistema: string; totalUsd: number; eventosCount: number } | null;
  unidades: ResumenUnidadMarca[];
}

export function construirComparativoMarcasFlota(
  machinery: ReadonlyArray<MaquinariaMin>,
  eventosConsolidados: ReadonlyArray<EventoEquipoFlota>,
  horasPorMaquina?: ReadonlyMap<string, number>,
  opciones?: {
    familia?: string | null; // ej. 'PAYLOADER' | 'TODAS'
    clasificacion?: string | null;
    companyId?: string | null;
    soloMarcasConGasto?: boolean;
  },
): {
  familiasDisponibles: string[];
  clasificacionesDisponibles: string[];
  filas: FilaMarcaComparativo[];
  totalFlotaEvaluada: number;
  totalInvertidoUsd: number;
} {
  const famSet = new Set<string>();
  const clasSet = new Set<string>();
  for (const m of machinery) {
    famSet.add(normalizarFamiliaEquipo(m.code, m.clasificacion));
    if (m.clasificacion && String(m.clasificacion).trim()) {
      clasSet.add(String(m.clasificacion).trim().toUpperCase());
    }
  }

  const famFiltro = opciones?.familia && opciones.familia !== 'TODAS' ? normTxt(opciones.familia) : '';
  const clasFiltro = opciones?.clasificacion && opciones.clasificacion !== 'TODAS' ? normTxt(opciones.clasificacion) : '';
  const compFiltro = opciones?.companyId || '';

  const maquinasElegidas = machinery.filter((m) => {
    if (compFiltro && m.company_id !== compFiltro) return false;
    if (famFiltro && normalizarFamiliaEquipo(m.code, m.clasificacion) !== famFiltro) return false;
    if (clasFiltro && normTxt(m.clasificacion) !== clasFiltro) return false;
    return true;
  });

  const porMarca = new Map<
    string,
    {
      marca: string;
      modelos: Set<string>;
      unidades: ResumenUnidadMarca[];
      sistemas: Map<string, { sistema: string; totalUsd: number; eventosCount: number }>;
    }
  >();

  for (const m of maquinasElegidas) {
    const exp = construirExpedienteUnidad({ tipo: 'maquinaria', maquina: m }, eventosConsolidados, horasPorMaquina);
    const marca = exp.marca || 'SIN MARCA';
    const grp = porMarca.get(marca) ?? {
      marca,
      modelos: new Set<string>(),
      unidades: [] as ResumenUnidadMarca[],
      sistemas: new Map<string, { sistema: string; totalUsd: number; eventosCount: number }>(),
    };
    if (exp.modelo) grp.modelos.add(exp.modelo);
    grp.unidades.push({
      machineryId: m.id,
      equipoLabel: exp.equipoLabel,
      placa: exp.placa,
      modelo: exp.modelo || '—',
      serial: exp.serial || '—',
      totalInvertidoUsd: exp.totalInvertidoUsd,
      manoObraUsd: exp.manoObraUsd,
      repuestosUsd: exp.repuestosUsd,
      intervencionesCount: exp.intervencionesCount,
      fallasCorrectivasCount: exp.fallasCorrectivasCount,
      cambiosFiltroAceiteCount: exp.cambiosFiltroAceiteCount,
      horasTrabajadas: exp.horasTrabajadas,
      costoPorHoraUsd: exp.costoPorHoraUsd,
    });
    for (const s of exp.porSistema) {
      const cur = grp.sistemas.get(s.sistema) ?? { sistema: s.sistema, totalUsd: 0, eventosCount: 0 };
      cur.totalUsd = r2(cur.totalUsd + s.totalUsd);
      cur.eventosCount += s.eventosCount;
      grp.sistemas.set(s.sistema, cur);
    }
    porMarca.set(marca, grp);
  }

  let filas: FilaMarcaComparativo[] = Array.from(porMarca.values()).map((g) => {
    const unidadesFlota = g.unidades.length;
    const unidadesConGasto = g.unidades.filter((u) => u.totalInvertidoUsd > 0 || u.intervencionesCount > 0).length;
    const totalInvertidoUsd = r2(g.unidades.reduce((s, u) => s + u.totalInvertidoUsd, 0));
    const manoObraUsd = r2(g.unidades.reduce((s, u) => s + u.manoObraUsd, 0));
    const repuestosUsd = r2(g.unidades.reduce((s, u) => s + u.repuestosUsd, 0));
    const intervencionesCount = g.unidades.reduce((s, u) => s + u.intervencionesCount, 0);
    const fallasCorrectivasCount = g.unidades.reduce((s, u) => s + u.fallasCorrectivasCount, 0);
    const cambiosFiltroAceiteCount = g.unidades.reduce((s, u) => s + u.cambiosFiltroAceiteCount, 0);
    const horasTrabajadas = r2(g.unidades.reduce((s, u) => s + u.horasTrabajadas, 0));
    const sistemaMasCritico =
      Array.from(g.sistemas.values()).sort((a, b) => b.totalUsd - a.totalUsd || b.eventosCount - a.eventosCount)[0] ??
      null;

    return {
      marca: g.marca,
      modelosTexto: Array.from(g.modelos).sort().join(', ') || '—',
      unidadesFlota,
      unidadesConGasto,
      totalInvertidoUsd,
      manoObraUsd,
      repuestosUsd,
      gastoPromedioPorUnidadUsd: unidadesFlota > 0 ? r2(totalInvertidoUsd / unidadesFlota) : 0,
      intervencionesCount,
      fallasCorrectivasCount,
      fallasPromedioPorUnidad: unidadesFlota > 0 ? r2(fallasCorrectivasCount / unidadesFlota) : 0,
      cambiosFiltroAceiteCount,
      horasTrabajadas,
      costoPorHoraUsd: horasTrabajadas > 0 ? r2(totalInvertidoUsd / horasTrabajadas) : null,
      sistemaMasCritico,
      unidades: g.unidades.sort((a, b) => b.totalInvertidoUsd - a.totalInvertidoUsd || b.intervencionesCount - a.intervencionesCount),
    };
  });

  if (opciones?.soloMarcasConGasto) {
    filas = filas.filter((f) => f.totalInvertidoUsd > 0 || f.intervencionesCount > 0);
  }

  filas.sort(
    (a, b) =>
      b.gastoPromedioPorUnidadUsd - a.gastoPromedioPorUnidadUsd ||
      b.totalInvertidoUsd - a.totalInvertidoUsd ||
      a.marca.localeCompare(b.marca, 'es'),
  );

  return {
    familiasDisponibles: Array.from(famSet).sort((a, b) => a.localeCompare(b, 'es')),
    clasificacionesDisponibles: Array.from(clasSet).sort((a, b) => a.localeCompare(b, 'es')),
    filas,
    totalFlotaEvaluada: filas.reduce((s, f) => s + f.unidadesFlota, 0),
    totalInvertidoUsd: r2(filas.reduce((s, f) => s + f.totalInvertidoUsd, 0)),
  };
}

// ── GENERADORES PDF (REGLA 4: LO APAGADO NO DEJA RASTRO, VA AL NOMBRE) ───────

export interface OpcionesPdfExpediente {
  titulo?: string;
  verManoObraRepuestos: boolean;
  verSistemas: boolean;
  verCronologia: boolean;
  verEstadoPago: boolean;
  verHorasCosto: boolean;
  verBs: boolean;
}

export const OPCIONES_PDF_EXPEDIENTE_DEFECTO: OpcionesPdfExpediente = {
  titulo: '',
  verManoObraRepuestos: true,
  verSistemas: true,
  verCronologia: true,
  verEstadoPago: true,
  verHorasCosto: true,
  verBs: false,
};

export const EXTRA_CSS_FLOTA_PDF = `
  .fl-kpis{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0 16px}
  .fl-kpi{flex:1;min-width:130px;border:1px solid #CBD5E1;border-radius:8px;padding:10px 12px;background:#F8FAFC}
  .fl-kpi-lbl{font-size:9px;font-weight:800;color:#64748B;letter-spacing:.4px}
  .fl-kpi-val{font-size:17px;font-weight:800;color:#1E3A5F;margin-top:3px}
  .fl-kpi-sub{font-size:9.5px;color:#475569;margin-top:2px}
  .fl-sec{font-size:13px;font-weight:800;color:#1E3A5F;margin:16px 0 6px;border-bottom:2px solid #1E3A5F;padding-bottom:3px}
  .fl-tbl{width:100%;border-collapse:collapse;font-size:10px;margin-bottom:14px}
  .fl-tbl th{background:#1E3A5F;color:#fff;padding:6px 7px;text-align:left;font-weight:800}
  .fl-tbl th.num,.fl-tbl td.num{text-align:right;white-space:nowrap}
  .fl-tbl td{padding:5px 7px;border-bottom:1px solid #E2E8F0;vertical-align:top}
  .fl-tbl tr:nth-child(even) td{background:#F8FAFC}
  .fl-tot td{background:#E2E8F0 !important;font-weight:800;color:#0F172A;border-top:2px solid #1E3A5F}
`;

function limpiarArchivo(s: string): string {
  return s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function armarPdfExpedienteUnidad(args: {
  expediente: ExpedienteUnidad;
  op: OpcionesPdfExpediente;
  hoyISO: string;
  desde?: string | null;
  hasta?: string | null;
  tasaBcv?: number | null;
}): { titulo: string; subtitulo: string; cuerpo: string; nombreArchivo: string } {
  const { expediente: ex, op, hoyISO, desde, hasta, tasaBcv } = args;
  const mostrarBs = Boolean(op.verBs && tasaBcv && tasaBcv > 0);
  const tasa = mostrarBs ? Number(tasaBcv) : 0;

  const tituloLimpio = String(op.titulo ?? '').trim() || 'Expediente de inversión y mantenimiento por equipo';
  const periodo = desde || hasta ? `Período: ${desde ? fmtFechaFlota(desde) : 'Inicio'} al ${hasta ? fmtFechaFlota(hasta) : fmtFechaFlota(hoyISO)}` : 'Histórico completo';
  const subtitulo = `${ex.equipoLabel} · ${periodo}${mostrarBs ? ` · Tasa BCV: ${miles(tasa, 2)} Bs/$` : ''}`;

  const kpis: string[] = [];
  kpis.push(`
    <div class="fl-kpi">
      <div class="fl-kpi-lbl">TOTAL INVERTIDO</div>
      <div class="fl-kpi-val">${escHtmlFlota(fmtUsdFlota(ex.totalInvertidoUsd))}</div>
      ${mostrarBs ? `<div class="fl-kpi-sub">${escHtmlFlota(fmtBsFlota(ex.totalInvertidoUsd * tasa))}</div>` : ''}
    </div>
  `);
  if (op.verManoObraRepuestos) {
    kpis.push(`
      <div class="fl-kpi">
        <div class="fl-kpi-lbl">MANO DE OBRA / SERVICIOS</div>
        <div class="fl-kpi-val">${escHtmlFlota(fmtUsdFlota(ex.manoObraUsd))}</div>
      </div>
      <div class="fl-kpi">
        <div class="fl-kpi-lbl">REPUESTOS / INSUMOS</div>
        <div class="fl-kpi-val">${escHtmlFlota(fmtUsdFlota(ex.repuestosUsd))}</div>
      </div>
    `);
  }
  kpis.push(`
    <div class="fl-kpi">
      <div class="fl-kpi-lbl">INTERVENCIONES Y FILTROS</div>
      <div class="fl-kpi-val">${ex.intervencionesCount} reg.</div>
      <div class="fl-kpi-sub">${ex.cambiosFiltroAceiteCount} cambio(s) de filtro/aceite</div>
    </div>
  `);
  if (op.verHorasCosto && ex.horasTrabajadas > 0) {
    kpis.push(`
      <div class="fl-kpi">
        <div class="fl-kpi-lbl">HORAS TRABAJADAS / COSTO HORA</div>
        <div class="fl-kpi-val">${escHtmlFlota(miles(ex.horasTrabajadas, 1))} h</div>
        <div class="fl-kpi-sub">${ex.costoPorHoraUsd != null ? `${escHtmlFlota(fmtUsdFlota(ex.costoPorHoraUsd))} / hora` : '—'}</div>
      </div>
    `);
  }

  let sistemasHtml = '';
  if (op.verSistemas && ex.porSistema.length > 0) {
    const filasSis = ex.porSistema
      .map(
        (s) => `
      <tr>
        <td><b>${escHtmlFlota(s.sistema)}</b></td>
        <td class="num">${s.eventosCount}</td>
        ${op.verManoObraRepuestos ? `<td class="num">${escHtmlFlota(fmtUsdFlota(s.manoObraUsd))}</td><td class="num">${escHtmlFlota(fmtUsdFlota(s.repuestosUsd))}</td>` : ''}
        <td class="num"><b>${escHtmlFlota(fmtUsdFlota(s.totalUsd))}</b></td>
        ${mostrarBs ? `<td class="num">${escHtmlFlota(fmtBsFlota(s.totalUsd * tasa))}</td>` : ''}
      </tr>
    `,
      )
      .join('');
    sistemasHtml = `
      <div class="fl-sec">Resumen por sistema intervenido</div>
      <table class="fl-tbl">
        <thead>
          <tr>
            <th>Sistema</th>
            <th class="num">Eventos</th>
            ${op.verManoObraRepuestos ? '<th class="num">Mano de Obra</th><th class="num">Repuestos</th>' : ''}
            <th class="num">Total US$</th>
            ${mostrarBs ? '<th class="num">Equiv. Bs</th>' : ''}
          </tr>
        </thead>
        <tbody>${filasSis}</tbody>
      </table>
    `;
  }

  let cronologiaHtml = '';
  if (op.verCronologia) {
    if (ex.eventos.length === 0) {
      cronologiaHtml = `<div style="padding:14px;color:#64748B;font-size:11px">Sin intervenciones registradas para este equipo en el período consultado.</div>`;
    } else {
      const filasEv = ex.eventos
        .map((ev) => {
          const fuenteLbl =
            ev.fuente === 'servicio'
              ? 'SERVICIO'
              : ev.fuente === 'por_pagar'
                ? 'POR PAGAR'
                : ev.fuente === 'requerimiento'
                  ? 'REQUERIMIENTO'
                  : ev.fuente === 'compra_directa'
                    ? 'COMPRA DIRECTA'
                    : ev.fuente === 'preventivo'
                      ? 'PREVENTIVO'
                      : 'TALLER';
          const estLbl =
            ev.estadoPago === 'pagada'
              ? 'PAGADA'
              : ev.estadoPago === 'abonada'
                ? 'ABONADA'
                : ev.estadoPago === 'pendiente'
                  ? 'PENDIENTE'
                  : 'TALLER / STOCK';
          return `
            <tr>
              <td>${escHtmlFlota(fmtFechaFlota(ev.fecha))}</td>
              <td>${escHtmlFlota(fuenteLbl)}<br/><span style="color:#64748B;font-size:8.5px">${escHtmlFlota(ev.codigo)}</span></td>
              <td>${escHtmlFlota(ev.proveedor)}</td>
              <td><b>${escHtmlFlota(ev.sistema)}</b></td>
              ${op.verManoObraRepuestos ? `<td>${ev.tipoGasto === 'repuesto' ? 'REPUESTO' : 'MANO DE OBRA'}</td>` : ''}
              <td>${escHtmlFlota(ev.descripcion)}</td>
              ${op.verEstadoPago ? `<td>${escHtmlFlota(estLbl)}</td>` : ''}
              <td class="num"><b>${escHtmlFlota(fmtUsdFlota(ev.montoUsd))}</b></td>
              ${mostrarBs ? `<td class="num">${escHtmlFlota(fmtBsFlota(ev.montoUsd * tasa))}</td>` : ''}
            </tr>
          `;
        })
        .join('');
      cronologiaHtml = `
        <div class="fl-sec">Historial detallado de reparaciones, repuestos y mantenimientos</div>
        <table class="fl-tbl">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Origen / Doc.</th>
              <th>Proveedor / Taller</th>
              <th>Sistema</th>
              ${op.verManoObraRepuestos ? '<th>Rubro</th>' : ''}
              <th>Detalle del trabajo o repuesto</th>
              ${op.verEstadoPago ? '<th>Pago</th>' : ''}
              <th class="num">Monto US$</th>
              ${mostrarBs ? '<th class="num">Equiv. Bs</th>' : ''}
            </tr>
          </thead>
          <tbody>${filasEv}</tbody>
        </table>
      `;
    }
  }

  const notasArchivo: string[] = [];
  if (!op.verManoObraRepuestos) notasArchivo.push('sin rubro');
  if (!op.verSistemas) notasArchivo.push('sin sistemas');
  if (!op.verCronologia) notasArchivo.push('sin cronologia');
  if (!op.verEstadoPago) notasArchivo.push('sin estado pago');
  if (!op.verHorasCosto) notasArchivo.push('sin horas');
  if (mostrarBs) notasArchivo.push('con Bs');

  const dmy = fmtFechaFlota(hoyISO).replace(/\//g, '-');
  const suf = notasArchivo.length > 0 ? ` (${notasArchivo.join(', ')})` : '';
  const nombreArchivo = limpiarArchivo(`${tituloLimpio} - ${ex.equipoLabel.slice(0, 45)} ${dmy}${suf}`);

  return {
    titulo: escHtmlFlota(tituloLimpio),
    subtitulo: escHtmlFlota(subtitulo),
    cuerpo: `<div class="fl-kpis">${kpis.join('')}</div>${sistemasHtml}${cronologiaHtml}`,
    nombreArchivo,
  };
}

export interface OpcionesPdfComparativoMarcas {
  titulo?: string;
  verManoObraRepuestos: boolean;
  verHorasCosto: boolean;
  verSistemaCritico: boolean;
  verDetalleUnidades: boolean;
  verBs: boolean;
}

export const OPCIONES_PDF_COMPARATIVO_DEFECTO: OpcionesPdfComparativoMarcas = {
  titulo: '',
  verManoObraRepuestos: true,
  verHorasCosto: true,
  verSistemaCritico: true,
  verDetalleUnidades: true,
  verBs: false,
};

export function armarPdfComparativoMarcas(args: {
  filas: ReadonlyArray<FilaMarcaComparativo>;
  familiaLabel: string;
  op: OpcionesPdfComparativoMarcas;
  hoyISO: string;
  desde?: string | null;
  hasta?: string | null;
  tasaBcv?: number | null;
}): { titulo: string; subtitulo: string; cuerpo: string; nombreArchivo: string } {
  const { filas, familiaLabel, op, hoyISO, desde, hasta, tasaBcv } = args;
  const mostrarBs = Boolean(op.verBs && tasaBcv && tasaBcv > 0);
  const tasa = mostrarBs ? Number(tasaBcv) : 0;

  const tituloLimpio = String(op.titulo ?? '').trim() || `Comparativo gerencial por marca (${familiaLabel})`;
  const periodo = desde || hasta ? `Período: ${desde ? fmtFechaFlota(desde) : 'Inicio'} al ${hasta ? fmtFechaFlota(hasta) : fmtFechaFlota(hoyISO)}` : 'Histórico completo';
  const totalUnidades = filas.reduce((s, f) => s + f.unidadesFlota, 0);
  const totalUsd = r2(filas.reduce((s, f) => s + f.totalInvertidoUsd, 0));
  const subtitulo = `Tipo: ${familiaLabel} · ${filas.length} marca(s) · ${totalUnidades} unidad(es) · ${periodo}${mostrarBs ? ` · Tasa BCV: ${miles(tasa, 2)} Bs/$` : ''}`;

  const filasTabla = filas
    .map(
      (f) => `
      <tr>
        <td><b>${escHtmlFlota(f.marca)}</b><br/><span style="color:#64748B;font-size:8.5px">${escHtmlFlota(f.modelosTexto)}</span></td>
        <td class="num">${f.unidadesFlota} <span style="color:#64748B;font-size:8.5px">(${f.unidadesConGasto} interv.)</span></td>
        <td class="num">${f.fallasCorrectivasCount} <span style="color:#64748B;font-size:8.5px">(${miles(f.fallasPromedioPorUnidad, 1)}/eq)</span></td>
        <td class="num">${f.cambiosFiltroAceiteCount}</td>
        ${op.verManoObraRepuestos ? `<td class="num">${escHtmlFlota(fmtUsdFlota(f.manoObraUsd))}</td><td class="num">${escHtmlFlota(fmtUsdFlota(f.repuestosUsd))}</td>` : ''}
        <td class="num"><b>${escHtmlFlota(fmtUsdFlota(f.totalInvertidoUsd))}</b></td>
        <td class="num"><b>${escHtmlFlota(fmtUsdFlota(f.gastoPromedioPorUnidadUsd))}</b></td>
        ${mostrarBs ? `<td class="num">${escHtmlFlota(fmtBsFlota(f.totalInvertidoUsd * tasa))}</td>` : ''}
        ${op.verHorasCosto ? `<td class="num">${escHtmlFlota(miles(f.horasTrabajadas, 1))} h</td><td class="num">${f.costoPorHoraUsd != null ? escHtmlFlota(`${fmtUsdFlota(f.costoPorHoraUsd)}/h`) : '—'}</td>` : ''}
        ${op.verSistemaCritico ? `<td>${f.sistemaMasCritico ? `${escHtmlFlota(f.sistemaMasCritico.sistema)} (${escHtmlFlota(fmtUsdFlota(f.sistemaMasCritico.totalUsd))})` : '—'}</td>` : ''}
      </tr>
    `,
    )
    .join('');

  const tablaMarcas =
    filas.length === 0
      ? `<div style="padding:14px;color:#64748B;font-size:11px">No hay unidades registradas para los filtros seleccionados.</div>`
      : `
      <div class="fl-sec">Comparativa consolidada marca contra marca</div>
      <table class="fl-tbl">
        <thead>
          <tr>
            <th>Marca / Modelos</th>
            <th class="num">Flota</th>
            <th class="num">Fallas</th>
            <th class="num">Cambios Filtro</th>
            ${op.verManoObraRepuestos ? '<th class="num">Mano Obra</th><th class="num">Repuestos</th>' : ''}
            <th class="num">Gasto Total</th>
            <th class="num">Prom. / Unidad</th>
            ${mostrarBs ? '<th class="num">Total Bs</th>' : ''}
            ${op.verHorasCosto ? '<th class="num">Horas Trab.</th><th class="num">Costo / Hora</th>' : ''}
            ${op.verSistemaCritico ? '<th>Sistema con mayor gasto</th>' : ''}
          </tr>
        </thead>
        <tbody>${filasTabla}</tbody>
        <tfoot>
          <tr class="fl-tot">
            <td>TOTAL FLOTA (${filas.length} MARCAS)</td>
            <td class="num">${totalUnidades}</td>
            <td class="num">${filas.reduce((s, f) => s + f.fallasCorrectivasCount, 0)}</td>
            <td class="num">${filas.reduce((s, f) => s + f.cambiosFiltroAceiteCount, 0)}</td>
            ${op.verManoObraRepuestos ? `<td class="num">${escHtmlFlota(fmtUsdFlota(filas.reduce((s, f) => s + f.manoObraUsd, 0)))}</td><td class="num">${escHtmlFlota(fmtUsdFlota(filas.reduce((s, f) => s + f.repuestosUsd, 0)))}</td>` : ''}
            <td class="num">${escHtmlFlota(fmtUsdFlota(totalUsd))}</td>
            <td class="num">${escHtmlFlota(fmtUsdFlota(totalUnidades > 0 ? totalUsd / totalUnidades : 0))}</td>
            ${mostrarBs ? `<td class="num">${escHtmlFlota(fmtBsFlota(totalUsd * tasa))}</td>` : ''}
            ${op.verHorasCosto ? `<td class="num">${escHtmlFlota(miles(filas.reduce((s, f) => s + f.horasTrabajadas, 0), 1))} h</td><td class="num">—</td>` : ''}
            ${op.verSistemaCritico ? '<td>—</td>' : ''}
          </tr>
        </tfoot>
      </table>
    `;

  let detalleUnidadesHtml = '';
  if (op.verDetalleUnidades && filas.length > 0) {
    detalleUnidadesHtml = filas
      .map((f) => {
        const rowsU = f.unidades
          .map(
            (u) => `
          <tr>
            <td><b>${escHtmlFlota(u.equipoLabel)}</b></td>
            <td class="num">${u.fallasCorrectivasCount}</td>
            <td class="num">${u.cambiosFiltroAceiteCount}</td>
            ${op.verManoObraRepuestos ? `<td class="num">${escHtmlFlota(fmtUsdFlota(u.manoObraUsd))}</td><td class="num">${escHtmlFlota(fmtUsdFlota(u.repuestosUsd))}</td>` : ''}
            <td class="num"><b>${escHtmlFlota(fmtUsdFlota(u.totalInvertidoUsd))}</b></td>
            ${op.verHorasCosto ? `<td class="num">${escHtmlFlota(miles(u.horasTrabajadas, 1))} h</td><td class="num">${u.costoPorHoraUsd != null ? escHtmlFlota(`${fmtUsdFlota(u.costoPorHoraUsd)}/h`) : '—'}</td>` : ''}
          </tr>
        `,
          )
          .join('');
        return `
          <div class="fl-sec">Unidades de la marca ${escHtmlFlota(f.marca)} (${f.unidadesFlota})</div>
          <table class="fl-tbl">
            <thead>
              <tr>
                <th>Equipo (Código · Placa · Serial · Modelo)</th>
                <th class="num">Fallas</th>
                <th class="num">Filtros</th>
                ${op.verManoObraRepuestos ? '<th class="num">Mano Obra</th><th class="num">Repuestos</th>' : ''}
                <th class="num">Total Invertido</th>
                ${op.verHorasCosto ? '<th class="num">Horas</th><th class="num">Costo / Hora</th>' : ''}
              </tr>
            </thead>
            <tbody>${rowsU}</tbody>
          </table>
        `;
      })
      .join('');
  }

  const notasArchivo: string[] = [];
  if (!op.verManoObraRepuestos) notasArchivo.push('sin rubro');
  if (!op.verHorasCosto) notasArchivo.push('sin horas');
  if (!op.verSistemaCritico) notasArchivo.push('sin sistema critico');
  if (!op.verDetalleUnidades) notasArchivo.push('sin detalle unidades');
  if (mostrarBs) notasArchivo.push('con Bs');

  const dmy = fmtFechaFlota(hoyISO).replace(/\//g, '-');
  const suf = notasArchivo.length > 0 ? ` (${notasArchivo.join(', ')})` : '';
  const nombreArchivo = limpiarArchivo(`${tituloLimpio} ${dmy}${suf}`);

  return {
    titulo: escHtmlFlota(tituloLimpio),
    subtitulo: escHtmlFlota(subtitulo),
    cuerpo: `${tablaMarcas}${detalleUnidadesHtml}`,
    nombreArchivo,
  };
}
