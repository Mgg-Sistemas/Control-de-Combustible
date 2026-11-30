import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import {
  FamiliarEmpleado,
  MapaCargaFamiliar,
  PREFIX_CARGA_FAMILIAR,
  construirPayloadCargaFamiliarEmpresa,
  extraerMapaCargaFamiliarDeEmpresas,
  limpiarCargaFamiliar,
} from './empleadosCargaFamiliar';

const STORAGE_KEY = 'nomina.empleados.cargaFamiliar.v1';

async function leerLocal(): Promise<MapaCargaFamiliar> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: MapaCargaFamiliar = {};
    for (const [empId, arr] of Object.entries(parsed as Record<string, unknown>)) {
      const k = String(empId ?? '').trim();
      if (!k) continue;
      out[k] = limpiarCargaFamiliar(arr);
    }
    return out;
  } catch {
    return {};
  }
}

async function guardarLocal(mapa: MapaCargaFamiliar): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mapa));
  } catch {}
}

/**
 * Lee el mapa completo `{ [employeeId]: FamiliarEmpleado[] }` combinando
 * `payroll_companies` (filas ocultas `__carga_familiar__:<id>:`) y `AsyncStorage`.
 */
export async function leerMapaCargaFamiliar(): Promise<MapaCargaFamiliar> {
  const local = await leerLocal();
  try {
    const { data, error } = await supabase
      .from('payroll_companies')
      .select('id, name')
      .ilike('name', `${PREFIX_CARGA_FAMILIAR}%`)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      const remoto = extraerMapaCargaFamiliarDeEmpresas(data);
      const combinado: MapaCargaFamiliar = { ...local, ...remoto };
      await guardarLocal(combinado);
      return combinado;
    }
  } catch {}
  return local;
}

/**
 * Guarda la carga familiar / hijos de un empleado (sincronizada en `payroll_companies`
 * con `active: false` y respaldo local en `AsyncStorage`).
 * Si `lista` viene vacía (el usuario marcó «No»), guarda `[]` para que en todos
 * los equipos quede limpio sin requerir `DELETE` en `payroll_companies`.
 */
export async function guardarCargaFamiliarEmpleado(
  employeeId: string,
  rawLista: unknown
): Promise<{ ok: boolean; lista: FamiliarEmpleado[]; mapa: MapaCargaFamiliar; error?: string }> {
  const id = String(employeeId ?? '').trim();
  const limpia = limpiarCargaFamiliar(rawLista);
  if (!id) {
    return { ok: false, lista: limpia, mapa: {}, error: 'Falta el identificador del empleado.' };
  }

  const actual = await leerLocal();
  const siguiente: MapaCargaFamiliar = { ...actual, [id]: limpia };
  await guardarLocal(siguiente);

  const prefixEmp = `${PREFIX_CARGA_FAMILIAR}${id}:`;
  const payload = construirPayloadCargaFamiliarEmpresa(id, limpia);

  try {
    const { data: rows, error: selErr } = await supabase
      .from('payroll_companies')
      .select('id, name')
      .ilike('name', `${prefixEmp}%`)
      .order('created_at', { ascending: true });

    if (!selErr && Array.isArray(rows) && rows.length > 0) {
      const targetId = rows[0].id;
      const { error: updErr } = await supabase
        .from('payroll_companies')
        .update({ name: payload, active: false })
        .eq('id', targetId);
      if (updErr) {
        return { ok: false, lista: limpia, mapa: siguiente, error: updErr.message };
      }
      return { ok: true, lista: limpia, mapa: siguiente };
    }

    // Si está vacía y nunca tuvo fila en base de datos, no hace falta crear fila innecesaria.
    if (limpia.length === 0) {
      return { ok: true, lista: limpia, mapa: siguiente };
    }

    const { error: insErr } = await supabase
      .from('payroll_companies')
      .insert({ name: payload, active: false });
    if (insErr) {
      return { ok: false, lista: limpia, mapa: siguiente, error: insErr.message };
    }
    return { ok: true, lista: limpia, mapa: siguiente };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error al sincronizar carga familiar';
    return { ok: false, lista: limpia, mapa: siguiente, error: msg };
  }
}
