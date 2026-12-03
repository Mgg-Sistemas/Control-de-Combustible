import { supabase, selectAllRows } from './supabase';
import { listCompanyMealsBetween } from './foodCompanyMeals';
import {
  calcularCobroComidas,
  indexarConfigCuentas,
  CuentaComida,
  ComidaPersonaCobro,
  CUENTA_NOMINA,
  CUENTA_SIN_FICHA,
} from './cobroComidas';
import {
  cargarPreciosComida,
  cargarEmpresaDePersonas,
  cargarConfigCuentas,
  cargarEncargados,
} from './cobroComidasDb';
import { cargarPlatos } from './comidaPlatosDb';
import { resolverPlatos } from './comidaPlatos';
import { ClaseContraparteAlimentacion } from './porCobrarAlimentacion';

export type FilaAlimentacionPorCobrar = CuentaComida & {
  claseCxc: ClaseContraparteAlimentacion;
  companyId: string | null;
  contactoId: string | null;
};

/**
 * Carga directamente desde la base de datos (food_company_meals, food_distributions,
 * comida_precios, comida_cuentas_config, platos, encargados) lo que se debe cobrar por
 * Alimentación en el rango [desde, hasta] (YYYY-MM-DD), sin depender de que alguien
 * haya enviado facturas desde Distribución de Comida.
 */
export async function cargarAlimentacionPorCobrar(
  desde: string,
  hasta: string,
): Promise<{
  filas: FilaAlimentacionPorCobrar[];
  desde: string;
  hasta: string;
}> {
  const [a, b] = desde <= hasta ? [desde, hasta] : [hasta, desde];

  const [empresas, personasRaw, precios, config, encargados, platos] = await Promise.all([
    listCompanyMealsBetween(a, b),
    selectAllRows(
      'food_distributions',
      'employee_id, employee_name, meals, meal_type, distribution_date, contacto_id, cobrar_a, contacto_company_id, contacto_company_nombre, item_label',
      (q) => q.gte('distribution_date', a).lte('distribution_date', b),
    ) as Promise<ComidaPersonaCobro[]>,
    cargarPreciosComida(),
    cargarConfigCuentas(),
    cargarEncargados(),
    cargarPlatos(),
  ]);

  const idsPersonas = Array.from(
    new Set(
      (personasRaw ?? [])
        .map((p) => p.employee_id)
        .filter((x): x is string => typeof x === 'string' && x.length > 0),
    ),
  );
  const fichas = await cargarEmpresaDePersonas(idsPersonas);

  const cuentas = calcularCobroComidas({
    empresas,
    personas: personasRaw,
    empresaDePersona: fichas,
    precios,
    config: indexarConfigCuentas(config),
    encargados: new Map(encargados.map((e) => [e.id, e.name])),
    eje: 'cuenta',
    platoAPrecio: resolverPlatos(platos),
  });

  const isUuid = (v: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

  const filas: FilaAlimentacionPorCobrar[] = cuentas.map((c) => {
    let claseCxc: ClaseContraparteAlimentacion = 'empresa';
    let companyId: string | null = null;
    let contactoId: string | null = null;

    if (c.clave === CUENTA_NOMINA) {
      claseCxc = 'nomina';
    } else if (c.clave === CUENTA_SIN_FICHA) {
      claseCxc = 'sin_ficha';
    } else if (c.clase === 'contacto' || c.clave.startsWith('contacto:')) {
      claseCxc = 'contacto';
      const cid = c.clave.replace(/^contacto:/, '');
      contactoId = isUuid(cid) ? cid : null;
    } else {
      claseCxc = 'empresa';
      companyId = isUuid(c.clave) ? c.clave : null;
    }

    return {
      ...c,
      claseCxc,
      companyId,
      contactoId,
    };
  });

  return { filas, desde: a, hasta: b };
}

export type AliadoCxcOpcion = {
  id: string;
  nombre: string;
  organizacion: string | null;
  tipo: string | null;
};

/** Carga aliados/invitados para poder seleccionarlos en Por Cobrar (cuentas o descuentos). */
export async function cargarAliadosParaPorCobrar(): Promise<AliadoCxcOpcion[]> {
  const { data, error } = await supabase
    .from('aliados')
    .select('id, first_name, last_name, organizacion, tipo, status')
    .order('first_name', { ascending: true });
  if (error || !data) return [];
  return (data as any[])
    .filter((a) => !a.status || a.status === 'activo')
    .map((a) => ({
      id: String(a.id),
      nombre: `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim() || 'Aliado sin nombre',
      organizacion: a.organizacion ? String(a.organizacion).trim() : null,
      tipo: a.tipo ? String(a.tipo).trim() : null,
    }));
}

export type ContactoCxcOpcion = {
  id: string;
  nombre: string;
  cedula: string | null;
  companyId: string | null;
};

/** Carga contactos de cocina activos para seleccionarlos en Por Cobrar sin esperar a Cocina. */
export async function cargarContactosParaPorCobrar(): Promise<ContactoCxcOpcion[]> {
  try {
    const { data, error } = await supabase
      .from('comida_contactos')
      .select('id, nombre, apellido, cedula, company_id, activo')
      .eq('activo', true)
      .order('nombre', { ascending: true });
    if (error || !data) return [];
    return (data as any[]).map((r) => ({
      id: String(r.id),
      nombre: `${r.nombre ?? ''} ${r.apellido ?? ''}`.trim() || 'Contacto sin nombre',
      cedula: r.cedula ? String(r.cedula).trim() : null,
      companyId: r.company_id ? String(r.company_id) : null,
    }));
  } catch {
    return [];
  }
}
