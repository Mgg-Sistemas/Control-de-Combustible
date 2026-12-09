// ============================================================================
// 📊 CONSUMO DE INSUMOS POR MAQUINARIA — Acceso a Supabase (09-dic-2026)
// ============================================================================
import { supabase, selectAllRows } from './supabase';
import { jornadaWindowISO } from './caracasDay';
import type { ConsumoInsumoInforme, ConsumoInsumoRenglon } from './consumoInsumosMaquinaria';

export const TABLA_CONSUMO_INFORMES = 'consumo_insumos_informes';
export const TABLA_CONSUMO_RENGLONES = 'consumo_insumos_renglones';

export async function cargarInformesConsumo(incluirAnulados = true): Promise<ConsumoInsumoInforme[]> {
  const { data: infs, error: errInf } = await supabase
    .from(TABLA_CONSUMO_INFORMES)
    .select('id, codigo, fecha_emision, desde, hasta, empresa_id, empresa_nombre, motivo, observacion, anulado, anulado_motivo, created_by_nombre, created_at')
    .order('created_at', { ascending: false })
    .limit(400);
  if (errInf) throw new Error(errInf.message);

  const listaInfs = ((infs ?? []) as any[]).filter((x) => incluirAnulados || !x.anulado);
  if (listaInfs.length === 0) return [];

  const ids = listaInfs.map((x) => String(x.id));
  const { data: rens, error: errRen } = await supabase
    .from(TABLA_CONSUMO_RENGLONES)
    .select('id, informe_id, machinery_id, equipo_codigo, equipo_placa, empresa_nombre, inventory_item_id, insumo_nombre, cantidad, unidad, desde, hasta, observacion')
    .in('informe_id', ids)
    .order('created_at', { ascending: true });
  if (errRen) throw new Error(errRen.message);

  const porInforme = new Map<string, ConsumoInsumoRenglon[]>();
  for (const r of (rens ?? []) as any[]) {
    const infId = String(r.informe_id);
    const arr = porInforme.get(infId) ?? [];
    arr.push({
      id: String(r.id),
      informeId: infId,
      machineryId: r.machinery_id ? String(r.machinery_id) : null,
      equipoCodigo: String(r.equipo_codigo ?? ''),
      equipoPlaca: String(r.equipo_placa ?? ''),
      empresaNombre: String(r.empresa_nombre ?? ''),
      inventoryItemId: r.inventory_item_id ? String(r.inventory_item_id) : null,
      insumoNombre: String(r.insumo_nombre ?? ''),
      cantidad: Number(r.cantidad) || 0,
      unidad: String(r.unidad ?? 'Unidades'),
      desde: String(r.desde ?? '').slice(0, 10),
      hasta: String(r.hasta ?? '').slice(0, 10),
      observacion: String(r.observacion ?? ''),
    });
    porInforme.set(infId, arr);
  }

  return listaInfs.map((x) => ({
    id: String(x.id),
    codigo: String(x.codigo ?? ''),
    fechaEmision: String(x.fecha_emision ?? '').slice(0, 10),
    desde: String(x.desde ?? '').slice(0, 10),
    hasta: String(x.hasta ?? '').slice(0, 10),
    empresaId: x.empresa_id ? String(x.empresa_id) : null,
    empresaNombre: String(x.empresa_nombre ?? ''),
    motivo: String(x.motivo ?? ''),
    observacion: String(x.observacion ?? ''),
    anulado: Boolean(x.anulado),
    anuladoMotivo: x.anulado_motivo ? String(x.anulado_motivo) : null,
    createdByNombre: String(x.created_by_nombre ?? ''),
    createdAt: String(x.created_at ?? ''),
    renglones: porInforme.get(String(x.id)) ?? [],
  }));
}

