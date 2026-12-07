/**
 * Lógica pura de Roles de Compras (Jefa, Analistas, Motorizados),
 * Tiempos de Entrega / Urgencia Real, Justificación ampliada y Destino
 * para el flujo de Solicitudes y Compras (SOS La Guaira).
 */

import { norm } from './text';

export type RolComprasPersona = {
  id: string | null;
  nombre: string;
  puesto: 'jefa_compras' | 'analista_compras' | 'motorizado';
  etiqueta: string;
};

export const JEFA_COMPRAS_NOMBRE = 'Diana';
export const ANALISTAS_COMPRAS_BASE = ['Diana', 'Gabriela', 'Eliezer'] as const;
export const MOTORIZADOS_COMPRAS_BASE = ['Gregory', 'Daniel'] as const;

export function esJefaComprasNombre(nombre?: string | null): boolean {
  return !!nombre && norm(nombre).includes(norm(JEFA_COMPRAS_NOMBRE));
}

export type PerfilBasicoCompras = {
  id?: string | null;
  full_name?: string | null;
  role?: string | null;
  app_role?: { name?: string | null } | null;
};

/**
 * Construye la lista de responsables de Compras (Jefa Diana + Analistas Gabriela, Eliezer
 * + cualquier otro usuario de BD con rol/cargo de compras, dejando capacidad para sumar más).
 */
export function construirListaAnalistasCompras(
  perfiles: PerfilBasicoCompras[] | null | undefined,
  extrasPersonalizados?: string[],
): RolComprasPersona[] {
  const mapa = new Map<string, RolComprasPersona>();

  const buscarPerfil = (nombreBase: string) =>
    (perfiles ?? []).find((p) => {
      const fn = norm(p?.full_name ?? '');
      return fn && (fn === norm(nombreBase) || fn.split(' ')[0] === norm(nombreBase) || fn.includes(norm(nombreBase)));
    });

  // 1. Jefa de Compras (Diana) + Analistas base (Gabriela, Eliezer)
  for (const nom of ANALISTAS_COMPRAS_BASE) {
    const perf = buscarPerfil(nom);
    const nombreReal = String(perf?.full_name ?? '').trim() || nom;
    const esJefa = norm(nom) === norm(JEFA_COMPRAS_NOMBRE);
    mapa.set(norm(nom), {
      id: perf?.id ? String(perf.id) : null,
      nombre: nombreReal,
      puesto: esJefa ? 'jefa_compras' : 'analista_compras',
      etiqueta: esJefa ? `👑 ${nombreReal} (Jefa de Compras)` : `🛒 ${nombreReal} (Analista)`,
    });
  }

  // 2. Otros usuarios en BD con rol de compras (capacidad para sumar analistas adicionales)
  for (const p of perfiles ?? []) {
    const fn = String(p?.full_name ?? '').trim();
    if (!fn) continue;
    const rolTxt = `${p?.role ?? ''} ${p?.app_role?.name ?? ''}`;
    if (!/compra|analista.*compra|jefa.*compra/i.test(rolTxt)) continue;
    const kBase = norm(fn.split(' ')[0]);
    if (mapa.has(norm(fn)) || mapa.has(kBase)) continue;
    mapa.set(norm(fn), {
      id: p?.id ? String(p.id) : null,
      nombre: fn,
      puesto: 'analista_compras',
      etiqueta: `🛒 ${fn} (Analista)`,
    });
  }

  // 3. Extras escritos/agregados manualmente
  for (const ext of extrasPersonalizados ?? []) {
    const limpio = String(ext ?? '').trim();
    if (!limpio) continue;
    const k = norm(limpio);
    if (mapa.has(k)) continue;
    mapa.set(k, {
      id: null,
      nombre: limpio,
      puesto: 'analista_compras',
      etiqueta: `🛒 ${limpio} (Analista)`,
    });
  }

  return Array.from(mapa.values());
}

/**
 * Construye la lista de Motorizados de Compras garantizando que aparezcan Gregory y Daniel
 * (con su user id real si existe en `profiles`), además de otros usuarios con rol motorizado/almacén.
 */
