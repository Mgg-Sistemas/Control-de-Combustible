// ── CUENTAS POR PAGAR Y POR COBRAR ───────────────────────────────────────────
// Pedido del cliente: "en compras hay que hacer el apartado o una forma de
// cuentas por pagar y cuentas por cobrar".
//
// Una cuenta = una DEUDA VIVA. Las dos pestañas son el MISMO componente con el
// `tipo` cambiado ('por_pagar' | 'por_cobrar'), porque los campos, los totales y
// la aritmética son idénticos — lo único que cambia es de qué lado del dinero
// está la fila (ver la justificación larga en supabase/cuentas_por_pagar_y_cobrar.sql).
//
// Tablas: `cuentas` + `cuenta_abonos` (las crea ese .sql, que hay que correr A
// MANO en Supabase). La contraparte NO se teclea: se ELIGE de los maestros que
// ya existen y tienen datos reales — `suppliers` (6) para lo que se paga y
// `companies` (11) para lo que se cobra — y en la base solo se guarda su id, de
// modo que corregir un nombre allá corrige todas sus deudas aquí. Esta pantalla
// LEE esos maestros; NO escribe en ellos ni en Compras.
//
// El módulo se llama 'cuentas' y NACE CERRADO: nadie lo ve hasta que un
// administrador le dé el permiso desde Usuarios.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, Card, SectionTitle, EmptyState, ExpandableCard, SkeletonList } from '../components/ui';
import { NotasEsperaCuenta } from '../components/NotasEsperaCuenta';
import { DesgloseProveedoresCxp } from '../components/DesgloseProveedoresCxp';
import { CotizacionesModal } from '../components/CotizacionesModal';
import {
  ComparativaCotizacionesBox,
  PillEstadoCotizaciones,
} from '../components/ComparativaCotizacionesBox';
import {
  CotizacionAlternativa,
  aplicarCotizacionGanadoraARequerimiento,
  calcularEquivalenteUsd,
  empaquetarCotizacionesEnTexto,
  extraerCotizacionesDeTexto,
  formatearMoneda,
  resolverCotizacionesCompra,
} from '../lib/cotizaciones';
import { OrderLinkPicker, SupplierListPicker } from '../components/SelectoresComprasList';
import { NotaEspera, TABLA_NOTAS_ESPERA, notasPorCuenta, ultimaNotaActiva } from '../lib/cuentaNotasEspera';
import { ConfigBanner } from '../components/ConfigBanner';
import { VisorDocumentoModal, type VisorDocumentoState } from '../components/VisorDocumentoModal';
import { DevolverARequerimientoModal } from '../components/DevolverARequerimientoModal';
import { MODULO_DEVOLVER_REQ, validarMotivoDevolucionReq } from '../lib/requerimientoDevolucion';
import { ejecutarDevolucionPorPagarARequerimiento } from '../lib/ejecutarDevolucionReq';
import { IslrDesgloseCard, IslrRetencionField } from '../components/IslrRetencionField';
import {
  CONCEPTO_ISLR_SERVICIO_DEFAULT,
  ISLR_PCT_SERVICIO_DEFAULT,
  aplicarIslrEnNota,
  calcularRetencionIslr,
  leerIslrDeNota,
  limpiarTagIslrDeNota,
  netoPendienteProveedor,
  resolverDesgloseIslrCuenta,
  type DesgloseIslr,
} from '../lib/islrRetencion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { usePermisosAprobacion } from '../lib/permisosAprobacion';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { useTable } from '../hooks/useTable';
import { invalidateTableCache } from '../lib/tableCache';
import { levelMeets } from '../lib/permissions';
import { Cuenta, CuentaAbono, CuentaTipo, CuentaEquipoDesglose, ServicioRecord, Supplier, Company, Contacto, PurchaseOrder, InventoryRequirement, Machinery, Vehicle, RequirementLine, AuditLog } from '../types/database';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  cuentaEsDeServicio,
  etiquetaMaquinariaConPlaca,
  etiquetaObraDestino,
  etiquetaVehiculoConPlaca,
  placaVisible,
  resolverDesgloseMaquinasDeCuenta,
  SISTEMAS_INTERVENCION,
} from '../lib/serviciosManoObra';
import { construirIndiceFacturasServicios } from '../lib/serviciosFacturas';
import { extraerDestinoCompra, extraerResponsableCompras } from '../lib/comprasRolesYTiempo';
import { extraerContadoMeta } from '../lib/comprasDirectas';
import { DateField } from '../components/DateField';
import {
  resolverTrazabilidadPorPagar,
  resolverRequerimientoVinculadoACuenta,
  anexarEventoHistorial,
  preservarHistorialYEnvioEnTexto,
  calcularDiffItemsCompra,
  construirTimelineExpediente,
  resumirCambiosCabeceraCompra,
  extraerCambiosLegiblesDeTextoCompra,
  type TrazabilidadPorPagar,
} from '../lib/comprasHistorico';
import { TimelineExpedienteBox } from './HistoricoComprasTab';
import { generalCompanies } from '../lib/companies';
import {
  ID_SIN_EMPRESA,
  NOMBRE_SIN_EMPRESA,
  InfoEmpresaCuenta,
  resolverEmpresaDeCuenta,
  inyectarEmpresaEnNota,
  extraerEmpresaDeNota,
  pasaFiltroEmpresas,
  calcularTotalesKpiCxp,
  calcularTarjetasFiltroCxp,
  parsearTarjetasOcultasCxp,
  alternarTarjetaOcultaCxp,
  type FiltroEstadoCxp,
  type TarjetaConfigurableCxp,
  fechaAprobacionSoloDiaDe,
  fmtFechaAprobacionLegible,
  agruparCuentasPorFechaAprobacion,
  calcularResumenDiarioAprobacionesCxp,
  SIN_FECHA_APROBACION,
} from '../lib/cuentasEmpresa';
import {
  pickAndUploadDocFile,
  pickAndUploadDocFiles,
  takeAndUploadDocPhoto,
  takePhotoAndUpload,
} from '../lib/photo';
import {
  FormatoAdjunto,
  extraerFormatosAdjuntos,
  empaquetarFormatosEnObservaciones,
  limpiarObservacionesFormatos,
} from '../lib/formatosAdjuntos';
import { exportPdf } from '../lib/pdf';
import { reciboCuentaHtml } from '../lib/reciboCuenta';
import { FIRMA_CHELY_INFO, resolverFirmanteCompra } from '../lib/requerimiento';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { matchNorm, norm, cmpText } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { useBcvRate, fmtBs, bsFromUsd } from '../lib/bcv';
import { ComprasViewToggle, useComprasVista } from '../components/compras/ComprasViewToggle';
import { FiltrosAnalistaSolicitanteBar } from '../components/compras/FiltrosAnalistaSolicitanteBar';
import { filtrarPorAnalistaYSolicitante } from '../lib/filtrosComprasResponsables';
import { ComprasKanbanBoard } from '../components/compras/ComprasKanbanBoard';
import { ComprasListaTable } from '../components/compras/ComprasListaTable';
import { ComprasDetalleModal } from '../components/compras/ComprasDetalleModal';
import {
  OrdenVistaItem,
  construirColumnasKanban,
  construirFilasLista,
  esOrdenUrgente,
  formatearCodigosCompra,
  indexarCodigosOc,
  resolverCodigoOcDeCuenta,
  resolverColumnaPorPagar,
} from '../lib/comprasVista';
import { montosBsCuenta } from '../lib/cuentasBs';
import {
  cuentaTieneFacturaSubida,
  cantidadFacturasSubidas,
  contarCuentasPorFacturaDetalle,
  filtrarCuentasPorFactura,
  etiquetaFiltroFactura,
  extraerSinFacturaJustificada,
  aplicarSinFacturaJustificadaEnNota,
  quitarSinFacturaJustificadaEnNota,
  validarMotivoSinFactura,
  type FiltroFacturaCuenta,
  type SinFacturaJustificadaInfo,
} from '../lib/cuentasFactura';
import {
  extraerReciboPagoCuenta,
  inyectarReciboPagoEnNota,
  extraerComprobanteAbono,
  inyectarComprobanteEnAbonoNota,
  extraerFacturaCuenta,
  inyectarFacturaEnCuentaNota,
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  autorAprobadoCxp,
  fechaAprobadaCxp,
  extraerRevisionContadoCxp,
  esCuentaEspejoCompraContado,
  inyectarRevisionContadoCxpEnNota,
  extraerIvaCuenta,
  inyectarIvaEnCuentaNota,
  resolverAlicuotaIvaRequerimiento,
  limpiarNotaCuentasVisual,
  CONDICIONES_PAGO_CHIPS,
  detectarDiasCreditoChip,
  toggleChipCondicionPago,
  inyectarCondicionesPagoEnNota,
  resolverTrazabilidadComprobanteCxp,
  puedeEnlazarReqIdACuenta,
  esErrorConflictoReqIdUnico,
  resolverCondicionesYNotaCuenta,
  resolverInfoMetodoPagoPorPagar,
  type ReciboPagoInfo,
  type AprobacionCxpInfo,
  type RevisionContadoCxpInfo,
  type ArchivoSoporte,
  type FacturaData,
  type InfoMetodoPagoPorPagar,
} from '../lib/cuentasPago';
import {
  extraerCapturaPago,
  limpiarNotasUsuario,
  empaquetarNotasConCaptura,
} from '../lib/proveedorPago';
import {
  extraerReciboPago,
  inyectarReciboPagoEnObservaciones,
  extraerFactura,
  inyectarFacturaEnObservaciones,
} from '../lib/requerimientoExpediente';
import {
  obtenerConfigAprobacionMonto,
  guardarConfigAprobacionMonto,
  precioUnitarioUsdLinea,
  totalUsdLinea,
  sincronizarTituloRequerimientoEditado,
  sincronizarConceptoCuentaConRequerimiento,
  type ReglaAprobacionMonto,
} from '../lib/requerimientoFlujo';
import { ReporteCuentasModal } from '../components/ReporteCuentasModal';
import { resolverPagoCuenta, type MonedaRealPago } from '../lib/cuentaPagoResuelto';
import { MensajeCuentaModal } from '../components/MensajeCuentaModal';
import { SeccionVisiblesConfigAprobacion } from '../components/compras/SeccionVisiblesConfigAprobacion';
import { PlanPagoModal } from '../components/PlanPagoModal';
import { PLAN_PAGO_ACTIVO, PlanPago, normalizarPlan, estadoPartes, lineaParte, tituloParte, advertenciaPlanGuardado, actualizarPlanABcv } from '../lib/planPago';
import { DatosMensajeCuenta, DesgloseProveedorMensaje, ModoMensajeCuenta } from '../lib/cuentaMensaje';
import { desgloseProveedoresDeReq } from '../lib/requerimientoPdfDatos';
import { quitarTodasLasMarcasDeTexto } from '../lib/requerimientoFlujo';
import {
  calcularDescuentoCxc,
  extraerDescuentoDeNota,
  inyectarDescuentoEnNota,
  extraerAlimentacionDeNota,
  inyectarAlimentacionEnNota,
  esCuentaAlimentacion,
  claveAlimentacionPeriodo,
  formatearDesgloseMenuTexto,
  redondear2,
  type TipoDescuentoCxc,
  type DescuentoCxcInfo,
  type AlimentacionCxcInfo,
} from '../lib/porCobrarAlimentacion';
import {
  cargarAlimentacionPorCobrar,
  cargarAliadosParaPorCobrar,
  cargarContactosParaPorCobrar,
  type FilaAlimentacionPorCobrar,
  type AliadoCxcOpcion,
  type ContactoCxcOpcion,
} from '../lib/porCobrarAlimentacionDb';

// Grado de prioridad (opcional). Orden de urgencia: alta > media > baja > (sin).
type Prioridad = 'alta' | 'media' | 'baja';
const PRIORIDAD_INFO: Record<Prioridad, { label: string; tone: 'danger' | 'warning' | 'info' }> = {
  alta: { label: '🔺 Alta', tone: 'danger' },
  media: { label: '🔸 Media', tone: 'warning' },
  baja: { label: '🔹 Baja', tone: 'info' },
};
const PRIORIDAD_RANK: Record<Prioridad, number> = { alta: 0, media: 1, baja: 2 };

const usd = (n: number) => `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// ⚠️ 19-sep-2026: antes botaba la coma («100,50» se guardaba como 10050). Ahora punto
//    y coma valen igual; la regla vive en src/lib/numeros.ts.
const parseNum = leerNumero;
const nowISO = () => new Date().toISOString();

// ── Fechas ───────────────────────────────────────────────────────────────────
// Las columnas `fecha_emision` / `fecha_vencimiento` son `date` (texto
// 'AAAA-MM-DD'), así que se comparan como TEXTO: es exacto y no sufre husos
// horarios (que es justo lo que descuadraría un `new Date()` a medianoche).
const pad2 = (n: number) => String(n).padStart(2, '0');
const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
/** 'AAAA-MM-DD' + n días → 'AAAA-MM-DD'. */
function masDias(iso: string, n: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, (m || 1) - 1, d || 1);
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
}
/** 'AAAA-MM-DD' → 'DD/MM/AAAA' (como se lee aquí). */
const fmtFecha = (iso: string | null) => { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
/** Días entre dos fechas 'AAAA-MM-DD' (b − a). Negativo = `b` ya pasó. */
function diasEntre(a: string, b: string) {
  const p = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime(); };
  return Math.round((p(b) - p(a)) / 86400000);
}
/** Valida que el texto tecleado sea una fecha 'AAAA-MM-DD' real. */
const fechaValida = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// ── Configuración de cada pestaña ────────────────────────────────────────────
// Todo lo que cambia entre "por pagar" y "por cobrar" vive AQUÍ, para que el
// resto de la pantalla no tenga un solo `if (tipo === ...)` regado.
const TIPO_CFG: Record<CuentaTipo, {
  label: string; icon: string; contraparteLabel: string; contraparteHint: string; maestro: 'suppliers' | 'companies';
}> = {
  por_pagar: {
    label: 'Por pagar', icon: '💸',
    contraparteLabel: 'Proveedor · a quién le debemos',
    contraparteHint: 'Toca el proveedor. Si no está en la lista, regístralo primero en Compras → Proveedores.',
    maestro: 'suppliers',
  },
  por_cobrar: {
    label: 'Por cobrar', icon: '💰',
    contraparteLabel: 'Empresa · quién nos debe',
    contraparteHint: 'Toca la empresa que debe. Las empresas se administran en su propio módulo.',
    maestro: 'companies',
  },
};

type Tone = 'info' | 'warning' | 'danger' | 'success';
/** Resuelve un tono de estado a su terna Soft (fondo · borde · texto) del tema. */
function toneSoft(colors: any, tone: Tone) {
  switch (tone) {
    case 'success': return { bg: colors.successSoftBg, border: colors.successSoftBorder, text: colors.successSoftText };
    case 'warning': return { bg: colors.warningSoftBg, border: colors.warningSoftBorder, text: colors.warningSoftText };
    case 'danger': return { bg: colors.dangerSoftBg, border: colors.dangerSoftBorder, text: colors.dangerSoftText };
    default: return { bg: colors.infoSoftBg, border: colors.infoSoftBorder, text: colors.infoSoftText };
  }
}

/** Etiqueta de estado (badge Soft): fondo tenue + borde + texto legible. */
function Pill({ label, bg, border, text }: { label: string; bg: string; border: string; text: string }) {
  return (
    <View style={{ backgroundColor: bg, borderWidth: 1, borderColor: border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1 }}>
      <Text style={{ color: text, fontSize: 12, fontWeight: '800', flexShrink: 1 }}>{label}</Text>
    </View>
  );
}

// ── Situación de una cuenta (lo que decide color, orden y totales) ───────────
type Situacion = 'pagada' | 'anulada' | 'vencida' | 'por_vencer' | 'pendiente';
const SIT_INFO: Record<Situacion, { label: string; tone: Tone }> = {
  pagada: { label: '✅ Pagada', tone: 'success' },
  anulada: { label: '⛔ Anulada', tone: 'danger' },
  vencida: { label: '🔴 Vencida', tone: 'danger' },
  por_vencer: { label: '🟠 Por vencer', tone: 'warning' },
  pendiente: { label: '🕓 Pendiente', tone: 'info' },
};
/** Ventana de "por vencer": vence dentro de los próximos 7 días. */
const DIAS_POR_VENCER = 7;

/** Desglose financiero detallado de IVA para Cuentas por Pagar */
export interface DesgloseIvaCuenta {
  subtotal: number;
  exento: number;
  baseImponible: number;
  alicuota: number;
  montoIva: number;
  total: number;
  tieneIva: boolean;
}

export function resolverDesgloseIvaCuenta(
  c: Cuenta,
  reqVinc?: InventoryRequirement | null,
  tasaBcv?: number | null
): DesgloseIvaCuenta {
  const montoCuenta = Number(c.monto) || 0;
  if (reqVinc && Array.isArray(reqVinc.items) && reqVinc.items.length > 0) {
    const lineTotalUsd = (it: RequirementLine) => totalUsdLinea(it, tasaBcv);
    const subtotal = Math.round(reqVinc.items.reduce((s, it) => s + lineTotalUsd(it), 0) * 100) / 100;
    const exento = Math.round(reqVinc.items.reduce((s, it) => it.exento ? s + lineTotalUsd(it) : s, 0) * 100) / 100;
    const baseImponible = Math.max(0, Math.round((subtotal - exento) * 100) / 100);
    const alicuota = reqVinc.iva_alicuota != null ? Number(reqVinc.iva_alicuota) : (c.alicuota_iva != null ? Number(c.alicuota_iva) : resolverAlicuotaIvaRequerimiento(reqVinc, c.nota));
    const montoIva = alicuota > 0 ? Math.round(baseImponible * (alicuota / 100) * 100) / 100 : 0;
    const total = Math.round((subtotal + montoIva) * 100) / 100;
    return {
      subtotal,
      exento,
      baseImponible,
      alicuota,
      montoIva,
      total: total > 0 ? total : montoCuenta,
      tieneIva: alicuota > 0 && montoIva > 0,
    };
  }

  const alicuota = c.alicuota_iva != null ? Number(c.alicuota_iva) : (extraerIvaCuenta(c.nota) ?? 0);
  if (alicuota > 0 && montoCuenta > 0) {
    const subtotal = Math.round((montoCuenta / (1 + (alicuota / 100))) * 100) / 100;
    const montoIva = Math.round((montoCuenta - subtotal) * 100) / 100;
    return {
      subtotal,
      exento: 0,
      baseImponible: subtotal,
      alicuota,
      montoIva,
      total: montoCuenta,
      tieneIva: true,
    };
  }

  return {
    subtotal: montoCuenta,
    exento: 0,
    baseImponible: montoCuenta,
    alicuota: 0,
    montoIva: 0,
    total: montoCuenta,
    tieneIva: false,
  };
}

/** `contraparte` NO viene de la base: se resuelve contra el maestro
 *  (`suppliers` / `companies`) al momento de pintar. */
type CuentaCalc = Cuenta & {
  contraparte: string;
  abonado: number;
  saldo: number;
  situacion: Situacion;
  empresaId: string;
  empresaNombre: string;
  condicionesPago: string;
  notaLimpia: string;
  aprobacionEstado: 'esperando_aprobacion' | 'esperando_pago' | 'pagada' | 'no_aplica';
  aprobacionInfo: AprobacionCxpInfo | null;
  revisionContadoInfo?: RevisionContadoCxpInfo | null;
  requiereAprobacionPendiente?: boolean;
  esMayorAMil: boolean;
  traza: TrazabilidadPorPagar;
  ocCode?: string | null;
  infoPago: InfoMetodoPagoPorPagar;
  desgloseIva: DesgloseIvaCuenta;
  desgloseIslr?: DesgloseIslr | null;
  presupuestosCount: number;
  desgloseProveedores?: DesgloseProveedorMensaje[] | null;
  tieneFacturaSubida?: boolean;
  facturasSubidasCount?: number;
  sinFacturaJustificada?: SinFacturaJustificadaInfo | null;
};

/** Calcula saldo y situación de una cuenta a partir de sus abonos.
 *  Regla: una cuenta 'pendiente' cuyo saldo llegó a 0 con abonos ya se
 *  considera PAGADA aunque nadie haya tocado el botón — si no, seguiría
 *  sumando a "lo que debo" habiendo cobrado todo. */
function calcular(
  c: Cuenta,
  abonos: CuentaAbono[],
  hoy: string,
  contraparte: string,
  empresaInfo: InfoEmpresaCuenta,
  condYNota: { condicionesPago: string; notaLimpia: string },
  traza: TrazabilidadPorPagar,
  infoPago: InfoMetodoPagoPorPagar,
  desgloseIva: DesgloseIvaCuenta,
  aprobacionEstado: 'esperando_aprobacion' | 'esperando_pago' | 'pagada' | 'no_aplica' = 'no_aplica',
  aprobacionInfo: AprobacionCxpInfo | null = null,
  revisionContadoInfo: RevisionContadoCxpInfo | null = null
): CuentaCalc {
  const abonado = abonos.reduce((s, a) => s + (Number(a.monto) || 0), 0);
  // Si la cuenta viene de un requerimiento con IVA y el monto en la base era el neto sin IVA,
  // el monto total a pagar prevalece con el desglose exacto de IVA.
  const monto = desgloseIva.tieneIva && desgloseIva.total > (Number(c.monto) || 0)
    ? desgloseIva.total
    : (Number(c.monto) || 0);
  const desgloseIslr = c.tipo === 'por_pagar'
    ? resolverDesgloseIslrCuenta({
        nota: c.nota,
        montoCuentaUsd: monto,
        alicuotaIva: desgloseIva.tieneIva ? desgloseIva.alicuota : (c.alicuota_iva ?? null),
      })
    : null;
  const { saldoNetoUsd: saldo } = netoPendienteProveedor({
    montoCuentaUsd: monto,
    abonadoUsd: abonado,
    desgloseIslr,
  });
  let situacion: Situacion;
  if (c.estado === 'anulada') situacion = 'anulada';
  else if (c.estado === 'pagada' || saldo <= 0) situacion = 'pagada';
  else if (c.fecha_vencimiento && c.fecha_vencimiento < hoy) situacion = 'vencida';
  else if (c.fecha_vencimiento && diasEntre(hoy, c.fecha_vencimiento) <= DIAS_POR_VENCER) situacion = 'por_vencer';
  else situacion = 'pendiente';
  const estadoAprobFinal =
    c.tipo !== 'por_pagar' || situacion === 'anulada'
      ? 'no_aplica'
      : situacion === 'pagada'
        ? 'pagada'
        : aprobacionEstado;

  const presCta = extraerFormatosAdjuntos(c);
  const presReq = traza.reqVinculado ? extraerFormatosAdjuntos(traza.reqVinculado) : [];
  const presupuestosCount = presCta.length + presReq.length;

  return {
    ...c,
    monto,
    contraparte,
    abonado,
    saldo,
    situacion,
    empresaId: empresaInfo.id,
    empresaNombre: empresaInfo.name,
    condicionesPago: condYNota.condicionesPago,
    notaLimpia: limpiarTagIslrDeNota(condYNota.notaLimpia),
    aprobacionEstado: estadoAprobFinal,
    aprobacionInfo,
    revisionContadoInfo,
    requiereAprobacionPendiente:
      c.tipo === 'por_pagar' &&
      situacion !== 'anulada' &&
      aprobacionInfo?.estado !== 'aprobado' &&
      revisionContadoInfo?.estado !== 'revisado' &&
      (aprobacionEstado === 'esperando_aprobacion' || revisionContadoInfo?.estado === 'pendiente'),
    esMayorAMil: monto >= 1000,
    traza,
    infoPago,
    desgloseIva,
    desgloseIslr,
    presupuestosCount,
  };
}

/** Orden de la lista (y del reporte): lo más urgente arriba (vencida → por
 *  vencer → pendiente → pagada/anulada); dentro de cada situación la prioridad
 *  marcada manda (alta antes que media/baja/sin) y luego el vencimiento más
 *  cercano. */
function ordenUrgencia(a: CuentaCalc, b: CuentaCalc) {
  const rank: Record<Situacion, number> = { vencida: 0, por_vencer: 1, pendiente: 2, pagada: 3, anulada: 4 };
  if (rank[a.situacion] !== rank[b.situacion]) return rank[a.situacion] - rank[b.situacion];
  const pa = a.prioridad ? PRIORIDAD_RANK[a.prioridad as Prioridad] : 3;
  const pb = b.prioridad ? PRIORIDAD_RANK[b.prioridad as Prioridad] : 3;
  if (pa !== pb) return pa - pb;
  const av = a.fecha_vencimiento ?? '9999-12-31';
  const bv = b.fecha_vencimiento ?? '9999-12-31';
  if (av !== bv) return av < bv ? -1 : 1;
  return cmpText(a.contraparte, b.contraparte);
}

// ── Pestaña (el mismo componente para los dos tipos) ─────────────────────────
export function CuentasTab({ tipo, canWrite }: { tipo: CuentaTipo; canWrite: boolean }) {
  const { colors } = useTheme();
  // 💱 Tasa BCV de hoy: para mostrar al lado de cada monto en US$ su equivalente en Bs (28-oct-2026).
  const { rate: tasaBcv } = useBcvRate();
  const { session, role, fullName, appRole, moduleLevel } = useAuth();
  const canDevolverReqCxp = role === 'admin' || levelMeets(moduleLevel(MODULO_DEVOLVER_REQ), 'escritura');
  const confirm = useConfirm();
  const toast = useToast();
  const cfg = TIPO_CFG[tipo];
  const hoy = hoyISO();
  const uid = session?.user?.id ?? null;

  // Unifica claves de caché con Solicitudes / Requerimientos / Servicios (`created_at` desc);
  // la vista ordena en memoria con `ordenUrgencia` (línea ~3714).
  const { data: todas, loading, refetch } = useTable<Cuenta>('cuentas', { orderBy: 'created_at', ascending: false });
  const { data: abonos, refetch: refetchAbonos } = useTable<CuentaAbono>('cuenta_abonos', { orderBy: 'fecha', ascending: false });
  // 📝 04-nov-2026: notas de «por qué no se ha pagado» (si la tabla falta, viene vacío y no se cae).
  const { data: notasEspera, refetch: refetchNotasEspera } = useTable<NotaEspera>(TABLA_NOTAS_ESPERA, { orderBy: 'created_at', ascending: false });
  const notasEsperaPorCuenta = useMemo(() => notasPorCuenta(notasEspera), [notasEspera]);
  const { data: suppliers, refetch: refetchSuppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: orders, refetch: refetchOrders } = useTable<PurchaseOrder>('purchase_orders', {
    orderBy: 'created_at',
    ascending: false,
    enabled: tipo === 'por_pagar',
  });
  const { data: requirements, refetch: refetchRequirements } = useTable<InventoryRequirement>('inventory_requirements', {
    orderBy: 'created_at',
    ascending: false,
  });
  const resolverReqIdDeCuenta = (cta: Partial<Cuenta> | null | undefined): string | null => {
    if (!cta) return null;
    if (cta.inventory_requirement_id) return cta.inventory_requirement_id;
    return resolverRequerimientoVinculadoACuenta(cta, requirements, orders)?.id ?? null;
  };
  const actualizarCuentaSegura = async (cuentaId: string, patch: Record<string, any>) => {
    const res = await supabase.from('cuentas').update(patch).eq('id', cuentaId).select('id');
    if (res.error && 'inventory_requirement_id' in patch && esErrorConflictoReqIdUnico(res.error)) {
      const { inventory_requirement_id: _omit, ...sinReq } = patch;
      const retry = await supabase.from('cuentas').update(sinReq).eq('id', cuentaId).select('id');
      if (retry.error) return { error: retry.error };
      if (!retry.data || retry.data.length === 0) {
        return { error: { message: 'No se guardó la cuenta: tu usuario no tiene permiso o la cuenta no existe.' } };
      }
      return { error: null };
    }
    if (res.error) return { error: res.error };
    if (!res.data || res.data.length === 0) {
      return { error: { message: 'No se guardó la cuenta: tu usuario no tiene permiso o la cuenta no existe.' } };
    }
    return { error: null };
  };
  const invalidarCachesSyncCompras = () => {
    invalidateTableCache('inventory_requirements');
    invalidateTableCache('cuentas');
    invalidateTableCache('cuenta_abonos');
    invalidateTableCache('purchase_orders');
  };
  // 💱 05-nov-2026: En Por Pagar los requerimientos SIEMPRE se actualizan a la tasa del día de hoy
  //    por defecto (`usarTasaEseDiaGlobal = false`), con un botón enorme global y por tarjeta para
  //    alternar si se desea ver/usar la tasa de ese día (del requerimiento).
  const [usarTasaEseDiaGlobal, setUsarTasaEseDiaGlobal] = useState(false);
  const [usarTasaEseDiaCuentasIds, setUsarTasaEseDiaCuentasIds] = useState<Set<string>>(new Set());
  const [tasasPorFecha, setTasasPorFecha] = useState<Map<string, number>>(new Map());
  const usaTasaDeEseDia = (id?: string | null, cuentaRef?: Partial<Cuenta> | null): boolean => {
    const metaC = cuentaRef ? extraerContadoMeta(cuentaRef.nota) : null;
    const pagadaEnBsFijo =
      cuentaRef?.estado === 'pagada' &&
      metaC?.moneda === 'VES' &&
      (Number(metaC.totalBs) || 0) > 0;
    const baseDefault = pagadaEnBsFijo ? true : usarTasaEseDiaGlobal;
    return Boolean(id && usarTasaEseDiaCuentasIds.has(id) ? !baseDefault : baseDefault);
  };
  const toggleTasaEseDiaCuenta = (id: string) => {
    setUsarTasaEseDiaCuentasIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleTasaEseDiaGlobal = () => {
    setUsarTasaEseDiaGlobal((v) => !v);
    setUsarTasaEseDiaCuentasIds(new Set());
  };
  const reqPorIdBs = useMemo(() => new Map((requirements || []).map((r) => [r.id, r] as [string, InventoryRequirement])), [requirements]);
  const tasaHistoricaDe = (c: any, req?: any): number | null => {
    const fReq = String(req?.created_at || '').slice(0, 10);
    if (fReq && tasasPorFecha.has(fReq)) return tasasPorFecha.get(fReq) ?? null;
    const fEmi = String(c?.fecha_emision || '').slice(0, 10);
    if (fEmi && tasasPorFecha.has(fEmi)) return tasasPorFecha.get(fEmi) ?? null;
    return null;
  };
  const bsDe = (c: any) => {
    const req = c?.inventory_requirement_id ? (reqPorIdBs.get(c.inventory_requirement_id) as any) : null;
    const usarEseDia = tipo === 'por_pagar' ? usaTasaDeEseDia(c?.id, c) : false;
    return montosBsCuenta(c, req, tasaBcv, {
      actualizarATasaDelDia: tipo === 'por_pagar' ? !usarEseDia : false,
      tasaFechaEmision: tasaHistoricaDe(c, req),
    });
  };
  const { data: machinery } = useTable<Machinery>('machinery', { orderBy: 'code' });
  const { data: vehicles } = useTable<Vehicle>('vehicles', { orderBy: 'plate' });
  const { data: servicios, refetch: refetchServicios } = useTable<ServicioRecord>('servicios', {
    orderBy: 'created_at',
    ascending: false,
    realtimeFrom: 'servicios',
    enabled: tipo === 'por_pagar',
  });
  const indiceFacturasSrv = useMemo(
    () => (tipo === 'por_pagar' ? construirIndiceFacturasServicios(servicios, todas) : null),
    [tipo, servicios, todas],
  );
  const resolverArchivosFacturaCuenta = (
    c: Pick<Cuenta, 'id' | 'factura_url' | 'nota' | 'inventory_requirement_id'>,
  ): ArchivoSoporte[] => {
    const out: ArchivoSoporte[] = [];
    const seen = new Set<string>();
    const add = (url?: string | null, tipoArch?: string | null, nombre?: string | null) => {
      const u = String(url ?? '').trim();
      if (!u || !/^https?:\/\//i.test(u) || seen.has(u)) return;
      seen.add(u);
      const esPdf = tipoArch === 'pdf' || /\.pdf($|\?|#)/i.test(u);
      out.push({
        url: u,
        tipo: esPdf ? 'pdf' : 'image',
        nombre: String(nombre ?? '').trim() || (esPdf ? 'Factura.pdf' : 'Factura'),
      });
    };

    const facCta = extraerFacturaCuenta(c as Cuenta);
    if (facCta?.archivos?.length) {
      facCta.archivos.forEach((a) => add(a.url, a.tipo, a.nombre));
    }
    const reqVinc = c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) ?? null : null;
    const facReq = reqVinc ? extraerFactura(reqVinc) : null;
    if (facReq?.archivos?.length) {
      facReq.archivos.forEach((a) => add(a.url, a.tipo, a.nombre));
    }
    if (c.factura_url) {
      add(c.factura_url, null, facCta?.nombre || facReq?.nombre || 'Factura');
    }
    if (facReq?.url) {
      add(facReq.url, facReq.tipo, facReq.nombre || 'Factura');
    }
    const docsSrv = indiceFacturasSrv?.porCuentaId.get(c.id) ?? [];
    for (const d of docsSrv) {
      const etiqueta =
        d.origen === 'servicio_hermano' && d.origenCodigo
          ? `${d.name} · en ${d.origenCodigo}`
          : d.name;
      add(d.url, d.kind, etiqueta);
    }
    return out;
  };
  const { data: contactos } = useTable<Contacto>('contactos', {
    orderBy: 'name',
    realtimeFrom: 'contactos',
    enabled: tipo === 'por_cobrar',
  });

  // 🚜 Estado para vincular/desglosar Máquina, Vehículo u Obra directo en Por Pagar
  const [desgloseEqForm, setDesgloseEqForm] = useState<CuentaEquipoDesglose[]>([]);
  const [pickEqIdx, setPickEqIdx] = useState<number | null>(null);
  const [busqEqForm, setBusqEqForm] = useState('');

  // ⚙️ Configuración y permisos de Aprobación Gerencial en Por Pagar
  const [configAprobacion, setConfigAprobacion] = useState<ReglaAprobacionMonto>(obtenerConfigAprobacionMonto);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [cfgActivo, setCfgActivo] = useState(true);
  const [cfgExigirEnTodos, setCfgExigirEnTodos] = useState(true);
  const [cfgMonto, setCfgMonto] = useState('0');
  const [cfgEmpresaId, setCfgEmpresaId] = useState<string | null>(null);
  const [cfgEmpresaNombre, setCfgEmpresaNombre] = useState('Todas las empresas');
  const [cfgAprobadoresIds, setCfgAprobadoresIds] = useState<string[]>([]);
  const [cfgAprobadoresNombres, setCfgAprobadoresNombres] = useState<string[]>([]);
  const [cfgUserSearch, setCfgUserSearch] = useState('');
  const [usuariosSistema, setUsuariosSistema] = useState<Array<{
    id: string;
    full_name: string;
    username?: string | null;
    cedula?: string | null;
    role?: string | null;
    app_role_name?: string | null;
  }>>([]);
  const [auditLogsCompra, setAuditLogsCompra] = useState<AuditLog[]>([]);
  const auditCargadosCxpRef = useRef<Set<string>>(new Set());
  const [cargandoAuditCxpKey, setCargandoAuditCxpKey] = useState<string | null>(null);

  const asegurarAuditLogsCxp = async (rowIds: (string | null | undefined)[], keyCard: string) => {
    const pendientes = Array.from(
      new Set(rowIds.filter((x): x is string => Boolean(x && !auditCargadosCxpRef.current.has(x)))),
    );
    if (pendientes.length === 0) return;
    pendientes.forEach((id) => auditCargadosCxpRef.current.add(id));
    setCargandoAuditCxpKey(keyCard);
    try {
      const { data: logs } = await supabase
        .from('audit_log')
        .select('id, at, user_id, user_name, action, table_name, row_id, changes')
        .in('row_id', pendientes)
        .order('at', { ascending: true })
        .limit(300);
      if (Array.isArray(logs) && logs.length > 0) {
        setAuditLogsCompra((prev) => {
          const vistos = new Set(prev.map((x) => x.id));
          const nuevos = (logs as AuditLog[]).filter((x) => !vistos.has(x.id));
          return nuevos.length > 0 ? [...prev, ...nuevos] : prev;
        });
      }
    } catch {
      pendientes.forEach((id) => auditCargadosCxpRef.current.delete(id));
    } finally {
      setCargandoAuditCxpKey((cur) => (cur === keyCard ? null : cur));
    }
  };

  useEffect(() => {
    if (tipo !== 'por_pagar') return;
    let cancel = false;
    (async () => {
      try {
        const [{ data: profs }, { data: ft }, { data: tasasHist }] = await Promise.all([
          supabase.from('profiles').select('id, full_name, username, cedula, role, app_role:app_role_id(name)'),
          supabase.from('feature_toggles').select('key, enabled, extra_user_ids').eq('key', 'compras_req_aprobacion').maybeSingle(),
          supabase.from('bcv_rates').select('rate_date, rate').order('rate_date', { ascending: false }).limit(180),
        ]);
        if (cancel) return;
        if (Array.isArray(tasasHist)) {
          const mT = new Map<string, number>();
          tasasHist.forEach((row: any) => {
            const d = String(row?.rate_date || '').slice(0, 10);
            const r = Number(row?.rate) || 0;
            if (d && r > 0 && !mT.has(d)) mT.set(d, r);
          });
          setTasasPorFecha(mT);
        }
        const lista = ((profs ?? []) as any[])
          .filter((p) => String(p.full_name || p.username || '').trim())
          .map((p) => ({
            id: String(p.id),
            full_name: String(p.full_name || p.username || '').trim(),
            username: p.username ? String(p.username) : null,
            cedula: p.cedula ? String(p.cedula) : null,
            role: p.role ? String(p.role) : null,
            app_role_name: p.app_role?.name ? String(p.app_role.name) : null,
          }))
          .sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'));
        setUsuariosSistema(lista);

        if (ft) {
          const ids = Array.isArray(ft.extra_user_ids) ? ft.extra_user_ids.map(String) : [];
          const nombresDesdeIds = ids
            .map((id) => lista.find((u) => u.id === id)?.full_name)
            .filter((n): n is string => Boolean(n));
          setConfigAprobacion((prev) => {
            const next: ReglaAprobacionMonto = {
              ...prev,
              activo: typeof ft.enabled === 'boolean' ? ft.enabled : prev.activo,
              aprobadoresIds: ids.length > 0 ? ids : prev.aprobadoresIds,
              aprobadoresNombres: nombresDesdeIds.length > 0 ? nombresDesdeIds : prev.aprobadoresNombres,
            };
            guardarConfigAprobacionMonto(next);
            return next;
          });
        }
      } catch { }
    })();
    return () => { cancel = true; };
  }, [tipo]);

  const usuariosMapCxp = useMemo(() => {
    const m = new Map<string, string>();
    usuariosSistema.forEach((u) => {
      if (u.id && u.full_name) m.set(u.id, u.full_name);
    });
    auditLogsCompra.forEach((l) => {
      const n = String(l.user_name || '').trim();
      if (l.user_id && n && !m.has(String(l.user_id))) m.set(String(l.user_id), n);
    });
    return m;
  }, [usuariosSistema, auditLogsCompra]);

  const logsPorRowIdCxp = useMemo(() => {
    const m = new Map<string, AuditLog[]>();
    auditLogsCompra.forEach((l) => {
      if (l.row_id) {
        const k = String(l.row_id);
        const arr = m.get(k) ?? [];
        arr.push(l);
        m.set(k, arr);
      }
      const ctaIdDel = l.table_name === 'cuenta_abonos' ? (l.changes as any)?.cuenta_id : null;
      if (ctaIdDel && typeof ctaIdDel === 'string') {
        const arrC = m.get(ctaIdDel) ?? [];
        arrC.push(l);
        m.set(ctaIdDel, arrC);
      }
    });
    return m;
  }, [auditLogsCompra]);

  const miPerfil = useMemo(
    () => usuariosSistema.find((u) => u.id === uid) || null,
    [usuariosSistema, uid]
  );

  // 🔒 Quién configura al aprobador y quién aprueba lo decide la BASE por la cuenta
  //    conectada (30-oct-2026), no el nombre: ver src/lib/permisosAprobacion.ts.
  const permisosAprob = usePermisosAprobacion(uid);
  const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;
  const puedeAprobarPagos = permisosAprob.puedeAprobar;

  // El aprobador designado o un admin siempre puede operar y modificar peticiones en Por Pagar
  const puedeOperarCxp = canWrite || puedeAprobarPagos || role === 'admin';

  const aprobadoresLabel = useMemo(
    () =>
      configAprobacion.aprobadoresNombres && configAprobacion.aprobadoresNombres.length > 0
        ? configAprobacion.aprobadoresNombres.join(' / ')
        : 'Gerente General',
    [configAprobacion.aprobadoresNombres]
  );

  const abrirConfigAprobadorModal = () => {
    if (!puedeVerConfigAprobacion) {
      toast.error('Solo los responsables de sistemas pueden abrir esta configuración.');
      return;
    }
    const cur = configAprobacion || obtenerConfigAprobacionMonto();
    setCfgActivo(cur.activo !== false);
    const esTodos = Boolean(cur.exigirEnTodos || Number(cur.montoLimiteUSD) === 0);
    setCfgExigirEnTodos(esTodos);
    setCfgMonto(String(cur.montoLimiteUSD ?? 0));
    setCfgEmpresaId(cur.empresaId || null);
    setCfgEmpresaNombre(cur.empresaNombre || 'Todas las empresas');
    setCfgAprobadoresIds(Array.isArray(cur.aprobadoresIds) ? cur.aprobadoresIds : []);
    setCfgAprobadoresNombres(cur.aprobadoresNombres?.length ? cur.aprobadoresNombres : ['Gerente General']);
    setCfgUserSearch('');
    setConfigModalOpen(true);
  };

  const toggleUsuarioAprobadorCxp = (u: { id: string; full_name: string }) => {
    setCfgAprobadoresIds((prevIds) => {
      const yaEsta = prevIds.includes(u.id);
      const nextIds = yaEsta ? prevIds.filter((id) => id !== u.id) : [...prevIds, u.id];
      setCfgAprobadoresNombres((prevNames) => {
        if (yaEsta) {
          return prevNames.filter((n) => norm(n) !== norm(u.full_name));
        }
        const existeNombre = prevNames.some((n) => norm(n) === norm(u.full_name));
        return existeNombre ? prevNames : [...prevNames, u.full_name];
      });
      return nextIds;
    });
  };

  const guardarConfigAprobadorModal = async () => {
    if (!puedeVerConfigAprobacion) {
      toast.error('Solo los responsables de sistemas pueden guardar esta configuración.');
      return;
    }
    const m = cfgExigirEnTodos ? 0 : parseNum(cfgMonto);
    if (!cfgExigirEnTodos && !(m >= 0)) {
      toast.error('Indica un monto límite válido en USD.');
      return;
    }
    const nombresFinales = cfgAprobadoresNombres.length > 0 ? cfgAprobadoresNombres : ['Gerente General'];
    const nuevaRegla: ReglaAprobacionMonto = {
      montoLimiteUSD: m,
      exigirEnTodos: cfgExigirEnTodos,
      empresaId: cfgEmpresaId,
      empresaNombre: cfgEmpresaNombre,
      aprobadoresIds: cfgAprobadoresIds,
      aprobadoresNombres: nombresFinales,
      activo: cfgActivo,
    };
    // Primero la base (que valida quién puede); solo si acepta se guarda en el equipo.
    const { error: errCfg } = await supabase.from('feature_toggles').upsert({
      key: 'compras_req_aprobacion',
      enabled: cfgActivo,
      extra_user_ids: cfgAprobadoresIds,
      updated_at: nowISO(),
      updated_by: uid,
    });
    if (errCfg) return toast.error(errCfg.message);
    guardarConfigAprobacionMonto(nuevaRegla);
    setConfigAprobacion(nuevaRegla);
    setConfigModalOpen(false);
    toast.success(
      cfgActivo
        ? `Aprobador configurado: ${nombresFinales.join(', ')} (${cfgExigirEnTodos ? 'Todas las cuentas' : `> $${m.toLocaleString()} USD`}).`
        : 'Regla de aprobador desactivada.'
    );
  };

  // Filtro de estado prioritario en Por Pagar
  const [filtroEstadoCxp, setFiltroEstadoCxp] = useState<FiltroEstadoCxp>('todos');

  // 👁️ Tarjetas KPI ocultas individualmente por el usuario (persistidas localmente)
  const storageKeyTarjetasCxp = `cxp_tarjetas_ocultas_${uid || 'anon'}`;
  const [tarjetasOcultasCxp, setTarjetasOcultasCxp] = useState<TarjetaConfigurableCxp[]>([]);
  const [configTarjetasOpen, setConfigTarjetasOpen] = useState(false);

  useEffect(() => {
    if (tipo !== 'por_pagar') return;
    let vivo = true;
    AsyncStorage.getItem(storageKeyTarjetasCxp)
      .then((val) => {
        if (!vivo) return;
        setTarjetasOcultasCxp(parsearTarjetasOcultasCxp(val));
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, [tipo, storageKeyTarjetasCxp]);

  const toggleTarjetaVisibleCxp = (key: TarjetaConfigurableCxp) => {
    setTarjetasOcultasCxp((prev) => {
      const { ocultas, nuevoFiltro } = alternarTarjetaOcultaCxp(prev, key, filtroEstadoCxp);
      if (nuevoFiltro !== filtroEstadoCxp) setFiltroEstadoCxp(nuevoFiltro);
      AsyncStorage.setItem(storageKeyTarjetasCxp, JSON.stringify(ocultas)).catch(() => {});
      return ocultas;
    });
  };

  const mostrarTodasTarjetasCxp = () => {
    setTarjetasOcultasCxp([]);
    AsyncStorage.removeItem(storageKeyTarjetasCxp).catch(() => {});
  };

  const ocultasCxpSet = useMemo(() => new Set(tarjetasOcultasCxp), [tarjetasOcultasCxp]);

  // 📅 Filtro por Fecha Específica o Rango de Fechas en Por Pagar
  const hoyCaracas = useMemo(() => new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10), []);
  const [fechaResumenAprob, setFechaResumenAprob] = useState<string>(() => new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10));
  const [formContadoYaPagada, setFormContadoYaPagada] = useState(false);
  const [facMarcarContadoRevision, setFacMarcarContadoRevision] = useState(false);
  const [modoFechaCxp, setModoFechaCxp] = useState<'todas' | 'dia' | 'rango'>('todas');
  const [campoFechaCxp, setCampoFechaCxp] = useState<'cualquiera' | 'aprobacion' | 'envio' | 'solicitud'>('cualquiera');
  const [fechaDesdeCxp, setFechaDesdeCxp] = useState('');
  const [fechaHastaCxp, setFechaHastaCxp] = useState('');
  const [monedaFiltroCxp, setMonedaFiltroCxp] = useState<'todas' | MonedaRealPago>('todas');
  const [filtroFactura, setFiltroFactura] = useState<FiltroFacturaCuenta>('todas');
  const permitidosVistaCuentas: readonly ('actual' | 'kanban' | 'lista')[] =
    tipo === 'por_pagar' ? ['actual', 'kanban', 'lista'] : ['actual', 'lista'];
  const [modoVista, setModoVista] = useComprasVista(
    'por_pagar',
    `${session?.user?.id || 'anon'}_${tipo}`,
    permitidosVistaCuentas,
  );
  const [detalleModalId, setDetalleModalId] = useState<string | null>(null);
  const PAGE_CARDS_CXP = 50;
  const [limiteTarjetasCxp, setLimiteTarjetasCxp] = useState<number>(PAGE_CARDS_CXP);

  // Tarjetas desplegadas (plegable / desplegable individual y en lote)
  const [tarjetasAbiertasIds, setTarjetasAbiertasIds] = useState<Set<string>>(new Set());
  const toggleTarjetaCuenta = (id: string) => {
    setTarjetasAbiertasIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Renglones visibles por defecto en la tarjeta; el Set guarda solo los que el usuario oculte
  const [renglonesOcultosIds, setRenglonesOcultosIds] = useState<Set<string>>(new Set());
  const toggleRenglonesCuenta = (id: string) => {
    setRenglonesOcultosIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Métodos, condiciones y datos de pago desplegables por cuenta (por defecto oculto / plegado)
  const [metodosPagoAbiertosIds, setMetodosPagoAbiertosIds] = useState<Set<string>>(new Set());
  const toggleMetodosPagoCuenta = (id: string) => {
    setMetodosPagoAbiertosIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ✏️ Edición bidireccional de ítems del Requerimiento desde Por Pagar (Jesús Lozada / Aprobador / Admin)
  type DraftItemCxp = {
    name: string;
    qty: string;
    unit: string;
    unitUsd: string;
    note: string;
    exento: boolean;
    item_id: string | null;
    supplier_id?: string | null;
    supplier_name?: string | null;
    orig?: RequirementLine | null;
  };
  const [editItemsCuenta, setEditItemsCuenta] = useState<CuentaCalc | null>(null);
  const [editItemsDraft, setEditItemsDraft] = useState<DraftItemCxp[]>([]);
  const [editItemsIvaAlicuota, setEditItemsIvaAlicuota] = useState<number>(0);
  const [editItemsMotivo, setEditItemsMotivo] = useState('');
  const [guardandoItemsCxp, setGuardandoItemsCxp] = useState(false);

  const abrirEditorItemsCxp = (c: CuentaCalc) => {
    if (!puedeAprobarPagos && !canWrite) {
      return toast.error(`Solo ${aprobadoresLabel} está autorizado para modificar los ítems en Por Pagar.`);
    }
    const reqVinc = c.traza.reqVinculado;
    const baseItems: RequirementLine[] =
      reqVinc && Array.isArray(reqVinc.items) && reqVinc.items.length > 0
        ? reqVinc.items
        : c.traza.items.length > 0
          ? c.traza.items
          : [
            {
              product_id: null,
              name: c.concepto || 'Ítem de compra',
              qty: 1,
              unit: 'und',
              est_price: Number(c.monto) || 0,
              currency: 'USD',
              note: null,
              exento: true,
            },
          ];
    setEditItemsCuenta(c);
    setEditItemsIvaAlicuota(
      c.desgloseIva?.alicuota ??
      (reqVinc?.iva_alicuota != null ? Number(reqVinc.iva_alicuota) : (c.alicuota_iva != null ? Number(c.alicuota_iva) : resolverAlicuotaIvaRequerimiento(reqVinc, c.nota)))
    );
    // ⚠️ 31-oct-2026: las líneas en Bs se pasan a $ con la tasa con que se registró la
    //    cuenta (la anota la base en la nota), no con la de hoy: si no, quitar un renglón
    //    le cambiaba el precio a los demás.
    const mTasaCta = String(c.nota || '').match(/\(Bs\s*([\d.]+)\s*por \$\)/);
    const tasaCta = mTasaCta && Number(mTasaCta[1]) > 0 ? Number(mTasaCta[1]) : tasaBcv;
    setEditItemsDraft(
      baseItems.map((it) => ({
        name: String(it.name || ''),
        qty: String(Number(it.qty) || 1),
        unit: String(it.unit || 'und'),
        unitUsd: String(Math.round(precioUnitarioUsdLinea(it, tasaCta) * 10000) / 10000),
        note: String(it.note || ''),
        exento: Boolean(it.exento),
        item_id: (it as any).item_id ?? it.product_id ?? null,
        supplier_id: it.supplier_id ?? null,
        supplier_name: it.supplier_name ?? null,
        orig: it,
      }))
    );
    setEditItemsMotivo('');
  };

  const guardarModificacionItemsCxp = async () => {
    if (!editItemsCuenta) return;
    const validos: RequirementLine[] = editItemsDraft
      .map((l) => {
        const qVal = parseNum(l.qty);
        const pVal = parseNum(l.unitUsd);
        const unitUsd = pVal > 0 ? pVal : 0;
        const orig = l.orig || null;
        return {
          ...(orig || {}),
          product_id: l.item_id ?? null,
          name: l.name.trim(),
          qty: qVal,
          unit: l.unit.trim() || 'und',
          est_price: unitUsd,
          price_usd: unitUsd > 0 ? unitUsd : undefined,
          total_usd: unitUsd > 0 ? Math.round(qVal * unitUsd * 100) / 100 : undefined,
          modo_precio: 'unidad' as const,
          currency: 'USD' as const,
          note: l.note.trim() || null,
          exento: Boolean(l.exento),
          supplier_id: l.supplier_id ?? editItemsCuenta.supplier_id ?? null,
          supplier_name: l.supplier_name ?? editItemsCuenta.contraparte ?? null,
          ...(editItemsCuenta.traza.reqVinculado?.status === 'recibido' ? { received: true } : {}),
        };
      })
      .filter((l) => l.name && l.qty > 0);

    if (validos.length === 0) {
      return toast.error('La petición debe conservar al menos 1 ítem válido con cantidad mayor a 0. Si deseas cancelar todo el pedido, usa el botón ⛔ Anular.');
    }

    const reqVinc = editItemsCuenta.traza.reqVinculado;
    const itemsAntes: RequirementLine[] =
      reqVinc && Array.isArray(reqVinc.items) && reqVinc.items.length > 0
        ? reqVinc.items
        : editItemsCuenta.traza.items;

    const diff = calcularDiffItemsCompra(itemsAntes, validos);
    if (!diff.huboCambios && !editItemsMotivo.trim()) {
      setEditItemsCuenta(null);
      return toast.info('No se detectaron cambios en los ítems.');
    }

    // Calcular total considerando IVA si el requerimiento tenía alícuota de IVA
    const alicuota = Number(editItemsIvaAlicuota) || 0;
    const subtotalBruto = validos.reduce((acc, it) => acc + (Number(it.qty) || 0) * (Number(it.est_price) || 0), 0);
    const baseGravable = validos.reduce((acc, it) => acc + (it.exento ? 0 : (Number(it.qty) || 0) * (Number(it.est_price) || 0)), 0);
    const ivaMonto = alicuota > 0 ? Math.round(baseGravable * (alicuota / 100) * 100) / 100 : 0;
    const nuevoMontoTotal = Math.round((subtotalBruto + ivaMonto) * 100) / 100;

    const nuevoConcepto = validos
      .map((it) => `${it.name} (${it.qty} ${it.unit || 'und'})`)
      .join(', ');

    const autorNombre = miPerfil?.full_name || fullName || session?.user?.email || 'Jesús Lozada';
    const motivoStr = editItemsMotivo.trim() ? ` · Motivo: ${editItemsMotivo.trim()}` : '';
    const detalleHist = `${diff.resumenTexto}${motivoStr}`;

    setGuardandoItemsCxp(true);
    try {
      const eventoHist = {
        tipo: 'items_modificados' as const,
        fecha: nowISO(),
        usuarioNombre: autorNombre,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `Modificación de ítems en Por Pagar (${editItemsCuenta.ocCode || editItemsCuenta.traza.reqCode || editItemsCuenta.code || editItemsCuenta.documento || 'CXP'})`,
        detalle: detalleHist,
        montoAntes: Number(editItemsCuenta.monto) || diff.montoAntes,
        montoDespues: nuevoMontoTotal,
        cambiosItems: diff.cambios,
      };

      // 1. Si hay requerimiento vinculado, actualizar primero inventory_requirements
      //    El trigger `trg_req_sync_compra` actualizará purchase_orders y cuentas.monto / concepto automáticamente.
      const reqId = editItemsCuenta.inventory_requirement_id || reqVinc?.id || null;
      let tituloReqSync: string | null = nuevoConcepto;
      if (reqId) {
        const { data: rRow } = await supabase
          .from('inventory_requirements')
          .select('id, title, observaciones')
          .eq('id', reqId)
          .maybeSingle();
        const obsBase = rRow?.observaciones ?? reqVinc?.observaciones ?? null;
        const tituloPrev = rRow?.title ?? reqVinc?.title ?? null;
        tituloReqSync =
          sincronizarTituloRequerimientoEditado({
            tituloFormulario: tituloPrev,
            tituloAnterior: tituloPrev,
            itemsAntes,
            itemsDespues: validos,
          }) || nuevoConcepto;
        const obsConHist = anexarEventoHistorial(obsBase, eventoHist);
        const { error: errReq } = await supabase
          .from('inventory_requirements')
          .update({
            items: validos,
            title: tituloReqSync,
            observaciones: obsConHist,
          })
          .eq('id', reqId);
        if (errReq) throw errReq;
      }

      // 2. Actualizar la nota y concepto de la cuenta con el evento en el historial y monto con IVA
      const notaConHist = anexarEventoHistorial(
        inyectarIvaEnCuentaNota(editItemsCuenta.nota, alicuota),
        eventoHist
      );
      const conceptoCtaSync = editItemsCuenta.inventory_requirement_id
        ? sincronizarConceptoCuentaConRequerimiento({
            conceptoActual: editItemsCuenta.concepto,
            reqCode: editItemsCuenta.traza.reqCode,
            tituloEfectivo: tituloReqSync,
            items: validos,
          })
        : nuevoConcepto;
      const patchCuentaBase: Record<string, any> = {
        nota: notaConHist,
        concepto: conceptoCtaSync,
        alicuota_iva: alicuota,
        updated_at: nowISO(),
      };
      let { error: errCta } = await supabase
        .from('cuentas')
        .update({ ...patchCuentaBase, monto: nuevoMontoTotal })
        .eq('id', editItemsCuenta.id);
      if (errCta) {
        ({ error: errCta } = await supabase
          .from('cuentas')
          .update(patchCuentaBase)
          .eq('id', editItemsCuenta.id));
      }
      if (errCta) throw errCta;

      // Si había orden de compra vinculada sin trigger directo, sincronizarla también
      if (editItemsCuenta.order_id && !editItemsCuenta.inventory_requirement_id) {
        try {
          await supabase
            .from('purchase_orders')
            .update({
              items: validos.map((it) => ({
                item_id: it.product_id,
                name: it.name,
                qty: it.qty,
                unit: it.unit,
                unit_price: Number(it.est_price) || 0,
              })),
              total: nuevoMontoTotal,
            })
            .eq('id', editItemsCuenta.order_id);
        } catch { }
      }

      setEditItemsCuenta(null);
      refetchRequirements();
      refetch();
      toast.success(`✅ Ítems actualizados por ${autorNombre}. Se sincronizó el Requerimiento y se guardó en el Histórico.`);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron guardar los cambios en los ítems.');
    } finally {
      setGuardandoItemsCxp(false);
    }
  };

  // Filtro por empresa (una o varias)
  const [empresaSel, setEmpresaSel] = useState<Set<string>>(new Set());
  const [cxpAnalistaSel, setCxpAnalistaSel] = useState('TODOS');
  const [cxpSolicitanteSel, setCxpSolicitanteSel] = useState('TODOS');
  const [empresasOpen, setEmpresasOpen] = useState(false);
  const [empresaQ, setEmpresaQ] = useState('');

  // ── Gestión de Alimentación y Descuentos directamente en Por Cobrar ─────────
  const [aliadosCxc, setAliadosCxc] = useState<AliadoCxcOpcion[]>([]);
  const [contactosAlimCxc, setContactosAlimCxc] = useState<ContactoCxcOpcion[]>([]);
  useEffect(() => {
    if (tipo !== 'por_cobrar') return;
    let alive = true;
    Promise.all([cargarAliadosParaPorCobrar(), cargarContactosParaPorCobrar()]).then(([als, conts]) => {
      if (!alive) return;
      setAliadosCxc(als);
      setContactosAlimCxc(conts);
    });
    return () => { alive = false; };
  }, [tipo]);

  // Registro manual de Alimentación desde Por Cobrar (sin esperar a Cocina)
  const [alimManualOpen, setAlimManualOpen] = useState(false);
  const [alimManTipo, setAlimManTipo] = useState<'empresa' | 'aliado' | 'persona'>('empresa');
  const [alimManEmpresaId, setAlimManEmpresaId] = useState<string | null>(null);
  const [alimManLibre, setAlimManLibre] = useState('');
  const [alimManBusq, setAlimManBusq] = useState('');
  const [alimManComidas, setAlimManComidas] = useState('');
  const [alimManMonto, setAlimManMonto] = useState('');
  const [alimManDescTipo, setAlimManDescTipo] = useState<TipoDescuentoCxc>('usd');
  const [alimManDescVal, setAlimManDescVal] = useState('');
  const [alimManDescMotivo, setAlimManDescMotivo] = useState('');
  const [alimManPagada, setAlimManPagada] = useState(false);
  const [alimManNota, setAlimManNota] = useState('');
  const [alimManGuardando, setAlimManGuardando] = useState(false);

  const [filtroOrigenCxc, setFiltroOrigenCxc] = useState<'todas' | 'alimentacion' | 'con_descuento'>('todas');
  const [alimOpen, setAlimOpen] = useState(false);
  const [alimDesde, setAlimDesde] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [alimHasta, setAlimHasta] = useState(() => hoy);
  const [alimCargando, setAlimCargando] = useState(false);
  const [alimError, setAlimError] = useState<string | null>(null);
  const [alimFilas, setAlimFilas] = useState<FilaAlimentacionPorCobrar[]>([]);
  const [alimBusq, setAlimBusq] = useState('');
  const [alimClaseFiltro, setAlimClaseFiltro] = useState<'todos' | 'empresa' | 'aliado' | 'contacto' | 'nomina'>('todos');
  const [alimEstadoFiltro, setAlimEstadoFiltro] = useState<'todos' | 'pendiente' | 'pagada' | 'sin_cargar'>('todos');
  const [alimEntidadSel, setAlimEntidadSel] = useState<string | null>(null);
  const [alimVerTodasEntidades, setAlimVerTodasEntidades] = useState(false);
  const [alimTab, setAlimTab] = useState<'cuentas' | 'cocina'>('cuentas');
  const [alimLoteGuardando, setAlimLoteGuardando] = useState(false);
  const [alimGuardandoClave, setAlimGuardandoClave] = useState<string | null>(null);

  // Filtro adicional por Persona / Aliado / Cliente en Por Cobrar
  const [contraparteSelCxc, setContraparteSelCxc] = useState<Set<string>>(new Set());
  const [contraparteFiltroOpen, setContraparteFiltroOpen] = useState(false);
  const [contraparteFiltroQ, setContraparteFiltroQ] = useState('');

  // Modal rápido de Descuento / Modificación de monto para Por Cobrar (aliado, empresa o persona)
  const [descCuenta, setDescCuenta] = useState<CuentaCalc | null>(null);
  const [descTipo, setDescTipo] = useState<TipoDescuentoCxc>('usd');
  const [descValor, setDescValor] = useState('');
  const [descMotivo, setDescMotivo] = useState('');
  const [descBrutoEdit, setDescBrutoEdit] = useState('');
  const [descGuardando, setDescGuardando] = useState(false);

  // Modal de opciones con checks para el Recibo de Cobro (desglose por plato, precios, descuento, nota)
  const [reciboOpcionesDe, setReciboOpcionesDe] = useState<CuentaCalc | null>(null);
  const [recOptDesglose, setRecOptDesglose] = useState(true);
  const [recOptPrecio, setRecOptPrecio] = useState(true);
  const [recOptDescuento, setRecOptDescuento] = useState(true);
  const [recOptNota, setRecOptNota] = useState(true);
  const [recOptCondiciones, setRecOptCondiciones] = useState(true);
  const [recCargandoMenu, setRecCargandoMenu] = useState(false);
  const [recNotaConMenu, setRecNotaConMenu] = useState<string | null>(null);

  // Selector de contraparte extendido en Por Cobrar (Empresa / Aliado / Persona) y Descuento en form
  const [contraparteTipoCxc, setContraparteTipoCxc] = useState<'empresa' | 'aliado' | 'persona'>('empresa');
  const [contraparteLibreCxc, setContraparteLibreCxc] = useState('');
  const [aliadoBusqForm, setAliadoBusqForm] = useState('');
  const [formDescActivo, setFormDescActivo] = useState(false);
  const [formDescTipo, setFormDescTipo] = useState<TipoDescuentoCxc>('usd');
  const [formDescValor, setFormDescValor] = useState('');
  const [formDescMotivo, setFormDescMotivo] = useState('');
  const [formMontoBruto, setFormMontoBruto] = useState('');

  // Maestro de contrapartes: proveedores para pagar, empresas para cobrar.
  const maestro = useMemo(
    () => (cfg.maestro === 'suppliers'
      ? suppliers.map((s) => ({ id: s.id, name: s.name, rif: s.rif, tags: s.tags }))
      : generalCompanies(companies).map((c) => ({ id: c.id, name: c.name, rif: null, tags: null }))
    ).slice().sort((a, b) => cmpText(a.name, b.name)),
    [cfg.maestro, suppliers, companies],
  );
  /** id → nombre. En la base solo vive el id; el nombre se resuelve aquí, así
   *  que si lo corrigen en el maestro, todas las deudas se corrigen solas. */
  const nombreDe = useMemo(() => {
    const m = new Map<string, string>();
    maestro.forEach((x) => m.set(x.id, x.name));
    const cm = new Map<string, string>();
    (contactos ?? []).forEach((x) => { if (x.id && x.name) cm.set(x.id, x.name); });
    // Fallback a `client_id` (contactos de Ventas) o al NOMBRE LIBRE (`contraparte`)
    // cuando la cuenta no viene de `companies` (p. ej. ventas a crédito o mangueras).
    return (c: Cuenta) => {
      const id = (c.tipo === 'por_pagar' ? c.supplier_id : c.company_id) ?? '';
      const nombre = m.get(id);
      if (nombre) return nombre;
      if (c.tipo === 'por_cobrar' && c.client_id) {
        const nomCli = cm.get(c.client_id);
        if (nomCli) return nomCli;
      }
      const libre = (c.contraparte ?? '').trim();
      if (libre && libre.toUpperCase() !== 'PROVEEDOR') return libre;
      if (c.tipo === 'por_pagar' && c.inventory_requirement_id) {
        const req = reqPorIdBs.get(c.inventory_requirement_id);
        if (req) {
          const desglose = desgloseProveedoresDeReq(req, suppliers, tasaBcv, { actualizarATasaDelDia: true });
          if (desglose.length === 1) return desglose[0].proveedor;
          if (desglose.length > 1) return `${desglose.length} PROVEEDORES (${desglose.map((d) => d.proveedor).join(' / ')})`;
        }
      }
      return libre || '—';
    };
  }, [maestro, contactos, reqPorIdBs, suppliers, tasaBcv]);

  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const [sinFacturaTarget, setSinFacturaTarget] = useState<CuentaCalc[] | null>(null);
  const [motivoSinFactura, setMotivoSinFactura] = useState('');
  const [guardandoSinFactura, setGuardandoSinFactura] = useState(false);

  useEffect(() => {
    const t = qInput.trim();
    if (!t) { setQ(''); return; }
    const timer = setTimeout(() => setQ(qInput), 180);
    return () => clearTimeout(timer);
  }, [qInput]);
  const [verPagadas, setVerPagadas] = useState(false);

  useEffect(() => {
    setLimiteTarjetasCxp(PAGE_CARDS_CXP);
  }, [tipo, q, verPagadas, filtroEstadoCxp, modoFechaCxp, campoFechaCxp, fechaDesdeCxp, fechaHastaCxp, monedaFiltroCxp, filtroFactura, empresaSel]);

  // 📄 Reporte (28-oct-2026): cuentas MARCADAS por id. La marca sobrevive a
  // filtrar y buscar; el reporte puede salir de ellas o de toda la lista.
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  // 📲 02-nov-2026: mensaje / PDF de pago de una cuenta o de las marcadas.
  const [mensajeDe, setMensajeDe] = useState<CuentaCalc[] | null>(null);
  const [modoMensajeInicial, setModoMensajeInicial] = useState<ModoMensajeCuenta>('ficha');
  const abrirMensajeModal = (cuentas: CuentaCalc[], modo: ModoMensajeCuenta = 'ficha') => {
    setModoMensajeInicial(modo);
    setMensajeDe(cuentas);
  };
  // 📋 02-nov-2026: plan de pago (pagos mixtos: base en $, IVA en Bs, USDT…).
  const [planDe, setPlanDe] = useState<CuentaCalc | null>(null);
  const [reporteOpen, setReporteOpen] = useState(false);
  const alternarMarca = (id: string) => setMarcadas((prev) => {
    const n = new Set(prev);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  // ── Formulario (alta y edición comparten el mismo modal) ──────────────────
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Cuenta | null>(null);
  const [contraparteId, setContraparteId] = useState<string | null>(null);
  const [concepto, setConcepto] = useState('');
  const [documento, setDocumento] = useState('');
  const [monto, setMonto] = useState('');
  const [emision, setEmision] = useState(hoy);
  const [vence, setVence] = useState('');
  const [condicionesPago, setCondicionesPago] = useState('');
  const [draftPlanPago, setDraftPlanPago] = useState<PlanPago | null>(null);
  const [draftPlanModalOpen, setDraftPlanModalOpen] = useState(false);
  const [draftCotizacionesCxp, setDraftCotizacionesCxp] = useState<CotizacionAlternativa[]>([]);
  const [draftCotizacionesModalOpen, setDraftCotizacionesModalOpen] = useState(false);
  const [nota, setNota] = useState('');
  const [prioridad, setPrioridad] = useState<Prioridad | null>(null);   // grado de prioridad (opcional)
  const [orderId, setOrderId] = useState<string | null>(null);          // orden de compra atada (opcional)
  const [facturaUrl, setFacturaUrl] = useState<string | null>(null);    // archivo de la factura
  const [subiendoFactura, setSubiendoFactura] = useState(false);
  const [reciboPagoUrl, setReciboPagoUrl] = useState<string | null>(null); // soporte/recibo de pago
  const [subiendoReciboPago, setSubiendoReciboPago] = useState(false);
  // 📄 Presupuesto / Cotizaciones (uno o varios archivos, imagen o PDF)
  const [presupuestos, setPresupuestos] = useState<FormatoAdjunto[]>([]);
  const [subiendoPresupuesto, setSubiendoPresupuesto] = useState(false);
  // 💰 Alícuota y cálculo de IVA para cuentas directas
  const [alicuotaIvaForm, setAlicuotaIvaForm] = useState<string>('16');
  const [visorDoc, setVisorDoc] = useState<VisorDocumentoState | null>(null);
  const abrirVisor = (url: string, titulo?: string | null, tipo?: 'image' | 'pdf' | null) =>
    setVisorDoc({ url, titulo: titulo ?? null, tipo: tipo ?? null });
  const [islrForm, setIslrForm] = useState({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
  const [aplicaIvaForm, setAplicaIvaForm] = useState(true);
  const [montoBaseForm, setMontoBaseForm] = useState('');
  const [empresaFormId, setEmpresaFormId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 🔗 Cuenta que nace de un requerimiento (29-oct-2026): proveedor, empresa y
  // prioridad se sincronizan con él (y con su orden) desde la base; el monto sale de
  // sus renglones y, pagada, el proveedor queda como se pagó.
  const atadaReq = !!edit?.inventory_requirement_id;
  const reqAtado = atadaReq ? requirements.find((r) => r.id === edit?.inventory_requirement_id) ?? null : null;
  const proveedorBloqueado = atadaReq && edit?.estado === 'pagada';

  // Órdenes de compra ligables (con etiqueta legible). Solo las de esta contraparte
  // si se puede resolver; si no, todas. purchase_orders puede estar vacía.
  const ordenLabel = (o: PurchaseOrder) => {
    const quien = (o.supplier_id ? suppliers.find((s) => s.id === o.supplier_id)?.name : companies.find((c) => c.id === o.company_id)?.name) || '';
    return `${fmtFecha((o.created_at || '').slice(0, 10))}${quien ? ` · ${quien}` : ''} · ${usd(Number(o.total) || 0)}`;
  };

  // ── Abono (pago parcial) ──────────────────────────────────────────────────
  const [abonoDe, setAbonoDe] = useState<CuentaCalc | null>(null);
  const [devolverCxpTarget, setDevolverCxpTarget] = useState<{ req: InventoryRequirement; cuentaId: string } | null>(null);
  const [devolverCxpMotivo, setDevolverCxpMotivo] = useState('');
  const [devolverCxpDesmarcarCot, setDevolverCxpDesmarcarCot] = useState(true);
  const [devolverCxpLimpiarPrecios, setDevolverCxpLimpiarPrecios] = useState(false);
  const [devolverCxpBusy, setDevolverCxpBusy] = useState(false);
  const [abMonto, setAbMonto] = useState('');
  const [abFecha, setAbFecha] = useState(hoy);
  const [abMetodo, setAbMetodo] = useState('');
  const [abRef, setAbRef] = useState('');
  const [abComprobanteUrl, setAbComprobanteUrl] = useState<string | null>(null);
  /** 📋 02-nov-2026: a qué parte del plan de pago va el abono (null = sin parte). */
  const [abParteId, setAbParteId] = useState<string | null>(null);
  const [subiendoAbComprobante, setSubiendoAbComprobante] = useState(false);

  // ── Subir Factura(s) directo desde la tarjeta de Por Pagar (1 o más fotos/PDFs) ──
  const [facturaDe, setFacturaDe] = useState<CuentaCalc | null>(null);
  const [facArchivos, setFacArchivos] = useState<ArchivoSoporte[]>([]);
  const [facNumero, setFacNumero] = useState('');
  const [facEmpresa, setFacEmpresa] = useState('');
  const [facFecha, setFacFecha] = useState(hoy);
  const [facNota, setFacNota] = useState('');
  const [facProvQ, setFacProvQ] = useState('');
  const [facProvOpen, setFacProvOpen] = useState(false);
  const [subiendoFacDirecta, setSubiendoFacDirecta] = useState(false);
  const [guardandoFacDirecta, setGuardandoFacDirecta] = useState(false);

  const abrirSubirFactura = (c: CuentaCalc) => {
    setFacturaDe(c);
    const facCta = extraerFacturaCuenta(c);
    const reqVinc = c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) ?? null : null;
    const facReq = reqVinc ? extraerFactura(reqVinc) : null;
    const archivosIni = resolverArchivosFacturaCuenta(c);
    setFacArchivos(archivosIni);
    setFacNumero(facCta?.numero || facReq?.numero || c.documento || '');
    setFacEmpresa(facCta?.empresa || facReq?.empresa || c.contraparte || '');
    setFacFecha(facCta?.fecha || facReq?.fecha || c.fecha_emision || hoy);
    setFacNota(facCta?.nota || facReq?.nota || '');
    setFacProvQ('');
    setFacProvOpen(false);
    setFacMarcarContadoRevision(false);
  };

  const subirArchivoFacturaDirecta = async (origen: 'camara' | 'archivo') => {
    if (!facturaDe) return;
    setSubiendoFacDirecta(true);
    try {
      if (origen === 'camara') {
        const r = await takePhotoAndUpload(facturaDe.id, 'facturas');
        if (r.ok && r.url) {
          setFacArchivos((prev) => [
            ...prev,
            { url: r.url!, tipo: 'image', nombre: `Foto Factura #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto de factura agregada.');
        } else if (r.error) {
          toast.error(r.error);
        }
      } else {
        const r = await pickAndUploadDocFiles('facturas', facturaDe.id);
        if (r.ok && r.files && r.files.length > 0) {
          const nuevos: ArchivoSoporte[] = r.files.map((f, i) => ({
            url: f.url,
            tipo: f.kind === 'pdf' ? 'pdf' : 'image',
            nombre: f.name || `Factura #${i + 1}`,
          }));
          setFacArchivos((prev) => [...prev, ...nuevos]);
          toast.success(`${nuevos.length} archivo(s) de factura adjuntado(s).`);
        } else if (r.error) {
          toast.error(r.error);
        }
      }
    } finally {
      setSubiendoFacDirecta(false);
    }
  };

  const guardarFacturaDirecta = async () => {
    if (!facturaDe) return;
    if (facArchivos.length === 0 && !facNumero.trim() && !facNota.trim()) {
      return toast.error('Adjunta al menos una foto/PDF de la factura o escribe el N° de factura / nota.');
    }
    setGuardandoFacDirecta(true);
    try {
      const autor = miPerfil?.full_name || fullName || session?.user?.email || 'Tesorería';
      const primerArch = facArchivos[0] || null;
      const dataFac: FacturaData = {
        numero: facNumero.trim() || facturaDe.documento || (primerArch ? 'ADJ-FACT' : 'S/N'),
        empresa: facEmpresa.trim() || facturaDe.contraparte || 'Proveedor',
        fecha: facFecha || hoy,
        url: primerArch?.url || null,
        tipo: primerArch?.tipo || 'image',
        nombre: primerArch?.nombre || null,
        archivos: facArchivos,
        nota: facNota.trim() || null,
        subidaPor: autor,
        subidaAt: nowISO(),
      };
      const evFac = {
        tipo: 'factura_adjuntada' as const,
        fecha: nowISO(),
        usuarioNombre: autor,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `Factura ${dataFac.numero} adjuntada en Por Pagar`,
        detalle: `Proveedor: ${dataFac.empresa} · ${facArchivos.length || 1} archivo(s)${dataFac.nota ? ` · ${dataFac.nota}` : ''}`,
      };
      let notaActualizada = anexarEventoHistorial(inyectarFacturaEnCuentaNota(facturaDe.nota, dataFac), evFac);
      const patchFacturaCta: Record<string, any> = {
        documento: facNumero.trim() || facturaDe.documento || null,
        factura_url: primerArch?.url || null,
        updated_at: nowISO(),
      };
      if (tipo === 'por_pagar' && facMarcarContadoRevision && facturaDe.situacion !== 'pagada') {
        const yaAprobada = Boolean(puedeAprobarPagos || facturaDe.aprobacionInfo?.estado === 'aprobado');
        const condPrev = resolverCondicionesYNotaCuenta(facturaDe, { requirements, orders }).condicionesPago;
        if (!condPrev || !norm(condPrev).includes('contado')) {
          notaActualizada = inyectarCondicionesPagoEnNota(
            notaActualizada,
            condPrev ? `CONTADO · ${condPrev}` : 'CONTADO',
          ) || notaActualizada;
        }
        notaActualizada = inyectarRevisionContadoCxpEnNota(notaActualizada, {
          estado: yaAprobada ? 'revisado' : 'pendiente',
          revisadoPor: yaAprobada ? autor : null,
          revisadoPorId: yaAprobada ? uid : null,
          fecha: nowISO(),
          observacion: 'Compra de contado con factura subida',
        }) || notaActualizada;
        if (!yaAprobada && facturaDe.aprobacionInfo?.estado !== 'aprobado') {
          notaActualizada = inyectarAprobacionCxpEnNota(notaActualizada, {
            estado: 'pendiente',
            aprobadoPor: null,
            aprobadoPorId: null,
            fecha: nowISO(),
          }) || notaActualizada;
        } else if (yaAprobada && facturaDe.aprobacionInfo?.estado !== 'aprobado') {
          notaActualizada = inyectarAprobacionCxpEnNota(notaActualizada, {
            estado: 'aprobado',
            aprobadoPor: autor,
            aprobadoPorId: uid,
            fecha: nowISO(),
          }) || notaActualizada;
        }
        patchFacturaCta.estado = 'pagada';
        patchFacturaCta.settled_by = uid;
        patchFacturaCta.settled_at = nowISO();
      }
      patchFacturaCta.nota = notaActualizada;
      const { error } = await supabase
        .from('cuentas')
        .update(patchFacturaCta)
        .eq('id', facturaDe.id);
      if (error) throw error;

      // Sincronizar bidireccionalmente con el Requerimiento asociado si existe
      if (facturaDe.inventory_requirement_id) {
        try {
          const { data: reqRows } = await supabase
            .from('inventory_requirements')
            .select('id, observaciones, attachment_url')
            .eq('id', facturaDe.inventory_requirement_id)
            .limit(1);
          if (reqRows && reqRows[0]) {
            const obsFac = anexarEventoHistorial(inyectarFacturaEnObservaciones(reqRows[0].observaciones, dataFac), evFac);
            const patchReq: Record<string, any> = { observaciones: obsFac };
            await supabase
              .from('inventory_requirements')
              .update(patchReq)
              .eq('id', facturaDe.inventory_requirement_id);
            refetchRequirements();
          }
        } catch (eSync) {
          console.warn('Sync factura cxp a req error:', eSync);
        }
      }

      // Sincronizar bidireccionalmente con el Servicio asociado si existe
      const srvVinc = servicios.find(
        (s) => s.code !== 'AC-CATALOG-MASTER' && cuentaEsDeServicio(facturaDe, s),
      );
      if (srvVinc) {
        try {
          const nroSrv =
            facNumero.trim() && facNumero.trim().toUpperCase() !== String(srvVinc.code || '').toUpperCase()
              ? facNumero.trim().toUpperCase()
              : srvVinc.numero_factura || null;
          const esSrvAc = (srvVinc.items || []).some(
            (it: any) => Boolean(it?.ac_unit_id) || norm(it?.categoria || '').includes('AIRE ACONDICIONADO'),
          );
          let itemsSrv = srvVinc.items || [];
          let notaSrv = srvVinc.note || null;
          if (esSrvAc) {
            const formatosAc = facArchivos.map((a, idx) => ({
              id: `cxp-${facturaDe.id}-${idx}`,
              url: a.url,
              kind: a.tipo === 'pdf' ? ('pdf' as const) : ('image' as const),
              name: a.nombre || `Factura #${idx + 1}`,
            }));
            itemsSrv = (srvVinc.items || []).map((it: any, idx: number) =>
              idx === 0 ? { ...it, ac_presupuestos: formatosAc } : it,
            );
            const limpiaFmt = limpiarObservacionesFormatos(String(srvVinc.note ?? ''));
            notaSrv = empaquetarFormatosEnObservaciones(limpiaFmt, formatosAc) || null;
          }
          await supabase
            .from('servicios')
            .update({
              factura_url: primerArch?.url || null,
              factura_type: primerArch?.tipo || null,
              factura_name: primerArch?.nombre || null,
              numero_factura: nroSrv,
              items: itemsSrv,
              note: notaSrv,
              updated_at: nowISO(),
            })
            .eq('id', srvVinc.id)
            .select('id');
          refetchServicios();
        } catch (eSyncSrv) {
          console.warn('Sync factura cxp a servicios error:', eSyncSrv);
        }
      }

      setFacturaDe(null);
      refetch();
      toast.success(
        srvVinc
          ? `Factura(s) guardada(s) y sincronizada(s) con el Servicio ${srvVinc.code}.`
          : facturaDe.inventory_requirement_id
            ? 'Factura(s) guardada(s) y sincronizada(s) con el Requerimiento.'
            : 'Factura(s) guardada(s) en Por Pagar.',
      );
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo guardar la factura.');
    } finally {
      setGuardandoFacDirecta(false);
    }
  };

  // ── Subir Comprobante(s) de Pago directo desde la tarjeta (1 o más fotos/PDFs) ──
  const [comprobanteDe, setComprobanteDe] = useState<CuentaCalc | null>(null);
  const [compArchivos, setCompArchivos] = useState<ArchivoSoporte[]>([]);
  const [compRef, setCompRef] = useState('');
  const [compMetodo, setCompMetodo] = useState('');
  const [compFecha, setCompFecha] = useState(hoy);
  const [compNota, setCompNota] = useState('');
  const [compMarcarPagada, setCompMarcarPagada] = useState(true);
  const [subiendoComp, setSubiendoComp] = useState(false);
  const [guardandoComp, setGuardandoComp] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);

  const abrirSubirComprobante = (c: CuentaCalc) => {
    setCompError(null);
    setComprobanteDe(c);
    const rp = extraerReciboPagoCuenta(c);
    const reqVinc = c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) ?? null : null;
    const recReq = reqVinc ? extraerReciboPago(reqVinc) : null;
    const archivosIni: ArchivoSoporte[] =
      rp?.archivos && rp.archivos.length > 0
        ? rp.archivos
        : recReq?.archivos && recReq.archivos.length > 0
          ? recReq.archivos
          : rp?.url
            ? [{ url: rp.url, tipo: rp.tipo === 'pdf' ? 'pdf' : 'image', nombre: rp.nombre || 'Comprobante de pago' }]
            : recReq?.url
              ? [{ url: recReq.url, tipo: recReq.tipo === 'pdf' ? 'pdf' : 'image', nombre: recReq.nombre || 'Comprobante de pago' }]
              : [];
    setCompArchivos(archivosIni);
    setCompRef(rp?.referencia || recReq?.referencia || '');
    setCompMetodo(rp?.metodo || recReq?.metodo || '');
    setCompFecha(rp?.fecha || recReq?.fecha || hoy);
    setCompNota(rp?.nota || recReq?.nota || '');
    setCompMarcarPagada(c.estado !== 'pagada');
  };

  const subirArchivoComprobanteDirecto = async (origen: 'camara' | 'archivo') => {
    if (!comprobanteDe) return;
    setSubiendoComp(true);
    try {
      if (origen === 'camara') {
        const r = await takePhotoAndUpload(comprobanteDe.id, 'recibos_pago');
        if (r.ok && r.url) {
          setCompArchivos((prev) => [
            ...prev,
            { url: r.url!, tipo: 'image', nombre: `Foto Comprobante #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto del comprobante cargada.');
        } else if (r.error) {
          toast.error(r.error);
        }
      } else {
        const r = await pickAndUploadDocFiles('recibos_pago', comprobanteDe.id);
        if (r.ok && r.files && r.files.length > 0) {
          const nuevos: ArchivoSoporte[] = r.files.map((f, i) => ({
            url: f.url,
            tipo: f.kind === 'pdf' ? 'pdf' : 'image',
            nombre: f.name || `Comprobante #${i + 1}`,
          }));
          setCompArchivos((prev) => [...prev, ...nuevos]);
          toast.success(`${nuevos.length} archivo(s) de comprobante adjuntado(s).`);
        } else if (r.error) {
          toast.error(r.error);
        }
      }
    } finally {
      setSubiendoComp(false);
    }
  };

  const guardarComprobanteDirecto = async () => {
    if (!comprobanteDe) return;
    setCompError(null);
    if (compArchivos.length === 0 && !compRef.trim() && !compNota.trim()) {
      const msg = 'Adjunta al menos una foto/PDF del comprobante o escribe el número de referencia.';
      setCompError(msg);
      return toast.error(msg);
    }
    const trazaComp = resolverTrazabilidadComprobanteCxp({
      tipoCuenta: tipo,
      aprobacionEstado: (comprobanteDe as any).aprobacionEstado || '',
      requiereAprobacionPendiente: (comprobanteDe as any).requiereAprobacionPendiente,
      marcarPagada: compMarcarPagada,
      autor: miPerfil?.full_name || fullName || session?.user?.email || 'Tesorería',
      referencia: compRef,
      metodo: compMetodo,
      montoTexto: usd(Number(comprobanteDe.monto) || 0),
      nota: compNota,
    });
    setGuardandoComp(true);
    try {
      const autor = miPerfil?.full_name || fullName || session?.user?.email || 'Tesorería';
      const primerArch = compArchivos[0] || null;
      const ahoraComp = nowISO();
      const evComp = {
        id: `ev-comp-${Date.now()}`,
        tipo: compMarcarPagada ? ('pagado_completo' as const) : ('pago_registrado' as const),
        fecha: ahoraComp,
        usuarioNombre: autor,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: trazaComp.tituloEvento,
        detalle: trazaComp.detalleEvento,
      };
      const notaActualizada = anexarEventoHistorial(
        inyectarReciboPagoEnNota(comprobanteDe.nota, {
          url: primerArch?.url || null,
          tipo: primerArch?.tipo || 'image',
          nombre: primerArch?.nombre || 'Comprobante de pago',
          archivos: compArchivos,
          referencia: compRef.trim() || null,
          metodo: compMetodo.trim() || null,
          nota: compNota.trim() || null,
          subidoPor: autor,
          subidoAt: ahoraComp,
          fecha: compFecha || hoy,
        }),
        evComp
      );
      const patchCuenta: Record<string, any> = {
        nota: notaActualizada,
        updated_at: nowISO(),
      };
      if (compMarcarPagada && comprobanteDe.estado !== 'pagada') {
        patchCuenta.estado = 'pagada';
        patchCuenta.settled_by = session?.user?.id ?? null;
        patchCuenta.settled_at = nowISO();
      }
      const reqIdComp = resolverReqIdDeCuenta(comprobanteDe);
      if (reqIdComp && !comprobanteDe.inventory_requirement_id && puedeEnlazarReqIdACuenta(comprobanteDe.id, reqIdComp, todas)) {
        patchCuenta.inventory_requirement_id = reqIdComp;
      }
      const { error } = await actualizarCuentaSegura(comprobanteDe.id, patchCuenta);
      if (error) throw error;

      // Sincronizar también con el Requerimiento asociado si existe (solo inyecta recibo de pago
      // cuando la cuenta efectivamente queda pagada, para no marcar Pagado un pendiente en Requerimientos).
      const quedaPagadaComp = Boolean(compMarcarPagada || comprobanteDe.estado === 'pagada');
      if (reqIdComp) {
        try {
          const { data: reqRows } = await supabase
            .from('inventory_requirements')
            .select('id, status, observaciones')
            .eq('id', reqIdComp)
            .limit(1);
          if (reqRows && reqRows[0]) {
            const baseObsComp = quedaPagadaComp
              ? inyectarReciboPagoEnObservaciones(reqRows[0].observaciones, {
                  url: primerArch?.url || '',
                  tipo: primerArch?.tipo || 'image',
                  nombre: primerArch?.nombre || 'Comprobante de Pago Cuentas por Pagar',
                  archivos: compArchivos,
                  fecha: compFecha || hoy,
                  referencia: compRef.trim() || comprobanteDe.documento || 'CXP-PAGADA',
                  monto: Number(comprobanteDe.monto) || null,
                  metodo: compMetodo.trim() || 'Cuentas por Pagar',
                  nota: compNota.trim() || null,
                  subidoPor: autor,
                  subidoAt: nowISO(),
                })
              : reqRows[0].observaciones;
            const notaRecibo = anexarEventoHistorial(baseObsComp, evComp);
            await supabase
              .from('inventory_requirements')
              .update({ observaciones: notaRecibo })
              .eq('id', reqIdComp);
          }
        } catch (eSync) {
          console.warn('Sync comprobante cxp a req error:', eSync);
        }
      }

      invalidarCachesSyncCompras();
      refetchRequirements();
      setComprobanteDe(null);
      refetch();
      toast.success(trazaComp.mensajeExito);
    } catch (e: any) {
      const msg = e?.message || 'No se pudo guardar el comprobante de pago.';
      setCompError(msg);
      toast.error(msg);
    } finally {
      setGuardandoComp(false);
    }
  };

  // ── Autorización Gerencial de Pago directamente en Por Pagar ───────────────
  const autorizarPagoCuenta = async (c: CuentaCalc) => {
    if (!puedeAprobarPagos) {
      return toast.error(`Solo ${aprobadoresLabel} está autorizado para aprobar pagos.`);
    }
    const aprobadorNombre = miPerfil?.full_name || fullName || session?.user?.email || 'Gerente General';
    const infoAp: AprobacionCxpInfo = {
      estado: 'aprobado',
      aprobadoPor: aprobadorNombre,
      aprobadoPorId: uid,
      fecha: nowISO(),
    };
    const evAp = {
      tipo: 'aprobacion_gerencial' as const,
      fecha: nowISO(),
      usuarioNombre: aprobadorNombre,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `Pago autorizado por ${aprobadorNombre}`,
      detalle: `Monto: ${usd(Number(c.monto) || 0)} · Proveedor: ${c.contraparte}`,
    };
    let baseNotaAp = inyectarAprobacionCxpEnNota(c.nota, infoAp);
    if (c.situacion === 'pagada') {
      baseNotaAp = inyectarRevisionContadoCxpEnNota(baseNotaAp, {
        estado: 'revisado',
        revisadoPor: aprobadorNombre,
        revisadoPorId: uid,
        fecha: infoAp.fecha,
        observacion: 'Revisada post-pago por Gerencia General',
      });
    }
    const nuevaNota = anexarEventoHistorial(baseNotaAp, evAp);
    const reqIdAp = resolverReqIdDeCuenta(c);
    const { error } = await actualizarCuentaSegura(c.id, {
      nota: nuevaNota,
      ...(reqIdAp && !c.inventory_requirement_id && puedeEnlazarReqIdACuenta(c.id, reqIdAp, todas) ? { inventory_requirement_id: reqIdAp } : {}),
      updated_at: nowISO(),
    });
    if (error) return toast.error(error.message);

    if (reqIdAp) {
      try {
        const { data: reqRows } = await supabase
          .from('inventory_requirements')
          .select('id, observaciones')
          .eq('id', reqIdAp)
          .limit(1);
        if (reqRows && reqRows[0]) {
          const obsAp = anexarEventoHistorial(inyectarAprobacionCxpEnNota(reqRows[0].observaciones, infoAp), evAp);
          await supabase
            .from('inventory_requirements')
            .update({ observaciones: obsAp })
            .eq('id', reqIdAp);
        }
      } catch { }
    }

    invalidarCachesSyncCompras();
    refetchRequirements();
    refetch();
    toast.success(
      c.situacion === 'pagada'
        ? `✅ Aprobación regularizada por ${aprobadorNombre}.`
        : `✅ Pago autorizado por ${aprobadorNombre}. Cuenta ahora en ⏳ Esperando Pago.`
    );
  };

  // ── ⚖️ Comparativa de Cotizaciones en Por Pagar (sincronizada con Requerimiento) ──
  const [cotizacionesCuentaCxp, setCotizacionesCuentaCxp] = useState<CuentaCalc | null>(null);

  const asegurarSupplierIdPorNombre = async (
    nombreRaw: string | null | undefined,
    idExistente?: string | null
  ): Promise<string | null> => {
    if (idExistente && suppliers.some((s) => s.id === idExistente)) return idExistente;
    const limpio = String(nombreRaw ?? '').trim();
    if (!limpio) return idExistente || null;
    const matchLocal = suppliers.find((s) => norm(s.name) === norm(limpio));
    if (matchLocal) return matchLocal.id;
    try {
      const { data: nuevoSup, error: errSup } = await supabase
        .from('suppliers')
        .insert({ name: limpio.toUpperCase() })
        .select('id')
        .maybeSingle();
      if (!errSup && nuevoSup?.id) {
        invalidateTableCache('suppliers');
        refetchSuppliers();
        return String(nuevoSup.id);
      }
      const { data: buscado } = await supabase
        .from('suppliers')
        .select('id, name')
        .ilike('name', limpio)
        .limit(1);
      if (buscado && buscado[0]?.id) {
        invalidateTableCache('suppliers');
        refetchSuppliers();
        return String(buscado[0].id);
      }
    } catch {
      // Silencioso si no tiene permiso de alta en catálogo de proveedores
    }
    return idExistente || null;
  };

  const codigosServicioSet = useMemo(() => {
    const s = new Set<string>();
    for (const srv of servicios || []) {
      const code = String(srv.code ?? '').trim().toUpperCase();
      if (code && code !== 'SRV' && code !== 'AC-CATALOG-MASTER') s.add(code);
    }
    return s;
  }, [servicios]);

  const esCuentaOrigenServicio = (c: CuentaCalc): boolean => {
    if (c.servicio_id) return true;
    const doc = String(c.documento ?? '').trim().toUpperCase();
    if (doc && (codigosServicioSet.has(doc) || /^SRV-\d+$/i.test(doc))) return true;
    const matches = `${doc} ${String(c.concepto ?? '')}`.match(/\bSRV-0*\d+\b/gi);
    if (matches && matches.some((tok) => codigosServicioSet.has(tok.toUpperCase()) || /^SRV-\d+$/i.test(tok))) {
      return true;
    }
    return false;
  };

  const aplicaComparativaCotizacionesCxp = (c: CuentaCalc): boolean => {
    if (tipo !== 'por_pagar') return false;
    // Decisión de negocio: aplica solo a Requerimiento y Por Pagar
    // (quedan fuera Servicios y Mano de Obra y Compras de Contado / Urgentes).
    if (esCuentaOrigenServicio(c)) return false;
    if (c.revisionContadoInfo || extraerContadoMeta(c.nota)) return false;
    const obsReq = c.traza?.reqVinculado?.observaciones || '';
    if (String(obsReq).includes('[CONVERTIDO_A_CONTADO_ID:')) return false;
    return true;
  };

  const puedeGestionarCotizacionesCuentaCxp = (c: CuentaCalc): boolean => {
    if (!aplicaComparativaCotizacionesCxp(c)) return false;
    if (!puedeAprobarPagos && !puedeOperarCxp) return false;
    if (c.situacion === 'pagada' || c.situacion === 'anulada') return false;
    return true;
  };

  const obtenerCotizacionesCuentaCxp = (c: CuentaCalc): CotizacionAlternativa[] => {
    const reqVinc =
      c.traza?.reqVinculado ||
      (c.inventory_requirement_id ? requirements.find((r) => r.id === c.inventory_requirement_id) ?? null : null);
    const alic =
      c.desgloseIva?.alicuota ??
      (reqVinc?.iva_alicuota != null
        ? Number(reqVinc.iva_alicuota)
        : c.alicuota_iva != null
        ? Number(c.alicuota_iva)
        : resolverAlicuotaIvaRequerimiento(reqVinc, c.nota));
    const montoBruto = Number(c.monto) || 0;
    const montoBaseSinIva =
      alic > 0 && montoBruto > 0
        ? Math.round((montoBruto / (1 + alic / 100)) * 100) / 100
        : montoBruto;
    return resolverCotizacionesCompra({
      req: reqVinc,
      cuentaNota: c.nota,
      cuentaMontoUsd: montoBaseSinIva,
      cuentaSupplierId: c.supplier_id,
      cuentaContraparte: c.contraparte,
      suppliers,
      rateBcv: tasaBcv || 0,
    });
  };

  const guardarCotizacionesEnCuentaCxp = async (
    ctaObj: CuentaCalc,
    nuevas: CotizacionAlternativa[],
    ganadora?: CotizacionAlternativa | null
  ) => {
    const limpias: CotizacionAlternativa[] = (nuevas || []).map((x) => {
      const { es_base_actual: _b, ...rest } = x;
      return rest;
    });

    const reqId = resolverReqIdDeCuenta(ctaObj) || ctaObj.traza?.reqVinculado?.id || null;
    const autorCot = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
    const ahoraCot = nowISO();

    let cotizacionesFinales = limpias;
    let supplierIdGanador: string | null = null;
    let supplierNameGanador: string | null = null;
    let totalConIvaGanador = 0;

    if (reqId) {
      let reqFresco: InventoryRequirement | null =
        ctaObj.traza?.reqVinculado ||
        requirements.find((r) => r.id === reqId) ||
        null;
      try {
        const { data: rRow } = await supabase
          .from('inventory_requirements')
          .select('*')
          .eq('id', reqId)
          .maybeSingle();
        if (rRow) reqFresco = rRow as InventoryRequirement;
      } catch {
        // Respaldo a memoria
      }

      const alic =
        reqFresco?.iva_alicuota != null
          ? Number(reqFresco.iva_alicuota)
          : ctaObj.desgloseIva?.alicuota ??
            (ctaObj.alicuota_iva != null
              ? Number(ctaObj.alicuota_iva)
              : resolverAlicuotaIvaRequerimiento(reqFresco, ctaObj.nota));

      let itemsActualizados: RequirementLine[] | null = null;
      if (ganadora) {
        const resGan = aplicarCotizacionGanadoraARequerimiento({
          itemsActuales: reqFresco?.items || ctaObj.traza?.items || [],
          ivaAlicuota: alic,
          ganadora,
          todasLasCotizaciones: limpias,
          suppliers,
          rateBcv: tasaBcv || 0,
        });
        cotizacionesFinales = resGan.cotizacionesActualizadas;
        itemsActualizados = resGan.itemsActualizados;
        supplierIdGanador = resGan.supplierId;
        supplierNameGanador = resGan.supplierName;
        totalConIvaGanador = resGan.totalConIvaUsd;
      }

      const usdGan = ganadora ? Number(ganadora.price_usd_equiv || ganadora.price) || 0 : 0;
      const evCotReq = {
        id: `ev-cot-cxp-${Date.now()}`,
        tipo: 'cotizacion_registrada' as const,
        fecha: ahoraCot,
        usuarioNombre: autorCot,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: ganadora
          ? `Cotización elegida en Por Pagar: ${ganadora.supplier_name}`
          : `Comparativa actualizada en Por Pagar (${cotizacionesFinales.length} cotización${cotizacionesFinales.length === 1 ? '' : 'es'})`,
        detalle: ganadora
          ? `${autorCot} seleccionó la cotización de ${ganadora.supplier_name} por ${formatearMoneda(ganadora.price, ganadora.currency)} (≈ $${usdGan.toFixed(2)} USD) entre ${cotizacionesFinales.length} oferta(s) evaluada(s).`
          : `${autorCot} actualizó las cotizaciones comparativas en Por Pagar (${cotizacionesFinales.length} oferta(s)).`,
        ...(totalConIvaGanador > 0 ? { montoDespues: totalConIvaGanador } : {}),
      };

      if (reqFresco) {
        let obsReq = anexarEventoHistorial(reqFresco.observaciones, evCotReq);
        obsReq = empaquetarCotizacionesEnTexto(obsReq, cotizacionesFinales);
        const patchReq: Record<string, any> = {
          cotizaciones: cotizacionesFinales,
          observaciones: obsReq,
        };
        if (ganadora) {
          if (supplierIdGanador) patchReq.supplier_id = supplierIdGanador;
          if (itemsActualizados && itemsActualizados.length > 0) patchReq.items = itemsActualizados;
        }
        const { error: errReq } = await supabase
          .from('inventory_requirements')
          .update(patchReq)
          .eq('id', reqId);
        if (errReq) {
          await supabase
            .from('inventory_requirements')
            .update({
              observaciones: obsReq,
              ...(patchReq.supplier_id ? { supplier_id: patchReq.supplier_id } : {}),
              ...(patchReq.items ? { items: patchReq.items } : {}),
            })
            .eq('id', reqId);
        }

        if (ganadora && itemsActualizados && itemsActualizados.length > 0) {
          try {
            await supabase
              .from('purchase_orders')
              .update({
                items: itemsActualizados.map((it) => ({
                  description: it.name,
                  qty: it.qty,
                  unit: it.unit,
                  price: Number(it.price_usd ?? it.est_price) || 0,
                  item_id: it.product_id,
                  exento: Boolean(it.exento),
                  image_url: it.image_url || null,
                })),
                ...(totalConIvaGanador > 0 ? { total: totalConIvaGanador } : {}),
                ...(supplierIdGanador ? { supplier_id: supplierIdGanador } : {}),
              })
              .eq('inventory_requirement_id', reqId);
          } catch { }
        }
      }

      let notaCta = anexarEventoHistorial(ctaObj.nota, evCotReq);
      notaCta = empaquetarCotizacionesEnTexto(notaCta, cotizacionesFinales);
      const patchCtaBase: Record<string, any> = {
        nota: notaCta,
        ...(!ctaObj.inventory_requirement_id ? { inventory_requirement_id: reqId } : {}),
        updated_at: ahoraCot,
      };
      const patchCtaFull: Record<string, any> =
        ganadora && ctaObj.situacion !== 'pagada'
          ? {
              ...patchCtaBase,
              ...(totalConIvaGanador > 0 ? { monto: totalConIvaGanador } : {}),
              ...(supplierIdGanador
                ? { supplier_id: supplierIdGanador, contraparte: null }
                : supplierNameGanador
                ? { contraparte: supplierNameGanador }
                : {}),
            }
          : patchCtaBase;
      const { error: errCta } = await supabase.from('cuentas').update(patchCtaFull).eq('id', ctaObj.id);
      if (errCta) {
        const { error: errCta2 } = await supabase.from('cuentas').update(patchCtaBase).eq('id', ctaObj.id);
        if (errCta2) throw errCta2;
      }
    } else {
      // Cuenta directa en Por Pagar sin requerimiento vinculado
      const alic =
        ctaObj.desgloseIva?.alicuota ??
        (ctaObj.alicuota_iva != null ? Number(ctaObj.alicuota_iva) : extraerIvaCuenta(ctaObj.nota) ?? 0);
      if (ganadora) {
        cotizacionesFinales = limpias.map((x) => ({
          ...x,
          is_selected: x.id === ganadora.id,
        }));
        supplierNameGanador = String(ganadora.supplier_name || '').trim() || ctaObj.contraparte;
        supplierIdGanador = await asegurarSupplierIdPorNombre(supplierNameGanador, ganadora.supplier_id);
        const usdBase =
          ganadora.currency && ganadora.currency !== 'USD'
            ? calcularEquivalenteUsd(ganadora.price, ganadora.currency, tasaBcv || 0, ganadora.exchange_rate)
            : Number(ganadora.price_usd_equiv || ganadora.price) || 0;
        totalConIvaGanador =
          alic > 0
            ? Math.round(usdBase * (1 + alic / 100) * 100) / 100
            : Math.round(usdBase * 100) / 100;
      }
      const usdGan = ganadora ? Number(ganadora.price_usd_equiv || ganadora.price) || 0 : 0;
      const evCotCta = {
        id: `ev-cot-cxp-${Date.now()}`,
        tipo: 'cotizacion_registrada' as const,
        fecha: ahoraCot,
        usuarioNombre: autorCot,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: ganadora
          ? `Cotización elegida en Por Pagar: ${ganadora.supplier_name}`
          : `Comparativa actualizada en Por Pagar (${cotizacionesFinales.length} cotización${cotizacionesFinales.length === 1 ? '' : 'es'})`,
        detalle: ganadora
          ? `${autorCot} seleccionó la cotización de ${ganadora.supplier_name} por ${formatearMoneda(ganadora.price, ganadora.currency)} (≈ $${usdGan.toFixed(2)} USD) entre ${cotizacionesFinales.length} oferta(s).`
          : `${autorCot} actualizó las cotizaciones comparativas en Por Pagar (${cotizacionesFinales.length} oferta(s)).`,
        ...(totalConIvaGanador > 0 ? { montoDespues: totalConIvaGanador } : {}),
      };
      let notaCta = anexarEventoHistorial(ctaObj.nota, evCotCta);
      notaCta = empaquetarCotizacionesEnTexto(notaCta, cotizacionesFinales);
      const patchCta: Record<string, any> = {
        nota: notaCta,
        updated_at: ahoraCot,
      };
      if (ganadora && ctaObj.situacion !== 'pagada') {
        if (totalConIvaGanador > 0) patchCta.monto = totalConIvaGanador;
        // En por_pagar la BD exige supplier_id IS NOT NULL (cuentas_contraparte_segun_tipo)
        if (supplierIdGanador) {
          patchCta.supplier_id = supplierIdGanador;
          patchCta.contraparte = null;
        }
      }
      const { error: errCta } = await supabase.from('cuentas').update(patchCta).eq('id', ctaObj.id);
      if (errCta) throw errCta;
    }

    invalidarCachesSyncCompras();
    refetchRequirements();
    refetch();
  };

  const autorizarPagoLote = async (cuentasParaAprobar: CuentaCalc[]) => {
    if (!puedeAprobarPagos) {
      return toast.error(`Solo ${aprobadoresLabel} está autorizado para aprobar pagos en lote.`);
    }
    if (cuentasParaAprobar.length === 0) return;
    const todasPagadasRev = cuentasParaAprobar.every((c) => c.situacion === 'pagada');
    const ok = await confirm({
      title: todasPagadasRev ? 'Revisar compras de contado en lote' : 'Autorizar pagos en lote',
      message: todasPagadasRev
        ? `¿Marcar ${cuentasParaAprobar.length} compra(s) de contado pagada(s) como REVISADAS por ${aprobadoresLabel}?`
        : `¿Autorizar ${cuentasParaAprobar.length} cuenta(s) marcada(s) para que pasen a ⏳ Esperando Pago (o queden revisadas)?`,
      confirmText: todasPagadasRev ? `Marcar revisadas (${cuentasParaAprobar.length})` : `Autorizar (${cuentasParaAprobar.length})`,
    });
    if (!ok) return;
    const aprobadorNombre = miPerfil?.full_name || fullName || session?.user?.email || 'Gerente General';
    const infoAp: AprobacionCxpInfo = {
      estado: 'aprobado',
      aprobadoPor: aprobadorNombre,
      aprobadoPorId: uid,
      fecha: nowISO(),
    };
    let aprobadasOk = 0;
    let primerError: string | null = null;
    for (const c of cuentasParaAprobar) {
      const evAp = {
        tipo: 'aprobacion_gerencial' as const,
        fecha: nowISO(),
        usuarioNombre: aprobadorNombre,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `Pago autorizado en lote por ${aprobadorNombre}`,
        detalle: `Monto: ${usd(Number(c.monto) || 0)} · Proveedor: ${c.contraparte}`,
      };
      let baseNotaLote = inyectarAprobacionCxpEnNota(c.nota, infoAp);
      if (c.situacion === 'pagada') {
        baseNotaLote = inyectarRevisionContadoCxpEnNota(baseNotaLote, {
          estado: 'revisado',
          revisadoPor: aprobadorNombre,
          revisadoPorId: uid,
          fecha: infoAp.fecha,
          observacion: 'Revisada en lote por Gerencia General',
        });
      }
      const nuevaNota = anexarEventoHistorial(baseNotaLote, evAp);
      const reqIdLote = resolverReqIdDeCuenta(c);
      const { data: upData, error: upErr } = await supabase
        .from('cuentas')
        .update({
          nota: nuevaNota,
          ...(reqIdLote && !c.inventory_requirement_id ? { inventory_requirement_id: reqIdLote } : {}),
          updated_at: nowISO(),
        })
        .eq('id', c.id)
        .select('id');
      if (upErr || !upData || upData.length === 0) {
        if (!primerError) primerError = upErr?.message || 'Sin permiso para autorizar alguna cuenta (0 filas).';
        continue;
      }
      aprobadasOk += 1;
      if (reqIdLote) {
        try {
          const { data: reqRows } = await supabase
            .from('inventory_requirements')
            .select('id, observaciones')
            .eq('id', reqIdLote)
            .limit(1);
          if (reqRows && reqRows[0]) {
            const obsAp = anexarEventoHistorial(inyectarAprobacionCxpEnNota(reqRows[0].observaciones, infoAp), evAp);
            await supabase
              .from('inventory_requirements')
              .update({ observaciones: obsAp })
              .eq('id', reqIdLote);
          }
        } catch { }
      }
    }
    if (aprobadasOk > 0) {
      setMarcadas(new Set());
      invalidarCachesSyncCompras();
      refetchRequirements();
      refetchOrders();
      refetch();
      toast.success(`✅ ${aprobadasOk} cuenta(s) autorizada(s) por ${aprobadorNombre}.`);
    }
    if (primerError) {
      toast.error(`No se pudieron autorizar algunas cuentas: ${primerError}`);
    }
  };

  const abrirMarcarSinFactura = (cuentas: CuentaCalc[]) => {
    setSinFacturaTarget(cuentas);
    setMotivoSinFactura('');
  };

  const confirmarMarcarSinFactura = async () => {
    if (!sinFacturaTarget?.length) return;
    const errMotivo = validarMotivoSinFactura(motivoSinFactura);
    if (errMotivo) { toast.error(errMotivo); return; }
    const motivoLimpio = motivoSinFactura.replace(/\s+/g, ' ').trim();
    const autorNombre = (fullName || session?.user?.email || 'Usuario').trim();
    setGuardandoSinFactura(true);
    let okCount = 0;
    let primerErr: string | null = null;
    try {
      for (const c of sinFacturaTarget) {
        const notaConMarca = aplicarSinFacturaJustificadaEnNota(c.nota, {
          motivo: motivoLimpio,
          autor: autorNombre,
          fecha: hoy,
        });
        const nuevaNota = anexarEventoHistorial(notaConMarca, {
          tipo: 'factura_registrada',
          fecha: nowISO(),
          usuarioId: session?.user?.id || null,
          usuarioNombre: autorNombre,
          origen: 'por_pagar',
          titulo: 'Marcada sin factura (justificada)',
          detalle: motivoLimpio,
        });
        const { data: upData, error: upErr } = await supabase
          .from('cuentas')
          .update({ nota: nuevaNota, updated_at: nowISO() })
          .eq('id', c.id)
          .select('id');
        if (upErr || !upData?.length) {
          if (!primerErr) primerErr = upErr?.message || 'Sin permiso para actualizar la cuenta.';
          continue;
        }
        okCount += 1;
      }
      if (okCount > 0) {
        setSinFacturaTarget(null);
        setMotivoSinFactura('');
        setMarcadas(new Set());
        await refetch();
        toast.success(`🚫 ${okCount} cuenta(s) marcada(s) como «Sin factura (justificada)».`);
      }
      if (primerErr) toast.error(primerErr);
    } finally {
      setGuardandoSinFactura(false);
    }
  };

  const quitarMarcaSinFactura = async (c: CuentaCalc) => {
    const autorNombre = (fullName || session?.user?.email || 'Usuario').trim();
    const notaSin = quitarSinFacturaJustificadaEnNota(c.nota);
    const nuevaNota = anexarEventoHistorial(notaSin, {
      tipo: 'factura_registrada',
      fecha: nowISO(),
      usuarioId: session?.user?.id || null,
      usuarioNombre: autorNombre,
      origen: 'por_pagar',
      titulo: 'Quitada marca de sin factura',
      detalle: 'Vuelve a pendiente de factura',
    });
    const { data: upData, error: upErr } = await supabase
      .from('cuentas')
      .update({ nota: nuevaNota, updated_at: nowISO() })
      .eq('id', c.id)
      .select('id');
    if (upErr || !upData?.length) {
      toast.error(upErr?.message || 'No se pudo quitar la marca.');
      return;
    }
    await refetch();
    toast.success('↩️ Cuenta devuelta a pendiente de factura.');
  };

  const abrirNueva = () => {
    setEdit(null); setContraparteId(null); setConcepto(''); setDocumento('');
    setMonto(''); setEmision(hoy); setVence(''); setCondicionesPago(''); setNota('');
    setPrioridad(null); setOrderId(null); setFacturaUrl(null); setReciboPagoUrl(null);
    setPresupuestos([]);
    setDesgloseEqForm([]);
    setPickEqIdx(null);
    setBusqEqForm('');
    setAlicuotaIvaForm('16');
    setAplicaIvaForm(true);
    setIslrForm({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
    setMontoBaseForm('');
    setEmpresaFormId(null);
    setContraparteTipoCxc('empresa');
    setContraparteLibreCxc('');
    setAliadoBusqForm('');
    setFormDescActivo(false);
    setFormDescTipo('usd');
    setFormDescValor('');
    setFormDescMotivo('');
    setFormMontoBruto('');
    setDraftPlanPago(null);
    setDraftPlanModalOpen(false);
    setDraftCotizacionesCxp([]);
    setDraftCotizacionesModalOpen(false);
    setFormContadoYaPagada(false);
    setOpen(true);
  };
  const abrirEdicion = (c: Cuenta) => {
    setEdit(c);
    setContraparteId((c.tipo === 'por_pagar' ? c.supplier_id : c.company_id) ?? null);
    setConcepto(c.concepto);
    setDocumento(c.documento ?? '');
    setMonto(String(Number(c.monto) || 0));
    setEmision(c.fecha_emision);
    setVence(c.fecha_vencimiento ?? '');
    const { condicionesPago: condIni, notaLimpia } = resolverCondicionesYNotaCuenta(c, { requirements, orders });
    setCondicionesPago(condIni);
    setNota(limpiarTagIslrDeNota(notaLimpia));
    const islrIni = leerIslrDeNota(c.nota);
    setIslrForm(
      islrIni
        ? { activo: true, codigo: islrIni.codigo, pct: String(islrIni.pct) }
        : { activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) },
    );
    setPrioridad((c.prioridad as Prioridad) ?? null);
    setOrderId(c.order_id ?? null);
    setFacturaUrl(c.factura_url ?? null);
    const rp = extraerReciboPagoCuenta(c);
    setReciboPagoUrl(rp?.url ?? null);
    // Presupuestos existentes de la cuenta
    setPresupuestos(extraerFormatosAdjuntos(c));
    if (c.tipo === 'por_pagar') {
      const reqVincC = resolverRequerimientoVinculadoACuenta(c, requirements, orders);
      const preEq = resolverDesgloseMaquinasDeCuenta(c, {
        servicios,
        machinery,
        vehicles,
        reqMachineryId: reqVincC?.machinery_id,
        reqVehicleId: reqVincC?.vehicle_id,
      });
      setDesgloseEqForm(preEq.map((d) => ({ ...d })));
    } else {
      setDesgloseEqForm([]);
    }
    setPickEqIdx(null);
    setBusqEqForm('');
    const ivaTagEdit = extraerIvaCuenta(c.nota);
    const esVinculadaCompraOSrv = Boolean(c.servicio_id || /\[COMPRA_DIRECTA_ID:[^\]]+\]/i.test(String(c.nota || '')));
    const alicIni = c.alicuota_iva != null
      ? Number(c.alicuota_iva)
      : ivaTagEdit != null
        ? ivaTagEdit
        : esVinculadaCompraOSrv
          ? 0
          : 16;
    setAlicuotaIvaForm(String(alicIni));
    setAplicaIvaForm(alicIni > 0);
    const mNum = Number(c.monto) || 0;
    if (alicIni > 0 && mNum > 0) {
      const baseCalc = Math.round((mNum / (1 + (alicIni / 100))) * 100) / 100;
      setMontoBaseForm(String(baseCalc));
    } else {
      setMontoBaseForm(String(mNum));
    }
    const empExtraida = (c as any).empresaId || extraerEmpresaDeNota(c.nota)?.id || c.company_id;
    setEmpresaFormId(empExtraida && empExtraida !== ID_SIN_EMPRESA ? empExtraida : null);
    const libreNom = (c.contraparte ?? '').trim();
    if (c.tipo === 'por_cobrar' && !c.company_id && libreNom) {
      const esAliado = aliadosCxc.some((a) => norm(libreNom).includes(norm(a.nombre)));
      setContraparteTipoCxc(esAliado ? 'aliado' : 'persona');
      setContraparteLibreCxc(libreNom);
    } else {
      setContraparteTipoCxc('empresa');
      setContraparteLibreCxc('');
    }
    setAliadoBusqForm('');
    const descPrev = extraerDescuentoDeNota(c.nota);
    if (descPrev) {
      setFormDescActivo(true);
      setFormDescTipo(descPrev.tipo);
      setFormDescValor(String(descPrev.valor));
      setFormDescMotivo(descPrev.motivo ?? '');
      setFormMontoBruto(String(descPrev.bruto > 0 ? descPrev.bruto : mNum));
    } else {
      setFormDescActivo(false);
      setFormDescTipo('usd');
      setFormDescValor('');
      setFormDescMotivo('');
      setFormMontoBruto(String(mNum));
    }
    setDraftPlanPago(normalizarPlan((c as any).plan_pago ?? null));
    setDraftPlanModalOpen(false);
    if (c.tipo === 'por_pagar') {
      const reqVincCot = resolverRequerimientoVinculadoACuenta(c, requirements, orders);
      const deNota = extraerCotizacionesDeTexto(c.nota);
      const deReq =
        reqVincCot && Array.isArray(reqVincCot.cotizaciones) && reqVincCot.cotizaciones.length > 0
          ? reqVincCot.cotizaciones
          : extraerCotizacionesDeTexto(reqVincCot?.observaciones);
      setDraftCotizacionesCxp(deNota.length >= deReq.length && deNota.length > 0 ? deNota : deReq);
    } else {
      setDraftCotizacionesCxp([]);
    }
    setDraftCotizacionesModalOpen(false);
    setFormContadoYaPagada(false);
    setOpen(true);
  };

  const cotizacionesDraftEfectivas = useMemo<CotizacionAlternativa[]>(() => {
    if (tipo !== 'por_pagar') return [];
    const alicNum = aplicaIvaForm ? Number(alicuotaIvaForm) || 0 : 0;
    const totNum = parseNum(monto);
    const baseManual = parseNum(montoBaseForm);
    const baseSinIva =
      baseManual > 0
        ? baseManual
        : alicNum > 0 && totNum > 0
        ? Math.round((totNum / (1 + alicNum / 100)) * 100) / 100
        : totNum;
    return resolverCotizacionesCompra({
      req: atadaReq ? reqAtado : null,
      cuentaNota:
        draftCotizacionesCxp.length > 0
          ? empaquetarCotizacionesEnTexto('', draftCotizacionesCxp)
          : null,
      cuentaMontoUsd: baseSinIva,
      cuentaSupplierId: contraparteId,
      suppliers,
      rateBcv: tasaBcv || 0,
    });
  }, [
    tipo,
    aplicaIvaForm,
    alicuotaIvaForm,
    monto,
    montoBaseForm,
    atadaReq,
    reqAtado,
    draftCotizacionesCxp,
    contraparteId,
    suppliers,
    tasaBcv,
  ]);

  const aplicarCotizacionesEnDraftCxp = async (
    nuevas: CotizacionAlternativa[],
    ganadora?: CotizacionAlternativa | null
  ) => {
    const limpias: CotizacionAlternativa[] = (nuevas || []).map((x) => {
      const { es_base_actual: _b, ...rest } = x;
      return rest;
    });
    setDraftCotizacionesCxp(limpias);

    if (ganadora && !proveedorBloqueado) {
      const supId = await asegurarSupplierIdPorNombre(ganadora.supplier_name, ganadora.supplier_id);
      if (supId) setContraparteId(supId);
      if (!atadaReq) {
        const alicNum = aplicaIvaForm ? Number(alicuotaIvaForm) || 0 : 0;
        const usdBase =
          ganadora.currency && ganadora.currency !== 'USD'
            ? calcularEquivalenteUsd(ganadora.price, ganadora.currency, tasaBcv || 0, ganadora.exchange_rate)
            : Number(ganadora.price_usd_equiv || ganadora.price) || 0;
        if (usdBase > 0) {
          const baseRed = Math.round(usdBase * 100) / 100;
          const totConIva =
            alicNum > 0
              ? Math.round(baseRed * (1 + alicNum / 100) * 100) / 100
              : baseRed;
          setMontoBaseForm(String(baseRed));
          setMonto(String(totConIva));
        }
      }
      if (!condicionesPago.trim() && ganadora.payment_terms) {
        setCondicionesPago(ganadora.payment_terms);
      }
    }
  };

  // Sube uno o varios ARCHIVOS DE PRESUPUESTO / COTIZACIÓN (imágenes o PDFs)
  const subirArchivosPresupuesto = async () => {
    setSubiendoPresupuesto(true);
    try {
      const r = await pickAndUploadDocFiles('presupuestos', edit?.id ?? 'nuevas');
      if (r.ok && r.files && r.files.length > 0) {
        const nuevos: FormatoAdjunto[] = r.files.map((f, i) => ({
          id: `pres-${Date.now()}-${i}`,
          url: f.url,
          kind: f.kind,
          name: f.name || `Presupuesto #${presupuestos.length + i + 1}`,
          uploadedAt: nowISO(),
        }));
        setPresupuestos((prev) => [...prev, ...nuevos]);
        toast.success(`${nuevos.length} archivo(s) de presupuesto agregado(s).`);
      } else if (r.error) {
        toast.error(r.error);
      }
    } finally {
      setSubiendoPresupuesto(false);
    }
  };

  // Toma FOTO DIRECTA con la cámara del presupuesto físico o cotización
  const tomarFotoPresupuesto = async () => {
    setSubiendoPresupuesto(true);
    try {
      const r = await takeAndUploadDocPhoto('presupuestos', edit?.id ?? 'nuevas');
      if (r.ok && r.url) {
        const nuevo: FormatoAdjunto = {
          id: `pres-${Date.now()}`,
          url: r.url,
          kind: 'image',
          name: r.name || `Foto Presupuesto #${presupuestos.length + 1}`,
          uploadedAt: nowISO(),
        };
        setPresupuestos((prev) => [...prev, nuevo]);
        toast.success('Foto de presupuesto agregada.');
      } else if (r.error) {
        toast.error(r.error);
      }
    } finally {
      setSubiendoPresupuesto(false);
    }
  };

  const quitarPresupuesto = (idx: number) => {
    setPresupuestos((prev) => prev.filter((_, i) => i !== idx));
  };

  // Sube la FACTURA (imagen/PDF) al bucket y guarda su URL en el estado del formulario.
  const subirFactura = async () => {
    setSubiendoFactura(true);
    try {
      const r = await pickAndUploadDocFile('facturas', edit?.id ?? 'nuevas');
      if (r.ok && r.url) { setFacturaUrl(r.url); toast.success('Factura adjuntada.'); }
      else if (r.error) toast.error(r.error);
    } finally { setSubiendoFactura(false); }
  };

  // Sube el RECIBO DE PAGO (imagen/PDF) al bucket y guarda su URL en el estado del formulario.
  const subirReciboPago = async () => {
    setSubiendoReciboPago(true);
    try {
      const r = await pickAndUploadDocFile('recibos_pago', edit?.id ?? 'cuentas');
      if (r.ok && r.url) { setReciboPagoUrl(r.url); toast.success('Recibo de pago adjuntado.'); }
      else if (r.error) toast.error(r.error);
    } finally { setSubiendoReciboPago(false); }
  };

  const subirComprobanteAbono = async () => {
    setSubiendoAbComprobante(true);
    try {
      const r = await pickAndUploadDocFile('abonos_comprobantes', abonoDe?.id ?? 'abonos');
      if (r.ok && r.url) { setAbComprobanteUrl(r.url); toast.success('Comprobante de abono adjuntado.'); }
      else if (r.error) toast.error(r.error);
    } finally { setSubiendoAbComprobante(false); }
  };

  const guardar = async () => {
    // La contraparte es OBLIGATORIA: en Por cobrar también es válida cuando viene
    // de Ventas (`client_id`) o por nombre libre / Aliado / Persona (`contraparteLibreCxc` o `edit.contraparte`).
    const contraparteLibreFinal =
      tipo === 'por_cobrar' && contraparteTipoCxc !== 'empresa' ? contraparteLibreCxc.trim() : '';
    const tieneContraparteExterna = Boolean(
      tipo === 'por_cobrar' &&
        (contraparteLibreFinal || (edit && (edit.client_id || (edit.contraparte ?? '').trim()))),
    );
    if (!contraparteId && !tieneContraparteExterna) {
      return toast.error(
        tipo === 'por_pagar'
          ? 'Elige el proveedor al que se le debe.'
          : contraparteTipoCxc === 'aliado'
            ? 'Elige o escribe el aliado que debe.'
            : contraparteTipoCxc === 'persona'
              ? 'Escribe el nombre de la persona que debe.'
              : 'Elige la empresa que debe.',
      );
    }
    if (!concepto.trim()) return toast.error('Escribe el concepto (por qué se debe).');
    let importe = parseNum(monto);
    let descuentoAplicar: DescuentoCxcInfo | null = null;
    if (tipo === 'por_cobrar' && formDescActivo) {
      const brutoForm = parseNum(formMontoBruto) || importe;
      const valDesc = parseNum(formDescValor);
      if (!(brutoForm > 0)) return toast.error('El monto bruto antes de descuento debe ser mayor que cero.');
      if (valDesc > 0) {
        const calcD = calcularDescuentoCxc(brutoForm, formDescTipo, valDesc);
        if (calcD.neto <= 0 && !edit) {
          return toast.error('El descuento deja el monto en $0.00. Si deseas exonerar por completo, usa Anular o deja al menos $0.01.');
        }
        importe = calcD.neto;
        descuentoAplicar = {
          bruto: calcD.bruto,
          tipo: formDescTipo,
          valor: valDesc,
          descuentoUsd: calcD.descuentoUsd,
          neto: calcD.neto,
          motivo: formDescMotivo.trim() || null,
          fecha: hoy,
          aplicadoPor: miPerfil?.full_name || fullName || session?.user?.email || 'Administración',
        };
      }
    }
    if (!(importe >= 0) || (!formDescActivo && !(importe > 0))) {
      return toast.error('El monto debe ser mayor que cero.');
    }
    if (!fechaValida(emision)) return toast.error('La fecha de emisión debe ser AAAA-MM-DD.');
    if (vence && !fechaValida(vence)) return toast.error('La fecha de vencimiento debe ser AAAA-MM-DD.');
    if (vence && vence < emision) return toast.error('El vencimiento no puede ser anterior a la emisión.');

    const notaLimpia = limpiarNotaCuentasVisual(nota);
    const rpPrev = edit ? extraerReciboPagoCuenta(edit) : null;
    const facPrev = edit ? extraerFacturaCuenta(edit) : null;
    const apPrev = edit ? extraerAprobacionCxp(edit.nota) : null;
    const revContadoPrev = edit ? extraerRevisionContadoCxp(edit.nota) : null;
    let notaFinal = inyectarReciboPagoEnNota(
      notaLimpia,
      reciboPagoUrl
        ? {
          url: reciboPagoUrl,
          tipo: rpPrev?.tipo || 'image',
          nombre: rpPrev?.nombre || 'Recibo de pago',
          archivos: rpPrev?.archivos,
          referencia: rpPrev?.referencia,
          metodo: rpPrev?.metodo,
          nota: rpPrev?.nota,
          subidoPor: rpPrev?.subidoPor || session?.user?.email || 'Administración',
          fecha: rpPrev?.fecha,
        }
        : null
    );
    if (facPrev) {
      notaFinal = inyectarFacturaEnCuentaNota(notaFinal, facPrev) || '';
    }
    if (apPrev) {
      notaFinal = inyectarAprobacionCxpEnNota(notaFinal, apPrev) || '';
    }
    if (revContadoPrev) {
      notaFinal = inyectarRevisionContadoCxpEnNota(notaFinal, revContadoPrev) || '';
    }
    if (empresaFormId) {
      const comp = companies.find((co) => co.id === empresaFormId);
      notaFinal = inyectarEmpresaEnNota(notaFinal, empresaFormId, comp?.name) || '';
    } else {
      notaFinal = inyectarEmpresaEnNota(notaFinal, null, null) || '';
    }
    const condFormEfectiva =
      !edit && tipo === 'por_pagar' && formContadoYaPagada && !norm(condicionesPago).includes('contado')
        ? (condicionesPago.trim() ? `CONTADO · ${condicionesPago.trim()}` : 'CONTADO')
        : condicionesPago.trim();
    notaFinal = inyectarCondicionesPagoEnNota(notaFinal, condFormEfectiva) || '';
    if (!edit && tipo === 'por_pagar' && formContadoYaPagada) {
      const autorContado = miPerfil?.full_name || fullName || session?.user?.email || 'Compras';
      const yaEsAprobador = Boolean(puedeAprobarPagos);
      notaFinal = inyectarRevisionContadoCxpEnNota(notaFinal, {
        estado: yaEsAprobador ? 'revisado' : 'pendiente',
        revisadoPor: yaEsAprobador ? autorContado : null,
        revisadoPorId: yaEsAprobador ? uid : null,
        fecha: nowISO(),
        observacion: 'Compra de contado registrada con factura',
      }) || '';
      notaFinal = inyectarAprobacionCxpEnNota(notaFinal, {
        estado: yaEsAprobador ? 'aprobado' : 'pendiente',
        aprobadoPor: yaEsAprobador ? autorContado : null,
        aprobadoPorId: yaEsAprobador ? uid : null,
        fecha: nowISO(),
      }) || '';
    }

    // Empaquetar presupuestos y cotizaciones comparativas en observaciones/nota
    notaFinal = empaquetarFormatosEnObservaciones(notaFinal, presupuestos);
    if (tipo === 'por_pagar' && !formContadoYaPagada && draftCotizacionesCxp.length > 0) {
      notaFinal = empaquetarCotizacionesEnTexto(notaFinal, draftCotizacionesCxp);
    }

    if (edit?.nota) {
      notaFinal = preservarHistorialYEnvioEnTexto(edit.nota, notaFinal) || '';
    }

    const alicuotaGuardar = aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0;
    notaFinal = inyectarIvaEnCuentaNota(notaFinal, alicuotaGuardar) ?? '';
    const pctIslrCta = Number(String(islrForm.pct).replace(',', '.')) || 0;
    const totalCtaNum = parseNum(monto);
    const baseCtaNum = alicuotaGuardar > 0 && totalCtaNum > 0
      ? Math.round((totalCtaNum / (1 + alicuotaGuardar / 100)) * 100) / 100
      : totalCtaNum;
    const cfgIslrCta = islrForm.activo && pctIslrCta > 0
      ? {
          activo: true,
          pct: pctIslrCta,
          codigo: islrForm.codigo,
          baseImponibleUsd: baseCtaNum,
          totalFacturaUsd: totalCtaNum,
        }
      : edit
        ? { activo: false, explicito: true }
        : null;
    if (tipo === 'por_pagar') {
      notaFinal = aplicarIslrEnNota(notaFinal, cfgIslrCta);
    }

    // Preservar metadato de Alimentación y aplicar/quitar Descuento en Por Cobrar
    const alimPrev = edit ? extraerAlimentacionDeNota(edit.nota) : null;
    if (alimPrev) {
      notaFinal = inyectarAlimentacionEnNota(notaFinal, alimPrev) || '';
    }
    if (tipo === 'por_cobrar') {
      notaFinal = inyectarDescuentoEnNota(notaFinal, descuentoAplicar) || '';
    }

    // 📜 Registrar en [[HISTORIAL_COMPRA]] cualquier edición realizada en el formulario de Cuenta
    const autorGuardar = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
    let eventoEdicionCta: any = null;
    if (edit) {
      const empAntesObj = resolverEmpresaDeCuenta(edit, { companies, requirements, orders });
      const empDespuesObj = empresaFormId
        ? companies.find((co) => co.id === empresaFormId) || { id: empresaFormId, name: 'Empresa' }
        : { id: ID_SIN_EMPRESA, name: NOMBRE_SIN_EMPRESA };
      const provAntesNombre =
        tipo === 'por_pagar'
          ? suppliers.find((s) => s.id === edit.supplier_id)?.name || edit.contraparte || '—'
          : companies.find((co) => co.id === edit.company_id)?.name || nombreDe(edit) || '—';
      const provDespuesNombre =
        tipo === 'por_pagar'
          ? suppliers.find((s) => s.id === contraparteId)?.name || '—'
          : companies.find((co) => co.id === contraparteId)?.name || (contraparteId ? '—' : nombreDe(edit));

      const cambiosCampos = resumirCambiosCabeceraCompra([
        {
          etiqueta: 'Empresa',
          antes: empAntesObj.id === ID_SIN_EMPRESA ? 'Sin empresa asignada' : empAntesObj.name,
          despues: empDespuesObj.id === ID_SIN_EMPRESA ? 'Sin empresa asignada' : empDespuesObj.name,
        },
        {
          etiqueta: tipo === 'por_pagar' ? 'Proveedor / Beneficiario' : 'Cliente / Empresa',
          antes: provAntesNombre,
          despues: provDespuesNombre,
        },
        { etiqueta: 'Concepto', antes: edit.concepto, despues: concepto.trim() },
        { etiqueta: 'Documento / Ref', antes: edit.documento, despues: documento.trim() || null },
        ...(!edit.inventory_requirement_id
          ? [{ etiqueta: 'Monto (USD)', antes: Number(edit.monto) || 0, despues: importe }]
          : []),
        { etiqueta: 'Fecha de emisión', antes: edit.fecha_emision, despues: emision },
        { etiqueta: 'Fecha de vencimiento', antes: edit.fecha_vencimiento, despues: vence || null },
        { etiqueta: 'Prioridad', antes: edit.prioridad || 'normal', despues: prioridad || 'normal' },
      ]);

      const infoNotaDiff = extraerCambiosLegiblesDeTextoCompra(edit.nota, notaFinal, companies);
      // Evitar duplicar la frase de Empresa si ya salió en cambiosCampos
      const frasesTextoSinEmp = infoNotaDiff.frases.filter((f) => !f.startsWith('Empresa '));
      const todasFrasesEdit = [...cambiosCampos, ...frasesTextoSinEmp];

      if (todasFrasesEdit.length > 0) {
        let tituloEv = 'Cuenta editada en Por Pagar';
        if (
          cambiosCampos.some((c) => c.startsWith('Empresa:')) &&
          cambiosCampos.some((c) => c.startsWith('Proveedor'))
        ) {
          tituloEv = 'Empresa y Proveedor/Beneficiario modificados';
        } else if (cambiosCampos.some((c) => c.startsWith('Empresa:'))) {
          tituloEv =
            empDespuesObj.id === ID_SIN_EMPRESA ? 'Empresa quitada de la cuenta' : 'Empresa modificada en Por Pagar';
        } else if (cambiosCampos.some((c) => c.startsWith('Proveedor'))) {
          tituloEv = 'Proveedor / Beneficiario modificado';
        } else if (infoNotaDiff.cambioNota && todasFrasesEdit.length === 1) {
          tituloEv = todasFrasesEdit[0].startsWith('Nota eliminada') ? 'Nota eliminada' : 'Nota modificada';
        }
        eventoEdicionCta = {
          tipo: 'condicion_actualizada' as const,
          fecha: nowISO(),
          usuarioNombre: autorGuardar,
          usuarioId: uid,
          origen: 'por_pagar' as const,
          titulo: tituloEv,
          detalle: `${autorGuardar} en Por Pagar: ${todasFrasesEdit.join(' · ')}.`,
          montoAntes: Number(edit.monto) || null,
          montoDespues: importe || null,
        };
        notaFinal = anexarEventoHistorial(notaFinal, eventoEdicionCta);
      }
    }

    const desgloseLimpio: CuentaEquipoDesglose[] =
      tipo === 'por_pagar'
        ? desgloseEqForm
            .filter((d) => Boolean(d.machinery_id || d.vehicle_id || (d.area_obra && d.area_obra.trim()) || (d.equipo_label && d.equipo_label.trim())))
            .map((d, idx, arr) => ({
              ...d,
              equipo_label:
                d.destino_tipo === 'obra'
                  ? etiquetaObraDestino(d.area_obra)
                  : d.equipo_label.trim() || 'EQUIPO ASIGNADO · Placa: SIN PLACA',
              monto_usd: arr.length === 1 ? importe : Number(d.monto_usd) || 0,
              factura_nro: documento.trim() || d.factura_nro || null,
            }))
        : [];
    const maqUnicas = Array.from(new Set(desgloseLimpio.map((d) => d.machinery_id).filter((x): x is string => Boolean(x))));
    const vehUnicos = Array.from(new Set(desgloseLimpio.map((d) => d.vehicle_id).filter((x): x is string => Boolean(x))));

    const fila: Record<string, any> = {
      tipo,
      supplier_id: tipo === 'por_pagar' ? contraparteId : null,
      company_id: tipo === 'por_cobrar' && contraparteTipoCxc === 'empresa' ? contraparteId : null,
      ...(tipo === 'por_cobrar' && contraparteLibreFinal
        ? {
          client_id: edit?.client_id ?? null,
          contraparte: contraparteLibreFinal,
        }
        : tipo === 'por_cobrar' && edit && !contraparteId
          ? {
            client_id: edit.client_id ?? null,
            contraparte: edit.contraparte || (nombreDe(edit) !== '—' ? nombreDe(edit) : null),
          }
          : {}),
      order_id: orderId,
      concepto: concepto.trim(),
      documento: documento.trim() || null,
      factura_url: facturaUrl,
      presupuesto_files: presupuestos.length > 0 ? presupuestos : null,
      alicuota_iva: alicuotaGuardar,
      prioridad,
      monto: importe,
      fecha_emision: emision,
      fecha_vencimiento: vence || null,
      nota: notaFinal,
      ...(tipo === 'por_pagar'
        ? {
            machinery_id: maqUnicas.length === 1 && vehUnicos.length === 0 ? maqUnicas[0] : null,
            vehicle_id: vehUnicos.length === 1 && maqUnicas.length === 0 ? vehUnicos[0] : null,
            equipos_desglose: desgloseLimpio.length > 0 ? desgloseLimpio : null,
            ...(PLAN_PAGO_ACTIVO ? { plan_pago: draftPlanPago } : {}),
          }
        : {}),
    };
    // 🔗 Atada a un requerimiento: el monto y el vínculo los pone la base
    //    (req_sync_compra); no se reenvían para no chocar con trg_cxp_req_guardia.
    if (edit?.inventory_requirement_id) { delete (fila as any).monto; delete (fila as any).order_id; }

    setBusy(true);
    const esAltaContadoPagada = Boolean(!edit && tipo === 'por_pagar' && formContadoYaPagada);
    const { data: filasCta, error } = edit
      ? await supabase.from('cuentas').update({ ...fila, updated_at: nowISO() }).eq('id', edit.id).select('id')
      : await supabase.from('cuentas').insert({
          ...fila,
          estado: esAltaContadoPagada ? 'pagada' : 'pendiente',
          ...(esAltaContadoPagada ? { settled_by: session?.user?.id ?? null, settled_at: nowISO() } : {}),
          created_by: session?.user?.id ?? null,
        }).select('id');
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!filasCta || filasCta.length === 0) {
      return toast.error('No se guardó la cuenta: tu usuario no tiene permiso de escritura en Cuentas por Pagar.');
    }
    const reqVincEdit = edit ? resolverRequerimientoVinculadoACuenta(edit, requirements, orders) : null;
    const reqIdTarget = edit?.inventory_requirement_id || reqVincEdit?.id || null;
    if (reqIdTarget) {
      try {
        const { data: rRow } = await supabase
          .from('inventory_requirements')
          .select('id, observaciones')
          .eq('id', reqIdTarget)
          .maybeSingle();
        let obsReqNueva = rRow?.observaciones ?? reqVincEdit?.observaciones ?? null;
        if (tipo === 'por_pagar' && !formContadoYaPagada && draftCotizacionesCxp.length > 0) {
          obsReqNueva = empaquetarCotizacionesEnTexto(obsReqNueva, draftCotizacionesCxp);
        }
        if (eventoEdicionCta) {
          obsReqNueva = anexarEventoHistorial(obsReqNueva, eventoEdicionCta);
        }
        await supabase
          .from('inventory_requirements')
          .update({
            prioridad: prioridad ?? null,
            ...(tipo === 'por_pagar' && contraparteId ? { supplier_id: contraparteId } : {}),
            ...(obsReqNueva !== undefined ? { observaciones: obsReqNueva } : {}),
          })
          .eq('id', reqIdTarget);
        refetchRequirements();
      } catch { }
    }
    // 🔄 Sincronización bidireccional IVA / ISLR / Total hacia Compras de Contado y Servicios
    if (edit && tipo === 'por_pagar') {
      const mCdId = String(edit.nota || '').match(/\[COMPRA_DIRECTA_ID:\s*([^\]]+)\]/i);
      const cdIdTarget = mCdId?.[1]?.trim() || null;
      if (cdIdTarget) {
        try {
          const { data: cdRow } = await supabase
            .from('direct_purchases')
            .select('id, note')
            .eq('id', cdIdTarget)
            .maybeSingle();
          if (cdRow?.id) {
            const notaCdSync = aplicarIslrEnNota((cdRow as any).note, cfgIslrCta) || null;
            await supabase
              .from('direct_purchases')
              .update({
                alicuota_iva: alicuotaGuardar,
                total: importe,
                note: notaCdSync,
              })
              .eq('id', cdIdTarget);
            invalidateTableCache('direct_purchases');
          }
        } catch {}
      }
      if (edit.servicio_id) {
        try {
          const { data: srvRow } = await supabase
            .from('servicios')
            .select('id, note')
            .eq('id', edit.servicio_id)
            .maybeSingle();
          if (srvRow?.id) {
            let notaSrvSync = inyectarIvaEnCuentaNota((srvRow as any).note, alicuotaGuardar) ?? '';
            notaSrvSync = aplicarIslrEnNota(notaSrvSync, cfgIslrCta);
            await supabase
              .from('servicios')
              .update({
                alicuota_iva: alicuotaGuardar,
                total: importe,
                note: notaSrvSync || null,
                updated_at: nowISO(),
              })
              .eq('id', edit.servicio_id);
            invalidateTableCache('servicios');
            refetchServicios();
          }
        } catch {}
      }
    }

    setOpen(false); setEdit(null);
    refetch();
    toast.success(edit ? 'Cuenta actualizada.' : 'Cuenta registrada.');
  };

  const marcarPagada = async (c: CuentaCalc) => {
    // 🔒 Una cuenta que espera aprobación no se da por pagada (30-oct-2026).
    if (c.aprobacionEstado === 'esperando_aprobacion' && !puedeAprobarPagos) {
      return toast.error('Esta cuenta espera aprobación: el aprobador designado debe aprobarla antes de marcarla pagada.');
    }
    const ok = await confirm({
      title: 'Marcar como pagada',
      message: c.saldo > 0
        ? `Quedan ${usd(c.saldo)} de saldo en la cuenta de ${c.contraparte} (${c.concepto}). ¿Marcarla como PAGADA de todos modos?`
        : `¿Marcar como PAGADA la cuenta de ${c.contraparte} (${c.concepto}) por ${usd(Number(c.monto) || 0)}?`,
      confirmText: 'Marcar pagada',
    });
    if (!ok) return;
    const autorPago = miPerfil?.full_name || fullName || session?.user?.email || 'Tesorería';
    const ahoraPago = nowISO();
    const evPag = {
      id: `ev-pag-${Date.now()}`,
      tipo: 'pagado_completo' as const,
      fecha: ahoraPago,
      usuarioNombre: autorPago,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `Cuenta marcada como PAGADA por ${autorPago}`,
      detalle: `Monto: ${usd(Number(c.monto) || 0)} · Proveedor: ${c.contraparte}`,
    };
    const rpPrev = extraerReciboPagoCuenta(c);
    const notaConRecibo = rpPrev
      ? inyectarReciboPagoEnNota(c.nota, {
        ...rpPrev,
        subidoPor: rpPrev.subidoPor || autorPago,
        subidoAt: rpPrev.subidoAt || ahoraPago,
      })
      : inyectarReciboPagoEnNota(c.nota, {
        url: null,
        tipo: 'image',
        nombre: 'Liquidación Cuentas por Pagar',
        referencia: c.documento || 'CXP-PAGADA',
        metodo: 'Cuentas por Pagar',
        fecha: ahoraPago.slice(0, 10),
        subidoPor: autorPago,
        subidoAt: ahoraPago,
      });
    const notaConPag = anexarEventoHistorial(notaConRecibo, evPag);
    const reqIdPag = resolverReqIdDeCuenta(c);
    const { error } = await actualizarCuentaSegura(c.id, {
      estado: 'pagada',
      settled_by: session?.user?.id ?? null,
      settled_at: ahoraPago,
      nota: notaConPag,
      ...(reqIdPag && !c.inventory_requirement_id && puedeEnlazarReqIdACuenta(c.id, reqIdPag, todas) ? { inventory_requirement_id: reqIdPag } : {}),
      updated_at: ahoraPago,
    });
    if (error) return toast.error(error.message);

    // Sincronización automática con el requerimiento de compras si nació de uno.
    if (reqIdPag) {
      try {
        const { data: reqRows } = await supabase
          .from('inventory_requirements')
          .select('id, status, observaciones')
          .eq('id', reqIdPag)
          .limit(1);
        if (reqRows && reqRows[0]) {
          const recExist = extraerReciboPago(reqRows[0]);
          const rpCuenta = extraerReciboPagoCuenta(c);
          let obsTarget = reqRows[0].observaciones;
          if (!recExist || (!recExist.url && !recExist.referencia)) {
            obsTarget = inyectarReciboPagoEnObservaciones(
              obsTarget,
              {
                url: rpCuenta?.url || '',
                tipo: rpCuenta?.tipo || 'image',
                nombre: rpCuenta?.nombre || 'Comprobante de Pago Cuentas por Pagar',
                archivos: rpCuenta?.archivos,
                fecha: rpCuenta?.fecha || nowISO().slice(0, 10),
                referencia: rpCuenta?.referencia || c.documento || 'CXP-PAGADA',
                monto: Number(c.monto) || null,
                metodo: rpCuenta?.metodo || 'Cuentas por Pagar',
                nota: rpCuenta?.nota || null,
                subidoPor: autorPago,
                subidoAt: nowISO(),
              }
            );
          }
          obsTarget = anexarEventoHistorial(obsTarget, evPag);
          const nextStPag =
            reqRows[0].status === 'aprobado' || reqRows[0].status === 'pendiente'
              ? 'esperando_recepcion'
              : reqRows[0].status;
          await supabase
            .from('inventory_requirements')
            .update({ observaciones: obsTarget, status: nextStPag })
            .eq('id', reqIdPag);
        }
      } catch (eSync) {
        console.warn('Sync cxp a req error:', eSync);
      }
    }

    invalidarCachesSyncCompras();
    refetchRequirements();
    refetch();
    toast.success('Cuenta marcada como pagada (reflejado en Requerimientos).');
  };

  const abrirDevolverReqDesdeCxp = (c: CuentaCalc, req: InventoryRequirement) => {
    setDevolverCxpTarget({ req, cuentaId: c.id });
    setDevolverCxpMotivo('');
    setDevolverCxpDesmarcarCot(true);
    setDevolverCxpLimpiarPrecios(false);
  };

  const confirmarDevolverReqDesdeCxp = async () => {
    if (!devolverCxpTarget || devolverCxpBusy) return;
    const valMotivo = validarMotivoDevolucionReq(devolverCxpMotivo);
    if (!valMotivo.ok) {
      toast.error(valMotivo.error || 'Indica el motivo de devolución.');
      return;
    }
    setDevolverCxpBusy(true);
    try {
      const autorDev = miPerfil?.full_name || fullName || session?.user?.email || 'Administrador';
      const res = await ejecutarDevolucionPorPagarARequerimiento({
        req: devolverCxpTarget.req,
        cuentaIdHint: devolverCxpTarget.cuentaId,
        tienePermiso: canDevolverReqCxp,
        motivo: valMotivo.limpio,
        desmarcarCotizacionElegida: devolverCxpDesmarcarCot,
        limpiarPreciosYProveedor: devolverCxpLimpiarPrecios,
        actorNombre: autorDev,
        actorId: uid,
        fechaIso: nowISO(),
      });
      if (!res.ok) {
        toast.error(res.error || 'No se pudo devolver el requerimiento.');
        return;
      }
      const code = devolverCxpTarget.req.code || 'Requerimiento';
      setDevolverCxpTarget(null);
      setDetalleModalId(null);
      invalidarCachesSyncCompras();
      refetchRequirements();
      refetchOrders();
      refetch();
      toast.success(
        (res.cuentasAnuladas ?? 0) > 0
          ? `↩️ ${code} devuelto a Requerimiento. Se sacó de Por Pagar (${res.cuentasAnuladas} cuenta(s) anulada(s)).`
          : `↩️ ${code} devuelto a Requerimiento.`,
      );
    } catch (e: any) {
      toast.error('Error al devolver a Requerimiento: ' + (e?.message || e));
    } finally {
      setDevolverCxpBusy(false);
    }
  };

  const anular = async (c: CuentaCalc) => {
    const reqIdAnul = resolverReqIdDeCuenta(c);
    const ok = await confirm({
      title: 'Anular / Rechazar cuenta',
      message:
        `¿Anular la cuenta de ${c.contraparte} (${c.concepto})? Deja de sumar en los totales, pero NO se borra: queda en el historial como anulada.` +
        (reqIdAnul ? '\n\nTambién se marcará como RECHAZADO el Requerimiento de Compra vinculado.' : ''),
      confirmText: 'Anular',
      danger: true,
    });
    if (!ok) return;
    const autorAnul = miPerfil?.full_name || fullName || session?.user?.email || 'Gerencia';
    const evAnul = {
      tipo: 'rechazado_o_anulado' as const,
      fecha: nowISO(),
      usuarioNombre: autorAnul,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `Cuenta anulada / rechazada en Por Pagar por ${autorAnul}`,
      detalle: `Proveedor: ${c.contraparte} · Monto: ${usd(Number(c.monto) || 0)}`,
    };
    const notaAnul = anexarEventoHistorial(c.nota, evAnul);
    const { error } = await supabase
      .from('cuentas')
      .update({
        estado: 'anulada',
        nota: notaAnul,
        ...(reqIdAnul && !c.inventory_requirement_id ? { inventory_requirement_id: reqIdAnul } : {}),
        updated_at: nowISO(),
      })
      .eq('id', c.id);
    if (error) return toast.error(error.message);
    if (reqIdAnul) {
      try {
        const { data: reqRows } = await supabase
          .from('inventory_requirements')
          .select('id, observaciones')
          .eq('id', reqIdAnul)
          .limit(1);
        const obsRech = anexarEventoHistorial(reqRows?.[0]?.observaciones ?? null, evAnul);
        await supabase
          .from('inventory_requirements')
          .update({
            status: 'rechazado',
            decided_by: uid,
            decided_by_name: autorAnul,
            decided_at: nowISO(),
            observaciones: obsRech,
          })
          .eq('id', reqIdAnul);
      } catch { }
    }
    invalidarCachesSyncCompras();
    refetchRequirements();
    refetch();
    toast.success('Cuenta anulada.');
  };

  const reabrir = async (c: CuentaCalc) => {
    const tieneAbonos = c.abonado > 0;
    const reqIdReab = resolverReqIdDeCuenta(c);
    const ok = await confirm({
      title: 'Revertir pago / Volver a pendiente',
      message: `¿Devolver a PENDIENTE la cuenta de ${c.contraparte} (${c.concepto})?` +
        (tieneAbonos ? `\n\nSe eliminarán también los abonos registrados (${usd(c.abonado)}) para restaurar el saldo completo.` : '') +
        (reqIdReab ? '\n\nTambién se revertirá el estado de pago en el Requerimiento de Compra asociado.' : ''),
      confirmText: 'Volver a pendiente',
    });
    if (!ok) return;
    if (tieneAbonos) {
      await supabase.from('cuenta_abonos').delete().eq('cuenta_id', c.id);
    }
    const autorReab = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
    const evReab = {
      tipo: 'reabierto_pendiente' as const,
      fecha: nowISO(),
      usuarioNombre: autorReab,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `Pago revertido / Cuenta reabierta a pendiente por ${autorReab}`,
      detalle: `Proveedor: ${c.contraparte} · Monto: ${usd(Number(c.monto) || 0)}`,
    };
    const notaSinRecibo = anexarEventoHistorial(inyectarReciboPagoEnNota(c.nota, null), evReab);
    const { error } = await actualizarCuentaSegura(c.id, {
      estado: 'pendiente',
      settled_by: null,
      settled_at: null,
      nota: notaSinRecibo,
      ...(reqIdReab && !c.inventory_requirement_id && puedeEnlazarReqIdACuenta(c.id, reqIdReab, todas) ? { inventory_requirement_id: reqIdReab } : {}),
      updated_at: nowISO(),
    });
    if (error) return toast.error(error.message);

    // Sincronizar con el requerimiento si está ligado (quitar recibo de pago y devolver a aprobado / pendiente por pago)
    if (reqIdReab) {
      try {
        const { data: reqRows } = await supabase
          .from('inventory_requirements')
          .select('id, status, observaciones')
          .eq('id', reqIdReab)
          .limit(1);
        if (reqRows && reqRows[0]) {
          const rRow = reqRows[0] as any;
          const obsSinRecibo = anexarEventoHistorial(inyectarReciboPagoEnObservaciones(rRow.observaciones, null), evReab);
          const nextStatus =
            rRow.status === 'esperando_recepcion' || rRow.status === 'pagado' || rRow.status === 'rechazado'
              ? 'aprobado'
              : rRow.status;
          await supabase
            .from('inventory_requirements')
            .update({ observaciones: obsSinRecibo, status: nextStatus })
            .eq('id', reqIdReab);
        }
      } catch (eSync) {
        console.warn('Sync reabrir cxp a req error:', eSync);
      }
    }

    invalidarCachesSyncCompras();
    refetchRequirements();
    refetchAbonos();
    refetch();
    toast.success('Pago revertido. La cuenta y el requerimiento volvieron a pendiente por pagar.');
  };

  // ── Gestión directa de Alimentación y Descuentos en Por Cobrar ─────────────
  const cargarGestionAlimentacion = async (d = alimDesde, h = alimHasta) => {
    setAlimCargando(true);
    setAlimError(null);
    try {
      const res = await cargarAlimentacionPorCobrar(d, h);
      setAlimFilas(res.filas);
      setAlimDesde(res.desde);
      setAlimHasta(res.hasta);
    } catch (e: any) {
      setAlimError(e?.message || 'No se pudo cargar la deuda de alimentación.');
    } finally {
      setAlimCargando(false);
    }
  };

  const abrirGestionAlimentacion = () => {
    setAlimOpen(true);
    cargarGestionAlimentacion(alimDesde, alimHasta);
  };

  const buscarCuentaPorAlimentacionFila = (fila: FilaAlimentacionPorCobrar, d: string, h: string) => {
    const claveObj = claveAlimentacionPeriodo(fila.clave, d, h);
    return todas.find((c) => {
      if (c.tipo !== 'por_cobrar') return false;
      const meta = extraerAlimentacionDeNota(c.nota);
      if (!meta) return false;
      return claveAlimentacionPeriodo(meta.clave, meta.desde, meta.hasta) === claveObj;
    }) ?? null;
  };

  const abrirDescuentoModal = (c: CuentaCalc) => {
    const descPrev = extraerDescuentoDeNota(c.nota);
    const brutoIni = descPrev && descPrev.bruto > 0 ? descPrev.bruto : Number(c.monto) || 0;
    setDescCuenta(c);
    setDescBrutoEdit(String(brutoIni));
    setDescTipo(descPrev?.tipo ?? 'usd');
    setDescValor(descPrev ? String(descPrev.valor) : '');
    setDescMotivo(descPrev?.motivo ?? '');
  };

  const guardarDescuentoModal = async (quitar = false) => {
    if (!descCuenta) return;
    const brutoNum = parseNum(descBrutoEdit);
    if (!(brutoNum > 0)) return toast.error('El monto bruto debe ser mayor que cero.');
    const valNum = quitar ? 0 : parseNum(descValor);
    if (!quitar && !(valNum > 0)) {
      return toast.error('Ingresa un monto o porcentaje de descuento mayor que cero, o usa «Quitar descuento».');
    }

    const calcD = calcularDescuentoCxc(brutoNum, descTipo, valNum);
    if (!quitar && calcD.neto <= 0) {
      return toast.error('El descuento no puede dejar la cuenta en $0.00. Si se exonera completa, anúlala.');
    }

    setDescGuardando(true);
    try {
      const autor = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
      const ahora = nowISO();
      const infoDesc: DescuentoCxcInfo | null = quitar
        ? null
        : {
            bruto: calcD.bruto,
            tipo: descTipo,
            valor: valNum,
            descuentoUsd: calcD.descuentoUsd,
            neto: calcD.neto,
            motivo: descMotivo.trim() || null,
            fecha: hoy,
            aplicadoPor: autor,
          };
      let notaAct = inyectarDescuentoEnNota(descCuenta.nota, infoDesc) || '';
      const evDesc = {
        tipo: 'condicion_actualizada' as const,
        fecha: ahora,
        usuarioNombre: autor,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: quitar ? 'Descuento eliminado en Por Cobrar' : `Descuento aplicado (${usd(calcD.descuentoUsd)})`,
        detalle: quitar
          ? `${autor} quitó el descuento. Monto restaurado a ${usd(brutoNum)}.`
          : `${autor} aplicó descuento de ${usd(calcD.descuentoUsd)} (${calcD.porcentajeReal}%) sobre ${usd(calcD.bruto)} → Neto a cobrar: ${usd(calcD.neto)}.${descMotivo.trim() ? ` Motivo: ${descMotivo.trim()}` : ''}`,
        montoAntes: Number(descCuenta.monto) || null,
        montoDespues: quitar ? brutoNum : calcD.neto,
      };
      notaAct = anexarEventoHistorial(notaAct, evDesc);
      const nuevoMonto = quitar ? brutoNum : calcD.neto;
      const { data: upd, error } = await supabase
        .from('cuentas')
        .update({ monto: nuevoMonto, nota: notaAct, updated_at: ahora })
        .eq('id', descCuenta.id)
        .select('id');
      if (error) return toast.error(error.message);
      if (!upd || upd.length === 0) return toast.error('No se pudo actualizar la cuenta (verifica permisos).');
      setDescCuenta(null);
      refetch();
      toast.success(quitar ? 'Descuento quitado y monto restaurado.' : `✅ Descuento guardado. Nuevo monto a cobrar: ${usd(nuevoMonto)}.`);
    } finally {
      setDescGuardando(false);
    }
  };

  const cargarEnPorCobrarDesdeAlimentacion = async (fila: FilaAlimentacionPorCobrar, abrirDescAlCrear = false) => {
    if (!(fila.monto > 0) && !abrirDescAlCrear) {
      return toast.error('Esta fila tiene $0.00 por cobrar en el rango seleccionado.');
    }
    setAlimGuardandoClave(fila.clave);
    try {
      const existente = buscarCuentaPorAlimentacionFila(fila, alimDesde, alimHasta);
      const autor = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
      const ahora = nowISO();
      const metaAlim: AlimentacionCxcInfo = {
        clave: fila.clave,
        nombre: fila.nombre,
        clase: fila.claseCxc,
        desde: alimDesde,
        hasta: alimHasta,
        comidas: fila.comidas,
        bruto: redondear2(fila.monto),
        items: (fila.items ?? []).map((it) => ({
          label: it.plato
            ? it.plato
            : it.categoria === 'desayuno'
              ? 'Desayuno'
              : it.categoria === 'almuerzo'
                ? 'Almuerzo'
                : it.categoria === 'lunch'
                  ? 'Lunch'
                  : it.categoria === 'cena'
                    ? 'Cena'
                    : it.categoria,
          cant: it.cantidad,
          precio: it.precio,
          monto: it.monto,
          seCobra: it.seCobra,
        })),
      };
      const fmtCorta = (iso: string) => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso);
      const conceptoAuto = `Alimentación del ${fmtCorta(alimDesde)} al ${fmtCorta(alimHasta)} (${fila.comidas} comidas)`;

      if (existente) {
        const descPrev = extraerDescuentoDeNota(existente.nota);
        let montoFinal = redondear2(fila.monto);
        let notaAct = inyectarAlimentacionEnNota(existente.nota, metaAlim) || '';
        if (descPrev) {
          const recalc = calcularDescuentoCxc(fila.monto, descPrev.tipo, descPrev.valor);
          montoFinal = recalc.neto;
          notaAct = inyectarDescuentoEnNota(notaAct, {
            ...descPrev,
            bruto: recalc.bruto,
            descuentoUsd: recalc.descuentoUsd,
            neto: recalc.neto,
          }) || '';
        }
        const { data: upd, error } = await supabase
          .from('cuentas')
          .update({
            concepto: conceptoAuto,
            monto: montoFinal,
            nota: notaAct,
            updated_at: ahora,
          })
          .eq('id', existente.id)
          .select('id');
        if (error) return toast.error(error.message);
        if (!upd || upd.length === 0) return toast.error('No se pudo actualizar la cuenta existente.');
        refetch();
        toast.success(`✅ Alimentación actualizada para ${fila.nombre}: ${usd(montoFinal)}.`);
        return;
      }

      const notaInicial = inyectarAlimentacionEnNota(
        `Generado en Por Cobrar · QR: ${fila.porQr} · Carnet: ${fila.porCarnet} · Contactos: ${fila.porContacto}`,
        metaAlim,
      );
      const filaInsert: Record<string, any> = {
        tipo: 'por_cobrar',
        supplier_id: null,
        company_id: fila.companyId,
        contraparte: fila.companyId ? null : fila.nombre,
        concepto: conceptoAuto,
        documento: `ALIM-${alimDesde.replace(/-/g, '').slice(4)}-${alimHasta.replace(/-/g, '').slice(4)}`,
        monto: redondear2(fila.monto),
        fecha_emision: alimHasta || hoy,
        fecha_vencimiento: null,
        nota: notaInicial,
        estado: 'pendiente',
        created_by: session?.user?.id ?? null,
      };
      const { data: ins, error } = await supabase
        .from('cuentas')
        .insert(filaInsert)
        .select('id, tipo, company_id, contraparte, concepto, monto, nota, estado, fecha_emision');
      if (error) return toast.error(error.message);
      if (!ins || ins.length === 0) return toast.error('No se pudo crear la cuenta por cobrar.');
      refetch();
      toast.success(`✅ Cargado a Por Cobrar: ${fila.nombre} (${usd(fila.monto)}).`);
      if (abrirDescAlCrear && ins[0]) {
        const cTemp = {
          ...(ins[0] as any),
          contraparte: fila.nombre,
          empresaNombre: fila.companyId ? fila.nombre : 'General',
          saldo: redondear2(fila.monto),
          abonado: 0,
        } as CuentaCalc;
        abrirDescuentoModal(cTemp);
      }
    } finally {
      setAlimGuardandoClave(null);
    }
  };

  const cargarTodoLoCobrableDeCocina = async (pendientes: FilaAlimentacionPorCobrar[]) => {
    if (pendientes.length === 0) return;
    const totalLote = pendientes.reduce((s, f) => s + f.monto, 0);
    const ok = await confirm({
      title: 'Cargar todo lo cobrable a Por Cobrar',
      message: `Se crearán ${pendientes.length} cuenta(s) en Por Cobrar por un total de ${usd(totalLote)} del ${alimDesde} al ${alimHasta}. ¿Continuar?`,
      confirmText: 'Cargar todo',
    });
    if (!ok) return;
    setAlimLoteGuardando(true);
    let okCount = 0;
    let firstErr: string | null = null;
    try {
      const fmtCorta = (iso: string) => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso);
      for (const f of pendientes) {
        const metaAlim: AlimentacionCxcInfo = {
          clave: f.clave,
          nombre: f.nombre,
          clase: f.claseCxc,
          desde: alimDesde,
          hasta: alimHasta,
          comidas: f.comidas,
          bruto: redondear2(f.monto),
          items: (f.items ?? []).map((it) => ({
            label: it.plato
              ? it.plato
              : it.categoria === 'desayuno'
                ? 'Desayuno'
                : it.categoria === 'almuerzo'
                  ? 'Almuerzo'
                  : it.categoria === 'lunch'
                    ? 'Lunch'
                    : it.categoria === 'cena'
                      ? 'Cena'
                      : it.categoria,
            cant: it.cantidad,
            precio: it.precio,
            monto: it.monto,
            seCobra: it.seCobra,
          })),
        };
        const notaInicial = inyectarAlimentacionEnNota(
          `Generado en lote desde Por Cobrar · QR: ${f.porQr} · Carnet: ${f.porCarnet} · Contactos: ${f.porContacto}`,
          metaAlim,
        );
        const { data: ins, error } = await supabase
          .from('cuentas')
          .insert({
            tipo: 'por_cobrar',
            supplier_id: null,
            company_id: f.companyId,
            contraparte: f.companyId ? null : f.nombre,
            concepto: `Alimentación del ${fmtCorta(alimDesde)} al ${fmtCorta(alimHasta)} (${f.comidas} comidas)`,
            documento: `ALIM-${alimDesde.replace(/-/g, '').slice(4)}-${alimHasta.replace(/-/g, '').slice(4)}`,
            monto: redondear2(f.monto),
            fecha_emision: alimHasta || hoy,
            fecha_vencimiento: null,
            nota: notaInicial,
            estado: 'pendiente',
            created_by: session?.user?.id ?? null,
          })
          .select('id');
        if (error || !ins || ins.length === 0) {
          if (!firstErr) firstErr = error?.message || 'Sin permiso para insertar algunas cuentas.';
        } else {
          okCount += 1;
        }
      }
      if (okCount > 0) {
        refetch();
        setAlimTab('cuentas');
        toast.success(`✅ Se cargaron ${okCount} cuenta(s) a Por Cobrar.`);
      }
      if (firstErr) {
        toast.error(`Algunas cuentas no se pudieron cargar: ${firstErr}`);
      }
    } finally {
      setAlimLoteGuardando(false);
    }
  };

  const guardarAlimentacionManual = async () => {
    const empSel = alimManTipo === 'empresa' ? maestro.find((m) => m.id === alimManEmpresaId) : null;
    const nombreFinal = alimManTipo === 'empresa' ? (empSel?.name || '') : alimManLibre.trim();
    if (!nombreFinal) {
      return toast.error(
        alimManTipo === 'empresa'
          ? 'Selecciona una empresa.'
          : alimManTipo === 'aliado'
            ? 'Selecciona o escribe el aliado.'
            : 'Escribe el nombre de la persona o contacto.',
      );
    }
    const bruto = parseNum(alimManMonto);
    if (!(bruto > 0)) return toast.error('El monto bruto debe ser mayor que cero.');

    const comidasNum = Math.max(0, Math.round(parseNum(alimManComidas)));
    const descValNum = parseNum(alimManDescVal);
    const calcD = descValNum > 0 ? calcularDescuentoCxc(bruto, alimManDescTipo, descValNum) : null;
    const montoNeto = calcD ? calcD.neto : redondear2(bruto);
    if (!(montoNeto > 0)) {
      return toast.error('El descuento no puede dejar la cuenta en $0.00.');
    }

    setAlimManGuardando(true);
    try {
      const autor = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
      const ahora = nowISO();
      const fmtCorta = (iso: string) => (iso.length >= 10 ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : iso);
      const conceptoAuto = `Alimentación del ${fmtCorta(alimDesde)} al ${fmtCorta(alimHasta)}${comidasNum > 0 ? ` (${comidasNum} comidas)` : ''}`;
      const claseMeta = alimManTipo === 'empresa' ? 'empresa' : alimManTipo === 'aliado' ? 'aliado' : 'contacto';
      const claveMeta = alimManTipo === 'empresa' && empSel ? empSel.id : `manual:${norm(nombreFinal)}`;

      let notaFinal = inyectarAlimentacionEnNota(
        alimManNota.trim() || 'Registrado directamente desde Por Cobrar (sin esperar a Cocina)',
        {
          clave: claveMeta,
          nombre: nombreFinal,
          clase: claseMeta,
          desde: alimDesde,
          hasta: alimHasta,
          comidas: comidasNum,
          bruto: redondear2(bruto),
        },
      );
      if (calcD && calcD.descuentoUsd > 0) {
        notaFinal = inyectarDescuentoEnNota(notaFinal, {
          bruto: calcD.bruto,
          tipo: alimManDescTipo,
          valor: descValNum,
          descuentoUsd: calcD.descuentoUsd,
          neto: calcD.neto,
          motivo: alimManDescMotivo.trim() || null,
          fecha: hoy,
          aplicadoPor: autor,
        });
      }

      const payload: Record<string, any> = {
        tipo: 'por_cobrar',
        supplier_id: null,
        company_id: alimManTipo === 'empresa' ? empSel?.id ?? null : null,
        contraparte: alimManTipo === 'empresa' ? null : nombreFinal,
        concepto: conceptoAuto,
        documento: `ALIM-MAN-${alimHasta.replace(/-/g, '').slice(4)}`,
        monto: montoNeto,
        fecha_emision: alimHasta || hoy,
        fecha_vencimiento: null,
        nota: notaFinal,
        estado: alimManPagada ? 'pagada' : 'pendiente',
        settled_by: alimManPagada ? (session?.user?.id ?? null) : null,
        settled_at: alimManPagada ? ahora : null,
        created_by: session?.user?.id ?? null,
      };
      const { data: ins, error } = await supabase.from('cuentas').insert(payload).select('id');
      if (error) return toast.error(error.message);
      if (!ins || ins.length === 0) return toast.error('No se pudo guardar el cobro (verifica permisos).');

      setAlimManualOpen(false);
      setAlimManEmpresaId(null);
      setAlimManLibre('');
      setAlimManBusq('');
      setAlimManComidas('');
      setAlimManMonto('');
      setAlimManDescVal('');
      setAlimManDescMotivo('');
      setAlimManPagada(false);
      setAlimManNota('');
      refetch();
      toast.success(`✅ Cobro de alimentación guardado para ${nombreFinal} (${usd(montoNeto)}).`);
    } finally {
      setAlimManGuardando(false);
    }
  };

  const eliminarAbono = async (a: CuentaAbono, c: CuentaCalc) => {
    const ok = await confirm({
      title: 'Eliminar abono',
      message: `¿Eliminar este abono de ${usd(Number(a.monto) || 0)} del ${fmtFecha(a.fecha)}? El saldo pendiente aumentará por ese monto.`,
      confirmText: 'Eliminar abono',
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from('cuenta_abonos').delete().eq('id', a.id);
    if (error) return toast.error(error.message);
    const autorDelAb = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
    const evDelAb = {
      tipo: 'reabierto_pendiente' as const,
      fecha: nowISO(),
      usuarioNombre: autorDelAb,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `Abono eliminado (${usd(Number(a.monto) || 0)})`,
      detalle: `${autorDelAb} eliminó un abono de ${usd(Number(a.monto) || 0)} USD del ${fmtFecha(a.fecha)}${a.metodo ? ` (${a.metodo})` : ''}${a.referencia ? ` · Ref: ${a.referencia}` : ''}.`,
    };
    const reqIdDelAb = resolverReqIdDeCuenta(c);
    const quedaPendienteTrasEliminar =
      c.estado === 'pagada' || (Number(c.saldo) || 0) + (Number(a.monto) || 0) > 0.005;
    const baseNotaDelAb = quedaPendienteTrasEliminar ? inyectarReciboPagoEnNota(c.nota, null) : c.nota;
    const notaConEvDel = anexarEventoHistorial(baseNotaDelAb, evDelAb);
    await actualizarCuentaSegura(c.id, {
      ...(c.estado === 'pagada' ? { estado: 'pendiente', settled_by: null, settled_at: null } : {}),
      ...(reqIdDelAb && !c.inventory_requirement_id && puedeEnlazarReqIdACuenta(c.id, reqIdDelAb, todas) ? { inventory_requirement_id: reqIdDelAb } : {}),
      nota: notaConEvDel,
      updated_at: nowISO(),
    });
    if (reqIdDelAb) {
      try {
        const { data: rRow } = await supabase
          .from('inventory_requirements')
          .select('id, status, observaciones')
          .eq('id', reqIdDelAb)
          .maybeSingle();
        if (rRow) {
          const baseObsDel = quedaPendienteTrasEliminar
            ? inyectarReciboPagoEnObservaciones((rRow as any).observaciones, null)
            : (rRow as any).observaciones;
          const nextStatusDel =
            quedaPendienteTrasEliminar &&
            ((rRow as any).status === 'esperando_recepcion' || (rRow as any).status === 'pagado')
              ? 'aprobado'
              : (rRow as any).status;
          await supabase
            .from('inventory_requirements')
            .update({
              observaciones: anexarEventoHistorial(baseObsDel, evDelAb),
              status: nextStatusDel,
            })
            .eq('id', reqIdDelAb);
        }
      } catch { }
    }
    invalidarCachesSyncCompras();
    refetchRequirements();
    refetchAbonos();
    refetch();
    toast.success('Abono eliminado (sincronizado con Requerimientos).');
  };

  const firmaAutorizacionDeCuenta = (c: CuentaCalc) => {
    if (tipo !== 'por_pagar' || c.situacion === 'anulada') return null;
    const estaAprobada =
      c.aprobacionInfo?.estado === 'aprobado' ||
      c.revisionContadoInfo?.estado === 'revisado';
    if (!estaAprobada) return null;
    const por = String(autorAprobadoCxp(c.aprobacionInfo) || (c.revisionContadoInfo?.estado === 'revisado' ? c.revisionContadoInfo?.revisadoPor : '') || '').trim();
    const fRes = resolverFirmanteCompra(por) ?? FIRMA_CHELY_INFO;
    return {
      imgDataUri: fRes.img,
      cargoLabel: fRes.label,
      nombreFirmante: resolverFirmanteCompra(por) ? por : (por ? `${por} · JESÚS LOZADA` : 'JESÚS LOZADA'),
      fechaTexto: fmtFechaAprobacionLegible(fechaAprobadaCxp(c.aprobacionInfo) || (c.revisionContadoInfo?.estado === 'revisado' ? c.revisionContadoInfo?.fecha : null)),
      flip: fRes.flip,
    };
  };

  // Genera el RECIBO (PDF) de la cuenta: por_cobrar → "Recibo de cobro", por_pagar →
  // "Recibo de pago". Es solo lectura (no cambia la cuenta), por eso está disponible
  // aunque el usuario no tenga permiso de escritura.
  const ejecutarGenerarRecibo = async (
    c: CuentaCalc,
    optsRec?: {
      notaBase?: string | null;
      desglose?: boolean;
      precio?: boolean;
      descuento?: boolean;
      nota?: boolean;
      condiciones?: boolean;
    },
  ) => {
    try {
      const notaFuente = optsRec?.notaBase ?? c.nota;
      const incluirDesglose = optsRec?.desglose ?? true;
      const incluirPrecio = optsRec?.precio ?? true;
      const incluirDescuento = optsRec?.descuento ?? true;
      const incluirNota = optsRec?.nota ?? true;
      const incluirCond = optsRec?.condiciones ?? true;

      const metaAlimRec = incluirDesglose ? extraerAlimentacionDeNota(notaFuente) : null;
      const descCxc = incluirDescuento ? extraerDescuentoDeNota(notaFuente) : null;
      const abs = abonos
        .filter((a) => a.cuenta_id === c.id)
        .map((a) => ({ fecha: fmtFecha(a.fecha), monto: Number(a.monto) || 0, metodo: a.metodo, referencia: a.referencia }));
      await exportPdf(
        reciboCuentaHtml({
          tipo,
          numero: c.ocCode || c.traza?.reqCode || c.code || c.documento || ('CTA-' + String(c.id).slice(0, 8).toUpperCase()),
          fecha: fmtFecha(hoy),
          contraparte: c.contraparte,
          concepto: c.concepto,
          documento: c.documento,
          moneda: (c.moneda as string) || 'USD',
          monto: Number(c.monto) || 0,
          abonado: c.abonado,
          saldo: c.saldo,
          situacionLabel: SIT_INFO[c.situacion].label,
          fechaEmision: c.fecha_emision ? fmtFecha(c.fecha_emision) : null,
          fechaVencimiento: c.fecha_vencimiento ? fmtFecha(c.fecha_vencimiento) : null,
          condicionesPago: incluirCond ? (c.condicionesPago || null) : null,
          nota: incluirNota ? (c.notaLimpia || null) : null,
          abonos: abs,
          desgloseMenu: metaAlimRec?.items ?? [],
          incluirPrecioMenu: incluirPrecio,
          descuento: descCxc
            ? {
                bruto: descCxc.bruto,
                descuentoUsd: descCxc.descuentoUsd,
                tipo: descCxc.tipo,
                valor: descCxc.valor,
                motivo: descCxc.motivo,
              }
            : null,
          firmaAutorizacion: firmaAutorizacionDeCuenta(c),
        }),
        `${tipo === 'por_cobrar' ? 'Recibo de cobro' : 'Recibo de pago'} ${c.contraparte} ${fmtFecha(hoy)}`,
      );
    } catch (e: any) {
      toast.error('No se pudo generar el recibo: ' + (e?.message ?? e));
    }
  };

  const generarRecibo = async (c: CuentaCalc) => {
    if (tipo !== 'por_cobrar') {
      return ejecutarGenerarRecibo(c);
    }
    setReciboOpcionesDe(c);
    setRecNotaConMenu(c.nota ?? null);
    setRecOptDesglose(true);
    setRecOptPrecio(true);
    setRecOptDescuento(true);
    setRecOptNota(true);
    setRecOptCondiciones(true);

    const meta = extraerAlimentacionDeNota(c.nota);
    if (meta && (!meta.items || meta.items.length === 0) && meta.desde && meta.hasta) {
      setRecCargandoMenu(true);
      try {
        const res = await cargarAlimentacionPorCobrar(meta.desde, meta.hasta);
        const match = res.filas.find(
          (f) => f.clave === meta.clave || norm(f.nombre) === norm(meta.nombre) || norm(f.nombre) === norm(c.contraparte),
        );
        if (match && match.items && match.items.length > 0) {
          const metaEnr: AlimentacionCxcInfo = {
            ...meta,
            items: match.items.map((it) => ({
              label: it.plato
                ? it.plato
                : it.categoria === 'desayuno'
                  ? 'Desayuno'
                  : it.categoria === 'almuerzo'
                    ? 'Almuerzo'
                    : it.categoria === 'lunch'
                      ? 'Lunch'
                      : it.categoria === 'cena'
                        ? 'Cena'
                        : it.categoria,
              cant: it.cantidad,
              precio: it.precio,
              monto: it.monto,
              seCobra: it.seCobra,
            })),
          };
          const notaActualizada = inyectarAlimentacionEnNota(c.nota, metaEnr);
          setRecNotaConMenu(notaActualizada);
          if (notaActualizada) {
            await supabase.from('cuentas').update({ nota: notaActualizada, updated_at: nowISO() }).eq('id', c.id);
            refetch();
          }
        }
      } catch {
        // Si falla la consulta auxiliar, igual permite generar el recibo sin bloquear.
      } finally {
        setRecCargandoMenu(false);
      }
    }
  };

  const abrirAbono = (c: CuentaCalc) => {
    setAbonoDe(c); setAbMonto(String(c.saldo || '')); setAbFecha(hoy); setAbMetodo(''); setAbRef('');
    setAbComprobanteUrl(null); setAbParteId(null);
  };

  const guardarAbono = async () => {
    if (!abonoDe) return;
    const importe = parseNum(abMonto);
    if (!(importe > 0)) return toast.error('El abono debe ser mayor que cero.');
    if (importe > abonoDe.saldo) return toast.error(`El abono no puede pasar del saldo (${usd(abonoDe.saldo)}).`);
    if (!fechaValida(abFecha)) return toast.error('La fecha del abono debe ser AAAA-MM-DD.');
    setBusy(true);
    const notaAbonoFinal = inyectarComprobanteEnAbonoNota(
      null,
      abComprobanteUrl ? { url: abComprobanteUrl, tipo: 'image', nombre: 'Soporte abono' } : null
    );
    const { error } = await supabase.from('cuenta_abonos').insert({
      cuenta_id: abonoDe.id, monto: importe, fecha: abFecha,
      metodo: abMetodo.trim() || null, referencia: abRef.trim() || null,
      nota: notaAbonoFinal,
      created_by: session?.user?.id ?? null,
      ...(PLAN_PAGO_ACTIVO && abParteId ? { parte_id: abParteId } : {}),
    });
    setBusy(false);
    if (error) return toast.error(error.message);

    const autorAbono = miPerfil?.full_name || fullName || session?.user?.email || 'Tesorería';
    const evAbono = {
      tipo: (importe >= abonoDe.saldo ? 'pagado_completo' : 'pago_registrado') as 'pagado_completo' | 'pago_registrado',
      fecha: nowISO(),
      usuarioNombre: autorAbono,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: importe >= abonoDe.saldo
        ? `Abono que salda la cuenta (${usd(importe)})`
        : `Abono parcial registrado (${usd(importe)})`,
      detalle: `Método: ${abMetodo.trim() || 'Abono'} · Ref: ${abRef.trim() || 'S/Ref'} · Saldo restante: ${usd(Math.max(0, abonoDe.saldo - importe))}`,
    };
    try {
      const notaConAb = anexarEventoHistorial(abonoDe.nota, evAbono);
      const saldadaPorNeto = importe >= abonoDe.saldo && Boolean(abonoDe.desgloseIslr?.activo);
      await supabase.from('cuentas').update({
        nota: notaConAb,
        ...(saldadaPorNeto ? { estado: 'pagada', settled_by: uid ?? null, settled_at: nowISO() } : {}),
        updated_at: nowISO(),
      }).eq('id', abonoDe.id);
    } catch { }

    // Sincronización automática con requerimiento si el abono saldó la deuda
    const reqIdAb = resolverReqIdDeCuenta(abonoDe);
    if (reqIdAb) {
      try {
        if (!abonoDe.inventory_requirement_id && puedeEnlazarReqIdACuenta(abonoDe.id, reqIdAb, todas)) {
          await actualizarCuentaSegura(abonoDe.id, { inventory_requirement_id: reqIdAb });
        }
        const { data: reqRows } = await supabase
          .from('inventory_requirements')
          .select('id, status, observaciones')
          .eq('id', reqIdAb)
          .limit(1);
        if (reqRows && reqRows[0]) {
          let obsTarget = reqRows[0].observaciones;
          if (importe >= abonoDe.saldo) {
            obsTarget = inyectarReciboPagoEnObservaciones(
              obsTarget,
              {
                url: abComprobanteUrl || '',
                tipo: 'image',
                nombre: 'Comprobante de Pago Cuentas por Pagar',
                fecha: abFecha,
                referencia: abRef.trim() || 'Abono Total CXP',
                monto: importe,
                metodo: abMetodo.trim() || 'Abono Bancario',
                subidoPor: autorAbono,
                subidoAt: nowISO(),
              }
            );
          }
          obsTarget = anexarEventoHistorial(obsTarget, evAbono);
          const nextStAb =
            importe >= abonoDe.saldo &&
            (reqRows[0].status === 'aprobado' || reqRows[0].status === 'pendiente')
              ? 'esperando_recepcion'
              : reqRows[0].status;
          await supabase
            .from('inventory_requirements')
            .update({ observaciones: obsTarget, status: nextStAb })
            .eq('id', reqIdAb);
        }
      } catch (eSync) {
        console.warn('Sync cxp abono a req error:', eSync);
      }
    }

    invalidarCachesSyncCompras();
    refetchRequirements();
    setAbonoDe(null);
    refetchAbonos(); refetch();
    toast.success(importe >= abonoDe.saldo ? 'Abono registrado. La cuenta quedó saldada.' : 'Abono registrado.');
  };

  // ── Lista + totales con filtro por empresa (una o varias), fechas, factura y estados de Por Pagar ──
  const { lista, listaBaseFiltrosResp, listaConPagadas, porEmpresasLista, tot, empresaCounts, contraparteCountsCxc, ordenadas, universo, porEmpresasCounts, tarjetasFiltroCxp, facturaCounts, origenCxcCounts } = useMemo(() => {
    const porCuenta = new Map<string, CuentaAbono[]>();
    abonos.forEach((a) => {
      const arr = porCuenta.get(a.cuenta_id) ?? [];
      arr.push(a);
      porCuenta.set(a.cuenta_id, arr);
    });

    const exigirTodos = Boolean(configAprobacion.exigirEnTodos || Number(configAprobacion.montoLimiteUSD) === 0);
    const limiteRegla = exigirTodos ? 0 : Number(configAprobacion.montoLimiteUSD) || 1000;
    const indiceOc = tipo === 'por_pagar' ? indexarCodigosOc(orders) : null;

    const calc = todas
      .filter((c) => c.tipo === tipo && !(tipo === 'por_pagar' && esCuentaEspejoCompraContado(c)))
      .map((c) => {
        const empInfo = resolverEmpresaDeCuenta(c, {
          companies,
          requirements,
          orders,
        });
        const condYNota = resolverCondicionesYNotaCuenta(c, {
          requirements,
          orders,
        });
        const traza = resolverTrazabilidadPorPagar(c, {
          requirements,
          orders,
          companies,
          machinery,
          vehicles,
        });
        let apEstado: 'esperando_aprobacion' | 'esperando_pago' | 'pagada' | 'no_aplica' = 'no_aplica';
        let apInfo: AprobacionCxpInfo | null = null;
        let revContadoInfo: RevisionContadoCxpInfo | null = null;
        if (c.tipo === 'por_pagar') {
          const apCuenta = extraerAprobacionCxp(c.nota);
          revContadoInfo = extraerRevisionContadoCxp(c.nota);
          const reqVinc = traza.reqVinculado || (c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) ?? null : null);
          const apReq = reqVinc ? extraerAprobacionCxp(reqVinc.observaciones) : null;
          apInfo = apCuenta?.estado === 'aprobado' ? apCuenta : apReq?.estado === 'aprobado' ? apReq : apCuenta || apReq || null;
          const montoNum = Number(c.monto) || 0;
          if (apInfo?.estado === 'aprobado' || revContadoInfo?.estado === 'revisado') {
            apEstado = 'esperando_pago';
          } else if (revContadoInfo?.estado === 'pendiente') {
            apEstado = 'esperando_aprobacion';
          } else if (configAprobacion.activo === false) {
            apEstado = 'esperando_pago';
          } else if (!exigirTodos && montoNum <= limiteRegla && apInfo?.estado !== 'pendiente') {
            apEstado = 'esperando_pago';
          } else {
            apEstado = 'esperando_aprobacion';
          }
        }
        const abonosCta = porCuenta.get(c.id) ?? [];
        const abonadoCta = abonosCta.reduce((s, a) => s + (Number(a.monto) || 0), 0);
        const desgloseIva = resolverDesgloseIvaCuenta(c, traza.reqVinculado, tasaBcv);
        const montoBaseCalc = desgloseIva.tieneIva && desgloseIva.total > (Number(c.monto) || 0)
          ? desgloseIva.total
          : (Number(c.monto) || 0);
        const saldoCta = Math.max(0, Math.round((montoBaseCalc - abonadoCta) * 100) / 100);
        const nomContraparte = nombreDe(c);
        const infoPago = resolverInfoMetodoPagoPorPagar(c, {
          suppliers,
          requirements,
          orders,
          contraparteNombre: nomContraparte,
          condicionesPago: condYNota.condicionesPago,
          notaLimpia: condYNota.notaLimpia,
          tasaBcv,
          saldoUsd: saldoCta,
        });
        const reqVincDesglose = traza.reqVinculado || (c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) : null);
        const usarEseDiaCta = c.tipo === 'por_pagar' ? usaTasaDeEseDia(c.id, c) : false;
        const bsInfoCta = montosBsCuenta(c, reqVincDesglose as any, tasaBcv, {
          actualizarATasaDelDia: c.tipo === 'por_pagar' ? !usarEseDiaCta : false,
          tasaFechaEmision: tasaHistoricaDe(c, reqVincDesglose),
        });
        const tasaDesglose = usarEseDiaCta && bsInfoCta.tasaEseDia ? bsInfoCta.tasaEseDia : tasaBcv;
        const desgloseProveedores =
          c.tipo === 'por_pagar' && reqVincDesglose
            ? desgloseProveedoresDeReq(reqVincDesglose, suppliers, tasaDesglose, {
              actualizarATasaDelDia: !usarEseDiaCta,
            })
            : null;
        const baseCalc = calcular(c, abonosCta, hoy, nomContraparte, empInfo, condYNota, traza, infoPago, desgloseIva, apEstado, apInfo, revContadoInfo);
        // 💱 26-nov-2026: el plan que se calcula en la tarjeta usa la tasa BCV de
        // hoy; con «tasa de ese día» se conserva la guardada. Nada se escribe en BD.
        const planCtaGuardado = normalizarPlan((c as any).plan_pago ?? (reqVincDesglose as any)?.plan_pago ?? null);
        const planCta = usarEseDiaCta
          ? planCtaGuardado
          : (planCtaGuardado ? actualizarPlanABcv(planCtaGuardado, tasaBcv).plan : null);
        const notaEsp = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id))?.texto ?? null;
        const alicCta = (c as any).alicuota_iva != null ? Number((c as any).alicuota_iva) || null : (desgloseIva as any)?.alicuota ?? null;
        const pagoResuelto = resolverPagoCuenta({
          ...baseCalc,
          plan: planCta,
          notaEspera: notaEsp,
          alicuotaIva: alicCta,
          banco: infoPago.datosBancarios,
          metodosActivos: infoPago.metodosActivos,
          desgloseProveedores,
        }, tasaBcv, bsInfoCta.fijo ? bsInfoCta.saldoBs : null);
        const desgloseMaq =
          tipo === 'por_pagar'
            ? resolverDesgloseMaquinasDeCuenta(c, {
                servicios,
                machinery,
                vehicles,
                reqMachineryId: baseCalc.traza.reqVinculado?.machinery_id,
                reqVehicleId: baseCalc.traza.reqVinculado?.vehicle_id,
              })
            : [];
        const desgloseEquipos = desgloseMaq.map((d) => ({
          equipoLabel: d.equipo_label,
          sistema: d.sistema ?? null,
          tipoGasto: d.tipo_gasto ?? 'mano_obra',
          detalle: d.detalle ?? null,
          montoUsd: d.monto_usd,
          facturaNro: d.factura_nro ?? null,
        }));
        const equiposUnicosLabels = Array.from(new Set(desgloseEquipos.map((d) => d.equipoLabel).filter(Boolean)));
        const equipoGrupo =
          equiposUnicosLabels.length > 0
            ? equiposUnicosLabels.join(' + ')
            : baseCalc.traza.destinoTexto || null;
        const docsFacSrv = indiceFacturasSrv?.porCuentaId.get(c.id) ?? null;
        const facturasSubidasCount = cantidadFacturasSubidas(c, reqVincDesglose, docsFacSrv);
        const tieneFacturaSubida = cuentaTieneFacturaSubida(c, reqVincDesglose, docsFacSrv);
        const sinFacturaJustificada: SinFacturaJustificadaInfo | null = tieneFacturaSubida
          ? null
          : extraerSinFacturaJustificada(c.nota);
        const ocCode =
          tipo === 'por_pagar' && indiceOc
            ? resolverCodigoOcDeCuenta({
                orderId: c.order_id,
                reqId: c.inventory_requirement_id || baseCalc.traza.reqVinculado?.id || null,
                indice: indiceOc,
              })
            : null;
        return {
          ...baseCalc,
          ocCode,
          desgloseProveedores,
          pagoResuelto,
          equipoGrupo,
          desgloseEquipos,
          tieneFacturaSubida,
          facturasSubidasCount,
          sinFacturaJustificada,
        };
      });

    // Conteo y saldo por empresa (para las fichas / chips del filtro)
    const mEmp = new Map<string, { id: string; name: string; count: number; saldo: number }>();
    calc.forEach((c) => {
      if (c.situacion === 'pagada' || c.situacion === 'anulada') return;
      const exist = mEmp.get(c.empresaId) ?? { id: c.empresaId, name: c.empresaNombre, count: 0, saldo: 0 };
      exist.count += 1;
      exist.saldo += c.saldo;
      mEmp.set(c.empresaId, exist);
    });
    const arrEmpresas = Array.from(mEmp.values()).sort((a, b) => b.count - a.count || cmpText(a.name, b.name));

    // Filtrar por empresas seleccionadas si aplica
    const porEmpresas = calc.filter((c) => pasaFiltroEmpresas(c.empresaId, empresaSel));

    // Conteos para los chips de estado prioritario en Por Pagar
    const countsCxp = {
      abiertas: porEmpresas.filter((c) => c.situacion !== 'pagada' && c.situacion !== 'anulada').length,
      esperando_aprobacion: porEmpresas.filter((c) => c.aprobacionEstado === 'esperando_aprobacion').length,
      mayor_mil: porEmpresas.filter((c) => c.esMayorAMil && c.situacion !== 'pagada' && c.situacion !== 'anulada').length,
      esperando_pago: porEmpresas.filter((c) => c.aprobacionEstado === 'esperando_pago').length,
      vencida: porEmpresas.filter((c) => c.situacion === 'vencida').length,
      prioridad_alta: porEmpresas.filter((c) => c.prioridad === 'alta' && c.situacion !== 'pagada' && c.situacion !== 'anulada').length,
      por_revision: porEmpresas.filter((c) => c.situacion === 'pagada' && Boolean(c.requiereAprobacionPendiente)).length,
      pagada: porEmpresas.filter((c) => c.situacion === 'pagada').length,
    };

    const nq = norm(q);
    const mostrarPagadasEfectivo =
      verPagadas ||
      (tipo === 'por_pagar' && (filtroEstadoCxp === 'pagada' || filtroEstadoCxp === 'por_revision'));
    const pasaVerPagadas = (c: CuentaCalc) => (mostrarPagadasEfectivo ? true : c.situacion !== 'pagada' && c.situacion !== 'anulada');
    const pasaFiltroEstadoCxp = (c: CuentaCalc) => {
      if (tipo !== 'por_pagar' || filtroEstadoCxp === 'todos') return true;
      if (filtroEstadoCxp === 'esperando_aprobacion') return c.aprobacionEstado === 'esperando_aprobacion';
      if (filtroEstadoCxp === 'mayor_mil') return c.esMayorAMil && c.situacion !== 'pagada' && c.situacion !== 'anulada';
      if (filtroEstadoCxp === 'esperando_pago') return c.aprobacionEstado === 'esperando_pago';
      if (filtroEstadoCxp === 'vencida') return c.situacion === 'vencida';
      if (filtroEstadoCxp === 'prioridad_alta') return c.prioridad === 'alta' && c.situacion !== 'pagada' && c.situacion !== 'anulada';
      if (filtroEstadoCxp === 'por_revision') return c.situacion === 'pagada' && Boolean(c.requiereAprobacionPendiente);
      if (filtroEstadoCxp === 'pagada') return c.situacion === 'pagada';
      return true;
    };
    const pasaFiltroFechaCxp = (c: CuentaCalc) => {
      if (modoFechaCxp === 'todas') return true;
      const dAprob = fechaAprobacionSoloDiaDe(c) || '';
      const dEnvio = c.traza.fechaEnvioSoloDia || '';
      const dSol = c.traza.fechaSolicitudSoloDia || c.fecha_emision || '';
      const cumpleFecha = (d: string) => {
        if (!d) return false;
        if (modoFechaCxp === 'dia') {
          if (!fechaDesdeCxp) return true;
          return d === fechaDesdeCxp;
        }
        if (fechaDesdeCxp && d < fechaDesdeCxp) return false;
        if (fechaHastaCxp && d > fechaHastaCxp) return false;
        return true;
      };
      if (campoFechaCxp === 'aprobacion') return cumpleFecha(dAprob);
      if (campoFechaCxp === 'envio') return cumpleFecha(dEnvio);
      if (campoFechaCxp === 'solicitud') return cumpleFecha(dSol);
      return cumpleFecha(dAprob) || cumpleFecha(dEnvio) || cumpleFecha(dSol);
    };
    const basePreEstado = porEmpresas
      .filter((c) => tipo !== 'por_pagar' || monedaFiltroCxp === 'todas' || c.pagoResuelto?.monedaReal === monedaFiltroCxp)
      .filter(pasaFiltroFechaCxp)
      .filter((c) =>
        matchNorm(
          nq,
          c.contraparte,
          c.concepto,
          c.documento,
          c.nota,
          c.condicionesPago,
          c.notaLimpia,
          c.traza.notaReqLimpia,
          c.traza.almacenTexto,
          c.empresaNombre,
          c.traza.solicitadoPor,
          c.traza.registradoPor,
          c.traza.enviadoPorPagarPor,
          c.traza.destinoTexto,
          c.equipoGrupo,
          ...(c.desgloseEquipos || []).map((d) => `${d.equipoLabel} ${d.sistema || ''} ${d.detalle || ''}`),
          c.traza.areaTexto,
          c.ocCode,
          c.traza.reqCode,
          c.code,
          c.infoPago.resumenCopiable
        )
      );

    const tarjetasCxp = calcularTarjetasFiltroCxp(basePreEstado);

    const visPreFactura = basePreEstado
      .filter(pasaVerPagadas)
      .filter(pasaFiltroEstadoCxp)
      // Orden: lo más urgente arriba (ver `ordenUrgencia`).
      .sort(ordenUrgencia);

    const facturaCounts = contarCuentasPorFacturaDetalle(visPreFactura);
    const visTrasFactura = filtrarCuentasPorFactura(visPreFactura, filtroFactura);

    // Conteo por Persona / Aliado / Cliente en Por Cobrar
    const mContra = new Map<string, { nombre: string; count: number; saldo: number }>();
    if (tipo === 'por_cobrar') {
      calc.forEach((c) => {
        if (c.situacion === 'anulada') return;
        const nomC = (c.contraparte || '').trim();
        if (!nomC || nomC === '—') return;
        const k = norm(nomC);
        const ex = mContra.get(k) ?? { nombre: nomC, count: 0, saldo: 0 };
        ex.count += 1;
        if (c.situacion !== 'pagada') ex.saldo = redondear2(ex.saldo + c.saldo);
        mContra.set(k, ex);
      });
    }
    const contraparteCountsCxc = Array.from(mContra.values()).sort((a, b) => cmpText(a.nombre, b.nombre));

    const visTrasContraparte =
      tipo === 'por_cobrar' && contraparteSelCxc.size > 0
        ? visTrasFactura.filter((c) => contraparteSelCxc.has(norm(c.contraparte || '')))
        : visTrasFactura;

    const origenCxcCounts = {
      todas: visTrasContraparte.length,
      alimentacion: visTrasContraparte.filter((c) => esCuentaAlimentacion(c.nota, c.concepto)).length,
      conDescuento: visTrasContraparte.filter((c) => Boolean(extraerDescuentoDeNota(c.nota))).length,
    };
    const vis =
      tipo === 'por_cobrar' && filtroOrigenCxc === 'alimentacion'
        ? visTrasContraparte.filter((c) => esCuentaAlimentacion(c.nota, c.concepto))
        : tipo === 'por_cobrar' && filtroOrigenCxc === 'con_descuento'
          ? visTrasContraparte.filter((c) => Boolean(extraerDescuentoDeNota(c.nota)))
          : visTrasContraparte;

    const visFinal = filtrarPorAnalistaYSolicitante(vis, cxpAnalistaSel, cxpSolicitanteSel);

    const visConPagadas = filtrarCuentasPorFactura(
      basePreEstado
        .filter((c) => c.situacion !== 'anulada')
        .sort(ordenUrgencia),
      filtroFactura,
    );

    // Los totales KPI reflejan el estado filtrado en Por Pagar (o la posición por empresa si está en "Todas").
    const t = calcularTotalesKpiCxp(porEmpresas, visFinal, tipo, filtroEstadoCxp);

    // 📄 Para el reporte: TODAS las de la pestaña (las marcadas salen de aquí,
    // aunque el filtro de ahora las esconda) y el «universo» = la lista sin
    // filtro de empresa ni búsqueda (contra él se decide si el papel es FILTRADO).
    const ord = calc.slice().sort(ordenUrgencia);
    const uni = ord.filter(pasaVerPagadas);

    return { lista: visFinal, listaBaseFiltrosResp: vis, listaConPagadas: visConPagadas, porEmpresasLista: porEmpresas, tot: t, empresaCounts: arrEmpresas, contraparteCountsCxc, ordenadas: ord, universo: uni, porEmpresasCounts: countsCxp, tarjetasFiltroCxp: tarjetasCxp, facturaCounts, origenCxcCounts };
  }, [todas, abonos, tipo, q, verPagadas, hoy, nombreDe, suppliers, tasaBcv, companies, requirements, orders, machinery, vehicles, servicios, indiceFacturasSrv, empresaSel, contraparteSelCxc, configAprobacion, filtroEstadoCxp, modoFechaCxp, campoFechaCxp, fechaDesdeCxp, fechaHastaCxp, monedaFiltroCxp, filtroFactura, filtroOrigenCxc, usarTasaEseDiaGlobal, usarTasaEseDiaCuentasIds, tasasPorFecha, cxpAnalistaSel, cxpSolicitanteSel]);

  const itemsVistaCuentas = useMemo<OrdenVistaItem<(typeof lista)[number]>[]>(() => {
    return lista.map((c) => {
      const urg = esOrdenUrgente({ prioridad: c.prioridad, situacion: c.situacion });
      const b = bsDe(c);
      const bsTxt = tasaBcv && c.saldo > 0 ? `${b.fijo && c.saldo >= (Number(c.monto) || 0) ? '' : '≈ '}${fmtBs(b.saldoBs)}` : null;
      const fechaIso = c.fecha_emision || c.created_at || '';
      const fechaCorta = fechaIso ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '—';
      const sitInfo = SIT_INFO[c.situacion];
      const maq = c.equipoGrupo || (c.traza?.destinoTexto ? `${c.traza.destinoTexto}` : null);
      const almacenTag = c.traza?.almacenTexto ? ` · ${c.traza.almacenTexto}` : '';
      const codsVista = formatearCodigosCompra({
        ocCode: c.ocCode,
        reqCode: c.traza?.reqCode,
        cuentaCode: c.code,
        fallbackDoc: c.documento,
        fallback: 'CTA',
      });
      return {
        id: c.id,
        origen: 'por_pagar',
        codigo: codsVista.codigoPrincipal,
        codigoSecundario: codsVista.codigoOrigen,
        titulo: `${c.concepto || 'Orden / Cuenta'}${almacenTag}`,
        empresaNombre: c.empresaNombre || 'General',
        solicitanteNombre: c.traza?.solicitadoPor || '',
        proveedorNombre: c.contraparte || '',
        maquinariaTexto: maq,
        itemsCount: c.traza?.items?.length || 1,
        estadoCodigo:
          c.situacion === 'pagada' && c.requiereAprobacionPendiente
            ? 'por_revision'
            : c.aprobacionEstado === 'esperando_aprobacion'
              ? 'esperando_aprobacion'
              : c.situacion,
        estadoLabel:
          c.situacion === 'pagada' && c.requiereAprobacionPendiente
            ? '🔎 Pagada · Por revisión'
            : c.aprobacionEstado === 'esperando_aprobacion'
              ? '👔 Por aprobar'
              : sitInfo.label,
        estadoTono:
          c.situacion === 'pagada' && c.requiereAprobacionPendiente
            ? 'warning'
            : c.aprobacionEstado === 'esperando_aprobacion'
              ? 'warning'
              : sitInfo.tone,
        columnaId: resolverColumnaPorPagar({
          situacion: c.situacion,
          aprobacionEstado: c.aprobacionEstado,
          requiereRevisionPostPago: c.requiereAprobacionPendiente,
        }),
        montoUsd: Number(c.monto) || 0,
        saldoUsd: Number(c.saldo) || 0,
        monedaBadge: `${c.pagoResuelto.monedaIcono} ${c.pagoResuelto.monedaLabel}`,
        montoBsTexto: bsTxt,
        prioridad: c.prioridad ?? null,
        esUrgente: urg.esUrgente,
        motivoUrgencia: urg.motivoUrgencia,
        fechaIso,
        fechaCorta,
        raw: c,
      };
    });
  }, [lista, tasaBcv, usarTasaEseDiaGlobal, usarTasaEseDiaCuentasIds, tasasPorFecha]);

  // Contador de marcas: solo las que existen en esta pestaña; y cuántas no se ven ahora.
  const nMarcadas = useMemo(() => ordenadas.filter((c) => marcadas.has(c.id)).length, [ordenadas, marcadas]);
  const nMarcadasFuera = useMemo(() => {
    const visibles = new Set(lista.map((c) => c.id));
    return ordenadas.filter((c) => marcadas.has(c.id) && !visibles.has(c.id)).length;
  }, [ordenadas, lista, marcadas]);

  // ── Portapapeles y Modal Rápido de Métodos y Datos de Pago en Por Pagar ────
  // 📋 02-nov-2026: el plan de la cuenta; si no tiene uno propio, el que puso la
  // analista en el requerimiento. Con el interruptor apagado no hay plan.
  const planDeCuenta = (c: CuentaCalc): { plan: PlanPago; delReq: boolean } | null => {
    if (!PLAN_PAGO_ACTIVO) return null;
    const propio = normalizarPlan((c as any).plan_pago);
    if (propio) return { plan: propio, delReq: false };
    const req: any = c.traza?.req || c.traza?.reqVinculado || null;
    const delReq = normalizarPlan(req?.plan_pago);
    return delReq ? { plan: delReq, delReq: true } : null;
  };
  // 💱 26-nov-2026: el reporte y el PDF siempre se calculan con la tasa del día,
  // sin modificar el plan guardado (el modo «tasa de ese día» sigue disponible
  // dentro del modal de mensaje).
  const planParaHoy = (c: CuentaCalc): PlanPago | null => {
    const plan = planDeCuenta(c)?.plan ?? null;
    return plan ? actualizarPlanABcv(plan, tasaBcv).plan : null;
  };
  const estadosPlanDe = (c: CuentaCalc, plan: PlanPago) =>
    estadoPartes(plan.partes, (abonos || []).filter((a) => a.cuenta_id === c.id) as any[]);
  const alicuotaDe = (c: CuentaCalc): number | null =>
    (c as any).alicuota_iva != null ? Number((c as any).alicuota_iva) || null : (c.desgloseIva as any)?.alicuota ?? null;

  const guardarPlanCuenta = async (c: CuentaCalc, plan: PlanPago | null): Promise<boolean> => {
    if (c.situacion === 'pagada') { toast.error('La cuenta ya está pagada: su plan no se cambia.'); return false; }
    const valor = plan ? { ...plan, actualizado_por: miPerfil?.full_name || fullName || null, actualizado_at: nowISO() } : null;
    const { data, error } = await supabase.from('cuentas').update({ plan_pago: valor, updated_at: nowISO() }).eq('id', c.id).select('id');
    if (error) { toast.error(error.message); return false; }
    if (!data || data.length === 0) { toast.error('No se guardó: no tienes permiso para editar esta cuenta.'); return false; }
    toast.success(plan ? '📋 Plan de pago guardado.' : 'Plan de pago quitado.');
    refetch();
    return true;
  };

  // 📲 02-nov-2026: los datos del mensaje de pago salen de lo que ya calcula Por Pagar
  // (traza del requerimiento, Bs del requerimiento y datos bancarios del proveedor).
  const datosMensajeDe = (c: CuentaCalc): DatosMensajeCuenta => {
    const t = c.traza;
    const req: any = t?.req || t?.reqVinculado || (c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) : null);
    const bs = bsDe(c);
    const monto = Number(c.monto) || 0;
    const db = c.infoPago?.datosBancarios;
    const notaReq = req ? quitarTodasLasMarcasDeTexto(req.observaciones) : '';
    const notaEspActiva = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id));
    const usarEseDia = usaTasaDeEseDia(c.id);
    const tasaDesglose = usarEseDia && bs.tasaEseDia ? bs.tasaEseDia : tasaBcv;
    const desglose = req
      ? desgloseProveedoresDeReq(req, suppliers, tasaDesglose, { actualizarATasaDelDia: !usarEseDia })
      : (c.desgloseProveedores ?? []);
    const tieneBancoDb = Boolean(db && (db.banco || db.numeroCuenta || db.pagoMovilTelefono || db.binanceId || db.instruccionesPago));
    const bancoResuelto = tieneBancoDb && db
      ? {
        titular: db.titular, rifTitular: db.rifTitular, banco: db.banco, numeroCuenta: db.numeroCuenta, tipoCuenta: db.tipoCuenta,
        pagoMovilBanco: db.pagoMovilBanco, pagoMovilTelefono: db.pagoMovilTelefono, pagoMovilCedulaRif: db.pagoMovilCedulaRif,
        binanceId: db.binanceId, instruccionesPago: db.instruccionesPago,
      }
      : desglose.length === 1 && desglose[0].banco
        ? desglose[0].banco
        : null;
    const provRaw = (t?.proveedorNombre || c.contraparte || '').trim();
    const provResuelto =
      (!provRaw || provRaw.toUpperCase() === 'PROVEEDOR') && desglose.length === 1
        ? desglose[0].proveedor
        : (!provRaw || provRaw.toUpperCase() === 'PROVEEDOR') && desglose.length > 1
          ? `${desglose.length} PROVEEDORES (${desglose.map((d) => d.proveedor).join(' / ')})`
          : provRaw || 'PROVEEDOR';
    const poCode = c.ocCode || (c.order_id ? (orders.find((o) => o.id === c.order_id)?.code?.trim() || null) : null);
    return {
      id: c.id,
      solicitud: poCode && t?.reqCode && t.reqCode !== poCode ? t.reqCode : null,
      orden: poCode || t?.reqCode || c.code || c.documento || ('CTA-' + String(c.id).slice(0, 8).toUpperCase()),
      prioridad: (c as any).prioridad ?? req?.prioridad ?? null,
      proveedor: provResuelto,
      detalle: t?.tituloReq || c.concepto,
      nota: notaReq || (req ? '' : c.notaLimpia),
      solicita: (() => {
        const destDet = extraerDestinoCompra(req?.observaciones);
        const solicitanteNombre = t?.solicitadoPor || req?.solicitante_nombre || t?.registradoPor || req?.requested_by_name || null;
        const areaODest = destDet?.departamento || t?.areaTexto || req?.area || t?.destinoTexto || null;
        const partes = [solicitanteNombre, areaODest].filter((x, i, arr) => x && arr.indexOf(x) === i);
        return partes.length > 0 ? partes.join(' · ') : null;
      })(),
      analista: extraerResponsableCompras(req?.observaciones) || t?.enviadoPorPagarPor || null,
      autorizo: t?.aprobadoGerenciaPor || autorAprobadoCxp(c.aprobacionInfo) || (c as any).aprobado_por_nombre || t?.autorizadoPor || null,
      condiciones: c.condicionesPago || c.infoPago?.condicionesPago || null,
      totalUsd: monto,
      saldoUsd: c.saldo,
      islr: c.desgloseIslr
        ? calcularRetencionIslr({
            totalFacturaUsd: c.desgloseIslr.totalFacturaUsd,
            baseImponibleUsd: c.desgloseIslr.baseImponibleUsd,
            alicuotaIva: alicuotaDe(c),
            pct: c.desgloseIslr.pct,
            codigo: c.desgloseIslr.codigo,
            activo: true,
            tasaBs: bs.fijo ? (bs.tasaEseDia ?? (monto > 0 ? Math.round((bs.montoBs / monto) * 100) / 100 : null)) : tasaBcv,
            totalFacturaBs: bs.fijo ? bs.montoBs : null,
          })
        : null,
      totalBs: bs.montoBs,
      saldoBs: bs.saldoBs,
      tasaBs: bs.fijo ? (bs.tasaEseDia ?? (monto > 0 ? Math.round((bs.montoBs / monto) * 100) / 100 : null)) : tasaBcv,
      bsFijos: bs.fijo,
      tieneTasaEseDia: bs.tieneTasaEseDia,
      totalBsEseDia: bs.montoBsEseDia,
      saldoBsEseDia: bs.saldoBsEseDia,
      tasaBsEseDia: bs.tasaEseDia,
      totalBsHoy: bs.montoBsHoy,
      saldoBsHoy: bs.saldoBsHoy,
      tasaBsHoy: tasaBcv ?? null,
      desgloseProveedores: desglose.length > 0 ? desglose : null,
      banco: bancoResuelto,
      empresa: t?.empresaPagadoraNombre || c.empresaNombre || null,
      fecha: t?.fechaEnvioSoloDia || t?.fechaSolicitudSoloDia || c.fecha_emision || null,
      notaEspera: notaEspActiva?.texto || null,
      fechaAprobacion: fmtFechaAprobacionLegible(
        fechaAprobadaCxp(c.aprobacionInfo)
          ?? (t as any)?.aprobadoGerenciaEl ?? (t?.reqVinculado as any)?.approved_at ?? null
      ),
      aprobacionEstado: c.aprobacionEstado,
      firmaAutorizacion: firmaAutorizacionDeCuenta(c),
      plan: (() => {
        const pl = planDeCuenta(c);
        return pl ? { partes: pl.plan.partes, alicuotaIva: alicuotaDe(c), estados: estadosPlanDe(c, pl.plan) } : null;
      })(),
    };
  };

  const empresaFiltroTexto = useMemo(() => {
    const partes: string[] = [];
    if (empresaSel.size > 0) {
      const nombres = empresaCounts.filter((e) => empresaSel.has(e.id)).map((e) => e.name);
      if (nombres.length === 1) partes.push(nombres[0]);
      else if (nombres.length === 2) partes.push(`${nombres[0]} / ${nombres[1]}`);
      else if (nombres.length > 2) partes.push(`SOS LA GUAIRA · ${nombres.length} EMPRESAS`);
    }
    const facLbl = etiquetaFiltroFactura(filtroFactura);
    if (facLbl) partes.push(facLbl.toUpperCase());
    return partes.length > 0 ? partes.join(' · ') : null;
  }, [empresaSel, empresaCounts, filtroFactura]);

  const copiarTextoPortapapeles = async (texto: string, msgExito = '📋 Datos de pago copiados al portapapeles.') => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto);
        toast.success(msgExito);
        return;
      }
      if (typeof document !== 'undefined') {
        const ta = document.createElement('textarea');
        ta.value = texto;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        toast.success(msgExito);
        return;
      }
      toast.success(msgExito);
    } catch {
      toast.error('No se pudo copiar automáticamente.');
    }
  };

  const [pagoModalCuenta, setPagoModalCuenta] = useState<CuentaCalc | null>(null);

  useEffect(() => {
    if (
      open ||
      abonoDe ||
      comprobanteDe ||
      facturaDe ||
      editItemsCuenta ||
      pagoModalCuenta ||
      planDe ||
      reporteOpen
    ) {
      setDetalleModalId(null);
    }
  }, [
    open,
    abonoDe,
    comprobanteDe,
    facturaDe,
    editItemsCuenta,
    pagoModalCuenta,
    planDe,
    reporteOpen,
  ]);
  const [pmCondiciones, setPmCondiciones] = useState('');
  const [pmNotaCuenta, setPmNotaCuenta] = useState('');
  const [pmVence, setPmVence] = useState('');
  // Campos financieros del proveedor en el modal rápido
  const [pmSupId, setPmSupId] = useState<string | null>(null);
  const [pmSupNombre, setPmSupNombre] = useState('');
  const [pmSupRif, setPmSupRif] = useState('');
  const [pmSupPhone, setPmSupPhone] = useState('');
  const [pmBankName, setPmBankName] = useState('');
  const [pmAccountNumber, setPmAccountNumber] = useState('');
  const [pmAccountType, setPmAccountType] = useState('Corriente');
  const [pmAccountHolder, setPmAccountHolder] = useState('');
  const [pmAccountIdDoc, setPmAccountIdDoc] = useState('');
  const [pmPagoMovilBank, setPmPagoMovilBank] = useState('');
  const [pmPagoMovilPhone, setPmPagoMovilPhone] = useState('');
  const [pmPagoMovilId, setPmPagoMovilId] = useState('');
  const [pmBinanceId, setPmBinanceId] = useState('');
  const [pmPaymentNotes, setPmPaymentNotes] = useState('');
  const [pmCapturaUrl, setPmCapturaUrl] = useState<string | null>(null);
  const [pmCapturaName, setPmCapturaName] = useState<string | null>(null);
  const [pmSubiendoCaptura, setPmSubiendoCaptura] = useState(false);
  const [pmGuardando, setPmGuardando] = useState(false);

  const abrirEditorPagoCxp = (c: CuentaCalc) => {
    const db = c.infoPago.datosBancarios;
    const supObj = db.proveedorId ? suppliers.find((s) => s.id === db.proveedorId) : null;
    const cap = extraerCapturaPago(supObj);
    setPagoModalCuenta(c);
    setPmCondiciones(c.condicionesPago || '');
    setPmNotaCuenta(c.notaLimpia || '');
    setPmVence(c.fecha_vencimiento || '');
    setPmSupId(db.proveedorId || c.supplier_id || null);
    setPmSupNombre(supObj?.name || db.proveedorNombre || c.contraparte || '');
    setPmSupRif(supObj?.rif || db.proveedorRif || '');
    setPmSupPhone(supObj?.phone || db.proveedorTelefono || '');
    setPmBankName(supObj?.bank_name || db.banco || '');
    setPmAccountNumber(supObj?.account_number || db.numeroCuenta || '');
    setPmAccountType(supObj?.account_type || db.tipoCuenta || 'Corriente');
    setPmAccountHolder(supObj?.account_holder || db.titular || '');
    setPmAccountIdDoc(supObj?.account_id_doc || db.rifTitular || '');
    setPmPagoMovilBank(supObj?.pago_movil_bank || db.pagoMovilBanco || '');
    setPmPagoMovilPhone(supObj?.pago_movil_phone || db.pagoMovilTelefono || '');
    setPmPagoMovilId(supObj?.pago_movil_id || db.pagoMovilCedulaRif || '');
    setPmBinanceId(supObj?.binance_id || db.binanceId || '');
    setPmPaymentNotes(limpiarNotasUsuario(supObj?.payment_notes) || db.instruccionesPago || '');
    setPmCapturaUrl(cap?.url || db.capturaPago?.url || null);
    setPmCapturaName(cap?.name || db.capturaPago?.name || null);
  };

  const subirCapturaPagoProvCxp = async (modo: 'camara' | 'archivo') => {
    setPmSubiendoCaptura(true);
    try {
      if (modo === 'camara') {
        const res = await takePhotoAndUpload('proveedores-pago', `prov-${Date.now()}`);
        if (res.ok && res.url) {
          setPmCapturaUrl(res.url);
          setPmCapturaName('Foto de datos de pago');
          toast.success('Foto de datos de pago adjuntada.');
        } else if (res.error) {
          toast.error(res.error);
        }
      } else {
        const res = await pickAndUploadDocFile('proveedores-pago', `prov-${Date.now()}`);
        if (res?.url) {
          setPmCapturaUrl(res.url);
          setPmCapturaName(res.name || 'Captura de pago');
          toast.success('Captura de pago adjuntada.');
        }
      }
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo subir la captura.');
    } finally {
      setPmSubiendoCaptura(false);
    }
  };

  const guardarEditorPagoCxp = async () => {
    if (!pagoModalCuenta) return;
    if (pmVence.trim() && !fechaValida(pmVence.trim())) {
      return toast.error('La fecha de vencimiento debe tener formato AAAA-MM-DD.');
    }
    setPmGuardando(true);
    try {
      let supplierIdFinal = pmSupId;
      const finalPaymentNotes = empaquetarNotasConCaptura(pmPaymentNotes, pmCapturaUrl, pmCapturaName);
      const payloadSupplier = {
        rif: pmSupRif.trim() || null,
        phone: pmSupPhone.trim() || null,
        bank_name: pmBankName.trim() || null,
        account_number: pmAccountNumber.trim() || null,
        account_type: pmAccountType.trim() || null,
        account_holder: pmAccountHolder.trim() || null,
        account_id_doc: pmAccountIdDoc.trim() || null,
        pago_movil_bank: pmPagoMovilBank.trim() || null,
        pago_movil_phone: pmPagoMovilPhone.trim() || null,
        pago_movil_id: pmPagoMovilId.trim() || null,
        binance_id: pmBinanceId.trim() || null,
        payment_notes: finalPaymentNotes,
      };

      const tieneAlgunDatoSup = Boolean(
        payloadSupplier.rif ||
        payloadSupplier.phone ||
        payloadSupplier.bank_name ||
        payloadSupplier.account_number ||
        payloadSupplier.pago_movil_phone ||
        payloadSupplier.pago_movil_bank ||
        payloadSupplier.binance_id ||
        payloadSupplier.payment_notes,
      );

      if (supplierIdFinal) {
        const { error: errSup } = await supabase
          .from('suppliers')
          .update(payloadSupplier)
          .eq('id', supplierIdFinal);
        if (errSup) {
          toast.error('Error al actualizar ficha del proveedor: ' + errSup.message);
          setPmGuardando(false);
          return;
        }
      } else if (tieneAlgunDatoSup && pmSupNombre.trim() && pmSupNombre.trim().toUpperCase() !== 'SIN CONTRAPARTE') {
        const { data: nuevoSup, error: errInsSup } = await supabase
          .from('suppliers')
          .insert({
            name: pmSupNombre.trim().toUpperCase(),
            ...payloadSupplier,
          })
          .select('id')
          .single();
        if (!errInsSup && nuevoSup?.id) {
          supplierIdFinal = nuevoSup.id;
        }
      }

      // Conservar todos los tags internos de `pagoModalCuenta.nota` y actualizar texto libre + [CONDICIONES_PAGO]
      const reciboExist = extraerReciboPagoCuenta(pagoModalCuenta);
      const facturaExist = extraerFacturaCuenta(pagoModalCuenta);
      const empExist = extraerEmpresaDeNota(pagoModalCuenta.nota);
      const empIdExist = empExist?.id || null;
      const empNameExist = empExist?.name || (empIdExist ? companies.find((co) => co.id === empIdExist)?.name : null);
      const aprobExist = extraerAprobacionCxp(pagoModalCuenta.nota);
      const revContadoExist = extraerRevisionContadoCxp(pagoModalCuenta.nota);

      let notaCompuesta: string | null = pmNotaCuenta.trim() || null;
      notaCompuesta = inyectarEmpresaEnNota(notaCompuesta, empIdExist, empNameExist);
      notaCompuesta = inyectarCondicionesPagoEnNota(notaCompuesta, pmCondiciones.trim() || null);
      notaCompuesta = inyectarFacturaEnCuentaNota(notaCompuesta, facturaExist);
      notaCompuesta = inyectarReciboPagoEnNota(notaCompuesta, reciboExist);
      notaCompuesta = inyectarAprobacionCxpEnNota(notaCompuesta, aprobExist);
      notaCompuesta = inyectarRevisionContadoCxpEnNota(notaCompuesta, revContadoExist);
      notaCompuesta = preservarHistorialYEnvioEnTexto(pagoModalCuenta.nota, notaCompuesta);

      const autorCambio = miPerfil?.full_name || fullName || session?.user?.email || 'Administración';
      const cambiosModalPago = resumirCambiosCabeceraCompra([
        { etiqueta: 'Nota de la cuenta', antes: pagoModalCuenta.notaLimpia, despues: pmNotaCuenta.trim() },
        { etiqueta: 'Condiciones de pago', antes: pagoModalCuenta.condicionesPago, despues: pmCondiciones.trim() },
        { etiqueta: 'Fecha de vencimiento', antes: pagoModalCuenta.fecha_vencimiento, despues: pmVence.trim() || null },
        { etiqueta: 'Proveedor / Beneficiario', antes: pagoModalCuenta.contraparte, despues: pmSupNombre.trim() || pagoModalCuenta.contraparte },
      ]);
      const evEditorPago = {
        tipo: 'condicion_actualizada' as const,
        fecha: nowISO(),
        usuarioNombre: autorCambio,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: 'Métodos, condiciones y datos de pago actualizados en Por Pagar',
        detalle: [
          ...cambiosModalPago,
          pmBankName.trim() || pmAccountNumber.trim() ? `Banco: ${pmBankName.trim()} ${pmAccountNumber.trim()}` : null,
          pmPagoMovilPhone.trim() ? `Pago Móvil: ${pmPagoMovilBank.trim()} ${pmPagoMovilPhone.trim()}` : null,
          pmBinanceId.trim() ? `Binance/Zelle: ${pmBinanceId.trim()}` : null,
        ]
          .filter(Boolean)
          .join(' · ') || 'Actualización de instrucciones de pago',
      };
      notaCompuesta = anexarEventoHistorial(notaCompuesta, evEditorPago);

      const updateCuentaPayload: Record<string, any> = {
        nota: notaCompuesta,
        fecha_vencimiento: pmVence.trim() || null,
        updated_at: nowISO(),
      };
      if (supplierIdFinal && supplierIdFinal !== pagoModalCuenta.supplier_id) {
        updateCuentaPayload.supplier_id = supplierIdFinal;
      }

      const { error: errCta } = await supabase
        .from('cuentas')
        .update(updateCuentaPayload)
        .eq('id', pagoModalCuenta.id);

      if (errCta) {
        toast.error(errCta.message);
        setPmGuardando(false);
        return;
      }

      // Si está vinculada a un requerimiento, sincronizar las condiciones de pago y el evento en observaciones
      const reqIdVinc = pagoModalCuenta.inventory_requirement_id || pagoModalCuenta.traza.reqVinculado?.id;
      if (reqIdVinc) {
        try {
          const { data: reqRows } = await supabase
            .from('inventory_requirements')
            .select('id, observaciones')
            .eq('id', reqIdVinc)
            .limit(1);
          if (reqRows && reqRows[0]) {
            const obsConCond = inyectarCondicionesPagoEnNota(reqRows[0].observaciones, pmCondiciones.trim() || null);
            const obsNueva = anexarEventoHistorial(obsConCond, evEditorPago);
            await supabase
              .from('inventory_requirements')
              .update({ observaciones: obsNueva })
              .eq('id', reqIdVinc);
            refetchRequirements();
          }
        } catch { }
      }

      await Promise.all([refetch(), refetchSuppliers()]);
      setPagoModalCuenta(null);
      toast.success('💳 Métodos y datos de pago guardados correctamente.');
    } finally {
      setPmGuardando(false);
    }
  };

  const inputStyle = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;

  const Quick = ({ label, value, color, sub, onHide }: { label: string; value: number; color: string; sub?: string; onHide?: () => void }) => (
    <View style={{ flex: 1, minWidth: 100, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surfaceAlt }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 4 }}>
        <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', flex: 1 }}>{label}</Text>
        {onHide ? (
          <TouchableOpacity onPress={onHide} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', opacity: 0.7 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={{ color, fontSize: 15, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>{usd(value)}</Text>
      {sub ? <Text style={{ color: colors.muted, fontSize: 10, marginTop: 1 }}>{sub}</Text> : null}
    </View>
  );

  if (loading) return <Screen><SkeletonList /></Screen>;

  return (
    <Screen onRefresh={refetch} refreshing={loading}>
      <ConfigBanner />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, width: '100%' }}>
        <SectionTitle>Cuentas {cfg.label.toLowerCase()}</SectionTitle>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
          {tipo === 'por_pagar' && puedeVerConfigAprobacion ? (
            <TouchableOpacity
              onPress={abrirConfigAprobadorModal}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.brand,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: radius.pill,
                maxWidth: '100%',
                flexShrink: 1,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                ⚙️ Aprobador: {aprobadoresLabel}
              </Text>
            </TouchableOpacity>
          ) : null}
          {/* 📄 Reporte: solo lectura, así que también lo tiene quien no escribe. */}
          {tipo === 'por_pagar' && (nMarcadas > 0 || lista.length > 0) ? (
            <>
              <TouchableOpacity
                onPress={() =>
                  abrirMensajeModal(
                    nMarcadas > 0 ? ordenadas.filter((c) => marcadas.has(c.id)) : lista,
                    'tesoreria',
                  )
                }
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: '#16A34A',
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.pill,
                  maxWidth: '100%',
                  flexShrink: 1,
                }}
              >
                <Text style={{ color: '#15803D', fontWeight: '800', fontSize: 11.5 }}>
                  🧾 Lista Tesorería WS ({nMarcadas > 0 ? nMarcadas : lista.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  abrirMensajeModal(
                    nMarcadas > 0 ? ordenadas.filter((c) => marcadas.has(c.id)) : lista,
                    'decision',
                  )
                }
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.brand,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.pill,
                  maxWidth: '100%',
                  flexShrink: 1,
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                  ⚖️ Resumen ¿Se pagará?
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
          {tipo === 'por_cobrar' ? (
            <TouchableOpacity onPress={abrirGestionAlimentacion} style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>🍽️ Alimentación</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={() => setReporteOpen(true)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>📄 Reporte</Text>
          </TouchableOpacity>
          {canWrite ? (
            <TouchableOpacity onPress={abrirNueva} style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 11.5 }}>+ Nueva</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Totales — ajustados a las empresas seleccionadas y al estado filtrado en Por Pagar */}
      {(tipo !== 'por_pagar' || !ocultasCxpSet.has('kpi_principal') || !ocultasCxpSet.has('kpi_vencido') || !ocultasCxpSet.has('kpi_por_vencer')) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
          {(tipo !== 'por_pagar' || !ocultasCxpSet.has('kpi_principal')) ? (
            <Quick
              label={tot.etiquetaPrincipal}
              value={tot.pendiente}
              color={filtroEstadoCxp === 'pagada' && tipo === 'por_pagar' ? colors.successSoftText : colors.brandText}
              sub={tot.nPrincipal != null ? `${tot.nPrincipal} cuenta(s)` : undefined}
              onHide={tipo === 'por_pagar' ? () => toggleTarjetaVisibleCxp('kpi_principal') : undefined}
            />
          ) : null}
          {(tipo !== 'por_pagar' || !ocultasCxpSet.has('kpi_vencido')) ? (
            <Quick
              label="VENCIDO"
              value={tot.vencido}
              color={colors.dangerSoftText}
              sub={tot.nVencidas ? `${tot.nVencidas} cuenta(s)` : undefined}
              onHide={tipo === 'por_pagar' ? () => toggleTarjetaVisibleCxp('kpi_vencido') : undefined}
            />
          ) : null}
          {(tipo !== 'por_pagar' || !ocultasCxpSet.has('kpi_por_vencer')) ? (
            <Quick
              label={`POR VENCER (${DIAS_POR_VENCER} DÍAS)`}
              value={tot.porVencer}
              color={colors.warningSoftText}
              sub={tot.nPrincipal != null && tot.nPorVencer ? `${tot.nPorVencer} cuenta(s)` : undefined}
              onHide={tipo === 'por_pagar' ? () => toggleTarjetaVisibleCxp('kpi_por_vencer') : undefined}
            />
          ) : null}
        </View>
      ) : null}

      {/* 💱 BOTÓN ENORME GLOBAL: Tasa del día de hoy vs. Tasa de ese día (del requerimiento) */}
      {tipo === 'por_pagar' && tasaBcv ? (
        <TouchableOpacity
          onPress={toggleTasaEseDiaGlobal}
          activeOpacity={0.85}
          style={{
            marginBottom: spacing.sm,
            paddingVertical: 11,
            paddingHorizontal: 14,
            borderRadius: radius.md,
            borderWidth: 2,
            borderColor: usarTasaEseDiaGlobal ? '#F59E0B' : '#10B981',
            backgroundColor: usarTasaEseDiaGlobal ? colors.warningSoftBg : colors.successSoftBg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
            <Text
              style={{
                color: usarTasaEseDiaGlobal ? colors.warningSoftText : colors.successSoftText,
                fontSize: 13,
                fontWeight: '900',
              }}
            >
              {usarTasaEseDiaGlobal
                ? '🟠 VIENDO MONTOS EN BS A LA TASA DE ESE DÍA (FECHA DEL REQUERIMIENTO)'
                : `🟢 REQUERIMIENTOS ACTUALIZADOS A LA TASA BCV DE HOY (Bs ${tasaBcv.toLocaleString('es-VE')} / $)`}
            </Text>
            <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
              {usarTasaEseDiaGlobal
                ? 'Toca este botón si quieres actualizar todos los requerimientos a la tasa BCV del día de hoy.'
                : 'Todos los requerimientos en Por Pagar se actualizan automáticamente a la tasa del día. Toca el botón si quieres la tasa de ese día.'}
            </Text>
          </View>
          <View
            style={{
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: radius.pill,
              backgroundColor: usarTasaEseDiaGlobal ? '#D97706' : '#059669',
              maxWidth: '100%',
              flexShrink: 1,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900', textAlign: 'center' }}>
              {usarTasaEseDiaGlobal
                ? '💱 ACTUALIZAR A LA TASA DEL DÍA DE HOY'
                : '📅 QUIERO LA TASA DE ESE DÍA (DEL REQUERIMIENTO)'}
            </Text>
          </View>
        </TouchableOpacity>
      ) : null}

      {/* 🏢 Filtro por Empresa (una o varias) */}
      <View style={{ marginBottom: spacing.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, paddingHorizontal: spacing.xs, paddingVertical: 4 }}>
          <TouchableOpacity
            onPress={() => setEmpresasOpen((o) => !o)}
            style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1, minWidth: 180 }}
          >
            <Text style={{ fontSize: 14 }}>🏢</Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
              {empresaSel.size === 0
                ? 'EMPRESA: TODAS'
                : `EMPRESAS (${empresaSel.size} seleccionada${empresaSel.size > 1 ? 's' : ''})`}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              {empresasOpen ? '▲ Ocultar lista' : '▼ Filtrar por una o varias'}
            </Text>
          </TouchableOpacity>

          {empresaSel.size > 0 ? (
            <TouchableOpacity
              onPress={() => setEmpresaSel(new Set())}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>✕ Quitar filtros</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Fichas rápidas siempre accesibles y visibles sin recorte en teléfono */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4, paddingHorizontal: 2, width: '100%' }}>
          <TouchableOpacity
            onPress={() => setEmpresaSel(new Set())}
            style={{
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: empresaSel.size === 0 ? colors.brand : colors.border,
              backgroundColor: empresaSel.size === 0 ? colors.brand : colors.surface,
              paddingHorizontal: spacing.sm,
              paddingVertical: 4,
              maxWidth: '100%',
            }}
          >
            <Text style={{ color: empresaSel.size === 0 ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
              Todas ({empresaCounts.reduce((s, e) => s + e.count, 0)})
            </Text>
          </TouchableOpacity>

          {empresaCounts.map((e) => {
            const on = empresaSel.has(e.id);
            return (
              <TouchableOpacity
                key={e.id}
                onPress={() => {
                  setEmpresaSel((prev) => {
                    const next = new Set(prev);
                    if (next.has(e.id)) next.delete(e.id);
                    else next.add(e.id);
                    return next;
                  });
                }}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : colors.surface,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  flexDirection: 'row',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 4,
                  maxWidth: '100%',
                  flexShrink: 1,
                }}
              >
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11, flexShrink: 1 }}>
                  {on ? '✓ ' : ''}{e.name}
                </Text>
                <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 10, fontWeight: '600' }}>
                  · {e.count}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Panel desplegable con buscador de empresas */}
        {empresasOpen ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.xs, paddingTop: spacing.xs }}>
            <TextInput
              value={empresaQ}
              onChangeText={setEmpresaQ}
              placeholder="Buscar empresa por nombre…"
              placeholderTextColor={colors.muted}
              style={[inputStyle, { marginBottom: spacing.xs, paddingVertical: 4, fontSize: 12 }]}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, maxHeight: 180 }}>
              {empresaCounts
                .filter((e) => !empresaQ || matchNorm(norm(empresaQ), e.name))
                .map((e) => {
                  const on = empresaSel.has(e.id);
                  return (
                    <TouchableOpacity
                      key={e.id}
                      onPress={() => {
                        setEmpresaSel((prev) => {
                          const next = new Set(prev);
                          if (next.has(e.id)) next.delete(e.id);
                          else next.add(e.id);
                          return next;
                        });
                      }}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.brand : colors.surface,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 4,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                        {on ? '☑ ' : '☐ '}{e.name}
                      </Text>
                      <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 10 }}>
                        ({e.count} · {usd(e.saldo)})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          </View>
        ) : null}
      </View>

      {/* Tarjetas KPI interactivas por cada filtro prioritario de Por Pagar (monto en USD + cantidad de cuentas + ocultar/mostrar) */}
      {tipo === 'por_pagar' ? (() => {
        const defsFiltro = [
          {
            key: 'todos' as const,
            label: '📋 TODAS PENDIENTES',
            shortLabel: '📋 Todas pendientes',
            activeBorder: colors.brand,
            activeBg: colors.infoSoftBg,
            activeText: colors.brandText,
            amountColor: colors.brandText,
          },
          {
            key: 'esperando_aprobacion' as const,
            label: `👔 ESPERANDO APROBACIÓN: ${aprobadoresLabel.toUpperCase()}`,
            shortLabel: '👔 Esperando Aprobación',
            activeBorder: colors.warningSoftBorder,
            activeBg: colors.warningSoftBg,
            activeText: colors.warningSoftText,
            amountColor: colors.warningSoftText,
          },
          {
            key: 'mayor_mil' as const,
            label: '💰 PAGO > $1,000 USD',
            shortLabel: '💰 Pago > $1,000 USD',
            activeBorder: colors.dangerSoftBorder,
            activeBg: colors.dangerSoftBg,
            activeText: colors.dangerSoftText,
            amountColor: colors.dangerSoftText,
          },
          {
            key: 'esperando_pago' as const,
            label: '⏳ ESPERANDO PAGO',
            shortLabel: '⏳ Esperando Pago',
            activeBorder: colors.infoSoftBorder,
            activeBg: colors.infoSoftBg,
            activeText: colors.infoSoftText,
            amountColor: colors.brandText,
          },
          {
            key: 'vencida' as const,
            label: '🔴 VENCIDAS',
            shortLabel: '🔴 Vencidas',
            activeBorder: colors.danger,
            activeBg: colors.dangerSoftBg,
            activeText: colors.dangerSoftText,
            amountColor: colors.dangerSoftText,
          },
          {
            key: 'prioridad_alta' as const,
            label: '🔺 PRIORIDAD ALTA',
            shortLabel: '🔺 Prioridad Alta',
            activeBorder: colors.dangerSoftBorder,
            activeBg: colors.dangerSoftBg,
            activeText: colors.dangerSoftText,
            amountColor: colors.dangerSoftText,
          },
          {
            key: 'por_revision' as const,
            label: `🔎 PAGADAS — POR REVISIÓN DE ${aprobadoresLabel.toUpperCase()}`,
            shortLabel: `🔎 Pagadas · Por revisión`,
            activeBorder: colors.warningSoftBorder,
            activeBg: colors.warningSoftBg,
            activeText: colors.warningSoftText,
            amountColor: colors.warningSoftText,
          },
          {
            key: 'pagada' as const,
            label: '✅ PAGADAS',
            shortLabel: '✅ Pagadas',
            activeBorder: colors.successSoftBorder,
            activeBg: colors.successSoftBg,
            activeText: colors.successSoftText,
            amountColor: colors.successSoftText,
          },
        ];
        const defsSuperiores: { key: TarjetaConfigurableCxp; shortLabel: string }[] = [
          { key: 'kpi_principal', shortLabel: '📊 Resumen: Total superior' },
          { key: 'kpi_vencido', shortLabel: '📊 Resumen: Vencido superior' },
          { key: 'kpi_por_vencer', shortLabel: `📊 Resumen: Por vencer (${DIAS_POR_VENCER}d)` },
        ];
        const tarjetasVisibles = defsFiltro.filter((d) => !ocultasCxpSet.has(d.key));
        return (
          <View style={{ marginBottom: spacing.xs, width: '100%', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <TouchableOpacity
                onPress={() => setConfigTarjetasOpen((v) => !v)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: configTarjetasOpen || tarjetasOcultasCxp.length > 0 ? colors.brand : colors.border,
                  backgroundColor: configTarjetasOpen ? colors.infoSoftBg : colors.surface,
                }}
              >
                <Text style={{ color: configTarjetasOpen || tarjetasOcultasCxp.length > 0 ? colors.brandText : colors.muted, fontSize: 11, fontWeight: '800' }}>
                  👁️ {tarjetasOcultasCxp.length > 0
                    ? `Tarjetas (${tarjetasOcultasCxp.length} oculta${tarjetasOcultasCxp.length === 1 ? '' : 's'})`
                    : 'Elegir qué tarjetas ver'} {configTarjetasOpen ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>
              {tarjetasOcultasCxp.length > 0 ? (
                <TouchableOpacity
                  onPress={mostrarTodasTarjetasCxp}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    ↺ Mostrar todas las tarjetas
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {configTarjetasOpen ? (
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.xs + 2,
                  gap: 6,
                }}
              >
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
                  Marca las tarjetas que quieras ver en tu pantalla (también puedes ocultar cualquiera tocando su ✕):
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {[...defsFiltro.map((d) => ({ key: d.key as TarjetaConfigurableCxp, shortLabel: d.shortLabel })), ...defsSuperiores].map((opT) => {
                    const visible = !ocultasCxpSet.has(opT.key);
                    return (
                      <TouchableOpacity
                        key={opT.key}
                        onPress={() => toggleTarjetaVisibleCxp(opT.key)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: visible ? colors.brand : colors.border,
                          backgroundColor: visible ? colors.surfaceAlt : colors.surface,
                          opacity: visible ? 1 : 0.65,
                        }}
                      >
                        <Text style={{ color: visible ? colors.text : colors.muted, fontSize: 11, fontWeight: '700' }}>
                          {visible ? '☑️' : '⬜'} {opT.shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {tarjetasVisibles.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 2, width: '100%' }}>
                {tarjetasVisibles.map((item) => {
                  const on = filtroEstadoCxp === item.key;
                  const info = tarjetasFiltroCxp[item.key];
                  return (
                    <TouchableOpacity
                      key={item.key}
                      activeOpacity={0.8}
                      onPress={() => {
                        const next = on && item.key !== 'todos' ? 'todos' : item.key;
                        setFiltroEstadoCxp(next);
                        if (next === 'pagada' || next === 'por_revision') setVerPagadas(true);
                      }}
                      style={{
                        flexGrow: 1,
                        flexBasis: 155,
                        minWidth: 145,
                        borderRadius: radius.md,
                        borderWidth: on ? 2 : 1,
                        borderColor: on ? item.activeBorder : colors.border,
                        backgroundColor: on ? item.activeBg : colors.surfaceAlt,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 4 }}>
                        <Text
                          numberOfLines={2}
                          style={{
                            color: on ? item.activeText : colors.muted,
                            fontWeight: '800',
                            fontSize: 10.5,
                            flex: 1,
                          }}
                        >
                          {item.label}
                        </Text>
                        <TouchableOpacity
                          onPress={(e: any) => {
                            e?.stopPropagation?.();
                            toggleTarjetaVisibleCxp(item.key);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text style={{ color: on ? item.activeText : colors.muted, fontSize: 11, fontWeight: '800', opacity: 0.7 }}>
                            ✕
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Text
                        style={{
                          color: item.amountColor,
                          fontSize: 15,
                          fontWeight: '900',
                          marginTop: 3,
                          fontVariant: ['tabular-nums'] as any,
                        }}
                      >
                        {usd(info.totalUsd)}
                      </Text>
                      <Text
                        style={{
                          color: on ? item.activeText : colors.muted,
                          fontSize: 10,
                          fontWeight: on ? '800' : '600',
                          marginTop: 1,
                        }}
                      >
                        {info.count} cuenta(s){on ? ' · ✓ Activo' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>
        );
      })() : null}

      {/* 📊 Apartado visual del Monto Total Aprobado por Día (US$ y Bs.) — siempre accesible en Por Pagar */}
      {tipo === 'por_pagar' ? (() => {
        const diaObjetivo = fechaResumenAprob || hoyCaracas;
        const resDia = calcularResumenDiarioAprobacionesCxp(porEmpresasLista as any, diaObjetivo);
        const totalBsDia = Math.round(
          porEmpresasLista.reduce((acc, c) => {
            if (!c || c.situacion === 'anulada') return acc;
            const tieneAp =
              c.aprobacionInfo?.estado === 'aprobado' ||
              c.revisionContadoInfo?.estado === 'revisado' ||
              (!c.aprobacionInfo && Boolean((c.traza as any)?.aprobadoGerenciaEl || (c.traza?.reqVinculado as any)?.approved_at));
            if (!tieneAp) return acc;
            if (fechaAprobacionSoloDiaDe(c) !== diaObjetivo) return acc;
            const b = bsDe(c);
            if (b.montoBs > 0) return acc + b.montoBs;
            const mUsd = Number(c.monto) > 0 ? Number(c.monto) : Number(c.saldo) || 0;
            return acc + (tasaBcv && tasaBcv > 0 ? mUsd * tasaBcv : 0);
          }, 0) * 100,
        ) / 100;
        const filtroDiaActivo =
          modoFechaCxp === 'dia' &&
          campoFechaCxp === 'aprobacion' &&
          fechaDesdeCxp === diaObjetivo;
        const diasChips = resDia.diasConAprobaciones.slice(0, 5);
        const incluyeHoyEnChips = diasChips.some((d) => d.fecha === hoyCaracas);
        return (
          <View
            style={{
              backgroundColor: colors.surface,
              borderWidth: 1.5,
              borderColor: resDia.totalCount > 0 ? colors.successSoftBorder : colors.border,
              borderRadius: radius.md,
              padding: spacing.sm,
              marginBottom: spacing.xs,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 210 }}>
                <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '900', letterSpacing: 0.3 }}>
                  ✅ MONTO TOTAL APROBADO POR DÍA · {aprobadoresLabel.toUpperCase()}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
                  {diaObjetivo === hoyCaracas ? `Hoy (${resDia.etiquetaFecha})` : `Fecha seleccionada: ${resDia.etiquetaFecha}`} · No descuenta las compras pagadas después
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  selectable
                  style={{
                    color: resDia.totalUsd > 0 ? colors.successSoftText : colors.muted,
                    fontSize: 19,
                    fontWeight: '900',
                    fontVariant: ['tabular-nums'] as any,
                  }}
                >
                  {usd(resDia.totalUsd)} USD
                </Text>
                {(totalBsDia > 0 || (tasaBcv && tasaBcv > 0)) ? (
                  <Text
                    selectable
                    style={{
                      color: colors.brandText,
                      fontSize: 12,
                      fontWeight: '800',
                      fontVariant: ['tabular-nums'] as any,
                    }}
                  >
                    ≈ {fmtBs(totalBsDia > 0 ? totalBsDia : Math.round(resDia.totalUsd * (tasaBcv || 0) * 100) / 100)}
                  </Text>
                ) : null}
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700' }}>
                  {resDia.totalCount} {resDia.totalCount === 1 ? 'compra aprobada' : 'compras aprobadas'}
                  {resDia.yaPagadasCount > 0 ? ` (${resDia.yaPagadasCount} ya pagada${resDia.yaPagadasCount === 1 ? '' : 's'})` : ''}
                </Text>
              </View>
            </View>

            {(resDia.aprobadasPreviasCount > 0 && resDia.revisadasContadoCount > 0) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder }}>
                  <Text style={{ color: colors.infoSoftText, fontSize: 10.5, fontWeight: '800' }}>
                    👔 Autorizadas antes de pago: {resDia.aprobadasPreviasCount} · {usd(resDia.aprobadasPreviasUsd)}
                  </Text>
                </View>
                <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}>
                  <Text style={{ color: colors.warningSoftText, fontSize: 10.5, fontWeight: '800' }}>
                    🔎 Contado revisadas post-pago: {resDia.revisadasContadoCount} · {usd(resDia.revisadasContadoUsd)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flex: 1, minWidth: 220 }}>
                {!incluyeHoyEnChips ? (
                  <TouchableOpacity
                    onPress={() => setFechaResumenAprob(hoyCaracas)}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: diaObjetivo === hoyCaracas ? colors.brand : colors.border,
                      backgroundColor: diaObjetivo === hoyCaracas ? colors.brand : colors.surfaceAlt,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ color: diaObjetivo === hoyCaracas ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '800' }}>
                      Hoy ($0.00)
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {diasChips.map((g) => {
                  const sel = g.fecha === diaObjetivo;
                  const esHoy = g.fecha === hoyCaracas;
                  return (
                    <TouchableOpacity
                      key={`ap-dia-${g.fecha}`}
                      onPress={() => setFechaResumenAprob(g.fecha)}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: sel ? colors.brand : colors.border,
                        backgroundColor: sel ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                      }}
                    >
                      <Text style={{ color: sel ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '800' }}>
                        {esHoy ? `Hoy (${g.etiqueta})` : g.etiqueta} · {g.count} · {usd(g.totalUsd)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <View style={{ minWidth: 145 }}>
                  <DateField
                    value={diaObjetivo}
                    onChange={(v) => { if (v) setFechaResumenAprob(v); }}
                    placeholder="Elegir fecha…"
                  />
                </View>
              </View>

              {resDia.totalCount > 0 || filtroDiaActivo ? (
                <TouchableOpacity
                  onPress={() => {
                    if (filtroDiaActivo) {
                      setModoFechaCxp('todas');
                      setFechaDesdeCxp('');
                      setFechaHastaCxp('');
                    } else {
                      setModoFechaCxp('dia');
                      setCampoFechaCxp('aprobacion');
                      setFechaDesdeCxp(diaObjetivo);
                      setFiltroEstadoCxp('todos');
                      setVerPagadas(true);
                    }
                  }}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: filtroDiaActivo ? colors.danger : colors.successSoftBorder,
                    backgroundColor: filtroDiaActivo ? colors.surface : colors.successSoftBg,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ color: filtroDiaActivo ? colors.danger : colors.successSoftText, fontSize: 11.5, fontWeight: '900' }}>
                    {filtroDiaActivo
                      ? '✕ Quitar filtro del día aprobado'
                      : `🔍 Ver las ${resDia.totalCount} aprobada${resDia.totalCount === 1 ? '' : 's'} de este día`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        );
      })() : null}

      {/* Resumen interactivo por Fecha de Aprobación cuando está activo "Esperando Pago" o el filtro por aprobación */}
      {tipo === 'por_pagar' && (filtroEstadoCxp === 'esperando_pago' || campoFechaCxp === 'aprobacion') ? (() => {
        const gruposAprob = agruparCuentasPorFechaAprobacion(lista);
        if (gruposAprob.length === 0) return null;
        return (
          <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs + 2, marginBottom: spacing.xs, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                ✅ RESUMEN POR FECHA DE APROBACIÓN (toca un día para filtrar):
              </Text>
              {(modoFechaCxp !== 'todas' && campoFechaCxp === 'aprobacion') ? (
                <TouchableOpacity
                  onPress={() => { setModoFechaCxp('todas'); setFechaDesdeCxp(''); setFechaHastaCxp(''); }}
                  style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger }}
                >
                  <Text style={{ color: colors.danger, fontSize: 10.5, fontWeight: '800' }}>✕ Ver todos los días</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {gruposAprob.map((g) => {
                const esSinFecha = g.fecha === SIN_FECHA_APROBACION;
                const on = !esSinFecha && modoFechaCxp === 'dia' && campoFechaCxp === 'aprobacion' && fechaDesdeCxp === g.fecha;
                return (
                  <TouchableOpacity
                    key={g.fecha}
                    disabled={esSinFecha}
                    onPress={() => {
                      if (esSinFecha) return;
                      if (on) {
                        setModoFechaCxp('todas');
                        setFechaDesdeCxp('');
                        setFechaHastaCxp('');
                      } else {
                        setModoFechaCxp('dia');
                        setCampoFechaCxp('aprobacion');
                        setFechaDesdeCxp(g.fecha);
                      }
                    }}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surfaceAlt,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      opacity: esSinFecha ? 0.7 : 1,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '800' }}>
                      📅 {g.etiqueta} · {g.count} cta(s) · {usd(g.totalUsd)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      })() : null}

      {/* 💱 Filtro rápido por moneda real de pago (Bs / USDT / Efectivo $ / Zelle / Mixto / Por definir) */}
      {tipo === 'por_pagar' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs, width: '100%' }}>
          {([
            ['todas', '💱 Todas monedas'],
            ['BS', '🇻🇪 Bs'],
            ['USDT', '🪙 USDT'],
            ['USD_EFECTIVO', '💵 Efectivo $'],
            ['ZELLE', '💸 Zelle'],
            ['MIXTO', '🔀 Mixto'],
            ['POR_DEFINIR', '📌 Por definir'],
          ] as const).map(([k, lbl]) => {
            const on = monedaFiltroCxp === k;
            return (
              <TouchableOpacity
                key={`monf-${k}`}
                onPress={() => setMonedaFiltroCxp(k)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? '#0284C7' : colors.border,
                  backgroundColor: on ? '#0284C7' : colors.surface,
                }}
              >
                <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {/* 📅 Filtro por Fecha Específica o Rango de Fechas (Solicitud / Marcado para Por Pagar) */}
      <View
        style={{
          marginBottom: spacing.xs,
          backgroundColor: colors.surfaceAlt,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.xs,
          gap: 6,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
            📅 Filtrar por Fecha:
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: '100%', flexShrink: 1 }}>
            {(
              [
                ['todas', 'Todas las fechas'],
                ['dia', '📆 Fecha específica'],
                ['rango', '🗓️ Rango (Desde — Hasta)'],
              ] as const
            ).map(([k, lbl]) => {
              const on = modoFechaCxp === k;
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => {
                    setModoFechaCxp(k);
                    if (k === 'todas') {
                      setFechaDesdeCxp('');
                      setFechaHastaCxp('');
                    } else if (k === 'dia' && !fechaDesdeCxp) {
                      setFechaDesdeCxp(hoy);
                    }
                  }}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? colors.brand : colors.border,
                    backgroundColor: on ? colors.brand : colors.surface,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    maxWidth: '100%',
                  }}
                >
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11 }}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => {
                setModoFechaCxp('dia');
                setFechaDesdeCxp(hoy);
                setFechaHastaCxp(hoy);
              }}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: modoFechaCxp === 'dia' && fechaDesdeCxp === hoy ? colors.brand : colors.border,
                backgroundColor: colors.surface,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>Hoy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const ayer = masDias(hoy, -1);
                setModoFechaCxp('dia');
                setFechaDesdeCxp(ayer);
                setFechaHastaCxp(ayer);
              }}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Ayer</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setModoFechaCxp('rango');
                setFechaDesdeCxp(masDias(hoy, -7));
                setFechaHastaCxp(hoy);
              }}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Últimos 7 días</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setModoFechaCxp('rango');
                setFechaDesdeCxp(`${hoy.slice(0, 8)}01`);
                setFechaHastaCxp(hoy);
              }}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Este mes</Text>
            </TouchableOpacity>
            {modoFechaCxp !== 'todas' ? (
              <TouchableOpacity
                onPress={() => {
                  setModoFechaCxp('todas');
                  setFechaDesdeCxp('');
                  setFechaHastaCxp('');
                }}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.danger,
                  backgroundColor: colors.surface,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>✕ Limpiar fecha</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {modoFechaCxp !== 'todas' ? (
          <View style={{ gap: 6, marginTop: 2 }}>
            {tipo === 'por_pagar' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Filtrar por:</Text>
                {(
                  [
                    ['cualquiera', 'Cualquiera (Aprob., Envío o Solicitud)'],
                    ['aprobacion', '✅ Fecha de aprobación'],
                    ['envio', '📤 Fecha marcado para Por Pagar'],
                    ['solicitud', '📝 Fecha de solicitud / emisión'],
                  ] as const
                ).map(([ck, clbl]) => {
                  const on = campoFechaCxp === ck;
                  return (
                    <TouchableOpacity
                      key={ck}
                      onPress={() => setCampoFechaCxp(ck)}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.infoSoftBg : colors.surface,
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: on ? '800' : '600', fontSize: 11 }}>
                        {clbl}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {modoFechaCxp === 'dia' ? (
              <View style={{ maxWidth: 260 }}>
                <DateField
                  label="Fecha específica"
                  value={fechaDesdeCxp}
                  onChange={(v) => {
                    setFechaDesdeCxp(v);
                    setFechaHastaCxp(v);
                  }}
                />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                <View style={{ flex: 1, minWidth: 145 }}>
                  <DateField label="Desde" value={fechaDesdeCxp} onChange={setFechaDesdeCxp} />
                </View>
                <View style={{ flex: 1, minWidth: 145 }}>
                  <DateField label="Hasta" value={fechaHastaCxp} onChange={setFechaHastaCxp} />
                </View>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {/* Buscador (con debounce de 180 ms para respuesta instantánea al escribir) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.xs }}>
        <TextInput
          value={qInput}
          onChangeText={setQInput}
          placeholder="Buscar por código OC / REQ / CXP, contraparte, concepto, solicitante, máquina/placa, factura o nota…"
          placeholderTextColor={colors.muted}
          style={[inputStyle, { flex: 1 }]}
        />
        {qInput.length > 0 ? (
          <TouchableOpacity
            onPress={() => { setQInput(''); setQ(''); }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 9,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surfaceAlt,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 🧾 Categorización por factura subida (aplica en Por pagar y Por cobrar) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs, width: '100%' }}>
        {([
          ['todas', `🧾 Todas (${facturaCounts.total})`],
          ['con_factura', `✅ Con factura (${facturaCounts.conFactura})`],
          ['sin_factura', `⚠️ Sin factura (${facturaCounts.sinFactura})`],
          ['sin_factura_justificada', `🚫 Sin factura justificada (${facturaCounts.sinFacturaJustificada})`],
        ] as const).map(([k, lbl]) => {
          const on = filtroFactura === k;
          const activeBg = k === 'con_factura'
            ? '#15803D'
            : k === 'sin_factura'
              ? '#B45309'
              : k === 'sin_factura_justificada'
                ? '#475569'
                : colors.brand;
          return (
            <TouchableOpacity
              key={`facf-${k}`}
              onPress={() => setFiltroFactura(k)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? activeBg : colors.border,
                backgroundColor: on ? activeBg : colors.surface,
              }}
            >
              <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>{lbl}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 👤 Filtro por Persona / Aliado / Cliente en Por Cobrar */}
      {tipo === 'por_cobrar' && contraparteCountsCxc.length > 0 ? (
        <View style={{ marginBottom: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <TouchableOpacity
              onPress={() => setContraparteFiltroOpen((v) => !v)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: contraparteSelCxc.size > 0 ? colors.brand : colors.border,
                backgroundColor: contraparteSelCxc.size > 0 ? colors.infoSoftBg : colors.surfaceAlt,
              }}
            >
              <Text style={{ color: contraparteSelCxc.size > 0 ? colors.brandText : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                👤 {contraparteSelCxc.size === 0 ? `Personas / Aliados / Clientes (${contraparteCountsCxc.length})` : `Filtrando ${contraparteSelCxc.size} cliente(s)`} {contraparteFiltroOpen ? '▲' : '▼'}
              </Text>
            </TouchableOpacity>
            {contraparteSelCxc.size > 0 ? (
              <TouchableOpacity
                onPress={() => setContraparteSelCxc(new Set())}
                style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>✕ Quitar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {contraparteFiltroOpen ? (
            <Card style={{ marginTop: 6 }}>
              <TextInput
                value={contraparteFiltroQ}
                onChangeText={setContraparteFiltroQ}
                placeholder="🔎 Buscar empresa, persona o aliado…"
                placeholderTextColor={colors.muted}
                style={[inputStyle, { marginBottom: 6 }]}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setContraparteSelCxc(new Set())}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: contraparteSelCxc.size === 0 ? colors.brand : colors.border, backgroundColor: contraparteSelCxc.size === 0 ? colors.brand : colors.surface }}
                >
                  <Text style={{ color: contraparteSelCxc.size === 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>Todas</Text>
                </TouchableOpacity>
                {contraparteCountsCxc
                  .filter((it) => !contraparteFiltroQ.trim() || norm(it.nombre).includes(norm(contraparteFiltroQ)))
                  .map((it) => {
                    const k = norm(it.nombre);
                    const on = contraparteSelCxc.has(k);
                    return (
                      <TouchableOpacity
                        key={`ccxc-${k}`}
                        onPress={() =>
                          setContraparteSelCxc((prev) => {
                            const next = new Set(prev);
                            if (next.has(k)) next.delete(k);
                            else next.add(k);
                            return next;
                          })
                        }
                        style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt }}
                      >
                        <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                          {it.nombre} ({it.count}){it.saldo > 0 ? ` · ${usd(it.saldo)}` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </Card>
          ) : null}
        </View>
      ) : null}

      {/* 🍽️ Filtro de origen en Por Cobrar (Alimentación / Con descuento) */}
      {tipo === 'por_cobrar' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs, width: '100%' }}>
          {([
            ['todas', `📋 Todas (${origenCxcCounts.todas})`],
            ['alimentacion', `🍽️ Alimentación (${origenCxcCounts.alimentacion})`],
            ['con_descuento', `🏷️ Con descuento (${origenCxcCounts.conDescuento})`],
          ] as const).map(([k, lbl]) => {
            const on = filtroOrigenCxc === k;
            const activeBg = k === 'alimentacion' ? '#0369A1' : k === 'con_descuento' ? '#7C3AED' : colors.brand;
            return (
              <TouchableOpacity
                key={`origcxc-${k}`}
                onPress={() => setFiltroOrigenCxc(k)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? activeBg : colors.border,
                  backgroundColor: on ? activeBg : colors.surface,
                }}
              >
                <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      <TouchableOpacity onPress={() => setVerPagadas((v) => !v)} style={{ alignSelf: 'flex-start', marginBottom: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: verPagadas ? colors.brand : colors.border, backgroundColor: verPagadas ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
        <Text style={{ color: verPagadas ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
          {verPagadas ? '✓ Mostrando pagadas y anuladas' : 'Mostrar también pagadas y anuladas'}
        </Text>
      </TouchableOpacity>

      {/* ☑ Marcas para el reporte y aprobación en lote: por id, sobreviven a filtrar y buscar. */}
      {lista.length > 0 || nMarcadas > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
          <TouchableOpacity
            onPress={() => setMarcadas((prev) => { const n = new Set(prev); lista.forEach((c) => n.add(c.id)); return n; })}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>☑ Marcar todas (de la lista)</Text>
          </TouchableOpacity>
          {nMarcadas > 0 ? (
            <TouchableOpacity
              onPress={() => setMarcadas(new Set())}
              style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>☐ Quitar marcas</Text>
            </TouchableOpacity>
          ) : null}
          {modoVista === 'actual' && lista.length > 0 ? (
            <>
              <TouchableOpacity
                onPress={() =>
                  setTarjetasAbiertasIds((prev) => {
                    const next = new Set(prev);
                    lista.forEach((c) => next.add(c.id));
                    return next;
                  })
                }
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.brand,
                  backgroundColor: colors.surfaceAlt,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>
                  ▾ Desplegar todas ({lista.length})
                </Text>
              </TouchableOpacity>
              {tarjetasAbiertasIds.size > 0 ? (
                <TouchableOpacity
                  onPress={() => setTarjetasAbiertasIds(new Set())}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceAlt,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11 }}>
                    ▴ Plegar todas
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : null}
          {tipo === 'por_pagar' && filtroEstadoCxp === 'por_revision' && lista.length > 0 && puedeAprobarPagos ? (
            <TouchableOpacity
              onPress={() => autorizarPagoLote(lista.filter((c) => c.situacion === 'pagada' && Boolean(c.requiereAprobacionPendiente)))}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: colors.successSoftBorder,
                backgroundColor: colors.successSoftBg,
                paddingHorizontal: spacing.md,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.successSoftText, fontWeight: '900', fontSize: 11 }}>
                ✅ Marcar todas como revisadas ({lista.filter((c) => c.situacion === 'pagada' && Boolean(c.requiereAprobacionPendiente)).length})
              </Text>
            </TouchableOpacity>
          ) : null}
          {tipo === 'por_pagar' && nMarcadas > 0 && puedeAprobarPagos ? (
            (() => {
              const pendientesAprob = ordenadas.filter(
                (c) =>
                  marcadas.has(c.id) &&
                  c.situacion !== 'anulada' &&
                  ((c.situacion !== 'pagada' && c.aprobacionEstado === 'esperando_aprobacion') ||
                    (c.situacion === 'pagada' && Boolean(c.requiereAprobacionPendiente))),
              );
              if (pendientesAprob.length === 0) return null;
              const todasSonRevContado = pendientesAprob.every((c) => c.situacion === 'pagada');
              return (
                <TouchableOpacity
                  onPress={() => autorizarPagoLote(pendientesAprob)}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: colors.successSoftBorder,
                    backgroundColor: colors.successSoftBg,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ color: colors.successSoftText, fontWeight: '900', fontSize: 11 }}>
                    {todasSonRevContado
                      ? `✅ Marcar revisadas (${pendientesAprob.length})`
                      : `👔 Autorizar marcadas (${pendientesAprob.length})`}
                  </Text>
                </TouchableOpacity>
              );
            })()
          ) : null}
          {tipo === 'por_pagar' && nMarcadas > 0 ? (
            <>
              <TouchableOpacity
                onPress={() => abrirMensajeModal(ordenadas.filter((c) => marcadas.has(c.id)), 'ficha')}
                style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: '#16A34A', backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: 4 }}
              >
                <Text style={{ color: '#15803D', fontWeight: '900', fontSize: 11 }}>📲 Mensaje / PDF de marcadas ({nMarcadas})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => abrirMensajeModal(ordenadas.filter((c) => marcadas.has(c.id)), 'tesoreria')}
                style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: 4 }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 11 }}>🧾 Lista Tesorería ({nMarcadas})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => abrirMensajeModal(ordenadas.filter((c) => marcadas.has(c.id)), 'decision')}
                style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.warningSoftBorder, backgroundColor: colors.warningSoftBg, paddingHorizontal: spacing.md, paddingVertical: 4 }}
              >
                <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 11 }}>⚖️ ¿Se pagará? ({nMarcadas})</Text>
              </TouchableOpacity>
              {tipo === 'por_pagar' && puedeOperarCxp ? (() => {
                const sinFacMarcadas = ordenadas.filter((c) => marcadas.has(c.id) && !c.tieneFacturaSubida);
                if (!sinFacMarcadas.length) return null;
                return (
                  <TouchableOpacity
                    onPress={() => abrirMarcarSinFactura(sinFacMarcadas)}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: '#64748B', backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: 4 }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 11 }}>🚫 Sin factura lote ({sinFacMarcadas.length})</Text>
                  </TouchableOpacity>
                );
              })() : null}
            </>
          ) : null}
          <Text style={{ color: nMarcadas > 0 ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 12 }}>
            {nMarcadas} marcada{nMarcadas === 1 ? '' : 's'}{nMarcadasFuera > 0 ? ` (${nMarcadasFuera} fuera de la lista de ahora)` : ''}
          </Text>
        </View>
      ) : null}

      {/* Selector de vista (Actual / Kanban / Lista) */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
        <FiltrosAnalistaSolicitanteBar
        listaBase={listaBaseFiltrosResp}
        analistaSel={cxpAnalistaSel}
        onChangeAnalista={setCxpAnalistaSel}
        solicitanteSel={cxpSolicitanteSel}
        onChangeSolicitante={setCxpSolicitanteSel}
      />
      <ComprasViewToggle
          value={modoVista}
          onChange={setModoVista}
          permitidos={permitidosVistaCuentas}
        />
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>
          {lista.length} {lista.length === 1 ? 'cuenta' : 'cuentas'}
        </Text>
      </View>

      {lista.length === 0 ? (
        <EmptyState
          title={q ? 'Sin resultados' : `Sin cuentas ${cfg.label.toLowerCase()}`}
          subtitle={q ? 'Prueba con otro texto.' : (tipo === 'por_pagar' ? 'Registra lo que la empresa le debe a sus proveedores.' : 'Registra lo que le deben a la empresa.')}
        />
      ) : (() => {
        const renderTarjetaCuenta = (c: (typeof lista)[number], forzarExpandida = false) => {
          const st = SIT_INFO[c.situacion];
          const dias = c.fecha_vencimiento ? diasEntre(hoy, c.fecha_vencimiento) : null;
          const vencida = c.situacion === 'vencida';
          const abiertas = c.situacion !== 'pagada' && c.situacion !== 'anulada';
          const aplicaCotCxp = aplicaComparativaCotizacionesCxp(c);
          const cotsCuentaCard = aplicaCotCxp ? obtenerCotizacionesCuentaCxp(c) : [];
          const puedeEditarCotCxp = aplicaCotCxp ? puedeGestionarCotizacionesCuentaCxp(c) : false;
          return (
            <ExpandableCard
              key={c.id}
              open={forzarExpandida || tarjetasAbiertasIds.has(c.id)}
              onToggle={() => { if (!forzarExpandida) toggleTarjetaCuenta(c.id); }}
              // Marca visual de lo VENCIDO: borde rojo grueso a la izquierda —
              // se ve de un vistazo sin tener que leer el badge.
              style={vencida ? { borderLeftWidth: 4, borderLeftColor: colors.danger } : undefined}
              summary={
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
                    {/* ☐/☑ Marca para el reporte: el toque se queda en la casilla, no abre la tarjeta. */}
                    <TouchableOpacity
                      onPress={() => alternarMarca(c.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: marcadas.has(c.id) }}
                      accessibilityLabel={`Marcar la cuenta de ${c.contraparte} para el reporte`}
                    >
                      <Text style={{ fontSize: 18, color: marcadas.has(c.id) ? colors.brandText : colors.muted }}>{marcadas.has(c.id) ? '☑' : '☐'}</Text>
                    </TouchableOpacity>
                    <Text style={{ fontWeight: '800', fontSize: 15, color: colors.brandText, flex: 1, minWidth: 130 }} numberOfLines={1}>{c.contraparte}</Text>
                    {c.prioridad ? <Pill label={PRIORIDAD_INFO[c.prioridad as Prioridad].label} {...toneSoft(colors, PRIORIDAD_INFO[c.prioridad as Prioridad].tone)} /> : null}
                    {tipo === 'por_pagar' && c.pagoResuelto ? (
                      <Pill label={`${c.pagoResuelto.monedaIcono} ${c.pagoResuelto.monedaLabel}`} {...toneSoft(colors, c.pagoResuelto.monedaReal === 'POR_DEFINIR' ? 'warning' : 'info')} />
                    ) : null}
                    {tipo === 'por_pagar' && c.traza?.almacenTexto ? (
                      <Pill label={c.traza.almacenTexto} {...toneSoft(colors, c.traza.almacenEstado === 'pendiente_entrega' ? 'warning' : 'success')} />
                    ) : null}
                    {tipo === 'por_pagar' && c.esMayorAMil ? (
                      <Pill label="💰 Pago > $1,000 USD" {...toneSoft(colors, 'danger')} />
                    ) : null}
                    <Pill label={st.label} {...toneSoft(colors, st.tone)} />
                  </View>
                  {/* Estado gerencial de aprobación o espera de pago (solo en Por Pagar cuando sigue abierta o pagada sin aprobación previa) */}
                  {tipo === 'por_pagar' && !abiertas && c.situacion === 'pagada' && c.requiereAprobacionPendiente ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 4, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: radius.sm,
                          backgroundColor: colors.warningSoftBg,
                          borderWidth: 1,
                          borderColor: colors.warningSoftBorder,
                          maxWidth: '100%',
                          flexShrink: 1,
                        }}
                      >
                        <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                          {c.revisionContadoInfo
                            ? `⚡ Compra de contado pagada · Por revisión de ${aprobadoresLabel}`
                            : `⚠️ Pagada sin aprobación previa · Pendiente de ${aprobadoresLabel}`}
                        </Text>
                      </View>
                      {puedeAprobarPagos ? (
                        <TouchableOpacity
                          onPress={() => autorizarPagoCuenta(c)}
                          style={{
                            backgroundColor: colors.successSoftBg,
                            borderWidth: 1,
                            borderColor: colors.successSoftBorder,
                            borderRadius: radius.pill,
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            maxWidth: '100%',
                            flexShrink: 1,
                          }}
                        >
                          <Text style={{ color: colors.successSoftText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                            {c.revisionContadoInfo ? '✅ Marcar revisada' : '👔 Regularizar Aprobación'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                  {tipo === 'por_pagar' && abiertas ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 4, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                      {c.aprobacionEstado === 'esperando_aprobacion' ? (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: radius.sm,
                            backgroundColor: colors.warningSoftBg,
                            borderWidth: 1,
                            borderColor: colors.warningSoftBorder,
                            maxWidth: '100%',
                            flexShrink: 1,
                          }}
                        >
                          <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                            👔 Esperando Aprobación de {aprobadoresLabel}
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: radius.sm,
                            backgroundColor: colors.infoSoftBg,
                            borderWidth: 1,
                            borderColor: colors.infoSoftBorder,
                            maxWidth: '100%',
                            flexShrink: 1,
                          }}
                        >
                          <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                            ⏳ Esperando Pago
                            {autorAprobadoCxp(c.aprobacionInfo) ? ` · ✅ Autorizado por ${autorAprobadoCxp(c.aprobacionInfo)}` : ''}
                            {fechaAprobadaCxp(c.aprobacionInfo) ? ` · 📅 ${fmtFechaAprobacionLegible(fechaAprobadaCxp(c.aprobacionInfo))}` : ''}
                          </Text>
                        </View>
                      )}
                      {c.aprobacionEstado === 'esperando_aprobacion' && puedeAprobarPagos ? (
                        <TouchableOpacity
                          onPress={() => autorizarPagoCuenta(c)}
                          style={{
                            backgroundColor: colors.successSoftBg,
                            borderWidth: 1,
                            borderColor: colors.successSoftBorder,
                            borderRadius: radius.pill,
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            maxWidth: '100%',
                            flexShrink: 1,
                          }}
                        >
                          <Text style={{ color: colors.successSoftText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                            👔 Autorizar Pago
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                  {/* 📝 Por qué no se ha pagado (04-nov-2026): visible sin abrir la tarjeta; la escribe cualquiera que vea Por Pagar. */}
                  {tipo === 'por_pagar' ? (
                    <NotasEsperaCuenta
                      cuentaId={c.id}
                      notas={notasEsperaPorCuenta.get(c.id) ?? []}
                      abierta={abiertas}
                      miId={uid}
                      puedeAnularTodas={canWrite}
                      onCambio={refetchNotasEspera}
                    />
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 3 }}>
                    <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>
                        🏢 {c.empresaNombre}
                      </Text>
                    </View>
                    {tipo === 'por_pagar' && (c.ocCode || c.traza?.reqCode || c.code) ? (
                      <>
                        {c.ocCode ? (
                          <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 }}>
                            <Text style={{ color: colors.infoSoftText, fontSize: 10, fontWeight: '900' }}>
                              🧾 {c.ocCode}
                            </Text>
                          </View>
                        ) : !c.traza?.reqCode && c.code ? (
                          <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 }}>
                            <Text style={{ color: colors.infoSoftText, fontSize: 10, fontWeight: '900' }}>
                              🧾 {c.code}
                            </Text>
                          </View>
                        ) : null}
                        {c.traza?.reqCode && c.traza.reqCode.toUpperCase() !== (c.ocCode || '').toUpperCase() ? (
                          <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 }}>
                            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>
                              {c.ocCode ? `Ref: ${c.traza.reqCode}` : `🔗 ${c.traza.reqCode}`}
                            </Text>
                          </View>
                        ) : !c.ocCode && !c.traza?.reqCode && c.code && c.documento && c.documento.trim().toUpperCase() !== c.code.trim().toUpperCase() ? (
                          <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1 }}>
                            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>
                              Ref: {c.documento.trim()}
                            </Text>
                          </View>
                        ) : null}
                      </>
                    ) : null}
                    {aplicaCotCxp ? (
                      <PillEstadoCotizaciones
                        cotizaciones={cotsCuentaCard}
                        rateBcv={tasaBcv || 0}
                        compact
                        onPress={() => setCotizacionesCuentaCxp(c)}
                      />
                    ) : null}
                    <TouchableOpacity
                      onPress={(e) => {
                        e?.stopPropagation?.();
                        if (c.tieneFacturaSubida) {
                          const archs = resolverArchivosFacturaCuenta(c);
                          if (archs[0]?.url) abrirVisor(archs[0].url, archs[0].nombre || 'Factura', archs[0].tipo);
                        } else if (tipo === 'por_pagar' && puedeOperarCxp) {
                          abrirSubirFactura(c);
                        }
                      }}
                      activeOpacity={c.tieneFacturaSubida || (tipo === 'por_pagar' && puedeOperarCxp) ? 0.7 : 1}
                      style={{
                        backgroundColor: c.tieneFacturaSubida
                          ? colors.successSoftBg
                          : c.sinFacturaJustificada
                            ? colors.surfaceAlt
                            : colors.warningSoftBg,
                        borderWidth: 1,
                        borderColor: c.tieneFacturaSubida
                          ? colors.successSoftBorder
                          : c.sinFacturaJustificada
                            ? '#64748B'
                            : colors.warningSoftBorder,
                        borderRadius: radius.pill,
                        paddingHorizontal: 7,
                        paddingVertical: 1.5,
                      }}
                    >
                      <Text
                        style={{
                          color: c.tieneFacturaSubida
                            ? colors.successSoftText
                            : c.sinFacturaJustificada
                              ? colors.text
                              : colors.warningSoftText,
                          fontSize: 10,
                          fontWeight: '800',
                        }}
                      >
                        {c.tieneFacturaSubida
                          ? `🧾 Ver factura${(c.facturasSubidasCount ?? 0) > 1 ? ` (${c.facturasSubidasCount})` : ''}`
                          : c.sinFacturaJustificada
                            ? '🚫 Sin factura (justificada)'
                            : tipo === 'por_pagar' && puedeOperarCxp
                              ? '⚠️ Sin factura · Subir'
                              : '⚠️ Sin factura'}
                      </Text>
                    </TouchableOpacity>
                    {(() => {
                      const recResumen = extraerReciboPagoCuenta(c);
                      if (!recResumen?.url) return null;
                      return (
                        <TouchableOpacity
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            if (recResumen.url) abrirVisor(recResumen.url, recResumen.nombre || 'Comprobante de pago', recResumen.tipo);
                          }}
                          style={{
                            backgroundColor: colors.infoSoftBg,
                            borderWidth: 1,
                            borderColor: colors.infoSoftBorder,
                            borderRadius: radius.pill,
                            paddingHorizontal: 7,
                            paddingVertical: 1.5,
                          }}
                        >
                          <Text style={{ color: colors.infoSoftText, fontSize: 10, fontWeight: '800' }}>
                            💳 Ver comprobante
                          </Text>
                        </TouchableOpacity>
                      );
                    })()}
                    <Text style={{ color: colors.muted, fontSize: 12, flex: 1, minWidth: 120 }} numberOfLines={1}>
                      {c.concepto}{c.documento ? ` · ${c.documento}` : ''}
                    </Text>
                  </View>
                  {!c.tieneFacturaSubida && c.sinFacturaJustificada ? (
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }} numberOfLines={2}>
                      🚫 Motivo sin factura: <Text style={{ color: colors.text, fontWeight: '700' }}>{c.sinFacturaJustificada.motivo}</Text>
                      {c.sinFacturaJustificada.autor ? ` · por ${c.sinFacturaJustificada.autor}` : ''}
                    </Text>
                  ) : null}

                  {(() => {
                    if (tipo !== 'por_cobrar') return null;
                    const metaAlim = extraerAlimentacionDeNota(c.nota);
                    const descCxc = extraerDescuentoDeNota(c.nota);
                    if (!metaAlim && !descCxc) return null;
                    return (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                        {metaAlim ? (
                          <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                            <Text style={{ color: colors.infoSoftText, fontSize: 10.5, fontWeight: '800' }}>
                              🍽️ Alimentación · {metaAlim.comidas} comidas ({metaAlim.desde.slice(5)} a {metaAlim.hasta.slice(5)})
                            </Text>
                          </View>
                        ) : null}
                        {descCxc ? (
                          <View style={{ backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#C084FC', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                            <Text style={{ color: '#6B21A8', fontSize: 10.5, fontWeight: '800' }}>
                              🏷️ Descuento -{usd(descCxc.descuentoUsd)} ({descCxc.tipo === 'pct' ? `${descCxc.valor}%` : 'fijo'}) · Bruto {usd(descCxc.bruto)}{descCxc.motivo ? ` · ${descCxc.motivo}` : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}

                  {/* Productos a solicitar visibles de una vez en la tarjeta */}
                  {tipo === 'por_pagar' && c.traza.items.length > 0 ? (
                    <View style={{ marginTop: 3 }}>
                      <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }} numberOfLines={2}>
                        📦{' '}
                        {c.traza.items
                          .map((it) => `${it.name} (${Number(it.qty) || 1} ${it.unit || 'und'})`)
                          .join(' · ')}
                      </Text>
                    </View>
                  ) : null}

                  {/* Resumen compacto en vista plegada: Solicitante + Destino + Presupuestos + Vencimiento y Monto */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                    <View style={{ flex: 1, minWidth: 150, gap: 2 }}>
                      {tipo === 'por_pagar' ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ color: colors.text, fontSize: 11 }} numberOfLines={2}>
                            {c.traza.autorizadoPor || c.traza.pagadoPor ? (
                              <>
                                {c.traza.autorizadoPor ? (
                                  <>
                                    ✅ <Text style={{ color: colors.muted, fontWeight: '700' }}>Autorizó:</Text>{' '}
                                    <Text style={{ fontWeight: '800' }}>{c.traza.autorizadoPor}</Text>
                                  </>
                                ) : null}
                                {c.traza.autorizadoPor && c.traza.pagadoPor ? ' · ' : ''}
                                {c.traza.pagadoPor ? (
                                  <>
                                    💳 <Text style={{ color: colors.muted, fontWeight: '700' }}>Pagó:</Text>{' '}
                                    <Text style={{ fontWeight: '800' }}>{c.traza.pagadoPor}</Text>
                                  </>
                                ) : null}
                              </>
                            ) : (
                              <>
                                👤 <Text style={{ color: colors.muted, fontWeight: '700' }}>Solicitó:</Text>{' '}
                                <Text style={{ fontWeight: '800' }}>{c.traza.solicitadoPor || '—'}</Text>
                              </>
                            )}
                            {(c.equipoGrupo || c.traza.destinoTexto) ? (
                              <Text style={{ color: colors.brandText, fontWeight: '800' }}> · 🚜 {c.equipoGrupo || c.traza.destinoTexto}</Text>
                            ) : null}
                            {c.traza.areaTexto && c.traza.areaTexto !== (c.equipoGrupo || c.traza.destinoTexto) ? (
                              <Text style={{ color: colors.text, fontWeight: '800' }}> · 📍 {c.traza.areaTexto}</Text>
                            ) : null}
                            {c.traza.salidaInmediata === true ? (
                              <Text style={{ color: colors.successSoftText, fontWeight: '800' }}> · ⚡ Salida inmediata</Text>
                            ) : null}
                          </Text>
                          {c.presupuestosCount > 0 ? (
                            <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 }}>
                              <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>
                                📄 {c.presupuestosCount} presupuesto{c.presupuestosCount > 1 ? 's' : ''}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                      <Text style={{ color: vencida ? colors.dangerSoftText : colors.muted, fontSize: 11.5, fontWeight: '700' }}>
                        {c.situacion === 'pagada' ? `Fecha: ${fmtFecha(c.fecha_emision)} · Saldo $0.00` : `Vence: ${fmtFecha(c.fecha_vencimiento)}`}
                        {dias != null && abiertas ? (dias < 0 ? ` · hace ${Math.abs(dias)} día(s)` : dias === 0 ? ' · HOY' : ` · en ${dias} día(s)`) : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: colors.brandText, fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                        {c.situacion === 'pagada' ? usd(c.monto) : usd(c.saldo)}
                      </Text>
                      {c.desgloseIva?.tieneIva ? (
                        <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1, marginTop: 1 }}>
                          <Text style={{ color: colors.infoSoftText, fontSize: 9.5, fontWeight: '800' }}>
                            IVA {c.desgloseIva.alicuota}% inc.
                          </Text>
                        </View>
                      ) : null}
                      {c.desgloseIslr?.activo ? (
                        <View style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: radius.pill, paddingHorizontal: 5, paddingVertical: 1, marginTop: 1 }}>
                          <Text style={{ color: '#92400E', fontSize: 9.5, fontWeight: '800' }}>
                            ISLR -{c.desgloseIslr.pct}% (-{usd(c.desgloseIslr.retencionUsd)})
                          </Text>
                        </View>
                      ) : null}
                      {c.situacion === 'pagada' ? (
                        (bsDe(c).montoBs > 0) ? (
                          <Text selectable style={{ color: bsDe(c).fijo ? colors.text : colors.muted, fontSize: 10.5, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                            {bsDe(c).fijo ? '' : '≈ '}{fmtBs(bsDe(c).montoBs)}
                          </Text>
                        ) : null
                      ) : tasaBcv && c.saldo > 0 ? (
                        <Text selectable style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', fontVariant: ['tabular-nums'] as any }}>
                          {bsDe(c).fijo && c.saldo >= (Number(c.monto) || 0) ? '' : '≈ '}{fmtBs(bsDe(c).saldoBs)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>
              }
              detail={() => (
                <>
                  {tipo === 'por_pagar' && c.desgloseIslr?.activo ? (
                    <View style={{ marginBottom: 8 }}>
                      <IslrDesgloseCard
                        desglose={calcularRetencionIslr({
                          totalFacturaUsd: c.desgloseIslr.totalFacturaUsd,
                          baseImponibleUsd: c.desgloseIslr.baseImponibleUsd,
                          alicuotaIva: alicuotaDe(c),
                          pct: c.desgloseIslr.pct,
                          codigo: c.desgloseIslr.codigo,
                          activo: true,
                          tasaBs: bsDe(c).fijo ? (bsDe(c).tasaEseDia ?? tasaBcv) : tasaBcv,
                          totalFacturaBs: bsDe(c).fijo ? bsDe(c).montoBs : null,
                        })}
                        empresaNombre={c.empresaNombre}
                      />
                    </View>
                  ) : null}
                  {/* ⚖️ Cuadro Comparativo de Cotizaciones Evaluadas (visible de inmediato al abrir en Por Pagar) */}
                  {aplicaCotCxp ? (
                    <ComparativaCotizacionesBox
                      cotizaciones={cotsCuentaCard}
                      rateBcv={tasaBcv || 0}
                      ivaAlicuota={alicuotaDe(c) ?? 0}
                      canManage={puedeEditarCotCxp}
                      canSelectWinner={puedeEditarCotCxp}
                      onOpenModal={() => setCotizacionesCuentaCxp(c)}
                      onSelectWinner={async (ganadora, todas) => {
                        await guardarCotizacionesEnCuentaCxp(c, todas, ganadora);
                        toast.success(`Oferta de "${ganadora.supplier_name}" elegida y sincronizada.`);
                      }}
                    />
                  ) : null}
                  {/* 📋 Ficha de Trazabilidad Completa en Por Pagar (visible al desplegar la tarjeta) */}
                  {tipo === 'por_pagar' ? (
                    <View
                      style={{
                        marginBottom: 8,
                        padding: 8,
                        borderRadius: radius.md,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        gap: 4,
                        width: '100%',
                        maxWidth: '100%',
                        minWidth: 0,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                          📋 TRAZABILIDAD DE LA SOLICITUD{c.ocCode ? ` · ${c.ocCode}` : ''}{c.traza.reqCode ? ` · ${c.ocCode ? 'Ref: ' : ''}${c.traza.reqCode}` : ''}
                        </Text>
                        {c.traza.fechaHoraEnviadoPorPagarTexto || c.traza.enviadoPorPagarPor ? (
                          <View
                            style={{
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: radius.sm,
                              backgroundColor: colors.infoSoftBg,
                              borderWidth: 1,
                              borderColor: colors.infoSoftBorder,
                              maxWidth: '100%',
                              flexShrink: 1,
                            }}
                          >
                            <Text style={{ color: colors.infoSoftText, fontSize: 10.5, fontWeight: '800', flexShrink: 1 }}>
                              📤 Marcado para Por Pagar: {c.traza.enviadoPorPagarPor || 'Compras'}
                              {c.traza.fechaHoraEnviadoPorPagarTexto ? ` · ${c.traza.fechaHoraEnviadoPorPagarTexto}` : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          👤 <Text style={{ color: colors.muted, fontWeight: '700' }}>Solicitado por:</Text>{' '}
                          <Text style={{ fontWeight: '900' }}>{c.traza.solicitadoPor || '—'}</Text>
                          {c.traza.registradoPor && norm(c.traza.registradoPor) !== norm(c.traza.solicitadoPor)
                            ? ` (registró: ${c.traza.registradoPor})`
                            : ''}
                        </Text>
                        {c.traza.fechaHoraSolicitudTexto ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            🕒 <Text style={{ color: colors.muted, fontWeight: '700' }}>Fecha/Hora Solicitud:</Text>{' '}
                            <Text style={{ fontWeight: '800' }}>{c.traza.fechaHoraSolicitudTexto}</Text>
                          </Text>
                        ) : null}
                        {c.traza.autorizadoPor ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            ✅ <Text style={{ color: colors.muted, fontWeight: '700' }}>Autorizado por:</Text>{' '}
                            <Text style={{ fontWeight: '900' }}>{c.traza.autorizadoPor}</Text>
                          </Text>
                        ) : null}
                        {c.traza.pagadoPor ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            💳 <Text style={{ color: colors.muted, fontWeight: '700' }}>Pagado por:</Text>{' '}
                            <Text style={{ fontWeight: '900' }}>{c.traza.pagadoPor}</Text>
                          </Text>
                        ) : null}
                        {c.traza.almacenTexto ? (
                          <Text style={{ color: colors.successSoftText, fontSize: 11.5, fontWeight: '800' }}>
                            {c.traza.almacenTexto}
                          </Text>
                        ) : null}
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {c.traza.destinoTexto ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            🚜 <Text style={{ color: colors.muted, fontWeight: '700' }}>Para / Destino:</Text>{' '}
                            <Text style={{ color: colors.brandText, fontWeight: '900' }}>{c.traza.destinoTexto}</Text>
                          </Text>
                        ) : null}
                        {c.traza.areaTexto ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            📍 <Text style={{ color: colors.muted, fontWeight: '700' }}>Área:</Text>{' '}
                            <Text style={{ fontWeight: '800' }}>{c.traza.areaTexto}</Text>
                          </Text>
                        ) : null}
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          🏢 <Text style={{ color: colors.muted, fontWeight: '700' }}>Empresa:</Text>{' '}
                          <Text style={{ fontWeight: '800' }}>{c.empresaNombre}</Text>
                        </Text>
                      </View>

                      {/* 📦 Renglones / Ítems del requerimiento + Botón Modificar Ítems (Jesús Lozada / Aprobador) */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 6,
                          marginTop: 2,
                          paddingTop: 4,
                          borderTopWidth: 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <TouchableOpacity
                          onPress={() => toggleRenglonesCuenta(c.id)}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                            {!renglonesOcultosIds.has(c.id)
                              ? `▲ Ocultar renglones (${c.traza.items.length || 1})`
                              : `▼ Ver renglones / ítems del requerimiento (${c.traza.items.length || 1})`}
                          </Text>
                        </TouchableOpacity>

                        {puedeOperarCxp ? (
                          <TouchableOpacity
                            onPress={() => abrirEditorItemsCxp(c)}
                            style={{
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: colors.brand,
                              backgroundColor: colors.surface,
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              maxWidth: '100%',
                              flexShrink: 1,
                            }}
                          >
                            <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900', flexShrink: 1 }}>
                              ✏️ Modificar ítems (Quitar / Agregar)
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>

                      {!renglonesOcultosIds.has(c.id) ? (
                        <View
                          style={{
                            marginTop: 4,
                            padding: 8,
                            borderRadius: radius.sm,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            gap: 4,
                          }}
                        >
                          {(c.traza.items.length > 0
                            ? c.traza.items
                            : [{ item_id: null, name: c.concepto, qty: 1, unit: 'und', est_price: Number(c.monto) || 0, note: null }]
                          ).map((it, idx) => {
                            const qty = Number(it.qty) || 0;
                            const unitP = precioUnitarioUsdLinea(it as RequirementLine, tasaBcv);
                            const sub = Math.round(totalUsdLinea(it as RequirementLine, tasaBcv) * 100) / 100;
                            return (
                              <View
                                key={`item-${c.id}-${idx}`}
                                style={{
                                  flexDirection: 'row',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 6,
                                  paddingVertical: 2,
                                  borderBottomWidth: idx < (c.traza.items.length || 1) - 1 ? 1 : 0,
                                  borderBottomColor: colors.border,
                                }}
                              >
                                <View style={{ flex: 1 }}>
                                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                                    • {it.name}{' '}
                                    <Text style={{ color: colors.muted, fontWeight: '600' }}>
                                      ({qty} {it.unit || 'und'}{unitP > 0 ? ` × ${usd(unitP)}` : ''})
                                    </Text>
                                  </Text>
                                  {it.note ? (
                                    <Text style={{ color: colors.muted, fontSize: 10.5 }}>Nota: {it.note}</Text>
                                  ) : null}
                                </View>
                                <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                                  {sub > 0 ? usd(sub) : '—'}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {/* 💳 Desglose por proveedor + PDF del requerimiento (04-nov-2026): cuánto pagarle a cada uno. */}
                  {tipo === 'por_pagar' && ((c.inventory_requirement_id && reqPorIdBs.get(c.inventory_requirement_id)) || c.traza.reqVinculado) ? (
                    <DesgloseProveedoresCxp
                      req={((c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) : null) || c.traza.reqVinculado) as InventoryRequirement}
                      suppliers={suppliers}
                      rate={tasaBcv ?? null}
                      companyName={(id) => (id ? companies.find((co) => co.id === id)?.name ?? null : null)}
                      usarTasaDeEseDia={usaTasaDeEseDia(c.id)}
                      tasaDeEseDia={bsDe(c).tasaEseDia}
                      montoBsEseDia={bsDe(c).montoBsEseDia}
                      montoBsHoy={bsDe(c).montoBsHoy}
                      onToggleTasaDeEseDia={() => toggleTasaEseDiaCuenta(c.id)}
                      cuentaNota={c.nota}
                      aprobacionInfo={c.aprobacionInfo}
                    />
                  ) : null}

                  {/* 💳 BLOQUE COMPLETO DE MÉTODOS, CONDICIONES Y DATOS BANCARIOS DE PAGO (desplegable, por defecto oculto / plegado) */}
                  {tipo === 'por_pagar' ? (
                    (() => {
                      const ip = c.infoPago;
                      const db = ip.datosBancarios;
                      const rpResumen = extraerReciboPagoCuenta(c);
                      const abonosCuenta = abonos.filter((a) => a.cuenta_id === c.id);
                      const tieneTransferencia = Boolean(db.banco || db.numeroCuenta);
                      const tienePagoMovil = Boolean(db.pagoMovilTelefono || db.pagoMovilBanco);
                      const tieneDigital = Boolean(db.binanceId || db.instruccionesPago || db.capturaPago?.url);
                      const metodoPagoAbierto = metodosPagoAbiertosIds.has(c.id);

                      return (
                        <View
                          style={{
                            marginBottom: 8,
                            padding: 9,
                            borderRadius: radius.md,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: ip.alertaTasaEspecial ? colors.warningSoftBorder : colors.border,
                            borderLeftWidth: 3,
                            borderLeftColor: ip.alertaTasaEspecial
                              ? colors.warning
                              : ip.tieneDatosBancarios || c.condicionesPago
                                ? colors.accent
                                : colors.brand,
                            gap: 6,
                            width: '100%',
                            maxWidth: '100%',
                            minWidth: 0,
                          }}
                        >
                          {/* Cabecera desplegable del bloque con botones rápidos de Copiar y Configurar/Editar */}
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => toggleMetodosPagoCuenta(c.id)}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1, paddingVertical: 2 }}
                            >
                              <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900' }}>
                                {metodoPagoAbierto ? '▲' : '▼'} 💳 MÉTODOS, CONDICIONES Y DATOS DE PAGO
                              </Text>
                              <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>
                                {metodoPagoAbierto ? '(Ocultar)' : '(Toque para desplegar)'}
                              </Text>
                              {ip.alertaTasaEspecial ? (
                                <View
                                  style={{
                                    backgroundColor: colors.warningSoftBg,
                                    borderWidth: 1,
                                    borderColor: colors.warningSoftBorder,
                                    borderRadius: radius.pill,
                                    paddingHorizontal: 7,
                                    paddingVertical: 1,
                                  }}
                                >
                                  <Text style={{ color: colors.warningSoftText, fontSize: 10.5, fontWeight: '900' }}>
                                    {ip.alertaTasaEspecial}
                                  </Text>
                                </View>
                              ) : null}
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <TouchableOpacity
                                onPress={() => copiarTextoPortapapeles(ip.resumenCopiable)}
                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                style={{
                                  backgroundColor: colors.surface,
                                  borderWidth: 1,
                                  borderColor: colors.brand,
                                  borderRadius: radius.pill,
                                  paddingHorizontal: 8,
                                  paddingVertical: 3,
                                }}
                              >
                                <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>
                                  📋 Copiar datos de pago
                                </Text>
                              </TouchableOpacity>
                              {puedeOperarCxp ? (
                                <TouchableOpacity
                                  onPress={() => abrirEditorPagoCxp(c)}
                                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                  style={{
                                    backgroundColor: colors.infoSoftBg,
                                    borderWidth: 1,
                                    borderColor: colors.infoSoftBorder,
                                    borderRadius: radius.pill,
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                  }}
                                >
                                  <Text style={{ color: colors.infoSoftText, fontSize: 10.5, fontWeight: '900' }}>
                                    💳 {ip.tieneDatosBancarios || c.condicionesPago ? 'Editar métodos / datos' : '+ Cargar métodos de pago'}
                                  </Text>
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          </View>

                          {metodoPagoAbierto ? (
                            <>
                              {/* Fila de Chips de Métodos de Pago y Condiciones */}
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, width: '100%', maxWidth: '100%', minWidth: 0 }}>
                                {c.condicionesPago ? (
                                  <View
                                    style={{
                                      backgroundColor: colors.infoSoftBg,
                                      borderWidth: 1,
                                      borderColor: colors.infoSoftBorder,
                                      borderRadius: radius.sm,
                                      paddingHorizontal: 8,
                                      paddingVertical: 2,
                                      maxWidth: '100%',
                                      flexShrink: 1,
                                    }}
                                  >
                                    <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800', flexShrink: 1 }}>
                                      ⏱️ {c.condicionesPago}
                                    </Text>
                                  </View>
                                ) : null}
                                {ip.metodosActivos.map((met) => (
                                  <View
                                    key={met}
                                    style={{
                                      backgroundColor: colors.surface,
                                      borderWidth: 1,
                                      borderColor: colors.brand,
                                      borderRadius: radius.pill,
                                      paddingHorizontal: 8,
                                      paddingVertical: 2,
                                      maxWidth: '100%',
                                      flexShrink: 1,
                                    }}
                                  >
                                    <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800', flexShrink: 1 }}>
                                      {met}
                                    </Text>
                                  </View>
                                ))}
                                {!c.condicionesPago && ip.metodosActivos.length === 0 ? (
                                  <Text style={{ color: colors.muted, fontSize: 11, fontStyle: 'italic' }}>
                                    Sin método o condición especificada aún
                                  </Text>
                                ) : null}
                              </View>

                              {/* RIF y Teléfono del Proveedor si están disponibles */}
                              {db.proveedorRif || db.proveedorTelefono ? (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                                  {db.proveedorRif ? (
                                    <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                                      🪪 <Text style={{ color: colors.muted, fontWeight: '700' }}>RIF / C.I.:</Text>{' '}
                                      <Text style={{ fontWeight: '800' }}>{db.proveedorRif}</Text>
                                    </Text>
                                  ) : null}
                                  {db.proveedorTelefono ? (
                                    <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                                      📞 <Text style={{ color: colors.muted, fontWeight: '700' }}>Tel:</Text>{' '}
                                      <Text style={{ fontWeight: '800' }}>{db.proveedorTelefono}</Text>
                                    </Text>
                                  ) : null}
                                </View>
                              ) : null}

                              {/* Grilla Responsiva (Móvil 1 columna / PC 2-3 columnas) de Coordenadas Bancarias */}
                              {tieneTransferencia || tienePagoMovil || tieneDigital ? (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                                  {tieneTransferencia ? (
                                    <View
                                      style={{
                                        flexGrow: 1,
                                        flexBasis: 220,
                                        minWidth: 150,
                                        maxWidth: '100%',
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        borderRadius: radius.sm,
                                        padding: 7,
                                        gap: 2,
                                      }}
                                    >
                                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900' }}>
                                          🏦 TRANSFERENCIA {db.tipoCuenta ? `(${db.tipoCuenta.toUpperCase()})` : ''}
                                        </Text>
                                        {db.numeroCuenta ? (
                                          <TouchableOpacity
                                            onPress={() => copiarTextoPortapapeles(db.numeroCuenta!, '📋 N° de cuenta copiado.')}
                                          >
                                            <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>📋 Copiar Cta</Text>
                                          </TouchableOpacity>
                                        ) : null}
                                      </View>
                                      {db.banco ? (
                                        <Text selectable style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>
                                          {db.banco}
                                        </Text>
                                      ) : null}
                                      {db.numeroCuenta ? (
                                        <Text selectable style={{ color: colors.text, fontSize: 12, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                                          Cta: {db.numeroCuenta}
                                        </Text>
                                      ) : null}
                                      {db.titular || db.rifTitular ? (
                                        <Text selectable style={{ color: colors.muted, fontSize: 11 }}>
                                          Titular: <Text style={{ color: colors.text, fontWeight: '700' }}>{db.titular || db.proveedorNombre}</Text>
                                          {db.rifTitular ? ` · ${db.rifTitular}` : ''}
                                        </Text>
                                      ) : null}
                                    </View>
                                  ) : null}

                                  {tienePagoMovil ? (
                                    <View
                                      style={{
                                        flexGrow: 1,
                                        flexBasis: 210,
                                        minWidth: 150,
                                        maxWidth: '100%',
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        borderRadius: radius.sm,
                                        padding: 7,
                                        gap: 2,
                                      }}
                                    >
                                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                                        <Text style={{ color: colors.successSoftText, fontSize: 11, fontWeight: '900' }}>
                                          📲 PAGO MÓVIL
                                        </Text>
                                        <TouchableOpacity
                                          onPress={() =>
                                            copiarTextoPortapapeles(
                                              [db.pagoMovilBanco, db.pagoMovilTelefono, db.pagoMovilCedulaRif].filter(Boolean).join(' '),
                                              '📋 Datos de Pago Móvil copiados.',
                                            )
                                          }
                                        >
                                          <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>📋 Copiar PM</Text>
                                        </TouchableOpacity>
                                      </View>
                                      <Text selectable style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>
                                        Banco: {db.pagoMovilBanco || db.banco || 'Por definir'}
                                      </Text>
                                      <Text selectable style={{ color: colors.text, fontSize: 12, fontWeight: '900' }}>
                                        Tel: {db.pagoMovilTelefono || '—'} · C.I./RIF: {db.pagoMovilCedulaRif || db.proveedorRif || '—'}
                                      </Text>
                                    </View>
                                  ) : null}

                                  {tieneDigital ? (
                                    <View
                                      style={{
                                        flexGrow: 1,
                                        flexBasis: 210,
                                        minWidth: 150,
                                        maxWidth: '100%',
                                        backgroundColor: colors.surface,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        borderRadius: radius.sm,
                                        padding: 7,
                                        gap: 3,
                                      }}
                                    >
                                      <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '900' }}>
                                        🪙 BINANCE / ZELLE / OTROS DATOS
                                      </Text>
                                      {db.binanceId ? (
                                        <Text selectable style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                                          ID / Correo: {db.binanceId}
                                        </Text>
                                      ) : null}
                                      {db.instruccionesPago ? (
                                        <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                                          {db.instruccionesPago}
                                        </Text>
                                      ) : null}
                                      {db.capturaPago?.url ? (
                                        <TouchableOpacity
                                          onPress={() => abrirVisor(db.capturaPago!.url, 'Captura de datos de pago')}
                                          style={{
                                            alignSelf: 'flex-start',
                                            backgroundColor: colors.infoSoftBg,
                                            borderWidth: 1,
                                            borderColor: colors.infoSoftBorder,
                                            borderRadius: radius.sm,
                                            paddingHorizontal: 8,
                                            paddingVertical: 3,
                                            marginTop: 2,
                                          }}
                                        >
                                          <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800' }}>
                                            📸 Ver Captura / QR de pago{db.capturaPago.name ? ` (${db.capturaPago.name})` : ''}
                                          </Text>
                                        </TouchableOpacity>
                                      ) : null}
                                    </View>
                                  ) : null}
                                </View>
                              ) : (
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                                  <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                                    ℹ️ Sin cuenta bancaria, Pago Móvil o Zelle cargado aún en la ficha de este proveedor.
                                  </Text>
                                </View>
                              )}

                              {/* Proveedores secundarios si el requerimiento tiene compras multi-proveedor */}
                              {ip.proveedoresSecundarios.length > 0 ? (
                                <View style={{ gap: 3, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 4 }}>
                                  <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>
                                    👥 Otros proveedores en los ítems de este requerimiento:
                                  </Text>
                                  {ip.proveedoresSecundarios.map((sec, idxSec) => (
                                    <Text key={`sec-sup-${idxSec}`} selectable style={{ color: colors.text, fontSize: 11 }}>
                                      • <Text style={{ fontWeight: '800' }}>{sec.proveedorNombre}:</Text>{' '}
                                      {[
                                        sec.banco && sec.numeroCuenta ? `🏦 ${sec.banco} ${sec.numeroCuenta}` : null,
                                        sec.pagoMovilTelefono ? `📲 PM: ${sec.pagoMovilBanco || ''} ${sec.pagoMovilTelefono} (${sec.pagoMovilCedulaRif || ''})` : null,
                                        sec.binanceId ? `🪙 ${sec.binanceId}` : null,
                                        sec.instruccionesPago ? sec.instruccionesPago : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </Text>
                                  ))}
                                </View>
                              ) : null}

                              {/* Nota / Instrucciones específicas de la cuenta */}
                              {c.notaLimpia ? (
                                <View
                                  style={{
                                    backgroundColor: colors.surface,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    borderRadius: radius.sm,
                                    paddingHorizontal: 8,
                                    paddingVertical: 5,
                                  }}
                                >
                                  <Text selectable style={{ color: colors.text, fontSize: 12, lineHeight: 16 }}>
                                    <Text style={{ color: colors.brandText, fontWeight: '900' }}>📝 Nota / Instrucción: </Text>
                                    {c.notaLimpia}
                                  </Text>
                                </View>
                              ) : null}

                              {/* Resumen si ya tiene Abonos o Comprobante de Pago */}
                              {c.abonado > 0 || rpResumen?.metodo || rpResumen?.referencia ? (
                                <View
                                  style={{
                                    backgroundColor: colors.successSoftBg,
                                    borderWidth: 1,
                                    borderColor: colors.successSoftBorder,
                                    borderRadius: radius.sm,
                                    paddingHorizontal: 8,
                                    paddingVertical: 4,
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 6,
                                  }}
                                >
                                  <Text style={{ color: colors.successSoftText, fontSize: 11.5, fontWeight: '800', flex: 1 }}>
                                    ✅ {c.situacion === 'pagada' ? 'Pagado' : `Abonado ${usd(c.abonado)}`}
                                    {rpResumen?.metodo ? ` vía ${rpResumen.metodo}` : ''}
                                    {rpResumen?.referencia ? ` · Ref: ${rpResumen.referencia}` : ''}
                                    {abonosCuenta.length > 0
                                      ? ` (${abonosCuenta.map((a) => `${usd(Number(a.monto) || 0)}${a.metodo ? ` ${a.metodo}` : ''}`).join(', ')})`
                                      : ''}
                                  </Text>
                                  {rpResumen?.url ? (
                                    <TouchableOpacity onPress={() => abrirVisor(rpResumen.url!, rpResumen.nombre || 'Comprobante de pago', rpResumen.tipo)}>
                                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900' }}>
                                        👁️ Ver comprobante
                                      </Text>
                                    </TouchableOpacity>
                                  ) : null}
                                </View>
                              ) : null}
                            </>
                          ) : null}
                        </View>
                      );
                    })()
                  ) : null}
                  {/* Desglose financiero con IVA o Monto original */}
                  {c.desgloseIva?.tieneIva ? (
                    <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.sm, marginVertical: 4, gap: 3 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          📊 DESGLOSE FINANCIERO CON IVA
                        </Text>
                        <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ color: colors.infoSoftText, fontSize: 10, fontWeight: '800' }}>
                            IVA ({c.desgloseIva.alicuota}%)
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          Subtotal: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(c.desgloseIva.subtotal)}</Text>
                        </Text>
                        {c.desgloseIva.exento > 0 && (
                          <Text style={{ color: colors.muted, fontSize: 12 }}>
                            Exento: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(c.desgloseIva.exento)}</Text>
                          </Text>
                        )}
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          Base imponible: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(c.desgloseIva.baseImponible)}</Text>
                        </Text>
                        <Text style={{ color: colors.infoSoftText || colors.brandText, fontSize: 12, fontWeight: '700' }}>
                          IVA: <Text style={{ color: colors.text, fontWeight: '800' }}>+{usd(c.desgloseIva.montoIva)}</Text>
                        </Text>
                      </View>
                      <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginTop: 2 }}>
                        Total Factura / Cuenta: {usd(Number(c.monto) || 0)} {c.moneda}
                      </Text>
                    </View>
                  ) : (
                    <Text style={{ color: colors.muted, fontSize: 13 }}>Monto original: {usd(Number(c.monto) || 0)} {c.moneda}</Text>
                  )}
                  {/* 💱 Los dos montos: el de la cuenta es en US$; su equivalente en Bs con la tasa BCV de hoy. */}
                  {tasaBcv ? (
                    <View style={{ gap: 6, marginVertical: 4 }}>
                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>
                        {bsDe(c).fijo
                          ? `${fmtBs(bsDe(c).montoBs)} (montos en Bs a la tasa de ese día${bsDe(c).tasaEseDia ? ` · Bs ${bsDe(c).tasaEseDia!.toLocaleString('es-VE')}/$` : ''}) · saldo ${c.saldo >= (Number(c.monto) || 0) ? '' : '≈ '}${fmtBs(bsDe(c).saldoBs)}`
                          : `≈ ${fmtBs(bsDe(c).montoBs)} · saldo ≈ ${fmtBs(bsDe(c).saldoBs)} (actualizado a tasa BCV de hoy: Bs ${tasaBcv.toLocaleString('es-VE')} por $)`}
                      </Text>
                      {tipo === 'por_pagar' && (c.inventory_requirement_id || bsDe(c).tieneTasaEseDia) ? (
                        <TouchableOpacity
                          onPress={() => toggleTasaEseDiaCuenta(c.id)}
                          activeOpacity={0.85}
                          style={{
                            paddingVertical: 10,
                            paddingHorizontal: 12,
                            borderRadius: radius.md,
                            borderWidth: 2,
                            borderColor: usaTasaDeEseDia(c.id) ? '#F59E0B' : '#10B981',
                            backgroundColor: usaTasaDeEseDia(c.id) ? colors.warningSoftBg : colors.successSoftBg,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 8,
                            width: '100%',
                            maxWidth: '100%',
                            minWidth: 0,
                          }}
                        >
                          <View style={{ flex: 1, minWidth: 150 }}>
                            <Text
                              style={{
                                color: usaTasaDeEseDia(c.id) ? colors.warningSoftText : colors.successSoftText,
                                fontSize: 12,
                                fontWeight: '900',
                              }}
                            >
                              {usaTasaDeEseDia(c.id)
                                ? `🟠 TASA DE ESE DÍA ACTIVA (${fmtBs(bsDe(c).montoBsEseDia ?? bsDe(c).montoBs)})`
                                : `🟢 ACTUALIZADO A TASA DEL DÍA DE HOY (${fmtBs(bsDe(c).montoBsHoy ?? bsDe(c).montoBs)})`}
                            </Text>
                            {bsDe(c).tieneTasaEseDia ? (
                              <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700', marginTop: 1 }}>
                                {usaTasaDeEseDia(c.id)
                                  ? `A tasa BCV de hoy sería: ${fmtBs(bsDe(c).montoBsHoy ?? bsDe(c).montoBs)}`
                                  : `Con la tasa de ese día era: ${fmtBs(bsDe(c).montoBsEseDia ?? bsDe(c).montoBs)}${bsDe(c).tasaEseDia ? ` (Bs ${bsDe(c).tasaEseDia!.toLocaleString('es-VE')}/$)` : ''}`}
                              </Text>
                            ) : null}
                          </View>
                          <View
                            style={{
                              paddingVertical: 7,
                              paddingHorizontal: 12,
                              borderRadius: radius.sm,
                              backgroundColor: usaTasaDeEseDia(c.id) ? '#D97706' : '#059669',
                              maxWidth: '100%',
                              flexShrink: 1,
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900', flexShrink: 1 }}>
                              {usaTasaDeEseDia(c.id)
                                ? '💱 USAR TASA DEL DÍA DE HOY'
                                : '📅 QUIERO LA TASA DE ESE DÍA'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                  <Text style={{ color: colors.muted, fontSize: 13 }}>Abonado: {usd(c.abonado)}</Text>
                  <Text style={{ color: colors.brandText, fontSize: 14, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>Saldo: {usd(c.saldo)}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>Emitida: {fmtFecha(c.fecha_emision)}</Text>
                  {c.order_id || c.ocCode ? (
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                      🧾 {c.ocCode ? `Orden de compra: ${c.ocCode}` : 'Atada a una orden de compra'}
                    </Text>
                  ) : null}
                  {c.traza?.almacenTexto ? (
                    <View style={{ marginTop: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>📦 ESTADO FÍSICO EN ALMACÉN / ENTREGA</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 2 }}>{c.traza.almacenTexto}</Text>
                      {c.traza.autorizadoPor || c.traza.responsableAlmacen ? (
                        <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                          {c.traza.autorizadoPor ? `Autorizó: ${c.traza.autorizadoPor}` : ''}
                          {c.traza.autorizadoPor && c.traza.responsableAlmacen ? ' · ' : ''}
                          {c.traza.responsableAlmacen ? `Almacén: ${c.traza.responsableAlmacen}` : ''}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                  {c.condicionesPago ? (
                    <View style={{ marginTop: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder }}>
                      <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800' }}>💳 CONDICIONES DE PAGO</Text>
                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 2 }}>{c.condicionesPago}</Text>
                    </View>
                  ) : null}
                  {(c.notaLimpia || c.traza?.notaReqLimpia) ? (
                    <View style={{ marginTop: 6, padding: 8, borderRadius: radius.md, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}>
                      <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '800' }}>📝 NOTA / OBSERVACIONES DEL REQUERIMIENTO</Text>
                      {c.notaLimpia ? <Text style={{ color: colors.text, fontSize: 13, marginTop: 2 }}>{c.notaLimpia}</Text> : null}
                      {c.traza?.notaReqLimpia && c.traza.notaReqLimpia !== c.notaLimpia ? (
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>Req.: {c.traza.notaReqLimpia}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {/* 📜 Línea de Tiempo / Histórico del Expediente (Requerimiento + Por Pagar) */}
                  {tipo === 'por_pagar' ? (
                    (() => {
                      const abonosDeCta = abonos.filter((a) => a.cuenta_id === c.id);
                      return (
                        <TimelineExpedienteBox
                          eventos={construirTimelineExpediente({
                            req: c.traza.reqVinculado,
                            cuenta: c,
                            abonos: abonosDeCta,
                            companies,
                            suppliers,
                            machinery,
                            vehicles,
                            usuariosMap: usuariosMapCxp,
                            auditLogs: [
                              ...(c.traza.reqVinculado ? logsPorRowIdCxp.get(c.traza.reqVinculado.id) || [] : []),
                              ...(logsPorRowIdCxp.get(c.id) || []),
                              ...abonosDeCta.flatMap((a) => logsPorRowIdCxp.get(a.id) || []),
                            ],
                          })}
                          titulo="📜 Histórico de movimientos de esta compra"
                          onOpen={() =>
                            void asegurarAuditLogsCxp(
                              [c.id, c.traza.reqVinculado?.id, ...abonosDeCta.map((a) => a.id)],
                              c.id,
                            )
                          }
                          cargandoExtra={cargandoAuditCxpKey === c.id}
                        />
                      );
                    })()
                  ) : null}

                  {/* 📄 Presupuesto(s) / Cotización(es) (1 o varios archivos: fotos / PDFs) */}
                  {(() => {
                    const reqVinc = c.traza?.reqVinculado || (c.inventory_requirement_id ? requirements.find((r) => r.id === c.inventory_requirement_id) : null);
                    const presCta = extraerFormatosAdjuntos(c);
                    const presReq = reqVinc ? extraerFormatosAdjuntos(reqVinc) : [];
                    const mapaUrls = new Set<string>();
                    const todosPres: FormatoAdjunto[] = [];
                    for (const item of [...presCta, ...presReq]) {
                      if (item.url && !mapaUrls.has(item.url)) {
                        mapaUrls.add(item.url);
                        todosPres.push(item);
                      }
                    }

                    if (todosPres.length === 0) return null;

                    return (
                      <View style={{ marginTop: spacing.sm, marginBottom: spacing.xs }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>
                          📄 PRESUPUESTOS Y COTIZACIONES ADJUNTAS ({todosPres.length})
                        </Text>
                        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', width: '100%', maxWidth: '100%', minWidth: 0 }}>
                          {todosPres.map((p, idx) => (
                            <TouchableOpacity
                              key={`pres-${idx}-${p.url}`}
                              onPress={() => abrirVisor(p.url, p.name || 'Soporte / Presupuesto', p.kind)}
                              style={{
                                backgroundColor: colors.surfaceAlt,
                                borderWidth: 1,
                                borderColor: colors.brand,
                                borderRadius: radius.md,
                                paddingHorizontal: spacing.md,
                                paddingVertical: spacing.xs,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                maxWidth: '100%',
                                flexShrink: 1,
                              }}
                            >
                              <Text style={{ fontSize: 12 }}>{p.kind === 'pdf' ? '📄' : '🖼️'}</Text>
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12, flexShrink: 1 }}>
                                {p.name || `Presupuesto #${idx + 1}`}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      </View>
                    );
                  })()}

                  {/* Soportes adjuntos: Factura(s) y Comprobante(s) de Pago (1 o más fotos/PDFs) */}
                  {(() => {
                    const rp = extraerReciboPagoCuenta(c);
                    const reqVinc = c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) ?? null : null;
                    const recReq = reqVinc ? extraerReciboPago(reqVinc) : null;

                    const listaFacturas: ArchivoSoporte[] = resolverArchivosFacturaCuenta(c);

                    const listaComprobantes: ArchivoSoporte[] =
                      rp?.archivos && rp.archivos.length > 0
                        ? rp.archivos
                        : recReq?.archivos && recReq.archivos.length > 0
                          ? recReq.archivos
                          : rp?.url
                            ? [{ url: rp.url, tipo: rp.tipo === 'pdf' ? 'pdf' : 'image', nombre: rp.nombre || 'Comprobante de pago' }]
                            : recReq?.url
                              ? [{ url: recReq.url, tipo: recReq.tipo === 'pdf' ? 'pdf' : 'image', nombre: recReq.nombre || 'Comprobante de pago' }]
                              : [];

                    if (listaFacturas.length === 0 && listaComprobantes.length === 0) return null;
                    return (
                      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs, flexWrap: 'wrap', width: '100%', maxWidth: '100%', minWidth: 0 }}>
                        {listaFacturas.map((f, idx) => (
                          <TouchableOpacity
                            key={`fac-${idx}-${f.url}`}
                            onPress={() => abrirVisor(f.url, f.nombre || 'Factura', f.tipo)}
                            style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, maxWidth: '100%', flexShrink: 1 }}
                          >
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12, flexShrink: 1 }}>
                              🧾 Ver factura {listaFacturas.length > 1 ? `#${idx + 1}` : ''}{f.nombre ? ` (${f.nombre})` : ''}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        {listaComprobantes.map((p, idx) => (
                          <TouchableOpacity
                            key={`comp-${idx}-${p.url}`}
                            onPress={() => abrirVisor(p.url, p.nombre || 'Comprobante de pago', p.tipo)}
                            style={{ backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, maxWidth: '100%', flexShrink: 1 }}
                          >
                            <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12, flexShrink: 1 }}>
                              💳 Ver comprobante {listaComprobantes.length > 1 ? `#${idx + 1}` : ''}{p.nombre ? ` (${p.nombre})` : ''}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    );
                  })()}

                  {/* Historial de abonos de esta cuenta */}
                  {abonos.filter((a) => a.cuenta_id === c.id).length > 0 ? (
                    <View style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 2 }}>Abonos</Text>
                      {abonos.filter((a) => a.cuenta_id === c.id).map((a) => {
                        const abComp = extraerComprobanteAbono(a);
                        return (
                          <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginTop: 3 }}>
                            <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
                              • {fmtFecha(a.fecha)} · {usd(Number(a.monto) || 0)}{a.metodo ? ` · ${a.metodo}` : ''}{a.referencia ? ` · ${a.referencia}` : ''}
                            </Text>
                            {abComp?.url ? (
                              <TouchableOpacity onPress={() => abrirVisor(abComp.url!, abComp.nombre || 'Comprobante de abono', abComp.tipo)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 }}>
                                <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>📎 Soporte</Text>
                              </TouchableOpacity>
                            ) : null}
                            {puedeOperarCxp ? (
                              <TouchableOpacity onPress={() => eliminarAbono(a, c)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 }}>
                                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>🗑️ Quitar</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {/* 📋 02-nov-2026: plan de pago (pagos mixtos) */}
                  {tipo === 'por_pagar' && PLAN_PAGO_ACTIVO ? (() => {
                    const pl = planDeCuenta(c);
                    if (!pl && !puedeOperarCxp) return null;
                    const est = pl ? estadosPlanDe(c, pl.plan) : [];
                    const advPlan = pl ? advertenciaPlanGuardado(pl.plan.partes, tasaBcv) : null;
                    return (
                      <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: advPlan ? '#F59E0B' : colors.border, backgroundColor: colors.surfaceAlt, gap: 3 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>
                            📋 Plan de pago{pl?.delReq ? ' (del requerimiento)' : ''}
                          </Text>
                          {puedeOperarCxp && c.situacion !== 'pagada' ? (
                            <TouchableOpacity onPress={() => setPlanDe(c)}>
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{pl ? '✏️ Editar' : '+ Definir cómo se paga'}</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        {pl ? pl.plan.partes.map((p, i) => (
                          <Text key={p.id} style={{ color: est[i]?.pagada ? colors.success : colors.text, fontSize: 12 }}>
                            {i + 1}) {lineaParte(p, alicuotaDe(c), est[i])}
                          </Text>
                        )) : (
                          <Text style={{ color: colors.muted, fontSize: 11 }}>Sin plan: se paga todo junto. Defínelo si una parte va en Bs y otra en $, USDT o Zelle.</Text>
                        )}
                        {advPlan ? (
                          <View style={{ marginTop: 2, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: radius.sm, paddingVertical: 4, paddingHorizontal: 8 }}>
                            <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>
                              ⚠️ {advPlan}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })() : null}

                  {/* Subir Factura(s), Subir Comprobante(s) de Pago + Recibo (PDF) */}
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                    {puedeOperarCxp ? (
                      <>
                        <TouchableOpacity
                          onPress={() => abrirSubirFactura(c)}
                          style={{
                            flexGrow: 1,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.brand,
                            borderRadius: radius.md,
                            paddingVertical: spacing.sm,
                            paddingHorizontal: spacing.sm,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                            {c.tieneFacturaSubida ? '🧾 Editar / + Fotos Factura' : '🧾 Subir Factura(s)'}
                          </Text>
                        </TouchableOpacity>
                        {tipo === 'por_pagar' && !c.tieneFacturaSubida ? (
                          <TouchableOpacity
                            onPress={() => (c.sinFacturaJustificada ? quitarMarcaSinFactura(c) : abrirMarcarSinFactura([c]))}
                            style={{
                              flexGrow: 1,
                              backgroundColor: colors.surfaceAlt,
                              borderWidth: 1,
                              borderColor: c.sinFacturaJustificada ? colors.warningSoftBorder : '#64748B',
                              borderRadius: radius.md,
                              paddingVertical: spacing.sm,
                              paddingHorizontal: spacing.sm,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: c.sinFacturaJustificada ? colors.warningSoftText : colors.text, fontWeight: '800', fontSize: 13 }}>
                              {c.sinFacturaJustificada ? '↩️ Quitar marca sin factura' : '🚫 Sin factura (justificado)'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => abrirSubirComprobante(c)}
                          style={{
                            flexGrow: 1,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.successSoftBorder,
                            borderRadius: radius.md,
                            paddingVertical: spacing.sm,
                            paddingHorizontal: spacing.sm,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 13 }}>
                            {extraerReciboPagoCuenta(c)?.url ? '💳 Editar / + Fotos Comprobante' : '📤 Subir Comprobante(s) de Pago'}
                          </Text>
                        </TouchableOpacity>
                        {tipo === 'por_pagar' ? (
                          <TouchableOpacity
                            onPress={() => abrirEditorItemsCxp(c)}
                            style={{
                              flexGrow: 1,
                              backgroundColor: colors.surfaceAlt,
                              borderWidth: 1,
                              borderColor: colors.warningSoftBorder,
                              borderRadius: radius.md,
                              paddingVertical: spacing.sm,
                              paddingHorizontal: spacing.sm,
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 13 }}>
                              ✏️ Modificar Ítems (Quitar / Agregar)
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </>
                    ) : null}
                    <TouchableOpacity onPress={() => generarRecibo(c)} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>🧾 {tipo === 'por_cobrar' ? 'Recibo de cobro' : 'Recibo de pago'}</Text>
                    </TouchableOpacity>
                    {tipo === 'por_pagar' ? (
                      <TouchableOpacity onPress={() => abrirMensajeModal([c], 'ficha')} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#16A34A', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}>
                        <Text style={{ color: '#15803D', fontWeight: '800', fontSize: 13 }}>📲 Mensaje / PDF de pago</Text>
                      </TouchableOpacity>
                    ) : null}
                    {aplicaCotCxp ? (
                      <TouchableOpacity
                        onPress={() => setCotizacionesCuentaCxp(c)}
                        style={{
                          flexGrow: 1,
                          backgroundColor: colors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: cotsCuentaCard.length >= 2 ? '#0EA5E9' : '#D97706',
                          borderRadius: radius.md,
                          paddingVertical: spacing.sm,
                          paddingHorizontal: spacing.sm,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: cotsCuentaCard.length >= 2 ? '#0284C7' : '#B45309', fontWeight: '800', fontSize: 13 }}>
                          ⚖️ Cotizaciones ({cotsCuentaCard.length})
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {puedeOperarCxp ? (
                    <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                      {abiertas ? (
                        <>
                          {tipo === 'por_pagar' && c.aprobacionEstado === 'esperando_aprobacion' && puedeAprobarPagos ? (
                            <TouchableOpacity
                              onPress={() => autorizarPagoCuenta(c)}
                              style={{
                                flexGrow: 1,
                                backgroundColor: colors.infoSoftBg,
                                borderWidth: 1,
                                borderColor: colors.infoSoftBorder,
                                borderRadius: radius.md,
                                paddingVertical: spacing.sm,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 13 }}>👔 Autorizar Pago</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity onPress={() => marcarPagada(c)} style={{ flexGrow: 1, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                            <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 13 }}>✅ Marcar pagada</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => abrirAbono(c)} style={{ flexGrow: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                            <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>💵 Registrar abono</Text>
                          </TouchableOpacity>
                          {tipo === 'por_cobrar' ? (
                            <TouchableOpacity onPress={() => abrirDescuentoModal(c)} style={{ flexGrow: 1, backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#C084FC', borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                              <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 13 }}>🏷️ Descuento</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity onPress={() => abrirEdicion(c)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>✎ Editar</Text>
                          </TouchableOpacity>
                          {tipo === 'por_pagar' && canDevolverReqCxp && c.abonado <= 0 ? (() => {
                            const reqVincBtn = (c.inventory_requirement_id ? reqPorIdBs.get(c.inventory_requirement_id) : null)
                              || c.traza.reqVinculado
                              || resolverRequerimientoVinculadoACuenta(c, requirements, orders);
                            if (!reqVincBtn || reqVincBtn.status === 'recibido' || reqVincBtn.status === 'rechazado' || reqVincBtn.status === 'enviado_contado') return null;
                            return (
                              <TouchableOpacity
                                onPress={() => abrirDevolverReqDesdeCxp(c, reqVincBtn as InventoryRequirement)}
                                style={{ flexGrow: 1, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center' }}
                              >
                                <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 13 }}>↩️ Devolver a Requerimiento</Text>
                              </TouchableOpacity>
                            );
                          })() : null}
                          <TouchableOpacity onPress={() => anular(c)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>⛔ Anular</Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <TouchableOpacity onPress={() => reabrir(c)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                            {tipo === 'por_cobrar' ? '↩️ Marcar NO pagada / Pendiente' : '↩ Volver a pendiente'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ) : null}
                </>
              )}
            />
          );
        };
        const detalleCta = detalleModalId ? lista.find((x) => x.id === detalleModalId) ?? null : null;
        const colsCxp = construirColumnasKanban('por_pagar', itemsVistaCuentas).columnas.filter(
          (col) =>
            (col.id !== 'pagada' && col.id !== 'anulada' && col.id !== 'por_revision') ||
            col.count > 0 ||
            verPagadas ||
            filtroEstadoCxp === 'pagada' ||
            (col.id === 'por_revision' && filtroEstadoCxp === 'por_revision'),
        );
        return (
          <>
            {modoVista === 'kanban' && tipo === 'por_pagar' ? (
              <ComprasKanbanBoard
                columnas={colsCxp}
                selectedIds={marcadas}
                onToggleSelect={alternarMarca}
                onToggleColumna={(ids, allCol) => {
                  setMarcadas((prev) => {
                    const next = new Set(prev);
                    ids.forEach((id) => (allCol ? next.delete(id) : next.add(id)));
                    return next;
                  });
                }}
                onSelectItem={(it) => setDetalleModalId(it.id)}
              />
            ) : modoVista === 'lista' ? (
              <ComprasListaTable
                filas={construirFilasLista(itemsVistaCuentas).filas}
                selectedIds={marcadas}
                onToggleSelect={alternarMarca}
                onToggleAll={() => {
                  const allM = lista.length > 0 && lista.every((x) => marcadas.has(x.id));
                  setMarcadas((prev) => {
                    const next = new Set(prev);
                    lista.forEach((x) => (allM ? next.delete(x.id) : next.add(x.id)));
                    return next;
                  });
                }}
                onSelectItem={(it) => setDetalleModalId(it.id)}
              />
            ) : (
              <>
                {lista.slice(0, limiteTarjetasCxp).map((c) => renderTarjetaCuenta(c, false))}
                {lista.length > limiteTarjetasCxp ? (
                  <View
                    style={{
                      marginVertical: spacing.sm,
                      padding: spacing.sm,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
                      Mostrando {Math.min(limiteTarjetasCxp, lista.length)} de {lista.length} cuentas (los totales y reportes incluyen las {lista.length} completas)
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => setLimiteTarjetasCxp((n) => n + PAGE_CARDS_CXP)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: radius.pill,
                          backgroundColor: colors.brand,
                        }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>
                          ⬇️ Mostrar {Math.min(PAGE_CARDS_CXP, lista.length - limiteTarjetasCxp)} cuentas más
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setLimiteTarjetasCxp(lista.length)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 8,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: colors.brand,
                          backgroundColor: colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                          📋 Ver todas ({lista.length})
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </>
            )}
            <ComprasDetalleModal
              visible={Boolean(detalleCta)}
              titulo={detalleCta ? (() => {
                const codsDet = formatearCodigosCompra({
                  ocCode: detalleCta.ocCode,
                  reqCode: detalleCta.traza?.reqCode,
                  cuentaCode: detalleCta.code,
                  fallbackDoc: detalleCta.documento,
                  fallback: '',
                });
                return `${detalleCta.contraparte}${codsDet.codigoPrincipal ? ` · ${codsDet.codigoPrincipal}` : ''}`;
              })() : ''}
              subtitulo={detalleCta ? (() => {
                const codsDet = formatearCodigosCompra({
                  ocCode: detalleCta.ocCode,
                  reqCode: detalleCta.traza?.reqCode,
                  cuentaCode: detalleCta.code,
                  fallbackDoc: detalleCta.documento,
                  fallback: '',
                });
                return `${codsDet.codigoOrigen ? `Ref: ${codsDet.codigoOrigen} · ` : ''}${detalleCta.empresaNombre} · ${detalleCta.concepto || 'Cuenta'}`;
              })() : null}
              onClose={() => setDetalleModalId(null)}
            >
              {detalleCta ? renderTarjetaCuenta(detalleCta, true) : null}
            </ComprasDetalleModal>
          </>
        );
      })()}

      {/* ── Modal: alta / edición ─────────────────────────────────────────── */}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <ScrollView>
            <SectionTitle>{edit ? 'Editar cuenta' : `Nueva cuenta ${cfg.label.toLowerCase()}`}</SectionTitle>

            {atadaReq ? (
              <Card>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>🔗 Se sincroniza con {reqAtado?.code || 'su requerimiento'}</Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>El proveedor, la empresa y la prioridad que cambies aquí pasan al requerimiento y a su orden (y al revés). El monto sale de los renglones del requerimiento.</Text>
              </Card>
            ) : null}

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>{cfg.contraparteLabel}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>{proveedorBloqueado ? '🔒 La cuenta ya está pagada: el proveedor queda como se pagó. Para cambiarlo, primero revierte el pago.' : cfg.contraparteHint}</Text>
              {tipo === 'por_cobrar' && !proveedorBloqueado ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                  {([
                    ['empresa', '🏢 Empresa'],
                    ['aliado', '🤝 Aliado'],
                    ['persona', '👤 Persona / Libre'],
                  ] as const).map(([tk, tlbl]) => {
                    const on = contraparteTipoCxc === tk;
                    return (
                      <TouchableOpacity
                        key={`ct-cxc-${tk}`}
                        onPress={() => {
                          setContraparteTipoCxc(tk);
                          if (tk !== 'empresa') setContraparteId(null);
                        }}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: on ? colors.brand : colors.border,
                          backgroundColor: on ? colors.brand : colors.surface,
                        }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{tlbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}

              {tipo === 'por_cobrar' && contraparteTipoCxc === 'aliado' ? (
                <View style={{ gap: 6 }}>
                  <TextInput
                    value={aliadoBusqForm}
                    onChangeText={setAliadoBusqForm}
                    placeholder="🔎 Buscar aliado por nombre u organización…"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {aliadosCxc
                      .filter((a) => !aliadoBusqForm.trim() || norm(`${a.nombre} ${a.organizacion ?? ''}`).includes(norm(aliadoBusqForm)))
                      .slice(0, 16)
                      .map((a) => {
                        const etiqueta = a.organizacion ? `${a.nombre} (${a.organizacion})` : a.nombre;
                        const on = norm(contraparteLibreCxc) === norm(etiqueta);
                        return (
                          <TouchableOpacity
                            key={a.id}
                            onPress={() => setContraparteLibreCxc(etiqueta)}
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: on ? colors.brand : colors.border,
                              backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                              🤝 {etiqueta}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                  <TextInput
                    value={contraparteLibreCxc}
                    onChangeText={setContraparteLibreCxc}
                    placeholder="Nombre del aliado seleccionado o escribe uno…"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />
                </View>
              ) : tipo === 'por_cobrar' && contraparteTipoCxc === 'persona' ? (
                <View style={{ gap: 6 }}>
                  {contactosAlimCxc.length > 0 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {contactosAlimCxc.slice(0, 14).map((ct) => {
                        const on = norm(contraparteLibreCxc) === norm(ct.nombre);
                        return (
                          <TouchableOpacity
                            key={ct.id}
                            onPress={() => setContraparteLibreCxc(ct.nombre)}
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 5,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: on ? colors.brand : colors.border,
                              backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                              👤 {ct.nombre}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                  <TextInput
                    value={contraparteLibreCxc}
                    onChangeText={setContraparteLibreCxc}
                    placeholder="Nombre de la persona, contacto o cliente…"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />
                </View>
              ) : (
                <SupplierListPicker
                  items={maestro}
                  value={contraparteId}
                  onChange={setContraparteId}
                  disabled={proveedorBloqueado}
                  icon={tipo === 'por_pagar' ? '🏭' : '🏢'}
                  placeholder={
                    tipo === 'por_pagar'
                      ? '🔎 Toca para buscar y elegir proveedor…'
                      : '🔎 Toca para buscar y elegir empresa…'
                  }
                  emptyMessage={
                    tipo === 'por_pagar'
                      ? 'No hay proveedores registrados. Créalos en Compras → Proveedores.'
                      : 'No hay empresas registradas.'
                  }
                />
              )}
            </Card>

            {/* Empresa asociada a la cuenta (para compras: qué empresa gasta / para cobros: empresa receptora) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                {tipo === 'por_pagar' ? '🏢 Empresa solicitante / destino de la compra (opcional)' : '🏢 Empresa receptora del cobro'}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
                {tipo === 'por_pagar'
                  ? 'Permite filtrar las deudas por empresa (ej. Golden Touch, Liccione, SOS La Guaira, etc.). Si proviene de un requerimiento se detecta automáticamente.'
                  : 'Empresa receptora asociada a la cuenta.'}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => setEmpresaFormId(null)}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: !empresaFormId ? colors.brand : colors.border,
                    backgroundColor: !empresaFormId ? colors.brand : colors.surfaceAlt,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <Text style={{ color: !empresaFormId ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                    Sin asignar / Detección automática
                  </Text>
                </TouchableOpacity>
                {companies.map((co) => {
                  const on = empresaFormId === co.id;
                  return (
                    <TouchableOpacity
                      key={co.id}
                      onPress={() => setEmpresaFormId(co.id)}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.xs,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                        {co.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Concepto (por qué se debe)</Text>
              <TextInput value={concepto} onChangeText={setConcepto} autoCapitalize="sentences" placeholder="Ej. Repuestos factura 0123" placeholderTextColor={colors.muted} style={inputStyle} />
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Nº de factura / control (opcional)</Text>
              <TextInput value={documento} onChangeText={setDocumento} autoCapitalize="none" placeholder="Ej. F-00123" placeholderTextColor={colors.muted} style={inputStyle} />
            </Card>

            {tipo === 'por_pagar' ? (
              <Card>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800' }}>
                    🚜 Máquina / Vehículo u Obra (para Reporte por Equipo)
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setDesgloseEqForm((prev) => [
                        ...prev,
                        {
                          destino_tipo: 'maquinaria',
                          machinery_id: null,
                          vehicle_id: null,
                          area_obra: null,
                          equipo_label: '',
                          placa: null,
                          sistema: 'MOTOR',
                          tipo_gasto: 'mano_obra',
                          detalle: '',
                          monto_usd: prev.length === 0 ? parseNum(monto) : 0,
                          factura_nro: documento.trim() || null,
                        },
                      ])
                    }
                    style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}
                  >
                    <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 11.5 }}>
                      ＋ Asignar equipo / reparación
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
                  Vincula a qué máquina o vehículo (con su Placa) pertenece este gasto y qué parte se reparó (motor, caja, cajetín, cámaras…). Puedes agregar varios si una factura cubre más de un equipo o arreglo.
                </Text>

                {desgloseEqForm.map((itemEq, idxEq) => {
                  const abiertoPick = pickEqIdx === idxEq;
                  return (
                    <View
                      key={idxEq}
                      style={{
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        backgroundColor: colors.surfaceAlt,
                        padding: spacing.sm,
                        marginTop: 6,
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                          Renglón de equipo #{idxEq + 1}
                        </Text>
                        <TouchableOpacity
                          onPress={() => {
                            if (pickEqIdx === idxEq) setPickEqIdx(null);
                            setDesgloseEqForm((prev) => prev.filter((_, k) => k !== idxEq));
                          }}
                        >
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>✕ Quitar</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {([
                          ['maquinaria', '🚜 Maquinaria / Camión'],
                          ['vehiculo', '🚗 Carro / Moto'],
                          ['obra', '🧱 Obra / Construcción'],
                        ] as const).map(([dt, lbl]) => {
                          const on = itemEq.destino_tipo === dt;
                          return (
                            <TouchableOpacity
                              key={dt}
                              onPress={() =>
                                setDesgloseEqForm((prev) =>
                                  prev.map((x, k) =>
                                    k === idxEq
                                      ? {
                                          ...x,
                                          destino_tipo: dt,
                                          machinery_id: dt === 'maquinaria' ? x.machinery_id : null,
                                          vehicle_id: dt === 'vehiculo' ? x.vehicle_id : null,
                                          area_obra: dt === 'obra' ? x.area_obra || 'BASE GENERAL' : null,
                                          equipo_label: dt === 'obra' ? etiquetaObraDestino(x.area_obra || 'BASE GENERAL') : '',
                                        }
                                      : x,
                                  ),
                                )
                              }
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.brand : colors.border,
                                backgroundColor: on ? colors.brand : colors.surface,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{lbl}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {itemEq.destino_tipo === 'obra' ? (
                        <TextInput
                          value={itemEq.area_obra ?? ''}
                          onChangeText={(t) =>
                            setDesgloseEqForm((prev) =>
                              prev.map((x, k) =>
                                k === idxEq ? { ...x, area_obra: t.toUpperCase(), equipo_label: etiquetaObraDestino(t) } : x,
                              ),
                            )
                          }
                          placeholder="Área o frente de obra (ej. REPARACIÓN GALPÓN)…"
                          placeholderTextColor={colors.muted}
                          autoCapitalize="characters"
                          style={inputStyle}
                        />
                      ) : (
                        <>
                          <TouchableOpacity
                            onPress={() => {
                              setBusqEqForm('');
                              setPickEqIdx(abiertoPick ? null : idxEq);
                            }}
                            style={{
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: itemEq.equipo_label ? colors.brand : colors.border,
                              borderRadius: radius.md,
                              padding: spacing.sm,
                            }}
                          >
                            <Text style={{ color: itemEq.equipo_label ? colors.text : colors.muted, fontWeight: itemEq.equipo_label ? '800' : '400', fontSize: 12.5 }}>
                              {itemEq.destino_tipo === 'vehiculo' ? '🚗 ' : '🚜 '}
                              {itemEq.equipo_label || 'Toca para buscar y elegir unidad con su Placa…'}
                            </Text>
                          </TouchableOpacity>

                          {abiertoPick ? (
                            <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, padding: 8, gap: 4 }}>
                              <TextInput
                                value={busqEqForm}
                                onChangeText={setBusqEqForm}
                                placeholder="🔎 Escribe código (Payloader), placa, serial (0889) o marca…"
                                placeholderTextColor={colors.muted}
                                style={inputStyle}
                              />
                              <View style={{ maxHeight: 190 }}>
                                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                  {(itemEq.destino_tipo === 'vehiculo'
                                    ? vehicles.filter((v) => coincideBusquedaVehiculo(v, busqEqForm)).slice(0, 40)
                                    : machinery.filter((m) => coincideBusquedaMaquinaria(m, busqEqForm)).slice(0, 40)
                                  ).map((u: any) => {
                                    const esVeh = itemEq.destino_tipo === 'vehiculo';
                                    const lblU = esVeh ? etiquetaVehiculoConPlaca(u) : etiquetaMaquinariaConPlaca(u);
                                    return (
                                      <TouchableOpacity
                                        key={u.id}
                                        onPress={() => {
                                          setDesgloseEqForm((prev) =>
                                            prev.map((x, k) =>
                                              k === idxEq
                                                ? {
                                                    ...x,
                                                    machinery_id: esVeh ? null : u.id,
                                                    vehicle_id: esVeh ? u.id : null,
                                                    placa: placaVisible(u.plate),
                                                    equipo_label: lblU,
                                                  }
                                                : x,
                                            ),
                                          );
                                          setPickEqIdx(null);
                                        }}
                                        style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}
                                      >
                                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{lblU}</Text>
                                      </TouchableOpacity>
                                    );
                                  })}
                                </ScrollView>
                              </View>
                            </View>
                          ) : null}
                        </>
                      )}

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                        {([
                          ['mano_obra', '👷 Mano de Obra'],
                          ['repuesto', '🔩 Repuesto'],
                        ] as const).map(([tg, lbl]) => {
                          const on = (itemEq.tipo_gasto || 'mano_obra') === tg;
                          return (
                            <TouchableOpacity
                              key={tg}
                              onPress={() =>
                                setDesgloseEqForm((prev) => prev.map((x, k) => (k === idxEq ? { ...x, tipo_gasto: tg } : x)))
                              }
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.accent : colors.border,
                                backgroundColor: on ? colors.accent : colors.surface,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: on ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 11 }}>{lbl}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                        {SISTEMAS_INTERVENCION.map((s) => {
                          const on = norm(itemEq.sistema) === norm(s.key);
                          return (
                            <TouchableOpacity
                              key={s.key}
                              onPress={() =>
                                setDesgloseEqForm((prev) => prev.map((x, k) => (k === idxEq ? { ...x, sistema: s.key } : x)))
                              }
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.brand : colors.border,
                                backgroundColor: on ? colors.brand : colors.surface,
                                paddingHorizontal: 9,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 10.5 }}>{s.label}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        <TextInput
                          value={itemEq.detalle ?? ''}
                          onChangeText={(t) =>
                            setDesgloseEqForm((prev) => prev.map((x, k) => (k === idxEq ? { ...x, detalle: t } : x)))
                          }
                          placeholder="Trabajo / repuesto específico (opcional)…"
                          placeholderTextColor={colors.muted}
                          style={[inputStyle, { flex: 2, minWidth: 170 }]}
                        />
                        {desgloseEqForm.length > 1 ? (
                          <TextInput
                            value={itemEq.monto_usd ? String(itemEq.monto_usd) : ''}
                            onChangeText={(t) =>
                              setDesgloseEqForm((prev) =>
                                prev.map((x, k) => (k === idxEq ? { ...x, monto_usd: parseNum(t) } : x)),
                              )
                            }
                            keyboardType="decimal-pad"
                            placeholder="Monto $"
                            placeholderTextColor={colors.muted}
                            style={[inputStyle, { flex: 1, minWidth: 95 }]}
                          />
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </Card>
            ) : null}

            <Card>
              <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800', marginBottom: 4 }}>
                💰 Monto e IVA (USD)
              </Text>
              {atadaReq ? (
                <View style={{ gap: 4 }}>
                  <TextInput value={monto} editable={false} keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.muted} style={[inputStyle, { opacity: 0.7 }]} />
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    🔒 Monto derivado de los renglones de {reqAtado?.code || 'su requerimiento'}: si requiere cambio, edítalo en el requerimiento.
                  </Text>
                  {(() => {
                    const reqObj = reqAtado || (edit ? requirements.find((r) => r.id === edit.inventory_requirement_id) : null);
                    if (!reqObj || !Array.isArray(reqObj.items) || reqObj.items.length === 0) return null;
                    const lineTot = (it: RequirementLine) => totalUsdLinea(it, tasaBcv);
                    const sub = Math.round(reqObj.items.reduce((s, it) => s + lineTot(it), 0) * 100) / 100;
                    const exe = Math.round(reqObj.items.reduce((s, it) => it.exento ? s + lineTot(it) : s, 0) * 100) / 100;
                    const base = Math.max(0, Math.round((sub - exe) * 100) / 100);
                    const alic = reqObj.iva_alicuota != null ? Number(reqObj.iva_alicuota) : 16;
                    const mIva = alic > 0 ? Math.round(base * (alic / 100) * 100) / 100 : 0;
                    const totCalc = Math.round((sub + mIva) * 100) / 100;
                    return (
                      <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 8, marginTop: 4, gap: 2 }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          📊 Desglose del Requerimiento:
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                          Subtotal: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(sub)}</Text>
                          {exe > 0 ? ` · Exento: ${usd(exe)}` : ''} · Base: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(base)}</Text> · IVA ({alic}%): <Text style={{ color: colors.text, fontWeight: '800' }}>+{usd(mIva)}</Text>
                        </Text>
                        <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '900', marginTop: 2 }}>
                          Total Requerimiento: {usd(totCalc)} USD
                        </Text>
                      </View>
                    );
                  })()}
                </View>
              ) : (
                <View style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Alícuota de IVA a aplicar:</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {(['16', '8', '0'] as const).map((alic) => {
                        const on = aplicaIvaForm && alicuotaIvaForm === alic;
                        return (
                          <TouchableOpacity
                            key={alic}
                            onPress={() => {
                              setAplicaIvaForm(alic !== '0');
                              setAlicuotaIvaForm(alic);
                              const b = parseNum(montoBaseForm || monto);
                              if (b > 0) {
                                const factor = 1 + (Number(alic) / 100);
                                const nuevoTot = Math.round(b * factor * 100) / 100;
                                setMonto(String(nuevoTot));
                              }
                            }}
                            style={{
                              backgroundColor: on ? colors.brand : colors.surfaceAlt,
                              borderWidth: 1,
                              borderColor: on ? colors.brand : colors.border,
                              borderRadius: radius.pill,
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                            }}
                          >
                            <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                              {alic === '0' ? 'Exento (0%)' : `${alic}%`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>Subtotal / Base (sin IVA):</Text>
                  <TextInput
                    value={montoBaseForm}
                    onChangeText={(txt) => {
                      setMontoBaseForm(txt);
                      const baseNum = parseNum(txt);
                      const alicNum = aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0;
                      const tot = Math.round(baseNum * (1 + (alicNum / 100)) * 100) / 100;
                      setMonto(tot > 0 ? String(tot) : txt);
                    }}
                    keyboardType="numeric"
                    placeholder="0.00"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />

                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>Monto Total a Pagar (con IVA incluido):</Text>
                  <TextInput
                    value={monto}
                    onChangeText={(txt) => {
                      setMonto(txt);
                      const totNum = parseNum(txt);
                      const alicNum = aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0;
                      if (alicNum > 0 && totNum > 0) {
                        const b = Math.round((totNum / (1 + (alicNum / 100))) * 100) / 100;
                        setMontoBaseForm(String(b));
                      } else {
                        setMontoBaseForm(txt);
                      }
                    }}
                    keyboardType="numeric"
                    placeholder="0.00"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />

                  {(() => {
                    const totalNum = parseNum(monto);
                    const alicNum = aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0;
                    if (!(totalNum > 0)) return null;
                    const subCalculado = alicNum > 0 ? Math.round((totalNum / (1 + (alicNum / 100))) * 100) / 100 : totalNum;
                    const ivaCalculado = Math.round((totalNum - subCalculado) * 100) / 100;
                    return (
                      <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: 8, marginTop: 4, gap: 2 }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          📊 Resumen de la Cuenta:
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                          Subtotal: <Text style={{ color: colors.text, fontWeight: '700' }}>{usd(subCalculado)}</Text>
                          {alicNum > 0 ? ` · IVA (${alicNum}%): ` : ' · Sin IVA'}
                          {alicNum > 0 ? <Text style={{ color: colors.text, fontWeight: '800' }}>+{usd(ivaCalculado)}</Text> : null}
                        </Text>
                        <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginTop: 2 }}>
                          Total a Pagar: {usd(totalNum)} USD
                          {tasaBcv ? ` · ≈ ${fmtBs(bsFromUsd(totalNum, tasaBcv))}` : ''}
                        </Text>
                      </View>
                    );
                  })()}

                  {tipo === 'por_pagar' ? (
                    <IslrRetencionField
                      activo={islrForm.activo}
                      codigo={islrForm.codigo}
                      pct={islrForm.pct}
                      onChange={setIslrForm}
                      empresaNombre={empresaFormId ? (companies.find((co) => co.id === empresaFormId)?.name ?? null) : null}
                      totalFacturaUsd={parseNum(monto)}
                      alicuotaIva={aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0}
                      tasaBs={tasaBcv}
                    />
                  ) : null}

                  {tipo === 'por_cobrar' ? (
                    <View style={{ marginTop: spacing.sm, borderWidth: 1, borderColor: '#C084FC', borderRadius: radius.md, backgroundColor: '#FAF5FF', padding: spacing.sm, gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => {
                          const next = !formDescActivo;
                          setFormDescActivo(next);
                          if (next && !formMontoBruto) setFormMontoBruto(monto);
                        }}
                        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <Text style={{ color: '#6B21A8', fontWeight: '900', fontSize: 12.5 }}>
                          🏷️ {formDescActivo ? 'Descuento activado' : '¿Aplicar descuento a este aliado / empresa / persona?'}
                        </Text>
                        <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 11.5 }}>
                          {formDescActivo ? '▼ Quitar' : '+ Agregar'}
                        </Text>
                      </TouchableOpacity>
                      {formDescActivo ? (
                        <View style={{ gap: 6 }}>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>Monto bruto original (USD):</Text>
                          <TextInput
                            value={formMontoBruto}
                            onChangeText={(txt) => {
                              setFormMontoBruto(txt);
                              const b = parseNum(txt);
                              const v = parseNum(formDescValor);
                              if (b > 0) setMonto(String(calcularDescuentoCxc(b, formDescTipo, v).neto));
                            }}
                            keyboardType="numeric"
                            placeholder="Ej: 150.00"
                            placeholderTextColor={colors.muted}
                            style={inputStyle}
                          />
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {([
                              ['usd', '💵 Descuento fijo ($)'],
                              ['pct', '％ Porcentaje (%)'],
                            ] as const).map(([dt, dl]) => {
                              const on = formDescTipo === dt;
                              return (
                                <TouchableOpacity
                                  key={`fdesc-${dt}`}
                                  onPress={() => {
                                    setFormDescTipo(dt);
                                    const b = parseNum(formMontoBruto) || parseNum(monto);
                                    const v = parseNum(formDescValor);
                                    if (b > 0) setMonto(String(calcularDescuentoCxc(b, dt, v).neto));
                                  }}
                                  style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: radius.pill,
                                    borderWidth: 1,
                                    borderColor: on ? '#7C3AED' : colors.border,
                                    backgroundColor: on ? '#7C3AED' : colors.surface,
                                  }}
                                >
                                  <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>{dl}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                          <TextInput
                            value={formDescValor}
                            onChangeText={(txt) => {
                              setFormDescValor(txt);
                              const b = parseNum(formMontoBruto) || parseNum(monto);
                              const v = parseNum(txt);
                              if (b > 0) setMonto(String(calcularDescuentoCxc(b, formDescTipo, v).neto));
                            }}
                            keyboardType="numeric"
                            placeholder={formDescTipo === 'pct' ? 'Porcentaje de descuento (ej: 10)' : 'Monto a descontar en USD (ej: 25)'}
                            placeholderTextColor={colors.muted}
                            style={inputStyle}
                          />
                          <TextInput
                            value={formDescMotivo}
                            onChangeText={setFormDescMotivo}
                            placeholder="Motivo del descuento (opcional, ej: Acuerdo aliado)"
                            placeholderTextColor={colors.muted}
                            style={inputStyle}
                          />
                          {(() => {
                            const b = parseNum(formMontoBruto) || parseNum(monto);
                            const v = parseNum(formDescValor);
                            const cD = calcularDescuentoCxc(b, formDescTipo, v);
                            return (
                              <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 12 }}>
                                Bruto {usd(cD.bruto)} − Descuento {usd(cD.descuentoUsd)} ({cD.porcentajeReal}%) = Neto a cobrar {usd(cD.neto)}
                              </Text>
                            );
                          })()}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              )}
            </Card>

            {tipo === 'por_pagar' && !formContadoYaPagada ? (
              <Card>
                <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800', marginBottom: 2 }}>
                  ⚖️ Cotizaciones Comparativas (1 o varias ofertas)
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 4 }}>
                  Puedes cargar aquí mismo 2 o más cotizaciones con proveedor, precio, moneda (USD, Bs., EUR, COP…) y sus PDFs/fotos. Al elegir una como ganadora se rellenan automáticamente el proveedor y el monto de esta cuenta.
                </Text>
                <ComparativaCotizacionesBox
                  cotizaciones={cotizacionesDraftEfectivas}
                  rateBcv={tasaBcv || 0}
                  ivaAlicuota={aplicaIvaForm ? (Number(alicuotaIvaForm) || 0) : 0}
                  canManage={!proveedorBloqueado}
                  canSelectWinner={!proveedorBloqueado && !atadaReq}
                  onOpenModal={() => setDraftCotizacionesModalOpen(true)}
                  onSelectWinner={async (ganadora, todas) => {
                    await aplicarCotizacionesEnDraftCxp(todas, ganadora);
                    toast.success(`Oferta de "${ganadora.supplier_name}" aplicada al formulario.`);
                  }}
                />
              </Card>
            ) : null}

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Fecha de emisión (AAAA-MM-DD)</Text>
              <TextInput value={emision} onChangeText={setEmision} placeholder={hoy} placeholderTextColor={colors.muted} style={inputStyle} />
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Fecha de vencimiento (AAAA-MM-DD, opcional)</Text>
              <TextInput value={vence} onChangeText={setVence} placeholder="Sin fecha = no vence" placeholderTextColor={colors.muted} style={inputStyle} />
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs, flexWrap: 'wrap' }}>
                {([['Hoy', 0], ['15 días', 15], ['30 días', 30], ['60 días', 60]] as const).map(([lbl, d]) => (
                  <TouchableOpacity key={lbl} onPress={() => setVence(masDias(fechaValida(emision) ? emision : hoy, d))} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginBottom: 4 }}>
                💳 Condiciones de pago (visible directo para Pagos)
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
                Toca una o varias opciones rápidas o escribe la condición específica de este servicio / compra:
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {CONDICIONES_PAGO_CHIPS.map((chipLabel) => {
                  const activo = condicionesPago.toUpperCase().includes(chipLabel.toUpperCase());
                  return (
                    <TouchableOpacity
                      key={chipLabel}
                      onPress={() => {
                        const next = toggleChipCondicionPago(condicionesPago, chipLabel);
                        setCondicionesPago(next);
                        const diasCred = detectarDiasCreditoChip(chipLabel);
                        if (diasCred !== null && !activo) {
                          setVence(masDias(fechaValida(emision) ? emision : hoy, diasCred));
                        }
                      }}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: activo ? colors.brand : colors.border,
                        backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                        {activo ? `✓ ${chipLabel}` : chipLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={condicionesPago}
                onChangeText={setCondicionesPago}
                autoCapitalize="sentences"
                placeholder="Ej. 50% de adelanto para iniciar y 50% al entregar factura · Transferencia Bs BCV…"
                placeholderTextColor={colors.muted}
                style={inputStyle}
              />
            </Card>

            {tipo === 'por_pagar' && PLAN_PAGO_ACTIVO ? (
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800' }}>
                    📋 Plan de pago (cuotas / tramos en US$ y Bs.)
                  </Text>
                  {draftPlanPago ? (
                    <TouchableOpacity onPress={() => setDraftPlanPago(null)}>
                      <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700' }}>✕ Quitar plan</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                {draftPlanPago && draftPlanPago.partes.length > 0 ? (
                  <View style={{ gap: 3, marginBottom: 8 }}>
                    {draftPlanPago.partes.map((p, idx) => (
                      <Text key={p.id || idx} style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                        • {tituloParte(p, idx)}: {lineaParte(p, tasaBcv)}
                      </Text>
                    ))}
                  </View>
                ) : (
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 8 }}>
                    Opcional. Programa pago único o fraccionado en cuotas (porcentaje o monto directo) con tasa BCV / sistema.
                  </Text>
                )}
                <TouchableOpacity
                  onPress={() => {
                    const m = parseNum(monto);
                    if (!(m > 0)) {
                      toast.info('Primero ingresa el monto total de la cuenta para configurar el plan de pago.');
                      return;
                    }
                    setDraftPlanModalOpen(true);
                  }}
                  style={{
                    backgroundColor: colors.primary + '1A',
                    borderWidth: 1,
                    borderColor: colors.primary,
                    borderRadius: radius.md,
                    paddingVertical: 10,
                    paddingHorizontal: spacing.md,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                    {draftPlanPago ? '✏️ Editar plan de pago' : '📋 Configurar plan de pago'}
                  </Text>
                </TouchableOpacity>
              </Card>
            ) : null}

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>📝 Nota / Instrucciones para Pagos (opcional)</Text>
              <TextInput
                value={nota}
                onChangeText={setNota}
                autoCapitalize="sentences"
                multiline
                placeholder="Observación, datos bancarios o aclaratoria para quien va a pagar…"
                placeholderTextColor={colors.muted}
                style={[inputStyle, { minHeight: 58, textAlignVertical: 'top' }]}
              />
            </Card>

            {/* Prioridad (opcional) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Prioridad (opcional)</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                {(['alta', 'media', 'baja'] as const).map((p) => {
                  const on = prioridad === p;
                  const t = toneSoft(colors, PRIORIDAD_INFO[p].tone);
                  return (
                    <TouchableOpacity key={p} onPress={() => setPrioridad(on ? null : p)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? t.border : colors.border, backgroundColor: on ? t.bg : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                      <Text style={{ color: on ? t.text : colors.text, fontWeight: '800', fontSize: 12 }}>{PRIORIDAD_INFO[p].label}</Text>
                    </TouchableOpacity>
                  );
                })}
                {prioridad ? (
                  <TouchableOpacity onPress={() => setPrioridad(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                    <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Quitar ✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>

            {/* Atar a una orden de compra / solicitud (opcional, desplegable compacto) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Atar a una compra / solicitud (orden, opcional)</Text>
              {atadaReq ? (
                <Text style={{ color: colors.muted, fontSize: 13 }}>🔗 Atada a la orden de {reqAtado?.code || 'su requerimiento'}: el vínculo no se cambia aquí.</Text>
              ) : orders.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 13 }}>No hay órdenes de compra registradas todavía.</Text>
              ) : (
                <OrderLinkPicker
                  orders={orders}
                  requirements={requirements}
                  suppliers={suppliers}
                  companies={companies}
                  contraparteId={contraparteId}
                  value={orderId}
                  onChange={setOrderId}
                />
              )}
            </Card>

            {/* Presupuesto / Cotizaciones (uno o varios archivos, imagen o PDF) */}
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800' }}>
                  📄 Presupuesto / Cotizaciones (uno o varios archivos)
                </Text>
                {presupuestos.length > 0 && (
                  <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800' }}>
                      {presupuestos.length} adjunto{presupuestos.length === 1 ? '' : 's'}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
                Adjunta fotos o documentos en PDF del presupuesto o cotizaciones recibidas del proveedor (puedes subir varios archivos).
              </Text>

              <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: presupuestos.length > 0 ? spacing.sm : 0 }}>
                <TouchableOpacity
                  onPress={tomarFotoPresupuesto}
                  disabled={subiendoPresupuesto}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                    opacity: subiendoPresupuesto ? 0.6 : 1,
                  }}
                >
                  <Text style={{ fontSize: 14 }}>📷</Text>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Tomar foto</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={subirArchivosPresupuesto}
                  disabled={subiendoPresupuesto}
                  style={{
                    flex: 1,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    gap: 6,
                    opacity: subiendoPresupuesto ? 0.6 : 1,
                  }}
                >
                  <Text style={{ fontSize: 14 }}>📁</Text>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                    {subiendoPresupuesto ? 'Subiendo…' : 'Subir archivo(s)'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Lista de archivos adjuntos */}
              {presupuestos.length > 0 && (
                <View style={{ gap: 6, marginTop: spacing.xs }}>
                  {presupuestos.map((p, idx) => (
                    <View
                      key={p.id || `pre-${idx}-${p.url}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.sm,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 6,
                        gap: spacing.sm,
                      }}
                    >
                      <Text style={{ fontSize: 14 }}>{p.kind === 'pdf' ? '📄' : '🖼️'}</Text>
                      <TouchableOpacity
                        onPress={() => abrirVisor(p.url, p.name || 'Soporte adjunto', p.kind)}
                        style={{ flex: 1 }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}
                        >
                          {p.name || `Presupuesto #${idx + 1}`}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => abrirVisor(p.url, p.name || 'Soporte adjunto', p.kind)}
                        style={{ paddingHorizontal: 6, paddingVertical: 2 }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>Ver</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => quitarPresupuesto(idx)}
                        style={{ paddingHorizontal: 6, paddingVertical: 2 }}
                      >
                        <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            {/* Factura (archivo imagen/PDF, opcional) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Factura (imagen o PDF, opcional)</Text>
              {facturaUrl ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                  <TouchableOpacity onPress={() => abrirVisor(facturaUrl, 'Factura adjunta')} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>📎 Ver factura adjunta</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={subirFactura} disabled={subiendoFactura} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                    <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{subiendoFactura ? 'Subiendo…' : 'Reemplazar'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFacturaUrl(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>Quitar ✕</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={subirFactura} disabled={subiendoFactura} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoFactura ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoFactura ? 'Subiendo…' : '📎 Adjuntar factura'}</Text>
                </TouchableOpacity>
              )}
            </Card>

            {/* Recibo / Comprobante de Pago (archivo imagen/PDF, opcional) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>💳 Recibo o Comprobante de Pago (transferencia / banco / recibo, opcional)</Text>
              {reciboPagoUrl ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                  <TouchableOpacity onPress={() => abrirVisor(reciboPagoUrl, 'Comprobante de pago')} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>💳 Ver recibo adjunto</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={subirReciboPago} disabled={subiendoReciboPago} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                    <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{subiendoReciboPago ? 'Subiendo…' : 'Reemplazar'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setReciboPagoUrl(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>Quitar ✕</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={subirReciboPago} disabled={subiendoReciboPago} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoReciboPago ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoReciboPago ? 'Subiendo…' : '💳 Adjuntar recibo de pago'}</Text>
                </TouchableOpacity>
              )}
            </Card>

            {!edit && tipo === 'por_pagar' ? (
              <Card>
                <TouchableOpacity
                  onPress={() => setFormContadoYaPagada((v) => !v)}
                  activeOpacity={0.85}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: formContadoYaPagada ? colors.warningSoftBg : colors.surfaceAlt,
                    borderWidth: 1.5,
                    borderColor: formContadoYaPagada ? colors.warningSoftBorder : colors.border,
                  }}
                >
                  <Text style={{ fontSize: 18, color: formContadoYaPagada ? colors.warningSoftText : colors.muted }}>
                    {formContadoYaPagada ? '☑' : '☐'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: formContadoYaPagada ? colors.warningSoftText : colors.text, fontWeight: '900', fontSize: 13 }}>
                      💵 Compra de contado ya pagada (enviar a «🔎 Pagadas — Por revisión de {aprobadoresLabel}»)
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                      Se registra con saldo $0.00 (no infla la deuda pendiente) y queda en la bandeja de revisión post-pago para auditoría de {aprobadoresLabel}.
                    </Text>
                  </View>
                </TouchableOpacity>
              </Card>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardar} disabled={busy} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : edit ? 'Guardar cambios' : 'Guardar cuenta'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: abono (pago parcial) ───────────────────────────────────── */}
      <Modal visible={!!abonoDe} animationType="slide" onRequestClose={() => setAbonoDe(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>Registrar abono</SectionTitle>
            {abonoDe ? (
              <>
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{abonoDe.contraparte}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{abonoDe.concepto}</Text>
                  <Text style={{ color: colors.brandText, fontWeight: '800', marginTop: spacing.xs, fontVariant: ['tabular-nums'] as any }}>
                    Saldo actual: {usd(abonoDe.saldo)}
                    {abonoDe.saldo > 0 && bsDe(abonoDe).fijo
                      ? ` · ${abonoDe.saldo >= (Number(abonoDe.monto) || 0) ? '' : '≈ '}${fmtBs(bsDe(abonoDe).saldoBs)} (Bs del requerimiento)`
                      : tasaBcv && abonoDe.saldo > 0 ? ` · ≈ ${fmtBs(bsFromUsd(abonoDe.saldo, tasaBcv))} (BCV: Bs ${tasaBcv.toLocaleString('es-VE')}/$)` : ''}
                  </Text>
                  {(() => {
                    // 📋 02-nov-2026: con plan de pago, el abono se marca contra su parte.
                    const pl = planDeCuenta(abonoDe);
                    if (!pl) return null;
                    const est = estadosPlanDe(abonoDe, pl.plan);
                    return (
                      <View style={{ marginTop: 6, gap: 4 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>¿A qué parte va este abono?</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {est.map((e, i) => {
                            const on = abParteId === e.parte.id;
                            return (
                              <TouchableOpacity key={e.parte.id} disabled={e.pagada}
                                onPress={() => { setAbParteId(on ? null : e.parte.id); if (!on) setAbMonto(String(Math.min(e.faltaUsd, abonoDe.saldo))); }}
                                style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingVertical: 5, paddingHorizontal: spacing.sm, opacity: e.pagada ? 0.5 : 1 }}>
                                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11 }}>
                                  {e.pagada ? '✅ ' : ''}{i + 1}) {tituloParte(e.parte, alicuotaDe(abonoDe))} · falta {usd(e.faltaUsd)}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })()}
                  {abonoDe.infoPago.tieneDatosBancarios || abonoDe.condicionesPago ? (
                    <View style={{ marginTop: 6, padding: 8, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 3 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900' }}>💳 DATOS DE PAGO DEL PROVEEDOR</Text>
                        <TouchableOpacity onPress={() => copiarTextoPortapapeles(abonoDe.infoPago.resumenCopiable)}>
                          <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>📋 Copiar datos</Text>
                        </TouchableOpacity>
                      </View>
                      {abonoDe.condicionesPago ? (
                        <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>⏱️ Condiciones: {abonoDe.condicionesPago}</Text>
                      ) : null}
                      {abonoDe.infoPago.datosBancarios.banco || abonoDe.infoPago.datosBancarios.numeroCuenta ? (
                        <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                          🏦 {abonoDe.infoPago.datosBancarios.banco || 'Banco'} · Cta: {abonoDe.infoPago.datosBancarios.numeroCuenta || '—'} · RIF/CI: {abonoDe.infoPago.datosBancarios.rifTitular || abonoDe.infoPago.datosBancarios.proveedorRif || '—'}
                        </Text>
                      ) : null}
                      {abonoDe.infoPago.datosBancarios.pagoMovilTelefono ? (
                        <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                          📲 Pago Móvil: {abonoDe.infoPago.datosBancarios.pagoMovilBanco || ''} · Tel: {abonoDe.infoPago.datosBancarios.pagoMovilTelefono} · RIF/CI: {abonoDe.infoPago.datosBancarios.pagoMovilCedulaRif || abonoDe.infoPago.datosBancarios.proveedorRif || '—'}
                        </Text>
                      ) : null}
                      {abonoDe.infoPago.datosBancarios.binanceId ? (
                        <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                          🪙 Binance / Zelle: {abonoDe.infoPago.datosBancarios.binanceId}
                        </Text>
                      ) : null}
                      {abonoDe.infoPago.datosBancarios.instruccionesPago ? (
                        <Text selectable style={{ color: colors.muted, fontSize: 11 }}>
                          📝 {abonoDe.infoPago.datosBancarios.instruccionesPago}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </Card>
                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Monto del abono (USD)</Text>
                  <TextInput value={abMonto} onChangeText={setAbMonto} keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.muted} style={inputStyle} />
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Fecha (AAAA-MM-DD)</Text>
                  <TextInput value={abFecha} onChangeText={setAbFecha} placeholder={hoy} placeholderTextColor={colors.muted} style={inputStyle} />
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Método de pago (toca o escribe)</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                    {(['Transferencia Bs (BCV)', 'Pago Móvil', 'Efectivo / Divisas $', 'Zelle', 'Binance / USDT', 'Tasa Euro', 'Punto / Débito'] as const).map((m) => {
                      const on = abMetodo === m;
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => setAbMetodo(on ? '' : m)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{m}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TextInput value={abMetodo} onChangeText={setAbMetodo} autoCapitalize="words" placeholder="Efectivo / Transferencia / Pago Móvil / Binance / Zelle" placeholderTextColor={colors.muted} style={inputStyle} />
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Referencia (opcional)</Text>
                  <TextInput value={abRef} onChangeText={setAbRef} autoCapitalize="none" placeholder="Nº de transferencia / hash / correo" placeholderTextColor={colors.muted} style={inputStyle} />
                </Card>

                {/* Comprobante del abono (opcional) */}
                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>📎 Comprobante de transferencia / pago de este abono (opcional)</Text>
                  {abComprobanteUrl ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                      <TouchableOpacity onPress={() => abrirVisor(abComprobanteUrl, 'Comprobante de abono')} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>📎 Ver soporte adjunto</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setAbComprobanteUrl(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.sm }}>
                        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>Quitar ✕</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity onPress={subirComprobanteAbono} disabled={subiendoAbComprobante} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoAbComprobante ? 0.6 : 1 }}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoAbComprobante ? 'Subiendo…' : '📎 Adjuntar soporte de abono'}</Text>
                    </TouchableOpacity>
                  )}
                </Card>

                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
                  Saldo después del abono: {usd(Math.max(0, abonoDe.saldo - parseNum(abMonto)))}
                </Text>
              </>
            ) : null}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={() => setAbonoDe(null)} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarAbono} disabled={busy} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : 'Guardar abono'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Subir Comprobante(s) de Pago directo desde la tarjeta (1 o más fotos/PDFs) ── */}
      <Modal visible={!!comprobanteDe} animationType="slide" onRequestClose={() => setComprobanteDe(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>💳 Subir Comprobante(s) de Pago</SectionTitle>
            {comprobanteDe ? (
              <>
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{comprobanteDe.contraparte}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{comprobanteDe.concepto}</Text>
                  <Text style={{ color: colors.brandText, fontWeight: '800', marginTop: spacing.xs, fontVariant: ['tabular-nums'] as any }}>
                    Monto: {usd(Number(comprobanteDe.monto) || 0)} · Saldo: {usd(comprobanteDe.saldo)}
                  </Text>
                </Card>

                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
                    Foto(s) o documento(s) del comprobante / transferencia (puedes subir 1 o varios)
                  </Text>
                  {compArchivos.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      {compArchivos.map((arch, idx) => (
                        <View
                          key={`comp-item-${idx}-${arch.url}`}
                          style={{
                            backgroundColor: colors.successSoftBg,
                            borderWidth: 1,
                            borderColor: colors.successSoftBorder,
                            borderRadius: radius.md,
                            padding: spacing.sm,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: spacing.xs,
                          }}
                        >
                          <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={1}>
                            ✓ #{idx + 1} · {arch.nombre || 'Comprobante adjunto'}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                            <TouchableOpacity onPress={() => abrirVisor(arch.url, arch.nombre || `Comprobante #${idx + 1}`, arch.tipo)} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>👁️ Ver</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setCompArchivos((prev) => prev.filter((_, i) => i !== idx))}
                              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                            >
                              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️ Quitar</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                        <TouchableOpacity onPress={() => subirArchivoComprobanteDirecto('camara')} disabled={subiendoComp} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{subiendoComp ? '⏳ Subiendo…' : '📷 + Tomar otra foto'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => subirArchivoComprobanteDirecto('archivo')} disabled={subiendoComp} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{subiendoComp ? '⏳ Subiendo…' : '📎 + Agregar más fotos/PDFs'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <TouchableOpacity onPress={() => subirArchivoComprobanteDirecto('camara')} disabled={subiendoComp} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoComp ? '⏳ Subiendo…' : '📷 Tomar foto'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => subirArchivoComprobanteDirecto('archivo')} disabled={subiendoComp} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoComp ? '⏳ Subiendo…' : '📎 Subir fotos / PDFs'}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </Card>

                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>N° de referencia / comprobante (opcional)</Text>
                  <TextInput value={compRef} onChangeText={setCompRef} placeholder="Ej. Ref #893421 o Voucher 4410" placeholderTextColor={colors.muted} style={inputStyle} />

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Método de pago (opcional)</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                    {(['Transferencia', 'Pago Móvil', 'Binance / USDT', 'Zelle', 'Efectivo'] as const).map((m) => {
                      const on = compMetodo === m;
                      return (
                        <TouchableOpacity
                          key={m}
                          onPress={() => setCompMetodo(on ? '' : m)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{m}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs, marginBottom: 4 }}>Fecha de pago (AAAA-MM-DD)</Text>
                  <TextInput value={compFecha} onChangeText={setCompFecha} placeholder={hoy} placeholderTextColor={colors.muted} style={inputStyle} />

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>📝 Nota del pago (opcional)</Text>
                  <TextInput value={compNota} onChangeText={setCompNota} placeholder="Ej. Pagado desde cuenta Banesco, tasa acordada…" placeholderTextColor={colors.muted} style={inputStyle} />

                  {comprobanteDe.estado !== 'pagada' ? (
                    <TouchableOpacity
                      onPress={() => setCompMarcarPagada((v) => !v)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        marginTop: spacing.md,
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: compMarcarPagada ? colors.successSoftBg : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: compMarcarPagada ? colors.successSoftBorder : colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 16, color: compMarcarPagada ? colors.successSoftText : colors.muted }}>
                        {compMarcarPagada ? '☑' : '☐'}
                      </Text>
                      <Text style={{ color: compMarcarPagada ? colors.successSoftText : colors.text, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                        Marcar también esta cuenta como PAGADA al guardar (se reflejará en Requerimientos)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </Card>
              </>
            ) : null}

            {compError ? (
              <View
                style={{
                  backgroundColor: '#FEE2E2',
                  borderWidth: 1,
                  borderColor: '#EF4444',
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  marginTop: spacing.xs,
                }}
              >
                <Text style={{ color: '#991B1B', fontWeight: '700', fontSize: 12.5 }}>{compError}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={() => setComprobanteDe(null)} disabled={guardandoComp} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarComprobanteDirecto} disabled={guardandoComp || subiendoComp} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoComp || subiendoComp ? 0.6 : 1 }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{guardandoComp ? 'Guardando…' : '💾 Guardar comprobante(s)'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Subir Factura(s) directo desde la tarjeta (1 o más fotos/PDFs) ── */}
      <Modal visible={!!facturaDe} animationType="slide" onRequestClose={() => setFacturaDe(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>🧾 Subir Factura(s) Fiscal / Comercial</SectionTitle>
            {facturaDe ? (
              <>
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{facturaDe.contraparte}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{facturaDe.concepto}</Text>
                  <Text style={{ color: colors.brandText, fontWeight: '800', marginTop: spacing.xs, fontVariant: ['tabular-nums'] as any }}>
                    Monto: {usd(Number(facturaDe.monto) || 0)} · Saldo: {usd(facturaDe.saldo)}
                  </Text>
                </Card>

                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
                    Foto(s) o documento(s) de la factura (puedes adjuntar 1 o varias imágenes/PDFs)
                  </Text>
                  {facArchivos.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      {facArchivos.map((arch, idx) => (
                        <View
                          key={`fac-item-${idx}-${arch.url}`}
                          style={{
                            backgroundColor: colors.infoSoftBg,
                            borderWidth: 1,
                            borderColor: colors.infoSoftBorder,
                            borderRadius: radius.md,
                            padding: spacing.sm,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: spacing.xs,
                          }}
                        >
                          <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={1}>
                            ✓ #{idx + 1} · {arch.nombre || 'Factura adjunta'}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                            <TouchableOpacity onPress={() => abrirVisor(arch.url, arch.nombre || `Comprobante #${idx + 1}`, arch.tipo)} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>👁️ Ver</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setFacArchivos((prev) => prev.filter((_, i) => i !== idx))}
                              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                            >
                              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️ Quitar</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                        <TouchableOpacity onPress={() => subirArchivoFacturaDirecta('camara')} disabled={subiendoFacDirecta} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoFacDirecta ? 0.6 : 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{subiendoFacDirecta ? '⏳ Subiendo…' : '📷 + Tomar otra foto'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => subirArchivoFacturaDirecta('archivo')} disabled={subiendoFacDirecta} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoFacDirecta ? 0.6 : 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{subiendoFacDirecta ? '⏳ Subiendo…' : '📎 + Agregar más fotos/PDFs'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <TouchableOpacity onPress={() => subirArchivoFacturaDirecta('camara')} disabled={subiendoFacDirecta} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoFacDirecta ? 0.6 : 1 }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoFacDirecta ? '⏳ Subiendo…' : '📷 Tomar foto'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => subirArchivoFacturaDirecta('archivo')} disabled={subiendoFacDirecta} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoFacDirecta ? 0.6 : 1 }}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>{subiendoFacDirecta ? '⏳ Subiendo…' : '📎 Subir fotos / PDFs'}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </Card>

                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>N° de factura / control (opcional)</Text>
                  <TextInput value={facNumero} onChangeText={setFacNumero} placeholder="Ej. F-004512" placeholderTextColor={colors.muted} style={inputStyle} />

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Proveedor / Empresa emisora de la factura</Text>
                  <TextInput value={facEmpresa} onChangeText={setFacEmpresa} placeholder="Nombre del proveedor o razón social…" placeholderTextColor={colors.muted} style={inputStyle} />
                  {suppliers.length > 0 ? (
                    <View style={{ marginTop: 6 }}>
                      <TouchableOpacity
                        onPress={() => setFacProvOpen((o) => !o)}
                        style={{ alignSelf: 'flex-start', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>
                          {facProvOpen ? '▲ Ocultar catálogo de proveedores' : '🔍 Elegir de proveedores registrados'}
                        </Text>
                      </TouchableOpacity>
                      {facProvOpen ? (
                        <View style={{ marginTop: 6, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
                          <TextInput
                            value={facProvQ}
                            onChangeText={setFacProvQ}
                            placeholder="🔎 Buscar proveedor por nombre o RIF…"
                            placeholderTextColor={colors.muted}
                            style={[inputStyle, { margin: 6, paddingVertical: 6, fontSize: 12.5 }]}
                          />
                          <ScrollView style={{ maxHeight: 180 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                            {suppliers
                              .filter((s) => !facProvQ || matchNorm(norm(facProvQ), `${s.name} ${s.rif ?? ''}`))
                              .map((s) => {
                                const activo = norm(facEmpresa) === norm(s.name);
                                return (
                                  <TouchableOpacity
                                    key={s.id}
                                    onPress={() => {
                                      setFacEmpresa(s.name);
                                      setFacProvOpen(false);
                                    }}
                                    style={{
                                      paddingVertical: 9,
                                      paddingHorizontal: spacing.md,
                                      borderBottomWidth: 1,
                                      borderBottomColor: colors.border,
                                      backgroundColor: activo ? colors.brand : 'transparent',
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                    }}
                                  >
                                    <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: activo ? '800' : '600', fontSize: 12.5, flex: 1 }} numberOfLines={1}>
                                      🏭 {s.name}{s.rif ? ` · ${s.rif}` : ''}
                                    </Text>
                                    {activo ? <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                                  </TouchableOpacity>
                                );
                              })}
                          </ScrollView>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Fecha de factura (AAAA-MM-DD)</Text>
                  <TextInput value={facFecha} onChangeText={setFacFecha} placeholder={hoy} placeholderTextColor={colors.muted} style={inputStyle} />

                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>📝 Nota de la factura (opcional)</Text>
                  <TextInput value={facNota} onChangeText={setFacNota} placeholder="Observación sobre IVA, retención o entrega…" placeholderTextColor={colors.muted} style={inputStyle} />

                  {tipo === 'por_pagar' && facturaDe.situacion !== 'pagada' ? (
                    <TouchableOpacity
                      onPress={() => setFacMarcarContadoRevision((v) => !v)}
                      activeOpacity={0.85}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        marginTop: spacing.md,
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: facMarcarContadoRevision ? colors.warningSoftBg : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: facMarcarContadoRevision ? colors.warningSoftBorder : colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 16, color: facMarcarContadoRevision ? colors.warningSoftText : colors.muted }}>
                        {facMarcarContadoRevision ? '☑' : '☐'}
                      </Text>
                      <Text style={{ color: facMarcarContadoRevision ? colors.warningSoftText : colors.text, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                        💵 Compra de contado ya pagada: guardar como PAGADA (saldo $0.00) y enviar a «🔎 Pagadas — Por revisión de {aprobadoresLabel}»
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </Card>
              </>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={() => setFacturaDe(null)} disabled={guardandoFacDirecta} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarFacturaDirecta} disabled={guardandoFacDirecta || subiendoFacDirecta} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoFacDirecta || subiendoFacDirecta ? 0.6 : 1 }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{guardandoFacDirecta ? 'Guardando…' : '💾 Guardar factura(s)'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Configurar Usuario Designado Aprobador de Pagos (Anthony / Angelica) ── */}
      <Modal visible={configModalOpen} animationType="slide" onRequestClose={() => setConfigModalOpen(false)}>
        <Screen>
          <ScrollView>
            <SectionTitle>⚙️ Configurar Aprobación Gerencial en Por Pagar</SectionTitle>
            <Card>
              <TouchableOpacity
                onPress={() => setCfgActivo((v) => !v)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  padding: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: cfgActivo ? colors.successSoftBg : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: cfgActivo ? colors.successSoftBorder : colors.border,
                }}
              >
                <Text style={{ fontSize: 16, color: cfgActivo ? colors.successSoftText : colors.muted }}>
                  {cfgActivo ? '☑' : '☐'}
                </Text>
                <Text style={{ color: cfgActivo ? colors.successSoftText : colors.text, fontWeight: '800', fontSize: 13, flex: 1 }}>
                  Exigir aprobación del Gerente General / Usuario Designado en Por Pagar
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => setCfgExigirEnTodos(true)}
                  style={{
                    flex: 1,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: cfgExigirEnTodos ? colors.brand : colors.border,
                    backgroundColor: cfgExigirEnTodos ? colors.brand : colors.surfaceAlt,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: cfgExigirEnTodos ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                    En todas las cuentas
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setCfgExigirEnTodos(false);
                    if (!parseNum(cfgMonto)) setCfgMonto('1000');
                  }}
                  style={{
                    flex: 1,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: !cfgExigirEnTodos ? colors.brand : colors.border,
                    backgroundColor: !cfgExigirEnTodos ? colors.brand : colors.surfaceAlt,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: !cfgExigirEnTodos ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                    Solo mayores a un monto
                  </Text>
                </TouchableOpacity>
              </View>

              {!cfgExigirEnTodos ? (
                <View style={{ marginTop: spacing.sm }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Monto mínimo en USD (ej. 1000):</Text>
                  <TextInput value={cfgMonto} onChangeText={setCfgMonto} keyboardType="numeric" placeholder="1000" placeholderTextColor={colors.muted} style={inputStyle} />
                </View>
              ) : null}
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: 4 }}>
                👔 Usuario(s) Designado(s) para Aprobar Pagos
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
                Selecciona quiénes autorizan pagos en Por Pagar (actual: {cfgAprobadoresNombres.join(', ') || 'Gerente General'}):
              </Text>
              <TextInput
                value={cfgUserSearch}
                onChangeText={setCfgUserSearch}
                placeholder="Buscar usuario por nombre o cargo…"
                placeholderTextColor={colors.muted}
                style={[inputStyle, { marginBottom: spacing.xs }]}
              />
              <View style={{ gap: 6, maxHeight: 260 }}>
                {usuariosSistema
                  .filter(
                    (u) =>
                      !cfgUserSearch ||
                      matchNorm(norm(cfgUserSearch), `${u.full_name} ${u.role || ''} ${u.app_role_name || ''}`)
                  )
                  .slice(0, 30)
                  .map((u) => {
                    const sel =
                      cfgAprobadoresIds.includes(u.id) ||
                      cfgAprobadoresNombres.some((n) => norm(n) === norm(u.full_name));
                    return (
                      <TouchableOpacity
                        key={u.id}
                        onPress={() => toggleUsuarioAprobadorCxp(u)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: spacing.sm,
                          paddingVertical: 8,
                          borderRadius: radius.md,
                          borderWidth: 1,
                          borderColor: sel ? colors.brand : colors.border,
                          backgroundColor: sel ? colors.infoSoftBg : colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ color: colors.text, fontWeight: sel ? '800' : '600', fontSize: 13 }}>
                          {sel ? '☑ ' : '☐ '}
                          {u.full_name}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>
                          {u.app_role_name || u.role || ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </Card>

            <SeccionVisiblesConfigAprobacion
              visible={Boolean(permisosAprob.puedeGestionarVisibles)}
              uid={uid}
              usuarios={usuariosSistema}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={() => setConfigModalOpen(false)} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarConfigAprobadorModal} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>💾 Guardar configuración</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Modificar Ítems del Requerimiento desde Por Pagar (Jesús Lozada / Aprobador / Admin) ── */}
      <Modal visible={!!editItemsCuenta} animationType="slide" onRequestClose={() => setEditItemsCuenta(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>✏️ Modificar Ítems en Por Pagar</SectionTitle>
            {editItemsCuenta ? (
              <>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15, flex: 1 }}>
                      {editItemsCuenta.contraparte}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {editItemsCuenta.ocCode ? (
                        <Pill label={`🧾 ${editItemsCuenta.ocCode}`} {...toneSoft(colors, 'info')} />
                      ) : null}
                      {editItemsCuenta.traza.reqCode ? (
                        <Pill
                          label={`${editItemsCuenta.ocCode ? 'Ref: ' : '🔗 '}${editItemsCuenta.traza.reqCode}`}
                          {...(editItemsCuenta.ocCode
                            ? { bg: colors.surfaceAlt, border: colors.border, text: colors.muted }
                            : toneSoft(colors, 'info'))}
                        />
                      ) : null}
                    </View>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                    Todo ítem que quites, agregues o modifiques aquí se actualiza inmediatamente en el Requerimiento de Compra y en esta cuenta Por Pagar, quedando registrado en el 📜 Histórico.
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                    <Text style={{ color: colors.text, fontSize: 11.5 }}>
                      👤 Solicitó: <Text style={{ fontWeight: '800' }}>{editItemsCuenta.traza.solicitadoPor}</Text>
                    </Text>
                    {editItemsCuenta.traza.destinoTexto ? (
                      <Text style={{ color: colors.text, fontSize: 11.5 }}>
                        🚜 Para: <Text style={{ color: colors.brandText, fontWeight: '900' }}>{editItemsCuenta.traza.destinoTexto}</Text>
                      </Text>
                    ) : null}
                  </View>
                </Card>

                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
                      📦 Renglones / Ítems ({editItemsDraft.length})
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setEditItemsDraft((prev) => [
                          ...prev,
                          { name: '', qty: '1', unit: 'und', unitUsd: '', note: '', exento: false, item_id: null },
                        ])
                      }
                      style={{
                        borderRadius: radius.pill,
                        backgroundColor: colors.brand,
                        paddingHorizontal: spacing.md,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>
                        ➕ Agregar ítem
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ gap: spacing.sm }}>
                    {editItemsDraft.map((line, idx) => {
                      const qNum = parseNum(line.qty);
                      const pNum = parseNum(line.unitUsd);
                      const sub = Math.round(qNum * pNum * 100) / 100;
                      return (
                        <View
                          key={`draft-cxp-${idx}`}
                          style={{
                            padding: spacing.sm,
                            borderRadius: radius.md,
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.border,
                            gap: 6,
                          }}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12 }}>
                              Ítem #{idx + 1} · Subtotal: {usd(sub)}
                            </Text>
                            <TouchableOpacity
                              onPress={() => {
                                if (editItemsDraft.length <= 1) {
                                  toast.error('Debe quedar al menos 1 ítem. Para cancelar toda la compra usa ⛔ Anular.');
                                  return;
                                }
                                setEditItemsDraft((prev) => prev.filter((_, i) => i !== idx));
                              }}
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: colors.danger,
                                backgroundColor: colors.surface,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>
                                🗑️ Quitar ítem
                              </Text>
                            </TouchableOpacity>
                          </View>

                          <View>
                            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Nombre / Descripción del ítem</Text>
                            <TextInput
                              value={line.name}
                              onChangeText={(v) =>
                                setEditItemsDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, name: v } : it)))
                              }
                              placeholder="Ej. Filtro hidráulico / Aceite 15W40…"
                              placeholderTextColor={colors.muted}
                              style={inputStyle}
                            />
                          </View>

                          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                            <View style={{ flex: 1, minWidth: 85 }}>
                              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Cantidad</Text>
                              <TextInput
                                value={line.qty}
                                onChangeText={(v) =>
                                  setEditItemsDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, qty: v } : it)))
                                }
                                keyboardType="numeric"
                                placeholder="1"
                                placeholderTextColor={colors.muted}
                                style={inputStyle}
                              />
                            </View>
                            <View style={{ flex: 1, minWidth: 85 }}>
                              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Unidad</Text>
                              <TextInput
                                value={line.unit}
                                onChangeText={(v) =>
                                  setEditItemsDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, unit: v } : it)))
                                }
                                placeholder="und"
                                placeholderTextColor={colors.muted}
                                style={inputStyle}
                              />
                            </View>
                            <View style={{ flex: 1.3, minWidth: 110 }}>
                              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Precio Unitario ($ USD)</Text>
                              <TextInput
                                value={line.unitUsd}
                                onChangeText={(v) =>
                                  setEditItemsDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, unitUsd: v } : it)))
                                }
                                keyboardType="numeric"
                                placeholder="0.00"
                                placeholderTextColor={colors.muted}
                                style={inputStyle}
                              />
                            </View>
                          </View>

                          <View>
                            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Nota / Especificación (opcional)</Text>
                            <TextInput
                              value={line.note}
                              onChangeText={(v) =>
                                setEditItemsDraft((prev) => prev.map((it, i) => (i === idx ? { ...it, note: v } : it)))
                              }
                              placeholder="Marca, serial o aclaratoria…"
                              placeholderTextColor={colors.muted}
                              style={[inputStyle, { paddingVertical: 6, fontSize: 12 }]}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </Card>

                {/* Resumen de impacto antes vs después y motivo */}
                {(() => {
                  const subBruto = editItemsDraft.reduce(
                    (acc, l) => acc + (parseNum(l.qty) > 0 ? parseNum(l.qty) : 0) * (parseNum(l.unitUsd) > 0 ? parseNum(l.unitUsd) : 0),
                    0
                  );
                  const baseGrav = editItemsDraft.reduce(
                    (acc, l) => acc + (l.exento ? 0 : (parseNum(l.qty) > 0 ? parseNum(l.qty) : 0) * (parseNum(l.unitUsd) > 0 ? parseNum(l.unitUsd) : 0)),
                    0
                  );
                  const ivaM = editItemsIvaAlicuota > 0 ? Math.round(baseGrav * (editItemsIvaAlicuota / 100) * 100) / 100 : 0;
                  const nuevoTotal = Math.round((subBruto + ivaM) * 100) / 100;
                  const antesTotal = Number(editItemsCuenta.monto) || 0;
                  return (
                    <Card>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <View>
                          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>MONTO ANTERIOR</Text>
                          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>{usd(antesTotal)}</Text>
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 18, fontWeight: '900' }}>→</Text>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                            NUEVO MONTO TOTAL{editItemsIvaAlicuota > 0 ? ` (incl. IVA ${editItemsIvaAlicuota}%)` : ''}
                          </Text>
                          <Text style={{ color: colors.brandText, fontSize: 18, fontWeight: '900' }}>{usd(nuevoTotal)}</Text>
                        </View>
                      </View>

                      <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>
                        📝 Motivo o nota del ajuste (opcional, se guardará en el Histórico):
                      </Text>
                      <TextInput
                        value={editItemsMotivo}
                        onChangeText={setEditItemsMotivo}
                        placeholder="Ej. Se retiró ítem que ya había en almacén / Se ajustó cantidad autorizada por Gerencia…"
                        placeholderTextColor={colors.muted}
                        style={inputStyle}
                      />
                    </Card>
                  );
                })()}
              </>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity
                onPress={() => setEditItemsCuenta(null)}
                disabled={guardandoItemsCxp}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardarModificacionItemsCxp}
                disabled={guardandoItemsCxp}
                style={{ flex: 1.3, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoItemsCxp ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>
                  {guardandoItemsCxp ? '⏳ Sincronizando…' : '💾 Guardar y Sincronizar Requerimiento'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Configurar Métodos de Pago, Condiciones y Datos Bancarios del Proveedor desde Por Pagar ── */}
      <Modal visible={!!pagoModalCuenta} animationType="slide" onRequestClose={() => setPagoModalCuenta(null)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>💳 Configurar Métodos y Datos de Pago</SectionTitle>
            {pagoModalCuenta ? (
              <>
                <Card>
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15 }}>
                    {pagoModalCuenta.contraparte}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    {pagoModalCuenta.concepto}
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800', marginTop: 4 }}>
                    Saldo por pagar: {usd(pagoModalCuenta.saldo)}
                    {pagoModalCuenta.saldo > 0 && bsDe(pagoModalCuenta).fijo
                      ? ` · ${pagoModalCuenta.saldo >= (Number(pagoModalCuenta.monto) || 0) ? '' : '≈ '}${fmtBs(bsDe(pagoModalCuenta).saldoBs)} (Bs del requerimiento)`
                      : tasaBcv && pagoModalCuenta.saldo > 0
                        ? ` · ≈ ${fmtBs(bsFromUsd(pagoModalCuenta.saldo, tasaBcv))} (BCV: Bs ${tasaBcv.toLocaleString('es-VE')}/$)`
                        : ''}
                  </Text>
                </Card>

                {/* 1. Condiciones y Métodos de Pago de esta Cuenta */}
                <Card>
                  <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginBottom: 4 }}>
                    1. Método(s) de Pago, Tasa y Condiciones de esta cuenta
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 8 }}>
                    Toca uno o varios chips (ej. Contado, Pago Móvil, Transferencia Bancaria, Tasa BCV, Tasa Euro, Divisas…) o escríbelo abajo:
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {CONDICIONES_PAGO_CHIPS.map((chipLabel) => {
                      const activo = pmCondiciones.toUpperCase().includes(chipLabel.toUpperCase());
                      return (
                        <TouchableOpacity
                          key={chipLabel}
                          onPress={() => {
                            const next = toggleChipCondicionPago(pmCondiciones, chipLabel);
                            setPmCondiciones(next);
                            const diasCred = detectarDiasCreditoChip(chipLabel);
                            if (diasCred !== null && !activo) {
                              setPmVence(
                                masDias(
                                  fechaValida(pagoModalCuenta.fecha_emision || '') ? pagoModalCuenta.fecha_emision! : hoy,
                                  diasCred,
                                ),
                              );
                            }
                          }}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: activo ? colors.brand : colors.border,
                            backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {activo ? `✓ ${chipLabel}` : chipLabel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TextInput
                    value={pmCondiciones}
                    onChangeText={setPmCondiciones}
                    placeholder="Ej. CONTADO · PAGO MÓVIL · TASA BCV / TASA EURO…"
                    placeholderTextColor={colors.muted}
                    style={inputStyle}
                  />

                  <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginBottom: 2 }}>
                    2. Coordenadas Bancarias y Métodos del Proveedor ({pmSupNombre || pagoModalCuenta.contraparte})
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 8 }}>
                    Lo que guardes aquí actualiza automáticamente la ficha del proveedor para todas sus compras y cuentas por pagar.
                  </Text>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>🪪 RIF / Cédula del Proveedor</Text>
                      <TextInput
                        value={pmSupRif}
                        onChangeText={(t) => setPmSupRif(t.toUpperCase())}
                        placeholder="Ej. J-50123456-7 o V-12345678"
                        placeholderTextColor={colors.muted}
                        style={inputStyle}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>📞 Teléfono de contacto</Text>
                      <TextInput
                        value={pmSupPhone}
                        onChangeText={setPmSupPhone}
                        placeholder="Ej. 0414-1234567"
                        placeholderTextColor={colors.muted}
                        style={inputStyle}
                      />
                    </View>
                  </View>

                  {/* Sub-bloque: Transferencia Bancaria */}
                  <View
                    style={{
                      marginTop: spacing.sm,
                      padding: spacing.sm,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 6,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '900' }}>
                      🏦 Transferencia Bancaria Nacional
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <View style={{ flex: 1.4, minWidth: 150 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Banco</Text>
                        <TextInput
                          value={pmBankName}
                          onChangeText={setPmBankName}
                          placeholder="Ej. Banesco, Mercantil, Provincial, BDV…"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 120 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Tipo de cuenta</Text>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {(['Corriente', 'Ahorro'] as const).map((tc) => {
                            const on = pmAccountType.toLowerCase() === tc.toLowerCase();
                            return (
                              <TouchableOpacity
                                key={tc}
                                onPress={() => setPmAccountType(tc)}
                                style={{
                                  flex: 1,
                                  borderRadius: radius.md,
                                  borderWidth: 1,
                                  borderColor: on ? colors.brand : colors.border,
                                  backgroundColor: on ? colors.brand : colors.surface,
                                  paddingVertical: 8,
                                  alignItems: 'center',
                                }}
                              >
                                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                                  {tc}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    </View>

                    <View>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Número de cuenta (20 dígitos)</Text>
                      <TextInput
                        value={pmAccountNumber}
                        onChangeText={setPmAccountNumber}
                        keyboardType="numeric"
                        placeholder="0134-0000-00-0000000000"
                        placeholderTextColor={colors.muted}
                        style={inputStyle}
                      />
                    </View>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <View style={{ flex: 1.3, minWidth: 150 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Titular de la cuenta</Text>
                        <TextInput
                          value={pmAccountHolder}
                          onChangeText={setPmAccountHolder}
                          placeholder="Nombre o razón social del titular"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>RIF / C.I. del titular</Text>
                        <TextInput
                          value={pmAccountIdDoc}
                          onChangeText={(t) => setPmAccountIdDoc(t.toUpperCase())}
                          placeholder="J-00000000-0 / V-00000000"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                    </View>
                  </View>

                  {/* Sub-bloque: Pago Móvil */}
                  <View
                    style={{
                      marginTop: spacing.sm,
                      padding: spacing.sm,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 6,
                    }}
                  >
                    <Text style={{ color: colors.successSoftText, fontSize: 12, fontWeight: '900' }}>
                      📲 Pago Móvil
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Banco Pago Móvil</Text>
                        <TextInput
                          value={pmPagoMovilBank}
                          onChangeText={setPmPagoMovilBank}
                          placeholder="Ej. 0134 Banesco"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Teléfono Pago Móvil</Text>
                        <TextInput
                          value={pmPagoMovilPhone}
                          onChangeText={setPmPagoMovilPhone}
                          keyboardType="phone-pad"
                          placeholder="0412-0000000"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 130 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>C.I. / RIF Pago Móvil</Text>
                        <TextInput
                          value={pmPagoMovilId}
                          onChangeText={(t) => setPmPagoMovilId(t.toUpperCase())}
                          placeholder="V-12345678 / J-50000000"
                          placeholderTextColor={colors.muted}
                          style={inputStyle}
                        />
                      </View>
                    </View>
                  </View>

                  {/* Sub-bloque: Binance / Zelle / Divisas / Captura QR */}
                  <View
                    style={{
                      marginTop: spacing.sm,
                      padding: spacing.sm,
                      borderRadius: radius.md,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      gap: 6,
                    }}
                  >
                    <Text style={{ color: colors.warningSoftText, fontSize: 12, fontWeight: '900' }}>
                      🪙 Binance / 💸 Zelle / 💵 Divisas y Captura QR
                    </Text>
                    <View>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>
                        Binance Pay ID / Correo Zelle / Billetera USDT
                      </Text>
                      <TextInput
                        value={pmBinanceId}
                        onChangeText={setPmBinanceId}
                        autoCapitalize="none"
                        placeholder="Correo, Pay ID o dirección USDT…"
                        placeholderTextColor={colors.muted}
                        style={inputStyle}
                      />
                    </View>
                    <View>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>
                        Notas de pago adicionales del proveedor (Zelle, Efectivo, Cuenta Internacional…)
                      </Text>
                      <TextInput
                        value={pmPaymentNotes}
                        onChangeText={setPmPaymentNotes}
                        multiline
                        placeholder="Ej. Zelle a nombre de…, o acepta efectivo USD en tienda…"
                        placeholderTextColor={colors.muted}
                        style={[inputStyle, { minHeight: 50, textAlignVertical: 'top' }]}
                      />
                    </View>

                    {/* Captura / QR de datos de pago */}
                    {pmCapturaUrl ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                        <TouchableOpacity
                          onPress={() => abrirVisor(pmCapturaUrl, 'Captura de pago')}
                          style={{
                            flex: 1,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.brand,
                            borderRadius: radius.md,
                            paddingVertical: spacing.xs,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                            📸 Ver captura / QR ({pmCapturaName || 'Imagen'})
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setPmCapturaUrl(null);
                            setPmCapturaName(null);
                          }}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}
                        >
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>Quitar ✕</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                        <TouchableOpacity
                          onPress={() => subirCapturaPagoProvCxp('camara')}
                          disabled={pmSubiendoCaptura}
                          style={{
                            flex: 1,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.md,
                            paddingVertical: spacing.sm,
                            alignItems: 'center',
                            opacity: pmSubiendoCaptura ? 0.6 : 1,
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                            {pmSubiendoCaptura ? '⏳ Subiendo…' : '📷 Foto de QR / Datos'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => subirCapturaPagoProvCxp('archivo')}
                          disabled={pmSubiendoCaptura}
                          style={{
                            flex: 1,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.md,
                            paddingVertical: spacing.sm,
                            alignItems: 'center',
                            opacity: pmSubiendoCaptura ? 0.6 : 1,
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                            {pmSubiendoCaptura ? '⏳ Subiendo…' : '📎 Adjuntar QR / Captura'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </Card>
              </>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity
                onPress={() => setPagoModalCuenta(null)}
                disabled={pmGuardando}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardarEditorPagoCxp}
                disabled={pmGuardando || pmSubiendoCaptura}
                style={{
                  flex: 1.3,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  alignItems: 'center',
                  opacity: pmGuardando || pmSubiendoCaptura ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>
                  {pmGuardando ? '⏳ Guardando…' : '💾 Guardar Métodos y Datos de Pago'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── 📄 Reporte: montado AL FINAL y solo mientras está abierto (en web gana el último Modal montado). */}
      {reporteOpen ? (
        <ReporteCuentasModal
          tipo={tipo}
          lista={lista.map((c: any) => {
            const plan = planParaHoy(c);
            const notaEspera = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id));
            const alicuotaIva = alicuotaDe(c);
            const mBs = bsDe(c);
            return {
              ...c,
              plan,
              notaEspera,
              alicuotaIva,
              pagoResuelto: resolverPagoCuenta({ ...c, plan, notaEspera, alicuotaIva, banco: c.infoPago?.datosBancarios ?? null, metodosActivos: c.infoPago?.metodosActivos ?? null }, tasaBcv, mBs.fijo ? mBs.saldoBs : null),
            };
          })}
          listaConPagadas={listaConPagadas.map((c: any) => {
            const plan = planParaHoy(c);
            const notaEspera = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id));
            const alicuotaIva = alicuotaDe(c);
            const mBs = bsDe(c);
            return {
              ...c,
              plan,
              notaEspera,
              alicuotaIva,
              pagoResuelto: resolverPagoCuenta({ ...c, plan, notaEspera, alicuotaIva, banco: c.infoPago?.datosBancarios ?? null, metodosActivos: c.infoPago?.metodosActivos ?? null }, tasaBcv, mBs.fijo ? mBs.saldoBs : null),
            };
          })}
          todas={ordenadas.map((c: any) => {
            const plan = planParaHoy(c);
            const notaEspera = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id));
            const alicuotaIva = alicuotaDe(c);
            const mBs = bsDe(c);
            return {
              ...c,
              plan,
              notaEspera,
              alicuotaIva,
              pagoResuelto: resolverPagoCuenta({ ...c, plan, notaEspera, alicuotaIva, banco: c.infoPago?.datosBancarios ?? null, metodosActivos: c.infoPago?.metodosActivos ?? null }, tasaBcv, mBs.fijo ? mBs.saldoBs : null),
            };
          })}
          universo={universo.map((c: any) => {
            const plan = planParaHoy(c);
            const notaEspera = ultimaNotaActiva(notasEsperaPorCuenta.get(c.id));
            const alicuotaIva = alicuotaDe(c);
            const mBs = bsDe(c);
            return {
              ...c,
              plan,
              notaEspera,
              alicuotaIva,
              pagoResuelto: resolverPagoCuenta({ ...c, plan, notaEspera, alicuotaIva, banco: c.infoPago?.datosBancarios ?? null, metodosActivos: c.infoPago?.metodosActivos ?? null }, tasaBcv, mBs.fijo ? mBs.saldoBs : null),
            };
          })}
          marcadas={marcadas}
          tasaBcv={tasaBcv}
          hoy={hoy}
          desde={modoFechaCxp !== 'todas' ? fechaDesdeCxp : null}
          hasta={modoFechaCxp === 'dia' ? fechaDesdeCxp : modoFechaCxp === 'rango' ? fechaHastaCxp : null}
          empresaTexto={empresaFiltroTexto}
          copiar={copiarTextoPortapapeles}
          saldoBsDe={(c: any, saldoUsd: number) => {
            const m = bsDe({ ...c, saldo: saldoUsd });
            return m.fijo ? m.saldoBs : null;
          }}
          onClose={() => setReporteOpen(false)}
        />
      ) : null}
      {/* ── Modal: Gestión completa de Alimentación directamente en Por Cobrar ── */}
      <Modal visible={alimOpen} animationType="slide" onRequestClose={() => setAlimOpen(false)}>
        <Screen>
          <ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
              <SectionTitle>🍽️ Gestión de Alimentación</SectionTitle>
              <TouchableOpacity onPress={() => setAlimOpen(false)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕ Cerrar</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Gestiona todo lo de Alimentación directamente desde Por Cobrar: registra cobros sin esperar a Cocina, aplica descuentos, marca pagos o carga lo despachado por Cocina.
            </Text>

            {(() => {
              const todasAlim = ordenadas.filter((c) => c.tipo === 'por_cobrar' && esCuentaAlimentacion(c.nota, c.concepto) && c.situacion !== 'anulada');
              const pendUsd = todasAlim.reduce((s, c) => s + (c.situacion === 'pagada' ? 0 : c.saldo), 0);
              const cobradoUsd = todasAlim.reduce((s, c) => s + (c.situacion === 'pagada' ? (Number(c.monto) || 0) : c.abonado), 0);
              const descUsd = todasAlim.reduce((s, c) => s + (extraerDescuentoDeNota(c.nota)?.descuentoUsd ?? 0), 0);
              return (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
                  <Card style={{ flex: 1, minWidth: 115, padding: spacing.sm, borderColor: colors.warningSoftBorder, backgroundColor: colors.warningSoftBg }}>
                    <Text style={{ color: colors.warningSoftText, fontSize: 10.5, fontWeight: '800' }}>⏳ POR COBRAR</Text>
                    <Text style={{ color: colors.warningSoftText, fontSize: 16, fontWeight: '900' }}>{usd(pendUsd)}</Text>
                  </Card>
                  <Card style={{ flex: 1, minWidth: 115, padding: spacing.sm, borderColor: colors.successSoftBorder, backgroundColor: colors.successSoftBg }}>
                    <Text style={{ color: colors.successSoftText, fontSize: 10.5, fontWeight: '800' }}>✅ YA COBRADO</Text>
                    <Text style={{ color: colors.successSoftText, fontSize: 16, fontWeight: '900' }}>{usd(cobradoUsd)}</Text>
                  </Card>
                  <Card style={{ flex: 1, minWidth: 115, padding: spacing.sm, borderColor: '#C084FC', backgroundColor: '#FAF5FF' }}>
                    <Text style={{ color: '#6B21A8', fontSize: 10.5, fontWeight: '800' }}>🏷️ DESCUENTOS</Text>
                    <Text style={{ color: '#6B21A8', fontSize: 16, fontWeight: '900' }}>{usd(descUsd)}</Text>
                  </Card>
                </View>
              );
            })()}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
              {([
                ['cuentas', `📋 Cuentas por cobrar (${ordenadas.filter((c) => c.tipo === 'por_cobrar' && esCuentaAlimentacion(c.nota, c.concepto)).length})`],
                ['cocina', `🍽️ Despachos de Cocina (${alimFilas.length})`],
              ] as const).map(([tk, tlbl]) => {
                const on = alimTab === tk;
                return (
                  <TouchableOpacity
                    key={`atab-${tk}`}
                    onPress={() => setAlimTab(tk)}
                    style={{
                      flexGrow: 1,
                      paddingHorizontal: spacing.md,
                      paddingVertical: 10,
                      borderRadius: radius.md,
                      borderWidth: 1.5,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surfaceAlt,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '900', fontSize: 12.5 }}>{tlbl}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {alimTab === 'cuentas' ? (
              <TouchableOpacity
                onPress={() => setAlimManualOpen((v) => !v)}
                style={{
                  backgroundColor: alimManualOpen ? colors.surfaceAlt : colors.accent,
                  borderWidth: 1,
                  borderColor: alimManualOpen ? colors.border : colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: 11,
                  paddingHorizontal: spacing.md,
                  alignItems: 'center',
                  marginBottom: spacing.sm,
                }}
              >
                <Text style={{ color: alimManualOpen ? colors.text : colors.accentContrast, fontWeight: '900', fontSize: 13 }}>
                  {alimManualOpen ? '▲ Cerrar registro manual' : '➕ Registrar cobro de Alimentación (sin esperar a Cocina)'}
                </Text>
              </TouchableOpacity>
            ) : null}

            {alimTab === 'cuentas' && alimManualOpen ? (
              <Card style={{ marginBottom: spacing.sm, borderColor: colors.brand, borderWidth: 1.5 }}>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5, marginBottom: 6 }}>
                  📝 Nuevo cobro de Alimentación desde Por Cobrar
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                  {([
                    ['empresa', '🏢 Empresa'],
                    ['aliado', '🤝 Aliado'],
                    ['persona', '👤 Persona / Contacto'],
                  ] as const).map(([tk, tlbl]) => {
                    const on = alimManTipo === tk;
                    return (
                      <TouchableOpacity
                        key={`am-t-${tk}`}
                        onPress={() => { setAlimManTipo(tk); setAlimManBusq(''); }}
                        style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{tlbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TextInput
                  value={alimManBusq}
                  onChangeText={setAlimManBusq}
                  placeholder={alimManTipo === 'empresa' ? '🔎 Buscar empresa…' : alimManTipo === 'aliado' ? '🔎 Buscar aliado…' : '🔎 Buscar contacto de cocina…'}
                  placeholderTextColor={colors.muted}
                  style={[inputStyle, { marginBottom: 6 }]}
                />

                {alimManTipo === 'empresa' ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                    {maestro
                      .filter((m) => !alimManBusq.trim() || norm(m.name).includes(norm(alimManBusq)))
                      .slice(0, 18)
                      .map((m) => {
                        const on = alimManEmpresaId === m.id;
                        return (
                          <TouchableOpacity
                            key={`am-emp-${m.id}`}
                            onPress={() => setAlimManEmpresaId(m.id)}
                            style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt }}
                          >
                            <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>🏢 {m.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                ) : alimManTipo === 'aliado' ? (
                  <>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      {aliadosCxc
                        .filter((a) => !alimManBusq.trim() || norm(`${a.nombre} ${a.organizacion ?? ''}`).includes(norm(alimManBusq)))
                        .slice(0, 14)
                        .map((a) => {
                          const etq = a.organizacion ? `${a.nombre} (${a.organizacion})` : a.nombre;
                          const on = norm(alimManLibre) === norm(etq);
                          return (
                            <TouchableOpacity
                              key={`am-al-${a.id}`}
                              onPress={() => setAlimManLibre(etq)}
                              style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt }}
                            >
                              <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>🤝 {etq}</Text>
                            </TouchableOpacity>
                          );
                        })}
                    </View>
                    <TextInput
                      value={alimManLibre}
                      onChangeText={setAlimManLibre}
                      placeholder="Nombre del aliado…"
                      placeholderTextColor={colors.muted}
                      style={[inputStyle, { marginBottom: 6 }]}
                    />
                  </>
                ) : (
                  <>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      {contactosAlimCxc
                        .filter((ct) => !alimManBusq.trim() || norm(ct.nombre).includes(norm(alimManBusq)))
                        .slice(0, 14)
                        .map((ct) => {
                          const on = norm(alimManLibre) === norm(ct.nombre);
                          return (
                            <TouchableOpacity
                              key={`am-ct-${ct.id}`}
                              onPress={() => setAlimManLibre(ct.nombre)}
                              style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.infoSoftBg : colors.surfaceAlt }}
                            >
                              <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>👤 {ct.nombre}</Text>
                            </TouchableOpacity>
                          );
                        })}
                    </View>
                    <TextInput
                      value={alimManLibre}
                      onChangeText={setAlimManLibre}
                      placeholder="Nombre de la persona o contacto…"
                      placeholderTextColor={colors.muted}
                      style={[inputStyle, { marginBottom: 6 }]}
                    />
                  </>
                )}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 3 }}>Cant. comidas (opcional)</Text>
                    <TextInput value={alimManComidas} onChangeText={setAlimManComidas} keyboardType="numeric" placeholder="Ej: 20" placeholderTextColor={colors.muted} style={inputStyle} />
                  </View>
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 3 }}>Monto bruto (USD) *</Text>
                    <TextInput value={alimManMonto} onChangeText={setAlimManMonto} keyboardType="numeric" placeholder="Ej: 120.00" placeholderTextColor={colors.muted} style={inputStyle} />
                  </View>
                </View>

                <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 11.5, marginTop: spacing.xs, marginBottom: 4 }}>🏷️ Descuento opcional:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                  {([
                    ['usd', '💵 Fijo ($)'],
                    ['pct', '％ Porcentaje (%)'],
                  ] as const).map(([dt, dl]) => {
                    const on = alimManDescTipo === dt;
                    return (
                      <TouchableOpacity
                        key={`am-d-${dt}`}
                        onPress={() => setAlimManDescTipo(dt)}
                        style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#7C3AED' : colors.border, backgroundColor: on ? '#7C3AED' : colors.surface }}
                      >
                        <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11 }}>{dl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: 6 }}>
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <TextInput value={alimManDescVal} onChangeText={setAlimManDescVal} keyboardType="numeric" placeholder={alimManDescTipo === 'pct' ? 'Descuento %' : 'Descuento $'} placeholderTextColor={colors.muted} style={inputStyle} />
                  </View>
                  <View style={{ flex: 2, minWidth: 160 }}>
                    <TextInput value={alimManDescMotivo} onChangeText={setAlimManDescMotivo} placeholder="Motivo del descuento (opcional)" placeholderTextColor={colors.muted} style={inputStyle} />
                  </View>
                </View>

                <TextInput value={alimManNota} onChangeText={setAlimManNota} placeholder="Nota / detalle adicional (opcional)…" placeholderTextColor={colors.muted} style={[inputStyle, { marginBottom: 6 }]} />

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => setAlimManPagada((v) => !v)}
                    style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: alimManPagada ? '#16A34A' : colors.border, backgroundColor: alimManPagada ? colors.successSoftBg : colors.surfaceAlt }}
                  >
                    <Text style={{ color: alimManPagada ? colors.successSoftText : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {alimManPagada ? '✅ Se guarda como PAGADA' : '⏳ Se guarda como PENDIENTE (toca si ya pagó)'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity disabled={alimManGuardando} onPress={guardarAlimentacionManual} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center' }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>
                    {alimManGuardando ? 'Guardando…' : '💾 Guardar cobro de Alimentación'}
                  </Text>
                </TouchableOpacity>
              </Card>
            ) : null}

            {/* 🔎 Buscador y filtros completos (por Empresa, Persona, Aliado, Tipo y Estado) */}
            <Card style={{ marginBottom: spacing.sm }}>
              <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12.5, marginBottom: 6 }}>
                🔎 Filtrar por empresa, persona, aliado, tipo o estado
              </Text>
              <TextInput
                value={alimBusq}
                onChangeText={setAlimBusq}
                placeholder="Buscar por nombre de empresa, persona, aliado, concepto o nota…"
                placeholderTextColor={colors.muted}
                style={[inputStyle, { marginBottom: spacing.xs }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>Tipo:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                {([
                  ['todos', '📋 Todos'],
                  ['empresa', '🏢 Empresas'],
                  ['aliado', '🤝 Aliados'],
                  ['contacto', '👤 Personas / Contactos'],
                  ['nomina', '🪪 Nómina / Sin ficha'],
                ] as const).map(([ck, clbl]) => {
                  const on = alimClaseFiltro === ck;
                  return (
                    <TouchableOpacity
                      key={`acf-${ck}`}
                      onPress={() => setAlimClaseFiltro(ck)}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{clbl}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>Estado:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                {([
                  ['todos', '📋 Todos'],
                  ['pendiente', '⏳ Pendientes'],
                  ['pagada', '✅ Pagadas'],
                  ['sin_cargar', '🆕 Sin cargar aún'],
                ] as const).map(([ek, elbl]) => {
                  const on = alimEstadoFiltro === ek;
                  return (
                    <TouchableOpacity
                      key={`aef-${ek}`}
                      onPress={() => setAlimEstadoFiltro(ek)}
                      style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#0369A1' : colors.border, backgroundColor: on ? '#0369A1' : colors.surface }}
                    >
                      <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>{elbl}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {(() => {
                const nqEnt = norm(alimBusq);
                const entidadesMap = new Map<string, string>();
                ordenadas.forEach((c) => {
                  if (c.tipo === 'por_cobrar' && esCuentaAlimentacion(c.nota, c.concepto) && c.contraparte && c.contraparte !== '—') {
                    const k = norm(c.contraparte);
                    if (!entidadesMap.has(k)) entidadesMap.set(k, c.contraparte);
                  }
                });
                alimFilas.forEach((f) => {
                  if (f.nombre) {
                    const k = norm(f.nombre);
                    if (!entidadesMap.has(k)) entidadesMap.set(k, f.nombre);
                  }
                });
                const entidades = Array.from(entidadesMap.entries())
                  .map(([k, nombre]) => ({ k, nombre }))
                  .filter((e) => !nqEnt || e.k.includes(nqEnt))
                  .sort((a, b) => cmpText(a.nombre, b.nombre));
                if (entidades.length === 0) return null;
                const mostradas = alimVerTodasEntidades ? entidades : entidades.slice(0, 12);
                return (
                  <View style={{ marginTop: 2 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
                      Empresa / Persona / Aliado específico:
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => setAlimEntidadSel(null)}
                        style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: !alimEntidadSel ? colors.brand : colors.border, backgroundColor: !alimEntidadSel ? colors.infoSoftBg : colors.surfaceAlt }}
                      >
                        <Text style={{ color: !alimEntidadSel ? colors.brandText : colors.text, fontWeight: '800', fontSize: 11 }}>Todos ({entidades.length})</Text>
                      </TouchableOpacity>
                      {mostradas.map((e) => {
                        const on = alimEntidadSel === e.k;
                        return (
                          <TouchableOpacity
                            key={`aent-${e.k}`}
                            onPress={() => setAlimEntidadSel(on ? null : e.k)}
                            style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}
                          >
                            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>{e.nombre}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      {entidades.length > 12 ? (
                        <TouchableOpacity
                          onPress={() => setAlimVerTodasEntidades((v) => !v)}
                          style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>
                            {alimVerTodasEntidades ? 'Ver menos ▲' : `Ver todas (+${entidades.length - 12}) ▼`}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                );
              })()}

              {(alimBusq || alimClaseFiltro !== 'todos' || alimEstadoFiltro !== 'todos' || alimEntidadSel) ? (
                <TouchableOpacity
                  onPress={() => {
                    setAlimBusq('');
                    setAlimClaseFiltro('todos');
                    setAlimEstadoFiltro('todos');
                    setAlimEntidadSel(null);
                  }}
                  style={{ alignSelf: 'flex-start', marginTop: spacing.xs, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.danger }}
                >
                  <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>✕ Limpiar filtros</Text>
                </TouchableOpacity>
              ) : null}
            </Card>

            {alimTab === 'cuentas' ? (() => {
              const nqAlim = norm(alimBusq);
              const cuentasAlim = ordenadas.filter((c) => {
                if (c.tipo !== 'por_cobrar' || !esCuentaAlimentacion(c.nota, c.concepto)) return false;
                if (alimEstadoFiltro === 'sin_cargar') return false;
                if (alimEstadoFiltro === 'pendiente' && (c.situacion === 'pagada' || c.situacion === 'anulada')) return false;
                if (alimEstadoFiltro === 'pagada' && c.situacion !== 'pagada') return false;
                const meta = extraerAlimentacionDeNota(c.nota);
                if (alimClaseFiltro !== 'todos') {
                  if (alimClaseFiltro === 'empresa' && meta?.clase !== 'empresa' && !c.company_id) return false;
                  if (alimClaseFiltro === 'aliado' && meta?.clase !== 'aliado') return false;
                  if (alimClaseFiltro === 'contacto' && meta?.clase !== 'contacto' && !(!c.company_id && meta?.clase !== 'aliado' && meta?.clase !== 'nomina' && meta?.clase !== 'sin_ficha')) return false;
                  if (alimClaseFiltro === 'nomina' && meta?.clase !== 'nomina' && meta?.clase !== 'sin_ficha') return false;
                }
                if (alimEntidadSel && norm(c.contraparte || '') !== alimEntidadSel) return false;
                if (nqAlim && !norm(`${c.contraparte} ${c.concepto} ${c.notaLimpia}`).includes(nqAlim)) return false;
                return true;
              });
              if (cuentasAlim.length === 0) {
                return (
                  <EmptyState
                    title="No hay cuentas de Alimentación con ese filtro"
                    subtitle="Usa el botón de arriba para registrar un cobro manual o entra a «Despachos de Cocina»."
                  />
                );
              }
              return (
                <View style={{ marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13, marginBottom: 6 }}>
                    📋 Cuentas de Alimentación en Por Cobrar ({cuentasAlim.length})
                  </Text>
                  {cuentasAlim.map((c) => {
                    const descC = extraerDescuentoDeNota(c.nota);
                    const pagada = c.situacion === 'pagada';
                    const anulada = c.situacion === 'anulada';
                    return (
                      <Card key={`calim-${c.id}`} style={{ marginBottom: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5 }}>{c.contraparte}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11.5 }}>{c.concepto}</Text>
                            {descC ? (
                              <Text style={{ color: '#6B21A8', fontSize: 11, fontWeight: '700', marginTop: 2 }}>
                                🏷️ Descuento -{usd(descC.descuentoUsd)} (Bruto {usd(descC.bruto)}){descC.motivo ? ` · ${descC.motivo}` : ''}
                              </Text>
                            ) : null}
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: pagada ? colors.successSoftText : colors.brandText, fontWeight: '900', fontSize: 14 }}>
                              {usd(Number(c.monto) || 0)}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                              {pagada ? '✅ Pagada' : anulada ? '⛔ Anulada' : `Saldo: ${usd(c.saldo)}`}
                            </Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                          {!pagada && !anulada ? (
                            <>
                              <TouchableOpacity onPress={() => marcarPagada(c)} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
                                <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 11 }}>✅ Marcar pagada</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => { setAlimOpen(false); abrirAbono(c); }} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, backgroundColor: colors.accent }}>
                                <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 11 }}>💵 Abonar</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => { setAlimOpen(false); abrirDescuentoModal(c); }} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#C084FC' }}>
                                <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 11 }}>🏷️ Descuento / Modificar</Text>
                              </TouchableOpacity>
                            </>
                          ) : (
                            <TouchableOpacity onPress={() => reabrir(c)} style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11 }}>↩️ Marcar NO pagada</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </Card>
                    );
                  })}
                </View>
              );
            })() : null}

            {alimTab === 'cocina' ? (
              <>
                <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12, marginBottom: 6 }}>📅 Período a consultar</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                {([
                  ['Hoy', hoy, hoy],
                  ['Últimos 7 días', (() => { const d = new Date(); d.setDate(d.getDate() - 6); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })(), hoy],
                  ['Últimos 15 días', (() => { const d = new Date(); d.setDate(d.getDate() - 14); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })(), hoy],
                  ['Mes actual', (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; })(), hoy],
                ] as const).map(([lbl, d1, d2]) => (
                  <TouchableOpacity
                    key={lbl}
                    onPress={() => {
                      setAlimDesde(d1);
                      setAlimHasta(d2);
                      cargarGestionAlimentacion(d1, d2);
                    }}
                    style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: alimDesde === d1 && alimHasta === d2 ? colors.brand : colors.border, backgroundColor: alimDesde === d1 && alimHasta === d2 ? colors.infoSoftBg : colors.surface }}
                  >
                    <Text style={{ color: alimDesde === d1 && alimHasta === d2 ? colors.brandText : colors.text, fontWeight: '700', fontSize: 11.5 }}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'flex-end' }}>
                <View style={{ flex: 1, minWidth: 140 }}>
                  <DateField label="Desde" value={alimDesde} onChange={setAlimDesde} />
                </View>
                <View style={{ flex: 1, minWidth: 140 }}>
                  <DateField label="Hasta" value={alimHasta} onChange={setAlimHasta} />
                </View>
                <TouchableOpacity onPress={() => cargarGestionAlimentacion(alimDesde, alimHasta)} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10 }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>🔄 Calcular</Text>
                </TouchableOpacity>
              </View>
            </Card>

            {alimCargando ? (
              <Card><Text style={{ color: colors.muted, textAlign: 'center', padding: spacing.md, fontWeight: '700' }}>⏳ Calculando comidas y deudas del período…</Text></Card>
            ) : alimError ? (
              <Card><Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {alimError}</Text></Card>
            ) : (() => {
              const nqAlim = norm(alimBusq);
              const visibles = alimFilas.filter((f) => {
                if (alimClaseFiltro === 'empresa' && f.claseCxc !== 'empresa') return false;
                if (alimClaseFiltro === 'aliado' && f.claseCxc !== 'aliado') return false;
                if (alimClaseFiltro === 'contacto' && f.claseCxc !== 'contacto') return false;
                if (alimClaseFiltro === 'nomina' && f.claseCxc !== 'nomina' && f.claseCxc !== 'sin_ficha') return false;
                if (alimEntidadSel && norm(f.nombre) !== alimEntidadSel) return false;
                if (alimEstadoFiltro !== 'todos') {
                  const ex = buscarCuentaPorAlimentacionFila(f, alimDesde, alimHasta);
                  if (alimEstadoFiltro === 'sin_cargar' && ex) return false;
                  if (alimEstadoFiltro === 'pendiente' && (!ex || ex.estado === 'pagada' || ex.estado === 'anulada')) return false;
                  if (alimEstadoFiltro === 'pagada' && (!ex || ex.estado !== 'pagada')) return false;
                }
                if (nqAlim && !norm(`${f.nombre} ${f.detalle.join(' ')}`).includes(nqAlim)) return false;
                return true;
              });
              const totBruto = visibles.reduce((s, f) => s + f.monto, 0);
              const totComidas = visibles.reduce((s, f) => s + f.comidas, 0);
              const pendientesLote = visibles.filter(
                (f) => f.monto > 0 && !buscarCuentaPorAlimentacionFila(f, alimDesde, alimHasta),
              );

              return (
                <>
                  <Card style={{ marginBottom: spacing.sm }}>
                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
                      Total calculado ({visibles.length} cuentas · {totComidas} comidas): {usd(totBruto)}
                    </Text>
                    {pendientesLote.length > 0 ? (
                      <TouchableOpacity
                        disabled={alimLoteGuardando}
                        onPress={() => cargarTodoLoCobrableDeCocina(pendientesLote)}
                        style={{ marginTop: spacing.xs, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: spacing.md, alignItems: 'center' }}
                      >
                        <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 12.5 }}>
                          {alimLoteGuardando
                            ? 'Cargando lote…'
                            : `⚡ Cargar todo lo cobrable del rango (${pendientesLote.length} · ${usd(pendientesLote.reduce((s, x) => s + x.monto, 0))})`}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </Card>
                  {visibles.length === 0 ? (
                    <EmptyState title="Sin entregas en este rango" subtitle="Prueba ampliando las fechas o cambiando el filtro." />
                  ) : visibles.map((f) => {
                    const existenteRaw = buscarCuentaPorAlimentacionFila(f, alimDesde, alimHasta);
                    const existenteCalc = existenteRaw ? ordenadas.find((x) => x.id === existenteRaw.id) ?? null : null;
                    const descEx = existenteRaw ? extraerDescuentoDeNota(existenteRaw.nota) : null;
                    const guardando = alimGuardandoClave === f.clave;

                    return (
                      <Card key={f.clave} style={{ marginBottom: spacing.xs }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.xs }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>{f.nombre}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                              {f.comidas} comidas · QR: {f.porQr} · Carnet: {f.porCarnet} · Contactos: {f.porContacto}
                              {f.sinPrecio > 0 ? ` · ⚠️ ${f.sinPrecio} sin precio` : ''}
                            </Text>
                            {f.montoInterno > 0 ? (
                              <Text style={{ color: colors.muted, fontSize: 11 }}>
                                ℹ️ Marcado como consumo interno en Cocina ({usd(f.montoInterno)} ref.) — puedes cobrarlo igual abajo si aplica.
                              </Text>
                            ) : null}
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 16 }}>{usd(f.monto)}</Text>
                            <Text style={{ color: colors.muted, fontSize: 10 }}>Bruto comidas</Text>
                          </View>
                        </View>

                        {f.items && f.items.length > 0 ? (
                          <View style={{ marginTop: 6, padding: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 2 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>🍽️ Detalle por plato:</Text>
                            {f.items.map((it, idxIt) => {
                              const nomPlato = it.plato
                                ? it.plato
                                : it.categoria === 'desayuno'
                                  ? 'Desayuno'
                                  : it.categoria === 'almuerzo'
                                    ? 'Almuerzo'
                                    : it.categoria === 'lunch'
                                      ? 'Lunch'
                                      : it.categoria === 'cena'
                                        ? 'Cena'
                                        : it.categoria;
                              return (
                                <View key={`it-${idxIt}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                  <Text style={{ color: colors.text, fontSize: 11.5, flex: 1 }}>
                                    • {nomPlato}: {it.cantidad} × {it.precio !== null ? usd(it.precio) : '⚠️ Sin precio'}
                                    {!it.seCobra ? ' (interno)' : ''}
                                  </Text>
                                  <Text style={{ color: it.seCobra ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 11.5 }}>
                                    {it.precio !== null ? usd(it.monto) : '—'}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        ) : null}

                        {existenteRaw ? (
                          <View style={{ marginTop: spacing.xs, padding: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                              {existenteRaw.estado === 'pagada' ? '✅ Pagada en Por Cobrar' : existenteRaw.estado === 'anulada' ? '⛔ Anulada' : '⏳ Pendiente en Por Cobrar'} · Monto actual: {usd(Number(existenteRaw.monto) || 0)}
                              {existenteCalc ? ` · Saldo: ${usd(existenteCalc.saldo)}` : ''}
                            </Text>
                            {descEx ? (
                              <Text style={{ color: '#6B21A8', fontWeight: '700', fontSize: 11 }}>
                                🏷️ Descuento aplicado: -{usd(descEx.descuentoUsd)} ({descEx.tipo === 'pct' ? `${descEx.valor}%` : 'fijo'}){descEx.motivo ? ` · ${descEx.motivo}` : ''}
                              </Text>
                            ) : null}
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                              <TouchableOpacity disabled={guardando} onPress={() => cargarEnPorCobrarDesdeAlimentacion(f, false)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.brand }}>
                                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>{guardando ? 'Actualizando…' : '🔄 Actualizar monto'}</Text>
                              </TouchableOpacity>
                              {existenteCalc ? (
                                <TouchableOpacity onPress={() => { setAlimOpen(false); abrirDescuentoModal(existenteCalc); }} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#C084FC' }}>
                                  <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 11.5 }}>🏷️ Descuento / Modificar</Text>
                                </TouchableOpacity>
                              ) : null}
                              {existenteCalc && existenteRaw.estado !== 'pagada' && existenteRaw.estado !== 'anulada' ? (
                                <TouchableOpacity onPress={() => marcarPagada(existenteCalc)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
                                  <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 11.5 }}>✅ Marcar pagada</Text>
                                </TouchableOpacity>
                              ) : null}
                              {existenteCalc && (existenteRaw.estado === 'pagada' || existenteRaw.estado === 'anulada') ? (
                                <TouchableOpacity onPress={() => reabrir(existenteCalc)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11.5 }}>↩️ Marcar NO pagada</Text>
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          </View>
                        ) : f.monto > 0 ? (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs }}>
                            <TouchableOpacity disabled={guardando} onPress={() => cargarEnPorCobrarDesdeAlimentacion(f, false)} style={{ flexGrow: 1, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.accent, alignItems: 'center' }}>
                              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>{guardando ? 'Guardando…' : '➕ Cargar a Por Cobrar'}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity disabled={guardando} onPress={() => { setAlimOpen(false); cargarEnPorCobrarDesdeAlimentacion(f, true); }} style={{ flexGrow: 1, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, backgroundColor: '#F3E8FF', borderWidth: 1, borderColor: '#C084FC', alignItems: 'center' }}>
                              <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 12 }}>🏷️ Cargar con Descuento</Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={() => {
                              setAlimTab('cuentas');
                              setAlimManualOpen(true);
                              if (f.companyId) {
                                setAlimManTipo('empresa');
                                setAlimManEmpresaId(f.companyId);
                                setAlimManLibre('');
                              } else {
                                setAlimManTipo('persona');
                                setAlimManEmpresaId(null);
                                setAlimManLibre(f.nombre);
                              }
                              setAlimManComidas(String(f.comidas || ''));
                              setAlimManMonto(f.montoInterno > 0 ? String(f.montoInterno) : '');
                            }}
                            style={{ marginTop: spacing.xs, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.md, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.brand, alignItems: 'center' }}
                          >
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                              ➕ Cobrar desde Por Cobrar (manual{f.montoInterno > 0 ? ` · ref. ${usd(f.montoInterno)}` : ''})
                            </Text>
                          </TouchableOpacity>
                        )}
                      </Card>
                    );
                  })}
                </>
              );
            })()}
              </>
            ) : null}
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Aplicar / Modificar Descuento en Por Cobrar ── */}
      <Modal visible={Boolean(descCuenta)} animationType="slide" onRequestClose={() => setDescCuenta(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>🏷️ Descuento y ajuste en Por Cobrar</SectionTitle>
            {descCuenta ? (
              <Card>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>{descCuenta.contraparte}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{descCuenta.concepto}</Text>

                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.md, marginBottom: 4 }}>Monto bruto antes de descuento (USD):</Text>
                <TextInput
                  value={descBrutoEdit}
                  onChangeText={setDescBrutoEdit}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor={colors.muted}
                  style={inputStyle}
                />

                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Tipo de descuento:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                  {([
                    ['usd', '💵 Monto fijo ($)'],
                    ['pct', '％ Porcentaje (%)'],
                  ] as const).map(([dt, dl]) => {
                    const on = descTipo === dt;
                    return (
                      <TouchableOpacity
                        key={`dm-${dt}`}
                        onPress={() => setDescTipo(dt)}
                        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#7C3AED' : colors.border, backgroundColor: on ? '#7C3AED' : colors.surface }}
                      >
                        <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>{dl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                  {descTipo === 'pct' ? 'Porcentaje a descontar (0 a 100%):' : 'Monto a descontar (USD):'}
                </Text>
                <TextInput
                  value={descValor}
                  onChangeText={setDescValor}
                  keyboardType="numeric"
                  placeholder={descTipo === 'pct' ? 'Ej: 15' : 'Ej: 20.00'}
                  placeholderTextColor={colors.muted}
                  style={inputStyle}
                />

                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Motivo / observación del descuento (opcional):</Text>
                <TextInput
                  value={descMotivo}
                  onChangeText={setDescMotivo}
                  placeholder="Ej: Descuento aliado comercial / Cortesía"
                  placeholderTextColor={colors.muted}
                  style={inputStyle}
                />

                {(() => {
                  const b = parseNum(descBrutoEdit);
                  const v = parseNum(descValor);
                  const cD = calcularDescuentoCxc(b, descTipo, v);
                  return (
                    <View style={{ marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, backgroundColor: '#FAF5FF', borderWidth: 1, borderColor: '#C084FC', gap: 4 }}>
                      <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 12.5 }}>Bruto: {usd(cD.bruto)}</Text>
                      <Text style={{ color: '#6B21A8', fontWeight: '800', fontSize: 12.5 }}>Descuento: -{usd(cD.descuentoUsd)} ({cD.porcentajeReal}%)</Text>
                      <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15 }}>Neto a cobrar: {usd(cD.neto)}</Text>
                    </View>
                  );
                })()}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md }}>
                  <TouchableOpacity disabled={descGuardando} onPress={() => guardarDescuentoModal(false)} style={{ flexGrow: 1, backgroundColor: '#7C3AED', borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{descGuardando ? 'Guardando…' : '💾 Guardar descuento'}</Text>
                  </TouchableOpacity>
                  {extraerDescuentoDeNota(descCuenta.nota) ? (
                    <TouchableOpacity disabled={descGuardando} onPress={() => guardarDescuentoModal(true)} style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>🗑 Quitar descuento</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity disabled={descGuardando} onPress={() => setDescCuenta(null)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ) : null}
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Opciones con checks para el Recibo de Cobro ── */}
      <Modal visible={Boolean(reciboOpcionesDe)} animationType="slide" onRequestClose={() => setReciboOpcionesDe(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>🧾 Opciones del Recibo de Cobro</SectionTitle>
            {reciboOpcionesDe ? (
              <Card>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>{reciboOpcionesDe.contraparte}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{reciboOpcionesDe.concepto}</Text>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 14, marginTop: 4 }}>
                  Monto: {usd(Number(reciboOpcionesDe.monto) || 0)} · Saldo: {usd(reciboOpcionesDe.saldo)}
                </Text>

                {recCargandoMenu ? (
                  <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700', marginTop: spacing.sm }}>
                    ⏳ Buscando el desglose de platos y precios de este período…
                  </Text>
                ) : null}

                <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800', marginTop: spacing.md, marginBottom: 6 }}>
                  Marca o desmarca lo que quieres que aparezca en el Recibo de Cobro:
                </Text>

                <View style={{ gap: 8 }}>
                  {([
                    [recOptDesglose, () => setRecOptDesglose((v) => !v), '🍽️ Mostrar desglose por plato / menú (cantidades)'],
                    [recOptPrecio, () => setRecOptPrecio((v) => !v), '💲 Mostrar precio estipulado por menú y subtotal'],
                    [recOptDescuento, () => setRecOptDescuento((v) => !v), '🏷️ Mostrar descuento aplicado y monto bruto'],
                    [recOptNota, () => setRecOptNota((v) => !v), '📌 Mostrar nota / observaciones'],
                    [recOptCondiciones, () => setRecOptCondiciones((v) => !v), '🤝 Mostrar condiciones de pago'],
                  ] as const).map(([activo, toggleFn, label], idxChk) => (
                    <TouchableOpacity
                      key={`ropt-${idxChk}`}
                      onPress={toggleFn}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 10,
                        borderRadius: radius.md,
                        borderWidth: 1,
                        borderColor: activo ? colors.brand : colors.border,
                        backgroundColor: activo ? colors.infoSoftBg : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ fontSize: 16 }}>{activo ? '☑️' : '☐'}</Text>
                      <Text style={{ color: activo ? colors.brandText : colors.text, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {(() => {
                  const previewLineas = recOptDesglose
                    ? formatearDesgloseMenuTexto(recNotaConMenu ?? reciboOpcionesDe.nota, { incluirPrecio: recOptPrecio })
                    : [];
                  if (previewLineas.length === 0) return null;
                  return (
                    <View style={{ marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 2 }}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>Vista previa del menú en el recibo:</Text>
                      {previewLineas.map((l, i) => (
                        <Text key={`prev-m-${i}`} style={{ color: colors.text, fontSize: 11.5 }}>• {l}</Text>
                      ))}
                    </View>
                  );
                })()}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md }}>
                  <TouchableOpacity
                    disabled={recCargandoMenu}
                    onPress={async () => {
                      const target = reciboOpcionesDe;
                      const notaUsar = recNotaConMenu ?? target.nota;
                      setReciboOpcionesDe(null);
                      await ejecutarGenerarRecibo(target, {
                        notaBase: notaUsar,
                        desglose: recOptDesglose,
                        precio: recOptPrecio,
                        descuento: recOptDescuento,
                        nota: recOptNota,
                        condiciones: recOptCondiciones,
                      });
                    }}
                    style={{ flexGrow: 1, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>
                      🧾 Generar Recibo de Cobro
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setReciboOpcionesDe(null)}
                    style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center' }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ) : null}
          </ScrollView>
        </Screen>
      </Modal>

      {/* Al final: en web gana el último modal montado. */}
      {draftPlanModalOpen ? (
        <PlanPagoModal
          visible
          titulo={documento.trim() || concepto.trim() || 'Nueva cuenta por pagar'}
          totalUsd={parseNum(monto)}
          alicuotaIva={aplicaIvaForm ? (parseNum(alicuotaIvaForm) || 0) : 0}
          planInicial={draftPlanPago}
          tasaBcv={tasaBcv}
          onGuardar={async (plan) => {
            setDraftPlanPago(plan);
            setDraftPlanModalOpen(false);
            return true;
          }}
          onClose={() => setDraftPlanModalOpen(false)}
        />
      ) : null}
      {planDe ? (
        <PlanPagoModal
          visible
          titulo={planDe.ocCode || planDe.traza?.reqCode || planDe.code || planDe.documento || planDe.contraparte}
          totalUsd={planDe.desgloseIslr?.activo ? planDe.desgloseIslr.netoTransferirUsd : (Number(planDe.monto) || 0)}
          alicuotaIva={alicuotaDe(planDe)}
          planInicial={planDeCuenta(planDe)?.plan ?? null}
          tasaBcv={tasaBcv}
          onGuardar={(plan) => guardarPlanCuenta(planDe, plan)}
          onClose={() => setPlanDe(null)}
        />
      ) : null}
      {mensajeDe ? (
        <MensajeCuentaModal
          visible
          datos={mensajeDe.map(datosMensajeDe)}
          usuarioId={session?.user?.id}
          modoInicial={modoMensajeInicial}
          desde={modoFechaCxp !== 'todas' ? fechaDesdeCxp : null}
          hasta={modoFechaCxp === 'dia' ? fechaDesdeCxp : modoFechaCxp === 'rango' ? fechaHastaCxp : null}
          empresaTexto={empresaFiltroTexto}
          onClose={() => setMensajeDe(null)}
          copiar={copiarTextoPortapapeles}
        />
      ) : null}
      {sinFacturaTarget ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setSinFacturaTarget(null)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.lg }}>
            <Card style={{ maxWidth: 520, width: '100%', alignSelf: 'center', gap: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
                🚫 Marcar como «Sin factura (justificada)»
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {sinFacturaTarget.length === 1
                  ? `Cuenta de ${sinFacturaTarget[0].contraparte} (${usd(sinFacturaTarget[0].monto)}). Saldrá de «⚠️ Sin factura» con este motivo registrado.`
                  : `${sinFacturaTarget.length} cuentas seleccionadas saldrán de «⚠️ Sin factura» con el mismo motivo obligatorio.`}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[
                  'Pago viejo sin soporte',
                  'Servicio informal / mano de obra sin factura',
                  'Caja chica sin factura',
                  'Gasto menor operativo',
                ].map((ej) => (
                  <TouchableOpacity
                    key={ej}
                    onPress={() => setMotivoSinFactura(ej)}
                    style={{
                      borderWidth: 1,
                      borderColor: motivoSinFactura === ej ? colors.brand : colors.border,
                      backgroundColor: motivoSinFactura === ej ? colors.brand + '22' : colors.surfaceAlt,
                      borderRadius: radius.pill,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{ej}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>
                Motivo / justificación (obligatorio, mínimo 5 caracteres)
              </Text>
              <TextInput
                value={motivoSinFactura}
                onChangeText={setMotivoSinFactura}
                placeholder="Ej. Pago viejo sin soporte físico/digital…"
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={3}
                style={[inputStyle, { minHeight: 72, textAlignVertical: 'top' }]}
              />
              <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: 4 }}>
                <TouchableOpacity
                  disabled={guardandoSinFactura}
                  onPress={() => setSinFacturaTarget(null)}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={guardandoSinFactura}
                  onPress={confirmarMarcarSinFactura}
                  style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, opacity: guardandoSinFactura ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                    {guardandoSinFactura ? 'Guardando…' : '💾 Confirmar sin factura'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>
          </View>
        </Modal>
      ) : null}
      {draftCotizacionesModalOpen ? (
        <CotizacionesModal
          visible
          onClose={() => setDraftCotizacionesModalOpen(false)}
          title={edit ? 'Cotizaciones Comparativas de la Cuenta' : 'Cotizaciones Comparativas (Nueva Cuenta por Pagar)'}
          requirementCode={documento.trim() || reqAtado?.code || null}
          requirementItems={
            atadaReq && reqAtado?.items
              ? reqAtado.items
              : concepto.trim()
              ? [
                  {
                    product_id: null,
                    name: concepto.trim(),
                    qty: 1,
                    unit: 'UND',
                    est_price: parseNum(montoBaseForm) || parseNum(monto) || 0,
                    currency: 'USD',
                  },
                ]
              : []
          }
          cotizaciones={cotizacionesDraftEfectivas}
          suppliers={suppliers}
          rateBcv={tasaBcv || 0}
          canEdit={!proveedorBloqueado}
          onSaveCotizaciones={async (nuevas, ganadora) => {
            await aplicarCotizacionesEnDraftCxp(nuevas, ganadora);
          }}
        />
      ) : null}
      {cotizacionesCuentaCxp ? (
        <CotizacionesModal
          visible
          onClose={() => setCotizacionesCuentaCxp(null)}
          title="Cotizaciones Comparativas de Compra"
          requirementCode={cotizacionesCuentaCxp.ocCode || cotizacionesCuentaCxp.traza?.reqCode || cotizacionesCuentaCxp.code || cotizacionesCuentaCxp.documento || null}
          requirementItems={
            cotizacionesCuentaCxp.traza?.reqVinculado?.items ||
            cotizacionesCuentaCxp.traza?.items ||
            []
          }
          cotizaciones={obtenerCotizacionesCuentaCxp(cotizacionesCuentaCxp)}
          suppliers={suppliers}
          rateBcv={tasaBcv || 0}
          canEdit={puedeGestionarCotizacionesCuentaCxp(cotizacionesCuentaCxp)}
          onSaveCotizaciones={async (nuevas, ganadora) => {
            await guardarCotizacionesEnCuentaCxp(cotizacionesCuentaCxp, nuevas, ganadora);
          }}
        />
      ) : null}
      <VisorDocumentoModal doc={visorDoc} onClose={() => setVisorDoc(null)} />
      <DevolverARequerimientoModal
        visible={Boolean(devolverCxpTarget)}
        reqCode={devolverCxpTarget?.req.code}
        motivo={devolverCxpMotivo}
        onChangeMotivo={setDevolverCxpMotivo}
        desmarcarCot={devolverCxpDesmarcarCot}
        onToggleDesmarcarCot={() => setDevolverCxpDesmarcarCot((v) => !v)}
        limpiarPrecios={devolverCxpLimpiarPrecios}
        onToggleLimpiarPrecios={() => setDevolverCxpLimpiarPrecios((v) => !v)}
        busy={devolverCxpBusy}
        onCancel={() => setDevolverCxpTarget(null)}
        onConfirm={confirmarDevolverReqDesdeCxp}
      />
    </Screen>
  );
}

// Las dos pestañas, para que Compras las monte junto a las suyas. Se exponen
// desde acá para no repetir etiqueta ni icono en dos archivos.
export const CUENTAS_TABS: { key: CuentaTipo; label: string; icon: string }[] = [
  { key: 'por_pagar', label: TIPO_CFG.por_pagar.label, icon: TIPO_CFG.por_pagar.icon },
  { key: 'por_cobrar', label: TIPO_CFG.por_cobrar.label, icon: TIPO_CFG.por_cobrar.icon },
];
