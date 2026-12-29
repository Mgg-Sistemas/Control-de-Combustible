// Persistencia multi-dispositivo de la clasificación Golden Touch / Compartidos / Liccione.
// Guarda en AsyncStorage + fila oculta en `payroll_companies` (`__nomina_dist_gt_lic__:`, `active: false`),
// el mismo patrón seguro y probado que usa `nominaGruposStorage.ts` (sin migración de BD).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import {
  MAPA_DISTRIBUCION_VACIO,
  PREFIX_DISTRIBUCION_GT_LIC,
  extraerMapaDistribucionDeEmpresas,
  normalizarMapaDistribucionGtLic,
  type MapaDistribucionGtLic,
} from './nominaDistribucionEmpresas';

const STORAGE_KEY = '@nomina_distribucion_gt_lic_v1';

async function leerLocal(): Promise<MapaDistribucionGtLic> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return MAPA_DISTRIBUCION_VACIO;
    return normalizarMapaDistribucionGtLic(JSON.parse(raw));
  } catch {
    return MAPA_DISTRIBUCION_VACIO;
  }
}

async function guardarLocal(mapa: MapaDistribucionGtLic): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mapa));
  } catch {}
}

export async function leerMapaDistribucionGtLic(): Promise<MapaDistribucionGtLic> {
  const local = await leerLocal();
  try {
    const { data, error } = await supabase
      .from('payroll_companies')
      .select('id, name')
      .ilike('name', `${PREFIX_DISTRIBUCION_GT_LIC}%`)
      .order('created_at', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const remoto = extraerMapaDistribucionDeEmpresas(data);
      const combinado: MapaDistribucionGtLic = {
        byEmployeeId: { ...local.byEmployeeId, ...remoto.byEmployeeId },
        byName: { ...local.byName, ...remoto.byName },
      };
      await guardarLocal(combinado);
      return combinado;
    }
  } catch {}
  return local;
}

export async function guardarMapaDistribucionGtLic(
  mapa: MapaDistribucionGtLic,
): Promise<{ ok: boolean; mapa: MapaDistribucionGtLic; error?: string }> {
  const limpio = normalizarMapaDistribucionGtLic(mapa);
  await guardarLocal(limpio);

  try {
    const payload = `${PREFIX_DISTRIBUCION_GT_LIC}${JSON.stringify(limpio)}`;
    const { data: existing, error: selErr } = await supabase
      .from('payroll_companies')
      .select('id')
      .ilike('name', `${PREFIX_DISTRIBUCION_GT_LIC}%`)
      .limit(1);

    if (selErr) return { ok: false, mapa: limpio, error: selErr.message };

    if (existing && existing.length > 0) {
      const { data: upd, error: updErr } = await supabase
        .from('payroll_companies')
        .update({ name: payload, active: false })
        .eq('id', existing[0].id)
        .select('id');
      if (updErr) return { ok: false, mapa: limpio, error: updErr.message };
      if (!upd || upd.length === 0) {
        return { ok: false, mapa: limpio, error: 'Guardado solo localmente (sin permiso de escritura en payroll_companies).' };
      }
      return { ok: true, mapa: limpio };
    }

    const { data: ins, error: insErr } = await supabase
      .from('payroll_companies')
      .insert({ name: payload, active: false })
      .select('id');
    if (insErr) return { ok: false, mapa: limpio, error: insErr.message };
    if (!ins || ins.length === 0) {
      return { ok: false, mapa: limpio, error: 'Guardado solo localmente (sin permiso de escritura en payroll_companies).' };
    }
    return { ok: true, mapa: limpio };
  } catch (e: any) {
    return { ok: false, mapa: limpio, error: e?.message || 'No se pudo sincronizar en la nube.' };
  }
}
