// VIAJES DE CAMIONES — resumen GLOBALIZADO por camión, agrupado por EMPRESA o
// por LISTERO (quien registró los viajes).
//
// Pedido del cliente (20-ago-2026): el reporte de viajes no siempre debe salir
// desglosado viaje por viaje. Hace falta poder pedir "camión X → N viajes", con
// varios camiones a la vez, y que al filtrar por empresa salgan TODOS sus
// camiones, el número global de viajes de la empresa y su desglose.
//
// Pedido del cliente (22-ago-2026): además de por empresa, poder sacar el mismo
// reporte agrupado POR LISTERO — cuántos viajes registró cada quien y de qué
// camiones. Es la misma cuenta partida por otro eje, no un reporte nuevo: mismo
// tipo de retorno, mismo HTML, mismos totales. Igual criterio que el `groupBy`
// de `porEmpresaReport.ts` y `machineHoursReport.ts`.
//
// ⚠️ AGRUPAR NO FILTRA. Cambiar el eje no saca ni agrega un solo viaje: el
//    `total` general es idéntico en los dos modos. Es la propiedad que hace que
//    dos reportes del mismo día siempre cuadren entre sí, y está amarrada por
//    test.
//
// Vive aparte (sin imports) para que sea una función PURA testeable: la pantalla
// `ViajesCamionesScreen` solo le pasa las filas ya filtradas y el catálogo de
// camiones. Ver `scripts/test-viajes-resumen.mjs`.

/** Por cuál de los cinco ejes se parte el resumen (23-oct-2026: formato de ticket añadido). */
export type EjeResumen = 'empresa' | 'listero' | 'ubicacion' | 'frente' | 'formato' | 'responsable';

/** Clave de los camiones sin empresa asignada: van todos a una sola cubeta. */
export const SIN_EMPRESA = '__sin_empresa__';

/**
 * Cubeta de los viajes sin listero identificado.
 *
 * `listero_id` queda NULL cuando se borra el usuario del listero (los viajes se
 * conservan, ver fix_borrar_usuario_conserva_viajes.sql). Esos viajes caen aquí en
 * vez de perderse — el total general tiene que cuadrar SIEMPRE con la cantidad de
 * filas recibidas. El nombre sigue disponible en `listero_name`.
 */
export const SIN_LISTERO = '__sin_listero__';

/**
 * Cubeta de los viajes sin obra: los registrados ANTES de que existieran las
 * ubicaciones, y los de un listero al que todavía no se le asignó ninguna.
 *
 * No se les adivina la obra mirando dónde está su listero HOY: eso diría dónde
 * está ahora, no dónde estaba cuando hizo el viaje. Un reporte completo y
 * equivocado es peor que uno incompleto y honesto — el incompleto se nota.
 */
export const SIN_UBICACION = '__sin_ubicacion__';

/**
 * Cubeta de los viajes sin FRENTE de trabajo (28-sep-2026): los anteriores a
 * que existieran los frentes, y los de camiones sin asignación ese día. Misma
 * regla que la obra: no se adivina con la asignación de HOY — eso diría de
 * dónde recoge ahora, no de dónde recogió cuando hizo el viaje.
 */
export const SIN_FRENTE = '__sin_frente__';

/**
 * Cubeta de los viajes sin formato de ticket identificado (23-oct-2026).
 */
export const SIN_FORMATO = '__sin_formato__';

/**
 * Cubeta de los viajes sin responsable congelado (23-nov-2026): los anteriores a
 * la feature y los camiones que no le trabajan a nadie. Espejo de
 * `SIN_RESPONSABLE` en `camionResponsables.ts` (este archivo se mantiene SIN
 * imports para poder probarse solo).
 */
export const SIN_RESPONSABLE = '__sin_responsable__';

/** Clave de los camiones que el listero anotó a mano por no estar en el catálogo. */
export const FUERA_CATALOGO = '__fuera_catalogo__';

