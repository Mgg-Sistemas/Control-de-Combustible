// Capa DB tolerante para QR grupales de comida (`comida_qr_grupos` y `comida_qr_grupo_miembros`) (14-dic-2026).
import { supabase, selectAllRows } from './supabase';
import { ComidaQrGrupo, ComidaQrGrupoMiembro, EmpleadoGrupoQr, ModoGrupoQr, construirNotaComidaExtra, nombreCompletoEmpleadoQr, notaDespachoQrGrupal, tagCupoAdicionalGrupoQr } from './comidaQrGrupos';
import { saveFoodDistribution } from './foodDistributions';
import { MealType } from '../types/database';

export const SIN_PERMISO_QR_GRUPO =
  'No se guardó: hace falta permiso de escritura o completo en Distribución de comida.';

const esTablaFaltante = (e: any) =>
  e?.code === '42P01' || e?.code === 'PGRST205' || /relation .* does not exist|could not find the table|schema cache/i.test(String(e?.message ?? ''));

export async function cargarGruposQrComida(): Promise<{
  grupos: ComidaQrGrupo[];
  miembros: ComidaQrGrupoMiembro[];
  sinTabla: boolean;
  errorDetalle?: string | null;
}> {
  try {
    const [gRows, mRows] = await Promise.all([
      selectAllRows('comida_qr_grupos', 'id, nombre, modo, filtro_valor, active, created_at, created_by_nombre'),
      selectAllRows('comida_qr_grupo_miembros', 'grupo_id, employee_id, tipo', undefined, 'grupo_id'),
    ]);
    const grupos: ComidaQrGrupo[] = (gRows as any[])
      .map((r) => ({
        id: String(r.id),
        nombre: String(r.nombre ?? '').trim(),
        modo: (r.modo === 'auto_depto' || r.modo === 'manual' ? r.modo : 'auto_cargo') as ModoGrupoQr,
        filtro_valor: r.filtro_valor ? String(r.filtro_valor) : null,
        active: r.active !== false,
        created_at: r.created_at ?? null,
        created_by_nombre: r.created_by_nombre ?? null,
      }))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.nombre.localeCompare(b.nombre, 'es'));
    const miembros: ComidaQrGrupoMiembro[] = (mRows as any[]).map((r) => ({
      grupo_id: String(r.grupo_id),
      employee_id: String(r.employee_id),
      tipo: r.tipo === 'excluir' ? 'excluir' : 'incluir',
    }));
    return { grupos, miembros, sinTabla: false, errorDetalle: null };
  } catch (e: any) {
    if (esTablaFaltante(e)) {
      return { grupos: [], miembros: [], sinTabla: true, errorDetalle: `${e?.code ? `[${e.code}] ` : ''}${e?.message ?? ''}`.trim() };
    }
    throw e;
  }
}

export async function crearGrupoQrComida(opts: {
  nombre: string;
  modo: ModoGrupoQr;
  filtroValor?: string | null;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
}): Promise<{ grupo?: ComidaQrGrupo; error?: string }> {
  const { data, error } = await supabase
    .from('comida_qr_grupos')
    .insert({
      nombre: opts.nombre.replace(/\s+/g, ' ').trim(),
      modo: opts.modo,
      filtro_valor: opts.modo === 'manual' ? null : (opts.filtroValor ?? '').trim() || null,
      active: true,
      created_by: opts.usuarioId ?? null,
      created_by_nombre: (opts.usuarioNombre ?? '').trim() || null,
    })
    .select('id, nombre, modo, filtro_valor, active, created_at, created_by_nombre');
  if (error) {
    if (esTablaFaltante(error)) return { error: 'Falta crear las tablas comida_qr_grupos en Supabase (corre el SQL de QR grupales).' };
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_QR_GRUPO };
  const r: any = data[0];
  return {
    grupo: {
      id: String(r.id),
      nombre: String(r.nombre),
      modo: r.modo as ModoGrupoQr,
      filtro_valor: r.filtro_valor ?? null,
      active: r.active !== false,
      created_at: r.created_at ?? null,
      created_by_nombre: r.created_by_nombre ?? null,
    },
  };
}

export async function actualizarGrupoQrComida(
  id: string,
  cambios: { nombre?: string; modo?: ModoGrupoQr; filtroValor?: string | null; active?: boolean },
): Promise<{ error?: string }> {
  const payload: Record<string, any> = { updated_at: new Date().toISOString() };
  if (cambios.nombre !== undefined) payload.nombre = cambios.nombre.replace(/\s+/g, ' ').trim();
  if (cambios.modo !== undefined) payload.modo = cambios.modo;
  if (cambios.filtroValor !== undefined) payload.filtro_valor = cambios.filtroValor ? cambios.filtroValor.trim() : null;
  if (cambios.active !== undefined) payload.active = cambios.active;
  const { data, error } = await supabase
    .from('comida_qr_grupos')
    .update(payload)
    .eq('id', id)
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_QR_GRUPO };
  return {};
}

export async function guardarMiembroGrupoQr(
  grupoId: string,
  employeeId: string,
  tipo: 'incluir' | 'excluir',
): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_qr_grupo_miembros')
    .upsert({ grupo_id: grupoId, employee_id: employeeId, tipo }, { onConflict: 'grupo_id,employee_id' })
    .select('grupo_id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_QR_GRUPO };
  return {};
}

export async function quitarMiembroGrupoQr(grupoId: string, employeeId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_qr_grupo_miembros')
    .delete()
    .eq('grupo_id', grupoId)
    .eq('employee_id', employeeId)
    .select('grupo_id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_QR_GRUPO };
  return {};
}

export async function eliminarGrupoQrComida(id: string): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_qr_grupos')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) {
    return { error: 'No se pudo eliminar: verifica la política DELETE de comida_qr_grupos en Supabase.' };
  }
  return {};
}

