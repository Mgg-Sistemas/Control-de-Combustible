import { Platform } from 'react-native';
import * as XLSX from 'xlsx-js-style';

function safeName(s: string): string {
  return String(s || 'reporte').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120);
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

export type DiaJornadaExcel = { fecha: string; dia: number; noche: number };

export type TurnoExcel = 'day' | 'night';

export type DetalleHorometroTurno = {
  horometroInicial: number | null;
  horometroFinal: number | null;
  horaInicioIso: string | null;
  horaFinalIso: string | null;
  valida?: boolean;
};

export type FilaControlExcel = {
  machineryId?: string | null;
  identificador?: string | null;
  numero?: number | string | null;
  status?: string | null;
  equipo: string;
  modelo?: string | null;
  serialPlaca?: string | null;
  clasificacion?: string | null;
  empresa?: string | null;
  encargado?: string | null;
  ubicacion?: string | null;
  fechaLlegada?: string | null;
  precioHora?: number | null;
  precioJornada?: number | null;
  dias: DiaJornadaExcel[];
};

export type ResumenToneladasExcel = {
  material: 'ambos' | 'escombros' | 'triturado';
  totalToneladas: number;
  porEmpresa: { empresa: string; toneladas: number }[];
  porMaterial: { material: string; toneladas: number }[];
  viajesPesados: number;
  error?: string | null;
};

export type CuadroCostoResumenExcel = {
  tituloEmpresa: string;
  costoMaquinaria: number;
  pctMaquinaria: string;
  ratioMaquinaria: number | null;
  costoAcarreo: number;
  pctAcarreo: string;
  ratioAcarreo: number | null;
  totalPagar: number;
  pctTotal: string;
  toneladas: number;
  costoPorTon: number | null;
};

export type ExportControlMaquinariaExcelInput = {
  titulo: string;
  subtitulo?: string;
  corteLabel?: string;
  rangoLabel: string;
  filas: FilaControlExcel[];
  fechas: string[]; // ISO yyyy-mm-dd en orden
  nombreArchivo: string;
  detalleHorometros?: Record<string, DetalleHorometroTurno> | null;
  resumenToneladas?: ResumenToneladasExcel | null;
  cuadroCostoResumen?: CuadroCostoResumenExcel | null;
};

const borderThin = {
  top: { style: 'thin', color: { rgb: '999999' } },
  bottom: { style: 'thin', color: { rgb: '999999' } },
  left: { style: 'thin', color: { rgb: '999999' } },
  right: { style: 'thin', color: { rgb: '999999' } },
};

