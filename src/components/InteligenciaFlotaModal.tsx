// ============================================================================
// 📊 INTELIGENCIA DE FLOTA: EXPEDIENTE POR EQUIPO Y COMPARATIVO DE MARCAS
// ============================================================================
// Vista ejecutiva y generador PDF para Gerencia (Cheli) y Administración:
//  1. 🔍 Historial Total por Máquina o Vehículo (con Placa y Serial):
//     Une Mano de Obra (Servicios y Por Pagar) + Repuestos (Requerimientos y
//     Compras Directas) + Cambios de Filtros y Servicios de Taller, sin sumar
//     doble cuando un Servicio o Requerimiento tiene su Cuenta por Pagar.
//  2. ⚖️ Comparativo de Marcas y Modelos (ej. Payloader XCMG vs Lovol):
//     Compara unidades en flota, gasto total, gasto promedio por máquina,
//     cantidad de fallas, cambios de filtro, horas trabajadas y costo por hora.
// ============================================================================
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView } from 'react-native';
import { Screen, Card, SectionTitle, Loading, EmptyState } from './ui';
import { Toggle } from './CubicajeTab';
import { supabase, selectAllRows } from '../lib/supabase';
import { useTheme } from '../theme/ThemeContext';
import { useToast } from './ToastProvider';
import { spacing, radius } from '../theme';
import { useBcvRate } from '../lib/bcv';
import { caracasParts } from '../lib/jornada';
import { pdfDocument, exportPdf } from '../lib/pdf';
import { LOGOS_POR_DEFECTO, type LogosReporte } from '../lib/cubicaje';
import type {
  Company,
  Cuenta,
  CuentaAbono,
  DirectPurchase,
  InventoryRequirement,
  Machinery,
  ServicioRecord,
  Supplier,
  Vehicle,
} from '../types/database';
import {
  coincideBusquedaMaquinaria,
  coincideBusquedaVehiculo,
  etiquetaMaquinariaConPlaca,
  etiquetaVehiculoConPlaca,
} from '../lib/serviciosManoObra';
import {
  armarPdfComparativoMarcas,
  armarPdfExpedienteUnidad,
  calcularHorasPorMaquina,
  consolidarEventosFlota,
  construirComparativoMarcasFlota,
  construirExpedienteUnidad,
  EXTRA_CSS_FLOTA_PDF,
  fmtBsFlota,
  fmtFechaFlota,
  fmtUsdFlota,
  LecturaHorasMin,
  OPCIONES_PDF_COMPARATIVO_DEFECTO,
  OPCIONES_PDF_EXPEDIENTE_DEFECTO,
  OpcionesPdfComparativoMarcas,
  OpcionesPdfExpediente,
  PreventivoMin,
  TallerOrdenMin,
} from '../lib/inteligenciaFlota';

const LOGOS_LISTA: [keyof LogosReporte, string][] = [
  ['bcv', '🏛️ Banco Central de Venezuela (BCV)'],
  ['sos', '🌴 SOS La Guaira'],
  ['golden', '✨ Golden Touch'],
  ['renace', '🇻🇪 Plan Venezuela Renace'],
  ['jhenzaen', '🏢 Jhenzaen 2.012 C.A'],
];

