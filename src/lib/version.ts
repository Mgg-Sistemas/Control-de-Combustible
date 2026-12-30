import { Platform } from 'react-native';

/**
 * Identificador de la versión con la que se COMPILÓ este bundle. Lo inyecta el
 * robot de despliegue (deploy-web.yml) como EXPO_PUBLIC_BUILD_ID = git short SHA.
 * En desarrollo (expo start) no está definido → 'dev' (no se chequean updates).
 */
export const BUILD_ID: string = process.env.EXPO_PUBLIC_BUILD_ID || 'dev';

// Metadatos del último commit real (inyectados en el build por CI / deploy.mjs).
// Acceso LITERAL a process.env.EXPO_PUBLIC_* para que Expo/Metro los hornee en el bundle.
export const COMMIT_HASH: string = String(process.env.EXPO_PUBLIC_COMMIT_HASH || '').trim();
export const COMMIT_AUTHOR: string = String(process.env.EXPO_PUBLIC_COMMIT_AUTHOR || '').trim();
export const COMMIT_TITLE: string = String(process.env.EXPO_PUBLIC_COMMIT_TITLE || '').trim();
export const COMMIT_DATE: string = String(process.env.EXPO_PUBLIC_COMMIT_DATE || '').trim();

export type LiveVersionInfo = {
  hash: string;
  autor: string;
  titulo: string;
  fechaIso: string;
  fechaFmt: string;
};

/**
 * Formatea una fecha ISO en hora de Caracas como `DD-MM-AAAA HH:mm` (24 h),
 * idéntico al banner «🚀 Versión en vivo» de Golden Touch / Mineral.
 * Nunca lanza excepciones: ante fecha vacía o inválida devuelve `''`.
 */
export function formatearFechaVersionCaracas(iso: string): string {
  const raw = String(iso ?? '').trim();
  if (!raw) return '';
  try {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Caracas',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(d)
      .reduce<Record<string, string>>((acc, p) => {
        if (p.type !== 'literal') acc[p.type] = p.value;
        return acc;
      }, {});
    const hh = parts.hour === '24' ? '00' : (parts.hour ?? '00');
    if (!parts.day || !parts.month || !parts.year || !parts.minute) return '';
    return `${parts.day}-${parts.month}-${parts.year} ${hh}:${parts.minute}`;
  } catch {
    return '';
  }
}

/**
 * Devuelve la información de la versión desplegada en vivo (hash corto, autor,
 * título del último cambio real y fecha/hora en Caracas), o `null` en desarrollo
 * si no hay hash ni título.
 */
export function obtenerVersionEnVivo(overrides?: {
  buildId?: string;
  hash?: string;
  autor?: string;
  titulo?: string;
  fechaIso?: string;
}): LiveVersionInfo | null {
  const rawBuild = String(overrides?.buildId ?? BUILD_ID ?? '').trim();
  let hash = String(overrides?.hash ?? COMMIT_HASH ?? '').trim().slice(0, 12);
  if (!hash && rawBuild && rawBuild !== 'dev') {
    hash = rawBuild.slice(0, 8);
  }
  const autor = String(overrides?.autor ?? COMMIT_AUTHOR ?? '').trim();
  const titulo = String(overrides?.titulo ?? COMMIT_TITLE ?? '').trim();
  const fechaIso = String(overrides?.fechaIso ?? COMMIT_DATE ?? '').trim();
  if (!hash && !titulo) return null;
  return {
    hash,
    autor,
    titulo,
    fechaIso,
    fechaFmt: formatearFechaVersionCaracas(fechaIso),
  };
}

/** Nombre del bundle JS que está CARGADO ahora mismo (index-<hash>.js) — cambia en
 *  cada build. Se lee de los <script> del documento. Sirve de huella de la versión. */
function currentBundle(): string | null {
  try {
    const scripts = Array.from(document.querySelectorAll('script[src]')) as HTMLScriptElement[];
    for (const s of scripts) {
      const m = s.src.match(/index-[a-f0-9]+\.js/);
      if (m) return m[0];
    }
  } catch {}
  return null;
}

/** Clave del "objetivo" de actualización (el bundle nuevo que detectamos) y del
 *  "intento" (el objetivo al que ya recargamos). Sirven de guarda anti-lazo: si ya
 *  intentamos llegar a un bundle y seguimos sin estar en él (host sirviendo un index
 *  inconsistente), NO seguimos mostrando el aviso — evita que "no se quite". */
export const UPD_TARGET_KEY = 'sos_upd_target';
export const UPD_ATTEMPT_KEY = 'sos_upd_attempt';
function ls(): any { try { return (globalThis as any).localStorage ?? null; } catch { return null; } }

