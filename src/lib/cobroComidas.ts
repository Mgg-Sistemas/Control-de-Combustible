// COBRO DE COMIDAS (15-sep-2026). Regla pura, sin imports: la prueba la carga sola.
//
// Vive SOLO en Distribución de comida (pestaña Reportes). No cambia cómo registra la
// cocina ni los conteos: toma lo ya entregado y le pone precio. Cinco reglas:
//
//   1) PRECIO por categoría (desayuno, almuerzo, lunch, cena… y las que vengan), igual que
//      las tarifas de viajes: uno general desde una fecha, o uno BLINDADO a un rango que
//      manda en esas fechas. Nunca se borran: se anulan. Lo pasado conserva su precio.
//   2) CUENTA: lo entregado por QR va a la empresa GUARDADA en la entrega. Lo entregado por
//      carnet va a la empresa de la ficha de la persona; sin empresa en la ficha es nómina
//      propia (por departamento); si la ficha no existe o no se pudo leer, queda aparte.
//   3) Lo que no tiene precio ese día NO suma, pero se cuenta como «sin precio».
//      ⭐ Los platos de «OTROS» (hielo, refresco, postre…) tienen su propio precio en la
//      tabla (pestaña «🧾 Platos»); mientras no lo tengan, se cobran con el COSTO POR
//      PLATO que escribió la cocina (ver `precioDeEntrega`). Sin ninguno de los dos,
//      «sin precio» como cualquier otra.
//   4) SE COBRA o CONSUMO INTERNO, por cuenta y desde una fecha (comida_cuentas_config). Sin
//      configurar: una empresa se cobra y la nómina propia no. Lo interno se valora aparte y
//      NO suma al total a cobrar.
//   5) ENCARGADO de cada cuenta, desde una fecha (catálogo `encargados`). El cobro se puede
//      ver por cuenta o por encargado: el total es el mismo, solo cambia cómo se reparte.
//
// El día es el de la entrega (fecha de Caracas), el mismo que usan los reportes de comida.

export type AlcancePrecio = 'general' | 'empresa' | 'encargado' | 'contacto';

export type TipoDescuentoComida = 'pct' | 'usd';

export type ContextoPrecio = {
  empresaId?: string | null;
  encargadoId?: string | null;
  contactoId?: string | null;
};

export type PrecioComida = {
  id: string;
  categoria: string;
  precio: number | string;
  desde: string;
  hasta?: string | null;
  nota?: string | null;
  /** Alcance del precio: 'general' (o null) = todas; 'empresa' | 'encargado' | 'contacto' = precio especial. */
  alcance_tipo?: AlcancePrecio | null;
  alcance_id?: string | null;
  created_at?: string | null;
  created_by_nombre?: string | null;
  anulada_at?: string | null;
  anulada_motivo?: string | null;
};

export type DescuentoComida = {
  id: string;
  alcance_tipo: Exclude<AlcancePrecio, 'general'>;
  alcance_id: string;
  /** null o 'todas' = aplica a todas las comidas y platos; o una categoría específica ('almuerzo', 'plato_...'). */
  categoria?: string | null;
  tipo_descuento: TipoDescuentoComida;
  valor: number | string;
  desde: string;
  hasta?: string | null;
  nota?: string | null;
  created_at?: string | null;
  created_by_nombre?: string | null;
  anulada_at?: string | null;
  anulada_motivo?: string | null;
};

/** Entrega por QR de empresa (food_company_meals). */
export type ComidaEmpresaCobro = {
  company_id: string | null;
  company_name: string | null;
  meal_type: string | null;
  meal_date: string;
  delivered: number | string | null;
  /** Costo por plato escrito al registrar. Solo se usa en los platos de «Otros». */
  unit_cost?: number | string | null;
  /** Nombre del plato de «Otros» (bolsa de hielo, refresco…). */
  item_label?: string | null;
};

