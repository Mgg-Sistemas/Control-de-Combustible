/**
 * Lógica pura y generación HTML de reportes GPS / Detektor de Maquinaria.
 * - Filtro general o individual por equipo (con código + placa).
 * - Última ubicación / zona real (georeferencia Detektor + sector interno del mapa) y fecha/hora de transmisión.
 * - Métricas técnicas ampliadas: encendido, movimiento efectivo, ralentí (%), motor apagado y km.
 * - Historial de zonas visitadas / detenciones y opciones de «¿Qué se oculta?» para PDF.
 */

import {
  type ActividadDia,
  type Detencion,
  type UbicacionGps,
  etiquetaMotorGps,
  haceCuanto,
  lecturaDelDia,
  normalizarPlaca,
  textoDuracion,
} from './gps';
import { sectorLabel, sectorOf } from './mapZones';

export type EquipoInfoReporte = {
  placaAlias: string;
  code?: string | null;
  plate?: string | null;
  serial?: string | null;
  tipo?: string | null;
  clasificacion?: string | null;
  empresa?: string | null;
  encargado?: string | null;
  referencia?: string | null;
};

export type UbicacionEnriquecida = {
  placaAlias: string;
  nombreEquipo: string;
  zonaNombre: string;
  sectorMapa: string | null;
  referenciaCatalogo: string | null;
  lat: number;
  lng: number;
  coordenadasTxt: string;
  mapsUrl: string;
  ultimaTransmisionTxt: string;
  haceCuantoTxt: string;
  estadoMovimientoTxt: string;
  estadoMotorTxt: string;
  detenida: boolean;
  motorEncendido: boolean | null;
  hastaMs: number;
};

export type ZonaVisitadaRow = {
  placa: string;
  alias: string;
  fechaTxt: string;
  entradaTxt: string;
  salidaTxt: string;
  duracionTxt: string;
  segundos: number;
  zonaNombre: string;
  sectorMapa: string | null;
  coordenadasTxt: string;
  motorTxt: string;
};

export type ResumenZonaAgrupada = {
  zonaNombre: string;
  sectorMapa: string | null;
  visitas: number;
  segundosTotales: number;
  duracionTotalTxt: string;
  ultimaVisitaTxt: string;
};

export type KpisActividadGps = {
  equiposConActividad: number;
  diasRegistrados: number;
  diasActivos: number;
  horasEncendido: number;
  horasMovimiento: number;
  horasRalenti: number;
  horasMotorApagado: number;
  pctRalenti: number;
  kmTotales: number;
};

export type OpcionesOcultarGpsPdf = {
  resumenKpis: boolean;
  ultimaUbicacion: boolean;
  sitiosPorDia: boolean;
  horasEncendido: boolean;
  ralenti: boolean;
  motorApagado: boolean;
  km: boolean;
  zonasVisitadas: boolean;
  coordenadas: boolean;
};

export const OPCIONES_OCULTAR_GPS_DEFAULT: OpcionesOcultarGpsPdf = {
  resumenKpis: false,
  ultimaUbicacion: false,
  sitiosPorDia: false,
  horasEncendido: false,
  ralenti: false,
  motorApagado: false,
  km: false,
  zonasVisitadas: false,
  coordenadas: false,
};

export const PASTILLAS_OCULTAR_GPS: { k: keyof OpcionesOcultarGpsPdf; label: string }[] = [
  { k: 'resumenKpis', label: '🚫 Tarjetas KPI' },
  { k: 'ultimaUbicacion', label: '🚫 Última ubicación / zona' },
  { k: 'sitiosPorDia', label: '🚫 Sitios recorridos por día' },
  { k: 'horasEncendido', label: '🚫 Total encendida' },
  { k: 'ralenti', label: '🚫 Ralentí (%)' },
  { k: 'motorApagado', label: '🚫 Motor apagado' },
  { k: 'km', label: '🚫 Kilometraje' },
  { k: 'zonasVisitadas', label: '🚫 Historial de zonas' },
  { k: 'coordenadas', label: '🚫 Coordenadas Lat/Lng' },
];

