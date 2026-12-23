// LOS DATOS DEL REPORTE DE COMIDAS (18-sep-2026).
//
// Pedido del cliente: «poder imprimir los pdf, para empresa, para personas, para
// cualquier día que filtre, para un tipo de comida, o poder seleccionar varias
// opciones para poder imprimir».
//
// Acá vive el FILTRO (qué entregas entran) y el agrupado. Lo que se OCULTA del
// papel vive aparte, en `comidaReporteOpciones.ts`. Son dos cosas distintas a
// propósito:
//
//   · el FILTRO cambia los totales  → sale escrito en el cuadro de alcance
//   · la PASTILLA oculta columnas   → los totales no cambian
//
// Si se mezclaran, un total sin su cuadro de alcance sería un número imposible
// de auditar después: nadie sabría si faltan empresas o si solo se escondió una
// columna. Por eso `alcanceEnPalabras` NO es decorativo — es la única forma de
// leer el papel seis meses más tarde.
//
// Solo importa `cobroComidas` (que no importa nada), para que el precio del
// reporte sea EL MISMO que muestra la tarjeta de cobro en pantalla. Dos maneras
// de calcular la misma plata es como se termina discutiendo una factura.
//
// Prueba: scripts/test-comida-reporte.mjs

import { ContextoPrecio, DescuentoComida, precioDeEntrega, PrecioComida } from './cobroComidas';

/** Una entrega por QR de empresa (food_company_meals). */
export type EntregaEmpresa = {
  id?: string;
  company_id?: string | null;
  company_name?: string | null;
  meal_type?: string | null;
  meal_date: string;
  delivered?: number | string | null;
  unit_cost?: number | string | null;
  item_label?: string | null;
  note?: string | null;
  delivered_at?: string | null;
  created_by_name?: string | null;
};

/** Una entrega por carnet (food_distributions). */
export type EntregaPersona = {
  id?: string;
  employee_id?: string | null;
  employee_name?: string | null;
  cedula?: string | null;
  meal_type?: string | null;
  distribution_date: string;
  meals?: number | string | null;
  note?: string | null;
  delivered_at?: string | null;
  created_by_name?: string | null;
  // Contactos de cocina (21-sep-2026). Las filas de nómina no los traen.
  contacto_id?: string | null;
  cobrar_a?: string | null;
  contacto_company_id?: string | null;
  contacto_company_nombre?: string | null;
  /** Plato de «Otros» de un contacto (22-sep-2026). Las filas de nómina nunca lo traen. */
  item_label?: string | null;
  /** Encargado de Cocina congelado en la entrega (07-dic-2026). */
  encargado_id?: string | null;
};

/**
 * Qué entra en el papel. Una lista VACÍA quiere decir «todas»: es lo que espera
 * quien abre el reporte y no toca nada, y evita el papel en blanco por haber
 * abierto el filtro sin elegir.
 */
export type FiltroComida = {
  desde: string;
  hasta: string;
  /** Claves de empresa (company_id, o el nombre si la entrega no guardó id). */
  empresas: string[];
  /** Claves de persona (employee_id, o cédula, o el nombre). */
  personas: string[];
  /** Tiempos de comida: desayuno, almuerzo, lunch, cena, otros. */
  comidas: string[];
  /** ¿Entran las entregas por QR de empresa? */
  conEmpresas: boolean;
  /** ¿Entran las entregas por carnet (nómina)? */
  conPersonas: boolean;
  /** ¿Entran las entregas de carnets grupales (QR grupal)? (23-dic-2026) */
  conGruposQr?: boolean;
  /** IDs de carnets grupales seleccionados (`comida_qr_grupos.id`). Vacío = todos los carnets grupales. */
  gruposQr?: string[];
  /**
   * ¿Entran las entregas a contactos de cocina? (21-sep-2026)
   *
   * ⚠️ OPCIONAL, Y SIN PONER VALE «SÍ». Se lee siempre como `conContactos !== false`.
   *    Es la misma regla de la casa —«lo que no se tocó, entra»— y además hace que
   *    todo el que arma un filtro sin conocer este campo siga sacando el papel
   *    completo, en vez de perder a los contactos sin enterarse.
   */
  conContactos?: boolean;
  /** Claves de encargado de contacto de cocina (`comida_encargados.id` o `SIN_ENCARGADO_FILTRO`). Vacío = todos. */
  encargados?: string[];
};

export const SIN_ENCARGADO_FILTRO = '__sin_encargado__';

export const FILTRO_COMIDA_TODO: FiltroComida = {
  desde: '', hasta: '', empresas: [], personas: [], comidas: [], conEmpresas: true, conPersonas: true, conGruposQr: false, gruposQr: [], conContactos: true, encargados: [],
};