export function construirListaMotorizadosCompras(
  perfiles: PerfilBasicoCompras[] | null | undefined,
): { id: string | null; name: string }[] {
  const mapa = new Map<string, { id: string | null; name: string }>();

  const buscarPerfil = (nombreBase: string) =>
    (perfiles ?? []).find((p) => {
      const fn = norm(p?.full_name ?? '');
      return fn && (fn === norm(nombreBase) || fn.split(' ')[0] === norm(nombreBase) || fn.includes(norm(nombreBase)));
    });

  // Garantizar Gregory y Daniel siempre seleccionables
  for (const nom of MOTORIZADOS_COMPRAS_BASE) {
    const perf = buscarPerfil(nom);
    const nombreReal = String(perf?.full_name ?? '').trim() || nom;
    mapa.set(norm(nom), {
      id: perf?.id ? String(perf.id) : null,
      name: nombreReal,
    });
  }

  // Sumar usuarios de BD con rol motorizado / almacén
  for (const p of perfiles ?? []) {
    const fn = String(p?.full_name ?? '').trim();
    if (!fn) continue;
    const rolTxt = `${p?.role ?? ''} ${p?.app_role?.name ?? ''}`;
    if (!/motoriz|almacen|despach|mensajer/i.test(rolTxt)) continue;
    const kFull = norm(fn);
    const kFirst = norm(fn.split(' ')[0]);
    if (mapa.has(kFull) || mapa.has(kFirst)) continue;
    mapa.set(kFull, {
      id: p?.id ? String(p.id) : null,
      name: fn,
    });
  }

  return Array.from(mapa.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

// ── Tiempos de entrega y urgencia real ──────────────────────────────────────

export type TiempoEntregaKey = 'inmediato' | '2h' | '24h' | '2d' | 'stock';

export type OpcionTiempoEntrega = {
  key: TiempoEntregaKey;
  label: string;
  corto: string;
  prioridadSugerida: 'alta' | 'media' | 'baja';
  bg: string;
  border: string;
  text: string;
};

export const TIEMPOS_ENTREGA_SOLICITUD: readonly OpcionTiempoEntrega[] = [
  {
    key: 'inmediato',
    label: '🔥 Inmediato / Para ya',
    corto: 'Para ya',
    prioridadSugerida: 'alta',
    bg: '#FEE2E2',
    border: '#EF4444',
    text: '#991B1B',
  },
  {
    key: '2h',
    label: '⏱️ En 2 horas',
    corto: 'En 2 horas',
    prioridadSugerida: 'alta',
    bg: '#FFEDD5',
    border: '#F97316',
    text: '#9A3412',
  },
  {
    key: '24h',
    label: '🕐 En 24 horas (1 día)',
    corto: '24 horas',
    prioridadSugerida: 'media',
    bg: '#FEF3C7',
    border: '#F59E0B',
    text: '#92400E',
  },
  {
    key: '2d',
    label: '📅 En 2 días',
    corto: 'En 2 días',
    prioridadSugerida: 'media',
    bg: '#DBEAFE',
    border: '#3B82F6',
    text: '#1E40AF',
  },
  {
    key: 'stock',
    label: '📦 Para mantener en stock',
    corto: 'Para stock',
    prioridadSugerida: 'baja',
    bg: '#DCFCE7',
    border: '#22C55E',
    text: '#166534',
  },
];

export function infoTiempoEntrega(key?: string | null): OpcionTiempoEntrega | null {
  if (!key) return null;
  const k = norm(key);
  return (
    TIEMPOS_ENTREGA_SOLICITUD.find(
      (o) => o.key === k || norm(o.corto) === k || norm(o.label).includes(k),
    ) ?? null
  );
}

const RE_TIEMPO = /\[TIEMPO_ENTREGA:\s*([^\]]+)\]/gi;
const RE_DESTINO = /\[DESTINO_DETALLE:\s*([^\]]+)\]/gi;
const RE_RESP_COMPRAS = /\[COMPRAS_RESPONSABLE:\s*([^\]]+)\]/gi;

