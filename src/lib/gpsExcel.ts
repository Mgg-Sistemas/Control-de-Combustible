/**
 * Exportación a Excel (.xlsx) del Informe GPS / Detektor de Maquinaria.
 * Multi-hoja usando `xlsx-js-style`:
 *   1) Resumen y Ubicación (KPIs + última zona/ubicación + última transmisión)
 *   2) Actividad Diaria (encendido, movimiento, ralentí, motor apagado, km)
 *   3) Historial de Zonas (cuando hay detenciones registradas)
 */

import { Platform } from 'react-native';
import * as XLSX from 'xlsx-js-style';
import { lecturaDelDia, type ActividadDia } from './gps';
import {
  dmyIso,
  fmtHorasMin,
  obtenerSitiosDiaLineas,
  resumirKpisActividad,
  type EquipoInfoReporte,
  type ResumenZonaAgrupada,
  type UbicacionEnriquecida,
  type ZonaVisitadaRow,
} from './gpsReporte';

function safeName(s: string): string {
  return String(s || 'reporte-gps').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function downloadWorkbook(wb: XLSX.WorkBook, fileName: string): boolean {
  if (Platform.OS !== 'web') return false;
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const d: any = (globalThis as any).document;
  const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a: any = d.createElement('a');
  a.href = url;
  a.download = `${safeName(fileName)}.xlsx`;
  d.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

export function exportarGpsDetektorExcel(opts: {
  desde: string;
  hasta: string;
  hoyISO: string;
  actividad: readonly ActividadDia[];
  nombreDePlaca: (placa: string, alias: string) => string;
  ubicaciones: readonly UbicacionEnriquecida[];
  zonasVisitadas: readonly ZonaVisitadaRow[];
  zonasAgrupadas: readonly ResumenZonaAgrupada[];
  equipoFiltro?: EquipoInfoReporte | null;
  equiposFiltro?: readonly EquipoInfoReporte[] | null;
  sitiosPorDiaMap?: ReadonlyMap<string, string[]> | null;
  detencionesConsultadas?: boolean;
  desdeDet?: string | null;
  nombreArchivo: string;
}): boolean {
  const wb = XLSX.utils.book_new();
  const kpis = resumirKpisActividad(opts.actividad, opts.hoyISO);
  const listaEquipos = opts.equiposFiltro?.length
    ? opts.equiposFiltro
    : (opts.equipoFiltro ? [opts.equipoFiltro] : []);
  const alcanceTxt = listaEquipos.length === 1
    ? `Equipo: ${listaEquipos[0].code || listaEquipos[0].placaAlias}${listaEquipos[0].plate ? ` · ${listaEquipos[0].plate}` : ''}`
    : listaEquipos.length > 1
      ? `Equipos (${listaEquipos.length}): ${listaEquipos.map((e) => e.code || e.plate || e.placaAlias).join(', ')}`
      : 'Alcance: Flota completa vinculada';

  // Hoja 1: Resumen y Últimas Ubicaciones
  const resRows: any[][] = [
    ['INFORME GPS / DETEKTOR DE MAQUINARIA'],
    [
      alcanceTxt,
      `Período: ${dmyIso(opts.desde)} al ${dmyIso(opts.hasta)}`,
    ],
    [],
    ['INDICADOR', 'VALOR'],
    ['Equipos con actividad', kpis.equiposConActividad],
    ['Días con encendido', kpis.diasActivos],
    ['Horas totales encendida (h:min)', fmtHorasMin(kpis.horasEncendido)],
    ['Horas trabajo efectivo / movimiento (h:min)', fmtHorasMin(kpis.horasMovimiento)],
    ['Horas ralentí / motor encendido detenida (h:min)', `${fmtHorasMin(kpis.horasRalenti)} (${kpis.pctRalenti}%)`],
    ['Horas motor apagado (h:min)', fmtHorasMin(kpis.horasMotorApagado)],
    ['Kilometraje total (km)', kpis.kmTotales],
    [],
    ['ÚLTIMA UBICACIÓN Y TRANSMISIÓN'],
    ['Máquina', 'Última Zona / Georeferencia', 'Sector (Mapa)', 'Estado Movimiento', 'Estado Motor', 'Última Transmisión', 'Coordenadas'],
    ...opts.ubicaciones.map((u) => [
      u.nombreEquipo,
      u.zonaNombre,
      u.sectorMapa || 'Fuera de polígonos',
      u.estadoMovimientoTxt,
      u.estadoMotorTxt,
      `${u.ultimaTransmisionTxt} (${u.haceCuantoTxt})`,
      u.coordenadasTxt,
    ]),
  ];
  const wsRes = XLSX.utils.aoa_to_sheet(resRows);
  wsRes['!cols'] = [{ wch: 34 }, { wch: 38 }, { wch: 24 }, { wch: 24 }, { wch: 22 }, { wch: 30 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsRes, 'Resumen y Ubicacion');

  // Hoja 2: Actividad Diaria Técnica
  const actRows: any[][] = [
    ['Fecha', 'Máquina', 'Estado y Horario', 'Sitios recorridos (hora)', 'Total Encendida (h:min)', 'En Movimiento (h:min)', 'Ralentí (h:min)', 'Motor Apagado (h:min)', 'Kilómetros'],
    ...opts.actividad.map((a) => {
      const l = lecturaDelDia(a, opts.hoyISO);
      const mov = l.horasMovimiento;
      const ral = a.horasDetenidoEncendido;
      const apg = a.horasDetenidoApagado;
      const enc = a.horasEncendidoApagado != null ? a.horasEncendidoApagado : (mov != null ? mov + (ral ?? 0) : null);
      const sitiosTxt = obtenerSitiosDiaLineas(opts.sitiosPorDiaMap, a, {
        sinActividad: l.estado === 'sin_actividad',
        detencionesConsultadas: opts.detencionesConsultadas,
        desdeDet: opts.desdeDet,
      }).join(' | ');
      return [
        dmyIso(a.fecha),
        opts.nombreDePlaca(a.placa, a.alias),
        `${l.icono} ${l.texto}`,
        sitiosTxt,
        fmtHorasMin(enc),
        mov == null ? 'En curso' : fmtHorasMin(mov),
        fmtHorasMin(ral),
        fmtHorasMin(apg),
        a.km ?? 0,
      ];
    }),
  ];
  const wsAct = XLSX.utils.aoa_to_sheet(actRows);
  wsAct['!cols'] = [{ wch: 13 }, { wch: 28 }, { wch: 36 }, { wch: 48 }, { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 18 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsAct, 'Actividad Diaria');

  // Hoja 3: Historial de Zonas Visitadas (si existe)
  if (opts.zonasAgrupadas.length > 0 || opts.zonasVisitadas.length > 0) {
    const zonRows: any[][] = [
      ['RESUMEN POR ZONA VISITADA'],
      ['Zona / Georeferencia', 'Sector Mapa', 'Visitas', 'Tiempo Total', 'Última Visita'],
      ...opts.zonasAgrupadas.map((z) => [z.zonaNombre, z.sectorMapa || '—', z.visitas, z.duracionTotalTxt, z.ultimaVisitaTxt]),
      [],
      ['DETALLE DE PARADAS / ZONAS'],
      ['Fecha', 'Máquina', 'Llegada', 'Salida', 'Duración', 'Zona / Georeferencia', 'Sector Mapa', 'Motor', 'Coordenadas'],
      ...opts.zonasVisitadas.map((v) => [
        v.fechaTxt, opts.nombreDePlaca(v.placa, v.alias), v.entradaTxt, v.salidaTxt, v.duracionTxt, v.zonaNombre, v.sectorMapa || '—', v.motorTxt, v.coordenadasTxt,
      ]),
    ];
    const wsZon = XLSX.utils.aoa_to_sheet(zonRows);
    wsZon['!cols'] = [{ wch: 28 }, { wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 34 }, { wch: 22 }, { wch: 16 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, wsZon, 'Historial de Zonas');
  }

  return downloadWorkbook(wb, opts.nombreArchivo);
}
