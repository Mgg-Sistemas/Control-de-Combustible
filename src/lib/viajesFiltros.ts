/*
 * LOS TRES FILTROS DE LA LISTA COMPLETA DE VIAJES: listero, empresa y camión.
 *
 * Por qué esto vive acá y no dentro de la pantalla: el número que sale entre
 * paréntesis en cada chip —«ELY ECHARRY (171)»— es un número que la jefa LEE y
 * CREE. Si ese número se cuenta sobre un conjunto de viajes distinto al que
 * termina en la lista de abajo (y en el PDF), la pantalla se contradice sola y
 * nadie sabe cuál de los dos números es el bueno.
 *
 * REGLA DE CONTEO (la de cualquier buscador con facetas):
 *   El contador de un eje se cuenta sobre los viajes que YA PASAN LOS OTROS DOS
 *   filtros, pero NO el suyo propio.
 *
 * · No el suyo propio, porque si no, al marcar un listero todos los demás
 *   listeros pasarían a (0) y no habría cómo comparar ni cómo agregar un segundo.
 * · Sí los otros dos, porque un contador que ignora los filtros activos MIENTE:
 *   con ELY marcado, «FERRECONSTRUCCIONES (71)» hace creer que abajo van a salir
 *   71 viajes cuando saldrán los que hizo ELY en esa empresa, que son menos.
 *
 * Y una regla más, aburrida pero imprescindible:
 *   UNA OPCIÓN MARCADA NUNCA DESAPARECE, aunque su cuenta caiga a 0.
 * Si desapareciera, quedaría un filtro activo INVISIBLE: la lista sale vacía
 * («Sin viajes en el rango seleccionado») y quien mira no tiene ni cómo saber
 * qué lo está tapando, ni dónde desmarcarlo. Pasa solo con cambiar de día
 * teniendo un listero marcado.
 *
 * Por eso lo marcado se guarda en un Map id→etiqueta y no en un Set: la
 * etiqueta hace falta para poder DIBUJAR el chip de algo que ya no aparece en
 * ningún viaje del rango, que es justo cuando más falta hace verlo.
 */

/**
 * Los ejes por los que se puede filtrar la lista.
 *
 * `turno` (☀️ día 7am–7pm · 🌙 noche 7pm–7am) entra por acá y no como un filtro
 * aparte a propósito: así hereda gratis las dos reglas de arriba —su cuenta
 * respeta los otros filtros, y marcarlo baja las cuentas de empresa, listero y
 * camión—. Un filtro de turno por fuera se contradiría con los otros tres en
 * cuanto se marcaran juntos.
 */
export type EjeFiltro = 'listero' | 'empresa' | 'camion' | 'turno' | 'ubicacion' | 'formato' | 'frente' | 'sentido' | 'material' | 'operacion' | 'responsable';
export const EJES_FILTRO: readonly ('listero' | 'empresa' | 'camion' | 'turno' | 'ubicacion' | 'responsable')[] = ['listero', 'empresa', 'camion', 'turno', 'ubicacion', 'responsable'] as const;
export const TODOS_LOS_EJES_FILTRO: readonly EjeFiltro[] = ['listero', 'empresa', 'camion', 'turno', 'ubicacion', 'formato', 'frente', 'sentido', 'material', 'operacion', 'responsable'] as const;

/** Lo marcado en un eje: id → etiqueta. Vacío = «todos». */
export type MarcadosEje = ReadonlyMap<string, string>;
/**
 * `Partial` a propósito: un llamador viejo que todavía no manda el eje nuevo no
 * puede tumbar el panel. Igual que en `pasaFiltros`, un eje que no viene es un
 * eje sin marcar.
 */
export type SeleccionFiltros = Partial<Record<EjeFiltro, MarcadosEje>>;

/** La clave de un viaje en cada eje (id del listero, de la empresa del camión,
 *  del camión). Las calcula la pantalla, que es la que tiene el catálogo. */
export type ClavesViaje = Partial<Record<EjeFiltro, string>>;

export type OpcionFiltro = { id: string; label: string; count: number };

/**
 * ¿Este viaje pasa los filtros? Con `excepto` se ignora un eje — que es
 * justamente lo que hace falta para contar las facetas de ese eje.
 */