/** Mapa precalculado de un carnet grupal (QR grupal) para filtrar y agrupar en el reporte. */
export type MapaGrupoQrReporte = {
  id: string;
  nombre: string;
  empleadoIds: Set<string>;
  /** Etiqueta de cupo adicional: `[QR_GRUPO_ADICIONAL:<id>]`. */
  tagAdicional?: string;
  /** Prefijo de nota automática: `Despachado por QR grupal: <nombre>`. */
  notaPrefijo?: string;
};

/** ¿Esta entrega es de un contacto de cocina (y no de un carnet de nómina)? */
export const esDeContacto = (r: EntregaPersona | null | undefined): boolean => !!String(r?.contacto_id ?? '').trim();
/** ¿El filtro deja entrar a los contactos? Sin el dato, sí. */
export const entranContactos = (f: FiltroComida): boolean => f.conContactos !== false;

const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const dia = (v: unknown) => String(v ?? '').slice(0, 10);
const redondear = (n: number) => Math.round(n * 100) / 100;

/** Clave con la que se agrupa una empresa. El id manda; si la entrega vieja no
 *  lo guardó, el nombre hace de clave (es lo que ya hace la pantalla). */
export const claveEmpresa = (r: EntregaEmpresa): string => limpio(r.company_id) || limpio(r.company_name);

/**
 * Clave con la que se agrupa una persona: contacto, ficha, cédula o nombre, en ese orden.
 *
 * ⭐ EL CONTACTO VA PRIMERO (21-sep-2026). Es su identidad de verdad: si a alguien le
 *    corrigen la cédula o el nombre en la agenda, sus entregas viejas (que guardaron
 *    lo escrito ese día) seguirían agrupándose por el texto viejo y su cuenta saldría
 *    partida en dos renglones. Las filas de nómina no traen `contacto_id`, así que
 *    para ellas la clave es exactamente la de siempre.
 */
export const clavePersona = (r: EntregaPersona): string =>
  limpio(r.contacto_id) || limpio(r.employee_id) || limpio(r.cedula) || limpio(r.employee_name);

const entreFechas = (f: string, desde: string, hasta: string): boolean => {
  if (!f) return false;
  const [a, b] = desde && hasta && desde > hasta ? [hasta, desde] : [desde, hasta];
  if (a && f < a) return false;
  if (b && f > b) return false;
  return true;
};

/** Una lista vacía NO filtra: significa «todas». */
const pasa = (lista: string[] | null | undefined, clave: string): boolean =>
  !lista || lista.length === 0 || lista.includes(clave);

/**
 * EL FILTRO, ACOTADO A LO QUE DE VERDAD SE CARGÓ.
 *
 * ⚠️ El papel solo puede hablar de lo que la pantalla trajo. Dos formas de que
 *    dijera otra cosa, las dos encontradas al revisar (18-sep-2026):
 *
 *    · FECHAS: en la PC el campo de fecha deja ESCRIBIR una fuera del rango (el
 *      navegador marca `min`/`max` como inválido pero no corrige el valor). El
 *      papel decía «del 1 al 18» con un solo día adentro. Por eso las fechas se
 *      recortan ACÁ, no en el calendario: una fecha vacía (el «Borrar» del
 *      selector de Android, o a medio escribir) vale como el borde cargado.
 *
 *    · SELECCIONES: una empresa marcada que ya no está en lo cargado seguía
 *      filtrando, sin verse y sin poder desmarcarse. Se descarta lo que no está.
 */
/** ¿Esta entrega de `food_distributions` pertenece al carnet grupal indicado? */
export function entregaPerteneceAGrupoQr(r: EntregaPersona, g: MapaGrupoQrReporte): boolean {
  if (esDeContacto(r)) return false;
  const eid = limpio(r.employee_id);
  if (eid && g.empleadoIds.has(eid)) return true;
  const nota = limpio(r.note);
  if (!nota) return false;
  if (g.tagAdicional && nota.includes(g.tagAdicional)) return true;
  const pref = limpio(g.notaPrefijo);
  if (pref) {
    const nl = nota.toLowerCase();
    const pl = pref.toLowerCase();
    if (nl.startsWith(pl)) {
      const resto = nl.slice(pl.length).trim();
      if (!resto || resto.startsWith('|') || resto.startsWith('·') || resto.startsWith('[')) return true;
    }
  }
  return false;
}

