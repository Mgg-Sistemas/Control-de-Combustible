// ============================================================================
// 📊 CONSUMO DE INSUMOS POR MAQUINARIA — Servicio de Maquinaria (09-dic-2026)
// ============================================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as XLSX from 'xlsx-js-style';
import { Card, Loading, SectionTitle } from './ui';
import { DateField } from './DateField';
import { useConfirm } from './ConfirmProvider';
import { useToast } from './ToastProvider';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { caracasToday } from '../lib/caracasDay';
import { leerNumero } from '../lib/numeros';
import { selectAllRows } from '../lib/supabase';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { LOGOS_POR_DEFECTO, type LogosReporte } from '../lib/cubicaje';
import {
  CSS_CONSUMO_INSUMOS,
  OPCIONES_PDF_CONSUMO_INICIAL,
  PASTILLAS_PDF_CONSUMO,
  UNIDADES_CONSUMO_SUGERIDAS,
  cuerpoPdfConsumoInsumos,
  dmyConsumo,
  filtrarRenglonesConsumo,
  fmtCantConsumo,
  rankingInsumosConsumidos,
  rankingMaquinasConsumidoras,
  sufijoArchivoConsumo,
  type ConsumoInsumoInforme,
  type OpcionesPdfConsumoInsumos,
} from '../lib/consumoInsumosMaquinaria';
import {
  anularInformeConsumo,
  cargarInformesConsumo,
  cargarSalidasAlmacenPorMaquinaRango,
  guardarInformeConsumo,
} from '../lib/consumoInsumosDb';

type VistaConsumo = 'nuevo' | 'historico';

type MaquinaCatalogo = {
  id: string;
  code: string;
  plate: string;
  empresa: string;
};

type ItemCatalogo = {
  id: string;
  name: string;
  unit: string;
  category: string;
};

type RenglonBorrador = {
  localId: string;
  machineryId: string | null;
  equipoCodigo: string;
  equipoPlaca: string;
  empresaNombre: string;
  inventoryItemId: string | null;
  insumoNombre: string;
  cantidad: number;
  unidad: string;
  desde: string;
  hasta: string;
  observacion: string;
};

const normTxt = (v: unknown) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const LOGOS_OPTS: Array<{ k: keyof LogosReporte; label: string }> = [
  { k: 'bcv', label: '🏦 BCV' },
  { k: 'sos', label: '🛟 SOS La Guaira' },
  { k: 'golden', label: '✨ Golden Touch' },
  { k: 'renace', label: '🇻🇪 Venezuela Renace' },
  { k: 'jhenzaen', label: '🏗️ Jhenzaen' },
];

