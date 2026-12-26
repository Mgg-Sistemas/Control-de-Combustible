// EL REPORTE DE COMIDAS, CON OPCIONES (18-sep-2026).
//
// Pedido del cliente: «desde la vista de teléfono poder imprimir los pdf, para
// empresa, para personas, para cualquier día que filtre, para un tipo de comida,
// o poder seleccionar varias opciones para poder imprimir, poder imprimirlo con
// monto y sin monto, con todas las opciones como en reportes/conteo de equipos,
// que a esos reportes se les puede quitar o colocar algo al reporte con un solo
// botón».
//
// Copia el patrón que ya está en producción: hoja inferior con su scroll,
// filtros con casillas ☑️/⬜ que se encienden VARIAS a la vez, las pastillas 🚫
// del Conteo de equipos, una frase en criollo que dice qué va a salir ANTES de
// generar, y UN SOLO botón grande. Todo con `flexWrap`, que es como se lee bien
// en el teléfono.
//
// ⚠️ DOS COSAS DISTINTAS, Y SE DICEN DISTINTO:
//    · ARRIBA los FILTROS (☑️, color de marca): cambian los totales.
//    · ABAJO las PASTILLAS (🚫, color de aviso): ocultan columnas y cuadros; los
//      totales NO cambian.
//    Si se vieran iguales, nadie sabría cuál de las dos le quitó comidas al
//    papel. Por eso el cuadro de alcance del PDF escribe siempre los filtros.
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DateField } from './DateField';
import { EncargadoCocinaSelector } from './EncargadoCocinaSelector';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { exportPdf, pdfDocument } from '../lib/pdf';
import { supabase, selectAllRows } from '../lib/supabase';
import { EncargadoCocina, filtrarEncargadosCocina, mapaEncargadoPorEmpleado, normalizarTextoEncargado, resolverEncargadoSeleccion } from '../lib/comidaEncargados';
import { cargarAsignacionesEncargadoEmpleados, cargarEncargadosCocina } from '../lib/comidaEncargadosDb';
import { COMPANY_MEALS, MEALS } from '../lib/foodCompanyMeals';
import { FoodCompanyMeal, FoodDistribution } from '../types/database';
import { DescuentoComida, PrecioComida, precioComidaEn } from '../lib/cobroComidas';
import { cargarDescuentosComida } from '../lib/cobroComidasDb';
import { ConsumoIndividualHieloAgua, EntradaHieloAgua, calcularResumenHieloAgua } from '../lib/comidaHieloAgua';
import { cargarConsumosHieloAgua, cargarEntradasHieloAgua } from '../lib/comidaHieloAguaDb';
import { PlatoCatalogo, categoriaDePlato, ordenarPlatos, platoActivo, resolverPlatos } from '../lib/comidaPlatos';
import { onlyDecimal } from '../lib/text';
import {
  OPCIONES_COMIDA_COMO_ANTES, PASTILLAS_COMIDA, alternarComida, comidaSinContenido,
  ocultosComidaEnPalabras, sufijoArchivoComida, OpcionesComida,
} from '../lib/comidaReporteOpciones';
import {
  AjustePrecioReporte, FiltroComida, MapaGrupoQrReporte, OptsPrecioReporte, SIN_ENCARGADO_FILTRO, acotarFiltro, agruparEmpresas, agruparPersonas,
  agruparPorGrupoQr, alcanceEnPalabras, aplicarPreciosDeReporte, cedulasPorClave, comidasDeContactosACobrarA, cuentaDeContacto,
  entregaPerteneceAGrupoQr, esDeContacto, claveEmpresa, clavePersona, filtrarComidas, filtroSinEntregas, lineasDetalle,
  montoPorComidaDe, precioUnitarioPorComidaDe, totalesDeGrupos,
} from '../lib/comidaReporte';
import { CSS_REPORTE_COMIDA, cuerpoReporteComida, nombreArchivoComida, tituloReporteComida, subtituloReporteComida } from '../lib/comidaReporteHtml';
import { descargarReporteComidaExcel } from '../lib/comidaReporteExcel';
import {
  PLANTILLAS_REPORTE_COMIDA,
  PlantillaReporteComidaId,
  aplicarPlantillaReporteComida,
  resumenDiarioComida,
} from '../lib/comidaVista';
import {
  ComidaQrGrupo, ComidaQrGrupoMiembro, EmpleadoGrupoQr,
  normalizarTextoQrGrupo, notaDespachoQrGrupal, resolverIntegrantesGrupoQr, tagCupoAdicionalGrupoQr,
} from '../lib/comidaQrGrupos';
import { cargarGruposQrComida } from '../lib/comidaQrGruposDb';
import { DEFAULT_GRUPOS_APARTADOS, GrupoApartadoConfig } from '../lib/nominaGrupos';
import { leerGruposApartados } from '../lib/nominaGruposStorage';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Todas las entregas ya cargadas del rango que ve la pantalla. */
  entregasEmpresa: FoodCompanyMeal[];
  entregasPersona: FoodDistribution[];
  /** Precios vigentes, para los montos. Null = todavía no cargaron. */
  precios: PrecioComida[] | null;
  /** Catálogo de platos de «Otros»: el precio de un plato sale de su nombre (el mismo de la tarjeta de cobro). */
  platos: PlatoCatalogo[] | null;
  /** Si no se pueden ver montos, la pastilla de montos se fuerza encendida. */
  puedeVerMontos: boolean;
  desdeInicial: string;
  hastaInicial: string;
  hoy: string;
  /** El filtro de empresa de la pantalla: 'all' o la clave de una empresa. */
  empresaInicial: string;
};

const CATALOGO_COMIDAS = COMPANY_MEALS.map((m) => ({ key: String(m.key), label: m.label }));

