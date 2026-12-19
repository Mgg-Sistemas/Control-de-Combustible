// Matriz de permisos por usuario y por módulo.
// Niveles: sin acceso (none) · lectura · escritura · full control.

export type PermLevel = 'none' | 'lectura' | 'escritura' | 'full';

/** Etiqueta visible de cada rol del sistema (la CLAVE interna no cambia: el rol
 *  sigue siendo 'supervisor' en la BD/lógica; el usuario ve "inspector"). */
export const ROLE_LABEL: Record<string, string> = {
  admin: 'admin', supervisor: 'inspector', analista: 'analista',
  operador: 'operador', conductor: 'conductor', cocina: 'cocina',
  coordinador_patio: 'coordinador de patio',
  coordinador_inspectores: 'coordinador de inspectores',
};
export const roleLabel = (r?: string | null) => (r ? (ROLE_LABEL[r] ?? r) : '');
/** Una línea por rol del sistema para que en Usuarios se entienda qué da cada uno. */
export const ROLE_DESC: Record<string, string> = {
  admin: 'Todo el sistema, sin restricciones.',
  supervisor: 'Vista de inspector: revisa sus máquinas, registra visitas, jornadas y paradas.',
  coordinador_inspectores: 'Lo mismo que un inspector, y además opera las máquinas de cualquier inspector (👥 Inspectores).',
  analista: 'Lo que le den los permisos por módulo.',
  operador: 'Lo que le den los permisos por módulo.',
  conductor: 'Panel de conductor (surtir, camiones, asistencia).',
  cocina: 'Módulo de comida.',
  coordinador_patio: 'Panel del coordinador de patio.',
};

export const LEVELS: { value: PermLevel; label: string; short: string }[] = [
  { value: 'none', label: 'Sin acceso', short: '—' },
  { value: 'lectura', label: 'Lectura', short: 'L' },
  { value: 'escritura', label: 'Escritura', short: 'E' },
  { value: 'full', label: 'Full control', short: 'F' },
];

