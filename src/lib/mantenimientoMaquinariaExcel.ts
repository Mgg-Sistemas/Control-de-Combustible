import { Platform } from 'react-native';
import * as XLSX from 'xlsx-js-style';

export interface FilaHorometroExcel {
  code: string;
  serial?: string | null;
  plate?: string | null;
  company?: string | null;
  encargado?: string | null;
  tipo?: string | null;
  clasificacion?: string | null;
  referencia?: string | null;
  acum: number | null;
  restante: number | null;
  alerta?: string | null;
  vencido: boolean;
  horometroActual?: number | null;
}

const HEADER_STYLE = {
  font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
  fill: { fgColor: { rgb: '1D3D60' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: { top: { style: 'thin', color: { rgb: '1D3D60' } }, bottom: { style: 'thin', color: { rgb: '1D3D60' } }, left: { style: 'thin', color: { rgb: '1D3D60' } }, right: { style: 'thin', color: { rgb: '1D3D60' } } },
} as const;

const ANCHOS = [14, 18, 14, 24, 20, 16, 16, 24, 12, 12, 14, 12, 12];

function hojaConEncabezado(filas: (string | number)[][], encabezado: readonly string[], anchos: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([[...encabezado], ...filas]);
  (ws as any)['!cols'] = anchos.map((wch) => ({ wch }));
  (ws as any)['!rows'] = [{ hpt: 30 }];
  encabezado.forEach((_, c) => { const cell = (ws as any)[XLSX.utils.encode_cell({ r: 0, c })]; if (cell) cell.s = HEADER_STYLE; });
  return ws;
}

function descargar(wb: XLSX.WorkBook, nombre: string): boolean {
  if (Platform.OS !== 'web') return false;
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const d: any = (globalThis as any).document;
  const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a: any = d.createElement('a');
  a.href = url; a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120)}.xlsx`;
  d.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

export function exportarHorometrosMantenimientoExcel(filas: FilaHorometroExcel[], nombreArchivo?: string): boolean {
  const encabezado = [
    'CÓDIGO', 'SERIAL', 'PLACA', 'EMPRESA', 'ENCARGADO', 'TIPO', 'CLASIFICACIÓN',
    'REFERENCIA', 'HORAS ACUM.', 'HORAS RESTANTES', 'NIVEL', 'VENCIDO', 'HORÓMETRO ACTUAL',
  ];
  const data = filas.map((f) => [
    f.code ?? '',
    f.serial ?? '',
    f.plate ?? '',
    f.company ?? '',
    f.encargado ?? '',
    f.tipo ?? '',
    f.clasificacion ?? '',
    f.referencia ?? '',
    f.acum != null ? Math.round(f.acum * 100) / 100 : '',
    f.restante != null ? Math.round(f.restante * 100) / 100 : '',
    f.alerta ?? '',
    f.vencido ? 'SÍ' : 'No',
    f.horometroActual != null ? Math.round(f.horometroActual * 100) / 100 : '',
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, hojaConEncabezado(data, encabezado, ANCHOS), 'Horómetros');
  const nombre = nombreArchivo || `Mantenimiento_Horometros_${new Date().toISOString().slice(0, 10)}`;
  return descargar(wb, nombre);
}