export const escGps = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export const fmtHorasMin = (h: number | null | undefined): string => {
  if (h == null || !Number.isFinite(h)) return '—';
  const min = Math.max(0, Math.round(h * 60));
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

export const fmtKmGps = (k: number | null | undefined): string =>
  k == null || !Number.isFinite(k) ? '—' : k.toLocaleString('es-VE', { maximumFractionDigits: 1 });

export const fmtFechaHoraVe = (ms: number | null | undefined): string => {
  if (!ms || !Number.isFinite(ms)) return 'Sin dato';
  const d = new Date(ms - 4 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  let h = d.getUTCHours();
  const ap = h < 12 ? 'a. m.' : 'p. m.';
  h = h % 12 || 12;
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(h)}:${p(d.getUTCMinutes())} ${ap}`;
};

export const fmtHoraVe = (ms: number | null | undefined): string => {
  if (!ms || !Number.isFinite(ms)) return '—';
  const d = new Date(ms - 4 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  let h = d.getUTCHours();
  const ap = h < 12 ? 'a. m.' : 'p. m.';
  h = h % 12 || 12;
  return `${p(h)}:${p(d.getUTCMinutes())} ${ap}`;
};

export const fmtFechaCortaVe = (ms: number | null | undefined): string => {
  if (!ms || !Number.isFinite(ms)) return '—';
  const d = new Date(ms - 4 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
};

export const fmtFechaIsoVe = (ms: number | null | undefined): string => {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms - 4 * 3600_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
};

export const dmyIso = (iso: string): string => {
  const [a, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : iso;
};

/** Calcula el bloque de fechas válido (máx. 7 días) para consultar `wsDetenciones`. */
export function rangoDetenciones7Dias(desde: string, hasta: string): { desdeDet: string; hastaDet: string; recortado: boolean } {
  const dMs = Date.parse(`${desde}T12:00:00Z`);
  const hMs = Date.parse(`${hasta}T12:00:00Z`);
  if (!Number.isFinite(dMs) || !Number.isFinite(hMs) || hMs < dMs) {
    return { desdeDet: desde, hastaDet: hasta, recortado: false };
  }
  const diffDias = Math.round((hMs - dMs) / 86_400_000);
  if (diffDias <= 7) return { desdeDet: desde, hastaDet: hasta, recortado: false };
  const ini = new Date(hMs - 6 * 86_400_000).toISOString().slice(0, 10);
  return { desdeDet: ini, hastaDet: hasta, recortado: true };
}

/** Enriquece la última ubicación GPS con el sector del mapa de La Guaira y datos del catálogo. */
export function enriquecerUbicacion(
  u: UbicacionGps | null,
  equipo: EquipoInfoReporte | null | undefined,
  ahoraMs: number = Date.now(),
): UbicacionEnriquecida | null {
  if (!u) return null;
  const rawSector = sectorOf(u.lat, u.lng);
  const sectorMapa = rawSector ? sectorLabel(rawSector) : null;
  const refCat = String(equipo?.referencia ?? '').trim() || null;
  const lugarDet = String(u.lugar ?? '').trim();
  const zonaNombre = lugarDet || sectorMapa || refCat || 'Sin nombre de zona registrado';

  const placa = equipo?.plate || equipo?.placaAlias || u.placaAlias;
  const nombreEquipo = equipo?.code ? `${equipo.code}${placa ? ` · ${placa}` : ''}` : (placa || u.placaAlias);

  const velTxt = u.velocidad != null && u.velocidad > 1 ? ` · ${Math.round(u.velocidad)} km/h` : '';
  const estadoMovimientoTxt = u.detenida
    ? `⏸️ Detenida (${textoDuracion(Math.max(0, (ahoraMs - u.desdeMs) / 1000))})`
    : `🚚 En movimiento${velTxt}`;

  return {
    placaAlias: u.placaAlias,
    nombreEquipo,
    zonaNombre,
    sectorMapa,
    referenciaCatalogo: refCat,
    lat: u.lat,
    lng: u.lng,
    coordenadasTxt: `${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}`,
    mapsUrl: `https://www.google.com/maps?q=${u.lat},${u.lng}`,
    ultimaTransmisionTxt: fmtFechaHoraVe(u.hastaMs),
    haceCuantoTxt: haceCuanto(u.hastaMs, ahoraMs),
    estadoMovimientoTxt,
    estadoMotorTxt: etiquetaMotorGps(u.motorEncendido),
    detenida: u.detenida,
    motorEncendido: u.motorEncendido,
    hastaMs: u.hastaMs,
  };
}