/**
 * Recarga "blanda" por ACTUALIZAR: al pulsar el botón dejamos una marca en
 * sessionStorage (sobrevive la recarga en la MISMA pestaña) + un respaldo del token
 * de Supabase. Sirve para que ACTUALIZAR nunca deje al usuario fuera en el teléfono:
 *  - `consumeSoftReload()` (en AuthProvider) restaura el token si el navegador móvil
 *    descartó localStorage al recargar, y evita volver a exigir la HUELLA en esa
 *    recarga (antes, cada recarga caía en "🔒 Sesión bloqueada" = parecía cierre de
 *    sesión).
 */
const SOFT_RELOAD_KEY = 'sos_soft_reload';
const AUTH_BACKUP_KEY = 'sos_auth_backup';

/** Copia el token de Supabase (sb-…-auth-token) de localStorage a sessionStorage y
 *  deja la marca de recarga blanda. Se llama justo antes de recargar por ACTUALIZAR. */
function markSoftReload(w: any): void {
  try {
    const lsObj = w.localStorage;
    const entries: [string, string][] = [];
    if (lsObj) {
      for (let i = 0; i < lsObj.length; i++) {
        const k = lsObj.key(i);
        if (k && k.startsWith('sb-') && k.includes('-auth-token')) {
          const v = lsObj.getItem(k);
          if (v != null) entries.push([k, v]);
        }
      }
    }
    w.sessionStorage?.setItem(SOFT_RELOAD_KEY, '1');
    if (entries.length) w.sessionStorage?.setItem(AUTH_BACKUP_KEY, JSON.stringify(entries));
  } catch {}
}

/**
 * ¿La carga actual viene de una recarga por ACTUALIZAR (misma pestaña)? Además de
 * responder, RESTAURA el token de Supabase en localStorage si el navegador lo perdió
 * y CONSUME la marca (una sola vez). AuthProvider usa el resultado para NO re-exigir
 * la huella en esta recarga.
 */
