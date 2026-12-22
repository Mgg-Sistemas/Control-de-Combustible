// PAGO DE VIAJES · EL PDF CON OPCIONES (21-sep-2026).
//
// Pedido del cliente: «que los pagos de viajes, el pdf, lo pueda sacar por ubicación y
// obra, también que yo pueda seleccionar la obra y que me salga solo esa obra, que
// también lo pueda sacar por la empresa o empresas que seleccione, además que para ese
// pdf pueda ocultarle o que le salgan esas opciones» (las pastillas del Conteo de
// equipos: marca, modelo, serial/placa, encargado, metros cúbicos, nombre de empresas,
// listado por equipo, cantidad por tipo, cantidad por clasificación, alcance).
//
// ⭐ ESTE ARCHIVO NO CALCULA PLATA. Recibe las líneas que ya salieron de
//    `calcularPagoViajes` (pagoViajes.ts) con su monto puesto, y solo las FILTRA, las
//    AGRUPA y las PINTA. Así el PDF no puede dar un centavo distinto a la tarjeta: son
//    las mismas líneas. Dos maneras de calcular el mismo pago es como se termina
//    discutiendo una factura.
//
// ⭐ FILTRAR ≠ OCULTAR. Los filtros (empresas, obras) cambian QUÉ viajes entran y por
//    tanto el total. Las pastillas 🚫 solo esconden columnas o cuadros: el total no se
//    mueve. El cuadro de «Alcance» escribe siempre los filtros, para que un papel
//    filtrado no se lea como el pago completo.
//
// ⚠️ LO NUEVO ENTRA APAGADO (regla de la casa). `OPCIONES_PAGO_COMO_ANTES` deja el papel
//    igual al que salía hasta hoy: quien ya lo usa no se encuentra con otra hoja de un
//    día para otro. Marca, modelo, placa, encargado, m³, los cuadros por tipo y por
//    zona y el alcance se ENCIENDEN a pedido.
import type { LineaViaje, MotivoSinPago, PagoViajesGrupo } from './pagoViajes';
import type { UnidadTarifaViaje } from './tarifaViajeUnidad';

const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
/** El TIPO DE VIAJE de una línea (misma regla que `tipoDeViajePago` en
 *  pagoViajes.ts, copiada a propósito: este archivo solo importa TIPOS para
 *  que su prueba lo cargue solo, sin resolver módulos). null = viaje normal. */
const tipoDeLinea = (l: LineaViaje): string | null => limpio(l.viaje?.tipo_viaje_nombre) || null;
const redondear = (n: number) => Math.round(n * 100) / 100;

// ── LAS PASTILLAS ───────────────────────────────────────────────────────────

export type OpcionesPagoViajes = {
  sinMarca: boolean;
  sinModelo: boolean;
  sinPlaca: boolean;
  sinEncargado: boolean;
  /** Sin los m³: el de cada viaje del camión y el total del renglón. */
  sinCubicaje: boolean;
  /** Sin el NOMBRE de las empresas: salen como «Empresa 1», «Empresa 2»… */
  sinEmpresas: boolean;
  /** Sin el listado camión por camión (queda solo el resumen). */
  sinListado: boolean;
  /** Sin el cuadro de cantidad por tipo de equipo. */
  sinTipos: boolean;
  /** Sin el cuadro de cantidad por zona de pago (este / oeste). */
  sinZonas: boolean;
  /** Sin el cuadro de cantidad por TIPO DE VIAJE (26-sep-2026: «Oeste → Este»…). */
  sinTipoViaje: boolean;
  /** Sin la columna del FRENTE de trabajo en el listado (28-sep-2026). */
  sinFrente: boolean;
  /** Sin el cuadro de alcance del final (qué filtros se aplicaron). */
  sinAlcance: boolean;
};

/** Todo a la vista. */
export const OPCIONES_PAGO_COMPLETO: OpcionesPagoViajes = {
  sinMarca: false, sinModelo: false, sinPlaca: false, sinEncargado: false, sinCubicaje: false,
  sinEmpresas: false, sinListado: false, sinTipos: false, sinZonas: false, sinTipoViaje: false, sinFrente: false, sinAlcance: false,
};

/** El papel de siempre: lo que salía antes de que existieran las pastillas. */
export const OPCIONES_PAGO_COMO_ANTES: OpcionesPagoViajes = {
  sinMarca: true, sinModelo: true, sinPlaca: true, sinEncargado: true, sinCubicaje: true,
  sinEmpresas: false, sinListado: false, sinTipos: true, sinZonas: true, sinTipoViaje: true, sinFrente: true, sinAlcance: true,
};

/** Mismo orden y mismos rótulos que las pastillas del Conteo de equipos: el cliente las
 *  pidió mostrando esa pantalla. «Por clasificación» acá es «por zona», que es la
 *  clasificación con la que se paga un viaje. */
export const PASTILLAS_PAGO: { key: keyof OpcionesPagoViajes; chip: string; largo: string; archivo: string }[] = [
  { key: 'sinMarca', chip: '🚫 Marca', largo: 'marca', archivo: 'sin marca' },
  { key: 'sinModelo', chip: '🚫 Modelo', largo: 'modelo', archivo: 'sin modelo' },
  { key: 'sinPlaca', chip: '🚫 Serial / Placa', largo: 'serial/placa', archivo: 'sin placa' },
  { key: 'sinEncargado', chip: '🚫 Encargado', largo: 'encargado', archivo: 'sin encargado' },
  { key: 'sinCubicaje', chip: '🚫 Metros cúbicos', largo: 'metros cúbicos', archivo: 'sin m3' },
  { key: 'sinEmpresas', chip: '🚫 Nombre de empresas', largo: 'nombres de empresas', archivo: 'sin empresas' },
  { key: 'sinListado', chip: '🚫 Listado por equipo', largo: 'listado por equipo', archivo: 'solo resumen' },
  { key: 'sinTipos', chip: '🚫 Cantidad por tipo', largo: 'cantidad por tipo de equipo', archivo: 'sin tipos' },
  { key: 'sinZonas', chip: '🚫 Cantidad por zona', largo: 'cantidad por zona de pago', archivo: 'sin zonas' },
  { key: 'sinTipoViaje', chip: '🚫 Cantidad por tipo de viaje', largo: 'cantidad por tipo de viaje', archivo: 'sin tipo de viaje' },
  { key: 'sinFrente', chip: '🚫 Frente de trabajo', largo: 'columna de frente', archivo: 'sin frente' },
  { key: 'sinAlcance', chip: '🚫 Alcance del informe', largo: 'cuadro de alcance', archivo: 'sin alcance' },
];