export function acotarFiltro(
  f: FiltroComida,
  cargado: { desde: string; hasta: string; empresas: string[]; personas: string[]; gruposQr?: string[] },
): FiltroComida {
  const d = dia(f.desde);
  const h = dia(f.hasta);
  let desde = d && d >= cargado.desde && d <= cargado.hasta ? d : cargado.desde;
  let hasta = h && h <= cargado.hasta && h >= cargado.desde ? h : cargado.hasta;
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  const empresasOk = new Set(cargado.empresas);
  const personasOk = new Set(cargado.personas);
  const gruposQrOk = cargado.gruposQr ? new Set(cargado.gruposQr) : null;
  return {
    ...f,
    desde,
    hasta,
    empresas: f.empresas.filter((k) => empresasOk.has(k)),
    personas: f.personas.filter((k) => personasOk.has(k)),
    ...(gruposQrOk ? { gruposQr: (f.gruposQr ?? []).filter((k) => gruposQrOk.has(k)) } : {}),
  };
}

/** Las entregas que entran en el papel, ya filtradas por todo. */
export function filtrarComidas(
  entregas: { empresas?: EntregaEmpresa[] | null; personas?: EntregaPersona[] | null },
  f: FiltroComida,
  encargadoPorContacto?: Map<string, string | null> | null,
  encargadoPorEmpleado?: Map<string, string | null> | null,
  gruposQrMapa?: readonly MapaGrupoQrReporte[] | null,
): { empresas: EntregaEmpresa[]; personas: EntregaPersona[] } {
  const filtroEnc = (f.encargados ?? []).filter(Boolean);
  const filtroGrupos = (f.gruposQr ?? []).filter(Boolean);
  const gruposActivos = f.conGruposQr && gruposQrMapa?.length
    ? (filtroGrupos.length ? gruposQrMapa.filter((g) => filtroGrupos.includes(g.id)) : gruposQrMapa)
    : [];
  const empresas = !f.conEmpresas ? [] : (entregas.empresas ?? []).filter(
    (r) => entreFechas(dia(r.meal_date), f.desde, f.hasta)
      && pasa(f.empresas, claveEmpresa(r))
      && pasa(f.comidas, limpio(r.meal_type)),
  );
  // Las entregas individuales, de carnets grupales y de contactos viven en la misma
  // tabla (`food_distributions`), pero cada una responde a su interruptor.
  const personas = (entregas.personas ?? []).filter(
    (r) => {
      if (esDeContacto(r)) {
        if (!entranContactos(f)) return false;
      } else {
        const entraPorCarnet = f.conPersonas;
        const entraPorGrupoQr = Boolean(f.conGruposQr) && gruposActivos.some((g) => entregaPerteneceAGrupoQr(r, g));
        if (!entraPorCarnet && !entraPorGrupoQr) return false;
      }
      if (!entreFechas(dia(r.distribution_date), f.desde, f.hasta)) return false;
      if (!pasa(f.personas, clavePersona(r))) return false;
      if (!pasa(f.comidas, limpio(r.meal_type))) return false;
      if (filtroEnc.length === 0) return true;
      const encId = limpio(r.encargado_id)
        || (esDeContacto(r)
          ? limpio(encargadoPorContacto?.get(limpio(r.contacto_id)))
          : limpio(encargadoPorEmpleado?.get(limpio(r.employee_id))));
      return filtroEnc.includes(encId || SIN_ENCARGADO_FILTRO);
    },
  );
  return { empresas, personas };
}

// ── LA PLATA ────────────────────────────────────────────────────────────────
//
// ⭐ LA MISMA REGLA QUE LA TARJETA DE COBRO, AL PIE DE LA LETRA
//    (`calcularCobroComidas` en cobroComidas.ts): los dos llaman a
//    `precioDeEntrega`, REDONDEADO a centavos ANTES de multiplicar, por la
//    cantidad ENTERA. Dos maneras de calcular la misma plata es como se termina
//    discutiendo una factura: el papel y la tarjeta tienen que dar lo mismo.
//
// ⭐ EL COSTO ESCRITO AL REGISTRAR (`unit_cost`) SOLO CUENTA EN «OTROS», y solo
//    mientras el plato no tenga precio propio en la tabla (18-sep-2026, decisión del
//    cliente). En las cuatro comidas fijas manda la tabla de precios, y un precio
//    anulado o un día antes del primer precio sigue siendo «sin precio» aunque la
//    cocina haya escrito un costo. La regla vive en UN solo sitio
//    (`precioDeEntrega`) y la prueba compara los dos cálculos. `platoAPrecio` es
//    el mismo que recibe la tarjeta (`resolverPlatos` en comidaPlatos.ts).
//
// ⚠️ Una entrega sin precio NO suma cero en silencio: suma «sin precio», y el
//    papel lo dice. Un monto que se come las comidas sin precio es una factura
//    corta, y la corrige el cliente, no el sistema.
//
// ⚠️ Esto es el VALOR de lo entregado, no lo que se COBRA: la tarjeta además
//    separa el consumo interno (nómina propia que no se cobra). Lo cobrable, por
//    cuenta, sale en «📄 PDF del cobro». Por eso la columna dice «Valor».

