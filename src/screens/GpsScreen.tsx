// 📡 GPS DE LOS VEHÍCULOS (Detektor) — 12-nov-2026.
//   1) 🔍 Buscar los vehículos de la cuenta Detektor y VINCULAR cada placa/alias con su máquina del
//      Catálogo (se propone la que tiene esa placa; una máquina, un GPS). Pide escritura.
//   2) Los vinculados: cambiar la máquina o quitar el vínculo.
//   3) 📊 Actividad diaria (resumen de Detektor por día): primer encendido, último apagado, horas
//      efectivas, horas detenida con el motor encendido (ralentí) y km. Con PDF.
// La UBICACIÓN se ve en el 🗺️ Mapa de la maquinaria (panel «📡 GPS de las máquinas»).
// Todo lo de Detektor pasa por el puente `gps-detektor`: aquí nunca hay usuario ni clave.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, Linking } from 'react-native';
import { Screen, Card, Loading } from '../components/ui';
import { DateField } from '../components/DateField';
import { useToast } from '../components/ToastProvider';
import { useConfirm } from '../components/ConfirmProvider';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { levelMeets } from '../lib/permissions';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { caracasBusinessToday } from '../lib/caracasDay';
import { vehiculosDeLaCuenta, sugerirEquipo, nombreVehiculo, normalizarPlaca, leerResumenDiario, leerDetenciones, ultimaUbicacion, lecturaDelDia, fechaDetektor, type EquipoCatalogo, type ActividadDia } from '../lib/gps';
import { listarVehiculosGps, catalogoParaGps, vincularVehiculoGps, quitarVehiculoGps, consultarDetektor, type VehiculoGps } from '../lib/gpsDb';
import {
  OPCIONES_OCULTAR_GPS_DEFAULT,
  PASTILLAS_OCULTAR_GPS,
  analizarZonasVisitadas,
  construirSitiosPorDia,
  dmyIso,
  enriquecerUbicacion,
  fmtHorasMin,
  fmtKmGps,
  generarCuerpoHtmlGps,
  nombreArchivoGps,
  obtenerSitiosDiaLineas,
  rangoDetenciones7Dias,
  resumirKpisActividad,
  type EquipoInfoReporte,
  type OpcionesOcultarGpsPdf,
  type ResumenZonaAgrupada,
  type UbicacionEnriquecida,
  type ZonaVisitadaRow,
} from '../lib/gpsReporte';
import { exportarGpsDetektorExcel } from '../lib/gpsExcel';

