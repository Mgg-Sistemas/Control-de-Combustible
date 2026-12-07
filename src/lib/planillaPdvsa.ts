// PLANILLA OFICIAL PDVSA — VOLUMEN DE COMBUSTIBLES DESPACHADOS A ENTES PÚBLICOS DEL ESTADO (07-dic-2026).
// Lógica pura (sin React ni Supabase) para pruebas directas en Node.
//
// Regla de separación por chofer de camión de combustible (confirmada por el cliente):
//   1) Por TANQUE responsable (`tank.responsable` o `tank.chofer`: ej. ROBINSSON ROA / WILDEIBER ROA).
//   2) Con RESPALDO en el usuario que registró el despacho (`created_by` → `profiles.full_name`)
//      si el tanque no tiene responsable configurado.

export const FILAS_POR_HOJA_PDVSA = 15;

export type EncabezadoPlanillaPdvsa = {
  estacionServicio: string;
  codigoSap: string;
  direccion: string;
  estado: string;
  fecha: string; // DD/MM/AAAA o texto de rango
  representanteNombre: string;
  representanteCi: string;
};

export const ENCABEZADO_PDVSA_BASE: Omit<EncabezadoPlanillaPdvsa, 'fecha' | 'representanteNombre' | 'representanteCi'> = {
  estacionServicio: 'Centro de Distribución El Playón',
  codigoSap: '',
  direccion: 'Sector Este, Vía Caraballeda',
  estado: 'La Guaira',
};

export type EmpresaPdvsa = {
  id: string;
  name: string;
  rif?: string | null;
};

export type EmpleadoPdvsa = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  cedula?: string | null;
};

export type PerfilPdvsa = {
  id: string;
  full_name?: string | null;
  role?: string | null;
};

export type TanquePdvsa = {
  id: string;
  name?: string | null;
  fuel?: string | null;
  responsable?: string | null;
  chofer?: string | null;
  active?: boolean | null;
};

export type DespachoPlanillaFuente = {
  id: string;
  dispatch_date: string;
  created_at?: string | null;
  created_by?: string | null;
  tank_id?: string | null;
  asset_kind?: string | null;
  liters?: number | string | null;
  driver_operator?: string | null;
  note?: string | null;
  sin_descuento?: boolean | null;
  // Máquinas de apoyo (columnas opcionales en dispatches)
  apoyo_nombre?: string | null;
  apoyo_placa?: string | null;
  apoyo_empresa?: string | null;
  tank?: TanquePdvsa | null;
  machine?: {
    code?: string | null;
    plate?: string | null;
    tipo?: string | null;
    clasificacion?: string | null;
    machinery_type?: string | null;
    company_id?: string | null;
    operator_id?: string | null;
  } | null;
  vehicle?: {
    plate?: string | null;
    name?: string | null;
    brand?: string | null;
    model?: string | null;
    vehicle_type?: string | null;
    clasificacion?: string | null;
    company_id?: string | null;
    encargado?: string | null;
  } | null;
};

export type FilaPlanillaPdvsa = {
  id: string;
  numero: number;
  entePublico: string;
  rifInstitucional: string;
  tipoVehiculo: string;
  placa: string;
  gasolina: number;
  diesel: number;
  nombreChofer: string;
  ciChofer: string;
};

export type OverrideFilaPdvsa = Partial<Pick<
  FilaPlanillaPdvsa,
  'entePublico' | 'rifInstitucional' | 'tipoVehiculo' | 'placa' | 'nombreChofer' | 'ciChofer'
>>;

export type ChoferSurtidoOption = {
  clave: string;
  nombre: string;
  ci: string;
  tankNombres: string[];
  conteo: number;
  gasolina: number;
  diesel: number;
};

const MARCADOR_AJUSTE = '[AJUSTE_TANQUE]';

const limpio = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim();

const num = (v: unknown): number => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

const redondear = (n: number): number => Math.round(n * 100) / 100;