export function alternarPago(o: OpcionesPagoViajes, key: keyof OpcionesPagoViajes): OpcionesPagoViajes {
  return { ...o, [key]: !o[key] };
}

/** Lo que quedó oculto, en criollo, para decirlo en pantalla ANTES de descargar. */
export function ocultosPagoEnPalabras(o: OpcionesPagoViajes): string {
  const l = PASTILLAS_PAGO.filter((p) => o[p.key]).map((p) => p.largo);
  return l.length === 0 ? 'Sale completo.' : `No sale: ${l.join(', ')}.`;
}

// ── LOS FILTROS ─────────────────────────────────────────────────────────────

export const SIN_OBRA = 'Sin obra';
export const SIN_FRENTE_PAGO = 'Sin frente';
export const CLAVE_SIN_EMPRESA = '(sin empresa)';
export const SIN_OPERACION_PAGO = '__sin_operacion__';
export const SIN_MATERIAL_PAGO = 'Sin material';

/** Una lista VACÍA quiere decir «todas»: es lo que espera quien no toca nada.
 *  `maquinas` (30-sep-2026, a pedido: «un buscador por si quiero un reporte de
 *  unas máquinas que yo seleccione»): filtra el papel a esos camiones.
 *  `operaciones` y `materiales` (22-dic-2026): separan TFI (Escombro) vs Miyamoto (Procesado)
 *  viaje por viaje aunque un mismo camión o frente trabaje ambas partidas. */
export type FiltroPagoViajes = {
  empresas: string[];
  obras: string[];
  maquinas: string[];
  zonas?: string[];
  responsables?: string[];
  operaciones?: string[];
  materiales?: string[];
};
export const FILTRO_PAGO_TODO: FiltroPagoViajes = {
  empresas: [], obras: [], maquinas: [], zonas: [], responsables: [], operaciones: [], materiales: [],
};

/**
 * Cómo se parte el papel en bloques.
 *
 * 'zona' y 'global' son del 08-oct-2026, a pedido: «una opción global o que me englobe
 * todos los viajes totales por ubicación: si hizo viajes para el este, que me englobe
 * todos los viajes para el este; si hizo N al oeste, todos los del oeste».
 *  · 'zona'   → un bloque Este y un bloque Oeste, cada uno con TODOS sus viajes y su
 *               total, sin importar de qué empresa o camión sean.
 *  · 'global' → UN solo bloque con todo junto y un único total.
 * Se combinan con los mismos filtros (empresa, obra, camión, zona) y las mismas
 * pastillas de columnas: el eje solo decide cómo se agrupa, nunca cuánto se paga.
 */
export type EjePago = 'empresa' | 'obra' | 'frente' | 'zona' | 'operacion' | 'global';

export const SIN_ZONA_PAGO = 'Sin zona';
export const CLAVE_GLOBAL_PAGO = 'Todos los viajes';

/** Cómo se llama cada eje en el cuadro de alcance y en el rótulo de la tabla resumen.
 *  En un solo sitio para que no se olvide ninguno al agregar un eje. */
export const ETIQUETA_EJE: Record<EjePago, string> = {
  empresa: 'empresa', obra: 'obra / ubicación', frente: 'frente de trabajo',
  zona: 'zona de pago (Este / Oeste)', operacion: 'operación (TFI / Miyamoto)', global: 'todo junto (un solo total)',
};
export const COLUMNA_EJE: Record<EjePago, string> = {
  empresa: 'Empresa', obra: 'Obra / ubicación', frente: 'Frente de trabajo',
  zona: 'Zona', operacion: 'Operación (TFI / Miyamoto)', global: 'Total',
};
/** Las pastillas de «AGRUPAR POR», en el orden en que se ven. */
export const EJES_PAGO: { key: EjePago; chip: string }[] = [
  { key: 'empresa', chip: '🏢 Empresa' },
  { key: 'obra', chip: '📍 Obra / ubicación' },
  { key: 'frente', chip: '⛏️ Frente de trabajo' },
  { key: 'zona', chip: '🧭 Zona (Este / Oeste)' },
  { key: 'operacion', chip: '🏗️ Operación (TFI / Miyamoto)' },
  { key: 'global', chip: '🌐 Todo junto (global)' },
];

/** La ZONA de pago del viaje, con nombre bonito. El TIPO de viaje congelado («Este →
 *  Oeste») manda sobre la zona suelta: es la que de verdad decide lo que se cobra y es
 *  como ya se rotula la columna Zona del listado (`renglonesPorEquipo`). */
export const zonaDeLinea = (l: LineaViaje): string =>
  tipoDeLinea(l) ?? (l?.zona === 'oeste' ? 'Oeste' : l?.zona === 'este' ? 'Este' : SIN_ZONA_PAGO);

/** La obra (CDT / ubicación) de un viaje: el nombre CONGELADO en el viaje. Se usa el
 *  nombre y no un id porque es lo que el viaje guardó ese día: si después renombran el
 *  CDT, el viaje ya pagado sigue diciendo dónde se marcó. */
export const obraDeLinea = (l: LineaViaje): string => limpio(l.viaje?.ubicacion_nombre) || SIN_OBRA;
/** El FRENTE del viaje (28-sep-2026): mismo criterio que la obra — el nombre congelado. */
export const frenteDeLinea = (l: LineaViaje): string => limpio(l.viaje?.frente_nombre) || SIN_FRENTE_PAGO;
export const empresaDeLinea = (l: LineaViaje): string => limpio(l.viaje?.company_id) || CLAVE_SIN_EMPRESA;
/** La MÁQUINA de un viaje: su id de catálogo, o `code:<código>` si es de fuera de
 *  catálogo (que no tiene id). Mismo criterio con el que se agrupan los renglones. */
