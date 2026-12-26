// PESTAÑA DEDICADA: CONTROL DE HIELO Y AGUA DENTRO DE DISTRIBUCIÓN DE COMIDA (26-dic-2026).
// Tres sub-vistas limpias y responsivas (PC y teléfono):
//   1. 📅 Diario     — resumen del día, registro individual de agua/hielo por carnet y llegadas.
//   2. 👤 Por carnet — consumo agrupado por persona (carnet/contacto), buscador, PDF y Excel.
//   3. 📜 Histórico  — resumen día por día y bitácora filtrable de llegadas y despachos.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Card, SectionTitle, Loading, EmptyState } from './ui';
import { DateField } from './DateField';
import QrScanner from './QrScanner';
import { parseEmployeeId } from '../screens/ScanQrScreen';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { supabase, selectAllRows } from '../lib/supabase';
import { listFoodByDate } from '../lib/foodDistributions';
import { listCompanyMealsByDate, listCompanyMealsBetween } from '../lib/foodCompanyMeals';
import { FoodCompanyMeal, FoodDistribution } from '../types/database';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { exportPdf, pdfDocument } from '../lib/pdf';
import {
  ConsumoIndividualHieloAgua,
  EntradaHieloAgua,
  OrigenMovimientoHieloAgua,
  TipoHieloAgua,
  agruparConsumoPorCarnet,
  calcularResumenHieloAgua,
  construirHistoricoDiarioHieloAgua,
  construirMovimientosHieloAgua,
  etiquetaCortaHieloAgua,
  etiquetaTipoHieloAgua,
  normalizarItemHieloAgua,
  validarConsumoIndividualHieloAgua,
  validarEntradaHieloAgua,
} from '../lib/comidaHieloAgua';
import {
  anularConsumoHieloAgua,
  anularEntradaHieloAgua,
  cargarConsumosHieloAgua,
  cargarEntradasHieloAgua,
  registrarConsumoHieloAgua,
  registrarEntradaHieloAgua,
} from '../lib/comidaHieloAguaDb';
import {
  CSS_REPORTE_HIELO_AGUA,
  cuerpoPdfHieloAgua,
  descargarHieloAguaExcel,
} from '../lib/comidaHieloAguaExport';

type SubVistaHA = 'diario' | 'carnet' | 'historico';

type EmpleadoOpcion = {
  id: string;
  nombre: string;
  cedula: string;
  companyName: string;
  status: string;
};

type Props = {
  canWrite: boolean;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
  /** Incrementar desde el pull-to-refresh de ComidaScreen para recargar esta pestaña. */
  refreshKey?: number;
};

