// 💰 REPORTE CONSOLIDADO DE PAGOS (19-oct-2026) — pestaña de Reportes.
//
// Pedido del cliente: «un reporte en el cual yo pueda ver horómetros, pagos por
// viajes, pagos por pesos y jornada… sumamente versátil: que si no quiero que
// salga algo no salga, que no me salga una maquinaria si no quiero, un monto
// total por cada cosa y un total también, que si no necesito que sume algo lo
// pueda quitar, por empresa o por maquinaria o por cualquier opción… para el
// jefe, con su resumen ejecutivo con todo».
//
// ⭐ ESTE ARCHIVO NO CALCULA PLATA NI TOCA LA BASE («ese reporte no inventa
//    nada, solo reutiliza la información ya existente»): recibe el monto por
//    máquina que ya calcularon los CUATRO motores de siempre —
//    jornadas (Control de pagos), pago por horómetro (filasPagoHorometro),
//    pago por viajes (calcularPagoViajes) y pago por peso (calcularPagoPeso) —
//    y solo agrupa, suma, arma el resumen ejecutivo y pinta el PDF.
//    Probado solo en `scripts/test-reporte-consolidado.mjs`.
//
// LAS TRES POSICIONES DE CADA FUENTE: 'suma' (sale y suma), 'muestra' (sale en
// gris como referencia, NO entra en ningún total) y 'oculta' (ni sale ni suma,
// sin dejar rastro — regla de la casa).
//
// ⚠️ SOLAPES: una máquina puede cobrar por jornada Y por horómetro a la vez
//    (los dos controles existen en paralelo), o un camión por viaje Y por peso
//    (peso no filtra por modo de pago). Sumar ambos puede ser pagar doble: el
//    resumen lo marca por máquina con su monto, para que el jefe lo vea sin
//    buscarlo. El reporte NO decide cuál va: eso es del que arma el papel.
import type { ResumenFrentes, EdicionResumen } from './frentesReporte';
import { aplicarEdicionResumen } from './frentesReporte';
// 🚛 La regla compartida de «qué es un camión» (el código de texto manda): para
//    que el costo por tonelada no cuente como maquinaria a un camión a jornada.
import { esCamionDeViajes } from './equipos';
// Los FRENTES viven en DOS catálogos (viajes y maquinaria) y, además, cada
// viaje lleva CONGELADO el nombre con el que se registró: «RES. CORAL» en el
// viaje y «RESIDENCIAS CORAL» en el catálogo son el mismo sitio. Cruzarlos
// perdonando solo mayúsculas y acentos partía el frente en dos renglones (uno
// con las toneladas y otro con la plata). `indiceFrentes` los junta sin tocar
// un dato — y sin juntar los que de verdad son distintos (21-oct-2026).
import { indiceFrentes, type IndiceFrentes } from './frentesNombre';
// Para empresa y categoría basta el normalizador de siempre (mayúsculas y acentos).
import { norm } from './text';

export type FuenteKey = 'jornadas' | 'horometros' | 'viajes' | 'peso';
export type ModoFuente = 'suma' | 'muestra' | 'oculta';

export const FUENTES_META: Record<FuenteKey, { icon: string; label: string }> = {
  jornadas: { icon: '🕐', label: 'Jornadas' },
  horometros: { icon: '⚙️', label: 'Horómetros' },
  viajes: { icon: '🚛', label: 'Viajes' },
  peso: { icon: '⚖️', label: 'Peso' },
};
export const FUENTES_ORDEN: FuenteKey[] = ['jornadas', 'horometros', 'viajes', 'peso'];

// ── 🏗️🚛 LAS DOS COLUMNAS DEL PAPEL: MAQUINARIA Y ACARREO (22-oct-2026) ──────
//
// Pedido textual: «a la hora de imprimir o generar el reporte me salgan dos
// columnas, una acarreo y una maquinaria… la jornada y horómetro responden a
// maquinaria, y peso y viajes responden a acarreo; necesito que esas 4
// opciones sigan estando pero que a la hora de sacar el reporte solo estén las
// columnas de maquinaria y acarreo, y aun así que yo pueda activar y
// desactivar las subopciones como está ahorita».
//
// ⭐ LAS CUATRO FUENTES SIGUEN MANDANDO: cada una con sus tres posiciones
//    (suma / sin sumar / oculta). La columna del grupo suma SOLO las fuentes
//    del grupo que están en «suma»; si el grupo solo tiene fuentes «sin sumar»,
//    la columna sale como referencia (ref) igual que antes una fuente sola; y
//    si todas sus fuentes están ocultas, la columna no sale. Una fuente «sin
//    sumar» dentro de un grupo que sí suma se dice debajo del monto, en gris.
//    El TOTAL no cambia ni un centavo: es la misma suma, agrupada distinto.
export type GrupoKey = 'maquinaria' | 'acarreo';
export const GRUPOS_META: Record<GrupoKey, { icon: string; label: string; fuentes: readonly FuenteKey[] }> = {
  maquinaria: { icon: '🏗️', label: 'Maquinaria', fuentes: ['jornadas', 'horometros'] },
  acarreo: { icon: '🚛', label: 'Acarreo', fuentes: ['viajes', 'peso'] },
};
export const GRUPOS_ORDEN: GrupoKey[] = ['maquinaria', 'acarreo'];

export type TurnoConsolidadoKey = 'day' | 'night';

// ── 🧱🪨 SEPARACIÓN ESCOMBROS VS TRITURADO EN EL CONSOLIDADO (14-dic-2026) ────
//
// Pedido operativo: en el Consolidado no se debe ligar el acarreo de escombros
// con los frentes de material triturado (ej. Castromán / TFI). El reporte nace
// trayendo directamente SOLO Escombros, con opción de cambiar a Solo Triturado
// o Ambos (Escombros y Triturado).
export type ClaseMaterialViaje = 'escombros' | 'triturado';
export type TipoMaterialConsolidado = 'escombros' | 'triturado' | 'ambos';

export const MATERIALES_CONSOLIDADO_ORDEN: readonly TipoMaterialConsolidado[] = ['escombros', 'triturado', 'ambos'];
export const MATERIALES_CONSOLIDADO_META: Record<TipoMaterialConsolidado, { icon: string; label: string }> = {
  escombros: { icon: '🧱', label: 'Solo Escombros' },
  triturado: { icon: '🪨', label: 'Solo Triturado' },
  ambos: { icon: '🧱+🪨', label: 'Ambos (Escombros y Triturado)' },
};

const RE_MATERIAL_TRITURADO = /\b(triturad\w*|procesad\w*|piedra\w*|granzon\w*|arrocill\w*|polvill\w*|agregad\w*|cribad\w*|cernid\w*|arena|granular\w*|subbase|sub-base)\b/;
const RE_MATERIAL_ESCOMBRO = /\bescombr\w*/;

/** ¿La clasificación del catálogo corresponde explícitamente a trituración / material triturado? */
export function esCategoriaTriturado(categoria: unknown): boolean {
  return /\btritur\w*/.test(norm(String(categoria ?? '')));
}

/**
 * Clasifica un viaje en `'escombros'` o `'triturado'` según su `material_nombre`
 * congelado (con respaldo en `tipo_viaje_nombre`). Los viajes históricos previos
 * al catálogo de materiales (sin `material_nombre`) caen en `'escombros'`.
 */
export function clasificarMaterialViaje(
  v: { material_nombre?: string | null; tipo_viaje_nombre?: string | null; proyecto_operacion?: string | null } | null | undefined,
): ClaseMaterialViaje {
  const mat = norm(String(v?.material_nombre ?? ''));
  if (mat) {
    if (RE_MATERIAL_TRITURADO.test(mat)) return 'triturado';
    if (RE_MATERIAL_ESCOMBRO.test(mat)) return 'escombros';
  }
  const tipo = norm(String(v?.tipo_viaje_nombre ?? ''));
  if (tipo && RE_MATERIAL_TRITURADO.test(tipo)) return 'triturado';
  // Respaldo por operación congelada (22-dic-2026): un viaje de Miyamoto sin material
  // cargado NO debe colarse por defecto en «Solo Escombros».
  const op = norm(String(v?.proyecto_operacion ?? ''));
  if (op === 'miyamoto') return 'triturado';
  return 'escombros';
}

export function pasaFiltroMaterialViaje(
  v: { material_nombre?: string | null; tipo_viaje_nombre?: string | null; proyecto_operacion?: string | null } | null | undefined,
  tipo?: TipoMaterialConsolidado | null,
): boolean {
  const modo = tipo ?? 'escombros';
  if (modo === 'ambos') return true;
  return clasificarMaterialViaje(v) === modo;
}

export const FORMATO_TICKET_CONSOLIDADO_DEFECTO = 'Formato Principal';
export const SIN_SENTIDO_CONSOLIDADO = 'Sin sentido';
export const SIN_OPERACION_CONSOLIDADO = 'Sin definir';

/** Nombre de formato de ticket resuelto del viaje (misma regla que `formatoDeViajeOp` en `informeOperativo.ts`). */
export function formatoTicketDeViajeConsolidado(
  v: { formato_nombre?: string | null; formato_id?: string | null } | null | undefined,
): string {
  return String(v?.formato_nombre ?? v?.formato_id ?? '').trim() || FORMATO_TICKET_CONSOLIDADO_DEFECTO;
}

/** Rótulo visual amigable para Formato de Ticket en el Consolidado (sin cambiar la clave interna). */
export function etiquetaVisualFormatoConsolidado(nombre: string | null | undefined): string {
  const raw = String(nombre ?? '').trim();
  const low = norm(raw);
  if (!low || low === 'formato principal' || low === 'defecto' || low === 'default') return 'TFI (Escombro)';
  if (low === 'miyamoto') return 'MIYAMOTO (Procesado)';
  return raw;
}

/** Operación congelada del viaje ('TFI (Escombro)' | 'Miyamoto (Procesado)' | 'Sin definir'). */
export function operacionDeViajeConsolidado(
  v: { proyecto_operacion?: string | null } | null | undefined,
): string {
  const o = norm(String(v?.proyecto_operacion ?? ''));
  if (o === 'tfi') return 'TFI (Escombro)';
  if (o === 'miyamoto') return 'Miyamoto (Procesado)';
  return SIN_OPERACION_CONSOLIDADO;
}

/** Sentido operativo resuelto del viaje ('Entrada' | 'Salida' | 'Sin sentido', misma regla que `sentidoDeViajeOp`). */
export function sentidoDeViajeConsolidado(
  v: { sentido?: string | null } | null | undefined,
): string {
  const s = String(v?.sentido ?? '').trim().toLowerCase();
  return s === 'entrada' ? 'Entrada' : s === 'salida' ? 'Salida' : SIN_SENTIDO_CONSOLIDADO;
}

export type FiltroAcarreoConsolidado = {
  tipoMaterial?: TipoMaterialConsolidado | null;
  soloFormatosTicket?: readonly string[] | null;
  soloSentidosViaje?: readonly string[] | null;
  soloOperacionesViaje?: readonly string[] | null;
};

/**
 * Evalúa si un viaje de camión pasa los filtros exclusivos de acarreo
 * (Material + Operación TFI/Miyamoto + Formato de Ticket + Sentido Entrada/Salida).
 * Igual que `pasaFiltroMaterialViaje`, SOLO recorta viajes/peso de camiones y
 * NUNCA quita maquinaria pesada (horómetros/jornadas) de sus frentes.
 */
export function pasaFiltroAcarreoViaje(
  v: {
    material_nombre?: string | null;
    tipo_viaje_nombre?: string | null;
    formato_nombre?: string | null;
    formato_id?: string | null;
    sentido?: string | null;
    proyecto_operacion?: string | null;
  } | null | undefined,
  filtro?: FiltroAcarreoConsolidado | null,
): boolean {
  if (!pasaFiltroMaterialViaje(v, filtro?.tipoMaterial)) return false;
  const ops = (filtro?.soloOperacionesViaje ?? []).map((x) => norm(String(x ?? ''))).filter(Boolean);
  if (ops.length > 0) {
    const actualOp = norm(operacionDeViajeConsolidado(v));
    if (!ops.includes(actualOp)) return false;
  }
  const fmts = (filtro?.soloFormatosTicket ?? []).map((x) => String(x ?? '').trim().toLowerCase()).filter(Boolean);
  if (fmts.length > 0) {
    const actualFmt = formatoTicketDeViajeConsolidado(v).toLowerCase();
    if (!fmts.includes(actualFmt)) return false;
  }
  const sents = (filtro?.soloSentidosViaje ?? []).map((x) => String(x ?? '').trim().toLowerCase()).filter(Boolean);
  if (sents.length > 0) {
    const actualSent = sentidoDeViajeConsolidado(v).toLowerCase();
    if (!sents.includes(actualSent)) return false;
  }
  return true;
}

export function esFilaTriturado(
  f: Pick<FilaConsolidada, 'code' | 'montos' | 'cant' | 'acarreoPorFrente' | 'materialConsolidado'>,
): boolean {
  if (!esFilaCamionAcarreo(f)) return false;
  return f.materialConsolidado === 'triturado';
}

/**
 * 🏗️🚛 El filtro de Escombros / Triturado / Ambos aplica ÚNICAMENTE a los camiones de acarreo:
 * toda maquinaria que haya registrado horas o jornada sale siempre en su frente sin importar este filtro.
 */
export function pasaFiltroMaterialFila(
  f: Pick<FilaConsolidada, 'code' | 'montos' | 'cant' | 'acarreoPorFrente' | 'materialConsolidado'>,
  tipo?: TipoMaterialConsolidado | null,
): boolean {
  const modo = tipo ?? 'escombros';
  if (modo === 'ambos') return true;
  if (!esFilaCamionAcarreo(f)) return true;
  if (!f.materialConsolidado) return true;
  return f.materialConsolidado === modo;
}

/**
 * Desglose por turno (☀️ día / 🌙 noche) de una fila diaria (`DiaCrudoConsolidado`),
 * para detectar y rellenar cuando un turno tuvo horómetro y el otro solo jornada.
 * Opcional: si no viene (pruebas o llamadas por día entero), opera por día completo.
 */
export type DetalleTurnosConsolidado = {
  horoDiaCubierto: boolean;
  horoNocheCubierto: boolean;
  motivoHoroDia?: string;
  motivoHoroNoche?: string;
  jornadaSoloDiaHoras: number;
  jornadaSoloDiaMonto: number;
  jornadaSoloNocheHoras: number;
  jornadaSoloNocheMonto: number;
};

/** Una máquina con su monto por fuente (solo las fuentes donde cobró algo). */
export type FilaConsolidada = {
  id: string;
  code: string;
  placa: string;
  /** NOMBRE de la empresa (los motores de viajes dan id: la pantalla lo traduce antes). */
  empresa: string;
  marca?: string | null;
  modelo?: string | null;
  /** La clasificación del catálogo (20-oct-2026): para filtrar y agrupar por categoría. */
  categoria?: string | null;
  /** El frente de trabajo VIGENTE a la fecha final del rango (20-oct-2026):
   *  el de Reportes → ⛏️ Frentes, que desde el 19-oct se queda hasta reasignarse. */
  frente?: string | null;
  /** 👤 El responsable / encargado asignado a la máquina o vehículo (22-oct-2026, a pedido). */
  encargado?: string | null;
  /** ⚙️ Estado de la máquina (Operativa, En espera, Inoperativa / Parada, Inactiva). */
  estado?: string | null;
  montos: Partial<Record<FuenteKey, number>>;
  /** ⚖️ Lo que la selección automática descartó PORQUE EL PESO MANDA en el
   *  camión (21-oct-2026, tarde): montos de viajes/jornada/horómetro que no se
   *  sumaron porque ese camión facturó por peso. Lo pone `filasElegidas`. */
  descartadoPorPeso?: Partial<Record<FuenteKey, number>>;
  /** 🕐 Lo descartado porque el usuario eligió que ESE camión con peso facture
   *  POR JORNADA (22-oct-2026): su peso y sus viajes no se suman. Lo pone
   *  `filasElegidas` cuando el id está en `camionesPorJornada`. */
  descartadoPorJornada?: Partial<Record<FuenteKey, number>>;
  /** 🤖 Monto de JORNADA descartado por la selección automática (21-oct-2026):
   *  cuando la máquina trae jornada Y horómetro sumando, manda el horómetro y
   *  la jornada no se suma — acá queda CUÁNTO era, para decirlo en el papel.
   *  Lo pone `filasElegidas`; una fila cruda no lo trae. */
  jornadaDescartada?: number;
  /** 🤖 HORAS de jornada descartadas por la selección automática (03-nov-2026).
   *  Va aparte del monto porque una jornada SIN PRECIO en Control vale $0: el
   *  monto descartado es 0, pero las horas sí se descartaron, y el día por día
   *  tiene que enterarse (si no, sumaba la jornada Y el horómetro del mismo día). */
  jornadaHorasDescartadas?: number;
  /**
   * LO QUE RESPALDA cada monto, en la unidad natural de su fuente:
   * jornadas y horómetros en HORAS, viajes en VIAJES CON TARIFA, peso en KG.
   * Opcional: una fila vieja sin cantidades sigue valiendo (salen solo montos).
   */
  cant?: Partial<Record<FuenteKey, number>>;
  /** 💲 Tiene horas de JORNADA en días sin precio en Control (02-nov-2026):
   *  esas horas salen en $0, igual que en Control de Pagos, pero la máquina
   *  ya no desaparece del papel — sale con sus horas y la marca. */
  sinPrecio?: boolean;
  /** 💲 Tiene viajes o peso de romana en el rango pero sin tarifa/empresa activa ($0):
   *  igual que `sinPrecio` en maquinaria, no se borra en silencio — sale con sus
   *  toneladas/viajes en $0 y la marca para que puedan cargarle su tarifa (24-nov-2026). */
  sinTarifaAcarreo?: boolean;
  /** ⛏️🚛 Desglose del acarreo (`viajes` y `peso`) por el `frente_nombre` REAL
   *  congelado en cada viaje (24-nov-2026). Al agrupar o filtrar por frente,
   *  evita que un camión con asignación vigente en otro frente se lleve sus
   *  viajes de aquí (o viceversa). */
  acarreoPorFrente?: Record<string, {
    viajes?: number;
    viajesCant?: number;
    peso?: number;
    pesoKg?: number;
    viajesDia?: number;
    viajesNoche?: number;
    pesoDiaKg?: number;
    pesoNocheKg?: number;
    diasActivos?: number;
  }>;
  /** ☀️🌙 Desglose acumulado por turno (Día 7am–7pm / Noche 7pm–7am) del rango,
   *  para mostrar columnas Día, Noche, Total y Promedio por equipo (14-dic-2026). */
  desgloseTurnos?: DesgloseTurnosConsolidado;
  /** ☀️🌙 Desglose por turno del día (solo en `DiaCrudoConsolidado.filas`). */
  turnos?: DetalleTurnosConsolidado;
  /** Marca interna puesta por `rellenoAutomaticoDia`: indica que `montos.jornadas`
   *  contiene únicamente los días/turnos sin horómetro (sin solape), de modo que
   *  `costoPorTonelada` y `solapesConsolidado` saben que no hay pago doble. */
  rellenadoSinSolape?: boolean;
  /** 🧱🪨 Clasificación resuelta de la fila ('escombros' | 'triturado') según el
   *  material acarreado / frente puro de triturado / categoría del equipo (14-dic-2026). */
  materialConsolidado?: ClaseMaterialViaje | null;
};

export type DesgloseTurnosConsolidado = {
  horoDia?: number;
  horoNoche?: number;
  horoDiasActivos?: number;
  jornadaDia?: number;
  jornadaNoche?: number;
  jornadaDiasActivos?: number;
  viajesDia?: number;
  viajesNoche?: number;
  pesoDiaKg?: number;
  pesoNocheKg?: number;
  acarreoDiasActivos?: number;
};

/** La cantidad en palabras del jefe: «36 h», «11,37 h», «12 viajes», «48,50 t». */
export function cantTexto(k: FuenteKey, v: number | null | undefined): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n === 0) return '';
  if (k === 'viajes') return `${Math.round(n)} viaje${Math.round(n) === 1 ? '' : 's'}`;
  if (k === 'peso') return `${(n / 1000).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`;
  return `${n.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h`;
}

/** Cómo se parte el cuerpo del papel (20-oct-2026: + categoría y frente; 22-oct-2026: + encargado). */
export type AgruparConsolidado = 'empresa' | 'maquina' | 'global' | 'categoria' | 'frente' | 'encargado';

export const SIN_CATEGORIA = 'Sin clasificación';
export const SIN_FRENTE = 'Sin frente';
export const SIN_ENCARGADO = 'Sin encargado';
export const categoriaDe = (f: Pick<FilaConsolidada, 'categoria'>): string => String(f.categoria ?? '').trim() || SIN_CATEGORIA;
export const frenteDe = (f: Pick<FilaConsolidada, 'frente'>): string => String(f.frente ?? '').trim() || SIN_FRENTE;
export const encargadoDe = (f: Pick<FilaConsolidada, 'encargado'>): string => String(f.encargado ?? '').trim() || SIN_ENCARGADO;

/**
 * Todos los nombres de frente que aparecen en el papel: los de las máquinas y
 * los CONGELADOS en cada viaje. Con esa lista se decide qué nombres son el
 * mismo frente. «Sin frente» queda fuera a propósito: es una etiqueta nuestra,
 * no un sitio, y no debe fundirse con nada.
 */
function nombresDeFrente(
  filas: readonly FilaConsolidada[] | null | undefined,
  viajes?: readonly ViajeToneladas[] | null,
  filtroAcarreo?: FiltroAcarreoConsolidado | null,
): string[] {
  const s = new Set<string>();
  for (const f of filas ?? []) {
    if (!pasaFiltroMaterialFila(f, filtroAcarreo?.tipoMaterial)) continue;
    const n = String(f?.frente ?? '').trim();
    if (n) s.add(n);
    for (const fn of Object.keys(f?.acarreoPorFrente ?? {})) {
      const clean = String(fn ?? '').trim();
      if (clean && clean.toLowerCase() !== SIN_FRENTE.toLowerCase()) s.add(clean);
    }
  }
  for (const v of viajes ?? []) {
    if (!pasaFiltroAcarreoViaje(v, filtroAcarreo)) continue;
    const n = String(v?.frente_nombre ?? '').trim();
    if (n) s.add(n);
  }
  return Array.from(s);
}

/** El índice de frentes del papel (nombres de máquinas + nombres de viajes). */
export function indiceFrentesConsolidado(
  filas: readonly FilaConsolidada[] | null | undefined,
  viajes: readonly ViajeToneladas[] | null | undefined,
  op: Pick<OpcionesConsolidado, 'soloFrentes' | 'excluirFrentesAcarreo' | 'catalogoFrentes' | 'tipoMaterial' | 'soloFormatosTicket' | 'soloSentidosViaje' | 'soloOperacionesViaje'>,
): IndiceFrentes {
  // Lo MARCADO en el filtro también entra: así marcar «RESIDENCIAS CORAL»
  // alcanza a los viajes que decían «RES. CORAL», aunque esa fila ya no esté.
  const marcados = [...(op.soloFrentes ?? []), ...(op.excluirFrentesAcarreo ?? [])].map((m) => String(m ?? '').trim()).filter(Boolean);
  const catalogo = (op.catalogoFrentes ?? []).map((m) => String(m ?? '').trim()).filter(Boolean);
  return indiceFrentes([...nombresDeFrente(filas, viajes, op), ...marcados, ...catalogo], catalogo);
}

export type OpcionesConsolidado = {
  fuentes: Record<FuenteKey, ModoFuente>;
  /** Cómo se parte el cuerpo del papel. */
  agruparPor: AgruparConsolidado;
  sinMarcaModelo: boolean;
  sinPlaca: boolean;
  /** Sin el respaldo de cada monto (horas, viajes, toneladas). Nace mostrándolo. */
  sinCantidades: boolean;
  /** Sin nombres de empresa EN NINGUNA PARTE (tabla, resumen y cuadros). */
  sinEmpresas: boolean;
  // ── El resumen ejecutivo, pieza por pieza ──
  resumen: boolean;
  tarjetasFuente: boolean;
  cuadroEmpresas: boolean;
  top5: boolean;
  solapes: boolean;
  comparacion: boolean;
  promedioDia: boolean;
  /** 🤖 SELECCIÓN AUTOMÁTICA EN TODO EL PAPEL (21-oct-2026, decisión del jefe:
   *  «la idea es que haga la selección automática en ese reporte»): si una
   *  máquina trae jornada Y horómetro SUMANDO, manda el horómetro (el exacto) y
   *  su jornada NO se suma — en el total, las tarjetas por fuente y todos los
   *  cuadros. Lo descartado se dice en el resumen (este papel no inventa nada).
   *  Nace prendida; apagarla va al nombre del archivo. */
  seleccionAutomatica: boolean;
  /** 🤖 El DESGLOSE de la selección automática (21-oct-2026, a pedido: «que
   *  tome lo del horómetro domina pero que no me salga esa información si no
   *  quiero»): el cuadro «Mandó el horómetro» y la cola de «fuera del cuadro:
   *  … sin toneladas» del ⚖️. Apagado, la regla SIGUE aplicando — solo deja de
   *  imprimirse el detalle. Nace prendido. */
  desgloseAutomatico: boolean;
  /** ⚖️ Costo maquinaria ÷ toneladas del acarreo, global y por frente
   *  (21-oct-2026, a pedido del jefe: «$25.000 entre 2.000 t = $12,5 la
   *  tonelada»). Nace prendida: es el corazón del pedido. */
  costoTonelada: boolean;
  /** 🕐 Costo maquinaria ÷ horas facturadas («la hora me salió a 89, no a 100»). */
  horaPromedio: boolean;
  /** 📅 LA TABLA OPERATIVA DIARIA (21-oct-2026, a pedido: «que tenga una tabla
   *  operativa diaria con un desglose del estilo del de viajes de camiones»):
   *  día por día, fuente por fuente, con su fila TOTAL/PROM. Nace prendida. */
  tablaDiaria: boolean;
  /** 📈 El gráfico del día por día (barras = lo facturado, línea = toneladas
   *  del acarreo, o máquinas si no hubo acarreo). Nace prendido. */
  graficoDiario: boolean;
  /** 🏗️🚛 El papel en DOS columnas, Maquinaria (jornadas + horómetros) y
   *  Acarreo (viajes + peso), en vez de una por fuente (22-oct-2026, a pedido).
   *  Las cuatro fuentes siguen con sus tres posiciones: deciden QUÉ entra en
   *  cada columna. Nace prendido; apagarlo vuelve a una columna por fuente. */
  columnasPorGrupo: boolean;
  /** ⚖️ El cuadro «costo por tonelada sobre TODO el acarreo» (22-oct-2026, a
   *  pedido): la maquinaria de cada frente ÷ las toneladas de TODO el rango
   *  (no las de su frente), con su fila TOTAL. Nace prendido. */
  costoTonAcarreoTotal: boolean;
  /** Columnas de la tabla diaria, una por una (igual que el informe operativo). */
  sinDiaSemana: boolean;
  sinMaquinasDia: boolean;
  sinToneladasDia: boolean;
  sinCostoTonDia: boolean;
  /** Ids marcados en el selector; vacío = todas. Esto SÍ cambia el total (va FILTRADO). */
  soloMaquinas?: string[];
  /** NOMBRES de empresa marcados; vacío = todas (19-oct-2026, a pedido: «poder
   *  sacarlo para una sola empresa»). También cambia el total: va FILTRADO. */
  soloEmpresas?: string[];
  /** 🚛 Al filtrar por empresa, categoría o encargado, conserva TODOS los camiones
   *  de acarreo del frente/rango aunque pertenezcan a otra empresa (24-nov-2026, a
   *  pedido: sacar solo la maquinaria de un cliente —ej. AJJE— junto con los 5
   *  camiones de Golden Touch que acarrearon en ese frente, sin meter las máquinas
   *  pesadas de otras empresas). Nace apagado. */
  incluirCamionesAcarreo?: boolean;
  /** CLASIFICACIONES marcadas; vacío = todas (20-oct-2026, a pedido: «para solo
   *  una categoría en específico»). También cambia el total: va FILTRADO. */
  soloCategorias?: string[];
  /** ⛏️ LOS FRENTES QUE EXISTEN (los dos catálogos, viajes y maquinaria), para
   *  juntar bien los nombres (21-oct-2026). Con esta lista, un frente de verdad
   *  NUNCA se absorbe dentro de otro parecido y solo se adoptan las etiquetas
   *  congeladas en viajes viejos. Sin ella la lib se pone prudente y junta
   *  menos — nunca de más. La pantalla la llena; no es una opción del usuario. */
  catalogoFrentes?: readonly string[];
  /** FRENTES marcados (por nombre, el vigente al final del rango); vacío = todos
   *  (20-oct-2026, a pedido: «poder seleccionar un frente o varios»). «Sin
   *  frente» también se puede marcar. Cambia el total: va FILTRADO. */
  soloFrentes?: string[];
  /** 🚫 EXCLUIR VIAJES / TONELADAS DE ESTOS FRENTES (22-dic-2026): resta del
   *  acarreo (viajes y toneladas) los frentes marcados SIN quitar la maquinaria.
   *  Útil para presentar un consolidado general sin duplicar las toneladas de un
   *  frente ya entregado aparte. */
  excluirFrentesAcarreo?: string[];
  /** 🏗️ Cuando `excluirFrentesAcarreo` tiene frentes marcados, si también está
   *  encendido (apagado por defecto), excluye además la MAQUINARIA asignada a
   *  esos frentes (útil cuando el frente ya se facturó aparte con su maquinaria
   *  y sus camiones y no se quiere duplicar en el reporte general). */
  excluirMaquinariaDeFrentesExcluidos?: boolean;
  /** 🚛⚖️🕐 CAMIONES CON PESO QUE FACTURAN POR JORNADA (22-oct-2026, a pedido:
   *  «que si quiero que esos camiones que tienen peso los quiero en jornada o
   *  peso, pueda seleccionar todos o uno por uno»). Ids de los camiones que,
   *  aun teniendo peso, se facturan por su JORNADA: su peso y sus viajes no se
   *  suman. Vacío = todos por peso (lo de siempre). Cambia la plata: va al
   *  nombre del archivo. Solo aplica con la 🤖 selección automática. */
  camionesPorJornada?: string[];
  /** 👤 ENCARGADOS marcados (por nombre); vacío = todos (22-oct-2026, a pedido:
   *  «poder agrupar o sacarlo por encargado»). «Sin encargado» también se
   *  puede marcar. Cambia el total: va FILTRADO. */
  soloEncargados?: string[];
  /** ⚙️ ESTADOS marcados (Operativa, En espera, Inoperativa / Parada, Inactiva); vacío = todos. Cambia el total: va FILTRADO. */
  soloEstados?: string[];
  /** ⚠️ AVISA LOS DÍAS SIN HORÓMETRO QUE LA JORNADA SÍ CUBRIRÍA (22-oct-2026,
   *  a pedido: «ese cambio tiene sentido y debería ser así, correcto?»). La
   *  selección automática decide por MÁQUINA en todo el rango: si una máquina
   *  factura por horómetro, su jornada se descarta ENTERA — así que un día
   *  puntual sin lectura (el aparato se dañó, se olvidó) se pierde en silencio,
   *  aunque esa jornada sí tenga horas. Este cuadro lo hace VISIBLE para
   *  corregirlo con 🔁 Cambio de horómetro, en vez de que nadie lo note. No
   *  cambia ni un centavo del papel. Nace prendido: es seguridad, no cuesta
   *  nada dejarlo encendido. */
  avisoHuecosHorometro: boolean;
  /** 🔁 RELLENA ESOS DÍAS AUTOMÁTICAMENTE CON SU JORNADA (22-oct-2026, a
   *  pedido, con la aclaración del cliente: «el horómetro manda, pero si para
   *  días no hay horómetro y sí jornada, ¿la toma para esa maquinaria?»). Con
   *  esto PRENDIDO, el día sin horómetro usa la jornada de ESE día — el resto
   *  de la máquina sigue por horómetro, nunca se suman los dos el MISMO día.
   *  Es la única excepción a «uno u otro por máquina, nunca mezclado»: pasa a
   *  ser por máquina-Y-día. CAMBIA LA PLATA: va al nombre del archivo. Nace
   *  APAGADO — la corrección de la casa sigue siendo el 🔁 Cambio de
   *  horómetro, con motivo y revisada por una persona (recomendado: un día
   *  sin lectura no siempre significa que la jornada de ese día sea la cifra
   *  correcta — por eso esto se ofrece aparte, no como lo único). */
  rellenoAutomaticoDia: boolean;
  /** Sub-opción (apagada por defecto): si está activa, rellena también turnos sueltos (Día/Noche) dentro de un día que ya tuvo horómetro. */
  rellenoPorTurnoSuelto?: boolean;
  /** 🪨 Check opcional (apagado por defecto): incluye resumen consolidado de toneladas (Total, por empresa y por material) SIN mostrar filas ni placas de camiones. */
  incluirResumenToneladas?: boolean;
  /** Material del resumen opcional de toneladas (arranca en 'ambos' al encender el check). */
  resumenToneladasMaterial?: TipoMaterialConsolidado;
  /** ⏱️ Sin columna de pagos / montos en dinero (solo muestra horas y cantidades). Nace apagada. */
  sinPagos: boolean;
  /** ✏️ Título personalizado para el documento (si está vacío, usa el título por defecto). */
  tituloDoc?: string;
  /** 🚫 Sin título en el encabezado del documento. Nace apagada. */
  sinTitulo?: boolean;
  /** ☀️🌙 Columnas ☀️ Día, 🌙 Noche y Total (Día + Noche) por equipo y en cabeceras (14-dic-2026). Nace apagada. */
  desgloseTurnos?: boolean;
  /** 📊 Columna de Promedio por equipo (Ton/viaje en camiones; horas/día o turno y Ton/h frente en maquinaria). Nace apagada. */
  promedioEquipo?: boolean;
  /** ⚖️ Oculta la columna «Costo Operativo Toneladas» ($/t por equipo y total) y su tarjeta ejecutiva (14-dic-2026). Nace apagada (visible por defecto). */
  sinCostoOperativoTon?: boolean;
  /** 🚜 Calcula «Costo Operativo Toneladas» ($/t en filas, subtotales, total general, empresas y frentes) usando SOLO maquinaria, sin sumar ni prorratear el acarreo de camiones aunque Acarreo siga activo en el reporte (26-dic-2026). Nace apagada. */
  costoOperativoTonSoloMaquinaria?: boolean;
  /** 📊 Oculta la columna «Participación Porcentual (%)» en empresas, cuadros y detalle (14-dic-2026). Nace apagada (visible por defecto). */
  sinParticipacionPorcentual?: boolean;
  /** 🧱🪨 Qué material de operación entra al reporte: 'escombros' (por defecto, sin ligar
   *  frentes de triturado como Castromán/TFI), 'triturado' o 'ambos' (14-dic-2026). */
  tipoMaterial?: TipoMaterialConsolidado;
  /** 🎟️ Formatos de ticket seleccionados para filtrar SOLO el acarreo/toneladas de camiones
   *  (ej. ['Formato Principal'] para cuadrar al decimal con el Informe Operativo sin quitar maquinaria). Vacío = todos. */
  soloFormatosTicket?: string[];
  /** ↕️ Sentidos de viaje seleccionados ('Entrada' | 'Salida' | 'Sin sentido') para filtrar SOLO camiones sin quitar maquinaria. Vacío = todos. */
  soloSentidosViaje?: string[];
  /** 🏗️ Operaciones seleccionadas ('TFI (Escombro)' | 'Miyamoto (Procesado)' | 'Sin definir') para filtrar SOLO camiones sin quitar maquinaria. Vacío = todas. */
  soloOperacionesViaje?: string[];
  /** 🧰 Cómo aplican las Cuentas por Cobrar tildadas en el Consolidado: 'sumar' (por defecto) o 'descontar' (14-dic-2026). */
  modoCxc?: ModoCxcConsolidado;
  /** Cantidad de CxC activas aplicadas (solo para reflejarlo en el nombre del archivo cuando > 0). */
  cxcAplicadasCount?: number;
  /** ⏱️ Quita los íconos de horómetro (⚙️) y jornada (🕐) del papel y muestra solo la sumatoria total de horas de maquinaria (14-dic-2026). Nace apagada. */
  unificarHorasSinIconos?: boolean;
  /** ⛏️ Muestra arriba del todo (debajo de las tarjetas del Resumen Ejecutivo) el cuadro resumen por frente con Máquinas, Horas, Toneladas, Monto ($), Costo/Ton ($/t) y Participación (%) + fila TOTAL (15-dic-2026). Nace apagada. */
  cuadroResumenFrentes?: boolean;
  /** 📋 Imprime únicamente el encabezado, el Resumen Ejecutivo y los cuadros resumen superiores activos, omitiendo el detalle largo máquina por máquina / frente por frente (15-dic-2026). Nace apagada. */
  soloResumenEjecutivo?: boolean;
  /** 💵 Cuadro resumen compacto de 4 filas (COSTO · Empresa · Costo Operativo Maquinaria % · Costo acarreo % · Total a Pagar · costo $/ton) para PDF y Excel oficial (26-dic-2026). Nace apagada. */
  cuadroCostoResumen?: boolean;
};

