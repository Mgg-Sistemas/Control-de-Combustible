// 💰 REPORTE CONSOLIDADO DE PAGOS — la pestaña de Reportes (19-oct-2026).
//
// Junta los CUATRO pagos (jornadas, horómetros, viajes y peso) en un papel para
// el jefe. «No inventa nada»: cada monto sale de su motor de siempre —
// jornadas con la receta exacta de Control de Pagos (src/lib/pagoJornadas.ts),
// horómetros con filasPagoHorometro (cierres incluidos), viajes con
// calcularPagoViajes y peso con calcularPagoPeso. Acá solo se carga, se junta
// (src/lib/reporteConsolidado.ts, pura) y se pinta.
//
// ⭐ VIVE EN SU PROPIO ARCHIVO a propósito: scripts/test-pago-viajes.mjs
//    prohíbe que ReportsScreen.tsx nombre pagoViajes.
//
// QUIÉN LO VE: solo con el módulo «control_pagos» (nace cerrado): son montos de
// facturación. Reportes está abierto a casi todos los roles y no sirve de candado.
import React, { useMemo, useRef, useState } from 'react';
import { esCamionDeViajes } from '../lib/equipos';
import { View, Text, TouchableOpacity, TextInput, ScrollView } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { useAuth } from '../context/AuthContext';
import { levelMeets } from '../lib/permissions';
import { usePermisosAprobacion } from '../lib/permisosAprobacion';
import { invalidateTableCache } from '../lib/tableCache';
import { anexarEventoHistorial } from '../lib/comprasHistorico';
import { ID_SIN_EMPRESA, NOMBRE_SIN_EMPRESA } from '../lib/cuentasEmpresa';
import {
  construirCobrosServicio,
  haystackCobro,
  type FilaCobroServicio,
} from '../lib/cobrosServicio';
import { Toggle } from './CubicajeTab';
import { WithHelpTip } from './HelpTooltip';
import { AYUDAS_CONSOLIDADO } from '../lib/ayudasConsolidado';
import { DateField } from './DateField';
import { pdfDocument, exportPdf, dateRangeLabel } from '../lib/pdf';
import { exportControlMaquinariaExcel } from '../lib/controlMaquinariaExcel';
import { LOGOS_POR_DEFECTO, type LogosReporte } from '../lib/cubicaje';
import { supabase, selectAllRows } from '../lib/supabase';
// ⛏️ El frente VIGENTE de maquinaria (pegajoso desde el 19-oct): para agrupar
//    el consolidado por frente de trabajo (20-oct-2026, a pedido).
// 20-oct-2026, a pedido: «esos frentes que maneja solo camiones deberían
// sincronizarse con los frentes de reportes que se enlazan al consolidado» —
// también se lee la asignación de VIAJES (diaria) para los camiones.
import { listAsignacionesHasta, listFrentes, FRENTES_MAQUINARIA, FRENTES_VIAJES } from '../lib/camionViajes';
import { vigentesAlDia } from '../lib/frentesReporte';
import { cargarHistorialPrecios } from '../lib/precioHistorialDb';
import { montosJornadaPorMaquina, desgloseTurnosJornadaPorDia, horasTurnosJornadaPorMaquina, weekStartISO, addDaysISO, periodStartISO, periodEndISO, type RondaJornada } from '../lib/pagoJornadas';
import { filasPagoHorometro, coberturaTurnosHorometro, horasTurnosHorometroPorMaquina } from '../lib/pagoHorometro';
import { turnoDeViaje } from '../lib/viajesTurno';
import { cargarMaquinasPagoHorometro, cargarPreciosHorometro, cargarAjustesHorometro, cargarCierresHorometro, cargarCambiosHorometro } from '../lib/pagoHorometroDb';
import { cargarLecturasHorometro, cargarDetalleHorometrosRango } from '../lib/horometroTrabajoDb';
import { calcularPagoViajes, viajesEnRango, indexarModos, indexarMarcas } from '../lib/pagoViajes';
import { cargarDatosPagoViajes, } from '../lib/pagoViajesDb';
import { calcularPagoPeso, viajesPesoEnRango, indexarMarcasPeso, renglonesPorCamionPeso, type LineaPeso } from '../lib/pagoPeso';
import { cargarDatosPagoPeso } from '../lib/pagoPesoDb';
import { leerConfigTique } from '../lib/tiqueConfigDatos';
import { resolverFormatoDeViaje } from '../lib/tiqueConfig';
import {
  FUENTES_META, FUENTES_ORDEN, OPCIONES_CONSOLIDADO_POR_DEFECTO, CSS_CONSOLIDADO,
  cuerpoConsolidado, subtituloConsolidado, nombreArchivoConsolidado, totalesConsolidado,
  usd, cantTexto, categoriaDe, frenteDe, encargadoDe, type FilaConsolidada, type OpcionesConsolidado, type FuenteKey, type ModoFuente,
  type ViajeToneladas, type DiaCrudoConsolidado, MAX_DIAS_GRAFICO_CONSOLIDADO,
  indiceFrentesConsolidado, camionesConPeso, filasElegidas, esFilaCamionAcarreo,
  resolverHorasConsolidadoDia, diasDelPeriodo, metricasTurnosFila, resumenTurnosLista, tons,
  costoPorTonelada, totalFila, montoMaquinariaFila, pctParticipacion,
  MATERIALES_CONSOLIDADO_META, MATERIALES_CONSOLIDADO_ORDEN, clasificarMaterialViaje,
  pasaFiltroMaterialViaje, pasaFiltroAcarreoViaje, formatoTicketDeViajeConsolidado, sentidoDeViajeConsolidado,
  operacionDeViajeConsolidado, etiquetaVisualFormatoConsolidado, SIN_OPERACION_CONSOLIDADO,
  SIN_SENTIDO_CONSOLIDADO, type TipoMaterialConsolidado, type FiltroAcarreoConsolidado,
  calcularAjusteCxcConsolidado, type CuentaPorCobrarConsolidado, type ModoCxcConsolidado,
  columnasPapel, montoColumna, cantColumna,
  resumenToneladasSinCamionesConsolidado, type ResumenToneladasSinCamiones, type ViajeResumenTonSinCamiones,
  calcularCuadroCostoResumen,
} from '../lib/reporteConsolidado';
import { norm } from '../lib/text';
import { EDICION_RESUMEN_VACIA, edicionAlCambiarDeDia, type EdicionResumen, type TarjetaPropia } from '../lib/frentesReporte';
import { caracasBusinessToday, jornadaWindowISO } from '../lib/caracasDay';

const LOGOS: [keyof LogosReporte, string][] = [
  ['bcv', 'BCV'], ['sos', 'SOS La Guaira'], ['golden', 'Golden Touch'],
  ['renace', 'Plan Venezuela Renace'], ['jhenzaen', 'Jhenzaen 2.012 C.A'],
];

/** El resumen que la pantalla deja ocultar/editar (claves de resumenConsolidado). */
const TARJETAS_EDITABLES: { k: string; label: string }[] = [
  { k: 'total', label: '💰 Total general' },
  { k: 'maquinas', label: '🚜 Máquinas' },
  { k: 'promedio_dia', label: '📅 Promedio por día' },
  // ⚖️🕐 21-oct-2026, a pedido del jefe: el costo por tonelada y la hora promedio.
  { k: 'costo_ton', label: '⚖️ Costo por tonelada' },
  { k: 'costo_operativo_ton', label: '⚖️ Costo operativo real /t' },
  { k: 'hora_prom', label: '🕐 Hora promedio' },
  { k: 'comparacion', label: '📊 vs período anterior' },
];