export const maquinaDeLinea = (l: LineaViaje): string =>
  limpio(l.viaje?.machinery_id) || `code:${limpio(l.viaje?.machine_code) || '—'}`;

/** 🧑‍🔧 RESPONSABLE CONGELADO de la línea. Copiada de `camionResponsables` para
 *  que este archivo siga cargándose solo en su prueba (solo importa TIPOS). */
export const SIN_RESPONSABLE_PAGO = '__sin_responsable__';
export const claveResponsableLinea = (l: LineaViaje): string => {
  const v = l.viaje as (LineaViaje['viaje'] & { responsableId?: unknown; responsableNombre?: unknown }) | null | undefined;
  const id = limpio(v?.responsable_id ?? v?.responsableId);
  if (id) return id;
  const nombre = limpio(v?.responsable_nombre ?? v?.responsableNombre);
  if (!nombre) return SIN_RESPONSABLE_PAGO;
  return `nombre:${nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/\s+/g, ' ')}`;
};

/** 🏗️ OPERACIÓN congelada del viaje ('tfi' | 'miyamoto' | SIN_OPERACION_PAGO). */
export const operacionDeLinea = (l: LineaViaje): string => {
  const op = limpio(l.viaje?.proyecto_operacion).toLowerCase();
  if (op === 'tfi' || op === 'miyamoto') return op;
  return SIN_OPERACION_PAGO;
};
export const etiquetaOperacionPago = (k: string): string =>
  k === 'tfi' ? 'TFI (Escombro)' : k === 'miyamoto' ? 'Miyamoto (Procesado)' : 'Sin definir';

/** 🪨 MATERIAL congelado del viaje (ej. 'Escombro', 'Material Triturado', o SIN_MATERIAL_PAGO). */
export const materialDeLinea = (l: LineaViaje): string => limpio(l.viaje?.material_nombre) || SIN_MATERIAL_PAGO;

const pasa = (lista: string[] | null | undefined, clave: string) => !lista || lista.length === 0 || lista.includes(clave);

/** Todas las líneas de todos los grupos, en una sola lista. */
export function lineasDeGrupos(grupos: Iterable<PagoViajesGrupo> | null | undefined): LineaViaje[] {
  const out: LineaViaje[] = [];
  for (const g of grupos ?? []) out.push(...(g?.lineas ?? []));
  return out;
}

export function filtrarLineasPago(lineas: LineaViaje[] | null | undefined, f: FiltroPagoViajes): LineaViaje[] {
  // `pasa` trata la lista vacía o ausente como «todas», así que un filtro viejo
  // sin `maquinas` sigue funcionando igual.
  return (lineas ?? []).filter((l) =>
    pasa(f.empresas, empresaDeLinea(l)) && pasa(f.obras, obraDeLinea(l)) && pasa(f.maquinas, maquinaDeLinea(l))
    && pasa(f.zonas, zonaDeLinea(l)) && pasa(f.responsables, claveResponsableLinea(l))
    && pasa(f.operaciones, operacionDeLinea(l)) && pasa(f.materiales, materialDeLinea(l)));
}

/** El filtro, acotado a lo que de verdad hay: una obra marcada que ya no está en el
 *  rango seguiría filtrando sin verse y sin poder desmarcarse. */
export function acotarFiltroPago(
  f: FiltroPagoViajes,
  hay: {
    empresas: string[];
    obras: string[];
    maquinas?: string[];
    zonas?: string[];
    responsables?: string[];
    operaciones?: string[];
    materiales?: string[];
  },
): FiltroPagoViajes {
  const e = new Set(hay.empresas);
  const o = new Set(hay.obras);
  const mq = new Set(hay.maquinas ?? []);
  const z = new Set(hay.zonas ?? []);
  const re = hay.responsables ? new Set(hay.responsables) : null;
  const op = hay.operaciones ? new Set(hay.operaciones) : null;
  const mat = hay.materiales ? new Set(hay.materiales) : null;
  const res: FiltroPagoViajes = {
    empresas: f.empresas.filter((k) => e.has(k)),
    obras: f.obras.filter((k) => o.has(k)),
    maquinas: (f.maquinas ?? []).filter((k) => mq.has(k)),
    zonas: (f.zonas ?? []).filter((k) => z.has(k)),
  };
  // Solo se devuelve si venía: las pruebas viejas comparan el objeto exacto.
  if (f.responsables) res.responsables = f.responsables.filter((k) => !re || re.has(k));
  if (f.operaciones) res.operaciones = f.operaciones.filter((k) => !op || op.has(k));
  if (f.materiales) res.materiales = f.materiales.filter((k) => !mat || mat.has(k));
  return res;
}

export function operacionesDisponiblesPago(lineas: LineaViaje[] | null | undefined): { id: string; name: string; viajes: number }[] {
  const m = new Map<string, number>();
  (lineas ?? []).forEach((l) => { const k = operacionDeLinea(l); m.set(k, (m.get(k) ?? 0) + 1); });
  return Array.from(m, ([id, viajes]) => ({ id, name: etiquetaOperacionPago(id), viajes }))
    .sort((a, b) => Number(a.id === SIN_OPERACION_PAGO) - Number(b.id === SIN_OPERACION_PAGO) || a.name.localeCompare(b.name, 'es'));
}

export function materialesDisponiblesPago(lineas: LineaViaje[] | null | undefined): { id: string; name: string; viajes: number }[] {
  const m = new Map<string, number>();
  (lineas ?? []).forEach((l) => { const k = materialDeLinea(l); m.set(k, (m.get(k) ?? 0) + 1); });
  return Array.from(m, ([id, viajes]) => ({ id, name: id, viajes }))
    .sort((a, b) => Number(a.id === SIN_MATERIAL_PAGO) - Number(b.id === SIN_MATERIAL_PAGO) || a.name.localeCompare(b.name, 'es'));
}

/** Las ZONAS (y tipos de viaje) que existen en las líneas, para las pastillas del
 *  filtro. «Sin zona» al final, como las demás listas. */