export type MontoEntrega = { monto: number; conPrecio: boolean; precioUnitario: number };

/** Del nombre del plato de «Otros» a su categoría de precio. */
export type PlatoAPrecio = ((nombre: unknown) => string | null) | null | undefined;

function montoCon(
  cantidad: unknown, categoria: unknown, fecha: unknown, precios: PrecioComida[] | null | undefined,
  costoEscrito?: unknown, categoriaPlato?: string | null,
): MontoEntrega {
  const cant = Math.floor(num(cantidad));
  const cat = limpio(categoria);
  const p = cat ? precioDeEntrega(precios, cat, dia(fecha), costoEscrito, categoriaPlato) : null;
  if (!p) return { monto: 0, conPrecio: false, precioUnitario: 0 };
  return { monto: redondear(cant * p.precio), conPrecio: true, precioUnitario: p.precio };
}

export type OptsPrecioReporte = {
  descuentos?: DescuentoComida[] | null;
  encargadoPorContacto?: Map<string, string | null> | null;
  encargadoPorEmpleado?: Map<string, string | null> | null;
};

function montoConAlcance(
  cantidad: unknown, categoria: unknown, fecha: unknown, precios: PrecioComida[] | null | undefined,
  costoEscrito: unknown, categoriaPlato: string | null, ctx: ContextoPrecio, descuentos?: DescuentoComida[] | null,
): MontoEntrega {
  const cant = Math.floor(num(cantidad));
  const cat = limpio(categoria);
  const p = cat ? precioDeEntrega(precios, cat, dia(fecha), costoEscrito, categoriaPlato, ctx, descuentos) : null;
  if (!p) return { monto: 0, conPrecio: false, precioUnitario: 0 };
  return { monto: redondear(cant * p.precio), conPrecio: true, precioUnitario: p.precio };
}

export function montoDeEmpresa(r: EntregaEmpresa, precios: PrecioComida[] | null | undefined, platoAPrecio?: PlatoAPrecio, optsPrecio?: OptsPrecioReporte): MontoEntrega {
  const catPlato = limpio(r.meal_type) === 'otros' && platoAPrecio ? platoAPrecio(r.item_label) : null;
  if (optsPrecio || (precios ?? []).some((p) => p?.alcance_tipo && p.alcance_tipo !== 'general')) {
    return montoConAlcance(r.delivered, r.meal_type, r.meal_date, precios, r.unit_cost, catPlato, { empresaId: r.company_id || null }, optsPrecio?.descuentos);
  }
  return montoCon(r.delivered, r.meal_type, r.meal_date, precios, r.unit_cost, catPlato);
}

export function montoDePersona(r: EntregaPersona, precios: PrecioComida[] | null | undefined, platoAPrecio?: PlatoAPrecio, optsPrecio?: OptsPrecioReporte): MontoEntrega {
  // El «Otros» de un contacto (22-sep-2026) vale lo que diga el catálogo de platos, igual
  // que el de una empresa. Sin costo escrito: por carnet nunca lo hubo.
  const catPlato = limpio(r.meal_type) === 'otros' && platoAPrecio ? platoAPrecio(r.item_label) : null;
  if (optsPrecio || (precios ?? []).some((p) => p?.alcance_tipo && p.alcance_tipo !== 'general')) {
    const cid = limpio(r.contacto_id) || null;
    const eid = limpio(r.employee_id) || null;
    const encId = limpio(r.encargado_id)
      || (cid ? limpio(optsPrecio?.encargadoPorContacto?.get(cid)) : '')
      || (eid ? limpio(optsPrecio?.encargadoPorEmpleado?.get(eid)) : '')
      || null;
    const ctx: ContextoPrecio = {
      contactoId: cid,
      empresaId: r.cobrar_a === 'empresa' ? (limpio(r.contacto_company_id) || null) : null,
      encargadoId: encId,
    };
    return montoConAlcance(r.meals, r.meal_type, r.distribution_date, precios, undefined, catPlato, ctx, optsPrecio?.descuentos);
  }
  return montoCon(r.meals, r.meal_type, r.distribution_date, precios, undefined, catPlato);
}

// ── LOS AGRUPADOS ───────────────────────────────────────────────────────────

export type GrupoComida = {
  clave: string;
  nombre: string;
  /** Cantidad por tiempo de comida. */
  porComida: Record<string, number>;
  total: number;
  monto: number;
  sinPrecio: number;
  /** Días distintos con al menos una entrega. */
  dias: number;
};

const cmp = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