/** Resume totales KPI de un conjunto de filas de actividad diaria. */
export function resumirKpisActividad(actividad: readonly ActividadDia[], hoyISO: string): KpisActividadGps {
  const placas = new Set<string>();
  let diasActivos = 0;
  let horasEncendido = 0;
  let horasMovimiento = 0;
  let horasRalenti = 0;
  let horasMotorApagado = 0;
  let kmTotales = 0;

  for (const a of actividad ?? []) {
    placas.add(normalizarPlaca(a.placa) || a.placa);
    const lec = lecturaDelDia(a, hoyISO);
    if (lec.estado !== 'sin_actividad') diasActivos += 1;
    const mov = lec.horasMovimiento ?? 0;
    const ral = a.horasDetenidoEncendido ?? 0;
    const apg = a.horasDetenidoApagado ?? 0;
    const enc = a.horasEncendidoApagado != null ? a.horasEncendidoApagado : (mov + ral);
    horasEncendido += enc;
    horasMovimiento += mov;
    horasRalenti += ral;
    horasMotorApagado += apg;
    kmTotales += a.km ?? 0;
  }

  const basePct = horasEncendido > 0 ? horasEncendido : (horasMovimiento + horasRalenti);
  const pctRalenti = basePct > 0 ? Math.min(100, Math.round((horasRalenti / basePct) * 1000) / 10) : 0;

  return {
    equiposConActividad: placas.size,
    diasRegistrados: (actividad ?? []).length,
    diasActivos,
    horasEncendido: Math.round(horasEncendido * 100) / 100,
    horasMovimiento: Math.round(horasMovimiento * 100) / 100,
    horasRalenti: Math.round(horasRalenti * 100) / 100,
    horasMotorApagado: Math.round(horasMotorApagado * 100) / 100,
    pctRalenti,
    kmTotales: Math.round(kmTotales * 10) / 10,
  };
}

/** Convierte detenciones de Detektor en filas detalladas y en resumen agrupado por zona. */
export function analizarZonasVisitadas(detenciones: readonly Detencion[]): {
  visitas: ZonaVisitadaRow[];
  agrupadas: ResumenZonaAgrupada[];
} {
  const ordenadas = [...(detenciones ?? [])]
    .filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng))
    .sort((a, b) => b.finMs - a.finMs);

  const visitas: ZonaVisitadaRow[] = [];
  const mapaZonas = new Map<string, ResumenZonaAgrupada & { maxMs: number }>();

  for (const d of ordenadas) {
    const rawSector = sectorOf(d.lat, d.lng);
    const sectorMapa = rawSector ? sectorLabel(rawSector) : null;
    const zonaNombre = String(d.lugar ?? '').trim() || sectorMapa || `${d.lat.toFixed(4)}, ${d.lng.toFixed(4)}`;
    const segs = d.segundos > 0 ? d.segundos : Math.max(0, Math.round((d.finMs - d.inicioMs) / 1000));
    const row: ZonaVisitadaRow = {
      placa: d.placa,
      alias: d.alias,
      fechaTxt: fmtFechaCortaVe(d.inicioMs),
      entradaTxt: fmtHoraVe(d.inicioMs),
      salidaTxt: fmtHoraVe(d.finMs),
      duracionTxt: textoDuracion(segs),
      segundos: segs,
      zonaNombre,
      sectorMapa,
      coordenadasTxt: `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}`,
      motorTxt: d.motorEncendido === true ? '🟢 Encendido' : d.motorEncendido === false ? '⚫ Apagado' : '—',
    };
    visitas.push(row);

    const k = zonaNombre.toUpperCase();
    const prev = mapaZonas.get(k);
    if (!prev) {
      mapaZonas.set(k, {
        zonaNombre,
        sectorMapa,
        visitas: 1,
        segundosTotales: segs,
        duracionTotalTxt: textoDuracion(segs),
        ultimaVisitaTxt: fmtFechaHoraVe(d.finMs),
        maxMs: d.finMs,
      });
    } else {
      prev.visitas += 1;
      prev.segundosTotales += segs;
      prev.duracionTotalTxt = textoDuracion(prev.segundosTotales);
      if (d.finMs > prev.maxMs) {
        prev.maxMs = d.finMs;
        prev.ultimaVisitaTxt = fmtFechaHoraVe(d.finMs);
      }
    }
  }

  const agrupadas = [...mapaZonas.values()]
    .sort((a, b) => b.segundosTotales - a.segundosTotales)
    .map(({ maxMs: _m, ...r }) => r);

  return { visitas, agrupadas };
}