export function InteligenciaFlotaModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const { rate: tasaBcv } = useBcvRate();
  const hoyISO = caracasParts(new Date()).iso;

  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [machinery, setMachinery] = useState<Machinery[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [servicios, setServicios] = useState<ServicioRecord[]>([]);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [abonos, setAbonos] = useState<CuentaAbono[]>([]);
  const [requirements, setRequirements] = useState<InventoryRequirement[]>([]);
  const [directPurchases, setDirectPurchases] = useState<DirectPurchase[]>([]);
  const [tallerOrdenes, setTallerOrdenes] = useState<TallerOrdenMin[]>([]);
  const [preventivos, setPreventivos] = useState<PreventivoMin[]>([]);
  const [lecturasHoras, setLecturasHoras] = useState<LecturaHorasMin[]>([]);

  const [vista, setVista] = useState<'equipo' | 'marcas'>('equipo');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');

  // Vista 1: Unidad
  const [tipoUnidad, setTipoUnidad] = useState<'maquinaria' | 'vehiculo'>('maquinaria');
  const [busqUnidad, setBusqUnidad] = useState('');
  const [selEquipoId, setSelEquipoId] = useState<string | null>(null);
  const [verTodasUnidades, setVerTodasUnidades] = useState(false);
  const [pdfEqOpen, setPdfEqOpen] = useState(false);
  const [opPdfEq, setOpPdfEq] = useState<OpcionesPdfExpediente>(OPCIONES_PDF_EXPEDIENTE_DEFECTO);

  // Vista 2: Comparativo de Marcas
  const [familiaSel, setFamiliaSel] = useState<string>('PAYLOADER');
  const [companySel, setCompanySel] = useState<string>('');
  const [soloConGasto, setSoloConGasto] = useState(false);
  const [marcaExpandida, setMarcaExpandida] = useState<string | null>(null);
  const [pdfMarcasOpen, setPdfMarcasOpen] = useState(false);
  const [opPdfMarcas, setOpPdfMarcas] = useState<OpcionesPdfComparativoMarcas>(OPCIONES_PDF_COMPARATIVO_DEFECTO);

  // Membrete común
  const [logos, setLogos] = useState<LogosReporte>(LOGOS_POR_DEFECTO);
  const [verMarcaTexto, setVerMarcaTexto] = useState(false);
  const [verFechaEmision, setVerFechaEmision] = useState(true);
  const [generandoPdf, setGenerandoPdf] = useState(false);

  const cargarTodo = async () => {
    setCargando(true);
    setErrorCarga(null);
    try {
      const [
        maqRes,
        vehRes,
        supRes,
        compRes,
        srvRes,
        ctaRes,
        abRes,
        reqRes,
        cdRes,
        talRes,
        partRes,
        prevRes,
        horRes,
      ] = await Promise.all([
        selectAllRows('machinery', '*'),
        selectAllRows('vehicles', '*'),
        selectAllRows('suppliers', 'id, name'),
        selectAllRows('companies', 'id, name'),
        selectAllRows('servicios', '*'),
        selectAllRows('cuentas', '*'),
        selectAllRows('cuenta_abonos', 'id, cuenta_id, monto, fecha'),
        selectAllRows('inventory_requirements', '*'),
        selectAllRows('direct_purchases', '*'),
        supabase
          .from('machinery_service_orders')
          .select('id, machinery_id, service_date, origen, technician, provider, intervenciones, problem, work_done, notes')
          .order('service_date', { ascending: false })
          .limit(3000),
        supabase
          .from('machinery_service_parts')
          .select('order_id, quantity, description, estado')
          .limit(5000),
        supabase
          .from('machinery_preventive_services')
          .select('id, machinery_id, fecha_servicio, notas, realizado_por_nombre, anulado')
          .order('fecha_servicio', { ascending: false })
          .limit(3000),
        supabase
          .from('lecturas_horometro_trabajo')
          .select('machinery_id, round_date, horas, valida')
          .eq('valida', true)
          .limit(10000),
      ]);

      const partsPorOrden = new Map<string, Array<{ quantity?: number | null; description: string; estado?: string | null }>>();
      if (Array.isArray(partRes.data)) {
        for (const p of partRes.data as any[]) {
          if (!p?.order_id) continue;
          const arr = partsPorOrden.get(p.order_id) ?? [];
          arr.push({ quantity: p.quantity, description: p.description || '', estado: p.estado });
          partsPorOrden.set(p.order_id, arr);
        }
      }

      const ordenesConPartes: TallerOrdenMin[] = Array.isArray(talRes.data)
        ? (talRes.data as any[]).map((o) => ({
            ...o,
            parts: partsPorOrden.get(o.id) ?? [],
          }))
        : [];

      setMachinery(maqRes as Machinery[]);
      setVehicles(vehRes as Vehicle[]);
      setSuppliers(supRes as Supplier[]);
      setCompanies(compRes as Company[]);
      setServicios(srvRes as ServicioRecord[]);
      setCuentas(ctaRes as Cuenta[]);
      setAbonos(abRes as CuentaAbono[]);
      setRequirements(reqRes as InventoryRequirement[]);
      setDirectPurchases(cdRes as DirectPurchase[]);
      setTallerOrdenes(ordenesConPartes);
      setPreventivos(Array.isArray(prevRes.data) ? (prevRes.data as PreventivoMin[]) : []);
      setLecturasHoras(Array.isArray(horRes.data) ? (horRes.data as LecturaHorasMin[]) : []);
    } catch (e: any) {
      const msg = e?.message || String(e);
      setErrorCarga(msg);
      toast.error(`No se pudieron cargar todos los datos de flota: ${msg}`);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (visible) cargarTodo();
  }, [visible]);

  const abonosPorCuenta = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of abonos) {
      m.set(a.cuenta_id, Math.round(((m.get(a.cuenta_id) || 0) + (Number(a.monto) || 0)) * 100) / 100);
    }
    return m;
  }, [abonos]);

  const eventosConsolidados = useMemo(
    () =>
      consolidarEventosFlota(
        {
          machinery,
          vehicles,
          suppliers,
          servicios,
          cuentas,
          abonosPorCuenta,
          requirements,
          directPurchases,
          tallerOrdenes,
          preventivos,
        },
        { desde: desde.trim() || null, hasta: hasta.trim() || null },
      ),
    [
      machinery,
      vehicles,
      suppliers,
      servicios,
      cuentas,
      abonosPorCuenta,
      requirements,
      directPurchases,
      tallerOrdenes,
      preventivos,
      desde,
      hasta,
    ],
  );

  const horasPorMaquina = useMemo(
    () => calcularHorasPorMaquina(lecturasHoras, { desde: desde.trim() || null, hasta: hasta.trim() || null }),
    [lecturasHoras, desde, hasta],
  );

  const gastoRapidoPorEquipo = useMemo(() => {
    const m = new Map<string, { usd: number; count: number }>();
    for (const ev of eventosConsolidados) {
      const id = ev.machineryId || ev.vehicleId;
      if (!id) continue;
      const cur = m.get(id) ?? { usd: 0, count: 0 };
      cur.usd = Math.round((cur.usd + ev.montoUsd) * 100) / 100;
      cur.count += 1;
      m.set(id, cur);
    }
    return m;
  }, [eventosConsolidados]);

  // Autoseleccionar la primera unidad con gasto (p. ej. Payloader 0889 / 1422) si aún no hay selección
  useEffect(() => {
    if (selEquipoId) return;
    if (tipoUnidad === 'maquinaria' && machinery.length > 0) {
      const conGasto = [...machinery].sort(
        (a, b) => (gastoRapidoPorEquipo.get(b.id)?.usd ?? 0) - (gastoRapidoPorEquipo.get(a.id)?.usd ?? 0),
      );
      if (conGasto[0]) setSelEquipoId(conGasto[0].id);
    } else if (tipoUnidad === 'vehiculo' && vehicles.length > 0) {
      setSelEquipoId(vehicles[0].id);
    }
  }, [machinery, vehicles, tipoUnidad, gastoRapidoPorEquipo, selEquipoId]);

  const unidadesFiltradas = useMemo(() => {
    if (tipoUnidad === 'maquinaria') {
      const base = busqUnidad.trim()
        ? machinery.filter((m) => coincideBusquedaMaquinaria(m, busqUnidad))
        : machinery;
      return [...base].sort(
        (a, b) =>
          (gastoRapidoPorEquipo.get(b.id)?.usd ?? 0) - (gastoRapidoPorEquipo.get(a.id)?.usd ?? 0) ||
          (gastoRapidoPorEquipo.get(b.id)?.count ?? 0) - (gastoRapidoPorEquipo.get(a.id)?.count ?? 0) ||
          a.code.localeCompare(b.code, 'es'),
      );
    }
    const baseV = busqUnidad.trim()
      ? vehicles.filter((v) => coincideBusquedaVehiculo(v, busqUnidad))
      : vehicles;
    return [...baseV].sort(
      (a, b) =>
        (gastoRapidoPorEquipo.get(b.id)?.usd ?? 0) - (gastoRapidoPorEquipo.get(a.id)?.usd ?? 0) ||
        String(a.name || a.plate).localeCompare(String(b.name || b.plate), 'es'),
    );
  }, [tipoUnidad, machinery, vehicles, busqUnidad, gastoRapidoPorEquipo]);

  const expedienteActual = useMemo(() => {
    if (!selEquipoId) return null;
    if (tipoUnidad === 'maquinaria') {
      const m = machinery.find((x) => x.id === selEquipoId);
      if (!m) return null;
      return construirExpedienteUnidad({ tipo: 'maquinaria', maquina: m }, eventosConsolidados, horasPorMaquina);
    }
    const v = vehicles.find((x) => x.id === selEquipoId);
    if (!v) return null;
    return construirExpedienteUnidad({ tipo: 'vehiculo', vehiculo: v }, eventosConsolidados, horasPorMaquina);
  }, [selEquipoId, tipoUnidad, machinery, vehicles, eventosConsolidados, horasPorMaquina]);

  const comparativoMarcas = useMemo(
    () =>
      construirComparativoMarcasFlota(machinery, eventosConsolidados, horasPorMaquina, {
        familia: familiaSel,
        companyId: companySel || null,
        soloMarcasConGasto: soloConGasto,
      }),
    [machinery, eventosConsolidados, horasPorMaquina, familiaSel, companySel, soloConGasto],
  );

  // Si la familia por defecto ('PAYLOADER') no existiera en un entorno vacío, pasar a TODAS
  useEffect(() => {
    if (
      familiaSel !== 'TODAS' &&
      comparativoMarcas.familiasDisponibles.length > 0 &&
      !comparativoMarcas.familiasDisponibles.includes(familiaSel)
    ) {
      setFamiliaSel('TODAS');
    }
  }, [comparativoMarcas.familiasDisponibles, familiaSel]);

  const descargarPdfExpediente = async () => {
    if (!expedienteActual) return;
    setGenerandoPdf(true);
    try {
      const r = armarPdfExpedienteUnidad({
        expediente: expedienteActual,
        op: opPdfEq,
        hoyISO,
        desde: desde.trim() || null,
        hasta: hasta.trim() || null,
        tasaBcv,
      });
      const html = pdfDocument({
        title: r.titulo,
        subtitle: r.subtitulo,
        body: r.cuerpo,
        extraCss: EXTRA_CSS_FLOTA_PDF,
        logos,
        marcaTexto: verMarcaTexto,
        verEmitida: verFechaEmision,
      });
      await exportPdf(html, r.nombreArchivo);
    } catch (e: any) {
      toast.error(`No se pudo generar el PDF: ${e?.message || e}`);
    } finally {
      setGenerandoPdf(false);
    }
  };

  const descargarPdfMarcas = async () => {
    setGenerandoPdf(true);
    try {
      const r = armarPdfComparativoMarcas({
        filas: comparativoMarcas.filas,
        familiaLabel: familiaSel === 'TODAS' ? 'TODA LA FLOTA' : familiaSel,
        op: opPdfMarcas,
        hoyISO,
        desde: desde.trim() || null,
        hasta: hasta.trim() || null,
        tasaBcv,
      });
      const html = pdfDocument({
        title: r.titulo,
        subtitle: r.subtitulo,
        body: r.cuerpo,
        extraCss: EXTRA_CSS_FLOTA_PDF,
        logos,
        marcaTexto: verMarcaTexto,
        verEmitida: verFechaEmision,
      });
      await exportPdf(html, r.nombreArchivo);
    } catch (e: any) {
      toast.error(`No se pudo generar el PDF comparativo: ${e?.message || e}`);
    } finally {
      setGenerandoPdf(false);
    }
  };

  if (!visible) return null;

  const inputSt = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    color: colors.text,
    fontSize: 12.5,
  } as const;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <Screen>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: spacing.xs }}>
          <SectionTitle>📊 Historial por Máquina y Comparativo de Marcas</SectionTitle>
          <TouchableOpacity
            onPress={onClose}
            style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}
          >
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>✕ Cerrar</Text>
          </TouchableOpacity>
        </View>

        {/* Pestañas superiores grandes (cómodas en PC y teléfono) */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
          <TouchableOpacity
            onPress={() => setVista('equipo')}
            style={{
              flex: 1,
              minWidth: 190,
              backgroundColor: vista === 'equipo' ? colors.brand : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: vista === 'equipo' ? colors.brand : colors.border,
              borderRadius: radius.md,
              paddingVertical: 10,
              paddingHorizontal: 12,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: vista === 'equipo' ? colors.brandContrast : colors.text, fontWeight: '900', fontSize: 13 }}>
              🔍 1. Qué se le ha hecho a un Equipo
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setVista('marcas')}
            style={{
              flex: 1,
              minWidth: 190,
              backgroundColor: vista === 'marcas' ? colors.brand : colors.surfaceAlt,
              borderWidth: 1,
              borderColor: vista === 'marcas' ? colors.brand : colors.border,
              borderRadius: radius.md,
              paddingVertical: 10,
              paddingHorizontal: 12,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: vista === 'marcas' ? colors.brandContrast : colors.text, fontWeight: '900', fontSize: 13 }}>
              ⚖️ 2. Comparativo por Marca (ej. XCMG vs Lovol)
            </Text>
          </TouchableOpacity>
        </View>

        {cargando ? (
          <Loading />
        ) : errorCarga ? (
          <Card>
            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 13 }}>Error al cargar datos: {errorCarga}</Text>
            <TouchableOpacity
              onPress={cargarTodo}
              style={{ marginTop: 8, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 8, alignItems: 'center' }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>🔄 Reintentar</Text>
            </TouchableOpacity>
          </Card>
        ) : (
          <ScrollView keyboardShouldPersistTaps="handled">
            {/* Filtro común de rango de fechas */}
            <Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '800' }}>📅 Rango (opcional):</Text>
                <TextInput
                  value={desde}
                  onChangeText={setDesde}
                  placeholder="Desde AAAA-MM-DD"
                  placeholderTextColor={colors.muted}
                  style={[inputSt, { minWidth: 135, flex: 1 }]}
                />
                <TextInput
                  value={hasta}
                  onChangeText={setHasta}
                  placeholder="Hasta AAAA-MM-DD"
                  placeholderTextColor={colors.muted}
                  style={[inputSt, { minWidth: 135, flex: 1 }]}
                />
                {desde || hasta ? (
                  <TouchableOpacity
                    onPress={() => {
                      setDesde('');
                      setHasta('');
                    }}
                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>Limpiar fechas</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>

            {vista === 'equipo' ? (
              <>
                {/* Selector de unidad con buscador y Placa */}
                <Card>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    {[
                      { k: 'maquinaria' as const, lbl: `🚜 Maquinaria y Camiones (${machinery.length})` },
                      { k: 'vehiculo' as const, lbl: `🚗 Carros y Motos (${vehicles.length})` },
                    ].map((t) => {
                      const on = tipoUnidad === t.k;
                      return (
                        <TouchableOpacity
                          key={t.k}
                          onPress={() => {
                            setTipoUnidad(t.k);
                            setSelEquipoId(null);
                            setBusqUnidad('');
                          }}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.accent : colors.border,
                            backgroundColor: on ? colors.accent : colors.surfaceAlt,
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          <Text style={{ color: on ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{t.lbl}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TextInput
                    value={busqUnidad}
                    onChangeText={setBusqUnidad}
                    placeholder="🔎 Buscar unidad por código (ej. Payloader), placa, serial (ej. 0889 / 1422) o marca…"
                    placeholderTextColor={colors.muted}
                    style={[inputSt, { marginBottom: 8 }]}
                  />

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {(verTodasUnidades || busqUnidad.trim() ? unidadesFiltradas.slice(0, 50) : unidadesFiltradas.slice(0, 12)).map((u: any) => {
                      const on = selEquipoId === u.id;
                      const infoG = gastoRapidoPorEquipo.get(u.id);
                      const lbl =
                        tipoUnidad === 'maquinaria' ? etiquetaMaquinariaConPlaca(u) : etiquetaVehiculoConPlaca(u);
                      return (
                        <TouchableOpacity
                          key={u.id}
                          onPress={() => setSelEquipoId(u.id)}
                          style={{
                            borderRadius: radius.md,
                            borderWidth: 1.5,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            maxWidth: '100%',
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }} numberOfLines={1}>
                            {lbl}
                          </Text>
                          <Text style={{ color: on ? colors.brandContrast : infoG?.usd ? colors.brandText : colors.muted, fontSize: 10.5, fontWeight: '700' }}>
                            {infoG ? `${fmtUsdFlota(infoG.usd)} · ${infoG.count} evento(s)` : 'Sin registros aún'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {!busqUnidad.trim() && unidadesFiltradas.length > 12 ? (
                    <TouchableOpacity onPress={() => setVerTodasUnidades((v) => !v)} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
                      <Text style={{ color: colors.brand, fontWeight: '800', fontSize: 12 }}>
                        {verTodasUnidades ? '▲ Mostrar menos equipos' : `▼ Ver más equipos (${unidadesFiltradas.length} en total)`}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </Card>

                {expedienteActual ? (
                  <>
                    {/* Cabecera y botón PDF del equipo */}
                    <Card>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <View style={{ flex: 1, minWidth: 200 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15 }}>
                            🚜 {expedienteActual.equipoLabel}
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                            Marca: {expedienteActual.marca} {expedienteActual.modelo ? `· Modelo: ${expedienteActual.modelo}` : ''}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => setPdfEqOpen((v) => !v)}
                          style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 }}
                        >
                          <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 12.5 }}>
                            📄 {pdfEqOpen ? 'Ocultar opciones PDF' : 'Descargar PDF de este Equipo'}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {pdfEqOpen ? (
                        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>Configurar PDF de este equipo</Text>
                          <TextInput
                            value={opPdfEq.titulo ?? ''}
                            onChangeText={(t) => setOpPdfEq((p) => ({ ...p, titulo: t }))}
                            placeholder="Título opcional (por defecto: Expediente de inversión y mantenimiento por equipo)"
                            placeholderTextColor={colors.muted}
                            style={[inputSt, { marginVertical: 4 }]}
                          />
                          <Toggle on={opPdfEq.verManoObraRepuestos} label="👷 Separar Mano de Obra vs. Repuestos" onPress={() => setOpPdfEq((p) => ({ ...p, verManoObraRepuestos: !p.verManoObraRepuestos }))} />
                          <Toggle on={opPdfEq.verSistemas} label="🔧 Mostrar resumen por Sistema (Motor, Caja, Cajetín…)" onPress={() => setOpPdfEq((p) => ({ ...p, verSistemas: !p.verSistemas }))} />
                          <Toggle on={opPdfEq.verCronologia} label="📋 Mostrar historial detallado de trabajos y facturas" onPress={() => setOpPdfEq((p) => ({ ...p, verCronologia: !p.verCronologia }))} />
                          <Toggle on={opPdfEq.verEstadoPago} label="💳 Mostrar estado de pago en Tesorería" onPress={() => setOpPdfEq((p) => ({ ...p, verEstadoPago: !p.verEstadoPago }))} />
                          <Toggle on={opPdfEq.verHorasCosto} label="⏱️ Mostrar horas trabajadas y costo por hora ($/h)" onPress={() => setOpPdfEq((p) => ({ ...p, verHorasCosto: !p.verHorasCosto }))} />
                          <Toggle on={opPdfEq.verBs} label="💱 Mostrar equivalente en Bolívares (BCV)" onPress={() => setOpPdfEq((p) => ({ ...p, verBs: !p.verBs }))} />
                          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4 }}>🏷️ Logos del membrete:</Text>
                          {LOGOS_LISTA.map(([k, lbl]) => (
                            <Toggle key={k} on={logos[k]} label={lbl} onPress={() => setLogos((p) => ({ ...p, [k]: !p[k] }))} />
                          ))}
                          <Toggle on={verMarcaTexto} label="📝 Marca institucional en texto" onPress={() => setVerMarcaTexto((v) => !v)} />
                          <Toggle on={verFechaEmision} label="📅 Mostrar fecha y hora de emisión" onPress={() => setVerFechaEmision((v) => !v)} />
                          <TouchableOpacity
                            onPress={descargarPdfExpediente}
                            disabled={generandoPdf}
                            style={{ marginTop: 6, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', opacity: generandoPdf ? 0.6 : 1 }}
                          >
                            <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13.5 }}>
                              {generandoPdf ? '⏳ Generando PDF…' : '📥 Generar y Descargar PDF'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </Card>

                    {/* Tarjetas KPI del equipo */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.sm }}>
                      {[
                        {
                          lbl: '💰 TOTAL INVERTIDO',
                          val: fmtUsdFlota(expedienteActual.totalInvertidoUsd),
                          sub: tasaBcv ? `≈ ${fmtBsFlota(expedienteActual.totalInvertidoUsd * tasaBcv)}` : 'Acumulado USD',
                        },
                        {
                          lbl: '👷 MANO DE OBRA / MECÁNICOS',
                          val: fmtUsdFlota(expedienteActual.manoObraUsd),
                          sub: `Pagado: ${fmtUsdFlota(expedienteActual.pagadoUsd)}`,
                        },
                        {
                          lbl: '🔩 REPUESTOS / INSUMOS',
                          val: fmtUsdFlota(expedienteActual.repuestosUsd),
                          sub: `Por pagar: ${fmtUsdFlota(expedienteActual.pendienteUsd)}`,
                        },
                        {
                          lbl: '🛢️ CAMBIOS DE FILTRO / ACEITE',
                          val: `${expedienteActual.cambiosFiltroAceiteCount} vez/veces`,
                          sub: `${expedienteActual.fallasCorrectivasCount} reparación(es) correctiva(s)`,
                        },
                        ...(expedienteActual.horasTrabajadas > 0
                          ? [
                              {
                                lbl: '⏱️ HORAS Y COSTO / HORA',
                                val: `${expedienteActual.horasTrabajadas} h`,
                                sub: expedienteActual.costoPorHoraUsd != null ? `${fmtUsdFlota(expedienteActual.costoPorHoraUsd)} por hora` : '—',
                              },
                            ]
                          : []),
                      ].map((k) => (
                        <View
                          key={k.lbl}
                          style={{
                            flex: 1,
                            minWidth: 150,
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderTopWidth: 3,
                            borderTopColor: colors.brand,
                            borderRadius: radius.md,
                            padding: spacing.sm,
                          }}
                        >
                          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>{k.lbl}</Text>
                          <Text style={{ color: colors.brandText, fontSize: 17, fontWeight: '900', marginTop: 2 }}>{k.val}</Text>
                          <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>{k.sub}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Resumen por sistema intervenido */}
                    {expedienteActual.porSistema.length > 0 ? (
                      <Card>
                        <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5, marginBottom: 6 }}>
                          🔧 ¿En qué partes se ha gastado más en este equipo?
                        </Text>
                        {expedienteActual.porSistema.map((s) => (
                          <View
                            key={s.sistema}
                            style={{
                              flexDirection: 'row',
                              flexWrap: 'wrap',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              paddingVertical: 6,
                              borderBottomWidth: 1,
                              borderBottomColor: colors.border,
                              gap: 6,
                            }}
                          >
                            <View style={{ flex: 1, minWidth: 160 }}>
                              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                                {s.sistema} ({s.eventosCount})
                              </Text>
                              <Text style={{ color: colors.muted, fontSize: 11 }}>
                                👷 Mano de obra: {fmtUsdFlota(s.manoObraUsd)} · 🔩 Repuestos: {fmtUsdFlota(s.repuestosUsd)}
                              </Text>
                            </View>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 14 }}>
                              {fmtUsdFlota(s.totalUsd)}
                            </Text>
                          </View>
                        ))}
                      </Card>
                    ) : null}

                    {/* Historial detallado */}
                    <Card>
                      <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5, marginBottom: 6 }}>
                        📋 Cronología completa de intervenciones ({expedienteActual.eventos.length})
                      </Text>
                      {expedienteActual.eventos.length === 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          Este equipo aún no registra gastos ni servicios técnicos en el período consultado.
                        </Text>
                      ) : (
                        expedienteActual.eventos.map((ev) => (
                          <View
                            key={ev.id}
                            style={{
                              paddingVertical: 8,
                              borderBottomWidth: 1,
                              borderBottomColor: colors.border,
                              gap: 2,
                            }}
                          >
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                                📅 {fmtFechaFlota(ev.fecha)} · {ev.sistema} ({ev.tipoGasto === 'repuesto' ? '🔩 Repuesto' : '👷 Mano de Obra'})
                              </Text>
                              <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5 }}>
                                {ev.montoUsd > 0 ? fmtUsdFlota(ev.montoUsd) : 'Taller ($0)'}
                              </Text>
                            </View>
                            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                              🏭 {ev.proveedor} · Doc: {ev.codigo}
                              {ev.estadoPago === 'pagada'
                                ? ' · ✅ Pagado'
                                : ev.estadoPago === 'abonada'
                                  ? ` · 🟠 Abonado (${fmtUsdFlota(ev.pagadoUsd)})`
                                  : ev.estadoPago === 'pendiente'
                                    ? ' · 🕓 Pendiente en Por Pagar'
                                    : ''}
                            </Text>
                            <Text style={{ color: colors.text, fontSize: 12, marginTop: 1 }}>{ev.descripcion}</Text>
                          </View>
                        ))
                      )}
                    </Card>
                  </>
                ) : (
                  <EmptyState title="Elige una unidad" subtitle="Selecciona arriba una máquina o vehículo para ver todo su historial." />
                )}
              </>
            ) : (
              /* ── VISTA 2: COMPARATIVO DE MARCAS Y EQUIPOS (CHELI) ── */
              <>
                <Card>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5, marginBottom: 6 }}>
                    🚜 1. Elige el tipo de maquinaria a comparar (ej. PAYLOADER: XCMG vs Lovol)
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {['TODAS', ...comparativoMarcas.familiasDisponibles].map((fam) => {
                      const act = familiaSel === fam;
                      return (
                        <TouchableOpacity
                          key={fam}
                          onPress={() => setFamiliaSel(fam)}
                          style={{
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: act ? colors.brand : colors.border,
                            backgroundColor: act ? colors.brand : colors.surfaceAlt,
                            paddingHorizontal: 11,
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{ color: act ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                            {fam === 'TODAS' ? '🌐 Toda la flota' : fam}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <TouchableOpacity onPress={() => setSoloConGasto((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 15 }}>{soloConGasto ? '☑️' : '⬜'}</Text>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Mostrar solo marcas con gastos o fallas</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setPdfMarcasOpen((v) => !v)}
                      style={{ backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 }}
                    >
                      <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 12.5 }}>
                        📄 {pdfMarcasOpen ? 'Ocultar opciones PDF' : 'Descargar PDF Comparativo'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {pdfMarcasOpen ? (
                    <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>Configurar PDF Comparativo de Marcas</Text>
                      <TextInput
                        value={opPdfMarcas.titulo ?? ''}
                        onChangeText={(t) => setOpPdfMarcas((p) => ({ ...p, titulo: t }))}
                        placeholder={`Título opcional (por defecto: Comparativo gerencial por marca (${familiaSel}))`}
                        placeholderTextColor={colors.muted}
                        style={[inputSt, { marginVertical: 4 }]}
                      />
                      <Toggle on={opPdfMarcas.verManoObraRepuestos} label="👷 Separar columnas de Mano de Obra vs. Repuestos" onPress={() => setOpPdfMarcas((p) => ({ ...p, verManoObraRepuestos: !p.verManoObraRepuestos }))} />
                      <Toggle on={opPdfMarcas.verHorasCosto} label="⏱️ Mostrar Horas Trabajadas y Costo por Hora ($/h)" onPress={() => setOpPdfMarcas((p) => ({ ...p, verHorasCosto: !p.verHorasCosto }))} />
                      <Toggle on={opPdfMarcas.verSistemaCritico} label="⚠️ Mostrar Sistema donde más falla cada marca" onPress={() => setOpPdfMarcas((p) => ({ ...p, verSistemaCritico: !p.verSistemaCritico }))} />
                      <Toggle on={opPdfMarcas.verDetalleUnidades} label="🚜 Incluir desglose individual de cada unidad por marca" onPress={() => setOpPdfMarcas((p) => ({ ...p, verDetalleUnidades: !p.verDetalleUnidades }))} />
                      <Toggle on={opPdfMarcas.verBs} label="💱 Mostrar equivalente en Bolívares (BCV)" onPress={() => setOpPdfMarcas((p) => ({ ...p, verBs: !p.verBs }))} />
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4 }}>🏷️ Logos del membrete:</Text>
                      {LOGOS_LISTA.map(([k, lbl]) => (
                        <Toggle key={k} on={logos[k]} label={lbl} onPress={() => setLogos((p) => ({ ...p, [k]: !p[k] }))} />
                      ))}
                      <Toggle on={verMarcaTexto} label="📝 Marca institucional en texto" onPress={() => setVerMarcaTexto((v) => !v)} />
                      <Toggle on={verFechaEmision} label="📅 Mostrar fecha y hora de emisión" onPress={() => setVerFechaEmision((v) => !v)} />
                      <TouchableOpacity
                        onPress={descargarPdfMarcas}
                        disabled={generandoPdf}
                        style={{ marginTop: 6, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', opacity: generandoPdf ? 0.6 : 1 }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13.5 }}>
                          {generandoPdf ? '⏳ Generando PDF…' : '📥 Generar y Descargar PDF Comparativo'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </Card>

                {comparativoMarcas.filas.length === 0 ? (
                  <EmptyState title="Sin equipos en esta categoría" subtitle="Prueba cambiando el tipo de maquinaria o desmarcando el filtro." />
                ) : (
                  comparativoMarcas.filas.map((f) => {
                    const abierta = marcaExpandida === f.marca;
                    return (
                      <Card key={f.marca}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <View style={{ flex: 1, minWidth: 180 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 16 }}>
                              🏷️ {f.marca}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 12 }}>
                              Modelos: {f.modelosTexto} · Flota: {f.unidadesFlota} equipo(s) ({f.unidadesConGasto} con intervenciones)
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>GASTO PROMEDIO / EQUIPO</Text>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 17 }}>
                              {fmtUsdFlota(f.gastoPromedioPorUnidadUsd)}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }}>Total marca: {fmtUsdFlota(f.totalInvertidoUsd)}</Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                          <Text style={{ color: colors.text, fontSize: 12 }}>
                            👷 Mano Obra: <Text style={{ fontWeight: '800' }}>{fmtUsdFlota(f.manoObraUsd)}</Text>
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 12 }}>
                            🔩 Repuestos: <Text style={{ fontWeight: '800' }}>{fmtUsdFlota(f.repuestosUsd)}</Text>
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 12 }}>
                            🔧 Fallas: <Text style={{ fontWeight: '800' }}>{f.fallasCorrectivasCount}</Text> ({f.fallasPromedioPorUnidad}/eq)
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 12 }}>
                            🛢️ Cambios filtro: <Text style={{ fontWeight: '800' }}>{f.cambiosFiltroAceiteCount}</Text>
                          </Text>
                          {f.horasTrabajadas > 0 ? (
                            <Text style={{ color: colors.text, fontSize: 12 }}>
                              ⏱️ Horas: <Text style={{ fontWeight: '800' }}>{f.horasTrabajadas} h</Text>
                              {f.costoPorHoraUsd != null ? ` (${fmtUsdFlota(f.costoPorHoraUsd)}/h)` : ''}
                            </Text>
                          ) : null}
                        </View>

                        {f.sistemaMasCritico ? (
                          <Text style={{ color: colors.warningSoftText, fontSize: 11.5, fontWeight: '700', marginTop: 5 }}>
                            ⚠️ Mayor gasto en: {f.sistemaMasCritico.sistema} ({fmtUsdFlota(f.sistemaMasCritico.totalUsd)} en {f.sistemaMasCritico.eventosCount} evento(s))
                          </Text>
                        ) : null}

                        <TouchableOpacity
                          onPress={() => setMarcaExpandida(abierta ? null : f.marca)}
                          style={{ marginTop: 8, alignSelf: 'flex-start' }}
                        >
                          <Text style={{ color: colors.brand, fontWeight: '800', fontSize: 12 }}>
                            {abierta ? '▲ Ocultar unidades de esta marca' : `▼ Ver las ${f.unidadesFlota} unidad(es) de ${f.marca} (toca una para abrir su historial)`}
                          </Text>
                        </TouchableOpacity>

                        {abierta ? (
                          <View style={{ marginTop: 8, gap: 6 }}>
                            {f.unidades.map((u) => (
                              <TouchableOpacity
                                key={u.machineryId}
                                onPress={() => {
                                  setTipoUnidad('maquinaria');
                                  setSelEquipoId(u.machineryId);
                                  setVista('equipo');
                                }}
                                style={{
                                  backgroundColor: colors.surfaceAlt,
                                  borderWidth: 1,
                                  borderColor: colors.border,
                                  borderRadius: radius.sm,
                                  padding: 8,
                                  flexDirection: 'row',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  flexWrap: 'wrap',
                                  gap: 6,
                                }}
                              >
                                <View style={{ flex: 1, minWidth: 180 }}>
                                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>🚜 {u.equipoLabel}</Text>
                                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                                    Fallas: {u.fallasCorrectivasCount} · Filtros: {u.cambiosFiltroAceiteCount} · M.O: {fmtUsdFlota(u.manoObraUsd)} · Rep: {fmtUsdFlota(u.repuestosUsd)}
                                  </Text>
                                </View>
                                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
                                  {fmtUsdFlota(u.totalInvertidoUsd)} →
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        ) : null}
                      </Card>
                    );
                  })
                )}
              </>
            )}
            <View style={{ height: 32 }} />
          </ScrollView>
        )}
      </Screen>
    </Modal>
  );
}
