import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import {
  ExpedienteRrhhData,
  MapaExpedienteRrhh,
  PREFIX_EXPEDIENTE_RRHH,
  componerDireccionCompleta,
  construirPayloadExpedienteEmpresa,
  extraerMapaExpedienteDeEmpresas,
  normalizarExpedienteRrhh,
} from './expedienteRrhh';

const STORAGE_KEY = 'nomina.empleados.expedienteRrhh.v1';

async function leerLocal(): Promise<MapaExpedienteRrhh> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: MapaExpedienteRrhh = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const id = String(k ?? '').trim();
      if (!id) continue;
      out[id] = normalizarExpedienteRrhh(v);
    }
    return out;
  } catch {
    return {};
  }
}

async function guardarLocal(mapa: MapaExpedienteRrhh): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mapa));
  } catch {}
}

export async function leerMapaExpedienteRrhh(): Promise<MapaExpedienteRrhh> {
  const local = await leerLocal();
  try {
    const { data, error } = await supabase
      .from('payroll_companies')
      .select('id, name')
      .ilike('name', `${PREFIX_EXPEDIENTE_RRHH}%`)
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      const remoto = extraerMapaExpedienteDeEmpresas(data);
      const combinado: MapaExpedienteRrhh = { ...local, ...remoto };
      await guardarLocal(combinado);
      return combinado;
    }
  } catch {}
  return local;
}

export async function guardarExpedienteRrhhEmpleado(params: {
  employeeId: string;
  expediente: ExpedienteRrhhData;
  bloodType?: string | null;
  sincronizarUbicacionBase?: boolean;
}): Promise<{
  ok: boolean;
  expediente: ExpedienteRrhhData;
  mapa: MapaExpedienteRrhh;
  error?: string;
}> {
  const id = String(params.employeeId ?? '').trim();
  const normExp = normalizarExpedienteRrhh({
    ...params.expediente,
    updatedAt: new Date().toISOString(),
  });

  if (!id) {
    return { ok: false, expediente: normExp, mapa: {}, error: 'Falta el identificador del trabajador.' };
  }

  // 1. Si hay datos básicos sincronizables con la fila de `employees` (grupo sanguíneo, ciudad, estado, dirección o banco principal)
  if (params.sincronizarUbicacionBase !== false) {
    const patchEmp: Record<string, unknown> = {};
    if (params.bloodType !== undefined) {
      patchEmp.blood_type = params.bloodType || null;
    }
    if (normExp.domicilio.ciudad) patchEmp.city = normExp.domicilio.ciudad;
    if (normExp.domicilio.estado) patchEmp.state = normExp.domicilio.estado;
    const dirCompuesta = componerDireccionCompleta(normExp.domicilio);
    if (dirCompuesta) patchEmp.address = dirCompuesta;

    const ctaPrincipal =
      normExp.metodosPago.find((m) => m.tipo === 'transferencia' && m.principal) ||
      normExp.metodosPago.find((m) => m.tipo === 'transferencia');
    if (ctaPrincipal?.banco && ctaPrincipal?.cuenta) {
      patchEmp.bank_name = ctaPrincipal.banco;
      patchEmp.bank_account = ctaPrincipal.cuenta;
      if (ctaPrincipal.titular) patchEmp.bank_holder = ctaPrincipal.titular;
      if (ctaPrincipal.cedula) patchEmp.bank_cedula = ctaPrincipal.cedula;
    }

    if (Object.keys(patchEmp).length > 0) {
      const { data: updRows, error: empErr } = await supabase
        .from('employees')
        .update(patchEmp)
        .eq('id', id)
        .select('id');
      if (empErr) {
        return {
          ok: false,
          expediente: normExp,
          mapa: await leerLocal(),
          error: `No se pudo actualizar la ficha base del trabajador: ${empErr.message}`,
        };
      }
      if (!updRows || updRows.length === 0) {
        return {
          ok: false,
          expediente: normExp,
          mapa: await leerLocal(),
          error: 'No tienes permiso para modificar este trabajador (RLS).',
        };
      }
    }
  }

  // 2. Guardar respaldo sincronizado multi-dispositivo en `payroll_companies` (`active: false`) verificando `.select('id')`
  const prefixEmp = `${PREFIX_EXPEDIENTE_RRHH}${id}:`;
  const payload = construirPayloadExpedienteEmpresa(id, normExp);

  try {
    const { data: existentes, error: selErr } = await supabase
      .from('payroll_companies')
      .select('id')
      .ilike('name', `${prefixEmp}%`)
      .order('created_at', { ascending: true });

    if (selErr) {
      return {
        ok: false,
        expediente: normExp,
        mapa: await leerLocal(),
        error: `No se pudo consultar el expediente en la base: ${selErr.message}`,
      };
    }

    if (Array.isArray(existentes) && existentes.length > 0) {
      const { data: updData, error: updErr } = await supabase
        .from('payroll_companies')
        .update({ name: payload, active: false })
        .eq('id', existentes[0].id)
        .select('id');
      if (updErr || !updData || updData.length === 0) {
        return {
          ok: false,
          expediente: normExp,
          mapa: await leerLocal(),
          error: updErr?.message || 'No tienes permiso para guardar el expediente (RLS).',
        };
      }
    } else {
      const { data: insData, error: insErr } = await supabase
        .from('payroll_companies')
        .insert({ name: payload, active: false })
        .select('id');
      if (insErr || !insData || insData.length === 0) {
        return {
          ok: false,
          expediente: normExp,
          mapa: await leerLocal(),
          error: insErr?.message || 'No tienes permiso para registrar el expediente (RLS).',
        };
      }
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Error de red al guardar el expediente.';
    return {
      ok: false,
      expediente: normExp,
      mapa: await leerLocal(),
      error: msg,
    };
  }

  const actual = await leerLocal();
  const siguiente: MapaExpedienteRrhh = { ...actual, [id]: normExp };
  await guardarLocal(siguiente);

  return { ok: true, expediente: normExp, mapa: siguiente };
}
