// CONTROL DE HIELO Y AGUA EN DISTRIBUCIÓN DE COMIDA (08-dic-2026 · ampliado 26-dic-2026).
// Lógica pura (sin React ni Supabase) para pruebas directas en Node.
//
// Cruza tres fuentes:
//   1) Lo que LLEGÓ: registros de entrada de bolsas de hielo y botellones de agua
//      en `comida_hielo_agua_entradas` (nunca se borran: se anulan con motivo).
//   2) Lo DESPACHADO en comidas («Otros»): entregas de `food_company_meals` (empresas QR)
//      y `food_distributions` (contactos de cocina) con `meal_type = 'otros'` cuyo
//      `item_label` corresponde a Hielo o Agua.
//   3) Consumo INDIVIDUAL por persona (carnet): registros en `comida_hielo_agua_consumos`
//      (separados de `food_distributions` para no alterar conteos/cobros de comidas ni
//      chocar con el candado de una comida por día por empleado).

export type TipoHieloAgua = 'hielo' | 'agua';

export type EntradaHieloAgua = {
  id: string;
  tipo: TipoHieloAgua;
  cantidad: number | string;
  fecha: string; // YYYY-MM-DD
  proveedor?: string | null;
  nota?: string | null;
  created_at?: string | null;
  created_by?: string | null;
  created_by_nombre?: string | null;
  anulada_at?: string | null;
  anulada_por?: string | null;
  anulada_por_nombre?: string | null;
  anulada_motivo?: string | null;
};

export type ConsumoIndividualHieloAgua = {
  id: string;
  employee_id?: string | null;
  employee_name: string;
  cedula?: string | null;
  company_name?: string | null;
  tipo: TipoHieloAgua;
  cantidad: number | string;
  fecha: string; // YYYY-MM-DD
  delivered_at?: string | null;
  nota?: string | null;
  created_at?: string | null;
  created_by?: string | null;
  created_by_nombre?: string | null;
  anulada_at?: string | null;
  anulada_por?: string | null;
  anulada_por_nombre?: string | null;
  anulada_motivo?: string | null;
};

export type DespachoEmpresaHieloAgua = {
  id?: string;
  company_id?: string | null;
  company_name?: string | null;
  meal_type?: string | null;
  item_label?: string | null;
  delivered?: number | string | null;
  meal_date?: string | null;
  delivered_at?: string | null;
  created_by_name?: string | null;
  note?: string | null;
};

export type DespachoPersonaHieloAgua = {
  id?: string;
  employee_id?: string | null;
  contacto_id?: string | null;
  employee_name?: string | null;
  cedula?: string | null;
  contacto_company_nombre?: string | null;
  meal_type?: string | null;
  item_label?: string | null;
  meals?: number | string | null;
  distribution_date?: string | null;
  delivered_at?: string | null;
  created_by_name?: string | null;
  note?: string | null;
};

export type ConteoItemHieloAgua = {
  llegaron: number;
  despachado: number;
  despachadoEmpresa: number;
  despachadoPersona: number;
  /** Porción de `despachadoPersona` proveniente del registro individual por carnet. */
  despachadoCarnet: number;
  saldo: number;
};

export type ResumenHieloAgua = {
  hielo: ConteoItemHieloAgua;
  agua: ConteoItemHieloAgua;
};

export type GrupoCarnetHieloAgua = {
  clave: string;
  employeeId: string | null;
  nombre: string;
  cedula: string;
  empresa: string;
  esContacto: boolean;
  hielo: number;
  agua: number;
  total: number;
  dias: number;
  registros: {
    id: string;
    origen: 'carnet' | 'contacto';
    tipo: TipoHieloAgua;
    cantidad: number;
    fecha: string;
    deliveredAt: string;
    nota: string;
    registradoPor: string;
  }[];
};

export type DiaHistoricoHieloAgua = {
  fecha: string;
  hieloLlegaron: number;
  hieloDespachado: number;
  hieloCarnet: number;
  hieloSaldo: number;
  aguaLlegaron: number;
  aguaDespachado: number;
  aguaCarnet: number;
  aguaSaldo: number;
};

