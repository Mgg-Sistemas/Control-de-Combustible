import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Screen, Card, SectionTitle, Loading, EmptyState, SkeletonList } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import { Plegable } from '../components/Plegable';
import { listFoodByDate } from '../lib/foodDistributions';
import { listCompanyMealsByDate, listCompanyMealsBetween, MEALS, COMPANY_MEALS, mealLabel } from '../lib/foodCompanyMeals';
import { fmtUsd } from '../lib/bcv';
import { FoodDistribution, FoodCompanyMeal } from '../types/database';
import { supabase, selectAllRows } from '../lib/supabase';
import { cmpText } from '../lib/text';
import { comidaQrUrl, qrPngDataUri } from '../lib/qr';
// Solo la imagen del QR: el PDF ahora lo arma <ComidaReporteModal>.
import { exportCardImage, exportPdf, pdfDocument } from '../lib/pdf';
import {
  CSS_INFORME_HOY_COMIDA,
  ModoInformeHoyComida,
  cuerpoInformeHoyComida,
  nombreArchivoInformeHoyComida,
  subtituloInformeHoyComida,
  tituloInformeHoyComida,
} from '../lib/comidaHoyPdf';
import { MapaGrupoQrReporte } from '../lib/comidaReporte';
import {
  ComidaQrGrupo,
  ComidaQrGrupoMiembro,
  EmpleadoGrupoQr,
  notaDespachoQrGrupal,
  resolverIntegrantesGrupoQr,
  tagCupoAdicionalGrupoQr,
} from '../lib/comidaQrGrupos';
import { cargarGruposQrComida } from '../lib/comidaQrGruposDb';
import { DEFAULT_GRUPOS_APARTADOS, GrupoApartadoConfig } from '../lib/nominaGrupos';
import { leerGruposApartados } from '../lib/nominaGruposStorage';
import { LOGO_DATA_URI } from '../lib/logoData';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { useAuth } from '../context/AuthContext';
import { levelMeets } from '../lib/permissions';
import { CobroComidasResumen } from '../components/CobroComidasResumen';
import { ComidaEditor } from '../components/ComidaEditor';
import { ComidaHieloAguaPanel } from '../components/ComidaHieloAguaPanel';
import { ComidaQrGruposPanel } from '../components/ComidaQrGruposPanel';
import { ComidaMovimientos } from '../components/ComidaMovimientos';
import { ComidaReporteModal } from '../components/ComidaReporteModal';
import { cargarDescuentosComida, cargarPreciosComida } from '../lib/cobroComidasDb';
import { DescuentoComida, PrecioComida } from '../lib/cobroComidas';
import { PlatoCatalogo, resolverPlatos } from '../lib/comidaPlatos';
import { cargarPlatos } from '../lib/comidaPlatosDb';
import { mapaEncargadoPorEmpleado } from '../lib/comidaEncargados';
import { cargarAsignacionesEncargadoEmpleados } from '../lib/comidaEncargadosDb';
import { useEmpresasOcultasComida } from '../lib/comidaEmpresasOcultasDb';
import { visiblesEnCocina } from '../lib/comidaEmpresasOcultas';
import { EmpresasOcultasCocina } from '../components/EmpresasOcultasCocina';
import { CocinaNavSwitcher } from '../components/CocinaNavSwitcher';
import {
  ClaveDesgloseHero,
  PestanaComida,
  calcularDesgloseHeroComida,
  calcularValorEntregasComida,
  compararDiaComida,
  filtrarListaComidaPorTexto,
  pestanasComidaDisponibles,
  proporcionesTurnosComida,
} from '../lib/comidaVista';

const CARACAS_TZ = 'America/Caracas';
function caracasToday(): string {
  const p: any = new Intl.DateTimeFormat('en-CA', { timeZone: CARACAS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).reduce((a: any, x: any) => { a[x.type] = x.value; return a; }, {});
  return `${p.year}-${p.month}-${p.day}`;
}
function caracasClock(iso: string): string {
  return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso));
}
function niceDay(iso: string): string {
  return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, weekday: 'short', day: '2-digit', month: 'short' }).format(new Date(iso + 'T12:00:00'));
}
function addDaysISO(iso: string, delta: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}
/** Lunes de la semana de `iso` (semana lunes→domingo). */
function startOfWeekISO(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  const dow = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - dow);
  return d.toISOString().slice(0, 10);
}
/** Primer día del mes de `iso`. */
function startOfMonthISO(iso: string): string {
  return iso.slice(0, 8) + '01';
}

/**
 * Módulo "Distribución de comida" (para el jefe): por día, cuántas comidas se
 * repartieron y a quién. Agrupa por persona con su total y el detalle de cada
 * entrega (hora + quién la repartió).
 */