/** Entrega por carnet (food_distributions). */
export type ComidaPersonaCobro = {
  employee_id: string | null;
  meal_type: string | null;
  distribution_date: string;
  meals: number | string | null;
  // ── Contactos de cocina (21-sep-2026) ──
  // Todo lo que el cobro necesita de un contacto viaja EN LA ENTREGA, congelado al
  // registrarla: a quién se le cobró, cuál empresa y cómo se llamaba. Por eso este
  // cálculo no consulta la agenda: cambiarle la empresa o el interruptor a un contacto
  // hoy no puede mover una entrega ya cobrada. Todos opcionales: las filas de nómina
  // (y los llamadores viejos) no los traen y se comportan igual que siempre.
  contacto_id?: string | null;
  cobrar_a?: string | null;
  contacto_company_id?: string | null;
  contacto_company_nombre?: string | null;
  /** Nombre de quien recibió. Para un contacto, es el nombre de su cuenta. */
  employee_name?: string | null;
  /** Plato de «Otros» de un contacto (22-sep-2026). Se cobra por el catálogo, como el de las empresas. */
  item_label?: string | null;
  /** Encargado de Cocina congelado al momento de entregar (07-dic-2026). */
  encargado_id?: string | null;
};

/** Ficha de cada persona: companyId null = nómina propia (con su departamento). */
export type EmpresaDePersona = { companyId: string | null; companyName: string | null; departamento?: string | null };

/** Empresa (clave = company_id, o el nombre si la entrega no guardó id) o departamento de la nómina propia. */
export type TipoCuenta = 'empresa' | 'departamento';

/** Una fila del historial de configuración de una cuenta. La última con `desde <= fecha` manda. */
export type ConfigCuenta = {
  id?: string;
  tipo: string;
  clave: string;
  desde: string;
  encargado_id?: string | null;
  se_cobra: boolean;
  nota?: string | null;
  created_at?: string | null;
  created_by_nombre?: string | null;
};

/** Cómo se reparte el cobro: por cuenta (empresa / nómina) o por encargado. */
export type EjeCobro = 'cuenta' | 'encargado';

export const CUENTA_NOMINA = 'nomina';
export const CUENTA_SIN_FICHA = 'sin_ficha';
/**
 * Prefijo de la clave de la cuenta propia de un contacto de cocina: `contacto:<id>`.
 * Con prefijo para que jamás se confunda con el id de una empresa (las claves de
 * cuenta se comparan contra el filtro de empresa de la pantalla).
 */
export const PREFIJO_CUENTA_CONTACTO = 'contacto:';
export const claveCuentaContacto = (contactoId: unknown): string => PREFIJO_CUENTA_CONTACTO + String(contactoId ?? '').trim();
export const SIN_CATEGORIA = 'sin_categoria';
/** Los platos extra de la distribución por empresa. Ver `precioDeEntrega`. */
export const CATEGORIA_OTROS = 'otros';
export const SIN_ENCARGADO = 'sin_encargado';
export const DEPTO_SIN_NOMBRE = 'SIN DEPARTAMENTO';

/** De dónde salió el precio: la tabla de «Precios y cuentas» o el costo por plato de la cocina. */
export type FuentePrecio = 'tabla' | 'cocina';

export type ItemCobro = {
  categoria: string;
  /** Nombre del plato, solo en «Otros». */
  plato: string | null;
  precio: number | null;
  fuente: FuentePrecio | null;
  cantidad: number;
  monto: number;
  seCobra: boolean;
};

export type CuentaComida = {
  /** company_id (o nombre), CUENTA_NOMINA, CUENTA_SIN_FICHA; o el id del encargado / SIN_ENCARGADO. */
  clave: string;
  nombre: string;
  comidas: number;
  /** Comidas con precio que SE COBRAN. */
  cobradas: number;
  sinPrecio: number;
  /** Lo que se cobra. */
  monto: number;
  /** Valor del consumo interno (con precio, marcado «no se cobra»): se muestra, no se cobra. */
  montoInterno: number;
  comidasInternas: number;
  porQr: number;
  porCarnet: number;
  /** Comidas entregadas a contactos de cocina (no son ni QR ni carnet de nómina). */
  porContacto: number;
  /**
   * 'contacto' = la cuenta propia de un contacto de cocina. Es solo para pintarla
   * (su ícono, su rótulo). NO es un `TipoCuenta`: esos son los tipos que admite la
   * tabla `comida_cuentas_config` (tiene un CHECK con 'empresa' y 'departamento'), y
   * un contacto independiente no se configura: paga lo que pide, siempre.
   */
  clase?: 'contacto';
  /** De dónde salen sus comidas: empresas o departamentos, en orden. */
  detalle: string[];
  /** Agrupado por categoría, precio y si se cobra. */
  items: ItemCobro[];
  /** Total descontado ($) en esta cuenta cuando aplicaron descuentos vigentes. */
  descuentoTotal?: number;
};

