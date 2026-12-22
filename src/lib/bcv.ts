// Tasa del BCV (Bs/US$) para mostrar los precios del inventario en $ y en Bs.
// Fuente automática: ve.dolarapi.com (dólar oficial/BCV). La tasa del día se guarda
// en la tabla `bcv_rates` (una fila por día, compartida por toda la app, con
// histórico) y se puede AJUSTAR A MANO si el servicio falla o se quiere fijar otra.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { caracasParts } from './jornada';
import type { BcvTasaDiaria } from '../types/database';

export type BcvRate = { rate_date: string; rate: number; source: string | null; created_at?: string };

const OFICIAL_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';

/** Fecha de HOY (Caracas) en ISO 'YYYY-MM-DD'. */
export const todayIsoVE = () => caracasParts(new Date()).iso;

/** Trae la tasa oficial (BCV) desde el API. Lanza si no se puede leer. */
export async function fetchOfficialRate(): Promise<number> {
  const res = await fetch(OFICIAL_URL, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`BCV API HTTP ${res.status}`);
  const j: any = await res.json();
  const rate = Number(j?.promedio ?? j?.venta ?? j?.compra);
  if (!isFinite(rate) || rate <= 0) throw new Error('Respuesta del BCV inválida');
  return Math.round(rate * 100) / 100;
}

/** Última tasa guardada (la más reciente), o null si no hay ninguna. */
export async function lastStoredRate(): Promise<BcvRate | null> {
  const { data } = await supabase.from('bcv_rates').select('rate_date, rate, source').order('rate_date', { ascending: false }).limit(1);
  return (data && data[0]) ? (data[0] as BcvRate) : null;
}

/** Guarda (o pisa) la tasa de una fecha. */
export async function upsertRate(rate_date: string, rate: number, source: string): Promise<void> {
  await supabase.from('bcv_rates').upsert({ rate_date, rate, source }, { onConflict: 'rate_date' });
}

let cachedTasasHoy: { date: string; tasas: BcvTasaDiaria[] } | null = null;
let inFlightTasasHoy: Promise<{ tasas: BcvTasaDiaria[]; error: string | null }> | null = null;
let cachedRateHoy: BcvRate | null = null;
let inFlightEnsureRate: Promise<BcvRate | null> | null = null;

/**
 * 26-nov-2026: lee las 5 tasas del BCV guardadas para hoy. Si aún no están y
 * nadie fijó una tasa manual, manda a la función de la base a consultar el BCV.
 * Si falla, devuelve el error en texto para que la pantalla lo diga, sin inventar.
 */
async function cargarTasasBcvHoy(force = false): Promise<{ tasas: BcvTasaDiaria[]; error: string | null }> {
  const hoy = todayIsoVE();
  if (!force && cachedTasasHoy && cachedTasasHoy.date === hoy && cachedTasasHoy.tasas.length > 0) {
    return { tasas: cachedTasasHoy.tasas, error: null };
  }
  if (!force && inFlightTasasHoy) return inFlightTasasHoy;

  const p = (async () => {
    const { data: manual, error: errManual } = await supabase
      .from('bcv_rates').select('source').eq('rate_date', hoy).limit(1);
    if (errManual) return { tasas: [], error: errManual.message };

    const leer = () => supabase
      .from('bcv_tasas_diarias')
      .select('rate_date, moneda, tasa, fecha_valor, source')
      .eq('rate_date', hoy)
      .order('moneda');

    let { data, error } = await leer();
    if (!error && (!data || data.length === 0) && manual?.[0]?.source !== 'manual') {
      const rpc = await supabase.rpc('actualizar_tasas_bcv');
      if (rpc.error) return { tasas: [], error: rpc.error.message };
      ({ data, error } = await leer());
    }
    if (error) return { tasas: [], error: error.message };
    const list = (data ?? []) as BcvTasaDiaria[];
    if (list.length > 0) cachedTasasHoy = { date: hoy, tasas: list };
    return { tasas: list, error: null };
  })().finally(() => {
    inFlightTasasHoy = null;
  });

  inFlightTasasHoy = p;
  return p;
}

/** Hook de las 5 tasas BCV del día, para mostrarlas como referencia. */
export function useTasasBcv() {
  const hoy = todayIsoVE();
  const inicial = cachedTasasHoy && cachedTasasHoy.date === hoy ? cachedTasasHoy.tasas : [];
  const [tasas, setTasas] = useState<BcvTasaDiaria[]>(inicial);
  const [loading, setLoading] = useState(inicial.length === 0);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async (force = false) => {
    if (tasas.length === 0) setLoading(true);
    const r = await cargarTasasBcvHoy(force);
    setTasas(r.tasas);
    setError(r.error);
    setLoading(false);
  }, []);

  useEffect(() => { void recargar(false); }, [recargar]);
  return { tasas, loading, error, recargar: () => recargar(true) };
}

/** Asegura la tasa de HOY: primero manda a sincronizar el BCV, y si no hay,
 *  usa la guardada / la API intermedia. Nunca deja de avisar si falló. */