export function pasaFiltros(claves: ClavesViaje, sel: SeleccionFiltros, excepto?: EjeFiltro): boolean {
  return TODOS_LOS_EJES_FILTRO.every(
    // `sel[eje]?.size` y no `sel[eje].size`: TypeScript exige el Record completo,
    // pero un eje NUEVO que un llamador viejo todavía no mande llegaría como
    // `undefined` y tumbaría el panel entero con un error ilegible. Un eje que
    // no viene es un eje sin marcar, o sea: no filtra. Pasó al sumar el eje de
    // OBRA el 12-sep-2026.
    (eje) => eje === excepto || !sel[eje]?.size || sel[eje].has(claves[eje] ?? '')
  );
}

/**
 * Opciones de un eje, ya contadas y ordenadas.
 *
 * @param rows      los viajes del rango de fechas (antes de los tres filtros)
 * @param eje       el eje cuyas opciones se arman
 * @param clavesDe  claves del viaje en los tres ejes
 * @param opcionDe  id + etiqueta que le toca a ese viaje EN ESTE EJE
 * @param sel       lo marcado en los tres ejes
 * @param cmp       comparador de etiquetas (el mismo que usa el resto de la app)
 */
export function opcionesDeEje<R>(
  rows: readonly R[],
  eje: EjeFiltro,
  clavesDe: (r: R) => ClavesViaje,
  opcionDe: (r: R) => { id: string; label: string },
  sel: SeleccionFiltros,
  cmp: (a: string, b: string) => number,
): OpcionFiltro[] {
  const m = new Map<string, OpcionFiltro>();
  // Primero, TODO lo marcado — aunque no aparezca en un solo viaje del rango.
  // Entra en 0 y solo sube contando; sin esto, un filtro puesto ayer se vuelve
  // invisible al cambiar de día y tapa la lista sin dar la cara.
  sel[eje]?.forEach((label, id) => m.set(id, { id, label, count: 0 }));
  // Después, lo que hay en el rango (su etiqueta manda: es la más fresca).
  rows.forEach((r) => {
    const o = opcionDe(r);
    const e = m.get(o.id);
    if (e) e.label = o.label; else m.set(o.id, { id: o.id, label: o.label, count: 0 });
  });
  // Y recién ahora se cuenta, sobre los que pasan los OTROS dos filtros.
  rows.forEach((r) => {
    if (!pasaFiltros(clavesDe(r), sel, eje)) return;
    const e = m.get(opcionDe(r).id);
    if (e) e.count += 1;
  });
  // Se muestran las que tienen viajes y, pase lo que pase, las marcadas.
  return Array.from(m.values())
    .filter((o) => o.count > 0 || !!sel[eje]?.has(o.id))
    .sort((a, b) => cmp(a.label, b.label));
}

/**
 * Completa las opciones de un eje con las que ya existen en el catálogo del
 * módulo (frentes de trabajo, formatos de ticket, listeros) para que en la
 * Lista completa de viajes siempre se puedan ver y elegir uno o varios aunque
 * en el corte o filtro actual tengan 0 viajes.
 */
export function conCatalogoOpciones(
  opciones: readonly OpcionFiltro[],
  catalogo: readonly { id: string; label: string }[],
  cmp: (a: string, b: string) => number,
): OpcionFiltro[] {
  const m = new Map<string, OpcionFiltro>();
  const porNombre = new Set<string>();
  opciones.forEach((o) => {
    m.set(o.id, { ...o });
    porNombre.add(o.label.trim().toLowerCase());
  });
  catalogo.forEach((c) => {
    const id = String(c?.id ?? '').trim();
    const label = String(c?.label ?? '').trim();
    if (!id || !label) return;
    if (m.has(id) || porNombre.has(label.toLowerCase())) return;
    m.set(id, { id, label, count: 0 });
    porNombre.add(label.toLowerCase());
  });
  return Array.from(m.values()).sort((a, b) => {
    const aSin = a.id.startsWith('__sin_');
    const bSin = b.id.startsWith('__sin_');
    if (aSin !== bSin) return aSin ? 1 : -1;
    return cmp(a.label, b.label);
  });
}

