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

export type FilaControlExcel = {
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

export type ExportControlMaquinariaExcelInput = {
  titulo: string;
  subtitulo?: string;
  corteLabel?: string;
  rangoLabel: string;
  filas: FilaControlExcel[];
  fechas: string[]; // ISO yyyy-mm-dd en orden
  nombreArchivo: string;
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

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 8 } },
  ];
  setCell(ws, 0, 0, aoa[0][0], stTitle);
  setCell(ws, 2, 0, aoa[2][0], { ...stTitle, font: { bold: true, sz: 11, color: { rgb: '1F4E78' } } });
  for (let c = 0; c < 9; c++) setCell(ws, 3, c, aoa[3][c], stHeader);
  for (let r = 4; r < aoa.length - 1; r++) {
    for (let c = 0; c < 9; c++) {
      const v = aoa[r][c];
      const style = c <= 2 ? stCell : (c >= 6 ? stMoney : stNum);
      setCell(ws, r, c, v === '' ? '' : v, v === '' ? stCenter : style);
    }
  }
  const tr = aoa.length - 1;
  for (let c = 0; c < 9; c++) {
    const v = aoa[tr][c];
    setCell(ws, tr, c, v, c <= 2 ? stTotalLabel : (c >= 6 ? { ...stTotal, numFmt: '$#,##0.00' } : stTotal));
  }
  ws['!cols'] = [{ wch: 28 }, { wch: 20 }, { wch: 22 }, { wch: 14 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 16 }];
  ws['!freeze'] = { xSplit: 3, ySplit: 4 };
  return ws;
}

export function buildControlMaquinariaWorkbook(input: ExportControlMaquinariaExcelInput): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const wsDetalle = buildDetalle(input);
  const wsResumen = buildResumen(input);
  XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle Jornada');
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');
  return wb;
}

export async function exportControlMaquinariaExcel(input: ExportControlMaquinariaExcelInput): Promise<boolean> {
  const wb = buildControlMaquinariaWorkbook(input);
  return downloadWorkbook(wb, input.nombreArchivo);
}