/**
 * Lo mínimo que el resumen necesita de un viaje.
 *
 * `listeroId`/`listeroName` son opcionales para no obligar a los llamadores que
 * solo agrupan por empresa (y a los tests viejos) a inventar datos que no usan.
 */
export type ViajeMin = {
  machineryId: string | null;
  machineCode: string;
  fueraCatalogo?: boolean;
  listeroId?: string | null;
  listeroName?: string | null;
  /**
   * La OBRA en la que se registró el viaje, tal como quedó grabada en la fila.
   *
   * Es una FOTO, no la obra donde está el listero hoy: si se leyera su ficha
   * actual, moverlo de obra cambiaría el pasado y un reporte ya entregado
   * dejaría de cuadrar con el de mañana del mismo rango.
   */
  ubicacionId?: string | null;
  ubicacionName?: string | null;
  /** El FRENTE del que recogió (28-sep-2026). Misma regla que la obra: una
   *  FOTO congelada en la fila, no la asignación de hoy. */
  frenteId?: string | null;
  frenteNombre?: string | null;
  /**
   * ☀️ día (7am–7pm) o 🌙 noche (7pm–7am).
   *
   * Lo calcula QUIEN LLAMA, no este archivo: acá no hay imports a propósito
   * (ver la nota de arriba), y deducir el turno necesita la zona horaria de
   * Caracas. La pantalla lo saca con `turnoDeViaje` de src/lib/viajesTurno.ts.
   * Si no viene, los contadores de día/noche quedan en 0 y el total general
   * sigue cuadrando igual.
   */
  turno?: 'day' | 'night' | null;
  /**
   * PESO A PAGAR del viaje en KILOS (26-sep-2026), tal como lo dejó calculado
   * LA BASE (bruto − tara). `null`/ausente = viaje anterior al peso: no suma ni
   * resta, y el resumen lo dice sumando solo lo que existe.
   */
  pesoNetoKg?: number | null;
  /** Formato de ticket asignado o sellado en el viaje (23-oct-2026). */
  formatoId?: string | null;
  formatoNombre?: string | null;
  /** 🧑‍🔧 Responsable CONGELADO en el viaje (23-nov-2026). Se lee de la fila,
   *  nunca del catálogo de hoy: reasignar un camión no reescribe el pasado. */
  responsableId?: string | null;
  responsableNombre?: string | null;
};

/**
 * Clave con la que se cuenta un camión dentro de su empresa.
 *
 * ⚠️ Los camiones FUERA DE CATÁLOGO no tienen id, así que si se agruparan por
 * `machineryId` caerían TODOS en la misma cubeta (`null`) y "VOLTEO 88" y
 * "VOLTEO 99" saldrían sumados como si fueran un solo camión. Se agrupan por su
 * código escrito, normalizado, que es lo único que los distingue.
 */
export function claveCamion(v: ViajeMin): string {
  if (v.machineryId) return v.machineryId;
  // Se aplastan los espacios de ADENTRO y las tildes, no solo los de las puntas.
  // "VOLTEO  88" (dos espacios) y "VOLTEO 88" son el mismo camión escrito por
  // dos listeros distintos, y salían como DOS camiones en el resumen y en
  // `totalCamiones`. El buscador de la pantalla ya los trata como el mismo.
  // La ñ se protege igual que en `norm` (src/lib/text.ts): su tilde no es un
  // acento, es otra letra, y "PEÑA" y "PENA" son dos camiones distintos.
  // Es una clave interna: no se muestra, la etiqueta sale de `machineCode`.
  const code = String(v.machineCode ?? '')
    .replace(/\u00f1/gi, '\u0001')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, '\u00d1')
    .toUpperCase()
    .trim().replace(/\s+/g, ' ');
  return FUERA_CATALOGO + ':' + code;
}

/** Lo mínimo que necesita del camión (sale de `machinery`). */
export type CamionMin = { companyId: string | null; companyName: string; plate: string | null; serial: string | null };