function armarGrupos<T>(
  filas: T[],
  clave: (r: T) => string,
  nombre: (r: T) => string,
  comida: (r: T) => string,
  cantidad: (r: T) => number,
  fecha: (r: T) => string,
  monto: (r: T) => MontoEntrega,
): GrupoComida[] {
  const map = new Map<string, GrupoComida & { _dias: Set<string> }>();
  filas.forEach((r) => {
    const k = clave(r) || '—';
    let g = map.get(k);
    if (!g) {
      g = { clave: k, nombre: nombre(r) || '—', porComida: {}, total: 0, monto: 0, sinPrecio: 0, dias: 0, _dias: new Set() };
      map.set(k, g);
    }
    const c = cantidad(r);
    const cat = comida(r) || 'sin_comida';
    g.porComida[cat] = (g.porComida[cat] || 0) + c;
    g.total += c;
    const m = monto(r);
    if (m.conPrecio) g.monto = redondear(g.monto + m.monto);
    else g.sinPrecio += c;
    g._dias.add(fecha(r));
  });
  return Array.from(map.values())
    .map((g) => { g.dias = g._dias.size; return g; })
    .sort((a, b) => cmp(a.nombre, b.nombre));
}

export function agruparEmpresas(filas: EntregaEmpresa[], precios: PrecioComida[] | null | undefined, platoAPrecio?: PlatoAPrecio, optsPrecio?: OptsPrecioReporte): GrupoComida[] {
  return armarGrupos(
    filas, claveEmpresa, (r) => limpio(r.company_name), (r) => limpio(r.meal_type),
    (r) => num(r.delivered), (r) => dia(r.meal_date), (r) => montoDeEmpresa(r, precios, platoAPrecio, optsPrecio),
  );
}

export function agruparPersonas(filas: EntregaPersona[], precios: PrecioComida[] | null | undefined, platoAPrecio?: PlatoAPrecio, optsPrecio?: OptsPrecioReporte): GrupoComida[] {
  return armarGrupos(
    filas, clavePersona, (r) => limpio(r.employee_name), (r) => limpio(r.meal_type),
    (r) => num(r.meals), (r) => dia(r.distribution_date), (r) => montoDePersona(r, precios, platoAPrecio, optsPrecio),
  );
}

/** Agrupa entregas filtradas por cada carnet grupal (QR grupal) con entregas en el período. */
export function agruparPorGrupoQr(
  filas: EntregaPersona[],
  gruposQrMapa: readonly MapaGrupoQrReporte[] | null | undefined,
  gruposSelIds?: readonly string[] | null,
  precios?: PrecioComida[] | null,
  platoAPrecio?: PlatoAPrecio,
  optsPrecio?: OptsPrecioReporte,
): GrupoComida[] {
  if (!filas.length || !gruposQrMapa?.length) return [];
  const sel = (gruposSelIds ?? []).filter(Boolean);
  const objetivos = sel.length ? gruposQrMapa.filter((g) => sel.includes(g.id)) : gruposQrMapa;
  const res: GrupoComida[] = [];
  for (const g of objetivos) {
    const delGrupo = filas.filter((r) => entregaPerteneceAGrupoQr(r, g));
    if (!delGrupo.length) continue;
    const porComida: Record<string, number> = {};
    let total = 0;
    let monto = 0;
    let sinPrecio = 0;
    const dias = new Set<string>();
    for (const r of delGrupo) {
      const c = num(r.meals);
      const cat = limpio(r.meal_type) || 'sin_comida';
      porComida[cat] = (porComida[cat] || 0) + c;
      total += c;
      const m = montoDePersona(r, precios, platoAPrecio, optsPrecio);
      if (m.conPrecio) monto = redondear(monto + m.monto);
      else sinPrecio += c;
      dias.add(dia(r.distribution_date));
    }
    res.push({
      clave: g.id,
      nombre: g.nombre || '—',
      porComida,
      total,
      monto,
      sinPrecio,
      dias: dias.size,
    });
  }
  return res.sort((a, b) => cmp(a.nombre, b.nombre));
}

/** La cédula de cada persona, para la columna (la clave no siempre es la cédula). */
export function cedulasPorClave(filas: EntregaPersona[]): Map<string, string> {
  const m = new Map<string, string>();
  filas.forEach((r) => {
    const k = clavePersona(r);
    if (k && !m.get(k)) m.set(k, limpio(r.cedula));
  });
  return m;
}

export type TotalesComida = {
  porComida: Record<string, number>;
  total: number;
  monto: number;
  sinPrecio: number;
  empresas: number;
  personas: number;
};

export function totalesDeGrupos(empresas: GrupoComida[], personas: GrupoComida[]): TotalesComida {
  const t: TotalesComida = { porComida: {}, total: 0, monto: 0, sinPrecio: 0, empresas: empresas.length, personas: personas.length };
  [...empresas, ...personas].forEach((g) => {
    Object.entries(g.porComida).forEach(([k, v]) => { t.porComida[k] = (t.porComida[k] || 0) + v; });
    t.total += g.total;
    t.monto = redondear(t.monto + g.monto);
    t.sinPrecio += g.sinPrecio;
  });
  return t;
}

