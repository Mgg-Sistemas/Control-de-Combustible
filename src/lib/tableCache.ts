// ⚡ Caché ligera en memoria + deduplicación de consultas en vuelo para `useTable`.
// Permite que cambiar entre pestañas (p. ej. Solicitudes → Requerimiento → Por Pagar)
// pinte de inmediato los últimos datos conocidos (stale-while-revalidate) mientras
// refresca en silencio contra Supabase, y evita disparar 2-4 descargas idénticas
// cuando varios componentes montan la misma tabla al mismo tiempo.
// Módulo 100% puro (sin red ni React Native) para poder probarlo en Node.

export interface TableCacheEntry<T = unknown> {
  rows: T[];
  updatedAt: number;
}

const memoryCache = new Map<string, TableCacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();

const MAX_CACHE_ENTRIES = 80;

export function buildTableCacheKey(
  table: string,
  opts?: { select?: string; orderBy?: string; ascending?: boolean },
): string {
  const sel = (opts?.select ?? '*').replace(/\s+/g, ' ').trim();
  const ord = (opts?.orderBy ?? '').trim();
  const asc = opts?.ascending !== false ? 'asc' : 'desc';
  return `${table}::${sel}::${ord}::${asc}`;
}

export function getCachedTableRows<T = any>(key: string): T[] | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  return entry.rows as T[];
}

/**
 * Si una pestaña ya descargó la misma tabla con las mismas columnas (`select`),
 * pero pidió otro `orderBy` o dirección (ej. `cuentas` ordenada por `created_at`
 * en Requerimientos vs `fecha_vencimiento` en Por Pagar), devuelve una copia
 * ordenada compatible para pintar al instante (0 ms, sin pantalla de carga)
 * mientras `useTable` revalida en segundo plano.
 */
export function getCachedTableRowsCompatible<T = any>(
  table: string,
  opts?: { select?: string; orderBy?: string; ascending?: boolean },
): T[] | null {
  const exactKey = buildTableCacheKey(table, opts);
  const exact = getCachedTableRows<T>(exactKey);
  if (exact !== null) return exact;

  const sel = (opts?.select ?? '*').replace(/\s+/g, ' ').trim();
  const prefix = `${table}::${sel}::`;
  let newest: TableCacheEntry<T> | null = null;
  for (const [k, entry] of memoryCache.entries()) {
    if (k.startsWith(prefix)) {
      if (!newest || entry.updatedAt >= newest.updatedAt) {
        newest = entry as TableCacheEntry<T>;
      }
    }
  }
  if (!newest) return null;

  const ord = (opts?.orderBy ?? '').trim();
  if (!ord) return newest.rows;
  const dir = opts?.ascending !== false ? 1 : -1;
  const copy = [...newest.rows];
  copy.sort((a: any, b: any) => {
    const va = a?.[ord];
    const vb = b?.[ord];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    const sa = String(va);
    const sb = String(vb);
    return (sa < sb ? -1 : sa > sb ? 1 : 0) * dir;
  });
  return copy;
}

export function setCachedTableRows<T = any>(key: string, rows: T[]): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, { rows, updatedAt: Date.now() });
}

export function invalidateTableCache(table?: string): void {
  if (!table) {
    memoryCache.clear();
    return;
  }
  const prefix = `${table}::`;
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(prefix)) memoryCache.delete(k);
  }
}

/**
 * Si ya existe una consulta idéntica en curso para `key`, reutiliza la misma promesa
 * en lugar de abrir otra petición paralela duplicada. Al terminar (éxito o error),
 * libera la entrada en vuelo para que futuros `refetch()` consulten fresco.
 */
export function dedupeInFlightTableFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
): Promise<T> {
  const existing = inFlightRequests.get(key);
  if (existing) return existing as Promise<T>;
  const p = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      if (inFlightRequests.get(key) === p) {
        inFlightRequests.delete(key);
      }
    });
  inFlightRequests.set(key, p);
  return p;
}