/**
 * Agrupa las detenciones cronológicamente por (placa normalizada + fecha YYYY-MM-DD en Caracas)
 * para mostrar en la tabla diaria qué sitios recorrió y a qué hora estuvo en cada uno.
 * Fusiona paradas consecutivas idénticas en el mismo sitio para mantener la lectura compacta.
 */
export function construirSitiosPorDia(detenciones: readonly Detencion[]): Map<string, string[]> {
  const porClave = new Map<string, { inicioMs: number; finMs: number; segundos: number; sitio: string }[]>();
  const ordenadas = [...(detenciones ?? [])]
    .filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng) && Number.isFinite(d.inicioMs))
    .sort((a, b) => a.inicioMs - b.inicioMs);

  for (const d of ordenadas) {
    const fechaIso = fmtFechaIsoVe(d.inicioMs);
    const placaNorm = normalizarPlaca(d.placa) || normalizarPlaca(d.alias);
    if (!fechaIso || !placaNorm) continue;
    const rawSector = sectorOf(d.lat, d.lng);
    const sectorMapa = rawSector ? sectorLabel(rawSector) : null;
    const lugar = String(d.lugar ?? '').trim();
    const sitio = lugar && sectorMapa && !lugar.toLowerCase().includes(sectorMapa.toLowerCase())
      ? `${lugar} (${sectorMapa})`
      : (lugar || sectorMapa || `${d.lat.toFixed(4)}, ${d.lng.toFixed(4)}`);
    const segs = d.segundos > 0 ? d.segundos : Math.max(0, Math.round((d.finMs - d.inicioMs) / 1000));
    const clave = `${placaNorm}|${fechaIso}`;
    const arr = porClave.get(clave) ?? [];
    const ult = arr[arr.length - 1];
    if (ult && ult.sitio.toUpperCase() === sitio.toUpperCase()) {
      ult.finMs = Math.max(ult.finMs, d.finMs);
      ult.segundos += segs;
    } else {
      arr.push({ inicioMs: d.inicioMs, finMs: d.finMs, segundos: segs, sitio });
    }
    porClave.set(clave, arr);
  }

  const out = new Map<string, string[]>();
  for (const [clave, items] of porClave.entries()) {
    const maxItems = 6;
    const visibles = items.slice(0, maxItems).map((it) => {
      const hIni = fmtHoraVe(it.inicioMs);
      const dur = it.segundos >= 60 ? ` (${textoDuracion(it.segundos)})` : '';
      return `${hIni} · ${it.sitio}${dur}`;
    });
    if (items.length > maxItems) {
      visibles.push(`+ ${items.length - maxItems} sitio(s) más (ver detalle abajo)`);
    }
    out.set(clave, visibles);
  }
  return out;
}

/** Devuelve las líneas legibles de sitios recorridos para una fila de actividad diaria. */
export function obtenerSitiosDiaLineas(
  sitiosMap: ReadonlyMap<string, string[]> | null | undefined,
  a: Pick<ActividadDia, 'placa' | 'alias' | 'fecha'>,
  opts?: { sinActividad?: boolean; detencionesConsultadas?: boolean; desdeDet?: string | null },
): string[] {
  if (opts?.sinActividad) return ['—'];
  const kPlaca = normalizarPlaca(a.placa);
  const kAlias = normalizarPlaca(a.alias);
  const hit =
    (kPlaca ? sitiosMap?.get(`${kPlaca}|${a.fecha}`) : undefined)
    ?? (kAlias ? sitiosMap?.get(`${kAlias}|${a.fecha}`) : undefined);
  if (hit?.length) return hit;
  if (opts?.detencionesConsultadas === false) return ['Selecciona ≤12 equipos para ver sitios'];
  if (opts?.desdeDet && a.fecha < opts.desdeDet) return ['Solo últimos 7 días disponibles'];
  return ['Sin paradas registradas'];
}