/**
 * CÓMO SE IDENTIFICA UN CAMIÓN A LA VISTA: su placa; si no tiene, su serial; si
 * tampoco, un guion.
 *
 * ⚠️ ESTO NO ES COSMÉTICO. El código de estos camiones es literalmente el mismo
 *    texto para todos —"CAMION VOLTEO TORONTO"— así que una lista que muestre
 *    solo el código enseña treinta renglones idénticos y no hay manera de saber
 *    cuál es cuál. Pasa en el filtro por camión, en el resumen y en el reporte.
 *
 * Vive acá y no en cada pantalla porque la regla ya estaba escrita dos veces y
 * cada copia es una oportunidad de que una diga "serial" y la otra no.
 */
export function placaDeCamion(t: { plate: string | null; serial: string | null } | null | undefined): string {
  return t?.plate || t?.serial || '—';
}

/** `dia + noche` puede ser MENOR que `viajes`: los viajes sin turno conocido
 *  (los viejos, de antes de que se guardara) no se le inventan a ninguno de
 *  los dos. `viajes` es el que manda y el que tiene que cuadrar. */
// `key` es la misma clave con la que se agrupó (`claveCamion`): el id del
// camión, o el centinela del fuera de catálogo. Se expone para que quien
// pinte el resumen pueda cruzarlo con datos de afuera —hoy los m³ del
// cubicaje— sin tener que readivinar de qué camión es cada línea.
// `netoKg` es la suma de los pesos a pagar de SUS viajes dentro del grupo (los
// que lo traen; los viejos sin peso no aportan). Agrupando por listero, el
// mismo camión reparte su neto entre los listeros que lo registraron — igual
// que reparte sus viajes — así que la suma de los grupos siempre cuadra.
export type CamionResumen = { key: string; code: string; placa: string; viajes: number; dia: number; noche: number; netoKg: number };
/**
 * Un GRUPO del resumen. Se llama `EmpresaResumen` por historia: cuando se
 * agrupa por listero, cada uno de estos es un LISTERO y no una empresa. El
 * nombre NO se cambia a propósito — renombrarlo obligaría a tocar la pantalla,
 * el HTML del PDF y el test sin ganar nada. Es justo lo que hace barato el
 * `groupBy`: la FORMA del resultado no cambia, solo por dónde se parte.
 */
export type EmpresaResumen = { key: string; name: string; total: number; dia: number; noche: number; netoKg: number; camiones: CamionResumen[] };

export type ResumenViajes = {
  empresas: EmpresaResumen[];
  total: number;
  /** Desglose del total general por turno. Ver la nota de `CamionResumen`. */
  dia: number;
  noche: number;
  /** Suma de los pesos a pagar de TODOS los viajes que lo traen, en kilos. */
  netoKg: number;
  totalCamiones: number;
  /** Por cuál eje quedó partido esto. Lo usa el PDF para rotular sin adivinar. */
  groupBy: EjeResumen;
};

/** Compara textos como el resto de la app (sin distinguir mayúsculas ni acentos). */
const cmp = (a: string, b: string) =>
  a.localeCompare(b, 'es', { sensitivity: 'base', numeric: true });

/**
 * Con qué texto se rotula un grupo cuando sus filas no lo escriben todas igual.
 *
 * Hace falta sobre todo para el listero: `listero_name` es una FOTO del nombre
 * al momento de registrar el viaje, no un join vivo con el perfil. Si a alguien
 * le corrigen el nombre (una tilde, un apellido que faltaba), un MISMO
 * `listeroId` trae dos textos distintos dentro del mismo rango.
 *
 * Se elige la variante MÁS USADA para que el título no dependa de qué fila
 * llegó primero, y el desempate es alfabético para que dos corridas del mismo
 * reporte salgan idénticas. Mismo criterio que `agruparMaquinas` en
 * `ordenMaquinas.ts`, por distinta causa: allá el texto es libre, acá es una
 * foto vieja.
 *
 * ⚠️ Ojo con la diferencia de fondo: acá NO se normaliza nada. La clave del
 *    grupo es el uuid del listero, que es exacto por construcción; normalizar
 *    nombres solo podría empeorarlo.
 */
