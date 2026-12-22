import { cmpText, norm } from './text';

/**
 * UBICACIONES (obra / destino) del módulo de Viajes de camiones.
 *
 * Una ubicación es la obra donde está trabajando un listero: CDT Parque del
 * Agua, SanteDubi, CDF, CDT Playa Escondida. Se pueden crear, renombrar,
 * desactivar y borrar, y un listero se puede mover de una a otra.
 *
 * ── Por qué el VIAJE guarda su propia ubicación ────────────────────────────
 * Si la obra viviera solo en el listero, moverlo de obra REESCRIBIRÍA EL
 * PASADO: sus viajes de agosto en Parque del Agua pasarían a contarse en Playa
 * Escondida, y un reporte ya entregado dejaría de cuadrar con el que se saque
 * mañana del mismo rango. Por eso cada viaje se lleva la obra puesta en el
 * momento de registrarse —una foto, igual que `listero_name`— y el reporte lee
 * esa foto, nunca la ficha de hoy.
 *
 * ── Y por qué los viajes viejos NO se adivinan ─────────────────────────────
 * Los viajes registrados antes de que existieran las ubicaciones no traen
 * ninguna, y no hay forma honesta de deducirla: la obra donde está el listero
 * HOY no dice dónde estaba en agosto. Esos viajes caen en SIN UBICACIÓN, que es
 * lo único cierto que se puede decir de ellos. Rellenarlos con la obra actual
 * daría un reporte completo y equivocado, que es peor que uno incompleto y
 * honesto: el incompleto se nota, el equivocado no.
 *
 * Sin React ni Supabase, para poder probarla de verdad
 * (scripts/test-ubicaciones-obra.mjs).
 */

/** Una obra del catálogo. */
export type UbicacionObra = {
  id: string;
  nombre: string;
  active: boolean;
  nota?: string | null;
  /** Zona de pago del CDT (14-sep-2026). null = todavía sin zona. */
  zona_pago?: ZonaPago | null;
  /** Proyecto / operación por defecto del CDT ('miyamoto' | 'tfi'). */
  proyecto_operacion?: ProyectoOperacion | null;
};

export type ProyectoOperacion = 'miyamoto' | 'tfi';

export const PROYECTOS_OPERACION: { key: ProyectoOperacion; label: string }[] = [
  { key: 'miyamoto', label: 'Miyamoto' },
  { key: 'tfi', label: 'TFI' },
];

export function proyectoOperacionValido(v: unknown): ProyectoOperacion | null {
  const s = String(v ?? '').trim().toLowerCase();
  return s === 'miyamoto' || s === 'tfi' ? s : null;
}

export function etiquetaProyectoOperacion(v: unknown): string {
  const p = proyectoOperacionValido(v);
  if (p === 'miyamoto') return 'Miyamoto';
  if (p === 'tfi') return 'TFI';
  return 'Sin definir';
}

/**
 * Resuelve la operación (`'miyamoto' | 'tfi' | null`) al registrar o cargar un
 * viaje, respetando la prioridad sin pisar una elección explícita:
 *  1. Lo elegido o recordado en el teléfono del listero (`elegida`).
 *  2. La operación por defecto configurada en el CDT (`obraOperacion`).
 *  3. El responsable vigente del camión si es «Miyamoto» o «TFI» (`responsableNombre`).
 *  4. El formato de tique asignado al listero si es «Miyamoto» o «TFI» (`formatoNombre`).
 */
export function resolverProyectoOperacionDeRegistro(opts: {
  elegida?: unknown;
  obraOperacion?: unknown;
  responsableNombre?: unknown;
  formatoNombre?: unknown;
}): ProyectoOperacion | null {
  return (
    proyectoOperacionValido(opts.elegida) ??
    proyectoOperacionValido(opts.obraOperacion) ??
    proyectoOperacionValido(opts.responsableNombre) ??
    proyectoOperacionValido(opts.formatoNombre) ??
    null
  );
}

/**
 * Valida que se haya seleccionado una operación obligatoria (Miyamoto o TFI).
 * Devuelve el mensaje de error o null si es válido.
 */
export function motivoOperacionInvalida(v: unknown, contexto: 'registrar' | 'cargar' | 'editar' = 'registrar'): string | null {
  const p = proyectoOperacionValido(v);
  if (!p) {
    if (contexto === 'cargar') {
      return 'Debes seleccionar la OPERACIÓN (Miyamoto o TFI) para cargar los viajes.';
    }
    if (contexto === 'editar') {
      return 'La operación no puede quedar vacía: debe ser Miyamoto o TFI.';
    }
    return 'Debes seleccionar la OPERACIÓN (Miyamoto o TFI) para registrar el viaje.';
  }
  return null;
}

