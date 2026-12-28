// ============================================================================
// 🧰 SERVICIOS Y MANO DE OBRA — Submódulo de Compras conectado con Por Pagar
// ============================================================================
// Permite registrar mano de obra y servicios mecánicos de:
//   - 🚜 Maquinaria pesada y camiones (siempre con Código + PLACA + Serial)
//   - 🚗 Carros, camionetas y motos (siempre con Nombre + PLACA, y alta rápida)
//   - 🧱 Obras civiles / obreros de construcción (Área / Frente / Obra)
//
// Cada renglón separa Mano de Obra vs. Repuesto/Insumo, etiqueta el sistema
// intervenido (Motor, Caja, Cajetín, Cámaras, Inyectores, Filtros…), descuenta
// opcionalmente stock de almacén y sincroniza de forma idempotente (sin duplicar
// al editar) con Cuentas por Pagar (`public.cuentas`), mostrando en vivo el
// estado de pago (Pendiente / Abonado / Pagado).
// ============================================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Image, Linking, Platform } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, Loading, ExpandableCard, AccordionGroup } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { IslrDesgloseCard, IslrRetencionField } from '../components/IslrRetencionField';
import {
  CONCEPTO_ISLR_SERVICIO_DEFAULT,
  ISLR_PCT_SERVICIO_DEFAULT,
  aplicarIslrEnNota,
  estaIslrDesactivadoEnNota,
  leerIslrDeNota,
  limpiarTagIslrDeNota,
  resolverDesgloseIslrCuenta,
  resolverIslrEfectivoEnCadena,
} from '../lib/islrRetencion';
import { supabase } from '../lib/supabase';
import { subscribeRealtime } from '../lib/realtimeBus';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';
import { useConfirm } from '../components/ConfirmProvider';
import { useTable } from '../hooks/useTable';
import {
  Company,
  Cuenta,
  CuentaAbono,
  DestinoServicio,
  ServicioItem,
  ServicioRecord,
  ServiceCategory,
  ServiceKind,
  Supplier,
  TipoGastoServicio,
  Vehicle,
} from '../types/database';
import { generalCompanies } from '../lib/companies';
import { SupplierListPicker } from '../components/SelectoresComprasList';
import { pickAndUploadDocFile, pickAndUploadDocFiles, takeAndUploadDocPhoto } from '../lib/photo';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { cmpText, norm, onlyDecimal } from '../lib/text';
import { leerNumero, textoDeCampo } from '../lib/numeros';
import { caracasParts } from '../lib/jornada';
import {
  CONDICIONES_PAGO_CHIPS,
  detectarDiasCreditoChip,
  toggleChipCondicionPago,
  extraerCondicionesPago,
  limpiarCondicionesPagoDeNota,
  inyectarCondicionesPagoEnNota,
  extraerIvaCuenta,
  inyectarIvaEnCuentaNota,
  inyectarFacturaEnCuentaNota,
  extraerAprobacionCxp,
  type ArchivoSoporte,
  type FacturaData,
} from '../lib/cuentasPago';
import { fmtFechaAprobacionLegible, inyectarEmpresaEnNota } from '../lib/cuentasEmpresa';
import { FIRMA_CHELY_INFO, resolverFirmanteCompra } from '../lib/requerimiento';
import { empaquetarFormatosEnObservaciones, limpiarObservacionesFormatos } from '../lib/formatosAdjuntos';
import {
  construirIndiceFacturasServicios,
  contarServiciosPorFactura,
  extraerBloquesRawFormatosAdjuntos,
  extraerFacturasPropiasDeServicio,
  type FacturaServicioDoc,
  type FiltroFacturaServicio,
} from '../lib/serviciosFacturas';
import { ComprasViewToggle, useComprasVista } from '../components/compras/ComprasViewToggle';
import { PlanPagoModal } from '../components/PlanPagoModal';
import { MensajeCuentaModal } from '../components/MensajeCuentaModal';
import { DatosMensajeCuenta } from '../lib/cuentaMensaje';
import { lastStoredRate } from '../lib/bcv';
import { PLAN_PAGO_ACTIVO, PlanPago, normalizarPlan, lineaParte } from '../lib/planPago';
import { ComprasListaTable } from '../components/compras/ComprasListaTable';
import { exportPdf, pdfDocument } from '../lib/pdf';
import {
  CSS_ORDEN_SERVICIO,
  desglosarTotalesServicio,
  esOrigenOperaciones,
  esPendienteRevisionCompras,
  estadoFlujoEfectivo,
  etiquetaBadgeFlujoServicio,
  generarCuerpoHtmlOrdenServicio,
  puedeAprobarServiciosAPorPagar,
  puedeOperacionesEditarServicio,
  puedeSincronizarServicioACxp,
  type ModoServiciosTab,
} from '../lib/serviciosFlujo';
import { ComprasDetalleModal } from '../components/compras/ComprasDetalleModal';
import { OrdenVistaItem, construirFilasLista } from '../lib/comprasVista';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  construirConceptoCxpDeServicio,
  construirDesgloseEquiposDeServicio,
  cuentaEsDeServicio,
  DESTINOS_SERVICIO,
  etiquetaMaquinariaConPlaca,
  etiquetaObraDestino,
  etiquetaVehiculoConPlaca,
  placaVisible,
  SISTEMAS_INTERVENCION,
} from '../lib/serviciosManoObra';

