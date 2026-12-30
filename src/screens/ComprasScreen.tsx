import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Image, Linking, Platform, useWindowDimensions } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, Loading, ExpandableCard, AccordionGroup, SkeletonList } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import {
  clasificarFacturaCompraDirecta,
  clasificarMonedaCompraDirecta,
  contarFacturasComprasDirectas,
  cumpleFechaCompraDirecta,
  desplazarDiasIso,
  fechaIsoCompraDirecta,
  inicioMesIso,
  resumenComprasDirectasPorDia,
  type FiltroFacturaCd,
  type ModoFechaCd,
  type MonedaFiltroCd,
} from '../lib/comprasDirectasFiltros';
import { IslrDesgloseCard, IslrRetencionField } from '../components/IslrRetencionField';
import {
  CONCEPTO_ISLR_SERVICIO_DEFAULT,
  ISLR_PCT_SERVICIO_DEFAULT,
  aplicarIslrEnNota,
  leerIslrDeNota,
  resolverDesgloseIslrCuenta,
  resolverIslrEfectivoEnCadena,
} from '../lib/islrRetencion';
import { ListadoProveedoresPdf } from '../components/ListadoProveedoresPdf';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { useTable } from '../hooks/useTable';
import { levelMeets } from '../lib/permissions';
import { CuentasTab, CUENTAS_TABS } from './CuentasScreen';
import { CobrosServicioTab } from './CobrosServicioTab';
import { RequerimientoTab } from './RequerimientoTab';
import { SolicitudesCompraTab } from './SolicitudesCompraTab';
import { ServiciosTab } from './ServiciosTab';
import { AiresAcondicionadosTab } from './AiresAcondicionadosTab';
import { HistoricoComprasTab } from './HistoricoComprasTab';
import { ReporteComprasModal } from '../components/ReporteComprasModal';
import { InteligenciaFlotaModal } from '../components/InteligenciaFlotaModal';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  etiquetaMaquinariaConPlaca,
  etiquetaVehiculoConPlaca,
} from '../lib/serviciosManoObra';
import { usePermisosAprobacion } from '../lib/permisosAprobacion';
import { obtenerConfigAprobacionMonto } from '../lib/requerimientoFlujo';
import {
  CONDICIONES_PAGO_CHIPS,
  toggleChipCondicionPago,
  extraerCondicionesPago,
  inyectarCondicionesPagoEnNota,
  inyectarIvaEnCuentaNota,
  extraerAprobacionCxp,
  inyectarAprobacionCxpEnNota,
  autorAprobadoCxp,
  fechaAprobadaCxp,
  extraerRevisionContadoCxp,
  inyectarRevisionContadoCxpEnNota,
  autorRevisadoContadoCxp,
  fechaRevisadaContadoCxp,
  extraerFacturaCuenta,
  inyectarFacturaEnCuentaNota,
  extraerReciboPagoCuenta,
  inyectarReciboPagoEnNota,
} from '../lib/cuentasPago';
import {
  extraerSinFacturaJustificada,
  aplicarSinFacturaJustificadaEnNota,
} from '../lib/cuentasFactura';
import { fmtFechaAprobacionLegible, inyectarEmpresaEnNota } from '../lib/cuentasEmpresa';
import { exportPdf } from '../lib/pdf';
import { FIRMA_CHELY_INFO, requerimientoHtml, resolverFirmanteCompra } from '../lib/requerimiento';
import { useBcvRate, fmtBs, bsFromUsd, todayIsoVE } from '../lib/bcv';
import { fechaBcvLegible } from '../lib/bcvTasas';
import { pickAndUploadDocFile, takePhotoAndUpload, pickPhotoFromGalleryAndUpload, optimizarAssetParaSubir } from '../lib/photo';
import { PersonaNominaPicker } from '../components/PersonaNominaPicker';
import {
  contactoDesdeNombre,
  personaEscrita,
  personasDeNomina,
  SIN_PERSONA,
  type PersonaElegida,
  type PersonaNomina,
} from '../lib/requerimientoPersonas';
import { invalidateTableCache } from '../lib/tableCache';
import { PASOS_SIN_MIGRACION, quitarColumnas } from '../lib/salidaVehiculo';
import {
  CONDICIONES_PAGO,
  MONEDAS_PREFERIDAS,
  descargarPlantillaProveedores,
  descargarBaseProveedores,
  elegirExcelProveedores,
  leerExcelProveedores,
  validarFilasProveedores,
  etiquetaCondicionPago,
  type FilaProveedorValidada,
} from '../lib/proveedoresExcel';
import * as ImagePicker from 'expo-image-picker';
import { extraerCapturaPago, limpiarNotasUsuario, empaquetarNotasConCaptura, CapturaPagoInfo } from '../lib/proveedorPago';
import {
  extraerFotoProducto,
  empaquetarNotaConFotoProducto,
  limpiarNotaFotoProducto,
  FotoProductoData,
  ContadoUrgenteMeta,
  inyectarContadoMetaEnNota,
  extraerContadoMeta,
  esCompraContadoEnVes,
  resolverTasaCompraContado,
  normalizarRenglonCompraContado,
  calcularResumenCompraContado,
  calcularDeltasSalidaInmediataContado,
  reconciliarMovimientosContado,
  ModoInventarioContado,
  construirMotivoSalidaContado,
  esCompraDirectaAnulada,
  extraerAnulacionContado,
  resolverEstadoLiquidacionContado,
  purchaseLinesARequirementLines,
  extraerCodigosReqEnComprasDirectas,
  encontrarRequerimientoOrigenDeContado,
  enriquecerRenglonesContadoConReqOrigen,
  desgloseProveedoresDeCompraContado,
  extraerCotizacionesContado,
  inyectarCotizacionesContado,
  extraerPlanPagoContado,
  inyectarPlanPagoContadoEnNota,
  resolverPlanPagoEfectivoContado,
} from '../lib/comprasDirectas';
import { PLAN_PAGO_ACTIVO, lineaParte } from '../lib/planPago';
import {
  anexarEventoHistorial,
  preservarHistorialYEnvioEnTexto,
  calcularDiffItemsCompra,
  resumirCambiosCabeceraCompra,
  type EntradaEventoHistorialCompra,
} from '../lib/comprasHistorico';
import { PRIORIDAD_COMPRA_INFO, esPrioridadCompra, colorPrioridad } from '../lib/prioridadCompra';
import { Supplier, PurchaseRequest, PurchaseOrder, PurchaseLine, Company, InventoryLevel, HoseService, Encargado, HoseEmpresa, DirectPurchase, InventoryRequirement, Machinery, Vehicle, Cuenta, CuentaAbono } from '../types/database';
import { generalCompanies } from '../lib/companies';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { norm, cmpText } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { rawCaseField } from '../lib/fonts';
import { ComprasViewToggle, useComprasVista } from '../components/compras/ComprasViewToggle';
import { FiltrosAnalistaSolicitanteBar } from '../components/compras/FiltrosAnalistaSolicitanteBar';
import { filtrarPorAnalistaYSolicitante } from '../lib/filtrosComprasResponsables';
import { CotizacionesModal } from '../components/CotizacionesModal';
import { ComparativaCotizacionesBox } from '../components/ComparativaCotizacionesBox';
import type { CotizacionAlternativa } from '../lib/cotizaciones';
import { ComprasListaTable } from '../components/compras/ComprasListaTable';
import { ComprasKanbanBoard } from '../components/compras/ComprasKanbanBoard';
import { ComprasDetalleModal } from '../components/compras/ComprasDetalleModal';
import { CompraContadoAccionesBlock } from '../components/compras/CompraContadoAccionesBlock';
import { AreaDepartmentPicker, SupplierListPicker } from '../components/SelectoresComprasList';
import { construirCatalogoAreas } from '../lib/selectoresCompras';
import {
  TABLAS_CON_SUPPLIER_ID,
  crearDependenciasProveedor,
  esProveedorActivo,
  filtrarProveedoresDestino,
  formatearErrorFkProveedor,
  resumirDependenciasProveedor,
  type DependenciasProveedor,
} from '../lib/proveedoresBaja';
import { OrdenVistaItem, construirFilasLista, construirColumnasKanban } from '../lib/comprasVista';

const usd = (n: number) => `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Acepta punto O coma como separador decimal (12,50 y 12.50 valen igual). Si vienen
// los dos, el ÚLTIMO manda como decimal y el otro se trata como separador de miles
// (1.234,56 y 1,234.56). Tolera texto intermedio al escribir ("12," -> 12).
// 19-sep-2026: la regla vive en src/lib/numeros.ts, una sola para todo Compras.
const parseNum = leerNumero;
const nowISO = () => new Date().toISOString();
const linesTotal = (items: PurchaseLine[]) => (items || []).reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);

// 🧾 IVA DE LA COMPRA DIRECTA (13-oct-2026, traído de LA CANTERA a pedido:
//    «tienes la opción de colocar automáticamente el IVA en 16% y poder
//    modificarlo, y también el cuadrito de colocarlo exento»).
//    La alícuota NACE en 16% y se puede cambiar; cada renglón tiene su
//    «Exento de IVA». El IVA se calcula SOLO sobre la BASE IMPONIBLE (los
//    renglones gravados) y el total guardado = subtotal + IVA. Las compras
//    viejas quedan con alícuota 0: su total no se mueve ni un céntimo.
const IVA_POR_DEFECTO = 16;
const baseImponible = (items: PurchaseLine[]) => (items || []).reduce((s, l) => s + (l.exento ? 0 : (Number(l.qty) || 0) * (Number(l.price) || 0)), 0);
const ivaDe = (items: PurchaseLine[], alicuota: number) => Math.round(baseImponible(items) * (Number(alicuota) || 0)) / 100;

// ── Ayudantes de fecha para los reportes de gasto ────────────────────────────
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const pad2 = (n: number) => String(n).padStart(2, '0');
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** Lunes de la semana de la fecha dada. */
function mondayOf(d: Date) { const x = startOfDay(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x; }
/** Clave + etiqueta del bucket de una fecha según el período elegido. */
function bucketFor(iso: string, period: 'dia' | 'semana' | 'mes') {
  const d = new Date(iso);
  if (period === 'dia') return { key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`, label: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}` };
  if (period === 'mes') return { key: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`, label: `${MESES[d.getMonth()]} ${d.getFullYear()}` };
  const m = mondayOf(d); return { key: `${m.getFullYear()}-${pad2(m.getMonth() + 1)}-${pad2(m.getDate())}`, label: `Semana del ${pad2(m.getDate())}/${pad2(m.getMonth() + 1)}` };
}

// Tono semántico del estado → se resuelve a las variantes Soft del tema (buen
// contraste en claro y oscuro). El badge NO cambia su lógica, solo su color.
type Tone = 'info' | 'warning' | 'danger' | 'success';
const REQ_STATUS: Record<string, { label: string; tone: Tone }> = {
  solicitada: { label: '📝 Solicitada', tone: 'warning' },
  aprobada: { label: '✅ Aprobada', tone: 'info' },
  rechazada: { label: '⛔ Rechazada', tone: 'danger' },
  ordenada: { label: '🧾 Ordenada', tone: 'success' },
};
const ORD_STATUS: Record<string, { label: string; tone: Tone }> = {
  borrador: { label: '📝 Borrador', tone: 'warning' },
  aprobada: { label: '✅ Aprobada', tone: 'info' },
  recibida: { label: '📦 Recibida', tone: 'success' },
  anulada: { label: '⛔ Anulada', tone: 'danger' },
};
/** Resuelve un tono de estado a su terna Soft (fondo · borde · texto) del tema. */
function toneSoft(colors: any, tone: Tone) {
  switch (tone) {
    case 'success': return { bg: colors.successSoftBg, border: colors.successSoftBorder, text: colors.successSoftText };
    case 'warning': return { bg: colors.warningSoftBg, border: colors.warningSoftBorder, text: colors.warningSoftText };
    case 'danger': return { bg: colors.dangerSoftBg, border: colors.dangerSoftBorder, text: colors.dangerSoftText };
    default: return { bg: colors.infoSoftBg, border: colors.infoSoftBorder, text: colors.infoSoftText };
  }
}

// ── Categorías de compra (para clasificar y reportar el gasto) ───────────────
const CATEGORIES: { key: string; label: string; icon: string }[] = [
  { key: 'repuestos', label: 'Repuestos / Maquinaria', icon: '🔧' },
  { key: 'oficina', label: 'Oficina / Administrativo', icon: '🏢' },
  { key: 'limpieza', label: 'Limpieza / Aseo', icon: '🧹' },
  { key: 'herramientas', label: 'Herramientas', icon: '🛠️' },
  { key: 'servicios', label: 'Servicios', icon: '⚡' },
  { key: 'otros', label: 'Otros', icon: '📦' },
];
const catInfo = (key: string | null) => CATEGORIES.find((c) => c.key === key) || { key: key || 'otros', label: key ? key.toUpperCase() : 'Sin categoría', icon: '📦' };

/** Agrupa una lista por empresa (company_id) para el acordeón. */
function groupByCompany<T extends { company_id: string | null }>(items: T[], nameOf: (id: string | null) => string) {
  const m = new Map<string, { key: string; name: string; items: T[] }>();
  items.forEach((it) => {
    const k = it.company_id ?? '__none__';
    const g = m.get(k) ?? { key: k, name: nameOf(it.company_id), items: [] };
    g.items.push(it);
    m.set(k, g);
  });
  return [...m.values()].sort((a, b) => cmpText(a.name, b.name));
}