/**
 * Auto-sincronización Operación ↔ Material/Sentido (22-dic-2026):
 *  - TFI → Escombro (entrada al CDT)
 *  - Miyamoto → Material Triturado / Procesado (salida del CDT)
 * Evita que al cambiar a un listero entre TFI y Miyamoto queden viajes cruzados
 * (ej. Miyamoto + Escombro o sin material). El usuario puede cambiarlo luego si hay excepción.
 */
export function sugerirMaterialYSentidoPorOperacion(
  operacion: ProyectoOperacion | null | undefined,
  materialesActivos: readonly { id: string; nombre?: string | null }[] | null | undefined,
): { materialId: string | null; sentido: 'entrada' | 'salida' | null } {
  const op = proyectoOperacionValido(operacion);
  if (!op) return { materialId: null, sentido: null };
  const lista = materialesActivos ?? [];
  const normTxt = (s: unknown) =>
    String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  if (op === 'tfi') {
    const mat = lista.find((m) => /\bescombr\w*/.test(normTxt(m?.nombre)));
    return { materialId: mat?.id ?? null, sentido: 'entrada' };
  }
  const mat = lista.find((m) => /\b(triturad\w*|procesad\w*)/.test(normTxt(m?.nombre)));
  return { materialId: mat?.id ?? null, sentido: 'salida' };
}

/** Valida que se haya seleccionado Material cuando existe catálogo activo. */
export function motivoMaterialInvalido(
  materialId: string | null | undefined,
  tieneCatalogoMateriales: boolean,
  contexto: 'registrar' | 'cargar' = 'registrar',
): string | null {
  if (!tieneCatalogoMateriales) return null;
  if (!String(materialId ?? '').trim()) {
    return contexto === 'cargar'
      ? 'Debes seleccionar el MATERIAL (Escombro o Procesado / Triturado) para cargar los viajes.'
      : 'Debes seleccionar el MATERIAL (Escombro o Procesado / Triturado) para registrar el viaje.';
  }
  return null;
}

/**
 * ZONA DE PAGO de una obra/CDT (14-sep-2026).
 *
 * Pedido del cliente: los camiones cobran por viaje una tarifa distinta según el CDT
 * sea del ESTE o del OESTE. La zona la dice el CDT, no el camión.
 *
 * ⭐ La zona se COPIA en cada viaje al registrarlo, y la copia la BASE (no el
 *    teléfono). Cambiar la zona de una obra afecta solo a los viajes que entren
 *    desde ese momento: lo ya viajado conserva la suya.
 */
export type ZonaPago = 'este' | 'oeste';

export const ZONAS_PAGO: { key: ZonaPago; label: string }[] = [
  { key: 'este', label: 'Este' },
  { key: 'oeste', label: 'Oeste' },
];

/** Solo 'este' u 'oeste'; cualquier otra cosa es «sin zona». */
export function zonaPagoValida(v: unknown): ZonaPago | null {
  const s = String(v ?? '').trim().toLowerCase();
  return s === 'este' || s === 'oeste' ? s : null;
}

export function etiquetaZonaPago(v: unknown): string {
  const z = zonaPagoValida(v);
  return z ? (ZONAS_PAGO.find((x) => x.key === z)?.label ?? z) : 'Sin zona';
}

/** Cuántas obras ACTIVAS no tienen zona: sus viajes nuevos quedan sin zona de pago. */
export function obrasActivasSinZona(lista: UbicacionObra[]): number {
  return lista.filter((o) => o.active && !zonaPagoValida(o.zona_pago)).length;
}

/** Cubeta de los viajes que no tienen obra: los de antes de que esto existiera. */
export const SIN_UBICACION = '__sin_ubicacion__';

/** Cómo se rotula esa cubeta en pantalla y en el papel. */
export const SIN_UBICACION_LABEL = 'Sin ubicación';

/** Largo máximo del nombre. Más que esto no cabe en una columna del PDF. */
export const MAX_NOMBRE = 60;

/**
 * El nombre tal como se guarda: sin espacios sobrantes ni dobles.
 *
 * No se fuerza a MAYÚSCULAS a propósito: "CDT Parque del Agua" se lee mejor que
 * "CDT PARQUE DEL AGUA", y quien escribe el nombre sabe cómo quiere que salga
 * en el reporte que va a entregar.
 */
