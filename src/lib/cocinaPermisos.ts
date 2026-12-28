// ============================================================================
// 🍳📦 ACCESO PUNTUAL A «SOLICITUD DE MATERIAL Y REPUESTOS» PARA ROL COCINA
//
// Regla de seguridad (28-dic-2026):
//   · Por defecto, los usuarios con rol `cocina` siguen entrando directo a
//     Cocina / Distribución de comida SIN ver Solicitudes ni otros módulos
//     (aunque `defaultLevel('solicitudes_material')` sea 'escritura' para el
//     resto del sistema).
//   · Si un administrador le otorga explícitamente el permiso del módulo
//     `solicitudes_material` («Pedir Material / Repuestos») en `Usuarios`
//     (nivel lectura, escritura o full) —o en su rol personalizado / ficha—,
//     ese usuario puntual de cocina puede alternar entre Cocina / Distribución
//     de comida y Solicitud de material y repuestos, sin cambiarle el rol ni
//     abrirle Compras, Inventario, Reportes ni Administración.
// ============================================================================
import { PermLevel, nivelDeFicha, type FichaRol } from './permissions';
import type { AppRole, UserRole } from '../types/database';

export const MODULO_SOLICITUD_MATERIAL = 'solicitudes_material';

export type ContextoCocinaPermiso = {
  role: UserRole | null | undefined;
  appRole?: Pick<AppRole, 'modules'> | null;
  explicit?: PermLevel | undefined;
  roleTemplate?: FichaRol | null;
};

/**
 * Resuelve el nivel de `solicitudes_material` cuando el usuario tiene rol `cocina`.
 * Devuelve `null` si el usuario NO es `cocina` (para dejar correr la lógica normal sin cambios).
 */
export function nivelSolicitudesMaterialParaCocina(ctx: ContextoCocinaPermiso): PermLevel | null {
  if (ctx.role !== 'cocina') return null;
  if (ctx.explicit !== undefined) return ctx.explicit;
  if (ctx.appRole) {
    return (ctx.appRole.modules?.[MODULO_SOLICITUD_MATERIAL] as PermLevel) ?? 'none';
  }
  const deFicha = nivelDeFicha(ctx.roleTemplate, MODULO_SOLICITUD_MATERIAL);
  if (deFicha !== undefined) return deFicha;
  // Cerrado por defecto para el rol cocina: solo se habilita si un admin lo concede.
  return 'none';
}

/** ¿Este usuario con rol `cocina` tiene habilitado el acceso puntual a Solicitud de Material / Repuestos? */
export function cocinaPuedeVerSolicitudesMaterial(ctx: ContextoCocinaPermiso): boolean {
  const lvl = nivelSolicitudesMaterialParaCocina(ctx);
  return lvl !== null && lvl !== 'none';
}

/**
 * Nivel por defecto a mostrar en la matriz de Usuarios para un módulo dado.
 * Para rol base `cocina`, `solicitudes_material` nace en `'none'` (Sin acceso)
 * para que el admin vea la realidad y pueda activarlo puntualmente a quien lo necesite.
 */
export function defaultLevelParaRolEnUsuarios(
  role: UserRole | null | undefined,
  moduleKey: string,
  fallbackDefault: PermLevel,
): PermLevel {
  if (role === 'cocina' && moduleKey === MODULO_SOLICITUD_MATERIAL) return 'none';
  return fallbackDefault;
}