export default function ComidaScreen() {
  const { colors } = useTheme();
  const { width: winWidth } = useWindowDimensions();
  const esPantallaAncha = winWidth >= 680;
  const { session, moduleLevel, fullName } = useAuth();
  // El cobro (montos y precios) solo lo ve quien tiene permiso completo de Comida.
  // El MISMO nivel manda para corregir el histórico (18-sep-2026): quien ya puede
  // ver y poner precios es quien responde por lo que se cobra.
  const canCobro = levelMeets(moduleLevel('comida'), 'full');
  const canEditar = canCobro;
  const canHieloAgua = levelMeets(moduleLevel('comida'), 'escritura');
  const [tab, setTab] = useState<PestanaComida>('hoy');
  const [date, setDate] = useState(caracasToday());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hieloAguaRefreshKey, setHieloAguaRefreshKey] = useState(0);
  const [modoFechaHoy, setModoFechaHoy] = useState<'dia' | 'rango'>('dia');
  const [pdfHoyBusy, setPdfHoyBusy] = useState<ModoInformeHoyComida | null>(null);
  const [gruposQrMapaPdf, setGruposQrMapaPdf] = useState<MapaGrupoQrReporte[] | null>(null);
  const [rows, setRows] = useState<FoodDistribution[]>([]);
  const [companyMeals, setCompanyMeals] = useState<FoodCompanyMeal[]>([]);
  const [ayerTotal, setAyerTotal] = useState<number | null>(null);
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  // 🙈 Las ocultas SOLO en cocina (03-nov-2026): no se ofrecen para entregas nuevas;
  //    lo ya entregado sigue saliendo en reportes y cobro (eso sale de las entregas).
  const ocultasCocina = useEmpresasOcultasComida();
  const companiesCocina = useMemo(() => visiblesEnCocina(companies, ocultasCocina.ocultas), [companies, ocultasCocina.ocultas]);
  const [qrBusy, setQrBusy] = useState<string | null>(null);
  const [busqQrEmp, setBusqQrEmp] = useState('');
  // ── Control por empresa (rango de fechas) ──
  const [from, setFrom] = useState(caracasToday()); // por defecto: solo el día de hoy
  const [to, setTo] = useState(caracasToday());
  const [rangeRows, setRangeRows] = useState<FoodCompanyMeal[]>([]);
  const [rangePersons, setRangePersons] = useState<FoodDistribution[]>([]); // entregas individuales del rango
  const [rangeLoading, setRangeLoading] = useState(false);
  const [companyFilter, setCompanyFilter] = useState<string>('all'); // 'all' o company_id
  const [filtroEmpresaOpen, setFiltroEmpresaOpen] = useState(false);
  // ── Navegación limpia de listados (Opción 3) ──
  const [vistaListaDia, setVistaListaDia] = useState<'empresas' | 'personas'>('empresas');
  const [vistaListaRango, setVistaListaRango] = useState<'empresas' | 'personas'>('empresas');
  const [busqDia, setBusqDia] = useState('');
  const [busqRango, setBusqRango] = useState('');
  const [expandidosDia, setExpandidosDia] = useState<Record<string, boolean>>({});
  const [expandidosRango, setExpandidosRango] = useState<Record<string, boolean>>({});
  const [limitePersDia, setLimitePersDia] = useState(30);
  const [limitePersRango, setLimitePersRango] = useState(30);
  const [desgloseHeroDia, setDesgloseHeroDia] = useState<ClaveDesgloseHero | null>(null);
  const [desgloseHeroRango, setDesgloseHeroRango] = useState<ClaveDesgloseHero | null>(null);
  // ── Valor estimado del día / rango con switch de descuento (Opciones 4 y 5) ──
  const [descuentos, setDescuentos] = useState<DescuentoComida[]>([]);
  const [conDescuentosResumen, setConDescuentosResumen] = useState(true);
  const [encargadoPorContacto, setEncargadoPorContacto] = useState<Map<string, string | null>>(new Map());
  const [encargadoPorEmpleado, setEncargadoPorEmpleado] = useState<Map<string, string>>(new Map());
  // Reporte con opciones (18-sep-2026): el modal con filtros y pastillas.
  const [reporteOpen, setReporteOpen] = useState(false);
  // Los precios viven acá para que el PDF cobre EXACTAMENTE lo mismo que muestra
  // la tarjeta de cobro. Dos maneras de calcular la misma plata es como se
  // termina discutiendo una factura.
  const [precios, setPrecios] = useState<PrecioComida[] | null>(null);
  // El catálogo de platos de «Otros» (18-sep-2026): el precio de un plato sale de su
  // nombre, así que el PDF necesita el MISMO catálogo que la tarjeta de cobro. También
  // lo usan el editor (pastillas para elegir el plato) y la bitácora (nombre del plato
  // en vez de «plato_…»). Null = no se pudo leer.
  const [platos, setPlatos] = useState<PlatoCatalogo[] | null>(null);
  // Lectura fallida: antes la pantalla se quedaba vacía o con datos viejos sin avisar.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rangeError, setRangeError] = useState<string | null>(null);

  // ⚠️ `silencioso` (18-sep-2026): recarga SIN pasar por el esqueleto. El
  //    esqueleto reemplaza la pantalla entera y DESMONTA las tarjetas: después de
  //    cada corrección, la de «✏️ Agregar o corregir» se plegaba y su aviso de
  //    «✅ guardado» desaparecía. El tiempo real hacía lo mismo al enterarse del
  //    propio cambio. El esqueleto queda solo para la primera carga y el cambio
  //    de día, que es cuando de verdad no hay nada que mostrar.
  const load = useCallback(async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const diaAnterior = addDaysISO(date, -1);
      const [rr, cm, { data: comps }, prevPers, prevComp] = await Promise.all([
        listFoodByDate(date),
        listCompanyMealsByDate(date),
        // Solo empresas ACTIVAS (las ocultas/desactivadas, p. ej. HBS, no generan QR).
        supabase.from('companies').select('id, name, hidden').order('name', { ascending: true }),
        listFoodByDate(diaAnterior).catch(() => null),
        listCompanyMealsByDate(diaAnterior).catch(() => null),
      ]);
      setRows(rr);
      setCompanyMeals(cm);
      if (prevPers !== null && prevComp !== null) {
        const totPrev =
          prevPers.reduce((a, r) => a + (Number(r.meals) || 0), 0) +
          prevComp.reduce((a, c) => a + (Number(c.delivered) || 0), 0);
        setAyerTotal(totPrev);
      } else {
        setAyerTotal(null);
      }
      setCompanies(((comps ?? []) as any[]).filter((c) => !c.hidden).map((c) => ({ id: c.id, name: c.name })));
      setLoadError(null);
    } catch (e: any) {
      setLoadError(`No se pudieron cargar las comidas del día (${e?.message ?? 'revisa la conexión'}). Desliza hacia abajo para reintentar.`);
    } finally {
      // SIEMPRE se apaga el "cargando", aunque alguna consulta falle (p. ej. sin
      // conexión desde el teléfono): si no, la pantalla se quedaba congelada en el
      // esqueleto para siempre, aunque los datos sí hayan llegado a bajar antes.
      setLoading(false);
    }
  }, [date]);
  useEffect(() => { load(); }, [load]);

  // Carga del control por rango (solo en modo control): comidas por empresa + entregas por persona.
  // Mismo `silencioso` que `load`: con el «cargando» del rango se desmontaban la
  // tarjeta de cobro y la de «🕵️ Quién tocó las comidas» (se plegaban y perdían
  // su filtro) con cada escaneo de la cocina en hora de comida.
  const loadRange = useCallback(async (silencioso = false) => {
    if (!silencioso) setRangeLoading(true);
    try {
      const [comp, persons] = await Promise.all([
        listCompanyMealsBetween(from, to),
        listFoodByDate(from, to),
      ]);
      setRangeRows(comp);
      setRangePersons(persons);
      setRangeError(null);
    } catch (e: any) {
      setRangeError(`No se pudieron cargar todas las comidas del rango (${e?.message ?? 'revisa la conexión'}). El reporte no se muestra incompleto: desliza hacia abajo para reintentar.`);
    } finally {
      setRangeLoading(false);
    }
  }, [from, to]);
  const usaRango = tab === 'reportes' || tab === 'cobro' || (tab === 'hoy' && modoFechaHoy === 'rango');
  useEffect(() => { if (usaRango) loadRange(); }, [usaRango, loadRange]);

  // Los precios se leen al entrar y al deslizar para recargar (si alguien los
  // cambió en «💲 Precios y cuentas», el PDF los toma sin salir de la pantalla).
  // Solo si se pueden ver: sin permiso completo el reporte sale sin montos.
  const cargarPrecios = useCallback(async () => {
    if (!canCobro) return;
    // Que fallen los precios no puede tumbar la pantalla: queda en null, y el
    // modal del reporte avisa antes de sacar un papel con montos a medias.
    try {
      const [pRes, dRes, cRes, asigRes] = await Promise.all([
        cargarPreciosComida(),
        cargarDescuentosComida().catch(() => ({ descuentos: [] as DescuentoComida[], sinTabla: false })),
        supabase.from('comida_contactos').select('id, encargado_id'),
        cargarAsignacionesEncargadoEmpleados().catch(() => ({ asignaciones: [], sinTabla: false })),
      ]);
      setPrecios(pRes);
      setDescuentos(dRes.descuentos);
      const m = new Map<string, string | null>();
      ((cRes.data as any[] | null) ?? []).forEach((r) => m.set(String(r.id), r.encargado_id ? String(r.encargado_id) : null));
      setEncargadoPorContacto(m);
      setEncargadoPorEmpleado(mapaEncargadoPorEmpleado(asigRes.asignaciones));
    } catch {
      setPrecios(null);
    }
  }, [canCobro]);
  useEffect(() => { cargarPrecios(); }, [cargarPrecios]);
  const cargarPlatosCatalogo = useCallback(async () => {
    try { setPlatos(await cargarPlatos()); } catch { setPlatos(null); }
  }, []);
  useEffect(() => { cargarPlatosCatalogo(); }, [cargarPlatosCatalogo]);
  // ⚠️ El reporte vuelve a leer precios y platos AL ABRIRSE: si se acaba de crear un
  //    plato o cambiar un precio en «💲 Precios y cuentas» (que vive en la tarjeta de
  //    cobro), el papel tiene que cobrar lo mismo que la tarjeta ya muestra.
  const abrirReporte = () => {
    cargarPrecios();
    cargarPlatosCatalogo();
    setReporteOpen(true);
  };

  // TIEMPO REAL: cuando la cocina registra/borra una comida (por persona o por
  // empresa), esta pantalla se actualiza sola, sin tener que refrescar a mano.
  useRealtimeRefresh(['food_distributions', 'food_company_meals'], () => {
    load(true);
    if (usaRango) loadRange(true);
  });

  // Pull-to-refresh: recarga el día actual y, si está en rango/cobro/hielo_agua, también su pestaña.
  const onRefresh = async () => {
    setRefreshing(true);
    if (tab === 'hielo_agua') setHieloAguaRefreshKey((k) => k + 1);
    await Promise.all([load(), usaRango ? loadRange() : Promise.resolve(), cargarPrecios(), cargarPlatosCatalogo()]);
    setRefreshing(false);
  };

  // Resumen POR PERSONA en el rango (entregas individuales por carnet).
  const rangeByPerson = useMemo(() => {
    const map = new Map<string, { name: string; cedula: string; total: number; by: Record<string, number>; days: Set<string> }>();
    rangePersons.forEach((r) => {
      // El contacto de cocina primero, igual que `clavePersona` del reporte: si la
      // pantalla y el papel agruparan distinto, no cuadrarían entre sí.
      const k = r.contacto_id ?? r.employee_id ?? (r.cedula || r.employee_name);
      if (!map.has(k)) map.set(k, { name: r.employee_name, cedula: (r as any).cedula ?? '', total: 0, by: {}, days: new Set() });
      const g = map.get(k)!;
      const n = Number(r.meals) || 0;
      g.total += n;
      if (r.meal_type) g.by[r.meal_type] = (g.by[r.meal_type] || 0) + n;
      g.days.add(r.distribution_date);
    });
    return Array.from(map.values()).sort((a, b) => cmpText(a.name, b.name));
  }, [rangePersons]);
  const rangePersonsTotal = useMemo(() => rangePersons.reduce((a, r) => a + (Number(r.meals) || 0), 0), [rangePersons]);
  const rangePersonsByMeal = useMemo(() => {
    const by: Record<string, number> = {};
    rangePersons.forEach((r) => { if (r.meal_type) by[r.meal_type] = (by[r.meal_type] || 0) + (Number(r.meals) || 0); });
    return by;
  }, [rangePersons]);

  // Empresas presentes en el rango (para el filtro).
  const rangeCompanies = useMemo(() => {
    const m = new Map<string, string>();
    rangeRows.forEach((r) => m.set(r.company_id ?? r.company_name, r.company_name));
    return Array.from(m, ([id, name]) => ({ id, name })).sort((a, b) => cmpText(a.name, b.name));
  }, [rangeRows]);

  const rangeFiltered = useMemo(
    () => (companyFilter === 'all' ? rangeRows : rangeRows.filter((r) => (r.company_id ?? r.company_name) === companyFilter)),
    [rangeRows, companyFilter]
  );

  // Resumen por empresa: total por tiempo de comida + total + días con entrega.
  const rangeByCompany = useMemo(() => {
    const map = new Map<string, { name: string; by: Record<string, number>; total: number; days: Set<string> }>();
    rangeFiltered.forEach((r) => {
      const k = r.company_id ?? r.company_name;
      if (!map.has(k)) map.set(k, { name: r.company_name, by: {}, total: 0, days: new Set() });
      const g = map.get(k)!;
      g.by[r.meal_type] = (g.by[r.meal_type] || 0) + (Number(r.delivered) || 0);
      g.total += Number(r.delivered) || 0;
      g.days.add(r.meal_date);
    });
    return Array.from(map.values()).sort((a, b) => cmpText(a.name, b.name));
  }, [rangeFiltered]);

  // Totales generales del rango (por tiempo de comida + total).
  const rangeTotals = useMemo(() => {
    const by: Record<string, number> = {}; let total = 0;
    rangeFiltered.forEach((r) => { by[r.meal_type] = (by[r.meal_type] || 0) + (Number(r.delivered) || 0); total += Number(r.delivered) || 0; });
    return { by, total };
  }, [rangeFiltered]);

  // Historial día por día (solo cuando hay UNA empresa elegida) → { fecha: {meal: cm} }.
  // ⚠️ Desde el 17-sep una comida puede tener VARIAS entregas el mismo día (se
  //    acumulan), y desde el 18-sep «Agregar lo que faltó» crea otra fila más.
  //    Antes esto guardaba UNA fila por comida y día —la última leída— y el
  //    historial mostraba 5 platos donde se entregaron 20 + 5. Ahora suma.
  type DiaComida = { delivered: number; entregas: number; lastAt: string; quien: string | null };
  const rangeHistory = useMemo(() => {
    if (companyFilter === 'all') return [];
    const map = new Map<string, Record<string, DiaComida>>();
    rangeFiltered.forEach((r) => {
      if (!map.has(r.meal_date)) map.set(r.meal_date, {});
      const dia = map.get(r.meal_date)!;
      const cur = dia[r.meal_type] ?? { delivered: 0, entregas: 0, lastAt: '', quien: null };
      cur.delivered += Number(r.delivered) || 0;
      cur.entregas += 1;
      const at = String(r.delivered_at ?? '');
      if (at >= cur.lastAt) { cur.lastAt = at; cur.quien = r.created_by_name ?? cur.quien; }
      dia[r.meal_type] = cur;
    });
    return Array.from(map, ([d, meals]) => ({ date: d, meals })).sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [rangeFiltered, companyFilter]);

  const rangeCompanyName = companyFilter === 'all' ? 'Todas las empresas' : (rangeCompanies.find((c) => c.id === companyFilter)?.name ?? '');

  const shiftRange = (delta: number) => { setFrom(addDaysISO(from, delta)); setTo(addDaysISO(to, delta)); };

  // ⚠️ EL PDF VIEJO SE FUE (18-sep-2026). Era un botón sin opciones que armaba su
  //    propio HTML sin membrete, distinto a todos los demás papeles del sistema.
  //    Lo reemplaza <ComidaReporteModal>, que saca EL MISMO papel por defecto
  //    (`OPCIONES_COMIDA_COMO_ANTES`) y encima deja filtrar y quitar columnas.

  // Agrupa las comidas por empresa, SUMANDO las varias entregas del día por comida
  // (17-sep-2026: ya no es 1 por día; se acumulan) + costo en $.
  const companyGroups = useMemo(() => {
    type Sum = { delivered: number; count: number; lastAt: string; usd: number };
    const map = new Map<string, { name: string; meals: Record<string, Sum>; total: number }>();
    companyMeals.forEach((cm) => {
      const k = cm.company_id ?? cm.company_name;
      if (!map.has(k)) map.set(k, { name: cm.company_name, meals: {}, total: 0 });
      const g = map.get(k)!;
      const cur = g.meals[cm.meal_type] || { delivered: 0, count: 0, lastAt: '', usd: 0 };
      cur.delivered += Number(cm.delivered) || 0;
      cur.count += 1;
      const at = String(cm.delivered_at ?? '');
      if (at > cur.lastAt) cur.lastAt = at;
      cur.usd += (Number(cm.delivered) || 0) * (Number((cm as any).unit_cost) || 0);
      g.meals[cm.meal_type] = cur;
      g.total += Number(cm.delivered) || 0;
    });
    return Array.from(map.values()).sort((a, b) => cmpText(a.name, b.name));
  }, [companyMeals]);
  const companyTotal = companyMeals.reduce((a, c) => a + (Number(c.delivered) || 0), 0);

  // Descarga el QR de UNA empresa como IMAGEN (logo + QR horizontal + nombre).
  const downloadCompanyQr = async (c: { id: string; name: string }) => {
    setQrBusy(c.id);
    try {
      const qr = await qrPngDataUri(comidaQrUrl(c.id), 520);
      const styles = `
        *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        html,body{margin:0;padding:0}
        .qcard{width:90mm;height:54mm;background:#fff;font-family:Tahoma,Geneva,Verdana,sans-serif;
          display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4mm}
        .qrow{display:flex;align-items:center;gap:7mm}
        .qlogo{height:28mm;width:auto}
        .qimg{width:36mm;height:36mm}
        .qname{margin-top:3mm;font-weight:800;font-size:5mm;color:#16324F;text-align:center;letter-spacing:.2mm}`;
      // Escapar el nombre: si trae &, < o > rompe el XML del SVG y no descarga
      // nada (p. ej. "INGENIERIA & LOGISTICA COSTA BRAVA, C.A").
      const safeName = c.name.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch] as string));
      const card = `<div class="qcard"><div class="qrow"><img class="qlogo" src="${LOGO_DATA_URI}"/><img class="qimg" src="${qr}"/></div><div class="qname">🍽️ ${safeName}</div></div>`;
      await exportCardImage({
        styles, card, mmW: 90, mmH: 54, dpi: 300,
        fileName: `QR comida - ${c.name}`,
        // En NATIVO (teléfono) no hay canvas/DOM para rasterizar la imagen: sin este
        // respaldo, exportCardImage simplemente no hacía nada (botón "Generando…" y
        // listo, sin descarga ni aviso). Con esto cae al PDF, igual que el resto de
        // pantallas (ficha aliado, carnet, organigrama).
        htmlForFallback: `<!doctype html><html><head><meta charset="utf-8"/><style>${styles}</style></head><body>${card}</body></html>`,
      });
    } finally {
      setQrBusy(null);
    }
  };

  const shiftDay = (delta: number) => {
    const d = new Date(date + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    setDate(d.toISOString().slice(0, 10));
  };

  const totalMeals = rows.reduce((a, r) => a + (Number(r.meals) || 0), 0);
  const byPerson = useMemo(() => {
    const map = new Map<string, { name: string; total: number; items: FoodDistribution[] }>();
    rows.forEach((r) => {
      const k = r.contacto_id ?? r.employee_id ?? r.employee_name;
      if (!map.has(k)) map.set(k, { name: r.employee_name, total: 0, items: [] });
      const g = map.get(k)!;
      g.total += Number(r.meals) || 0;
      g.items.push(r);
    });
    return Array.from(map.values()).sort((a, b) => cmpText(a.name, b.name));
  }, [rows]);

  // Conteo del día por comida (empresa entregadas + personas), para las tarjetas.
  const dayByMeal = useMemo(() => {
    const by: Record<string, number> = {};
    rows.forEach((r) => { if (r.meal_type) by[r.meal_type] = (by[r.meal_type] || 0) + (Number(r.meals) || 0); });
    companyMeals.forEach((cm) => { by[cm.meal_type] = (by[cm.meal_type] || 0) + (Number(cm.delivered) || 0); });
    return by;
  }, [rows, companyMeals]);

  const platoAPrecio = useMemo(() => resolverPlatos(platos), [platos]);
  const pestanas = useMemo(() => pestanasComidaDisponibles({ canCobro }), [canCobro]);

  const valorDia = useMemo(
    () =>
      canCobro && precios
        ? calcularValorEntregasComida({
            empresas: companyMeals,
            personas: rows,
            precios,
            platoAPrecio,
            descuentos,
            conDescuentos: conDescuentosResumen,
            encargadoPorContacto,
            encargadoPorEmpleado,
          })
        : null,
    [canCobro, precios, companyMeals, rows, platoAPrecio, descuentos, conDescuentosResumen, encargadoPorContacto, encargadoPorEmpleado],
  );

  const valorRango = useMemo(
    () =>
      canCobro && precios && usaRango
        ? calcularValorEntregasComida({
            empresas: rangeFiltered,
            personas: companyFilter === 'all' ? rangePersons : [],
            precios,
            platoAPrecio,
            descuentos,
            conDescuentos: conDescuentosResumen,
            encargadoPorContacto,
            encargadoPorEmpleado,
          })
        : null,
    [canCobro, precios, usaRango, rangeFiltered, rangePersons, companyFilter, platoAPrecio, descuentos, conDescuentosResumen, encargadoPorContacto, encargadoPorEmpleado],
  );

  // Agregados sin filtro de empresa para la vista «📅 Hoy → 📆 Por rango»
  const hoyRangoEmpTotal = useMemo(
    () => rangeRows.reduce((a, r) => a + (Number(r.delivered) || 0), 0),
    [rangeRows],
  );
  const hoyRangoByMeal = useMemo(() => {
    const by: Record<string, number> = {};
    rangeRows.forEach((r) => { if (r.meal_type) by[r.meal_type] = (by[r.meal_type] || 0) + (Number(r.delivered) || 0); });
    rangePersons.forEach((r) => { if (r.meal_type) by[r.meal_type] = (by[r.meal_type] || 0) + (Number(r.meals) || 0); });
    return by;
  }, [rangeRows, rangePersons]);
  const hoyRangoByCompany = useMemo(() => {
    const map = new Map<string, { name: string; by: Record<string, number>; total: number; days: Set<string> }>();
    rangeRows.forEach((r) => {
      const k = r.company_id ?? r.company_name;
      if (!map.has(k)) map.set(k, { name: r.company_name, by: {}, total: 0, days: new Set() });
      const g = map.get(k)!;
      const qty = Number(r.delivered) || 0;
      g.by[r.meal_type] = (g.by[r.meal_type] || 0) + qty;
      g.total += qty;
      g.days.add(r.meal_date);
    });
    return Array.from(map.values()).sort((a, b) => cmpText(a.name, b.name));
  }, [rangeRows]);
  const hoyRangoEmpresasFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(hoyRangoByCompany, busqDia, (g) => [g.name]),
    [hoyRangoByCompany, busqDia],
  );
  const hoyRangoPersonasFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(rangeByPerson, busqDia, (p) => [p.name, p.cedula]),
    [rangeByPerson, busqDia],
  );
  const valorHoyRango = useMemo(
    () =>
      canCobro && precios && tab === 'hoy' && modoFechaHoy === 'rango'
        ? calcularValorEntregasComida({
            empresas: rangeRows,
            personas: rangePersons,
            precios,
            platoAPrecio,
            descuentos,
            conDescuentos: conDescuentosResumen,
            encargadoPorContacto,
            encargadoPorEmpleado,
          })
        : null,
    [canCobro, precios, tab, modoFechaHoy, rangeRows, rangePersons, platoAPrecio, descuentos, conDescuentosResumen, encargadoPorContacto, encargadoPorEmpleado],
  );

  const empresasDiaFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(companyGroups, busqDia, (g) => [g.name]),
    [companyGroups, busqDia],
  );
  const personasDiaFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(byPerson, busqDia, (p) => [p.name, ...p.items.map((d) => d.note)]),
    [byPerson, busqDia],
  );
  const empresasRangoFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(rangeByCompany, busqRango, (g) => [g.name]),
    [rangeByCompany, busqRango],
  );
  const personasRangoFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(rangeByPerson, busqRango, (p) => [p.name, p.cedula]),
    [rangeByPerson, busqRango],
  );
  const empresasQrFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(companiesCocina, busqQrEmp, (c) => [c.name]),
    [companiesCocina, busqQrEmp],
  );

  useEffect(() => { setLimitePersDia(30); setDesgloseHeroDia(null); }, [date, busqDia]);
  useEffect(() => { setLimitePersRango(30); setDesgloseHeroRango(null); }, [from, to, busqRango]);

  const toggleExpDia = (k: string) => setExpandidosDia((prev) => ({ ...prev, [k]: !prev[k] }));
  const toggleExpRango = (k: string) => setExpandidosRango((prev) => ({ ...prev, [k]: !prev[k] }));

  const cargarGruposQrMapaPdf = useCallback(async (): Promise<MapaGrupoQrReporte[]> => {
    try {
      const [gRes, empRows, payCos, grpsAp] = await Promise.all([
        cargarGruposQrComida().catch(() => ({ grupos: [] as ComidaQrGrupo[], miembros: [] as ComidaQrGrupoMiembro[], sinTabla: false })),
        selectAllRows('employees', 'id, first_name, last_name, cedula, cargo, department, status, payroll_company_id').catch(() => [] as any[]),
        selectAllRows('payroll_companies', 'id, name').catch(() => [] as any[]),
        leerGruposApartados().catch(() => DEFAULT_GRUPOS_APARTADOS as GrupoApartadoConfig[]),
      ]);
      const payCoById = new Map<string, string>(
        ((payCos as any[]) ?? []).map((c) => [String(c.id), String(c.name ?? '')]),
      );
      const emps: EmpleadoGrupoQr[] = ((empRows as any[]) ?? []).map((e) => ({
        ...e,
        payroll_company_name: e.payroll_company_id ? (payCoById.get(String(e.payroll_company_id)) ?? null) : null,
      }));
      const mapa: MapaGrupoQrReporte[] = (gRes.grupos ?? [])
        .filter((g: ComidaQrGrupo) => g.active !== false)
        .map((g: ComidaQrGrupo) => {
          const integrantes = resolverIntegrantesGrupoQr(g, emps, gRes.miembros ?? [], grpsAp);
          return {
            id: g.id,
            nombre: g.nombre,
            empleadoIds: new Set(integrantes.map((e) => e.id)),
            tagAdicional: tagCupoAdicionalGrupoQr(g.id),
            notaPrefijo: notaDespachoQrGrupal(g.nombre),
          };
        })
        .sort((a: MapaGrupoQrReporte, b: MapaGrupoQrReporte) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
      setGruposQrMapaPdf(mapa);
      return mapa;
    } catch {
      return gruposQrMapaPdf ?? [];
    }
  }, [gruposQrMapaPdf]);

  useEffect(() => {
    cargarGruposQrMapaPdf();
    // Solo al montar la pantalla para tener los carnets grupales listos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generarPdfHoy = async (
    modo: ModoInformeHoyComida,
    override?: {
      desde: string;
      hasta?: string | null;
      empresas: FoodCompanyMeal[];
      personas: FoodDistribution[];
      ayer?: number | null;
    },
  ) => {
    if (pdfHoyBusy) return;
    setPdfHoyBusy(modo);
    try {
      const mapaGrupos = gruposQrMapaPdf ?? (await cargarGruposQrMapaPdf());
      const usarRango = override ? (!!override.hasta && override.hasta !== override.desde) : modoFechaHoy === 'rango';
      const desdePdf = override ? override.desde : (usarRango ? from : date);
      const hastaPdf = override ? (override.hasta ?? override.desde) : (usarRango ? to : date);
      const empsPdf = override ? override.empresas : (usarRango ? rangeRows : companyMeals);
      const persPdf = override ? override.personas : (usarRango ? rangePersons : rows);
      const ayerPdf = override ? (override.ayer ?? null) : (usarRango ? null : ayerTotal);
      const esMultiDia = desdePdf !== hastaPdf;
      const body = cuerpoInformeHoyComida({
        fecha: desdePdf,
        hasta: hastaPdf,
        modo,
        entregasEmpresa: empsPdf,
        entregasPersona: persPdf,
        gruposQrMapa: mapaGrupos,
        ayerTotal: ayerPdf,
        puedeVerMontos: canCobro,
        precios,
        platoAPrecio,
        descuentos,
        conDescuentos: conDescuentosResumen,
        encargadoPorContacto,
        encargadoPorEmpleado,
      });
      const html = pdfDocument({
        title: tituloInformeHoyComida(modo, esMultiDia),
        subtitle: subtituloInformeHoyComida(desdePdf, modo, hastaPdf),
        body,
        extraCss: CSS_INFORME_HOY_COMIDA,
      });
      await exportPdf(html, nombreArchivoInformeHoyComida(desdePdf, modo, hastaPdf));
    } finally {
      setPdfHoyBusy(null);
    }
  };

  if (loading) return <Screen><ConfigBanner /><SkeletonList /></Screen>;

  const hoyIso = caracasToday();

  const kpi = (
    label: string,
    value: React.ReactNode,
    color: string,
    icon?: string,
    pct?: number,
    interactivo?: { activo: boolean; onPress: () => void },
  ) => {
    const numVal = typeof value === 'number' ? value : 1;
    const activo = !!interactivo?.activo;
    const contenido = (
      <>
        <Text style={{ color: numVal > 0 ? color : colors.muted, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
          {value}
        </Text>
        <Text style={{ color: activo ? colors.text : colors.muted, fontSize: 10.5, fontWeight: '700' }} numberOfLines={1}>
          {icon ? `${icon} ${label}` : label}{interactivo ? (activo ? ' ▲' : ' ▾') : ''}
        </Text>
        {typeof pct === 'number' ? (
          <View style={{ width: '100%', marginTop: 4, alignItems: 'center', gap: 2 }}>
            <View style={{ width: '100%', height: 4, borderRadius: 99, backgroundColor: colors.border, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: '100%', backgroundColor: numVal > 0 ? color : 'transparent', borderRadius: 99 }} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '700', fontVariant: ['tabular-nums'] as any }}>
              {pct}%
            </Text>
          </View>
        ) : null}
      </>
    );
    const boxStyle = {
      flex: 1,
      flexBasis: esPantallaAncha ? 0 : ('46%' as any),
      minWidth: 0,
      backgroundColor: activo ? color + '1C' : colors.surfaceAlt,
      borderWidth: activo ? 1.5 : 1,
      borderColor: activo ? color : colors.border,
      borderRadius: radius.md,
      paddingVertical: 7,
      paddingHorizontal: 6,
      alignItems: 'center' as const,
    };
    if (interactivo) {
      return (
        <TouchableOpacity key={label} onPress={interactivo.onPress} activeOpacity={0.78} style={boxStyle}>
          {contenido}
        </TouchableOpacity>
      );
    }
    return (
      <View key={label} style={boxStyle}>
        {contenido}
      </View>
    );
  };

  const renderHeroResumen = (opts: {
    totalEmp: number;
    totalPers: number;
    celdasComida: React.ReactNode;
    valor: { totalUsd: number; sinPrecio: number; descuentoAplicadoUsd: number } | null;
    etiquetaPeriodo: string;
    comparativa?: ReturnType<typeof compararDiaComida>;
    turnosProporcion?: ReturnType<typeof proporcionesTurnosComida>;
    desgloseActivo: ClaveDesgloseHero | null;
    setDesgloseActivo: (k: ClaveDesgloseHero | null) => void;
    entregasEmpresa: FoodCompanyMeal[];
    entregasPersona: FoodDistribution[];
    onIrALista?: (vista: 'empresas' | 'personas') => void;
  }) => {
    const total = opts.totalEmp + opts.totalPers;
    const comp = opts.comparativa;
    const compColor =
      comp?.direccion === 'sube' ? colors.success : comp?.direccion === 'baja' ? colors.warning : colors.muted;
    const alternarDesglose = (k: ClaveDesgloseHero) => {
      opts.setDesgloseActivo(opts.desgloseActivo === k ? null : k);
    };
    const desglose = opts.desgloseActivo
      ? calcularDesgloseHeroComida({
          clave: opts.desgloseActivo,
          empresas: opts.entregasEmpresa,
          personas: opts.entregasPersona,
          precios: canCobro ? precios : null,
          platoAPrecio,
          descuentos,
          conDescuentos: conDescuentosResumen,
          encargadoPorContacto,
          encargadoPorEmpleado,
        })
      : null;
    const empAct = opts.desgloseActivo === 'empresas';
    const persAct = opts.desgloseActivo === 'personas';
    const valAct = opts.desgloseActivo === 'valor';

    return (
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm, flexWrap: 'wrap' }}>
          <View>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 }}>
              {opts.etiquetaPeriodo}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
              <Text style={{ color: colors.success, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                {total}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '700' }}>comida(s)</Text>
              {comp ? (
                <View style={{ backgroundColor: compColor + '18', borderWidth: 1, borderColor: compColor + '55', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: compColor, fontSize: 10.5, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                    {comp.texto}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', alignItems: 'center' }}>
            <TouchableOpacity
              onPress={() => alternarDesglose('empresas')}
              activeOpacity={0.78}
              style={{
                backgroundColor: empAct ? colors.brand + '22' : colors.surfaceAlt,
                borderWidth: empAct ? 1.5 : 1,
                borderColor: empAct ? colors.brand : colors.border,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.sm,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                🏢 {opts.totalEmp} {empAct ? '▲' : '▾'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => alternarDesglose('personas')}
              activeOpacity={0.78}
              style={{
                backgroundColor: persAct ? colors.brand + '22' : colors.surfaceAlt,
                borderWidth: persAct ? 1.5 : 1,
                borderColor: persAct ? colors.brand : colors.border,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.sm,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                👤 {opts.totalPers} {persAct ? '▲' : '▾'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Barra de proporción visual por turnos */}
        {opts.turnosProporcion && total > 0 ? (
          <View style={{ flexDirection: 'row', height: 6, borderRadius: 99, overflow: 'hidden', backgroundColor: colors.surfaceAlt, marginTop: spacing.sm, gap: 2 }}>
            {opts.turnosProporcion
              .filter((t) => t.cantidad > 0)
              .map((t) => (
                <View key={`bar-${t.key}`} style={{ flex: t.cantidad, backgroundColor: t.color, borderRadius: 99 }} />
              ))}
          </View>
        ) : null}

        {/* Indicador interactivo de valor estimado ($) (solo permiso completo) */}
        {opts.valor ? (
          <TouchableOpacity
            onPress={() => alternarDesglose('valor')}
            activeOpacity={0.8}
            style={{
              marginTop: spacing.sm,
              paddingHorizontal: spacing.sm,
              paddingVertical: 8,
              borderRadius: radius.md,
              backgroundColor: valAct ? colors.brand + '18' : colors.surfaceAlt,
              borderWidth: valAct ? 1.5 : 1,
              borderColor: valAct ? colors.brand : colors.border,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: spacing.xs,
            }}
          >
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>
                VALOR ESTIMADO {conDescuentosResumen ? '(CON DESCUENTOS)' : '(PRECIO FIJO · SIN DESCUENTOS)'} · {valAct ? '▲ Ocultar desglose' : '▾ Ver desglose'}
              </Text>
              <Text style={{ color: colors.brandText, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                {fmtUsd(opts.valor.totalUsd)}
                {opts.valor.sinPrecio > 0 ? (
                  <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '700' }}>
                    {' '}· ⚠️ {opts.valor.sinPrecio} sin precio
                  </Text>
                ) : null}
              </Text>
              {conDescuentosResumen && opts.valor.descuentoAplicadoUsd > 0 ? (
                <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                  🏷️ Descuentos aplicados: -{fmtUsd(opts.valor.descuentoAplicadoUsd)}
                </Text>
              ) : null}
            </View>
            {descuentos.length > 0 ? (
              <TouchableOpacity
                onPress={(ev) => {
                  (ev as any)?.stopPropagation?.();
                  setConDescuentosResumen((v) => !v);
                }}
                style={{
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: conDescuentosResumen ? colors.brand : colors.border,
                  backgroundColor: conDescuentosResumen ? colors.brand + '18' : colors.surface,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 5,
                }}
              >
                <Text style={{ color: conDescuentosResumen ? colors.brandText : colors.text, fontSize: 11, fontWeight: '800' }}>
                  {conDescuentosResumen ? '🏷️ Con desc.' : '💲 Sin desc.'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </TouchableOpacity>
        ) : null}

        {/* 4 turnos interactivos en una sola franja responsiva */}
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, flexWrap: 'wrap' }}>
          {opts.celdasComida}
        </View>

        {/* Panel de desglose resumido interactivo al tocar cualquier botón */}
        {desglose ? (
          <View
            style={{
              marginTop: spacing.sm,
              padding: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.brand + '66',
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 12.5, flex: 1 }}>
                {desglose.titulo}
              </Text>
              <TouchableOpacity
                onPress={() => opts.setDesgloseActivo(null)}
                style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
              >
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Resumen rápido en chips */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
                <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>
                  🍽️ Total: {desglose.totalComidas}
                </Text>
              </View>
              {desglose.clave !== 'personas' ? (
                <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
                  <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                    🏢 Empresas: {desglose.porEmpresa} ({desglose.empresasUnicas})
                    {desglose.usdEmpresas !== null && desglose.clave === 'valor' ? ` · ${fmtUsd(desglose.usdEmpresas)}` : ''}
                  </Text>
                </View>
              ) : null}
              {desglose.clave !== 'empresas' ? (
                <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
                  <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>
                    👤 Carnet: {desglose.porPersona} ({desglose.personasUnicas})
                    {desglose.usdPersonas !== null && desglose.clave === 'valor' ? ` · ${fmtUsd(desglose.usdPersonas)}` : ''}
                  </Text>
                </View>
              ) : null}
              {desglose.totalUsd !== null && desglose.clave !== 'valor' ? (
                <View style={{ backgroundColor: colors.brand + '18', borderWidth: 1, borderColor: colors.brand + '55', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
                  <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '900' }}>
                    💵 {fmtUsd(desglose.totalUsd)}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Desglose por tipo de comida (para Empresas, Personas y Valor estimado) */}
            {(desglose.clave === 'empresas' || desglose.clave === 'personas' || desglose.clave === 'valor') && desglose.porTipo.length > 0 ? (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6, gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>POR TIPO DE COMIDA</Text>
                {desglose.porTipo.map((it) => (
                  <View key={`desg-t-${it.key}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>{it.label}</Text>
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                      {it.cantidad} comida(s){it.usd !== null ? ` · ${fmtUsd(it.usd)}` : ''}
                    </Text>
                  </View>
                ))}
                {desglose.clave === 'valor' && desglose.descuentoAplicadoUsd > 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                    🏷️ Descuentos aplicados en este período: -{fmtUsd(desglose.descuentoAplicadoUsd)}
                  </Text>
                ) : null}
                {desglose.sinPrecio > 0 ? (
                  <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '700' }}>
                    ⚠️ {desglose.sinPrecio} comida(s) sin precio asignado.
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Top empresas / personas */}
            {desglose.clave !== 'valor' && desglose.top.length > 0 ? (
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6, gap: 3 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>
                  {desglose.clave === 'personas' ? 'TOP PERSONAS / CARNET' : 'TOP EMPRESAS'}
                </Text>
                {desglose.top.map((item, idx) => (
                  <View key={`top-${idx}-${item.nombre}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                    <Text style={{ color: colors.text, fontSize: 12, flex: 1 }} numberOfLines={1}>
                      {idx + 1}. {item.nombre}
                    </Text>
                    <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                      {item.cantidad}
                    </Text>
                  </View>
                ))}
              </View>
            ) : desglose.totalComidas === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 11.5 }}>Sin entregas registradas en esta selección.</Text>
            ) : null}

            {opts.onIrALista && (desglose.clave === 'empresas' || desglose.clave === 'personas') ? (
              <TouchableOpacity
                onPress={() => {
                  opts.onIrALista?.(desglose.clave === 'empresas' ? 'empresas' : 'personas');
                  opts.setDesgloseActivo(null);
                }}
                style={{ alignSelf: 'flex-start', marginTop: 2, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.brand }}
              >
                <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800' }}>
                  Ver listado de {desglose.clave === 'empresas' ? 'empresas' : 'personas'} abajo ↓
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 6, textAlign: 'center' }}>
            💡 Toca cualquier botón de arriba para ver su desglose resumido
          </Text>
        )}
      </Card>
    );
  };

  const renderBarraRango = (conFiltroEmpresa = true) => (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <TouchableOpacity onPress={() => shiftRange(-1)} style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
          <Text style={{ color: colors.brandText, fontWeight: '800' }}>◀</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', marginBottom: 2 }}>Desde</Text>
          <DateField value={from} onChange={setFrom} maxISO={to} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', marginBottom: 2 }}>Hasta</Text>
          <DateField value={to} onChange={setTo} maxISO={hoyIso} />
        </View>
        <TouchableOpacity onPress={() => shiftRange(1)} disabled={to >= hoyIso} style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, opacity: to >= hoyIso ? 0.4 : 1 }}>
          <Text style={{ color: colors.brandText, fontWeight: '800' }}>▶</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm }}>
        {([
          { lbl: 'Hoy', f: hoyIso, t: hoyIso },
          { lbl: 'Ayer', f: addDaysISO(hoyIso, -1), t: addDaysISO(hoyIso, -1) },
          { lbl: 'Semana', f: startOfWeekISO(hoyIso), t: hoyIso },
          { lbl: 'Mes', f: startOfMonthISO(hoyIso), t: hoyIso },
          { lbl: '7d', f: addDaysISO(hoyIso, -6), t: hoyIso },
          { lbl: '30d', f: addDaysISO(hoyIso, -29), t: hoyIso },
        ]).map((p) => {
          const active = from === p.f && to === p.t;
          return (
            <TouchableOpacity
              key={p.lbl}
              onPress={() => { setFrom(p.f); setTo(p.t); }}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: active ? colors.brand : colors.border,
                backgroundColor: active ? colors.brand : colors.surfaceAlt,
              }}
            >
              <Text style={{ color: active ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>{p.lbl}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {conFiltroEmpresa && rangeCompanies.length > 0 ? (
        <View style={{ marginTop: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border }}>
          <TouchableOpacity
            onPress={() => setFiltroEmpresaOpen((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}
          >
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }} numberOfLines={1}>
              🏢 Empresa: <Text style={{ color: companyFilter === 'all' ? colors.muted : colors.brandText, fontWeight: '800' }}>{rangeCompanyName}</Text>
            </Text>
            <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
              {filtroEmpresaOpen ? '▲ Ocultar' : `▼ Filtrar (${rangeCompanies.length})`}
            </Text>
          </TouchableOpacity>
          {filtroEmpresaOpen ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs }}>
              <TouchableOpacity
                onPress={() => { setCompanyFilter('all'); setFiltroEmpresaOpen(false); }}
                style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: companyFilter === 'all' ? colors.brand : colors.border, backgroundColor: companyFilter === 'all' ? colors.brand : colors.surfaceAlt }}
              >
                <Text style={{ color: companyFilter === 'all' ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>Todas</Text>
              </TouchableOpacity>
              {rangeCompanies.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => { setCompanyFilter(c.id); setFiltroEmpresaOpen(false); }}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: companyFilter === c.id ? colors.brand : colors.border, backgroundColor: companyFilter === c.id ? colors.brand : colors.surfaceAlt }}
                >
                  <Text style={{ color: companyFilter === c.id ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );

  const renderSelectorLista = (
    activa: 'empresas' | 'personas',
    setActiva: (v: 'empresas' | 'personas') => void,
    countEmp: number,
    countPers: number,
    busq: string,
    setBusq: (v: string) => void,
    mostrarPersonas = true,
  ) => (
    <View style={{ gap: spacing.xs, marginTop: spacing.xs, marginBottom: spacing.xs }}>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        <TouchableOpacity
          onPress={() => setActiva('empresas')}
          style={{
            flex: 1,
            paddingVertical: 8,
            borderRadius: radius.md,
            alignItems: 'center',
            backgroundColor: activa === 'empresas' ? colors.brand : colors.surface,
            borderWidth: 1,
            borderColor: activa === 'empresas' ? colors.brand : colors.border,
          }}
        >
          <Text style={{ color: activa === 'empresas' ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
            🏢 Empresas ({countEmp})
          </Text>
        </TouchableOpacity>
        {mostrarPersonas ? (
          <TouchableOpacity
            onPress={() => setActiva('personas')}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: radius.md,
              alignItems: 'center',
              backgroundColor: activa === 'personas' ? colors.brand : colors.surface,
              borderWidth: 1,
              borderColor: activa === 'personas' ? colors.brand : colors.border,
            }}
          >
            <Text style={{ color: activa === 'personas' ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
              👤 Personas ({countPers})
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <TextInput
          value={busq}
          onChangeText={setBusq}
          placeholder={activa === 'empresas' ? '🔎 Buscar empresa…' : '🔎 Buscar persona o cédula…'}
          placeholderTextColor={colors.muted}
          style={{
            flex: 1,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.sm,
            paddingVertical: 8,
            color: colors.text,
            backgroundColor: colors.surface,
            fontSize: 13,
          }}
        />
        {busq.trim() ? (
          <TouchableOpacity
            onPress={() => setBusq('')}
            style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
          >
            <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <ConfigBanner />
      {loadError || rangeError ? (
        <View style={{ borderWidth: 1, borderColor: '#DC2626', backgroundColor: '#FEF2F2', borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: '#991B1B', fontWeight: '700' }}>⚠️ {loadError ?? rangeError}</Text>
        </View>
      ) : null}

      <SectionTitle>🍽️ Cocina y Distribución de comida</SectionTitle>
      <CocinaNavSwitcher active="comida" />

      {/* Opción 1: pestañas 100% simétricas (4 iguales en 1 fila en PC/tablet, 2×2 exacto en teléfono) */}
      {(() => {
        const filasPestanas = esPantallaAncha
          ? [pestanas]
          : pestanas.reduce<typeof pestanas[]>((acc, p, i) => {
              if (i % 2 === 0) acc.push([p]);
              else acc[acc.length - 1].push(p);
              return acc;
            }, []);
        return (
          <View style={{ gap: 6, marginBottom: spacing.sm }}>
            {filasPestanas.map((fila, idx) => (
              <View key={`tabs-row-${idx}`} style={{ flexDirection: 'row', gap: 6 }}>
                {fila.map((p) => {
                  const active = tab === p.key;
                  return (
                    <TouchableOpacity
                      key={p.key}
                      onPress={() => setTab(p.key)}
                      style={{
                        flex: 1,
                        flexBasis: 0,
                        minWidth: 0,
                        paddingVertical: 10,
                        paddingHorizontal: spacing.xs,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: active ? colors.brand : colors.surface,
                        borderWidth: 1,
                        borderColor: active ? colors.brand : colors.border,
                      }}
                    >
                      <Text style={{ color: active ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                        {p.icon} {p.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        );
      })()}

      {/* ═══════════════════ PESTAÑA 1: 📅 HOY / POR RANGO ═══════════════════ */}
      {tab === 'hoy' ? (
        <>
          {/* Selector de modo: Un día o Por rango de fechas */}
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
            {([
              { key: 'dia' as const, label: '📅 Un día' },
              { key: 'rango' as const, label: '📆 Por rango de fechas' },
            ]).map((m) => {
              const active = modoFechaHoy === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => {
                    setModoFechaHoy(m.key);
                    setDesgloseHeroDia(null);
                  }}
                  style={{
                    flex: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    paddingVertical: 7,
                    paddingHorizontal: spacing.xs,
                    borderRadius: radius.md,
                    alignItems: 'center',
                    backgroundColor: active ? colors.brand : colors.surface,
                    borderWidth: 1,
                    borderColor: active ? colors.brand : colors.border,
                  }}
                >
                  <Text style={{ color: active ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {modoFechaHoy === 'dia' ? (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <TouchableOpacity onPress={() => shiftDay(-1)} style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800' }}>◀</Text>
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <DateField value={date} onChange={setDate} maxISO={hoyIso} />
                </View>
                <TouchableOpacity onPress={() => shiftDay(1)} disabled={date >= hoyIso} style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, opacity: date >= hoyIso ? 0.4 : 1 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800' }}>▶</Text>
                </TouchableOpacity>
                {date !== hoyIso ? (
                  <TouchableOpacity
                    onPress={() => setDate(hoyIso)}
                    style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.brand }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>Hoy</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>
          ) : (
            renderBarraRango(false)
          )}

          {modoFechaHoy === 'rango' && rangeLoading ? (
            <Loading />
          ) : modoFechaHoy === 'rango' ? (
            <>
              {(() => {
                const propHoyRng = proporcionesTurnosComida(hoyRangoByMeal, MEALS);
                return renderHeroResumen({
                  totalEmp: hoyRangoEmpTotal,
                  totalPers: rangePersonsTotal,
                  celdasComida: propHoyRng.map((m) =>
                    kpi(m.label, m.cantidad, m.color, m.icon, m.pct, {
                      activo: desgloseHeroDia === m.key,
                      onPress: () => setDesgloseHeroDia((prev) => (prev === m.key ? null : (m.key as ClaveDesgloseHero))),
                    }),
                  ),
                  valor: valorHoyRango,
                  etiquetaPeriodo:
                    from === to
                      ? `Entregas del ${niceDay(from)}`
                      : `Entregas del ${from.split('-').reverse().join('/')} al ${to.split('-').reverse().join('/')}`,
                  turnosProporcion: propHoyRng,
                  desgloseActivo: desgloseHeroDia,
                  setDesgloseActivo: setDesgloseHeroDia,
                  entregasEmpresa: rangeRows,
                  entregasPersona: rangePersons,
                  onIrALista: setVistaListaDia,
                });
              })()}

              {/* Botones directos de Informe PDF del rango: Resumido y Detallado */}
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => generarPdfHoy('resumido')}
                  disabled={!!pdfHoyBusy || !!rangeError || (hoyRangoEmpTotal + rangePersonsTotal === 0)}
                  style={{
                    flex: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    backgroundColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !!pdfHoyBusy || !!rangeError || (hoyRangoEmpTotal + rangePersonsTotal === 0) ? 0.5 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                    {pdfHoyBusy === 'resumido' ? 'Generando…' : '📄 PDF Resumido'}
                  </Text>
                  <Text style={{ color: colors.brandContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                    KPIs · Días · Empresas ({hoyRangoByCompany.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => generarPdfHoy('detallado')}
                  disabled={!!pdfHoyBusy || !!rangeError || (hoyRangoEmpTotal + rangePersonsTotal === 0)}
                  style={{
                    flex: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    backgroundColor: colors.accent,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !!pdfHoyBusy || !!rangeError || (hoyRangoEmpTotal + rangePersonsTotal === 0) ? 0.5 : 1,
                  }}
                >
                  <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                    {pdfHoyBusy === 'detallado' ? 'Generando…' : '📑 PDF Detallado'}
                  </Text>
                  <Text style={{ color: colors.accentContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                    Todo + Personas ({rangeByPerson.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {renderSelectorLista(
                vistaListaDia,
                setVistaListaDia,
                hoyRangoByCompany.length,
                rangeByPerson.length,
                busqDia,
                setBusqDia,
              )}

              {vistaListaDia === 'empresas' ? (
                hoyRangoEmpresasFiltradas.length === 0 ? (
                  <EmptyState
                    title={busqDia ? 'Sin coincidencias' : 'Sin comidas por empresa en este rango'}
                    subtitle={busqDia ? 'Prueba con otro nombre de empresa.' : 'Elige otras fechas para ver las entregas por empresa.'}
                  />
                ) : (
                  hoyRangoEmpresasFiltradas.map((g) => (
                    <Card key={`hr-emp-${g.name}`}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={1}>🏢 {g.name}</Text>
                        <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 2 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>{g.total}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                        {COMPANY_MEALS.filter((m) => (g.by[m.key] || 0) > 0).map((m) => (
                          <Text key={m.key} style={{ color: colors.muted, fontSize: 11.5 }}>
                            {m.icon} <Text style={{ color: colors.text, fontWeight: '800' }}>{g.by[m.key]}</Text>
                          </Text>
                        ))}
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>📆 {g.days.size} día(s)</Text>
                      </View>
                    </Card>
                  ))
                )
              ) : hoyRangoPersonasFiltradas.length === 0 ? (
                <EmptyState
                  title={busqDia ? 'Sin coincidencias' : 'Sin entregas individuales en este rango'}
                  subtitle={busqDia ? 'Prueba con otro nombre o cédula.' : 'No se registró distribución por carnet en las fechas elegidas.'}
                />
              ) : (
                <>
                  {hoyRangoPersonasFiltradas.slice(0, limitePersDia).map((p) => (
                    <Card key={`hr-per-${p.cedula || p.name}-${p.total}`}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5, flex: 1 }} numberOfLines={1}>👤 {p.name}</Text>
                        <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>{p.total}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                        {p.cedula ? <Text style={{ color: colors.muted, fontSize: 11 }}>C.I {p.cedula}</Text> : null}
                        {COMPANY_MEALS.filter((m) => (p.by[m.key] || 0) > 0).map((m) => (
                          <Text key={m.key} style={{ color: colors.muted, fontSize: 11.5 }}>
                            {m.icon} <Text style={{ color: colors.text, fontWeight: '800' }}>{p.by[m.key]}</Text>
                          </Text>
                        ))}
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>📆 {p.days.size} d</Text>
                      </View>
                    </Card>
                  ))}
                  {hoyRangoPersonasFiltradas.length > limitePersDia ? (
                    <TouchableOpacity
                      onPress={() => setLimitePersDia((n) => n + 30)}
                      style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center', marginTop: spacing.xs }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                        Ver más personas ({hoyRangoPersonasFiltradas.length - limitePersDia} restantes)
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              )}
              <View style={{ height: spacing.xl }} />
            </>
          ) : (
            <>

          {(() => {
            const propDia = proporcionesTurnosComida(dayByMeal, MEALS);
            const compDia = compararDiaComida(companyTotal + totalMeals, ayerTotal);
            return renderHeroResumen({
              totalEmp: companyTotal,
              totalPers: totalMeals,
              celdasComida: propDia.map((m) =>
                kpi(m.label, m.cantidad, m.color, m.icon, m.pct, {
                  activo: desgloseHeroDia === m.key,
                  onPress: () => setDesgloseHeroDia((prev) => (prev === m.key ? null : (m.key as ClaveDesgloseHero))),
                }),
              ),
              valor: valorDia,
              etiquetaPeriodo: date === hoyIso ? 'Entregas de hoy' : `Entregas del ${niceDay(date)}`,
              comparativa: compDia,
              turnosProporcion: propDia,
              desgloseActivo: desgloseHeroDia,
              setDesgloseActivo: setDesgloseHeroDia,
              entregasEmpresa: companyMeals,
              entregasPersona: rows,
              onIrALista: setVistaListaDia,
            });
          })()}

          {/* Botones directos de Informe PDF del día: Resumido y Detallado */}
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
            <TouchableOpacity
              onPress={() => generarPdfHoy('resumido')}
              disabled={!!pdfHoyBusy || (companyTotal + totalMeals === 0)}
              style={{
                flex: 1,
                flexBasis: 0,
                minWidth: 0,
                backgroundColor: colors.brand,
                borderRadius: radius.md,
                paddingVertical: spacing.sm + 2,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !!pdfHoyBusy || (companyTotal + totalMeals === 0) ? 0.5 : 1,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                {pdfHoyBusy === 'resumido' ? 'Generando…' : '📄 PDF Resumido'}
              </Text>
              <Text style={{ color: colors.brandContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                KPIs · Turnos · Empresas ({companyGroups.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => generarPdfHoy('detallado')}
              disabled={!!pdfHoyBusy || (companyTotal + totalMeals === 0)}
              style={{
                flex: 1,
                flexBasis: 0,
                minWidth: 0,
                backgroundColor: colors.accent,
                borderRadius: radius.md,
                paddingVertical: spacing.sm + 2,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !!pdfHoyBusy || (companyTotal + totalMeals === 0) ? 0.5 : 1,
              }}
            >
              <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                {pdfHoyBusy === 'detallado' ? 'Generando…' : '📑 PDF Detallado'}
              </Text>
              <Text style={{ color: colors.accentContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                Todo + Personas ({byPerson.length})
              </Text>
            </TouchableOpacity>
          </View>

          {/* Opción 3: Listados limpios por pestaña interna + buscador + tarjetas compactas */}
          {renderSelectorLista(
            vistaListaDia,
            setVistaListaDia,
            companyGroups.length,
            byPerson.length,
            busqDia,
            setBusqDia,
          )}

          {vistaListaDia === 'empresas' ? (
            empresasDiaFiltradas.length === 0 ? (
              <EmptyState
                title={busqDia ? 'Sin coincidencias' : 'Sin comidas por empresa este día'}
                subtitle={busqDia ? 'Prueba con otro nombre de empresa.' : 'Escanea el QR de una empresa para registrar sus comidas.'}
              />
            ) : (
              empresasDiaFiltradas.map((g) => {
                const key = `emp-dia-${g.name}`;
                const abierto = !!expandidosDia[key];
                const turnosActivos = COMPANY_MEALS.filter((mt) => (g.meals[mt.key]?.delivered || 0) > 0);
                return (
                  <Card key={g.name}>
                    <TouchableOpacity onPress={() => toggleExpDia(key)} activeOpacity={0.75}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={1}>
                          🏢 {g.name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 2 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                              {g.total}
                            </Text>
                          </View>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>{abierto ? '▲' : '▼'}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {turnosActivos.map((mt) => (
                          <View key={mt.key} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                            <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>
                              {mt.icon} {g.meals[mt.key].delivered}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </TouchableOpacity>
                    {abierto ? (
                      <View style={{ marginTop: spacing.xs }}>
                        {turnosActivos.map((mt) => {
                          const cm = g.meals[mt.key];
                          return (
                            <View key={mt.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border }}>
                              <Text style={{ color: colors.text, fontSize: 12.5 }}>{mt.icon} {mt.label}</Text>
                              <Text style={{ color: colors.muted, fontSize: 11.5, textAlign: 'right', flex: 1, marginLeft: spacing.sm }}>
                                <Text style={{ color: colors.success, fontWeight: '800' }}>{cm.delivered}</Text> entregadas{cm.usd > 0 ? ` · ${fmtUsd(cm.usd)}` : ''} · {cm.count} entrega(s){cm.lastAt ? ` · ${caracasClock(cm.lastAt)}` : ''}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </Card>
                );
              })
            )
          ) : personasDiaFiltradas.length === 0 ? (
            <EmptyState
              title={busqDia ? 'Sin coincidencias' : 'Sin entregas individuales este día'}
              subtitle={busqDia ? 'Prueba con otro nombre.' : 'No se registró distribución por carnet en la fecha elegida.'}
            />
          ) : (
            <>
              {personasDiaFiltradas.slice(0, limitePersDia).map((p) => {
                const key = `per-dia-${p.name}-${p.total}`;
                const abierto = !!expandidosDia[key];
                const byMealP: Record<string, number> = {};
                p.items.forEach((d) => {
                  const mk = d.meal_type || 'otros';
                  byMealP[mk] = (byMealP[mk] || 0) + (Number(d.meals) || 0);
                });
                return (
                  <Card key={p.name + p.total}>
                    <TouchableOpacity onPress={() => toggleExpDia(key)} activeOpacity={0.75}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
                          👤 {p.name}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          {COMPANY_MEALS.filter((m) => (byMealP[m.key] || 0) > 0).map((m) => (
                            <Text key={m.key} style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>
                              {m.icon}{byMealP[m.key]}
                            </Text>
                          ))}
                          <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                            <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                              {p.total}
                            </Text>
                          </View>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>{abierto ? '▲' : '▼'}</Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                    {abierto ? (
                      <View style={{ marginTop: spacing.xs }}>
                        {p.items.map((d) => (
                          <View key={d.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border }}>
                            <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
                              🍽️ {d.meal_type ? mealLabel(d.meal_type) : `${d.meals} comida(s)`} · {caracasClock(d.delivered_at)}{d.created_by_name ? ` · por ${d.created_by_name}` : ''}{d.note ? ` · ${d.note}` : ''}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </Card>
                );
              })}
              {personasDiaFiltradas.length > limitePersDia ? (
                <TouchableOpacity
                  onPress={() => setLimitePersDia((n) => n + 30)}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center', marginTop: spacing.xs }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                    Ver más personas ({personasDiaFiltradas.length - limitePersDia} restantes)
                  </Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
          <View style={{ height: spacing.xl }} />
            </>
          )}
        </>
      ) : null}

      {/* ═══════════════════ PESTAÑA 2: 💵 COBRO Y PRECIOS ═══════════════════ */}
      {tab === 'cobro' ? (
        <>
          {renderBarraRango(true)}
          {rangeLoading ? (
            <Loading />
          ) : (rangeRows.length === 0 && rangePersons.length === 0) ? (
            <EmptyState title="Sin entregas en este rango" subtitle="No hay comidas registradas en las fechas elegidas para calcular cobro." />
          ) : (
            <>
              {canCobro && !rangeError ? (
                <CobroComidasResumen
                  desde={from}
                  hasta={to}
                  hoy={caracasToday()}
                  empresas={rangeRows}
                  personas={rangePersons}
                  filtroEmpresa={companyFilter}
                  canEdit={canCobro}
                  usuarioId={session?.user?.id ?? null}
                  usuarioNombre={fullName ?? null}
                  abiertaPorDefecto
                  sinPlegable
                />
              ) : null}
            </>
          )}
          <View style={{ height: spacing.xl }} />
        </>
      ) : null}

      {/* ═══════════════════ PESTAÑA 3: 📊 REPORTES Y BITÁCORA ═══════════════════ */}
      {tab === 'reportes' ? (
        <>
          {renderBarraRango(true)}

          {rangeLoading ? (
            <Loading />
          ) : (rangeRows.length === 0 && rangePersons.length === 0) ? (
            <EmptyState title="Sin entregas en este rango" subtitle="No hay comidas registradas (por empresa ni por persona) en las fechas elegidas." />
          ) : (
            <>
              {(() => {
                const rangoByMeal: Record<string, number> = {};
                MEALS.forEach((m) => { rangoByMeal[m.key] = (rangeTotals.by[m.key] || 0) + (rangePersonsByMeal[m.key] || 0); });
                const propRango = proporcionesTurnosComida(rangoByMeal, MEALS);
                const pctPorKey: Record<string, number> = {};
                propRango.forEach((p) => { pctPorKey[p.key] = p.pct; });
                return renderHeroResumen({
                  totalEmp: rangeTotals.total,
                  totalPers: rangePersonsTotal,
                  celdasComida: MEALS.map((m) => kpi(m.label, (rangeTotals.by[m.key] || 0) + (rangePersonsByMeal[m.key] || 0), m.color, m.icon, pctPorKey[m.key], {
                    activo: desgloseHeroRango === m.key,
                    onPress: () => setDesgloseHeroRango((prev) => (prev === m.key ? null : (m.key as ClaveDesgloseHero))),
                  })),
                  valor: valorRango,
                  etiquetaPeriodo: from === to ? `Resumen del ${niceDay(from)}` : `Resumen del ${from.split('-').reverse().join('/')} al ${to.split('-').reverse().join('/')}`,
                  turnosProporcion: propRango,
                  desgloseActivo: desgloseHeroRango,
                  setDesgloseActivo: setDesgloseHeroRango,
                  entregasEmpresa: rangeFiltered,
                  entregasPersona: companyFilter === 'all' ? rangePersons : [],
                  onIrALista: companyFilter === 'all' ? setVistaListaRango : undefined,
                });
              })()}

              {/* Botones rápidos de Informe PDF del rango: Resumido y Detallado */}
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => generarPdfHoy('resumido', {
                    desde: from,
                    hasta: to,
                    empresas: rangeFiltered,
                    personas: companyFilter === 'all' ? rangePersons : [],
                  })}
                  disabled={!!pdfHoyBusy || !!rangeError || (rangeTotals.total + (companyFilter === 'all' ? rangePersonsTotal : 0) === 0)}
                  style={{
                    flex: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    backgroundColor: colors.brand,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !!pdfHoyBusy || !!rangeError || (rangeTotals.total + (companyFilter === 'all' ? rangePersonsTotal : 0) === 0) ? 0.5 : 1,
                  }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                    {pdfHoyBusy === 'resumido' ? 'Generando…' : '📄 PDF Resumido'}
                  </Text>
                  <Text style={{ color: colors.brandContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                    KPIs · Días · Empresas ({rangeByCompany.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => generarPdfHoy('detallado', {
                    desde: from,
                    hasta: to,
                    empresas: rangeFiltered,
                    personas: companyFilter === 'all' ? rangePersons : [],
                  })}
                  disabled={!!pdfHoyBusy || !!rangeError || (rangeTotals.total + (companyFilter === 'all' ? rangePersonsTotal : 0) === 0)}
                  style={{
                    flex: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    backgroundColor: colors.accent,
                    borderRadius: radius.md,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: !!pdfHoyBusy || !!rangeError || (rangeTotals.total + (companyFilter === 'all' ? rangePersonsTotal : 0) === 0) ? 0.5 : 1,
                  }}
                >
                  <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 13 }} numberOfLines={1}>
                    {pdfHoyBusy === 'detallado' ? 'Generando…' : '📑 PDF Detallado'}
                  </Text>
                  <Text style={{ color: colors.accentContrast, opacity: 0.9, fontSize: 10.5, marginTop: 2, textAlign: 'center' }} numberOfLines={1}>
                    Todo + Personas ({companyFilter === 'all' ? rangeByPerson.length : 0})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Botón principal de Reporte PDF / Excel personalizado */}
              <TouchableOpacity
                onPress={abrirReporte}
                disabled={!!rangeError}
                style={{ backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', opacity: rangeError ? 0.5 : 1 }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 14 }}>📄 Reporte PDF / 📥 Excel personalizado</Text>
                <Text style={{ color: colors.accentContrast, opacity: 0.9, fontSize: 11, marginTop: 2 }}>
                  Plantillas 1 clic · Empresas · Carnets · Grupales · Gráfico diario · Excel
                </Text>
              </TouchableOpacity>

              {canEditar ? <ComidaMovimientos desde={from} hasta={to} platos={platos} /> : null}

              {/* Historial día por día cuando hay una empresa específica seleccionada */}
              {companyFilter !== 'all' ? (
                <>
                  <SectionTitle>📅 Historial día por día · {rangeCompanyName}</SectionTitle>
                  {rangeHistory.map((h) => {
                    const dayTotal = COMPANY_MEALS.reduce((a, m) => a + (h.meals[m.key]?.delivered || 0), 0);
                    return (
                      <Card key={h.date}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, textTransform: 'capitalize' }}>{niceDay(h.date)}</Text>
                          <Text style={{ color: colors.brandText, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>{dayTotal} comida(s)</Text>
                        </View>
                        {COMPANY_MEALS.filter((m) => !!h.meals[m.key]).map((m) => {
                          const cm = h.meals[m.key];
                          return (
                            <View key={m.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border }}>
                              <Text style={{ color: colors.text, fontSize: 12.5 }}>{m.icon} {m.label}</Text>
                              <Text style={{ color: colors.muted, fontSize: 11.5, textAlign: 'right', flex: 1, marginLeft: spacing.sm }}>
                                <Text style={{ color: colors.success, fontWeight: '800' }}>{cm.delivered}</Text> entregadas{cm.entregas > 1 ? ` · ${cm.entregas} entregas` : ''}{cm.lastAt ? ` · ${caracasClock(cm.lastAt)}` : ''}{cm.quien ? ` · ${cm.quien}` : ''}
                              </Text>
                            </View>
                          );
                        })}
                      </Card>
                    );
                  })}
                </>
              ) : (
                <>
                  {renderSelectorLista(
                    vistaListaRango,
                    setVistaListaRango,
                    rangeByCompany.length,
                    rangeByPerson.length,
                    busqRango,
                    setBusqRango,
                    true,
                  )}

                  {vistaListaRango === 'empresas' ? (
                    empresasRangoFiltradas.length === 0 ? (
                      <EmptyState title="Sin empresas que coincidan" subtitle="Prueba limpiar el buscador o cambiar las fechas." />
                    ) : (
                      empresasRangoFiltradas.map((g) => (
                        <Card key={g.name}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 }} numberOfLines={1}>🏢 {g.name}</Text>
                            <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 2 }}>
                              <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>{g.total}</Text>
                            </View>
                          </View>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                            {MEALS.filter((m) => (g.by[m.key] || 0) > 0).map((m) => (
                              <Text key={m.key} style={{ color: colors.muted, fontSize: 11.5 }}>
                                {m.icon} <Text style={{ color: colors.text, fontWeight: '800' }}>{g.by[m.key]}</Text>
                              </Text>
                            ))}
                            <Text style={{ color: colors.muted, fontSize: 11.5 }}>📆 {g.days.size} día(s)</Text>
                          </View>
                        </Card>
                      ))
                    )
                  ) : personasRangoFiltradas.length === 0 ? (
                    <EmptyState title="Sin personas que coincidan" subtitle="Prueba con otro nombre o cédula." />
                  ) : (
                    <>
                      {personasRangoFiltradas.slice(0, limitePersRango).map((p) => {
                        const key = `per-rng-${p.cedula || p.name}-${p.total}`;
                        const abierto = !!expandidosRango[key];
                        return (
                          <Card key={(p.cedula || p.name) + p.total}>
                            <TouchableOpacity onPress={() => toggleExpRango(key)} activeOpacity={0.75}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5, flex: 1 }} numberOfLines={1}>
                                  👤 {p.name}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <View style={{ backgroundColor: colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>{p.total}</Text>
                                  </View>
                                  <Text style={{ color: colors.muted, fontSize: 11 }}>{abierto ? '▲' : '▼'}</Text>
                                </View>
                              </View>
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                                {p.cedula ? <Text style={{ color: colors.muted, fontSize: 11 }}>C.I {p.cedula}</Text> : null}
                                {MEALS.filter((m) => (p.by[m.key] || 0) > 0).map((m) => (
                                  <Text key={m.key} style={{ color: colors.muted, fontSize: 11.5 }}>
                                    {m.icon} <Text style={{ color: colors.text, fontWeight: '800' }}>{p.by[m.key]}</Text>
                                  </Text>
                                ))}
                                <Text style={{ color: colors.muted, fontSize: 11.5 }}>📆 {p.days.size} d</Text>
                              </View>
                            </TouchableOpacity>
                            {abierto ? (
                              <View style={{ marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                                {MEALS.map((m) => (
                                  <Text key={m.key} style={{ color: colors.muted, fontSize: 12 }}>
                                    {m.icon} {m.label}: <Text style={{ color: colors.text, fontWeight: '800' }}>{p.by[m.key] || 0}</Text>
                                  </Text>
                                ))}
                              </View>
                            ) : null}
                          </Card>
                        );
                      })}
                      {personasRangoFiltradas.length > limitePersRango ? (
                        <TouchableOpacity
                          onPress={() => setLimitePersRango((n) => n + 30)}
                          style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center', marginTop: spacing.xs }}
                        >
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                            Ver más personas ({personasRangoFiltradas.length - limitePersRango} restantes)
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </>
                  )}
                </>
              )}
            </>
          )}
          <View style={{ height: spacing.xl }} />
        </>
      ) : null}

      {/* ═══════════════════ PESTAÑA 4: 🧊 HIELO Y AGUA ═══════════════════ */}
      {tab === 'hielo_agua' ? (
        <ComidaHieloAguaPanel
          canWrite={canHieloAgua}
          usuarioId={session?.user?.id ?? null}
          usuarioNombre={fullName ?? null}
          refreshKey={hieloAguaRefreshKey}
        />
      ) : null}

      {/* ═══════════════════ PESTAÑA 5: 🛠️ GESTIÓN Y QR ═══════════════════ */}
      {tab === 'gestion' ? (
        <>
          <Card>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
              FECHA ACTIVA PARA EDICIONES Y CUPOS GRUPALES
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <TouchableOpacity onPress={() => shiftDay(-1)} style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
                <Text style={{ color: colors.brandText, fontWeight: '800' }}>◀</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <DateField value={date} onChange={setDate} maxISO={hoyIso} />
              </View>
              <TouchableOpacity onPress={() => shiftDay(1)} disabled={date >= hoyIso} style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, opacity: date >= hoyIso ? 0.4 : 1 }}>
                <Text style={{ color: colors.brandText, fontWeight: '800' }}>▶</Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* Carnets grupales (QR grupal) */}
          <ComidaQrGruposPanel
            canEdit={canHieloAgua}
            usuarioId={session?.user?.id ?? null}
            usuarioNombre={fullName ?? null}
            fecha={date}
            entregasDia={rows}
          />

          {/* QR por empresa con buscador */}
          <Plegable
            titulo="🖼️ QR por empresa (imágenes)"
            resumen={`${companiesCocina.length} empresa(s) activa(s) · descargar para imprimir`}
            abiertaPorDefecto={false}
          >
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
              Descarga el QR de cada empresa como imagen (logo + QR + nombre) para imprimir y pegar. Las empresas desactivadas o ocultas en cocina no aparecen.
            </Text>
            {companiesCocina.length > 5 ? (
              <TextInput
                value={busqQrEmp}
                onChangeText={setBusqQrEmp}
                placeholder="🔎 Buscar empresa…"
                placeholderTextColor={colors.muted}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 7,
                  color: colors.text,
                  backgroundColor: colors.surfaceAlt,
                  fontSize: 13,
                  marginBottom: spacing.xs,
                }}
              />
            ) : null}
            {companiesCocina.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12 }}>No hay empresas activas.</Text>
            ) : (() => {
              const filaQr = (c: { id: string; name: string }) => (
                <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Text style={{ color: colors.text, fontSize: 13, flex: 1 }} numberOfLines={1}>🏢 {c.name}</Text>
                  <TouchableOpacity
                    onPress={() => downloadCompanyQr(c)}
                    disabled={qrBusy === c.id}
                    style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: qrBusy === c.id ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>{qrBusy === c.id ? 'Generando…' : '🖼️ Descargar QR'}</Text>
                  </TouchableOpacity>
                </View>
              );
              return busqQrEmp.trim()
                ? empresasQrFiltradas.map((c) => filaQr(c))
                : companiesCocina.map((c) => filaQr(c));
            })()}
          </Plegable>

          {/* Agregar o corregir entregas del día */}
          {canEditar ? (
            <ComidaEditor
              fecha={date}
              hoy={caracasToday()}
              entregasEmpresa={companyMeals}
              entregasPersona={rows}
              empresas={companiesCocina}
              usuario={{ id: session?.user?.id ?? null, nombre: fullName }}
              platos={platos}
              onCambio={() => { load(true); cargarPlatosCatalogo(); }}
            />
          ) : null}

          {/* Empresas ocultas en cocina */}
          {canEditar ? (
            <EmpresasOcultasCocina
              empresas={companies}
              ocultas={ocultasCocina.ocultas}
              filas={ocultasCocina.filas}
              sinTabla={ocultasCocina.sinTabla}
              onCambio={ocultasCocina.recargar}
            />
          ) : null}

          <View style={{ height: spacing.xl }} />
        </>
      ) : null}

      {/* El reporte con opciones. Recibe lo que la pantalla YA trajo del rango:
          así el papel y lo que se ve arriba nunca pueden discrepar. */}
      <ComidaReporteModal
        visible={reporteOpen}
        onClose={() => setReporteOpen(false)}
        entregasEmpresa={rangeRows}
        entregasPersona={rangePersons}
        precios={precios}
        platos={platos}
        puedeVerMontos={canCobro}
        desdeInicial={from}
        hastaInicial={to}
        hoy={caracasToday()}
        empresaInicial={companyFilter}
      />
    </Screen>
  );
}