export type ModoCxcConsolidado = 'sumar' | 'descontar';

export type CuentaPorCobrarConsolidado = {
  cuentaId: string;
  empresa: string;
  codigo: string;
  documento?: string | null;
  fecha?: string | null;
  cliente?: string | null;
  /** Código + placa de cada máquina («PAYLOADER XCMG · PLACA A90BJ5R»). */
  maquinas: string;
  concepto: string;
  montoOriginal: number;
  abonado: number;
  saldo: number;
};

export type ResumenCxcEmpresaConsolidado = {
  claveEmpresa: string;
  empresa: string;
  cuentas: CuentaPorCobrarConsolidado[];
  totalCxc: number;
};

export type AjusteCxcConsolidado = {
  modo: ModoCxcConsolidado;
  signo: 1 | -1;
  activas: CuentaPorCobrarConsolidado[];
  porEmpresa: Map<string, ResumenCxcEmpresaConsolidado>;
  totalOperacion: number;
  totalCxc: number;
  deltaTotal: number;
  totalFinal: number;
};

export const OPCIONES_CONSOLIDADO_POR_DEFECTO: OpcionesConsolidado = {
  fuentes: { jornadas: 'suma', horometros: 'suma', viajes: 'suma', peso: 'suma' },
  agruparPor: 'empresa',
  sinMarcaModelo: true, // el papel del jefe nace limpio: marca/modelo se enciende
  sinPlaca: false,
  sinCantidades: false, // el jefe pidió el papel COMPLETO: el respaldo sale salvo que lo apague

  sinEmpresas: false,
  resumen: true,
  tarjetasFuente: true,
  cuadroEmpresas: true,
  top5: true,
  solapes: true,
  comparacion: true,
  promedioDia: true,
  seleccionAutomatica: true,
  desgloseAutomatico: true,
  costoTonelada: true,
  horaPromedio: true,
  // 📅📈 Lo pedido el 21-oct nace PRENDIDO (es el pedido mismo), con todas sus
  //      columnas a la vista; cada una tiene su pastilla para apagarla.
  tablaDiaria: true,
  graficoDiario: true,
  // 🏗️🚛⚖️ Lo pedido el 22-oct nace PRENDIDO (es el pedido mismo).
  columnasPorGrupo: true,
  costoTonAcarreoTotal: true,
  sinDiaSemana: false,
  sinMaquinasDia: false,
  sinToneladasDia: false,
  sinCostoTonDia: false,
  // ⚠️🔁 22-oct-2026: el aviso nace prendido (no cuesta nada, es seguridad); el
  //      relleno automático nace apagado (cambia la plata, es una elección).
  avisoHuecosHorometro: true,
  rellenoAutomaticoDia: false,
  rellenoPorTurnoSuelto: false,
  excluirFrentesAcarreo: [],
  excluirMaquinariaDeFrentesExcluidos: false,
  incluirResumenToneladas: false,
  resumenToneladasMaterial: 'ambos',
  incluirCamionesAcarreo: false,
  sinPagos: false,
  sinTitulo: false,
  desgloseTurnos: false,
  promedioEquipo: false,
  sinCostoOperativoTon: false,
  costoOperativoTonSoloMaquinaria: false,
  sinParticipacionPorcentual: false,
  tipoMaterial: 'escombros',
  unificarHorasSinIconos: false,
  cuadroResumenFrentes: false,
  soloResumenEjecutivo: false,
  cuadroCostoResumen: false,
};

