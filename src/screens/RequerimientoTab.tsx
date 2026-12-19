// ── Requerimiento de compra ──────────────────────────────────────────────────
// Lista de productos (del inventario o NUEVOS) que se pasa al jefe para que
// APRUEBE o RECHACE la compra. Vive en el módulo COMPRAS (antes en Inventario).
// Si se aprueba con proveedor → genera orden + cuenta por pagar (trigger de BD
// `req_sync_compra`). Si se compra, se RECIBE en el inventario (genera entradas
// con el precio real). La recepción de stock sigue necesitando permiso de
// inventario. Solo los administradores aprueban/rechazan.
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Platform, Image, Linking } from 'react-native';
import PersonaRetiroPicker from '../components/PersonaRetiroPicker';
import { Screen, Card, SectionTitle, EmptyState, ExpandableCard, SkeletonList } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { IslrDesgloseCard, IslrRetencionField } from '../components/IslrRetencionField';
import {
  CONCEPTO_ISLR_SERVICIO_DEFAULT,
  ISLR_PCT_SERVICIO_DEFAULT,
  aplicarIslrEnNota,
  leerIslrDeNota,
  resolverDesgloseIslrCuenta,
} from '../lib/islrRetencion';
import { DateField } from '../components/DateField';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { usePermisosAprobacion } from '../lib/permisosAprobacion';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { useTable } from '../hooks/useTable';
import { levelMeets } from '../lib/permissions';
import { norm, onlyDecimal } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { limpiarBoilerplateNotaSolicitud } from '../lib/solicitudJustificacion';
import { construirPayloadContadoDesdeRequerimiento, construirMotivoSalidaContado, inyectarContadoMetaEnNota, reconciliarMovimientosContado, ModoInventarioContado } from '../lib/comprasDirectas';
import {
  MODULO_DEVOLVER_REQ,
  validarDevolucionPorPagarARequerimiento,
  validarMotivoDevolucionReq,
  prepararObservacionesDevolucionReq,
  limpiarItemsAlDevolverReq,
} from '../lib/requerimientoDevolucion';
import { PASOS_SIN_MIGRACION, quitarColumnas } from '../lib/salidaVehiculo';
import { invalidateTableCache } from '../lib/tableCache';
import { rawCaseField } from '../lib/fonts';
import { InventoryRequirement, RequirementLine, InventoryLevel, Company, Supplier, RequirementStatus, Machinery, Vehicle, Employee, Cuenta, AuditLog } from '../types/database';
import { exportPdf, urlToDataUri } from '../lib/pdf';
import { pickAndUploadRequirementFile, captureAndUploadPhoto, pickAndUploadDocFile, pickAndUploadRequirementFiles, pickAndUploadDocFiles, optimizarAssetParaSubir } from '../lib/photo';
import {
  FormatoAdjunto,
  empaquetarFormatosEnObservaciones,
  extraerFormatosAdjuntos,
  limpiarObservacionesFormatos,
  resolverFotoReferenciaItem,
  construirNombreDescargaFoto,
  construirUrlDescargaDirecta,
} from '../lib/formatosAdjuntos';
import * as ImagePicker from 'expo-image-picker';
import { extraerCapturaPago, limpiarNotasUsuario, empaquetarNotasConCaptura, CapturaPagoInfo } from '../lib/proveedorPago';
import { requerimientoHtml, requerimientosBulkHtml, requerimientosResumenHtml, ReqPdfData } from '../lib/requerimiento';
import { armarReqPdfData } from '../lib/requerimientoPdfDatos';
import { CotizacionesModal } from '../components/CotizacionesModal';
import {
  ComparativaCotizacionesBox,
  PillEstadoCotizaciones,
} from '../components/ComparativaCotizacionesBox';
import {
  CotizacionAlternativa,
  MonedaCotizacion,
  MONEDAS_COMUNES,
  aplicarCotizacionGanadoraARequerimiento,
  empaquetarCotizacionesEnTexto,
  extraerCotizacionesDeTexto,
  formatearMoneda,
  resolverCotizacionesCompra,
  simboloMoneda,
} from '../lib/cotizaciones';
import {
  extraerFactura,
  inyectarFacturaEnObservaciones,
  extraerReciboPago,
  inyectarReciboPagoEnObservaciones,
  extraerDespacho,
  inyectarDespachoEnObservaciones,
  extraerProveedorSugerido,
  limpiarObservacionesUsuario,
  expedienteCompletoHtml,
  type FacturaData,
  type ReciboPagoData,
  type DespachoAlmacenData,
  type EmpresaFactura,
  type ArchivoSoporte,
} from '../lib/requerimientoExpediente';
import { PlanPagoModal } from '../components/PlanPagoModal';
import { PLAN_PAGO_ACTIVO, PlanPago, normalizarPlan, lineaParte, validarPlan, advertenciaPlanGuardado, actualizarPlanABcv } from '../lib/planPago';
import { capturarPresupuestoDeFila, itemConTasaDeHoy, presupuestoOriginalDeItem, type PresupuestoOriginalItem } from '../lib/requerimientoTasa';
import { caracasPartsOf } from '../lib/caracasDay';
import { EditarSoporteReqModal, type TipoSoporteReq } from '../components/EditarSoporteReqModal';
import { machineLabel, machineMatches } from '../lib/machineLabel';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  etiquetaMaquinariaConPlaca,
  etiquetaVehiculoConPlaca,
} from '../lib/serviciosManoObra';
// 👤 Quién solicitó / quién autorizó, para qué (vehículo o maquinaria), a qué
//    área, y las observaciones del final (20-oct-2026, a pedido).
import { PersonaNominaPicker } from '../components/PersonaNominaPicker';
import { AreaDepartmentPicker } from '../components/SelectoresComprasList';
import { construirCatalogoAreas } from '../lib/selectoresCompras';
import {
  construirListaAnalistasCompras,
  construirListaMotorizadosCompras,
  esJefaComprasNombre,
  extraerDestinoCompra,
  extraerResponsableCompras,
  extraerTiempoEntrega,
  inyectarResponsableCompras,
  type PerfilBasicoCompras,
} from '../lib/comprasRolesYTiempo';
import {
  areasSugeridas, camposRequerimiento, contactoDesdeNombre, destinoLabel, personasDeNomina,
  DESTINOS, SIN_PERSONA, faltaColumnaNueva,
  type PersonaElegida, type PersonaNomina,
} from '../lib/requerimientoPersonas';
import { useBcvRate, useTasasBcv, bsFromUsd, usdFromBs, fmtBs } from '../lib/bcv';
import { formatearTasasBcv, fechaBcvLegible } from '../lib/bcvTasas';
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
  resolverColumnaRequerimiento,
  tonoDeEstadoReq,
} from '../lib/comprasVista';
import {
  calcularEstadoRequerimiento,
  indexarSincronizacionCxpPorRequerimiento,
  calcularTotalReqUsd,
  LIMITE_MONTO_GERENTE_GENERAL_USD,
  obtenerProveedorDeLinea,
  obtenerConfigAprobacionMonto,
  guardarConfigAprobacionMonto,
  ID_SIN_EMPRESA_REQ,
  resolverEmpresaRequerimiento,
  pasaFiltroEmpresasReq,
  calcularConteoEmpresasReq,
  esRequerimientoVisibleEnBandejaRequerimientos,
  esRequerimientoEnviadoAContado,
  esRequerimientoDespachado,
  esEntregaDirecta,
  extraerEntregaDirecta,
  inyectarEntregaDirectaEnObservaciones,
  puedeEditarRequerimientoCompra,
  preservarMarcasExpedienteAlEditarReq,
  sincronizarTituloRequerimientoEditado,
  sincronizarConceptoCuentaConRequerimiento,
  preservarMarcadoresSolicitudEnObservaciones,
  limpiarMarcadoresSolicitudDeTexto,
  calcularTotalesReqBs,
  type InfoEstadoRequerimiento,
  type ReglaAprobacionMonto,
} from '../lib/requerimientoFlujo';
import {
  extraerReciboPagoCuenta,
  inyectarReciboPagoEnNota,
  extraerFacturaCuenta,
  inyectarFacturaEnCuentaNota,
  CONDICIONES_PAGO_CHIPS,
  toggleChipCondicionPago,
  extraerCondicionesPago,
  limpiarCondicionesPagoDeNota,
  inyectarCondicionesPagoEnNota,
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  inyectarRevisionContadoCxpEnNota,
  inyectarIvaEnCuentaNota,
  resolverAlicuotaIvaRequerimiento,
} from '../lib/cuentasPago';
import { inyectarEmpresaEnNota } from '../lib/cuentasEmpresa';
import { PRIORIDADES_COMPRA, PRIORIDAD_COMPRA_INFO, PrioridadCompra, esPrioridadCompra, colorPrioridad, faltaColumnaSyncCompras, parcheExtrasReq, ExtrasReq } from '../lib/prioridadCompra';
import {
  anexarEventoHistorial,
  calcularDiffItemsCompra,
  construirTimelineExpediente,
  extraerDestinoDeRequerimiento,
  extraerEnvioCxp,
  fmtFechaHora,
  inyectarEnvioCxpEnTexto,
  preservarHistorialYEnvioEnTexto,
  resumirCambiosCabeceraCompra,
} from '../lib/comprasHistorico';
import { TimelineExpedienteBox } from './HistoricoComprasTab';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import {
  ConfigLimitesCompras,
  aplicarLimiteTarjetasVisibles,
  evaluarCupoRequerimientos,
  obtenerConfigLimitesCompras,
  validarOperacionConLimite,
  verificarPuedeAgregarItem,
} from '../lib/limitesCompras';
import { suscribirConfigLimitesCompras } from '../lib/limitesComprasStorage';
import { ContadorLimiteItemsBar, CupoLimiteBanner } from '../components/CupoLimiteBanner';

const usd = (n: number) => `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const qtyFmt = (n: number) => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString();
// ⚠️ 19-sep-2026: antes botaba la coma («12,50» se guardaba como 1250). Ahora punto
//    y coma valen igual; la regla vive en src/lib/numeros.ts.
const parseNum = leerNumero;
const nowISO = () => new Date().toISOString();

function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: color, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' }}>{label}</Text>
    </View>
  );
}

export interface PresupuestoItem {
  id: string;
  proveedor: string;
  concepto?: string;
  metodo_pago?: string;
  modo_precio?: 'unidad' | 'total';
  precio_usd: string;       // Precio unitario c/u en $ USD
  precio_bs: string;        // Precio unitario c/u en Bs
  total_usd?: string;       // Precio total por la cantidad del ítem en $ USD
  total_bs?: string;        // Precio total por la cantidad del ítem en Bs
  archivos?: FormatoAdjunto[]; // Uno o varios archivos/fotos de presupuesto adjuntos
  nota?: string;
  usd_manual?: boolean;
  bs_manual?: boolean;
  tasa_propia?: number;
}

export const METODOS_PAGO_COTIZACION = [
  { key: 'efectivo_usd', label: 'Efectivo USD', icon: '💵' },
  { key: 'pago_movil', label: 'Pago Móvil / Transf. Bs', icon: '📱' },
  { key: 'zelle', label: 'Zelle', icon: '⚡' },
  { key: 'transferencia_usd', label: 'Banesco Panamá / Transf. $', icon: '🏦' },
  { key: 'debito', label: 'Punto / Débito', icon: '💳' },
  { key: 'binance', label: 'Binance USDT', icon: '🟡' },
  { key: 'credito', label: 'Crédito', icon: '⏳' },
  { key: 'otro', label: 'Otro', icon: '✏️' },
];

type ReqRow = {
  key: string;
  product_id: string | null;
  name: string;
  unit: string;
  qty: string;
  modo_precio?: 'unidad' | 'total'; // 🎯 Por Unidad (c/u) o 📦 Precio Total por la cantidad
  price: string;       // Precio unitario en $ USD
  price_bs: string;    // Precio unitario en Bs (independiente para edición manual)
  total_usd?: string;  // Precio total en $ USD (cuando se coloca el total por los objetos)
  total_bs?: string;   // Precio total en Bs (cuando se coloca el total por los objetos)
  currency: 'USD' | 'VES';
  note: string;
  image_url: string;
  supplier_id?: string | null;
  supplier_name?: string | null;
  metodo_pago?: string | null;
  exento?: boolean;    // 🧾 Cuadrito Exento de IVA
  presupuestos?: PresupuestoItem[]; // 📋 Cotizaciones / Presupuestos alternos (uno o varios)
  presupuestosAbierto?: boolean;
  usd_manual?: boolean;   // true si el usuario escribió manualmente en $ USD
  bs_manual?: boolean;    // true si el usuario escribió manualmente en Bs
  tasa_propia?: number;   // Tasa Bs/$ personalizada del ítem
  tasa_manual?: string;   // Texto editable cuando el usuario escribe la tasa del ítem directamente
  tasa_abierta?: boolean; // true cuando está desplegado el editor rápido de tasa del ítem
  presupuesto_original?: PresupuestoOriginalItem | null; // 26-nov-2026: histórico, nunca se pisa
  orig?: RequirementLine | null; // Línea original al editar para no perder metadatos (received, equipo, etc.)
};
const REQ_STATUS: Record<string, { label: string; color: string; short: string }> = {
  pendiente: { label: '⏳ Pendiente (Cotización)', color: '#D97706', short: 'Pendiente (Cotización)' },
  aprobado: { label: '⏳ Pendiente por Pago', color: '#059669', short: '⏳ Pendiente por Pago' },
  esperando_recepcion: { label: '💳 Pagado · Esperando Recepción', color: '#0D9488', short: '💳 Pagado · Esperando Recepción' },
  pagado: { label: '💳 Pagado · Esperando Recepción', color: '#0D9488', short: '💳 Pagado · Esperando Recepción' },
  rechazado: { label: '❌ Rechazado', color: '#DC2626', short: 'Rechazado' },
  recibido: { label: '📦 Recibido en Almacén', color: '#16A34A', short: 'Recibido' },
  aclaratoria_solicitada: { label: '⚠️ Aclaratoria Técnica Solicitada', color: '#EA580C', short: 'En Aclaratoria' },
};
function nextReqCode(codes: (string | null | undefined)[], bump = 0): string {
  let max = 0;
  codes.forEach((c) => { const m = String(c ?? '').match(/(\d+)\s*$/); if (m) { const n = parseInt(m[1], 10); if (n > max) max = n; } });
  return 'REQ-' + String(max + 1 + bump).padStart(4, '0');
}
const dmyOf = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`; };

function ItemSupplierPicker({
  supplierId,
  supplierName,
  suppliers,
  onSelect,
}: {
  supplierId: string | null | undefined;
  supplierName?: string | null | undefined;
  suppliers: Supplier[];
  onSelect: (id: string | null, name: string | null) => void;
}) {
  const { colors } = useTheme();
  const [activo, setActivo] = useState(Boolean(supplierId));
  const [search, setSearch] = useState('');
  const [abierto, setAbierto] = useState(!supplierId);

  useEffect(() => {
    if (supplierId) {
      setActivo(true);
    }
  }, [supplierId]);

  const toggleCheck = () => {
    if (activo) {
      setActivo(false);
      setSearch('');
      setAbierto(false);
      onSelect(null, null);
    } else {
      setActivo(true);
      setAbierto(true);
    }
  };

  const selectedSupplier = suppliers.find((s) => s.id === supplierId);
  const currentName = selectedSupplier?.name || supplierName;

  const filteredSuppliers = useMemo(() => {
    const activos = suppliers.filter((s) => s.active !== false);
    if (!search.trim()) return activos;
    const q = norm(search);
    return activos.filter((s) => norm(s.name).includes(q) || (s.rif && norm(s.rif).includes(q)));
  }, [suppliers, search]);

  return (
    <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
      {/* Checkbox para activar proveedor individual */}
      <TouchableOpacity
        onPress={toggleCheck}
        activeOpacity={0.7}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor: activo ? colors.brand : colors.border,
            backgroundColor: activo ? colors.brand : colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {activo ? <Text style={{ color: colors.brandContrast, fontSize: 13, fontWeight: '900', lineHeight: 14 }}>✓</Text> : null}
        </View>
        <Text style={{ color: activo ? colors.text : colors.muted, fontSize: 12, fontWeight: activo ? '700' : '600' }}>
          Asignar proveedor específico a este ítem (compra consolidada)
        </Text>
      </TouchableOpacity>

      {/* Panel de opciones y buscador (solo si el check está activo) */}
      {activo ? (
        <View
          style={{
            marginTop: 6,
            padding: 8,
            borderRadius: radius.md,
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {supplierId && currentName ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: colors.surface,
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: colors.brand,
                marginBottom: abierto ? 8 : 0,
              }}
            >
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' }}>
                  🏢 Proveedor Asignado
                </Text>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }} numberOfLines={1}>
                  {currentName}
                </Text>
                {selectedSupplier?.rif ? (
                  <Text style={{ color: colors.muted, fontSize: 10 }}>RIF: {selectedSupplier.rif}</Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => setAbierto((v) => !v)}
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: radius.sm,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>
                    {abierto ? '▲ Cerrar' : '🔍 Cambiar'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    onSelect(null, null);
                    setAbierto(true);
                  }}
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: radius.sm,
                  }}
                >
                  <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>
                    ✕
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* Desplegable vertical con buscador */}
          {abierto || !supplierId ? (
            <View>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="🔍 Buscar proveedor por nombre o RIF…"
                placeholderTextColor={colors.muted}
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  color: colors.text,
                  fontSize: 12,
                  marginBottom: 6,
                }}
              />
              <View style={{ maxHeight: 180, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surface }}>
                <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={{ maxHeight: 180 }}>
                  {filteredSuppliers.map((s) => {
                    const sel = s.id === supplierId;
                    return (
                      <TouchableOpacity
                        key={s.id}
                        onPress={() => {
                          onSelect(s.id, s.name);
                          setAbierto(false);
                          setSearch('');
                        }}
                        style={{
                          paddingVertical: 8,
                          paddingHorizontal: 10,
                          borderBottomWidth: 1,
                          borderBottomColor: colors.border,
                          backgroundColor: sel ? colors.brand : 'transparent',
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 6 }}>
                          <Text style={{ color: sel ? colors.brandContrast : colors.text, fontSize: 12, fontWeight: sel ? '800' : '600' }} numberOfLines={1}>
                            {s.name}
                          </Text>
                          {s.rif ? (
                            <Text style={{ color: sel ? colors.brandContrast : colors.muted, fontSize: 10 }}>
                              {s.rif}
                            </Text>
                          ) : null}
                        </View>
                        {sel ? (
                          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>✓</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                  {filteredSuppliers.length === 0 ? (
                    <View style={{ padding: 12, alignItems: 'center' }}>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>Sin coincidencias para «{search}»</Text>
                    </View>
                  ) : null}
                </ScrollView>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function RequerimientoTab({ canWrite }: { canWrite: boolean }) {
  const { colors, scheme } = useTheme();
  const isDark = scheme === 'dark';
  const { session, role, fullName, appRole, moduleLevel } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const isAdmin = role === 'admin';
  // Full control de Inventario (no solo admin) también puede marcar "Recibido" —
  // pedido directo del cliente (04/08/2026): que el permiso "todos los permisos de
  // inventario" alcance para cambiar ese estado, sin depender del rol.
  const canReceive = isAdmin || levelMeets(moduleLevel('inventario'), 'full');
  const canDevolverDePorPagar = isAdmin || levelMeets(moduleLevel(MODULO_DEVOLVER_REQ), 'escritura');
  const [devolverReqTarget, setDevolverReqTarget] = useState<InventoryRequirement | null>(null);
  const [devolverMotivo, setDevolverMotivo] = useState('');
  const [devolverDesmarcarCot, setDevolverDesmarcarCot] = useState(true);
  const [devolverLimpiarPrecios, setDevolverLimpiarPrecios] = useState(false);
  const [devolverBusy, setDevolverBusy] = useState(false);
  const uid = session?.user?.id ?? null;
  const { rate } = useBcvRate();
  const { tasas: tasasBcv, error: errorTasasBcv } = useTasasBcv();
  const { data: allReqs, loading, refetch } = useTable<InventoryRequirement>('inventory_requirements', { orderBy: 'created_at', ascending: false });
  // 🔗 FLUJO ESTRICTO: Cualquier Solicitud es primero una Solicitud en `📥 Solicitudes`;
  // recién cuando se convierte en Requerimiento aparece en `📝 Requerimiento`.
  const reqsVisiblesBandeja = useMemo(
    () => (allReqs || []).filter((r) => esRequerimientoVisibleEnBandejaRequerimientos(r)),
    [allReqs]
  );
  // ⚡ Los trasladados a «Compras de Contado / Urgentes» se archivan de la lista
  // activa (sin DELETE) y solo se ven en su filtro dedicado y en el histórico.
  const reqs = useMemo(
    () => reqsVisiblesBandeja.filter((r) => !esRequerimientoEnviadoAContado(r)),
    [reqsVisiblesBandeja]
  );
  const reqsContado = useMemo(
    () => reqsVisiblesBandeja.filter((r) => esRequerimientoEnviadoAContado(r)),
    [reqsVisiblesBandeja]
  );
  // Filtro por estatus del requerimiento (enfocado en la gestión de la analista de Compras + seguimiento de Por Pagar / Almacén).
  const [filterStatus, setFilterStatus] = useState<'todos' | 'sin_proveedor' | 'sin_precio' | 'aclaratoria_solicitada' | 'listo_por_pagar' | 'pendiente' | 'esperando_aprobacion_gg' | 'aprobado' | 'esperando_recepcion' | 'rechazado' | 'enviado_contado' | 'recibido' | 'despachado' | 'entrega_directa' | 'sin_factura' | 'con_factura'>('todos');
  // Filtro por nivel de prioridad (alta, media, baja)
  const [filterPrioridad, setFilterPrioridad] = useState<'todas' | PrioridadCompra>('todas');
  const faltaPrecioDe = (r: InventoryRequirement) => r.items.some((it) => !(Number(it.est_price) > 0));
  // Búsqueda libre (código, título, nota, solicitante, empresa, nombre de los ítems) +
  // rango de fecha (por created_at, ISO AAAA-MM-DD) — se combinan con el filtro de estatus.
  const [listQuery, setListQuery] = useState('');
  const [reqDateFrom, setReqDateFrom] = useState('');
  const [reqDateTo, setReqDateTo] = useState('');
  // Selección manual (checkbox) para descargar en UN SOLO PDF a los elegidos; si no hay
  // ninguno seleccionado, el PDF por lote toma a TODOS los que quedaron filtrados.
  const [reqSelIds, setReqSelIds] = useState<Set<string>>(new Set());
  const toggleReqSel = (id: string) => setReqSelIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [modoVista, setModoVista] = useComprasVista('requerimientos', uid);
  const [detalleModalId, setDetalleModalId] = useState<string | null>(null);
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name', ascending: true });
  const companiesById = useMemo(() => new Map((companies || []).map((c) => [c.id, c])), [companies]);
  const companyName = (id: string | null) => (id ? companiesById.get(id)?.name ?? null : null);
  // Proveedores del catálogo (para asignar al requerimiento — opcional).
  const { data: suppliers, refetch: refetchSuppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const suppliersById = useMemo(() => new Map((suppliers || []).map((s) => [s.id, s])), [suppliers]);
  // Cuentas por pagar sincronizadas (misma llave de caché que Por Pagar / Solicitudes / Servicios)
  const { data: cuentasData, refetch: refetchCuentas } = useTable<Cuenta>('cuentas', {
    orderBy: 'created_at',
    ascending: false,
  });
  const syncCxpPorReqId = useMemo(
    () => indexarSincronizacionCxpPorRequerimiento(allReqs, cuentasData),
    [allReqs, cuentasData],
  );
  const cuentasVinculadasDeReq = (r: Pick<InventoryRequirement, 'id' | 'code'>): Cuenta[] => {
    const codReq = String(r.code ?? '').trim();
    const mNum = codReq.match(/^REQ-0*(\d+)$/i);
    const numCanon = mNum ? `REQ-${parseInt(mNum[1], 10)}` : codReq.toUpperCase();
    return (cuentasData || []).filter((c) => {
      if (c.tipo && c.tipo !== 'por_pagar') return false;
      if (c.inventory_requirement_id === r.id || c.order_id === r.id) return true;
      if (!numCanon) return false;
      const hay = `${c.documento || ''} ${c.concepto || ''} ${c.nota || ''}`;
      const mc = hay.match(/\bREQ-0*(\d+)\b/i);
      return Boolean(mc && `REQ-${parseInt(mc[1], 10)}` === numCanon);
    });
  };
  const cuentaPorReqId = useMemo(() => {
    const m = new Map<string, Cuenta>();
    const porIdCta = new Map<string, Cuenta>();
    (cuentasData || []).forEach((c) => {
      porIdCta.set(c.id, c);
      if (c.inventory_requirement_id) {
        const prev = m.get(c.inventory_requirement_id);
        if (!prev || (prev.estado === 'anulada' && c.estado !== 'anulada')) {
          m.set(c.inventory_requirement_id, c);
        }
      }
    });
    for (const [reqId, sync] of syncCxpPorReqId.entries()) {
      if (sync.cuentaPrincipalId) {
        const cta = porIdCta.get(sync.cuentaPrincipalId);
        if (cta) m.set(reqId, cta);
      }
    }
    return m;
  }, [cuentasData, syncCxpPorReqId]);
  const cuentasPagadasSet = useMemo(() => {
    const set = new Set<string>();
    for (const [reqId, sync] of syncCxpPorReqId.entries()) {
      if (sync.tieneCuentaActiva && sync.estaPagadaEnCxp) {
        set.add(reqId);
      }
    }
    return set;
  }, [syncCxpPorReqId]);

  // Crear / editar requerimiento (editId != null → estamos editando ese requerimiento)
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [companyId, setCompanyId] = useState<string | null>(null); // empresa del requerimiento
  const [supplierId, setSupplierId] = useState<string | null>(null); // proveedor (opcional) → orden + cuenta por pagar
  // 🏢 Empresa Pagadora (Fase previa a Tesorería)
  const [empresaPagadoraId, setEmpresaPagadoraId] = useState<string | null>(null);
  const [empresaPagadoraNombre, setEmpresaPagadoraNombre] = useState<string | null>(null);

  // 🚜 Catálogo de maquinaria y vehículos para selectores con buscador y placa
  const { data: machines } = useTable<Machinery>('machinery', { orderBy: 'code' });
  const { data: vehicles } = useTable<Vehicle>('vehicles', { orderBy: 'plate' });

  // 🧾 Factura Fiscal / Comercial (Proveedor registrado o manual + Nota)
  const [facturaModalOpen, setFacturaModalOpen] = useState(false);
  const [facturaTarget, setFacturaTarget] = useState<InventoryRequirement | null>(null);
  const [facturaNumero, setFacturaNumero] = useState('');
  const [facturaEmpresa, setFacturaEmpresa] = useState<EmpresaFactura>('');
  const [facturaFecha, setFacturaFecha] = useState('');
  const [facturaUrl, setFacturaUrl] = useState<string | null>(null);
  const [facturaTipo, setFacturaTipo] = useState<'image' | 'pdf' | null>('image');
  const [facturaNombre, setFacturaNombre] = useState<string | null>(null);
  const [facturaNota, setFacturaNota] = useState('');
  const [facturaProvSearch, setFacturaProvSearch] = useState('');
  const [facturaProvOpen, setFacturaProvOpen] = useState(false);
  const [subiendoFactura, setSubiendoFactura] = useState(false);
  const [guardandoFactura, setGuardandoFactura] = useState(false);

  // 💳 Recibo / Comprobante de Pago (sincronizado con Cuentas por Pagar)
  const [reciboPagoUrl, setReciboPagoUrl] = useState<string | null>(null);
  const [reciboPagoTipo, setReciboPagoTipo] = useState<'image' | 'pdf' | null>('image');
  const [reciboPagoNombre, setReciboPagoNombre] = useState<string | null>(null);
  const [reciboPagoRef, setReciboPagoRef] = useState('');
  const [reciboPagoFecha, setReciboPagoFecha] = useState('');
  const [reciboPagoMetodo, setReciboPagoMetodo] = useState('');
  const [reciboPagoNota, setReciboPagoNota] = useState('');
  const [subiendoReciboPago, setSubiendoReciboPago] = useState(false);

  // 🏢 Filtro por Empresa (una o varias empresas seleccionadas)
  const [empresaSel, setEmpresaSel] = useState<string[]>([]);
  const [empresasOpen, setEmpresasOpen] = useState(false);
  const [empresaQ, setEmpresaQ] = useState('');
  const toggleEmpresa = (id: string) =>
    setEmpresaSel((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  // La fuente cambia según el chip: «⚡ Enviado a Contado» muestra solo los archivados.
  const reqsDelFiltroEmpresa = filterStatus === 'enviado_contado' ? reqsContado : reqs;
  const empresaCounts = useMemo(
    () => calcularConteoEmpresasReq(reqsDelFiltroEmpresa, companies),
    [reqsDelFiltroEmpresa, companies]
  );
  const [reqAnalistaSel, setReqAnalistaSel] = useState('TODOS');
  const [reqSolicitanteSel, setReqSolicitanteSel] = useState('TODOS');
  const reqsPorEmpresaBase = useMemo(() => {
    if (empresaSel.length === 0) return reqsDelFiltroEmpresa;
    return reqsDelFiltroEmpresa.filter((r) => pasaFiltroEmpresasReq(r, empresaSel, companies));
  }, [reqsDelFiltroEmpresa, empresaSel, companies]);
  const reqsPorEmpresa = useMemo(
    () => filtrarPorAnalistaYSolicitante(reqsPorEmpresaBase, reqAnalistaSel, reqSolicitanteSel),
    [reqsPorEmpresaBase, reqAnalistaSel, reqSolicitanteSel],
  );
  // Lista activa (sin archivados) con el filtro de empresa: base de los conteos
  // de cada chip, para que «Todos (N)» siga significando los activos aunque se
  // esté consultando el chip «⚡ Enviado a Compras de Contado».
  const reqsActivosPorEmpresa = useMemo(() => {
    if (empresaSel.length === 0) return reqs;
    return reqs.filter((r) => pasaFiltroEmpresasReq(r, empresaSel, companies));
  }, [reqs, empresaSel, companies]);
  // Conteo del chip ⚡ respetando el filtro de empresa, aunque el chip activo sea otro.
  const contadoFiltradoEmpresa = useMemo(() => {
    if (empresaSel.length === 0) return reqsContado;
    return reqsContado.filter((r) => pasaFiltroEmpresasReq(r, empresaSel, companies));
  }, [reqsContado, empresaSel, companies]);

  // ⚙️ Regla de Aprobación de Requerimientos (solo visible para los responsables de sistemas)
  const [configAprobacion, setConfigAprobacion] = useState<ReglaAprobacionMonto>(obtenerConfigAprobacionMonto);
  const [configLimites, setConfigLimites] = useState<ConfigLimitesCompras>(obtenerConfigLimitesCompras);
  const [limiteTarjetasReq, setLimiteTarjetasReq] = useState<number>(
    () => obtenerConfigLimitesCompras().maxTarjetasVisibles ?? 50,
  );

  useEffect(() => {
    return suscribirConfigLimitesCompras((cfg) => {
      setConfigLimites(cfg);
      setLimiteTarjetasReq(cfg.maxTarjetasVisibles ?? 50);
    });
  }, []);

  const cupoRequerimientos = useMemo(
    () =>
      evaluarCupoRequerimientos({
        reqs: allReqs,
        cfg: configLimites,
        userId: uid,
        isAdmin,
      }),
    [allReqs, configLimites, uid, isAdmin],
  );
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
  const [auditLogsReq, setAuditLogsReq] = useState<AuditLog[]>([]);
  const auditCargadosReqRef = useRef<Set<string>>(new Set());
  const [cargandoAuditReqKey, setCargandoAuditReqKey] = useState<string | null>(null);

  const asegurarAuditLogsReq = async (rowIds: (string | null | undefined)[], keyCard: string) => {
    const pendientes = Array.from(
      new Set(rowIds.filter((x): x is string => Boolean(x && !auditCargadosReqRef.current.has(x)))),
    );
    if (pendientes.length === 0) return;
    pendientes.forEach((id) => auditCargadosReqRef.current.add(id));
    setCargandoAuditReqKey(keyCard);
    try {
      const { data: logs } = await supabase
        .from('audit_log')
        .select('id, at, user_id, user_name, action, table_name, row_id, changes')
        .in('row_id', pendientes)
        .order('at', { ascending: true })
        .limit(300);
      if (Array.isArray(logs) && logs.length > 0) {
        setAuditLogsReq((prev) => {
          const vistos = new Set(prev.map((x) => x.id));
          const nuevos = (logs as AuditLog[]).filter((x) => !vistos.has(x.id));
          return nuevos.length > 0 ? [...prev, ...nuevos] : prev;
        });
      }
    } catch {
      pendientes.forEach((id) => auditCargadosReqRef.current.delete(id));
    } finally {
      setCargandoAuditReqKey((cur) => (cur === keyCard ? null : cur));
    }
  };

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const [{ data: profs }, { data: ft }] = await Promise.all([
          supabase.from('profiles').select('id, full_name, username, cedula, role, app_role:app_role_id(name)'),
          supabase.from('feature_toggles').select('key, enabled, extra_user_ids').eq('key', 'compras_req_aprobacion').maybeSingle(),
        ]);
        if (cancel) return;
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
      } catch {
        // Fallback silencioso a localStorage
      }
    })();
    return () => { cancel = true; };
  }, []);

  const usuariosMapReq = useMemo(() => {
    const m = new Map<string, string>();
    usuariosSistema.forEach((u) => {
      if (u.id && u.full_name) m.set(u.id, u.full_name);
    });
    auditLogsReq.forEach((l) => {
      const n = String(l.user_name || '').trim();
      if (l.user_id && n && !m.has(String(l.user_id))) m.set(String(l.user_id), n);
    });
    return m;
  }, [usuariosSistema, auditLogsReq]);

  const logsPorRowIdReq = useMemo(() => {
    const m = new Map<string, AuditLog[]>();
    auditLogsReq.forEach((l) => {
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
  }, [auditLogsReq]);

  const miPerfil = useMemo(
    () => usuariosSistema.find((u) => u.id === uid) || null,
    [usuariosSistema, uid]
  );

  // Precalcular estados y conteos por chip en una sola pasada O(N) sobre `reqsPorEmpresa`
  const { estadoPorReqId, conteosFiltroReq } = useMemo(() => {
    const mapaEst = new Map<string, ReturnType<typeof calcularEstadoRequerimiento>>();
    const c = {
      todos: reqsPorEmpresa.length,
      sin_proveedor: 0,
      sin_precio: 0,
      aclaratoria_solicitada: 0,
      listo_por_pagar: 0,
      aprobado: 0,
      esperando_recepcion: 0,
      recibido: 0,
      entrega_directa: 0,
      rechazado: 0,
      despachado: 0,
      enviado_contado: 0,
      sin_factura: 0,
      con_factura: 0,
    };
    for (const r of reqsPorEmpresa) {
      const provG = r.supplier_id ? suppliersById.get(r.supplier_id) : undefined;
      const syncCxp = syncCxpPorReqId.get(r.id) ?? null;
      const est = calcularEstadoRequerimiento(r, rate, provG, configAprobacion, cuentasPagadasSet.has(r.id), syncCxp);
      mapaEst.set(r.id, est);
    }
    // Los conteos de los chips se calculan sobre la lista ACTIVA (los archivados
    // en «⚡ Enviado a Contado» tienen su propio chip y su propio conteo).
    for (const r of reqsActivosPorEmpresa) {
      const provG = r.supplier_id ? suppliersById.get(r.supplier_id) : undefined;
      const syncCxp = syncCxpPorReqId.get(r.id) ?? null;
      const est = calcularEstadoRequerimiento(r, rate, provG, configAprobacion, cuentasPagadasSet.has(r.id), syncCxp);
      if (est.codigo === 'esperando_proveedor') c.sin_proveedor += 1;
      if (est.codigo === 'esperando_cotizacion' || (r.status === 'pendiente' && faltaPrecioDe(r))) c.sin_precio += 1;
      if (r.status === 'aclaratoria_solicitada') c.aclaratoria_solicitada += 1;
      if (est.codigo === 'esperando_pago') c.listo_por_pagar += 1;
      if (est.codigo === 'aprobado' || est.codigo === 'esperando_aprobacion_gg') c.aprobado += 1;
      if (est.codigo === 'esperando_recepcion') c.esperando_recepcion += 1;
      const esDesp = esRequerimientoDespachado(r);
      const esEd = esEntregaDirecta(r);
      if (r.status === 'recibido' && !esDesp && !esEd) c.recibido += 1;
      if (r.status === 'recibido' && esEd) c.entrega_directa += 1;
      if (r.status === 'rechazado') c.rechazado += 1;
      if (esDesp) c.despachado += 1;
      if (extraerFactura(r) === null) c.sin_factura += 1;
      else c.con_factura += 1;
    }
    c.todos = reqsActivosPorEmpresa.length;
    c.enviado_contado = contadoFiltradoEmpresa.length;
    return { estadoPorReqId: mapaEst, conteosFiltroReq: c };
  }, [reqsPorEmpresa, reqsActivosPorEmpresa, suppliersById, rate, configAprobacion, cuentasPagadasSet, syncCxpPorReqId, contadoFiltradoEmpresa]);

  // 🔒 Quién ve y abre la configuración del aprobador
  // y 👔 quién aprueba: lo decide la BASE por la cuenta conectada (30-oct-2026),
  //    no el nombre: ver src/lib/permisosAprobacion.ts.
  const permisosAprob = usePermisosAprobacion(uid);
  const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;
  const puedeAprobarRequerimientos = permisosAprob.puedeAprobar;
  const puedeConfigurarLimites = isAdmin || puedeVerConfigAprobacion;

  // 👁️ Visor de Factura / Recibo Modal
  const [facturaViewerOpen, setFacturaViewerOpen] = useState(false);
  const [facturaViewerUrl, setFacturaViewerUrl] = useState<string | null>(null);
  const [facturaViewerTipo, setFacturaViewerTipo] = useState<'image' | 'pdf' | null>('image');
  const [facturaViewerNombre, setFacturaViewerNombre] = useState<string | null>(null);

  // 📦 Control de Almacén: Despacho / Retiro Físico
  const [despachoModalOpen, setDespachoModalOpen] = useState(false);
  const [despachoTarget, setDespachoTarget] = useState<InventoryRequirement | null>(null);
  const [retiradoPor, setRetiradoPor] = useState('');
  const [retiradoCedula, setRetiradoCedula] = useState('');
  const [retiradoCargo, setRetiradoCargo] = useState('');
  const [retiradoEmployeeId, setRetiradoEmployeeId] = useState<string | null>(null);
  const [despachadoPor, setDespachadoPor] = useState('');
  const [despachoFecha, setDespachoFecha] = useState('');
  const [despachoNota, setDespachoNota] = useState('');
  const [despachoMaquinariaId, setDespachoMaquinariaId] = useState<string | null>(null);
  const [empBusquedaQ, setEmpBusquedaQ] = useState('');
  const [maqBusquedaQ, setMaqBusquedaQ] = useState('');
  const [guardandoDespacho, setGuardandoDespacho] = useState(false);

  // 💳 Modal de edición rápida de datos de pago del proveedor en tiempo real
  const [modalPagoProvOpen, setModalPagoProvOpen] = useState(false);
  const [provParaPago, setProvParaPago] = useState<Supplier | null>(null);
  const [provBanco, setProvBanco] = useState('');
  const [provNumCuenta, setProvNumCuenta] = useState('');
  const [provTipoCuenta, setProvTipoCuenta] = useState('Corriente');
  const [provTitular, setProvTitular] = useState('');
  const [provDocTitular, setProvDocTitular] = useState('');
  const [provPagoMovilTel, setProvPagoMovilTel] = useState('');
  const [provPagoMovilDoc, setProvPagoMovilDoc] = useState('');
  const [provPagoMovilBanco, setProvPagoMovilBanco] = useState('');
  const [provBinanceId, setProvBinanceId] = useState('');
  const [provNotasPago, setProvNotasPago] = useState('');
  const [provPaymentPhotoUrl, setProvPaymentPhotoUrl] = useState('');
  const [provPaymentPhotoName, setProvPaymentPhotoName] = useState('');
  const [subiendoCapturaProv, setSubiendoCapturaProv] = useState(false);
  const [visorCapturaProv, setVisorCapturaProv] = useState<CapturaPagoInfo | null>(null);
  const [guardandoPagoProv, setGuardandoPagoProv] = useState(false);

  // 🔄 Ciclo de Retroalimentación Técnica (Bucle de Cotización)
  const [aclaratoriaOpen, setAclaratoriaOpen] = useState(false);
  const [aclaratoriaTarget, setAclaratoriaTarget] = useState<InventoryRequirement | null>(null);
  const [aclaratoriaMotivo, setAclaratoriaMotivo] = useState('');
  const [aclaratoriaBusy, setAclaratoriaBusy] = useState(false);

  // 📝 Responder Aclaratoria Técnica (Solicitante)
  const [respuestaOpen, setRespuestaOpen] = useState(false);
  const [respuestaTarget, setRespuestaTarget] = useState<InventoryRequirement | null>(null);
  const [respuestaTexto, setRespuestaTexto] = useState('');
  const [respuestaBusy, setRespuestaBusy] = useState(false);

  const [rows, setRows] = useState<ReqRow[]>([]);
  const [alicuotaIva, setAlicuotaIva] = useState('16');
  const [islrCfg, setIslrCfg] = useState({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
  const [q, setQ] = useState('');
  const [pickOpen, setPickOpen] = useState(false);
  const [supQ, setSupQ] = useState('');       // búsqueda de proveedor
  const [supOpen, setSupOpen] = useState(false); // desplegable de proveedor abierto
  // 👤 RESPONSABLE (17-oct-2026, a pedido): quien lo CREA sale solo (requested_by_name);
  // el RESPONSABLE se elige entre los usuarios del rol ALMACENISTA y al elegido le llega
  // un aviso a su campana. ES OPCIONAL pero el rótulo no lo dice (pedido textual: «el
  // encargado es opcional, colócalo sin que diga opcional»).
  const [respId, setRespId] = useState<string | null>(null);
  const [respNombre, setRespNombre] = useState<string | null>(null);
  const [respComprasNombre, setRespComprasNombre] = useState<string | null>(null);
  const [respComprasLibre, setRespComprasLibre] = useState('');
  const [almacenistas, setAlmacenistas] = useState<{ id: string; name: string }[]>([]);
  const [perfilesModal, setPerfilesModal] = useState<PerfilBasicoCompras[]>([]);
  const motorizadosCompras = useMemo(() => construirListaMotorizadosCompras(perfilesModal), [perfilesModal]);
  const analistasCompras = useMemo(
    () => construirListaAnalistasCompras(perfilesModal, respComprasLibre.trim() ? [respComprasLibre.trim()] : []),
    [perfilesModal, respComprasLibre],
  );
  // 🔺 PRIORIDAD y 🏍️ MOTORIZADO responsable (29-oct-2026, a pedido). El motorizado
  // puede ser un miembro de la lista o un nombre escrito a mano. Son columnas
  // nuevas: se guardan en un update APARTE y solo si cambiaron (lib/prioridadCompra),
  // para que el guardado no se caiga si el SQL del 29-oct aún no se corrió.
  const [prioridadReq, setPrioridadReq] = useState<PrioridadCompra | null>(null);
  const [motoId, setMotoId] = useState<string | null>(null);
  const [motoNombre, setMotoNombre] = useState('');
  const [extrasAntes, setExtrasAntes] = useState<ExtrasReq | null>(null);
  useEffect(() => {
    if (!createOpen) return;
    (async () => {
      try {
        // Cargamos todos los perfiles con su rol dinámico para Almacén, Compras y Motorizados
        // (así aparecen Gregory, Daniel, Diana, Gabriela, Eliezer aunque no tengan rol «almacen»).
        const { data } = await supabase.from('profiles').select('id, full_name, username, role, app_role:app_role_id(name)');
        const rows = ((data ?? []) as any[]);
        setPerfilesModal(
          rows.map((p) => ({
            id: String(p.id),
            full_name: p.full_name || p.username || null,
            role: p.role || null,
            app_role: Array.isArray(p.app_role) ? (p.app_role[0] ?? null) : (p.app_role ?? null),
          })),
        );
        setAlmacenistas(rows
          .filter((p) => /almacen/i.test(String(p.app_role?.name ?? '')) && String(p.full_name ?? '').trim())
          .map((p) => ({ id: String(p.id), name: String(p.full_name).trim() }))
          .sort((a, b) => a.name.localeCompare(b.name, 'es')));
      } catch {
        setAlmacenistas([]);
        setPerfilesModal([]);
      }
    })();
  }, [createOpen]);

  // 👤 SOLICITÓ / AUTORIZÓ / PARA QUÉ / ÁREA / OBSERVACIONES (20-oct-2026, a pedido).
  // La nómina SOLO SE LEE (ni un insert ni un update sobre `employees`): la ficha
  // elegida se copia al requerimiento. Lo único que llega a escribirse es un
  // CONTACTO, y solo si el usuario escribe un nombre que no está en ninguna lista.
  const [solicitante, setSolicitante] = useState<PersonaElegida>(SIN_PERSONA);
  const [autorizado, setAutorizado] = useState<PersonaElegida>(SIN_PERSONA);
  const [destino, setDestino] = useState<string | null>(null);
  const [reqMachineryId, setReqMachineryId] = useState<string | null>(null);
  const [reqVehicleId, setReqVehicleId] = useState<string | null>(null);
  const [reqPickEquipoOpen, setReqPickEquipoOpen] = useState(false);
  const [reqBusqEquipo, setReqBusqEquipo] = useState('');
  const [area, setArea] = useState<string>('');
  const [areaLibre, setAreaLibre] = useState(false);     // escribir un área que no está en la lista
  const [condicionesPago, setCondicionesPago] = useState('');
  // 📋 02-nov-2026: plan de pago desde el FORMULARIO (se guarda junto con el requerimiento).
  const [planForm, setPlanForm] = useState<PlanPago | null>(null);
  const [planFormAntes, setPlanFormAntes] = useState('null');
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [draftCotizacionesReq, setDraftCotizacionesReq] = useState<CotizacionAlternativa[]>([]);
  const [draftCotModalReqOpen, setDraftCotModalReqOpen] = useState(false);
  const [observaciones, setObservaciones] = useState('');
  const [personas, setPersonas] = useState<PersonaNomina[]>([]);
  const [contactosLista, setContactosLista] = useState<{ id: string; name: string }[]>([]);
  const [payrollAreas, setPayrollAreas] = useState<string[]>([]);
  const [cargandoNomina, setCargandoNomina] = useState(false);
  useEffect(() => {
    if (!createOpen) return;
    (async () => {
      setCargandoNomina(true);
      // Si alguna lectura falla, se sigue con la lista vacía: el nombre siempre se
      // puede escribir a mano, así que el formulario nunca se queda trancado.
      // Ojo: el builder de supabase-js es un `PromiseLike`, no una `Promise` — no
      // tiene `.catch`. El segundo callback de `then` es el que atrapa el fallo.
      const [emp, cont, pComps] = await Promise.all([
        supabase.from('employees').select('id, first_name, last_name, cedula, cargo, department, status')
          .then((r) => r.data ?? [], () => [] as any[]),
        supabase.from('contactos').select('id, name').then((r) => r.data ?? [], () => [] as any[]),
        supabase.from('payroll_companies').select('name, active').eq('active', true)
          .then((r) => r.data ?? [], () => [] as any[]),
      ]);
      setPersonas(personasDeNomina(emp as any[]));
      setContactosLista((cont as any[]).map((c) => ({ id: String(c.id), name: String(c.name ?? '') })));
      setPayrollAreas((pComps as any[]).map((c) => String(c?.name ?? '')));
      setCargandoNomina(false);
    })();
  }, [createOpen]);
  // Las áreas que se ofrecen: las de la nómina + empresas filtro nómina (ej. CDT) + las ya usadas en requerimientos.
  const areas = React.useMemo(
    () => construirCatalogoAreas(personas.map((p) => p.area), payrollAreas, (reqs ?? []).map((r) => r.area)),
    [personas, payrollAreas, reqs],
  );
  /**
   * Guarda en CONTACTOS un nombre escrito a mano. Devuelve el aviso si NO quedó.
   * El `.select('id')` es obligatorio: la RLS de `contactos` pide permiso de
   * compras/ventas/contactos, y a quien solo tiene inventario le rechaza la fila
   * SIN error y con 0 filas — el clásico borrado que finge éxito, al revés.
   */
  const guardarContacto = async (nombre: string): Promise<string | null> => {
    const fila = contactoDesdeNombre(nombre);
    if (!fila) return null;
    const { data, error } = await supabase.from('contactos')
      .insert({ ...fila, created_by: uid ?? null }).select('id');
    if (error) {
      return /duplicate|unique/i.test(error.message)
        ? null // ya estaba: el nombre igual queda en el requerimiento
        : `El nombre quedó en el requerimiento, pero no se pudo agregar a Contactos: ${error.message}`;
    }
    if (!data || data.length === 0) {
      return 'El nombre quedó en el requerimiento, pero no se agregó a Contactos (no tienes permiso de Compras ni de Contactos).';
    }
    setContactosLista((p) => [...p, { id: String(data[0].id), name: nombre }]);
    return null;
  };
  const [busy, setBusy] = useState(false);
  const pasandoContadoRef = useRef<Set<string>>(new Set());
  const [formErr, setFormErr] = useState<string | null>(null);                    // error visible DENTRO del Modal (el toast queda tapado)
  const [subiendoId, setSubiendoId] = useState<string | null>(null);              // formato subiendo
  const [previewReq, setPreviewReq] = useState<InventoryRequirement | null>(null); // vista previa del formato
  const [previewIndex, setPreviewIndex] = useState(0);                            // índice del formato activo en la vista previa
  // Formatos (imágenes/PDFs) adjuntados AL CREAR/EDITAR el requerimiento (dos o más archivos).
  const [formatos, setFormatos] = useState<FormatoAdjunto[]>([]);
  const [subiendoNuevo, setSubiendoNuevo] = useState(false);
  const [subiendoImgKey, setSubiendoImgKey] = useState<string | null>(null); // imagen de producto subiéndose

  // Recibir en inventario
  const [recvFor, setRecvFor] = useState<InventoryRequirement | null>(null);
  // `inventory_levels` es una VISTA SQL pesada (GROUP BY sobre todos los movimientos de almacén)
  // y solo se usa dentro del modal de Crear/Editar (`createOpen`) y al Recibir en almacén (`recvFor`).
  const { data: levels } = useTable<InventoryLevel>('inventory_levels', {
    orderBy: 'name',
    enabled: createOpen || Boolean(recvFor),
  });
  const [recvRows, setRecvRows] = useState<{ product_id: string | null; name: string; original_name?: string; unit: string | null; qty: string; price: string; currency: string; note?: string }[]>([]);
  const [recvBusy, setRecvBusy] = useState(false);
  // 🧾 Factura y Nota al recibir en Almacén (sincronizada con Cuentas por Pagar)
  const [recvFacturaNumero, setRecvFacturaNumero] = useState('');
  // 31-oct-2026: una o VARIAS fotos/PDF de la factura (antes solo una).
  const [recvFacturaArchivos, setRecvFacturaArchivos] = useState<ArchivoSoporte[]>([]);
  const recvFacturaUrl = recvFacturaArchivos[0]?.url ?? null;
  const recvFacturaTipo = recvFacturaArchivos[0]?.tipo ?? null;
  const recvFacturaNombre = recvFacturaArchivos[0]?.nombre ?? null;
  const [recvSubiendoFactura, setRecvSubiendoFactura] = useState(false);

  // 🚀 Entrega Directa / Consumo en Campo (sin ingresar stock al almacén)
  const [entregaDirectaFor, setEntregaDirectaFor] = useState<InventoryRequirement | null>(null);
  const [edReceptor, setEdReceptor] = useState('');
  const [edMaquinaria, setEdMaquinaria] = useState('');
  const [edNota, setEdNota] = useState('');
  const [edSoporteArchivos, setEdSoporteArchivos] = useState<ArchivoSoporte[]>([]);
  const [edSubiendoSoporte, setEdSubiendoSoporte] = useState(false);
  const [edFacturaNumero, setEdFacturaNumero] = useState('');
  const [edFacturaArchivos, setEdFacturaArchivos] = useState<ArchivoSoporte[]>([]);
  const [edSubiendoFactura, setEdSubiendoFactura] = useState(false);
  const [edBusy, setEdBusy] = useState(false);
  // ✏️ Editor de factura / comprobante ya subidos (desde la tarjeta del requerimiento)
  // 📋 02-nov-2026: plan de pago definido por la analista (Por Pagar lo usa si la cuenta no tiene uno propio).
  const [planReq, setPlanReq] = useState<{ req: InventoryRequirement; totalUsd: number; alic: number } | null>(null);
  const guardarPlanReq = async (r: InventoryRequirement, plan: PlanPago | null): Promise<boolean> => {
    const valor = plan ? { ...plan, actualizado_por: fullName || null, actualizado_at: new Date().toISOString() } : null;
    const { data, error } = await supabase.from('inventory_requirements').update({ plan_pago: valor } as any).eq('id', r.id).select('id');
    if (error) { toast.error(error.message); return false; }
    if (!data || data.length === 0) { toast.error('No se guardó: no tienes permiso para editar este requerimiento.'); return false; }
    toast.success(plan ? '📋 Plan de pago guardado: Por Pagar lo usará.' : 'Plan de pago quitado.');
    refetch();
    return true;
  };
  const [soporteEdit, setSoporteEdit] = useState<{ req: InventoryRequirement; tipo: TipoSoporteReq; archivos: ArchivoSoporte[] } | null>(null);
  const [recvNota, setRecvNota] = useState('');

  // 📋 Modal de Cotizaciones Múltiples y Multi-Moneda
  const [cotizacionesTarget, setCotizacionesTarget] = useState<InventoryRequirement | null>(null);
  const [cotizacionesModalOpen, setCotizacionesModalOpen] = useState(false);

  useEffect(() => {
    if (
      createOpen ||
      facturaModalOpen ||
      facturaViewerOpen ||
      despachoModalOpen ||
      modalPagoProvOpen ||
      aclaratoriaOpen ||
      respuestaOpen ||
      previewReq ||
      recvFor ||
      entregaDirectaFor ||
      cotizacionesModalOpen
    ) {
      setDetalleModalId(null);
    }
  }, [
    createOpen,
    facturaModalOpen,
    facturaViewerOpen,
    despachoModalOpen,
    modalPagoProvOpen,
    aclaratoriaOpen,
    respuestaOpen,
    previewReq,
    recvFor,
    entregaDirectaFor,
    cotizacionesModalOpen,
  ]);

  const puedeGestionarCotizacionesReq = (r: InventoryRequirement): boolean => {
    if (!canWrite && !puedeAprobarRequerimientos && !isAdmin) return false;
    if (r.status === 'rechazado' || r.status === 'recibido') return false;
    if (r.status === 'esperando_recepcion' || (r.status as string) === 'pagado') return false;
    if (cuentasPagadasSet.has(r.id)) return false;
    return true;
  };

  const getReqCotizaciones = (r: InventoryRequirement): CotizacionAlternativa[] => {
    const ctaVinc = cuentaPorReqId.get(r.id) ?? null;
    return resolverCotizacionesCompra({
      req: r,
      cuentaNota: ctaVinc?.nota ?? null,
      cuentaMontoUsd: ctaVinc ? Number(ctaVinc.monto) || 0 : 0,
      cuentaSupplierId: ctaVinc?.supplier_id ?? null,
      cuentaContraparte: ctaVinc?.contraparte ?? null,
      suppliers,
      rateBcv: rate || 0,
    });
  };

  const abrirCotizaciones = (r: InventoryRequirement) => {
    setCotizacionesTarget(r);
    setCotizacionesModalOpen(true);
  };

  const guardarCotizacionesEnReq = async (
    reqObj: InventoryRequirement,
    nuevas: CotizacionAlternativa[],
    ganadora?: CotizacionAlternativa | null
  ) => {
    let reqFresco: InventoryRequirement = reqObj;
    try {
      const { data: frescoRow } = await supabase
        .from('inventory_requirements')
        .select('*')
        .eq('id', reqObj.id)
        .maybeSingle();
      if (frescoRow) reqFresco = frescoRow as InventoryRequirement;
    } catch {
      // Respaldo a memoria si falla la lectura puntual
    }

    const limpias: CotizacionAlternativa[] = (nuevas || []).map((c) => {
      const { es_base_actual: _b, ...rest } = c;
      return rest;
    });

    const alic =
      reqFresco.iva_alicuota != null
        ? Number(reqFresco.iva_alicuota)
        : resolverAlicuotaIvaRequerimiento(reqFresco);

    let cotizacionesFinales = limpias;
    let itemsActualizados: RequirementLine[] | null = null;
    let supplierIdGanador: string | null = null;
    let supplierNameGanador: string | null = null;
    let totalConIvaGanador = 0;

    if (ganadora) {
      const resGan = aplicarCotizacionGanadoraARequerimiento({
        itemsActuales: reqFresco.items || [],
        ivaAlicuota: alic,
        ganadora,
        todasLasCotizaciones: limpias,
        suppliers,
        rateBcv: rate || 0,
      });
      cotizacionesFinales = resGan.cotizacionesActualizadas;
      itemsActualizados = resGan.itemsActualizados;
      supplierIdGanador = resGan.supplierId;
      supplierNameGanador = resGan.supplierName;
      totalConIvaGanador = resGan.totalConIvaUsd;
    }

    const autorCot =
      (await perfilNombre()) ||
      miPerfil?.full_name ||
      fullName ||
      session?.user?.email ||
      'Compras';
    const ahoraCot = nowISO();
    const usdGan = ganadora ? Number(ganadora.price_usd_equiv || ganadora.price) || 0 : 0;

    const evCot = {
      id: `ev-cot-req-${Date.now()}`,
      at: ahoraCot,
      by: autorCot,
      byId: uid,
      modulo: 'Requerimientos' as const,
      tipo: 'cotizacion_registrada' as const,
      titulo: ganadora
        ? `Cotización elegida: ${ganadora.supplier_name}`
        : `Comparativa actualizada (${cotizacionesFinales.length} cotización${cotizacionesFinales.length === 1 ? '' : 'es'})`,
      detalle: ganadora
        ? `${autorCot} seleccionó la cotización de ${ganadora.supplier_name} por ${formatearMoneda(ganadora.price, ganadora.currency)} (≈ $${usdGan.toFixed(2)} USD) entre ${cotizacionesFinales.length} oferta(s) evaluada(s).`
        : `${autorCot} actualizó las cotizaciones comparativas (${cotizacionesFinales.length} oferta(s) registrada(s)).`,
      ...(totalConIvaGanador > 0 ? { montoDespuesUsd: totalConIvaGanador } : {}),
      reqId: reqFresco.id,
      reqCode: reqFresco.code,
    };

    let obsNueva = anexarEventoHistorial(reqFresco.observaciones, evCot);
    obsNueva = empaquetarCotizacionesEnTexto(obsNueva, cotizacionesFinales);

    const patch: Record<string, any> = {
      cotizaciones: cotizacionesFinales,
      observaciones: obsNueva,
    };
    if (ganadora) {
      if (supplierIdGanador) patch.supplier_id = supplierIdGanador;
      if (itemsActualizados && itemsActualizados.length > 0) patch.items = itemsActualizados;
    }

    const { error } = await supabase.from('inventory_requirements').update(patch).eq('id', reqFresco.id);
    if (error) {
      const { error: err2 } = await supabase
        .from('inventory_requirements')
        .update({
          observaciones: obsNueva,
          ...(patch.supplier_id ? { supplier_id: patch.supplier_id } : {}),
          ...(patch.items ? { items: patch.items } : {}),
        })
        .eq('id', reqFresco.id);
      if (err2) throw err2;
    }

    // 🔗 Sincronizar cotizaciones (y proveedor/monto si hubo ganadora) hacia Cuentas por Pagar y Orden espejo
    try {
      const ctasLocales = cuentasVinculadasDeReq(reqFresco);
      const { data: cxpRows } = await supabase
        .from('cuentas')
        .select('id, nota, estado, supplier_id, monto')
        .or(`inventory_requirement_id.eq.${reqFresco.id},order_id.eq.${reqFresco.id}`);
      const mapaCxp = new Map<string, any>();
      for (const c of ctasLocales) mapaCxp.set(c.id, c);
      for (const c of (cxpRows as any[]) || []) mapaCxp.set(c.id, c);

      for (const cxp of mapaCxp.values()) {
        if (cxp.estado === 'anulada') continue;
        let notaCxp = anexarEventoHistorial(cxp.nota, { ...evCot, cuentaId: cxp.id });
        notaCxp = empaquetarCotizacionesEnTexto(notaCxp, cotizacionesFinales);
        const patchCxpBase: Record<string, any> = {
          nota: notaCxp,
          updated_at: ahoraCot,
        };
        const patchCxpFull: Record<string, any> =
          ganadora && cxp.estado !== 'pagada'
            ? {
                ...patchCxpBase,
                ...(totalConIvaGanador > 0 ? { monto: totalConIvaGanador } : {}),
                ...(supplierIdGanador
                  ? { supplier_id: supplierIdGanador, contraparte: null }
                  : supplierNameGanador
                  ? { contraparte: supplierNameGanador }
                  : {}),
              }
            : patchCxpBase;
        const { error: cxpErr } = await supabase.from('cuentas').update(patchCxpFull).eq('id', cxp.id);
        if (cxpErr) {
          await supabase.from('cuentas').update(patchCxpBase).eq('id', cxp.id);
        }
      }

      if (ganadora && itemsActualizados && itemsActualizados.length > 0) {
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
          .eq('inventory_requirement_id', reqFresco.id);
      }
    } catch {
      // Sincronización auxiliar sin bloquear el guardado principal
    }

    invalidateTableCache('inventory_requirements');
    invalidateTableCache('cuentas');
    refetch();
    refetchCuentas();
  };

  const guardarCotizacionesReq = async (nuevas: CotizacionAlternativa[], ganadora?: CotizacionAlternativa | null) => {
    if (!cotizacionesTarget) return;
    await guardarCotizacionesEnReq(cotizacionesTarget, nuevas, ganadora);
  };

  const subirFacturaRecibir = async (origen: 'camara' | 'archivo') => {
    setRecvSubiendoFactura(true);
    try {
      if (origen === 'camara') {
        const r = await captureAndUploadPhoto('requerimientos');
        if (r.ok && r.url) {
          setRecvFacturaArchivos((prev) => [...prev, { url: r.url!, tipo: 'image', nombre: `Foto Factura #${prev.length + 1}.jpg` }]);
          toast.success('Foto de factura agregada.');
        } else if (r.error) {
          toast.error(r.error);
        }
      } else {
        const r = await pickAndUploadRequirementFiles('requerimientos');
        if (r.ok && r.files?.length) {
          setRecvFacturaArchivos((prev) => [
            ...prev,
            ...r.files!.map((f) => ({ url: f.url, tipo: f.kind === 'pdf' ? ('pdf' as const) : ('image' as const), nombre: f.name || 'Factura' })),
          ]);
          toast.success(`${r.files.length} archivo(s) de factura agregado(s).`);
        } else if (r.error) {
          toast.error(r.error);
        }
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo subir la factura.');
    } finally {
      setRecvSubiendoFactura(false);
    }
  };

  const subirSoporteEntregaDirecta = async (origen: 'camara' | 'archivo') => {
    setEdSubiendoSoporte(true);
    try {
      if (origen === 'camara') {
        const r = await captureAndUploadPhoto('requerimientos');
        if (r.ok && r.url) {
          setEdSoporteArchivos((prev) => [...prev, { url: r.url!, tipo: 'image', nombre: `Foto Entrega #${prev.length + 1}.jpg` }]);
          toast.success('Foto de entrega agregada.');
        } else if (r.error) {
          toast.error(r.error);
        }
      } else {
        const r = await pickAndUploadRequirementFiles('requerimientos');
        if (r.ok && r.files?.length) {
          setEdSoporteArchivos((prev) => [
            ...prev,
            ...r.files!.map((f) => ({ url: f.url, tipo: f.kind === 'pdf' ? ('pdf' as const) : ('image' as const), nombre: f.name || 'Soporte' })),
          ]);
          toast.success(`${r.files.length} archivo(s) agregado(s).`);
        } else if (r.error) {
          toast.error(r.error);
        }
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo subir el soporte.');
    } finally {
      setEdSubiendoSoporte(false);
    }
  };

  const subirFacturaEntregaDirecta = async (origen: 'camara' | 'archivo') => {
    setEdSubiendoFactura(true);
    try {
      const carpeta = entregaDirectaFor?.id ? `facturas/${entregaDirectaFor.id}` : 'requerimientos';
      if (origen === 'camara') {
        const r = await captureAndUploadPhoto(carpeta);
        if (r.ok && r.url) {
          setEdFacturaArchivos((prev) => [
            ...prev,
            { url: r.url!, tipo: 'image', nombre: `Foto Factura #${prev.length + 1}.jpg` },
          ]);
          toast.success('Foto de factura agregada.');
        } else if (r.error) {
          toast.error(r.error);
        }
      } else {
        const r = await pickAndUploadRequirementFiles(carpeta);
        if (r.ok && r.files?.length) {
          setEdFacturaArchivos((prev) => [
            ...prev,
            ...r.files!.map((f) => ({
              url: f.url,
              tipo: f.kind === 'pdf' ? ('pdf' as const) : ('image' as const),
              nombre: f.name || 'Factura',
            })),
          ]);
          toast.success(`${r.files.length} archivo(s) de factura agregado(s).`);
        } else if (r.error) {
          toast.error(r.error);
        }
      }
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo subir la factura.');
    } finally {
      setEdSubiendoFactura(false);
    }
  };

  const resolverFacturaDeReqYCuenta = (r: InventoryRequirement) => {
    const facReq = extraerFactura(r);
    const ctaVinc = (cuentasData || []).find((c) => c.inventory_requirement_id === r.id) ?? null;
    const facCta = ctaVinc ? extraerFacturaCuenta(ctaVinc) : null;

    const archivos: ArchivoSoporte[] = [];
    const seen = new Set<string>();
    const pushArch = (url?: string | null, tipo?: string | null, nombre?: string | null) => {
      const u = String(url ?? '').trim();
      if (!u || seen.has(u)) return;
      seen.add(u);
      const esPdf = tipo === 'pdf' || /\.pdf($|\?|#)/i.test(u);
      archivos.push({
        url: u,
        tipo: esPdf ? 'pdf' : 'image',
        nombre: nombre || (esPdf ? 'Factura.pdf' : 'Factura'),
      });
    };

    (facReq?.archivos || []).forEach((a) => pushArch(a.url, a.tipo, a.nombre));
    if (facReq?.url) pushArch(facReq.url, facReq.tipo, facReq.nombre);
    (facCta?.archivos || []).forEach((a) => pushArch(a.url, a.tipo, a.nombre));
    if (ctaVinc?.factura_url) pushArch(ctaVinc.factura_url, null, facCta?.nombre || 'Factura en Por Pagar');

    const numero =
      (facReq?.numero && facReq.numero !== 'ADJ-FACT' && facReq.numero !== 'S/N' ? facReq.numero : '') ||
      (facCta?.numero && facCta.numero !== 'ADJ-FACT' && facCta.numero !== 'S/N' ? facCta.numero : '') ||
      facReq?.numero ||
      facCta?.numero ||
      '';
    const empresa = facReq?.empresa || facCta?.empresa || '';
    const fecha = facReq?.fecha || facCta?.fecha || null;
    const nota = facReq?.nota || facCta?.nota || null;
    const tiene = Boolean(archivos.length > 0 || numero || nota);
    return { tiene, archivos, numero, empresa, fecha, nota };
  };

  const abrirEntregaDirecta = (r: InventoryRequirement) => {
    const edPrev = extraerEntregaDirecta(r);
    const matchMaq = String(r.observaciones || '').match(/\[DESTINO_MAQUINA:\s*([^\]]+)\]/i);
    const maqDefault = edPrev?.maquinaria || (matchMaq ? matchMaq[1].trim() : (r.area || ''));
    const infoFac = resolverFacturaDeReqYCuenta(r);
    setEntregaDirectaFor(r);
    setEdReceptor(edPrev?.receptor || r.solicitante_nombre || r.requested_by_name || '');
    setEdMaquinaria(maqDefault);
    setEdNota(edPrev?.nota || '');
    setEdSoporteArchivos(
      (edPrev?.soporteArchivos || []).map((a) => ({
        url: a.url,
        tipo: a.tipo,
        nombre: a.nombre || 'Soporte de entrega',
      })),
    );
    setEdFacturaNumero(
      infoFac.numero && infoFac.numero !== 'ADJ-FACT' && infoFac.numero !== 'S/N' ? infoFac.numero : '',
    );
    setEdFacturaArchivos(infoFac.archivos);
  };

  const confirmarEntregaDirecta = async () => {
    if (!entregaDirectaFor) return;
    const receptorTrim = edReceptor.trim();
    if (!receptorTrim) {
      toast.error('Indica quién recibió el material o servicio en campo.');
      return;
    }
    setEdBusy(true);
    try {
      const ahora = nowISO();
      const autor = (await perfilNombre()) || session?.user?.email || 'Usuario';
      const maqTrim = edMaquinaria.trim();
      const notaTrim = edNota.trim();
      const soporteUrl = edSoporteArchivos[0]?.url || null;
      const facNroTrim = edFacturaNumero.trim();

      let obsConTag = inyectarEntregaDirectaEnObservaciones(entregaDirectaFor.observaciones, {
        receptor: receptorTrim,
        maquinaria: maqTrim || null,
        entregadoPor: autor,
        fecha: ahora,
        nota: notaTrim || null,
        soporteUrl,
        soporteArchivos: edSoporteArchivos,
      });

      // 🧾 Si adjuntaron o indicaron Factura en Entrega Directa, guardarla como [FACTURA PROVEEDOR] y sincronizar con Por Pagar
      const proveedorEd = suppliers.find((s) => s.id === entregaDirectaFor.supplier_id)?.name || '';
      let dataFacEd: FacturaData | null = null;
      if (edFacturaArchivos.length > 0 || facNroTrim) {
        const facPrevia = extraerFactura(entregaDirectaFor);
        const primeraFac = edFacturaArchivos[0] || null;
        dataFacEd = {
          numero: facNroTrim || (facPrevia?.numero && facPrevia.numero !== 'ADJ-FACT' ? facPrevia.numero : primeraFac ? 'ADJ-FACT' : 'S/N'),
          empresa: facPrevia?.empresa || proveedorEd || 'Proveedor',
          fecha: facPrevia?.fecha || ahora.slice(0, 10),
          url: primeraFac?.url || null,
          tipo: primeraFac?.tipo || 'image',
          nombre: primeraFac?.nombre || null,
          archivos: edFacturaArchivos,
          nota: facPrevia?.nota || null,
          subidaPor: autor,
          subidaAt: ahora,
        };
        obsConTag = inyectarFacturaEnObservaciones(obsConTag, dataFacEd);
      }

      const detalleFac = dataFacEd
        ? ` · Factura ${dataFacEd.numero}${edFacturaArchivos.length > 0 ? ` (${edFacturaArchivos.length} archivo(s))` : ''}`
        : '';

      const obsFinal = anexarEventoHistorial(obsConTag, {
        at: ahora,
        by: autor,
        byId: uid,
        modulo: 'Requerimientos',
        tipo: 'recepcion_almacen',
        titulo: `Entrega Directa / Consumo en Campo por ${autor}`,
        detalle: `Entregado directamente sin ingresar a stock de almacén. Recibió: ${receptorTrim}${maqTrim ? ` · Maquinaria/Destino: ${maqTrim}` : ''}${notaTrim ? ` · Nota: ${notaTrim}` : ''}${detalleFac}.`,
        reqId: entregaDirectaFor.id,
        reqCode: entregaDirectaFor.code,
      });

      const itemsMarcados = (entregaDirectaFor.items || []).map((it) => ({ ...it, received: true }));

      const { data: updatedRows, error: uErr } = await supabase
        .from('inventory_requirements')
        .update({
          status: 'recibido',
          received_at: entregaDirectaFor.received_at || ahora,
          items: itemsMarcados,
          observaciones: obsFinal,
        })
        .eq('id', entregaDirectaFor.id)
        .select('id');

      if (uErr) throw uErr;
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('No tienes permisos suficientes para cerrar este requerimiento.');
      }

      // Sincronizar la orden de compra vinculada como 'recibida' (sin crear movimientos de inventario)
      try {
        await supabase
          .from('purchase_orders')
          .update({ status: 'recibida', received_at: ahora })
          .eq('inventory_requirement_id', entregaDirectaFor.id);
      } catch { }

      // 🔗 Sincronizar Factura y nota de entrega directa con Cuentas por Pagar (`public.cuentas`)
      try {
        const { data: existCxp } = await supabase
          .from('cuentas')
          .select('id, nota, documento, factura_url')
          .eq('inventory_requirement_id', entregaDirectaFor.id)
          .limit(1);

        const primeraUrlFac = edFacturaArchivos[0]?.url || null;
        if (existCxp && existCxp.length > 0) {
          const cta0 = existCxp[0] as any;
          let notaCxp = String(cta0.nota || '');
          if (dataFacEd) {
            notaCxp = inyectarFacturaEnCuentaNota(notaCxp, dataFacEd) || notaCxp;
          }
          const patchCta: Record<string, any> = {
            updated_at: ahora,
          };
          if (dataFacEd) {
            patchCta.nota = notaCxp;
            if (facNroTrim) patchCta.documento = facNroTrim;
            if (primeraUrlFac) patchCta.factura_url = primeraUrlFac;
          }
          if (Object.keys(patchCta).length > 1) {
            await supabase.from('cuentas').update(patchCta).eq('id', cta0.id).select('id');
          }
        } else if (dataFacEd && entregaDirectaFor.supplier_id) {
          const montoEdUsd = totalUsdDe(entregaDirectaFor);
          if (montoEdUsd > 0) {
            const baseTxt = `Entrega directa de requerimiento ${entregaDirectaFor.code}.${notaTrim ? ` Nota: ${notaTrim}` : ''}`;
            await supabase
              .from('cuentas')
              .insert({
                tipo: 'por_pagar',
                supplier_id: entregaDirectaFor.supplier_id,
                inventory_requirement_id: entregaDirectaFor.id,
                concepto: `Entrega directa en campo: ${entregaDirectaFor.title || entregaDirectaFor.code}`,
                documento: facNroTrim || null,
                factura_url: primeraUrlFac,
                monto: montoEdUsd,
                moneda: 'USD',
                fecha_emision: ahora.slice(0, 10),
                estado: 'pendiente',
                nota: inyectarFacturaEnCuentaNota(baseTxt, dataFacEd),
                created_by: uid,
              })
              .select('id');
          }
        }
      } catch (eCxpEd) {
        console.warn('Sync entrega directa cxp error:', eCxpEd);
      }

      setEntregaDirectaFor(null);
      refetch();
      refetchCuentas();
      toast.success(
        dataFacEd
          ? 'Entrega directa y factura guardadas (sincronizadas con Por Pagar, sin sumar stock).'
          : 'Entrega directa registrada. No se sumó stock al almacén.',
      );
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo registrar la entrega directa.');
    } finally {
      setEdBusy(false);
    }
  };

  const inp = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;

  let seq = 0;
  const newKey = () => `${Date.now()}-${seq++}-${rows.length}`;
  const fmtClean = (n: number) => (n > 0 ? (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '') : '0');

  const cantidadItemsOriginalesEdit = editId
    ? ((allReqs || []).find((x) => x.id === editId)?.items?.length ?? 0)
    : 0;

  const addBlank = () => {
    const chk = verificarPuedeAgregarItem({
      tipo: 'requerimiento',
      itemsActualesCount: rows.length,
      esEdicion: Boolean(editId),
      cantidadItemsOriginales: cantidadItemsOriginalesEdit,
      cfg: configLimites,
      userId: uid,
      isAdmin,
    });
    if (!chk.ok) {
      toast.error(
        chk.error ||
          `Se alcanzó el límite máximo de ${chk.topeEfectivo} ítems / cosas por requerimiento.`,
      );
      return;
    }
    setRows((r) => [...r, {
      key: newKey(),
      product_id: null,
      name: '',
      unit: '',
      qty: '1',
      modo_precio: 'unidad',
      price: '0',
      price_bs: '0',
      total_usd: '0',
      total_bs: '0',
      currency: 'USD',
      note: '',
      image_url: '',
      exento: false,
      presupuestos: [],
      presupuestosAbierto: false,
    }]);
  };
  const addFromProduct = (it: InventoryLevel) => {
    const blankIdx = rows.findIndex(
      (x) => !x.product_id && !x.name.trim() && (parseNum(x.price) === 0 || x.price === '0'),
    );
    const chk = verificarPuedeAgregarItem({
      tipo: 'requerimiento',
      itemsActualesCount: rows.length,
      esEdicion: Boolean(editId),
      cantidadItemsOriginales: cantidadItemsOriginalesEdit,
      esFusionDeStockExistente: blankIdx >= 0,
      cfg: configLimites,
      userId: uid,
      isAdmin,
    });
    if (!chk.ok) {
      toast.error(
        chk.error ||
          `Se alcanzó el límite máximo de ${chk.topeEfectivo} ítems / cosas por requerimiento.`,
      );
      return;
    }
    const pUsd = Number(it.avg_cost) || 0;
    const pBs = rate && rate > 0 ? fmtClean(pUsd * rate) : '0';
    const nuevaFila: ReqRow = {
      key: newKey(),
      product_id: it.id,
      name: it.name,
      unit: it.unit || '',
      qty: '1',
      modo_precio: 'unidad',
      price: String(pUsd),
      price_bs: pBs,
      total_usd: String(pUsd),
      total_bs: pBs,
      currency: 'USD',
      note: '',
      image_url: '',
      exento: false,
      presupuestos: [],
      presupuestosAbierto: false,
    };
    setRows((r) => {
      const idxVacio = r.findIndex(
        (x) => !x.product_id && !x.name.trim() && (parseNum(x.price) === 0 || x.price === '0'),
      );
      const chkSinFusion = verificarPuedeAgregarItem({
        tipo: 'requerimiento',
        itemsActualesCount: r.length,
        esEdicion: Boolean(editId),
        cantidadItemsOriginales: cantidadItemsOriginalesEdit,
        cfg: configLimites,
        userId: uid,
        isAdmin,
      });
      if (!chkSinFusion.ok && idxVacio >= 0) {
        return r.map((x, idx) => (idx === idxVacio ? { ...nuevaFila, key: x.key } : x));
      }
      return [...r, nuevaFila];
    });
    setPickOpen(false); setQ('');
  };
  const upd = (key: string, field: keyof ReqRow, val: any) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: val } : x)));
  const rm = (key: string) => setRows((r) => r.filter((x) => x.key !== key));

  // Cambio de cantidad: recalcula total (si está en modo 'unidad') o unitario (si está en modo 'total')
  const handleQtyChange = (key: string, val: string) => {
    const clean = onlyDecimal(val);
    const q = Math.max(0.0001, parseNum(clean) || 1);
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const modo = x.modo_precio || 'unidad';
      const nextPresupuestos = (x.presupuestos || []).map((c) => {
        const mCot = c.modo_precio || 'unidad';
        if (mCot === 'total') {
          const tU = parseNum(c.total_usd || '0');
          const tB = parseNum(c.total_bs || '0');
          return {
            ...c,
            precio_usd: tU > 0 ? fmtClean(tU / q) : c.precio_usd,
            precio_bs: tB > 0 ? fmtClean(tB / q) : c.precio_bs,
          };
        } else {
          const uU = parseNum(c.precio_usd || '0');
          const uB = parseNum(c.precio_bs || '0');
          return {
            ...c,
            total_usd: uU > 0 ? fmtClean(uU * q) : c.total_usd,
            total_bs: uB > 0 ? fmtClean(uB * q) : c.total_bs,
          };
        }
      });
      if (modo === 'total') {
        const tUsd = parseNum(x.total_usd || '0');
        const tBs = parseNum(x.total_bs || '0');
        return {
          ...x,
          qty: clean,
          price: tUsd > 0 ? fmtClean(tUsd / q) : '0',
          price_bs: tBs > 0 ? fmtClean(tBs / q) : '0',
          presupuestos: nextPresupuestos,
        };
      } else {
        const uUsd = parseNum(x.price);
        const uBs = parseNum(x.price_bs);
        return {
          ...x,
          qty: clean,
          total_usd: uUsd > 0 ? fmtClean(uUsd * q) : '0',
          total_bs: uBs > 0 ? fmtClean(uBs * q) : '0',
          presupuestos: nextPresupuestos,
        };
      }
    }));
  };

  // Alternar entre 🎯 Precio por Unidad (c/u) y 📦 Precio Total (por todos los objetos del renglón)
  const cambiarModoPrecioRow = (key: string, nuevoModo: 'unidad' | 'total') => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const uUsd = parseNum(x.price);
      const uBs = parseNum(x.price_bs);
      const tUsd = parseNum(x.total_usd || '0') || (uUsd * q);
      const tBs = parseNum(x.total_bs || '0') || (uBs * q);
      return {
        ...x,
        modo_precio: nuevoModo,
        total_usd: tUsd > 0 ? fmtClean(tUsd) : x.price,
        total_bs: tBs > 0 ? fmtClean(tBs) : x.price_bs,
        price: tUsd > 0 ? fmtClean(tUsd / q) : x.price,
        price_bs: tBs > 0 ? fmtClean(tBs / q) : x.price_bs,
      };
    }));
  };

  // Manejo de precio en dólares ($ USD): actualiza Bs EN CADA TECLA usando la tasa activa
  // (la tasa propia del ítem si fue fijada explícitamente, o la tasa BCV del día).
  const handlePrecioUsdChange = (key: string, val: string) => {
    const clean = onlyDecimal(val);
    const numUsd = parseNum(clean);
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      const tasaManualNum = parseNum(x.tasa_manual || '');
      const tasaActiva = tasaManualNum > 0
        ? tasaManualNum
        : (x.bs_manual && x.tasa_propia && x.tasa_propia > 0 ? x.tasa_propia : (rate && rate > 0 ? rate : 0));

      if (clean === '' || numUsd <= 0) {
        const vacio = clean === '' ? '' : '0';
        return {
          ...x,
          price: modo === 'unidad' ? clean : (clean === '' ? '' : '0'),
          total_usd: modo === 'total' ? clean : '0',
          price_bs: x.bs_manual ? x.price_bs : vacio,
          total_bs: x.bs_manual ? x.total_bs : '0',
          usd_manual: false,
          tasa_propia: tasaManualNum > 0 ? tasaManualNum : undefined,
        };
      }

      if (modo === 'total') {
        const nuevoTotBs = tasaActiva > 0
          ? fmtClean(numUsd * tasaActiva)
          : (x.total_bs || '');
        const unitUsd = numUsd > 0 ? fmtClean(numUsd / q) : (clean === '' ? '' : '0');
        const numTotBs = parseNum(nuevoTotBs);
        const unitBs = numTotBs > 0 ? fmtClean(numTotBs / q) : (nuevoTotBs === '' ? '' : '0');
        return {
          ...x,
          total_usd: clean,
          total_bs: nuevoTotBs,
          price: unitUsd,
          price_bs: unitBs,
          usd_manual: true,
        };
      } else {
        const nuevoBs = tasaActiva > 0
          ? fmtClean(numUsd * tasaActiva)
          : x.price_bs;
        const totUsd = numUsd > 0 ? fmtClean(numUsd * q) : '0';
        const numBs = parseNum(nuevoBs);
        const totBs = numBs > 0 ? fmtClean(numBs * q) : '0';
        return {
          ...x,
          price: clean,
          price_bs: nuevoBs,
          total_usd: totUsd,
          total_bs: totBs,
          usd_manual: true,
        };
      }
    }));
  };

  // Manejo de precio en bolívares (Bs):
  // - Si el usuario NO había escrito manualmente en $ USD (!x.usd_manual), convierte Bs -> $ USD en cada tecla con la tasa activa.
  // - Si el usuario YA había escrito en $ USD (x.usd_manual && u > 0), mantiene fijo el $ USD y calcula la tasa propia implícita (Bs / $).
  const handlePrecioBsChange = (key: string, val: string) => {
    const clean = onlyDecimal(val);
    const numBs = parseNum(clean);
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      const tasaManualNum = parseNum(x.tasa_manual || '');
      const tasaBase = tasaManualNum > 0 ? tasaManualNum : (rate && rate > 0 ? rate : 0);

      if (clean === '' || numBs <= 0) {
        const vacio = clean === '' ? '' : '0';
        return {
          ...x,
          price_bs: modo === 'unidad' ? clean : (clean === '' ? '' : '0'),
          total_bs: modo === 'total' ? clean : '0',
          price: x.usd_manual ? x.price : vacio,
          total_usd: x.usd_manual ? x.total_usd : '0',
          bs_manual: false,
          tasa_propia: undefined,
          tasa_manual: undefined,
        };
      }

      if (modo === 'total') {
        const totUsdExistente = parseNum(x.total_usd || '0') || (parseNum(x.price) * q);
        const mantenerUsdManual = Boolean(x.usd_manual && totUsdExistente > 0 && tasaManualNum <= 0);
        const nuevoTotUsd = mantenerUsdManual
          ? (x.total_usd || fmtClean(totUsdExistente))
          : (tasaBase > 0 ? fmtClean(numBs / tasaBase) : (x.total_usd || ''));
        const unitBs = numBs > 0 ? fmtClean(numBs / q) : (clean === '' ? '' : '0');
        const numTotUsd = parseNum(nuevoTotUsd);
        const unitUsd = numTotUsd > 0 ? fmtClean(numTotUsd / q) : x.price;
        const nuevaTasaPropia = mantenerUsdManual && numTotUsd > 0 ? (numBs / numTotUsd) : (tasaManualNum > 0 ? tasaManualNum : undefined);
        return {
          ...x,
          total_bs: clean,
          total_usd: nuevoTotUsd,
          price_bs: unitBs,
          price: unitUsd,
          bs_manual: true,
          tasa_propia: nuevaTasaPropia,
        };
      } else {
        const usdExistente = parseNum(x.price);
        const mantenerUsdManual = Boolean(x.usd_manual && usdExistente > 0 && tasaManualNum <= 0);
        const nuevoUsd = mantenerUsdManual
          ? x.price
          : (tasaBase > 0 ? fmtClean(numBs / tasaBase) : x.price);
        const totBs = numBs > 0 ? fmtClean(numBs * q) : '0';
        const numUsd = parseNum(nuevoUsd);
        const totUsd = numUsd > 0 ? fmtClean(numUsd * q) : '0';
        const nuevaTasaPropia = mantenerUsdManual && numUsd > 0 ? (numBs / numUsd) : (tasaManualNum > 0 ? tasaManualNum : undefined);
        return {
          ...x,
          price_bs: clean,
          price: nuevoUsd,
          total_bs: totBs,
          total_usd: totUsd,
          bs_manual: true,
          tasa_propia: nuevaTasaPropia,
        };
      }
    }));
  };

  // Cambiar directamente la tasa de un ítem (Bs por $) y recalcular sus Bolívares al instante
  const handleTasaItemChange = (key: string, val: string) => {
    const clean = onlyDecimal(val);
    const nuevaTasa = parseNum(clean);
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      const tasaEfectiva = nuevaTasa > 0 ? nuevaTasa : (rate && rate > 0 ? rate : 0);
      if (modo === 'total') {
        const tU = parseNum(x.total_usd || '0') || (parseNum(x.price) * q);
        const tB = tU > 0 && tasaEfectiva > 0 ? fmtClean(tU * tasaEfectiva) : x.total_bs;
        const numTB = parseNum(tB || '0');
        return {
          ...x,
          tasa_manual: clean,
          tasa_propia: nuevaTasa > 0 ? nuevaTasa : undefined,
          bs_manual: nuevaTasa > 0,
          total_bs: tB,
          price_bs: numTB > 0 ? fmtClean(numTB / q) : x.price_bs,
        };
      } else {
        const u = parseNum(x.price);
        const bs = u > 0 && tasaEfectiva > 0 ? fmtClean(u * tasaEfectiva) : x.price_bs;
        const numB = parseNum(bs);
        return {
          ...x,
          tasa_manual: clean,
          tasa_propia: nuevaTasa > 0 ? nuevaTasa : undefined,
          bs_manual: nuevaTasa > 0,
          price_bs: bs,
          total_bs: numB > 0 ? fmtClean(numB * q) : x.total_bs,
        };
      }
    }));
  };

  // Recomputar manualmente con la tasa BCV (botón 🔄), limpiando tasa manual / Bs congelado
  const recomputarDesdeBcv = (key: string, base: 'USD' | 'VES') => {
    if (!rate || rate <= 0) return toast.info('No hay tasa BCV activa para convertir.');
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      if (base === 'USD') {
        if (modo === 'total') {
          const tU = parseNum(x.total_usd || '0') || (parseNum(x.price) * q);
          const tB = fmtClean(tU * rate);
          return {
            ...x,
            total_bs: tB,
            price_bs: fmtClean((tU * rate) / q),
            usd_manual: tU > 0,
            bs_manual: false,
            tasa_propia: undefined,
            tasa_manual: undefined,
          };
        }
        const u = parseNum(x.price);
        const bs = fmtClean(u * rate);
        return {
          ...x,
          price_bs: bs,
          total_bs: fmtClean(u * rate * q),
          usd_manual: u > 0,
          bs_manual: false,
          tasa_propia: undefined,
          tasa_manual: undefined,
        };
      } else {
        if (modo === 'total') {
          const tB = parseNum(x.total_bs || '0') || (parseNum(x.price_bs) * q);
          const tU = fmtClean(tB / rate);
          return {
            ...x,
            total_usd: tU,
            price: fmtClean((tB / rate) / q),
            usd_manual: false,
            bs_manual: tB > 0,
            tasa_propia: undefined,
            tasa_manual: undefined,
          };
        }
        const b = parseNum(x.price_bs);
        const u = fmtClean(b / rate);
        return {
          ...x,
          price: u,
          total_usd: fmtClean((b / rate) * q),
          usd_manual: false,
          bs_manual: b > 0,
          tasa_propia: undefined,
          tasa_manual: undefined,
        };
      }
    }));
  };

  // 🔄 Actualiza de un solo toque TODOS los ítems (desde USD) y las partes BCV del plan de pago a la tasa BCV de hoy.
  const recomputarTodoDesdeBcv = () => {
    if (!rate || rate <= 0) return toast.info('No hay tasa BCV activa para convertir.');
    setRows((prev) => prev.map((x) => {
      // 26-nov-2026: antes de sobrescribir, apartamos el presupuesto con el que estaba.
      const capturado = capturarPresupuestoDeFila(x, rate, null);
      const historial = capturado ?? x.presupuesto_original;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      if (modo === 'total') {
        const tU = parseNum(x.total_usd || '0') || (parseNum(x.price) * q);
        if (!(tU > 0)) return { ...x, bs_manual: false, tasa_propia: undefined, tasa_manual: undefined, presupuesto_original: historial };
        return {
          ...x,
          total_bs: fmtClean(tU * rate),
          price_bs: fmtClean((tU * rate) / q),
          usd_manual: true,
          bs_manual: false,
          tasa_propia: undefined,
          tasa_manual: undefined,
          presupuesto_original: historial,
        };
      }
      const u = parseNum(x.price);
      if (!(u > 0)) return { ...x, bs_manual: false, tasa_propia: undefined, tasa_manual: undefined, presupuesto_original: historial };
      return {
        ...x,
        price_bs: fmtClean(u * rate),
        total_bs: fmtClean(u * rate * q),
        usd_manual: true,
        bs_manual: false,
        tasa_propia: undefined,
        tasa_manual: undefined,
        presupuesto_original: historial,
      };
    }));
    if (planForm) {
      const { plan: planAct, cambio } = actualizarPlanABcv(planForm, rate);
      if (cambio && planAct) setPlanForm(planAct.original ? planAct : { ...planAct, original: planForm });
    }
    toast.success(`🔄 Ítems y plan BCV actualizados a ${rate.toFixed(2)} Bs/$. El presupuesto original se conserva.`);
  };

  // 📋 Cotizaciones / Presupuestos alternativos por renglón (uno o varios presupuestos por ítem)
  const agregarPresupuesto = (key: string) => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const list = x.presupuestos || [];
      const nuevo: PresupuestoItem = {
        id: `cot-${Date.now()}-${list.length}`,
        proveedor: '',
        concepto: x.name || '',
        metodo_pago: 'efectivo_usd',
        modo_precio: x.modo_precio || 'unidad',
        precio_usd: '',
        precio_bs: '',
        total_usd: '',
        total_bs: '',
        archivos: [],
        nota: '',
      };
      return { ...x, presupuestos: [...list, nuevo], presupuestosAbierto: true };
    }));
  };

  const cambiarModoPrecioPresupuesto = (key: string, cotId: string, nuevoModo: 'unidad' | 'total') => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const list = (x.presupuestos || []).map((c) => {
        if (c.id !== cotId) return c;
        const uU = parseNum(c.precio_usd);
        const uB = parseNum(c.precio_bs);
        const tU = parseNum(c.total_usd || '0') || (uU * q);
        const tB = parseNum(c.total_bs || '0') || (uB * q);
        return {
          ...c,
          modo_precio: nuevoModo,
          total_usd: tU > 0 ? fmtClean(tU) : c.precio_usd,
          total_bs: tB > 0 ? fmtClean(tB) : c.precio_bs,
          precio_usd: tU > 0 ? fmtClean(tU / q) : c.precio_usd,
          precio_bs: tB > 0 ? fmtClean(tB / q) : c.precio_bs,
        };
      });
      return { ...x, presupuestos: list };
    }));
  };

  const actualizarPresupuesto = (key: string, cotId: string, campo: keyof PresupuestoItem, val: string) => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const list = (x.presupuestos || []).map((c) => {
        if (c.id !== cotId) return c;
        const modo = c.modo_precio || 'unidad';
        const tasaActiva = (c.bs_manual && c.tasa_propia && c.tasa_propia > 0)
          ? c.tasa_propia
          : (rate && rate > 0 ? rate : 0);

        if (campo === 'precio_usd' || campo === 'total_usd') {
          const clean = onlyDecimal(val);
          const numU = parseNum(clean);
          if (clean === '' || numU <= 0) {
            const vacio = clean === '' ? '' : '0';
            return {
              ...c,
              precio_usd: modo === 'unidad' ? clean : '',
              total_usd: modo === 'total' ? clean : '',
              precio_bs: c.bs_manual ? c.precio_bs : vacio,
              total_bs: c.bs_manual ? c.total_bs : vacio,
              usd_manual: false,
              tasa_propia: undefined,
            };
          }
          if (modo === 'total') {
            const nuevoTotBs = tasaActiva > 0 ? fmtClean(numU * tasaActiva) : (c.total_bs || '');
            const unitUsd = numU > 0 ? fmtClean(numU / q) : '';
            const numTotBs = parseNum(nuevoTotBs);
            const unitBs = numTotBs > 0 ? fmtClean(numTotBs / q) : c.precio_bs;
            return { ...c, total_usd: clean, total_bs: nuevoTotBs, precio_usd: unitUsd, precio_bs: unitBs, usd_manual: true };
          } else {
            const nuevoBs = tasaActiva > 0 ? fmtClean(numU * tasaActiva) : c.precio_bs;
            const totUsd = numU > 0 ? fmtClean(numU * q) : '';
            const numBs = parseNum(nuevoBs);
            const totBs = numBs > 0 ? fmtClean(numBs * q) : (c.total_bs || '');
            return { ...c, precio_usd: clean, precio_bs: nuevoBs, total_usd: totUsd, total_bs: totBs, usd_manual: true };
          }
        }
        if (campo === 'precio_bs' || campo === 'total_bs') {
          const clean = onlyDecimal(val);
          const numB = parseNum(clean);
          if (clean === '' || numB <= 0) {
            const vacio = clean === '' ? '' : '0';
            return {
              ...c,
              precio_bs: modo === 'unidad' ? clean : '',
              total_bs: modo === 'total' ? clean : '',
              precio_usd: c.usd_manual ? c.precio_usd : vacio,
              total_usd: c.usd_manual ? c.total_usd : vacio,
              bs_manual: false,
              tasa_propia: undefined,
            };
          }
          if (modo === 'total') {
            const totUsdExistente = parseNum(c.total_usd || '0') || (parseNum(c.precio_usd) * q);
            const mantenerUsdManual = Boolean(c.usd_manual && totUsdExistente > 0);
            const nuevoTotUsd = mantenerUsdManual
              ? (c.total_usd || fmtClean(totUsdExistente))
              : (rate && rate > 0 ? fmtClean(numB / rate) : (c.total_usd || ''));
            const unitBs = numB > 0 ? fmtClean(numB / q) : '';
            const numTotUsd = parseNum(nuevoTotUsd);
            const unitUsd = numTotUsd > 0 ? fmtClean(numTotUsd / q) : c.precio_usd;
            return {
              ...c,
              total_bs: clean,
              total_usd: nuevoTotUsd,
              precio_bs: unitBs,
              precio_usd: unitUsd,
              bs_manual: true,
              tasa_propia: mantenerUsdManual && numTotUsd > 0 ? (numB / numTotUsd) : undefined,
            };
          } else {
            const usdExistente = parseNum(c.precio_usd);
            const mantenerUsdManual = Boolean(c.usd_manual && usdExistente > 0);
            const nuevoUsd = mantenerUsdManual
              ? c.precio_usd
              : (rate && rate > 0 ? fmtClean(numB / rate) : c.precio_usd);
            const totBs = numB > 0 ? fmtClean(numB * q) : '';
            const numUsd = parseNum(nuevoUsd);
            const totUsd = numUsd > 0 ? fmtClean(numUsd * q) : (c.total_usd || '');
            return {
              ...c,
              precio_bs: clean,
              precio_usd: nuevoUsd,
              total_bs: totBs,
              total_usd: totUsd,
              bs_manual: true,
              tasa_propia: mantenerUsdManual && numUsd > 0 ? (numB / numUsd) : undefined,
            };
          }
        }
        return { ...c, [campo]: val };
      });
      return { ...x, presupuestos: list };
    }));
  };

  // Subir uno o varios soportes (PDF o foto) dentro de un presupuesto comparativo de un renglón
  const [subiendoPresupuestoId, setSubiendoPresupuestoId] = useState<string | null>(null);
  const subirArchivoPresupuestoItem = async (rowKey: string, cotId: string, origen: 'camara' | 'archivo') => {
    setSubiendoPresupuestoId(cotId);
    try {
      const nuevos: FormatoAdjunto[] = [];
      if (origen === 'camara') {
        const res = await captureAndUploadPhoto('requerimientos', `presupuesto-${cotId}`);
        if (!res.ok) { if (res.error) toast.error(res.error); return; }
        if (res.url) {
          nuevos.push({
            id: `pfile-${Date.now()}`,
            url: res.url,
            kind: 'image',
            name: `Foto Presupuesto.jpg`,
          });
        }
      } else {
        const res = await pickAndUploadRequirementFiles(`presupuesto-${cotId}`);
        if (!res.ok) { if (res.error) toast.error(res.error); return; }
        if (res.files && res.files.length > 0) {
          res.files.forEach((f, idx) => {
            nuevos.push({
              id: `pfile-${Date.now()}-${idx}`,
              url: f.url,
              kind: f.kind,
              name: f.name || `Presupuesto ${idx + 1}`,
            });
          });
        }
      }
      if (nuevos.length > 0) {
        setRows((r) => r.map((x) => {
          if (x.key !== rowKey) return x;
          return {
            ...x,
            presupuestos: (x.presupuestos || []).map((c) =>
              c.id === cotId ? { ...c, archivos: [...(c.archivos || []), ...nuevos] } : c
            ),
          };
        }));
        toast.success(`${nuevos.length} presupuesto(s) adjuntado(s).`);
      }
    } finally {
      setSubiendoPresupuestoId(null);
    }
  };

  const quitarArchivoPresupuestoItem = (rowKey: string, cotId: string, fileId: string) => {
    setRows((r) => r.map((x) => {
      if (x.key !== rowKey) return x;
      return {
        ...x,
        presupuestos: (x.presupuestos || []).map((c) =>
          c.id === cotId ? { ...c, archivos: (c.archivos || []).filter((a) => a.id !== fileId) } : c
        ),
      };
    }));
  };

  const eliminarPresupuesto = (key: string, cotId: string) => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      return { ...x, presupuestos: (x.presupuestos || []).filter((c) => c.id !== cotId) };
    }));
  };

  const aplicarPresupuestoAlItem = (key: string, cot: PresupuestoItem) => {
    setRows((r) => r.map((x) => {
      if (x.key !== key) return x;
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = cot.modo_precio || 'unidad';
      const uUsd = parseNum(cot.precio_usd);
      const uBs = parseNum(cot.precio_bs);
      const tUsd = parseNum(cot.total_usd || '0') || (uUsd * q);
      const tBs = parseNum(cot.total_bs || '0') || (uBs * q);
      const matchingSupplier = suppliers.find((s) => s.name.trim().toLowerCase() === cot.proveedor.trim().toLowerCase());
      const finalUUsd = uUsd > 0 ? uUsd : (tUsd > 0 ? tUsd / q : parseNum(x.price));
      const finalUBs = uBs > 0 ? uBs : (tBs > 0 ? tBs / q : parseNum(x.price_bs));
      const tasaCot = finalUUsd > 0 && finalUBs > 0 ? (finalUBs / finalUUsd) : 0;
      const tieneTasaPropia = Boolean(tasaCot > 0 && rate && rate > 0 && Math.abs(tasaCot - rate) > 0.05);
      return {
        ...x,
        modo_precio: modo,
        price: uUsd > 0 ? fmtClean(uUsd) : (tUsd > 0 ? fmtClean(tUsd / q) : x.price),
        price_bs: uBs > 0 ? fmtClean(uBs) : (tBs > 0 ? fmtClean(tBs / q) : x.price_bs),
        total_usd: tUsd > 0 ? fmtClean(tUsd) : (uUsd > 0 ? fmtClean(uUsd * q) : x.total_usd),
        total_bs: tBs > 0 ? fmtClean(tBs) : (uBs > 0 ? fmtClean(uBs * q) : x.total_bs),
        usd_manual: finalUUsd > 0,
        bs_manual: Boolean(cot.bs_manual || tieneTasaPropia),
        tasa_propia: tieneTasaPropia ? tasaCot : cot.tasa_propia,
        tasa_manual: tieneTasaPropia ? fmtClean(tasaCot) : undefined,
        supplier_name: cot.proveedor || x.supplier_name,
        supplier_id: matchingSupplier ? matchingSupplier.id : x.supplier_id,
        metodo_pago: cot.metodo_pago || x.metodo_pago,
      };
    }));
    const metObj = METODOS_PAGO_COTIZACION.find((m) => m.key === cot.metodo_pago);
    toast.success(`Presupuesto de "${cot.proveedor || 'Proveedor'}" aplicado al ítem${metObj ? ` (${metObj.icon} ${metObj.label})` : ''}.`);
  };

  // Sube una IMAGEN de referencia de un producto (toma foto o elige de galería) y la
  // deja en esa fila. Se guarda dentro del ítem (JSON) al enviar el requerimiento y
  // sale en el PDF junto a la descripción del producto.
  const subirImagenProducto = async (key: string) => {
    setSubiendoImgKey(key);
    try {
      const res = await captureAndUploadPhoto('requerimientos', 'productos');
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      upd(key, 'image_url', res.url!);
    } finally {
      setSubiendoImgKey(null);
    }
  };

  const nq = norm(q);
  const productos = levels.filter((it) => !nq || norm(it.name).includes(nq) || norm(it.sku ?? '').includes(nq)).slice(0, 25);

  const perfilNombre = async (): Promise<string | null> => {
    if (!uid) return null;
    const { data } = await supabase.from('profiles').select('full_name').eq('id', uid).maybeSingle();
    return (data as any)?.full_name ?? null;
  };

  // Adjunta formatos (imagen/PDF) AL CREAR/EDITAR: sube uno o varios archivos y los
  // acumula en la lista `formatos`; se guardan junto con el requerimiento al enviar.
  const adjuntarFormatoNuevo = async () => {
    setSubiendoNuevo(true);
    try {
      const folder = editId || `nuevo-${Date.now()}`;
      const res = await pickAndUploadRequirementFiles(folder);
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      if (res.files && res.files.length > 0) {
        const nuevos: FormatoAdjunto[] = res.files.map((f, idx) => ({
          id: `fmt-${Date.now()}-${idx}`,
          url: f.url,
          kind: f.kind,
          name: f.name,
        }));
        setFormatos((prev) => [...prev, ...nuevos]);
        toast.success(`${nuevos.length} formato(s) cargado(s) correctamente.`);
      }
    } finally {
      setSubiendoNuevo(false);
    }
  };

  const tomarFotoFormatoNuevo = async () => {
    setSubiendoNuevo(true);
    try {
      const folder = editId || `nuevo-${Date.now()}`;
      const res = await captureAndUploadPhoto('requerimientos', folder);
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      if (res.url) {
        const nuevo: FormatoAdjunto = {
          id: `fmt-cam-${Date.now()}`,
          url: res.url,
          kind: 'image',
          name: `Foto_${new Date().toLocaleTimeString('es-VE').replace(/:/g, '-')}.jpg`,
        };
        setFormatos((prev) => [...prev, nuevo]);
        toast.success('Foto adjuntada al requerimiento.');
      }
    } finally {
      setSubiendoNuevo(false);
    }
  };

  const quitarFormato = (id: string) => {
    setFormatos((prev) => prev.filter((f) => f.id !== id));
  };

  /** Deja el formulario en blanco. En UNA función: con 12 campos, resetear a mano
   *  en cada salida terminaba dejando alguno pegado del requerimiento anterior. */
  const limpiarForm = () => {
    setEditId(null); setTitle(''); setNote(''); setCompanyId(null); setSupplierId(null);
    setEmpresaPagadoraId(null); setEmpresaPagadoraNombre(null);
    setAlicuotaIva('16');
    setIslrCfg({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
    setRows([]); setFormatos([]); setRespId(null); setRespNombre(null);
    setRespComprasNombre(null); setRespComprasLibre('');
    setPrioridadReq(null); setMotoId(null); setMotoNombre(''); setExtrasAntes(null);
    setSolicitante(SIN_PERSONA); setAutorizado(SIN_PERSONA);
    setDestino(null); setReqMachineryId(null); setReqVehicleId(null); setReqPickEquipoOpen(false); setReqBusqEquipo('');
    setArea(''); setAreaLibre(false); setCondicionesPago(''); setObservaciones('');
    setPlanForm(null); setPlanFormAntes('null');
    setDraftCotizacionesReq([]); setDraftCotModalReqOpen(false);
  };

  const draftRequirementItems = useMemo<RequirementLine[]>(() => {
    return rows
      .filter((x) => x.name.trim())
      .map((x) => {
        const qNum = Math.max(0.0001, parseNum(x.qty) || 1);
        const modo = x.modo_precio || 'unidad';
        const rawTotalUsd = parseNum(x.total_usd || '0');
        const rawUnitUsd = parseNum(x.price);
        const pUsd =
          modo === 'total' && rawTotalUsd > 0
            ? Math.round((rawTotalUsd / qNum) * 10000) / 10000
            : rawUnitUsd;
        const totUsd =
          modo === 'total' && rawTotalUsd > 0
            ? rawTotalUsd
            : Math.round(pUsd * qNum * 100) / 100;
        const supObj = x.supplier_id
          ? suppliers.find((s) => s.id === x.supplier_id)
          : supplierId
          ? suppliers.find((s) => s.id === supplierId)
          : null;
        return {
          product_id: x.product_id,
          name: x.name.trim().toUpperCase(),
          unit: x.unit.trim().toUpperCase() || null,
          qty: parseNum(x.qty) || 1,
          modo_precio: modo,
          est_price: pUsd,
          price_usd: pUsd,
          total_usd: totUsd,
          currency: 'USD',
          exento: Boolean(x.exento),
          supplier_id: x.supplier_id || supplierId || null,
          supplier_name: x.supplier_name || supObj?.name || null,
        };
      });
  }, [rows, supplierId, suppliers]);

  const draftCotizacionesReqEfectivas = useMemo<CotizacionAlternativa[]>(() => {
    return resolverCotizacionesCompra({
      req: {
        supplier_id: supplierId,
        items: draftRequirementItems,
        cotizaciones: draftCotizacionesReq,
      },
      suppliers,
      rateBcv: rate || 0,
    });
  }, [supplierId, draftRequirementItems, draftCotizacionesReq, suppliers, rate]);

  const aplicarCotizacionesEnDraftReq = async (
    nuevas: CotizacionAlternativa[],
    ganadora?: CotizacionAlternativa | null
  ) => {
    const limpias: CotizacionAlternativa[] = (nuevas || []).map((x) => {
      const { es_base_actual: _b, ...rest } = x;
      return rest;
    });
    setDraftCotizacionesReq(limpias);

    if (ganadora) {
      let supIdFinal =
        ganadora.supplier_id ||
        suppliers.find((s) => norm(s.name) === norm(ganadora.supplier_name))?.id ||
        null;
      const nombreLimpio = String(ganadora.supplier_name || '').trim();
      if (!supIdFinal && nombreLimpio) {
        try {
          const { data: nuevoSup, error: errSup } = await supabase
            .from('suppliers')
            .insert({ name: nombreLimpio.toUpperCase() })
            .select('id')
            .maybeSingle();
          if (!errSup && nuevoSup?.id) {
            supIdFinal = String(nuevoSup.id);
            invalidateTableCache('suppliers');
            refetchSuppliers();
          }
        } catch {
          // Silencioso
        }
      }
      if (supIdFinal) setSupplierId(supIdFinal);
      if (!condicionesPago.trim() && ganadora.payment_terms) {
        setCondicionesPago(ganadora.payment_terms);
      }

      if (draftRequirementItems.length > 0) {
        const resGan = aplicarCotizacionGanadoraARequerimiento({
          itemsActuales: draftRequirementItems,
          ivaAlicuota: createAlicuotaNum,
          ganadora: { ...ganadora, supplier_id: supIdFinal || ganadora.supplier_id },
          todasLasCotizaciones: limpias,
          suppliers,
          rateBcv: rate || 0,
        });
        setDraftCotizacionesReq(resGan.cotizacionesActualizadas);
        let validIdx = 0;
        setRows((prev) =>
          prev.map((row) => {
            if (!row.name.trim()) return row;
            const updItem = resGan.itemsActualizados[validIdx++];
            if (!updItem) return row;
            const uUsd = Number(updItem.price_usd ?? updItem.est_price) || 0;
            const tUsd = Number(updItem.total_usd) || Math.round(uUsd * (parseNum(row.qty) || 1) * 100) / 100;
            const uBs = Number(updItem.price_bs) || (rate && rate > 0 ? Math.round(uUsd * rate * 100) / 100 : 0);
            const tBs = Number(updItem.total_bs) || (rate && rate > 0 ? Math.round(tUsd * rate * 100) / 100 : 0);
            return {
              ...row,
              modo_precio: updItem.modo_precio || row.modo_precio || 'unidad',
              price: fmtClean(uUsd),
              total_usd: fmtClean(tUsd),
              price_bs: fmtClean(uBs),
              total_bs: fmtClean(tBs),
              usd_manual: uUsd > 0,
              supplier_id: supIdFinal || updItem.supplier_id || row.supplier_id,
              supplier_name: updItem.supplier_name || nombreLimpio || row.supplier_name,
            };
          })
        );
      }
    }
  };

  // 💳 Modal de edición rápida de datos financieros del proveedor
  const abrirEditarPagoProv = (s: Supplier) => {
    setProvParaPago(s);
    setProvBanco(s.bank_name ?? '');
    setProvNumCuenta(s.account_number ?? '');
    setProvTipoCuenta(s.account_type ?? 'Corriente');
    setProvTitular(s.account_holder ?? s.name);
    setProvDocTitular(s.account_id_doc ?? (s.rif ?? ''));
    setProvPagoMovilTel(s.pago_movil_phone ?? (s.phone ?? ''));
    setProvPagoMovilDoc(s.pago_movil_id ?? (s.rif ?? ''));
    setProvPagoMovilBanco(s.pago_movil_bank ?? (s.bank_name ?? ''));
    setProvBinanceId(s.binance_id ?? '');
    const cap = extraerCapturaPago(s);
    setProvPaymentPhotoUrl(cap?.url ?? '');
    setProvPaymentPhotoName(cap?.name ?? '');
    setProvNotasPago(limpiarNotasUsuario(s.payment_notes));
    setModalPagoProvOpen(true);
  };

  const subirCapturaProvArchivo = async () => {
    try {
      setSubiendoCapturaProv(true);
      const res = await pickAndUploadDocFile('proveedores', provParaPago?.id || 'nuevo');
      if (res.ok && res.url) {
        setProvPaymentPhotoUrl(res.url);
        if (!provPaymentPhotoName.trim()) {
          setProvPaymentPhotoName(res.name || 'Captura de pago / QR');
        }
        toast.success('Captura del proveedor cargada con éxito.');
      } else if (res.error) {
        toast.error(res.error);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al subir captura');
    } finally {
      setSubiendoCapturaProv(false);
    }
  };

  const tomarFotoCapturaProv = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        toast.error('Permiso de cámara denegado.');
        return;
      }
      setSubiendoCapturaProv(true);
      const res = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const folder = 'proveedores';
      const id = provParaPago?.id || 'nuevo';
      const path = `${folder}/${id}/${Date.now()}.jpg`;

      let up: any;
      // 🗜️ 11-nov-2026: la foto se sube OPTIMIZADA (JPEG ≤1600 px); si no se pudo, la original.
      const optimizada = await optimizarAssetParaSubir(asset);
      if (optimizada) {
        up = await supabase.storage.from('machinery').upload(path, optimizada as any, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      } else if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        up = await supabase.storage.from('machinery').upload(path, blob, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      } else {
        const base64Str = asset.base64 || '';
        const byteCharacters = atob(base64Str);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        up = await supabase.storage.from('machinery').upload(path, byteArray, {
          contentType: 'image/jpeg',
          upsert: true,
        });
      }
      if (up?.error) {
        toast.error(up.error.message);
        return;
      }
      const { data } = supabase.storage.from('machinery').getPublicUrl(path);
      if (data?.publicUrl) {
        setProvPaymentPhotoUrl(data.publicUrl);
        if (!provPaymentPhotoName.trim()) {
          setProvPaymentPhotoName('Foto tomada con cámara');
        }
        toast.success('Foto guardada con éxito.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al tomar foto');
    } finally {
      setSubiendoCapturaProv(false);
    }
  };

  const guardarPagoProv = async () => {
    if (!provParaPago) return;
    setGuardandoPagoProv(true);
    try {
      const finalNotes = empaquetarNotasConCaptura(provNotasPago, provPaymentPhotoUrl, provPaymentPhotoName);
      const payload = {
        bank_name: provBanco.trim() || null,
        account_number: provNumCuenta.trim() || null,
        account_type: provTipoCuenta.trim() || null,
        account_holder: provTitular.trim() || null,
        account_id_doc: provDocTitular.trim() || null,
        pago_movil_phone: provPagoMovilTel.trim() || null,
        pago_movil_id: provPagoMovilDoc.trim() || null,
        pago_movil_bank: provPagoMovilBanco.trim() || null,
        binance_id: provBinanceId.trim() || null,
        payment_notes: finalNotes,
      };
      const { error } = await supabase.from('suppliers').update(payload).eq('id', provParaPago.id);
      if (error) throw error;
      setModalPagoProvOpen(false);
      await refetch();
      toast.success('Coordenadas de pago del proveedor actualizadas con éxito.');
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudieron guardar los datos de pago.');
    } finally {
      setGuardandoPagoProv(false);
    }
  };

  // ── Factura Fiscal / Comercial & Recibo de Pago (Expediente Unificado) ──
  const abrirSubirFactura = (r: InventoryRequirement) => {
    setFacturaTarget(r);
    const fac = extraerFactura(r);
    const provDefecto =
      suppliers.find((s) => s.id === r.supplier_id)?.name ||
      r.items?.map((it) => it.supplier_name || suppliers.find((s) => s.id === it.supplier_id)?.name).find(Boolean) ||
      '';
    setFacturaProvSearch('');
    setFacturaProvOpen(false);
    if (fac) {
      setFacturaNumero(fac.numero || '');
      const empGuardada =
        fac.empresa && fac.empresa !== 'Inversiones Las Ilusiones' && fac.empresa !== 'Golden Touch'
          ? fac.empresa
          : provDefecto || fac.empresa || '';
      setFacturaEmpresa(empGuardada);
      setFacturaFecha(fac.fecha || new Date().toISOString().slice(0, 10));
      setFacturaUrl(fac.url || null);
      setFacturaTipo(fac.tipo || 'image');
      setFacturaNombre(fac.nombre || null);
      setFacturaNota(fac.nota || '');
    } else {
      setFacturaNumero('');
      setFacturaEmpresa(provDefecto);
      setFacturaFecha(new Date().toISOString().slice(0, 10));
      setFacturaUrl(null);
      setFacturaTipo('image');
      setFacturaNombre(null);
      setFacturaNota('');
    }

    const rec = extraerReciboPago(r);
    if (rec) {
      setReciboPagoUrl(rec.url || null);
      setReciboPagoTipo(rec.tipo || 'image');
      setReciboPagoNombre(rec.nombre || null);
      setReciboPagoRef(rec.referencia || '');
      setReciboPagoFecha(rec.fecha || new Date().toISOString().slice(0, 10));
      setReciboPagoMetodo(rec.metodo || '');
      setReciboPagoNota(rec.nota || '');
    } else {
      setReciboPagoUrl(null);
      setReciboPagoTipo('image');
      setReciboPagoNombre(null);
      setReciboPagoRef('');
      setReciboPagoFecha(new Date().toISOString().slice(0, 10));
      setReciboPagoMetodo('');
      setReciboPagoNota('');
    }

    setFacturaModalOpen(true);
  };

  const subirArchivoFactura = async () => {
    if (!facturaTarget) return;
    setSubiendoFactura(true);
    try {
      const res = await pickAndUploadRequirementFile(`facturas/${facturaTarget.id}`);
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return;
      }
      setFacturaUrl(res.url || null);
      setFacturaTipo(res.kind || 'image');
      setFacturaNombre(res.name || 'factura');
      toast.success('Archivo de factura cargado.');
    } catch (e: any) {
      toast.error('Error al subir archivo: ' + (e?.message ?? e));
    } finally {
      setSubiendoFactura(false);
    }
  };

  const tomarFotoFactura = async () => {
    if (!facturaTarget) return;
    setSubiendoFactura(true);
    try {
      const res = await captureAndUploadPhoto(`facturas/${facturaTarget.id}`);
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return;
      }
      setFacturaUrl(res.url || null);
      setFacturaTipo('image');
      setFacturaNombre('Foto Factura');
      toast.success('Foto de factura capturada.');
    } catch (e: any) {
      toast.error('Error al capturar foto: ' + (e?.message ?? e));
    } finally {
      setSubiendoFactura(false);
    }
  };

  const subirArchivoReciboPago = async () => {
    if (!facturaTarget) return;
    setSubiendoReciboPago(true);
    try {
      const res = await pickAndUploadRequirementFile(`recibos_pago/${facturaTarget.id}`);
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return;
      }
      setReciboPagoUrl(res.url || null);
      setReciboPagoTipo(res.kind || 'image');
      setReciboPagoNombre(res.name || 'recibo_pago');
      toast.success('Archivo de recibo de pago cargado.');
    } catch (e: any) {
      toast.error('Error al subir archivo: ' + (e?.message ?? e));
    } finally {
      setSubiendoReciboPago(false);
    }
  };

  const tomarFotoReciboPago = async () => {
    if (!facturaTarget) return;
    setSubiendoReciboPago(true);
    try {
      const res = await captureAndUploadPhoto(`recibos_pago/${facturaTarget.id}`);
      if (!res.ok) {
        if (res.error) toast.error(res.error);
        return;
      }
      setReciboPagoUrl(res.url || null);
      setReciboPagoTipo('image');
      setReciboPagoNombre('Foto Recibo Pago');
      toast.success('Foto de recibo de pago capturada.');
    } catch (e: any) {
      toast.error('Error al capturar foto: ' + (e?.message ?? e));
    } finally {
      setSubiendoReciboPago(false);
    }
  };

  // ── Configuración de Usuario Designado para Aprobar Requerimientos (solo responsables de sistemas) ──
  const abrirConfigModal = () => {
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

  const toggleUsuarioAprobador = (u: { id: string; full_name: string }) => {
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

  const guardarConfigModal = async () => {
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
        ? `Aprobación configurada: ${nombresFinales.join(', ')} (${cfgExigirEnTodos ? 'Todos los requerimientos' : `> $${m.toLocaleString()} USD`}).`
        : 'Regla de aprobador designado desactivada.'
    );
  };

  const guardarFacturaModal = async () => {
    if (!facturaTarget) return;
    const hayDatosFactura = Boolean(
      facturaNumero.trim() || facturaUrl || facturaNota.trim() || facturaEmpresa.trim()
    );
    const hayDatosRecibo = Boolean(
      reciboPagoUrl || reciboPagoRef.trim() || reciboPagoNota.trim()
    );
    if (!hayDatosFactura && !hayDatosRecibo) {
      toast.error('Indica al menos los datos/nota de la factura o del recibo de pago.');
      return;
    }
    setGuardandoFactura(true);
    try {
      const userName = await perfilNombre();
      let nuevaObs = facturaTarget.observaciones || '';
      const provDefault =
        suppliers.find((s) => s.id === facturaTarget.supplier_id)?.name || 'Proveedor';

      let dataFac: FacturaData | null = null;
      const ahoraExp = nowISO();
      const autorExp = userName || session?.user?.email || 'Administración';
      let evHistFac: any = null;
      let evHistRec: any = null;

      if (facturaNumero.trim() || facturaUrl || facturaNota.trim()) {
        dataFac = {
          numero: facturaNumero.trim() || (facturaUrl ? 'ADJ-FACT' : 'S/N'),
          empresa: facturaEmpresa.trim() || provDefault,
          fecha: facturaFecha || ahoraExp.slice(0, 10),
          url: facturaUrl || null,
          tipo: facturaTipo || 'image',
          nombre: facturaNombre || null,
          nota: facturaNota.trim() || null,
          subidaPor: autorExp,
          subidaAt: ahoraExp,
        };
        nuevaObs = inyectarFacturaEnObservaciones(nuevaObs, dataFac);
        evHistFac = {
          id: `ev-fac-${Date.now()}`,
          at: ahoraExp,
          by: autorExp,
          byId: uid,
          modulo: 'Requerimientos' as const,
          tipo: 'factura_registrada' as const,
          titulo: `Factura N° ${dataFac.numero} cargada por ${autorExp}`,
          detalle: `Proveedor: ${dataFac.empresa}${dataFac.nota ? ` · Nota: ${dataFac.nota}` : ''}`,
          reqId: facturaTarget.id,
          reqCode: facturaTarget.code,
        };
        nuevaObs = anexarEventoHistorial(nuevaObs, evHistFac);
      }

      if (hayDatosRecibo) {
        const dataRec: ReciboPagoData = {
          url: reciboPagoUrl || null,
          tipo: reciboPagoTipo || 'image',
          nombre: reciboPagoNombre || (reciboPagoUrl ? 'Recibo de pago' : null),
          referencia: reciboPagoRef.trim() || null,
          fecha: reciboPagoFecha || ahoraExp.slice(0, 10),
          metodo: reciboPagoMetodo.trim() || null,
          nota: reciboPagoNota.trim() || null,
          subidoPor: autorExp,
          subidoAt: ahoraExp,
        };
        nuevaObs = inyectarReciboPagoEnObservaciones(nuevaObs, dataRec);
        evHistRec = {
          id: `ev-rec-${Date.now()}`,
          at: ahoraExp,
          by: autorExp,
          byId: uid,
          modulo: 'Requerimientos' as const,
          tipo: 'pagado_completo' as const,
          titulo: `Comprobante de pago registrado por ${autorExp}`,
          detalle: `${dataRec.metodo ? `Método: ${dataRec.metodo}` : 'Pago registrado'}${dataRec.referencia ? ` · Ref: ${dataRec.referencia}` : ''}${dataRec.nota ? ` · Nota: ${dataRec.nota}` : ''}`,
          reqId: facturaTarget.id,
          reqCode: facturaTarget.code,
        };
        nuevaObs = anexarEventoHistorial(nuevaObs, evHistRec);
      }

      const patchPayload: Record<string, any> = {
        observaciones: nuevaObs,
      };

      const { error } = await supabase
        .from('inventory_requirements')
        .update(patchPayload)
        .eq('id', facturaTarget.id);

      if (error) throw error;

      // Sincronización automática con Cuentas por Pagar si existe una cuenta ligada.
      // ⚠️ 29-oct-2026: se busca por inventory_requirement_id. Antes era
      //    «order_id = id del requerimiento O el mismo proveedor»: lo primero nunca
      //    calzaba y lo segundo agarraba CUALQUIER cuenta de ese proveedor (la factura
      //    podía caer en la cuenta equivocada). Y si no se subió recibo, la nota se deja
      //    como está (antes se le borraba el recibo que ya tuviera).
      try {
        if (facturaTarget.id) {
          const { data: ctas } = await supabase
            .from('cuentas')
            .select('id, nota, factura_url, documento, estado')
            .eq('inventory_requirement_id', facturaTarget.id)
            .limit(1);
          if (ctas && ctas.length > 0) {
            const targetCta = ctas[0] as any;
            let notaCta = reciboPagoUrl || reciboPagoRef.trim()
              ? inyectarReciboPagoEnNota(targetCta.nota, {
                url: reciboPagoUrl || null,
                tipo: reciboPagoTipo || 'image',
                nombre: 'Recibo de pago',
                referencia: reciboPagoRef.trim() || null,
                metodo: reciboPagoMetodo.trim() || null,
                nota: reciboPagoNota.trim() || null,
                fecha: reciboPagoFecha || ahoraExp.slice(0, 10),
                subidoPor: autorExp,
                subidoAt: ahoraExp,
              })
              : targetCta.nota;
            if (evHistFac) notaCta = anexarEventoHistorial(notaCta, evHistFac);
            if (evHistRec) notaCta = anexarEventoHistorial(notaCta, evHistRec);
            const tienePagoRegistrado = Boolean(reciboPagoUrl || reciboPagoRef.trim());
            await supabase.from('cuentas').update({
              nota: notaCta,
              factura_url: dataFac?.url || targetCta.factura_url,
              ...(dataFac?.numero ? { documento: dataFac.numero } : {}),
              ...(tienePagoRegistrado && targetCta.estado !== 'pagada'
                ? { estado: 'pagada', settled_by: uid, settled_at: ahoraExp }
                : {}),
              updated_at: ahoraExp,
            }).eq('id', targetCta.id);
          }
        }
      } catch (eSync) {
        // Sync silencioso
      }

      setFacturaModalOpen(false);
      setFacturaTarget(null);
      refetch();
      refetchCuentas();
      toast.success('Expediente de Factura y Pago guardado con éxito.');
    } catch (e: any) {
      toast.error('Error al guardar expediente: ' + (e?.message ?? e));
    } finally {
      setGuardandoFactura(false);
    }
  };

  // ↩ Revertir Pago por error (en Requerimiento y en Cuentas por Pagar)
  const revertirPagoRequerimiento = async (r: InventoryRequirement) => {
    const ok = await confirm({
      title: 'Revertir pago por error',
      message: `¿Revertir el pago registrado en ${r.code ?? 'este requerimiento'}?\n\n• Se quitará el comprobante de pago del requerimiento.\n• El requerimiento volverá a estado "Aprobado (Por Pagar)".\n• La Cuenta por Pagar asociada volverá a estado "Pendiente".`,
      confirmText: 'Revertir pago',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (!ok) return;
    try {
      const autorRev = miPerfil?.full_name || fullName || session?.user?.email || 'Compras / Administración';
      const evRev = {
        by: autorRev,
        byId: uid,
        modulo: 'Requerimientos' as const,
        tipo: 'reabierto_pendiente' as const,
        titulo: `Pago revertido / Comprobante eliminado por ${autorRev}`,
        detalle: `Se quitó el comprobante de pago de ${r.code || 'este requerimiento'} y volvió a estado pendiente por pagar.`,
        reqId: r.id,
        reqCode: r.code,
      };
      const obsSinRecibo = anexarEventoHistorial(inyectarReciboPagoEnObservaciones(r.observaciones, null), evRev);
      const nextStatus = (r.status === 'esperando_recepcion' || (r.status as string) === 'pagado') ? 'aprobado' : r.status;
      const { error } = await supabase
        .from('inventory_requirements')
        .update({ observaciones: obsSinRecibo, status: nextStatus })
        .eq('id', r.id);
      if (error) throw error;

      // También revertir en Cuentas por Pagar si tiene cuenta asociada.
      // ⚠️ 29-oct-2026: se busca por inventory_requirement_id (con order_id nunca
      //    calzaba y la cuenta seguía pagada). Si la cuenta tiene ABONOS no se tocan
      //    aquí (antes se borraban sin avisar): se revierte desde Por pagar, que avisa.
      let ctaConAbonos = false;
      try {
        const ctasLocales = cuentasVinculadasDeReq(r);
        const { data: ctasDb } = await supabase
          .from('cuentas')
          .select('id, nota')
          .eq('inventory_requirement_id', r.id);
        const mapaCtas = new Map<string, { id: string; nota: string | null }>();
        for (const c of ctasLocales) mapaCtas.set(c.id, { id: c.id, nota: c.nota ?? null });
        for (const c of ctasDb ?? []) mapaCtas.set(c.id, { id: c.id, nota: c.nota ?? null });
        for (const cta of mapaCtas.values()) {
          const { count: nAbonos } = await supabase.from('cuenta_abonos').select('id', { count: 'exact', head: true }).eq('cuenta_id', cta.id);
          if ((nAbonos ?? 0) > 0) { ctaConAbonos = true; continue; }
          const notaSinRec = anexarEventoHistorial(inyectarReciboPagoEnNota(cta.nota, null), evRev);
          await supabase.from('cuentas').update({
            estado: 'pendiente',
            settled_by: null,
            settled_at: null,
            inventory_requirement_id: r.id,
            nota: notaSinRec,
            updated_at: nowISO(),
          }).eq('id', cta.id);
        }
      } catch (eCxp) {
        console.warn('Error revirtiendo cuenta ligada:', eCxp);
      }

      invalidateTableCache('inventory_requirements');
      invalidateTableCache('cuentas');
      invalidateTableCache('cuenta_abonos');
      refetch();
      refetchCuentas();
      if (ctaConAbonos) {
        toast.error(`Pago revertido en ${r.code}, pero su cuenta por pagar tiene abonos: revierte el pago desde Por pagar para decidir qué pasa con ellos.`);
        return;
      }
      toast.success(`Pago revertido en ${r.code}. Volvió a Pendiente por Pagar en Requerimientos y en Cuentas por Pagar.`);
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo revertir el pago.');
    }
  };

  const abrirVisorFactura = (url?: string | null, tipo?: 'image' | 'pdf' | null, nombre?: string | null) => {
    if (!url) return;
    if (Platform.OS === 'web' && tipo === 'pdf') {
      window.open(url, '_blank');
      return;
    }
    setFacturaViewerUrl(url);
    setFacturaViewerTipo(tipo || 'image');
    setFacturaViewerNombre(nombre || 'Foto de referencia');
    setFacturaViewerOpen(true);
  };

  const descargarArchivoUrl = async (url?: string | null, nombre?: string | null) => {
    if (!url) return;
    const filename = construirNombreDescargaFoto(nombre, url);
    const directUrl = construirUrlDescargaDirecta(url, filename);
    if (Platform.OS === 'web') {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        return;
      } catch {
        const a = document.createElement('a');
        a.href = directUrl;
        a.download = filename;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
    }
    Linking.openURL(directUrl);
  };

  // ── Control de Almacén: Despacho Físico ────────────────────────────────────
  const abrirDespachoModal = async (r: InventoryRequirement) => {
    setDespachoTarget(r);
    const desp = extraerDespacho(r);
    const userName = await perfilNombre();
    setRetiradoPor(desp.retiradoPor || r.solicitante_nombre || '');
    setRetiradoCedula(desp.retiradoCedula || '');
    setRetiradoCargo(desp.retiradoCargo || '');
    setRetiradoEmployeeId(desp.retiradoEmployeeId || null);
    setDespachadoPor(desp.despachadoPor || userName || 'Almacén');
    setDespachoFecha(desp.fecha || new Date().toISOString());
    setDespachoNota(desp.nota || '');
    setEmpBusquedaQ('');
    setMaqBusquedaQ('');

    if (desp.maquinariaCodigo) {
      const maqEncontrada = machines.find((m) => m.code === desp.maquinariaCodigo);
      if (maqEncontrada) setDespachoMaquinariaId(maqEncontrada.id);
    } else {
      setDespachoMaquinariaId(null);
    }

    setDespachoModalOpen(true);
  };

  const guardarDespachoModal = async () => {
    if (!despachoTarget) return;
    if (!retiradoPor.trim()) {
      toast.error('Indica quién retiró físicamente el material (mecánico o chofer).');
      return;
    }
    setGuardandoDespacho(true);
    try {
      const userName = await perfilNombre();
      const maqObj = machines.find((m) => m.id === despachoMaquinariaId);
      const dataDespacho: DespachoAlmacenData = {
        estado: 'retirado',
        retiradoPor: retiradoPor.trim(),
        retiradoCedula: retiradoCedula.trim() || null,
        retiradoCargo: retiradoCargo.trim() || null,
        retiradoEmployeeId: retiradoEmployeeId || null,
        despachadoPor: userName || despachadoPor || 'Almacén',
        fecha: despachoFecha || nowISO(),
        nota: despachoNota.trim() || null,
        maquinariaCodigo: maqObj?.code || null,
        maquinariaPlaca: maqObj?.plate || null,
      };

      const obsConDesp = inyectarDespachoEnObservaciones(despachoTarget.observaciones, dataDespacho);
      const nuevaObs = anexarEventoHistorial(obsConDesp, {
        at: dataDespacho.fecha || nowISO(),
        by: dataDespacho.despachadoPor || 'Almacén',
        byId: uid,
        modulo: 'Almacén',
        tipo: 'estado_flujo',
        titulo: `Despachado de Almacén a ${dataDespacho.retiradoPor}`,
        detalle: `Salida / retiro físico registrado en Almacén por ${dataDespacho.despachadoPor}. Retirado por: ${dataDespacho.retiradoPor}${dataDespacho.retiradoCedula ? ` (CI: ${dataDespacho.retiradoCedula})` : ''}${dataDespacho.maquinariaCodigo ? ` · Destino: ${dataDespacho.maquinariaCodigo}${dataDespacho.maquinariaPlaca ? ` (${dataDespacho.maquinariaPlaca})` : ''}` : ''}${dataDespacho.nota ? ` · Nota: ${dataDespacho.nota}` : ''}.`,
        reqId: despachoTarget.id,
        reqCode: despachoTarget.code,
      });
      const patchDesp: Record<string, any> = { observaciones: nuevaObs };
      if (despachoTarget.status !== 'recibido') {
        patchDesp.status = 'recibido';
        if (!despachoTarget.received_at) patchDesp.received_at = dataDespacho.fecha || nowISO();
      }
      const { data, error } = await supabase
        .from('inventory_requirements')
        .update(patchDesp)
        .eq('id', despachoTarget.id)
        .select('id');

      if (error) throw error;
      if (!data || data.length === 0) throw new Error('no se guardó (no tienes permiso para editar este requerimiento).');
      setDespachoModalOpen(false);
      setDespachoTarget(null);
      refetch();
      toast.success(`Retiro físico registrado a nombre de ${dataDespacho.retiradoPor}.`);
    } catch (e: any) {
      toast.error('Error al registrar retiro: ' + (e?.message ?? e));
    } finally {
      setGuardandoDespacho(false);
    }
  };

  // ── Generación de Expediente Completo (PDF) ───────────────────────────────
  const descargarExpediente = async (r: InventoryRequirement) => {
    try {
      toast.info('Generando Expediente Completo de Compra...');
      const factura = extraerFactura(r);
      const despacho = extraerDespacho(r);

      const prov = suppliers.find((s) => s.id === r.supplier_id);
      let provDatosPago: string | null = null;
      if (prov) {
        const parts = [
          prov.bank_name || prov.account_number ? `🏦 ${prov.bank_name ?? ''} Cta: ${prov.account_number ?? ''}${prov.account_holder ? ` (${prov.account_holder} ${prov.account_id_doc ?? ''})` : ''}`.trim() : '',
          prov.pago_movil_phone ? `📱 PM: ${prov.pago_movil_bank ?? ''} - ${prov.pago_movil_phone} (${prov.pago_movil_id ?? ''})` : '',
          prov.binance_id ? `🟡 Binance: ${prov.binance_id}` : '',
        ].filter(Boolean);
        provDatosPago = parts.join(' · ');
      }

      let pagoInfo: any = null;
      let cuentaNotaExp: string | null = cuentaPorReqId.get(r.id)?.nota ?? null;
      try {
        const { data: cuentaRows } = await supabase
          .from('cuentas')
          .select('id, estado, monto, concepto, nota')
          .eq('inventory_requirement_id', r.id)
          .limit(1);

        if (cuentaRows && cuentaRows[0]) {
          const c = cuentaRows[0] as any;
          if (c.nota) cuentaNotaExp = c.nota;
          const { data: abonoRows } = await supabase
            .from('cuenta_abonos')
            .select('fecha, monto, metodo, referencia, nota')
            .eq('cuenta_id', c.id)
            .order('fecha', { ascending: true });

          const abonos = abonoRows || [];
          const pagado = abonos.reduce((sum: number, ab: any) => sum + (Number(ab.monto) || 0), 0);
          pagoInfo = {
            estadoCuenta: c.estado,
            montoTotal: Number(c.monto) || 0,
            montoPagado: pagado,
            saldoPendiente: Math.max(0, (Number(c.monto) || 0) - pagado),
            concepto: c.concepto,
            abonos,
          };
        }
      } catch (e) {
        console.warn('No se pudo cargar cuentas:', e);
      }

      let maqLabel = '';
      if (despacho.maquinariaCodigo) {
        maqLabel = `${despacho.maquinariaCodigo}${despacho.maquinariaPlaca ? ` · Placa ${despacho.maquinariaPlaca}` : ''}`;
      } else if (r.title && r.title.includes('para ')) {
        maqLabel = r.title.split('para ')[1]?.trim();
      } else if (r.area) {
        maqLabel = r.area;
      }

      const itemsConImagenes = await Promise.all(
        (r.items || []).map(async (it) => ({
          name: it.name,
          unit: it.unit,
          qty: it.qty,
          est_price: it.est_price,
          price_usd: it.price_usd,
          total_usd: it.total_usd,
          modo_precio: it.modo_precio,
          currency: it.currency || 'USD',
          note: it.note,
          image_url: it.image_url ? ((await urlToDataUri(it.image_url)) || it.image_url) : null,
          supplier_name: it.supplier_name,
        }))
      );

      let facturaParaPdf = factura;
      if (factura && factura.url && factura.tipo === 'image') {
        const dataUri = await urlToDataUri(factura.url);
        facturaParaPdf = { ...factura, url: dataUri || factura.url };
      }

      const cotizacionesExp = resolverCotizacionesCompra({
        req: r,
        cuentaNota: cuentaNotaExp,
        suppliers,
        rateBcv: rate || 0,
      });

      const html = expedienteCompletoHtml({
        req: r,
        factura: facturaParaPdf,
        despacho,
        pagoInfo,
        proveedorNombre: prov?.name ?? null,
        proveedorRif: prov?.rif ?? null,
        proveedorDatosPago: provDatosPago,
        maquinariaLabel: maqLabel || destinoLabel(r.destino_tipo) || 'Destino asignado',
        itemsConImagenes,
        cotizacionesEvaluadas: cotizacionesExp,
        rateBcv: rate || 0,
      });

      await exportPdf(html, `Expediente-${r.code || 'REQ'}`);
      toast.success('Expediente generado exitosamente.');
    } catch (err: any) {
      toast.error('Error al generar expediente: ' + (err?.message ?? err));
    }
  };

  // 🔄 Ciclo de Retroalimentación Técnica (Bucle de Cotización)
  const abrirSolicitarAclaratoria = (r: InventoryRequirement) => {
    setAclaratoriaTarget(r);
    setAclaratoriaMotivo('');
    setAclaratoriaOpen(true);
  };

  const enviarSolicitudAclaratoria = async () => {
    if (!aclaratoriaTarget) return;
    if (!aclaratoriaMotivo.trim()) {
      toast.error('Indica qué especificaciones o aclaratorias técnicas exige el proveedor.');
      return;
    }
    setAclaratoriaBusy(true);
    try {
      const decName = await perfilNombre();
      const { error } = await supabase.from('inventory_requirements').update({
        status: 'aclaratoria_solicitada',
        aclaratoria_motivo: aclaratoriaMotivo.trim(),
        aclaratoria_solicitada_por: decName || session?.user?.email || 'Compras',
        aclaratoria_fecha_solicitud: nowISO(),
      }).eq('id', aclaratoriaTarget.id);
      if (error) throw error;
      setAclaratoriaOpen(false);
      setAclaratoriaTarget(null);
      refetch();
      toast.info('Ticket devuelto al solicitante con solicitud de aclaratoria técnica.');
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo enviar la solicitud de aclaratoria.');
    } finally {
      setAclaratoriaBusy(false);
    }
  };

  // 📝 Responder Aclaratoria Técnica (Solicitante)
  const abrirResponderAclaratoria = (r: InventoryRequirement) => {
    setRespuestaTarget(r);
    setRespuestaTexto(r.aclaratoria_respuesta ?? '');
    setRespuestaOpen(true);
  };

  const enviarRespuestaAclaratoria = async () => {
    if (!respuestaTarget) return;
    if (!respuestaTexto.trim()) {
      toast.error('Escribe los detalles técnicos solicitados (medidas, material, etc.).');
      return;
    }
    setRespuestaBusy(true);
    try {
      const { error } = await supabase.from('inventory_requirements').update({
        status: 'pendiente', // vuelve a la cola de revisión
        aclaratoria_respuesta: respuestaTexto.trim(),
        aclaratoria_fecha_respuesta: nowISO(),
      }).eq('id', respuestaTarget.id);
      if (error) throw error;
      setRespuestaOpen(false);
      setRespuestaTarget(null);
      refetch();
      toast.success('Aclaratoria técnica enviada. El ticket volvió a revisión de compras.');
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudo enviar la respuesta.');
    } finally {
      setRespuestaBusy(false);
    }
  };

  // 📋 02-nov-2026: guarda el plan del formulario solo si cambió (update aparte: no
  // toca los reintentos del guardado principal). Devuelve '' o lo que no se guardó.
  const guardarPlanForm = async (id: string): Promise<string> => {
    if (!PLAN_PAGO_ACTIVO) return '';
    const ahora = JSON.stringify(planForm ? { partes: planForm.partes, nota: planForm.nota ?? null } : null);
    if (ahora === planFormAntes) return '';
    const valor = planForm ? { ...planForm, actualizado_por: fullName || null, actualizado_at: new Date().toISOString() } : null;
    const { data, error } = await supabase.from('inventory_requirements').update({ plan_pago: valor } as any).eq('id', id).select('id');
    if (error || !data || data.length === 0) return 'el plan de pago';
    return '';
  };

  const crear = async () => {
    setFormErr(null);
    // 📋 El plan de pago debe sumar el total del requerimiento (con IVA).
    if (PLAN_PAGO_ACTIVO && planForm) {
      const errPlan = validarPlan(planForm.partes, createTotalUsd);
      if (errPlan) {
        const m = `📋 Plan de pago: ${errPlan} Edítalo o quítalo antes de guardar.`;
        setFormErr(m);
        return toast.error(m);
      }
    }
    const alicNum = Math.min(100, Math.max(0, parseNum(alicuotaIva) || 0));
    const items: RequirementLine[] = rows.filter((x) => x.name.trim()).map((x) => {
      const supObj = x.supplier_id ? suppliers.find((s) => s.id === x.supplier_id) : (supplierId ? suppliers.find((s) => s.id === supplierId) : null);
      const q = Math.max(0.0001, parseNum(x.qty) || 1);
      const modo = x.modo_precio || 'unidad';
      const rawTotalUsd = parseNum(x.total_usd || '0');
      const rawUnitUsd = parseNum(x.price);
      const pUsd = modo === 'total' && rawTotalUsd > 0 ? Math.round((rawTotalUsd / q) * 10000) / 10000 : rawUnitUsd;
      const totUsd = modo === 'total' && rawTotalUsd > 0 ? rawTotalUsd : Math.round(pUsd * q * 100) / 100;

      const rawTotalBs = parseNum(x.total_bs || '0');
      const rawUnitBs = parseNum(x.price_bs);
      const pBs = modo === 'total' && rawTotalBs > 0
        ? Math.round((rawTotalBs / q) * 100) / 100
        : (rawUnitBs || (rate && rate > 0 ? Math.round(pUsd * rate * 100) / 100 : 0));
      const totBs = modo === 'total' && rawTotalBs > 0
        ? rawTotalBs
        : (pBs > 0 ? Math.round(pBs * q * 100) / 100 : (rate && rate > 0 ? Math.round(totUsd * rate * 100) / 100 : 0));

      return {
        ...(x.orig?.machinery_id ? { machinery_id: x.orig.machinery_id } : {}),
        ...(x.orig?.vehicle_id ? { vehicle_id: x.orig.vehicle_id } : {}),
        ...(x.orig?.machine_label ? { machine_label: x.orig.machine_label } : {}),
        ...(x.orig?.sistema ? { sistema: x.orig.sistema } : {}),
        ...(x.orig?.received ? { received: true } : {}),
        product_id: x.product_id,
        name: x.name.trim().toUpperCase(),
        unit: x.unit.trim().toUpperCase() || null,
        qty: parseNum(x.qty),
        modo_precio: modo,
        est_price: pUsd,
        price_usd: pUsd,
        price_bs: pBs,
        total_usd: totUsd,
        total_bs: totBs,
        currency: 'USD',
        note: x.note.trim() || null,
        image_url: x.image_url || null,
        supplier_id: x.supplier_id || supplierId || null,
        supplier_name: x.supplier_name || supObj?.name || null,
        exento: Boolean(x.exento),
        iva_alicuota: alicNum,
        cotizaciones: (x.presupuestos || []).filter((c) => c.proveedor.trim() || parseNum(c.precio_usd) > 0 || parseNum(c.precio_bs) > 0 || parseNum(c.total_usd || '0') > 0 || parseNum(c.total_bs || '0') > 0 || (c.archivos && c.archivos.length > 0)).map((c) => ({
          id: c.id,
          proveedor: c.proveedor.trim().toUpperCase(),
          concepto: (c.concepto || x.name || '').trim().toUpperCase() || null,
          metodo_pago: c.metodo_pago || null,
          modo_precio: c.modo_precio || 'unidad',
          precio_usd: parseNum(c.precio_usd),
          precio_bs: parseNum(c.precio_bs),
          total_usd: parseNum(c.total_usd || '0') || (parseNum(c.precio_usd) * q),
          total_bs: parseNum(c.total_bs || '0') || (parseNum(c.precio_bs) * q),
          archivos: c.archivos || [],
          nota: (c.nota || '').trim() || null,
        })),
        metodo_pago: x.metodo_pago || null,
        presupuesto_original: x.presupuesto_original ?? null,
      };
    });
    if (items.length === 0) { const m = 'Agrega al menos un producto (del inventario o nuevo) antes de guardar.'; setFormErr(m); return toast.error(m); }
    const checkLim = validarOperacionConLimite({
      tipo: 'requerimiento',
      esEdicion: Boolean(editId),
      cantidadItems: items.length,
      cantidadItemsOriginales: cantidadItemsOriginalesEdit,
      montoTotalUsd: createTotalUsd,
      reqs: allReqs,
      cfg: configLimites,
      userId: uid,
      isAdmin,
    });
    if (!checkLim.ok) {
      const m = checkLim.error || 'Se alcanzó el límite máximo de ítems por requerimiento.';
      setFormErr(m);
      return toast.error(m);
    }
    setBusy(true);

    const primerFmt = formatos[0] || null;
    // Releer el requerimiento fresco de la base al editar para no pisar facturas, comprobantes
    // ni entregas directas que otra persona haya subido mientras el modal estaba abierto.
    let reqAnterior: InventoryRequirement | null = editId ? ((allReqs || []).find((x) => x.id === editId) ?? null) : null;
    if (editId) {
      try {
        const { data: frescoReq } = await supabase
          .from('inventory_requirements')
          .select('*')
          .eq('id', editId)
          .maybeSingle();
        if (frescoReq) reqAnterior = frescoReq as InventoryRequirement;
      } catch {
        // Respaldo a memoria si falla la lectura puntual
      }
    }
    const itemsFinales: RequirementLine[] =
      editId && reqAnterior?.status === 'recibido'
        ? items.map((it) => ({ ...it, received: true }))
        : items;

    const tituloEfectivo =
      editId && reqAnterior
        ? sincronizarTituloRequerimientoEditado({
            tituloFormulario: title,
            tituloAnterior: reqAnterior.title,
            itemsAntes: reqAnterior.items || [],
            itemsDespues: itemsFinales,
          })
        : (title.trim() || null);

    const respComprasEfectivo = respComprasNombre?.trim() || respComprasLibre.trim() || null;
    const obsBaseTexto = editId
      ? preservarMarcadoresSolicitudEnObservaciones(reqAnterior?.observaciones, observaciones.trim() || null)
      : (observaciones.trim() || null);
    let obsCompuesta = inyectarCondicionesPagoEnNota(obsBaseTexto, condicionesPago.trim() || null) ?? '';
    obsCompuesta = inyectarIvaEnCuentaNota(obsCompuesta, alicNum) ?? obsCompuesta;
    const pctIslrReq = Number(String(islrCfg.pct).replace(',', '.')) || 0;
    obsCompuesta = aplicarIslrEnNota(obsCompuesta, islrCfg.activo && pctIslrReq > 0 ? {
      activo: true,
      pct: pctIslrReq,
      codigo: islrCfg.codigo,
      baseImponibleUsd: createSubtotalUsd,
      totalFacturaUsd: createTotalUsd,
    } : null) ?? obsCompuesta;
    obsCompuesta = inyectarResponsableCompras(obsCompuesta, respComprasEfectivo) ?? obsCompuesta;

    if (draftCotizacionesReq.length > 0) {
      obsCompuesta = empaquetarCotizacionesEnTexto(obsCompuesta, draftCotizacionesReq);
    }

    const ahoraEdit = nowISO();
    let eventoItemsHist: any = null;
    let eventoCabHist: any = null;

    if (editId && reqAnterior) {
      const facPrev = extraerFactura(reqAnterior);
      if (facPrev) obsCompuesta = inyectarFacturaEnObservaciones(obsCompuesta, facPrev);
      const recPrev = extraerReciboPago(reqAnterior);
      if (recPrev) obsCompuesta = inyectarReciboPagoEnObservaciones(obsCompuesta, recPrev);
      const edPrev = extraerEntregaDirecta(reqAnterior);
      if (edPrev) obsCompuesta = inyectarEntregaDirectaEnObservaciones(obsCompuesta, edPrev);
      const despPrev = extraerDespacho(reqAnterior);
      if (despPrev && despPrev.estado === 'retirado') obsCompuesta = inyectarDespachoEnObservaciones(obsCompuesta, despPrev);
      const apPrev = extraerAprobacionCxp(reqAnterior.observaciones);
      if (apPrev) obsCompuesta = inyectarAprobacionCxpEnNota(obsCompuesta, apPrev) ?? obsCompuesta;
      const cotPrev =
        draftCotizacionesReq.length > 0
          ? draftCotizacionesReq
          : Array.isArray(reqAnterior.cotizaciones) && reqAnterior.cotizaciones.length > 0
          ? reqAnterior.cotizaciones
          : extraerCotizacionesDeTexto(reqAnterior.observaciones);
      if (cotPrev.length > 0) obsCompuesta = empaquetarCotizacionesEnTexto(obsCompuesta, cotPrev);
      obsCompuesta = preservarHistorialYEnvioEnTexto(reqAnterior.observaciones, obsCompuesta) ?? obsCompuesta;
      obsCompuesta = preservarMarcasExpedienteAlEditarReq(reqAnterior.observaciones, obsCompuesta);

      const autorEdicion =
        (await perfilNombre()) ||
        miPerfil?.full_name ||
        fullName ||
        session?.user?.email ||
        'Compras';
      const diffItems = calcularDiffItemsCompra({
        itemsAntes: reqAnterior.items || [],
        itemsDespues: itemsFinales,
        autor: autorEdicion,
        modulo: 'Requerimientos',
        ivaAntes: resolverAlicuotaIvaRequerimiento(reqAnterior),
        ivaDespues: alicNum,
      });
      if (diffItems.hayCambios) {
        eventoItemsHist = {
          id: `ev-req-items-${Date.now()}`,
          at: ahoraEdit,
          by: autorEdicion,
          byId: uid,
          modulo: 'Requerimientos' as const,
          tipo: 'items_modificados' as const,
          titulo: 'Modificación de ítems / precios en Requerimiento',
          detalle: diffItems.resumenDetalle,
          montoAntesUsd: diffItems.montoAntesUsd,
          montoDespuesUsd: diffItems.montoDespuesUsd,
          cambiosItems: diffItems.cambiosItems,
          reqId: reqAnterior.id,
          reqCode: reqAnterior.code,
        };
        obsCompuesta = anexarEventoHistorial(obsCompuesta, eventoItemsHist);
      }
      // 📜 31-oct-2026: cambios de cabecera (título, motivo/nota, empresa, proveedor…) también quedan en el
      //    Histórico; antes solo se anotaba cuando cambiaban los renglones.
      const provNombreDe = (id?: string | null) => (id ? suppliers.find((sp) => sp.id === id)?.name || '' : '');
      const empReqAntes = resolverEmpresaRequerimiento(reqAnterior, companies);
      const empNombreAntes = empReqAntes.id === ID_SIN_EMPRESA_REQ ? 'Sin empresa asignada' : empReqAntes.name;
      const empNombreDespues = companyId
        ? companies.find((c) => c.id === companyId)?.name || 'Empresa'
        : 'Sin empresa asignada';
      const equipoTextoDe = (tipoDest?: string | null, maqId?: string | null, vehId?: string | null) => {
        if (tipoDest === 'maquinaria' && maqId) {
          const m = machines.find((x) => x.id === maqId);
          return m ? etiquetaMaquinariaConPlaca(m) : 'Maquinaria';
        }
        if (tipoDest === 'vehiculo' && vehId) {
          const v = vehicles.find((x) => x.id === vehId);
          return v ? etiquetaVehiculoConPlaca(v) : 'Vehículo';
        }
        return tipoDest || '';
      };
      const tituloCompararAntes = reqAnterior.title;
      const tituloCompararDespues =
        title.trim() !== String(reqAnterior.title ?? '').trim() ? title : (tituloEfectivo ?? '');
      const cambiosCab = resumirCambiosCabeceraCompra([
        { etiqueta: 'Empresa', antes: empNombreAntes, despues: empNombreDespues },
        { etiqueta: 'Título', antes: tituloCompararAntes, despues: tituloCompararDespues },
        { etiqueta: 'Motivo / Nota', antes: limpiarBoilerplateNotaSolicitud(reqAnterior.note), despues: limpiarBoilerplateNotaSolicitud(note) },
        { etiqueta: 'Proveedor', antes: provNombreDe(reqAnterior.supplier_id), despues: provNombreDe(supplierId || itemsFinales.find((it) => it.supplier_id)?.supplier_id || null) },
        { etiqueta: 'Empresa pagadora', antes: reqAnterior.empresa_pagadora_nombre, despues: empresaPagadoraNombre },
        { etiqueta: 'Solicitante', antes: reqAnterior.solicitante_nombre, despues: solicitante.nombre },
        { etiqueta: 'Autorizado por', antes: reqAnterior.autorizado_nombre, despues: autorizado.nombre },
        { etiqueta: 'Responsable', antes: reqAnterior.responsable_nombre, despues: respNombre },
        { etiqueta: 'Responsable Compras', antes: extraerResponsableCompras(reqAnterior.observaciones), despues: respComprasEfectivo },
        { etiqueta: 'Motorizado / Comprador', antes: reqAnterior.motorizado_nombre, despues: motoNombre },
        { etiqueta: 'Prioridad', antes: (reqAnterior as any).prioridad || 'normal', despues: prioridadReq || 'normal' },
        {
          etiqueta: 'Destino / Equipo',
          antes: equipoTextoDe(reqAnterior.destino_tipo, reqAnterior.machinery_id, reqAnterior.vehicle_id),
          despues: equipoTextoDe(destino, destino === 'maquinaria' ? reqMachineryId : null, destino === 'vehiculo' ? reqVehicleId : null),
        },
        { etiqueta: 'Área', antes: reqAnterior.area, despues: area },
        { etiqueta: 'Condiciones de pago', antes: extraerCondicionesPago(reqAnterior.observaciones), despues: condicionesPago },
        { etiqueta: 'Observaciones', antes: limpiarObservacionesUsuario(reqAnterior.observaciones), despues: observaciones },
      ]);
      if (cambiosCab.length > 0) {
        eventoCabHist = {
          id: `ev-req-cab-${Date.now() + 1}`,
          at: ahoraEdit,
          by: autorEdicion,
          byId: uid,
          modulo: 'Requerimientos' as const,
          tipo: 'solicitud_editada' as const,
          titulo: cambiosCab.some((c) => c.startsWith('Empresa:') && c.includes('Sin empresa asignada'))
            ? 'Empresa quitada del requerimiento'
            : cambiosCab.some((c) => c.startsWith('Empresa:'))
              ? 'Empresa / Datos del requerimiento editados'
              : 'Requerimiento editado',
          detalle: `${autorEdicion || 'Compras'} desde Requerimientos: ${cambiosCab.join(' · ')}`,
          reqId: reqAnterior.id,
          reqCode: reqAnterior.code,
        };
        obsCompuesta = anexarEventoHistorial(obsCompuesta, eventoCabHist);
      }
    }
    const conFormatos = empaquetarFormatosEnObservaciones(obsCompuesta, formatos);
    const adj = primerFmt ? {
      attachment_url: primerFmt.url,
      attachment_type: primerFmt.kind,
      attachment_name: primerFmt.name,
    } : {
      attachment_url: null,
      attachment_type: null,
      attachment_name: null,
    };

    // EDITAR: actualiza el requerimiento existente (conserva su código y estado).
    // Columna nueva (17-oct-2026): si el SQL del responsable aún no se corrió, el
    // guardado NO se cae — se reintenta sin esos campos y se avisa.
    const faltaColResp = (msg: string) => /responsable/i.test(msg) && /column|does not exist|schema cache|no existe/i.test(msg);
    // 🔺🏍️ Prioridad y motorizado (29-oct-2026): update APARTE, solo con lo que cambió.
    //    Devuelve lo que NO se pudo guardar (para el aviso), o '' si todo bien.
    const guardarExtras = async (id: string, antes: ExtrasReq | null) => {
      const motoUserIdReal = motoId && !motoId.startsWith('base:') ? motoId : null;
      const parche = parcheExtrasReq(antes, { prioridad: prioridadReq, motorizado_user_id: motoUserIdReal, motorizado_nombre: motoNombre });
      if (Object.keys(parche).length === 0) return '';
      const { error: exErr } = await supabase.from('inventory_requirements').update(parche).eq('id', id);
      if (exErr) {
        return faltaColumnaSyncCompras(exErr.message) ? 'la prioridad ni el motorizado' : `la prioridad ni el motorizado (${exErr.message})`;
      }
      if ('prioridad' in parche) {
        try {
          await supabase.from('cuentas').update({ prioridad: parche.prioridad ?? null, updated_at: nowISO() }).eq('inventory_requirement_id', id);
        } catch { }
      }
      return '';
    };
    const supplierIdEfectivo = supplierId || itemsFinales.find((it) => it.supplier_id)?.supplier_id || null;
    if (editId) {
      const base = {
        title: tituloEfectivo, note: note.trim() || null, company_id: companyId, supplier_id: supplierIdEfectivo,
        empresa_pagadora_id: empresaPagadoraId, empresa_pagadora_nombre: empresaPagadoraNombre,
        iva_alicuota: alicNum,
        ...(draftCotizacionesReq.length > 0 ? { cotizaciones: draftCotizacionesReq } : {}),
        items: itemsFinales, ...adj
      };
      // 👤 Solicitante, autorizado, destino, área y observaciones (20-oct-2026).
      const conResp = { ...base, responsable_id: respId, responsable_nombre: respNombre };
      const nuevos = camposRequerimiento({ solicitante, autorizado, destino, area, observaciones: conFormatos });
      const equipoReqPatch = {
        machinery_id: destino === 'maquinaria' ? reqMachineryId : null,
        vehicle_id: destino === 'vehiculo' ? reqVehicleId : null,
      };
      let respGuardado = true;
      let nuevosGuardados = true;
      let { data: upReqRows, error } = await supabase.from('inventory_requirements').update({ ...conResp, ...nuevos, ...equipoReqPatch }).eq('id', editId).select('id');
      if (error && /(machinery_id|vehicle_id)/i.test(error.message)) {
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update({ ...conResp, ...nuevos }).eq('id', editId).select('id'));
      }
      if (error && /cotizaciones/i.test(error.message)) {
        delete (conResp as any).cotizaciones;
        delete (base as any).cotizaciones;
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update({ ...conResp, ...nuevos }).eq('id', editId).select('id'));
      }
      // Si el SQL de iva_alicuota aún no se corrió, reintenta sin ella
      if (error && /iva_alicuota/i.test(error.message)) {
        delete (conResp as any).iva_alicuota;
        delete (base as any).iva_alicuota;
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update({ ...conResp, ...nuevos }).eq('id', editId).select('id'));
      }
      // Si el SQL de empresa pagadora aún no se corrió, reintenta sin ella
      if (error && /empresa_pagadora/i.test(error.message)) {
        delete (conResp as any).empresa_pagadora_id;
        delete (conResp as any).empresa_pagadora_nombre;
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update({ ...conResp, ...nuevos }).eq('id', editId).select('id'));
      }
      // Si el SQL del 20-oct todavía no se corrió, se guarda SIN esos campos en vez
      // de perder la edición entera (mismo trato que tuvo el responsable el 17-oct).
      if (error && faltaColumnaNueva(error.message)) {
        nuevosGuardados = false;
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update(conResp).eq('id', editId).select('id'));
      }
      if (error && faltaColResp(error.message)) {
        respGuardado = false;
        ({ data: upReqRows, error } = await supabase.from('inventory_requirements').update(base).eq('id', editId).select('id'));
      }
      if (!error && (!upReqRows || upReqRows.length === 0)) {
        setBusy(false);
        const msgRls = 'No se guardaron los cambios: tu usuario no tiene permiso de escritura sobre este requerimiento.';
        setFormErr(msgRls);
        return toast.error(msgRls);
      }
      if (error) {
        setBusy(false);
        const esTriggerIva = /record\s+"new"\s+has\s+no\s+field\s+"iva_alicuota"/i.test(error.message);
        const msgError = esTriggerIva
          ? 'Falta agregar la columna iva_alicuota en inventory_requirements en Supabase: ALTER TABLE public.inventory_requirements ADD COLUMN IF NOT EXISTS iva_alicuota numeric(5,2) DEFAULT 16;'
          : error.message;
        setFormErr(msgError);
        return toast.error(msgError);
      }
      // 🔗 Sincronizar descripción/concepto, monto, proveedor, condiciones de pago, empresa, IVA e historial
      //    hacia la cuenta por pagar vinculada en Por Pagar (sin borrar facturas ni comprobantes ya cargados).
      try {
        const montoEditConIva = calcularTotalReqUsd(itemsFinales, rate, alicNum);
        const { data: cxpRows } = await supabase
          .from('cuentas')
          .select('id, nota, concepto, estado, supplier_id')
          .or(`inventory_requirement_id.eq.${editId},order_id.eq.${editId}`);
        if (cxpRows && cxpRows.length > 0) {
          const empCxpId = empresaPagadoraId || companyId || null;
          const empCxpNombre =
            empresaPagadoraNombre ||
            (empCxpId ? companies.find((c) => c.id === empCxpId)?.name || null : null);
          for (const cxp of cxpRows as any[]) {
            let nuevaNotaCxp = inyectarCondicionesPagoEnNota(cxp.nota, condicionesPago.trim() || null);
            nuevaNotaCxp = inyectarIvaEnCuentaNota(nuevaNotaCxp, alicNum);
            nuevaNotaCxp = aplicarIslrEnNota(nuevaNotaCxp, islrCfg.activo && pctIslrReq > 0 ? {
              activo: true,
              pct: pctIslrReq,
              codigo: islrCfg.codigo,
              baseImponibleUsd: createSubtotalUsd,
              totalFacturaUsd: montoEditConIva > 0 ? montoEditConIva : createTotalUsd,
            } : null);
            nuevaNotaCxp = inyectarEmpresaEnNota(nuevaNotaCxp, empCxpId, empCxpNombre);
            if (draftCotizacionesReq.length > 0) {
              nuevaNotaCxp = empaquetarCotizacionesEnTexto(nuevaNotaCxp, draftCotizacionesReq);
            }
            nuevaNotaCxp = preservarHistorialYEnvioEnTexto(obsCompuesta, nuevaNotaCxp);
            if (eventoItemsHist) {
              nuevaNotaCxp = anexarEventoHistorial(nuevaNotaCxp, { ...eventoItemsHist, cuentaId: cxp.id });
            }
            if (eventoCabHist) {
              nuevaNotaCxp = anexarEventoHistorial(nuevaNotaCxp, { ...eventoCabHist, cuentaId: cxp.id });
            }
            const nuevoConceptoCxp = sincronizarConceptoCuentaConRequerimiento({
              conceptoActual: cxp.concepto,
              reqCode: reqAnterior?.code,
              tituloEfectivo,
              items: itemsFinales,
            });
            const patchCxpBase: Record<string, any> = {
              nota: nuevaNotaCxp,
              concepto: nuevoConceptoCxp,
              alicuota_iva: alicNum,
              machinery_id: destino === 'maquinaria' ? reqMachineryId : null,
              vehicle_id: destino === 'vehiculo' ? reqVehicleId : null,
              updated_at: ahoraEdit,
            };
            const patchCxpFull: Record<string, any> = {
              ...patchCxpBase,
              ...(montoEditConIva > 0 ? { monto: montoEditConIva } : {}),
              ...(supplierIdEfectivo && cxp.estado !== 'pagada' ? { supplier_id: supplierIdEfectivo } : {}),
            };
            const { error: cxpErr } = await supabase.from('cuentas').update(patchCxpFull).eq('id', cxp.id);
            if (cxpErr) {
              // Si trg_cxp_req_guardia protege monto o proveedor en cuentas atadas/pagadas,
              // guardar igualmente concepto, nota con histórico, IVA y destino.
              await supabase.from('cuentas').update(patchCxpBase).eq('id', cxp.id);
            }
          }
          refetchCuentas();
        }
        // Sincronizar también la orden de compra espejo si existe (sin romper órdenes cerradas)
        await supabase
          .from('purchase_orders')
          .update({
            items: itemsFinales.map((it) => ({
              description: it.name,
              qty: it.qty,
              unit: it.unit,
              price: Number(it.price_usd ?? it.est_price) || 0,
              item_id: it.product_id,
              exento: Boolean(it.exento),
              image_url: it.image_url || null,
            })),
            ...(montoEditConIva > 0 ? { total: montoEditConIva } : {}),
            ...(supplierIdEfectivo ? { supplier_id: supplierIdEfectivo } : {}),
            company_id: companyId,
            note: note.trim() || null,
          })
          .eq('inventory_requirement_id', editId);
      } catch { }
      const extrasFalta = [await guardarExtras(editId, extrasAntes), await guardarPlanForm(editId)].filter(Boolean).join(' ni ');
      setBusy(false);
      setCreateOpen(false); limpiarForm();
      refetch();
      const faltas = [!respGuardado ? 'el responsable' : '', !nuevosGuardados ? 'quién solicitó/autorizó, el área y las observaciones' : '', extrasFalta]
        .filter(Boolean).join(' ni ');
      toast.success(faltas
        ? `Requerimiento actualizado (no se guardó ${faltas}: falta correr el SQL).`
        : 'Requerimiento actualizado y sincronizado con Por Pagar.');
      return;
    }
    // CREAR: código correlativo (REQ-000N). Se lee el máximo actual; si la lectura
    // FALLA, se ABORTA (NUNCA se reinicia a 0001 con una lectura vacía). El índice
    // único en `code` impide duplicados; si dos requerimientos chocan en el mismo
    // código, se reintenta con el siguiente número.
    const reqName = await perfilNombre();
    let code = '';
    let saved = false;
    // Campos del responsable: si la columna aún no existe (falta el SQL), se quitan
    // y el requerimiento se guarda igual — el AVISO al almacenista sí se envía.
    let respCampos: Record<string, any> = respId ? { responsable_id: respId, responsable_nombre: respNombre } : {};
    let respFaltaSql = false;
    // 🏢 Empresa Pagadora (22-oct-2026): entidad responsable del desembolso
    let empresaCampos: Record<string, any> = empresaPagadoraId ? { empresa_pagadora_id: empresaPagadoraId, empresa_pagadora_nombre: empresaPagadoraNombre } : {};
    let empresaFaltaSql = false;
    // 👤 Lo pedido el 20-oct: quién solicitó, quién autorizó, para qué, a qué área
    //    y las observaciones. Mismo trato defensivo que el responsable.
    let nuevosCampos: Record<string, any> = camposRequerimiento({ solicitante, autorizado, destino, area, observaciones: conFormatos });
    let nuevosFaltaSql = false;
    let equipoCampos: Record<string, any> = {
      machinery_id: destino === 'maquinaria' ? reqMachineryId : null,
      vehicle_id: destino === 'vehiculo' ? reqVehicleId : null,
    };
    let ivaCampos: Record<string, any> = { iva_alicuota: alicNum };
    let cotCampos: Record<string, any> =
      draftCotizacionesReq.length > 0 ? { cotizaciones: draftCotizacionesReq } : {};
    let insertedId: string | null = null;
    for (let intento = 0; intento < 6 && !saved; intento++) {
      const { data: codeRows, error: readErr } = await supabase.from('inventory_requirements').select('code');
      if (readErr || !codeRows) {
        setBusy(false);
        const m = 'No se pudo leer el número de requerimiento (correlativo). Revisa tu conexión e inténtalo de nuevo.';
        setFormErr(m); return toast.error(m);
      }
      code = nextReqCode(codeRows.map((r: any) => r.code), intento);
      // La BASE reasigna el código con un trigger (correlativo a prueba de fallos);
      // leemos el código REAL que quedó para mostrarlo.
      const { data: inserted, error } = await supabase.from('inventory_requirements').insert({
        code, title: title.trim() || null, note: note.trim() || null, company_id: companyId, supplier_id: supplierIdEfectivo, status: 'pendiente', items,
        requested_by: uid, requested_by_name: reqName, ...adj, ...respCampos, ...nuevosCampos, ...empresaCampos, ...ivaCampos, ...equipoCampos, ...cotCampos,
      }).select('id, code').single();
      if (!error) { if ((inserted as any)?.code) code = (inserted as any).code; insertedId = (inserted as any)?.id ?? null; saved = true; break; }
      if (Object.keys(cotCampos).length && /cotizaciones/i.test(error.message)) { cotCampos = {}; intento--; continue; }
      if (Object.keys(equipoCampos).length && /(machinery_id|vehicle_id)/i.test(error.message)) { equipoCampos = {}; intento--; continue; }
      // Falta la columna de iva_alicuota: se reintenta sin ella
      if (Object.keys(ivaCampos).length && /iva_alicuota/i.test(error.message)) { ivaCampos = {}; intento--; continue; }
      // Falta la columna de empresa pagadora: se reintenta sin ella
      if (Object.keys(empresaCampos).length && /empresa_pagadora/i.test(error.message)) { empresaCampos = {}; empresaFaltaSql = true; intento--; continue; }
      // Falta la columna del responsable: se reintenta SIN ella (mismo número).
      if (Object.keys(respCampos).length && faltaColResp(error.message)) { respCampos = {}; respFaltaSql = true; intento--; continue; }
      // Faltan las columnas del 20-oct: igual, se reintenta sin ellas.
      if (Object.keys(nuevosCampos).length && faltaColumnaNueva(error.message)) { nuevosCampos = {}; nuevosFaltaSql = true; intento--; continue; }
      // Código ya usado (índice único): reintenta con el siguiente número.
      if (/duplicate key|already exists|unique|_code_key|23505/i.test(error.message)) continue;
      setBusy(false);
      setFormErr(error.message); return toast.error(error.message);
    }
    if (!saved) { setBusy(false); const m = 'No se pudo asignar un número único al requerimiento. Inténtalo de nuevo.'; setFormErr(m); return toast.error(m); }
    const extrasFaltaAlta = insertedId ? [await guardarExtras(insertedId, null), await guardarPlanForm(insertedId)].filter(Boolean).join(' ni ') : '';
    setBusy(false);
    // 🔔 EL AVISO AL RESPONSABLE LO MANDA LA BASE, NO LA APP (18-oct-2026). El
    // trigger trg_notify_requirement_responsable (gemelo del que avisa a los admin)
    // crea la notificación dirigida (recipient_id) al INSERTAR con responsable y al
    // CAMBIARLO en ✏️ Editar. Desde la app NO se inserta: la política notif_insert
    // exige is_staff() y los almacenistas son rol base 'conductor' — un aviso
    // insertado desde el cliente se les caía EN SILENCIO (borrados-que-fingen-éxito,
    // versión insert). El trigger es SECURITY DEFINER y no depende de quién crea.
    setCreateOpen(false); limpiarForm();
    refetch();
    const sinSql = [
      respFaltaSql ? 'el responsable' : '',
      nuevosFaltaSql ? 'quién solicitó/autorizó, el área y las observaciones' : '',
      empresaFaltaSql ? 'la empresa pagadora' : '',
      extrasFaltaAlta,
    ].filter(Boolean).join(' ni ');
    toast.success(sinSql
      ? `Requerimiento ${code} enviado. ⚠️ No se guardó ${sinSql} (falta correr el SQL); el aviso sí se envió.`
      : `Requerimiento ${code} enviado. El jefe podrá aprobarlo o rechazarlo.`);
  };

  // Abrir el formulario para EDITAR: precarga título, nota e ítems del requerimiento.
  const abrirEditar = async (r: InventoryRequirement) => {
    setEditId(r.id);
    setTitle(r.title ?? '');
    setNote(limpiarBoilerplateNotaSolicitud(r.note));
    setCompanyId(r.company_id ?? null);
    setSupplierId(r.supplier_id ?? null);
    setEmpresaPagadoraId(r.empresa_pagadora_id ?? null);
    setEmpresaPagadoraNombre(r.empresa_pagadora_nombre ?? null);
    setRespId(r.responsable_id ?? null);
    setRespNombre(r.responsable_nombre ?? null);
    const respCompExist = extraerResponsableCompras(r.observaciones);
    setRespComprasNombre(respCompExist);
    setRespComprasLibre('');
    setPrioridadReq(esPrioridadCompra(r.prioridad) ? r.prioridad : null);
    setMotoId(r.motorizado_user_id ?? null);
    setMotoNombre(r.motorizado_nombre ?? '');
    setExtrasAntes({ prioridad: r.prioridad ?? null, motorizado_user_id: r.motorizado_user_id ?? null, motorizado_nombre: r.motorizado_nombre ?? null });
    // 👤 Lo del 20-oct. Un requerimiento viejo no los trae: quedan en blanco y el
    //    formulario se ve igual que siempre.
    setSolicitante({ nombre: r.solicitante_nombre ?? null, employeeId: r.solicitante_employee_id ?? null });
    setAutorizado({ nombre: r.autorizado_nombre ?? null, employeeId: r.autorizado_employee_id ?? null });
    setDestino(r.destino_tipo ?? (r.machinery_id ? 'maquinaria' : r.vehicle_id ? 'vehiculo' : null));
    setReqMachineryId(r.machinery_id ?? null);
    setReqVehicleId(r.vehicle_id ?? null);
    setReqPickEquipoOpen(false);
    setReqBusqEquipo('');
    setArea(r.area ?? '');
    setAreaLibre(false);
    setCondicionesPago(extraerCondicionesPago(r.observaciones));
    setObservaciones(limpiarObservacionesUsuario(r.observaciones ?? ''));
    const planOriginalGuardado = normalizarPlan((r as any).plan_pago);
    // 26-nov-2026: al abrir se ve el plan con la tasa de hoy, pero el plan original
    // viaja dentro de `original` para no perderlo si se guarda el requerimiento.
    const planDeHoy = actualizarPlanABcv(planOriginalGuardado, rate).plan;
    const planGuardado = planDeHoy && planDeHoy !== planOriginalGuardado
      ? { ...planDeHoy, original: planOriginalGuardado }
      : planOriginalGuardado;
    setPlanForm(planGuardado);
    setPlanFormAntes(JSON.stringify(planGuardado ? { partes: planGuardado.partes, nota: planGuardado.nota ?? null } : null));
    const alicEditar = r.iva_alicuota != null ? String(r.iva_alicuota) : String(resolverAlicuotaIvaRequerimiento(r));
    setAlicuotaIva(alicEditar);
    const islrEditar = leerIslrDeNota(r.observaciones);
    setIslrCfg(
      islrEditar
        ? { activo: true, codigo: islrEditar.codigo, pct: String(islrEditar.pct) }
        : { activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) },
    );
    setFormatos(extraerFormatosAdjuntos(r));
    const cotsExistEdit =
      Array.isArray(r.cotizaciones) && r.cotizaciones.length > 0
        ? r.cotizaciones
        : extraerCotizacionesDeTexto(r.observaciones);
    setDraftCotizacionesReq(cotsExistEdit);
    setDraftCotModalReqOpen(false);
    // 26-nov-2026: si algún renglón no trae precio en $, buscamos la tasa BCV que
    // estaba guardada el día de creación (hora Caracas) para mostrar el histórico.
    let tasaCreacion: number | null = null;
    if (r.created_at && r.items.some((it) => !(Number(it.price_usd ?? it.est_price) > 0) && Number(it.price_bs) > 0)) {
      const fechaCreacion = caracasPartsOf(new Date(r.created_at)).iso;
      const { data: tasasBD, error: errTasa } = await supabase.from('bcv_rates').select('rate').eq('rate_date', fechaCreacion).limit(1);
      if (errTasa) toast.error('No se pudo consultar la tasa del día de creación; se mostrará «sin tasa registrada».');
      const t = Number(tasasBD?.[0]?.rate);
      if (t > 0) tasaCreacion = t;
    }
    let s = 0;
    // ⚠️ 31-oct-2026: una línea en Bs sin precio en $ se pasa a $ con la tasa con la que
    //    se registró la compra (la que la base anotó en la cuenta), no con la de hoy. Con
    //    la de hoy, borrar o editar un renglón le movía el precio a todas las demás.
    const ctaDelReq = (cuentasData || []).find((c) => c.inventory_requirement_id === r.id);
    const mTasaCta = String(ctaDelReq?.nota || '').match(/\(Bs\s*([\d.]+)\s*por \$\)/);
    const tasaDelReq = mTasaCta && Number(mTasaCta[1]) > 0 ? Number(mTasaCta[1]) : (rate || 0);
    setRows(r.items.map((it) => {
      const q = Math.max(0.0001, Number(it.qty) || 1);
      const pUsdNum = it.price_usd != null ? it.price_usd : (it.currency === 'USD' ? Number(it.est_price) || 0 : usdFromBs(Number(it.est_price) || 0, tasaDelReq));
      const pBsNum = (it.price_bs != null && Number(it.price_bs) > 0)
        ? Number(it.price_bs)
        : (it.currency === 'VES' ? Number(it.est_price) || 0 : (rate && rate > 0 ? Math.round(pUsdNum * rate * 100) / 100 : 0));
      const totUsdNum = it.total_usd != null && Number(it.total_usd) > 0 ? Number(it.total_usd) : Math.round(pUsdNum * q * 100) / 100;
      const totBsNum = it.total_bs != null && Number(it.total_bs) > 0 ? Number(it.total_bs) : Math.round(pBsNum * q * 100) / 100;
      const tasaImpl = pUsdNum > 0 && pBsNum > 0 ? (pBsNum / pUsdNum) : 0;
      // Solo preservar como tasa propia manual si es una tasa realista (>= 50% de BCV) y distinta de BCV.
      // Si es menor al 50% de BCV (ej. 72.13 Bs/$ por el bug antiguo del primer dígito), no bloquear bs_manual.
      const minTasaValida = rate && rate > 0 ? rate * 0.5 : 10;
      const tieneTasaPropia = tasaImpl >= minTasaValida && (!rate || Math.abs(tasaImpl - rate) > 0.05);
      // 💱 26-nov-2026: al entrar se muestra la tasa de hoy, pero el presupuesto
      // original (con su tasa y fecha) se aparta para no borrarlo al guardar.
      const presupuestoOriginal = presupuestoOriginalDeItem(it, r.created_at ?? null, tasaCreacion);
      const bsHoy = itemConTasaDeHoy(it, rate);
      return {
        key: `${Date.now()}-${s++}`,
        product_id: it.product_id,
        name: it.name,
        unit: it.unit ?? '',
        qty: String(it.qty),
        modo_precio: it.modo_precio || 'unidad',
        price: String(pUsdNum),
        price_bs: bsHoy ? String(bsHoy.price_bs) : String(pBsNum),
        total_usd: String(totUsdNum),
        total_bs: bsHoy ? String(bsHoy.total_bs) : String(totBsNum),
        currency: 'USD',
        note: it.note ?? '',
        image_url: resolverFotoReferenciaItem(it, r) ?? '',
        supplier_id: it.supplier_id || null,
        supplier_name: it.supplier_name || null,
        metodo_pago: (it as any).metodo_pago || null,
        exento: Boolean(it.exento),
        usd_manual: pUsdNum > 0,
        bs_manual: !bsHoy && tieneTasaPropia,
        tasa_propia: !bsHoy && tieneTasaPropia ? tasaImpl : undefined,
        tasa_manual: !bsHoy && tieneTasaPropia ? fmtClean(tasaImpl) : undefined,
        presupuesto_original: presupuestoOriginal,
        orig: it,
        presupuestos: Array.isArray(it.cotizaciones) ? it.cotizaciones.map((c: any, ci: number) => {
          const cUnitUsd = Number(c.precio_usd ?? c.price ?? 0);
          const cUnitBs = Number(c.precio_bs && Number(c.precio_bs) > 0 ? c.precio_bs : (rate && rate > 0 ? Math.round(cUnitUsd * rate * 100) / 100 : 0));
          const cTotUsd = c.total_usd != null && Number(c.total_usd) > 0 ? Number(c.total_usd) : Math.round(cUnitUsd * q * 100) / 100;
          const cTotBs = c.total_bs != null && Number(c.total_bs) > 0 ? Number(c.total_bs) : Math.round(cUnitBs * q * 100) / 100;
          const cTasa = cUnitUsd > 0 && cUnitBs > 0 ? (cUnitBs / cUnitUsd) : 0;
          const cotTieneTasaPropia = cTasa >= minTasaValida && (!rate || Math.abs(cTasa - rate) > 0.05);
          return {
            id: c.id || `cot-${ci}-${Date.now()}`,
            proveedor: c.proveedor || c.supplier_name || '',
            concepto: c.concepto || it.name || '',
            metodo_pago: c.metodo_pago || 'efectivo_usd',
            modo_precio: c.modo_precio || 'unidad',
            precio_usd: String(cUnitUsd),
            precio_bs: String(cUnitBs),
            total_usd: String(cTotUsd),
            total_bs: String(cTotBs),
            archivos: Array.isArray(c.archivos) ? c.archivos : [],
            nota: c.nota || c.note || '',
            usd_manual: cUnitUsd > 0,
            bs_manual: cotTieneTasaPropia,
            tasa_propia: cotTieneTasaPropia ? cTasa : undefined,
          };
        }) : [],
        presupuestosAbierto: false,
      };
    }));
    setFormErr(null);
    setCreateOpen(true);
  };

  // 🔺 Asignación rápida de Prioridad desde la tarjeta del requerimiento (sincronizada con Por pagar)
  const ponerPrioridadReq = async (r: InventoryRequirement, p: PrioridadCompra | null) => {
    const { data, error } = await supabase.from('inventory_requirements').update({ prioridad: p }).eq('id', r.id).select('id');
    if (error) {
      return toast.error(faltaColumnaSyncCompras(error.message) ? 'La prioridad aún no se puede guardar: falta correr el SQL del 29-oct.' : error.message);
    }
    if (!data || data.length === 0) {
      return toast.error(`No se pudo poner la prioridad en ${r.code}: no tienes permiso para editar ese requerimiento.`);
    }
    try {
      await supabase.from('cuentas').update({ prioridad: p, updated_at: nowISO() }).eq('inventory_requirement_id', r.id);
    } catch { }
    refetch();
    refetchCuentas();
    toast.success(p ? `Prioridad ${PRIORIDAD_COMPRA_INFO[p].label} asignada a ${r.code} (sincronizada con Por Pagar).` : `Prioridad quitada de ${r.code}.`);
  };

  // 💸 Pasar Requerimiento a Por Pagar (Compras envía el requerimiento completado a Por Pagar,
  // donde entra con estado 👔 Esperando Aprobación del Gerente General / Usuario Designado)
  const aprobarGerenteGeneral = async (r: InventoryRequirement) => {
    await decidir(r, 'aprobado');
  };

  // Eliminar TODO el requerimiento (con confirmación). No revierte movimientos de
  // inventario ya registrados si estaba "recibido"; solo borra el documento.
  const eliminar = async (r: InventoryRequirement) => {
    const recibido = r.status === 'recibido';
    const ok = await confirm({
      title: 'Eliminar requerimiento',
      message: `¿Eliminar el requerimiento ${r.code ?? ''}? Esta acción no se puede deshacer.` +
        (recibido ? '\n\nNota: ya fue recibido en inventario; sus entradas de stock NO se revierten.' : ''),
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (!ok) return;

    // 🔗 Sincronización segura con Por Pagar: si el requerimiento tenía cuenta generada,
    //    anularla para que no quede huérfana sumando como deuda en Por Pagar ni en Reportes.
    try {
      await supabase
        .from('cuentas')
        .update({
          estado: 'anulada',
          nota: `Cuenta anulada automáticamente al eliminar el requerimiento ${r.code || ''}.`,
          updated_at: nowISO(),
        })
        .eq('inventory_requirement_id', r.id)
        .neq('estado', 'pagada');
    } catch (eCta) {
      console.warn('Error al anular cuenta de requerimiento eliminado:', eCta);
    }

    const { error } = await supabase.from('inventory_requirements').delete().eq('id', r.id);
    if (error) return toast.error(error.message);
    refetch();
  };

  const abrirDevolverDePorPagar = (r: InventoryRequirement) => {
    setDevolverReqTarget(r);
    setDevolverMotivo('');
    setDevolverDesmarcarCot(true);
    setDevolverLimpiarPrecios(false);
  };

  const confirmarDevolverDePorPagar = async () => {
    const r = devolverReqTarget;
    if (!r || devolverBusy) return;
    const valMotivo = validarMotivoDevolucionReq(devolverMotivo);
    if (!valMotivo.ok) {
      toast.error(valMotivo.error || 'Indica el motivo de devolución.');
      return;
    }
    setDevolverBusy(true);
    try {
      const [{ data: ctasActivas }, { data: ordenes }] = await Promise.all([
        supabase
          .from('cuentas')
          .select('id, estado, nota, recibo_url')
          .eq('inventory_requirement_id', r.id)
          .eq('tipo', 'por_pagar')
          .neq('estado', 'anulada'),
        supabase
          .from('purchase_orders')
          .select('id, status')
          .eq('inventory_requirement_id', r.id),
      ]);

      const ctas = (ctasActivas || []) as { id: string; estado?: string | null; nota?: string | null; recibo_url?: string | null }[];
      let abonosCount = 0;
      if (ctas.length > 0) {
        const { data: abonos } = await supabase
          .from('cuenta_abonos')
          .select('id')
          .in('cuenta_id', ctas.map((c) => c.id));
        abonosCount = (abonos || []).length;
      }

      const ctaPagada = ctas.find((c) => c.estado === 'pagada');
      const ctaParcial = ctas.find((c) => c.estado === 'parcial');
      const tieneComprobante = ctas.some((c) => Boolean(c.recibo_url) || Boolean(extraerReciboPagoCuenta(c as any)));
      const ordenRecibida = (ordenes || []).some((o: any) => o.status === 'recibida');

      const val = validarDevolucionPorPagarARequerimiento({
        tienePermiso: canDevolverDePorPagar,
        reqStatus: r.status,
        cuentaEstado: ctaPagada?.estado || ctaParcial?.estado || ctas[0]?.estado || null,
        abonosCount,
        tieneComprobantePago: tieneComprobante,
        ordenRecibida,
      });
      if (!val.ok) {
        toast.error(val.motivoBloqueo || 'No se puede devolver este requerimiento.');
        return;
      }

      const ahoraIso = nowISO();
      const actorNombre = (await perfilNombre()) || fullName || 'Administrador';

      // 1) Anular cuentas pendientes vinculadas en Por Pagar (sin DELETE para mantener trazabilidad)
      for (const cta of ctas) {
        const notaCta = anexarEventoHistorial(cta.nota || '', {
          at: ahoraIso,
          by: actorNombre,
          byId: uid,
          modulo: 'Por Pagar',
          tipo: 'reabierto_pendiente',
          titulo: `Cuenta anulada: ${r.code || 'REQ'} devuelto a Requerimiento`,
          detalle: `Devuelto por ${actorNombre}. Motivo: ${valMotivo.limpio}`,
          reqId: r.id,
          reqCode: r.code,
          cuentaId: cta.id,
        });
        const { error: errCta } = await supabase
          .from('cuentas')
          .update({
            estado: 'anulada',
            nota: notaCta || null,
            updated_at: ahoraIso,
          })
          .eq('id', cta.id)
          .neq('estado', 'pagada');
        if (errCta) {
          toast.error('No se pudo anular la cuenta en Por Pagar: ' + errCta.message);
          return;
        }
      }

      // 2) Anular órdenes de compra no recibidas asociadas
      await supabase
        .from('purchase_orders')
        .update({ status: 'anulada' })
        .eq('inventory_requirement_id', r.id)
        .neq('status', 'recibida');

      // 3) Devolver el requerimiento a estado 'pendiente' con historial y limpieza opcional
      const nuevaObs = prepararObservacionesDevolucionReq(r.observaciones, {
        motivo: valMotivo.limpio,
        actorNombre,
        actorId: uid,
        reqId: r.id,
        reqCode: r.code,
        fechaIso: ahoraIso,
        desmarcarCotizacionElegida: devolverDesmarcarCot,
        limpiarPreciosYProveedor: devolverLimpiarPrecios,
      });

      const patchReq: Record<string, any> = {
        status: 'pendiente',
        decided_by: null,
        decided_at: null,
        observaciones: nuevaObs,
      };
      if (devolverLimpiarPrecios) {
        patchReq.supplier_id = null;
        patchReq.items = limpiarItemsAlDevolverReq(r.items, true);
      }

      const { error: errReq } = await supabase
        .from('inventory_requirements')
        .update(patchReq)
        .eq('id', r.id);
      if (errReq) {
        toast.error('No se pudo devolver el requerimiento: ' + errReq.message);
        return;
      }

      invalidateTableCache('inventory_requirements');
      invalidateTableCache('cuentas');
      invalidateTableCache('purchase_orders');
      setDevolverReqTarget(null);
      refetch();
      toast.success(`↩️ ${r.code || 'Requerimiento'} devuelto a Requerimiento. La cuenta pendiente en Por Pagar fue anulada.`);
    } catch (e: any) {
      toast.error('Error al devolver el requerimiento: ' + (e?.message || e));
    } finally {
      setDevolverBusy(false);
    }
  };

  const decidir = async (r: InventoryRequirement, status: 'aprobado' | 'rechazado') => {
    if (status === 'aprobado' && !canWrite && !puedeAprobarRequerimientos && !isAdmin) {
      return toast.error('No tienes permiso de escritura en Compras para pasar el requerimiento a Por Pagar.');
    }
    if (r.status === 'aclaratoria_solicitada' && status === 'aprobado') {
      return toast.error('No se puede enviar a Por Pagar un requerimiento con aclaratoria técnica pendiente. Espera la respuesta técnica del solicitante.');
    }
    const decName = await perfilNombre();
    const fallbackSup =
      r.supplier_id ||
      r.items.find((it) => it.supplier_id)?.supplier_id ||
      suppliers.find((s) => r.items.some((it) => it.supplier_name && norm(it.supplier_name) === norm(s.name)))?.id ||
      null;
    if (status === 'aprobado' && !fallbackSup) {
      return toast.error('Asigna un proveedor al requerimiento antes de pasarlo a 💸 Por Pagar.');
    }
    if (status === 'aprobado' && faltaPrecioDe(r)) {
      return toast.error('Todos los renglones deben tener precio mayor a 0 antes de enviarlo a 💸 Por Pagar.');
    }
    const ahoraIso = nowISO();
    const apActual = extraerAprobacionCxp(r.observaciones);
    let nuevaObs =
      status === 'aprobado' && apActual?.estado !== 'aprobado'
        ? inyectarAprobacionCxpEnNota(r.observaciones, {
          estado: 'pendiente',
          aprobadoPor: null,
          aprobadoPorId: null,
          fecha: ahoraIso,
        })
        : r.observaciones;
    // Si tenía un despacho previo de almacén al enviarse a Por Pagar, limpiarlo para que no vuelva a mostrarse como Despachado.
    if (status === 'aprobado' && esRequerimientoDespachado(r)) {
      nuevaObs = inyectarDespachoEnObservaciones(nuevaObs, { estado: 'disponible' });
    }
    if (status === 'aprobado') {
      nuevaObs =
        inyectarEnvioCxpEnTexto(nuevaObs, {
          enviadoPor: decName,
          enviadoPorId: uid,
          fecha: ahoraIso,
          origen: 'requerimiento',
        }) ?? nuevaObs;
      const provNombreEnv =
        suppliers.find((s) => s.id === fallbackSup)?.name ||
        r.items.find((it) => it.supplier_name)?.supplier_name ||
        'Proveedor asignado';
      const alicEnv = r.iva_alicuota != null ? Number(r.iva_alicuota) : resolverAlicuotaIvaRequerimiento(r);
      const montoEnv = calcularTotalReqUsd(r.items, rate, alicEnv);
      nuevaObs = anexarEventoHistorial(nuevaObs, {
        at: ahoraIso,
        by: decName,
        byId: uid,
        modulo: 'Requerimientos',
        tipo: 'enviado_por_pagar',
        titulo: 'Enviado a Por Pagar desde Requerimientos',
        detalle: `Enviado a Cuentas por Pagar por ${decName} · Proveedor: ${provNombreEnv} · Monto: ${usd(montoEnv)} USD.`,
        montoDespuesUsd: montoEnv,
        reqId: r.id,
        reqCode: r.code,
      });
    } else if (status === 'rechazado') {
      nuevaObs = anexarEventoHistorial(nuevaObs, {
        at: ahoraIso,
        by: decName,
        byId: uid,
        modulo: 'Requerimientos',
        tipo: 'rechazado_o_anulado',
        titulo: 'Requerimiento rechazado / anulado',
        detalle: `Rechazado por ${decName}.`,
        reqId: r.id,
        reqCode: r.code,
      });
    }
    const patch: Record<string, any> = {
      status,
      decided_by: uid,
      decided_by_name: decName,
      decided_at: ahoraIso,
      ...(nuevaObs !== r.observaciones ? { observaciones: nuevaObs } : {}),
    };
    if (status === 'aprobado') {
      if (fallbackSup && !r.supplier_id) patch.supplier_id = fallbackSup;
    }
    const { data: upReqRows, error } = await supabase
      .from('inventory_requirements')
      .update(patch)
      .eq('id', r.id)
      .select('id');
    if (error) return toast.error(error.message);
    if (!upReqRows || upReqRows.length === 0) {
      return toast.error('No se pudo actualizar el requerimiento (sin permiso o no encontrado).');
    }
    if (status === 'aprobado') {
      try {
        const { data: cxpRows } = await supabase
          .from('cuentas')
          .select('id, nota, estado, tipo, supplier_id')
          .eq('inventory_requirement_id', r.id);
        const empId = r.empresa_pagadora_id || r.company_id || null;
        const empNombre =
          r.empresa_pagadora_nombre ||
          (empId ? companies.find((c) => c.id === empId)?.name || null : null);
        const condReq = extraerCondicionesPago(r.observaciones);
        const provNombreEnv =
          suppliers.find((s) => s.id === fallbackSup)?.name ||
          r.items.find((it) => it.supplier_name)?.supplier_name ||
          'Proveedor asignado';
        const alicEnv = r.iva_alicuota != null ? Number(r.iva_alicuota) : resolverAlicuotaIvaRequerimiento(r);
        const montoEnv = calcularTotalReqUsd(r.items, rate, alicEnv);
        if (cxpRows && cxpRows.length > 0) {
          for (const cxp of cxpRows) {
            let notaCxp = cxp.nota || '';
            if (empId && empNombre) {
              notaCxp = inyectarEmpresaEnNota(notaCxp, empId, empNombre) ?? notaCxp;
            }
            if (condReq) {
              notaCxp = inyectarCondicionesPagoEnNota(notaCxp, condReq) ?? notaCxp;
            }
            notaCxp = inyectarIvaEnCuentaNota(notaCxp, alicEnv) ?? notaCxp;
            const islrEnv = leerIslrDeNota(r.observaciones);
            if (islrEnv) notaCxp = aplicarIslrEnNota(notaCxp, islrEnv) ?? notaCxp;
            notaCxp =
              inyectarEnvioCxpEnTexto(notaCxp, {
                enviadoPor: decName,
                enviadoPorId: uid,
                fecha: ahoraIso,
                origen: 'requerimiento',
              }) ?? notaCxp;
            const apCxpExist = extraerAprobacionCxp(notaCxp);
            if (apCxpExist?.estado !== 'aprobado') {
              notaCxp =
                inyectarAprobacionCxpEnNota(notaCxp, {
                  estado: 'pendiente',
                  aprobadoPor: null,
                  aprobadoPorId: null,
                  fecha: ahoraIso,
                }) ?? notaCxp;
            }
            notaCxp = anexarEventoHistorial(notaCxp, {
              at: ahoraIso,
              by: decName,
              byId: uid,
              modulo: 'Requerimientos',
              tipo: 'enviado_por_pagar',
              titulo: 'Enviado a Por Pagar desde Requerimientos',
              detalle: `Enviado a Cuentas por Pagar por ${decName} · Proveedor: ${provNombreEnv} · Monto: ${usd(montoEnv)} USD.`,
              montoDespuesUsd: montoEnv,
              reqId: r.id,
              reqCode: r.code,
              cuentaId: cxp.id,
            });
            const patchCxp: Record<string, any> = {
              nota: notaCxp || null,
              alicuota_iva: alicEnv,
              updated_at: ahoraIso,
            };
            if (cxp.tipo === 'por_pagar' && cxp.estado === 'anulada') {
              patchCxp.estado = 'pendiente';
            }
            if (fallbackSup && !cxp.supplier_id) {
              patchCxp.supplier_id = fallbackSup;
            }
            if (montoEnv > 0) patchCxp.monto = montoEnv;
            if (esPrioridadCompra(r.prioridad)) patchCxp.prioridad = r.prioridad;
            await supabase.from('cuentas').update(patchCxp).eq('id', cxp.id).select('id');
            if (montoEnv > 0) {
              await supabase.from('purchase_orders').update({ total: montoEnv }).eq('inventory_requirement_id', r.id);
            }
          }
        }
        const tienePorPagar = (cxpRows || []).some((c: any) => c.tipo === 'por_pagar');
        if (!tienePorPagar) {
          let notaNuevaCxp = '';
          if (empId && empNombre) {
            notaNuevaCxp = inyectarEmpresaEnNota(notaNuevaCxp, empId, empNombre) ?? notaNuevaCxp;
          }
          if (condReq) {
            notaNuevaCxp = inyectarCondicionesPagoEnNota(notaNuevaCxp, condReq) ?? notaNuevaCxp;
          }
          notaNuevaCxp = inyectarIvaEnCuentaNota(notaNuevaCxp, alicEnv) ?? notaNuevaCxp;
          const islrEnvNuevo = leerIslrDeNota(r.observaciones);
          if (islrEnvNuevo) notaNuevaCxp = aplicarIslrEnNota(notaNuevaCxp, islrEnvNuevo) ?? notaNuevaCxp;
          notaNuevaCxp = inyectarEnvioCxpEnTexto(notaNuevaCxp, {
            enviadoPor: decName,
            enviadoPorId: uid,
            fecha: ahoraIso,
            origen: 'requerimiento',
          }) ?? notaNuevaCxp;
          notaNuevaCxp = inyectarAprobacionCxpEnNota(notaNuevaCxp, {
            estado: 'pendiente',
            aprobadoPor: null,
            aprobadoPorId: null,
            fecha: ahoraIso,
          }) ?? notaNuevaCxp;
          notaNuevaCxp = anexarEventoHistorial(notaNuevaCxp, {
            at: ahoraIso,
            by: decName,
            byId: uid,
            modulo: 'Requerimientos',
            tipo: 'enviado_por_pagar',
            titulo: 'Enviado a Por Pagar desde Requerimientos',
            detalle: `Enviado a Cuentas por Pagar por ${decName} · Proveedor: ${provNombreEnv} · Monto: ${usd(montoEnv)} USD.`,
            montoDespuesUsd: montoEnv,
            reqId: r.id,
            reqCode: r.code,
          });
          await supabase.from('cuentas').insert({
            tipo: 'por_pagar',
            estado: 'pendiente',
            supplier_id: fallbackSup || r.supplier_id || null,
            inventory_requirement_id: r.id,
            concepto: `Compra aprobada: ${r.title || r.code || 'Requerimiento'}`,
            documento: r.code || null,
            monto: montoEnv > 0 ? montoEnv : 0,
            moneda: 'USD',
            fecha_emision: ahoraIso.slice(0, 10),
            nota: notaNuevaCxp || null,
            alicuota_iva: alicEnv,
            ...(esPrioridadCompra(r.prioridad) ? { prioridad: r.prioridad } : {}),
            created_by: uid,
          });
        }
      } catch { }
      const aprobadoresTxt =
        configAprobacion.aprobadoresNombres && configAprobacion.aprobadoresNombres.length > 0
          ? configAprobacion.aprobadoresNombres.join(' / ')
          : 'Gerente General';
      toast.success(
        `Requerimiento ${r.code} enviado a 💸 Por Pagar (👔 Esperando aprobación de ${aprobadoresTxt}).`
      );
    }
    refetch();
    refetchCuentas();
    if (status === 'aprobado' && r.attachment_url) setPreviewReq({ ...r, status });
  };

  // ENVIAR EN LOTE A POR PAGAR: marca (☑) varios requerimientos PENDIENTES y los pasa a Por Pagar de un click.
  const aprobarLote = async () => {
    if (!canWrite && !puedeAprobarRequerimientos && !isAdmin) {
      return toast.error('No tienes permiso para pasar requerimientos en lote a Por Pagar.');
    }
    const reqsLote = reqs.filter((r) => reqSelIds.has(r.id) && r.status === 'pendiente');
    const ids = reqsLote.map((r) => r.id);
    if (!ids.length) return toast.error('Marca (☑) requerimientos PENDIENTES para enviar en lote a Por Pagar.');
    const ok = await confirm({ title: 'Enviar en lote a Por Pagar', message: `¿Pasar ${ids.length} requerimiento(s) pendiente(s) a 💸 Por Pagar para aprobación?`, confirmText: `Pasar ${ids.length} a Por Pagar` });
    if (!ok) return;
    const decName = await perfilNombre();
    const ahoraIso = nowISO();
    const { data: upLoteRows, error } = await supabase.from('inventory_requirements').update({
      status: 'aprobado',
      decided_by: uid,
      decided_by_name: decName,
      decided_at: ahoraIso,
    }).in('id', ids).select('id');
    if (error) return toast.error(error.message);
    if (!upLoteRows || upLoteRows.length === 0) {
      return toast.error('No se pudieron actualizar los requerimientos (sin permiso o no encontrados).');
    }

    let planesConservados = 0;
    // Sincronizar monto con IVA, empresa, condiciones, plan de pago y trazabilidad en cuentas y órdenes
    try {
      for (const reqItem of reqsLote) {
        if (esRequerimientoDespachado(reqItem)) {
          const obsLimpia = inyectarDespachoEnObservaciones(reqItem.observaciones, { estado: 'disponible' });
          await supabase.from('inventory_requirements').update({ observaciones: obsLimpia }).eq('id', reqItem.id);
        }
        const alicItem = reqItem.iva_alicuota != null ? Number(reqItem.iva_alicuota) : null;
        const montoConIva = calcularTotalReqUsd(reqItem.items, rate, alicItem);
        const condItem = extraerCondicionesPago(reqItem.observaciones);
        const empIdItem = reqItem.empresa_pagadora_id || reqItem.company_id || null;
        const empNameItem = reqItem.empresa_pagadora_nombre || (empIdItem ? companies.find((c) => c.id === empIdItem)?.name || null : null);

        const { data: ctas } = await supabase.from('cuentas').select('id, nota, estado, tipo, plan_pago').eq('inventory_requirement_id', reqItem.id);
        for (const cta of ctas ?? []) {
          let notaCta = String((cta as any).nota || '');
          if (empIdItem && empNameItem) notaCta = inyectarEmpresaEnNota(notaCta, empIdItem, empNameItem) ?? notaCta;
          if (condItem) notaCta = inyectarCondicionesPagoEnNota(notaCta, condItem) ?? notaCta;
          if (alicItem != null && alicItem > 0) notaCta = inyectarIvaEnCuentaNota(notaCta, alicItem) ?? notaCta;
          const islrItemLote = leerIslrDeNota(reqItem.observaciones);
          if (islrItemLote) {
            const baseLoteUsd = calcularTotalReqUsd(reqItem.items, rate, 0);
            notaCta = aplicarIslrEnNota(notaCta, {
              activo: true,
              pct: islrItemLote.pct,
              codigo: islrItemLote.codigo,
              baseImponibleUsd: baseLoteUsd > 0 ? baseLoteUsd : islrItemLote.baseImponibleUsd,
              totalFacturaUsd: montoConIva > 0 ? montoConIva : islrItemLote.totalFacturaUsd,
            });
          }
          notaCta = inyectarEnvioCxpEnTexto(notaCta, {
            enviadoPor: decName,
            enviadoPorId: uid,
            fecha: ahoraIso,
            origen: 'requerimiento',
          }) ?? notaCta;
          const apCxpExist = extraerAprobacionCxp(notaCta);
          if (apCxpExist?.estado !== 'aprobado') {
            notaCta = inyectarAprobacionCxpEnNota(notaCta, {
              estado: 'pendiente',
              aprobadoPor: null,
              aprobadoPorId: null,
              fecha: ahoraIso,
            }) ?? notaCta;
          }
          const patch: Record<string, any> = {
            nota: notaCta,
            alicuota_iva: alicItem,
            updated_at: ahoraIso,
          };
          if ((cta as any).tipo === 'por_pagar' && (cta as any).estado === 'anulada') {
            patch.estado = 'pendiente';
          }
          if (montoConIva > 0) patch.monto = montoConIva;
          if (reqItem.prioridad === 'alta' || reqItem.prioridad === 'media' || reqItem.prioridad === 'baja') patch.prioridad = reqItem.prioridad;
          if ((reqItem as any).plan_pago) {
            const normP = normalizarPlan((reqItem as any).plan_pago);
            const { plan: planAct, cambio } = actualizarPlanABcv(normP, rate);
            if (cambio && planAct) {
              await supabase.from('inventory_requirements').update({ plan_pago: { ...planAct, actualizado_at: ahoraIso } } as any).eq('id', reqItem.id);
            }
            // 26-nov-2026: si Por Pagar ya tiene su propio plan (editado a mano),
            // no se lo pisamos; el del requerimiento solo se hereda cuando la
            // cuenta no tiene uno propio.
            if (!normalizarPlan((cta as any).plan_pago)) {
              patch.plan_pago = planAct ?? (reqItem as any).plan_pago;
            } else {
              planesConservados += 1;
            }
          }
          await supabase.from('cuentas').update(patch).eq('id', (cta as any).id);
        }
        if (montoConIva > 0) {
          await supabase.from('purchase_orders').update({ total: montoConIva }).eq('inventory_requirement_id', reqItem.id);
        }
      }
    } catch { }

    setReqSelIds(new Set());
    refetch();
    refetchCuentas();
    toast.success(`${ids.length} requerimiento(s) enviados a 💸 Por Pagar.` +
      (planesConservados > 0 ? ` ${planesConservados} cuenta(s) conservaron su plan de Por Pagar.` : ''));
  };

  // ANULAR un requerimiento YA APROBADO: el mismo gerente lo rechaza. Pasa a
  // RECHAZADO y el trigger de la BD (req_sync_compra) anula automáticamente la
  // orden de compra y la cuenta por pagar que se hubieran generado. No revierte
  // stock ya recibido (para eso está "recibido", que no permite anular acá).
  const anularAprobado = async (r: InventoryRequirement) => {
    const ok = await confirm({
      title: 'Anular requerimiento aprobado',
      message: `¿Anular (rechazar) el requerimiento ${r.code ?? ''} que ya estaba APROBADO?\n\n` +
        'Quedará RECHAZADO y, si generó orden de compra y cuenta por pagar, se anulan automáticamente. No revierte stock ya recibido.',
      confirmText: 'Anular / Rechazar', cancelText: 'Cancelar', danger: true,
    });
    if (!ok) return;
    await decidir(r, 'rechazado');
  };

  const pasarACompraContado = async (r: InventoryRequirement) => {
    if (busy || pasandoContadoRef.current.has(r.id)) return;
    const yaConvertido =
      r.status === 'enviado_contado' ||
      String(r.observaciones || '').includes('[CONVERTIDO_A_CONTADO_ID:');
    if (yaConvertido) {
      toast.info('Este requerimiento ya fue pasado a Compras de Contado / Urgentes.');
      return;
    }
    const tieneAlgunProv = Boolean(
      r.supplier_id || (Array.isArray(r.items) && r.items.some((it) => Boolean(it?.supplier_id))),
    );
    if (!tieneAlgunProv) {
      toast.error('Asigna primero un proveedor (con ✏️ Editar) antes de pasarlo a Compra de Contado.');
      return;
    }
    pasandoContadoRef.current.add(r.id);
    try {
      const ok = await confirm({
        title: 'Pasar a Compra de Contado / Urgente',
        message:
          `¿Pasar ${r.code || 'este requerimiento'} a «⚡ Compras de Contado / Urgentes»?\n\n` +
          '1. Se creará la compra de contado con su empresa, proveedor, ítems, equipo/frente y factura (ya pagada, sin ir a Por Pagar ni a aprobación).\n' +
          '2. Este requerimiento quedará en el estado «⚡ Enviado a Compras de Contado», se archivará de la lista activa (sin borrarlo) y su cuenta pendiente previa (si existía) se anulará para no duplicar gastos.',
        confirmText: '⚡ Pasar a Contado',
        cancelText: 'Cancelar',
      });
      if (!ok) return;

      const dejarEnInventario = await confirm({
        title: 'Destino en Inventario / Almacén',
        message:
          '¿Cómo debe registrarse la mercancía en Almacén?\n\n' +
          '• 📦 Dejar en inventario: registra solo la ENTRADA y queda en stock disponible para despachos futuros.\n' +
          '• ⚡ Consumo directo: registra ENTRADA y SALIDA/CONSUMO inmediato en el equipo o frente sin dejar stock en estante.',
        confirmText: '📦 Dejar en inventario',
        cancelText: '⚡ Consumo directo',
      });
      const modoInvContado: ModoInventarioContado = dejarEnInventario ? 'inventario' : 'consumo_directo';

      setBusy(true);
      // 🔒 Verificación en BD en vivo antes de insertar: evita duplicados por
      // doble toque, caché desactualizada o conversión concurrente desde otra sesión.
      const { data: reqVivo } = await supabase
        .from('inventory_requirements')
        .select('id, status, observaciones')
        .eq('id', r.id)
        .maybeSingle();
      if (
        reqVivo &&
        (reqVivo.status === 'enviado_contado' ||
          String(reqVivo.observaciones || '').includes('[CONVERTIDO_A_CONTADO_ID:'))
      ) {
        invalidateTableCache('inventory_requirements');
        refetch();
        toast.info('Este requerimiento ya había sido pasado a Compras de Contado / Urgentes.');
        return;
      }
      if (r.code) {
        const { data: cdsExistentes } = await supabase
          .from('direct_purchases')
          .select('id, code, note')
          .ilike('note', `%CONVERTIDO DESDE ${r.code}%`)
          .limit(5);
        const cdActivo = (cdsExistentes || []).find(
          (cd: any) => !/\[ANULAD[AO]|ANULAD[AO]:/i.test(String(cd?.note || '')),
        );
        if (cdActivo) {
          const obsBase = String(reqVivo?.observaciones ?? r.observaciones ?? '').trim();
          const obsSync = obsBase.includes('[CONVERTIDO_A_CONTADO_ID:')
            ? obsBase
            : `${obsBase}\n[CONVERTIDO_A_CONTADO_ID:${cdActivo.id}]`.trim();
          await supabase
            .from('inventory_requirements')
            .update({
              status: 'enviado_contado',
              decided_by: uid ?? null,
              decided_at: nowISO(),
              observaciones: obsSync,
            })
            .eq('id', r.id);
          invalidateTableCache('direct_purchases');
          invalidateTableCache('inventory_requirements');
          refetch();
          toast.info(`Este requerimiento ya tiene la compra de contado ${cdActivo.code || ''} registrada.`);
          return;
        }
      }
      const facRes = resolverFacturaDeReqYCuenta(r);
      const facArchivo = facRes?.archivos?.[0] ?? null;
      const facUrl = facArchivo?.url || null;
      const facKind = facArchivo?.tipo === 'pdf' ? ('pdf' as const) : facUrl ? ('image' as const) : null;
      const facName = facArchivo?.nombre || (facUrl ? `Factura ${r.code || 'Contado'}` : null);

      const { meta, ...payloadCd } = construirPayloadContadoDesdeRequerimiento(r, {
        tasaBcv: rate,
        facturaUrl: facUrl,
        facturaKind: facKind,
        facturaName: facName,
        pagadoPor: r.solicitante_nombre || fullName || null,
        notaLimpia: limpiarBoilerplateNotaSolicitud(r.note),
        salidaInmediata: modoInvContado === 'consumo_directo',
      });

      const condReqPrev = extraerCondicionesPago(r.observaciones);
      const condContadoFinal = condReqPrev
        ? (/CONTADO/i.test(condReqPrev) ? condReqPrev : `CONTADO · ${condReqPrev}`)
        : 'CONTADO';
      if (condReqPrev) {
        payloadCd.note = inyectarCondicionesPagoEnNota(payloadCd.note, condContadoFinal);
      }

      const { data: filasCd, error: errCd } = await supabase
        .from('direct_purchases')
        .insert({ ...payloadCd, created_by: uid ?? null })
        .select('id, code, created_at');

      if (errCd) {
        toast.error('No se pudo crear la compra de contado: ' + errCd.message);
        return;
      }
      if (!filasCd || filasCd.length === 0) {
        toast.error('No se creó la compra de contado (sin permiso de escritura en Compras).');
        return;
      }
      const savedCd = filasCd[0] as { id: string; code?: string | null; created_at?: string | null };

      // Registrar movimientos en inventory_movements según el modo elegido
      // Incluye en prevMovs las entradas que el trigger de BD ya creó con direct_purchase_id
      // para evitar duplicar entradas y asegurar que Consumo Directo cierre en saldo neto 0.
      try {
        const itemsReq = Array.isArray(r.items) ? r.items : [];
        const [{ data: invItems }, { data: prevMovs }] = await Promise.all([
          supabase.from('inventory_items').select('id, name'),
          supabase
            .from('inventory_movements')
            .select('id, item_id, kind, qty')
            .or(`direct_purchase_id.eq.${savedCd.id},reason.ilike.%[SALIDA_CONTADO_ID:${savedCd.id}]%`),
        ]);
        const idPorNombre = new Map<string, string>();
        for (const row of (invItems || []) as { id: string; name: string }[]) {
          if (row?.id && row?.name) idPorNombre.set(norm(row.name), row.id);
        }
        const deseados = itemsReq
          .map((it: any) => ({
            item_id: it.product_id || idPorNombre.get(norm(it.name || it.description || '')) || '',
            qty: Number(it.qty) || 0,
            unit_cost: Number(it.price) || null,
          }))
          .filter((x) => Boolean(x.item_id) && x.qty > 0);
        const deltas = reconciliarMovimientosContado(
          deseados,
          modoInvContado,
          (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
        );
        if (deltas.length > 0) {
          let filasMov: Record<string, unknown>[] = deltas.map((d) => {
            const baseReason = construirMotivoSalidaContado({
              cdId: savedCd.id,
              code: savedCd.code,
              frente: r.area || null,
              autorizadoPor: r.autorizado_nombre || null,
              pagadoPor: r.solicitante_nombre || fullName || null,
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
              direct_purchase_id: savedCd.id,
              reason,
              company_id: r.company_id || null,
              machinery_id: d.kind === 'entrada' ? null : (r.machinery_id ?? null),
              vehicle_id: d.kind === 'entrada' ? null : (r.vehicle_id ?? null),
              created_by: uid ?? null,
            };
          });
          let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
          for (const paso of PASOS_SIN_MIGRACION) {
            if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
            filasMov = quitarColumnas(filasMov, paso.columnas);
            resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
          }
          if (resMov.error) {
            toast.error(`Compra ${savedCd.code || ''} creada, pero falló la salida automática en Inventario: ${resMov.error.message}`);
          } else if (!resMov.data || resMov.data.length === 0) {
            toast.error(`Compra ${savedCd.code || ''} creada, pero tu usuario no tiene permiso en Inventario para registrar la salida automática.`);
          }
          invalidateTableCache('inventory_levels');
          invalidateTableCache('inventory_movements');
        }
      } catch (invErr: any) {
        toast.error(`Compra creada, pero no se pudo conciliar el inventario: ${invErr?.message || invErr}`);
      }

      // ⚡ Archivar el requerimiento con estado propio (NUNCA 'rechazado').
      //    El trigger req_sync_compra anula la orden/cuenta pendientes que haya
      //    generado este requerimiento (mismo camino que 'rechazado').
      const obsMarca = `${String(r.observaciones || '').trim()}\n[CONVERTIDO_A_CONTADO_ID:${savedCd.id}]`.trim();
      const { error: errEst } = await supabase
        .from('inventory_requirements')
        .update({
          status: 'enviado_contado',
          decided_by: uid ?? null,
          decided_at: nowISO(),
          observaciones: obsMarca,
        })
        .eq('id', r.id);
      if (errEst) {
        toast.error('La compra de contado se creó, pero no se pudo archivar el requerimiento: ' + errEst.message);
        return;
      }

      // ⚡ REGLA (16-dic-2026): la compra de contado ya se realizó, pagó y registró,
      //    por lo que NO se envía a Por Pagar ni a aprobación/revisión de Jesús Lozada.
      //    Solo queda registrada en `direct_purchases` y el requerimiento archivado en `enviado_contado`.
      invalidateTableCache('direct_purchases');
      invalidateTableCache('inventory_requirements');
      invalidateTableCache('cuentas');
      refetch();
      toast.success(
        `Listo: ${r.code || 'Requerimiento'} pasó a «⚡ Compras de Contado / Urgentes» (${savedCd.code || 'CD'}), sin enviarse a Por Pagar ni a aprobación.`,
      );
    } catch (e: any) {
      toast.error('Error al pasar a compra de contado: ' + (e?.message ?? e));
    } finally {
      pasandoContadoRef.current.delete(r.id);
      setBusy(false);
    }
  };

  // Sube uno o más FORMATOS (imágenes o PDFs) al requerimiento y los guarda en la fila.
  const subirFormato = async (r: InventoryRequirement) => {
    setSubiendoId(r.id);
    try {
      const res = await pickAndUploadRequirementFiles(r.id);
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      if (!res.files || res.files.length === 0) return;

      const actuales = extraerFormatosAdjuntos(r);
      const nuevos: FormatoAdjunto[] = res.files.map((f, idx) => ({
        id: `fmt-${Date.now()}-${idx}`,
        url: f.url,
        kind: f.kind,
        name: f.name,
      }));
      const combinados = [...actuales, ...nuevos];
      const conFormatos = empaquetarFormatosEnObservaciones(r.observaciones, combinados);
      const primerFmt = combinados[0] || null;

      const { data, error } = await supabase.from('inventory_requirements')
        .update({
          attachment_url: primerFmt?.url ?? null,
          attachment_type: primerFmt?.kind ?? null,
          attachment_name: primerFmt?.name ?? null,
          observaciones: conFormatos,
        })
        .eq('id', r.id).select('id');
      if (error) {
        if (/attachment|column/i.test(error.message)) { toast.error('Corre "requerimientos_adjunto.sql" en Supabase para guardar el formato.'); return; }
        toast.error(error.message); return;
      }
      if (!data || data.length === 0) { toast.error('No tienes permiso de escritura en inventario.'); return; }
      await refetch();
      toast.success(`${nuevos.length} formato(s) guardado(s) en el requerimiento.`);
    } finally {
      setSubiendoId(null);
    }
  };

  // Descarga (o abre) el formato adjunto.
  const descargarFormato = (r: InventoryRequirement, formatoItem?: FormatoAdjunto | null) => {
    const fmts = extraerFormatosAdjuntos(r);
    const target = formatoItem || fmts[0] || (r.attachment_url ? { url: r.attachment_url, name: r.attachment_name } : null);
    if (!target?.url) return;
    descargarArchivoUrl(target.url, target.name || r.code || 'formato');
  };

  // Revierte un requerimiento RECHAZADO de vuelta a PENDIENTE (p. ej. si el rechazo
  // fue un error de dedo). Limpia la decisión y NOTIFICA a los admin (el trigger de
  // la BD solo notifica al crear; al revertir insertamos la notificación a mano).
  const revertirRechazo = async (r: InventoryRequirement) => {
    const ok = await confirm({
      title: 'Volver a pendiente',
      message: `¿Devolver el requerimiento ${r.code ?? ''} a estado PENDIENTE? Se notificará a los administradores.`,
      confirmText: 'Volver a pendiente', cancelText: 'Cancelar',
    });
    if (!ok) return;
    const { data, error } = await supabase.from('inventory_requirements')
      .update({ status: 'pendiente', decided_by: null, decided_by_name: null, decided_at: null })
      .eq('id', r.id).select();
    if (error) { await confirm({ title: 'No se pudo', message: error.message, confirmText: 'OK', cancelText: '' }); return; }
    if (!data || data.length === 0) { await confirm({ title: 'No se pudo', message: 'No tienes permiso o el requerimiento ya no existe.', confirmText: 'OK', cancelText: '' }); return; }
    // Notifica a los admin que el requerimiento volvió a PENDIENTE.
    try {
      await supabase.from('notifications').insert({
        type: 'requerimiento',
        title: 'Requerimiento de vuelta a pendiente',
        body: [r.code, r.title].filter(Boolean).join(' · '),
        target_role: 'admin', entity_type: 'inventory_requirement', entity_id: String(r.id),
        created_by: uid, meta: { code: r.code, status: 'pendiente' },
      });
    } catch { }
    refetch();
  };

  // Cambio de estado MANUAL (corrección administrativa): a diferencia de "Recibir
  // en inventario" (que crea las entradas de stock), esto SOLO cambia la etiqueta
  // del documento — pedido directo del cliente (04/08/2026) para poder corregir un
  // estado sin tener que rehacer todo el flujo. Solo para quien tenga `canReceive`.
  const [statusPickerId, setStatusPickerId] = useState<string | null>(null);
  const cambiarEstadoManual = async (r: InventoryRequirement, status: RequirementStatus) => {
    const ctasVinc = cuentasVinculadasDeReq(r);
    const tieneCuentaPorPagar = ctasVinc.some((c) => c.estado !== 'anulada');
    // Si aún no existe cuenta en Por Pagar y eligen «⏳ Pendiente por Pago» desde un requerimiento nuevo en cotización,
    // usamos el flujo estándar `decidir(r, 'aprobado')` para crear su cuenta en Por Pagar con todas sus validaciones.
    if (status === 'aprobado' && !tieneCuentaPorPagar && r.status === 'pendiente') {
      setStatusPickerId(null);
      await decidir(r, 'aprobado');
      return;
    }

    const msgSyncCxp =
      status === 'aprobado'
        ? '\n\n• También dejará la cuenta vinculada en 💸 Por Pagar como PENDIENTE POR PAGAR (revirtiendo marca de pagada si la tenía).'
        : status === 'esperando_recepcion' || status === 'pagado'
          ? '\n\n• También marcará la cuenta vinculada en 💸 Por Pagar como PAGADA.'
          : status === 'rechazado' && tieneCuentaPorPagar
            ? '\n\n• También anulará la cuenta pendiente vinculada en 💸 Por Pagar.'
            : status === 'pendiente' && tieneCuentaPorPagar
              ? '\n\n• Si la cuenta en 💸 Por Pagar figuraba pagada, volverá a pendiente.'
              : '';

    const ok = await confirm({
      title: 'Cambiar estado y sincronizar con Por Pagar',
      message:
        `¿Cambiar ${r.code ?? ''} a "${REQ_STATUS[status]?.short || status}"?` +
        msgSyncCxp +
        (status === 'recibido'
          ? '\n\nNota: Esto cambia el estado del documento. Si todavía no se ingresó stock, usa "📥 Recibir en inventario".'
          : ''),
      confirmText: 'Cambiar y sincronizar',
      cancelText: 'Cancelar',
    });
    if (!ok) return;

    const ahoraEst = nowISO();
    const autorEst = (await perfilNombre()) || session?.user?.email || 'Usuario';
    const tipoEvEst =
      status === 'esperando_recepcion' || status === 'pagado'
        ? ('pagado_completo' as const)
        : status === 'recibido'
          ? ('recepcion_almacen' as const)
          : status === 'rechazado'
            ? ('rechazado_o_anulado' as const)
            : status === 'aprobado'
              ? ('reabierto_pendiente' as const)
              : ('estado_flujo' as const);

    let baseObsEst =
      (status === 'recibido' || status === 'pendiente' || status === 'aprobado') && esRequerimientoDespachado(r)
        ? inyectarDespachoEnObservaciones(r.observaciones, { estado: 'disponible' })
        : r.observaciones;

    if (status === 'aprobado' || status === 'pendiente' || status === 'aclaratoria_solicitada' || status === 'rechazado') {
      // Quitar recibo de pago anterior para que no vuelva a quedar pegado en «Pagado · Esperando Recepción»
      baseObsEst = inyectarReciboPagoEnObservaciones(baseObsEst, null);
    }
    if (status === 'aprobado' && (isAdmin || puedeAprobarRequerimientos)) {
      const apActual = extraerAprobacionCxp(baseObsEst);
      if (apActual?.estado !== 'aprobado') {
        baseObsEst = inyectarAprobacionCxpEnNota(baseObsEst, {
          estado: 'aprobado',
          aprobadoPor: autorEst,
          aprobadoPorId: uid,
          fecha: ahoraEst,
        });
      }
    }
    if (status === 'esperando_recepcion' || status === 'pagado') {
      const recExist = extraerReciboPago({ observaciones: baseObsEst });
      if (!recExist || (!recExist.url && !recExist.referencia)) {
        baseObsEst = inyectarReciboPagoEnObservaciones(baseObsEst, {
          url: '',
          tipo: 'image',
          nombre: 'Pago sincronizado desde Requerimientos',
          fecha: ahoraEst.slice(0, 10),
          referencia: r.code || 'REQ-PAGADO',
          monto: totalUsdDe(r) || null,
          metodo: 'Por Pagar / Requerimientos',
          subidoPor: autorEst,
          subidoAt: ahoraEst,
        });
      }
    }

    const evSync = {
      at: ahoraEst,
      fecha: ahoraEst,
      by: autorEst,
      usuarioNombre: autorEst,
      byId: uid,
      usuarioId: uid,
      modulo: 'Requerimientos' as const,
      origen: 'por_pagar' as const,
      tipo: tipoEvEst,
      titulo:
        status === 'esperando_recepcion' || status === 'pagado'
          ? `Marcado como Pagado / Esperando Recepción por ${autorEst}`
          : status === 'aprobado'
            ? `Marcado como Pendiente por Pago por ${autorEst}`
            : `Estado cambiado a "${REQ_STATUS[status]?.short || status}" por ${autorEst}`,
      detalle: `Cambio manual de estado en Requerimientos (${REQ_STATUS[r.status]?.short || r.status} ➔ ${REQ_STATUS[status]?.short || status}) sincronizado con Por Pagar por ${autorEst}.`,
      reqId: r.id,
      reqCode: r.code,
    };
    const obsConHistEst = anexarEventoHistorial(baseObsEst, evSync);
    const patch: Record<string, any> = { status, observaciones: obsConHistEst };
    if (status === 'recibido' && !r.received_at) patch.received_at = ahoraEst;
    if (!r.decided_by && uid) patch.decided_by = uid;
    if (!r.decided_by_name && autorEst) patch.decided_by_name = autorEst;
    if (!r.decided_at) patch.decided_at = ahoraEst;

    const { data: upEstRows, error } = await supabase
      .from('inventory_requirements')
      .update(patch)
      .eq('id', r.id)
      .select('id');
    if (error) return toast.error(error.message);
    if (!upEstRows || upEstRows.length === 0) {
      return toast.error('No se pudo actualizar el estado (sin permiso o no encontrado).');
    }

    // 🔗 Sincronizar con las cuentas vinculadas en 💸 Por Pagar
    try {
      const { data: ctasDb } = await supabase
        .from('cuentas')
        .select('id, estado, nota, inventory_requirement_id')
        .eq('inventory_requirement_id', r.id);
      const mapaCtas = new Map<string, { id: string; estado?: string | null; nota?: string | null; inventory_requirement_id?: string | null }>();
      for (const c of ctasVinc) mapaCtas.set(c.id, c);
      for (const c of (ctasDb ?? []) as any[]) mapaCtas.set(c.id, c);

      for (const cta of mapaCtas.values()) {
        const linkPatch = !cta.inventory_requirement_id ? { inventory_requirement_id: r.id } : {};
        if (status === 'aprobado' || status === 'pendiente' || status === 'aclaratoria_solicitada') {
          if (cta.estado === 'anulada' && status !== 'aprobado') continue;
          if (cta.estado === 'pagada') {
            await supabase.from('cuenta_abonos').delete().eq('cuenta_id', cta.id);
          }
          let notaBaseCta = inyectarReciboPagoEnNota(cta.nota ?? null, null);
          if (status === 'aprobado' && (isAdmin || puedeAprobarRequerimientos)) {
            const apCta = extraerAprobacionCxp(notaBaseCta);
            if (apCta?.estado !== 'aprobado') {
              notaBaseCta = inyectarAprobacionCxpEnNota(notaBaseCta, {
                estado: 'aprobado',
                aprobadoPor: autorEst,
                aprobadoPorId: uid,
                fecha: ahoraEst,
              });
            }
          }
          const notaCtaSync = anexarEventoHistorial(notaBaseCta, evSync as any);
          await supabase
            .from('cuentas')
            .update({
              ...linkPatch,
              estado: 'pendiente',
              settled_by: null,
              settled_at: null,
              nota: notaCtaSync,
              updated_at: ahoraEst,
            })
            .eq('id', cta.id);
        } else if (status === 'esperando_recepcion' || status === 'pagado') {
          if (cta.estado === 'anulada') continue;
          const notaConRec = inyectarReciboPagoEnNota(cta.nota ?? null, {
            url: null,
            tipo: 'image',
            nombre: 'Liquidación sincronizada desde Requerimientos',
            referencia: r.code || 'CXP-PAGADA',
            metodo: 'Por Pagar / Requerimientos',
            fecha: ahoraEst.slice(0, 10),
            subidoPor: autorEst,
            subidoAt: ahoraEst,
          });
          const notaCtaPag = anexarEventoHistorial(notaConRec, evSync as any);
          await supabase
            .from('cuentas')
            .update({
              ...linkPatch,
              estado: 'pagada',
              settled_by: uid ?? null,
              settled_at: ahoraEst,
              nota: notaCtaPag,
              updated_at: ahoraEst,
            })
            .eq('id', cta.id);
        } else if (status === 'rechazado') {
          if (cta.estado === 'pendiente') {
            const notaCtaAnul = anexarEventoHistorial(cta.nota ?? null, evSync as any);
            await supabase
              .from('cuentas')
              .update({
                ...linkPatch,
                estado: 'anulada',
                nota: notaCtaAnul,
                updated_at: ahoraEst,
              })
              .eq('id', cta.id);
          }
        }
      }
    } catch (eSyncCta) {
      console.warn('Error sincronizando cuenta desde cambiarEstadoManual:', eSyncCta);
    }

    invalidateTableCache('inventory_requirements');
    invalidateTableCache('cuentas');
    invalidateTableCache('cuenta_abonos');
    setStatusPickerId(null);
    refetch();
    refetchCuentas();
    toast.success(`Estado actualizado a "${REQ_STATUS[status]?.short || status}" y sincronizado con Por Pagar.`);
  };

  // Abrir "Recibir": precarga los ítems con su precio estimado (para editarlo al real) y su nombre editable.
  const abrirRecibir = (r: InventoryRequirement) => {
    setRecvFor(r);
    setRecvRows(r.items.map((it) => ({
      product_id: it.product_id,
      name: it.name,
      original_name: it.name,
      unit: it.unit,
      qty: String(it.qty),
      price: String(it.est_price || 0),
      currency: it.currency || 'USD',
      note: it.note ?? '',
    })));
    setRecvFacturaNumero('');
    setRecvFacturaArchivos([]);
    setRecvNota('');
  };

  const recibir = async () => {
    if (!recvFor) return;
    for (let idx = 0; idx < recvRows.length; idx++) {
      const it = recvRows[idx];
      if (!it.name.trim()) return toast.error(`Escribe el nombre del producto #${idx + 1}.`);
      if (parseNum(it.qty) <= 0) return toast.error(`Indica la cantidad recibida de "${it.name.trim()}".`);
    }
    setRecvBusy(true);
    // SKU incremental para los productos NUEVOS (usa levels + últimos 1000 para no truncarse en >1000 filas).
    const { data: skuRows } = await supabase.from('inventory_items').select('sku').order('created_at', { ascending: false }).limit(1000);
    let maxN = 0;
    [...levels.map((l) => ({ sku: l.sku })), ...(skuRows ?? [])].forEach((r: any) => { const m = String(r.sku ?? '').match(/(\d+)\s*$/); if (m) { const n = parseInt(m[1], 10); if (n > maxN) maxN = n; } });
    const pad = (n: number) => 'INV-' + String(n).padStart(4, '0');
    const notaGenTrim = recvNota.trim();
    const resolvedProductIds: (string | null)[] = [];
    const cambiosNombres: string[] = [];
    try {
      for (let idx = 0; idx < recvRows.length; idx++) {
        const it = recvRows[idx];
        const cleanName = it.name.trim().toUpperCase();
        const origName = (it.original_name || recvFor.items[idx]?.name || cleanName).trim();
        let itemId = it.product_id;
        const lineItem = recvFor.items[idx] || recvFor.items.find((x) => x.product_id === it.product_id || norm(x.name) === norm(origName));
        const linePhoto = lineItem?.image_url || (it as any).image_url || null;

        if (!itemId) {
          // Verificar si el nombre editado ya existe en el catálogo de inventario para no duplicarlo
          const matchExistente = levels.find((l) => norm(l.name) === norm(cleanName));
          if (matchExistente) {
            itemId = matchExistente.id;
            if (linePhoto) {
              try {
                await supabase.from('inventory_items').update({ image_url: linePhoto }).eq('id', itemId);
              } catch { }
            }
          } else {
            // Producto NUEVO: se crea a raíz del requerimiento con el nombre real indicado al recibir
            maxN += 1;
            const { data: ins, error } = await supabase.from('inventory_items')
              .insert({ name: cleanName, unit: it.unit || null, sku: pad(maxN), category: 'otros', min_stock: 0, machinery_id: null, company_id: null, ...(linePhoto ? { image_url: linePhoto } : {}) })
              .select('id').single();
            if (error) throw error;
            itemId = ins.id;
          }
        } else {
          // Producto ya tenía product_id: si editaron el nombre en la recepción, actualizar o revincular
          const cambioNombre = norm(cleanName) !== norm(origName);
          if (cambioNombre) {
            const otroConMismoNombre = levels.find((l) => norm(l.name) === norm(cleanName) && l.id !== itemId);
            if (otroConMismoNombre) {
              itemId = otroConMismoNombre.id;
              if (linePhoto) {
                try {
                  await supabase.from('inventory_items').update({ image_url: linePhoto }).eq('id', itemId);
                } catch { }
              }
            } else {
              try {
                await supabase.from('inventory_items').update({ name: cleanName, ...(linePhoto ? { image_url: linePhoto } : {}) }).eq('id', itemId);
              } catch { }
            }
          } else if (linePhoto) {
            try {
              await supabase.from('inventory_items').update({ image_url: linePhoto }).eq('id', itemId);
            } catch { }
          }
        }

        if (norm(cleanName) !== norm(origName)) {
          cambiosNombres.push(`"${origName}" → "${cleanName}"`);
        }
        resolvedProductIds[idx] = itemId;

        const priceUsd = it.currency === 'USD' ? parseNum(it.price) : usdFromBs(parseNum(it.price), rate || 0);
        const notaItemTrim = (it.note || '').trim();
        const detalleRazon = [
          `RECIBIDO DE REQUERIMIENTO ${recvFor.code ?? ''}`.trim(),
          norm(cleanName) !== norm(origName) ? `Pedido como: ${origName}` : '',
          notaItemTrim ? `Nota ítem: ${notaItemTrim}` : '',
          notaGenTrim ? `Nota recepción: ${notaGenTrim}` : '',
        ].filter(Boolean).join(' · ');
        const { error: mErr } = await supabase.from('inventory_movements').insert({
          item_id: itemId, kind: 'entrada', qty: parseNum(it.qty), unit_cost: Math.round((priceUsd || 0) * 10000) / 10000,
          reason: detalleRazon, company_id: null, created_by: uid,
        });
        if (mErr) throw mErr;
      }
      const items2 = recvFor.items.map((it, idx) => {
        const rowMatch = recvRows[idx];
        const cleanName = rowMatch?.name?.trim() ? rowMatch.name.trim().toUpperCase() : it.name;
        const nextNote = rowMatch?.note != null && rowMatch.note.trim() ? rowMatch.note.trim() : it.note;
        return {
          ...it,
          name: cleanName,
          product_id: resolvedProductIds[idx] ?? it.product_id,
          note: nextNote,
          received: true,
        };
      });
      const ahoraRecv = nowISO();
      const autorRecv = (await perfilNombre()) || session?.user?.email || 'Almacén';
      const partesRecepcion = [
        recvFacturaNumero.trim() ? `Factura N° ${recvFacturaNumero.trim()}${recvFacturaUrl ? ' (con soporte adjunto)' : ''}` : '',
        cambiosNombres.length > 0 ? `Nombre ajustado según factura: ${cambiosNombres.join(', ')}` : '',
        notaGenTrim ? `Nota: ${notaGenTrim}` : '',
      ].filter(Boolean).join(' · ');
      let obsConTagRecv = `${recvFor.observaciones || ''}${partesRecepcion ? `\n[RECEPCIÓN ALMACÉN: ${partesRecepcion}]` : ''}`.trim() || null;
      // 🧾 31-oct-2026 / 04-nov-2026: la factura recibida queda EXCLUSIVAMENTE como factura del
      //    requerimiento en observaciones ([FACTURA PROVEEDOR: ...]). NUNCA se escribe en
      //    attachment_url para que no aparezca como fotografía del material en Inventario.
      const proveedorRecv = suppliers.find((s) => s.id === recvFor.supplier_id)?.name || '';
      let dataFacRecv: FacturaData | null = null;
      if (recvFacturaArchivos.length > 0) {
        const facPrevia = extraerFactura(recvFor);
        const archivosFac = [...(facPrevia?.archivos || [])];
        recvFacturaArchivos.forEach((a) => { if (!archivosFac.some((x) => x.url === a.url)) archivosFac.push(a); });
        dataFacRecv = {
          numero: recvFacturaNumero.trim() || facPrevia?.numero || 'ADJ-FACT',
          empresa: facPrevia?.empresa || proveedorRecv,
          fecha: facPrevia?.fecha || ahoraRecv.slice(0, 10),
          url: archivosFac[0]?.url || null,
          tipo: archivosFac[0]?.tipo || 'image',
          nombre: archivosFac[0]?.nombre || null,
          archivos: archivosFac,
          nota: facPrevia?.nota || null,
          subidaPor: autorRecv,
          subidaAt: ahoraRecv,
        };
        obsConTagRecv = inyectarFacturaEnObservaciones(obsConTagRecv, dataFacRecv);
      }
      const obsFinal = anexarEventoHistorial(obsConTagRecv, {
        at: ahoraRecv,
        by: autorRecv,
        byId: uid,
        modulo: 'Almacén',
        tipo: 'recepcion_almacen',
        titulo: `Recibido en Almacén por ${autorRecv}`,
        detalle: `Mercancía ingresada al inventario de almacén por ${autorRecv}${partesRecepcion ? ` · ${partesRecepcion}` : ''}.`,
        reqId: recvFor.id,
        reqCode: recvFor.code,
      });

      const reqPatch: Record<string, any> = {
        status: 'recibido',
        received_at: ahoraRecv,
        items: items2,
        observaciones: obsFinal,
      };

      const { error: uErr } = await supabase.from('inventory_requirements').update(reqPatch).eq('id', recvFor.id);
      if (uErr) throw uErr;

      // 🔗 Sincronizar también la orden de compra vinculada en purchase_orders como 'recibida'
      try {
        await supabase.from('purchase_orders').update({ status: 'recibida', received_at: nowISO() }).eq('inventory_requirement_id', recvFor.id);
      } catch { }

      // 🧾 Sincronización automática con Cuentas por Pagar
      if (recvFor.supplier_id) {
        try {
          const totalMontoRecv = recvRows.reduce((s, it) => {
            const pr = it.currency === 'USD' ? parseNum(it.price) : usdFromBs(parseNum(it.price), rate || 0);
            return s + pr * parseNum(it.qty);
          }, 0);

          // ⚠️ 29-oct-2026: la cuenta del requerimiento se busca por
          //    inventory_requirement_id (con order_id nunca calzaba: se intentaba
          //    crear otra cuenta con el id del requerimiento como orden y fallaba).
          const { data: existCxp } = await supabase
            .from('cuentas')
            .select('id, nota')
            .eq('inventory_requirement_id', recvFor.id)
            .limit(1);

          if (existCxp && existCxp.length > 0) {
            const prevNota = (existCxp[0] as any).nota || '';
            let nuevaNotaCxp = notaGenTrim
              ? `${prevNota ? prevNota + '\n' : ''}Nota recepción almacén: ${notaGenTrim}`
              : undefined;
            // Las fotos de la factura también quedan en Por Pagar (todas, no solo la primera).
            if (dataFacRecv) nuevaNotaCxp = inyectarFacturaEnCuentaNota(nuevaNotaCxp ?? prevNota, dataFacRecv) ?? undefined;
            // Sin `monto`: en la cuenta atada lo pone la base desde los renglones del
            // requerimiento (la guardia trg_cxp_req_guardia lo conserva aunque llegue).
            const { error: cxpUpdErr } = await supabase
              .from('cuentas')
              .update({
                documento: recvFacturaNumero.trim() || undefined,
                factura_url: recvFacturaUrl || undefined,
                ...(nuevaNotaCxp ? { nota: nuevaNotaCxp } : {}),
                updated_at: nowISO(),
              })
              .eq('id', existCxp[0].id);
            if (cxpUpdErr) console.warn('Sync cxp error:', cxpUpdErr.message);
          } else if (totalMontoRecv > 0) {
            const { error: cxpInsErr } = await supabase.from('cuentas').insert({
              tipo: 'por_pagar',
              supplier_id: recvFor.supplier_id,
              inventory_requirement_id: recvFor.id,
              concepto: `Compra recibida en almacén: ${recvFor.title || recvFor.code}`,
              documento: recvFacturaNumero.trim() || null,
              factura_url: recvFacturaUrl || null,
              monto: totalMontoRecv,
              moneda: 'USD',
              fecha_emision: nowISO().slice(0, 10),
              estado: 'pendiente',
              nota: (() => {
                const txt = `Factura cargada por Almacén al recibir requerimiento ${recvFor.code}.${notaGenTrim ? ` Nota: ${notaGenTrim}` : ''}`;
                return dataFacRecv ? inyectarFacturaEnCuentaNota(txt, dataFacRecv) : txt;
              })(),
              created_by: uid,
            });
            if (cxpInsErr) console.warn('Sync cxp error:', cxpInsErr.message);
          }
        } catch (cxpErr) {
          console.warn('Sync cxp error:', cxpErr);
        }
      }

      setRecvBusy(false); setRecvFor(null); setRecvRows([]); setRecvNota('');
      refetch();
      toast.success('Recibido en el inventario. Las entradas y la factura quedaron registradas.');
    } catch (e: any) {
      setRecvBusy(false);
      toast.error(e?.message ?? 'No se pudo recibir en inventario.');
    }
  };

  const totalUsdDe = (r: InventoryRequirement) => calcularTotalReqUsd(r.items || [], rate, r.iva_alicuota != null ? r.iva_alicuota : resolverAlicuotaIvaRequerimiento(r));

  // 📄 Los datos del PDF salen de lib/requerimientoPdfDatos (04-nov-2026): el MISMO
  // papel que descarga Por Pagar, con las imágenes incrustadas y el desglose por
  // proveedor cuando hay más de uno.
  const buildReqPdfData = async (r: InventoryRequirement): Promise<ReqPdfData> => {
    let cuentaNota: string | null = null;
    if (!extraerAprobacionCxp(r.observaciones) && !extraerAprobacionCxp(r.note)) {
      try {
        const { data: cxpRows } = await supabase
          .from('cuentas')
          .select('nota')
          .eq('inventory_requirement_id', r.id)
          .limit(1);
        cuentaNota = cxpRows?.[0]?.nota ?? null;
      } catch {}
    }
    return armarReqPdfData(r, {
      suppliers,
      companyName: (id) => companyName(id ?? null),
      rate,
      statusLabel: REQ_STATUS[r.status]?.short ?? r.status,
      cuentaNota,
    });
  };

  const pdf = async (r: InventoryRequirement) => {
    try {
      await exportPdf(requerimientoHtml(await buildReqPdfData(r)), `Requerimiento ${r.code ?? dmyOf(r.created_at)}`);
    } catch (e: any) { toast.error('No se pudo generar el PDF: ' + (e?.message ?? e)); }
  };

  const rowUsd = (x: ReqRow) => {
    const q = parseNum(x.qty);
    if ((x.modo_precio || 'unidad') === 'total') {
      const tUsd = parseNum(x.total_usd || '0');
      if (tUsd > 0) return tUsd;
    }
    return parseNum(x.price) * q;
  };

  const rowBs = (x: ReqRow) => {
    const q = parseNum(x.qty);
    if ((x.modo_precio || 'unidad') === 'total') {
      const tBs = parseNum(x.total_bs || '0');
      if (tBs > 0) return tBs;
      const tUsd = parseNum(x.total_usd || '0');
      if (tUsd > 0 && rate && rate > 0) return tUsd * rate;
    }
    const pBs = parseNum(x.price_bs);
    if (pBs > 0) return pBs * q;
    const pUsd = parseNum(x.price);
    return rate && rate > 0 ? (pUsd * rate) * q : 0;
  };

  const createSubtotalUsd = rows.reduce((s, x) => s + rowUsd(x), 0);
  const createBaseImponibleUsd = rows.reduce((s, x) => s + (x.exento ? 0 : rowUsd(x)), 0);
  const createExentoUsd = createSubtotalUsd - createBaseImponibleUsd;
  const createAlicuotaNum = Math.min(100, Math.max(0, parseNum(alicuotaIva) || 0));
  const createIvaUsd = Math.round(createBaseImponibleUsd * (createAlicuotaNum / 100) * 100) / 100;
  const createTotalUsd = Math.round((createSubtotalUsd + createIvaUsd) * 100) / 100;

  const createSubtotalBs = rows.reduce((s, x) => s + rowBs(x), 0);
  const createBaseImponibleBs = rows.reduce((s, x) => s + (x.exento ? 0 : rowBs(x)), 0);
  const createExentoBs = createSubtotalBs - createBaseImponibleBs;
  const createIvaBs = Math.round(createBaseImponibleBs * (createAlicuotaNum / 100) * 100) / 100;
  const createTotalBs = Math.round((createSubtotalBs + createIvaBs) * 100) / 100;

  if (loading) return <Screen><SkeletonList /></Screen>;

  return (
    <Screen onRefresh={refetch} refreshing={loading}>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, width: '100%' }}>
        <SectionTitle>Requerimientos</SectionTitle>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
          {puedeVerConfigAprobacion ? (
            <TouchableOpacity
              onPress={abrirConfigModal}
              style={{
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.brand,
                borderWidth: 1.5,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: radius.pill,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                maxWidth: '100%',
                flexShrink: 1,
              }}
            >
              <Text style={{ fontSize: 11 }}>⚙️</Text>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11, flexShrink: 1 }}>
                Aprobador: {configAprobacion.aprobadoresNombres.join(' / ') || 'Gerente General'}{' '}
                ({configAprobacion.exigirEnTodos || Number(configAprobacion.montoLimiteUSD) === 0
                  ? 'Todos'
                  : `> $${configAprobacion.montoLimiteUSD.toLocaleString()}`})
              </Text>
            </TouchableOpacity>
          ) : null}
          {canWrite ? (
            <TouchableOpacity onPress={() => { limpiarForm(); setCreateOpen(true); }} style={{ backgroundColor: colors.brand, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>➕ Nuevo</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
        Pide productos del inventario o nuevos para que el usuario designado ({configAprobacion.aprobadoresNombres.join(' / ') || 'Gerente General'}) apruebe la compra. Si se compra, se recibe en el inventario con su precio. {rate ? `Tasa hoy: ${fmtBs(rate)}/US$.` : ''}
      </Text>

      <CupoLimiteBanner
        cupo={cupoRequerimientos}
        config={configLimites}
        onChangeConfig={setConfigLimites}
        puedeConfigurar={puedeConfigurarLimites}
        userId={uid}
        usuarios={usuariosSistema}
        totalFiltrados={reqsPorEmpresa.length}
        visiblesCount={aplicarLimiteTarjetasVisibles(reqsPorEmpresa, limiteTarjetasReq).visibles.length}
        limiteTarjetasActual={limiteTarjetasReq}
        onChangeLimiteTarjetas={setLimiteTarjetasReq}
      />

      {/* Filtro por Empresa (una o varias) */}
      <View
        style={{
          marginBottom: spacing.sm,
          padding: 8,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceAlt,
          gap: 6,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text }}>
            🏢 Filtrar por Empresa {empresaSel.length > 0 ? `(${empresaSel.length} seleccionada${empresaSel.length > 1 ? 's' : ''})` : '(Todas)'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {empresaSel.length > 0 ? (
              <TouchableOpacity
                onPress={() => setEmpresaSel([])}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: radius.pill,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.danger }}>✕ Limpiar</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={() => setEmpresasOpen((v) => !v)}
              style={{
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: radius.pill,
                backgroundColor: empresasOpen ? colors.brand : colors.surface,
                borderWidth: 1,
                borderColor: empresasOpen ? colors.brand : colors.border,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: empresasOpen ? colors.brandContrast : colors.text }}>
                {empresasOpen ? '▲ Ocultar buscador' : '🔍 Buscar / Más empresas'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          <TouchableOpacity
            onPress={() => setEmpresaSel([])}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: radius.pill,
              backgroundColor: empresaSel.length === 0 ? colors.brand : colors.surface,
              borderWidth: 1,
              borderColor: empresaSel.length === 0 ? colors.brand : colors.border,
              maxWidth: '100%',
            }}
          >
            <Text style={{ color: empresaSel.length === 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
              Todas ({reqsDelFiltroEmpresa.length})
            </Text>
          </TouchableOpacity>
          {empresaCounts.map((emp) => {
            const sel = empresaSel.includes(emp.id);
            return (
              <TouchableOpacity
                key={emp.id}
                onPress={() => toggleEmpresa(emp.id)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radius.pill,
                  backgroundColor: sel ? colors.brand : colors.surface,
                  borderWidth: 1,
                  borderColor: sel ? colors.brand : colors.border,
                  maxWidth: '100%',
                  flexShrink: 1,
                }}
              >
                <Text style={{ color: sel ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                  {sel ? '✓ ' : ''}{emp.name} ({emp.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {empresasOpen ? (
          <View style={{ gap: 6, marginTop: 4 }}>
            <TextInput
              value={empresaQ}
              onChangeText={setEmpresaQ}
              placeholder="Buscar empresa por nombre..."
              placeholderTextColor={colors.muted}
              style={[inp, { paddingVertical: 6, fontSize: 12 }]}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {companies
                .filter((c) => !empresaQ.trim() || norm(c.name).includes(norm(empresaQ)))
                .map((c) => {
                  const sel = empresaSel.includes(c.id);
                  const cnt = empresaCounts.find((x) => x.id === c.id)?.count || 0;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => toggleEmpresa(c.id)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: radius.md,
                        backgroundColor: sel ? colors.brand : colors.surface,
                        borderWidth: 1,
                        borderColor: sel ? colors.brand : colors.border,
                      }}
                    >
                      <Text style={{ color: sel ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                        {sel ? '☑ ' : '☐ '}{c.name} ({cnt})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          </View>
        ) : null}
      </View>

      {/* Filtro por estatus (estados de gestión de Compras + estados en Por Pagar / Almacén) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
        {([
          { k: 'todos', label: 'Todos', color: colors.brandText },
          { k: 'sin_proveedor', label: '🏢 Falta Proveedor', color: '#4B5563' },
          { k: 'sin_precio', label: '💲 Falta Precio', color: '#D97706' },
          { k: 'aclaratoria_solicitada', label: '⚠️ Falta Aclaratoria', color: '#EA580C' },
          { k: 'listo_por_pagar', label: '✅ Listos para Enviar a Por Pagar', color: '#2563EB' },
          { k: 'aprobado', label: '💸 En Por Pagar', color: '#7C3AED' },
          { k: 'esperando_recepcion', label: '💳 Pagados / Esperando Recepción', color: '#0D9488' },
          { k: 'recibido', label: '📦 Recibidos', color: '#16A34A' },
          { k: 'entrega_directa', label: '🚀 Entrega Directa', color: '#4F46E5' },
          { k: 'enviado_contado', label: '⚡ Enviado a Compras de Contado', color: '#0EA5E9' },
          { k: 'rechazado', label: '❌ Rechazados', color: '#DC2626' },
          { k: 'despachado', label: '📤 Despachados', color: '#0284C7' },
          { k: 'sin_factura', label: '🧾 Sin Factura', color: '#B45309' },
          { k: 'con_factura', label: '✅ Con Factura', color: '#15803D' },
        ] as const).map((f) => {
          const on = filterStatus === f.k;
          const n = conteosFiltroReq[f.k] ?? reqsPorEmpresa.filter((r) => r.status === f.k).length;
          return (
            <TouchableOpacity key={f.k} onPress={() => setFilterStatus(f.k)} style={{ borderWidth: 1.5, borderColor: f.color, backgroundColor: on ? f.color : 'transparent', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 5 }}>
              <Text style={{ color: on ? '#fff' : f.color, fontWeight: '800', fontSize: 12 }}>{f.label} ({n})</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 🔺 Filtro por Nivel de Prioridad (sincronizado con Por Pagar) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
        <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800' }}>Prioridad:</Text>
        <TouchableOpacity
          onPress={() => setFilterPrioridad('todas')}
          style={{
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: filterPrioridad === 'todas' ? colors.brand : colors.border,
            backgroundColor: filterPrioridad === 'todas' ? colors.brand : colors.surfaceAlt,
            paddingHorizontal: spacing.sm,
            paddingVertical: 4,
          }}
        >
          <Text style={{ color: filterPrioridad === 'todas' ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
            Todas ({reqsPorEmpresa.length})
          </Text>
        </TouchableOpacity>
        {PRIORIDADES_COMPRA.map((p) => {
          const on = filterPrioridad === p;
          const t = colorPrioridad(colors, p);
          const countP = reqsPorEmpresa.filter((r) => r.prioridad === p).length;
          return (
            <TouchableOpacity
              key={p}
              onPress={() => setFilterPrioridad(on ? 'todas' : p)}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1.5,
                borderColor: on ? t.border : colors.border,
                backgroundColor: on ? t.bg : colors.surfaceAlt,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: on ? t.text : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                {PRIORIDAD_COMPRA_INFO[p].label} ({countP})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Búsqueda libre (código, título, nota, solicitante, empresa, ítems) + rango de fecha. */}
      <TextInput
        value={listQuery}
        onChangeText={setListQuery}
        placeholder="🔎 Buscar: código, título, nota, solicitante, empresa, producto…"
        placeholderTextColor={colors.muted}
        style={{ ...inp, marginBottom: spacing.xs }}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Desde</Text>
          <DateField value={reqDateFrom} onChange={setReqDateFrom} placeholder="Cualquiera" maxISO={reqDateTo || undefined} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Hasta</Text>
          <DateField value={reqDateTo} onChange={setReqDateTo} placeholder="Cualquiera" minISO={reqDateFrom || undefined} />
        </View>
        {reqDateFrom || reqDateTo ? (
          <TouchableOpacity onPress={() => { setReqDateFrom(''); setReqDateTo(''); }} style={{ alignSelf: 'flex-end', paddingVertical: spacing.sm, paddingHorizontal: spacing.sm }}>
            <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>✕ Limpiar</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {(() => {
        const nq = norm(listQuery);
        const filteredReqs = reqsPorEmpresa
          .filter((r) => {
            if (filterPrioridad !== 'todas' && r.prioridad !== filterPrioridad) return false;
            if (filterStatus === 'todos') return true;
            const est =
              estadoPorReqId.get(r.id) ??
              calcularEstadoRequerimiento(
                r,
                rate,
                r.supplier_id ? suppliersById.get(r.supplier_id) : undefined,
                configAprobacion,
                cuentasPagadasSet.has(r.id),
                syncCxpPorReqId.get(r.id) ?? null,
              );
            if (filterStatus === 'sin_proveedor') return est.codigo === 'esperando_proveedor';
            if (filterStatus === 'sin_precio') return est.codigo === 'esperando_cotizacion' || (r.status === 'pendiente' && faltaPrecioDe(r));
            if (filterStatus === 'aclaratoria_solicitada') return r.status === 'aclaratoria_solicitada';
            if (filterStatus === 'listo_por_pagar') return est.codigo === 'esperando_pago';
            if (filterStatus === 'esperando_aprobacion_gg') {
              return est.codigo === 'esperando_aprobacion_gg' || Boolean(est.requiereAprobacionGG);
            }
            if (filterStatus === 'esperando_recepcion') return est.codigo === 'esperando_recepcion';
            if (filterStatus === 'aprobado') return est.codigo === 'aprobado' || est.codigo === 'esperando_aprobacion_gg';
            if (filterStatus === 'recibido') return r.status === 'recibido' && !esRequerimientoDespachado(r) && !esEntregaDirecta(r);
            if (filterStatus === 'entrega_directa') return r.status === 'recibido' && esEntregaDirecta(r);
            if (filterStatus === 'despachado') return esRequerimientoDespachado(r);
            if (filterStatus === 'enviado_contado') return est.codigo === 'enviado_contado' || r.status === 'enviado_contado';
            if (filterStatus === 'sin_factura') return extraerFactura(r) === null;
            if (filterStatus === 'con_factura') return extraerFactura(r) !== null;
            return r.status === filterStatus;
          })
          .filter((r) => !reqDateFrom || r.created_at.slice(0, 10) >= reqDateFrom)
          .filter((r) => !reqDateTo || r.created_at.slice(0, 10) <= reqDateTo)
          .filter((r) => {
            if (!nq) return true;
            const empInfo = resolverEmpresaRequerimiento(r, companies);
            const haystack = [r.code, r.title, r.note, r.requested_by_name, r.decided_by_name, companyName(r.company_id), empInfo.name, ...r.items.map((it) => it.name)]
              .filter(Boolean).join(' ');
            return norm(haystack).includes(nq);
          });
        const allSel = filteredReqs.length > 0 && filteredReqs.every((r) => reqSelIds.has(r.id));
        const selectedOrFiltered = () => reqSelIds.size ? filteredReqs.filter((r) => reqSelIds.has(r.id)) : filteredReqs;
        const toReqPdfData = (r: (typeof filteredReqs)[number]): Promise<ReqPdfData> => buildReqPdfData(r);
        const pdfMultiple = async () => {
          const base = selectedOrFiltered();
          if (base.length === 0) return;
          try {
            await exportPdf(requerimientosBulkHtml(await Promise.all(base.map(toReqPdfData))), `Requerimientos ${dmyOf(new Date().toISOString())}`);
          } catch (e: any) { toast.error('No se pudo generar el PDF: ' + (e?.message ?? e)); }
        };
        const pdfResumen = async () => {
          const base = selectedOrFiltered();
          if (base.length === 0) return;
          try {
            await exportPdf(requerimientosResumenHtml(await Promise.all(base.map(toReqPdfData))), `Resumen requerimientos ${dmyOf(new Date().toISOString())}`);
          } catch (e: any) { toast.error('No se pudo generar el resumen: ' + (e?.message ?? e)); }
        };
        return filteredReqs.length === 0 ? (
          <EmptyState title="Sin requerimientos" subtitle={filterStatus === 'todos' && empresaSel.length === 0 && !listQuery && !reqDateFrom && !reqDateTo ? 'Crea uno con ➕ Nuevo para pasárselo al jefe.' : 'Ningún requerimiento coincide con el filtro/búsqueda.'} />
        ) : (
          <>
            {/* Selección para el PDF por lote: "Seleccionar todos" marca los VISIBLES (ya
              filtrados/buscados); el botón exporta solo los marcados, o todos los
              filtrados si no hay ninguno marcado. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm, flexWrap: 'wrap', gap: spacing.xs }}>
              <TouchableOpacity onPress={() => setReqSelIds(allSel ? new Set() : new Set(filteredReqs.map((r) => r.id)))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: allSel ? colors.brand : colors.border, backgroundColor: allSel ? colors.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {allSel ? <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                </View>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Seleccionar todos ({filteredReqs.length})</Text>
              </TouchableOpacity>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs }}>
                <FiltrosAnalistaSolicitanteBar
          listaBase={reqsPorEmpresaBase}
          analistaSel={reqAnalistaSel}
          onChangeAnalista={setReqAnalistaSel}
          solicitanteSel={reqSolicitanteSel}
          onChangeSolicitante={setReqSolicitanteSel}
        />
        <ComprasViewToggle value={modoVista} onChange={setModoVista} />
                <TouchableOpacity onPress={pdfResumen} style={{ backgroundColor: colors.surfaceAlt ?? colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>📄 Resumen{reqSelIds.size ? ` (${reqSelIds.size})` : ` (${filteredReqs.length})`}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={pdfMultiple} style={{ backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>📥 PDF{reqSelIds.size ? ` (${reqSelIds.size})` : ` (${filteredReqs.length})`}</Text>
                </TouchableOpacity>
              </View>
            </View>
            {/* ENVIAR EN LOTE A POR PAGAR: aparece cuando hay ≥1 requerimiento
              PENDIENTE marcado; los envía todos a 💸 Por Pagar de un solo click. */}
            {canWrite && (() => {
              const nPend = filteredReqs.filter((r) => reqSelIds.has(r.id) && r.status === 'pendiente').length;
              if (!nPend) return null;
              return (
                <TouchableOpacity onPress={aprobarLote} style={{ backgroundColor: colors.infoSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.brandContrast ?? '#fff', fontWeight: '900', fontSize: 14 }}>💸 Enviar en lote a Por Pagar ({nPend})</Text>
                </TouchableOpacity>
              );
            })()}
            {(() => {
              const reqsVisibles = aplicarLimiteTarjetasVisibles(filteredReqs, limiteTarjetasReq).visibles;
              const itemsVistaReq: OrdenVistaItem<(typeof filteredReqs)[number]>[] =
                modoVista === 'actual'
                  ? []
                  : reqsVisibles.map((r) => {
                      const provGeneral = r.supplier_id ? suppliersById.get(r.supplier_id) : undefined;
                      const estDin =
                        estadoPorReqId.get(r.id) ??
                        calcularEstadoRequerimiento(r, rate, provGeneral, configAprobacion, cuentasPagadasSet.has(r.id), syncCxpPorReqId.get(r.id) ?? null);
                      const empInfo = resolverEmpresaRequerimiento(r, companies);
                      const maqTexto = extraerDestinoDeRequerimiento(r, machines, null) || null;
                      const urg = esOrdenUrgente({ prioridad: (r as any).prioridad, urgency: (r as any).urgency });
                      const fechaIso = r.created_at || '';
                      const fechaCorta = fechaIso ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '—';
                      const totalUsd = Number(estDin.totalUSD) || 0;
                      return {
                        id: r.id,
                        origen: 'requerimientos',
                        codigo: r.code ?? 'REQ',
                        titulo: r.title || (Array.isArray(r.items) && r.items[0]?.name) || `${r.items?.length ?? 0} ítem(s)`,
                        empresaNombre: empInfo.name,
                        solicitanteNombre: (r as any).solicitante_nombre || r.requested_by_name || '',
                        proveedorNombre: provGeneral?.name || estDin.proveedoresNombres.join(', ') || '',
                        maquinariaTexto: maqTexto,
                        itemsCount: r.items?.length || 0,
                        estadoCodigo: estDin.codigo,
                        estadoLabel: estDin.short || estDin.label,
                        estadoTono: tonoDeEstadoReq(estDin.codigo),
                        columnaId: resolverColumnaRequerimiento({ estadoCodigo: estDin.codigo, status: r.status }),
                        montoUsd: totalUsd,
                        saldoUsd: totalUsd,
                        monedaBadge: null,
                        montoBsTexto: null,
                        prioridad: (r as any).prioridad ?? null,
                        esUrgente: urg.esUrgente,
                        motivoUrgencia: urg.motivoUrgencia,
                        fechaIso,
                        fechaCorta,
                        raw: r,
                      };
                    });
              const renderTarjetaReq = (r: (typeof filteredReqs)[number], forzarExpandida = false) => {
                const rSel = reqSelIds.has(r.id);
                return (
                  <View key={r.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs }}>
                    {!forzarExpandida ? (
                      <TouchableOpacity onPress={() => toggleReqSel(r.id)} style={{ paddingTop: spacing.md }}>
                        <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: rSel ? colors.brand : colors.border, backgroundColor: rSel ? colors.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          {rSel ? <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                        </View>
                      </TouchableOpacity>
                    ) : null}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      {(() => {
                        const provGeneral = r.supplier_id ? suppliersById.get(r.supplier_id) : undefined;
                        const syncCxpCard = syncCxpPorReqId.get(r.id) ?? null;
                        const estDinamico =
                          estadoPorReqId.get(r.id) ??
                          calcularEstadoRequerimiento(r, rate, provGeneral, configAprobacion, cuentasPagadasSet.has(r.id), syncCxpCard);
                        const tUsd = estDinamico.totalUSD;
                        const faltaPrecio = !estDinamico.tieneCotizacionCompleta;
                        const cotsReqCard = getReqCotizaciones(r);
                        const puedeEditarCotReq = puedeGestionarCotizacionesReq(r);
                        return (
                          <ExpandableCard
                            key={r.id}
                            defaultOpen={forzarExpandida}
                            summary={
                            <View>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
                                <View style={{ flex: 1, minWidth: 150 }}>
                                  <Text style={{ fontWeight: '800', fontSize: 14, color: colors.text }} numberOfLines={1}>{r.code ?? 'REQ'} · {r.title || `${r.items.length} ítem(s)`}</Text>
                                  {/* Productos a solicitar visibles de una vez en la tarjeta */}
                                  {Array.isArray(r.items) && r.items.length > 0 ? (
                                    <View style={{ marginTop: 2 }}>
                                      <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }} numberOfLines={2}>
                                        📦{' '}
                                        {r.items
                                          .map((it) => `${it.name} (${Number(it.qty) || 1} ${it.unit || 'und'})`)
                                          .join(' · ')}
                                      </Text>
                                    </View>
                                  ) : null}
                                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>{dmyOf(r.created_at)}{companyName(r.company_id) ? ` · 🏢 ${companyName(r.company_id)}` : ''}{r.requested_by_name ? ` · ${r.requested_by_name}` : ''}{r.responsable_nombre ? ` · 📦 Resp.: ${r.responsable_nombre}` : ''}</Text>
                                  {r.empresa_pagadora_nombre ? (
                                    <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700', marginTop: 1 }}>💳 Pagadora: {r.empresa_pagadora_nombre}</Text>
                                  ) : null}
                                  {(() => {
                                    const destConPlaca = extraerDestinoDeRequerimiento(r, machines, null);
                                    const envInfo = extraerEnvioCxp(r.observaciones);
                                    const enviadoPorTxt = envInfo?.enviadoPor || (r.status === 'aprobado' ? r.decided_by_name : null);
                                    const enviadoAtTxt = envInfo?.fecha || (r.status === 'aprobado' ? r.decided_at : null);
                                    return (
                                      <View style={{ marginTop: 3, gap: 1 }}>
                                        <Text style={{ color: colors.text, fontSize: 11.5 }}>
                                          🙋 <Text style={{ fontWeight: '700' }}>Solicitante (quien pide):</Text>{' '}
                                          <Text style={{ color: colors.brandText, fontWeight: '800' }}>
                                            {r.solicitante_nombre || r.requested_by_name || 'Personal de Campo'}
                                          </Text>
                                          {r.requested_by_name && r.solicitante_nombre && r.requested_by_name !== r.solicitante_nombre ? (
                                            <Text style={{ color: colors.muted, fontSize: 11 }}> (registró en sistema: {r.requested_by_name})</Text>
                                          ) : null}
                                          <Text style={{ color: colors.muted, fontSize: 11 }}> · 🕒 {fmtFechaHora(r.created_at)}</Text>
                                        </Text>
                                        {(() => {
                                          const tEnt = extraerTiempoEntrega(r.observaciones);
                                          const destDet = extraerDestinoCompra(r.observaciones);
                                          const respComp = extraerResponsableCompras(r.observaciones);
                                          if (!tEnt && !destDet && !respComp) return null;
                                          return (
                                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                                              {tEnt ? (
                                                <View style={{ backgroundColor: tEnt.bg, paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: radius.sm }}>
                                                  <Text style={{ color: tEnt.text, fontSize: 10.5, fontWeight: '900' }}>
                                                    Tiempo requerido: {tEnt.label}
                                                  </Text>
                                                </View>
                                              ) : null}
                                              {respComp ? (
                                                <View style={{ backgroundColor: '#EDE9FE', paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: radius.sm }}>
                                                  <Text style={{ color: '#5B21B6', fontSize: 10.5, fontWeight: '800' }}>
                                                    {esJefaComprasNombre(respComp) ? '👑' : '🛒'} Compras ({esJefaComprasNombre(respComp) ? 'Jefa' : 'Analista'}): {respComp}
                                                  </Text>
                                                </View>
                                              ) : null}
                                              {destDet?.paraQuien ? (
                                                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
                                                  👤 Para: {destDet.paraQuien}
                                                </Text>
                                              ) : null}
                                            </View>
                                          );
                                        })()}
                                        {destConPlaca || r.area ? (
                                          <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                                            {destConPlaca ? (
                                              <>
                                                🚜 <Text style={{ fontWeight: '700', color: colors.text }}>Para / Destino:</Text>{' '}
                                                <Text style={{ fontWeight: '800', color: colors.brandText }}>{destConPlaca}</Text>
                                              </>
                                            ) : null}
                                            {r.area ? `  📍 Área: ${r.area}` : ''}
                                          </Text>
                                        ) : null}
                                        {enviadoPorTxt && enviadoAtTxt ? (
                                          <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '700' }}>
                                            📤 Enviado a Por Pagar por {enviadoPorTxt} · 🕒 {fmtFechaHora(enviadoAtTxt)}
                                          </Text>
                                        ) : null}
                                        {(() => {
                                          const despSum = extraerDespacho(r);
                                          if (despSum.estado !== 'retirado') return null;
                                          return (
                                            <Text style={{ color: '#0284C7', fontSize: 11.5, fontWeight: '800', marginTop: 1 }}>
                                              📤 Despachado de almacén a: {despSum.retiradoPor || 'Personal'}
                                              {despSum.fecha ? ` · 🕒 ${dmyOf(despSum.fecha)}` : ''}
                                              {despSum.maquinariaCodigo ? ` · 🚜 ${despSum.maquinariaCodigo} · Placa: ${despSum.maquinariaPlaca || 'Sin placa'}` : ''}
                                            </Text>
                                          );
                                        })()}
                                      </View>
                                    );
                                  })()}
                                </View>
                                <View style={{ alignItems: 'flex-end', gap: 4, flexShrink: 1, maxWidth: 260 }}>
                                  {(canReceive || canWrite) ? (
                                    <TouchableOpacity onPress={(e) => { e.stopPropagation?.(); setStatusPickerId((id) => (id === r.id ? null : r.id)); }}>
                                      <Pill label={`${estDinamico.label} ${statusPickerId === r.id ? '▴' : '▾'}`} color={estDinamico.color} />
                                    </TouchableOpacity>
                                  ) : (
                                    <Pill label={estDinamico.label} color={estDinamico.color} />
                                  )}
                                    {faltaPrecio && estDinamico.codigo !== 'esperando_cotizacion' ? <Pill label="💲 Falta Precio" color={colors.danger} /> : null}
                                    {!extraerFactura(r) ? <Pill label="🧾 Sin Factura" color="#B45309" /> : <Pill label="✅ Con Factura" color="#15803D" />}
                                    <PillEstadoCotizaciones
                                      cotizaciones={cotsReqCard}
                                      rateBcv={rate || 0}
                                      onPress={() => abrirCotizaciones(r)}
                                    />
                                    {(() => {
                                      const islrReqPill = leerIslrDeNota(r.observaciones);
                                      return islrReqPill ? <Pill label={`🧾 Servicio · ISLR ${islrReqPill.pct}%`} color="#B45309" /> : null;
                                    })()}
                                  {esPrioridadCompra(r.prioridad) ? <Pill label={`Prioridad ${PRIORIDAD_COMPRA_INFO[r.prioridad].label}`} color={colorPrioridad(colors, r.prioridad).text} /> : null}
                                  {r.status === 'pendiente' && estDinamico.codigo === 'esperando_pago' && (canWrite || puedeAprobarRequerimientos || isAdmin) ? (
                                    <TouchableOpacity
                                      onPress={(e) => { e.stopPropagation?.(); decidir(r, 'aprobado'); }}
                                      style={{ backgroundColor: '#2563EB', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4, marginTop: 2 }}
                                    >
                                      <Text style={{ color: '#fff', fontWeight: '900', fontSize: 11 }}>💸 Enviar a Por Pagar</Text>
                                    </TouchableOpacity>
                                  ) : null}
                                </View>
                              </View>

                              {/* Badge de Compra Consolidada Multi-Proveedor */}
                              {estDinamico.esMultiProveedor ? (
                                <View style={{ alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, maxWidth: '100%', flexShrink: 1 }}>
                                  <Text style={{ color: '#1D4ED8', fontWeight: '800', fontSize: 11, flexShrink: 1 }}>
                                    🏢 Compra Consolidada Multi-Proveedor ({estDinamico.proveedoresNombres.join(', ')})
                                  </Text>
                                </View>
                              ) : null}

                              {/* Indicador de Estado en 💸 Por Pagar (Esperando Aprobación / Esperando Pago / Pagado) */}
                              {estDinamico.codigo === 'esperando_recepcion' ? (
                                <View style={{ alignSelf: 'stretch', marginTop: 5, backgroundColor: '#ECFDF5', borderColor: '#10B981', borderWidth: 1.5, borderRadius: radius.md, padding: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                                  <Text style={{ color: '#065F46', fontWeight: '900', fontSize: 12 }}>
                                    ✅ PAGADO EN POR PAGAR · 📦 Esperando Recepción en Almacén
                                  </Text>
                                  <Text style={{ color: '#047857', fontWeight: '800', fontSize: 11.5 }}>
                                    {usd(tUsd)}
                                  </Text>
                                </View>
                              ) : estDinamico.requiereAprobacionGG ? (
                                <View style={{ alignSelf: 'stretch', marginTop: 5, backgroundColor: '#FAF5FF', borderColor: '#8B5CF6', borderWidth: 1.5, borderRadius: radius.md, padding: spacing.sm, gap: 4 }}>
                                  <Text style={{ color: '#6D28D9', fontWeight: '900', fontSize: 12 }}>
                                    💸 En Por Pagar · 👔 Esperando Aprobación de {estDinamico.aprobadoresNombres?.join(' / ') || 'Gerente General'}{tUsd >= 1000 ? ' · 💰 Pago > $1,000 USD' : ''}
                                  </Text>
                                  <Text style={{ color: '#7C3AED', fontSize: 11 }}>
                                    Monto total: {usd(tUsd)}. La autorización del pago se realiza directamente desde la pestaña 💸 Por Pagar.
                                  </Text>
                                </View>
                              ) : (r.status === 'aprobado' || estDinamico.codigo === 'aprobado') ? (
                                <View style={{ alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#ECFDF5', borderColor: '#10B981', borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, maxWidth: '100%', flexShrink: 1 }}>
                                  <Text style={{ color: '#047857', fontWeight: '800', fontSize: 11, flexShrink: 1 }}>
                                    ⏳ En Por Pagar · Esperando Pago{(syncCxpCard?.aprobacionCxp?.aprobadoPor || extraerAprobacionCxp(r.observaciones)?.aprobadoPor) ? ` (Autorizado por ${syncCxpCard?.aprobacionCxp?.aprobadoPor || extraerAprobacionCxp(r.observaciones)?.aprobadoPor})` : ''}
                                  </Text>
                                </View>
                              ) : null}

                              {(() => {
                                const justifReq = limpiarBoilerplateNotaSolicitud(r.note);
                                if (!justifReq) return null;
                                return (
                                  <View style={{ marginTop: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderLeftWidth: 3.5, borderLeftColor: '#2563EB', gap: 2 }}>
                                    <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '900' }}>
                                      📝 Motivo / Justificación:
                                    </Text>
                                    <Text selectable style={{ color: colors.text, fontSize: 12, lineHeight: 17 }}>
                                      {justifReq}
                                    </Text>
                                  </View>
                                );
                              })()}

                              {(() => {
                                const condReq = extraerCondicionesPago(r.observaciones);
                                if (!condReq) return null;
                                return (
                                  <View style={{ marginTop: 6, paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderLeftWidth: 3, borderLeftColor: colors.brand }}>
                                    <Text style={{ color: colors.text, fontSize: 11.5 }}>
                                      <Text style={{ color: colors.infoSoftText, fontWeight: '800' }}>💳 Condiciones de pago: </Text>
                                      <Text style={{ fontWeight: '700' }}>{condReq}</Text>
                                    </Text>
                                  </View>
                                );
                              })()}

                              {r.status === 'aclaratoria_solicitada' && r.aclaratoria_motivo ? (
                                <View style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B', borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.xs }}>
                                  <Text style={{ color: '#92400E', fontWeight: '800', fontSize: 12 }}>⚠️ Aclaratoria Técnica Solicitada por Compras</Text>
                                  <Text style={{ color: '#B45309', fontSize: 12, marginTop: 2 }}>{r.aclaratoria_motivo}</Text>
                                  {r.aclaratoria_solicitada_por ? (
                                    <Text style={{ color: '#92400E', fontSize: 10, marginTop: 2 }}>Solicitado por: {r.aclaratoria_solicitada_por}{r.aclaratoria_fecha_solicitud ? ` (${dmyOf(r.aclaratoria_fecha_solicitud)})` : ''}</Text>
                                  ) : null}
                                </View>
                              ) : null}

                              {r.aclaratoria_respuesta ? (
                                <View style={{ backgroundColor: '#ECFDF5', borderColor: '#10B981', borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.xs }}>
                                  <Text style={{ color: '#065F46', fontWeight: '800', fontSize: 12 }}>💬 Respuesta Técnica Registrada</Text>
                                  <Text style={{ color: '#047857', fontSize: 12, marginTop: 2 }}>{r.aclaratoria_respuesta}</Text>
                                  {r.aclaratoria_fecha_respuesta ? (
                                    <Text style={{ color: '#065F46', fontSize: 10, marginTop: 2 }}>Respondido: {dmyOf(r.aclaratoria_fecha_respuesta)}</Text>
                                  ) : null}
                                </View>
                              ) : null}

                              {/* Cambiar estado A MANO, tocando el badge de arriba — sincronizado con 💸 Por Pagar. */}
                              {(canReceive || canWrite) && statusPickerId === r.id ? (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: spacing.xs, justifyContent: 'flex-end' }}>
                                  <Text style={{ color: colors.muted, fontSize: 11 }}>Cambiar a:</Text>
                                  {(['pendiente', 'aclaratoria_solicitada', 'aprobado', 'esperando_recepcion', 'rechazado', 'recibido'] as const)
                                    .filter((s) => {
                                      if (s === 'aprobado') return estDinamico.codigo !== 'aprobado';
                                      if (s === 'esperando_recepcion') return estDinamico.codigo !== 'esperando_recepcion';
                                      if (s === 'aclaratoria_solicitada') return estDinamico.codigo !== 'aclaratoria_solicitada';
                                      if (s === 'rechazado') return estDinamico.codigo !== 'rechazado';
                                      if (s === 'recibido') return estDinamico.codigo !== 'recibido';
                                      if (s === 'pendiente') {
                                        return !(
                                          r.status === 'pendiente' &&
                                          estDinamico.codigo !== 'esperando_recepcion' &&
                                          estDinamico.codigo !== 'aprobado' &&
                                          estDinamico.codigo !== 'esperando_aprobacion_gg'
                                        );
                                      }
                                      return s !== r.status;
                                    })
                                    .map((s) => (
                                      <TouchableOpacity key={s} onPress={(e) => { e.stopPropagation?.(); cambiarEstadoManual(r, s); }} style={{ backgroundColor: s === 'aprobado' ? '#ECFDF5' : colors.surfaceAlt, borderWidth: 1, borderColor: s === 'aprobado' ? '#10B981' : colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                                        <Text style={{ color: s === 'aprobado' ? '#047857' : colors.text, fontWeight: s === 'aprobado' ? '800' : '700', fontSize: 11 }}>{REQ_STATUS[s]?.short || s}</Text>
                                      </TouchableOpacity>
                                    ))}
                                  {!esRequerimientoDespachado(r) ? (
                                    <TouchableOpacity
                                      onPress={(e) => {
                                        e.stopPropagation?.();
                                        setStatusPickerId(null);
                                        abrirDespachoModal(r);
                                      }}
                                      style={{ backgroundColor: '#E0F2FE', borderWidth: 1, borderColor: '#0284C7', borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                                    >
                                      <Text style={{ color: '#0369A1', fontWeight: '800', fontSize: 11 }}>📤 Despachado</Text>
                                    </TouchableOpacity>
                                  ) : null}
                                </View>
                              ) : null}
                            </View>
                          }
                          detail={() => (
                            <View>
                              {r.items.map((it, i) => {
                                const q = Number(it.qty) || 1;
                                const pUsdVal = it.price_usd != null ? it.price_usd : (it.currency === 'USD' ? Number(it.est_price) || 0 : usdFromBs(Number(it.est_price) || 0, rate || 0));
                                const pBsVal = it.price_bs != null ? it.price_bs : (it.currency === 'VES' ? Number(it.est_price) || 0 : (rate && rate > 0 ? Math.round(pUsdVal * rate * 100) / 100 : 0));
                                const totUsdVal = it.modo_precio === 'total' && Number(it.total_usd) > 0 ? Number(it.total_usd) : pUsdVal * q;
                                const totBsVal = it.modo_precio === 'total' && Number(it.total_bs) > 0 ? Number(it.total_bs) : pBsVal * q;
                                const cots = Array.isArray(it.cotizaciones) ? it.cotizaciones : [];
                                return (
                                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, paddingVertical: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                                    <View style={{ flex: 1 }}>
                                      {/* 🔢 Número de renglón */}
                                      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                                        <Text style={{ color: colors.muted }}>{i + 1}. </Text>{it.name} {it.product_id ? '' : <Text style={{ color: colors.success, fontSize: 11 }}>· NUEVO</Text>}
                                        {it.exento ? <Text style={{ color: '#0284C7', fontSize: 11, fontWeight: '800' }}> · 🛡️ EXENTO DE IVA</Text> : null}
                                      </Text>
                                      {it.note ? <Text style={{ color: colors.brandText, fontSize: 11, fontStyle: 'italic', marginTop: 1 }}>📐 {it.note}</Text> : null}
                                      {it.supplier_name ? (
                                        <Text style={{ color: '#2563EB', fontSize: 11, fontWeight: '700', marginTop: 1 }}>🏢 Proveedor del ítem: {it.supplier_name}</Text>
                                      ) : null}
                                      {cots.length > 0 ? (
                                        <Text style={{ color: '#7E22CE', fontSize: 11, fontWeight: '700', marginTop: 1 }}>📋 {cots.length} presupuesto(s) alternativo(s) evaluado(s)</Text>
                                      ) : null}
                                      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
                                        {qtyFmt(it.qty)} {it.unit || ''} · {usd(pUsdVal)}{pBsVal > 0 ? ` / ${fmtBs(pBsVal)}` : ''} c/u
                                        {q !== 1 || it.modo_precio === 'total'
                                          ? `  ➜  Total: ${usd(totUsdVal)}${totBsVal > 0 ? ` / ${fmtBs(totBsVal)}` : ''}${it.modo_precio === 'total' ? ' (📦 Precio Total)' : ''}`
                                          : ''}
                                      </Text>
                                    </View>
                                    {(() => {
                                      const fotoItemUrl = resolverFotoReferenciaItem(it, r);
                                      if (!fotoItemUrl) return null;
                                      return (
                                        <TouchableOpacity
                                          onPress={() => abrirVisorFactura(fotoItemUrl, 'image', `📷 ${it.name || r.code || 'Foto de referencia'}`)}
                                          style={{ alignItems: 'center', gap: 3 }}
                                          activeOpacity={0.75}
                                        >
                                          <Image
                                            source={{ uri: fotoItemUrl }}
                                            style={{ width: 46, height: 46, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand }}
                                          />
                                          <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 }}>
                                            <Text style={{ color: colors.brandText, fontSize: 9.5, fontWeight: '800' }}>🔍 Ver foto</Text>
                                          </View>
                                        </TouchableOpacity>
                                      );
                                    })()}
                                  </View>
                                );
                              })}
                              {(() => {
                                const lineTotalUsd = (it: RequirementLine) => {
                                  if (it.modo_precio === 'total' && Number(it.total_usd) > 0) return Number(it.total_usd);
                                  const pU = it.price_usd != null ? Number(it.price_usd) : (it.currency === 'USD' ? Number(it.est_price) || 0 : usdFromBs(Number(it.est_price) || 0, rate || 0));
                                  return pU * (Number(it.qty) || 0);
                                };
                                const subUsd = r.items.reduce((s, it) => s + lineTotalUsd(it), 0);
                                const baseUsd = r.items.reduce((s, it) => s + (it.exento ? 0 : lineTotalUsd(it)), 0);
                                const exentoUsd = subUsd - baseUsd;
                                const alic = r.iva_alicuota != null ? Number(r.iva_alicuota) : resolverAlicuotaIvaRequerimiento(r);
                                const ivaUsd = Math.round(baseUsd * (alic / 100) * 100) / 100;
                                const totalConIvaUsd = alic > 0 ? Math.round((subUsd + ivaUsd) * 100) / 100 : tUsd;

                                return (
                                  <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                                    {alic > 0 || exentoUsd > 0 ? (
                                      <View style={{ marginBottom: 4, gap: 2 }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                          <Text style={{ color: colors.muted, fontSize: 11 }}>Subtotal:</Text>
                                          <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{usd(subUsd)}</Text>
                                        </View>
                                        {exentoUsd > 0 ? (
                                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                            <Text style={{ color: '#0369A1', fontSize: 11 }}>Exento de IVA:</Text>
                                            <Text style={{ color: '#0369A1', fontSize: 11, fontWeight: '700' }}>{usd(exentoUsd)}</Text>
                                          </View>
                                        ) : null}
                                        {alic > 0 ? (
                                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                            <Text style={{ color: colors.muted, fontSize: 11 }}>IVA ({alic}%):</Text>
                                            <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{usd(ivaUsd)}</Text>
                                          </View>
                                        ) : null}
                                      </View>
                                    ) : null}
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                      <Text style={{ color: colors.text, fontWeight: '900' }}>TOTAL ESTIMADO</Text>
                                      <Text style={{ color: colors.brandText, fontWeight: '900' }}>
                                        {usd(totalConIvaUsd)}{(() => {
                                          // 02-nov-2026: los Bs que escribió la persona, no US$ redondeado × tasa de hoy.
                                          const { totalBs } = calcularTotalesReqBs(r.items, rate, alic);
                                          return totalBs > 0 ? ` · ${fmtBs(totalBs)}` : '';
                                        })()}
                                      </Text>
                                    </View>
                                    {(() => {
                                      const { totalBs: totBsIslr } = calcularTotalesReqBs(r.items, rate, alic);
                                      const desgIslrReq = resolverDesgloseIslrCuenta({
                                        nota: r.observaciones,
                                        montoCuentaUsd: totalConIvaUsd,
                                        alicuotaIva: alic,
                                        tasaBs: rate,
                                        totalBs: totBsIslr > 0 ? totBsIslr : null,
                                      });
                                      return desgIslrReq ? <IslrDesgloseCard desglose={desgIslrReq} compact /> : null;
                                    })()}
                                    {/* 📋 02-nov-2026: plan de pago (pagos mixtos) definido por la analista */}
                                    {PLAN_PAGO_ACTIVO ? (() => {
                                      const plan = normalizarPlan((r as any).plan_pago);
                                      const cta: any = (cuentasData || []).find((c: any) => c.inventory_requirement_id === r.id);
                                      const ctaPropio = !!normalizarPlan(cta?.plan_pago);
                                      if (!plan && !canWrite) return null;
                                      const advPlan = plan ? advertenciaPlanGuardado(plan.partes, rate) : null;
                                      return (
                                        <View style={{ marginTop: spacing.xs, padding: spacing.xs, borderRadius: radius.sm, borderWidth: 1, borderColor: advPlan ? '#F59E0B' : colors.border, gap: 2 }}>
                                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>📋 Plan de pago</Text>
                                            {canWrite ? (
                                              <TouchableOpacity onPress={() => setPlanReq({ req: r, totalUsd: totalConIvaUsd, alic })}>
                                                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{plan ? '✏️ Editar' : '+ Definir cómo se paga'}</Text>
                                              </TouchableOpacity>
                                            ) : null}
                                          </View>
                                          {plan ? plan.partes.map((p, i) => (
                                            <Text key={p.id} style={{ color: colors.text, fontSize: 11.5 }}>{i + 1}) {lineaParte(p, alic)}</Text>
                                          )) : (
                                            <Text style={{ color: colors.muted, fontSize: 11 }}>Sin plan: se paga todo junto.</Text>
                                          )}
                                          {advPlan ? (
                                            <View style={{ marginTop: 2, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#F59E0B', borderRadius: radius.sm, paddingVertical: 4, paddingHorizontal: 8 }}>
                                              <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>
                                                ⚠️ {advPlan}
                                              </Text>
                                            </View>
                                          ) : null}
                                          {ctaPropio ? (
                                            <Text style={{ color: colors.muted, fontSize: 11, fontStyle: 'italic' }}>Por Pagar ya tiene su propio plan para esta cuenta: manda el de Por Pagar.</Text>
                                          ) : null}
                                        </View>
                                      );
                                    })() : null}
                                  </View>
                                );
                              })()}
                              {r.status === 'aprobado' && r.decided_by_name ? <Text style={{ color: colors.infoSoftText, fontSize: 11, marginTop: 2 }}>Aprobado por {r.decided_by_name}</Text> : null}
                              {r.status === 'rechazado' && r.decided_by_name ? <Text style={{ color: colors.danger, fontSize: 11, marginTop: 2 }}>Rechazado por {r.decided_by_name}</Text> : null}
                              {r.motorizado_nombre ? <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>🏍️ Motorizado responsable: {r.motorizado_nombre}</Text> : null}

                              {/* ⚖️ Cuadro Comparativo de Cotizaciones Evaluadas (2+ ofertas recomendadas, no bloqueante) */}
                              <ComparativaCotizacionesBox
                                cotizaciones={cotsReqCard}
                                rateBcv={rate || 0}
                                canManage={puedeEditarCotReq}
                                canSelectWinner={puedeEditarCotReq}
                                onOpenModal={() => abrirCotizaciones(r)}
                                onSelectWinner={async (ganadora, todas) => {
                                  await guardarCotizacionesEnReq(r, todas, ganadora);
                                  toast.success(`Oferta de "${ganadora.supplier_name}" elegida y sincronizada.`);
                                }}
                                onOpenFile={(url, label) => {
                                  const esPdf = /\.pdf($|\?|#)/i.test(url);
                                  abrirVisorFactura(url, esPdf ? 'pdf' : 'image', label || 'Cotización adjunta');
                                }}
                              />

                              {/* 📜 Línea de tiempo / Histórico de movimientos del Requerimiento */}
                              {(() => {
                                const ctaVinc = cuentaPorReqId.get(r.id) ?? null;
                                const evs = construirTimelineExpediente({
                                  req: r,
                                  cuenta: ctaVinc,
                                  companies,
                                  suppliers,
                                  machines,
                                  usuariosMap: usuariosMapReq,
                                  auditLogs: [
                                    ...(logsPorRowIdReq.get(r.id) || []),
                                    ...(ctaVinc ? logsPorRowIdReq.get(ctaVinc.id) || [] : []),
                                  ],
                                });
                                return (
                                  <TimelineExpedienteBox
                                    eventos={evs}
                                    onOpen={() => void asegurarAuditLogsReq([r.id, ctaVinc?.id], r.id)}
                                    cargandoExtra={cargandoAuditReqKey === r.id}
                                  />
                                );
                              })()}

                              {/* 🔺 Selector rápido de Prioridad directo en la tarjeta (sincronizado con Por Pagar) */}
                              {canWrite || esPrioridadCompra(r.prioridad) ? (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
                                  <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800' }}>Prioridad:</Text>
                                  {PRIORIDADES_COMPRA.filter((p) => canWrite || r.prioridad === p).map((p) => {
                                    const on = r.prioridad === p;
                                    const t = colorPrioridad(colors, p);
                                    return (
                                      <TouchableOpacity
                                        key={p}
                                        disabled={!canWrite}
                                        onPress={() => ponerPrioridadReq(r, on ? null : p)}
                                        style={{
                                          borderRadius: radius.pill,
                                          borderWidth: 1,
                                          borderColor: on ? t.border : colors.border,
                                          backgroundColor: on ? t.bg : colors.surfaceAlt,
                                          paddingHorizontal: spacing.sm,
                                          paddingVertical: 3,
                                        }}
                                      >
                                        <Text style={{ color: on ? t.text : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                                          {PRIORIDAD_COMPRA_INFO[p].label}
                                        </Text>
                                      </TouchableOpacity>
                                    );
                                  })}
                                  {canWrite && esPrioridadCompra(r.prioridad) ? (
                                    <TouchableOpacity onPress={() => ponerPrioridadReq(r, null)} style={{ paddingHorizontal: spacing.xs, paddingVertical: 3 }}>
                                      <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 11.5 }}>Quitar ✕</Text>
                                    </TouchableOpacity>
                                  ) : null}
                                </View>
                              ) : null}
                              {(() => {
                                const fmts = extraerFormatosAdjuntos(r);
                                if (fmts.length === 0) return null;
                                return (
                                  <Text style={{ color: colors.brandText, fontSize: 11, marginTop: 2, fontWeight: '700' }}>
                                    📎 {fmts.length === 1 ? `Formato adjunto (${fmts[0].kind === 'pdf' ? 'PDF' : 'imagen'})` : `${fmts.length} formatos adjuntos`}
                                  </Text>
                                );
                              })()}

                              {/* 🏬 Ficha de Proveedor Propuesto por el Solicitante (si existe) */}
                              {(() => {
                                const provSug = extraerProveedorSugerido(r.observaciones);
                                if (!provSug) return null;
                                return (
                                  <View
                                    style={{
                                      marginTop: spacing.xs,
                                      backgroundColor: '#FEF3C7',
                                      borderWidth: 1.5,
                                      borderColor: '#F59E0B',
                                      borderRadius: radius.md,
                                      padding: spacing.sm,
                                      gap: 4,
                                    }}
                                  >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 16 }}>🏬</Text>
                                        <Text style={{ color: '#92400E', fontWeight: '900', fontSize: 12.5 }}>
                                          PROVEEDOR PROPUESTO POR EL SOLICITANTE
                                        </Text>
                                      </View>
                                      <View style={{ flexDirection: 'row', gap: 4 }}>
                                        {provSug.telefono ? (
                                          <>
                                            <TouchableOpacity
                                              onPress={() => Linking.openURL(`tel:${provSug.telefono.replace(/\s+/g, '')}`)}
                                              style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D97706', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.sm }}
                                            >
                                              <Text style={{ color: '#B45309', fontSize: 11, fontWeight: '800' }}>📞 Llamar</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                              onPress={() => {
                                                const clean = provSug.telefono.replace(/\D/g, '');
                                                const wa = clean.startsWith('58') ? clean : clean.startsWith('0') ? '58' + clean.slice(1) : clean;
                                                Linking.openURL(`https://wa.me/${wa}`);
                                              }}
                                              style={{ backgroundColor: '#059669', paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.sm }}
                                            >
                                              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>💬 WhatsApp</Text>
                                            </TouchableOpacity>
                                          </>
                                        ) : null}
                                      </View>
                                    </View>

                                    {provSug.nombre ? (
                                      <Text style={{ color: '#78350F', fontSize: 12.5 }}>
                                        🏢 <Text style={{ fontWeight: '800' }}>Nombre / Tienda:</Text> {provSug.nombre}
                                      </Text>
                                    ) : null}
                                    {provSug.telefono ? (
                                      <Text style={{ color: '#78350F', fontSize: 12 }}>
                                        📞 <Text style={{ fontWeight: '800' }}>Teléfono:</Text> {provSug.telefono}
                                      </Text>
                                    ) : null}
                                    {provSug.direccion ? (
                                      <Text style={{ color: '#78350F', fontSize: 12 }}>
                                        📍 <Text style={{ fontWeight: '800' }}>Dirección / Ubicación:</Text> {provSug.direccion}
                                      </Text>
                                    ) : null}
                                  </View>
                                );
                              })()}

                              {r.supplier_id ? (() => {
                                const s = suppliers.find((sup) => sup.id === r.supplier_id);
                                if (!s) return null;
                                const hasBank = !!(s.bank_name || s.account_number);
                                const hasPm = !!s.pago_movil_phone;
                                const hasBin = !!s.binance_id;
                                return (
                                  <View style={{ marginTop: spacing.xs, padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>Proveedor General: {s.name}</Text>
                                    {hasBank || hasPm || hasBin || !!extraerCapturaPago(s) ? (
                                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 2 }}>
                                        {hasBank ? <Text style={{ fontSize: 10, color: colors.muted }}>🏦 {s.bank_name} ({s.account_number?.slice(-4) || '—'})</Text> : null}
                                        {hasPm ? <Text style={{ fontSize: 10, color: colors.muted }}>📱 PM: {s.pago_movil_phone}</Text> : null}
                                        {hasBin ? <Text {...rawCaseField} style={{ fontSize: 10, color: colors.muted, textTransform: 'none' }}>🟡 Binance: {s.binance_id}</Text> : null}
                                        {(() => {
                                          const cap = extraerCapturaPago(s);
                                          if (!cap) return null;
                                          return (
                                            <TouchableOpacity
                                              onPress={() => setVisorCapturaProv(cap)}
                                              style={{ backgroundColor: '#581C87', borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 2 }}
                                            >
                                              <Text style={{ color: '#E9D5FF', fontSize: 10, fontWeight: '800' }}>
                                                📸 {cap.name || 'Captura TRX/Tron'} 👁️
                                              </Text>
                                            </TouchableOpacity>
                                          );
                                        })()}
                                      </View>
                                    ) : (
                                      <Text style={{ fontSize: 10, color: '#D97706' }}>⚠️ Proveedor sin datos bancarios ni de pago móvil registrados</Text>
                                    )}
                                  </View>
                                );
                              })() : null}

                              {/* 🧾 Factura Fiscal / Comercial (sincronizada entre Requerimiento, Entrega Directa, Almacén y Por Pagar) */}
                              {(() => {
                                const infoFacCard = resolverFacturaDeReqYCuenta(r);
                                if (!infoFacCard.tiene) return null;
                                const archivosFac = infoFacCard.archivos;
                                return (
                                  <View
                                    style={{
                                      marginTop: spacing.sm,
                                      backgroundColor: colors.surfaceAlt,
                                      borderRadius: radius.md,
                                      borderWidth: 1.5,
                                      borderColor: '#6366F1',
                                      padding: spacing.sm,
                                      gap: 6,
                                    }}
                                  >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 14 }}>🧾</Text>
                                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                                          Factura Fiscal / Comercial ({archivosFac.length || 1} en Por Pagar)
                                        </Text>
                                      </View>
                                      {infoFacCard.empresa ? (
                                        <View
                                          style={{
                                            backgroundColor: '#E0E7FF',
                                            borderColor: '#6366F1',
                                            borderWidth: 1,
                                            paddingHorizontal: 8,
                                            paddingVertical: 2,
                                            borderRadius: radius.pill,
                                          }}
                                        >
                                          <Text style={{ color: '#3730A3', fontSize: 10.5, fontWeight: '800' }}>
                                            🏭 {infoFacCard.empresa}
                                          </Text>
                                        </View>
                                      ) : null}
                                    </View>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                                      <Text style={{ fontSize: 12, color: colors.text }}>
                                        <Text style={{ fontWeight: '700' }}>N° Factura:</Text>{' '}
                                        <Text style={{ fontWeight: '900', color: colors.brandText }}>{infoFacCard.numero || 'S/N'}</Text>
                                      </Text>
                                      {infoFacCard.fecha ? (
                                        <Text style={{ fontSize: 11.5, color: colors.muted }}>
                                          📅 Fecha: {infoFacCard.fecha}
                                        </Text>
                                      ) : null}
                                    </View>
                                    {infoFacCard.nota ? (
                                      <Text style={{ fontSize: 11.5, color: colors.text, fontStyle: 'italic' }}>
                                        📝 Nota factura: {infoFacCard.nota}
                                      </Text>
                                    ) : null}
                                    {archivosFac.length > 0 ? (
                                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                                        {archivosFac.map((arch, aIdx) => (
                                          <TouchableOpacity
                                            key={aIdx}
                                            onPress={() => abrirVisorFactura(arch.url, arch.tipo, arch.nombre || `Factura #${aIdx + 1}`)}
                                            style={{
                                              backgroundColor: colors.surface,
                                              borderWidth: 1,
                                              borderColor: colors.brand,
                                              borderRadius: radius.sm,
                                              paddingHorizontal: spacing.sm,
                                              paddingVertical: 4,
                                              flexDirection: 'row',
                                              alignItems: 'center',
                                              gap: 4,
                                            }}
                                          >
                                            <Text style={{ fontSize: 11 }}>👁️</Text>
                                            <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11.5 }}>
                                              {archivosFac.length > 1 ? `Ver Factura #${aIdx + 1}` : 'Ver Factura Adjunta'}
                                            </Text>
                                          </TouchableOpacity>
                                        ))}
                                      </View>
                                    ) : null}
                                    {canWrite || canReceive || isAdmin ? (
                                      <TouchableOpacity
                                        onPress={() => setSoporteEdit({ req: r, tipo: 'factura', archivos: archivosFac })}
                                        style={{ alignSelf: 'flex-start', marginTop: 2, borderWidth: 1, borderColor: '#6366F1', borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                                      >
                                        <Text style={{ color: '#6366F1', fontWeight: '800', fontSize: 11.5 }}>✏️ Editar / + Fotos Factura</Text>
                                      </TouchableOpacity>
                                    ) : null}
                                  </View>
                                );
                              })()}

                              {/* 💳 Sección Dedicada: Recibo / Comprobante de Pago Bancario (reflejado desde 💸 Por Pagar) */}
                              {(() => {
                                const rec = extraerReciboPago(r);
                                const tieneRec = Boolean(rec && (rec.url || rec.referencia || rec.nota || (rec.archivos && rec.archivos.length > 0)));
                                const marcadoPagado = syncCxpCard?.tieneCuentaActiva
                                  ? syncCxpCard.estaPagadaEnCxp
                                  : (tieneRec || cuentasPagadasSet.has(r.id) || r.status === 'esperando_recepcion' || (r.status as string) === 'pagado');
                                if (!marcadoPagado) return null;
                                const archivosRec = rec?.archivos && rec.archivos.length > 0
                                  ? rec.archivos
                                  : rec?.url
                                    ? [{ url: rec.url, tipo: (rec.tipo === 'pdf' ? 'pdf' : 'image') as 'image' | 'pdf', nombre: rec.nombre || 'Comprobante de Pago' }]
                                    : [];
                                return (
                                  <View
                                    style={{
                                      marginTop: spacing.xs,
                                      backgroundColor: colors.surfaceAlt,
                                      borderRadius: radius.md,
                                      borderWidth: 1.5,
                                      borderColor: '#10B981',
                                      padding: spacing.sm,
                                      gap: 6,
                                    }}
                                  >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 14 }}>💳</Text>
                                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                                          Recibo / Comprobante de Pago ({archivosRec.length || 1} en Por Pagar)
                                        </Text>
                                      </View>
                                      {rec?.metodo ? (
                                        <View
                                          style={{
                                            backgroundColor: '#ECFDF5',
                                            borderColor: '#10B981',
                                            borderWidth: 1,
                                            paddingHorizontal: 8,
                                            paddingVertical: 2,
                                            borderRadius: radius.pill,
                                          }}
                                        >
                                          <Text style={{ color: '#065F46', fontSize: 10.5, fontWeight: '800' }}>
                                            {rec.metodo}
                                          </Text>
                                        </View>
                                      ) : null}
                                    </View>

                                    <View style={{ gap: 4 }}>
                                      {tieneRec ? (
                                        <>
                                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                                            {rec?.referencia ? (
                                              <Text style={{ fontSize: 12, color: colors.text }}>
                                                <Text style={{ fontWeight: '700' }}>Ref / Comprobante:</Text>{' '}
                                                <Text style={{ fontWeight: '900', color: '#059669' }}>{rec.referencia}</Text>
                                              </Text>
                                            ) : null}
                                            {rec?.fecha ? (
                                              <Text style={{ fontSize: 11.5, color: colors.muted }}>
                                                📅 Fecha de Pago: {rec.fecha}
                                              </Text>
                                            ) : null}
                                          </View>
                                          {rec?.nota ? (
                                            <Text style={{ fontSize: 11.5, color: colors.text, fontStyle: 'italic' }}>
                                              📝 Nota de pago: {rec.nota}
                                            </Text>
                                          ) : null}
                                          {rec?.subidoPor ? (
                                            <Text style={{ fontSize: 11, color: colors.muted }}>
                                              👤 Adjuntado por: {rec.subidoPor}
                                            </Text>
                                          ) : null}
                                        </>
                                      ) : (
                                        <Text style={{ fontSize: 11.5, color: '#047857', fontWeight: '700' }}>
                                          ✅ Marcado como pagado (sincronizado con Cuentas por Pagar).
                                        </Text>
                                      )}
                                      {archivosRec.length > 0 ? (
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                                          {archivosRec.map((arch, aIdx) => (
                                            <TouchableOpacity
                                              key={aIdx}
                                              onPress={() => abrirVisorFactura(arch.url, arch.tipo, arch.nombre || `Comprobante #${aIdx + 1}`)}
                                              style={{
                                                backgroundColor: colors.surface,
                                                borderWidth: 1,
                                                borderColor: '#10B981',
                                                borderRadius: radius.sm,
                                                paddingHorizontal: spacing.sm,
                                                paddingVertical: 4,
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 4,
                                              }}
                                            >
                                              <Text style={{ fontSize: 11 }}>👁️</Text>
                                              <Text style={{ color: '#047857', fontWeight: '700', fontSize: 11.5 }}>
                                                {archivosRec.length > 1 ? `Ver Comprobante #${aIdx + 1}` : 'Ver Comprobante Adjunto'}
                                              </Text>
                                            </TouchableOpacity>
                                          ))}
                                        </View>
                                      ) : null}
                                      {canWrite && tieneRec ? (
                                        <TouchableOpacity
                                          onPress={() => setSoporteEdit({ req: r, tipo: 'comprobante', archivos: archivosRec })}
                                          style={{ alignSelf: 'flex-start', marginTop: 2, borderWidth: 1, borderColor: '#10B981', borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                                        >
                                          <Text style={{ color: '#047857', fontWeight: '800', fontSize: 11.5 }}>✏️ Editar / + Fotos Comprobante</Text>
                                        </TouchableOpacity>
                                      ) : null}
                                    </View>
                                  </View>
                                );
                              })()}

                              {/* 📦 Sección Dedicada: Entrega Directa o Control Físico de Almacén */}
                              {r.status === 'recibido' && (() => {
                                if (esEntregaDirecta(r)) {
                                  const ed = extraerEntregaDirecta(r);
                                  return (
                                    <View
                                      style={{
                                        marginTop: spacing.sm,
                                        backgroundColor: '#EEF2FF',
                                        borderRadius: radius.md,
                                        borderWidth: 1.5,
                                        borderColor: '#4F46E5',
                                        padding: spacing.sm,
                                        gap: 6,
                                      }}
                                    >
                                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                          <Text style={{ fontSize: 14 }}>🚀</Text>
                                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#312E81' }}>
                                            Entrega Directa / Consumo en Campo
                                          </Text>
                                        </View>
                                        <View
                                          style={{
                                            backgroundColor: '#E0E7FF',
                                            borderColor: '#4F46E5',
                                            borderWidth: 1,
                                            paddingHorizontal: 8,
                                            paddingVertical: 2,
                                            borderRadius: radius.pill,
                                          }}
                                        >
                                          <Text style={{ color: '#3730A3', fontSize: 10.5, fontWeight: '800' }}>
                                            SIN INGRESO A ALMACÉN
                                          </Text>
                                        </View>
                                      </View>
                                      <Text style={{ fontSize: 12, color: '#1E293B' }}>
                                        👤 <Text style={{ fontWeight: '700' }}>Recibido en campo por:</Text>{' '}
                                        <Text style={{ fontWeight: '800', color: '#4338CA' }}>{ed?.receptor || 'Campo'}</Text>
                                      </Text>
                                      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                                        {ed?.fecha ? (
                                          <Text style={{ fontSize: 11.5, color: '#475569' }}>
                                            🕒 Fecha: {dmyOf(ed.fecha)}
                                          </Text>
                                        ) : null}
                                        {ed?.entregadoPor ? (
                                          <Text style={{ fontSize: 11.5, color: '#475569' }}>
                                            📦 Registró: {ed.entregadoPor}
                                          </Text>
                                        ) : null}
                                      </View>
                                      {ed?.maquinaria ? (
                                        <Text style={{ fontSize: 11.5, color: '#1E3A5F', fontWeight: '700' }}>
                                          🚜 Destino / Maquinaria: {ed.maquinaria}
                                        </Text>
                                      ) : null}
                                      {ed?.nota ? (
                                        <Text style={{ fontSize: 11.5, color: '#1E293B', fontStyle: 'italic', backgroundColor: '#fff', padding: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: '#C7D2FE' }}>
                                          "{ed.nota}"
                                        </Text>
                                      ) : null}
                                      {(() => {
                                        const soportesEd = ed?.soporteArchivos && ed.soporteArchivos.length > 0
                                          ? ed.soporteArchivos
                                          : ed?.soporteUrl
                                            ? [{ url: ed.soporteUrl, tipo: (/\.pdf($|\?|#)/i.test(ed.soporteUrl) ? 'pdf' : 'image') as 'image' | 'pdf', nombre: 'Soporte de Entrega' }]
                                            : [];
                                        const tieneFacEd = resolverFacturaDeReqYCuenta(r).tiene;
                                        return (
                                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                                            {soportesEd.map((sop, sIdx) => (
                                              <TouchableOpacity
                                                key={`${sop.url}-${sIdx}`}
                                                onPress={() => abrirVisorFactura(sop.url, sop.tipo, sop.nombre || `📷 Soporte de Entrega #${sIdx + 1}`)}
                                                style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#4F46E5', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 5 }}
                                              >
                                                <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 11.5 }}>
                                                  📎 {soportesEd.length > 1 ? `Ver Soporte Entrega #${sIdx + 1}` : 'Ver Soporte / Foto de Entrega'}
                                                </Text>
                                              </TouchableOpacity>
                                            ))}
                                            {(canReceive || canWrite || isAdmin) && !tieneFacEd ? (
                                              <TouchableOpacity
                                                onPress={() => setSoporteEdit({ req: r, tipo: 'factura', archivos: [] })}
                                                style={{ backgroundColor: '#0284C7', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 5 }}
                                              >
                                                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>🧾 Subir Factura</Text>
                                              </TouchableOpacity>
                                            ) : null}
                                            {canReceive || canWrite || isAdmin ? (
                                              <TouchableOpacity
                                                onPress={() => abrirEntregaDirecta(r)}
                                                style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#6366F1', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 5 }}
                                              >
                                                <Text style={{ color: '#4338CA', fontWeight: '800', fontSize: 11.5 }}>✏️ Editar Entrega Directa</Text>
                                              </TouchableOpacity>
                                            ) : null}
                                          </View>
                                        );
                                      })()}
                                    </View>
                                  );
                                }
                                const desp = extraerDespacho(r);
                                const esRetirado = desp.estado === 'retirado';
                                return (
                                  <View
                                    style={{
                                      marginTop: spacing.sm,
                                      backgroundColor: esRetirado ? '#F8FAFC' : '#F0FDF4',
                                      borderRadius: radius.md,
                                      borderWidth: 1.5,
                                      borderColor: esRetirado ? '#3B82F6' : '#22C55E',
                                      padding: spacing.sm,
                                      gap: 6,
                                    }}
                                  >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 14 }}>{esRetirado ? '📦' : '🟢'}</Text>
                                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                                          Control Físico en Almacén: {esRetirado ? 'Retirado / Despachado' : 'Disponible en Almacén'}
                                        </Text>
                                      </View>
                                      <View
                                        style={{
                                          backgroundColor: esRetirado ? '#DBEAFE' : '#DCFCE7',
                                          borderColor: esRetirado ? '#2563EB' : '#16A34A',
                                          borderWidth: 1,
                                          paddingHorizontal: 8,
                                          paddingVertical: 2,
                                          borderRadius: radius.pill,
                                        }}
                                      >
                                        <Text style={{ color: esRetirado ? '#1E40AF' : '#15803D', fontSize: 10.5, fontWeight: '800' }}>
                                          {esRetirado ? 'DESPACHADO' : 'LISTO PARA ENTREGA'}
                                        </Text>
                                      </View>
                                    </View>

                                    {esRetirado ? (
                                      <View style={{ gap: 4 }}>
                                        <Text style={{ fontSize: 12, color: colors.text }}>
                                          👤 <Text style={{ fontWeight: '700' }}>Retirado por:</Text>{' '}
                                          <Text style={{ fontWeight: '800', color: colors.brandText }}>{desp.retiradoPor}</Text>
                                          {desp.retiradoCedula ? ` (CI: ${desp.retiradoCedula})` : ''}
                                          {desp.retiradoCargo ? ` · ${desp.retiradoCargo}` : ''}
                                        </Text>
                                        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                                          {desp.fecha ? (
                                            <Text style={{ fontSize: 11.5, color: colors.muted }}>
                                              🕒 Fecha: {dmyOf(desp.fecha)}
                                            </Text>
                                          ) : null}
                                          {desp.despachadoPor ? (
                                            <Text style={{ fontSize: 11.5, color: colors.muted }}>
                                              📦 Entregó: {desp.despachadoPor}
                                            </Text>
                                          ) : null}
                                        </View>
                                        {desp.maquinariaCodigo || desp.maquinariaPlaca ? (
                                          <Text style={{ fontSize: 11.5, color: '#1E3A5F', fontWeight: '700' }}>
                                            🚜 Destino: {desp.maquinariaCodigo || ''} · Placa: {desp.maquinariaPlaca || 'Sin placa'}
                                          </Text>
                                        ) : null}
                                        {desp.nota ? (
                                          <Text style={{ fontSize: 11.5, color: colors.text, fontStyle: 'italic', backgroundColor: colors.surface, padding: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                                            "{desp.nota}"
                                          </Text>
                                        ) : null}
                                        {canReceive ? (
                                          <TouchableOpacity
                                            onPress={() => abrirDespachoModal(r)}
                                            style={{
                                              alignSelf: 'flex-start',
                                              backgroundColor: colors.surface,
                                              borderWidth: 1,
                                              borderColor: colors.border,
                                              borderRadius: radius.sm,
                                              paddingHorizontal: spacing.sm,
                                              paddingVertical: 4,
                                              marginTop: 2,
                                            }}
                                          >
                                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>
                                              ✏️ Editar Registro de Retiro
                                            </Text>
                                          </TouchableOpacity>
                                        ) : null}
                                      </View>
                                    ) : (
                                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                        <Text style={{ fontSize: 11.5, color: '#166534', fontWeight: '600', flex: 1 }}>
                                          El repuesto ya está físicamente en el estante de almacén listo para ser retirado.
                                        </Text>
                                        {canReceive ? (
                                          <TouchableOpacity
                                            onPress={() => abrirDespachoModal(r)}
                                            style={{
                                              backgroundColor: '#16A34A',
                                              borderRadius: radius.sm,
                                              paddingHorizontal: spacing.sm,
                                              paddingVertical: 6,
                                              flexDirection: 'row',
                                              alignItems: 'center',
                                              gap: 4,
                                            }}
                                          >
                                            <Text style={{ fontSize: 12 }}>📦</Text>
                                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>
                                              Registrar Retiro / Despacho
                                            </Text>
                                          </TouchableOpacity>
                                        ) : null}
                                      </View>
                                    )}
                                  </View>
                                );
                              })()}

                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                                <TouchableOpacity onPress={() => pdf(r)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>🧾 PDF</Text>
                                </TouchableOpacity>
                                {/* Botón de Cotizaciones Múltiples y Multi-Moneda (edición o consulta) */}
                                <TouchableOpacity
                                  onPress={() => abrirCotizaciones(r)}
                                  style={{
                                    backgroundColor: cotsReqCard.length >= 2 ? '#0EA5E9' : '#D97706',
                                    borderRadius: radius.md,
                                    paddingHorizontal: spacing.md,
                                    paddingVertical: spacing.xs,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Text style={{ fontSize: 12 }}>⚖️</Text>
                                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                                    Cotizaciones ({cotsReqCard.length})
                                  </Text>
                                </TouchableOpacity>
                                {/* Botón de Expediente Completo Oficial (PDF) */}
                                <TouchableOpacity
                                  onPress={() => descargarExpediente(r)}
                                  style={{
                                    backgroundColor: '#1E3A5F',
                                    borderRadius: radius.md,
                                    paddingHorizontal: spacing.md,
                                    paddingVertical: spacing.xs,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 5,
                                  }}
                                >
                                  <Text style={{ fontSize: 12 }}>📑</Text>
                                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                                    Expediente Completo (PDF)
                                  </Text>
                                </TouchableOpacity>
                                {/* Subir formato (imagen o PDF) al requerimiento. */}
                                {canWrite ? (
                                  <TouchableOpacity onPress={() => subirFormato(r)} disabled={subiendoId === r.id} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: subiendoId === r.id ? 0.6 : 1 }}>
                                    <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>
                                      {subiendoId === r.id ? '⏳ Subiendo…' : (() => {
                                        const fmts = extraerFormatosAdjuntos(r);
                                        return fmts.length > 0 ? `📎 Adjuntar otro (${fmts.length})` : '📎 Subir formato';
                                      })()}
                                    </Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Ver formatos adjuntos (vista previa + descarga). */}
                                {(() => {
                                  const fmts = extraerFormatosAdjuntos(r);
                                  if (fmts.length === 0) return null;
                                  return (
                                    <TouchableOpacity onPress={() => { setPreviewReq(r); setPreviewIndex(0); }} style={{ backgroundColor: colors.infoSoftBorder, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>
                                        👁️ Ver formatos ({fmts.length})
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })()}
                                {/* Solicitar aclaratoria técnica si está pendiente */}
                                {canWrite && r.status === 'pendiente' ? (
                                  <TouchableOpacity onPress={() => abrirSolicitarAclaratoria(r)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#F59E0B', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: '#D97706', fontWeight: '800', fontSize: 12 }}>🔄 Solicitar Aclaratoria</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Responder aclaratoria técnica si está en aclaratoria */}
                                {canWrite && r.status === 'aclaratoria_solicitada' ? (
                                  <TouchableOpacity onPress={() => abrirResponderAclaratoria(r)} style={{ backgroundColor: '#F59E0B', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>📝 Responder Aclaratoria</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Editar datos de pago del proveedor si tiene proveedor asignado */}
                                {r.supplier_id && canWrite ? (() => {
                                  const s = suppliers.find((sup) => sup.id === r.supplier_id);
                                  if (!s) return null;
                                  return (
                                    <TouchableOpacity onPress={() => abrirEditarPagoProv(s)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>💳 Datos de Pago Prov.</Text>
                                    </TouchableOpacity>
                                  );
                                })() : null}
                                {/* Botón para que la analista de Compras envíe el requerimiento a 💸 Por Pagar */}
                                {r.status === 'pendiente' ? (
                                  <>
                                    {canWrite || puedeAprobarRequerimientos || isAdmin ? (
                                      <TouchableOpacity onPress={() => decidir(r, 'aprobado')} style={{ backgroundColor: '#2563EB', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>💸 Enviar a Por Pagar</Text>
                                      </TouchableOpacity>
                                    ) : null}
                                    {canWrite || isAdmin || puedeAprobarRequerimientos ? (
                                      <TouchableOpacity onPress={() => decidir(r, 'rechazado')} style={{ backgroundColor: colors.danger, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>❌ Rechazar</Text>
                                      </TouchableOpacity>
                                    ) : null}
                                  </>
                                ) : null}
                                {canReceive && (r.status === 'aprobado' || estDinamico.codigo === 'esperando_recepcion' || (r.status as string) === 'esperando_recepcion') ? (
                                  <TouchableOpacity onPress={() => abrirRecibir(r)} style={{ backgroundColor: colors.success, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>📥 Recibir en inventario</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {(canReceive || canWrite || isAdmin) && (r.status === 'aprobado' || estDinamico.codigo === 'esperando_recepcion' || (r.status as string) === 'esperando_recepcion') ? (
                                  <TouchableOpacity onPress={() => abrirEntregaDirecta(r)} style={{ backgroundColor: '#4F46E5', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>🚀 Entrega Directa</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {(canWrite || canReceive || isAdmin) && r.status !== 'rechazado' && !resolverFacturaDeReqYCuenta(r).tiene ? (
                                  <TouchableOpacity
                                    onPress={() => setSoporteEdit({ req: r, tipo: 'factura', archivos: [] })}
                                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#0284C7', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                                  >
                                    <Text style={{ color: '#0284C7', fontWeight: '800', fontSize: 12 }}>🧾 Subir Factura</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* ↩️ Devolver de Por Pagar a Requerimiento (solo admins o usuarios con permiso explícito). */}
                                {canDevolverDePorPagar && r.status === 'aprobado' && estDinamico.codigo !== 'esperando_recepcion' && (r.status as string) !== 'esperando_recepcion' ? (
                                  <TouchableOpacity
                                    onPress={() => abrirDevolverDePorPagar(r)}
                                    style={{ backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#D97706', borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                                  >
                                    <Text style={{ color: '#92400E', fontWeight: '800', fontSize: 12 }}>↩️ Devolver a Requerimiento</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Anular un requerimiento YA APROBADO: el mismo gerente lo rechaza y la
                      BD anula la orden de compra + cuenta por pagar generadas. */}
                                {isAdmin && (r.status === 'aprobado' || estDinamico.codigo === 'esperando_recepcion' || (r.status as string) === 'esperando_recepcion') ? (
                                  <TouchableOpacity onPress={() => anularAprobado(r)} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>⛔ Anular (rechazar)</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Revertir un rechazo (error de dedo) → vuelve a PENDIENTE y notifica. */}
                                {isAdmin && r.status === 'rechazado' ? (
                                  <TouchableOpacity onPress={() => revertirRechazo(r)} style={{ backgroundColor: colors.warning, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>↩ Volver a pendiente</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Editar todo el requerimiento (incluso con factura, comprobante o entrega directa cargada). */}
                                {canWrite && r.status !== 'rechazado' && r.status !== 'recibido' && r.status !== 'enviado_contado' && !String(r.observaciones || '').includes('[CONVERTIDO_A_CONTADO_ID:') ? (
                                  <TouchableOpacity disabled={busy} onPress={() => pasarACompraContado(r)} style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: busy ? 0.6 : 1 }}>
                                    <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 12 }}>⚡ Pasar a Compra de Contado</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {puedeEditarRequerimientoCompra(r, canWrite) ? (
                                  <TouchableOpacity onPress={() => abrirEditar(r)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>✏️ Editar</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {/* Eliminar todo el requerimiento. */}
                                {canWrite ? (
                                  <TouchableOpacity onPress={() => eliminar(r)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>🗑️ Eliminar</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {!isAdmin && r.status === 'pendiente' ? <Text style={{ color: colors.muted, fontSize: 11, alignSelf: 'center' }}>Esperando aprobación del jefe…</Text> : null}
                                {r.status === 'aclaratoria_solicitada' ? <Text style={{ color: '#B45309', fontSize: 11, alignSelf: 'center', fontWeight: '700' }}>⚠️ Esperando respuesta técnica para reanudar aprobación</Text> : null}
                              </View>
                            </View>
                          )}
                        />
                      );
                    })()}
                  </View>
                </View>
              );
              };
              const detalleReqObj = detalleModalId ? filteredReqs.find((x) => x.id === detalleModalId) ?? null : null;
              return (
                <>
                  {modoVista === 'kanban' ? (
                    <ComprasKanbanBoard
                      columnas={construirColumnasKanban('requerimientos', itemsVistaReq).columnas}
                      selectedIds={reqSelIds}
                      onToggleSelect={toggleReqSel}
                      onToggleColumna={(ids, allCol) => {
                        setReqSelIds((prev) => {
                          const next = new Set(prev);
                          ids.forEach((id) => (allCol ? next.delete(id) : next.add(id)));
                          return next;
                        });
                      }}
                      onSelectItem={(it) => setDetalleModalId(it.id)}
                    />
                  ) : modoVista === 'lista' ? (
                    <ComprasListaTable
                      filas={construirFilasLista(itemsVistaReq).filas}
                      selectedIds={reqSelIds}
                      onToggleSelect={toggleReqSel}
                      onToggleAll={() => {
                        const allVis = reqsVisibles.length > 0 && reqsVisibles.every((r) => reqSelIds.has(r.id));
                        setReqSelIds((prev) => {
                          const next = new Set(prev);
                          reqsVisibles.forEach((r) => (allVis ? next.delete(r.id) : next.add(r.id)));
                          return next;
                        });
                      }}
                      onSelectItem={(it) => setDetalleModalId(it.id)}
                    />
                  ) : (
                    reqsVisibles.map((r) => renderTarjetaReq(r, false))
                  )}
                  <ComprasDetalleModal
                    visible={Boolean(detalleReqObj)}
                    titulo={detalleReqObj ? `${detalleReqObj.code ?? 'REQ'} · ${detalleReqObj.title || 'Requerimiento'}` : ''}
                    subtitulo={detalleReqObj ? resolverEmpresaRequerimiento(detalleReqObj, companies).name : null}
                    onClose={() => setDetalleModalId(null)}
                  >
                    {detalleReqObj ? renderTarjetaReq(detalleReqObj, true) : null}
                  </ComprasDetalleModal>
                </>
              );
            })()}
          </>
        );
      })()}

      {/* ── Crear requerimiento ── */}
      <Modal visible={createOpen} animationType="slide" onRequestClose={() => { setCreateOpen(false); limpiarForm(); }}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editId ? 'Editar requerimiento' : 'Nuevo requerimiento'}</SectionTitle>
            {editId ? (() => {
              const reqEditRef = (allReqs || []).find((x) => x.id === editId);
              if (!reqEditRef) return null;
              const tieneFacEdit = resolverFacturaDeReqYCuenta(reqEditRef).tiene;
              const tieneEdEdit = esEntregaDirecta(reqEditRef);
              const tieneCxpEdit = cuentaPorReqId.has(reqEditRef.id) || reqEditRef.status === 'aprobado' || reqEditRef.status === 'esperando_recepcion' || (reqEditRef.status as string) === 'pagado';
              const fueRecibidoAlmacen = reqEditRef.status === 'recibido' && !tieneEdEdit;
              if (!tieneFacEdit && !tieneEdEdit && !tieneCxpEdit && !fueRecibidoAlmacen) return null;
              return (
                <Card style={{ backgroundColor: colors.infoSoftBg, borderColor: colors.infoSoftBorder, borderWidth: 1, marginBottom: spacing.xs }}>
                  <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 12.5 }}>
                    🔗 Edición sincronizada con Por Pagar e Histórico ({reqEditRef.code || 'REQ'})
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 11.5, marginTop: 2, lineHeight: 17 }}>
                    Al guardar se actualizarán los ítems, cantidades, descripciones, proveedor y motivo en este requerimiento y en 💸 Por Pagar, dejando constancia en el 📜 Histórico de movimientos y conservando intactas las facturas, comprobantes o entrega directa ya cargados.
                    {fueRecibidoAlmacen ? ' (Nota: las entradas previas de stock en almacén no se alteran).' : ''}
                  </Text>
                </Card>
              );
            })() : null}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Título (opcional)</Text>
              <TextInput value={title} onChangeText={setTitle} placeholder="EJ. REPUESTOS EXCAVADORA 320" placeholderTextColor={colors.muted} style={inp} />
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Nota / justificación (opcional)</Text>
              <TextInput value={note} onChangeText={setNote} placeholder="Para qué se necesita…" placeholderTextColor={colors.muted} multiline style={[inp, { minHeight: 60, textAlignVertical: 'top' }]} />

              {/* Empresa para la que se hace el requerimiento (opcional). */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Empresa (opcional)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[{ id: null as string | null, name: 'Sin empresa' }, ...companies].map((c) => {
                  const on = companyId === c.id;
                  return (
                    <TouchableOpacity key={c.id ?? '__none__'} onPress={() => setCompanyId(c.id)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{c.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Proveedor (opcional): al asignarlo y APROBAR, la orden pasa a
                  "aprobada" y se genera la CUENTA POR PAGAR (trigger req_sync_compra).
                  Sin proveedor la orden queda en BORRADOR. Los proveedores se crean
                  en la pestaña "Proveedores" de Compras. */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Proveedor (opcional)</Text>
              {/* Selector buscable: muestra el proveedor elegido; al tocarlo abre
                  un buscador con la lista filtrada (hay muchos proveedores). */}
              <TouchableOpacity onPress={() => setSupOpen((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: supplierId ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                <Text style={{ color: supplierId ? colors.text : colors.muted, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                  {supplierId ? (suppliers.find((s) => s.id === supplierId)?.name ?? '—') : 'Sin proveedor'}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>{supOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>
              {supOpen ? (
                <View style={{ marginTop: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden' }}>
                  <TextInput value={supQ} onChangeText={setSupQ} placeholder="Buscar proveedor…" placeholderTextColor={colors.muted} style={[inp, { margin: 6 }]} />
                  <View style={{ maxHeight: 200 }}>
                    <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                      {[{ id: null as string | null, name: 'Sin proveedor' }, ...suppliers.filter((s) => s.active !== false && (!supQ.trim() || norm(s.name).includes(norm(supQ))))].map((s) => {
                        const on = supplierId === s.id;
                        return (
                          <TouchableOpacity key={s.id ?? '__none__'} onPress={() => { setSupplierId(s.id); setSupOpen(false); setSupQ(''); }} style={{ paddingVertical: 9, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: on ? colors.brand : 'transparent' }}>
                            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 13 }}>{s.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      {suppliers.filter((s) => s.active !== false && (!supQ.trim() || norm(s.name).includes(norm(supQ)))).length === 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 12, padding: spacing.md }}>Sin coincidencias.</Text>
                      ) : null}
                    </ScrollView>
                  </View>
                </View>
              ) : null}
              <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>Al asignar proveedor y aprobar, se generan la orden de compra y la cuenta por pagar automáticamente.</Text>

              {/* Coordenadas financieras del proveedor seleccionado */}
              {supplierId ? (() => {
                const s = suppliers.find((sup) => sup.id === supplierId);
                if (!s) return null;
                const hasBank = !!(s.bank_name || s.account_number);
                const hasPm = !!s.pago_movil_phone;
                const hasBin = !!s.binance_id;
                return (
                  <View style={{ marginTop: 6, padding: spacing.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>💳 Datos de Pago del Proveedor</Text>
                      <TouchableOpacity onPress={() => abrirEditarPagoProv(s)}>
                        <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>✏️ {hasBank || hasPm || hasBin ? 'Actualizar datos' : 'Registrar datos'}</Text>
                      </TouchableOpacity>
                    </View>
                    {hasBank || hasPm || hasBin || !!extraerCapturaPago(s) ? (
                      <View style={{ marginTop: 4, gap: 2 }}>
                        {hasBank ? <Text style={{ fontSize: 11, color: colors.muted }}>🏦 {s.bank_name} · Cta: {s.account_number ? `...${s.account_number.slice(-4)}` : '—'} · {s.account_holder} ({s.account_id_doc})</Text> : null}
                        {hasPm ? <Text style={{ fontSize: 11, color: colors.muted }}>📱 PM: {s.pago_movil_phone} · {s.pago_movil_bank ?? '—'} · {s.pago_movil_id ?? '—'}</Text> : null}
                        {hasBin ? <Text {...rawCaseField} style={{ fontSize: 11, color: colors.muted, textTransform: 'none' }}>🟡 Binance Pay ID: {s.binance_id}</Text> : null}
                        {(() => {
                          const cap = extraerCapturaPago(s);
                          if (!cap) return null;
                          return (
                            <TouchableOpacity
                              onPress={() => setVisorCapturaProv(cap)}
                              style={{ alignSelf: 'flex-start', backgroundColor: '#581C87', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, marginTop: 2 }}
                            >
                              <Text style={{ color: '#E9D5FF', fontSize: 10.5, fontWeight: '800' }}>
                                📸 {cap.name || 'Captura de Billetera TRX / Tron / QR'} 👁️ Ver grande
                              </Text>
                            </TouchableOpacity>
                          );
                        })()}
                      </View>
                    ) : (
                      <Text style={{ fontSize: 11, color: '#D97706', marginTop: 2 }}>⚠️ Sin coordenadas financieras registradas. Toca "Registrar datos" para agilizar el envío a Tesorería.</Text>
                    )}
                  </View>
                );
              })() : null}

              {/* 🏢 Empresa Pagadora (Tesorería / Desembolso) */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Empresa Pagadora (Tesorería)</Text>
              <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 4 }}>Entidad que realizará el desembolso financiero (ej. Construcciones Liscioni, C.A. vs Golden Touch 1127, C.A.).</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[{ id: null as string | null, name: 'Por definir / Sin asignar' }, ...companies].map((c) => {
                  const on = empresaPagadoraId === c.id;
                  return (
                    <TouchableOpacity key={c.id ?? '__pagadora_none__'} onPress={() => { setEmpresaPagadoraId(c.id); setEmpresaPagadoraNombre(c.id ? c.name : null); }} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{c.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 👤 RESPONSABLE: elegible entre los del rol ALMACENISTA; al elegido le
                  llega un aviso a su campana. Quien lo crea sale solo. Es opcional, pero
                  el rótulo NO lo dice (pedido textual, 17-oct-2026). */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Responsable</Text>
              <Text style={{ color: colors.muted, fontSize: 10, marginBottom: 4 }}>✍️ Quien lo crea sale solo. El responsable se elige entre los almacenistas, y le llega un aviso con este requerimiento.</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[{ id: null as string | null, name: 'Sin responsable' }, ...almacenistas].map((a) => {
                  const on = respId === a.id;
                  return (
                    <TouchableOpacity key={a.id ?? '__none__'} onPress={() => { setRespId(a.id); setRespNombre(a.id ? a.name : null); }} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{a.id ? `📦 ${a.name}` : a.name}</Text>
                    </TouchableOpacity>
                  );
                })}
                {almacenistas.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 11 }}>No hay usuarios con rol de almacenista todavía (se asigna en Usuarios).</Text>
                ) : null}
              </View>

              {/* 🛒 RESPONSABLE DE COMPRAS (Jefa Diana + Analistas Gabriela, Eliezer + adicionales) */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Responsable de Compras (Jefa / Analista)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => { setRespComprasNombre(null); setRespComprasLibre(''); }}
                  style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: !respComprasNombre && !respComprasLibre ? colors.brand : colors.border, backgroundColor: !respComprasNombre && !respComprasLibre ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                >
                  <Text style={{ color: !respComprasNombre && !respComprasLibre ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>Sin asignar</Text>
                </TouchableOpacity>
                {analistasCompras.map((a) => {
                  const on = (respComprasNombre || '').toLowerCase() === a.nombre.toLowerCase();
                  return (
                    <TouchableOpacity
                      key={a.id}
                      onPress={() => { setRespComprasNombre(a.nombre); setRespComprasLibre(''); }}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{a.etiqueta}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={respComprasLibre}
                onChangeText={(t) => { setRespComprasLibre(t); if (t.trim()) setRespComprasNombre(t.trim()); }}
                placeholder="…o agrega otro analista de compras adicional"
                placeholderTextColor={colors.muted}
                style={{ marginTop: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />

              {/* 🏍️ MOTORIZADO RESPONSABLE: Gregory, Daniel + cualquier motorizado o almacén */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Motorizado responsable</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => { setMotoId(null); setMotoNombre(''); }}
                  style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: !motoId && !motoNombre.trim() ? colors.brand : colors.border, backgroundColor: !motoId && !motoNombre.trim() ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                >
                  <Text style={{ color: !motoId && !motoNombre.trim() ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>Sin motorizado</Text>
                </TouchableOpacity>
                {motorizadosCompras.map((m) => {
                  const on = (!!m.id && motoId === m.id) || (!!motoNombre.trim() && motoNombre.trim().toLowerCase() === m.name.toLowerCase());
                  return (
                    <TouchableOpacity
                      key={m.id || `moto:${m.name}`}
                      onPress={() => { setMotoId(m.id); setMotoNombre(m.name); }}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🏍️ {m.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                value={motoId ? '' : motoNombre}
                onChangeText={(t) => { setMotoId(null); setMotoNombre(t); }}
                placeholder="…o escribe el nombre del motorizado (si hace falta)"
                placeholderTextColor={colors.muted}
                style={{ marginTop: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />

              {/* 🔺 PRIORIDAD (29-oct-2026): la misma de Por pagar; se copia sola a su cuenta. */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Prioridad (opcional)</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {PRIORIDADES_COMPRA.map((p) => {
                  const on = prioridadReq === p;
                  const t = colorPrioridad(colors, p);
                  return (
                    <TouchableOpacity key={p} onPress={() => setPrioridadReq(on ? null : p)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? t.border : colors.border, backgroundColor: on ? t.bg : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                      <Text style={{ color: on ? t.text : colors.text, fontWeight: '800', fontSize: 12 }}>{PRIORIDAD_COMPRA_INFO[p].label}</Text>
                    </TouchableOpacity>
                  );
                })}
                {prioridadReq ? (
                  <TouchableOpacity onPress={() => setPrioridadReq(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                    <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Quitar ✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* 👤 QUIÉN LO SOLICITÓ Y QUIÉN LO AUTORIZÓ (20-oct-2026, a pedido).
                  Salen de la NÓMINA —que acá solo se lee— y, si la persona no está,
                  se escribe y queda en Contactos. No se confunden con «Solicita»
                  (el usuario que registra) ni con quien aprueba en el sistema. */}
              <PersonaNominaPicker
                titulo="Solicitante (quien pide)"
                ayuda="👥 De la lista de la nómina. Si la persona no está, escribe su nombre y queda en Contactos."
                icono="👤"
                valor={solicitante}
                onElegir={setSolicitante}
                personas={personas}
                contactos={contactosLista}
                onGuardarContacto={guardarContacto}
                cargando={cargandoNomina}
              />
              <PersonaNominaPicker
                titulo="Autorizado por"
                ayuda="✅ Quién autorizó la compra. La aprobación dentro del sistema la sigue dando el jefe."
                icono="✅"
                valor={autorizado}
                onElegir={setAutorizado}
                personas={personas}
                contactos={contactosLista}
                onGuardarContacto={guardarContacto}
                cargando={cargandoNomina}
              />

              {/* 🚜 ¿Para qué es? Vehículo o maquinaria. Se puede dejar sin elegir. */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>¿Para qué es?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[{ key: null as string | null, chip: 'Sin especificar' }, ...DESTINOS].map((d) => {
                  const on = destino === d.key;
                  return (
                    <TouchableOpacity
                      key={d.key ?? '__none__'}
                      onPress={() => {
                        setDestino(d.key);
                        setReqPickEquipoOpen(false);
                        if (d.key !== 'maquinaria') setReqMachineryId(null);
                        if (d.key !== 'vehiculo') setReqVehicleId(null);
                      }}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{d.chip}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {(destino === 'maquinaria' || destino === 'vehiculo') ? (() => {
                const esVeh = destino === 'vehiculo';
                const selMaq = !esVeh && reqMachineryId ? machines.find((m) => m.id === reqMachineryId) : null;
                const selVeh = esVeh && reqVehicleId ? vehicles.find((v) => v.id === reqVehicleId) : null;
                const selLabel = selMaq
                  ? etiquetaMaquinariaConPlaca(selMaq)
                  : selVeh
                    ? etiquetaVehiculoConPlaca(selVeh)
                    : '';
                return (
                  <View style={{ marginTop: spacing.xs, gap: 4 }}>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {esVeh ? '🚗 ¿Para cuál vehículo o moto? (con Placa)' : '🚜 ¿Para cuál maquinaria o camión? (con Placa y Serial)'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setReqBusqEquipo('');
                        setReqPickEquipoOpen((v) => !v);
                      }}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: selLabel ? colors.brand : colors.border,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: selLabel ? colors.text : colors.muted, fontWeight: selLabel ? '800' : '400', fontSize: 12.5, flex: 1 }}>
                        {esVeh ? '🚗 ' : '🚜 '}
                        {selLabel || 'Toca para buscar y elegir la unidad exacta (con su Placa)…'}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }}>▾</Text>
                    </TouchableOpacity>
                    {selLabel ? (
                      <TouchableOpacity onPress={() => { setReqMachineryId(null); setReqVehicleId(null); }}>
                        <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700' }}>✕ Quitar unidad asignada</Text>
                      </TouchableOpacity>
                    ) : null}
                    {reqPickEquipoOpen ? (
                      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, padding: 8, gap: 4 }}>
                        <TextInput
                          value={reqBusqEquipo}
                          onChangeText={setReqBusqEquipo}
                          placeholder="🔎 Busca por código (Payloader), placa, serial (0889) o marca…"
                          placeholderTextColor={colors.muted}
                          style={{
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: radius.sm,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 6,
                            color: colors.text,
                            fontSize: 12.5,
                          }}
                        />
                        <View style={{ maxHeight: 190 }}>
                          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                            {(esVeh
                              ? vehicles.filter((v) => coincideBusquedaVehiculo(v, reqBusqEquipo)).slice(0, 45)
                              : machines.filter((m) => coincideBusquedaMaquinaria(m, reqBusqEquipo)).slice(0, 45)
                            ).map((u: any) => {
                              const lblU = esVeh ? etiquetaVehiculoConPlaca(u) : etiquetaMaquinariaConPlaca(u);
                              return (
                                <TouchableOpacity
                                  key={u.id}
                                  onPress={() => {
                                    if (esVeh) setReqVehicleId(u.id);
                                    else setReqMachineryId(u.id);
                                    setReqPickEquipoOpen(false);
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
                  </View>
                );
              })() : null}

              {/* 🏢 Área a la que va dirigido: lista buscable con autocompletado y opción de crear nueva. */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Área a la que va dirigido</Text>
              <AreaDepartmentPicker
                value={area}
                onChange={(v) => { setArea(v); setAreaLibre(false); }}
                areas={areas}
                allowClear
                clearLabel="— Sin área específica"
                placeholder="Ej: CDT, ADMINISTRACIÓN, TALLER MECÁNICO…"
              />
            </Card>

            <ContadorLimiteItemsBar
              tipo="requerimiento"
              itemsActuales={rows.length}
              esEdicion={Boolean(editId)}
              cantidadItemsOriginales={cantidadItemsOriginalesEdit}
              cfg={configLimites}
              userId={uid}
              isAdmin={isAdmin}
              puedeConfigurar={puedeConfigurarLimites}
              usuariosDisponibles={usuariosSistema}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <TouchableOpacity onPress={() => setPickOpen((v) => !v)} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>📦 Del inventario</Text></TouchableOpacity>
              <TouchableOpacity onPress={addBlank} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>＋ Producto nuevo</Text></TouchableOpacity>
            </View>

            {/* 26-nov-2026: el botón está siempre a la vista cuando hay tasa BCV;
                antes solo aparecía si ya había detectado una diferencia y la
                persona no sabía que podía actualizar. */}
            {rate && rate > 0 ? (
              <TouchableOpacity
                onPress={recomputarTodoDesdeBcv}
                style={{
                  backgroundColor: colors.infoSoftBg,
                  borderWidth: 1,
                  borderColor: colors.brand,
                  borderRadius: radius.md,
                  paddingVertical: spacing.xs + 2,
                  paddingHorizontal: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12 }}>
                  🔄 Actualizar todos los ítems y plan BCV a hoy ({rate.toFixed(2)} Bs/$)
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* 💱 26-nov-2026: las 5 tasas del BCV quedan a la vista como referencia. */}
            {tasasBcv.length > 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                Tasas BCV{fechaBcvLegible(tasasBcv[0]?.fecha_valor) ? ` (valor ${fechaBcvLegible(tasasBcv[0]?.fecha_valor)})` : ''}: {formatearTasasBcv(tasasBcv)}
              </Text>
            ) : errorTasasBcv ? (
              <Text style={{ color: colors.danger, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                ⚠️ No se pudieron cargar las tasas del BCV: {errorTasasBcv}
              </Text>
            ) : null}

            {pickOpen ? (
              <Card>
                <TextInput value={q} onChangeText={setQ} placeholder="Buscar producto por nombre o SKU…" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />
                <View style={{ maxHeight: 200 }}>
                  <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                    {productos.map((it) => (
                      <TouchableOpacity key={it.id} onPress={() => addFromProduct(it)} style={{ paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{it.name}</Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>{it.sku ? `${it.sku} · ` : ''}Stock {qtyFmt(it.stock)} · PMP {usd(it.avg_cost)}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </Card>
            ) : null}

            {rows.map((x, i) => {
              const otra = x.currency === 'USD' ? fmtBs(bsFromUsd(parseNum(x.price), rate || 0)) : usd(usdFromBs(parseNum(x.price), rate || 0));
              return (
                <Card key={x.key}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: spacing.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      {/* 🔢 Número del renglón (16-oct-2026, a pedido: «que me los vaya
                          enumerando»). Va por POSICIÓN, así que al quitar uno del medio
                          los de abajo se recorren solos y nunca queda un hueco. Es el
                          MISMO número que sale en la columna «#» del PDF. */}
                      <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
                        <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>{i + 1}</Text>
                      </View>
                      <Text style={{ color: x.product_id ? colors.muted : colors.success, fontSize: 11, fontWeight: '700' }}>{x.product_id ? 'Del inventario' : 'Producto NUEVO'}</Text>
                      {x.product_id ? (
                        <TouchableOpacity
                          onPress={() => upd(x.key, 'product_id', null)}
                          style={{ borderWidth: 1, borderColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1, backgroundColor: colors.surfaceAlt }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>✏️ Editar nombre</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <TouchableOpacity onPress={() => rm(x.key)}><Text style={{ color: colors.danger, fontWeight: '800' }}>🗑 Quitar</Text></TouchableOpacity>
                  </View>
                  <TextInput value={x.name} onChangeText={(t) => upd(x.key, 'name', t)} editable={!x.product_id} placeholder="Nombre del producto o repuesto" placeholderTextColor={colors.muted} style={[inp, x.product_id ? { color: colors.muted } : null]} />
                  <TextInput
                    value={x.note || ''}
                    onChangeText={(t) => upd(x.key, 'note', t)}
                    placeholder="Medidas, especificaciones técnicas o N° de parte (ej. 50mm, rosca 1/2, CAT 320D)…"
                    placeholderTextColor={colors.muted}
                    style={[inp, { marginTop: 4, fontSize: 12 }]}
                  />
                  {/* 🎯 Selector: Precio por Unidad (c/u) vs Precio Total por el o los objetos */}
                  {(() => {
                    const modoRow = x.modo_precio || 'unidad';
                    const qNum = parseNum(x.qty) || 1;
                    return (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '700' }}>
                          💰 ¿Cómo deseas colocar el precio?
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                          <TouchableOpacity
                            onPress={() => cambiarModoPrecioRow(x.key, 'unidad')}
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 4,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: modoRow === 'unidad' ? colors.brand : colors.border,
                              backgroundColor: modoRow === 'unidad' ? colors.brand : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: modoRow === 'unidad' ? colors.brandContrast : colors.text }}>
                              🎯 Por Unidad (c/u)
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => cambiarModoPrecioRow(x.key, 'total')}
                            style={{
                              paddingHorizontal: 9,
                              paddingVertical: 4,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: modoRow === 'total' ? '#7C3AED' : colors.border,
                              backgroundColor: modoRow === 'total' ? '#7C3AED' : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: modoRow === 'total' ? '#fff' : colors.text }}>
                              📦 Precio Total ({qNum} {x.unit || 'und'})
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })()}

                  {/* 🔢 Cantidad, Unidad, Precio en $ USD y Precio en Bs (Responsive Teléfono / PC) */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: 6, alignItems: 'flex-end' }}>
                    <View style={{ width: 62 }}>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Cant</Text>
                      <TextInput
                        value={x.qty}
                        onChangeText={(t) => handleQtyChange(x.key, t)}
                        keyboardType="numeric"
                        inputMode="decimal"
                        style={[inp, { textAlign: 'center' }]}
                      />
                    </View>
                    <View style={{ width: 70 }}>
                      <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Unidad</Text>
                      <TextInput
                        value={x.unit}
                        onChangeText={(t) => upd(x.key, 'unit', t.toUpperCase())}
                        placeholder="UND"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>

                    {/* 💵 Barra Precio Dólares ($ USD) */}
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                        <Text style={{ color: (x.modo_precio || 'unidad') === 'total' ? '#7C3AED' : colors.brandText, fontSize: 11, fontWeight: '800' }}>
                          {(x.modo_precio || 'unidad') === 'total' ? '📦 Total ($ USD)' : '💵 Unitario c/u ($ USD)'}
                        </Text>
                        {rate && rate > 0 ? (
                          <TouchableOpacity onPress={() => recomputarDesdeBcv(x.key, 'VES')} style={{ paddingHorizontal: 2 }}>
                            <Text style={{ color: colors.muted, fontSize: 10 }}>🔄 de Bs</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      <TextInput
                        value={(x.modo_precio || 'unidad') === 'total' ? (x.total_usd ?? x.price) : x.price}
                        onChangeText={(t) => handlePrecioUsdChange(x.key, t)}
                        keyboardType="numeric"
                        inputMode="decimal"
                        placeholder="0.00"
                        placeholderTextColor={colors.muted}
                        style={[inp, { textAlign: 'right', fontWeight: '800', borderColor: (x.modo_precio || 'unidad') === 'total' ? '#7C3AED' : colors.border }]}
                      />
                    </View>

                    {/* 🇻🇪 Barra Precio Bolívares (Bs) */}
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                        <Text style={{ color: '#0D9488', fontSize: 11, fontWeight: '800' }}>
                          {(x.modo_precio || 'unidad') === 'total' ? '📦 Total (Bs)' : '🇻🇪 Unitario c/u (Bs)'}
                        </Text>
                        {rate && rate > 0 ? (
                          <TouchableOpacity onPress={() => recomputarDesdeBcv(x.key, 'USD')} style={{ paddingHorizontal: 2 }}>
                            <Text style={{ color: colors.muted, fontSize: 10 }}>🔄 de $</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      <TextInput
                        value={(x.modo_precio || 'unidad') === 'total' ? (x.total_bs ?? x.price_bs) : x.price_bs}
                        onChangeText={(t) => handlePrecioBsChange(x.key, t)}
                        keyboardType="numeric"
                        inputMode="decimal"
                        placeholder="0.00"
                        placeholderTextColor={colors.muted}
                        style={[inp, { textAlign: 'right', fontWeight: '800' }]}
                      />
                    </View>
                  </View>

                  {/* Resumen automático de Unitario vs Total del renglón */}
                  {(() => {
                    const q = Math.max(0.0001, parseNum(x.qty) || 1);
                    const uUsd = parseNum(x.price);
                    const uBs = parseNum(x.price_bs);
                    const tUsd = rowUsd(x);
                    const tBs = rowBs(x);
                    if (uUsd <= 0 && uBs <= 0 && tUsd <= 0 && tBs <= 0) return null;
                    return (
                      <View style={{
                        marginTop: 5,
                        paddingVertical: 4,
                        paddingHorizontal: 8,
                        borderRadius: radius.sm,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 6,
                      }}>
                        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '700' }}>
                          🎯 Unitario c/u: <Text style={{ color: colors.text, fontWeight: '800' }}>{usd(uUsd)}{uBs > 0 ? ` / ${fmtBs(uBs)}` : ''}</Text>
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.brandText, fontWeight: '800' }}>
                          📦 Total ({qtyFmt(q)} {x.unit || 'und'}): {usd(tUsd)}{tBs > 0 ? ` / ${fmtBs(tBs)}` : ''}
                        </Text>
                      </View>
                    );
                  })()}

                  {/* 📌 26-nov-2026: el presupuesto con el que se armó queda visible
                      aunque los campos de Bs ya muestren la tasa de hoy. */}
                  {x.presupuesto_original ? (
                    <View style={{ marginTop: 5, paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.sm, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B' }}>
                      <Text style={{ fontSize: 11, color: '#92400E', fontWeight: '800' }}>
                        📌 Presupuesto original: {fmtBs(x.presupuesto_original.total_bs)}
                        {x.presupuesto_original.tasa ? ` · tasa ${x.presupuesto_original.tasa.toFixed(2)} Bs/$` : ' · sin tasa registrada'}
                        {x.presupuesto_original.fecha ? ` · ${dmyOf(x.presupuesto_original.fecha)}` : ''}
                      </Text>
                      {rate && rate > 0 ? (
                        <Text style={{ fontSize: 11, color: colors.brandText, fontWeight: '800' }}>
                          🇻🇪 Hoy: {fmtBs(rowBs(x))} · tasa {rate.toFixed(2)} Bs/$
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Indicador y Editor Interactivo de Tasa del Renglón */}
                  {(() => {
                    const u = parseNum(x.price);
                    const b = parseNum(x.price_bs);
                    const tasaManualNum = parseNum(x.tasa_manual || '');
                    const tasaItem = u > 0 && b > 0 ? (b / u) : (tasaManualNum > 0 ? tasaManualNum : null);
                    const esDistinto = Boolean(tasaItem && rate && Math.abs(tasaItem - rate) > 0.05);
                    const esSospechosaBaja = Boolean(tasaItem && rate && tasaItem < rate * 0.5);
                    const metObj = x.metodo_pago ? METODOS_PAGO_COTIZACION.find((m) => m.key === x.metodo_pago) : null;

                    if (!tasaItem && !metObj && !x.tasa_abierta) return null;

                    return (
                      <View style={{
                        marginTop: 6,
                        paddingVertical: 6,
                        paddingHorizontal: 8,
                        borderRadius: radius.sm,
                        backgroundColor: esSospechosaBaja ? '#FEF2F2' : (esDistinto ? '#FFFBEB' : colors.surfaceAlt),
                        borderWidth: 1,
                        borderColor: esSospechosaBaja ? colors.danger : (esDistinto ? '#F59E0B' : colors.border),
                        gap: 6,
                      }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                          <TouchableOpacity
                            onPress={() => upd(x.key, 'tasa_abierta', !x.tasa_abierta)}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingVertical: 2 }}
                            activeOpacity={0.7}
                          >
                            <Text style={{ fontSize: 11, color: esSospechosaBaja ? colors.danger : (esDistinto ? '#D97706' : '#0D9488'), fontWeight: '800' }}>
                              ⚡ Tasa propia del ítem: {tasaItem ? `${tasaItem.toFixed(2)} Bs/$` : (rate ? `${rate.toFixed(2)} Bs/$` : 'BCV')} {esDistinto ? `(BCV: ${rate?.toFixed(2)})` : ''}
                            </Text>
                            <View style={{
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: esDistinto ? '#F59E0B' : '#0D9488',
                              borderRadius: radius.pill,
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                            }}>
                              <Text style={{ fontSize: 10.5, color: esDistinto ? '#D97706' : '#0D9488', fontWeight: '800' }}>
                                {x.tasa_abierta ? '▲ Cerrar' : '✏️ Cambiar tasa'}
                              </Text>
                            </View>
                          </TouchableOpacity>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {esDistinto && rate && rate > 0 ? (
                              <TouchableOpacity
                                onPress={() => recomputarDesdeBcv(x.key, 'USD')}
                                style={{
                                  backgroundColor: colors.surface,
                                  borderWidth: 1,
                                  borderColor: colors.brand,
                                  borderRadius: radius.pill,
                                  paddingHorizontal: 8,
                                  paddingVertical: 3,
                                }}
                              >
                                <Text style={{ fontSize: 10.5, color: colors.brandText, fontWeight: '800' }}>
                                  🔄 Usar BCV ({rate.toFixed(2)})
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                            {metObj ? (
                              <View style={{ backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                <Text style={{ fontSize: 10, color: '#15803D', fontWeight: '800' }}>
                                  {metObj.icon} Cotizado en: {metObj.label}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>

                        {esSospechosaBaja && rate ? (
                          <Text style={{ fontSize: 11, color: colors.danger, fontWeight: '800' }}>
                            ⚠️ Los Bs de este renglón parecen desactualizados respecto al precio en $ ({tasaItem?.toFixed(2)} Bs/$ vs BCV {rate.toFixed(2)}). Toca «🔄 Usar BCV» o «✏️ Cambiar tasa».
                          </Text>
                        ) : null}

                        {x.tasa_abierta ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
                            <Text style={{ fontSize: 11.5, color: colors.text, fontWeight: '700' }}>
                              Escribe la tasa para este ítem (Bs por $):
                            </Text>
                            <TextInput
                              value={x.tasa_manual !== undefined ? x.tasa_manual : (tasaItem ? fmtClean(tasaItem) : '')}
                              onChangeText={(t) => handleTasaItemChange(x.key, t)}
                              keyboardType="decimal-pad"
                              inputMode="decimal"
                              placeholder={rate ? String(rate) : '0.00'}
                              placeholderTextColor={colors.muted}
                              style={[inp, { width: 120, paddingVertical: 4, paddingHorizontal: 8, textAlign: 'right', fontWeight: '800', fontSize: 13 }]}
                            />
                            {rate && rate > 0 ? (
                              <TouchableOpacity
                                onPress={() => {
                                  recomputarDesdeBcv(x.key, 'USD');
                                  upd(x.key, 'tasa_abierta', false);
                                }}
                                style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                              >
                                <Text style={{ fontSize: 11, color: colors.brandText, fontWeight: '800' }}>
                                  🔄 Volver a BCV ({rate.toFixed(2)})
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}

                  {/* 🧾 Fila de Acciones por Renglón: Exento de IVA y Presupuestos Comparativos */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, flexWrap: 'wrap', gap: 6 }}>
                    {/* Cuadro Exento de IVA (idéntico a Compra Directa) */}
                    <TouchableOpacity
                      onPress={() => upd(x.key, 'exento', !x.exento)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingVertical: 4,
                        paddingHorizontal: 8,
                        borderRadius: radius.sm,
                        backgroundColor: x.exento ? '#E0F2FE' : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: x.exento ? '#0284C7' : colors.border,
                        alignSelf: 'flex-start',
                      }}
                    >
                      <Text style={{ color: x.exento ? '#0369A1' : colors.muted, fontSize: 13, fontWeight: '900' }}>
                        {x.exento ? '☑' : '☐'}
                      </Text>
                      <Text style={{ color: x.exento ? '#0369A1' : colors.text, fontSize: 12, fontWeight: x.exento ? '800' : '600' }}>
                        Exento de IVA
                      </Text>
                    </TouchableOpacity>

                    {/* Botón para desplegar / agregar uno o varios presupuestos en la cotización de este renglón */}
                    <TouchableOpacity
                      onPress={() => upd(x.key, 'presupuestosAbierto', !x.presupuestosAbierto)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        paddingVertical: 4,
                        paddingHorizontal: 10,
                        borderRadius: radius.pill,
                        backgroundColor: (x.presupuestos || []).length > 0 ? '#F3E8FF' : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: (x.presupuestos || []).length > 0 ? '#A855F7' : colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 12 }}>📋</Text>
                      <Text style={{ color: (x.presupuestos || []).length > 0 ? '#7E22CE' : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                        {(x.presupuestos || []).length === 0
                          ? '＋ Cotización / Presupuestos (1 o varios)'
                          : `Presupuestos en cotización (${(x.presupuestos || []).length}) ${x.presupuestosAbierto ? '▲' : '▼'}`}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* 📋 Bloque desplegable de Presupuestos / Cotizaciones múltiples para este producto */}
                  {x.presupuestosAbierto ? (
                    <View style={{ marginTop: 8, padding: spacing.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, gap: spacing.xs }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                          📋 Cotización · Uno o varios Presupuestos
                        </Text>
                        <TouchableOpacity
                          onPress={() => agregarPresupuesto(x.key)}
                          style={{ backgroundColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4 }}
                        >
                          <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800' }}>＋ Agregar presupuesto</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        Puedes registrar uno o varios presupuestos para este objeto, indicando el precio por unidad o el precio total, y adjuntar sus soportes (PDF/fotos). Toca "✓ Elegir este presupuesto" para aplicarlo al ítem.
                      </Text>

                      {(x.presupuestos || []).map((cot, ci) => {
                        const modoCot = cot.modo_precio || 'unidad';
                        const qCot = Math.max(0.0001, parseNum(x.qty) || 1);
                        const uUsdCot = parseNum(cot.precio_usd);
                        const uBsCot = parseNum(cot.precio_bs);
                        const tUsdCot = parseNum(cot.total_usd || '0') || (uUsdCot * qCot);
                        const tBsCot = parseNum(cot.total_bs || '0') || (uBsCot * qCot);
                        return (
                          <View key={cot.id} style={{ backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, padding: spacing.sm, marginTop: 4 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.brandText }}>Presupuesto #{ci + 1}</Text>
                              <TouchableOpacity onPress={() => eliminarPresupuesto(x.key, cot.id)}>
                                <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>🗑 Quitar</Text>
                              </TouchableOpacity>
                            </View>

                            <TextInput
                              value={cot.proveedor}
                              onChangeText={(t) => actualizarPresupuesto(x.key, cot.id, 'proveedor', t)}
                              placeholder="Nombre del proveedor o tienda (ej. Repuestos El Sol)"
                              placeholderTextColor={colors.muted}
                              style={[inp, { fontSize: 12, marginBottom: 4 }]}
                            />

                            {/* 💳 Método de Pago de este presupuesto */}
                            <View style={{ marginTop: 2, marginBottom: 6 }}>
                              <Text style={{ fontSize: 10, color: colors.muted, marginBottom: 3, fontWeight: '700' }}>
                                💳 Condición / Método de Pago:
                              </Text>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                                {METODOS_PAGO_COTIZACION.map((m) => {
                                  const active = (cot.metodo_pago || 'efectivo_usd') === m.key;
                                  return (
                                    <TouchableOpacity
                                      key={m.key}
                                      onPress={() => actualizarPresupuesto(x.key, cot.id, 'metodo_pago', m.key)}
                                      style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                        paddingHorizontal: 8,
                                        paddingVertical: 3,
                                        borderRadius: radius.pill,
                                        borderWidth: 1,
                                        borderColor: active ? colors.brand : colors.border,
                                        backgroundColor: active ? (isDark ? '#1E293B' : '#EFF6FF') : colors.surfaceAlt,
                                      }}
                                    >
                                      <Text style={{ fontSize: 11 }}>{m.icon}</Text>
                                      <Text style={{ fontSize: 10.5, fontWeight: active ? '800' : '600', color: active ? colors.brandText : colors.text }}>
                                        {m.label}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>

                            {/* 🎯 Selector: Precio por Unidad vs Precio Total en este presupuesto */}
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                              <Text style={{ fontSize: 10, color: colors.muted, fontWeight: '700' }}>Modo de precio:</Text>
                              <View style={{ flexDirection: 'row', gap: 4 }}>
                                <TouchableOpacity
                                  onPress={() => cambiarModoPrecioPresupuesto(x.key, cot.id, 'unidad')}
                                  style={{
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                    borderRadius: radius.pill,
                                    borderWidth: 1,
                                    borderColor: modoCot === 'unidad' ? colors.brand : colors.border,
                                    backgroundColor: modoCot === 'unidad' ? colors.brand : colors.surfaceAlt,
                                  }}
                                >
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: modoCot === 'unidad' ? colors.brandContrast : colors.text }}>
                                    🎯 Por Unidad (c/u)
                                  </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => cambiarModoPrecioPresupuesto(x.key, cot.id, 'total')}
                                  style={{
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                    borderRadius: radius.pill,
                                    borderWidth: 1,
                                    borderColor: modoCot === 'total' ? '#7C3AED' : colors.border,
                                    backgroundColor: modoCot === 'total' ? '#7C3AED' : colors.surfaceAlt,
                                  }}
                                >
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: modoCot === 'total' ? '#fff' : colors.text }}>
                                    📦 Precio Total ({qtyFmt(qCot)} {x.unit || 'und'})
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>

                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 10, color: modoCot === 'total' ? '#7C3AED' : colors.muted, fontWeight: '700', marginBottom: 2 }}>
                                  {modoCot === 'total' ? `📦 Total ($ USD)` : `🎯 Unitario c/u ($ USD)`}
                                </Text>
                                <TextInput
                                  value={modoCot === 'total' ? (cot.total_usd ?? cot.precio_usd) : cot.precio_usd}
                                  onChangeText={(t) => actualizarPresupuesto(x.key, cot.id, modoCot === 'total' ? 'total_usd' : 'precio_usd', t)}
                                  keyboardType="numeric"
                                  inputMode="decimal"
                                  placeholder="$ 0.00"
                                  placeholderTextColor={colors.muted}
                                  style={[inp, { textAlign: 'right', fontSize: 12, fontWeight: '700' }]}
                                />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 10, color: colors.muted, fontWeight: '700', marginBottom: 2 }}>
                                  {modoCot === 'total' ? `📦 Total (Bs)` : `🎯 Unitario c/u (Bs)`}
                                </Text>
                                <TextInput
                                  value={modoCot === 'total' ? (cot.total_bs ?? cot.precio_bs) : cot.precio_bs}
                                  onChangeText={(t) => actualizarPresupuesto(x.key, cot.id, modoCot === 'total' ? 'total_bs' : 'precio_bs', t)}
                                  keyboardType="numeric"
                                  inputMode="decimal"
                                  placeholder="Bs 0.00"
                                  placeholderTextColor={colors.muted}
                                  style={[inp, { textAlign: 'right', fontSize: 12, fontWeight: '700' }]}
                                />
                              </View>
                            </View>

                            {/* Resumen automático Unitario y Total del Presupuesto */}
                            {uUsdCot > 0 || uBsCot > 0 || tUsdCot > 0 || tBsCot > 0 ? (
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginTop: 4, backgroundColor: colors.surfaceAlt, paddingHorizontal: 6, paddingVertical: 3, borderRadius: radius.sm }}>
                                <Text style={{ fontSize: 10, color: colors.muted, fontWeight: '700' }}>
                                  Unitario: {usd(uUsdCot)}{uBsCot > 0 ? ` / ${fmtBs(uBsCot)}` : ''} c/u
                                </Text>
                                <Text style={{ fontSize: 10, color: colors.brandText, fontWeight: '800' }}>
                                  Total ({qtyFmt(qCot)} {x.unit || 'und'}): {usd(tUsdCot)}{tBsCot > 0 ? ` / ${fmtBs(tBsCot)}` : ''}
                                </Text>
                              </View>
                            ) : null}

                            {uUsdCot > 0 && uBsCot > 0 ? (
                              <Text style={{ fontSize: 9.5, color: '#0D9488', fontWeight: '700', marginTop: 3 }}>
                                ⚡ Tasa implícita de este presupuesto: {(uBsCot / uUsdCot).toFixed(2)} Bs/$
                              </Text>
                            ) : null}

                            <TextInput
                              value={cot.nota || ''}
                              onChangeText={(t) => actualizarPresupuesto(x.key, cot.id, 'nota', t)}
                              placeholder="Nota: entrega inmediata, garantía, marca, N° de presupuesto…"
                              placeholderTextColor={colors.muted}
                              style={[inp, { fontSize: 11.5, marginTop: 4 }]}
                            />

                            {/* 📎 Soportes / Archivos del presupuesto (uno o varios archivos PDF o fotos) */}
                            <View style={{ marginTop: 6 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                                <Text style={{ fontSize: 10, color: colors.muted, fontWeight: '700' }}>
                                  📎 Soportes del presupuesto ({(cot.archivos || []).length}):
                                </Text>
                                <View style={{ flexDirection: 'row', gap: 6 }}>
                                  <TouchableOpacity
                                    onPress={() => subirArchivoPresupuestoItem(x.key, cot.id, 'camara')}
                                    disabled={subiendoPresupuestoId === cot.id}
                                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 }}
                                  >
                                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.text }}>📷 Foto</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => subirArchivoPresupuestoItem(x.key, cot.id, 'archivo')}
                                    disabled={subiendoPresupuestoId === cot.id}
                                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 3 }}
                                  >
                                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.brandText }}>
                                      {subiendoPresupuestoId === cot.id ? '⏳ Subiendo…' : '📎 Subir PDF / Imagen(es)'}
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                              {(cot.archivos || []).length > 0 ? (
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                                  {(cot.archivos || []).map((arch) => (
                                    <View
                                      key={arch.id}
                                      style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 4,
                                        backgroundColor: colors.surfaceAlt,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        borderRadius: radius.sm,
                                        paddingHorizontal: 6,
                                        paddingVertical: 2,
                                      }}
                                    >
                                      <TouchableOpacity onPress={() => Linking.openURL(arch.url)}>
                                        <Text style={{ fontSize: 10.5, color: colors.brandText, fontWeight: '700' }}>
                                          {arch.kind === 'pdf' ? '📄' : '🖼️'} {arch.name}
                                        </Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity onPress={() => quitarArchivoPresupuestoItem(x.key, cot.id, arch.id)}>
                                        <Text style={{ fontSize: 10.5, color: colors.danger, fontWeight: '900' }}>✕</Text>
                                      </TouchableOpacity>
                                    </View>
                                  ))}
                                </View>
                              ) : null}
                            </View>

                            <TouchableOpacity
                              onPress={() => aplicarPresupuestoAlItem(x.key, cot)}
                              style={{
                                marginTop: 8,
                                alignSelf: 'flex-start',
                                backgroundColor: '#DCFCE7',
                                borderWidth: 1,
                                borderColor: '#16A34A',
                                borderRadius: radius.pill,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: '#15803D', fontSize: 11, fontWeight: '800' }}>
                                ✓ Elegir este presupuesto para el ítem
                              </Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}

                      {(x.presupuestos || []).length === 0 ? (
                        <TouchableOpacity
                          onPress={() => agregarPresupuesto(x.key)}
                          style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.sm, padding: spacing.sm, alignItems: 'center', marginTop: 4 }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>＋ Toca para registrar el primer presupuesto</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Imagen de referencia del producto: sale en el PDF junto a su descripción. */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                    {x.image_url ? (
                      <TouchableOpacity
                        onPress={() => abrirVisorFactura(x.image_url, 'image', `📷 ${x.name || 'Foto de referencia del producto'}`)}
                        activeOpacity={0.75}
                      >
                        <Image
                          source={{ uri: x.image_url }}
                          style={{ width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand }}
                        />
                      </TouchableOpacity>
                    ) : (
                      <View style={{ width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 22 }}>📷</Text>
                      </View>
                    )}
                    <TouchableOpacity onPress={() => subirImagenProducto(x.key)} disabled={subiendoImgKey === x.key} style={{ flex: 1, minWidth: 130, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, alignItems: 'center', opacity: subiendoImgKey === x.key ? 0.6 : 1 }}>
                      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>{subiendoImgKey === x.key ? '⏳ Subiendo…' : x.image_url ? '🖼️ Cambiar imagen' : '🖼️ Imagen del producto'}</Text>
                    </TouchableOpacity>
                    {x.image_url ? (
                      <TouchableOpacity
                        onPress={() => abrirVisorFactura(x.image_url, 'image', `📷 ${x.name || 'Foto de referencia del producto'}`)}
                        style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center' }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>👁️ Ver / Descargar</Text>
                      </TouchableOpacity>
                    ) : null}
                    {x.image_url ? (
                      <TouchableOpacity onPress={() => upd(x.key, 'image_url', '')} style={{ paddingHorizontal: spacing.xs, paddingVertical: spacing.xs }}><Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>Quitar</Text></TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Asignación individual de proveedor por renglón (Multi-proveedor con checkbox y buscador vertical) */}
                  <ItemSupplierPicker
                    supplierId={x.supplier_id}
                    supplierName={x.supplier_name}
                    suppliers={suppliers}
                    onSelect={(id, name) => {
                      upd(x.key, 'supplier_id', id);
                      upd(x.key, 'supplier_name', name);
                    }}
                  />
                </Card>
              );
            })}

            {/* 🧾 Desglose Financiero con IVA idéntico a Compra Directa */}
            {rows.length ? (
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>IVA %</Text>
                  <TextInput
                    value={alicuotaIva}
                    onChangeText={setAlicuotaIva}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    placeholder="16"
                    placeholderTextColor={colors.muted}
                    style={{
                      width: 80,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      color: colors.text,
                      fontSize: 13,
                      textAlign: 'right',
                      fontWeight: '800',
                    }}
                  />
                  <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>
                    Nace en 16%. Colócalo en 0 si el requerimiento completo no lleva IVA.
                  </Text>
                </View>

                {(() => {
                  const subUsd = createSubtotalUsd;
                  const baseUsd = createBaseImponibleUsd;
                  const exentoUsd = createExentoUsd;
                  const alic = createAlicuotaNum;
                  const ivaUsd = createIvaUsd;
                  const totalUsd = createTotalUsd;

                  const subBs = createSubtotalBs;
                  const baseBs = createBaseImponibleBs;
                  const exentoBs = createExentoBs;
                  const ivaBs = createIvaBs;
                  const totalBs = createTotalBs;

                  const fila = (label: string, usdVal: number, bsVal: number, highlight?: boolean, esTotal?: boolean) => {
                    return (
                      <View
                        key={label}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: esTotal ? 8 : 3,
                          paddingTop: esTotal ? 6 : 0,
                          borderTopWidth: esTotal ? 1.5 : 0,
                          borderTopColor: colors.border,
                        }}
                      >
                        <Text
                          style={{
                            color: esTotal ? colors.text : (highlight ? '#0369A1' : colors.muted),
                            fontSize: esTotal ? 14 : 12,
                            fontWeight: esTotal ? '900' : (highlight ? '700' : '600'),
                          }}
                        >
                          {label}
                        </Text>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text
                            style={{
                              color: esTotal ? colors.brandText : colors.text,
                              fontSize: esTotal ? 16 : 13,
                              fontWeight: esTotal ? '900' : '700',
                              fontVariant: ['tabular-nums'],
                            }}
                          >
                            {usd(usdVal)}
                          </Text>
                          {bsVal > 0 || (rate && rate > 0) ? (
                            <Text
                              style={{
                                color: colors.muted,
                                fontSize: esTotal ? 11.5 : 10.5,
                                fontVariant: ['tabular-nums'],
                              }}
                            >
                              {fmtBs(bsVal)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  };

                  return (
                    <View style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                      {fila('Subtotal', subUsd, subBs)}
                      {exentoUsd > 0 || exentoBs > 0 ? fila('Exento de IVA', exentoUsd, exentoBs, true) : null}
                      {exentoUsd > 0 || exentoBs > 0 ? fila('Base imponible (gravada)', baseUsd, baseBs) : null}
                      {fila(`IVA (${alic}%)`, ivaUsd, ivaBs)}
                      {fila('TOTAL ESTIMADO', totalUsd, totalBs, false, true)}
                      <IslrRetencionField
                        activo={islrCfg.activo}
                        codigo={islrCfg.codigo}
                        pct={islrCfg.pct}
                        onChange={setIslrCfg}
                        empresaNombre={
                          (empresaPagadoraId || companyId)
                            ? (companies.find((c) => c.id === (empresaPagadoraId || companyId))?.name ?? null)
                            : null
                        }
                        totalFacturaUsd={totalUsd}
                        baseImponibleUsd={subUsd}
                        alicuotaIva={alic}
                        tasaBs={rate}
                        totalFacturaBs={totalBs > 0 ? totalBs : null}
                      />
                    </View>
                  );
                })()}
              </Card>
            ) : <EmptyState title="Sin productos" subtitle="Agrega productos del inventario o nuevos." />}

            {/* ⚖️ Cotizaciones Comparativas del Requerimiento (1 o varias ofertas desde la creación/edición) */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>
                ⚖️ Cotizaciones Comparativas (1 o varias ofertas)
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 4 }}>
                Registra aquí 2 o más cotizaciones de distintos proveedores (en USD, Bs., EUR, COP…) con sus PDFs o fotos. La oferta elegida actualiza el proveedor y los precios de los ítems automáticamente.
              </Text>
              <ComparativaCotizacionesBox
                cotizaciones={draftCotizacionesReqEfectivas}
                rateBcv={rate || 0}
                canManage
                canSelectWinner
                onOpenModal={() => setDraftCotModalReqOpen(true)}
                onSelectWinner={async (ganadora, todas) => {
                  await aplicarCotizacionesEnDraftReq(todas, ganadora);
                  toast.success(`Oferta de "${ganadora.supplier_name}" aplicada al requerimiento.`);
                }}
                onOpenFile={(url, label) => {
                  const esPdf = /\.pdf($|\?|#)/i.test(url);
                  abrirVisorFactura(url, esPdf ? 'pdf' : 'image', label || 'Cotización adjunta');
                }}
              />
            </Card>

            {/* Adjuntar FORMATOS (imágenes o PDFs múltiples): cotizaciones, fotos del repuesto, planillas… */}
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>📎 Formatos y Soportes (opcional)</Text>
                {formatos.length > 0 ? (
                  <View style={{ backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: '#1D4ED8', fontSize: 11, fontWeight: '800' }}>{formatos.length} archivo(s)</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
                Puedes subir dos o más archivos (cotizaciones en PDF, fotos del repuesto, presupuestos escaneados). El jefe podrá revisarlos y descargarlos.
              </Text>

              {formatos.length > 0 ? (
                <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
                  {formatos.map((fmt, idx) => (
                    <View
                      key={fmt.id || idx}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing.sm,
                        backgroundColor: colors.surfaceAlt,
                        borderRadius: radius.md,
                        padding: spacing.xs,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      {fmt.kind === 'image' ? (
                        <Image source={{ uri: fmt.url }} style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.surface }} />
                      ) : (
                        <View style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: '#EFF6FF', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 24 }}>📄</Text>
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {fmt.name || `Formato ${idx + 1}`}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                          {fmt.kind === 'pdf' ? 'Documento PDF' : 'Imagen'} · Adjunto #{idx + 1}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => quitarFormato(fmt.id)}
                        style={{ padding: spacing.xs }}
                      >
                        <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️ Quitar</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  onPress={adjuntarFormatoNuevo}
                  disabled={subiendoNuevo}
                  style={{
                    flex: 1,
                    minWidth: 140,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                    backgroundColor: colors.surfaceAlt,
                    opacity: subiendoNuevo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>
                    {subiendoNuevo ? '⏳ Subiendo…' : '＋ Adjuntar archivo(s)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={tomarFotoFormatoNuevo}
                  disabled={subiendoNuevo}
                  style={{
                    flex: 1,
                    minWidth: 110,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm,
                    alignItems: 'center',
                    backgroundColor: colors.surfaceAlt,
                    opacity: subiendoNuevo ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                    📷 Tomar foto
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>

            {/* 💳 CONDICIONES DE PAGO DE ESTA COMPRA — viaja automáticamente a Por Pagar */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>
                💳 Condiciones de pago de esta compra (opcional)
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
                Cada compra o requerimiento puede tener sus propias condiciones. Se mostrarán directo en Cuentas por Pagar para quien realiza el pago.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                {CONDICIONES_PAGO_CHIPS.map((chipLabel) => {
                  const activo = condicionesPago.toUpperCase().includes(chipLabel.toUpperCase());
                  return (
                    <TouchableOpacity
                      key={chipLabel}
                      onPress={() => setCondicionesPago(toggleChipCondicionPago(condicionesPago, chipLabel))}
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
                placeholder="Ej. 50% adelanto y 50% contra entrega · Transferencia Bs BCV…"
                placeholderTextColor={colors.muted}
                style={inp}
              />
            </Card>

            {/* 📋 PLAN DE PAGO (02-nov-2026): cómo se paga cada parte (base en $, IVA en Bs, USDT…). Pasa solo a Por Pagar. */}
            {PLAN_PAGO_ACTIVO ? (
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>📋 Plan de pago (opcional)</Text>
                  <TouchableOpacity onPress={() => setPlanFormOpen(true)} style={{ borderWidth: 1, borderColor: colors.brand, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: spacing.md }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{planForm ? '✏️ Editar plan' : '+ Definir cómo se paga'}</Text>
                  </TouchableOpacity>
                </View>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                  Si una parte se paga en Bs y otra en $, USDT o Zelle (por ejemplo la base en $ y el IVA en Bs a tasa BCV). Pasa solo a Por Pagar y al mensaje de pago.
                </Text>
                {planForm ? (
                  <View style={{ marginTop: spacing.xs, gap: 2 }}>
                    {planForm.partes.map((pp, i) => (
                      <Text key={pp.id} style={{ color: colors.text, fontSize: 12 }}>{i + 1}) {lineaParte(pp, createAlicuotaNum)}</Text>
                    ))}
                    {/* 📌 26-nov-2026: si se actualizó a hoy, se dice qué tasa tenía antes. */}
                    {(() => {
                      const pOrig = (planForm.original?.partes || []).find((p) => (p.tasa_tipo ?? 'bcv') === 'bcv' && Number(p.tasa) > 0);
                      if (!pOrig) return null;
                      return (
                        <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>
                          📌 Plan original: tasa BCV {Number(pOrig.tasa).toFixed(2)} Bs/$ · se conserva al guardar.
                        </Text>
                      );
                    })()}
                    {validarPlan(planForm.partes, createTotalUsd) ? (
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>
                        ⚠️ {validarPlan(planForm.partes, createTotalUsd)} Edítalo: el total cambió.
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </Card>
            ) : null}

            {/* 📝 OBSERVACIONES — al final, como se pidió: «un espacio de
                observaciones para escribir cualquier cosa que necesite o
                información adicional». Sale impreso al final del formato. */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 2 }}>📝 Observaciones (opcional)</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>Cualquier información adicional. Sale al final del formato que ve el jefe.</Text>
              <TextInput
                value={observaciones}
                onChangeText={setObservaciones}
                placeholder="Escribe aquí lo que haga falta…"
                placeholderTextColor={colors.muted}
                multiline
                style={[inp, { minHeight: 80, textAlignVertical: 'top' }]}
              />
            </Card>

            {formErr ? (
              <View style={{ marginTop: spacing.sm, backgroundColor: colors.dangerSoftBg, borderWidth: 1, borderColor: colors.dangerSoftBorder, borderRadius: radius.md, padding: spacing.sm }}>
                <Text style={{ color: colors.dangerSoftText, fontWeight: '700', fontSize: 13 }}>⚠️ {formErr}</Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity onPress={() => { setCreateOpen(false); limpiarForm(); }} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity onPress={crear} disabled={busy} style={{ flex: 2, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}><Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : (editId ? '💾 Guardar cambios' : '📤 Enviar al jefe')}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Vista previa del FORMATO adjunto (imagen o PDF) + descarga (soporte de 1 o más formatos) ── */}
      <Modal visible={!!previewReq} animationType="fade" transparent onRequestClose={() => setPreviewReq(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, maxHeight: '90%', overflow: 'hidden' }}>
            {(() => {
              const reqFormatos = previewReq ? extraerFormatosAdjuntos(previewReq) : [];
              const safeIndex = Math.min(Math.max(0, previewIndex), Math.max(0, reqFormatos.length - 1));
              const currentFmt = reqFormatos[safeIndex] || (previewReq?.attachment_url ? {
                id: 'legado',
                url: previewReq.attachment_url,
                kind: previewReq.attachment_type || 'image',
                name: previewReq.attachment_name || 'Formato',
              } : null);

              return (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <View style={{ flex: 1, marginRight: spacing.sm }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>
                        📎 {currentFmt?.name || previewReq?.attachment_name || 'Formato'}
                      </Text>
                      {reqFormatos.length > 1 ? (
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 1 }}>
                          Archivo {safeIndex + 1} de {reqFormatos.length}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity onPress={() => setPreviewReq(null)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 16 }}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Pestañas para alternar entre formatos si hay más de 1 */}
                  {reqFormatos.length > 1 ? (
                    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingVertical: 6, gap: 6 }}>
                        {reqFormatos.map((fmt, fIdx) => {
                          const active = fIdx === safeIndex;
                          return (
                            <TouchableOpacity
                              key={fmt.id || fIdx}
                              onPress={() => setPreviewIndex(fIdx)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: radius.pill,
                                backgroundColor: active ? colors.brand : colors.surface,
                                borderWidth: 1,
                                borderColor: active ? colors.brand : colors.border,
                              }}
                            >
                              <Text style={{ fontSize: 11 }}>{fmt.kind === 'pdf' ? '📄' : '🖼️'}</Text>
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: active ? '800' : '600',
                                  color: active ? colors.brandContrast : colors.text,
                                }}
                                numberOfLines={1}
                              >
                                {fmt.name ? (fmt.name.length > 20 ? fmt.name.slice(0, 18) + '…' : fmt.name) : `Adjunto ${fIdx + 1}`}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  ) : null}

                  <ScrollView style={{ padding: spacing.md }}>
                    {currentFmt?.url ? (
                      currentFmt.kind === 'pdf' ? (
                        Platform.OS === 'web'
                          ? React.createElement('iframe', { src: currentFmt.url, style: { width: '100%', height: '65vh', border: 'none', borderRadius: 8 } })
                          : <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', paddingVertical: spacing.md }}>Toca "⬇️ Descargar / Abrir" para ver el PDF.</Text>
                      ) : (
                        <Image source={{ uri: currentFmt.url }} style={{ width: '100%', height: 420, borderRadius: radius.md }} resizeMode="contain" />
                      )
                    ) : (
                      <Text style={{ color: colors.muted, textAlign: 'center', paddingVertical: spacing.lg }}>
                        No hay archivo disponible para visualizar.
                      </Text>
                    )}
                  </ScrollView>

                  <View style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', gap: spacing.sm }}>
                    {reqFormatos.length > 1 && safeIndex > 0 ? (
                      <TouchableOpacity
                        onPress={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                        style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700' }}>◀ Anterior</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => {
                        if (currentFmt) {
                          descargarFormato(
                            {
                              ...previewReq!,
                              attachment_url: currentFmt.url,
                              attachment_name: currentFmt.name,
                              attachment_type: currentFmt.kind,
                            },
                            currentFmt
                          );
                        }
                      }}
                      style={{ flex: 1, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>⬇️ Descargar archivo</Text>
                    </TouchableOpacity>
                    {currentFmt?.url ? (
                      <TouchableOpacity
                        onPress={() => {
                          if (Platform.OS === 'web') {
                            window.open(currentFmt.url, '_blank', 'noopener,noreferrer');
                          } else {
                            Linking.openURL(currentFmt.url);
                          }
                        }}
                        style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800' }}>↗️ Abrir original</Text>
                      </TouchableOpacity>
                    ) : null}
                    {reqFormatos.length > 1 && safeIndex < reqFormatos.length - 1 ? (
                      <TouchableOpacity
                        onPress={() => setPreviewIndex((i) => Math.min(reqFormatos.length - 1, i + 1))}
                        style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Siguiente ▶</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* ── Recibir en inventario ── */}
      <Modal visible={!!recvFor} animationType="slide" onRequestClose={() => setRecvFor(null)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>Recibir en inventario</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>Confirma la cantidad y el PRECIO REAL de compra de cada producto. Se registrará como ENTRADA (los nuevos se crean solos). {recvFor?.code ?? ''}</Text>
            {recvRows.map((it, idx) => {
              const otra = it.currency === 'USD' ? fmtBs(bsFromUsd(parseNum(it.price), rate || 0)) : usd(usdFromBs(parseNum(it.price), rate || 0));
              const origName = it.original_name || it.name;
              const nombreCambiado = norm(it.name) !== norm(origName);
              return (
                <Card key={idx}>
                  {/* 🔢 Numerado igual que el requerimiento y su PDF, con nombre editable para ajustar según factura real (1 o varios productos). */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>
                      #{idx + 1} · ✏️ Nombre / descripción real del producto (según factura)
                    </Text>
                    <Text style={{ color: it.product_id ? colors.brandText : colors.success, fontSize: 11, fontWeight: '800' }}>
                      {it.product_id ? '· EN CATÁLOGO' : '· NUEVO'}
                    </Text>
                  </View>
                  <TextInput
                    value={it.name}
                    onChangeText={(t) => setRecvRows((p) => p.map((r, i) => i === idx ? { ...r, name: t.toUpperCase() } : r))}
                    placeholder="Nombre exacto del producto recibido (ej: BOTAS DE SEGURIDAD MARCA X)…"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="characters"
                    style={[inp, { fontWeight: '800', fontSize: 13.5 }]}
                  />
                  {nombreCambiado ? (
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>
                      Pedido original en requerimiento: <Text style={{ fontWeight: '700', color: colors.text }}>{origName}</Text>
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: 6, alignItems: 'flex-end' }}>
                    <View style={{ width: 70 }}><Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Cantidad</Text><TextInput value={it.qty} onChangeText={(t) => setRecvRows((p) => p.map((r, i) => i === idx ? { ...r, qty: onlyDecimal(t) } : r))} keyboardType="numeric" inputMode="decimal" style={[inp, { textAlign: 'center' }]} /></View>
                    <View style={{ flex: 1 }}><Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Precio real (unit.)</Text><TextInput value={it.price} onChangeText={(t) => setRecvRows((p) => p.map((r, i) => i === idx ? { ...r, price: onlyDecimal(t) } : r))} keyboardType="numeric" inputMode="decimal" style={[inp, { textAlign: 'right' }]} /></View>
                    <TouchableOpacity onPress={() => setRecvRows((p) => p.map((r, i) => i === idx ? { ...r, currency: r.currency === 'USD' ? 'VES' : 'USD' } : r))} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                      <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{it.currency === 'USD' ? '$' : 'Bs'}</Text>
                    </TouchableOpacity>
                  </View>
                  {parseNum(it.price) > 0 && rate ? <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4, textAlign: 'right' }}>≈ {otra} c/u</Text> : null}
                  <View style={{ marginTop: 6 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>📝 Nota del producto (opcional)</Text>
                    <TextInput
                      value={it.note || ''}
                      onChangeText={(t) => setRecvRows((p) => p.map((r, i) => i === idx ? { ...r, note: t } : r))}
                      placeholder="Ej: marca recibida, presentación, serial o detalle de este ítem…"
                      placeholderTextColor={colors.muted}
                      style={[inp, { fontSize: 12 }]}
                    />
                  </View>
                </Card>
              );
            })}

            {/* 🧾 Carga de Factura de Compra / Soporte Fiscal y Nota de Recepción (Para Almacén y Cuentas por Pagar) */}
            <Card style={{ marginTop: spacing.sm, borderWidth: 1.5, borderColor: '#0284C7', backgroundColor: '#F0F9FF' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Text style={{ fontSize: 16 }}>🧾</Text>
                <Text style={{ color: '#0369A1', fontWeight: '800', fontSize: 13 }}>
                  Factura de Compra / Soporte Fiscal
                </Text>
              </View>
              <Text style={{ color: '#075985', fontSize: 11.5, marginBottom: spacing.xs }}>
                Ingresa los datos de la factura para que queden registrados en Almacén y en Cuentas por Pagar no tenga que volver a subirlos.
              </Text>

              <Text style={{ color: '#0C4A6E', fontSize: 11, fontWeight: '700', marginBottom: 2 }}>
                N° de Factura / Control:
              </Text>
              <TextInput
                value={recvFacturaNumero}
                onChangeText={setRecvFacturaNumero}
                placeholder="Ej: FACT-009842 o CTRL-1102"
                placeholderTextColor="#94A3B8"
                style={[inp, { backgroundColor: '#fff', marginBottom: spacing.xs }]}
              />

              <Text style={{ color: '#0C4A6E', fontSize: 11, fontWeight: '700', marginBottom: 2 }}>
                Foto o Documento PDF de la Factura:
              </Text>
              {recvFacturaArchivos.map((a, i) => (
                <View key={`${a.url}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: '#BAE6FD', marginBottom: spacing.xs }}>
                  {a.tipo === 'pdf' ? (
                    <Text style={{ fontSize: 20 }}>📄</Text>
                  ) : (
                    <Image source={{ uri: a.url }} style={{ width: 40, height: 40, borderRadius: 4 }} resizeMode="cover" />
                  )}
                  <Text style={{ flex: 1, fontSize: 12, color: '#0F172A' }} numberOfLines={1}>#{i + 1} {a.nombre || 'Factura adjunta'}</Text>
                  <TouchableOpacity onPress={() => setRecvFacturaArchivos((prev) => prev.filter((_, j) => j !== i))}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Quitar</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {(
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => subirFacturaRecibir('camara')}
                    disabled={recvSubiendoFactura}
                    style={{ flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#0284C7', paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', opacity: recvSubiendoFactura ? 0.6 : 1 }}
                  >
                    <Text style={{ color: '#0284C7', fontWeight: '700', fontSize: 12 }}>
                      {recvSubiendoFactura ? '⏳ Subiendo…' : recvFacturaArchivos.length ? '📷 + Otra foto' : '📷 Tomar Foto'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => subirFacturaRecibir('archivo')}
                    disabled={recvSubiendoFactura}
                    style={{ flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#0284C7', paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', opacity: recvSubiendoFactura ? 0.6 : 1 }}
                  >
                    <Text style={{ color: '#0284C7', fontWeight: '700', fontSize: 12 }}>
                      {recvSubiendoFactura ? '⏳ Subiendo…' : '🖼️ Galería / PDF (varias)'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={{ color: '#0C4A6E', fontSize: 11, fontWeight: '700', marginTop: 4, marginBottom: 2 }}>
                📝 Nota / Observación de Recepción (opcional):
              </Text>
              <TextInput
                value={recvNota}
                onChangeText={setRecvNota}
                placeholder="Ej: Recibido conforme en almacén, entregado por chofer, observación de la factura o recepción…"
                placeholderTextColor="#94A3B8"
                multiline
                style={[inp, { backgroundColor: '#fff', minHeight: 62, textAlignVertical: 'top' }]}
              />
            </Card>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity onPress={() => setRecvFor(null)} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity onPress={recibir} disabled={recvBusy} style={{ flex: 2, backgroundColor: colors.success, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: recvBusy ? 0.6 : 1 }}><Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{recvBusy ? 'Recibiendo…' : '📥 Confirmar entrada'}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── 🚀 Modal: Entrega Directa / Consumo en Campo (sin almacén) ── */}
      <Modal visible={Boolean(entregaDirectaFor)} animationType="slide" onRequestClose={() => setEntregaDirectaFor(null)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xl }}>
            <SectionTitle>🚀 Entrega Directa / Consumo en Campo</SectionTitle>
            {entregaDirectaFor ? (
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, marginBottom: spacing.xs }}>
                {entregaDirectaFor.code || 'REQ'}{entregaDirectaFor.title ? ` — ${entregaDirectaFor.title}` : ''}
              </Text>
            ) : null}

            <Card style={{ backgroundColor: '#EEF2FF', borderColor: '#6366F1', borderWidth: 1.5, marginBottom: spacing.md }}>
              <Text style={{ color: '#312E81', fontWeight: '800', fontSize: 13, marginBottom: 4 }}>
                ℹ️ ¿Qué hace esta opción?
              </Text>
              <Text style={{ color: '#3730A3', fontSize: 12, lineHeight: 18 }}>
                Cierra el requerimiento como entregado/consumido directamente en obra o maquinaria.{' '}
                <Text style={{ fontWeight: '800' }}>NO suma existencias al stock físico del almacén</Text> y queda registrado en el historial y reportes.
              </Text>
            </Card>

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
              👤 ¿Quién recibió el material o servicio en campo? *
            </Text>
            <TextInput
              value={edReceptor}
              onChangeText={setEdReceptor}
              placeholder="Ej: Carlos Pérez (Mecánico) / Chofer / Frente de obra"
              placeholderTextColor={colors.muted}
              style={[inp, { marginBottom: spacing.md }]}
            />

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
              🚜 Maquinaria (con placa) o Frente de destino
            </Text>
            <TextInput
              value={edMaquinaria}
              onChangeText={setEdMaquinaria}
              placeholder="Ej: Retroexcavadora 2269 · Placa / Taller / Playa Escondida"
              placeholderTextColor={colors.muted}
              style={[inp, { marginBottom: spacing.md }]}
            />

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
              📝 Nota / Observación de entrega (opcional)
            </Text>
            <TextInput
              value={edNota}
              onChangeText={setEdNota}
              placeholder="Ej: Se compró y se instaló de inmediato en el equipo, sin pasar por almacén."
              placeholderTextColor={colors.muted}
              multiline
              style={[inp, { minHeight: 70, textAlignVertical: 'top', marginBottom: spacing.md }]}
            />

            {/* 🧾 Factura de Compra / Soporte Fiscal (sincronizada con Por Pagar) */}
            <Card style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.brand, borderWidth: 1.5, marginBottom: spacing.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Text style={{ fontSize: 16 }}>🧾</Text>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                  Factura de Compra / Soporte Fiscal (opcional)
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.xs }}>
                Adjunta la factura del proveedor (foto o PDF) para que quede guardada en este requerimiento y sincronizada automáticamente con Cuentas por Pagar («🧾 Con factura»).
              </Text>

              <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700', marginBottom: 3 }}>
                N° de Factura / Control (opcional):
              </Text>
              <TextInput
                value={edFacturaNumero}
                onChangeText={setEdFacturaNumero}
                placeholder="Ej: FACT-009842 o CTRL-1102"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.xs }]}
              />

              <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700', marginBottom: 4 }}>
                Foto o Documento PDF de la Factura:
              </Text>
              {edFacturaArchivos.map((a, i) => (
                <View key={`fac-ed-${a.url}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs }}>
                  {a.tipo === 'pdf' ? (
                    <Text style={{ fontSize: 20 }}>📄</Text>
                  ) : (
                    <Image source={{ uri: a.url }} style={{ width: 42, height: 42, borderRadius: 4 }} resizeMode="cover" />
                  )}
                  <TouchableOpacity onPress={() => abrirVisorFactura(a.url, a.tipo, a.nombre || `Factura #${i + 1}`)} style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, color: colors.brandText, fontWeight: '700' }} numberOfLines={1}>
                      #{i + 1} {a.nombre || 'Factura adjunta'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEdFacturaArchivos((prev) => prev.filter((_, j) => j !== i))}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Quitar</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => subirFacturaEntregaDirecta('camara')}
                  disabled={edSubiendoFactura}
                  style={{ flex: 1, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', opacity: edSubiendoFactura ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                    {edSubiendoFactura ? '⏳ Subiendo…' : edFacturaArchivos.length ? '📷 + Otra Foto de Factura' : '📷 Tomar Foto de Factura'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => subirFacturaEntregaDirecta('archivo')}
                  disabled={edSubiendoFactura}
                  style={{ flex: 1, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', opacity: edSubiendoFactura ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                    {edSubiendoFactura ? '⏳ Subiendo…' : '🖼️ Galería / PDF (Factura)'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>

            <Card style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, marginBottom: spacing.md }}>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', marginBottom: 2 }}>
                📷 Foto o Comprobante de Entrega en Campo (opcional)
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.xs }}>
                Evidencia física de quién recibió el material o servicio en obra/maquinaria (separada de la factura).
              </Text>
              {edSoporteArchivos.map((a, i) => (
                <View key={`${a.url}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs }}>
                  {a.tipo === 'pdf' ? (
                    <Text style={{ fontSize: 20 }}>📄</Text>
                  ) : (
                    <Image source={{ uri: a.url }} style={{ width: 42, height: 42, borderRadius: 4 }} resizeMode="cover" />
                  )}
                  <Text style={{ flex: 1, fontSize: 12, color: colors.text }} numberOfLines={1}>{a.nombre || 'Soporte adjunto'}</Text>
                  <TouchableOpacity onPress={() => setEdSoporteArchivos((prev) => prev.filter((_, j) => j !== i))}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Quitar</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => subirSoporteEntregaDirecta('camara')}
                  disabled={edSubiendoSoporte}
                  style={{ flex: 1, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#4F46E5', paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', opacity: edSubiendoSoporte ? 0.6 : 1 }}
                >
                  <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 12 }}>
                    {edSubiendoSoporte ? '⏳ Subiendo…' : '📷 Tomar Foto Entrega'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => subirSoporteEntregaDirecta('archivo')}
                  disabled={edSubiendoSoporte}
                  style={{ flex: 1, minWidth: 140, backgroundColor: colors.surface, borderWidth: 1, borderColor: '#4F46E5', paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', opacity: edSubiendoSoporte ? 0.6 : 1 }}
                >
                  <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 12 }}>
                    {edSubiendoSoporte ? '⏳ Subiendo…' : '🖼️ Galería / PDF (Entrega)'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <TouchableOpacity
                onPress={() => setEntregaDirectaFor(null)}
                style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmarEntregaDirecta}
                disabled={edBusy}
                style={{ flex: 2, backgroundColor: '#4F46E5', borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: edBusy ? 0.6 : 1 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>
                  {edBusy ? 'Guardando…' : '🚀 Confirmar Entrega Directa'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Datos Financieros del Proveedor (en tiempo real) ── */}
      <Modal visible={modalPagoProvOpen} animationType="slide" onRequestClose={() => setModalPagoProvOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>Datos de Pago del Proveedor</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Registra o actualiza las coordenadas de pago de {provParaPago?.name ?? 'el proveedor'} para agilizar la transición a Tesorería.
            </Text>

            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>🏦 Transferencia Bancaria (Nacional)</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Banco</Text>
              <TextInput value={provBanco} onChangeText={setProvBanco} placeholder="Ej. Banesco, Mercantil, BDV…" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Número de Cuenta (20 dígitos)</Text>
              <TextInput value={provNumCuenta} onChangeText={(t) => setProvNumCuenta(t.replace(/\D/g, '').slice(0, 20))} keyboardType="numeric" placeholder="0134..." placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Tipo de Cuenta</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: 6 }}>
                {(['Corriente', 'Ahorro'] as const).map((tipo) => (
                  <TouchableOpacity key={tipo} onPress={() => setProvTipoCuenta(tipo)} style={{ flex: 1, paddingVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: provTipoCuenta === tipo ? colors.brand : colors.border, backgroundColor: provTipoCuenta === tipo ? colors.brand : colors.surfaceAlt, alignItems: 'center' }}>
                    <Text style={{ color: provTipoCuenta === tipo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{tipo}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Nombre del Titular</Text>
              <TextInput value={provTitular} onChangeText={setProvTitular} autoCapitalize="words" placeholder="Nombre de la empresa o titular" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Cédula / RIF del Titular</Text>
              <TextInput value={provDocTitular} onChangeText={setProvDocTitular} autoCapitalize="none" placeholder="J-12345678-9 o V-12345678" placeholderTextColor={colors.muted} style={inp} />
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>📱 Pago Móvil</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Banco Pago Móvil</Text>
              <TextInput value={provPagoMovilBanco} onChangeText={setProvPagoMovilBanco} autoCapitalize="words" placeholder="Ej. Banesco, BDV, Mercantil…" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Teléfono Pago Móvil</Text>
              <TextInput value={provPagoMovilTel} onChangeText={setProvPagoMovilTel} keyboardType="phone-pad" placeholder="0414-1234567" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6 }]} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Cédula / RIF Pago Móvil</Text>
              <TextInput value={provPagoMovilDoc} onChangeText={setProvPagoMovilDoc} autoCapitalize="none" placeholder="V-12345678 o J-12345678-9" placeholderTextColor={colors.muted} style={inp} />
            </Card>

            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>🟡 Billetera Digital (Binance Pay / Cripto)</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Binance Pay ID / Correo</Text>
              <TextInput value={provBinanceId} onChangeText={setProvBinanceId} autoCapitalize="none" keyboardType="email-address" placeholder="Binance ID o correo de cuenta" placeholderTextColor={colors.muted} style={[inp, { marginBottom: 6, textTransform: 'none' }]} {...rawCaseField} />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Notas adicionales de pago (opcional)</Text>
              <TextInput value={provNotasPago} onChangeText={setProvNotasPago} autoCapitalize="none" placeholder="Instrucciones especiales de pago…" placeholderTextColor={colors.muted} multiline style={[inp, { minHeight: 50, textAlignVertical: 'top', textTransform: 'none' }]} {...rawCaseField} />
            </Card>

            {/* 📸 Captura de Pago / Billetera TRX / Tron / QR */}
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                  📸 Captura de Billetera TRX / Tron / QR Banco
                </Text>
                {provPaymentPhotoUrl ? (
                  <View style={{ backgroundColor: '#064E3B', borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ color: '#34D399', fontSize: 10, fontWeight: '800' }}>✓ Adjuntada</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
                Captura de pantalla de la billetera (TRC-20, TRX, Tron, QR bancario) enviada por el proveedor.
              </Text>

              {provPaymentPhotoUrl ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceAlt, padding: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, marginBottom: 8 }}>
                  <Image
                    source={{ uri: provPaymentPhotoUrl }}
                    style={{ width: 56, height: 56, borderRadius: 6, backgroundColor: '#000' }}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                      {provPaymentPhotoName || 'Captura de pago / QR'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                      <TouchableOpacity
                        onPress={() => setVisorCapturaProv({ url: provPaymentPhotoUrl, name: provPaymentPhotoName })}
                        style={{ backgroundColor: colors.brand, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm }}
                      >
                        <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800' }}>👁️ Ver grande</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          setProvPaymentPhotoUrl('');
                          setProvPaymentPhotoName('');
                        }}
                        style={{ backgroundColor: colors.dangerSoftBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.dangerSoftBorder }}
                      >
                        <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕ Quitar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  disabled={subiendoCapturaProv}
                  onPress={tomarFotoCapturaProv}
                  style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                >
                  <Text style={{ fontSize: 14 }}>📷</Text>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                    {subiendoCapturaProv ? 'Cargando…' : 'Tomar Foto'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={subiendoCapturaProv}
                  onPress={subirCapturaProvArchivo}
                  style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                >
                  <Text style={{ fontSize: 14 }}>📎</Text>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                    {subiendoCapturaProv ? 'Subiendo…' : 'Subir Captura'}
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity onPress={() => setModalPagoProvOpen(false)} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarPagoProv} disabled={guardandoPagoProv} style={{ flex: 2, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoPagoProv ? 0.6 : 1 }}>
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{guardandoPagoProv ? 'Guardando…' : '💾 Guardar Datos de Pago'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* Visor modal de captura de pago de proveedor */}
      <Modal visible={!!visorCapturaProv} transparent animationType="fade" onRequestClose={() => setVisorCapturaProv(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
          <View style={{ width: '100%', maxWidth: 500, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                📸 {visorCapturaProv?.name || 'Captura de Billetera / QR'}
              </Text>
              <TouchableOpacity onPress={() => setVisorCapturaProv(null)} style={{ padding: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 18, fontWeight: '900' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ alignItems: 'center', padding: spacing.md }}>
              {visorCapturaProv?.url ? (
                <Image
                  source={{ uri: visorCapturaProv.url }}
                  style={{ width: '100%', height: 420, borderRadius: radius.md }}
                  resizeMode="contain"
                />
              ) : null}
            </ScrollView>
            <View style={{ padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              {visorCapturaProv?.url ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(visorCapturaProv.url)}
                  style={{ paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>🔗 Abrir original</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setVisorCapturaProv(null)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.brand }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '700', fontSize: 12 }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: Solicitar Aclaratoria Técnica (Bucle de Cotización) ── */}
      <Modal visible={aclaratoriaOpen} animationType="fade" transparent onRequestClose={() => setAclaratoriaOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>🔄 Solicitud de Información Adicional</Text>
              <TouchableOpacity onPress={() => setAclaratoriaOpen(false)}>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.muted, marginBottom: spacing.sm }}>
              Requerimiento {aclaratoriaTarget?.code ?? ''}: El ticket volverá al departamento solicitante y no podrá ser aprobado hasta recibir las especificaciones técnicas requeridas.
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
              Detalles técnicos requeridos (tolerancias, medidas, fotos, material):
            </Text>
            <TextInput
              value={aclaratoriaMotivo}
              onChangeText={setAclaratoriaMotivo}
              placeholder="Indica qué medidas, tolerancias, dimensiones o especificaciones de catálogo hacen falta para poder cotizar..."
              placeholderTextColor={colors.muted}
              multiline
              style={[inp, { minHeight: 90, textAlignVertical: 'top', marginBottom: spacing.md }]}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <TouchableOpacity onPress={() => setAclaratoriaOpen(false)} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={enviarSolicitudAclaratoria} disabled={aclaratoriaBusy} style={{ flex: 2, backgroundColor: '#D97706', borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: aclaratoriaBusy ? 0.6 : 1 }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>{aclaratoriaBusy ? 'Enviando…' : '⚠️ Enviar Solicitud'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: Responder Aclaratoria Técnica (Solicitante) ── */}
      <Modal visible={respuestaOpen} animationType="fade" transparent onRequestClose={() => setRespuestaOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>📝 Respuesta Técnica de Aclaratoria</Text>
              <TouchableOpacity onPress={() => setRespuestaOpen(false)}>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.muted, marginBottom: spacing.xs }}>
              Requerimiento {respuestaTarget?.code ?? ''}: Ingresa las especificaciones o dimensiones solicitadas por Compras. Al responder, el ticket volverá a la cola de aprobación.
            </Text>
            {respuestaTarget?.aclaratoria_motivo ? (
              <View style={{ backgroundColor: '#FEF3C7', padding: spacing.sm, borderRadius: radius.md, marginBottom: spacing.sm }}>
                <Text style={{ color: '#92400E', fontWeight: '800', fontSize: 11 }}>Información solicitada por Compras:</Text>
                <Text style={{ color: '#B45309', fontSize: 12, marginTop: 2 }}>{respuestaTarget.aclaratoria_motivo}</Text>
              </View>
            ) : null}
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
              Respuesta / Especificaciones técnicas:
            </Text>
            <TextInput
              value={respuestaTexto}
              onChangeText={setRespuestaTexto}
              placeholder="Escribe las dimensiones exactas, tolerancia, material, número de parte o detalles técnicos..."
              placeholderTextColor={colors.muted}
              multiline
              style={[inp, { minHeight: 90, textAlignVertical: 'top', marginBottom: spacing.md }]}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <TouchableOpacity onPress={() => setRespuestaOpen(false)} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={enviarRespuestaAclaratoria} disabled={respuestaBusy} style={{ flex: 2, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: respuestaBusy ? 0.6 : 1 }}>
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{respuestaBusy ? 'Enviando…' : '📤 Enviar Respuesta Técnica'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: Carga de Factura Fiscal / Comercial y Recibo de Pago (Expediente Unificado) ── */}
      <Modal visible={facturaModalOpen} animationType="slide" onRequestClose={() => setFacturaModalOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>🧾 Expediente: Factura y Recibo de Pago</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Requerimiento {facturaTarget?.code ?? ''}: Carga y gestiona en un solo lugar la factura comercial/fiscal y el comprobante de transferencia o recibo de pago para trazabilidad directa con Cuentas por Pagar.
            </Text>

            {/* Tarjeta 1: Factura Fiscal / Comercial */}
            <Card style={{ marginBottom: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.xs }}>
                <Text style={{ fontSize: 16 }}>🧾</Text>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
                  1. Factura Fiscal / Comercial
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                  🏭 Proveedor / Emisor de la Factura (buscar o escribir manualmente):
                </Text>
                <TouchableOpacity
                  onPress={() => setFacturaProvOpen((v) => !v)}
                  style={{
                    backgroundColor: facturaProvOpen ? colors.brand : colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: facturaProvOpen ? colors.brand : colors.border,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                  }}
                >
                  <Text style={{ color: facturaProvOpen ? colors.brandContrast : colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    {facturaProvOpen ? '▲ Cerrar lista de proveedores' : `🔍 Buscar en proveedores (${suppliers.length})`}
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                value={facturaEmpresa}
                onChangeText={(txt) => {
                  setFacturaEmpresa(txt);
                  if (facturaProvOpen) setFacturaProvSearch(txt);
                }}
                placeholder="Escribe manualmente el proveedor/emisor o selecciónalo del catálogo..."
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.xs }]}
              />

              {facturaProvOpen ? (
                <View
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.brand,
                    borderRadius: radius.md,
                    padding: spacing.xs,
                    marginBottom: spacing.sm,
                    maxHeight: 210,
                  }}
                >
                  <TextInput
                    value={facturaProvSearch}
                    onChangeText={setFacturaProvSearch}
                    placeholder="🔍 Filtrar proveedor por nombre o RIF..."
                    placeholderTextColor={colors.muted}
                    style={[inp, { backgroundColor: colors.surface, paddingVertical: 6, fontSize: 12, marginBottom: 6 }]}
                  />
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {suppliers
                      .filter((s) => {
                        if (!facturaProvSearch.trim()) return true;
                        const q = norm(facturaProvSearch);
                        return norm(s.name).includes(q) || (s.rif && norm(s.rif).includes(q));
                      })
                      .slice(0, 40)
                      .map((s) => {
                        const sel = norm(facturaEmpresa) === norm(s.name);
                        return (
                          <TouchableOpacity
                            key={s.id}
                            onPress={() => {
                              setFacturaEmpresa(s.name);
                              setFacturaProvOpen(false);
                            }}
                            style={{
                              paddingVertical: 7,
                              paddingHorizontal: 8,
                              borderRadius: radius.sm,
                              backgroundColor: sel ? colors.brand + '22' : 'transparent',
                              borderBottomWidth: 0.5,
                              borderBottomColor: colors.border,
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <Text style={{ color: sel ? colors.brandText : colors.text, fontWeight: sel ? '800' : '600', fontSize: 12 }}>
                              🏭 {s.name}
                            </Text>
                            {s.rif ? (
                              <Text style={{ color: colors.muted, fontSize: 11 }}>{s.rif}</Text>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                  </ScrollView>
                </View>
              ) : null}

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>N° de Factura / Control</Text>
              <TextInput
                value={facturaNumero}
                onChangeText={setFacturaNumero}
                placeholder="Ej. FACT-00892 o 0001248"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.sm }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Fecha de Emisión (AAAA-MM-DD)</Text>
              <TextInput
                value={facturaFecha}
                onChangeText={setFacturaFecha}
                placeholder="2026-10-26"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.sm }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Nota de la Factura (Opcional)</Text>
              <TextInput
                value={facturaNota}
                onChangeText={setFacturaNota}
                placeholder="Ej. Factura entregada en físico, pendiente retención, observación..."
                placeholderTextColor={colors.muted}
                multiline
                style={[inp, { marginBottom: spacing.sm, minHeight: 54, textAlignVertical: 'top' }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 4 }}>Documento Adjunto (PDF o Imagen de la Factura)</Text>
              {facturaUrl ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm }}>
                  <Text style={{ fontSize: 22 }}>{facturaTipo === 'pdf' ? '📄' : '🖼️'}</Text>
                  <Text style={{ flex: 1, fontSize: 12, color: colors.text }} numberOfLines={1}>
                    {facturaNombre || 'Factura adjunta'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => abrirVisorFactura(facturaUrl, facturaTipo, facturaNombre)}
                    style={{ backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}
                  >
                    <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>Ver</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { setFacturaUrl(null); setFacturaNombre(null); }}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>Quitar</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={tomarFotoFactura}
                    disabled={subiendoFactura}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', opacity: subiendoFactura ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>
                      {subiendoFactura ? '⏳ Subiendo…' : '📷 Tomar Foto'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={subirArchivoFactura}
                    disabled={subiendoFactura}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', opacity: subiendoFactura ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>
                      {subiendoFactura ? '⏳ Subiendo…' : '📎 Subir Archivo/PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>

            {/* Tarjeta 2: Recibo o Comprobante de Pago Bancario */}
            <Card style={{ marginBottom: spacing.sm, borderColor: '#10B981', borderWidth: 1.5 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.xs }}>
                <Text style={{ fontSize: 16 }}>💳</Text>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
                  2. Recibo o Comprobante de Pago Bancario
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
                Registra la transferencia, pago móvil o captura de pago para liquidación.
              </Text>

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>N° de Referencia / Comprobante</Text>
              <TextInput
                value={reciboPagoRef}
                onChangeText={setReciboPagoRef}
                placeholder="Ej. Ref #893421 o Voucher 4410"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.sm }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Método de Pago</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
                {['Transferencia', 'Pago Móvil', 'Binance / USDT', 'Zelle', 'Efectivo'].map((m) => {
                  const sel = reciboPagoMetodo === m;
                  return (
                    <TouchableOpacity
                      key={m}
                      onPress={() => setReciboPagoMetodo(m)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: sel ? '#10B981' : colors.border,
                        backgroundColor: sel ? '#ECFDF5' : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: sel ? '#065F46' : colors.text }}>
                        {m}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Fecha de Pago (AAAA-MM-DD)</Text>
              <TextInput
                value={reciboPagoFecha}
                onChangeText={setReciboPagoFecha}
                placeholder="2026-10-26"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.sm }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Nota del Recibo / Pago (Opcional)</Text>
              <TextInput
                value={reciboPagoNota}
                onChangeText={setReciboPagoNota}
                placeholder="Ej. Abono parcial, pagado desde cuenta Banesco, observación del pago..."
                placeholderTextColor={colors.muted}
                multiline
                style={[inp, { marginBottom: spacing.sm, minHeight: 54, textAlignVertical: 'top' }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 4 }}>Foto o Documento del Recibo / Comprobante</Text>
              {reciboPagoUrl ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ECFDF5', padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: '#10B981', marginBottom: spacing.sm }}>
                  <Text style={{ fontSize: 22 }}>{reciboPagoTipo === 'pdf' ? '📄' : '💳'}</Text>
                  <Text style={{ flex: 1, fontSize: 12, color: '#065F46', fontWeight: '700' }} numberOfLines={1}>
                    {reciboPagoNombre || 'Recibo de pago adjunto'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => abrirVisorFactura(reciboPagoUrl, reciboPagoTipo, reciboPagoNombre || 'Recibo')}
                    style={{ backgroundColor: '#fff', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: '#10B981' }}
                  >
                    <Text style={{ color: '#047857', fontSize: 11, fontWeight: '700' }}>Ver</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => { setReciboPagoUrl(null); setReciboPagoNombre(null); }}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>Quitar</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={tomarFotoReciboPago}
                    disabled={subiendoReciboPago}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#10B981', paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', opacity: subiendoReciboPago ? 0.6 : 1 }}
                  >
                    <Text style={{ color: '#047857', fontWeight: '700', fontSize: 12 }}>
                      {subiendoReciboPago ? '⏳ Subiendo…' : '📷 Foto Recibo'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={subirArchivoReciboPago}
                    disabled={subiendoReciboPago}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#10B981', paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', opacity: subiendoReciboPago ? 0.6 : 1 }}
                  >
                    <Text style={{ color: '#047857', fontWeight: '700', fontSize: 12 }}>
                      {subiendoReciboPago ? '⏳ Subiendo…' : '📎 Subir Archivo/PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity
                onPress={() => setFacturaModalOpen(false)}
                style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardarFacturaModal}
                disabled={guardandoFactura}
                style={{ flex: 2, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoFactura ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                  {guardandoFactura ? 'Guardando…' : '💾 Guardar Expediente'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal: Configuración de Usuario Designado para Aprobar Requerimientos (solo responsables de sistemas) ── */}
      <Modal visible={configModalOpen && puedeVerConfigAprobacion} animationType="fade" transparent onRequestClose={() => setConfigModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, maxHeight: '92%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Text style={{ fontSize: 16 }}>⚙️</Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>
                  Designar Usuario Aprobador de Requerimientos
                </Text>
              </View>
              <TouchableOpacity onPress={() => setConfigModalOpen(false)}>
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11.5, color: colors.muted, marginBottom: spacing.sm }}>
              🔒 Configuración exclusiva de los responsables de sistemas. Elige qué usuario(s) (ej. Gerente General) deben aprobar primero los requerimientos de compra.
            </Text>

            <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled">
              {/* Modo de aplicación: Todos los requerimientos vs Por monto */}
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text, marginBottom: 6 }}>
                1. ¿Cuándo se exige aprobación del usuario designado?
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  onPress={() => { setCfgActivo(true); setCfgExigirEnTodos(true); setCfgMonto('0'); }}
                  style={{
                    flex: 1,
                    minWidth: 180,
                    padding: 10,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: cfgActivo && cfgExigirEnTodos ? colors.brand : colors.border,
                    backgroundColor: cfgActivo && cfgExigirEnTodos ? colors.brand + '18' : colors.surfaceAlt,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: cfgActivo && cfgExigirEnTodos ? colors.brandText : colors.text }}>
                    {cfgActivo && cfgExigirEnTodos ? '● ' : '○ '}En TODOS los requerimientos
                  </Text>
                  <Text style={{ fontSize: 10.5, color: colors.muted, marginTop: 2 }}>
                    Todo requerimiento debe ser aprobado primero por el usuario designado (ej. Gerente General).
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => { setCfgActivo(true); setCfgExigirEnTodos(false); if (parseNum(cfgMonto) <= 0) setCfgMonto('1000'); }}
                  style={{
                    flex: 1,
                    minWidth: 180,
                    padding: 10,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: cfgActivo && !cfgExigirEnTodos ? colors.brand : colors.border,
                    backgroundColor: cfgActivo && !cfgExigirEnTodos ? colors.brand + '18' : colors.surfaceAlt,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: cfgActivo && !cfgExigirEnTodos ? colors.brandText : colors.text }}>
                    {cfgActivo && !cfgExigirEnTodos ? '● ' : '○ '}Solo mayores a un monto ($ USD)
                  </Text>
                  <Text style={{ fontSize: 10.5, color: colors.muted, marginTop: 2 }}>
                    Exige la aprobación especial cuando el requerimiento supere el monto indicado.
                  </Text>
                </TouchableOpacity>
              </View>

              {!cfgExigirEnTodos ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
                    Monto Límite en Dólares (USD):
                  </Text>
                  <TextInput
                    value={cfgMonto}
                    onChangeText={setCfgMonto}
                    keyboardType="numeric"
                    placeholder="1000"
                    placeholderTextColor={colors.muted}
                    style={inp}
                  />
                </View>
              ) : null}

              {/* Selección de Usuario(s) Designado(s) */}
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.text, marginBottom: 4, marginTop: 4 }}>
                2. Usuario(s) Designado(s) para Aprobar Requerimientos:
              </Text>
              <Text style={{ fontSize: 11, color: colors.muted, marginBottom: 6 }}>
                Selecciona de la lista de usuarios registrados o escribe el cargo/nombre (por defecto: Gerente General).
              </Text>

              <TextInput
                value={cfgUserSearch}
                onChangeText={setCfgUserSearch}
                placeholder="🔍 Buscar usuario por nombre, usuario o cargo..."
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: 6, paddingVertical: 6, fontSize: 12 }]}
              />

              <View
                style={{
                  maxHeight: 170,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceAlt,
                  padding: 6,
                  marginBottom: spacing.sm,
                }}
              >
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                  {usuariosSistema
                    .filter((u) => {
                      if (!cfgUserSearch.trim()) return true;
                      const q = norm(cfgUserSearch);
                      return (
                        norm(u.full_name).includes(q) ||
                        (u.username && norm(u.username).includes(q)) ||
                        (u.app_role_name && norm(u.app_role_name).includes(q)) ||
                        (u.role && norm(u.role).includes(q))
                      );
                    })
                    .map((u) => {
                      const sel =
                        cfgAprobadoresIds.includes(u.id) ||
                        cfgAprobadoresNombres.some((n) => norm(n) === norm(u.full_name));
                      return (
                        <TouchableOpacity
                          key={u.id}
                          onPress={() => toggleUsuarioAprobador(u)}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            paddingVertical: 7,
                            paddingHorizontal: 8,
                            borderRadius: radius.sm,
                            backgroundColor: sel ? colors.brand + '22' : 'transparent',
                            borderBottomWidth: 0.5,
                            borderBottomColor: colors.border,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: sel ? colors.brandText : colors.text, fontWeight: sel ? '800' : '600', fontSize: 12 }}>
                              {sel ? '☑ ' : '☐ '}👤 {u.full_name}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                              {u.app_role_name || u.role || 'Usuario'}{u.username ? ` · @${u.username}` : ''}
                            </Text>
                          </View>
                          {sel ? (
                            <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>Designado</Text>
                          ) : null}
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>

              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 4 }}>
                Nombres / Cargos Autorizados (puedes agregar &quot;Gerente General&quot; o separar por coma):
              </Text>
              <TextInput
                value={cfgAprobadoresNombres.join(', ')}
                onChangeText={(t) => setCfgAprobadoresNombres(t.split(',').map((x) => x.trim()).filter(Boolean))}
                placeholder="Ej. Gerente General"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: spacing.sm }]}
              />

              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
                3. Aplica a la Empresa:
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md }}>
                <TouchableOpacity
                  onPress={() => { setCfgEmpresaId(null); setCfgEmpresaNombre('Todas las empresas'); }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: cfgEmpresaId === null ? colors.brand : colors.border,
                    backgroundColor: cfgEmpresaId === null ? colors.surfaceAlt : 'transparent',
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: cfgEmpresaId === null ? colors.brandText : colors.text }}>
                    🌐 Todas las empresas
                  </Text>
                </TouchableOpacity>
                {companies.map((c) => {
                  const sel = cfgEmpresaId === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => { setCfgEmpresaId(c.id); setCfgEmpresaNombre(c.name); }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: sel ? colors.brand : colors.border,
                        backgroundColor: sel ? colors.surfaceAlt : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: sel ? colors.brandText : colors.text }}>
                        🏢 {c.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
              <TouchableOpacity onPress={() => setConfigModalOpen(false)} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={guardarConfigModal} style={{ flex: 2, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>💾 Guardar Aprobador Designado</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Modal: Control Físico de Retiro en Almacén (Falta 3) ── */}
      <Modal visible={despachoModalOpen} animationType="slide" onRequestClose={() => setDespachoModalOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>📦 Retiro / Despacho Físico de Almacén</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Requerimiento {despachoTarget?.code ?? ''}: Registra a qué mecánico o chofer se le entregó el material y para cuál maquinaria o vehículo (código y placa).
            </Text>

            {/* Persona que retira */}
            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                👤 Personal que Retira (Mecánico / Chofer)
              </Text>
              <PersonaRetiroPicker
                valor={{ nombre: retiradoPor, cedula: retiradoCedula, cargo: retiradoCargo, employeeId: retiradoEmployeeId }}
                onChange={(v) => { setRetiradoPor(v.nombre); setRetiradoCedula(v.cedula); setRetiradoCargo(v.cargo); setRetiradoEmployeeId(v.employeeId); }}
                maquinas={machines}
                onElegirMaquina={(id) => setDespachoMaquinariaId((cur) => cur ?? id)}
                inputStyle={inp}
              />
            </Card>

            {/* Maquinaria o Vehículo de Destino (con PLACA y Buscador) */}
            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                🚜 Maquinaria o Vehículo de Destino
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 6 }}>
                Identifica la unidad que recibirá el repuesto mostrando siempre Código y Placa.
              </Text>

              {despachoMaquinariaId ? (() => {
                const selMaq = machines.find((m) => m.id === despachoMaquinariaId);
                return (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#3B82F6', borderRadius: radius.md, padding: 8, marginBottom: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#1E3A8A', fontWeight: '800', fontSize: 12.5 }}>
                        🚜 {selMaq ? machineLabel(selMaq) : 'Maquinaria seleccionada'}
                      </Text>
                      <Text style={{ color: '#2563EB', fontSize: 11 }}>
                        Placa: {selMaq?.plate || 'Sin placa'}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => setDespachoMaquinariaId(null)}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>Cambiar</Text>
                    </TouchableOpacity>
                  </View>
                );
              })() : null}

              <TextInput
                value={maqBusquedaQ}
                onChangeText={setMaqBusquedaQ}
                placeholder="🔎 Buscar maquinaria por código, placa, serial…"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: 6, fontSize: 12 }]}
              />
              <View style={{ maxHeight: 180, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                  {machines
                    .filter((m) => machineMatches(m, maqBusquedaQ))
                    .map((m) => {
                      const isSel = m.id === despachoMaquinariaId;
                      return (
                        <TouchableOpacity
                          key={m.id}
                          onPress={() => {
                            setDespachoMaquinariaId(m.id);
                            setMaqBusquedaQ('');
                          }}
                          style={{
                            padding: 8,
                            borderBottomWidth: 1,
                            borderBottomColor: colors.border,
                            backgroundColor: isSel ? '#DBEAFE' : 'transparent',
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                              {machineLabel(m)}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }}>
                              Placa: <Text style={{ fontWeight: '700', color: colors.brandText }}>{m.plate || 'Sin placa'}</Text>{m.serial ? ` · Serial: ${m.serial}` : ''}
                            </Text>
                          </View>
                          {isSel ? <Text style={{ color: '#2563EB', fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
              </View>
            </Card>

            {/* Detalles de Almacén */}
            <Card>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                📋 Trazabilidad de Entrega
              </Text>

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Almacenista que Despacha</Text>
              <TextInput
                value={despachadoPor}
                onChangeText={setDespachadoPor}
                placeholder="Nombre del almacenista"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: 6 }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Fecha / Hora de Retiro</Text>
              <TextInput
                value={despachoFecha}
                onChangeText={setDespachoFecha}
                placeholder="2026-10-26T14:30:00Z"
                placeholderTextColor={colors.muted}
                style={[inp, { marginBottom: 6 }]}
              />

              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Observaciones / Notas de Entrega</Text>
              <TextInput
                value={despachoNota}
                onChangeText={setDespachoNota}
                placeholder="Ej. Entregado en galpón principal, verificado con mecánico..."
                placeholderTextColor={colors.muted}
                multiline
                style={[inp, { minHeight: 60, textAlignVertical: 'top' }]}
              />
            </Card>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.xl }}>
              <TouchableOpacity
                onPress={() => setDespachoModalOpen(false)}
                style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardarDespachoModal}
                disabled={guardandoDespacho}
                style={{ flex: 2, backgroundColor: '#16A34A', borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: guardandoDespacho ? 0.6 : 1 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>
                  {guardandoDespacho ? 'Guardando…' : '📦 Confirmar Despacho Físico'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* ── Modal de Cotizaciones Múltiples y Multi-Moneda ── */}
      <CotizacionesModal
        visible={cotizacionesModalOpen}
        onClose={() => { setCotizacionesModalOpen(false); setCotizacionesTarget(null); }}
        requirementCode={cotizacionesTarget?.code}
        requirementItems={cotizacionesTarget?.items || []}
        cotizaciones={cotizacionesTarget ? getReqCotizaciones(cotizacionesTarget) : []}
        suppliers={suppliers}
        rateBcv={rate || 0}
        canEdit={cotizacionesTarget ? puedeGestionarCotizacionesReq(cotizacionesTarget) : false}
        onSaveCotizaciones={guardarCotizacionesReq}
      />
      {draftCotModalReqOpen ? (
        <CotizacionesModal
          visible
          onClose={() => setDraftCotModalReqOpen(false)}
          title={editId ? 'Cotizaciones Comparativas del Requerimiento' : 'Cotizaciones Comparativas (Nuevo Requerimiento)'}
          requirementCode={editId ? ((allReqs || []).find((x) => x.id === editId)?.code ?? null) : null}
          requirementItems={draftRequirementItems}
          cotizaciones={draftCotizacionesReqEfectivas}
          suppliers={suppliers}
          rateBcv={rate || 0}
          canEdit
          onSaveCotizaciones={aplicarCotizacionesEnDraftReq}
        />
      ) : null}

      {/* ✏️ Editar factura / comprobante ya subidos (al final: en web gana el último montado) */}
      {soporteEdit ? (
        <EditarSoporteReqModal
          req={soporteEdit.req}
          tipo={soporteEdit.tipo}
          archivosIniciales={soporteEdit.archivos}
          proveedorNombre={suppliers.find((s) => s.id === soporteEdit.req.supplier_id)?.name || null}
          onClose={() => setSoporteEdit(null)}
          onSaved={() => { refetch(); refetchCuentas(); }}
        />
      ) : null}
      {planFormOpen ? (
        <PlanPagoModal
          visible
          titulo={title.trim() || 'Requerimiento'}
          totalUsd={createTotalUsd}
          alicuotaIva={createAlicuotaNum}
          planInicial={planForm}
          tasaBcv={rate}
          onGuardar={async (plan) => { setPlanForm(plan); return true; }}
          onClose={() => setPlanFormOpen(false)}
        />
      ) : null}
      {planReq ? (
        <PlanPagoModal
          visible
          titulo={planReq.req.code || planReq.req.title || 'Requerimiento'}
          totalUsd={planReq.totalUsd}
          alicuotaIva={planReq.alic}
          planInicial={normalizarPlan((planReq.req as any).plan_pago)}
          tasaBcv={rate}
          onGuardar={(plan) => guardarPlanReq(planReq.req, plan)}
          onClose={() => setPlanReq(null)}
        />
      ) : null}

      {/* ── Modal: Visor de Foto de Referencia / Factura / Comprobante (al final para abrirse sobre cualquier otro modal) ── */}
      {facturaViewerOpen ? (
        <Modal visible animationType="fade" transparent onRequestClose={() => setFacturaViewerOpen(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
            <View style={{ width: '100%', maxWidth: 680, backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, maxHeight: '92%', overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={2}>
                  {/^(📷|🧾|📎|🖼️|🔍)/.test(facturaViewerNombre || '') ? facturaViewerNombre : `📷 ${facturaViewerNombre || 'Foto de referencia'}`}
                </Text>
                <TouchableOpacity onPress={() => setFacturaViewerOpen(false)} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 16 }}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ padding: spacing.md }}>
                {facturaViewerUrl ? (
                  facturaViewerTipo === 'pdf' ? (
                    Platform.OS === 'web'
                      ? React.createElement('iframe', { src: facturaViewerUrl, style: { width: '100%', height: '65vh', border: 'none', borderRadius: 8 } })
                      : <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', marginVertical: 20 }}>Toca "⬇️ Descargar" o "↗️ Abrir original" para ver el PDF.</Text>
                  ) : (
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => {
                        if (Platform.OS === 'web') {
                          window.open(facturaViewerUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          Linking.openURL(facturaViewerUrl);
                        }
                      }}
                    >
                      <Image
                        source={{ uri: facturaViewerUrl }}
                        style={{ width: '100%', height: 450, borderRadius: radius.md, backgroundColor: '#0F172A' }}
                        resizeMode="contain"
                      />
                      <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 6 }}>
                        💡 Toca «⬇️ Descargar» para guardar la imagen o «↗️ Abrir original» para hacer zoom completo.
                      </Text>
                    </TouchableOpacity>
                  )
                ) : null}
              </ScrollView>
              <View style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => setFacturaViewerOpen(false)}
                  style={{ flex: 1, minWidth: 90, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
                </TouchableOpacity>
                {facturaViewerUrl ? (
                  <>
                    <TouchableOpacity
                      onPress={() => descargarArchivoUrl(facturaViewerUrl, facturaViewerNombre)}
                      style={{ flex: 1.5, minWidth: 130, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>⬇️ Descargar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        if (Platform.OS === 'web') {
                          window.open(facturaViewerUrl, '_blank', 'noopener,noreferrer');
                        } else {
                          Linking.openURL(facturaViewerUrl);
                        }
                      }}
                      style={{ flex: 1.5, minWidth: 130, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800' }}>↗️ Abrir original</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Modal: ↩️ Devolver requerimiento de Por Pagar a Requerimiento */}
      {devolverReqTarget ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => !devolverBusy && setDevolverReqTarget(null)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
            <View style={{ width: '100%', maxWidth: 520, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
              <View style={{ padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>
                  ↩️ Devolver {devolverReqTarget.code || 'Requerimiento'} a Requerimiento
                </Text>
                <TouchableOpacity disabled={devolverBusy} onPress={() => setDevolverReqTarget(null)}>
                  <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 16 }}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ padding: spacing.md, maxHeight: 460 }} contentContainerStyle={{ gap: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>
                  Esta acción regresará el requerimiento a estado <Text style={{ fontWeight: '800', color: colors.text }}>Pendiente</Text> en Requerimientos, anulará su cuenta pendiente en <Text style={{ fontWeight: '800', color: colors.text }}>Por Pagar</Text> (sacándola de la bandeja de aprobación) y anulará la orden de compra no recibida.
                </Text>
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>Motivo de devolución (obligatorio) *</Text>
                  <TextInput
                    value={devolverMotivo}
                    onChangeText={setDevolverMotivo}
                    placeholder="Ej. Gerencia solicitó recotizar todo en marca Caterpillar…"
                    placeholderTextColor={colors.muted}
                    multiline
                    numberOfLines={3}
                    style={[inp, { minHeight: 74, textAlignVertical: 'top' }]}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => setDevolverDesmarcarCot((v) => !v)}
                  activeOpacity={0.8}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: devolverDesmarcarCot ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt }}
                >
                  <Text style={{ fontSize: 16 }}>{devolverDesmarcarCot ? '☑️' : '⬜'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>Quitar marca de «ELEGIDA» en cotizaciones evaluadas</Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>Conserva los PDFs adjuntos como respaldo, pero permite elegir una nueva cotización.</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setDevolverLimpiarPrecios((v) => !v)}
                  activeOpacity={0.8}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: devolverLimpiarPrecios ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt }}
                >
                  <Text style={{ fontSize: 16 }}>{devolverLimpiarPrecios ? '☑️' : '⬜'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>Limpiar proveedor y precios actuales</Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>Deja el requerimiento sin proveedor asignado y con precios en $0 para recotizar desde cero.</Text>
                  </View>
                </TouchableOpacity>
              </ScrollView>
              <View style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', gap: spacing.sm }}>
                <TouchableOpacity
                  disabled={devolverBusy}
                  onPress={() => setDevolverReqTarget(null)}
                  style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={devolverBusy}
                  onPress={confirmarDevolverDePorPagar}
                  style={{ flex: 1.5, backgroundColor: '#D97706', borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: devolverBusy ? 0.6 : 1 }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800' }}>{devolverBusy ? 'Devolviendo…' : '↩️ Confirmar devolución'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </Screen>
  );
}