const dia = (v: unknown) => String(v ?? '').slice(0, 10);
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const redondear = (n: number) => Math.round(n * 100) / 100;
const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

/** Nombre de departamento listo para comparar: sin espacios de más y en mayúsculas. */
export function normalizarDepartamento(v: unknown): string {
  return limpio(v).toUpperCase() || DEPTO_SIN_NOMBRE;
}

function buscarPrecioEnScope(
  precios: PrecioComida[] | null | undefined,
  c: string,
  f: string,
  scopeTipo: AlcancePrecio,
  scopeId?: string | null,
): PrecioComida | null {
  let blindado: PrecioComida | null = null;
  let general: PrecioComida | null = null;
  const at = (p: PrecioComida) => String(p.created_at ?? '');
  const sid = limpio(scopeId);
  for (const p of precios ?? []) {
    if (!p || p.anulada_at || p.categoria !== c || !(num(p.precio) > 0)) continue;
    const pt: AlcancePrecio = (p.alcance_tipo as AlcancePrecio) || 'general';
    if (pt !== scopeTipo) continue;
    if (scopeTipo !== 'general' && limpio(p.alcance_id) !== sid) continue;
    const desde = dia(p.desde);
    if (!desde || desde > f) continue;
    const hasta = p.hasta ? dia(p.hasta) : '';
    if (hasta) {
      if (f > hasta) continue;
      if (!blindado || at(p) > at(blindado)) blindado = p;
    } else if (!general || desde > dia(general.desde) || (desde === dia(general.desde) && at(p) > at(general))) {
      general = p;
    }
  }
  return blindado ?? general;
}

/**
 * Precio de una categoría en una fecha:
 *   1) Si hay contexto (`contacto` → `empresa` → `encargado`), manda el precio específico de ese alcance.
 *   2) Si no tiene precio específico, cae al precio `general`.
 *   Dentro de cada nivel, el blindado que cubre la fecha gana sobre el abierto más reciente.
 */
export function precioComidaEn(
  precios: PrecioComida[] | null | undefined,
  categoria: unknown,
  fecha: string,
  ctx?: ContextoPrecio | null,
): PrecioComida | null {
  const c = String(categoria ?? '');
  const f = dia(fecha);
  if (!c || !f) return null;
  if (ctx?.contactoId) {
    const hit = buscarPrecioEnScope(precios, c, f, 'contacto', ctx.contactoId);
    if (hit) return hit;
  }
  if (ctx?.empresaId) {
    const hit = buscarPrecioEnScope(precios, c, f, 'empresa', ctx.empresaId);
    if (hit) return hit;
  }
  if (ctx?.encargadoId) {
    const hit = buscarPrecioEnScope(precios, c, f, 'encargado', ctx.encargadoId);
    if (hit) return hit;
  }
  return buscarPrecioEnScope(precios, c, f, 'general');
}

function buscarDescuentoEnScope(
  descuentos: DescuentoComida[] | null | undefined,
  c: string,
  f: string,
  scopeTipo: Exclude<AlcancePrecio, 'general'>,
  scopeId: string,
): DescuentoComida | null {
  const sid = limpio(scopeId);
  if (!sid) return null;
  const pick = (soloCat: boolean): DescuentoComida | null => {
    let blindado: DescuentoComida | null = null;
    let abierto: DescuentoComida | null = null;
    const at = (d: DescuentoComida) => String(d.created_at ?? '');
    for (const d of descuentos ?? []) {
      if (!d || d.anulada_at || d.alcance_tipo !== scopeTipo || limpio(d.alcance_id) !== sid) continue;
      const val = num(d.valor);
      if (!(val > 0)) continue;
      const dCat = limpio(d.categoria);
      const esTodas = !dCat || dCat === 'todas';
      if (soloCat ? (esTodas || dCat !== c) : !esTodas) continue;
      const desde = dia(d.desde);
      if (!desde || desde > f) continue;
      const hasta = d.hasta ? dia(d.hasta) : '';
      if (hasta) {
        if (f > hasta) continue;
        if (!blindado || at(d) > at(blindado)) blindado = d;
      } else if (!abierto || desde > dia(abierto.desde) || (desde === dia(abierto.desde) && at(d) > at(abierto))) {
        abierto = d;
      }
    }
    return blindado ?? abierto;
  };
  return pick(true) ?? pick(false);
}