export function ReporteConsolidadoCard() {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const { moduleLevel, session, fullName } = useAuth();
  const esAprobador = usePermisosAprobacion(session?.user?.id).puedeAprobar;
  const puedeVer = levelMeets(moduleLevel('control_pagos'), 'lectura');
  const puedeCobrarCxc =
    levelMeets(moduleLevel('cuentas'), 'escritura') ||
    levelMeets(moduleLevel('control_pagos'), 'escritura') ||
    esAprobador;

  const hoy = caracasBusinessToday();
  const [desde, setDesde] = useState(weekStartISO(hoy));
  const [hasta, setHasta] = useState(addDaysISO(weekStartISO(hoy), 6));
  const [op, setOp] = useState<OpcionesConsolidado>({ ...OPCIONES_CONSOLIDADO_POR_DEFECTO });
  const [logos, setLogos] = useState<LogosReporte>({ ...LOGOS_POR_DEFECTO, bcv: false, sos: false });
  const [edicion, setEdicion] = useState<EdicionResumen>({ ...EDICION_RESUMEN_VACIA });
  const [filas, setFilas] = useState<FilaConsolidada[] | null>(null);
  const [filasAnt, setFilasAnt] = useState<FilaConsolidada[] | null>(null);
  // ⚖️ Los viajes del rango cargado (frente + peso), para el costo por tonelada.
  const [viajesTon, setViajesTon] = useState<ViajeToneladas[]>([]);
  // 🎟️↕️ Universo crudo de viajes del rango (antes de recortar por material/formato/sentido)
  //    para mostrar contadores y toneladas por Formato de Ticket y Sentido al instante.
  const [viajesRangoCrudos, setViajesRangoCrudos] = useState<ViajeToneladas[]>([]);
  // 📅 El día por día del rango (21-oct-2026, a pedido): las filas de CADA día,
  //    armadas con los mismos motores. Vacío = la sección no sale.
  const [porDia, setPorDia] = useState<DiaCrudoConsolidado[]>([]);
  // ⛏️ Los nombres de los frentes que EXISTEN (los dos catálogos): para juntar
  //    los nombres repetidos sin arriesgar (ver indiceFrentesConsolidado).
  const [catalogoFrentes, setCatalogoFrentes] = useState<string[]>([]);
  const [rangoCalculado, setRangoCalculado] = useState<{ desde: string; hasta: string } | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [cargando, setCargando] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const [resumenTonSinCamiones, setResumenTonSinCamiones] = useState<ResumenToneladasSinCamiones | null>(null);
  const [resumenTonClave, setResumenTonClave] = useState('');
  const [resumenTonBusy, setResumenTonBusy] = useState(false);
  const coberturaHoroRef = useRef<Map<string, any>>(new Map());
  const desgloseJornadaRef = useRef<Map<string, any>>(new Map());
  const rearmarAcarreoRef = useRef<((filtro: FiltroAcarreoConsolidado) => void) | null>(null);
  const [buscaMaq, setBuscaMaq] = useState('');
  const [verMaquinas, setVerMaquinas] = useState(false);
  const [verDetalleTurnosVivo, setVerDetalleTurnosVivo] = useState(false);
  const [propiaTitulo, setPropiaTitulo] = useState('');
  const [propiaValor, setPropiaValor] = useState('');
  // 🧰 Cuentas por cobrar de servicios / mantenimiento por empresa en el Consolidado (14-dic-2026)
  const [cxcServicioRows, setCxcServicioRows] = useState<FilaCobroServicio[]>([]);
  const [cxcConOtrosRows, setCxcConOtrosRows] = useState<FilaCobroServicio[]>([]);
  const [cxcIncluirOtros, setCxcIncluirOtros] = useState(false);
  const [cxcVerCobradas, setCxcVerCobradas] = useState(false);
  const [cxcBusca, setCxcBusca] = useState('');
  const [cxcSelIds, setCxcSelIds] = useState<string[]>([]);
  const [cxcCobrandoBusy, setCxcCobrandoBusy] = useState(false);
  const [verCxcPanel, setVerCxcPanel] = useState(false);
  const placasCatalogoRef = useRef<Map<string, string>>(new Map());

  const formatearMaquinasCxc = (f: FilaCobroServicio): string => {
    if (f.maquinasDetalle?.length) {
      return f.maquinasDetalle
        .map((m) => {
          const cod = m.code || 'SIN CÓDIGO';
          const pl = m.placa ? `PLACA ${m.placa}` : 'SIN PLACA';
          return `${cod} · ${pl}`;
        })
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .join(' / ');
    }
    return f.esServicio ? 'SIN MÁQUINA · SIN PLACA' : 'Cuenta general (sin máquina)';
  };

  const formatearServiciosCxc = (f: FilaCobroServicio): string => {
    if (f.maquinasDetalle?.length) {
      return f.maquinasDetalle
        .map((m) => {
          const maq = m.code ? `${m.code} (${m.placa || 'SIN PLACA'})` : '';
          return [maq, m.servicio].filter(Boolean).join(' · ');
        })
        .filter(Boolean)
        .join('; ');
    }
    return f.servicios || f.concepto || 'Servicio';
  };

  const recargarCxcConsolidado = async (placasPorMaquina?: ReadonlyMap<string, string>) => {
    const mapaPlacas = placasPorMaquina ?? placasCatalogoRef.current;
    try {
      const [cuentasRaw, abonosRaw, ventasRaw, companiesRaw, contactosRaw, maqPlacasRaw] = await Promise.all([
        selectAllRows(
          'cuentas',
          'id, tipo, company_id, client_id, sale_id, contraparte, concepto, documento, monto, fecha_emision, fecha_vencimiento, estado, nota',
          (q: any) => q.eq('tipo', 'por_cobrar'),
        ),
        selectAllRows(
          'cuenta_abonos',
          'id, cuenta_id, monto, fecha, created_at, metodo, referencia, nota, created_by',
        ),
        selectAllRows(
          'sales',
          'id, code, doc_number, client_id, client_name, sale_date, items, total, cuenta_id',
        ),
        selectAllRows('companies', 'id, name'),
        selectAllRows('contactos', 'id, company_id'),
        selectAllRows('machinery', 'id, code, plate, serial').catch(() => [] as any[]),
      ]);
      const mapaCompleto = new Map<string, string>(mapaPlacas);
      for (const m of maqPlacasRaw as any[]) {
        const pl = String(m?.plate ?? m?.serial ?? '').trim();
        if (!pl) continue;
        if (m?.id) mapaCompleto.set(String(m.id), pl);
        if (m?.code) mapaCompleto.set(`code:${norm(String(m.code))}`, pl);
      }
      placasCatalogoRef.current = mapaCompleto;
      const baseInput = {
        cuentas: cuentasRaw as any[],
        abonos: abonosRaw as any[],
        ventas: ventasRaw as any[],
        companies: companiesRaw as any[],
        contactos: contactosRaw as any[],
        placasPorMaquina: mapaCompleto,
      };
      const soloServ = construirCobrosServicio({ ...baseInput, incluirOtros: false });
      const conOtros = construirCobrosServicio({ ...baseInput, incluirOtros: true });
      setCxcServicioRows(soloServ);
      setCxcConOtrosRows(conOtros);
      const abiertasIds = new Set(
        conOtros
          .filter((r) => (r.estado === 'pendiente' || r.estado === 'abonada') && r.saldo > 0.005)
          .map((r) => r.cuentaId),
      );
      setCxcSelIds((prev) => prev.filter((id) => abiertasIds.has(id)));
    } catch {
      setCxcServicioRows([]);
      setCxcConOtrosRows([]);
    }
  };

  const cxcUniverso = cxcIncluirOtros ? cxcConOtrosRows : cxcServicioRows;

  const cxcPorId = useMemo(() => {
    const m = new Map<string, FilaCobroServicio>();
    for (const r of cxcConOtrosRows) m.set(r.cuentaId, r);
    for (const r of cxcServicioRows) m.set(r.cuentaId, r);
    return m;
  }, [cxcConOtrosRows, cxcServicioRows]);

  const cxcSeleccionadasParaConsolidado = useMemo<CuentaPorCobrarConsolidado[]>(() => {
    const out: CuentaPorCobrarConsolidado[] = [];
    for (const id of cxcSelIds) {
      const f = cxcPorId.get(id);
      if (!f || f.estado === 'anulada' || !(f.saldo > 0.005)) continue;
      const empNombre = f.empresaId === ID_SIN_EMPRESA ? 'Sin empresa' : f.empresaNombre;
      const serviciosLimpios = f.maquinasDetalle?.length
        ? Array.from(new Set(f.maquinasDetalle.map((m) => m.servicio).filter(Boolean))).join('; ')
        : (f.concepto || f.servicios || 'Servicio');
      out.push({
        cuentaId: f.cuentaId,
        empresa: empNombre,
        codigo: f.ventaCodigo ?? f.documento ?? 'Cuenta',
        documento: f.documento,
        fecha: f.fecha,
        cliente: f.cliente,
        maquinas: formatearMaquinasCxc(f),
        concepto: serviciosLimpios || f.concepto || 'Servicio',
        montoOriginal: f.monto,
        abonado: f.abonado,
        saldo: f.saldo,
      });
    }
    return out;
  }, [cxcSelIds, cxcPorId]);

  // Las opciones del usuario MÁS el catálogo de frentes (que no es una opción
  // suya: es el dato con el que se juntan los nombres repetidos).
  const opBaseFull = useMemo(() => ({ ...op, catalogoFrentes }), [op, catalogoFrentes]);
  const cxcAjusteVivo = useMemo(
    () => (filas ? calcularAjusteCxcConsolidado(filas, opBaseFull, cxcSeleccionadasParaConsolidado, porDia) : null),
    [filas, opBaseFull, cxcSeleccionadasParaConsolidado, porDia],
  );
  const opFull = useMemo(
    () => ({
      ...opBaseFull,
      cxcAplicadasCount: cxcAjusteVivo?.activas.length ?? 0,
    }),
    [opBaseFull, cxcAjusteVivo?.activas.length],
  );

  const setFuente = (k: FuenteKey) => {
    // Tres posiciones en rueda: suma → muestra (sin sumar) → oculta → suma.
    const orden: ModoFuente[] = ['suma', 'muestra', 'oculta'];
    setOp((p) => ({ ...p, fuentes: { ...p.fuentes, [k]: orden[(orden.indexOf(p.fuentes[k]) + 1) % 3] } }));
  };

  const aplicarFiltroAcarreoEnVivo = (parcial: Partial<FiltroAcarreoConsolidado>) => {
    const siguiente: FiltroAcarreoConsolidado = {
      tipoMaterial: parcial.tipoMaterial !== undefined ? (parcial.tipoMaterial ?? 'escombros') : (op.tipoMaterial ?? 'escombros'),
      soloFormatosTicket: parcial.soloFormatosTicket !== undefined ? [...(parcial.soloFormatosTicket ?? [])] : [...(op.soloFormatosTicket ?? [])],
      soloSentidosViaje: parcial.soloSentidosViaje !== undefined ? [...(parcial.soloSentidosViaje ?? [])] : [...(op.soloSentidosViaje ?? [])],
      soloOperacionesViaje: parcial.soloOperacionesViaje !== undefined ? [...(parcial.soloOperacionesViaje ?? [])] : [...(op.soloOperacionesViaje ?? [])],
    };
    setOp((p) => ({
      ...p,
      tipoMaterial: siguiente.tipoMaterial ?? 'escombros',
      soloFormatosTicket: [...(siguiente.soloFormatosTicket ?? [])],
      soloSentidosViaje: [...(siguiente.soloSentidosViaje ?? [])],
      soloOperacionesViaje: [...(siguiente.soloOperacionesViaje ?? [])],
    }));
    rearmarAcarreoRef.current?.(siguiente);
  };

  const toggleOperacionViaje = (nombre: string) => {
    const actual = op.soloOperacionesViaje ?? [];
    const existe = actual.some((x) => x.toLowerCase() === nombre.toLowerCase());
    const siguiente = existe
      ? actual.filter((x) => x.toLowerCase() !== nombre.toLowerCase())
      : [...actual, nombre];
    aplicarFiltroAcarreoEnVivo({ soloOperacionesViaje: siguiente });
  };

  const cambiarTipoMaterial = (modo: TipoMaterialConsolidado) => {
    aplicarFiltroAcarreoEnVivo({ tipoMaterial: modo });
  };

  const toggleFormatoTicket = (nombre: string) => {
    const actual = op.soloFormatosTicket ?? [];
    const existe = actual.some((x) => x.toLowerCase() === nombre.toLowerCase());
    const siguiente = existe
      ? actual.filter((x) => x.toLowerCase() !== nombre.toLowerCase())
      : [...actual, nombre];
    aplicarFiltroAcarreoEnVivo({ soloFormatosTicket: siguiente });
  };

  const toggleSentidoViaje = (nombre: string) => {
    const actual = op.soloSentidosViaje ?? [];
    const existe = actual.some((x) => x.toLowerCase() === nombre.toLowerCase());
    const siguiente = existe
      ? actual.filter((x) => x.toLowerCase() !== nombre.toLowerCase())
      : [...actual, nombre];
    aplicarFiltroAcarreoEnVivo({ soloSentidosViaje: siguiente });
  };

  const calcular = async () => {
    if (cargando) return;
    if (!desde || !hasta || hasta < desde) { toast.error('Revisa el rango de fechas.'); return; }
    setCargando(true);
    setAvisos([]);
    try {
      const dias = Math.round((Date.parse(`${hasta}T12:00Z`) - Date.parse(`${desde}T12:00Z`)) / 86400000) + 1;
      const antHasta = addDaysISO(desde, -1);
      const antDesde = addDaysISO(antHasta, -(dias - 1));
      // Jornadas: el select EXACTO de Control de Pagos, en semanas completas
      // (el precio por rango es semanal) cubriendo también el período anterior.
      const rondasDesde = periodStartISO(antDesde);
      const rondasHasta = periodEndISO(periodStartISO(hasta));
      const [rounds, hist, vDatos, pDatos, maqsH, lecturas, precios, ajustes, cierres, cambios, catalogo, asigsFrente, asigsFrenteViajes, frentesMaq, frentesVia, tiqueCfg] = await Promise.all([
        selectAllRows('machine_rounds',
          'round_date, round_no, hours_stopped, overtime_hours, day_hours, night_hours, status, frozen_price, machinery:machinery_id(id, code, serial, plate, tipo, price_per_hour, company:company_id(id, name))',
          (q: any) => q.gte('round_date', rondasDesde).lte('round_date', rondasHasta)),
        cargarHistorialPrecios(),
        cargarDatosPagoViajes(),
        cargarDatosPagoPeso(),
        cargarMaquinasPagoHorometro(),
        cargarLecturasHorometro(antDesde, hasta),
        cargarPreciosHorometro(),
        cargarAjustesHorometro(antDesde, hasta),
        cargarCierresHorometro(),
        cargarCambiosHorometro(antDesde, hasta),
        // 🏷️👤⚙️ La clasificación, encargado y estado del catálogo (filtrar y agrupar).
        selectAllRows('machinery', 'id, clasificacion, encargado, operational, en_espera, active, transferida').catch(() => [] as any[]),
        // ⛏️ El frente vigente a la fecha FINAL del rango (si falta el SQL de
        //    frentes, el papel sale todo en «Sin frente» y nada revienta).
        listAsignacionesHasta(hasta, FRENTES_MAQUINARIA).catch(() => ({ asignaciones: [], missing: true })),
        // ⛏️🚛 …y la de VIAJES (diaria): los camiones se asignan allá, y este
        //    papel debe verlos con SU frente, no todos en «Sin frente».
        listAsignacionesHasta(hasta, FRENTES_VIAJES).catch(() => ({ asignaciones: [], missing: true })),
        // ⛏️ LOS DOS CATÁLOGOS DE FRENTES (21-oct-2026): con la lista de los
        //    frentes que EXISTEN, el papel junta «RES. CORAL» (congelado en un
        //    viaje) con «RESIDENCIAS CORAL» sin arriesgarse a meter un frente
        //    de verdad dentro de otro parecido. Si no se pueden leer, la lib se
        //    pone prudente y junta menos — nunca de más.
        listFrentes(FRENTES_MAQUINARIA).catch(() => ({ frentes: [], missing: true })),
        listFrentes(FRENTES_VIAJES).catch(() => ({ frentes: [], missing: true })),
        // 🎟️ Formatos de ticket (Formato Principal, Miyamoto, etc.) con la misma receta exacta de Informe Operativo.
        leerConfigTique().catch(() => ({ formatos: [], asignaciones: {}, foliosFormatos: {}, sinTabla: false, config: null as any })),
      ]);
      void supabase;
      const enriquecerViajesConFormato = <T extends Record<string, any>>(lista: T[] | null | undefined): T[] =>
        (lista ?? []).map((r) => {
          const fmt = resolverFormatoDeViaje(
            {
              folio: r.folio != null ? String(r.folio) : null,
              listeroId: r.listero_id ?? null,
              proyectoOperacion: r.proyecto_operacion ?? r.proyectoOperacion ?? null,
              responsableNombre: r.responsable_nombre ?? r.responsableNombre ?? null,
            },
            tiqueCfg.formatos ?? [],
            tiqueCfg.asignaciones ?? {},
            tiqueCfg.foliosFormatos ?? {},
          );
          return {
            ...r,
            formato_id: fmt.id,
            formato_nombre: fmt.nombre,
          };
        });
      (vDatos as any).viajes = enriquecerViajesConFormato((vDatos as any).viajes);
      (pDatos as any).viajes = enriquecerViajesConFormato((pDatos as any).viajes);
      const avisosBase: string[] = [];
      if (precios.error || precios.missing) avisosBase.push('⚙️ Horómetros: no se pudieron leer los precios — esa columna puede salir incompleta.');
      if (pDatos.faltaSql) avisosBase.push('⚖️ Peso: falta el SQL de tarifas por peso — esa columna sale en $0.');
      if (dias > 92) avisosBase.push('⚙️ Horómetros solo cubre hasta 92 días por rango.');

      // id → clasificación del catálogo, id → encargado, id → estado, y id → frente vigente al final del rango.
      const catPorId = new Map<string, string>((catalogo as any[]).map((m) => [String(m.id), String(m.clasificacion ?? '').trim()]));
      const encargadoPorId = new Map<string, string>((catalogo as any[]).map((m) => [String(m.id), String(m.encargado ?? '').trim()]));
      const estadoDe = (m: any): string => {
        if (m.active === false) return 'Inactiva';
        if (m.en_espera === true) return 'En espera';
        if (m.operational === false) return m.transferida === true ? 'Transferida' : 'Inoperativa / Parada';
        return 'Operativa';
      };
      const estadoPorId = new Map<string, string>((catalogo as any[]).map((m) => [String(m.id), estadoDe(m)]));
      const codePorId = new Map<string, string>();
      const fichasV = (vDatos as any).fichas as Map<string, any> | undefined;
      const fichasP = (pDatos as any).fichas as Map<string, any> | undefined;
      fichasV?.forEach((v: any, k: string) => { if (v?.code) codePorId.set(String(k), String(v.code)); });
      fichasP?.forEach((v: any, k: string) => { if (v?.code && !codePorId.has(String(k))) codePorId.set(String(k), String(v.code)); });
      (catalogo as any[]).forEach((m: any) => { if (m?.id && m?.code && !codePorId.has(String(m.id))) codePorId.set(String(m.id), String(m.code)); });
      const placasMap = new Map<string, string>();
      (catalogo as any[]).forEach((m: any) => {
        const pl = String(m?.plate ?? m?.serial ?? '').trim();
        if (!pl) return;
        if (m?.id) placasMap.set(String(m.id), pl);
        if (m?.code) placasMap.set(`code:${norm(String(m.code))}`, pl);
      });
      fichasV?.forEach((v: any, k: string) => {
        const pl = String(v?.placa ?? v?.serial ?? '').trim();
        if (pl && !placasMap.has(String(k))) placasMap.set(String(k), pl);
        if (pl && v?.code && !placasMap.has(`code:${norm(String(v.code))}`)) placasMap.set(`code:${norm(String(v.code))}`, pl);
      });
      fichasP?.forEach((v: any, k: string) => {
        const pl = String(v?.placa ?? v?.serial ?? '').trim();
        if (pl && !placasMap.has(String(k))) placasMap.set(String(k), pl);
        if (pl && v?.code && !placasMap.has(`code:${norm(String(v.code))}`)) placasMap.set(`code:${norm(String(v.code))}`, pl);
      });
      placasCatalogoRef.current = placasMap;
      await recargarCxcConsolidado(placasMap);
      const frenteMaqPorId = new Map<string, string>(
        vigentesAlDia((asigsFrente as any).asignaciones ?? [], hasta).map((a: any) => [String(a.machineryId), String(a.frenteNombre ?? '').trim()]),
      );
      const frenteViajesPorId = new Map<string, string>(
        vigentesAlDia((asigsFrenteViajes as any).asignaciones ?? [], hasta).map((a: any) => [String(a.machineryId), String(a.frenteNombre ?? '').trim()]),
      );
      // ⛏️🚛 Sincronización de frentes SOLO en el Consolidado (26-nov-2026):
      //    - Maquinaria pesada: manda su asignación en Reportes → ⛏️ Frentes (`FRENTES_MAQUINARIA`).
      //    - Camiones (`esCamionDeViajes`): manda su asignación en 🚛 Viajes (`FRENTES_VIAJES`),
      //      con respaldo en `FRENTES_MAQUINARIA` si no tuviera en Viajes. Así una asignación
      //      vieja en Maquinaria nunca pisa el frente real del camión en Viajes.
      const frenteBasePorId = new Map<string, string>();
      for (const [id, nom] of frenteMaqPorId.entries()) {
        if (nom) frenteBasePorId.set(id, nom);
      }
      for (const [id, nom] of frenteViajesPorId.entries()) {
        if (!nom) continue;
        const code = codePorId.get(id) ?? '';
        if (esCamionDeViajes(code) || !frenteBasePorId.get(id)) frenteBasePorId.set(id, nom);
      }
      const catFrentesList = Array.from(new Set([
        ...(((frentesMaq as any).frentes ?? []) as any[]).map((f) => String(f?.nombre ?? '').trim()),
        ...(((frentesVia as any).frentes ?? []) as any[]).map((f) => String(f?.nombre ?? '').trim()),
      ].filter(Boolean)));
      setCatalogoFrentes(catFrentesList);

      const nombresEmpresa = (id: string | null | undefined, deViajes: boolean): string => {
        const m = deViajes ? (vDatos as any).empresas : (pDatos as any).empresas;
        return (id && m?.get?.(id)) || 'Sin empresa';
      };

      const detectarFrentesMaterial = (w1: string, w2: string) => {
        const frentesEsc = new Set<string>();
        const frentesTri = new Set<string>();
        for (const v of viajesEnRango((vDatos as any).viajes, w1, w2)) {
          const frRaw = String((v as any)?.frente_nombre ?? '').trim()
            || ((v as any)?.machinery_id ? (frenteBasePorId.get(String((v as any).machinery_id)) ?? '') : '');
          const fk = norm(frRaw);
          if (!fk) continue;
          if (clasificarMaterialViaje(v as any) === 'triturado') frentesTri.add(fk);
          else frentesEsc.add(fk);
        }
        const puroTriturado = new Set<string>(Array.from(frentesTri).filter((k) => !frentesEsc.has(k)));
        return { frentesEsc, frentesTri, puroTriturado };
      };

      const viajesCrudosRango: ViajeToneladas[] = viajesEnRango((vDatos as any).viajes, desde, hasta).map((v: any) => ({
        frente_nombre: String(v?.frente_nombre ?? '').trim()
          || (v?.machinery_id ? (frenteBasePorId.get(String(v.machinery_id)) ?? '') : '')
          || null,
        peso_neto_kg: v.peso_neto_kg ?? null,
        code: v.machine_code ?? null,
        placa: v.placa_snap ?? null,
        material_nombre: v.material_nombre ?? null,
        tipo_viaje_nombre: v.tipo_viaje_nombre ?? null,
        formato_id: v.formato_id ?? null,
        formato_nombre: v.formato_nombre ?? null,
        sentido: v.sentido ?? null,
        proyecto_operacion: v.proyecto_operacion ?? null,
      }));
      setViajesRangoCrudos(viajesCrudosRango);
      const formatosDisponiblesClaves = new Set(
        viajesCrudosRango.map((v) => formatoTicketDeViajeConsolidado(v).toLowerCase()),
      );
      const sentidosDisponiblesClaves = new Set(
        viajesCrudosRango.map((v) => sentidoDeViajeConsolidado(v).toLowerCase()),
      );
      const operacionesDisponiblesClaves = new Set(
        viajesCrudosRango.map((v) => operacionDeViajeConsolidado(v).toLowerCase()),
      );

      const aplicarFiltrosAcarreo = (filtroRaw: FiltroAcarreoConsolidado) => {
        const modoMat: TipoMaterialConsolidado = filtroRaw.tipoMaterial ?? 'escombros';
        const soloFmts = (filtroRaw.soloFormatosTicket ?? []).filter((f) =>
          formatosDisponiblesClaves.has(String(f ?? '').trim().toLowerCase()),
        );
        const soloSents = (filtroRaw.soloSentidosViaje ?? []).filter((s) =>
          sentidosDisponiblesClaves.has(String(s ?? '').trim().toLowerCase()),
        );
        const soloOps = (filtroRaw.soloOperacionesViaje ?? []).filter((o) =>
          operacionesDisponiblesClaves.has(String(o ?? '').trim().toLowerCase()),
        );
        const filtroEfectivo: FiltroAcarreoConsolidado = {
          tipoMaterial: modoMat,
          soloFormatosTicket: soloFmts,
          soloSentidosViaje: soloSents,
          soloOperacionesViaje: soloOps,
        };
        const nuevosAvisos = [...avisosBase];
        const infoActual = detectarFrentesMaterial(desde, hasta);

        const frentePorId = new Map<string, string>();
        for (const [id, nom] of frenteMaqPorId.entries()) {
          if (nom) frentePorId.set(id, nom);
        }
        for (const [id, nom] of frenteViajesPorId.entries()) {
          if (!nom) continue;
          const code = codePorId.get(id) ?? '';
          if (esCamionDeViajes(code) || !frentePorId.get(id)) frentePorId.set(id, nom);
        }
        const idsConJornada = new Set(
          (rounds as any[])
            .map((r: any) => String(r?.machinery?.id ?? ''))
            .filter(Boolean),
        );
        // Solo para camiones de viajes sin jornada (nunca maquinaria): si el camión tenía asignación
        // en un frente cuyo material fue filtrado, su frente cae al frente real donde sí acarreó.
        if (modoMat === 'escombros') {
          for (const [id, nom] of Array.from(frentePorId.entries())) {
            const fk = norm(nom);
            if (fk && infoActual.puroTriturado.has(fk) && esCamionDeViajes(codePorId.get(id) ?? '') && !frenteMaqPorId.get(id) && !idsConJornada.has(id)) {
              frentePorId.delete(id);
            }
          }
        } else if (modoMat === 'triturado') {
          for (const [id, nom] of Array.from(frentePorId.entries())) {
            const fk = norm(nom);
            if (fk && !infoActual.frentesTri.has(fk) && esCamionDeViajes(codePorId.get(id) ?? '') && !frenteMaqPorId.get(id) && !idsConJornada.has(id)) {
              frentePorId.delete(id);
            }
          }
        }

        const armar = (d1: string, d2: string): FilaConsolidada[] => {
          const porId = new Map<string, FilaConsolidada>();
          const fila = (id: string, code: string, placa: string, empresa: string, marca?: string | null, modelo?: string | null): FilaConsolidada => {
            const f = porId.get(id) ?? { id, code, placa, empresa, marca: marca ?? null, modelo: modelo ?? null, montos: {} };
            if (!porId.has(id)) porId.set(id, f);
            if (empresa && f.empresa === 'Sin empresa') f.empresa = empresa;
            if (!f.marca && marca) f.marca = marca;
            if (!f.modelo && modelo) f.modelo = modelo;
          return f;
        };
        const suma = (f: FilaConsolidada, k: FuenteKey, v: number, cant?: number) => {
          f.montos[k] = Math.round(((f.montos[k] ?? 0) + v) * 100) / 100;
          if (cant) {
            f.cant = f.cant ?? {};
            f.cant[k] = Math.round(((f.cant[k] ?? 0) + cant) * 100) / 100;
          }
        };

        // 🕐 Jornadas (receta de Control de Pagos) — el respaldo son sus HORAS
        const turnosJornadaMap = horasTurnosJornadaPorMaquina({
          rounds: rounds as unknown as RondaJornada[],
          desde: d1,
          hasta: d2,
        });
        for (const j of montosJornadaPorMaquina({ rounds: rounds as unknown as RondaJornada[], hist, desde: d1, hasta: d2 })) {
          const fj = fila(j.id, j.code, j.placa, j.empresa);
          suma(fj, 'jornadas', j.monto, j.horas);
          if (j.sinPrecio) fj.sinPrecio = true;
          const tj = turnosJornadaMap.get(j.id);
          if (tj) {
            fj.desgloseTurnos = {
              ...(fj.desgloseTurnos ?? {}),
              jornadaDia: tj.horasDia,
              jornadaNoche: tj.horasNoche,
              jornadaDiasActivos: tj.diasActivos,
            };
          }
        }
        // ⚙️ Horómetros (con cierres: lo cerrado sale de la foto, como el panel) — HORAS
        const turnosHoroMap = horasTurnosHorometroPorMaquina({
          maquinas: maqsH,
          lecturas,
          precios: precios.precios,
          desde: d1,
          hasta: d2,
          ajustes: ajustes.ajustes,
          cierres: cierres.cierres,
          cambios: cambios.cambios,
        });
        for (const h of filasPagoHorometro({ maquinas: maqsH, lecturas, precios: precios.precios, desde: d1, hasta: d2, ajustes: ajustes.ajustes, cierres: cierres.cierres, cambios: cambios.cambios })) {
          if (h.monto === 0 && h.horas === 0) continue;
          const fh = fila(h.maquina.id, h.maquina.code, h.maquina.placa, h.maquina.empresa, (h.maquina as any).marca, (h.maquina as any).modelo);
          suma(fh, 'horometros', h.monto, h.horas);
          const th = turnosHoroMap.get(h.maquina.id);
          if (th) {
            fh.desgloseTurnos = {
              ...(fh.desgloseTurnos ?? {}),
              horoDia: th.horasDia,
              horoNoche: th.horasNoche,
              horoDiasActivos: th.diasActivos,
            };
          }
        }
        const addAcarreoFrente = (
          f: FilaConsolidada,
          frenteRaw: unknown,
          patch: {
            viajes?: number;
            viajesCant?: number;
            peso?: number;
            pesoKg?: number;
            viajesDia?: number;
            viajesNoche?: number;
            pesoDiaKg?: number;
            pesoNocheKg?: number;
            diasActivos?: number;
          },
        ) => {
          const fr = String(frenteRaw ?? '').trim() || frentePorId.get(f.id) || '';
          f.acarreoPorFrente = f.acarreoPorFrente ?? {};
          const prev = f.acarreoPorFrente[fr] ?? {};
          if (patch.viajes) prev.viajes = Math.round(((prev.viajes ?? 0) + patch.viajes) * 100) / 100;
          if (patch.viajesCant) prev.viajesCant = (prev.viajesCant ?? 0) + patch.viajesCant;
          if (patch.peso) prev.peso = Math.round(((prev.peso ?? 0) + patch.peso) * 100) / 100;
          if (patch.pesoKg) prev.pesoKg = Math.round(((prev.pesoKg ?? 0) + patch.pesoKg) * 100) / 100;
          if (patch.viajesDia != null) prev.viajesDia = (prev.viajesDia ?? 0) + patch.viajesDia;
          if (patch.viajesNoche != null) prev.viajesNoche = (prev.viajesNoche ?? 0) + patch.viajesNoche;
          if (patch.pesoDiaKg != null) prev.pesoDiaKg = Math.round(((prev.pesoDiaKg ?? 0) + patch.pesoDiaKg) * 100) / 100;
          if (patch.pesoNocheKg != null) prev.pesoNocheKg = Math.round(((prev.pesoNocheKg ?? 0) + patch.pesoNocheKg) * 100) / 100;
          if (patch.diasActivos != null) prev.diasActivos = Math.max(prev.diasActivos ?? 0, patch.diasActivos);
          f.acarreoPorFrente[fr] = prev;
        };

        type AcumTurnoAc = {
          viajesDia: number;
          viajesNoche: number;
          pesoDiaKg: number;
          pesoNocheKg: number;
          dias: Set<string>;
          porFrente: Map<string, { viajesDia: number; viajesNoche: number; pesoDiaKg: number; pesoNocheKg: number; dias: Set<string> }>;
        };
        type ViajeTurnoMin = {
          registered_at?: string | null;
          frente_nombre?: string | null;
          peso_neto_kg?: number | string | null;
        };
        const acumTurnosAcarreo = new Map<string, AcumTurnoAc>();
        const anotarTurnoViaje = (idCam: string, viaje: ViajeTurnoMin | null | undefined, kgRaw: number, jornadaIso?: string | null) => {
          const reg = String(viaje?.registered_at ?? '').trim();
          const esNoche = reg ? turnoDeViaje(reg) === 'night' : false;
          const kg = Number.isFinite(kgRaw) && kgRaw > 0 ? kgRaw : 0;
          const jIso = String(jornadaIso ?? '').slice(0, 10);
          const fr = String(viaje?.frente_nombre ?? '').trim() || frentePorId.get(idCam) || '';

          const cur = acumTurnosAcarreo.get(idCam) ?? {
            viajesDia: 0,
            viajesNoche: 0,
            pesoDiaKg: 0,
            pesoNocheKg: 0,
            dias: new Set<string>(),
            porFrente: new Map(),
          };
          if (esNoche) {
            cur.viajesNoche += 1;
            cur.pesoNocheKg = Math.round((cur.pesoNocheKg + kg) * 100) / 100;
          } else {
            cur.viajesDia += 1;
            cur.pesoDiaKg = Math.round((cur.pesoDiaKg + kg) * 100) / 100;
          }
          if (jIso) cur.dias.add(jIso);

          const pf = cur.porFrente.get(fr) ?? { viajesDia: 0, viajesNoche: 0, pesoDiaKg: 0, pesoNocheKg: 0, dias: new Set<string>() };
          if (esNoche) {
            pf.viajesNoche += 1;
            pf.pesoNocheKg = Math.round((pf.pesoNocheKg + kg) * 100) / 100;
          } else {
            pf.viajesDia += 1;
            pf.pesoDiaKg = Math.round((pf.pesoDiaKg + kg) * 100) / 100;
          }
          if (jIso) pf.dias.add(jIso);
          cur.porFrente.set(fr, pf);
          acumTurnosAcarreo.set(idCam, cur);
        };

        // 🚛 Viajes (un solo grupo por empresa con semanaDe fija, como la tarjeta del módulo)
        const grupos = calcularPagoViajes({
          viajes: viajesEnRango((vDatos as any).viajes, d1, d2).filter((v: any) => pasaFiltroAcarreoViaje(v, filtroEfectivo)),
          modos: indexarModos((vDatos as any).modos),
          tarifas: (vDatos as any).tarifas,
          marcas: indexarMarcas((vDatos as any).marcas),
          semanaDe: () => 'rango',
          desde: d1,
        });
        const lineasViajesPagadas: { idCam: string; viaje: ViajeTurnoMin | null | undefined; jornada?: string | null }[] = [];
        grupos.forEach((g: any) => {
          const empresa = nombresEmpresa(g.companyId, true);
          const pagadosIds = new Set<string>();
          for (const c of g.porCamion ?? []) {
            if (!c.monto) continue;
            pagadosIds.add(c.machineryId);
            const ficha = fichasV?.get(c.machineryId);
            // El respaldo son los VIAJES CON TARIFA (los que hicieron el monto)
            suma(fila(c.machineryId, c.code, c.placa ?? ficha?.placa ?? '', empresa, ficha?.marca, ficha?.modelo), 'viajes', c.monto, c.pagados);
          }
          for (const l of g.lineas ?? []) {
            if (!(l.monto > 0)) continue;
            const idCam = l.viaje?.machinery_id ?? `fuera:${l.viaje?.machine_code ?? '—'}`;
            if (!pagadosIds.has(idCam)) continue;
            const fc = porId.get(idCam);
            if (fc) addAcarreoFrente(fc, l.viaje?.frente_nombre, { viajes: l.monto, viajesCant: 1 });
            lineasViajesPagadas.push({ idCam, viaje: l.viaje, jornada: l.jornada });
          }
        });
        // ⚖️ Peso (todos los camiones; el solape con viajes lo marca el papel)
        const lineasPeso = calcularPagoPeso({
          viajes: viajesPesoEnRango((pDatos as any).viajes, d1, d2).filter((v: any) => pasaFiltroAcarreoViaje(v, filtroEfectivo)),
          tarifas: (pDatos as any).tarifas,
          marcas: indexarMarcasPeso((pDatos as any).marcas),
        });
        const pesoPagadosIds = new Set<string>();
        for (const r of renglonesPorCamionPeso(lineasPeso, (pDatos as any).fichas, (pDatos as any).empresas)) {
          if (!r.monto) continue;
          pesoPagadosIds.add(r.machineryId);
          const ficha = fichasP?.get(r.machineryId);
          // El respaldo son los KG pagados (el papel los pinta en toneladas)
          suma(fila(r.machineryId, r.code, r.placa ?? ficha?.placa ?? '', r.empresa || 'Sin empresa', ficha?.marca, ficha?.modelo), 'peso', r.monto, r.kg);
        }
        for (const l of lineasPeso) {
          if (!(l.monto > 0)) continue;
          const idCam = l.viaje?.machinery_id ?? `fuera:${l.viaje?.machine_code ?? '—'}`;
          if (!pesoPagadosIds.has(idCam)) continue;
          const fc = porId.get(idCam);
          if (fc) addAcarreoFrente(fc, l.viaje?.frente_nombre, { peso: l.monto, pesoKg: l.kg });
          anotarTurnoViaje(idCam, l.viaje, Number(l.kg) || 0, l.jornada);
        }
        for (const { idCam, viaje, jornada } of lineasViajesPagadas) {
          if (pesoPagadosIds.has(idCam)) continue;
          anotarTurnoViaje(idCam, viaje, Number(viaje?.peso_neto_kg) || 0, jornada);
        }

        // 💲 Camiones que SÍ hicieron viajes / pesaron en romana en el rango, pero quedaron
        //    en $0 (sin tarifa o sin empresa en Peso y Viajes, y sin cobrar por jornada/horómetro):
        //    igual que `sinPrecio` en maquinaria, NO se borran en silencio — salen en la tabla
        //    con sus toneladas/viajes reales en $0 para que ningún camión falte en el frente.
        type AcumSinTarifa = {
          id: string; code: string; placa: string; empresa: string;
          marca?: string | null; modelo?: string | null;
          kgTotal: number; viajesTotal: number;
          porFrente: Map<string, { kg: number; viajes: number }>;
          lineas: LineaPeso[];
        };
        const sinTarifaMap = new Map<string, AcumSinTarifa>();
        for (const l of lineasPeso) {
          if (l.facturable === false || l.monto > 0) continue;
          const idCam = l.viaje?.machinery_id ?? `fuera:${l.viaje?.machine_code ?? '—'}`;
          const yaEnTabla = porId.get(idCam);
          if (yaEnTabla && (
            (yaEnTabla.montos.jornadas ?? 0) !== 0 || (yaEnTabla.cant?.jornadas ?? 0) !== 0
            || (yaEnTabla.montos.horometros ?? 0) !== 0 || (yaEnTabla.cant?.horometros ?? 0) !== 0
            || (yaEnTabla.montos.viajes ?? 0) !== 0
          )) {
            // 🚛 Camión que cobra por jornada/horómetro (sin tarifa de peso) pero SÍ
            //    hizo viajes reales en este frente: anotamos su presencia física en
            //    `acarreoPorFrente` (monto $0) para que aparezca al filtrar por ese frente.
            if ((yaEnTabla.montos.viajes ?? 0) === 0) {
              addAcarreoFrente(yaEnTabla, l.viaje?.frente_nombre, { peso: 0, pesoKg: Number(l.kg) || 0, viajes: 0, viajesCant: 1 });
              anotarTurnoViaje(idCam, l.viaje, Number(l.kg) || 0, l.jornada);
            }
            continue;
          }
          const ficha = l.viaje?.machinery_id ? (fichasP?.get(l.viaje.machinery_id) ?? fichasV?.get(l.viaje.machinery_id)) : undefined;
          const empNom = l.viaje?.company_id ? nombresEmpresa(l.viaje.company_id, false) : 'Sin empresa';
          const cur: AcumSinTarifa = sinTarifaMap.get(idCam) ?? {
            id: idCam,
            code: String(l.viaje?.machine_code ?? '').trim() || '—',
            placa: String(l.viaje?.placa_snap ?? ficha?.placa ?? ficha?.serial ?? '').trim(),
            empresa: empNom,
            marca: ficha?.marca ?? null,
            modelo: ficha?.modelo ?? null,
            kgTotal: 0,
            viajesTotal: 0,
            porFrente: new Map<string, { kg: number; viajes: number }>(),
            lineas: [],
          };
          cur.kgTotal = Math.round((cur.kgTotal + (Number(l.kg) || 0)) * 100) / 100;
          cur.viajesTotal += 1;
          cur.lineas.push(l);
          const frKey = String(l.viaje?.frente_nombre ?? '').trim() || frentePorId.get(idCam) || '';
          const pf = cur.porFrente.get(frKey) ?? { kg: 0, viajes: 0 };
          pf.kg = Math.round((pf.kg + (Number(l.kg) || 0)) * 100) / 100;
          pf.viajes += 1;
          cur.porFrente.set(frKey, pf);
          sinTarifaMap.set(idCam, cur);
        }
        for (const st of sinTarifaMap.values()) {
          if (st.kgTotal <= 0 && st.viajesTotal <= 0) continue;
          const fc = fila(st.id, st.code, st.placa, st.empresa, st.marca, st.modelo);
          if ((fc.montos.peso ?? 0) === 0 && (fc.montos.viajes ?? 0) === 0) {
            fc.sinTarifaAcarreo = true;
          }
          if (st.kgTotal > 0) {
            suma(fc, 'peso', 0, st.kgTotal);
            for (const [frNom, pf] of st.porFrente.entries()) {
              if (pf.kg > 0) addAcarreoFrente(fc, frNom, { peso: 0, pesoKg: pf.kg });
              else if (pf.viajes > 0) addAcarreoFrente(fc, frNom, { viajes: 0, viajesCant: pf.viajes });
            }
          } else {
            suma(fc, 'viajes', 0, st.viajesTotal);
            for (const [frNom, pf] of st.porFrente.entries()) {
              if (pf.viajes > 0) addAcarreoFrente(fc, frNom, { viajes: 0, viajesCant: pf.viajes });
            }
          }
          for (const l of st.lineas) {
            anotarTurnoViaje(st.id, l.viaje, Number(l.kg) || 0, l.jornada);
          }
        }

        // Volcar el desglose ☀️ Día / 🌙 Noche de acarreo tanto en la fila como en `acarreoPorFrente`.
        for (const [idCam, ac] of acumTurnosAcarreo.entries()) {
          const fc = porId.get(idCam);
          if (!fc) continue;
          fc.desgloseTurnos = {
            ...(fc.desgloseTurnos ?? {}),
            viajesDia: ac.viajesDia,
            viajesNoche: ac.viajesNoche,
            pesoDiaKg: ac.pesoDiaKg,
            pesoNocheKg: ac.pesoNocheKg,
            acarreoDiasActivos: ac.dias.size,
          };
          for (const [fr, pf] of ac.porFrente.entries()) {
            addAcarreoFrente(fc, fr, {
              viajesDia: pf.viajesDia,
              viajesNoche: pf.viajesNoche,
              pesoDiaKg: pf.pesoDiaKg,
              pesoNocheKg: pf.pesoNocheKg,
              diasActivos: pf.dias.size,
            });
          }
        }
        // 🏷️⛏️👤⚙️ A cada fila se le pega su categoría, su frente, su encargado y su estado (vacío =
        //    «Sin clasificación» / «Sin frente» / «Sin encargado» / «Operativa», lo resuelve la lib).
        //    🏗️ La maquinaria (horas / jornada) NUNCA se quita por el filtro de material: solo los
        //    viajes y pesos de camiones se filtraron arriba por Escombros / Triturado / Ambos.
        return Array.from(porId.values()).map((f) => {
          const frenteAcarreoPrincipal = f.acarreoPorFrente
            ? Object.entries(f.acarreoPorFrente)
              .filter(([k]) => Boolean(k && k.trim()))
              .sort((a, b) => ((b[1].pesoKg ?? 0) - (a[1].pesoKg ?? 0)) || ((b[1].viajesCant ?? 0) - (a[1].viajesCant ?? 0)))[0]?.[0] ?? null
            : null;
          return {
            ...f,
            categoria: catPorId.get(f.id) || null,
            frente: frentePorId.get(f.id) || frenteAcarreoPrincipal || null,
            encargado: encargadoPorId.get(f.id) || fichasV?.get(f.id)?.encargado || fichasP?.get(f.id)?.encargado || null,
            estado: estadoPorId.get(f.id) || 'Operativa',
          };
        });
      };

      const filasNuevas = armar(desde, hasta);
      // 💲 Las que tienen jornada pero no precio en Control: salen en $0 (como en
      //    Control de Pagos) y se avisa cuáles, para ponerles el precio.
      const sinPrecio = filasNuevas.filter((f) => f.sinPrecio);
      if (sinPrecio.length) {
        const nombres = sinPrecio.slice(0, 8).map((f) => `${f.code.trim()}${f.placa ? ` (${f.placa})` : ''}`).join(', ');
        nuevosAvisos.push(`💲 ${sinPrecio.length} máquina(s) con horas de jornada SIN PRECIO en Control (salen en $0): ${nombres}${sinPrecio.length > 8 ? '…' : ''}. Ponle el precio por hora en Control de Maquinaria y vuelve a calcular.`);
      }
      const sinTarifaAcarreo = filasNuevas.filter((f) => f.sinTarifaAcarreo);
      if (sinTarifaAcarreo.length) {
        const nombres = sinTarifaAcarreo.slice(0, 8).map((f) => `${f.code.trim()}${f.placa ? ` (${f.placa})` : ''}`).join(', ');
        nuevosAvisos.push(`🚛💲 ${sinTarifaAcarreo.length} camión(es) con viajes/peso SIN TARIFA activa (salen en $0 con sus toneladas/viajes): ${nombres}${sinTarifaAcarreo.length > 8 ? '…' : ''}. Configura su tarifa en Viajes → Pago por Peso o Pago por Viajes y vuelve a calcular.`);
      }
      setFilas(filasNuevas);
      setFilasAnt(armar(antDesde, antHasta));
      // 🕐 Lo elegido «por jornada» solo vale para camiones CON PESO de este rango:
      //    los que ya no están se sueltan (no se cuentan en el nombre del archivo).
      const conPesoIds = new Set(camionesConPeso(filasNuevas).map((f) => f.id));
      // ⚖️ Los viajes del rango (frente congelado + peso de romana) para el costo
      //    por tonelada: TODOS los viajes, con o sin tarifa — misma regla del
      //    informe operativo (el que no se pesó cuenta y suma 0 t).
      const frenteDeViaje = (v: any): string | null =>
        String(v?.frente_nombre ?? '').trim()
        || (v?.machinery_id ? frentePorId.get(String(v.machinery_id)) : '')
        || null;
      const mapearViajeTon = (v: any): ViajeToneladas => ({
        frente_nombre: frenteDeViaje(v),
        peso_neto_kg: v.peso_neto_kg ?? null,
        code: v.machine_code ?? null,
        placa: v.placa_snap ?? null,
        material_nombre: v.material_nombre ?? null,
        tipo_viaje_nombre: v.tipo_viaje_nombre ?? null,
        formato_id: v.formato_id ?? null,
        formato_nombre: v.formato_nombre ?? null,
        sentido: v.sentido ?? null,
        proyecto_operacion: v.proyecto_operacion ?? null,
      });
      const viajesTonFiltrados: ViajeToneladas[] = viajesEnRango((vDatos as any).viajes, desde, hasta)
        .filter((v: any) => pasaFiltroAcarreoViaje(v, filtroEfectivo))
        .map(mapearViajeTon);
      setViajesTon(viajesEnRango((vDatos as any).viajes, desde, hasta)
        .filter((v: any) => pasaFiltroAcarreoViaje(v, filtroEfectivo))
        .map(mapearViajeTon));
      const idxPodar = indiceFrentesConsolidado(filasNuevas, viajesTonFiltrados, {
        catalogoFrentes: catFrentesList,
        tipoMaterial: modoMat,
        soloFormatosTicket: soloFmts,
        soloSentidosViaje: soloSents,
      });
      const frentesDisponiblesClaves = new Set<string>();
      for (const f of filasNuevas) {
        frentesDisponiblesClaves.add(idxPodar.clave(frenteDe(f)));
        for (const fn of Object.keys(f.acarreoPorFrente ?? {})) {
          frentesDisponiblesClaves.add(idxPodar.clave(fn || 'Sin frente'));
        }
      }
      for (const v of viajesTonFiltrados) {
        frentesDisponiblesClaves.add(idxPodar.clave(String(v.frente_nombre ?? '').trim() || 'Sin frente'));
      }
      setOp((p) => ({
        ...p,
        tipoMaterial: modoMat,
        soloFormatosTicket: soloFmts,
        soloSentidosViaje: soloSents,
        soloOperacionesViaje: soloOps,
        camionesPorJornada: (p.camionesPorJornada ?? []).filter((id) => conPesoIds.has(id)),
        soloFrentes: (p.soloFrentes ?? []).filter((fr) => frentesDisponiblesClaves.has(idxPodar.clave(fr))),
        excluirFrentesAcarreo: (p.excluirFrentesAcarreo ?? []).filter((fr) => frentesDisponiblesClaves.has(idxPodar.clave(fr))),
      }));
      // 📅 EL DÍA POR DÍA (21-oct-2026, a pedido: «una tabla operativa diaria
      //    con un desglose del estilo del de viajes de camiones, y la gráfica»):
      //    se corre LA MISMA `armar` con el rango de UN SOLO día — ni una
      //    consulta nueva y ni una receta duplicada. El tope es el del gráfico:
      //    más allá serían barras ilegibles y recalcular 90 veces congelaría la
      //    pantalla por nada.
      const MAX_DIAS_DESGLOSE_DIARIO = 92;
      const porDiaNuevo: DiaCrudoConsolidado[] = [];
      if (dias <= MAX_DIAS_DESGLOSE_DIARIO) {
        const coberturaHoro = coberturaTurnosHorometro({
          lecturas,
          precios: precios.precios,
          desde,
          hasta,
          ajustes: ajustes.ajustes,
          cierres: cierres.cierres,
          cambios: cambios.cambios,
        });
        const desgloseJornada = desgloseTurnosJornadaPorDia({
          rounds: rounds as unknown as RondaJornada[],
          hist,
          desde,
          hasta,
        });
        for (let i = 0; i < dias; i += 1) {
          const dd = addDaysISO(desde, i);
          porDiaNuevo.push({
            jornada: dd,
            filas: armar(dd, dd).map((fd) => {
              const key = `${fd.id}|${dd}`;
              const cobH = coberturaHoro.get(key);
              const desJ = desgloseJornada.get(key);
              return {
                ...fd,
                turnos: {
                  horoDiaCubierto: cobH?.diaCubierto ?? false,
                  horoNocheCubierto: cobH?.nocheCubierto ?? false,
                  ...(cobH?.motivoDia ? { motivoHoroDia: cobH.motivoDia } : {}),
                  ...(cobH?.motivoNoche ? { motivoHoroNoche: cobH.motivoNoche } : {}),
                  jornadaSoloDiaHoras: desJ?.soloDiaHoras ?? 0,
                  jornadaSoloDiaMonto: desJ?.soloDiaMonto ?? 0,
                  jornadaSoloNocheHoras: desJ?.soloNocheHoras ?? 0,
                  jornadaSoloNocheMonto: desJ?.soloNocheMonto ?? 0,
                },
              };
            }),
            viajes: viajesEnRango((vDatos as any).viajes, dd, dd)
              .filter((v: any) => pasaFiltroAcarreoViaje(v, filtroEfectivo))
              .map((v: any) => ({
                frente_nombre: frenteDeViaje(v),
                peso_neto_kg: v.peso_neto_kg ?? null,
                material_nombre: v.material_nombre ?? null,
                tipo_viaje_nombre: v.tipo_viaje_nombre ?? null,
                formato_id: v.formato_id ?? null,
                formato_nombre: v.formato_nombre ?? null,
                sentido: v.sentido ?? null,
                proyecto_operacion: v.proyecto_operacion ?? null,
              })),
          });
        }
        if (!(dias <= MAX_DIAS_GRAFICO_CONSOLIDADO)) {
          nuevosAvisos.push(`📈 El gráfico de barras diario sale hasta ${MAX_DIAS_GRAFICO_CONSOLIDADO} días por rango (la tabla diaria y la detección por turno siguen activas).`);
        }
        coberturaHoroRef.current = coberturaHoro;
        desgloseJornadaRef.current = desgloseJornada;
      } else {
        nuevosAvisos.push(`📅 El desglose diario y relleno por día/turno sale hasta ${MAX_DIAS_DESGLOSE_DIARIO} días por rango.`);
        coberturaHoroRef.current = new Map();
        desgloseJornadaRef.current = new Map();
      }
      setPorDia(porDiaNuevo);
      setAvisos(nuevosAvisos);
      };

      rearmarAcarreoRef.current = aplicarFiltrosAcarreo;
      aplicarFiltrosAcarreo({
        tipoMaterial: op.tipoMaterial ?? 'escombros',
        soloFormatosTicket: op.soloFormatosTicket ?? [],
        soloSentidosViaje: op.soloSentidosViaje ?? [],
        soloOperacionesViaje: op.soloOperacionesViaje ?? [],
      });
      setRangoCalculado({ desde, hasta });
      setEdicion((e) => edicionAlCambiarDeDia(e)); // los valores a mano no viajan a otro rango
    } catch (e: any) {
      toast.error(`No se pudo calcular: ${String(e?.message ?? e)}`);
      setFilas(null);
      setViajesTon([]); // sin viajes pegados de un cálculo anterior
      setViajesRangoCrudos([]);
      setPorDia([]);
    } finally {
      setCargando(false);
    }
  };

  const claveFiltroResumenTon = (d1: string, d2: string, mat: TipoMaterialConsolidado) => [
    d1,
    d2,
    mat,
    (op.soloEmpresas ?? []).join('|'),
    (op.soloFrentes ?? []).join('|'),
    (op.excluirFrentesAcarreo ?? []).join('|'),
    (op.soloOperacionesViaje ?? []).join('|'),
    (op.soloFormatosTicket ?? []).join('|'),
    (op.soloSentidosViaje ?? []).join('|'),
  ].join('::');

  const cargarResumenTonSinCamiones = async (
    d1: string,
    d2: string,
    mat: TipoMaterialConsolidado,
  ): Promise<ResumenToneladasSinCamiones> => {
    const { desdeISO } = jornadaWindowISO(d1);
    const { hastaExclusivoISO } = jornadaWindowISO(d2);
    const filtroRango = (q: any) => q.gte('registered_at', desdeISO).lt('registered_at', hastaExclusivoISO);
    // ⚠️ `camion_viajes` NO tiene columnas `formato_id` ni `formato_nombre` en Postgres:
    //    el formato de ticket se resuelve en memoria con `resolverFormatoDeViaje` + `leerConfigTique()`.
    const leerViajesResumen = async (): Promise<any[]> => {
      const escalones = [
        'id, machinery_id, peso_neto_kg, material_nombre, tipo_viaje_nombre, proyecto_operacion, sentido, frente_nombre, registered_at, placa_snap, empresa_snap, folio, listero_id, responsable_nombre',
        'id, machinery_id, peso_neto_kg, material_nombre, tipo_viaje_nombre, proyecto_operacion, sentido, frente_nombre, registered_at, placa_snap, empresa_snap, folio, listero_id',
        'id, machinery_id, peso_neto_kg, tipo_viaje_nombre, frente_nombre, registered_at, placa_snap, empresa_snap, folio, listero_id',
      ];
      let ultimoErr: any = null;
      for (const cols of escalones) {
        try {
          return await selectAllRows('camion_viajes', cols, filtroRango);
        } catch (err: any) {
          ultimoErr = err;
          const esFaltaCol = err?.code === '42703' || /column .* does not exist/i.test(String(err?.message ?? err));
          if (!esFaltaCol) throw err;
        }
      }
      throw ultimoErr;
    };
    let viajesData: any[] = [];
    let maqData: any[] = [];
    let tiqueCfg: any = { formatos: [], asignaciones: {}, foliosFormatos: {} };
    try {
      [viajesData, maqData, tiqueCfg] = await Promise.all([
        leerViajesResumen(),
        selectAllRows('machinery', 'id, plate, companies(name)'),
        leerConfigTique().catch(() => ({ formatos: [], asignaciones: {}, foliosFormatos: {}, sinTabla: false, config: null as any })),
      ]);
    } catch (viajesErr: any) {
      return {
        material: mat,
        totalToneladas: 0,
        porEmpresa: [],
        porMaterial: [],
        viajesPesados: 0,
        error: String(viajesErr?.message ?? viajesErr),
      };
    }
    const viajesEnriquecidos = viajesData.map((r) => {
      const fmt = resolverFormatoDeViaje(
        {
          folio: r.folio != null ? String(r.folio) : null,
          listeroId: r.listero_id ?? null,
          proyectoOperacion: r.proyecto_operacion ?? r.proyectoOperacion ?? null,
          responsableNombre: r.responsable_nombre ?? r.responsableNombre ?? null,
        },
        tiqueCfg?.formatos ?? [],
        tiqueCfg?.asignaciones ?? {},
        tiqueCfg?.foliosFormatos ?? {},
      );
      return {
        ...r,
        formato_id: fmt.id,
        formato_nombre: fmt.nombre,
      };
    });
    const maqMap = new Map<string, { empresa?: string | null; placa?: string | null }>();
    for (const m of maqData) {
      const compName = Array.isArray(m.companies) ? m.companies[0]?.name : m.companies?.name;
      maqMap.set(m.id, { empresa: compName ?? null, placa: m.plate ?? null });
    }
    for (const f of filas ?? []) {
      if (!maqMap.has(f.id)) maqMap.set(f.id, { empresa: f.empresa ?? null, placa: f.placa ?? null });
    }
    const idxF = indiceFrentesConsolidado(filas ?? [], viajesTon, opFull);
    return resumenToneladasSinCamionesConsolidado(
      viajesEnriquecidos as ViajeResumenTonSinCamiones[],
      maqMap,
      {
        desde: d1,
        hasta: d2,
        tipoMaterial: mat,
        soloEmpresas: op.soloEmpresas,
        soloFrentes: op.soloFrentes,
        excluirFrentesAcarreo: op.excluirFrentesAcarreo,
        soloOperacionesViaje: op.soloOperacionesViaje,
        soloFormatosTicket: op.soloFormatosTicket,
        soloSentidosViaje: op.soloSentidosViaje,
        idxFrentes: idxF,
      },
    );
  };

  React.useEffect(() => {
    let cancelado = false;
    if (!op.incluirResumenToneladas || !rangoCalculado) {
      setResumenTonSinCamiones(null);
      setResumenTonClave('');
      setResumenTonBusy(false);
      return;
    }
    const d1 = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.desde : rangoCalculado.hasta;
    const d2 = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.hasta : rangoCalculado.desde;
    const mat: TipoMaterialConsolidado = op.resumenToneladasMaterial ?? 'ambos';
    const clave = claveFiltroResumenTon(d1, d2, mat);
    setResumenTonBusy(true);
    cargarResumenTonSinCamiones(d1, d2, mat)
      .then((res) => {
        if (!cancelado) {
          setResumenTonSinCamiones(res);
          setResumenTonClave(clave);
        }
      })
      .catch((err: any) => {
        if (!cancelado) {
          setResumenTonSinCamiones({
            material: mat,
            totalToneladas: 0,
            porEmpresa: [],
            porMaterial: [],
            viajesPesados: 0,
            error: String(err?.message ?? err),
          });
          setResumenTonClave('');
        }
      })
      .finally(() => { if (!cancelado) setResumenTonBusy(false); });
    return () => { cancelado = true; };
  }, [
    op.incluirResumenToneladas,
    op.resumenToneladasMaterial,
    rangoCalculado?.desde,
    rangoCalculado?.hasta,
    (op.soloEmpresas ?? []).join('|'),
    (op.soloFrentes ?? []).join('|'),
    (op.excluirFrentesAcarreo ?? []).join('|'),
    (op.soloOperacionesViaje ?? []).join('|'),
    (op.soloFormatosTicket ?? []).join('|'),
    (op.soloSentidosViaje ?? []).join('|'),
  ]);

  const exportarExcel = async () => {
    if (!filas || !rangoCalculado || excelBusy) return;
    if (!porDia.length) {
      toast.error('Primero calcula un rango de hasta 92 días. El Excel por día necesita ese cálculo.');
      return;
    }
    const d1 = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.desde : rangoCalculado.hasta;
    const d2 = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.hasta : rangoCalculado.desde;
    const fechas: string[] = [];
    const d0 = new Date(`${d1}T00:00:00`);
    const dEnd = new Date(`${d2}T00:00:00`);
    for (let d = new Date(d0); d <= dEnd; d.setDate(d.getDate() + 1)) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const da = String(d.getDate()).padStart(2, '0');
      fechas.push(`${y}-${m}-${da}`);
    }
    if (fechas.length === 0) { toast.error('Rango de fechas inválido.'); return; }
    if (fechas.length > 62) {
      toast.error('El rango es muy largo para este Excel (máximo 62 días). Elige un rango más corto, por ejemplo una semana o un mes.');
      return;
    }
    setExcelBusy(true);
    try {
      const detalleHorometros = await cargarDetalleHorometrosRango(d1, d2);
      // mapa por día/máquina con lo que el consolidado calculó
      const porDiaMap = new Map<string, { cantHoro: number; cantJornada: number; turnos: any }>();
      for (const dia of porDia) {
        for (const f of (dia.filas ?? [])) {
          porDiaMap.set(`${f.id}|${dia.jornada}`, {
            cantHoro: Number((f.cant as any)?.horometros ?? 0) || 0,
            cantJornada: Number((f.cant as any)?.jornadas ?? 0) || 0,
            turnos: (f as any).turnos ?? null,
          });
        }
      }

      const baseRaw = filasElegidas(filas, opFull, porDia);
      const base = op.incluirResumenToneladas
        ? baseRaw.filter((f) => !esFilaCamionAcarreo(f))
        : baseRaw;
      const rows = base.map((f, idx) => {
        const diasRow = fechas.map((fecha) => {
          const key = `${f.id}|${fecha}`;
          const info = porDiaMap.get(key);
          const cob = coberturaHoroRef.current.get(key);
          const des = desgloseJornadaRef.current.get(key);
          const turnos = info?.turnos;
          const horoDiaCubierto = !!(turnos?.horoDiaCubierto ?? cob?.diaCubierto);
          const horoNocheCubierto = !!(turnos?.horoNocheCubierto ?? cob?.nocheCubierto);
          const horoHorasTotal = Number(info?.cantHoro ?? 0) || 0;
          // horas de jornada disponibles por turno (si el día no tiene horómetro)
          const jornadaSoloDiaHoras = Number(turnos?.jornadaSoloDiaHoras ?? des?.soloDiaHoras ?? 0) || 0;
          const jornadaSoloNocheHoras = Number(turnos?.jornadaSoloNocheHoras ?? des?.soloNocheHoras ?? 0) || 0;
          // caso día completo sin cobertura horómetro: usar jornada completa del día si existe
          let jd = jornadaSoloDiaHoras;
          let jn = jornadaSoloNocheHoras;
          if (!horoDiaCubierto && !horoNocheCubierto) {
            const cantJ = Number(info?.cantJornada ?? 0) || 0;
            if (cantJ > 0 && jd + jn === 0) {
              // no hay desglose por turno; poner total en día para no perder horas
              jd = cantJ;
              jn = 0;
            } else if (cantJ > 0 && Math.abs((jd + jn) - cantJ) > 0.01) {
              // mantener proporción conocida; si solo uno tiene valor, completar
              if (jd > 0 && jn === 0) { jd = cantJ; }
              else if (jn > 0 && jd === 0) { jn = cantJ; }
            }
          }
          const r = resolverHorasConsolidadoDia({
            horoDiaCubierto,
            horoNocheCubierto,
            horoHorasTotal,
            jornadaSoloDiaHoras: jd,
            jornadaSoloNocheHoras: jn,
            rellenoAutomaticoDia: !!op.rellenoAutomaticoDia,
            rellenoPorTurnoSuelto: !!op.rellenoPorTurnoSuelto,
          });
          return { fecha, dia: r.dia, noche: r.noche };
        });
        const totalHoras = diasRow.reduce((s, x) => s + (Number(x.dia) || 0) + (Number(x.noche) || 0), 0);
        return {
          machineryId: f.id,
          identificador: '',
          numero: idx + 1,
          status: '',
          equipo: f.code || '',
          modelo: [f.marca, f.modelo].filter(Boolean).join(' ') || '',
          serialPlaca: f.placa || '',
          clasificacion: f.categoria || '',
          empresa: f.empresa || '',
          encargado: (f as any).encargado || '',
          ubicacion: (f as any).frente || '',
          fechaLlegada: '',
          precioHora: null as number | null,
          precioJornada: null as number | null,
          dias: diasRow,
          _totalHoras: totalHoras,
        };
      }).filter((r) => r._totalHoras > 0).map(({ _totalHoras, ...r }, i) => ({ ...r, numero: i + 1 }));

      if (!rows.length) {
        toast.error('No hay horas para exportar en ese rango con los filtros/relleno seleccionados.');
        return;
      }

      const rng = dateRangeLabel(d1, d2);
      const sufMatExcel = (op.tipoMaterial ?? 'escombros') === 'triturado'
        ? ' (solo triturado)'
        : op.tipoMaterial === 'ambos'
          ? ' (escombros y triturado)'
          : '';
      const matResTon: TipoMaterialConsolidado = op.resumenToneladasMaterial ?? 'ambos';
      const claveExcel = claveFiltroResumenTon(d1, d2, matResTon);
      const resTonExcel = op.incluirResumenToneladas
        ? (resumenTonSinCamiones && resumenTonClave === claveExcel
            ? resumenTonSinCamiones
            : await cargarResumenTonSinCamiones(d1, d2, matResTon))
        : null;
      const sufTonExcel = op.incluirResumenToneladas ? ` resumen toneladas (${matResTon})` : '';
      const cuadroCostoExcel = op.cuadroCostoResumen && !op.sinPagos
        ? calcularCuadroCostoResumen(
            { filas, viajesTon, dias: porDia, resumenToneladas: resTonExcel },
            opFull,
          )
        : null;
      const sufCostoExcel = cuadroCostoExcel ? ' con cuadro costo' : '';
      const ok = await exportControlMaquinariaExcel({
        titulo: 'Consolidado de maquinaria (horómetro + jornada)',
        rangoLabel: rng,
        corteLabel: `CONSOLIDADO ${rng}${op.rellenoAutomaticoDia ? ' (con relleno jornada)' : ''}${sufMatExcel}${sufTonExcel}`,
        filas: rows,
        fechas,
        nombreArchivo: `Consolidado Maquinaria ${rng}${op.rellenoAutomaticoDia ? ' con relleno jornada' : ''}${sufMatExcel}${sufTonExcel}${sufCostoExcel}`,
        detalleHorometros,
        resumenToneladas: resTonExcel,
        cuadroCostoResumen: cuadroCostoExcel,
      });
      if (!ok) toast.error('La exportación a Excel está disponible en la versión web.');
    } catch (e: any) {
      toast.error(`No se pudo generar el Excel: ${String(e?.message ?? e)}`);
    } finally {
      setExcelBusy(false);
    }
  };

  const generarPdf = async () => {
    if (!filas || !rangoCalculado || pdfBusy) return;
    setPdfBusy(true);
    try {
      const filtrado = (op.soloMaquinas ?? []).length > 0 || (op.soloEmpresas ?? []).length > 0
        || (op.soloCategorias ?? []).length > 0 || (op.soloFrentes ?? []).length > 0
        || (op.excluirFrentesAcarreo ?? []).length > 0
        || (op.soloEncargados ?? []).length > 0 || (op.soloEstados ?? []).length > 0
        || (op.soloFormatosTicket ?? []).length > 0 || (op.soloSentidosViaje ?? []).length > 0
        || (op.soloOperacionesViaje ?? []).length > 0
        || (op.tipoMaterial ?? 'escombros') === 'triturado';
      const tituloFinal = op.sinTitulo
        ? ''
        : (op.tituloDoc?.trim() || (op.sinPagos ? 'Reporte de horas trabajadas de maquinaria' : 'Reporte consolidado de pagos'));
      const d1Pdf = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.desde : rangoCalculado.hasta;
      const d2Pdf = rangoCalculado.desde <= rangoCalculado.hasta ? rangoCalculado.hasta : rangoCalculado.desde;
      const matResTonPdf: TipoMaterialConsolidado = op.resumenToneladasMaterial ?? 'ambos';
      const clavePdf = claveFiltroResumenTon(d1Pdf, d2Pdf, matResTonPdf);
      const resTonPdf = op.incluirResumenToneladas
        ? (resumenTonSinCamiones && resumenTonClave === clavePdf
            ? resumenTonSinCamiones
            : await cargarResumenTonSinCamiones(d1Pdf, d2Pdf, matResTonPdf))
        : null;
      const html = pdfDocument({
        title: tituloFinal,
        subtitle: subtituloConsolidado(rangoCalculado, opFull, filtrado),
        extraCss: CSS_CONSOLIDADO,
        body: cuerpoConsolidado({ filas, filasAnterior: filasAnt, desde: rangoCalculado.desde, hasta: rangoCalculado.hasta, viajesTon, dias: porDia, cxcSeleccionadas: cxcSeleccionadasParaConsolidado, resumenToneladas: resTonPdf }, opFull, edicion),
        logos,
        marcaTexto: false,
      });
      await exportPdf(html, nombreArchivoConsolidado(rangoCalculado.desde, rangoCalculado.hasta, opFull));
    } catch (e: any) {
      toast.error(`No se pudo generar el PDF: ${String(e?.message ?? e)}`);
    } finally {
      setPdfBusy(false);
    }
  };

  const t = useMemo(() => (filas ? totalesConsolidado(filas, opFull, porDia) : null), [filas, opFull, porDia]);
  const ctVivo = useMemo(
    () => (filas ? costoPorTonelada(filas, opFull, viajesTon, porDia) : null),
    [filas, opFull, viajesTon, porDia],
  );
  const elegidasVivo = useMemo(
    () => (filas ? filasElegidas(filas, opFull, porDia) : []),
    [filas, opFull, porDia],
  );
  const tonEfectivasVivo = useMemo(() => {
    if (ctVivo && ctVivo.toneladas > 0) return ctVivo.toneladas;
    const resp = elegidasVivo.reduce(
      (s, f) => s + (opFull.fuentes.peso !== 'oculta' ? Number(f.cant?.peso ?? 0) : 0),
      0,
    );
    return Math.round((resp / 1000) * 100) / 100;
  }, [ctVivo, elegidasVivo, opFull.fuentes.peso]);
  const ctxTurnosVivo = useMemo(() => {
    const diasP = rangoCalculado ? Math.max(1, diasDelPeriodo(rangoCalculado.desde, rangoCalculado.hasta) || 1) : 1;
    const idx = indiceFrentesConsolidado(elegidasVivo, viajesTon, opFull);
    const tonMap = new Map<string, number>();
    for (const v of viajesTon ?? []) {
      const kg = Number(v.peso_neto_kg);
      if (!Number.isFinite(kg) || kg <= 0) continue;
      const fk = idx.clave(String(v.frente_nombre ?? '').trim() || 'Sin frente');
      tonMap.set(fk, Math.round(((tonMap.get(fk) ?? 0) + kg / 1000) * 100) / 100);
    }
    return { diasPeriodo: diasP, tonPorFrente: tonMap, idxFrentes: idx };
  }, [elegidasVivo, viajesTon, opFull, rangoCalculado]);
  const resumenTurnosVivo = useMemo(
    () => (elegidasVivo.length ? resumenTurnosLista(elegidasVivo, opFull, ctxTurnosVivo) : null),
    [elegidasVivo, opFull, ctxTurnosVivo],
  );
  const maqSel = new Set(op.soloMaquinas ?? []);
  const q = buscaMaq.trim().toLowerCase();
  // ⛏️ UNA PASTILLA POR FRENTE, NO POR NOMBRE (21-oct-2026, a pedido: «me salen
  //    repetidos»): «RES. CORAL» (congelado en los viajes) y «RESIDENCIAS
  //    CORAL» (el catálogo) son el mismo frente, así que sale UNA sola pastilla
  //    con el nombre más completo — y marcarla alcanza a los dos.
  const frentesParaPastillas = useMemo(() => {
    const idx = indiceFrentesConsolidado(filas ?? [], viajesTon, opFull);
    const vistos = new Map<string, string>();
    for (const f of filas ?? []) {
      const tieneAc = f.acarreoPorFrente && Object.keys(f.acarreoPorFrente).length > 0;
      const tieneMaq = (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
        || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0;
      if (!tieneAc || tieneMaq) {
        const n = frenteDe(f);
        const k = idx.clave(n);
        if (!vistos.has(k)) vistos.set(k, idx.nombre(n));
      }
      if (tieneAc) {
        for (const fn of Object.keys(f.acarreoPorFrente!)) {
          const n = fn || 'Sin frente';
          const k = idx.clave(n);
          if (!vistos.has(k)) vistos.set(k, idx.nombre(n));
        }
      }
    }
    return Array.from(vistos.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [filas, viajesTon, opFull]);
  const filasBaseSelector = useMemo(() => {
    if (!filas?.length) return [];
    const hayFiltroBase =
      (op.soloFrentes ?? []).length > 0
      || (op.soloEmpresas ?? []).length > 0
      || (op.soloEncargados ?? []).length > 0
      || (op.soloEstados ?? []).length > 0
      || ((op.excluirFrentesAcarreo ?? []).length > 0 && !!op.excluirMaquinariaDeFrentesExcluidos);
    if (!hayFiltroBase) return filas;
    const filtradas = filasElegidas(filas, {
      ...opFull,
      soloMaquinas: [],
      soloCategorias: [],
    }, porDia);
    const idsBase = new Set(filtradas.map((f) => f.id));
    const extrasMarcadas = filas.filter((f) => !idsBase.has(f.id) && (op.soloMaquinas ?? []).includes(f.id));
    return [...filtradas, ...extrasMarcadas];
  }, [
    filas, opFull, porDia,
    op.soloFrentes, op.soloEmpresas, op.soloEncargados, op.soloEstados,
    op.excluirFrentesAcarreo, op.excluirMaquinariaDeFrentesExcluidos, op.soloMaquinas,
  ]);
  const elegidasIds = useMemo(
    () => new Set(filas ? filasElegidas(filas, opFull, porDia).map((f) => f.id) : []),
    [filas, opFull, porDia],
  );
  const camionesOcultosInfo = useMemo(() => {
    if (!filas?.length) return null;
    const camionesEnVivo = elegidasVivo.filter((f) => esFilaCamionAcarreo(f));
    if (camionesEnVivo.length > 0) return null;
    const opConAcarreoVis = {
      ...opFull,
      soloMaquinas: [],
      soloCategorias: [],
      soloEncargados: [],
      soloEstados: [],
      fuentes: {
        ...opFull.fuentes,
        peso: opFull.fuentes.peso === 'oculta' ? ('suma' as ModoFuente) : opFull.fuentes.peso,
        viajes: opFull.fuentes.viajes === 'oculta' ? ('suma' as ModoFuente) : opFull.fuentes.viajes,
      },
    };
    const disponibles = filasElegidas(filas, opConAcarreoVis, porDia).filter((f) => esFilaCamionAcarreo(f));
    if (disponibles.length === 0) return null;
    const motivos: string[] = [];
    if ((op.soloMaquinas ?? []).length > 0) motivos.push('Elegir máquinas');
    if ((op.soloCategorias ?? []).length > 0) motivos.push('Categorías');
    if ((op.soloEncargados ?? []).length > 0) motivos.push('Encargados');
    if ((op.soloEstados ?? []).length > 0) motivos.push('Estados');
    if (op.fuentes.peso === 'oculta' && op.fuentes.viajes !== 'suma') motivos.push('Peso oculto');
    if (!motivos.length) return null;
    return { camiones: disponibles, motivos };
  }, [filas, elegidasVivo, opFull, porDia, op.soloMaquinas, op.soloCategorias, op.soloEncargados, op.soloEstados, op.fuentes.peso, op.fuentes.viajes]);
  const restaurarCamionesAcarreo = () => {
    if (!camionesOcultosInfo) return;
    const cams = camionesOcultosInfo.camiones;
    setOp((p) => {
      const next: OpcionesConsolidado = { ...p };
      if ((p.soloMaquinas ?? []).length > 0) {
        const s = new Set(p.soloMaquinas ?? []);
        for (const c of cams) s.add(c.id);
        next.soloMaquinas = Array.from(s);
      }
      if ((p.soloCategorias ?? []).length > 0) {
        const s = new Set(p.soloCategorias ?? []);
        for (const c of cams) s.add(categoriaDe(c));
        next.soloCategorias = Array.from(s);
      }
      if ((p.soloEncargados ?? []).length > 0) {
        const s = new Set(p.soloEncargados ?? []);
        for (const c of cams) s.add(encargadoDe(c));
        next.soloEncargados = Array.from(s);
      }
      if ((p.soloEstados ?? []).length > 0) {
        const s = new Set(p.soloEstados ?? []);
        for (const c of cams) s.add(String(c.estado ?? 'Operativa'));
        next.soloEstados = Array.from(s);
      }
      if (p.fuentes.peso === 'oculta') {
        next.fuentes = { ...p.fuentes, peso: 'suma' };
      }
      return next;
    });
  };
  const marcadasOcultasPorFiltro = useMemo(
    () => (op.soloMaquinas ?? []).filter((id) => !elegidasIds.has(id)),
    [op.soloMaquinas, elegidasIds],
  );
  const maquinasLista = useMemo(() => filasBaseSelector
    .filter((f) => !q || `${f.code} ${f.placa} ${f.empresa} ${frenteDe(f)}`.toLowerCase().includes(q))
    .slice().sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }) || a.placa.localeCompare(b.placa, 'es', { numeric: true })), [filasBaseSelector, q]);
  const camionesSelectorIds = useMemo(
    () => filasBaseSelector.filter((f) => esFilaCamionAcarreo(f)).map((f) => f.id),
    [filasBaseSelector],
  );
  // 🚛⚖️ Los camiones que facturan por peso: se puede pasar cada uno a jornada.
  const camionesPeso = useMemo(() => camionesConPeso(filas), [filas]);
  const porJornadaSel = new Set(op.camionesPorJornada ?? []);

  // 🎟️↕️ Opciones en vivo de Formato de Ticket y Sentido del Viaje sobre el rango calculado
  const operacionesViajeOpciones = useMemo(() => {
    const porClave = new Map<string, { nombre: string; viajes: number; kg: number }>();
    const modoMat = op.tipoMaterial ?? 'escombros';
    const soloFmts = op.soloFormatosTicket ?? [];
    const soloSents = op.soloSentidosViaje ?? [];
    for (const v of viajesRangoCrudos) {
      if (!pasaFiltroAcarreoViaje(v, { tipoMaterial: modoMat, soloFormatosTicket: soloFmts, soloSentidosViaje: soloSents })) continue;
      const nom = operacionDeViajeConsolidado(v);
      const k = nom.toLowerCase();
      const cur = porClave.get(k) ?? { nombre: nom, viajes: 0, kg: 0 };
      const kg = Number(v.peso_neto_kg);
      const kgVal = Number.isFinite(kg) && kg > 0 ? kg : 0;
      cur.viajes += 1;
      cur.kg = Math.round((cur.kg + kgVal) * 100) / 100;
      porClave.set(k, cur);
    }
    for (const sel of op.soloOperacionesViaje ?? []) {
      const k = sel.trim().toLowerCase();
      if (k && !porClave.has(k)) porClave.set(k, { nombre: sel.trim(), viajes: 0, kg: 0 });
    }
    return Array.from(porClave.values())
      .map((x) => ({
        nombre: x.nombre,
        viajes: x.viajes,
        ton: Math.round((x.kg / 1000) * 100) / 100,
      }))
      .sort((a, b) => Number(a.nombre === SIN_OPERACION_CONSOLIDADO) - Number(b.nombre === SIN_OPERACION_CONSOLIDADO) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [viajesRangoCrudos, op.tipoMaterial, op.soloFormatosTicket, op.soloSentidosViaje, op.soloOperacionesViaje]);

  const formatosTicketOpciones = useMemo(() => {
    const porClave = new Map<string, {
      nombre: string;
      viajesMatActual: number;
      kgMatActual: number;
      viajesTodosMat: number;
      kgTodosMat: number;
    }>();
    const modoMat = op.tipoMaterial ?? 'escombros';
    const soloSents = op.soloSentidosViaje ?? [];
    for (const v of viajesRangoCrudos) {
      if (!pasaFiltroAcarreoViaje(v, { tipoMaterial: 'ambos', soloSentidosViaje: soloSents })) continue;
      const nom = formatoTicketDeViajeConsolidado(v);
      const k = nom.toLowerCase();
      const cur = porClave.get(k) ?? {
        nombre: nom,
        viajesMatActual: 0,
        kgMatActual: 0,
        viajesTodosMat: 0,
        kgTodosMat: 0,
      };
      const kg = Number(v.peso_neto_kg);
      const kgVal = Number.isFinite(kg) && kg > 0 ? kg : 0;
      cur.viajesTodosMat += 1;
      cur.kgTodosMat = Math.round((cur.kgTodosMat + kgVal) * 100) / 100;
      if (pasaFiltroMaterialViaje(v, modoMat)) {
        cur.viajesMatActual += 1;
        cur.kgMatActual = Math.round((cur.kgMatActual + kgVal) * 100) / 100;
      }
      porClave.set(k, cur);
    }
    for (const sel of op.soloFormatosTicket ?? []) {
      const k = sel.trim().toLowerCase();
      if (k && !porClave.has(k)) {
        porClave.set(k, { nombre: sel.trim(), viajesMatActual: 0, kgMatActual: 0, viajesTodosMat: 0, kgTodosMat: 0 });
      }
    }
    return Array.from(porClave.values())
      .map((x) => ({
        nombre: x.nombre,
        viajesMatActual: x.viajesMatActual,
        tonMatActual: Math.round((x.kgMatActual / 1000) * 100) / 100,
        viajesTodosMat: x.viajesTodosMat,
        tonTodosMat: Math.round((x.kgTodosMat / 1000) * 100) / 100,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  }, [viajesRangoCrudos, op.tipoMaterial, op.soloSentidosViaje, op.soloFormatosTicket]);

  const paridadTodosMaterialesFormato = useMemo(() => {
    if ((op.tipoMaterial ?? 'escombros') === 'ambos' || !viajesRangoCrudos.length) return null;
    const selClaves = new Set((op.soloFormatosTicket ?? []).map((s) => s.toLowerCase()));
    const candidatos = selClaves.size > 0
      ? formatosTicketOpciones.filter((f) => selClaves.has(f.nombre.toLowerCase()))
      : formatosTicketOpciones;
    if (!candidatos.length) return null;
    const viajesActual = candidatos.reduce((s, f) => s + f.viajesMatActual, 0);
    const viajesAmbos = candidatos.reduce((s, f) => s + f.viajesTodosMat, 0);
    const tonAmbos = Math.round(candidatos.reduce((s, f) => s + f.tonTodosMat, 0) * 100) / 100;
    if (viajesAmbos === viajesActual) return null;
    return {
      viajesActual,
      viajesAmbos,
      tonAmbos,
      tieneFormatoElegido: selClaves.size > 0,
    };
  }, [op.tipoMaterial, op.soloFormatosTicket, formatosTicketOpciones, viajesRangoCrudos.length]);

  const sentidosViajeOpciones = useMemo(() => {
    const ordenSentido: Record<string, number> = { entrada: 0, salida: 1, [SIN_SENTIDO_CONSOLIDADO.toLowerCase()]: 2 };
    const porClave = new Map<string, { nombre: string; viajes: number; kg: number }>();
    const modoMat = op.tipoMaterial ?? 'escombros';
    const soloFmts = op.soloFormatosTicket ?? [];
    for (const v of viajesRangoCrudos) {
      if (!pasaFiltroAcarreoViaje(v, { tipoMaterial: modoMat, soloFormatosTicket: soloFmts })) continue;
      const nom = sentidoDeViajeConsolidado(v);
      const k = nom.toLowerCase();
      const cur = porClave.get(k) ?? { nombre: nom, viajes: 0, kg: 0 };
      const kg = Number(v.peso_neto_kg);
      const kgVal = Number.isFinite(kg) && kg > 0 ? kg : 0;
      cur.viajes += 1;
      cur.kg = Math.round((cur.kg + kgVal) * 100) / 100;
      porClave.set(k, cur);
    }
    for (const sel of op.soloSentidosViaje ?? []) {
      const k = sel.trim().toLowerCase();
      if (k && !porClave.has(k)) porClave.set(k, { nombre: sel.trim(), viajes: 0, kg: 0 });
    }
    return Array.from(porClave.values())
      .map((x) => ({
        nombre: x.nombre,
        viajes: x.viajes,
        ton: Math.round((x.kg / 1000) * 100) / 100,
      }))
      .sort((a, b) => (ordenSentido[a.nombre.toLowerCase()] ?? 9) - (ordenSentido[b.nombre.toLowerCase()] ?? 9) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [viajesRangoCrudos, op.tipoMaterial, op.soloFormatosTicket, op.soloSentidosViaje]);

  const dmyCxc = (iso?: string | null): string => {
    const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
    return y && m && d ? `${d}/${m}/${y}` : '—';
  };

  const nombreEmpresaCxc = (f: FilaCobroServicio): string =>
    f.empresaId === ID_SIN_EMPRESA ? 'Sin empresa' : (f.empresaNombre || 'Sin empresa');

  const empresasParaPastillas = useMemo(() => {
    const porClave = new Map<string, string>();
    for (const f of filas ?? []) {
      const k = norm(f.empresa);
      if (k && !porClave.has(k)) porClave.set(k, f.empresa);
    }
    for (const c of cxcUniverso) {
      const abierta = (c.estado === 'pendiente' || c.estado === 'abonada') && c.saldo > 0.005;
      if (!abierta && !cxcVerCobradas) continue;
      const nom = nombreEmpresaCxc(c);
      const k = norm(nom);
      if (k && !porClave.has(k)) porClave.set(k, nom);
    }
    return Array.from(porClave.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [filas, cxcUniverso, cxcVerCobradas]);

  const panelCxcDatos = useMemo(() => {
    const qCxc = norm(cxcBusca.trim());
    const soloEmps = (op.soloEmpresas ?? []).map((e) => e.trim()).filter(Boolean);
    const soloClaves = new Set(soloEmps.map((e) => norm(e)));
    const empresasObjetivo = soloEmps.length > 0 ? soloEmps : empresasParaPastillas;

    const cuentasFiltradas = cxcUniverso.filter((f) => {
      if (f.estado === 'anulada') return false;
      const abierta = (f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005;
      if (!cxcVerCobradas && !abierta) return false;
      const empNom = nombreEmpresaCxc(f);
      if (soloClaves.size > 0 && !soloClaves.has(norm(empNom))) return false;
      if (qCxc && !haystackCobro(f).includes(qCxc)) return false;
      return true;
    });

    const porEmpresaMap = new Map<string, { empresa: string; filas: FilaCobroServicio[]; saldoAbierto: number }>();
    for (const f of cuentasFiltradas) {
      const empNom = nombreEmpresaCxc(f);
      const k = norm(empNom);
      const cur = porEmpresaMap.get(k) ?? { empresa: empNom, filas: [], saldoAbierto: 0 };
      cur.filas.push(f);
      if ((f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005) {
        cur.saldoAbierto = Math.round((cur.saldoAbierto + f.saldo) * 100) / 100;
      }
      porEmpresaMap.set(k, cur);
    }

    const empresasConCxc = Array.from(porEmpresaMap.values())
      .map((g) => ({
        ...g,
        filas: g.filas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)),
      }))
      .sort((a, b) => b.saldoAbierto - a.saldoAbierto || a.empresa.localeCompare(b.empresa, 'es', { sensitivity: 'base' }));

    const empresasEnCero = empresasObjetivo.filter((e) => !porEmpresaMap.has(norm(e)));
    const abiertasVisibles = cuentasFiltradas.filter(
      (f) => (f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005,
    );
    const abiertasSeleccionadas = abiertasVisibles.filter((f) => cxcSelIds.includes(f.cuentaId));
    const totalSaldoVisibles = Math.round(abiertasVisibles.reduce((s, f) => s + f.saldo, 0) * 100) / 100;
    const totalSaldoSelVisibles = Math.round(abiertasSeleccionadas.reduce((s, f) => s + f.saldo, 0) * 100) / 100;

    return {
      empresasConCxc,
      empresasEnCero,
      abiertasVisibles,
      abiertasSeleccionadas,
      totalSaldoVisibles,
      totalSaldoSelVisibles,
    };
  }, [cxcUniverso, cxcVerCobradas, cxcBusca, op.soloEmpresas, empresasParaPastillas, cxcSelIds]);

  const toggleCxcCuenta = (cuentaId: string) => {
    setCxcSelIds((prev) =>
      prev.includes(cuentaId) ? prev.filter((x) => x !== cuentaId) : [...prev, cuentaId],
    );
  };

  const cambiarModoCxc = (nuevoModo: ModoCxcConsolidado) => {
    setOp((p) => ({ ...p, modoCxc: nuevoModo }));
  };

  const marcarCxcComoCobradas = async (lista: FilaCobroServicio[]) => {
    if (!puedeCobrarCxc || cxcCobrandoBusy) return;
    const abiertas = lista.filter(
      (f) => (f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005,
    );
    if (!abiertas.length) {
      toast.error('No hay cuentas pendientes seleccionadas para marcar como cobradas.');
      return;
    }
    const suma = Math.round(abiertas.reduce((s, f) => s + f.saldo, 0) * 100) / 100;
    const modoActual: ModoCxcConsolidado = op.modoCxc === 'descontar' ? 'descontar' : 'sumar';
    const resumenLineas = abiertas
      .slice(0, 6)
      .map(
        (f) =>
          `• ${f.ventaCodigo ?? f.documento ?? 'Cuenta'} (${nombreEmpresaCxc(f)}) · ${formatearMaquinasCxc(f)} → ${usd(f.saldo)}`,
      )
      .join('\n');
    const ok = await confirm({
      title: abiertas.length === 1 ? '💵 Marcar cuenta como cobrada' : `💵 Marcar ${abiertas.length} cuentas como cobradas`,
      message:
        `¿Confirmas registrar el cobro total de ${abiertas.length === 1 ? 'esta cuenta' : `estas ${abiertas.length} cuentas`} por ${usd(suma)}?\n\n` +
        `${resumenLineas}${abiertas.length > 6 ? `\n• …y ${abiertas.length - 6} cuenta(s) más` : ''}\n\n` +
        `La cuenta NO se borra: quedará en $0,00 (🟢 COBRADA) con su abono e historial sincronizados en Compras → 💰 Por cobrar.`,
      confirmText: `💵 Sí, marcar cobrada${abiertas.length === 1 ? '' : 's'} (${usd(suma)})`,
    });
    if (!ok) return;

    setCxcCobrandoBusy(true);
    const autor = fullName || session?.user?.email || 'Tesorería';
    const autorId = session?.user?.id ?? null;
    const fechaCobro = caracasBusinessToday();
    const metodoCobro =
      modoActual === 'descontar' ? 'DESCUENTO EN CONSOLIDADO' : 'COBRO EN CONSOLIDADO';
    const refCobro = rangoCalculado
      ? `CONSOLIDADO ${rangoCalculado.desde}..${rangoCalculado.hasta}`
      : 'CONSOLIDADO';
    let exitos = 0;
    let ultimoError = '';

    try {
      for (const fila of abiertas) {
        const importe = Math.round(fila.saldo * 100) / 100;
        const notaAbono = `Aplicado desde Reportes → Consolidado (${metodoCobro}) · Registrado por ${autor}`;
        const { error } = await supabase.from('cuenta_abonos').insert({
          cuenta_id: fila.cuentaId,
          monto: importe,
          fecha: fechaCobro,
          metodo: metodoCobro,
          referencia: refCobro,
          nota: notaAbono,
          created_by: autorId,
        });
        if (error) {
          ultimoError = error.message;
          continue;
        }
        exitos += 1;
        try {
          const now = new Date().toISOString();
          const notaConEvento = anexarEventoHistorial(fila.notaCuenta, {
            tipo: 'pagado_completo',
            fecha: now,
            usuarioNombre: autor,
            usuarioId: autorId,
            origen: 'por_cobrar',
            titulo: `Cobro que salda la cuenta desde Consolidado (${usd(importe)})`,
            detalle: `Método: ${metodoCobro} · Ref: ${refCobro} · Saldo restante: $0,00`,
            montoAntesUsd: importe,
            montoDespuesUsd: 0,
            cuentaId: fila.cuentaId,
            empresaNombre: fila.empresaId === ID_SIN_EMPRESA ? NOMBRE_SIN_EMPRESA : fila.empresaNombre,
          });
          await supabase
            .from('cuentas')
            .update({
              estado: 'pagada',
              settled_at: now,
              settled_by: autorId,
              nota: notaConEvento,
              updated_at: now,
            })
            .eq('id', fila.cuentaId);
        } catch {
          // El abono ya quedó registrado y los triggers sincronizaron la venta.
        }
      }
      invalidateTableCache('cuentas');
      invalidateTableCache('cuenta_abonos');
      invalidateTableCache('sales');
      await recargarCxcConsolidado();
      if (exitos > 0) {
        toast.success(
          exitos === 1
            ? '✅ Cuenta marcada como cobrada ($0,00 🟢). Ya quedó sincronizada en Por cobrar.'
            : `✅ ${exitos} cuentas marcadas como cobradas ($0,00 🟢). Ya quedaron sincronizadas en Por cobrar.`,
        );
      }
      if (ultimoError) {
        toast.error(`Alguna cuenta no se pudo actualizar: ${ultimoError}`);
      }
    } finally {
      setCxcCobrandoBusy(false);
    }
  };

  const Pastilla = ({ on, label, onPress, warn }: { on: boolean; label: string; onPress: () => void; warn?: boolean }) => (
    <TouchableOpacity onPress={onPress} style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? (warn ? colors.warning : colors.primary) : colors.border, backgroundColor: on ? (warn ? colors.warning : colors.primary) : 'transparent' }}>
      <Text style={{ color: on ? colors.primaryContrast : colors.muted, fontWeight: '700', fontSize: 11 }}>{label}</Text>
    </TouchableOpacity>
  );

  if (!puedeVer) {
    return (
      <View style={{ padding: spacing.md }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          💰 El consolidado junta los montos de facturación. Hace falta el permiso de Control de pagos (se da en Usuarios).
        </Text>
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>💰 Reporte consolidado de pagos</Text>
      <Text style={{ color: colors.muted, fontSize: 11.5 }}>
        Jornadas + horómetros + viajes + peso en un solo papel, con resumen ejecutivo. No inventa nada: cada monto sale de su propio control.
      </Text>

      {/* Rango */}
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
        <DateField value={desde} onChange={setDesde} />
        <Text style={{ color: colors.muted }}>→</Text>
        <DateField value={hasta} onChange={setHasta} />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
        <Pastilla on={false} label="📅 Esta semana" onPress={() => { const w = weekStartISO(hoy); setDesde(w); setHasta(addDaysISO(w, 6)); }} />
        <Pastilla on={false} label="📅 Semana pasada" onPress={() => { const w = addDaysISO(weekStartISO(hoy), -7); setDesde(w); setHasta(addDaysISO(w, 6)); }} />
        <TouchableOpacity disabled={cargando} onPress={calcular} style={{ backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 6, opacity: cargando ? 0.6 : 1 }}>
          <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>{cargando ? 'Calculando…' : '🔄 Calcular'}</Text>
        </TouchableOpacity>
      </View>
      {avisos.map((a, i) => <Text key={`av-${i}`} style={{ color: '#92400E', fontSize: 11 }}>{a}</Text>)}

      {/* 🧱🪨 14-dic-2026, a pedido: filtra SOLO los camiones de acarreo (nace en Solo Escombros);
          toda la maquinaria con horas o jornada sale siempre en su frente sin importar este filtro. */}
      <View>
        <WithHelpTip texto={AYUDAS_CONSOLIDADO.material}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
            🧱🪨 ACARREO DE CAMIONES: MATERIAL (nace en Solo Escombros · no afecta la maquinaria)
          </Text>
        </WithHelpTip>
        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
          {MATERIALES_CONSOLIDADO_ORDEN.map((mKey) => {
            const meta = MATERIALES_CONSOLIDADO_META[mKey];
            const activo = (op.tipoMaterial ?? 'escombros') === mKey;
            return (
              <Pastilla
                key={`mat-${mKey}`}
                on={activo}
                label={`${meta.icon} ${meta.label}`}
                onPress={() => cambiarTipoMaterial(mKey)}
              />
            );
          })}
        </View>
        <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
          {(op.tipoMaterial ?? 'escombros') === 'escombros'
            ? '🧱 Filtra solo los camiones (trae viajes/peso de Escombros y excluye Triturado). Toda la maquinaria con horas o jornada sale siempre en su frente.'
            : op.tipoMaterial === 'triturado'
              ? '🪨 Filtra solo los camiones (trae viajes/peso de Material Triturado y excluye Escombros). Toda la maquinaria con horas o jornada sale siempre en su frente.'
              : '🧱+🪨 Trae los camiones de Escombros y Material Triturado juntos, con toda la maquinaria.'}
        </Text>
      </View>

      {/* 🏗️ 22-dic-2026: Operación (TFI · Escombro / Miyamoto · Procesado) solo sobre camiones de acarreo */}
      {operacionesViajeOpciones.length > 0 || (op.soloOperacionesViaje ?? []).length > 0 ? (
        <View>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.operacion}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
              🏗️ ACARREO DE CAMIONES: OPERACIÓN · TFI / MIYAMOTO ({(op.soloOperacionesViaje ?? []).length > 0 ? `${(op.soloOperacionesViaje ?? []).length} seleccionada(s)` : 'todas'} · no afecta la maquinaria)
            </Text>
          </WithHelpTip>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla
              on={(op.soloOperacionesViaje ?? []).length === 0}
              label="⬛ Todas"
              onPress={() => aplicarFiltroAcarreoEnVivo({ soloOperacionesViaje: [] })}
            />
            {operacionesViajeOpciones.map((ov) => {
              const on = (op.soloOperacionesViaje ?? []).some((x) => x.toLowerCase() === ov.nombre.toLowerCase());
              return (
                <Pastilla
                  key={`op-vj-${ov.nombre}`}
                  on={on}
                  label={`🏗️ ${ov.nombre} (${ov.viajes} · ${tons(ov.ton)})`}
                  onPress={() => toggleOperacionViaje(ov.nombre)}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* 🎟️ 14-dic-2026, a pedido: Formato de Ticket (TFI · Escombro / Miyamoto · Procesado) para cuadrar
          toneladas exactas con 📊 Informe Operativo sin quitar nunca la maquinaria de ningún frente. */}
      {formatosTicketOpciones.length > 0 ? (
        <View>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.formatoTicket}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
              🎟️ ACARREO DE CAMIONES: FORMATO DE TICKET ({(op.soloFormatosTicket ?? []).length > 0 ? `${(op.soloFormatosTicket ?? []).length} seleccionado(s)` : 'todos'} · no afecta la maquinaria)
            </Text>
          </WithHelpTip>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla
              on={(op.soloFormatosTicket ?? []).length === 0}
              label="⬛ Todos"
              onPress={() => aplicarFiltroAcarreoEnVivo({ soloFormatosTicket: [] })}
            />
            {formatosTicketOpciones.map((fmt) => {
              const on = (op.soloFormatosTicket ?? []).some((x) => x.toLowerCase() === fmt.nombre.toLowerCase());
              return (
                <Pastilla
                  key={`fmt-tkt-${fmt.nombre}`}
                  on={on}
                  label={`🎟️ ${etiquetaVisualFormatoConsolidado(fmt.nombre)} (${fmt.viajesMatActual} · ${tons(fmt.tonMatActual)})`}
                  onPress={() => toggleFormatoTicket(fmt.nombre)}
                />
              );
            })}
          </View>
          {paridadTodosMaterialesFormato ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
              <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                💡 {paridadTodosMaterialesFormato.tieneFormatoElegido
                  ? `Incluyendo Escombros + Triturado juntos (como «Material: Todos» en 📊 Informe Operativo), este formato suma ${paridadTodosMaterialesFormato.viajesAmbos} viaje(s) · ${tons(paridadTodosMaterialesFormato.tonAmbos)}.`
                  : `Hay viajes de ambos materiales en el rango (${paridadTodosMaterialesFormato.viajesAmbos} viaje(s) · ${tons(paridadTodosMaterialesFormato.tonAmbos)} en total).`}
              </Text>
              <TouchableOpacity
                onPress={() => aplicarFiltroAcarreoEnVivo({ tipoMaterial: 'ambos' })}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.primary, fontSize: 10.5, fontWeight: '800' }}>
                  🧱+🪨 Pasar material a Ambos ({tons(paridadTodosMaterialesFormato.tonAmbos)})
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* ↕️ 14-dic-2026, a pedido: Sentido del viaje (Entrada / Salida) solo sobre camiones de acarreo */}
      {sentidosViajeOpciones.length > 1 || (op.soloSentidosViaje ?? []).length > 0 ? (
        <View>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.sentido}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
              ↕️ ACARREO DE CAMIONES: SENTIDO DEL VIAJE ({(op.soloSentidosViaje ?? []).length > 0 ? `${(op.soloSentidosViaje ?? []).length} seleccionado(s)` : 'todos'} · no afecta la maquinaria)
            </Text>
          </WithHelpTip>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla
              on={(op.soloSentidosViaje ?? []).length === 0}
              label="⬛ Todos"
              onPress={() => aplicarFiltroAcarreoEnVivo({ soloSentidosViaje: [] })}
            />
            {sentidosViajeOpciones.map((st) => {
              const on = (op.soloSentidosViaje ?? []).some((x) => x.toLowerCase() === st.nombre.toLowerCase());
              const icono = st.nombre === 'Entrada' ? '⬇️' : st.nombre === 'Salida' ? '⬆️' : '↕️';
              return (
                <Pastilla
                  key={`sent-vj-${st.nombre}`}
                  on={on}
                  label={`${icono} ${st.nombre} (${st.viajes} · ${tons(st.ton)})`}
                  onPress={() => toggleSentidoViaje(st.nombre)}
                />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Fuentes: 3 posiciones */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.fuentes}>
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>QUÉ FUENTES ENTRAN (toca para rotar: suma → sin sumar → oculta)</Text>
      </WithHelpTip>
      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
        {FUENTES_ORDEN.map((k) => {
          const modo = op.fuentes[k];
          const label = `${FUENTES_META[k].icon} ${FUENTES_META[k].label}${modo === 'muestra' ? ' (sin sumar)' : modo === 'oculta' ? ' (oculta)' : ''}`;
          return <Pastilla key={k} on={modo !== 'oculta'} warn={modo === 'muestra'} label={label} onPress={() => setFuente(k)} />;
        })}
      </View>
      {/* 🏗️🚛 22-oct-2026, a pedido: en el PAPEL solo dos columnas, Maquinaria
          (jornadas + horómetros) y Acarreo (viajes + peso). Las 4 pastillas de
          arriba siguen mandando qué entra en cada columna. */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.columnasPorGrupo}>
        <Toggle on={op.columnasPorGrupo} label="🏗️🚛 En el papel: columnas Maquinaria (jornadas + horómetros) y Acarreo (viajes + peso)" ayuda="Apagado, sale una columna por cada fuente, como antes." onPress={() => setOp((p) => ({ ...p, columnasPorGrupo: !p.columnasPorGrupo }))} />
      </WithHelpTip>

      {/* Agrupar */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.agrupar}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', flexWrap: 'wrap' }}>
          <Text style={{ color: colors.muted, fontSize: 11 }}>Agrupar:</Text>
          <Pastilla on={op.agruparPor === 'empresa'} label="🏢 Por empresa" onPress={() => setOp((p) => ({ ...p, agruparPor: 'empresa' }))} />
          <Pastilla on={op.agruparPor === 'maquina'} label="🚜 Por máquina" onPress={() => setOp((p) => ({ ...p, agruparPor: 'maquina' }))} />
          <Pastilla on={op.agruparPor === 'categoria'} label="🏷️ Por categoría" onPress={() => setOp((p) => ({ ...p, agruparPor: 'categoria' }))} />
          <Pastilla on={op.agruparPor === 'frente'} label="⛏️ Por frente" onPress={() => setOp((p) => ({ ...p, agruparPor: 'frente' }))} />
          <Pastilla on={op.agruparPor === 'encargado'} label="👤 Por encargado" onPress={() => setOp((p) => ({ ...p, agruparPor: 'encargado' }))} />
          <Pastilla on={op.agruparPor === 'global'} label="📋 Global" onPress={() => setOp((p) => ({ ...p, agruparPor: 'global' }))} />
        </View>
      </WithHelpTip>

      {/* Totales en vivo */}
      {t ? (
        <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm }}>
          {op.sinPagos ? (
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
              ⏱️ {((t.cantPorFuente.jornadas ?? 0) + (t.cantPorFuente.horometros ?? 0)).toLocaleString('es-VE', { maximumFractionDigits: 1 })} h trabajadas (maquinaria)
            </Text>
          ) : cxcAjusteVivo && cxcAjusteVivo.activas.length > 0 ? (
            <View style={{ gap: 2, marginBottom: 2 }}>
              <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>
                Subtotal operación: {usd(t.total)}{'  ·  '}
                <Text style={{ color: cxcAjusteVivo.modo === 'descontar' ? colors.danger : colors.primary, fontWeight: '800' }}>
                  {cxcAjusteVivo.modo === 'descontar' ? '➖ CxC descontadas' : '➕ CxC sumadas'} ({cxcAjusteVivo.activas.length}): {cxcAjusteVivo.modo === 'descontar' ? '−' : '+'}{usd(cxcAjusteVivo.totalCxc)}
                </Text>
              </Text>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
                💰 {cxcAjusteVivo.modo === 'descontar' ? 'Total neto a pagar: ' : 'Total consolidado + CxC: '}{usd(cxcAjusteVivo.totalFinal)}
              </Text>
            </View>
          ) : (
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>💰 {usd(t.total)}</Text>
          )}
          <Text style={{ color: colors.muted, fontSize: 11.5 }}>
            {op.unificarHorasSinIconos
              ? columnasPapel(opFull).map((col) => {
                  const respaldo = cantColumna(col, t.cantPorFuente, opFull);
                  const montoCol = montoColumna(col, t.porFuente);
                  if (op.sinPagos) {
                    return `${col.icon} ${respaldo || '—'}${col.ref ? ' (no suma)' : ''}`;
                  }
                  const pctC = !col.ref && t.total > 0 ? pctParticipacion(montoCol, t.total) : '';
                  const extraC = [respaldo, pctC].filter(Boolean).join(' · ');
                  return `${col.icon} ${usd(montoCol)}${extraC ? ` (${extraC})` : ''}${col.ref ? ' (no suma)' : ''}`;
                }).join(' · ')
              : FUENTES_ORDEN.filter((k) => op.fuentes[k] !== 'oculta').map((k) => {
                  const respaldo = cantTexto(k, t.cantPorFuente[k]);
                  const sumaF = op.fuentes[k] === 'suma';
                  if (op.sinPagos) {
                    const totHF = (t.cantPorFuente.jornadas ?? 0) + (t.cantPorFuente.horometros ?? 0);
                    const pctH = sumaF && (k === 'jornadas' || k === 'horometros') && totHF > 0
                      ? ` · ${pctParticipacion(t.cantPorFuente[k] ?? 0, totHF)}`
                      : '';
                    return `${FUENTES_META[k].icon} ${respaldo || '—'}${pctH}${op.fuentes[k] === 'muestra' ? ' (no suma)' : ''}`;
                  }
                  const pctF = sumaF && t.total > 0 ? pctParticipacion(t.porFuente[k], t.total) : '';
                  const extraF = [respaldo, pctF].filter(Boolean).join(' · ');
                  return `${FUENTES_META[k].icon} ${usd(t.porFuente[k])}${extraF ? ` (${extraF})` : ''}${op.fuentes[k] === 'muestra' ? ' (no suma)' : ''}`;
                }).join(' · ')}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>{t.maquinas} máquina(s) · {t.empresas} empresa(s) · del {rangoCalculado?.desde} al {rangoCalculado?.hasta}</Text>
          {camionesOcultosInfo ? (
            <View style={{ marginTop: 6, padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.surface }}>
              <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>
                ⚠️ El Acarreo está en $0,00 porque el filtro ({camionesOcultosInfo.motivos.join(', ')}) dejó fuera {camionesOcultosInfo.camiones.length} camión(es) de acarreo.
              </Text>
              <TouchableOpacity
                onPress={restaurarCamionesAcarreo}
                style={{ alignSelf: 'flex-start', marginTop: 4, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
              >
                <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 11 }}>
                  🚛 Incluir los {camionesOcultosInfo.camiones.length} camión(es) de acarreo en este reporte
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {!op.sinPagos && tonEfectivasVivo > 0 ? (
            <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: '800', marginTop: 3 }}>
              ⚖️ Toneladas salidas: {tons(tonEfectivasVivo)} · Costo operativo real: {usd(Math.round((t.total / tonEfectivasVivo) * 100) / 100)} /t
              {ctVivo?.usdPorTon != null ? ` (solo maquinaria: ${usd(ctVivo.usdPorTon)} /t)` : ''}
            </Text>
          ) : null}
          {resumenTurnosVivo && (resumenTurnosVivo.horasTotal > 0 || resumenTurnosVivo.viajesTotal > 0 || resumenTurnosVivo.pesoTotalTon > 0) ? (
            <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 }}>
              {resumenTurnosVivo.horasTotal > 0 ? (
                <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                  🏗️ Maquinaria ({resumenTurnosVivo.maquinasHoras}):{' '}
                  <Text style={{ fontWeight: '600', color: colors.muted }}>
                    ☀️ Día {resumenTurnosVivo.horasDia.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h · 🌙 Noche {resumenTurnosVivo.horasNoche.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h ·{' '}
                  </Text>
                  Total {resumenTurnosVivo.horasTotal.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h
                  {resumenTurnosVivo.promHorasPorDia != null ? ` · 📊 Prom. ${resumenTurnosVivo.promHorasPorDia.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h/día` : ''}
                </Text>
              ) : null}
              {resumenTurnosVivo.viajesTotal > 0 || resumenTurnosVivo.pesoTotalTon > 0 ? (
                <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                  🚛 Acarreo ({resumenTurnosVivo.camionesAcarreo}):{' '}
                  <Text style={{ fontWeight: '600', color: colors.muted }}>
                    {resumenTurnosVivo.viajesTotal > 0 ? `☀️ Día ${resumenTurnosVivo.viajesDia} · 🌙 Noche ${resumenTurnosVivo.viajesNoche} · ` : ''}
                  </Text>
                  {resumenTurnosVivo.viajesTotal > 0 ? `Total ${resumenTurnosVivo.viajesTotal} viaje(s)` : ''}
                  {resumenTurnosVivo.pesoTotalTon > 0 ? `${resumenTurnosVivo.viajesTotal > 0 ? ' · ' : ''}A pagar ${tons(resumenTurnosVivo.pesoTotalTon)}` : ''}
                  {resumenTurnosVivo.promTonPorViaje != null ? ` · 📊 Prom. ${tons(resumenTurnosVivo.promTonPorViaje)}/viaje` : ''}
                </Text>
              ) : null}
              <TouchableOpacity
                onPress={() => setVerDetalleTurnosVivo((v) => !v)}
                style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                  ☀️🌙 {verDetalleTurnosVivo ? 'Ocultar' : 'Ver'} Día / Noche, Costo/Ton y Participación (%) por equipo ({elegidasVivo.length}) {verDetalleTurnosVivo ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>
              {verDetalleTurnosVivo ? (
                <ScrollView style={{ maxHeight: 280, marginTop: 6 }} nestedScrollEnabled>
                  {elegidasVivo.map((f) => {
                    const mt = metricasTurnosFila(f, opFull, ctxTurnosVivo);
                    const esCam = esFilaCamionAcarreo(f);
                    const montoEq = totalFila(f, opFull);
                    const baseTonEq = op.costoOperativoTonSoloMaquinaria ? montoMaquinariaFila(f, opFull) : montoEq;
                    const costoTonEq = !op.sinPagos && tonEfectivasVivo > 0 && (!op.costoOperativoTonSoloMaquinaria || baseTonEq > 0)
                      ? Math.round((baseTonEq / tonEfectivasVivo) * 100) / 100
                      : null;
                    const partEq = op.sinPagos
                      ? pctParticipacion(mt.horasTotal, resumenTurnosVivo.horasTotal)
                      : pctParticipacion(montoEq, t.total);
                    return (
                      <View
                        key={`tv-${f.id}-${f.frente ?? ''}`}
                        style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 2 }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', flexShrink: 1 }}>
                            {esCam ? '🚛 ' : '🏗️ '}{f.code} · {f.placa || 'SIN PLACA'}{' '}
                            <Text style={{ color: colors.muted, fontWeight: '600', fontSize: 11 }}>· {f.empresa}{f.frente ? ` · ${f.frente}` : ''}</Text>
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>
                            {!op.sinPagos ? `${usd(montoEq)}` : ''}{costoTonEq != null ? ` · ${usd(costoTonEq)} /t` : ''}{partEq !== '—' ? ` · ${partEq}` : ''}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                          {mt.tieneHoras ? (
                            <Text style={{ color: colors.text, fontSize: 11 }}>
                              ☀️ Día: <Text style={{ fontWeight: '700' }}>{mt.tieneDesgloseHoras ? `${mt.horasDia.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—'}</Text>
                              {'  ·  '}🌙 Noche: <Text style={{ fontWeight: '700' }}>{mt.tieneDesgloseHoras ? `${mt.horasNoche.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—'}</Text>
                              {'  ·  '}Total: <Text style={{ fontWeight: '800' }}>{mt.horasTotal.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h</Text>
                            </Text>
                          ) : null}
                          {mt.tieneAcarreo ? (
                            <Text style={{ color: colors.text, fontSize: 11 }}>
                              ☀️ Día: <Text style={{ fontWeight: '700' }}>{mt.tieneDesgloseAcarreo ? (mt.viajesDia > 0 ? `${mt.viajesDia}${mt.pesoDiaTon > 0 ? ` (${tons(mt.pesoDiaTon)})` : ''}` : '—') : '—'}</Text>
                              {'  ·  '}🌙 Noche: <Text style={{ fontWeight: '700' }}>{mt.tieneDesgloseAcarreo ? (mt.viajesNoche > 0 ? `${mt.viajesNoche}${mt.pesoNocheTon > 0 ? ` (${tons(mt.pesoNocheTon)})` : ''}` : '—') : '—'}</Text>
                              {'  ·  '}Total: <Text style={{ fontWeight: '800' }}>{mt.viajesTotal > 0 ? `${mt.viajesTotal} viaje(s)` : ''}{mt.pesoTotalTon > 0 ? `${mt.viajesTotal > 0 ? ' · ' : ''}${tons(mt.pesoTotalTon)}` : ''}</Text>
                            </Text>
                          ) : null}
                          {mt.promedioPrincipal ? (
                            <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                              📊 Prom.: {mt.promedioPrincipal}{mt.promedioSecundario ? ` (${mt.promedioSecundario})` : ''}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 12 }}>Elige el rango y toca 🔄 Calcular.</Text>
      )}

      {/* 🏢 Solo una (o varias) empresas (19-oct-2026, a pedido: «necesito poder
          sacarlo para una sola empresa»). Filtrar SÍ cambia el total: el papel
          sale FILTRADO y, con una sola, el archivo dice CUÁL. */}
      {filas?.length ? (
        <View>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.soloEmpresas}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>🏢 SOLO ESTAS EMPRESAS (vacío = todas)</Text>
          </WithHelpTip>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.soloEmpresas ?? []).length === 0} label="⬛ Todas" onPress={() => setOp((p) => ({ ...p, soloEmpresas: [] }))} />
            {empresasParaPastillas.map((e) => {
              const on = (op.soloEmpresas ?? []).includes(e);
              return (
                <Pastilla key={`emp-${e}`} on={on} label={`${on ? '☑️' : '⬜'} ${e}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.soloEmpresas ?? []);
                    on ? s.delete(e) : s.add(e);
                    return { ...p, soloEmpresas: Array.from(s) };
                  })} />
              );
            })}
          </View>
          {(op.soloEmpresas ?? []).length ? (
            <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>Filtrar SÍ cambia el total: el papel sale FILTRADO y el archivo dice de quién es.</Text>
          ) : null}
          <View style={{ marginTop: 6 }}>
            <WithHelpTip texto={AYUDAS_CONSOLIDADO.incluirCamionesAcarreo}>
              <Toggle
                on={!!op.incluirCamionesAcarreo}
                label="🚛 Incluir todos los camiones de acarreo (aunque sean de otra empresa)"
                ayuda="Úsalo para sacar solo la maquinaria de un cliente (ej. AJJE) junto con todos los camiones que acarrearon en el frente."
                onPress={() => setOp((p) => ({ ...p, incluirCamionesAcarreo: !p.incluirCamionesAcarreo }))}
              />
            </WithHelpTip>
          </View>
        </View>
      ) : null}

      {/* 🧰 14-dic-2026, a pedido: Cuentas por cobrar de servicios / mantenimiento
          directo dentro del Consolidado por empresa. Tildar ☑️ solo incluye en el
          cálculo y PDF; el botón aparte 💵 Marcar cobrada (con confirmación) la pasa
          a 🟢 Cobrada ($0,00) en firme. */}
      {filas && !op.sinPagos ? (
        <View>
          <TouchableOpacity
            onPress={() => setVerCxcPanel((v) => !v)}
            activeOpacity={0.75}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: spacing.xs,
              paddingVertical: 4,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11.5, flexShrink: 1 }}>
              🧰 CUENTAS POR COBRAR (SERVICIOS / MANTENIMIENTO){' '}
              <Text
                style={{
                  color: panelCxcDatos.abiertasVisibles.length > 0 ? '#B45309' : '#15803D',
                  fontWeight: '800',
                  fontSize: 11,
                }}
              >
                {panelCxcDatos.abiertasVisibles.length > 0
                  ? `(${panelCxcDatos.abiertasVisibles.length} pendiente${panelCxcDatos.abiertasVisibles.length === 1 ? '' : 's'} · ${usd(panelCxcDatos.totalSaldoVisibles)})`
                  : '($0,00 · sin cuentas)'}
              </Text>{' '}
              {verCxcPanel ? '▲' : '▼'}
            </Text>
            {cxcAjusteVivo && cxcAjusteVivo.activas.length > 0 ? (
              <View
                style={{
                  backgroundColor: colors.primary,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ color: colors.primaryContrast, fontSize: 10.5, fontWeight: '800' }}>
                  ☑️ {cxcAjusteVivo.activas.length} en PDF ({cxcAjusteVivo.modo === 'descontar' ? '−' : '+'}{usd(cxcAjusteVivo.totalCxc)})
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>

          {verCxcPanel ? (
            <View
              style={{
                marginTop: 4,
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.sm,
                gap: spacing.xs,
              }}
            >
              <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                Tilda (☑️) las cuentas que quieras reflejar en este Consolidado y su PDF (no modifica la base de datos). Usa «💵 Marcar cobrada» solo cuando ya esté pagada/descontada en firme.
              </Text>

          {/* Modo Sumar / Descontar + filtros rápidos (flexWrap para PC y teléfono) */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center', marginTop: 2 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>En el reporte:</Text>
            <Pastilla
              on={(op.modoCxc ?? 'sumar') === 'sumar'}
              label="➕ Sumar al consolidado"
              onPress={() => cambiarModoCxc('sumar')}
            />
            <Pastilla
              on={op.modoCxc === 'descontar'}
              warn={op.modoCxc === 'descontar'}
              label="➖ Descontar del pago"
              onPress={() => cambiarModoCxc('descontar')}
            />
            <Pastilla
              on={cxcVerCobradas}
              label={cxcVerCobradas ? '🟢 Mostrando también cobradas ($0,00)' : '🟠 Solo pendientes / abonadas'}
              onPress={() => setCxcVerCobradas((v) => !v)}
            />
            <Pastilla
              on={cxcIncluirOtros}
              label={cxcIncluirOtros ? '📋 Servicios + otras CxC' : '🔧 Solo servicios'}
              onPress={() => setCxcIncluirOtros((v) => !v)}
            />
          </View>

          {/* Buscador + acciones masivas */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' }}>
            <TextInput
              value={cxcBusca}
              onChangeText={setCxcBusca}
              placeholder="🔎 Buscar cuenta por código, factura, máquina, placa, empresa o servicio…"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              style={{
                flex: 1,
                minWidth: 220,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: 6,
                color: colors.text,
                fontSize: 12,
              }}
            />
            {panelCxcDatos.abiertasVisibles.length > 0 ? (
              <Pastilla
                on={false}
                label={`☑️ Tildar abiertas visibles (${panelCxcDatos.abiertasVisibles.length} · ${usd(panelCxcDatos.totalSaldoVisibles)})`}
                onPress={() => {
                  const s = new Set(cxcSelIds);
                  for (const f of panelCxcDatos.abiertasVisibles) s.add(f.cuentaId);
                  setCxcSelIds(Array.from(s));
                }}
              />
            ) : null}
            {cxcSelIds.length > 0 ? (
              <Pastilla
                on={false}
                warn
                label="⬜ Destildar todas"
                onPress={() => setCxcSelIds([])}
              />
            ) : null}
            {puedeCobrarCxc && panelCxcDatos.abiertasSeleccionadas.length > 0 ? (
              <TouchableOpacity
                disabled={cxcCobrandoBusy}
                onPress={() => marcarCxcComoCobradas(panelCxcDatos.abiertasSeleccionadas)}
                style={{
                  backgroundColor: '#15803D',
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.sm + 2,
                  paddingVertical: 5,
                  opacity: cxcCobrandoBusy ? 0.6 : 1,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>
                  {cxcCobrandoBusy
                    ? 'Registrando…'
                    : `💵 Marcar cobrada(s) (${panelCxcDatos.abiertasSeleccionadas.length} · ${usd(panelCxcDatos.totalSaldoSelVisibles)})`}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Empresas CON cuentas por cobrar */}
          {panelCxcDatos.empresasConCxc.map((grupo) => {
            const abiertasEmp = grupo.filas.filter(
              (f) => (f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005,
            );
            const todasEmpTildadas =
              abiertasEmp.length > 0 && abiertasEmp.every((f) => cxcSelIds.includes(f.cuentaId));
            return (
              <View
                key={`cxc-emp-${grupo.empresa}`}
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12, flexShrink: 1 }}>
                    🏢 {grupo.empresa}{' '}
                    <Text style={{ color: grupo.saldoAbierto > 0.005 ? '#B45309' : '#15803D', fontWeight: '800' }}>
                      · {grupo.saldoAbierto > 0.005 ? `🟠 Por cobrar: ${usd(grupo.saldoAbierto)}` : '🟢 $0,00 (Al día)'}
                    </Text>
                    <Text style={{ color: colors.muted, fontWeight: '600', fontSize: 11 }}>
                      {' '}({grupo.filas.length} cuenta{grupo.filas.length === 1 ? '' : 's'})
                    </Text>
                  </Text>
                  {abiertasEmp.length > 0 ? (
                    <Pastilla
                      on={todasEmpTildadas}
                      label={todasEmpTildadas ? '☑️ Tildadas en PDF' : `⬜ Tildar empresa (${abiertasEmp.length})`}
                      onPress={() => {
                        const s = new Set(cxcSelIds);
                        if (todasEmpTildadas) {
                          for (const f of abiertasEmp) s.delete(f.cuentaId);
                        } else {
                          for (const f of abiertasEmp) s.add(f.cuentaId);
                        }
                        setCxcSelIds(Array.from(s));
                      }}
                    />
                  ) : null}
                </View>

                {grupo.filas.map((f) => {
                  const abierta = (f.estado === 'pendiente' || f.estado === 'abonada') && f.saldo > 0.005;
                  const marcada = abierta && cxcSelIds.includes(f.cuentaId);
                  const badge =
                    f.estado === 'cobrada' || !abierta
                      ? { icon: '🟢', txt: 'COBRADA · $0,00', color: '#15803D' }
                      : f.estado === 'abonada'
                        ? { icon: '🟡', txt: 'ABONADA', color: '#B45309' }
                        : { icon: '🟠', txt: 'PENDIENTE', color: '#C2410C' };
                  return (
                    <View
                      key={`cxc-row-${f.cuentaId}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: spacing.xs,
                        paddingVertical: 6,
                        paddingHorizontal: 6,
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                        backgroundColor: marcada ? colors.surfaceAlt : 'transparent',
                        borderRadius: radius.sm,
                      }}
                    >
                      <TouchableOpacity
                        disabled={!abierta}
                        onPress={() => toggleCxcCuenta(f.cuentaId)}
                        activeOpacity={0.75}
                        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, flex: 1, minWidth: 220 }}
                      >
                        <Text style={{ fontSize: 14, marginTop: 1 }}>
                          {!abierta ? '✅' : marcada ? '☑️' : '⬜'}
                        </Text>
                        <View style={{ flex: 1, gap: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                            {f.ventaCodigo ?? 'Cuenta'}
                            {f.documento && f.documento !== f.ventaCodigo ? ` · ${f.documento}` : ''}
                            {'  '}
                            <Text style={{ color: badge.color, fontSize: 10.5, fontWeight: '800' }}>
                              {badge.icon} {badge.txt}
                            </Text>
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                            🚜 {formatearMaquinasCxc(f)}
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            🔧 {formatearServiciosCxc(f)}
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                            Emitida {dmyCxc(f.fecha)} · Cliente: {f.cliente}
                            {f.abonado > 0 ? ` · Total ${usd(f.monto)} (Abonado ${usd(f.abonado)})` : ''}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                        <Text
                          style={{
                            color: abierta ? colors.text : '#15803D',
                            fontWeight: '900',
                            fontSize: 13.5,
                          }}
                        >
                          {abierta
                            ? `${(op.modoCxc ?? 'sumar') === 'descontar' && marcada ? '−' : marcada ? '+' : ''}${usd(f.saldo)}`
                            : usd(0)}
                        </Text>
                        {puedeCobrarCxc && abierta ? (
                          <TouchableOpacity
                            disabled={cxcCobrandoBusy}
                            onPress={() => marcarCxcComoCobradas([f])}
                            style={{
                              backgroundColor: colors.primary,
                              borderRadius: radius.pill,
                              paddingHorizontal: spacing.sm,
                              paddingVertical: 4,
                              opacity: cxcCobrandoBusy ? 0.6 : 1,
                            }}
                          >
                            <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 11 }}>
                              💵 Marcar cobrada
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}

          {/* Empresas en $0,00 (Sin cuentas por cobrar pendientes) */}
          {panelCxcDatos.empresasEnCero.length > 0 ? (
            <View style={{ marginTop: 2 }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 4 }}>
                EMPRESAS EN $0,00 (SIN CUENTAS POR COBRAR PENDIENTES):
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {panelCxcDatos.empresasEnCero.map((emp) => (
                  <View
                    key={`cxc-cero-${emp}`}
                    style={{
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.pill,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
                      🏢 {emp}: <Text style={{ color: '#15803D', fontWeight: '800' }}>$0,00</Text> (sin cuentas)
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {panelCxcDatos.empresasConCxc.length === 0 && panelCxcDatos.empresasEnCero.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              🟢 $0,00 — Sin cuentas por cobrar pendientes para los filtros actuales.
            </Text>
          ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 🏷️ Solo una (o varias) categorías (20-oct-2026, a pedido: «para solo una
          categoría en específico»). Misma regla: filtrar cambia el total → FILTRADO. */}
      {filas?.length ? (
        <View>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>🏷️ SOLO ESTAS CATEGORÍAS (vacío = todas)</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.soloCategorias ?? []).length === 0} label="⬛ Todas" onPress={() => setOp((p) => ({ ...p, soloCategorias: [] }))} />
            {Array.from(new Set(filas.map((f) => categoriaDe(f)))).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })).map((c) => {
              const on = (op.soloCategorias ?? []).includes(c);
              return (
                <Pastilla key={`cat-${c}`} on={on} label={`${on ? '☑️' : '⬜'} ${c}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.soloCategorias ?? []);
                    on ? s.delete(c) : s.add(c);
                    return { ...p, soloCategorias: Array.from(s) };
                  })} />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ⛏️ Solo uno (o varios) frentes (20-oct-2026, a pedido: «poder seleccionar
          un frente o varios»). Es el frente VIGENTE al final del rango; «Sin
          frente» también se puede marcar. Filtrar cambia el total → FILTRADO. */}
      {filas?.length ? (
        <View>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>⛏️ SOLO ESTOS FRENTES (vacío = todos)</Text>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
            Une automáticamente la maquinaria de Reportes → ⛏️ Frentes con los camiones que acarrearon en 🚛 Viajes.
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.soloFrentes ?? []).length === 0} label="⬛ Todos" onPress={() => setOp((p) => ({ ...p, soloFrentes: [] }))} />
            {frentesParaPastillas.map((fr) => {
              const on = (op.soloFrentes ?? []).includes(fr);
              return (
                <Pastilla key={`fr-${fr}`} on={on} label={`${on ? '☑️' : '⬜'} ${fr}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.soloFrentes ?? []);
                    on ? s.delete(fr) : s.add(fr);
                    return { ...p, soloFrentes: Array.from(s) };
                  })} />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* 🚫 Excluir viajes/toneladas de uno o varios frentes (22-dic-2026, a pedido:
          «separar las toneladas por frente, que no me refleje los viajes arriba y
          abajo»). Conserva toda la maquinaria y descuenta solo el acarreo del frente. */}
      {filas?.length && frentesParaPastillas.length > 0 ? (
        <View>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>🚫 EXCLUIR VIAJES / TONELADAS DE ESTOS FRENTES (vacío = ninguno)</Text>
          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
            Mantiene toda la maquinaria, pero quita del acarreo los viajes y toneladas de los frentes marcados (para no duplicarlos con otro reporte por frente).
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.excluirFrentesAcarreo ?? []).length === 0} label="⬛ Ninguno" onPress={() => setOp((p) => ({ ...p, excluirFrentesAcarreo: [], excluirMaquinariaDeFrentesExcluidos: false }))} />
            {frentesParaPastillas.map((fr) => {
              const on = (op.excluirFrentesAcarreo ?? []).includes(fr);
              return (
                <Pastilla key={`exfr-${fr}`} on={on} warn={on} label={`${on ? '🚫' : '⬜'} ${fr}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.excluirFrentesAcarreo ?? []);
                    on ? s.delete(fr) : s.add(fr);
                    const arr = Array.from(s);
                    return { ...p, excluirFrentesAcarreo: arr, ...(arr.length === 0 ? { excluirMaquinariaDeFrentesExcluidos: false } : {}) };
                  })} />
              );
            })}
          </View>
          {(op.excluirFrentesAcarreo ?? []).length > 0 ? (
            <View style={{ marginTop: 4 }}>
              <Toggle
                on={!!op.excluirMaquinariaDeFrentesExcluidos}
                label="🏗️ Excluir también la maquinaria asignada a ese(os) frente(s)"
                ayuda="Apagado: mantiene TODA la maquinaria (solo descuenta los viajes y toneladas del frente marcado). Encendido: quita también las máquinas asignadas a ese frente para no duplicarlas si ya sacaste el reporte por frente aparte."
                onPress={() => setOp((p) => ({ ...p, excluirMaquinariaDeFrentesExcluidos: !p.excluirMaquinariaDeFrentesExcluidos }))}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {/* 👤 Solo uno (o varios) encargados (22-oct-2026, a pedido: «poder agrupar o
          sacarlo por encargado»). Filtrar cambia el total → FILTRADO. */}
      {filas?.length ? (
        <View>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>👤 SOLO ESTOS ENCARGADOS (vacío = todos)</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.soloEncargados ?? []).length === 0} label="⬛ Todos" onPress={() => setOp((p) => ({ ...p, soloEncargados: [] }))} />
            {Array.from(new Set(filas.map((f) => encargadoDe(f)))).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })).map((enc) => {
              const on = (op.soloEncargados ?? []).includes(enc);
              return (
                <Pastilla key={`enc-${enc}`} on={on} label={`${on ? '☑️' : '⬜'} ${enc}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.soloEncargados ?? []);
                    on ? s.delete(enc) : s.add(enc);
                    return { ...p, soloEncargados: Array.from(s) };
                  })} />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* ⚙️ Solo uno (o varios) estados: Operativa, En espera, Inoperativa / Parada, Inactiva. Filtrar cambia el total → FILTRADO. */}
      {filas?.length ? (
        <View>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>⚙️ SOLO ESTOS ESTADOS (vacío = todos)</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={(op.soloEstados ?? []).length === 0} label="⬛ Todos" onPress={() => setOp((p) => ({ ...p, soloEstados: [] }))} />
            {Array.from(new Set(filas.map((f) => String(f.estado ?? 'Operativa')))).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })).map((est) => {
              const on = (op.soloEstados ?? []).includes(est);
              return (
                <Pastilla key={`est-${est}`} on={on} label={`${on ? '☑️' : '⬜'} ${est}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.soloEstados ?? []);
                    on ? s.delete(est) : s.add(est);
                    return { ...p, soloEstados: Array.from(s) };
                  })} />
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Quitar máquinas */}
      {filas?.length ? (
        <View>
          <TouchableOpacity onPress={() => setVerMaquinas((v) => !v)}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>
              🚜 Elegir máquinas {maqSel.size ? `(solo ${maqSel.size} — FILTRADO)` : `(todas · ${filasBaseSelector.length})`} {verMaquinas ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>
          {marcadasOcultasPorFiltro.length > 0 ? (
            <View style={{ marginTop: 4, padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.surfaceAlt }}>
              <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '700' }}>
                ⚠️ {marcadasOcultasPorFiltro.length} máquina(s) marcada(s) no aparecen en el reporte porque otro filtro de arriba (empresa, categoría, encargado, estado o frente) las está excluyendo.
              </Text>
              {((op.soloEmpresas ?? []).length > 0 || (op.soloCategorias ?? []).length > 0 || (op.soloEncargados ?? []).length > 0 || (op.soloEstados ?? []).length > 0) ? (
                <TouchableOpacity
                  onPress={() => setOp((p) => ({ ...p, soloEmpresas: [], soloCategorias: [], soloEncargados: [], soloEstados: [] }))}
                  style={{ alignSelf: 'flex-start', marginTop: 4, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                >
                  <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 11 }}>
                    🔓 Quitar filtros de arriba para mostrar todas mis máquinas marcadas
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {verMaquinas ? (
            <View style={{ marginTop: spacing.xs }}>
              {((op.soloFrentes ?? []).length > 0 || (op.soloEmpresas ?? []).length > 0) ? (
                <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 4 }}>
                  ⛏️ Mostrando los {filasBaseSelector.length} equipo(s) de los filtros activos (empresa / frente). Puedes marcar todos y desmarcar solo las máquinas que quieras excluir (asegúrate de dejar marcados los 🚛 camiones si quieres acarreo).
                </Text>
              ) : null}
              <TextInput value={buscaMaq} onChangeText={setBuscaMaq} placeholder="🔎 Buscar por código, placa o empresa…" placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }} autoCorrect={false} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 6 }}>
                {maquinasLista.length > 0 ? (
                  <Pastilla
                    on={false}
                    label={`☑️ Marcar visibles (${maquinasLista.length})`}
                    onPress={() => setOp((p) => {
                      const s = new Set(p.soloMaquinas ?? []);
                      for (const x of maquinasLista) s.add(x.id);
                      return { ...p, soloMaquinas: Array.from(s) };
                    })}
                  />
                ) : null}
                {camionesSelectorIds.length > 0 ? (
                  <Pastilla
                    on={false}
                    label={`🚛 + Camiones (${camionesSelectorIds.length})`}
                    onPress={() => setOp((p) => {
                      const s = new Set(p.soloMaquinas ?? []);
                      for (const id of camionesSelectorIds) s.add(id);
                      return { ...p, soloMaquinas: Array.from(s) };
                    })}
                  />
                ) : null}
                {maqSel.size ? (
                  <Pastilla on={false} warn label="✕ Limpiar (volver a todas)" onPress={() => setOp((p) => ({ ...p, soloMaquinas: [] }))} />
                ) : null}
              </View>
              <ScrollView style={{ maxHeight: 240, marginTop: spacing.xs }} nestedScrollEnabled>
                {maquinasLista.map((f) => {
                  const on = maqSel.has(f.id);
                  const esCam = esFilaCamionAcarreo(f);
                  return (
                    <TouchableOpacity key={f.id} onPress={() => setOp((p) => { const s = new Set(p.soloMaquinas ?? []); on ? s.delete(f.id) : s.add(f.id); return { ...p, soloMaquinas: Array.from(s) }; })}
                      style={{ flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: colors.border, alignItems: 'center' }}>
                      <Text style={{ width: 24, fontSize: 13 }}>{on ? '☑️' : '⬜'}</Text>
                      <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
                        {esCam ? '🚛 ' : '🏗️ '}{f.code} · {f.placa || 'SIN PLACA'} <Text style={{ color: colors.muted }}>· {f.empresa}{f.estado ? ` · ${f.estado}` : ''}</Text>
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <Text style={{ color: colors.muted, fontSize: 10 }}>Marcar máquinas SÍ cambia el total: el papel sale FILTRADO.</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Qué sale en el papel */}
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.xs }}>🖨️ QUÉ SALE EN EL PAPEL</Text>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.resumen}>
        <Toggle on={op.resumen} label="📊 Resumen ejecutivo (todo el bloque)" onPress={() => setOp((p) => ({ ...p, resumen: !p.resumen }))} />
      </WithHelpTip>
      {op.resumen ? (
        <View style={{ paddingLeft: spacing.md }}>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.tarjetasFuente}>
            <Toggle on={op.tarjetasFuente} label="Tarjetas por fuente (con su Participación Porcentual %)" onPress={() => setOp((p) => ({ ...p, tarjetasFuente: !p.tarjetasFuente }))} />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.cuadroEmpresas}>
            <Toggle
              on={op.cuadroEmpresas && !op.sinEmpresas}
              label="🏢 Cuánto se le paga a cada empresa (con Horas, Toneladas, Costo/Ton, fila TOTAL y Participación %)"
              onPress={() => setOp((p) => ({ ...p, cuadroEmpresas: !p.cuadroEmpresas }))}
            />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.cuadroResumenFrentes}>
            <Toggle
              on={!!op.cuadroResumenFrentes}
              label="⛏️ Resumen por frente (arriba del todo, con fila TOTAL y participación %)"
              ayuda="Agrega arriba del todo un cuadro ejecutivo con Frente, Máquinas, Horas, Toneladas, Monto ($), Costo/Ton ($/t) y Participación Porcentual (%)."
              onPress={() => setOp((p) => ({ ...p, cuadroResumenFrentes: !p.cuadroResumenFrentes }))}
            />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.top5}>
            <Toggle on={op.top5} label="🏆 Las 5 máquinas más costosas" onPress={() => setOp((p) => ({ ...p, top5: !p.top5 }))} />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.solapes}>
            <Toggle on={op.solapes} label="⚠️ Cobran por dos fuentes a la vez" onPress={() => setOp((p) => ({ ...p, solapes: !p.solapes }))} />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.comparacion}>
            <Toggle on={op.comparacion} label="📊 Comparación con el período anterior" onPress={() => setOp((p) => ({ ...p, comparacion: !p.comparacion }))} />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.promedioDia}>
            <Toggle on={op.promedioDia} label="📅 Promedio por día" onPress={() => setOp((p) => ({ ...p, promedioDia: !p.promedioDia }))} />
          </WithHelpTip>
          {/* ⚖️🕐 21-oct-2026, a pedido del jefe: maquinaria ÷ toneladas del acarreo
              (global y frente por frente) y el costo de la hora facturada. */}
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.costoTonelada}>
            <Toggle on={op.costoTonelada} label="⚖️ Costo maquinaria por tonelada (y por frente)" onPress={() => setOp((p) => ({ ...p, costoTonelada: !p.costoTonelada }))} />
          </WithHelpTip>
          {/* ⚖️ 22-oct-2026, a pedido: la maquinaria de cada frente ÷ TODO el acarreo del rango. */}
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.costoTonAcarreoTotal}>
            <Toggle on={op.costoTonAcarreoTotal} label="⚖️ Costo por tonelada sobre TODO el acarreo (maquinaria de cada frente ÷ toneladas del rango)" onPress={() => setOp((p) => ({ ...p, costoTonAcarreoTotal: !p.costoTonAcarreoTotal }))} />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.horaPromedio}>
            <Toggle on={op.horaPromedio} label="🕐 Hora promedio de maquinaria" onPress={() => setOp((p) => ({ ...p, horaPromedio: !p.horaPromedio }))} />
          </WithHelpTip>
          {/* Ocultar tarjetas una por una (como el resumen de frentes) */}
          <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>Ocultar tarjetas sueltas:</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 2 }}>
            {TARJETAS_EDITABLES.map((tj) => {
              const oculta = (edicion.ocultos ?? []).includes(tj.k);
              return <Pastilla key={tj.k} on={oculta} warn label={`🚫 ${tj.label}`} onPress={() => setEdicion((e) => ({ ...e, ocultos: oculta ? (e.ocultos ?? []).filter((x) => x !== tj.k) : [...(e.ocultos ?? []), tj.k] }))} />;
            })}
          </View>
          {/* Tarjetas propias (ej. «menos anticipo: −$2.000») */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, alignItems: 'center' }}>
            <TextInput value={propiaTitulo} onChangeText={setPropiaTitulo} placeholder="Tarjeta propia: título…" placeholderTextColor={colors.muted}
              style={{ flex: 1, minWidth: 150, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs, color: colors.text, fontSize: 12 }} />
            <TextInput value={propiaValor} onChangeText={setPropiaValor} placeholder="Valor…" placeholderTextColor={colors.muted}
              style={{ minWidth: 100, width: 110, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs, color: colors.text, fontSize: 12 }} />
            <TouchableOpacity disabled={!propiaTitulo.trim() || !propiaValor.trim()} onPress={() => {
              const nueva: TarjetaPropia = { titulo: propiaTitulo.trim(), valor: propiaValor.trim() };
              setEdicion((e) => ({ ...e, propias: [...(e.propias ?? []), nueva] }));
              setPropiaTitulo(''); setPropiaValor('');
            }} style={{ backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, opacity: propiaTitulo.trim() && propiaValor.trim() ? 1 : 0.5 }}>
              <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>➕</Text>
            </TouchableOpacity>
          </View>
          {(edicion.propias ?? []).map((pp, i) => (
            <View key={`pp-${i}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>➕ {pp.titulo}: {pp.valor} <Text style={{ fontStyle: 'italic' }}>(a mano, solo este papel)</Text></Text>
              <TouchableOpacity onPress={() => setEdicion((e) => ({ ...e, propias: (e.propias ?? []).filter((_, j) => j !== i) }))}>
                <Text style={{ color: colors.danger, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.soloResumenEjecutivo}>
        <Toggle
          on={!!op.soloResumenEjecutivo}
          label="📋 Solo resumen ejecutivo (ocultar detalle de máquinas/frentes)"
          ayuda="Imprime únicamente el encabezado, el Resumen Ejecutivo y los cuadros resumen superiores activos, omitiendo los desgloses largos máquina por máquina de abajo."
          onPress={() => setOp((p) => ({
            ...p,
            soloResumenEjecutivo: !p.soloResumenEjecutivo,
            ...(!p.soloResumenEjecutivo && !p.resumen ? { resumen: true } : {}),
          }))}
        />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.cuadroCostoResumen}>
        <Toggle
          on={!!op.cuadroCostoResumen && !op.sinPagos}
          label="💵 Cuadro resumen de costo (Maquinaria % · Acarreo % · Total a Pagar · $/ton)"
          ayuda="Agrega en el PDF y en el Excel oficial el cuadrito ejecutivo de 4 filas con Costo Operativo Maquinaria (%), Costo acarreo (%), Total a Pagar (100,00%) y costo $/ton."
          onPress={() => setOp((p) => ({ ...p, cuadroCostoResumen: !p.cuadroCostoResumen }))}
        />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.costoOperativoTon}>
        <Toggle
          on={!op.sinCostoOperativoTon}
          label="⚖️ Costo Operativo Toneladas ($/t por equipo, fila total y tarjeta real /t)"
          ayuda="Divide el subtotal de cada equipo y el total operativo entre las toneladas salidas del sitio/rango."
          onPress={() => setOp((p) => ({ ...p, sinCostoOperativoTon: !p.sinCostoOperativoTon }))}
        />
      </WithHelpTip>
      {!op.sinCostoOperativoTon && !op.sinPagos ? (
        <View style={{ paddingLeft: spacing.md }}>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.costoOperativoTonSoloMaquinaria}>
            <Toggle
              on={!!op.costoOperativoTonSoloMaquinaria}
              label="🚜 Solo maquinaria en Costo Operativo Toneladas (sin prorratear acarreo de camiones en $/t)"
              ayuda="Calcula $/t en filas, subtotales, total general, empresas y frentes usando solo el costo de maquinaria, manteniendo intactos el Acarreo y el Total del reporte."
              onPress={() => setOp((p) => ({ ...p, costoOperativoTonSoloMaquinaria: !p.costoOperativoTonSoloMaquinaria }))}
            />
          </WithHelpTip>
        </View>
      ) : null}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.participacionPorcentual}>
        <Toggle
          on={!op.sinParticipacionPorcentual}
          label="📊 Participación Porcentual (%) en empresas, cuadros y detalle por equipo"
          ayuda="Muestra qué porcentaje representa cada empresa, cuadro, día y equipo sobre el 100,00% total."
          onPress={() => setOp((p) => ({ ...p, sinParticipacionPorcentual: !p.sinParticipacionPorcentual }))}
        />
      </WithHelpTip>
      {/* ☀️🌙📊 14-dic-2026, a pedido: desglose Día / Noche + Total de ambos + Promedio por equipo en el Consolidado */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.desgloseTurnosGrupo}>
        <Toggle
          on={!!(op.desgloseTurnos || op.promedioEquipo)}
          label="☀️🌙📊 Desglose Día / Noche, Total trabajado y Promedio por equipo"
          ayuda="Muestra cuánto trabajó de Día, cuánto de Noche, la suma de ambos y el promedio por equipo (Ton/viaje en camiones; horas/día o turno y Ton/h en maquinaria)."
          onPress={() => setOp((p) => {
            const prender = !(p.desgloseTurnos || p.promedioEquipo);
            return { ...p, desgloseTurnos: prender, promedioEquipo: prender };
          })}
        />
      </WithHelpTip>
      {(op.desgloseTurnos || op.promedioEquipo) ? (
        <View style={{ paddingLeft: spacing.md }}>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.desgloseTurnos}>
            <Toggle
              on={!!op.desgloseTurnos}
              label="☀️🌙 Columnas ☀️ Día, 🌙 Noche y Total Día+Noche (y resumen en cabeceras)"
              onPress={() => setOp((p) => ({ ...p, desgloseTurnos: !p.desgloseTurnos }))}
            />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.promedioEquipo}>
            <Toggle
              on={!!op.promedioEquipo}
              label="📊 Columna de Promedio por equipo (Prom. por viaje en Ton / Prom. horas)"
              onPress={() => setOp((p) => ({ ...p, promedioEquipo: !p.promedioEquipo }))}
            />
          </WithHelpTip>
        </View>
      ) : null}
      {/* 📅📈 21-oct-2026, a pedido: «que tenga una tabla operativa diaria con un
          desglose del estilo del de viajes de camiones, y la gráfica también».
          El día por día usa los mismos motores con el rango de un solo día, y
          respeta la decisión 🤖 del rango (si no, no sumaría el mismo total). */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.tablaDiaria}>
        <Toggle on={op.tablaDiaria} label="📅 Tabla operativa diaria (día por día, fuente por fuente)" onPress={() => setOp((p) => ({ ...p, tablaDiaria: !p.tablaDiaria }))} />
      </WithHelpTip>
      {op.tablaDiaria ? (
        <View style={{ paddingLeft: spacing.md }}>
          <Toggle on={!op.sinDiaSemana} label="Día de la semana" onPress={() => setOp((p) => ({ ...p, sinDiaSemana: !p.sinDiaSemana }))} />
          <Toggle on={!op.sinMaquinasDia} label="🚜 Máquinas que facturaron ese día" onPress={() => setOp((p) => ({ ...p, sinMaquinasDia: !p.sinMaquinasDia }))} />
          <Toggle on={!op.sinToneladasDia} label="⚖️ Toneladas del acarreo ese día" onPress={() => setOp((p) => ({ ...p, sinToneladasDia: !p.sinToneladasDia }))} />
          <Toggle on={!op.sinCostoTonDia} label="$/t del día" onPress={() => setOp((p) => ({ ...p, sinCostoTonDia: !p.sinCostoTonDia }))} />
        </View>
      ) : null}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.graficoDiario}>
        <Toggle on={op.graficoDiario} label="📈 Gráfico del día por día (barras = lo facturado, línea = toneladas)" ayuda={`Con más de ${MAX_DIAS_GRAFICO_CONSOLIDADO} días no sale: serían barras ilegibles.`} onPress={() => setOp((p) => ({ ...p, graficoDiario: !p.graficoDiario }))} />
      </WithHelpTip>
      {/* 🤖 21-oct-2026, decisión del jefe: en ESTE papel, jornada y horómetro son
          uno u otro por máquina — manda el horómetro. Apagarlo vuelve a sumar los
          dos (y lo dice el nombre del archivo, porque cambia la plata). */}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.seleccionAutomatica}>
        <Toggle on={op.seleccionAutomatica} label="🤖 Selección automática (⚖️ el peso manda en el camión; ⚙️ el horómetro sobre la jornada)" onPress={() => setOp((p) => ({ ...p, seleccionAutomatica: !p.seleccionAutomatica }))} />
      </WithHelpTip>
      {/* 🚛⚖️🕐 22-oct-2026, a pedido: «que si quiero que esos camiones que tienen
          peso los quiero en jornada o peso, pueda seleccionar todos o uno por
          uno». Solo con la selección automática y el peso sumando (si no, nada
          se descarta y no hay qué elegir). */}
      {op.seleccionAutomatica && op.fuentes.peso === 'suma' && camionesPeso.length ? (
        <View style={{ paddingLeft: spacing.md }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
            🚛 CAMIONES CON PESO: ¿POR PESO O POR JORNADA? ({porJornadaSel.size ? `${porJornadaSel.size} por jornada` : 'todos por peso'})
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            <Pastilla on={porJornadaSel.size === 0} label="⚖️ Todos por peso" onPress={() => setOp((p) => ({ ...p, camionesPorJornada: [] }))} />
            <Pastilla on={porJornadaSel.size === camionesPeso.length} label="🕐 Todos por jornada" onPress={() => setOp((p) => ({ ...p, camionesPorJornada: camionesPeso.map((f) => f.id) }))} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 }}>
            {camionesPeso.map((f) => {
              const jor = porJornadaSel.has(f.id);
              return (
                <Pastilla key={`cpj-${f.id}`} on={jor} label={`${jor ? '🕐' : '⚖️'} ${f.code}${f.placa ? ` · ${f.placa}` : ''}`} onPress={() =>
                  setOp((p) => {
                    const s = new Set(p.camionesPorJornada ?? []);
                    jor ? s.delete(f.id) : s.add(f.id);
                    return { ...p, camionesPorJornada: Array.from(s) };
                  })} />
              );
            })}
          </View>
          <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>
            Toca un camión para pasarlo entre ⚖️ peso y 🕐 jornada. Por jornada: su peso y sus viajes no se suman. Cambia la plata: el nombre del archivo lo dice.
          </Text>
        </View>
      ) : null}
      {/* 🤖 21-oct-2026, a pedido: «que tome lo del horómetro pero que no me salga
          esa información si no quiero» — apaga el cuadro «Mandó el horómetro» y la
          cola de «fuera del cuadro: … sin toneladas». La regla sigue aplicando. */}
      {op.seleccionAutomatica ? (
        <WithHelpTip texto={AYUDAS_CONSOLIDADO.desgloseAutomatico}>
          <Toggle on={op.desgloseAutomatico} label="🧾 El desglose de lo descartado (cuadro «Mandó el horómetro» y «sin toneladas»)" onPress={() => setOp((p) => ({ ...p, desgloseAutomatico: !p.desgloseAutomatico }))} />
        </WithHelpTip>
      ) : null}
      {/* ⚠️🔁 22-oct-2026, a pedido («ese cambio tiene sentido y debería ser
          así, correcto?»): un día sin horómetro no se nota — la jornada de
          TODO el rango se descarta por la regla uno-u-otro, y ese día
          específico queda en $0 por los dos lados. Avisa (⚠️, nace prendido)
          y, si se quiere, lo rellena solo con la jornada de ESE día (🔁, nace
          apagado — la corrección de la casa sigue siendo 🔁 Cambio de
          horómetro, a mano y con motivo). */}
      {op.seleccionAutomatica ? (
        <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.xs, gap: 4 }}>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.avisoHuecosHorometro}>
            <Toggle
              on={op.avisoHuecosHorometro}
              label="⚠️ Avisar días sin horómetro que la jornada sí cubriría"
              ayuda="Detecta los días completos sin horómetro en los que sí hubo jornada."
              onPress={() => setOp((p) => ({ ...p, avisoHuecosHorometro: !p.avisoHuecosHorometro }))}
            />
          </WithHelpTip>
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.rellenoAutomaticoDia}>
            <Toggle
              on={op.rellenoAutomaticoDia}
              label="🔁 Rellenar esos días automáticamente con su jornada"
              ayuda="Rellena únicamente los días completos que NO tuvieron horómetro. Si el día ya tuvo horómetro, manda el horómetro y no se mezcla con jornada."
              onPress={() => setOp((p) => ({ ...p, rellenoAutomaticoDia: !p.rellenoAutomaticoDia }))}
            />
          </WithHelpTip>
          {op.rellenoAutomaticoDia ? (
            <WithHelpTip texto={AYUDAS_CONSOLIDADO.rellenoPorTurnoSuelto}>
              <Toggle
                on={!!op.rellenoPorTurnoSuelto}
                label="☀️🌙 También rellenar turnos sueltos (Día/Noche) dentro del mismo día"
                ayuda="Apagado por defecto: solo si lo enciendes rellena un turno sin horómetro cuando el otro turno del mismo día sí tuvo horómetro."
                onPress={() => setOp((p) => ({ ...p, rellenoPorTurnoSuelto: !p.rellenoPorTurnoSuelto }))}
              />
            </WithHelpTip>
          ) : null}
        </View>
      ) : null}
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.sinCantidades}>
        <Toggle on={!op.sinCantidades} label="📏 Lo que respalda cada monto (horas, viajes, toneladas)" onPress={() => setOp((p) => ({ ...p, sinCantidades: !p.sinCantidades }))} />
      </WithHelpTip>
      <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.xs, gap: 4 }}>
        <WithHelpTip texto={AYUDAS_CONSOLIDADO.incluirResumenToneladas}>
          <Toggle
            on={!!op.incluirResumenToneladas}
            label="🪨 Incluir resumen de toneladas (sin mostrar camiones)"
            ayuda={op.incluirResumenToneladas
              ? 'Encendido: muestra Total Toneladas y desglose por Empresa/Material en pantalla, PDF y Excel sin listar camiones ni placas.'
              : 'Apagado (así arranca siempre): no consulta ni incluye toneladas en pantalla, PDF ni Excel.'}
            onPress={() => setOp((p) => {
              const next = !p.incluirResumenToneladas;
              return {
                ...p,
                incluirResumenToneladas: next,
                ...(next ? { resumenToneladasMaterial: (p.tipoMaterial ?? 'escombros') as TipoMaterialConsolidado } : {}),
              };
            })}
          />
        </WithHelpTip>
        {op.incluirResumenToneladas ? (
          <WithHelpTip texto={AYUDAS_CONSOLIDADO.resumenToneladasMaterial}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: spacing.xs, paddingBottom: 4 }}>
            {([
              { key: 'ambos', label: 'AMBOS' },
              { key: 'escombros', label: 'ESCOMBROS' },
              { key: 'triturado', label: 'TRITURADO' },
            ] as { key: TipoMaterialConsolidado; label: string }[]).map((opt) => {
              const active = (op.resumenToneladasMaterial ?? 'ambos') === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => setOp((p) => ({ ...p, resumenToneladasMaterial: opt.key }))}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: active ? colors.brand : colors.border,
                    backgroundColor: active ? colors.brand : colors.surface,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={{ color: active ? colors.brandContrast : colors.text, fontSize: 12, fontWeight: '800' }}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
            </View>
          </WithHelpTip>
        ) : null}
        {op.incluirResumenToneladas && resumenTonBusy ? (
          <Text style={{ color: colors.muted, fontSize: 11, paddingHorizontal: spacing.xs }}>Cargando resumen de toneladas…</Text>
        ) : null}
        {op.incluirResumenToneladas && !resumenTonBusy && resumenTonSinCamiones ? (
          <View style={{ paddingHorizontal: spacing.xs, paddingBottom: 4, gap: 3 }}>
            {resumenTonSinCamiones.error ? (
              <Text style={{ color: '#B91C1C', fontSize: 11.5, fontWeight: '700' }}>
                ⚠️ No se pudieron cargar las toneladas: {resumenTonSinCamiones.error}
              </Text>
            ) : resumenTonSinCamiones.totalToneladas <= 0 ? (
              <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                Sin viajes pesados registrados en este rango para el filtro de material seleccionado.
              </Text>
            ) : (
              <>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  🪨 Total: {resumenTonSinCamiones.totalToneladas.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t ({resumenTonSinCamiones.viajesPesados} viaje(s) pesado(s) · sin listar camiones)
                </Text>
                {resumenTonSinCamiones.porEmpresa.map((e) => (
                  <Text key={e.empresa} style={{ color: colors.muted, fontSize: 11.5 }}>
                    • {e.empresa}: {e.toneladas.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                  </Text>
                ))}
                {resumenTonSinCamiones.porMaterial.map((m) => (
                  <Text key={m.material} style={{ color: colors.muted, fontSize: 11.5 }}>
                    ▪ {m.material}: {m.toneladas.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                  </Text>
                ))}
              </>
            )}
          </View>
        ) : null}
      </View>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.unificarHorasSinIconos}>
        <Toggle
          on={!!op.unificarHorasSinIconos}
          label="⏱️ Quitar logos de horómetro y jornada (⚙️ / 🕐) y mostrar solo la sumatoria de horas"
          ayuda="Oculta los íconos ⚙️ y 🕐 en todo el reporte y unifica las horas de maquinaria en un solo total (ej. 12,8 h en vez de 🕐 6 h · ⚙️ 6,8 h)."
          onPress={() => setOp((p) => ({ ...p, unificarHorasSinIconos: !p.unificarHorasSinIconos }))}
        />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.placaSerial}>
        <Toggle on={!op.sinPlaca} label="🔢 Placa / serial" onPress={() => setOp((p) => ({ ...p, sinPlaca: !p.sinPlaca }))} />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.marcaModelo}>
        <Toggle on={!op.sinMarcaModelo} label="🏷️ Marca y modelo (nace apagada)" onPress={() => setOp((p) => ({ ...p, sinMarcaModelo: !p.sinMarcaModelo }))} />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.nombresEmpresa}>
        <Toggle on={!op.sinEmpresas} label="🏢 Nombres de empresa" ayuda="Apagado, no salen por ninguna parte (ni el cuadro por empresa)." onPress={() => setOp((p) => ({ ...p, sinEmpresas: !p.sinEmpresas }))} />
      </WithHelpTip>
      <WithHelpTip texto={AYUDAS_CONSOLIDADO.sinPagos}>
        <Toggle on={op.sinPagos} label="⏱️ Quitar columna de pagos (solo imprimir información de horas)" ayuda="Oculta los montos en dinero y deja visible solo las horas trabajadas y cantidades." onPress={() => setOp((p) => ({ ...p, sinPagos: !p.sinPagos }))} />
      </WithHelpTip>

      {/* ✏️ Quitar o cambiar el título del documento */}
      <View style={{ marginTop: spacing.xs, padding: spacing.sm, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>✏️ TÍTULO DEL DOCUMENTO</Text>
        <WithHelpTip texto={AYUDAS_CONSOLIDADO.sinTitulo}>
          <Toggle on={!!op.sinTitulo} label="🚫 Ocultar título (sin título en el encabezado)" onPress={() => setOp((p) => ({ ...p, sinTitulo: !p.sinTitulo }))} />
        </WithHelpTip>
        {!op.sinTitulo ? (
          <View style={{ marginTop: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 10.5 }}>Título personalizado (vacío = título por defecto):</Text>
            <TextInput
              value={op.tituloDoc ?? ''}
              onChangeText={(txt) => setOp((p) => ({ ...p, tituloDoc: txt }))}
              placeholder={op.sinPagos ? 'Reporte de horas trabajadas de maquinaria' : 'Reporte consolidado de pagos'}
              placeholderTextColor={colors.muted}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.xs, color: colors.text, fontSize: 12, marginTop: 2 }}
            />
          </View>
        ) : null}
      </View>

      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.xs }}>🏷️ QUÉ LOGOS LLEVA EL MEMBRETE</Text>
      {LOGOS.map(([k, label]) => <Toggle key={`lg-${k}`} on={logos[k]} label={label} onPress={() => setLogos((p) => ({ ...p, [k]: !p[k] }))} />)}

      {camionesOcultosInfo ? (
        <View style={{ padding: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.surfaceAlt }}>
          <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800' }}>
            ⚠️ Cuidado: el Acarreo saldrá en $0,00 porque un filtro ({camionesOcultosInfo.motivos.join(', ')}) dejó fuera {camionesOcultosInfo.camiones.length} camión(es) de acarreo.
          </Text>
          <TouchableOpacity
            onPress={restaurarCamionesAcarreo}
            style={{ alignSelf: 'flex-start', marginTop: 4, backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
          >
            <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 11 }}>
              🚛 Incluir los {camionesOcultosInfo.camiones.length} camión(es) de acarreo antes de generar el PDF
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <TouchableOpacity disabled={!filas || pdfBusy} onPress={generarPdf}
        style={{ backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: !filas || pdfBusy ? 0.5 : 1, marginTop: spacing.xs }}>
        <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 13 }}>{pdfBusy ? 'Generando…' : '🖨️ Generar PDF del consolidado'}</Text>
      </TouchableOpacity>
      <TouchableOpacity disabled={!filas || excelBusy} onPress={exportarExcel}
        style={{ backgroundColor: '#217346', borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: !filas || excelBusy ? 0.5 : 1, marginTop: spacing.xs }}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{excelBusy ? 'Generando Excel…' : `📥 Exportar Excel (formato oficial)${op.rellenoAutomaticoDia ? ' · con relleno jornada' : ''}`}</Text>
      </TouchableOpacity>
      <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>
        El Excel usa el rango calculado y respeta el check de relleno automático con jornada. Máximo 62 días.
      </Text>
      <Text style={{ color: colors.muted, fontSize: 10 }}>
        Solo lee: no cambia precios, cierres ni viajes. Lo oculto no deja rastro en el papel; el nombre del archivo sí dice lo cambiado.
      </Text>
    </View>
  );
}