function etiquetaGrupo(nombres: Map<string, number>, siVacio: string): string {
  let mejor = '';
  let veces = -1;
  for (const [nom, n] of nombres) {
    if (n > veces || (n === veces && cmp(nom, mejor) < 0)) { mejor = nom; veces = n; }
  }
  return mejor || siVacio;
}

/**
 * Agrupa viajes → (empresa | listero) → camión, contando cuántos hizo cada uno.
 *
 * · `groupBy: 'empresa'` (por defecto) → como siempre: cada empresa con sus
 *   camiones. `groupBy: 'listero'` → cada listero con los camiones que ÉL
 *   registró. El desglose interno es por camión en los dos casos, porque es lo
 *   que se quiere leer: «Pedro registró 40 viajes: 12 del volteo A, 28 del B».
 * · Los grupos salen de MAYOR a menor cantidad de viajes (desempate alfabético).
 * · Dentro de cada grupo, los camiones igual: de más viajes a menos.
 * · La placa es la del camión; si no tiene, su serial; si tampoco, '—'.
 * · Un viaje de un camión que ya no está en el catálogo NO se pierde: cae en
 *   "Sin empresa" con su código, para que el total general siempre cuadre con la
 *   cantidad de filas recibidas. Agrupando por listero eso no aplica: el listero
 *   está en la propia fila del viaje y no se busca en ningún catálogo, así que
 *   ningún viaje puede quedar huérfano.
 */
/** Cómo se rotula la cubeta de "no tiene" de cada eje. */
const SIN_NOMBRE: Record<EjeResumen, string> = {
  empresa: 'Sin empresa',
  listero: 'Sin listero',
  ubicacion: 'Sin ubicación',
  frente: 'Sin frente',
  formato: 'Sin formato',
  responsable: 'Sin responsable',
};

/** Texto de un nombre listo para agrupar: sin espacios dobles ni de los bordes. */
const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

/**
 * CLAVE DE LA OBRA DE UN VIAJE. Exportada porque los chips del filtro tienen que
 * usar EXACTAMENTE la misma, o el reporte y el filtro contarían distinto.
 *
 * ⚠️ Se acepta el NOMBRE como clave de repuesto. Borrar una obra del catálogo
 *    deja `ubicacion_id` en null pero conserva `ubicacion_nombre` (la FK es
 *    `on delete set null`). Sin este repuesto, borrar una obra mandaría todos
 *    sus viajes históricos a "Sin ubicación" de golpe, y el reporte del mes
 *    pasado cambiaría por haber ordenado el catálogo de hoy.
 */
export function claveUbicacionViaje(r: { ubicacionId?: string | null; ubicacionName?: string | null }): string {
  const id = String(r.ubicacionId ?? '').trim();
  if (id) return id;
  const nombre = limpio(r.ubicacionName);
  // El prefijo evita que un nombre suelto choque con el uuid de otra obra.
  return nombre ? `nombre:${nombre.toLowerCase()}` : SIN_UBICACION;
}

/** CLAVE DEL FRENTE de un viaje: misma construcción (y mismo porqué) que la de
 *  la obra — el nombre congelado sirve de repuesto si el frente se borra. */
export function claveFrenteViaje(r: { frenteId?: string | null; frenteNombre?: string | null }): string {
  const id = String(r.frenteId ?? '').trim();
  if (id) return id;
  const nombre = limpio(r.frenteNombre);
  return nombre ? `nombre:${nombre.toLowerCase()}` : SIN_FRENTE;
}

/**
 * CLAVE DEL RESPONSABLE CONGELADO. Espejo de `claveResponsableDeViaje` de
 * `camionResponsables.ts`: id → id, nombre congelado → `nombre:<normalizado>`,
 * y nada → cubeta explícita. La cubeta es una opción filtrable, no un viaje
 * perdido. Se duplica acá solo para conservar este archivo sin imports.
 */