export function ConsumoInsumosMaquinariaCard({
  canWrite,
  userId,
  userName,
}: {
  canWrite: boolean;
  userId: string | null;
  userName: string;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const hoy = caracasToday();

  const [vista, setVista] = useState<VistaConsumo>(canWrite ? 'nuevo' : 'historico');
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [maquinas, setMaquinas] = useState<MaquinaCatalogo[]>([]);
  const [items, setItems] = useState<ItemCatalogo[]>([]);
  const [empresas, setEmpresas] = useState<Array<{ id: string; name: string }>>([]);
  const [informes, setInformes] = useState<ConsumoInsumoInforme[]>([]);

  // ── Estado de "➕ Registrar informe / aval" ──
  const [empresaSel, setEmpresaSel] = useState<string>('Todas');
  const [empresaBusca, setEmpresaBusca] = useState('');
  const [desdeCab, setDesdeCab] = useState(hoy);
  const [hastaCab, setHastaCab] = useState(hoy);
  const [motivo, setMotivo] = useState('');
  const [obsCab, setObsCab] = useState('');

  // Renglón en construcción
  const [maqBusca, setMaqBusca] = useState('');
  const [maqSel, setMaqSel] = useState<MaquinaCatalogo | null>(null);
  const [insumoBusca, setInsumoBusca] = useState('');
  const [itemSel, setItemSel] = useState<ItemCatalogo | null>(null);
  const [insumoLibre, setInsumoLibre] = useState('');
  const [cantidadTxt, setCantidadTxt] = useState('');
  const [unidadTxt, setUnidadTxt] = useState('Pailas');
  const [desdeRen, setDesdeRen] = useState(hoy);
  const [hastaRen, setHastaRen] = useState(hoy);
  const [obsRen, setObsRen] = useState('');

  const [renglones, setRenglones] = useState<RenglonBorrador[]>([]);
  const [trayendoAlmacen, setTrayendoAlmacen] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // Opciones de PDF y logos
  const [opcionesPdf, setOpcionesPdf] = useState<OpcionesPdfConsumoInsumos>(OPCIONES_PDF_CONSUMO_INICIAL);
  const [logos, setLogos] = useState<LogosReporte>({ ...LOGOS_POR_DEFECTO });

  // ── Estado de "🔎 Histórico, Buscador y Ranking" ──
  const [histDesde, setHistDesde] = useState('');
  const [histHasta, setHistHasta] = useState('');
  const [histEmpresa, setHistEmpresa] = useState('Todas');
  const [histMaqBusca, setHistMaqBusca] = useState('');
  const [histMaqId, setHistMaqId] = useState<string>('');
  const [histInsumoQ, setHistInsumoQ] = useState('');
  const [exportandoPdf, setExportandoPdf] = useState(false);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);
    try {
      const [maqsRes, itemsRes, empRes, infsRes] = await Promise.all([
        selectAllRows('machinery', 'id, code, plate, company:company_id(name)').catch(() => [] as any[]),
        selectAllRows('inventory_items', 'id, name, unit, category, active').catch(() => [] as any[]),
        selectAllRows('companies', 'id, name').catch(() => [] as any[]),
        cargarInformesConsumo(false),
      ]);

      setMaquinas(
        ((maqsRes ?? []) as any[])
          .map((m) => ({
            id: String(m.id),
            code: String(m.code ?? '').trim(),
            plate: String(m.plate ?? '').trim(),
            empresa: String(m.company?.name ?? '').trim(),
          }))
          .filter((m) => m.code)
          .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true })),
      );
      setItems(
        ((itemsRes ?? []) as any[])
          .filter((it) => it.active !== false)
          .map((it) => ({
            id: String(it.id),
            name: String(it.name ?? '').trim(),
            unit: String(it.unit ?? '').trim(),
            category: String(it.category ?? '').trim(),
          }))
          .filter((it) => it.name)
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      );
      setEmpresas(
        ((empRes ?? []) as any[])
          .map((e) => ({ id: String(e.id), name: String(e.name ?? '').trim() }))
          .filter((e) => e.name)
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      );
      setInformes(infsRes);
    } catch (e: any) {
      setErrorCarga(String(e?.message ?? e) || 'No se pudo cargar Consumo de insumos.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  // Sincronizar período por defecto del renglón con la cabecera
  useEffect(() => {
    setDesdeRen(desdeCab);
  }, [desdeCab]);
  useEffect(() => {
    setHastaRen(hastaCab);
  }, [hastaCab]);

  const empresasVisibles = useMemo(() => {
    const q = normTxt(empresaBusca);
    if (!q) return empresas;
    return empresas.filter((e) => normTxt(e.name).includes(q));
  }, [empresas, empresaBusca]);

  const maquinasDisponibles = useMemo(() => {
    const q = normTxt(maqBusca);
    return maquinas
      .filter((m) => empresaSel === 'Todas' || normTxt(m.empresa) === normTxt(empresaSel))
      .filter((m) => !q || normTxt(`${m.code} ${m.plate} ${m.empresa}`).includes(q))
      .slice(0, 24);
  }, [maquinas, empresaSel, maqBusca]);

  const itemsDisponibles = useMemo(() => {
    const q = normTxt(insumoBusca);
    const base = q ? items.filter((it) => normTxt(`${it.name} ${it.category}`).includes(q)) : items;
    return base.slice(0, 24);
  }, [items, insumoBusca]);

  const maquinasFiltroHist = useMemo(() => {
    const q = normTxt(histMaqBusca);
    const base = q ? maquinas.filter((m) => normTxt(`${m.code} ${m.plate}`).includes(q)) : maquinas;
    return base.slice(0, 18);
  }, [maquinas, histMaqBusca]);

  const agregarRenglon = () => {
    if (!maqSel) {
      return toast.error('Selecciona una máquina (con su placa) antes de agregar.');
    }
    const nombreInsumo = (itemSel?.name || insumoLibre || insumoBusca).trim();
    if (!nombreInsumo) {
      return toast.error('Selecciona o escribe el insumo / aceite consumido.');
    }
    const cant = leerNumero(cantidadTxt);
    if (!Number.isFinite(cant) || cant <= 0) {
      return toast.error('Escribe una cantidad válida mayor a 0.');
    }
    const nueva: RenglonBorrador = {
      localId: `ren-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      machineryId: maqSel.id,
      equipoCodigo: maqSel.code,
      equipoPlaca: maqSel.plate,
      empresaNombre: maqSel.empresa || (empresaSel !== 'Todas' ? empresaSel : ''),
      inventoryItemId: itemSel?.id ?? null,
      insumoNombre: nombreInsumo,
      cantidad: Math.round(cant * 100) / 100,
      unidad: unidadTxt.trim() || 'Unidades',
      desde: desdeRen || desdeCab,
      hasta: hastaRen || hastaCab,
      observacion: obsRen.trim(),
    };
    setRenglones((prev) => [...prev, nueva]);
    setMaqSel(null);
    setCantidadTxt('');
    setObsRen('');
    toast.success(`Agregado: ${nueva.equipoCodigo} · ${nueva.insumoNombre} (${fmtCantConsumo(nueva.cantidad)} ${nueva.unidad})`);
  };

  const traerSalidasAlmacen = async () => {
    if (!desdeCab || !hastaCab) return toast.error('Elige el rango de fechas primero.');
    setTrayendoAlmacen(true);
    try {
      const salidas = await cargarSalidasAlmacenPorMaquinaRango(desdeCab, hastaCab);
      const filtradas = empresaSel === 'Todas'
        ? salidas
        : salidas.filter((s) => normTxt(s.empresaNombre) === normTxt(empresaSel));
      if (filtradas.length === 0) {
        toast.info('No se encontraron salidas de almacén asociadas a máquinas en ese rango.');
        return;
      }
      const nuevos: RenglonBorrador[] = filtradas.map((s, idx) => ({
        ...s,
        localId: `alm-${Date.now()}-${idx}`,
      }));
      setRenglones((prev) => [...prev, ...nuevos]);
      toast.success(`Se agregaron ${nuevos.length} salida(s) del almacén al informe.`);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudieron leer las salidas del almacén.');
    } finally {
      setTrayendoAlmacen(false);
    }
  };

  const imprimirPdfInforme = async (inf: {
    codigo?: string;
    fechaEmision: string;
    desde: string;
    hasta: string;
    empresaNombre: string;
    motivo: string;
    observacion: string;
    responsable?: string;
    renglones: RenglonBorrador[] | ConsumoInsumoInforme['renglones'];
  }) => {
    setExportandoPdf(true);
    try {
      const body = cuerpoPdfConsumoInsumos({
        titulo: 'Informe de Consumo de Insumos por Maquinaria',
        codigo: inf.codigo,
        empresaNombre: inf.empresaNombre,
        desde: inf.desde,
        hasta: inf.hasta,
        motivo: inf.motivo,
        observacion: inf.observacion,
        responsable: inf.responsable,
        renglones: inf.renglones.map((r, i) => ({ ...r, id: (r as any).id ?? `r-${i}` })),
        opciones: opcionesPdf,
        incluirRankingMaquinas: false,
      });
      const html = pdfDocument({
        title: 'INFORME DE CONSUMO DE INSUMOS',
        subtitle: `SERVICIO DE MAQUINARIA · ${inf.empresaNombre || 'TODAS LAS EMPRESAS'} · ${dmyConsumo(inf.desde)} al ${dmyConsumo(inf.hasta)}`,
        extraCss: CSS_CONSUMO_INSUMOS,
        body,
        logos,
        marcaTexto: false,
      });
      const nom = `Consumo Insumos ${inf.codigo || ''} ${sufijoArchivoConsumo(inf.fechaEmision, opcionesPdf)}`.trim();
      await exportPdf(html, nom);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo generar el PDF.');
    } finally {
      setExportandoPdf(false);
    }
  };

  const guardarYGenerar = async (generarPdf: boolean) => {
    if (!canWrite) return toast.error('Solo usuarios con permiso de escritura pueden guardar.');
    if (renglones.length === 0) return toast.error('Agrega al menos un renglón antes de guardar.');
    setGuardando(true);
    try {
      const empObj = empresas.find((e) => normTxt(e.name) === normTxt(empresaSel));
      const res = await guardarInformeConsumo({
        fechaEmision: hoy,
        desde: desdeCab,
        hasta: hastaCab,
        empresaId: empObj?.id ?? null,
        empresaNombre: empresaSel,
        motivo,
        observacion: obsCab,
        userId,
        userName: userName || 'Usuario',
        renglones,
      });
      if (!res.ok || !res.informe) {
        return toast.error(res.error || 'No se pudo guardar el informe.');
      }
      setInformes((prev) => [res.informe!, ...prev]);
      toast.success(`Informe ${res.informe.codigo} guardado correctamente.`);
      if (generarPdf) {
        await imprimirPdfInforme({
          codigo: res.informe.codigo,
          fechaEmision: res.informe.fechaEmision,
          desde: res.informe.desde,
          hasta: res.informe.hasta,
          empresaNombre: res.informe.empresaNombre,
          motivo: res.informe.motivo,
          observacion: res.informe.observacion,
          responsable: res.informe.createdByNombre,
          renglones: res.informe.renglones,
        });
      }
      setRenglones([]);
      setMotivo('');
      setObsCab('');
    } finally {
      setGuardando(false);
    }
  };

  // ── Datos filtrados en Histórico y Ranking ──
  const renglonesFiltrados = useMemo(
    () =>
      filtrarRenglonesConsumo(informes, {
        desde: histDesde,
        hasta: histHasta,
        empresa: histEmpresa,
        machineryId: histMaqId,
        insumoQuery: histInsumoQ,
      }),
    [informes, histDesde, histHasta, histEmpresa, histMaqId, histInsumoQ],
  );

  const topInsumos = useMemo(() => rankingInsumosConsumidos(renglonesFiltrados), [renglonesFiltrados]);
  const topMaquinas = useMemo(() => rankingMaquinasConsumidoras(renglonesFiltrados), [renglonesFiltrados]);

  const exportarPdfFiltro = async () => {
    if (renglonesFiltrados.length === 0) return toast.error('No hay consumos con ese filtro.');
    setExportandoPdf(true);
    try {
      const maqObj = histMaqId ? maquinas.find((m) => m.id === histMaqId) : null;
      const body = cuerpoPdfConsumoInsumos({
        titulo: 'Resumen Histórico de Consumo de Insumos',
        empresaNombre: histEmpresa,
        desde: histDesde || hoy,
        hasta: histHasta || hoy,
        motivo: maqObj
          ? `Filtro por máquina: ${maqObj.code} (${maqObj.plate || 'S/P'})`
          : histInsumoQ
            ? `Filtro por búsqueda: ${histInsumoQ}`
            : 'Consolidado histórico general',
        renglones: renglonesFiltrados,
        opciones: opcionesPdf,
        incluirRankingMaquinas: true,
      });
      const html = pdfDocument({
        title: 'HISTÓRICO Y RANKING DE CONSUMO DE INSUMOS',
        subtitle: `SERVICIO DE MAQUINARIA · ${histEmpresa} · ${renglonesFiltrados.length} registro(s)`,
        extraCss: CSS_CONSUMO_INSUMOS,
        body,
        logos,
        marcaTexto: false,
      });
      await exportPdf(html, `Historico Consumo Insumos ${sufijoArchivoConsumo(hoy, opcionesPdf)}`);
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo generar el PDF.');
    } finally {
      setExportandoPdf(false);
    }
  };

  const exportarExcelFiltro = () => {
    if (Platform.OS !== 'web') return toast.error('La exportación a Excel está disponible en la versión web.');
    if (renglonesFiltrados.length === 0) return toast.error('No hay datos para exportar.');
    const wb = XLSX.utils.book_new();
    const wsTop = XLSX.utils.json_to_sheet(
      topInsumos.map((r, i) => ({
        '#': i + 1,
        INSUMO: r.insumoNombre,
        CANTIDAD_TOTAL: r.totalCantidad,
        UNIDAD: r.unidad,
        EQUIPOS_DISTINTOS: r.equiposDistintos,
        REGISTROS: r.registros,
      })),
    );
    const wsDet = XLSX.utils.json_to_sheet(
      renglonesFiltrados.map((r, i) => ({
        'N°': i + 1,
        INFORME: r.informeCodigo,
        EQUIPO: r.equipoCodigo,
        PLACA: r.equipoPlaca || 'S/P',
        EMPRESA: r.empresaNombre,
        INSUMO: r.insumoNombre,
        CANTIDAD: r.cantidad,
        UNIDAD: r.unidad,
        DESDE: dmyConsumo(r.desde),
        HASTA: dmyConsumo(r.hasta),
        OBSERVACION: r.observacion,
      })),
    );
    XLSX.utils.book_append_sheet(wb, wsTop, 'Que se consumio mas');
    XLSX.utils.book_append_sheet(wb, wsDet, 'Detalle por maquina');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a: any = (globalThis as any).document.createElement('a');
    a.href = url;
    a.download = `Consumo Insumos ${hoy}.xlsx`;
    (globalThis as any).document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const anular = async (inf: ConsumoInsumoInforme) => {
    const ok = await confirm({
      title: `Anular informe ${inf.codigo}`,
      message: 'El informe dejará de sumar en el histórico y ranking, sin borrarse de la base de datos. ¿Continuar?',
      confirmText: '🚫 Sí, anular',
      danger: true,
    });
    if (!ok) return;
    const res = await anularInformeConsumo({ informeId: inf.id, motivo: 'Anulado desde Servicio', userId });
    if (!res.ok) return toast.error(res.error || 'No se pudo anular.');
    setInformes((prev) => prev.filter((x) => x.id !== inf.id));
    toast.success(`Informe ${inf.codigo} anulado.`);
  };

  const pill = (key: string, label: string, on: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      style={{
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.brand : colors.border,
        backgroundColor: on ? colors.brand : colors.surfaceAlt,
      }}
    >
      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const inputStyle = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 13,
  } as const;

  if (cargando) return <Loading />;

  return (
    <View style={{ gap: spacing.sm }}>
      {errorCarga ? (
        <Card>
          <Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {errorCarga}</Text>
        </Card>
      ) : null}

      {/* Selector de sub-vista */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {canWrite
          ? pill('v-nuevo', '➕ Nuevo informe / aval', vista === 'nuevo', () => setVista('nuevo'))
          : null}
        {pill(
          'v-hist',
          `🔎 Histórico y Ranking (${informes.length})`,
          vista === 'historico',
          () => setVista('historico'),
        )}
      </View>

      {vista === 'nuevo' && canWrite ? (
        <>
          <Card>
            <SectionTitle>1. Datos generales del informe para Compras</SectionTitle>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
              Registra qué insumos (aceites, repuestos consumibles, pailas, litros) se llevó cada máquina en un período para respaldar solicitudes de reposición ante Compras.
            </Text>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
              Empresa:
            </Text>
            <TextInput
              value={empresaBusca}
              onChangeText={setEmpresaBusca}
              placeholder="🔎 Buscar empresa…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {pill('emp-todas', 'Todas', empresaSel === 'Todas', () => setEmpresaSel('Todas'))}
              {empresasVisibles.map((e) =>
                pill(`emp-${e.id}`, e.name, normTxt(empresaSel) === normTxt(e.name), () => setEmpresaSel(e.name)),
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm }}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Desde:</Text>
                <DateField value={desdeCab} onChange={setDesdeCab} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Hasta:</Text>
                <DateField value={hastaCab} onChange={setHastaCab} />
              </View>
            </View>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
              Justificación / Motivo para Compras:
            </Text>
            <TextInput
              value={motivo}
              onChangeText={setMotivo}
              placeholder="Ej. Aval de consumo por mantenimientos iniciales de equipos nuevos"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />
            <TextInput
              value={obsCab}
              onChangeText={setObsCab}
              placeholder="Observación general (opcional)…"
              placeholderTextColor={colors.muted}
              style={inputStyle}
            />

            <TouchableOpacity
              onPress={traerSalidasAlmacen}
              disabled={trayendoAlmacen}
              style={{
                marginTop: spacing.sm,
                backgroundColor: colors.infoSoftBg,
                borderWidth: 1,
                borderColor: colors.infoSoftBorder,
                borderRadius: radius.md,
                paddingVertical: 9,
                alignItems: 'center',
                opacity: trayendoAlmacen ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 12.5 }}>
                {trayendoAlmacen
                  ? '⏳ Leyendo salidas de Almacén…'
                  : '📥 Traer salidas reales de Almacén en este rango (editable)'}
              </Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <SectionTitle>2. Agregar máquina e insumo (estilo Ventas, sin costos)</SectionTitle>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
              Máquina (código + placa):
            </Text>
            <TextInput
              value={maqBusca}
              onChangeText={setMaqBusca}
              placeholder="🔎 Buscar máquina por código, placa o empresa…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {maquinasDisponibles.map((m) =>
                pill(
                  `m-${m.id}`,
                  `${m.code} · Placa: ${m.plate || 'S/P'}`,
                  maqSel?.id === m.id,
                  () => setMaqSel(m),
                ),
              )}
            </View>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
              Insumo / Aceite (del inventario o texto libre):
            </Text>
            <TextInput
              value={insumoBusca}
              onChangeText={(t) => {
                setInsumoBusca(t);
                setInsumoLibre(t);
                if (itemSel && normTxt(itemSel.name) !== normTxt(t)) setItemSel(null);
              }}
              placeholder="🔎 Buscar insumo (ej. Hidráulico, Motul, Yuko) o escribir libre…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {itemsDisponibles.map((it) =>
                pill(
                  `it-${it.id}`,
                  `${it.name}${it.unit ? ` (${it.unit})` : ''}`,
                  itemSel?.id === it.id,
                  () => {
                    setItemSel(it);
                    setInsumoBusca(it.name);
                    setInsumoLibre(it.name);
                    if (it.unit) setUnidadTxt(it.unit);
                  },
                ),
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs }}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Cantidad:</Text>
                <TextInput
                  value={cantidadTxt}
                  onChangeText={setCantidadTxt}
                  keyboardType="decimal-pad"
                  placeholder="Ej. 12 o 40"
                  placeholderTextColor={colors.muted}
                  style={inputStyle}
                />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Unidad:</Text>
                <TextInput
                  value={unidadTxt}
                  onChangeText={setUnidadTxt}
                  placeholder="Pailas, Litros…"
                  placeholderTextColor={colors.muted}
                  style={inputStyle}
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {UNIDADES_CONSUMO_SUGERIDAS.map((u) =>
                pill(`u-${u}`, u, normTxt(unidadTxt) === normTxt(u), () => setUnidadTxt(u)),
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs }}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
                  Fecha desde (fila):
                </Text>
                <DateField value={desdeRen} onChange={setDesdeRen} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
                  Fecha hasta (fila):
                </Text>
                <DateField value={hastaRen} onChange={setHastaRen} />
              </View>
            </View>

            <TextInput
              value={obsRen}
              onChangeText={setObsRen}
              placeholder="Observación de este equipo (opcional)…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.sm }}
            />

            <TouchableOpacity
              onPress={agregarRenglon}
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                paddingVertical: 11,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 13.5 }}>
                ➕ Agregar renglón al informe
              </Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <SectionTitle>3. Renglones cargados ({renglones.length})</SectionTitle>
            {renglones.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12.5 }}>
                Aún no has agregado máquinas. Usa el bloque de arriba para ir añadiendo una o varias.
              </Text>
            ) : (
              <View style={{ gap: 6, marginBottom: spacing.sm }}>
                {renglones.map((r, idx) => (
                  <View
                    key={r.localId}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: spacing.sm,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceAlt,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                        {idx + 1}. {r.equipoCodigo} · Placa: {r.equipoPlaca || 'S/P'}
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 12.5 }}>
                        {r.insumoNombre}: <Text style={{ fontWeight: '800' }}>{fmtCantConsumo(r.cantidad)} {r.unidad}</Text> · {dmyConsumo(r.desde)}–{dmyConsumo(r.hasta)}
                      </Text>
                      {r.observacion ? (
                        <Text style={{ color: colors.muted, fontSize: 11.5 }}>{r.observacion}</Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => setRenglones((prev) => prev.filter((x) => x.localId !== r.localId))}
                      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.dangerSoftBg }}
                    >
                      <Text style={{ color: colors.dangerSoftText, fontWeight: '800', fontSize: 12 }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700', marginBottom: 4 }}>
              🖨️ ¿Qué se oculta en el PDF?
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
              {PASTILLAS_PDF_CONSUMO.map((p) =>
                pill(`op-${p.key}`, p.chip, opcionesPdf[p.key], () =>
                  setOpcionesPdf((prev) => ({ ...prev, [p.key]: !prev[p.key] })),
                ),
              )}
            </View>
            <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700', marginBottom: 4 }}>
              🏛️ Logos en el membrete:
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {LOGOS_OPTS.map((l) =>
                pill(`lg-${l.k}`, l.label, logos[l.k], () => setLogos((prev) => ({ ...prev, [l.k]: !prev[l.k] }))),
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => void guardarYGenerar(false)}
                disabled={guardando || renglones.length === 0}
                style={{
                  flex: 1,
                  minWidth: 160,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingVertical: 11,
                  alignItems: 'center',
                  opacity: guardando || renglones.length === 0 ? 0.5 : 1,
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                  {guardando ? 'Guardando…' : '💾 Solo guardar'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void guardarYGenerar(true)}
                disabled={guardando || exportandoPdf || renglones.length === 0}
                style={{
                  flex: 1,
                  minWidth: 190,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: 11,
                  alignItems: 'center',
                  opacity: guardando || exportandoPdf || renglones.length === 0 ? 0.5 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>
                  {guardando || exportandoPdf ? '⏳ Generando…' : '📄 Guardar y generar PDF'}
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        </>
      ) : (
        <>
          <Card>
            <SectionTitle>🔎 Buscador histórico de consumo</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs }}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Desde (opcional):</Text>
                <DateField value={histDesde} onChange={setHistDesde} />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Hasta (opcional):</Text>
                <DateField value={histHasta} onChange={setHistHasta} />
              </View>
            </View>

            <TextInput
              value={histInsumoQ}
              onChangeText={setHistInsumoQ}
              placeholder="🔎 Buscar por insumo (ej. Hidráulico, Motul), motivo o código…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>Empresa:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.xs }}>
              {pill('he-all', 'Todas', histEmpresa === 'Todas', () => setHistEmpresa('Todas'))}
              {empresas.map((e) =>
                pill(`he-${e.id}`, e.name, normTxt(histEmpresa) === normTxt(e.name), () => setHistEmpresa(e.name)),
              )}
            </View>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginBottom: 4 }}>
              Filtrar por máquina (código + placa):
            </Text>
            <TextInput
              value={histMaqBusca}
              onChangeText={setHistMaqBusca}
              placeholder="🔎 Buscar máquina…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, marginBottom: spacing.xs }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {pill('hm-all', 'Todas', histMaqId === '', () => setHistMaqId(''))}
              {maquinasFiltroHist.map((m) =>
                pill(`hm-${m.id}`, `${m.code} · Placa: ${m.plate || 'S/P'}`, histMaqId === m.id, () => setHistMaqId(m.id)),
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={() => void exportarPdfFiltro()}
                disabled={exportandoPdf || renglonesFiltrados.length === 0}
                style={{
                  flex: 1,
                  minWidth: 160,
                  backgroundColor: colors.primary,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  alignItems: 'center',
                  opacity: exportandoPdf || renglonesFiltrados.length === 0 ? 0.5 : 1,
                }}
              >
                <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12.5 }}>
                  📄 PDF del filtro ({renglonesFiltrados.length})
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' ? (
                <TouchableOpacity
                  onPress={exportarExcelFiltro}
                  disabled={renglonesFiltrados.length === 0}
                  style={{
                    flex: 1,
                    minWidth: 160,
                    backgroundColor: colors.successSoftBg,
                    borderWidth: 1,
                    borderColor: colors.successSoftBorder,
                    borderRadius: radius.md,
                    paddingVertical: 10,
                    alignItems: 'center',
                    opacity: renglonesFiltrados.length === 0 ? 0.5 : 1,
                  }}
                >
                  <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 12.5 }}>
                    📊 Excel del filtro
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </Card>

          <Card>
            <SectionTitle>🏆 ¿Qué se consumió más? (Ranking en vivo)</SectionTitle>
            {topInsumos.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12.5 }}>Sin registros con los filtros actuales.</Text>
            ) : (
              <View style={{ gap: 6, marginBottom: spacing.sm }}>
                {topInsumos.slice(0, 10).map((r, i) => (
                  <View
                    key={`${r.insumoNombre}-${r.unidad}`}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: spacing.xs,
                      borderRadius: radius.sm,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5, flex: 1 }}>
                      #{i + 1} · {r.insumoNombre} ({r.equiposDistintos} máq.)
                    </Text>
                    <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
                      {fmtCantConsumo(r.totalCantidad)} {r.unidad}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {topMaquinas.length > 0 ? (
              <>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5, marginBottom: 4 }}>
                  🚜 Máquinas con mayor consumo:
                </Text>
                <View style={{ gap: 4 }}>
                  {topMaquinas.slice(0, 8).map((m, i) => (
                    <View
                      key={m.clave}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, flex: 1 }}>
                        {i + 1}. {m.equipoCodigo} · Placa: {m.equipoPlaca || 'S/P'}
                      </Text>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        {m.totalesPorUnidad.map((u) => `${fmtCantConsumo(u.cantidad)} ${u.unidad}`).join(' · ')}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </Card>

          <Card>
            <SectionTitle>📋 Informes guardados ({informes.length})</SectionTitle>
            {informes.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12.5 }}>Aún no hay informes de consumo guardados.</Text>
            ) : (
              <View style={{ gap: spacing.xs }}>
                {informes.map((inf) => (
                  <View
                    key={inf.id}
                    style={{
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      padding: spacing.sm,
                      backgroundColor: colors.surfaceAlt,
                    }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                      {inf.codigo} · {inf.empresaNombre || 'Todas'} · {dmyConsumo(inf.desde)}–{dmyConsumo(inf.hasta)}
                    </Text>
                    {inf.motivo ? (
                      <Text style={{ color: colors.text, fontSize: 12, marginTop: 2 }}>{inf.motivo}</Text>
                    ) : null}
                    <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 2 }}>
                      {inf.renglones.length} renglón(es) · Por {inf.createdByNombre || 'Usuario'} ({dmyConsumo(inf.fechaEmision)})
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                      <TouchableOpacity
                        onPress={() =>
                          void imprimirPdfInforme({
                            codigo: inf.codigo,
                            fechaEmision: inf.fechaEmision,
                            desde: inf.desde,
                            hasta: inf.hasta,
                            empresaNombre: inf.empresaNombre,
                            motivo: inf.motivo,
                            observacion: inf.observacion,
                            responsable: inf.createdByNombre,
                            renglones: inf.renglones,
                          })
                        }
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: radius.sm,
                          backgroundColor: colors.primary,
                        }}
                      >
                        <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>
                          📄 Reimprimir PDF
                        </Text>
                      </TouchableOpacity>
                      {canWrite ? (
                        <TouchableOpacity
                          onPress={() => void anular(inf)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: radius.sm,
                            backgroundColor: colors.dangerSoftBg,
                          }}
                        >
                          <Text style={{ color: colors.dangerSoftText, fontWeight: '800', fontSize: 12 }}>
                            🚫 Anular
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </>
      )}
    </View>
  );
}
