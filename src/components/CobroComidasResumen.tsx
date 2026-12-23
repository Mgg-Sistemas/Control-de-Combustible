// COBRO DE COMIDAS · lo que hay que cobrar (15-sep-2026).
//
// Tarjeta de la pestaña Reportes de Distribución de comida. Usa el MISMO rango y las
// MISMAS entregas que ya cargó la pantalla, y les pone precio: una cuenta por empresa
// (lo entregado por QR más lo de su gente por carnet), la nómina propia y lo que no tiene
// ficha; o, si se elige, una por ENCARGADO. Lo que no se cobra (consumo interno) se valora
// aparte y no suma al total a cobrar.
//
// ⭐ Solo lee. No cambia cómo registra la cocina ni los conteos de la pantalla.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Plegable } from './Plegable';
import { Card } from './ui';
import { CobroComidasPrecios } from './CobroComidasPrecios';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { COMPANY_MEALS, OTROS_MEAL } from '../lib/foodCompanyMeals';
import { FoodCompanyMeal, FoodDistribution } from '../types/database';
import {
  calcularCobroComidas,
  indexarConfigCuentas,
  totalCobroComidas,
  ConfigCuenta,
  CATEGORIA_OTROS,
  CuentaComida,
  DescuentoComida,
  EjeCobro,
  ItemCobro,
  EmpresaDePersona,
  PrecioComida,
  SIN_CATEGORIA,
} from '../lib/cobroComidas';
import { cargarConfigCuentas, cargarDescuentosComida, cargarEmpresaDePersonas, cargarEncargados, cargarPreciosComida, EncargadoCatalogo } from '../lib/cobroComidasDb';
import { mapaEncargadoPorEmpleado } from '../lib/comidaEncargados';
import { cargarAsignacionesEncargadoEmpleados } from '../lib/comidaEncargadosDb';
import { supabase } from '../lib/supabase';
import { PlatoCatalogo, nombreDeOpcion, resolverPlatos } from '../lib/comidaPlatos';
import { cargarPlatos } from '../lib/comidaPlatosDb';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import {
  ESTADO_FACTURA, FacturaComida, PagoComida, diferenciaDesdeFactura, estadoFactura, facturasQueTocan, filaNuevaFactura,
  numeroFactura, periodoTexto, sePuedeFacturar,
} from '../lib/comidaFacturas';
import { cargarFacturasYPagos, emitirFactura } from '../lib/comidaFacturasDb';
import { FacturasComidaPanel } from './FacturasComidaPanel';
import { PagoComidaModal } from './PagoComidaModal';
import { descuentosEfectivos, filtrarListaComidaPorTexto } from '../lib/comidaVista';

type Props = {
  desde: string;
  hasta: string;
  hoy: string;
  /** Entregas por QR del rango (sin filtrar por empresa). */
  empresas: FoodCompanyMeal[];
  /** Entregas por carnet del rango. */
  personas: FoodDistribution[];
  /** 'all' o la clave de empresa del filtro de la pantalla (company_id o nombre). */
  filtroEmpresa: string;
  canEdit: boolean;
  usuarioId: string | null;
  /** Nombre de quien usa la pantalla: queda en el contacto de cocina que cree. */
  usuarioNombre?: string | null;
  /** Si true, la tarjeta arranca expandida (útil cuando vive en su propia pestaña de Cobro). */
  abiertaPorDefecto?: boolean;
  /** Si true, renderiza directamente en una Card limpia sin caja Plegable redundante (Opción A). */
  sinPlegable?: boolean;
};

const usd = (n: number) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};
const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const etiqueta = (k: string) => {
  if (k === SIN_CATEGORIA) return 'Sin comida marcada';
  const m = COMPANY_MEALS.find((x) => x.key === k);
  return m ? `${m.icon} ${m.label}` : k;
};
/**
 * Cómo se llama el renglón en la factura. Un «Otros» se llama POR SU OPCIÓN —«🧾 HIELO»,
 * «🧾 AGUA»—, no «🧾 Otros · HIELO»: al cliente se le cobra hielo, y «Otros» es el nombre
 * de la gaveta del sistema, no el de lo que se le entregó (pedido del cliente, 23-sep-2026).
 * Uno viejo sin nombre se sigue llamando «Otros»: mejor eso que un renglón en blanco.
 */