const usd = (n: number) =>
  `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
const parseNum = leerNumero;
const todayISO = () => caracasParts(new Date()).iso;
const itemsSubtotal = (items: ServicioItem[]) =>
  Math.round((items || []).reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0) * 100) / 100;

type Mach = {
  id: string;
  code: string;
  plate: string | null;
  serial: string | null;
  identifier: string | null;
  marca: string | null;
  modelo: string | null;
  tipo: string | null;
  clasificacion: string | null;
  encargado: string | null;
  company_id: string | null;
  company?: { name: string } | null;
};
type Inv = { id: string; name: string; unit: string | null };

const BLANK: ServicioItem = {
  categoria: 'MANTENIMIENTO DE MAQUINARIA',
  tipo: 'MANO DE OBRA MECANICA',
  destino_tipo: 'maquinaria',
  machinery_id: null,
  vehicle_id: null,
  area_obra: null,
  placa: null,
  sistema: 'MOTOR',
  tipo_gasto: 'mano_obra',
  machine_label: '',
  qty: 1,
  price: 0,
  usa_inventario: false,
  item_id: null,
  item_name: '',
  detalle: '',
};

const AREAS_OBRA_SUGERIDAS = [
  'BASE GENERAL',
  'TALLER MECÁNICO',
  'COCINA / COMEDOR',
  'CABAÑAS',
  'GALPÓN / ALMACÉN',
  'CARBOZULIA',
  'FRENTE DE OBRA',
];

const TIPOS_VEHICULO_RAPIDOS = ['MOTO', 'CARRO', 'CAMIONETA', 'CAMIÓN'];

function masDiasISO(iso: string, n: number): string {
  const [y, m, d] = (iso || todayISO()).split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + n);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

function limpiarTagsInternosNotaSrv(nota?: string | null): string {
  return limpiarTagIslrDeNota(limpiarObservacionesFormatos(limpiarCondicionesPagoDeNota(String(nota ?? ''))))
    .replace(/\[IVA_CUENTA:[^\]]*\]/gi, '')
    .replace(/\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):[^\]]*\]/gi, '')
    .trim();
}

const SIN_PERMISO_CXP =
  'El servicio se guardó, pero tu usuario no tiene permiso de escritura en Cuentas por Pagar. Pide a Administración/Pagos que pulse «💸 Enviar a Por Pagar» en la tarjeta del servicio.';

export function ServiciosTab({
  canWrite,
  onGoToAires,
  onOpenInteligenciaFlota,
  modo = 'compras',
}: {
  canWrite: boolean;
  onGoToAires?: () => void;
  onOpenInteligenciaFlota?: () => void;
  modo?: ModoServiciosTab;
}) {
  const { colors } = useTheme();
  const { session, fullName, role, moduleLevel } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const esOperaciones = modo === 'operaciones';
  const puedeAprobarCxp = !esOperaciones && puedeAprobarServiciosAPorPagar(role === 'admin', moduleLevel('compras'));
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [syncingCxpId, setSyncingCxpId] = useState<string | null>(null);
  const [flujoModal, setFlujoModal] = useState<{ srv: ServicioRecord; tipo: 'observar' | 'anular' } | null>(null);
  const [flujoMotivo, setFlujoMotivo] = useState('');
  const [guardandoFlujo, setGuardandoFlujo] = useState(false);
  const [mensajeSrv, setMensajeSrv] = useState<ServicioRecord | null>(null);
  const [tasaBcvSrv, setTasaBcvSrv] = useState<number | null>(null);
  const [modoVista, setModoVista] = useComprasVista('servicios', session?.user?.id, ['actual', 'lista']);
  const [qSrv, setQSrv] = useState('');
  const [filtroRubro, setFiltroRubro] = useState<'todos' | 'pendientes_revision' | 'maquinaria' | 'vehiculo' | 'obra' | 'aires' | 'pendientes_cxp'>('todos');
  const [filtroFacturaSrv, setFiltroFacturaSrv] = useState<FiltroFacturaServicio>('todas');
  const [detalleSrvId, setDetalleSrvId] = useState<string | null>(null);

  const { data: serviciosTbl, loading: loadingTbl, refetch: refetchTbl } = useTable<ServicioRecord>('servicios', {
    orderBy: 'created_at',
    ascending: false,
    realtimeFrom: 'servicios',
    enabled: !esOperaciones,
  });
  const [opServicios, setOpServicios] = useState<ServicioRecord[]>([]);
  const [opCuentas, setOpCuentas] = useState<Cuenta[]>([]);
  const [opAbonos, setOpAbonos] = useState<CuentaAbono[]>([]);
  const [opLoading, setOpLoading] = useState(esOperaciones);
  const [opError, setOpError] = useState<string | null>(null);

  const cargarOperaciones = useCallback(async (silent = false) => {
    if (!esOperaciones) return;
    if (!silent) setOpLoading(true);
    const { data: srvs, error: srvErr } = await supabase
      .from('servicios')
      .select('*')
      .eq('origen_area', 'operaciones')
      .order('created_at', { ascending: false })
      .limit(500);
    if (srvErr) {
      setOpError(srvErr.message);
      setOpLoading(false);
      return;
    }
    const lista = (srvs ?? []) as ServicioRecord[];
    setOpServicios(lista);
    setOpError(null);
    const ids = lista.map((s) => s.id).filter(Boolean);
    if (ids.length > 0) {
      const { data: ctas } = await supabase
        .from('cuentas')
        .select('*')
        .eq('tipo', 'por_pagar')
        .in('servicio_id', ids);
      const ctasList = (ctas ?? []) as Cuenta[];
      setOpCuentas(ctasList);
      const ctaIds = ctasList.map((c) => c.id).filter(Boolean);
      if (ctaIds.length > 0) {
        const { data: abs } = await supabase.from('cuenta_abonos').select('*').in('cuenta_id', ctaIds);
        setOpAbonos((abs ?? []) as CuentaAbono[]);
      } else {
        setOpAbonos([]);
      }
    } else {
      setOpCuentas([]);
      setOpAbonos([]);
    }
    setOpLoading(false);
  }, [esOperaciones]);

  useEffect(() => {
    if (!esOperaciones) return;
    void cargarOperaciones(false);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = subscribeRealtime(['servicios', 'cuentas', 'cuenta_abonos'], () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void cargarOperaciones(true); }, 450);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsub();
    };
  }, [esOperaciones, cargarOperaciones]);

  const serviciosRaw = esOperaciones ? opServicios : serviciosTbl;
  const loading = esOperaciones ? opLoading : loadingTbl;
  const refetch = useCallback(
    () => (esOperaciones ? cargarOperaciones(true) : refetchTbl()),
    [esOperaciones, cargarOperaciones, refetchTbl],
  );
  const servicios = useMemo(
    () =>
      serviciosRaw.filter((s) => {
        if (s.code === 'AC-CATALOG-MASTER') return false;
        if (esOperaciones) return esOrigenOperaciones(s);
        return true;
      }),
    [serviciosRaw, esOperaciones],
  );
  const conteoRevisionCompras = useMemo(
    () => servicios.filter((s) => esPendienteRevisionCompras(s)).length,
    [servicios],
  );
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: suppliers, refetch: refetchSuppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const { data: cats, refetch: refetchCats } = useTable<ServiceCategory>('service_categories', { orderBy: 'name' });
  const { data: kinds, refetch: refetchKinds } = useTable<ServiceKind>('service_kinds', { orderBy: 'name' });
  const { data: machinery } = useTable<Mach>('machinery', {
    select: 'id, code, plate, serial, identifier, marca, modelo, tipo, clasificacion, encargado, company_id, company:company_id(name)',
    orderBy: 'code',
  });
  const { data: vehicles, refetch: refetchVehicles } = useTable<Vehicle>('vehicles', { orderBy: 'plate' });
  const { data: invItems } = useTable<Inv>('inventory_items', { select: 'id, name, unit', orderBy: 'name', enabled: !esOperaciones });
  const { data: cuentasTbl, refetch: refetchCuentasTbl } = useTable<Cuenta>('cuentas', { orderBy: 'created_at', ascending: false, realtimeFrom: 'cuentas', enabled: !esOperaciones });
  const { data: abonosTbl } = useTable<CuentaAbono>('cuenta_abonos', { enabled: !esOperaciones });
  const cuentas = esOperaciones ? opCuentas : cuentasTbl;
  const abonos = esOperaciones ? opAbonos : abonosTbl;
  const refetchCuentas = useCallback(
    () => (esOperaciones ? cargarOperaciones(true) : refetchCuentasTbl()),
    [esOperaciones, cargarOperaciones, refetchCuentasTbl],
  );

  const indiceFacturas = useMemo(
    () => construirIndiceFacturasServicios(servicios, cuentas),
    [servicios, cuentas],
  );

  const abonosPorCuenta = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of abonos) {
      m.set(a.cuenta_id, Math.round(((m.get(a.cuenta_id) || 0) + (Number(a.monto) || 0)) * 100) / 100);
    }
    return m;
  }, [abonos]);

  const buscarCuentaDeServicio = (s: Pick<ServicioRecord, 'id' | 'code'>): Cuenta | null =>
    cuentas.find((c) => cuentaEsDeServicio(c, s)) ?? null;

  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa');
  const supplierName = (id: string | null) => (id ? suppliers.find((s) => s.id === id)?.name ?? '—' : '—');

  const abrirMensajeServicio = async (s: ServicioRecord) => {
    setMensajeSrv(s);
    if (!(Number(tasaBcvSrv) > 0)) {
      try {
        const r = await lastStoredRate();
        if (r?.rate && Number(r.rate) > 0) setTasaBcvSrv(Number(r.rate));
      } catch { /* sin tasa cargada: el mensaje omite Bs o usa la guardada */ }
    }
  };

  const copiarTextoPortapapeles = async (texto: string, msgExito = '📋 Mensaje copiado al portapapeles.') => {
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

  const datosMensajeDeServicio = useMemo<DatosMensajeCuenta | null>(() => {
    if (!mensajeSrv) return null;
    const s = mensajeSrv;
    const cta = buscarCuentaDeServicio(s);
    const sup = s.supplier_id ? suppliers.find((x) => x.id === s.supplier_id) ?? null : null;
    const condSrv = extraerCondicionesPago(s.note) || (cta ? extraerCondicionesPago(cta.nota) : '') || null;
    const notaSrv = limpiarTagsInternosNotaSrv(s.note) || null;
    const apSrv = extraerAprobacionCxp(cta?.nota) ?? extraerAprobacionCxp(s.note);
    const estaAprobada = apSrv?.estado === 'aprobado' && cta?.estado !== 'anulada';
    const abonadoCta = cta ? abonosPorCuenta.get(cta.id) ?? 0 : 0;
    const totalUsd = Number(cta?.monto ?? s.total) || 0;
    const saldoUsd = cta
      ? cta.estado === 'pagada' || cta.estado === 'anulada'
        ? 0
        : Math.max(0, Math.round((totalUsd - abonadoCta) * 100) / 100)
      : totalUsd;
    const tasaHoy = Number(tasaBcvSrv) > 0 ? Number(tasaBcvSrv) : null;
    const islr = resolverDesgloseIslrCuenta({
      nota: cta?.nota ?? s.note,
      montoCuentaUsd: totalUsd,
      alicuotaIva: Number(s.alicuota_iva) || null,
    });
    const objetivo = islr?.activo ? islr.netoTransferirUsd : totalUsd;
    const totalBsHoy = tasaHoy ? Math.round(objetivo * tasaHoy * 100) / 100 : null;
    const saldoBsHoy = tasaHoy ? Math.round(saldoUsd * tasaHoy * 100) / 100 : null;
    const banco = sup
      ? {
          titular: sup.account_holder || null,
          rifTitular: sup.account_id_doc || sup.rif || null,
          banco: sup.bank_name || null,
          numeroCuenta: sup.account_number || null,
          tipoCuenta: sup.account_type || null,
          pagoMovilBanco: sup.pago_movil_bank || null,
          pagoMovilTelefono: sup.pago_movil_phone || null,
          pagoMovilCedulaRif: sup.pago_movil_id || null,
          binanceId: sup.binance_id || null,
          instruccionesPago: sup.payment_notes || sup.notas || null,
        }
      : null;
    const itemsDetalle = (s.items || []).map((l) => {
      const qty = Number(l.qty) || 1;
      const uUsd = Number(l.price) || 0;
      const nombreBase = l.detalle || l.item_name || `${l.sistema || l.categoria}${l.tipo ? ` · ${l.tipo}` : ''}`;
      return {
        name: l.machine_label ? `${nombreBase} (${l.machine_label})` : nombreBase,
        qty,
        unit: l.tipo_gasto === 'repuesto' ? 'und' : 'serv',
        uUsd,
        lineUsd: Math.round(qty * uUsd * 100) / 100,
      };
    });
    const detalleTxt = construirConceptoCxpDeServicio(s.code || 'SRV', s.items || [], s.numero_factura);
    const planCta = normalizarPlan((cta as any)?.plan_pago ?? null);
    return {
      id: cta?.id ?? s.id,
      orden: s.code || 'SRV',
      proveedor: sup?.name || 'Proveedor',
      detalle: detalleTxt || null,
      nota: notaSrv,
      solicita: s.solicitado_por_nombre || null,
      autorizo: estaAprobada ? (apSrv?.aprobadoPor || null) : null,
      condiciones: condSrv,
      totalUsd,
      saldoUsd,
      islr: islr
        ? {
            ...islr,
            netoTransferirBs: tasaHoy ? Math.round(islr.netoTransferirUsd * tasaHoy * 100) / 100 : null,
          }
        : null,
      totalBs: totalBsHoy,
      saldoBs: saldoBsHoy,
      tasaBs: tasaHoy,
      bsFijos: false,
      totalBsHoy,
      saldoBsHoy,
      tasaBsHoy: tasaHoy,
      banco,
      desgloseProveedores: sup
        ? [
            {
              proveedor: sup.name,
              totalUsd,
              totalBs: totalBsHoy ?? undefined,
              pago: condSrv,
              banco,
              items: itemsDetalle,
            },
          ]
        : null,
      empresa: companyName(s.company_id),
      fecha: String(s.service_date || s.created_at || '').slice(0, 10) || null,
      fechaAprobacion: estaAprobada ? fmtFechaAprobacionLegible(apSrv?.fecha ?? null) : null,
      plan: planCta ? { partes: planCta.partes, alicuotaIva: Number(s.alicuota_iva) || null } : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mensajeSrv, cuentas, suppliers, abonosPorCuenta, tasaBcvSrv, companies]);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editingNoteRaw, setEditingNoteRaw] = useState<string | null>(null);
  const [company, setCompany] = useState('');
  const [supplier, setSupplier] = useState('');
  const [serviceDate, setServiceDate] = useState(todayISO());
  const [numeroFactura, setNumeroFactura] = useState('');
  const [alicuotaIva, setAlicuotaIva] = useState<number>(0);
  const [islrCfg, setIslrCfg] = useState({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
  const [condicionesPago, setCondicionesPago] = useState('');
  const [enviarPorPagar, setEnviarPorPagar] = useState(true);
  const [vencePorPagar, setVencePorPagar] = useState('');
  const [note, setNote] = useState('');
  const [planPago, setPlanPago] = useState<PlanPago | null>(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [items, setItems] = useState<ServicioItem[]>([{ ...BLANK }]);
  const [factura, setFactura] = useState<{ url: string; kind: 'image' | 'pdf'; name: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draftId] = useState(() => (globalThis as any)?.crypto?.randomUUID?.() ?? String(Date.now()));
  const [previewState, setPreviewState] = useState<{ srv: ServicioRecord; docs: FacturaServicioDoc[]; idx: number } | null>(null);

  // Subida o vinculación rápida de factura directo desde cualquier tarjeta de servicio
  const [subirFacSrv, setSubirFacSrv] = useState<ServicioRecord | null>(null);
  const [facSrvArchivos, setFacSrvArchivos] = useState<Array<{ url: string; kind: 'image' | 'pdf'; name: string }>>([]);
  const [facSrvNumero, setFacSrvNumero] = useState('');
  const [subiendoFacRapida, setSubiendoFacRapida] = useState(false);
  const [guardandoFacRapida, setGuardandoFacRapida] = useState(false);
  const [mostrarVincHermano, setMostrarVincHermano] = useState(false);
  const [busqHermanoFac, setBusqHermanoFac] = useState('');

  const [creandoProv, setCreandoProv] = useState(false);

  // Selectores por renglón: Maquinaria, Vehículos/Motos, Repuesto inventario y Categoría/Tipo
  const [pickMachFor, setPickMachFor] = useState<number | null>(null);
  const [machQ, setMachQ] = useState('');
  const [pickVehFor, setPickVehFor] = useState<number | null>(null);
  const [vehQ, setVehQ] = useState('');
  const [nuevoVehOpen, setNuevoVehOpen] = useState(false);
  const [nvNombre, setNvNombre] = useState('');
  const [nvTipo, setNvTipo] = useState('MOTO');
  const [nvPlaca, setNvPlaca] = useState('');
  const [nvMarca, setNvMarca] = useState('');
  const [nvModelo, setNvModelo] = useState('');
  const [creandoVeh, setCreandoVeh] = useState(false);

  const [pickInvFor, setPickInvFor] = useState<number | null>(null);
  const [invQ, setInvQ] = useState('');
  const [catPick, setCatPick] = useState<{ i: number; field: 'categoria' | 'tipo' } | null>(null);
  const [catQ, setCatQ] = useState('');

  const setItem = (i: number, patch: Partial<ServicioItem>) =>
    setItems((prev) => prev.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const [crudo, setCrudo] = useState<Record<string, string>>({});
  const claveCrudo = (i: number, f: 'qty' | 'price') => `${i}:${f}`;
  const onNumero = (i: number, f: 'qty' | 'price', t: string) => {
    const limpio = onlyDecimal(t);
    setCrudo((r) => ({ ...r, [claveCrudo(i, f)]: limpio }));
    setItem(i, { [f]: parseNum(limpio) } as Partial<ServicioItem>);
  };
  const addLine = (tipoGastoInicial: TipoGastoServicio = 'mano_obra') => {
    const ultimo = items[items.length - 1];
    setItems((prev) => [
      ...prev,
      {
        ...BLANK,
        destino_tipo: ultimo?.destino_tipo ?? 'maquinaria',
        categoria: ultimo?.categoria || 'MANTENIMIENTO DE MAQUINARIA',
        sistema: ultimo?.sistema || 'MOTOR',
        tipo_gasto: tipoGastoInicial,
        tipo: tipoGastoInicial === 'repuesto' ? 'REPUESTO EXTERNO (PROVEEDOR)' : 'MANO DE OBRA MECANICA',
        machinery_id: ultimo?.machinery_id ?? null,
        vehicle_id: ultimo?.vehicle_id ?? null,
        area_obra: ultimo?.area_obra ?? null,
        placa: ultimo?.placa ?? null,
        machine_label: ultimo?.machine_label ?? '',
      },
    ]);
  };
  const removeLine = (i: number) => {
    setCrudo({});
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, k) => k !== i)));
  };

  const desgloseForm = useMemo(() => desglosarTotalesServicio(items, alicuotaIva), [items, alicuotaIva]);
  const subtotalForm = desgloseForm.subtotal;
  const ivaMontoForm = desgloseForm.ivaMonto;
  const totalConIvaForm = desgloseForm.totalConIva;

  const resetForm = () => {
    setOpen(false);
    setEditingId(null);
    setEditingCode(null);
    setEditingNoteRaw(null);
    setCompany(generalCompanies(companies)[0]?.id ?? '');
    setSupplier('');
    setServiceDate(todayISO());
    setNumeroFactura('');
    setAlicuotaIva(0);
    setIslrCfg({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
    setCondicionesPago('');
    setEnviarPorPagar(true);
    setVencePorPagar('');
    setNote('');
    setPlanPago(null);
    setItems([{ ...BLANK }]);
    setCrudo({});
    setFactura(null);
  };

  const abrirNueva = () => {
    resetForm();
    setOpen(true);
  };

  const abrirEditar = (s: ServicioRecord) => {
    setDetalleSrvId(null);
    const ctaVinc = buscarCuentaDeServicio(s);
    const esAcIvaYaIncluido =
      (s.items || []).some((it: any) => Boolean(it?.ac_unit_id) || norm(it?.categoria || '').includes('AIRE ACONDICIONADO')) &&
      (s.alicuota_iva === null || s.alicuota_iva === undefined);
    setEditingId(s.id);
    setEditingCode(s.code);
    setEditingNoteRaw(s.note ?? null);
    setCompany(s.company_id ?? '');
    setSupplier(s.supplier_id ?? ctaVinc?.supplier_id ?? '');
    setServiceDate(String(s.service_date ?? todayISO()).slice(0, 10));
    setNumeroFactura(s.numero_factura ?? '');
    const ivaNotaSrv = extraerIvaCuenta(s.note);
    const alicIniSrv = esAcIvaYaIncluido
      ? 0
      : s.alicuota_iva != null
        ? Number(s.alicuota_iva)
        : ivaNotaSrv != null
          ? ivaNotaSrv
          : ctaVinc?.alicuota_iva != null
            ? Number(ctaVinc.alicuota_iva)
            : 0;
    setAlicuotaIva(Number.isFinite(alicIniSrv) && alicIniSrv > 0 ? alicIniSrv : 0);
    const islrPrev = resolverIslrEfectivoEnCadena([s.note, ctaVinc?.nota]);
    setIslrCfg(
      islrPrev
        ? { activo: true, codigo: islrPrev.codigo, pct: String(islrPrev.pct) }
        : { activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) },
    );
    setCondicionesPago(extraerCondicionesPago(s.note));
    setEnviarPorPagar(ctaVinc ? ctaVinc.estado !== 'anulada' : Boolean(s.supplier_id));
    setVencePorPagar(ctaVinc?.fecha_vencimiento ?? '');
    setNote(limpiarTagsInternosNotaSrv(s.note));
    setPlanPago(normalizarPlan((ctaVinc as any)?.plan_pago ?? null));
    setItems(
      (s.items && s.items.length ? s.items : [{ ...BLANK }]).map((it) => ({
        ...BLANK,
        ...it,
        destino_tipo:
          it.destino_tipo ||
          (it.vehicle_id ? 'vehiculo' : it.area_obra ? 'obra' : 'maquinaria'),
        tipo_gasto: it.tipo_gasto || 'mano_obra',
        sistema: it.sistema || 'SERVICIO GENERAL',
      })),
    );
    setCrudo({});
    const docsSrv = indiceFacturas.porServicioId.get(s.id) ?? [];
    const docPropioOCxp = docsSrv.find((d) => d.origen !== 'servicio_hermano') ?? null;
    setFactura(
      s.factura_url
        ? { url: s.factura_url, kind: (s.factura_type as 'image' | 'pdf') ?? 'image', name: s.factura_name ?? 'factura' }
        : docPropioOCxp
          ? { url: docPropioOCxp.url, kind: docPropioOCxp.kind, name: docPropioOCxp.name }
          : null,
    );
    setOpen(true);
  };

  const crearProveedorRapido = async (nombreRaw: string) => {
    const nombre = nombreRaw.trim().toUpperCase();
    if (!nombre) return;
    setCreandoProv(true);
    const { data, error } = await supabase.from('suppliers').insert({ name: nombre }).select('id').single();
    setCreandoProv(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data?.id) {
      toast.error('No se pudo crear el proveedor (revisa tus permisos).');
      return;
    }
    await refetchSuppliers();
    setSupplier(data.id);
    setEnviarPorPagar(true);
    toast.success('Proveedor / mecánico creado.');
  };

  const crearVehiculoRapido = async () => {
    const nombre = nvNombre.trim().toUpperCase();
    const placa = nvPlaca.trim().toUpperCase() || 'SIN PLACA';
    if (!nombre) {
      toast.error('Escribe el nombre o descripción del vehículo o moto (ej. MOTO BERA SBR).');
      return;
    }
    setCreandoVeh(true);
    const { data, error } = await supabase
      .from('vehicles')
      .insert({
        name: nombre,
        vehicle_type: nvTipo,
        plate: placa,
        brand: nvMarca.trim().toUpperCase() || null,
        model: nvModelo.trim().toUpperCase() || null,
        encargado: 'FLOTA / TALLER',
        company_id: company || null,
        active: true,
      })
      .select('id, plate, name, brand, model, vehicle_type');
    setCreandoVeh(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data || data.length === 0) {
      toast.error('No se pudo registrar el vehículo: tu usuario no tiene permiso.');
      return;
    }
    const creado = data[0] as Vehicle;
    await refetchVehicles();
    if (pickVehFor !== null) {
      const catAuto = nvTipo === 'MOTO' ? 'MANTENIMIENTO DE MOTOS' : 'MANTENIMIENTO DE VEHICULOS';
      setItem(pickVehFor, {
        destino_tipo: 'vehiculo',
        vehicle_id: creado.id,
        machinery_id: null,
        area_obra: null,
        placa: placaVisible(creado.plate),
        machine_label: etiquetaVehiculoConPlaca(creado),
        categoria: items[pickVehFor]?.categoria || catAuto,
      });
    }
    setNuevoVehOpen(false);
    setNvNombre('');
    setNvPlaca('');
    setNvMarca('');
    setNvModelo('');
    setPickVehFor(null);
    toast.success(`${nvTipo} registrada y seleccionada.`);
  };

  const adjuntarFacturaArchivo = async () => {
    setSubiendo(true);
    try {
      const res = await pickAndUploadDocFile('servicios', editingId || draftId);
      if (res?.url) {
        setFactura({ url: res.url, kind: (res.kind as 'image' | 'pdf') ?? 'image', name: res.name ?? 'factura' });
        toast.success('Factura adjuntada.');
      } else if (res && 'error' in res && res.error) {
        toast.error(String(res.error));
      }
    } finally {
      setSubiendo(false);
    }
  };

  const tomarFotoFacturaCamara = async () => {
    setSubiendo(true);
    try {
      const res = await takeAndUploadDocPhoto('servicios', editingId || draftId);
      if (res?.ok && res.url) {
        setFactura({ url: res.url, kind: 'image', name: res.name ?? 'foto-factura.jpg' });
        toast.success('Foto de factura tomada y adjuntada.');
      } else if (res?.error) {
        toast.error(res.error);
      }
    } finally {
      setSubiendo(false);
    }
  };

  const guardarNuevosCatalogos = async (rows: ServicioItem[]) => {
    const existCats = new Set(cats.map((c) => norm(c.name)));
    const existKinds = new Set(kinds.map((k) => norm(k.name)));
    const nuevasCats = Array.from(new Set(rows.map((r) => r.categoria.trim()).filter((v) => v && !existCats.has(norm(v)))));
    const nuevosKinds = Array.from(new Set(rows.map((r) => r.tipo.trim()).filter((v) => v && !existKinds.has(norm(v)))));
    if (nuevasCats.length) await supabase.from('service_categories').insert(nuevasCats.map((name) => ({ name }))).then(() => { }, () => { });
    if (nuevosKinds.length) await supabase.from('service_kinds').insert(nuevosKinds.map((name) => ({ name }))).then(() => { }, () => { });
    if (nuevasCats.length) refetchCats();
    if (nuevosKinds.length) refetchKinds();
  };

  const elegirOpcion = async (field: 'categoria' | 'tipo', name: string) => {
    const clean = name.trim().toUpperCase();
    if (!clean) return;
    if (catPick) setItem(catPick.i, { [field]: clean } as Partial<ServicioItem>);
    setCatPick(null);
    setCatQ('');
    const tabla = field === 'categoria' ? 'service_categories' : 'service_kinds';
    const existe = (field === 'categoria' ? cats : kinds).some((o) => norm(o.name) === norm(clean));
    if (!existe) {
      await supabase.from(tabla).insert({ name: clean }).then(() => { }, () => { });
      field === 'categoria' ? refetchCats() : refetchKinds();
    }
  };

  /** Sincroniza de forma idempotente un ServicioRecord con `public.cuentas` (`por_pagar`). */
  const sincronizarConCuentasPorPagar = async (
    srv: {
      id: string;
      code: string;
      company_id: string | null;
      supplier_id: string | null;
      service_date: string;
      items: ServicioItem[];
      total: number;
      numero_factura?: string | null;
      alicuota_iva?: number | null;
      factura_url: string | null;
      note: string | null;
    },
    opts?: string | null | { vencimiento?: string | null; planPago?: PlanPago | null; planPagoTouched?: boolean },
  ): Promise<{ ok: boolean; error?: string; pagada?: boolean }> => {
    const vencimientoOpt = typeof opts === 'string' || opts == null ? (opts ?? null) : (opts.vencimiento ?? null);
    const planPagoOpt = typeof opts === 'object' && opts !== null ? (opts as any).planPago : undefined;
    const planPagoTouched = typeof opts === 'object' && opts !== null ? Boolean((opts as any).planPagoTouched) : false;
    const montoTotal = Math.round((Number(srv.total) || 0) * 100) / 100;
    if (!(montoTotal > 0)) return { ok: false, error: 'El monto total debe ser mayor a $0 para enviar a Por Pagar.' };
    if (!srv.supplier_id) return { ok: false, error: 'Debes elegir un proveedor o mecánico para enviar a Por Pagar.' };

    const srvCode = String(srv.code || '').trim().toUpperCase();
    const docFinal = srv.numero_factura?.trim()
      ? `${srvCode} · FACT ${srv.numero_factura.trim().toUpperCase()}`
      : srvCode;
    const conceptoCxp = construirConceptoCxpDeServicio(srvCode, srv.items || [], srv.numero_factura);
    const desgloseEq = construirDesgloseEquiposDeServicio(srv.items || [], montoTotal, srv.numero_factura || srvCode);

    const maqIdsUnicos = Array.from(new Set(desgloseEq.map((d) => d.machinery_id).filter((x): x is string => Boolean(x))));
    const vehIdsUnicos = Array.from(new Set(desgloseEq.map((d) => d.vehicle_id).filter((x): x is string => Boolean(x))));
    const singleMachId = maqIdsUnicos.length === 1 && vehIdsUnicos.length === 0 ? maqIdsUnicos[0] : null;
    const singleVehId = vehIdsUnicos.length === 1 && maqIdsUnicos.length === 0 ? vehIdsUnicos[0] : null;

    let cuentaExistente = buscarCuentaDeServicio({ id: srv.id, code: srvCode });
    if (!cuentaExistente) {
      const { data: rem } = await supabase
        .from('cuentas')
        .select('*')
        .eq('tipo', 'por_pagar')
        .or(`servicio_id.eq.${srv.id},documento.eq.${srvCode}`)
        .limit(1);
      if (rem && rem.length > 0) cuentaExistente = rem[0] as Cuenta;
    }

    const condSrv = extraerCondicionesPago(srv.note);
    const ivaTagEnNota = extraerIvaCuenta(srv.note);
    const ivaNum = srv.alicuota_iva != null
      ? Math.max(0, Number(srv.alicuota_iva) || 0)
      : Math.max(0, Number(ivaTagEnNota ?? 0) || 0);
    const notaHumana = limpiarTagsInternosNotaSrv(srv.note);

    let baseNota = notaHumana;
    if (cuentaExistente?.nota) {
      const tagsConservar: string[] = [];
      for (const rx of [
        /\[APROBADO_CXP:[^\]]*\]/gi,
        /\[RECIBO_PAGO:[^\]]*\]/gi,
        /\[FACTURA_CUENTA:[^\]]*\]/gi,
        /\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi,
      ]) {
        const m = cuentaExistente.nota.match(rx);
        if (m) tagsConservar.push(...m);
      }
      baseNota = [notaHumana, ...tagsConservar].filter(Boolean).join('\n');
    }

    let notaCxp = inyectarEmpresaEnNota(baseNota, srv.company_id, companyName(srv.company_id)) || baseNota;
    notaCxp = inyectarCondicionesPagoEnNota(notaCxp, condSrv || null) || notaCxp;
    notaCxp = inyectarIvaEnCuentaNota(notaCxp, ivaNum) ?? '';
    const islrDesactivadoSrv = estaIslrDesactivadoEnNota(srv.note);
    const islrSrv = islrDesactivadoSrv ? null : leerIslrDeNota(srv.note);
    notaCxp = aplicarIslrEnNota(
      notaCxp,
      islrSrv
        ? {
            activo: true,
            pct: islrSrv.pct,
            codigo: islrSrv.codigo,
            baseImponibleUsd: islrSrv.baseImponibleUsd,
            totalFacturaUsd: islrSrv.totalFacturaUsd ?? montoTotal,
          }
        : islrDesactivadoSrv
          ? { activo: false, explicito: true }
          : null,
    );

    if (srv.factura_url) {
      const esPdfFac = /\.pdf($|\?|#)/i.test(srv.factura_url);
      const autorFac = fullName || session?.user?.email || 'Servicios';
      const dataFacSync: FacturaData = {
        numero: srv.numero_factura?.trim() || srvCode || 'FACT',
        empresa: supplierName(srv.supplier_id) !== '—' ? supplierName(srv.supplier_id) : 'Proveedor',
        fecha: String(srv.service_date || todayISO()).slice(0, 10),
        url: srv.factura_url,
        tipo: esPdfFac ? 'pdf' : 'image',
        nombre: srv.numero_factura ? `Factura ${srv.numero_factura}` : `Factura ${srvCode}`,
        archivos: [{ url: srv.factura_url, tipo: esPdfFac ? 'pdf' : 'image', nombre: srv.numero_factura ? `Factura ${srv.numero_factura}` : `Factura ${srvCode}` }],
        nota: null,
        subidaPor: autorFac,
        subidaAt: new Date().toISOString(),
      };
      notaCxp = inyectarFacturaEnCuentaNota(notaCxp, dataFacSync) || notaCxp;
    }

    const venceFinal =
      vencimientoOpt !== undefined ? vencimientoOpt || null : cuentaExistente?.fecha_vencimiento || null;
    const planPagoPatch = planPagoTouched ? { plan_pago: planPagoOpt ?? null } : {};

    if (cuentaExistente) {
      if (cuentaExistente.estado === 'pagada') {
        const { data: updPag, error } = await supabase
          .from('cuentas')
          .update({
            servicio_id: srv.id,
            machinery_id: singleMachId,
            vehicle_id: singleVehId,
            equipos_desglose: desgloseEq,
            concepto: conceptoCxp,
            factura_url: srv.factura_url || cuentaExistente.factura_url || null,
            nota: notaCxp || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', cuentaExistente.id)
          .select('id');
        if (error) return { ok: false, error: error.message };
        if (!updPag || updPag.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
        return { ok: true, pagada: true };
      }

      const { data: upd, error } = await supabase
        .from('cuentas')
        .update({
          servicio_id: srv.id,
          supplier_id: srv.supplier_id,
          machinery_id: singleMachId,
          vehicle_id: singleVehId,
          equipos_desglose: desgloseEq,
          concepto: conceptoCxp,
          documento: docFinal,
          factura_url: srv.factura_url || cuentaExistente.factura_url || null,
          alicuota_iva: ivaNum,
          monto: montoTotal,
          fecha_emision: srv.service_date || todayISO(),
          fecha_vencimiento: venceFinal,
          estado: cuentaExistente.estado === 'anulada' ? 'pendiente' : cuentaExistente.estado,
          nota: notaCxp || null,
          updated_at: new Date().toISOString(),
          ...planPagoPatch,
        })
        .eq('id', cuentaExistente.id)
        .select('id');
      if (error) return { ok: false, error: error.message };
      if (!upd || upd.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
      return { ok: true };
    }

    const { data: ins, error } = await supabase
      .from('cuentas')
      .insert({
        tipo: 'por_pagar',
        servicio_id: srv.id,
        supplier_id: srv.supplier_id,
        company_id: null,
        machinery_id: singleMachId,
        vehicle_id: singleVehId,
        equipos_desglose: desgloseEq,
        concepto: conceptoCxp,
        documento: docFinal,
        factura_url: srv.factura_url || null,
        alicuota_iva: ivaNum,
        monto: montoTotal,
        fecha_emision: srv.service_date || todayISO(),
        fecha_vencimiento: venceFinal,
        estado: 'pendiente',
        nota: notaCxp || null,
        created_by: session?.user?.id ?? null,
        ...planPagoPatch,
      })
      .select('id');
    if (error) return { ok: false, error: error.message };
    if (!ins || ins.length === 0) return { ok: false, error: SIN_PERMISO_CXP };
    return { ok: true };
  };

  const enviarTarjetaExistenteAPorPagar = async (s: ServicioRecord) => {
    if (!puedeSincronizarServicioACxp(s)) {
      toast.error('Este servicio está pendiente de revisión por la Jefa de Compras antes de enviarse a Por Pagar.');
      return;
    }
    if (!s.supplier_id) {
      toast.error('Edita primero el servicio y elige el Proveedor / Mecánico para poder enviarlo a Por Pagar.');
      return;
    }
    setSyncingCxpId(s.id);
    const res = await sincronizarConCuentasPorPagar(s);
    setSyncingCxpId(null);
    if (!res.ok) {
      toast.error(res.error || 'No se pudo enviar a Por Pagar.');
      return;
    }
    await refetchCuentas();
    toast.success(`Servicio ${s.code} sincronizado con Cuentas por Pagar.`);
  };

  const aprobarYEnviarPorPagar = async (s: ServicioRecord) => {
    if (!puedeAprobarCxp) {
      toast.error('Solo la Jefa de Compras (permiso Full en Compras) o un Administrador puede aprobar hacia Por Pagar.');
      return;
    }
    if (!s.supplier_id) {
      toast.error('Edita el servicio y asigna el Proveedor / Mecánico antes de enviarlo a Por Pagar.');
      return;
    }
    if (!(Number(s.total) > 0)) {
      toast.error('El monto total debe ser mayor a $0 para aprobar y enviar a Por Pagar.');
      return;
    }
    setSyncingCxpId(s.id);
    const revisor = fullName || session?.user?.email || 'Jefa de Compras';
    const ahora = new Date().toISOString();
    const { data: updRows, error: upErr } = await supabase
      .from('servicios')
      .update({
        estado_flujo: 'aprobado_por_pagar',
        revisado_por: session?.user?.id ?? null,
        revisado_por_nombre: revisor,
        revisado_en: ahora,
        observacion_revision: null,
        updated_at: ahora,
      })
      .eq('id', s.id)
      .select('id');
    if (upErr || !updRows?.length) {
      setSyncingCxpId(null);
      toast.error(upErr?.message || 'No se pudo aprobar el servicio (verifica tus permisos en Compras).');
      return;
    }
    const syncRes = await sincronizarConCuentasPorPagar(s);
    setSyncingCxpId(null);
    await Promise.all([refetch(), refetchCuentas()]);
    if (!syncRes.ok) {
      toast.error(syncRes.error || 'Se aprobó la revisión, pero falló el envío a Por Pagar.');
      return;
    }
    toast.success(`${s.code} aprobado por ${revisor} y enviado a Cuentas por Pagar.`);
  };

  const confirmarAccionFlujo = async () => {
    if (!flujoModal) return;
    const motivoLimpio = flujoMotivo.trim();
    if (!motivoLimpio) {
      toast.error(
        flujoModal.tipo === 'observar'
          ? 'Escribe la observación para que el equipo de Servicios sepa qué corregir.'
          : 'Indica brevemente por qué anulas este envío.',
      );
      return;
    }
    setGuardandoFlujo(true);
    const actor = fullName || session?.user?.email || (esOperaciones ? 'Servicios' : 'Compras');
    const ahora = new Date().toISOString();
    const patch =
      flujoModal.tipo === 'observar'
        ? {
            estado_flujo: 'observado_por_compras' as const,
            observacion_revision: motivoLimpio,
            revisado_por: session?.user?.id ?? null,
            revisado_por_nombre: actor,
            revisado_en: ahora,
            updated_at: ahora,
          }
        : {
            estado_flujo: 'anulado' as const,
            observacion_revision: `Anulado por ${actor}: ${motivoLimpio}`,
            updated_at: ahora,
          };

    const { data: updRows, error } = await supabase
      .from('servicios')
      .update(patch)
      .eq('id', flujoModal.srv.id)
      .select('id');
    setGuardandoFlujo(false);
    if (error || !updRows?.length) {
      toast.error(error?.message || 'No se pudo actualizar el estado del servicio.');
      return;
    }
    const srvCode = flujoModal.srv.code;
    const tipoAcc = flujoModal.tipo;
    setFlujoModal(null);
    setFlujoMotivo('');
    await refetch();
    toast.success(
      tipoAcc === 'observar'
        ? `${srvCode} devuelto con observación al equipo de Servicios.`
        : `${srvCode} marcado como anulado.`,
    );
  };

  const crear = async () => {
    if (!company) return toast.error('Elige la empresa.');
    const clean: ServicioItem[] = items
      .map((it) => {
        const dest: DestinoServicio = it.destino_tipo || 'maquinaria';
        const catAuto =
          it.categoria.trim() ||
          DESTINOS_SERVICIO.find((d) => d.key === dest)?.categoriaSugerida ||
          'SERVICIO GENERAL';
        const labelFinal =
          dest === 'obra'
            ? etiquetaObraDestino(it.area_obra)
            : it.machine_label.trim();
        return {
          ...it,
          destino_tipo: dest,
          categoria: catAuto.toUpperCase(),
          tipo: (it.tipo.trim() || it.sistema || 'SERVICIO').toUpperCase(),
          sistema: (it.sistema || 'SERVICIO GENERAL').toUpperCase(),
          tipo_gasto: (it.tipo_gasto || 'mano_obra') as TipoGastoServicio,
          machine_label: labelFinal,
          qty: Number(it.qty) || 0,
          price: Number(it.price) || 0,
          detalle: it.detalle.trim(),
        };
      })
      .filter((it) => it.categoria && Number(it.qty) > 0);

    if (!clean.length) return toast.error('Agrega al menos un renglón con cantidad mayor a 0.');
    if (clean.some((it) => it.usa_inventario && !it.item_id)) {
      return toast.error('Elige el repuesto del inventario en los renglones marcados, o desmarca «Usa repuesto de almacén».');
    }
    if (!esOperaciones && enviarPorPagar && !supplier) {
      return toast.error('Elige el Proveedor / Mecánico para enviar a Cuentas por Pagar (o desmarca el envío si no aplica).');
    }
    const sub = itemsSubtotal(clean);
    const ivaUsd = alicuotaIva > 0 ? Math.round(sub * (alicuotaIva / 100) * 100) / 100 : 0;
    const totalSrv = Math.round((sub + ivaUsd) * 100) / 100;
    if (!esOperaciones && enviarPorPagar && !(totalSrv > 0)) {
      return toast.error('Para enviar a Cuentas por Pagar el monto total debe ser mayor a $0.');
    }

    setBusy(true);
    let notaFinal = inyectarCondicionesPagoEnNota(
      note.trim().toUpperCase() || null,
      condicionesPago.trim().toUpperCase() || null,
    );
    const alicGuardar = Math.min(100, Math.max(0, Number(alicuotaIva) || 0));
    notaFinal = inyectarIvaEnCuentaNota(notaFinal, alicGuardar) ?? '';
    const pctIslrNum = Number(String(islrCfg.pct).replace(',', '.')) || 0;
    const cfgIslrSrv = islrCfg.activo && pctIslrNum > 0
      ? {
          activo: true,
          pct: pctIslrNum,
          codigo: islrCfg.codigo,
          baseImponibleUsd: sub,
          totalFacturaUsd: totalSrv,
        }
      : editingId
        ? { activo: false, explicito: true }
        : null;
    notaFinal = aplicarIslrEnNota(notaFinal, cfgIslrSrv);
    const bloquesFormatosPrevios = extraerBloquesRawFormatosAdjuntos(editingNoteRaw);
    if (bloquesFormatosPrevios.length > 0) {
      notaFinal = [notaFinal, ...bloquesFormatosPrevios].filter(Boolean).join('\n');
    }

    const editingSrv = editingId ? serviciosRaw.find((x) => x.id === editingId) ?? null : null;
    const flujoCampos = esOperaciones
      ? {
          origen_area: 'operaciones' as const,
          estado_flujo: 'por_revision_compras' as const,
          solicitado_por_nombre: fullName || session?.user?.email || 'Servicios',
          observacion_revision: null,
        }
      : editingSrv && esPendienteRevisionCompras(editingSrv) && !(enviarPorPagar && puedeAprobarCxp)
        ? {}
        : {
            estado_flujo: 'aprobado_por_pagar' as const,
            ...(editingSrv && esPendienteRevisionCompras(editingSrv)
              ? {
                  revisado_por: session?.user?.id ?? null,
                  revisado_por_nombre: fullName || session?.user?.email || 'Compras',
                  revisado_en: new Date().toISOString(),
                  observacion_revision: null,
                }
              : { origen_area: 'compras' as const }),
          };

    const payload = {
      company_id: company,
      supplier_id: supplier || null,
      service_date: serviceDate || todayISO(),
      items: clean,
      total: totalSrv,
      numero_factura: numeroFactura.trim().toUpperCase() || null,
      alicuota_iva: alicGuardar,
      factura_url: factura?.url ?? null,
      factura_type: factura?.kind ?? null,
      factura_name: factura?.name ?? null,
      note: notaFinal,
      ...flujoCampos,
    };

    await guardarNuevosCatalogos(clean);
    const resSrv = editingId
      ? await supabase
        .from('servicios')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', editingId)
        .select('id, code')
      : await supabase
        .from('servicios')
        .insert({ ...payload, created_by: session?.user?.id ?? null })
        .select('id, code');

    if (resSrv.error) {
      setBusy(false);
      return toast.error(resSrv.error.message);
    }
    const filaGuardada = Array.isArray(resSrv.data) ? resSrv.data[0] : null;
    if (!filaGuardada?.id) {
      setBusy(false);
      return toast.error(
        esOperaciones
          ? 'No se guardó el servicio: tu usuario necesita permiso de escritura en Servicios de Maquinaria.'
          : 'No se guardó el servicio: tu usuario no tiene permiso de escritura en Compras.',
      );
    }

    const debeSincronizarCxp = !esOperaciones && enviarPorPagar && supplier && totalSrv > 0 && (!editingSrv || !esPendienteRevisionCompras(editingSrv) || puedeAprobarCxp);
    let errorCxp: string | undefined;
    if (debeSincronizarCxp) {
      const syncRes = await sincronizarConCuentasPorPagar(
        {
          id: filaGuardada.id,
          code: filaGuardada.code || editingCode || 'SRV',
          ...payload,
        },
        { vencimiento: vencePorPagar.trim() || null, planPago, planPagoTouched: true },
      );
      if (!syncRes.ok) errorCxp = syncRes.error;
    }

    setBusy(false);
    const editado = Boolean(editingId);
    const fueCxp = Boolean(debeSincronizarCxp);
    resetForm();
    await Promise.all([refetch(), refetchCuentas()]);

    if (errorCxp) {
      toast.error(errorCxp);
      return;
    }
    toast.success(
      esOperaciones
        ? editado
          ? 'Servicio actualizado y reenviado a revisión de Jefa de Compras.'
          : 'Servicio enviado a revisión de Jefa de Compras.'
        : fueCxp
          ? editado
            ? 'Servicio y su Cuenta por Pagar actualizados con el desglose por equipo.'
            : 'Servicio registrado y enviado automáticamente a Cuentas por Pagar.'
          : editado
            ? 'Servicio actualizado.'
            : 'Servicio registrado.',
    );
  };

  const eliminarServicio = async (s: ServicioRecord) => {
    if (!canWrite) return toast.error('No tienes permiso para eliminar servicios.');
    const usaRepuestos = (s.items || []).some((l) => l.usa_inventario && l.item_id);
    const ctaVinc = buscarCuentaDeServicio(s);
    if (ctaVinc && ctaVinc.estado === 'pagada') {
      return toast.error(`No se puede eliminar ${s.code} porque su Cuenta por Pagar ya figura como PAGADA en Tesorería.`);
    }
    const ok = await confirm({
      title: `Eliminar ${s.code}`,
      message: `¿Seguro que deseas eliminar el servicio ${s.code} por ${usd(s.total)}?${usaRepuestos ? ' Los repuestos descontados del inventario se restituirán automáticamente.' : ''}${ctaVinc ? ' Su cuenta pendiente asociada en Por Pagar pasará a estado Anulada para no dejar cobros huérfanos.' : ''}`,
      confirmText: '🗑️ Sí, eliminar',
      danger: true,
    });
    if (!ok) return;
    setDeletingId(s.id);
    if (ctaVinc && ctaVinc.estado !== 'anulada') {
      await supabase
        .from('cuentas')
        .update({ estado: 'anulada', updated_at: new Date().toISOString() })
        .eq('id', ctaVinc.id)
        .select('id');
    }
    const { data: del, error } = await supabase.from('servicios').delete().eq('id', s.id).select('id');
    setDeletingId(null);
    if (error) return toast.error(error.message);
    if (!del || del.length === 0) return toast.error('No se pudo eliminar el servicio (verifica tus permisos).');
    if (editingId === s.id) resetForm();
    await Promise.all([refetch(), refetchCuentas()]);
    toast.success(`Servicio ${s.code} eliminado.`);
  };

  const verFactura = (s: ServicioRecord, idxInicial = 0) => {
    const docs = indiceFacturas.porServicioId.get(s.id) ?? [];
    if (docs.length === 0) return;
    const idx = Math.max(0, Math.min(idxInicial, docs.length - 1));
    if (Platform.OS === 'web') {
      setPreviewState({ srv: s, docs, idx });
      return;
    }
    Linking.openURL(docs[idx].url);
  };

  const abrirSubirFacturaRapida = (s: ServicioRecord) => {
    const docsActuales = (indiceFacturas.porServicioId.get(s.id) ?? []).filter(
      (d) => d.origen !== 'servicio_hermano',
    );
    setSubirFacSrv(s);
    setFacSrvArchivos(docsActuales.map((d) => ({ url: d.url, kind: d.kind, name: d.name })));
    setFacSrvNumero(s.numero_factura ?? docsActuales[0]?.numeroFactura ?? '');
    setMostrarVincHermano(false);
    setBusqHermanoFac('');
  };

  const subirArchivoFacturaRapida = async (origen: 'camara' | 'archivo') => {
    if (!subirFacSrv) return;
    setSubiendoFacRapida(true);
    try {
      if (origen === 'camara') {
        const res = await takeAndUploadDocPhoto('servicios', subirFacSrv.id);
        if (res?.ok && res.url) {
          setFacSrvArchivos((prev) => [
            ...prev,
            { url: res.url!, kind: 'image', name: res.name || `Foto Factura ${subirFacSrv.code} #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto de factura agregada.');
        } else if (res?.error) {
          toast.error(res.error);
        }
      } else {
        const res = await pickAndUploadDocFiles('servicios', subirFacSrv.id);
        if (res?.ok && res.files && res.files.length > 0) {
          const nuevos = res.files.map((f, i) => ({
            url: f.url,
            kind: (f.kind === 'pdf' ? 'pdf' : 'image') as 'image' | 'pdf',
            name: f.name || `Factura ${subirFacSrv.code} #${i + 1}`,
          }));
          setFacSrvArchivos((prev) => [...prev, ...nuevos]);
          toast.success(`${nuevos.length} archivo(s) de factura agregado(s).`);
        } else if (res?.error) {
          toast.error(res.error);
        }
      }
    } finally {
      setSubiendoFacRapida(false);
    }
  };

  const vincularFacturaDeHermano = (hermano: ServicioRecord) => {
    const propiosHerm = extraerFacturasPropiasDeServicio(hermano);
    if (propiosHerm.length === 0) return;
    setFacSrvArchivos((prev) => {
      const seen = new Set(prev.map((x) => x.url));
      const next = [...prev];
      for (const p of propiosHerm) {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          next.push({
            url: p.url,
            kind: p.kind,
            name: `${p.name} (${hermano.code})`,
          });
        }
      }
      return next;
    });
    if (!facSrvNumero.trim() && hermano.numero_factura) {
      setFacSrvNumero(hermano.numero_factura);
    }
    setMostrarVincHermano(false);
    toast.success(`Factura de ${hermano.code} vinculada. Pulsa «Guardar factura» para confirmar.`);
  };

  const guardarFacturaRapida = async () => {
    if (!subirFacSrv) return;
    if (facSrvArchivos.length === 0 && !facSrvNumero.trim()) {
      return toast.error('Sube una foto/PDF de la factura, vincula una existente o indica el N° de factura.');
    }
    setGuardandoFacRapida(true);
    try {
      const s = subirFacSrv;
      const nroLimpio = facSrvNumero.trim().toUpperCase() || null;
      const principal = facSrvArchivos[0] ?? null;

      // Si es un mantenimiento de Aires Acondicionados, mantener sincronizados `ac_presupuestos` y `FORMATOS_ADJUNTOS`
      const esServicioAire = (s.items || []).some(
        (it: any) => Boolean(it?.ac_unit_id) || norm(it?.categoria || '').includes('AIRE ACONDICIONADO'),
      );
      let itemsActualizados = s.items || [];
      let notaActualizada = s.note || null;
      if (esServicioAire) {
        const formatosAc = facSrvArchivos.map((a, idx) => ({
          id: `fac-${s.id}-${idx}`,
          url: a.url,
          kind: a.kind,
          name: a.name,
        }));
        itemsActualizados = (s.items || []).map((it: any, idx: number) =>
          idx === 0 ? { ...it, ac_presupuestos: formatosAc } : it,
        );
        const notaSinFmt = limpiarObservacionesFormatos(String(s.note ?? ''));
        notaActualizada = empaquetarFormatosEnObservaciones(notaSinFmt, formatosAc) || null;
      }

      const { data: updSrv, error: errSrv } = await supabase
        .from('servicios')
        .update({
          factura_url: principal?.url ?? null,
          factura_type: principal?.kind ?? null,
          factura_name: principal?.name ?? null,
          numero_factura: nroLimpio,
          items: itemsActualizados,
          note: notaActualizada,
          updated_at: new Date().toISOString(),
        })
        .eq('id', s.id)
        .select('id');
      if (errSrv) throw errSrv;
      if (!updSrv || updSrv.length === 0) {
        throw new Error('No se pudo guardar la factura en el servicio (verifica tus permisos en Compras).');
      }

      // Sincronizar también en la Cuenta por Pagar asociada (si existe y el rol tiene acceso a CXP)
      const srvCode = String(s.code || '').trim().toUpperCase();
      let ctaVinc = buscarCuentaDeServicio(s);
      if (!ctaVinc && srvCode) {
        const { data: rem } = await supabase
          .from('cuentas')
          .select('*')
          .eq('tipo', 'por_pagar')
          .or(`servicio_id.eq.${s.id},documento.eq.${srvCode}`)
          .limit(1);
        if (rem && rem.length > 0) ctaVinc = rem[0] as Cuenta;
      }

      if (ctaVinc) {
        const autor = fullName || session?.user?.email || 'Servicios';
        const archSoporte: ArchivoSoporte[] = facSrvArchivos.map((a) => ({
          url: a.url,
          tipo: a.kind,
          nombre: a.name,
        }));
        const dataFac: FacturaData = {
          numero: nroLimpio || ctaVinc.documento || srvCode || 'FACT',
          empresa: supplierName(s.supplier_id) !== '—' ? supplierName(s.supplier_id) : 'Proveedor',
          fecha: String(s.service_date || todayISO()).slice(0, 10),
          url: principal?.url ?? null,
          tipo: principal?.kind ?? 'image',
          nombre: principal?.name ?? null,
          archivos: archSoporte,
          nota: null,
          subidaPor: autor,
          subidaAt: new Date().toISOString(),
        };
        const docCxp = nroLimpio ? `${srvCode} · FACT ${nroLimpio}` : ctaVinc.documento || srvCode;
        const notaCxp =
          facSrvArchivos.length > 0 || nroLimpio
            ? inyectarFacturaEnCuentaNota(ctaVinc.nota, dataFac)
            : ctaVinc.nota;
        await supabase
          .from('cuentas')
          .update({
            servicio_id: s.id,
            documento: docCxp,
            factura_url: principal?.url ?? null,
            nota: notaCxp,
            updated_at: new Date().toISOString(),
          })
          .eq('id', ctaVinc.id)
          .select('id');
      }

      setSubirFacSrv(null);
      await Promise.all([refetch(), refetchCuentas()]);
      toast.success(
        ctaVinc
          ? `Factura de ${s.code} guardada y sincronizada con Por Pagar.`
          : `Factura de ${s.code} guardada.`,
      );
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo guardar la factura.');
    } finally {
      setGuardandoFacRapida(false);
    }
  };

  const machFiltradas = useMemo(() => {
    const list = machQ.trim() ? machinery.filter((m) => coincideBusquedaMaquinaria(m, machQ)) : machinery;
    return list.slice(0, 80);
  }, [machinery, machQ]);

  const vehFiltrados = useMemo(() => {
    const list = vehQ.trim() ? vehicles.filter((v) => coincideBusquedaVehiculo(v, vehQ)) : vehicles;
    return list.slice(0, 80);
  }, [vehicles, vehQ]);

  const invFiltrados = useMemo(() => {
    const q = norm(invQ);
    const list = q ? invItems.filter((it) => norm(it.name).includes(q)) : invItems;
    return list.slice(0, 60);
  }, [invItems, invQ]);

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      style={{
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.brand : colors.border,
        backgroundColor: on ? colors.brand : colors.surfaceAlt,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
      }}
    >
      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </TouchableOpacity>
  );

  const input = (value: string, onChangeText: (t: string) => void, placeholder: string, extra?: Record<string, unknown>) => (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
        color: colors.text,
      }}
      {...(extra as any)}
    />
  );

  const Contenedor = esOperaciones ? View : Screen;

  return (
    <Contenedor style={esOperaciones ? { gap: spacing.xs } : undefined}>
      {!esOperaciones ? <ConfigBanner /> : null}
      {esOperaciones && opError ? (
        <Card>
          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>⚠️ No se pudieron cargar los servicios: {opError}</Text>
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <SectionTitle>{esOperaciones ? '💳 Servicios y Repuestos Externos' : '🧰 Servicios y Mano de Obra'}</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {!esOperaciones && onOpenInteligenciaFlota ? (
            <TouchableOpacity
              onPress={onOpenInteligenciaFlota}
              style={{
                backgroundColor: colors.brand,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                borderRadius: radius.pill,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>
                📊 Historial por Máquina y Marcas
              </Text>
            </TouchableOpacity>
          ) : null}
          {canWrite ? (
            <TouchableOpacity
              onPress={abrirNueva}
              style={{
                backgroundColor: colors.accent,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
                borderRadius: radius.pill,
              }}
            >
              <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>
                {esOperaciones ? '＋ Registrar Servicio / Repuesto Externo' : '＋ Registrar Servicio / Mano de Obra'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
        {esOperaciones
          ? 'Registra trabajos de talleres, mecánicos y repuestos externos (ej. Sr. Emilio). Pasan primero a revisión de Jefa de Compras antes de entrar a Por Pagar, y aquí ves su estado en vivo.'
          : 'Registra facturas y mano de obra de mecánicos (maquinaria, camiones, carros, motos) y obreros de construcción, enlazadas automáticamente con Cuentas por Pagar y desglosadas por equipo con su placa.'}
      </Text>

      {!esOperaciones && conteoRevisionCompras > 0 ? (
        <TouchableOpacity
          onPress={() => setFiltroRubro('pendientes_revision')}
          activeOpacity={0.85}
          style={{
            backgroundColor: colors.warningSoftBg,
            borderWidth: 1.5,
            borderColor: colors.warning,
            borderRadius: radius.md,
            padding: spacing.sm,
            marginBottom: spacing.sm,
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 12.5, flex: 1 }}>
            ⏳ Hay {conteoRevisionCompras} registro(s) enviado(s) desde Servicios / Operaciones esperando revisión de Jefa de Compras
          </Text>
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>Ver bandeja →</Text>
        </TouchableOpacity>
      ) : null}

      {onGoToAires ? (
        <TouchableOpacity
          onPress={onGoToAires}
          activeOpacity={0.8}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: colors.infoSoftBg,
            borderWidth: 1,
            borderColor: colors.infoSoftBorder,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            marginBottom: spacing.sm,
            gap: spacing.xs,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 13 }}>
              ❄️ Control Riguroso de Aires Acondicionados
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
              Semáforo de mantenimiento por unidad, historial y envío directo a Cuentas por Pagar
            </Text>
          </View>
          <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 13 }}>Ir →</Text>
        </TouchableOpacity>
      ) : null}

      {/* Filtros rápidos de rubro (flexWrap cómodo con mouse y dedo) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
        {[
          { key: 'todos' as const, label: '📋 Todos' },
          { key: 'pendientes_revision' as const, label: `⏳ Por Revisión Jefa Compras (${conteoRevisionCompras})` },
          { key: 'maquinaria' as const, label: '🚜 Maquinaria y Camiones' },
          { key: 'vehiculo' as const, label: '🚗 Carros y Motos' },
          { key: 'obra' as const, label: '🧱 Obras / Construcción' },
          ...(!esOperaciones ? [{ key: 'aires' as const, label: '❄️ Aires A/A' }] : []),
          { key: 'pendientes_cxp' as const, label: '🕓 Pendientes de Pago' },
        ].map((f) => {
          const act = filtroRubro === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFiltroRubro(f.key)}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: act ? colors.brand : colors.border,
                backgroundColor: act ? colors.brand : colors.surfaceAlt,
                paddingHorizontal: 11,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Buscador y Selector de Vista */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: spacing.sm }}>
        <TextInput
          value={qSrv}
          onChangeText={setQSrv}
          placeholder="Buscar por código, factura, mecánico/proveedor, máquina, placa, serial o sistema…"
          placeholderTextColor={colors.muted}
          style={{
            flex: 1,
            minWidth: 220,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.sm + 2,
            paddingVertical: 7,
            color: colors.text,
            fontSize: 13,
          }}
        />
        <ComprasViewToggle value={modoVista} onChange={setModoVista} permitidos={['actual', 'lista']} />
      </View>

      {(() => {
        const nq = norm(qSrv);
        const srvBase = servicios.filter((s) => {
          if (filtroRubro !== 'todos') {
            const itemsS = s.items || [];
            const esAire = itemsS.some((l) => norm(l.categoria).includes('AIRE ACONDICIONADO'));
            if (filtroRubro === 'aires' && !esAire) return false;
            if (filtroRubro === 'maquinaria') {
              if (esAire) return false;
              const okM = itemsS.some(
                (l) => l.destino_tipo === 'maquinaria' || Boolean(l.machinery_id) || norm(l.categoria).includes('MAQUINARIA'),
              );
              if (!okM) return false;
            }
            if (filtroRubro === 'vehiculo') {
              const okV = itemsS.some(
                (l) =>
                  l.destino_tipo === 'vehiculo' ||
                  Boolean(l.vehicle_id) ||
                  norm(l.categoria).includes('VEHICULO') ||
                  norm(l.categoria).includes('MOTO'),
              );
              if (!okV) return false;
            }
            if (filtroRubro === 'obra') {
              const okO = itemsS.some(
                (l) =>
                  l.destino_tipo === 'obra' ||
                  Boolean(l.area_obra) ||
                  norm(l.categoria).includes('CONSTRUCCION') ||
                  norm(l.categoria).includes('OBRA'),
              );
              if (!okO) return false;
            }
            if (filtroRubro === 'pendientes_revision') {
              if (!esPendienteRevisionCompras(s)) return false;
            }
            if (filtroRubro === 'pendientes_cxp') {
              const c = buscarCuentaDeServicio(s);
              if (!c || c.estado === 'pagada' || c.estado === 'anulada') return false;
            }
          }

          if (!nq) return true;
          const docsFacS = indiceFacturas.porServicioId.get(s.id) ?? [];
          const hay = [
            s.code,
            s.numero_factura,
            companyName(s.company_id),
            supplierName(s.supplier_id),
            s.note,
            ...docsFacS.map((d) => `${d.name} ${d.origenCodigo || ''} ${d.numeroFactura || ''}`),
            ...(s.items || []).map(
              (l) => `${l.categoria} ${l.tipo} ${l.sistema || ''} ${l.machine_label || ''} ${l.placa || ''} ${l.area_obra || ''} ${l.item_name || ''} ${l.detalle || ''}`,
            ),
          ]
            .filter(Boolean)
            .join(' ');
          return norm(hay).includes(nq);
        });

        const conteoFacturasSrv = contarServiciosPorFactura(srvBase, indiceFacturas.porServicioId);
        const srvFiltrados = srvBase.filter((s) => {
          if (filtroFacturaSrv === 'todas') return true;
          const tiene = (indiceFacturas.porServicioId.get(s.id)?.length ?? 0) > 0;
          return filtroFacturaSrv === 'con_factura' ? tiene : !tiene;
        });

        const barraFiltroFacturas = (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
            <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800', marginRight: 2 }}>Factura:</Text>
            {(
              [
                { key: 'todas' as const, label: `🧾 Todas (${conteoFacturasSrv.total})` },
                { key: 'con_factura' as const, label: `✅ Con factura (${conteoFacturasSrv.conFactura})` },
                { key: 'sin_factura' as const, label: `⚠️ Sin factura (${conteoFacturasSrv.sinFactura})` },
              ]
            ).map((ff) => {
              const act = filtroFacturaSrv === ff.key;
              return (
                <TouchableOpacity
                  key={ff.key}
                  onPress={() => setFiltroFacturaSrv(ff.key)}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: act
                      ? ff.key === 'sin_factura'
                        ? colors.warning
                        : colors.brand
                      : colors.border,
                    backgroundColor: act
                      ? ff.key === 'sin_factura'
                        ? colors.warningSoftBg
                        : colors.brand
                      : colors.surfaceAlt,
                    paddingHorizontal: 11,
                    paddingVertical: 4,
                  }}
                >
                  <Text
                    style={{
                      color: act
                        ? ff.key === 'sin_factura'
                          ? colors.warningSoftText
                          : colors.brandContrast
                        : colors.text,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    {ff.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        );

        if (loading) return <Loading />;
        if (srvFiltrados.length === 0) {
          return (
            <>
              {barraFiltroFacturas}
              <EmptyState
                title="Sin servicios ni mano de obra"
                subtitle={
                  qSrv || filtroRubro !== 'todos' || filtroFacturaSrv !== 'todas'
                    ? 'Ningún servicio coincide con el filtro actual.'
                    : 'Pulsa «＋ Registrar Servicio / Mano de Obra» para cargar un mecánico, reparación o frente de obra.'
                }
              />
            </>
          );
        }

        const renderTarjetaServicio = (s: ServicioRecord, forzarExpandida = false) => {
          const condSrv = extraerCondicionesPago(s.note);
          const notaSrv = limpiarTagsInternosNotaSrv(s.note);
          const cta = buscarCuentaDeServicio(s);
          const abonadoCta = cta ? abonosPorCuenta.get(cta.id) ?? 0 : 0;
          const saldoCta = cta
            ? cta.estado === 'pagada' || cta.estado === 'anulada'
              ? 0
              : Math.max(0, Math.round(((Number(cta.monto) || 0) - abonadoCta) * 100) / 100)
            : 0;

          const docsFactura = indiceFacturas.porServicioId.get(s.id) ?? [];
          const tieneFactura = docsFactura.length > 0;
          const docPrincipal = docsFactura[0] ?? null;
          const nroFacturaVisible = s.numero_factura || docPrincipal?.numeroFactura || null;

          const estFlujo = estadoFlujoEfectivo(s);
          const badgeInfo = etiquetaBadgeFlujoServicio(s, cta);
          const badgeCxp = (() => {
            if (estFlujo !== 'aprobado_por_pagar') {
              if (badgeInfo.tone === 'warning') return { label: badgeInfo.label, bg: colors.warningSoftBg, fg: colors.warningSoftText, border: colors.warning };
              if (badgeInfo.tone === 'danger') return { label: badgeInfo.label, bg: colors.surfaceAlt, fg: colors.danger, border: colors.danger };
              return { label: badgeInfo.label, bg: colors.surfaceAlt, fg: colors.muted, border: colors.border };
            }
            if (!cta) return { label: badgeInfo.label, bg: colors.surfaceAlt, fg: colors.muted, border: colors.border };
            if (cta.estado === 'anulada') return { label: '⛔ CXP Anulada', bg: colors.surfaceAlt, fg: colors.danger, border: colors.danger };
            if (cta.estado === 'pagada' || saldoCta <= 0) return { label: '✅ Pagado en Tesorería', bg: colors.successSoftBg, fg: colors.success, border: colors.success };
            if (abonadoCta > 0) return { label: `🟠 Abonado ${usd(abonadoCta)} · Resta ${usd(saldoCta)}`, bg: colors.warningSoftBg, fg: colors.warningSoftText, border: colors.warning };
            return { label: `🕓 Pendiente en Por Pagar (${usd(saldoCta)})`, bg: colors.infoSoftBg, fg: colors.infoSoftText, border: colors.infoSoftBorder };
          })();

          const equiposResumen = Array.from(
            new Set((s.items || []).map((l) => l.machine_label || (l.area_obra ? `OBRA: ${l.area_obra}` : '')).filter(Boolean)),
          );
          const desgloseSrv = desglosarTotalesServicio(s.items || [], s.alicuota_iva);

          const imprimirOrdenServicio = async () => {
            const apSrv = extraerAprobacionCxp(cta?.nota) ?? extraerAprobacionCxp(s.note);
            const firmaSrv =
              apSrv?.estado === 'aprobado' && cta?.estado !== 'anulada'
                ? (() => {
                    const por = (apSrv.aprobadoPor || '').trim();
                    const fRes = resolverFirmanteCompra(por) ?? FIRMA_CHELY_INFO;
                    return {
                      imgDataUri: fRes.img,
                      cargoLabel: fRes.label,
                      nombreFirmante: resolverFirmanteCompra(por) ? por : (por ? `${por} · JESÚS LOZADA` : 'JESÚS LOZADA'),
                      fechaTexto: fmtFechaAprobacionLegible(apSrv.fecha),
                      flip: fRes.flip,
                    };
                  })()
                : null;
            const body = generarCuerpoHtmlOrdenServicio({
              servicio: s,
              empresaNombre: companyName(s.company_id),
              proveedorNombre: supplierName(s.supplier_id),
              estadoLabel: badgeCxp.label,
              condicionesPago: condSrv || null,
              notaLimpia: notaSrv || null,
              firmaAutorizacion: firmaSrv,
            });
            const html = pdfDocument({
              title: `Orden de Servicio · ${s.code || 'SRV'}`,
              subtitle: `${companyName(s.company_id)} · ${supplierName(s.supplier_id)} · ${String(s.service_date || '').slice(0, 10)}`,
              body,
              extraCss: CSS_ORDEN_SERVICIO,
              marcaTexto: false,
            });
            try {
              await exportPdf(html, `Orden Servicio ${s.code || 'SRV'} - ${String(s.service_date || '').slice(0, 10)}`);
            } catch (e: any) {
              toast.error(e?.message || 'No se pudo generar el PDF.');
            }
          };

          return (
            <ExpandableCard
              key={s.id}
              defaultOpen={forzarExpandida}
              summary={
                <View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                    <Text style={{ fontWeight: '800', fontSize: 15, color: colors.brandText, flex: 1 }} numberOfLines={1}>
                      🧰 {s.code}{nroFacturaVisible && nroFacturaVisible !== s.code ? ` · Fact. ${nroFacturaVisible}` : ''}
                    </Text>
                    <Text style={{ color: colors.brandText, fontSize: 15, fontWeight: '900' }}>{usd(s.total)}</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    🏭 {supplierName(s.supplier_id)} · 📅 {String(s.service_date).slice(0, 10)} · {(s.items || []).length} renglón(es)
                  </Text>
                  {desgloseSrv.cantRepuestos > 0 ? (
                    <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800', marginTop: 2 }}>
                      👷 Mano de obra: {usd(desgloseSrv.subtotalManoObra)}  ·  🔩 Repuestos proveedor ({desgloseSrv.cantRepuestos}): {usd(desgloseSrv.subtotalRepuestos)}
                    </Text>
                  ) : null}
                  {equiposResumen.length > 0 ? (
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 3 }} numberOfLines={2}>
                      🚜 {equiposResumen.join('  |  ')}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <View
                      style={{
                        backgroundColor: badgeCxp.bg,
                        borderWidth: 1,
                        borderColor: badgeCxp.border,
                        borderRadius: radius.pill,
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Text style={{ color: badgeCxp.fg, fontSize: 11, fontWeight: '800' }}>{badgeCxp.label}</Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: tieneFactura ? colors.successSoftBg : colors.warningSoftBg,
                        borderWidth: 1,
                        borderColor: tieneFactura ? colors.successSoftBorder : colors.warningSoftBorder,
                        borderRadius: radius.pill,
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                      }}
                    >
                      <Text
                        style={{
                          color: tieneFactura ? colors.successSoftText : colors.warningSoftText,
                          fontSize: 11,
                          fontWeight: '800',
                        }}
                      >
                        {tieneFactura
                          ? `🧾 Con factura${docsFactura.length > 1 ? ` (${docsFactura.length})` : ''}${docPrincipal?.origen === 'servicio_hermano' && docPrincipal.origenCodigo ? ` · en ${docPrincipal.origenCodigo}` : ''}`
                          : '⚠️ Sin factura'}
                      </Text>
                    </View>
                    {tieneFactura ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          verFactura(s, 0);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.brand,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          📎 Ver factura{docPrincipal?.kind === 'pdf' ? ' (PDF)' : ''}
                        </Text>
                      </TouchableOpacity>
                    ) : canWrite ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          abrirSubirFacturaRapida(s);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.accent,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          🧾 Subir factura
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {!cta && canWrite && !esOperaciones && puedeSincronizarServicioACxp(s) && Number(s.total) > 0 && s.supplier_id ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          enviarTarjetaExistenteAPorPagar(s);
                        }}
                        disabled={syncingCxpId === s.id}
                        style={{
                          backgroundColor: colors.accent,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.accentContrast, fontSize: 11, fontWeight: '800' }}>
                          {syncingCxpId === s.id ? '⏳ Enviando…' : '💸 Enviar a Por Pagar'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {!esOperaciones && esPendienteRevisionCompras(s) && puedeAprobarCxp ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          void aprobarYEnviarPorPagar(s);
                        }}
                        disabled={syncingCxpId === s.id}
                        style={{
                          backgroundColor: colors.success,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>
                          {syncingCxpId === s.id ? '⏳ Aprobando…' : '✅ Aprobar y enviar a Por Pagar'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {!esOperaciones && esPendienteRevisionCompras(s) && canWrite ? (
                      <TouchableOpacity
                        onPress={(e) => {
                          e?.stopPropagation?.();
                          setFlujoMotivo(s.observacion_revision || '');
                          setFlujoModal({ srv: s, tipo: 'observar' });
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.warning,
                          borderRadius: radius.pill,
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '800' }}>
                          ⚠️ Devolver con observación
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  {esOrigenOperaciones(s) ? (
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                      👷 Cargado por Operaciones{s.solicitado_por_nombre ? `: ${s.solicitado_por_nombre}` : ''}
                      {s.revisado_por_nombre ? ` · Revisado por: ${s.revisado_por_nombre}` : ''}
                    </Text>
                  ) : null}
                  {s.observacion_revision ? (
                    <View style={{ marginTop: 4, padding: 6, borderRadius: radius.sm, backgroundColor: colors.warningSoftBg, borderLeftWidth: 3, borderLeftColor: colors.warning }}>
                      <Text style={{ color: colors.warningSoftText, fontSize: 11.5, fontWeight: '800' }}>
                        💬 Observación: {s.observacion_revision}
                      </Text>
                    </View>
                  ) : null}
                  {(() => {
                    const planCta = normalizarPlan((cta as any)?.plan_pago ?? null);
                    if (!condSrv && !notaSrv && !planCta) return null;
                    return (
                    <View style={{ marginTop: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderLeftWidth: 3, borderLeftColor: condSrv ? colors.accent : colors.brand, gap: 2 }}>
                      {condSrv ? (
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>💳 Condiciones: </Text>
                          <Text style={{ fontWeight: '700' }}>{condSrv}</Text>
                        </Text>
                      ) : null}
                      {notaSrv ? (
                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>📝 Nota: </Text>
                          {notaSrv}
                        </Text>
                      ) : null}
                      {planCta?.partes?.length ? (
                        <View style={{ marginTop: 2, gap: 1 }}>
                          <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>📋 Plan de pago:</Text>
                          {planCta.partes.map((p, i) => (
                            <Text key={p.id || i} style={{ color: colors.text, fontSize: 11.5 }}>{i + 1}) {lineaParte(p, Number(s.alicuota_iva) || null)}</Text>
                          ))}
                        </View>
                      ) : null}
                    </View>
                    );
                  })()}
                </View>
              }
              detail={() => (
                <>
                  {(s.items || []).map((l, i) => {
                    const rubroIcon = l.tipo_gasto === 'repuesto' ? '🔩 Repuesto' : '👷 Mano de Obra';
                    return (
                      <View key={i} style={{ paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                        <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>
                          {i + 1}. {l.machine_label || (l.area_obra ? `🧱 OBRA: ${l.area_obra}` : l.categoria)}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>
                          {rubroIcon} · {l.sistema || l.categoria}{l.tipo ? ` (${l.tipo})` : ''} — {l.qty} × {usd(l.price)} ={' '}
                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>
                            {usd((Number(l.qty) || 0) * (Number(l.price) || 0))}
                          </Text>
                          {l.usa_inventario && l.item_name ? ` · 📦 Almacén: ${l.item_name}` : ''}
                        </Text>
                        {l.detalle ? <Text style={{ color: colors.text, fontSize: 11.5, marginTop: 2 }}>🔧 {l.detalle}</Text> : null}
                      </View>
                    );
                  })}
                  {desgloseSrv.cantRepuestos > 0 && desgloseSrv.cantManoObra > 0 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 5, paddingHorizontal: 8, marginTop: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
                      <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>👷 Subtotal Mano de Obra: {usd(desgloseSrv.subtotalManoObra)}</Text>
                      <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>🔩 Subtotal Repuestos Proveedor: {usd(desgloseSrv.subtotalRepuestos)}</Text>
                    </View>
                  ) : null}
                  {Number(s.alicuota_iva) > 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>
                      🧾 Incluye IVA ({s.alicuota_iva}%) · Total facturado: {usd(s.total)}
                    </Text>
                  ) : null}
                  {(() => {
                    const islrCard = resolverDesgloseIslrCuenta({
                      nota: s.note,
                      montoCuentaUsd: Number(s.total) || 0,
                      alicuotaIva: Number(s.alicuota_iva) || null,
                    });
                    return islrCard ? <IslrDesgloseCard desglose={islrCard} empresaNombre={companyName(s.company_id)} compact /> : null;
                  })()}
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                    <TouchableOpacity
                      onPress={imprimirOrdenServicio}
                      style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>🖨️ PDF Orden / Desglose</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void abrirMensajeServicio(s)}
                      style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#16A34A', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                    >
                      <Text style={{ color: '#15803D', fontWeight: '800', fontSize: 13 }}>📲 Mensaje / PDF de pago</Text>
                    </TouchableOpacity>
                    {docsFactura.map((df, dIdx) => (
                      <TouchableOpacity
                        key={`${df.url}-${dIdx}`}
                        onPress={() => verFactura(s, dIdx)}
                        style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                          📎 Ver factura{docsFactura.length > 1 ? ` #${dIdx + 1}` : ''}{df.kind === 'pdf' ? ' (PDF)' : ''}{df.origen === 'servicio_hermano' && df.origenCodigo ? ` · ${df.origenCodigo}` : ''}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    {canWrite && (!esOperaciones || puedeOperacionesEditarServicio(s)) ? (
                      <>
                        <TouchableOpacity
                          onPress={() => abrirSubirFacturaRapida(s)}
                          style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                            🧾 {tieneFactura ? 'Subir / Cambiar factura' : 'Subir factura'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => abrirEditar(s)}
                          style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>✏️ Editar</Text>
                        </TouchableOpacity>
                        {esOperaciones ? (
                          <TouchableOpacity
                            onPress={() => {
                              setFlujoMotivo('');
                              setFlujoModal({ srv: s, tipo: 'anular' });
                            }}
                            style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>🚫 Anular envío</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            onPress={() => eliminarServicio(s)}
                            disabled={deletingId === s.id}
                            style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center', opacity: deletingId === s.id ? 0.6 : 1 }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>
                              {deletingId === s.id ? '⏳ Eliminando…' : '🗑️ Eliminar'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </>
                    ) : null}
                  </View>
                </>
              )}
            />
          );
        };

        const itemsVistaSrv: OrdenVistaItem<ServicioRecord>[] = srvFiltrados.map((s) => {
          const primer = s.items?.[0];
          const cta = buscarCuentaDeServicio(s);
          const docsFac = indiceFacturas.porServicioId.get(s.id) ?? [];
          const tieneFac = docsFac.length > 0;
          const doc0 = docsFac[0] ?? null;
          const fechaIso = s.service_date || s.created_at || '';
          const fechaCorta = fechaIso ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '—';
          const estPagado = cta?.estado === 'pagada';
          return {
            id: s.id,
            origen: 'servicios',
            codigo: s.numero_factura ? `${s.code} · F-${s.numero_factura}` : s.code || 'SRV',
            titulo: primer ? `${primer.sistema || primer.categoria}${primer.tipo ? ` · ${primer.tipo}` : ''}` : 'Servicio',
            empresaNombre: companyName(s.company_id),
            solicitanteNombre: '',
            proveedorNombre: supplierName(s.supplier_id),
            maquinariaTexto: primer?.machine_label || (primer?.area_obra ? `OBRA: ${primer.area_obra}` : null),
            itemsCount: s.items?.length || 0,
            estadoCodigo: estPagado ? 'pagado' : 'recibido',
            estadoLabel: estPagado ? '✅ Pagado' : cta ? '🕓 En Por Pagar' : '🧰 Servicio',
            estadoTono: estPagado ? 'success' : cta ? 'warning' : 'info',
            columnaId: estPagado ? 'pagado' : 'completado',
            montoUsd: Number(s.total) || 0,
            saldoUsd: Number(s.total) || 0,
            monedaBadge: tieneFac
              ? doc0?.origen === 'servicio_hermano' && doc0.origenCodigo
                ? `🧾 Factura (${doc0.origenCodigo})`
                : '🧾 Con factura'
              : '⚠️ Sin factura',
            montoBsTexto: null,
            prioridad: null,
            esUrgente: false,
            motivoUrgencia: null,
            fechaIso,
            fechaCorta,
            raw: s,
          };
        });

        const detalleSrv = detalleSrvId ? srvFiltrados.find((x) => x.id === detalleSrvId) ?? null : null;
        const gruposFiltrados = (() => {
          const m = new Map<string, { key: string; name: string; items: ServicioRecord[] }>();
          srvFiltrados.forEach((s) => {
            const k = s.company_id ?? '__none__';
            const g = m.get(k) ?? { key: k, name: companyName(s.company_id), items: [] };
            g.items.push(s);
            m.set(k, g);
          });
          return [...m.values()].sort((a, b) => cmpText(a.name, b.name));
        })();

        return (
          <>
            {barraFiltroFacturas}
            {modoVista === 'lista' ? (
              <ComprasListaTable filas={construirFilasLista(itemsVistaSrv).filas} onSelectItem={(it) => setDetalleSrvId(it.id)} />
            ) : (
              gruposFiltrados.map((grp) => (
                <AccordionGroup key={grp.key} title={grp.name} count={grp.items.length}>
                  {grp.items.map((s) => renderTarjetaServicio(s, false))}
                </AccordionGroup>
              ))
            )}
            <ComprasDetalleModal
              visible={Boolean(detalleSrv)}
              titulo={detalleSrv ? `🧰 ${detalleSrv.code} · Servicio y Mano de Obra` : ''}
              subtitulo={detalleSrv ? `${companyName(detalleSrv.company_id)} · ${supplierName(detalleSrv.supplier_id)}` : null}
              onClose={() => setDetalleSrvId(null)}
            >
              {detalleSrv ? renderTarjetaServicio(detalleSrv, true) : null}
            </ComprasDetalleModal>
          </>
        );
      })()}

      {/* ── Formulario Nuevo / Editar Servicio y Mano de Obra ── */}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editingId ? `Editar ${editingCode || 'servicio'}` : 'Registrar servicio o mano de obra'}</SectionTitle>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>1. Empresa *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {generalCompanies(companies).map((c) => chip(c.name, company === c.id, () => setCompany(c.id)))}
              </View>
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                2. Mecánico / Proveedor / Maestro de Obra (quien cobra)
              </Text>
              <SupplierListPicker
                items={suppliers}
                value={supplier || null}
                onChange={(id) => {
                  setSupplier(id ?? '');
                  if (id) setEnviarPorPagar(true);
                }}
                allowNone
                noneLabel="— Sin proveedor (taller interno)"
                onCreateNew={canWrite ? crearProveedorRapido : undefined}
                creatingNew={creandoProv}
                createPlaceholder="Nombre del nuevo mecánico o proveedor…"
              />

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 145 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>Fecha del trabajo</Text>
                  {input(serviceDate, setServiceDate, 'AAAA-MM-DD')}
                </View>
                <View style={{ flex: 1, minWidth: 165 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>N° Factura / Talonario (opcional)</Text>
                  {input(numeroFactura, (t) => setNumeroFactura(t.toUpperCase()), 'Ej. FACT-0045', { autoCapitalize: 'characters' })}
                </View>
              </View>
            </Card>

            {/* Renglones por equipo / reparación */}
            {items.map((it, i) => {
              const destinoActual: DestinoServicio =
                it.destino_tipo || (it.vehicle_id ? 'vehiculo' : it.area_obra ? 'obra' : 'maquinaria');
              const rubroActual: TipoGastoServicio = it.tipo_gasto || 'mano_obra';

              return (
                <Card key={i}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 14 }}>
                      Trabajo / Renglón #{i + 1}
                    </Text>
                    {items.length > 1 ? (
                      <TouchableOpacity onPress={() => removeLine(i)}>
                        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Quitar renglón</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Destino del gasto */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    ¿En qué se realizó el trabajo?
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                    {DESTINOS_SERVICIO.map((d) => {
                      const act = destinoActual === d.key;
                      return (
                        <TouchableOpacity
                          key={d.key}
                          onPress={() => {
                            setItem(i, {
                              destino_tipo: d.key,
                              machinery_id: d.key === 'maquinaria' ? it.machinery_id : null,
                              vehicle_id: d.key === 'vehiculo' ? it.vehicle_id : null,
                              area_obra: d.key === 'obra' ? it.area_obra || 'BASE GENERAL' : null,
                              machine_label: d.key === destinoActual ? it.machine_label : '',
                              placa: d.key === destinoActual ? it.placa : null,
                              categoria: d.categoriaSugerida,
                              sistema: d.key === 'obra' ? 'OBRA CIVIL / CONSTRUCCION' : it.sistema || 'MOTOR',
                            });
                          }}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: act ? colors.brand : colors.border,
                            backgroundColor: act ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                            {d.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Selector según el destino */}
                  {destinoActual === 'maquinaria' ? (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        🚜 Maquinaria o Camión (con Placa y Serial) *
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setMachQ('');
                          setPickMachFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: it.machinery_id ? colors.brand : colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                        }}
                      >
                        <Text style={{ color: it.machine_label ? colors.text : colors.muted, fontSize: 13, fontWeight: it.machine_label ? '800' : '400' }}>
                          🚜 {it.machine_label || 'Toca para buscar maquinaria o camión por código, placa o serial…'}
                        </Text>
                      </TouchableOpacity>
                      {it.machine_label ? (
                        <TouchableOpacity onPress={() => setItem(i, { machinery_id: null, placa: null, machine_label: '' })}>
                          <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>✕ Quitar equipo seleccionado</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : destinoActual === 'vehiculo' ? (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        🚗 Carro, Camioneta o Moto (con Placa) *
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setVehQ('');
                          setNuevoVehOpen(false);
                          setPickVehFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: it.vehicle_id ? colors.brand : colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                        }}
                      >
                        <Text style={{ color: it.machine_label ? colors.text : colors.muted, fontSize: 13, fontWeight: it.machine_label ? '800' : '400' }}>
                          🚗 {it.machine_label || 'Toca para elegir o registrar carro / moto (con placa)…'}
                        </Text>
                      </TouchableOpacity>
                      {it.machine_label ? (
                        <TouchableOpacity onPress={() => setItem(i, { vehicle_id: null, placa: null, machine_label: '' })}>
                          <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>✕ Quitar vehículo seleccionado</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <View style={{ marginBottom: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                        🧱 Frente de Obra / Área de Construcción *
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                        {AREAS_OBRA_SUGERIDAS.map((ar) => {
                          const on = norm(it.area_obra) === norm(ar);
                          return (
                            <TouchableOpacity
                              key={ar}
                              onPress={() => setItem(i, { area_obra: ar, machine_label: etiquetaObraDestino(ar) })}
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.brand : colors.border,
                                backgroundColor: on ? colors.brand : colors.surfaceAlt,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>{ar}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {input(
                        it.area_obra ?? '',
                        (t) => setItem(i, { area_obra: t.toUpperCase(), machine_label: etiquetaObraDestino(t) }),
                        'Escribe la obra o área (ej. REPARACIÓN DE PARED GALPÓN)…',
                        { autoCapitalize: 'characters' },
                      )}
                    </View>
                  )}

                  {/* Rubro: Mano de Obra vs Repuesto */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    Tipo de gasto en este renglón
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
                    {[
                      { k: 'mano_obra' as const, lbl: '👷 Mano de Obra / Servicio' },
                      { k: 'repuesto' as const, lbl: '🔩 Repuesto / Rectificación / Insumo' },
                    ].map((r) => {
                      const on = rubroActual === r.k;
                      return (
                        <TouchableOpacity
                          key={r.k}
                          onPress={() => {
                            const patch: Partial<ServicioItem> = { tipo_gasto: r.k };
                            if (r.k === 'repuesto' && (!it.tipo || it.tipo === 'MANO DE OBRA MECANICA')) {
                              patch.tipo = 'REPUESTO EXTERNO (PROVEEDOR)';
                            } else if (r.k === 'mano_obra' && it.tipo === 'REPUESTO EXTERNO (PROVEEDOR)') {
                              patch.tipo = 'MANO DE OBRA MECANICA';
                            }
                            setItem(i, patch);
                          }}
                          style={{
                            flex: 1,
                            minWidth: 150,
                            borderRadius: radius.md,
                            borderWidth: 1,
                            borderColor: on ? colors.accent : colors.border,
                            backgroundColor: on ? colors.accent : colors.surfaceAlt,
                            paddingVertical: 8,
                            paddingHorizontal: 10,
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ color: on ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                            {r.lbl}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Sistema intervenido (botones rápidos flexWrap) */}
                  <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                    Parte / Sistema reparado (toca uno)
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                    {SISTEMAS_INTERVENCION.filter((s) => (destinoActual === 'obra' ? Boolean(s.aplicaObra) : true)).map((s) => {
                      const on = norm(it.sistema) === norm(s.key);
                      return (
                        <TouchableOpacity
                          key={s.key}
                          onPress={() =>
                            setItem(i, {
                              sistema: s.key,
                              tipo: it.tipo && it.tipo !== 'MANO DE OBRA MECANICA' ? it.tipo : s.key,
                            })
                          }
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {s.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Categoría y Tipo personalizables */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    <View style={{ flex: 1, minWidth: 155 }}>
                      <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 3 }}>Categoría *</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCatQ('');
                          setCatPick({ i, field: 'categoria' });
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: it.categoria ? colors.text : colors.muted, fontSize: 12.5, fontWeight: it.categoria ? '700' : '400', flex: 1 }} numberOfLines={1}>
                          {it.categoria || 'Elegir categoría…'}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>▾</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flex: 1, minWidth: 155 }}>
                      <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 3 }}>
                        {rubroActual === 'repuesto' ? 'Tipo de repuesto / rectificación' : 'Subtipo / Trabajo'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setCatQ('');
                          setCatPick({ i, field: 'tipo' });
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: it.tipo ? colors.text : colors.muted, fontSize: 12.5, fontWeight: it.tipo ? '700' : '400', flex: 1 }} numberOfLines={1}>
                          {it.tipo || 'Elegir tipo…'}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>▾</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {rubroActual === 'repuesto' ? (
                    <View style={{ marginTop: spacing.sm, padding: 8, borderRadius: radius.sm, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder }}>
                      <Text style={{ color: colors.infoSoftText, fontSize: 11.5, fontWeight: '800' }}>
                        🔩 Repuesto / insumo suministrado por el mecánico o proveedor (se suma en su propio subtotal aparte de la mano de obra)
                      </Text>
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        {rubroActual === 'repuesto' ? 'Cantidad (CANT.)' : 'Cantidad'}
                      </Text>
                      {input(
                        textoDeCampo(crudo[claveCrudo(i, 'qty')], it.qty),
                        (t) => onNumero(i, 'qty', t),
                        '1',
                        { keyboardType: 'decimal-pad', inputMode: 'decimal' },
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3 }}>
                        {rubroActual === 'repuesto' ? 'Monto unitario repuesto (US$)' : 'Precio unitario (US$)'}
                      </Text>
                      {input(
                        textoDeCampo(crudo[claveCrudo(i, 'price')], it.price),
                        (t) => onNumero(i, 'price', t),
                        '0,00',
                        { keyboardType: 'decimal-pad', inputMode: 'decimal' },
                      )}
                    </View>
                  </View>
                  <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800', marginTop: 4, textAlign: 'right' }}>
                    Subtotal renglón: {usd((Number(it.qty) || 0) * (Number(it.price) || 0))}
                  </Text>

                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 3, marginTop: spacing.xs }}>
                    {rubroActual === 'repuesto'
                      ? 'Descripción del repuesto suministrado por el proveedor *'
                      : '¿Qué se le reparó o hizo exactamente? (detalle para el reporte)'}
                  </Text>
                  {input(
                    it.detalle,
                    (t) => setItem(i, { detalle: t }),
                    rubroActual === 'repuesto'
                      ? 'Ej. Kit de empacaduras de cámara para motor Payloader XCMG…'
                      : 'Ej. Reparación de cajetín de dirección, cambio de estopera y ajuste…',
                    { autoCapitalize: 'sentences' },
                  )}

                  {!esOperaciones ? (
                    <TouchableOpacity
                      onPress={() => setItem(i, { usa_inventario: !it.usa_inventario, item_id: null, item_name: '' })}
                      activeOpacity={0.8}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm }}
                    >
                      <Text style={{ fontSize: 15 }}>{it.usa_inventario ? '☑️' : '⬜'}</Text>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
                        📦 Usa repuesto o filtro de nuestro Almacén (descuenta del stock)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {!esOperaciones && it.usa_inventario ? (
                    <>
                      <TouchableOpacity
                        onPress={() => {
                          setInvQ('');
                          setPickInvFor(i);
                        }}
                        style={{
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          marginTop: spacing.xs,
                        }}
                      >
                        <Text style={{ color: it.item_name ? colors.text : colors.muted, fontSize: 13, fontWeight: it.item_name ? '700' : '400' }}>
                          📦 {it.item_name || 'Busca el filtro o repuesto del inventario…'}
                        </Text>
                      </TouchableOpacity>
                      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>
                        Se descontará {it.qty || 0} unidad(es) del stock al guardar.
                      </Text>
                    </>
                  ) : null}
                </Card>
              );
            })}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
              <TouchableOpacity
                onPress={() => addLine('mano_obra')}
                style={{
                  flexGrow: 1,
                  minWidth: 180,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                  ＋ 👷 Agregar Mano de Obra / Trabajo
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => addLine('repuesto')}
                style={{
                  flexGrow: 1,
                  minWidth: 180,
                  backgroundColor: colors.infoSoftBg,
                  borderWidth: 1,
                  borderColor: colors.infoSoftBorder,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.infoSoftText, fontWeight: '900', fontSize: 12.5 }}>
                  ＋ 🔩 Agregar Repuesto del Proveedor
                </Text>
              </TouchableOpacity>
            </View>

            {/* IVA y Totales diferenciados */}
            <Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>🧾 Impuesto (IVA)</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[
                    { v: 0, lbl: 'Sin IVA (0%)' },
                    { v: 16, lbl: '+ IVA 16%' },
                  ].map((opt) => {
                    const act = alicuotaIva === opt.v;
                    return (
                      <TouchableOpacity
                        key={opt.v}
                        onPress={() => setAlicuotaIva(opt.v)}
                        style={{
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: act ? colors.brand : colors.border,
                          backgroundColor: act ? colors.brand : colors.surfaceAlt,
                          paddingHorizontal: 11,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{opt.lbl}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={{ marginTop: 8, alignItems: 'flex-end', gap: 2 }}>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                  👷 Mano de Obra / Servicios ({desgloseForm.cantManoObra}): {usd(desgloseForm.subtotalManoObra)}
                </Text>
                {desgloseForm.cantRepuestos > 0 || desgloseForm.subtotalRepuestos > 0 ? (
                  <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800' }}>
                    🔩 Repuestos del Proveedor ({desgloseForm.cantRepuestos}): {usd(desgloseForm.subtotalRepuestos)}
                  </Text>
                ) : null}
                {alicuotaIva > 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    Subtotal: {usd(subtotalForm)} · IVA ({alicuotaIva}%): {usd(ivaMontoForm)}
                  </Text>
                ) : null}
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 16, marginTop: 2 }}>
                  Total General: {usd(totalConIvaForm)}
                </Text>
                <IslrRetencionField
                  activo={islrCfg.activo}
                  codigo={islrCfg.codigo}
                  pct={islrCfg.pct}
                  onChange={setIslrCfg}
                  empresaNombre={company ? companyName(company) : null}
                  alertaServicios
                  totalFacturaUsd={totalConIvaForm}
                  baseImponibleUsd={subtotalForm}
                  alicuotaIva={alicuotaIva}
                />
              </View>
            </Card>

            {/* Factura con Cámara Y Galería (Regla 4) */}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
                📎 Foto o archivo de Factura / Talonario (opcional)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <TouchableOpacity
                  onPress={tomarFotoFacturaCamara}
                  disabled={subiendo}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.md,
                    alignItems: 'center',
                    opacity: subiendo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendo ? '⏳ Subiendo…' : '📷 Tomar foto (Cámara)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={adjuntarFacturaArchivo}
                  disabled={subiendo}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.md,
                    alignItems: 'center',
                    opacity: subiendo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendo ? '⏳ Subiendo…' : '🖼️ Galería o PDF'}
                  </Text>
                </TouchableOpacity>
              </View>
              {factura ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    ✓ Adjunto: {factura.name}
                  </Text>
                  <TouchableOpacity onPress={() => setFactura(null)}>
                    <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Quitar</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </Card>

            {/* Enlace automático a Cuentas por Pagar / Flujo de Revisión */}
            <Card>
              {esOperaciones ? (
                <View style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warning, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 12.5 }}>
                    ⏳ Se enviará primero a Revisión de Jefa de Compras
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                    No pasa directo a Cuentas por Pagar hasta que Diana lo revise y apruebe. Mientras siga pendiente u observado podrás editarlo o anularlo aquí mismo.
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setEnviarPorPagar((v) => !v)}
                  activeOpacity={0.8}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm }}
                >
                  <Text style={{ fontSize: 18 }}>{enviarPorPagar ? '☑️' : '⬜'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.brandText, fontSize: 13.5, fontWeight: '900' }}>
                      💸 Enviar automáticamente a Cuentas por Pagar
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                      Guarda cada máquina (con placa) y reparación en «Por Pagar» para controlar abonos y emitir el reporte de este mecánico por equipo.
                    </Text>
                  </View>
                </TouchableOpacity>
              )}

              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginBottom: 4 }}>
                💳 Condiciones de pago (opcional)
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
                        const dias = detectarDiasCreditoChip(chipLabel);
                        if (dias !== null && !activo) {
                          setVencePorPagar(masDiasISO(serviceDate || todayISO(), dias));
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
              {input(condicionesPago, (t) => setCondicionesPago(t.toUpperCase()), 'EJ. CONTADO / BCV / 50% ADELANTO…', {
                autoCapitalize: 'characters',
              })}

              {enviarPorPagar ? (
                <View style={{ marginTop: spacing.xs }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 3 }}>
                    Fecha de vencimiento en Por Pagar (AAAA-MM-DD, opcional)
                  </Text>
                  {input(vencePorPagar, setVencePorPagar, 'Sin fecha = no vence')}
                </View>
              ) : null}

              {PLAN_PAGO_ACTIVO ? (
                <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>📋 Plan de pago</Text>
                    <TouchableOpacity onPress={() => setPlanModalOpen(true)}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{planPago ? '✏️ Editar' : '+ Definir cómo se paga'}</Text>
                    </TouchableOpacity>
                  </View>
                  {planPago?.partes?.length ? planPago.partes.map((p, i) => (
                    <Text key={p.id || i} style={{ color: colors.text, fontSize: 12 }}>
                      {i + 1}) {lineaParte(p, Number(alicuotaIva) > 0 ? Number(alicuotaIva) : null)}
                    </Text>
                  )) : (
                    <Text style={{ color: colors.muted, fontSize: 11 }}>Sin plan: se paga todo junto. Defínelo si una parte va en Bs y otra en $, USDT o Zelle.</Text>
                  )}
                </View>
              ) : null}
            </Card>

            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>📝 Nota adicional para Pagos / Gerencia (opcional)</Text>
              {input(note, (t) => setNote(t.toUpperCase()), 'OBSERVACIÓN…', { autoCapitalize: 'characters' })}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: editingId ? spacing.sm : spacing.xl }}>
              <TouchableOpacity
                onPress={resetForm}
                style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={crear}
                disabled={busy}
                style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
                  {busy ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Guardar servicio'}
                </Text>
              </TouchableOpacity>
            </View>

            {editingId && canWrite ? (
              (() => {
                const srvActual = servicios.find((x) => x.id === editingId);
                if (!srvActual) return null;
                return (
                  <TouchableOpacity
                    onPress={() => eliminarServicio(srvActual)}
                    disabled={deletingId === srvActual.id || busy}
                    style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginBottom: spacing.xl, opacity: deletingId === srvActual.id || busy ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '800' }}>
                      {deletingId === srvActual.id ? '⏳ Eliminando…' : `🗑️ Eliminar servicio ${srvActual.code}`}
                    </Text>
                  </TouchableOpacity>
                );
              })()
            ) : null}
          </ScrollView>

          {/* Selector de MAQUINARIA / CAMIÓN (siempre con PLACA y buscador) */}
          <Modal visible={pickMachFor !== null} animationType="slide" onRequestClose={() => setPickMachFor(null)}>
            <Screen>
              <SectionTitle>🚜 Elegir Maquinaria o Camión</SectionTitle>
              {input(machQ, setMachQ, 'Busca por código (ej. Payloader), placa, serial (ej. 0889), marca o modelo…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {machFiltradas.map((m) => {
                  const lbl = etiquetaMaquinariaConPlaca(m);
                  return (
                    <TouchableOpacity
                      key={m.id}
                      onPress={() => {
                        if (pickMachFor !== null) {
                          setItem(pickMachFor, {
                            destino_tipo: 'maquinaria',
                            machinery_id: m.id,
                            vehicle_id: null,
                            area_obra: null,
                            placa: placaVisible(m.plate),
                            machine_label: lbl,
                          });
                        }
                        setPickMachFor(null);
                      }}
                      style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                        🚜 {m.code}{m.identifier ? ` #${m.identifier}` : ''} · Placa: {placaVisible(m.plate)}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {[m.serial && `Serial: ${m.serial}`, m.marca, m.modelo, m.company?.name].filter(Boolean).join(' · ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {machFiltradas.length === 0 ? (
                  <Text style={{ color: colors.muted, marginTop: spacing.md }}>Ninguna máquina coincide con «{machQ}».</Text>
                ) : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickMachFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Selector de VEHÍCULO / CARRO / MOTO (con PLACA + Alta rápida) */}
          <Modal visible={pickVehFor !== null} animationType="slide" onRequestClose={() => setPickVehFor(null)}>
            <Screen>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: spacing.xs }}>
                <SectionTitle>🚗 Elegir Carro, Camioneta o Moto</SectionTitle>
                {canWrite ? (
                  <TouchableOpacity
                    onPress={() => setNuevoVehOpen((v) => !v)}
                    style={{ backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill }}
                  >
                    <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>
                      {nuevoVehOpen ? 'Cerrar alta' : '＋ Registrar vehículo / moto'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {nuevoVehOpen ? (
                <Card>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: 6 }}>
                    Registrar rápido nuevo vehículo o moto
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {TIPOS_VEHICULO_RAPIDOS.map((tv) => {
                      const act = nvTipo === tv;
                      return (
                        <TouchableOpacity
                          key={tv}
                          onPress={() => setNvTipo(tv)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: act ? colors.brand : colors.border,
                            backgroundColor: act ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 11,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>{tv}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={{ gap: 6 }}>
                    {input(nvNombre, (t) => setNvNombre(t.toUpperCase()), 'Nombre o descripción * (ej. MOTO MENSAJERÍA / COROLLA)', { autoCapitalize: 'characters' })}
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <View style={{ flex: 1 }}>{input(nvPlaca, (t) => setNvPlaca(t.toUpperCase()), 'Placa (o dejar vacío = SIN PLACA)', { autoCapitalize: 'characters' })}</View>
                      <View style={{ flex: 1 }}>{input(nvMarca, (t) => setNvMarca(t.toUpperCase()), 'Marca (ej. BERA, TOYOTA)', { autoCapitalize: 'characters' })}</View>
                    </View>
                    {input(nvModelo, (t) => setNvModelo(t.toUpperCase()), 'Modelo (opcional, ej. SBR 150, HILUX)', { autoCapitalize: 'characters' })}
                    <TouchableOpacity
                      onPress={crearVehiculoRapido}
                      disabled={creandoVeh}
                      style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', opacity: creandoVeh ? 0.6 : 1 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                        {creandoVeh ? 'Guardando…' : '✓ Guardar y elegir este vehículo'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ) : null}

              {input(vehQ, setVehQ, 'Busca por nombre, placa, tipo (moto/carro), marca o modelo…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {vehFiltrados.map((v) => {
                  const lbl = etiquetaVehiculoConPlaca(v);
                  const esMoto = norm(v.vehicle_type).includes('MOTO') || norm(v.name).includes('MOTO');
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => {
                        if (pickVehFor !== null) {
                          setItem(pickVehFor, {
                            destino_tipo: 'vehiculo',
                            vehicle_id: v.id,
                            machinery_id: null,
                            area_obra: null,
                            placa: placaVisible(v.plate),
                            machine_label: lbl,
                            categoria: esMoto ? 'MANTENIMIENTO DE MOTOS' : 'MANTENIMIENTO DE VEHICULOS',
                          });
                        }
                        setPickVehFor(null);
                      }}
                      style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                        {esMoto ? '🏍️' : '🚗'} {v.name || v.vehicle_type || 'VEHÍCULO'} · Placa: {placaVisible(v.plate)}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>
                        {[v.vehicle_type, v.brand, v.model, v.serial && `Serial: ${v.serial}`].filter(Boolean).join(' · ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {vehFiltrados.length === 0 ? (
                  <Text style={{ color: colors.muted, marginTop: spacing.md }}>
                    No se encontraron vehículos. Usa «＋ Registrar vehículo / moto» arriba para agregarlo en 1 paso.
                  </Text>
                ) : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickVehFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Selector de REPUESTO del inventario */}
          <Modal visible={pickInvFor !== null} animationType="slide" onRequestClose={() => setPickInvFor(null)}>
            <Screen>
              <SectionTitle>📦 Elegir repuesto o filtro del inventario</SectionTitle>
              {input(invQ, setInvQ, 'Busca el repuesto…')}
              <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                {invFiltrados.map((it) => (
                  <TouchableOpacity
                    key={it.id}
                    onPress={() => {
                      if (pickInvFor !== null) setItem(pickInvFor, { item_id: it.id, item_name: it.name });
                      setPickInvFor(null);
                    }}
                    style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{it.name}</Text>
                    {it.unit ? <Text style={{ color: colors.muted, fontSize: 12 }}>{it.unit}</Text> : null}
                  </TouchableOpacity>
                ))}
                {invFiltrados.length === 0 ? <Text style={{ color: colors.muted, marginTop: spacing.md }}>Sin resultados.</Text> : null}
              </ScrollView>
              <TouchableOpacity
                onPress={() => setPickInvFor(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>

          {/* Desplegable de CATEGORÍA / TIPO */}
          <Modal visible={catPick !== null} animationType="slide" onRequestClose={() => setCatPick(null)}>
            <Screen>
              <SectionTitle>{catPick?.field === 'tipo' ? 'Tipo de trabajo' : 'Categoría del servicio'}</SectionTitle>
              {input(catQ, (t) => setCatQ(t.toUpperCase()), 'Busca o escribe una nueva…', { autoCapitalize: 'characters' })}
              {(() => {
                const field = catPick?.field ?? 'categoria';
                const opciones = field === 'categoria' ? cats : kinds;
                const q = norm(catQ);
                const lista = q ? opciones.filter((o) => norm(o.name).includes(q)) : opciones;
                const hayExacto = opciones.some((o) => norm(o.name) === q);
                return (
                  <ScrollView style={{ marginTop: spacing.sm }} keyboardShouldPersistTaps="handled">
                    {catQ.trim() && !hayExacto ? (
                      <TouchableOpacity
                        onPress={() => elegirOpcion(field, catQ)}
                        style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      >
                        <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 14 }}>＋ Crear y usar «{catQ.trim()}»</Text>
                      </TouchableOpacity>
                    ) : null}
                    {lista.map((o) => (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => elegirOpcion(field, o.name)}
                        style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{o.name}</Text>
                      </TouchableOpacity>
                    ))}
                    {lista.length === 0 && !catQ.trim() ? (
                      <Text style={{ color: colors.muted, marginTop: spacing.md }}>Aún no hay opciones. Escribe una arriba para crearla.</Text>
                    ) : null}
                  </ScrollView>
                );
              })()}
              <TouchableOpacity
                onPress={() => setCatPick(null)}
                style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', marginTop: spacing.sm }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </Screen>
          </Modal>
        </Screen>
      </Modal>

      {/* Ver factura(s) (web + abrir original) */}
      <Modal visible={Boolean(previewState)} animationType="slide" transparent onRequestClose={() => setPreviewState(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '92%' }}>
            {(() => {
              const docAct = previewState ? previewState.docs[previewState.idx] ?? previewState.docs[0] : null;
              return (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>
                        📎 {docAct?.name || 'Factura'} · {previewState?.srv.code}
                      </Text>
                      {docAct?.origen === 'servicio_hermano' && docAct.origenCodigo ? (
                        <Text style={{ color: colors.infoSoftText, fontSize: 11.5, fontWeight: '700' }}>
                          🔗 Factura subida en {docAct.origenCodigo} (mismo proveedor y equipo)
                        </Text>
                      ) : docAct?.origen === 'cuenta_cxp' ? (
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                          💳 Adjuntada en Cuentas por Pagar
                        </Text>
                      ) : null}
                    </View>
                    {docAct?.url ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(docAct.url)}
                        style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.brand, borderRadius: radius.pill }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>↗ Abrir afuera</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => setPreviewState(null)}
                      style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>Cerrar</Text>
                    </TouchableOpacity>
                  </View>

                  {previewState && previewState.docs.length > 1 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                      {previewState.docs.map((d, idx) => {
                        const sel = idx === previewState.idx;
                        return (
                          <TouchableOpacity
                            key={`${d.url}-${idx}`}
                            onPress={() => setPreviewState((prev) => (prev ? { ...prev, idx } : null))}
                            style={{
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: sel ? colors.brand : colors.border,
                              backgroundColor: sel ? colors.brand : colors.surfaceAlt,
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                            }}
                          >
                            <Text style={{ color: sel ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                              #{idx + 1} · {d.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}

                  {docAct?.url ? (
                    docAct.kind === 'pdf' ? (
                      Platform.OS === 'web' ? (
                        React.createElement('iframe', {
                          src: docAct.url,
                          style: { width: '100%', height: '70vh', border: 'none', borderRadius: 8 },
                        })
                      ) : (
                        <Text style={{ color: colors.muted }}>Abriendo PDF…</Text>
                      )
                    ) : (
                      <Image source={{ uri: docAct.url }} style={{ width: '100%', height: 460, borderRadius: radius.md }} resizeMode="contain" />
                    )
                  ) : null}
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Subir o vincular factura directo desde la tarjeta del servicio (sincronizado con Por Pagar y Aires) */}
      <Modal visible={Boolean(subirFacSrv)} animationType="slide" transparent onRequestClose={() => setSubirFacSrv(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '90%' }}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 16, flex: 1 }}>
                  🧾 Factura de {subirFacSrv?.code} ({usd(subirFacSrv?.total ?? 0)})
                </Text>
                <TouchableOpacity
                  onPress={() => setSubirFacSrv(null)}
                  style={{ paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕ Cerrar</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
                🏭 {supplierName(subirFacSrv?.supplier_id ?? null)} · Al guardar aquí se actualiza automáticamente en Servicios y en Cuentas por Pagar.
              </Text>

              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                N° de Factura / Talonario (opcional)
              </Text>
              {input(facSrvNumero, (t) => setFacSrvNumero(t.toUpperCase()), 'Ej. FACT-0045', { autoCapitalize: 'characters' })}

              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: spacing.sm, marginBottom: 6 }}>
                Adjuntar foto o PDF de la factura
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => subirArchivoFacturaRapida('camara')}
                  disabled={subiendoFacRapida}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    alignItems: 'center',
                    opacity: subiendoFacRapida ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendoFacRapida ? '⏳ Subiendo…' : '📷 Tomar foto (Cámara)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => subirArchivoFacturaRapida('archivo')}
                  disabled={subiendoFacRapida}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    alignItems: 'center',
                    opacity: subiendoFacRapida ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    {subiendoFacRapida ? '⏳ Subiendo…' : '🖼️ Galería o PDF'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Opción para vincular una factura ya subida en otro SRV del mismo proveedor */}
              {(() => {
                if (!subirFacSrv) return null;
                const candidatosHermano = servicios.filter((h) => {
                  if (h.id === subirFacSrv.id) return false;
                  if (subirFacSrv.supplier_id && h.supplier_id && h.supplier_id !== subirFacSrv.supplier_id) return false;
                  return extraerFacturasPropiasDeServicio(h).length > 0;
                });
                if (candidatosHermano.length === 0) return null;
                const qH = norm(busqHermanoFac);
                const filtradosHerm = qH
                  ? candidatosHermano.filter((h) => {
                    const txt = [
                      h.code,
                      h.numero_factura,
                      String(h.total),
                      h.service_date,
                      ...(h.items || []).map((it) => `${it.machine_label || ''} ${it.placa || ''} ${it.area_obra || ''} ${it.detalle || ''}`),
                    ].join(' ');
                    return norm(txt).includes(qH);
                  })
                  : candidatosHermano;

                return (
                  <View style={{ marginTop: spacing.sm }}>
                    <TouchableOpacity
                      onPress={() => setMostrarVincHermano((v) => !v)}
                      style={{
                        backgroundColor: colors.infoSoftBg,
                        borderWidth: 1,
                        borderColor: colors.infoSoftBorder,
                        borderRadius: radius.md,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 7,
                      }}
                    >
                      <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 12 }}>
                        🔗 {mostrarVincHermano ? 'Ocultar lista' : `Vincular factura ya subida en otro Servicio (${candidatosHermano.length})`}
                      </Text>
                    </TouchableOpacity>
                    {mostrarVincHermano ? (
                      <View style={{ marginTop: 6, padding: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
                        {input(busqHermanoFac, setBusqHermanoFac, 'Buscar SRV por código, monto, fecha, máquina o placa…')}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {filtradosHerm.slice(0, 24).map((h) => {
                            const eqH = (h.items || [])
                              .map((it) => it.machine_label || (it.area_obra ? `OBRA: ${it.area_obra}` : ''))
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <TouchableOpacity
                                key={h.id}
                                onPress={() => vincularFacturaDeHermano(h)}
                                style={{
                                  width: '100%',
                                  backgroundColor: colors.surface,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                  borderRadius: radius.sm,
                                  paddingHorizontal: 9,
                                  paddingVertical: 6,
                                }}
                              >
                                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                                  📎 {h.code} · {usd(h.total)} · 📅 {String(h.service_date).slice(0, 10)}
                                </Text>
                                {eqH ? (
                                  <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>
                                    🚜 {eqH}
                                  </Text>
                                ) : null}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })()}

              {facSrvArchivos.length > 0 ? (
                <View style={{ marginTop: spacing.sm, gap: 6 }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    Archivos listos ({facSrvArchivos.length}):
                  </Text>
                  {facSrvArchivos.map((a, idx) => (
                    <View
                      key={`${a.url}-${idx}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.sm,
                        paddingHorizontal: 8,
                        paddingVertical: 6,
                      }}
                    >
                      <TouchableOpacity onPress={() => Linking.openURL(a.url)} style={{ flex: 1 }}>
                        <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {a.kind === 'pdf' ? '📄' : '🖼️'} {a.name}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setFacSrvArchivos((prev) => prev.filter((_, k) => k !== idx))}>
                        <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '800' }}>Quitar</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
                <TouchableOpacity
                  onPress={() => setSubirFacSrv(null)}
                  style={{
                    flex: 1,
                    minWidth: 120,
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={guardarFacturaRapida}
                  disabled={guardandoFacRapida || subiendoFacRapida}
                  style={{
                    flex: 2,
                    minWidth: 160,
                    backgroundColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    alignItems: 'center',
                    opacity: guardandoFacRapida || subiendoFacRapida ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13.5 }}>
                    {guardandoFacRapida ? '⏳ Guardando…' : '💾 Guardar factura y sincronizar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {planModalOpen ? (
        <PlanPagoModal
          visible
          titulo={editingCode || 'Servicio'}
          totalUsd={Number(totalConIvaForm) || 0}
          alicuotaIva={Number(alicuotaIva) > 0 ? Number(alicuotaIva) : null}
          planInicial={planPago}
          tasaBcv={null}
          onGuardar={async (plan) => { setPlanPago(plan); return true; }}
          onClose={() => setPlanModalOpen(false)}
        />
      ) : null}

      <Modal visible={Boolean(flujoModal)} transparent animationType="fade" onRequestClose={() => !guardandoFlujo && setFlujoModal(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, maxWidth: 460, width: '100%', alignSelf: 'center', gap: spacing.sm }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
              {flujoModal?.tipo === 'observar'
                ? `⚠️ Devolver ${flujoModal.srv.code} con observación`
                : `🚫 Anular envío ${flujoModal?.srv.code || ''}`}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {flujoModal?.tipo === 'observar'
                ? 'El equipo de Servicios verá esta observación y podrá corregir y reenviar el registro.'
                : 'El registro quedará marcado como anulado (sin borrarse) y saldrá de revisión.'}
            </Text>
            <TextInput
              value={flujoMotivo}
              onChangeText={setFlujoMotivo}
              placeholder={flujoModal?.tipo === 'observar' ? 'Ej. Falta foto del talonario o ajustar monto de mano de obra…' : 'Ej. Servicio duplicado / ya no se ejecutará…'}
              placeholderTextColor={colors.muted}
              multiline
              numberOfLines={3}
              style={{
                backgroundColor: colors.background,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.sm,
                color: colors.text,
                fontSize: 13,
                minHeight: 72,
                textAlignVertical: 'top',
              }}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
              <TouchableOpacity
                disabled={guardandoFlujo}
                onPress={() => setFlujoModal(null)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
              >
                <Text style={{ color: colors.muted, fontWeight: '800' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={guardandoFlujo}
                onPress={confirmarAccionFlujo}
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: flujoModal?.tipo === 'observar' ? colors.warning : colors.danger,
                  opacity: guardandoFlujo ? 0.6 : 1,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '900' }}>
                  {guardandoFlujo ? 'Guardando…' : flujoModal?.tipo === 'observar' ? 'Enviar observación' : 'Confirmar anulación'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {mensajeSrv && datosMensajeDeServicio ? (
        <MensajeCuentaModal
          visible
          datos={[datosMensajeDeServicio]}
          usuarioId={session?.user?.id}
          modoInicial="ficha"
          empresaTexto={companyName(mensajeSrv.company_id)}
          onClose={() => setMensajeSrv(null)}
          copiar={copiarTextoPortapapeles}
        />
      ) : null}
    </Contenedor>
  );
}