export function consumeSoftReload(): boolean {
  if (Platform.OS !== 'web') return false;
  const w: any = globalThis;
  try {
    const flag = w.sessionStorage?.getItem(SOFT_RELOAD_KEY);
    if (!flag) return false;
    w.sessionStorage?.removeItem(SOFT_RELOAD_KEY);
    const raw = w.sessionStorage?.getItem(AUTH_BACKUP_KEY);
    w.sessionStorage?.removeItem(AUTH_BACKUP_KEY);
    if (raw) {
      const entries: [string, string][] = JSON.parse(raw);
      for (const [k, v] of entries) {
        // Solo restaura si localStorage lo perdió; no pisa una sesión más nueva.
        if (v != null && w.localStorage?.getItem(k) == null) w.localStorage.setItem(k, v);
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Parámetros temporales de cache-busting usados al forzar recarga de versión. */
const CACHE_BUST_PARAMS = ['_v', 'v', '_t', '_cb', '_reload'] as const;

/**
 * Elimina parámetros temporales de cache-busting (`_v`, `v=<timestamp>`, `_t`,
 * `_cb`, `_reload`) de una URL, preservando `pathname`, otros query params
 * legítimos y el `#hash`. Devuelve `null` si no había nada que limpiar.
 *
 * `v` solo se elimina si está vacío o es un timestamp numérico (≥ 10 dígitos),
 * para no afectar parámetros legítimos como `?v=detalle`.
 */
export function limpiarUrlCacheBust(href: string): string | null {
  try {
    const raw = String(href ?? '');
    if (!raw) return null;
    const u = new URL(raw, 'https://soslaguaira.com');
    let cambio = false;
    for (const k of CACHE_BUST_PARAMS) {
      if (!u.searchParams.has(k)) continue;
      if (k === 'v') {
        const val = u.searchParams.get(k) ?? '';
        if (val !== '' && !/^\d{10,}$/.test(val)) continue;
      }
      u.searchParams.delete(k);
      cambio = true;
    }
    if (!cambio) return null;
    const qs = u.searchParams.toString();
    return `${u.pathname}${qs ? `?${qs}` : ''}${u.hash || ''}`;
  } catch {
    return null;
  }
}

/**
 * Limpia `_v` (y equivalentes temporales de cache-busting) de la barra de
 * direcciones usando `history.replaceState`, sin recargar ni perder otros
 * parámetros ni el `#hash`. Devuelve `true` si actualizó la URL visible.
 */
export function limpiarUrlCacheBustEnNavegador(win: any = globalThis): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    const loc = win?.location;
    const hist = win?.history;
    if (!loc?.href || typeof hist?.replaceState !== 'function') return false;
    const limpia = limpiarUrlCacheBust(loc.href);
    if (!limpia) return false;
    hist.replaceState(hist.state ?? null, '', limpia);
    return true;
  } catch {
    return false;
  }
}

/**
 * ¿Hay una versión más nueva publicada que la que corre el usuario? (para la barra
 * ACTUALIZAR). Solo en web y cuando el bundle trae un BUILD_ID real.
 *
 * Señal: el bundle `index-<hash>.js` que referencia el `index.html` servido AHORA vs
 * el que está cargado. El hash cambia en cada build, así que un deploy nuevo se detecta
 * aunque el host NO sirva `version.json` (hoy /version.json da 404). Se intenta primero
 * version.json por si algún día vuelve a servirse.
 *
 * Guarda anti-lazo: si `servido !== corriendo` pero YA intentamos actualizar a ese
 * mismo `servido` (y no avanzamos), devolvemos false para no dejar el botón pegado.
 * Cuando aparezca un hash DISTINTO (deploy nuevo real), el aviso vuelve a salir.
 */
export async function isUpdateAvailable(): Promise<boolean> {
  if (Platform.OS !== 'web' || BUILD_ID === 'dev') return false;
  const running = currentBundle();
  if (!running) return false;

  let served: string | null = null;
  // 1) version.json (si el host lo sirve) → devuelve el nombre del bundle publicado.
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const b = String(data?.bundle ?? '').trim();
      if (b) served = b;
    }
  } catch {}
  // 2) Fallback: hash del bundle del index.html servido AHORA.
  if (!served) {
    try {
      const res = await fetch(`/?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) served = (await res.text()).match(/index-[a-f0-9]+\.js/)?.[0] ?? null;
    } catch {}
  }
  if (!served) return false;

  const store = ls();
  if (served === running) {
    // Ya estamos en la última: limpia cualquier marca de intento previa.
    try { store?.removeItem?.(UPD_ATTEMPT_KEY); store?.removeItem?.(UPD_TARGET_KEY); } catch {}
    return false;
  }
  // Difieren. Guarda anti-lazo: si ya intentamos llegar EXACTAMENTE a este `served`
  // y seguimos sin estar en él, no insistimos (host inconsistente) → no dejar pegado.
  try { if (store?.getItem?.(UPD_ATTEMPT_KEY) === served) return false; } catch {}
  // Recordamos el objetivo para que el botón marque el intento al recargar.
  try { store?.setItem?.(UPD_TARGET_KEY, served); } catch {}
  return true;
}

/**
 * Fuerza la recarga a la ÚLTIMA versión publicada (solo web). Es la MISMA lógica
 * que dispara la barra `UpdateBanner`, extraída aquí para reutilizarla también en
 * un control MANUAL siempre visible (p. ej. el menú del inspector): así el usuario
 * puede forzar la actualización aunque el aviso automático no llegue a salir.
 *
 * Pasos (el "por qué" de cada uno):
 * 0) Marca el INTENTO: guardamos a qué bundle recargamos. Si el host sigue sirviendo
 *    el mismo (no avanzamos), la guarda anti-lazo de `isUpdateAvailable` evita que el
 *    aviso reaparezca en bucle ("no se quita").
 * 1) Limpia caches del navegador / PWA por si un service worker guardó el index/bundle
 *    viejo.
 * 2) Recarga FORZANDO un index.html FRESCO con un cache-buster (`_v`). Un simple
 *    `location.reload()` reusa el index cacheado → vuelve a cargar el bundle VIEJO. Con
 *    la query nueva el navegador baja el index nuevo, que referencia el bundle con hash
 *    nuevo (URL distinta) → carga la versión nueva.
 */
export function forceReloadLatest(): void {
  if (Platform.OS !== 'web') return;
  const w: any = globalThis;
  // 0) Marca el intento (a qué bundle vamos), para la guarda anti-lazo.
  try { const t = w.localStorage?.getItem?.(UPD_TARGET_KEY); if (t) w.localStorage?.setItem?.(UPD_ATTEMPT_KEY, t); } catch {}
  // 0b) Recarga BLANDA: respalda la sesión y marca que esta recarga es una
  //     actualización, para no cerrar sesión ni re-exigir la huella al volver.
  markSoftReload(w);
  // 1) Limpia caches del navegador / PWA si existen.
  try { w.caches?.keys?.().then((ks: string[]) => ks.forEach((k) => w.caches.delete(k))).catch(() => {}); } catch {}
  // 2) Recarga con cache-buster para bajar un index.html fresco.
  try {
    const url = new w.URL(w.location.href);
    url.searchParams.set('_v', String(Date.now()));
    w.location.replace(url.toString());
    return;
  } catch {}
  // Fallback si algo de lo anterior falla.
  try { w.location?.reload?.(); } catch {}
}
