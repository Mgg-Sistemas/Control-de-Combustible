// Lectura y escritura tolerante de llegadas de Hielo (bolsas) y Agua (botellones) en Comida (08-dic-2026).
import { supabase } from './supabase';
import { EntradaHieloAgua, TipoHieloAgua } from './comidaHieloAgua';

export const SIN_PERMISO_HIELO_AGUA =
  'No se guardó: hace falta permiso de escritura o completo en Distribución de comida.';

const esTablaFaltante = (e: any) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /does not exist|schema cache|relation/i.test(String(e?.message ?? ''));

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