const etiquetaItem = (it: ItemCobro) => {
  const opcion = nombreDeOpcion(it.categoria, it.plato);
  return opcion ? `${OTROS_MEAL.icon} ${opcion}` : etiqueta(it.categoria);
};
/** Cuando el precio de un plato de «Otros» lo escribió la cocina (no tiene precio propio), se dice. */
const precioItem = (it: ItemCobro) =>
  it.precio === null
    ? 'sin precio'
    : `${usd(it.precio)}${it.fuente === 'cocina' ? ' (costo de la cocina)' : ''}`;
/** Cuántas comidas de los renglones que cumplen `cond`, y de qué platos. */
const contarItems = (cuentas: CuentaComida[], cond: (it: ItemCobro) => boolean) => {
  let n = 0;
  const platos = new Set<string>();
  cuentas.forEach((c) => c.items.filter(cond).forEach((it) => { n += it.cantidad; if (it.plato) platos.add(it.plato); }));
  return { n, platos: Array.from(platos).sort((a, b) => a.localeCompare(b, 'es')) };
};
const resumirDetalle = (d: string[]) => (d.length > 4 ? `${d.slice(0, 4).join(', ')} y ${d.length - 4} más` : d.join(', '));

export function CobroComidasResumen({ desde, hasta, hoy, empresas, personas, filtroEmpresa, canEdit, usuarioId, usuarioNombre, abiertaPorDefecto = false, sinPlegable = false }: Props) {
  const { colors } = useTheme();
  const { width: winWidth } = useWindowDimensions();
  const esAncha = winWidth >= 680;
  const [precios, setPrecios] = useState<PrecioComida[] | null>(null);
  const [fichas, setFichas] = useState<Map<string, EmpresaDePersona> | null>(null);
  const [config, setConfig] = useState<ConfigCuenta[] | null>(null);
  const [encargados, setEncargados] = useState<EncargadoCatalogo[]>([]);
  const [descuentos, setDescuentos] = useState<DescuentoComida[]>([]);
  const [conDescuentos, setConDescuentos] = useState(true);
  const [encargadoPorContacto, setEncargadoPorContacto] = useState<Map<string, string | null>>(new Map());
  const [encargadoPorEmpleado, setEncargadoPorEmpleado] = useState<Map<string, string>>(new Map());
  const [platos, setPlatos] = useState<PlatoCatalogo[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTabInicial, setPanelTabInicial] = useState<'precios' | 'descuentos' | 'platos' | 'contactos' | 'encargados' | 'cuentas'>('precios');
  const [busqCuenta, setBusqCuenta] = useState('');
  const [eje, setEje] = useState<EjeCobro>('cuenta');
  // 🧾 Facturas y pagos (03-nov-2026): lo facturado se congela; acá se ve si se pagó.
  const [facturas, setFacturas] = useState<FacturaComida[]>([]);
  const [pagosF, setPagosF] = useState<PagoComida[]>([]);
  const [sinTablaFact, setSinTablaFact] = useState(false);
  const [facturasOpen, setFacturasOpen] = useState(false);
  const [porFacturar, setPorFacturar] = useState<CuentaComida | null>(null);
  const [notaFactura, setNotaFactura] = useState('');
  const [emitiendo, setEmitiendo] = useState(false);
  const [avisoFactura, setAvisoFactura] = useState<string | null>(null);
  const [pagandoF, setPagandoF] = useState<FacturaComida | null>(null);
  const cargarFacturas = useCallback(async () => {
    try {
      const r = await cargarFacturasYPagos();
      setFacturas(r.facturas); setPagosF(r.pagos); setSinTablaFact(r.sinTabla);
    } catch { /* sin facturas no se bloquea el cobro: solo no se ve el estado */ }
  }, []);
  useEffect(() => { cargarFacturas(); }, [cargarFacturas]);
  useRealtimeRefresh(['comida_facturas', 'comida_pagos'], () => { cargarFacturas(); });

  const facturar = async () => {
    if (!porFacturar) return;
    setEmitiendo(true);
    setAvisoFactura(null);
    const r = await emitirFactura(filaNuevaFactura(porFacturar, desde, hasta, etiquetaItem, notaFactura));
    setEmitiendo(false);
    if (!r.ok) { setAvisoFactura(`⚠️ ${r.error}`); return; }
    setAvisoFactura(`✅ Factura ${numeroFactura(r.data.numero)} hecha: ${porFacturar.nombre}, ${usd(porFacturar.monto)}. Ya aparece en «🧾 Facturas y pagos».`);
    setPorFacturar(null);
    setNotaFactura('');
    cargarFacturas();
  };

  const idsPersonas = useMemo(
    () => Array.from(new Set(personas.map((p) => p.employee_id).filter(Boolean) as string[])).sort(),
    [personas],
  );
  const claveIds = idsPersonas.join(',');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [p, f, c, e, pl, dRes, cRes, asigRes] = await Promise.all([
        cargarPreciosComida(),
        cargarEmpresaDePersonas(claveIds ? claveIds.split(',') : []),
        cargarConfigCuentas(),
        cargarEncargados(),
        cargarPlatos(),
        cargarDescuentosComida(),
        supabase.from('comida_contactos').select('id, encargado_id'),
        cargarAsignacionesEncargadoEmpleados().catch(() => ({ asignaciones: [], sinTabla: false })),
      ]);
      setPrecios(p);
      setPlatos(pl);
      setFichas(f);
      setConfig(c);
      setEncargados(e);
      setDescuentos(dRes.descuentos);
      const mEnc = new Map<string, string | null>();
      ((cRes.data as any[] | null) ?? []).forEach((r) => mEnc.set(String(r.id), r.encargado_id ? String(r.encargado_id) : null));
      setEncargadoPorContacto(mEnc);
      setEncargadoPorEmpleado(mapaEncargadoPorEmpleado(asigRes.asignaciones));
      setError(null);
    } catch (e: any) {
      setError(`No se pudo leer el cobro de comidas (${e?.message ?? 'revisa la conexión'}). No se muestran montos a medias: toca «Actualizar».`);
    } finally {
      setCargando(false);
    }
  }, [claveIds]);

  useEffect(() => { cargar(); }, [cargar]);

  const descuentosAplicados = useMemo(
    () => descuentosEfectivos(descuentos, conDescuentos),
    [descuentos, conDescuentos],
  );

  const cuentas = useMemo(() => {
    // Sin los platos no se sabe el precio de «Otros»: nada de montos a medias.
    if (!precios || !fichas || !config || !platos || error) return [] as CuentaComida[];
    const todas = calcularCobroComidas({
      empresas,
      personas,
      empresaDePersona: fichas,
      precios,
      config: indexarConfigCuentas(config),
      encargados: new Map(encargados.map((e) => [e.id, e.name])),
      descuentos: descuentosAplicados,
      encargadoPorContacto,
      encargadoPorEmpleado,
      eje,
      platoAPrecio: resolverPlatos(platos),
    });
    // El filtro de empresa de la pantalla solo tiene sentido viendo por cuenta.
    return eje === 'cuenta' && filtroEmpresa !== 'all' ? todas.filter((c) => c.clave === filtroEmpresa) : todas;
  }, [precios, fichas, config, platos, encargados, descuentosAplicados, encargadoPorContacto, encargadoPorEmpleado, error, empresas, personas, filtroEmpresa, eje]);

  const tot = useMemo(() => totalCobroComidas(cuentas), [cuentas]);
  // Dos avisos distintos porque se arreglan en sitios distintos: a una comida fija le
  // falta el precio en la tabla; a un plato de «Otros», el costo que escribe la cocina.
  const sinPrecioFijas = useMemo(() => contarItems(cuentas, (it) => it.precio === null && it.categoria !== CATEGORIA_OTROS).n, [cuentas]);
  // «Todos deben tener precio»: un plato de «Otros» sin precio propio se cobra con el
  // costo de la cocina, pero se avisa igual, con su nombre, para que se lo pongan.
  const otrosConCostoCocina = useMemo(() => contarItems(cuentas, (it) => it.fuente === 'cocina'), [cuentas]);
  const otrosSinNada = useMemo(() => contarItems(cuentas, (it) => it.precio === null && it.categoria === CATEGORIA_OTROS), [cuentas]);

  const cuentasFiltradas = useMemo(
    () => filtrarListaComidaPorTexto(cuentas, busqCuenta, (c) => [c.nombre, ...c.detalle]),
    [cuentas, busqCuenta],
  );

  const abrirPanelEn = (p: 'precios' | 'descuentos' | 'platos' | 'contactos' | 'encargados' | 'cuentas') => {
    setPanelTabInicial(p);
    setPanelOpen(true);
  };

  const descargarPdf = async () => {
    const filas = cuentas.map((c) =>
      `<tr><td><b>${esc(c.nombre)}</b></td><td class="r">${c.porQr || '—'}</td><td class="r">${c.porCarnet || '—'}</td><td class="r">${c.porContacto || '—'}</td><td class="r">${c.sinPrecio ? `<span class="badge-warn">${c.sinPrecio}</span>` : '—'}</td><td class="r">${c.montoInterno ? usd(c.montoInterno) : '—'}</td><td class="r b">${usd(c.monto)}</td></tr>`).join('');
    const detalle = cuentas.map((c) => `
      <h3>${esc(c.nombre)} — <span class="hl">${usd(c.monto)}</span>${c.montoInterno ? ` · <span class="badge-int">Interno ${usd(c.montoInterno)}</span>` : ''}${c.descuentoTotal && c.descuentoTotal > 0 ? ` · <span class="badge-desc">Desc. -${usd(c.descuentoTotal)}</span>` : ''}</h3>
      ${c.detalle.length ? `<p class="n">${esc(c.detalle.join(', '))}</p>` : ''}
      <table><thead><tr><th>Comida</th><th class="r">Cantidad</th><th class="r">Precio</th><th class="r">Monto</th><th>Estado</th></tr></thead>
      <tbody>${c.items.map((it) => `<tr><td>${esc(etiquetaItem(it))}</td><td class="r">${it.cantidad}</td><td class="r">${esc(precioItem(it))}</td><td class="r b">${it.precio === null ? '<span class="badge-warn">Sin precio</span>' : usd(it.monto)}</td><td>${it.seCobra ? '<span class="badge-ok">Se cobra</span>' : '<span class="badge-int">Consumo interno</span>'}</td></tr>`).join('')}</tbody></table>`).join('');
    const html = pdfDocument({
      title: 'Cobro de comidas',
      subtitle: `Del ${dmy(desde)} al ${dmy(hasta)} · ${eje === 'encargado' ? 'por encargado' : 'por cuenta'}${conDescuentos ? '' : ' · sin descuentos (precio fijo)'}`,
      extraCss: `
        .kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 12px}
        .kpi-card{border:1px solid #D8E0EA;border-radius:8px;padding:8px 10px;background:#F8FAFC}
        .kpi-card.pri{background:#16324F;border-color:#16324F;color:#fff}
        .kpi-lbl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;color:#64748B}
        .kpi-card.pri .kpi-lbl{color:#CBD5E1}
        .kpi-val{font-size:15px;font-weight:900;color:#0F172A;margin-top:2px;font-variant-numeric:tabular-nums}
        .kpi-card.pri .kpi-val{color:#fff}
        .kpi-sub{font-size:9px;color:#475569;margin-top:1px}
        .kpi-card.pri .kpi-sub{color:#E2E8F0}
        table{width:100%;border-collapse:collapse;font-size:10.5px;margin:4px 0 10px}
        th,td{border:1px solid #D8E0EA;padding:5px 7px;text-align:left}
        th{background:#16324F;color:#fff;font-weight:700}
        tbody tr:nth-child(even) td{background:#F8FAFC}
        td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}td.c{text-align:center}td.b{font-weight:700}
        tfoot td{background:#EAF1FB;color:#16324F;font-weight:800;border-top:2px solid #16324F}
        h3{font-size:12.5px;color:#16324F;margin:14px 0 3px;padding-bottom:2px;border-bottom:1px solid #E2E8F0}
        .hl{color:#15803D;font-weight:900}
        p.n{font-size:10px;color:#64748B;margin:0 0 4px}
        .badge-ok{display:inline-block;padding:1px 6px;border-radius:999px;background:#DCFCE7;color:#166534;font-size:9.5px;font-weight:700}
        .badge-int{display:inline-block;padding:1px 6px;border-radius:999px;background:#E2E8F0;color:#334155;font-size:9.5px;font-weight:700}
        .badge-desc{display:inline-block;padding:1px 6px;border-radius:999px;background:#DBEAFE;color:#1E40AF;font-size:9.5px;font-weight:700}
        .badge-warn{display:inline-block;padding:1px 6px;border-radius:999px;background:#FEF3C7;color:#92400E;font-size:9.5px;font-weight:700}`,
      body: `
        <div class="kpi-grid">
          <div class="kpi-card pri">
            <div class="kpi-lbl">Total a cobrar</div>
            <div class="kpi-val">${usd(tot.monto)}</div>
            <div class="kpi-sub">${tot.cobradas} comida(s) cobradas</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-lbl">${eje === 'encargado' ? 'Encargados' : 'Cuentas'}</div>
            <div class="kpi-val">${cuentas.length}</div>
            <div class="kpi-sub">${conDescuentos ? 'Tarifa con descuentos' : 'Precio fijo sin desc.'}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-lbl">Consumo interno</div>
            <div class="kpi-val">${usd(tot.montoInterno)}</div>
            <div class="kpi-sub">${tot.comidasInternas} comida(s) no cobradas</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-lbl">Sin precio</div>
            <div class="kpi-val">${tot.sinPrecio}</div>
            <div class="kpi-sub">${tot.sinPrecio > 0 ? 'Revisar tarifas' : 'Todo valorizado'}</div>
          </div>
        </div>
        <table><thead><tr><th>${eje === 'encargado' ? 'Encargado' : 'Cuenta'}</th><th class="r">Por QR</th><th class="r">Por carnet</th><th class="r">Contactos</th><th class="r">Sin precio</th><th class="r">Consumo interno</th><th class="r">A cobrar</th></tr></thead>
        <tbody>${filas || '<tr><td colspan="7" class="c">Sin comidas en el rango</td></tr>'}</tbody>
        <tfoot><tr><td>TOTAL</td><td class="r">${cuentas.reduce((a, c) => a + c.porQr, 0)}</td><td class="r">${cuentas.reduce((a, c) => a + c.porCarnet, 0)}</td><td class="r">${cuentas.reduce((a, c) => a + c.porContacto, 0)}</td><td class="r">${tot.sinPrecio}</td><td class="r">${usd(tot.montoInterno)}</td><td class="r">${usd(tot.monto)}</td></tr></tfoot></table>
        ${detalle}`,
    });
    await exportPdf(html, `Cobro de comidas ${dmy(desde)} a ${dmy(hasta)}${conDescuentos ? '' : ' sin descuentos'}`);
  };

  const accionesCobro = [
    { key: 'precios', label: '💲 Precios y cuentas', onPress: () => abrirPanelEn('precios'), principal: false, disabled: false },
    { key: 'refresh', label: cargando ? 'Actualizando…' : '↻ Actualizar', onPress: cargar, principal: false, disabled: cargando },
    { key: 'pdf', label: '📄 PDF del cobro', onPress: descargarPdf, principal: true, disabled: !!error || !cuentas.length },
    { key: 'facturas', label: '🧾 Facturas y pagos', onPress: () => setFacturasOpen(true), principal: false, disabled: false },
  ];
  const filasAcciones = esAncha
    ? [accionesCobro]
    : [accionesCobro.slice(0, 2), accionesCobro.slice(2, 4)];
  const chipEje = (key: EjeCobro, label: string) => {
    const on = eje === key;
    return (
      <TouchableOpacity key={key} onPress={() => { setEje(key); setAbierta(null); }}
        style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface }}>
        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
      </TouchableOpacity>
    );
  };

  const contenido = (
    <>
      {sinPlegable ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>💵 Cobro de comidas</Text>
          <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>
            {dmy(desde)} al {dmy(hasta)}
          </Text>
        </View>
      ) : null}
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
        Lo entregado en el rango seleccionado con el precio vigente de cada comida. El consumo interno se muestra aparte y no suma al total a cobrar.
      </Text>

      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.xs, alignItems: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>Agrupar:</Text>
        {chipEje('cuenta', '🏢 Cuenta')}
        {chipEje('encargado', '👤 Encargado')}
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.sm, alignItems: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>Tarifa:</Text>
        <TouchableOpacity
          onPress={() => setConDescuentos(true)}
          style={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: conDescuentos ? colors.brand : colors.border,
            backgroundColor: conDescuentos ? colors.brand : colors.surface,
          }}
        >
          <Text style={{ color: conDescuentos ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
            🏷️ Con descuentos
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setConDescuentos(false)}
          style={{
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: !conDescuentos ? colors.brand : colors.border,
            backgroundColor: !conDescuentos ? colors.brand : colors.surface,
          }}
        >
          <Text style={{ color: !conDescuentos ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
            💲 Sin descuentos (precio fijo)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Rejilla simétrica 2×2 en teléfono / 4 iguales en PC */}
      <View style={{ gap: spacing.xs }}>
        {filasAcciones.map((fila, idx) => (
          <View key={`acc-row-${idx}`} style={{ flexDirection: 'row', gap: spacing.xs }}>
            {fila.map((b) => (
              <TouchableOpacity
                key={b.key}
                disabled={b.disabled}
                onPress={b.onPress}
                style={{
                  flex: 1,
                  flexBasis: 0,
                  minWidth: 0,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.xs,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: b.principal ? colors.brand : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: b.principal ? colors.brand : colors.border,
                  opacity: b.disabled ? 0.5 : 1,
                }}
              >
                <Text style={{ color: b.principal ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }} numberOfLines={1}>
                  {b.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
      {sinTablaFact ? (
        <Text style={{ color: colors.warning, fontSize: 12, marginTop: spacing.xs }}>
          ⚠️ Las facturas y pagos todavía no están activos: falta crear sus tablas (SQL pendiente).
        </Text>
      ) : null}
      {avisoFactura ? (
        <Text style={{ color: avisoFactura.startsWith('✅') ? colors.success : colors.danger, fontWeight: '800', fontSize: 13, marginTop: spacing.xs }}>{avisoFactura}</Text>
      ) : null}

      {error ? (
        <View style={{ marginTop: spacing.sm, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoftBg, borderRadius: radius.md, padding: spacing.sm }}>
          <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>⚠️ {error}</Text>
        </View>
      ) : (
        <View style={{ marginTop: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brand, padding: spacing.sm }}>
          <Text style={{ color: colors.brandContrast, opacity: 0.85, fontSize: 11, fontWeight: '800' }}>TOTAL A COBRAR</Text>
          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 20, fontVariant: ['tabular-nums'] as any }}>{usd(tot.monto)}</Text>
          <Text style={{ color: colors.brandContrast, fontSize: 12 }}>
            {tot.cobradas} comida(s) a cobrar{tot.sinPrecio ? ` · ⚠️ ${tot.sinPrecio} sin precio` : ''}
          </Text>
          {tot.comidasInternas ? (
            <Text style={{ color: colors.brandContrast, fontSize: 12, marginTop: 2 }}>
              🏠 Consumo interno (no se cobra): {usd(tot.montoInterno)} · {tot.comidasInternas} comida(s)
            </Text>
          ) : null}
        </View>
      )}

      {/* Alertas accionables: tocas y saltas directo a configurar el precio o plato faltante */}
      {sinPrecioFijas > 0 && !error ? (
        <TouchableOpacity
          onPress={() => abrirPanelEn('precios')}
          activeOpacity={0.8}
          style={{ marginTop: spacing.xs, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warning + '15', borderRadius: radius.md, padding: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs }}
        >
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700', flex: 1 }}>
            ⚠️ {sinPrecioFijas} comida(s) sin precio para su fecha (no suman).
          </Text>
          <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '900' }}>Configurar →</Text>
        </TouchableOpacity>
      ) : null}
      {otrosSinNada.n > 0 && !error ? (
        <TouchableOpacity
          onPress={() => abrirPanelEn('platos')}
          activeOpacity={0.8}
          style={{ marginTop: spacing.xs, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warning + '15', borderRadius: radius.md, padding: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs }}
        >
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700', flex: 1 }}>
            ⚠️ {otrosSinNada.n} plato(s) de «Otros» sin precio{otrosSinNada.platos.length ? ` (${otrosSinNada.platos.join(', ')})` : ''}.
          </Text>
          <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '900' }}>Ir a Platos →</Text>
        </TouchableOpacity>
      ) : null}
      {otrosConCostoCocina.n > 0 && !error ? (
        <TouchableOpacity
          onPress={() => abrirPanelEn('platos')}
          activeOpacity={0.8}
          style={{ marginTop: spacing.xs, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warning + '12', borderRadius: radius.md, padding: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs }}
        >
          <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700', flex: 1 }}>
            ℹ️ {otrosConCostoCocina.n} plato(s) de «Otros» sin precio propio se están cobrando con el costo de la cocina{otrosConCostoCocina.platos.length ? ` (${otrosConCostoCocina.platos.join(', ')})` : ''}.
          </Text>
          <Text style={{ color: colors.warning, fontSize: 11.5, fontWeight: '900' }}>Fijar precio →</Text>
        </TouchableOpacity>
      ) : null}

      {/* Buscador rápido de cuentas / encargados */}
      {cuentas.length > 4 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }}>
          <TextInput
            value={busqCuenta}
            onChangeText={setBusqCuenta}
            placeholder={eje === 'encargado' ? '🔎 Buscar encargado…' : '🔎 Buscar empresa, contacto o cuenta…'}
            placeholderTextColor={colors.muted}
            style={{
              flex: 1,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.md,
              paddingHorizontal: spacing.sm,
              paddingVertical: 7,
              color: colors.text,
              backgroundColor: colors.surfaceAlt,
              fontSize: 13,
            }}
          />
          {busqCuenta.trim() ? (
            <TouchableOpacity
              onPress={() => setBusqCuenta('')}
              style={{ paddingHorizontal: spacing.sm, paddingVertical: 7, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
            >
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>✕</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {cuentasFiltradas.length === 0 && busqCuenta.trim() ? (
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, textAlign: 'center' }}>
          Sin cuentas que coincidan con «{busqCuenta.trim()}».
        </Text>
      ) : null}

      {cuentasFiltradas.map((c) => {
        const open = abierta === c.clave;
        return (
          <View key={c.clave} style={{ marginTop: spacing.sm }}>
            <TouchableOpacity onPress={() => setAbierta(open ? null : c.clave)}
              style={{ borderWidth: 1, borderColor: c.sinPrecio ? colors.warning : colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surface }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{eje === 'encargado' ? '👤' : c.clase === 'contacto' ? '📇' : '🏢'} {c.nombre}</Text>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontVariant: ['tabular-nums'] as any }}>{usd(c.monto)}</Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {c.comidas} comida(s){c.porQr ? ` · ${c.porQr} por QR` : ''}{c.porCarnet ? ` · ${c.porCarnet} por carnet` : ''}{c.porContacto ? ` · ${c.porContacto} a contactos` : ''}
                {c.comidasInternas ? ` · 🏠 interno ${usd(c.montoInterno)}` : ''}
                {c.descuentoTotal && c.descuentoTotal > 0 ? ` · 🏷️ desc. -${usd(c.descuentoTotal)}` : ''}
                {c.sinPrecio ? ` · ⚠️ ${c.sinPrecio} sin precio` : ''} · {open ? '▲ ocultar' : '▼ ver detalle'}
              </Text>
              {(eje === 'encargado' || c.detalle.length > 1) && c.detalle.length ? (
                <Text style={{ color: colors.muted, fontSize: 11 }}>{resumirDetalle(c.detalle)}</Text>
              ) : null}
            </TouchableOpacity>
            {eje === 'cuenta' && !sinTablaFact ? (() => {
              const toca = facturasQueTocan(facturas, c.clave, desde, hasta);
              if (!toca.length) {
                if (!sePuedeFacturar(c)) return null;
                return (
                  <TouchableOpacity onPress={() => { setPorFacturar(c); setNotaFactura(''); setAvisoFactura(null); }}
                    style={{ marginTop: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.brand, borderRadius: radius.md, padding: spacing.sm, alignItems: 'center' }}>
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>🧾 Facturar {periodoTexto(desde, hasta)} · {usd(c.monto)}</Text>
                  </TouchableOpacity>
                );
              }
              return toca.map((f) => {
                const e = estadoFactura(f, pagosF);
                const ui = ESTADO_FACTURA[e.estado];
                const dif = diferenciaDesdeFactura(f, desde, hasta, c.monto);
                return (
                  <View key={f.id} style={{ marginTop: 4, borderWidth: 1, borderColor: ui.color, borderRadius: radius.md, padding: spacing.sm }}>
                    <Text style={{ color: ui.color, fontWeight: '900', fontSize: 13 }}>
                      {ui.icon} {ui.texto}{e.falta > 0 ? ` · faltan ${usd(e.falta)}` : ''} · {numeroFactura(f.numero)} {periodoTexto(f.desde, f.hasta)} · {usd(f.monto_usd)}
                    </Text>
                    {dif !== 0 ? (
                      <Text style={{ color: colors.warning, fontSize: 12, marginTop: 2 }}>
                        ⚠️ Desde que se facturó, lo entregado en estos días {dif > 0 ? 'subió' : 'bajó'} {usd(Math.abs(dif))} (hoy da {usd(c.monto)}). La factura sigue en {usd(f.monto_usd)}.
                      </Text>
                    ) : null}
                    {e.estado === 'pendiente' || e.estado === 'parcial' ? (
                      <TouchableOpacity onPress={() => setPagandoF(f)} style={{ marginTop: 6, backgroundColor: colors.success, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                        <Text style={{ color: '#fff', fontWeight: '900' }}>💵 Ya pagó · registrar pago</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              });
            })() : null}
            {open ? (
              <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, padding: spacing.sm }}>
                {c.detalle.length > 4 ? <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 4 }}>{c.detalle.join(', ')}</Text> : null}
                {c.items.map((it) => (
                  <View key={`${it.categoria}|${it.plato ?? ''}|${it.precio}|${it.seCobra}`} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                    <Text style={{ color: colors.text, fontSize: 13, flex: 1 }}>
                      {etiquetaItem(it)} · {it.cantidad} × {precioItem(it)}{it.seCobra ? '' : '  · 🏠 interno'}
                    </Text>
                    <Text style={{ color: it.precio === null ? colors.warning : it.seCobra ? colors.text : colors.muted, fontWeight: '800', fontVariant: ['tabular-nums'] as any }}>
                      {it.precio === null ? '—' : usd(it.monto)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </>
  );

  return (
    <>
      {sinPlegable ? (
        <Card>{contenido}</Card>
      ) : (
        <Plegable
          titulo="💵 Cobro de comidas"
          resumen={error ? '⚠️ no se pudo leer' : `${usd(tot.monto)} a cobrar${conDescuentos ? '' : ' (sin desc.)'}${tot.montoInterno ? ` · interno ${usd(tot.montoInterno)}` : ''} · ${dmy(desde)} al ${dmy(hasta)}`}
          alerta={!!error || tot.sinPrecio > 0 || otrosConCostoCocina.n > 0}
          abiertaPorDefecto={abiertaPorDefecto}
        >
          {contenido}
        </Plegable>
      )}

      <CobroComidasPrecios
        visible={panelOpen}
        onClose={() => setPanelOpen(false)}
        canEdit={canEdit}
        usuarioId={usuarioId}
        usuarioNombre={usuarioNombre}
        hoy={hoy}
        pestanaInicial={panelTabInicial}
        onChanged={cargar}
      />

      {/* 🧾 Confirmar la factura: lo que se congela, dicho en grande. */}
      {porFacturar ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setPorFacturar(null)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md, zIndex: 9999 }}>
            <View style={{ backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 18 }}>🧾 Hacer la factura</Text>
              <Text style={{ color: colors.text, fontSize: 16, marginTop: spacing.sm, lineHeight: 23 }}>
                A <Text style={{ fontWeight: '900' }}>{porFacturar.nombre}</Text> por las comidas {periodoTexto(desde, hasta)}:{' '}
                <Text style={{ fontWeight: '900' }}>{porFacturar.cobradas} comida(s) · {usd(porFacturar.monto)}</Text>.
              </Text>
              {porFacturar.sinPrecio ? (
                <Text style={{ color: colors.warning, fontSize: 13, marginTop: 6 }}>
                  ⚠️ Tiene {porFacturar.sinPrecio} comida(s) sin precio que NO entran en esta factura. Si deben cobrarse, ponles precio antes.
                </Text>
              ) : null}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                Al hacerla, el monto queda fijo: si después se agregan o corrigen comidas de esos días, la factura no cambia y aquí se avisa la diferencia.
                La cocina la verá en «🧾 Facturas» y podrá marcar cuando paguen.
              </Text>
              <TextInput value={notaFactura} onChangeText={setNotaFactura} placeholder="Nota (opcional)" placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginTop: spacing.sm }} />
              {avisoFactura && !avisoFactura.startsWith('✅') ? <Text style={{ color: colors.danger, fontWeight: '700', marginTop: 6 }}>{avisoFactura}</Text> : null}
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                <TouchableOpacity onPress={() => setPorFacturar(null)} disabled={emitiendo} style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={facturar} disabled={emitiendo} style={{ flex: 2, backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: emitiendo ? 0.6 : 1 }}>
                  <Text style={{ color: colors.brandContrast, fontWeight: '900' }}>{emitiendo ? 'Guardando…' : '✅ Sí, hacer la factura'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      <FacturasComidaPanel visible={facturasOpen} onClose={() => { setFacturasOpen(false); cargarFacturas(); }} modo="control" hoy={hoy} />
      <PagoComidaModal
        factura={pagandoF}
        falta={pagandoF ? estadoFactura(pagandoF, pagosF).falta : 0}
        hoy={hoy}
        onClose={() => setPagandoF(null)}
        onGuardado={() => { cargarFacturas(); }}
      />
    </>
  );
}