export async function guardarInformeConsumo(params: {
  fechaEmision: string;
  desde: string;
  hasta: string;
  empresaId: string | null;
  empresaNombre: string;
  motivo: string;
  observacion: string;
  userId: string | null;
  userName: string;
  renglones: Array<{
    machineryId: string | null;
    equipoCodigo: string;
    equipoPlaca: string;
    empresaNombre: string;
    inventoryItemId: string | null;
    insumoNombre: string;
    cantidad: number;
    unidad: string;
    desde: string;
    hasta: string;
    observacion: string;
  }>;
}): Promise<{ ok: boolean; informe?: ConsumoInsumoInforme; error?: string }> {
  if (!params.renglones.length) {
    return { ok: false, error: 'Agrega al menos un renglón de consumo antes de guardar.' };
  }
  const codigo = `CI-${params.fechaEmision.replace(/-/g, '').slice(2)}-${String(Date.now()).slice(-4)}`;
  try {
    const { data: cab, error: errCab } = await supabase
      .from(TABLA_CONSUMO_INFORMES)
      .insert({
        codigo,
        fecha_emision: params.fechaEmision,
        desde: params.desde,
        hasta: params.hasta,
        empresa_id: params.empresaId || null,
        empresa_nombre: params.empresaNombre || 'Todas',
        motivo: params.motivo.trim(),
        observacion: params.observacion.trim(),
        created_by: params.userId || null,
        created_by_nombre: params.userName || 'Usuario',
      })
      .select('id, codigo, fecha_emision, desde, hasta, empresa_id, empresa_nombre, motivo, observacion, anulado, created_by_nombre, created_at')
      .single();

    if (errCab || !cab?.id) {
      return { ok: false, error: errCab?.message || 'No se pudo guardar el informe (verifica permisos RLS).' };
    }

    const payloadRens = params.renglones.map((r) => ({
      informe_id: cab.id,
      machinery_id: r.machineryId || null,
      equipo_codigo: r.equipoCodigo,
      equipo_placa: r.equipoPlaca,
      empresa_nombre: r.empresaNombre || params.empresaNombre || '',
      inventory_item_id: r.inventoryItemId || null,
      insumo_nombre: r.insumoNombre.trim(),
      cantidad: Number(r.cantidad) || 0,
      unidad: (r.unidad || 'Unidades').trim(),
      desde: r.desde || params.desde,
      hasta: r.hasta || params.hasta,
      observacion: (r.observacion || '').trim(),
    }));

    const { data: rens, error: errRen } = await supabase
      .from(TABLA_CONSUMO_RENGLONES)
      .insert(payloadRens)
      .select('id, informe_id, machinery_id, equipo_codigo, equipo_placa, empresa_nombre, inventory_item_id, insumo_nombre, cantidad, unidad, desde, hasta, observacion');

    if (errRen || !rens || rens.length === 0) {
      await supabase
        .from(TABLA_CONSUMO_INFORMES)
        .update({ anulado: true, anulado_motivo: 'Error al guardar renglones' })
        .eq('id', cab.id);
      return { ok: false, error: errRen?.message || 'No se pudieron guardar los renglones del consumo.' };
    }

    return {
      ok: true,
      informe: {
        id: String(cab.id),
        codigo: String(cab.codigo),
        fechaEmision: String(cab.fecha_emision).slice(0, 10),
        desde: String(cab.desde).slice(0, 10),
        hasta: String(cab.hasta).slice(0, 10),
        empresaId: cab.empresa_id ? String(cab.empresa_id) : null,
        empresaNombre: String(cab.empresa_nombre ?? ''),
        motivo: String(cab.motivo ?? ''),
        observacion: String(cab.observacion ?? ''),
        anulado: false,
        createdByNombre: String(cab.created_by_nombre ?? ''),
        createdAt: String(cab.created_at ?? ''),
        renglones: (rens as any[]).map((r) => ({
          id: String(r.id),
          informeId: String(r.informe_id),
          machineryId: r.machinery_id ? String(r.machinery_id) : null,
          equipoCodigo: String(r.equipo_codigo ?? ''),
          equipoPlaca: String(r.equipo_placa ?? ''),
          empresaNombre: String(r.empresa_nombre ?? ''),
          inventoryItemId: r.inventory_item_id ? String(r.inventory_item_id) : null,
          insumoNombre: String(r.insumo_nombre ?? ''),
          cantidad: Number(r.cantidad) || 0,
          unidad: String(r.unidad ?? 'Unidades'),
          desde: String(r.desde ?? '').slice(0, 10),
          hasta: String(r.hasta ?? '').slice(0, 10),
          observacion: String(r.observacion ?? ''),
        })),
      },
    };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

export async function anularInformeConsumo(params: {
  informeId: string;
  motivo: string;
  userId: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await supabase
      .from(TABLA_CONSUMO_INFORMES)
      .update({
        anulado: true,
        anulado_motivo: params.motivo.trim() || 'Anulado desde Servicio de Maquinaria',
        anulado_por: params.userId || null,
        anulado_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.informeId)
      .select('id');
    if (error) return { ok: false, error: error.message };
    if (!data || data.length === 0) return { ok: false, error: 'Sin permiso o informe no encontrado.' };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

/** Lee salidas reales de Almacén (`inventory_movements`) asociadas a máquinas en el rango (jornada Caracas 7am-7am). */
export async function cargarSalidasAlmacenPorMaquinaRango(
  desde: string,
  hasta: string,
): Promise<Array<Omit<ConsumoInsumoRenglon, 'id'>>> {
  const { desdeISO, hastaExclusivoISO } = jornadaWindowISO(desde, hasta);
  const rows = await selectAllRows(
    'inventory_movements',
    'id, item_id, kind, qty, reason, note, machinery_id, created_at, item:item_id(name, unit), machinery:machinery_id(code, plate, company:company_id(name))',
    (q: any) =>
      q
        .in('kind', ['out', 'salida'])
        .not('machinery_id', 'is', null)
        .gte('created_at', desdeISO)
        .lt('created_at', hastaExclusivoISO),
  ).catch(() => [] as any[]);

  return ((rows ?? []) as any[]).map((m) => ({
    machineryId: m.machinery_id ? String(m.machinery_id) : null,
    equipoCodigo: String(m.machinery?.code ?? ''),
    equipoPlaca: String(m.machinery?.plate ?? ''),
    empresaNombre: String(m.machinery?.company?.name ?? ''),
    inventoryItemId: m.item_id ? String(m.item_id) : null,
    insumoNombre: String(m.item?.name ?? 'Insumo de almacén'),
    cantidad: Math.abs(Number(m.qty) || 0),
    unidad: String(m.item?.unit ?? 'Unidades') || 'Unidades',
    desde,
    hasta,
    observacion: String(m.reason || m.note || '').trim(),
  })).filter((r) => r.cantidad > 0 && r.equipoCodigo);
}