/** Módulos de la app (clave usada en la BD + etiqueta visible). */
export const MODULES: { key: string; label: string }[] = [
  { key: 'tanques', label: 'Tanques' },
  { key: 'ingresos', label: 'Ingresos' },
  { key: 'consumos', label: 'Consumos' },
  { key: 'equipos', label: 'Catálogo (equipos)' },
  { key: 'control_maquinaria', label: 'Control Maquinaria' },
  { key: 'control_pagos', label: 'Control de Pagos' },
  { key: 'margen_ganancia', label: 'Margen de ganancia' },
  { key: 'mantenimiento', label: 'Mantenimiento maquinaria' },
  { key: 'servicio', label: 'Servicio de maquinaria (averías)' },
  { key: 'operadores', label: 'Operadores' },
  { key: 'supervision', label: 'Inspecciones (rondas)' },
  { key: 'coordinador_inspectores', label: 'Coordinador de inspectores' },
  { key: 'coordinacion_operadores', label: 'Coordinador de operadores (máquinas)' },
  { key: 'comida', label: 'Distribución de comida' },
  { key: 'empleados', label: 'Empleados (RRHH)' },
  { key: 'aliados', label: 'Aliados' },
  { key: 'nomina', label: 'Nómina' },
  { key: 'uniformes', label: 'Distribución de uniformes' },
  { key: 'asistencia', label: 'Control de asistencia' },
  { key: 'compras', label: 'Compras' },
  { key: 'compras_devolver_requerimiento', label: 'Compras · Devolver de Por Pagar a Requerimiento' },
  { key: 'inventario', label: 'Inventario / Almacén' },
  { key: 'autorizaciones', label: 'Autorizaciones' },
  { key: 'traslados', label: 'Traslados' },
  { key: 'acarreo', label: 'Acarreo / Transporte' },
  { key: 'mapa', label: 'Mapa' },
  { key: 'reportes', label: 'Reportes' },
  // 📁 24-nov-2026: bandeja de informes subidos desde la PC, DENTRO de Combustible.
  //    Nace cerrada: la abre el admin (por persona o ficha de rol) en Usuarios.
  { key: 'informes_archivos', label: 'Informes subidos (Combustible)' },
  // ⛏️ 02-oct-2026: quién ASIGNA frentes a la maquinaria (Reportes → ⛏️ Frentes).
  //    Verlos y sacar la hoja va con Reportes; asignar exige este permiso, porque
  //    Reportes está abierto para casi todos los roles y no sirve de candado.
  { key: 'frentes_maquinaria', label: 'Frentes de maquinaria (asignar)' },
  { key: 'asistencia_camiones', label: 'Asistencia de camiones' },
  { key: 'viajes_camiones', label: 'Registro de viajes (camiones)' },
  { key: 'usuarios', label: 'Usuarios' },
  { key: 'mangueras', label: 'Fabricación' },
  { key: 'fabricacion_planta', label: 'Fabricación · Kiosco de planta' },
  { key: 'lavado_maquinaria', label: 'Lavado de maquinaria' },
  { key: 'cuentas', label: 'Cuentas por pagar y cobrar' },
  { key: 'contactos', label: 'Contactos' },
  { key: 'ventas', label: 'Ventas' },
  { key: 'caja', label: 'Caja' },
  { key: 'solicitudes_material', label: 'Pedir Material / Repuestos' },
  { key: 'actas_recepcion', label: 'Actas de Recepción (ingreso maquinaria)' },
  { key: 'traslados_maquinaria', label: 'Traslados y Salidas de Maquinaria' },
  { key: 'inicio', label: 'Inicio (Panel Principal / KPIs)' },
  // 🏭 23-oct-2026: mini sistema AISLADO para operar un sitio (el primero es un
  //    CDT). Nace CERRADO (ver defaultLevel): lo abre el administrador por persona.
  { key: 'centro_operaciones', label: 'Centro de Operaciones' },
  // 📡 10-nov-2026: GPS de los vehículos (Detektor; 12-nov). Nace CERRADO (ver
  //    defaultLevel): muestra dónde está cada vehículo. lectura = ver y actualizar ubicaciones;
  //    escritura/full = además cargar, renovar, vincular o quitar enlaces.
  { key: 'gps', label: 'GPS de los vehículos (Detektor)' },
];

// ── FICHAS DE ROL (31-oct-2026) ─────────────────────────────────────────────
// El admin configura en Usuarios → 🎭 Roles, por ROL DEL SISTEMA, los accesos por
// defecto y la vista al entrar en teléfono (tabla role_templates). Orden, igual en
// la app y en la base (module_level / can_write_module):
//   persona (module_permissions) > rol personalizado > ficha del rol > fábrica.
// Los módulos de abajo NUNCA salen de la ficha: un clic los abriría a todo un rol.
export const MODULOS_SOLO_POR_PERSONA = ['control_pagos', 'margen_ganancia', 'usuarios', 'nomina', 'compras_devolver_requerimiento'];
/** Roles del sistema que tienen ficha (admin no: siempre tiene todo). */
export const ROLES_CON_FICHA = ['supervisor', 'coordinador_inspectores', 'analista', 'operador', 'conductor', 'cocina', 'coordinador_patio'] as const;
export type VistaTelefono = 'auto' | 'completa' | 'propia_sistema';
/** Roles cuya vista propia admite el botón SISTEMA (la vista de inspector). */
export const ROLES_CON_VISTA_SISTEMA = ['supervisor', 'coordinador_inspectores'];
export type FichaRol = { modules: Record<string, PermLevel>; vista_telefono: VistaTelefono };
const NIVELES_VALIDOS = ['none', 'lectura', 'escritura', 'full'];

export function fichaDesdeFila(row: any): FichaRol {
  const modules: Record<string, PermLevel> = {};
  const src = row?.modules && typeof row.modules === 'object' ? row.modules : {};
  Object.keys(src).forEach((k) => { if (NIVELES_VALIDOS.includes(src[k])) modules[k] = src[k] as PermLevel; });
  const v = row?.vista_telefono;
  return { modules, vista_telefono: v === 'completa' || v === 'propia_sistema' ? v : 'auto' };
}