// Se redondea el TOTAL de minutos primero: 2 h 59 min 50 s = 3:00, no «2:60».
const fmtH = fmtHorasMin;
const ANCHOS = [92, 190, 230, 260, 100, 100, 118, 100, 70];
const fmtKm = fmtKmGps;
const dmy = dmyIso;
const menosDias = (iso: string, n: number) => { const t = new Date(`${iso}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); };

export default function GpsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const { session, moduleLevel } = useAuth();
  const uid = session?.user?.id ?? null;
  const nivel = moduleLevel('gps');
  const puedeVer = nivel !== 'none';
  const puedeEditar = levelMeets(nivel, 'escritura');

  const [cargando, setCargando] = useState(true);
  const [vehiculos, setVehiculos] = useState<VehiculoGps[]>([]);
  const [faltaSql, setFaltaSql] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [catalogo, setCatalogo] = useState<EquipoCatalogo[] | null>(null);
  const [cuenta, setCuenta] = useState<{ placa: string; alias: string }[] | null>(null);
  const [buscandoCuenta, setBuscandoCuenta] = useState(false);
  const [eligiendo, setEligiendo] = useState<string | null>(null);
  const [buscaEquipo, setBuscaEquipo] = useState('');
  const hoy = caracasBusinessToday();
  // El día de CALENDARIO en Caracas (el de Detektor), no la jornada de 7 am.
  const hoyGps = fechaDetektor(Date.now()).slice(0, 10);
  const [desde, setDesde] = useState(menosDias(hoy, 6));
  const [hasta, setHasta] = useState(hoy);
  const [filtroEquiposIds, setFiltroEquiposIds] = useState<string[]>([]);
  const [buscaFiltroEq, setBuscaFiltroEq] = useState('');
  const [verTodosEqFiltro, setVerTodosEqFiltro] = useState(false);
  const [actividad, setActividad] = useState<ActividadDia[] | null>(null);
  const [ubicaciones, setUbicaciones] = useState<UbicacionEnriquecida[]>([]);
  const [zonasVisitadas, setZonasVisitadas] = useState<ZonaVisitadaRow[]>([]);
  const [zonasAgrupadas, setZonasAgrupadas] = useState<ResumenZonaAgrupada[]>([]);
  const [sitiosPorDiaMap, setSitiosPorDiaMap] = useState<Map<string, string[]>>(() => new Map());
  const [detencionesConsultadas, setDetencionesConsultadas] = useState(false);
  const [desdeDetUsado, setDesdeDetUsado] = useState<string | null>(null);
  const [detencionesRecortadas, setDetencionesRecortadas] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [opcPdfOpen, setOpcPdfOpen] = useState(false);
  const [ocultarPdf, setOcultarPdf] = useState<OpcionesOcultarGpsPdf>(OPCIONES_OCULTAR_GPS_DEFAULT);
  const [logosPdf, setLogosPdf] = useState({ bcv: true, sos: true, golden: true, renace: false, jhenzaen: false });

  useEffect(() => {
    if (!puedeVer) { setCargando(false); return; }
    let vivo = true;
    (async () => {
      setCargando(true);
      const r = await listarVehiculosGps();
      if (!vivo) return;
      setVehiculos(r.vehiculos); setFaltaSql(r.faltaSql); setError(r.error); setCargando(false);
    })();
    return () => { vivo = false; };
  }, [puedeVer, recarga]);

  const cargarCatalogo = useCallback(async () => {
    if (catalogo) return catalogo;
    try { const c = await catalogoParaGps(); setCatalogo(c); return c; }
    catch (e: any) { toast.error(`No se pudo leer el catálogo: ${e?.message ?? e}`); return [] as EquipoCatalogo[]; }
  }, [catalogo, toast]);

  const vinculadoDe = (placaAlias: string) => vehiculos.find((v) => !!placaAlias && normalizarPlaca(v.placaAlias) === normalizarPlaca(placaAlias)) ?? null;

  const buscarCuenta = async () => {
    setBuscandoCuenta(true);
    void cargarCatalogo();
    const r = await consultarDetektor({ accion: 'vehiculos' });
    setBuscandoCuenta(false);
    if (r.error) { toast.error(r.error); return; }
    const vs = vehiculosDeLaCuenta(r.filas);
    setCuenta(vs);
    if (!vs.length) toast.info('Detektor no devolvió vehículos de ayer ni de hoy para esta cuenta.');
  };

  const vincular = async (placaAlias: string, machineryId: string) => {
    const r = await vincularVehiculoGps(placaAlias, machineryId, uid);
    if (r.error) { toast.error(r.error); return; }
    toast.success(`GPS ${placaAlias} vinculado.`);
    setRecarga((n) => n + 1);
  };

  const quitar = async (v: VehiculoGps) => {
    const ok = await confirm({ title: 'Quitar el GPS', message: `¿Quitar el GPS ${v.placaAlias} de «${nombreVehiculo(v)}»? En Detektor no cambia nada; aquí deja de verse.`, confirmText: 'Quitar', cancelText: 'Cancelar' });
    if (!ok) return;
    const r = await quitarVehiculoGps(v.id);
    if (r.error) { toast.error(r.error); return; }
    toast.success('GPS quitado.');
    setRecarga((n) => n + 1);
  };

  const aEquipoInfo = (v: VehiculoGps): EquipoInfoReporte => ({
    placaAlias: v.placaAlias,
    code: v.equipo?.code ?? null,
    plate: v.equipo?.plate ?? null,
    serial: v.equipo?.serial ?? null,
    tipo: v.equipo?.tipo ?? null,
    clasificacion: v.equipo?.clasificacion ?? null,
    empresa: v.equipo?.empresa ?? null,
    encargado: v.equipo?.encargado ?? null,
    referencia: v.equipo?.referencia ?? null,
  });

  const vehiculosSeleccionados = useMemo(
    () => (filtroEquiposIds.length === 0 ? [] : vehiculos.filter((v) => filtroEquiposIds.includes(v.id))),
    [filtroEquiposIds, vehiculos],
  );
  const equiposFiltroInfo = useMemo(
    () => vehiculosSeleccionados.map(aEquipoInfo),
    [vehiculosSeleccionados],
  );

  const toggleEquipoFiltro = (id: string) => {
    setFiltroEquiposIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const vehiculosFiltroUi = useMemo(() => {
    const q = buscaFiltroEq.trim().toLowerCase();
    const list = !q
      ? vehiculos
      : vehiculos.filter((v) =>
          [v.placaAlias, v.equipo?.code, v.equipo?.plate, v.equipo?.serial, v.equipo?.empresa, v.equipo?.tipo]
            .some((val) => String(val ?? '').toLowerCase().includes(q)),
        );
    return verTodosEqFiltro || q ? list : list.slice(0, 12);
  }, [vehiculos, buscaFiltroEq, verTodosEqFiltro]);

  const consultarActividad = async () => {
    if (!vehiculos.length) { toast.info('Primero vincula al menos un GPS.'); return; }
    if (hasta < desde) { toast.warn('La fecha «hasta» es anterior a «desde».'); return; }
    const objetivos = vehiculosSeleccionados.length > 0 ? vehiculosSeleccionados : vehiculos;
    const placas = objetivos.map((v) => v.placaAlias);
    const { desdeDet, hastaDet, recortado } = rangoDetenciones7Dias(desde, hasta);
    const consultarDets = objetivos.length <= 12;

    setConsultando(true);
    const [r, ubiRes, detListRes] = await Promise.all([
      consultarDetektor({ accion: 'resumen', placas, desde, hasta }),
      consultarDetektor({ accion: 'ubicacion', placas }).catch((e: any) => ({ filas: [] as any[], error: String(e?.message ?? e) })),
      consultarDets
        ? Promise.all(
            objetivos.map((v) =>
              consultarDetektor({ accion: 'detenciones', placa: v.placaAlias, desde: desdeDet, hasta: hastaDet })
                .catch((e: any) => ({ filas: [] as any[], error: String(e?.message ?? e) })),
            ),
          )
        : Promise.resolve([] as { filas: any[]; error?: string }[]),
    ]);
    setConsultando(false);
    if (r.error) { toast.error(r.error); return; }

    const actRows = leerResumenDiario(r.filas);
    setActividad(actRows);

    const ahoraMs = Date.now();
    const ubiDets = leerDetenciones(ubiRes.filas ?? []);
    const ubiEnr: UbicacionEnriquecida[] = [];
    for (const v of objetivos) {
      const match = ultimaUbicacion(ubiDets, v.placaAlias, ahoraMs);
      if (match) {
        const enr = enriquecerUbicacion(match, aEquipoInfo(v), ahoraMs);
        if (enr) ubiEnr.push(enr);
      }
    }
    setUbicaciones(ubiEnr);

    if (consultarDets) {
      const todasFilasDet = detListRes.flatMap((res) => (res && !res.error ? (res.filas ?? []) : []));
      const detList = leerDetenciones(todasFilasDet);
      const z = analizarZonasVisitadas(detList);
      setZonasVisitadas(z.visitas);
      setZonasAgrupadas(z.agrupadas);
      setSitiosPorDiaMap(construirSitiosPorDia(detList));
      setDetencionesConsultadas(true);
      setDesdeDetUsado(desdeDet);
      setDetencionesRecortadas(recortado);
    } else {
      setZonasVisitadas([]);
      setZonasAgrupadas([]);
      setSitiosPorDiaMap(new Map());
      setDetencionesConsultadas(false);
      setDesdeDetUsado(null);
      setDetencionesRecortadas(false);
    }
  };

  const nombreDePlaca = (placa: string, alias: string) => {
    const v = vinculadoDe(placa) ?? vinculadoDe(alias);
    return v ? nombreVehiculo(v) : `${placa}${alias ? ` (${alias})` : ''}`;
  };

  const kpisPreview = useMemo(() => (actividad ? resumirKpisActividad(actividad, hoyGps) : null), [actividad, hoyGps]);

  const pdfActividad = async () => {
    if (!actividad?.length && !ubicaciones.length) return;
    const body = generarCuerpoHtmlGps({
      actividad: actividad ?? [],
      hoyISO: hoyGps,
      nombreDePlaca,
      ubicaciones,
      zonasVisitadas,
      zonasAgrupadas,
      equiposFiltro: equiposFiltroInfo,
      sitiosPorDiaMap,
      detencionesConsultadas,
      desdeDet: desdeDetUsado,
      detencionesRecortadas,
      ocultar: ocultarPdf,
    });
    const subtitulo = [
      equiposFiltroInfo.length === 1
        ? `${equiposFiltroInfo[0].code || equiposFiltroInfo[0].placaAlias}${equiposFiltroInfo[0].plate ? ` · ${equiposFiltroInfo[0].plate}` : ''}`
        : equiposFiltroInfo.length > 1
          ? `${equiposFiltroInfo.length} equipos seleccionados`
          : 'Flota completa vinculada',
      `Del ${dmy(desde)} al ${dmy(hasta)}`,
      'Fuente: Detektor GPS',
    ].join(' · ');
    const html = pdfDocument({
      title: 'Informe Operativo GPS / Detektor',
      subtitle: subtitulo,
      body,
      logos: logosPdf,
      marcaTexto: false,
    });
    const nombre = nombreArchivoGps({ desde, hasta, equiposFiltro: equiposFiltroInfo });
    try { await exportPdf(html, nombre); } catch (e: any) { toast.error(e?.message || 'No se pudo generar el PDF.'); }
  };

  const excelActividad = () => {
    if (!actividad?.length && !ubicaciones.length) return;
    const ok = exportarGpsDetektorExcel({
      desde,
      hasta,
      hoyISO: hoyGps,
      actividad: actividad ?? [],
      nombreDePlaca,
      ubicaciones,
      zonasVisitadas,
      zonasAgrupadas,
      equiposFiltro: equiposFiltroInfo,
      sitiosPorDiaMap,
      detencionesConsultadas,
      desdeDet: desdeDetUsado,
      nombreArchivo: nombreArchivoGps({ desde, hasta, equiposFiltro: equiposFiltroInfo }),
    });
    if (!ok) toast.info('La exportación a Excel (.xlsx) está disponible desde la versión web.');
    else toast.success('Excel GPS descargado.');
  };

  const pill = (on: boolean, color?: string) => ({ paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? (color ?? colors.primary) : colors.border, backgroundColor: on ? (color ?? colors.primary) : colors.surface });
  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, color: colors.text, fontSize: 15 } as const;

  const listaEquipos = useMemo(() => (catalogo ?? []).filter((c) => {
    const q = buscaEquipo.trim().toLowerCase();
    return !q || [c.code, c.plate, c.marca, c.modelo, c.clasificacion, c.empresa].some((v) => String(v ?? '').toLowerCase().includes(q));
  }).slice(0, 60), [catalogo, buscaEquipo]);

  if (!puedeVer) {
    return <Screen><Card><Text style={{ color: colors.text, fontWeight: '800' }}>📡 GPS de los vehículos</Text><Text style={{ color: colors.muted, marginTop: 4 }}>No tienes el permiso «GPS». Pídeselo a un administrador en 👥 Usuarios.</Text></Card></Screen>;
  }
  if (cargando) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 18 }}>📡 GPS de los vehículos (Detektor)</Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm }}>
        La ubicación se ve en el 🗺️ Mapa de la maquinaria (panel «📡 GPS de las máquinas»). Aquí se vinculan las placas de Detektor con las máquinas del Catálogo y se ve la actividad diaria. Todo se consulta solo cuando lo pides.
      </Text>
      {faltaSql ? <Card><Text style={{ color: colors.warning, fontWeight: '800' }}>⚠️ Falta crear la tabla del GPS en la base (gps_vehiculos).</Text></Card> : null}
      {error ? <Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {error}</Text> : null}

      {puedeEditar && !faltaSql ? (
        <Card>
          <Text style={{ color: colors.text, fontWeight: '900' }}>🔍 Vehículos de la cuenta Detektor</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>Trae las placas que Detektor tiene en la cuenta (las que reportaron ayer u hoy) y propone su máquina del Catálogo por la placa.</Text>
          <TouchableOpacity disabled={buscandoCuenta} onPress={buscarCuenta} style={[pill(true), { alignSelf: 'flex-start' }]}>
            <Text style={{ color: colors.primaryContrast, fontWeight: '900' }}>{buscandoCuenta ? 'Preguntando a Detektor…' : '🔍 Buscar vehículos en Detektor'}</Text>
          </TouchableOpacity>
          {cuenta ? cuenta.map((c) => {
            const ya = vinculadoDe(c.placa) ?? vinculadoDe(c.alias);
            const sug = !ya && catalogo ? sugerirEquipo(c, catalogo) : null;
            const placaAlias = c.placa || c.alias;
            return (
              <View key={placaAlias} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4 }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>🛰️ {c.placa}{c.alias && c.alias !== c.placa ? ` · ${c.alias}` : ''}</Text>
                {ya ? <Text style={{ color: '#15803D', fontSize: 12 }}>✅ Vinculado a {nombreVehiculo(ya)}</Text> : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                    {sug ? (
                      <TouchableOpacity onPress={() => vincular(placaAlias, sug.id)} style={pill(true, '#15803D')}>
                        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>🔗 Vincular a {sug.code}{sug.plate ? ` · ${sug.plate}` : ''}</Text>
                      </TouchableOpacity>
                    ) : <Text style={{ color: colors.muted, fontSize: 12 }}>No hay una máquina con esa placa en el Catálogo.</Text>}
                    <TouchableOpacity onPress={() => { setEligiendo(placaAlias); void cargarCatalogo(); }} style={pill(false)}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>🚛 Elegir otra máquina…</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }) : null}
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: colors.text, fontWeight: '900' }}>🔗 GPS vinculados ({vehiculos.length})</Text>
        {!vehiculos.length && !faltaSql ? <Text style={{ color: colors.muted, fontSize: 12 }}>Todavía no hay ninguno. {puedeEditar ? 'Usa «🔍 Buscar vehículos en Detektor».' : ''}</Text> : null}
        {vehiculos.map((v) => (
          <View key={v.id} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4 }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{nombreVehiculo(v)}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{[`GPS ${v.placaAlias}`, v.equipo?.empresa, v.equipo?.clasificacion].filter(Boolean).join(' · ')}</Text>
            {puedeEditar ? (
              <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: 2 }}>
                <TouchableOpacity onPress={() => { setEligiendo(v.placaAlias); void cargarCatalogo(); }}><Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>🚛 Cambiar máquina</Text></TouchableOpacity>
                <TouchableOpacity onPress={() => quitar(v)}><Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>🗑️ Quitar</Text></TouchableOpacity>
              </View>
            ) : null}
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: '900' }}>📊 Reporte operativo GPS (Detektor)</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
          Consulta la última zona/ubicación, transmisión, horas totales encendida, trabajo en movimiento, ralentí, motor apagado, kilometraje e historial de zonas (cuando eliges un equipo).
        </Text>

        {vehiculos.length > 0 ? (
          <View style={{ marginBottom: spacing.xs, gap: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>EQUIPO A CONSULTAR (CÓDIGO Y PLACA)</Text>
            {vehiculos.length > 4 ? (
              <TextInput
                value={buscaFiltroEq}
                onChangeText={setBuscaFiltroEq}
                placeholder="🔎 Buscar máquina por código, placa, serial o empresa…"
                placeholderTextColor={colors.muted}
                style={[input, { fontSize: 13, paddingVertical: 6 }]}
                autoCorrect={false}
              />
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <TouchableOpacity
                onPress={() => setFiltroEquiposIds([])}
                style={[pill(filtroEquiposIds.length === 0), { paddingVertical: 6, paddingHorizontal: spacing.sm }]}
              >
                <Text style={{ color: filtroEquiposIds.length === 0 ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                  🌐 Toda la flota ({vehiculos.length})
                </Text>
              </TouchableOpacity>
              {vehiculosFiltroUi.map((v) => {
                const on = filtroEquiposIds.includes(v.id);
                const label = v.equipo?.code
                  ? `${v.equipo.code}${v.equipo.plate ? ` · ${v.equipo.plate}` : ` · ${v.placaAlias}`}`
                  : v.placaAlias;
                return (
                  <TouchableOpacity
                    key={v.id}
                    onPress={() => toggleEquipoFiltro(v.id)}
                    style={[pill(on), { paddingVertical: 6, paddingHorizontal: spacing.sm }]}
                  >
                    <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {on ? '☑ ' : '☐ '}🚜 {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {vehiculos.length > 12 && !buscaFiltroEq.trim() ? (
                <TouchableOpacity
                  onPress={() => setVerTodosEqFiltro((x) => !x)}
                  style={[pill(false), { paddingVertical: 6, paddingHorizontal: spacing.sm }]}
                >
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>
                    {verTodosEqFiltro ? 'Ver menos' : `Ver todas (${vehiculos.length})`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {filtroEquiposIds.length > 0 ? (
              <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                ✓ {filtroEquiposIds.length} equipo(s) seleccionado(s) · toca otro para sumarlo o «Toda la flota» para ver todos.
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <View style={{ flexGrow: 1, flexBasis: 150 }}><Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>DESDE</Text><DateField value={desde} onChange={setDesde} maxISO={hoy} /></View>
          <View style={{ flexGrow: 1, flexBasis: 150 }}><Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>HASTA</Text><DateField value={hasta} onChange={setHasta} maxISO={hoy} /></View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
          <TouchableOpacity disabled={consultando || !vehiculos.length} onPress={consultarActividad} style={[pill(true), { opacity: vehiculos.length ? 1 : 0.5 }]}>
            <Text style={{ color: colors.primaryContrast, fontWeight: '900' }}>{consultando ? 'Preguntando a Detektor…' : '📊 Consultar'}</Text>
          </TouchableOpacity>
          {(actividad?.length || ubicaciones.length) ? (
            <>
              <TouchableOpacity onPress={pdfActividad} style={pill(false)}><Text style={{ color: colors.text, fontWeight: '800' }}>📄 PDF</Text></TouchableOpacity>
              <TouchableOpacity onPress={excelActividad} style={pill(false)}><Text style={{ color: colors.text, fontWeight: '800' }}>📥 Excel</Text></TouchableOpacity>
            </>
          ) : null}
          <TouchableOpacity onPress={() => setOpcPdfOpen((x) => !x)} style={pill(opcPdfOpen)}>
            <Text style={{ color: opcPdfOpen ? colors.primaryContrast : colors.text, fontWeight: '800' }}>⚙️ Opciones del PDF</Text>
          </TouchableOpacity>
        </View>

        {opcPdfOpen ? (
          <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, gap: spacing.xs }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12 }}>🏛️ LOGOS DEL ENCABEZADO DEL PDF</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {([
                ['bcv', 'BCV'],
                ['sos', 'SOS La Guaira'],
                ['golden', 'Golden Touch'],
                ['renace', 'Renace'],
                ['jhenzaen', 'Jhenzaen'],
              ] as const).map(([k, lbl]) => {
                const on = logosPdf[k];
                return (
                  <TouchableOpacity
                    key={k}
                    onPress={() => setLogosPdf((prev) => ({ ...prev, [k]: !prev[k] }))}
                    style={[pill(on), { paddingVertical: 5, paddingHorizontal: spacing.sm }]}
                  >
                    <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {on ? '☑ ' : '☐ '}{lbl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12, marginTop: 4 }}>🙈 ¿QUÉ SE OCULTA EN EL PDF?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {PASTILLAS_OCULTAR_GPS.map((p) => {
                const on = ocultarPdf[p.k];
                return (
                  <TouchableOpacity
                    key={p.k}
                    onPress={() => setOcultarPdf((prev) => ({ ...prev, [p.k]: !prev[p.k] }))}
                    style={[pill(on, colors.danger), { paddingVertical: 5, paddingHorizontal: spacing.sm }]}
                  >
                    <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 12 }}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {equiposFiltroInfo.length === 1 && (actividad || ubicaciones.length > 0) ? (
          <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
            <Text style={{ color: colors.primary, fontWeight: '900', fontSize: 13 }}>
              🚜 {equiposFiltroInfo[0].code || equiposFiltroInfo[0].placaAlias}{equiposFiltroInfo[0].plate ? ` · PLACA ${equiposFiltroInfo[0].plate}` : ''}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
              {[equiposFiltroInfo[0].empresa, equiposFiltroInfo[0].clasificacion, equiposFiltroInfo[0].tipo, equiposFiltroInfo[0].serial ? `Serial ${equiposFiltroInfo[0].serial}` : '', equiposFiltroInfo[0].encargado ? `Encargado: ${equiposFiltroInfo[0].encargado}` : ''].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : equiposFiltroInfo.length > 1 && (actividad || ubicaciones.length > 0) ? (
          <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
            <Text style={{ color: colors.primary, fontWeight: '900', fontSize: 13 }}>
              🚜 {equiposFiltroInfo.length} equipos seleccionados
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
              {equiposFiltroInfo.map((e) => `${e.code || e.placaAlias}${e.plate ? ` (${e.plate})` : ''}`).join(' · ')}
            </Text>
          </View>
        ) : null}

        {kpisPreview && actividad?.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm }}>
            {[
              { l: 'Equipos / Días activos', v: `${kpisPreview.equiposConActividad} eq. · ${kpisPreview.diasActivos} d` },
              { l: 'Total encendida', v: `${fmtH(kpisPreview.horasEncendido)} h` },
              { l: 'Trabajo efectivo (mov.)', v: `${fmtH(kpisPreview.horasMovimiento)} h` },
              { l: 'Ralentí (enc. detenida)', v: `${fmtH(kpisPreview.horasRalenti)} h (${kpisPreview.pctRalenti}%)` },
              { l: 'Motor apagado', v: `${fmtH(kpisPreview.horasMotorApagado)} h` },
              { l: 'Kilometraje total', v: `${fmtKm(kpisPreview.kmTotales)} km` },
            ].map((k) => (
              <View key={k.l} style={{ flexGrow: 1, flexBasis: 135, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
                <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' }}>{k.l}</Text>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '900', marginTop: 2 }}>{k.v}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {ubicaciones.length > 0 ? (
          <View style={{ marginTop: spacing.sm, gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>📍 Última ubicación y transmisión reportada</Text>
            {ubicaciones.map((u) => (
              <View key={u.placaAlias} style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, gap: 3 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>{u.nombreEquipo}</Text>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 11 }}>{u.ultimaTransmisionTxt} ({u.haceCuantoTxt})</Text>
                </View>
                <Text style={{ color: colors.text, fontSize: 12 }}>
                  📌 Zona: <Text style={{ fontWeight: '800' }}>{u.zonaNombre}</Text>
                  {u.sectorMapa ? ` · Sector mapa: ${u.sectorMapa}` : ''}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{u.estadoMovimientoTxt} · {u.estadoMotorTxt}</Text>
                  <TouchableOpacity onPress={() => Linking.openURL(u.mapsUrl)}>
                    <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800', textDecorationLine: 'underline' }}>
                      🗺️ {u.coordenadasTxt} (ver en Maps)
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {actividad ? (actividad.length ? (
          <ScrollView horizontal style={{ marginTop: spacing.sm }}>
            <View>
              <View style={{ flexDirection: 'row', backgroundColor: '#1E3A5F' }}>
                {['Fecha', 'Máquina', 'Horario y estado', 'Sitios recorridos (hora)', 'Total encendida', 'En movimiento', 'Ralentí (%)', 'Motor apagado', 'Km'].map((h, i) => (
                  <Text key={h} style={{ color: '#fff', fontWeight: '800', fontSize: 12, padding: 6, width: ANCHOS[i] }}>{h}</Text>
                ))}
              </View>
              {actividad.map((a) => {
                const l = lecturaDelDia(a, hoyGps);
                const mov = l.horasMovimiento;
                const ral = a.horasDetenidoEncendido;
                const apg = a.horasDetenidoApagado;
                const enc = a.horasEncendidoApagado != null ? a.horasEncendidoApagado : (mov != null ? mov + (ral ?? 0) : null);
                const basePct = enc && enc > 0 ? enc : ((mov ?? 0) + (ral ?? 0));
                const pctRal = basePct > 0 && ral != null ? `${Math.round((ral / basePct) * 100)}%` : '—';
                const sitiosTxt = obtenerSitiosDiaLineas(sitiosPorDiaMap, a, {
                  sinActividad: l.estado === 'sin_actividad',
                  detencionesConsultadas,
                  desdeDet: desdeDetUsado,
                }).join('\n');
                return (
                  <View key={`${a.placa}-${a.fecha}`} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border, opacity: l.estado === 'sin_actividad' ? 0.55 : 1 }}>
                    {[
                      dmy(a.fecha),
                      nombreDePlaca(a.placa, a.alias),
                      `${l.icono} ${l.texto}`,
                      sitiosTxt,
                      fmtH(enc),
                      mov == null ? 'en curso' : fmtH(mov),
                      `${fmtH(ral)} (${pctRal})`,
                      fmtH(apg),
                      fmtKm(a.km),
                    ].map((t, i) => (
                      <Text key={i} style={{ color: colors.text, fontSize: i === 3 ? 11 : 12, padding: 6, width: ANCHOS[i] }}>{t}</Text>
                    ))}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        ) : <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>Detektor no devolvió actividad en esas fechas.</Text>) : null}

        {zonasAgrupadas.length > 0 || zonasVisitadas.length > 0 ? (
          <View style={{ marginTop: spacing.md, gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
              🧭 Zonas visitadas y paradas registradas{detencionesRecortadas ? ' (últimos 7 días del rango)' : ''}
            </Text>
            {zonasAgrupadas.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {zonasAgrupadas.map((z) => (
                  <View key={z.zonaNombre} style={{ flexGrow: 1, flexBasis: 190, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{z.zonaNombre}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {z.visitas} visita(s) · {z.duracionTotalTxt}{z.sectorMapa ? ` · ${z.sectorMapa}` : ''}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 10 }}>Última: {z.ultimaVisitaTxt}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {zonasVisitadas.slice(0, 25).map((z, idx) => (
              <View key={`${z.fechaTxt}-${z.entradaTxt}-${idx}`} style={{ paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                  {z.fechaTxt} · {nombreDePlaca(z.placa, z.alias)} · {z.entradaTxt} → {z.salidaTxt} ({z.duracionTxt}) · {z.motorTxt}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  📌 {z.zonaNombre}{z.sectorMapa ? ` · ${z.sectorMapa}` : ''} · {z.coordenadasTxt}
                </Text>
              </View>
            ))}
            {zonasVisitadas.length > 25 ? (
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                Mostrando 25 de {zonasVisitadas.length} paradas en pantalla (el PDF y el Excel incluyen hasta 100 / todas).
              </Text>
            ) : null}
          </View>
        ) : null}
      </Card>

      {eligiendo ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setEligiendo(null)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md, zIndex: 9999 }}>
            <View style={{ backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, maxWidth: 560, width: '100%', maxHeight: '90%', alignSelf: 'center', gap: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>🚛 ¿Qué máquina del Catálogo es el GPS {eligiendo}?</Text>
              <TextInput value={buscaEquipo} onChangeText={setBuscaEquipo} placeholder="🔎 Código, placa, marca, modelo, empresa…" placeholderTextColor={colors.muted} style={input} autoCorrect={false} />
              <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 6 }}>
                {catalogo === null ? <Loading /> : null}
                {listaEquipos.map((c) => (
                  <TouchableOpacity key={c.id} onPress={async () => { const p = eligiendo; setEligiendo(null); setBuscaEquipo(''); if (p) await vincular(p, c.id); }}
                    style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
                    <Text style={{ color: colors.text, fontWeight: '800' }}>{c.code ?? '—'}{c.plate ? ` · ${c.plate}` : ''}</Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>{[c.empresa, c.clasificacion, c.marca, c.modelo].filter(Boolean).join(' · ')}</Text>
                  </TouchableOpacity>
                ))}
                {catalogo && listaEquipos.length === 60 ? <Text style={{ color: colors.muted, fontSize: 11 }}>Hay más: escribe para buscar.</Text> : null}
              </ScrollView>
              <TouchableOpacity onPress={() => setEligiendo(null)} style={[pill(false), { alignSelf: 'flex-start' }]}><Text style={{ color: colors.muted, fontWeight: '800' }}>Cancelar</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
      ) : null}
    </Screen>
  );
}