export function claveResponsableViaje(r: { responsableId?: string | null; responsableNombre?: string | null; responsable_id?: string | null; responsable_nombre?: string | null }): string {
  const id = String(r.responsableId ?? r.responsable_id ?? '').trim();
  if (id) return id;
  const nombre = limpio(r.responsableNombre ?? r.responsable_nombre);
  if (nombre) return `nombre:${nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/\s+/g, ' ')}`;
  return SIN_RESPONSABLE;
}

/**
 * A qué grupo va un viaje, según el eje elegido.
 *
 * Es un `switch` y no un ternario encadenado a propósito: con dos ejes un
 * booleano alcanzaba, con tres el ternario deja de decir qué pasa si llega un
 * valor no previsto, y ese viaje se iría callado a la cubeta del eje
 * equivocado. Aquí, lo no previsto cae en empresa, que es el eje por defecto.
 */
function grupoDeViaje(
  r: ViajeMin,
  t: CamionMin | undefined,
  groupBy: EjeResumen,
): { key: string; name: string } {
  switch (groupBy) {
    case 'listero':
      return {
        key: String(r.listeroId ?? '').trim() || SIN_LISTERO,
        name: limpio(r.listeroName) || SIN_NOMBRE.listero,
      };
    case 'ubicacion':
      return {
        key: claveUbicacionViaje(r),
        name: limpio(r.ubicacionName) || SIN_NOMBRE.ubicacion,
      };
    case 'frente':
      return {
        key: claveFrenteViaje(r),
        name: limpio(r.frenteNombre) || SIN_NOMBRE.frente,
      };
    case 'formato':
      return {
        key: String(r.formatoId ?? '').trim() || SIN_FORMATO,
        name: limpio(r.formatoNombre) || SIN_NOMBRE.formato,
      };
    case 'responsable': {
      const key = claveResponsableViaje(r);
      return {
        key,
        name: limpio(r.responsableNombre) || (key === SIN_RESPONSABLE ? SIN_NOMBRE.responsable : key),
      };
    }
    case 'empresa':
    default:
      return {
        key: t?.companyId ?? SIN_EMPRESA,
        name: t?.companyName || SIN_NOMBRE.empresa,
      };
  }
}