/**
 * Autoriza y registra una COMIDA EXTRA (+1 ración) sobre una entrega ya existente
 * del mismo trabajador/comida/día (respetando el índice único de `food_distributions`
 * y dejando trazabilidad de la excepción en `note`).
 */
export async function entregarComidaExtraEmpleado(opts: {
  entregaId?: string | null;
  employeeId: string;
  mealType: Exclude<MealType, 'otros'>;
  fecha: string;
  autor?: string | null;
  motivo?: string | null;
  origen?: string | null;
}): Promise<{ data?: { id: string; meals: number; note: string | null; delivered_at: string }; error?: string }> {
  let row: { id: string; meals: number; note: string | null } | null = null;
  if (opts.entregaId) {
    const { data } = await supabase
      .from('food_distributions')
      .select('id, meals, note')
      .eq('id', opts.entregaId)
      .maybeSingle();
    if (data) row = data as any;
  }
  if (!row) {
    const { data } = await supabase
      .from('food_distributions')
      .select('id, meals, note')
      .eq('employee_id', opts.employeeId)
      .eq('meal_type', opts.mealType)
      .eq('distribution_date', opts.fecha)
      .limit(1)
      .maybeSingle();
    if (data) row = data as any;
  }
  if (!row) return { error: 'No se encontró la entrega previa para agregar la comida extra.' };

  const nextMeals = Math.max(1, Number(row.meals) || 1) + 1;
  const nextNote = construirNotaComidaExtra(row.note, {
    autor: opts.autor,
    motivo: opts.motivo,
    origen: opts.origen,
  });

  const { data: upd, error } = await supabase
    .from('food_distributions')
    .update({ meals: nextMeals, note: nextNote })
    .eq('id', row.id)
    .select('id, meals, note, delivered_at')
    .single();
  if (error) return { error: error.message };
  if (!upd) return { error: 'No se pudo actualizar la comida extra (verifica permisos).' };
  return { data: upd as any };
}

/**
 * Despacha la comida elegida a todos los empleados seleccionados del grupo QR.
 * Cada entrega va a `food_distributions` con su `employee_id`, nota automática del grupo
 * y encargado (si aplica), respetando el candado único de 1 comida por tipo/día/persona.
 * Si se incluyen `empleadosExtra`, autoriza +1 ración adicional por excepción en su fila del día.
 */
export async function despacharGrupoQrComida(opts: {
  grupo: ComidaQrGrupo;
  empleados: readonly EmpleadoGrupoQr[];
  empleadosExtra?: readonly { emp: EmpleadoGrupoQr; entregaId?: string | null }[];
  racionesAdicionales?: number;
  motivoExtra?: string | null;
  mealType: Exclude<MealType, 'otros'>;
  fecha: string;
  encargadoPorEmpleado?: Map<string, string> | null;
  createdBy?: string | null;
  createdByName?: string | null;
}): Promise<{ despachados: number; extras: number; adicionalesCupo: number; duplicados: number; errores: string[] }> {
  const nota = notaDespachoQrGrupal(opts.grupo.nombre);
  let despachados = 0;
  let extras = 0;
  let adicionalesCupo = 0;
  let duplicados = 0;
  const errores: string[] = [];

  for (const emp of opts.empleados) {
    const res = await saveFoodDistribution({
      employeeId: emp.id,
      employeeName: nombreCompletoEmpleadoQr(emp),
      cedula: emp.cedula ?? null,
      encargadoId: opts.encargadoPorEmpleado?.get(emp.id) ?? null,
      meals: 1,
      mealType: opts.mealType,
      distributionDate: opts.fecha,
      note: nota,
      createdBy: opts.createdBy ?? null,
      createdByName: opts.createdByName ?? null,
    });
    if (res.data) {
      despachados += 1;
    } else if (res.error && /ya se registró hoy/i.test(res.error)) {
      duplicados += 1;
    } else {
      errores.push(`${nombreCompletoEmpleadoQr(emp)}: ${res.error ?? 'Error desconocido'}`);
    }
  }

  for (const ex of opts.empleadosExtra ?? []) {
    const resEx = await entregarComidaExtraEmpleado({
      entregaId: ex.entregaId ?? null,
      employeeId: ex.emp.id,
      mealType: opts.mealType,
      fecha: opts.fecha,
      autor: opts.createdByName ?? null,
      motivo: opts.motivoExtra ?? null,
      origen: `QR grupal: ${opts.grupo.nombre}`,
    });
    if (resEx.data) extras += 1;
    else errores.push(`${nombreCompletoEmpleadoQr(ex.emp)} (extra): ${resEx.error ?? 'Error desconocido'}`);
  }

  const rAdic = Math.max(0, Math.floor(Number(opts.racionesAdicionales) || 0));
  if (rAdic > 0) {
    const resAdic = await saveFoodDistribution({
      employeeId: null,
      employeeName: `Cupo adicional — ${opts.grupo.nombre}`,
      cedula: null,
      meals: rAdic,
      mealType: opts.mealType,
      distributionDate: opts.fecha,
      note: `${nota} · Cupo adicional autorizado ${tagCupoAdicionalGrupoQr(opts.grupo.id)}`,
      createdBy: opts.createdBy ?? null,
      createdByName: opts.createdByName ?? null,
    });
    if (resAdic.data) adicionalesCupo = rAdic;
    else errores.push(`Cupo adicional (${rAdic}): ${resAdic.error ?? 'Error desconocido'}`);
  }

  return { despachados, extras, adicionalesCupo, duplicados, errores };
}