/** Normaliza texto para comparar sin tildes ni mayúsculas. */
export function normalizarTextoPdvsa(v: unknown): string {
  return limpio(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

/** Excluye ajustes manuales de tanque y registros sin litros positivos. */
export function esDespachoValidoPlanilla(d: DespachoPlanillaFuente | null | undefined): boolean {
  if (!d) return false;
  if (d.sin_descuento) return false;
  const note = limpio(d.note);
  const drv = limpio(d.driver_operator);
  if (note.includes(MARCADOR_AJUSTE) || drv.includes(MARCADOR_AJUSTE)) return false;
  if (/^ajuste\s+(manual|de\s+tanque)/i.test(drv)) return false;
  return num(d.liters) > 0;
}

/** Determina si el combustible del tanque es gasolina o diésel. */
export function esCombustibleGasolina(fuel: unknown): boolean {
  return normalizarTextoPdvsa(fuel).includes('GASOLINA');
}

/**
 * Identifica a qué chofer de camión de combustible pertenece un despacho:
 *   1) Responsable o chofer del tanque (`tank.responsable` || `tank.chofer`).
 *   2) Respaldo: nombre del usuario que registró el despacho (`created_by` → `profiles.full_name`).
 *   3) Último recurso: nombre del tanque o «SIN RESPONSABLE».
 */
export function resolverChoferSurtido(
  d: DespachoPlanillaFuente,
  perfilesPorId?: Map<string, PerfilPdvsa> | null,
): { clave: string; nombre: string } {
  const deTanque = limpio(d.tank?.responsable) || limpio(d.tank?.chofer);
  if (deTanque) {
    return { clave: normalizarTextoPdvsa(deTanque), nombre: deTanque };
  }
  const uid = limpio(d.created_by);
  const deUsuario = uid ? limpio(perfilesPorId?.get(uid)?.full_name) : '';
  if (deUsuario) {
    return { clave: normalizarTextoPdvsa(deUsuario), nombre: deUsuario };
  }
  const deTankName = limpio(d.tank?.name) || 'SIN RESPONSABLE';
  return { clave: normalizarTextoPdvsa(deTankName), nombre: deTankName };
}

/** Busca la cédula de una persona en el catálogo de empleados por coincidencia de nombre. */
export function buscarCedulaPorNombre(
  nombre: unknown,
  empleados: readonly EmpleadoPdvsa[] | null | undefined,
): string {
  const objetivo = normalizarTextoPdvsa(nombre);
  if (!objetivo || !empleados?.length) return '';
  const tokensObj = objetivo.split(' ').filter((t) => t.length >= 2);
  let mejorParcial = '';
  for (const e of empleados) {
    const ci = limpio(e.cedula);
    if (!ci) continue;
    const completo = normalizarTextoPdvsa(`${e.first_name ?? ''} ${e.last_name ?? ''}`);
    if (!completo) continue;
    if (completo === objetivo) return ci;
    // Coincidencia si todos los tokens del objetivo aparecen en el nombre del empleado (ej. "ROBINSON ROA" vs "ROBINSSON ROA")
    if (!mejorParcial && tokensObj.length >= 2 && tokensObj.every((t) => completo.includes(t))) {
      mejorParcial = ci;
    }
  }
  if (mejorParcial) return mejorParcial;
  // Tolerancia a letras dobles comunes (ej. Robinson / Robinsson)
  const colapsar = (s: string) => s.replace(/(.)\1+/g, '$1');
  const objCol = colapsar(objetivo);
  for (const e of empleados) {
    const ci = limpio(e.cedula);
    if (!ci) continue;
    const completo = normalizarTextoPdvsa(`${e.first_name ?? ''} ${e.last_name ?? ''}`);
    if (completo && colapsar(completo) === objCol) return ci;
  }
  return '';
}

/** Lista los choferes/responsables disponibles para emitir planillas separadas. */
export function extraerOpcionesChoferes(
  despachos: readonly DespachoPlanillaFuente[] | null | undefined,
  tanques: readonly TanquePdvsa[] | null | undefined,
  perfilesPorId?: Map<string, PerfilPdvsa> | null,
  empleados?: readonly EmpleadoPdvsa[] | null,
): ChoferSurtidoOption[] {
  const mapa = new Map<string, ChoferSurtidoOption & { _tanks: Set<string> }>();
  const asegurar = (clave: string, nombre: string) => {
    let cur = mapa.get(clave);
    if (!cur) {
      cur = {
        clave,
        nombre,
        ci: buscarCedulaPorNombre(nombre, empleados),
        tankNombres: [],
        conteo: 0,
        gasolina: 0,
        diesel: 0,
        _tanks: new Set<string>(),
      };
      mapa.set(clave, cur);
    }
    return cur;
  };

  // Primero sembramos los responsables de los tanques activos (así Robinson y Wildeiber aparecen aunque tengan 0 hoy)
  for (const t of tanques ?? []) {
    if (!t || t.active === false) continue;
    const resp = limpio(t.responsable) || limpio(t.chofer);
    if (!resp) continue;
    const cur = asegurar(normalizarTextoPdvsa(resp), resp);
    if (limpio(t.name)) cur._tanks.add(limpio(t.name));
  }

  for (const d of despachos ?? []) {
    if (!esDespachoValidoPlanilla(d)) continue;
    const { clave, nombre } = resolverChoferSurtido(d, perfilesPorId);
    const cur = asegurar(clave, nombre);
    if (limpio(d.tank?.name)) cur._tanks.add(limpio(d.tank?.name));
    cur.conteo++;
    const lit = redondear(num(d.liters));
    if (esCombustibleGasolina(d.tank?.fuel)) cur.gasolina = redondear(cur.gasolina + lit);
    else cur.diesel = redondear(cur.diesel + lit);
  }

  return Array.from(mapa.values())
    .map(({ _tanks, ...rest }) => ({ ...rest, tankNombres: Array.from(_tanks) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Construye las filas de la planilla PDVSA para un chofer específico y calcula totales. */
export function construirFilasPlanillaPdvsa(
  despachos: readonly DespachoPlanillaFuente[] | null | undefined,
  opts: {
    choferClave: string;
    empresasPorId?: Map<string, EmpresaPdvsa> | null;
    perfilesPorId?: Map<string, PerfilPdvsa> | null;
    empleados?: readonly EmpleadoPdvsa[] | null;
    overrides?: Record<string, OverrideFilaPdvsa> | null;
  },
): { filas: FilaPlanillaPdvsa[]; totalGasolina: number; totalDiesel: number } {
  const claveObj = normalizarTextoPdvsa(opts.choferClave);
  const validos = (despachos ?? [])
    .filter((d) => esDespachoValidoPlanilla(d))
    .filter((d) => resolverChoferSurtido(d, opts.perfilesPorId).clave === claveObj)
    .sort((a, b) => String(a.dispatch_date ?? '').localeCompare(String(b.dispatch_date ?? ''))
      || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')));

  let totalGasolina = 0;
  let totalDiesel = 0;

  const filas: FilaPlanillaPdvsa[] = validos.map((d, idx) => {
    const compId = limpio(d.machine?.company_id) || limpio(d.vehicle?.company_id);
    const empresa = compId ? opts.empresasPorId?.get(compId) : undefined;
    const enteBase = limpio(empresa?.name) || limpio(d.apoyo_empresa) || '';
    const rifBase = limpio(empresa?.rif) || '';

    let tipoBase = '';
    let placaBase = '';
    if (d.machine) {
      tipoBase = limpio(d.machine.clasificacion) || limpio(d.machine.machinery_type) || limpio(d.machine.tipo) || limpio(d.machine.code);
      placaBase = limpio(d.machine.plate) || limpio(d.machine.code);
    } else if (d.vehicle) {
      tipoBase = limpio(d.vehicle.clasificacion) || limpio(d.vehicle.vehicle_type) || limpio(`${d.vehicle.brand ?? ''} ${d.vehicle.model ?? ''}`) || limpio(d.vehicle.name);
      placaBase = limpio(d.vehicle.plate);
    } else if (d.apoyo_nombre) {
      tipoBase = limpio(d.apoyo_nombre);
      placaBase = limpio(d.apoyo_placa);
    }

    const lit = redondear(num(d.liters));
    const gasolina = esCombustibleGasolina(d.tank?.fuel) ? lit : 0;
    const diesel = esCombustibleGasolina(d.tank?.fuel) ? 0 : lit;
    totalGasolina = redondear(totalGasolina + gasolina);
    totalDiesel = redondear(totalDiesel + diesel);

    const choferBase = limpio(d.driver_operator) || limpio(d.vehicle?.encargado) || '';
    const ciBase = buscarCedulaPorNombre(choferBase, opts.empleados);

    const ov = opts.overrides?.[d.id];
    return {
      id: d.id,
      numero: idx + 1,
      entePublico: ov?.entePublico !== undefined ? ov.entePublico : enteBase,
      rifInstitucional: ov?.rifInstitucional !== undefined ? ov.rifInstitucional : rifBase,
      tipoVehiculo: ov?.tipoVehiculo !== undefined ? ov.tipoVehiculo : tipoBase,
      placa: ov?.placa !== undefined ? ov.placa : placaBase,
      gasolina,
      diesel,
      nombreChofer: ov?.nombreChofer !== undefined ? ov.nombreChofer : choferBase,
      ciChofer: ov?.ciChofer !== undefined ? ov.ciChofer : ciBase,
    };
  });

  return { filas, totalGasolina, totalDiesel };
}

/**
 * Divide las filas en hojas de 15 filas (formato oficial PDVSA).
 * Siempre devuelve al menos 1 hoja con 15 renglones numerados (los sobrantes en blanco para firma).
 */
export function paginarFilasPlanilla(
  filas: readonly FilaPlanillaPdvsa[],
  porHoja = FILAS_POR_HOJA_PDVSA,
): { numero: number; fila: FilaPlanillaPdvsa | null }[][] {
  const n = Math.max(1, porHoja);
  const totalHojas = Math.max(1, Math.ceil(filas.length / n));
  const hojas: { numero: number; fila: FilaPlanillaPdvsa | null }[][] = [];
  for (let h = 0; h < totalHojas; h++) {
    const bloque: { numero: number; fila: FilaPlanillaPdvsa | null }[] = [];
    for (let i = 0; i < n; i++) {
      const idx = h * n + i;
      bloque.push({ numero: idx + 1, fila: filas[idx] ?? null });
    }
    hojas.push(bloque);
  }
  return hojas;
}

export function formatearFechaDmyPdvsa(iso: string): string {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso ?? '');
}
