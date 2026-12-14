import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { Screen, Card, SectionTitle } from '../ui';
import { DateField } from '../DateField';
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
  extraerComprobanteAbono,
  inyectarComprobanteEnAbonoNota,
  extraerFacturaCuenta,
  inyectarFacturaEnCuentaNota,
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  extraerRevisionContadoCxp,
  inyectarRevisionContadoCxpEnNota,
  inyectarCondicionesPagoEnNota,
  extraerCondicionesPago,
  type ArchivoSoporte,
} from '../../lib/cuentasPago';
import {
  extraerSinFacturaJustificada,
  aplicarSinFacturaJustificadaEnNota,
  quitarSinFacturaJustificadaEnNota,
  validarMotivoSinFactura,
} from '../../lib/cuentasFactura';
import { limpiarNotasUsuario } from '../../lib/proveedorPago';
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
  normalizarRenglonCompraContado,
  calcularResumenCompraContado,
  calcularDeltasSalidaInmediataContado,
  construirMotivoSalidaContado,
  inyectarAnulacionContadoEnNota,
  extraerAnulacionContado,
  resolverEstadoLiquidacionContado,
  purchaseLinesARequirementLines,
} from '../../lib/comprasDirectas';
import type {
  AuditLog,
  Company,
  Cuenta,
  CuentaAbono,
  DirectPurchase,
  InventoryLevel,
  Machinery,
  PurchaseLine,
  Supplier,
  Vehicle,
} from '../../types/database';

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
  return false;
}

export interface CompraContadoAccionesBlockProps {
  compra: DirectPurchase;
  cuentaEspejo: Cuenta | null;
  abonosCuenta: CuentaAbono[];
  canWrite: boolean;
  puedeAprobarPagos: boolean;
  aprobadoresLabel: string;
  tasaBcv: number | null;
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
}