export type OrigenMovimientoHieloAgua = 'llegada' | 'carnet' | 'empresa' | 'contacto';

export type MovimientoHieloAgua = {
  id: string;
  origen: OrigenMovimientoHieloAgua;
  tipo: TipoHieloAgua;
  cantidad: number;
  fecha: string;
  horaIso: string;
  titulo: string;
  subtitulo: string;
  nota: string;
  registradoPor: string;
  anulada: boolean;
  motivoAnulacion: string;
};

const limpio = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const dia = (v: unknown) => String(v ?? '').slice(0, 10);
const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const redondear = (n: number) => Math.round(n * 100) / 100;

export function normalizarItemHieloAgua(v: unknown): string {
  return limpio(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

/** Clasifica un plato de «Otros» como 'hielo' (bolsas de hielo), 'agua' (botellones/agua) o null. */
export function clasificarItemHieloAgua(itemLabel: unknown): TipoHieloAgua | null {
  const txt = normalizarItemHieloAgua(itemLabel);
  if (!txt) return null;
  if (txt.includes('HIELO')) return 'hielo';
  if (txt.includes('AGUA') || txt.includes('BOTELLON')) return 'agua';
  return null;
}

/** Cuenta cuántas bolsas de hielo y cuántos botellones de agua se despacharon (empresa + contacto + carnet). */
export function contarDespachadoHieloAgua(
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined,
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined,
  consumosIndividuales?: readonly ConsumoIndividualHieloAgua[] | null,
): {
  hielo: { total: number; empresa: number; persona: number; carnet: number };
  agua: { total: number; empresa: number; persona: number; carnet: number };
} {
  const res = {
    hielo: { total: 0, empresa: 0, persona: 0, carnet: 0 },
    agua: { total: 0, empresa: 0, persona: 0, carnet: 0 },
  };
  for (const r of entregasEmpresa ?? []) {
    if (!r || String(r.meal_type ?? '') !== 'otros') continue;
    const tipo = clasificarItemHieloAgua(r.item_label);
    if (!tipo) continue;
    const cant = num(r.delivered);
    if (!(cant > 0)) continue;
    res[tipo].empresa = redondear(res[tipo].empresa + cant);
    res[tipo].total = redondear(res[tipo].total + cant);
  }
  for (const r of entregasPersona ?? []) {
    if (!r || String(r.meal_type ?? '') !== 'otros') continue;
    const tipo = clasificarItemHieloAgua(r.item_label);
    if (!tipo) continue;
    const cant = num(r.meals);
    if (!(cant > 0)) continue;
    res[tipo].persona = redondear(res[tipo].persona + cant);
    res[tipo].total = redondear(res[tipo].total + cant);
  }
  for (const c of consumosIndividuales ?? []) {
    if (!c || c.anulada_at) continue;
    if (c.tipo !== 'hielo' && c.tipo !== 'agua') continue;
    const cant = num(c.cantidad);
    if (!(cant > 0)) continue;
    res[c.tipo].carnet = redondear(res[c.tipo].carnet + cant);
    res[c.tipo].persona = redondear(res[c.tipo].persona + cant);
    res[c.tipo].total = redondear(res[c.tipo].total + cant);
  }
  return res;
}

/** Calcula llegadas, despachos y saldo (llegaron − despachado) para un día o rango ya filtrado. */
export function calcularResumenHieloAgua(opts: {
  entradas: readonly EntradaHieloAgua[] | null | undefined;
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined;
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined;
  consumosIndividuales?: readonly ConsumoIndividualHieloAgua[] | null;
  fecha?: string | null;
}): ResumenHieloAgua {
  const f = opts.fecha ? dia(opts.fecha) : '';
  let llegadaHielo = 0;
  let llegadaAgua = 0;
  for (const e of opts.entradas ?? []) {
    if (!e || e.anulada_at) continue;
    if (f && dia(e.fecha) !== f) continue;
    const cant = num(e.cantidad);
    if (!(cant > 0)) continue;
    if (e.tipo === 'hielo') llegadaHielo = redondear(llegadaHielo + cant);
    else if (e.tipo === 'agua') llegadaAgua = redondear(llegadaAgua + cant);
  }
  const emps = f ? (opts.entregasEmpresa ?? []).filter((r) => dia(r.meal_date) === f) : opts.entregasEmpresa;
  const pers = f ? (opts.entregasPersona ?? []).filter((r) => dia(r.distribution_date) === f) : opts.entregasPersona;
  const cons = f ? (opts.consumosIndividuales ?? []).filter((c) => dia(c.fecha) === f) : opts.consumosIndividuales;
  const desp = contarDespachadoHieloAgua(emps, pers, cons);
  return {
    hielo: {
      llegaron: llegadaHielo,
      despachado: desp.hielo.total,
      despachadoEmpresa: desp.hielo.empresa,
      despachadoPersona: desp.hielo.persona,
      despachadoCarnet: desp.hielo.carnet,
      saldo: redondear(llegadaHielo - desp.hielo.total),
    },
    agua: {
      llegaron: llegadaAgua,
      despachado: desp.agua.total,
      despachadoEmpresa: desp.agua.empresa,
      despachadoPersona: desp.agua.persona,
      despachadoCarnet: desp.agua.carnet,
      saldo: redondear(llegadaAgua - desp.agua.total),
    },
  };
}

/** Valida una llegada antes de guardarla. Devuelve mensaje de error o null. */
export function validarEntradaHieloAgua(input: {
  tipo: unknown;
  cantidad: unknown;
  fecha: unknown;
}): string | null {
  if (input.tipo !== 'hielo' && input.tipo !== 'agua') {
    return 'Elige si llegó hielo (bolsas) o agua (botellones).';
  }
  const cant = Number(String(input.cantidad ?? '').replace(',', '.'));
  if (!Number.isFinite(cant) || cant <= 0) {
    return 'Escribe una cantidad mayor que 0.';
  }
  if (!Number.isInteger(cant)) {
    return 'La cantidad debe ser un número entero de bolsas o botellones.';
  }
  const f = dia(input.fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) {
    return 'Elige una fecha válida.';
  }
  return null;
}

/** Valida un registro de consumo individual por persona (carnet). */
export function validarConsumoIndividualHieloAgua(input: {
  employeeName: unknown;
  tipo: unknown;
  cantidad: unknown;
  fecha: unknown;
}): string | null {
  if (!limpio(input.employeeName)) {
    return 'Selecciona a la persona (por carnet o búsqueda).';
  }
  if (input.tipo !== 'hielo' && input.tipo !== 'agua') {
    return 'Elige si se entregó hielo o agua.';
  }
  const cant = Number(String(input.cantidad ?? '').replace(',', '.'));
  if (!Number.isFinite(cant) || cant <= 0) {
    return 'Escribe una cantidad mayor que 0.';
  }
  if (!Number.isInteger(cant)) {
    return 'La cantidad debe ser un número entero.';
  }
  const f = dia(input.fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) {
    return 'Elige una fecha válida.';
  }
  return null;
}

export function etiquetaTipoHieloAgua(tipo: TipoHieloAgua): string {
  return tipo === 'hielo' ? '🧊 Bolsas de hielo' : '💧 Botellones de agua';
}

export function etiquetaCortaHieloAgua(tipo: TipoHieloAgua): string {
  return tipo === 'hielo' ? '🧊 Hielo' : '💧 Agua';
}

/** Agrupa consumos individuales por carnet (y opcionalmente entregas de contactos en «Otros») por persona. */
export function agruparConsumoPorCarnet(params: {
  consumos: readonly ConsumoIndividualHieloAgua[] | null | undefined;
  entregasPersona?: readonly DespachoPersonaHieloAgua[] | null;
  incluirContactos?: boolean;
  tipo?: 'todos' | TipoHieloAgua;
  busqueda?: string;
}): GrupoCarnetHieloAgua[] {
  const filtroTipo = params.tipo ?? 'todos';
  const q = normalizarItemHieloAgua(params.busqueda ?? '');
  const map = new Map<string, GrupoCarnetHieloAgua & { _dias: Set<string> }>();

  const agregar = (item: {
    clave: string;
    employeeId: string | null;
    nombre: string;
    cedula: string;
    empresa: string;
    esContacto: boolean;
    id: string;
    origen: 'carnet' | 'contacto';
    tipo: TipoHieloAgua;
    cantidad: number;
    fecha: string;
    deliveredAt: string;
    nota: string;
    registradoPor: string;
  }) => {
    if (filtroTipo !== 'todos' && item.tipo !== filtroTipo) return;
    let g = map.get(item.clave);
    if (!g) {
      g = {
        clave: item.clave,
        employeeId: item.employeeId,
        nombre: item.nombre,
        cedula: item.cedula,
        empresa: item.empresa,
        esContacto: item.esContacto,
        hielo: 0,
        agua: 0,
        total: 0,
        dias: 0,
        registros: [],
        _dias: new Set<string>(),
      };
      map.set(item.clave, g);
    }
    if (!g.cedula && item.cedula) g.cedula = item.cedula;
    if (!g.empresa && item.empresa) g.empresa = item.empresa;
    if (item.tipo === 'hielo') g.hielo = redondear(g.hielo + item.cantidad);
    else g.agua = redondear(g.agua + item.cantidad);
    g.total = redondear(g.total + item.cantidad);
    if (item.fecha) g._dias.add(item.fecha);
    g.registros.push({
      id: item.id,
      origen: item.origen,
      tipo: item.tipo,
      cantidad: item.cantidad,
      fecha: item.fecha,
      deliveredAt: item.deliveredAt,
      nota: item.nota,
      registradoPor: item.registradoPor,
    });
  };

  for (const c of params.consumos ?? []) {
    if (!c || c.anulada_at) continue;
    if (c.tipo !== 'hielo' && c.tipo !== 'agua') continue;
    const cant = num(c.cantidad);
    if (!(cant > 0)) continue;
    const nombre = limpio(c.employee_name) || 'Sin nombre';
    const ced = limpio(c.cedula);
    const clave = c.employee_id ? `emp:${c.employee_id}` : `nom:${normalizarItemHieloAgua(ced || nombre)}`;
    agregar({
      clave,
      employeeId: c.employee_id ?? null,
      nombre,
      cedula: ced,
      empresa: limpio(c.company_name),
      esContacto: false,
      id: c.id,
      origen: 'carnet',
      tipo: c.tipo,
      cantidad: cant,
      fecha: dia(c.fecha),
      deliveredAt: String(c.delivered_at ?? c.created_at ?? ''),
      nota: limpio(c.nota),
      registradoPor: limpio(c.created_by_nombre),
    });
  }

  if (params.incluirContactos !== false) {
    for (const r of params.entregasPersona ?? []) {
      if (!r || String(r.meal_type ?? '') !== 'otros') continue;
      const tipo = clasificarItemHieloAgua(r.item_label);
      if (!tipo) continue;
      const cant = num(r.meals);
      if (!(cant > 0)) continue;
      const nombre = limpio(r.employee_name) || 'Sin nombre';
      const ced = limpio(r.cedula);
      const clave = r.contacto_id
        ? `con:${r.contacto_id}`
        : r.employee_id
          ? `emp:${r.employee_id}`
          : `nom:${normalizarItemHieloAgua(ced || nombre)}`;
      agregar({
        clave,
        employeeId: r.employee_id ?? null,
        nombre,
        cedula: ced,
        empresa: limpio(r.contacto_company_nombre),
        esContacto: Boolean(r.contacto_id),
        id: String(r.id ?? `${clave}-${dia(r.distribution_date)}-${tipo}`),
        origen: 'contacto',
        tipo,
        cantidad: cant,
        fecha: dia(r.distribution_date),
        deliveredAt: String(r.delivered_at ?? ''),
        nota: limpio(r.note),
        registradoPor: limpio(r.created_by_name),
      });
    }
  }

  const lista: GrupoCarnetHieloAgua[] = [];
  for (const g of map.values()) {
    g.dias = g._dias.size;
    g.registros.sort((a, b) =>
      b.fecha !== a.fecha ? (b.fecha > a.fecha ? 1 : -1) : b.deliveredAt.localeCompare(a.deliveredAt),
    );
    if (q) {
      const hay = normalizarItemHieloAgua(`${g.nombre} ${g.cedula} ${g.empresa}`).includes(q);
      if (!hay) continue;
    }
    const { _dias: _omit, ...clean } = g;
    lista.push(clean);
  }

  return lista.sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, 'es'));
}