/** Nivel que da la ficha del rol para un módulo, o undefined si no dice nada. */
export function nivelDeFicha(ficha: FichaRol | null | undefined, moduleKey: string): PermLevel | undefined {
  if (!ficha || MODULOS_SOLO_POR_PERSONA.includes(moduleKey)) return undefined;
  return ficha.modules[moduleKey];
}

/** Nivel por defecto para un usuario no-admin sin fila explícita.
 *  Control de Pagos y Usuarios quedan restringidos; el resto abierto (compat.). */
export function defaultLevel(moduleKey: string): PermLevel {
  if (moduleKey === 'control_pagos' || moduleKey === 'margen_ganancia' || moduleKey === 'usuarios' || moduleKey === 'empleados' || moduleKey === 'aliados' || moduleKey === 'nomina' || moduleKey === 'uniformes' || moduleKey === 'compras' || moduleKey === 'inventario' || moduleKey === 'supervision' || moduleKey === 'comida' || moduleKey === 'asistencia' || moduleKey === 'asistencia_camiones' || moduleKey === 'viajes_camiones' || moduleKey === 'coordinador_inspectores' || moduleKey === 'coordinacion_operadores' || moduleKey === 'mangueras' || moduleKey === 'fabricacion_planta' || moduleKey === 'acarreo' || moduleKey === 'geodesta' || moduleKey === 'lavado_maquinaria' || moduleKey === 'cuentas' || moduleKey === 'ventas' || moduleKey === 'contactos' || moduleKey === 'caja' || moduleKey === 'cobro_viajes' || moduleKey === 'horometros' || moduleKey === 'frentes_maquinaria' || moduleKey === 'actas_recepcion' || moduleKey === 'traslados_maquinaria' || moduleKey === 'centro_operaciones' || moduleKey === 'gps') return 'none';
  if (moduleKey === 'informes_archivos' || moduleKey === 'compras_devolver_requerimiento') return 'none';
  // ⭐ 'cobro_viajes' y 'horometros' (14-sep-2026) todavía no existen como módulos: están
  //    acá ANTES de crearlos para que nazcan CERRADOS. Un módulo nuevo sin fila en
  //    module_permissions cae en el 'escritura' de abajo, abierto para cualquier usuario.
  return 'escritura';
}

/** Módulos que NACEN heredando el permiso de otro (hijo → padre).
 *
 *  'servicio' salió de partir en dos el módulo 'mantenimiento': lo preventivo
 *  (horómetros) se quedó en Mantenimiento y lo correctivo (averías, taller,
 *  reporte) pasó a Servicio. Mientras un admin no le ponga un nivel propio,
 *  cada usuario ve Servicio con el MISMO nivel que ya tenía en Mantenimiento.
 *
 *  Sin esta herencia la división cambiaría accesos sola, en las dos direcciones:
 *  quien tenía Mantenimiento en "Sin acceso" vería Servicio abierto (porque
 *  `defaultLevel` devuelve 'escritura' para todo lo que no esté en su lista
 *  negra), y quien lo tenía por rol dinámico perdería las averías de un día
 *  para otro (su `app_roles.modules` no trae la clave nueva). */
export const MODULE_HEREDA_DE: Record<string, string> = { servicio: 'mantenimiento' };

const ORDER: PermLevel[] = ['none', 'lectura', 'escritura', 'full'];
/** ¿el nivel `have` cubre al menos `need`? */
export function levelMeets(have: PermLevel, need: PermLevel): boolean {
  return ORDER.indexOf(have) >= ORDER.indexOf(need);
}
/** Devuelve el MAYOR de dos niveles (para combinar rol + permisos por módulo). */
export function maxLevel(a: PermLevel, b: PermLevel): PermLevel {
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b;
}