export function zonasDisponiblesPago(lineas: LineaViaje[] | null | undefined): { id: string; name: string; viajes: number }[] {
  const m = new Map<string, number>();
  (lineas ?? []).forEach((l) => { const k = zonaDeLinea(l); m.set(k, (m.get(k) ?? 0) + 1); });
  return Array.from(m, ([id, viajes]) => ({ id, name: id, viajes }))
    .sort((a, b) => Number(a.id === SIN_ZONA_PAGO) - Number(b.id === SIN_ZONA_PAGO) || a.name.localeCompare(b.name, 'es', { numeric: true }));
}

/** Las MÁQUINAS que existen en las líneas del pago, para el buscador del reporte
 *  (30-sep-2026). Cada una con su código, placa (la congelada en el viaje, o la de
 *  la ficha), empresa y cuántos viajes tiene. Ordenadas por empresa y código. */
export function maquinasDisponiblesPago(
  lineas: LineaViaje[] | null | undefined,
  fichas: Map<string, FichaCamionPago> | null | undefined,
  nombres: Map<string, string> | null | undefined,
): { id: string; code: string; placa: string; empresa: string; viajes: number }[] {
  const m = new Map<string, { id: string; code: string; placa: string; empresa: string; viajes: number }>();
  (lineas ?? []).forEach((l) => {
    const id = maquinaDeLinea(l);
    const ficha = fichas?.get(limpio(l.viaje?.machinery_id));
    const placa = limpio(l.viaje?.placa_snap) || limpio(ficha?.placa) || limpio(ficha?.serial);
    const empKey = empresaDeLinea(l);
    const empresa = empKey === CLAVE_SIN_EMPRESA ? 'Sin empresa' : (nombres?.get(empKey) || 'Empresa');
    const prev = m.get(id);
    if (prev) { prev.viajes += 1; if (!prev.placa && placa) prev.placa = placa; }
    else m.set(id, { id, code: limpio(l.viaje?.machine_code) || '—', placa, empresa, viajes: 1 });
  });
  return Array.from(m.values()).sort((a, b) =>
    a.empresa.localeCompare(b.empresa, 'es') || a.code.localeCompare(b.code, 'es', { numeric: true }) || a.placa.localeCompare(b.placa, 'es'));
}

/** Las obras que EXISTEN en las líneas, con sus viajes, para ofrecerlas. «Sin obra» al final. */
export function obrasDisponibles(lineas: LineaViaje[] | null | undefined): { id: string; name: string; viajes: number }[] {
  const m = new Map<string, number>();
  (lineas ?? []).forEach((l) => m.set(obraDeLinea(l), (m.get(obraDeLinea(l)) ?? 0) + 1));
  return Array.from(m, ([id, viajes]) => ({ id, name: id, viajes }))
    .sort((a, b) => Number(a.id === SIN_OBRA) - Number(b.id === SIN_OBRA) || a.name.localeCompare(b.name, 'es', { numeric: true }));
}

export function empresasDisponibles(
  lineas: LineaViaje[] | null | undefined,
  nombres: Map<string, string> | null | undefined,
): { id: string; name: string; viajes: number }[] {
  const m = new Map<string, number>();
  (lineas ?? []).forEach((l) => m.set(empresaDeLinea(l), (m.get(empresaDeLinea(l)) ?? 0) + 1));
  return Array.from(m, ([id, viajes]) => ({ id, viajes, name: id === CLAVE_SIN_EMPRESA ? 'Sin empresa (fuera del catálogo)' : nombres?.get(id) || 'Empresa' }))
    .sort((a, b) => Number(a.id === CLAVE_SIN_EMPRESA) - Number(b.id === CLAVE_SIN_EMPRESA) || a.name.localeCompare(b.name, 'es'));
}

// ── AGRUPAR ─────────────────────────────────────────────────────────────────

export type TotalPago = { viajes: number; pagados: number; noFacturados: number; pendientes: number; monto: number };

export function totalDeLineas(lineas: LineaViaje[] | null | undefined): TotalPago {
  const t: TotalPago = { viajes: 0, pagados: 0, noFacturados: 0, pendientes: 0, monto: 0 };
  (lineas ?? []).forEach((l) => {
    t.viajes += 1;
    // Misma regla que `calcularPagoViajes`: pagado = monto > 0; si no, «no facturó» o pendiente.
    if (l.monto > 0) t.pagados += 1;
    else if (l.motivoSinPago === 'no_facturo') t.noFacturados += 1;
    else t.pendientes += 1;
    t.monto += l.monto;
  });
  t.monto = redondear(t.monto);
  return t;
}

export type BloquePago = { clave: string; nombre: string; lineas: LineaViaje[]; total: TotalPago };

/**
 * Los bloques del papel: uno por empresa, obra, frente o zona — o uno solo, con
 * 'global', que englobe todo.
 *
 * ⚠️ CADA LÍNEA VA A UN SOLO BLOQUE, así que la suma de los bloques es siempre el total
 *    del papel, agrupe como agrupe. La prueba lo fija: cambiar el eje no puede mover un
 *    centavo.
 */