const CARACAS_TZ = 'America/Caracas';
function caracasToday(): string {
  const p: any = new Intl.DateTimeFormat('en-CA', { timeZone: CARACAS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date())
    .reduce((a: any, x: any) => { a[x.type] = x.value; return a; }, {});
  return `${p.year}-${p.month}-${p.day}`;
}
function addDaysISO(iso: string, delta: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}
function startOfWeekISO(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d.toISOString().slice(0, 10);
}
function startOfMonthISO(iso: string): string {
  return iso.slice(0, 8) + '01';
}
function dmy(iso?: string | null): string {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
}
function niceDay(iso: string): string {
  return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, weekday: 'short', day: '2-digit', month: 'short' })
    .format(new Date(iso + 'T12:00:00'));
}
function horaCaracas(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-VE', {
    timeZone: CARACAS_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function ComidaHieloAguaPanel({ canWrite, usuarioId, usuarioNombre, refreshKey = 0 }: Props) {
  const { colors } = useTheme();
  const { width: winWidth } = useWindowDimensions();
  const esAncha = winWidth >= 680;
  const hoyIso = caracasToday();

  const [subTab, setSubTab] = useState<SubVistaHA>('diario');
  const [fechaDia, setFechaDia] = useState(hoyIso);
  const [desde, setDesde] = useState(startOfWeekISO(hoyIso));
  const [hasta, setHasta] = useState(hoyIso);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const rangoDesde = subTab === 'diario' ? fechaDia : (desde <= hasta ? desde : hasta);
  const rangoHasta = subTab === 'diario' ? fechaDia : (desde <= hasta ? hasta : desde);

  const [entradas, setEntradas] = useState<EntradaHieloAgua[]>([]);
  const [consumos, setConsumos] = useState<ConsumoIndividualHieloAgua[]>([]);
  const [entregasEmpresa, setEntregasEmpresa] = useState<FoodCompanyMeal[]>([]);
  const [entregasPersona, setEntregasPersona] = useState<FoodDistribution[]>([]);
  const [sinTablaEntradas, setSinTablaEntradas] = useState(false);
  const [sinTablaConsumos, setSinTablaConsumos] = useState(false);

  const [empleados, setEmpleados] = useState<EmpleadoOpcion[]>([]);
  const [scanOpen, setScanOpen] = useState(false);

  const [formConsumoOpen, setFormConsumoOpen] = useState(false);
  const [empSel, setEmpSel] = useState<EmpleadoOpcion | null>(null);
  const [busqEmp, setBusqEmp] = useState('');
  const [tipoConsumo, setTipoConsumo] = useState<TipoHieloAgua>('agua');
  const [cantConsumo, setCantConsumo] = useState('1');
  const [notaConsumo, setNotaConsumo] = useState('');

  const [formLlegadaOpen, setFormLlegadaOpen] = useState(false);
  const [tipoLlegada, setTipoLlegada] = useState<TipoHieloAgua>('hielo');
  const [cantLlegada, setCantLlegada] = useState('');
  const [provLlegada, setProvLlegada] = useState('');
  const [notaLlegada, setNotaLlegada] = useState('');

  const [guardando, setGuardando] = useState(false);
  const [anulando, setAnulando] = useState<{ tabla: 'entrada' | 'consumo'; id: string } | null>(null);
  const [motivoAnular, setMotivoAnular] = useState('');

  const [filtroTipo, setFiltroTipo] = useState<'todos' | TipoHieloAgua>('todos');
  const [filtroOrigen, setFiltroOrigen] = useState<'todos' | OrigenMovimientoHieloAgua>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [verAnuladas, setVerAnuladas] = useState(false);
  const [expandidosCarnet, setExpandidosCarnet] = useState<Record<string, boolean>>({});
  const [exportBusy, setExportBusy] = useState(false);

  const cargarEmpleados = useCallback(async () => {
    try {
      const [emps, comps] = await Promise.all([
        selectAllRows('employees', 'id, first_name, last_name, cedula, status, company_id'),
        selectAllRows('companies', 'id, name'),
      ]);
      const compMap = new Map<string, string>();
      (comps as any[]).forEach((c) => {
        if (c?.id) compMap.set(String(c.id), String(c.name ?? ''));
      });
      const activos: EmpleadoOpcion[] = (emps as any[])
        .filter((e) => {
          const st = String(e?.status ?? 'activo').toLowerCase();
          return st !== 'inactivo' && st !== 'despedido' && st !== 'egresado' && st !== 'retirado';
        })
        .map((e) => ({
          id: String(e.id),
          nombre: `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim() || 'Sin nombre',
          cedula: String(e.cedula ?? '').trim(),
          companyName: e.company_id ? (compMap.get(String(e.company_id)) ?? '') : '',
          status: String(e.status ?? 'activo'),
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setEmpleados(activos);
    } catch {
      /* si falla la lista auxiliar, el usuario igual puede usar el escáner QR */
    }
  }, []);

  useEffect(() => { cargarEmpleados(); }, [cargarEmpleados]);

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setLoading(true);
    try {
      const [entRes, conRes, emps, pers] = await Promise.all([
        cargarEntradasHieloAgua(rangoDesde, rangoHasta),
        cargarConsumosHieloAgua(rangoDesde, rangoHasta),
        rangoDesde === rangoHasta
          ? listCompanyMealsByDate(rangoDesde)
          : listCompanyMealsBetween(rangoDesde, rangoHasta),
        listFoodByDate(rangoDesde, rangoHasta),
      ]);
      setEntradas(entRes.entradas);
      setSinTablaEntradas(entRes.sinTabla);
      setConsumos(conRes.consumos);
      setSinTablaConsumos(conRes.sinTabla);
      setEntregasEmpresa(emps);
      setEntregasPersona(pers);
      setError(null);
    } catch (e: any) {
      setError(`No se pudo cargar Hielo y Agua (${e?.message ?? 'revisa la conexión'}).`);
    } finally {
      setLoading(false);
    }
  }, [rangoDesde, rangoHasta]);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { if (refreshKey > 0) cargar(true); }, [refreshKey, cargar]);
  useRealtimeRefresh(
    ['comida_hielo_agua_entradas', 'comida_hielo_agua_consumos', 'food_company_meals', 'food_distributions'],
    () => { cargar(true); },
  );

  const resumen = useMemo(
    () => calcularResumenHieloAgua({
      entradas,
      entregasEmpresa,
      entregasPersona,
      consumosIndividuales: consumos,
      fecha: subTab === 'diario' ? fechaDia : null,
    }),
    [entradas, entregasEmpresa, entregasPersona, consumos, subTab, fechaDia],
  );

  const porCarnet = useMemo(
    () => agruparConsumoPorCarnet({
      consumos,
      entregasPersona,
      incluirContactos: true,
      tipo: filtroTipo,
      busqueda,
    }),
    [consumos, entregasPersona, filtroTipo, busqueda],
  );

  const historicoDiario = useMemo(
    () => construirHistoricoDiarioHieloAgua({
      entradas,
      entregasEmpresa,
      entregasPersona,
      consumosIndividuales: consumos,
    }),
    [entradas, entregasEmpresa, entregasPersona, consumos],
  );

  const movimientos = useMemo(
    () => construirMovimientosHieloAgua({
      entradas,
      entregasEmpresa,
      entregasPersona,
      consumosIndividuales: consumos,
      tipo: subTab === 'diario' ? 'todos' : filtroTipo,
      origen: subTab === 'diario' ? 'todos' : filtroOrigen,
      verAnuladas,
      busqueda: subTab === 'diario' ? '' : busqueda,
    }),
    [entradas, entregasEmpresa, entregasPersona, consumos, subTab, filtroTipo, filtroOrigen, verAnuladas, busqueda],
  );

  const empleadosSugeridos = useMemo(() => {
    const q = normalizarItemHieloAgua(busqEmp);
    if (!q) return empleados.slice(0, 8);
    return empleados
      .filter((e) => normalizarItemHieloAgua(`${e.nombre} ${e.cedula} ${e.companyName}`).includes(q))
      .slice(0, 10);
  }, [empleados, busqEmp]);

  const abrirEmpleadoPorQr = async (employeeId: string) => {
    setScanOpen(false);
    const local = empleados.find((e) => e.id === employeeId);
    if (local) {
      setEmpSel(local);
      setBusqEmp('');
      setFormConsumoOpen(true);
      setFormLlegadaOpen(false);
      setAviso(`✅ Carnet escaneado: ${local.nombre}. Elige Hielo o Agua y guarda.`);
      return;
    }
    const { data } = await supabase
      .from('employees')
      .select('id, first_name, last_name, cedula, status, company:company_id(name)')
      .eq('id', employeeId)
      .maybeSingle();
    if (!data) {
      setAviso('❌ Ese carnet no corresponde a una persona registrada.');
      return;
    }
    const emp: EmpleadoOpcion = {
      id: String((data as any).id),
      nombre: `${(data as any).first_name ?? ''} ${(data as any).last_name ?? ''}`.trim() || 'Sin nombre',
      cedula: String((data as any).cedula ?? '').trim(),
      companyName: String((data as any).company?.name ?? ''),
      status: String((data as any).status ?? 'activo'),
    };
    setEmpSel(emp);
    setBusqEmp('');
    setFormConsumoOpen(true);
    setFormLlegadaOpen(false);
    setAviso(`✅ Carnet escaneado: ${emp.nombre}. Elige Hielo o Agua y guarda.`);
  };

  const guardarConsumoIndividual = async () => {
    setAviso(null);
    const errVal = validarConsumoIndividualHieloAgua({
      employeeName: empSel?.nombre,
      tipo: tipoConsumo,
      cantidad: cantConsumo,
      fecha: fechaDia,
    });
    if (errVal || !empSel) {
      setAviso(`❌ ${errVal ?? 'Selecciona una persona.'}`);
      return;
    }
    const cantNum = Number(String(cantConsumo).replace(',', '.'));
    setGuardando(true);
    const res = await registrarConsumoHieloAgua({
      employeeId: empSel.id,
      employeeName: empSel.nombre,
      cedula: empSel.cedula || null,
      companyName: empSel.companyName || null,
      tipo: tipoConsumo,
      cantidad: cantNum,
      fecha: fechaDia,
      nota: notaConsumo,
      usuarioId: usuarioId ?? null,
      usuarioNombre: usuarioNombre ?? null,
    });
    setGuardando(false);
    if (res.error) {
      setAviso(`❌ ${res.error}`);
      return;
    }
    setAviso(`✅ Registrado: ${cantNum} ${etiquetaCortaHieloAgua(tipoConsumo)} para ${empSel.nombre} (${dmy(fechaDia)}).`);
    setCantConsumo('1');
    setNotaConsumo('');
    setEmpSel(null);
    setBusqEmp('');
    setFormConsumoOpen(false);
    await cargar(true);
  };

  const guardarLlegada = async () => {
    setAviso(null);
    const errVal = validarEntradaHieloAgua({ tipo: tipoLlegada, cantidad: cantLlegada, fecha: fechaDia });
    if (errVal) {
      setAviso(`❌ ${errVal}`);
      return;
    }
    const cantNum = Number(String(cantLlegada).replace(',', '.'));
    setGuardando(true);
    const res = await registrarEntradaHieloAgua({
      tipo: tipoLlegada,
      cantidad: cantNum,
      fecha: fechaDia,
      proveedor: provLlegada,
      nota: notaLlegada,
      usuarioId: usuarioId ?? null,
      usuarioNombre: usuarioNombre ?? null,
    });
    setGuardando(false);
    if (res.error) {
      setAviso(`❌ ${res.error}`);
      return;
    }
    setAviso(`✅ Llegada registrada: ${cantNum} ${etiquetaTipoHieloAgua(tipoLlegada)} (${dmy(fechaDia)}).`);
    setCantLlegada('');
    setProvLlegada('');
    setNotaLlegada('');
    setFormLlegadaOpen(false);
    await cargar(true);
  };

  const confirmarAnulacion = async () => {
    if (!anulando) return;
    const mot = motivoAnular.trim();
    if (mot.length < 3) {
      setAviso('❌ Escribe el motivo de la anulación (mínimo 3 caracteres).');
      return;
    }
    setGuardando(true);
    setAviso(null);
    const res = anulando.tabla === 'consumo'
      ? await anularConsumoHieloAgua({
          id: anulando.id,
          motivo: mot,
          usuarioId: usuarioId ?? null,
          usuarioNombre: usuarioNombre ?? null,
        })
      : await anularEntradaHieloAgua({
          id: anulando.id,
          motivo: mot,
          usuarioId: usuarioId ?? null,
          usuarioNombre: usuarioNombre ?? null,
        });
    setGuardando(false);
    if (res.error) {
      setAviso(`❌ ${res.error}`);
      return;
    }
    setAnulando(null);
    setMotivoAnular('');
    setAviso('✅ Registro anulado correctamente.');
    await cargar(true);
  };

  const exportarPdf = async () => {
    setExportBusy(true);
    try {
      const datos = {
        desde: rangoDesde,
        hasta: rangoHasta,
        resumen,
        porCarnet,
        historicoDiario,
        movimientos,
      };
      const html = pdfDocument({
        title: '🧊 Control de Hielo y 💧 Agua',
        subtitle: rangoDesde === rangoHasta ? `Día ${dmy(rangoDesde)}` : `Del ${dmy(rangoDesde)} al ${dmy(rangoHasta)}`,
        body: cuerpoPdfHieloAgua(datos),
        extraCss: CSS_REPORTE_HIELO_AGUA,
      });
      const suf = rangoDesde === rangoHasta ? dmy(rangoDesde) : `${dmy(rangoDesde)} a ${dmy(rangoHasta)}`;
      await exportPdf(html, `Control Hielo y Agua ${suf.replace(/\//g, '-')}`);
    } catch (e: any) {
      setAviso(`❌ No se pudo generar el PDF: ${e?.message ?? 'error'}`);
    } finally {
      setExportBusy(false);
    }
  };

  const exportarExcel = () => {
    const r = descargarHieloAguaExcel({
      desde: rangoDesde,
      hasta: rangoHasta,
      resumen,
      porCarnet,
      historicoDiario,
      movimientos,
    });
    if (!r.ok) {
      setAviso('⚠️ La descarga de Excel (.xlsx) está disponible desde el navegador web.');
    }
  };

  const input = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 13,
  } as const;

  const chip = (activo: boolean) => ({
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: activo ? colors.brand : colors.border,
    backgroundColor: activo ? colors.brand : colors.surface,
  });

  const chipTxt = (activo: boolean) => ({
    color: activo ? colors.brandContrast : colors.text,
    fontWeight: '700' as const,
    fontSize: 12,
  });

  const renderKpiDoble = () => {
    const cardItem = (
      titulo: string,
      colorAccent: string,
      d: { llegaron: number; despachado: number; despachadoEmpresa: number; despachadoPersona: number; despachadoCarnet: number; saldo: number },
    ) => {
      const colorSaldo = d.llegaron === 0 && d.despachado === 0
        ? colors.muted
        : d.saldo >= 0 ? colors.success : colors.warning;
      const contactos = Math.max(0, d.despachadoPersona - d.despachadoCarnet);
      return (
        <View
          style={{
            flex: 1,
            flexBasis: esAncha ? 0 : ('100%' as any),
            minWidth: 0,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.sm,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>{titulo}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
            <View>
              <Text style={{ color: colorAccent, fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>
                {d.despachado}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>TOTAL DESPACHADO</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>📥 {d.llegaron} llegaron</Text>
              <Text style={{ color: colorSaldo, fontSize: 12.5, fontWeight: '900' }}>
                Saldo: {d.saldo > 0 ? `+${d.saldo}` : d.saldo}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>👤 {d.despachadoCarnet} carnet</Text>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>· 🏢 {d.despachadoEmpresa} emp.</Text>
            {contactos > 0 ? <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>· 📇 {contactos} cont.</Text> : null}
          </View>
        </View>
      );
    };

    return (
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {cardItem('🧊 BOLSAS DE HIELO', '#38BDF8', resumen.hielo)}
          {cardItem('💧 BOTELLONES / AGUA', '#60A5FA', resumen.agua)}
        </View>
      </Card>
    );
  };

  const renderBarraRango = () => (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', marginBottom: 2 }}>Desde</Text>
          <DateField value={desde} onChange={setDesde} maxISO={hasta <= hoyIso ? hasta : hoyIso} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700', marginBottom: 2 }}>Hasta</Text>
          <DateField value={hasta} onChange={setHasta} minISO={desde} maxISO={hoyIso} />
        </View>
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
          const active = desde === p.f && hasta === p.t;
          return (
            <TouchableOpacity key={p.lbl} onPress={() => { setDesde(p.f); setHasta(p.t); }} style={chip(active)}>
              <Text style={chipTxt(active)}>{p.lbl}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm }}>
        <TouchableOpacity
          onPress={exportarPdf}
          disabled={exportBusy}
          style={{ flex: 1, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: 9, alignItems: 'center', opacity: exportBusy ? 0.6 : 1 }}
        >
          <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 12.5 }}>
            {exportBusy ? 'Generando PDF…' : '📄 Exportar PDF'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={exportarExcel}
          style={{ flex: 1, backgroundColor: '#15803D', borderRadius: radius.md, paddingVertical: 9, alignItems: 'center' }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 12.5 }}>📥 Excel (.xlsx)</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );

  const consumosDiaActivos = useMemo(() => consumos.filter((c) => !c.anulada_at), [consumos]);
  const entradasDiaActivas = useMemo(() => entradas.filter((e) => !e.anulada_at), [entradas]);

  return (
    <View style={{ gap: spacing.xs }}>
      {/* Sub-pestañas internas: Diario · Por carnet · Histórico */}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {([
          { key: 'diario' as const, icon: '📅', label: 'Consumo diario' },
          { key: 'carnet' as const, icon: '👤', label: 'Por carnet' },
          { key: 'historico' as const, icon: '📜', label: 'Histórico' },
        ]).map((p) => {
          const active = subTab === p.key;
          return (
            <TouchableOpacity
              key={p.key}
              onPress={() => { setSubTab(p.key); setAviso(null); }}
              style={{
                flex: 1,
                flexBasis: 0,
                minWidth: 0,
                paddingVertical: 8,
                paddingHorizontal: spacing.xs,
                borderRadius: radius.pill,
                alignItems: 'center',
                backgroundColor: active ? colors.accent : colors.surface,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
              }}
            >
              <Text style={{ color: active ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>
                {p.icon} {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? (
        <Card>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {error}</Text>
        </Card>
      ) : null}

      {aviso ? (
        <TouchableOpacity
          onPress={() => setAviso(null)}
          style={{
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderLeftWidth: 4,
            borderLeftColor: aviso.startsWith('❌') ? colors.danger : aviso.startsWith('⚠️') ? colors.warning : colors.success,
            borderRadius: radius.md,
            padding: spacing.sm,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>{aviso}</Text>
        </TouchableOpacity>
      ) : null}

      {sinTablaConsumos ? (
        <Card>
          <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>
            ⚠️ Falta activar la tabla `comida_hielo_agua_consumos` en Supabase para guardar consumos individuales por carnet.
          </Text>
        </Card>
      ) : null}

      {sinTablaEntradas ? (
        <Card>
          <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12 }}>
            ⚠️ Falta la tabla `comida_hielo_agua_entradas` en Supabase para registrar llegadas.
          </Text>
        </Card>
      ) : null}

      {/* ═══════════════════ SUB-VISTA 1: 📅 CONSUMO DIARIO ═══════════════════ */}
      {subTab === 'diario' ? (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => setFechaDia(addDaysISO(fechaDia, -1))}
                style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800' }}>◀</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <DateField value={fechaDia} onChange={setFechaDia} maxISO={hoyIso} />
              </View>
              <TouchableOpacity
                onPress={() => setFechaDia(addDaysISO(fechaDia, 1))}
                disabled={fechaDia >= hoyIso}
                style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, opacity: fechaDia >= hoyIso ? 0.4 : 1 }}
              >
                <Text style={{ color: colors.brandText, fontWeight: '800' }}>▶</Text>
              </TouchableOpacity>
              {fechaDia !== hoyIso ? (
                <TouchableOpacity onPress={() => setFechaDia(hoyIso)} style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.brand }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>Hoy</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </Card>

          {loading ? <Loading /> : (
            <>
              {renderKpiDoble()}

              {canWrite ? (
                <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => { setFormConsumoOpen((v) => !v); setFormLlegadaOpen(false); }}
                    style={{
                      flex: 1,
                      flexBasis: 0,
                      minWidth: 0,
                      backgroundColor: formConsumoOpen ? colors.brand : colors.accent,
                      borderRadius: radius.md,
                      paddingVertical: 11,
                      paddingHorizontal: spacing.xs,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: formConsumoOpen ? colors.brandContrast : colors.accentContrast, fontWeight: '900', fontSize: 12.5 }} numberOfLines={1}>
                      {formConsumoOpen ? '✕ Cerrar registro' : '👤 Registrar por carnet'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => { setFormLlegadaOpen((v) => !v); setFormConsumoOpen(false); }}
                    style={{
                      flex: 1,
                      flexBasis: 0,
                      minWidth: 0,
                      backgroundColor: formLlegadaOpen ? colors.brand : colors.surface,
                      borderWidth: 1,
                      borderColor: formLlegadaOpen ? colors.brand : colors.border,
                      borderRadius: radius.md,
                      paddingVertical: 11,
                      paddingHorizontal: spacing.xs,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: formLlegadaOpen ? colors.brandContrast : colors.text, fontWeight: '900', fontSize: 12.5 }} numberOfLines={1}>
                      {formLlegadaOpen ? '✕ Cerrar llegada' : '📥 Registrar llegada'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {formConsumoOpen && canWrite ? (
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5, marginBottom: spacing.xs }}>
                    👤 Registrar consumo individual ({niceDay(fechaDia)})
                  </Text>

                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                    <TouchableOpacity onPress={() => setScanOpen(true)} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 }}>
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>📷 Escanear carnet</Text>
                    </TouchableOpacity>
                    {empSel ? (
                      <TouchableOpacity onPress={() => setEmpSel(null)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 8 }}>
                        <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Cambiar persona</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {empSel ? (
                    <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brand + '14', marginBottom: spacing.xs }}>
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5 }}>👤 {empSel.nombre}</Text>
                      <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                        {[empSel.cedula ? `C.I ${empSel.cedula}` : '', empSel.companyName].filter(Boolean).join(' · ') || 'Personal de nómina'}
                      </Text>
                    </View>
                  ) : (
                    <View style={{ gap: 6, marginBottom: spacing.xs }}>
                      <TextInput
                        value={busqEmp}
                        onChangeText={setBusqEmp}
                        placeholder="🔎 Buscar empleado por nombre, cédula o empresa…"
                        placeholderTextColor={colors.muted}
                        style={input}
                      />
                      <View style={{ gap: 4 }}>
                        {empleadosSugeridos.map((e) => (
                          <TouchableOpacity
                            key={e.id}
                            onPress={() => { setEmpSel(e); setBusqEmp(''); }}
                            style={{
                              paddingHorizontal: spacing.sm,
                              paddingVertical: 7,
                              borderRadius: radius.sm,
                              borderWidth: 1,
                              borderColor: colors.border,
                              backgroundColor: colors.surfaceAlt,
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: spacing.xs,
                            }}
                          >
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5, flex: 1 }} numberOfLines={1}>
                              👤 {e.nombre}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>
                              {e.cedula || e.companyName || 'Elegir ›'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}

                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: 4, marginBottom: 4 }}>¿QUÉ RETIRA?</Text>
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                    <TouchableOpacity
                      onPress={() => setTipoConsumo('agua')}
                      style={{ flex: 1, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', backgroundColor: tipoConsumo === 'agua' ? '#2563EB' : colors.surfaceAlt, borderWidth: 1, borderColor: tipoConsumo === 'agua' ? '#2563EB' : colors.border }}
                    >
                      <Text style={{ color: tipoConsumo === 'agua' ? '#fff' : colors.text, fontWeight: '900', fontSize: 13 }}>💧 Agua</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setTipoConsumo('hielo')}
                      style={{ flex: 1, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center', backgroundColor: tipoConsumo === 'hielo' ? '#0284C7' : colors.surfaceAlt, borderWidth: 1, borderColor: tipoConsumo === 'hielo' ? '#0284C7' : colors.border }}
                    >
                      <Text style={{ color: tipoConsumo === 'hielo' ? '#fff' : colors.text, fontWeight: '900', fontSize: 13 }}>🧊 Hielo</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>CANTIDAD</Text>
                  <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', marginBottom: spacing.xs }}>
                    <TouchableOpacity
                      onPress={() => setCantConsumo((v) => String(Math.max(1, (Number(v) || 1) - 1)))}
                      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>−</Text>
                    </TouchableOpacity>
                    <TextInput
                      value={cantConsumo}
                      onChangeText={(v) => setCantConsumo(v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      inputMode="numeric"
                      style={[input, { flex: 1, textAlign: 'center', fontWeight: '900', fontSize: 16 }]}
                    />
                    <TouchableOpacity
                      onPress={() => setCantConsumo((v) => String((Number(v) || 0) + 1))}
                      style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    value={notaConsumo}
                    onChangeText={setNotaConsumo}
                    placeholder="Nota / frente / motivo (opcional)…"
                    placeholderTextColor={colors.muted}
                    style={[input, { marginBottom: spacing.xs }]}
                  />

                  <TouchableOpacity
                    disabled={guardando || !empSel}
                    onPress={guardarConsumoIndividual}
                    style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', opacity: guardando || !empSel ? 0.5 : 1 }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>
                      {guardando ? 'Guardando…' : `💾 Guardar ${cantConsumo || '1'} ${etiquetaCortaHieloAgua(tipoConsumo)}`}
                    </Text>
                  </TouchableOpacity>
                </Card>
              ) : null}

              {formLlegadaOpen && canWrite ? (
                <Card>
                  <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5, marginBottom: spacing.xs }}>
                    📥 Registrar llegada el {dmy(fechaDia)}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
                    <TouchableOpacity onPress={() => setTipoLlegada('hielo')} style={chip(tipoLlegada === 'hielo')}>
                      <Text style={chipTxt(tipoLlegada === 'hielo')}>🧊 Bolsas de hielo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setTipoLlegada('agua')} style={chip(tipoLlegada === 'agua')}>
                      <Text style={chipTxt(tipoLlegada === 'agua')}>💧 Botellones de agua</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.xs }}>
                    <TextInput
                      value={cantLlegada}
                      onChangeText={(v) => setCantLlegada(v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      inputMode="numeric"
                      placeholder="Cantidad (ej. 40)"
                      placeholderTextColor={colors.muted}
                      style={[input, { flex: 1, minWidth: 120 }]}
                    />
                    <TextInput
                      value={provLlegada}
                      onChangeText={setProvLlegada}
                      placeholder="Proveedor / quién trajo (opcional)"
                      placeholderTextColor={colors.muted}
                      style={[input, { flex: 2, minWidth: 160 }]}
                    />
                  </View>
                  <TextInput
                    value={notaLlegada}
                    onChangeText={setNotaLlegada}
                    placeholder="Nota u observación (opcional)…"
                    placeholderTextColor={colors.muted}
                    style={[input, { marginBottom: spacing.xs }]}
                  />
                  <TouchableOpacity
                    disabled={guardando}
                    onPress={guardarLlegada}
                    style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: 11, alignItems: 'center', opacity: guardando ? 0.6 : 1 }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>
                      {guardando ? 'Guardando…' : '💾 Guardar llegada'}
                    </Text>
                  </TouchableOpacity>
                </Card>
              ) : null}

              <SectionTitle>👤 Consumos por carnet del día ({consumosDiaActivos.length})</SectionTitle>
              {consumosDiaActivos.length === 0 ? (
                <EmptyState
                  title="Sin consumos individuales este día"
                  subtitle="Registra entregas de agua o hielo por persona desde «👤 Registrar por carnet» o desde el mostrador de Cocina."
                />
              ) : (
                consumosDiaActivos.map((c) => {
                  const abriendo = anulando?.tabla === 'consumo' && anulando.id === c.id;
                  return (
                    <Card key={c.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>
                            {etiquetaCortaHieloAgua(c.tipo)} × {c.cantidad} · {c.employee_name}
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            {[
                              c.cedula ? `C.I ${c.cedula}` : '',
                              c.company_name || '',
                              horaCaracas(c.delivered_at ?? c.created_at),
                              c.created_by_nombre ? `por ${c.created_by_nombre}` : '',
                              c.nota || '',
                            ].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        {canWrite ? (
                          <TouchableOpacity
                            onPress={() => { setAnulando(abriendo ? null : { tabla: 'consumo', id: c.id }); setMotivoAnular(''); }}
                            style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>🚫 Anular</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {abriendo ? (
                        <View style={{ marginTop: spacing.xs, gap: 6 }}>
                          <TextInput value={motivoAnular} onChangeText={setMotivoAnular} placeholder="Motivo de anulación (obligatorio)…" placeholderTextColor={colors.muted} style={input} />
                          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                            <TouchableOpacity disabled={guardando} onPress={confirmarAnulacion} style={{ backgroundColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>Confirmar anulación</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setAnulando(null)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>Cancelar</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : null}
                    </Card>
                  );
                })
              )}

              <SectionTitle>📥 Llegadas del día ({entradasDiaActivas.length})</SectionTitle>
              {entradasDiaActivas.length === 0 ? (
                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Sin llegadas registradas el {dmy(fechaDia)}.</Text>
                </Card>
              ) : (
                entradasDiaActivas.map((e) => {
                  const abriendo = anulando?.tabla === 'entrada' && anulando.id === e.id;
                  return (
                    <Card key={e.id}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                            {etiquetaTipoHieloAgua(e.tipo)}: {e.cantidad}
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            {[e.proveedor ? `Prov: ${e.proveedor}` : '', e.nota || '', e.created_by_nombre ? `por ${e.created_by_nombre}` : '', horaCaracas(e.created_at)].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        {canWrite ? (
                          <TouchableOpacity
                            onPress={() => { setAnulando(abriendo ? null : { tabla: 'entrada', id: e.id }); setMotivoAnular(''); }}
                            style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>🚫 Anular</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {abriendo ? (
                        <View style={{ marginTop: spacing.xs, gap: 6 }}>
                          <TextInput value={motivoAnular} onChangeText={setMotivoAnular} placeholder="Motivo de anulación (obligatorio)…" placeholderTextColor={colors.muted} style={input} />
                          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                            <TouchableOpacity disabled={guardando} onPress={confirmarAnulacion} style={{ backgroundColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>Confirmar anulación</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => setAnulando(null)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>Cancelar</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : null}
                    </Card>
                  );
                })
              )}
            </>
          )}
        </>
      ) : null}

      {/* ═══════════════════ SUB-VISTA 2: 👤 CONSUMO POR CARNET ═══════════════════ */}
      {subTab === 'carnet' ? (
        <>
          {renderBarraRango()}
          {loading ? <Loading /> : (
            <>
              <Card>
                <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.xs }}>
                  <TouchableOpacity onPress={() => setFiltroTipo('todos')} style={chip(filtroTipo === 'todos')}>
                    <Text style={chipTxt(filtroTipo === 'todos')}>Todos ({porCarnet.length})</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFiltroTipo('hielo')} style={chip(filtroTipo === 'hielo')}>
                    <Text style={chipTxt(filtroTipo === 'hielo')}>🧊 Solo Hielo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFiltroTipo('agua')} style={chip(filtroTipo === 'agua')}>
                    <Text style={chipTxt(filtroTipo === 'agua')}>💧 Solo Agua</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="🔎 Buscar persona por nombre, cédula o empresa…"
                  placeholderTextColor={colors.muted}
                  style={input}
                />
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, flexWrap: 'wrap' }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    👤 {porCarnet.length} persona(s)
                  </Text>
                  <Text style={{ color: '#38BDF8', fontSize: 12, fontWeight: '800' }}>
                    · 🧊 {porCarnet.reduce((a, g) => a + g.hielo, 0)} hielo
                  </Text>
                  <Text style={{ color: '#60A5FA', fontSize: 12, fontWeight: '800' }}>
                    · 💧 {porCarnet.reduce((a, g) => a + g.agua, 0)} agua
                  </Text>
                </View>
              </Card>

              {porCarnet.length === 0 ? (
                <EmptyState
                  title="Sin consumos por carnet en este rango"
                  subtitle="Ajusta las fechas o registra entregas individuales en Consumo diario o desde Cocina."
                />
              ) : (
                porCarnet.map((g) => {
                  const abierto = !!expandidosCarnet[g.clave];
                  return (
                    <Card key={g.clave}>
                      <TouchableOpacity
                        onPress={() => setExpandidosCarnet((p) => ({ ...p, [g.clave]: !p[g.clave] }))}
                        activeOpacity={0.75}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }} numberOfLines={1}>
                              {g.esContacto ? '📇' : '👤'} {g.nombre}
                            </Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }}>
                              {[g.cedula ? `C.I ${g.cedula}` : '', g.empresa, `📆 ${g.dias} día(s)`].filter(Boolean).join(' · ')}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {g.hielo > 0 ? (
                              <View style={{ backgroundColor: '#0284C720', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                <Text style={{ color: '#38BDF8', fontWeight: '900', fontSize: 12 }}>🧊 {g.hielo}</Text>
                              </View>
                            ) : null}
                            {g.agua > 0 ? (
                              <View style={{ backgroundColor: '#2563EB20', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                <Text style={{ color: '#60A5FA', fontWeight: '900', fontSize: 12 }}>💧 {g.agua}</Text>
                              </View>
                            ) : null}
                            <Text style={{ color: colors.muted, fontSize: 11 }}>{abierto ? '▲' : '▼'}</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                      {abierto ? (
                        <View style={{ marginTop: spacing.xs }}>
                          {g.registros.map((r) => (
                            <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border }}>
                              <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
                                {etiquetaCortaHieloAgua(r.tipo)} × <Text style={{ fontWeight: '900' }}>{r.cantidad}</Text> · {dmy(r.fecha)} {horaCaracas(r.deliveredAt)}{r.registradoPor ? ` · por ${r.registradoPor}` : ''}{r.nota ? ` · ${r.nota}` : ''}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </Card>
                  );
                })
              )}
            </>
          )}
        </>
      ) : null}

      {/* ═══════════════════ SUB-VISTA 3: 📜 HISTÓRICO ═══════════════════ */}
      {subTab === 'historico' ? (
        <>
          {renderBarraRango()}
          {loading ? <Loading /> : (
            <>
              {renderKpiDoble()}

              <SectionTitle>📆 Resumen día por día ({historicoDiario.length})</SectionTitle>
              {historicoDiario.length === 0 ? (
                <Card>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Sin movimientos registrados en el rango seleccionado.</Text>
                </Card>
              ) : (
                historicoDiario.map((d) => (
                  <Card key={d.fecha}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13.5, textTransform: 'capitalize' }}>
                        {niceDay(d.fecha)} ({dmy(d.fecha)})
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                      <Text style={{ color: colors.text, fontSize: 12 }}>
                        🧊 <Text style={{ fontWeight: '800', color: '#38BDF8' }}>{d.hieloDespachado}</Text> desp. (👤 {d.hieloCarnet} carnet) · 📥 {d.hieloLlegaron} · Saldo <Text style={{ fontWeight: '800', color: d.hieloSaldo >= 0 ? colors.success : colors.warning }}>{d.hieloSaldo > 0 ? `+${d.hieloSaldo}` : d.hieloSaldo}</Text>
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 12 }}>
                        💧 <Text style={{ fontWeight: '800', color: '#60A5FA' }}>{d.aguaDespachado}</Text> desp. (👤 {d.aguaCarnet} carnet) · 📥 {d.aguaLlegaron} · Saldo <Text style={{ fontWeight: '800', color: d.aguaSaldo >= 0 ? colors.success : colors.warning }}>{d.aguaSaldo > 0 ? `+${d.aguaSaldo}` : d.aguaSaldo}</Text>
                      </Text>
                    </View>
                  </Card>
                ))
              )}

              <SectionTitle>🧾 Bitácora de movimientos ({movimientos.length})</SectionTitle>
              <Card>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                  {([
                    ['todos', 'Todos'],
                    ['llegada', '📥 Llegadas'],
                    ['carnet', '👤 Carnet'],
                    ['empresa', '🏢 Empresas'],
                    ['contacto', '📇 Contactos'],
                  ] as const).map(([k, lbl]) => (
                    <TouchableOpacity key={k} onPress={() => setFiltroOrigen(k)} style={chip(filtroOrigen === k)}>
                      <Text style={chipTxt(filtroOrigen === k)}>{lbl}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
                  <TouchableOpacity onPress={() => setFiltroTipo('todos')} style={chip(filtroTipo === 'todos')}>
                    <Text style={chipTxt(filtroTipo === 'todos')}>🧊+💧 Ambos</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFiltroTipo('hielo')} style={chip(filtroTipo === 'hielo')}>
                    <Text style={chipTxt(filtroTipo === 'hielo')}>🧊 Hielo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFiltroTipo('agua')} style={chip(filtroTipo === 'agua')}>
                    <Text style={chipTxt(filtroTipo === 'agua')}>💧 Agua</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setVerAnuladas((v) => !v)} style={chip(verAnuladas)}>
                    <Text style={chipTxt(verAnuladas)}>{verAnuladas ? '☑️ Mostrando anuladas' : '⬜ Ver anuladas'}</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="🔎 Filtrar movimientos por persona, empresa, proveedor o nota…"
                  placeholderTextColor={colors.muted}
                  style={input}
                />
              </Card>

              {movimientos.length === 0 ? (
                <EmptyState title="Sin movimientos con esos filtros" subtitle="Prueba ampliar el rango o quitar algún filtro." />
              ) : (
                movimientos.slice(0, 120).map((m) => (
                  <Card key={m.id}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, opacity: m.anulada ? 0.6 : 1 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                          {m.titulo}{m.anulada ? ' (ANULADA)' : ''}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>
                          {[dmy(m.fecha), horaCaracas(m.horaIso), m.subtitulo, m.registradoPor ? `por ${m.registradoPor}` : '', m.nota].filter(Boolean).join(' · ')}
                        </Text>
                        {m.anulada && m.motivoAnulacion ? (
                          <Text style={{ color: colors.danger, fontSize: 11 }}>Motivo anulación: {m.motivoAnulacion}</Text>
                        ) : null}
                      </View>
                      <View style={{ backgroundColor: m.origen === 'llegada' ? colors.success + '22' : colors.brand + '18', borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 }}>
                        <Text style={{ color: m.origen === 'llegada' ? colors.success : colors.brandText, fontWeight: '900', fontSize: 12 }}>
                          {m.origen === 'llegada' ? '+' : ''}{m.cantidad} {m.tipo === 'hielo' ? '🧊' : '💧'}
                        </Text>
                      </View>
                    </View>
                  </Card>
                ))
              )}
            </>
          )}
        </>
      ) : null}

      <View style={{ height: spacing.xl }} />

      <Modal visible={scanOpen} animationType="slide" onRequestClose={() => setScanOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <QrScanner
            onClose={() => setScanOpen(false)}
            onDetected={(text) => {
              const id = parseEmployeeId(text);
              if (id) {
                abrirEmpleadoPorQr(id);
                return;
              }
              setScanOpen(false);
              setAviso('❌ Ese código QR no corresponde a un carnet de empleado.');
            }}
          />
        </View>
      </Modal>
    </View>
  );
}