/**
 * EL BUSCADOR DE LOS FILTROS: deja solo las opciones que coinciden con lo que se
 * escribió.
 *
 * Hace falta por lo mismo que la placa en la etiqueta: los camiones de la flota
 * se llaman TODOS "CAMION VOLTEO TORONTO", así que la fila de camión son treinta
 * pastillas y encontrar una es imposible a ojo.
 *
 * ⚠️ LO MARCADO NUNCA SE ESCONDE, coincida o no con la búsqueda. Es la misma
 *    regla que ya rige en `opcionesDeEje`, y por el mismo motivo: un filtro que
 *    desaparece de la vista sigue filtrando la lista de abajo, y entonces la
 *    pantalla muestra pocos viajes sin nada que explique por qué. Un buscador
 *    que esconde el filtro activo es exactamente esa trampa otra vez.
 *
 * `normalizar` se recibe en vez de importarse para que este archivo siga sin
 * dependencias (es lo que lo hace probable sin montar la app) — la pantalla le
 * pasa el mismo `norm` que usa el resto del sistema.
 */
export function filtrarOpciones(
  opciones: readonly OpcionFiltro[],
  texto: string,
  marcados: MarcadosEje,
  normalizar: (s: string) => string,
): OpcionFiltro[] {
  const q = normalizar(texto || '').trim();
  if (!q) return [...opciones];
  return opciones.filter((o) => marcados.has(o.id) || normalizar(o.label).includes(q));
}

/**
 * Etiquetas de los filtros marcados que NO le corresponden a NINGÚN viaje del
 * rango — típicamente los que quedaron puestos de otro día. Es la explicación
 * concreta de una lista vacía: sin esto solo se ve «Sin viajes en el rango».
 *
 * Ojo con lo que NO reporta: una COMBINACIÓN imposible (un listero y un camión
 * que sí existen en el rango, pero nunca juntos) no cae acá, porque ninguno de
 * los dos sobra por sí solo. Para ese caso el mensaje correcto es que la
 * combinación no dio nada, no señalar a uno de los dos.
 */
export function marcadosFueraDelRango<R>(
  rows: readonly R[],
  clavesDe: (r: R) => ClavesViaje,
  sel: SeleccionFiltros,
): Array<{ eje: EjeFiltro; label: string }> {
  // Se arma recorriendo EJES_FILTRO y no escribiendo los ejes a mano: cuando se
  // agregó `turno` como cuarto eje, la versión escrita a mano dejaba su cubeta
  // en `undefined` y esto reventaba con «Cannot read properties of undefined».
  const presentes = Object.fromEntries(TODOS_LOS_EJES_FILTRO.map((eje) => [eje, new Set<string>()])) as Record<EjeFiltro, Set<string>>;
  rows.forEach((r) => {
    const c = clavesDe(r);
    TODOS_LOS_EJES_FILTRO.forEach((eje) => {
      const clave = c[eje];
      // Un llamador viejo puede no calcular todavía el eje nuevo. Eso no es un
      // dato «presente»: marcarlo como tal es lo que hacía creer que un filtro
      // sobraba cuando en realidad el eje ni se estaba midiendo.
      if (clave !== undefined) presentes[eje].add(clave);
    });
  });
  // Se devuelve el EJE junto a la etiqueta: sin él, un mensaje como
  // «(☀️ Día, MGG, MGG)» es irresoluble cuando un listero se apellida igual que
  // una empresa. Quien lo pinta le pone el ícono que corresponda.
  const fuera: Array<{ eje: EjeFiltro; label: string }> = [];
  TODOS_LOS_EJES_FILTRO.forEach((eje) => {
    // `?.` por lo mismo que en `pasaFiltros`: un eje que un llamador viejo no
    // manda no puede tumbar el panel. Volvió a pasar al sumar OBRA (12-sep-2026),
    // que es el quinto eje — exactamente el mismo tropiezo que con el cuarto.
    sel[eje]?.forEach((label, id) => { if (!presentes[eje].has(id)) fuera.push({ eje, label }); });
  });
  return fuera;
}

