import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { subscribeRealtime } from '../lib/realtimeBus';
import {
  buildTableCacheKey,
  dedupeInFlightTableFetch,
  getCachedTableRows,
  getCachedTableRowsCompatible,
  setCachedTableRows,
} from '../lib/tableCache';

// PostgREST/Supabase corta cada respuesta en ~1000 filas por defecto. Sin paginar,
// las tablas grandes (machine_rounds, attendance, staff_payments, etc.) se leían
// truncadas EN SILENCIO: listas y totales por debajo de lo real y sin error visible.
// PAGE_SIZE: filas por request. MAX_ROWS: tope de seguridad para no entrar en loop
// infinito si algún día un bug hace que .range() no avance (20000 filas = 20 páginas).
const PAGE_SIZE = 1000;
const MAX_ROWS = 20000;
// Evita ráfagas de refetches cuando el usuario alterna ventanas o cierra un PDF/modal en web.
const WAKE_COOLDOWN_MS = 30_000;

/** Lee una tabla/vista de Supabase con estado de carga, error y refetch.
 *  Se sincroniza en tiempo real: si otro usuario cambia los datos, se refresca solo.
 *  Trae TODAS las filas (pagina internamente en bloques de 1000; ver PAGE_SIZE arriba). */
export function useTable<T = any>(
  table: string,
  opts: { select?: string; orderBy?: string; ascending?: boolean; realtimeFrom?: string | string[]; enabled?: boolean } = {}
) {
  // Por defecto ASCENDENTE (A→Z): todo el sistema muestra las listas en orden
  // alfabético salvo que la pantalla pida explícitamente lo contrario (p. ej. los
  // logs cronológicos usan `ascending: false` para mostrar lo más reciente primero).
  const { select = '*', orderBy, ascending = true, realtimeFrom, enabled = true } = opts;
  const cacheKey = useMemo(
    () => buildTableCacheKey(table, { select, orderBy, ascending }),
    [table, select, orderBy, ascending],
  );
  const readCacheSeed = useCallback(
    () => getCachedTableRows<T>(cacheKey) ?? getCachedTableRowsCompatible<T>(table, { select, orderBy, ascending }),
    [cacheKey, table, select, orderBy, ascending],
  );
  const [data, setData] = useState<T[]>(() => (enabled ? readCacheSeed() ?? [] : []));
  const [loading, setLoading] = useState(() => (enabled ? readCacheSeed() === null : false));
  const [error, setError] = useState<string | null>(null);
  const lastFetchAt = useRef(0);

  // `silent`: recarga SIN mostrar "Cargando…" (para refrescos en tiempo real, tras
  //  guardar o cuando ya tenemos datos en caché al cambiar de pestaña).
  const fetch = useCallback(async (silent = false) => {
    if (!enabled) {
      setData([]);
      setLoading(false);
      setError(null);
      return;
    }
    if (!isSupabaseConfigured) {
      setLoading(false);
      setError('Supabase no está configurado.');
      return;
    }
    const cachedExact = getCachedTableRows<T>(cacheKey);
    const cachedNow = cachedExact ?? getCachedTableRowsCompatible<T>(table, { select, orderBy, ascending });
    if (cachedNow !== null && data.length === 0 && cachedNow.length > 0) {
      setData(cachedNow);
    }
    const effectiveSilent = silent || cachedNow !== null;
    lastFetchAt.current = Date.now();
    if (!effectiveSilent) setLoading(true);
    // Paginado con .range(): un solo request de Supabase corta en ~1000 filas, así
    // que encadenamos requests hasta que una página vuelva incompleta (o hasta el
    // tope de seguridad MAX_ROWS). Se agrega 'id' como orden secundario estable
    // (salvo que ya sea el orden pedido) para que el rango no salte/duplique filas
    // entre páginas — mismo patrón que `selectAllRows` en `src/lib/supabase.ts`.
    const { rows, fetchError } = await dedupeInFlightTableFetch(cacheKey, async () => {
      const acc: any[] = [];
      let errObj: { message: string } | null = null;
      for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
        let query = supabase.from(table).select(select);
        if (orderBy) query = query.order(orderBy, { ascending });
        if (orderBy !== 'id') query = query.order('id', { ascending: true });
        query = query.range(from, from + PAGE_SIZE - 1);
        const { data: page, error: qErr } = await query;
        if (qErr) { errObj = qErr; break; }
        const pageRows = page ?? [];
        acc.push(...pageRows);
        // Pintado progresivo: si la tabla supera 1.000 filas y es la primera carga sin caché,
        // entrega la primera página de inmediato para no bloquear la pantalla esperando el resto.
        if (from === 0 && pageRows.length === PAGE_SIZE && !effectiveSilent) {
          setData([...acc] as T[]);
          setLoading(false);
        }
        if (pageRows.length < PAGE_SIZE) break;
      }
      return { rows: acc, fetchError: errObj };
    });
    if (fetchError) setError(fetchError.message);
    else {
      setCachedTableRows(cacheKey, rows);
      setData(rows as T[]);
      setError(null);
    }
    setLoading(false);
  }, [table, select, orderBy, ascending, enabled, cacheKey]);

  useEffect(() => {
    fetch(); // primera carga: sí muestra "Cargando…"
  }, [fetch]);

  // Sincronización en tiempo real (multiusuario): al recibir cualquier cambio en las
  // tablas fuente, se vuelve a leer (con un pequeño debounce para agrupar ráfagas). El
  // canal es COMPARTIDO por toda la app (ver src/lib/realtimeBus.ts) — no uno por hook.
  // Refuerzos: el bus resincroniza al RECONECTAR; acá además al VOLVER a la pestaña y al
  // recuperar INTERNET; y OPTIMIZA saltándose refrescos mientras la pestaña está oculta.
  const sourcesKey = Array.isArray(realtimeFrom) ? realtimeFrom.join(',') : realtimeFrom ?? table;
  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;
    const sources = sourcesKey.split(',');
    const g: any = globalThis as any;
    const doc = g.document;
    const hidden = () => !!doc && doc.visibilityState === 'hidden';
    let timer: any;
    const bump = () => {
      if (hidden()) return; // pestaña oculta: no gastamos en refrescar; al volver se resincroniza
      clearTimeout(timer);
      timer = setTimeout(() => fetch(true), 400); // refresco SILENCIOSO (sin spinner)
    };
    const unsub = subscribeRealtime(sources, bump);
    // Web: al volver a la pestaña / recuperar internet, resincroniza en silencio (con cooldown).
    const onWake = () => {
      if (hidden()) return;
      if (Date.now() - lastFetchAt.current < WAKE_COOLDOWN_MS) return;
      bump();
    };
    const onOnline = () => bump();
    if (g.addEventListener) { g.addEventListener('online', onOnline); g.addEventListener('focus', onWake); }
    if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', onWake);
    return () => {
      clearTimeout(timer);
      unsub();
      if (g.removeEventListener) { g.removeEventListener('online', onOnline); g.removeEventListener('focus', onWake); }
      if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onWake);
    };
  }, [sourcesKey, fetch]);

  // refetch tras guardar: silencioso, para que la lista no parpadee.
  const refetch = useCallback(() => fetch(true), [fetch]);
  return { data, loading, error, refetch };
}