/** Construye el nombre de archivo claro incluyendo filtro de equipo(s) y fechas. */
export function nombreArchivoGps(opts: {
  desde: string;
  hasta: string;
  equipoFiltro?: EquipoInfoReporte | null;
  equiposFiltro?: readonly EquipoInfoReporte[] | null;
}): string {
  const lista = opts.equiposFiltro?.length
    ? opts.equiposFiltro
    : (opts.equipoFiltro ? [opts.equipoFiltro] : []);
  if (lista.length === 1) {
    const eq = lista[0];
    const placa = eq.plate || eq.placaAlias || '';
    const base = eq.code || placa || 'Equipo';
    const tag = eq.code && placa ? `${eq.code} (${placa})` : base;
    return `Informe GPS Detektor - ${tag} - ${opts.desde} a ${opts.hasta}`;
  }
  if (lista.length > 1) {
    const cods = lista.slice(0, 3).map((e) => e.code || e.plate || e.placaAlias).join(', ');
    const suf = lista.length <= 3 ? ` (${cods})` : '';
    return `Informe GPS Detektor - ${lista.length} equipos${suf} - ${opts.desde} a ${opts.hasta}`;
  }
  return `Informe GPS Detektor - Flota Completa - ${opts.desde} a ${opts.hasta}`;
}