export function bloquesPago(
  lineas: LineaViaje[] | null | undefined,
  eje: EjePago,
  nombresEmpresa: Map<string, string> | null | undefined,
  o?: Pick<OpcionesPagoViajes, 'sinEmpresas'> | null,
): BloquePago[] {
  const clavePorEje = (l: LineaViaje): string =>
    eje === 'obra' ? obraDeLinea(l)
      : eje === 'frente' ? frenteDeLinea(l)
        : eje === 'zona' ? zonaDeLinea(l)
          : eje === 'operacion' ? operacionDeLinea(l)
            : eje === 'global' ? CLAVE_GLOBAL_PAGO
              : empresaDeLinea(l);
  const m = new Map<string, LineaViaje[]>();
  (lineas ?? []).forEach((l) => {
    const k = clavePorEje(l);
    const lista = m.get(k) ?? [];
    lista.push(l);
    m.set(k, lista);
  });
  const nombreReal = (k: string) =>
    eje === 'operacion' ? etiquetaOperacionPago(k)
      : eje !== 'empresa' ? k
        : k === CLAVE_SIN_EMPRESA ? 'Sin empresa (fuera del catálogo)' : nombresEmpresa?.get(k) || 'Empresa';
  const ultimo = eje === 'obra' ? SIN_OBRA : eje === 'frente' ? SIN_FRENTE_PAGO : eje === 'zona' ? SIN_ZONA_PAGO : eje === 'operacion' ? SIN_OPERACION_PAGO : eje === 'global' ? '' : CLAVE_SIN_EMPRESA;
  const bloques = Array.from(m, ([clave, ls]) => ({ clave, nombre: nombreReal(clave), lineas: ls, total: totalDeLineas(ls) }))
    .sort((a, b) => Number(a.clave === ultimo) - Number(b.clave === ultimo) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  // «Sin nombre de empresas»: se numeran DESPUÉS de ordenar por su nombre real, así el
  // mismo papel con y sin nombres lleva las empresas en el mismo orden y se pueden cruzar.
  if (eje === 'empresa' && o?.sinEmpresas) bloques.forEach((b, i) => { b.nombre = `Empresa ${i + 1}`; });
  return bloques;
}

export type ConteoPago = { clave: string; viajes: number; pagados: number; monto: number };

function contarPor(lineas: LineaViaje[] | null | undefined, claveDe: (l: LineaViaje) => string): ConteoPago[] {
  const m = new Map<string, ConteoPago>();
  (lineas ?? []).forEach((l) => {
    const k = claveDe(l);
    const c = m.get(k) ?? { clave: k, viajes: 0, pagados: 0, monto: 0 };
    c.viajes += 1;
    if (l.monto > 0) c.pagados += 1;
    c.monto = redondear(c.monto + l.monto);
    m.set(k, c);
  });
  return Array.from(m.values()).sort((a, b) => a.clave.localeCompare(b.clave, 'es', { numeric: true }));
}

/** Cantidad por TIPO de equipo (el código de texto del camión: «CAMION VOLTEO TORONTO»…). */
export const conteoPorTipo = (lineas: LineaViaje[] | null | undefined) => contarPor(lineas, (l) => limpio(l.viaje?.machine_code) || 'Sin tipo');
/** Cantidad por ZONA de pago. Un viaje sin zona válida sale como «Sin zona»: no se esconde. */
export const conteoPorZona = (lineas: LineaViaje[] | null | undefined) => contarPor(lineas, (l) => (l.zona === 'este' ? 'Este' : l.zona === 'oeste' ? 'Oeste' : 'Sin zona'));
/** Cantidad por TIPO DE VIAJE (26-sep-2026). Los sin tipo salen como «Normal (por zona)». */
export const conteoPorTipoViaje = (lineas: LineaViaje[] | null | undefined) => contarPor(lineas, (l) => tipoDeLinea(l) ?? 'Normal (por zona)');

// ── EL LISTADO POR EQUIPO ───────────────────────────────────────────────────

/** Lo que el catálogo sabe de cada camión y que el viaje no guarda. */
export type FichaCamionPago = { marca?: string | null; modelo?: string | null; placa?: string | null; serial?: string | null; encargado?: string | null };

export type RenglonEquipo = {
  code: string;
  /** La empresa a la que pertenece el camión: la que el VIAJE congeló al registrarse
   *  (22-sep-2026, pedido del cliente). Por obra, sin esto no se sabía de quién era cada
   *  camión; y en un bloque de empresa la repite a propósito, porque la hoja se recorta. */
  empresa: string;
  marca: string; modelo: string; placa: string; encargado: string;
  /** El FRENTE (28-sep-2026). Vacío cuando la columna está apagada: ahí el
   *  frente tampoco parte los renglones (ver `renglonesPorEquipo`). */
  frente: string;
  zona: string; viajes: number; precio: number; monto: number;
  /** ⚖️ En qué unidad cobra este renglón. 'viaje' = todo lo de siempre. */
  unidad: UnidadTarifaViaje;
  /** Las toneladas que entraron en la cuenta, cuando la tarifa es por tonelada.
   *  0 en los renglones por viaje: ahí el peso no decide el precio. */
  toneladas: number;
  /** m³ de UN viaje de ese camión (0 = no está medido) y del renglón entero. */
  m3PorViaje: number; m3: number;
};

/**
 * Los viajes PAGADOS de un bloque, por camión, zona y tarifa.
 *
 * Agrupa por MÁQUINA y no por código: dos camiones con el mismo código son dos
 * renglones (misma regla que `itemsViajePagados`, que es de donde sale esto).
 */
export function renglonesPorEquipo(
  lineas: LineaViaje[] | null | undefined,
  fichas: Map<string, FichaCamionPago> | null | undefined,
  m3PorViaje: Map<string, number> | null | undefined,
  nombresEmpresa?: Map<string, string> | null,
  /** true = la columna del FRENTE está encendida (28-sep-2026): el frente entra
   *  a la clave y el mismo camión que recogió de DOS frentes son dos renglones.
   *  Apagada NO parte nada — si partiera, saldrían dos renglones idénticos a la
   *  vista sin la columna que los explica. */
  conFrente = false,
): RenglonEquipo[] {
  const m = new Map<string, RenglonEquipo>();
  (lineas ?? []).forEach((l) => {
    // Un viaje pagado por TIPO entra aunque su CDT no tenga zona: la tarifa es
    // la del tipo, no la de la zona. El viaje normal sigue exigiendo su zona.
    const tipo = tipoDeLinea(l);
    if (!(l.monto > 0) || (!l.zona && !tipo)) return;
    const id = limpio(l.viaje?.machinery_id);
    const code = limpio(l.viaje?.machine_code) || '—';
    const empresaId = empresaDeLinea(l);
    const frente = conFrente ? frenteDeLinea(l) : '';
    // La empresa va en la clave: un camión que cambió de empresa a mitad del rango son
    // dos renglones, no uno con la empresa del primer viaje. Y el TIPO también:
    // el mismo camión con viajes normales y cruzados son dos renglones, cada
    // uno con su tarifa. El FRENTE solo cuando su columna está encendida.
    // ⚠️ LA UNIDAD ENTRA EN LA CLAVE. «$2 por viaje» y «$2 por tonelada» son el
    //    mismo número y dinero muy distinto: fundirlos en un renglón daría un
    //    monto que no se puede reconstruir desde el papel.
    const k = `${id || `code:${code}`}|${empresaId}|${tipo ?? l.zona}|${l.precio}|${l.unidad}|${frente}`;
    let r = m.get(k);
    if (!r) {
      const f = (id && fichas?.get(id)) || {};
      const porViaje = Number((id && m3PorViaje?.get(id)) || 0) || 0;
      r = {
        code,
        empresa: empresaId === CLAVE_SIN_EMPRESA ? 'Sin empresa' : nombresEmpresa?.get(empresaId) || 'Empresa',
        marca: limpio(f.marca), modelo: limpio(f.modelo),
        // La placa que el VIAJE congeló manda sobre la del catálogo: es la que llevaba ese día.
        placa: limpio(l.viaje?.placa_snap) || limpio(f.placa) || limpio(f.serial),
        encargado: limpio(f.encargado),
        frente,
        // La columna «Zona» dice el TIPO cuando el viaje lo lleva: «Oeste → Este»
        // es lo que explica esa tarifa, no la zona del CDT donde se marcó.
        zona: tipo ?? (l.zona === 'oeste' ? 'Oeste' : 'Este'), viajes: 0, precio: l.precio, monto: 0,
        unidad: l.unidad ?? 'viaje', toneladas: 0,
        m3PorViaje: porViaje, m3: 0,
      };
      m.set(k, r);
    }
    r.viajes += 1;
    r.toneladas = redondear(r.toneladas + (l.toneladas ?? 0));
    r.monto = redondear(r.monto + l.monto);
    r.m3 = redondear(r.m3PorViaje * r.viajes);
  });
  return Array.from(m.values()).sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }) || a.placa.localeCompare(b.placa, 'es') || a.empresa.localeCompare(b.empresa, 'es') || a.precio - b.precio || a.frente.localeCompare(b.frente, 'es'));
}

