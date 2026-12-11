/**
 * 🔐 Renovación automática de sesión (JWT expired) y reintento único por petición.
 * Módulo puro (sin React Native) para poder probarlo directo en Node.
 */

export function esErrorJwtExpirado(texto?: string | null, status?: number | null): boolean {
  if (status === 401) return true;
  const s = String(texto ?? '').toLowerCase();
  if (!s) return false;
  return (
    s.includes('jwt expired') ||
    s.includes('invalid jwt') ||
    s.includes('token is expired') ||
    s.includes('session_not_found') ||
    s.includes('refresh_token_not_found')
  );
}

export function tokenNecesitaRefresh(expiresAtSec?: number | null, ahoraMs = Date.now(), margenSeg = 300): boolean {
  if (!expiresAtSec || !Number.isFinite(Number(expiresAtSec))) return false;
  const expMs = Number(expiresAtSec) * 1000;
  return expMs - ahoraMs <= margenSeg * 1000;
}

export function formatearMensajeErrorAuth(mensaje?: string | null): string {
  const raw = String(mensaje ?? '').trim();
  if (!raw) return '';
  if (esErrorJwtExpirado(raw, null)) {
    return 'Tu sesión venció por inactividad. Toca «🔄 Reconectar / Iniciar sesión» para continuar.';
  }
  return raw;
}

export interface AutoRefreshFetchOpts {
  baseFetch: typeof fetch;
  refreshAccessToken: () => Promise<string | null>;
  onSessionExpired?: () => void;
}

function esRutaAuth(input: RequestInfo | URL): boolean {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return /\/auth\/v1\//i.test(String(url || ''));
}

function clonarConNuevoBearer(init: RequestInit | undefined, input: RequestInfo | URL, token: string): RequestInit {
  const headers = new Headers(
    init?.headers ?? (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined),
  );
  headers.set('Authorization', `Bearer ${token}`);
  return {
    ...(init ?? {}),
    headers,
  };
}

/**
 * Envuelve `fetch` para que, ante cualquier 401 / `JWT expired` en consultas de datos
 * (`/rest/v1/`, `/storage/v1/`, `/functions/v1/`), refresque el token silenciosamente
 * (una sola vez por ráfaga) y reintente la petición automáticamente.
 */
export function crearFetchConAutoRefresh(opts: AutoRefreshFetchOpts): typeof fetch {
  let inFlightRefresh: Promise<string | null> | null = null;

  const refreshSingleFlight = async (): Promise<string | null> => {
    if (!inFlightRefresh) {
      inFlightRefresh = Promise.resolve()
        .then(() => opts.refreshAccessToken())
        .catch(() => null)
        .finally(() => {
          inFlightRefresh = null;
        });
    }
    return inFlightRefresh;
  };

  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const res = await opts.baseFetch(input, init);
    if (res.status !== 401 || esRutaAuth(input)) {
      return res;
    }

    // Leer el cuerpo clonado para confirmar si es JWT vencido (no consumir el original)
    let bodyTxt = '';
    try {
      bodyTxt = await res.clone().text();
    } catch {}

    if (!esErrorJwtExpirado(bodyTxt, res.status)) {
      return res;
    }

    const nuevoToken = await refreshSingleFlight();
    if (!nuevoToken) {
      opts.onSessionExpired?.();
      return res;
    }

    const nextInit = clonarConNuevoBearer(init, input, nuevoToken);
    const retryRes = await opts.baseFetch(input, nextInit);
    if (retryRes.status === 401) {
      opts.onSessionExpired?.();
    }
    return retryRes;
  };
}
