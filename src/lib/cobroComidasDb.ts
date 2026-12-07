import { supabase, selectAllRows } from './supabase';
import { AlcancePrecio, ConfigCuenta, DescuentoComida, EmpresaDePersona, normalizarDepartamento, PrecioComida, TipoCuenta, TipoDescuentoComida } from './cobroComidas';

// Lecturas y escrituras del cobro de comidas. Las reglas de dinero viven en
// `cobroComidas.ts`; acá solo se habla con la base.
//
// ⭐ Las lecturas LANZAN si fallan: cobrar con datos a medias diría montos equivocados.
// ⭐ Las escrituras piden `.select('id')`: un rechazo por permisos vuelve sin error y con
//    0 filas, y hay que decirlo en vez de dar por guardado lo que no se guardó.

export const SIN_PERMISO_COMIDA = 'No se guardó: hace falta permiso completo en Distribución de comida.';

function faltaColumnaOTabla(e: any): boolean {
  const msg = String(e?.message ?? e).toLowerCase();
  const code = String(e?.code ?? '').toLowerCase();
  return code === '42p01' || code === '42703' || code === 'pgrst204' || code === 'pgrst205'
    || msg.includes('does not exist') || msg.includes('schema cache') || msg.includes('column');
}

export async function cargarPreciosComida(): Promise<PrecioComida[]> {
  try {
    return (await selectAllRows(
      'comida_precios',
      'id, categoria, precio, desde, hasta, nota, alcance_tipo, alcance_id, created_at, created_by_nombre, anulada_at, anulada_motivo',
    )) as PrecioComida[];
  } catch (e) {
    if (!faltaColumnaOTabla(e)) throw e;
    return (await selectAllRows(
      'comida_precios',
      'id, categoria, precio, desde, hasta, nota, created_at, created_by_nombre, anulada_at, anulada_motivo',
    )) as PrecioComida[];
  }
}

/**
 * Empresa y departamento de la ficha de cada persona. Quien no vuelve (ficha borrada o sin
 * permiso para leerla) NO entra al mapa: el cálculo lo pone aparte en vez de cobrárselo a la nómina.
 */
export async function cargarEmpresaDePersonas(employeeIds: string[]): Promise<Map<string, EmpresaDePersona>> {
  const ids = Array.from(new Set(employeeIds.filter(Boolean)));
  const mapa = new Map<string, EmpresaDePersona>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase
      .from('employees')
      .select('id, company_id, department, company:company_id(name)')
      .in('id', ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    (data as any[] | null)?.forEach((e) => mapa.set(e.id, {
      companyId: e.company_id ?? null,
      companyName: e.company?.name ?? null,
      departamento: e.department ?? null,
    }));
  }
  return mapa;
}

/** Historial de «se cobra / encargado» de todas las cuentas (tabla chica). */
export async function cargarConfigCuentas(): Promise<ConfigCuenta[]> {
  const rows = await selectAllRows(
    'comida_cuentas_config',
    'id, tipo, clave, desde, encargado_id, comida_encargado_id, se_cobra, nota, created_at, created_by_nombre',
  );
  return (rows as any[]).map((r) => ({
    ...r,
    encargado_id: r.comida_encargado_id ?? r.encargado_id ?? null,
  })) as ConfigCuenta[];
}

export type EncargadoCatalogo = { id: string; name: string; active: boolean };

/** El catálogo de encargados exclusivo de Cocina (`comida_encargados`). */
export async function cargarEncargados(): Promise<EncargadoCatalogo[]> {
  const rows = await selectAllRows('comida_encargados', 'id, name, active');
  return (rows as any[]).map((e) => ({ id: e.id, name: String(e.name ?? ''), active: e.active !== false }));
}

export type CuentasCatalogo = {
  empresas: { id: string; name: string; foodOnly: boolean }[];
  /** Departamentos de la nómina propia (fichas sin empresa), normalizados. */
  departamentos: string[];
};

/** Las cuentas que se pueden configurar: empresas visibles y departamentos de la nómina propia. */
export async function cargarCuentasCatalogo(): Promise<CuentasCatalogo> {
  const [empresas, fichas] = await Promise.all([
    selectAllRows('companies', 'id, name, hidden, food_only'),
    selectAllRows('employees', 'id, department', (q: any) => q.is('company_id', null)),
  ]);
  return {
    empresas: (empresas as any[])
      .filter((c) => !c.hidden)
      .map((c) => ({ id: c.id as string, name: String(c.name ?? ''), foodOnly: !!c.food_only })),
    departamentos: Array.from(new Set((fichas as any[]).map((f) => normalizarDepartamento(f.department)))).sort((a, b) => a.localeCompare(b, 'es')),
  };
}