export type ColumnaEquipo = 'code' | 'empresa' | 'marcaModelo' | 'placa' | 'encargado' | 'frente' | 'zona' | 'viajes' | 'm3' | 'precio' | 'monto';

export function columnasEquipo(o: OpcionesPagoViajes): ColumnaEquipo[] {
  const c: ColumnaEquipo[] = ['code'];
  // La empresa del camión sale siempre (22-sep-2026) y se esconde con la MISMA pastilla que
  // los nombres de empresas: con «Empresa 1, Empresa 2» en los títulos, el nombre real no
  // se puede colar por esta columna.
  if (!o.sinEmpresas) c.push('empresa');
  if (!o.sinMarca || !o.sinModelo) c.push('marcaModelo');
  if (!o.sinPlaca) c.push('placa');
  if (!o.sinEncargado) c.push('encargado');
  if (!o.sinFrente) c.push('frente');
  c.push('zona', 'viajes');
  if (!o.sinCubicaje) c.push('m3');
  c.push('precio', 'monto');
  return c;
}

export function tituloMarcaModeloPago(o: OpcionesPagoViajes): string {
  return !o.sinMarca && !o.sinModelo ? 'Marca / Modelo' : !o.sinMarca ? 'Marca' : 'Modelo';
}
export function marcaModeloPago(r: { marca: string; modelo: string }, o: OpcionesPagoViajes): string {
  return [o.sinMarca ? '' : r.marca, o.sinModelo ? '' : r.modelo].filter(Boolean).join(' ') || '—';
}

// ── ALCANCE, NOMBRE DE ARCHIVO Y PAPEL VACÍO ────────────────────────────────

export function alcancePagoEnPalabras(
  f: FiltroPagoViajes, eje: EjePago, o: OpcionesPagoViajes,
  nombresEmpresa: Map<string, string> | null | undefined,
  etiquetaResponsable?: string | null,
): string[] {
  const nombreE = (k: string) => (k === CLAVE_SIN_EMPRESA ? 'Sin empresa' : nombresEmpresa?.get(k) || 'Empresa');
  const l: string[] = [`Agrupado por ${ETIQUETA_EJE[eje] ?? 'empresa'}.`];
  // Con los nombres ocultos, el alcance tampoco los puede soltar.
  l.push(f.empresas.length === 0 ? 'Empresas: todas.'
    : o.sinEmpresas ? `Empresas: solo ${f.empresas.length} elegida(s).`
      : `Empresas: solo ${f.empresas.map(nombreE).join(', ')}.`);
  l.push(f.obras.length === 0 ? 'Obras: todas.' : `Obras: solo ${f.obras.join(', ')}.`);
  const maquinas = f.maquinas ?? [];
  // A propósito NO se listan los códigos de las máquinas: pueden ser decenas y
  // ensuciarían el cuadro. Basta con decir que el papel está acotado a unas pocas.
  l.push(maquinas.length === 0 ? 'Máquinas: todas.' : `Máquinas: solo ${maquinas.length} elegida(s).`);
  if (etiquetaResponsable) l.push(etiquetaResponsable);
  const ops = f.operaciones ?? [];
  if (ops.length > 0) l.push(`Operación: solo ${ops.map(etiquetaOperacionPago).join(', ')}.`);
  const mats = f.materiales ?? [];
  if (mats.length > 0) l.push(`Material: solo ${mats.join(', ')}.`);
  if (f.empresas.length || f.obras.length || maquinas.length || (f.responsables?.length ?? 0) || ops.length || mats.length) l.push('⚠️ Este papel está FILTRADO: su total no es el pago completo del rango.');
  return l;
}