/**
 * Cómo se NOMBRA el rango de fechas en pantalla y en el encabezado del PDF.
 *
 * ⚠️ En «días específicos» NO se puede decir «del 5 al 22»: los días marcados
 * no tienen por qué ser consecutivos. Marcando el 5 y el 22, ese texto hace
 * leer el reporte como 18 jornadas cuando trae 2 — y quien lo recibe concluye
 * que la flota trabajó una miseria. Se dicen los días, uno por uno.
 *
 * @param porDias  true si el modo es «días específicos»
 * @param desde    primera jornada del rango (AAAA-MM-DD)
 * @param hasta    última jornada del rango (AAAA-MM-DD)
 * @param dias     los días marcados (solo importa si `porDias`)
 * @param dmy      cómo se escribe una fecha para el usuario (DD/MM/AAAA)
 */
export function etiquetaRangoViajes(
  porDias: boolean,
  desde: string,
  hasta: string,
  dias: Iterable<string>,
  dmy: (iso: string) => string,
): string {
  if (!porDias) return desde === hasta ? dmy(desde) : `${dmy(desde)} al ${dmy(hasta)}`;
  const d = Array.from(dias).sort();
  if (d.length === 0) return 'sin días marcados';
  if (d.length === 1) return dmy(d[0]);
  // Con muchos días la lista completa no cabe en un subtítulo; se dice cuántas
  // jornadas son y entre qué extremos, pero NUNCA «del X al Y».
  if (d.length <= 8) return `${d.length} jornadas sueltas: ${d.map(dmy).join(', ')}`;
  return `${d.length} jornadas sueltas entre ${dmy(d[0])} y ${dmy(d[d.length - 1])}`;
}

/*
 * ── FILTRO POR RANGO DE HORAS Y MINUTOS (28-sep-2026) ───────────────────────
 *
 * Pedido del cliente: «quiero la opción también de minutos y horas, por si
 * quiero un rango de horas en específico». Recorta los viajes de los días ya
 * elegidos a una franja horaria: de 08:00 a 10:15, o solo desde, o solo hasta.
 *
 * ⭐ DESDE > HASTA CRUZA LA MEDIANOCHE: «de 22:00 a 02:00» son la noche y su
 *    madrugada — que es exactamente cómo trabaja la jornada (7am a 7am). Sin
 *    esta regla, el turno de noche no se podría pedir nunca de una sola vez.
 *
 * ⭐ AMBOS EXTREMOS INCLUSIVE: un viaje de las 10:15 en punto SÍ entra en
 *    «hasta 10:15» — el que mira piensa en horas de reloj, no en semiabiertos.
 */

/**
 * «8», «08», «8:5», «830», «0830» y «08:30» → «HH:MM». Devuelve null si el
 * texto no es una hora (y también con el texto vacío: vacío = sin filtro).
 * Una hora suelta vale como en punto: «8» es «08:00».
 */
