// Lectura y escritura tolerante de llegadas y consumos individuales de Hielo y Agua en Comida (08-dic-2026 · ampliado 26-dic-2026).
import { supabase, selectAllRows } from './supabase';
import { ConsumoIndividualHieloAgua, EntradaHieloAgua, TipoHieloAgua } from './comidaHieloAgua';

export const SIN_PERMISO_HIELO_AGUA =
  'No se guardó: hace falta permiso de escritura o completo en Distribución de comida.';

const esTablaFaltante = (e: any) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /does not exist|schema cache|relation/i.test(String(e?.message ?? ''));

// ── LLEGADAS (comida_hielo_agua_entradas) ─────────────────────────────────────

export async function cargarEntradasHieloAgua(
  desde: string,
  hasta: string,
): Promise<{ entradas: EntradaHieloAgua[]; sinTabla: boolean }> {
  const { data, error } = await supabase
    .from('comida_hielo_agua_entradas')
    .select('id, tipo, cantidad, fecha, proveedor, nota, created_at, created_by, created_by_nombre, anulada_at, anulada_por, anulada_por_nombre, anulada_motivo')
    .gte('fecha', desde)
    .lte('fecha', hasta)
    .order('fecha', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    if (esTablaFaltante(error)) return { entradas: [], sinTabla: true };
    throw error;
  }
  return { entradas: (data ?? []) as EntradaHieloAgua[], sinTabla: false };
}

export async function registrarEntradaHieloAgua(opts: {
  tipo: TipoHieloAgua;
  cantidad: number;
  fecha: string;
  proveedor?: string | null;
  nota?: string | null;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
}): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_hielo_agua_entradas')
    .insert({
      tipo: opts.tipo,
      cantidad: opts.cantidad,
      fecha: opts.fecha,
      proveedor: (opts.proveedor ?? '').trim() || null,
      nota: (opts.nota ?? '').trim() || null,
      created_by: opts.usuarioId ?? null,
      created_by_nombre: (opts.usuarioNombre ?? '').trim() || null,
    })
    .select('id');
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_hielo_agua_entradas en Supabase (corre el SQL de Hielo y Agua).' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_HIELO_AGUA };
  return {};
}

export async function anularEntradaHieloAgua(opts: {
  id: string;
  motivo: string;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
}): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_hielo_agua_entradas')
    .update({
      anulada_at: new Date().toISOString(),
      anulada_por: opts.usuarioId ?? null,
      anulada_por_nombre: (opts.usuarioNombre ?? '').trim() || null,
      anulada_motivo: opts.motivo.trim(),
    })
    .eq('id', opts.id)
    .select('id');
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_hielo_agua_entradas en Supabase.' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_HIELO_AGUA };
  return {};
}

// ── CONSUMOS INDIVIDUALES POR PERSONA / CARNET (comida_hielo_agua_consumos) ──

const COLS_CONSUMO =
  'id, employee_id, employee_name, cedula, company_name, tipo, cantidad, fecha, delivered_at, nota, created_at, created_by, created_by_nombre, anulada_at, anulada_por, anulada_por_nombre, anulada_motivo';

export async function cargarConsumosHieloAgua(
  desde: string,
  hasta: string,
): Promise<{ consumos: ConsumoIndividualHieloAgua[]; sinTabla: boolean }> {
  try {
    const rows = (await selectAllRows('comida_hielo_agua_consumos', COLS_CONSUMO, (q) =>
      q.gte('fecha', desde).lte('fecha', hasta),
    )) as ConsumoIndividualHieloAgua[];
    rows.sort((a, b) => {
      if (b.fecha !== a.fecha) return b.fecha > a.fecha ? 1 : -1;
      return String(b.delivered_at ?? b.created_at ?? '').localeCompare(String(a.delivered_at ?? a.created_at ?? ''));
    });
    return { consumos: rows, sinTabla: false };
  } catch (e: any) {
    if (esTablaFaltante(e)) return { consumos: [], sinTabla: true };
    throw e;
  }
}

export async function cargarConsumosHieloAguaPersonaDia(
  employeeId: string,
  fecha: string,
): Promise<{ consumos: ConsumoIndividualHieloAgua[]; sinTabla: boolean }> {
  const { data, error } = await supabase
    .from('comida_hielo_agua_consumos')
    .select(COLS_CONSUMO)
    .eq('employee_id', employeeId)
    .eq('fecha', fecha)
    .is('anulada_at', null)
    .order('delivered_at', { ascending: false });
  if (error) {
    if (esTablaFaltante(error)) return { consumos: [], sinTabla: true };
    return { consumos: [], sinTabla: false };
  }
  return { consumos: (data ?? []) as ConsumoIndividualHieloAgua[], sinTabla: false };
}

export async function registrarConsumoHieloAgua(opts: {
  employeeId: string | null;
  employeeName: string;
  cedula?: string | null;
  companyName?: string | null;
  tipo: TipoHieloAgua;
  cantidad: number;
  fecha: string;
  nota?: string | null;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
}): Promise<{ data?: ConsumoIndividualHieloAgua; error?: string }> {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('comida_hielo_agua_consumos')
    .insert({
      employee_id: opts.employeeId,
      employee_name: opts.employeeName.trim(),
      cedula: (opts.cedula ?? '').trim() || null,
      company_name: (opts.companyName ?? '').trim() || null,
      tipo: opts.tipo,
      cantidad: opts.cantidad,
      fecha: opts.fecha,
      delivered_at: nowIso,
      nota: (opts.nota ?? '').trim() || null,
      created_by: opts.usuarioId ?? null,
      created_by_nombre: (opts.usuarioNombre ?? '').trim() || null,
    })
    .select(COLS_CONSUMO)
    .single();
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_hielo_agua_consumos en Supabase. Avisa al administrador.' };
    }
    return { error: error.message };
  }
  if (!data) return { error: SIN_PERMISO_HIELO_AGUA };
  return { data: data as ConsumoIndividualHieloAgua };
}

export async function anularConsumoHieloAgua(opts: {
  id: string;
  motivo: string;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
}): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_hielo_agua_consumos')
    .update({
      anulada_at: new Date().toISOString(),
      anulada_por: opts.usuarioId ?? null,
      anulada_por_nombre: (opts.usuarioNombre ?? '').trim() || null,
      anulada_motivo: opts.motivo.trim(),
    })
    .eq('id', opts.id)
    .select('id');
  if (error) {
    if (esTablaFaltante(error)) {
      return { error: 'Falta crear la tabla comida_hielo_agua_consumos en Supabase.' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_HIELO_AGUA };
  return {};
}