/** Construye la tabla histórica día por día (fechas más recientes primero). */
export function construirHistoricoDiarioHieloAgua(opts: {
  entradas: readonly EntradaHieloAgua[] | null | undefined;
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined;
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined;
  consumosIndividuales?: readonly ConsumoIndividualHieloAgua[] | null;
}): DiaHistoricoHieloAgua[] {
  const fechas = new Set<string>();
  for (const e of opts.entradas ?? []) {
    if (e && !e.anulada_at && dia(e.fecha)) fechas.add(dia(e.fecha));
  }
  for (const r of opts.entregasEmpresa ?? []) {
    if (r && String(r.meal_type ?? '') === 'otros' && clasificarItemHieloAgua(r.item_label) && dia(r.meal_date)) {
      fechas.add(dia(r.meal_date));
    }
  }
  for (const r of opts.entregasPersona ?? []) {
    if (r && String(r.meal_type ?? '') === 'otros' && clasificarItemHieloAgua(r.item_label) && dia(r.distribution_date)) {
      fechas.add(dia(r.distribution_date));
    }
  }
  for (const c of opts.consumosIndividuales ?? []) {
    if (c && !c.anulada_at && dia(c.fecha)) fechas.add(dia(c.fecha));
  }

  return Array.from(fechas)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((f) => {
      const r = calcularResumenHieloAgua({ ...opts, fecha: f });
      return {
        fecha: f,
        hieloLlegaron: r.hielo.llegaron,
        hieloDespachado: r.hielo.despachado,
        hieloCarnet: r.hielo.despachadoCarnet,
        hieloSaldo: r.hielo.saldo,
        aguaLlegaron: r.agua.llegaron,
        aguaDespachado: r.agua.despachado,
        aguaCarnet: r.agua.despachadoCarnet,
        aguaSaldo: r.agua.saldo,
      };
    });
}

