import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, Loading, Badge } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import {
  avisoRecalcular, cambiaElRango, hayCambios, limpioNombre, validarPeriodo,
} from '../lib/periodoNomina';
import { supabase, selectAllRows } from '../lib/supabase';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { exportPagoPersonalXlsx } from '../lib/staffXlsx';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { onlyDecimal, norm, cmpText } from '../lib/text';
import { pasaFiltroEstado, esDesincorporado, EstadoFiltro } from '../lib/staffPayEstado';
import { grupoApartado, GrupoApartado, GrupoApartadoConfig, DEFAULT_GRUPOS_APARTADOS } from '../lib/nominaGrupos';
import { leerGruposApartados } from '../lib/nominaGruposStorage';
import { mapaDepartamentos, SIN_DEPARTAMENTO } from '../lib/nominaDepartamentos';
import { levelMeets } from '../lib/permissions';
import { caracasParts } from '../lib/jornada';
import { useBcvRate, bsFromUsd, usdFromBs, fmtBs, setManualBcvRate } from '../lib/bcv';
import {
  resolverTasaPeriodo,
  validarTasaManual,
  calcularVesDesdeUsd,
  fmtMontoVes,
  fmtTasaCambio,
} from '../lib/nominaBimonetario';
import { Company, Employee, StaffPayFolder, StaffPayPeriod, StaffPayItem, StaffPayPayment, StaffPayLine } from '../types/database';
import {
  COLORES_CARPETA,
  FiltroVistaCarpetas,
  agruparPeriodosPorCarpetas,
  limpioNombreCarpeta,
  ordenarCarpetasActivas,
  reordenarListaPeriodos,
  sumarPeriodosCarpeta,
  validarNombreCarpeta,
} from '../lib/nominaCarpetas';
import { useTable } from '../hooks/useTable';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { TabuladorCargos } from '../components/TabuladorCargos';
import { PagoPorPersona } from '../components/PagoPorPersona';
import { CartaBancoTerceroModal } from '../components/CartaBancoTerceroModal';
import {
  MapaCartasBancoTercero,
  extraerMapaCartasDeEmpresas,
  estadoCartaBancoTercero,
} from '../lib/cartaBancoTercero';
import { leerMapaCartasBancoTercero } from '../lib/cartaBancoTerceroStorage';
import {
  CriterioFiltroFamilia,
  FiltroCargaFamiliar,
  FiltroHijos,
  MapaCargaFamiliar,
  contarResumenCargaFamiliar,
  cumpleFiltroCargaFamiliarEHijos,
  etiquetaFiltroCargaFamiliar,
  extraerMapaCargaFamiliarDeEmpresas,
  hayFiltroFamiliaActivo,
  leerCargaFamiliarEmpleado,
  resumenConteoCargaFamiliar,
} from '../lib/empleadosCargaFamiliar';
import { leerMapaCargaFamiliar } from '../lib/empleadosCargaFamiliarStorage';
import {
  armarRecibosLotePagoPersonal,
  filtrarRecibosImprimibles,
  type ItemReciboPagoPersonal,
  type RecibosPorHoja,
} from '../lib/nominaRecibosLote';
import {
  COLUMNAS_PAGO_COMPLETO,
  COLUMNAS_PAGO_SOLO_TOTAL_PCT,
  EMPRESAS_MEMBRETE_PAGO,
  OPCIONES_REPORTE_PAGO_DEFAULT,
  SIN_EMPRESA_NOMINA,
  construirReportePagoPersonalPdf,
  contarEmpresasNominaDisponibles,
  filtrarItemsPorEmpresasNomina,
  nombreEmpresaNominaDe,
  type EmpresaMembretePago,
} from '../lib/pagoPersonalReportePdf';
import {
  construirGruposConsolidadoNomina,
  construirReporteConsolidadoEmpresasPdf,
  type CriterioAgrupacionConsolidado,
  type ModoConsolidadoEmpresas,
  type OrdenConsolidadoEmpresas,
} from '../lib/pagoPersonalConsolidadoPdf';
import {
  construirReporteConsolidadoNominasPdf,
  filtrarPeriodosParaConsolidado,
  type ModoConsolidadoNominas,
  type OrdenConsolidadoNominas,
} from '../lib/pagoPersonalNominasConsolidadoPdf';
import {
  CSS_DISTRIBUCION_GT_LIC,
  EMPRESAS_DISTRIBUCION_META,
  MAPA_DISTRIBUCION_VACIO,
  ORDEN_EMPRESAS_DISTRIBUCION,
  agruparPorDistribucionGtLic,
  claveNombrePersona,
  construirPdfCombinadoGtLic,
  extraerMapaDistribucionDeEmpresas,
  renderBloqueDistribucionGtLic,
  resolverEmpresaDistribucion,
  type EmpresaDistribucionAsignable,
  type EmpresaDistribucionKey,
  type ItemConPeriodoDistribucion,
  type MapaDistribucionGtLic,
} from '../lib/nominaDistribucionEmpresas';
import {
  guardarMapaDistribucionGtLic,
  leerMapaDistribucionGtLic,
} from '../lib/nominaDistribucionEmpresasStorage';
import {
  extraerCatalogoInactivos,
  filtrarCatalogoInactivos,
  nombreCompletoInactivo,
  resumirApartadoInactivos,
  type EmpleadoInactivoCatalogo,
} from '../lib/nominaApartadoInactivos';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { PAGO_STATUS_META } from '../lib/statusMeta';
// 📎 Soportes del pago de cada persona (19-oct-2026): factura/comprobante por
//    persona dentro del período. No tocan montos y se pueden subir aun PAGADO.
import { listarSoportesPeriodo, agruparSoportes, type SoportePago } from '../lib/nominaSoportes';
import { SoportesPagoBox } from '../components/SoportesPagoBox';
import { leerNumero } from '../lib/numeros';
import {
  devengadoBaseOf,
  devengadoTotalOf,
  totalRenglonOf,
  sumarLineasNomina,
  horasExtrasEfectivas,
  redondearTarifaNomina,
  calcularTarifaProrrateada,
  extraerTotalExactoNomina,
  inyectarTotalExactoEnNota,
  notaSinTotalExacto,
  extraerQuincenaFijaNomina,
  inyectarQuincenaFijaEnNota,
  quitarQuincenaFijaDeNota,
  notaVisibleNomina,
  armarNotaNomina,
  sugerirPrecioQuincenaNomina,
  precioHoraExtraOf,
  montoHorasExtrasOf,
  horasInicialesEditor,
  esHorasAutoSinTocar,
  desgloseBaseTexto,
  desgloseDevengadoTexto,
  escHtmlNomina,
  textosInicialesLineasNomina,
  valorCampoLineaNomina,
  editarMontoLineaNomina,
  agregarLineaMontoNomina,
  quitarLineaMontoNomina,
  normalizarLineasParaGuardar,
  type StatusPeriodoNomina,
} from '../lib/horasExtrasNomina';

// ── Formato / utilidades ──────────────────────────────────────────────────────
const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const usd = (n: number) => `$${round2(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const parseNum = (t: string): number => leerNumero(t);
const sumLines = (l: StaffPayLine[]) => sumarLineasNomina(l);
const fmtDMY = (iso?: string | null) => { const [y, m, d] = String(iso || '').split('-'); return y && m && d ? `${d}/${m}/${y}` : (iso || '—'); };
/** Fecha y hora de un timestamp, en hora de acá. Para el «editado por X el …». */
const fmtFechaHora = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} a las ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function toISO(d: Date): string { return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`; }
function todayISO(): string { return caracasParts(new Date()).iso; }
function addDaysISO(iso: string, n: number): string { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return toISO(d); }
/** Domingo→sábado que contiene la fecha. */
function weekRange(iso: string): { from: string; to: string } {
  const d = new Date(iso + 'T12:00:00'); const from = addDaysISO(iso, -d.getDay()); return { from, to: addDaysISO(from, 6) };
}
/** Inicio de semana (domingo) de una fecha — clave para contar semanas trabajadas. */
const weekKey = (iso: string) => weekRange(iso).from;
/** Quincena (1–15 / 16–fin de mes) que contiene la fecha. */
function quincenaRange(iso: string): { from: string; to: string } {
  const [y, m, d] = iso.split('-').map(Number);
  if (d <= 15) return { from: `${y}-${`${m}`.padStart(2, '0')}-01`, to: `${y}-${`${m}`.padStart(2, '0')}-15` };
  const last = new Date(y, m, 0).getDate();
  return { from: `${y}-${`${m}`.padStart(2, '0')}-16`, to: `${y}-${`${m}`.padStart(2, '0')}-${last}` };
}
function rangeFor(type: StaffPayPeriod['period_type'], ref: string): { from: string; to: string } {
  if (type === 'dia') return { from: ref, to: ref };
  if (type === 'semana') return weekRange(ref);
  return quincenaRange(ref);
}

const TYPE_LABEL: Record<string, string> = { dia: 'Día', semana: 'Semana', quincena: 'Quincena' };
const MODE_LABEL: Record<string, string> = { hora: 'Por hora', dia: 'Por día', semana: 'Por semana' };
const UNIT: Record<string, string> = { hora: 'h', dia: 'd', semana: 'sem' };
const METODOS = ['efectivo', 'pago móvil', 'transferencia', 'otro'];
// El personal se paga SIEMPRE por la organización dueña (SOS LA GUAIRA), no por los
// contratistas. Por eso los períodos no se scopean por empresa: se carga a TODO el
// personal activo y se rotula como SOS LA GUAIRA.
const EMPLEADOR = 'SOS LA GUAIRA';

type Mode = StaffPayPeriod['mode'];
// TODO el personal activo se precarga en CUALQUIER modo (incluido "Por día").
// Los operadores traen sus jornadas de día/noche solas; al resto se le ajusta a mano.
const esOperador = (cargo?: string | null) => norm(cargo ?? '').includes('operador');
const soloOperadoresSi = (_mode: Mode) => false;
const qtyOf = (it: StaffPayItem, mode: Mode) => Number(mode === 'hora' ? it.horas : mode === 'semana' ? it.semanas : it.dias) || 0;
const priceOf = (it: StaffPayItem, mode: Mode) => Number(mode === 'hora' ? it.precio_hora : mode === 'semana' ? it.precio_semana : it.precio_dia) || 0;
// Jornadas de NOCHE y su precio (solo aplica al modo "Por día").
const nightQty = (it: StaffPayItem) => Number(it.dias_noche) || 0;
const nightPrice = (it: StaffPayItem) => Number(it.precio_noche) || 0;
// Devengado: suma la modalidad base (día+noche / semana / hora) MÁS las horas extras
// cargadas en "Por día" o "Por semana" (`horas × precio_hora`), respetando períodos cerrados.
const devengadoOf = (it: StaffPayItem, mode: Mode, status: StatusPeriodoNomina = 'borrador') =>
  devengadoTotalOf(it, mode, status);
const totalOf = (it: StaffPayItem, mode: Mode, status: StatusPeriodoNomina = 'borrador') =>
  totalRenglonOf(it, mode, status);
// Desglose legible del devengado: incluye ☀️ día, 🌙 noche y ⏱️ horas extras cuando aplican.
const devDesc = (it: StaffPayItem, mode: Mode, status: StatusPeriodoNomina = 'borrador'): string =>
  desgloseDevengadoTexto(it, mode, usd, status);

// Agregación de jornadas por cédula: DÍA/NOCHE separadas (validadas y todas), horas y semanas.
type AutoAgg = { diaV: number; nocheV: number; diaAll: number; nocheAll: number; horasV: number; horasAll: number; val: number; pend: number; weeksV: Set<string>; weeksAll: Set<string> };