export function CompraContadoAccionesBlock({
  compra: c,
  cuentaEspejo: ctaProp,
  abonosCuenta,
  canWrite,
  puedeAprobarPagos,
  aprobadoresLabel,
  tasaBcv,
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

  const alicuotaNum = Number(c.alicuota_iva ?? ctaProp?.alicuota_iva ?? 0) || 0;
  const totalUsd = estadoLiq.totalUsd;
  const { base: baseUsd, iva: ivaUsd } = baseEIva(totalUsd, alicuotaNum);
  const tasaCompra = Number(metaCard?.tasaBcv) > 0 ? Number(metaCard?.tasaBcv) : (Number(tasaBcv) > 0 ? Number(tasaBcv) : 0);
  const totalBsEfectivo =
    metaCard?.moneda === 'VES' && Number(metaCard?.totalBs) > 0
      ? Number(metaCard.totalBs)
      : tasaCompra > 0
        ? bsFromUsd(totalUsd, tasaCompra)
        : 0;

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

  // 📋 Plan de Pago
  const planActual = useMemo<PlanPago | null>(() => {
    if (!PLAN_PAGO_ACTIVO || !ctaProp) return null;
    return normalizarPlan(ctaProp.plan_pago);
  }, [ctaProp]);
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
        revisadoPor: autorActual,
        revisadoPorId: uid,
        fecha: ahora,
        observacion: `Compra de contado ${c.code || ''}`.trim(),
      }) || notaCta;
    notaCta =
      inyectarAprobacionCxpEnNota(notaCta, {
        estado: yaApr ? 'aprobado' : 'pendiente',
        aprobadoPor: autorActual,
        aprobadoPorId: uid,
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
    onRefrescarTodo();
  };

  // ── 1. Modal: Plan de Pago ───────────────────────────────────────────────────
  const [planOpen, setPlanOpen] = useState(false);

  const guardarPlan = async (nuevoPlan: PlanPago | null): Promise<boolean> => {
    const cta = await asegurarCuentaEspejo(estaAbierta ? 'pendiente' : 'pagada');
    if (!cta) return false;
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
    const notaCta = anexarEventoHistorial(cta.nota, ev);
    const notaCd = anexarEventoHistorial(c.note, ev);

    const { data, error } = await supabase
      .from('cuentas')
      .update({ plan_pago: valor, nota: notaCta, updated_at: ahora })
      .eq('id', cta.id)
      .select('id');
    if (error) {
      toast.error(error.message);
      return false;
    }
    if (!data || data.length === 0) {
      toast.error('No tienes permiso para guardar el plan de pago en Cuentas.');
      return false;
    }
    await supabase.from('direct_purchases').update({ note: notaCd }).eq('id', c.id);
    toast.success(nuevoPlan ? '📋 Plan de pago guardado.' : 'Plan de pago quitado.');
    refrescar();
    return true;
  };

  // ── 2A. Modal: Subir Factura(s) ──────────────────────────────────────────────
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [facArchivos, setFacArchivos] = useState<ArchivoSoporte[]>([]);
  const [facNumero, setFacNumero] = useState('');
  const [facFecha, setFacFecha] = useState(hoy);
  const [subiendoFac, setSubiendoFac] = useState(false);
  const [guardandoFac, setGuardandoFac] = useState(false);

  const abrirModalFactura = () => {
    setFacArchivos(listaFacturas);
    setFacNumero(facInfo?.numero || c.code || '');
    setFacFecha(facInfo?.fecha || (c.created_at || hoy).slice(0, 10));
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
      };
      const evFac = {
        tipo: 'factura_adjuntada' as const,
        fecha: ahora,
        usuarioNombre: autorActual,
        usuarioId: uid,
        origen: 'por_pagar' as const,
        titulo: `🧾 Factura adjuntada (${facArchivos.length} archivo${facArchivos.length > 1 ? 's' : ''})`,
        detalle: `Nº: ${payloadFac.numero} · Proveedor: ${supplierName}`,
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
  };
  const [itemsOpen, setItemsOpen] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftItemContado[]>([]);
  const [motivoItems, setMotivoItems] = useState('');
  const [busqCatIdx, setBusqCatIdx] = useState<number | null>(null);
  const [guardandoItems, setGuardandoItems] = useState(false);

  const esMonedaVes = useMemo(
    () =>
      metaCard?.moneda === 'VES' ||
      (c.items || []).some((l) => l.currency === 'VES' || (Number(l.price_bs) || 0) > 0),
    [metaCard, c.items],
  );

  const abrirModificarItems = () => {
    const iniciales: DraftItemContado[] = (c.items || []).map((l) => {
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
      };
    });
    setDraftItems(
      iniciales.length > 0
        ? iniciales
        : [{ description: '', qtyTxt: '1', unit: 'UND', priceTxt: '', exento: false, item_id: null, image_url: null }],
    );
    setMotivoItems('');
    setBusqCatIdx(null);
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
            totalBs: esMonedaVes && resMontos.totalBs > 0 ? resMontos.totalBs : metaCard.totalBs,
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

      // Reconciliar salida inmediata de inventario si aplica (100% aditivo sin DELETE)
      if (metaCard?.salidaInmediata) {
        const [{ data: invItems }, { data: prevMovs }] = await Promise.all([
          supabase.from('inventory_items').select('id, name'),
          supabase
            .from('inventory_movements')
            .select('id, item_id, kind, qty')
            .ilike('reason', `%[SALIDA_CONTADO_ID:${c.id}]%`),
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
        const deltas = calcularDeltasSalidaInmediataContado(
          deseados,
          true,
          (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
        );
        if (deltas.length > 0) {
          let filasMov: Record<string, unknown>[] = deltas.map((d) => ({
            item_id: d.item_id,
            kind: d.kind,
            qty: d.qty,
            unit_cost: d.unit_cost,
            reason: construirMotivoSalidaContado({
              cdId: c.id,
              code: c.code,
              equipoLabel: equipoDestinoLbl,
              frente: metaCard?.frente,
              autorizadoPor: metaCard?.autorizadoPor,
              pagadoPor: metaCard?.pagadoPor,
              esReverso: d.esReverso,
            }),
            company_id: c.company_id || null,
            machinery_id: d.esReverso ? null : (c.machinery_id ?? null),
            vehicle_id: d.esReverso ? null : (c.vehicle_id ?? null),
            created_by: uid,
          }));
          let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
          for (const paso of PASOS_MOV_SIN_MIGRACION) {
            if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
            filasMov = quitarCols(filasMov, paso.columnas);
            resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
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
        notaCta = anexarEventoHistorial(notaCta, evItems);
        await supabase
          .from('cuentas')
          .update({
            monto: resMontos.totalUsd,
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
      const porNombre = String(apEspejo?.aprobadoPor || revEspejo?.revisadoPor || '').trim();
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
            fechaTexto: fmtFechaAprobacionLegible(apEspejo?.fecha || revEspejo?.fecha),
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
          contraparte: supplierName,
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
        `Recibo de pago ${c.code || ''} ${supplierName} ${fmtFecha(hoy)}`.trim(),
      );
    } catch (e: unknown) {
      toast.error('No se pudo generar el recibo: ' + (e instanceof Error ? e.message : String(e)));
    }
  };

  // ── 3C. Modal: Mensaje / PDF de Pago ─────────────────────────────────────────
  const [mensajeOpen, setMensajeOpen] = useState(false);
  const [usarTasaDiaCompraMsg, setUsarTasaDiaCompraMsg] = useState(esMonedaVes);

  const datosMensaje = useMemo<DatosMensajeCuenta>(() => {
    const instruccionesProv = limpiarNotasUsuario(supplierObj?.payment_notes) || supplierObj?.notas || null;
    const bancoObj = supplierObj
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
    const tieneBanco = Boolean(
      bancoObj &&
        (bancoObj.banco ||
          bancoObj.numeroCuenta ||
          bancoObj.pagoMovilTelefono ||
          bancoObj.binanceId ||
          bancoObj.instruccionesPago),
    );
    const tasaHoy = Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;
    const tasaDia = Number(metaCard?.tasaBcv) > 0 ? Number(metaCard?.tasaBcv) : tasaHoy;
    const bsEseDia =
      esMonedaVes && Number(metaCard?.totalBs) > 0
        ? Number(metaCard?.totalBs)
        : tasaDia > 0
          ? bsFromUsd(totalUsd, tasaDia)
          : null;
    const bsHoy = tasaHoy > 0 ? bsFromUsd(totalUsd, tasaHoy) : bsEseDia;
    const factorSaldo = totalUsd > 0 ? estadoLiq.saldoUsd / totalUsd : 0;
    const saldoBsDia = bsEseDia != null ? Math.round(bsEseDia * factorSaldo * 100) / 100 : null;
    const saldoBsHoy = bsHoy != null ? Math.round(bsHoy * factorSaldo * 100) / 100 : null;

    const usarDia = usarTasaDiaCompraMsg && bsEseDia != null;
    const itemsDesc = (c.items || [])
      .map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim())
      .join(', ');
    const solicitaPartes = [
      metaCard?.pagadoPor ? `Pagó/Solicitó: ${metaCard.pagadoPor}` : null,
      equipoDestinoLbl,
      metaCard?.frente ? `Frente ${metaCard.frente}` : null,
    ].filter(Boolean);

    const porNombre = String(apEspejo?.aprobadoPor || revEspejo?.revisadoPor || '').trim();
    const fRes = revisadaChely ? (resolverFirmanteCompra(porNombre) ?? FIRMA_CHELY_INFO) : null;
    const aprobEstadoMsg: DatosMensajeCuenta['aprobacionEstado'] =
      estadoLiq.situacion === 'pagada'
        ? 'pagada'
        : revisadaChely
          ? 'esperando_pago'
          : 'no_aplica';

    return {
      id: ctaProp?.id || c.id,
      orden: c.code || 'CONTADO',
      prioridad: 'alta',
      proveedor: supplierName,
      detalle: itemsDesc || ctaProp?.concepto || 'Compra de contado / urgente',
      nota: limpiarNotaFotoProducto(c.note) || null,
      solicita: solicitaPartes.length > 0 ? solicitaPartes.join(' · ') : null,
      analista: null,
      autorizo: metaCard?.autorizadoPor || porNombre || null,
      condiciones: extraerCondicionesPago(c.note) || 'CONTADO / URGENTE',
      totalUsd,
      saldoUsd: estadoLiq.saldoUsd,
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
      banco: tieneBanco ? bancoObj : null,
      empresa: companyName(c.company_id),
      fecha: (c.created_at || hoy).slice(0, 10),
      fechaAprobacion: fmtFechaAprobacionLegible(apEspejo?.fecha || revEspejo?.fecha),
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
            fechaTexto: fmtFechaAprobacionLegible(apEspejo?.fecha || revEspejo?.fecha),
            flip: fRes.flip,
          }
        : null,
      plan: planActual
        ? { partes: planActual.partes, alicuotaIva: alicuotaNum, estados: estadosPlan }
        : null,
    };
  }, [
    c,
    ctaProp,
    supplierObj,
    supplierName,
    tasaBcv,
    metaCard,
    esMonedaVes,
    totalUsd,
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

      // 1. Si tenía movimientos de salida inmediata, revertirlos aditivamente antes de vaciar la entrada
      const { data: prevMovs } = await supabase
        .from('inventory_movements')
        .select('id, item_id, kind, qty')
        .ilike('reason', `%[SALIDA_CONTADO_ID:${c.id}]%`);
      const deltasRev = calcularDeltasSalidaInmediataContado(
        [],
        false,
        (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
      );
      if (deltasRev.length > 0) {
        let filasMov: Record<string, unknown>[] = deltasRev.map((d) => ({
          item_id: d.item_id,
          kind: d.kind,
          qty: d.qty,
          unit_cost: null,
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
                · Tasa BCV: <Text style={{ color: colors.text, fontWeight: '700' }}>Bs. {tasaCompra.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/$</Text>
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
              onPress={() => (idx === 0 && c.factura_url === f.url ? onVerFactura() : Linking.openURL(f.url))}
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
              onPress={() => (idx === 0 ? onVerComprobante() : Linking.openURL(p.url))}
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
                      onPress={() => Linking.openURL(abComp.url!)}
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
                      <TouchableOpacity onPress={() => Linking.openURL(a.url)} style={{ flex: 1 }}>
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
                      <TouchableOpacity onPress={() => Linking.openURL(a.url)} style={{ flex: 1 }}>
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

                  <TouchableOpacity
                    onPress={() =>
                      setDraftItems((prev) => prev.map((x, j) => (j === idx ? { ...x, exento: !x.exento } : x)))
                    }
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}
                  >
                    <Text style={{ fontSize: 14 }}>{it.exento ? '☑️' : '⬜'}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>Exento de IVA</Text>
                  </TouchableOpacity>
                </Card>
              );
            })}

            <TouchableOpacity
              onPress={() =>
                setDraftItems((prev) => [
                  ...prev,
                  { description: '', qtyTxt: '1', unit: 'UND', priceTxt: '', exento: false, item_id: null, image_url: null },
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

      {/* ── MODALES COMPARTIDOS CON POR PAGAR (montados al final para ganar zIndex en web) ── */}
      <PlanPagoModal
        visible={planOpen}
        titulo={`${c.code || 'Compra'} · ${supplierName}`}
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
    </View>
  );
}