export async function ensureTodayRate(force = false): Promise<BcvRate | null> {
  const today = todayIsoVE();
  if (!force && cachedRateHoy && cachedRateHoy.rate_date === today && Number(cachedRateHoy.rate) > 0) {
    return cachedRateHoy;
  }
  if (!force && inFlightEnsureRate) return inFlightEnsureRate;

  const p = (async () => {
    await cargarTasasBcvHoy(force);
    const { data } = await supabase.from('bcv_rates').select('rate_date, rate, source').eq('rate_date', today).limit(1);
    if (data && data[0]) {
      cachedRateHoy = data[0] as BcvRate;
      return cachedRateHoy;
    }
    try {
      const rate = await fetchOfficialRate();
      await upsertRate(today, rate, 'BCV');
      cachedRateHoy = { rate_date: today, rate, source: 'BCV' };
      return cachedRateHoy;
    } catch {
      const last = await lastStoredRate(); // sin conexión: usa la última conocida
      if (last) cachedRateHoy = last;
      return last;
    }
  })().finally(() => {
    inFlightEnsureRate = null;
  });

  inFlightEnsureRate = p;
  return p;
}

// ── Conversión y formato ─────────────────────────────────────────────────────
export const bsFromUsd = (usd: number, rate: number) => (Number(usd) || 0) * (Number(rate) || 0);
export const usdFromBs = (bs: number, rate: number) => ((Number(rate) || 0) > 0 ? (Number(bs) || 0) / rate : 0);
export const fmtUsd = (n: number) => `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtBs = (n: number) => `Bs ${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type BcvListener = (r: BcvRate) => void;
const bcvListeners = new Set<BcvListener>();
function notifyBcvListeners(r: BcvRate) {
  cachedRateHoy = r;
  bcvListeners.forEach((fn) => {
    try { fn(r); } catch {}
  });
}

/** Fija la tasa de HOY manualmente en Supabase y notifica a los hooks activos. */
export async function setManualBcvRate(value: number): Promise<BcvRate> {
  const today = todayIsoVE();
  const clean = Math.round((Number(value) || 0) * 100) / 100;
  await upsertRate(today, clean, 'manual');
  const next: BcvRate = { rate_date: today, rate: clean, source: 'manual' };
  notifyBcvListeners(next);
  return next;
}

/** Consulta la tasa oficial del BCV en línea para HOY, la guarda y la devuelve. */
export async function refreshBcvRate(): Promise<{ rate: number | null; date: string | null; source: string | null }> {
  try {
    const today = todayIsoVE();
    const r = await fetchOfficialRate();
    await upsertRate(today, r, 'BCV');
    const next: BcvRate = { rate_date: today, rate: r, source: 'BCV' };
    notifyBcvListeners(next);
    return { rate: r, date: today, source: 'BCV' };
  } catch {
    const last = await lastStoredRate();
    return { rate: last ? Number(last.rate) : null, date: last?.rate_date ?? null, source: last?.source ?? null };
  }
}

/** Hook: tasa del día (auto) con opción de refrescar y de fijarla a mano. */
export function useBcvRate() {
  const hoy = todayIsoVE();
  const ini = cachedRateHoy && cachedRateHoy.rate_date === hoy ? cachedRateHoy : null;
  const [rate, setRate] = useState<number | null>(ini ? Number(ini.rate) : null);
  const [date, setDate] = useState<string | null>(ini ? ini.rate_date : null);
  const [source, setSource] = useState<string | null>(ini ? ini.source : null);
  const [loading, setLoading] = useState(!ini);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const onUpdate: BcvListener = (r) => {
      if (!alive) return;
      setRate(Number(r.rate));
      setDate(r.rate_date);
      setSource(r.source);
      setError(null);
    };
    bcvListeners.add(onUpdate);
    ensureTodayRate()
      .then((r) => {
        if (!alive) return;
        if (r && Number(r.rate) > 0) {
          setRate(Number(r.rate));
          setDate(r.rate_date);
          setSource(r.source);
          setError(null);
        } else {
          setError('No se pudo cargar la tasa BCV del día.');
        }
        setLoading(false);
      })
      .catch((e: any) => {
        if (!alive) return;
        setError(String(e?.message || 'No se pudo consultar la tasa BCV del día.'));
        setLoading(false);
      });
    return () => { alive = false; bcvListeners.delete(onUpdate); };
  }, []);

  /** Vuelve a bajar la tasa oficial del BCV para HOY y la guarda. */
  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const today = todayIsoVE();
      const r = await fetchOfficialRate();
      await upsertRate(today, r, 'BCV');
      setRate(r); setDate(today); setSource('BCV');
      notifyBcvListeners({ rate_date: today, rate: r, source: 'BCV' });
      return { rate: r, date: today, source: 'BCV', error: null as string | null };
    } catch (e: any) {
      const msg = String(e?.message || 'No se pudo actualizar la tasa BCV en línea.');
      const fallback = await ensureTodayRate(true).catch(() => null);
      if (fallback && Number(fallback.rate) > 0) {
        setRate(Number(fallback.rate));
        setDate(fallback.rate_date);
        setSource(fallback.source);
      }
      setError(msg);
      return {
        rate: fallback ? Number(fallback.rate) : rate,
        date: fallback?.rate_date ?? date,
        source: fallback?.source ?? source,
        error: msg,
      };
    } finally { setLoading(false); }
  };

  /** Fija la tasa de HOY a mano (source = manual). */
  const setManual = async (value: number) => {
    await setManualBcvRate(value);
  };

  return { rate, date, source, loading, error, refresh, setManual };
}
