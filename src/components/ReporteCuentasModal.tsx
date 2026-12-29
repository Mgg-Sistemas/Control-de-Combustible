// 📄 REPORTE DE CUENTAS (Compras → 💸 Por pagar / 💰 Por cobrar) — 28-oct-2026.
//
// Pedido: «necesito poder sacar un reporte de los que yo selecciono o de todos,
// o lo que yo agrupe». La ventana de opciones del reporte; la lógica (elegir,
// agrupar, sumar, HTML y nombre de archivo) vive en src/lib/cuentasReporte.ts.
//
// ⚠️ Se monta AL FINAL del árbol de CuentasTab y solo mientras está abierta: en
//    web todos los Modal empatan en z-index y gana el último montado.
// ⚠️ Nada con TextInput se declara dentro del componente como <Etiqueta/>
//    (scripts/test-inputs-no-pierden-foco.mjs): el campo del título va directo.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, SectionTitle, Card } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { useToast } from './ToastProvider';
import { Toggle } from './CubicajeTab';
import { pdfDocument, exportPdf } from '../lib/pdf';
import { LOGOS_POR_DEFECTO, type LogosReporte } from '../lib/cubicaje';
import { FIRMA_CHELY_INFO, resolverFirmanteCompra } from '../lib/requerimiento';
import { fmtFechaAprobacionLegible } from '../lib/cuentasEmpresa';
import {
  autorAprobadoCxp,
  fechaAprobadaCxp,
  autorRevisadoContadoCxp,
  fechaRevisadaContadoCxp,
} from '../lib/cuentasPago';
import { norm } from '../lib/text';
import { resolverPagoCuenta, type MonedaRealPago } from '../lib/cuentaPagoResuelto';
import {
  OPCIONES_CUENTAS_POR_DEFECTO, COLUMNAS_POR_DEFECTO, columnasCuentas, agrupacionesCuentas,
  elegirCuentas, reporteEsFiltrado, armarReporteCuentas, totalesDe, usdTexto, tasaTexto, tituloPorDefecto,
  OPCIONES_WHATSAPP_REPORTE_DEFECTO, textoWhatsappReporteCuentas, urlWhatsappReporteCuentas,
  type CuentaParaReporte, type OpcionesReporteCuentas, type TipoCuentaReporte, type ColumnaCuenta,
  type OpcionesWhatsappReporte,
} from '../lib/cuentasReporte';

const LOGOS: [keyof LogosReporte, string][] = [
  ['bcv', '🏛️ Banco Central de Venezuela (BCV)'],
  ['sos', '🌴 SOS La Guaira'],
  ['golden', '✨ Golden Touch'],
  ['renace', '🇻🇪 Plan Venezuela Renace'],
  ['jhenzaen', '🏢 Jhenzaen 2.012 C.A'],
];

