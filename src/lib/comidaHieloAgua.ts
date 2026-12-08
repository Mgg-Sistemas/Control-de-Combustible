// CONTROL DE HIELO Y AGUA EN DISTRIBUCIÓN DE COMIDA (08-dic-2026).
// Lógica pura (sin React ni Supabase) para pruebas directas en Node.
//
// Cruza dos fuentes:
//   1) Lo DESPACHADO: entregas de `food_company_meals` y `food_distributions` con
//      `meal_type = 'otros'` cuyo `item_label` corresponde a Hielo o Agua.
//   2) Lo que LLEGÓ: registros de entrada de bolsas de hielo y botellones de agua
//      en `comida_hielo_agua_entradas` (nunca se borran: se anulan con motivo).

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

export type DespachoEmpresaHieloAgua = {
  meal_type?: string | null;
  item_label?: string | null;
  delivered?: number | string | null;
  meal_date?: string | null;
};

export type DespachoPersonaHieloAgua = {
  meal_type?: string | null;
  item_label?: string | null;
  meals?: number | string | null;
  distribution_date?: string | null;
};

export type ConteoItemHieloAgua = {
  llegaron: number;
  despachado: number;
  despachadoEmpresa: number;
  despachadoPersona: number;
  saldo: number;
};

export type ResumenHieloAgua = {
  hielo: ConteoItemHieloAgua;
  agua: ConteoItemHieloAgua;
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

/** Cuenta cuántas bolsas de hielo y cuántos botellones de agua se despacharon (empresa + persona). */
export function contarDespachadoHieloAgua(
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined,
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined,
): {
  hielo: { total: number; empresa: number; persona: number };
  agua: { total: number; empresa: number; persona: number };
} {
  const res = {
    hielo: { total: 0, empresa: 0, persona: 0 },
    agua: { total: 0, empresa: 0, persona: 0 },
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
  return res;
}

/** Calcula llegadas, despachos y saldo (llegaron − despachado) para un día o rango ya filtrado. */
export function calcularResumenHieloAgua(opts: {
  entradas: readonly EntradaHieloAgua[] | null | undefined;
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[] | null | undefined;
  entregasPersona: readonly DespachoPersonaHieloAgua[] | null | undefined;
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
  const desp = contarDespachadoHieloAgua(opts.entregasEmpresa, opts.entregasPersona);
  return {
    hielo: {
      llegaron: llegadaHielo,
      despachado: desp.hielo.total,
      despachadoEmpresa: desp.hielo.empresa,
      despachadoPersona: desp.hielo.persona,
      saldo: redondear(llegadaHielo - desp.hielo.total),
    },
    agua: {
      llegaron: llegadaAgua,
      despachado: desp.agua.total,
      despachadoEmpresa: desp.agua.empresa,
      despachadoPersona: desp.agua.persona,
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

export function etiquetaTipoHieloAgua(tipo: TipoHieloAgua): string {
  return tipo === 'hielo' ? '🧊 Bolsas de hielo' : '💧 Botellones de agua';
}