/** Monto total ($) agrupado por tipo de comida usando la misma regla de precios por fecha. */
export function montoPorComidaDe(
  entregas: { empresas: EntregaEmpresa[]; personas: EntregaPersona[] },
  precios: PrecioComida[] | null | undefined,
  platoAPrecio?: PlatoAPrecio,
  optsPrecio?: OptsPrecioReporte,
): Record<string, number> {
  const res: Record<string, number> = {};
  (entregas.empresas ?? []).forEach((r) => {
    const k = limpio(r.meal_type) || 'sin_comida';
    const m = montoDeEmpresa(r, precios, platoAPrecio, optsPrecio);
    if (m.conPrecio) res[k] = redondear((res[k] || 0) + m.monto);
  });
  (entregas.personas ?? []).forEach((r) => {
    const k = limpio(r.meal_type) || 'sin_comida';
    const m = montoDePersona(r, precios, platoAPrecio, optsPrecio);
    if (m.conPrecio) res[k] = redondear((res[k] || 0) + m.monto);
  });
  return res;
}

const fmtUsd = (n: number) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Precio unitario (o rango si varió en las fechas) por cada comida. */
export function precioUnitarioPorComidaDe(
  entregas: { empresas: EntregaEmpresa[]; personas: EntregaPersona[] },
  precios: PrecioComida[] | null | undefined,
  platoAPrecio?: PlatoAPrecio,
  fechaReferencia?: string,
  optsPrecio?: OptsPrecioReporte,
): Record<string, string> {
  const units = new Map<string, Set<number>>();
  const add = (k: string, u: number | null) => {
    if (u == null || !(u > 0)) return;
    const set = units.get(k) ?? new Set<number>();
    set.add(redondear(u));
    units.set(k, set);
  };
  (entregas.empresas ?? []).forEach((r) => {
    const k = limpio(r.meal_type) || 'sin_comida';
    const m = montoDeEmpresa(r, precios, platoAPrecio, optsPrecio);
    if (m.conPrecio) add(k, m.precioUnitario);
  });
  (entregas.personas ?? []).forEach((r) => {
    const k = limpio(r.meal_type) || 'sin_comida';
    const m = montoDePersona(r, precios, platoAPrecio, optsPrecio);
    if (m.conPrecio) add(k, m.precioUnitario);
  });

  const res: Record<string, string> = {};
  units.forEach((set, k) => {
    const arr = Array.from(set).sort((a, b) => a - b);
    if (arr.length === 1) res[k] = fmtUsd(arr[0]);
    else if (arr.length > 1) res[k] = `${fmtUsd(arr[0])} – ${fmtUsd(arr[arr.length - 1])}`;
  });
  if (fechaReferencia && precios?.length) {
    for (const k of ['desayuno', 'almuerzo', 'lunch', 'cena']) {
      if (!res[k]) {
        const p = precioDeEntrega(precios, k, fechaReferencia);
        if (p && p.precio > 0) res[k] = fmtUsd(redondear(p.precio));
      }
    }
  }
  return res;
}

export type AjustePrecioReporte = {
  categoria: string;
  precio: number;
  motivo: string;
};

/**
 * Aplica ajustes de precio temporales SOLO para este reporte y dentro de su rango [desde, hasta].
 * No toca `comida_precios` en la base de datos.
 */
export function aplicarPreciosDeReporte(
  precios: PrecioComida[] | null | undefined,
  ajustes: readonly AjustePrecioReporte[] | null | undefined,
  desde: string,
  hasta: string,
): PrecioComida[] {
  const base = [...(precios ?? [])];
  if (!ajustes?.length) return base;
  const d = dia(desde) || '1900-01-01';
  const h = dia(hasta) || '9999-12-31';
  const extras: PrecioComida[] = ajustes
    .filter((a) => a && a.categoria && Number.isFinite(a.precio) && a.precio > 0)
    .map((a) => ({
      id: `rep-${a.categoria}`,
      categoria: a.categoria,
      precio: redondear(a.precio),
      desde: d,
      hasta: h,
      nota: a.motivo,
      created_at: '9999-12-31T23:59:59.999Z',
    }));
  return [...base, ...extras];
}

// ── EL LISTADO ENTREGA POR ENTREGA ──────────────────────────────────────────

export type LineaDetalle = {
  fecha: string;
  hora: string;
  quienRecibe: string;
  via: 'empresa' | 'persona';
  comida: string;
  /** Nombre del plato, para OTROS. */
  plato: string;
  cantidad: number;
  monto: number;
  conPrecio: boolean;
  quien: string;
  nota: string;
};