export function sufijoArchivoPago(f: FiltroPagoViajes, eje: EjePago, o: OpcionesPagoViajes): string {
  const partes: string[] = [];
  if (eje === 'obra') partes.push('por obra');
  if (eje === 'frente') partes.push('por frente');
  if (eje === 'zona') partes.push('por zona');
  if (eje === 'operacion') partes.push('por operacion');
  if (eje === 'global') partes.push('global');
  if (f.obras.length === 1) partes.push(f.obras[0]);
  else if (f.obras.length > 1) partes.push(`${f.obras.length} obras`);
  if (f.empresas.length) partes.push(`${f.empresas.length} empresa(s)`);
  if ((f.maquinas ?? []).length) partes.push(`${f.maquinas.length} maquina(s)`);
  const ops = f.operaciones ?? [];
  if (ops.length === 1) partes.push(etiquetaOperacionPago(ops[0]));
  else if (ops.length > 1) partes.push(`${ops.length} operaciones`);
  const mats = f.materiales ?? [];
  if (mats.length === 1) partes.push(mats[0]);
  else if (mats.length > 1) partes.push(`${mats.length} materiales`);
  const resp = f.responsables ?? [];
  if (resp.length === 1) partes.push(resp[0] === SIN_RESPONSABLE_PAGO ? 'sin responsable'
    : `resp-${String(resp[0]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, '-')}`);
  else if (resp.length > 1) partes.push(`resp-${resp.length}`);
  PASTILLAS_PAGO.filter((p) => o[p.key] !== OPCIONES_PAGO_COMO_ANTES[p.key]).forEach((p) => partes.push(o[p.key] ? p.archivo : p.archivo.replace(/^sin |^solo /, 'con ')));
  return partes.length ? ` (${partes.join(', ')})`.replace(/[\\/:*?"<>|]/g, ' ') : '';
}

// ── EL PAPEL ────────────────────────────────────────────────────────────────

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const usd = (n: number) => `$${Number(n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// ⭐ EL m³ VA CON UN DECIMAL (07-oct-2026, «redondea la cifra» + «que sea un
//    solo decimal»). Es un dato
//    informativo del papel: no se multiplica por nada. El MONTO y la TARIFA
//    siguen con sus dos decimales — ahí el centavo es plata.
const m3Texto = (n: number) => (n > 0 ? `${n.toLocaleString('es-VE', { maximumFractionDigits: 1 })} m³` : '—');
const tonTxt = (n: number) => n.toLocaleString('es-VE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * LA CELDA «TARIFA» DEL PAPEL.
 *
 * ⭐ EL PAPEL TIENE QUE MULTIPLICAR SOLO. Con una tarifa por tonelada, un «$2»
 *    pelado al lado de un monto de $89,20 se lee como un error de suma: por eso
 *    la celda escribe la cuenta entera —«$2,00 / Ton × 44,6 Ton»— y quien la
 *    revisa puede rehacerla con la calculadora del teléfono. Por viaje no hace
 *    falta nada de eso y la celda queda exactamente como siempre.
 */
export function precioTexto(r: Pick<RenglonEquipo, 'precio' | 'unidad' | 'toneladas'>): string {
  if (r.unidad !== 'ton') return usd(r.precio);
  return `${usd(r.precio)} / Ton${r.toneladas > 0 ? ` × ${tonTxt(r.toneladas)} Ton` : ''}`;
}

export const CSS_PAGO_VIAJES = `
  table{width:100%;border-collapse:collapse;font-size:11px;margin:4px 0 10px}
  th,td{border:1px solid #ccc;padding:4px 7px;text-align:left}
  th{background:#1E3A5F;color:#fff}
  td.r,th.r{text-align:right}td.c{text-align:center}td.b{font-weight:700}
  tfoot td{background:#1E3A5F;color:#fff;font-weight:800}
  h3{font-size:13px;color:#1E3A5F;margin:14px 0 2px}
  p.n{font-size:10px;color:#666;margin:0 0 8px}
  .alc{font-size:10px;color:#444;border:1px solid #ccc;border-radius:4px;padding:6px 9px;margin-top:12px}`;

export type DatosPapelPago = {
  lineas: LineaViaje[];
  eje: EjePago;
  filtro: FiltroPagoViajes;
  opciones: OpcionesPagoViajes;
  nombresEmpresa: Map<string, string>;
  fichas?: Map<string, FichaCamionPago> | null;
  m3PorViaje?: Map<string, number> | null;
  etiquetaMotivo: (m: MotivoSinPago) => string;
  /** Bloque ya armado de «camiones que no entran al pago». Solo va en el papel SIN filtrar. */
  htmlFueraDelPago?: string;
  /** 🧑‍🔧 «Responsable: ...», armado por la tarjeta con el catálogo del módulo. */
  etiquetaResponsable?: string | null;
};

export function cuerpoPagoViajes(d: DatosPapelPago): string {
  const o = d.opciones;
  const bloques = bloquesPago(d.lineas, d.eje, d.nombresEmpresa, o);
  const tot = totalDeLineas(d.lineas);
  const rotulo = COLUMNA_EJE[d.eje] ?? 'Empresa';
  const partes: string[] = [];

  partes.push(`<table><thead><tr><th>${rotulo}</th><th class="r">Con tarifa</th><th class="r">No facturó</th><th class="r">Sin tarifa</th><th class="r">Total</th></tr></thead>
    <tbody>${bloques.map((b) => `<tr><td>${esc(b.nombre)}</td><td class="r">${b.total.pagados}</td><td class="r">${b.total.noFacturados || '—'}</td><td class="r">${b.total.pendientes || '—'}</td><td class="r b">${usd(b.total.monto)}</td></tr>`).join('') || '<tr><td colspan="5" class="c">Sin viajes con ese filtro</td></tr>'}</tbody>
    <tfoot><tr><td>TOTAL A PAGAR</td><td class="r">${tot.pagados}</td><td class="r">${tot.noFacturados}</td><td class="r">${tot.pendientes}</td><td class="r">${usd(tot.monto)}</td></tr></tfoot></table>
    <p class="n">Este papel dice cuánto HAY QUE PAGAR por esos viajes; no es un comprobante de pago. «Sin tarifa» son los que no entran al total porque les falta la tarifa (o la zona, o la empresa).</p>`);

  const cuadroConteo = (titulo: string, col: string, filas: ConteoPago[]) => `<h3>${titulo}</h3>
    <table><thead><tr><th>${col}</th><th class="r">Viajes</th><th class="r">Pagados</th><th class="r">Monto</th></tr></thead>
    <tbody>${filas.map((c) => `<tr><td>${esc(c.clave)}</td><td class="r">${c.viajes}</td><td class="r">${c.pagados}</td><td class="r b">${usd(c.monto)}</td></tr>`).join('')}</tbody></table>`;
  const opsResumen = contarPor(d.lineas, (l) => etiquetaOperacionPago(operacionDeLinea(l)))
    .sort((a, b) => Number(a.clave === 'Sin definir') - Number(b.clave === 'Sin definir') || a.clave.localeCompare(b.clave, 'es'));
  if (d.eje !== 'operacion' && opsResumen.length > 1) {
    partes.push(cuadroConteo('Desglose por Operación (Escombro vs Procesado)', 'Operación', opsResumen));
  }
  if (!o.sinTipos) partes.push(cuadroConteo('Cantidad por tipo de equipo', 'Tipo', conteoPorTipo(d.lineas)));
  if (!o.sinZonas) partes.push(cuadroConteo('Cantidad por zona de pago', 'Zona', conteoPorZona(d.lineas)));
  if (!o.sinTipoViaje) partes.push(cuadroConteo('Cantidad por tipo de viaje', 'Tipo de viaje', conteoPorTipoViaje(d.lineas)));

  if (d.htmlFueraDelPago) partes.push(d.htmlFueraDelPago);

  if (!o.sinListado) {
    const cols = columnasEquipo(o);
    const titulos: Record<ColumnaEquipo, string> = {
      code: 'Camión', empresa: 'Empresa', marcaModelo: tituloMarcaModeloPago(o), placa: 'Serial / Placa', encargado: 'Encargado',
      frente: 'Frente', zona: 'Zona', viajes: 'Viajes', m3: 'm³', precio: 'Tarifa', monto: 'Monto',
    };
    const num = new Set<ColumnaEquipo>(['viajes', 'm3', 'precio', 'monto']);
    bloques.forEach((b) => {
      const rsTodos = renglonesPorEquipo(b.lineas, d.fichas, d.m3PorViaje, d.nombresEmpresa, !o.sinFrente);
      const celda = (r: RenglonEquipo, c: ColumnaEquipo) =>
        c === 'code' ? esc(r.code) : c === 'empresa' ? esc(r.empresa) : c === 'marcaModelo' ? esc(marcaModeloPago(r, o)) : c === 'placa' ? esc(r.placa || '—')
          : c === 'encargado' ? esc(r.encargado || '—') : c === 'frente' ? esc(r.frente || '—') : c === 'zona' ? r.zona : c === 'viajes' ? String(r.viajes)
            : c === 'm3' ? m3Texto(r.m3) : c === 'precio' ? precioTexto(r) : usd(r.monto);
      const motivos = new Map<MotivoSinPago, number>();
      b.lineas.forEach((l) => { if (l.motivoSinPago && l.motivoSinPago !== 'no_facturo') motivos.set(l.motivoSinPago, (motivos.get(l.motivoSinPago) ?? 0) + 1); });
      const porQue = Array.from(motivos.entries()).sort((a, c) => c[1] - a[1]).map(([k, n]) => `${n} ${d.etiquetaMotivo(k).toLowerCase()}`).join(' · ');
      const m3Bloque = redondear(rsTodos.reduce((a, r) => a + r.m3, 0));
      partes.push(`<h3>${esc(b.nombre)} — ${usd(b.total.monto)}${!o.sinCubicaje && m3Bloque > 0 ? ` · ${m3Texto(m3Bloque)}` : ''}</h3>`);
      const subBloques = d.eje === 'operacion' ? null : bloquesPago(b.lineas, 'operacion', d.nombresEmpresa, o);
      const gruposListado = subBloques && subBloques.length > 1
        ? subBloques.map((sb) => ({ titulo: `${sb.nombre} — ${usd(sb.total.monto)}`, rs: renglonesPorEquipo(sb.lineas, d.fichas, d.m3PorViaje, d.nombresEmpresa, !o.sinFrente) }))
        : [{ titulo: null as string | null, rs: rsTodos }];
      for (const gr of gruposListado) {
        if (gr.titulo) partes.push(`<p class="n" style="font-weight:700;color:#1E3A5F;margin:6px 0 2px">▸ ${esc(gr.titulo)}</p>`);
        partes.push(`<table><thead><tr>${cols.map((c) => `<th${num.has(c) ? ' class="r"' : ''}>${titulos[c]}</th>`).join('')}</tr></thead>
        <tbody>${gr.rs.map((r) => `<tr>${cols.map((c) => `<td${num.has(c) ? ` class="r${c === 'monto' ? ' b' : ''}"` : ''}>${celda(r, c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="c">Sin viajes con tarifa</td></tr>`}</tbody></table>`);
      }
      if (b.total.noFacturados || b.total.pendientes) {
        partes.push(`<p class="n">${b.total.noFacturados ? `${b.total.noFacturados} viaje(s) marcados «no facturó». ` : ''}${b.total.pendientes ? `${b.total.pendientes} viaje(s) no entran al total: ${porQue}.` : ''}</p>`);
      }
    });
  }

  if (!o.sinAlcance) {
    // ⭐ EL ALCANCE DICE QUÉ VIAJES ENTRARON, NO QUÉ COLUMNAS SE APAGARON
    //    (29-sep-2026, a pedido: «si activo o desactivo un check, no me salga
    //    esa información en el PDF»). Acá iba también `ocultosPagoEnPalabras`
    //    («No sale: …») y se quitó: lo oculto no deja rastro en el papel. El
    //    filtro SÍ se sigue diciendo —y con su ⚠️— porque cambia el TOTAL, y un
    //    papel filtrado que no lo avisa se lee como el pago completo del rango.
    //    `ocultosPagoEnPalabras` sigue existiendo para la PANTALLA, que te dice
    //    qué vas a dejar fuera ANTES de descargar.
    partes.push(`<div class="alc"><b>Alcance del informe</b><br/>${alcancePagoEnPalabras(d.filtro, d.eje, o, d.nombresEmpresa, d.etiquetaResponsable).map(esc).join('<br/>')}</div>`);
  }
  return partes.join('\n');
}