export function resumirViajes(
  rows: ViajeMin[],
  camionPorId: (id: string) => CamionMin | undefined,
  groupBy: EjeResumen = 'empresa'
): ResumenViajes {
  const emp = new Map<string, { key: string; nombres: Map<string, number>; total: number; dia: number; noche: number; netoKg: number; camiones: Map<string, CamionResumen> }>();
  let totalDia = 0, totalNoche = 0, totalNetoKg = 0;

  for (const r of rows) {
    // Un camión fuera de catálogo no se busca: no está y nunca va a estar.
    const t = r.machineryId ? camionPorId(r.machineryId) : undefined;

    // El ÚNICO punto donde los tres modos se separan. De acá para abajo el
    // código es idéntico, y por eso los totales de los tres no pueden diferir.
    const { key, name } = grupoDeViaje(r, t, groupBy);

    // Ni 'day' ni 'night' (viaje viejo, sin turno guardado): no se le regala a
    // ninguno de los dos lados. Mejor que el desglose no sume al total a que
    // aparezcan viajes de día que nadie hizo.
    const esDia = r.turno === 'day';
    const esNoche = r.turno === 'night';
    if (esDia) totalDia += 1;
    if (esNoche) totalNoche += 1;
    // Solo suma lo que EXISTE: un viaje viejo sin peso no aporta cero, no
    // aporta nada — y el total de kilos sigue siendo verdad para los que sí.
    const neto = Number(r.pesoNetoKg);
    const netoValido = r.pesoNetoKg != null && isFinite(neto) ? neto : 0;
    totalNetoKg += netoValido;

    const g = emp.get(key) ?? { key, nombres: new Map<string, number>(), total: 0, dia: 0, noche: 0, netoKg: 0, camiones: new Map<string, CamionResumen>() };
    g.total += 1;
    if (esDia) g.dia += 1;
    if (esNoche) g.noche += 1;
    g.netoKg += netoValido;
    g.nombres.set(name, (g.nombres.get(name) ?? 0) + 1);

    const ck = claveCamion(r);
    const cam = g.camiones.get(ck) ?? {
      key: ck,
      code: r.machineCode,
      // Los de fuera de catálogo no tienen placa en el sistema (no hay ficha que
      // consultar): se marcan para que quien lee el reporte sepa que ese camión
      // lo anotó un listero a mano y no está en la flota.
      placa: r.machineryId ? placaDeCamion(t) : 'FUERA DE CATÁLOGO',
      viajes: 0,
      dia: 0,
      noche: 0,
      netoKg: 0,
    };
    cam.viajes += 1;
    if (esDia) cam.dia += 1;
    if (esNoche) cam.noche += 1;
    cam.netoKg += netoValido;
    g.camiones.set(ck, cam);
    emp.set(key, g);
  }

  const empresas: EmpresaResumen[] = Array.from(emp.values())
    .map((g) => ({
      key: g.key,
      name: etiquetaGrupo(g.nombres, SIN_NOMBRE[groupBy] ?? SIN_NOMBRE.empresa),
      total: g.total,
      dia: g.dia,
      noche: g.noche,
      netoKg: g.netoKg,
      camiones: Array.from(g.camiones.values()).sort((a, b) => b.viajes - a.viajes || cmp(a.code, b.code)),
    }))
    .sort((a, b) => b.total - a.total || cmp(a.name, b.name));

  return {
    empresas,
    total: rows.length,
    dia: totalDia,
    noche: totalNoche,
    netoKg: totalNetoKg,
    // ⚠️ Camiones DISTINTOS, no la suma de los grupos. Agrupando por empresa da
    //    igual (un camión pertenece a una sola empresa), pero agrupando por
    //    listero un mismo camión aparece bajo cada listero que lo registró: si
    //    se sumaran los grupos, un camión trabajado por 3 listeros contaría
    //    como 3 camiones y el encabezado del reporte mentiría.
    totalCamiones: new Set(rows.map(claveCamion)).size,
    groupBy,
  };
}

// ── SOLO CAMIONES: QUIÉNES SALIERON, SIN CUÁNTO (14-sep-2026) ───────────────
//
// Pedido del cliente: un reporte de los camiones que salieron en el rango y con
// los filtros de la lista completa, SIN la cantidad de viajes de cada uno.

export type CamionSalio = { key: string; code: string; placa: string };
export type GrupoCamiones = { key: string; name: string; camiones: CamionSalio[] };
export type CamionesQueSalieron = { grupos: GrupoCamiones[]; totalCamiones: number; groupBy: EjeResumen };

const esCubetaSin = (key: string) => key === SIN_EMPRESA || key === SIN_LISTERO || key === SIN_UBICACION || key === SIN_FRENTE || key === SIN_FORMATO || key === SIN_RESPONSABLE;

/**
 * La misma lista del resumido, sin ninguna cifra de viajes.
 *
 * ⭐ Sale del RESUMEN y no de las filas: así no hay una segunda cuenta que pueda
 *    dejar fuera un camión que el resumido sí trae. Mismos filtros, mismo eje.
 *
 * ⚠️ EL ORDEN ES ALFABÉTICO, no de más viajes a menos. Un papel «sin cantidades»
 *    ordenado por viajes las sigue diciendo: el primero es el que más trabajó.
 *    Los grupos «Sin empresa / listero / ubicación» van al final. Dentro de un
 *    grupo manda el código y después la placa, porque muchos camiones se llaman
 *    igual y solo la placa los distingue.
 */
export function camionesQueSalieron(res: ResumenViajes): CamionesQueSalieron {
  const grupos = res.empresas
    .map((g) => ({
      key: g.key,
      name: g.name,
      camiones: g.camiones
        .map((c) => ({ key: c.key, code: c.code, placa: c.placa }))
        .sort((a, b) => cmp(a.code, b.code) || cmp(a.placa, b.placa)),
    }))
    .sort((a, b) => Number(esCubetaSin(a.key)) - Number(esCubetaSin(b.key)) || cmp(a.name, b.name));
  return { grupos, totalCamiones: res.totalCamiones, groupBy: res.groupBy };
}