/** Etiqueta de estado (badge Soft): fondo tenue + borde + texto legible. */
function Pill({ label, bg, border, text }: { label: string; bg: string; border: string; text: string }) {
  return (
    <View style={{ backgroundColor: bg, borderWidth: 1, borderColor: border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start', maxWidth: '100%', flexShrink: 1 }}>
      <Text style={{ color: text, fontSize: 12, fontWeight: '800', flexShrink: 1 }}>{label}</Text>
    </View>
  );
}

// ── Editor de renglones (descripción · cantidad · unidad · precio) ───────────
function LineEditor({
  items,
  setItems,
  priceLabel,
  readOnly,
  catalog,
  noPrice,
  conExento,
  moneda = 'USD',
  tasaBcv = null,
  allowPhoto,
  subiendoIndex,
  onTomarFoto,
  onElegirFoto,
  onQuitarFoto,
  onVerFoto,
  suppliers,
  defaultSupplierId,
}: {
  items: PurchaseLine[];
  setItems: (l: PurchaseLine[]) => void;
  priceLabel: string;
  readOnly?: boolean;
  catalog?: InventoryLevel[];
  noPrice?: boolean;
  conExento?: boolean;
  moneda?: 'USD' | 'VES';
  tasaBcv?: number | null;
  allowPhoto?: boolean;
  subiendoIndex?: number | null;
  onTomarFoto?: (index: number) => void;
  onElegirFoto?: (index: number) => void;
  onQuitarFoto?: (index: number) => void;
  onVerFoto?: (url: string, title: string) => void;
  suppliers?: Supplier[];
  defaultSupplierId?: string | null;
}) {
  const { colors } = useTheme();
  const [focus, setFocus] = useState<number | null>(null);
  const [provFocusIdx, setProvFocusIdx] = useState<number | null>(null);
  const [provBusq, setProvBusq] = useState('');
  // Texto crudo de cant./precio mientras se escribe: deja teclear "12," o "12." sin
  // que el número parseado (12) reescriba el campo y borre el decimal a medio poner.
  const [raw, setRaw] = useState<Record<string, string>>({});
  const tasaActiva = Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;
  const rk = (i: number, f: string) => `${i}:${f}`;
  const upd = (i: number, patch: Partial<PurchaseLine>) => setItems(items.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const onNum = (i: number, f: 'qty' | 'price' | 'price_bs' | 'total_bs', t: string) => {
    const val = parseNum(t);
    const cur = items[i];
    if (!cur) return;
    if (f === 'qty') {
      setRaw((r) => {
        const n = { ...r, [rk(i, 'qty')]: t };
        if (moneda === 'VES') {
          if (cur.modo_precio === 'total') delete n[rk(i, 'price_bs')];
          else delete n[rk(i, 'total_bs')];
        }
        return n;
      });
      if (moneda === 'VES') {
        const nextLine = normalizarRenglonCompraContado({ ...cur, qty: val }, 'VES', tasaActiva);
        upd(i, nextLine);
      } else {
        upd(i, { qty: val });
      }
      return;
    }
    if (f === 'price') {
      setRaw((r) => ({ ...r, [rk(i, 'price')]: t }));
      upd(i, { price: val, currency: 'USD', modo_precio: 'unidad' });
      return;
    }
    if (f === 'price_bs') {
      setRaw((r) => {
        const n = { ...r, [rk(i, 'price_bs')]: t };
        delete n[rk(i, 'total_bs')];
        return n;
      });
      const nextLine = normalizarRenglonCompraContado(
        { ...cur, modo_precio: 'unidad', price_bs: val, total_bs: Math.round((Number(cur.qty) || 0) * val * 100) / 100 },
        'VES',
        tasaActiva,
      );
      upd(i, nextLine);
      return;
    }
    if (f === 'total_bs') {
      setRaw((r) => {
        const n = { ...r, [rk(i, 'total_bs')]: t };
        delete n[rk(i, 'price_bs')];
        return n;
      });
      const nextLine = normalizarRenglonCompraContado(
        { ...cur, modo_precio: 'total', total_bs: val },
        'VES',
        tasaActiva,
      );
      upd(i, nextLine);
    }
  };
  const numVal = (i: number, f: 'qty' | 'price' | 'price_bs' | 'total_bs', n?: number | null) => {
    const k = rk(i, f);
    if (raw[k] !== undefined) return raw[k];
    if (n == null || !(Number(n) > 0)) return '';
    const rounded = f === 'price_bs' ? Math.round(Number(n) * 10000) / 10000 : Math.round(Number(n) * 100) / 100;
    return String(rounded);
  };
  const clearRaw = (i: number) =>
    setRaw((r) => {
      const n = { ...r };
      delete n[rk(i, 'qty')];
      delete n[rk(i, 'price')];
      delete n[rk(i, 'price_bs')];
      delete n[rk(i, 'total_bs')];
      return n;
    });
  const inputStyle = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6, color: colors.text, fontSize: 13 } as const;
  const pick = (i: number, it: InventoryLevel) => {
    const baseUsd = Number(it.avg_cost) || items[i]?.price || 0;
    if (moneda === 'VES' && tasaActiva > 0) {
      const pBs = Math.round(baseUsd * tasaActiva * 100) / 100;
      const q = Number(items[i]?.qty) || 1;
      upd(i, normalizarRenglonCompraContado({ ...items[i], description: it.name, unit: it.unit || '', item_id: it.id, price: baseUsd, price_bs: pBs, total_bs: Math.round(q * pBs * 100) / 100, modo_precio: 'unidad' }, 'VES', tasaActiva));
    } else {
      upd(i, { description: it.name, unit: it.unit || '', item_id: it.id, price: baseUsd });
    }
    clearRaw(i);
    setFocus(null);
  };
  return (
    <View style={{ gap: spacing.xs }}>
      {items.map((l, i) => {
        const q = norm(l.description);
        const sugs = (!readOnly && catalog && focus === i && q.length >= 2 && !l.item_id)
          ? catalog.filter((c) => norm(c.name).includes(q)).slice(0, 6) : [];
        return (
        <View key={i} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, gap: 6, backgroundColor: colors.surfaceAlt }}>
          {/* 🔢 Renglón numerado por POSICIÓN (16-oct-2026), igual que los requerimientos:
              al quitar uno del medio, los de abajo se recorren solos. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
              <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>{i + 1}</Text>
            </View>
            {l.item_id ? <Text style={{ color: colors.success, fontSize: 11, fontWeight: '700' }}>✓ Producto del inventario</Text> : null}
          </View>
          <TextInput value={l.description} editable={!readOnly} onFocus={() => setFocus(i)} onChangeText={(t) => upd(i, { description: t.toUpperCase(), item_id: null })} placeholder="Descripción (ej. FILTRO DE ACEITE)" placeholderTextColor={colors.muted} autoCapitalize="characters" style={inputStyle} />
          {sugs.length > 0 ? (
            <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, overflow: 'hidden' }}>
              {sugs.map((s) => (
                <TouchableOpacity key={s.id} onPress={() => pick(i, s)} style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{s.name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Stock: {s.stock} {s.unit || ''} · PMP {usd(s.avg_cost)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <TextInput value={numVal(i, 'qty', l.qty)} editable={!readOnly} onChangeText={(t) => onNum(i, 'qty', t)} keyboardType="decimal-pad" inputMode="decimal" placeholder="Cant." placeholderTextColor={colors.muted} style={[inputStyle, { flex: 1, minWidth: 80 }]} />
            <TextInput value={l.unit ?? ''} editable={!readOnly} onChangeText={(t) => upd(i, { unit: t.toUpperCase() })} placeholder="Unidad (ej. M, UND)" placeholderTextColor={colors.muted} autoCapitalize="characters" style={[inputStyle, { flex: 1, minWidth: 85 }]} />
            {!noPrice ? (
              moneda === 'VES' ? (
                <>
                  <TextInput
                    value={numVal(i, 'price_bs', l.price_bs ?? (tasaActiva > 0 && l.price ? Math.round(l.price * tasaActiva * 100) / 100 : null))}
                    editable={!readOnly}
                    onChangeText={(t) => onNum(i, 'price_bs', t)}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    placeholder="Precio unit. (Bs)"
                    placeholderTextColor={colors.muted}
                    style={[inputStyle, { flex: 1, minWidth: 115 }]}
                  />
                  <TextInput
                    value={numVal(i, 'total_bs', l.total_bs ?? (tasaActiva > 0 && l.price ? Math.round((Number(l.qty) || 0) * l.price * tasaActiva * 100) / 100 : null))}
                    editable={!readOnly}
                    onChangeText={(t) => onNum(i, 'total_bs', t)}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    placeholder="Total renglón (Bs, ej. 16000)"
                    placeholderTextColor={colors.muted}
                    style={[inputStyle, { flex: 1, minWidth: 140, borderColor: l.modo_precio === 'total' ? colors.brand : colors.border }]}
                  />
                </>
              ) : (
                <TextInput value={numVal(i, 'price', l.price)} editable={!readOnly} onChangeText={(t) => onNum(i, 'price', t)} keyboardType="decimal-pad" inputMode="decimal" placeholder={priceLabel} placeholderTextColor={colors.muted} style={[inputStyle, { flex: 1, minWidth: 88 }]} />
              )
            ) : null}
          </View>
          {conExento && !noPrice ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <TouchableOpacity disabled={readOnly} onPress={() => upd(i, { exento: !l.exento })} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: l.exento ? colors.brandText : colors.muted, fontSize: 12, fontWeight: '700' }}>{l.exento ? '☑' : '☐'} Exento de IVA</Text>
              </TouchableOpacity>
              {!readOnly && suppliers && suppliers.length > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    setProvFocusIdx((prev) => (prev === i ? null : i));
                    setProvBusq('');
                  }}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: l.supplier_id && l.supplier_id !== defaultSupplierId ? colors.brand : colors.border,
                    backgroundColor: colors.surface,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    maxWidth: '100%',
                    flexShrink: 1,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                    🏭 Proveedor renglón:{' '}
                    {(l.supplier_id ? suppliers.find((s) => s.id === l.supplier_id)?.name : null) ||
                      l.supplier_name ||
                      (defaultSupplierId ? suppliers.find((s) => s.id === defaultSupplierId)?.name : null) ||
                      'Mismo de la compra'}{' '}
                    {provFocusIdx === i ? '▲' : '▼'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {!readOnly && suppliers && suppliers.length > 0 && provFocusIdx === i ? (
            <View style={{ padding: 8, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
              <TextInput
                value={provBusq}
                onChangeText={setProvBusq}
                placeholder="Buscar otro proveedor para este renglón…"
                placeholderTextColor={colors.muted}
                style={[inputStyle, { fontSize: 12, paddingVertical: 5 }]}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                <TouchableOpacity
                  onPress={() => {
                    upd(i, { supplier_id: null, supplier_name: null });
                    setProvFocusIdx(null);
                  }}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: !l.supplier_id ? colors.brand : colors.border,
                    backgroundColor: !l.supplier_id ? colors.brand : colors.surfaceAlt,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ color: !l.supplier_id ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                    ↺ Usar proveedor principal
                  </Text>
                </TouchableOpacity>
                {suppliers
                  .filter((s) => s.active !== false && (!provBusq.trim() || norm(s.name).includes(norm(provBusq))))
                  .slice(0, 18)
                  .map((sup) => {
                    const sel = l.supplier_id === sup.id;
                    return (
                      <TouchableOpacity
                        key={sup.id}
                        onPress={() => {
                          upd(i, { supplier_id: sup.id, supplier_name: sup.name });
                          setProvFocusIdx(null);
                        }}
                        style={{
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: sel ? colors.brand : colors.border,
                          backgroundColor: sel ? colors.brand : colors.surfaceAlt,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                        }}
                      >
                        <Text style={{ color: sel ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                          {sel ? '✓ ' : ''}🏭 {sup.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </View>
          ) : null}

          {/* 📷 Foto del producto en este renglón específico (opcional) */}
          {allowPhoto ? (
            <View style={{ marginTop: 2, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
              {l.image_url ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.sm,
                    backgroundColor: colors.surface,
                    padding: 6,
                    borderRadius: radius.sm,
                    borderWidth: 1,
                    borderColor: colors.border,
                    flexWrap: 'wrap',
                  }}
                >
                  <TouchableOpacity
                    onPress={() => onVerFoto?.(l.image_url!, `Foto: ${l.description || `Renglón ${i + 1}`}`)}
                    activeOpacity={0.8}
                  >
                    <Image
                      source={{ uri: l.image_url }}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: radius.sm,
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.brand,
                      }}
                      resizeMode="cover"
                    />
                  </TouchableOpacity>

                  <View style={{ flex: 1, minWidth: 140 }}>
                    <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
                      📷 Foto del producto adjunta
                    </Text>
                    <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4 }}>
                      <TouchableOpacity
                        onPress={() => onVerFoto?.(l.image_url!, `Foto: ${l.description || `Renglón ${i + 1}`}`)}
                        style={{
                          backgroundColor: colors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: colors.brand,
                          borderRadius: radius.pill,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '700' }}>👁️ Ver grande</Text>
                      </TouchableOpacity>
                      {!readOnly ? (
                        <TouchableOpacity
                          onPress={() => onQuitarFoto?.(i)}
                          style={{
                            backgroundColor: colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: colors.danger,
                            borderRadius: radius.pill,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                        >
                          <Text style={{ color: colors.danger, fontSize: 10.5, fontWeight: '700' }}>🗑️ Quitar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                </View>
              ) : !readOnly ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    onPress={() => onTomarFoto?.(i)}
                    disabled={subiendoIndex === i}
                    style={{
                      flex: 1,
                      minWidth: 110,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                      paddingVertical: 6,
                      paddingHorizontal: 8,
                      opacity: subiendoIndex === i ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ fontSize: 12 }}>📷</Text>
                    <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700' }}>
                      {subiendoIndex === i ? 'Subiendo…' : 'Tomar foto'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => onElegirFoto?.(i)}
                    disabled={subiendoIndex === i}
                    style={{
                      flex: 1,
                      minWidth: 110,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                      paddingVertical: 6,
                      paddingHorizontal: 8,
                      opacity: subiendoIndex === i ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ fontSize: 12 }}>🖼️</Text>
                    <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700' }}>
                      {subiendoIndex === i ? 'Subiendo…' : 'Galería / Archivo'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            {!noPrice ? (
              <Text style={{ color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                {moneda === 'VES'
                  ? `Subtotal: ${fmtBs(l.modo_precio === 'total' && (Number(l.total_bs) || 0) > 0 ? Number(l.total_bs) || 0 : (Number(l.qty) || 0) * (Number(l.price_bs) || 0))}${tasaActiva > 0 ? ` · ≈ ${usd((Number(l.qty) || 0) * (Number(l.price) || 0))}` : ''}`
                  : `Subtotal: ${usd((Number(l.qty) || 0) * (Number(l.price) || 0))}${tasaActiva > 0 ? ` · ≈ ${fmtBs(bsFromUsd((Number(l.qty) || 0) * (Number(l.price) || 0), tasaActiva))}` : ''}`}
                {conExento && l.exento ? ' · EXENTO' : ''}
              </Text>
            ) : <View />}
            {!readOnly ? (
              <TouchableOpacity onPress={() => { setItems(items.filter((_, j) => j !== i)); setRaw({}); }}><Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>Quitar</Text></TouchableOpacity>
            ) : null}
          </View>
        </View>
        );
      })}
      {!readOnly ? (
        <TouchableOpacity onPress={() => { setItems([...items, { description: '', qty: 1, unit: '', price: 0 }]); setRaw({}); }} style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
          <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 13 }}>+ Agregar renglón</Text>
        </TouchableOpacity>
      ) : null}
      {/* Con IVA (conExento), el total de verdad sale en el resumen de la compra. */}
      {!noPrice && !conExento ? <Text style={{ color: colors.brandText, fontWeight: '800', textAlign: 'right', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>Total: {usd(linesTotal(items))}</Text> : null}
    </View>
  );
}

function CompanyPicker({ companies, value, onChange, colors }: { companies: Company[]; value: string; onChange: (id: string) => void; colors: any }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {companies.map((c) => {
        const on = value === c.id;
        return (
          <TouchableOpacity key={c.id} onPress={() => onChange(c.id)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{c.name}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function CategoryPicker({ value, onChange, colors }: { value: string; onChange: (k: string) => void; colors: any }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {CATEGORIES.map((c) => {
        const on = value === c.key;
        return (
          <TouchableOpacity key={c.key} onPress={() => onChange(c.key)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, flexDirection: 'row', gap: 5, alignItems: 'center' }}>
            <Text style={{ fontSize: 13 }}>{c.icon}</Text>
            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{c.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Proveedores ──────────────────────────────────────────────────────────────
// Lista con COLORES del tema (antes el texto salía negro/invisible en oscuro),
// ETIQUETAS de rubro por proveedor (VÍVERES, REPUESTOS…) y FILTRO por etiqueta/búsqueda.
function ProveedoresTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: suppliers, loading, refetch } = useTable<Supplier>('suppliers', { orderBy: 'name' });

  const [q, setQ] = useState('');
  const [tagFiltro, setTagFiltro] = useState('');
  const [verInactivos, setVerInactivos] = useState(false);

  const inactivosCount = useMemo(
    () => suppliers.filter((p) => !esProveedorActivo(p)).length,
    [suppliers],
  );

  const allTags = useMemo(() => {
    const s = new Set<string>();
    suppliers
      .filter((p) => (verInactivos ? !esProveedorActivo(p) : esProveedorActivo(p)))
      .forEach((p) => (p.tags ?? []).forEach((t) => t && s.add(t)));
    return [...s].sort((a, b) => cmpText(a, b));
  }, [suppliers, verInactivos]);

  const shown = useMemo(() => suppliers.filter((p) => {
    if (verInactivos ? esProveedorActivo(p) : !esProveedorActivo(p)) return false;
    if (tagFiltro && !(p.tags ?? []).includes(tagFiltro)) return false;
    if (q.trim()) {
      const n = norm(q);
      const hay = norm(p.name).includes(n) || norm(p.rif ?? '').includes(n)
        || norm(p.nombre_comercial ?? '').includes(n) || norm(p.contacto ?? '').includes(n)
        || (p.tags ?? []).some((t) => norm(t).includes(n));
      if (!hay) return false;
    }
    return true;
  }), [suppliers, q, tagFiltro, verInactivos]);

  // Editor (alta/edición)
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState('');
  const [rif, setRif] = useState('');
  const [nombreComercial, setNombreComercial] = useState('');
  const [contacto, setContacto] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [condicionPago, setCondicionPago] = useState('CONTADO');
  const [monedaPreferida, setMonedaPreferida] = useState('USD');
  const [notasProveedor, setNotasProveedor] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  // 💳 Datos Financieros
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState('Corriente');
  const [accountHolder, setAccountHolder] = useState('');
  const [accountIdDoc, setAccountIdDoc] = useState('');
  const [pagoMovilPhone, setPagoMovilPhone] = useState('');
  const [pagoMovilId, setPagoMovilId] = useState('');
  const [pagoMovilBank, setPagoMovilBank] = useState('');
  const [binanceId, setBinanceId] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  // 📸 Captura de Pago / Billetera / QR (TRX, Tron, Banco)
  const [paymentPhotoUrl, setPaymentPhotoUrl] = useState('');
  const [paymentPhotoName, setPaymentPhotoName] = useState('');
  const [subiendoCaptura, setSubiendoCaptura] = useState(false);
  const [visorCaptura, setVisorCaptura] = useState<CapturaPagoInfo | null>(null);
  const [busy, setBusy] = useState(false);
  // Error EN LÍNEA dentro del Modal: el toast queda TAPADO por el Modal a pantalla
  // completa (web), así el usuario no veía por qué "no deja registrar". Ver la
  // memoria confirm-dentro-de-modal-web / el mismo arreglo en RequerimientoTab.
  const [formErr, setFormErr] = useState<string | null>(null);
  // 📊 Carga masiva por Excel: primero se revisa, nada se guarda hasta confirmar.
  const [excelBusy, setExcelBusy] = useState(false);
  const [cargaExcel, setCargaExcel] = useState<FilaProveedorValidada[] | null>(null);
  const [guardandoExcel, setGuardandoExcel] = useState(false);
  // 🚫🔄 Diálogo de proveedor con historial (Desactivar o Reasignar y eliminar)
  const [depsModal, setDepsModal] = useState<{ proveedor: Supplier; deps: DependenciasProveedor } | null>(null);
  const [reasignarAbierto, setReasignarAbierto] = useState(false);
  const [destinoBusq, setDestinoBusq] = useState('');
  const [destinoId, setDestinoId] = useState<string | null>(null);
  const [accionBajaBusy, setAccionBajaBusy] = useState(false);

  const abrir = (s: Supplier | null) => {
    setEditing(s); setFormErr(null);
    setName(s?.name ?? ''); setRif(s?.rif ?? '');
    setNombreComercial(s?.nombre_comercial ?? ''); setContacto(s?.contacto ?? '');
    setPhone(s?.phone ?? ''); setEmail(s?.email ?? ''); setAddress(s?.address ?? '');
    setCondicionPago(s?.condicion_pago ?? 'CONTADO'); setMonedaPreferida(s?.moneda_preferida ?? 'USD');
    setNotasProveedor(s?.notas ?? '');
    setTags(s?.tags ?? []); setTagInput('');
    setBankName(s?.bank_name ?? '');
    setAccountNumber(s?.account_number ?? '');
    setAccountType(s?.account_type ?? 'Corriente');
    setAccountHolder(s?.account_holder ?? (s?.name ?? ''));
    setAccountIdDoc(s?.account_id_doc ?? (s?.rif ?? ''));
    setPagoMovilPhone(s?.pago_movil_phone ?? (s?.phone ?? ''));
    setPagoMovilId(s?.pago_movil_id ?? (s?.rif ?? ''));
    setPagoMovilBank(s?.pago_movil_bank ?? (s?.bank_name ?? ''));
    setBinanceId(s?.binance_id ?? '');
    const cap = extraerCapturaPago(s);
    setPaymentPhotoUrl(cap?.url ?? '');
    setPaymentPhotoName(cap?.name ?? '');
    setPaymentNotes(limpiarNotasUsuario(s?.payment_notes));
    setOpen(true);
  };

  const subirCapturaArchivo = async () => {
    try {
      setSubiendoCaptura(true);
      const res = await pickAndUploadDocFile('proveedores', editing?.id || 'nuevo');
      if (res.ok && res.url) {
        setPaymentPhotoUrl(res.url);
        if (!paymentPhotoName.trim()) {
          setPaymentPhotoName(res.name || 'Captura de pago / QR');
        }
        toast.success('Captura cargada con éxito.');
      } else if (res.error) {
        toast.error(res.error);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al subir captura');
    } finally {
      setSubiendoCaptura(false);
    }
  };

  const tomarFotoCaptura = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        toast.error('Permiso de cámara denegado.');
        return;
      }
      setSubiendoCaptura(true);
      const res = await ImagePicker.launchCameraAsync({
        quality: 0.7,
        base64: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const folder = 'proveedores';
      const id = editing?.id || 'nuevo';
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
        setPaymentPhotoUrl(data.publicUrl);
        if (!paymentPhotoName.trim()) {
          setPaymentPhotoName('Foto tomada con cámara');
        }
        toast.success('Foto guardada con éxito.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error al tomar foto');
    } finally {
      setSubiendoCaptura(false);
    }
  };

  const addTag = (raw?: string) => {
    const t = (raw ?? tagInput).trim().toUpperCase();
    if (!t) return;
    setTags((prev) => (prev.includes(t) ? prev : [...prev, t]));
    setTagInput('');
  };
  const guardar = async () => {
    setFormErr(null);
    if (!name.trim()) { setFormErr('El nombre es obligatorio.'); return; }
    setBusy(true);
    const finalNotes = empaquetarNotasConCaptura(paymentNotes, paymentPhotoUrl, paymentPhotoName);
    const payload = {
      name: name.trim(), rif: rif.trim() || null, phone: phone.trim() || null,
      email: email.trim() || null, address: address.trim() || null, tags: tags.length ? tags : null,
      nombre_comercial: nombreComercial.trim() || null,
      contacto: contacto.trim() || null,
      condicion_pago: condicionPago,
      moneda_preferida: monedaPreferida,
      notas: notasProveedor.trim() || null,
      bank_name: bankName.trim() || null,
      account_number: accountNumber.trim() || null,
      account_type: accountType.trim() || null,
      account_holder: accountHolder.trim() || null,
      account_id_doc: accountIdDoc.trim() || null,
      pago_movil_phone: pagoMovilPhone.trim() || null,
      pago_movil_id: pagoMovilId.trim() || null,
      pago_movil_bank: pagoMovilBank.trim() || null,
      binance_id: binanceId.trim() || null,
      payment_notes: finalNotes,
    };
    const { error } = editing
      ? await supabase.from('suppliers').update(payload).eq('id', editing.id)
      : await supabase.from('suppliers').insert(payload);
    setBusy(false);
    if (error) { setFormErr(error.message); toast.error(error.message); return; }
    setOpen(false); refetch();
  };
  const consultarDependenciasProveedor = async (supplierId: string): Promise<DependenciasProveedor> => {
    const contar = async (tabla: string) => {
      try {
        const { count, error } = await supabase
          .from(tabla)
          .select('id', { count: 'exact', head: true })
          .eq('supplier_id', supplierId);
        if (error) return 0;
        return count ?? 0;
      } catch {
        return 0;
      }
    };
    const [purchase_orders, direct_purchases, cuentas, inventory_requirements, servicios, hose_services, contactos] =
      await Promise.all(TABLAS_CON_SUPPLIER_ID.map((t) => contar(t)));
    return crearDependenciasProveedor({
      purchase_orders,
      direct_purchases,
      cuentas,
      inventory_requirements,
      servicios,
      hose_services,
      contactos,
    });
  };

  const desactivarProveedor = async (prov: Supplier) => {
    setAccionBajaBusy(true);
    try {
      const { error } = await supabase
        .from('suppliers')
        .update({ active: false })
        .eq('id', prov.id);
      if (error) {
        toast.error(formatearErrorFkProveedor(error.message, prov.name));
        return;
      }
      invalidateTableCache('suppliers');
      setDepsModal(null);
      setOpen(false);
      await refetch();
      toast.success(`Proveedor «${prov.name}» desactivado. Ya no saldrá en nuevas compras y su historial quedó intacto.`);
    } finally {
      setAccionBajaBusy(false);
    }
  };

  const reactivarProveedor = async (prov: Supplier) => {
    setAccionBajaBusy(true);
    try {
      const { error } = await supabase
        .from('suppliers')
        .update({ active: true })
        .eq('id', prov.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      invalidateTableCache('suppliers');
      setOpen(false);
      await refetch();
      toast.success(`Proveedor «${prov.name}» reactivado.`);
    } finally {
      setAccionBajaBusy(false);
    }
  };

  const reasignarYEliminarProveedor = async () => {
    if (!depsModal || !destinoId || accionBajaBusy) return;
    const origen = depsModal.proveedor;
    const destino = suppliers.find((s) => s.id === destinoId);
    if (!destino) {
      toast.error('Selecciona un proveedor destino válido.');
      return;
    }
    setAccionBajaBusy(true);
    try {
      const tablasCriticas = new Set(['purchase_orders', 'direct_purchases', 'cuentas', 'inventory_requirements']);
      for (const tabla of TABLAS_CON_SUPPLIER_ID) {
        const { error: errUpd } = await supabase
          .from(tabla)
          .update({ supplier_id: destino.id })
          .eq('supplier_id', origen.id);
        if (errUpd && tablasCriticas.has(tabla)) {
          toast.error(`No se pudieron reasignar los registros en ${tabla}: ${errUpd.message}`);
          return;
        }
      }
      const { error: errDel } = await supabase.from('suppliers').delete().eq('id', origen.id);
      if (errDel) {
        toast.error(formatearErrorFkProveedor(errDel.message, origen.name));
        return;
      }
      for (const t of ['suppliers', ...TABLAS_CON_SUPPLIER_ID]) {
        invalidateTableCache(t);
      }
      setDepsModal(null);
      setReasignarAbierto(false);
      setDestinoId(null);
      setDestinoBusq('');
      setOpen(false);
      await refetch();
      toast.success(`Registros reasignados a «${destino.name}» y duplicado «${origen.name}» eliminado.`);
    } finally {
      setAccionBajaBusy(false);
    }
  };

  const borrar = async () => {
    if (!editing || busy || accionBajaBusy) return;
    setBusy(true);
    let deps: DependenciasProveedor;
    try {
      deps = await consultarDependenciasProveedor(editing.id);
    } finally {
      setBusy(false);
    }
    if (deps.total > 0) {
      setReasignarAbierto(false);
      setDestinoBusq('');
      setDestinoId(null);
      setDepsModal({ proveedor: editing, deps });
      return;
    }
    const ok = await confirm({
      title: 'Eliminar proveedor',
      message: `¿Eliminar definitivamente a "${editing.name}"? (No tiene órdenes, compras ni cuentas asociadas).`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from('suppliers').delete().eq('id', editing.id);
    if (error) {
      const msgClaro = formatearErrorFkProveedor(error.message, editing.name);
      setFormErr(msgClaro);
      toast.error(msgClaro);
      return;
    }
    invalidateTableCache('suppliers');
    setOpen(false);
    await refetch();
    toast.success(`Proveedor «${editing.name}» eliminado.`);
  };

  // ── Excel: plantilla, base actual y carga masiva ────────────────────────────
  const bajarPlantillaProveedores = () => {
    if (!descargarPlantillaProveedores()) toast.info('La plantilla se descarga desde la PC (navegador).');
  };

  const bajarBaseActual = () => {
    if (!suppliers.length) { toast.warn('Todavía no hay proveedores para descargar.'); return; }
    if (!descargarBaseProveedores(suppliers)) toast.info('La base se descarga desde la PC (navegador).');
  };

  // Lee y VALIDA el archivo; nada se guarda hasta confirmar en la vista previa.
  const subirExcelProveedores = async () => {
    const data = await elegirExcelProveedores();
    if (!data) return;
    setExcelBusy(true);
    try {
      const leido = leerExcelProveedores(data);
      if (leido.error) { toast.error(leido.error); return; }
      setCargaExcel(validarFilasProveedores(leido.filas, suppliers));
    } catch (err: any) {
      toast.error(err?.message || String(err));
    } finally {
      setExcelBusy(false);
    }
  };

  // TODO O NADA: si una fila tiene error, no se manda ninguna. La base lo vuelve a validar.
  const guardarCargaExcel = async () => {
    if (!cargaExcel || guardandoExcel) return;
    const conError = cargaExcel.filter((f) => f.estado === 'error' || !f.guardar);
    if (conError.length) {
      toast.error(`Hay ${conError.length} fila(s) con error. Corrige el archivo y vuelve a subirlo; no se cargó nada.`);
      return;
    }
    setGuardandoExcel(true);
    try {
      const { data, error } = await supabase.rpc('suppliers_upsert_bulk', {
        p_filas: cargaExcel.map((f) => f.guardar),
      });
      if (error) throw new Error(error.message);
      const res = (data ?? {}) as { creados?: number; actualizados?: number };
      toast.success(`Proveedores cargados: ${res.creados ?? 0} nuevo(s) y ${res.actualizados ?? 0} actualizado(s).`);
      setCargaExcel(null);
      await refetch();
    } catch (err: any) {
      toast.error(`No se cargó nada. ${err?.message || String(err)}`);
    } finally {
      setGuardandoExcel(false);
    }
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text, fontSize: 14 } as const;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionTitle>Proveedores</SectionTitle>
        {canWrite ? (
          <TouchableOpacity onPress={() => abrir(null)} style={{ backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
            <Text style={{ color: colors.primaryContrast, fontWeight: '700' }}>+ Nuevo</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 📊 Excel: bajar la plantilla o la base actual, y subir cambios en bloque. */}
      {canWrite ? (
        <Card>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>📊 Proveedores por Excel</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
            Descarga la base, corrígela en Excel y vuelve a subirla. Si una fila queda mal, no entra ninguna.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
            <TouchableOpacity onPress={bajarPlantillaProveedores} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>📥 Plantilla vacía</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={bajarBaseActual} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>⬇️ Descargar base actual</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={excelBusy} onPress={subirExcelProveedores} style={{ backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: excelBusy ? 0.6 : 1 }}>
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>{excelBusy ? 'Leyendo…' : '📤 Carga masiva'}</Text>
            </TouchableOpacity>
          </View>
        </Card>
      ) : null}

      {/* Filtro: búsqueda + ver inactivos + etiquetas de rubro */}
      <Card>
        <TextInput value={q} onChangeText={setQ} placeholder="🔎 Buscar por nombre, RIF o etiqueta…" placeholderTextColor={colors.muted} style={input} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm }}>
          <TouchableOpacity
            onPress={() => { setVerInactivos(false); setTagFiltro(''); }}
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: 6,
              borderRadius: radius.pill,
              backgroundColor: !verInactivos ? colors.primary : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: !verInactivos ? colors.primary : colors.border,
            }}
          >
            <Text style={{ color: !verInactivos ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
              ✅ Activos ({suppliers.length - inactivosCount})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setVerInactivos((v) => !v); setTagFiltro(''); }}
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: 6,
              borderRadius: radius.pill,
              backgroundColor: verInactivos ? colors.warning : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: verInactivos ? colors.warning : colors.border,
            }}
          >
            <Text style={{ color: verInactivos ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>
              🚫 Ver inactivos ({inactivosCount})
            </Text>
          </TouchableOpacity>
          {allTags.map((t) => {
            const on = tagFiltro === t;
            return (
              <TouchableOpacity key={t} onPress={() => setTagFiltro(on ? '' : t)} style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: on ? colors.brand : colors.surfaceAlt, borderWidth: 1, borderColor: on ? colors.brand : colors.border }}>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🏷️ {t}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* 🖨️ Listado en PDF por rubro (03-nov-2026): solo lee proveedores activos. */}
      {!loading && suppliers.some(esProveedorActivo) ? <ListadoProveedoresPdf proveedores={suppliers.filter(esProveedorActivo)} /> : null}

      {loading ? <Loading /> : shown.length === 0 ? (
        <EmptyState
          title={verInactivos ? 'Sin proveedores inactivos' : q || tagFiltro ? 'Sin resultados' : 'Sin proveedores'}
          subtitle={verInactivos ? 'Los proveedores que desactives aparecerán aquí.' : q || tagFiltro ? 'Prueba con otro filtro.' : 'Registra a quién le compras.'}
        />
      ) : shown.map((s) => (
        <TouchableOpacity key={s.id} activeOpacity={canWrite ? 0.7 : 1} onPress={() => canWrite && abrir(s)}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, flexShrink: 1 }}>{s.name}</Text>
              {!esProveedorActivo(s) ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ backgroundColor: colors.dangerSoftBg, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: colors.dangerSoftBorder }}>
                    <Text style={{ color: colors.danger, fontSize: 10.5, fontWeight: '800' }}>🚫 INACTIVO</Text>
                  </View>
                  {canWrite ? (
                    <TouchableOpacity
                      disabled={accionBajaBusy}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        void reactivarProveedor(s);
                      }}
                      style={{ backgroundColor: '#15803D', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}
                    >
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>♻️ Reactivar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
            {s.nombre_comercial ? <Text style={{ color: colors.text, fontSize: 13 }}>{s.nombre_comercial}</Text> : null}
            {s.rif ? <Text style={{ color: colors.muted, fontSize: 13 }}>RIF {s.rif}</Text> : null}
            {s.contacto ? <Text style={{ color: colors.muted, fontSize: 13 }}>👤 {s.contacto}</Text> : null}
            {s.phone ? <Text style={{ color: colors.muted, fontSize: 13 }}>{s.phone}</Text> : null}
            {s.condicion_pago || s.moneda_preferida ? (
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                💳 {etiquetaCondicionPago(s.condicion_pago ?? 'CONTADO')} · {s.moneda_preferida ?? 'USD'}
              </Text>
            ) : null}

            {/* Pastillas de métodos de pago registrados */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
              {s.bank_name && s.account_number ? (
                <View style={{ backgroundColor: '#1E293B', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
                  <Text style={{ color: '#38BDF8', fontSize: 10.5, fontWeight: '800' }}>🏦 {s.bank_name}: {s.account_number.slice(-4).padStart(s.account_number.length, '•')}</Text>
                </View>
              ) : null}
              {s.pago_movil_phone ? (
                <View style={{ backgroundColor: '#064E3B', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
                  <Text style={{ color: '#34D399', fontSize: 10.5, fontWeight: '800' }}>📱 Pago Móvil: {s.pago_movil_phone}</Text>
                </View>
              ) : null}
              {s.binance_id ? (
                <View style={{ backgroundColor: '#713F12', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
                  <Text {...rawCaseField} style={{ color: '#FCD34D', fontSize: 10.5, fontWeight: '800', textTransform: 'none' }}>🟡 Binance: {s.binance_id}</Text>
                </View>
              ) : null}
              {(() => {
                const cap = extraerCapturaPago(s);
                if (!cap) return null;
                return (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation?.();
                      setVisorCaptura(cap);
                    }}
                    style={{ backgroundColor: '#581C87', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Text style={{ color: '#E9D5FF', fontSize: 10.5, fontWeight: '800' }}>
                      📸 {cap.name || 'Captura TRX / Tron / QR'} 👁️
                    </Text>
                  </TouchableOpacity>
                );
              })()}
            </View>

            {(s.tags ?? []).length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: spacing.xs }}>
                {(s.tags ?? []).map((t) => (
                  <View key={t} style={{ backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}>
                    <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800' }}>🏷️ {t}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {canWrite ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>Toca para editar</Text> : null}
          </Card>
        </TouchableOpacity>
      ))}
      <View style={{ height: spacing.xl }} />

      {/* 📤 VISTA PREVIA DE LA CARGA POR EXCEL: nada se guarda hasta confirmar. */}
      {cargaExcel ? (() => {
        const errores = cargaExcel.filter((f) => f.estado === 'error').length;
        const nuevos = cargaExcel.filter((f) => f.estado === 'nuevo').length;
        const actualiza = cargaExcel.filter((f) => f.estado === 'actualiza').length;
        return (
          <Modal visible transparent animationType="fade" onRequestClose={() => !guardandoExcel && setCargaExcel(null)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md, zIndex: 9999 }}>
              <View style={{ backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, maxWidth: 900, width: '100%', maxHeight: '92%', alignSelf: 'center', gap: spacing.sm }}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17 }}>📤 Revisar antes de cargar</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Nada se ha guardado todavía. {errores ? 'Hay filas con error: corrige el archivo y vuelve a subirlo; no se cargará ninguna.' : 'Si confirmas, se guardan todas las filas juntas.'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <Text style={{ color: '#15803D', fontWeight: '900' }}>✅ {nuevos} nuevo(s)</Text>
                  <Text style={{ color: colors.brandText, fontWeight: '900' }}>   ✏️ {actualiza} actualiza(n)</Text>
                  <Text style={{ color: errores ? colors.danger : colors.muted, fontWeight: '900' }}>   ❌ {errores} con error</Text>
                </View>
                <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 6 }}>
                  {cargaExcel.map((f) => {
                    const esError = f.estado === 'error';
                    const color = esError ? colors.danger : f.estado === 'nuevo' ? '#15803D' : colors.brand;
                    return (
                      <View key={f.n} style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderLeftWidth: 5, borderColor: colors.border, borderLeftColor: color, backgroundColor: colors.surface }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                          {esError ? '❌' : f.estado === 'nuevo' ? '➕' : '✏️'} Fila {f.n} · {f.ver.nombre || '(sin nombre)'}{f.ver.rif ? ` · ${f.ver.rif}` : ''}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                          {[f.ver.contacto, f.ver.condicion, f.ver.moneda, f.ver.id ? `id ${f.ver.id.slice(0, 8)}…` : ''].filter(Boolean).join(' · ')}
                        </Text>
                        {f.errores.map((e, i) => <Text key={`e${i}`} style={{ color: colors.danger, fontSize: 11.5 }}>• {e}</Text>)}
                        {f.avisos.map((a, i) => <Text key={`a${i}`} style={{ color: colors.warning, fontSize: 11.5 }}>• {a}</Text>)}
                      </View>
                    );
                  })}
                </ScrollView>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-end' }}>
                  <TouchableOpacity disabled={guardandoExcel} onPress={() => setCargaExcel(null)} style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ color: colors.text, fontWeight: '800' }}>Cancelar (no cargar nada)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={guardandoExcel || errores > 0 || cargaExcel.length === 0} onPress={guardarCargaExcel} style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: '#15803D', opacity: guardandoExcel || errores > 0 || cargaExcel.length === 0 ? 0.5 : 1 }}>
                    <Text style={{ color: '#fff', fontWeight: '900' }}>{guardandoExcel ? 'Guardando…' : `💾 Cargar ${cargaExcel.length} fila(s)`}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        );
      })() : null}

      {/* Modal alta/edición */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '92%' }}>
            <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16, marginBottom: spacing.sm }}>{editing ? 'Editar proveedor' : 'Nuevo proveedor'}</Text>
              
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Nombre o Razón Social *</Text>
              <TextInput value={name} onChangeText={setName} autoCapitalize="words" placeholder="Nombre o razón social" placeholderTextColor={colors.muted} style={input} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Nombre comercial</Text>
              <TextInput value={nombreComercial} onChangeText={setNombreComercial} autoCapitalize="words" placeholder="Cómo se le conoce (si es distinto)" placeholderTextColor={colors.muted} style={input} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Persona de contacto</Text>
              <TextInput value={contacto} onChangeText={setContacto} autoCapitalize="words" placeholder="Con quién se habla ahí" placeholderTextColor={colors.muted} style={input} />
              
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 130 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>RIF</Text>
                  <TextInput value={rif} onChangeText={setRif} autoCapitalize="none" placeholder="J-000000000" placeholderTextColor={colors.muted} style={input} />
                </View>
                <View style={{ flex: 1, minWidth: 130 }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Teléfono de contacto</Text>
                  <TextInput value={phone} onChangeText={setPhone} placeholder="04xx…" placeholderTextColor={colors.muted} style={input} keyboardType="phone-pad" />
                </View>
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Correo electrónico</Text>
              <TextInput value={email} onChangeText={setEmail} placeholder="correo@empresa.com" placeholderTextColor={colors.muted} style={[input, { textTransform: 'none' }]} {...rawCaseField} autoCapitalize="none" keyboardType="email-address" />
              
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Dirección fiscal / física</Text>
              <TextInput value={address} onChangeText={setAddress} autoCapitalize="sentences" placeholder="Dirección" placeholderTextColor={colors.muted} style={input} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Condición de pago</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {CONDICIONES_PAGO.map((c) => {
                  const on = condicionPago === c;
                  return (
                    <TouchableOpacity key={c} onPress={() => setCondicionPago(c)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 5 }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{etiquetaCondicionPago(c)}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>Moneda preferida</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {MONEDAS_PREFERIDAS.map((m) => {
                  const on = monedaPreferida === m;
                  return (
                    <TouchableOpacity key={m} onPress={() => setMonedaPreferida(m)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: 5 }}>
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{m}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Notas del proveedor</Text>
              <TextInput value={notasProveedor} onChangeText={setNotasProveedor} autoCapitalize="sentences" placeholder="Lo que convenga recordar de él" placeholderTextColor={colors.muted} style={[input, { minHeight: 44 }]} multiline />

              {/* 💳 SECCIÓN DE DATOS FINANCIEROS Y MÉTODOS DE PAGO */}
              <View style={{ marginTop: spacing.md, padding: spacing.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: '#1E3A5F', fontWeight: '900', fontSize: 13, marginBottom: 4, textTransform: 'uppercase' }}>
                  💳 Datos Financieros (Para Transición a Tesorería / Pagos)
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
                  Centraliza las cuentas antes de remitir la orden a la empresa pagadora y módulo de pagos.
                </Text>

                {/* 1. Transferencia Bancaria */}
                <View style={{ backgroundColor: colors.surface, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 6 }}>🏦 Transferencia Bancaria Nacional</Text>
                  
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: 6 }}>
                    <View style={{ flex: 2, minWidth: 140 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Banco emisor</Text>
                      <TextInput value={bankName} onChangeText={setBankName} autoCapitalize="words" placeholder="Ej. Banesco, Mercantil, Venezuela" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Tipo de cuenta</Text>
                      <TextInput value={accountType} onChangeText={setAccountType} autoCapitalize="words" placeholder="Corriente / Ahorro" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Número de cuenta (20 dígitos)</Text>
                  <TextInput value={accountNumber} onChangeText={(t) => setAccountNumber(t.replace(/[^0-9]/g, ''))} placeholder="01340000000000000000" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, marginBottom: 6 }]} keyboardType="numeric" maxLength={20} />

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <View style={{ flex: 2, minWidth: 140 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Titular de la cuenta</Text>
                      <TextInput value={accountHolder} onChangeText={setAccountHolder} autoCapitalize="words" placeholder="Nombre o Razón social" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Cédula / RIF</Text>
                      <TextInput value={accountIdDoc} onChangeText={setAccountIdDoc} autoCapitalize="none" placeholder="J-12345678-9" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                  </View>
                </View>

                {/* 2. Pago Móvil */}
                <View style={{ backgroundColor: colors.surface, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 6 }}>📱 Pago Móvil</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Banco</Text>
                      <TextInput value={pagoMovilBank} onChangeText={setPagoMovilBank} autoCapitalize="words" placeholder="Ej. Banesco (0134)" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Teléfono</Text>
                      <TextInput value={pagoMovilPhone} onChangeText={setPagoMovilPhone} placeholder="04141234567" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12 }]} keyboardType="phone-pad" />
                    </View>
                    <View style={{ flex: 1, minWidth: 110 }}>
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>C.I. / RIF</Text>
                      <TextInput value={pagoMovilId} onChangeText={setPagoMovilId} autoCapitalize="none" placeholder="V-12345678" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                    </View>
                  </View>
                </View>

                {/* 3. Binance / Billetera Digital & Notas */}
                <View style={{ backgroundColor: colors.surface, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 6 }}>🟡 Billetera Digital (Binance Pay / USDT)</Text>
                  <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Binance Pay ID o Correo electrónico registrado</Text>
                  <TextInput value={binanceId} onChangeText={setBinanceId} placeholder="Binance ID (ej. 123456789) o correo de cuenta" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, marginBottom: 6, textTransform: 'none' }]} {...rawCaseField} autoCapitalize="none" />

                  <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Notas / Instrucciones adicionales de pago</Text>
                  <TextInput value={paymentNotes} onChangeText={setPaymentNotes} autoCapitalize="none" placeholder="Ej. Solo transferencias antes de las 2:00 PM…" placeholderTextColor={colors.muted} style={[input, { paddingVertical: 6, fontSize: 12, textTransform: 'none' }]} {...rawCaseField} />
                </View>

                {/* 4. Captura de Billetera / QR / Tron TRX / Volante bancario */}
                <View style={{ backgroundColor: colors.surface, padding: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, marginTop: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                      📸 Captura de Pago / Billetera TRX / Tron / QR
                    </Text>
                    {paymentPhotoUrl ? (
                      <View style={{ backgroundColor: '#064E3B', borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ color: '#34D399', fontSize: 10, fontWeight: '800' }}>✓ Adjuntada</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 8 }}>
                    Sube la captura de pantalla que envió el proveedor (ej. QR de wallet Tron/TRX, dirección USDT, comprobante o cuenta bancaria).
                  </Text>

                  {/* Nombre/descripción opcional de la captura */}
                  <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Descripción / Red (ej. Wallet TRX Tron TRC-20 / QR Mercantil)</Text>
                  <TextInput
                    value={paymentPhotoName}
                    onChangeText={setPaymentPhotoName}
                    placeholder="Ej. Billetera Tron TRX (TRC-20)"
                    placeholderTextColor={colors.muted}
                    style={[input, { paddingVertical: 6, fontSize: 12, marginBottom: 8, textTransform: 'none' }]}
                    {...rawCaseField}
                    autoCapitalize="none"
                  />

                  {paymentPhotoUrl ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceAlt, padding: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, marginBottom: 8 }}>
                      <Image
                        source={{ uri: paymentPhotoUrl }}
                        style={{ width: 56, height: 56, borderRadius: 6, backgroundColor: '#000' }}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }} numberOfLines={1}>
                          {paymentPhotoName || 'Captura de pago / QR'}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                          <TouchableOpacity
                            onPress={() => setVisorCaptura({ url: paymentPhotoUrl, name: paymentPhotoName })}
                            style={{ backgroundColor: colors.brand, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm }}
                          >
                            <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800' }}>👁️ Ver grande</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setPaymentPhotoUrl('');
                              setPaymentPhotoName('');
                            }}
                            style={{ backgroundColor: colors.dangerSoftBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.dangerSoftBorder }}
                          >
                            <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕ Quitar</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ) : null}

                  {/* Botones de acción */}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      disabled={subiendoCaptura}
                      onPress={tomarFotoCaptura}
                      style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                    >
                      <Text style={{ fontSize: 14 }}>📷</Text>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                        {subiendoCaptura ? 'Cargando…' : 'Tomar Foto'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={subiendoCaptura}
                      onPress={subirCapturaArchivo}
                      style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingVertical: 8, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}
                    >
                      <Text style={{ fontSize: 14 }}>📎</Text>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                        {subiendoCaptura ? 'Subiendo…' : 'Subir Captura'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Etiquetas de rubro */}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.md, marginBottom: 2 }}>Etiquetas (rubro que vende)</Text>
              {tags.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: spacing.xs }}>
                  {tags.map((t) => (
                    <TouchableOpacity key={t} onPress={() => setTags((prev) => prev.filter((x) => x !== t))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                      <Text style={{ color: colors.brandContrast, fontSize: 12, fontWeight: '800' }}>🏷️ {t}</Text>
                      <Text style={{ color: colors.brandContrast, fontSize: 12, fontWeight: '900' }}>✕</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                <TextInput value={tagInput} onChangeText={setTagInput} onSubmitEditing={() => addTag()} placeholder="Ej.: VÍVERES" placeholderTextColor={colors.muted} style={[input, { flex: 1 }]} autoCapitalize="characters" />
                <TouchableOpacity onPress={() => addTag()} style={{ paddingHorizontal: spacing.md, justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800' }}>➕ Agregar</Text>
                </TouchableOpacity>
              </View>
              {allTags.filter((t) => !tags.includes(t)).length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: spacing.xs }}>
                  {allTags.filter((t) => !tags.includes(t)).map((t) => (
                    <TouchableOpacity key={t} onPress={() => addTag(t)} style={{ borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>+ {t}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              {formErr ? (
                <View style={{ marginTop: spacing.md, backgroundColor: colors.dangerSoftBg, borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.danger }}>
                  <Text style={{ color: colors.dangerSoftText, fontWeight: '800', fontSize: 13 }}>⚠️ {formErr}</Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                <TouchableOpacity onPress={() => setOpen(false)} style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={guardar} disabled={busy} style={{ flex: 2, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand, opacity: busy ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : 'Guardar'}</Text>
                </TouchableOpacity>
              </View>
              {editing ? (
                <View style={{ marginTop: spacing.sm, gap: 8 }}>
                  {!esProveedorActivo(editing) ? (
                    <TouchableOpacity
                      disabled={accionBajaBusy}
                      onPress={() => void reactivarProveedor(editing)}
                      style={{ padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: '#15803D', opacity: accionBajaBusy ? 0.6 : 1 }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800' }}>♻️ Reactivar proveedor</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      disabled={accionBajaBusy}
                      onPress={() => void desactivarProveedor(editing)}
                      style={{ padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, opacity: accionBajaBusy ? 0.6 : 1 }}
                    >
                      <Text style={{ color: colors.warningSoftText, fontWeight: '800' }}>🚫 Desactivar / Ocultar proveedor</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity disabled={busy || accionBajaBusy} onPress={borrar} style={{ padding: spacing.sm, alignItems: 'center', opacity: busy || accionBajaBusy ? 0.6 : 1 }}>
                    <Text style={{ color: colors.danger, fontWeight: '800' }}>Eliminar proveedor</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal proveedor con historial: Desactivar o Reasignar y eliminar */}
      {depsModal ? (() => {
        const infoDeps = resumirDependenciasProveedor(depsModal.deps);
        const destinos = filtrarProveedoresDestino(suppliers, depsModal.proveedor.id, destinoBusq);
        return (
          <Modal visible transparent animationType="fade" onRequestClose={() => !accionBajaBusy && setDepsModal(null)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.md, zIndex: 9999 }}>
              <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, padding: spacing.md, maxWidth: 540, width: '100%', maxHeight: '90%', alignSelf: 'center', gap: spacing.sm }}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
                  ⚠️ Proveedor con historial asociado
                </Text>
                <Text style={{ color: colors.text, fontSize: 13 }}>
                  <Text style={{ fontWeight: '800' }}>«{depsModal.proveedor.name}»</Text>: {infoDeps.mensaje}
                </Text>

                <TouchableOpacity
                  disabled={accionBajaBusy}
                  onPress={() => void desactivarProveedor(depsModal.proveedor)}
                  style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1.5, borderColor: colors.warningSoftBorder, borderRadius: radius.md, padding: spacing.md, opacity: accionBajaBusy ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 13.5 }}>
                    🚫 Desactivar proveedor (conservar historial)
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                    Lo oculta de los selectores de nuevas compras y del listado activo, sin tocar sus órdenes ni PDFs pasados.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={accionBajaBusy}
                  onPress={() => setReasignarAbierto((v) => !v)}
                  style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1.5, borderColor: reasignarAbierto ? colors.brand : colors.border, borderRadius: radius.md, padding: spacing.md, opacity: accionBajaBusy ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5 }}>
                    🔄 Reasignar registros a otro proveedor y eliminar {reasignarAbierto ? '▲' : '▼'}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                    Útil para limpiar duplicados o registros de prueba: mueve todas sus órdenes, compras, cuentas y requerimientos al proveedor destino y luego elimina este registro.
                  </Text>
                </TouchableOpacity>

                {reasignarAbierto ? (
                  <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs, maxHeight: 260 }}>
                    <TextInput
                      value={destinoBusq}
                      onChangeText={setDestinoBusq}
                      placeholder="🔎 Buscar proveedor destino por nombre o RIF…"
                      placeholderTextColor={colors.muted}
                      style={[input, { paddingVertical: 6, fontSize: 12.5 }]}
                    />
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 150 }}>
                      {destinos.length === 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 12, paddingVertical: 8 }}>No hay proveedores destino coincidentes.</Text>
                      ) : destinos.map((d) => {
                        const selDest = destinoId === d.id;
                        return (
                          <TouchableOpacity
                            key={d.id}
                            onPress={() => setDestinoId(d.id)}
                            style={{
                              paddingVertical: 7,
                              paddingHorizontal: 8,
                              borderRadius: radius.sm,
                              backgroundColor: selDest ? colors.brand : 'transparent',
                              borderBottomWidth: 1,
                              borderBottomColor: colors.border,
                            }}
                          >
                            <Text style={{ color: selDest ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                              {selDest ? '☑️ ' : ''}{d.name}
                            </Text>
                            {d.rif ? (
                              <Text style={{ color: selDest ? colors.brandContrast : colors.muted, fontSize: 10.5 }}>{d.rif}</Text>
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                    <TouchableOpacity
                      disabled={!destinoId || accionBajaBusy}
                      onPress={() => void reasignarYEliminarProveedor()}
                      style={{
                        backgroundColor: colors.danger,
                        borderRadius: radius.md,
                        paddingVertical: spacing.sm,
                        alignItems: 'center',
                        opacity: !destinoId || accionBajaBusy ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12.5 }}>
                        {accionBajaBusy ? 'Reasignando…' : '🔄 Confirmar reasignación y eliminar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <TouchableOpacity
                  disabled={accionBajaBusy}
                  onPress={() => setDepsModal(null)}
                  style={{ paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        );
      })() : null}

      {/* Modal Visor de Captura / QR a Pantalla Completa */}
      <Modal visible={!!visorCaptura} transparent animationType="fade" onRequestClose={() => setVisorCaptura(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
          <View style={{ width: '100%', maxWidth: 500, backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>
                📸 {visorCaptura?.name || 'Captura de Billetera / QR'}
              </Text>
              <TouchableOpacity onPress={() => setVisorCaptura(null)} style={{ padding: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 18, fontWeight: '900' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ alignItems: 'center', padding: spacing.md }}>
              {visorCaptura?.url ? (
                <Image
                  source={{ uri: visorCaptura.url }}
                  style={{ width: '100%', height: 420, borderRadius: radius.md }}
                  resizeMode="contain"
                />
              ) : null}
            </ScrollView>
            <View style={{ padding: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              {visorCaptura?.url ? (
                <TouchableOpacity
                  onPress={() => Linking.openURL(visorCaptura.url)}
                  style={{ paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>🔗 Abrir original</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={() => setVisorCaptura(null)}
                style={{ paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.brand }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '700', fontSize: 12 }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

// ── Compras directas ─────────────────────────────────────────────────────────
// Compra YA hecha (con factura) que entra DIRECTO al inventario al crearla (lo hace
// el trigger de la base, ver compras_directas.sql). NO genera cuenta por pagar: solo
// se carga la factura y pasa al inventario. Reemplaza al viejo flujo de "Solicitudes
// de pedido" (pedir sin precio → aprobar → orden): eso lo cubre la pestaña "Requerimiento".
function ComprasDirectasTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const { session, fullName, role } = useAuth();
  const permisosAprob = usePermisosAprobacion(session?.user?.id ?? null);
  const puedeAprobarPagos = permisosAprob.puedeAprobar;
  const aprobadoresLabel = useMemo(() => {
    const cfgAp = obtenerConfigAprobacionMonto();
    return cfgAp.aprobadoresNombres && cfgAp.aprobadoresNombres.length > 0
      ? cfgAp.aprobadoresNombres.join(' / ')
      : 'Chely';
  }, []);
  const {
    rate: tasaBcv,
    date: tasaBcvFecha,
    source: tasaBcvFuente,
    loading: tasaBcvLoading,
    error: tasaBcvError,
    refresh: refreshTasaBcv,
  } = useBcvRate();
  const toast = useToast();
  const { data: compras, loading, refetch } = useTable<DirectPurchase>('direct_purchases', { orderBy: 'created_at', ascending: false, realtimeFrom: 'direct_purchases' });
  const { data: cuentasDirectas, refetch: refetchCuentasDirectas } = useTable<Cuenta>('cuentas', { orderBy: 'created_at', ascending: false });
  const { data: abonosDirectas, refetch: refetchAbonosDirectas } = useTable<CuentaAbono>('cuenta_abonos', { orderBy: 'fecha', ascending: false });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: suppliers, refetch: refetchSuppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const { data: catalog, refetch: refetchCatalog } = useTable<InventoryLevel>('inventory_levels', { orderBy: 'name' });
  const { data: machinery } = useTable<Machinery>('machinery', { orderBy: 'code' });
  const { data: vehicles } = useTable<Vehicle>('vehicles', { orderBy: 'plate' });
  const [reqsConvertidos, setReqsConvertidos] = useState<Partial<InventoryRequirement>[]>([]);
  const codigosReqDetectadosKey = useMemo(
    () => extraerCodigosReqEnComprasDirectas(compras).sort().join(','),
    [compras],
  );
  React.useEffect(() => {
    let vivo = true;
    const codigos = codigosReqDetectadosKey ? codigosReqDetectadosKey.split(',').filter(Boolean) : [];
    const filtroOr =
      codigos.length > 0
        ? `status.eq.enviado_contado,code.in.(${codigos.join(',')})`
        : 'status.eq.enviado_contado';
    supabase
      .from('inventory_requirements')
      .select('id, code, company_id, supplier_id, iva_alicuota, items, observaciones, note, plan_pago, solicitante_nombre')
      .or(filtroOr)
      .then(
        (res) => {
          if (vivo && Array.isArray(res.data)) {
            setReqsConvertidos(res.data as Partial<InventoryRequirement>[]);
          }
        },
        () => {},
      );
    return () => {
      vivo = false;
    };
  }, [codigosReqDetectadosKey]);

  const buscarReqOrigenDe = (c: DirectPurchase): Partial<InventoryRequirement> | null =>
    encontrarRequerimientoOrigenDeContado(c, reqsConvertidos);
  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa');
  const supplierName = (id: string | null) => (id ? suppliers.find((s) => s.id === id)?.name ?? '—' : '—');

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null); // null = nueva; id = editando una ya cargada
  const [modoVista, setModoVista] = useComprasVista('directas', session?.user?.id, ['actual', 'kanban', 'lista']);
  const [qDirectas, setQDirectas] = useState('');
  const [cdFiltroEstado, setCdFiltroEstado] = useState<'activas' | 'pendientes' | 'pagadas' | 'anuladas' | 'todas'>('activas');
  const hoyCd = useMemo(() => {
    const ve = new Date(Date.now() - 4 * 60 * 60 * 1000);
    return `${ve.getUTCFullYear()}-${String(ve.getUTCMonth() + 1).padStart(2, '0')}-${String(ve.getUTCDate()).padStart(2, '0')}`;
  }, []);
  const [cdDiaResumen, setCdDiaResumen] = useState<string>(() => {
    const ve = new Date(Date.now() - 4 * 60 * 60 * 1000);
    return `${ve.getUTCFullYear()}-${String(ve.getUTCMonth() + 1).padStart(2, '0')}-${String(ve.getUTCDate()).padStart(2, '0')}`;
  });
  const [cdMonedaFiltro, setCdMonedaFiltro] = useState<MonedaFiltroCd>('todas');
  const [cdModoFecha, setCdModoFecha] = useState<ModoFechaCd>('todas');
  const [cdFechaDesde, setCdFechaDesde] = useState('');
  const [cdFechaHasta, setCdFechaHasta] = useState('');
  const [cdFiltroFactura, setCdFiltroFactura] = useState<FiltroFacturaCd>('todas');
  // 🏢 Filtro por Empresa (una o varias) para las compras de contado / urgentes.
  const [cdEmpresaSel, setCdEmpresaSel] = useState<string[]>([]);
  const [cdAnalistaSel, setCdAnalistaSel] = useState('TODOS');
  const [cdSolicitanteSel, setCdSolicitanteSel] = useState('TODOS');
  const [cdEmpresasOpen, setCdEmpresasOpen] = useState(false);
  const [cdEmpresaQ, setCdEmpresaQ] = useState('');
  const toggleCdEmpresa = (id: string) =>
    setCdEmpresaSel((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  // 🏢 Empresas presentes en las compras de contado / urgentes, con su conteo.
  const cdEmpresaCounts = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const c of compras) {
      if (cdFiltroEstado !== 'anuladas' && cdFiltroEstado !== 'todas' && esCompraDirectaAnulada(c)) continue;
      const k = c.company_id || '__sin_empresa__';
      mapa.set(k, (mapa.get(k) || 0) + 1);
    }
    return Array.from(mapa.entries())
      .map(([id, count]) => ({
        id,
        name: id === '__sin_empresa__' ? 'Sin empresa' : companyName(id),
        count,
      }))
      .sort((a, b) => cmpText(a.name, b.name));
  }, [compras, companies, cdFiltroEstado]);
  const [detalleDirectaId, setDetalleDirectaId] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0); // remonta el editor de renglones en cada apertura (limpia texto a medio escribir)
  const [company, setCompany] = useState('');
  const [supplier, setSupplier] = useState('');
  const [provQ, setProvQ] = useState('');               // buscador de proveedores
  const [nuevoProv, setNuevoProv] = useState('');       // crear proveedor en línea
  const [creandoProv, setCreandoProv] = useState(false);
  const [category, setCategory] = useState('repuestos');
  const [cdDestino, setCdDestino] = useState<'maquinaria' | 'vehiculo' | null>(null);
  const [cdMachineryId, setCdMachineryId] = useState<string | null>(null);
  const [cdVehicleId, setCdVehicleId] = useState<string | null>(null);
  const [cdPickOpen, setCdPickOpen] = useState(false);
  const [cdBusqEq, setCdBusqEq] = useState('');
  const [condicionesPago, setCondicionesPago] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<PurchaseLine[]>([{ description: '', qty: 1, unit: '', price: 0 }]);
  // 🧾 La alícuota de IVA: nace en 16 y se puede cambiar (texto crudo para dejar
  //    teclear "8,5"). Editando una compra vieja sin IVA, sale su 0 real.
  const [alicuota, setAlicuota] = useState(String(IVA_POR_DEFECTO));
  const [islrCfg, setIslrCfg] = useState({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
  const [factura, setFactura] = useState<{ url: string; kind: 'image' | 'pdf'; name: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [busy, setBusy] = useState(false);
  // Carpeta de Storage para la factura de ESTA compra en edición (la fila aún no
  // existe al subir; el path solo organiza el archivo, no depende del id real).
  const [draftId] = useState(() => (globalThis as any)?.crypto?.randomUUID?.() ?? String(Date.now()));
  // Vista de la factura ya cargada (imagen o PDF).
  const [preview, setPreview] = useState<DirectPurchase | null>(null);
  // Foto del repuesto / objeto comprado (opcional)
  const [fotoProducto, setFotoProducto] = useState<FotoProductoData | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [previewFoto, setPreviewFoto] = useState<{ url: string; title: string } | null>(null);

  const [subiendoItemIndex, setSubiendoItemIndex] = useState<number | null>(null);
  const [enviarARevisionChely, setEnviarARevisionChely] = useState(false);
  const [cdEstadoPagoInicial, setCdEstadoPagoInicial] = useState<'pagada' | 'pendiente'>('pagada');
  const [cdAutorizado, setCdAutorizado] = useState<PersonaElegida>(SIN_PERSONA);
  const [cdPagadoPor, setCdPagadoPor] = useState<PersonaElegida>(SIN_PERSONA);
  const [cdFrente, setCdFrente] = useState('');
  const [cdMoneda, setCdMoneda] = useState<'USD' | 'VES'>('USD');
  const [cdTasaTexto, setCdTasaTexto] = useState('');
  const [cdEditandoHistorica, setCdEditandoHistorica] = useState(false);
  const [cdTasaManualTouched, setCdTasaManualTouched] = useState(false);
  const [cdRefrescandoTasa, setCdRefrescandoTasa] = useState(false);
  const [cdCotizaciones, setCdCotizaciones] = useState<CotizacionAlternativa[]>([]);
  const [cdCotizacionesModalOpen, setCdCotizacionesModalOpen] = useState(false);
  const [cdCardCotizTarget, setCdCardCotizTarget] = useState<DirectPurchase | null>(null);
  const [cdSalidaInmediata, setCdSalidaInmediata] = useState(false);
  const [cdSalidaTouched, setCdSalidaTouched] = useState(false);
  const [comprobantePago, setComprobantePago] = useState<{ url: string; kind: 'image' | 'pdf'; name: string } | null>(null);
  const [cdRefPago, setCdRefPago] = useState('');
  const [subiendoComprobante, setSubiendoComprobante] = useState(false);
  const [previewComprobante, setPreviewComprobante] = useState<{ url: string; kind: 'image' | 'pdf'; name: string; code?: string | null } | null>(null);
  const [personasNomina, setPersonasNomina] = useState<PersonaNomina[]>([]);
  const [contactosLista, setContactosLista] = useState<{ id: string; name: string }[]>([]);
  const [payrollAreas, setPayrollAreas] = useState<string[]>([]);
  const [cargandoNomina, setCargandoNomina] = useState(false);

  React.useEffect(() => {
    if (!open) return;
    let vivo = true;
    (async () => {
      setCargandoNomina(true);
      const [emp, cont, pComps] = await Promise.all([
        supabase.from('employees').select('id, first_name, last_name, cedula, cargo, department, status')
          .then((r) => r.data ?? [], () => [] as any[]),
        supabase.from('contactos').select('id, name').then((r) => r.data ?? [], () => [] as any[]),
        supabase.from('payroll_companies').select('name, active').eq('active', true)
          .then((r) => r.data ?? [], () => [] as any[]),
      ]);
      if (!vivo) return;
      setPersonasNomina(personasDeNomina(emp as any[]));
      setContactosLista((cont as any[]).map((c) => ({ id: String(c.id), name: String(c.name ?? '') })));
      setPayrollAreas((pComps as any[]).map((c) => String(c?.name ?? '')));
      setCargandoNomina(false);
    })();
    return () => { vivo = false; };
  }, [open]);

  const catalogoAreasCd = useMemo(() => {
    const previosFrentes = compras.map((c) => extraerContadoMeta(c.note)?.frente ?? null);
    return construirCatalogoAreas(
      personasNomina.map((p) => p.area),
      payrollAreas,
      previosFrentes,
      ['CDT', 'CDT PLAYA ESCONDIDA', 'TALLER MECÁNICO', 'PLANTA', 'ALMACÉN', 'ADMINISTRACIÓN'],
    );
  }, [personasNomina, payrollAreas, compras]);

  const guardarContactoCd = async (nombre: string): Promise<string | null> => {
    const fila = contactoDesdeNombre(nombre);
    if (!fila) return null;
    const { data, error } = await supabase.from('contactos')
      .insert({ ...fila, created_by: session?.user?.id ?? null }).select('id');
    if (error) {
      return /duplicate|unique/i.test(error.message)
        ? null
        : `El nombre quedó en la compra, pero no se pudo agregar a Contactos: ${error.message}`;
    }
    if (!data || data.length === 0) {
      return 'El nombre quedó en la compra, pero no se agregó a Contactos (falta permiso).';
    }
    setContactosLista((p) => [...p, { id: String(data[0].id), name: nombre }]);
    return null;
  };

  // 🔄 Al abrir el formulario de Compras de Contado, asegurar la tasa BCV vigente de hoy
  // (evita quedarse con una tasa en caché de un día anterior si la pestaña quedó abierta).
  React.useEffect(() => {
    if (!open) return;
    const hoy = todayIsoVE();
    if (!tasaBcv || tasaBcvFecha !== hoy) {
      void refreshTasaBcv();
    }
  }, [open]);

  // 💱 Si la compra es nueva o está abierta (NO pagada/cerrada) y el usuario no fijó una tasa manual,
  // sincronizar automáticamente con la tasa BCV vigente del día y recalcular renglones.
  React.useEffect(() => {
    if (!open || cdEditandoHistorica || cdTasaManualTouched) return;
    if (!(Number(tasaBcv) > 0)) return;
    const tasaStr = String(tasaBcv);
    if (cdTasaTexto !== tasaStr) {
      setCdTasaTexto(tasaStr);
      setItems((prev) => prev.map((l) => normalizarRenglonCompraContado(l, cdMoneda, Number(tasaBcv))));
    }
  }, [open, cdEditandoHistorica, cdTasaManualTouched, tasaBcv, cdMoneda]);

  const tasaEfectivaCd = useMemo(() => {
    const escrita = parseNum(cdTasaTexto);
    if (escrita > 0) return escrita;
    return Number(tasaBcv) > 0 ? Number(tasaBcv) : 0;
  }, [cdTasaTexto, tasaBcv]);

  const refrescarTasaEnFormularioCd = async () => {
    setCdRefrescandoTasa(true);
    try {
      const res = await refreshTasaBcv();
      if (res.error && !(Number(res.rate) > 0)) {
        toast.error(`No se pudo cargar la tasa del día: ${res.error}`);
        return;
      }
      if (Number(res.rate) > 0) {
        const tNueva = Number(res.rate);
        setCdTasaManualTouched(false);
        setCdTasaTexto(String(tNueva));
        setItems((prev) => prev.map((l) => normalizarRenglonCompraContado(l, cdMoneda, tNueva)));
        if (res.error) {
          toast.info(`BCV en línea no respondió (${res.error}). Se aplicó la última tasa guardada: Bs ${tNueva.toLocaleString('es-VE')}/$.`);
        } else {
          toast.success(`Tasa actualizada a Bs ${tNueva.toLocaleString('es-VE')}/$ (${fechaBcvLegible(res.date) || 'hoy'}).`);
        }
      }
    } finally {
      setCdRefrescandoTasa(false);
    }
  };

  const cambiarMonedaCd = (nueva: 'USD' | 'VES') => {
    if (nueva === cdMoneda) return;
    if (nueva === 'VES' && !cdTasaTexto.trim() && Number(tasaBcv) > 0) {
      setCdTasaTexto(String(tasaBcv));
    }
    const tUsar = parseNum(cdTasaTexto) > 0 ? parseNum(cdTasaTexto) : (Number(tasaBcv) > 0 ? Number(tasaBcv) : 0);
    setItems((prev) =>
      prev.map((l) => {
        if (nueva === 'VES') {
          const pBs = (Number(l.price_bs) || 0) > 0
            ? Number(l.price_bs) || 0
            : tUsar > 0 && (Number(l.price) || 0) > 0
              ? Math.round((Number(l.price) || 0) * tUsar * 100) / 100
              : 0;
          const q = Number(l.qty) || 0;
          const totBs = (Number(l.total_bs) || 0) > 0 ? Number(l.total_bs) || 0 : Math.round(q * pBs * 100) / 100;
          return normalizarRenglonCompraContado({ ...l, price_bs: pBs, total_bs: totBs, modo_precio: l.modo_precio || 'unidad' }, 'VES', tUsar);
        }
        return normalizarRenglonCompraContado(l, 'USD', tUsar);
      }),
    );
    setCdMoneda(nueva);
    setFormKey((k) => k + 1);
  };

  const actualizarTasaCd = (txt: string, manual = true) => {
    setCdTasaManualTouched(manual);
    setCdTasaTexto(txt);
    const tNum = parseNum(txt);
    if (tNum > 0) {
      setItems((prev) => prev.map((l) => normalizarRenglonCompraContado(l, cdMoneda, tNum)));
    }
  };

  const buscarCuentaEspejoDirecta = (cdId?: string | null): Cuenta | null => {
    if (!cdId) return null;
    const tag = `[COMPRA_DIRECTA_ID:${cdId}]`;
    return (
      cuentasDirectas.find(
        (cta) => cta.tipo === 'por_pagar' && cta.estado !== 'anulada' && String(cta.nota || '').includes(tag),
      ) ||
      cuentasDirectas.find(
        (cta) => cta.tipo === 'por_pagar' && String(cta.nota || '').includes(tag),
      ) ||
      null
    );
  };

  const abonosDeCuentaDirecta = (ctaId?: string | null): CuentaAbono[] => {
    if (!ctaId) return [];
    return abonosDirectas.filter((a) => a.cuenta_id === ctaId);
  };

  const refrescarTodoDirectas = () => {
    refetch();
    refetchCuentasDirectas();
    refetchAbonosDirectas();
    refetchCatalog();
  };

  const resetForm = () => {
    setOpen(false); setEditingId(null); setCompany(''); setSupplier(''); setProvQ(''); setNuevoProv('');
    setCategory('repuestos'); setCdDestino(null); setCdMachineryId(null); setCdVehicleId(null); setCdPickOpen(false); setCdBusqEq('');
    setCondicionesPago(''); setNote(''); setItems([{ description: '', qty: 1, unit: '', price: 0 }]);
    setAlicuota(String(IVA_POR_DEFECTO)); setFactura(null); setFotoProducto(null); setSubiendoItemIndex(null);
    setIslrCfg({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
    setEnviarARevisionChely(false); setCdEstadoPagoInicial('pagada');
    setCdAutorizado(SIN_PERSONA); setCdPagadoPor(SIN_PERSONA); setCdFrente('');
    setCdMoneda('USD'); setCdTasaTexto(tasaBcv ? String(tasaBcv) : '');
    setCdEditandoHistorica(false); setCdTasaManualTouched(false);
    setCdSalidaInmediata(false); setCdSalidaTouched(false);
    setCdCotizaciones([]);
    setComprobantePago(null); setCdRefPago('');
  };

  // Crear un proveedor NUEVO sin salir de la compra (se guarda en `suppliers` y
  // queda elegido). Antes había que ir a la pestaña Proveedores primero.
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
    await refetchSuppliers();
    if (data?.id) setSupplier(data.id);
    toast.success('Proveedor creado.');
  };

  const abrirNueva = () => {
    setEditingId(null); setCompany(''); setSupplier(''); setCategory('repuestos');
    setCdDestino(null); setCdMachineryId(null); setCdVehicleId(null); setCdPickOpen(false); setCdBusqEq('');
    setCondicionesPago(''); setNote('');
    setItems([{ description: '', qty: 1, unit: '', price: 0 }]); setAlicuota(String(IVA_POR_DEFECTO));
    setIslrCfg({ activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) });
    setFactura(null); setFotoProducto(null); setSubiendoItemIndex(null);
    setEnviarARevisionChely(false); setCdEstadoPagoInicial('pagada');
    setCdAutorizado(SIN_PERSONA); setCdPagadoPor(SIN_PERSONA); setCdFrente('');
    setCdMoneda('USD'); setCdTasaTexto(tasaBcv ? String(tasaBcv) : '');
    setCdEditandoHistorica(false); setCdTasaManualTouched(false);
    setCdSalidaInmediata(false); setCdSalidaTouched(false);
    setCdCotizaciones([]);
    setComprobantePago(null); setCdRefPago('');
    setFormKey((k) => k + 1); setOpen(true);
  };

  const abrirEditar = (c: DirectPurchase) => {
    setDetalleDirectaId(null);
    setEditingId(c.id);
    setCompany(c.company_id ?? '');
    setSupplier(c.supplier_id ?? '');
    setCategory(c.category ?? 'repuestos');
    setCdDestino(c.machinery_id ? 'maquinaria' : c.vehicle_id ? 'vehiculo' : null);
    setCdMachineryId(c.machinery_id ?? null);
    setCdVehicleId(c.vehicle_id ?? null);
    setCdPickOpen(false);
    setCdBusqEq('');
    setCondicionesPago(extraerCondicionesPago(c.note));
    setNote(limpiarNotaFotoProducto(c.note));
    const metaPrev = extraerContadoMeta(c.note);
    const ctaPrev = buscarCuentaEspejoDirecta(c.id);
    const reciboPrev = extraerReciboPagoCuenta({ nota: c.note }) || (ctaPrev ? extraerReciboPagoCuenta(ctaPrev) : null);
    setCdAutorizado(
      metaPrev?.autorizadoPor
        ? { nombre: metaPrev.autorizadoPor, employeeId: metaPrev.autorizadoEmployeeId ?? null }
        : SIN_PERSONA,
    );
    setCdPagadoPor(
      metaPrev?.pagadoPor
        ? { nombre: metaPrev.pagadoPor, employeeId: metaPrev.pagadoEmployeeId ?? null }
        : SIN_PERSONA,
    );
    setCdFrente(metaPrev?.frente ?? '');
    const reqOrigEdit = buscarReqOrigenDe(c);
    const itemsEdit = enriquecerRenglonesContadoConReqOrigen(c.items, reqOrigEdit, c.supplier_id);
    const esVesPrev = esCompraContadoEnVes(metaPrev, itemsEdit);
    setCdMoneda(esVesPrev ? 'VES' : 'USD');
    const abonosPrev = abonosDeCuentaDirecta(ctaPrev?.id);
    const estLiqEdit = resolverEstadoLiquidacionContado(c, ctaPrev, abonosPrev);
    const esHistoricaEdit = estLiqEdit.situacion === 'pagada' || estLiqEdit.situacion === 'anulada';
    setCdEditandoHistorica(esHistoricaEdit);
    setCdTasaManualTouched(false);
    const tasaResEdit = resolverTasaCompraContado({
      situacion: estLiqEdit.situacion,
      moneda: esVesPrev ? 'VES' : 'USD',
      totalUsd: estLiqEdit.totalUsd,
      meta: metaPrev,
      items: itemsEdit,
      tasaBcvHoy: tasaBcv,
      fechaTasaHoy: tasaBcvFecha,
      fechaCompra: c.created_at,
    });
    const tasaInicialEdit = tasaResEdit.tasaEfectiva;
    setCdTasaTexto(tasaInicialEdit > 0 ? String(tasaInicialEdit) : '');
    setCdSalidaInmediata(Boolean(metaPrev?.salidaInmediata));
    setCdCotizaciones(extraerCotizacionesContado(c.note));
    setCdSalidaTouched(true);
    setComprobantePago(
      reciboPrev?.url
        ? { url: reciboPrev.url, kind: reciboPrev.tipo === 'pdf' ? 'pdf' : 'image', name: reciboPrev.nombre || 'Comprobante de pago' }
        : null,
    );
    setCdRefPago(reciboPrev?.referencia ?? '');
    const itemsPreparados = itemsEdit.length
      ? itemsEdit.map((l) =>
          !esHistoricaEdit && tasaInicialEdit > 0
            ? normalizarRenglonCompraContado({ ...l }, esVesPrev ? 'VES' : 'USD', tasaInicialEdit)
            : { ...l },
        )
      : [{ description: '', qty: 1, unit: '', price: 0 }];
    setItems(itemsPreparados);
    // Compra vieja sin IVA: alícuota 0, para que editarla no le invente IVA.
    setAlicuota(String(c.alicuota_iva ?? 0));
    const islrCd = resolverIslrEfectivoEnCadena([c.note, ctaPrev?.nota, reqOrigEdit?.observaciones]);
    setIslrCfg(
      islrCd
        ? { activo: true, codigo: islrCd.codigo, pct: String(islrCd.pct) }
        : { activo: false, codigo: CONCEPTO_ISLR_SERVICIO_DEFAULT, pct: String(ISLR_PCT_SERVICIO_DEFAULT) },
    );
    setFactura(c.factura_url ? { url: c.factura_url, kind: (c.factura_type as 'image' | 'pdf') ?? 'image', name: c.factura_name ?? 'factura' } : null);
    setFotoProducto(extraerFotoProducto(c));
    setSubiendoItemIndex(null);
    setCdEstadoPagoInicial(ctaPrev?.estado === 'pendiente' ? 'pendiente' : 'pagada');
    setEnviarARevisionChely(Boolean(ctaPrev && ctaPrev.estado !== 'anulada'));
    setFormKey((k) => k + 1); setOpen(true);
  };

  const adjuntarFactura = async () => {
    setSubiendo(true);
    try {
      const res = await pickAndUploadDocFile('compras-directas', draftId);
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setFactura({ url: res.url!, kind: res.kind ?? 'image', name: res.name ?? 'factura' });
      toast.success('Factura adjuntada.');
    } finally { setSubiendo(false); }
  };

  const tomarFotoFactura = async () => {
    if (subiendo) return;
    setSubiendo(true);
    try {
      const res = await takePhotoAndUpload(draftId, 'compras-directas');
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setFactura({ url: res.url!, kind: 'image', name: 'Foto de factura' });
      toast.success('Foto de factura tomada.');
    } finally { setSubiendo(false); }
  };

  const adjuntarComprobantePago = async () => {
    if (subiendoComprobante) return;
    setSubiendoComprobante(true);
    try {
      const res = await pickAndUploadDocFile('compras-directas-recibos', draftId);
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setComprobantePago({ url: res.url!, kind: res.kind ?? 'image', name: res.name ?? 'Comprobante de pago' });
      toast.success('Comprobante de pago adjuntado.');
    } finally { setSubiendoComprobante(false); }
  };

  const tomarFotoComprobantePago = async () => {
    if (subiendoComprobante) return;
    setSubiendoComprobante(true);
    try {
      const res = await takePhotoAndUpload(draftId, 'compras-directas-recibos');
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setComprobantePago({ url: res.url!, kind: 'image', name: 'Foto de comprobante de pago' });
      toast.success('Foto de comprobante de pago tomada.');
    } finally { setSubiendoComprobante(false); }
  };

  const tomarFotoProducto = async () => {
    if (subiendoFoto) return;
    setSubiendoFoto(true);
    try {
      const res = await takePhotoAndUpload(draftId, 'compras-directas-productos');
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setFotoProducto({ url: res.url!, name: 'Foto de la pieza' });
      toast.success('Foto de la pieza tomada.');
    } finally { setSubiendoFoto(false); }
  };

  const elegirFotoProducto = async () => {
    if (subiendoFoto) return;
    setSubiendoFoto(true);
    try {
      const res = Platform.OS === 'web'
        ? await pickAndUploadDocFile('compras-directas-productos', draftId)
        : await pickPhotoFromGalleryAndUpload(draftId, 'compras-directas-productos');
      if (!res.ok) { if (res.error) toast.error(res.error); return; }
      setFotoProducto({ url: res.url!, name: (res as any).name || 'Foto de la pieza' });
      toast.success('Foto de la pieza adjuntada.');
    } finally { setSubiendoFoto(false); }
  };

  const tomarFotoRenglon = async (index: number) => {
    if (subiendoItemIndex !== null) return;
    setSubiendoItemIndex(index);
    try {
      const res = await takePhotoAndUpload(draftId, 'compras-directas-productos');
      if (!res.ok) {
        if (res.error && !res.error.includes('cancel') && !res.error.includes('denegado')) {
          toast.error(res.error);
        }
        return;
      }
      if (res.url) {
        setItems((prev) => prev.map((l, j) => (j === index ? { ...l, image_url: res.url } : l)));
        // La foto del renglón es de ESE renglón; solo con UN renglón es también la general.
        if (!fotoProducto && items.length === 1) {
          setFotoProducto({ url: res.url, name: `Foto de la pieza (Renglón ${index + 1})` });
        }
        toast.success(`Foto agregada al renglón ${index + 1}.`);
      }
    } finally {
      setSubiendoItemIndex(null);
    }
  };

  const elegirFotoRenglon = async (index: number) => {
    if (subiendoItemIndex !== null) return;
    setSubiendoItemIndex(index);
    try {
      const res = Platform.OS === 'web'
        ? await pickAndUploadDocFile('compras-directas-productos', draftId)
        : await pickPhotoFromGalleryAndUpload(draftId, 'compras-directas-productos');
      if (!res.ok) {
        if (res.error && !res.error.includes('cancel') && !res.error.includes('denegado')) {
          toast.error(res.error);
        }
        return;
      }
      if (res.url) {
        setItems((prev) => prev.map((l, j) => (j === index ? { ...l, image_url: res.url } : l)));
        // La foto del renglón es de ESE renglón; solo con UN renglón es también la general.
        if (!fotoProducto && items.length === 1) {
          setFotoProducto({ url: res.url, name: (res as any).name || `Foto de la pieza (Renglón ${index + 1})` });
        }
        toast.success(`Foto agregada al renglón ${index + 1}.`);
      }
    } finally {
      setSubiendoItemIndex(null);
    }
  };

  const quitarFotoRenglon = (index: number) => {
    setItems((prev) => prev.map((l, j) => (j === index ? { ...l, image_url: null } : l)));
  };

  const quitarFotoProducto = () => {
    setFotoProducto(null);
  };

  const crear = async () => {
    if (!company) return toast.error('Elige la empresa.');
    if (!supplier) return toast.error('Elige el proveedor (a quién se le paga).');
    if (cdMoneda === 'VES' && !(tasaEfectivaCd > 0)) {
      return toast.error('Indica una tasa BCV mayor a 0 para convertir los Bolívares.');
    }
    // La compra de contado SÍ lleva precio: entra al inventario con su costo en US$.
    const clean = items
      .filter((l) => l.description.trim() && Number(l.qty) > 0)
      .map((l) => normalizarRenglonCompraContado(l, cdMoneda, tasaEfectivaCd));
    if (!clean.length) return toast.error('Agrega al menos un renglón con producto y cantidad.');

    // 📷 La foto es OPCIONAL. Cada renglón guarda la SUYA (items[].image_url). La foto
    //    general y la del renglón solo se igualan si la compra tiene UN renglón: con varios no
    //    se sabe de cuál producto es (28-oct-2026: «cada foto para su objeto»).
    const unRenglon = clean.length === 1;
    let fotoDefinitiva = fotoProducto;
    if (unRenglon && !fotoDefinitiva?.url && clean[0]?.image_url) {
      fotoDefinitiva = { url: clean[0].image_url, name: 'Foto del producto' };
    }
    if (unRenglon && fotoDefinitiva?.url && !clean[0]?.image_url) {
      clean[0] = { ...clean[0], image_url: fotoDefinitiva.url };
    }

    setBusy(true);
    // 🧾 La alícuota se acota a [0, 100]; el total guardado YA incluye el IVA.
    const alic = Math.min(100, Math.max(0, parseNum(alicuota) || 0));
    const resumenMontos = calcularResumenCompraContado(clean, cdMoneda, tasaEfectivaCd, alic);
    const ahoraMetaIso = new Date().toISOString();
    const hoyMetaYmd = new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10);
    const autorActual = fullName || session?.user?.email || 'Compras';
    const metaContado: ContadoUrgenteMeta = {
      autorizadoPor: cdAutorizado.nombre ? cdAutorizado.nombre.trim().toUpperCase() : null,
      autorizadoEmployeeId: cdAutorizado.employeeId ?? null,
      pagadoPor: cdPagadoPor.nombre ? cdPagadoPor.nombre.trim().toUpperCase() : null,
      pagadoEmployeeId: cdPagadoPor.employeeId ?? null,
      frente: cdFrente.trim().toUpperCase() || null,
      moneda: cdMoneda,
      totalBs: resumenMontos.totalBs > 0 ? resumenMontos.totalBs : null,
      tasaBcv: tasaEfectivaCd > 0 ? tasaEfectivaCd : null,
      salidaInmediata: cdSalidaInmediata,
    };
    const compraAnterior = editingId ? compras.find((x) => x.id === editingId) ?? null : null;
    const ctaAnterior = editingId ? buscarCuentaEspejoDirecta(editingId) : null;
    const reciboPrevEdicion = compraAnterior
      ? extraerReciboPagoCuenta({ nota: compraAnterior.note }) || (ctaAnterior ? extraerReciboPagoCuenta(ctaAnterior) : null)
      : null;
    const facPrevEdicion = compraAnterior
      ? extraerFacturaCuenta({ nota: compraAnterior.note }) || (ctaAnterior ? extraerFacturaCuenta(ctaAnterior) : null)
      : null;
    const sinFacPrevEdicion = compraAnterior
      ? extraerSinFacturaJustificada(compraAnterior.note) || (ctaAnterior ? extraerSinFacturaJustificada(ctaAnterior.nota) : null)
      : null;
    const reciboContadoObj =
      comprobantePago?.url || cdRefPago.trim()
        ? {
            ...(reciboPrevEdicion && comprobantePago?.url && reciboPrevEdicion.url === comprobantePago.url
              ? reciboPrevEdicion
              : {}),
            url: comprobantePago?.url ?? null,
            tipo: comprobantePago?.kind ?? ('image' as const),
            nombre: comprobantePago?.name ?? 'Comprobante de pago',
            fecha: reciboPrevEdicion?.fecha || hoyMetaYmd,
            referencia: cdRefPago.trim().toUpperCase() || null,
            subidoPor: reciboPrevEdicion?.subidoPor || autorActual,
            subidoAt: reciboPrevEdicion?.subidoAt || ahoraMetaIso,
          }
        : null;
    const totalCalculado = Math.round((linesTotal(clean) + ivaDe(clean, alic)) * 100) / 100;
    const notaConFoto = empaquetarNotaConFotoProducto(note.trim().toUpperCase(), fotoDefinitiva);
    let notaGuardar = inyectarCondicionesPagoEnNota(notaConFoto, condicionesPago.trim().toUpperCase());
    notaGuardar = inyectarContadoMetaEnNota(notaGuardar, metaContado);
    notaGuardar = inyectarCotizacionesContado(notaGuardar, cdCotizaciones);
    notaGuardar = inyectarReciboPagoEnNota(notaGuardar, reciboContadoObj);
    if (factura?.url) {
      if (facPrevEdicion && compraAnterior?.factura_url === factura.url) {
        notaGuardar = inyectarFacturaEnCuentaNota(notaGuardar, facPrevEdicion) || notaGuardar;
      }
    } else if (sinFacPrevEdicion) {
      notaGuardar = aplicarSinFacturaJustificadaEnNota(notaGuardar, sinFacPrevEdicion);
    }
    if (compraAnterior || ctaAnterior) {
      notaGuardar = preservarHistorialYEnvioEnTexto(compraAnterior?.note || ctaAnterior?.nota, notaGuardar) || notaGuardar;
    }
    const eventosHistorialGuardar: EntradaEventoHistorialCompra[] = [];
    if (!editingId) {
      eventosHistorialGuardar.push({
        tipo: 'req_creado',
        fecha: ahoraMetaIso,
        usuarioNombre: autorActual,
        usuarioId: session?.user?.id ?? null,
        origen: 'por_pagar',
        titulo: '⚡ Compra de contado / urgente registrada',
        detalle: `Compra de contado / urgente registrada (${clean.length} ítem(s) · ${usd(totalCalculado)} · ${cdEstadoPagoInicial === 'pendiente' ? 'Pendiente por pagar' : 'Pagada'})`,
        montoDespuesUsd: totalCalculado,
      });
    } else if (compraAnterior) {
      const diffItemsEd = calcularDiffItemsCompra(
        purchaseLinesARequirementLines(compraAnterior.items),
        purchaseLinesARequirementLines(clean),
      );
      if (diffItemsEd.hayCambios) {
        eventosHistorialGuardar.push({
          tipo: 'items_modificados',
          fecha: ahoraMetaIso,
          usuarioNombre: autorActual,
          usuarioId: session?.user?.id ?? null,
          origen: 'por_pagar',
          titulo: `✏️ Ítems modificados (${compraAnterior.code || 'Contado'})`,
          detalle: diffItemsEd.resumenTexto,
          montoAntesUsd: Number(compraAnterior.total) || 0,
          montoDespuesUsd: totalCalculado,
          cambiosItems: diffItemsEd.cambiosItems,
        });
      }
      const cambiosCab = resumirCambiosCabeceraCompra([
        { etiqueta: 'Empresa', antes: companyName(compraAnterior.company_id), despues: companyName(company) },
        { etiqueta: 'Proveedor', antes: supplierName(compraAnterior.supplier_id), despues: supplierName(supplier) },
        { etiqueta: 'Total', antes: usd(compraAnterior.total), despues: usd(totalCalculado) },
        { etiqueta: 'Nota', antes: limpiarNotaFotoProducto(compraAnterior.note), despues: note.trim().toUpperCase() },
      ]);
      if (cambiosCab.length > 0) {
        eventosHistorialGuardar.push({
          tipo: 'solicitud_editada',
          fecha: ahoraMetaIso,
          usuarioNombre: autorActual,
          usuarioId: session?.user?.id ?? null,
          origen: 'por_pagar',
          titulo: `✏️ Datos editados (${compraAnterior.code || 'Contado'})`,
          detalle: `Datos editados: ${cambiosCab.join(' · ')}`,
          montoAntesUsd: Number(compraAnterior.total) || 0,
          montoDespuesUsd: totalCalculado,
        });
      }
    }
    for (const ev of eventosHistorialGuardar) {
      notaGuardar = anexarEventoHistorial(notaGuardar, ev);
    }
    const pctIslrCd = Number(String(islrCfg.pct).replace(',', '.')) || 0;
    const subCdUsd = linesTotal(clean);
    const cfgIslrGuardarCd = islrCfg.activo && pctIslrCd > 0
      ? {
          activo: true,
          pct: pctIslrCd,
          codigo: islrCfg.codigo,
          baseImponibleUsd: subCdUsd,
          totalFacturaUsd: totalCalculado,
        }
      : editingId
        ? { activo: false, explicito: true }
        : null;
    notaGuardar = aplicarIslrEnNota(notaGuardar, cfgIslrGuardarCd) || null;
    if (compraAnterior?.note) {
      const planPrevCd = extraerPlanPagoContado(compraAnterior.note);
      if (planPrevCd.desactivado) {
        notaGuardar = inyectarPlanPagoContadoEnNota(notaGuardar, null, { explicitoOff: true });
      } else if (planPrevCd.plan) {
        notaGuardar = inyectarPlanPagoContadoEnNota(notaGuardar, planPrevCd.plan);
      }
    }
    const payload = {
      company_id: company, supplier_id: supplier, category,
      items: clean, total: totalCalculado,
      alicuota_iva: alic,
      factura_url: factura?.url ?? null, factura_type: factura?.kind ?? null, factura_name: factura?.name ?? null,
      // Sin foto_producto_url / foto_producto_name: direct_purchases NO tiene esas columnas y
      // mandarlas hacía fallar TODA compra directa desde el 27-oct (con o sin foto). La foto
      // general viaja en la nota (empaquetarNotaConFotoProducto) y la lee extraerFotoProducto.
      note: notaGuardar,
      machinery_id: cdDestino === 'maquinaria' ? cdMachineryId : null,
      vehicle_id: cdDestino === 'vehiculo' ? cdVehicleId : null,
    };
    const { data: filasCd, error } = editingId
      ? await supabase.from('direct_purchases').update(payload).eq('id', editingId).select('id, code, created_at')
      : await supabase.from('direct_purchases').insert({ ...payload, created_by: session?.user?.id ?? null }).select('id, code, created_at');
    setBusy(false);
    if (error) {
      if (/alicuota_iva/i.test(error.message)) { toast.error('Falta la columna del IVA en la base: pide correr el SQL de "alicuota_iva" para habilitarlo.'); return; }
      if (/direct_purchases|relation|does not exist|column/i.test(error.message)) { toast.error('Corre "compras_directas.sql" en Supabase para habilitar Compras Directas.'); return; }
      if (editingId && /reapply|trigger|function/i.test(error.message)) { toast.error('Corre "compras_directas_editar.sql" en Supabase para habilitar la edición.'); return; }
      return toast.error(error.message);
    }
    if (!filasCd || filasCd.length === 0) {
      return toast.error('No se guardó la compra de contado: tu usuario no tiene permiso de escritura en Compras.');
    }
    const editado = !!editingId;
    const savedCd = filasCd[0] as { id: string; code?: string | null; created_at?: string | null };

    const maqSelObj = payload.machinery_id ? machinery.find((m) => m.id === payload.machinery_id) : null;
    const vehSelObj = payload.vehicle_id ? vehicles.find((v) => v.id === payload.vehicle_id) : null;
    const equipoDestinoLbl = maqSelObj
      ? etiquetaMaquinariaConPlaca(maqSelObj)
      : vehSelObj
        ? etiquetaVehiculoConPlaca(vehSelObj)
        : null;

    // ⚡ Entrada + Salida inmediata de inventario (conciliación 100% aditiva sin DELETE):
    // El trigger de `direct_purchases` ya ingresó los productos al inventario; aquí emitimos
    // la salida inmediata al equipo/frente (o el reverso si se desmarcó al editar).
    let avisoSalidaInv: string | null = null;
    try {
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
      const deseados = clean
        .map((l) => {
          const resolvedId = l.item_id || idPorNombre.get(norm(l.description)) || '';
          return {
            item_id: resolvedId,
            qty: Number(l.qty) || 0,
            unit_cost: Number(l.price) || null,
          };
        })
        .filter((x) => Boolean(x.item_id) && x.qty > 0);

      const modoInv: ModoInventarioContado = cdSalidaInmediata ? 'consumo_directo' : 'inventario';
      const deltas = reconciliarMovimientosContado(
        deseados,
        modoInv,
        (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
      );

      if (deltas.length > 0) {
        let filasMov: Record<string, unknown>[] = deltas.map((d) => {
          const baseReason = construirMotivoSalidaContado({
            cdId: savedCd.id,
            code: savedCd.code,
            equipoLabel: equipoDestinoLbl,
            frente: metaContado.frente,
            autorizadoPor: metaContado.autorizadoPor,
            pagadoPor: metaContado.pagadoPor,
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
            company_id: company || null,
            machinery_id: d.esReverso || d.kind === 'entrada' ? null : payload.machinery_id,
            vehicle_id: d.esReverso || d.kind === 'entrada' ? null : payload.vehicle_id,
            created_by: session?.user?.id ?? null,
          };
        });

        let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
        for (const paso of PASOS_SIN_MIGRACION) {
          if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
          filasMov = quitarColumnas(filasMov, paso.columnas);
          resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
        }
        if (resMov.error) {
          avisoSalidaInv = `La compra se guardó, pero falló la salida automática del inventario: ${resMov.error.message}`;
        } else if (!resMov.data || resMov.data.length === 0) {
          avisoSalidaInv = 'La compra se guardó, pero tu usuario no tiene permiso en Inventario para descontar la salida inmediata del estante.';
        } else {
          invalidateTableCache('inventory_levels');
          invalidateTableCache('inventory_movements');
        }
      } else {
        invalidateTableCache('inventory_levels');
        invalidateTableCache('inventory_movements');
      }
    } catch (invSyncErr: any) {
      avisoSalidaInv = `La compra se guardó, pero no se pudo registrar la salida inmediata: ${invSyncErr?.message || invSyncErr}`;
    }

    // 🔎 Sincronización con Cuentas por Pagar (`Pagadas — Por revisión de Chely` o `Pendiente urgente`):
    // Registra/actualiza la compra de contado/urgente con su factura, comprobante, IVA, ISLR y monto en `cuentas`.
    let avisoSyncCxp: string | null = null;
    let existenteCtaPrevia = buscarCuentaEspejoDirecta(savedCd.id);
    if (!existenteCtaPrevia && editado) {
      try {
        const { data: remCta } = await supabase
          .from('cuentas')
          .select('*')
          .eq('tipo', 'por_pagar')
          .neq('estado', 'anulada')
          .ilike('nota', `%[COMPRA_DIRECTA_ID:${savedCd.id}]%`)
          .limit(1);
        if (remCta && remCta.length > 0) existenteCtaPrevia = remCta[0] as Cuenta;
      } catch {}
    }
    const tieneCtaActiva = Boolean(existenteCtaPrevia && existenteCtaPrevia.estado !== 'anulada');
    if ((tieneCtaActiva || enviarARevisionChely || cdEstadoPagoInicial === 'pendiente') && supplier && payload.total > 0) {
      try {
        const ahoraSync = ahoraMetaIso;
        const hoySync = hoyMetaYmd;
        const autorCd = autorActual;
        const compSel = companies.find((co) => co.id === company);
        const existenteCta = existenteCtaPrevia && existenteCtaPrevia.estado !== 'anulada' ? existenteCtaPrevia : null;
        const apPrevia = existenteCta ? extraerAprobacionCxp(existenteCta.nota) : null;
        const revPrevio = existenteCta ? extraerRevisionContadoCxp(existenteCta.nota) : null;
        const yaRevisada = apPrevia?.estado === 'aprobado' || revPrevio?.estado === 'revisado' || Boolean(puedeAprobarPagos);

        const lineaTasaCongelada = tasaEfectivaCd > 0 ? `(Bs ${tasaEfectivaCd.toFixed(2)} por $)` : '';
        let notaCta = [note.trim(), lineaTasaCongelada, `[COMPRA_DIRECTA_ID:${savedCd.id}]`].filter(Boolean).join('\n');
        notaCta = inyectarEmpresaEnNota(notaCta, company || null, compSel?.name || null) || notaCta;
        notaCta = inyectarContadoMetaEnNota(notaCta, metaContado) || notaCta;
        const condBase = condicionesPago.trim().toUpperCase();
        const condContado = !condBase ? 'CONTADO' : norm(condBase).includes('contado') ? condBase : `CONTADO · ${condBase}`;
        notaCta = inyectarCondicionesPagoEnNota(notaCta, condContado) || notaCta;
        if (factura?.url) {
          if (facPrevEdicion && compraAnterior?.factura_url === factura.url) {
            notaCta = inyectarFacturaEnCuentaNota(notaCta, facPrevEdicion) || notaCta;
          } else {
            notaCta = inyectarFacturaEnCuentaNota(notaCta, {
              numero: savedCd.code || 'CONTADO',
              empresa: supplierName(supplier),
              fecha: hoySync,
              url: factura.url,
              tipo: factura.kind,
              nombre: factura.name || 'Factura compra de contado',
              subidaPor: autorCd,
              subidaAt: ahoraSync,
            }) || notaCta;
          }
        } else if (sinFacPrevEdicion) {
          notaCta = aplicarSinFacturaJustificadaEnNota(notaCta, sinFacPrevEdicion);
        }
        if (reciboContadoObj) {
          notaCta = inyectarReciboPagoEnNota(notaCta, reciboContadoObj) || notaCta;
        }
        notaCta = inyectarRevisionContadoCxpEnNota(
          notaCta,
          revPrevio?.estado === 'revisado'
            ? revPrevio
            : {
                estado: yaRevisada ? 'revisado' : 'pendiente',
                revisadoPor: yaRevisada ? autorCd : null,
                revisadoPorId: yaRevisada ? (session?.user?.id ?? null) : null,
                fecha: ahoraSync,
                observacion: `Compra de contado ${savedCd.code || ''}`.trim(),
              },
        ) || notaCta;
        notaCta = inyectarAprobacionCxpEnNota(
          notaCta,
          apPrevia?.estado === 'aprobado'
            ? apPrevia
            : {
                estado: yaRevisada ? 'aprobado' : 'pendiente',
                aprobadoPor: yaRevisada ? autorCd : null,
                aprobadoPorId: yaRevisada ? (session?.user?.id ?? null) : null,
                fecha: ahoraSync,
              },
        ) || notaCta;
        if (existenteCta || compraAnterior) {
          notaCta = preservarHistorialYEnvioEnTexto(existenteCta?.nota || compraAnterior?.note, notaCta) || notaCta;
        }
        for (const ev of eventosHistorialGuardar) {
          notaCta = anexarEventoHistorial(notaCta, ev);
        }
        notaCta = inyectarIvaEnCuentaNota(notaCta, alic) ?? '';
        notaCta = aplicarIslrEnNota(notaCta, cfgIslrGuardarCd);

        const esPagadaInicial = cdEstadoPagoInicial === 'pagada';
        const destinoConcepto = [equipoDestinoLbl, metaContado.frente ? `Frente ${metaContado.frente}` : ''].filter(Boolean).join(' · ');
        const resumenConcepto = `Compra de contado ${savedCd.code ? `(${savedCd.code}) ` : ''}· ${clean.map((l) => `${l.qty} ${l.unit || ''} ${l.description}`.trim()).join(', ')}${destinoConcepto ? ` para ${destinoConcepto}` : ''}`.slice(0, 480);
        const filaCxpContado: Record<string, any> = {
          tipo: 'por_pagar',
          supplier_id: supplier,
          concepto: resumenConcepto,
          documento: savedCd.code || 'CONTADO',
          factura_url: factura?.url ?? null,
          alicuota_iva: alic,
          monto: payload.total,
          fecha_emision: (savedCd.created_at || ahoraSync).slice(0, 10),
          fecha_vencimiento: (savedCd.created_at || ahoraSync).slice(0, 10),
          nota: notaCta,
          machinery_id: payload.machinery_id,
          vehicle_id: payload.vehicle_id,
          estado: esPagadaInicial ? 'pagada' : 'pendiente',
          settled_by: esPagadaInicial ? (session?.user?.id ?? null) : null,
          settled_at: esPagadaInicial ? (existenteCta?.settled_at || ahoraSync) : null,
        };
        const resCta = existenteCta
          ? await supabase.from('cuentas').update({ ...filaCxpContado, updated_at: ahoraSync }).eq('id', existenteCta.id).select('id')
          : await supabase.from('cuentas').insert({ ...filaCxpContado, created_by: session?.user?.id ?? null }).select('id');
        if (resCta.error) {
          avisoSyncCxp = `No se pudo sincronizar con Por Pagar: ${resCta.error.message}`;
        } else if (!resCta.data || resCta.data.length === 0) {
          avisoSyncCxp = 'Tu usuario no tiene permiso de escritura en Cuentas por Pagar para sincronizar esta compra.';
        } else {
          invalidateTableCache('cuentas');
          refetchCuentasDirectas();
        }
      } catch (cxpSyncErr: any) {
        avisoSyncCxp = `No se pudo sincronizar con Por Pagar: ${cxpSyncErr?.message || cxpSyncErr}`;
      }
    }

    // 📸 Sincronización de foto al inventario (inventory_items):
    // Si algún renglón o la compra trae foto, se actualiza el producto en el catálogo de inventario.
    try {
      for (const line of clean) {
        const itemFoto = line.image_url || fotoDefinitiva?.url || null;
        if (!itemFoto) continue;
        const nombreItem = line.description.trim().toUpperCase();
        const { data: foundItems } = await supabase
          .from('inventory_items')
          .select('id, image_url')
          .ilike('name', nombreItem)
          .limit(1);
        if (foundItems && foundItems.length > 0) {
          const itId = foundItems[0].id;
          await supabase.from('inventory_items').update({ image_url: itemFoto }).eq('id', itId);
        }
      }
    } catch (fotoErr) {
      console.warn('[compras] Sincronización opcional de foto a inventory_items:', fotoErr);
    }

    resetForm();
    refetch();
    if (avisoSalidaInv) toast.error(avisoSalidaInv);
    if (avisoSyncCxp) toast.error(avisoSyncCxp);
    if (!avisoSalidaInv && !avisoSyncCxp) {
      toast.success(
        editado
          ? 'Compra de contado actualizada: inventario y bandeja de revisión sincronizados.'
          : cdSalidaInmediata
            ? 'Compra de contado registrada: entró y salió del inventario al destino (sin inflar almacén) y pasó a revisión.'
            : 'Compra de contado registrada: los productos entraron al stock de almacén y pasó a revisión.',
      );
    }
  };

  const verFactura = (c: DirectPurchase) => {
    const ctaVinc = buscarCuentaEspejoDirecta(c.id);
    const urlFac = c.factura_url || ctaVinc?.factura_url || null;
    if (!urlFac) return;
    if (Platform.OS === 'web') {
      setDetalleDirectaId(null);
      setPreview({ ...c, factura_url: urlFac, factura_type: c.factura_type || (urlFac.toLowerCase().includes('.pdf') ? 'pdf' : 'image') });
      return;
    }
    Linking.openURL(urlFac);
  };

  const verComprobanteCompra = (c: DirectPurchase) => {
    const ctaVinc = buscarCuentaEspejoDirecta(c.id);
    const rec = extraerReciboPagoCuenta({ nota: c.note }) || (ctaVinc ? extraerReciboPagoCuenta(ctaVinc) : null);
    if (!rec?.url) return;
    if (Platform.OS === 'web') {
      setDetalleDirectaId(null);
      setPreviewComprobante({ url: rec.url, kind: rec.tipo === 'pdf' ? 'pdf' : 'image', name: rec.nombre || 'Comprobante de pago', code: c.code });
      return;
    }
    Linking.openURL(rec.url);
  };

  const exportarPdfCompraDirecta = async (c: DirectPurchase) => {
    try {
      const ctaVinc = buscarCuentaEspejoDirecta(c.id);
      const abonosPdf = abonosDeCuentaDirecta(ctaVinc?.id);
      const estPdf = resolverEstadoLiquidacionContado(c, ctaVinc, abonosPdf);
      const esAnulPdf = estPdf.situacion === 'anulada';
      const infoAnulPdf = extraerAnulacionContado(c.note) || (ctaVinc ? extraerAnulacionContado(ctaVinc.nota) : null);
      const apCta = ctaVinc ? extraerAprobacionCxp(ctaVinc.nota) : null;
      const revCta = ctaVinc ? extraerRevisionContadoCxp(ctaVinc.nota) : null;
      const estaAprobada = !esAnulPdf && (apCta?.estado === 'aprobado' || revCta?.estado === 'revisado');
      const porNombre = String(autorAprobadoCxp(apCta) || autorRevisadoContadoCxp(revCta) || '').trim();
      const fechaAprobPdf = fechaAprobadaCxp(apCta) || fechaRevisadaContadoCxp(revCta);
      const firmanteCxp = estaAprobada ? (resolverFirmanteCompra(porNombre) ?? FIRMA_CHELY_INFO) : null;
      const metaPdf = extraerContadoMeta(c.note) || (ctaVinc ? extraerContadoMeta(ctaVinc.nota) : null);
      const recPdf = extraerReciboPagoCuenta({ nota: c.note }) || (ctaVinc ? extraerReciboPagoCuenta(ctaVinc) : null);
      const supObj = suppliers.find((s) => s.id === c.supplier_id);
      const maqObj = c.machinery_id ? machinery.find((m) => m.id === c.machinery_id) : null;
      const vehObj = c.vehicle_id ? vehicles.find((v) => v.id === c.vehicle_id) : null;
      const destinoTxt = maqObj
        ? `Maquinaria · ${etiquetaMaquinariaConPlaca(maqObj)}`
        : vehObj
          ? `Vehículo · ${etiquetaVehiculoConPlaca(vehObj)}`
          : null;
      const statusPdf = esAnulPdf
        ? `ANULADA${infoAnulPdf?.motivo ? ` (${infoAnulPdf.motivo})` : ''}`
        : estPdf.situacion === 'abonada'
          ? `Abonada (Abonado ${usd(estPdf.abonadoUsd)} · Saldo ${usd(estPdf.saldoUsd)})`
          : estPdf.situacion === 'pendiente'
            ? `Pendiente por pagar (Saldo ${usd(estPdf.saldoUsd)})`
            : estaAprobada
              ? 'Pagada (Contado · Revisada)'
              : 'Pagada (Contado · Por revisión)';
      const obsExtra = [
        esAnulPdf && infoAnulPdf?.motivo ? `ANULADA: ${infoAnulPdf.motivo} (por ${infoAnulPdf.por})` : '',
        metaPdf?.pagadoPor ? `Pagado por: ${metaPdf.pagadoPor}` : '',
        recPdf?.referencia ? `Ref. pago: ${recPdf.referencia}` : '',
        metaPdf?.moneda === 'VES' && metaPdf?.totalBs
          ? `Monto pagado en Bs: ${fmtBs(metaPdf.totalBs)}${metaPdf.tasaBcv ? ` (Tasa Bs ${metaPdf.tasaBcv.toLocaleString('es-VE')}/$)` : ''}`
          : '',
        metaPdf?.salidaInmediata === true
          ? 'Inventario: Entrada y salida inmediata (consumido en equipo / frente)'
          : metaPdf?.salidaInmediata === false
            ? 'Inventario: Ingresado al stock disponible de almacén'
            : '',
      ].filter(Boolean).join(' · ');
      const d = new Date(String(c.created_at || new Date().toISOString()));
      const p2 = (n: number) => String(n).padStart(2, '0');
      const fechaDmy = Number.isNaN(d.getTime()) ? '' : `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
      const reqOrigPdf = buscarReqOrigenDe(c);
      const esHistPdf = estPdf.situacion === 'pagada' || estPdf.situacion === 'anulada';
      const esVesPdf = esCompraContadoEnVes(metaPdf, c.items);
      const tasaResPdf = resolverTasaCompraContado({
        situacion: estPdf.situacion,
        moneda: esVesPdf ? 'VES' : 'USD',
        totalUsd: estPdf.totalUsd,
        meta: metaPdf,
        items: c.items,
        tasaBcvHoy: tasaBcv,
        fechaTasaHoy: tasaBcvFecha,
        fechaCompra: c.created_at,
      });
      const obsConTasa = [
        obsExtra,
        tasaResPdf.tasaEfectiva > 0
          ? `${tasaResPdf.etiquetaOrigen}${tasaResPdf.fechaTasa ? ` (${fechaBcvLegible(tasaResPdf.fechaTasa)})` : ''}: Bs ${tasaResPdf.tasaEfectiva.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/$`
          : '',
      ].filter(Boolean).join(' · ');
      const desgPdf = desgloseProveedoresDeCompraContado({
        compra: c,
        reqOrigen: reqOrigPdf,
        cuentaEspejo: ctaVinc,
        suppliers,
        tasaBcvHoy: tasaBcv,
        usarTasaDiaCompra: !tasaResPdf.usaTasaHoy,
        esHistorica: esHistPdf,
      });
      const renglonesPdf = desgPdf.itemsEnriquecidos.length > 0
        ? desgPdf.itemsEnriquecidos
        : ((c.items && c.items.length > 0) ? c.items : (infoAnulPdf?.itemsOriginales || []));
      const html = requerimientoHtml({
        code: c.code || 'CONTADO',
        fecha: fechaDmy,
        title: `Compra de Contado / Urgente · ${catInfo(c.category).label}`,
        note: limpiarNotaFotoProducto(c.note) || null,
        observaciones: obsConTasa || null,
        company: companyName(c.company_id),
        proveedor:
          desgPdf.grupos.length > 1
            ? `${desgPdf.grupos.length} proveedores (${desgPdf.grupos.map((g) => g.proveedor).join(' · ')})`
            : (desgPdf.grupos[0]?.proveedor ?? supObj?.name ?? null),
        proveedoresPago: desgPdf.proveedoresPagoMapa,
        autorizadoPor: metaPdf?.autorizadoPor ?? null,
        solicitante: metaPdf?.pagadoPor ? `Pagó: ${metaPdf.pagadoPor}` : null,
        destino: destinoTxt,
        area: metaPdf?.frente ?? null,
        statusLabel: statusPdf,
        rate: tasaResPdf.tasaEfectiva > 0 ? tasaResPdf.tasaEfectiva : null,
        ivaAlicuota: Number(c.alicuota_iva) || 0,
        approved: estaAprobada,
        firmaOverride: firmanteCxp,
        decidedBy: estaAprobada
          ? (resolverFirmanteCompra(porNombre) ? porNombre : (porNombre ? `${porNombre} · JESÚS LOZADA` : 'JESÚS LOZADA'))
          : null,
        aprobadoFecha: estaAprobada ? fmtFechaAprobacionLegible(fechaAprobPdf) : null,
        items: renglonesPdf.map((it) => ({
          name: it.description,
          unit: it.unit || 'und',
          qty: Number(it.qty) || 0,
          est_price: Number(it.price) || 0,
          price_usd: Number(it.price) || 0,
          currency: 'USD',
          exento: Boolean(it.exento),
          supplier_name:
            (it.supplier_id ? suppliers.find((s) => s.id === it.supplier_id)?.name : null) ||
            it.supplier_name ||
            supObj?.name ||
            null,
          metodo_pago: it.metodo_pago || null,
          image: it.image_url || null,
        })),
      });
      await exportPdf(html, `Compra Contado ${c.code || fechaDmy}`.trim());
    } catch (e: any) {
      toast.error('No se pudo generar el PDF: ' + (e?.message ?? e));
    }
  };

  return (
    <Screen>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionTitle>⚡ Compras de Contado / Urgentes</SectionTitle>
        {canWrite ? (
          <TouchableOpacity onPress={abrirNueva} style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
            <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>+ Nueva</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Compras urgentes o de contado ya pagadas: entran al inventario (con opción de salida inmediata al equipo o frente para no inflar almacén), aceptan Bs o $ y quedan registradas directo aquí sin pasar a Por Pagar ni a aprobación de {aprobadoresLabel}.</Text>

      {/* Buscador y Selector de Vista (Tarjetas / Lista) */}
      {(() => {
        const fmtDmyCd = (iso: string) => {
          const [a, m, d] = (iso || '').split('-');
          return a && m && d ? `${d}/${m}/${a}` : iso;
        };
        const comprasActivasResumen = compras.filter((c) => !esCompraDirectaAnulada(c));
        const resDia = resumenComprasDirectasPorDia(comprasActivasResumen, cdDiaResumen, tasaBcv);
        const activarDia = (diaIso: string) => {
          setCdDiaResumen(diaIso);
          setCdModoFecha('dia');
          setCdFechaDesde(diaIso);
          setCdFechaHasta(diaIso);
        };
        return (
          <View
            style={{
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.sm,
              marginBottom: spacing.sm,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
              <View style={{ flex: 1, minWidth: 180 }}>
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>
                  ✅ MONTO TOTAL POR DÍA · COMPRAS DE CONTADO / URGENTES
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                  {cdDiaResumen === hoyCd ? `HOY (${fmtDmyCd(cdDiaResumen)})` : fmtDmyCd(cdDiaResumen)} · {resDia.count} compra(s) registrada(s)
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 18, fontVariant: ['tabular-nums'] as any }}>
                  {usd(resDia.totalUsd)} USD
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] as any }}>
                  ≈ {fmtBs(resDia.totalBs)}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <TouchableOpacity
                onPress={() => activarDia(hoyCd)}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: cdDiaResumen === hoyCd && cdModoFecha === 'dia' ? colors.brand : colors.border,
                  backgroundColor: cdDiaResumen === hoyCd && cdModoFecha === 'dia' ? colors.brand : colors.surface,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                }}
              >
                <Text style={{ color: cdDiaResumen === hoyCd && cdModoFecha === 'dia' ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11 }}>
                  Hoy ({usd(resumenComprasDirectasPorDia(comprasActivasResumen, hoyCd, tasaBcv).totalUsd)})
                </Text>
              </TouchableOpacity>
              {resDia.diasRecientes
                .filter((d) => d.diaIso !== hoyCd)
                .map((d) => {
                  const on = cdDiaResumen === d.diaIso && cdModoFecha === 'dia';
                  return (
                    <TouchableOpacity
                      key={d.diaIso}
                      onPress={() => activarDia(d.diaIso)}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.brand : colors.surface,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                        {fmtDmyCd(d.diaIso)} · {d.count} · {usd(d.totalUsd)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              <View style={{ width: 150 }}>
                <DateField
                  value={cdDiaResumen}
                  onChange={(v) => {
                    if (v) activarDia(v);
                  }}
                  placeholder="Elegir día"
                />
              </View>
            </View>
          </View>
        );
      })()}

      {/* 💱 Filtro rápido por moneda / método de pago */}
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
          const on = cdMonedaFiltro === k;
          return (
            <TouchableOpacity
              key={`cd-mon-${k}`}
              onPress={() => setCdMonedaFiltro(k)}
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

      {/* 📅 Filtro por Fecha Específica o Rango de Fechas */}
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
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>📅 Filtrar por Fecha:</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {([
            ['todas', 'Todas las fechas'],
            ['dia', '📆 Fecha específica'],
            ['rango', '🗓️ Rango (Desde — Hasta)'],
          ] as const).map(([k, lbl]) => {
            const on = cdModoFecha === k;
            return (
              <TouchableOpacity
                key={`cd-f-${k}`}
                onPress={() => {
                  setCdModoFecha(k);
                  if (k === 'todas') {
                    setCdFechaDesde('');
                    setCdFechaHasta('');
                  } else if (k === 'dia' && !cdFechaDesde) {
                    setCdFechaDesde(hoyCd);
                    setCdFechaHasta(hoyCd);
                  }
                }}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : colors.surface,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => { setCdModoFecha('dia'); setCdFechaDesde(hoyCd); setCdFechaHasta(hoyCd); setCdDiaResumen(hoyCd); }}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: cdModoFecha === 'dia' && cdFechaDesde === hoyCd ? colors.brand : colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>Hoy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { const ay = desplazarDiasIso(hoyCd, -1); setCdModoFecha('dia'); setCdFechaDesde(ay); setCdFechaHasta(ay); setCdDiaResumen(ay); }}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Ayer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setCdModoFecha('rango'); setCdFechaDesde(desplazarDiasIso(hoyCd, -7)); setCdFechaHasta(hoyCd); }}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Últimos 7 días</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setCdModoFecha('rango'); setCdFechaDesde(inicioMesIso(hoyCd)); setCdFechaHasta(hoyCd); }}
            style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Este mes</Text>
          </TouchableOpacity>
        </View>
        {cdModoFecha === 'dia' ? (
          <View style={{ maxWidth: 220 }}>
            <DateField
              value={cdFechaDesde}
              onChange={(v) => { setCdFechaDesde(v); setCdFechaHasta(v); if (v) setCdDiaResumen(v); }}
              placeholder="Elegir fecha"
            />
          </View>
        ) : cdModoFecha === 'rango' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Desde</Text>
              <DateField value={cdFechaDesde} onChange={setCdFechaDesde} placeholder="Desde" />
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>Hasta</Text>
              <DateField value={cdFechaHasta} onChange={setCdFechaHasta} placeholder="Hasta" />
            </View>
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: spacing.sm }}>
        <View style={{ flex: 1, minWidth: 220, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TextInput
            value={qDirectas}
            onChangeText={setQDirectas}
            placeholder="Buscar por código, proveedor, empresa, máquina/placa, frente, quién autorizó/pagó o ítem…"
            placeholderTextColor={colors.muted}
            style={{
              flex: 1,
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
          {qDirectas.trim() ? (
            <TouchableOpacity
              onPress={() => setQDirectas('')}
              style={{ paddingHorizontal: 8, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
            >
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <ComprasViewToggle
          value={modoVista}
          onChange={setModoVista}
          permitidos={['actual', 'kanban', 'lista']}
        />
      </View>

      {/* 🏢 Filtro por Empresa (una o varias) — mismo estilo del resto de Compras */}
      <View style={{ marginBottom: spacing.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, paddingHorizontal: spacing.xs, paddingVertical: 4 }}>
          <TouchableOpacity
            onPress={() => setCdEmpresasOpen((o) => !o)}
            style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1, minWidth: 180 }}
          >
            <Text style={{ fontSize: 14 }}>🏢</Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
              {cdEmpresaSel.length === 0
                ? 'EMPRESA: TODAS'
                : `EMPRESAS (${cdEmpresaSel.length} seleccionada${cdEmpresaSel.length > 1 ? 's' : ''})`}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              {cdEmpresasOpen ? '▲ Ocultar lista' : '▼ Filtrar por una o varias'}
            </Text>
          </TouchableOpacity>
          {cdEmpresaSel.length > 0 ? (
            <TouchableOpacity
              onPress={() => setCdEmpresaSel([])}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>✕ Quitar filtros</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4, paddingHorizontal: 2, width: '100%' }}>
          <TouchableOpacity
            onPress={() => setCdEmpresaSel([])}
            style={{
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: cdEmpresaSel.length === 0 ? colors.brand : colors.border,
              backgroundColor: cdEmpresaSel.length === 0 ? colors.brand : colors.surface,
              paddingHorizontal: spacing.sm,
              paddingVertical: 4,
              maxWidth: '100%',
            }}
          >
            <Text style={{ color: cdEmpresaSel.length === 0 ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
              Todas ({cdEmpresaCounts.reduce((s, e) => s + e.count, 0)})
            </Text>
          </TouchableOpacity>
          {cdEmpresaCounts.map((e) => {
            const on = cdEmpresaSel.includes(e.id);
            return (
              <TouchableOpacity
                key={e.id}
                onPress={() => toggleCdEmpresa(e.id)}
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
        {cdEmpresasOpen ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.xs, paddingTop: spacing.xs }}>
            <TextInput
              value={cdEmpresaQ}
              onChangeText={setCdEmpresaQ}
              placeholder="Buscar empresa por nombre…"
              placeholderTextColor={colors.muted}
              style={{
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
                color: colors.text,
                fontSize: 12,
                marginBottom: spacing.xs,
              }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, maxHeight: 180 }}>
              {cdEmpresaCounts
                .filter((e) => !cdEmpresaQ.trim() || norm(e.name).includes(norm(cdEmpresaQ)))
                .map((e) => {
                  const on = cdEmpresaSel.includes(e.id);
                  return (
                    <TouchableOpacity
                      key={e.id}
                      onPress={() => toggleCdEmpresa(e.id)}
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
                        {on ? '✓ ' : ''}{e.name}
                      </Text>
                      <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 10, fontWeight: '600' }}>· {e.count}</Text>
                    </TouchableOpacity>
                  );
                })}
            </View>
          </View>
        ) : null}
      </View>

      {(() => {
        const nq = norm(qDirectas);
        const etiquetaEquipoCd = (c: DirectPurchase): string | null => {
          if (c.machinery_id) {
            const m = machinery.find((x) => x.id === c.machinery_id);
            return m ? etiquetaMaquinariaConPlaca(m) : null;
          }
          if (c.vehicle_id) {
            const v = vehicles.find((x) => x.id === c.vehicle_id);
            return v ? etiquetaVehiculoConPlaca(v) : null;
          }
          return null;
        };
        const comprasPorEmpresa = cdEmpresaSel.length === 0
          ? compras
          : compras.filter((c) => cdEmpresaSel.includes(c.company_id || '__sin_empresa__'));
        const comprasPorFecha = cdModoFecha === 'todas'
          ? comprasPorEmpresa
          : comprasPorEmpresa.filter((c) =>
              cumpleFechaCompraDirecta(fechaIsoCompraDirecta(c), cdModoFecha, cdFechaDesde, cdFechaHasta),
            );
        const comprasPorMoneda = cdMonedaFiltro === 'todas'
          ? comprasPorFecha
          : comprasPorFecha.filter((c) => {
              const cta = buscarCuentaEspejoDirecta(c.id);
              return clasificarMonedaCompraDirecta(c, cta) === cdMonedaFiltro;
            });
        const comprasPorTexto = nq
          ? comprasPorMoneda.filter((c) => {
              const eqTxt = etiquetaEquipoCd(c) || '';
              const infoAnul = extraerAnulacionContado(c.note);
              const reqOrigBusq = buscarReqOrigenDe(c);
              const itemsBusq = enriquecerRenglonesContadoConReqOrigen(
                (c.items && c.items.length > 0) ? c.items : (infoAnul?.itemsOriginales || []),
                reqOrigBusq,
                c.supplier_id,
              );
              const hay = [
                c.code,
                companyName(c.company_id),
                supplierName(c.supplier_id),
                catInfo(c.category).label,
                eqTxt,
                c.note,
                ...itemsBusq.map((l) => l.description),
                ...itemsBusq.map((l) => (l.supplier_id ? supplierName(l.supplier_id) : '') || l.supplier_name || ''),
              ].filter(Boolean).join(' ');
              return norm(hay).includes(nq);
            })
          : comprasPorMoneda;

        const estadoDeCompraCd = (c: DirectPurchase) => {
          const cta = buscarCuentaEspejoDirecta(c.id);
          return resolverEstadoLiquidacionContado(c, cta, abonosDeCuentaDirecta(cta?.id));
        };

        const conteosEstadoCd = {
          activas: 0,
          pendientes: 0,
          pagadas: 0,
          anuladas: 0,
          todas: comprasPorTexto.length,
        };
        for (const c of comprasPorTexto) {
          const st = estadoDeCompraCd(c);
          if (st.situacion === 'anulada') {
            conteosEstadoCd.anuladas += 1;
          } else {
            conteosEstadoCd.activas += 1;
            if (st.situacion === 'pagada') conteosEstadoCd.pagadas += 1;
            else conteosEstadoCd.pendientes += 1;
          }
        }

        const comprasPorEstado = comprasPorTexto.filter((c) => {
          const st = estadoDeCompraCd(c);
          if (cdFiltroEstado === 'todas') return true;
          if (cdFiltroEstado === 'anuladas') return st.situacion === 'anulada';
          if (st.situacion === 'anulada') return false;
          if (cdFiltroEstado === 'pendientes') return st.situacion === 'pendiente' || st.situacion === 'abonada';
          if (cdFiltroEstado === 'pagadas') return st.situacion === 'pagada';
          return true;
        });

        const conteoFacturasCd = contarFacturasComprasDirectas(comprasPorEstado, (c) => buscarCuentaEspejoDirecta(c.id));
        const comprasBasePreResp = cdFiltroFactura === 'todas'
          ? comprasPorEstado
          : comprasPorEstado.filter((c) => clasificarFacturaCompraDirecta(c, buscarCuentaEspejoDirecta(c.id)) === cdFiltroFactura);
        const comprasBasePreRespEnriquecidas = comprasBasePreResp.map((c) => ({
          ...c,
          reqOrigen: buscarReqOrigenDe(c),
        }));
        const comprasFiltradas = filtrarPorAnalistaYSolicitante(
          comprasBasePreRespEnriquecidas,
          cdAnalistaSel,
          cdSolicitanteSel,
        );

        const chipsEstadoCd: { id: typeof cdFiltroEstado; label: string; count: number }[] = [
          { id: 'activas', label: '⚡ Activas', count: conteosEstadoCd.activas },
          { id: 'pendientes', label: '⏳ Pendientes / Abonadas', count: conteosEstadoCd.pendientes },
          { id: 'pagadas', label: '✅ Pagadas', count: conteosEstadoCd.pagadas },
          { id: 'anuladas', label: '⛔ Anuladas', count: conteosEstadoCd.anuladas },
          { id: 'todas', label: '📋 Todas', count: conteosEstadoCd.todas },
        ];

        const barraChipsEstado = (
          <View style={{ gap: 6, marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {([
                ['todas', `🧾 Todas (${conteoFacturasCd.total})`],
                ['con_factura', `✅ Con factura (${conteoFacturasCd.conFactura})`],
                ['sin_factura', `⚠️ Sin factura (${conteoFacturasCd.sinFactura})`],
                ['sin_factura_justificada', `🚫 Sin factura justificada (${conteoFacturasCd.sinFacturaJustificada})`],
              ] as const).map(([k, lbl]) => {
                const on = cdFiltroFactura === k;
                const activeBg =
                  k === 'con_factura'
                    ? '#15803D'
                    : k === 'sin_factura'
                      ? '#B45309'
                      : k === 'sin_factura_justificada'
                        ? '#475569'
                        : colors.brand;
                return (
                  <TouchableOpacity
                    key={`cd-fac-${k}`}
                    onPress={() => setCdFiltroFactura(k)}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? activeBg : colors.border,
                      backgroundColor: on ? activeBg : colors.surface,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>{lbl}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {chipsEstadoCd.map((ch) => {
                const on = cdFiltroEstado === ch.id;
                return (
                  <TouchableOpacity
                    key={ch.id}
                    onPress={() => setCdFiltroEstado(ch.id)}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surface,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                      {ch.label} ({ch.count})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FiltrosAnalistaSolicitanteBar
              listaBase={comprasBasePreRespEnriquecidas}
              analistaSel={cdAnalistaSel}
              onChangeAnalista={setCdAnalistaSel}
              solicitanteSel={cdSolicitanteSel}
              onChangeSolicitante={setCdSolicitanteSel}
            />
          </View>
        );

        const renderTarjetaDirecta = (c: DirectPurchase, forzarExpandida = false) => {
          const condPago = extraerCondicionesPago(c.note);
          const notaLimpia = limpiarNotaFotoProducto(c.note);
          const fotoObj = extraerFotoProducto(c);
          const ctaEspejo = buscarCuentaEspejoDirecta(c.id);
          const abonosCard = abonosDeCuentaDirecta(ctaEspejo?.id);
          const estLiq = resolverEstadoLiquidacionContado(c, ctaEspejo, abonosCard);
          const esAnulada = estLiq.situacion === 'anulada';
          const infoAnulCard = extraerAnulacionContado(c.note) || (ctaEspejo ? extraerAnulacionContado(ctaEspejo.nota) : null);
          const reqOrigenCard = buscarReqOrigenDe(c);
          const esHistoricaCard = estLiq.situacion === 'pagada' || esAnulada;
          const desgCard = desgloseProveedoresDeCompraContado({
            compra: c,
            reqOrigen: reqOrigenCard,
            cuentaEspejo: ctaEspejo,
            suppliers,
            tasaBcvHoy: tasaBcv,
            esHistorica: esHistoricaCard,
          });
          const renglonesCard =
            desgCard.itemsEnriquecidos.length > 0
              ? desgCard.itemsEnriquecidos
              : ((c.items && c.items.length > 0) ? c.items : (infoAnulCard?.itemsOriginales || []));
          const etiquetaProvResumenCard =
            desgCard.grupos.length > 1
              ? `${desgCard.grupos.length} proveedores (${desgCard.grupos.map((g) => g.proveedor).join(' · ')})`
              : (desgCard.grupos[0]?.proveedor || supplierName(c.supplier_id));
          const metaCard = extraerContadoMeta(c.note) || (ctaEspejo ? extraerContadoMeta(ctaEspejo.nota) : null);
          const reciboCard = extraerReciboPagoCuenta({ nota: c.note }) || (ctaEspejo ? extraerReciboPagoCuenta(ctaEspejo) : null);
          const facMetaCard = extraerFacturaCuenta({ nota: c.note }) || (ctaEspejo ? extraerFacturaCuenta(ctaEspejo) : null);
          const sinFacCard = extraerSinFacturaJustificada(c.note) || (ctaEspejo ? extraerSinFacturaJustificada(ctaEspejo.nota) : null);
          const tieneFacturaCard = Boolean(c.factura_url || ctaEspejo?.factura_url || facMetaCard?.url || (facMetaCard?.archivos && facMetaCard.archivos.length > 0));
          const equipoTxt = etiquetaEquipoCd(c);
          const apEspejo = ctaEspejo ? extraerAprobacionCxp(ctaEspejo.nota) : null;
          const revEspejo = ctaEspejo ? extraerRevisionContadoCxp(ctaEspejo.nota) : null;
          const revisadaChely = apEspejo?.estado === 'aprobado' || revEspejo?.estado === 'revisado';
          const montoMostrar = esAnulada && infoAnulCard?.montoOriginalUsd ? infoAnulCard.montoOriginalUsd : estLiq.totalUsd;
          const esVesCard = esCompraContadoEnVes(metaCard, renglonesCard);
          const tasaCardRes = resolverTasaCompraContado({
            situacion: estLiq.situacion,
            moneda: esVesCard ? 'VES' : 'USD',
            totalUsd: montoMostrar,
            meta: metaCard,
            items: renglonesCard,
            tasaBcvHoy: tasaBcv,
            fechaTasaHoy: tasaBcvFecha,
            fechaCompra: c.created_at,
          });
          const bsMostrar = tasaCardRes.totalBs;
          const planCard = PLAN_PAGO_ACTIVO
            ? resolverPlanPagoEfectivoContado({
                compraNote: c.note,
                cuentaPlanPago: ctaEspejo?.plan_pago ?? null,
                reqPlanPago: (reqOrigenCard as any)?.plan_pago ?? null,
              })
            : null;
          return (
            <ExpandableCard
              key={c.id}
              defaultOpen={forzarExpandida}
              summary={
                  <View style={{ opacity: esAnulada ? 0.82 : 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                      <Text
                        style={{
                          fontWeight: '800',
                          fontSize: 15,
                          color: esAnulada ? colors.danger : colors.brandText,
                          textDecorationLine: esAnulada ? 'line-through' : 'none',
                          flex: 1,
                        }}
                        numberOfLines={1}
                      >
                        ⚡ {c.code}
                      </Text>
                      {esAnulada ? (
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.dangerSoftBg, borderWidth: 1, borderColor: colors.dangerSoftBorder }}>
                          <Text style={{ color: colors.dangerSoftText, fontSize: 10.5, fontWeight: '900' }}>⛔ ANULADA</Text>
                        </View>
                      ) : estLiq.situacion === 'pendiente' || estLiq.situacion === 'abonada' ? (
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: estLiq.situacion === 'abonada' ? colors.infoSoftBg : colors.warningSoftBg, borderWidth: 1, borderColor: estLiq.situacion === 'abonada' ? colors.infoSoftBorder : colors.warningSoftBorder }}>
                          <Text style={{ color: estLiq.situacion === 'abonada' ? colors.infoSoftText : colors.warningSoftText, fontSize: 10.5, fontWeight: '900' }}>
                            {estLiq.situacion === 'abonada' ? `💵 Abonada · Saldo ${usd(estLiq.saldoUsd)}` : `⏳ Pendiente · Saldo ${usd(estLiq.saldoUsd)}`}
                          </Text>
                        </View>
                      ) : ctaEspejo ? (
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: radius.pill,
                            backgroundColor: revisadaChely ? colors.successSoftBg : colors.warningSoftBg,
                            borderWidth: 1,
                            borderColor: revisadaChely ? colors.successSoftBorder : colors.warningSoftBorder,
                          }}
                        >
                          <Text style={{ color: revisadaChely ? colors.successSoftText : colors.warningSoftText, fontSize: 10.5, fontWeight: '900' }}>
                            {revisadaChely ? `✅ Revisada por ${aprobadoresLabel}` : `🔎 Por revisión de ${aprobadoresLabel}`}
                          </Text>
                        </View>
                      ) : (
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder }}>
                          <Text style={{ color: colors.successSoftText, fontSize: 10.5, fontWeight: '900' }}>✅ Pagada</Text>
                        </View>
                      )}
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ color: esAnulada ? colors.muted : colors.brandText, fontSize: 14, fontWeight: '800', textDecorationLine: esAnulada ? 'line-through' : 'none', fontVariant: ['tabular-nums'] as any }}>{usd(montoMostrar)}</Text>
                        {bsMostrar > 0 ? (
                          <Text style={{ color: esVesCard ? colors.text : colors.muted, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                            {esVesCard ? '' : '≈ '}{fmtBs(bsMostrar)}
                          </Text>
                        ) : null}
                        {tasaCardRes.tasaEfectiva > 0 ? (
                          <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '600' }}>
                            {tasaCardRes.usaTasaHoy ? 'BCV hoy' : 'Tasa orig.'}{tasaCardRes.fechaTasa ? ` ${fechaBcvLegible(tasaCardRes.fechaTasa)}` : ''}: {tasaCardRes.tasaEfectiva.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {(() => {
                      const totalFotos = renglonesCard.filter((l) => Boolean(l.image_url)).length;
                      return (
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                          {catInfo(c.category).icon} {catInfo(c.category).label} · {renglonesCard.length} renglón(es) · 🏭 {etiquetaProvResumenCard}{totalFotos > 0 ? ` · 📷 ${totalFotos} con foto` : fotoObj ? ' · 📷 Con foto' : ''}
                        </Text>
                      );
                    })()}
                    {(equipoTxt || metaCard?.frente || metaCard?.autorizadoPor || metaCard?.pagadoPor || reciboCard?.url || tieneFacturaCard || sinFacCard) ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 }}>
                        {equipoTxt ? (
                          <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>🚜 {equipoTxt}</Text>
                        ) : null}
                        {metaCard?.frente ? (
                          <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>📍 {metaCard.frente}</Text>
                        ) : null}
                        {metaCard?.autorizadoPor ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            ✅ <Text style={{ color: colors.muted, fontWeight: '700' }}>Autorizó:</Text>{' '}
                            <Text style={{ fontWeight: '800' }}>{metaCard.autorizadoPor}</Text>
                          </Text>
                        ) : null}
                        {metaCard?.pagadoPor ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            💳 <Text style={{ color: colors.muted, fontWeight: '700' }}>Pagó:</Text>{' '}
                            <Text style={{ fontWeight: '800' }}>{metaCard.pagadoPor}</Text>
                          </Text>
                        ) : null}
                        {tieneFacturaCard ? (
                          <View style={{ backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 }}>
                            <Text style={{ color: colors.successSoftText, fontSize: 10, fontWeight: '800' }}>
                              🧾 Factura{facMetaCard?.archivos && facMetaCard.archivos.length > 1 ? ` (${facMetaCard.archivos.length})` : ''}
                            </Text>
                          </View>
                        ) : sinFacCard ? (
                          <View style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 }}>
                            <Text style={{ color: colors.warningSoftText, fontSize: 10, fontWeight: '800' }}>🚫 Sin factura justificada</Text>
                          </View>
                        ) : null}
                        {reciboCard?.url || (reciboCard?.archivos && reciboCard.archivos.length > 0) ? (
                          <View style={{ backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1 }}>
                            <Text style={{ color: colors.infoSoftText, fontSize: 10, fontWeight: '800' }}>
                              💳 Comprobante{reciboCard?.archivos && reciboCard.archivos.length > 1 ? ` (${reciboCard.archivos.length})` : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                    {esAnulada && infoAnulCard?.motivo ? (
                      <View style={{ marginTop: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.dangerSoftBg, borderLeftWidth: 3, borderLeftColor: colors.danger }}>
                        <Text style={{ color: colors.dangerSoftText, fontSize: 11.5, fontWeight: '800' }}>
                          ⛔ Motivo de anulación: {infoAnulCard.motivo}
                        </Text>
                      </View>
                    ) : null}
                    {condPago || planCard || notaLimpia ? (
                      <View style={{ marginTop: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderLeftWidth: 3, borderLeftColor: planCard ? colors.brand : (condPago ? colors.accent : colors.brand), gap: 2 }}>
                        {condPago ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '800' }}>💳 Condiciones de pago: </Text>
                            <Text style={{ fontWeight: '700' }}>{condPago}</Text>
                          </Text>
                        ) : null}
                        {planCard && planCard.partes.length > 0 ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '800' }}>📋 Plan de pago: </Text>
                            <Text style={{ fontWeight: '700' }}>
                              {planCard.partes.map((p, idx) => `${idx + 1}) ${lineaParte(p, Number(c.alicuota_iva ?? ctaEspejo?.alicuota_iva ?? 0) || 0, null)}`).join(' · ')}
                            </Text>
                          </Text>
                        ) : null}
                        {notaLimpia ? (
                          <Text style={{ color: colors.text, fontSize: 11.5 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '800' }}>📝 Nota: </Text>
                            {notaLimpia}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                }
                detail={
                  <>
                    {renglonesCard.map((l, i) => {
                      const subUsdL = (Number(l.qty) || 0) * (Number(l.price) || 0);
                      const subBsL =
                        l.currency === 'VES' && ((Number(l.total_bs) || 0) > 0 || (Number(l.price_bs) || 0) > 0)
                          ? (l.modo_precio === 'total' && (Number(l.total_bs) || 0) > 0 ? Number(l.total_bs) || 0 : (Number(l.qty) || 0) * (Number(l.price_bs) || 0))
                          : 0;
                      return (
                        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginVertical: 3 }}>
                          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {l.image_url ? (
                              <TouchableOpacity onPress={() => setPreviewFoto({ url: l.image_url!, title: `${l.description} · ${c.code || 'Compra'}` })}>
                                <Image source={{ uri: l.image_url }} style={{ width: 32, height: 32, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand }} resizeMode="cover" />
                              </TouchableOpacity>
                            ) : null}
                            <Text style={{ flex: 1, color: colors.muted, fontSize: 12 }}>{i + 1}. {l.qty} {l.unit || ''} {l.description}{desgCard.grupos.length > 1 && l.supplier_name ? ` (🏭 ${l.supplier_name})` : ''} — {subBsL > 0 ? `${fmtBs(subBsL)} (${usd(subUsdL)})` : usd(subUsdL)}{l.exento ? ' · EXENTO DE IVA' : ''}</Text>
                          </View>
                          {l.image_url ? (
                            <TouchableOpacity
                              onPress={() => setPreviewFoto({ url: l.image_url!, title: `${l.description} · ${c.code || 'Compra'}` })}
                              style={{ paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand }}
                            >
                              <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '700' }}>📷 Ver foto</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      );
                    })}
                    {(Number(c.alicuota_iva) || 0) > 0 ? (
                      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                        Subtotal {usd(linesTotal(renglonesCard))} · IVA ({Number(c.alicuota_iva)}%) {usd(Math.max(0, Math.round(((Number(montoMostrar) || 0) - linesTotal(renglonesCard)) * 100) / 100))} = {usd(montoMostrar)}
                      </Text>
                    ) : null}
                    {(() => {
                      const islrCdCard = resolverDesgloseIslrCuenta({
                        nota: c.note,
                        montoCuentaUsd: Number(montoMostrar) || 0,
                        alicuotaIva: Number(c.alicuota_iva) || null,
                        tasaBs: metaCard?.tasaBcv ?? null,
                        totalBs: metaCard?.moneda === 'VES' && metaCard?.totalBs ? metaCard.totalBs : null,
                      });
                      return islrCdCard ? <IslrDesgloseCard desglose={islrCdCard} empresaNombre={companyName(c.company_id)} compact /> : null;
                    })()}
                    {metaCard?.moneda === 'VES' && metaCard?.totalBs ? (
                      <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: 2 }}>
                        🇻🇪 Pagado en Bolívares: {fmtBs(metaCard.totalBs)}{metaCard.tasaBcv ? ` · Tasa Bs ${metaCard.tasaBcv.toLocaleString('es-VE')}/$` : ''}
                      </Text>
                    ) : null}
                    {equipoTxt ? <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: 2 }}>🚜 Equipo destino: {equipoTxt}</Text> : null}
                    {metaCard?.frente ? <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 2 }}>📍 Frente / Ubicación: {metaCard.frente}</Text> : null}
                    {metaCard?.autorizadoPor ? <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 2 }}>✅ Autorizado por: {metaCard.autorizadoPor}</Text> : null}
                    {metaCard?.pagadoPor ? (
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                        💳 Pagado por: {metaCard.pagadoPor}{reciboCard?.referencia ? ` · Ref: ${reciboCard.referencia}` : ''}
                      </Text>
                    ) : reciboCard?.referencia ? (
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 2 }}>💳 Ref. pago: {reciboCard.referencia}</Text>
                    ) : null}
                    {condPago ? <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700', marginTop: 2 }}>💳 Condiciones de pago: {condPago}</Text> : null}
                    {notaLimpia ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>📝 Nota: {notaLimpia}</Text> : null}
                    {fotoObj?.url ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs, padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                        <Image source={{ uri: fotoObj.url }} style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.surface }} resizeMode="cover" />
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>📷 {fotoObj.name || 'Foto del objeto'}</Text>
                          <TouchableOpacity onPress={() => setPreviewFoto({ url: fotoObj.url, title: `Foto · ${c.code || 'Compra'}` })}>
                            <Text style={{ color: colors.brand, fontSize: 11, fontWeight: '700' }}>Tocar para ver en grande ›</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}
                    <Text style={{ color: esAnulada ? colors.danger : colors.success, fontSize: 12, fontWeight: '700', marginTop: 4 }}>
                      {esAnulada
                        ? '⛔ Inventario y cuenta revertidos en 0 por anulación (sin borrar el registro histórico)'
                        : metaCard?.salidaInmediata
                          ? '⚡ Entró y salió del inventario (consumo directo en equipo / frente · no queda en estante)'
                          : '📦 Ingresó a inventario (queda en stock en almacén)'}
                    </Text>
                    {canWrite && !esAnulada ? (
                      <TouchableOpacity
                        onPress={async () => {
                          try {
                            const nextSalida = !metaCard?.salidaInmediata;
                            const nextNote = inyectarContadoMetaEnNota(c.note, {
                              ...(metaCard || {}),
                              salidaInmediata: nextSalida,
                            });
                            const { error: errUpd } = await supabase
                              .from('direct_purchases')
                              .update({ note: nextNote })
                              .eq('id', c.id);
                            if (errUpd) {
                              toast.error('No se pudo actualizar el modo de inventario: ' + errUpd.message);
                              return;
                            }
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
                            const itemsCd = Array.isArray(c.items) ? c.items : [];
                            const deseados = itemsCd
                              .map((it: any) => ({
                                item_id: it.item_id || idPorNombre.get(norm(it.description || it.name || '')) || '',
                                qty: Number(it.qty) || 0,
                                unit_cost: Number(it.price) || null,
                              }))
                              .filter((x) => Boolean(x.item_id) && x.qty > 0);
                            const deltas = reconciliarMovimientosContado(
                              deseados,
                              nextSalida ? 'consumo_directo' : 'inventario',
                              (prevMovs || []) as { item_id: string; kind: string; qty: number }[],
                            );
                            if (deltas.length > 0) {
                              let filasMov: Record<string, unknown>[] = deltas.map((d) => {
                                const baseReason = construirMotivoSalidaContado({
                                  cdId: c.id,
                                  code: c.code,
                                  equipoLabel: null,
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
                                  created_by: session?.user?.id ?? null,
                                };
                              });
                              let resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
                              for (const paso of PASOS_SIN_MIGRACION) {
                                if (!resMov.error || !paso.detecta.test(resMov.error.message)) break;
                                filasMov = quitarColumnas(filasMov, paso.columnas);
                                resMov = await supabase.from('inventory_movements').insert(filasMov).select('id');
                              }
                              if (resMov.error) {
                                toast.error('Modo actualizado, pero falló el movimiento en inventario: ' + resMov.error.message);
                              } else if (!resMov.data || resMov.data.length === 0) {
                                toast.error('Modo actualizado, pero tu usuario no tiene permiso en Inventario para registrar el movimiento.');
                              }
                            }
                            invalidateTableCache('direct_purchases');
                            invalidateTableCache('inventory_levels');
                            invalidateTableCache('inventory_movements');
                            toast.success(nextSalida
                              ? '⚡ Cambiado a Consumo directo (Entrada + Salida registradas).'
                              : '📦 Cambiado a Dejar en inventario (queda en stock de almacén).');
                          } catch (err: any) {
                            toast.error('Error al cambiar modo de inventario: ' + (err?.message || err));
                          }
                        }}
                        style={{
                          alignSelf: 'flex-start',
                          marginTop: 6,
                          paddingHorizontal: spacing.sm,
                          paddingVertical: 5,
                          borderRadius: radius.sm,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                          {metaCard?.salidaInmediata
                            ? '📦 Cambiar a: Dejar en inventario (queda en stock)'
                            : '⚡ Cambiar a: Consumo directo (entra y sale de una vez)'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                {(() => {
                  const cotizCard = extraerCotizacionesContado(c.note);
                  return (
                    <View style={{ marginTop: 8, marginBottom: 4 }}>
                      {cotizCard.length > 0 ? (
                        <ComparativaCotizacionesBox
                          cotizaciones={cotizCard}
                          rateBcv={tasaEfectivaCd || 0}
                          ivaAlicuota={Number(c.alicuota_iva) || 0}
                        />
                      ) : canWrite && !esAnulada ? (
                        <TouchableOpacity
                          onPress={() => setCdCardCotizTarget(c)}
                          style={{
                            alignSelf: 'flex-start',
                            paddingHorizontal: spacing.sm,
                            paddingVertical: 5,
                            borderRadius: radius.sm,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surfaceAlt,
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                            📑 Cargar / Comparar cotizaciones
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  );
                })()}

                    {/* ⚡ Bloque homologado de acciones de Por Pagar (Plan de pago, Histórico, Soportes, Ítems, Recibo, Mensaje/PDF, Abonos, Pagada y Anular) */}
                    <CompraContadoAccionesBlock
                      compra={c}
                      reqOrigen={reqOrigenCard}
                      cuentaEspejo={ctaEspejo}
                      abonosCuenta={abonosCard}
                      canWrite={canWrite}
                      puedeAprobarPagos={Boolean(puedeAprobarPagos)}
                      aprobadoresLabel={aprobadoresLabel}
                      tasaBcv={tasaBcv}
                      tasaBcvFecha={tasaBcvFecha}
                      tasaBcvError={tasaBcvError}
                      companies={companies}
                      suppliers={suppliers}
                      catalog={catalog}
                      machinery={machinery}
                      vehicles={vehicles}
                      onVerFactura={() => verFactura(c)}
                      onVerComprobante={() => verComprobanteCompra(c)}
                      onVerFotoObjeto={fotoObj?.url ? () => setPreviewFoto({ url: fotoObj.url, title: `Foto · ${c.code || 'Compra'}` }) : undefined}
                      tieneFotoObjeto={Boolean(fotoObj?.url)}
                      onExportarPdfCompra={() => void exportarPdfCompraDirecta(c)}
                      onAbrirEditar={() => abrirEditar(c)}
                      onRefrescarTodo={refrescarTodoDirectas}
                      onRefrescarProveedores={() => void refetchSuppliers()}
                    />
                  </>
                }
              />
          );
        };

        if (loading) return <Loading />;
        if (comprasFiltradas.length === 0) {
          return (
            <>
              {barraChipsEstado}
              <EmptyState
                title="Sin compras de contado / urgentes"
                subtitle={qDirectas || cdFiltroEstado !== 'activas' ? 'Ninguna compra coincide con el filtro o búsqueda actual.' : 'Registra aquí compras urgentes o de contado para sincronizarlas con Inventario y Por Pagar.'}
              />
            </>
          );
        }

        const itemsVistaDirectas: OrdenVistaItem<DirectPurchase>[] = comprasFiltradas.map((c) => {
          const fechaIso = c.created_at || '';
          const fechaCorta = fechaIso ? `${fechaIso.slice(8, 10)}/${fechaIso.slice(5, 7)}` : '—';
          const metaV = extraerContadoMeta(c.note);
          const eqV = etiquetaEquipoCd(c);
          const ctaV = buscarCuentaEspejoDirecta(c.id);
          const abonosV = abonosDeCuentaDirecta(ctaV?.id);
          const estV = resolverEstadoLiquidacionContado(c, ctaV, abonosV);
          const infoAnulV = extraerAnulacionContado(c.note);
          const renglonesV = (c.items && c.items.length > 0) ? c.items : (infoAnulV?.itemsOriginales || []);
          const revisadaV = ctaV
            ? extraerAprobacionCxp(ctaV.nota)?.estado === 'aprobado' || extraerRevisionContadoCxp(ctaV.nota)?.estado === 'revisado'
            : false;
          const esAnulV = estV.situacion === 'anulada';
          const esPendV = estV.situacion === 'pendiente' || estV.situacion === 'abonada';
          const estadoCodigo = esAnulV
            ? 'anulada'
            : esPendV
              ? estV.situacion
              : revisadaV
                ? 'revisada'
                : 'por_revision';
          const estadoLabel = esAnulV
            ? '⛔ Anulada'
            : estV.situacion === 'abonada'
              ? `💵 Abonada (Saldo ${usd(estV.saldoUsd)})`
              : estV.situacion === 'pendiente'
                ? '⏳ Pendiente pago'
                : revisadaV
                  ? '✅ Revisada'
                  : '🔎 Por revisión';
          const estadoTono = esAnulV
            ? 'danger'
            : estV.situacion === 'abonada'
              ? 'info'
              : estV.situacion === 'pendiente'
                ? 'warning'
                : revisadaV
                  ? 'success'
                  : 'warning';
          const columnaId = esAnulV
            ? 'anulada'
            : esPendV
              ? 'pendiente_pago'
              : revisadaV
                ? 'revisada'
                : 'por_revision';
          const reqOrigV = buscarReqOrigenDe(c);
          const esHistV = estV.situacion === 'pagada' || esAnulV;
          const desgV = desgloseProveedoresDeCompraContado({
            compra: c,
            reqOrigen: reqOrigV,
            cuentaEspejo: ctaV,
            suppliers,
            tasaBcvHoy: tasaBcv,
            esHistorica: esHistV,
          });
          const montoUsdV = esAnulV && infoAnulV?.montoOriginalUsd ? infoAnulV.montoOriginalUsd : estV.totalUsd;
          const esVesV = esCompraContadoEnVes(metaV, renglonesV);
          const tasaResV = resolverTasaCompraContado({
            situacion: estV.situacion,
            moneda: esVesV ? 'VES' : 'USD',
            totalUsd: montoUsdV,
            meta: metaV,
            items: renglonesV,
            tasaBcvHoy: tasaBcv,
            fechaTasaHoy: tasaBcvFecha,
            fechaCompra: c.created_at,
          });
          const provLabelV =
            desgV.grupos.length > 1
              ? `${desgV.grupos.length} proveedores (${desgV.grupos.map((g) => g.proveedor).join(' · ')})`
              : (desgV.grupos[0]?.proveedor || supplierName(c.supplier_id));
          return {
            id: c.id,
            origen: 'directas',
            codigo: c.code || 'CD',
            titulo: renglonesV[0]?.description || catInfo(c.category).label,
            empresaNombre: companyName(c.company_id),
            solicitanteNombre: metaV?.pagadoPor || metaV?.autorizadoPor || '',
            proveedorNombre: provLabelV,
            maquinariaTexto: [eqV, metaV?.frente].filter(Boolean).join(' · ') || null,
            itemsCount: renglonesV.length,
            estadoCodigo,
            estadoLabel,
            estadoTono,
            columnaId,
            montoUsd: montoUsdV,
            saldoUsd: estV.saldoUsd,
            monedaBadge: c.factura_url ? '📎 Factura' : null,
            montoBsTexto: tasaResV.totalBs > 0 ? fmtBs(tasaResV.totalBs) : null,
            prioridad: null,
            esUrgente: !esAnulV,
            motivoUrgencia: metaV?.autorizadoPor ? `Autorizó: ${metaV.autorizadoPor}` : null,
            fechaIso,
            fechaCorta,
            raw: c,
          };
        });

        const detalleDirecta = detalleDirectaId ? comprasFiltradas.find((x) => x.id === detalleDirectaId) ?? null : null;

        return (
          <>
            {barraChipsEstado}
            {modoVista === 'kanban' ? (
              <ComprasKanbanBoard
                columnas={construirColumnasKanban('directas', itemsVistaDirectas).columnas}
                onSelectItem={(it) => setDetalleDirectaId(it.id)}
              />
            ) : modoVista === 'lista' ? (
              <ComprasListaTable
                filas={construirFilasLista(itemsVistaDirectas).filas}
                onSelectItem={(it) => setDetalleDirectaId(it.id)}
              />
            ) : (
              groupByCompany(comprasFiltradas, companyName).map((grp) => (
                <AccordionGroup key={grp.key} title={grp.name} count={grp.items.length}>
                  {grp.items.map((c) => renderTarjetaDirecta(c, false))}
                </AccordionGroup>
              ))
            )}
            <ComprasDetalleModal
              visible={Boolean(detalleDirecta)}
              titulo={detalleDirecta ? `⚡ ${detalleDirecta.code} · Compra de contado / urgente` : ''}
              subtitulo={detalleDirecta ? `${companyName(detalleDirecta.company_id)} · ${supplierName(detalleDirecta.supplier_id)}` : null}
              onClose={() => setDetalleDirectaId(null)}
            >
              {detalleDirecta ? renderTarjetaDirecta(detalleDirecta, true) : null}
            </ComprasDetalleModal>
          </>
        );
      })()}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SectionTitle>{editingId ? 'Editar compra de contado / urgente' : 'Nueva compra de contado / urgente'}</SectionTitle>
            {editingId ? <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Al guardar se re-sincronizan el inventario y la bandeja de revisión.</Text> : null}
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Empresa</Text>
              <CompanyPicker companies={generalCompanies(companies)} value={company} onChange={setCompany} colors={colors} />
            </Card>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Proveedor (a quién se le pagó)</Text>
              <SupplierListPicker
                items={suppliers}
                value={supplier || null}
                onChange={(id) => setSupplier(id ?? '')}
                onCreateNew={crearProveedorRapido}
                creatingNew={creandoProv}
                createPlaceholder="Nuevo proveedor…"
                emptyMessage="Aún no hay proveedores. Crea uno abajo."
              />
            </Card>
            <Card>
              <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800' }}>
                👤 ¿Quién autorizó la emergencia y quién pagó?
              </Text>
              <PersonaNominaPicker
                titulo="✅ Autorizado por (quien ordenó la compra urgente, ej. Moisés)"
                ayuda="Queda resaltado en la tarjeta que revisa Gerencia General."
                icono="✅"
                valor={cdAutorizado}
                onElegir={setCdAutorizado}
                personas={personasNomina}
                contactos={contactosLista}
                onGuardarContacto={guardarContactoCd}
                cargando={cargandoNomina}
              />
              <PersonaNominaPicker
                titulo="💳 Pagado por (quien ejecutó el pago inmediato, ej. Leniska)"
                ayuda="Elige de la lista o escríbelo a mano si no está en nómina."
                icono="💳"
                valor={cdPagadoPor}
                onElegir={setCdPagadoPor}
                personas={personasNomina}
                contactos={contactosLista}
                onGuardarContacto={guardarContactoCd}
                cargando={cargandoNomina}
              />
            </Card>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Categoría del gasto</Text>
              <CategoryPicker value={category} onChange={setCategory} colors={colors} />
            </Card>
            <Card>
              <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800', marginBottom: 4 }}>
                📍 Destino: Máquina / Vehículo (con Placa) y Frente / Ubicación
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                🚜 ¿Es para una Máquina o Vehículo específico? (opcional · suma al Historial de Flota)
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {([
                  [null, 'Almacén / General'],
                  ['maquinaria', '🚜 Maquinaria / Camión'],
                  ['vehiculo', '🚗 Carro / Moto'],
                ] as const).map(([k, lbl]) => {
                  const on = cdDestino === k;
                  return (
                    <TouchableOpacity
                      key={k ?? 'none'}
                      onPress={() => {
                        setCdDestino(k);
                        setCdPickOpen(false);
                        if (k !== 'maquinaria') setCdMachineryId(null);
                        if (k !== 'vehiculo') setCdVehicleId(null);
                        if (!cdSalidaTouched) {
                          setCdSalidaInmediata(Boolean(k !== null || cdFrente.trim()));
                        }
                      }}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: on ? colors.brand : colors.border,
                        backgroundColor: on ? colors.brand : colors.surfaceAlt,
                        paddingHorizontal: 11,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{lbl}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {cdDestino ? (() => {
                const esVeh = cdDestino === 'vehiculo';
                const selM = !esVeh && cdMachineryId ? machinery.find((m) => m.id === cdMachineryId) : null;
                const selV = esVeh && cdVehicleId ? vehicles.find((v) => v.id === cdVehicleId) : null;
                const selLbl = selM ? etiquetaMaquinariaConPlaca(selM) : selV ? etiquetaVehiculoConPlaca(selV) : '';
                return (
                  <View style={{ marginTop: 8, gap: 4 }}>
                    <TouchableOpacity
                      onPress={() => {
                        setCdBusqEq('');
                        setCdPickOpen((v) => !v);
                      }}
                      style={{
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: selLbl ? colors.brand : colors.border,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                      }}
                    >
                      <Text style={{ color: selLbl ? colors.text : colors.muted, fontWeight: selLbl ? '800' : '400', fontSize: 12.5 }}>
                        {esVeh ? '🚗 ' : '🚜 '}
                        {selLbl || 'Toca para buscar y elegir la unidad (con Placa)…'}
                      </Text>
                    </TouchableOpacity>
                    {cdPickOpen ? (
                      <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, padding: 8, gap: 4 }}>
                        <TextInput
                          value={cdBusqEq}
                          onChangeText={setCdBusqEq}
                          placeholder="🔎 Busca por código (Trituradora, Payloader), placa, serial o marca…"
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
                        <View style={{ maxHeight: 180 }}>
                          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
                            {(esVeh
                              ? vehicles.filter((v) => coincideBusquedaVehiculo(v, cdBusqEq)).slice(0, 40)
                              : machinery.filter((m) => coincideBusquedaMaquinaria(m, cdBusqEq)).slice(0, 40)
                            ).map((u: any) => {
                              const lblU = esVeh ? etiquetaVehiculoConPlaca(u) : etiquetaMaquinariaConPlaca(u);
                              return (
                                <TouchableOpacity
                                  key={u.id}
                                  onPress={() => {
                                    if (esVeh) setCdVehicleId(u.id);
                                    else setCdMachineryId(u.id);
                                    if (!cdSalidaTouched) setCdSalidaInmediata(true);
                                    setCdPickOpen(false);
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

              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
                  📍 Frente / Ubicación / Área donde va (ej. CDT, Playa Escondida, Taller…)
                </Text>
                <AreaDepartmentPicker
                  value={cdFrente}
                  onChange={(val) => {
                    setCdFrente(val);
                    if (!cdSalidaTouched && val.trim()) {
                      setCdSalidaInmediata(true);
                    }
                  }}
                  areas={catalogoAreasCd}
                  placeholder="Ej: CDT, CDT PLAYA ESCONDIDA, TALLER MECÁNICO, PLANTA…"
                  allowClear
                  clearLabel="— Sin frente / ubicación específica"
                />
              </View>

              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: spacing.sm, marginBottom: 4 }}>
                📦 Destino en Inventario / Almacén
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {([
                  { key: false, title: '📦 Dejar en inventario (queda en stock / almacén)', desc: 'Registra solo la ENTRADA y suma a las existencias disponibles para despachos futuros.' },
                  { key: true, title: '⚡ Consumo directo (entra y sale de una vez en equipo / frente)', desc: 'Registra ENTRADA y SALIDA/CONSUMO inmediato sin dejar stock en estante.' },
                ] as const).map((opt) => {
                  const active = cdSalidaInmediata === opt.key;
                  return (
                    <TouchableOpacity
                      key={String(opt.key)}
                      onPress={() => {
                        setCdSalidaTouched(true);
                        setCdSalidaInmediata(opt.key);
                      }}
                      activeOpacity={0.85}
                      style={{
                        flex: 1,
                        minWidth: 220,
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: active ? colors.successSoftBg : colors.surfaceAlt,
                        borderWidth: 1.5,
                        borderColor: active ? colors.successSoftBorder : colors.border,
                      }}
                    >
                      <Text style={{ color: active ? colors.successSoftText : colors.text, fontWeight: '900', fontSize: 12 }}>
                        {active ? '● ' : '○ '}{opt.title}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                        {opt.desc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: spacing.sm, marginBottom: 4 }}>
                📑 Cotizaciones / Presupuestos de Proveedores (Opcional)
              </Text>
              <TouchableOpacity
                onPress={() => setCdCotizacionesModalOpen(true)}
                activeOpacity={0.85}
                style={{
                  padding: spacing.sm,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                  marginBottom: cdCotizaciones.length > 0 ? 8 : 0,
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                  {cdCotizaciones.length > 0
                    ? `📑 Gestionar cotizaciones (${cdCotizaciones.length} cargada${cdCotizaciones.length > 1 ? 's' : ''})`
                    : '+ Agregar / Comparar cotizaciones (PDF o foto)'}
                </Text>
              </TouchableOpacity>
              {cdCotizaciones.length > 0 ? (
                <ComparativaCotizacionesBox
                  cotizaciones={cdCotizaciones}
                  rateBcv={tasaEfectivaCd || 0}
                  ivaAlicuota={Math.min(100, Math.max(0, parseNum(alicuota) || 0))}
                />
              ) : null}
            </Card>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: spacing.xs }}>
                <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800' }}>
                  📦 Renglones y Moneda del pago
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {([
                    ['USD', '💵 Dólares ($)'],
                    ['VES', '🇻🇪 Bolívares (Bs)'],
                  ] as const).map(([mKey, mLbl]) => {
                    const activo = cdMoneda === mKey;
                    return (
                      <TouchableOpacity
                        key={mKey}
                        onPress={() => cambiarMonedaCd(mKey)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: radius.pill,
                          borderWidth: 1.5,
                          borderColor: activo ? colors.brand : colors.border,
                          backgroundColor: activo ? colors.brand : colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                          {mLbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              {/* 💱 Banner visible de Tasa del día + fecha (tanto en USD como en VES) */}
              <View style={{ marginBottom: spacing.xs, padding: 8, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: tasaBcvError && !(tasaEfectivaCd > 0) ? colors.danger : colors.border, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                    💱 Tasa (Bs / $):
                  </Text>
                  <TextInput
                    value={cdTasaTexto}
                    onChangeText={(txt) => actualizarTasaCd(txt, true)}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    placeholder={tasaBcv ? String(tasaBcv) : 'Ej. 947,40'}
                    placeholderTextColor={colors.muted}
                    style={{ width: 100, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 5, color: colors.text, fontSize: 13, fontWeight: '800', textAlign: 'right' }}
                  />
                  {tasaBcv && Math.abs(tasaEfectivaCd - tasaBcv) > 0.001 ? (
                    <TouchableOpacity
                      onPress={() => actualizarTasaCd(String(tasaBcv), false)}
                      style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand }}
                    >
                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                        ↺ Usar BCV hoy ({tasaBcv.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => void refrescarTasaEnFormularioCd()}
                    disabled={cdRefrescandoTasa || tasaBcvLoading}
                    style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: cdRefrescandoTasa || tasaBcvLoading ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
                      {cdRefrescandoTasa || tasaBcvLoading ? '⏳ Cargando tasa…' : '🔄 Actualizar tasa del día'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  {cdEditandoHistorica
                    ? `🔒 Compra histórica pagada/cerrada: conserva su tasa original (Bs ${tasaEfectivaCd.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/$). Toca «↺ Usar BCV hoy» solo si deseas recalcularla.`
                    : tasaBcv
                      ? `✅ Tasa BCV vigente: Bs ${tasaBcv.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/$ · Fecha: ${fechaBcvLegible(tasaBcvFecha) || 'hoy'}${tasaBcvFuente ? ` (${tasaBcvFuente})` : ''}.${cdMoneda === 'VES' ? ' Puedes escribir el precio unitario o el total del renglón en Bs.' : ' Los montos en Bs se recalculan automáticamente al día.'}`
                      : '⏳ Sin tasa BCV disponible todavía. Toca «🔄 Actualizar tasa del día» o escríbela manualmente.'}
                </Text>
                {tasaBcvError ? (
                  <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>
                    ⚠️ Aviso al consultar tasa del día: {tasaBcvError}
                  </Text>
                ) : null}
              </View>
              <LineEditor
                key={formKey}
                items={items}
                setItems={setItems}
                priceLabel="Precio unit. ($)"
                catalog={catalog}
                conExento
                moneda={cdMoneda}
                tasaBcv={tasaEfectivaCd}
                allowPhoto
                subiendoIndex={subiendoItemIndex}
                onTomarFoto={tomarFotoRenglon}
                onElegirFoto={elegirFotoRenglon}
                onQuitarFoto={quitarFotoRenglon}
                onVerFoto={(url, title) => setPreviewFoto({ url, title })}
                suppliers={suppliers}
                defaultSupplierId={supplier || null}
              />
              {/* 🧾 IVA como en LA CANTERA: alícuota editable (nace 16) y el resumen
                  Subtotal · Base imponible · IVA · Total. Los exentos no pagan IVA. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>IVA %</Text>
                <TextInput value={alicuota} onChangeText={setAlicuota} keyboardType="decimal-pad" inputMode="decimal" placeholder={String(IVA_POR_DEFECTO)} placeholderTextColor={colors.muted}
                  style={{ width: 80, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6, color: colors.text, fontSize: 13, textAlign: 'right' }} />
                <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>Nace en {IVA_POR_DEFECTO}%. Ponlo en 0 si el monto ya es neto o no lleva IVA.</Text>
              </View>
              {(() => {
                const alic = Math.min(100, Math.max(0, parseNum(alicuota) || 0));
                const resM = calcularResumenCompraContado(items, cdMoneda, tasaEfectivaCd, alic);
                const sub = resM.subtotalUsd;
                const base = resM.baseImponibleUsd;
                const iva = resM.ivaUsd;
                const fmtPar = (vUsd: number, vBs: number) =>
                  cdMoneda === 'VES'
                    ? `${fmtBs(vBs)}${tasaEfectivaCd > 0 ? ` (≈ ${usd(vUsd)})` : ''}`
                    : `${usd(vUsd)}${tasaEfectivaCd > 0 ? ` (≈ ${fmtBs(vBs)})` : ''}`;
                const fila = (k: string, v: string, b?: boolean) => (
                  <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2, gap: 8, flexWrap: 'wrap' }}>
                    <Text style={{ color: b ? colors.brandText : colors.muted, fontSize: b ? 14 : 12, fontWeight: b ? '800' : '600' }}>{k}</Text>
                    <Text style={{ color: b ? colors.brandText : colors.muted, fontSize: b ? 14 : 12, fontWeight: b ? '800' : '600', fontVariant: ['tabular-nums'] as any }}>{v}</Text>
                  </View>
                );
                return (
                  <View style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                    {fila('Subtotal', fmtPar(sub, resM.subtotalBs))}
                    {base !== sub ? fila('Base imponible (sin exentos)', fmtPar(base, resM.baseImponibleBs)) : null}
                    {fila(`IVA (${alic}%)`, fmtPar(iva, resM.ivaBs))}
                    {fila('Total', fmtPar(Math.round((sub + iva) * 100) / 100, resM.totalBs), true)}
                    <IslrRetencionField
                      activo={islrCfg.activo}
                      codigo={islrCfg.codigo}
                      pct={islrCfg.pct}
                      onChange={setIslrCfg}
                      empresaNombre={company ? companyName(company) : null}
                      totalFacturaUsd={Math.round((sub + iva) * 100) / 100}
                      baseImponibleUsd={sub}
                      alicuotaIva={alic}
                      tasaBs={tasaEfectivaCd > 0 ? tasaEfectivaCd : null}
                      totalFacturaBs={resM.totalBs > 0 ? resM.totalBs : null}
                    />
                  </View>
                );
              })()}
            </Card>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800' }}>📎 Factura del proveedor (opcional si aún viene en camino)</Text>
                {factura ? (
                  <TouchableOpacity onPress={() => setFactura(null)}>
                    <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>Quitar</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {factura ? (
                <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, padding: spacing.sm, marginBottom: 6 }}>
                  <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                    ✓ 📎 {factura.name}
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                <TouchableOpacity onPress={tomarFotoFactura} disabled={subiendo} style={{ flex: 1, minWidth: 130, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendo ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>{subiendo ? '⏳ Subiendo…' : '📷 Tomar foto factura'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={adjuntarFactura} disabled={subiendo} style={{ flex: 1, minWidth: 140, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendo ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>{subiendo ? '⏳ Subiendo…' : '🖼️ Galería / PDF factura'}</Text>
                </TouchableOpacity>
              </View>
            </Card>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800' }}>💳 Comprobante de pago (capture / transferencia / pago móvil)</Text>
                {comprobantePago ? (
                  <TouchableOpacity onPress={() => setComprobantePago(null)}>
                    <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>Quitar</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
                Separado de la factura: sube aquí el comprobante de quien pagó (ej. Leniska) para que quede junto a la compra.
              </Text>
              {comprobantePago ? (
                <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.infoSoftBorder, borderRadius: radius.md, padding: spacing.sm, marginBottom: 6 }}>
                  <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                    ✓ 💳 {comprobantePago.name}
                  </Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: 6 }}>
                <TouchableOpacity onPress={tomarFotoComprobantePago} disabled={subiendoComprobante} style={{ flex: 1, minWidth: 130, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoComprobante ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>{subiendoComprobante ? '⏳ Subiendo…' : '📷 Tomar foto comprobante'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={adjuntarComprobantePago} disabled={subiendoComprobante} style={{ flex: 1, minWidth: 140, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoComprobante ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>{subiendoComprobante ? '⏳ Subiendo…' : '🖼️ Galería / PDF comprobante'}</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                value={cdRefPago}
                onChangeText={setCdRefPago}
                autoCapitalize="characters"
                placeholder="N° de referencia o banco (opcional, ej. PM 994412 Banesco)…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, fontSize: 13 }}
              />
            </Card>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Foto del objeto / repuesto comprado (opcional)</Text>
                {fotoProducto ? (
                  <TouchableOpacity onPress={quitarFotoProducto}>
                    <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>Quitar</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {fotoProducto?.url ? (
                <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: colors.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Image source={{ uri: fotoProducto.url }} style={{ width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.surface }} resizeMode="cover" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
                        ✓ {fotoProducto.name || 'Foto del objeto'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                        <TouchableOpacity
                          onPress={() => setPreviewFoto({ url: fotoProducto.url, title: fotoProducto.name || 'Foto del objeto' })}
                          style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>👁️ Ver grande</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={quitarFotoProducto}
                          style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                        >
                          <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>🗑️ Quitar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                  <TouchableOpacity
                    onPress={tomarFotoProducto}
                    disabled={subiendoFoto}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoFoto ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                      {subiendoFoto ? '⏳ Subiendo…' : '📷 Tomar foto'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={elegirFotoProducto}
                    disabled={subiendoFoto}
                    style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: subiendoFoto ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                      {subiendoFoto ? '⏳ Subiendo…' : '🖼️ Galería / Archivo'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>
            <Card>
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginBottom: 4 }}>
                💳 Condiciones de pago de esta compra (opcional)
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
                autoCapitalize="sentences"
                placeholder="Ej. Contado, 50% adelanto y 50% entrega, Crédito 15 días…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
              />
            </Card>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>📝 Nota / Observaciones (opcional)</Text>
              <TextInput value={note} onChangeText={setNote} autoCapitalize="sentences" placeholder="Observación…" placeholderTextColor={colors.muted} style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }} />
            </Card>
            <Card>
              <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '800', marginBottom: 6 }}>
                💵 Estado de liquidación de la compra urgente
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => { setCdEstadoPagoInicial('pagada'); setEnviarARevisionChely(false); }}
                  style={{
                    flex: 1,
                    minWidth: 165,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: cdEstadoPagoInicial === 'pagada' ? colors.successSoftBorder : colors.border,
                    backgroundColor: cdEstadoPagoInicial === 'pagada' ? colors.successSoftBg : colors.surfaceAlt,
                  }}
                >
                  <Text style={{ color: cdEstadoPagoInicial === 'pagada' ? colors.successSoftText : colors.text, fontWeight: '900', fontSize: 12.5 }}>
                    {cdEstadoPagoInicial === 'pagada' ? '● ' : '○ '}✅ Ya pagada (contado)
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                    Se registra directo en Compras de Contado (no va a Por Pagar ni a aprobación).
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => { setCdEstadoPagoInicial('pendiente'); setEnviarARevisionChely(true); }}
                  style={{
                    flex: 1,
                    minWidth: 165,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: cdEstadoPagoInicial === 'pendiente' ? colors.warningSoftBorder : colors.border,
                    backgroundColor: cdEstadoPagoInicial === 'pendiente' ? colors.warningSoftBg : colors.surfaceAlt,
                  }}
                >
                  <Text style={{ color: cdEstadoPagoInicial === 'pendiente' ? colors.warningSoftText : colors.text, fontWeight: '900', fontSize: 12.5 }}>
                    {cdEstadoPagoInicial === 'pendiente' ? '● ' : '○ '}⏳ Pendiente por pagar / Abonar
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                    Habilita plan de pago, mensaje a Tesorería, abonos y marcar pagada.
                  </Text>
                </TouchableOpacity>
              </View>
              {cdEstadoPagoInicial === 'pagada' ? (
                <TouchableOpacity
                  onPress={() => setEnviarARevisionChely((v) => !v)}
                  activeOpacity={0.85}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: enviarARevisionChely ? colors.warningSoftBg : colors.surfaceAlt,
                    borderWidth: 1.5,
                    borderColor: enviarARevisionChely ? colors.warningSoftBorder : colors.border,
                  }}
                >
                  <Text style={{ fontSize: 18, color: enviarARevisionChely ? colors.warningSoftText : colors.muted }}>
                    {enviarARevisionChely ? '☑' : '☐'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: enviarARevisionChely ? colors.warningSoftText : colors.text, fontWeight: '900', fontSize: 13 }}>
                      🔎 Enviar compra de contado a «Pagadas — Por revisión de {aprobadoresLabel}» (saldo $0.00)
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                      Queda registrada como pagada de contado con su factura para que {aprobadoresLabel} pueda auditarla y marcarla como revisada sin inflar la deuda por pagar.
                    </Text>
                  </View>
                </TouchableOpacity>
              ) : null}
            </Card>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity onPress={resetForm} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text></TouchableOpacity>
              <TouchableOpacity onPress={crear} disabled={busy} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}><Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Registrar compra de contado'}</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </Screen>
      </Modal>

      {/* Ver comprobante de pago (web): imagen o PDF embebido. */}
      <Modal visible={!!previewComprobante} animationType="slide" transparent onRequestClose={() => setPreviewComprobante(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>💳 {previewComprobante?.name || 'Comprobante de pago'}{previewComprobante?.code ? ` · ${previewComprobante.code}` : ''}</Text>
              <TouchableOpacity onPress={() => setPreviewComprobante(null)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}><Text style={{ color: colors.text, fontWeight: '800' }}>Cerrar</Text></TouchableOpacity>
            </View>
            {previewComprobante?.url ? (
              previewComprobante.kind === 'pdf' ? (
                Platform.OS === 'web'
                  ? React.createElement('iframe', { src: previewComprobante.url, style: { width: '100%', height: '70vh', border: 'none', borderRadius: 8 } })
                  : <Text style={{ color: colors.muted }}>Abriendo PDF…</Text>
              ) : (
                <Image source={{ uri: previewComprobante.url }} style={{ width: '100%', height: 460, borderRadius: radius.md }} resizeMode="contain" />
              )
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Ver factura (web): imagen o PDF embebido. En nativo se abre con Linking. */}
      <Modal visible={!!preview} animationType="slide" transparent onRequestClose={() => setPreview(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>📎 {preview?.factura_name || 'Factura'} · {preview?.code}</Text>
              <TouchableOpacity onPress={() => setPreview(null)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}><Text style={{ color: colors.text, fontWeight: '800' }}>Cerrar</Text></TouchableOpacity>
            </View>
            {preview?.factura_url ? (
              preview.factura_type === 'pdf' ? (
                Platform.OS === 'web'
                  ? React.createElement('iframe', { src: preview.factura_url, style: { width: '100%', height: '70vh', border: 'none', borderRadius: 8 } })
                  : <Text style={{ color: colors.muted }}>Abriendo PDF…</Text>
              ) : (
                <Image source={{ uri: preview.factura_url }} style={{ width: '100%', height: 460, borderRadius: radius.md }} resizeMode="contain" />
              )
            ) : null}
          </View>
        </View>
      </Modal>

      {cdCotizacionesModalOpen ? (
        <CotizacionesModal
          visible
          onClose={() => setCdCotizacionesModalOpen(false)}
          title="Cotizaciones Comparativas (Compra de Contado)"
          requirementCode={null}
          requirementItems={[]}
          cotizaciones={cdCotizaciones}
          suppliers={suppliers}
          rateBcv={tasaEfectivaCd || 0}
          canEdit
          onSaveCotizaciones={async (nuevas, ganadora) => {
            setCdCotizaciones(nuevas);
            if (ganadora?.supplier_id && !supplier) {
              setSupplier(ganadora.supplier_id);
            }
          }}
        />
      ) : null}

      {cdCardCotizTarget ? (
        <CotizacionesModal
          visible
          onClose={() => setCdCardCotizTarget(null)}
          title={`Cotizaciones · ${cdCardCotizTarget.code || 'Compra de Contado'}`}
          requirementCode={cdCardCotizTarget.code || null}
          requirementItems={(Array.isArray(cdCardCotizTarget.items) ? cdCardCotizTarget.items : []).map((it: any) => ({
            product_id: it.item_id || null,
            name: String(it.description || it.name || 'Ítem'),
            qty: Number(it.qty) || 1,
            unit: String(it.unit || 'UND'),
            est_price: Number(it.price) || 0,
            currency: 'USD',
          }))}
          cotizaciones={extraerCotizacionesContado(cdCardCotizTarget.note)}
          suppliers={suppliers}
          rateBcv={tasaEfectivaCd || 0}
          canEdit={Boolean(canWrite)}
          onSaveCotizaciones={async (nuevas, ganadora) => {
            const nextNote = inyectarCotizacionesContado(cdCardCotizTarget.note, nuevas);
            const upd: Record<string, unknown> = { note: nextNote };
            if (!cdCardCotizTarget.supplier_id && ganadora?.supplier_id) {
              upd.supplier_id = ganadora.supplier_id;
            }
            const { error } = await supabase.from('direct_purchases').update(upd).eq('id', cdCardCotizTarget.id);
            if (error) {
              toast.error('No se pudieron guardar las cotizaciones: ' + error.message);
              return;
            }
            invalidateTableCache('direct_purchases');
            toast.success('✅ Cotizaciones guardadas.');
          }}
        />
      ) : null}

      {/* Ver foto del objeto comprado */}
      <Modal visible={!!previewFoto} animationType="slide" transparent onRequestClose={() => setPreviewFoto(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: spacing.md }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, maxHeight: '90%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }} numberOfLines={1}>📷 {previewFoto?.title || 'Foto de la pieza u objeto'}</Text>
              <TouchableOpacity onPress={() => setPreviewFoto(null)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill }}><Text style={{ color: colors.text, fontWeight: '800' }}>Cerrar</Text></TouchableOpacity>
            </View>
            {previewFoto?.url ? (
              <Image source={{ uri: previewFoto.url }} style={{ width: '100%', height: 460, borderRadius: radius.md }} resizeMode="contain" />
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

// ── Órdenes ──────────────────────────────────────────────────────────────────
function OrdenesTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const { session } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const { data: orders, loading, refetch } = useTable<PurchaseOrder>('purchase_orders', { orderBy: 'created_at', ascending: false });
  const { data: requirements, refetch: refetchReqs } = useTable<InventoryRequirement>('inventory_requirements', { orderBy: 'created_at', ascending: false });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: suppliers } = useTable<Supplier>('suppliers', { orderBy: 'name' });
  const { data: catalog, refetch: refetchCatalog } = useTable<InventoryLevel>('inventory_levels', { orderBy: 'name' });
  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa');
  const supplierName = (id: string | null) => (id ? suppliers.find((s) => s.id === id)?.name ?? '—' : '—');
  const reqById = (id?: string | null) => (id ? requirements.find((r) => r.id === id) ?? null : null);

  const [sel, setSel] = useState<PurchaseOrder | null>(null);
  const [supplier, setSupplier] = useState('');
  const [items, setItems] = useState<PurchaseLine[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const openEdit = (o: PurchaseOrder) => { setSel(o); setSupplier(o.supplier_id ?? ''); setItems(o.items || []); setNote(o.note ?? ''); };
  const readOnly = sel ? sel.status !== 'borrador' : false;
  // 🔗 Orden que nace de un requerimiento (29-oct-2026): renglones y total los escribe
  // req_sync_compra desde el requerimiento (lo que se tecleara aquí se pisaba). El
  // proveedor sí se elige aquí: la base lo pasa al requerimiento y a su cuenta.
  const atadaReq = !!sel?.inventory_requirement_id;
  const renglonesOrden = () => (atadaReq ? {} : { items, total: linesTotal(items) });

  const guardar = async () => {
    if (!sel) return;
    setBusy(true);
    const { error } = await supabase.from('purchase_orders').update({ supplier_id: supplier || null, ...renglonesOrden(), note: note.trim() || null }).eq('id', sel.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    setSel(null); refetch();
  };

  const aprobar = async () => {
    if (!sel) return;
    if (!supplier) return toast.error('Elige el proveedor antes de aprobar.');
    const ok = await confirm({ title: 'Aprobar orden', message: `Aprobar la orden a ${supplierName(supplier)} por ${usd(linesTotal(items))}?`, confirmText: 'Aprobar' });
    if (!ok) return;
    const { error } = await supabase.from('purchase_orders').update({ supplier_id: supplier, ...renglonesOrden(), note: note.trim() || null, status: 'aprobada', approved_by: session?.user?.id ?? null, approved_at: nowISO() }).eq('id', sel.id);
    if (error) return toast.error(error.message);
    setSel(null); refetch();
  };

  const recibir = async (o: PurchaseOrder) => {
    const ok = await confirm({ title: 'Recibir orden', message: `¿Confirmas que llegó la orden a ${supplierName(o.supplier_id)}? Cada renglón se cargará al inventario como ENTRADA y se recalculará el PMP.`, confirmText: 'Recibir y cargar' });
    if (!ok) return;
    try {
      // 1) Resolver o crear el producto de cada renglón y registrar la entrada (trazabilidad con la orden).
      const { data: existing } = await supabase.from('inventory_items').select('id,name');
      const findId = (name: string) => (existing || []).find((r: any) => norm(r.name) === norm(name))?.id as string | undefined;
      const createdCache: Record<string, string> = {};
      for (const line of (o.items || [])) {
        const name = (line.description || '').trim();
        if (!name || !(Number(line.qty) > 0)) continue;
        let itemId = line.item_id || findId(name) || createdCache[norm(name)];
        const linePhoto = (line as any).image_url || null;
        if (!itemId) {
          const { data: ins, error } = await supabase.from('inventory_items')
            .insert({ name: name.toUpperCase(), category: o.category ?? null, unit: line.unit ?? null, company_id: o.company_id ?? null, ...(linePhoto ? { image_url: linePhoto } : {}) })
            .select('id').single();
          if (error) throw error;
          itemId = ins.id; createdCache[norm(name)] = itemId;
        } else if (linePhoto) {
          try {
            await supabase.from('inventory_items').update({ image_url: linePhoto }).eq('id', itemId);
          } catch {}
        }
        const { error: mErr } = await supabase.from('inventory_movements').insert({
          item_id: itemId, kind: 'entrada', qty: Number(line.qty) || 0, unit_cost: Number(line.price) || 0,
          order_id: o.id, company_id: o.company_id ?? null, reason: 'COMPRA', created_by: session?.user?.id ?? null,
        });
        if (mErr) throw mErr;
      }
      // 2) Marcar la orden como recibida y sincronizar con el requerimiento si está atada.
      await supabase.from('purchase_orders').update({ status: 'recibida', received_at: nowISO() }).eq('id', o.id);
      if (o.inventory_requirement_id) {
        try {
          await supabase.from('inventory_requirements').update({ status: 'recibido', received_at: nowISO() }).eq('id', o.inventory_requirement_id);
        } catch {}
      }
      refetch(); refetchCatalog(); refetchReqs();
      toast.success('Orden recibida y cargada al inventario. El PMP de cada producto se actualizó.');
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo cargar al inventario.');
    }
  };

  // ANULAR una orden YA APROBADA: el mismo gerente la deja sin efecto. Si nació de un
  // Requerimiento, se rechaza el requerimiento y el trigger (req_sync_compra) anula la
  // orden + la cuenta por pagar dejando todo consistente; si es una orden de solicitud
  // directa, se anula la orden y su cuenta por pagar pendiente (si existe).
  const anular = async (o: PurchaseOrder) => {
    const ok = await confirm({
      title: 'Anular orden',
      message: `¿Anular la orden a ${supplierName(o.supplier_id)} por ${usd(o.total)}?\n\nQuedará ANULADA y su cuenta por pagar pendiente (si existe) también. No revierte lo ya recibido.`,
      confirmText: 'Anular', cancelText: 'Cancelar', danger: true,
    });
    if (!ok) return;
    if (o.inventory_requirement_id) {
      const { error } = await supabase.from('inventory_requirements')
        .update({ status: 'rechazado', decided_by: session?.user?.id ?? null, decided_at: nowISO() })
        .eq('id', o.inventory_requirement_id);
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from('purchase_orders').update({ status: 'anulada' }).eq('id', o.id);
      if (error) return toast.error(error.message);
      await supabase.from('cuentas').update({ estado: 'anulada', updated_at: nowISO() }).eq('order_id', o.id).eq('estado', 'pendiente');
    }
    refetch();
    toast.success('Orden anulada.');
  };

  return (
    <Screen>
      <ConfigBanner />
      <SectionTitle>Órdenes de compra</SectionTitle>
      {loading ? <Loading /> : orders.length === 0 ? (
        <EmptyState title="Sin órdenes" subtitle="Las órdenes se generan desde una solicitud aprobada." />
      ) : groupByCompany(orders, companyName).map((grp) => (
        <AccordionGroup key={grp.key} title={grp.name} count={grp.items.length}>
          {grp.items.map((o) => {
            const st = ORD_STATUS[o.status] ?? ORD_STATUS.borrador;
            const req = reqById(o.inventory_requirement_id);
            return (
              <ExpandableCard
                key={o.id}
                summary={
                  <View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                      <Text style={{ fontWeight: '800', fontSize: 14, color: colors.brandText, flex: 1, minWidth: 150, fontVariant: ['tabular-nums'] as any }} numberOfLines={2}>
                        {req?.code ? `${req.code} · ` : ''}{usd(o.total)} · {supplierName(o.supplier_id)}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                        {req && esPrioridadCompra(req.prioridad) ? (
                          <Pill label={`Prioridad ${PRIORIDAD_COMPRA_INFO[req.prioridad].label}`} {...colorPrioridad(colors, req.prioridad)} />
                        ) : null}
                        <Pill label={st.label} {...toneSoft(colors, st.tone)} />
                      </View>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                      {catInfo(o.category).icon} {catInfo(o.category).label}
                      {req?.title ? ` · ${req.title}` : ''}
                      {req?.responsable_nombre ? ` · 📦 Resp.: ${req.responsable_nombre}` : ''}
                      {req?.motorizado_nombre ? ` · 🏍️ Moto.: ${req.motorizado_nombre}` : ''}
                    </Text>
                  </View>
                }
                detail={
                  <>
                    {req ? (
                      <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700', marginBottom: 2 }}>
                        🔗 Sincronizada con Requerimiento {req.code ?? ''}{req.title ? ` — ${req.title}` : ''}
                      </Text>
                    ) : null}
                    <Text style={{ color: colors.muted, fontSize: 13 }}>Proveedor: {supplierName(o.supplier_id)}</Text>
                    {(o.items || []).length > 0 ? (
                      <View style={{ marginTop: 6, marginBottom: 4, gap: 2 }}>
                        {(o.items || []).map((ln, idx) => (
                          <Text key={idx} style={{ color: colors.text, fontSize: 12 }}>
                            • {ln.description} — {ln.qty} {ln.unit || 'UND'} × {usd(Number(ln.price) || 0)} = {usd((Number(ln.qty) || 0) * (Number(ln.price) || 0))}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                    <Text style={{ color: colors.brandText, fontSize: 14, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>Total: {usd(o.total)}</Text>
                    {canWrite ? (
                      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                        {o.status === 'borrador' ? (
                          <TouchableOpacity onPress={() => openEdit(o)} style={{ flexGrow: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>✎ Completar / Aprobar</Text></TouchableOpacity>
                        ) : o.status === 'aprobada' ? (
                          <>
                            <TouchableOpacity onPress={() => recibir(o)} style={{ flexGrow: 1, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 13 }}>📦 Marcar recibida</Text></TouchableOpacity>
                            {/* El mismo gerente puede anular una orden ya aprobada. */}
                            <TouchableOpacity onPress={() => anular(o)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>⛔ Anular</Text></TouchableOpacity>
                          </>
                        ) : (
                          <TouchableOpacity onPress={() => openEdit(o)} style={{ flexGrow: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>👁 Ver</Text></TouchableOpacity>
                        )}
                      </View>
                    ) : null}
                  </>
                }
              />
            );
          })}
        </AccordionGroup>
      ))}

      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        <Screen>
          <ScrollView>
            <SectionTitle>{readOnly ? 'Orden de compra' : 'Completar orden'}</SectionTitle>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Proveedor</Text>
              <SupplierListPicker
                items={suppliers}
                value={supplier || null}
                onChange={(id) => setSupplier(id ?? '')}
                disabled={readOnly}
                emptyMessage="Registra proveedores en su pestaña."
              />
            </Card>
            <Card>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Renglones (precio unitario)</Text>
              {atadaReq ? <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>🔗 Salen del requerimiento: los renglones y el total se corrigen allá (aquí se pisarían).</Text> : null}
              <LineEditor items={items} setItems={setItems} priceLabel="Precio unit." readOnly={readOnly || atadaReq} catalog={catalog} />
            </Card>
            {!readOnly ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                <TouchableOpacity onPress={guardar} disabled={busy} style={{ flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700' }}>Guardar borrador</Text></TouchableOpacity>
                <TouchableOpacity onPress={aprobar} disabled={busy} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: busy ? 0.6 : 1 }}><Text style={{ color: colors.accentContrast, fontWeight: '800' }}>✅ Aprobar</Text></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setSel(null)} style={{ marginTop: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text></TouchableOpacity>
            )}
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

// ── Resumen / Reportes de gasto ──────────────────────────────────────────────
function ResumenTab({ onOpenReporte }: { onOpenReporte?: () => void }) {
  const { colors } = useTheme();
  const { data: orders, loading, refetch } = useTable<PurchaseOrder>('purchase_orders', { orderBy: 'created_at', ascending: false });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : 'Sin empresa');

  const [period, setPeriod] = useState<'dia' | 'semana' | 'mes'>('mes');
  const [catFilter, setCatFilter] = useState('');       // '' = todas
  const [companyFilter, setCompanyFilter] = useState(''); // '' = todas

  // Gasto real = órdenes aprobadas o recibidas (compromiso de dinero). Fecha base: aprobación o creación.
  const spend = useMemo(() => {
    const now = new Date();
    const todayKey = bucketFor(now.toISOString(), 'dia').key;
    const weekKey = bucketFor(now.toISOString(), 'semana').key;
    const monthKey = bucketFor(now.toISOString(), 'mes').key;
    let total = 0, count = 0, hoy = 0, semana = 0, mes = 0;
    const series = new Map<string, { label: string; total: number }>();
    const byCompany = new Map<string, number>();
    const byCat = new Map<string, number>();

    for (const o of orders) {
      if (o.status !== 'aprobada' && o.status !== 'recibida') continue;
      if (catFilter && (o.category ?? 'otros') !== catFilter) continue;
      if (companyFilter && o.company_id !== companyFilter) continue;
      const amount = Number(o.total) || 0;
      const iso = o.approved_at || o.created_at;
      total += amount; count += 1;
      if (bucketFor(iso, 'dia').key === todayKey) hoy += amount;
      if (bucketFor(iso, 'semana').key === weekKey) semana += amount;
      if (bucketFor(iso, 'mes').key === monthKey) mes += amount;
      const b = bucketFor(iso, period);
      const prev = series.get(b.key); series.set(b.key, { label: b.label, total: (prev?.total || 0) + amount });
      const ck = o.company_id || 'nada'; byCompany.set(ck, (byCompany.get(ck) || 0) + amount);
      const cat = o.category ?? 'otros'; byCat.set(cat, (byCat.get(cat) || 0) + amount);
    }
    const seriesArr = [...series.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([, v]) => v);
    const companyArr = [...byCompany.entries()].map(([id, t]) => ({ id, name: companyName(id === 'nada' ? null : id), total: t })).sort((a, b) => b.total - a.total);
    const catArr = [...byCat.entries()].map(([k, t]) => ({ ...catInfo(k), total: t })).sort((a, b) => b.total - a.total);
    return { total, count, hoy, semana, mes, seriesArr, companyArr, catArr };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, period, catFilter, companyFilter, companies]);

  const maxSeries = Math.max(1, ...spend.seriesArr.map((s) => s.total));
  const maxCompany = Math.max(1, ...spend.companyArr.map((s) => s.total));

  const Quick = ({ label, value, color }: { label: string; value: number; color: string }) => (
    <View style={{ flex: 1, minWidth: 100, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surfaceAlt }}>
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color, fontSize: 16, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>{usd(value)}</Text>
    </View>
  );

  if (loading) return <Screen><SkeletonList /></Screen>;

  return (
    <Screen onRefresh={refetch} refreshing={loading}>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <SectionTitle>Resumen de gastos</SectionTitle>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Incluye órdenes aprobadas y recibidas (gasto comprometido).</Text>
        </View>
        <TouchableOpacity
          onPress={() => onOpenReporte?.()}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: colors.accent,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.md,
          }}
        >
          <Text style={{ fontSize: 15 }}>📊</Text>
          <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12 }}>Reporte de Compras</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
        <Quick label="HOY" value={spend.hoy} color={colors.brandText} />
        <Quick label="ESTA SEMANA" value={spend.semana} color={colors.accentSoftText} />
        <Quick label="ESTE MES" value={spend.mes} color={colors.successSoftText} />
      </View>

      {/* Filtros */}
      <Card>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Agrupar por</Text>
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
          {([['dia', 'Diario'], ['semana', 'Semanal'], ['mes', 'Mensual']] as const).map(([k, lbl]) => {
            const on = period === k;
            return (
              <TouchableOpacity key={k} onPress={() => setPeriod(k)} style={{ flex: 1, alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingVertical: spacing.xs }}>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Categoría</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
          {[{ key: '', label: 'Todas', icon: '🗂️' }, ...CATEGORIES].map((c) => {
            const on = catFilter === c.key;
            return (
              <TouchableOpacity key={c.key || 'all'} onPress={() => setCatFilter(c.key)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                <Text style={{ fontSize: 12 }}>{c.icon}</Text>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>{c.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Empresa</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {[{ id: '', name: 'Todas' }, ...generalCompanies(companies)].map((c) => {
            const on = companyFilter === c.id;
            return (
              <TouchableOpacity key={c.id || 'all'} onPress={() => setCompanyFilter(c.id)} style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>{c.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      {/* Total del filtro — banda de marca */}
      <View style={{ backgroundColor: colors.brand, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ color: colors.brandContrast, opacity: 0.85, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 }}>TOTAL FILTRADO</Text>
          <Text style={{ color: colors.brandContrast, fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>{usd(spend.total)}</Text>
        </View>
        <Text style={{ color: colors.brandContrast, opacity: 0.75, fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] as any }}>{spend.count} orden(es) · promedio {usd(spend.count ? spend.total / spend.count : 0)}</Text>
      </View>

      {/* Serie por período */}
      <SectionTitle>Gasto por {period === 'dia' ? 'día' : period === 'semana' ? 'semana' : 'mes'}</SectionTitle>
      {spend.seriesArr.length === 0 ? (
        <EmptyState title="Sin gasto registrado" subtitle="Aprueba órdenes de compra para ver el gasto aquí." />
      ) : (
        <Card>
          {spend.seriesArr.map((s, i) => (
            <View key={i} style={{ marginBottom: i === spend.seriesArr.length - 1 ? 0 : spacing.sm }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{s.label}</Text>
                <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>{usd(s.total)}</Text>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                <View style={{ width: `${(s.total / maxSeries) * 100}%`, height: 8, backgroundColor: colors.brand }} />
              </View>
            </View>
          ))}
        </Card>
      )}

      {/* Ranking por empresa */}
      {spend.companyArr.length > 0 ? (
        <>
          <SectionTitle>Qué empresa genera más gasto</SectionTitle>
          <Card>
            {spend.companyArr.map((c, i) => (
              <View key={c.id} style={{ marginBottom: i === spend.companyArr.length - 1 ? 0 : spacing.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{i + 1}. {c.name}</Text>
                  <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>{usd(c.total)}</Text>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                  <View style={{ width: `${(c.total / maxCompany) * 100}%`, height: 8, backgroundColor: colors.success }} />
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {/* Ranking por categoría */}
      {spend.catArr.length > 0 ? (
        <>
          <SectionTitle>Gasto por categoría</SectionTitle>
          <Card>
            {spend.catArr.map((c, i) => (
              <View key={c.key} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.text, fontSize: 13 }}>{c.icon} {c.label}</Text>
                <Text style={{ color: colors.brandText, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] as any }}>{usd(c.total)}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

// ── Mangueras por aprobar ────────────────────────────────────────────────────
// Espejo de aprobación del módulo Mangueras (Taller) DENTRO de Compras: el
// gerente aprueba aquí los pagos pendientes sin entrar al otro módulo. La
// manguera se sigue creando en su módulo; acá SOLO se envía a autorización y se
// aprueba el pago. Réplica del flujo de `ManguerasScreen.tsx`.
const HOSE_INSTALL: Record<string, { label: string; tone: Tone }> = {
  en_proceso: { label: '🟡 En proceso', tone: 'warning' },
  instalada: { label: '🟢 Instalada', tone: 'success' },
};
const HOSE_PAYMENT: Record<string, { label: string; tone: Tone }> = {
  pendiente: { label: '⏳ Pendiente', tone: 'warning' },
  en_proceso_autorizacion: { label: '📤 Pendiente por autorización', tone: 'info' },
  pagado: { label: '✅ Pagado', tone: 'success' },
};

function ManguerasAprobarTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const { session, appRole, role } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  // ALMACENISTA (Diana): solo aprueba marcando "Autorizado bajo orden del Gerente General".
  const esAlmacenista = /almacen/i.test(appRole?.name ?? '');
  // ⭐ El ADMIN también VE la casilla (27-sep-2026: admin = acceso a todo), pero
  //    para él es OPCIONAL: la obligatoriedad es la regla de la almacenista.
  const veOrdenGG = esAlmacenista || role === 'admin';
  const [ordenGG, setOrdenGG] = useState(false);
  const { data: hoses, loading, refetch } = useTable<HoseService>('hose_services', { orderBy: 'created_at', ascending: false, realtimeFrom: 'hose_services' });
  // Empresa a cobrar: LISTA PROPIA de mangueras (hose_empresas), no el catálogo companies.
  const { data: hoseEmpresas } = useTable<HoseEmpresa>('hose_empresas', { orderBy: 'name' });
  const { data: encargados } = useTable<Encargado>('encargados', { orderBy: 'name' });
  const { data: machinery } = useTable<{ id: string; code: string; serial: string | null; plate: string | null }>('machinery', { select: 'id, code, serial, plate', orderBy: 'code' });

  const empresaName = (id: string | null) => (id ? hoseEmpresas.find((e) => e.id === id)?.name ?? '—' : '—');
  const encargadoName = (id: string | null) => (id ? encargados.find((e) => e.id === id)?.name ?? '—' : '—');
  const machineLabel = (id: string | null) => {
    if (!id) return '—';
    const m = machinery.find((x) => x.id === id);
    if (!m) return '—';
    return [m.code, m.serial ? `Serial ${m.serial}` : '', m.plate ? `Placa ${m.plate}` : ''].filter(Boolean).join(' · ');
  };

  const [busy, setBusy] = useState<string | null>(null);
  // Selección para APROBAR EN LOTE (solo mangueras INSTALADAS se pueden pagar).
  const [selMang, setSelMang] = useState<Set<string>>(new Set());
  const toggleSelMang = (id: string) => setSelMang((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const pendientes = useMemo(
    () => hoses
      .filter((h) => h.payment_status === 'pendiente' || h.payment_status === 'en_proceso_autorizacion')
      .sort((a, b) => cmpText(a.code, b.code)),
    [hoses],
  );

  const enviarAutorizacion = async (h: HoseService) => {
    const ok = await confirm({ title: 'Enviar a autorización', message: `¿Enviar la manguera ${h.code} a autorización de pago?`, confirmText: 'Enviar' });
    if (!ok) return;
    setBusy(h.id + '-auth');
    const { error } = await supabase.from('hose_services').update({ payment_status: 'en_proceso_autorizacion' }).eq('id', h.id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success('Enviada a autorización.');
    refetch();
  };

  const aprobarPago = async (h: HoseService) => {
    // No se puede pagar una manguera que aún no está instalada (evita pagar un
    // trabajo que nunca se llegó a hacer). El botón se deshabilita en ese caso,
    // pero se valida también aquí por si el estado cambió justo antes de pulsar.
    if (h.install_status !== 'instalada') {
      return toast.error('No se puede pagar una manguera que no está instalada.');
    }
    if (esAlmacenista && !ordenGG) {
      return toast.error('Marca "Autorizado bajo orden del Gerente General" para poder aprobar.');
    }
    const ok = await confirm({ title: 'Aprobar pago', message: `¿Aprobar el pago de la manguera ${h.code} por ${usd(h.cost_usd)}?`, confirmText: 'Aprobar' });
    if (!ok) return;
    setBusy(h.id + '-approve');
    const { error } = await supabase.from('hose_services').update({
      payment_status: 'pagado',
      approved_by: session?.user?.id ?? null,
      approved_at: nowISO(),
      // La marca viaja si la casilla está marcada (a la almacenista se la exige
      // la validación de arriba; el admin la marca cuando aplica).
      ...(ordenGG ? { orden_gg: true } : {}),
    }).eq('id', h.id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success('Pago aprobado.');
    refetch();
  };

  // APROBACIÓN EN LOTE: el gerente marca (☑) varias mangueras y aprueba el pago de
  // todas de un click. Solo las INSTALADAS son pagables; las no instaladas se avisan
  // y se saltan (no se puede pagar un trabajo que no se hizo).
  const aprobarLote = async () => {
    const sel = pendientes.filter((h) => selMang.has(h.id));
    const pagables = sel.filter((h) => h.install_status === 'instalada');
    const noInst = sel.length - pagables.length;
    if (!pagables.length) return toast.error('Marca (☑) mangueras INSTALADAS para aprobar el pago en lote.');
    if (esAlmacenista && !ordenGG) return toast.error('Marca "Autorizado bajo orden del Gerente General" para poder aprobar.');
    const ok = await confirm({ title: 'Aprobar pago en lote', message: `¿Aprobar el pago de ${pagables.length} manguera(s)?` + (noInst ? `\n\n${noInst} no está(n) instalada(s) y se omitirá(n).` : ''), confirmText: `Aprobar ${pagables.length}` });
    if (!ok) return;
    setBusy('lote');
    const { error } = await supabase.from('hose_services').update({
      payment_status: 'pagado',
      approved_by: session?.user?.id ?? null,
      approved_at: nowISO(),
      ...(ordenGG ? { orden_gg: true } : {}),
    }).in('id', pagables.map((h) => h.id));
    setBusy(null);
    if (error) return toast.error(error.message);
    setSelMang(new Set());
    toast.success(`${pagables.length} pago(s) aprobados en lote.`);
    refetch();
  };

  // 🗑️ Eliminar una manguera que AÚN NO fue aprobada/pagada. Borra primero su cuenta
  // ligada NO pagada (el FK es `on delete set null` → si no, quedaría huérfana).
  const eliminarManguera = async (h: HoseService) => {
    if (h.payment_status === 'pagado') { toast.error('No se puede eliminar: ya fue aprobada/pagada.'); return; }
    const ok = await confirm({ title: 'Eliminar manguera', message: `¿Eliminar la manguera ${h.code}? Se borrará también su cuenta pendiente asociada. No se puede deshacer.`, confirmText: 'Eliminar', danger: true });
    if (!ok) return;
    setBusy(h.id + '-del');
    await supabase.from('cuentas').delete().eq('hose_service_id', h.id).neq('estado', 'pagada');
    const { error } = await supabase.from('hose_services').delete().eq('id', h.id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success('Manguera eliminada.');
    refetch();
  };

  if (loading) return <Screen><Loading /></Screen>;

  return (
    <Screen onRefresh={refetch} refreshing={loading}>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionTitle>🔧 Mangueras por aprobar</SectionTitle>
        <View style={{ backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start' }}>
          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>{pendientes.length} pendiente(s)</Text>
        </View>
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Las mangueras se crean en su módulo (Taller). Aquí el gerente aprueba los pagos pendientes. Marca (☑) varias y usa "Aprobar pago en lote".</Text>

      {/* ALMACENISTA: check obligatorio para poder aprobar (single o lote).
          ADMIN: la misma casilla, pero opcional (27-sep-2026). */}
      {veOrdenGG ? (
        <TouchableOpacity onPress={() => setOrdenGG((v) => !v)} activeOpacity={0.7} style={{ marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: ordenGG ? colors.success : colors.border, borderRadius: radius.md, padding: spacing.sm }}>
            <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: ordenGG ? colors.success : colors.border, backgroundColor: ordenGG ? colors.success : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {ordenGG ? <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>Autorizado bajo orden del Gerente General</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{esAlmacenista ? 'Debes marcar esta casilla para poder aprobar. Sale en el PDF de autorización con la firma del Gerente General.' : 'Opcional: márcala si esta aprobación viene por orden del Gerente General. Sale en el PDF de autorización con su firma.'}</Text>
            </View>
          </View>
        </TouchableOpacity>
      ) : null}

      {/* APROBACIÓN EN LOTE: aparece cuando hay ≥1 manguera INSTALADA marcada. */}
      {canWrite && (() => {
        const nPag = pendientes.filter((h) => selMang.has(h.id) && h.install_status === 'instalada').length;
        if (!nPag) return null;
        return (
          <TouchableOpacity onPress={aprobarLote} disabled={busy === 'lote'} style={{ backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', marginBottom: spacing.sm, opacity: busy === 'lote' ? 0.6 : 1 }}>
            <Text style={{ color: colors.successSoftText, fontWeight: '900', fontSize: 14 }}>✅ Aprobar pago en lote ({nPag})</Text>
          </TouchableOpacity>
        );
      })()}

      {pendientes.length === 0 ? (
        <EmptyState title="Sin mangueras por aprobar" subtitle="No hay pagos de mangueras pendientes de autorización." />
      ) : pendientes.map((h) => {
        const inst = HOSE_INSTALL[h.install_status] ?? HOSE_INSTALL.en_proceso;
        const pay = HOSE_PAYMENT[h.payment_status] ?? HOSE_PAYMENT.pendiente;
        const puedePagar = h.install_status === 'instalada';
        const mSel = selMang.has(h.id);
        return (
          <View key={h.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs }}>
            {canWrite ? (
              <TouchableOpacity onPress={() => toggleSelMang(h.id)} style={{ paddingTop: spacing.md }}>
                <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: mSel ? colors.brand : colors.border, backgroundColor: mSel ? colors.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {mSel ? <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                </View>
              </TouchableOpacity>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
          <ExpandableCard
            key={h.id}
            summary={
              <View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                  <Text style={{ fontWeight: '800', fontSize: 15, color: colors.brandText, flex: 1 }} numberOfLines={1}>🔧 {h.code}</Text>
                  <Text style={{ color: colors.brandText, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>{usd(h.cost_usd)}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4, flexWrap: 'wrap' }}>
                  <Pill label={inst.label} {...toneSoft(colors, inst.tone)} />
                  <Pill label={pay.label} {...toneSoft(colors, pay.tone)} />
                </View>
              </View>
            }
            detail={
              <>
                <Text style={{ color: colors.muted, fontSize: 13 }}>Máquina: {h.is_external ? `🏭 ${h.external_client || 'Externa'} (externa)` : machineLabel(h.machinery_id)}</Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>Empresa a cobrar: {empresaName(h.hose_empresa_id)}</Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>Encargado: {encargadoName(h.encargado_id)}</Text>
                {h.description ? <Text style={{ color: colors.muted, fontSize: 13 }}>Trabajo: {h.description}</Text> : null}
                <Text style={{ color: colors.brandText, fontSize: 14, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] as any }}>Costo: {usd(h.cost_usd)}</Text>
                {canWrite ? (
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
                    {h.payment_status === 'pendiente' ? (
                      <TouchableOpacity disabled={busy === h.id + '-auth'} onPress={() => enviarAutorizacion(h)} style={{ flexGrow: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: busy === h.id + '-auth' ? 0.6 : 1 }}>
                        <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>📤 Enviar a autorización</Text>
                      </TouchableOpacity>
                    ) : null}
                    {puedePagar ? (
                      <TouchableOpacity disabled={busy === h.id + '-approve'} onPress={() => aprobarPago(h)} style={{ flexGrow: 1, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: busy === h.id + '-approve' ? 0.6 : 1 }}>
                        <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 13 }}>✅ Aprobar pago</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={{ flexGrow: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: 0.6 }}>
                        <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 13 }}>✅ Aprobar pago</Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>Debe estar instalada para poder pagar</Text>
                      </View>
                    )}
                    {/* Eliminar: solo mientras NO haya sido aprobada/pagada. */}
                    {h.payment_status !== 'pagado' ? (
                      <TouchableOpacity disabled={busy === h.id + '-del'} onPress={() => eliminarManguera(h)} style={{ flexGrow: 1, backgroundColor: colors.dangerSoftBg, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: busy === h.id + '-del' ? 0.6 : 1 }}>
                        <Text style={{ color: colors.dangerSoftText, fontWeight: '800', fontSize: 13 }}>🗑️ Eliminar</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </>
            }
          />
            </View>
          </View>
        );
      })}
      <View style={{ height: spacing.xl }} />
    </Screen>
  );
}

// ── Contenedor con sub-pestañas ──────────────────────────────────────────────
// 🧾 Órdenes OCULTA (29-oct-2026, a pedido: «oculta órdenes»). Repetía lo del
// requerimiento y Por pagar: la base genera una orden por requerimiento y la app no
// crea ninguna a mano. Solo se esconde la pestaña: la tabla purchase_orders, su
// sincronización, el Resumen de gasto y el enlace de las cuentas siguen igual.
// Para volver a mostrarla, poner true.
const MOSTRAR_ORDENES = false;
const MOSTRAR_COBROS_SERVICIO = false;

export default function ComprasScreen() {
  const { colors } = useTheme();
  const { moduleLevel, fullName, session, role } = useAuth();
  // El aprobador designado ve Compras y Por pagar aunque no tenga el módulo: lo
  // decide la base por su cuenta (30-oct-2026), no su nombre.
  const permisosAprobCompras = usePermisosAprobacion(session?.user?.id);
  const esLozada = permisosAprobCompras.puedeAprobar;
  const canWrite = levelMeets(moduleLevel('compras'), 'escritura') || esLozada;

  // Cuentas por pagar / por cobrar viven ACÁ dentro (pedido del cliente,
  // 17-ago-2026: "en compras estén las cuentas por cobrar y cuentas por pagar"),
  // pero con permiso PROPIO: las políticas RLS de `cuentas` consultan
  // `cuentas_nivel()`, así que abrirlas con el permiso de compras solo lograría
  // que las pestañas salieran vacías. Sin el permiso, ni se muestran.
  const veCuentas = levelMeets(moduleLevel('cuentas'), 'lectura') || esLozada;
  const cuentasWrite = levelMeets(moduleLevel('cuentas'), 'escritura') || esLozada;

  const TABS = [
    { key: 'solicitudes', label: 'Solicitudes', icon: '📥' },
    { key: 'requerimiento', label: 'Requerimiento', icon: '📝' },
    { key: 'directas', label: 'Compras de Contado / Urgentes', icon: '⚡' },
    { key: 'servicios', label: 'Servicios y Mano de Obra', icon: '🧰' },
    { key: 'aires', label: 'Aires Acondicionados', icon: '❄️' },
    ...(MOSTRAR_ORDENES ? [{ key: 'ordenes', label: 'Órdenes', icon: '🧾' }] : []),
    { key: 'proveedores', label: 'Proveedores', icon: '🏭' },
    { key: 'resumen', label: 'Resumen', icon: '📊' },
    { key: 'mangueras', label: 'Mangueras', icon: '🔧' },
    ...(veCuentas ? CUENTAS_TABS : []),
    // 💵 Se oculta como pestaña separada en Compras porque las CxC de servicio
    // ahora se consultan, tildan y cobran directo dentro de Reportes → 💰 Consolidado.
    ...(veCuentas && MOSTRAR_COBROS_SERVICIO ? [{ key: 'cobros_servicio', label: 'Cobros de servicio', icon: '💵' }] : []),
    { key: 'historico', label: 'Histórico', icon: '📜' },
  ];
  const [active, setActive] = useState('solicitudes');
  const [modalReporte, setModalReporte] = useState(false);
  const [modalInteligenciaFlota, setModalInteligenciaFlota] = useState(false);
  const { width: viewportW } = useWindowDimensions();
  const isPhone = viewportW < 768;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            paddingHorizontal: isPhone ? 6 : spacing.sm,
            paddingVertical: isPhone ? 4 : spacing.sm,
            gap: isPhone ? 4 : spacing.sm,
            width: '100%',
            maxWidth: '100%',
          }}
        >
          {TABS.map((t) => {
            const on = t.key === active;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setActive(t.key)}
                activeOpacity={0.7}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: isPhone ? 3 : 6,
                  paddingHorizontal: isPhone ? 7 : spacing.md,
                  paddingVertical: isPhone ? 3 : spacing.sm,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: on ? colors.brand : colors.border,
                  backgroundColor: on ? colors.brand : colors.surfaceAlt,
                  maxWidth: '100%',
                }}
              >
                <Text style={{ fontSize: isPhone ? 11.5 : 15 }}>{t.icon}</Text>
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: isPhone ? 10.5 : 13 }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            onPress={() => setModalReporte(true)}
            activeOpacity={0.7}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: isPhone ? 3 : 6,
              paddingHorizontal: isPhone ? 8 : spacing.md,
              paddingVertical: isPhone ? 3 : spacing.sm,
              borderRadius: radius.pill,
              backgroundColor: colors.accent,
              maxWidth: '100%',
            }}
          >
            <Text style={{ fontSize: isPhone ? 11.5 : 15 }}>📊</Text>
            <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: isPhone ? 10.5 : 13 }}>Reporte de Compras</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setModalInteligenciaFlota(true)}
            activeOpacity={0.7}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: isPhone ? 3 : 6,
              paddingHorizontal: isPhone ? 8 : spacing.md,
              paddingVertical: isPhone ? 3 : spacing.sm,
              borderRadius: radius.pill,
              backgroundColor: colors.brand,
              maxWidth: '100%',
            }}
          >
            <Text style={{ fontSize: isPhone ? 11.5 : 15 }}>🚜</Text>
            <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: isPhone ? 10.5 : 13 }}>Gasto por Máquina y Marcas</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={{ flex: 1 }}>
        {active === 'por_pagar' || active === 'por_cobrar' ? (
          // `key` fuerza remontar al cambiar de tipo: cada uno arranca con su
          // propio buscador y formulario limpios.
          <CuentasTab key={active} tipo={active} canWrite={cuentasWrite} />
        ) : active === 'cobros_servicio' ? (
          <CobrosServicioTab canWrite={cuentasWrite} />
        ) : active === 'historico' ? (
          <HistoricoComprasTab />
        ) : active === 'solicitudes' ? (
          <SolicitudesCompraTab canWrite={canWrite} />
        ) : active === 'requerimiento' ? (
          <RequerimientoTab canWrite={canWrite} />
        ) : active === 'directas' ? (
          <ComprasDirectasTab canWrite={canWrite} />
        ) : active === 'servicios' ? (
          <ServiciosTab
            canWrite={canWrite}
            onGoToAires={() => setActive('aires')}
            onOpenInteligenciaFlota={() => setModalInteligenciaFlota(true)}
          />
        ) : active === 'aires' ? (
          <AiresAcondicionadosTab canWrite={canWrite} />
        ) : active === 'ordenes' ? (
          <OrdenesTab canWrite={canWrite} />
        ) : active === 'resumen' ? (
          <ResumenTab onOpenReporte={() => setModalReporte(true)} />
        ) : active === 'mangueras' ? (
          <ManguerasAprobarTab canWrite={canWrite} />
        ) : (
          <ProveedoresTab canWrite={canWrite} />
        )}
      </View>
      {modalReporte ? <ReporteComprasModal visible={modalReporte} onClose={() => setModalReporte(false)} /> : null}
      {modalInteligenciaFlota ? <InteligenciaFlotaModal visible={modalInteligenciaFlota} onClose={() => setModalInteligenciaFlota(false)} /> : null}
    </View>
  );
}