export function ComidaReporteModal({
  visible, onClose, entregasEmpresa, entregasPersona, precios: preciosBase, platos, puedeVerMontos, desdeInicial, hastaInicial, hoy, empresaInicial,
}: Props) {
  const { colors } = useTheme();
  // El mismo «nombre del plato → su precio» que usa la tarjeta de cobro.
  const platoAPrecio = useMemo(() => resolverPlatos(platos), [platos]);

  const [desde, setDesde] = useState(desdeInicial);
  const [hasta, setHasta] = useState(hastaInicial);
  const [empresasSel, setEmpresasSel] = useState<Set<string>>(new Set());
  const [personasSel, setPersonasSel] = useState<Set<string>>(new Set());
  const [comidasSel, setComidasSel] = useState<Set<string>>(new Set());
  const [conEmpresas, setConEmpresas] = useState(false);
  const [conPersonas, setConPersonas] = useState(false);
  const [conGruposQr, setConGruposQr] = useState(false);
  const [conContactos, setConContactos] = useState(false);
  const [gruposQrSel, setGruposQrSel] = useState<Set<string>>(new Set());
  const [busqGrupoQr, setBusqGrupoQr] = useState('');
  const [gruposQr, setGruposQr] = useState<ComidaQrGrupo[]>([]);
  const [miembrosQr, setMiembrosQr] = useState<ComidaQrGrupoMiembro[]>([]);
  const [empleadosQr, setEmpleadosQr] = useState<EmpleadoGrupoQr[]>([]);
  const [gruposApartados, setGruposApartados] = useState<GrupoApartadoConfig[]>(DEFAULT_GRUPOS_APARTADOS);
  const [cargandoGruposQr, setCargandoGruposQr] = useState(false);
  const [cargandoFechas, setCargandoFechas] = useState(false);
  const [rangoExtra, setRangoExtra] = useState<{
    desde: string;
    hasta: string;
    empresas: FoodCompanyMeal[];
    personas: FoodDistribution[];
  } | null>(null);
  const [opciones, setOpciones] = useState<OpcionesComida>(OPCIONES_COMIDA_COMO_ANTES);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [notaCarnet, setNotaCarnet] = useState(false);
  const [encargados, setEncargados] = useState<EncargadoCocina[]>([]);
  const [encargadoPorContacto, setEncargadoPorContacto] = useState<Map<string, string | null>>(new Map());
  const [encargadoPorEmpleado, setEncargadoPorEmpleado] = useState<Map<string, string>>(new Map());
  const [descuentos, setDescuentos] = useState<DescuentoComida[]>([]);
  const [entradasHieloAgua, setEntradasHieloAgua] = useState<EntradaHieloAgua[]>([]);
  const [consumosHieloAgua, setConsumosHieloAgua] = useState<ConsumoIndividualHieloAgua[]>([]);
  const [conHielo, setConHielo] = useState(true);
  const [conAgua, setConAgua] = useState(true);
  const [encargadosSel, setEncargadosSel] = useState<Set<string>>(new Set());
  const [busqEncargado, setBusqEncargado] = useState('');
  const [busqPersona, setBusqPersona] = useState('');
  const [editContactoId, setEditContactoId] = useState<string | null>(null);
  const [guardandoEnc, setGuardandoEnc] = useState(false);
  const [conMontoPorComida, setConMontoPorComida] = useState(false);
  const [conDescuentos, setConDescuentos] = useState(true);
  const [columnasOpen, setColumnasOpen] = useState(false);
  const [plantillaActiva, setPlantillaActiva] = useState<PlantillaReporteComidaId | null>(null);
  const [tituloPersonalizado, setTituloPersonalizado] = useState('');
  const [conGraficoDiario, setConGraficoDiario] = useState(true);
  const [excelBusy, setExcelBusy] = useState(false);
  const [ajustesPrecio, setAjustesPrecio] = useState<Record<string, AjustePrecioReporte>>({});
  const [editPreciosOpen, setEditPreciosOpen] = useState(false);
  const [editCat, setEditCat] = useState<string>(MEALS[0].key);
  const [editPrecio, setEditPrecio] = useState('');
  const [editMotivo, setEditMotivo] = useState('');

  // Al ABRIR, el modal arranca con lo que muestra la pantalla: el mismo rango y,
  // si arriba hay una empresa elegida, esa empresa sola y SIN lo de carnet.
  //
  // ⚠️ Es lo que hacía el PDF viejo, y la revisión lo cazó cuando se perdió: con
  //    la pantalla filtrada en una empresa, el papel salía con TODAS las empresas
  //    y la lista de personas con cédula. Esa hoja se le entrega a la empresa:
  //    no puede llevar lo que comieron las demás ni los datos de terceros.
  //
  //    Las selecciones se limpian cada vez: una marca que sobrevive de la vez
  //    anterior filtra sin verse (su empresa puede ya no estar en el rango).
  React.useEffect(() => {
    if (!visible) return;
    setDesde(desdeInicial);
    setHasta(hastaInicial);
    setAviso(null);
    setNotaCarnet(false);
    setPersonasSel(new Set());
    setComidasSel(new Set());
    setEncargadosSel(new Set());
    setBusqEncargado('');
    setBusqPersona('');
    setEditContactoId(null);
    setConMontoPorComida(false);
    setConDescuentos(true);
    setColumnasOpen(false);
    setPlantillaActiva(null);
    setTituloPersonalizado('');
    setConGraficoDiario(true);
    setConHielo(true);
    setConAgua(true);
    setEditPreciosOpen(false);
    setEditMotivo('');
    setAjustesPrecio({});
    const unaEmpresa = empresaInicial && empresaInicial !== 'all';
    setEmpresasSel(unaEmpresa ? new Set([empresaInicial]) : new Set());
    // Optimización responsiva (16-dic-2026): arrancan desmarcadas por defecto
    // para no renderizar cientos de chips de golpe al abrir el modal (salvo si
    // arriba ya viene filtrada una empresa puntual).
    setConEmpresas(Boolean(unaEmpresa));
    setConPersonas(false);
    setConGruposQr(false);
    setConContactos(false);
    setGruposQrSel(new Set());
    setBusqGrupoQr('');
    setRangoExtra(null);
    setCargandoFechas(false);
    setCargandoGruposQr(true);
    Promise.all([
      cargarEncargadosCocina().catch(() => [] as EncargadoCocina[]),
      supabase.from('comida_contactos').select('id, encargado_id'),
      cargarDescuentosComida().catch(() => ({ descuentos: [] as DescuentoComida[], sinTabla: false })),
      cargarAsignacionesEncargadoEmpleados().catch(() => ({ asignaciones: [], sinTabla: false })),
      cargarEntradasHieloAgua(desdeInicial, hastaInicial).catch(() => ({ entradas: [] as EntradaHieloAgua[], sinTabla: false })),
      cargarConsumosHieloAgua(desdeInicial, hastaInicial).catch(() => ({ consumos: [] as ConsumoIndividualHieloAgua[], sinTabla: false })),
      cargarGruposQrComida().catch(() => ({ grupos: [] as ComidaQrGrupo[], miembros: [] as ComidaQrGrupoMiembro[], sinTabla: false })),
      selectAllRows('employees', 'id, first_name, last_name, cedula, cargo, department, status, payroll_company_id').catch(() => [] as any[]),
      selectAllRows('payroll_companies', 'id, name').catch(() => [] as any[]),
      leerGruposApartados().catch(() => DEFAULT_GRUPOS_APARTADOS),
    ]).then(([encs, cRes, dRes, asigRes, haRes, haConRes, gRes, empRows, payCos, grpsAp]) => {
      setEncargados(encs);
      const m = new Map<string, string | null>();
      ((cRes.data as any[] | null) ?? []).forEach((r) => m.set(String(r.id), r.encargado_id ? String(r.encargado_id) : null));
      setEncargadoPorContacto(m);
      setDescuentos(dRes.descuentos);
      setEncargadoPorEmpleado(mapaEncargadoPorEmpleado(asigRes.asignaciones));
      setEntradasHieloAgua(haRes.entradas);
      setConsumosHieloAgua(haConRes.consumos);
      setGruposQr(gRes.grupos);
      setMiembrosQr(gRes.miembros);
      const payCoById = new Map<string, string>(
        ((payCos as any[]) ?? []).map((c) => [String(c.id), String(c.name ?? '')]),
      );
      setEmpleadosQr(
        ((empRows as any[]) ?? []).map((e) => ({
          ...e,
          payroll_company_name: e.payroll_company_id ? (payCoById.get(String(e.payroll_company_id)) ?? null) : null,
        })),
      );
      setGruposApartados(grpsAp);
    }).catch(() => {}).finally(() => setCargandoGruposQr(false));
  }, [visible, desdeInicial, hastaInicial, empresaInicial]);

  // Fix de fecha en desglose (16-dic-2026): si dentro del modal eligen fechas
  // fuera del rango externo precargado, consultamos automáticamente ese rango
  // en Supabase para que el reporte y el desglose tomen la fecha exacta elegida.
  React.useEffect(() => {
    if (!visible || !desde || !hasta) return;
    let d1 = desde;
    let d2 = hasta;
    if (d1 > d2) { const tmp = d1; d1 = d2; d2 = tmp; }
    const dentroPrecargado = d1 >= desdeInicial && d2 <= hastaInicial;
    if (dentroPrecargado) {
      setRangoExtra(null);
      setCargandoFechas(false);
      return;
    }
    let cancelado = false;
    setCargandoFechas(true);
    Promise.all([
      selectAllRows('food_company_meals', '*', (q) => q.gte('meal_date', d1).lte('meal_date', d2)),
      selectAllRows('food_distributions', '*', (q) => q.gte('distribution_date', d1).lte('distribution_date', d2)),
      cargarEntradasHieloAgua(d1, d2).catch(() => ({ entradas: [] as EntradaHieloAgua[], sinTabla: false })),
      cargarConsumosHieloAgua(d1, d2).catch(() => ({ consumos: [] as ConsumoIndividualHieloAgua[], sinTabla: false })),
    ])
      .then(([emps, pers, haRes, haConRes]) => {
        if (cancelado) return;
        setRangoExtra({
          desde: d1,
          hasta: d2,
          empresas: emps as FoodCompanyMeal[],
          personas: pers as FoodDistribution[],
        });
        setEntradasHieloAgua(haRes.entradas);
        setConsumosHieloAgua(haConRes.consumos);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelado) setCargandoFechas(false);
      });
    return () => { cancelado = true; };
  }, [visible, desde, hasta, desdeInicial, hastaInicial]);

  const entregasEmpresaActivas = rangoExtra ? rangoExtra.empresas : entregasEmpresa;
  const entregasPersonaActivas = rangoExtra ? rangoExtra.personas : entregasPersona;
  const rangoDesdeEfectivo = rangoExtra ? rangoExtra.desde : desdeInicial;
  const rangoHastaEfectivo = rangoExtra ? rangoExtra.hasta : hastaInicial;

  // Sin permiso de cobro no hay montos posibles: la pastilla queda encendida y
  // no se puede apagar, en vez de sacar un papel con todo en $0,00.
  const opcionesReales: OpcionesComida = useMemo(
    () => (puedeVerMontos ? opciones : { ...opciones, sinMontos: true }),
    [opciones, puedeVerMontos],
  );

  // Las empresas y personas que EXISTEN en lo cargado, para ofrecerlas.
  const empresasDisponibles = useMemo(() => {
    const m = new Map<string, string>();
    entregasEmpresaActivas.forEach((r) => m.set(claveEmpresa(r), r.company_name));
    return Array.from(m, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [entregasEmpresaActivas]);

  // Solo se ofrecen las personas de los interruptores ENCENDIDOS: ofrecer a alguien
  // que el papel no va a traer es invitar a sacar una hoja vacía. Los contactos van
  // marcados con 📇 para no confundirlos con la gente de nómina.
  const personasDisponibles = useMemo(() => {
    const m = new Map<string, string>();
    entregasPersonaActivas.forEach((r) => {
      const contacto = esDeContacto(r);
      if (contacto ? !conContactos : !conPersonas) return;
      m.set(clavePersona(r), `${contacto ? '📇 ' : ''}${r.employee_name}`);
    });
    return Array.from(m, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [entregasPersonaActivas, conPersonas, conContactos]);

  const contactoIds = useMemo(() => {
    const s = new Set<string>();
    entregasPersonaActivas.forEach((r) => { if (esDeContacto(r)) s.add(clavePersona(r)); });
    return s;
  }, [entregasPersonaActivas]);

  const nombreEncargadoPorId = useMemo(
    () => new Map(encargados.map((e) => [e.id, e.name])),
    [encargados],
  );

  const encargadoNombrePorClave = useMemo(() => {
    const m = new Map<string, string>();
    entregasPersonaActivas.forEach((r) => {
      const clave = clavePersona(r);
      const eid = (r.encargado_id ? String(r.encargado_id) : '')
        || (esDeContacto(r)
          ? (encargadoPorContacto.get(clave) ?? '')
          : (r.employee_id ? (encargadoPorEmpleado.get(r.employee_id) ?? '') : ''));
      if (eid) {
        const nom = nombreEncargadoPorId.get(eid);
        if (nom) m.set(clave, nom);
      }
    });
    return m;
  }, [entregasPersonaActivas, encargadoPorContacto, encargadoPorEmpleado, nombreEncargadoPorId]);

  const encargadosFiltrados = useMemo(
    () => filtrarEncargadosCocina(encargados, busqEncargado),
    [encargados, busqEncargado],
  );

  const personasFiltradas = useMemo(() => {
    const q = normalizarTextoEncargado(busqPersona);
    if (!q) return personasDisponibles;
    return personasDisponibles.filter((p) => {
      const enc = encargadoNombrePorClave.get(p.id) ?? '';
      return normalizarTextoEncargado(p.name).includes(q) || normalizarTextoEncargado(enc).includes(q);
    });
  }, [personasDisponibles, busqPersona, encargadoNombrePorClave]);

  const gruposQrMapa = useMemo<MapaGrupoQrReporte[]>(() => {
    return gruposQr
      .filter((g) => g.active !== false)
      .map((g) => {
        const integrantes = resolverIntegrantesGrupoQr(g, empleadosQr, miembrosQr, gruposApartados);
        return {
          id: g.id,
          nombre: g.nombre,
          empleadoIds: new Set(integrantes.map((e) => e.id)),
          tagAdicional: tagCupoAdicionalGrupoQr(g.id),
          notaPrefijo: notaDespachoQrGrupal(g.nombre),
        };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  }, [gruposQr, empleadosQr, miembrosQr, gruposApartados]);

  const gruposQrFiltrados = useMemo(() => {
    const q = normalizarTextoQrGrupo(busqGrupoQr);
    if (!q) return gruposQrMapa;
    return gruposQrMapa.filter((g) => normalizarTextoQrGrupo(g.nombre).includes(q));
  }, [gruposQrMapa, busqGrupoQr]);

  const asignarEncargadoAContacto = async (contactoId: string, encId: string | null, sinEnc: boolean) => {
    const finalId = resolverEncargadoSeleccion(sinEnc, encId);
    setGuardandoEnc(true);
    setAviso(null);
    const { data, error } = await supabase
      .from('comida_contactos')
      .update({ encargado_id: finalId })
      .eq('id', contactoId)
      .select('id');
    setGuardandoEnc(false);
    if (error) { setAviso(`❌ No se pudo guardar el encargado: ${error.message}`); return; }
    if (!data?.length) { setAviso('❌ No se guardó: hace falta permiso de escritura en Distribución de comida.'); return; }
    setEncargadoPorContacto((prev) => {
      const next = new Map(prev);
      next.set(contactoId, finalId);
      return next;
    });
  };

  // ⚠️ El filtro se ACOTA a lo cargado ANTES de usarse (`acotarFiltro`): en la PC
  //    la fecha se puede escribir fuera del calendario, y el papel no puede
  //    decir «del 1 al 18» con un solo día adentro.
  const filtro: FiltroComida = useMemo(() => acotarFiltro(
    {
      desde, hasta,
      empresas: Array.from(empresasSel),
      personas: Array.from(personasSel),
      gruposQr: Array.from(gruposQrSel),
      comidas: Array.from(comidasSel),
      encargados: (conContactos || conPersonas) ? Array.from(encargadosSel) : [],
      conEmpresas, conPersonas, conGruposQr, conContactos,
    },
    {
      desde: rangoDesdeEfectivo,
      hasta: rangoHastaEfectivo < hoy ? rangoHastaEfectivo : hoy,
      empresas: empresasDisponibles.map((e) => e.id),
      personas: personasDisponibles.map((p) => p.id),
      gruposQr: gruposQrMapa.map((g) => g.id),
    },
  ), [desde, hasta, empresasSel, personasSel, gruposQrSel, comidasSel, encargadosSel, conEmpresas, conPersonas, conGruposQr, conContactos, rangoDesdeEfectivo, rangoHastaEfectivo, hoy, empresasDisponibles, personasDisponibles, gruposQrMapa]);

  const conteoPorGrupoQr = useMemo(() => {
    const m = new Map<string, number>();
    if (!gruposQrMapa.length) return m;
    const d1 = filtro.desde;
    const d2 = filtro.hasta;
    const coms = filtro.comidas;
    for (const r of entregasPersonaActivas) {
      if (esDeContacto(r)) continue;
      const f = String(r.distribution_date ?? '').slice(0, 10);
      if ((d1 && f < d1) || (d2 && f > d2)) continue;
      const mt = String(r.meal_type ?? '').trim();
      if (coms.length && !coms.includes(mt)) continue;
      const meals = Number(r.meals) || 0;
      if (!meals) continue;
      for (const g of gruposQrMapa) {
        if (entregaPerteneceAGrupoQr(r, g)) {
          m.set(g.id, (m.get(g.id) ?? 0) + meals);
        }
      }
    }
    return m;
  }, [entregasPersonaActivas, gruposQrMapa, filtro.desde, filtro.hasta, filtro.comidas]);

  // Elegir una EMPRESA apaga lo de carnet la primera vez: las entregas por
  // carnet no dicen de qué empresa son, y dejarlas encendidas metería en el papel
  // de esa empresa lo que comió todo el mundo. Se avisa, y se puede volver a
  // encender.
  const alternarEmpresa = (clave: string) => {
    const n = new Set(empresasSel);
    if (n.has(clave)) n.delete(clave); else n.add(clave);
    if (empresasSel.size === 0 && n.size > 0 && (conPersonas || conContactos) && personasSel.size === 0) {
      setConPersonas(false);
      setConContactos(false);
      setNotaCarnet(true);
    }
    setEmpresasSel(n);
  };

  const precios = useMemo(() => {
    const lista = Object.values(ajustesPrecio);
    if (!lista.length) return preciosBase;
    return aplicarPreciosDeReporte(preciosBase, lista, filtro.desde, filtro.hasta);
  }, [preciosBase, ajustesPrecio, filtro.desde, filtro.hasta]);

  const etiquetaCat = (cat: string) => {
    const m = MEALS.find((x) => x.key === cat);
    if (m) return m.label;
    const pl = (platos ?? []).find((x) => categoriaDePlato(x.id) === cat);
    return pl?.name ?? cat;
  };

  const nombres = useMemo(() => ({
    empresas: new Map(empresasDisponibles.map((e) => [e.id, e.name])),
    personas: new Map(personasDisponibles.map((p) => [p.id, p.name])),
    gruposQr: new Map(gruposQrMapa.map((g) => [g.id, g.nombre])),
    comidas: new Map(CATALOGO_COMIDAS.map((c) => [c.key, c.label])),
    encargados: nombreEncargadoPorId,
    ajustesPrecio: Object.values(ajustesPrecio).map(
      (a) => `${etiquetaCat(a.categoria)} a $${a.precio.toFixed(2)} (${a.motivo})`,
    ),
    descuentosOmitidos: !conDescuentos && !opcionesReales.sinMontos,
  }), [empresasDisponibles, personasDisponibles, gruposQrMapa, nombreEncargadoPorId, ajustesPrecio, platos, conDescuentos, opcionesReales.sinMontos]);

  const descuentosAplicados = useMemo(
    () => (conDescuentos ? descuentos : []),
    [conDescuentos, descuentos],
  );

  const optsPrecio = useMemo<OptsPrecioReporte | undefined>(
    () => (descuentosAplicados.length || encargadoPorContacto.size || encargadoPorEmpleado.size
      ? { descuentos: descuentosAplicados, encargadoPorContacto, encargadoPorEmpleado }
      : undefined),
    [descuentosAplicados, encargadoPorContacto, encargadoPorEmpleado],
  );

  // Se calcula en vivo para poder decir CUÁNTO va a salir antes de generar: un
  // botón que produce una hoja vacía se toca dos veces y se pierde la confianza.
  const previo = useMemo(() => {
    const e = filtrarComidas({ empresas: entregasEmpresaActivas, personas: entregasPersonaActivas }, filtro, encargadoPorContacto, encargadoPorEmpleado, gruposQrMapa);
    const gE = agruparEmpresas(e.empresas, precios, platoAPrecio, optsPrecio);
    const gP = optsPrecio ? agruparPersonas(e.personas, precios, platoAPrecio, optsPrecio) : agruparPersonas(e.personas, precios, platoAPrecio);
    const gQr = conGruposQr
      ? agruparPorGrupoQr(e.personas, gruposQrMapa, filtro.gruposQr, precios, platoAPrecio, optsPrecio)
      : [];
    return {
      e, gE, gP, gQr, totales: totalesDeGrupos(gE, gP), vacio: filtroSinEntregas(e),
      // ¿El papel es de UN contacto? Entonces se encabeza como su cuenta.
      cuenta: cuentaDeContacto(e),
      // Comidas de contactos que se le cobran a la(s) empresa(s) elegida(s) y que este
      // papel NO trae: la tarjeta de cobro sí se las suma, y hay que decirlo.
      deContactosFuera: conContactos ? 0 : comidasDeContactosACobrarA(entregasPersonaActivas, filtro),
    };
  }, [entregasEmpresaActivas, entregasPersonaActivas, filtro, precios, platoAPrecio, conContactos, conGruposQr, encargadoPorContacto, encargadoPorEmpleado, optsPrecio, gruposQrMapa]);

  const platosActivos = useMemo(() => ordenarPlatos(platos ?? []).filter(platoActivo), [platos]);

  const abrirEditorPrecio = (cat?: string) => {
    const k = cat ?? editCat;
    setEditCat(k);
    const ajuste = ajustesPrecio[k];
    const vig = precioComidaEn(preciosBase, k, filtro.hasta || hoy);
    setEditPrecio(ajuste ? String(ajuste.precio) : vig ? String(vig.precio) : '');
    setEditMotivo(ajuste?.motivo ?? '');
    setEditPreciosOpen(true);
  };

  const aplicarPrecioReporte = () => {
    setAviso(null);
    const valNum = Number(String(editPrecio ?? '').replace(',', '.'));
    if (!Number.isFinite(valNum) || valNum <= 0) {
      setAviso('❌ Escribe un precio mayor que 0 para el reporte.');
      return;
    }
    const mot = editMotivo.replace(/\s+/g, ' ').trim();
    if (!mot || mot.length < 3) {
      setAviso('❌ Escribe el motivo del cambio (obligatorio, mínimo 3 caracteres).');
      return;
    }
    setAjustesPrecio((prev) => ({
      ...prev,
      [editCat]: { categoria: editCat, precio: Math.round(valNum * 100) / 100, motivo: mot },
    }));
    setEditPreciosOpen(false);
    setEditMotivo('');
  };

  const quitarAjustePrecio = (cat: string) => {
    setAjustesPrecio((prev) => {
      const next = { ...prev };
      delete next[cat];
      return next;
    });
  };

  const alternarEn = (set: Set<string>, poner: (s: Set<string>) => void, clave: string) => {
    const n = new Set(set);
    if (n.has(clave)) n.delete(clave); else n.add(clave);
    poner(n);
  };

  const resumenHieloAgua = useMemo(() => {
    const d1 = filtro.desde;
    const d2 = filtro.hasta;
    const empRango = entregasEmpresaActivas.filter((r) => {
      const f = String(r.meal_date ?? '').slice(0, 10);
      return (!d1 || f >= d1) && (!d2 || f <= d2);
    });
    const perRango = entregasPersonaActivas.filter((r) => {
      const f = String(r.distribution_date ?? '').slice(0, 10);
      return (!d1 || f >= d1) && (!d2 || f <= d2);
    });
    const entRango = entradasHieloAgua.filter((e) => {
      const f = String(e.fecha ?? '').slice(0, 10);
      return (!d1 || f >= d1) && (!d2 || f <= d2);
    });
    const conRango = consumosHieloAgua.filter((c) => {
      const f = String(c.fecha ?? '').slice(0, 10);
      return (!d1 || f >= d1) && (!d2 || f <= d2);
    });
    return calcularResumenHieloAgua({
      entradas: entRango,
      entregasEmpresa: empRango,
      entregasPersona: perRango,
      consumosIndividuales: conRango,
    });
  }, [entradasHieloAgua, consumosHieloAgua, entregasEmpresaActivas, entregasPersonaActivas, filtro.desde, filtro.hasta]);

  const porDiaPrevio = useMemo(
    () =>
      resumenDiarioComida({
        empresas: previo.e.empresas,
        personas: previo.e.personas,
        precios: opcionesReales.sinMontos ? null : precios,
        platoAPrecio,
        optsPrecio,
      }),
    [previo.e.empresas, previo.e.personas, opcionesReales.sinMontos, precios, platoAPrecio, optsPrecio],
  );

  const aplicarPlantilla = (id: PlantillaReporteComidaId) => {
    const cfg = aplicarPlantillaReporteComida(id, puedeVerMontos);
    setPlantillaActiva(id);
    setConEmpresas(cfg.conEmpresas);
    setConPersonas(cfg.conPersonas);
    setConGruposQr(cfg.conGruposQr);
    setConContactos(cfg.conContactos);
    setConHielo(cfg.conHielo);
    setConAgua(cfg.conAgua);
    setConMontoPorComida(cfg.conMontoPorComida);
    setConGraficoDiario(cfg.conGraficoDiario);
    setOpciones(cfg.opciones);
    setNotaCarnet(false);
    setAviso(null);
  };

  const armarDatosExport = async () => {
    const e = previo.e;
    const gE = previo.gE;
    const gP = previo.gP;
    let cuentaContacto = previo.cuenta;
    if (cuentaContacto) {
      const { data: cRow } = await supabase
        .from('comida_contactos')
        .select('encargado_id')
        .eq('id', cuentaContacto.contactoId)
        .maybeSingle();
      if (cRow?.encargado_id) {
        const { data: eRow } = await supabase
          .from('comida_encargados')
          .select('name')
          .eq('id', cRow.encargado_id)
          .maybeSingle();
        if (eRow?.name) cuentaContacto = { ...cuentaContacto, encargado: eRow.name };
      }
    }
    const mostrarMontoComida = conMontoPorComida && !opcionesReales.sinMontos;
    const datos = {
      filtro,
      opciones: opcionesReales,
      comidas: CATALOGO_COMIDAS,
      gruposEmpresas: gE,
      gruposPersonas: gP,
      gruposQr: previo.gQr,
      cedulas: cedulasPorClave(e.personas),
      encargados: encargadoNombrePorClave,
      montoPorComida: mostrarMontoComida ? montoPorComidaDe(e, precios, platoAPrecio, optsPrecio) : undefined,
      precioUnitPorComida: mostrarMontoComida ? precioUnitarioPorComidaDe(e, precios, platoAPrecio, filtro.hasta, optsPrecio) : undefined,
      conMontoPorComida: mostrarMontoComida,
      // Solo se arma si va a salir: con miles de entregas es lo más pesado.
      lineas: opcionesReales.sinDetalle ? [] : lineasDetalle(e, precios, platoAPrecio, optsPrecio),
      totales: previo.totales,
      nombres,
      cuentaContacto,
      resumenHieloAgua: conHielo || conAgua ? resumenHieloAgua : null,
      conHielo,
      conAgua,
      porDia: porDiaPrevio,
      conGraficoDiario: conGraficoDiario && porDiaPrevio.length >= 2,
      tituloPersonalizado: tituloPersonalizado.trim() || null,
    };
    const sufijo = `${sufijoArchivoComida(opcionesReales)}${mostrarMontoComida ? ' con monto por comida' : ''}`;
    const nombreGrupoUnico = !previo.cuenta && !conEmpresas && !conPersonas && !conContactos && previo.gQr.length === 1
      ? previo.gQr[0].nombre
      : null;
    const nombreArchivo = nombreArchivoComida(filtro, sufijo, previo.cuenta, nombreGrupoUnico);
    return { datos, nombreArchivo };
  };

  const generar = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      const { datos, nombreArchivo } = await armarDatosExport();
      const cuerpo = cuerpoReporteComida(datos);
      const html = pdfDocument({
        title: tituloReporteComida(datos.cuentaContacto, datos.tituloPersonalizado),
        subtitle: subtituloReporteComida(filtro),
        body: cuerpo,
        extraCss: CSS_REPORTE_COMIDA,
      });
      await exportPdf(html, nombreArchivo);
    } catch (err: any) {
      setAviso('❌ No se pudo armar el reporte: ' + (err?.message ?? 'revisa la conexión'));
    } finally {
      setOcupado(false);
    }
  };

  const generarExcel = async () => {
    setExcelBusy(true);
    setAviso(null);
    try {
      const { datos, nombreArchivo } = await armarDatosExport();
      const r = descargarReporteComidaExcel(datos, nombreArchivo);
      if (!r.ok) {
        setAviso('⚠️ La descarga de Excel (.xlsx) está disponible desde el navegador web.');
      }
    } catch (err: any) {
      setAviso('❌ No se pudo generar el Excel: ' + (err?.message ?? 'revisa la conexión'));
    } finally {
      setExcelBusy(false);
    }
  };

  const casilla = (clave: string, texto: string, encendida: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={clave}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: encendida ? colors.brand : colors.border, backgroundColor: encendida ? colors.brand + '18' : colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 6 }}
    >
      <Text style={{ fontSize: 13 }}>{encendida ? '☑️' : '⬜'}</Text>
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{texto}</Text>
    </TouchableOpacity>
  );

  const rotulo = (texto: string) => (
    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, marginTop: spacing.md, marginBottom: spacing.xs }}>{texto}</Text>
  );

  const seccionCabecera = (num: string, titulo: string, sub?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md, marginBottom: spacing.xs, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.brandContrast, fontSize: 11, fontWeight: '900' }}>{num}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>{titulo}</Text>
        {sub ? <Text style={{ color: colors.muted, fontSize: 10.5 }}>{sub}</Text> : null}
      </View>
    </View>
  );

  const sinContenido = comidaSinContenido(opcionesReales) && previo.gQr.length === 0;
  const noSePuede = sinContenido || previo.vacio || (!conEmpresas && !conPersonas && !conGruposQr && !conContactos);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '92%', paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15.5 }} numberOfLines={1}>📄 Reporte de comidas</Text>
              <Text style={{ color: colors.muted, fontSize: 11 }}>PDF ejecutivo o Excel (.xlsx) en pocos clics</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>Cerrar ✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator style={{ flexShrink: 1 }}>
            {/* ── BLOQUE 1: FECHAS Y PLANTILLAS RÁPIDAS (1 CLIC) ── */}
            {seccionCabecera('1', 'Fechas y plantilla rápida', 'Elige el rango o toca una plantilla para pre-llenar todo')}
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>DESDE</Text>
                <DateField value={desde} onChange={setDesde} maxISO={hasta && hasta <= hoy ? hasta : hoy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 2 }}>HASTA</Text>
                <DateField value={hasta} onChange={setHasta} minISO={desde} maxISO={hoy} />
              </View>
            </View>
            <Text style={{ color: cargandoFechas ? colors.brandText : colors.muted, fontSize: 11, marginTop: 4, fontWeight: cargandoFechas ? '700' : '400' }}>
              {cargandoFechas
                ? '⏳ Cargando entregas del rango seleccionado…'
                : 'El desglose se actualiza automáticamente al cambiar las fechas.'}
            </Text>

            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginTop: spacing.sm, marginBottom: 4 }}>⚡ PLANTILLAS EN 1 CLIC (OPCIONAL)</Text>
            <View style={{ gap: 6 }}>
              {[PLANTILLAS_REPORTE_COMIDA.slice(0, 2), PLANTILLAS_REPORTE_COMIDA.slice(2, 4)].map((fila, idx) => (
                <View key={`tpl-row-${idx}`} style={{ flexDirection: 'row', gap: 6 }}>
                  {fila.map((tpl) => {
                    const on = plantillaActiva === tpl.id;
                    return (
                      <TouchableOpacity
                        key={tpl.id}
                        onPress={() => aplicarPlantilla(tpl.id)}
                        style={{
                          flex: 1,
                          flexBasis: 0,
                          minWidth: 0,
                          paddingVertical: 8,
                          paddingHorizontal: spacing.xs,
                          borderRadius: radius.md,
                          borderWidth: 1.5,
                          borderColor: on ? colors.brand : colors.border,
                          backgroundColor: on ? colors.brand + '18' : colors.surface,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: on ? colors.brandText : colors.text, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>
                          {tpl.icon} {tpl.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* ── BLOQUE 2: QUÉ INCLUIR Y FILTROS ── */}
            {seccionCabecera('2', 'Qué entra y filtros', 'Marca las fuentes y filtra por empresa, carnet grupal o persona')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {casilla('qr', '🏢 Entregas por empresa (QR)', conEmpresas, () => { setPlantillaActiva(null); setConEmpresas((v) => !v); })}
              {casilla('carnet', '👤 Entregas por carnet', conPersonas, () => { setPlantillaActiva(null); setConPersonas((v) => !v); setNotaCarnet(false); })}
              {casilla('grupos-qr', '👥 Carnets grupales (QR grupal)', conGruposQr, () => { setPlantillaActiva(null); setConGruposQr((v) => !v); setNotaCarnet(false); })}
              {casilla('contactos', '📇 Contactos de cocina', conContactos, () => { setPlantillaActiva(null); setConContactos((v) => !v); setNotaCarnet(false); })}
            </View>
            {!conEmpresas && !conPersonas && !conGruposQr && !conContactos ? (
              <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: spacing.xs }}>
                Marca arriba qué deseas incluir en el reporte (Empresas, Carnet, Carnets grupales y/o Contactos).
              </Text>
            ) : null}
            {previo.cuenta ? (
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700', marginTop: spacing.xs }}>
                📇 Este papel es de una sola persona: sale encabezado como {previo.cuenta.aEmpresa.length === 0 ? 'la cuenta' : 'las comidas'} de {previo.cuenta.nombre}.
                {previo.cuenta.aEmpresa.length > 0 ? ' Parte se le cobra a su empresa, y el papel lo dice arriba.' : ''}
              </Text>
            ) : null}
            {previo.deContactosFuera > 0 ? (
              <Text style={{ color: colors.warning, fontSize: 12, marginTop: spacing.xs }}>
                ⚠️ {previo.deContactosFuera} comida(s) de contactos de cocina se le cobran a lo elegido y NO van en este papel. La tarjeta «💵 Cobro de comidas» sí se las suma a la empresa: si necesitas verlas acá, enciende «📇 Contactos de cocina».
              </Text>
            ) : null}
            {notaCarnet || (!conPersonas && empresasSel.size > 0) ? (
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                Con una empresa elegida, lo de carnet queda fuera: las entregas por carnet no dicen de qué empresa son, y el papel de esa empresa llevaría lo que comió todo el mundo. Enciéndelo si de verdad lo quieres.
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.xs, gap: spacing.xs, flexWrap: 'wrap' }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>🍳 COMIDAS (VACÍO = TODAS)</Text>
              {puedeVerMontos ? (
                <TouchableOpacity
                  onPress={() => (editPreciosOpen ? setEditPreciosOpen(false) : abrirEditorPrecio())}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: editPreciosOpen ? colors.brand : colors.border,
                    backgroundColor: editPreciosOpen ? colors.brand : colors.surface,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ color: editPreciosOpen ? colors.brandContrast : colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    {editPreciosOpen ? 'Cerrar editor' : '✏️ Editar precio de comidas'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {CATALOGO_COMIDAS.map((c) =>
                casilla('c' + c.key, c.label, comidasSel.has(c.key), () => alternarEn(comidasSel, setComidasSel, c.key)),
              )}
            </View>
            {Object.values(ajustesPrecio).length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                {Object.values(ajustesPrecio).map((a) => (
                  <TouchableOpacity
                    key={a.categoria}
                    onPress={() => quitarAjustePrecio(a.categoria)}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                  >
                    <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
                      💲 {etiquetaCat(a.categoria)}: ${a.precio.toFixed(2)} ({a.motivo}) · ✕
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            {editPreciosOpen && puedeVerMontos ? (
              <View style={{ marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface, gap: spacing.xs }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>💲 Precio solo para este reporte (no cambia el precio del sistema)</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  Se aplica únicamente al rango elegido ({filtro.desde.split('-').reverse().join('/')} al {filtro.hasta.split('-').reverse().join('/')}).
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {MEALS.map((m) => (
                    <TouchableOpacity
                      key={m.key}
                      onPress={() => abrirEditorPrecio(m.key)}
                      style={{
                        paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill,
                        borderWidth: 1, borderColor: editCat === m.key ? colors.brand : colors.border,
                        backgroundColor: editCat === m.key ? colors.brand : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ color: editCat === m.key ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                        {m.icon} {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {platosActivos.map((pl) => {
                    const cat = categoriaDePlato(pl.id);
                    return (
                      <TouchableOpacity
                        key={pl.id}
                        onPress={() => abrirEditorPrecio(cat)}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: editCat === cat ? colors.brand : colors.border,
                          backgroundColor: editCat === cat ? colors.brand : colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ color: editCat === cat ? colors.brandContrast : colors.text, fontSize: 11, fontWeight: '700' }}>
                          🧾 {pl.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 11 }}>
                  Precio actual del sistema: {(() => { const p = precioComidaEn(preciosBase, editCat, filtro.hasta || hoy); return p ? `$${Number(p.precio).toFixed(2)}` : 'sin precio'; })()}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Precio para este reporte ($)</Text>
                <TextInput
                  value={editPrecio}
                  onChangeText={(v) => setEditPrecio(onlyDecimal(v))}
                  keyboardType="numeric"
                  inputMode="decimal"
                  placeholder="0,00"
                  placeholderTextColor={colors.muted}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, color: colors.text, backgroundColor: colors.surfaceAlt, fontSize: 13 }}
                />
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Motivo del cambio (obligatorio)</Text>
                <TextInput
                  value={editMotivo}
                  onChangeText={setEditMotivo}
                  placeholder="Explica por qué se ajusta este precio en el reporte…"
                  placeholderTextColor={colors.muted}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, color: colors.text, backgroundColor: colors.surfaceAlt, fontSize: 13 }}
                />
                <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 2 }}>
                  <TouchableOpacity onPress={() => setEditPreciosOpen(false)} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                  </TouchableOpacity>
                  {ajustesPrecio[editCat] ? (
                    <TouchableOpacity onPress={() => { quitarAjustePrecio(editCat); setEditPreciosOpen(false); }} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Restaurar</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity onPress={aplicarPrecioReporte} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand }}>
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>
                      ✓ Aplicar al reporte
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {conEmpresas && empresasDisponibles.length > 0 ? (
              <>
                {rotulo(`🏢 Empresas (vacío = todas · ${empresasDisponibles.length})`)}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {empresasDisponibles.map((e) =>
                    casilla('e' + e.id, e.name, empresasSel.has(e.id), () => alternarEmpresa(e.id)),
                  )}
                </View>
              </>
            ) : null}

            {conGruposQr ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.xs, gap: spacing.xs, flexWrap: 'wrap' }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    {`👥 Carnets grupales (vacío = todos · ${gruposQrMapa.length})`}
                  </Text>
                  {gruposQrMapa.length > 0 ? (
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <TouchableOpacity
                        onPress={() => setGruposQrSel(new Set(gruposQrMapa.map((g) => g.id)))}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
                      >
                        <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>✓ Todos</Text>
                      </TouchableOpacity>
                      {gruposQrSel.size > 0 ? (
                        <TouchableOpacity
                          onPress={() => setGruposQrSel(new Set())}
                          style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
                        >
                          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>✕ Limpiar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}
                </View>
                {cargandoGruposQr ? (
                  <Text style={{ color: colors.muted, fontSize: 11.5 }}>⏳ Cargando carnets grupales…</Text>
                ) : gruposQrMapa.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 11.5 }}>No hay carnets grupales activos registrados.</Text>
                ) : (
                  <>
                    {gruposQrMapa.length > 6 ? (
                      <TextInput
                        value={busqGrupoQr}
                        onChangeText={setBusqGrupoQr}
                        placeholder="🔎 Buscar carnet grupal…"
                        placeholderTextColor={colors.muted}
                        style={{
                          borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
                          paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
                          color: colors.text, backgroundColor: colors.surface, fontSize: 13, marginBottom: spacing.xs,
                        }}
                      />
                    ) : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {gruposQrFiltrados.map((g) => {
                        const cant = conteoPorGrupoQr.get(g.id) ?? 0;
                        const label = cant > 0 ? `${g.nombre} (${cant})` : g.nombre;
                        return casilla('gqr-' + g.id, label, gruposQrSel.has(g.id), () => alternarEn(gruposQrSel, setGruposQrSel, g.id));
                      })}
                    </View>
                  </>
                )}
              </>
            ) : null}

            {(conContactos || conPersonas) && (contactoIds.size > 0 || encargados.length > 0) ? (
              <>
                {rotulo('👤 Encargado (empleados y contactos · vacío = todos)')}
                <TextInput
                  value={busqEncargado}
                  onChangeText={setBusqEncargado}
                  placeholder="🔎 Buscar encargado (solo Cocina)…"
                  placeholderTextColor={colors.muted}
                  style={{
                    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
                    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
                    color: colors.text, backgroundColor: colors.surface, fontSize: 13, marginBottom: spacing.xs,
                  }}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {casilla('enc-sin', 'Sin encargado', encargadosSel.has(SIN_ENCARGADO_FILTRO), () => alternarEn(encargadosSel, setEncargadosSel, SIN_ENCARGADO_FILTRO))}
                  {encargadosFiltrados.map((enc) =>
                    casilla('enc-' + enc.id, enc.name, encargadosSel.has(enc.id), () => alternarEn(encargadosSel, setEncargadosSel, enc.id)),
                  )}
                </View>
              </>
            ) : null}

            {(conPersonas || conContactos) && personasDisponibles.length > 0 ? (
              <>
                {rotulo(`👤 Personas (vacío = todas · ${personasDisponibles.length})`)}
                {personasDisponibles.length > 6 ? (
                  <TextInput
                    value={busqPersona}
                    onChangeText={setBusqPersona}
                    placeholder="🔎 Buscar persona, contacto o encargado…"
                    placeholderTextColor={colors.muted}
                    style={{
                      borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
                      paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
                      color: colors.text, backgroundColor: colors.surface, fontSize: 13, marginBottom: spacing.xs,
                    }}
                  />
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {personasFiltradas.map((p) => {
                    const esContacto = contactoIds.has(p.id);
                    const encNom = esContacto ? encargadoNombrePorClave.get(p.id) : undefined;
                    const etiqueta = encNom ? `${p.name} · 👤 ${encNom}` : p.name;
                    if (!esContacto) {
                      return casilla('p' + p.id, etiqueta, personasSel.has(p.id), () => alternarEn(personasSel, setPersonasSel, p.id));
                    }
                    const editandoEste = editContactoId === p.id;
                    return (
                      <View key={'p' + p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        {casilla('p' + p.id, etiqueta, personasSel.has(p.id), () => alternarEn(personasSel, setPersonasSel, p.id))}
                        <TouchableOpacity
                          onPress={() => setEditContactoId(editandoEste ? null : p.id)}
                          style={{
                            borderRadius: radius.pill, borderWidth: 1,
                            borderColor: editandoEste ? colors.brand : colors.border,
                            backgroundColor: editandoEste ? colors.brand : colors.surface,
                            paddingHorizontal: spacing.sm, paddingVertical: 6,
                          }}
                        >
                          <Text style={{ fontSize: 12, color: editandoEste ? colors.brandContrast : colors.text, fontWeight: '700' }}>
                            ✏️
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
                {editContactoId ? (
                  <View style={{ marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                        👤 Encargado de {personasDisponibles.find((x) => x.id === editContactoId)?.name ?? 'contacto'}
                      </Text>
                      <TouchableOpacity onPress={() => setEditContactoId(null)}>
                        <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>Cerrar</Text>
                      </TouchableOpacity>
                    </View>
                    <EncargadoCocinaSelector
                      encargados={encargados}
                      selectedId={encargadoPorContacto.get(editContactoId) ?? null}
                      sinEncargado={!encargadoPorContacto.get(editContactoId)}
                      canEdit={true}
                      disabled={guardandoEnc}
                      onSelect={(id, sin) => asignarEncargadoAContacto(editContactoId, id, sin)}
                      onCatalogoChanged={setEncargados}
                    />
                  </View>
                ) : null}
              </>
            ) : null}

            {/* ── BLOQUE 3: OPCIONES DEL DOCUMENTO ── */}
            {seccionCabecera('3', 'Opciones del documento', 'Título, gráfico por día, columnas ocultas, hielo/agua y montos')}

            {/* Título personalizado opcional */}
            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800', marginBottom: 3 }}>✏️ TÍTULO PERSONALIZADO (VACÍO = AUTOMÁTICO)</Text>
            <TextInput
              value={tituloPersonalizado}
              onChangeText={setTituloPersonalizado}
              placeholder={tituloReporteComida(previo.cuenta)}
              placeholderTextColor={colors.muted}
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: 7,
                color: colors.text,
                backgroundColor: colors.surface,
                fontSize: 12.5,
                marginBottom: spacing.xs,
              }}
            />

            {porDiaPrevio.length >= 2 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
                {casilla('graf-dia', `📊 Incluir gráfico de barras por día (${porDiaPrevio.length} días)`, conGraficoDiario, () => setConGraficoDiario((v) => !v))}
              </View>
            ) : null}

            {/* Acordeón limpio para personalizar columnas/cuadros ocultos del PDF */}
            <View style={{ marginTop: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' }}>
              <TouchableOpacity
                onPress={() => setColumnasOpen((v) => !v)}
                activeOpacity={0.75}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.sm, gap: spacing.sm }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    ⚙️ Personalizar columnas del PDF (opcional)
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }} numberOfLines={columnasOpen ? undefined : 2}>
                    {ocultosComidaEnPalabras(opcionesReales)}
                    {puedeVerMontos ? '' : ' Los montos no salen porque no tienes permiso completo de Comida.'}
                  </Text>
                </View>
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 12 }}>
                  {columnasOpen ? '▲ Ocultar' : '▼ Editar'}
                </Text>
              </TouchableOpacity>

              {columnasOpen ? (
                <View style={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    {PASTILLAS_COMIDA.map((p) => {
                      const forzada = p.key === 'sinMontos' && !puedeVerMontos;
                      const on = opcionesReales[p.key];
                      return (
                        <TouchableOpacity
                          key={p.key}
                          disabled={forzada}
                          onPress={() => { setPlantillaActiva(null); setOpciones((o) => alternarComida(o, p.key)); }}
                          style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.warning : colors.border, backgroundColor: on ? colors.warning : colors.surfaceAlt, paddingHorizontal: spacing.md, paddingVertical: 6, opacity: forzada ? 0.6 : 1 }}
                        >
                          <Text style={{ color: on ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '700' }}>{p.chip}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            {rotulo('🧊 Cuadro de Hielo y 💧 Agua en el PDF / Excel')}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {casilla('ha-hielo', '🧊 Incluir Hielo (bolsas)', conHielo, () => setConHielo((v) => !v))}
              {casilla('ha-agua', '💧 Incluir Agua (botellones)', conAgua, () => setConAgua((v) => !v))}
            </View>

            {puedeVerMontos ? (
              <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {casilla(
                    'montos-on',
                    opcionesReales.sinMontos ? '💲 Incluir montos ($) en el reporte' : '💲 Montos ($) incluidos',
                    !opcionesReales.sinMontos,
                    () => setOpciones((o) => alternarComida(o, 'sinMontos')),
                  )}
                  {casilla(
                    'monto-comida',
                    '💵 Mostrar monto ($) por comida',
                    conMontoPorComida && !opcionesReales.sinMontos,
                    () => {
                      if (opcionesReales.sinMontos) {
                        setOpciones((o) => ({ ...o, sinMontos: false }));
                        setConMontoPorComida(true);
                        return;
                      }
                      setConMontoPorComida((v) => !v);
                    },
                  )}
                </View>
                {!opcionesReales.sinMontos ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' }}>
                    <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700' }}>Tarifa:</Text>
                    {casilla('desc-con', '🏷️ Con descuentos', conDescuentos, () => setConDescuentos(true))}
                    {casilla('desc-sin', '💲 Sin descuentos (precio fijo)', !conDescuentos, () => setConDescuentos(false))}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Detalle completo de filtros aplicados */}
            <View style={{ marginTop: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surface }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, marginBottom: 2 }}>🔎 Alcance seleccionado</Text>
              {alcanceEnPalabras(filtro, nombres).map((l) => (
                <Text key={l} style={{ color: colors.muted, fontSize: 11 }}>• {l}</Text>
              ))}
            </View>

            {/* Avisos de precios/platos */}
            {puedeVerMontos && !opcionesReales.sinMontos && precios !== null && platos === null ? (
              <Text style={{ color: colors.warning, fontSize: 12, marginTop: spacing.xs }}>
                ⚠️ No se pudo leer la lista de platos: los de «Otros» saldrían con el costo de la cocina y no con su precio. Cierra, desliza hacia abajo para recargar y vuelve a abrir.
              </Text>
            ) : null}
            {puedeVerMontos && !opcionesReales.sinMontos && precios === null ? (
              <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '700', marginTop: spacing.xs }}>
                ⚠️ No se pudieron leer los precios: los montos saldrían como «sin precio». Cierra, desliza hacia abajo para recargar y vuelve a abrir, o enciende «🚫 Montos ($)».
              </Text>
            ) : null}
            <View style={{ height: spacing.md }} />
          </ScrollView>

          {/* ── BARRA INFERIOR FIJA (STICKY FOOTER) CON VISTA PREVIA + PDF + EXCEL ── */}
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, marginTop: spacing.xs, gap: 6, backgroundColor: colors.background }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, fontVariant: ['tabular-nums'] as any }}>
                📊 {previo.totales.total} comida(s) · {previo.totales.empresas} emp.{conGruposQr ? ` · ${previo.gQr.length} grupal(es)` : ''} · {previo.totales.personas} pers.
              </Text>
              {!opcionesReales.sinMontos ? (
                <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13, fontVariant: ['tabular-nums'] as any }}>
                  ${previo.totales.monto.toFixed(2)}
                </Text>
              ) : null}
            </View>
            {sinContenido ? (
              <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>
                ⚠️ Así el reporte queda sin ningún cuadro y sin listado. Enciende al menos uno.
              </Text>
            ) : previo.vacio ? (
              <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700' }}>
                ⚠️ Con esos filtros no queda ni una entrega. Marca una fuente o ajusta el rango.
              </Text>
            ) : null}
            {aviso ? (
              <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700' }}>{aviso}</Text>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={generar}
                disabled={ocupado || excelBusy || noSePuede}
                activeOpacity={0.85}
                style={{
                  flex: 1.4,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: 12,
                  alignItems: 'center',
                  opacity: ocupado || excelBusy || noSePuede ? 0.5 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900', fontSize: 13.5 }} numberOfLines={1}>
                  {ocupado ? 'Generando PDF…' : '📄 Generar PDF'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={generarExcel}
                disabled={ocupado || excelBusy || noSePuede}
                activeOpacity={0.85}
                style={{
                  flex: 1,
                  backgroundColor: '#15803D',
                  borderRadius: radius.md,
                  paddingVertical: 12,
                  alignItems: 'center',
                  opacity: ocupado || excelBusy || noSePuede ? 0.5 : 1,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 }} numberOfLines={1}>
                  {excelBusy ? 'Generando…' : '📥 Excel (.xlsx)'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
