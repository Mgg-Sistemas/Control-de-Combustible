import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, useWindowDimensions } from 'react-native';
import { Screen, Card, SectionTitle, EmptyState, Loading, Badge } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { TankLevel as TankGauge } from '../components/TankLevel'; // rediseño: medidor con marca de umbral (el tipo TankLevel viene de types/database)
import { AsistenciaButton } from '../components/AsistenciaButton';
import { useTable } from '../hooks/useTable';
import { supabase, selectAllRows } from '../lib/supabase';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { TankLevel } from '../types/database';
// Fórmula CANÓNICA de horas del día (la misma que usa el Reporte del día por empresa y
// el Informe por jornada): suma jornadas EN CURSO desde el inicio nominal del turno.
import { horasTurnoDelDia } from '../lib/hours';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { caracasParts } from '../lib/jornada';
import { fetchAveriaCat, fetchJornadaCat, fetchInspByShift, bucketMachineStatus, makeLiveStatusOf } from '../lib/machineLiveStatus';

const money = (n: number) => `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// Paleta para las barras de empresas.
const PALETTE = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#7C3AED', '#0891B2', '#DB2777', '#65A30D', '#EA580C', '#0D9488'];

function todayISO(): string {
  // Fecha de HOY según la hora de Caracas (no la zona horaria del dispositivo).
  return caracasParts(new Date()).iso;
}
/** Rango [desde, hasta] según el modo (día de hoy / mes actual / año actual). */
function rangeForMode(mode: 'dia' | 'mes' | 'anio'): [string, string] {
  const to = todayISO();
  const [y, m] = to.split('-');
  if (mode === 'dia') return [to, to];
  if (mode === 'mes') return [`${y}-${m}-01`, to];
  return [`${y}-01-01`, to];
}

/** Tarjeta de métrica: se puede tocar para ir al módulo con la info real. */
function StatCard({ label, value, color, onPress, flex = 1 }: { label: string; value: React.ReactNode; color: string; onPress?: () => void; flex?: number }) {
  const { colors } = useTheme();
  const inner = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
        {onPress ? <Text style={{ color: colors.muted, fontSize: 12 }}>›</Text> : null}
      </View>
      <Text style={{ fontSize: 20, fontWeight: '700', color }}>{value}</Text>
    </>
  );
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={{ flex }}>
        <Card>{inner}</Card>
      </TouchableOpacity>
    );
  }
  return <Card style={{ flex }}>{inner}</Card>;
}

/** Formatea horas con separador de miles: 2.916 h. */
const fmtHoras = (n: number) => `${Number(n.toFixed(Number.isInteger(n) ? 0 : 1)).toLocaleString('es-VE')} h`;

/** Gráfica de barras horizontales (sin librerías): cada empresa con su valor. */
function BarChart({ data, fmt = money }: { data: { label: string; value: number; color: string }[]; fmt?: (n: number) => string }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: spacing.sm }}>
      {data.map((d, i) => (
        <View key={d.label}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
            <Text numberOfLines={1} style={{ color: colors.text, fontWeight: i === 0 ? '800' : '600', fontSize: 13, flex: 1, paddingRight: spacing.sm }}>
              {i === 0 ? '🥇 ' : `${i + 1}. `}{d.label}
            </Text>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{fmt(d.value)}</Text>
          </View>
          <View style={{ height: 12, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, overflow: 'hidden' }}>
            <View style={{ height: 12, width: `${Math.max(2, (d.value / max) * 100)}%`, backgroundColor: d.color, borderRadius: radius.pill }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function DashboardScreen({ navigation }: any) {
  const { colors } = useTheme();
  const { role, canSee } = useAuth();
  const { width: screenWidth } = useWindowDimensions();
  const isMobile = screenWidth < 680;

  if (role !== 'admin' && !canSee('inicio')) {
    return (
      <Screen>
        <Card style={{ marginVertical: spacing.md, padding: spacing.lg, alignItems: 'center' }}>
          <Text style={{ fontSize: 36, marginBottom: spacing.sm }}>🔒</Text>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18, marginBottom: spacing.xs, textAlign: 'center' }}>
            Acceso Restringido a Inicio
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', maxWidth: 400, marginBottom: spacing.md }}>
            Tu usuario no tiene asignado el permiso para visualizar las métricas y gráficos del panel de inicio.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('More', { screen: 'MoreMenu' })}
            style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
          >
            <Text style={{ color: colors.brandContrast, fontWeight: '700', fontSize: 13 }}>
              ☰ Ir al Menú de Módulos
            </Text>
          </TouchableOpacity>
        </Card>
      </Screen>
    );
  }

  const { data: tanks, loading } = useTable<TankLevel>('tank_levels', { realtimeFrom: ['stock_movements', 'tanks', 'dispatches', 'fuel_intakes', 'transfers'] });

  const [activeMachines, setActiveMachines] = useState<number | null>(null);
  // Detalle de las máquinas activas (con ronda) agrupadas por empresa.
  const [activeByCompany, setActiveByCompany] = useState<{ company: string; items: { code: string; serial: string | null; tipo: string | null }[] }[]>([]);
  const [showActive, setShowActive] = useState(false);
  const [activeLocations, setActiveLocations] = useState<number | null>(null);
  const [activeAssets, setActiveAssets] = useState<number | null>(null);
  const [states, setStates] = useState<{ op: number; ave: number; ret: number; esp: number; tra: number } | null>(null);

  // Gráfica de ingreso por empresa + modo (día / mes / año).
  const [chartMode, setChartMode] = useState<'dia' | 'mes' | 'anio'>('mes');
  const chartModeRef = useRef(chartMode);
  chartModeRef.current = chartMode;
  const [chart, setChart] = useState<{ label: string; value: number; color: string }[] | null>(null);
  const [chartTotal, setChartTotal] = useState(0);

  const loadCounts = useCallback(async () => {
    const [{ data: rounds }, { count: locCount }, { data: machs }, { count: vehCount }, { data: comps }, averiaCat, jornadaCat, inspByShift] = await Promise.all([
      supabase.from('machine_rounds').select('machinery_id').eq('status', 'operativa').eq('closed', false),
      supabase.from('machinery').select('id', { count: 'exact', head: true }).not('latitude', 'is', null),
      // `transferida` es necesaria para el cubo 🔁 (bucketMachineStatus la separa
      // de las retiradas). Requiere la columna en la base (SQL de transferida).
      supabase.from('machinery').select('id, operational, en_espera, active, transferida'),
      supabase.from('vehicles').select('id', { count: 'exact', head: true }).eq('active', true),
      supabase.from('companies').select('id, name'),
      // OPERATIVAS/AVERIADAS/RETIRADAS/ESPERANDO: MISMO clasificador EN VIVO que el
      // Catálogo (`makeLiveStatusOf` en machineLiveStatus.ts, extraído de
      // `EquiposScreen.liveStatusOf`) — antes esta tarjeta reconstruía su propia
      // versión sobre `buildDaySets` (pensado para el panel de Inspecciones, por-turno
      // aislado) + un parche manual de reactivación cruzada, y se desincronizaba del
      // Catálogo en casos reales (avería arrastrada + la máquina ya trabajó en el OTRO
      // turno hoy) — queja del cliente 11-ago-2026 (Catálogo 203/23 vs Inicio 200/26).
      // Usar EXACTAMENTE las mismas funciones garantiza que nunca más se desincronicen.
      fetchAveriaCat(),
      fetchJornadaCat(),
      fetchInspByShift(),
    ]);
    const retiredIds = new Set((machs ?? []).filter((m: any) => m.operational === false).map((m: any) => m.id));
    const liveStatusOf = makeLiveStatusOf({ jornadaCat, averiaCat, inspByShift, retiredIds, nowTick: Date.now() });
    const { averiadaMachines, activeMachines: activeMachinesBucket, retiradaMachines, esperaMachines, transferidaMachines } = bucketMachineStatus((machs ?? []) as any, liveStatusOf);
    const uniq = new Set((rounds ?? []).map((r: any) => r.machinery_id));
    setActiveMachines(uniq.size);
    // Detalle de esas máquinas activas agrupado por empresa (para ver al tocar la tarjeta).
    const ids = Array.from(uniq).filter(Boolean);
    if (ids.length) {
      const { data: actMd } = await supabase
        .from('machinery')
        .select('code, serial, tipo, company:company_id(name)')
        .in('id', ids as any)
        .order('code');
      const map = new Map<string, { company: string; items: { code: string; serial: string | null; tipo: string | null }[] }>();
      (actMd ?? []).forEach((m: any) => {
        const cn = (m.company?.name && String(m.company.name).trim()) || 'Sin empresa';
        const g = map.get(cn) ?? { company: cn, items: [] as { code: string; serial: string | null; tipo: string | null }[] };
        g.items.push({ code: m.code ?? '—', serial: m.serial ?? null, tipo: (m.tipo && String(m.tipo).trim()) || null });
        map.set(cn, g);
      });
      setActiveByCompany([...map.values()].sort((a, b) => a.company.localeCompare(b.company, 'es')));
    } else setActiveByCompany([]);
    setActiveLocations(locCount ?? 0);
    // Estado de la flota completa (4 cubos exclusivos que suman el total) — MISMOS
    // buckets que el Catálogo (`bucketMachineStatus`, ver comentario arriba).
    const op = activeMachinesBucket.length, ave = averiadaMachines.length, ret = retiradaMachines.length, esp = esperaMachines.length;
    // 🔁 Transferidas a otros: fuera de servicio como las retiradas, contadas aparte
    // (mismos buckets que el Catálogo, para que Inicio y Catálogo digan lo mismo).
    setStates({ op, ave, ret, esp, tra: transferidaMachines.length });
    // "Maquinaria/Vehículos activos": operativas + averiadas (excluye retiradas Y
    // en_espera), consistente con el widget de 4 cubos de arriba — antes sumaba TODAS
    // las `operational` (incluyendo en_espera), así que no cuadraba con "🟢 Operativas"
    // + "🔴 Averiadas" del mismo panel.
    setActiveAssets(op + ave + (vehCount ?? 0));
  }, []);

  // Carga las HORAS TRABAJADAS (jornadas) por empresa para el rango del modo elegido.
  const loadChart = useCallback(async (mode: 'dia' | 'mes' | 'anio') => {
    try {
      const [from, to] = rangeForMode(mode);
      const [rows, comps, machs] = await Promise.all([
        selectAllRows('machine_rounds', 'machinery_id, round_date, day_hours, night_hours, hours_stopped, overtime_hours, jornada_start_at, jornada_shift', (q) => q.gte('round_date', from).lte('round_date', to)),
        supabase.from('companies').select('id, name').then((r) => r.data ?? [], () => [] as any[]),
        selectAllRows('machinery', 'id, company_id'),
      ]);
      const cname = new Map<string, string>((comps as any[]).map((c) => [c.id, c.name]));
      const mInfo = new Map<string, string | null>();
      (machs ?? []).forEach((m: any) => mInfo.set(m.id, m.company_id));
      const nowMs = Date.now();
      const byMD = new Map<string, { mid: string; date: string; d: number; n: number; s: number; o: number; js: string | null; jsh: string | null }>();
      (rows ?? []).forEach((b: any) => {
        const k = `${b.machinery_id}|${b.round_date}`;
        const cur = byMD.get(k) ?? { mid: b.machinery_id, date: b.round_date, d: 0, n: 0, s: 0, o: 0, js: null, jsh: null };
        cur.d = Math.max(cur.d, Number(b.day_hours ?? 0));
        cur.n = Math.max(cur.n, Number(b.night_hours ?? 0));
        cur.s = Math.max(cur.s, Number(b.hours_stopped ?? 0));
        cur.o = Math.max(cur.o, Number(b.overtime_hours ?? 0));
        if (b.jornada_start_at) { cur.js = b.jornada_start_at; cur.jsh = b.jornada_shift ?? null; }
        byMD.set(k, cur);
      });
      const byCompany = new Map<string, number>();
      byMD.forEach((r) => {
        if (!mInfo.has(r.mid)) return;
        const w = horasTurnoDelDia(
          { day_hours: r.d, night_hours: r.n, hours_stopped: r.s, overtime_hours: r.o, jornada_start_at: r.js, jornada_shift: r.jsh },
          r.date, nowMs,
        ).trabajadas;
        if (w <= 0) return;
        const cid = mInfo.get(r.mid);
        const key = cid ? cname.get(cid) ?? 'Empresa' : 'Sin empresa';
        byCompany.set(key, (byCompany.get(key) ?? 0) + w);
      });
      const list = [...byCompany.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
      setChart(list.map((x, i) => ({ ...x, color: PALETTE[i % PALETTE.length] })));
      setChartTotal(list.reduce((s, x) => s + x.value, 0));
    } catch {
      setChart([]);
      setChartTotal(0);
    }
  }, []);

  // Sincronización en vivo por el bus compartido: agrupa ráfagas (5 s / 15 s) y pausa
  // cuando la pestaña está oculta (evita cientos de miles de lecturas en segundo plano).
  useRealtimeRefresh(
    ['machine_rounds', 'machinery', 'vehicles', 'maintenance_requests', 'machine_inspectors'],
    () => { loadCounts(); loadChart(chartModeRef.current); },
    { debounceMs: 5000, maxWaitMs: 15000 }
  );

  useEffect(() => {
    loadCounts();
    // 🔄 RED DE SEGURIDAD (06-nov-2026): si el canal en vivo se cae EN SILENCIO, este
    //    widget se quedaba con la foto vieja y el Inicio se "desincronizaba" del
    //    Catálogo (161/20 vs 163/18 con la MISMA regla y los MISMOS datos). Un sondeo
    //    suave cada 5 min (solo si la pestaña está visible) y una recarga al VOLVER
    //    a la pantalla lo mantienen al día sin generar consultas en segundo plano.
    const poll = setInterval(() => {
      if ((globalThis as any).document?.visibilityState === 'hidden') return;
      loadCounts();
    }, 300_000);
    const unFocus = (navigation as any)?.addListener?.('focus', () => loadCounts());
    return () => { clearInterval(poll); if (typeof unFocus === 'function') unFocus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCounts]);

  useEffect(() => {
    setChart(null);
    loadChart(chartMode);
    // EN VIVO: en modo Día, refresca cada 5 min (solo si la pestaña está visible) para que
    // las jornadas en curso vayan sumando su tiempo transcurrido sin gastar en background.
    if (chartMode !== 'dia') return;
    const id = setInterval(() => {
      if ((globalThis as any).document?.visibilityState === 'hidden') return;
      loadChart('dia');
    }, 300_000);
    return () => clearInterval(id);
  }, [chartMode, loadChart]);

  const totalCurrent = tanks.reduce((s, t) => s + Number(t.current_l || 0), 0);
  // Umbral de "stock bajo" (20%): mismo valor que usa el módulo Combustible ▸ Tanques
  // (TanksShowcase/TanksPilot, LOW_PCT) y que el medidor TankLevel usa por defecto.
  const lowTanks = tanks.filter((t) => (t.pct ?? 0) <= 20).length;
  const modeLabel = chartMode === 'dia' ? 'hoy' : chartMode === 'mes' ? 'este mes' : 'este año';

  return (
    <Screen>
      <ConfigBanner />
      <Card style={{ backgroundColor: colors.brand, borderColor: colors.brand }}>
        <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 16, textAlign: 'center', letterSpacing: 0.3 }}>
          BIENVENIDO AL CONTROL INTERNO DE
        </Text>
        <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 16, textAlign: 'center', letterSpacing: 0.3 }}>
          SOS LA GUAIRA 2026
        </Text>
      </Card>

      {/* Marcar asistencia de empleados (escaneo de carnet). Solo para usuarios
          sin acceso completo (no-admin); el admin ya la tiene en el menú "Más". */}
      <AsistenciaButton onPress={() => navigation?.navigate('More', { screen: 'Asistencia' })} />
      {canSee('viajes_camiones') ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation?.navigate('More', { screen: 'ViajesCamiones' })}
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
            padding: spacing.md,
            marginBottom: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <Text style={{ fontSize: 28 }}>🚛</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>REGISTRO DE VIAJES DE CAMIONES</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Anotar viajes, frentes, cubicaje y reportes de listeros</Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 18, fontWeight: '700' }}>›</Text>
        </TouchableOpacity>
      ) : null}

      {/* ── Gráfica: jornadas (horas trabajadas) por empresa (día / mes / año) ── */}
      <SectionTitle>Jornadas Totales por Empresa</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
          {([['dia', '📅 Día'], ['mes', '🗓️ Mes'], ['anio', '📆 Año']] as const).map(([k, lbl]) => {
            const on = chartMode === k;
            return (
              <TouchableOpacity
                key={k}
                onPress={() => setChartMode(k)}
                style={{ flex: 1, paddingVertical: spacing.sm, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surfaceAlt }}
              >
                <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 13 }}>{lbl}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Total {modeLabel}</Text>
          <Text style={{ color: colors.success, fontWeight: '800', fontSize: 16 }}>{fmtHoras(chartTotal)}</Text>
        </View>
        {chart === null ? (
          <Loading />
        ) : chart.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center', paddingVertical: spacing.md }}>
            Sin jornadas registradas {modeLabel}.
          </Text>
        ) : (
          <BarChart data={chart} fmt={fmtHoras} />
        )}
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm }}>
          Total de horas trabajadas (día + noche − paradas + extras) por empresa. Toca Día/Mes/Año para cambiar el período.
        </Text>
      </Card>

      <SectionTitle>Resumen</SectionTitle>

      {/* Estados de las máquinas: cada uno lleva al módulo Equipos mostrando esas máquinas. */}
      <Card>
        {/* TOTAL DE FLOTA DISPONIBLE = operativas + averiadas + esperando (las retiradas NO cuentan). */}
        <View style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.md, marginBottom: spacing.sm, alignItems: 'center' }}>
          <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '800', letterSpacing: 1, opacity: 0.9, textAlign: 'center' }}>
            TOTAL DE FLOTA DISPONIBLE
          </Text>
          <Text style={{ color: colors.brandContrast, fontSize: 36, fontWeight: '900', fontVariant: ['tabular-nums'] as any, lineHeight: 42, textAlign: 'center' }}>
            {states ? (states.op + states.ave + states.esp) : '…'}
          </Text>
        </View>

        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs, textAlign: isMobile ? 'center' : 'left' }}>
          Estado de las máquinas · toca uno para ver las máquinas
        </Text>

        {isMobile ? (
          <View style={{ gap: 8, marginTop: 4 }}>
            {/* Fila 1: Operativas y Averiadas */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation?.navigate('Equipos', { status: 'active' })}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.success,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success }} />
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>Operativas</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>›</Text>
                </View>
                <Text style={{ color: colors.success, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] as any }}>
                  {states ? states.op : '…'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation?.navigate('Equipos', { status: 'averiada' })}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.warning,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.warning }} />
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>Averiadas</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>›</Text>
                </View>
                <Text style={{ color: colors.warning, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] as any }}>
                  {states ? states.ave : '…'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Fila 2: Esperando instrucciones (ancho completo para máxima legibilidad) */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => navigation?.navigate('Equipos', { status: 'espera' })}
              style={{
                width: '100%',
                backgroundColor: colors.surfaceAlt,
                borderRadius: radius.md,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderLeftWidth: 4,
                borderLeftColor: '#3B82F6',
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#3B82F6' }} />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Esperando instrucciones</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: '#3B82F6', fontWeight: '900', fontSize: 20, fontVariant: ['tabular-nums'] as any }}>
                    {states ? states.esp : '…'}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>›</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Fila 3: Retiradas y Transferidas a otros */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation?.navigate('Equipos', { status: 'retirada' })}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderLeftWidth: 4,
                  borderLeftColor: colors.danger,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger }} />
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>Retiradas</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>›</Text>
                </View>
                <Text style={{ color: colors.danger, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] as any }}>
                  {states ? states.ret : '…'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => navigation?.navigate('Equipos', { status: 'transferida' })}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  paddingHorizontal: 10,
                  borderLeftWidth: 4,
                  borderLeftColor: '#0D9488',
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#0D9488' }} />
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>Transferidas</Text>
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>›</Text>
                </View>
                <Text style={{ color: '#0D9488', fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] as any }}>
                  {states ? states.tra : '…'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            {([
              { key: 'active', n: states?.op, color: colors.success, label: 'Operativas', dot: colors.success },
              { key: 'averiada', n: states?.ave, color: colors.warning, label: 'Averiadas', dot: colors.warning },
              { key: 'espera', n: states?.esp, color: '#3B82F6', label: 'Esperando', dot: '#3B82F6' },
              { key: 'retirada', n: states?.ret, color: colors.danger, label: 'Retiradas', dot: colors.danger },
              { key: 'transferida', n: states?.tra, color: '#0D9488', label: 'Transferidas', dot: '#0D9488' },
            ] as const).map((s) => (
              <TouchableOpacity
                key={s.key}
                activeOpacity={0.7}
                onPress={() => navigation?.navigate('Equipos', { status: s.key })}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  paddingHorizontal: 8,
                  borderLeftWidth: 4,
                  borderLeftColor: s.color,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: 'center',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: s.dot }} />
                  <Text numberOfLines={1} style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{s.label}</Text>
                </View>
                <Text style={{ color: s.color, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] as any }}>{states ? s.n : '…'}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>ver ›</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Card>

      <StatCard
        label="Tanques con stock bajo"
        value={`${lowTanks} / ${tanks.length}`}
        color={lowTanks ? colors.warning : colors.success}
        onPress={() => navigation?.navigate('More', { screen: 'Combustible' })}
      />

      <SectionTitle>Cisternas / Niveles de tanque</SectionTitle>
      {loading ? (
        <Loading />
      ) : tanks.length === 0 ? (
        <EmptyState
          title="Sin tanques registrados"
          subtitle="Cuando configures Supabase y agregues tanques, verás aquí sus niveles."
        />
      ) : (
        tanks.map((t) => {
          const pct = Math.max(0, Math.min(100, t.pct ?? 0));
          return (
            <TouchableOpacity key={t.id} activeOpacity={0.7} onPress={() => navigation?.navigate('More', { screen: 'Combustible' })}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: colors.text }}>{t.name}</Text>
                  <Badge label={t.fuel} />
                </View>
                <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>
                  {Number(t.current_l).toLocaleString()} / {Number(t.capacity_l).toLocaleString()} L ({pct}%)
                </Text>
                {/* Rediseño: medidor con marca de umbral (umbral 20% = "stock bajo" del panel,
                    igual al umbral del módulo Combustible ▸ Tanques). */}
                <TankGauge pct={pct} thresholdPct={20} height={9} />
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      {/* Detalle de máquinas activas (con ronda) desplegadas por empresa. */}
      <Modal visible={showActive} animationType="slide" transparent onRequestClose={() => setShowActive(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '85%', padding: spacing.lg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17, flex: 1 }}>Máquinas activas por empresa ({activeMachines ?? 0})</Text>
              <TouchableOpacity onPress={() => setShowActive(false)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              {activeByCompany.length === 0 ? (
                <Text style={{ color: colors.muted, fontSize: 13, paddingVertical: spacing.md }}>No hay máquinas con ronda activa ahora mismo.</Text>
              ) : activeByCompany.map((g) => (
                <View key={g.company} style={{ marginBottom: spacing.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 14 }}>🏢 {g.company}</Text>
                    <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 13 }}>{g.items.length}</Text>
                  </View>
                  {g.items.map((it, i) => (
                    <TouchableOpacity
                      key={`${g.company}-${it.code}-${it.serial ?? i}`}
                      activeOpacity={0.6}
                      onPress={() => { setShowActive(false); navigation?.navigate('ControlMaquinaria', { q: it.serial || it.code }); }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}
                    >
                      <Text style={{ color: colors.muted, fontSize: 12, width: 24, textAlign: 'right' }}>{i + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{it.code}</Text>
                        {it.tipo ? <Text style={{ color: colors.muted, fontSize: 11 }}>🏷️ {it.tipo}</Text> : null}
                        {it.serial ? <Text style={{ color: colors.muted, fontSize: 11 }}>Serial {it.serial}</Text> : null}
                      </View>
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>ver ›</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
              <View style={{ height: spacing.xl }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