export function nombreLimpio(v: unknown): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * La clave con la que se decide si dos obras son la misma.
 *
 * Compara sin tildes, sin mayúsculas y sin espacios de más, porque "CDF", "cdf"
 * y "CDF " son la misma obra escrita por tres personas distintas. Si se colaran
 * como tres filas, el reporte por ubicación saldría partido en tres y ningún
 * total cuadraría con otro.
 */
export function claveUbicacion(nombre: unknown): string {
  return norm(nombreLimpio(nombre));
}

/**
 * Valida un nombre antes de guardarlo. Devuelve el motivo del rechazo, o null
 * si está bien.
 *
 * `exceptoId` es la obra que se está editando: al renombrar "CDF" a "CDF" no se
 * puede decir que ya existe, porque la que existe es ella misma.
 */
export function validarNombre(
  nombre: unknown,
  existentes: UbicacionObra[],
  exceptoId?: string | null,
): string | null {
  const limpio = nombreLimpio(nombre);
  if (!limpio) return 'Escribe el nombre de la obra.';
  if (limpio.length > MAX_NOMBRE) return `El nombre no puede pasar de ${MAX_NOMBRE} letras.`;
  const clave = claveUbicacion(limpio);
  const choca = existentes.find((u) => u.id !== exceptoId && claveUbicacion(u.nombre) === clave);
  if (choca) return `Ya existe una obra que se llama "${choca.nombre}".`;
  return null;
}

/**
 * Las obras en orden alfabético, con las DESACTIVADAS al final.
 *
 * Una obra cerrada sigue existiendo porque tiene viajes colgando, pero no tiene
 * por qué estorbar arriba del desplegable cuando se busca la de hoy.
 */
export function ordenarUbicaciones(lista: UbicacionObra[]): UbicacionObra[] {
  return lista.slice().sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return cmpText(a.nombre, b.nombre);
  });
}

/**
 * La obra que le toca a un viaje al REGISTRARLO: la del listero que lo anota.
 *
 * Devuelve las dos cosas que se graban en la fila —el id y el nombre— porque el
 * nombre es la FOTO: si mañana se borra la obra del catálogo, el id se queda en
 * null pero el nombre sigue diciendo dónde fue ese viaje.
 */
export function obraParaGrabar(
  ubicacionId: string | null | undefined,
  catalogo: UbicacionObra[],
): { ubicacionId: string | null; ubicacionNombre: string | null } {
  const id = String(ubicacionId ?? '').trim();
  if (!id) return { ubicacionId: null, ubicacionNombre: null };
  const u = catalogo.find((x) => x.id === id);
  return { ubicacionId: id, ubicacionNombre: u ? u.nombre : null };
}

/**
 * CDTs que se ofrecen al elegir a dónde fue un viaje: los activos, más el que ya
 * tenga el viaje aunque esté desactivado (si no, abrir la corrección lo haría
 * desaparecer del selector y parecería que el viaje no tenía CDT).
 */
export function cdtsParaElegir(catalogo: UbicacionObra[], actualId?: string | null): UbicacionObra[] {
  return ordenarUbicaciones(catalogo.filter((o) => o.active || (!!actualId && o.id === actualId)));
}

/**
 * Lo que se le pregunta a quien cambia el CDT de UN viaje ya registrado (16-sep-2026).
 *
 * ⭐ Solo cambia ESE viaje: los demás viajes, del mismo camión o del mismo listero,
 *    siguen donde estaban. Y la zona de pago del viaje pasa a ser la del CDT nuevo
 *    (la pone la base), así que hay que decirlo: cambia con qué tarifa se paga.
 */
export function avisoCambioCdt(nombreAntes: string | null | undefined, nuevo: UbicacionObra): string {
  const antes = nombreLimpio(nombreAntes) || SIN_UBICACION_LABEL;
  const zona = zonaPagoValida(nuevo.zona_pago);
  const pago = zona
    ? `Se le paga con la zona de «${nuevo.nombre}»: ${etiquetaZonaPago(zona)}.`
    : `⚠️ «${nuevo.nombre}» no tiene zona de pago: el viaje queda «sin pagar» hasta que le pongas zona a ese CDT.`;
  return `El viaje pasa de «${antes}» a «${nuevo.nombre}».\n\n${pago}\n\nSolo cambia este viaje: los demás siguen donde estaban.`;
}

/*
 * ⚠️ LA CLAVE CON LA QUE SE AGRUPA UN VIAJE POR OBRA **NO** VIVE AQUÍ.
 *    Vive en `claveUbicacionViaje` de src/lib/viajesResumen.ts, que es donde se
 *    agrupa el reporte. Tenerla en dos sitios es la forma segura de que el
 *    filtro y el resumen acaben contando distinto el día que una de las dos
 *    copias se toque y la otra no.
 */
