import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Image,
  Linking,
  Platform,
  Share,
} from 'react-native';
import { Screen, Card, SectionTitle } from '../ui';
import { DateField } from '../DateField';
import { VisorDocumentoModal, type VisorDocumentoState } from '../VisorDocumentoModal';
import { useTheme } from '../../theme/ThemeContext';
import { spacing, radius } from '../../theme';
import { useToast } from '../ToastProvider';
import { useConfirm } from '../ConfirmProvider';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { invalidateTableCache } from '../../lib/tableCache';
import { leerNumero } from '../../lib/numeros';
import { norm } from '../../lib/text';
import { fmtBs, bsFromUsd } from '../../lib/bcv';
import { exportPdf } from '../../lib/pdf';
import { reciboCuentaHtml } from '../../lib/reciboCuenta';
import { PlanPagoModal } from '../PlanPagoModal';
import { MensajeCuentaModal } from '../MensajeCuentaModal';
import {
  PLAN_PAGO_ACTIVO,
  PlanPago,
  normalizarPlan,
  estadoPartes,
  lineaParte,
  tituloParte,
  advertenciaPlanGuardado,
  baseEIva,
} from '../../lib/planPago';
import { DatosMensajeCuenta } from '../../lib/cuentaMensaje';
import {
  pickAndUploadDocFile,
  pickAndUploadDocFiles,
  takePhotoAndUpload,
} from '../../lib/photo';
import {
  extraerReciboPagoCuenta,
  inyectarReciboPagoEnNota,
  inyectarIvaEnCuentaNota,
  extraerComprobanteAbono,
  inyectarComprobanteEnAbonoNota,
  extraerFacturaCuenta,
  inyectarFacturaEnCuentaNota,
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  autorAprobadoCxp,
  fechaAprobadaCxp,
  extraerRevisionContadoCxp,
  inyectarRevisionContadoCxpEnNota,
  autorRevisadoContadoCxp,
  fechaRevisadaContadoCxp,
  inyectarCondicionesPagoEnNota,
  extraerCondicionesPago,
  CONDICIONES_PAGO_CHIPS,
  toggleChipCondicionPago,
  type ArchivoSoporte,
} from '../../lib/cuentasPago';
import {
  extraerSinFacturaJustificada,
  aplicarSinFacturaJustificadaEnNota,
  quitarSinFacturaJustificadaEnNota,
  validarMotivoSinFactura,
} from '../../lib/cuentasFactura';
import {
  limpiarNotasUsuario,
  extraerCapturaPago,
  empaquetarNotasConCaptura,
} from '../../lib/proveedorPago';
import { inyectarEmpresaEnNota, fmtFechaAprobacionLegible } from '../../lib/cuentasEmpresa';
import { FIRMA_CHELY_INFO, resolverFirmanteCompra } from '../../lib/requerimiento';
import {
  anexarEventoHistorial,
  extraerEventosHistorial,
  calcularDiffItemsCompra,
  construirTimelineExpediente,
  type EventoHistorialCompra,
} from '../../lib/comprasHistorico';
import { TimelineExpedienteBox } from '../../screens/HistoricoComprasTab';
import {
  etiquetaMaquinariaConPlaca,
  etiquetaVehiculoConPlaca,
} from '../../lib/serviciosManoObra';
import {
  extraerContadoMeta,
  inyectarContadoMetaEnNota,
  limpiarNotaFotoProducto,
  esCompraContadoEnVes,
  resolverTasaCompraContado,
  normalizarRenglonCompraContado,
  calcularResumenCompraContado,
  calcularDeltasSalidaInmediataContado,
  reconciliarMovimientosContado,
  construirMotivoSalidaContado,
  inyectarAnulacionContadoEnNota,
  extraerAnulacionContado,
  resolverEstadoLiquidacionContado,
  purchaseLinesARequirementLines,
  desgloseProveedoresDeCompraContado,
  construirTextoCopiablePagoContado,
  inyectarMetodosProveedorContadoEnNota,
  extraerMetodosProveedorContado,
  inyectarPlanPagoContadoEnNota,
  resolverPlanPagoEfectivoContado,
  type GrupoDesgloseProveedorContado,
} from '../../lib/comprasDirectas';
import { fechaBcvLegible } from '../../lib/bcvTasas';
import {
  actualizarMontosIslrEnNota,
  aplicarIslrEnNota,
  estaIslrDesactivadoEnNota,
  leerIslrDeNota,
} from '../../lib/islrRetencion';
import type {
  AuditLog,
  Company,
  Cuenta,
  CuentaAbono,
  DirectPurchase,
  InventoryLevel,
  InventoryRequirement,
  Machinery,
  PurchaseLine,
  Supplier,
  Vehicle,
} from '../../types/database';