const stTitle = {
  font: { bold: true, sz: 12, color: { rgb: '1F2937' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
};
const stHeader = {
  font: { bold: true, sz: 9, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '1F4E78' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: borderThin,
};
const stHeaderLight = {
  font: { bold: true, sz: 9, color: { rgb: '1F2937' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'DCE6F1' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: borderThin,
};
const stCell = { font: { sz: 9, color: { rgb: '222222' } }, alignment: { horizontal: 'left', vertical: 'center' }, border: borderThin };
const stCenter = { ...stCell, alignment: { horizontal: 'center', vertical: 'center' } };
const stNum = { ...stCell, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '0.00' };
const stMoney = { ...stCell, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '$#,##0.00' };
const stTotal = {
  font: { bold: true, sz: 9, color: { rgb: '111111' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'FFF2CC' } },
  alignment: { horizontal: 'right', vertical: 'center' },
  border: borderThin,
};
const stTotalLabel = { ...stTotal, alignment: { horizontal: 'left', vertical: 'center' } };

function dmy(iso: string): string {
  const m = String(iso || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(iso || '');
  return `${m[3]}-${m[2]}-${m[1].slice(-2)}`;
}

function num(v: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function setCell(ws: XLSX.WorkSheet, r: number, c: number, v: any, s: any) {
  const ref = XLSX.utils.encode_cell({ r, c });
  ws[ref] = { t: typeof v === 'number' ? 'n' : 's', v: v ?? '', s } as any;
}

function buildDetalle(input: ExportControlMaquinariaExcelInput): XLSX.WorkSheet {
  const { filas, fechas, titulo, rangoLabel } = input;
  const fixedHeaders = ['IDENTIFICADOR', 'N°', 'STATUS', 'EQUIPO', 'MODELO', 'SERIAL / PLACA', 'CLASIFICACIÓN', 'EMPRESA', 'Encargado', 'UBICACIÓN', 'FECHA LLEGADA'];
  const dayCols = fechas.flatMap((f) => [dmy(f), dmy(f)]);
  const endHeaders = ['TOTAL DÍA', 'TOTAL NOCHE', 'TOTAL GENERAL'];
  const headers = [...fixedHeaders, ...dayCols, ...endHeaders];
  const totalCols = headers.length;
  const aoa: any[][] = [];
  aoa.push([`${titulo} ${rangoLabel}`]);
  aoa.push(['', '', '', '', '', '', '', '', '', '', '', ...fechas.flatMap(() => ['DÍA', 'NOCHE']), '', '', '']);
  aoa.push(headers);

  const totalsByDate: Record<string, { dia: number; noche: number }> = {};
  for (const f of fechas) totalsByDate[f] = { dia: 0, noche: 0 };
  let grandDia = 0;
  let grandNoche = 0;

  filas.forEach((fila, idx) => {
    const byDate = new Map<string, DiaJornadaExcel>();
    for (const d of fila.dias || []) byDate.set(String(d.fecha).slice(0, 10), d);
    let rowDia = 0;
    let rowNoche = 0;
    const row: any[] = [
      fila.identificador ?? '',
      fila.numero ?? (idx + 1),
      fila.status ?? '',
      fila.equipo ?? '',
      fila.modelo ?? '',
      fila.serialPlaca ?? '',
      fila.clasificacion ?? '',
      fila.empresa ?? '',
      fila.encargado ?? '',
      fila.ubicacion ?? '',
      fila.fechaLlegada ?? '',
    ];
    for (const f of fechas) {
      const d = byDate.get(f);
      const dia = num(d?.dia ?? 0);
      const noche = num(d?.noche ?? 0);
      rowDia += dia;
      rowNoche += noche;
      totalsByDate[f].dia += dia;
      totalsByDate[f].noche += noche;
      row.push(dia ? dia : 0, noche ? noche : 0);
    }
    grandDia += rowDia;
    grandNoche += rowNoche;
    row.push(num(rowDia), num(rowNoche), num(rowDia + rowNoche));
    aoa.push(row);
  });

  // totals row
  const totalRow: any[] = ['', '', '', 'TOTALES', '', '', '', '', '', '', ''];
  for (const f of fechas) {
    totalRow.push(num(totalsByDate[f].dia), num(totalsByDate[f].noche));
  }
  totalRow.push(num(grandDia), num(grandNoche), num(grandDia + grandNoche));
  aoa.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, totalCols - 1) } },
  ];
  // merge day labels (DÍA/NOCHE groups) not necessary; keep simple.

  // styles
  setCell(ws, 0, 0, aoa[0][0], stTitle);
  for (let c = 0; c < totalCols; c++) {
    setCell(ws, 1, c, aoa[1][c] ?? '', stHeaderLight);
    setCell(ws, 2, c, aoa[2][c] ?? '', stHeader);
  }
  for (let r = 3; r < aoa.length - 1; r++) {
    for (let c = 0; c < totalCols; c++) {
      const v = aoa[r][c];
      const isNum = c >= fixedHeaders.length;
      setCell(ws, r, c, v, isNum ? stNum : (c <= 2 || c === 5 || c === 6 || c === 9 || c === 10 ? stCenter : stCell));
    }
  }
  const tr = aoa.length - 1;
  for (let c = 0; c < totalCols; c++) {
    setCell(ws, tr, c, aoa[tr][c] ?? '', c < fixedHeaders.length ? stTotalLabel : stTotal);
  }

  ws['!cols'] = [
    { wch: 12 }, { wch: 5 }, { wch: 10 }, { wch: 24 }, { wch: 18 }, { wch: 18 }, { wch: 24 }, { wch: 26 }, { wch: 14 }, { wch: 18 }, { wch: 12 },
    ...fechas.flatMap(() => [{ wch: 8 }, { wch: 8 }]),
    { wch: 10 }, { wch: 10 }, { wch: 12 },
  ];
  ws['!freeze'] = { xSplit: 4, ySplit: 3 };
  return ws;
}

function buildResumen(input: ExportControlMaquinariaExcelInput): XLSX.WorkSheet {
  const { filas, rangoLabel, corteLabel } = input;
  const aoa: any[][] = [];
  aoa.push([corteLabel || 'CORTE']);
  aoa.push([]);
  aoa.push([`RESUMEN MAQUINARIA ${rangoLabel}`]);
  aoa.push(['EQUIPO', 'MODELO', 'SERIAL / PLACA', 'TOTAL JORNADA', 'NOCHE TOTAL GENERAL HOROMETRO', 'TOTAL GENERAL', 'PRECIO X HORA', 'PRECIO X JORNADA', 'PRECIO TOTAL']);

  let totDia = 0; let totNoche = 0; let totGeneral = 0; let totMonto = 0;
  filas.forEach((fila) => {
    let dia = 0; let noche = 0;
    for (const d of fila.dias || []) { dia += Number(d.dia) || 0; noche += Number(d.noche) || 0; }
    dia = num(dia); noche = num(noche);
    const total = num(dia + noche);
    const precioHora = fila.precioHora != null ? Number(fila.precioHora) : null;
    const precioJornada = fila.precioJornada != null ? Number(fila.precioJornada) : (precioHora != null ? num(precioHora * 12) : null);
    const precioTotal = precioHora != null ? num(total * precioHora) : null;
    totDia += dia; totNoche += noche; totGeneral += total; totMonto += Number(precioTotal || 0);
    aoa.push([
      fila.equipo ?? '',
      fila.modelo ?? '',
      fila.serialPlaca ?? '',
      dia,
      noche,
      total,
      precioHora ?? '',
      precioJornada ?? '',
      precioTotal ?? '',
    ]);
  });
  aoa.push(['TOTAL', '', '', num(totDia), num(totNoche), num(totGeneral), '', '', num(totMonto)]);

  const tr = aoa.length - 1;
  const cc = input.cuadroCostoResumen;
  let ccStartRow = -1;
  if (cc) {
    aoa.push([]);
    aoa.push([]);
    ccStartRow = aoa.length;
    aoa.push(['', '', '', '', '', 'COSTO', '', '', '']);
    aoa.push(['', '', '', '', '', cc.tituloEmpresa, '', '', '']);
    aoa.push(['', '', '', '', '', 'Costo Operativo Maquinaria', '', num(cc.costoMaquinaria), cc.ratioMaquinaria != null ? cc.ratioMaquinaria : '—']);
    aoa.push(['', '', '', '', '', 'Costo acarreo', '', num(cc.costoAcarreo), cc.ratioAcarreo != null ? cc.ratioAcarreo : '—']);
    aoa.push(['', '', '', '', '', 'Total a Pagar', '', num(cc.totalPagar), cc.totalPagar > 0 ? 1 : '—']);
    aoa.push(['', '', '', '', '', 'costo $/ton', '', cc.costoPorTon != null ? num(cc.costoPorTon) : '—', '']);
    if (cc.toneladas > 0) {
      const tonFmt = `${num(cc.toneladas).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t`;
      aoa.push(['', '', '', '', '', `Base acarreo: ${tonFmt}`, '', '', '']);
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 8 } },
  ];
  setCell(ws, 0, 0, aoa[0][0], stTitle);
  setCell(ws, 2, 0, aoa[2][0], { ...stTitle, font: { bold: true, sz: 11, color: { rgb: '1F4E78' } } });
  for (let c = 0; c < 9; c++) setCell(ws, 3, c, aoa[3][c], stHeader);
  for (let r = 4; r < tr; r++) {
    for (let c = 0; c < 9; c++) {
      const v = aoa[r][c];
      const style = c <= 2 ? stCell : (c >= 6 ? stMoney : stNum);
      setCell(ws, r, c, v === '' ? '' : v, v === '' ? stCenter : style);
    }
  }
  for (let c = 0; c < 9; c++) {
    const v = aoa[tr][c];
    setCell(ws, tr, c, v, c <= 2 ? stTotalLabel : (c >= 6 ? { ...stTotal, numFmt: '$#,##0.00' } : stTotal));
  }

  if (cc && ccStartRow >= 0) {
    const stCostoHd = {
      font: { bold: true, sz: 10, color: { rgb: 'FFFFFF' } },
      fill: { patternType: 'solid', fgColor: { rgb: '1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: borderThin,
    };
    const stCostoSub = {
      font: { bold: true, sz: 9, color: { rgb: '1F2937' } },
      fill: { patternType: 'solid', fgColor: { rgb: 'DCE6F1' } },
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
      border: borderThin,
    };
    const stPct = { ...stCell, alignment: { horizontal: 'right', vertical: 'center' }, numFmt: '0.00%' };
    const stTotMoney = { ...stTotal, numFmt: '$#,##0.00' };
    const stTotPct = { ...stTotal, numFmt: '0.00%' };
    const stBoldMoney = { ...stMoney, font: { bold: true, sz: 9, color: { rgb: '111111' } } };
    const stNota = { font: { italic: true, sz: 8, color: { rgb: '555555' } }, alignment: { horizontal: 'right', vertical: 'center' } };

    ws['!merges'].push(
      { s: { r: ccStartRow, c: 5 }, e: { r: ccStartRow, c: 8 } },
      { s: { r: ccStartRow + 1, c: 5 }, e: { r: ccStartRow + 1, c: 8 } },
      { s: { r: ccStartRow + 2, c: 5 }, e: { r: ccStartRow + 2, c: 6 } },
      { s: { r: ccStartRow + 3, c: 5 }, e: { r: ccStartRow + 3, c: 6 } },
      { s: { r: ccStartRow + 4, c: 5 }, e: { r: ccStartRow + 4, c: 6 } },
      { s: { r: ccStartRow + 5, c: 5 }, e: { r: ccStartRow + 5, c: 6 } },
    );

    for (let c = 5; c <= 8; c++) {
      setCell(ws, ccStartRow, c, c === 5 ? 'COSTO' : '', stCostoHd);
      setCell(ws, ccStartRow + 1, c, c === 5 ? cc.tituloEmpresa : '', stCostoSub);
    }
    // Fila Maquinaria
    setCell(ws, ccStartRow + 2, 5, 'Costo Operativo Maquinaria', stCell);
    setCell(ws, ccStartRow + 2, 6, '', stCell);
    setCell(ws, ccStartRow + 2, 7, num(cc.costoMaquinaria), stMoney);
    setCell(ws, ccStartRow + 2, 8, cc.ratioMaquinaria != null ? cc.ratioMaquinaria : '—', cc.ratioMaquinaria != null ? stPct : stCenter);
    // Fila Acarreo
    setCell(ws, ccStartRow + 3, 5, 'Costo acarreo', stCell);
    setCell(ws, ccStartRow + 3, 6, '', stCell);
    setCell(ws, ccStartRow + 3, 7, num(cc.costoAcarreo), stMoney);
    setCell(ws, ccStartRow + 3, 8, cc.ratioAcarreo != null ? cc.ratioAcarreo : '—', cc.ratioAcarreo != null ? stPct : stCenter);
    // Fila Total a Pagar
    setCell(ws, ccStartRow + 4, 5, 'Total a Pagar', stTotalLabel);
    setCell(ws, ccStartRow + 4, 6, '', stTotalLabel);
    setCell(ws, ccStartRow + 4, 7, num(cc.totalPagar), stTotMoney);
    setCell(ws, ccStartRow + 4, 8, cc.totalPagar > 0 ? 1 : '—', cc.totalPagar > 0 ? stTotPct : stTotal);
    // Fila costo $/ton
    setCell(ws, ccStartRow + 5, 5, 'costo $/ton', stCell);
    setCell(ws, ccStartRow + 5, 6, '', stCell);
    setCell(ws, ccStartRow + 5, 7, cc.costoPorTon != null ? num(cc.costoPorTon) : '—', cc.costoPorTon != null ? stBoldMoney : stCenter);
    setCell(ws, ccStartRow + 5, 8, '', stCell);

    if (cc.toneladas > 0) {
      ws['!merges'].push({ s: { r: ccStartRow + 6, c: 5 }, e: { r: ccStartRow + 6, c: 8 } });
      setCell(ws, ccStartRow + 6, 5, aoa[ccStartRow + 6][5], stNota);
    }
  }
  ws['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 16 }];
  ws['!freeze'] = { xSplit: 3, ySplit: 4 };
  return ws;
}

export function claveDetalleHorometroTurno(machineryId: string, fecha: string, shift: TurnoExcel): string {
  return `${machineryId}|${String(fecha || '').slice(0, 10)}|${shift}`;
}

/** Formatea un instante ISO en hora de Caracas ("hh:mm a. m./p. m.") o "—" si falta. */
export function formatearHoraCaracasExcel(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('es-VE', {
      timeZone: 'America/Caracas',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '—';
  }
}

/**
 * Combina lecturas de `lecturas_horometro_trabajo`, tramos cerrados de
 * `machine_work_segments` (primer inicio y último cierre por turno) y
 * jornadas abiertas de `machine_rounds` en un diccionario indexado por
 * `claveDetalleHorometroTurno(machineryId, fecha, shift)`.
 */
export function armarDetalleHorometrosRango(params: {
  lecturas: Array<{
    machineryId: string;
    roundDate: string;
    shift: TurnoExcel;
    inicial: number | null;
    final: number | null;
    valida?: boolean;
  }>;
  segmentos: Array<{
    machinery_id: string;
    round_date: string;
    shift?: string | null;
    started_at?: string | null;
    ended_at?: string | null;
  }>;
  rondasAbiertas: Array<{
    machinery_id: string;
    round_date: string;
    jornada_start_at?: string | null;
    jornada_shift?: string | null;
  }>;
}): Record<string, DetalleHorometroTurno> {
  const out: Record<string, DetalleHorometroTurno> = {};
  const ensure = (machineryId: string, fecha: string, shift: TurnoExcel): DetalleHorometroTurno => {
    const k = claveDetalleHorometroTurno(machineryId, fecha, shift);
    if (!out[k]) {
      out[k] = {
        horometroInicial: null,
        horometroFinal: null,
        horaInicioIso: null,
        horaFinalIso: null,
        valida: true,
      };
    }
    return out[k];
  };

  for (const l of params.lecturas || []) {
    if (!l.machineryId || !l.roundDate) continue;
    const shift: TurnoExcel = l.shift === 'night' ? 'night' : 'day';
    const cur = ensure(String(l.machineryId), String(l.roundDate), shift);
    cur.horometroInicial = l.inicial != null && Number.isFinite(l.inicial) ? l.inicial : null;
    cur.horometroFinal = l.final != null && Number.isFinite(l.final) ? l.final : null;
    cur.valida = l.valida !== false;
  }

  const tramos = new Map<string, { iniMs: number; finMs: number }>();
  for (const s of params.segmentos || []) {
    if (!s.machinery_id || !s.round_date) continue;
    const st = s.started_at ? new Date(s.started_at).getTime() : NaN;
    const en = s.ended_at ? new Date(s.ended_at).getTime() : NaN;
    if (Number.isNaN(st) || Number.isNaN(en)) continue;
    const shift: TurnoExcel = s.shift === 'night' ? 'night' : 'day';
    const k = claveDetalleHorometroTurno(String(s.machinery_id), String(s.round_date), shift);
    const prev = tramos.get(k);
    tramos.set(k, {
      iniMs: prev ? Math.min(prev.iniMs, st) : st,
      finMs: prev ? Math.max(prev.finMs, en) : en,
    });
  }

  tramos.forEach((t, k) => {
    const [machineryId, fecha, shift] = k.split('|') as [string, string, TurnoExcel];
    const cur = ensure(machineryId, fecha, shift);
    cur.horaInicioIso = new Date(t.iniMs).toISOString();
    cur.horaFinalIso = new Date(t.finMs).toISOString();
  });

  for (const r of params.rondasAbiertas || []) {
    if (!r.machinery_id || !r.round_date || !r.jornada_start_at) continue;
    const shift: TurnoExcel = r.jornada_shift === 'night' ? 'night' : 'day';
    const cur = ensure(String(r.machinery_id), String(r.round_date), shift);
    if (!cur.horaInicioIso) {
      cur.horaInicioIso = String(r.jornada_start_at);
    }
  }

  return out;
}

function buildHorometrosHorarios(input: ExportControlMaquinariaExcelInput): XLSX.WorkSheet {
  const { filas, fechas, titulo, rangoLabel } = input;
  const detalle = input.detalleHorometros ?? {};
  const headers = [
    'N°',
    'FECHA',
    'TURNO',
    'EQUIPO',
    'SERIAL / PLACA',
    'EMPRESA',
    'HORÓMETRO INICIAL',
    'HORÓMETRO FINAL',
    'HORA INICIO',
    'HORA FINAL',
    'TOTAL HORAS',
  ];
  const totalCols = headers.length;
  const aoa: any[][] = [];
  aoa.push([`${titulo} · Horómetros y Horarios ${rangoLabel}`.trim()]);
  aoa.push(headers);

  let rowNum = 0;
  let sumTotalHoras = 0;

  for (const fila of filas) {
    const byDate = new Map<string, DiaJornadaExcel>();
    for (const d of fila.dias || []) byDate.set(String(d.fecha).slice(0, 10), d);
    const machId = fila.machineryId ? String(fila.machineryId) : '';

    for (const f of fechas) {
      const d = byDate.get(f);
      for (const shift of ['day', 'night'] as TurnoExcel[]) {
        const horasTurno = shift === 'day' ? num(d?.dia ?? 0) : num(d?.noche ?? 0);
        const det = machId ? detalle[claveDetalleHorometroTurno(machId, f, shift)] : undefined;
        const tieneHoro = det != null && (det.horometroInicial != null || det.horometroFinal != null);
        const tieneHorario = det != null && (det.horaInicioIso != null || det.horaFinalIso != null);
        if (horasTurno <= 0 && !tieneHoro && !tieneHorario) continue;

        let totalHorasCell: number | string = '—';
        if (horasTurno > 0) {
          totalHorasCell = horasTurno;
          sumTotalHoras += horasTurno;
        } else if (
          det &&
          det.valida !== false &&
          det.horometroInicial != null &&
          det.horometroFinal != null &&
          det.horometroFinal >= det.horometroInicial
        ) {
          const diff = num(det.horometroFinal - det.horometroInicial);
          totalHorasCell = diff;
          sumTotalHoras += diff;
        }

        rowNum += 1;
        aoa.push([
          rowNum,
          dmy(f),
          shift === 'day' ? '☀️ Día' : '🌙 Noche',
          fila.equipo ?? '',
          fila.serialPlaca || '—',
          fila.empresa || '—',
          det?.horometroInicial != null ? num(det.horometroInicial) : '—',
          det?.horometroFinal != null ? num(det.horometroFinal) : '—',
          formatearHoraCaracasExcel(det?.horaInicioIso),
          formatearHoraCaracasExcel(det?.horaFinalIso),
          totalHorasCell,
        ]);
      }
    }
  }

  const tieneRegistros = rowNum > 0;
  if (!tieneRegistros) {
    aoa.push(['', '', '', 'Sin registros de horómetros ni horarios en este rango.', '', '', '', '', '', '', '']);
  }
  aoa.push(['', '', '', 'TOTALES', '', '', '', '', '', '', num(sumTotalHoras)]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
  ];
  setCell(ws, 0, 0, aoa[0][0], stTitle);
  for (let c = 0; c < totalCols; c++) setCell(ws, 1, c, aoa[1][c], stHeader);

  const lastDataRow = aoa.length - 1;
  for (let r = 2; r < lastDataRow; r++) {
    for (let c = 0; c < totalCols; c++) {
      const v = aoa[r][c];
      const isNum = typeof v === 'number' && (c === 6 || c === 7 || c === 10);
      const style = isNum ? stNum : (c <= 2 || c === 4 || c >= 6 ? stCenter : stCell);
      setCell(ws, r, c, v, style);
    }
  }
  for (let c = 0; c < totalCols; c++) {
    setCell(ws, lastDataRow, c, aoa[lastDataRow][c], c < totalCols - 1 ? stTotalLabel : stTotal);
  }

  ws['!cols'] = [
    { wch: 6 },
    { wch: 11 },
    { wch: 11 },
    { wch: 24 },
    { wch: 18 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 13 },
  ];
  ws['!freeze'] = { xSplit: 4, ySplit: 2 };
  return ws;
}

function buildResumenToneladas(res: ResumenToneladasExcel, rangoLabel: string): XLSX.WorkSheet {
  const matLabel = res.material === 'escombros' ? 'ESCOMBROS' : res.material === 'triturado' ? 'TRITURADO' : 'AMBOS (ESCOMBROS Y TRITURADO)';
  const aoa: (string | number)[][] = [
    [`RESUMEN DE TONELADAS (SIN CAMIONES) — ${rangoLabel}`],
    [`Material: ${matLabel}`, '', `Viajes pesados: ${res.viajesPesados}`],
    [],
  ];
  if (res.error) {
    aoa.push([`Error al cargar toneladas: ${res.error}`]);
  } else if (res.totalToneladas <= 0 || res.porEmpresa.length === 0) {
    aoa.push(['Sin viajes pesados registrados en este rango para el filtro de material seleccionado.']);
  } else {
    aoa.push(['TOTAL TONELADAS (t)', res.totalToneladas]);
    aoa.push([]);
    aoa.push(['EMPRESA', 'TONELADAS (t)', 'PARTICIPACIÓN (%)']);
    for (const e of res.porEmpresa) {
      const pct = res.totalToneladas > 0 ? Math.round((e.toneladas / res.totalToneladas) * 10000) / 100 : 0;
      aoa.push([e.empresa, e.toneladas, `${pct.toFixed(2).replace('.', ',')}%`]);
    }
    aoa.push(['TOTAL', res.totalToneladas, '100,00%']);
    if (res.porMaterial.length > 0) {
      aoa.push([]);
      aoa.push(['MATERIAL', 'TONELADAS (t)', 'PARTICIPACIÓN (%)']);
      for (const m of res.porMaterial) {
        const pct = res.totalToneladas > 0 ? Math.round((m.toneladas / res.totalToneladas) * 10000) / 100 : 0;
        aoa.push([m.material, m.toneladas, `${pct.toFixed(2).replace('.', ',')}%`]);
      }
      aoa.push(['TOTAL', res.totalToneladas, '100,00%']);
    }
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 36 }, { wch: 18 }, { wch: 18 }];
  return ws;
}

export function buildControlMaquinariaWorkbook(input: ExportControlMaquinariaExcelInput): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const wsDetalle = buildDetalle(input);
  const wsResumen = buildResumen(input);
  XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle Jornada');
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');
  if (input.detalleHorometros != null) {
    const wsHorometros = buildHorometrosHorarios(input);
    XLSX.utils.book_append_sheet(wb, wsHorometros, 'Horómetros y Horarios');
  }
  if (input.resumenToneladas != null) {
    const wsTon = buildResumenToneladas(input.resumenToneladas, input.rangoLabel);
    XLSX.utils.book_append_sheet(wb, wsTon, 'Resumen Toneladas');
  }
  return wb;
}

export async function exportControlMaquinariaExcel(input: ExportControlMaquinariaExcelInput): Promise<boolean> {
  const wb = buildControlMaquinariaWorkbook(input);
  return downloadWorkbook(wb, input.nombreArchivo);
}