// ── EL DETALLADO, PARTIDO POR EMPRESA / LISTERO / OBRA (19-sep-2026) ────────
//
// Pedido del cliente: que la lista completa (viaje por viaje) también se pueda sacar
// por empresa, por obra o por listero. El resumido y el de «solo camiones» ya se
// partían; el detallado era una sola tabla larga.
//
// ⭐ NO CUENTA NADA: solo reparte las filas que recibe, sin perder ni repetir
//    ninguna. La suma de los grupos es siempre el total de la lista, con los mismos
//    filtros. Dentro de cada grupo las filas conservan el orden en que venían.
//
// Los grupos van por nombre (A→Z) y los «Sin empresa / listero / ubicación» al
// final, igual que en el resumido y en «solo camiones».

export type GrupoDetalle<T> = { key: string; name: string; filas: T[] };

export function agruparDetalle<T>(
  filas: readonly T[] | null | undefined,
  grupoDe: (r: T) => { key: string; name: string },
): GrupoDetalle<T>[] {
  const map = new Map<string, GrupoDetalle<T>>();
  for (const r of filas ?? []) {
    const g = grupoDe(r);
    const key = String(g?.key ?? '');
    let cur = map.get(key);
    if (!cur) { cur = { key, name: String(g?.name ?? '').trim() || '—', filas: [] }; map.set(key, cur); }
    cur.filas.push(r);
  }
  return Array.from(map.values())
    .sort((a, b) => Number(esCubetaSin(a.key)) - Number(esCubetaSin(b.key)) || cmp(a.name, b.name));
}

export type ResumenFrenteListero = {
  /** Clave interna estable de agrupación/filtro (`frenteId`, `nombre:...` o `SIN_FRENTE`). */
  key: string;
  /** Nombre legible para mostrar en chips y etiquetas (nunca un UUID crudo). */
  label: string;
  count: number;
};

/**
 * Resume la cantidad de viajes por frente para la vista del listero («📊 Viajes por frente»),
 * separando la clave interna (`key`) de la etiqueta visible (`label`).
 * Prioridad del nombre: 1) `frenteNombre` congelado en el viaje, 2) catálogo de frentes por `frenteId`,
 * 3) `'Sin frente'` cuando no tiene frente, o `'Frente sin nombre'` si el ID ya no existe.
 */
export function resumirFrentesListero(
  viajes: readonly { frenteId?: string | null; frenteNombre?: string | null }[] | null | undefined,
  frentesCatalogo?: readonly { id: string; nombre?: string | null }[] | null,
): ResumenFrenteListero[] {
  const nombrePorId = new Map<string, string>();
  for (const f of frentesCatalogo ?? []) {
    const id = String(f?.id ?? '').trim();
    const nom = limpio(f?.nombre);
    if (id && nom) nombrePorId.set(id, nom);
  }

  const map = new Map<string, ResumenFrenteListero>();
  for (const r of viajes ?? []) {
    const key = claveFrenteViaje(r);
    const id = String(r?.frenteId ?? '').trim();
    const nombreResuelto =
      limpio(r?.frenteNombre) ||
      (id ? nombrePorId.get(id) || '' : '');

    const cur = map.get(key);
    if (!cur) {
      const label =
        key === SIN_FRENTE
          ? SIN_NOMBRE.frente
          : nombreResuelto || 'Frente sin nombre';
      map.set(key, { key, label, count: 1 });
    } else {
      cur.count += 1;
      if (nombreResuelto && cur.label === 'Frente sin nombre') {
        cur.label = nombreResuelto;
      }
    }
  }

  return [...map.values()].sort(
    (a, b) =>
      Number(a.key === SIN_FRENTE) - Number(b.key === SIN_FRENTE) ||
      b.count - a.count ||
      cmp(a.label, b.label),
  );
}