const limpiarCampo = (v?: string | null) =>
  String(v ?? '')
    .replace(/[\[\]|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function inyectarTiempoEntrega(
  texto: string | null | undefined,
  tiempo: TiempoEntregaKey | string | null | undefined,
): string | null {
  const base = String(texto ?? '').replace(RE_TIEMPO, '').replace(/\n{3,}/g, '\n\n').trim();
  const inf = infoTiempoEntrega(tiempo);
  const val = inf ? `${inf.key}|${inf.label}` : limpiarCampo(tiempo);
  if (!val) return base || null;
  const tag = `[TIEMPO_ENTREGA: ${val}]`;
  return base ? `${base}\n${tag}` : tag;
}

export function extraerTiempoEntrega(texto: string | null | undefined): OpcionTiempoEntrega | null {
  if (!texto) return null;
  RE_TIEMPO.lastIndex = 0;
  let last: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = RE_TIEMPO.exec(texto)) !== null) last = m;
  if (!last) return null;
  const raw = last[1].split('|')[0].trim();
  return infoTiempoEntrega(raw);
}

export type DestinoCompraDetalle = {
  empresaId?: string | null;
  empresaNombre?: string | null;
  departamento?: string | null;
  paraQuien?: string | null;
  equipoTexto?: string | null;
};

export function inyectarDestinoCompra(
  texto: string | null | undefined,
  destino: DestinoCompraDetalle | null,
): string | null {
  const base = String(texto ?? '').replace(RE_DESTINO, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!destino) return base || null;
  const partes = [
    destino.empresaNombre ? `Empresa: ${limpiarCampo(destino.empresaNombre)}` : '',
    destino.empresaId ? `EmpresaId: ${limpiarCampo(destino.empresaId)}` : '',
    destino.departamento ? `Depto: ${limpiarCampo(destino.departamento)}` : '',
    destino.paraQuien ? `Para: ${limpiarCampo(destino.paraQuien)}` : '',
    destino.equipoTexto ? `Equipo: ${limpiarCampo(destino.equipoTexto)}` : '',
  ].filter(Boolean);
  if (partes.length === 0) return base || null;
  const tag = `[DESTINO_DETALLE: ${partes.join(' | ')}]`;
  return base ? `${base}\n${tag}` : tag;
}

export function extraerDestinoCompra(texto: string | null | undefined): DestinoCompraDetalle | null {
  if (!texto) return null;
  RE_DESTINO.lastIndex = 0;
  let last: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = RE_DESTINO.exec(texto)) !== null) last = m;
  if (!last) return null;
  const map: Record<string, string> = {};
  for (const p of last[1].split('|')) {
    const idx = p.indexOf(':');
    if (idx <= 0) continue;
    map[p.slice(0, idx).trim().toLowerCase()] = p.slice(idx + 1).trim();
  }
  if (!map.empresa && !map.depto && !map.para && !map.equipo) return null;
  return {
    empresaId: map.empresaid || null,
    empresaNombre: map.empresa || null,
    departamento: map.depto || null,
    paraQuien: map.para || null,
    equipoTexto: map.equipo || null,
  };
}

export function inyectarResponsableCompras(
  texto: string | null | undefined,
  nombre: string | null | undefined,
): string | null {
  const base = String(texto ?? '').replace(RE_RESP_COMPRAS, '').replace(/\n{3,}/g, '\n\n').trim();
  const nom = limpiarCampo(nombre);
  if (!nom) return base || null;
  const tag = `[COMPRAS_RESPONSABLE: ${nom}]`;
  return base ? `${base}\n${tag}` : tag;
}

export function extraerResponsableCompras(texto: string | null | undefined): string | null {
  if (!texto) return null;
  RE_RESP_COMPRAS.lastIndex = 0;
  let last: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  while ((m = RE_RESP_COMPRAS.exec(texto)) !== null) last = m;
  return last ? last[1].trim() || null : null;
}

export function limpiarMarcadoresComprasRolesYTiempo(texto: string | null | undefined): string {
  if (!texto) return '';
  return String(texto)
    .replace(RE_TIEMPO, '')
    .replace(RE_DESTINO, '')
    .replace(RE_RESP_COMPRAS, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