export default function PagoPersonalScreen() {
  const { colors } = useTheme();
  const { session, role, moduleLevel, fullName } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  // Puede generar pagos / editar precios = tiene ESCRITURA o FULL en el módulo Nómina.
  // (Antes se calculaba con el rol base: un usuario con FULL CONTROL en Nómina pero rol
  //  base "analista" quedaba bloqueado y no le salía el botón "Generar pago".)
  const puedeTarifa = levelMeets(moduleLevel('nomina'), 'escritura');
  /**
   * CAMBIARLE LAS FECHAS A UN PERÍODO YA CREADO (12-sep-2026).
   *
   * Pedido del cliente: «después de que creo un período no lo puedo editar, es
   * decir cambiarle las fechas… que los que tengan permiso full o admin sí
   * puedan». Por eso pide FULL y no escritura: mover el rango cambia lo que se
   * le va a pagar a todo el mundo, y quien genera un pago no es necesariamente
   * quien puede redefinir el período. Un admin lo tiene por su rol.
   */
  const puedeEditarPeriodo = levelMeets(moduleLevel('nomina'), 'full');
  const { rate: bcvRate, date: bcvDate, source: bcvSource, loading: bcvLoading, refresh: refreshBcv } = useBcvRate();
  const [manualRateOpen, setManualRateOpen] = useState(false);
  const [manualRateInput, setManualRateInput] = useState('');
  const [periodRateOpen, setPeriodRateOpen] = useState(false);
  const [periodRateInput, setPeriodRateInput] = useState('');
  const [cRate, setCRate] = useState('');

  // Tasa efectiva de un período: primero su `exchange_rate` propio, y si no tiene, la tasa BCV/manual del día.
  const tasaDePeriodo = useCallback(
    (p?: StaffPayPeriod | null) => resolverTasaPeriodo(p?.exchange_rate, bcvRate),
    [bcvRate],
  );
  // Bs equivalente de un monto en US$ (o '' si no hay tasa).
  const bsTxt = (usdAmount: number, overrideRate?: number | null) => {
    const r = overrideRate && overrideRate > 0 ? overrideRate : bcvRate;
    return r ? fmtBs(bsFromUsd(usdAmount, r)) : '';
  };
  // Texto de la tasa vigente: "Tasa BCV: Bs 45,20/US$ · 03/08/2026 · BCV" (o "manual").
  const bcvInfoTxt = bcvRate
    ? `Tasa del día: ${fmtBs(bcvRate)}/US$ · ${fmtDMY(bcvDate)} · ${bcvSource === 'manual' ? 'manual' : 'BCV'}`
    : (bcvLoading ? 'Cargando tasa BCV…' : 'Sin tasa BCV (puedes fijarla manual)');
  const onRefreshBcv = async () => {
    try { await refreshBcv(); toast.success('Tasa BCV actualizada.'); }
    catch { toast.error('No se pudo actualizar la tasa del BCV. Puedes ingresarla manualmente.'); }
  };
  const guardarTasaManualDia = async () => {
    const val = validarTasaManual(manualRateInput);
    if (!val.ok || !val.tasa) {
      toast.error(val.error || 'Ingresa una tasa válida.');
      return;
    }
    try {
      await setManualBcvRate(val.tasa);
      setManualRateOpen(false);
      setManualRateInput('');
      toast.success(`Tasa del día fijada en ${fmtTasaCambio(val.tasa)}/US$`);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo guardar la tasa manual.');
    }
  };

  const { data: periods, loading, refetch } = useTable<StaffPayPeriod>('staff_pay_periods', { orderBy: 'created_at', ascending: false });
  const { data: folders, refetch: refetchFolders } = useTable<StaffPayFolder>('staff_pay_folders', { orderBy: 'created_at', ascending: false });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: payrollCompanies } = useTable<{ id: string; name: string; active?: boolean }>('payroll_companies', { orderBy: 'name' });
  // Sin empresa (id null) = personal de la organización → se rotula SOS LA GUAIRA.
  const companyName = (id: string | null) => (id ? companies.find((c) => c.id === id)?.name ?? 'Empresa' : EMPLEADOR);

  // TABULADOR: de aquí sale el DEPARTAMENTO de cada cargo. Es una tabla chica (una
  // fila por cargo, no por persona), así que traerla entera sale gratis y evita una
  // consulta por renglón. La regla de unificación vive en lib/nominaDepartamentos.
  const { data: tarifas } = useTable<{ cargo: string; departamento: string | null }>('staff_cargo_tariffs', { select: 'cargo, departamento', orderBy: 'cargo' });
  const depts = useMemo(() => mapaDepartamentos(tarifas ?? []), [tarifas]);
  const deptsSinTab = useMemo(() => mapaDepartamentos([]), []);

  // Buscador de la LISTA DE NÓMINAS (pestaña "Por período"). Con decenas de nóminas
  // cargadas, encontrar la del mes pasado era bajar a ojo por toda la lista.
  const [periodQuery, setPeriodQuery] = useState('');
  const [activeFolderTab, setActiveFolderTab] = useState<'todos' | 'sueltos' | string>('todos');
  const [selectMode, setSelectMode] = useState(false);
  const [sumMode, setSumMode] = useState(false);
  const [selectedPeriodIds, setSelectedPeriodIds] = useState<Set<string>>(new Set());
  const [sortMode, setSortMode] = useState(false);
  const [sortingBusy, setSortingBusy] = useState(false);

  // Crear / editar / archivar carpetas de períodos
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<StaffPayFolder | null>(null);
  const [fName, setFName] = useState('');
  const [fColor, setFColor] = useState<string>(COLORES_CARPETA[0].hex);
  const [savingFolder, setSavingFolder] = useState(false);
  const [archivedFoldersOpen, setArchivedFoldersOpen] = useState(false);

  // Asignar / mover períodos a carpetas
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignMode, setAssignMode] = useState<'incluir' | 'mover'>('mover');
  const [assignTargetFolder, setAssignTargetFolder] = useState<StaffPayFolder | null>(null);
  const [assignSelectedPeriodIds, setAssignSelectedPeriodIds] = useState<Set<string>>(new Set());
  const [assignQuery, setAssignQuery] = useState('');
  const [movePeriodIds, setMovePeriodIds] = useState<string[]>([]);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState<string>('');
  const [assignNewFolderOpen, setAssignNewFolderOpen] = useState(false);
  const [assignNewFolderName, setAssignNewFolderName] = useState('');
  const [assignBusy, setAssignBusy] = useState(false);
  const [selFolderPickerOpen, setSelFolderPickerOpen] = useState(false);

  // Filtro/agrupado por CARGO (el cargo está en cada empleado). Normaliza a MAYÚSCULAS.
  // CARGO de un renglón, escrito COMO LO ESCRIBE EL TABULADOR. Pasa por el mapa a
  // propósito: un "MECANICO." de la ficha y el "MECANICO" del tabulador son el
  // mismo cargo, y si se agruparan por el texto crudo el filtro los mostraría como
  // dos cargos distintos con la gente repartida entre los dos.
  const cargoOf = useCallback((cargo?: string | null) => depts.cargo(cargo), [depts]);
  // Filtro por cargo (lista desplegable con checks). Vacío = todos.
  const [cargoSel, setCargoSel] = useState<Set<string>>(new Set());
  // Empleados activos que faltan por incluir en el período (para el aviso "incluir a todos").
  const [faltantesCount, setFaltantesCount] = useState(0);
  const [cargoOpen, setCargoOpen] = useState(false);
  const toggleCargo = (d: string) => setCargoSel((prev) => { const n = new Set(prev); n.has(d) ? n.delete(d) : n.add(d); return n; });
  // Filtro por DEPARTAMENTO, con las mismas reglas que el de cargo: varios a la vez,
  // vacío = todos, y se combinan entre sí con Y (empresa Y departamento Y cargo), no con O.
  const [deptoSel, setDeptoSel] = useState<Set<string>>(new Set());
  const [deptoOpen, setDeptoOpen] = useState(false);
  const toggleDepto = (d: string) => setDeptoSel((prev) => { const n = new Set(prev); n.has(d) ? n.delete(d) : n.add(d); return n; });
  // Filtro por EMPRESA de nómina (`employees.payroll_company_id`). Vacío = todas.
  const [empresaSel, setEmpresaSel] = useState<Set<string>>(new Set());
  const [empresaOpen, setEmpresaOpen] = useState(false);
  const toggleEmpresa = (e: string) => setEmpresaSel((prev) => { const n = new Set(prev); n.has(e) ? n.delete(e) : n.add(e); return n; });
  // Configurador del Reporte PDF (empresa en encabezado, columnas visibles, % y Pagado/Saldo)
  const [reporteModalOpen, setReporteModalOpen] = useState(false);
  const [repEmpresaMembrete, setRepEmpresaMembrete] = useState<EmpresaMembretePago>(OPCIONES_REPORTE_PAGO_DEFAULT.empresaMembrete);
  const [repMostrarCargo, setRepMostrarCargo] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarCargo);
  const [repMostrarPrecio, setRepMostrarPrecio] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarPrecio);
  const [repMostrarCant, setRepMostrarCant] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarCant);
  const [repMostrarDevengado, setRepMostrarDevengado] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarDevengado);
  const [repMostrarBonos, setRepMostrarBonos] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarBonos);
  const [repMostrarDeducc, setRepMostrarDeducc] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarDeducciones);
  const [repMostrarPagadoSaldo, setRepMostrarPagadoSaldo] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarPagadoYSaldo);
  const [repMostrarPct, setRepMostrarPct] = useState<boolean>(OPCIONES_REPORTE_PAGO_DEFAULT.mostrarPorcentaje);
  const aplicarPresetColumnasReporte = (preset: typeof COLUMNAS_PAGO_SOLO_TOTAL_PCT | typeof COLUMNAS_PAGO_COMPLETO) => {
    setRepMostrarCargo(preset.mostrarCargo);
    setRepMostrarPrecio(preset.mostrarPrecio);
    setRepMostrarCant(preset.mostrarCant);
    setRepMostrarDevengado(preset.mostrarDevengado);
    setRepMostrarBonos(preset.mostrarBonos);
    setRepMostrarDeducc(preset.mostrarDeducciones);
    setRepMostrarPct(preset.mostrarPorcentaje);
    setRepMostrarPagadoSaldo(preset.mostrarPagadoYSaldo);
  };
  // Configurador del Reporte General Consolidado por Empresas / Grupos (modelo Distribución de Comida)
  const [consolidadoModalOpen, setConsolidadoModalOpen] = useState(false);
  const [consCriterio, setConsCriterio] = useState<CriterioAgrupacionConsolidado | 'gt_lic'>('grupos');
  const [consSelectedIds, setConsSelectedIds] = useState<Set<string>>(new Set());
  const [consEmpresaMembrete, setConsEmpresaMembrete] = useState<EmpresaMembretePago>('periodo');
  const [consOrden, setConsOrden] = useState<OrdenConsolidadoEmpresas>('monto_desc');
  const [consOcultarEnCero, setConsOcultarEnCero] = useState<boolean>(false);
  const [gtLicEmpSel, setGtLicEmpSel] = useState<Set<EmpresaDistribucionKey>>(new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']));
  const [gtLicProrrateo, setGtLicProrrateo] = useState<boolean>(false);
  const [gtLicMostrarPC, setGtLicMostrarPC] = useState<boolean>(true);
  const [gtLicEditorOpen, setGtLicEditorOpen] = useState<boolean>(false);
  const [gtLicEditorQuery, setGtLicEditorQuery] = useState<string>('');
  const [gtLicSaving, setGtLicSaving] = useState<boolean>(false);
  const [mapaDistGtLicLocal, setMapaDistGtLicLocal] = useState<MapaDistribucionGtLic>(MAPA_DISTRIBUCION_VACIO);
  const toggleGtLicEmp = (k: EmpresaDistribucionKey) =>
    setGtLicEmpSel((prev) => {
      const n = new Set(prev);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });
  const toggleConsGrupo = (id: string) =>
    setConsSelectedIds((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  // Configurador del Reporte Consolidado de Nóminas seleccionadas (vista «Por período»)
  const [consNomModalOpen, setConsNomModalOpen] = useState(false);
  const [consNomSelIds, setConsNomSelIds] = useState<Set<string>>(new Set());
  const [consNomQuery, setConsNomQuery] = useState('');
  const [consNomFolder, setConsNomFolder] = useState<'todas' | 'sueltos' | string>('todas');
  const [consNomStatus, setConsNomStatus] = useState<'todos' | StaffPayPeriod['status']>('todos');
  const [consNomMembrete, setConsNomMembrete] = useState<EmpresaMembretePago>('periodo');
  const [consNomOrden, setConsNomOrden] = useState<OrdenConsolidadoNominas>('monto_desc');
  const [consNomTitulo, setConsNomTitulo] = useState('');
  const [consNomOcultarCero, setConsNomOcultarCero] = useState(false);
  const [consNomConGtLic, setConsNomConGtLic] = useState(false);
  const [consNomGtLicDetalle, setConsNomGtLicDetalle] = useState(true);
  const [consNomBusy, setConsNomBusy] = useState(false);
  const toggleConsNomina = (id: string) =>
    setConsNomSelIds((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  // Buscador por nombre + filtro por estado ACTUAL del empleado, dentro de la vista de detalle
  // del período (mismo patrón que PagoPorPersona). Default 'todos': un período ya cerrado tiene
  // sentido verlo completo, incluidos los desincorporados después de cargarlo.
  const [personaQuery, setPersonaQuery] = useState('');
  const [estadoSel, setEstadoSel] = useState<EstadoFiltro>('activos');
  // 🚫 Apartado de Inactivos (misma carpeta de Empleados, accesible directo dentro del período)
  const [inactivosCatalogo, setInactivosCatalogo] = useState<EmpleadoInactivoCatalogo[]>([]);
  const [inactivoGrupoSel, setInactivoGrupoSel] = useState<string>('todos');
  const [gruposConfig, setGruposConfig] = useState<GrupoApartadoConfig[]>(DEFAULT_GRUPOS_APARTADOS);
  const [mapaCartasLocal, setMapaCartasLocal] = useState<MapaCartasBancoTercero>({});
  const [mapaCargaLocal, setMapaCargaLocal] = useState<MapaCargaFamiliar>({});
  const [filtroCargaPer, setFiltroCargaPer] = useState<FiltroCargaFamiliar>('todos');
  const [filtroHijosPer, setFiltroHijosPer] = useState<FiltroHijos>('todos');
  const [familiaPerOpen, setFamiliaPerOpen] = useState(false);
  const [recibosPorHoja, setRecibosPorHoja] = useState<RecibosPorHoja>(1);
  const [cartaBancoFor, setCartaBancoFor] = useState<Employee | null>(null);
  const [itemEmployeeRecord, setItemEmployeeRecord] = useState<Map<string, Employee>>(new Map());

  const mapaCartasTercero = useMemo(
    () => ({ ...mapaCartasLocal, ...extraerMapaCartasDeEmpresas(payrollCompanies) }),
    [mapaCartasLocal, payrollCompanies]
  );

  const mapaCargaFamiliar = useMemo(
    () => ({ ...mapaCargaLocal, ...extraerMapaCargaFamiliarDeEmpresas(payrollCompanies) }),
    [mapaCargaLocal, payrollCompanies]
  );
  const mapaDistGtLic = useMemo<MapaDistribucionGtLic>(() => {
    const remoto = extraerMapaDistribucionDeEmpresas(payrollCompanies);
    return {
      byEmployeeId: { ...mapaDistGtLicLocal.byEmployeeId, ...remoto.byEmployeeId },
      byName: { ...mapaDistGtLicLocal.byName, ...remoto.byName },
    };
  }, [mapaDistGtLicLocal, payrollCompanies]);
  const cargaFamiliarDeItem = useCallback(
    (it: StaffPayItem) => (it.employee_id ? leerCargaFamiliarEmpleado({ id: it.employee_id }, mapaCargaFamiliar) : []),
    [mapaCargaFamiliar]
  );

  useEffect(() => {
    leerGruposApartados().then(setGruposConfig);
    leerMapaCartasBancoTercero().then(setMapaCartasLocal);
    leerMapaCargaFamiliar().then(setMapaCargaLocal);
    leerMapaDistribucionGtLic().then(setMapaDistGtLicLocal);
  }, []);

  // Crear período
  const [createOpen, setCreateOpen] = useState(false);
  const [cCompany, setCCompany] = useState('');
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<StaffPayPeriod['period_type']>('semana');
  const [cRef] = useState(todayISO());
  const [cFrom, setCFrom] = useState(todayISO());
  const [cTo, setCTo] = useState(todayISO());
  const [cMode, setCMode] = useState<Mode>('dia');
  const [cValid, setCValid] = useState(true);
  const [cFolderId, setCFolderId] = useState<string>('');
  const [cNewFolderOpen, setCNewFolderOpen] = useState(false);
  const [cNewFolderName, setCNewFolderName] = useState('');
  const [cCreatingFolder, setCCreatingFolder] = useState(false);
  const [creating, setCreating] = useState(false);

  // Tabulador de sueldos por cargo (lista desplegable, editable, sincroniza a empleados)
  const [tabOpen, setTabOpen] = useState(false);
  // Vista principal: "Por persona" (ledger por empleado) o "Por período" (nóminas).
  const [vista, setVista] = useState<'persona' | 'periodo'>('persona');

  // Detalle
  const [sel, setSel] = useState<StaffPayPeriod | null>(null);
  const [items, setItems] = useState<StaffPayItem[]>([]);
  // Estado ACTUAL (no el que tenía al momento de incluirlo) de los empleados de este
  // período, para poder marcar en la lista a quien ya fue desincorporado. employee_id → status.
  const [itemEmployeeStatus, setItemEmployeeStatus] = useState<Map<string, string>>(new Map());
  // GRUPO APARTADO (Carbozulia / Seguridad) de los empleados de este período, para
  // las dos pestañas nuevas. Se resuelve con la MISMA regla que usa Empleados
  // (`grupoApartado`), a partir de la empresa filtro de nómina y el cargo.
  const [itemEmployeeGrupo, setItemEmployeeGrupo] = useState<Map<string, GrupoApartado>>(new Map());
  // DEPARTAMENTO de la ficha de cada empleado del período (employees.department).
  // Es el respaldo de segunda mano: manda lo que diga el tabulador para su cargo, y
  // esto solo entra cuando el tabulador no tiene nada para ese cargo.
  const [itemEmployeeDepto, setItemEmployeeDepto] = useState<Map<string, string>>(new Map());
  const [itemEmployeeEmpresaNomina, setItemEmployeeEmpresaNomina] = useState<Map<string, string>>(new Map());
  // ¿Ya llegó el estado de los empleados de este período? Sin esto no se puede
  // distinguir "todavía no cargó" de "este renglón no tiene estado", que es justo
  // lo que rompía el filtro de desincorporados (ver `itemsShown`).
  const [statusLoaded, setStatusLoaded] = useState(false);
  // Selección manual de renglones del período, para exportar SOLO esos al Excel (p. ej.
  // filtrar a "Inactivos/Desincorporados" y seleccionarlos para un Excel aparte). Vacío =
  // exporta todos (respetando el filtro de cargo, como ya hacía antes).
  const [itemSelIds, setItemSelIds] = useState<Set<string>>(new Set());
  // 📎 Soportes del período (todos, agrupados por persona al pintar) y cuál
  //    tarjeta tiene su cajita abierta.
  const [soportes, setSoportes] = useState<SoportePago[]>([]);
  const [soportesDe, setSoportesDe] = useState<string | null>(null);
  const soportesPorItem = useMemo(() => agruparSoportes(soportes), [soportes]);
  const recargarSoportes = async () => {
    if (!sel) return;
    const r = await listarSoportesPeriodo(sel.id);
    if (!r.missing) setSoportes(r.soportes);
  };
  const toggleItemSel = (id: string) => setItemSelIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [pays, setPays] = useState<StaffPayPayment[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const readOnly = sel?.status !== 'borrador';

  // Editor de renglón
  const [editItem, setEditItem] = useState<StaffPayItem | null>(null);
  const [eModoQuincena, setEModoQuincena] = useState(false);
  const [ePQuincena, setEPQuincena] = useState('');
  const [eQuincenas, setEQuincenas] = useState('1');
  const [eMensualCalc, setEMensualCalc] = useState('');
  const [ePHora, setEPHora] = useState('');
  const [ePDia, setEPDia] = useState('');
  const [ePNoche, setEPNoche] = useState('');   // precio por jornada de NOCHE
  const [ePSemana, setEPSemana] = useState('');
  const [eDias, setEDias] = useState('');
  const [eDiasNoche, setEDiasNoche] = useState(''); // jornadas de NOCHE
  const [eHoras, setEHoras] = useState('');
  const [eSemanas, setESemanas] = useState('');
  const [eBonos, setEBonos] = useState<StaffPayLine[]>([]);
  const [eBonosRaw, setEBonosRaw] = useState<string[]>([]);
  const [eDed, setEDed] = useState<StaffPayLine[]>([]);
  const [eDedRaw, setEDedRaw] = useState<string[]>([]);
  const [eNote, setENote] = useState('');
  const [eTotalExacto, setETotalExacto] = useState('');
  const [prorrateoOpen, setProrrateoOpen] = useState(false);
  const [prorrateoMonto, setProrrateoMonto] = useState('');
  const [prorrateoDias, setProrrateoDias] = useState('180');
  // 📅 Modal masivo / copia paralela / reversión de Quincena Fija (borradores)
  const [qfBatchOpen, setQfBatchOpen] = useState(false);
  const [qfScope, setQfScope] = useState<'con_monto' | 'vista' | 'seleccion'>('con_monto');
  const [qfQuery, setQfQuery] = useState('');
  const [qfPrices, setQfPrices] = useState<Record<string, string>>({});
  const [qfBusy, setQfBusy] = useState(false);

  // Abono
  const [payFor, setPayFor] = useState<StaffPayItem | null>(null);
  const [pMonto, setPMonto] = useState('');
  const [pMetodo, setPMetodo] = useState('efectivo');
  const [pFecha, setPFecha] = useState(todayISO());
  // Moneda del campo "Monto del abono": US$ (por defecto) o Bs (tasa BCV del día). Se
  // guarda siempre en US$; si se edita en Bs se convierte con usdFromBs() al vuelo.
  const [pMontoCur, setPMontoCur] = useState<'USD' | 'VES'>('USD');

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;

  // ── Carga de jornadas automáticas (operadores) para un rango ────────────────
  const buildAuto = async (from: string, to: string) => {
    const [{ data: asg }, { data: vis }] = await Promise.all([
      supabase.from('operator_assignments').select('cedula, machinery_id, work_date, worked_hours, shift').gte('work_date', from).lte('work_date', to),
      supabase.from('supervisor_visits').select('machinery_id, visit_date, status').gte('visit_date', from).lte('visit_date', to),
    ]);
    const valid = new Set((vis ?? []).filter((v: any) => v.status === 'trabajando').map((v: any) => `${v.machinery_id}|${v.visit_date}`));
    const byCed = new Map<string, AutoAgg>();
    (asg ?? []).forEach((r: any) => {
      const g = byCed.get(r.cedula) ?? { diaV: 0, nocheV: 0, diaAll: 0, nocheAll: 0, horasV: 0, horasAll: 0, val: 0, pend: 0, weeksV: new Set<string>(), weeksAll: new Set<string>() };
      const h = Number(r.worked_hours) || 0;
      const wk = weekKey(r.work_date);
      const isVal = valid.has(`${r.machinery_id}|${r.work_date}`);
      const isNight = String(r.shift) === 'night'; // sin turno definido → cuenta como DÍA
      g.horasAll += h; g.weeksAll.add(wk);
      if (isNight) g.nocheAll += 1; else g.diaAll += 1;
      if (isVal) { g.horasV += h; g.val += 1; g.weeksV.add(wk); if (isNight) g.nocheV += 1; else g.diaV += 1; } else g.pend += 1;
      byCed.set(r.cedula, g);
    });
    return byCed;
  };

  const loadDetail = async (p: StaffPayPeriod) => {
    setItemsLoading(true);
    const { data: its } = await supabase.from('staff_pay_items').select('*').eq('period_id', p.id).order('person_name');
    const list = (its ?? []) as StaffPayItem[];
    const ids = list.map((i) => i.id);
    const { data: pp } = ids.length ? await supabase.from('staff_pay_payments').select('*').in('item_id', ids) : { data: [] as StaffPayPayment[] };
    const paysList = (pp ?? []) as StaffPayPayment[];
    setPays(paysList);
    // 📎 Los soportes del período (facturas, comprobantes…), de un solo viaje.
    const sops = await listarSoportesPeriodo(p.id);
    const sopsList = sops.missing ? [] : sops.soportes;
    setSoportes(sopsList);

    // Estado ACTUAL de los empleados ya incluidos (puede haber cambiado desde que se
    // agregaron al período) → para marcar "Desincorporado" en la lista o depurar borradores.
    const empIds = Array.from(new Set(list.map((i) => i.employee_id).filter((id): id is string => !!id)));
    // Se traen también `cargo`, el `department` de la ficha y la empresa filtro de
    // nómina (embebida por la FK employees_payroll_company_id_fkey) para poder
    // resolver el GRUPO APARTADO y el DEPARTAMENTO de cada quien en la misma
    // consulta, sin un viaje extra.
    const { data: empStatus } = empIds.length
      ? await supabase.from('employees').select('id, status, cargo, department, payroll_company_id, grupo, first_name, last_name, cedula, phone, hire_date, ficha_number, bank_name, bank_account, bank_holder, bank_cedula, precio_hora, precio_dia, precio_noche, precio_semana, precio_quincena, precio_mes, payroll_company:payroll_company_id(name)').in('id', empIds)
      : { data: [] as any[] };
    const empMap = new Map<string, any>((empStatus ?? []).map((e: any) => [e.id, e]));
    setItemEmployeeRecord(new Map<string, Employee>((empStatus ?? []).map((e: any) => [e.id, e as Employee])));
    const paidItemSet = new Set(paysList.map((x) => x.item_id));
    const sopsItemSet = new Set(sopsList.map((x) => x.itemId));

    // En BORRADOR:
    // 1) Si un empleado fue sacado de nómina (inactivo/suspendido/otro) y no tiene abonos,
    //    ni soportes, ni fue agregado/ajustado manualmente (overridden), se depura automáticamente.
    // 2) Si un empleado cambió de cargo, nombre o tarifas en Empleados, se sincroniza en vivo
    //    con su ficha actual para que el área de trabajo, departamento y cargo coincidan siempre.
    let finalList = list;
    if (p.status === 'borrador') {
      const idsBajaBorrar: string[] = [];
      const keptList: StaffPayItem[] = [];
      for (const it of list) {
        if (it.employee_id) {
          const emp = empMap.get(it.employee_id);
          const st = String(emp?.status ?? '').trim().toLowerCase();
          const fueraDeNomina = !emp || esDesincorporado(st) || st === 'otro';
          if (fueraDeNomina && !it.overridden && !paidItemSet.has(it.id) && !sopsItemSet.has(it.id)) {
            idsBajaBorrar.push(it.id);
            continue;
          }
        }
        keptList.push(it);
      }
      if (idsBajaBorrar.length > 0) {
        await supabase.from('staff_pay_items').delete().in('id', idsBajaBorrar);
      }
      let huboCambioMonto = idsBajaBorrar.length > 0;
      const syncedList: StaffPayItem[] = [];
      for (const it of keptList) {
        const emp = it.employee_id ? empMap.get(it.employee_id) : null;
        if (emp) {
          const liveCargo = emp.cargo ?? it.cargo;
          const liveName = `${emp.first_name ?? ''} ${emp.last_name ?? ''}`.trim() || it.person_name;
          const liveCedula = emp.cedula ?? it.cedula;
          const ph = !it.overridden && Number(emp.precio_hora) ? Number(emp.precio_hora) : Number(it.precio_hora) || 0;
          const pd = !it.overridden && Number(emp.precio_dia) ? Number(emp.precio_dia) : Number(it.precio_dia) || 0;
          const pn = !it.overridden && Number(emp.precio_noche) ? Number(emp.precio_noche) : Number(it.precio_noche) || 0;
          const ps = !it.overridden && Number(emp.precio_semana) ? Number(emp.precio_semana) : Number(it.precio_semana) || 0;
          const preciosCambian = !it.overridden && (
            ph !== (Number(it.precio_hora) || 0) ||
            pd !== (Number(it.precio_dia) || 0) ||
            pn !== (Number(it.precio_noche) || 0) ||
            ps !== (Number(it.precio_semana) || 0)
          );
          const metaCambia = (liveCargo ?? '') !== (it.cargo ?? '') || liveName !== it.person_name || (liveCedula ?? '') !== (it.cedula ?? '');
          const horasLimpias = esHorasAutoSinTocar({ ...it, precio_hora: ph }, p.mode) ? 0 : (Number(it.horas) || 0);
          const nextIt: StaffPayItem = {
            ...it,
            cargo: liveCargo,
            person_name: liveName,
            cedula: liveCedula,
            precio_hora: ph,
            precio_dia: pd,
            precio_noche: pn,
            precio_semana: ps,
            horas: horasLimpias,
          };
          const dev = devengadoOf(nextIt, p.mode, 'borrador');
          const tot = totalOf(nextIt, p.mode, 'borrador');
          const montosCambian = dev !== round2(Number(it.devengado) || 0) || tot !== round2(Number(it.total) || 0);
          const horasCambian = horasLimpias !== (Number(it.horas) || 0);
          if (metaCambia || preciosCambian || montosCambian || horasCambian) {
            nextIt.devengado = dev;
            nextIt.total = tot;
            await supabase.from('staff_pay_items').update({
              cargo: liveCargo,
              person_name: liveName,
              cedula: liveCedula,
              precio_hora: ph,
              precio_dia: pd,
              precio_noche: pn,
              precio_semana: ps,
              horas: horasLimpias,
              devengado: dev,
              total: tot,
            }).eq('id', it.id);
            if (tot !== round2(Number(it.total) || 0)) huboCambioMonto = true;
            syncedList.push(nextIt);
            continue;
          }
          syncedList.push({ ...it, cargo: liveCargo, person_name: liveName, cedula: liveCedula });
        } else {
          const horasLimpias = esHorasAutoSinTocar(it, p.mode) ? 0 : (Number(it.horas) || 0);
          const nextIt: StaffPayItem = { ...it, horas: horasLimpias };
          const dev = devengadoOf(nextIt, p.mode, 'borrador');
          const tot = totalOf(nextIt, p.mode, 'borrador');
          if (dev !== round2(Number(it.devengado) || 0) || tot !== round2(Number(it.total) || 0) || horasLimpias !== (Number(it.horas) || 0)) {
            nextIt.devengado = dev;
            nextIt.total = tot;
            await supabase.from('staff_pay_items').update({ horas: horasLimpias, devengado: dev, total: tot }).eq('id', it.id);
            if (tot !== round2(Number(it.total) || 0)) huboCambioMonto = true;
          }
          syncedList.push(nextIt);
        }
      }
      finalList = syncedList.sort((a, b) => cmpText(a.person_name, b.person_name));
      if (huboCambioMonto) {
        const total = round2(finalList.reduce((s, it) => s + totalOf(it, p.mode), 0));
        await supabase.from('staff_pay_periods').update({ total_amount: total }).eq('id', p.id);
        setSel((prev) => (prev && prev.id === p.id ? { ...prev, total_amount: total } : prev));
        refetch();
      }
    } else {
      // Incluso en períodos cerrados, si el renglón tenía cargo nulo o desactualizado en memoria,
      // conservamos la referencia en vivo para los filtros de departamento y grupo.
      finalList = list.map((it) => {
        const emp = it.employee_id ? empMap.get(it.employee_id) : null;
        return emp ? { ...it, cargo: emp.cargo ?? it.cargo } : it;
      });
    }

    setItems(finalList);
    // Empleados ACTIVOS que aún NO están en este período + catálogo de Apartado de Inactivos (misma regla que Empleados).
    const [{ data: actives }, allEmpRows] = await Promise.all([
      supabase.from('employees').select('id').eq('status', 'activo'),
      selectAllRows(
        'employees',
        `${EMP_COLS}, status, department, grupo, payroll_company_id, payroll_company:payroll_company_id(name)`,
      ).catch(() => [] as any[]),
    ]);
    const have = new Set(finalList.map((i) => i.employee_id));
    setFaltantesCount((actives ?? []).filter((e: any) => !have.has(e.id)).length);
    setInactivosCatalogo(
      extraerCatalogoInactivos(
        ((allEmpRows as any[]) ?? []).map((e: any) => {
          const embName = Array.isArray(e.payroll_company) ? e.payroll_company[0]?.name : e.payroll_company?.name;
          const pcName = embName || (e.payroll_company_id ? (payrollCompanies ?? []).find((c) => c.id === e.payroll_company_id)?.name : null);
          return {
            ...e,
            payroll_company_name: pcName && !String(pcName).startsWith('__') ? String(pcName) : null,
          };
        }),
      ),
    );

    setItemEmployeeStatus(new Map((empStatus ?? []).map((e: any) => [e.id, e.status])));
    const grupos = new Map<string, GrupoApartado>();
    const deptosFicha = new Map<string, string>();
    const empresasNomina = new Map<string, string>();
    const activeGrupos = await leerGruposApartados();
    setGruposConfig(activeGrupos);
    (empStatus ?? []).forEach((e: any) => {
      const embName = Array.isArray(e.payroll_company) ? e.payroll_company[0]?.name : e.payroll_company?.name;
      const pcName = embName || (e.payroll_company_id ? (payrollCompanies ?? []).find((c) => c.id === e.payroll_company_id)?.name : undefined);
      if (pcName && !pcName.startsWith('__')) empresasNomina.set(e.id, pcName);
      const deptFichaRaw = (e.department || '').trim();
      const inferidoCargo = deptsSinTab.de(e.cargo, null);
      const canonFicha = deptFichaRaw ? deptsSinTab.de(null, deptFichaRaw) : SIN_DEPARTAMENTO;
      const deptoEfectivo = (deptFichaRaw && canonFicha !== SIN_DEPARTAMENTO && canonFicha !== inferidoCargo)
        ? depts.de(null, deptFichaRaw)
        : depts.de(e.cargo, deptFichaRaw || null);
      const g = grupoApartado(pcName, e.cargo, `${e.department ?? ''} ${deptoEfectivo ?? ''} ${e.grupo ?? ''}`.trim(), activeGrupos);
      if (g) grupos.set(e.id, g);
      if (deptFichaRaw) deptosFicha.set(e.id, deptFichaRaw);
    });
    setItemEmployeeGrupo(grupos);
    setItemEmployeeDepto(deptosFicha);
    setItemEmployeeEmpresaNomina(empresasNomina);
    setStatusLoaded(true);
    setItemsLoading(false);
  };
  const openDetail = (p: StaffPayPeriod) => { setSel(p); setSelFolderPickerOpen(false); setItems([]); setPays([]); setInactivosCatalogo([]); setInactivoGrupoSel('todos'); setItemEmployeeStatus(new Map()); setItemEmployeeGrupo(new Map()); setItemEmployeeDepto(new Map()); setItemEmployeeEmpresaNomina(new Map()); setStatusLoaded(false); setEstadoSel(p.status === 'borrador' ? 'activos' : 'todos'); setEmpresaSel(new Set()); setEmpresaOpen(false); setCargoSel(new Set()); setCargoOpen(false); setDeptoSel(new Set()); setDeptoOpen(false); setFiltroCargaPer('todos'); setFiltroHijosPer('todos'); setFamiliaPerOpen(false); setItemSelIds(new Set()); loadDetail(p); };
  // El detalle (renglones, abonos y estado de empleados) se carga aparte con
  // supabase.from() directo (no useTable), así que se sincroniza en vivo aquí.
  useRealtimeRefresh(['staff_pay_items', 'staff_pay_payments', 'employees', 'payroll_companies'], () => { if (sel) loadDetail(sel); });

  const recomputeTotal = async (pid: string, list: StaffPayItem[], mode: Mode) => {
    const total = round2(list.reduce((s, it) => s + totalOf(it, mode), 0));
    await supabase.from('staff_pay_periods').update({ total_amount: total }).eq('id', pid);
    setSel((p) => (p && p.id === pid ? { ...p, total_amount: total } : p));
    refetch();
  };

  // Arma un renglón (item) para un empleado, con precios del trabajador y cantidades auto.
  const rowFor = (e: any, pid: string, g: AutoAgg | undefined, onlyValidated: boolean, mode: Mode) => {
    const precio_hora = Number(e.precio_hora) || 0;
    const precio_dia = Number(e.precio_dia) || 0;
    const precio_noche = Number(e.precio_noche) || 0;
    const precio_semana = Number(e.precio_semana) || 0;
    const source = g ? 'auto' : 'manual';
    const dias = g ? (onlyValidated ? g.diaV : g.diaAll) : 0;        // jornadas de DÍA
    const dias_noche = g ? (onlyValidated ? g.nocheV : g.nocheAll) : 0; // jornadas de NOCHE
    // En "Por día" y "Por semana", `horas` queda reservado para HORAS EXTRAS manuales (arranca en 0).
    const horas = mode === 'hora' ? (g ? (onlyValidated ? g.horasV : g.horasAll) : 0) : 0;
    const semanas = g ? (onlyValidated ? g.weeksV.size : g.weeksAll.size) : 0;
    const base = { source, overridden: false, precio_hora, precio_dia, precio_noche, precio_semana, dias, dias_noche, horas, semanas } as StaffPayItem;
    const dev = devengadoOf(base, mode, 'borrador');
    return {
      period_id: pid, employee_id: e.id, cedula: e.cedula, person_name: `${e.first_name} ${e.last_name}`.trim(),
      cargo: e.cargo ?? null, source, precio_hora, precio_dia, precio_noche, precio_semana, dias, dias_noche, horas, semanas,
      jornadas_validadas: g ? g.val : 0, jornadas_pendientes: g ? g.pend : 0, overridden: false,
      devengado: dev, bonos: [], deducciones: [], total: dev, nota: null,
    };
  };

  const EMP_COLS = 'id, first_name, last_name, cedula, cargo, precio_hora, precio_dia, precio_noche, precio_semana';

  // ── Crear período: precarga TODOS los empleados activos con sus precios ──────
  const crearPeriodo = async () => {
    if (!cName.trim()) return toast.error('Escribe el nombre (ej. "Semana 1 - julio").');
    if (!cFrom || !cTo) return toast.error('Define el rango de fechas.');
    let tasaInicial: number | null = bcvRate ?? null;
    if (cRate.trim()) {
      const v = validarTasaManual(cRate);
      if (!v.ok || !v.tasa) return toast.error(v.error || 'Tasa de cambio inválida.');
      tasaInicial = v.tasa;
    }
    setCreating(true);
    // Empleador = SOS LA GUAIRA (company_id null): el personal no se separa por contratista.
    const { data: per, error } = await supabase.from('staff_pay_periods').insert({
      company_id: null, folder_id: cFolderId || null, name: cName.trim(), period_type: cType, date_from: cFrom, date_to: cTo,
      mode: cMode, only_validated: cValid, status: 'borrador', exchange_rate: tasaInicial,
      created_by: session?.user?.id ?? null,
    }).select().single();
    if (error || !per) { setCreating(false); return toast.error(error?.message ?? 'No se pudo crear.'); }

    // TODO el personal activo (de toda la organización), no solo el de un contratista.
    const { data: emps } = await supabase.from('employees').select(EMP_COLS).eq('status', 'activo');
    const byCed = await buildAuto(cFrom, cTo);
    // "Por día" → SOLO operadores. En hora/semana entran todos los activos.
    const empList = (emps ?? []).filter((e: any) => !soloOperadoresSi(cMode) || esOperador(e.cargo));
    const rows = empList.map((e: any) => rowFor(e, per.id, byCed.get(e.cedula), cValid, cMode));
    if (rows.length) await supabase.from('staff_pay_items').insert(rows);
    const total = round2(rows.reduce((s, r) => s + r.total, 0));
    await supabase.from('staff_pay_periods').update({ total_amount: total }).eq('id', per.id);
    if (cFolderId) {
      setActiveFolderTab(cFolderId);
    }
    setCreating(false); setCreateOpen(false); setCName(''); setCRate(''); setCFolderId(''); setCNewFolderOpen(false); setCNewFolderName('');
    refetch();
    openDetail({ ...(per as StaffPayPeriod), total_amount: total, exchange_rate: tasaInicial });
  };

  // ── Recalcular cantidades automáticas (operadores no ajustados a mano) ───────
  const recalcularAuto = async (rango?: { from: string; to: string }) => {
    if (!sel) return;
    setBusy(true);
    // ⚠️ El rango se puede pasar por parámetro, y no es capricho: al cambiarle
    //    las fechas al período hay que recalcular CON LAS NUEVAS, y `sel` en ese
    //    momento todavía tiene las viejas porque `setSel` no se ve hasta el
    //    próximo render. Sin esto, mover una fecha recalculaba contra el rango
    //    anterior y el total quedaba igual de viejo que antes de tocarla.
    const desde = rango?.from ?? sel.date_from;
    const hasta = rango?.to ?? sel.date_to;
    const byCed = await buildAuto(desde, hasta);
    const updated: StaffPayItem[] = [];
    for (const it of items) {
      if (it.source === 'auto' && !it.overridden) {
        const g = byCed.get(it.cedula ?? '');
        const dias = g ? (sel.only_validated ? g.diaV : g.diaAll) : 0;
        const dias_noche = g ? (sel.only_validated ? g.nocheV : g.nocheAll) : 0;
        const horas = sel.mode === 'hora' ? (g ? (sel.only_validated ? g.horasV : g.horasAll) : 0) : 0;
        const semanas = g ? (sel.only_validated ? g.weeksV.size : g.weeksAll.size) : 0;
        const merged = { ...it, dias, dias_noche, horas, semanas, jornadas_validadas: g ? g.val : 0, jornadas_pendientes: g ? g.pend : 0 };
        const dev = devengadoOf(merged, sel.mode, 'borrador');
        const tot = totalOf(merged, sel.mode, 'borrador');
        const row = { ...merged, devengado: dev, total: tot };
        await supabase.from('staff_pay_items').update({
          dias, dias_noche, horas, semanas, jornadas_validadas: row.jornadas_validadas, jornadas_pendientes: row.jornadas_pendientes,
          devengado: dev, total: tot,
        }).eq('id', it.id);
        updated.push(row);
      } else updated.push(it);
    }
    setItems(updated);
    await recomputeTotal(sel.id, updated, sel.mode);
    setBusy(false);
  };

  // ── Agregar empleados activos que falten ────────────────────────────────────
  const agregarFaltantes = async () => {
    if (!sel) return;
    setBusy(true);
    const { data: emps } = await supabase.from('employees').select(EMP_COLS).eq('status', 'activo');
    const byCed = await buildAuto(sel.date_from, sel.date_to);
    const have = new Set(items.map((i) => i.employee_id));
    // "Por día" → SOLO operadores nuevos. En hora/semana entran todos los activos.
    const rows = (emps ?? [])
      .filter((e: any) => !have.has(e.id) && (!soloOperadoresSi(sel.mode) || esOperador(e.cargo)))
      .map((e: any) => rowFor(e, sel.id, byCed.get(e.cedula), sel.only_validated, sel.mode));
    if (rows.length) await supabase.from('staff_pay_items').insert(rows);
    await loadDetail(sel);
    const { data: fresh } = await supabase.from('staff_pay_items').select('*').eq('period_id', sel.id);
    await recomputeTotal(sel.id, (fresh ?? []) as StaffPayItem[], sel.mode);
    setBusy(false);
    if (!rows.length) toast.info(soloOperadoresSi(sel.mode) ? 'No hay operadores activos nuevos para agregar (los períodos "Por día" solo incluyen operadores).' : 'No hay empleados activos nuevos para agregar.');
  };

  // ── 👤 AGREGAR PERSONA (uno por uno, CON desincorporados) ───────────────────
  // Por qué existe (20-ago-2026): "＋ Personal faltante" solo trae empleados con
  // `status = 'activo'`, así que a un DESINCORPORADO (inactivo/suspendido) no había
  // forma de meterlo en un período — ni siquiera para moverlo de uno a otro, que es
  // justo lo que hacía falta cuando se le queda un pago pendiente al salir. Este
  // selector busca en TODOS los empleados, sin importar su estado, y agrega solo al
  // que se elija (no en bloque, para no meter desincorporados donde no van).
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  // Filtro por ESTADO dentro del buscador. Existe porque desde la lista del período
  // se llega hasta acá con un estado ya elegido ("Inactivos/Desincorporados"): sin
  // esto había que volver a buscarlos a ojo entre los ~286 del registro.
  const [addEstado, setAddEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [addRows, setAddRows] = useState<any[]>([]);
  const [addLoading, setAddLoading] = useState(false);
  const abrirAgregarPersona = async (preEstado: 'todos' | 'activos' | 'inactivos' = 'todos') => {
    if (!sel) return;
    setAddOpen(true); setAddQuery(''); setAddEstado(preEstado); setAddLoading(true);
    const { data } = await supabase
      .from('employees')
      .select(`${EMP_COLS}, status`)
      .order('first_name');
    setAddRows((data ?? []) as any[]);
    setAddLoading(false);
  };
  // Candidatos: todos los empleados que NO están ya en el período, con su estado.
  const addCandidates = useMemo(() => {
    const have = new Set(items.map((i) => i.employee_id).filter(Boolean));
    const nq = norm(addQuery);
    return addRows
      .filter((e: any) => !have.has(e.id))
      // Mismo criterio que la lista del período: desincorporado = inactivo o
      // suspendido (ver `esDesincorporado` en src/lib/staffPayEstado.ts). Se importa,
      // NO se reescribe: el bug del 20-ago-2026 salió de tener dos versiones.
      .filter((e: any) => addEstado === 'todos'
        || (addEstado === 'inactivos' ? esDesincorporado(e.status) : !esDesincorporado(e.status)))
      .filter((e: any) => !nq
        || norm(`${e.first_name} ${e.last_name}`).includes(nq)
        || norm(e.cedula ?? '').includes(nq)
        || norm(e.cargo ?? '').includes(nq));
  }, [addRows, items, addQuery, addEstado]);
  const agregarPersona = async (e: any) => {
    if (!sel) return;
    setBusy(true);
    // Se le calculan sus jornadas del rango igual que a cualquiera: un desincorporado
    // pudo haber trabajado parte del período antes de salir, y eso SÍ se le paga.
    const byCed = await buildAuto(sel.date_from, sel.date_to);
    const row = {
      ...rowFor(e, sel.id, byCed.get(e.cedula), sel.only_validated, sel.mode),
      // Si se agrega manualmente un desincorporado, se marca overridden=true para que
      // la depuración automática de borradores sepa que fue incluido a propósito.
      overridden: esDesincorporado(e.status),
    };
    const { error } = await supabase.from('staff_pay_items').insert(row);
    if (error) { setBusy(false); return toast.error(error.message); }
    await loadDetail(sel);
    const { data: fresh } = await supabase.from('staff_pay_items').select('*').eq('period_id', sel.id);
    await recomputeTotal(sel.id, (fresh ?? []) as StaffPayItem[], sel.mode);
    setBusy(false);
    toast.success(`${`${e.first_name} ${e.last_name}`.trim()} agregado al período.`);
  };

  // ── 🔄 Sincronizar el período abierto con Nómina / Empleados ────────────────
  // Quita del borrador a quienes fueron pasados a Inactivo/Suspendido/Otro (sin abonos
  // ni soportes), agrega a los Activos nuevos y actualiza cargos, áreas y tarifas.
  const sincronizarConNomina = async () => {
    if (!sel || sel.status !== 'borrador') return;
    setBusy(true);
    const { data: allEmps } = await supabase
      .from('employees')
      .select('id, first_name, last_name, cedula, status, cargo, department, grupo, payroll_company_id, precio_hora, precio_dia, precio_noche, precio_semana');
    const empById = new Map<string, any>((allEmps ?? []).map((e: any) => [e.id, e]));
    const paidSet = new Set(pays.map((p) => p.item_id));
    const sopsSet = new Set(soportes.map((s) => s.itemId));

    const idsQuitar: string[] = [];
    for (const it of items) {
      if (!it.employee_id) continue;
      const emp = empById.get(it.employee_id);
      const st = String(emp?.status ?? '').trim().toLowerCase();
      if ((!emp || esDesincorporado(st) || st === 'otro') && !paidSet.has(it.id) && !sopsSet.has(it.id)) {
        idsQuitar.push(it.id);
      }
    }
    if (idsQuitar.length > 0) {
      await supabase.from('staff_pay_items').delete().in('id', idsQuitar);
    }

    const haveIds = new Set(items.filter((it) => !idsQuitar.includes(it.id)).map((it) => it.employee_id));
    const byCed = await buildAuto(sel.date_from, sel.date_to);
    const nuevos = (allEmps ?? [])
      .filter((e: any) => e.status === 'activo' && !haveIds.has(e.id) && (!soloOperadoresSi(sel.mode) || esOperador(e.cargo)))
      .map((e: any) => rowFor(e, sel.id, byCed.get(e.cedula), sel.only_validated, sel.mode));
    if (nuevos.length > 0) {
      await supabase.from('staff_pay_items').insert(nuevos);
    }

    await loadDetail(sel);
    const { data: fresh } = await supabase.from('staff_pay_items').select('*').eq('period_id', sel.id);
    await recomputeTotal(sel.id, (fresh ?? []) as StaffPayItem[], sel.mode);
    setBusy(false);
    toast.success(
      `✅ Nómina sincronizada${idsQuitar.length ? ` · ${idsQuitar.length} inactivo(s) retirado(s)` : ''}${nuevos.length ? ` · ${nuevos.length} activo(s) incluido(s)` : ''} · áreas y cargos al día.`
    );
  };

  // ── Editor de renglón ───────────────────────────────────────────────────────
  const openItem = (it: StaffPayItem) => {
    setEditItem(it);
    const emp = it.employee_id ? itemEmployeeRecord.get(it.employee_id) : undefined;
    const qf = extraerQuincenaFijaNomina(it.nota);
    const sugeridoQ = sugerirPrecioQuincenaNomina({
      precioQuincenaFicha: emp?.precio_quincena,
      precioMesFicha: emp?.precio_mes,
      precioSemana: it.precio_semana,
      precioDia: it.precio_dia,
    });
    setEModoQuincena(Boolean(qf));
    setEPQuincena(String(qf ? qf.precioQuincena : sugeridoQ));
    setEQuincenas(String(qf ? qf.quincenas : 1));
    setEMensualCalc(emp?.precio_mes && Number(emp.precio_mes) > 0 ? String(emp.precio_mes) : '');
    setEPHora(String(it.precio_hora ?? 0));
    setEPDia(String(it.precio_dia ?? 0));
    setEPNoche(String(it.precio_noche ?? 0));
    setEPSemana(String(it.precio_semana ?? 0));
    setEDias(String(it.dias ?? 0));
    setEDiasNoche(String(it.dias_noche ?? 0));
    setEHoras(String(sel ? horasInicialesEditor(it, sel.mode, sel.status) : (it.horas ?? 0)));
    setESemanas(String(it.semanas ?? 0));
    const bonosInit = Array.isArray(it.bonos)
      ? it.bonos.map((l) => ({ label: l.label ?? '', amount: round2(Math.max(0, leerNumero(l.amount))) }))
      : [];
    const dedInit = Array.isArray(it.deducciones)
      ? it.deducciones.map((l) => ({ label: l.label ?? '', amount: round2(Math.max(0, leerNumero(l.amount))) }))
      : [];
    setEBonos(bonosInit);
    setEBonosRaw(textosInicialesLineasNomina(bonosInit));
    setEDed(dedInit);
    setEDedRaw(textosInicialesLineasNomina(dedInit));
    const exactoInit = extraerTotalExactoNomina(it.nota);
    setETotalExacto(exactoInit !== null ? String(exactoInit) : '');
    setENote(notaVisibleNomina(it.nota));
    setProrrateoOpen(false);
    setProrrateoMonto('');
    setProrrateoDias('180');
  };
  const guardarItem = async () => {
    if (!editItem || !sel) return;
    const precio_hora = puedeTarifa ? redondearTarifaNomina(parseNum(ePHora)) : Number(editItem.precio_hora) || 0;
    const precio_dia = puedeTarifa ? redondearTarifaNomina(parseNum(ePDia)) : Number(editItem.precio_dia) || 0;
    const precio_noche = puedeTarifa ? redondearTarifaNomina(parseNum(ePNoche)) : Number(editItem.precio_noche) || 0;
    const precio_semana = puedeTarifa ? redondearTarifaNomina(parseNum(ePSemana)) : Number(editItem.precio_semana) || 0;
    const precio_quincena = puedeTarifa ? redondearTarifaNomina(parseNum(ePQuincena)) : (extraerQuincenaFijaNomina(editItem.nota)?.precioQuincena ?? 0);
    const quincenas = round2(Math.max(0, parseNum(eQuincenas)));
    const dias = parseNum(eDias); const dias_noche = parseNum(eDiasNoche); const horas = parseNum(eHoras); const semanas = parseNum(eSemanas);
    const bonos = normalizarLineasParaGuardar(eBonos);
    const ded = normalizarLineasParaGuardar(eDed);
    const tieneExacto = eTotalExacto.trim().length > 0;
    const notaFinal = armarNotaNomina({
      textoLibre: eNote.trim() || null,
      quincenaFija: eModoQuincena ? { precioQuincena: precio_quincena, quincenas } : null,
      totalExacto: tieneExacto ? round2(Math.max(0, parseNum(eTotalExacto))) : null,
    });
    const qfAntes = extraerQuincenaFijaNomina(editItem.nota);
    const cambiaQf = Boolean(qfAntes) !== eModoQuincena || (eModoQuincena && (qfAntes?.precioQuincena !== precio_quincena || qfAntes?.quincenas !== quincenas));
    const overridden = editItem.overridden || tieneExacto || cambiaQf || dias !== Number(editItem.dias) || dias_noche !== Number(editItem.dias_noche) || (sel.mode !== 'hora' && horas > 0) || horas !== Number(editItem.horas) || semanas !== Number(editItem.semanas);
    const merged: StaffPayItem = { ...editItem, overridden, precio_hora, precio_dia, precio_noche, precio_semana, dias, dias_noche, horas, semanas, bonos, deducciones: ded, nota: notaFinal };
    const dev = devengadoOf(merged, sel.mode, 'borrador');
    const tot = totalOf(merged, sel.mode, 'borrador');
    const { error } = await supabase.from('staff_pay_items').update({
      precio_hora, precio_dia, precio_noche, precio_semana, dias, dias_noche, horas, semanas, overridden,
      bonos, deducciones: ded, devengado: dev, total: tot, nota: notaFinal,
    }).eq('id', editItem.id);
    if (error) return toast.error(error.message);
    // Los precios (incluido precio_quincena) se guardan también en la ficha del trabajador para próximos períodos.
    if (puedeTarifa && editItem.employee_id) {
      const empPatch: Record<string, any> = { precio_hora, precio_dia, precio_noche, precio_semana };
      if (precio_quincena > 0) empPatch.precio_quincena = precio_quincena;
      await supabase.from('employees').update(empPatch).eq('id', editItem.employee_id);
      if (precio_quincena > 0) {
        setItemEmployeeRecord((prev) => {
          const next = new Map(prev);
          const cur = next.get(editItem.employee_id!);
          if (cur) next.set(editItem.employee_id!, { ...cur, precio_hora, precio_dia, precio_noche, precio_semana, precio_quincena });
          return next;
        });
      }
    }
    const newItems = items.map((it) => (it.id === editItem.id ? { ...merged, overridden, devengado: dev, total: tot, nota: notaFinal } : it));
    setItems(newItems);
    await recomputeTotal(sel.id, newItems, sel.mode);
    setEditItem(null);
  };

  // ── 📅 Quincena Fija masiva / copia paralela / reversión (100% reversible) ──
  const precioQuincenaSugeridoDe = useCallback(
    (it: StaffPayItem): number => {
      const qf = extraerQuincenaFijaNomina(it.nota);
      if (qf && qf.precioQuincena > 0) return qf.precioQuincena;
      const emp = it.employee_id ? itemEmployeeRecord.get(it.employee_id) : undefined;
      return sugerirPrecioQuincenaNomina({
        precioQuincenaFicha: emp?.precio_quincena,
        precioMesFicha: emp?.precio_mes,
        precioSemana: it.precio_semana,
        precioDia: it.precio_dia,
      });
    },
    [itemEmployeeRecord],
  );

  const eliminarItem = async (it: StaffPayItem) => {
    if (!sel) return;
    const ok = await confirm({ title: 'Quitar persona', message: `¿Quitar a ${it.person_name} de este período?`, confirmText: 'Quitar', cancelText: 'Cancelar' });
    if (!ok) return;
    await supabase.from('staff_pay_items').delete().eq('id', it.id);
    const newItems = items.filter((x) => x.id !== it.id);
    setItems(newItems);
    setPays((prev) => prev.filter((p) => p.item_id !== it.id));
    await recomputeTotal(sel.id, newItems, sel.mode);
  };

  // ── Abonos ──────────────────────────────────────────────────────────────────
  // Rendimiento: antes `paidOf` filtraba TODA la tabla `pays` por cada renglón, y se
  // llamaba por renglón + en totalPagado/totalSaldo → O(items × pays). Ahora se suma
  // en UNA sola pasada por `pays`, agrupando por `item_id` (mismo criterio original).
  const paidByItem = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of pays) m.set(p.item_id, (m.get(p.item_id) ?? 0) + (Number(p.monto) || 0));
    return m;
  }, [pays]);
  const paidOf = (itemId: string) => round2(paidByItem.get(itemId) ?? 0);
  const saldoOf = (it: StaffPayItem) => Math.max(0, round2(Number(it.total) - paidOf(it.id)));

  const openPay = (it: StaffPayItem) => { setPayFor(it); setPMonto(String(saldoOf(it) || '')); setPMetodo('efectivo'); setPFecha(todayISO()); setPMontoCur('USD'); };
  const confirmPay = async () => {
    if (!payFor) return;
    // El abono siempre se guarda en US$: si el campo está en Bs, se convierte con la tasa BCV.
    const monto = round2(pMontoCur === 'USD' ? parseNum(pMonto) : usdFromBs(parseNum(pMonto), bcvRate || 0));
    if (monto <= 0) return toast.error('Ingresa un monto mayor a 0.');
    const { data, error } = await supabase.from('staff_pay_payments').insert({
      item_id: payFor.id, monto, metodo: pMetodo, fecha: pFecha, created_by: session?.user?.id ?? null,
    }).select().single();
    if (error) return toast.error(error.message);
    setPays((prev) => [...prev, data as StaffPayPayment]);
    setPayFor(null);
  };
  const deleteAbono = async (p: StaffPayPayment) => {
    const ok = await confirm({ title: 'Eliminar abono', message: `¿Eliminar el abono de ${usd(Number(p.monto))}?`, confirmText: 'Eliminar', cancelText: 'Cancelar' });
    if (!ok) return;
    await supabase.from('staff_pay_payments').delete().eq('id', p.id);
    setPays((prev) => prev.filter((x) => x.id !== p.id));
  };

  // ── Estado del período ──────────────────────────────────────────────────────
  const setStatus = async (status: StaffPayPeriod['status']) => {
    if (!sel) return;
    setBusy(true);
    // .select() para SABER si de verdad se actualizó (si RLS bloquea, no hay error pero
    // tampoco filas → antes parecía que "Aprobar no hacía nada"). Alert.alert no se ve en
    // web, así que los errores se muestran con confirm() (modal propio).
    const { data, error } = await supabase.from('staff_pay_periods').update({ status }).eq('id', sel.id).select();
    setBusy(false);
    if (error) { await confirm({ title: 'No se pudo cambiar el estado', message: error.message, confirmText: 'OK', cancelText: '' }); return; }
    if (!data || data.length === 0) { await confirm({ title: 'No se pudo cambiar el estado', message: 'No tienes permiso para cambiar el estado de este período (o ya no existe).', confirmText: 'OK', cancelText: '' }); return; }
    setSel({ ...sel, status });
    refetch();
  };
  // ── EDITAR EL PERÍODO: nombre y fechas (12-sep-2026) ────────────────────────
  //
  // ⚠️ SOLO EN BORRADOR, y eso NO es una limitación que se me haya olvidado.
  //    Un período aprobado o pagado está congelado a propósito: es el respaldo de
  //    lo que ya se pagó (ver el aviso del candado más abajo, que salió de un
  //    reporte del cliente del 19-ago). El camino para corregirle las fechas a
  //    uno cerrado existe y deja rastro: ↩ Reabrir, editar, y volver a aprobar.
  const [editOpen, setEditOpen] = useState(false);
  const [eName, setEName] = useState('');
  const [eFrom, setEFrom] = useState('');
  const [eTo, setETo] = useState('');

  const abrirEditar = () => {
    if (!sel) return;
    setEName(sel.name); setEFrom(sel.date_from); setETo(sel.date_to);
    setEditOpen(true);
  };

  const guardarPeriodo = async () => {
    if (!sel) return;
    const antes = { name: sel.name, date_from: sel.date_from, date_to: sel.date_to };
    const ahora = { name: limpioNombre(eName), date_from: eFrom, date_to: eTo };
    const motivo = validarPeriodo(ahora);
    if (motivo) return toast.error(motivo);
    if (!hayCambios(antes, ahora)) { setEditOpen(false); return; }

    setBusy(true);
    // ⭐ QUIÉN Y CUÁNDO, en la fila misma. El trigger de auditoría también lo
    //    registra, pero la bitácora hay que ir a buscarla: esto es lo que se ve
    //    en la pantalla del período, al lado del rango que se cambió.
    //
    //    El NOMBRE se guarda como foto además del uuid, igual que en el resto
    //    del sistema: si mañana dan de baja a esa persona, el uuid queda en null
    //    por la FK y el texto sigue diciendo quién movió las fechas.
    const marca = {
      updated_by: session?.user?.id ?? null,
      updated_by_name: fullName || null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from('staff_pay_periods')
      .update({ name: ahora.name, date_from: ahora.date_from, date_to: ahora.date_to, ...marca })
      .eq('id', sel.id).select();
    setBusy(false);
    if (error) { await confirm({ title: 'No se pudo guardar', message: error.message, confirmText: 'OK', cancelText: '' }); return; }
    // Mismo motivo que en `setStatus`: si RLS bloquea no llega error, llega una
    // respuesta sin filas, y sin esto parecería que el botón no hace nada.
    if (!data || data.length === 0) {
      await confirm({ title: 'No se pudo guardar', message: 'No tienes permiso para cambiar este período (o ya no existe).', confirmText: 'OK', cancelText: '' });
      return;
    }
    const nuevo = { ...sel, ...ahora, ...marca };
    setSel(nuevo);
    setEditOpen(false);
    refetch();

    // ⭐ LO QUE DE VERDAD IMPORTA DE ESTE CAMBIO. Mover el rango deja las
    //    cantidades de cada persona describiendo un rango que ya no existe. No
    //    se recalcula solo —cambiar en silencio un monto que alguien ya revisó
    //    es peor que dejarlo viejo— pero se pregunta en el momento, que es
    //    cuando la persona todavía tiene el cambio en la cabeza.
    if (cambiaElRango(antes, ahora)) {
      const ok = await confirm({
        title: 'Cambió el rango de fechas',
        message: avisoRecalcular(antes, ahora),
        confirmText: 'Recalcular',
        cancelText: 'Ahora no',
      });
      if (ok) await recalcularAuto({ from: ahora.date_from, to: ahora.date_to });
      else toast.info('Las cantidades quedaron como estaban. Puedes recalcular cuando quieras con 🔄 Recalcular jornadas.');
    } else {
      toast.success('Período actualizado.');
    }
  };

  const guardarTasaPeriodo = async (nuevaTasaRaw?: string | number | null) => {
    if (!sel) return;
    let tasaGuardar: number | null = null;
    if (nuevaTasaRaw !== null && nuevaTasaRaw !== undefined && String(nuevaTasaRaw).trim() !== '') {
      const val = validarTasaManual(nuevaTasaRaw);
      if (!val.ok || !val.tasa) {
        toast.error(val.error || 'Ingresa una tasa válida.');
        return;
      }
      tasaGuardar = val.tasa;
    }
    setBusy(true);
    const { data, error } = await supabase
      .from('staff_pay_periods')
      .update({ exchange_rate: tasaGuardar })
      .eq('id', sel.id)
      .select('id, exchange_rate');
    setBusy(false);
    if (error) {
      toast.error('No se pudo actualizar la tasa del período: ' + error.message);
      return;
    }
    if (!data || data.length === 0) {
      toast.error('No tienes permiso para modificar la tasa de este período.');
      return;
    }
    setSel({ ...sel, exchange_rate: tasaGuardar });
    setPeriodRateOpen(false);
    refetch();
    toast.success(
      tasaGuardar
        ? `Tasa del período fijada en ${fmtTasaCambio(tasaGuardar)}/US$`
        : 'El período ahora usa la tasa BCV del día.',
    );
  };

  const eliminarPeriodo = async () => {
    if (!sel) return;
    const ok = await confirm({ title: 'Eliminar período', message: `¿Eliminar "${sel.name}"? Se borran sus renglones y abonos.`, confirmText: 'Eliminar', cancelText: 'Cancelar' });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.from('staff_pay_periods').delete().eq('id', sel.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    setSel(null);
    refetch();
  };

  // ── PDF: recibo por persona ─────────────────────────────────────────────────
  const reciboPdf = async (it: StaffPayItem) => {
    if (!sel) return;
    const tasaP = tasaDePeriodo(sel);
    const bimo = (m: number) => (tasaP ? `${usd(m)} (${fmtMontoVes(calcularVesDesdeUsd(m, tasaP))})` : usd(m));
    const pagado = paidOf(it.id); const saldo = saldoOf(it);
    const abonos = pays.filter((p) => p.item_id === it.id).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const devBase = devengadoBaseOf(it, sel.mode);
    const hExt = horasExtrasEfectivas(it, sel.mode, sel.status);
    const pExt = precioHoraExtraOf(it);
    const mExt = montoHorasExtrasOf(it, sel.mode, sel.status);
    const dev = devengadoOf(it, sel.mode, sel.status);
    const qf = extraerQuincenaFijaNomina(it.nota);
    const html = pdfDocument({
      title: 'Recibo de pago a personal',
      subtitle: `${escHtmlNomina(it.person_name)} · ${escHtmlNomina(companyName(sel.company_id))} · ${escHtmlNomina(sel.name)}${tasaP ? ` · Tasa: ${fmtTasaCambio(tasaP)}/US$` : ''}`,
      extraCss: `table{width:100%;border-collapse:collapse;margin-top:10px;font-size:12px}
        th,td{border:1px solid #ccc;padding:6px 8px} th{background:#1E3A5F;color:#fff;text-align:left}
        .tot{font-weight:800;background:#EEF2F7} .net{font-size:20px;font-weight:800;color:#1E3A5F;text-align:right;margin-top:12px}
        .firmas{display:flex;gap:40px;margin-top:58px}
        .firmas .firma{flex:1;text-align:center}
        .firmas .firma .l{border-top:1px solid #1a1a1a;margin:0 8px;padding-top:6px;font-weight:800;color:#1E3A5F;font-size:12px}
        .firmas .firma .s{color:#777;font-size:10px;margin-top:1px}`,
      body: `
        <table><tbody>
          <tr><td>Persona</td><td style="text-align:right">${escHtmlNomina(it.person_name)}</td></tr>
          <tr><td>Cargo</td><td style="text-align:right">${escHtmlNomina(it.cargo || '—')}</td></tr>
          <tr><td>Cédula</td><td style="text-align:right">${escHtmlNomina(it.cedula || '—')}</td></tr>
          <tr><td>Empresa</td><td style="text-align:right">${escHtmlNomina(companyName(sel.company_id))}</td></tr>
          <tr><td>Período</td><td style="text-align:right">${TYPE_LABEL[sel.period_type]} · ${fmtDMY(sel.date_from)} → ${fmtDMY(sel.date_to)}</td></tr>
          <tr><td>Pago</td><td style="text-align:right">${qf ? 'Quincena fija' : MODE_LABEL[sel.mode]}</td></tr>
          ${tasaP ? `<tr><td>Tasa de cambio aplicada</td><td style="text-align:right"><b>${fmtTasaCambio(tasaP)} / US$</b></td></tr>` : ''}
          ${qf
          ? `<tr><td>Precio 📅 quincena fija</td><td style="text-align:right">${usd(qf.precioQuincena)}</td></tr>
             <tr><td>Cantidad</td><td style="text-align:right">${qf.quincenas} quinc.</td></tr>`
          : sel.mode === 'dia'
            ? `<tr><td>Precio ☀️ día / 🌙 noche</td><td style="text-align:right">${usd(Number(it.precio_dia) || 0)} / ${usd(nightPrice(it))}</td></tr>
                 <tr><td>Jornadas ☀️ día / 🌙 noche</td><td style="text-align:right">${Number(it.dias) || 0} / ${nightQty(it)}</td></tr>`
            : `<tr><td>Precio (${MODE_LABEL[sel.mode].toLowerCase()})</td><td style="text-align:right">${usd(priceOf(it, sel.mode))}</td></tr>
                 <tr><td>Cantidad</td><td style="text-align:right">${qtyOf(it, sel.mode)} ${UNIT[sel.mode]}</td></tr>`}
          ${mExt > 0 ? `<tr><td>Precio ⏱️ hora extra</td><td style="text-align:right">${usd(pExt)}</td></tr>
            <tr><td>Cantidad ⏱️ horas extras</td><td style="text-align:right">${hExt} h</td></tr>` : ''}
          ${it.source === 'auto' ? `<tr><td>Jornadas validadas / pendientes</td><td style="text-align:right">${it.jornadas_validadas} / ${it.jornadas_pendientes}</td></tr>` : ''}
        </tbody></table>
        <table><thead><tr><th>Concepto</th><th style="text-align:right">Monto (USD / Bs)</th></tr></thead>
        <tbody>
          ${mExt > 0
          ? `<tr><td>Devengado base (${escHtmlNomina(desgloseBaseTexto(it, sel.mode, usd))})</td><td style="text-align:right">${bimo(devBase)}</td></tr>
               <tr><td>+ ⏱️ Horas extras (${hExt} h × ${usd(pExt)})</td><td style="text-align:right">${bimo(mExt)}</td></tr>`
          : `<tr><td>Devengado (${escHtmlNomina(devDesc(it, sel.mode, sel.status))})</td><td style="text-align:right">${bimo(dev)}</td></tr>`}
          ${(it.bonos || []).map((l) => `<tr><td>+ Bono: ${escHtmlNomina(l.label || '—')}</td><td style="text-align:right">${bimo(l.amount)}</td></tr>`).join('')}
          ${(it.deducciones || []).map((l) => `<tr><td>− Deducción: ${escHtmlNomina(l.label || '—')}</td><td style="text-align:right">−${bimo(l.amount)}</td></tr>`).join('')}
          <tr class="tot"><td>Total a pagar</td><td style="text-align:right">${bimo(it.total)}</td></tr>
        </tbody></table>
        ${abonos.length ? `<table><thead><tr><th>Abono</th><th>Fecha</th><th>Método</th><th style="text-align:right">Monto</th></tr></thead>
          <tbody>${abonos.map((p, i) => `<tr><td>🟢 Abono ${i + 1}</td><td>${fmtDMY(p.fecha)}</td><td>${p.metodo}</td><td style="text-align:right">${bimo(p.monto)}</td></tr>`).join('')}
          <tr class="tot"><td colspan="3" style="text-align:right">Total abonado</td><td style="text-align:right">${bimo(pagado)}</td></tr></tbody></table>` : ''}
        <div class="net" style="color:#111827">Total: ${bimo(it.total)}</div>
        <div class="net">Saldo cancelado: ${bimo(saldo)}</div>
        <div class="firmas">
          <div class="firma"><div class="l">${it.person_name}</div><div class="s">Recibí conforme${it.cedula ? ' · C.I. ' + it.cedula : ''}</div></div>
          <div class="firma"><div class="l">Administración</div><div class="s">Pagado por</div></div>
        </div>`,
    });
    await exportPdf(html, `Recibo - ${it.person_name}`);
  };

  // ── PDF: todos los recibos del período (o los seleccionados/filtrados) de una sola vez ──
  const construirItemRecibo = (it: StaffPayItem): ItemReciboPagoPersonal => {
    const modo = sel?.mode ?? 'dia';
    const st = sel?.status ?? 'borrador';
    const abonos = pays
      .filter((p) => p.item_id === it.id)
      .sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    return {
      id: it.id,
      person_name: it.person_name,
      cargo: it.cargo,
      cedula: it.cedula,
      source: it.source,
      precio_hora: it.precio_hora,
      precio_dia: it.precio_dia,
      precio_noche: it.precio_noche,
      precio_semana: it.precio_semana,
      horas: it.horas,
      dias: it.dias,
      dias_noche: it.dias_noche,
      semanas: it.semanas,
      jornadas_validadas: it.jornadas_validadas,
      jornadas_pendientes: it.jornadas_pendientes,
      bonos: it.bonos,
      deducciones: it.deducciones,
      total: it.total,
      devengadoBase: devengadoBaseOf(it, modo),
      desgloseBaseTxt: desgloseBaseTexto(it, modo, usd),
      devengadoTotal: devengadoOf(it, modo, st),
      devengadoDescTxt: devDesc(it, modo, st),
      horasExtrasCant: horasExtrasEfectivas(it, modo, st),
      horasExtrasPrecio: precioHoraExtraOf(it),
      horasExtrasMonto: montoHorasExtrasOf(it, modo, st),
      precioNocheEfectivo: nightPrice(it),
      diasNocheEfectivos: nightQty(it),
      precioModoSimple: priceOf(it, modo),
      cantidadModoSimple: qtyOf(it, modo),
      quincenaFija: (() => {
        const qf = extraerQuincenaFijaNomina(it.nota);
        return qf ? { precio: qf.precioQuincena, cantidad: qf.quincenas } : null;
      })(),
      pagado: paidOf(it.id),
      saldo: saldoOf(it),
      abonos,
    };
  };

  const recibosLotePdf = async () => {
    if (!sel) return;
    const base = baseDocumentos().slice().sort((a, b) => cmpText(a.person_name, b.person_name));
    if (base.length === 0) {
      toast.info('No hay trabajadores en la selección o filtro actual para generar recibos.');
      return;
    }
    const seleccionManual = itemSelIds.size > 0;
    const { imprimibles, omitidosSinMonto } = filtrarRecibosImprimibles(
      base,
      (it) => Math.max(Number(it.total) || 0, paidOf(it.id)),
      !seleccionManual
    );
    const finales = imprimibles.length > 0 ? imprimibles : base;
    if (!seleccionManual && imprimibles.length > 0 && omitidosSinMonto.length > 0) {
      toast.info(`🧾 ${finales.length} recibo(s) listos (${omitidosSinMonto.length} en $0,00 omitido(s)). Marca sus casillas si también deseas imprimirlos.`);
    }
    const tasaP = tasaDePeriodo(sel);
    const html = armarRecibosLotePagoPersonal({
      empresaNombre: companyName(sel.company_id),
      periodoNombre: sel.name,
      periodoTipoLabel: TYPE_LABEL[sel.period_type],
      modoPago: sel.mode,
      modoLabel: MODE_LABEL[sel.mode],
      unidadModo: UNIT[sel.mode],
      fechaDesde: sel.date_from,
      fechaHasta: sel.date_to,
      tasaPeriodo: tasaP,
      items: finales.map(construirItemRecibo),
      porHoja: recibosPorHoja,
    });
    await exportPdf(html, `Recibos (${finales.length}) - ${sel.name}`);
  };

  // ── PDF: reporte del período (configurable: empresa, %, Pagado/Saldo) ───────
  const reportePdf = async () => {
    if (!sel) return;
    const base = baseDocumentos();
    const doc = construirReportePagoPersonalPdf({
      periodo: sel,
      empresaPeriodo: companyName(sel.company_id),
      items: base,
      tasaPeriodo: tasaDePeriodo(sel),
      cargoOf,
      paidOf,
      saldoOf,
      filtroNote: notaFiltro(),
      opciones: {
        empresaMembrete: repEmpresaMembrete,
        mostrarCargo: repMostrarCargo,
        mostrarPrecio: repMostrarPrecio,
        mostrarCant: repMostrarCant,
        mostrarDevengado: repMostrarDevengado,
        mostrarBonos: repMostrarBonos,
        mostrarDeducciones: repMostrarDeducc,
        mostrarPagadoYSaldo: repMostrarPagadoSaldo,
        mostrarPorcentaje: repMostrarPct,
      },
    });
    const html = pdfDocument({
      title: doc.title,
      subtitle: doc.subtitle,
      extraCss: doc.extraCss,
      body: doc.body,
      logos: doc.logos,
    });
    setReporteModalOpen(false);
    await exportPdf(html, doc.fileName);
  };

  // ── Excel: pagos del período abierto ────────────────────────────────────────
  // Lista por PERSONA lo trabajado y lo PAGADO/adeudado (no tarifas del empleado,
  // eso se ve en "Empleados"). Los montos en Bs son fórmulas referenciando la tasa
  // BCV del día (celda editable). Si hay renglones seleccionados a mano (checkbox),
  // exporta SOLO esos (p. ej. filtrar a "Inactivos/Desincorporados" y seleccionarlos);
  // si no hay ninguno seleccionado, exporta todos respetando los filtros (como ya
  // hacía antes de agregar la selección).
  //
  // La hoja sale PARTIDA POR DEPARTAMENTO. El orden de las secciones y el de la gente
  // dentro de cada una se deciden AQUÍ, no en staffXlsx: ese archivo respeta el orden
  // en que le llegan las filas, para que la pantalla y el papel no puedan discrepar.
  const exportarExcel = async () => {
    if (!sel) return;
    if (Platform.OS !== 'web') { toast.info('La descarga de Excel se hace desde el navegador (versión web).'); return; }
    const base = baseDocumentos();
    // DATOS BANCARIOS: vienen de la ficha de perfil del empleado (employees), no del
    // renglón de nómina — se buscan puntual al exportar. Van los tres que el banco
    // pide para transferir: cuenta, TITULAR y CÉDULA DEL TITULAR. El titular puede ser
    // otra persona (la cuenta de un familiar), y si el nombre/cédula no son los del
    // dueño de la cuenta el banco rechaza la transferencia — por eso no alcanza con
    // el número (pedido del cliente 19-ago-2026).
    const empIds = [...new Set(base.map((it) => it.employee_id).filter(Boolean))] as string[];
    const bancoById = new Map<string, { cuenta: string; titular: string; cedula: string }>();
    if (empIds.length) {
      const { data: emps } = await supabase
        .from('employees')
        .select('id, bank_account, bank_holder, bank_cedula')
        .in('id', empIds);
      (emps ?? []).forEach((e: any) => bancoById.set(e.id, {
        cuenta: e.bank_account ?? '', titular: e.bank_holder ?? '', cedula: e.bank_cedula ?? '',
      }));
    }
    // Si la ficha no declara titular, el titular ES el trabajador — misma regla que ya
    // usa el recibo PDF (`datosBanco` en PagoPorPersona.tsx). Sin esto la columna
    // saldría vacía para casi todos: la carga masiva de datos bancarios solo trajo
    // banco y número de cuenta.
    const bancoDe = (it: StaffPayItem) => {
      const b = (it.employee_id && bancoById.get(it.employee_id)) || { cuenta: '', titular: '', cedula: '' };
      return {
        cuenta: b.cuenta,
        titular: b.titular || it.person_name || '',
        cedulaTitular: b.cedula || it.cedula || '',
      };
    };
    // Ordena por DEPARTAMENTO (jerarquía de la empresa) y, dentro de cada uno, por
    // nombre. Se ordena antes de exportar porque staffXlsx agrupa respetando el orden
    // de llegada: si llegara desordenado, el mismo departamento saldría en dos
    // secciones separadas.
    const puestoDepto = new Map(depts.orden(base.map(deptoDe)).map((d, i) => [d, i]));
    const ordenadas = base.slice().sort((a, b) => {
      const pa = puestoDepto.get(deptoDe(a)) ?? 0, pb = puestoDepto.get(deptoDe(b)) ?? 0;
      return pa !== pb ? pa - pb : cmpText(a.person_name, b.person_name);
    });
    const ok = exportPagoPersonalXlsx(
      ordenadas.map((it) => ({
        departamento: deptoDe(it),
        nombre: it.person_name, cedula: it.cedula ?? '', cargo: it.cargo ?? '',
        ...bancoDe(it),
        dias: Number(it.dias) || 0,
        dias_noche: Number(it.dias_noche) || 0,
        horas: sel.mode === 'hora' ? (Number(it.horas) || 0) : horasExtrasEfectivas(it, sel.mode, sel.status),
        semanas: Number(it.semanas) || 0,
        devengado: devengadoOf(it, sel.mode, sel.status), bonos: sumLines(it.bonos), deducciones: sumLines(it.deducciones),
        total: Number(it.total) || 0, pagado: paidOf(it.id), saldo: saldoOf(it),
      })),
      tasaDePeriodo(sel),
      {
        periodo: sel.name, tipo: TYPE_LABEL[sel.period_type], desde: fmtDMY(sel.date_from), hasta: fmtDMY(sel.date_to),
        modo: MODE_LABEL[sel.mode], estado: sel.status.charAt(0).toUpperCase() + sel.status.slice(1),
        empresa: companyName(sel.company_id),
        cargoFiltro: itemSelIds.size
          ? `selección manual de ${itemSelIds.size} persona(s)`
          : cargoSel.size ? [...cargoSel].sort((a, b) => cmpText(a, b)).join(', ') : undefined,
        deptoFiltro: !itemSelIds.size && deptoSel.size ? depts.orden(deptoSel).join(', ') : undefined,
      }
    );
    if (!ok) toast.error('No se pudo generar el Excel.');
  };

  // Carpetas activas y archivadas
  const activeFolders = useMemo(() => ordenarCarpetasActivas(folders), [folders]);
  const archivedFolders = useMemo(() => folders.filter((f) => f.archived), [folders]);
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const agrupadoCarpetas = useMemo(
    () =>
      agruparPeriodosPorCarpetas({
        periods,
        folders,
        query: periodQuery,
        filtroVista: 'todos',
        resolverTasa: tasaDePeriodo,
        companyName,
      }),
    [periods, folders, periodQuery, tasaDePeriodo, companies],
  );

  const periodosTodosFiltrados = useMemo(() => {
    const nq = norm(periodQuery);
    const base = nq
      ? periods.filter((p) => {
          const f = p.folder_id ? folderById.get(p.folder_id) : null;
          const fn = f && !f.archived ? f.name : '';
          return (
            norm([
              p.name,
              TYPE_LABEL[p.period_type],
              fmtDMY(p.date_from),
              fmtDMY(p.date_to),
              MODE_LABEL[p.mode],
              PAGO_STATUS_META[p.status]?.label ?? p.status,
              companyName(p.company_id),
              fn,
            ].join(' ')).includes(nq)
          );
        })
      : periods;
    return base.slice().sort((a, b) => {
      const sa = a.sort_order ?? 0;
      const sb = b.sort_order ?? 0;
      if (sa !== sb) return sa - sb;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  }, [periods, periodQuery, folderById, companies]);

  const resumenSumaSeleccionada = useMemo(
    () => sumarPeriodosCarpeta(periods.filter((p) => selectedPeriodIds.has(p.id)), tasaDePeriodo),
    [periods, selectedPeriodIds, tasaDePeriodo],
  );

  const moverOrdenPeriodo = async (
    listaGrupo: ReadonlyArray<StaffPayPeriod>,
    periodId: string,
    direccion: 'subir' | 'bajar',
  ) => {
    const cambios = reordenarListaPeriodos(listaGrupo, periodId, direccion);
    if (cambios.length === 0) return;
    setSortingBusy(true);
    const results = await Promise.all(
      cambios.map((c) =>
        supabase
          .from('staff_pay_periods')
          .update({ sort_order: c.sort_order })
          .eq('id', c.id)
          .select('id'),
      ),
    );
    setSortingBusy(false);
    const errRes = results.find((r) => r.error);
    if (errRes?.error) {
      toast.error('No se pudo guardar el orden: ' + errRes.error.message);
      return;
    }
    const sinFilas = results.find((r) => !r.data || r.data.length === 0);
    if (sinFilas) {
      toast.error('No tienes permiso para reordenar estas nóminas.');
      return;
    }
    await refetch();
  };

  const toggleSelectPeriod = (id: string) => {
    setSelectedPeriodIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const abrirCrearCarpeta = () => {
    setEditingFolder(null);
    setFName('');
    setFColor(COLORES_CARPETA[0].hex);
    setFolderModalOpen(true);
  };

  const abrirEditarCarpeta = (folder: StaffPayFolder) => {
    setEditingFolder(folder);
    setFName(folder.name);
    setFColor(folder.color || COLORES_CARPETA[0].hex);
    setFolderModalOpen(true);
  };

  const crearCarpetaEnBase = async (nombreRaw: string, colorHex: string): Promise<StaffPayFolder | null> => {
    const errMsg = validarNombreCarpeta(nombreRaw, folders);
    if (errMsg) {
      toast.error(errMsg);
      return null;
    }
    const nombreLimpio = limpioNombreCarpeta(nombreRaw);
    const { data, error } = await supabase
      .from('staff_pay_folders')
      .insert({
        name: nombreLimpio,
        color: colorHex,
        archived: false,
        sort_order: 0,
        created_by: session?.user?.id ?? null,
        created_by_name: fullName || null,
      })
      .select('*');
    if (error) {
      toast.error('No se pudo crear la carpeta: ' + error.message);
      return null;
    }
    if (!data || data.length === 0) {
      toast.error('No tienes permiso para crear carpetas de nómina.');
      return null;
    }
    const creada = data[0] as StaffPayFolder;
    await refetchFolders();
    setActiveFolderTab(creada.id);
    return creada;
  };

  const guardarCarpeta = async () => {
    const errMsg = validarNombreCarpeta(fName, folders, editingFolder?.id ?? null);
    if (errMsg) { toast.error(errMsg); return; }
    const nombreLimpio = limpioNombreCarpeta(fName);
    setSavingFolder(true);
    if (editingFolder) {
      const { data, error } = await supabase
        .from('staff_pay_folders')
        .update({ name: nombreLimpio, color: fColor, updated_at: new Date().toISOString() })
        .eq('id', editingFolder.id)
        .select('id');
      setSavingFolder(false);
      if (error) return toast.error('No se pudo actualizar la carpeta: ' + error.message);
      if (!data || data.length === 0) return toast.error('No tienes permiso para editar esta carpeta.');
      setFolderModalOpen(false);
      await refetchFolders();
      toast.success(`Carpeta "${nombreLimpio}" actualizada.`);
    } else {
      const creada = await crearCarpetaEnBase(nombreLimpio, fColor);
      setSavingFolder(false);
      if (creada) {
        setFolderModalOpen(false);
        toast.success(`📁 Carpeta "${creada.name}" creada.`);
      }
    }
  };

  const archivarCarpeta = async (folder: StaffPayFolder) => {
    const ok = await confirm({
      title: 'Archivar carpeta',
      message: `¿Archivar la carpeta "${folder.name}"? Ningún período de nómina se borra: todos pasarán a "Períodos sueltos".`,
      confirmText: 'Archivar carpeta',
      cancelText: 'Cancelar',
    });
    if (!ok) return;
    setSavingFolder(true);
    const { error: errDetach } = await supabase
      .from('staff_pay_periods')
      .update({ folder_id: null })
      .eq('folder_id', folder.id);
    if (errDetach) {
      setSavingFolder(false);
      return toast.error('No se pudieron soltar los períodos de la carpeta: ' + errDetach.message);
    }
    const { data, error } = await supabase
      .from('staff_pay_folders')
      .update({ archived: true, updated_at: new Date().toISOString() })
      .eq('id', folder.id)
      .select('id');
    setSavingFolder(false);
    if (error) return toast.error('No se pudo archivar la carpeta: ' + error.message);
    if (!data || data.length === 0) return toast.error('No tienes permiso para archivar carpetas.');
    setFolderModalOpen(false);
    if (activeFolderTab === folder.id) setActiveFolderTab('todos');
    await Promise.all([refetchFolders(), refetch()]);
    toast.success(`Carpeta "${folder.name}" archivada. Sus períodos siguen intactos en Períodos sueltos.`);
  };

  const restaurarCarpeta = async (folder: StaffPayFolder) => {
    setSavingFolder(true);
    const { data, error } = await supabase
      .from('staff_pay_folders')
      .update({ archived: false, updated_at: new Date().toISOString() })
      .eq('id', folder.id)
      .select('id');
    setSavingFolder(false);
    if (error) return toast.error('No se pudo restaurar la carpeta: ' + error.message);
    if (!data || data.length === 0) return toast.error('No tienes permiso para restaurar esta carpeta.');
    await refetchFolders();
    setActiveFolderTab(folder.id);
    toast.success(`📁 Carpeta "${folder.name}" restaurada.`);
  };

  const abrirIncluirEnCarpeta = (folder: StaffPayFolder) => {
    const actuales = new Set(periods.filter((p) => p.folder_id === folder.id).map((p) => p.id));
    setAssignMode('incluir');
    setAssignTargetFolder(folder);
    setAssignSelectedPeriodIds(actuales);
    setAssignQuery('');
    setAssignNewFolderOpen(false);
    setAssignNewFolderName('');
    setAssignModalOpen(true);
  };

  const abrirMoverPeriodos = (ids: string[]) => {
    if (ids.length === 0) {
      toast.info('Selecciona al menos un período para moverlo o agruparlo.');
      return;
    }
    const firstPeriod = periods.find((p) => p.id === ids[0]);
    const sameFolder = ids.every((id) => (periods.find((p) => p.id === id)?.folder_id ?? '') === (firstPeriod?.folder_id ?? ''));
    setAssignMode('mover');
    setAssignTargetFolder(null);
    setMovePeriodIds(ids);
    setMoveTargetFolderId(sameFolder ? (firstPeriod?.folder_id ?? '') : '');
    setAssignQuery('');
    setAssignNewFolderOpen(false);
    setAssignNewFolderName('');
    setAssignModalOpen(true);
  };

  const moverPeriodoIndividual = async (periodId: string, targetFolderId: string | null) => {
    setAssignBusy(true);
    const { data, error } = await supabase
      .from('staff_pay_periods')
      .update({ folder_id: targetFolderId })
      .eq('id', periodId)
      .select('id, folder_id');
    setAssignBusy(false);
    if (error) return toast.error('No se pudo mover el período: ' + error.message);
    if (!data || data.length === 0) return toast.error('No tienes permiso para mover este período.');
    if (sel && sel.id === periodId) setSel({ ...sel, folder_id: targetFolderId });
    if (targetFolderId) setActiveFolderTab(targetFolderId);
    setSelFolderPickerOpen(false);
    await refetch();
    const fNameDest = targetFolderId ? folderById.get(targetFolderId)?.name : null;
    toast.success(fNameDest ? `📁 Período movido a "${fNameDest}".` : '📤 Período sacado a Períodos sueltos.');
  };

  const guardarAsignacionCarpeta = async () => {
    setAssignBusy(true);
    if (assignMode === 'incluir' && assignTargetFolder) {
      const targetId = assignTargetFolder.id;
      const antes = new Set(periods.filter((p) => p.folder_id === targetId).map((p) => p.id));
      const agregar = [...assignSelectedPeriodIds].filter((id) => !antes.has(id));
      const quitar = [...antes].filter((id) => !assignSelectedPeriodIds.has(id));
      if (agregar.length > 0) {
        const { data, error } = await supabase
          .from('staff_pay_periods')
          .update({ folder_id: targetId })
          .in('id', agregar)
          .select('id');
        if (error) { setAssignBusy(false); return toast.error('No se pudieron agregar períodos: ' + error.message); }
        if (!data || data.length === 0) { setAssignBusy(false); return toast.error('No tienes permiso para mover estos períodos.'); }
      }
      if (quitar.length > 0) {
        const { data, error } = await supabase
          .from('staff_pay_periods')
          .update({ folder_id: null })
          .in('id', quitar)
          .select('id');
        if (error) { setAssignBusy(false); return toast.error('No se pudieron sacar períodos: ' + error.message); }
        if (!data || data.length === 0) { setAssignBusy(false); return toast.error('No tienes permiso para mover estos períodos.'); }
      }
      setAssignBusy(false);
      setAssignModalOpen(false);
      setActiveFolderTab(targetId);
      await refetch();
      toast.success(`📁 Carpeta "${assignTargetFolder.name}" actualizada (${assignSelectedPeriodIds.size} período(s)).`);
      return;
    }

    if (assignMode === 'mover' && movePeriodIds.length > 0) {
      const destId = moveTargetFolderId || null;
      const { data, error } = await supabase
        .from('staff_pay_periods')
        .update({ folder_id: destId })
        .in('id', movePeriodIds)
        .select('id');
      setAssignBusy(false);
      if (error) return toast.error('No se pudieron mover los períodos: ' + error.message);
      if (!data || data.length === 0) return toast.error('No tienes permiso para mover estos períodos.');
      setAssignModalOpen(false);
      setSelectMode(false);
      setSelectedPeriodIds(new Set());
      if (destId) setActiveFolderTab(destId);
      await refetch();
      const destNombre = destId ? folderById.get(destId)?.name : null;
      toast.success(
        destNombre
          ? `📁 ${movePeriodIds.length} período(s) agrupado(s) en "${destNombre}".`
          : `📤 ${movePeriodIds.length} período(s) movido(s) a Períodos sueltos.`,
      );
      return;
    }
    setAssignBusy(false);
  };

  const sacarSeleccionadosDeCarpeta = async () => {
    const ids = [...selectedPeriodIds];
    if (ids.length === 0) return;
    setAssignBusy(true);
    const { data, error } = await supabase
      .from('staff_pay_periods')
      .update({ folder_id: null })
      .in('id', ids)
      .select('id');
    setAssignBusy(false);
    if (error) return toast.error('No se pudieron sacar los períodos: ' + error.message);
    if (!data || data.length === 0) return toast.error('No tienes permiso para mover estos períodos.');
    setSelectMode(false);
    setSelectedPeriodIds(new Set());
    await refetch();
    toast.success(`📤 ${ids.length} período(s) pasado(s) a Períodos sueltos.`);
  };

  const periodCandidatesAssign = useMemo(() => {
    const nq = norm(assignQuery);
    if (!nq) return periods;
    return periods.filter((p) => {
      const fNameCur = p.folder_id ? folderById.get(p.folder_id)?.name : '';
      return norm(`${p.name} ${fmtDMY(p.date_from)} ${fmtDMY(p.date_to)} ${PAGO_STATUS_META[p.status]?.label ?? p.status} ${fNameCur ?? ''}`).includes(nq);
    });
  }, [periods, assignQuery, folderById]);

  const crearCarpetaInlineEnNuevoPeriodo = async () => {
    setCCreatingFolder(true);
    const creada = await crearCarpetaEnBase(cNewFolderName, COLORES_CARPETA[0].hex);
    setCCreatingFolder(false);
    if (creada) {
      setCFolderId(creada.id);
      setCNewFolderName('');
      setCNewFolderOpen(false);
      toast.success(`📁 Carpeta "${creada.name}" creada y seleccionada.`);
    }
  };

  const crearCarpetaInlineEnMover = async () => {
    setAssignBusy(true);
    const creada = await crearCarpetaEnBase(assignNewFolderName, COLORES_CARPETA[0].hex);
    setAssignBusy(false);
    if (creada) {
      setMoveTargetFolderId(creada.id);
      setAssignNewFolderName('');
      setAssignNewFolderOpen(false);
      toast.success(`📁 Carpeta "${creada.name}" creada y seleccionada.`);
    }
  };

  const totalPagado = useMemo(() => (sel ? round2(items.reduce((s, it) => s + paidOf(it.id), 0)) : 0), [items, pays, sel]);
  const totalSaldo = useMemo(() => (sel ? round2(items.reduce((s, it) => s + saldoOf(it), 0)) : 0), [items, pays, sel]);

  // Renglones que pasan la pestaña de estado/grupo activa (Activos, Plantilla, Carbozulia, CDT, etc.)
  const itemsPorEstado = useMemo(
    () => items.filter((it) => pasaFiltroEstado(it.employee_id, estadoSel, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo)),
    [items, estadoSel, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo],
  );

  // Conteos por pestaña de estado/grupo para mostrar en cada chip.
  const estadoCounts = useMemo(() => {
    const counts: Record<string, number> = {
      activos: 0,
      plantilla: 0,
      todos: items.length,
      inactivos: 0,
      carbozulia: 0,
      seguridad: 0,
    };
    gruposConfig.forEach((g) => { counts[g.id] = 0; });
    items.forEach((it) => {
      if (pasaFiltroEstado(it.employee_id, 'activos', itemEmployeeStatus, statusLoaded, itemEmployeeGrupo)) counts.activos++;
      if (pasaFiltroEstado(it.employee_id, 'plantilla', itemEmployeeStatus, statusLoaded, itemEmployeeGrupo)) counts.plantilla++;
      if (pasaFiltroEstado(it.employee_id, 'inactivos', itemEmployeeStatus, statusLoaded, itemEmployeeGrupo)) counts.inactivos++;
      gruposConfig.forEach((g) => {
        if (pasaFiltroEstado(it.employee_id, g.id, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo)) {
          counts[g.id] = (counts[g.id] ?? 0) + 1;
        }
      });
    });
    return counts;
  }, [items, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo, gruposConfig]);

  const enVistaApartadoInactivos = estadoSel === 'apartado_inactivos';
  const enPeriodoEmpIds = useMemo(
    () => new Set(items.map((i) => i.employee_id).filter((id): id is string => !!id)),
    [items],
  );
  const deptoDeEmpleadoInactivo = useCallback(
    (e: EmpleadoInactivoCatalogo) => {
      const deptFicha = (e.department || '').trim();
      if (deptFicha) {
        const inferidoCargo = deptsSinTab.de(e.cargo, null);
        const canonFicha = deptsSinTab.de(null, deptFicha);
        if (canonFicha !== SIN_DEPARTAMENTO && canonFicha !== inferidoCargo) {
          return depts.de(null, deptFicha);
        }
      }
      return depts.de(e.cargo, deptFicha || null);
    },
    [depts, deptsSinTab],
  );
  const resumenApartadoInac = useMemo(
    () =>
      resumirApartadoInactivos({
        inactivos: inactivosCatalogo,
        gruposConfig,
        enPeriodoEmployeeIds: enPeriodoEmpIds,
        deptoDeEmpleado: deptoDeEmpleadoInactivo,
      }),
    [inactivosCatalogo, gruposConfig, enPeriodoEmpIds, deptoDeEmpleadoInactivo],
  );
  const apartadoInacFiltrado = useMemo(
    () =>
      filtrarCatalogoInactivos({
        inactivos: inactivosCatalogo,
        grupoDeId: resumenApartadoInac.grupoDeId,
        inactivoGrupoSel,
        enPeriodoEmployeeIds: enPeriodoEmpIds,
        empresaSel,
        deptoSel,
        cargoSel,
        query: personaQuery,
        cargoOf,
        deptoDeEmpleado: deptoDeEmpleadoInactivo,
      }),
    [inactivosCatalogo, resumenApartadoInac.grupoDeId, inactivoGrupoSel, enPeriodoEmpIds, empresaSel, deptoSel, cargoSel, personaQuery, cargoOf, deptoDeEmpleadoInactivo],
  );

  // Cargos presentes en la pestaña activa del período (para el filtro) y personal ya filtrado.
  const cargosDisponibles = useMemo(() => {
    const m = new Map<string, number>();
    if (enVistaApartadoInactivos) {
      inactivosCatalogo.forEach((e) => { const d = cargoOf(e.cargo); m.set(d, (m.get(d) ?? 0) + 1); });
    } else {
      itemsPorEstado.forEach((it) => { const d = cargoOf(it.cargo); m.set(d, (m.get(d) ?? 0) + 1); });
    }
    return [...m.entries()].map(([cargo, count]) => ({ cargo, count })).sort((a, b) => cmpText(a.cargo, b.cargo));
  }, [enVistaApartadoInactivos, inactivosCatalogo, itemsPorEstado, cargoOf]);

  // DEPARTAMENTO de un renglón. Se resuelve en vivo con el tabulador (por cargo) y la
  // ficha (por persona). Si en la ficha del empleado se asignó explícitamente un área/departamento
  // distinto al inferido por defecto de su cargo, se respeta ese cambio de área unificándolo
  // con las etiquetas del tabulador.
  const deptoDe = useCallback(
    (it: StaffPayItem) => {
      const deptFicha = it.employee_id ? itemEmployeeDepto.get(it.employee_id) : null;
      if (deptFicha && deptFicha.trim()) {
        const inferidoCargo = deptsSinTab.de(it.cargo, null);
        const canonFicha = deptsSinTab.de(null, deptFicha);
        if (canonFicha !== SIN_DEPARTAMENTO && canonFicha !== inferidoCargo) {
          return depts.de(null, deptFicha);
        }
      }
      return depts.de(it.cargo, deptFicha);
    },
    [depts, deptsSinTab, itemEmployeeDepto],
  );
  // Empresa de nómina de cada renglón (`employees.payroll_company_id` → `payroll_companies.name`).
  const empresaDe = useCallback(
    (it: StaffPayItem) => nombreEmpresaNominaDe(it.employee_id ? itemEmployeeEmpresaNomina.get(it.employee_id) : null),
    [itemEmployeeEmpresaNomina],
  );
  const empresasDisponibles = useMemo(
    () =>
      enVistaApartadoInactivos
        ? contarEmpresasNominaDisponibles(inactivosCatalogo, (e) => nombreEmpresaNominaDe(e.payroll_company_name))
        : contarEmpresasNominaDisponibles(itemsPorEstado, empresaDe),
    [enVistaApartadoInactivos, inactivosCatalogo, itemsPorEstado, empresaDe],
  );

  // Buckets disjuntos para el Reporte General Consolidado por Empresas / Grupos
  const gruposConsolidado = useMemo(() => {
    if (!sel || consCriterio === 'gt_lic') return [];
    return construirGruposConsolidadoNomina({
      items,
      mode: sel.mode,
      status: sel.status,
      criterio: consCriterio,
      gruposConfig,
      statusById: itemEmployeeStatus,
      statusLoaded,
      grupoById: itemEmployeeGrupo,
      empresaDe,
      cargoOf,
    });
  }, [sel, items, consCriterio, gruposConfig, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo, empresaDe, cargoOf]);

  // Buckets Golden Touch / Compartidos / Liccione para el período abierto
  const entriesPeriodoActualGtLic = useMemo<ItemConPeriodoDistribucion[]>(() => {
    if (!sel) return [];
    const tasaP = tasaDePeriodo(sel);
    const stP = (sel.status ?? 'borrador') as StatusPeriodoNomina;
    return items.map((item) => ({
      item,
      periodName: sel.name,
      mode: sel.mode,
      status: stP,
      tasa: tasaP,
    }));
  }, [sel, items, tasaDePeriodo]);

  const bucketsGtLicActual = useMemo(
    () =>
      agruparPorDistribucionGtLic({
        entries: entriesPeriodoActualGtLic,
        empresaFichaDe: (it) => (it.employee_id ? itemEmployeeEmpresaNomina.get(it.employee_id) : null),
        mapaGuardado: mapaDistGtLic,
        soloConMonto: true,
      }),
    [entriesPeriodoActualGtLic, itemEmployeeEmpresaNomina, mapaDistGtLic],
  );

  const asignarEmpresaGtLicPersona = async (
    it: Pick<StaffPayItem, 'employee_id' | 'person_name'>,
    empresa: EmpresaDistribucionAsignable,
  ) => {
    const next: MapaDistribucionGtLic = {
      byEmployeeId: { ...mapaDistGtLic.byEmployeeId },
      byName: { ...mapaDistGtLic.byName },
    };
    if (it.employee_id) next.byEmployeeId[it.employee_id] = empresa;
    const nk = claveNombrePersona(it.person_name);
    if (nk) next.byName[nk] = empresa;
    setMapaDistGtLicLocal(next);
    setGtLicSaving(true);
    const res = await guardarMapaDistribucionGtLic(next);
    setGtLicSaving(false);
    if (!res.ok && res.error) {
      toast.info(res.error);
    }
  };

  const seleccionInicialConsolidado = useCallback(
    (lista: ReturnType<typeof construirGruposConsolidadoNomina>, criterio: CriterioAgrupacionConsolidado) => {
      if (criterio === 'grupos') {
        const apartadosConMonto = lista.filter((g) => g.esGrupoApartado && g.totalUsd > 0);
        if (apartadosConMonto.length > 0) return new Set(apartadosConMonto.map((g) => g.id));
        const conMonto = lista.filter((g) => g.totalUsd > 0);
        if (conMonto.length > 0) return new Set(conMonto.map((g) => g.id));
        const apartadosConGente = lista.filter((g) => g.esGrupoApartado && g.personas > 0);
        if (apartadosConGente.length > 0) return new Set(apartadosConGente.map((g) => g.id));
      }
      const conGente = lista.filter((g) => g.personas > 0);
      return new Set((conGente.length > 0 ? conGente : lista).map((g) => g.id));
    },
    [],
  );

  const abrirConsolidadoModal = () => {
    if (!sel) return;
    const listaGrupos = construirGruposConsolidadoNomina({
      items,
      mode: sel.mode,
      status: sel.status,
      criterio: 'grupos',
      gruposConfig,
      statusById: itemEmployeeStatus,
      statusLoaded,
      grupoById: itemEmployeeGrupo,
      empresaDe,
      cargoOf,
    });
    const apartadosConMonto = listaGrupos.some((g) => g.esGrupoApartado && g.totalUsd > 0);
    const plantillaConMonto = listaGrupos.some((g) => g.id === 'plantilla' && g.totalUsd > 0);
    // Si es Nómina General (todo el monto vive en Plantilla base y los apartados están en $0),
    // abrimos directo en Golden Touch / Compartidos / Liccione.
    const criterioInicial: CriterioAgrupacionConsolidado | 'gt_lic' =
      !apartadosConMonto && plantillaConMonto ? 'gt_lic' : 'grupos';
    setConsCriterio(criterioInicial);
    setConsSelectedIds(seleccionInicialConsolidado(listaGrupos, 'grupos'));
    setGtLicEmpSel(new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']));
    setConsOcultarEnCero(false);
    setConsolidadoModalOpen(true);
  };

  const cambiarCriterioConsolidado = (nuevo: CriterioAgrupacionConsolidado | 'gt_lic') => {
    if (!sel || nuevo === consCriterio) return;
    setConsCriterio(nuevo);
    if (nuevo === 'gt_lic') {
      setGtLicEmpSel(new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']));
      return;
    }
    const listaNueva = construirGruposConsolidadoNomina({
      items,
      mode: sel.mode,
      status: sel.status,
      criterio: nuevo,
      gruposConfig,
      statusById: itemEmployeeStatus,
      statusLoaded,
      grupoById: itemEmployeeGrupo,
      empresaDe,
      cargoOf,
    });
    setConsSelectedIds(seleccionInicialConsolidado(listaNueva, nuevo));
  };

  const consolidadoEmpresasPdf = async (modo: ModoConsolidadoEmpresas) => {
    if (!sel) return;
    if (consCriterio === 'gt_lic') {
      const docGt = construirPdfCombinadoGtLic({
        periodos: [sel],
        entries: entriesPeriodoActualGtLic,
        empresaFichaDe: (it) => (it.employee_id ? itemEmployeeEmpresaNomina.get(it.employee_id) : null),
        mapaGuardado: mapaDistGtLic,
        cargoOf,
        tasaReferencia: tasaDePeriodo(sel),
        opciones: {
          empresasIncluidas: gtLicEmpSel,
          incluirDetallePersonal: modo === 'detallado',
          incluirProrrateo5050: gtLicProrrateo,
          mostrarPrecioYCant: gtLicMostrarPC,
          saltoPaginaAntesDetalle: true,
        },
      });
      if (docGt.totalPersonas === 0) {
        toast.info('No hay personal con monto en las empresas seleccionadas (Golden Touch / Compartidos / Liccione).');
        return;
      }
      const html = pdfDocument({
        title: docGt.title,
        subtitle: docGt.subtitle,
        extraCss: docGt.extraCss,
        body: docGt.body,
        logos: docGt.logos,
      });
      setConsolidadoModalOpen(false);
      await exportPdf(html, docGt.fileName);
      return;
    }

    if (consSelectedIds.size === 0) {
      toast.info('Selecciona al menos una empresa o grupo para generar el reporte consolidado.');
      return;
    }
    const doc = construirReporteConsolidadoEmpresasPdf({
      periodo: sel,
      empresaPeriodo: companyName(sel.company_id),
      gruposDisponibles: gruposConsolidado,
      selectedIds: consSelectedIds,
      tasaPeriodo: tasaDePeriodo(sel),
      totalPeriodoUsd: Number(sel.total_amount) || 0,
      criterio: consCriterio,
      opciones: {
        modo,
        empresaMembrete: consEmpresaMembrete,
        orden: consOrden,
        ocultarEnCero: consOcultarEnCero,
      },
    });
    if (doc.gruposIncluidos.length === 0) {
      toast.info('Ninguna de las empresas seleccionadas cumple el filtro actual (ej. todas están en $0,00).');
      return;
    }
    const html = pdfDocument({
      title: doc.title,
      subtitle: doc.subtitle,
      extraCss: doc.extraCss,
      body: doc.body,
      logos: doc.logos,
    });
    setConsolidadoModalOpen(false);
    await exportPdf(html, doc.fileName);
  };

  // ── Reporte Consolidado de Nóminas seleccionadas (lista «Por período») ─────
  const abrirConsolidadoNominasModal = (opts?: { preseleccion?: Iterable<string>; carpetaInicial?: 'todas' | 'sueltos' | string; tituloSugerido?: string }) => {
    const pre = opts?.preseleccion ? new Set(opts.preseleccion) : new Set(selectedPeriodIds);
    setConsNomSelIds(pre);
    setConsNomQuery('');
    setConsNomFolder(opts?.carpetaInicial ?? (activeFolderTab === 'todos' ? 'todas' : activeFolderTab));
    setConsNomStatus('todos');
    setConsNomTitulo(opts?.tituloSugerido ?? '');
    setConsNomOcultarCero(false);
    setConsNomConGtLic(false);
    setConsNomGtLicDetalle(true);
    setGtLicEmpSel(new Set(['golden', 'compartidos', 'liccione', 'sin_asignar']));
    setConsNomModalOpen(true);
  };

  const consNomCandidatos = useMemo(
    () =>
      filtrarPeriodosParaConsolidado({
        periods: periodosTodosFiltrados.length && !periodQuery.trim() ? periodosTodosFiltrados : periods,
        folderById,
        query: consNomQuery,
        folderFilter: consNomFolder,
        statusFilter: consNomStatus,
      }),
    [periodosTodosFiltrados, periodQuery, periods, folderById, consNomQuery, consNomFolder, consNomStatus],
  );

  const consNomSeleccionados = useMemo(
    () => periods.filter((p) => consNomSelIds.has(p.id)),
    [periods, consNomSelIds],
  );

  const generarConsolidadoNominasPdf = async (modo: ModoConsolidadoNominas) => {
    if (consNomSeleccionados.length === 0) {
      toast.info('Selecciona al menos una nómina para generar el reporte consolidado.');
      return;
    }

    if (consNomConGtLic) {
      setConsNomBusy(true);
      try {
        const periodIds = consNomSeleccionados.map((p) => p.id);
        const { data: rowsItems, error: errItems } = await supabase
          .from('staff_pay_items')
          .select('*')
          .in('period_id', periodIds);
        if (errItems) {
          toast.error('No se pudo cargar el personal de las nóminas seleccionadas: ' + errItems.message);
          return;
        }
        const rawItems = (rowsItems ?? []) as StaffPayItem[];
        const empIds = Array.from(new Set(rawItems.map((i) => i.employee_id).filter((id): id is string => !!id)));
        const empFichaMap = new Map<string, string>();
        if (empIds.length > 0) {
          const { data: empsData } = await supabase
            .from('employees')
            .select('id, payroll_company_id, payroll_company:payroll_company_id(name)')
            .in('id', empIds);
          (empsData ?? []).forEach((e: any) => {
            const embName = Array.isArray(e.payroll_company) ? e.payroll_company[0]?.name : e.payroll_company?.name;
            const pcName = embName || (e.payroll_company_id ? (payrollCompanies ?? []).find((c) => c.id === e.payroll_company_id)?.name : undefined);
            if (pcName && !String(pcName).startsWith('__')) empFichaMap.set(e.id, String(pcName));
          });
        }
        const periodById = new Map(consNomSeleccionados.map((p) => [p.id, p]));
        const entries: ItemConPeriodoDistribucion[] = rawItems.map((it) => {
          const per = periodById.get(it.period_id);
          return {
            item: it,
            periodName: per?.name ?? 'Nómina',
            mode: per?.mode ?? 'dia',
            status: (per?.status ?? 'borrador') as StatusPeriodoNomina,
            tasa: per ? tasaDePeriodo(per) : null,
          };
        });

        const incluirDetalle = modo === 'detallado' && consNomGtLicDetalle;

        // Si solo seleccionó 1 período con el check Golden/Liccione/Compartidos,
        // armamos el PDF unificado limpio directo con los 3 informes combinados.
        if (consNomSeleccionados.length === 1) {
          const unico = consNomSeleccionados[0];
          const docGt = construirPdfCombinadoGtLic({
            titulo: consNomTitulo || undefined,
            periodos: [unico],
            entries,
            empresaFichaDe: (it) => (it.employee_id ? empFichaMap.get(it.employee_id) : null),
            mapaGuardado: mapaDistGtLic,
            cargoOf,
            tasaReferencia: tasaDePeriodo(unico),
            opciones: {
              empresasIncluidas: gtLicEmpSel,
              incluirDetallePersonal: incluirDetalle,
              incluirProrrateo5050: gtLicProrrateo,
              mostrarPrecioYCant: gtLicMostrarPC,
              saltoPaginaAntesDetalle: true,
            },
          });
          if (docGt.totalPersonas === 0) {
            toast.info('No hay personal con monto en las empresas seleccionadas para esa nómina.');
            return;
          }
          const html = pdfDocument({
            title: docGt.title,
            subtitle: docGt.subtitle,
            extraCss: docGt.extraCss,
            body: docGt.body,
            logos: docGt.logos,
          });
          setConsNomModalOpen(false);
          await exportPdf(html, docGt.fileName);
          return;
        }

        // Si seleccionó varias nóminas, combinamos la tabla consolidada de nóminas +
        // el bloque unificado Golden Touch / Compartidos / Liccione en un mismo PDF.
        const docBase = construirReporteConsolidadoNominasPdf({
          periods: consNomSeleccionados,
          folderById,
          resolverTasa: tasaDePeriodo,
          empresaBase: EMPLEADOR,
          opciones: {
            modo,
            empresaMembrete: consNomMembrete,
            orden: consNomOrden,
            tituloPersonalizado: consNomTitulo,
            ocultarEnCero: consNomOcultarCero,
          },
        });
        if (docBase.filas.length === 0) {
          toast.info('Ninguna de las nóminas seleccionadas cumple el filtro actual (ej. todas están en $0,00).');
          return;
        }
        const buckets = agruparPorDistribucionGtLic({
          entries,
          empresaFichaDe: (it) => (it.employee_id ? empFichaMap.get(it.employee_id) : null),
          mapaGuardado: mapaDistGtLic,
          soloConMonto: true,
        });
        const bloqueGt = renderBloqueDistribucionGtLic({
          buckets,
          cargoOf,
          encabezadoSeccion: '🤝 Distribución consolidada: Golden Touch · Compartidos · Liccione',
          opciones: {
            empresasIncluidas: gtLicEmpSel,
            incluirDetallePersonal: incluirDetalle,
            incluirProrrateo5050: gtLicProrrateo,
            mostrarPrecioYCant: gtLicMostrarPC,
            saltoPaginaAntesDetalle: false,
            mostrarColumnaPeriodo: true,
          },
        });
        const bodyCombinado = `${docBase.body}<div class="ch gt-page-break">${bloqueGt.html}</div>`;
        const html = pdfDocument({
          title: docBase.title,
          subtitle: docBase.subtitle,
          extraCss: `${docBase.extraCss}\n${CSS_DISTRIBUCION_GT_LIC}`,
          body: bodyCombinado,
          logos: { ...docBase.logos, golden: true },
        });
        setConsNomModalOpen(false);
        await exportPdf(html, `${docBase.fileName} - Golden y Liccione`);
      } finally {
        setConsNomBusy(false);
      }
      return;
    }

    const doc = construirReporteConsolidadoNominasPdf({
      periods: consNomSeleccionados,
      folderById,
      resolverTasa: tasaDePeriodo,
      empresaBase: EMPLEADOR,
      opciones: {
        modo,
        empresaMembrete: consNomMembrete,
        orden: consNomOrden,
        tituloPersonalizado: consNomTitulo,
        ocultarEnCero: consNomOcultarCero,
      },
    });
    if (doc.filas.length === 0) {
      toast.info('Ninguna de las nóminas seleccionadas cumple el filtro actual (ej. todas están en $0,00).');
      return;
    }
    const html = pdfDocument({
      title: doc.title,
      subtitle: doc.subtitle,
      extraCss: doc.extraCss,
      body: doc.body,
      logos: doc.logos,
    });
    setConsNomModalOpen(false);
    await exportPdf(html, doc.fileName);
  };

  // Departamentos presentes en la pestaña activa del período, en el ORDEN de la jerarquía (no A→Z) para
  // que el filtro y el Excel se lean igual.
  const deptosDisponibles = useMemo(() => {
    const m = new Map<string, number>();
    if (enVistaApartadoInactivos) {
      inactivosCatalogo.forEach((e) => { const d = deptoDeEmpleadoInactivo(e); m.set(d, (m.get(d) ?? 0) + 1); });
    } else {
      itemsPorEstado.forEach((it) => { const d = deptoDe(it); m.set(d, (m.get(d) ?? 0) + 1); });
    }
    return depts.orden(m.keys()).map((depto) => ({ depto, count: m.get(depto) ?? 0 }));
  }, [enVistaApartadoInactivos, inactivosCatalogo, deptoDeEmpleadoInactivo, itemsPorEstado, deptoDe, depts]);

  const criterioFamiliaPer = useMemo<CriterioFiltroFamilia>(
    () => ({ carga: filtroCargaPer, hijos: filtroHijosPer }),
    [filtroCargaPer, filtroHijosPer]
  );
  const tieneFiltroFamiliaPer = useMemo(() => hayFiltroFamiliaActivo(criterioFamiliaPer), [criterioFamiliaPer]);
  const resumenFamiliaPer = useMemo(
    () => contarResumenCargaFamiliar(itemsPorEstado, cargaFamiliarDeItem),
    [itemsPorEstado, cargaFamiliarDeItem]
  );

  const itemsShown = useMemo(() => {
    if (enVistaApartadoInactivos) {
      return items
        .filter((it) => !!it.employee_id && apartadoInacFiltrado.enPeriodoIds.has(it.employee_id))
        .filter((it) => cumpleFiltroCargaFamiliarEHijos(cargaFamiliarDeItem(it), criterioFamiliaPer));
    }
    const nq = norm(personaQuery);
    return filtrarItemsPorEmpresasNomina(items, empresaSel, empresaDe)
      .filter((it) => !cargoSel.size || cargoSel.has(cargoOf(it.cargo)))
      .filter((it) => !deptoSel.size || deptoSel.has(deptoDe(it)))
      .filter((it) => cumpleFiltroCargaFamiliarEHijos(cargaFamiliarDeItem(it), criterioFamiliaPer))
      .filter((it) => !nq || norm(it.person_name).includes(nq) || norm(it.cedula ?? '').includes(nq) || norm(it.cargo ?? '').includes(nq))
      // ⚠️ La regla vive en src/lib/staffPayEstado.ts (función pura, con test propio).
      //    NO la reimplementes aquí: el bug del 20-ago-2026 fue exactamente eso —
      //    "sin estado" se trataba como "pasa todos los filtros", así que los renglones
      //    sin ficha salían a la vez en Activos y en Inactivos/Desincorporados.
      .filter((it) => pasaFiltroEstado(it.employee_id, estadoSel, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo));
  }, [enVistaApartadoInactivos, apartadoInacFiltrado.enPeriodoIds, items, empresaSel, empresaDe, cargoSel, deptoSel, deptoDe, cargoOf, cargaFamiliarDeItem, criterioFamiliaPer, personaQuery, estadoSel, itemEmployeeStatus, itemEmployeeGrupo, statusLoaded]);

  const totalMostrado = useMemo(
    () => (sel ? round2(itemsShown.reduce((s, it) => s + Number(it.total || 0), 0)) : 0),
    [itemsShown, sel],
  );

  // ── 📅 Modal masivo / copia paralela / reversión de Quincena Fija ───────────
  const abrirQfBatchModal = () => {
    if (!sel) return;
    const scopeIni: 'con_monto' | 'vista' | 'seleccion' =
      itemSelIds.size > 0
        ? 'seleccion'
        : items.some((it) => round2(Number(it.total) || 0) > 0)
          ? 'con_monto'
          : 'vista';
    setQfScope(scopeIni);
    setQfQuery('');
    const preciosInit: Record<string, string> = {};
    items.forEach((it) => {
      const sug = precioQuincenaSugeridoDe(it);
      preciosInit[it.id] = sug > 0 ? String(sug) : '';
    });
    setQfPrices(preciosInit);
    setQfBatchOpen(true);
  };

  const qfItemsBase = useMemo(() => {
    if (qfScope === 'seleccion' && itemSelIds.size > 0) {
      return items.filter((it) => itemSelIds.has(it.id));
    }
    if (qfScope === 'con_monto') {
      return items.filter((it) => round2(Number(it.total) || 0) > 0 || Boolean(extraerQuincenaFijaNomina(it.nota)));
    }
    return itemsShown;
  }, [qfScope, items, itemSelIds, itemsShown]);

  const aplicarQfEnPeriodoActual = async () => {
    if (!sel || sel.status !== 'borrador') return;
    const targets = qfItemsBase.filter((it) => parseNum(qfPrices[it.id] ?? '') > 0);
    if (targets.length === 0) {
      toast.info('Define al menos una tarifa de quincena fija mayor a $0 para aplicar.');
      return;
    }
    setQfBusy(true);
    try {
      const updatedById = new Map<string, StaffPayItem>();
      const empUpdates: { id: string; precio_quincena: number }[] = [];
      for (const it of targets) {
        const precioQ = redondearTarifaNomina(parseNum(qfPrices[it.id] ?? ''));
        const qfPrev = extraerQuincenaFijaNomina(it.nota);
        const cantQ = qfPrev ? qfPrev.quincenas : 1;
        const notaNueva = inyectarQuincenaFijaEnNota(it.nota, precioQ, cantQ);
        const merged: StaffPayItem = { ...it, overridden: true, nota: notaNueva };
        const dev = devengadoOf(merged, sel.mode, 'borrador');
        const tot = totalOf(merged, sel.mode, 'borrador');
        const { error } = await supabase
          .from('staff_pay_items')
          .update({ nota: notaNueva, overridden: true, devengado: dev, total: tot })
          .eq('id', it.id);
        if (error) {
          toast.error(`Error al actualizar ${it.person_name}: ${error.message}`);
          return;
        }
        updatedById.set(it.id, { ...merged, devengado: dev, total: tot });
        if (it.employee_id && precioQ > 0) empUpdates.push({ id: it.employee_id, precio_quincena: precioQ });
      }
      // Guardar precio_quincena en la ficha de los empleados para futuras quincenas
      if (puedeTarifa && empUpdates.length > 0) {
        await Promise.all(
          empUpdates.map((u) =>
            supabase.from('employees').update({ precio_quincena: u.precio_quincena }).eq('id', u.id),
          ),
        );
        setItemEmployeeRecord((prev) => {
          const next = new Map(prev);
          empUpdates.forEach((u) => {
            const cur = next.get(u.id);
            if (cur) next.set(u.id, { ...cur, precio_quincena: u.precio_quincena });
          });
          return next;
        });
      }
      const nextItems = items.map((it) => updatedById.get(it.id) ?? it);
      setItems(nextItems);
      await recomputeTotal(sel.id, nextItems, sel.mode);
      setQfBatchOpen(false);
      toast.success(`📅 Quincena fija aplicada a ${targets.length} trabajador(es). Tus días y tarifas por día siguen guardados.`);
    } finally {
      setQfBusy(false);
    }
  };

  const revertirQfEnPeriodoActual = async () => {
    if (!sel || sel.status !== 'borrador') return;
    const targets = qfItemsBase.filter((it) => Boolean(extraerQuincenaFijaNomina(it.nota)));
    if (targets.length === 0) {
      toast.info('Ningún trabajador en el alcance actual está en Quincena fija.');
      return;
    }
    setQfBusy(true);
    try {
      const updatedById = new Map<string, StaffPayItem>();
      for (const it of targets) {
        const notaLimpia = quitarQuincenaFijaDeNota(it.nota) || null;
        const merged: StaffPayItem = { ...it, nota: notaLimpia };
        const dev = devengadoOf(merged, sel.mode, 'borrador');
        const tot = totalOf(merged, sel.mode, 'borrador');
        const { error } = await supabase
          .from('staff_pay_items')
          .update({ nota: notaLimpia, devengado: dev, total: tot })
          .eq('id', it.id);
        if (error) {
          toast.error(`Error al revertir ${it.person_name}: ${error.message}`);
          return;
        }
        updatedById.set(it.id, { ...merged, devengado: dev, total: tot });
      }
      const nextItems = items.map((it) => updatedById.get(it.id) ?? it);
      setItems(nextItems);
      await recomputeTotal(sel.id, nextItems, sel.mode);
      setQfBatchOpen(false);
      toast.success(`↩ ${targets.length} trabajador(es) volvieron a ${MODE_LABEL[sel.mode]} con sus jornadas intactas.`);
    } finally {
      setQfBusy(false);
    }
  };

  const crearCopiaParalelaQuincenaFija = async () => {
    if (!sel) return;
    const targetIds = new Set(qfItemsBase.filter((it) => parseNum(qfPrices[it.id] ?? '') > 0).map((it) => it.id));
    if (targetIds.size === 0) {
      toast.info('Define al menos una tarifa de quincena fija mayor a $0 para crear la copia.');
      return;
    }
    setQfBusy(true);
    try {
      const nombreCopia = sel.name.toUpperCase().includes('QUINCENA FIJA')
        ? `${sel.name} (COPIA)`
        : `${sel.name} (QUINCENA FIJA)`;
      const payloadPer: Record<string, any> = {
        company_id: sel.company_id,
        folder_id: sel.folder_id ?? null,
        name: nombreCopia,
        period_type: sel.period_type,
        date_from: sel.date_from,
        date_to: sel.date_to,
        mode: sel.mode,
        only_validated: sel.only_validated,
        status: 'borrador',
        total_amount: 0,
        exchange_rate: sel.exchange_rate ?? null,
        created_by: session?.user?.id ?? null,
      };
      const { data: nuevoPer, error: errPer } = await supabase
        .from('staff_pay_periods')
        .insert(payloadPer)
        .select('*')
        .single();
      if (errPer || !nuevoPer) {
        toast.error('No se pudo crear la copia paralela: ' + (errPer?.message || 'error'));
        return;
      }
      const rowsInsert = items.map((it) => {
        let notaFinal = it.nota;
        let overridden = it.overridden;
        if (targetIds.has(it.id)) {
          const precioQ = redondearTarifaNomina(parseNum(qfPrices[it.id] ?? ''));
          const qfPrev = extraerQuincenaFijaNomina(it.nota);
          notaFinal = inyectarQuincenaFijaEnNota(it.nota, precioQ, qfPrev ? qfPrev.quincenas : 1);
          overridden = true;
        }
        const merged: StaffPayItem = { ...it, nota: notaFinal, overridden };
        const dev = devengadoOf(merged, sel.mode, 'borrador');
        const tot = totalOf(merged, sel.mode, 'borrador');
        return {
          period_id: nuevoPer.id,
          employee_id: it.employee_id,
          cedula: it.cedula,
          person_name: it.person_name,
          cargo: it.cargo,
          source: it.source,
          precio_hora: it.precio_hora,
          precio_dia: it.precio_dia,
          precio_noche: it.precio_noche,
          precio_semana: it.precio_semana,
          dias: it.dias,
          dias_noche: it.dias_noche,
          horas: it.horas,
          semanas: it.semanas,
          jornadas_validadas: it.jornadas_validadas,
          jornadas_pendientes: it.jornadas_pendientes,
          overridden,
          devengado: dev,
          bonos: it.bonos ?? [],
          deducciones: it.deducciones ?? [],
          total: tot,
          nota: notaFinal,
        };
      });
      if (rowsInsert.length > 0) {
        const { error: errIns } = await supabase.from('staff_pay_items').insert(rowsInsert);
        if (errIns) {
          toast.error('Período creado pero falló la carga del personal: ' + errIns.message);
          return;
        }
      }
      const totalCopia = round2(rowsInsert.reduce((s, r) => s + (Number(r.total) || 0), 0));
      await supabase.from('staff_pay_periods').update({ total_amount: totalCopia }).eq('id', nuevoPer.id);
      await refetch();
      setQfBatchOpen(false);
      toast.success(`📋 Copia "${nombreCopia}" creada (${targetIds.size} en quincena fija · ${usd(totalCopia)}). El período original quedó intacto.`);
      openDetail({ ...(nuevoPer as StaffPayPeriod), total_amount: totalCopia });
    } finally {
      setQfBusy(false);
    }
  };

  // Personal que sale en los DOCUMENTOS (Excel, reporte PDF y lote de recibos): si hay selección manual
  // (checkbox), solo esos; si no, lo que dejen pasar el filtro de estado/grupo, empresa,
  // departamento, cargo y carga familiar/hijos, que se combinan con Y.
  const baseDocumentos = useCallback(() => {
    if (itemSelIds.size) return items.filter((it) => itemSelIds.has(it.id));
    if (enVistaApartadoInactivos) {
      return items
        .filter((it) => !!it.employee_id && apartadoInacFiltrado.enPeriodoIds.has(it.employee_id))
        .filter((it) => cumpleFiltroCargaFamiliarEHijos(cargaFamiliarDeItem(it), criterioFamiliaPer));
    }
    const nq = norm(personaQuery);
    return filtrarItemsPorEmpresasNomina(items, empresaSel, empresaDe)
      .filter((it) => pasaFiltroEstado(it.employee_id, estadoSel, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo))
      .filter((it) => !deptoSel.size || deptoSel.has(deptoDe(it)))
      .filter((it) => !cargoSel.size || cargoSel.has(cargoOf(it.cargo)))
      .filter((it) => cumpleFiltroCargaFamiliarEHijos(cargaFamiliarDeItem(it), criterioFamiliaPer))
      .filter((it) => !nq || norm(it.person_name).includes(nq) || norm(it.cedula ?? '').includes(nq) || norm(it.cargo ?? '').includes(nq));
  }, [items, itemSelIds, enVistaApartadoInactivos, apartadoInacFiltrado.enPeriodoIds, empresaSel, empresaDe, estadoSel, itemEmployeeStatus, statusLoaded, itemEmployeeGrupo, deptoSel, cargoSel, deptoDe, cargoOf, cargaFamiliarDeItem, criterioFamiliaPer, personaQuery]);

  // Qué filtro se aplicó, escrito al pie del documento. Sin esta nota, una nómina
  // filtrada y una completa salen idénticas en papel, y no hay cómo saber que falta
  // gente a propósito.
  const notaFiltro = useCallback(() => {
    if (itemSelIds.size) return ` · Selección manual (${itemSelIds.size})`;
    const partes: string[] = [];
    if (estadoSel !== 'todos' && estadoSel !== 'activos') {
      const grpLbl = estadoSel === 'plantilla'
        ? 'Plantilla base'
        : estadoSel === 'inactivos' || estadoSel === 'apartado_inactivos'
          ? 'Apartado de Inactivos'
          : (gruposConfig.find((g) => g.id === estadoSel)?.label ?? estadoSel);
      partes.push(`Grupo/Estado: ${grpLbl}`);
    }
    if (empresaSel.size) partes.push(`Empresa(s): ${[...empresaSel].sort((a, b) => cmpText(a, b)).join(', ')}`);
    if (deptoSel.size) partes.push(`Departamento(s): ${depts.orden(deptoSel).join(', ')}`);
    if (cargoSel.size) partes.push(`Cargo(s): ${[...cargoSel].sort((a, b) => cmpText(a, b)).join(', ')}`);
    const famLbl = etiquetaFiltroCargaFamiliar(criterioFamiliaPer);
    if (famLbl) partes.push(famLbl);
    if (personaQuery.trim()) partes.push(`Búsqueda: «${personaQuery.trim()}»`);
    return partes.length ? ` · ${partes.join(' · ')}` : '';
  }, [itemSelIds, estadoSel, gruposConfig, empresaSel, deptoSel, cargoSel, depts, criterioFamiliaPer, personaQuery]);

  const chip = (on: boolean) => ({ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: spacing.xs } as const);
  const chipTxt = (on: boolean) => ({ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 13 } as const);

  // ⌨️ OJO: es una FUNCIÓN que devuelve JSX, y se LLAMA —`{lineEditor({...})}`—,
  //    NO se monta como `<LineEditor/>` (15-oct-2026, a pedido: «cada que coloco
  //    una letra me deselecciona»). Como vive dentro del componente, en cada
  //    render es una función NUEVA: montada como etiqueta, React la toma por un
  //    tipo distinto, DESMONTA su subárbol y vuelve a crearlo — y el TextInput
  //    recién nacido pierde el foco, así que solo entraba una letra por campo.
  //    Llamándola, su JSX entra en el árbol del padre y se reconcilia por
  //    posición, sin remontar. Lo vigila scripts/test-inputs-no-pierden-foco.mjs.
  const lineEditor = ({
    title,
    lines,
    setLines,
    raws,
    setRaws,
    color,
  }: {
    title: string;
    lines: StaffPayLine[];
    setLines: (l: StaffPayLine[]) => void;
    raws: string[];
    setRaws: (r: string[]) => void;
    color: string;
  }) => (
    <View style={{ marginTop: spacing.sm }}>
      <Text style={{ color, fontWeight: '800', fontSize: 13, marginBottom: 4 }}>{title}</Text>
      {lines.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: 4, alignItems: 'center' }}>
          <TextInput value={l.label} onChangeText={(t) => setLines(lines.map((x, j) => (j === i ? { ...x, label: t } : x)))} editable={!readOnly} placeholder="Concepto" placeholderTextColor={colors.muted} style={{ ...input, flex: 2 }} />
          <TextInput
            value={valorCampoLineaNomina(raws, i, l.amount)}
            onChangeText={(t) => {
              const next = editarMontoLineaNomina(lines, raws, i, t);
              setLines(next.lines);
              setRaws(next.raws);
            }}
            editable={!readOnly}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="0"
            placeholderTextColor={colors.muted}
            style={{ ...input, flex: 1, textAlign: 'right' }}
          />
          <TouchableOpacity
            onPress={() => {
              const next = quitarLineaMontoNomina(lines, raws, i);
              setLines(next.lines);
              setRaws(next.raws);
            }}
            disabled={readOnly}
            style={{ padding: spacing.xs }}
          >
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        </View>
      ))}
      {!readOnly ? (
        <TouchableOpacity
          onPress={() => {
            const next = agregarLineaMontoNomina(lines, raws);
            setLines(next.lines);
            setRaws(next.raws);
          }}
          style={{ paddingVertical: spacing.xs, alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: color, borderRadius: radius.md }}
        >
          <Text style={{ color, fontWeight: '700', fontSize: 12 }}>+ Agregar {title.toLowerCase()}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  // Vista previa del renglón en edición.
  const previewItem: StaffPayItem | null = editItem && sel ? {
    ...editItem,
    overridden: editItem.overridden || eModoQuincena || parseNum(eDias) !== Number(editItem.dias) || parseNum(eDiasNoche) !== Number(editItem.dias_noche) || (sel.mode !== 'hora' && parseNum(eHoras) > 0) || parseNum(eHoras) !== Number(editItem.horas) || parseNum(eSemanas) !== Number(editItem.semanas),
    precio_hora: puedeTarifa ? parseNum(ePHora) : editItem.precio_hora,
    precio_dia: puedeTarifa ? parseNum(ePDia) : editItem.precio_dia,
    precio_noche: puedeTarifa ? parseNum(ePNoche) : editItem.precio_noche,
    precio_semana: puedeTarifa ? parseNum(ePSemana) : editItem.precio_semana,
    dias: parseNum(eDias), dias_noche: parseNum(eDiasNoche), horas: parseNum(eHoras), semanas: parseNum(eSemanas), bonos: eBonos, deducciones: eDed,
    nota: armarNotaNomina({
      textoLibre: eNote,
      quincenaFija: eModoQuincena
        ? { precioQuincena: redondearTarifaNomina(parseNum(ePQuincena)), quincenas: round2(Math.max(0, parseNum(eQuincenas))) }
        : null,
      totalExacto: eTotalExacto.trim() ? round2(Math.max(0, parseNum(eTotalExacto))) : null,
    }),
  } : null;

  // Renderiza una tarjeta de período (tanto dentro de una carpeta como en "Períodos sueltos").
  // Se llama como función `{renderPeriodCard(p, lista, idx)}` (no como `<PeriodCard/>`) para evitar remontar al escribir.
  const renderPeriodCard = (p: StaffPayPeriod, listaGrupo: ReadonlyArray<StaffPayPeriod> = [], idxGrupo = 0) => {
    const st = PAGO_STATUS_META[p.status] ?? PAGO_STATUS_META.borrador;
    const tasaP = tasaDePeriodo(p);
    const isSel = selectedPeriodIds.has(p.id);
    const modoCheck = selectMode || sumMode;
    const fActual = p.folder_id ? folderById.get(p.folder_id) : null;
    const enCarpetaActiva = Boolean(fActual && !fActual.archived);
    const esPrimero = idxGrupo <= 0;
    const esUltimo = idxGrupo >= listaGrupo.length - 1;
    return (
      <TouchableOpacity
        key={p.id}
        activeOpacity={sortMode ? 1 : 0.7}
        onPress={() => {
          if (modoCheck) toggleSelectPeriod(p.id);
          else if (!sortMode) openDetail(p);
        }}
      >
        <Card style={modoCheck && isSel ? { borderWidth: 2, borderColor: colors.primary } : undefined}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
            {modoCheck ? (
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: isSel ? colors.primary : colors.border,
                  backgroundColor: isSel ? colors.primary : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 2,
                }}
              >
                {isSel ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }}>{p.name}</Text>
                <Badge label={st.label} tone={st.tone} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {TYPE_LABEL[p.period_type]} · {fmtDMY(p.date_from)} → {fmtDMY(p.date_to)} · {MODE_LABEL[p.mode]}
                  </Text>
                  {tasaP ? (
                    <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700', marginTop: 1 }}>
                      💱 Tasa: {fmtTasaCambio(tasaP)}/US$ {p.exchange_rate ? '(fijada en período)' : '(BCV)'}
                    </Text>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: colors.success, fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] as any }}>
                    {usd(p.total_amount)}
                  </Text>
                  {tasaP ? (
                    <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                      {fmtMontoVes(calcularVesDesdeUsd(p.total_amount, tasaP))}
                    </Text>
                  ) : null}
                </View>
              </View>
              {puedeTarifa && sortMode && !selectMode ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  <TouchableOpacity
                    disabled={sortingBusy || esPrimero}
                    onPress={() => moverOrdenPeriodo(listaGrupo, p.id, 'subir')}
                    style={{
                      flex: 1,
                      minWidth: 100,
                      paddingVertical: 7,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: esPrimero ? colors.surfaceAlt : colors.primary + '1C',
                      borderWidth: 1,
                      borderColor: esPrimero ? colors.border : colors.primary,
                      opacity: esPrimero || sortingBusy ? 0.45 : 1,
                    }}
                  >
                    <Text style={{ color: esPrimero ? colors.muted : colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                      ▲ Subir
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={sortingBusy || esUltimo}
                    onPress={() => moverOrdenPeriodo(listaGrupo, p.id, 'bajar')}
                    style={{
                      flex: 1,
                      minWidth: 100,
                      paddingVertical: 7,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      backgroundColor: esUltimo ? colors.surfaceAlt : colors.primary + '1C',
                      borderWidth: 1,
                      borderColor: esUltimo ? colors.border : colors.primary,
                      opacity: esUltimo || sortingBusy ? 0.45 : 1,
                    }}
                  >
                    <Text style={{ color: esUltimo ? colors.muted : colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                      ▼ Bajar
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              {puedeTarifa && !selectMode && !sumMode && !sortMode ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  <TouchableOpacity
                    onPress={() => abrirMoverPeriodos([p.id])}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: radius.pill,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>
                      {enCarpetaActiva ? `📁 ${fActual!.name} · Mover` : '📁 Mover a carpeta'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <Screen>
      <ConfigBanner />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <SectionTitle>Pago a personal</SectionTitle>
        <View style={{ flexDirection: 'row', gap: spacing.xs }}>
          <TouchableOpacity onPress={() => setTabOpen(true)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
            <Text style={{ color: colors.primary, fontWeight: '800' }}>🏷️ Tabulador</Text>
          </TouchableOpacity>
          {vista === 'periodo' ? (
            <TouchableOpacity onPress={() => { setCCompany(''); setCName(''); setCType('semana'); const r = rangeFor('semana', cRef); setCFrom(r.from); setCTo(r.to); setCMode('dia'); setCValid(true); setCRate(bcvRate ? String(bcvRate) : ''); setCFolderId(''); setCNewFolderOpen(false); setCNewFolderName(''); setCreateOpen(true); }} style={{ backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill }}>
              <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>+ Nuevo</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <TabuladorCargos visible={tabOpen} onClose={() => setTabOpen(false)} canEdit={puedeTarifa} onSynced={refetch} />

      {/* Cambio de vista: Por persona (ledger) / Por período (nóminas). */}
      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.sm }}>
        {([['persona', '👤 Por persona'], ['periodo', '📅 Por período']] as const).map(([k, t]) => {
          const on = vista === k;
          return (
            <TouchableOpacity key={k} onPress={() => setVista(k)} style={{ flex: 1, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surfaceAlt, paddingVertical: spacing.sm, alignItems: 'center' }}>
              <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 13 }}>{t}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {vista === 'persona' ? (
        <PagoPorPersona canEdit={puedeTarifa} />
      ) : (
        <>
          {/* Barra de tasa de cambio del día (BCV / Manual) */}
          <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                💱 {bcvInfoTxt}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <TouchableOpacity
                  onPress={() => {
                    setManualRateInput(bcvRate ? String(bcvRate) : '');
                    setManualRateOpen((v) => !v);
                  }}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.primary + '22', borderWidth: 1, borderColor: colors.primary }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>✏️ Fijar tasa manual</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onRefreshBcv}
                  disabled={bcvLoading}
                  style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>{bcvLoading ? '…' : '🔄 BCV'}</Text>
                </TouchableOpacity>
              </View>
            </View>
            {manualRateOpen ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                <TextInput
                  value={manualRateInput}
                  onChangeText={setManualRateInput}
                  placeholder="Ej. 45,50 o 45.50"
                  keyboardType="decimal-pad"
                  placeholderTextColor={colors.muted}
                  style={{ ...input, flex: 1, minWidth: 140, paddingVertical: 6 }}
                />
                <TouchableOpacity
                  onPress={guardarTasaManualDia}
                  style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
                >
                  <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>Guardar tasa del día</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setManualRateOpen(false)}
                  style={{ paddingHorizontal: 8, paddingVertical: 8 }}
                >
                  <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          <Text style={{ color: colors.muted, fontSize: 12 }}>💡 El sueldo se define en el "🏷️ Tabulador" por cargo y se sincroniza a los empleados (no uno por uno).</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
            Paga por precio por hora, día o semana, definido por trabajador. Se precarga a TODO el personal activo; los operadores cargan sus jornadas solos y al resto se le ajusta a mano.
          </Text>

          {/* Buscador de nóminas y carpetas. */}
          {periods.length > 1 || activeFolders.length > 0 ? (
            <TextInput
              value={periodQuery}
              onChangeText={setPeriodQuery}
              placeholder="🔎 Buscar nómina, carpeta, fecha o estado…"
              placeholderTextColor={colors.muted}
              style={{ ...input, marginBottom: spacing.xs }}
            />
          ) : null}

          {/* Pestañas de carpetas tipo Empleados (limpias y con flexWrap para PC y teléfono) */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs, alignItems: 'center' }}>
            <TouchableOpacity
              onPress={() => setActiveFolderTab('todos')}
              style={chip(activeFolderTab === 'todos')}
            >
              <Text style={chipTxt(activeFolderTab === 'todos')}>Todas · {periods.length}</Text>
            </TouchableOpacity>

            {agrupadoCarpetas.carpetas.map((g) => {
              const f = g.folder;
              const on = activeFolderTab === f.id;
              const acento = f.color || colors.primary;
              return (
                <TouchableOpacity
                  key={f.id}
                  onPress={() => setActiveFolderTab(f.id)}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? acento : colors.border,
                    backgroundColor: on ? acento : colors.surfaceAlt,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 13 }}>
                    📁 {f.name} · {g.totales.cantidad}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={() => setActiveFolderTab('sueltos')}
              style={chip(activeFolderTab === 'sueltos')}
            >
              <Text style={chipTxt(activeFolderTab === 'sueltos')}>📄 Sueltos · {agrupadoCarpetas.totalPeriodosSueltos}</Text>
            </TouchableOpacity>

            {puedeTarifa ? (
              <TouchableOpacity
                onPress={abrirCrearCarpeta}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: colors.primary,
                  backgroundColor: colors.surfaceAlt,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>＋ 📁 Nueva carpeta</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Acciones de organización, suma parcial y reporte consolidado de nóminas */}
          {periods.length > 0 || (puedeTarifa && archivedFolders.length > 0) ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2, marginBottom: spacing.sm, alignItems: 'center' }}>
              {periods.length > 0 ? (
                <TouchableOpacity
                  onPress={() => abrirConsolidadoNominasModal()}
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs + 1,
                    borderRadius: radius.pill,
                    backgroundColor: '#4338CA',
                    borderWidth: 1,
                    borderColor: '#4338CA',
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                    📊 Reporte consolidado{selectedPeriodIds.size > 0 ? ` (${selectedPeriodIds.size})` : ''}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {periods.length > 1 ? (
                <TouchableOpacity
                  onPress={() => {
                    if (sumMode) {
                      setSumMode(false);
                      setSelectedPeriodIds(new Set());
                    } else {
                      setSelectMode(false);
                      setSortMode(false);
                      setSelectedPeriodIds(new Set());
                      setSumMode(true);
                    }
                  }}
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: sumMode ? '#0F766E' : colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: sumMode ? '#0F766E' : colors.border,
                  }}
                >
                  <Text style={{ color: sumMode ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>
                    {sumMode ? '✕ Cerrar suma' : '🧮 Sumar seleccionados'}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {puedeTarifa && periods.length > 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    if (selectMode) {
                      setSelectMode(false);
                      setSelectedPeriodIds(new Set());
                    } else {
                      setSumMode(false);
                      setSortMode(false);
                      setSelectMode(true);
                    }
                  }}
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: selectMode ? colors.warningSoftBg : colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: selectMode ? colors.warningSoftBorder : colors.border,
                  }}
                >
                  <Text style={{ color: selectMode ? colors.warningSoftText : colors.text, fontWeight: '800', fontSize: 12 }}>
                    {selectMode ? '✕ Cancelar selección' : '☑️ Agrupar períodos'}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {puedeTarifa && periods.length > 1 ? (
                <TouchableOpacity
                  onPress={() => {
                    if (sortMode) {
                      setSortMode(false);
                    } else {
                      setSumMode(false);
                      setSelectMode(false);
                      setSelectedPeriodIds(new Set());
                      setSortMode(true);
                    }
                  }}
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: sortMode ? colors.primary : colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: sortMode ? colors.primary : colors.border,
                  }}
                >
                  <Text style={{ color: sortMode ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                    {sortMode ? '✓ Listo ordenando' : '↕️ Ordenar'}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {puedeTarifa && archivedFolders.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setArchivedFoldersOpen(true)}
                  style={{
                    paddingHorizontal: spacing.sm,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>📦 Archivadas ({archivedFolders.length})</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {/* Barra en vivo de suma parcial seleccionada */}
          {sumMode ? (
            <View
              style={{
                backgroundColor: '#0F766E18',
                borderWidth: 1,
                borderColor: '#0F766E',
                borderRadius: radius.md,
                padding: spacing.sm,
                marginBottom: spacing.sm,
                gap: spacing.xs,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 13 }}>
                    🧮 Suma seleccionada ({resumenSumaSeleccionada.cantidad} {resumenSumaSeleccionada.cantidad === 1 ? 'período' : 'períodos'})
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                    Toca las nóminas que quieres sumar (ej. los 4 cortes de noviembre).
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: colors.success, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] as any }}>
                    {usd(resumenSumaSeleccionada.totalUsd)}
                  </Text>
                  {resumenSumaSeleccionada.conTasaCount > 0 ? (
                    <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12.5, fontVariant: ['tabular-nums'] as any }}>
                      {fmtMontoVes(resumenSumaSeleccionada.totalVes)}
                    </Text>
                  ) : null}
                </View>
              </View>
              {selectedPeriodIds.size > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => abrirConsolidadoNominasModal({ preseleccion: selectedPeriodIds })}
                    style={{
                      backgroundColor: '#4338CA',
                      paddingHorizontal: spacing.md,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                      📊 Generar Reporte PDF ({selectedPeriodIds.size})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSelectedPeriodIds(new Set())}
                    style={{
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: '#0F766E',
                      paddingHorizontal: spacing.md,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                    }}
                  >
                    <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12 }}>✕ Limpiar selección</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Barra activa de selección múltiple */}
          {selectMode ? (
            <View
              style={{
                backgroundColor: colors.primary + '16',
                borderWidth: 1,
                borderColor: colors.primary,
                borderRadius: radius.md,
                padding: spacing.sm,
                marginBottom: spacing.sm,
                gap: spacing.xs,
              }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                ☑️ Toca uno o varios períodos para agruparlos ({selectedPeriodIds.size} seleccionado(s))
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                <TouchableOpacity
                  disabled={selectedPeriodIds.size === 0 || assignBusy}
                  onPress={() => abrirMoverPeriodos([...selectedPeriodIds])}
                  style={{
                    backgroundColor: selectedPeriodIds.size > 0 ? colors.primary : colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.md,
                  }}
                >
                  <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12.5 }}>
                    📁 Mover a carpeta ({selectedPeriodIds.size})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={selectedPeriodIds.size === 0 || assignBusy}
                  onPress={sacarSeleccionadosDeCarpeta}
                  style={{
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.md,
                    opacity: selectedPeriodIds.size > 0 ? 1 : 0.5,
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>📤 Sacar de carpeta</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {loading && periods.length === 0 ? (
            <Loading />
          ) : periods.length === 0 && activeFolders.length === 0 ? (
            <EmptyState title="Sin períodos" subtitle="Toca “+ Nuevo” para crear el primer pago a personal." />
          ) : (
            <View style={{ marginBottom: spacing.sm }}>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 15, marginBottom: spacing.xs }}>
                🏢 {EMPLEADOR}
              </Text>

              {(() => {
                if (activeFolderTab === 'sueltos') {
                  const totS = agrupadoCarpetas.totalesSueltos;
                  return (
                    <>
                      <Card style={{ borderLeftWidth: 5, borderLeftColor: colors.border, marginBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>📄 Períodos sueltos sin carpeta</Text>
                            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                              {totS.cantidad} {totS.cantidad === 1 ? 'período' : 'períodos'} sin asignar a una carpeta
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.success, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] as any }}>
                              {usd(totS.totalUsd)}
                            </Text>
                            {totS.conTasaCount > 0 ? (
                              <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                                {fmtMontoVes(totS.totalVes)}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </Card>
                      {agrupadoCarpetas.sueltos.length === 0 ? (
                        <EmptyState
                          title={periodQuery.trim() ? 'Ningún período suelto coincide' : 'Sin períodos sueltos'}
                          subtitle={periodQuery.trim() ? 'Prueba borrar el buscador.' : 'Todos los períodos están agrupados dentro de carpetas.'}
                        />
                      ) : (
                        agrupadoCarpetas.sueltos.map((p, idx) => renderPeriodCard(p, agrupadoCarpetas.sueltos, idx))
                      )}
                    </>
                  );
                }

                if (activeFolderTab !== 'todos') {
                  const grupoSel = agrupadoCarpetas.carpetas.find((g) => g.folder.id === activeFolderTab);
                  if (!grupoSel) {
                    return (
                      <EmptyState
                        title={periodQuery.trim() ? 'Nada coincide en esta carpeta' : 'Carpeta no disponible'}
                        subtitle="Toca «Todas» arriba para ver todas las nóminas."
                      />
                    );
                  }
                  const f = grupoSel.folder;
                  const tot = grupoSel.totales;
                  const acento = f.color || colors.primary;
                  const statusPartes = [
                    tot.pagadas ? `${tot.pagadas} pagada(s)` : '',
                    tot.aprobadas ? `${tot.aprobadas} aprobada(s)` : '',
                    tot.borradores ? `${tot.borradores} borrador(es)` : '',
                  ].filter(Boolean).join(' · ');

                  return (
                    <>
                      <Card style={{ borderLeftWidth: 5, borderLeftColor: acento, padding: spacing.md, marginBottom: spacing.sm }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>📁 {f.name}</Text>
                            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>
                              {tot.cantidad} {tot.cantidad === 1 ? 'período' : 'períodos'}
                              {tot.dateFrom && tot.dateTo ? ` · ${fmtDMY(tot.dateFrom)} → ${fmtDMY(tot.dateTo)}` : ''}
                              {statusPartes ? ` · ${statusPartes}` : ''}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.success, fontWeight: '900', fontSize: 17, fontVariant: ['tabular-nums'] as any }}>
                              {usd(tot.totalUsd)}
                            </Text>
                            {tot.conTasaCount > 0 ? (
                              <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12.5, fontVariant: ['tabular-nums'] as any }}>
                                {fmtMontoVes(tot.totalVes)}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        {puedeTarifa || grupoSel.items.length > 0 ? (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border }}>
                            {grupoSel.items.length > 0 ? (
                              <TouchableOpacity
                                onPress={() =>
                                  abrirConsolidadoNominasModal({
                                    preseleccion: grupoSel.items.map((x) => x.id),
                                    carpetaInicial: f.id,
                                    tituloSugerido: `Consolidado ${f.name}`,
                                  })
                                }
                                style={{
                                  paddingHorizontal: spacing.md,
                                  paddingVertical: 6,
                                  borderRadius: radius.pill,
                                  backgroundColor: '#4338CA',
                                }}
                              >
                                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>📊 Reporte carpeta ({grupoSel.items.length})</Text>
                              </TouchableOpacity>
                            ) : null}
                            {puedeTarifa ? (
                              <>
                                <TouchableOpacity
                                  onPress={() => abrirIncluirEnCarpeta(f)}
                                  style={{
                                    paddingHorizontal: spacing.md,
                                    paddingVertical: 6,
                                    borderRadius: radius.pill,
                                    backgroundColor: acento + '18',
                                    borderWidth: 1,
                                    borderColor: acento,
                                  }}
                                >
                                  <Text style={{ color: acento, fontWeight: '800', fontSize: 12 }}>＋ Incluir períodos</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => abrirEditarCarpeta(f)}
                                  style={{
                                    paddingHorizontal: spacing.md,
                                    paddingVertical: 6,
                                    borderRadius: radius.pill,
                                    backgroundColor: colors.surfaceAlt,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                  }}
                                >
                                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>✏️ Editar carpeta</Text>
                                </TouchableOpacity>
                              </>
                            ) : null}
                          </View>
                        ) : null}
                      </Card>
                      {grupoSel.items.length === 0 ? (
                        <EmptyState
                          title="Carpeta vacía"
                          subtitle="Toca «＋ Incluir períodos» arriba para agregar nóminas a esta carpeta."
                        />
                      ) : (
                        grupoSel.items.map((p, idx) => renderPeriodCard(p, grupoSel.items, idx))
                      )}
                    </>
                  );
                }

                // Pestaña "Todas"
                if (periodosTodosFiltrados.length === 0) {
                  return (
                    <EmptyState
                      title="Ninguna nómina coincide"
                      subtitle={`No hay nóminas que digan "${periodQuery.trim()}". Borra la búsqueda para verlas todas.`}
                    />
                  );
                }
                return periodosTodosFiltrados.map((p, idx) => renderPeriodCard(p, periodosTodosFiltrados, idx));
              })()}
            </View>
          )}
        </>
      )}

      {/* Modal: crear período */}
      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '92%' }}>
            <ScrollView>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18, marginBottom: spacing.md }}>Nuevo pago a personal</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>Empresa</Text>
              <View style={{ ...chip(true), alignSelf: 'flex-start', marginTop: spacing.xs, marginBottom: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={chipTxt(true)}>🏢 {EMPLEADOR}</Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>Se carga a TODO el personal activo (el pago es por {EMPLEADOR}, no por contratista).</Text>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Nombre (ej. "Semana 1 - julio")</Text>
              <TextInput value={cName} onChangeText={setCName} placeholder="Nombre del período" placeholderTextColor={colors.muted} style={input} />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>📁 Carpeta / Grupo (opcional)</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                <TouchableOpacity onPress={() => setCFolderId('')} style={chip(!cFolderId)}>
                  <Text style={chipTxt(!cFolderId)}>📄 Sin carpeta (suelto)</Text>
                </TouchableOpacity>
                {activeFolders.map((f) => {
                  const on = cFolderId === f.id;
                  return (
                    <TouchableOpacity key={f.id} onPress={() => setCFolderId(f.id)} style={chip(on)}>
                      <Text style={chipTxt(on)}>📁 {f.name}</Text>
                    </TouchableOpacity>
                  );
                })}
                {puedeTarifa ? (
                  <TouchableOpacity
                    onPress={() => setCNewFolderOpen((v) => !v)}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderStyle: 'dashed',
                      borderColor: colors.primary,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>＋ Crear carpeta</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {cNewFolderOpen ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, alignItems: 'center' }}>
                  <TextInput
                    value={cNewFolderName}
                    onChangeText={setCNewFolderName}
                    placeholder="Ej. 1era Semana de Diciembre"
                    placeholderTextColor={colors.muted}
                    style={{ ...input, flex: 1, minWidth: 180, paddingVertical: 6 }}
                  />
                  <TouchableOpacity
                    disabled={cCreatingFolder}
                    onPress={crearCarpetaInlineEnNuevoPeriodo}
                    style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
                  >
                    <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>
                      {cCreatingFolder ? 'Creando…' : 'Crear y elegir'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>💱 Tasa de cambio aplicable al período (Bs/US$)</Text>
              <TextInput
                value={cRate}
                onChangeText={setCRate}
                placeholder={bcvRate ? `Por defecto tasa del día: ${bcvRate}` : 'Ej. 45,50'}
                keyboardType="decimal-pad"
                placeholderTextColor={colors.muted}
                style={input}
              />
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                Acepta punto o coma. Se reflejarán todos los montos en USD ($) y Bolívares (Bs). Puedes modificarla luego dentro del período.
              </Text>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Período (rango de fechas)</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                {(['dia', 'semana', 'quincena'] as const).map((t) => (
                  <TouchableOpacity key={t} onPress={() => { setCType(t); const r = rangeFor(t, cRef); setCFrom(r.from); setCTo(r.to); }} style={{ flex: 1, ...chip(cType === t), alignItems: 'center' }}>
                    <Text style={chipTxt(cType === t)}>{TYPE_LABEL[t]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                <View style={{ flex: 1 }}><Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Desde</Text><DateField value={cFrom} onChange={setCFrom} /></View>
                <View style={{ flex: 1 }}><Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Hasta</Text><DateField value={cTo} onChange={setCTo} /></View>
              </View>

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Pago por</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                {(['hora', 'dia', 'semana'] as const).map((mo) => (
                  <TouchableOpacity key={mo} onPress={() => setCMode(mo)} style={{ flex: 1, ...chip(cMode === mo), alignItems: 'center' }}>
                    <Text style={chipTxt(cMode === mo)}>{MODE_LABEL[mo]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {cMode === 'dia' ? (
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4, fontWeight: '700' }}>
                  ℹ️ Se precarga a TODO el personal activo. Los operadores traen sus jornadas de día/noche solas; al resto se le ajusta a mano.
                </Text>
              ) : null}

              <TouchableOpacity onPress={() => setCValid((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md }}>
                <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: cValid ? colors.primary : colors.border, backgroundColor: cValid ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {cValid ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
                </View>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }}>Solo jornadas validadas por el supervisor</Text>
              </TouchableOpacity>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>Sin visita del supervisor (máquina + día), la jornada del operador queda pendiente y no suma.</Text>

              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                <TouchableOpacity style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }} onPress={() => setCreateOpen(false)}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ flex: 2, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.accent, opacity: creating ? 0.7 : 1 }} onPress={crearPeriodo} disabled={creating}>
                  <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{creating ? 'Creando…' : 'Crear y precargar personal'}</Text>
                </TouchableOpacity>
              </View>
              <View style={{ height: spacing.lg }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: detalle del período */}
      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        <Screen>
          {sel ? (
            <ScrollView>
              <TouchableOpacity onPress={() => setSel(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
                <Text style={{ color: colors.brandText, fontSize: 20, fontWeight: '800' }}>←</Text>
                <Text style={{ color: colors.brandText, fontWeight: '700' }}>Volver</Text>
              </TouchableOpacity>
              <SectionTitle>{sel.name}</SectionTitle>
              <Card>
                <Text style={{ color: colors.text, fontWeight: '700' }}>🏢 {companyName(sel.company_id)}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{TYPE_LABEL[sel.period_type]} · {fmtDMY(sel.date_from)} → {fmtDMY(sel.date_to)} · {MODE_LABEL[sel.mode]}{sel.only_validated ? ' · solo validadas' : ''}</Text>
                {(() => {
                  const fActual = sel.folder_id ? folderById.get(sel.folder_id) : null;
                  const nombreCarpetaActual = fActual && !fActual.archived ? fActual.name : null;
                  return (
                    <View style={{ marginTop: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>
                          📁 Carpeta: {nombreCarpetaActual ?? 'Sin carpeta (suelto)'}
                        </Text>
                        {puedeTarifa ? (
                          <TouchableOpacity
                            onPress={() => setSelFolderPickerOpen((v) => !v)}
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: radius.pill,
                              backgroundColor: colors.surfaceAlt,
                              borderWidth: 1,
                              borderColor: colors.border,
                            }}
                          >
                            <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                              {selFolderPickerOpen ? '▲ Cerrar' : '✏️ Cambiar carpeta'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {selFolderPickerOpen ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 6, padding: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                          <TouchableOpacity
                            disabled={assignBusy}
                            onPress={() => moverPeriodoIndividual(sel.id, null)}
                            style={chip(!nombreCarpetaActual)}
                          >
                            <Text style={chipTxt(!nombreCarpetaActual)}>📄 Sin carpeta (suelto)</Text>
                          </TouchableOpacity>
                          {activeFolders.map((f) => {
                            const on = sel.folder_id === f.id;
                            return (
                              <TouchableOpacity
                                key={f.id}
                                disabled={assignBusy}
                                onPress={() => moverPeriodoIndividual(sel.id, f.id)}
                                style={chip(on)}
                              >
                                <Text style={chipTxt(on)}>📁 {f.name}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  );
                })()}
                {/* ⭐ QUIÉN LE MOVIÓ LAS FECHAS, a la vista y no enterrado en la
                    bitácora. Sale solo cuando alguien lo editó de verdad: en un
                    período recién creado esta línea no existe, en vez de decir
                    «editado por nadie». */}
                {sel.updated_at ? (
                  <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '700', marginTop: 2 }}>
                    ✏️ Editado por {sel.updated_by_name || 'un usuario dado de baja'} el {fmtFechaHora(sel.updated_at)}
                  </Text>
                ) : null}
                <View style={{ marginTop: spacing.xs, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Badge label={(PAGO_STATUS_META[sel.status] ?? PAGO_STATUS_META.borrador).label} tone={(PAGO_STATUS_META[sel.status] ?? PAGO_STATUS_META.borrador).tone} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800' }}>
                      💱 Tasa del período: {tasaDePeriodo(sel) ? `${fmtTasaCambio(tasaDePeriodo(sel))}/US$` : 'Sin tasa'}
                      {sel.exchange_rate ? ' (fijada)' : bcvRate ? ' (BCV del día)' : ''}
                    </Text>
                    {puedeTarifa ? (
                      <TouchableOpacity
                        onPress={() => {
                          setPeriodRateInput(String(tasaDePeriodo(sel) || ''));
                          setPeriodRateOpen((v) => !v);
                        }}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.primary + '22', borderWidth: 1, borderColor: colors.primary }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>✏️ Cambiar tasa</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                {periodRateOpen ? (
                  <View style={{ marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 6 }}>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                      💱 Configurar tasa de cambio aplicable a este período (Bs / US$)
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <TextInput
                        value={periodRateInput}
                        onChangeText={setPeriodRateInput}
                        placeholder="Ej. 45,50 o 45.50"
                        keyboardType="decimal-pad"
                        placeholderTextColor={colors.muted}
                        style={{ ...input, flex: 1, minWidth: 130, paddingVertical: 6 }}
                      />
                      <TouchableOpacity
                        disabled={busy}
                        onPress={() => guardarTasaPeriodo(periodRateInput)}
                        style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
                      >
                        <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>💾 Guardar tasa</Text>
                      </TouchableOpacity>
                      {bcvRate ? (
                        <TouchableOpacity
                          disabled={busy}
                          onPress={() => guardarTasaPeriodo(bcvRate)}
                          style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>Usar BCV ({fmtBs(bcvRate)})</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity onPress={() => setPeriodRateOpen(false)} style={{ paddingHorizontal: 6, paddingVertical: 8 }}>
                        <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}

                {(() => {
                  const tasaS = tasaDePeriodo(sel);
                  return (
                    <View style={{ backgroundColor: colors.brand, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.xs }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: spacing.xs }}>
                        <View>
                          <Text style={{ color: colors.brandContrast, opacity: 0.85, fontWeight: '800', fontSize: 11, letterSpacing: 0.5 }}>TOTAL DEL PERÍODO ({items.length})</Text>
                          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 28, fontVariant: ['tabular-nums'] as any, marginTop: 2 }}>{usd(sel.total_amount)}</Text>
                          {tasaS ? (
                            <Text style={{ color: '#A7F3D0', fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] as any }}>
                              ≈ {fmtMontoVes(calcularVesDesdeUsd(sel.total_amount, tasaS))}
                            </Text>
                          ) : null}
                        </View>
                        {itemsShown.length !== items.length ? (
                          <View style={{ alignItems: 'flex-end', backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.sm }}>
                            <Text style={{ color: colors.brandContrast, opacity: 0.9, fontWeight: '800', fontSize: 10, letterSpacing: 0.5 }}>TOTAL EN VISTA ({itemsShown.length})</Text>
                            <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 20, fontVariant: ['tabular-nums'] as any }}>{usd(totalMostrado)}</Text>
                            {tasaS ? (
                              <Text style={{ color: '#A7F3D0', fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                                ≈ {fmtMontoVes(calcularVesDesdeUsd(totalMostrado, tasaS))}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ color: colors.brandContrast, opacity: 0.95, fontSize: 13, fontWeight: '800' }}>
                          Pagada {usd(totalPagado)}{tasaS ? ` (${fmtMontoVes(calcularVesDesdeUsd(totalPagado, tasaS))})` : ''}
                        </Text>
                        {totalSaldo > 0 ? (
                          <Text style={{ color: colors.brandContrast, opacity: 0.85, fontSize: 12, fontWeight: '700' }}>
                            Saldo {usd(totalSaldo)}{tasaS ? ` (${fmtMontoVes(calcularVesDesdeUsd(totalSaldo, tasaS))})` : ''}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })()}
              </Card>

              {/* Acciones del período organizadas en 2 filas simétricas con espacio uniforme */}
              <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
                {/* Fila 1: Gestión del período */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {sel.status === 'borrador' ? (
                    <>
                      {/* ⚠️ `() => recalcularAuto()` y no `recalcularAuto` pelado:
                          `onPress` pasa el evento del toque como primer argumento,
                          que caería en el parámetro del rango. */}
                      <TouchableOpacity
                        onPress={() => recalcularAuto()}
                        disabled={busy}
                        style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                          {busy ? '…' : '🔄 Recalcular jornadas'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={sincronizarConNomina}
                        disabled={busy}
                        style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary + '22', borderWidth: 1, borderColor: colors.primary }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                          {busy ? '…' : '🔄 Sincronizar nómina'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={agregarFaltantes}
                        disabled={busy}
                        style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                          ＋ Personal faltante
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => abrirAgregarPersona('todos')}
                        disabled={busy}
                        style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                          👤 Agregar persona
                        </Text>
                      </TouchableOpacity>
                      {/* Cambiarle el nombre o las fechas. Solo con FULL: mover el
                          rango cambia lo que se le paga a todo el mundo. */}
                      {puedeEditarPeriodo ? (
                        <TouchableOpacity
                          onPress={abrirEditar}
                          disabled={busy}
                          style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                            ✏️ Editar período
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      {puedeTarifa ? (
                        <TouchableOpacity
                          onPress={abrirQfBatchModal}
                          disabled={busy}
                          style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4F46E51A', borderWidth: 1, borderColor: '#4F46E5' }}
                        >
                          <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                            📅 Quincena fija
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => setStatus('aprobada')}
                        disabled={busy}
                        style={{ flexGrow: 1, flexBasis: 145, minWidth: 135, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}
                      >
                        <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                          ✅ Aprobar
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : null}
                  {sel.status === 'aprobada' ? (
                    <TouchableOpacity
                      onPress={() => setStatus('pagada')}
                      disabled={busy}
                      style={{ flexGrow: 1, flexBasis: 150, minWidth: 140, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                        💵 Marcar pagada
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {sel.status !== 'borrador' ? (
                    <TouchableOpacity
                      onPress={() => setStatus('borrador')}
                      disabled={busy}
                      style={{ flexGrow: 1, flexBasis: 150, minWidth: 140, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                        ↩ Reabrir período
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Fila 2: Reportes y exportación (simétricos, espaciados y con Consolidado por Empresas) */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <TouchableOpacity
                    onPress={exportarExcel}
                    style={{ flexGrow: 1, flexBasis: 140, minWidth: 130, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                      📥 Excel{itemSelIds.size ? ` (${itemSelIds.size})` : ''}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setReporteModalOpen(true)}
                    style={{ flexGrow: 1, flexBasis: 140, minWidth: 130, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                      ⬇️ Reporte{itemSelIds.size ? ` (${itemSelIds.size})` : ''}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={abrirConsolidadoModal}
                    style={{ flexGrow: 1, flexBasis: 165, minWidth: 150, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4338CA' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                      📊 Consolidado empresas
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={recibosLotePdf}
                    style={{ flexGrow: 1, flexBasis: 160, minWidth: 145, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F766E' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                      🖨️ Recibos ({itemSelIds.size || itemsShown.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setRecibosPorHoja((v) => (v === 1 ? 2 : 1))}
                    style={{ flexGrow: 1, flexBasis: 135, minWidth: 125, minHeight: 42, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, textAlign: 'center' }} numberOfLines={1}>
                      {recibosPorHoja === 1 ? '📄 1 recibo/hoja' : '✂️ 2 recibos/hoja'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* EL EDITOR DEL PERÍODO. Va pegado a los botones, no en un modal
                  aparte, para que se vea junto al rango que se está cambiando. */}
              {editOpen ? (
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '800', marginBottom: spacing.xs }}>✏️ Editar período</Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Nombre</Text>
                  <TextInput
                    value={eName}
                    onChangeText={setEName}
                    placeholder='Semana 1 - septiembre'
                    placeholderTextColor={colors.muted}
                    style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, fontSize: 14 }}
                  />
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Desde</Text>
                      <DateField value={eFrom} onChange={setEFrom} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Hasta</Text>
                      <DateField value={eTo} onChange={setETo} />
                    </View>
                  </View>
                  {/* Se avisa ANTES de guardar, no después: quien mueve la fecha
                      tiene que saber que los montos que ve son del rango viejo
                      mientras todavía está decidiendo. */}
                  {cambiaElRango({ name: sel.name, date_from: sel.date_from, date_to: sel.date_to }, { name: eName, date_from: eFrom, date_to: eTo }) ? (
                    <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '700', marginTop: spacing.xs }}>
                      ⚠️ Cambias el rango. Las cantidades de cada persona son del rango anterior; al guardar te pregunto si recalculo.
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                    <TouchableOpacity onPress={() => setEditOpen(false)} disabled={busy} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={guardarPeriodo}
                      disabled={busy || !hayCambios({ name: sel.name, date_from: sel.date_from, date_to: sel.date_to }, { name: eName, date_from: eFrom, date_to: eTo })}
                      style={{ flex: 2, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brand, opacity: busy || !hayCambios({ name: sel.name, date_from: sel.date_from, date_to: sel.date_to }, { name: eName, date_from: eFrom, date_to: eTo }) ? 0.5 : 1 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>{busy ? 'Guardando…' : '💾 Guardar cambios'}</Text>
                    </TouchableOpacity>
                  </View>
                </Card>
              ) : null}

              {/* PERÍODO CERRADO: por qué no se puede tocar nada. Antes los botones de
                  editar / agregar / quitar simplemente NO se dibujaban y no se decía por
                  qué — el cliente creía que estaban rotos («intento quitar una persona y
                  no me deja», 19-ago-2026). Un período aprobado o pagado está congelado a
                  propósito: es el respaldo de lo que ya se pagó. */}
              {sel.status !== 'borrador' ? (
                <View style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text style={{ fontSize: 20 }}>🔒</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 13 }}>
                      Período {sel.status === 'pagada' ? 'PAGADO' : 'APROBADO'}: no se puede cambiar
                    </Text>
                    <Text style={{ color: colors.warningSoftText, opacity: 0.85, fontSize: 12 }}>
                      No se pueden agregar ni quitar personas, ni editar montos. Para cambiar algo toca ↩ Reabrir aquí arriba: vuelve a borrador y se habilita todo.
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* Aviso "incluir a TODOS": empleados activos que aún no están en este período. */}
              {sel.status === 'borrador' && faltantesCount > 0 ? (
                <TouchableOpacity onPress={agregarFaltantes} disabled={busy} activeOpacity={0.8} style={{ backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text style={{ fontSize: 20 }}>➕</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 13 }}>Hay {faltantesCount} empleado(s) activo(s) que faltan en este período</Text>
                    <Text style={{ color: colors.warningSoftText, opacity: 0.85, fontSize: 12 }}>Toca para incluirlos a TODOS (entran con 0 jornadas; ajústalas o edítalos).</Text>
                  </View>
                  <Text style={{ color: colors.warningSoftText, fontWeight: '900', fontSize: 13 }}>{busy ? '…' : 'Agregar'}</Text>
                </TouchableOpacity>
              ) : null}

              {/* Buscador por nombre + filtro por estado ACTUAL del empleado, dentro del
                  detalle del período (mismo patrón visual que PagoPorPersona). Se combinan
                  con el filtro de cargo (AND). */}
              <TextInput
                value={personaQuery}
                onChangeText={setPersonaQuery}
                placeholder="🔎 Buscar por nombre…"
                placeholderTextColor={colors.muted}
                style={{ ...input, marginBottom: spacing.xs }}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
                {/* Carbozulia, Seguridad y grupos apartados personalizados configurados en Empleados:
                    atajos para ver y exportar a esa gente aparte sin descontarlos del total del período. */}
                {([
                  { k: 'activos', t: 'Activos' },
                  { k: 'plantilla', t: 'Plantilla base' },
                  { k: 'todos', t: 'Todos' },
                  { k: 'inactivos', t: 'Inactivos/Desincorporados' },
                  { k: 'carbozulia', t: 'Carbozulia' },
                  { k: 'seguridad', t: 'Seguridad' },
                  ...gruposConfig
                    .filter((g) => g.id !== 'carbozulia' && g.id !== 'seguridad')
                    .map((g) => ({ k: g.id as EstadoFiltro, t: g.label })),
                ] as const).map((o) => {
                  const cnt = estadoCounts[o.k] ?? 0;
                  return (
                    <TouchableOpacity key={o.k} onPress={() => setEstadoSel(o.k)} style={chip(estadoSel === o.k)}>
                      <Text style={chipTxt(estadoSel === o.k)}>{o.t} ({cnt})</Text>
                    </TouchableOpacity>
                  );
                })}
                {/* 🚫 APARTADO DE INACTIVOS (réplica exacta de Empleados): acceso directo a todos los inactivos/desincorporados */}
                <TouchableOpacity
                  onPress={() => {
                    setEstadoSel('apartado_inactivos');
                    setInactivoGrupoSel('todos');
                  }}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1.5,
                    borderColor: colors.danger,
                    backgroundColor: enVistaApartadoInactivos ? colors.danger : 'rgba(220,38,38,0.1)',
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <Text style={{ color: enVistaApartadoInactivos ? '#fff' : colors.danger, fontWeight: '900', fontSize: 13 }}>
                    🚫 Inactivos · {resumenApartadoInac.total}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Banner y sub-filtros por carpeta/grupo de origen cuando se abre «🚫 Inactivos» */}
              {enVistaApartadoInactivos ? (
                <View style={{ backgroundColor: 'rgba(220,38,38,0.08)', borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 13 }}>
                    🚫 Apartado de Inactivos ({resumenApartadoInac.total})
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 11.5, marginTop: 2, marginBottom: spacing.xs }}>
                    Personal inactivo/desincorporado de Empleados. No suma al total del período salvo que lo incluyas con «＋ Incluir en período».
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    {(
                      [
                        { id: 'todos', label: 'Todos los inactivos', count: resumenApartadoInac.total },
                        ...(resumenApartadoInac.enPeriodo > 0 ? [{ id: '__en_periodo__', label: 'Ya en este período', count: resumenApartadoInac.enPeriodo }] : []),
                        { id: '__ninguno__', label: 'Plantilla general', count: resumenApartadoInac.sinGrupo },
                        ...gruposConfig
                          .filter((g) => (resumenApartadoInac.porGrupo[g.id] ?? 0) > 0)
                          .map((g) => ({ id: g.id, label: g.label, count: resumenApartadoInac.porGrupo[g.id] ?? 0 })),
                      ]
                    ).map((sg) => {
                      const on = inactivoGrupoSel === sg.id;
                      return (
                        <TouchableOpacity
                          key={sg.id}
                          onPress={() => setInactivoGrupoSel(sg.id)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.danger : colors.border,
                            backgroundColor: on ? colors.danger : colors.surface,
                            paddingHorizontal: spacing.sm + 2,
                            paddingVertical: 4,
                          }}
                        >
                          <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {sg.label} ({sg.count})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Filtro por EMPRESA de nómina: mismo desplegable con casillas que
                  departamento y cargo, combinable con Y para la lista, Excel, PDF y recibos. */}
              {empresasDisponibles.length > 0 ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={() => setEmpresaOpen((v) => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: empresaSel.size > 0 ? colors.primary : colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                      🏢 Filtrar por empresa{empresaSel.size > 0 ? ` (${empresaSel.size})` : ' (todas)'}
                    </Text>
                    <Text style={{ color: colors.brandText, fontWeight: '800' }}>{empresaOpen ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {empresaOpen ? (
                    <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, padding: spacing.sm }}>
                      {empresaSel.size > 0 ? (
                        <TouchableOpacity onPress={() => setEmpresaSel(new Set())} style={{ alignSelf: 'flex-start', marginBottom: spacing.xs }}>
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>✕ Limpiar ({empresaSel.size})</Text>
                        </TouchableOpacity>
                      ) : null}
                      {empresasDisponibles.map((e) => {
                        const on = empresaSel.has(e.empresa);
                        return (
                          <TouchableOpacity key={e.empresa} onPress={() => toggleEmpresa(e.empresa)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                            <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                              {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                            </View>
                            <Text style={{ color: colors.text, fontSize: 13, flex: 1 }} numberOfLines={1}>{e.empresa}</Text>
                            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '700' }}>{e.count}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      {empresasDisponibles.some((e) => e.empresa === SIN_EMPRESA_NOMINA) ? (
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                          💡 A quienes figuran como "{SIN_EMPRESA_NOMINA}" se les asigna la empresa desde su ficha en Empleados.
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Filtro por DEPARTAMENTO: mismo desplegable que el de cargo, y se
                  combinan con Y. Va PRIMERO porque es el corte más grueso —un
                  departamento agrupa varios cargos—, así que es por donde se empieza
                  a filtrar. El orden de la lista es el de la jerarquía, el mismo del
                  Excel, para que no haya que buscar el mismo departamento en dos
                  sitios distintos. */}
              {deptosDisponibles.length > 1 ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={() => setDeptoOpen((v) => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                      🏛️ Filtrar por departamento{deptoSel.size > 0 ? ` (${deptoSel.size})` : ' (todos)'}
                    </Text>
                    <Text style={{ color: colors.brandText, fontWeight: '800' }}>{deptoOpen ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {deptoOpen ? (
                    <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, padding: spacing.sm }}>
                      {deptoSel.size > 0 ? (
                        <TouchableOpacity onPress={() => setDeptoSel(new Set())} style={{ alignSelf: 'flex-start', marginBottom: spacing.xs }}>
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>✕ Limpiar ({deptoSel.size})</Text>
                        </TouchableOpacity>
                      ) : null}
                      {deptosDisponibles.map((d) => {
                        const on = deptoSel.has(d.depto);
                        return (
                          <TouchableOpacity key={d.depto} onPress={() => toggleDepto(d.depto)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                            <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                              {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                            </View>
                            <Text style={{ color: colors.text, fontSize: 13, flex: 1 }} numberOfLines={1}>{d.depto}</Text>
                            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '700' }}>{d.count}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      {/* Quien salga aquí no tiene departamento ni por tabulador ni por
                          ficha. Se dice dónde se arregla, porque el sitio no es obvio. */}
                      {deptosDisponibles.some((d) => d.depto === SIN_DEPARTAMENTO) ? (
                        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                          💡 A los de "{SIN_DEPARTAMENTO}" les falta el departamento en el 🏷️ Tabulador: ponlo una vez por cargo y se acomodan todos.
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Filtro por CARGO: lista desplegable con checks.
                  Afecta la lista de abajo Y el reporte PDF. Vacío = todos. */}
              {cargosDisponibles.length > 1 ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={() => setCargoOpen((v) => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                      💼 Filtrar por cargo{cargoSel.size > 0 ? ` (${cargoSel.size})` : ' (todos)'}
                    </Text>
                    <Text style={{ color: colors.brandText, fontWeight: '800' }}>{cargoOpen ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {cargoOpen ? (
                    <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, padding: spacing.sm }}>
                      {cargoSel.size > 0 ? (
                        <TouchableOpacity onPress={() => setCargoSel(new Set())} style={{ alignSelf: 'flex-start', marginBottom: spacing.xs }}>
                          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>✕ Limpiar ({cargoSel.size})</Text>
                        </TouchableOpacity>
                      ) : null}
                      {cargosDisponibles.map((d) => {
                        const on = cargoSel.has(d.cargo);
                        return (
                          <TouchableOpacity key={d.cargo} onPress={() => toggleCargo(d.cargo)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                            <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                              {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                            </View>
                            <Text style={{ color: colors.text, fontSize: 13, flex: 1 }} numberOfLines={1}>{d.cargo}</Text>
                            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '700' }}>{d.count}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Filtro por CARGA FAMILIAR E HIJOS dentro del período (adaptado de Golden / Mineral / La Cantera) */}
              <View style={{ marginBottom: spacing.sm }}>
                <TouchableOpacity
                  onPress={() => setFamiliaPerOpen((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: tieneFiltroFamiliaPer ? colors.primary : colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }} numberOfLines={1}>
                    👨‍👩‍👧‍👦 Filtrar por carga familiar e hijos
                    {tieneFiltroFamiliaPer
                      ? ` · ${etiquetaFiltroCargaFamiliar(criterioFamiliaPer)}`
                      : ` (${resumenFamiliaPer.conHijos} con hijos · ${resumenFamiliaPer.conCarga} con carga)`}
                  </Text>
                  <Text style={{ color: colors.brandText, fontWeight: '800' }}>{familiaPerOpen ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {familiaPerOpen ? (
                  <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, padding: spacing.sm }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <TouchableOpacity
                        onPress={() => { setFiltroCargaPer('todos'); setFiltroHijosPer('todos'); }}
                        style={chip(!tieneFiltroFamiliaPer)}
                      >
                        <Text style={chipTxt(!tieneFiltroFamiliaPer)}>Todos ({resumenFamiliaPer.totalPersonas})</Text>
                      </TouchableOpacity>
                      {(
                        [
                          { k: 'con_hijos' as const, t: `👶 Con hijos (${resumenFamiliaPer.conHijos})` },
                          { k: 'menores_18' as const, t: `🧒 Hijos < 18 (${resumenFamiliaPer.conHijosMenores})` },
                          { k: 'sin_hijos' as const, t: `🚫 Sin hijos (${resumenFamiliaPer.sinHijos})` },
                        ]
                      ).map((o) => {
                        const on = filtroHijosPer === o.k;
                        return (
                          <TouchableOpacity key={o.k} onPress={() => setFiltroHijosPer(on ? 'todos' : o.k)} style={chip(on)}>
                            <Text style={chipTxt(on)}>{o.t}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      {(
                        [
                          { k: 'con_carga' as const, t: `👨‍👩‍👧‍👦 Con carga familiar (${resumenFamiliaPer.conCarga})` },
                          { k: 'sin_carga' as const, t: `👤 Sin carga (${resumenFamiliaPer.sinCarga})` },
                          { k: 'con_pareja' as const, t: `💑 Con pareja (${resumenFamiliaPer.conPareja})` },
                          { k: 'con_padres' as const, t: `👵 Padres a cargo (${resumenFamiliaPer.conPadres})` },
                        ]
                      ).map((o) => {
                        const on = filtroCargaPer === o.k;
                        return (
                          <TouchableOpacity key={o.k} onPress={() => setFiltroCargaPer(on ? 'todos' : o.k)} style={chip(on)}>
                            <Text style={chipTxt(on)}>{o.t}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>

              {itemsLoading ? (
                <Loading />
              ) : !enVistaApartadoInactivos && items.length === 0 ? (
                <EmptyState title="Sin personal" subtitle="No hay empleados activos en esta empresa. Agrégalos en Empleados y usa “Personal faltante”." />
              ) : !enVistaApartadoInactivos && itemsShown.length === 0 ? (
                // Antes esto era un CALLEJÓN SIN SALIDA: al filtrar por
                // "Inactivos/Desincorporados" en un período donde nadie lo está, salía
                // "Sin resultados" y ahí se acababa — sin forma de llegar a la gente que
                // NO está en este período, que es justo a quien se busca cuando a alguien
                // se le quedó un pago pendiente al salir (cliente 21-ago-2026).
                <View style={{ paddingVertical: spacing.md }}>
                  <EmptyState
                    title="Sin resultados en ESTE período"
                    subtitle={estadoSel === 'inactivos'
                      ? 'Nadie de los que están en este período figura como inactivo o desincorporado. Si buscas a alguien que NO está en el período, tráelo desde el registro completo.'
                      : estadoSel === 'carbozulia'
                        ? 'En este período no hay nadie de Carbozulia. Se reconocen por su “Empresa filtro nómina” en la ficha del empleado.'
                        : estadoSel === 'seguridad'
                          ? 'En este período no hay nadie de Seguridad. Se reconocen por el cargo SEGURIDAD en la ficha del empleado.'
                          : gruposConfig.some((g) => g.id === estadoSel)
                            ? `En este período no hay nadie del grupo “${gruposConfig.find((g) => g.id === estadoSel)?.label}”. Se reconocen según las reglas configuradas en Empleados.`
                            : 'Ningún empleado del período coincide con el cargo, la búsqueda o el estado filtrados.'}
                  />
                  {!readOnly ? (
                    <TouchableOpacity
                      onPress={() => abrirAgregarPersona(estadoSel === 'inactivos' ? 'inactivos' : estadoSel === 'activos' ? 'activos' : 'todos')}
                      style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: colors.primary }}
                    >
                      <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 14 }}>
                        {estadoSel === 'inactivos' ? '👤 Buscar entre inactivos y desincorporados' : '👤 Buscar en todo el registro'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <>
                  {/* Selección manual (checkbox por persona) para exportar SOLO esos al
                      Excel — "Seleccionar todos" marca los que están VISIBLES ahora mismo
                      (respeta cargo/nombre/estado filtrados), no el período completo. */}
                  {itemsShown.length > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
                      <TouchableOpacity
                        onPress={() => setItemSelIds((prev) => (itemsShown.every((it) => prev.has(it.id)) ? new Set() : new Set(itemsShown.map((it) => it.id))))}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                      >
                        <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: itemsShown.every((it) => itemSelIds.has(it.id)) ? colors.primary : colors.border, backgroundColor: itemsShown.every((it) => itemSelIds.has(it.id)) ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          {itemsShown.every((it) => itemSelIds.has(it.id)) ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                        </View>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Seleccionar todos ({itemsShown.length})</Text>
                      </TouchableOpacity>
                      {itemSelIds.size > 0 ? (
                        // "Desmarcar", NO "quitar": esto solo limpia las casillas del Excel y el
                        // PDF, no saca a nadie del período. Se llamaba "✕ Quitar selección" y el
                        // cliente lo tocaba creyendo que sacaba gente (19-ago-2026). Para sacar a
                        // alguien de verdad está "🗑️ Quitar del período" dentro de ✎ Editar.
                        <TouchableOpacity onPress={() => setItemSelIds(new Set())}>
                          <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>✕ Desmarcar todos ({itemSelIds.size})</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                  {itemsShown.map((it) => {
                    const pagado = paidOf(it.id); const saldo = saldoOf(it);
                    const abonos = pays.filter((p) => p.item_id === it.id);
                    // Estado ACTUAL del empleado (puede haber cambiado desde que se incluyó en
                    // el período): si ya fue desincorporado, se avisa con un badge (solo visual,
                    // no afecta el pago ya cargado).
                    const empStatusNow = it.employee_id ? itemEmployeeStatus.get(it.employee_id) : undefined;
                    const desincorporado = esDesincorporado(empStatusNow);
                    const areaDepto = deptoDe(it);
                    const empNominaName = it.employee_id ? itemEmployeeEmpresaNomina.get(it.employee_id) : undefined;
                    const itSel = itemSelIds.has(it.id);
                    return (
                      <Card key={it.id}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <TouchableOpacity onPress={() => toggleItemSel(it.id)} style={{ paddingTop: 2, paddingRight: spacing.sm }}>
                            <View style={{ width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: itSel ? colors.primary : colors.border, backgroundColor: itSel ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                              {itSel ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
                            </View>
                          </TouchableOpacity>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{it.person_name}</Text>
                              {extraerQuincenaFijaNomina(it.nota) ? (
                                <View style={{ backgroundColor: '#4F46E520', borderWidth: 1, borderColor: '#4F46E5', borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 1.5 }}>
                                  <Text style={{ color: '#4F46E5', fontSize: 10, fontWeight: '800' }}>📅 QUINCENA FIJA</Text>
                                </View>
                              ) : null}
                              {desincorporado ? <Badge label="Desincorporado" tone="danger" /> : null}
                            </View>
                            <Text style={{ color: colors.muted, fontSize: 12 }}>
                              {[it.cargo, it.source === 'auto' ? '⚙️ operador (auto)' : '✍️ manual'].filter(Boolean).join(' · ')}
                            </Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                              {areaDepto && areaDepto !== SIN_DEPARTAMENTO ? (
                                <TouchableOpacity
                                  onPress={() => { if (!deptoSel.has(areaDepto)) toggleDepto(areaDepto); }}
                                  style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}
                                >
                                  <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '700' }}>🏛️ {areaDepto}</Text>
                                </TouchableOpacity>
                              ) : null}
                              {empNominaName ? (
                                <TouchableOpacity
                                  onPress={() => { if (!empresaSel.has(empNominaName)) toggleEmpresa(empNominaName); }}
                                  style={{ backgroundColor: colors.primary + '18', borderWidth: 1, borderColor: colors.primary + '55', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}
                                >
                                  <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>🏢 {empNominaName}</Text>
                                </TouchableOpacity>
                              ) : null}
                              {(() => {
                                const famIt = cargaFamiliarDeItem(it);
                                if (famIt.length === 0) return null;
                                return (
                                  <View style={{ backgroundColor: 'rgba(14,116,144,0.12)', borderWidth: 1, borderColor: '#0E7490', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                    <Text style={{ color: '#0E7490', fontSize: 10.5, fontWeight: '800' }}>
                                      👨‍👩‍👧‍👦 {resumenConteoCargaFamiliar(famIt)}
                                    </Text>
                                  </View>
                                );
                              })()}
                              {(() => {
                                const empRec = it.employee_id ? itemEmployeeRecord.get(it.employee_id) : null;
                                if (!empRec) return null;
                                const estBco = estadoCartaBancoTercero(empRec, mapaCartasTercero);
                                if (!estBco.esTercero) return null;
                                const okBco = estBco.tieneSoporteFirmado;
                                return (
                                  <TouchableOpacity
                                    onPress={() => setCartaBancoFor(empRec)}
                                    style={{
                                      backgroundColor: okBco ? 'rgba(22,163,74,0.14)' : 'rgba(217,119,6,0.14)',
                                      borderWidth: 1,
                                      borderColor: okBco ? '#16A34A' : '#D97706',
                                      borderRadius: radius.pill,
                                      paddingHorizontal: 8,
                                      paddingVertical: 2,
                                    }}
                                  >
                                    <Text style={{ color: okBco ? '#15803D' : '#B45309', fontSize: 10.5, fontWeight: '800' }}>
                                      {estBco.etiquetaCorta}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })()}
                            </View>
                            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>
                              {devDesc(it, sel.mode, sel.status)} = {usd(devengadoOf(it, sel.mode, sel.status))}
                              {tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(devengadoOf(it, sel.mode, sel.status), tasaDePeriodo(sel)))})` : ''}
                              {sumLines(it.bonos) ? ` · +${usd(sumLines(it.bonos))}` : ''}{sumLines(it.deducciones) ? ` · −${usd(sumLines(it.deducciones))}` : ''}
                            </Text>
                            {it.source === 'auto' && it.jornadas_pendientes > 0 ? (
                              <Text style={{ color: colors.warning, fontSize: 11, marginTop: 2 }}>⚠️ {it.jornadas_pendientes} jornada(s) sin validar (no suman)</Text>
                            ) : null}
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.success, fontWeight: '800', fontSize: 16, fontVariant: ['tabular-nums'] as any }}>{usd(it.total)}</Text>
                            {tasaDePeriodo(sel) ? (
                              <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                                {fmtMontoVes(calcularVesDesdeUsd(it.total, tasaDePeriodo(sel)))}
                              </Text>
                            ) : null}
                            {pagado > 0 ? (
                              <Text style={{ color: saldo > 0 ? colors.danger : colors.success, fontSize: 11, fontWeight: '700' }}>
                                {saldo > 0
                                  ? `saldo ${usd(saldo)}${tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(saldo, tasaDePeriodo(sel)))})` : ''}`
                                  : '✓ pagado'}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        {abonos.length ? (
                          <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                            {abonos.map((p) => (
                              <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                                <Text style={{ color: colors.muted, fontSize: 11 }}>🟢 {fmtDMY(p.fecha)} · {p.metodo}</Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                  <Text style={{ color: colors.success, fontSize: 12, fontWeight: '700' }}>
                                    {usd(p.monto)}{tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(p.monto, tasaDePeriodo(sel)))})` : ''}
                                  </Text>
                                  {sel.status !== 'pagada' ? <TouchableOpacity onPress={() => deleteAbono(p)}><Text style={{ color: colors.danger, fontSize: 12 }}>✕</Text></TouchableOpacity> : null}
                                </View>
                              </View>
                            ))}
                          </View>
                        ) : null}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                          <TouchableOpacity onPress={() => openItem(it)} style={{ flex: 1, minWidth: 80, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: readOnly ? colors.surfaceAlt : colors.primary, borderWidth: readOnly ? 1 : 0, borderColor: colors.border }}>
                            <Text style={{ color: readOnly ? colors.text : colors.primaryContrast, fontWeight: '700', fontSize: 12 }}>{readOnly ? '👁 Ver' : '✎ Editar'}</Text>
                          </TouchableOpacity>
                          {saldo > 0 && sel.status !== 'borrador' ? (
                            <TouchableOpacity onPress={() => openPay(it)} style={{ flex: 1, minWidth: 80, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.success }}>
                              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>💵 Abonar</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity onPress={() => reciboPdf(it)} style={{ flex: 1, minWidth: 80, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>🧾 Recibo</Text>
                          </TouchableOpacity>
                          {it.employee_id && itemEmployeeRecord.get(it.employee_id) ? (
                            <TouchableOpacity
                              onPress={() => setCartaBancoFor(itemEmployeeRecord.get(it.employee_id!) ?? null)}
                              style={{ flex: 1, minWidth: 88, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#7C3AED' }}
                            >
                              <Text style={{ color: '#7C3AED', fontWeight: '800', fontSize: 12 }}>🤝 Banco 3°</Text>
                            </TouchableOpacity>
                          ) : null}
                          {/* 📎 Soportes (19-oct-2026, a pedido): factura o comprobante
                            de ESTA persona en ESTE período. Se abre y cierra acá;
                            el número dice cuántos tiene sin abrirla. */}
                          <TouchableOpacity onPress={() => setSoportesDe((v) => (v === it.id ? null : it.id))}
                            style={{ flex: 1, minWidth: 85, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: soportesDe === it.id ? colors.primary : colors.surfaceAlt, borderWidth: soportesDe === it.id ? 0 : 1, borderColor: colors.border }}>
                            <Text style={{ color: soportesDe === it.id ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                              📎 {(soportesPorItem.get(it.id) ?? []).length || 'Soportes'}
                            </Text>
                          </TouchableOpacity>
                          {!readOnly ? (
                            <TouchableOpacity onPress={() => eliminarItem(it)} disabled={busy} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger }}>
                              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑️</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        {soportesDe === it.id && sel ? (
                          <SoportesPagoBox
                            itemId={it.id}
                            periodId={sel.id}
                            soportes={soportesPorItem.get(it.id) ?? []}
                            puedeSubir={puedeTarifa}
                            puedeBorrar={puedeEditarPeriodo}
                            uid={session?.user?.id ?? null}
                            userName={fullName || null}
                            onCambio={recargarSoportes}
                          />
                        ) : null}
                      </Card>
                    );
                  })}

                  {/* Lista del «🚫 Apartado de Inactivos» que todavía NO están incluidos en este período */}
                  {enVistaApartadoInactivos ? (
                    apartadoInacFiltrado.fueraDePeriodo.length === 0 && itemsShown.length === 0 ? (
                      <EmptyState
                        title="Sin inactivos con esos filtros"
                        subtitle="Prueba limpiar la búsqueda o los filtros de empresa, departamento, cargo o subgrupo."
                      />
                    ) : apartadoInacFiltrado.fueraDePeriodo.length > 0 ? (
                      <View style={{ marginTop: itemsShown.length > 0 ? spacing.sm : 0 }}>
                        <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12, marginBottom: spacing.xs }}>
                          🚫 En Apartado de Inactivos (fuera de este período: {apartadoInacFiltrado.fueraDePeriodo.length})
                        </Text>
                        {apartadoInacFiltrado.fueraDePeriodo.slice(0, 150).map((emp) => {
                          const depEmp = deptoDeEmpleadoInactivo(emp);
                          const nombreEmp = nombreCompletoInactivo(emp);
                          const stLbl = String(emp.status || 'inactivo').toLowerCase() === 'suspendido' ? 'Suspendido' : 'Inactivo';
                          return (
                            <Card key={`inac-${emp.id}`}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' }}>
                                <View style={{ flex: 1, minWidth: 180 }}>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14.5 }}>{nombreEmp}</Text>
                                    <Badge label={stLbl} tone="danger" />
                                  </View>
                                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>
                                    {[emp.cargo || 'Sin cargo', emp.cedula ? `C.I. ${emp.cedula}` : null].filter(Boolean).join(' · ')}
                                  </Text>
                                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                                    {depEmp && depEmp !== SIN_DEPARTAMENTO ? (
                                      <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                        <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '700' }}>🏛️ {depEmp}</Text>
                                      </View>
                                    ) : null}
                                    {emp.payroll_company_name ? (
                                      <View style={{ backgroundColor: colors.primary + '18', borderWidth: 1, borderColor: colors.primary + '55', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                        <Text style={{ color: colors.brandText, fontSize: 10.5, fontWeight: '800' }}>🏢 {emp.payroll_company_name}</Text>
                                      </View>
                                    ) : null}
                                    {Number(emp.precio_dia) > 0 ? (
                                      <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                        <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700' }}>☀️ {usd(Number(emp.precio_dia))}/d</Text>
                                      </View>
                                    ) : null}
                                  </View>
                                </View>
                                {!readOnly ? (
                                  <TouchableOpacity
                                    disabled={busy}
                                    onPress={() => agregarPersona(emp)}
                                    style={{ backgroundColor: colors.primary, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, opacity: busy ? 0.6 : 1 }}
                                  >
                                    <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>
                                      ＋ Incluir en período
                                    </Text>
                                  </TouchableOpacity>
                                ) : (
                                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>🔒 Reabre para incluir</Text>
                                )}
                              </View>
                            </Card>
                          );
                        })}
                        {apartadoInacFiltrado.fueraDePeriodo.length > 150 ? (
                          <Text style={{ color: colors.muted, fontSize: 11.5, textAlign: 'center', marginVertical: spacing.xs }}>
                            Mostrando 150 de {apartadoInacFiltrado.fueraDePeriodo.length}. Usa el buscador o los filtros de empresa/departamento/cargo para afinar.
                          </Text>
                        ) : null}
                      </View>
                    ) : null
                  ) : null}
                </>
              )}

              {sel.status === 'borrador' ? (
                <TouchableOpacity onPress={eliminarPeriodo} disabled={busy} style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: colors.danger }}>
                  <Text style={{ color: colors.danger, fontWeight: '700' }}>🗑️ Eliminar período</Text>
                </TouchableOpacity>
              ) : null}
              <View style={{ height: spacing.xl }} />
            </ScrollView>
          ) : null}
        </Screen>
      </Modal>

      {/* Modal: editor de renglón */}
      <Modal visible={!!editItem} transparent animationType="slide" onRequestClose={() => setEditItem(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '92%' }}>
            {editItem && sel && previewItem ? (
              <ScrollView>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>{editItem.person_name}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
                  {[editItem.cargo, editItem.source === 'auto' ? 'operador (auto)' : 'manual'].filter(Boolean).join(' · ')}
                </Text>

                {/* Selector de modalidad en el mismo cuadro: Por día/semana (del período) vs Quincena fija (100% reversible) */}
                <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: eModoQuincena ? '#4F46E5' : colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 6 }}>
                    ⚡ Modalidad de pago en este período
                  </Text>
                  <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                    <TouchableOpacity
                      disabled={readOnly}
                      onPress={() => setEModoQuincena(false)}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        paddingHorizontal: 8,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: !eModoQuincena ? colors.primary : colors.border,
                        backgroundColor: !eModoQuincena ? colors.primary : colors.surface,
                      }}
                    >
                      <Text style={{ color: !eModoQuincena ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                        ☀️ {MODE_LABEL[sel.mode]} (período)
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={readOnly}
                      onPress={() => {
                        setEModoQuincena(true);
                        if (!parseNum(eQuincenas)) setEQuincenas('1');
                        if (!parseNum(ePQuincena)) {
                          const emp = editItem.employee_id ? itemEmployeeRecord.get(editItem.employee_id) : undefined;
                          const sug = sugerirPrecioQuincenaNomina({
                            precioQuincenaFicha: emp?.precio_quincena,
                            precioMesFicha: emp?.precio_mes,
                            precioSemana: parseNum(ePSemana),
                            precioDia: parseNum(ePDia),
                          });
                          if (sug > 0) setEPQuincena(String(sug));
                        }
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        paddingHorizontal: 8,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        borderWidth: 1,
                        borderColor: eModoQuincena ? '#4F46E5' : colors.border,
                        backgroundColor: eModoQuincena ? '#4F46E5' : colors.surface,
                      }}
                    >
                      <Text style={{ color: eModoQuincena ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>
                        📅 Quincena fija
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 5 }}>
                    {eModoQuincena
                      ? 'Cobra quincena completa fija (aunque tenga 15 o 16 días) + horas extras y bonos. Tus jornadas y tarifas por día se conservan intactas por si vuelves a Por día.'
                      : 'Calcula según el modo del período. Puedes cambiar a «📅 Quincena fija» cuando quieras sin perder tus días cargados.'}
                  </Text>
                </View>

                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Precios del trabajador{!puedeTarifa ? ' — solo lectura' : ''}
                  {eModoQuincena
                    ? ' · en «Quincena fija» manda 📅 Precio quincena + ⏱️ Horas extras'
                    : sel.mode === 'dia'
                      ? ' · en "Por día" suman ☀️ Día, 🌙 Noche y ⏱️ Horas extras'
                      : sel.mode === 'semana'
                        ? ' · en "Por semana" suman Semana y ⏱️ Horas extras'
                        : ''}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs }}>
                  <View style={{ flexGrow: 1, flexBasis: '100%' }}>
                    <Text style={{ color: eModoQuincena ? '#4F46E5' : colors.muted, fontSize: 11, fontWeight: eModoQuincena ? '800' : '400' }}>
                      📅 Precio quincena fija ($){eModoQuincena ? ' ✓' : ''}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
                      <TextInput
                        value={ePQuincena}
                        onChangeText={(t) => setEPQuincena(onlyDecimal(t))}
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        placeholder="Ej. 300 (si gana 600/mes)"
                        placeholderTextColor={colors.muted}
                        editable={!readOnly && puedeTarifa}
                        style={{
                          ...input,
                          flex: 1,
                          borderColor: eModoQuincena ? '#4F46E5' : colors.border,
                          opacity: puedeTarifa ? 1 : 0.6,
                        }}
                      />
                      {!readOnly && puedeTarifa ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <TextInput
                            value={eMensualCalc}
                            onChangeText={(t) => setEMensualCalc(onlyDecimal(t))}
                            keyboardType="decimal-pad"
                            inputMode="decimal"
                            placeholder="Mensual $"
                            placeholderTextColor={colors.muted}
                            style={{ ...input, width: 92, paddingVertical: spacing.sm }}
                          />
                          <TouchableOpacity
                            onPress={() => {
                              const m = parseNum(eMensualCalc);
                              if (m > 0) setEPQuincena(String(round2(m / 2)));
                            }}
                            style={{ backgroundColor: '#4F46E5', paddingHorizontal: 10, paddingVertical: 10, borderRadius: radius.md }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>÷ 2</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {sel.mode === 'hora' && !eModoQuincena
                        ? 'Precio hora ($) ✓'
                        : `⏱️ Precio hora extra ($)${parseNum(ePHora) > 0 && parseNum(eHoras) > 0 ? ' ✓' : ''}`}
                    </Text>
                    <TextInput value={ePHora} onChangeText={(t) => setEPHora(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly && puedeTarifa} style={{ ...input, opacity: puedeTarifa ? 1 : 0.6 }} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>Precio semana ($){!eModoQuincena && sel.mode === 'semana' ? ' ✓' : ''}</Text>
                    <TextInput value={ePSemana} onChangeText={(t) => setEPSemana(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly && puedeTarifa} style={{ ...input, opacity: puedeTarifa ? 1 : 0.6 }} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>☀️ Precio día ($){!eModoQuincena && sel.mode === 'dia' ? ' ✓' : ''}</Text>
                    <TextInput value={ePDia} onChangeText={(t) => setEPDia(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly && puedeTarifa} style={{ ...input, opacity: puedeTarifa ? 1 : 0.6 }} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>🌙 Precio noche ($){!eModoQuincena && sel.mode === 'dia' ? ' ✓' : ''}</Text>
                    <TextInput value={ePNoche} onChangeText={(t) => setEPNoche(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly && puedeTarifa} style={{ ...input, opacity: puedeTarifa ? 1 : 0.6 }} />
                  </View>
                </View>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>Los precios (incluido quincena fija) se guardan en la ficha del trabajador para el próximo período.</Text>
                {!readOnly && puedeTarifa && sel.mode === 'dia' ? (
                  <View style={{ marginTop: spacing.xs }}>
                    <TouchableOpacity onPress={() => setProrrateoOpen((v) => !v)}>
                      <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                        {prorrateoOpen ? '▲ Ocultar calculadora de tarifa prorrateada' : '➗ Calcular ☀️ Precio día prorrateado (Monto ÷ días base, 6 decimales)'}
                      </Text>
                    </TouchableOpacity>
                    {prorrateoOpen ? (
                      <View style={{ marginTop: 6, padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                          <View style={{ flex: 1, minWidth: 120 }}>
                            <Text style={{ color: colors.muted, fontSize: 10 }}>Monto base ($)</Text>
                            <TextInput value={prorrateoMonto} onChangeText={(t) => setProrrateoMonto(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" placeholder="Ej. 200" placeholderTextColor={colors.muted} style={input} />
                          </View>
                          <View style={{ flex: 1, minWidth: 100 }}>
                            <Text style={{ color: colors.muted, fontSize: 10 }}>Días base (ej. 180)</Text>
                            <TextInput value={prorrateoDias} onChangeText={(t) => setProrrateoDias(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" placeholder="180" placeholderTextColor={colors.muted} style={input} />
                          </View>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            const tar = calcularTarifaProrrateada(prorrateoMonto, prorrateoDias);
                            if (tar > 0) setEPDia(String(tar));
                          }}
                          style={{ backgroundColor: colors.brand, borderRadius: radius.sm, paddingVertical: 6, alignItems: 'center' }}
                        >
                          <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 11.5 }}>
                            Aplicar a ☀️ Precio día ({calcularTarifaProrrateada(prorrateoMonto, prorrateoDias)} $/día)
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Cantidad trabajada</Text>
                {eModoQuincena ? (
                  <View style={{ marginTop: spacing.xs, marginBottom: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: '#4F46E5', backgroundColor: '#4F46E512', gap: 6 }}>
                    <Text style={{ color: '#4F46E5', fontSize: 11.5, fontWeight: '800' }}>📅 Quincenas a pagar ✓</Text>
                    <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', flexWrap: 'wrap' }}>
                      <TextInput
                        value={eQuincenas}
                        onChangeText={(t) => setEQuincenas(onlyDecimal(t))}
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        editable={!readOnly}
                        style={{ ...input, flex: 1, minWidth: 90, borderColor: '#4F46E5' }}
                      />
                      {!readOnly ? (
                        (['1', '0.5', '0'] as const).map((qVal) => (
                          <TouchableOpacity
                            key={qVal}
                            onPress={() => setEQuincenas(qVal)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 8,
                              borderRadius: radius.md,
                              borderWidth: 1,
                              borderColor: eQuincenas === qVal ? '#4F46E5' : colors.border,
                              backgroundColor: eQuincenas === qVal ? '#4F46E5' : colors.surface,
                            }}
                          >
                            <Text style={{ color: eQuincenas === qVal ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                              {qVal === '1' ? '1 completa' : qVal === '0.5' ? '½ media' : '0'}
                            </Text>
                          </TouchableOpacity>
                        ))
                      ) : null}
                    </View>
                  </View>
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs }}>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {sel.mode === 'hora' && !eModoQuincena
                        ? 'Horas ✓'
                        : `⏱️ Horas extras${parseNum(eHoras) > 0 ? ' ✓' : ''}`}
                    </Text>
                    <TextInput value={eHoras} onChangeText={(t) => setEHoras(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly} style={input} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>Semanas{!eModoQuincena && sel.mode === 'semana' ? ' ✓' : ''}</Text>
                    <TextInput value={eSemanas} onChangeText={(t) => setESemanas(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly} style={{ ...input, opacity: eModoQuincena ? 0.55 : 1 }} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>☀️ Jornadas día{!eModoQuincena && sel.mode === 'dia' ? ' ✓' : ''}</Text>
                    <TextInput value={eDias} onChangeText={(t) => setEDias(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly} style={{ ...input, opacity: eModoQuincena ? 0.55 : 1 }} />
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: '47%' }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>🌙 Jornadas noche{!eModoQuincena && sel.mode === 'dia' ? ' ✓' : ''}</Text>
                    <TextInput value={eDiasNoche} onChangeText={(t) => setEDiasNoche(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" editable={!readOnly} style={{ ...input, opacity: eModoQuincena ? 0.55 : 1 }} />
                  </View>
                </View>
                {sel.mode !== 'hora' && parseNum(eHoras) > 0 && parseNum(ePHora) <= 0 ? (
                  <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>
                    ⚠️ Cargaste {parseNum(eHoras)} hora(s) extra, pero el precio de hora extra está en $0. Coloca el monto en «⏱️ Precio hora extra ($)» arriba para que sume al total.
                  </Text>
                ) : null}
                {sel.mode !== 'hora' && parseNum(eHoras) > 0 && parseNum(ePHora) > 0 ? (
                  <Text style={{ color: colors.success, fontSize: 11.5, fontWeight: '800', marginTop: 4 }}>
                    ✓ Horas extras activas: {parseNum(eHoras)} h × {usd(parseNum(ePHora))} = +{usd(round2(parseNum(eHoras) * parseNum(ePHora)))} sumados al devengado.
                  </Text>
                ) : null}
                {editItem.source === 'auto' ? (
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>Auto: {editItem.jornadas_validadas} validada(s) · {editItem.jornadas_pendientes} pendiente(s). Si editas la cantidad, queda como ajuste manual.</Text>
                ) : null}

                {lineEditor({ title: 'Bonos', lines: eBonos, setLines: setEBonos, raws: eBonosRaw, setRaws: setEBonosRaw, color: colors.success })}
                {lineEditor({ title: 'Deducciones', lines: eDed, setLines: setEDed, raws: eDedRaw, setRaws: setEDedRaw, color: colors.danger })}

                {!readOnly ? (
                  <View style={{ marginTop: spacing.sm, padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: eTotalExacto.trim() ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        🎯 Pago final exacto ($ · opcional)
                      </Text>
                      {eTotalExacto.trim() ? (
                        <TouchableOpacity onPress={() => setETotalExacto('')}>
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>↺ Usar automático</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <TextInput
                      value={eTotalExacto}
                      onChangeText={(t) => setETotalExacto(onlyDecimal(t))}
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      placeholder="Vacío = cálculo automático · o escribe el monto exacto (ej. 115,56)"
                      placeholderTextColor={colors.muted}
                      style={input}
                    />
                    {eTotalExacto.trim() ? (
                      <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>
                        ✓ Monto fijado manualmente: se conservará exacto aunque recalcules jornadas.
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Nota (opcional)</Text>
                <TextInput value={eNote} onChangeText={setENote} editable={!readOnly} placeholder="Observación…" placeholderTextColor={colors.muted} style={input} />

                <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
                  {(() => {
                    const pSt: StatusPeriodoNomina = readOnly ? sel.status : 'borrador';
                    const mExtPrev = montoHorasExtrasOf(previewItem, sel.mode, pSt);
                    const hExtPrev = horasExtrasEfectivas(previewItem, sel.mode, pSt);
                    const pExtPrev = precioHoraExtraOf(previewItem);
                    const devBasePrev = devengadoBaseOf(previewItem, sel.mode);
                    const devTotPrev = devengadoOf(previewItem, sel.mode, pSt);
                    const totPrev = totalOf(previewItem, sel.mode, pSt);
                    return (
                      <>
                        {mExtPrev > 0 ? (
                          <>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
                              <Text style={{ color: colors.muted, fontSize: 12.5 }}>Jornadas base: {desgloseBaseTexto(previewItem, sel.mode, usd)}</Text>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>
                                {usd(devBasePrev)}
                                {tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(devBasePrev, tasaDePeriodo(sel)))})` : ''}
                              </Text>
                            </View>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
                              <Text style={{ color: colors.brandText, fontSize: 12.5, fontWeight: '700' }}>⏱️ Horas extras: {hExtPrev} h × {usd(pExtPrev)}</Text>
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                                +{usd(mExtPrev)}
                                {tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(mExtPrev, tasaDePeriodo(sel)))})` : ''}
                              </Text>
                            </View>
                          </>
                        ) : null}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginTop: mExtPrev > 0 ? 3 : 0 }}>
                          <Text style={{ color: colors.muted, fontSize: 13 }}>
                            {mExtPrev > 0 ? 'Devengado total:' : `Devengado: ${devDesc(previewItem, sel.mode, pSt)}`}
                          </Text>
                          <Text style={{ color: colors.text, fontWeight: '700' }}>
                            {usd(devTotPrev)}
                            {tasaDePeriodo(sel) ? ` (${fmtMontoVes(calcularVesDesdeUsd(devTotPrev, tasaDePeriodo(sel)))})` : ''}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                          <Text style={{ color: colors.text, fontWeight: '800' }}>Total a pagar</Text>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.success, fontWeight: '800', fontSize: 20, fontVariant: ['tabular-nums'] as any }}>{usd(totPrev)}</Text>
                            {tasaDePeriodo(sel) ? (
                              <Text style={{ color: '#0F766E', fontWeight: '800', fontSize: 13, fontVariant: ['tabular-nums'] as any }}>
                                {fmtMontoVes(calcularVesDesdeUsd(totPrev, tasaDePeriodo(sel)))}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      </>
                    );
                  })()}
                </View>

                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                  <TouchableOpacity style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }} onPress={() => setEditItem(null)}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{readOnly ? 'Cerrar' : 'Cancelar'}</Text>
                  </TouchableOpacity>
                  {!readOnly ? (
                    <TouchableOpacity style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.accent }} onPress={guardarItem}>
                      <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>Guardar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                {/* ⚠️ SE PUEDE QUITAR CUALQUIER RENGLÓN, no solo los `source === 'manual'`.
                    NO le vuelvas a poner esa condición (bug 20-ago-2026): `source` NO
                    significa "lo agregaron a mano" — vale 'auto' cuando la persona TIENE
                    jornadas en el rango y 'manual' cuando no. Con la condición vieja, a
                    quien de verdad trabajó no había forma de sacarlo del período, y por eso
                    no se podía mover a alguien de un período a otro. El período en
                    BORRADOR ya es el candado; uno aprobado/pagado sigue sin permitirlo. */}
                {!readOnly ? (
                  <TouchableOpacity onPress={() => { setEditItem(null); eliminarItem(editItem); }} style={{ marginTop: spacing.sm, padding: spacing.sm, alignItems: 'center' }}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>🗑️ Quitar del período</Text>
                  </TouchableOpacity>
                ) : null}
                <View style={{ height: spacing.lg }} />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Modal: 👤 agregar persona al período (incluye desincorporados) */}
      <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '85%' }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17 }}>👤 Agregar persona al período</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm }}>
              Busca a cualquiera del registro — también a los <Text style={{ fontWeight: '800' }}>desincorporados</Text>. Se le calculan sus jornadas del rango, por si trabajó parte del período antes de salir.
            </Text>
            <TextInput
              value={addQuery}
              onChangeText={setAddQuery}
              placeholder="🔎 Buscar por nombre, cédula o cargo…"
              placeholderTextColor={colors.muted}
              style={{ ...input, marginBottom: spacing.sm }}
            />
            {/* Estado. Viene preseleccionado con el que traías en la lista del período,
                para no tener que buscar a ojo entre todo el registro. */}
            <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
              {([['Todos', 'todos'], ['Activos', 'activos'], ['Inactivos/Desincorporados', 'inactivos']] as const).map(([t, k]) => (
                <TouchableOpacity key={k} onPress={() => setAddEstado(k)} style={chip(addEstado === k)}>
                  <Text style={chipTxt(addEstado === k)}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {addLoading ? (
              <Loading />
            ) : addCandidates.length === 0 ? (
              <Text style={{ color: colors.muted, paddingVertical: spacing.md }}>
                {addQuery.trim()
                  ? 'Nadie coincide con esa búsqueda.'
                  : addEstado === 'inactivos'
                    ? 'No hay inactivos ni desincorporados fuera de este período. Toca "Todos" para ver al resto.'
                    : addEstado === 'activos'
                      ? 'No hay activos fuera de este período. Toca "Todos" para ver también a los desincorporados.'
                      : 'Todo el personal del registro ya está en este período.'}
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
                {addCandidates.map((e: any) => {
                  const fuera = e.status === 'inactivo' || e.status === 'suspendido';
                  return (
                    <TouchableOpacity
                      key={e.id}
                      disabled={busy}
                      onPress={async () => { setAddOpen(false); await agregarPersona(e); }}
                      style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: colors.text, fontWeight: '800' }} numberOfLines={1}>{`${e.first_name} ${e.last_name}`.trim()}</Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                          {[e.cedula, e.cargo].filter(Boolean).join(' · ') || '—'}
                        </Text>
                      </View>
                      {fuera ? <Badge label="Desincorporado" tone="danger" /> : null}
                      <Text style={{ color: colors.accent, fontWeight: '900', fontSize: 18 }}>＋</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            <TouchableOpacity onPress={() => setAddOpen(false)} style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: abono */}
      <Modal visible={!!payFor} transparent animationType="slide" onRequestClose={() => setPayFor(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg }}>
            {payFor ? (
              <>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>Abonar a {payFor.person_name}</Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>Total {usd(payFor.total)} · saldo {usd(saldoOf(payFor))}</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>Monto del abono ($)</Text>
                <TextInput value={pMonto} onChangeText={(t) => setPMonto(onlyDecimal(t))} keyboardType="decimal-pad" inputMode="decimal" placeholder="0" placeholderTextColor={colors.muted} style={input} />
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Método</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                  {METODOS.map((m) => (
                    <TouchableOpacity key={m} onPress={() => setPMetodo(m)} style={chip(pMetodo === m)}><Text style={chipTxt(pMetodo === m)}>{m}</Text></TouchableOpacity>
                  ))}
                </View>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 2 }}>Fecha</Text>
                <DateField value={pFecha} onChange={setPFecha} />
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                  <TouchableOpacity style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }} onPress={() => setPayFor(null)}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.success }} onPress={confirmPay}>
                    <Text style={{ color: '#fff', fontWeight: '800' }}>Registrar abono</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Modal: crear o editar carpeta de períodos */}
      <Modal visible={folderModalOpen} transparent animationType="slide" onRequestClose={() => setFolderModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '88%' }}>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18, marginBottom: spacing.xs }}>
                {editingFolder ? '✏️ Editar carpeta de nómina' : '📁 Nueva carpeta de períodos'}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
                Agrupa varias nóminas semanales o cortes relacionados (ej. «1era Semana de Diciembre», «Cierre Noviembre») para ver su total acumulado en US$ y Bs.
              </Text>

              <Text style={{ color: colors.muted, fontSize: 12 }}>Nombre de la carpeta *</Text>
              <TextInput
                value={fName}
                onChangeText={setFName}
                placeholder="Ej. 1era Semana de Diciembre"
                placeholderTextColor={colors.muted}
                style={{ ...input, marginTop: 4 }}
              />

              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.md }}>Color de identificación</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                {COLORES_CARPETA.map((c) => {
                  const on = fColor === c.hex;
                  return (
                    <TouchableOpacity
                      key={c.hex}
                      onPress={() => setFColor(c.hex)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 6,
                        borderRadius: radius.pill,
                        borderWidth: 2,
                        borderColor: on ? c.hex : colors.border,
                        backgroundColor: on ? c.hex + '1C' : colors.surfaceAlt,
                      }}
                    >
                      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.hex }} />
                      <Text style={{ color: on ? c.hex : colors.text, fontWeight: '700', fontSize: 12 }}>{c.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
                <TouchableOpacity
                  onPress={() => setFolderModalOpen(false)}
                  disabled={savingFolder}
                  style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={guardarCarpeta}
                  disabled={savingFolder}
                  style={{ flex: 2, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.primary, opacity: savingFolder ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>
                    {savingFolder ? 'Guardando…' : editingFolder ? '💾 Guardar cambios' : '📁 Crear carpeta'}
                  </Text>
                </TouchableOpacity>
              </View>

              {editingFolder ? (
                <TouchableOpacity
                  onPress={() => archivarCarpeta(editingFolder)}
                  disabled={savingFolder}
                  style={{ marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: colors.danger }}
                >
                  <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12.5 }}>
                    📦 Archivar carpeta (suelta sus períodos sin borrarlos)
                  </Text>
                </TouchableOpacity>
              ) : null}
              <View style={{ height: spacing.md }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: incluir períodos en carpeta o mover selección a carpeta */}
      <Modal visible={assignModalOpen} transparent animationType="slide" onRequestClose={() => setAssignModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '88%' }}>
            {assignMode === 'incluir' && assignTargetFolder ? (
              <>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>
                  📁 Incluir períodos en «{assignTargetFolder.name}»
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm }}>
                  Marca los períodos que pertenecen a esta carpeta ({assignSelectedPeriodIds.size} seleccionado(s)). Desmarcar uno lo devuelve a Períodos sueltos.
                </Text>
                <TextInput
                  value={assignQuery}
                  onChangeText={setAssignQuery}
                  placeholder="🔎 Buscar período por nombre, fecha o carpeta actual…"
                  placeholderTextColor={colors.muted}
                  style={{ ...input, marginBottom: spacing.sm }}
                />
                <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
                  {periodCandidatesAssign.length === 0 ? (
                    <Text style={{ color: colors.muted, paddingVertical: spacing.md }}>No hay períodos que coincidan.</Text>
                  ) : (
                    periodCandidatesAssign.map((p) => {
                      const checked = assignSelectedPeriodIds.has(p.id);
                      const otraCarpeta = p.folder_id && p.folder_id !== assignTargetFolder.id ? folderById.get(p.folder_id) : null;
                      return (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() =>
                            setAssignSelectedPeriodIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(p.id)) next.delete(p.id);
                              else next.add(p.id);
                              return next;
                            })
                          }
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: spacing.sm,
                            paddingVertical: spacing.sm,
                            borderBottomWidth: 1,
                            borderBottomColor: colors.border,
                          }}
                        >
                          <View
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: 5,
                              borderWidth: 2,
                              borderColor: checked ? colors.primary : colors.border,
                              backgroundColor: checked ? colors.primary : 'transparent',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {checked ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>{p.name}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                              {fmtDMY(p.date_from)} → {fmtDMY(p.date_to)} · {usd(p.total_amount)}
                              {otraCarpeta && !otraCarpeta.archived ? ` · actualmente en 📁 ${otraCarpeta.name}` : ''}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              </>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled">
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>
                  📁 Mover {movePeriodIds.length} período(s) a carpeta
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm }}>
                  Elige la carpeta destino o selecciona «Sin carpeta» para dejarlo suelto. No se alteran empleados ni montos.
                </Text>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
                  <TouchableOpacity
                    onPress={() => setMoveTargetFolderId('')}
                    style={chip(moveTargetFolderId === '')}
                  >
                    <Text style={chipTxt(moveTargetFolderId === '')}>📤 Sin carpeta (suelto)</Text>
                  </TouchableOpacity>
                  {activeFolders.map((f) => {
                    const on = moveTargetFolderId === f.id;
                    return (
                      <TouchableOpacity key={f.id} onPress={() => setMoveTargetFolderId(f.id)} style={chip(on)}>
                        <Text style={chipTxt(on)}>📁 {f.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  onPress={() => setAssignNewFolderOpen((v) => !v)}
                  style={{
                    alignSelf: 'flex-start',
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: colors.primary,
                    marginBottom: spacing.xs,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>＋ Crear nueva carpeta aquí</Text>
                </TouchableOpacity>

                {assignNewFolderOpen ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center', marginBottom: spacing.sm }}>
                    <TextInput
                      value={assignNewFolderName}
                      onChangeText={setAssignNewFolderName}
                      placeholder="Ej. Cierre Noviembre"
                      placeholderTextColor={colors.muted}
                      style={{ ...input, flex: 1, minWidth: 180, paddingVertical: 6 }}
                    />
                    <TouchableOpacity
                      disabled={assignBusy}
                      onPress={crearCarpetaInlineEnMover}
                      style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md }}
                    >
                      <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>Crear y elegir</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </ScrollView>
            )}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setAssignModalOpen(false)}
                disabled={assignBusy}
                style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardarAsignacionCarpeta}
                disabled={assignBusy}
                style={{ flex: 2, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.primary, opacity: assignBusy ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>
                  {assignBusy ? 'Guardando…' : '💾 Aplicar agrupación'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: carpetas archivadas */}
      <Modal visible={archivedFoldersOpen} transparent animationType="slide" onRequestClose={() => setArchivedFoldersOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '75%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: spacing.xs }}>📦 Carpetas archivadas</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Las carpetas archivadas conservan su historial sin borrar ningún período. Puedes restaurarlas cuando quieras.
            </Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {archivedFolders.map((f) => (
                <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm }}>
                  <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>📁 {f.name}</Text>
                  <TouchableOpacity
                    disabled={savingFolder}
                    onPress={() => restaurarCarpeta(f)}
                    style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md }}
                  >
                    <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>↺ Restaurar</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity onPress={() => setArchivedFoldersOpen(false)} style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: configurar Reporte PDF (empresa en encabezado, filtro por empresa, % y Pagado/Saldo) */}
      <Modal visible={reporteModalOpen} transparent animationType="slide" onRequestClose={() => setReporteModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '85%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>⬇️ Configurar Reporte PDF</Text>
            {sel ? (() => {
              const basePrev = baseDocumentos();
              const totPrev = round2(basePrev.reduce((s, it) => s + (Number(it.total) || 0), 0));
              const tasaPrev = tasaDePeriodo(sel);
              return (
                <ScrollView style={{ maxHeight: 460 }}>
                  <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.md }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                      📋 {basePrev.length} persona(s) · Total {usd(totPrev)}{tasaPrev ? ` (${fmtMontoVes(calcularVesDesdeUsd(totPrev, tasaPrev))})` : ''}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                      {itemSelIds.size > 0
                        ? `Selección manual activa (${itemSelIds.size} casilla(s) marcada(s)).`
                        : `Respeta los filtros activos en pantalla${notaFiltro() || ' (todo el período visible)'}.`}
                    </Text>
                  </View>

                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                    1. 🏢 Empresa en el reporte
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.xs }}>
                    Elige qué empresa figura en el encabezado del PDF.
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
                    {EMPRESAS_MEMBRETE_PAGO.map((opt) => {
                      const on = repEmpresaMembrete === opt.key;
                      const label = opt.key === 'periodo' ? `🏛️ ${companyName(sel.company_id)} (por defecto)` : opt.chip;
                      return (
                        <TouchableOpacity key={opt.key} onPress={() => setRepEmpresaMembrete(opt.key)} style={chip(on)}>
                          <Text style={chipTxt(on)}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {itemSelIds.size === 0 && empresasDisponibles.length > 0 ? (
                    <View style={{ marginBottom: spacing.md }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                        2. 🔍 Filtrar personal por empresa
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                        <TouchableOpacity onPress={() => setEmpresaSel(new Set())} style={chip(empresaSel.size === 0)}>
                          <Text style={chipTxt(empresaSel.size === 0)}>Todas ({itemsPorEstado.length})</Text>
                        </TouchableOpacity>
                        {empresasDisponibles.map((e) => {
                          const on = empresaSel.has(e.empresa);
                          return (
                            <TouchableOpacity key={e.empresa} onPress={() => toggleEmpresa(e.empresa)} style={chip(on)}>
                              <Text style={chipTxt(on)}>🏢 {e.empresa} ({e.count})</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                    {itemSelIds.size === 0 && empresasDisponibles.length > 0 ? '3.' : '2.'} 📊 Columnas del PDF
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.xs }}>
                    Elige un formato rápido o marca/desmarca cada columna individualmente:
                  </Text>
                  {(() => {
                    const esSoloTotalPct = !repMostrarPrecio && !repMostrarCant && !repMostrarDevengado && !repMostrarBonos && !repMostrarDeducc && !repMostrarPagadoSaldo && repMostrarPct;
                    const esCompleto = repMostrarCargo && repMostrarPrecio && repMostrarCant && repMostrarDevengado && repMostrarBonos && repMostrarDeducc && !repMostrarPagadoSaldo && repMostrarPct;
                    return (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
                        <TouchableOpacity
                          onPress={() => aplicarPresetColumnasReporte(COLUMNAS_PAGO_SOLO_TOTAL_PCT)}
                          style={chip(esSoloTotalPct)}
                        >
                          <Text style={chipTxt(esSoloTotalPct)}>⚡ Solo Total USD/Bs y %</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => aplicarPresetColumnasReporte(COLUMNAS_PAGO_COMPLETO)}
                          style={chip(esCompleto)}
                        >
                          <Text style={chipTxt(esCompleto)}>📄 Completo (con cálculo)</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })()}

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                    {([
                      { lbl: 'Cargo', on: repMostrarCargo, toggle: () => setRepMostrarCargo((v) => !v) },
                      { lbl: 'Precio', on: repMostrarPrecio, toggle: () => setRepMostrarPrecio((v) => !v) },
                      { lbl: 'Cant.', on: repMostrarCant, toggle: () => setRepMostrarCant((v) => !v) },
                      { lbl: 'Devengado', on: repMostrarDevengado, toggle: () => setRepMostrarDevengado((v) => !v) },
                      { lbl: 'Bonos', on: repMostrarBonos, toggle: () => setRepMostrarBonos((v) => !v) },
                      { lbl: 'Deducc.', on: repMostrarDeducc, toggle: () => setRepMostrarDeducc((v) => !v) },
                      { lbl: '% (Participación)', on: repMostrarPct, toggle: () => setRepMostrarPct((v) => !v) },
                      { lbl: 'Pagado y Saldo', on: repMostrarPagadoSaldo, toggle: () => setRepMostrarPagadoSaldo((v) => !v) },
                    ]).map((col) => (
                      <TouchableOpacity
                        key={col.lbl}
                        onPress={col.toggle}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: spacing.sm + 2,
                          paddingVertical: 6,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: col.on ? colors.primary : colors.border,
                          backgroundColor: col.on ? colors.primary + '18' : colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ fontSize: 13, color: col.on ? colors.primary : colors.muted }}>{col.on ? '☑' : '☐'}</Text>
                        <Text style={{ color: col.on ? colors.text : colors.muted, fontWeight: '700', fontSize: 12 }}>{col.lbl}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
                    «Persona» y «Total (USD/Bs)» siempre se muestran. Desmarca Cargo si prefieres verlo solo en los encabezados azules.
                  </Text>
                </ScrollView>
              );
            })() : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={() => setReporteModalOpen(false)}
                style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={reportePdf}
                style={{ flex: 2, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                  📄 Generar Reporte PDF ({baseDocumentos().length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: Reporte General Consolidado por Empresas / Grupos (modelo Distribución de Comida) */}
      <Modal visible={consolidadoModalOpen} transparent animationType="slide" onRequestClose={() => setConsolidadoModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '90%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>
              📊 Reporte General Consolidado por Empresas
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Selecciona las empresas o grupos de nómina que deseas consolidar. El PDF mostrará KPIs, barra de distribución y tabla con totales USD/Bs y % de participación.
            </Text>
            {sel ? (() => {
              const tasaCons = tasaDePeriodo(sel);
              const esGtLic = consCriterio === 'gt_lic';
              const gtSelBuckets = bucketsGtLicActual.filter((b) => gtLicEmpSel.has(b.key) && (b.renglones > 0 || b.key !== 'sin_asignar'));
              const gtTotUsd = round2(gtSelBuckets.reduce((s, b) => s + b.totalUsd, 0));
              const gtTotPers = gtSelBuckets.reduce((s, b) => s + b.personasUnicas, 0);

              const selList = gruposConsolidado.filter(
                (g) => consSelectedIds.has(g.id) && (!consOcultarEnCero || g.totalUsd > 0),
              );
              const totConsUsd = esGtLic ? gtTotUsd : round2(selList.reduce((s, g) => s + g.totalUsd, 0));
              const totConsPers = esGtLic ? gtTotPers : selList.reduce((s, g) => s + g.personas, 0);
              const countBtn = esGtLic ? gtSelBuckets.filter((b) => b.personasUnicas > 0).length : selList.length;

              return (
                <>
                  <ScrollView style={{ maxHeight: 470 }}>
                    {/* Resumen en vivo de la selección */}
                    <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.md }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                        🏢 {countBtn} empresa(s) · 👥 {totConsPers} persona(s) · Total {usd(totConsUsd)}
                        {tasaCons ? ` (${fmtMontoVes(calcularVesDesdeUsd(totConsUsd, tasaCons))})` : ''}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                        Los porcentajes (%) se calculan sobre este Total General Consolidado ({usd(totConsUsd)} = 100,00%).
                      </Text>
                    </View>

                    {/* Criterio de agrupación */}
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                      1. 🗂️ Agrupar consolidado por
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
                      <TouchableOpacity
                        onPress={() => cambiarCriterioConsolidado('gt_lic')}
                        style={{ flexGrow: 1, flexBasis: 170, ...chip(consCriterio === 'gt_lic'), alignItems: 'center' }}
                      >
                        <Text style={chipTxt(consCriterio === 'gt_lic')}>🤝 Golden / Liccione / Compartidos</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => cambiarCriterioConsolidado('grupos')}
                        style={{ flexGrow: 1, flexBasis: 140, ...chip(consCriterio === 'grupos'), alignItems: 'center' }}
                      >
                        <Text style={chipTxt(consCriterio === 'grupos')}>🏷️ Grupos de nómina</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => cambiarCriterioConsolidado('empresa_ficha')}
                        style={{ flexGrow: 1, flexBasis: 140, ...chip(consCriterio === 'empresa_ficha'), alignItems: 'center' }}
                      >
                        <Text style={chipTxt(consCriterio === 'empresa_ficha')}>🏢 Empresa de ficha</Text>
                      </TouchableOpacity>
                    </View>

                    {esGtLic ? (
                      <>
                        {/* Vista Golden Touch / Compartidos / Liccione (los 3 informes combinados en uno) */}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                            2. ✅ Empresas a combinar en el informe
                          </Text>
                          {puedeTarifa ? (
                            <TouchableOpacity
                              onPress={() => {
                                setGtLicEditorQuery('');
                                setGtLicEditorOpen(true);
                              }}
                              style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.primary + '18', borderWidth: 1, borderColor: colors.primary }}
                            >
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>✏️ Asignar personal</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginBottom: spacing.md, overflow: 'hidden' }}>
                          {bucketsGtLicActual.map((b, idx) => {
                            const on = gtLicEmpSel.has(b.key);
                            const pctPrev = on && gtTotUsd > 0 ? ((b.totalUsd / gtTotUsd) * 100).toFixed(2) : null;
                            return (
                              <TouchableOpacity
                                key={b.key}
                                onPress={() => toggleGtLicEmp(b.key)}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: spacing.sm,
                                  paddingHorizontal: spacing.sm + 2,
                                  paddingVertical: 10,
                                  backgroundColor: on ? colors.primary + '10' : colors.surface,
                                  borderBottomWidth: idx < bucketsGtLicActual.length - 1 ? 1 : 0,
                                  borderBottomColor: colors.border,
                                }}
                              >
                                <View
                                  style={{
                                    width: 22,
                                    height: 22,
                                    borderRadius: 5,
                                    borderWidth: 2,
                                    borderColor: on ? colors.primary : colors.border,
                                    backgroundColor: on ? colors.primary : 'transparent',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                                </View>
                                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: b.color }} />
                                <View style={{ flex: 1 }}>
                                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                                    {b.icon} {b.label}
                                  </Text>
                                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                                    {b.personasUnicas} persona(s) con pago
                                  </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                  <Text style={{ color: b.totalUsd > 0 ? colors.success : colors.muted, fontWeight: '800', fontSize: 13, fontVariant: ['tabular-nums'] as any }}>
                                    {usd(b.totalUsd)}
                                  </Text>
                                  {pctPrev !== null ? (
                                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>{pctPrev}%</Text>
                                  ) : null}
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                          3. ⚙️ Opciones del informe combinado
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                          <TouchableOpacity
                            onPress={() => setGtLicProrrateo((v) => !v)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: spacing.sm + 2,
                              paddingVertical: 6,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: gtLicProrrateo ? colors.primary : colors.border,
                              backgroundColor: gtLicProrrateo ? colors.primary + '18' : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ fontSize: 13, color: gtLicProrrateo ? colors.primary : colors.muted }}>
                              {gtLicProrrateo ? '☑' : '☐'}
                            </Text>
                            <Text style={{ color: gtLicProrrateo ? colors.text : colors.muted, fontWeight: '700', fontSize: 12 }}>
                              ⚖️ Cuadro prorrateo 50/50 de Compartidos
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setGtLicMostrarPC((v) => !v)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: spacing.sm + 2,
                              paddingVertical: 6,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: gtLicMostrarPC ? colors.primary : colors.border,
                              backgroundColor: gtLicMostrarPC ? colors.primary + '18' : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ fontSize: 13, color: gtLicMostrarPC ? colors.primary : colors.muted }}>
                              {gtLicMostrarPC ? '☑' : '☐'}
                            </Text>
                            <Text style={{ color: gtLicMostrarPC ? colors.text : colors.muted, fontWeight: '700', fontSize: 12 }}>
                              💰 Mostrar Precio y Cant. en el Detallado
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
                          💡 «PDF Resumido» genera 1 hoja ejecutiva con las 3 empresas y su %. «PDF Detallado» combina además los 3 listados completos por cargo (Golden Touch + Compartidos + Liccione) en un solo documento.
                        </Text>
                      </>
                    ) : (
                      <>
                        {/* Selección de empresas / grupos */}
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                          2. ✅ Empresas / grupos a incluir ({consSelectedIds.size} de {gruposConsolidado.length})
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                          <TouchableOpacity
                            onPress={() => setConsSelectedIds(new Set(gruposConsolidado.map((g) => g.id)))}
                            style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                          >
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>☑ Seleccionar todas</Text>
                          </TouchableOpacity>
                          {consCriterio === 'grupos' ? (
                            <TouchableOpacity
                              onPress={() => setConsSelectedIds(new Set(gruposConsolidado.filter((g) => g.esGrupoApartado).map((g) => g.id)))}
                              style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                            >
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>🏷️ Solo grupos apartados</Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => setConsSelectedIds(new Set(gruposConsolidado.filter((g) => g.totalUsd > 0).map((g) => g.id)))}
                            style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                          >
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>💵 Solo con monto</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setConsSelectedIds(new Set())}
                            style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                          >
                            <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 11.5 }}>✕ Limpiar</Text>
                          </TouchableOpacity>
                        </View>

                        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginBottom: spacing.md, overflow: 'hidden' }}>
                          {gruposConsolidado.map((g, idx) => {
                            const on = consSelectedIds.has(g.id);
                            const pctPrev = on && totConsUsd > 0 ? ((g.totalUsd / totConsUsd) * 100).toFixed(1) : null;
                            return (
                              <TouchableOpacity
                                key={g.id}
                                onPress={() => toggleConsGrupo(g.id)}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: spacing.sm,
                                  paddingHorizontal: spacing.sm + 2,
                                  paddingVertical: 9,
                                  backgroundColor: on ? colors.primary + '10' : colors.surface,
                                  borderBottomWidth: idx < gruposConsolidado.length - 1 ? 1 : 0,
                                  borderBottomColor: colors.border,
                                }}
                              >
                                <View
                                  style={{
                                    width: 22,
                                    height: 22,
                                    borderRadius: 5,
                                    borderWidth: 2,
                                    borderColor: on ? colors.primary : colors.border,
                                    backgroundColor: on ? colors.primary : 'transparent',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                                </View>
                                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: g.color }} />
                                <View style={{ flex: 1 }}>
                                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                                    {g.label}
                                  </Text>
                                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                                    {g.personas} persona(s){g.conPago !== g.personas ? ` · ${g.conPago} con pago` : ''}
                                  </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                  <Text style={{ color: g.totalUsd > 0 ? colors.success : colors.muted, fontWeight: '800', fontSize: 13, fontVariant: ['tabular-nums'] as any }}>
                                    {usd(g.totalUsd)}
                                  </Text>
                                  {pctPrev !== null ? (
                                    <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>
                                      {pctPrev}%
                                    </Text>
                                  ) : null}
                                </View>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        {/* Membrete */}
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                          3. 🏛️ Empresa en el membrete
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
                          {EMPRESAS_MEMBRETE_PAGO.map((opt) => {
                            const on = consEmpresaMembrete === opt.key;
                            const label = opt.key === 'periodo' ? `🏛️ ${companyName(sel.company_id)} (por defecto)` : opt.chip;
                            return (
                              <TouchableOpacity key={opt.key} onPress={() => setConsEmpresaMembrete(opt.key)} style={chip(on)}>
                                <Text style={chipTxt(on)}>{label}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        {/* Orden y opciones */}
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                          4. ⚙️ Orden y opciones
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                          <TouchableOpacity
                            onPress={() => setConsOrden('monto_desc')}
                            style={chip(consOrden === 'monto_desc')}
                          >
                            <Text style={chipTxt(consOrden === 'monto_desc')}>📉 Mayor a menor monto</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setConsOrden('alfabetico')}
                            style={chip(consOrden === 'alfabetico')}
                          >
                            <Text style={chipTxt(consOrden === 'alfabetico')}>🔤 Orden alfabético (A → Z)</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => setConsOcultarEnCero((v) => !v)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                              paddingHorizontal: spacing.sm + 2,
                              paddingVertical: 6,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: consOcultarEnCero ? colors.primary : colors.border,
                              backgroundColor: consOcultarEnCero ? colors.primary + '18' : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ fontSize: 13, color: consOcultarEnCero ? colors.primary : colors.muted }}>
                              {consOcultarEnCero ? '☑' : '☐'}
                            </Text>
                            <Text style={{ color: consOcultarEnCero ? colors.text : colors.muted, fontWeight: '700', fontSize: 12 }}>
                              Ocultar empresas en $0,00
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </ScrollView>

                  {/* Botones de acción (Resumido y Detallado, igual que Distribución de Comida) */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
                    <TouchableOpacity
                      onPress={() => setConsolidadoModalOpen(false)}
                      style={{ flexGrow: 1, flexBasis: 95, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => consolidadoEmpresasPdf('resumido')}
                      disabled={countBtn === 0}
                      style={{ flexGrow: 1, flexBasis: 140, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand, opacity: countBtn === 0 ? 0.5 : 1 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5, textAlign: 'center' }}>
                        📄 PDF Resumido ({countBtn})
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => consolidadoEmpresasPdf('detallado')}
                      disabled={countBtn === 0}
                      style={{ flexGrow: 1, flexBasis: 145, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: countBtn === 0 ? 0.5 : 1 }}
                    >
                      <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12.5, textAlign: 'center' }}>
                        {esGtLic ? `📋 PDF Detallado (3 en 1)` : `📋 PDF Detallado (${countBtn})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })() : null}
          </View>
        </View>
      </Modal>

      {/* Modal: Reporte General Consolidado de Nóminas seleccionadas (vista «Por período») */}
      <Modal visible={consNomModalOpen} transparent animationType="slide" onRequestClose={() => setConsNomModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '92%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>
              📊 Reporte Consolidado de Nóminas
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Selecciona las nóminas que quieres consolidar (de una misma carpeta o combinando varias). El PDF mostrará KPIs, barra porcentual y totales en USD y Bs.
            </Text>
            {(() => {
              const selEfectivas = consNomSeleccionados.filter(
                (p) => !consNomOcultarCero || round2(Number(p.total_amount) || 0) > 0,
              );
              const resumenSel = sumarPeriodosCarpeta(selEfectivas, tasaDePeriodo);
              return (
                <>
                  {/* Resumen en vivo fijo arriba */}
                  <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                      📋 {resumenSel.cantidad} nómina(s) seleccionada(s) · Total {usd(resumenSel.totalUsd)}
                      {resumenSel.conTasaCount > 0 ? ` (${fmtMontoVes(resumenSel.totalVes)})` : ''}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                      {resumenSel.cantidad > 0
                        ? `Los porcentajes (%) se calculan sobre ${usd(resumenSel.totalUsd)} = 100,00%.`
                        : 'Marca al menos una nómina de la lista para habilitar el reporte.'}
                    </Text>
                  </View>

                  <ScrollView style={{ maxHeight: 470 }} keyboardShouldPersistTaps="handled">
                    {/* Buscador y filtros rápidos de carpeta / estado */}
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                      1. ✅ Seleccionar nóminas ({consNomSelIds.size} marcadas)
                    </Text>
                    <TextInput
                      value={consNomQuery}
                      onChangeText={setConsNomQuery}
                      placeholder="🔎 Buscar nómina (ej. 2da quincena, Carbozulia, diciembre…)"
                      placeholderTextColor={colors.muted}
                      style={{ ...input, marginBottom: spacing.xs, paddingVertical: 7 }}
                    />

                    {/* Filtro rápido por carpeta */}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.xs }}>
                      <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 2 }}>
                        <TouchableOpacity onPress={() => setConsNomFolder('todas')} style={chip(consNomFolder === 'todas')}>
                          <Text style={chipTxt(consNomFolder === 'todas')}>Todas ({periods.length})</Text>
                        </TouchableOpacity>
                        {activeFolders.map((f) => {
                          const on = consNomFolder === f.id;
                          return (
                            <TouchableOpacity key={f.id} onPress={() => setConsNomFolder(f.id)} style={chip(on)}>
                              <Text style={chipTxt(on)}>📁 {f.name}</Text>
                            </TouchableOpacity>
                          );
                        })}
                        {agrupadoCarpetas.totalPeriodosSueltos > 0 ? (
                          <TouchableOpacity onPress={() => setConsNomFolder('sueltos')} style={chip(consNomFolder === 'sueltos')}>
                            <Text style={chipTxt(consNomFolder === 'sueltos')}>📄 Sueltos</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </ScrollView>

                    {/* Filtro por estado + acciones rápidas */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                      {([
                        { k: 'todos', l: 'Todos' },
                        { k: 'pagada', l: 'Pagada' },
                        { k: 'aprobada', l: 'Aprobada' },
                        { k: 'borrador', l: 'Borrador' },
                      ] as const).map((st) => {
                        const on = consNomStatus === st.k;
                        return (
                          <TouchableOpacity
                            key={st.k}
                            onPress={() => setConsNomStatus(st.k)}
                            style={{
                              paddingHorizontal: spacing.sm + 2,
                              paddingVertical: 4,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: on ? colors.primary : colors.border,
                              backgroundColor: on ? colors.primary : colors.surfaceAlt,
                            }}
                          >
                            <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{st.l}</Text>
                          </TouchableOpacity>
                        );
                      })}
                      <TouchableOpacity
                        onPress={() =>
                          setConsNomSelIds((prev) => {
                            const next = new Set(prev);
                            consNomCandidatos.forEach((p) => next.add(p.id));
                            return next;
                          })
                        }
                        style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>☑ Marcar visibles ({consNomCandidatos.length})</Text>
                      </TouchableOpacity>
                      {consNomSelIds.size > 0 ? (
                        <TouchableOpacity
                          onPress={() => setConsNomSelIds(new Set())}
                          style={{ paddingHorizontal: spacing.sm + 2, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                        >
                          <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 11.5 }}>✕ Limpiar ({consNomSelIds.size})</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    {/* Lista seleccionable de nóminas */}
                    <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginBottom: spacing.md, overflow: 'hidden' }}>
                      {consNomCandidatos.length === 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', padding: spacing.md }}>
                          No hay nóminas que coincidan con los filtros actuales.
                        </Text>
                      ) : (
                        consNomCandidatos.map((p, idx) => {
                          const on = consNomSelIds.has(p.id);
                          const f = p.folder_id ? folderById.get(p.folder_id) : null;
                          const fNombre = f && !f.archived ? f.name : null;
                          const amt = round2(Number(p.total_amount) || 0);
                          const tasaP = tasaDePeriodo(p);
                          const pctPrev = on && resumenSel.totalUsd > 0 ? ((amt / resumenSel.totalUsd) * 100).toFixed(1) : null;
                          const stMeta = PAGO_STATUS_META[p.status] ?? PAGO_STATUS_META.borrador;
                          return (
                            <TouchableOpacity
                              key={p.id}
                              onPress={() => toggleConsNomina(p.id)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: spacing.sm,
                                paddingHorizontal: spacing.sm + 2,
                                paddingVertical: 9,
                                backgroundColor: on ? colors.primary + '12' : colors.surface,
                                borderBottomWidth: idx < consNomCandidatos.length - 1 ? 1 : 0,
                                borderBottomColor: colors.border,
                              }}
                            >
                              <View
                                style={{
                                  width: 22,
                                  height: 22,
                                  borderRadius: 5,
                                  borderWidth: 2,
                                  borderColor: on ? colors.primary : colors.border,
                                  backgroundColor: on ? colors.primary : 'transparent',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {on ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                                  {p.name}
                                </Text>
                                <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>
                                  {fmtDMY(p.date_from)} → {fmtDMY(p.date_to)} · {stMeta.label}
                                  {fNombre ? ` · 📁 ${fNombre}` : ''}
                                </Text>
                              </View>
                              <View style={{ alignItems: 'flex-end' }}>
                                <Text style={{ color: amt > 0 ? colors.success : colors.muted, fontWeight: '800', fontSize: 12.5, fontVariant: ['tabular-nums'] as any }}>
                                  {usd(amt)}
                                </Text>
                                {pctPrev !== null ? (
                                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>{pctPrev}%</Text>
                                ) : tasaP ? (
                                  <Text style={{ color: '#0F766E', fontWeight: '700', fontSize: 10.5 }}>
                                    {fmtMontoVes(calcularVesDesdeUsd(amt, tasaP))}
                                  </Text>
                                ) : null}
                              </View>
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </View>

                    {/* Título opcional */}
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                      2. ✏️ Título del reporte (opcional)
                    </Text>
                    <TextInput
                      value={consNomTitulo}
                      onChangeText={setConsNomTitulo}
                      placeholder="Ej. Cierre 2da Quincena de Diciembre (vacío = título estándar)"
                      placeholderTextColor={colors.muted}
                      style={{ ...input, marginBottom: spacing.md, paddingVertical: 7 }}
                    />

                    {/* Membrete */}
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                      3. 🏛️ Empresa en el membrete
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
                      {EMPRESAS_MEMBRETE_PAGO.map((opt) => {
                        const on = consNomMembrete === opt.key;
                        const label = opt.key === 'periodo' ? `🏛️ ${EMPLEADOR} (por defecto)` : opt.chip;
                        return (
                          <TouchableOpacity key={opt.key} onPress={() => setConsNomMembrete(opt.key)} style={chip(on)}>
                            <Text style={chipTxt(on)}>{label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* Orden y opciones */}
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs }}>
                      4. ⚙️ Orden y opciones
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                      <TouchableOpacity onPress={() => setConsNomOrden('monto_desc')} style={chip(consNomOrden === 'monto_desc')}>
                        <Text style={chipTxt(consNomOrden === 'monto_desc')}>📉 Mayor a menor monto</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setConsNomOrden('fecha_desc')} style={chip(consNomOrden === 'fecha_desc')}>
                        <Text style={chipTxt(consNomOrden === 'fecha_desc')}>📅 Más recientes primero</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setConsNomOrden('alfabetico')} style={chip(consNomOrden === 'alfabetico')}>
                        <Text style={chipTxt(consNomOrden === 'alfabetico')}>🔤 A → Z</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setConsNomOcultarCero((v) => !v)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: spacing.sm + 2,
                          paddingVertical: 6,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: consNomOcultarCero ? colors.primary : colors.border,
                          backgroundColor: consNomOcultarCero ? colors.primary + '18' : colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ fontSize: 13, color: consNomOcultarCero ? colors.primary : colors.muted }}>
                          {consNomOcultarCero ? '☑' : '☐'}
                        </Text>
                        <Text style={{ color: consNomOcultarCero ? colors.text : colors.muted, fontWeight: '700', fontSize: 12 }}>
                          Ocultar nóminas en $0,00
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Paso 5: Combinar los 3 informes Golden Touch / Compartidos / Liccione en un solo PDF */}
                    <View style={{ marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: consNomConGtLic ? colors.primary : colors.border, backgroundColor: consNomConGtLic ? colors.primary + '10' : colors.surfaceAlt }}>
                      <TouchableOpacity
                        onPress={() => setConsNomConGtLic((v) => !v)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                      >
                        <View
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 5,
                            borderWidth: 2,
                            borderColor: consNomConGtLic ? colors.primary : colors.border,
                            backgroundColor: consNomConGtLic ? colors.primary : 'transparent',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {consNomConGtLic ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 13 }}>✓</Text> : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                            5. 🤝 Combinar desglose Golden Touch · Compartidos · Liccione
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            Trae el personal de las nóminas seleccionadas y combina en un solo PDF los 3 informes (Golden Touch, Compartidos y Liccione) con totales y %.
                          </Text>
                        </View>
                      </TouchableOpacity>

                      {consNomConGtLic ? (
                        <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            {(['golden', 'compartidos', 'liccione'] as const).map((ek) => {
                              const meta = EMPRESAS_DISTRIBUCION_META[ek];
                              const on = gtLicEmpSel.has(ek);
                              return (
                                <TouchableOpacity
                                  key={ek}
                                  onPress={() => toggleGtLicEmp(ek)}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 5,
                                    paddingHorizontal: spacing.sm + 2,
                                    paddingVertical: 5,
                                    borderRadius: radius.pill,
                                    borderWidth: 1,
                                    borderColor: on ? meta.color : colors.border,
                                    backgroundColor: on ? meta.color + '20' : colors.surface,
                                  }}
                                >
                                  <Text style={{ fontSize: 12, color: on ? meta.color : colors.muted }}>{on ? '☑' : '☐'}</Text>
                                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11.5 }}>{meta.icon} {meta.shortLabel}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>

                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => setConsNomGtLicDetalle((v) => !v)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: spacing.sm + 2,
                                paddingVertical: 5,
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: consNomGtLicDetalle ? colors.primary : colors.border,
                                backgroundColor: consNomGtLicDetalle ? colors.primary + '18' : colors.surface,
                              }}
                            >
                              <Text style={{ fontSize: 12, color: consNomGtLicDetalle ? colors.primary : colors.muted }}>{consNomGtLicDetalle ? '☑' : '☐'}</Text>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>📋 Incluir listado por cargo en Detallado</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setGtLicProrrateo((v) => !v)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: spacing.sm + 2,
                                paddingVertical: 5,
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: gtLicProrrateo ? colors.primary : colors.border,
                                backgroundColor: gtLicProrrateo ? colors.primary + '18' : colors.surface,
                              }}
                            >
                              <Text style={{ fontSize: 12, color: gtLicProrrateo ? colors.primary : colors.muted }}>{gtLicProrrateo ? '☑' : '☐'}</Text>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>⚖️ Cuadro prorrateo 50/50</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setGtLicMostrarPC((v) => !v)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: spacing.sm + 2,
                                paddingVertical: 5,
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: gtLicMostrarPC ? colors.primary : colors.border,
                                backgroundColor: gtLicMostrarPC ? colors.primary + '18' : colors.surface,
                              }}
                            >
                              <Text style={{ fontSize: 12, color: gtLicMostrarPC ? colors.primary : colors.muted }}>{gtLicMostrarPC ? '☑' : '☐'}</Text>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>💰 Precio y Cant.</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : null}
                    </View>
                  </ScrollView>

                  {/* Botones de acción (Resumido y Detallado) */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
                    <TouchableOpacity
                      onPress={() => setConsNomModalOpen(false)}
                      disabled={consNomBusy}
                      style={{ flexGrow: 1, flexBasis: 95, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => generarConsolidadoNominasPdf('resumido')}
                      disabled={resumenSel.cantidad === 0 || consNomBusy}
                      style={{ flexGrow: 1, flexBasis: 140, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand, opacity: resumenSel.cantidad === 0 || consNomBusy ? 0.5 : 1 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5, textAlign: 'center' }}>
                        {consNomBusy ? 'Generando…' : `📄 PDF Resumido (${resumenSel.cantidad})`}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => generarConsolidadoNominasPdf('detallado')}
                      disabled={resumenSel.cantidad === 0 || consNomBusy}
                      style={{ flexGrow: 1, flexBasis: 145, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, opacity: resumenSel.cantidad === 0 || consNomBusy ? 0.5 : 1 }}
                    >
                      <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 12.5, textAlign: 'center' }}>
                        {consNomBusy ? 'Generando…' : consNomConGtLic ? `📋 PDF Combinado (${resumenSel.cantidad})` : `📋 PDF Detallado (${resumenSel.cantidad})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Modal: asignar personal a Golden Touch / Compartidos / Liccione (sincronizado en Supabase) */}
      <Modal visible={gtLicEditorOpen} transparent animationType="slide" onRequestClose={() => setGtLicEditorOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '90%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 4 }}>
              ✏️ Clasificar personal: Golden Touch · Compartidos · Liccione
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.sm }}>
              Los cambios se guardan en la nube para todas las nóminas futuras. Solo muestra personal con monto en este período.
            </Text>
            <TextInput
              value={gtLicEditorQuery}
              onChangeText={setGtLicEditorQuery}
              placeholder="🔎 Buscar persona o cargo…"
              placeholderTextColor={colors.muted}
              style={{ ...input, marginBottom: spacing.sm, paddingVertical: 7 }}
            />
            {(() => {
              const nq = norm(gtLicEditorQuery).trim();
              const conMonto = items
                .filter((it) => round2(Number(it.total) || 0) > 0)
                .filter((it) => !nq || norm(`${it.person_name} ${it.cargo ?? ''}`).includes(nq))
                .sort((a, b) => cmpText(a.person_name, b.person_name));
              return (
                <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
                  {conMonto.map((it) => {
                    const actual = resolverEmpresaDistribucion({
                      employeeId: it.employee_id,
                      personName: it.person_name,
                      empresaFicha: it.employee_id ? itemEmployeeEmpresaNomina.get(it.employee_id) : null,
                      mapaGuardado: mapaDistGtLic,
                    });
                    return (
                      <View
                        key={it.id}
                        style={{
                          paddingVertical: 8,
                          borderBottomWidth: 1,
                          borderBottomColor: colors.border,
                          gap: 6,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>{it.person_name}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>{it.cargo || 'Sin cargo'}</Text>
                          </View>
                          <Text style={{ color: colors.success, fontWeight: '800', fontSize: 12 }}>{usd(Number(it.total) || 0)}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {(['golden', 'compartidos', 'liccione'] as const).map((ek) => {
                            const meta = EMPRESAS_DISTRIBUCION_META[ek];
                            const on = actual === ek;
                            return (
                              <TouchableOpacity
                                key={ek}
                                disabled={gtLicSaving}
                                onPress={() => asignarEmpresaGtLicPersona(it, ek)}
                                style={{
                                  flex: 1,
                                  paddingVertical: 5,
                                  borderRadius: radius.md,
                                  borderWidth: 1,
                                  borderColor: on ? meta.color : colors.border,
                                  backgroundColor: on ? meta.color : colors.surfaceAlt,
                                  alignItems: 'center',
                                }}
                              >
                                <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 11 }}>
                                  {meta.icon} {ek === 'golden' ? 'Golden' : ek === 'liccione' ? 'Liccione' : 'Compartido'}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              );
            })()}
            <TouchableOpacity
              onPress={() => setGtLicEditorOpen(false)}
              style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                {gtLicSaving ? 'Guardando…' : '✓ Listo'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal: Quincena Fija masiva / Copia paralela / Reversión (100% reversible, sin borrar días) */}
      <Modal visible={qfBatchOpen} transparent animationType="slide" onRequestClose={() => setQfBatchOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '92%' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: 4 }}>
              📅 Pago por Quincena Fija (Reversible)
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
              Paga quincena completa fija (ej. $600 mensual = $300 quincenal), sin importar si tiene 15 o 16 días. Conserva intactos tus días y tarifas por día por si decides volver atrás, o crea una copia paralela para tener ambos montados.
            </Text>
            {sel ? (() => {
              const tasaQ = tasaDePeriodo(sel);
              const nq = norm(qfQuery).trim();
              const listaFiltrada = qfItemsBase
                .filter((it) => !nq || norm(`${it.person_name} ${it.cargo ?? ''}`).includes(nq))
                .slice()
                .sort((a, b) => cmpText(a.person_name, b.person_name));
              const totalActualAlcance = round2(qfItemsBase.reduce((s, it) => s + (Number(it.total) || 0), 0));
              let totalConQf = 0;
              let conTarifaQ = 0;
              let yaEnQf = 0;
              qfItemsBase.forEach((it) => {
                const qfAct = extraerQuincenaFijaNomina(it.nota);
                if (qfAct) yaEnQf++;
                const pQ = redondearTarifaNomina(parseNum(qfPrices[it.id] ?? ''));
                if (pQ > 0) {
                  conTarifaQ++;
                  const notaSim = inyectarQuincenaFijaEnNota(it.nota, pQ, qfAct ? qfAct.quincenas : 1);
                  totalConQf += totalOf({ ...it, nota: notaSim, overridden: true }, sel.mode, 'borrador');
                } else {
                  totalConQf += Number(it.total) || 0;
                }
              });
              totalConQf = round2(totalConQf);
              const diffUsd = round2(totalConQf - totalActualAlcance);

              return (
                <>
                  {/* Comparativo en vivo Antes vs Después */}
                  <View style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#4F46E5', borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <View>
                        <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>ACTUAL ({qfItemsBase.length} PERS.)</Text>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] as any }}>
                          {usd(totalActualAlcance)}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ color: '#4F46E5', fontSize: 10.5, fontWeight: '800' }}>CON QUINCENA FIJA ({conTarifaQ} CON TARIFA)</Text>
                        <Text style={{ color: colors.success, fontWeight: '900', fontSize: 16, fontVariant: ['tabular-nums'] as any }}>
                          {usd(totalConQf)}
                          {diffUsd !== 0 ? ` (${diffUsd > 0 ? '+' : ''}${usd(diffUsd)})` : ''}
                        </Text>
                        {tasaQ ? (
                          <Text style={{ color: '#0F766E', fontSize: 11, fontWeight: '700' }}>
                            ≈ {fmtMontoVes(calcularVesDesdeUsd(totalConQf, tasaQ))}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* Selector de alcance */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                    <TouchableOpacity onPress={() => setQfScope('con_monto')} style={chip(qfScope === 'con_monto')}>
                      <Text style={chipTxt(qfScope === 'con_monto')}>
                        💵 Con monto ({items.filter((i) => round2(Number(i.total) || 0) > 0 || Boolean(extraerQuincenaFijaNomina(i.nota))).length})
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setQfScope('vista')} style={chip(qfScope === 'vista')}>
                      <Text style={chipTxt(qfScope === 'vista')}>👁️ Vista actual ({itemsShown.length})</Text>
                    </TouchableOpacity>
                    {itemSelIds.size > 0 ? (
                      <TouchableOpacity onPress={() => setQfScope('seleccion')} style={chip(qfScope === 'seleccion')}>
                        <Text style={chipTxt(qfScope === 'seleccion')}>☑️ Seleccionados ({itemSelIds.size})</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <TextInput
                    value={qfQuery}
                    onChangeText={setQfQuery}
                    placeholder="🔎 Buscar trabajador o cargo para ajustar su quincena…"
                    placeholderTextColor={colors.muted}
                    style={{ ...input, marginBottom: spacing.xs, paddingVertical: 7 }}
                  />

                  <ScrollView style={{ maxHeight: 330 }} keyboardShouldPersistTaps="handled">
                    {listaFiltrada.length === 0 ? (
                      <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center', padding: spacing.md }}>
                        No hay trabajadores en este alcance.
                      </Text>
                    ) : (
                      listaFiltrada.map((it) => {
                        const qfCur = extraerQuincenaFijaNomina(it.nota);
                        const pTxt = qfPrices[it.id] ?? '';
                        const pNum = redondearTarifaNomina(parseNum(pTxt));
                        return (
                          <View
                            key={it.id}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: spacing.sm,
                              paddingVertical: 7,
                              borderBottomWidth: 1,
                              borderBottomColor: colors.border,
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                                  {it.person_name}
                                </Text>
                                {qfCur ? (
                                  <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 10 }}>· 📅 Quinc. fija</Text>
                                ) : null}
                              </View>
                              <Text style={{ color: colors.muted, fontSize: 10.5 }} numberOfLines={1}>
                                Actual: {usd(Number(it.total) || 0)}
                                {Number(it.precio_semana) > 0 ? ` · Sem ${usd(Number(it.precio_semana))}` : ''}
                                {Number(it.dias) > 0 ? ` · ${it.dias}d` : ''}
                              </Text>
                            </View>
                            <View style={{ width: 108 }}>
                              <Text style={{ color: '#4F46E5', fontSize: 9.5, fontWeight: '800' }}>📅 Quincena ($)</Text>
                              <TextInput
                                value={pTxt}
                                onChangeText={(t) => setQfPrices((prev) => ({ ...prev, [it.id]: onlyDecimal(t) }))}
                                keyboardType="decimal-pad"
                                inputMode="decimal"
                                placeholder="0.00"
                                placeholderTextColor={colors.muted}
                                style={{ ...input, paddingVertical: 5, textAlign: 'right', fontWeight: '800', borderColor: pNum > 0 ? '#4F46E5' : colors.border }}
                              />
                            </View>
                          </View>
                        );
                      })
                    )}
                  </ScrollView>

                  {/* Botones de acción: Aplicar en este período, Crear copia paralela, Revertir */}
                  <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <TouchableOpacity
                        disabled={qfBusy || conTarifaQ === 0}
                        onPress={aplicarQfEnPeriodoActual}
                        style={{ flexGrow: 1, flexBasis: 170, minHeight: 42, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4F46E5', opacity: qfBusy || conTarifaQ === 0 ? 0.5 : 1 }}
                      >
                        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' }}>
                          {qfBusy ? 'Aplicando…' : `✅ Aplicar aquí (${conTarifaQ})`}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={qfBusy || conTarifaQ === 0}
                        onPress={crearCopiaParalelaQuincenaFija}
                        style={{ flexGrow: 1, flexBasis: 180, minHeight: 42, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand, opacity: qfBusy || conTarifaQ === 0 ? 0.5 : 1 }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12, textAlign: 'center' }}>
                          {qfBusy ? 'Creando…' : '📋 Crear copia paralela'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {yaEnQf > 0 ? (
                        <TouchableOpacity
                          disabled={qfBusy}
                          onPress={revertirQfEnPeriodoActual}
                          style={{ flexGrow: 1, flexBasis: 170, minHeight: 40, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}
                        >
                          <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 12, textAlign: 'center' }}>
                            ↩ Volver a {MODE_LABEL[sel.mode]} ({yaEnQf})
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        disabled={qfBusy}
                        onPress={() => setQfBatchOpen(false)}
                        style={{ flexGrow: 1, flexBasis: 110, minHeight: 40, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Cerrar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              );
            })() : null}
          </View>
        </View>
      </Modal>

      <CartaBancoTerceroModal
        visible={!!cartaBancoFor}
        emp={cartaBancoFor}
        cartaActual={cartaBancoFor ? mapaCartasTercero[cartaBancoFor.id] ?? null : null}
        currentUserName={fullName || null}
        onClose={() => setCartaBancoFor(null)}
        onSaved={({ carta, mapa }) => {
          setMapaCartasLocal(mapa);
          if (cartaBancoFor) {
            setItemEmployeeRecord((prev) => {
              const next = new Map(prev);
              const cur = next.get(cartaBancoFor.id);
              if (cur) {
                next.set(cartaBancoFor.id, {
                  ...cur,
                  bank_name: carta.bancoNombre || cur.bank_name,
                  bank_account: carta.numeroCuenta || cur.bank_account,
                  bank_holder: carta.titularNombre || cur.bank_holder,
                  bank_cedula: carta.titularCedula || cur.bank_cedula,
                });
              }
              return next;
            });
          }
        }}
      />
    </Screen>
  );
}