export function normalizaHora(texto: unknown): string | null {
  const t = String(texto ?? '').trim();
  if (!t) return null;
  let h: number, m: number;
  const conDosPuntos = /^(\d{1,2})[:.](\d{1,2})$/.exec(t);
  if (conDosPuntos) { h = Number(conDosPuntos[1]); m = Number(conDosPuntos[2]); }
  else if (/^\d{1,2}$/.test(t)) { h = Number(t); m = 0; }
  else if (/^\d{3,4}$/.test(t)) { h = Number(t.slice(0, t.length - 2)); m = Number(t.slice(-2)); }
  else return null;
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const minutosDeHora = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * ¿Un viaje registrado en el minuto `minutosDelDia` (hora·60+minuto, en
 * Caracas) cae dentro de la franja? `desde`/`hasta` vienen ya normalizados
 * («HH:MM») o null; los dos null = sin filtro, pasa todo.
 */
export function pasaRangoHoras(minutosDelDia: number, desde: string | null, hasta: string | null): boolean {
  const a = desde === null ? null : minutosDeHora(desde);
  const b = hasta === null ? null : minutosDeHora(hasta);
  if (a === null && b === null) return true;
  if (a === null) return minutosDelDia <= (b as number);
  if (b === null) return minutosDelDia >= a;
  // De 22:00 a 02:00: la franja cruza la medianoche y son DOS pedazos.
  if (a > b) return minutosDelDia >= a || minutosDelDia <= b;
  return minutosDelDia >= a && minutosDelDia <= b;
}

/** Cómo se NOMBRA la franja en pantalla y en el PDF. Null sin filtro: el
 *  encabezado de siempre no puede cambiar ni una letra por una opción apagada. */
export function textoRangoHoras(desde: string | null, hasta: string | null): string | null {
  if (desde === null && hasta === null) return null;
  if (desde === null) return `hasta las ${hasta}`;
  if (hasta === null) return `desde las ${desde}`;
  if (desde === hasta) return `a las ${desde}`;
  return `de ${desde} a ${hasta}${desde > hasta ? ' (cruza la medianoche)' : ''}`;
}

/*
 * ── BUSCAR UN VIAJE POR SU NÚMERO DE TICKET (17-sep-2026) ───────────────────
 *
 * Pedido del cliente: con el número que va impreso en el papel (CDT-000410),
 * llegar al viaje. El mismo buscador que ya filtraba las pastillas ahora
 * también recorta la lista cuando lo escrito ES un número de ticket.
 *
 * ⭐ SOLO cuando lo escrito parece un ticket: puros dígitos, o empieza por
 *    «CDT». Si no, buscar "TORONTO" o el nombre de un listero dejaría la lista
 *    en cero, que es lo contrario de lo que se pidió.
 *
 * ⚠️ El ticket se busca DENTRO DEL RANGO DE FECHAS elegido: un ticket de otro mes
 *    no aparece hasta ampliar el rango. La pantalla lo dice cuando no encuentra
 *    nada, porque si no parece que el ticket no existe.
 */

/** Deja solo letras y números, en mayúsculas: «cdt-000410» y «CDT 000410» son lo mismo. */
const soloAlfaNum = (s: unknown): string => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const soloDigitos = (s: unknown): string => String(s ?? '').replace(/[^0-9]/g, '');

/**
 * ¿Lo escrito es una búsqueda de ticket? Devuelve el texto normalizado, o null.
 * Vale «191», «000191», «CDT-000191» y «cdt 191».
 */
export function tiqueBuscado(texto: unknown): string | null {
  const t = soloAlfaNum(texto);
  if (!t) return null;
  const esTique = /^[0-9]+$/.test(t) || (t.startsWith('CDT') && soloDigitos(t).length > 0);
  return esTique ? t : null;
}

/**
 * ¿El folio de este viaje es el que se busca?
 *
 * Con un número, la coincidencia es EXACTA por número: «191» encuentra
 * CDT-000191 sin escribir los ceros, y NO trae el 19, el 1910 ni el 1191.
 *
 * ⚠️ Se probó con «contiene» y estaba mal: escribir «19» devolvía CDT-000191,
 *    CDT-001900 y CDT-000019 juntos. En una pantalla desde la que se reimprime
 *    un ticket y se cobra, parecerse no alcanza.
 *
 * Escribiendo el folio con su «CDT» sí se admite un pedazo («CDT0004»), porque
 * ahí quien busca ya está escribiendo el folio y espera ver los que empiezan igual.
 */
export function coincideTique(folio: unknown, buscado: string | null): boolean {
  if (!buscado) return true;
  const f = soloAlfaNum(folio);
  if (!f) return false; // un viaje sin ticket nunca es el ticket que se busca
  const dF = soloDigitos(f), dB = soloDigitos(buscado);
  if (/^[0-9]+$/.test(buscado)) return !!dF && !!dB && Number(dF) === Number(dB);
  return f.includes(buscado) || (!!dF && !!dB && Number(dF) === Number(dB));
}

/** Valida que una cadena sea una fecha ISO real (AAAA-MM-DD). */
export function esFechaISODia(iso: unknown): boolean {
  const s = String(iso ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

/**
 * Agrega un día específico al conjunto sin permitir vacíos ni fechas corruptas.
 * Usado por «🎯 Días específicos» para evitar que el selector nativo web cierre
 * el calendario al cambiar de mes o inserte "" al tocar «Borrar».
 */
export function agregarDiaEspecifico(
  actual: ReadonlySet<string>,
  iso: unknown,
): { dias: Set<string>; estado: 'agregado' | 'duplicado' | 'invalido' } {
  const limpia = String(iso ?? '').trim();
  const next = new Set(actual);
  if (!esFechaISODia(limpia)) return { dias: next, estado: 'invalido' };
  if (next.has(limpia)) return { dias: next, estado: 'duplicado' };
  next.add(limpia);
  return { dias: next, estado: 'agregado' };
}