/** Pastilla de elección única (sin TextInput: puede ser componente). */
function Pastilla({ on, label, onPress, disabled }: { on: boolean; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, opacity: disabled ? 0.45 : 1 }}
    >
      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ReporteCuentasModal({
  tipo,
  lista,
  listaConPagadas,
  todas,
  universo,
  marcadas,
  tasaBcv,
  hoy,
  onClose,
  saldoBsDe,
  desde,
  hasta,
  empresaTexto,
  copiar,
}: {
  tipo: TipoCuentaReporte;
  /** Lo que se ve ahora en la pestaña (con sus filtros). */
  lista: CuentaParaReporte[];
  /** La lista actual con los mismos filtros de búsqueda/empresa/fecha pero incluyendo ya pagadas. */
  listaConPagadas?: CuentaParaReporte[];
  /** Todas las cuentas de la pestaña, en el orden de la pantalla. */
  todas: CuentaParaReporte[];
  /** La lista SIN filtro de empresa ni búsqueda: contra ella se decide «FILTRADO». */
  universo: CuentaParaReporte[];
  marcadas: ReadonlySet<string>;
  tasaBcv: number | null;
  /** 02-nov-2026: saldo en Bs fijado por el requerimiento (null = US$ × tasa). */
  saldoBsDe?: (c: any, saldoUsd: number) => number | null;
  hoy: string;
  desde?: string | null;
  hasta?: string | null;
  empresaTexto?: string | null;
  copiar?: (texto: string, msg?: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const clave = `reporteCuentas.${tipo}.v1`;
  const nMarcadas = useMemo(() => todas.filter((c) => marcadas.has(c.id)).length, [todas, marcadas]);
  const [op, setOpState] = useState<OpcionesReporteCuentas>({
    ...OPCIONES_CUENTAS_POR_DEFECTO,
    alcance: nMarcadas > 0 ? 'marcadas' : 'todas',
  });
  const [wop, setWopState] = useState<Required<Omit<OpcionesWhatsappReporte, 'desde' | 'hasta' | 'empresaTexto'>>>(
    OPCIONES_WHATSAPP_REPORTE_DEFECTO,
  );
  const [logos, setLogos] = useState<LogosReporte>(LOGOS_POR_DEFECTO);
  const [generando, setGenerando] = useState(false);
  const [empresaModal, setEmpresaModal] = useState<string | null>(null);
  const [busqEmpresaModal, setBusqEmpresaModal] = useState('');
  const [monedaModal, setMonedaModal] = useState<'TODAS' | MonedaRealPago>('TODAS');
  const [incluirPagadasMaq, setIncluirPagadasMaq] = useState(true);

  // Lo elegido se recuerda en este equipo (menos el alcance, que depende de las marcas de ahora).
  useEffect(() => {
    AsyncStorage.getItem(clave).then((raw) => {
      if (!raw) return;
      try {
        const g = JSON.parse(raw);
        if (g?.op) setOpState((prev) => ({
          ...prev,
          ...g.op,
          alcance: prev.alcance,
          columnas: { ...COLUMNAS_POR_DEFECTO, ...(g.op.columnas ?? {}) },
        }));
        if (g?.wop) setWopState((prev) => ({ ...prev, ...g.wop }));
        if (g?.logos) setLogos({ ...LOGOS_POR_DEFECTO, ...g.logos });
      } catch { /* preferencia dañada: quedan las de fábrica */ }
    }).catch(() => {});
  }, [clave]);

  const guardar = (
    o: OpcionesReporteCuentas,
    l: LogosReporte,
    w: Required<Omit<OpcionesWhatsappReporte, 'desde' | 'hasta' | 'empresaTexto'>> = wop,
  ) => {
    const { alcance: _a, ...resto } = o;
    AsyncStorage.setItem(clave, JSON.stringify({ op: resto, logos: l, wop: w })).catch(() => {});
  };
  const setOp = <K extends keyof OpcionesReporteCuentas>(k: K, v: OpcionesReporteCuentas[K]) => {
    setOpState((prev) => { const n = { ...prev, [k]: v }; guardar(n, logos, wop); return n; });
  };
  const setCol = (k: ColumnaCuenta, v: boolean) => {
    setOpState((prev) => { const n = { ...prev, columnas: { ...prev.columnas, [k]: v } }; guardar(n, logos, wop); return n; });
  };
  const setLogo = (k: keyof LogosReporte, v: boolean) => {
    setLogos((prev) => { const n = { ...prev, [k]: v }; guardar(op, n, wop); return n; });
  };
  const setWop = <K extends keyof typeof wop>(k: K, v: (typeof wop)[K]) => {
    setWopState((prev) => { const n = { ...prev, [k]: v }; guardar(op, logos, n); return n; });
  };

  const fuenteLista = useMemo(
    () => (op.modo === 'maquinas' && incluirPagadasMaq && listaConPagadas ? listaConPagadas : lista),
    [op.modo, incluirPagadasMaq, listaConPagadas, lista],
  );
  const elegidasBase = useMemo(() => elegirCuentas(fuenteLista, todas, marcadas, op.alcance), [fuenteLista, todas, marcadas, op.alcance]);
  const empresasModalOpts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of elegidasBase) {
      const emp = String(c.empresaNombre ?? '').trim() || 'Sin empresa';
      counts.set(emp, (counts.get(emp) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [elegidasBase]);
  const elegidas = useMemo(() => {
    return elegidasBase.filter((c) => {
      if (empresaModal) {
        const emp = String(c.empresaNombre ?? '').trim() || 'Sin empresa';
        if (emp !== empresaModal) return false;
      }
      if (monedaModal !== 'TODAS') {
        const fijo = saldoBsDe ? saldoBsDe(c, Number(c.saldo ?? c.monto ?? 0)) : null;
        const res = c.pagoResuelto ?? resolverPagoCuenta(
          {
            ...c,
            banco: c.infoPago?.datosBancarios ?? null,
            metodosActivos: c.infoPago?.metodosActivos ?? null,
          },
          tasaBcv,
          fijo,
        );
        if (res.monedaReal !== monedaModal) return false;
      }
      return true;
    });
  }, [elegidasBase, empresaModal, monedaModal, saldoBsDe, tasaBcv]);
  const empresaHeaderEfectivo = empresaModal || empresaTexto;
  const filtrado = useMemo(() => reporteEsFiltrado(elegidas, universo), [elegidas, universo]);
  const tot = useMemo(() => totalesDe(elegidas), [elegidas]);

  const textoWs = useMemo(
    () =>
      textoWhatsappReporteCuentas({
        tipo,
        cuentas: elegidas,
        op,
        wop: { ...wop, desde, hasta, empresaTexto: empresaHeaderEfectivo },
        tasaBcv,
        hoyISO: hoy,
        saldoBsDe,
      }),
    [tipo, elegidas, op, wop, desde, hasta, empresaHeaderEfectivo, tasaBcv, hoy, saldoBsDe],
  );

  const copiarWhatsapp = async () => {
    if (elegidas.length === 0) {
      toast.error(op.alcance === 'marcadas' ? 'No has marcado ninguna cuenta.' : 'La lista está vacía.');
      return;
    }
    if (copiar) {
      await copiar(textoWs, '📋 Reporte de Tesorería copiado para WhatsApp.');
      return;
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoWs);
        toast.success('📋 Reporte de Tesorería copiado para WhatsApp.');
        return;
      }
      toast.success('📋 Reporte de Tesorería listo.');
    } catch {
      toast.error('No se pudo copiar al portapapeles.');
    }
  };

  const enviarWhatsapp = async () => {
    if (elegidas.length === 0) {
      toast.error(op.alcance === 'marcadas' ? 'No has marcado ninguna cuenta.' : 'La lista está vacía.');
      return;
    }
    const url = urlWhatsappReporteCuentas(textoWs);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
      else await Linking.openURL(url);
    } catch {
      toast.error('No se pudo abrir WhatsApp. Usa el botón Copiar.');
    }
  };

  const generar = async () => {
    if (elegidas.length === 0) {
      toast.error(op.alcance === 'marcadas' ? 'No has marcado ninguna cuenta.' : 'La lista está vacía.');
      return;
    }
    setGenerando(true);
    try {
      const noAnuladas = elegidas.filter((c) => c.situacion !== 'anulada');
      const todasAprobadasCxp =
        tipo === 'por_pagar' &&
        noAnuladas.length > 0 &&
        noAnuladas.every(
          (c: any) =>
            c.aprobacionInfo?.estado === 'aprobado' ||
            c.revisionContadoInfo?.estado === 'revisado',
        );
      let firmaAutorizacion = null;
      if (todasAprobadasCxp) {
        const refAp = (noAnuladas[0] as any)?.aprobacionInfo;
        const refRev = (noAnuladas[0] as any)?.revisionContadoInfo;
        const por = String(autorAprobadoCxp(refAp) || autorRevisadoContadoCxp(refRev) || '').trim();
        const refFecha = fechaAprobadaCxp(refAp) || fechaRevisadaContadoCxp(refRev);
        const fRes = resolverFirmanteCompra(por) ?? FIRMA_CHELY_INFO;
        firmaAutorizacion = {
          imgDataUri: fRes.img,
          cargoLabel: fRes.label,
          nombreFirmante: resolverFirmanteCompra(por) ? por : (por ? `${por} · JESÚS LOZADA` : 'JESÚS LOZADA'),
          fechaTexto: noAnuladas.length === 1 ? fmtFechaAprobacionLegible(refFecha) : null,
          flip: fRes.flip,
        };
      }
      const r = armarReporteCuentas({ tipo, cuentas: elegidas, op, tasaBcv, hoyISO: hoy, filtrado, saldoBsDe, desde, hasta, empresaTexto: empresaHeaderEfectivo, firmaAutorizacion });
      const html = pdfDocument({
        title: r.titulo,
        subtitle: r.subtitulo,
        body: r.cuerpo,
        extraCss: r.css,
        logos,
        marcaTexto: op.verMarcaTexto === true,
        verEmitida: op.verFechaEmision !== false,
      });
      await exportPdf(html, r.nombreArchivo);
    } catch (e: any) {
      toast.error(`No se pudo generar el reporte: ${e?.message ?? e}`);
    } finally {
      setGenerando(false);
    }
  };

  const cols = columnasCuentas(tipo);
  const nColsOn = cols.filter(([k]) => op.columnas[k] !== false).length;
  const caja = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm } as const;
  const tituloCaja = { color: colors.text, fontWeight: '800' as const, fontSize: 12, marginBottom: spacing.xs };
  const accion = { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt } as const;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <Screen>
        <ScrollView>
          <SectionTitle>📄 Reporte · {tituloPorDefecto(tipo)}</SectionTitle>

          {/* ── 0. FORMATO DEL REPORTE ── */}
          <View style={caja}>
            <Text style={tituloCaja}>FORMATO DEL PDF</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pastilla
                on={op.modo === 'resumen'}
                label="📊 Solo Resumen (Estilo Tesorería SOS)"
                onPress={() => {
                  const n: OpcionesReporteCuentas = {
                    ...op,
                    modo: 'resumen',
                    agrupar: op.agrupar === 'ninguno' ? 'contraparte' : op.agrupar,
                  };
                  setOpState(n);
                  guardar(n, logos, wop);
                }}
              />
              <Pastilla
                on={op.modo === 'detallado' || !op.modo}
                label="📋 Tabla Detallada (Columnas)"
                onPress={() => setOp('modo', 'detallado')}
              />
              {tipo === 'por_pagar' ? (
                <Pastilla
                  on={op.modo === 'maquinas'}
                  label="🚜 Desglose por Máquina / Reparaciones"
                  onPress={() => setOp('modo', 'maquinas')}
                />
              ) : null}
              {tipo === 'por_pagar' ? (
                <Pastilla
                  on={op.modo === 'credito'}
                  label="💳 Cuentas a Crédito (OC y OS)"
                  onPress={() => setOp('modo', 'credito')}
                />
              ) : null}
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
              {op.modo === 'resumen'
                ? 'Formato ejecutivo SOS: resumen por método de pago, total de órdenes, totales en $ USD y conversión a Bs, más tarjetas por grupo.'
                : op.modo === 'maquinas'
                ? 'Ideal para mecánicos y proveedores (ej. Emilio): agrupa máquina por máquina (con Placa), detalla qué parte se reparó (motor, caja, cajetín, cámaras), separa Mano de Obra vs Repuestos y totaliza lo pagado y pendiente.'
                : op.modo === 'credito'
                ? 'Listado exclusivo de cuentas a crédito pendientes (OC y OS), o aviso «Tesorería al día» si no hay pendientes.'
                : 'Tabla completa con filas individuales y columnas configurables.'}
            </Text>
            {op.modo === 'maquinas' && listaConPagadas ? (
              <View style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Toggle
                  on={incluirPagadasMaq}
                  label="✅ Incluir también facturas ya pagadas del proveedor / filtro actual"
                  ayuda="Permite ver todo el historial gastado por máquina con ese mecánico (pagado + pendiente), sin tener que activar «Ver pagadas» afuera."
                  onPress={() => setIncluirPagadasMaq((v) => !v)}
                />
              </View>
            ) : null}
          </View>

          {/* ── 1. QUÉ CUENTAS ── */}
          <View style={caja}>
            <Text style={tituloCaja}>QUÉ CUENTAS</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pastilla on={op.alcance === 'marcadas'} disabled={nMarcadas === 0} label={`☑ Las que marqué (${nMarcadas})`} onPress={() => setOp('alcance', 'marcadas')} />
              <Pastilla on={op.alcance === 'todas'} label={`📋 Todas las de la lista (${lista.length})`} onPress={() => setOp('alcance', 'todas')} />
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
              {op.alcance === 'marcadas'
                ? 'Entran todas las que marcaste, aunque el filtro de ahora las esconda.'
                : 'Entra la lista tal como la ves: empresa(s), búsqueda y pagadas/anuladas visibles.'}
            </Text>
            <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800', marginTop: 4 }}>
              Saldrán {tot.cantidad} cuenta(s) · saldo {usdTexto(tot.saldo)}{tasaBcv && op.columnas.bs !== false ? ` · ≈ Bs con tasa ${tasaTexto(tasaBcv)}` : ''}
            </Text>
            {filtrado && elegidas.length > 0 ? (
              <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '700', marginTop: 2 }}>
                Es una parte de la lista: el papel sale marcado «FILTRADO».
              </Text>
            ) : null}

            {empresasModalOpts.length > 1 ? (
              <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>🏢 FILTRAR POR EMPRESA EN ESTE REPORTE</Text>
                {empresasModalOpts.length > 6 ? (
                  <TextInput
                    value={busqEmpresaModal}
                    onChangeText={setBusqEmpresaModal}
                    placeholder="🔎 Buscar empresa (ej. Golden Touch)..."
                    placeholderTextColor={colors.muted}
                    style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, color: colors.text, fontSize: 12, marginBottom: 6 }}
                  />
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <Pastilla on={empresaModal === null} label={`Todas (${elegidasBase.length})`} onPress={() => setEmpresaModal(null)} />
                  {empresasModalOpts
                    .filter(([name]) => !busqEmpresaModal.trim() || norm(name).includes(norm(busqEmpresaModal)))
                    .map(([name, cnt]) => (
                      <Pastilla key={`emp-m-${name}`} on={empresaModal === name} label={`${name} (${cnt})`} onPress={() => setEmpresaModal((prev) => (prev === name ? null : name))} />
                    ))}
                </View>
              </View>
            ) : null}

            <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>💱 FILTRAR POR MONEDA REAL A PAGAR</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {([
                  ['TODAS', 'Todas'],
                  ['BS', '🇻🇪 Bs'],
                  ['USDT', '🪙 USDT'],
                  ['USD_EFECTIVO', '💵 Efectivo $'],
                  ['ZELLE', '💸 Zelle'],
                  ['MIXTO', '🔀 Mixto'],
                  ['POR_DEFINIR', '📌 Por definir'],
                ] as const).map(([k, lbl]) => (
                  <Pastilla key={`mon-m-${k}`} on={monedaModal === k} label={lbl} onPress={() => setMonedaModal(k)} />
                ))}
              </View>
            </View>
          </View>

          {/* ── 2. AGRUPAR ── */}
          {op.modo !== 'maquinas' ? (
            <View style={caja}>
              <Text style={tituloCaja}>AGRUPAR POR</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {agrupacionesCuentas(tipo).map(([k, label]) => (
                  <Pastilla key={`rca-${k}`} on={op.agrupar === k} label={label} onPress={() => setOp('agrupar', k)} />
                ))}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
                Cada grupo lleva su subtotal y al final va el total general.{op.agrupar === 'vencimiento' ? ' Tramos: vencidas · por vencer (7 días) · al día · sin fecha · pagadas o anuladas.' : ''}
              </Text>
            </View>
          ) : (
            <View style={caja}>
              <Text style={tituloCaja}>OPCIONES DEL DESGLOSE POR MÁQUINA</Text>
              <Toggle
                on={op.columnas.bs !== false}
                label="💱 Mostrar equivalente en Bs (con tasa BCV)"
                onPress={() => setCol('bs', op.columnas.bs === false)}
              />
            </View>
          )}

          {/* ── 3. COLUMNAS (solo en tabla detallada) ── */}
          {op.modo === 'maquinas' ? null : op.modo !== 'resumen' ? (
            <View style={caja}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginBottom: spacing.xs }}>
                <Text style={[tituloCaja, { marginBottom: 0 }]}>COLUMNAS ({nColsOn} de {cols.length})</Text>
                <TouchableOpacity onPress={() => { const n = { ...op, columnas: { ...COLUMNAS_POR_DEFECTO } }; setOpState(n); guardar(n, logos); }} style={accion}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>✓ Todas</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 4 }}>Lo que apagues no sale en ninguna parte del papel (ni en la tabla ni en el resumen).</Text>
              {cols.map(([k, label]) => (
                <Toggle
                  key={`rcc-${k}`}
                  on={op.columnas[k] !== false}
                  label={k === 'bs' ? '💱 Equivalente en Bs (saldo)' : label}
                  ayuda={k === 'bs'
                    ? (tasaBcv ? `Con la tasa BCV de hoy: Bs ${tasaTexto(tasaBcv)} por $. El papel dice la tasa usada.` : 'Hoy no hay tasa BCV cargada: el reporte sale sin Bs.')
                    : undefined}
                  onPress={() => setCol(k, op.columnas[k] === false)}
                />
              ))}
            </View>
          ) : (
            <View style={caja}>
              <Text style={tituloCaja}>QUÉ MOSTRAR EN LAS TARJETAS DEL RESUMEN</Text>
              <Toggle
                on={op.incluirPlanResumen !== false}
                label="📋 Plan de pagos y tasas (Euro, BCV, USDT)"
                onPress={() => setOp('incluirPlanResumen', op.incluirPlanResumen === false)}
              />
              <Toggle
                on={op.incluirNotasResumen !== false}
                label="📌 Notas y nota de espera («por qué no se ha pagado»)"
                onPress={() => setOp('incluirNotasResumen', op.incluirNotasResumen === false)}
              />
              <Toggle
                on={op.incluirBancoResumen !== false}
                label="🏦 Datos bancarios y desglose multi-proveedor"
                onPress={() => setOp('incluirBancoResumen', op.incluirBancoResumen === false)}
              />
            </View>
          )}

          {tipo === 'por_cobrar' ? (
            <View style={caja}>
              <Text style={tituloCaja}>🍽️ ALIMENTACIÓN, MENÚ Y DESCUENTOS EN EL PDF</Text>
              <Toggle
                on={op.incluirDesgloseMenu !== false}
                label="🍽️ Incluir desglose por plato (cantidades: Desayuno, Almuerzo, Hielo…)"
                onPress={() => setOp('incluirDesgloseMenu', op.incluirDesgloseMenu === false)}
              />
              <Toggle
                on={op.incluirPrecioMenu !== false}
                label="💲 Incluir precio unitario estipulado y subtotal por plato"
                onPress={() => setOp('incluirPrecioMenu', op.incluirPrecioMenu === false)}
              />
              <Toggle
                on={op.incluirDescuentoMenu !== false}
                label="🏷️ Incluir descuento aplicado y monto bruto"
                onPress={() => setOp('incluirDescuentoMenu', op.incluirDescuentoMenu === false)}
              />
            </View>
          ) : null}

          {/* ── 4. TÍTULO Y MEMBRETE ── */}
          <View style={caja}>
            <Text style={tituloCaja}>TÍTULO Y MEMBRETE</Text>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>✏️ Título propio (opcional):</Text>
            <TextInput
              value={op.titulo}
              onChangeText={(t) => setOp('titulo', t)}
              placeholder={`Por defecto: ${tituloPorDefecto(tipo)}`}
              placeholderTextColor={colors.muted}
              style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, fontSize: 12, marginBottom: spacing.xs }}
            />
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 2 }}>🏷️ Logos:</Text>
            {LOGOS.map(([k, label]) => (
              <Toggle key={`rcl-${k}`} on={logos[k]} label={label} onPress={() => setLogo(k, !logos[k])} />
            ))}
            <Toggle
              on={op.verMarcaTexto === true}
              label="📝 Marca institucional de texto («Banco Central de Venezuela / SOS La Guaira»)"
              onPress={() => setOp('verMarcaTexto', op.verMarcaTexto !== true)}
            />
            <Toggle
              on={op.verFechaEmision !== false}
              label="📅 Fecha y hora de emisión («Emitida: …»)"
              onPress={() => setOp('verFechaEmision', op.verFechaEmision === false)}
            />
          </View>

          {/* ── 5. RESUMEN EJECUTIVO PARA WHATSAPP (TESORERÍA) ── */}
          <View style={caja}>
            <Text style={tituloCaja}>💬 RESUMEN EJECUTIVO PARA WHATSAPP (TESORERÍA)</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
              Lista compacta numerada (1 línea por cuenta con total general), lista para copiar o enviar directo por WhatsApp:
            </Text>
            <Toggle
              on={wop.incluirCodigo}
              label="🔢 Incluir código / N° de requerimiento o documento (ej. REQ-0001)"
              onPress={() => setWop('incluirCodigo', !wop.incluirCodigo)}
            />
            <Toggle
              on={wop.incluirConcepto}
              label="📝 Incluir concepto / detalle debajo de cada cuenta"
              onPress={() => setWop('incluirConcepto', !wop.incluirConcepto)}
            />
            {tipo === 'por_cobrar' ? (
              <>
                <Toggle
                  on={wop.incluirDesgloseMenu !== false}
                  label="🍽️ Incluir desglose por plato / menú (ej. Desayuno, Hielo…)"
                  onPress={() => setWop('incluirDesgloseMenu', wop.incluirDesgloseMenu === false)}
                />
                <Toggle
                  on={wop.incluirPrecioMenu !== false}
                  label="💲 Incluir precio estipulado por menú y subtotal"
                  onPress={() => setWop('incluirPrecioMenu', wop.incluirPrecioMenu === false)}
                />
                <Toggle
                  on={wop.incluirDescuentoMenu !== false}
                  label="🏷️ Incluir descuento aplicado y monto bruto"
                  onPress={() => setWop('incluirDescuentoMenu', wop.incluirDescuentoMenu === false)}
                />
              </>
            ) : null}
            <Toggle
              on={wop.incluirCondiciones}
              label="🤝 Incluir condiciones / método de pago"
              onPress={() => setWop('incluirCondiciones', !wop.incluirCondiciones)}
            />
            <Toggle
              on={wop.incluirEstado}
              label="📌 Incluir estado y fecha de vencimiento"
              onPress={() => setWop('incluirEstado', !wop.incluirEstado)}
            />
            <Toggle
              on={wop.incluirBs}
              label="💱 Mostrar equivalente en Bs"
              ayuda={tasaBcv ? `Calculado con tasa BCV: Bs ${tasaTexto(tasaBcv)} por $.` : 'Sin tasa BCV cargada hoy.'}
              onPress={() => setWop('incluirBs', !wop.incluirBs)}
            />
            {tipo === 'por_pagar' ? (
              <Toggle
                on={wop.incluirPorPreparar}
                label="💳 Añadir desglose «Por preparar (según método de pago)» al final"
                onPress={() => setWop('incluirPorPreparar', !wop.incluirPorPreparar)}
              />
            ) : null}
            {op.agrupar !== 'ninguno' ? (
              <Toggle
                on={wop.respetarAgrupacion}
                label="🗂️ Separar por grupos y subtotales en el mensaje de WhatsApp"
                onPress={() => setWop('respetarAgrupacion', !wop.respetarAgrupacion)}
              />
            ) : null}

            <View
              style={{
                marginTop: spacing.xs,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceAlt,
                padding: spacing.sm,
                maxHeight: 220,
              }}
            >
              <ScrollView nestedScrollEnabled>
                <Text selectable style={{ color: colors.text, fontSize: 12, lineHeight: 17 }}>
                  {textoWs}
                </Text>
              </ScrollView>
            </View>
          </View>

          <Card>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              El alcance, la agrupación y las columnas apagadas van en el NOMBRE del archivo PDF, no en el papel. Los montos van en US$.
            </Text>
          </Card>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.lg }}>
            <TouchableOpacity onPress={onClose} style={{ flexGrow: 1, flexBasis: 90, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={copiarWhatsapp}
              disabled={elegidas.length === 0}
              style={{ flexGrow: 1, flexBasis: 130, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: elegidas.length === 0 ? 0.5 : 1 }}
            >
              <Text style={{ color: colors.brandText, fontWeight: '800' }}>📋 Copiar WS</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={enviarWhatsapp}
              disabled={elegidas.length === 0}
              style={{ flexGrow: 1, flexBasis: 140, backgroundColor: '#16A34A', borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: elegidas.length === 0 ? 0.5 : 1 }}
            >
              <Text style={{ color: '#fff', fontWeight: '900' }}>🟢 WhatsApp ({elegidas.length})</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={generar}
              disabled={generando || elegidas.length === 0}
              style={{ flexGrow: 1.2, flexBasis: 160, backgroundColor: colors.accent, borderRadius: radius.md, paddingVertical: spacing.md, alignItems: 'center', opacity: generando || elegidas.length === 0 ? 0.5 : 1 }}
            >
              <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>{generando ? 'Generando…' : `🖨️ Generar PDF (${elegidas.length})`}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </Screen>
    </Modal>
  );
}