/** La hora de Caracas, escrita. Nunca la del teléfono: un historial en UTC dice
 *  que se entregó a mediodía lo que se entregó a las 8 de la mañana. */
export function horaCaracas(iso: unknown): string {
  const s = String(iso ?? '');
  if (!s) return '';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-VE', { timeZone: 'America/Caracas', hour: '2-digit', minute: '2-digit', hour12: true }).format(d);
}

export function lineasDetalle(
  entregas: { empresas: EntregaEmpresa[]; personas: EntregaPersona[] },
  precios: PrecioComida[] | null | undefined,
  platoAPrecio?: PlatoAPrecio,
  optsPrecio?: OptsPrecioReporte,
): LineaDetalle[] {
  const filas: LineaDetalle[] = [];
  entregas.empresas.forEach((r) => {
    const m = montoDeEmpresa(r, precios, platoAPrecio, optsPrecio);
    filas.push({
      fecha: dia(r.meal_date), hora: horaCaracas(r.delivered_at), quienRecibe: limpio(r.company_name) || '—',
      via: 'empresa', comida: limpio(r.meal_type), plato: limpio(r.item_label), cantidad: num(r.delivered),
      monto: m.monto, conPrecio: m.conPrecio, quien: limpio(r.created_by_name), nota: limpio(r.note),
    });
  });
  entregas.personas.forEach((r) => {
    const m = montoDePersona(r, precios, platoAPrecio, optsPrecio);
    filas.push({
      fecha: dia(r.distribution_date), hora: horaCaracas(r.delivered_at), quienRecibe: limpio(r.employee_name) || '—',
      via: 'persona', comida: limpio(r.meal_type), plato: limpio(r.item_label), cantidad: num(r.meals),
      monto: m.monto, conPrecio: m.conPrecio, quien: limpio(r.created_by_name), nota: limpio(r.note),
    });
  });
  // Por día y, dentro del día, por hora: así se lee como el parte del día.
  return filas.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : cmp(a.quienRecibe, b.quienRecibe)));
}

// ── EL CUADRO DE ALCANCE ────────────────────────────────────────────────────

/**
 * QUÉ SE PIDIÓ, en criollo. Va en el papel y en la pantalla ANTES de generar.
 *
 * ⚠️ Esto es lo que hace auditable un total filtrado. Si dice «Todas las
 *    empresas» y el total es 300, es 300 de todo; si dice «Solo: COSTA BRAVA»,
 *    nadie va a pensar que faltan comidas.
 */