/** Descuento vigente para una categoría y fecha según contexto (`contacto` → `empresa` → `encargado`). */
export function descuentoComidaEn(
  descuentos: DescuentoComida[] | null | undefined,
  categoria: unknown,
  fecha: string,
  ctx?: ContextoPrecio | null,
): DescuentoComida | null {
  if (!descuentos?.length || !ctx) return null;
  const c = String(categoria ?? '');
  const f = dia(fecha);
  if (!c || !f) return null;
  if (ctx.contactoId) {
    const hit = buscarDescuentoEnScope(descuentos, c, f, 'contacto', ctx.contactoId);
    if (hit) return hit;
  }
  if (ctx.empresaId) {
    const hit = buscarDescuentoEnScope(descuentos, c, f, 'empresa', ctx.empresaId);
    if (hit) return hit;
  }
  if (ctx.encargadoId) {
    const hit = buscarDescuentoEnScope(descuentos, c, f, 'encargado', ctx.encargadoId);
    if (hit) return hit;
  }
  return null;
}

/** Aplica un descuento (% o $ por plato) a un precio unitario. Nunca baja de 0. */
export function aplicarDescuentoUnitario(
  precioUnit: number,
  desc: DescuentoComida | null | undefined,
): { precioFinal: number; descuentoUnit: number } {
  const base = redondear(Math.max(0, precioUnit));
  if (!desc || base <= 0) return { precioFinal: base, descuentoUnit: 0 };
  const val = num(desc.valor);
  if (!(val > 0)) return { precioFinal: base, descuentoUnit: 0 };
  const rebaja = desc.tipo_descuento === 'pct'
    ? redondear(base * Math.min(100, val) / 100)
    : redondear(Math.min(base, val));
  const final = redondear(Math.max(0, base - rebaja));
  return { precioFinal: final, descuentoUnit: redondear(base - final) };
}