const money = (n: number) =>
  (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const CHIPS_METODO_INDIVIDUAL_PROV = [
  '🏦 Transferencia Bancaria',
  '📲 Pago Móvil',
  '💵 Efectivo / Divisas $',
  '💸 Zelle',
  '🪙 Binance / USDT',
  '💳 Punto / Débito',
] as const;

const usd = (n: number) =>
  `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const pad2 = (n: number) => String(n).padStart(2, '0');
const hoyISO = () => {
  const d = new Date(Date.now() - 4 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
};
const fmtFecha = (iso?: string | null) => {
  const s = String(iso ?? '').slice(0, 10);
  const [y, m, d] = s.split('-');
  return y && m && d ? `${d}/${m}/${y}` : s || '—';
};

const METODOS_ABONO = ['PAGO MÓVIL', 'TRANSFERENCIA BS', 'EFECTIVO $', 'ZELLE', 'USDT', 'TRANSFERENCIA $', 'OTRO'];

const PASOS_MOV_SIN_MIGRACION: { detecta: RegExp; columnas: string[] }[] = [
  { detecta: /machinery_id|vehicle_id/i, columnas: ['machinery_id', 'vehicle_id'] },
  { detecta: /company_id/i, columnas: ['company_id'] },
  { detecta: /unit_cost/i, columnas: ['unit_cost'] },
];

function quitarCols(filas: Record<string, unknown>[], cols: string[]): Record<string, unknown>[] {
  return filas.map((f) => {
    const copia = { ...f };
    for (const c of cols) delete copia[c];
    return copia;
  });
}

async function copiarPortapapeles(texto: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {}
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = texto;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) return true;
    }
  } catch {}
  if (Platform.OS !== 'web') {
    try {
      await Share.share({ message: texto });
      return true;
    } catch {}
  }
  return false;
}

export interface CompraContadoAccionesBlockProps {
  compra: DirectPurchase;
  reqOrigen?: Partial<InventoryRequirement> | null;
  cuentaEspejo: Cuenta | null;
  abonosCuenta: CuentaAbono[];
  canWrite: boolean;
  puedeAprobarPagos: boolean;
  aprobadoresLabel: string;
  tasaBcv: number | null;
  tasaBcvFecha?: string | null;
  tasaBcvError?: string | null;
  companies: Company[];
  suppliers: Supplier[];
  catalog: InventoryLevel[];
  machinery: Machinery[];
  vehicles: Vehicle[];
  onVerFactura: () => void;
  onVerComprobante: () => void;
  onVerFotoObjeto?: () => void;
  tieneFotoObjeto?: boolean;
  onExportarPdfCompra: () => void;
  onAbrirEditar: () => void;
  onRefrescarTodo: () => void;
  onRefrescarProveedores?: () => void;
}

export function CompraContadoAccionesBlock({
  compra: c,
  reqOrigen = null,
  cuentaEspejo: ctaProp,
  abonosCuenta,
  canWrite,
  puedeAprobarPagos,
  aprobadoresLabel,
  tasaBcv,
  tasaBcvFecha = null,
  tasaBcvError = null,
  companies,
  suppliers,
  catalog,
  machinery,
  vehicles,
  onVerFactura,
  onVerComprobante,
  onVerFotoObjeto,
  tieneFotoObjeto,
  onExportarPdfCompra,
  onAbrirEditar,
  onRefrescarTodo,
  onRefrescarProveedores,
}: CompraContadoAccionesBlockProps) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const { session, fullName } = useAuth();
  const uid = session?.user?.id ?? null;
  const autorActual = fullName || session?.user?.email || 'Compras';
  const hoy = hoyISO();

  const companyName = (id: string | null) =>
    id ? companies.find((co) => co.id === id)?.name ?? 'Empresa' : 'Sin empresa';
  const supplierObj = useMemo(
    () => (c.supplier_id ? suppliers.find((s) => s.id === c.supplier_id) ?? null : null),
    [c.supplier_id, suppliers],
  );
  const supplierName = supplierObj?.name ?? 'PROVEEDOR';

  const equipoDestinoLbl = useMemo(() => {
    if (c.machinery_id) {
      const m = machinery.find((x) => x.id === c.machinery_id);
      return m ? etiquetaMaquinariaConPlaca(m) : null;
    }
    if (c.vehicle_id) {
      const v = vehicles.find((x) => x.id === c.vehicle_id);
      return v ? etiquetaVehiculoConPlaca(v) : null;
    }
    return null;
  }, [c.machinery_id, c.vehicle_id, machinery, vehicles]);

  const metaCard = useMemo(
    () => extraerContadoMeta(c.note) || (ctaProp ? extraerContadoMeta(ctaProp.nota) : null),
    [c.note, ctaProp],
  );
  const infoAnulada = useMemo(() => extraerAnulacionContado(c.note), [c.note]);
  const estadoLiq = useMemo(
    () => resolverEstadoLiquidacionContado(c, ctaProp, abonosCuenta),
    [c, ctaProp, abonosCuenta],
  );
  const esAnulada = estadoLiq.situacion === 'anulada';
  const estaAbierta = estadoLiq.situacion === 'pendiente' || estadoLiq.situacion === 'abonada';

  const apEspejo = ctaProp ? extraerAprobacionCxp(ctaProp.nota) : null;
  const revEspejo = ctaProp ? extraerRevisionContadoCxp(ctaProp.nota) : null;
  const revisadaChely = apEspejo?.estado === 'aprobado' || revEspejo?.estado === 'revisado';
  const [visorDoc, setVisorDoc] = useState<VisorDocumentoState | null>(null);
  const abrirVisor = (url: string, titulo?: string | null, tipo?: 'image' | 'pdf' | null) =>
    setVisorDoc({ url, titulo: titulo ?? null, tipo: tipo ?? null });

  const alicuotaNum = Number(c.alicuota_iva ?? ctaProp?.alicuota_iva ?? 0) || 0;
  const totalUsd = estadoLiq.totalUsd;
  const { base: baseUsd, iva: ivaUsd } = baseEIva(totalUsd, alicuotaNum);
  const esMonedaVes = useMemo(
    () => esCompraContadoEnVes(metaCard, c.items),
    [metaCard, c.items],
  );
  const esHistoricaCerrada = estadoLiq.situacion === 'pagada' || esAnulada;
  const tasaResuelta = useMemo(
    () =>
      resolverTasaCompraContado({
        situacion: estadoLiq.situacion,
        moneda: esMonedaVes ? 'VES' : 'USD',
        totalUsd,
        meta: metaCard,
        items: c.items,
        tasaBcvHoy: tasaBcv,
        fechaTasaHoy: tasaBcvFecha,
        fechaCompra: c.created_at,
      }),
    [estadoLiq.situacion, esMonedaVes, totalUsd, metaCard, c.items, tasaBcv, tasaBcvFecha, c.created_at],
  );
  const tasaCompra = tasaResuelta.tasaEfectiva;
  const totalBsEfectivo = tasaResuelta.totalBs;

  // Soportes resueltos (múltiples facturas y comprobantes)
  const facInfo = useMemo(
    () => extraerFacturaCuenta({ nota: c.note, factura_url: c.factura_url }) || (ctaProp ? extraerFacturaCuenta(ctaProp) : null),
    [c.note, c.factura_url, ctaProp],
  );
  const listaFacturas: ArchivoSoporte[] = useMemo(() => {
    if (facInfo?.archivos && facInfo.archivos.length > 0) return facInfo.archivos;
    if (c.factura_url) {
      return [{ url: c.factura_url, tipo: c.factura_type === 'pdf' ? 'pdf' : 'image', nombre: c.factura_name || 'Factura' }];
    }
    if (facInfo?.url) {
      return [{ url: facInfo.url, tipo: facInfo.tipo === 'pdf' ? 'pdf' : 'image', nombre: facInfo.nombre || 'Factura' }];
    }
    if (ctaProp?.factura_url) {
      return [{ url: ctaProp.factura_url, tipo: 'image', nombre: 'Factura' }];
    }
    return [];
  }, [facInfo, c.factura_url, c.factura_type, c.factura_name, ctaProp?.factura_url]);

  const tieneFacturaSubida = listaFacturas.length > 0;
  const sinFacturaJust = useMemo(
    () => extraerSinFacturaJustificada(c.note) || (ctaProp ? extraerSinFacturaJustificada(ctaProp.nota) : null),
    [c.note, ctaProp],
  );

  const recInfo = useMemo(
    () => extraerReciboPagoCuenta({ nota: c.note }) || (ctaProp ? extraerReciboPagoCuenta(ctaProp) : null),
    [c.note, ctaProp],
  );
  const listaComprobantes: ArchivoSoporte[] = useMemo(() => {
    if (recInfo?.archivos && recInfo.archivos.length > 0) return recInfo.archivos;
    if (recInfo?.url) {
      return [{ url: recInfo.url, tipo: recInfo.tipo === 'pdf' ? 'pdf' : 'image', nombre: recInfo.nombre || 'Comprobante de pago' }];
    }
    return [];
  }, [recInfo]);

  // 📋 Plan de Pago (hereda automáticamente de cuenta espejo, nota CD o REQ original)
  const planActual = useMemo<PlanPago | null>(() => {
    if (!PLAN_PAGO_ACTIVO) return null;
    return resolverPlanPagoEfectivoContado({
      compraNote: c.note,
      cuentaPlanPago: ctaProp?.plan_pago ?? null,
      reqPlanPago: (reqOrigen as any)?.plan_pago ?? null,
    });
  }, [c.note, ctaProp?.plan_pago, (reqOrigen as any)?.plan_pago]);
  const estadosPlan = useMemo(
    () => (planActual ? estadoPartes(planActual.partes, abonosCuenta) : []),
    [planActual, abonosCuenta],
  );
  const advPlan = useMemo(
    () => (planActual ? advertenciaPlanGuardado(planActual.partes, tasaBcv) : null),
    [planActual, tasaBcv],
  );

  // 📜 Histórico de movimientos (eventos en nota + cuenta + abonos + audit_logs bajo demanda)
  const [auditLogsExtra, setAuditLogsExtra] = useState<AuditLog[]>([]);
  const [cargandoAudit, setCargandoAudit] = useState(false);
  const [auditCargado, setAuditCargado] = useState(false);

  const cargarAuditBajoDemanda = async () => {
    if (auditCargado || cargandoAudit) return;
    setCargandoAudit(true);
    try {
      const ids = [c.id, ctaProp?.id, ...abonosCuenta.map((a) => a.id)].filter((x): x is string => Boolean(x));
      if (ids.length > 0) {
        const { data } = await supabase
          .from('audit_logs')
          .select('*')
          .in('row_id', ids)
          .order('created_at', { ascending: false })
          .limit(80);
        if (data) setAuditLogsExtra(data as AuditLog[]);
      }
      setAuditCargado(true);
    } catch {
      setAuditCargado(true);
    } finally {
      setCargandoAudit(false);
    }
  };

  const eventosTimeline = useMemo<EventoHistorialCompra[]>(() => {
    const map = new Map<string, EventoHistorialCompra>();
    // 1. Evento base de creación de la compra directa
    const baseKey = `creacion-cd-${c.id}`;
    const detPartes = [
      `Proveedor: ${supplierName}`,
      `Total: ${usd(totalUsd)}${totalBsEfectivo > 0 ? ` (${fmtBs(totalBsEfectivo)})` : ''}`,
      metaCard?.autorizadoPor ? `Autorizó: ${metaCard.autorizadoPor}` : '',
      metaCard?.pagadoPor ? `Pagó: ${metaCard.pagadoPor}` : '',
      equipoDestinoLbl ? `Destino: ${equipoDestinoLbl}` : '',
      metaCard?.frente ? `Frente: ${metaCard.frente}` : '',
    ].filter(Boolean);
    map.set(baseKey, {
      id: baseKey,
      at: c.created_at || new Date().toISOString(),
      by: metaCard?.pagadoPor || metaCard?.autorizadoPor || 'Compras',
      modulo: 'Por Pagar',
      tipo: 'req_creado',
      titulo: `⚡ Compra de contado / urgente registrada (${c.code || 'CD'})`,
      detalle: detPartes.join(' · '),
    });

    // 2. Eventos explícitos en direct_purchases.note
    for (const ev of extraerEventosHistorial(c.note)) {
      const k = `${ev.tipo}|${ev.at.slice(0, 16)}|${ev.titulo}`;
      map.set(k, ev);
    }

    // 3. Eventos del expediente de la cuenta espejo + abonos + auditLogs
    if (ctaProp) {
      const deCuenta = construirTimelineExpediente({
        cuenta: ctaProp,
        abonos: abonosCuenta,
        companies,
        suppliers,
        machinery,
        vehicles,
        auditLogs: auditLogsExtra,
      });
      for (const ev of deCuenta) {
        const k = `${ev.tipo}|${ev.at.slice(0, 16)}|${ev.titulo}`;
        if (!map.has(k)) map.set(k, ev);
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    );
  }, [c, ctaProp, abonosCuenta, auditLogsExtra, companies, suppliers, machinery, vehicles, supplierName, totalUsd, totalBsEfectivo, metaCard, equipoDestinoLbl]);

  // ── Garantizar cuenta espejo en `public.cuentas` para compras antiguas sin espejo ──
  const asegurarCuentaEspejo = async (estadoDefecto: 'pagada' | 'pendiente' = 'pagada'): Promise<Cuenta | null> => {
    if (ctaProp) return ctaProp;
    if (!c.supplier_id) {
      toast.error('Esta compra no tiene proveedor asignado. Edítala primero y asígnale proveedor.');
      return null;
    }
    const ahora = new Date().toISOString();
    const compSel = companies.find((co) => co.id === c.company_id);
    const lineaTasa = tasaCompra > 0 ? `(Bs ${tasaCompra.toFixed(2)} por $)` : '';
    let notaCta = [limpiarNotaFotoProducto(c.note), lineaTasa, `[COMPRA_DIRECTA_ID:${c.id}]`]
      .filter(Boolean)
      .join('\n');
    notaCta = inyectarEmpresaEnNota(notaCta, c.company_id || null, compSel?.name || null) || notaCta;
    if (metaCard) notaCta = inyectarContadoMetaEnNota(notaCta, metaCard) || notaCta;
    const condPrev = extraerCondicionesPago(c.note) || 'CONTADO';
    notaCta = inyectarCondicionesPagoEnNota(notaCta, condPrev) || notaCta;
    if (c.factura_url) {
      notaCta =
        inyectarFacturaEnCuentaNota(notaCta, {
          numero: c.code || 'CONTADO',
          empresa: supplierName,
          fecha: (c.created_at || ahora).slice(0, 10),
          url: c.factura_url,
          tipo: c.factura_type === 'pdf' ? 'pdf' : 'image',
          nombre: c.factura_name || 'Factura compra de contado',
          subidaPor: autorActual,
          subidaAt: ahora,
        }) || notaCta;
    }
    if (recInfo) {
      notaCta = inyectarReciboPagoEnNota(notaCta, recInfo) || notaCta;
    }
    const yaApr = Boolean(puedeAprobarPagos);
    notaCta =
      inyectarRevisionContadoCxpEnNota(notaCta, {
        estado: yaApr ? 'revisado' : 'pendiente',
        revisadoPor: yaApr ? autorActual : null,
        revisadoPorId: yaApr ? uid : null,
        fecha: ahora,
        observacion: `Compra de contado ${c.code || ''}`.trim(),
      }) || notaCta;
    notaCta =
      inyectarAprobacionCxpEnNota(notaCta, {
        estado: yaApr ? 'aprobado' : 'pendiente',
        aprobadoPor: yaApr ? autorActual : null,
        aprobadoPorId: yaApr ? uid : null,
        fecha: ahora,
      }) || notaCta;

    const itemsDesc = (c.items || [])
      .map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim())
      .join(', ');
    const destinoConcepto = [equipoDestinoLbl, metaCard?.frente ? `Frente ${metaCard.frente}` : '']
      .filter(Boolean)
      .join(' · ');
    const concepto = `Compra de contado ${c.code ? `(${c.code}) ` : ''}· ${itemsDesc}${destinoConcepto ? ` para ${destinoConcepto}` : ''}`.slice(0, 480);

    const filaInsert: Record<string, unknown> = {
      tipo: 'por_pagar',
      supplier_id: c.supplier_id,
      concepto,
      documento: c.code || 'CONTADO',
      factura_url: c.factura_url ?? null,
      alicuota_iva: alicuotaNum,
      monto: Math.max(0.01, Number(c.total) || 0.01),
      fecha_emision: (c.created_at || ahora).slice(0, 10),
      fecha_vencimiento: (c.created_at || ahora).slice(0, 10),
      nota: notaCta,
      machinery_id: c.machinery_id ?? null,
      vehicle_id: c.vehicle_id ?? null,
      estado: estadoDefecto,
      settled_by: estadoDefecto === 'pagada' ? uid : null,
      settled_at: estadoDefecto === 'pagada' ? ahora : null,
      created_by: uid,
      ...(PLAN_PAGO_ACTIVO && planActual ? { plan_pago: planActual } : {}),
    };

    const { data, error } = await supabase.from('cuentas').insert(filaInsert).select('*');
    if (error) {
      toast.error(`No se pudo vincular con Por Pagar: ${error.message}`);
      return null;
    }
    if (!data || data.length === 0) {
      toast.error('Tu usuario no tiene permiso de escritura en Cuentas por Pagar.');
      return null;
    }
    invalidateTableCache('cuentas');
    return data[0] as Cuenta;
  };

  const refrescar = () => {
    invalidateTableCache('direct_purchases');
    invalidateTableCache('cuentas');
    invalidateTableCache('cuenta_abonos');
    invalidateTableCache('suppliers');
    onRefrescarProveedores?.();
    onRefrescarTodo();
  };

  // ── 1. Modal: Plan de Pago ───────────────────────────────────────────────────
  const [planOpen, setPlanOpen] = useState(false);

  const guardarPlan = async (nuevoPlan: PlanPago | null): Promise<boolean> => {
    const ahora = new Date().toISOString();
    const valor = nuevoPlan
      ? { ...nuevoPlan, actualizado_por: autorActual, actualizado_at: ahora }
      : null;
    const detallePlan = nuevoPlan
      ? nuevoPlan.partes.map((p, i) => `${i + 1}) ${tituloParte(p)}: ${usd(p.monto_usd)}`).join(' · ')
      : 'Plan de pago quitado (pago único)';
    const ev = {
      tipo: 'condicion_actualizada' as const,
      fecha: ahora,
      usuarioNombre: autorActual,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: nuevoPlan ? '📋 Plan de pago actualizado' : 'Plan de pago eliminado',
      detalle: detallePlan,
    };
    const explicitoOff = !valor && Boolean(normalizarPlan((reqOrigen as any)?.plan_pago));
    const notaCd = inyectarPlanPagoContadoEnNota(anexarEventoHistorial(c.note, ev), valor, { explicitoOff });

    const { data: dataCd, error: errorCd } = await supabase
      .from('direct_purchases')
      .update({ note: notaCd })
      .eq('id', c.id)
      .select('id');
    if (errorCd) {
      toast.error(errorCd.message);
      return false;
    }
    if (!dataCd || dataCd.length === 0) {
      toast.error('No tienes permiso para guardar el plan de pago en Compras de Contado.');
      return false;
    }

    if (ctaProp) {
      const notaCta = anexarEventoHistorial(ctaProp.nota, ev);
      const { data, error } = await supabase
        .from('cuentas')
        .update({ plan_pago: valor, nota: notaCta, updated_at: ahora })
        .eq('id', ctaProp.id)
        .select('id');
      if (error) {
        toast.error('Se guardó en la compra, pero falló la sincronización con Por Pagar: ' + error.message);
        return false;
      }
      if (!data || data.length === 0) {
        toast.error('Se guardó en la compra, pero no tienes permiso para actualizar Por Pagar.');
        return false;
      }
    }
    toast.success(nuevoPlan ? '📋 Plan de pago guardado.' : 'Plan de pago quitado.');
    refrescar();
    return true;
  };

  // ── 2A. Modal: Subir Factura(s) ──────────────────────────────────────────────
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [facArchivos, setFacArchivos] = useState<ArchivoSoporte[]>([]);
  const [facNumero, setFacNumero] = useState('');
  const [facFecha, setFacFecha] = useState(hoy);
  const [facNota, setFacNota] = useState('');
  const [subiendoFac, setSubiendoFac] = useState(false);
  const [guardandoFac, setGuardandoFac] = useState(false);

  const abrirModalFactura = () => {
    setFacArchivos(listaFacturas);
    setFacNumero(facInfo?.numero || c.code || '');
    setFacFecha(facInfo?.fecha || (c.created_at || hoy).slice(0, 10));
    setFacNota(facInfo?.nota || '');
    setFacModalOpen(true);
  };

  const subirArchivoFac = async (origen: 'camara' | 'archivo') => {
    setSubiendoFac(true);
    try {
      if (origen === 'camara') {
        const r = await takePhotoAndUpload(c.id, 'compras-directas');
        if (r.ok && r.url) {
          setFacArchivos((prev) => [
            ...prev,
            { url: r.url!, tipo: 'image', nombre: `Foto Factura #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto de factura cargada.');
        } else if (r.error) toast.error(r.error);
      } else {
        const r = await pickAndUploadDocFiles('compras-directas', c.id);
        if (r.ok && r.files && r.files.length > 0) {
          const nuevos: ArchivoSoporte[] = r.files.map((f, i) => ({
            url: f.url,
            tipo: f.kind === 'pdf' ? 'pdf' : 'image',
            nombre: f.name || `Factura #${i + 1}`,
          }));
          setFacArchivos((prev) => [...prev, ...nuevos]);
          toast.success(`${nuevos.length} archivo(s) de factura adjuntado(s).`);
        } else if (r.error) toast.error(r.error);
      }
    } finally {
      setSubiendoFac(false);
    }
  };

  const guardarFacturas = async () => {
    if (facArchivos.length === 0) {
      return toast.error('Adjunta al menos una foto o PDF de la factura.');
    }
    setGuardandoFac(true);
    try {
      const ahora = new Date().toISOString();
      const primero = facArchivos[0];
      const notaFacLimpia = facNota.trim();
      const payloadFac = {
        numero: facNumero.trim().toUpperCase() || c.code || 'CONTADO',
        empresa: supplierName,
        fecha: facFecha || hoy,
        url: primero.url,
        tipo: primero.tipo,
        nombre: primero.nombre || 'Factura',
        archivos: facArchivos,
        subidaPor: autorActual,
        subidaAt: ahora,
        nota: notaFacLimpia || null,
      };
      const evFac = {
        tipo: 'factura_adjuntada' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `🧾 Factura adjuntada (${facArchivos.length} archivo${facArchivos.length > 1 ? 's' : ''})`,
        detalle: `Nº: ${payloadFac.numero} · Proveedor: ${supplierName}${notaFacLimpia ? ` · Nota: ${notaFacLimpia}` : ''}`,
      };

      let notaCd = quitarSinFacturaJustificadaEnNota(c.note);
      notaCd = inyectarFacturaEnCuentaNota(notaCd, payloadFac) || notaCd;
      notaCd = anexarEventoHistorial(notaCd, evFac);

      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update({
          factura_url: primero.url,
          factura_type: primero.tipo === 'pdf' ? 'pdf' : 'image',
          factura_name: primero.nombre || 'Factura',
          note: notaCd,
        })
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('No tienes permiso de escritura en Compras para guardar la factura.');
        return;
      }

      const cta = ctaProp || (await asegurarCuentaEspejo('pagada'));
      if (cta) {
        let notaCta = quitarSinFacturaJustificadaEnNota(cta.nota);
        notaCta = inyectarFacturaEnCuentaNota(notaCta, payloadFac) || notaCta;
        notaCta = anexarEventoHistorial(notaCta, evFac);
        await supabase
          .from('cuentas')
          .update({
            factura_url: primero.url,
            documento: facNumero.trim().toUpperCase() || cta.documento || c.code,
            nota: notaCta,
            updated_at: ahora,
          })
          .eq('id', cta.id);
      }

      setFacModalOpen(false);
      toast.success(`🧾 ${facArchivos.length} factura(s) guardada(s) y sincronizada(s) con Por Pagar.`);
      refrescar();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`No se pudo guardar la factura: ${msg}`);
    } finally {
      setGuardandoFac(false);
    }
  };

  // ── 2B. Modal: Sin Factura (Justificado) ─────────────────────────────────────
  const [sinFacOpen, setSinFacOpen] = useState(false);
  const [sinFacMotivo, setSinFacMotivo] = useState('');
  const [guardandoSinFac, setGuardandoSinFac] = useState(false);

  const guardarSinFactura = async () => {
    const errVal = validarMotivoSinFactura(sinFacMotivo);
    if (errVal) return toast.error(errVal);
    setGuardandoSinFac(true);
    try {
      const ahora = new Date().toISOString();
      const motivoLimpio = sinFacMotivo.trim();
      const info = { motivo: motivoLimpio, autor: autorActual, fecha: hoy };
      const ev = {
        tipo: 'condicion_actualizada' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: '🚫 Marcada sin factura (justificada)',
        detalle: `Motivo: ${motivoLimpio}`,
        motivo: motivoLimpio,
      };
      const notaCd = anexarEventoHistorial(aplicarSinFacturaJustificadaEnNota(c.note, info), ev);
      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update({ note: notaCd })
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('No tienes permiso para actualizar esta compra.');
        return;
      }

      const cta = ctaProp || (await asegurarCuentaEspejo('pagada'));
      if (cta) {
        const notaCta = anexarEventoHistorial(aplicarSinFacturaJustificadaEnNota(cta.nota, info), ev);
        await supabase.from('cuentas').update({ nota: notaCta, updated_at: ahora }).eq('id', cta.id);
      }
      setSinFacOpen(false);
      setSinFacMotivo('');
      toast.success('🚫 Compra marcada como «Sin factura (justificada)».');
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardandoSinFac(false);
    }
  };

  const quitarSinFactura = async () => {
    const ok = await confirm({
      title: 'Quitar marca de sin factura',
      message: `¿Quitar la justificación de «Sin factura» en ${c.code}? Volverá a aparecer como pendiente de subir factura.`,
      confirmText: 'Quitar marca',
    });
    if (!ok) return;
    const ahora = new Date().toISOString();
    const ev = {
      tipo: 'condicion_actualizada' as const,
      fecha: ahora,
      usuarioNombre: autorActual,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: '↩️ Quitada marca de sin factura',
      detalle: `Quitada por ${autorActual}`,
    };
    const notaCd = anexarEventoHistorial(quitarSinFacturaJustificadaEnNota(c.note), ev);
    const { error } = await supabase.from('direct_purchases').update({ note: notaCd }).eq('id', c.id);
    if (error) return toast.error(error.message);
    if (ctaProp) {
      const notaCta = anexarEventoHistorial(quitarSinFacturaJustificadaEnNota(ctaProp.nota), ev);
      await supabase.from('cuentas').update({ nota: notaCta, updated_at: ahora }).eq('id', ctaProp.id);
    }
    toast.success('Marca de sin factura quitada.');
    refrescar();
  };

  // ── 2C. Modal: Subir Comprobante(s) de Pago ──────────────────────────────────
  const [compOpen, setCompOpen] = useState(false);
  const [compArchivos, setCompArchivos] = useState<ArchivoSoporte[]>([]);
  const [compRef, setCompRef] = useState('');
  const [compMetodo, setCompMetodo] = useState('');
  const [compFecha, setCompFecha] = useState(hoy);
  const [compNota, setCompNota] = useState('');
  const [compMarcarPagada, setCompMarcarPagada] = useState(true);
  const [subiendoComp, setSubiendoComp] = useState(false);
  const [guardandoComp, setGuardandoComp] = useState(false);

  const abrirModalComprobante = () => {
    setCompArchivos(listaComprobantes);
    setCompRef(recInfo?.referencia || '');
    setCompMetodo(recInfo?.metodo || '');
    setCompFecha(recInfo?.fecha || hoy);
    setCompNota(recInfo?.nota || '');
    setCompMarcarPagada(true);
    setCompOpen(true);
  };

  const subirArchivoComp = async (origen: 'camara' | 'archivo') => {
    setSubiendoComp(true);
    try {
      if (origen === 'camara') {
        const r = await takePhotoAndUpload(c.id, 'compras-directas-recibos');
        if (r.ok && r.url) {
          setCompArchivos((prev) => [
            ...prev,
            { url: r.url!, tipo: 'image', nombre: `Foto Comprobante #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto del comprobante cargada.');
        } else if (r.error) toast.error(r.error);
      } else {
        const r = await pickAndUploadDocFiles('compras-directas-recibos', c.id);
        if (r.ok && r.files && r.files.length > 0) {
          const nuevos: ArchivoSoporte[] = r.files.map((f, i) => ({
            url: f.url,
            tipo: f.kind === 'pdf' ? 'pdf' : 'image',
            nombre: f.name || `Comprobante #${i + 1}`,
          }));
          setCompArchivos((prev) => [...prev, ...nuevos]);
          toast.success(`${nuevos.length} comprobante(s) adjuntado(s).`);
        } else if (r.error) toast.error(r.error);
      }
    } finally {
      setSubiendoComp(false);
    }
  };

  const guardarComprobantes = async () => {
    if (compArchivos.length === 0 && !compRef.trim() && !compNota.trim()) {
      return toast.error('Adjunta al menos una foto/PDF del comprobante o escribe el número de referencia.');
    }
    setGuardandoComp(true);
    try {
      const ahora = new Date().toISOString();
      const primero = compArchivos[0] || null;
      const objRecibo = {
        url: primero?.url || null,
        tipo: primero?.tipo || ('image' as const),
        nombre: primero?.nombre || 'Comprobante de pago',
        archivos: compArchivos,
        referencia: compRef.trim().toUpperCase() || null,
        metodo: compMetodo.trim().toUpperCase() || null,
        nota: compNota.trim() || null,
        fecha: compFecha || hoy,
        subidoPor: autorActual,
        subidoAt: ahora,
      };
      const evComp = {
        tipo: compMarcarPagada ? ('pagado_completo' as const) : ('pago_registrado' as const),
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `💳 Comprobante de pago registrado (${compArchivos.length || 1})`,
        detalle: [
          compMetodo.trim() ? `Método: ${compMetodo.trim().toUpperCase()}` : '',
          compRef.trim() ? `Ref: ${compRef.trim().toUpperCase()}` : '',
          compNota.trim() || '',
        ]
          .filter(Boolean)
          .join(' · ') || `Registrado por ${autorActual}`,
      };

      const notaCd = anexarEventoHistorial(inyectarReciboPagoEnNota(c.note, objRecibo), evComp);
      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update({ note: notaCd })
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('No tienes permiso de escritura en Compras.');
        return;
      }

      const cta = ctaProp || (await asegurarCuentaEspejo(compMarcarPagada ? 'pagada' : 'pendiente'));
      if (cta) {
        const notaCta = anexarEventoHistorial(inyectarReciboPagoEnNota(cta.nota, objRecibo), evComp);
        const patchCta: Record<string, unknown> = { nota: notaCta, updated_at: ahora };
        if (compMarcarPagada && cta.estado !== 'pagada') {
          patchCta.estado = 'pagada';
          patchCta.settled_by = uid;
          patchCta.settled_at = ahora;
        }
        await supabase.from('cuentas').update(patchCta).eq('id', cta.id);
      }

      setCompOpen(false);
      toast.success('💳 Comprobante(s) de pago guardado(s) y sincronizado(s) con Por Pagar.');
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardandoComp(false);
    }
  };

  // ── 3A. Modal: Modificar Ítems (Quitar / Agregar) ────────────────────────────
  type DraftItemContado = {
    description: string;
    qtyTxt: string;
    unit: string;
    priceTxt: string;
    exento: boolean;
    item_id: string | null;
    image_url: string | null;
    supplier_id: string | null;
    supplier_name: string | null;
    metodo_pago: string | null;
  };
  const [itemsOpen, setItemsOpen] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftItemContado[]>([]);
  const [motivoItems, setMotivoItems] = useState('');
  const [busqCatIdx, setBusqCatIdx] = useState<number | null>(null);
  const [provItemOpenIdx, setProvItemOpenIdx] = useState<number | null>(null);
  const [provItemQ, setProvItemQ] = useState('');
  const [guardandoItems, setGuardandoItems] = useState(false);

  // ── 💳 Desglose por proveedor («cuánto pagarle a cada uno») + Tasa activa ──
  // Compras abiertas (pendiente/abonada): arrancan actualizadas a la tasa BCV de hoy.
  // Compras cerradas/pagadas: conservan intacta su tasa histórica original.
  const [usarTasaDiaCompraMsg, setUsarTasaDiaCompraMsg] = useState(esHistoricaCerrada);
  React.useEffect(() => {
    setUsarTasaDiaCompraMsg(esHistoricaCerrada);
  }, [esHistoricaCerrada, c.id]);
  const desgloseContado = useMemo(
    () =>
      desgloseProveedoresDeCompraContado({
        compra: c,
        reqOrigen,
        cuentaEspejo: ctaProp,
        suppliers,
        tasaBcvHoy: tasaBcv,
        usarTasaDiaCompra: usarTasaDiaCompraMsg,
        esHistorica: esHistoricaCerrada,
      }),
    [c, reqOrigen, ctaProp, suppliers, tasaBcv, usarTasaDiaCompraMsg, esHistoricaCerrada],
  );
  const variosProveedores = desgloseContado.grupos.length > 1;
  const etiquetaProveedoresCompra = useMemo(() => {
    if (desgloseContado.grupos.length > 1) {
      return `${desgloseContado.grupos.length} PROVEEDORES (${desgloseContado.grupos.map((g) => g.proveedor).join(' / ')})`;
    }
    return desgloseContado.grupos[0]?.proveedor || supplierName;
  }, [desgloseContado.grupos, supplierName]);

  const abrirModificarItems = () => {
    const baseLines =
      desgloseContado.itemsEnriquecidos.length > 0
        ? desgloseContado.itemsEnriquecidos
        : (c.items || []);
    const iniciales: DraftItemContado[] = baseLines.map((l) => {
      const pMostrar =
        esMonedaVes && (Number(l.price_bs) || 0) > 0
          ? Number(l.price_bs)
          : Number(l.price) || 0;
      return {
        description: String(l.description || ''),
        qtyTxt: String(Number(l.qty) || 1),
        unit: String(l.unit || 'UND'),
        priceTxt: pMostrar > 0 ? String(pMostrar) : '',
        exento: Boolean(l.exento),
        item_id: l.item_id ?? null,
        image_url: l.image_url ?? null,
        supplier_id: l.supplier_id ?? c.supplier_id ?? null,
        supplier_name: l.supplier_name ?? null,
        metodo_pago: l.metodo_pago ?? null,
      };
    });
    setDraftItems(
      iniciales.length > 0
        ? iniciales
        : [
            {
              description: '',
              qtyTxt: '1',
              unit: 'UND',
              priceTxt: '',
              exento: false,
              item_id: null,
              image_url: null,
              supplier_id: c.supplier_id ?? null,
              supplier_name: supplierObj?.name ?? null,
              metodo_pago: null,
            },
          ],
    );
    setMotivoItems('');
    setBusqCatIdx(null);
    setProvItemOpenIdx(null);
    setProvItemQ('');
    setItemsOpen(true);
  };

  const guardarModificarItems = async () => {
    if (esMonedaVes && !(tasaCompra > 0)) {
      return toast.error('No hay tasa BCV válida para recalcular los precios en Bolívares.');
    }
    const limpios: PurchaseLine[] = draftItems
      .map((d) => {
        const qty = leerNumero(d.qtyTxt);
        const pr = leerNumero(d.priceTxt);
        const supSel = d.supplier_id ? suppliers.find((s) => s.id === d.supplier_id) : null;
        const baseLine: PurchaseLine = {
          description: d.description.trim().toUpperCase(),
          qty,
          unit: d.unit.trim().toUpperCase() || 'UND',
          price: esMonedaVes ? 0 : pr,
          price_bs: esMonedaVes ? pr : null,
          total_bs: esMonedaVes ? Math.round(qty * pr * 100) / 100 : null,
          modo_precio: 'unidad',
          exento: d.exento,
          item_id: d.item_id,
          image_url: d.image_url,
          machinery_id: c.machinery_id ?? null,
          vehicle_id: c.vehicle_id ?? null,
          supplier_id: d.supplier_id ?? c.supplier_id ?? null,
          supplier_name: supSel?.name ?? d.supplier_name ?? null,
          metodo_pago: d.metodo_pago ?? null,
        };
        return normalizarRenglonCompraContado(baseLine, esMonedaVes ? 'VES' : 'USD', tasaCompra);
      })
      .filter((l) => l.description.length > 0 && Number(l.qty) > 0);

    if (limpios.length === 0) {
      return toast.error(
        'La compra debe conservar al menos 1 ítem válido con cantidad mayor a 0. Si deseas anular toda la compra, usa el botón «⛔ Anular».',
      );
    }

    setGuardandoItems(true);
    try {
      const ahora = new Date().toISOString();
      const resMontos = calcularResumenCompraContado(
        limpios,
        esMonedaVes ? 'VES' : 'USD',
        tasaCompra,
        alicuotaNum,
      );
      const diff = calcularDiffItemsCompra(
        purchaseLinesARequirementLines(c.items),
        purchaseLinesARequirementLines(limpios),
      );

      const metaNueva = metaCard
        ? {
            ...metaCard,
            tasaBcv: !esHistoricaCerrada && tasaCompra > 0 ? tasaCompra : metaCard.tasaBcv,
            totalBs: resMontos.totalBs > 0 ? resMontos.totalBs : metaCard.totalBs,
          }
        : null;

      const evItems = {
        tipo: 'items_modificados' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `✏️ Ítems modificados en Compra de Contado (${c.code || 'CD'})`,
        detalle:
          diff.resumenTexto ||
          `Total actualizado de ${usd(Number(c.total) || 0)} a ${usd(resMontos.totalUsd)}`,
        motivo: motivoItems.trim() || null,
        montoAntesUsd: Number(c.total) || 0,
        montoDespuesUsd: resMontos.totalUsd,
        cambiosItems: diff.cambios,
      };

      let notaCd = metaNueva ? inyectarContadoMetaEnNota(c.note, metaNueva) : c.note;
      notaCd = actualizarMontosIslrEnNota(notaCd, resMontos.subtotalUsd, resMontos.totalUsd);
      notaCd = anexarEventoHistorial(notaCd, evItems);

      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update({
          items: limpios,
          total: resMontos.totalUsd,
          note: notaCd,
        })
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('No tienes permiso para modificar los ítems de esta compra.');
        return;
      }

      // Reconciliar inventario (100% aditivo sin DELETE)
      {
        const [{ data: invItems }, { data: prevMovs }] = await Promise.all([
          supabase.from('inventory_items').select('id, name'),
          supabase
            .from('inventory_movements')
            .select('id, item_id, kind, qty')
            .or(`direct_purchase_id.eq.${c.id},reason.ilike.%[SALIDA_CONTADO_ID:${c.id}]%`),
        ]);
        const idPorNombre = new Map<string, string>();
        for (const row of (invItems || []) as { id: string; name: string }[]) {
          if (row?.id && row?.name) idPorNombre.set(norm(row.name), row.id);
        }
        const deseados = limpios
          .map((l) => ({
            item_id: l.item_id || idPorNombre.get(norm(l.description)) || '',
            qty: Number(l.qty) || 0,
            unit_cost: Number(l.price) || null,
          }))
          .filter((x) => Boolean(x.item_id) && x.qty > 0);
        const deltas = reconciliarMovimientosContado(
          deseados,
          metaCard?.salidaInmediata ? 'consumo_directo' : 'inventario',
          (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
        );
        if (deltas.length > 0) {
          let filasMov: Record<string, unknown>[] = deltas.map((d) => {
            const baseReason = construirMotivoSalidaContado({
              cdId: c.id,
              code: c.code,
              equipoLabel: equipoDestinoLbl,
              frente: metaCard?.frente,
              autorizadoPor: metaCard?.autorizadoPor,
              pagadoPor: metaCard?.pagadoPor,
              esReverso: d.esReverso,
            });
            const reason = d.etiqueta === 'entrada_compra'
              ? baseReason.replace('SALIDA INMEDIATA ·', 'ENTRADA COMPRA ·')
              : baseReason;
            return {
              item_id: d.item_id,
              kind: d.kind,
              qty: d.qty,
              unit_cost: d.unit_cost,
              direct_purchase_id: c.id,
              reason,
              company_id: c.company_id || null,
              machinery_id: d.esReverso || d.kind === 'entrada' ? null : (c.machinery_id ?? null),
              vehicle_id: d.esReverso || d.kind === 'entrada' ? null : (c.vehicle_id ?? null),
              created_by: uid,
            };
          });
          let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
          for (const paso of PASOS_MOV_SIN_MIGRACION) {
            if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
            filasMov = quitarCols(filasMov, paso.columnas);
            resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
          }
          if (resMov.error) {
            toast.error('Ítems actualizados, pero falló el movimiento en inventario: ' + resMov.error.message);
          } else if (!resMov.data || resMov.data.length === 0) {
            toast.error('Ítems actualizados, pero tu usuario no tiene permiso en Inventario para registrar el movimiento.');
          }
        }
      }
      invalidateTableCache('inventory_levels');
      invalidateTableCache('inventory_movements');

      // Sincronizar cuenta espejo en Por Pagar
      const cta = ctaProp || (await asegurarCuentaEspejo('pagada'));
      if (cta) {
        const destinoConcepto = [equipoDestinoLbl, metaCard?.frente ? `Frente ${metaCard.frente}` : '']
          .filter(Boolean)
          .join(' · ');
        const nuevoConcepto = `Compra de contado ${c.code ? `(${c.code}) ` : ''}· ${limpios.map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim()).join(', ')}${destinoConcepto ? ` para ${destinoConcepto}` : ''}`.slice(0, 480);
        let notaCta = metaNueva ? (inyectarContadoMetaEnNota(cta.nota, metaNueva) || cta.nota) : cta.nota;
        notaCta = inyectarIvaEnCuentaNota(notaCta, alicuotaNum) ?? '';
        const islrCdAct = leerIslrDeNota(notaCd);
        if (estaIslrDesactivadoEnNota(notaCd)) {
          notaCta = aplicarIslrEnNota(notaCta, { activo: false, explicito: true });
        } else if (islrCdAct?.activo) {
          notaCta = aplicarIslrEnNota(notaCta, {
            activo: true,
            pct: islrCdAct.pct,
            codigo: islrCdAct.codigo,
            baseImponibleUsd: resMontos.subtotalUsd,
            totalFacturaUsd: resMontos.totalUsd,
          });
        } else {
          notaCta = actualizarMontosIslrEnNota(notaCta, resMontos.subtotalUsd, resMontos.totalUsd);
        }
        notaCta = anexarEventoHistorial(notaCta, evItems);
        await supabase
          .from('cuentas')
          .update({
            monto: resMontos.totalUsd,
            alicuota_iva: alicuotaNum,
            concepto: nuevoConcepto,
            nota: notaCta,
            updated_at: ahora,
          })
          .eq('id', cta.id);
      }

      setItemsOpen(false);
      toast.success('✏️ Ítems actualizados: Inventario y Por Pagar quedaron sincronizados.');
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardandoItems(false);
    }
  };

  // ── 3B. Acción: Recibo de Pago PDF ───────────────────────────────────────────
  const generarReciboPago = async () => {
    try {
      const porNombre = String(autorAprobadoCxp(apEspejo) || autorRevisadoContadoCxp(revEspejo) || '').trim();
      const fechaAprobReal = fechaAprobadaCxp(apEspejo) || fechaRevisadaContadoCxp(revEspejo);
      const fRes = revisadaChely ? (resolverFirmanteCompra(porNombre) ?? FIRMA_CHELY_INFO) : null;
      const firmaAutorizacion = fRes
        ? {
            imgDataUri: fRes.img,
            cargoLabel: fRes.label,
            nombreFirmante: resolverFirmanteCompra(porNombre)
              ? porNombre
              : porNombre
                ? `${porNombre} · JESÚS LOZADA`
                : 'JESÚS LOZADA',
            fechaTexto: fmtFechaAprobacionLegible(fechaAprobReal),
            flip: fRes.flip,
          }
        : null;

      const abs = abonosCuenta.map((a) => ({
        fecha: fmtFecha(a.fecha),
        monto: Number(a.monto) || 0,
        metodo: a.metodo,
        referencia: a.referencia,
      }));
      const itemsDesc = (c.items || [])
        .map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim())
        .join(', ');
      const concepto =
        ctaProp?.concepto ||
        `Compra de contado ${c.code ? `(${c.code}) ` : ''}· ${itemsDesc}`.slice(0, 480);

      const sitLabel =
        estadoLiq.situacion === 'pagada'
          ? '✅ Pagada'
          : estadoLiq.situacion === 'abonada'
            ? '💵 Abonada'
            : estadoLiq.situacion === 'anulada'
              ? '⛔ Anulada'
              : '⏳ Pendiente por pagar';

      await exportPdf(
        reciboCuentaHtml({
          tipo: 'por_pagar',
          numero: facInfo?.numero || ctaProp?.documento || c.code || 'CONTADO',
          fecha: fmtFecha(hoy),
          contraparte: etiquetaProveedoresCompra,
          concepto,
          documento: facInfo?.numero || ctaProp?.documento || c.code || null,
          moneda: 'USD',
          monto: totalUsd,
          abonado: estadoLiq.abonadoUsd,
          saldo: estadoLiq.saldoUsd,
          situacionLabel: sitLabel,
          fechaEmision: fmtFecha((ctaProp?.fecha_emision || c.created_at || hoy).slice(0, 10)),
          fechaVencimiento: ctaProp?.fecha_vencimiento ? fmtFecha(ctaProp.fecha_vencimiento) : null,
          condicionesPago: extraerCondicionesPago(c.note) || 'CONTADO',
          nota: limpiarNotaFotoProducto(c.note) || null,
          abonos: abs,
          firmaAutorizacion,
        }),
        `Recibo de pago ${c.code || ''} ${etiquetaProveedoresCompra} ${fmtFecha(hoy)}`.trim(),
      );
    } catch (e: unknown) {
      toast.error('No se pudo generar el recibo: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  // ── 3B-bis. Desglose por Proveedor + Métodos, Condiciones y Datos Bancarios ──
  const [itemsProvAbiertos, setItemsProvAbiertos] = useState<Record<string, boolean>>({});
  const [pagosProvAbiertos, setPagosProvAbiertos] = useState<Record<string, boolean>>({});
  const [metodoPagoBloqueAbierto, setMetodoPagoBloqueAbierto] = useState(false);
  const [guardandoMetodoProv, setGuardandoMetodoProv] = useState<string | null>(null);

  const condicionesPagoActual = useMemo(
    () =>
      extraerCondicionesPago(c.note) ||
      (ctaProp ? extraerCondicionesPago(ctaProp.nota) : '') ||
      '',
    [c.note, ctaProp],
  );

  const metodosActivosCompra = useMemo(() => {
    const set = new Set<string>();
    for (const g of desgloseContado.grupos) {
      if (g.metodoPago) set.add(g.metodoPago);
      if (g.datosResumen.banco || g.datosResumen.numeroCuenta) set.add('🏦 Transferencia Bancaria');
      if (g.datosResumen.pagoMovilTelefono || g.datosResumen.pagoMovilBanco) set.add('📲 Pago Móvil');
      if (g.datosResumen.binanceId) set.add('🪙 Binance / USDT');
    }
    const txtComb = `${condicionesPagoActual} ${limpiarNotaFotoProducto(c.note)}`.toUpperCase();
    if (/PAGO\s*M[OÓ]VIL/.test(txtComb)) set.add('📲 Pago Móvil');
    if (/TRANSFERENCIA/.test(txtComb)) set.add('🏦 Transferencia Bancaria');
    if (/ZELLE|BOFA/.test(txtComb)) set.add('💸 Zelle');
    if (/BINANCE|USDT|TRX|TRON/.test(txtComb)) set.add('🪙 Binance / USDT');
    if (/EFECTIVO|DIVISA|CASH/.test(txtComb)) set.add('💵 Efectivo / Divisas $');
    if (/TASA\s*EURO|BCV\s*EURO|\bEURO(S)?\b|\bEUR\b/.test(txtComb)) set.add('💶 Tasa Euro');
    else if (/TASA\s*BCV|\bBCV\b/.test(txtComb)) set.add('🏛️ Tasa BCV');
    return Array.from(set);
  }, [desgloseContado.grupos, condicionesPagoActual, c.note]);

  const alertaTasaEspecialCd = useMemo(() => {
    const txtComb = `${condicionesPagoActual} ${limpiarNotaFotoProducto(c.note)}`.toUpperCase();
    return /TASA\s*EURO|BCV\s*EURO|\bEURO(S)?\b|\bEUR\b/.test(txtComb)
      ? '💶 PAGO A TASA EURO'
      : null;
  }, [condicionesPagoActual, c.note]);

  const tieneAlgunDatoBancarioCompra = useMemo(
    () => desgloseContado.grupos.some((g) => g.datosResumen.tieneCoordenadas),
    [desgloseContado.grupos],
  );

  const textoCopiablePago = useMemo(
    () =>
      construirTextoCopiablePagoContado({
        orden: c.code || 'CONTADO',
        empresaNombre: companyName(c.company_id),
        condicionesPago: condicionesPagoActual || 'CONTADO',
        notaLimpia: limpiarNotaFotoProducto(c.note) || null,
        desglose: desgloseContado,
        saldoPendienteUsd: estadoLiq.situacion === 'abonada' ? estadoLiq.saldoUsd : null,
        plan: planActual ? { partes: planActual.partes, alicuotaIva: alicuotaNum, estados: estadosPlan } : null,
      }),
    [c.code, c.company_id, c.note, condicionesPagoActual, desgloseContado, estadoLiq.situacion, estadoLiq.saldoUsd, companies, planActual, alicuotaNum, estadosPlan],
  );

  const copiarTextoConAviso = async (texto: string, aviso = '📋 Datos de pago copiados al portapapeles.') => {
    const ok = await copiarPortapapeles(texto);
    if (ok) toast.success(aviso);
    else toast.error('No se pudo copiar automáticamente.');
  };

  const guardarMetodoIndividualProveedor = async (g: GrupoDesgloseProveedorContado, metodoElegido: string) => {
    if (!canWrite || esAnulada) return;
    setGuardandoMetodoProv(g.clave);
    try {
      const ahora = new Date().toISOString();
      const prevMap = {
        ...(ctaProp?.nota ? extraerMetodosProveedorContado(ctaProp.nota) : {}),
        ...extraerMetodosProveedorContado(c.note),
      };
      if (prevMap[g.clave] === metodoElegido) {
        delete prevMap[g.clave];
      } else {
        prevMap[g.clave] = metodoElegido;
      }
      const ev = {
        tipo: 'condicion_actualizada' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `💳 Método de pago actualizado (${g.proveedor})`,
        detalle: prevMap[g.clave] ? `${g.proveedor}: ${prevMap[g.clave]}` : `${g.proveedor}: método automático según ficha`,
      };
      const notaCd = anexarEventoHistorial(inyectarMetodosProveedorContadoEnNota(c.note, prevMap), ev);
      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update({ note: notaCd })
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('No tienes permiso de escritura en Compras.');
        return;
      }
      if (ctaProp) {
        const notaCta = anexarEventoHistorial(inyectarMetodosProveedorContadoEnNota(ctaProp.nota, prevMap), ev);
        await supabase.from('cuentas').update({ nota: notaCta, updated_at: ahora }).eq('id', ctaProp.id);
      }
      toast.success(`💳 Método de pago de ${g.proveedor} actualizado.`);
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardandoMetodoProv(null);
    }
  };

  // Modal: Editar métodos, condiciones y datos bancarios de los proveedores de esta compra
  const [pagoModalOpen, setPagoModalOpen] = useState(false);
  const [pmCondiciones, setPmCondiciones] = useState('');
  const [pmNotaCompra, setPmNotaCompra] = useState('');
  const [pmSupId, setPmSupId] = useState<string | null>(null);
  const [pmSupClave, setPmSupClave] = useState<string>('');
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

  const cargarCamposProveedorEnModal = (g: GrupoDesgloseProveedorContado) => {
    const sup = g.proveedorId ? suppliers.find((s) => s.id === g.proveedorId) : null;
    const cap = extraerCapturaPago(sup);
    const db = g.datosResumen;
    setPmSupId(g.proveedorId || null);
    setPmSupClave(g.clave);
    setPmSupNombre(sup?.name || g.proveedor || '');
    setPmSupRif(sup?.rif || db.proveedorRif || '');
    setPmSupPhone(sup?.phone || db.proveedorTelefono || '');
    setPmBankName(sup?.bank_name || db.banco || '');
    setPmAccountNumber(sup?.account_number || db.numeroCuenta || '');
    setPmAccountType(sup?.account_type || db.tipoCuenta || 'Corriente');
    setPmAccountHolder(sup?.account_holder || db.titular || '');
    setPmAccountIdDoc(sup?.account_id_doc || db.rifTitular || '');
    setPmPagoMovilBank(sup?.pago_movil_bank || db.pagoMovilBanco || '');
    setPmPagoMovilPhone(sup?.pago_movil_phone || db.pagoMovilTelefono || '');
    setPmPagoMovilId(sup?.pago_movil_id || db.pagoMovilCedulaRif || '');
    setPmBinanceId(sup?.binance_id || db.binanceId || '');
    setPmPaymentNotes(limpiarNotasUsuario(sup?.payment_notes) || db.instruccionesPago || '');
    setPmCapturaUrl(cap?.url || db.capturaPago?.url || null);
    setPmCapturaName(cap?.name || db.capturaPago?.name || null);
  };

  const abrirEditorDatosPagoContado = (grupoInicial?: GrupoDesgloseProveedorContado | null) => {
    const gTarget = grupoInicial || desgloseContado.grupos[0];
    setPmCondiciones(condicionesPagoActual || 'CONTADO');
    setPmNotaCompra(limpiarNotaFotoProducto(c.note) || '');
    if (gTarget) {
      cargarCamposProveedorEnModal(gTarget);
    }
    setPagoModalOpen(true);
  };

  const subirCapturaPagoProvContado = async (modo: 'camara' | 'archivo') => {
    setPmSubiendoCaptura(true);
    try {
      if (modo === 'camara') {
        const res = await takePhotoAndUpload(`prov-${Date.now()}`, 'proveedores-pago');
        if (res.ok && res.url) {
          setPmCapturaUrl(res.url);
          setPmCapturaName('Foto de datos de pago');
          toast.success('Foto de datos de pago adjuntada.');
        } else if (res.error) toast.error(res.error);
      } else {
        const res = await pickAndUploadDocFile('proveedores-pago', `prov-${Date.now()}`);
        if (res?.url) {
          setPmCapturaUrl(res.url);
          setPmCapturaName(res.name || 'Captura de pago');
          toast.success('Captura de pago adjuntada.');
        } else if (res?.error) toast.error(res.error);
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'No se pudo subir la captura.');
    } finally {
      setPmSubiendoCaptura(false);
    }
  };

  const guardarEditorDatosPagoContado = async () => {
    setPmGuardando(true);
    try {
      const ahora = new Date().toISOString();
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
        const { data: updSup, error: errSup } = await supabase
          .from('suppliers')
          .update(payloadSupplier)
          .eq('id', supplierIdFinal)
          .select('id');
        if (errSup) {
          toast.error('Error al actualizar ficha del proveedor: ' + errSup.message);
          return;
        }
        if (!updSup || updSup.length === 0) {
          toast.error('No tienes permiso para actualizar la ficha de este proveedor.');
          return;
        }
      } else if (
        tieneAlgunDatoSup &&
        pmSupNombre.trim() &&
        pmSupNombre.trim().toUpperCase() !== 'PROVEEDOR'
      ) {
        const { data: nuevoSup, error: errInsSup } = await supabase
          .from('suppliers')
          .insert({ name: pmSupNombre.trim().toUpperCase(), ...payloadSupplier })
          .select('id')
          .single();
        if (errInsSup) {
          toast.error('Error al crear ficha del proveedor: ' + errInsSup.message);
          return;
        }
        if (nuevoSup?.id) supplierIdFinal = nuevoSup.id;
      }

      // Conservar todas las etiquetas técnicas de `c.note` reemplazando solo el texto libre y `[CONDICIONES_PAGO]`
      const textoPrevioLimpio = limpiarNotaFotoProducto(c.note);
      const notaBaseConTags = (() => {
        const raw = String(c.note ?? '');
        if (textoPrevioLimpio && raw.includes(textoPrevioLimpio)) {
          return raw.replace(textoPrevioLimpio, pmNotaCompra.trim().toUpperCase()).trim();
        }
        return [pmNotaCompra.trim().toUpperCase(), raw].filter(Boolean).join('\n');
      })();

      const evPago = {
        tipo: 'condicion_actualizada' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `💳 Métodos y datos de pago actualizados (${pmSupNombre.trim() || etiquetaProveedoresCompra})`,
        detalle:
          [
            pmCondiciones.trim() ? `Condiciones: ${pmCondiciones.trim().toUpperCase()}` : '',
            pmBankName.trim() || pmAccountNumber.trim()
              ? `Banco: ${pmBankName.trim()} ${pmAccountNumber.trim()}`
              : '',
            pmPagoMovilPhone.trim()
              ? `Pago Móvil: ${pmPagoMovilBank.trim()} ${pmPagoMovilPhone.trim()}`
              : '',
            pmBinanceId.trim() ? `Binance/USDT: ${pmBinanceId.trim()}` : '',
          ]
            .filter(Boolean)
            .join(' · ') || 'Actualización de coordenadas de pago',
      };

      let notaCdNueva = inyectarCondicionesPagoEnNota(
        notaBaseConTags,
        pmCondiciones.trim().toUpperCase() || null,
      );
      notaCdNueva = anexarEventoHistorial(notaCdNueva, evPago);

      const patchCd: Record<string, unknown> = { note: notaCdNueva };
      if (!c.supplier_id && supplierIdFinal && desgloseContado.grupos.length <= 1) {
        patchCd.supplier_id = supplierIdFinal;
      }

      const { data: updCd, error: errCd } = await supabase
        .from('direct_purchases')
        .update(patchCd)
        .eq('id', c.id)
        .select('id');
      if (errCd) throw errCd;
      if (!updCd || updCd.length === 0) {
        toast.error('Los datos del proveedor se guardaron, pero no tienes permiso para editar la compra.');
        return;
      }

      if (ctaProp) {
        let notaCtaNueva = inyectarCondicionesPagoEnNota(
          ctaProp.nota,
          pmCondiciones.trim().toUpperCase() || null,
        );
        notaCtaNueva = anexarEventoHistorial(notaCtaNueva, evPago);
        await supabase
          .from('cuentas')
          .update({ nota: notaCtaNueva, updated_at: ahora })
          .eq('id', ctaProp.id);
      }

      setPagoModalOpen(false);
      toast.success('💳 Métodos, condiciones y datos bancarios guardados.');
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setPmGuardando(false);
    }
  };

  // ── 3C. Modal: Mensaje / PDF de Pago ─────────────────────────────────────────
  const [mensajeOpen, setMensajeOpen] = useState(false);

  const datosMensaje = useMemo<DatosMensajeCuenta>(() => {
    const instruccionesProv = limpiarNotasUsuario(supplierObj?.payment_notes) || supplierObj?.notas || null;
    const bancoPrincipal = supplierObj
      ? {
          titular: supplierObj.account_holder || null,
          rifTitular: supplierObj.account_id_doc || supplierObj.rif || null,
          banco: supplierObj.bank_name || null,
          numeroCuenta: supplierObj.account_number || null,
          tipoCuenta: supplierObj.account_type || null,
          pagoMovilBanco: supplierObj.pago_movil_bank || null,
          pagoMovilTelefono: supplierObj.pago_movil_phone || null,
          pagoMovilCedulaRif: supplierObj.pago_movil_id || null,
          binanceId: supplierObj.binance_id || null,
          instruccionesPago: instruccionesProv,
        }
      : null;
    const tieneBancoPrincipal = Boolean(
      bancoPrincipal &&
        (bancoPrincipal.banco ||
          bancoPrincipal.numeroCuenta ||
          bancoPrincipal.pagoMovilTelefono ||
          bancoPrincipal.binanceId ||
          bancoPrincipal.instruccionesPago),
    );
    const bancoResuelto =
      desgloseContado.grupos.length === 1 && desgloseContado.grupos[0]?.banco
        ? desgloseContado.grupos[0].banco
        : tieneBancoPrincipal
          ? bancoPrincipal
          : null;

    const tasaHoy = Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;
    const tasaDia =
      Number(desgloseContado.tasaDiaCompra) > 0
        ? Number(desgloseContado.tasaDiaCompra)
        : tasaHoy;
    const totalFacturaMsg = desgloseContado.totalFacturaUsd || totalUsd;
    const objetivoMsg = desgloseContado.totalAPagarUsd || totalUsd;
    const bsEseDia =
      desgloseContado.totalAPagarBsEseDia > 0
        ? desgloseContado.totalAPagarBsEseDia
        : esMonedaVes && Number(metaCard?.totalBs) > 0
          ? Number(metaCard?.totalBs)
          : tasaDia > 0
            ? bsFromUsd(objetivoMsg, tasaDia)
            : null;
    const bsHoy =
      desgloseContado.totalAPagarBsHoy > 0
        ? desgloseContado.totalAPagarBsHoy
        : tasaHoy > 0
          ? bsFromUsd(objetivoMsg, tasaHoy)
          : bsEseDia;

    const esAbonada = estadoLiq.situacion === 'abonada' && estadoLiq.saldoUsd > 0;
    const saldoEfectivoMsg =
      estadoLiq.situacion === 'pagada'
        ? undefined
        : esAbonada
          ? Math.min(estadoLiq.saldoUsd, objetivoMsg)
          : objetivoMsg;
    const factorSaldo =
      esAbonada && objetivoMsg > 0 ? Math.min(1, estadoLiq.saldoUsd / objetivoMsg) : 1;
    const saldoBsDia = bsEseDia != null ? Math.round(bsEseDia * factorSaldo * 100) / 100 : null;
    const saldoBsHoy = bsHoy != null ? Math.round(bsHoy * factorSaldo * 100) / 100 : null;

    const usarDia = usarTasaDiaCompraMsg && bsEseDia != null;
    const itemsBaseMsg =
      desgloseContado.itemsEnriquecidos.length > 0
        ? desgloseContado.itemsEnriquecidos
        : (c.items || []);
    const itemsDesc = itemsBaseMsg
      .map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim())
      .join(', ');
    const solicitaPartes = [
      reqOrigen?.solicitante_nombre || null,
      equipoDestinoLbl,
      metaCard?.frente ? `Frente ${metaCard.frente}` : null,
    ].filter(Boolean);

    const porNombre = String(autorAprobadoCxp(apEspejo) || autorRevisadoContadoCxp(revEspejo) || '').trim();
    const fechaAprobReal = fechaAprobadaCxp(apEspejo) || fechaRevisadaContadoCxp(revEspejo);
    const fRes = revisadaChely ? (resolverFirmanteCompra(porNombre) ?? FIRMA_CHELY_INFO) : null;
    const aprobEstadoMsg: DatosMensajeCuenta['aprobacionEstado'] =
      estadoLiq.situacion === 'pagada'
        ? 'pagada'
        : revisadaChely
          ? 'esperando_pago'
          : 'no_aplica';

    return {
      id: ctaProp?.id || c.id,
      solicitud: reqOrigen?.code || null,
      orden: c.code || 'CONTADO',
      prioridad: 'alta',
      proveedor: etiquetaProveedoresCompra,
      detalle: itemsDesc || ctaProp?.concepto || 'Compra de contado / urgente',
      pagadoPor: null,
      nota: limpiarNotaFotoProducto(c.note) || null,
      solicita: solicitaPartes.length > 0 ? solicitaPartes.join(' · ') : null,
      analista: null,
      autorizo: metaCard?.autorizadoPor || porNombre || null,
      condiciones: condicionesPagoActual || 'CONTADO / URGENTE',
      totalUsd: totalFacturaMsg,
      saldoUsd: saldoEfectivoMsg,
      islr: desgloseContado.islrDesglose,
      totalBs: usarDia ? bsEseDia : bsHoy,
      saldoBs: usarDia ? saldoBsDia : saldoBsHoy,
      tasaBs: usarDia ? tasaDia : (tasaHoy || tasaDia || null),
      bsFijos: usarDia && esMonedaVes,
      tieneTasaEseDia: Boolean(tasaDia > 0 && bsEseDia != null),
      totalBsEseDia: bsEseDia,
      saldoBsEseDia: saldoBsDia,
      tasaBsEseDia: tasaDia || null,
      totalBsHoy: bsHoy,
      saldoBsHoy: saldoBsHoy,
      tasaBsHoy: tasaHoy || null,
      desgloseProveedores: desgloseContado.grupos.length > 0 ? desgloseContado.grupos : null,
      banco: bancoResuelto,
      empresa: companyName(c.company_id),
      fecha: (c.created_at || hoy).slice(0, 10),
      fechaAprobacion: fmtFechaAprobacionLegible(fechaAprobReal),
      aprobacionEstado: aprobEstadoMsg,
      firmaAutorizacion: fRes
        ? {
            imgDataUri: fRes.img,
            cargoLabel: fRes.label,
            nombreFirmante: resolverFirmanteCompra(porNombre)
              ? porNombre
              : porNombre
                ? `${porNombre} · JESÚS LOZADA`
                : 'JESÚS LOZADA',
            fechaTexto: fmtFechaAprobacionLegible(fechaAprobReal),
            flip: fRes.flip,
          }
        : null,
      plan: planActual
        ? { partes: planActual.partes, alicuotaIva: alicuotaNum, estados: estadosPlan }
        : null,
    };
  }, [
    c,
    reqOrigen,
    ctaProp,
    supplierObj,
    etiquetaProveedoresCompra,
    condicionesPagoActual,
    desgloseContado,
    tasaBcv,
    metaCard,
    esMonedaVes,
    totalUsd,
    estadoLiq.situacion,
    estadoLiq.saldoUsd,
    usarTasaDiaCompraMsg,
    equipoDestinoLbl,
    apEspejo,
    revEspejo,
    revisadaChely,
    hoy,
    planActual,
    alicuotaNum,
    estadosPlan,
  ]);

  // ── 4A. Acciones: Marcar Pagada / Volver a Pendiente ─────────────────────────
  const marcarPagada = async () => {
    const ok = await confirm({
      title: 'Marcar compra como pagada',
      message:
        estadoLiq.saldoUsd > 0
          ? `Quedan ${usd(estadoLiq.saldoUsd)} de saldo en ${c.code} (${supplierName}). ¿Marcarla como PAGADA ahora?`
          : `¿Confirmar como PAGADA la compra ${c.code} (${supplierName}) por ${usd(totalUsd)}?`,
      confirmText: 'Marcar pagada',
    });
    if (!ok) return;
    const cta = await asegurarCuentaEspejo('pagada');
    if (!cta) return;
    const ahora = new Date().toISOString();
    const ev = {
      tipo: 'pagado_completo' as const,
      fecha: ahora,
      usuarioNombre: autorActual,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `✅ Marcada como PAGADA por ${autorActual}`,
      detalle: `Monto: ${usd(totalUsd)} · Proveedor: ${supplierName}`,
    };
    const rpPrev = extraerReciboPagoCuenta(cta) || recInfo;
    const notaConRec = rpPrev
      ? inyectarReciboPagoEnNota(cta.nota, rpPrev)
      : inyectarReciboPagoEnNota(cta.nota, {
          url: null,
          tipo: 'image',
          nombre: 'Liquidación Compra de Contado',
          referencia: c.code || 'CONTADO',
          metodo: 'Contado',
          fecha: hoy,
          subidoPor: autorActual,
          subidoAt: ahora,
        });
    const notaCta = anexarEventoHistorial(notaConRec, ev);
    const notaCd = anexarEventoHistorial(c.note, ev);
    const { error } = await supabase
      .from('cuentas')
      .update({
        estado: 'pagada',
        settled_by: uid,
        settled_at: ahora,
        nota: notaCta,
        updated_at: ahora,
      })
      .eq('id', cta.id);
    if (error) return toast.error(error.message);
    await supabase.from('direct_purchases').update({ note: notaCd }).eq('id', c.id);
    toast.success('✅ Compra marcada como pagada en Contado y Por Pagar.');
    refrescar();
  };

  const volverAPendiente = async () => {
    const tieneAbonos = abonosCuenta.length > 0;
    const ok = await confirm({
      title: 'Pasar a pendiente por pagar',
      message:
        `¿Devolver ${c.code} (${supplierName}) a estado PENDIENTE POR PAGAR para gestionar abonos o enviarla a Tesorería?` +
        (tieneAbonos
          ? `\n\nSe quitarán los abonos registrados (${usd(estadoLiq.abonadoUsd)}) para dejar el saldo abierto completo.`
          : ''),
      confirmText: 'Pasar a pendiente',
    });
    if (!ok) return;
    const cta = await asegurarCuentaEspejo('pendiente');
    if (!cta) return;
    if (tieneAbonos) {
      const { error: errDelAb } = await supabase.from('cuenta_abonos').delete().eq('cuenta_id', cta.id);
      if (errDelAb) return toast.error(errDelAb.message);
    }
    const ahora = new Date().toISOString();
    const ev = {
      tipo: 'reabierto_pendiente' as const,
      fecha: ahora,
      usuarioNombre: autorActual,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `↩️ Reabierta a pendiente por pagar por ${autorActual}`,
      detalle: `Proveedor: ${supplierName} · Saldo abierto: ${usd(totalUsd)}`,
    };
    const notaCta = anexarEventoHistorial(cta.nota, ev);
    const notaCd = anexarEventoHistorial(c.note, ev);
    const { error } = await supabase
      .from('cuentas')
      .update({
        estado: 'pendiente',
        settled_by: null,
        settled_at: null,
        nota: notaCta,
        updated_at: ahora,
      })
      .eq('id', cta.id);
    if (error) return toast.error(error.message);
    await supabase.from('direct_purchases').update({ note: notaCd }).eq('id', c.id);
    toast.success('↩️ Compra pasada a pendiente por pagar (sincronizada en Por Pagar).');
    refrescar();
  };

  // ── 4B. Modal: Registrar Abono ───────────────────────────────────────────────
  const [abonoOpen, setAbonoOpen] = useState(false);
  const [abMonto, setAbMonto] = useState('');
  const [abFecha, setAbFecha] = useState(hoy);
  const [abMetodo, setAbMetodo] = useState('');
  const [abRef, setAbRef] = useState('');
  const [abParteId, setAbParteId] = useState<string | null>(null);
  const [abCompUrl, setAbCompUrl] = useState<string | null>(null);
  const [subiendoAbComp, setSubiendoAbComp] = useState(false);
  const [guardandoAbono, setGuardandoAbono] = useState(false);

  const sumaAbonosReales = useMemo(
    () => Math.round(abonosCuenta.reduce((s, a) => s + (Number(a.monto) || 0), 0) * 100) / 100,
    [abonosCuenta],
  );
  const topeAbonable = useMemo(
    () => Math.max(0, Math.round((totalUsd - sumaAbonosReales) * 100) / 100),
    [totalUsd, sumaAbonosReales],
  );

  const abrirModalAbono = () => {
    const sugerido = estadoLiq.saldoUsd > 0 ? estadoLiq.saldoUsd : topeAbonable;
    setAbMonto(sugerido > 0 ? String(sugerido) : '');
    setAbFecha(hoy);
    setAbMetodo('');
    setAbRef('');
    setAbParteId(null);
    setAbCompUrl(null);
    setAbonoOpen(true);
  };

  const subirSoporteAbono = async (origen: 'camara' | 'archivo') => {
    setSubiendoAbComp(true);
    try {
      if (origen === 'camara') {
        const r = await takePhotoAndUpload(c.id, 'compras-directas-abonos');
        if (r.ok && r.url) {
          setAbCompUrl(r.url);
          toast.success('Foto de soporte adjuntada al abono.');
        } else if (r.error) toast.error(r.error);
      } else {
        const r = await pickAndUploadDocFile('compras-directas-abonos', c.id);
        if (r.ok && r.url) {
          setAbCompUrl(r.url);
          toast.success('Soporte adjuntado al abono.');
        } else if (r.error) toast.error(r.error);
      }
    } finally {
      setSubiendoAbComp(false);
    }
  };

  const guardarAbono = async () => {
    const importe = Math.round(leerNumero(abMonto) * 100) / 100;
    if (!(importe > 0)) return toast.error('El monto del abono debe ser mayor que cero.');
    if (importe > topeAbonable + 0.005) {
      return toast.error(`El abono no puede superar el monto disponible por abonar (${usd(topeAbonable)}).`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(abFecha)) {
      return toast.error('La fecha del abono debe tener formato AAAA-MM-DD.');
    }

    setGuardandoAbono(true);
    try {
      const nuevoTotalAbonado = Math.round((sumaAbonosReales + importe) * 100) / 100;
      const quedaSaldada = nuevoTotalAbonado >= totalUsd - 0.005;
      const cta = await asegurarCuentaEspejo(quedaSaldada ? 'pagada' : 'pendiente');
      if (!cta) return;

      const notaAb = inyectarComprobanteEnAbonoNota(
        null,
        abCompUrl ? { url: abCompUrl, tipo: 'image', nombre: 'Soporte abono' } : null,
      );
      const { error: errAb } = await supabase.from('cuenta_abonos').insert({
        cuenta_id: cta.id,
        monto: importe,
        fecha: abFecha,
        metodo: abMetodo.trim().toUpperCase() || null,
        referencia: abRef.trim().toUpperCase() || null,
        nota: notaAb,
        created_by: uid,
        ...(PLAN_PAGO_ACTIVO && abParteId ? { parte_id: abParteId } : {}),
      });
      if (errAb) throw errAb;

      const ahora = new Date().toISOString();
      const saldoRestante = Math.max(0, Math.round((totalUsd - nuevoTotalAbonado) * 100) / 100);
      const evAb = {
        tipo: quedaSaldada ? ('pagado_completo' as const) : ('abono_registrado' as const),
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: quedaSaldada
          ? `💵 Abono final que salda la compra (${usd(importe)})`
          : `💵 Abono parcial registrado (${usd(importe)})`,
        detalle: `Método: ${abMetodo.trim() || 'Abono'} · Ref: ${abRef.trim() || 'S/Ref'} · Saldo restante: ${usd(saldoRestante)}`,
      };

      const notaCta = anexarEventoHistorial(cta.nota, evAb);
      const notaCd = anexarEventoHistorial(c.note, evAb);
      await supabase
        .from('cuentas')
        .update({
          estado: quedaSaldada ? 'pagada' : 'pendiente',
          settled_by: quedaSaldada ? uid : null,
          settled_at: quedaSaldada ? ahora : null,
          nota: notaCta,
          updated_at: ahora,
        })
        .eq('id', cta.id);
      await supabase.from('direct_purchases').update({ note: notaCd }).eq('id', c.id);

      setAbonoOpen(false);
      toast.success(
        quedaSaldada
          ? `✅ Abono de ${usd(importe)} registrado: la compra quedó totalmente pagada.`
          : `💵 Abono de ${usd(importe)} registrado. Saldo pendiente: ${usd(saldoRestante)}.`,
      );
      refrescar();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setGuardandoAbono(false);
    }
  };

  const quitarAbono = async (ab: CuentaAbono) => {
    if (!ctaProp) return;
    const ok = await confirm({
      title: 'Quitar abono',
      message: `¿Quitar el abono de ${usd(Number(ab.monto) || 0)} del ${fmtFecha(ab.fecha)}? La cuenta quedará pendiente por ese saldo.`,
      confirmText: 'Quitar abono',
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from('cuenta_abonos').delete().eq('id', ab.id);
    if (error) return toast.error(error.message);
    const ahora = new Date().toISOString();
    const ev = {
      tipo: 'reabierto_pendiente' as const,
      fecha: ahora,
      usuarioNombre: autorActual,
      usuarioId: uid,
      origen: 'por_pagar' as const,
      titulo: `🗑️ Abono quitado (${usd(Number(ab.monto) || 0)})`,
      detalle: `Quitado por ${autorActual}`,
    };
    await supabase
      .from('cuentas')
      .update({
        estado: 'pendiente',
        settled_by: null,
        settled_at: null,
        nota: anexarEventoHistorial(ctaProp.nota, ev),
        updated_at: ahora,
      })
      .eq('id', ctaProp.id);
    await supabase
      .from('direct_purchases')
      .update({ note: anexarEventoHistorial(c.note, ev) })
      .eq('id', c.id);
    toast.success('Abono quitado y saldo actualizado.');
    refrescar();
  };

  // ── 4C. Modal: Anular Compra de Contado / Urgente (SIN DELETE) ───────────────
  const [anularOpen, setAnularOpen] = useState(false);
  const [motivoAnular, setMotivoAnular] = useState('');
  const [anulando, setAnulando] = useState(false);

  const confirmarAnulacion = async () => {
    const mot = motivoAnular.trim();
    if (mot.length < 4) {
      return toast.error('Escribe el motivo obligatorio de anulación (mínimo 4 caracteres).');
    }
    setAnulando(true);
    try {
      const ahora = new Date().toISOString();
      const montoOrig = Number(c.total) || Number(ctaProp?.monto) || 0;
      const itemsOrig = Array.isArray(c.items) ? c.items : [];

      // 1. Si tenía movimientos de entrada/salida, revertirlos aditivamente antes de vaciar la compra
      const { data: prevMovs } = await supabase
        .from('inventory_movements')
        .select('id, item_id, kind, qty')
        .or(`direct_purchase_id.eq.${c.id},reason.ilike.%[SALIDA_CONTADO_ID:${c.id}]%`);
      const deltasRev = reconciliarMovimientosContado(
        [],
        'inventario',
        (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
        true,
      );
      if (deltasRev.length > 0) {
        let filasMov: Record<string, unknown>[] = deltasRev.map((d) => ({
          item_id: d.item_id,
          kind: d.kind,
          qty: d.qty,
          unit_cost: null,
          direct_purchase_id: c.id,
          reason: construirMotivoSalidaContado({
            cdId: c.id,
            code: c.code,
            esReverso: true,
          }),
          company_id: c.company_id || null,
          created_by: uid,
        }));
        let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
        for (const paso of PASOS_MOV_SIN_MIGRACION) {
          if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
          filasMov = quitarCols(filasMov, paso.columnas);
          resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
        }
      }

      const evAnul = {
        tipo: 'rechazado_o_anulado' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `⛔ Compra de contado anulada (${c.code || 'CD'})`,
        detalle: `Anulada por ${autorActual} · Monto original: ${usd(montoOrig)} · Motivo: ${mot}`,
        motivo: mot,
        montoAntesUsd: montoOrig,
        montoDespuesUsd: 0,
      };

      let notaAnulCd = inyectarAnulacionContadoEnNota(c.note, {
        por: autorActual,
        fecha: ahora,
        motivo: mot,
        montoOriginalUsd: montoOrig,
        itemsOriginales: itemsOrig,
      });
      notaAnulCd = anexarEventoHistorial(notaAnulCd, evAnul);

      // 2. Actualizar direct_purchases con items=[] y total=0 para que su trigger retire la entrada de inventario
      let resUpdCd = await supabase
        .from('direct_purchases')
        .update({ items: [], total: 0, note: notaAnulCd })
        .eq('id', c.id)
        .select('id');

      if (resUpdCd.error) {
        // Fallback defensivo si la tabla tiene un check sobre items no vacíos
        const itemsCero = itemsOrig.map((it) => ({ ...it, qty: 0, price: 0, total_bs: 0 }));
        resUpdCd = await supabase
          .from('direct_purchases')
          .update({ items: itemsCero, total: 0, note: notaAnulCd })
          .eq('id', c.id)
          .select('id');
      }
      if (resUpdCd.error) throw resUpdCd.error;
      if (!resUpdCd.data || resUpdCd.data.length === 0) {
        toast.error('No tienes permiso para anular esta compra.');
        return;
      }

      // 3. Anular la cuenta espejo en Por Pagar para que no sume en saldos ni gastos
      if (ctaProp) {
        const notaAnulCta = anexarEventoHistorial(ctaProp.nota, evAnul);
        await supabase
          .from('cuentas')
          .update({ estado: 'anulada', nota: notaAnulCta, updated_at: ahora })
          .eq('id', ctaProp.id);
      }

      invalidateTableCache('inventory_levels');
      invalidateTableCache('inventory_movements');
      setAnularOpen(false);
      setMotivoAnular('');
      toast.success(`⛔ Compra ${c.code || ''} anulada: Inventario y Por Pagar quedaron en cero sin borrar el historial.`);
      refrescar();
    } catch (e: unknown) {
      toast.error('No se pudo anular: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setAnulando(false);
    }
  };

  return (
    <View style={{ marginTop: spacing.xs, gap: spacing.xs }}>
      {/* Franja de estado de liquidación o anulación */}
      {esAnulada ? (
        <View
          style={{
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: colors.dangerSoftBg || '#FEE2E2',
            borderWidth: 1,
            borderColor: colors.danger,
            gap: 2,
          }}
        >
          <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 12.5 }}>
            ⛔ COMPRA ANULADA · No suma en gastos ni inventario (Monto original: {usd(estadoLiq.totalUsd)})
          </Text>
          {infoAnulada ? (
            <Text style={{ color: colors.text, fontSize: 11.5 }}>
              Motivo: <Text style={{ fontWeight: '800' }}>{infoAnulada.motivo}</Text> · Por {infoAnulada.por} ({fmtFecha(infoAnulada.fecha)})
            </Text>
          ) : null}
        </View>
      ) : estaAbierta ? (
        <View
          style={{
            paddingHorizontal: spacing.sm,
            paddingVertical: 6,
            borderRadius: radius.md,
            backgroundColor: colors.warningSoftBg,
            borderWidth: 1,
            borderColor: colors.warningSoftBorder,
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 12 }}>
            {estadoLiq.situacion === 'abonada' ? '💵 COMPRA CON ABONO PARCIAL' : '⏳ PENDIENTE POR LIQUIDAR EN TESORERÍA'}
          </Text>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
            Abonado: {usd(estadoLiq.abonadoUsd)} · Saldo por pagar: <Text style={{ color: colors.danger }}>{usd(estadoLiq.saldoUsd)}</Text>
          </Text>
        </View>
      ) : null}

      {/* Franja de Sin Factura Justificada */}
      {!tieneFacturaSubida && sinFacturaJust ? (
        <View
          style={{
            paddingHorizontal: spacing.sm,
            paddingVertical: 6,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.warningSoftBorder,
          }}
        >
          <Text style={{ color: colors.warningSoftText, fontSize: 11.5, fontWeight: '800' }}>
            🚫 Sin factura (justificada): <Text style={{ color: colors.text, fontWeight: '700' }}>{sinFacturaJust.motivo}</Text>
            {sinFacturaJust.autor ? ` · Por ${sinFacturaJust.autor}` : ''}
            {sinFacturaJust.fecha ? ` (${fmtFecha(sinFacturaJust.fecha)})` : ''}
          </Text>
        </View>
      ) : null}

      {/* 0A. 💳 DESGLOSE POR PROVEEDOR · CUÁNTO PAGARLE A CADA UNO (homologado con Por Pagar) */}
      {desgloseContado.grupos.length > 0 ? (
        <View
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.sm,
            backgroundColor: colors.surface,
            gap: 6,
            width: '100%',
            maxWidth: '100%',
            minWidth: 0,
          }}
        >
          {desgloseContado.tasaDiaCompra &&
          tasaBcv &&
          Math.abs(desgloseContado.tasaDiaCompra - tasaBcv) > 0.01 ? (
            <TouchableOpacity
              onPress={() => setUsarTasaDiaCompraMsg((v) => !v)}
              activeOpacity={0.85}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: usarTasaDiaCompraMsg ? '#F59E0B' : '#16A34A',
                backgroundColor: usarTasaDiaCompraMsg
                  ? 'rgba(245, 158, 11, 0.12)'
                  : 'rgba(22, 163, 74, 0.12)',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <Text
                style={{
                  color: usarTasaDiaCompraMsg ? '#F59E0B' : '#16A34A',
                  fontSize: 11.5,
                  fontWeight: '900',
                  flexShrink: 1,
                }}
              >
                {usarTasaDiaCompraMsg
                  ? `📅 TASA DEL DÍA DE LA COMPRA (Bs ${money(desgloseContado.tasaDiaCompra)}/$ · Bs ${money(desgloseContado.totalAPagarBsEseDia)})`
                  : `💱 TASA BCV DE HOY (Bs ${money(tasaBcv)}/$ · Bs ${money(desgloseContado.totalAPagarBsHoy)})`}
              </Text>
              <View
                style={{
                  backgroundColor: usarTasaDiaCompraMsg ? '#F59E0B' : '#16A34A',
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: radius.sm,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>
                  {usarTasaDiaCompraMsg ? '💱 Ver a tasa BCV de hoy' : '📅 Ver a tasa de ese día'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '900', flexShrink: 1 }}>
              {variosProveedores
                ? `💳 DESGLOSE POR PROVEEDOR · ${desgloseContado.grupos.length} proveedores · cuánto pagarle a cada uno`
                : '💳 DESGLOSE POR PROVEEDOR · CUÁNTO PAGARLE A CADA UNO'}
            </Text>
            <TouchableOpacity
              onPress={onExportarPdfCompra}
              style={{
                borderWidth: 1,
                borderColor: colors.brand,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 3,
                maxWidth: '100%',
                flexShrink: 1,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 11 }}>
                📄 Ver / descargar PDF{c.code ? ` (${c.code})` : ''}
              </Text>
            </TouchableOpacity>
          </View>

          {desgloseContado.grupos.map((g, gi) => {
            const k = `${gi}-${g.clave}`;
            const abierto = itemsProvAbiertos[k] ?? true;
            const pagoAbierto = pagosProvAbiertos[k] ?? false;
            return (
              <View
                key={k}
                style={{
                  borderTopWidth: gi === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                  paddingTop: gi === 0 ? 0 : spacing.xs,
                  gap: 3,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <View style={{ flex: 1, minWidth: 155 }}>
                    <Text selectable style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
                      🏭 {variosProveedores ? `${gi + 1}) ` : ''}{g.proveedor}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setPagosProvAbiertos((p) => ({ ...p, [k]: !pagoAbierto }))}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={{ alignSelf: 'flex-start', marginTop: 2 }}
                    >
                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                        {pagoAbierto ? '▲ 💳 Ocultar método de pago' : `▼ 💳 Método de pago${g.metodoPago ? ` · ${g.metodoPago}` : ''}`}
                      </Text>
                    </TouchableOpacity>
                    {pagoAbierto ? (
                      <View style={{ marginTop: 4, gap: 5 }}>
                        {g.pago ? (
                          <Text selectable style={{ color: colors.text, fontSize: 11.5 }}>
                            {g.pago}
                          </Text>
                        ) : (
                          <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '700' }}>
                            ⚠️ Este proveedor aún no tiene datos bancarios cargados en su ficha.
                          </Text>
                        )}
                        {canWrite && !esAnulada ? (
                          <View style={{ gap: 4 }}>
                            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700' }}>
                              Elegir método de pago para este proveedor:
                            </Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                              {CHIPS_METODO_INDIVIDUAL_PROV.map((ch) => {
                                const activo = g.metodoPago.toUpperCase() === ch.toUpperCase();
                                return (
                                  <TouchableOpacity
                                    key={ch}
                                    disabled={guardandoMetodoProv === g.clave}
                                    onPress={() => void guardarMetodoIndividualProveedor(g, ch)}
                                    style={{
                                      borderRadius: radius.pill,
                                      borderWidth: 1,
                                      borderColor: activo ? colors.brand : colors.border,
                                      backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                                      paddingHorizontal: 8,
                                      paddingVertical: 3,
                                    }}
                                  >
                                    <Text
                                      style={{
                                        color: activo ? colors.brandContrast : colors.text,
                                        fontSize: 10.5,
                                        fontWeight: '800',
                                      }}
                                    >
                                      {activo ? `✓ ${ch}` : ch}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                              <TouchableOpacity
                                onPress={() => abrirEditorDatosPagoContado(g)}
                                style={{
                                  borderRadius: radius.pill,
                                  borderWidth: 1,
                                  borderColor: colors.infoSoftBorder,
                                  backgroundColor: colors.infoSoftBg,
                                  paddingHorizontal: 8,
                                  paddingVertical: 3,
                                }}
                              >
                                <Text style={{ color: colors.infoSoftText, fontSize: 10.5, fontWeight: '900' }}>
                                  💳 Configurar banco / Pago Móvil
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      selectable
                      style={{
                        color: colors.text,
                        fontWeight: '900',
                        fontSize: 14,
                        fontVariant: ['tabular-nums'] as any,
                      }}
                    >
                      A pagar: ${money(g.totalUsd)}
                    </Text>
                    {g.totalBs > 0 ? (
                      <Text
                        selectable
                        style={{
                          color: colors.successSoftText,
                          fontSize: 11.5,
                          fontWeight: '800',
                          fontVariant: ['tabular-nums'] as any,
                        }}
                      >
                        Bs {money(g.totalBs)}
                      </Text>
                    ) : null}
                    <Text style={{ color: colors.muted, fontSize: 10.5, textAlign: 'right' }}>
                      Subtotal ${money(g.subtotalUsd)}
                      {g.ivaUsd > 0 ? ` + IVA $${money(g.ivaUsd)}` : ' · sin IVA'}
                      {g.exentoUsd > 0 ? ` · exento $${money(g.exentoUsd)}` : ''}
                      {g.retencionIslrUsd > 0
                        ? ` − ISLR ${g.islrPct}% ($${money(g.retencionIslrUsd)})`
                        : ''}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setItemsProvAbiertos((p) => ({ ...p, [k]: !abierto }))}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                    {abierto ? '▲' : '▼'} {g.renglones} producto(s)
                  </Text>
                </TouchableOpacity>

                {abierto
                  ? g.items.map((it, ii) => (
                      <View
                        key={`${k}-it-${ii}`}
                        style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 1.5 }}
                      >
                        <Text selectable style={{ color: colors.text, fontSize: 11.5, flex: 1 }}>
                          {ii + 1}. {it.name} · {money(it.qty)} {it.unit || 'UND'} × ${money(it.uUsd)}
                          {it.exento ? ' · 🛡️ exento' : ''}
                        </Text>
                        <Text
                          selectable
                          style={{
                            color: colors.text,
                            fontSize: 11.5,
                            fontWeight: '800',
                            fontVariant: ['tabular-nums'] as any,
                          }}
                        >
                          ${money(it.lineUsd)}
                        </Text>
                      </View>
                    ))
                  : null}
              </View>
            );
          })}

          {variosProveedores || desgloseContado.islrDesglose?.activo ? (
            <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
              ✓ La suma de los proveedores da el total
              {desgloseContado.islrDesglose?.activo ? ' neto a pagar' : ' de la compra'}: $
              {money(desgloseContado.totalAPagarUsd)}
              {desgloseContado.totalAPagarBs > 0
                ? ` (Bs ${money(desgloseContado.totalAPagarBs)})`
                : ''}
              {desgloseContado.islrDesglose?.activo
                ? ` · Factura $${money(desgloseContado.totalFacturaUsd)} − Retención ISLR ${desgloseContado.islrDesglose.pct}% ($${money(desgloseContado.totalRetencionIslrUsd)})`
                : ''}
              .
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* 0B. 💳 MÉTODOS, CONDICIONES Y DATOS BANCARIOS DE PAGO (desplegable, homologado con Por Pagar) */}
      <View
        style={{
          padding: 9,
          borderRadius: radius.md,
          backgroundColor: colors.surfaceAlt,
          borderWidth: 1,
          borderColor: alertaTasaEspecialCd ? colors.warningSoftBorder : colors.border,
          borderLeftWidth: 3,
          borderLeftColor: alertaTasaEspecialCd
            ? '#F59E0B'
            : tieneAlgunDatoBancarioCompra || condicionesPagoActual
              ? colors.accent
              : colors.brand,
          gap: 6,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <TouchableOpacity
            onPress={() => setMetodoPagoBloqueAbierto((v) => !v)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              flex: 1,
              minWidth: 180,
              paddingVertical: 2,
            }}
          >
            <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '900' }}>
              {metodoPagoBloqueAbierto ? '▲' : '▼'} 💳 MÉTODOS, CONDICIONES Y DATOS DE PAGO
            </Text>
            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>
              {metodoPagoBloqueAbierto ? '(Ocultar)' : '(Toque para desplegar)'}
            </Text>
            {alertaTasaEspecialCd ? (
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
                <Text style={{ color: colors.warningSoftText, fontSize: 10, fontWeight: '900' }}>
                  {alertaTasaEspecialCd}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <TouchableOpacity
              onPress={() => void copiarTextoConAviso(textoCopiablePago)}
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
            {canWrite && !esAnulada ? (
              <TouchableOpacity
                onPress={() => abrirEditorDatosPagoContado(desgloseContado.grupos[0] || null)}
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
                  💳 {tieneAlgunDatoBancarioCompra || condicionesPagoActual ? 'Editar métodos / datos' : '+ Cargar métodos de pago'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {metodoPagoBloqueAbierto ? (
          <View style={{ gap: 8 }}>
            {/* Chips de condiciones y métodos detectados */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
              {condicionesPagoActual ? (
                <View
                  style={{
                    backgroundColor: colors.infoSoftBg,
                    borderWidth: 1,
                    borderColor: colors.infoSoftBorder,
                    borderRadius: radius.sm,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800' }}>
                    ⏱️ {condicionesPagoActual}
                  </Text>
                </View>
              ) : null}
              {metodosActivosCompra.map((met) => (
                <View
                  key={met}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.pill,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    {met}
                  </Text>
                </View>
              ))}
              {!condicionesPagoActual && metodosActivosCompra.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 11, fontStyle: 'italic' }}>
                  Sin método o condición especificada aún
                </Text>
              ) : null}
            </View>

            {/* Coordenadas bancarias de cada proveedor involucrado (1 o varios) */}
            {desgloseContado.grupos.map((g, gi) => {
              const db = g.datosResumen;
              const tieneTransferencia = Boolean(db.banco || db.numeroCuenta);
              const tienePagoMovil = Boolean(db.pagoMovilTelefono || db.pagoMovilBanco);
              const tieneDigital = Boolean(db.binanceId || db.instruccionesPago || db.capturaPago?.url);
              return (
                <View
                  key={`banco-prov-${gi}-${g.clave}`}
                  style={{
                    borderTopWidth: gi === 0 ? 0 : 1,
                    borderTopColor: colors.border,
                    paddingTop: gi === 0 ? 0 : 6,
                    gap: 5,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '900', flexShrink: 1 }}>
                      🏭 {variosProveedores ? `${gi + 1}) ` : ''}{g.proveedor}
                      {variosProveedores
                        ? ` — A pagar: $${money(g.totalUsd)}${g.totalBs > 0 ? ` · Bs ${money(g.totalBs)}` : ''}`
                        : ''}
                    </Text>
                    {canWrite && !esAnulada && variosProveedores ? (
                      <TouchableOpacity
                        onPress={() => abrirEditorDatosPagoContado(g)}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.brand,
                          borderRadius: radius.pill,
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>
                          ✏️ Editar datos de {g.proveedor}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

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
                                onPress={() => void copiarTextoConAviso(db.numeroCuenta!, '📋 N° de cuenta copiado.')}
                              >
                                <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>
                                  📋 Copiar Cta
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                          {db.banco ? (
                            <Text selectable style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>
                              {db.banco}
                            </Text>
                          ) : null}
                          {db.numeroCuenta ? (
                            <Text
                              selectable
                              style={{
                                color: colors.text,
                                fontSize: 12,
                                fontWeight: '900',
                                fontVariant: ['tabular-nums'] as any,
                              }}
                            >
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
                                void copiarTextoConAviso(
                                  [db.pagoMovilBanco, db.pagoMovilTelefono, db.pagoMovilCedulaRif].filter(Boolean).join(' '),
                                  '📋 Datos de Pago Móvil copiados.',
                                )
                              }
                            >
                              <Text style={{ color: colors.brandText, fontSize: 10, fontWeight: '800' }}>
                                📋 Copiar PM
                              </Text>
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
                              onPress={() => Linking.openURL(db.capturaPago!.url)}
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
                    <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                      ℹ️ Sin cuenta bancaria, Pago Móvil o Zelle cargado aún en la ficha de este proveedor.
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* 1. 📋 PLAN DE PAGO (desglose de base, IVA, tasa BCV y forma de pago con botón ✏️ EDITAR) */}
      {PLAN_PAGO_ACTIVO ? (
        <View
          style={{
            padding: spacing.sm,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: advPlan ? '#F59E0B' : colors.border,
            backgroundColor: colors.surfaceAlt,
            gap: 4,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>
              📋 PLAN DE PAGO
            </Text>
            {canWrite && !esAnulada ? (
              <TouchableOpacity
                onPress={() => setPlanOpen(true)}
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.brand,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                  ✏️ Editar
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Desglose financiero: Base, IVA, Tasa BCV y Total */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              Base: <Text style={{ color: colors.text, fontWeight: '800' }}>{usd(baseUsd)}</Text>
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              · IVA ({alicuotaNum}%): <Text style={{ color: colors.text, fontWeight: '800' }}>{usd(ivaUsd)}</Text>
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              · Total: <Text style={{ color: colors.brandText, fontWeight: '900' }}>{usd(totalUsd)}</Text>
              {totalBsEfectivo > 0 ? ` (${fmtBs(totalBsEfectivo)})` : ''}
            </Text>
            {tasaCompra > 0 ? (
              <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                · {tasaResuelta.etiquetaOrigen}{tasaResuelta.fechaTasa ? ` (${fechaBcvLegible(tasaResuelta.fechaTasa)})` : ''}:{' '}
                <Text style={{ color: colors.text, fontWeight: '700' }}>Bs. {tasaCompra.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/$</Text>
              </Text>
            ) : tasaBcvError ? (
              <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700' }}>
                · ⚠️ {tasaBcvError}
              </Text>
            ) : null}
          </View>

          {planActual ? (
            planActual.partes.map((p, i) => (
              <Text
                key={p.id}
                style={{ color: estadosPlan[i]?.pagada ? colors.success : colors.text, fontSize: 12, fontWeight: '600' }}
              >
                {i + 1}) {lineaParte(p, alicuotaNum, estadosPlan[i])}
              </Text>
            ))
          ) : (
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              Forma de pago:{' '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {recInfo?.metodo || extraerCondicionesPago(c.note) || 'Pago único de contado'}
              </Text>
              {canWrite && !esAnulada ? ' · Toca «✏️ Editar» si una parte va en Bs y otra en $, USDT o Zelle.' : ''}
            </Text>
          )}

          {advPlan ? (
            <View style={{ marginTop: 2, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: radius.sm, paddingVertical: 4, paddingHorizontal: 8 }}>
              <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>⚠️ {advPlan}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 1B. 📜 HISTÓRICO DE MOVIMIENTOS con contador de modificaciones de ítems/datos */}
      <TimelineExpedienteBox
        eventos={eventosTimeline}
        titulo="📜 Histórico de movimientos"
        onOpen={() => void cargarAuditBajoDemanda()}
        cargandoExtra={cargandoAudit}
      />

      {/* Soportes adjuntos: Facturas y Comprobantes */}
      {(listaFacturas.length > 0 || listaComprobantes.length > 0 || tieneFotoObjeto) ? (
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 2, flexWrap: 'wrap' }}>
          {listaFacturas.map((f, idx) => (
            <TouchableOpacity
              key={`fac-cd-${idx}-${f.url}`}
              onPress={() => (idx === 0 && c.factura_url === f.url ? onVerFactura() : abrirVisor(f.url, f.nombre || 'Factura', f.tipo))}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.brand,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: spacing.xs,
                maxWidth: '100%',
                flexShrink: 1,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                📎 Ver factura {listaFacturas.length > 1 ? `#${idx + 1}` : ''}{f.tipo === 'pdf' ? ' (PDF)' : ''}
              </Text>
            </TouchableOpacity>
          ))}
          {listaComprobantes.map((p, idx) => (
            <TouchableOpacity
              key={`comp-cd-${idx}-${p.url}`}
              onPress={() => (idx === 0 ? onVerComprobante() : abrirVisor(p.url, p.nombre || 'Comprobante de pago', p.tipo))}
              style={{
                backgroundColor: colors.successSoftBg,
                borderWidth: 1,
                borderColor: colors.successSoftBorder,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: spacing.xs,
                maxWidth: '100%',
                flexShrink: 1,
              }}
            >
              <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12 }}>
                💳 Ver comprobante {listaComprobantes.length > 1 ? `#${idx + 1}` : ''}{p.tipo === 'pdf' ? ' (PDF)' : ''}
              </Text>
            </TouchableOpacity>
          ))}
          {tieneFotoObjeto && onVerFotoObjeto ? (
            <TouchableOpacity
              onPress={onVerFotoObjeto}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: spacing.xs,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>📷 Ver foto objeto</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {facInfo?.nota ? (
        <View
          style={{
            marginTop: 4,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            borderLeftWidth: 3,
            borderLeftColor: colors.brand,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.sm,
            paddingVertical: 6,
          }}
        >
          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>📝 NOTA DE FACTURA</Text>
          <Text style={{ color: colors.text, fontSize: 12, marginTop: 2 }}>{facInfo.nota}</Text>
        </View>
      ) : null}

      {/* Historial de Abonos registrados */}
      {abonosCuenta.length > 0 ? (
        <View style={{ paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, gap: 3 }}>
          <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800' }}>
            💵 ABONOS REGISTRADOS ({abonosCuenta.length})
          </Text>
          {abonosCuenta.map((a) => {
            const abComp = extraerComprobanteAbono(a);
            return (
              <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs }}>
                <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
                  • {fmtFecha(a.fecha)} · <Text style={{ fontWeight: '800' }}>{usd(Number(a.monto) || 0)}</Text>
                  {a.metodo ? ` · ${a.metodo}` : ''}
                  {a.referencia ? ` · Ref: ${a.referencia}` : ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {abComp?.url ? (
                    <TouchableOpacity
                      onPress={() => abrirVisor(abComp.url!, abComp.nombre || 'Comprobante de abono', abComp.tipo)}
                      style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2 }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>📎 Soporte</Text>
                    </TouchableOpacity>
                  ) : null}
                  {canWrite && !esAnulada ? (
                    <TouchableOpacity
                      onPress={() => void quitarAbono(a)}
                      style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: 7, paddingVertical: 2 }}
                    >
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>🗑️ Quitar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* 2 y 3. Fila de Soportes, Edición de Ítems y Documentos de Pago (homologada con Por Pagar) */}
      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4, flexWrap: 'wrap' }}>
        {canWrite && !esAnulada ? (
          <>
            <TouchableOpacity
              onPress={abrirModalFactura}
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
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                {tieneFacturaSubida ? '📎 Editar / + Factura(s)' : '📎 Subir Factura(s)'}
              </Text>
            </TouchableOpacity>

            {!tieneFacturaSubida ? (
              <TouchableOpacity
                onPress={() => (sinFacturaJust ? void quitarSinFactura() : setSinFacOpen(true))}
                style={{
                  flexGrow: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: sinFacturaJust ? colors.warningSoftBorder : '#64748B',
                  borderRadius: radius.md,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: sinFacturaJust ? colors.warningSoftText : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                  {sinFacturaJust ? '↩️ Quitar marca sin factura' : '🚫 Sin factura (justificado)'}
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={abrirModalComprobante}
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
              <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12.5 }}>
                {listaComprobantes.length > 0 ? '💳 Editar / + Comprobante(s)' : '💳 Subir Comprobante(s) de Pago'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={abrirModificarItems}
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
              <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 12.5 }}>
                ✏️ Modificar Ítems (Quitar / Agregar)
              </Text>
            </TouchableOpacity>
          </>
        ) : null}

        <TouchableOpacity
          onPress={() => void generarReciboPago()}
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
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>🧾 Recibo de pago</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setMensajeOpen(true)}
          style={{
            flexGrow: 1,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: '#16A34A',
            borderRadius: radius.md,
            paddingVertical: spacing.sm,
            paddingHorizontal: spacing.sm,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#15803D', fontWeight: '800', fontSize: 12.5 }}>📲 Mensaje / PDF de pago</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onExportarPdfCompra}
          style={{
            flexGrow: 1,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.brand,
            borderRadius: radius.md,
            paddingVertical: spacing.sm,
            paddingHorizontal: spacing.sm,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
            📄 PDF Compra{revisadaChely ? ' (Firmado)' : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 4. Fila de Liquidación y Control: Marcar Pagada, Registrar Abono, Editar y Anular */}
      {canWrite && !esAnulada ? (
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 2, flexWrap: 'wrap' }}>
          {estaAbierta ? (
            <TouchableOpacity
              onPress={() => void marcarPagada()}
              style={{
                flexGrow: 1,
                backgroundColor: colors.successSoftBg,
                borderWidth: 1,
                borderColor: colors.successSoftBorder,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12.5 }}>
                ✅ Marcar pagada
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => void volverAPendiente()}
              style={{
                flexGrow: 1,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>
                ↩️ Volver a pendiente
              </Text>
            </TouchableOpacity>
          )}

          {topeAbonable > 0.005 ? (
            <TouchableOpacity
              onPress={abrirModalAbono}
              style={{
                flexGrow: 1,
                backgroundColor: colors.accent,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12.5 }}>
                💵 Registrar abono
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={onAbrirEditar}
            style={{
              flexGrow: 1,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.accent,
              borderRadius: radius.md,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.sm,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>✏️ Editar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setAnularOpen(true)}
            style={{
              flexGrow: 1,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.danger,
              borderRadius: radius.md,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.sm,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12.5 }}>⛔ Anular</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* ── MODAL: SUBIR FACTURA(S) ───────────────────────────────────────────── */}
      <Modal visible={facModalOpen} animationType="slide" onRequestClose={() => setFacModalOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>📎 Subir Factura(s) · {c.code}</SectionTitle>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Nº de factura / control</Text>
              <TextInput
                value={facNumero}
                onChangeText={setFacNumero}
                placeholder="Ej. FAC-001234"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
              />
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Fecha de factura</Text>
              <DateField value={facFecha} onChange={setFacFecha} />

              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.md }}>
                <TouchableOpacity
                  disabled={subiendoFac}
                  onPress={() => void subirArchivoFac('camara')}
                  style={{ flexGrow: 1, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: subiendoFac ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                    {subiendoFac ? 'Subiendo…' : '📷 Tomar foto (Cámara)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subiendoFac}
                  onPress={() => void subirArchivoFac('archivo')}
                  style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: subiendoFac ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendoFac ? 'Subiendo…' : '📎 Galería / Archivo PDF'}
                  </Text>
                </TouchableOpacity>
              </View>

              {facArchivos.length > 0 ? (
                <View style={{ marginTop: spacing.md, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                    Archivos adjuntos ({facArchivos.length}):
                  </Text>
                  {facArchivos.map((a, idx) => (
                    <View key={`fa-${idx}-${a.url}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, gap: 8 }}>
                      <TouchableOpacity onPress={() => abrirVisor(a.url, a.nombre || `Documento #${idx + 1}`, a.tipo)} style={{ flex: 1 }}>
                        <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {a.tipo === 'pdf' ? '📄' : '🖼️'} {a.nombre || `Factura #${idx + 1}`}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setFacArchivos((prev) => prev.filter((_, j) => j !== idx))}>
                        <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 13 }}>✕ Quitar</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setFacModalOpen(false)}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoFac || subiendoFac}
                onPress={() => void guardarFacturas()}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', opacity: guardandoFac ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {guardandoFac ? 'Guardando…' : 'Guardar Factura(s)'}
                </Text>
              </TouchableOpacity>
            </View>

            <Card style={{ marginTop: spacing.md }}>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                📝 Nota u observación de la factura (opcional)
              </Text>
              <TextInput
                value={facNota}
                onChangeText={setFacNota}
                placeholder="Ej. Aclaratoria sobre IVA, retención, entrega parcial o detalle del comprobante…"
                placeholderTextColor={colors.muted}
                multiline
                style={{
                  minHeight: 84,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  color: colors.text,
                  textAlignVertical: 'top',
                }}
              />
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                Se guarda asociada a esta factura en Compras de Contado, en el histórico de movimientos y en Por Pagar.
              </Text>
            </Card>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── MODAL: SIN FACTURA (JUSTIFICADO) ──────────────────────────────────── */}
      <Modal visible={sinFacOpen} transparent animationType="fade" onRequestClose={() => setSinFacOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border, gap: spacing.sm }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
              🚫 Marcar sin factura (justificado) · {c.code}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Indica el motivo obligatorio por el cual esta compra urgente no tiene factura fiscal/comercial. Quedará registrado con tu nombre en Contado y en Por Pagar.
            </Text>
            <TextInput
              value={sinFacMotivo}
              onChangeText={setSinFacMotivo}
              placeholder="Ej. Compra de emergencia en puesto informal / nota simple…"
              placeholderTextColor={colors.muted}
              multiline
              style={{ minHeight: 72, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setSinFacOpen(false)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoSinFac}
                onPress={() => void guardarSinFactura()}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brand, opacity: guardandoSinFac ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                  {guardandoSinFac ? 'Guardando…' : 'Confirmar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: SUBIR COMPROBANTE(S) DE PAGO ───────────────────────────────── */}
      <Modal visible={compOpen} animationType="slide" onRequestClose={() => setCompOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>💳 Subir Comprobante(s) de Pago · {c.code}</SectionTitle>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Método de pago</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                {METODOS_ABONO.map((m) => {
                  const on = compMetodo.toUpperCase() === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setCompMetodo(on ? '' : m)}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Referencia bancaria / capture</Text>
              <TextInput
                value={compRef}
                onChangeText={setCompRef}
                placeholder="Ej. 00491823"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
              />

              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Fecha del pago</Text>
              <DateField value={compFecha} onChange={setCompFecha} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Nota del pago (opcional)</Text>
              <TextInput
                value={compNota}
                onChangeText={setCompNota}
                placeholder="Observación opcional…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />

              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.md }}>
                <TouchableOpacity
                  disabled={subiendoComp}
                  onPress={() => void subirArchivoComp('camara')}
                  style={{ flexGrow: 1, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                    {subiendoComp ? 'Subiendo…' : '📷 Tomar foto (Cámara)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subiendoComp}
                  onPress={() => void subirArchivoComp('archivo')}
                  style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: subiendoComp ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendoComp ? 'Subiendo…' : '📎 Galería / Archivo PDF'}
                  </Text>
                </TouchableOpacity>
              </View>

              {compArchivos.length > 0 ? (
                <View style={{ marginTop: spacing.md, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                    Comprobantes adjuntos ({compArchivos.length}):
                  </Text>
                  {compArchivos.map((a, idx) => (
                    <View key={`ca-${idx}-${a.url}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, gap: 8 }}>
                      <TouchableOpacity onPress={() => abrirVisor(a.url, a.nombre || `Documento #${idx + 1}`, a.tipo)} style={{ flex: 1 }}>
                        <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {a.tipo === 'pdf' ? '📄' : '🖼️'} {a.nombre || `Comprobante #${idx + 1}`}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setCompArchivos((prev) => prev.filter((_, j) => j !== idx))}>
                        <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 13 }}>✕ Quitar</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              {estaAbierta ? (
                <TouchableOpacity
                  onPress={() => setCompMarcarPagada((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md }}
                >
                  <Text style={{ fontSize: 16 }}>{compMarcarPagada ? '☑️' : '⬜'}</Text>
                  <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}>
                    Marcar compra como PAGADA al guardar este comprobante
                  </Text>
                </TouchableOpacity>
              ) : null}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setCompOpen(false)}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoComp || subiendoComp}
                onPress={() => void guardarComprobantes()}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', opacity: guardandoComp ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {guardandoComp ? 'Guardando…' : 'Guardar Comprobante(s)'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── MODAL: MODIFICAR ÍTEMS (QUITAR / AGREGAR) ─────────────────────────── */}
      <Modal visible={itemsOpen} animationType="slide" onRequestClose={() => setItemsOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>✏️ Modificar Ítems · {c.code}</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Quita o agrega renglones, o ajusta cantidades y precios ({esMonedaVes ? 'en Bolívares Bs.' : 'en Dólares US$'}). Al guardar se sincronizan automáticamente el Inventario, Por Pagar y el Histórico de movimientos.
            </Text>

            {draftItems.map((it, idx) => {
              const sugerencias =
                busqCatIdx === idx && it.description.trim().length >= 2
                  ? catalog
                      .filter((cat) => norm(cat.name).includes(norm(it.description)))
                      .slice(0, 6)
                  : [];
              return (
                <Card key={`di-${idx}`} style={{ marginBottom: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12.5 }}>
                      Renglón #{idx + 1}
                    </Text>
                    {draftItems.length > 1 ? (
                      <TouchableOpacity onPress={() => setDraftItems((prev) => prev.filter((_, j) => j !== idx))}>
                        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️ Quitar renglón</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <TextInput
                    value={it.description}
                    onFocus={() => setBusqCatIdx(idx)}
                    onChangeText={(txt) =>
                      setDraftItems((prev) =>
                        prev.map((x, j) => (j === idx ? { ...x, description: txt, item_id: null } : x)),
                      )
                    }
                    placeholder="Nombre del producto o repuesto…"
                    placeholderTextColor={colors.muted}
                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: 6 }}
                  />

                  {sugerencias.length > 0 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      {sugerencias.map((sug) => (
                        <TouchableOpacity
                          key={sug.id}
                          onPress={() => {
                            setDraftItems((prev) =>
                              prev.map((x, j) =>
                                j === idx
                                  ? { ...x, description: sug.name, unit: sug.unit || x.unit || 'UND', item_id: sug.id }
                                  : x,
                              ),
                            );
                            setBusqCatIdx(null);
                          }}
                          style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>
                            📦 {sug.name} ({sug.unit})
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                    <View style={{ flex: 1, minWidth: 80 }}>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>Cantidad</Text>
                      <TextInput
                        value={it.qtyTxt}
                        onChangeText={(txt) =>
                          setDraftItems((prev) => prev.map((x, j) => (j === idx ? { ...x, qtyTxt: txt } : x)))
                        }
                        keyboardType="decimal-pad"
                        placeholder="1"
                        placeholderTextColor={colors.muted}
                        style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs + 2, color: colors.text }}
                      />
                    </View>
                    <View style={{ width: 90 }}>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>Unidad</Text>
                      <TextInput
                        value={it.unit}
                        onChangeText={(txt) =>
                          setDraftItems((prev) => prev.map((x, j) => (j === idx ? { ...x, unit: txt } : x)))
                        }
                        placeholder="UND"
                        placeholderTextColor={colors.muted}
                        style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs + 2, color: colors.text }}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        Precio unit. ({esMonedaVes ? 'Bs.' : 'US$'})
                      </Text>
                      <TextInput
                        value={it.priceTxt}
                        onChangeText={(txt) =>
                          setDraftItems((prev) => prev.map((x, j) => (j === idx ? { ...x, priceTxt: txt } : x)))
                        }
                        keyboardType="decimal-pad"
                        placeholder="0,00"
                        placeholderTextColor={colors.muted}
                        style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs + 2, color: colors.text }}
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
                    <TouchableOpacity
                      onPress={() =>
                        setDraftItems((prev) => prev.map((x, j) => (j === idx ? { ...x, exento: !x.exento } : x)))
                      }
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                    >
                      <Text style={{ fontSize: 14 }}>{it.exento ? '☑️' : '⬜'}</Text>
                      <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>Exento de IVA</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setProvItemOpenIdx((prev) => (prev === idx ? null : idx));
                        setProvItemQ('');
                      }}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: it.supplier_id && it.supplier_id !== c.supplier_id ? colors.brand : colors.border,
                        backgroundColor: colors.surfaceAlt,
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                        maxWidth: '100%',
                        flexShrink: 1,
                      }}
                    >
                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                        🏭 Proveedor:{' '}
                        {(it.supplier_id ? suppliers.find((s) => s.id === it.supplier_id)?.name : null) ||
                          it.supplier_name ||
                          supplierName}{' '}
                        {provItemOpenIdx === idx ? '▲' : '▼'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {provItemOpenIdx === idx ? (
                    <View
                      style={{
                        marginTop: 6,
                        padding: 8,
                        borderRadius: radius.sm,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        gap: 6,
                      }}
                    >
                      <TextInput
                        value={provItemQ}
                        onChangeText={setProvItemQ}
                        placeholder="Buscar proveedor para este renglón…"
                        placeholderTextColor={colors.muted}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.sm,
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          color: colors.text,
                          fontSize: 12,
                        }}
                      />
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                        {suppliers
                          .filter((s) => s.active !== false && (!provItemQ.trim() || norm(s.name).includes(norm(provItemQ))))
                          .slice(0, 18)
                          .map((sup) => {
                            const sel = it.supplier_id === sup.id;
                            return (
                              <TouchableOpacity
                                key={sup.id}
                                onPress={() => {
                                  setDraftItems((prev) =>
                                    prev.map((x, j) =>
                                      j === idx ? { ...x, supplier_id: sup.id, supplier_name: sup.name } : x,
                                    ),
                                  );
                                  setProvItemOpenIdx(null);
                                }}
                                style={{
                                  borderRadius: radius.pill,
                                  borderWidth: 1,
                                  borderColor: sel ? colors.brand : colors.border,
                                  backgroundColor: sel ? colors.brand : colors.surface,
                                  paddingHorizontal: 8,
                                  paddingVertical: 4,
                                }}
                              >
                                <Text
                                  style={{
                                    color: sel ? colors.brandContrast : colors.text,
                                    fontSize: 11,
                                    fontWeight: '700',
                                  }}
                                >
                                  {sel ? '✓ ' : ''}🏭 {sup.name}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                      </View>
                    </View>
                  ) : null}
                </Card>
              );
            })}

            <TouchableOpacity
              onPress={() =>
                setDraftItems((prev) => [
                  ...prev,
                  {
                    description: '',
                    qtyTxt: '1',
                    unit: 'UND',
                    priceTxt: '',
                    exento: false,
                    item_id: null,
                    image_url: null,
                    supplier_id: c.supplier_id ?? null,
                    supplier_name: supplierObj?.name ?? null,
                    metodo_pago: null,
                  },
                ])
              }
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center', marginTop: 4 }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>＋ Agregar nuevo ítem</Text>
            </TouchableOpacity>

            <Card style={{ marginTop: spacing.sm }}>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                Motivo de la modificación (opcional · queda en Histórico)
              </Text>
              <TextInput
                value={motivoItems}
                onChangeText={setMotivoItems}
                placeholder="Ej. Ajuste de cantidad real despachada por el proveedor…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setItemsOpen(false)}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoItems}
                onPress={() => void guardarModificarItems()}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', opacity: guardandoItems ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {guardandoItems ? 'Guardando…' : 'Guardar cambios de ítems'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── MODAL: REGISTRAR ABONO ────────────────────────────────────────────── */}
      <Modal visible={abonoOpen} animationType="slide" onRequestClose={() => setAbonoOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>💵 Registrar abono · {c.code}</SectionTitle>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
                Proveedor: <Text style={{ color: colors.text, fontWeight: '800' }}>{supplierName}</Text> · Disponible por abonar:{' '}
                <Text style={{ color: colors.brandText, fontWeight: '800' }}>{usd(topeAbonable)}</Text>
              </Text>

              {planActual && planActual.partes.length > 0 ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>¿A qué parte del plan de pago corresponde?</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {planActual.partes.map((p, idx) => {
                      const on = abParteId === p.id;
                      const rest = Math.max(0, Math.round((p.monto_usd - (estadosPlan[idx]?.abonadoUsd ?? 0)) * 100) / 100);
                      return (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => {
                            setAbParteId(on ? null : p.id);
                            if (!on && rest > 0) setAbMonto(String(rest));
                          }}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                            {idx + 1}) {tituloParte(p)} ({usd(rest)})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Monto del abono (US$ · acepta coma o punto)</Text>
              <TextInput
                value={abMonto}
                onChangeText={setAbMonto}
                keyboardType="decimal-pad"
                placeholder="0,00"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginBottom: spacing.sm }}
              />

              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Fecha del abono</Text>
              <DateField value={abFecha} onChange={setAbFecha} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Método de pago</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                {METODOS_ABONO.map((m) => {
                  const on = abMetodo.toUpperCase() === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setAbMetodo(on ? '' : m)}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Referencia (opcional)</Text>
              <TextInput
                value={abRef}
                onChangeText={setAbRef}
                placeholder="Nº de referencia…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />

              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.md }}>
                <TouchableOpacity
                  disabled={subiendoAbComp}
                  onPress={() => void subirSoporteAbono('camara')}
                  style={{ flexGrow: 1, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoAbComp ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>📷 Foto soporte (Cámara)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subiendoAbComp}
                  onPress={() => void subirSoporteAbono('archivo')}
                  style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: subiendoAbComp ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>📎 Galería / PDF soporte</Text>
                </TouchableOpacity>
              </View>
              {abCompUrl ? (
                <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700', marginTop: 6 }}>
                  ✅ Soporte adjuntado al abono.
                </Text>
              ) : null}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setAbonoOpen(false)}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoAbono || subiendoAbComp}
                onPress={() => void guardarAbono()}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', opacity: guardandoAbono ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {guardandoAbono ? 'Guardando…' : 'Registrar abono'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── MODAL: ANULAR COMPRA (SIN DELETE) ─────────────────────────────────── */}
      <Modal visible={anularOpen} transparent animationType="fade" onRequestClose={() => setAnularOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.danger, gap: spacing.sm }}>
            <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 16 }}>
              ⛔ Anular compra {c.code}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              La compra NO se borra: queda en el historial como ANULADA, revierte automáticamente su impacto en Inventario y anula su cuenta en Por Pagar para no duplicar ni dejar gastos.
            </Text>
            <TextInput
              value={motivoAnular}
              onChangeText={setMotivoAnular}
              placeholder="Escribe el motivo obligatorio de anulación…"
              placeholderTextColor={colors.muted}
              multiline
              style={{ minHeight: 72, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setAnularOpen(false)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={anulando}
                onPress={() => void confirmarAnulacion()}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.danger, opacity: anulando ? 0.6 : 1 }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                  {anulando ? 'Anulando…' : '⛔ Confirmar anulación'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── MODAL: CONFIGURAR MÉTODOS, CONDICIONES Y DATOS BANCARIOS DE PAGO ── */}
      <Modal visible={pagoModalOpen} animationType="slide" onRequestClose={() => setPagoModalOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>💳 Configurar Métodos y Datos de Pago · {c.code}</SectionTitle>
            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 14 }}>
                {etiquetaProveedoresCompra}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                A pagar total: {usd(desgloseContado.totalAPagarUsd)}
                {desgloseContado.totalAPagarBs > 0 ? ` · ${fmtBs(desgloseContado.totalAPagarBs)}` : ''}
              </Text>
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginBottom: 4 }}>
                1. Método(s) de Pago, Tasa y Condiciones de esta compra
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {CONDICIONES_PAGO_CHIPS.map((chipLabel) => {
                  const activo = pmCondiciones.toUpperCase().includes(chipLabel.toUpperCase());
                  return (
                    <TouchableOpacity
                      key={chipLabel}
                      onPress={() => setPmCondiciones(toggleChipCondicionPago(pmCondiciones, chipLabel))}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: activo ? colors.brand : colors.border,
                        backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 5,
                      }}
                    >
                      <Text
                        style={{
                          color: activo ? colors.brandContrast : colors.text,
                          fontWeight: '700',
                          fontSize: 11.5,
                        }}
                      >
                        {activo ? `✓ ${chipLabel}` : chipLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={pmCondiciones}
                onChangeText={setPmCondiciones}
                placeholder="Ej. CONTADO · TRANSFERENCIA BANCARIA · TASA BCV…"
                placeholderTextColor={colors.muted}
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  color: colors.text,
                }}
              />
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>
                📝 Nota / Instrucción de pago de la compra (opcional)
              </Text>
              <TextInput
                value={pmNotaCompra}
                onChangeText={setPmNotaCompra}
                multiline
                placeholder="Observación o instrucción para Tesorería…"
                placeholderTextColor={colors.muted}
                style={{
                  minHeight: 54,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  color: colors.text,
                  textAlignVertical: 'top',
                }}
              />
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '900', marginBottom: 4 }}>
                2. Coordenadas Bancarias y Métodos del Proveedor
              </Text>
              {variosProveedores ? (
                <View style={{ marginBottom: 8, gap: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    Selecciona cuál de los {desgloseContado.grupos.length} proveedores deseas configurar:
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {desgloseContado.grupos.map((g, gi) => {
                      const sel = pmSupClave === g.clave;
                      return (
                        <TouchableOpacity
                          key={`sel-prov-pm-${g.clave}`}
                          onPress={() => cargarCamposProveedorEnModal(g)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1.5,
                            borderColor: sel ? colors.brand : colors.border,
                            backgroundColor: sel ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                          }}
                        >
                          <Text
                            style={{
                              color: sel ? colors.brandContrast : colors.text,
                              fontWeight: '800',
                              fontSize: 11.5,
                            }}
                          >
                            {sel ? '✓ ' : ''}{gi + 1}) 🏭 {g.proveedor} (${money(g.totalUsd)})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 8 }}>
                Editando ficha de: <Text style={{ color: colors.text, fontWeight: '800' }}>{pmSupNombre || supplierName}</Text>. Lo que guardes aquí queda disponible para todas sus compras y mensajes de pago.
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                <View style={{ flex: 1, minWidth: 140 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>🪪 RIF / Cédula</Text>
                  <TextInput
                    value={pmSupRif}
                    onChangeText={(t) => setPmSupRif(t.toUpperCase())}
                    placeholder="J-50123456-7"
                    placeholderTextColor={colors.muted}
                    style={{
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      padding: spacing.xs + 2,
                      color: colors.text,
                    }}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 140 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>📞 Teléfono</Text>
                  <TextInput
                    value={pmSupPhone}
                    onChangeText={setPmSupPhone}
                    placeholder="0414-1234567"
                    placeholderTextColor={colors.muted}
                    style={{
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      padding: spacing.xs + 2,
                      color: colors.text,
                    }}
                  />
                </View>
              </View>

              {/* Transferencia Bancaria */}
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
                      placeholder="Ej. Banesco, BNC, Mercantil…"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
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
                              paddingVertical: 7,
                              alignItems: 'center',
                            }}
                          >
                            <Text
                              style={{
                                color: on ? colors.brandContrast : colors.text,
                                fontWeight: '800',
                                fontSize: 11.5,
                              }}
                            >
                              {tc}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Número de cuenta (20 dígitos)</Text>
                <TextInput
                  value={pmAccountNumber}
                  onChangeText={(t) => setPmAccountNumber(t.replace(/[^0-9]/g, ''))}
                  keyboardType="numeric"
                  maxLength={20}
                  placeholder="01340000000000000000"
                  placeholderTextColor={colors.muted}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.xs + 2,
                    color: colors.text,
                  }}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <View style={{ flex: 1.4, minWidth: 150 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Titular de la cuenta</Text>
                    <TextInput
                      value={pmAccountHolder}
                      onChangeText={setPmAccountHolder}
                      placeholder="Nombre o Razón social"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>CI / RIF del titular</Text>
                    <TextInput
                      value={pmAccountIdDoc}
                      onChangeText={(t) => setPmAccountIdDoc(t.toUpperCase())}
                      placeholder="J-12345678-9"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
                    />
                  </View>
                </View>
              </View>

              {/* Pago Móvil */}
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
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Banco</Text>
                    <TextInput
                      value={pmPagoMovilBank}
                      onChangeText={setPmPagoMovilBank}
                      placeholder="Banesco (0134)"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Teléfono</Text>
                    <TextInput
                      value={pmPagoMovilPhone}
                      onChangeText={setPmPagoMovilPhone}
                      keyboardType="phone-pad"
                      placeholder="04141234567"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>C.I. / RIF</Text>
                    <TextInput
                      value={pmPagoMovilId}
                      onChangeText={(t) => setPmPagoMovilId(t.toUpperCase())}
                      placeholder="V-12345678"
                      placeholderTextColor={colors.muted}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.xs + 2,
                        color: colors.text,
                      }}
                    />
                  </View>
                </View>
              </View>

              {/* Binance / Zelle / Notas + Captura QR */}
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
                  🪙 Binance / USDT / Zelle / Otros datos y QR
                </Text>
                <TextInput
                  value={pmBinanceId}
                  onChangeText={setPmBinanceId}
                  autoCapitalize="none"
                  placeholder="Binance ID, correo Zelle o wallet USDT…"
                  placeholderTextColor={colors.muted}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.xs + 2,
                    color: colors.text,
                  }}
                />
                <TextInput
                  value={pmPaymentNotes}
                  onChangeText={setPmPaymentNotes}
                  placeholder="Notas adicionales de pago del proveedor…"
                  placeholderTextColor={colors.muted}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.xs + 2,
                    color: colors.text,
                  }}
                />

                {pmCapturaUrl ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      padding: 6,
                      borderRadius: radius.sm,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Image
                      source={{ uri: pmCapturaUrl }}
                      style={{ width: 44, height: 44, borderRadius: 6, backgroundColor: '#000' }}
                      resizeMode="cover"
                    />
                    <TouchableOpacity onPress={() => Linking.openURL(pmCapturaUrl)} style={{ flex: 1 }}>
                      <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                        📸 {pmCapturaName || 'Captura / QR de pago'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setPmCapturaUrl(null);
                        setPmCapturaName(null);
                      }}
                    >
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>✕ Quitar</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <TouchableOpacity
                    disabled={pmSubiendoCaptura}
                    onPress={() => void subirCapturaPagoProvContado('camara')}
                    style={{
                      flexGrow: 1,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.brand,
                      borderRadius: radius.md,
                      paddingVertical: 7,
                      alignItems: 'center',
                      opacity: pmSubiendoCaptura ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                      {pmSubiendoCaptura ? 'Subiendo…' : '📷 Tomar Foto QR / Datos'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={pmSubiendoCaptura}
                    onPress={() => void subirCapturaPagoProvContado('archivo')}
                    style={{
                      flexGrow: 1,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.brand,
                      borderRadius: radius.md,
                      paddingVertical: 7,
                      alignItems: 'center',
                      opacity: pmSubiendoCaptura ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                      {pmSubiendoCaptura ? 'Subiendo…' : '📎 Galería / Captura QR'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setPagoModalOpen(false)}
                style={{
                  flex: 1,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={pmGuardando || pmSubiendoCaptura}
                onPress={() => void guardarEditorDatosPagoContado()}
                style={{
                  flex: 1,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  alignItems: 'center',
                  opacity: pmGuardando ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {pmGuardando ? 'Guardando…' : 'Guardar métodos y datos'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── MODALES COMPARTIDOS CON POR PAGAR (montados al final para ganar zIndex en web) ── */}
      <PlanPagoModal
        visible={planOpen}
        titulo={`${c.code || 'Compra'} · ${etiquetaProveedoresCompra}`}
        totalUsd={totalUsd}
        alicuotaIva={alicuotaNum}
        planInicial={planActual}
        tasaBcv={tasaBcv}
        onGuardar={guardarPlan}
        onClose={() => setPlanOpen(false)}
      />

      <MensajeCuentaModal
        visible={mensajeOpen}
        datos={[datosMensaje]}
        usuarioId={uid}
        modoInicial="ficha"
        empresaTexto={companyName(c.company_id)}
        usarTasaDeEseDiaInicial={usarTasaDiaCompraMsg}
        onToggleTasaDeEseDia={setUsarTasaDiaCompraMsg}
        onClose={() => setMensajeOpen(false)}
        copiar={async (texto, msg) => {
          const ok = await copiarPortapapeles(texto);
          if (ok) toast.success(msg || 'Mensaje copiado al portapapeles.');
          else if (Platform.OS !== 'web') toast.info('Usa el botón de WhatsApp o PDF para compartir.');
          else toast.error('No se pudo copiar automáticamente.');
        }}
      />
      <VisorDocumentoModal doc={visorDoc} onClose={() => setVisorDoc(null)} />
    </View>
  );
}