export function alcanceEnPalabras(
  f: FiltroComida,
  nombres: { empresas?: Map<string, string>; personas?: Map<string, string>; gruposQr?: Map<string, string>; comidas?: Map<string, string>; encargados?: Map<string, string>; ajustesPrecio?: string[]; descuentosOmitidos?: boolean } = {},
): string[] {
  const l: string[] = [];
  const nombrar = (claves: string[], m: Map<string, string> | undefined) =>
    claves.map((k) => m?.get(k) || k).join(', ');
  const unirEs = (items: string[]) =>
    items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`;

  // Interruptores de origen. Se nombran los que ENTRAN para auditar el total del papel.
  const entran = [
    f.conEmpresas ? 'por QR de empresa' : '',
    f.conPersonas ? 'por carnet' : '',
    f.conGruposQr ? 'por carnet grupal' : '',
    entranContactos(f) ? 'a contactos de cocina' : '',
  ].filter(Boolean);
  if (entran.length === 0) l.push('⚠️ No se pidió ni lo de empresas, ni lo de carnet, ni lo de carnets grupales, ni lo de contactos: el papel sale vacío.');
  else if (!f.conGruposQr && entran.length === 3) l.push('Entra todo: lo entregado por QR de empresa, por carnet y a contactos de cocina.');
  else if (f.conGruposQr && entran.length === 4) l.push('Entra todo: lo entregado por QR de empresa, por carnet, por carnet grupal y a contactos de cocina.');
  else l.push(`Entra SOLO lo entregado ${unirEs(entran)}.`);

  l.push(f.empresas.length ? `Empresas: solo ${nombrar(f.empresas, nombres.empresas)}.` : 'Empresas: todas.');
  if (f.conGruposQr) {
    l.push(f.gruposQr?.length ? `Carnets grupales: solo ${nombrar(f.gruposQr, nombres.gruposQr)}.` : 'Carnets grupales: todos.');
  }
  l.push(f.personas.length ? `Personas: solo ${nombrar(f.personas, nombres.personas)}.` : 'Personas: todas.');
  if (f.encargados?.length) {
    const mapaEnc = new Map(nombres.encargados ?? []);
    if (!mapaEnc.has(SIN_ENCARGADO_FILTRO)) mapaEnc.set(SIN_ENCARGADO_FILTRO, 'Sin encargado');
    l.push(`Encargados (contactos): solo ${nombrar(f.encargados, mapaEnc)}.`);
  }
  l.push(f.comidas.length ? `Comidas: solo ${nombrar(f.comidas, nombres.comidas)}.` : 'Comidas: todas.');
  if (nombres.ajustesPrecio?.length) {
    l.push(`Precios ajustados solo en este reporte: ${nombres.ajustesPrecio.join(' · ')}.`);
  }
  if (nombres.descuentosOmitidos) {
    l.push('Descuentos: omitidos (precio fijo sin descuentos).');
  }
  return l;
}

/** ¿El filtro dejó el papel sin una sola entrega? Para avisarlo antes de generar. */
/**
 * ¿EL PAPEL ES DE UN SOLO CONTACTO? Entonces es «su cuenta» (21-sep-2026).
 *
 * Pedido del cliente: «sacar una factura completa con todas esas personas, o por
 * persona». Se mira LO QUE ENTRÓ al papel, no lo que se marcó: si todas las entregas
 * son del mismo contacto y no hay nada de empresas, el papel es de esa persona.
 *
 * ⚠️ `aEmpresa` EXISTE PARA NO MENTIR. El papel da el valor de lo que esa persona se
 *    llevó, pero una parte puede habérsele cobrado a su empresa (quedó así en cada
 *    entrega). Un papel titulado «Cuenta de Fulano» que incluya, callado, lo que paga
 *    su empresa, le cobraría a Fulano lo que no debe. Por eso se cuenta aparte y quien
 *    arma el papel lo dice.
 */
export type CuentaDeContacto = {
  contactoId: string;
  nombre: string;
  cedula: string;
  /** Comidas que paga él. */
  independiente: number;
  /** Comidas que se le cobraron a una empresa, por empresa. */
  aEmpresa: { empresa: string; comidas: number }[];
  /** Encargado asignado al contacto en Cocina (si tiene). */
  encargado?: string | null;
};

export function cuentaDeContacto(e: { empresas: EntregaEmpresa[]; personas: EntregaPersona[] }): CuentaDeContacto | null {
  if (e.empresas.length > 0 || e.personas.length === 0) return null;
  const id = limpio(e.personas[0].contacto_id);
  if (!id || e.personas.some((r) => limpio(r.contacto_id) !== id)) return null;
  let independiente = 0;
  const porEmpresa = new Map<string, number>();
  let nombre = '';
  let cedula = '';
  e.personas.forEach((r) => {
    const n = Math.floor(num(r.meals));
    nombre = nombre || limpio(r.employee_name);
    cedula = cedula || limpio(r.cedula);
    if (r.cobrar_a === 'empresa' && limpio(r.contacto_company_nombre)) {
      const emp = limpio(r.contacto_company_nombre);
      porEmpresa.set(emp, (porEmpresa.get(emp) ?? 0) + n);
    } else independiente += n;
  });
  return {
    contactoId: id,
    nombre: nombre || 'Contacto sin nombre',
    cedula,
    independiente,
    aEmpresa: Array.from(porEmpresa, ([empresa, comidas]) => ({ empresa, comidas })).sort((a, b) => a.empresa.localeCompare(b.empresa, 'es')),
  };
}

/**
 * Las comidas de contactos que se le cobran a una empresa, dentro de lo cargado. El
 * papel de UNA empresa no las trae (van en el cuadro de personas, que ese papel apaga
 * para no llevarle a la empresa los datos de terceros), pero la tarjeta de cobro SÍ se
 * las suma a su cuenta. Quien saca el papel de la empresa tiene que saberlo, o la hoja
 * y el cobro no le van a cuadrar.
 */
export function comidasDeContactosACobrarA(
  personas: EntregaPersona[] | null | undefined,
  f: FiltroComida,
): number {
  // Solo las de las empresas ELEGIDAS: sin empresas elegidas el papel no es «de una
  // empresa» y este aviso no tiene nada que decir.
  if (f.empresas.length === 0) return 0;
  return (personas ?? [])
    .filter((r) => esDeContacto(r) && r.cobrar_a === 'empresa'
      && f.empresas.includes(limpio(r.contacto_company_id))
      && entreFechas(dia(r.distribution_date), f.desde, f.hasta)
      && pasa(f.comidas, limpio(r.meal_type)))
    .reduce((a, r) => a + Math.floor(num(r.meals)), 0);
}

export function filtroSinEntregas(e: { empresas: EntregaEmpresa[]; personas: EntregaPersona[] }): boolean {
  return e.empresas.length === 0 && e.personas.length === 0;
}