/** Bitácora unificada de movimientos (llegadas + consumos por carnet + empresas + contactos). */
export function construirMovimientosHieloAgua(opts: {
  entradas: readonly EntradaHieloAgua[] | null | undefined;
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined;
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined;
  consumosIndividuales?: readonly ConsumoIndividualHieloAgua[] | null;
  tipo?: 'todos' | TipoHieloAgua;
  origen?: 'todos' | OrigenMovimientoHieloAgua;
  verAnuladas?: boolean;
  busqueda?: string;
}): MovimientoHieloAgua[] {
  const filtroTipo = opts.tipo ?? 'todos';
  const filtroOrigen = opts.origen ?? 'todos';
  const verAnuladas = Boolean(opts.verAnuladas);
  const q = normalizarItemHieloAgua(opts.busqueda ?? '');
  const movs: MovimientoHieloAgua[] = [];

  for (const e of opts.entradas ?? []) {
    if (!e) continue;
    const anulada = Boolean(e.anulada_at);
    if (anulada && !verAnuladas) continue;
    if (e.tipo !== 'hielo' && e.tipo !== 'agua') continue;
    movs.push({
      id: `ent-${e.id}`,
      origen: 'llegada',
      tipo: e.tipo,
      cantidad: num(e.cantidad),
      fecha: dia(e.fecha),
      horaIso: String(e.created_at ?? ''),
      titulo: e.proveedor ? `📥 Llegada · ${limpio(e.proveedor)}` : '📥 Llegada a cocina',
      subtitulo: etiquetaTipoHieloAgua(e.tipo),
      nota: limpio(e.nota),
      registradoPor: limpio(e.created_by_nombre),
      anulada,
      motivoAnulacion: limpio(e.anulada_motivo),
    });
  }

  for (const c of opts.consumosIndividuales ?? []) {
    if (!c) continue;
    const anulada = Boolean(c.anulada_at);
    if (anulada && !verAnuladas) continue;
    if (c.tipo !== 'hielo' && c.tipo !== 'agua') continue;
    movs.push({
      id: `car-${c.id}`,
      origen: 'carnet',
      tipo: c.tipo,
      cantidad: num(c.cantidad),
      fecha: dia(c.fecha),
      horaIso: String(c.delivered_at ?? c.created_at ?? ''),
      titulo: `👤 ${limpio(c.employee_name) || 'Sin nombre'}`,
      subtitulo: [c.cedula ? `C.I ${limpio(c.cedula)}` : '', limpio(c.company_name)].filter(Boolean).join(' · ') || 'Carnet individual',
      nota: limpio(c.nota),
      registradoPor: limpio(c.created_by_nombre),
      anulada,
      motivoAnulacion: limpio(c.anulada_motivo),
    });
  }

  for (const r of opts.entregasEmpresa ?? []) {
    if (!r || String(r.meal_type ?? '') !== 'otros') continue;
    const tipo = clasificarItemHieloAgua(r.item_label);
    if (!tipo) continue;
    const cant = num(r.delivered);
    if (!(cant > 0)) continue;
    movs.push({
      id: `emp-${r.id ?? `${dia(r.meal_date)}-${r.company_name}-${cant}`}`,
      origen: 'empresa',
      tipo,
      cantidad: cant,
      fecha: dia(r.meal_date),
      horaIso: String(r.delivered_at ?? ''),
      titulo: `🏢 ${limpio(r.company_name) || 'Empresa'}`,
      subtitulo: limpio(r.item_label) || etiquetaCortaHieloAgua(tipo),
      nota: limpio(r.note),
      registradoPor: limpio(r.created_by_name),
      anulada: false,
      motivoAnulacion: '',
    });
  }

  for (const r of opts.entregasPersona ?? []) {
    if (!r || String(r.meal_type ?? '') !== 'otros') continue;
    const tipo = clasificarItemHieloAgua(r.item_label);
    if (!tipo) continue;
    const cant = num(r.meals);
    if (!(cant > 0)) continue;
    movs.push({
      id: `con-${r.id ?? `${dia(r.distribution_date)}-${r.employee_name}-${cant}`}`,
      origen: 'contacto',
      tipo,
      cantidad: cant,
      fecha: dia(r.distribution_date),
      horaIso: String(r.delivered_at ?? ''),
      titulo: `📇 ${limpio(r.employee_name) || 'Contacto'}`,
      subtitulo: [r.cedula ? `C.I ${limpio(r.cedula)}` : '', limpio(r.item_label)].filter(Boolean).join(' · '),
      nota: limpio(r.note),
      registradoPor: limpio(r.created_by_name),
      anulada: false,
      motivoAnulacion: '',
    });
  }

  return movs
    .filter((m) => {
      if (filtroTipo !== 'todos' && m.tipo !== filtroTipo) return false;
      if (filtroOrigen !== 'todos' && m.origen !== filtroOrigen) return false;
      if (q && !normalizarItemHieloAgua(`${m.titulo} ${m.subtitulo} ${m.nota} ${m.registradoPor}`).includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (b.fecha !== a.fecha ? (b.fecha > a.fecha ? 1 : -1) : b.horaIso.localeCompare(a.horaIso)));
}