/** Valida un descuento antes de guardarlo. Devuelve el motivo del rechazo o null. */
export function validarDescuentoComida(
  d: { alcanceTipo: unknown; alcanceId: unknown; tipoDescuento: unknown; valor: unknown; desde: unknown; hasta?: unknown },
): string | null {
  const t = String(d.alcanceTipo ?? '');
  if (t !== 'empresa' && t !== 'encargado' && t !== 'contacto') return 'Elige a quién aplica el descuento (empresa, encargado o contacto).';
  if (!limpio(d.alcanceId)) return 'Selecciona la empresa, encargado o contacto.';
  const td = String(d.tipoDescuento ?? '');
  if (td !== 'pct' && td !== 'usd') return 'Elige si el descuento es en % o en $.';
  const v = Number(String(d.valor ?? '').replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return 'Escribe un valor de descuento mayor que 0.';
  if (td === 'pct' && v > 100) return 'El porcentaje de descuento no puede pasar de 100%.';
  const desde = dia(d.desde);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return 'Elige la fecha desde la que rige.';
  const hasta = d.hasta ? dia(d.hasta) : '';
  if (hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return 'La fecha «hasta» no es válida.';
  if (hasta && hasta < desde) return 'La fecha «hasta» no puede ser anterior a «desde».';
  return null;
}

/**
 * PRECIO DE UNA ENTREGA (18-sep-2026 · ampliado 07-dic-2026 con precios por alcance y descuentos):
 * la regla ÚNICA que usan la tarjeta de cobro y el reporte PDF con opciones.
 * Si una entrega tiene precio específico Y descuento vigente, se aplican AMBOS.
 */
export function precioDeEntrega(
  precios: PrecioComida[] | null | undefined,
  categoria: unknown,
  fecha: string,
  costoEscrito?: unknown,
  categoriaPlato?: string | null,
  ctx?: ContextoPrecio | null,
  descuentos?: DescuentoComida[] | null,
): { precio: number; fuente: FuentePrecio; desde: string; precioBase?: number; descuentoUnit?: number } | null {
  const c = String(categoria ?? '');
  let baseRes: { precio: number; fuente: FuentePrecio; desde: string } | null = null;
  let catParaDesc = c;
  if (c === CATEGORIA_OTROS) {
    catParaDesc = categoriaPlato || c;
    const pp = categoriaPlato ? precioComidaEn(precios, categoriaPlato, fecha, ctx) : null;
    if (pp) baseRes = { precio: redondear(num(pp.precio)), fuente: 'tabla', desde: dia(pp.desde) };
    else {
      const u = redondear(num(costoEscrito));
      baseRes = u > 0 ? { precio: u, fuente: 'cocina', desde: '' } : null;
    }
  } else {
    const p = precioComidaEn(precios, c, fecha, ctx);
    baseRes = p ? { precio: redondear(num(p.precio)), fuente: 'tabla', desde: dia(p.desde) } : null;
  }
  if (!baseRes) return null;
  const desc = descuentoComidaEn(descuentos, catParaDesc, fecha, ctx);
  if (!desc) return baseRes;
  const { precioFinal, descuentoUnit } = aplicarDescuentoUnitario(baseRes.precio, desc);
  if (!(descuentoUnit > 0)) return baseRes;
  return { ...baseRes, precio: precioFinal, precioBase: baseRes.precio, descuentoUnit };
}

/** Revisa un precio antes de guardarlo. Devuelve el motivo del rechazo o null. */
export function validarPrecioComida(
  p: { categoria: unknown; precio: unknown; desde: unknown; hasta?: unknown },
  categoriasValidas: string[],
): string | null {
  if (!categoriasValidas.includes(String(p.categoria ?? ''))) return 'Elige la comida.';
  const v = Number(String(p.precio ?? '').replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return 'Escribe un precio mayor que 0.';
  const desde = dia(p.desde);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return 'Elige la fecha desde la que rige.';
  const hasta = p.hasta ? dia(p.hasta) : '';
  if (hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return 'La fecha «hasta» no es válida.';
  if (hasta && hasta < desde) return 'La fecha «hasta» no puede ser anterior a «desde».';
  return null;
}

/** Revisa la edición de un precio: además de precio/fechas válidos, exige motivo obligatorio. */
export function validarEdicionPrecioComida(
  p: { categoria: unknown; precio: unknown; desde: unknown; hasta?: unknown; motivo?: unknown },
  categoriasValidas: string[],
): string | null {
  const errBase = validarPrecioComida(p, categoriasValidas);
  if (errBase) return errBase;
  const motivo = limpio(p.motivo);
  if (!motivo) return 'Escribe el motivo del cambio de precio (obligatorio).';
  if (motivo.length < 3) return 'El motivo del cambio es muy corto.';
  return null;
}

/** Historial de configuración por cuenta, del más viejo al más nuevo. */
export type IndiceConfig = Map<string, ConfigCuenta[]>;

const claveDeConfig = (tipo: string, clave: unknown) =>
  `${tipo}|${tipo === 'departamento' ? normalizarDepartamento(clave) : limpio(clave)}`;

export function indexarConfigCuentas(filas: ConfigCuenta[] | null | undefined): IndiceConfig {
  const idx: IndiceConfig = new Map();
  (filas ?? []).forEach((f) => {
    if (!f || (f.tipo !== 'empresa' && f.tipo !== 'departamento') || !limpio(f.clave) || !dia(f.desde) || typeof f.se_cobra !== 'boolean') return;
    const k = claveDeConfig(f.tipo, f.clave);
    const lista = idx.get(k) ?? [];
    lista.push(f);
    idx.set(k, lista);
  });
  idx.forEach((lista) =>
    lista.sort((a, b) => dia(a.desde).localeCompare(dia(b.desde)) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''))),
  );
  return idx;
}

/** La configuración que rige para esa cuenta en esa fecha, o null. */
export function configCuentaEn(idx: IndiceConfig | null | undefined, tipo: TipoCuenta, clave: unknown, fecha: string): ConfigCuenta | null {
  if (!idx) return null;
  const f = dia(fecha);
  let vigente: ConfigCuenta | null = null;
  for (const c of idx.get(claveDeConfig(tipo, clave)) ?? []) if (dia(c.desde) <= f) vigente = c;
  return vigente;
}

/** Sin configurar: una empresa se cobra; la nómina propia (por departamento) es consumo interno. */
export function seCobraPorDefecto(tipo: TipoCuenta | null): boolean {
  return tipo !== 'departamento';
}

/**
 * Cuentas de cobro del rango. Con `eje: 'cuenta'` (por defecto) una por empresa, más nómina
 * propia y sin ficha al final. Con `eje: 'encargado'`, una por encargado, y «Sin encargado»
 * al final. El total a cobrar es el mismo en los dos ejes.
 */
export function calcularCobroComidas(opts: {
  empresas: ComidaEmpresaCobro[] | null | undefined;
  personas: ComidaPersonaCobro[] | null | undefined;
  empresaDePersona: Map<string, EmpresaDePersona>;
  precios: PrecioComida[] | null | undefined;
  config?: IndiceConfig | null;
  /** id → nombre del encargado. */
  encargados?: Map<string, string> | null;
  eje?: EjeCobro;
  /** Descuentos vigentes por empresa, encargado o contacto (07-dic-2026). */
  descuentos?: DescuentoComida[] | null;
  /** Mapa contacto_id → encargado_id en Cocina (para aplicar precios/descuentos de encargado a contactos). */
  encargadoPorContacto?: Map<string, string | null> | null;
  /** Mapa employee_id → encargado_id en Cocina (empleados asignados bajo supervisión de un encargado, 07-dic-2026). */
  encargadoPorEmpleado?: Map<string, string | null> | null;
  /**
   * Del nombre del plato de «Otros» escrito en la entrega a su categoría de precio
   * (`resolverPlatos` en comidaPlatos.ts). Sin esto, «Otros» se cobra solo con el
   * costo de la cocina.
   */
  platoAPrecio?: ((nombre: unknown) => string | null) | null;
}): CuentaComida[] {
  const eje: EjeCobro = opts.eje === 'encargado' ? 'encargado' : 'cuenta';
  type Acum = CuentaComida & { _orden: number; _items: Map<string, ItemCobro & { _desde: string }>; _detalle: Set<string> };
  const cuentas = new Map<string, Acum>();

  const sumar = (m: {
    clave: string; nombre: string; orden: number; tipo: TipoCuenta | null; claveConfig: string; detalle: string;
    categoria: string | null; fecha: string; cantidad: number; via: 'qr' | 'carnet' | 'contacto';
    clase?: 'contacto';
    /** Encargado directo de la persona (snapshot de la entrega o asignación vigente). */
    encargadoDirectoId?: string | null;
    /** Solo las entregas por QR: costo por plato y nombre del plato de «Otros». */
    costo?: unknown; plato?: unknown;
  }) => {
    if (!(m.cantidad > 0)) return;
    const cfg = m.tipo ? configCuentaEn(opts.config, m.tipo, m.claveConfig, m.fecha) : null;
    const seCobra = cfg ? cfg.se_cobra : seCobraPorDefecto(m.tipo);
    const encDirecto = limpio(m.encargadoDirectoId);
    let { clave, nombre, orden } = m;
    if (eje === 'encargado') {
      const id = encDirecto || limpio(cfg?.encargado_id);
      clave = id || SIN_ENCARGADO;
      nombre = id ? opts.encargados?.get(id) || 'Encargado sin nombre' : 'Sin encargado asignado';
      orden = id ? 0 : 1;
    }
    let c = cuentas.get(clave);
    if (!c) {
      c = {
        clave, nombre, comidas: 0, cobradas: 0, sinPrecio: 0, monto: 0, montoInterno: 0, comidasInternas: 0,
        porQr: 0, porCarnet: 0, porContacto: 0, detalle: [], items: [], _orden: orden, _items: new Map(), _detalle: new Set(),
      };
      // Solo en el eje por cuenta: en el eje por encargado la cuenta es del encargado.
      if (m.clase && eje === 'cuenta') c.clase = m.clase;
      cuentas.set(clave, c);
    }
    const cat = m.categoria || SIN_CATEGORIA;
    const catPlato = cat === CATEGORIA_OTROS && opts.platoAPrecio ? opts.platoAPrecio(m.plato) : null;
    const contactoIdCtx = m.clase === 'contacto' && m.clave.startsWith(PREFIJO_CUENTA_CONTACTO)
      ? m.clave.slice(PREFIJO_CUENTA_CONTACTO.length)
      : null;
    const ctx: ContextoPrecio = {
      empresaId: m.tipo === 'empresa' ? m.claveConfig : null,
      encargadoId: encDirecto || limpio(cfg?.encargado_id) || (contactoIdCtx ? limpio(opts.encargadoPorContacto?.get(contactoIdCtx)) : '') || null,
      contactoId: contactoIdCtx,
    };
    const pe = m.categoria ? precioDeEntrega(opts.precios, m.categoria, m.fecha, m.costo, catPlato, ctx, opts.descuentos) : null;
    const precio = pe ? pe.precio : null;
    const plato = cat === CATEGORIA_OTROS ? limpio(m.plato) || null : null;
    c.comidas += m.cantidad;
    if (m.via === 'qr') c.porQr += m.cantidad;
    else if (m.via === 'contacto') c.porContacto += m.cantidad;
    else c.porCarnet += m.cantidad;
    c._detalle.add(m.detalle);
    if (precio === null) c.sinPrecio += m.cantidad;
    if (!seCobra) c.comidasInternas += m.cantidad;
    if (precio !== null && seCobra) {
      c.cobradas += m.cantidad;
      c.monto = redondear(c.monto + m.cantidad * precio);
      if (pe?.descuentoUnit && pe.descuentoUnit > 0) {
        c.descuentoTotal = redondear((c.descuentoTotal || 0) + m.cantidad * pe.descuentoUnit);
      }
    }
    if (precio !== null && !seCobra) c.montoInterno = redondear(c.montoInterno + m.cantidad * precio);
    // Los platos de «Otros» van uno por nombre (y por costo): «4 bolsas de hielo» dice
    // qué se cobra; «4 otros» no.
    const k = `${cat}|${(plato ?? '').toLowerCase()}|${precio ?? '-'}|${seCobra ? 1 : 0}`;
    const it = c._items.get(k) ?? {
      categoria: cat, plato, precio, fuente: pe ? pe.fuente : null, cantidad: 0, monto: 0, seCobra, _desde: pe ? pe.desde : '',
    };
    it.cantidad += m.cantidad;
    it.monto = precio === null ? 0 : redondear(it.cantidad * precio);
    c._items.set(k, it);
  };

  for (const e of opts.empresas ?? []) {
    if (!e) continue;
    const nombre = limpio(e.company_name) || 'Empresa sin nombre';
    const clave = e.company_id || nombre;
    sumar({
      clave, nombre, orden: 0, tipo: 'empresa', claveConfig: clave, detalle: nombre,
      categoria: e.meal_type, fecha: dia(e.meal_date), cantidad: Math.floor(num(e.delivered)), via: 'qr',
      costo: e.unit_cost, plato: e.item_label,
    });
  }

  for (const r of opts.personas ?? []) {
    if (!r) continue;
    // ── CONTACTO DE COCINA (21-sep-2026) ── va ANTES de buscar la ficha: un contacto
    //    no tiene `employee_id`, y sin esta rama caía en «sin ficha de nómina», todos
    //    revueltos en un solo saco donde no se sabía a quién cobrarle cuánto.
    //
    // ⚠️ UNA SOLA LLAMADA A `sumar` POR FILA, pase lo que pase: o va a la empresa, o va
    //    a su cuenta. Nunca a las dos — eso sería cobrar la misma comida dos veces.
    const contactoId = limpio(r.contacto_id);
    if (contactoId) {
      // `plato`: el «Otros» de un contacto se cobra por el precio del PLATO en el catálogo
      // (22-sep-2026). No hay costo escrito por la cocina: sin precio en el catálogo, sale
      // como «sin precio» y la tarjeta avisa, igual que un plato nuevo de una empresa.
      const encContacto = limpio(r.encargado_id) || limpio(opts.encargadoPorContacto?.get(contactoId)) || null;
      const baseC = { encargadoDirectoId: encContacto, categoria: r.meal_type, fecha: dia(r.distribution_date), cantidad: Math.floor(num(r.meals)), via: 'contacto' as const, plato: r.item_label };
      const persona = limpio(r.employee_name) || 'Contacto sin nombre';
      const empresaId = limpio(r.contacto_company_id);
      if (r.cobrar_a === 'empresa' && empresaId) {
        // A SU EMPRESA: misma clave que las entregas por QR y por carnet de esa empresa
        // (el `company_id`), así se funde en UNA cuenta y hereda su «se cobra» y su
        // encargado. Con otra clave saldría la misma empresa dos veces en la tarjeta.
        const nombre = limpio(r.contacto_company_nombre) || 'Empresa';
        sumar({ ...baseC, clave: empresaId, nombre, orden: 0, tipo: 'empresa', claveConfig: empresaId, detalle: `📇 ${persona}` });
      } else {
        // POR SU CUENTA — también si decía «empresa» pero la entrega no guardó cuál:
        // sin empresa no hay a quién pasarle la cuenta, y dejarla en el aire sería
        // comida sin cobrar. `tipo: null` = se cobra siempre y no se configura.
        sumar({ ...baseC, clave: claveCuentaContacto(contactoId), nombre: persona, orden: 0.5, tipo: null, claveConfig: '', detalle: 'Contacto de cocina', clase: 'contacto' });
      }
      continue;
    }
    const ficha = r.employee_id ? opts.empresaDePersona.get(r.employee_id) : undefined;
    const encEmpleado = limpio(r.encargado_id) || (r.employee_id ? limpio(opts.encargadoPorEmpleado?.get(r.employee_id)) : '') || null;
    const base = { categoria: r.meal_type, fecha: dia(r.distribution_date), cantidad: Math.floor(num(r.meals)), via: 'carnet' as const, encargadoDirectoId: encEmpleado };
    if (ficha && ficha.companyId) {
      const nombre = limpio(ficha.companyName) || 'Empresa';
      sumar({ ...base, clave: ficha.companyId, nombre, orden: 0, tipo: 'empresa', claveConfig: ficha.companyId, detalle: nombre });
    } else if (ficha) {
      const depto = normalizarDepartamento(ficha.departamento);
      sumar({ ...base, clave: CUENTA_NOMINA, nombre: 'Nómina propia (por carnet)', orden: 1, tipo: 'departamento', claveConfig: depto, detalle: depto });
    } else {
      sumar({ ...base, clave: CUENTA_SIN_FICHA, nombre: 'Por carnet · sin ficha de nómina', orden: 2, tipo: null, claveConfig: '', detalle: 'Sin ficha' });
    }
  }

  return Array.from(cuentas.values())
    .map(({ _items, _detalle, ...c }) => ({
      ...c,
      detalle: Array.from(_detalle).sort((a, b) => a.localeCompare(b, 'es')),
      items: Array.from(_items.values())
        .sort((a, b) => a.categoria.localeCompare(b.categoria) || (a.plato ?? '').localeCompare(b.plato ?? '', 'es')
          || Number(b.seCobra) - Number(a.seCobra) || a._desde.localeCompare(b._desde))
        .map(({ _desde, ...it }) => it),
    }))
    .sort((a, b) => a._orden - b._orden || a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ _orden, ...c }) => c);
}

export type TotalCobroComidas = { comidas: number; cobradas: number; sinPrecio: number; monto: number; montoInterno: number; comidasInternas: number };

/** Suma de todas las cuentas. `monto` es lo que se cobra; `montoInterno`, el consumo interno. */
export function totalCobroComidas(cuentas: CuentaComida[]): TotalCobroComidas {
  return cuentas.reduce(
    (a, c) => ({
      comidas: a.comidas + c.comidas,
      cobradas: a.cobradas + c.cobradas,
      sinPrecio: a.sinPrecio + c.sinPrecio,
      monto: redondear(a.monto + c.monto),
      montoInterno: redondear(a.montoInterno + c.montoInterno),
      comidasInternas: a.comidasInternas + c.comidasInternas,
    }),
    { comidas: 0, cobradas: 0, sinPrecio: 0, monto: 0, montoInterno: 0, comidasInternas: 0 },
  );
}