/** Genera el cuerpo HTML limpio para `pdfDocument` respetando los toggles de «¿Qué se oculta?». */
export function generarCuerpoHtmlGps(opts: {
  actividad: readonly ActividadDia[];
  hoyISO: string;
  nombreDePlaca: (placa: string, alias: string) => string;
  ubicaciones: readonly UbicacionEnriquecida[];
  zonasVisitadas: readonly ZonaVisitadaRow[];
  zonasAgrupadas: readonly ResumenZonaAgrupada[];
  equipoFiltro?: EquipoInfoReporte | null;
  equiposFiltro?: readonly EquipoInfoReporte[] | null;
  sitiosPorDiaMap?: ReadonlyMap<string, string[]> | null;
  detencionesConsultadas?: boolean;
  desdeDet?: string | null;
  detencionesRecortadas?: boolean;
  ocultar: OpcionesOcultarGpsPdf;
}): string {
  const { actividad, hoyISO, nombreDePlaca, ubicaciones, zonasVisitadas, zonasAgrupadas, ocultar } = opts;
  const kpis = resumirKpisActividad(actividad, hoyISO);
  const listaEquipos = opts.equiposFiltro?.length
    ? opts.equiposFiltro
    : (opts.equipoFiltro ? [opts.equipoFiltro] : []);

  let fichaEquipoHtml = '';
  if (listaEquipos.length === 1) {
    const eq = listaEquipos[0];
    fichaEquipoHtml = `<div class="eq-box">
        <div class="eq-tit">🚜 EQUIPO SELECCIONADO: ${escGps(eq.code || eq.placaAlias)}${eq.plate ? ` · PLACA ${escGps(eq.plate)}` : ''}</div>
        <div class="eq-sub">${[
          eq.empresa ? `Empresa: ${eq.empresa}` : '',
          eq.clasificacion ? `Clasificación: ${eq.clasificacion}` : '',
          eq.tipo ? `Tipo/Modelo: ${eq.tipo}` : '',
          eq.serial ? `Serial: ${eq.serial}` : '',
          eq.encargado ? `Encargado: ${eq.encargado}` : '',
          `GPS Detektor: ${eq.placaAlias}`,
        ].filter(Boolean).map(escGps).join(' · ')}</div>
      </div>`;
  } else if (listaEquipos.length > 1) {
    fichaEquipoHtml = `<div class="eq-box">
        <div class="eq-tit">🚜 EQUIPOS SELECCIONADOS (${listaEquipos.length})</div>
        <div class="eq-sub">${listaEquipos.map((eq) =>
          escGps(`${eq.code || eq.placaAlias}${eq.plate ? ` (${eq.plate})` : ''}${eq.empresa ? ` · ${eq.empresa}` : ''}`),
        ).join(' &nbsp;|&nbsp; ')}</div>
      </div>`;
  }

  const kpisHtml = ocultar.resumenKpis
    ? ''
    : `<div class="kpis">
        <div class="kpi"><div class="kl">Equipos / Días activos</div><div class="kv">${kpis.equiposConActividad} eq. · ${kpis.diasActivos} d</div></div>
        ${ocultar.horasEncendido ? '' : `<div class="kpi"><div class="kl">Total encendida</div><div class="kv">${fmtHorasMin(kpis.horasEncendido)} h</div></div>`}
        <div class="kpi"><div class="kl">Trabajo efectivo (mov.)</div><div class="kv">${fmtHorasMin(kpis.horasMovimiento)} h</div></div>
        ${ocultar.ralenti ? '' : `<div class="kpi"><div class="kl">Ralentí (motor encendido)</div><div class="kv">${fmtHorasMin(kpis.horasRalenti)} h (${kpis.pctRalenti}%)</div></div>`}
        ${ocultar.km ? '' : `<div class="kpi"><div class="kl">Kilometraje total</div><div class="kv">${fmtKmGps(kpis.kmTotales)} km</div></div>`}
      </div>`;

  const ubicacionesHtml = !ocultar.ultimaUbicacion && ubicaciones.length > 0
    ? `<div class="sec">📍 ÚLTIMA UBICACIÓN Y TRANSMISIÓN REPORTADA POR DETEKTOR</div>
       <table class="gpst">
         <thead><tr>
           <th>Máquina</th>
           <th>Última zona / georeferencia</th>
           <th>Sector (Mapa)</th>
           <th>Estado / Motor</th>
           <th>Última transmisión</th>
           ${ocultar.coordenadas ? '' : '<th>Coordenadas</th>'}
         </tr></thead>
         <tbody>
           ${ubicaciones.map((u) => `<tr>
             <td><b>${escGps(u.nombreEquipo)}</b></td>
             <td>${escGps(u.zonaNombre)}${u.referenciaCatalogo && u.referenciaCatalogo !== u.zonaNombre ? `<br/><span class="mut">Ref. catálogo: ${escGps(u.referenciaCatalogo)}</span>` : ''}</td>
             <td>${escGps(u.sectorMapa || 'Fuera de polígonos')}</td>
             <td>${escGps(u.estadoMovimientoTxt)}<br/><span class="mut">${escGps(u.estadoMotorTxt)}</span></td>
             <td><b>${escGps(u.ultimaTransmisionTxt)}</b><br/><span class="mut">${escGps(u.haceCuantoTxt)}</span></td>
             ${ocultar.coordenadas ? '' : `<td class="mut">${escGps(u.coordenadasTxt)}</td>`}
           </tr>`).join('')}
         </tbody>
       </table>`
    : '';

  const filasAct = actividad.map((a) => {
    const l = lecturaDelDia(a, hoyISO);
    const mov = l.horasMovimiento;
    const ral = a.horasDetenidoEncendido;
    const apg = a.horasDetenidoApagado;
    const enc = a.horasEncendidoApagado != null ? a.horasEncendidoApagado : (mov != null ? mov + (ral ?? 0) : null);
    const basePct = enc && enc > 0 ? enc : ((mov ?? 0) + (ral ?? 0));
    const pctRal = basePct > 0 && ral != null ? `${Math.round((ral / basePct) * 100)}%` : '—';
    const sitiosHtml = ocultar.sitiosPorDia
      ? ''
      : `<td class="sit">${obtenerSitiosDiaLineas(opts.sitiosPorDiaMap, a, {
          sinActividad: l.estado === 'sin_actividad',
          detencionesConsultadas: opts.detencionesConsultadas,
          desdeDet: opts.desdeDet,
        }).map(escGps).join('<br/>')}</td>`;
    return `<tr>
      <td>${escGps(dmyIso(a.fecha))}</td>
      <td><b>${escGps(nombreDePlaca(a.placa, a.alias))}</b></td>
      <td>${escGps(l.icono)} ${escGps(l.texto)}</td>
      ${sitiosHtml}
      ${ocultar.horasEncendido ? '' : `<td class="n">${fmtHorasMin(enc)}</td>`}
      <td class="n"><b>${mov == null ? 'en curso' : fmtHorasMin(mov)}</b></td>
      ${ocultar.ralenti ? '' : `<td class="n">${fmtHorasMin(ral)} <span class="mut">(${pctRal})</span></td>`}
      ${ocultar.motorApagado ? '' : `<td class="n">${fmtHorasMin(apg)}</td>`}
      ${ocultar.km ? '' : `<td class="n">${fmtKmGps(a.km)}</td>`}
    </tr>`;
  }).join('');

  const tablaActividadHtml = `<div class="sec">📊 ACTIVIDAD DIARIA TÉCNICA (DETEKTOR)</div>
    <table class="gpst">
      <thead><tr>
        <th>Fecha</th>
        <th>Máquina</th>
        <th>Horario y estado</th>
        ${ocultar.sitiosPorDia ? '' : '<th>Sitios recorridos (hora)</th>'}
        ${ocultar.horasEncendido ? '' : '<th class="n">Total encendida</th>'}
        <th class="n">En movimiento</th>
        ${ocultar.ralenti ? '' : '<th class="n">Ralentí (%)</th>'}
        ${ocultar.motorApagado ? '' : '<th class="n">Motor apagado</th>'}
        ${ocultar.km ? '' : '<th class="n">Km</th>'}
      </tr></thead>
      <tbody>${filasAct}</tbody>
    </table>`;

  const zonasHtml = !ocultar.zonasVisitadas && (zonasAgrupadas.length > 0 || zonasVisitadas.length > 0)
    ? `<div class="sec">🧭 HISTORIAL DE ZONAS VISITADAS Y PARADAS${opts.detencionesRecortadas ? ' (ÚLTIMOS 7 DÍAS DEL RANGO)' : ''}</div>
       ${zonasAgrupadas.length > 0 ? `<table class="gpst" style="margin-bottom:8px">
         <thead><tr><th>Zona / Georeferencia</th><th>Sector mapa</th><th class="n">Visitas</th><th class="n">Tiempo total</th><th>Última visita</th></tr></thead>
         <tbody>
           ${zonasAgrupadas.map((z) => `<tr>
             <td><b>${escGps(z.zonaNombre)}</b></td>
             <td>${escGps(z.sectorMapa || '—')}</td>
             <td class="n">${z.visitas}</td>
             <td class="n"><b>${escGps(z.duracionTotalTxt)}</b></td>
             <td>${escGps(z.ultimaVisitaTxt)}</td>
           </tr>`).join('')}
         </tbody>
       </table>` : ''}
       <table class="gpst">
         <thead><tr><th>Fecha</th><th>Máquina</th><th>Llegada → Salida</th><th class="n">Duración</th><th>Zona / Georeferencia</th><th>Sector</th><th>Motor</th>${ocultar.coordenadas ? '' : '<th>Coordenadas</th>'}</tr></thead>
         <tbody>
           ${zonasVisitadas.slice(0, 120).map((v) => `<tr>
             <td>${escGps(v.fechaTxt)}</td>
             <td><b>${escGps(nombreDePlaca(v.placa, v.alias))}</b></td>
             <td>${escGps(v.entradaTxt)} → ${escGps(v.salidaTxt)}</td>
             <td class="n">${escGps(v.duracionTxt)}</td>
             <td>${escGps(v.zonaNombre)}</td>
             <td>${escGps(v.sectorMapa || '—')}</td>
             <td>${escGps(v.motorTxt)}</td>
             ${ocultar.coordenadas ? '' : `<td class="mut">${escGps(v.coordenadasTxt)}</td>`}
           </tr>`).join('')}
         </tbody>
       </table>`
    : '';

  return `${fichaEquipoHtml}${kpisHtml}${ubicacionesHtml}${tablaActividadHtml}${zonasHtml}
    <style>
      .eq-box{border:1px solid #CBD5E1;background:#F8FAFC;border-left:4px solid #1E3A5F;border-radius:6px;padding:8px 10px;margin-bottom:10px}
      .eq-tit{font-size:12px;font-weight:800;color:#1E3A5F}
      .eq-sub{font-size:9.5px;color:#475569;margin-top:2px}
      .kpis{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
      .kpi{flex:1;min-width:120px;border:1px solid #E2E8F0;border-radius:6px;padding:7px 9px;background:#FBFBFB}
      .kl{font-size:8.5px;color:#64748B;font-weight:700;text-transform:uppercase}
      .kv{font-size:13px;font-weight:900;color:#1E3A5F;margin-top:2px}
      .sec{font-size:11px;font-weight:800;color:#1E3A5F;margin:12px 0 4px;border-bottom:2px solid #E2E8F0;padding-bottom:3px}
      .gpst{width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:6px}
      .gpst th{background:#1E3A5F;color:#fff;padding:5px;text-align:left;font-size:8pt}
      .gpst td{border-bottom:1px solid #E2E8F0;padding:4px 5px;vertical-align:top}
      .gpst td.sit{font-size:7.8pt;line-height:1.3;min-width:150px}
      .gpst th.n,.gpst td.n{text-align:right;font-variant-numeric:tabular-nums}
      .mut{color:#64748B;font-size:8pt}
    </style>`;
}