export const usd = (n: number) => `$${Number(n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function esc(t: unknown): string {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
const dmy = (iso: string) => String(iso ?? '').slice(0, 10).split('-').reverse().join('/');
const r2 = (n: number) => Math.round(n * 100) / 100;
const cmpTx = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true });

export const fuentesQueSuman = (op: OpcionesConsolidado): FuenteKey[] => FUENTES_ORDEN.filter((f) => op.fuentes[f] === 'suma');
export const fuentesVisibles = (op: OpcionesConsolidado): FuenteKey[] => FUENTES_ORDEN.filter((f) => op.fuentes[f] !== 'oculta');

/**
 * 🏗️🚛 Una COLUMNA de plata del papel (22-oct-2026). Con `columnasPorGrupo`
 * son dos (Maquinaria y Acarreo); sin él, una por fuente visible, exactamente
 * como antes. Encabezado, celdas, subtotales, cuadro por empresa, tabla diaria
 * y tarjetas salen de ESTA lista: así nunca se descuadran.
 */
export type ColumnaPapel = {
  k: string;
  icon: string;
  /** Sin el «(ref)»: para tarjetas y rótulos. */
  titulo: string;
  /** El encabezado de la tabla (con «(ref)» si no suma). */
  th: string;
  /** true = la columna no suma (gris, como una fuente «sin sumar»). */
  ref: boolean;
  /** Las fuentes que entran a ESTE monto. */
  fuentes: readonly FuenteKey[];
  /** Las fuentes del grupo en «sin sumar» cuando el grupo SÍ suma (se dicen aparte). */
  fuentesRef: readonly FuenteKey[];
};

const esFuenteHora = (k: FuenteKey): boolean => k === 'jornadas' || k === 'horometros';

export function columnasPapel(op: OpcionesConsolidado): ColumnaPapel[] {
  if (!op.columnasPorGrupo) {
    if (!op.unificarHorasSinIconos) {
      return fuentesVisibles(op).map((k) => {
        const ref = op.fuentes[k] !== 'suma';
        const titulo = `${FUENTES_META[k].icon} ${FUENTES_META[k].label}`;
        return { k, icon: FUENTES_META[k].icon, titulo, th: `${titulo}${ref ? ' (ref)' : ''}`, ref, fuentes: [k], fuentesRef: [] };
      });
    }
    const cols: ColumnaPapel[] = [];
    const metaMaq = GRUPOS_META.maquinaria;
    const sumanMaq = metaMaq.fuentes.filter((k) => op.fuentes[k] === 'suma');
    const muestranMaq = metaMaq.fuentes.filter((k) => op.fuentes[k] === 'muestra');
    if (sumanMaq.length || muestranMaq.length) {
      const refMaq = sumanMaq.length === 0;
      const tituloMaq = `${metaMaq.icon} ${metaMaq.label}`;
      cols.push({
        k: 'maquinaria',
        icon: metaMaq.icon,
        titulo: tituloMaq,
        th: `${tituloMaq}${refMaq ? ' (ref)' : ''}`,
        ref: refMaq,
        fuentes: refMaq ? muestranMaq : sumanMaq,
        fuentesRef: refMaq ? [] : muestranMaq,
      });
    }
    for (const k of fuentesVisibles(op)) {
      if (esFuenteHora(k)) continue;
      const ref = op.fuentes[k] !== 'suma';
      const titulo = `${FUENTES_META[k].icon} ${FUENTES_META[k].label}`;
      cols.push({ k, icon: FUENTES_META[k].icon, titulo, th: `${titulo}${ref ? ' (ref)' : ''}`, ref, fuentes: [k], fuentesRef: [] });
    }
    return cols;
  }
  const cols: ColumnaPapel[] = [];
  for (const g of GRUPOS_ORDEN) {
    const meta = GRUPOS_META[g];
    const suman = meta.fuentes.filter((k) => op.fuentes[k] === 'suma');
    const muestran = meta.fuentes.filter((k) => op.fuentes[k] === 'muestra');
    if (!suman.length && !muestran.length) continue; // todo oculto: la columna no sale
    const ref = suman.length === 0;
    const titulo = `${meta.icon} ${meta.label}`;
    cols.push({
      k: g, icon: meta.icon, titulo, th: `${titulo}${ref ? ' (ref)' : ''}`, ref,
      fuentes: ref ? muestran : suman,
      fuentesRef: ref ? [] : muestran,
    });
  }
  return cols;
}

type MontosF = Partial<Record<FuenteKey, number>> | null | undefined;
/** El monto de la columna: la suma de SUS fuentes. */
export const montoColumna = (c: ColumnaPapel, m: MontosF): number =>
  r2(c.fuentes.reduce((s, k) => s + (m?.[k] ?? 0), 0));
/** El respaldo de la columna: identifica con ícono la fuente (horómetro vs jornada, viajes vs peso) cuando la columna agrupa, o muestra solo la sumatoria de horas sin íconos si `unificarHorasSinIconos` está activo. */
export function cantColumna(
  c: ColumnaPapel,
  q: MontosF,
  op?: Pick<OpcionesConsolidado, 'unificarHorasSinIconos'> | null,
): string {
  if (op?.unificarHorasSinIconos) {
    const fuentesHora = c.fuentes.filter(esFuenteHora);
    const otrasFuentes = c.fuentes.filter((k) => !esFuenteHora(k));
    const partes: string[] = [];
    if (fuentesHora.length > 0) {
      const hSum = r2(fuentesHora.reduce((s, k) => s + (q?.[k] ?? 0), 0));
      if (hSum > 0) partes.push(cantTexto('horometros', hSum));
    }
    if (otrasFuentes.length === 1 && fuentesHora.length === 0) {
      return cantTexto(otrasFuentes[0], q?.[otrasFuentes[0]] ?? 0);
    }
    for (const k of otrasFuentes) {
      const v = q?.[k] ?? 0;
      if (v > 0) partes.push(`${FUENTES_META[k].icon} ${cantTexto(k, v)}`);
    }
    return partes.join(' · ');
  }
  if (c.fuentes.length === 1) return cantTexto(c.fuentes[0], q?.[c.fuentes[0]] ?? 0);
  const partes: string[] = [];
  for (const k of c.fuentes) {
    const v = q?.[k] ?? 0;
    if (v > 0) partes.push(`${FUENTES_META[k].icon} ${cantTexto(k, v)}`);
  }
  return partes.join(' · ');
}
/** Lo «sin sumar» dentro de un grupo que suma: se dice, en gris, sin entrar al monto. */
export function notaRefColumna(
  c: ColumnaPapel,
  m: MontosF,
  op?: Pick<OpcionesConsolidado, 'unificarHorasSinIconos'> | null,
): string {
  const sinIconosH = !!op?.unificarHorasSinIconos;
  const partes = c.fuentesRef
    .filter((k) => (m?.[k] ?? 0) !== 0)
    .map((k) =>
      sinIconosH && esFuenteHora(k)
        ? `${FUENTES_META[k].label.toLowerCase()} ${usd(m?.[k] ?? 0)}`
        : `${FUENTES_META[k].icon} ${usd(m?.[k] ?? 0)}`,
    );
  return partes.length ? `ref, no suma: ${partes.join(' + ')}` : '';
}
/**
 * La celda de una columna. `siempre` = fila de totales (sale el $0,00). Con una
 * columna por fuente produce EXACTAMENTE el HTML de antes del 22-oct.
 */
function celdaColumna(
  c: ColumnaPapel,
  m: MontosF,
  q: MontosF,
  conCant: boolean,
  siempre = false,
  sinPagos = false,
  op?: Pick<OpcionesConsolidado, 'unificarHorasSinIconos'> | null,
): string {
  const v = montoColumna(c, m);
  const tx = cantColumna(c, q, op);
  const nota = notaRefColumna(c, m, op);
  if (!siempre && v === 0 && !nota && !tx) return '—';
  if (sinPagos) {
    if (tx) return `<span class="q-bold">${esc(tx)}</span>`;
    return '—';
  }
  const verMonto = siempre || v !== 0;
  let sub = conCant && tx ? tx : '';
  if (!sub && verMonto && v !== 0 && c.fuentes.length > 1) {
    const activas = c.fuentes.filter((k) => (m?.[k] ?? 0) !== 0 && !(op?.unificarHorasSinIconos && esFuenteHora(k)));
    if (activas.length) {
      sub = activas.map((k) => `${FUENTES_META[k].icon} ${FUENTES_META[k].label.toLowerCase()}`).join(' · ');
    }
  }
  return `${verMonto ? usd(v) : '—'}${sub ? `<div class="q">${esc(sub)}</div>` : ''}${nota ? `<div class="q">${esc(nota)}</div>` : ''}`;
}

/**
 * ⚠️🔁 LOS HUECOS DEL HORÓMETRO, de UNA máquina (22-oct-2026, a pedido: «si
 * para días no hay horómetro pero sí jornada, ¿la toma en cuenta?»). Mira los
 * datos CRUDOS de cada día (antes de cualquier selección, que es lo único que
 * distingue «este día SÍ tuvo horómetro» de «este día no») y suma la jornada
 * de los días donde el horómetro de ESE día quedó en $0 — el hueco que una
 * máquina que factura por horómetro deja sin que nadie lo note.
 *
 * Un día sin horómetro Y sin jornada (la máquina de verdad no trabajó) no es
 * un hueco: no hay nada que avisar ni rellenar.
 */
type ItemHuecoMaquina = {
  jornada: string;
  horas: number;
  monto: number;
  turno?: TurnoConsolidadoKey;
  motivo?: string;
};

function huecosDeMaquina(
  id: string,
  dias: readonly DiaCrudoConsolidado[] | null | undefined,
  porTurno = false,
): { horas: number; monto: number; horasDia: number; horasNoche: number; diasActivos: number; porDia: ItemHuecoMaquina[] } {
  const porDia: ItemHuecoMaquina[] = [];
  let horas = 0, monto = 0, horasDia = 0, horasNoche = 0;
  const repartirDiaCompleto = (f: FilaConsolidada, hJ: number) => {
    const dt = f.desgloseTurnos;
    const sumDt = (dt?.jornadaDia ?? 0) + (dt?.jornadaNoche ?? 0);
    if (sumDt > 0) {
      const jd = r2(hJ * ((dt?.jornadaDia ?? 0) / sumDt));
      horasDia = r2(horasDia + jd);
      horasNoche = r2(horasNoche + r2(hJ - jd));
      return;
    }
    const sumT = (f.turnos?.jornadaSoloDiaHoras ?? 0) + (f.turnos?.jornadaSoloNocheHoras ?? 0);
    if (sumT > 0) {
      const jd = r2(hJ * ((f.turnos?.jornadaSoloDiaHoras ?? 0) / sumT));
      horasDia = r2(horasDia + jd);
      horasNoche = r2(horasNoche + r2(hJ - jd));
      return;
    }
    horasDia = r2(horasDia + hJ);
  };
  for (const d of dias ?? []) {
    const f = (d?.filas ?? []).find((x) => x.id === id);
    if (!f) continue;
    const fechaIso = String(d.jornada ?? '').slice(0, 10);

    // Por defecto evalúa POR DÍA COMPLETO: si ese día tuvo horómetro (monto != 0 o horas > 0),
    // manda el horómetro y NO se mezcla ni rellena con jornada.
    // Solo cuando `porTurno === true` (sub-opción explícita) evalúa Día y Noche por separado.
    if (porTurno && f.turnos) {
      const t = f.turnos;
      if (t.horoDiaCubierto && t.horoNocheCubierto) continue; // ambos turnos cubiertos por horómetro

      if (!t.horoDiaCubierto && !t.horoNocheCubierto) {
        // Ningún turno cubierto por horómetro ese día → hueco de día completo (igual que antes).
        const mJ = f.montos.jornadas ?? 0;
        const hJ = f.cant?.jornadas ?? 0;
        if (mJ === 0 && hJ === 0) continue;
        const motivoDiaNoche = [t.motivoHoroDia, t.motivoHoroNoche].filter(Boolean).join(' · ');
        horas = r2(horas + hJ);
        monto = r2(monto + mJ);
        repartirDiaCompleto(f, hJ);
        porDia.push({
          jornada: fechaIso,
          horas: r2(hJ),
          monto: r2(mJ),
          ...(motivoDiaNoche ? { motivo: motivoDiaNoche } : {}),
        });
        continue;
      }

      if (t.horoDiaCubierto && !t.horoNocheCubierto) {
        // Día con horómetro, Noche sin horómetro → revisar si hubo jornada en la noche.
        const mN = t.jornadaSoloNocheMonto ?? 0;
        const hN = t.jornadaSoloNocheHoras ?? 0;
        if (mN === 0 && hN === 0) continue;
        horas = r2(horas + hN);
        monto = r2(monto + mN);
        horasNoche = r2(horasNoche + hN);
        porDia.push({
          jornada: fechaIso,
          turno: 'night',
          horas: r2(hN),
          monto: r2(mN),
          ...(t.motivoHoroNoche ? { motivo: t.motivoHoroNoche } : {}),
        });
        continue;
      }

      if (!t.horoDiaCubierto && t.horoNocheCubierto) {
        // Noche con horómetro, Día sin horómetro → revisar si hubo jornada en el día.
        const mD = t.jornadaSoloDiaMonto ?? 0;
        const hD = t.jornadaSoloDiaHoras ?? 0;
        if (mD === 0 && hD === 0) continue;
        horas = r2(horas + hD);
        monto = r2(monto + mD);
        horasDia = r2(horasDia + hD);
        porDia.push({
          jornada: fechaIso,
          turno: 'day',
          horas: r2(hD),
          monto: r2(mD),
          ...(t.motivoHoroDia ? { motivo: t.motivoHoroDia } : {}),
        });
        continue;
      }
    }

    if ((f.montos.horometros ?? 0) !== 0 || (f.cant?.horometros ?? 0) > 0) continue; // ese día SÍ tiene horómetro: no es hueco
    const mJ = f.montos.jornadas ?? 0;
    const hJ = f.cant?.jornadas ?? 0;
    if (mJ === 0 && hJ === 0) continue; // tampoco hay jornada ese día: no hay nada que rellenar
    horas = r2(horas + hJ);
    monto = r2(monto + mJ);
    repartirDiaCompleto(f, hJ);
    porDia.push({ jornada: fechaIso, horas: r2(hJ), monto: r2(mJ) });
  }
  const diasActivos = new Set(porDia.map((x) => x.jornada)).size;
  return { horas, monto, horasDia, horasNoche, diasActivos, porDia };
}

/**
 * ⚠️ La lista de huecos para el cuadro del resumen: una fila por máquina y día
 * (o turno ☀️/🌙) donde faltó el horómetro pero la jornada sí tiene algo que decir.
 * Solo mira máquinas que FACTURAN por horómetro en el rango (si no, su jornada ya se
 * suma normal — no hay «hueco» que avisar).
 */
export type HuecoHorometro = {
  id: string;
  code: string;
  placa: string;
  jornada: string;
  horas: number;
  monto: number;
  turno?: TurnoConsolidadoKey;
  motivo?: string;
};
export function huecosHorometro(
  filas: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  dias: readonly DiaCrudoConsolidado[] | null | undefined,
): HuecoHorometro[] {
  if (!op.seleccionAutomatica || op.fuentes.horometros !== 'suma' || !dias?.length) return [];
  const out: HuecoHorometro[] = [];
  for (const f of filas ?? []) {
    if ((f.montos.horometros ?? 0) === 0) continue; // no factura por horómetro: nada que avisar
    for (const d of huecosDeMaquina(f.id, dias, Boolean(op.rellenoPorTurnoSuelto)).porDia) {
      out.push({
        id: f.id,
        code: f.code,
        placa: f.placa,
        jornada: d.jornada,
        horas: d.horas,
        monto: d.monto,
        ...(d.turno ? { turno: d.turno } : {}),
        ...(d.motivo ? { motivo: d.motivo } : {}),
      });
    }
  }
  return out.sort(
    (a, b) =>
      a.jornada.localeCompare(b.jornada) ||
      cmpTx(a.code, b.code) ||
      (a.turno ?? '').localeCompare(b.turno ?? '')
  );
}

/**
 * 🤖 LA SELECCIÓN AUTOMÁTICA (21-oct-2026, decisión del jefe): jornada y
 * horómetro son UNO U OTRO por máquina — si la máquina trae horómetro SUMANDO,
 * manda el horómetro y su jornada se pone en 0 (monto y horas), dejando en
 * `jornadaDescartada` cuánto era para decirlo en el papel.
 *
 * ⭐ Solo descarta cuando el horómetro está EN «SUMA»: si el horómetro está de
 *    referencia u oculto, nadie está facturando por él y la jornada se queda —
 *    descartar la jornada ahí dejaría a la máquina facturando CERO sin que
 *    nadie lo pidiera.
 *
 * 🔁 CON `rellenoAutomaticoDia` (22-oct-2026): en vez de descartar TODA la
 *    jornada, se queda solo la de los días donde ESE día no tuvo horómetro —
 *    el resto (donde sí hay horómetro) sigue siendo horómetro. Nunca se suman
 *    los dos para el MISMO día; `jornadaDescartada` queda con lo que sí se
 *    solapaba de verdad (si el relleno cubre todo, no queda nada que descartar
 *    y el campo no se pone).
 */
function conSeleccionAutomatica(
  filas: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  dias?: readonly DiaCrudoConsolidado[] | null,
): readonly FilaConsolidada[] {
  if (!op.seleccionAutomatica) return filas;
  return filas.map((f) => {
    // ⚖️ EL PESO MANDA EN EL CAMIÓN (21-oct-2026, tarde, a pedido: «si tiene
    //    peso, se toma como prioridad el peso — eso es para la categoría de
    //    remoción de escombros, que serían los camiones; y hay varios de esa
    //    categoría que solo trabajarían por jornada»). Si el camión facturó por
    //    PESO (con plata y sumando), sus viajes, su jornada y su horómetro NO
    //    se suman: sería cobrar dos veces el mismo acarreo. El camión SIN peso
    //    sigue igual que siempre (por viajes, o su jornada de acarreo).
    //    Camión = la regla compartida del código (esCamionDeViajes).
    if (op.fuentes.peso === 'suma' && (f.montos.peso ?? 0) !== 0 && esCamionDeViajes(f.code)) {
      // 🕐 Este camión se eligió POR JORNADA (22-oct-2026): al revés — su peso
      //    y sus viajes no se suman, y su jornada sigue la regla de siempre
      //    (si trae horómetro con plata, manda el horómetro).
      if ((op.camionesPorJornada ?? []).includes(f.id)) {
        const montosJ = { ...f.montos };
        const cantJ = f.cant ? { ...f.cant } : f.cant;
        const descJ: Partial<Record<FuenteKey, number>> = {};
        for (const k of ['peso', 'viajes'] as FuenteKey[]) {
          if ((montosJ[k] ?? 0) !== 0) descJ[k] = r2(montosJ[k] as number);
          montosJ[k] = 0;
          if (cantJ) cantJ[k] = 0;
        }
        const dtJ = f.desgloseTurnos
          ? { ...f.desgloseTurnos, viajesDia: 0, viajesNoche: 0, pesoDiaKg: 0, pesoNocheKg: 0, acarreoDiasActivos: 0 }
          : undefined;
        f = { ...f, montos: montosJ, cant: cantJ, descartadoPorJornada: descJ, ...(dtJ ? { desgloseTurnos: dtJ } : {}) };
      } else {
        const sobran: FuenteKey[] = (['viajes', 'jornadas', 'horometros'] as FuenteKey[])
          .filter((k) => (f.montos[k] ?? 0) !== 0 || (f.cant?.[k] ?? 0) !== 0);
        if (!sobran.length) return f;
        const montos = { ...f.montos };
        const cant = f.cant ? { ...f.cant } : f.cant;
        const descartado: Partial<Record<FuenteKey, number>> = {};
        for (const k of sobran) {
          if ((montos[k] ?? 0) !== 0) descartado[k] = r2(montos[k] as number);
          montos[k] = 0;
          if (cant) cant[k] = 0;
        }
        const dtP = f.desgloseTurnos
          ? { ...f.desgloseTurnos, horoDia: 0, horoNoche: 0, horoDiasActivos: 0, jornadaDia: 0, jornadaNoche: 0, jornadaDiasActivos: 0 }
          : undefined;
        return { ...f, montos, cant, descartadoPorPeso: descartado, ...(dtP ? { desgloseTurnos: dtP } : {}) };
      }
    }
    if (op.fuentes.horometros !== 'suma') return f;
    const mJor = f.montos.jornadas ?? 0;
    // Solo cuando el horómetro trae PLATA: un horómetro con horas pero $0 (sin
    // precio) no puede dejar la máquina facturando cero en silencio.
    const tieneHoro = (f.montos.horometros ?? 0) !== 0;
    if (!tieneHoro || (mJor === 0 && (f.cant?.jornadas ?? 0) === 0)) return f;
    if (op.rellenoAutomaticoDia && dias?.length) {
      const hueco = huecosDeMaquina(f.id, dias, Boolean(op.rellenoPorTurnoSuelto));
      const descartado = r2(Math.max(0, mJor - hueco.monto));
      const horasDesc = r2(Math.max(0, (f.cant?.jornadas ?? 0) - hueco.horas));
      const dtRel = f.desgloseTurnos
        ? { ...f.desgloseTurnos, jornadaDia: hueco.horasDia, jornadaNoche: hueco.horasNoche, jornadaDiasActivos: hueco.diasActivos }
        : undefined;
      return {
        ...f,
        montos: { ...f.montos, jornadas: hueco.monto },
        cant: f.cant ? { ...f.cant, jornadas: hueco.horas } : (hueco.horas > 0 ? { jornadas: hueco.horas } : f.cant),
        rellenadoSinSolape: hueco.monto > 0 || hueco.horas > 0,
        ...(dtRel ? { desgloseTurnos: dtRel } : {}),
        ...(descartado > 0 ? { jornadaDescartada: descartado } : {}),
        ...(horasDesc > 0 ? { jornadaHorasDescartadas: horasDesc } : {}),
      };
    }
    const horasDesc = r2(f.cant?.jornadas ?? 0);
    const dtSinJ = f.desgloseTurnos
      ? { ...f.desgloseTurnos, jornadaDia: 0, jornadaNoche: 0, jornadaDiasActivos: 0 }
      : undefined;
    return {
      ...f,
      montos: { ...f.montos, jornadas: 0 },
      cant: f.cant ? { ...f.cant, jornadas: 0 } : f.cant,
      ...(dtSinJ ? { desgloseTurnos: dtSinJ } : {}),
      jornadaDescartada: r2(mJor),
      ...(horasDesc > 0 ? { jornadaHorasDescartadas: horasDesc } : {}),
    };
  });
}

/**
 * 🚛⚖️ Los camiones que FACTURAN POR PESO en estas filas (22-oct-2026): los que
 * la pantalla ofrece para pasar a jornada, uno por uno o todos. Camión = la
 * regla compartida (esCamionDeViajes); con peso = monto de peso distinto de 0.
 */
export function camionesConPeso(filas: readonly FilaConsolidada[] | null | undefined): FilaConsolidada[] {
  return (filas ?? [])
    .filter((f) => (f.montos.peso ?? 0) !== 0 && esCamionDeViajes(f.code))
    .slice()
    .sort((a, b) => cmpTx(a.code, b.code) || cmpTx(a.placa, b.placa));
}

/** ¿Es un camión de acarreo (y no una máquina pesada)? */
export function esFilaCamionAcarreo(f: Pick<FilaConsolidada, 'code' | 'montos' | 'cant' | 'acarreoPorFrente'>): boolean {
  if (esCamionDeViajes(f.code)) return true;
  const tieneAc = (f.montos.viajes ?? 0) !== 0 || (f.montos.peso ?? 0) !== 0
    || (f.cant?.viajes ?? 0) !== 0 || (f.cant?.peso ?? 0) !== 0
    || (f.acarreoPorFrente != null && Object.keys(f.acarreoPorFrente).length > 0);
  const tieneMaq = (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
    || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0;
  return tieneAc && !tieneMaq;
}

/** Aplica el selector de máquinas y bota las filas que quedaron sin NINGÚN monto visible. */
export function filasElegidas(filas: readonly FilaConsolidada[], op: OpcionesConsolidado, dias?: readonly DiaCrudoConsolidado[] | null): FilaConsolidada[] {
  filas = conSeleccionAutomatica(filas, op, dias);
  const marcadas = new Set(op.soloMaquinas ?? []);
  const empresas = new Set((op.soloEmpresas ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean));
  const categorias = new Set((op.soloCategorias ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean));
  const encargados = new Set((op.soloEncargados ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean));
  const estados = new Set((op.soloEstados ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean));
  const conCamiones = !!op.incluirCamionesAcarreo;
  // Los frentes vienen de DOS catálogos escritos a mano: el filtro no distingue
  // mayúsculas NI acentos («Túnel» marca también a «TUNEL»).
  const idxF = indiceFrentesConsolidado(filas, null, op);
  const frentes = new Set((op.soloFrentes ?? []).map((e) => idxF.clave(e)).filter(Boolean));
  const excluirAcarreo = new Set((op.excluirFrentesAcarreo ?? []).map((e) => idxF.clave(e)).filter(Boolean));
  const excluirMaqFrente = Boolean(op.excluirMaquinariaDeFrentesExcluidos) && excluirAcarreo.size > 0;
  const visibles = fuentesVisibles(op);
  return (filas ?? [])
    .filter((f) => pasaFiltroMaterialFila(f, op.tipoMaterial))
    .filter((f) => marcadas.size === 0 || marcadas.has(f.id))
    .filter((f) => empresas.size === 0 || empresas.has(f.empresa.trim().toLowerCase()) || (conCamiones && esFilaCamionAcarreo(f)))
    .filter((f) => categorias.size === 0 || categorias.has(categoriaDe(f).toLowerCase()) || (conCamiones && esFilaCamionAcarreo(f)))
    .map((f): FilaConsolidada | null => {
      if (frentes.size === 0 && excluirAcarreo.size === 0) return f;
      const tieneAcarreoFrente = f.acarreoPorFrente && Object.keys(f.acarreoPorFrente).length > 0;
      if (!tieneAcarreoFrente) {
        if (frentes.size > 0 && !frentes.has(idxF.clave(frenteDe(f)))) return null;
        if (excluirMaqFrente && excluirAcarreo.has(idxF.clave(frenteDe(f)))) return null;
        if (excluirAcarreo.size > 0 && esFilaCamionAcarreo(f) && excluirAcarreo.has(idxF.clave(frenteDe(f)))) {
          const tieneMaqSimple = (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
            || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0;
          if (!tieneMaqSimple) return null;
          const montosSinAc = { ...f.montos };
          delete montosSinAc.viajes;
          delete montosSinAc.peso;
          const cantSinAc = f.cant ? { ...f.cant } : undefined;
          if (cantSinAc) { delete cantSinAc.viajes; delete cantSinAc.peso; }
          return { ...f, montos: montosSinAc, cant: cantSinAc };
        }
        return f;
      }

      const frenteMaqClave = idxF.clave(frenteDe(f));
      const maqEnFrente = (frentes.size === 0 || frentes.has(frenteMaqClave))
        && !(excluirMaqFrente && excluirAcarreo.has(frenteMaqClave));
      const tieneMaq = maqEnFrente && (
        (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
        || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0
      );

      const descPesoViajes = (f.descartadoPorPeso?.viajes ?? 0) !== 0;
      const descJor = (f.descartadoPorJornada?.peso ?? 0) !== 0 || (f.descartadoPorJornada?.viajes ?? 0) !== 0;
      const nuevoAcarreo: NonNullable<FilaConsolidada['acarreoPorFrente']> = {};
      let sumPeso = 0, sumPesoKg = 0, sumViajes = 0, sumViajesCant = 0;
      let sumViajesDia = 0, sumViajesNoche = 0, sumPesoDiaKg = 0, sumPesoNocheKg = 0, sumDiasAc = 0;
      let tieneTurnosFrente = false;

      for (const [fr, sl] of Object.entries(f.acarreoPorFrente!)) {
        const fk = idxF.clave(fr || SIN_FRENTE);
        if (frentes.size > 0 && !frentes.has(fk)) continue;
        if (excluirAcarreo.size > 0 && excluirAcarreo.has(fk)) continue;
        nuevoAcarreo[fr] = sl;
        const mp = descJor ? 0 : r2(sl.peso ?? 0);
        const cp = descJor ? 0 : r2(sl.pesoKg ?? 0);
        const tienePesoEnFrente = mp !== 0 || cp !== 0;
        const ocultarV = descPesoViajes || descJor || (op.seleccionAutomatica && op.fuentes.peso === 'suma' && tienePesoEnFrente);
        const mv = ocultarV ? 0 : r2(sl.viajes ?? 0);
        const cv = ocultarV ? 0 : Math.round(sl.viajesCant ?? 0);
        sumPeso = r2(sumPeso + mp);
        sumPesoKg = r2(sumPesoKg + cp);
        sumViajes = r2(sumViajes + mv);
        sumViajesCant += cv;
        if (!descJor && (sl.viajesDia != null || sl.viajesNoche != null || sl.pesoDiaKg != null || sl.pesoNocheKg != null)) {
          tieneTurnosFrente = true;
          sumViajesDia += Math.round(sl.viajesDia ?? 0);
          sumViajesNoche += Math.round(sl.viajesNoche ?? 0);
          sumPesoDiaKg = r2(sumPesoDiaKg + (sl.pesoDiaKg ?? 0));
          sumPesoNocheKg = r2(sumPesoNocheKg + (sl.pesoNocheKg ?? 0));
          sumDiasAc = Math.max(sumDiasAc, Math.round(sl.diasActivos ?? 0));
        }
      }

      const tieneAcarreoEnFrente = Object.keys(nuevoAcarreo).length > 0;
      const hayAcarreo = tieneAcarreoEnFrente && (sumPeso !== 0 || sumPesoKg !== 0 || sumViajes !== 0 || sumViajesCant !== 0 || descJor);
      if (!tieneMaq && !hayAcarreo) return null;

      const montos: Partial<Record<FuenteKey, number>> = {};
      const cant: Partial<Record<FuenteKey, number>> = {};
      if (tieneMaq || (descJor && tieneAcarreoEnFrente)) {
        if (f.montos.jornadas != null) montos.jornadas = f.montos.jornadas;
        if (f.montos.horometros != null) montos.horometros = f.montos.horometros;
        if (f.cant?.jornadas != null) cant.jornadas = f.cant.jornadas;
        if (f.cant?.horometros != null) cant.horometros = f.cant.horometros;
      }
      if (sumViajes !== 0) montos.viajes = sumViajes;
      if (sumViajesCant !== 0) cant.viajes = sumViajesCant;
      if (sumPeso !== 0) montos.peso = sumPeso;
      if (sumPesoKg !== 0) cant.peso = sumPesoKg;

      const dtFiltrado: DesgloseTurnosConsolidado | undefined = (f.desgloseTurnos || tieneTurnosFrente)
        ? {
            ...(tieneMaq || (descJor && tieneAcarreoEnFrente)
              ? {
                  horoDia: f.desgloseTurnos?.horoDia,
                  horoNoche: f.desgloseTurnos?.horoNoche,
                  horoDiasActivos: f.desgloseTurnos?.horoDiasActivos,
                  jornadaDia: f.desgloseTurnos?.jornadaDia,
                  jornadaNoche: f.desgloseTurnos?.jornadaNoche,
                  jornadaDiasActivos: f.desgloseTurnos?.jornadaDiasActivos,
                }
              : {}),
            ...(tieneTurnosFrente
              ? {
                  viajesDia: sumViajesDia,
                  viajesNoche: sumViajesNoche,
                  pesoDiaKg: sumPesoDiaKg,
                  pesoNocheKg: sumPesoNocheKg,
                  acarreoDiasActivos: sumDiasAc,
                }
              : {}),
          }
        : undefined;

      const primerFrente = Object.keys(nuevoAcarreo)[0];
      return {
        ...f,
        frente: !tieneMaq && primerFrente ? primerFrente : f.frente,
        sinTarifaAcarreo: f.sinTarifaAcarreo && sumPeso === 0 && sumViajes === 0,
        montos,
        cant: Object.keys(cant).length > 0 ? cant : undefined,
        ...(dtFiltrado ? { desgloseTurnos: dtFiltrado } : { desgloseTurnos: undefined }),
        acarreoPorFrente: nuevoAcarreo,
      };
    })
    .filter((f): f is FilaConsolidada => f !== null)
    .filter((f) => encargados.size === 0 || encargados.has(encargadoDe(f).toLowerCase()) || (conCamiones && esFilaCamionAcarreo(f)))
    .filter((f) => estados.size === 0 || estados.has(String(f.estado ?? 'Operativa').trim().toLowerCase()) || (conCamiones && esFilaCamionAcarreo(f)))
    // 💲 Con plata O con horas/viajes (02-nov-2026): una máquina con jornada
    //    pero sin precio en Control salía en $0 y se botaba en silencio.
    .filter((f) => visibles.some((k) => (f.montos[k] ?? 0) !== 0 || (f.cant?.[k] ?? 0) !== 0)
      // 🕐 El camión pasado a jornada SIN jornada en el rango queda en $0, pero
      //    NO desaparece: el papel dice que se eligió así y cuánto se descartó.
      || (f.descartadoPorJornada != null && Object.values(f.descartadoPorJornada).some((v) => (v ?? 0) !== 0)))
    .slice()
    // ⭐ ORDEN ALFABÉTICO por máquina (20-oct-2026, a pedido): el listado va A→Z
    //    por código esté agrupado como esté; los bloques ordenan aparte.
    .sort((a, b) => cmpTx(a.code, b.code) || cmpTx(a.placa, b.placa) || cmpTx(a.empresa, b.empresa));
}

/** El total de la FILA: solo las fuentes en 'suma'. */
export const totalFila = (f: FilaConsolidada, op: OpcionesConsolidado): number =>
  r2(fuentesQueSuman(op).reduce((s, k) => s + (f.montos[k] ?? 0), 0));

/**
 * Monto de SOLO maquinaria que suma una fila (jornadas + horómetros activos en 'suma').
 * Los camiones de acarreo aportan $0 para no prorratear acarreo dentro del Costo Operativo Toneladas.
 */
export const montoMaquinariaFila = (f: FilaConsolidada, op: OpcionesConsolidado): number => {
  if (esFilaCamionAcarreo(f)) return 0;
  return r2(
    (op.fuentes.jornadas === 'suma' ? (f.montos.jornadas ?? 0) : 0)
    + (op.fuentes.horometros === 'suma' ? (f.montos.horometros ?? 0) : 0),
  );
};

/**
 * Respaldo total de la fila (horas de maquinaria si las hay, o viajes / toneladas).
 */
export function cantTotalFila(f: FilaConsolidada, op: OpcionesConsolidado): string {
  const fuentes = fuentesQueSuman(op);
  const fuentesConTotal = fuentes.length ? fuentes : fuentesVisibles(op);
  let totH = 0;
  for (const k of fuentesConTotal) {
    if (k === 'jornadas' || k === 'horometros') {
      totH += Number(f.cant?.[k] ?? 0);
    }
  }
  if (totH > 0) return `${totH.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h`;
  if (fuentesConTotal.includes('viajes') && f.cant?.viajes) return `${Math.round(f.cant.viajes)} viajes`;
  if (fuentesConTotal.includes('peso') && f.cant?.peso) return `${(f.cant.peso / 1000).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`;
  return '—';
}

export type TotalesConsolidado = {
  porFuente: Record<FuenteKey, number>;
  /** El respaldo sumado por fuente (horas / viajes / kg), para las tarjetas y los pies. */
  cantPorFuente: Record<FuenteKey, number>;
  total: number;
  maquinas: number;
  empresas: number;
};

export function totalesConsolidado(filas: readonly FilaConsolidada[], op: OpcionesConsolidado, dias?: readonly DiaCrudoConsolidado[] | null): TotalesConsolidado {
  const elegidas = filasElegidas(filas, op, dias);
  const porFuente = { jornadas: 0, horometros: 0, viajes: 0, peso: 0 } as Record<FuenteKey, number>;
  const cantPorFuente = { jornadas: 0, horometros: 0, viajes: 0, peso: 0 } as Record<FuenteKey, number>;
  for (const f of elegidas) for (const k of FUENTES_ORDEN) {
    porFuente[k] = r2(porFuente[k] + (f.montos[k] ?? 0));
    cantPorFuente[k] = r2(cantPorFuente[k] + (f.cant?.[k] ?? 0));
  }
  const total = r2(fuentesQueSuman(op).reduce((s, k) => s + porFuente[k], 0));
  return { porFuente, cantPorFuente, total, maquinas: elegidas.length, empresas: new Set(elegidas.map((f) => f.empresa)).size };
}

/** ⚠️ Máquinas cobrando por DOS O MÁS fuentes que suman: posible pago doble. */
export type SolapeConsolidado = { fila: FilaConsolidada; fuentes: FuenteKey[]; monto: number };
export function solapesConsolidado(filas: readonly FilaConsolidada[], op: OpcionesConsolidado, dias?: readonly DiaCrudoConsolidado[] | null): SolapeConsolidado[] {
  const suman = fuentesQueSuman(op);
  return filasElegidas(filas, op, dias)
    .map((f) => ({
      fila: f,
      // La selección automática ya resolvió jornada+horómetro (descartada
      // entera, o rellenada día/turno por día/turno — nunca el MISMO turno dos
      // veces): no es pago doble aunque las dos sigan con plata.
      fuentes: suman.filter((k) => (f.montos[k] ?? 0) > 0 && !(k === 'jornadas' && (f.jornadaDescartada != null || f.rellenadoSinSolape))),
      monto: totalFila(f, op),
    }))
    .filter((x) => x.fuentes.length >= 2)
    .sort((a, b) => b.monto - a.monto);
}

export type EmpresaConsolidada = { empresa: string; porFuente: Record<FuenteKey, number>; cantPorFuente: Record<FuenteKey, number>; total: number; maquinas: number };
export function porEmpresaConsolidado(filas: readonly FilaConsolidada[], op: OpcionesConsolidado, dias?: readonly DiaCrudoConsolidado[] | null): EmpresaConsolidada[] {
  const m = new Map<string, EmpresaConsolidada>();
  for (const f of filasElegidas(filas, op, dias)) {
    const e = m.get(f.empresa) ?? { empresa: f.empresa, porFuente: { jornadas: 0, horometros: 0, viajes: 0, peso: 0 }, cantPorFuente: { jornadas: 0, horometros: 0, viajes: 0, peso: 0 }, total: 0, maquinas: 0 };
    for (const k of FUENTES_ORDEN) {
      e.porFuente[k] = r2(e.porFuente[k] + (f.montos[k] ?? 0));
      e.cantPorFuente[k] = r2(e.cantPorFuente[k] + (f.cant?.[k] ?? 0));
    }
    e.total = r2(e.total + totalFila(f, op));
    e.maquinas += 1;
    m.set(f.empresa, e);
  }
  return Array.from(m.values()).sort((a, b) => b.total - a.total || cmpTx(a.empresa, b.empresa));
}

export type FilaResumenFrenteConsolidado = {
  clave: string;
  frente: string;
  maquinas: number;
  horas: number;
  horasJornada: number;
  horasHorometro: number;
  toneladas: number;
  monto: number;
  costoPorTon: number | null;
  participacionPct: string;
};

export type ResumenPorFrenteConsolidado = {
  filas: FilaResumenFrenteConsolidado[];
  totalMaquinasSuma: number;
  totalMaquinasUnicas: number;
  totalHoras: number;
  totalHorasJornada: number;
  totalHorasHorometro: number;
  totalToneladas: number;
  totalMonto: number;
  costoPorTonTotal: number | null;
};

/**
 * ⛏️ Cuadro ejecutivo superior por frente de trabajo (15-dic-2026):
 * agrupa maquinaria y camiones (repartiendo `acarreoPorFrente` exactamente igual
 * que el detalle por frente) y cruza las toneladas salidas de cada frente
 * respetando los filtros de material (Escombros/Triturado/Ambos), Formato de Ticket y Sentido.
 */
export function resumenPorFrenteConsolidado(
  d: {
    filas: readonly FilaConsolidada[];
    viajesTon?: readonly ViajeToneladas[] | null;
    dias?: readonly DiaCrudoConsolidado[] | null;
  },
  op: OpcionesConsolidado,
): ResumenPorFrenteConsolidado {
  const elegidas = filasElegidas(d.filas, op, d.dias);
  const idxF = indiceFrentesConsolidado(elegidas, d.viajesTon, op);
  const claveF = (nombre: string) => idxF.clave(nombre);
  const nombreF = (nombre: string) => idxF.nombre(nombre);
  const soloFrentesClaves = new Set((op.soloFrentes ?? []).map((e) => claveF(e)).filter(Boolean));
  const excluirAcClaves = new Set((op.excluirFrentesAcarreo ?? []).map((e) => claveF(e)).filter(Boolean));

  const tonPorFrenteViajes = new Map<string, { nombre: string; ton: number }>();
  for (const v of d.viajesTon ?? []) {
    if (!pasaFiltroAcarreoViaje(v, op)) continue;
    const rawNom = String(v.frente_nombre ?? '').trim() || SIN_FRENTE;
    const fk = claveF(rawNom);
    if (soloFrentesClaves.size > 0 && !soloFrentesClaves.has(fk)) continue;
    if (excluirAcClaves.size > 0 && excluirAcClaves.has(fk)) continue;
    const kg = Number(v.peso_neto_kg);
    if (!Number.isFinite(kg) || kg <= 0) continue;
    const prev = tonPorFrenteViajes.get(fk);
    tonPorFrenteViajes.set(fk, {
      nombre: prev?.nombre ?? nombreF(rawNom),
      ton: r2((prev?.ton ?? 0) + kg / 1000),
    });
  }

  const bloques = new Map<string, { clave: string; nombre: string; lista: FilaConsolidada[] }>();
  const agregarAlBloque = (frenteNombreRaw: string, item: FilaConsolidada) => {
    const k = claveF(frenteNombreRaw);
    if (soloFrentesClaves.size > 0 && !soloFrentesClaves.has(k)) return;
    let b = bloques.get(k);
    if (!b) {
      b = { clave: k, nombre: nombreF(frenteNombreRaw), lista: [] };
      bloques.set(k, b);
    }
    const ex = b.lista.find((x) => x.id === item.id);
    if (ex) {
      for (const fk of FUENTES_ORDEN) {
        if (item.montos[fk]) ex.montos[fk] = r2((ex.montos[fk] ?? 0) + (item.montos[fk] ?? 0));
        if (item.cant?.[fk]) {
          ex.cant = ex.cant ?? {};
          ex.cant[fk] = r2((ex.cant[fk] ?? 0) + (item.cant[fk] ?? 0));
        }
      }
    } else {
      b.lista.push({
        ...item,
        montos: { ...item.montos },
        ...(item.cant ? { cant: { ...item.cant } } : {}),
      });
    }
  };

  for (const f of elegidas) {
    if (f.acarreoPorFrente && Object.keys(f.acarreoPorFrente).length > 0) {
      const tieneMaq = (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
        || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0;
      if (tieneMaq) {
        agregarAlBloque(frenteDe(f), {
          ...f,
          montos: { jornadas: f.montos.jornadas, horometros: f.montos.horometros },
          cant: f.cant ? { jornadas: f.cant.jornadas, horometros: f.cant.horometros } : undefined,
          acarreoPorFrente: undefined,
        });
      }
      const descPesoViajes = (f.descartadoPorPeso?.viajes ?? 0) !== 0;
      const descJor = (f.descartadoPorJornada?.peso ?? 0) !== 0 || (f.descartadoPorJornada?.viajes ?? 0) !== 0;
      for (const [frNom, sl] of Object.entries(f.acarreoPorFrente)) {
        const mp = descJor ? 0 : r2(sl.peso ?? 0);
        const cp = descJor ? 0 : r2(sl.pesoKg ?? 0);
        const tienePesoEnFrente = mp !== 0 || cp !== 0;
        const ocultarViajesPorPeso = descPesoViajes || descJor || (op.seleccionAutomatica && op.fuentes.peso === 'suma' && tienePesoEnFrente);
        const mv = ocultarViajesPorPeso ? 0 : r2(sl.viajes ?? 0);
        const cv = ocultarViajesPorPeso ? 0 : Math.round(sl.viajesCant ?? 0);
        if (mv === 0 && mp === 0 && cv === 0 && cp === 0) continue;
        agregarAlBloque(frNom || SIN_FRENTE, {
          ...f,
          frente: frNom || SIN_FRENTE,
          montos: { ...(mv ? { viajes: mv } : {}), ...(mp ? { peso: mp } : {}) },
          cant: (cv || cp) ? { ...(cv ? { viajes: cv } : {}), ...(cp ? { peso: cp } : {}) } : undefined,
          acarreoPorFrente: undefined,
        });
      }
    } else {
      agregarAlBloque(frenteDe(f), f);
    }
  }

  const sinFiltroEquipo =
    !(op.soloMaquinas ?? []).length &&
    !(op.soloEmpresas ?? []).length &&
    !(op.soloCategorias ?? []).length &&
    !(op.soloEncargados ?? []).length &&
    !(op.soloEstados ?? []).length;
  if (sinFiltroEquipo && op.fuentes.peso !== 'oculta') {
    for (const [fk, info] of tonPorFrenteViajes.entries()) {
      if (!bloques.has(fk) && info.ton > 0) {
        bloques.set(fk, { clave: fk, nombre: info.nombre, lista: [] });
      }
    }
  }

  const fuentesCant = fuentesQueSuman(op).length ? fuentesQueSuman(op) : fuentesVisibles(op);
  const usaJornadasH = fuentesCant.includes('jornadas');
  const usaHorometrosH = fuentesCant.includes('horometros');
  const idsUnicos = new Set<string>();

  const filasPrelim: (Omit<FilaResumenFrenteConsolidado, 'participacionPct'> & { montoMaq: number })[] = [];
  for (const b of bloques.values()) {
    for (const f of b.lista) idsUnicos.add(f.id);
    const horasJornada = usaJornadasH
      ? r2(b.lista.reduce((s, f) => s + Number(f.cant?.jornadas ?? 0), 0))
      : 0;
    const horasHorometro = usaHorometrosH
      ? r2(b.lista.reduce((s, f) => s + Number(f.cant?.horometros ?? 0), 0))
      : 0;
    const horas = r2(horasJornada + horasHorometro);
    const tonViajes = tonPorFrenteViajes.get(b.clave)?.ton ?? 0;
    const tonFilas = op.fuentes.peso !== 'oculta'
      ? r2(b.lista.reduce((s, f) => s + Number(f.cant?.peso ?? 0), 0) / 1000)
      : 0;
    const toneladas = op.fuentes.peso === 'oculta' && !(d.viajesTon?.length)
      ? 0
      : (tonViajes > 0 ? tonViajes : tonFilas);
    const monto = r2(b.lista.reduce((s, f) => s + totalFila(f, op), 0));
    const montoMaq = r2(b.lista.reduce((s, f) => s + montoMaquinariaFila(f, op), 0));
    const baseCostoTon = op.costoOperativoTonSoloMaquinaria ? montoMaq : monto;
    const costoPorTon = !op.sinPagos && toneladas > 0 && (!op.costoOperativoTonSoloMaquinaria || baseCostoTon > 0)
      ? r2(baseCostoTon / toneladas)
      : null;
    if (b.lista.length === 0 && toneladas <= 0 && monto === 0 && horas === 0) continue;
    filasPrelim.push({
      clave: b.clave,
      frente: b.nombre,
      maquinas: b.lista.length,
      horas,
      horasJornada,
      horasHorometro,
      toneladas,
      monto,
      montoMaq,
      costoPorTon,
    });
  }

  filasPrelim.sort((a, z) =>
    op.sinPagos
      ? (z.horas - a.horas || z.toneladas - a.toneladas || cmpTx(a.frente, z.frente))
      : (z.monto - a.monto || z.toneladas - a.toneladas || cmpTx(a.frente, z.frente)),
  );

  const totalMaquinasSuma = filasPrelim.reduce((s, x) => s + x.maquinas, 0);
  const totalHorasJornada = r2(filasPrelim.reduce((s, x) => s + x.horasJornada, 0));
  const totalHorasHorometro = r2(filasPrelim.reduce((s, x) => s + x.horasHorometro, 0));
  const totalHoras = r2(totalHorasJornada + totalHorasHorometro);
  const totalToneladas = r2(filasPrelim.reduce((s, x) => s + x.toneladas, 0));
  const totalMonto = r2(filasPrelim.reduce((s, x) => s + x.monto, 0));
  const totalMontoMaq = r2(filasPrelim.reduce((s, x) => s + x.montoMaq, 0));
  const baseCostoTonTot = op.costoOperativoTonSoloMaquinaria ? totalMontoMaq : totalMonto;
  const costoPorTonTotal = !op.sinPagos && totalToneladas > 0 && (!op.costoOperativoTonSoloMaquinaria || baseCostoTonTot > 0)
    ? r2(baseCostoTonTot / totalToneladas)
    : null;
  const denomPct = op.sinPagos ? totalHoras : totalMonto;

  const filas: FilaResumenFrenteConsolidado[] = filasPrelim.map(({ montoMaq: _m, ...x }) => ({
    ...x,
    participacionPct: pctParticipacion(op.sinPagos ? x.horas : x.monto, denomPct),
  }));

  return {
    filas,
    totalMaquinasSuma,
    totalMaquinasUnicas: idsUnicos.size,
    totalHoras,
    totalHorasJornada,
    totalHorasHorometro,
    totalToneladas,
    totalMonto,
    costoPorTonTotal,
  };
}

export function topMaquinas(filas: readonly FilaConsolidada[], op: OpcionesConsolidado, n = 5, dias?: readonly DiaCrudoConsolidado[] | null): { fila: FilaConsolidada; total: number; principal: FuenteKey | null }[] {
  return filasElegidas(filas, op, dias)
    .map((f) => {
      const suman = fuentesQueSuman(op);
      const principal = suman.length ? suman.slice().sort((a, b) => (f.montos[b] ?? 0) - (f.montos[a] ?? 0))[0] : null;
      return { fila: f, total: totalFila(f, op), principal: principal && (f.montos[principal] ?? 0) > 0 ? principal : null };
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, n);
}

// ── ⚖️ COSTO DE MAQUINARIA POR TONELADA (21-oct-2026, a pedido del jefe) ──────
//
// Pedido, con su ejemplo textual: «yo agarro 25 máquinas que tuve en los cinco
// frentes… $25.000 entre 2.000 toneladas que movió el acarreo, me salió a $12,5
// la tonelada puesta en el CET». Y la otra punta: «divido las horas totales
// facturadas… la hora me salió a 89, no a 100».
//
// LA REGLA, PIEZA POR PIEZA:
//  · El COSTO es lo que factura la MAQUINARIA. Jornada y horómetro son UNA u
//    OTRA por máquina, nunca la suma (aclaración del 21-oct, textual: «no es
//    que puedo sumar la jornada y el horómetro, es uno u otro»; «el sistema
//    tomaría el horómetro, que es el confiable, y si no tiene horómetro tomaría
//    la jornada»). Regla por máquina: CON horómetro manda el horómetro; SIN
//    horómetro vale la jornada. Una fuente OCULTA no existe (regla de la casa).
//  · LOS CAMIONES NO SON MAQUINARIA: viajes y peso son el acarreo, y el camión
//    que cobra POR JORNADA (no lo llevan ni por viaje ni por peso) es «jornada
//    de acarreo»: su monto NO entra al costo de maquinaria — se dice aparte.
//    Camión = la regla compartida del código (esCamionDeViajes, la misma de
//    las 4 pantallas de viajes).
//  · Las TONELADAS son las del peso de romana congelado de CADA viaje del
//    rango — la MISMA regla del informe operativo: entran TODOS los viajes,
//    el que no se pesó cuenta como viaje, suma 0 t, y el papel dice cuántos.
//  · POR FRENTE (los «frentes vinculantes» del jefe): el costo se agrupa por el
//    frente vigente de cada máquina y las toneladas por el frente congelado de
//    cada viaje — los dos lados ya quedaron sincronizados el 20-oct. El cruce
//    de nombres no distingue mayúsculas.
//  · Si el papel está FILTRADO por frentes, las toneladas se cortan por esos
//    mismos frentes. Los demás filtros (empresa, categoría, máquinas) cortan el
//    costo pero NO las toneladas (un viaje no es de una empresa de maquinaria):
//    la tarjeta lo advierte para que el número no se lea como lo que no es.
/** Las fuentes que son MAQUINARIA (el costo); viajes y peso son el acarreo. */
export const FUENTES_MAQUINARIA: readonly FuenteKey[] = ['jornadas', 'horometros'];

/** Lo que hace falta de cada viaje del rango: su frente congelado y su peso. */
export type ViajeToneladas = {
  frente_nombre?: string | null;
  peso_neto_kg?: number | string | null;
  code?: string | null;
  placa?: string | null;
  material_nombre?: string | null;
  tipo_viaje_nombre?: string | null;
  formato_id?: string | null;
  formato_nombre?: string | null;
  sentido?: string | null;
  proyecto_operacion?: string | null;
};

export type FrenteTonelada = { frente: string; costo: number; horas: number; toneladas: number; usdPorTon: number | null };
export type CostoTonelada = {
  costo: number;            // $ maquinaria (por máquina: horómetro si lo hay, si no jornada)
  horas: number;            // horas que respaldan ese costo (misma regla uno-u-otro)
  /** $ de los CAMIONES que cobran por jornada (jornada de ACARREO): no entra
   *  al costo de maquinaria, pero se dice — es plata del acarreo. */
  acarreoJornada: number;
  camionesJornada: number;  // cuántos camiones cobraron así
  toneladas: number;        // t del acarreo (peso romana / 1000)
  viajes: number;           // viajes que entraron al conteo
  sinPeso: number;          // de esos, cuántos sin pesar (suman 0 t)
  usdPorTon: number | null; // costo/toneladas — null si no hay toneladas
  usdPorHora: number | null;// costo/horas — null si no hay horas
  porFrente: FrenteTonelada[];
};

export const tons = (n: number) => `${Number(n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`;

export function costoPorTonelada(
  filas: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  viajes: readonly ViajeToneladas[] | null | undefined,
  dias?: readonly DiaCrudoConsolidado[] | null,
): CostoTonelada {
  const idxF = indiceFrentesConsolidado(filas, viajes, op);
  const soloFrentes = new Set((op.soloFrentes ?? []).map((e) => idxF.clave(e)).filter(Boolean));
  const excluirAcarreo = new Set((op.excluirFrentesAcarreo ?? []).map((e) => idxF.clave(e)).filter(Boolean));
  // El cruce por frente es por NOMBRE sin distinguir mayúsculas NI acentos: el de
  // la máquina viene del catálogo de frentes y el del viaje quedó congelado como
  // texto — si se llaman igual, es el MISMO frente.
  const pf = new Map<string, FrenteTonelada>();
  const fr = (nombre: string): FrenteTonelada => {
    const k = idxF.clave(nombre);
    let x = pf.get(k);
    // El renglón se imprime con el nombre MÁS COMPLETO del grupo (el del
    // catálogo, no la abreviatura que quedó congelada en un viaje).
    if (!x) { x = { frente: idxF.nombre(nombre), costo: 0, horas: 0, toneladas: 0, usdPorTon: null }; pf.set(k, x); }
    return x;
  };
  const hayHoro = op.fuentes.horometros !== 'oculta';
  const hayJor = op.fuentes.jornadas !== 'oculta';
  let costo = 0;
  let horas = 0;
  let acarreoJornada = 0;
  let camionesJornada = 0;
  for (const f of filasElegidas(filas, op, dias)) {
    const mHoro = hayHoro ? (f.montos.horometros ?? 0) : 0;
    const mJor = hayJor ? (f.montos.jornadas ?? 0) : 0;
    // 🚛 Un CAMIÓN que cobra por jornada (u horómetro) es ACARREO, no maquinaria:
    //    su plata se cuenta aparte y no infla el costo por tonelada.
    if (esCamionDeViajes(f.code)) {
      if (mHoro !== 0 || mJor !== 0) {
        acarreoJornada = r2(acarreoJornada + mHoro + mJor);
        camionesJornada += 1;
      }
      continue;
    }
    // ⭐ UNO U OTRO, nunca la suma del mismo turno/día: con horómetro manda el
    //    horómetro; sin horómetro, vale la jornada. Y cuando `rellenoAutomaticoDia`
    //    ya dejó en `jornadas` únicamente los días o turnos SIN horómetro
    //    (`rellenadoSinSolape`), se suman ambos lados porque no se pisan.
    const usaHoro = mHoro !== 0 || (hayHoro && (f.cant?.horometros ?? 0) > 0);
    const c = f.rellenadoSinSolape && hayHoro && hayJor
      ? r2(mHoro + mJor)
      : (usaHoro ? mHoro : mJor);
    const h = f.rellenadoSinSolape && hayHoro && hayJor
      ? r2((f.cant?.horometros ?? 0) + (f.cant?.jornadas ?? 0))
      : (usaHoro ? (hayHoro ? (f.cant?.horometros ?? 0) : 0) : (hayJor ? (f.cant?.jornadas ?? 0) : 0));
    if (c === 0 && h === 0) continue;
    costo = r2(costo + c);
    horas = r2(horas + h);
    const x = fr(frenteDe(f));
    x.costo = r2(x.costo + c);
    x.horas = r2(x.horas + h);
  }
  let toneladas = 0;
  let nViajes = 0;
  let sinPeso = 0;
  for (const v of viajes ?? []) {
    if (!pasaFiltroAcarreoViaje(v, op)) continue;
    const fnom = String(v.frente_nombre ?? '').trim() || SIN_FRENTE;
    const fclave = idxF.clave(fnom);
    if (soloFrentes.size > 0 && !soloFrentes.has(fclave)) continue;
    if (excluirAcarreo.size > 0 && excluirAcarreo.has(fclave)) continue;
    nViajes += 1;
    const kg = Number(v.peso_neto_kg);
    if (Number.isFinite(kg) && kg > 0) {
      toneladas += kg / 1000;
      const x = fr(fnom);
      x.toneladas += kg / 1000;
    } else {
      sinPeso += 1; // el viaje cuenta, su carga no se inventa (regla del informe operativo)
    }
  }
  toneladas = r2(toneladas);
  const porFrente = Array.from(pf.values())
    .map((x) => ({ ...x, toneladas: r2(x.toneladas), usdPorTon: x.toneladas > 0 ? r2(x.costo / x.toneladas) : null }))
    .sort((a, b) => cmpTx(a.frente, b.frente));
  return {
    costo, horas, acarreoJornada, camionesJornada, toneladas, viajes: nViajes, sinPeso,
    usdPorTon: toneladas > 0 ? r2(costo / toneladas) : null,
    usdPorHora: horas > 0 ? r2(costo / horas) : null,
    porFrente,
  };
}

// ── 📅 LA OPERACIÓN DÍA POR DÍA (21-oct-2026, a pedido) ──────────────────────
//
// Pedido textual: «para ese reporte consolidado, que tenga una tabla operativa
// diaria con un desglose o del estilo del viajes de camiones, y la gráfica
// también». El molde es el del 📊 Informe operativo de Viajes de camiones
// (informeOperativo.ts): tabla con su fila TOTAL/PROM. y gráfico SVG a mano
// (barras + línea), porque los PDF de la casa son HTML impreso y ahí no hay
// librerías de gráficos.
//
// ⭐ ESTE ARCHIVO SIGUE SIN CALCULAR PLATA: el día por día llega ya armado
//    desde la pantalla, que corre LOS MISMOS CUATRO MOTORES con el rango de un
//    solo día. Acá se junta, se suma y se pinta — igual que el resto del papel.
//    Por eso cada día pasa por `filasElegidas` (filtros + 🤖 selección
//    automática) y por `costoPorTonelada`: el día por día obedece las mismas
//    reglas que el total, no una copia aparte.
//
// ⚠️ EL CUADRE SE DICE, NO SE MAQUILLA: sumar los días puede dar unos centavos
//    distinto del TOTAL GENERAL (el rango acumula sin redondear y redondea una
//    vez; el día por día redondea cada día), y el horómetro de una máquina que
//    solo tuvo lecturas dos veces en la semana no se puede repartir por día sin
//    inventar. Cuando la suma no cuadra, el papel lo DICE con la diferencia
//    exacta y el TOTAL GENERAL del reporte sigue siendo el de arriba.

/** Lo que la pantalla entrega por cada día: las filas de ESE día y sus viajes. */
export type DiaCrudoConsolidado = {
  /** La jornada (7am–7am) en ISO: el «día» de toda la app. */
  jornada: string;
  filas: readonly FilaConsolidada[];
  viajes?: readonly ViajeToneladas[] | null;
};

export type DiaConsolidado = {
  jornada: string;
  diaSemana: string;
  /** Fichas que facturaron ese día (de las elegidas). */
  maquinas: number;
  montos: Record<FuenteKey, number>;
  cant: Record<FuenteKey, number>;
  /** Solo las fuentes en 'suma' (el mismo total del papel, pero del día). */
  total: number;
  /** $ y horas de MAQUINARIA del día con la regla uno-u-otro (para el $/t). */
  costoMaq: number;
  horasMaq: number;
  toneladas: number;
  viajes: number;
  sinPeso: number;
  usdPorTon: number | null;
};

const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** «Lunes», «Martes»… de una jornada ISO (mediodía UTC: el huso no corre el día). */
export function diaSemanaConsolidado(jornadaIso: string): string {
  const t = Date.parse(`${String(jornadaIso ?? '').slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(t)) return '';
  return DIAS_SEMANA[new Date(t).getUTCDay()];
}

/**
 * Los días CON actividad, en orden. Un domingo sin nada no sale (igual que el
 * informe operativo: un papel de un mes no arrastra filas de ceros).
 *
 * ⭐ `filasRango` son las filas del RANGO COMPLETO, y no es un adorno: con
 *    ellas se CONGELA la decisión de la 🤖 selección automática. La regla es
 *    por máquina y por rango («esta máquina factura por horómetro»), así que
 *    aplicarla otra vez día por día daría otra respuesta — una máquina con
 *    horómetro solo el martes volvería a cobrar jornada el lunes y el día por
 *    día no sumaría el TOTAL del papel. Se decide una vez arriba y los días
 *    obedecen esa misma decisión.
 */
export function diasConsolidados(
  dias: readonly DiaCrudoConsolidado[] | null | undefined,
  op: OpcionesConsolidado,
  filasRango?: readonly FilaConsolidada[] | null,
): DiaConsolidado[] {
  // Qué fuentes quedaron EN CERO por máquina (decidido con el rango completo):
  // la jornada donde mandó el horómetro, y viajes/jornada/horómetro del camión
  // donde mandó el peso. Los días obedecen esa misma decisión.
  const aCero = new Map<string, FuenteKey[]>();
  const rellenadasIds = new Set<string>();
  if (op.seleccionAutomatica) {
    for (const f of filasElegidas(filasRango ?? [], op, dias)) {
      const ks: FuenteKey[] = [];
      if (f.rellenadoSinSolape) rellenadasIds.add(f.id);
      // Monto O horas: una jornada sin precio en Control se descarta con $0 pero
      // sus horas también se van (03-nov-2026: sumaba 6,64 h de más en el día).
      if ((f.jornadaDescartada ?? 0) !== 0 || (f.jornadaHorasDescartadas ?? 0) !== 0) ks.push('jornadas');
      if (f.descartadoPorPeso && Object.values(f.descartadoPorPeso).some((v) => (v ?? 0) !== 0)) {
        for (const k of ['viajes', 'jornadas', 'horometros'] as FuenteKey[]) if (!ks.includes(k)) ks.push(k);
      }
      // 🕐 El camión elegido POR JORNADA: su peso y sus viajes en cero todos los días.
      if (f.descartadoPorJornada && Object.values(f.descartadoPorJornada).some((v) => (v ?? 0) !== 0)) {
        for (const k of ['peso', 'viajes'] as FuenteKey[]) if (!ks.includes(k)) ks.push(k);
      }
      if (ks.length) aCero.set(f.id, ks);
    }
  }
  // Los días NO vuelven a decidir: ya se decidió arriba.
  const opDia: OpcionesConsolidado = { ...op, seleccionAutomatica: false };
  const comoElPapel = (filas: readonly FilaConsolidada[]): readonly FilaConsolidada[] =>
    (aCero.size === 0 && rellenadasIds.size === 0) ? filas : filas.map((f) => {
      const ks = aCero.get(f.id);
      if (!ks) {
        return rellenadasIds.has(f.id) ? { ...f, rellenadoSinSolape: true } : f;
      }
      // 🔁 RELLENO POR DÍA Y POR TURNO (☀️/🌙): si lo único que hay que ajustar
      // es la jornada (caso horómetro-vs-jornada, no peso-camión) y el relleno
      // automático está prendido:
      //  · Si trae desglose `f.turnos`, conserva únicamente el turno que NO tuvo
      //    horómetro (día entero, solo noche o solo día).
      //  · Si no trae `f.turnos`, conserva la jornada solo cuando el día entero
      //    tuvo horómetro en $0.
      if (op.rellenoAutomaticoDia && ks.length === 1 && ks[0] === 'jornadas') {
        if (op.rellenoPorTurnoSuelto && f.turnos) {
          const t = f.turnos;
          if (!t.horoDiaCubierto && !t.horoNocheCubierto) {
            return { ...f, rellenadoSinSolape: true };
          }
          if (t.horoDiaCubierto && !t.horoNocheCubierto) {
            const mN = r2(t.jornadaSoloNocheMonto ?? 0);
            const hN = r2(t.jornadaSoloNocheHoras ?? 0);
            return {
              ...f,
              montos: { ...f.montos, jornadas: mN },
              cant: f.cant ? { ...f.cant, jornadas: hN } : (hN > 0 ? { jornadas: hN } : f.cant),
              rellenadoSinSolape: mN > 0 || hN > 0,
            };
          }
          if (!t.horoDiaCubierto && t.horoNocheCubierto) {
            const mD = r2(t.jornadaSoloDiaMonto ?? 0);
            const hD = r2(t.jornadaSoloDiaHoras ?? 0);
            return {
              ...f,
              montos: { ...f.montos, jornadas: mD },
              cant: f.cant ? { ...f.cant, jornadas: hD } : (hD > 0 ? { jornadas: hD } : f.cant),
              rellenadoSinSolape: mD > 0 || hD > 0,
            };
          }
        } else if ((f.montos.horometros ?? 0) === 0 && (f.cant?.horometros ?? 0) <= 0) {
          return { ...f, rellenadoSinSolape: true };
        }
      }
      const montos = { ...f.montos };
      const cant = f.cant ? { ...f.cant } : f.cant;
      for (const k of ks) { montos[k] = 0; if (cant) cant[k] = 0; }
      return { ...f, montos, cant };
    });
  return (dias ?? [])
    .map((d) => {
      const jornada = String(d?.jornada ?? '').slice(0, 10);
      const filas = comoElPapel(d?.filas ?? []);
      const t = totalesConsolidado(filas, opDia);
      const ct = costoPorTonelada(filas, opDia, d?.viajes ?? []);
      return {
        jornada,
        diaSemana: diaSemanaConsolidado(jornada),
        maquinas: t.maquinas,
        montos: t.porFuente,
        cant: t.cantPorFuente,
        total: t.total,
        costoMaq: ct.costo,
        horasMaq: ct.horas,
        toneladas: ct.toneladas,
        viajes: ct.viajes,
        sinPeso: ct.sinPeso,
        usdPorTon: ct.usdPorTon,
      };
    })
    .filter((d) => d.jornada && (d.maquinas > 0 || d.viajes > 0))
    .sort((a, b) => a.jornada.localeCompare(b.jornada));
}

/** Hasta cuántos días cabe el gráfico sin volverse una pulpa ilegible (mismo tope del informe operativo). */
export const MAX_DIAS_GRAFICO_CONSOLIDADO = 62;

/**
 * El gráfico del día por día: barras con lo facturado y una línea encima con
 * lo que movió el acarreo (toneladas) — y si en el rango no hubo ni una
 * tonelada, la línea cuenta las máquinas que facturaron. SVG a mano.
 */
export function graficoDiarioConsolidadoSvg(dias: readonly DiaConsolidado[], op: OpcionesConsolidado): string {
  if (!dias.length || dias.length > MAX_DIAS_GRAFICO_CONSOLIDADO) return '';
  // La línea cuenta toneladas cuando hay; si el papel las apagó o no hubo
  // acarreo, cuenta máquinas (nunca se dibuja una línea en cero inventada).
  const conTon = !op.sinToneladasDia && dias.some((d) => d.toneladas > 0);
  const valLinea = (d: DiaConsolidado) => (conTon ? d.toneladas : d.maquinas);
  const rotulo = (d: DiaConsolidado) => (conTon ? `${Math.round(d.toneladas)}t` : `${d.maquinas}`);
  const W = 900, H = 260;
  const m = { izq: 62, der: 16, arr: 26, aba: 34 };
  const aw = W - m.izq - m.der;
  const ah = H - m.arr - m.aba;
  const maxM = Math.max(1, ...dias.map((d) => d.total));
  const maxL = Math.max(1, ...dias.map(valLinea));
  const paso = aw / dias.length;
  const barW = Math.min(26, Math.max(3, paso * 0.5));
  const xDe = (i: number) => m.izq + paso * i + paso / 2;
  const yM = (v: number) => m.arr + ah - (v / maxM) * ah;
  const yL = (v: number) => m.arr + ah - (v / maxL) * ah * 0.9; // la línea no pisa el techo

  const miles = (n: number) => `$${Math.round(n).toLocaleString('es-VE')}`;
  const grid = [0, 0.5, 1].map((p) => {
    const y = m.arr + ah - ah * p;
    return `<line x1="${m.izq}" y1="${y}" x2="${W - m.der}" y2="${y}" stroke="#d8dee9" stroke-width="1"/>`
      + `<text x="${m.izq - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#5b6472">${miles(maxM * p)}</text>`;
  }).join('');

  const barras = dias.map((d, i) =>
    `<rect x="${(xDe(i) - barW / 2).toFixed(1)}" y="${yM(d.total).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, m.arr + ah - yM(d.total)).toFixed(1)}" rx="2" fill="#2E86C1"/>`,
  ).join('');

  const puntosLinea = dias.map((d, i) => `${xDe(i).toFixed(1)},${yL(valLinea(d)).toFixed(1)}`).join(' ');
  // Con muchos días, rotular cada punto se vuelve una nube: se rotula salteado
  // para que nunca haya más de ~15 rótulos (y siempre el último).
  const cada = Math.max(1, Math.ceil(dias.length / 15));
  const puntos = dias.map((d, i) =>
    `<circle cx="${xDe(i).toFixed(1)}" cy="${yL(valLinea(d)).toFixed(1)}" r="2.6" fill="#17202A"/>`
    + (i % cada === 0 || i === dias.length - 1
      ? `<text x="${xDe(i).toFixed(1)}" y="${(yL(valLinea(d)) - 7).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#17202A">${rotulo(d)}</text>`
      : ''),
  ).join('');

  const fechas = dias.map((d, i) => {
    if (i % cada !== 0 && i !== dias.length - 1) return '';
    const [, mm, dd] = d.jornada.split('-');
    return `<text x="${xDe(i).toFixed(1)}" y="${H - 14}" text-anchor="middle" font-size="9" fill="#5b6472">${dd}/${mm}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;background:#fff">`
    + grid + barras
    + `<polyline points="${puntosLinea}" fill="none" stroke="#17202A" stroke-width="2"/>`
    + puntos + fechas
    + `<text x="${m.izq}" y="${H - 2}" font-size="9" fill="#5b6472">■ Barra: lo facturado del día · ● Línea: ${conTon ? 'toneladas del acarreo' : 'máquinas que facturaron'}</text>`
    + '</svg>';
}

/** Días del rango, ambos inclusive (para el promedio por día). */
export function diasDelPeriodo(desde: string, hasta: string): number {
  const a = Date.parse(`${desde}T00:00:00Z`), b = Date.parse(`${hasta}T00:00:00Z`);
  if (!isFinite(a) || !isFinite(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

const pct = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)}%` : '—');
export function pctParticipacion(parte: number, todo: number): string {
  if (!Number.isFinite(parte) || !Number.isFinite(todo) || todo <= 0) return '—';
  const p = ((parte < 0 ? 0 : parte) / todo) * 100;
  return `${p.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}
const varPct = (ahora: number, antes: number) =>
  antes > 0 ? `${ahora >= antes ? '+' : ''}${Math.round(((ahora - antes) / antes) * 100)}%` : ahora > 0 ? 'nuevo' : '—';

/**
 * El resumen ejecutivo, con la MISMA forma del de frentes ({tarjetas, cuadros})
 * para reusar `aplicarEdicionResumen` tal cual (ocultar, renombrar, corregir a
 * mano y tarjetas propias). `filasAnterior` es el período inmediatamente
 * anterior del mismo largo, para la comparación.
 */
export function resumenConsolidado(d: {
  filas: readonly FilaConsolidada[];
  filasAnterior?: readonly FilaConsolidada[] | null;
  desde: string;
  hasta: string;
  /** Los viajes del rango (frente + peso), para el ⚖️ costo por tonelada. */
  viajesTon?: readonly ViajeToneladas[] | null;
  /** 📅 El día por día (si llega): para el 🔁 relleno automático y el cuadro
   *  ⚠️ de huecos de horómetro. Sin esto, los dos se portan como si no
   *  hubiera huecos que avisar (no hay cómo distinguir el día). */
  dias?: readonly DiaCrudoConsolidado[] | null;
  /** 🧰 Cuentas por cobrar tildadas para aplicar en este consolidado (14-dic-2026). */
  cxcSeleccionadas?: readonly CuentaPorCobrarConsolidado[] | null;
}, op: OpcionesConsolidado): ResumenFrentes {
  const t = totalesConsolidado(d.filas, op, d.dias);
  const cxcAj = calcularAjusteCxcConsolidado(d.filas, op, d.cxcSeleccionadas, d.dias);
  const tarjetas: ResumenFrentes['tarjetas'] = [];
  const cuadros: ResumenFrentes['cuadros'] = [];

  if (op.sinPagos) {
    const totH = r2((t.cantPorFuente.jornadas ?? 0) + (t.cantPorFuente.horometros ?? 0));
    tarjetas.push({ k: 'total', titulo: '⏱️ TOTAL HORAS', valor: totH > 0 ? `${totH.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—', nota: `Del ${dmy(d.desde)} al ${dmy(d.hasta)}` });
  } else {
    tarjetas.push({
      k: 'total',
      titulo: '💰 TOTAL GENERAL',
      valor: usd(t.total),
      nota: cxcAj.activas.length > 0
        ? `Subtotal operación · Del ${dmy(d.desde)} al ${dmy(d.hasta)}`
        : `Del ${dmy(d.desde)} al ${dmy(d.hasta)}`,
    });
    if (cxcAj.activas.length > 0) {
      const esDesc = cxcAj.modo === 'descontar';
      tarjetas.push({
        k: 'cxc_servicios',
        titulo: esDesc ? '➖ CUENTAS POR COBRAR (DESCUENTO)' : '➕ CUENTAS POR COBRAR (SERVICIOS)',
        valor: `${esDesc ? '−' : '+'}${usd(cxcAj.totalCxc)}`,
        nota: `${cxcAj.activas.length} cuenta(s) de servicio ${esDesc ? 'descontada(s) del pago' : 'sumada(s) al consolidado'}`,
      });
      tarjetas.push({
        k: 'total_con_cxc',
        titulo: esDesc ? '💰 TOTAL NETO A PAGAR' : '💰 TOTAL CONSOLIDADO + CXC',
        valor: usd(cxcAj.totalFinal),
        nota: `Operación ${usd(t.total)} ${esDesc ? '−' : '+'} CxC ${usd(cxcAj.totalCxc)}`,
      });
    }
  }
  const sinIconosH = !!op.unificarHorasSinIconos;
  const etiquetaMontoFuente = (k: FuenteKey, monto: number): string =>
    sinIconosH && esFuenteHora(k)
      ? `${FUENTES_META[k].label.toLowerCase()} ${usd(monto)}`
      : `${FUENTES_META[k].icon} ${usd(monto)}`;

  if (op.tarjetasFuente) {
    const totHorasFuentes = r2((t.cantPorFuente.jornadas ?? 0) + (t.cantPorFuente.horometros ?? 0));
    if (op.columnasPorGrupo || sinIconosH) {
      // 🏗️🚛 Una tarjeta por COLUMNA del papel (Maquinaria y Acarreo), no por fuente.
      for (const c of columnasPapel(op)) {
        const v = montoColumna(c, t.porFuente);
        const respaldo = op.sinCantidades ? '' : cantColumna(c, t.cantPorFuente, op);
        const ref = notaRefColumna(c, t.porFuente, op);
        if (op.sinPagos) {
          const hCol = c.k === 'maquinaria' ? totHorasFuentes : 0;
          const partH = !c.ref && hCol > 0 && totHorasFuentes > 0 ? `Participación: ${pctParticipacion(hCol, totHorasFuentes)}` : '';
          tarjetas.push({
            k: `grupo_${c.k}`,
            titulo: c.titulo,
            valor: respaldo || '—',
            nota: ref ? 'referencia · no suma' : partH,
          });
        } else {
          tarjetas.push({
            k: `grupo_${c.k}`,
            titulo: c.titulo,
            valor: usd(v),
            nota: `${c.ref ? 'referencia · no suma' : `Participación: ${pctParticipacion(v, t.total)} del total`}${respaldo ? ` · ${respaldo}` : ''}${ref ? ` · ${ref}` : ''}`,
          });
        }
      }
    } else {
      for (const k of fuentesVisibles(op)) {
        const suma = op.fuentes[k] === 'suma';
        const respaldo = op.sinCantidades ? '' : cantTexto(k, t.cantPorFuente[k]);
        if (op.sinPagos) {
          const esHoraF = k === 'jornadas' || k === 'horometros';
          const partH = suma && esHoraF && totHorasFuentes > 0 ? `Participación: ${pctParticipacion(t.cantPorFuente[k] ?? 0, totHorasFuentes)}` : '';
          tarjetas.push({
            k: `fuente_${k}`,
            titulo: `${FUENTES_META[k].icon} ${FUENTES_META[k].label}`,
            valor: respaldo || '—',
            nota: suma ? partH : 'referencia · no suma',
          });
        } else {
          tarjetas.push({
            k: `fuente_${k}`,
            titulo: `${FUENTES_META[k].icon} ${FUENTES_META[k].label}`,
            valor: usd(t.porFuente[k]),
            nota: `${suma ? `Participación: ${pctParticipacion(t.porFuente[k], t.total)} del total` : 'referencia · no suma'}${respaldo ? ` · ${respaldo}` : ''}`,
          });
        }
      }
    }
  }
  tarjetas.push({ k: 'maquinas', titulo: '🚜 Máquinas', valor: String(t.maquinas), nota: op.sinEmpresas ? undefined : `${t.empresas} empresa(s)` });
  if (op.promedioDia && !op.sinPagos) {
    const dias = diasDelPeriodo(d.desde, d.hasta);
    tarjetas.push({ k: 'promedio_dia', titulo: '📅 Promedio por día', valor: dias > 0 ? usd(t.total / dias) : '—', nota: dias > 0 ? `${dias} día(s)` : undefined });
  }
  // ⚖️🕐 Lo que el jefe calcula a mano todos los días (21-oct-2026, a pedido):
  // cuánto le cuesta la MAQUINARIA por cada tonelada que mueve el acarreo, y a
  // cuánto le está saliendo la hora facturada en promedio. Redactado completo en
  // la nota, como el informe operativo: la cifra sin su cuento no le sirve.
  if (!op.sinPagos && (op.costoTonelada || op.horaPromedio || op.costoTonAcarreoTotal)) {
    const ct = costoPorTonelada(d.filas, op, d.viajesTon ?? [], d.dias);
    // Filtros que cortan el COSTO pero no las toneladas: hay que decirlo.
    const filtroSoloCosto = (op.soloMaquinas ?? []).length > 0 || (op.soloEmpresas ?? []).length > 0 || (op.soloCategorias ?? []).length > 0;
    if (op.costoTonelada) {
      tarjetas.push({
        k: 'costo_ton',
        titulo: '⚖️ Costo maquinaria por tonelada',
        valor: ct.usdPorTon != null ? `${usd(ct.usdPorTon)} /t` : '—',
        nota: `${usd(ct.costo)} de maquinaria (por máquina: horómetro si lo hay, si no jornada — nunca la suma) ÷ ${tons(ct.toneladas)} movidas por el acarreo en ${ct.viajes} viaje(s)${ct.sinPeso > 0 ? ` (${ct.sinPeso} sin pesar, suman 0 t)` : ''}${ct.camionesJornada > 0 ? ` · ${ct.camionesJornada} camión(es) a jornada (${usd(ct.acarreoJornada)}) van del lado del ACARREO, no de la maquinaria` : ''}${ct.usdPorTon == null ? ' · sin toneladas en el rango: no hay división' : ''}${filtroSoloCosto ? ' · ⚠️ papel filtrado: el costo es solo de lo elegido; las toneladas son de todos los viajes del rango (solo el filtro de frentes las corta)' : ''}`,
      });
      if (!op.sinCostoOperativoTon) {
        const soloMaqOp = !!op.costoOperativoTonSoloMaquinaria;
        const baseOpReal = soloMaqOp ? ct.costo : t.total;
        const costoOpRealTon = ct.toneladas > 0 ? r2(baseOpReal / ct.toneladas) : null;
        tarjetas.push({
          k: 'costo_operativo_ton',
          titulo: soloMaqOp ? '⚖️ Costo operativo por tonelada (solo maquinaria)' : '⚖️ Costo operativo real por tonelada',
          valor: costoOpRealTon != null ? `${usd(costoOpRealTon)} /t` : '—',
          nota: `${usd(baseOpReal)} ${soloMaqOp ? 'costo operativo solo maquinaria (sin prorratear acarreo de camiones)' : 'costo operativo total equipos (maquinaria + acarreo)'} ÷ ${tons(ct.toneladas)} movidas en ${ct.viajes} viaje(s)${ct.sinPeso > 0 ? ` (${ct.sinPeso} sin pesar, suman 0 t)` : ''}${costoOpRealTon == null ? ' · sin toneladas en el rango: no hay división' : ''}${filtroSoloCosto ? ' · ⚠️ papel filtrado: el costo es solo de lo elegido; las toneladas son de todos los viajes del rango (solo el filtro de frentes las corta)' : ''}`,
        });
      }
      // El cuadro por frente lleva SOLO los frentes donde la división existe
      // (hay toneladas); los cojos se dicen aparte para no imprimir un «$0,00»
      // al lado de un «no divide» que lo contradiga.
      const divisibles = ct.porFrente.filter((x) => x.usdPorTon != null);
      // La cola «fuera del cuadro: …» es parte del DESGLOSE: apagado, no sale.
      const cojos = op.desgloseAutomatico
        ? ct.porFrente.filter((x) => x.usdPorTon == null && x.costo > 0).map((x) => `${x.frente} (${usd(x.costo)} sin toneladas)`)
        : [];
      if (divisibles.length >= 1 && ct.porFrente.length >= 2) {
        cuadros.push({
          k: 'ton_frente',
          titulo: `⚖️ Costo por tonelada, frente por frente${cojos.length ? ` · fuera del cuadro: ${cojos.join(' · ')}` : ''}`,
          filas: divisibles.map((x) => ({
            clave: `${x.frente} — ${usd(x.costo)} de maquinaria ÷ ${tons(x.toneladas)}`,
            n: x.usdPorTon as number,
          })),
        });
      }
    }
    // ⚖️ COSTO POR TONELADA SOBRE TODO EL ACARREO (22-oct-2026, a pedido: «un
    //    cuadro abajo de ese que, en vez de darme el desglose con el cálculo por
    //    lo que acarreó cada frente, en base a la sumatoria de lo acarreado en
    //    todo el rango haga las cuentas: la maquinaria entre el acarreo total»).
    //    Cada frente pone SU maquinaria y la divide entre las toneladas de TODO
    //    el rango; los renglones suman el costo por tonelada global (la fila
    //    TOTAL, que es la misma cifra de la tarjeta ⚖️). Aquí sí entra el frente
    //    con maquinaria y sin toneladas propias: el divisor es el de todos.
    if (op.costoTonAcarreoTotal && ct.toneladas > 0) {
      const conCosto = ct.porFrente.filter((x) => x.costo !== 0);
      if (conCosto.length >= 1) {
        cuadros.push({
          k: 'ton_acarreo_total',
          titulo: `⚖️ Costo por tonelada sobre todo el acarreo del rango (${tons(ct.toneladas)})`,
          filas: [
            ...conCosto.map((x) => ({
              clave: `${x.frente} — ${usd(x.costo)} de maquinaria ÷ ${tons(ct.toneladas)}`,
              n: r2(x.costo / ct.toneladas),
            })),
            {
              clave: `TOTAL — ${usd(ct.costo)} de maquinaria ÷ ${tons(ct.toneladas)}`,
              n: ct.usdPorTon as number,
            },
          ],
        });
      }
    }
    if (op.horaPromedio) {
      tarjetas.push({
        k: 'hora_prom',
        titulo: sinIconosH ? 'Hora promedio de maquinaria' : '🕐 Hora promedio de maquinaria',
        valor: ct.usdPorHora != null ? `${usd(ct.usdPorHora)} /h` : '—',
        nota: `${ct.horas.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h facturadas de maquinaria (por máquina: horómetro si lo hay, si no jornada) por ${usd(ct.costo)}${ct.usdPorHora == null ? ' · sin horas en el rango' : ''}`,
      });
    }
  }
  if (op.comparacion && d.filasAnterior) {
    // 🔁 Sin día por día del período ANTERIOR (la pantalla solo carga el del
    // rango actual): la comparación sigue con la regla de siempre (toda la
    // jornada, no por día) — no hay cómo distinguir sus huecos.
    const ant = totalesConsolidado(d.filasAnterior, op);
    const detalle = op.columnasPorGrupo || sinIconosH
      ? columnasPapel(op).filter((c) => !c.ref).map((c) => `${c.icon} ${varPct(montoColumna(c, t.porFuente), montoColumna(c, ant.porFuente))}`).join(' · ')
      : fuentesQueSuman(op).map((k) => `${FUENTES_META[k].icon} ${varPct(t.porFuente[k], ant.porFuente[k])}`).join(' · ');
    tarjetas.push({ k: 'comparacion', titulo: '📊 vs período anterior', valor: varPct(t.total, ant.total), nota: `antes ${usd(ant.total)}${detalle ? ` · ${detalle}` : ''}` });
  }

  if (op.cuadroResumenFrentes) {
    const rf = resumenPorFrenteConsolidado(d, op);
    if (rf.filas.length > 0) {
      cuadros.unshift({
        k: 'por_frente',
        titulo: '⛏️ Resumen por frente de trabajo',
        filas: rf.filas.map((f) => ({
          clave: `${f.frente} (${f.maquinas})`,
          n: op.sinPagos ? f.horas : f.monto,
        })),
      });
    }
  }

  if (op.cuadroEmpresas && !op.sinEmpresas) {
    const empsBase = porEmpresaConsolidado(d.filas, op, d.dias);
    const tieneExtrasCxc = !op.sinPagos && Array.from(cxcAj.porEmpresa.keys()).some(
      (k) => !empsBase.some((e) => norm(e.empresa) === k),
    );
    const filasCuadroEmp = empsBase.map((e) => ({ clave: `${e.empresa} (${e.maquinas})`, n: e.total }));
    if (tieneExtrasCxc) {
      for (const g of cxcAj.porEmpresa.values()) {
        if (!empsBase.some((e) => norm(e.empresa) === g.claveEmpresa)) {
          filasCuadroEmp.push({ clave: `${g.empresa} (0)`, n: 0 });
        }
      }
    }
    cuadros.push({
      k: 'por_empresa',
      titulo: '🏢 Cuánto se le paga a cada empresa',
      filas: filasCuadroEmp,
    });
  }
  // 🏗️🚛 Con columnas agrupadas (o horas unificadas sin íconos), el top 5 dice el GRUPO (no la fuente suelta).
  const etiquetaPrincipal = (k: FuenteKey): string => {
    const g = (op.columnasPorGrupo || (sinIconosH && esFuenteHora(k)))
      ? GRUPOS_ORDEN.find((x) => GRUPOS_META[x].fuentes.includes(k))
      : undefined;
    return g ? `${GRUPOS_META[g].icon} ${GRUPOS_META[g].label.toLowerCase()}` : `${FUENTES_META[k].icon} ${FUENTES_META[k].label.toLowerCase()}`;
  };
  if (op.top5) {
    if (op.sinPagos) {
      const topH = filasElegidas(d.filas, op, d.dias)
    .filter((f) => !op.incluirResumenToneladas || !esFilaCamionAcarreo(f))
        .map((f) => ({ fila: f, horas: r2((f.cant?.jornadas ?? 0) + (f.cant?.horometros ?? 0)) }))
        .filter((x) => x.horas > 0)
        .sort((a, b) => b.horas - a.horas)
        .slice(0, 5);
      cuadros.push({
        k: 'top5',
        titulo: '🏆 Las 5 máquinas con más horas trabajadas',
        filas: topH.map((x) => ({
          clave: `${x.fila.code}${x.fila.placa ? ` · ${x.fila.placa}` : ''}`,
          n: x.horas,
        })),
      });
    } else {
      cuadros.push({
        k: 'top5',
        titulo: '🏆 Las 5 máquinas más costosas',
        filas: topMaquinas(
          op.incluirResumenToneladas ? d.filas.filter((f) => !esFilaCamionAcarreo(f)) : d.filas,
          op,
          5,
          d.dias,
        ).map((x) => ({
          clave: `${x.fila.code}${x.fila.placa ? ` · ${x.fila.placa}` : ''}${x.principal ? ` (${etiquetaPrincipal(x.principal)})` : ''} — ${pct(x.total, t.total)} del total`,
          n: x.total,
        })),
      });
    }
  }
  // 🤖 Lo que la selección automática DESCARTÓ (la jornada de las máquinas donde
  // mandó el horómetro): el papel factura distinto de los controles de origen,
  // así que tiene que decir exactamente dónde y cuánto — no inventa ni esconde.
  if (op.seleccionAutomatica && op.desgloseAutomatico) {
    // ⚖️ Los camiones donde mandó el peso: qué se facturó y qué quedó fuera.
    const porPeso = filasElegidas(d.filas, op, d.dias).filter((f) => (!op.incluirResumenToneladas || !esFilaCamionAcarreo(f)) && f.descartadoPorPeso && Object.values(f.descartadoPorPeso).some((v) => (v ?? 0) !== 0));
    if (porPeso.length > 0) {
      cuadros.push({
        k: 'auto_peso',
        titulo: `⚖️ Mandó el peso (${porPeso.length}): el camión facturó por romana y el resto no se sumó`,
        filas: porPeso.map((f) => {
          const partes = FUENTES_ORDEN.filter((k) => (f.descartadoPorPeso?.[k] ?? 0) !== 0)
            .map((k) => etiquetaMontoFuente(k, f.descartadoPorPeso?.[k] ?? 0));
          const total = r2(FUENTES_ORDEN.reduce((a, k) => a + (f.descartadoPorPeso?.[k] ?? 0), 0));
          return {
            clave: `${f.code}${f.placa ? ` · ${f.placa}` : ''} — se facturó ⚖️ ${usd(f.montos.peso ?? 0)}; descartado: ${partes.join(' + ')}`,
            n: total,
          };
        }),
      });
    }
    // 🕐 Los camiones con peso que se eligieron POR JORNADA (22-oct-2026).
    const porJornada = filasElegidas(d.filas, op, d.dias).filter((f) => (!op.incluirResumenToneladas || !esFilaCamionAcarreo(f)) && f.descartadoPorJornada && Object.values(f.descartadoPorJornada).some((v) => (v ?? 0) !== 0));
    if (porJornada.length > 0) {
      cuadros.push({
        k: 'auto_jornada_camion',
        titulo: `${sinIconosH ? '' : '🕐 '}Por jornada (${porJornada.length}): el camión se facturó por su jornada y su peso no se sumó`,
        filas: porJornada.map((f) => {
          const partes = FUENTES_ORDEN.filter((k) => (f.descartadoPorJornada?.[k] ?? 0) !== 0)
            .map((k) => etiquetaMontoFuente(k, f.descartadoPorJornada?.[k] ?? 0));
          const total = r2(FUENTES_ORDEN.reduce((a, k) => a + (f.descartadoPorJornada?.[k] ?? 0), 0));
          const fact = totalFila(f, op);
          return {
            clave: `${f.code}${f.placa ? ` · ${f.placa}` : ''} — ${fact !== 0 ? `se facturó ${usd(fact)} por jornada` : 'sin jornada en el rango: queda en $0,00'}; descartado: ${partes.join(' + ')}`,
            n: total,
          };
        }),
      });
    }
    const descartadas = filasElegidas(d.filas, op, d.dias).filter((f) => (f.jornadaDescartada ?? 0) !== 0);
    if (descartadas.length > 0) {
      cuadros.push({
        k: 'auto_horometro',
        titulo: `🤖 Mandó el horómetro (${descartadas.length}): la jornada no se sumó`,
        filas: descartadas.map((f) => ({
          clave: `${f.code}${f.placa ? ` · ${f.placa}` : ''} — se facturó ${sinIconosH ? '' : '⚙️ '}${usd(f.montos.horometros ?? 0)}; su jornada descartada:`,
          n: f.jornadaDescartada as number,
        })),
      });
    }
  }
  // ⚠️🔁 LOS DÍAS SIN HORÓMETRO QUE LA JORNADA SÍ CUBRIRÍA (22-oct-2026, a
  // pedido: «ese cambio tiene sentido y debería ser así, correcto?»). Un
  // toggle APARTE del 🧾 desglose de arriba (ese es solo del horómetro vs
  // jornada POR MÁQUINA; esto es el hueco POR DÍA, pase lo que pase con el
  // relleno automático). Con el relleno apagado, avisa (⚠️) para corregirlo a
  // mano con 🔁 Cambio de horómetro; con el relleno prendido, confirma (✅) lo
  // que YA se rellenó solo — nunca los dos a la vez en el mismo papel.
  if (op.avisoHuecosHorometro && op.seleccionAutomatica && d.dias?.length) {
    const huecos = huecosHorometro(filasElegidas(d.filas, op, d.dias), op, d.dias);
    if (huecos.length > 0) {
      cuadros.push({
        k: 'huecos_horometro',
        titulo: op.rellenoAutomaticoDia
          ? `✅ Días sin horómetro, rellenados con su jornada (${huecos.length})`
          : `⚠️ Días sin horómetro que la jornada sí cubriría (${huecos.length}) — revisa con 🔁 Cambio de horómetro`,
        filas: huecos.map((h) => {
          const etqTurno = h.turno === 'day' ? '☀️ Turno día' : h.turno === 'night' ? '🌙 Turno noche' : '';
          const detalleExtra = [etqTurno, h.motivo].filter(Boolean).join(' · ');
          const sufijoDetalle = detalleExtra ? ` (${detalleExtra})` : '';
          const accionTxt = op.rellenoAutomaticoDia
            ? (h.turno ? ': se le sumó la jornada de ese turno' : ': se le sumó su jornada')
            : (h.turno ? ': sin horómetro en ese turno; su jornada no se sumó' : ': sin horómetro ese día; su jornada no se sumó');
          return {
            clave: `${h.code}${h.placa ? ` · ${h.placa}` : ''} — ${dmy(h.jornada)}${sufijoDetalle}${accionTxt}`,
            n: h.monto,
          };
        }),
      });
    }
  }
  if (op.solapes) {
    const s = solapesConsolidado(d.filas, op, d.dias);
    cuadros.push({
      k: 'solapes',
      titulo: `⚠️ Cobran por dos fuentes a la vez (${s.length})`,
      // Con el DESGLOSE de cuánto cobra por cada fuente: así el jefe decide sin buscar.
      filas: s.map((x) => ({
        clave: `${x.fila.code}${x.fila.placa ? ` · ${x.fila.placa}` : ''} — ${x.fuentes.map((k) => etiquetaMontoFuente(k, x.fila.montos[k] ?? 0)).join(' + ')}`,
        n: x.monto,
      })),
    });
  }
  return { tarjetas, cuadros };
}

export const CSS_CONSOLIDADO = `
  .cj .tjs{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}
  .cj .tj{flex:1 1 150px;border:1px solid #D4DCE5;border-top:3px solid #1E3A5F;border-radius:4px;padding:9px 8px;background:#FAFBFD}
  .cj .tj .v{font-size:17px;font-weight:800;color:#1E3A5F;line-height:1.1}
  .cj .tj .t{margin-top:4px;font-size:8.5px;font-weight:700;color:#68757F;letter-spacing:.3px;text-transform:uppercase}
  .cj .tj .n{margin-top:2px;font-size:8.5px;color:#6B7280}
  .cj h2{font-size:14px;color:#16324F;margin:14px 0 4px;border-bottom:2px solid #16324F;padding-bottom:2px}
  .cj h3{font-size:13px;color:#16324F;margin:12px 0 4px}
  .cj .q{font-size:8px;color:#6B7280;font-weight:400}
  .cj .q-bold{font-size:10px;font-weight:700;color:#1E3A5F}
  .cj tr.sub .q{color:#5b6773}
  .cj tr.sub .q-bold{color:#1E3A5F}
  .cj tr.tot .q{color:#cfd8e3}
  .cj tr.tot .q-bold{color:#fff}
  .cj table{width:100%;border-collapse:collapse;font-size:10px;margin-bottom:6px}
  .cj th,.cj td{border:1px solid #c9d2dc;padding:4px 6px;text-align:left}
  .cj th{background:#16324F;color:#fff;font-size:8.5px;letter-spacing:.3px}
  .cj .r{text-align:right}
  .cj td.c{text-align:center}
  .cj .marco{border:1px solid #c9d2dc;border-radius:6px;padding:8px;margin:4px 0 10px}
  .cj tr.tot td{background:#16324F;color:#fff;font-weight:800}
  .cj tr.sub td{background:#E8EEF5;font-weight:800}
  .cj td.ref{color:#8a8f98;font-style:italic}
  .cj td.warn{color:#9A3412;font-weight:700}
  .cj .nota{font-size:9.5px;color:#555;margin:4px 0 8px}
  .cj tr.cxc-row td{background:#FFFBEB;color:#78350F}
  .cj tr.cxc-neto td{background:#0F2942;color:#fff;font-weight:800}
  .cj .costo-box-wrap{margin:10px 0 12px;break-inside:avoid;page-break-inside:avoid}
  .cj .costo-box{width:100%;border-collapse:collapse;font-size:10px;margin:0}
  .cj .costo-box th,.cj .costo-box td{border:1px solid #c9d2dc;padding:4px 6px}
  .cj .costo-box thead th{background:#16324F;color:#fff;font-size:8.5px;letter-spacing:.3px}
  .cj .costo-box tr.cb-sub td{background:#E8EEF5;color:#16324F;font-weight:800}
  .cj .costo-box tr.cb-tot td{background:#16324F;color:#fff;font-weight:800}
  .cj .costo-box tr.cb-ton td{background:#FAFBFD;color:#16324F;font-weight:800}
  .cj .costo-box-nota{font-size:8.5px;color:#6B7280;margin-top:3px}
`;

/**
 * Calcula las Cuentas por Cobrar tildadas que aplican al Consolidado (respetando
 * `soloEmpresas` si está activo y `sinPagos`) y su impacto `+` o `−` por empresa y global.
 */
export function calcularAjusteCxcConsolidado(
  filas: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  cxcSeleccionadas?: readonly CuentaPorCobrarConsolidado[] | null,
  dias?: readonly DiaCrudoConsolidado[] | null,
): AjusteCxcConsolidado {
  const modo: ModoCxcConsolidado = op.modoCxc === 'descontar' ? 'descontar' : 'sumar';
  const signo: 1 | -1 = modo === 'descontar' ? -1 : 1;
  const totalOperacion = totalesConsolidado(filas, op, dias).total;
  const porEmpresa = new Map<string, ResumenCxcEmpresaConsolidado>();
  if (op.sinPagos || !cxcSeleccionadas?.length) {
    return {
      modo,
      signo,
      activas: [],
      porEmpresa,
      totalOperacion,
      totalCxc: 0,
      deltaTotal: 0,
      totalFinal: totalOperacion,
    };
  }
  const soloEmps = new Set((op.soloEmpresas ?? []).map((e) => norm(e)).filter(Boolean));
  const activas: CuentaPorCobrarConsolidado[] = [];
  const vistos = new Set<string>();
  for (const raw of cxcSeleccionadas) {
    if (!raw?.cuentaId || vistos.has(raw.cuentaId)) continue;
    const saldo = r2(Number(raw.saldo) || 0);
    if (!(saldo > 0)) continue;
    const empNom = String(raw.empresa ?? '').trim() || 'Sin empresa';
    const kEmp = norm(empNom);
    if (soloEmps.size > 0 && !soloEmps.has(kEmp)) continue;
    vistos.add(raw.cuentaId);
    const item: CuentaPorCobrarConsolidado = {
      ...raw,
      empresa: empNom,
      montoOriginal: r2(Number(raw.montoOriginal) || saldo),
      abonado: r2(Number(raw.abonado) || 0),
      saldo,
    };
    activas.push(item);
    const g = porEmpresa.get(kEmp) ?? {
      claveEmpresa: kEmp,
      empresa: empNom,
      cuentas: [],
      totalCxc: 0,
    };
    g.cuentas.push(item);
    g.totalCxc = r2(g.totalCxc + saldo);
    porEmpresa.set(kEmp, g);
  }
  const totalCxc = r2(activas.reduce((s, x) => s + x.saldo, 0));
  const deltaTotal = r2(signo * totalCxc);
  const totalFinal = r2(totalOperacion + deltaTotal);
  return {
    modo,
    signo,
    activas,
    porEmpresa,
    totalOperacion,
    totalCxc,
    deltaTotal,
    totalFinal,
  };
}

/** El cuerpo del PDF (sin membrete). */
export type ResumenToneladasSinCamiones = {
  material: TipoMaterialConsolidado;
  totalToneladas: number;
  porEmpresa: { empresa: string; toneladas: number }[];
  porMaterial: { material: string; toneladas: number }[];
  viajesPesados: number;
  error?: string | null;
};

export type ViajeResumenTonSinCamiones = {
  machinery_id?: string | null;
  peso_neto_kg?: number | null;
  material_nombre?: string | null;
  tipo_viaje_nombre?: string | null;
  proyecto_operacion?: string | null;
  formato_id?: string | null;
  formato_nombre?: string | null;
  sentido?: string | null;
  frente_nombre?: string | null;
  round_date?: string | null;
  registered_at?: string | null;
  placa_snap?: string | null;
  empresa_snap?: string | null;
};

/**
 * Calcula el bloque «Resumen de toneladas (sin camiones)» del Reporte Consolidado
 * respetando TODOS los filtros activos: rango de jornada (7am–7am Caracas),
 * material (Escombros / Triturado / Ambos con respaldo en `proyecto_operacion`
 * para que Miyamoto nunca se cuele en Escombros), operación, formato de ticket,
 * sentido, frente de trabajo (`soloFrentes` vía `idxFrentes`) y empresa (`soloEmpresas`).
 */
export function resumenToneladasSinCamionesConsolidado(
  viajes: readonly ViajeResumenTonSinCamiones[] | null | undefined,
  maquinasPorId: Map<string, { empresa?: string | null; placa?: string | null }> | null | undefined,
  op: {
    desde: string;
    hasta: string;
    tipoMaterial?: TipoMaterialConsolidado;
    soloEmpresas?: readonly string[];
    soloFrentes?: readonly string[];
    excluirFrentesAcarreo?: readonly string[];
    soloOperacionesViaje?: readonly string[];
    soloFormatosTicket?: readonly string[];
    soloSentidosViaje?: readonly string[];
    idxFrentes?: IndiceFrentes | null;
  },
): ResumenToneladasSinCamiones {
  const mat: TipoMaterialConsolidado = op.tipoMaterial ?? 'ambos';
  const claveF = (nombre: unknown) => {
    const clean = String(nombre ?? '').trim() || SIN_FRENTE;
    return op.idxFrentes ? op.idxFrentes.clave(clean) : norm(clean);
  };
  const soloFrentesClaves = new Set(
    (op.soloFrentes ?? []).map((f) => claveF(f)).filter(Boolean),
  );
  const excluirFrentesClaves = new Set(
    (op.excluirFrentesAcarreo ?? []).map((f) => claveF(f)).filter(Boolean),
  );
  const soloEmpresasClaves = new Set(
    (op.soloEmpresas ?? []).map((e) => norm(String(e ?? ''))).filter(Boolean),
  );
  const idPorPlaca = new Map<string, string>();
  if (maquinasPorId) {
    for (const [id, m] of maquinasPorId.entries()) {
      const p = String(m?.placa ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (p) idPorPlaca.set(p, id);
    }
  }
  const fechaJornada = (v: ViajeResumenTonSinCamiones): string => {
    if (v.round_date) return String(v.round_date).slice(0, 10);
    if (v.registered_at) {
      const ms = Date.parse(v.registered_at);
      if (Number.isFinite(ms)) return new Date(ms - 11 * 3600000).toISOString().slice(0, 10);
    }
    return '';
  };

  const porEmpresaMap = new Map<string, { label: string; ton: number }>();
  const porMaterialMap = new Map<string, number>();
  let totalToneladas = 0;
  let viajesPesados = 0;

  for (const v of viajes ?? []) {
    const kg = Number(v.peso_neto_kg);
    if (!Number.isFinite(kg) || kg <= 0) continue;
    const fecha = fechaJornada(v);
    if (!fecha || fecha < op.desde || fecha > op.hasta) continue;
    if (!pasaFiltroAcarreoViaje(v, {
      tipoMaterial: mat,
      soloOperacionesViaje: op.soloOperacionesViaje,
      soloFormatosTicket: op.soloFormatosTicket,
      soloSentidosViaje: op.soloSentidosViaje,
    })) continue;

    if (soloFrentesClaves.size > 0) {
      const fk = claveF(v.frente_nombre);
      if (!soloFrentesClaves.has(fk)) continue;
    }
    if (excluirFrentesClaves.size > 0) {
      const fk = claveF(v.frente_nombre);
      if (excluirFrentesClaves.has(fk)) continue;
    }

    const placaNorm = String(v.placa_snap ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const machId = v.machinery_id || (placaNorm ? idPorPlaca.get(placaNorm) || null : null);
    const empLabel = String((machId ? maquinasPorId?.get(machId)?.empresa : null) ?? v.empresa_snap ?? '').trim() || 'Sin empresa';
    const empKey = norm(empLabel);
    if (soloEmpresasClaves.size > 0 && !soloEmpresasClaves.has(empKey)) continue;

    const ton = kg / 1000;
    const prevEmp = porEmpresaMap.get(empKey);
    porEmpresaMap.set(empKey, {
      label: prevEmp?.label ?? empLabel,
      ton: (prevEmp?.ton ?? 0) + ton,
    });
    const matLabel = clasificarMaterialViaje(v) === 'triturado' ? 'Material Triturado' : 'Escombros';
    porMaterialMap.set(matLabel, (porMaterialMap.get(matLabel) ?? 0) + ton);
    totalToneladas += ton;
    viajesPesados += 1;
  }

  const porEmpresa = Array.from(porEmpresaMap.values())
    .map((x) => ({ empresa: x.label, toneladas: r2(x.ton) }))
    .sort((a, b) => b.toneladas - a.toneladas || cmpTx(a.empresa, b.empresa));
  const porMaterial = Array.from(porMaterialMap.entries())
    .map(([material, ton]) => ({ material, toneladas: r2(ton) }))
    .sort((a, b) => b.toneladas - a.toneladas || cmpTx(a.material, b.material));

  return {
    material: mat,
    totalToneladas: r2(totalToneladas),
    porEmpresa,
    porMaterial,
    viajesPesados,
    error: null,
  };
}

export type CuadroCostoResumenConsolidado = {
  tituloEmpresa: string;
  costoMaquinaria: number;
  pctMaquinaria: string;
  ratioMaquinaria: number | null;
  costoAcarreo: number;
  pctAcarreo: string;
  ratioAcarreo: number | null;
  totalPagar: number;
  pctTotal: string;
  toneladas: number;
  costoPorTon: number | null;
};

/**
 * 💵 Cuadro resumen compacto de 4 filas (COSTO · Empresa · Costo Operativo Maquinaria % ·
 * Costo acarreo % · Total a Pagar · costo $/ton) compartido por el PDF y el Excel oficial.
 * Respeta todos los filtros activos, la selección automática, `sinEmpresas` y el
 * divisor de toneladas efectivas del rango.
 */
export function calcularCuadroCostoResumen(
  d: {
    filas: readonly FilaConsolidada[];
    viajesTon?: readonly ViajeToneladas[] | null;
    dias?: readonly DiaCrudoConsolidado[] | null;
    resumenToneladas?: ResumenToneladasSinCamiones | null;
  },
  op: OpcionesConsolidado,
): CuadroCostoResumenConsolidado {
  const t = totalesConsolidado(d.filas, op, d.dias);
  const elegidas = filasElegidas(d.filas, op, d.dias);
  const costoMaquinaria = r2(
    (op.fuentes.jornadas === 'suma' ? (t.porFuente.jornadas ?? 0) : 0)
    + (op.fuentes.horometros === 'suma' ? (t.porFuente.horometros ?? 0) : 0),
  );
  const costoAcarreo = r2(
    (op.fuentes.viajes === 'suma' ? (t.porFuente.viajes ?? 0) : 0)
    + (op.fuentes.peso === 'suma' ? (t.porFuente.peso ?? 0) : 0),
  );
  const totalPagar = r2(costoMaquinaria + costoAcarreo);
  const ratioMaquinaria = totalPagar > 0 ? costoMaquinaria / totalPagar : null;
  const ratioAcarreo = totalPagar > 0 ? costoAcarreo / totalPagar : null;
  const pctMaquinaria = pctParticipacion(costoMaquinaria, totalPagar);
  const pctAcarreo = pctParticipacion(costoAcarreo, totalPagar);
  const pctTotal = totalPagar > 0 ? '100,00%' : '—';

  const ct = costoPorTonelada(d.filas, op, d.viajesTon ?? [], d.dias);
  let toneladas = 0;
  if (ct.toneladas > 0) {
    toneladas = ct.toneladas;
  } else if (op.incluirResumenToneladas && (d.resumenToneladas?.totalToneladas ?? 0) > 0) {
    toneladas = r2(d.resumenToneladas!.totalToneladas);
  } else if (op.fuentes.peso !== 'oculta' && (t.cantPorFuente.peso ?? 0) > 0) {
    toneladas = r2((t.cantPorFuente.peso ?? 0) / 1000);
  }
  const costoPorTon = toneladas > 0 ? r2(totalPagar / toneladas) : null;

  let tituloEmpresa = 'RESUMEN DE COSTO';
  if (!op.sinEmpresas) {
    const soloEmps = (op.soloEmpresas ?? []).map((e) => e.trim()).filter(Boolean);
    if (soloEmps.length === 1) {
      tituloEmpresa = soloEmps[0].toUpperCase();
    } else if (soloEmps.length > 1) {
      tituloEmpresa = `CONSOLIDADO GENERAL (${soloEmps.length} EMPRESAS)`;
    } else {
      const empresasUnicas = new Map<string, string>();
      for (const f of elegidas) {
        const nom = String(f.empresa ?? '').trim();
        if (nom && !empresasUnicas.has(norm(nom))) empresasUnicas.set(norm(nom), nom);
      }
      if (empresasUnicas.size === 1) {
        tituloEmpresa = Array.from(empresasUnicas.values())[0].toUpperCase();
      } else {
        tituloEmpresa = 'CONSOLIDADO GENERAL';
      }
    }
  }

  return {
    tituloEmpresa,
    costoMaquinaria,
    pctMaquinaria,
    ratioMaquinaria,
    costoAcarreo,
    pctAcarreo,
    ratioAcarreo,
    totalPagar,
    pctTotal,
    toneladas,
    costoPorTon,
  };
}

export function cuerpoConsolidado(d: {
  filas: readonly FilaConsolidada[];
  filasAnterior?: readonly FilaConsolidada[] | null;
  desde: string;
  hasta: string;
  /** Los viajes del rango (frente + peso) para el ⚖️ costo por tonelada; llega
   *  tal cual a resumenConsolidado. Sin ellos la tarjeta dice «—». */
  viajesTon?: readonly ViajeToneladas[] | null;
  /** 📅 El día por día, ya armado por la pantalla con los mismos motores
   *  (rango de un solo día). Sin esto, la sección simplemente no sale. */
  dias?: readonly DiaCrudoConsolidado[] | null;
  /** 🧰 Cuentas por cobrar de servicios tildadas para incluir en el Consolidado (14-dic-2026). */
  cxcSeleccionadas?: readonly CuentaPorCobrarConsolidado[] | null;
  /** 🪨 Resumen opcional de toneladas sin listar camiones (21-dic-2026). */
  resumenToneladas?: ResumenToneladasSinCamiones | null;
}, op: OpcionesConsolidado, edicion?: EdicionResumen): string {
  const elegidasConCamiones = filasElegidas(d.filas, op, d.dias);
  const elegidas = op.incluirResumenToneladas
    ? elegidasConCamiones.filter((f) => !esFilaCamionAcarreo(f))
    : elegidasConCamiones;
  const cxcAj = calcularAjusteCxcConsolidado(d.filas, op, d.cxcSeleccionadas, d.dias);
  const hayCxc = cxcAj.activas.length > 0 && !op.sinPagos;
  // 🏗️🚛 Las columnas de plata (Maquinaria/Acarreo, o una por fuente): UNA lista
  //    para todas las tablas del papel.
  const colsP = columnasPapel(op);
  const t = totalesConsolidado(d.filas, op, d.dias);
  const solapeIds = new Set(solapesConsolidado(d.filas, op, d.dias).map((x) => x.fila.id));
  let html = `<div class="cj">`;
  // 🧹 SIN NOTA INTRODUCTORIA (21-oct-2026, a pedido: «eso no hace falta»): el
  // papel arranca directo. La fecha ya va en el subtítulo del membrete, el
  // «(ref)» ya se marca en la cabecera de su columna, y la regla del horómetro
  // no se anuncia (regla de la casa: las opciones no se anuncian en el papel) —
  // su desglose, si se quiere, está en el cuadro 🤖 del resumen.
  const fmtTonRes = (n: number) => `${r2(Number(n) || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`;
  const renderResumenToneladasSinCamiones = (): string => {
    if (!op.incluirResumenToneladas) return '';
    const matSel = d.resumenToneladas?.material ?? op.resumenToneladasMaterial ?? 'ambos';
    const matLabel = matSel === 'escombros' ? 'ESCOMBROS' : matSel === 'triturado' ? 'TRITURADO' : 'AMBOS (ESCOMBROS Y TRITURADO)';
    let s = `<h2>🪨 Resumen de toneladas (sin camiones) · ${esc(matLabel)}</h2>`;
    if (d.resumenToneladas?.error) {
      return `${s}<p class="nota" style="color:#B91C1C">⚠️ No se pudieron cargar las toneladas: ${esc(d.resumenToneladas.error)}</p>`;
    }
    const totTon = r2(d.resumenToneladas?.totalToneladas ?? 0);
    const porEmp = d.resumenToneladas?.porEmpresa ?? [];
    const porMat = d.resumenToneladas?.porMaterial ?? [];
    const nViajes = d.resumenToneladas?.viajesPesados ?? 0;
    if (totTon <= 0 || porEmp.length === 0) {
      return `${s}<p class="nota">Sin viajes pesados registrados en este rango para el filtro de material seleccionado.</p>`;
    }
    s += `<div class="tjs"><div class="tj"><div class="v">${esc(fmtTonRes(totTon))}</div><div class="t">🪨 Total toneladas</div><div class="n">${nViajes} viaje(s) pesado(s) · sin listar camiones</div></div></div>`;
    s += `<table><thead><tr><th>Empresa</th><th class="r">Toneladas</th><th class="r">Participación (%)</th></tr></thead><tbody>`;
    for (const e of porEmp) {
      const pct = totTon > 0 ? ((e.toneladas / totTon) * 100).toFixed(2).replace('.', ',') + '%' : '0,00%';
      s += `<tr><td>${esc(e.empresa)}</td><td class="r">${esc(fmtTonRes(e.toneladas))}</td><td class="r">${pct}</td></tr>`;
    }
    s += `<tr class="tot"><td>TOTAL</td><td class="r">${esc(fmtTonRes(totTon))}</td><td class="r">100,00%</td></tr></tbody></table>`;
    if (porMat.length > 0) {
      s += `<table style="margin-top:8px"><thead><tr><th>Material</th><th class="r">Toneladas</th><th class="r">Participación (%)</th></tr></thead><tbody>`;
      for (const m of porMat) {
        const pct = totTon > 0 ? ((m.toneladas / totTon) * 100).toFixed(2).replace('.', ',') + '%' : '0,00%';
        s += `<tr><td>${esc(m.material)}</td><td class="r">${esc(fmtTonRes(m.toneladas))}</td><td class="r">${pct}</td></tr>`;
      }
      s += `<tr class="tot"><td>TOTAL</td><td class="r">${esc(fmtTonRes(totTon))}</td><td class="r">100,00%</td></tr></tbody></table>`;
    }
    return s;
  };
  if (elegidas.length === 0 && !hayCxc && !(op.incluirResumenToneladas && elegidasConCamiones.length > 0)) {
    const blkTon = renderResumenToneladasSinCamiones();
    return `${html}<p class="nota">Sin montos en el rango con las fuentes elegidas.</p>${blkTon}</div>`;
  }

  const conCant = !op.sinCantidades;
  const clsCol = (c: ColumnaPapel) => `r${c.ref ? ' ref' : ''}`;
  /** Suma fuente por fuente (montos o cantidades) de una lista. */
  const sumaRec = <T,>(lista: readonly T[], get: (x: T) => MontosF): Record<FuenteKey, number> => {
    const o = { jornadas: 0, horometros: 0, viajes: 0, peso: 0 } as Record<FuenteKey, number>;
    for (const x of lista) for (const k of FUENTES_ORDEN) o[k] = r2(o[k] + (get(x)?.[k] ?? 0));
    return o;
  };

  const conParticipacion = !op.sinParticipacionPorcentual;
  const fuentesCantRes = fuentesQueSuman(op).length ? fuentesQueSuman(op) : fuentesVisibles(op);
  const celdaHorasResumen = (hJRaw: number, hHRaw: number): string => {
    const hJ = fuentesCantRes.includes('jornadas') ? r2(Number(hJRaw) || 0) : 0;
    const hH = fuentesCantRes.includes('horometros') ? r2(Number(hHRaw) || 0) : 0;
    const hTot = r2(hJ + hH);
    if (hTot <= 0) return '—';
    const txtTot = `${hTot.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h`;
    if (op.unificarHorasSinIconos) return txtTot;
    const sub = [
      hJ > 0 ? `🕐 ${cantTexto('jornadas', hJ)}` : '',
      hH > 0 ? `⚙️ ${cantTexto('horometros', hH)}` : '',
    ].filter(Boolean).join(' · ');
    return `${txtTot}${sub ? `<div class="q">${esc(sub)}</div>` : ''}`;
  };
  const kgAcarreoPorEmpresa = new Map<string, number>();
  if (op.fuentes.peso !== 'oculta') {
    for (const f of elegidasConCamiones) {
      const kEmp = norm(f.empresa);
      const kgFila = (f.cant?.peso ?? 0) > 0
        ? r2(Number(f.cant!.peso!))
        : (f.desgloseTurnos ? r2((f.desgloseTurnos.pesoDiaKg ?? 0) + (f.desgloseTurnos.pesoNocheKg ?? 0)) : 0);
      if (kgFila > 0) {
        kgAcarreoPorEmpresa.set(kEmp, r2((kgAcarreoPorEmpresa.get(kEmp) ?? 0) + kgFila));
      }
    }
  }
  const tonDeEmpresa = (empNombre: string, q: MontosF): number => {
    if (op.fuentes.peso === 'oculta') return 0;
    const kgMap = kgAcarreoPorEmpresa.get(norm(empNombre)) ?? 0;
    const kgBase = kgMap > 0 ? kgMap : r2(Number(q?.peso ?? 0));
    return kgBase > 0 ? r2(kgBase / 1000) : 0;
  };

  // ── 📊 Resumen ejecutivo (editable) ──
  if (op.incluirResumenToneladas) {
    html += renderResumenToneladasSinCamiones();
  }
  if (op.resumen || op.soloResumenEjecutivo) {
    const r = aplicarEdicionResumen(resumenConsolidado(d, op), edicion ?? {});
    html += `<h2>📊 Resumen ejecutivo</h2>`;
    html += `<div class="tjs">${r.tarjetas.map((x) => `<div class="tj"><div class="v">${esc(x.valor)}</div><div class="t">${esc(x.titulo)}</div>${x.nota ? `<div class="n">${esc(x.nota)}</div>` : ''}</div>`).join('')}</div>`;
    for (const c of r.cuadros) {
      if (!c.filas.length) continue;
      if (c.k === 'por_frente') {
        const rf = resumenPorFrenteConsolidado(d, op);
        if (!rf.filas.length) continue;
        type ColFr = { th: string; cls: string; td: (x: FilaResumenFrenteConsolidado) => string; tot: string };
        const colsFr: ColFr[] = [
          { th: 'Frente', cls: '', td: (x) => esc(x.frente), tot: 'TOTAL' },
          {
            th: 'Máquinas',
            cls: 'r',
            td: (x) => String(x.maquinas),
            tot: rf.totalMaquinasSuma !== rf.totalMaquinasUnicas && rf.totalMaquinasUnicas > 0
              ? `${rf.totalMaquinasSuma}<div class="q">${rf.totalMaquinasUnicas} únicos</div>`
              : String(rf.totalMaquinasSuma),
          },
          ...(conCant || op.sinPagos
            ? [{
                th: 'Horas',
                cls: 'r',
                td: (x: FilaResumenFrenteConsolidado) => celdaHorasResumen(x.horasJornada, x.horasHorometro),
                tot: celdaHorasResumen(rf.totalHorasJornada, rf.totalHorasHorometro),
              }]
            : []),
          ...(conCant
            ? [{
                th: 'Toneladas',
                cls: 'r',
                td: (x: FilaResumenFrenteConsolidado) => (x.toneladas > 0 ? tons(x.toneladas) : '—'),
                tot: rf.totalToneladas > 0 ? tons(rf.totalToneladas) : '—',
              }]
            : []),
          ...(!op.sinPagos
            ? [{
                th: 'Monto / Costo Operativo ($)',
                cls: 'r b',
                td: (x: FilaResumenFrenteConsolidado) => usd(x.monto),
                tot: usd(rf.totalMonto),
              }]
            : []),
          ...(!op.sinPagos && !op.sinCostoOperativoTon
            ? [{
                th: 'Costo / Ton ($/t)',
                cls: 'r',
                td: (x: FilaResumenFrenteConsolidado) => (x.costoPorTon != null ? `${usd(x.costoPorTon)} /t` : '—'),
                tot: rf.costoPorTonTotal != null ? `${usd(rf.costoPorTonTotal)} /t` : '—',
              }]
            : []),
          ...(conParticipacion
            ? [{
                th: 'Participación Porcentual (%)',
                cls: 'r',
                td: (x: FilaResumenFrenteConsolidado) => x.participacionPct,
                tot: (op.sinPagos ? rf.totalHoras : rf.totalMonto) > 0 ? '100,00%' : '—',
              }]
            : []),
        ];
        html += `<h3>${esc(c.titulo)}</h3><table><thead><tr>${colsFr.map((col) => `<th${col.cls ? ` class="${col.cls.includes('r') ? 'r' : ''}"` : ''}>${col.th}</th>`).join('')}</tr></thead><tbody>`
          + rf.filas.map((x) => `<tr>${colsFr.map((col) => `<td${col.cls ? ` class="${col.cls}"` : ''}>${col.td(x)}</td>`).join('')}</tr>`).join('')
          + `<tr class="tot">${colsFr.map((col) => `<td${col.cls ? ` class="${col.cls}"` : ''}>${col.tot}</td>`).join('')}</tr></tbody></table>`;
        continue;
      }
      if (c.k === 'por_empresa') {
        // El cuadro por empresa COMPLETO: Máquinas, Horas totales, Toneladas, desglose por fuente, Costo/Ton ($/t), TOTAL y Participación Porcentual (%).
        const empresas = porEmpresaConsolidado(d.filas, op, d.dias);
        const totMaqEmp = empresas.reduce((s, e) => s + e.maquinas, 0);
        const sMEmp = sumaRec(empresas, (e) => e.porFuente);
        const sQEmp = sumaRec(empresas, (e) => e.cantPorFuente);
        const totTonEmp = r2(empresas.reduce((s, e) => s + tonDeEmpresa(e.empresa, e.cantPorFuente), 0));
        const conCostoTonEmp = !op.sinPagos && !op.sinCostoOperativoTon;
        const soloMaqTonEmp = !!op.costoOperativoTonSoloMaquinaria;
        const maqDePorFuente = (pf: MontosF): number => r2(
          (op.fuentes.jornadas === 'suma' ? (pf?.jornadas ?? 0) : 0)
          + (op.fuentes.horometros === 'suma' ? (pf?.horometros ?? 0) : 0),
        );
        const totBaseTonEmp = soloMaqTonEmp ? maqDePorFuente(sMEmp) : t.total;
        if (op.sinPagos) {
          const totHGen = r2(empresas.reduce((s, e) => s + (e.cantPorFuente.jornadas ?? 0) + (e.cantPorFuente.horometros ?? 0), 0));
          const thTonEmp = conCant ? '<th class="r">Toneladas</th>' : '';
          const thPctEmp = conParticipacion ? '<th class="r">Participación Porcentual (%)</th>' : '';
          const tdTonTot = conCant ? `<td class="r">${totTonEmp > 0 ? tons(totTonEmp) : '—'}</td>` : '';
          const filaTotEmp = `<tr class="tot"><td>TOTAL</td><td class="r">${totMaqEmp}</td>${tdTonTot}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, sMEmp, sQEmp, conCant, true, true, op)}</td>`).join('')}<td class="r b">${totHGen > 0 ? `${totHGen.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—'}</td>${conParticipacion ? `<td class="r">${totHGen > 0 ? '100,00%' : '—'}</td>` : ''}</tr>`;
          html += `<h3>${esc(c.titulo)}</h3><table><thead><tr><th>Empresa</th><th class="r">Máquinas</th>${thTonEmp}${colsP.map((col) => `<th class="r">${col.th}</th>`).join('')}<th class="r">TOTAL HORAS</th>${thPctEmp}</tr></thead><tbody>${empresas.map((e) => {
            const eh = r2((e.cantPorFuente.jornadas ?? 0) + (e.cantPorFuente.horometros ?? 0));
            const eTon = tonDeEmpresa(e.empresa, e.cantPorFuente);
            const tdTon = conCant ? `<td class="r">${eTon > 0 ? tons(eTon) : '—'}</td>` : '';
            return `<tr><td>${esc(e.empresa)}</td><td class="r">${e.maquinas}</td>${tdTon}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, e.porFuente, e.cantPorFuente, conCant, false, true, op)}</td>`).join('')}<td class="r b">${eh > 0 ? `${eh.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—'}</td>${conParticipacion ? `<td class="r">${pctParticipacion(eh, totHGen)}</td>` : ''}</tr>`;
          }).join('')}${filaTotEmp}</tbody></table>`;
        } else if (hayCxc) {
          const esDesc = cxcAj.modo === 'descontar';
          const signoPref = esDesc ? '−' : '+';
          const ceroPorFuente = { jornadas: 0, horometros: 0, viajes: 0, peso: 0 } as Record<FuenteKey, number>;
          const empresasConExtras = [...empresas];
          for (const g of cxcAj.porEmpresa.values()) {
            if (!empresasConExtras.some((e) => norm(e.empresa) === g.claveEmpresa)) {
              empresasConExtras.push({
                empresa: g.empresa,
                maquinas: 0,
                porFuente: { ...ceroPorFuente },
                cantPorFuente: { ...ceroPorFuente },
                total: 0,
              });
            }
          }
          empresasConExtras.sort((a, b) => cmpTx(a.empresa, b.empresa));
          const thHorasTon = conCant ? '<th class="r">Horas totales</th><th class="r">Toneladas</th>' : '';
          const thCostoTon = conCostoTonEmp ? '<th class="r">Costo / Ton ($/t)</th>' : '';
          const thPctEmp = conParticipacion ? '<th class="r">Participación Porcentual (%)</th>' : '';
          const thCxc = `<th class="r">${esDesc ? '➖ CxC Servicios' : '➕ CxC Servicios'}</th><th class="r">${esDesc ? 'TOTAL NETO' : 'TOTAL CON CXC'}</th>`;
          const tdHorasTonTot = conCant
            ? `<td class="r">${celdaHorasResumen(sQEmp.jornadas ?? 0, sQEmp.horometros ?? 0)}</td><td class="r">${totTonEmp > 0 ? tons(totTonEmp) : '—'}</td>`
            : '';
          const tdCostoTonTot = conCostoTonEmp
            ? `<td class="r">${totTonEmp > 0 && (!soloMaqTonEmp || totBaseTonEmp > 0) ? `${usd(r2(totBaseTonEmp / totTonEmp))} /t` : '—'}</td>`
            : '';
          const filaTotEmp = `<tr class="tot"><td>TOTAL</td><td class="r">${totMaqEmp}</td>${tdHorasTonTot}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, sMEmp, sQEmp, conCant, true, false, op)}</td>`).join('')}${tdCostoTonTot}<td class="r b">${usd(t.total)}</td><td class="r b">${signoPref}${usd(cxcAj.totalCxc)}</td><td class="r b">${usd(cxcAj.totalFinal)}</td>${conParticipacion ? `<td class="r">${t.total > 0 ? '100,00%' : '—'}</td>` : ''}</tr>`;
          html += `<h3>${esc(c.titulo)}</h3><table><thead><tr><th>Empresa</th><th class="r">Máquinas</th>${thHorasTon}${colsP.map((col) => `<th class="r">${col.th}</th>`).join('')}${thCostoTon}<th class="r">SUBTOTAL OP.</th>${thCxc}${thPctEmp}</tr></thead><tbody>${empresasConExtras.map((e) => {
            const cxcEmp = cxcAj.porEmpresa.get(norm(e.empresa))?.totalCxc ?? 0;
            const netoEmp = r2(e.total + cxcAj.signo * cxcEmp);
            const txtCxc = cxcEmp > 0 ? `${signoPref}${usd(cxcEmp)}` : usd(0);
            const eTon = tonDeEmpresa(e.empresa, e.cantPorFuente);
            const eBaseTon = soloMaqTonEmp ? maqDePorFuente(e.porFuente) : e.total;
            const tdHorasTon = conCant
              ? `<td class="r">${celdaHorasResumen(e.cantPorFuente.jornadas ?? 0, e.cantPorFuente.horometros ?? 0)}</td><td class="r">${eTon > 0 ? tons(eTon) : '—'}</td>`
              : '';
            const tdCostoTon = conCostoTonEmp
              ? `<td class="r">${eTon > 0 && (!soloMaqTonEmp || eBaseTon > 0) ? `${usd(r2(eBaseTon / eTon))} /t` : '—'}</td>`
              : '';
            return `<tr><td>${esc(e.empresa)}</td><td class="r">${e.maquinas}</td>${tdHorasTon}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, e.porFuente, e.cantPorFuente, conCant, false, false, op)}</td>`).join('')}${tdCostoTon}<td class="r b">${usd(e.total)}</td><td class="r">${txtCxc}</td><td class="r b">${usd(netoEmp)}</td>${conParticipacion ? `<td class="r">${pctParticipacion(e.total, t.total)}</td>` : ''}</tr>`;
          }).join('')}${filaTotEmp}</tbody></table>`;
        } else {
          const thHorasTon = conCant ? '<th class="r">Horas totales</th><th class="r">Toneladas</th>' : '';
          const thCostoTon = conCostoTonEmp ? '<th class="r">Costo / Ton ($/t)</th>' : '';
          const thPctEmp = conParticipacion ? '<th class="r">Participación Porcentual (%)</th>' : '';
          const tdHorasTonTot = conCant
            ? `<td class="r">${celdaHorasResumen(sQEmp.jornadas ?? 0, sQEmp.horometros ?? 0)}</td><td class="r">${totTonEmp > 0 ? tons(totTonEmp) : '—'}</td>`
            : '';
          const tdCostoTonTot = conCostoTonEmp
            ? `<td class="r">${totTonEmp > 0 && (!soloMaqTonEmp || totBaseTonEmp > 0) ? `${usd(r2(totBaseTonEmp / totTonEmp))} /t` : '—'}</td>`
            : '';
          const filaTotEmp = `<tr class="tot"><td>TOTAL</td><td class="r">${totMaqEmp}</td>${tdHorasTonTot}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, sMEmp, sQEmp, conCant, true, false, op)}</td>`).join('')}${tdCostoTonTot}<td class="r b">${usd(t.total)}</td>${conParticipacion ? `<td class="r">${t.total > 0 ? '100,00%' : '—'}</td>` : ''}</tr>`;
          html += `<h3>${esc(c.titulo)}</h3><table><thead><tr><th>Empresa</th><th class="r">Máquinas</th>${thHorasTon}${colsP.map((col) => `<th class="r">${col.th}</th>`).join('')}${thCostoTon}<th class="r">TOTAL</th>${thPctEmp}</tr></thead><tbody>${empresas.map((e) => {
            const eTon = tonDeEmpresa(e.empresa, e.cantPorFuente);
            const eBaseTon = soloMaqTonEmp ? maqDePorFuente(e.porFuente) : e.total;
            const tdHorasTon = conCant
              ? `<td class="r">${celdaHorasResumen(e.cantPorFuente.jornadas ?? 0, e.cantPorFuente.horometros ?? 0)}</td><td class="r">${eTon > 0 ? tons(eTon) : '—'}</td>`
              : '';
            const tdCostoTon = conCostoTonEmp
              ? `<td class="r">${eTon > 0 && (!soloMaqTonEmp || eBaseTon > 0) ? `${usd(r2(eBaseTon / eTon))} /t` : '—'}</td>`
              : '';
            return `<tr><td>${esc(e.empresa)}</td><td class="r">${e.maquinas}</td>${tdHorasTon}${colsP.map((col) => `<td class="${clsCol(col)}">${celdaColumna(col, e.porFuente, e.cantPorFuente, conCant, false, false, op)}</td>`).join('')}${tdCostoTon}<td class="r b">${usd(e.total)}</td>${conParticipacion ? `<td class="r">${pctParticipacion(e.total, t.total)}</td>` : ''}</tr>`;
          }).join('')}${filaTotEmp}</tbody></table>`;
        }
        continue;
      }
      // ⚖️ El cuadro sobre todo el acarreo cierra con su fila TOTAL resaltada.
      const ultimaEsTotal = c.k === 'ton_acarreo_total';
      if (conParticipacion) {
        const esHorasTop = op.sinPagos && c.k === 'top5';
        const esTasaTon = c.k === 'ton_frente' || c.k === 'ton_acarreo_total';
        const sumaFilasCuadro = r2(c.filas.reduce((s, x) => s + (Number(x.n) || 0), 0));
        const denomCuadro = ultimaEsTotal
          ? Number(c.filas[c.filas.length - 1]?.n ?? 0)
          : c.k === 'top5'
            ? (esHorasTop ? r2((t.cantPorFuente.jornadas ?? 0) + (t.cantPorFuente.horometros ?? 0)) : t.total)
            : sumaFilasCuadro;
        const agregaTotalCuadro = !ultimaEsTotal && c.k !== 'ton_frente' && c.k !== 'top5';
        const thVal = esHorasTop ? 'Horas' : esTasaTon ? 'Costo / t' : 'Monto';
        const filasHtml = c.filas.map((f, i) => {
          const esUltTot = ultimaEsTotal && i === c.filas.length - 1;
          const valFmt = esHorasTop ? `${Number(f.n).toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : usd(f.n);
          const pctFmt = esUltTot ? (denomCuadro > 0 ? '100,00%' : '—') : pctParticipacion(Number(f.n) || 0, denomCuadro);
          return `<tr${esUltTot ? ' class="tot"' : ''}><td>${esc(f.clave)}</td><td class="r b">${valFmt}</td><td class="r">${pctFmt}</td></tr>`;
        }).join('');
        const pieCuadro = agregaTotalCuadro
          ? `<tr class="tot"><td>TOTAL</td><td class="r b">${usd(sumaFilasCuadro)}</td><td class="r">${sumaFilasCuadro > 0 ? '100,00%' : '—'}</td></tr>`
          : '';
        html += `<h3>${esc(c.titulo)}</h3><table><thead><tr><th>Detalle</th><th class="r">${thVal}</th><th class="r">Participación Porcentual (%)</th></tr></thead><tbody>${filasHtml}${pieCuadro}</tbody></table>`;
      } else {
        html += `<h3>${esc(c.titulo)}</h3><table><tbody>${c.filas.map((f, i) => `<tr${ultimaEsTotal && i === c.filas.length - 1 ? ' class="tot"' : ''}><td>${esc(f.clave)}</td><td class="r b">${op.sinPagos && c.k === 'top5' ? `${Number(f.n).toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : usd(f.n)}</td></tr>`).join('')}</tbody></table>`;
      }
    }
  }

  if (op.cuadroCostoResumen && !op.sinPagos) {
    const cc = calcularCuadroCostoResumen(d, op);
    const baseTonTxt = cc.toneladas > 0
      ? `sobre ${tons(cc.toneladas)} acarreadas`
      : 'sin toneladas en el rango';
    html += `<div class="costo-box-wrap">`
      + `<h3>💵 Resumen de costo — ${esc(cc.tituloEmpresa)}</h3>`
      + `<table class="costo-box"><thead>`
      + `<tr><th>Concepto</th><th class="r">Monto ($)</th><th class="r">Participación Porcentual (%)</th></tr>`
      + `</thead><tbody>`
      + `<tr><td>Costo Operativo Maquinaria</td><td class="r">${usd(cc.costoMaquinaria)}</td><td class="r">${cc.pctMaquinaria}</td></tr>`
      + `<tr><td>Costo acarreo</td><td class="r">${usd(cc.costoAcarreo)}</td><td class="r">${cc.pctAcarreo}</td></tr>`
      + `<tr class="cb-tot"><td>Total a Pagar</td><td class="r">${usd(cc.totalPagar)}</td><td class="r">${cc.pctTotal}</td></tr>`
      + `<tr class="cb-sub"><td>Costo $/ton <span class="q">(${esc(baseTonTxt)})</span></td><td class="r">${cc.costoPorTon != null ? `${usd(cc.costoPorTon)} /t` : '—'}</td><td class="r">—</td></tr>`
      + `</tbody></table>`
      + (hayCxc ? `<div class="costo-box-nota">Nota: las Cuentas por Cobrar de servicios se reflejan aparte en el total neto del reporte.</div>` : '')
      + `</div>`;
  }

  if (op.soloResumenEjecutivo) {
    return `${html}</div>`;
  }

  // ── 📅 La operación día por día (21-oct-2026, a pedido) ──
  //    Molde del 📊 Informe operativo de Viajes de camiones: el gráfico arriba
  //    (se lee de un golpe) y debajo la tabla con su fila TOTAL / PROM.
  if (op.tablaDiaria || op.graficoDiario) {
    const ds = diasConsolidados(d.dias, op, d.filas);
    if (ds.length > 0) {
      html += `<h2>📅 Operación día por día</h2>`;
      if (op.graficoDiario) {
        const svg = graficoDiarioConsolidadoSvg(ds, op);
        if (svg) html += `<div class="marco">${svg}</div>`;
        else if (ds.length > MAX_DIAS_GRAFICO_CONSOLIDADO) {
          html += `<p class="nota">El gráfico no sale con más de ${MAX_DIAS_GRAFICO_CONSOLIDADO} días (serían barras ilegibles). Acorta el rango para verlo.</p>`;
        }
      }
      if (op.tablaDiaria) {
        // Mismo patrón del informe operativo: un descriptor por columna, las
        // opcionales entran con spread condicional y el pie se arma con la
        // MISMA lista (así nunca se descuadran encabezado, celda y total).
        type ColDia = { k: string; th: string; cls: string; celda: (x: DiaConsolidado) => string };
        const montoCelda = (col: ColumnaPapel, m: MontosF, q: MontosF): string => {
          const v = montoColumna(col, m);
          const tx = cantColumna(col, q, op);
          const nota = notaRefColumna(col, m, op);
          if (v === 0 && !tx && !nota) return '—';
          if (op.sinPagos) {
            if (tx) return `<span class="q-bold">${esc(tx)}</span>`;
            return '—';
          }
          return `${usd(v)}${conCant && tx ? `<div class="q">${esc(tx)}</div>` : ''}${nota ? `<div class="q">${esc(nota)}</div>` : ''}`;
        };
        const sum = (f: (x: DiaConsolidado) => number) => r2(ds.reduce((s, x) => s + f(x), 0));
        const sumaDias = sum((x) => x.total);
        const totHorasDias = r2(ds.reduce((s, x) => s + (x.cant.jornadas ?? 0) + (x.cant.horometros ?? 0), 0));
        const totTon = sum((x) => x.toneladas);
        const totCosto = sum((x) => x.costoMaq);
        const totSinPeso = sum((x) => x.sinPeso);
        const cols: ColDia[] = [
          { k: 'fecha', th: 'Fecha', cls: '', celda: (x) => dmy(x.jornada) },
          ...(!op.sinDiaSemana ? [{ k: 'dia', th: 'Día', cls: '', celda: (x: DiaConsolidado) => esc(x.diaSemana) }] : []),
          ...(!op.sinMaquinasDia ? [{ k: 'maq', th: '🚜 Máquinas', cls: 'r', celda: (x: DiaConsolidado) => String(x.maquinas) }] : []),
          ...colsP.map((col) => ({
            k: `f_${col.k}`,
            th: col.th,
            cls: clsCol(col),
            celda: (x: DiaConsolidado) => montoCelda(col, x.montos, x.cant),
          })),
          {
            k: 'total',
            th: op.sinPagos ? 'TOTAL HORAS' : 'TOTAL',
            cls: 'r',
            celda: (x) => {
              if (op.sinPagos) {
                const dh = r2((x.cant.jornadas ?? 0) + (x.cant.horometros ?? 0));
                return dh > 0 ? `${dh.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—';
              }
              return usd(x.total);
            },
          },
          ...(!op.sinToneladasDia ? [{ k: 'ton', th: '⚖️ Toneladas', cls: 'r', celda: (x: DiaConsolidado) => (x.toneladas > 0 ? tons(x.toneladas) : '—') }] : []),
          ...(!op.sinCostoTonDia && !op.sinPagos ? [{ k: 'ut', th: '$/t del día', cls: 'r', celda: (x: DiaConsolidado) => (x.usdPorTon != null ? `${usd(x.usdPorTon)} /t` : '—') }] : []),
          ...(conParticipacion
            ? [{
                k: 'pct',
                th: 'Participación Porcentual (%)',
                cls: 'r',
                celda: (x: DiaConsolidado) =>
                  op.sinPagos
                    ? pctParticipacion(r2((x.cant.jornadas ?? 0) + (x.cant.horometros ?? 0)), totHorasDias)
                    : pctParticipacion(x.total, sumaDias),
              }]
            : []),
        ];
        const totalCelda = (k: string): string => {
          if (k === 'fecha') return `TOTAL / PROM. · ${ds.length} día(s) con operación`;
          if (k === 'dia') return '—';
          // Las máquinas del rango no se suman (la misma ficha trabaja varios
          // días): se dice el MÁXIMO del día más cargado, como la flota del
          // informe operativo.
          if (k === 'maq') return `${Math.max(0, ...ds.map((x) => x.maquinas))} (máx)`;
          if (k === 'total') {
            if (op.sinPagos) {
              return totHorasDias > 0 ? `${totHorasDias.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—';
            }
            return usd(sumaDias);
          }
          if (k === 'ton') return totTon > 0 ? tons(totTon) : '—';
          if (k === 'ut') return totTon > 0 ? `${usd(r2(totCosto / totTon))} /t` : '—';
          if (k === 'pct') return (op.sinPagos ? totHorasDias : sumaDias) > 0 ? '100,00%' : '—';
          const col = colsP.find((c) => `f_${c.k}` === k);
          return col ? montoCelda(col, sumaRec(ds, (x) => x.montos), sumaRec(ds, (x) => x.cant)) : '';
        };
        html += `<table><thead><tr>${cols.map((c) => `<th${c.cls ? ` class="${c.cls}"` : ''}>${c.th}</th>`).join('')}</tr></thead><tbody>`
          + ds.map((x) => `<tr>${cols.map((c) => `<td${c.cls ? ` class="${c.cls}"` : ''}>${c.celda(x)}</td>`).join('')}</tr>`).join('')
          + `<tr class="tot">${cols.map((c) => `<td${c.cls ? ` class="${c.cls}"` : ''}>${totalCelda(c.k)}</td>`).join('')}</tr></tbody></table>`;
        if (totSinPeso > 0 && !op.sinToneladasDia) {
          html += `<p class="nota">${Math.round(totSinPeso)} viaje(s) del rango no tienen peso de romana: cuentan como viajes pero no suman toneladas. Nada se inventa.</p>`;
        }
        // ⚠️ EL CUADRE SE DICE, NO SE MAQUILLA: el que manda es el TOTAL GENERAL.
        if (sumaDias !== t.total) {
          const dif = r2(t.total - sumaDias);
          html += `<p class="nota">El día por día suma ${usd(sumaDias)} y el TOTAL GENERAL del papel es ${usd(t.total)} (${dif > 0 ? 'faltan' : 'sobran'} ${usd(Math.abs(dif))}): la jornada se cobra con el precio de la semana completa y se redondea una sola vez al final, así que repartirla día por día deja diferencias de centavos. Manda el TOTAL GENERAL.</p>`;
        }
      }
    }
  }

  // ── La matriz máquina × columna (Maquinaria/Acarreo, o una por fuente) ──
  const sinPagos = !!op.sinPagos;
  const conTurnos = !!op.desgloseTurnos;
  const conPromedio = !!op.promedioEquipo;
  const conCostoOpTon = !sinPagos && !op.sinCostoOperativoTon;
  const soloMaqCostoOpTon = !!op.costoOperativoTonSoloMaquinaria;
  const diasP = Math.max(1, diasDelPeriodo(d.desde, d.hasta) || 1);
  const idxFrentesRef = indiceFrentesConsolidado(elegidas, d.viajesTon, op);
  const tonPorFrenteMap = new Map<string, number>();
  for (const v of d.viajesTon ?? []) {
    if (!pasaFiltroAcarreoViaje(v, op)) continue;
    const kg = Number(v.peso_neto_kg);
    if (!Number.isFinite(kg) || kg <= 0) continue;
    const fk = idxFrentesRef.clave(String(v.frente_nombre ?? '').trim() || SIN_FRENTE);
    tonPorFrenteMap.set(fk, r2((tonPorFrenteMap.get(fk) ?? 0) + kg / 1000));
  }
  const ctDetalle = costoPorTonelada(d.filas, op, d.viajesTon ?? [], d.dias);
  const tonRespaldoElegidas = r2(
    elegidas.reduce((s, f) => s + (op.fuentes.peso !== 'oculta' ? Number(f.cant?.peso ?? 0) : 0), 0) / 1000,
  );
  const tonGeneralDetalle = ctDetalle.toneladas > 0 ? ctDetalle.toneladas : tonRespaldoElegidas;
  const fuentesCantDetalle = fuentesQueSuman(op).length ? fuentesQueSuman(op) : fuentesVisibles(op);
  const horasDeFila = (f: FilaConsolidada): number =>
    r2(
      (fuentesCantDetalle.includes('jornadas') ? Number(f.cant?.jornadas ?? 0) : 0) +
        (fuentesCantDetalle.includes('horometros') ? Number(f.cant?.horometros ?? 0) : 0),
    );
  const ctxTurnos: ContextoTurnosConsolidado = {
    diasPeriodo: diasP,
    tonPorFrente: tonPorFrenteMap,
    idxFrentes: idxFrentesRef,
  };

  const colTotalLabel = sinPagos ? 'TOTAL HORAS' : 'TOTAL';
  const thTurnos = conTurnos ? '<th class="r">☀️ Día</th><th class="r">🌙 Noche</th><th class="r">Total Día+Noche</th>' : '';
  const thPromedio = conPromedio ? '<th class="r">📊 Promedio</th>' : '';
  const thCostoOp = conCostoOpTon ? '<th class="r">Costo Operativo Toneladas</th>' : '';
  const thPartDetalle = conParticipacion ? '<th class="r">Participación Porcentual (%)</th>' : '';
  const cab = `<tr><th>Máquina</th>${op.sinPlaca ? '' : '<th>Placa / serial</th>'}${op.sinMarcaModelo ? '' : '<th>Marca / modelo</th>'}${op.sinEmpresas || op.agruparPor === 'empresa' ? '' : '<th>Empresa</th>'}${thTurnos}${thPromedio}${colsP.map((c) => `<th class="r">${c.th}</th>`).join('')}<th class="r">${colTotalLabel}</th>${thCostoOp}${thPartDetalle}</tr>`;

  const celdasTurnosFila = (f: FilaConsolidada): string => {
    if (!conTurnos && !conPromedio) return '';
    const mt = metricasTurnosFila(f, op, ctxTurnos);
    let out = '';
    if (conTurnos) {
      out += `<td class="r">${mt.htmlDia}</td><td class="r">${mt.htmlNoche}</td><td class="r b">${mt.htmlTotal}</td>`;
    }
    if (conPromedio) {
      const p1 = mt.promedioPrincipal ? esc(mt.promedioPrincipal) : '—';
      const p2 = mt.promedioSecundario ? `<div class="q">${esc(mt.promedioSecundario)}</div>` : '';
      out += `<td class="r">${p1}${p2}</td>`;
    }
    return out;
  };

  const filaTd = (f: FilaConsolidada, tonRef: number, denomTotal: number) => {
    const celdas = colsP.map((c) => `<td class="${clsCol(c)}">${celdaColumna(c, f.montos, f.cant, conCant, false, sinPagos, op)}</td>`).join('');
    const warn = solapeIds.has(f.id) && op.solapes && !sinPagos;
    const mFila = totalFila(f, op);
    const mCostoTon = soloMaqCostoOpTon ? montoMaquinariaFila(f, op) : mFila;
    const hFila = horasDeFila(f);
    const totVal = sinPagos ? cantTotalFila(f, op) : usd(mFila);
    const tdCostoOp = conCostoOpTon
      ? `<td class="r">${tonRef > 0 && (!soloMaqCostoOpTon || mCostoTon > 0) ? usd(r2(mCostoTon / tonRef)) : '—'}</td>`
      : '';
    const tdPart = conParticipacion ? `<td class="r">${pctParticipacion(sinPagos ? hFila : mFila, denomTotal)}</td>` : '';
    return `<tr><td>${warn ? '⚠️ ' : ''}${esc(f.code)}${f.sinPrecio && !sinPagos ? '<div class="q">💲 sin precio en Control</div>' : ''}${f.sinTarifaAcarreo && !sinPagos ? '<div class="q">💲 sin tarifa de acarreo</div>' : ''}</td>${op.sinPlaca ? '' : `<td>${esc(f.placa || '—')}</td>`}${op.sinMarcaModelo ? '' : `<td>${esc([f.marca, f.modelo].filter(Boolean).join(' ') || '—')}</td>`}${op.sinEmpresas || op.agruparPor === 'empresa' ? '' : `<td>${esc(f.empresa)}</td>`}${celdasTurnosFila(f)}${celdas}<td class="r b">${totVal}</td>${tdCostoOp}${tdPart}</tr>`;
  };
  const filaTotales = (
    lista: FilaConsolidada[],
    etiqueta: string,
    clase: string,
    tonRef: number,
    denomTotal: number,
    esTotalGeneral = false,
  ) => {
    const cols = 1 + (op.sinPlaca ? 0 : 1) + (op.sinMarcaModelo ? 0 : 1) + (op.sinEmpresas || op.agruparPor === 'empresa' ? 0 : 1);
    const sM = sumaRec(lista, (f) => f.montos);
    const sQ = sumaRec(lista, (f) => f.cant);
    const rt = (conTurnos || conPromedio) ? resumenTurnosLista(lista, op, ctxTurnos) : null;
    const tdTurnosPie = rt
      ? `${conTurnos ? `<td class="r">${rt.htmlDia}</td><td class="r">${rt.htmlNoche}</td><td class="r">${rt.htmlTotal}</td>` : ''}${conPromedio ? `<td class="r">${rt.htmlPromedio}</td>` : ''}`
      : '';
    const porF = colsP.map((c) => `<td class="${clsCol(c)}">${celdaColumna(c, sM, sQ, conCant, true, sinPagos, op)}</td>`).join('');
    if (sinPagos) {
      const totH = r2(lista.reduce((s, f) => s + horasDeFila(f), 0));
      const tdPartTot = conParticipacion
        ? `<td class="r">${esTotalGeneral ? (denomTotal > 0 ? '100,00%' : '—') : pctParticipacion(totH, denomTotal)}</td>`
        : '';
      return `<tr class="${clase}"><td colspan="${cols}">${esc(etiqueta)}</td>${tdTurnosPie}${porF}<td class="r">${totH > 0 ? `${totH.toLocaleString('es-VE', { maximumFractionDigits: 2 })} h` : '—'}</td>${tdPartTot}</tr>`;
    }
    const tot = r2(lista.reduce((s, f) => s + totalFila(f, op), 0));
    const totCostoTon = soloMaqCostoOpTon
      ? r2(lista.reduce((s, f) => s + montoMaquinariaFila(f, op), 0))
      : tot;
    const tdCostoOpTot = conCostoOpTon
      ? `<td class="r">${tonRef > 0 && (!soloMaqCostoOpTon || totCostoTon > 0) ? usd(r2(totCostoTon / tonRef)) : '—'}</td>`
      : '';
    const tdPartTot = conParticipacion
      ? `<td class="r">${esTotalGeneral ? (denomTotal > 0 ? '100,00%' : '—') : pctParticipacion(tot, denomTotal)}</td>`
      : '';
    return `<tr class="${clase}"><td colspan="${cols}">${esc(etiqueta)}</td>${tdTurnosPie}${porF}<td class="r">${usd(tot)}</td>${tdCostoOpTot}${tdPartTot}</tr>`;
  };

  // ── El detalle, partido según «Agrupar» (20-oct-2026: + categoría y frente).
  //    Los BLOQUES van en ORDEN ALFABÉTICO (a pedido), y dentro, las máquinas
  //    A→Z por código (ya vienen así de filasElegidas). Agrupar por empresa con
  //    los nombres apagados no tiene sentido: cae al listado corrido.
  const porBloques: { titulo: string; icon: string; clave: (f: FilaConsolidada) => string } | null =
    op.agruparPor === 'empresa' && !op.sinEmpresas ? { titulo: 'por empresa', icon: '🏢', clave: (f) => f.empresa }
    : op.agruparPor === 'categoria' ? { titulo: 'por categoría', icon: '🏷️', clave: categoriaDe }
    : op.agruparPor === 'frente' ? { titulo: 'por frente de trabajo', icon: '⛏️', clave: frenteDe }
    : op.agruparPor === 'encargado' ? { titulo: 'por encargado', icon: '👤', clave: encargadoDe }
    : null;
  html += `<h2>📑 Detalle ${porBloques ? porBloques.titulo : 'por máquina'}</h2>`;
  if (porBloques) {
    // Los bloques se juntan por nombre NORMALIZADO (sin mayúsculas ni acentos).
    // Y si se agrupa POR FRENTE, con el índice de frentes: «RES. CORAL» (como
    // quedó congelado en los viajes) y «RESIDENCIAS CORAL» (el catálogo) son
    // UN bloque, y se imprime con el nombre más completo (21-oct-2026).
    const idxB = op.agruparPor === 'frente' ? indiceFrentesConsolidado(elegidas, d.viajesTon, op) : null;
    const claveB = (nombre: string) => (idxB ? idxB.clave(nombre) : norm(nombre));
    const nombreB = (nombre: string) => (idxB ? idxB.nombre(nombre) : nombre);
    const soloFrentesClaves = new Set((op.soloFrentes ?? []).map((e) => claveB(e)).filter(Boolean));
    const bloques = new Map<string, { nombre: string; lista: FilaConsolidada[] }>();
    const agregarAlBloque = (frenteNombreRaw: string, item: FilaConsolidada) => {
      const k = claveB(frenteNombreRaw);
      if (op.agruparPor === 'frente' && soloFrentesClaves.size > 0 && !soloFrentesClaves.has(k)) return;
      let b = bloques.get(k);
      if (!b) { b = { nombre: nombreB(frenteNombreRaw), lista: [] }; bloques.set(k, b); }
      const ex = b.lista.find((x) => x.id === item.id);
      if (ex) {
        for (const fk of FUENTES_ORDEN) {
          if (item.montos[fk]) ex.montos[fk] = r2((ex.montos[fk] ?? 0) + (item.montos[fk] ?? 0));
          if (item.cant?.[fk]) {
            ex.cant = ex.cant ?? {};
            ex.cant[fk] = r2((ex.cant[fk] ?? 0) + (item.cant[fk] ?? 0));
          }
        }
        if (item.desgloseTurnos) {
          const a = ex.desgloseTurnos ?? {};
          const it = item.desgloseTurnos;
          ex.desgloseTurnos = {
            ...(a.horoDia != null || it.horoDia != null ? { horoDia: r2((a.horoDia ?? 0) + (it.horoDia ?? 0)) } : {}),
            ...(a.horoNoche != null || it.horoNoche != null ? { horoNoche: r2((a.horoNoche ?? 0) + (it.horoNoche ?? 0)) } : {}),
            ...(a.horoDiasActivos != null || it.horoDiasActivos != null ? { horoDiasActivos: Math.max(a.horoDiasActivos ?? 0, it.horoDiasActivos ?? 0) } : {}),
            ...(a.jornadaDia != null || it.jornadaDia != null ? { jornadaDia: r2((a.jornadaDia ?? 0) + (it.jornadaDia ?? 0)) } : {}),
            ...(a.jornadaNoche != null || it.jornadaNoche != null ? { jornadaNoche: r2((a.jornadaNoche ?? 0) + (it.jornadaNoche ?? 0)) } : {}),
            ...(a.jornadaDiasActivos != null || it.jornadaDiasActivos != null ? { jornadaDiasActivos: Math.max(a.jornadaDiasActivos ?? 0, it.jornadaDiasActivos ?? 0) } : {}),
            ...(a.viajesDia != null || it.viajesDia != null ? { viajesDia: (a.viajesDia ?? 0) + (it.viajesDia ?? 0) } : {}),
            ...(a.viajesNoche != null || it.viajesNoche != null ? { viajesNoche: (a.viajesNoche ?? 0) + (it.viajesNoche ?? 0) } : {}),
            ...(a.pesoDiaKg != null || it.pesoDiaKg != null ? { pesoDiaKg: r2((a.pesoDiaKg ?? 0) + (it.pesoDiaKg ?? 0)) } : {}),
            ...(a.pesoNocheKg != null || it.pesoNocheKg != null ? { pesoNocheKg: r2((a.pesoNocheKg ?? 0) + (it.pesoNocheKg ?? 0)) } : {}),
            ...(a.acarreoDiasActivos != null || it.acarreoDiasActivos != null ? { acarreoDiasActivos: Math.max(a.acarreoDiasActivos ?? 0, it.acarreoDiasActivos ?? 0) } : {}),
          };
        }
      } else {
        b.lista.push(item);
      }
    };
    for (const f of elegidasConCamiones) {
      if (op.agruparPor === 'frente' && f.acarreoPorFrente && Object.keys(f.acarreoPorFrente).length > 0) {
        const tieneMaq = (f.montos.jornadas ?? 0) !== 0 || (f.montos.horometros ?? 0) !== 0
          || (f.cant?.jornadas ?? 0) !== 0 || (f.cant?.horometros ?? 0) !== 0;
        if (tieneMaq) {
          agregarAlBloque(porBloques.clave(f), {
            ...f,
            montos: { jornadas: f.montos.jornadas, horometros: f.montos.horometros },
            cant: f.cant ? { jornadas: f.cant.jornadas, horometros: f.cant.horometros } : undefined,
            desgloseTurnos: f.desgloseTurnos
              ? {
                  horoDia: f.desgloseTurnos.horoDia,
                  horoNoche: f.desgloseTurnos.horoNoche,
                  horoDiasActivos: f.desgloseTurnos.horoDiasActivos,
                  jornadaDia: f.desgloseTurnos.jornadaDia,
                  jornadaNoche: f.desgloseTurnos.jornadaNoche,
                  jornadaDiasActivos: f.desgloseTurnos.jornadaDiasActivos,
                }
              : undefined,
            acarreoPorFrente: undefined,
          });
        }
        const descPesoViajes = (f.descartadoPorPeso?.viajes ?? 0) !== 0;
        const descJor = (f.descartadoPorJornada?.peso ?? 0) !== 0 || (f.descartadoPorJornada?.viajes ?? 0) !== 0;
        for (const [frNom, sl] of Object.entries(f.acarreoPorFrente)) {
          const mp = descJor ? 0 : r2(sl.peso ?? 0);
          const cp = descJor ? 0 : r2(sl.pesoKg ?? 0);
          const tienePesoEnFrente = mp !== 0 || cp !== 0;
          const ocultarViajesPorPeso = descPesoViajes || descJor || (op.seleccionAutomatica && op.fuentes.peso === 'suma' && tienePesoEnFrente);
          const mv = ocultarViajesPorPeso ? 0 : r2(sl.viajes ?? 0);
          const cv = ocultarViajesPorPeso ? 0 : Math.round(sl.viajesCant ?? 0);
          const tieneAlgo = mv !== 0 || mp !== 0 || cv !== 0 || cp !== 0;
          if (!tieneAlgo) continue;
          const hayTurnosSl = !descJor && (sl.viajesDia != null || sl.viajesNoche != null || sl.pesoDiaKg != null || sl.pesoNocheKg != null);
          agregarAlBloque(frNom || SIN_FRENTE, {
            ...f,
            frente: frNom || SIN_FRENTE,
            sinTarifaAcarreo: f.sinTarifaAcarreo && mp === 0 && mv === 0,
            montos: { ...(mv ? { viajes: mv } : {}), ...(mp ? { peso: mp } : {}) },
            cant: (cv || cp) ? { ...(cv ? { viajes: cv } : {}), ...(cp ? { peso: cp } : {}) } : undefined,
            desgloseTurnos: hayTurnosSl
              ? {
                  viajesDia: Math.round(sl.viajesDia ?? 0),
                  viajesNoche: Math.round(sl.viajesNoche ?? 0),
                  pesoDiaKg: r2(sl.pesoDiaKg ?? 0),
                  pesoNocheKg: r2(sl.pesoNocheKg ?? 0),
                  acarreoDiasActivos: Math.round(sl.diasActivos ?? 0),
                }
              : undefined,
            descartadoPorPeso: undefined,
            descartadoPorJornada: undefined,
            jornadaDescartada: undefined,
            jornadaHorasDescartadas: undefined,
            acarreoPorFrente: undefined,
          });
        }
      } else {
        agregarAlBloque(porBloques.clave(f), f);
      }
    }
    const listaBloques = Array.from(bloques.values()).sort((a, z) => cmpTx(a.nombre, z.nombre));
    const listaParaTotal = op.agruparPor === 'frente' ? listaBloques.flatMap((b) => b.lista) : elegidas;
    const denomDetalleGen = sinPagos
      ? r2(listaParaTotal.reduce((s, f) => s + horasDeFila(f), 0))
      : r2(listaParaTotal.reduce((s, f) => s + totalFila(f, op), 0));
    for (const b of listaBloques) {
      let notaFrente = '';
      const bKeyBloque = claveB(b.nombre);
      const tonFrenteViajes = tonPorFrenteMap.get(bKeyBloque) ?? 0;
      const tonFrenteFilas = r2(
        b.lista.reduce((s, f) => s + (op.fuentes.peso !== 'oculta' ? Number(f.cant?.peso ?? 0) : 0), 0) / 1000,
      );
      const tonRefBloque =
        op.agruparPor === 'frente'
          ? (tonFrenteViajes > 0 ? tonFrenteViajes : tonFrenteFilas)
          : tonGeneralDetalle;
      if (op.agruparPor === 'frente' && (d.viajesTon?.length ?? 0) > 0) {
        const bKey = bKeyBloque;
        const vFrente = (d.viajesTon ?? []).filter((v) => pasaFiltroAcarreoViaje(v, op) && claveB(String(v.frente_nombre ?? '').trim() || SIN_FRENTE) === bKey);
        if (vFrente.length > 0) {
          const kgFis = vFrente.reduce((s, v) => s + (Number(v.peso_neto_kg) > 0 ? Number(v.peso_neto_kg) : 0), 0);
          const tFis = r2(kgFis / 1000);
          const tPag = r2(b.lista.reduce((s, f) => s + Number(f.cant?.peso ?? 0), 0) / 1000);
          const placasEnBloque = new Set(b.lista.map((f) => norm(f.placa || f.code)).filter(Boolean));
          const faltantes = new Map<string, string>();
          for (const v of vFrente) {
            const idKey = norm(v.placa || v.code || '');
            if (idKey && !placasEnBloque.has(idKey)) {
              faltantes.set(idKey, [String(v.code ?? '').trim(), String(v.placa ?? '').trim()].filter(Boolean).join(' · '));
            }
          }
          if (faltantes.size > 0 || (tFis > 0 && Math.abs(tFis - tPag) > 0.05)) {
            if (op.incluirResumenToneladas) {
              notaFrente = `<div class="nota" style="margin:3px 0 8px">🪨 Acarreo total en ${esc(b.nombre)}: <b>${tons(tFis)}</b> (${vFrente.length} viaje${vFrente.length === 1 ? '' : 's'}).</div>`;
            } else {
              const listaFalt = Array.from(faltantes.values()).slice(0, 5).join(', ');
              notaFrente = `<div class="nota" style="margin:3px 0 8px">⚠️ Acarreo físico en ${esc(b.nombre)}: <b>${tons(tFis)}</b> (${vFrente.length} viaje${vFrente.length === 1 ? '' : 's'}).${faltantes.size > 0 ? ` ${faltantes.size} camión(es) sin tarifa activa en este frente no suman $: ${esc(listaFalt)}${faltantes.size > 5 ? '…' : ''}.` : ''}</div>`;
            }
          }
        }
      }
      const resCab = conTurnos ? etiquetaResumenTurnosBloque(b.lista, op, ctxTurnos) : '';
      const cxcBloqueEmp = (hayCxc && op.agruparPor === 'empresa' && !op.sinEmpresas)
        ? cxcAj.porEmpresa.get(norm(b.nombre))
        : undefined;
      let htmlCxcEmp = '';
      if (cxcBloqueEmp && cxcBloqueEmp.cuentas.length > 0) {
        const subOpEmp = r2(b.lista.reduce((s, f) => s + totalFila(f, op), 0));
        const netoEmp = r2(subOpEmp + cxcAj.signo * cxcBloqueEmp.totalCxc);
        const esDesc = cxcAj.modo === 'descontar';
        const sig = esDesc ? '−' : '+';
        htmlCxcEmp = `<table><thead><tr><th>🧰 CxC Servicio / Doc.</th><th>Fecha</th><th>Máquina (Código · Placa)</th><th>Servicio / Concepto</th><th class="r">${esDesc ? 'Descuento' : 'Monto CxC'}</th></tr></thead><tbody>`
          + cxcBloqueEmp.cuentas.map((cx) => `<tr class="cxc-row"><td><b>${esc(cx.codigo)}</b>${cx.documento && cx.documento !== cx.codigo ? ` · ${esc(cx.documento)}` : ''}</td><td>${cx.fecha ? dmy(cx.fecha) : '—'}</td><td>${esc(cx.maquinas || '—')}</td><td>${esc(cx.concepto || 'Servicio')}</td><td class="r b">${sig}${usd(cx.saldo)}</td></tr>`).join('')
          + `<tr class="sub"><td colspan="4">${esDesc ? '➖ Subtotal Cuentas por Cobrar descontadas' : '➕ Subtotal Cuentas por Cobrar sumadas'} — ${esc(b.nombre)} (${cxcBloqueEmp.cuentas.length})</td><td class="r">${sig}${usd(cxcBloqueEmp.totalCxc)}</td></tr>`
          + `<tr class="cxc-neto"><td colspan="4">${esDesc ? '💰 TOTAL NETO A PAGAR' : '💰 TOTAL CONSOLIDADO + CXC'} — ${esc(b.nombre)} (Operación ${usd(subOpEmp)} ${sig} CxC ${usd(cxcBloqueEmp.totalCxc)})</td><td class="r">${usd(netoEmp)}</td></tr></tbody></table>`;
      }
      const filasPintar = op.incluirResumenToneladas ? b.lista.filter((f) => !esFilaCamionAcarreo(f)) : b.lista;
      if (op.incluirResumenToneladas && filasPintar.length === 0 && b.lista.length === 0) continue;
      html += `<h3>${porBloques.icon} ${esc(b.nombre)}${resCab ? ` — ${esc(resCab)}` : ''}</h3><table><thead>${cab}</thead><tbody>${filasPintar.map((f) => filaTd(f, tonRefBloque, denomDetalleGen)).join('')}${filaTotales(b.lista, `Subtotal ${b.nombre}`, 'sub', tonRefBloque, denomDetalleGen, false)}</tbody></table>${notaFrente}${htmlCxcEmp}`;
    }
    if (hayCxc && op.agruparPor === 'empresa' && !op.sinEmpresas) {
      const clavesImpresas = new Set(listaBloques.map((b) => norm(b.nombre)));
      for (const g of cxcAj.porEmpresa.values()) {
        if (clavesImpresas.has(g.claveEmpresa)) continue;
        const esDesc = cxcAj.modo === 'descontar';
        const sig = esDesc ? '−' : '+';
        const netoEmp = r2(cxcAj.signo * g.totalCxc);
        html += `<h3>🏢 ${esc(g.empresa)} — Sin horas/viajes en el rango (solo Cuentas por Cobrar)</h3>`
          + `<table><thead><tr><th>🧰 CxC Servicio / Doc.</th><th>Fecha</th><th>Máquina (Código · Placa)</th><th>Servicio / Concepto</th><th class="r">${esDesc ? 'Descuento' : 'Monto CxC'}</th></tr></thead><tbody>`
          + g.cuentas.map((cx) => `<tr class="cxc-row"><td><b>${esc(cx.codigo)}</b>${cx.documento && cx.documento !== cx.codigo ? ` · ${esc(cx.documento)}` : ''}</td><td>${cx.fecha ? dmy(cx.fecha) : '—'}</td><td>${esc(cx.maquinas || '—')}</td><td>${esc(cx.concepto || 'Servicio')}</td><td class="r b">${sig}${usd(cx.saldo)}</td></tr>`).join('')
          + `<tr class="cxc-neto"><td colspan="4">${esDesc ? '💰 TOTAL NETO' : '💰 TOTAL CXC'} — ${esc(g.empresa)}</td><td class="r">${usd(netoEmp)}</td></tr></tbody></table>`;
      }
    }
    if (elegidas.length > 0 || (op.incluirResumenToneladas && elegidasConCamiones.length > 0)) {
      html += `<table><tbody>${filaTotales(listaParaTotal, hayCxc ? 'TOTAL OPERACIÓN (MAQUINARIA + ACARREO)' : 'TOTAL GENERAL', 'tot', tonGeneralDetalle, denomDetalleGen, true)}</tbody></table>`;
    }
  } else if (elegidas.length > 0 || (op.incluirResumenToneladas && elegidasConCamiones.length > 0)) {
    const denomDetalleGlobal = sinPagos
      ? r2(elegidasConCamiones.reduce((s, f) => s + horasDeFila(f), 0))
      : r2(elegidasConCamiones.reduce((s, f) => s + totalFila(f, op), 0));
    const resCabGlobal = conTurnos ? etiquetaResumenTurnosBloque(elegidasConCamiones, op, ctxTurnos) : '';
    html += `<h3>${op.agruparPor === 'maquina' ? '🚜 Por máquina' : '📋 Todas las máquinas'}${resCabGlobal ? ` — ${esc(resCabGlobal)}` : ''}</h3><table><thead>${cab}</thead><tbody>${elegidas.map((f) => filaTd(f, tonGeneralDetalle, denomDetalleGlobal)).join('')}${filaTotales(elegidas, hayCxc ? 'TOTAL OPERACIÓN (MAQUINARIA + ACARREO)' : 'TOTAL GENERAL', 'tot', tonGeneralDetalle, denomDetalleGlobal, true)}</tbody></table>`;
  }

  if (hayCxc) {
    const esDesc = cxcAj.modo === 'descontar';
    const sig = esDesc ? '−' : '+';
    html += `<h2>🧰 Cuentas por cobrar de servicios ${esDesc ? 'descontadas' : 'incluidas'} (${cxcAj.activas.length})</h2>`;
    html += `<table><thead><tr>${op.sinEmpresas ? '' : '<th>Empresa</th>'}<th>Venta / Documento</th><th>Fecha</th><th>Máquina (Código · Placa)</th><th>Servicio / Concepto</th><th class="r">Total cuenta</th><th class="r">${esDesc ? 'Descuento aplicado' : 'Saldo aplicado'}</th></tr></thead><tbody>`
      + cxcAj.activas.map((cx) => `<tr class="cxc-row">${op.sinEmpresas ? '' : `<td><b>${esc(cx.empresa)}</b></td>`}<td><b>${esc(cx.codigo)}</b>${cx.documento && cx.documento !== cx.codigo ? ` · ${esc(cx.documento)}` : ''}</td><td>${cx.fecha ? dmy(cx.fecha) : '—'}</td><td>${esc(cx.maquinas || '—')}</td><td>${esc(cx.concepto || 'Servicio')}</td><td class="r">${usd(cx.montoOriginal)}</td><td class="r b">${sig}${usd(cx.saldo)}</td></tr>`).join('')
      + `<tr class="sub"><td colspan="${op.sinEmpresas ? 5 : 6}">SUBTOTAL OPERACIÓN (MAQUINARIA + ACARREO)</td><td class="r b">${usd(t.total)}</td></tr>`
      + `<tr class="sub"><td colspan="${op.sinEmpresas ? 5 : 6}">${esDesc ? '➖ MENOS CUENTAS POR COBRAR DE SERVICIOS' : '➕ MÁS CUENTAS POR COBRAR DE SERVICIOS'} (${cxcAj.activas.length})</td><td class="r b">${sig}${usd(cxcAj.totalCxc)}</td></tr>`
      + `<tr class="tot"><td colspan="${op.sinEmpresas ? 5 : 6}">${esDesc ? '💰 TOTAL GENERAL NETO A PAGAR' : '💰 TOTAL GENERAL CONSOLIDADO + CUENTAS POR COBRAR'}</td><td class="r b">${usd(cxcAj.totalFinal)}</td></tr></tbody></table>`;
  }

  return `${html}</div>`;
}

export function subtituloConsolidado(d: { desde: string; hasta: string }, op: OpcionesConsolidado, filtrado: boolean): string {
  // 🏗️🚛 Con columnas agrupadas (o horas unificadas sin íconos), el membrete habla de maquinaria y acarreo.
  const fuentes = (op.columnasPorGrupo || op.unificarHorasSinIconos
    ? columnasPapel(op).filter((c) => !c.ref).map((c) => (GRUPOS_META[c.k as GrupoKey]?.label ?? FUENTES_META[c.k as FuenteKey]?.label ?? c.titulo).toLowerCase())
    : fuentesQueSuman(op).map((k) => FUENTES_META[k].label.toLowerCase())).join(' + ') || 'sin fuentes que sumen';
  const soloH = op.sinPagos ? ' · SOLO HORAS (sin pagos)' : '';
  return `Del ${dmy(d.desde)} al ${dmy(d.hasta)} · ${fuentes}${soloH}${filtrado ? ' · FILTRADO' : ''}`;
}

/** Lo cambiado va en el NOMBRE del archivo, nunca en el papel (regla de la casa). */
export function sufijoArchivoConsolidado(op: OpcionesConsolidado): string {
  const partes: string[] = [];
  for (const k of FUENTES_ORDEN) {
    if (op.fuentes[k] === 'oculta') partes.push(`sin ${FUENTES_META[k].label.toLowerCase()}`);
    else if (op.fuentes[k] === 'muestra') partes.push(`${FUENTES_META[k].label.toLowerCase()} sin sumar`);
  }
  if (op.agruparPor !== 'empresa') {
    partes.push({ maquina: 'por máquina', global: 'global', categoria: 'por categoría', frente: 'por frente', encargado: 'por encargado' }[op.agruparPor]);
  }
  if (op.sinEmpresas) partes.push('sin empresas');
  // 🏗️🚛 Las columnas nacen agrupadas (22-oct): volver a una por fuente va al NOMBRE.
  if (!op.columnasPorGrupo) partes.push('columnas por fuente');
  // 🤖 Apagar la selección automática cambia la PLATA del papel: va al nombre.
  //    (21-oct-2026, tarde: ahora también re-suma lo que el peso descartaba.)
  if (!op.seleccionAutomatica) partes.push('sumando todas las fuentes');
  if ((op.soloMaquinas ?? []).length) partes.push(`solo ${(op.soloMaquinas ?? []).length} máquina(s)`);
  const emps = (op.soloEmpresas ?? []).map((e) => e.trim()).filter(Boolean);
  // Con UNA empresa el archivo dice CUÁL — ese es el papel que se le manda a esa empresa.
  if (emps.length === 1) partes.push(`solo ${emps[0]}`);
  else if (emps.length > 1) partes.push(`solo ${emps.length} empresas`);
  const cats = (op.soloCategorias ?? []).map((e) => e.trim()).filter(Boolean);
  if (cats.length === 1) partes.push(`solo ${cats[0].toLowerCase()}`);
  else if (cats.length > 1) partes.push(`solo ${cats.length} categorías`);
  const fts = (op.soloFrentes ?? []).map((e) => e.trim()).filter(Boolean);
  if (fts.length === 1) partes.push(`solo ${fts[0]}`);
  else if (fts.length > 1) partes.push(`solo ${fts.length} frentes`);
  const exFts = (op.excluirFrentesAcarreo ?? []).map((e) => e.trim()).filter(Boolean);
  if (exFts.length === 1) {
    partes.push(op.excluirMaquinariaDeFrentesExcluidos ? `sin ${exFts[0]} (maq. y viajes)` : `sin viajes de ${exFts[0]}`);
  } else if (exFts.length > 1) {
    partes.push(op.excluirMaquinariaDeFrentesExcluidos ? `sin ${exFts.length} frentes (maq. y viajes)` : `sin viajes de ${exFts.length} frentes`);
  }
  const encs = (op.soloEncargados ?? []).map((e) => e.trim()).filter(Boolean);
  if (encs.length === 1) partes.push(`solo ${encs[0].toLowerCase()}`);
  else if (encs.length > 1) partes.push(`solo ${encs.length} encargados`);
  if (op.incluirCamionesAcarreo && (emps.length > 0 || cats.length > 0 || encs.length > 0)) {
    partes.push('con camiones de acarreo');
  }
  const ests = (op.soloEstados ?? []).map((e) => e.trim()).filter(Boolean);
  if (ests.length === 1) partes.push(`solo ${ests[0].toLowerCase()}`);
  else if (ests.length > 1) partes.push(`solo ${ests.length} estados`);
  if (op.sinPagos) partes.push('solo horas');
  if (op.sinTitulo) partes.push('sin título');
  // 🕐 Camiones con peso pasados a jornada: cambia la PLATA, va al nombre.
  const nJor = (op.camionesPorJornada ?? []).length;
  if (op.seleccionAutomatica && nJor > 0) partes.push(`${nJor} camión(es) con peso por jornada`);
  // 🔁 El relleno por día CAMBIA LA PLATA (22-oct-2026): va al nombre. El aviso
  // de huecos no suma ni descuenta nada — apagarlo no se anuncia en el papel,
  // pero sí en el nombre (regla de la casa: lo cambiado se dice ahí).
  if (op.seleccionAutomatica && op.rellenoAutomaticoDia) partes.push('con relleno automático por día');
  if (!op.avisoHuecosHorometro) partes.push('sin aviso de huecos');
  if (op.cuadroResumenFrentes) partes.push('con resumen por frente');
  if (op.cuadroCostoResumen && !op.sinPagos) partes.push('con cuadro resumen de costo');
  if (op.incluirResumenToneladas) partes.push(`resumen toneladas (${op.resumenToneladasMaterial ?? 'ambos'})`);
  if (op.soloResumenEjecutivo) partes.push('solo resumen ejecutivo');
  if (!op.resumen && !op.soloResumenEjecutivo) partes.push('sin resumen');
  // 📅 El día por día y sus columnas: lo apagado va al NOMBRE, no al papel.
  if (!op.tablaDiaria) partes.push('sin tabla diaria');
  if (!op.graficoDiario) partes.push('sin gráfico');
  if (op.tablaDiaria) {
    if (op.sinDiaSemana) partes.push('sin día de la semana');
    if (op.sinMaquinasDia) partes.push('sin columna de máquinas');
    if (op.sinToneladasDia) partes.push('sin toneladas por día');
    if (op.sinCostoTonDia) partes.push('sin $/t por día');
  }
  if (op.sinCantidades) partes.push('sin cantidades');
  if (op.unificarHorasSinIconos) partes.push('horas sumadas sin iconos');
  if (op.sinCostoOperativoTon) partes.push('sin costo operativo por tonelada');
  else if (op.costoOperativoTonSoloMaquinaria && !op.sinPagos) partes.push('costo por ton solo maquinaria');
  if (op.sinParticipacionPorcentual) partes.push('sin participación porcentual');
  if (op.desgloseTurnos && op.promedioEquipo) partes.push('con día-noche y promedio');
  else if (op.desgloseTurnos) partes.push('con día-noche');
  else if (op.promedioEquipo) partes.push('con promedio');
  const tm = op.tipoMaterial ?? 'escombros';
  if (tm === 'triturado') partes.push('solo triturado');
  else if (tm === 'ambos') partes.push('escombros y triturado');
  const fmtsSel = (op.soloFormatosTicket ?? []).map((x) => x.trim()).filter(Boolean);
  if (fmtsSel.length === 1) partes.push(`formato ${fmtsSel[0]}`);
  else if (fmtsSel.length > 1) partes.push(`${fmtsSel.length} formatos de ticket`);
  const sentsSel = (op.soloSentidosViaje ?? []).map((x) => x.trim()).filter(Boolean);
  if (sentsSel.length === 1) partes.push(`sentido ${sentsSel[0].toLowerCase()}`);
  else if (sentsSel.length > 1) partes.push(`${sentsSel.length} sentidos`);
  if (!op.sinPagos && (op.cxcAplicadasCount ?? 0) > 0) {
    partes.push(op.modoCxc === 'descontar' ? 'con CxC descontadas' : 'con CxC sumadas');
  }
  return partes.length ? ` (${partes.join(', ')})` : '';
}

// ── ☀️🌙📊 MÉTRICAS DE TURNO (DÍA / NOCHE / TOTAL) Y PROMEDIO POR EQUIPO ─────
export type ContextoTurnosConsolidado = {
  diasPeriodo?: number;
  tonPorFrente?: ReadonlyMap<string, number>;
  idxFrentes?: IndiceFrentes;
};

export type MetricasTurnosFila = {
  tieneHoras: boolean;
  tieneDesgloseHoras: boolean;
  horasDia: number;
  horasNoche: number;
  horasTotal: number;
  diasActivosMaq: number;
  tieneAcarreo: boolean;
  tieneDesgloseAcarreo: boolean;
  viajesDia: number;
  viajesNoche: number;
  viajesTotal: number;
  pesoDiaTon: number;
  pesoNocheTon: number;
  pesoTotalTon: number;
  diasActivosAcarreo: number;
  promedioPrincipal: string;
  promedioSecundario: string;
  promTonPorViaje: number | null;
  promHorasPorDia: number | null;
  promTonPorHoraFrente: number | null;
  htmlDia: string;
  htmlNoche: string;
  htmlTotal: string;
};

const fmtNum = (n: number) => r2(n).toLocaleString('es-VE', { maximumFractionDigits: 2 });

export function metricasTurnosFila(
  f: FilaConsolidada,
  op: OpcionesConsolidado,
  ctx?: ContextoTurnosConsolidado,
): MetricasTurnosFila {
  const suman = fuentesQueSuman(op);
  const activas = suman.length ? suman : fuentesVisibles(op);
  const usaHoro = activas.includes('horometros');
  const usaJor = activas.includes('jornadas');
  const usaViajes = activas.includes('viajes');
  const usaPeso = activas.includes('peso');

  const hH = usaHoro ? r2(f.cant?.horometros ?? 0) : 0;
  const hJ = usaJor ? r2(f.cant?.jornadas ?? 0) : 0;
  const horasTotal = r2(hH + hJ);
  const dt = f.desgloseTurnos;

  const hayDtH = hH === 0 || (dt != null && (dt.horoDia != null || dt.horoNoche != null));
  const hayDtJ = hJ === 0 || (dt != null && (dt.jornadaDia != null || dt.jornadaNoche != null));
  const tieneDesgloseHoras = dt != null && hayDtH && hayDtJ && horasTotal > 0;

  let horasDia = 0;
  let horasNoche = 0;
  if (tieneDesgloseHoras) {
    const hd = hH > 0 ? Math.min(hH, Math.max(0, r2(dt?.horoDia ?? 0))) : 0;
    const hn = hH > 0 ? r2(hH - hd) : 0;
    const jd = hJ > 0 ? Math.min(hJ, Math.max(0, r2(dt?.jornadaDia ?? 0))) : 0;
    const jn = hJ > 0 ? r2(hJ - jd) : 0;
    horasDia = r2(hd + jd);
    horasNoche = r2(hn + jn);
  }
  const diasActivosMaq = f.rellenadoSinSolape
    ? (usaHoro ? (dt?.horoDiasActivos ?? 0) : 0) + (usaJor ? (dt?.jornadaDiasActivos ?? 0) : 0)
    : Math.max(usaHoro ? (dt?.horoDiasActivos ?? 0) : 0, usaJor ? (dt?.jornadaDiasActivos ?? 0) : 0);

  const puedeAc = usaViajes || usaPeso;
  const tieneDtAc = puedeAc && dt != null && (dt.viajesDia != null || dt.viajesNoche != null || dt.pesoDiaKg != null || dt.pesoNocheKg != null);
  const viajesDia = tieneDtAc ? Math.max(0, Math.round(dt?.viajesDia ?? 0)) : 0;
  const viajesNoche = tieneDtAc ? Math.max(0, Math.round(dt?.viajesNoche ?? 0)) : 0;
  const viajesTotal = tieneDtAc
    ? viajesDia + viajesNoche
    : (usaViajes ? Math.max(0, Math.round(f.cant?.viajes ?? 0)) : 0);

  const kgTotal = usaPeso && (f.cant?.peso ?? 0) > 0
    ? r2(f.cant!.peso!)
    : (tieneDtAc && usaViajes ? r2((dt?.pesoDiaKg ?? 0) + (dt?.pesoNocheKg ?? 0)) : 0);
  const kgDia = tieneDtAc && kgTotal > 0 ? Math.min(kgTotal, Math.max(0, r2(dt?.pesoDiaKg ?? 0))) : 0;
  const kgNoche = tieneDtAc && kgTotal > 0 ? r2(kgTotal - kgDia) : 0;

  const pesoTotalTon = r2(kgTotal / 1000);
  const pesoDiaTon = r2(kgDia / 1000);
  const pesoNocheTon = r2(kgNoche / 1000);
  const tieneHoras = horasTotal > 0;
  const tieneAcarreo = viajesTotal > 0 || pesoTotalTon > 0;
  const tieneDesgloseAcarreo = tieneDtAc && tieneAcarreo;
  const diasActivosAcarreo = tieneDtAc ? Math.max(0, Math.round(dt?.acarreoDiasActivos ?? 0)) : 0;

  const diasP = Math.max(1, ctx?.diasPeriodo ?? 1);
  let promTonPorViaje: number | null = null;
  let promHorasPorDia: number | null = null;
  let promTonPorHoraFrente: number | null = null;
  let promedioPrincipal = '';
  let promedioSecundario = '';

  if (tieneAcarreo && !tieneHoras) {
    if (pesoTotalTon > 0 && viajesTotal > 0) {
      promTonPorViaje = r2(pesoTotalTon / viajesTotal);
      promedioPrincipal = `${tons(promTonPorViaje)}/viaje`;
      if (diasP > 1) {
        promedioSecundario = `${fmtNum(viajesTotal / diasP)} v/día · ${tons(r2(pesoTotalTon / diasP))}/día`;
      }
    } else if (viajesTotal > 0) {
      promedioPrincipal = `${fmtNum(viajesTotal / diasP)} viajes/día`;
    } else if (pesoTotalTon > 0) {
      promedioPrincipal = `${tons(r2(pesoTotalTon / diasP))}/día`;
    }
  } else if (tieneHoras) {
    promHorasPorDia = r2(horasTotal / diasP);
    if (diasP === 1) {
      const turnosTrab = tieneDesgloseHoras ? (horasDia > 0 ? 1 : 0) + (horasNoche > 0 ? 1 : 0) : 0;
      if (turnosTrab === 2) {
        promedioPrincipal = `${fmtNum(horasTotal / 2)} h/turno`;
        promedioSecundario = `2 turnos (${fmtNum(horasTotal)} h/día)`;
      } else {
        promedioPrincipal = `${fmtNum(horasTotal)} h/día`;
      }
    } else {
      promedioPrincipal = `${fmtNum(promHorasPorDia)} h/día`;
      if (diasActivosMaq > 0 && diasActivosMaq < diasP) {
        promedioSecundario = `${fmtNum(horasTotal / diasActivosMaq)} h/día act. (${diasActivosMaq} d)`;
      }
    }
    if (!esCamionDeViajes(f.code) && ctx?.tonPorFrente) {
      const fk = ctx.idxFrentes ? ctx.idxFrentes.clave(frenteDe(f)) : norm(frenteDe(f));
      const tonFr = ctx.tonPorFrente.get(fk) ?? 0;
      if (tonFr > 0) {
        promTonPorHoraFrente = r2(tonFr / horasTotal);
        const txTh = `${tons(promTonPorHoraFrente)}/h frente`;
        promedioSecundario = promedioSecundario ? `${promedioSecundario} · ${txTh}` : txTh;
      }
    }
    if (tieneAcarreo && pesoTotalTon > 0 && viajesTotal > 0) {
      promTonPorViaje = r2(pesoTotalTon / viajesTotal);
      const txTv = `${tons(promTonPorViaje)}/viaje`;
      promedioSecundario = promedioSecundario ? `${promedioSecundario} · ${txTv}` : txTv;
    }
  }

  // HTML de las 3 celdas de turno (Día, Noche, Total)
  const partesDia: string[] = [];
  const partesNoche: string[] = [];
  const partesTotal: string[] = [];

  if (tieneHoras) {
    if (tieneDesgloseHoras) {
      if (horasDia > 0) partesDia.push(`${fmtNum(horasDia)} h`);
      if (horasNoche > 0) partesNoche.push(`${fmtNum(horasNoche)} h`);
    }
    partesTotal.push(`${fmtNum(horasTotal)} h`);
  }
  if (tieneAcarreo) {
    if (tieneDesgloseAcarreo) {
      if (viajesDia > 0) {
        partesDia.push(`${viajesDia} viaje${viajesDia === 1 ? '' : 's'}${pesoDiaTon > 0 ? `<div class="q">${esc(tons(pesoDiaTon))}</div>` : ''}`);
      } else if (pesoDiaTon > 0) {
        partesDia.push(esc(tons(pesoDiaTon)));
      }
      if (viajesNoche > 0) {
        partesNoche.push(`${viajesNoche} viaje${viajesNoche === 1 ? '' : 's'}${pesoNocheTon > 0 ? `<div class="q">${esc(tons(pesoNocheTon))}</div>` : ''}`);
      } else if (pesoNocheTon > 0) {
        partesNoche.push(esc(tons(pesoNocheTon)));
      }
    }
    if (viajesTotal > 0 && pesoTotalTon > 0) {
      partesTotal.push(`${viajesTotal} viaje${viajesTotal === 1 ? '' : 's'}<div class="q">${esc(tons(pesoTotalTon))}</div>`);
    } else if (viajesTotal > 0) {
      partesTotal.push(`${viajesTotal} viaje${viajesTotal === 1 ? '' : 's'}`);
    } else if (pesoTotalTon > 0) {
      partesTotal.push(esc(tons(pesoTotalTon)));
    }
  }

  return {
    tieneHoras,
    tieneDesgloseHoras,
    horasDia,
    horasNoche,
    horasTotal,
    diasActivosMaq,
    tieneAcarreo,
    tieneDesgloseAcarreo,
    viajesDia,
    viajesNoche,
    viajesTotal,
    pesoDiaTon,
    pesoNocheTon,
    pesoTotalTon,
    diasActivosAcarreo,
    promedioPrincipal,
    promedioSecundario,
    promTonPorViaje,
    promHorasPorDia,
    promTonPorHoraFrente,
    htmlDia: partesDia.length ? partesDia.join('<br/>') : '—',
    htmlNoche: partesNoche.length ? partesNoche.join('<br/>') : '—',
    htmlTotal: partesTotal.length ? partesTotal.join('<br/>') : '—',
  };
}

export type ResumenTurnosGrupo = {
  maquinasHoras: number;
  camionesAcarreo: number;
  horasDia: number;
  horasNoche: number;
  horasTotal: number;
  hayDesgloseHoras: boolean;
  viajesDia: number;
  viajesNoche: number;
  viajesTotal: number;
  pesoDiaTon: number;
  pesoNocheTon: number;
  pesoTotalTon: number;
  hayDesgloseAcarreo: boolean;
  promTonPorViaje: number | null;
  promHorasPorDia: number | null;
  htmlDia: string;
  htmlNoche: string;
  htmlTotal: string;
  htmlPromedio: string;
};

export function resumenTurnosLista(
  lista: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  ctx?: ContextoTurnosConsolidado,
): ResumenTurnosGrupo {
  let maquinasHoras = 0, camionesAcarreo = 0;
  let horasDia = 0, horasNoche = 0, horasTotal = 0, hayDesgloseHoras = false;
  let viajesDia = 0, viajesNoche = 0, viajesTotal = 0, hayDesgloseAcarreo = false;
  let pesoDiaTon = 0, pesoNocheTon = 0, pesoTotalTon = 0;

  for (const f of lista) {
    const m = metricasTurnosFila(f, op, ctx);
    if (m.tieneHoras) {
      maquinasHoras += 1;
      horasTotal = r2(horasTotal + m.horasTotal);
      if (m.tieneDesgloseHoras) {
        hayDesgloseHoras = true;
        horasDia = r2(horasDia + m.horasDia);
        horasNoche = r2(horasNoche + m.horasNoche);
      }
    }
    if (m.tieneAcarreo) {
      camionesAcarreo += 1;
      viajesTotal += m.viajesTotal;
      pesoTotalTon = r2(pesoTotalTon + m.pesoTotalTon);
      if (m.tieneDesgloseAcarreo) {
        hayDesgloseAcarreo = true;
        viajesDia += m.viajesDia;
        viajesNoche += m.viajesNoche;
        pesoDiaTon = r2(pesoDiaTon + m.pesoDiaTon);
        pesoNocheTon = r2(pesoNocheTon + m.pesoNocheTon);
      }
    }
  }

  const diasP = Math.max(1, ctx?.diasPeriodo ?? 1);
  const promTonPorViaje = pesoTotalTon > 0 && viajesTotal > 0 ? r2(pesoTotalTon / viajesTotal) : null;
  const promHorasPorDia = horasTotal > 0 ? r2(horasTotal / diasP) : null;

  const pDia: string[] = [];
  const pNoche: string[] = [];
  const pTotal: string[] = [];
  const pProm: string[] = [];

  if (horasTotal > 0) {
    if (hayDesgloseHoras) {
      if (horasDia > 0) pDia.push(`${fmtNum(horasDia)} h`);
      if (horasNoche > 0) pNoche.push(`${fmtNum(horasNoche)} h`);
    }
    pTotal.push(`${fmtNum(horasTotal)} h`);
    if (promHorasPorDia != null) {
      pProm.push(`${fmtNum(promHorasPorDia)} h/día`);
    }
  }
  if (viajesTotal > 0 || pesoTotalTon > 0) {
    if (hayDesgloseAcarreo) {
      if (viajesDia > 0) pDia.push(`${viajesDia} viaje${viajesDia === 1 ? '' : 's'}${pesoDiaTon > 0 ? `<div class="q">${esc(tons(pesoDiaTon))}</div>` : ''}`);
      else if (pesoDiaTon > 0) pDia.push(esc(tons(pesoDiaTon)));
      if (viajesNoche > 0) pNoche.push(`${viajesNoche} viaje${viajesNoche === 1 ? '' : 's'}${pesoNocheTon > 0 ? `<div class="q">${esc(tons(pesoNocheTon))}</div>` : ''}`);
      else if (pesoNocheTon > 0) pNoche.push(esc(tons(pesoNocheTon)));
    }
    if (viajesTotal > 0 && pesoTotalTon > 0) {
      pTotal.push(`${viajesTotal} viaje${viajesTotal === 1 ? '' : 's'}<div class="q">${esc(tons(pesoTotalTon))}</div>`);
    } else if (viajesTotal > 0) {
      pTotal.push(`${viajesTotal} viaje${viajesTotal === 1 ? '' : 's'}`);
    } else if (pesoTotalTon > 0) {
      pTotal.push(esc(tons(pesoTotalTon)));
    }
    if (promTonPorViaje != null) {
      pProm.push(`${esc(tons(promTonPorViaje))}/viaje`);
    } else if (viajesTotal > 0) {
      pProm.push(`${fmtNum(viajesTotal / diasP)} viajes/día`);
    }
  }

  return {
    maquinasHoras,
    camionesAcarreo,
    horasDia,
    horasNoche,
    horasTotal,
    hayDesgloseHoras,
    viajesDia,
    viajesNoche,
    viajesTotal,
    pesoDiaTon,
    pesoNocheTon,
    pesoTotalTon,
    hayDesgloseAcarreo,
    promTonPorViaje,
    promHorasPorDia,
    htmlDia: pDia.length ? pDia.join('<br/>') : '—',
    htmlNoche: pNoche.length ? pNoche.join('<br/>') : '—',
    htmlTotal: pTotal.length ? pTotal.join('<br/>') : '—',
    htmlPromedio: pProm.length ? pProm.join('<br/>') : '—',
  };
}

/**
 * Resumen estilo cabecera («10 viaje(s) · 10 camión(es) · ☀️ Día 10 · 🌙 Noche 0 · A pagar 302,60 t»
 * o «6 máquina(s) · ☀️ Día 60,02 h · 🌙 Noche 39 h · Total 99,02 h») para el `<h3>` de cada bloque.
 */
export function etiquetaResumenTurnosBloque(
  lista: readonly FilaConsolidada[],
  op: OpcionesConsolidado,
  ctx?: ContextoTurnosConsolidado,
): string {
  const r = resumenTurnosLista(lista, op, ctx);
  const tramos: string[] = [];
  if (r.horasTotal > 0) {
    const base = `${r.maquinasHoras} máquina(s)`;
    const dn = r.hayDesgloseHoras ? ` · ☀️ Día ${fmtNum(r.horasDia)} h · 🌙 Noche ${fmtNum(r.horasNoche)} h` : '';
    tramos.push(`${base}${dn} · Total ${fmtNum(r.horasTotal)} h`);
  }
  if (r.viajesTotal > 0 || r.pesoTotalTon > 0) {
    const partesAc: string[] = [];
    if (r.viajesTotal > 0) partesAc.push(`${r.viajesTotal} viaje(s)`);
    partesAc.push(`${r.camionesAcarreo} camión(es)`);
    if (r.hayDesgloseAcarreo && r.viajesTotal > 0) {
      partesAc.push(`☀️ Día ${r.viajesDia} · 🌙 Noche ${r.viajesNoche}`);
    }
    if (r.pesoTotalTon > 0) partesAc.push(`A pagar ${tons(r.pesoTotalTon)}`);
    tramos.push(partesAc.join(' · '));
  }
  return tramos.join('  |  ');
}

export function nombreArchivoConsolidado(desde: string, hasta: string, op: OpcionesConsolidado): string {
  const base = op.tituloDoc?.trim()
    ? op.tituloDoc.trim().replace(/[\\/:*?"<>|]/g, ' ')
    : op.sinPagos ? 'Reporte de horas trabajadas' : 'Reporte consolidado de pagos';
  return `${base} ${dmy(desde).replace(/\//g, '-')} a ${dmy(hasta).replace(/\//g, '-')}${sufijoArchivoConsolidado(op)}`;
}


/**
 * Resuelve las horas DIA/NOCHE de un día para exportación consolidada.
 * Respeta la regla del consolidado: prioridad horómetro y, si se activa,
 * relleno con jornada solo en los turnos/días sin horómetro.
 *
 * Nota: cuando ambos turnos están cubiertos por horómetro y no hay desglose
 * día/noche disponible, el total de horómetro se coloca en DIA para no inventar
 * una división falsa.
 */
export function resolverHorasConsolidadoDia(input: {
  horoDiaCubierto: boolean;
  horoNocheCubierto: boolean;
  horoHorasTotal: number;
  jornadaSoloDiaHoras: number;
  jornadaSoloNocheHoras: number;
  rellenoAutomaticoDia: boolean;
  rellenoPorTurnoSuelto?: boolean;
}): { dia: number; noche: number } {
  const totalH = Math.max(0, Number(input.horoHorasTotal) || 0);
  let horoDia = 0;
  let horoNoche = 0;
  if (input.horoDiaCubierto && input.horoNocheCubierto) {
    horoDia = totalH;
    horoNoche = 0;
  } else if (input.horoDiaCubierto) {
    horoDia = totalH;
  } else if (input.horoNocheCubierto) {
    horoNoche = totalH;
  }

  const jDia = Math.max(0, Number(input.jornadaSoloDiaHoras) || 0);
  const jNoche = Math.max(0, Number(input.jornadaSoloNocheHoras) || 0);

  if (input.rellenoAutomaticoDia) {
    if (input.rellenoPorTurnoSuelto) {
      if (input.horoDiaCubierto && !input.horoNocheCubierto) return { dia: r2(horoDia), noche: r2(jNoche) };
      if (!input.horoDiaCubierto && input.horoNocheCubierto) return { dia: r2(jDia), noche: r2(horoNoche) };
      if (!input.horoDiaCubierto && !input.horoNocheCubierto) return { dia: r2(jDia), noche: r2(jNoche) };
      return { dia: r2(horoDia), noche: r2(horoNoche) };
    }
    if (!input.horoDiaCubierto && !input.horoNocheCubierto && totalH <= 0) {
      return { dia: r2(jDia), noche: r2(jNoche) };
    }
    return { dia: r2(horoDia), noche: r2(horoNoche) };
  }

  // Sin relleno: se mantiene horómetro (prioridad). Jornadas solas no rellenan.
  return { dia: r2(horoDia), noche: r2(horoNoche) };
}