/** Guarda «se cobra / encargado» de una o varias cuentas desde una fecha. Nunca pisa: agrega filas. */
export async function guardarConfigCuentas(filas: { tipo: TipoCuenta; clave: string; desde: string; encargadoId: string | null; seCobra: boolean; nota?: string | null }[]): Promise<{ error?: string }> {
  if (!filas.length) return {};
  const { data, error } = await supabase
    .from('comida_cuentas_config')
    .insert(filas.map((f) => ({ tipo: f.tipo, clave: f.clave, desde: f.desde, encargado_id: null, comida_encargado_id: f.encargadoId || null, se_cobra: f.seCobra, nota: f.nota?.trim() || null })))
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: SIN_PERMISO_COMIDA };
  return {};
}

export async function crearPrecioComida(p: {
  categoria: string;
  precio: number;
  desde: string;
  hasta?: string | null;
  nota?: string | null;
  alcanceTipo?: AlcancePrecio;
  alcanceId?: string | null;
}): Promise<{ error?: string }> {
  const row: Record<string, any> = {
    categoria: p.categoria,
    precio: p.precio,
    desde: p.desde,
    hasta: p.hasta || null,
    nota: p.nota?.trim() || null,
  };
  if (p.alcanceTipo && p.alcanceTipo !== 'general') {
    row.alcance_tipo = p.alcanceTipo;
    row.alcance_id = p.alcanceId || null;
  }
  const { data, error } = await supabase
    .from('comida_precios')
    .insert(row)
    .select('id');
  if (error) {
    if (faltaColumnaOTabla(error) && p.alcanceTipo && p.alcanceTipo !== 'general') {
      return { error: 'Falta ejecutar el SQL de precios por empresa/encargado en Supabase.' };
    }
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_COMIDA };
  return {};
}

export async function anularPrecioComida(id: string, motivo: string, usuarioId: string | null): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_precios')
    .update({ anulada_at: new Date().toISOString(), anulada_por: usuarioId, anulada_motivo: motivo.trim() || null })
    .eq('id', id)
    .is('anulada_at', null)
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: `${SIN_PERMISO_COMIDA} (o ese precio ya estaba anulado)` };
  return {};
}

/**
 * Edita un precio sin perder historial: anula el anterior dejando constancia del motivo
 * y crea el nuevo precio con el motivo en su nota.
 */
export async function editarPrecioComida(p: {
  idAnterior: string;
  categoria: string;
  precio: number;
  desde: string;
  hasta?: string | null;
  motivo: string;
  usuarioId: string | null;
  alcanceTipo?: AlcancePrecio;
  alcanceId?: string | null;
}): Promise<{ error?: string }> {
  const motivo = `Editado: ${p.motivo.trim()}`;
  const an = await anularPrecioComida(p.idAnterior, motivo, p.usuarioId);
  if (an.error) return an;
  return crearPrecioComida({
    categoria: p.categoria,
    precio: p.precio,
    desde: p.desde,
    hasta: p.hasta || null,
    nota: motivo,
    alcanceTipo: p.alcanceTipo,
    alcanceId: p.alcanceId,
  });
}

export async function cargarDescuentosComida(): Promise<{ descuentos: DescuentoComida[]; sinTabla: boolean }> {
  try {
    const rows = await selectAllRows(
      'comida_descuentos',
      'id, alcance_tipo, alcance_id, categoria, tipo_descuento, valor, desde, hasta, nota, created_at, created_by_nombre, anulada_at, anulada_motivo',
    );
    return { descuentos: rows as DescuentoComida[], sinTabla: false };
  } catch (e) {
    if (faltaColumnaOTabla(e)) return { descuentos: [], sinTabla: true };
    throw e;
  }
}

export async function crearDescuentoComida(d: {
  alcanceTipo: Exclude<AlcancePrecio, 'general'>;
  alcanceId: string;
  categoria?: string | null;
  tipoDescuento: TipoDescuentoComida;
  valor: number;
  desde: string;
  hasta?: string | null;
  nota?: string | null;
}): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_descuentos')
    .insert({
      alcance_tipo: d.alcanceTipo,
      alcance_id: d.alcanceId,
      categoria: d.categoria && d.categoria !== 'todas' ? d.categoria : null,
      tipo_descuento: d.tipoDescuento,
      valor: d.valor,
      desde: d.desde,
      hasta: d.hasta || null,
      nota: d.nota?.trim() || null,
    })
    .select('id');
  if (error) {
    if (faltaColumnaOTabla(error)) return { error: 'Falta ejecutar el SQL de descuentos de comida en Supabase.' };
    return { error: error.message };
  }
  if (!data?.length) return { error: SIN_PERMISO_COMIDA };
  return {};
}

export async function anularDescuentoComida(id: string, motivo: string, usuarioId: string | null): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from('comida_descuentos')
    .update({ anulada_at: new Date().toISOString(), anulada_por: usuarioId, anulada_motivo: motivo.trim() || null })
    .eq('id', id)
    .is('anulada_at', null)
    .select('id');
  if (error) return { error: error.message };
  if (!data?.length) return { error: `${SIN_PERMISO_COMIDA} (o ese descuento ya estaba anulado)` };
  return {};
}
