// Exportación a Excel (.xlsx) del Reporte de Comidas (23-dic-2026).
// Lógica pura (sin React ni Supabase) para probarla directo en Node.
import * as XLSX from 'xlsx-js-style';
import {
  ColumnaDetalle,
  ColumnaEmpresa,
  ColumnaPersona,
  OpcionesComida,
  TITULO_DETALLE,
  TITULO_EMPRESA,
  TITULO_PERSONA,
  columnasDetalle,
  columnasEmpresa,
  columnasPersona,
} from './comidaReporteOpciones';
import { GrupoComida, alcanceEnPalabras } from './comidaReporte';
import { CatalogoComidas, DatosReporteComida, subtituloReporteComida, tituloReporteComida } from './comidaReporteHtml';
import { nombreDeOpcion } from './comidaPlatos';

const dmy = (iso: string): string => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso ?? '');
};

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
} as const;

const STYLE_TITLE = {
  font: { bold: true, sz: 14, color: { rgb: '16324F' } },
  alignment: { horizontal: 'left', vertical: 'center' },
} as const;

const STYLE_SUBTITLE = {
  font: { italic: true, sz: 10, color: { rgb: '475569' } },
  alignment: { horizontal: 'left', vertical: 'center' },
} as const;

const STYLE_SECTION = {
  font: { bold: true, sz: 11, color: { rgb: '16324F' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'E2E8F0' } },
  alignment: { horizontal: 'left', vertical: 'center' },
} as const;

const STYLE_HEADER = {
  fill: { patternType: 'solid', fgColor: { rgb: '16324F' } },
  font: { bold: true, sz: 10, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: BORDER_THIN,
} as const;

function styleCell(opts: { align?: 'left' | 'right' | 'center'; bold?: boolean; zebra?: boolean; numFmt?: string; total?: boolean }) {
  return {
    font: {
      bold: !!opts.bold || !!opts.total,
      sz: 10,
      color: { rgb: opts.total ? '16324F' : '0F172A' },
    },
    fill: opts.total
      ? { patternType: 'solid', fgColor: { rgb: 'EAF1FB' } }
      : opts.zebra
        ? { patternType: 'solid', fgColor: { rgb: 'F8FAFC' } }
        : undefined,
    alignment: { horizontal: opts.align ?? 'left', vertical: 'center' },
    border: BORDER_THIN,
    ...(opts.numFmt ? { numFmt: opts.numFmt } : {}),
  };
}

function setStyle(ws: XLSX.WorkSheet, r: number, c: number, style: any) {
  const ref = XLSX.utils.encode_cell({ r, c });
  if (!ws[ref]) ws[ref] = { t: 's', v: '' };
  ws[ref].s = style;
}

function autoCols(aoa: unknown[][]): { wch: number }[] {
  const maxCols = Math.max(0, ...aoa.map((r) => r.length));
  const widths: { wch: number }[] = [];
  for (let c = 0; c < maxCols; c++) {
    let w = 10;
    for (const row of aoa) {
      const len = String(row[c] ?? '').length;
      if (len + 3 > w) w = Math.min(44, len + 3);
    }
    widths.push({ wch: w });
  }
  return widths;
}

function construirHojaGrupos(
  grupos: GrupoComida[],
  o: OpcionesComida,
  catBase: CatalogoComidas,
  quien: 'empresa' | 'persona' | 'grupoQr',
  cedulas?: Map<string, string>,
  encargados?: Map<string, string>,
): XLSX.WorkSheet {
  const extras = Array.from(new Set(grupos.flatMap((g) => Object.keys(g.porComida))))
    .filter((k) => !catBase.some((m) => m.key === k))
    .sort();
  const cat = [...catBase, ...extras.map((k) => ({ key: k, label: k === 'sin_comida' ? 'Sin comida' : k }))];
  const esTipoEmp = quien === 'empresa' || quien === 'grupoQr';
  const cols: (ColumnaEmpresa | ColumnaPersona)[] = esTipoEmp ? columnasEmpresa(o) : columnasPersona(o);
  const TIT: Record<string, string> = quien === 'grupoQr'
    ? { ...TITULO_EMPRESA, empresa: 'Carnet grupal' }
    : quien === 'empresa'
      ? TITULO_EMPRESA
      : (TITULO_PERSONA as Record<string, string>);

  const headers: string[] = [];
  const tiposCol: ('int' | 'usd' | 'txt')[] = [];
  cols.forEach((c) => {
    if (c === 'comidas') {
      cat.forEach((m) => { headers.push(m.label); tiposCol.push('int'); });
      return;
    }
    headers.push(TIT[c]);
    if (c === 'monto') tiposCol.push('usd');
    else if (c === 'n' || c === 'total' || c === 'dias') tiposCol.push('int');
    else tiposCol.push('txt');
  });

  const aoa: (string | number)[][] = [headers];
  grupos.forEach((g, idx) => {
    const row: (string | number)[] = [];
    cols.forEach((c) => {
      if (c === 'comidas') {
        cat.forEach((m) => row.push(g.porComida[m.key] || 0));
        return;
      }
      if (c === 'n') row.push(idx + 1);
      else if (c === 'empresa' || c === 'persona') row.push(g.nombre);
      else if (c === 'cedula') row.push(cedulas?.get(g.clave) || '—');
      else if (c === 'encargado') row.push(encargados?.get(g.clave) || '—');
      else if (c === 'total') row.push(g.total);
      else if (c === 'monto') row.push(r2(g.monto));
      else if (c === 'dias') row.push(g.dias);
    });
    aoa.push(row);
  });

  const totalRow: (string | number)[] = [];
  cols.forEach((c) => {
    if (c === 'comidas') {
      cat.forEach((m) => totalRow.push(grupos.reduce((a, g) => a + (g.porComida[m.key] || 0), 0)));
      return;
    }
    if (c === 'empresa' || c === 'persona') totalRow.push('TOTAL');
    else if (c === 'total') totalRow.push(grupos.reduce((a, g) => a + g.total, 0));
    else if (c === 'monto') totalRow.push(r2(grupos.reduce((a, g) => a + g.monto, 0)));
    else totalRow.push('');
  });
  aoa.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = autoCols(aoa);
  for (let c = 0; c < headers.length; c++) setStyle(ws, 0, c, STYLE_HEADER);
  for (let r = 1; r < aoa.length - 1; r++) {
    const zebra = (r - 1) % 2 === 1;
    for (let c = 0; c < headers.length; c++) {
      const t = tiposCol[c];
      setStyle(ws, r, c, styleCell({
        align: t === 'txt' ? 'left' : 'right',
        zebra,
        numFmt: t === 'usd' ? '$#,##0.00' : t === 'int' ? '#,##0' : undefined,
      }));
    }
  }
  const totIdx = aoa.length - 1;
  for (let c = 0; c < headers.length; c++) {
    const t = tiposCol[c];
    setStyle(ws, totIdx, c, styleCell({
      align: t === 'txt' ? 'left' : 'right',
      total: true,
      numFmt: t === 'usd' ? '$#,##0.00' : t === 'int' ? '#,##0' : undefined,
    }));
  }
  return ws;
}

export type DatosReporteComidaExcel = DatosReporteComida & {
  tituloPersonalizado?: string | null;
};

/** Construye un libro Excel multi-hoja del Reporte de Comidas (Opción G). */
export function construirLibroReporteComidaExcel(d: DatosReporteComidaExcel): XLSX.WorkBook {
  const { opciones: o, totales: t } = d;
  const titulo = tituloReporteComida(d.cuentaContacto, d.tituloPersonalizado).replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'Reporte de comidas';
  const subtitulo = subtituloReporteComida(d.filtro);

  // ── Hoja 1: Resumen ──
  const resAoa: (string | number)[][] = [
    [titulo],
    [subtitulo],
    [],
    ['RESUMEN GENERAL', 'VALOR'],
    ['Comidas entregadas', t.total],
    ['Empresas', t.empresas],
    ...(d.gruposQr?.length ? [['Carnets grupales', d.gruposQr.length] as [string, number]] : []),
    ['Personas', t.personas],
    ...(!o.sinMontos ? [['Valor total ($)', r2(t.monto)] as [string, number]] : []),
    [],
  ];

  const inicioPorComida = resAoa.length;
  const conMontoCom = !o.sinMontos && !!d.conMontoPorComida;
  resAoa.push(conMontoCom ? ['CANTIDAD POR COMIDA', 'Cantidad', 'Precio unit.', 'Valor ($)'] : ['CANTIDAD POR COMIDA', 'Cantidad']);
  for (const m of d.comidas) {
    const row: (string | number)[] = [m.label, t.porComida[m.key] || 0];
    if (conMontoCom) {
      row.push(d.precioUnitPorComida?.[m.key] || '—', r2(d.montoPorComida?.[m.key] || 0));
    }
    resAoa.push(row);
  }
  const totComRow: (string | number)[] = ['TOTAL', t.total];
  if (conMontoCom) totComRow.push('—', r2(t.monto));
  resAoa.push(totComRow);

  let inicioHielo = -1;
  if (d.resumenHieloAgua && (d.conHielo || d.conAgua)) {
    resAoa.push([]);
    inicioHielo = resAoa.length;
    resAoa.push(['CONTROL HIELO Y AGUA', 'Llegaron', 'Empresa', 'Persona', 'Total despachado', 'Saldo']);
    if (d.conHielo) {
      const h = d.resumenHieloAgua.hielo;
      resAoa.push(['Bolsas de hielo', h.llegaron, h.despachadoEmpresa, h.despachadoPersona, h.despachado, h.saldo]);
    }
    if (d.conAgua) {
      const a = d.resumenHieloAgua.agua;
      resAoa.push(['Botellones de agua', a.llegaron, a.despachadoEmpresa, a.despachadoPersona, a.despachado, a.saldo]);
    }
  }

  let inicioDiario = -1;
  if (d.porDia && d.porDia.length >= 2) {
    resAoa.push([]);
    inicioDiario = resAoa.length;
    resAoa.push(!o.sinMontos ? ['ENTREGAS POR DÍA', 'Comidas', 'Valor ($)'] : ['ENTREGAS POR DÍA', 'Comidas']);
    for (const p of d.porDia) {
      resAoa.push(!o.sinMontos ? [dmy(p.fecha), p.total, r2(p.monto ?? 0)] : [dmy(p.fecha), p.total]);
    }
  }

  if (!o.sinAlcance) {
    resAoa.push([], ['ALCANCE DEL INFORME']);
    for (const l of alcanceEnPalabras(d.filtro, d.nombres ?? {})) {
      resAoa.push([l]);
    }
  }

  const wsResumen = XLSX.utils.aoa_to_sheet(resAoa);
  wsResumen['!cols'] = autoCols(resAoa);
  setStyle(wsResumen, 0, 0, STYLE_TITLE);
  setStyle(wsResumen, 1, 0, STYLE_SUBTITLE);
  setStyle(wsResumen, 3, 0, STYLE_HEADER);
  setStyle(wsResumen, 3, 1, STYLE_HEADER);
  for (let r = 4; r < inicioPorComida - 1; r++) {
    const isUsd = String(resAoa[r][0]).includes('($)');
    setStyle(wsResumen, r, 0, styleCell({ bold: true }));
    setStyle(wsResumen, r, 1, styleCell({ align: 'right', bold: true, numFmt: isUsd ? '$#,##0.00' : '#,##0' }));
  }
  const colsCom = conMontoCom ? 4 : 2;
  for (let c = 0; c < colsCom; c++) setStyle(wsResumen, inicioPorComida, c, STYLE_HEADER);
  for (let r = inicioPorComida + 1; r < inicioPorComida + 1 + d.comidas.length; r++) {
    const zebra = (r - inicioPorComida - 1) % 2 === 1;
    setStyle(wsResumen, r, 0, styleCell({ zebra }));
    setStyle(wsResumen, r, 1, styleCell({ align: 'right', zebra, numFmt: '#,##0' }));
    if (conMontoCom) {
      setStyle(wsResumen, r, 2, styleCell({ align: 'right', zebra }));
      setStyle(wsResumen, r, 3, styleCell({ align: 'right', zebra, numFmt: '$#,##0.00' }));
    }
  }
  const totComIdx = inicioPorComida + 1 + d.comidas.length;
  setStyle(wsResumen, totComIdx, 0, styleCell({ total: true }));
  setStyle(wsResumen, totComIdx, 1, styleCell({ align: 'right', total: true, numFmt: '#,##0' }));
  if (conMontoCom) {
    setStyle(wsResumen, totComIdx, 2, styleCell({ align: 'right', total: true }));
    setStyle(wsResumen, totComIdx, 3, styleCell({ align: 'right', total: true, numFmt: '$#,##0.00' }));
  }
  if (inicioHielo >= 0) {
    for (let c = 0; c < 6; c++) setStyle(wsResumen, inicioHielo, c, STYLE_HEADER);
  }
  if (inicioDiario >= 0) {
    const colsD = !o.sinMontos ? 3 : 2;
    for (let c = 0; c < colsD; c++) setStyle(wsResumen, inicioDiario, c, STYLE_SECTION);
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

  if (!o.sinEmpresas && d.gruposEmpresas.length > 0) {
    XLSX.utils.book_append_sheet(wb, construirHojaGrupos(d.gruposEmpresas, o, d.comidas, 'empresa'), 'Empresas');
  }
  if (d.gruposQr && d.gruposQr.length > 0) {
    XLSX.utils.book_append_sheet(wb, construirHojaGrupos(d.gruposQr, o, d.comidas, 'grupoQr'), 'Carnets Grupales');
  }
  if (!o.sinPersonas && d.gruposPersonas.length > 0) {
    XLSX.utils.book_append_sheet(
      wb,
      construirHojaGrupos(d.gruposPersonas, o, d.comidas, 'persona', d.cedulas, d.encargados),
      'Personas',
    );
  }
  if (!o.sinDetalle && d.lineas.length > 0) {
    const cols: ColumnaDetalle[] = columnasDetalle(o);
    const headers = cols.map((c) => TITULO_DETALLE[c]);
    const aoa: (string | number)[][] = [headers];
    for (const l of d.lineas) {
      aoa.push(cols.map((c) => {
        if (c === 'fecha') return dmy(l.fecha);
        if (c === 'hora') return l.hora || '—';
        if (c === 'quienRecibe') return l.quienRecibe;
        if (c === 'comida') return nombreDeOpcion(l.comida, l.plato) ?? (d.comidas.find((x) => x.key === l.comida)?.label ?? l.comida);
        if (c === 'cantidad') return l.cantidad;
        if (c === 'monto') return l.conPrecio ? r2(l.monto) : 'Sin precio';
        if (c === 'quien') return l.quien || '—';
        return l.nota || '';
      }));
    }
    const wsDet = XLSX.utils.aoa_to_sheet(aoa);
    wsDet['!cols'] = autoCols(aoa);
    for (let c = 0; c < headers.length; c++) setStyle(wsDet, 0, c, STYLE_HEADER);
    for (let r = 1; r < aoa.length; r++) {
      const zebra = (r - 1) % 2 === 1;
      cols.forEach((col, c) => {
        setStyle(wsDet, r, c, styleCell({
          align: col === 'cantidad' || col === 'monto' ? 'right' : 'left',
          zebra,
          numFmt: col === 'monto' ? '$#,##0.00' : col === 'cantidad' ? '#,##0' : undefined,
        }));
      });
    }
    XLSX.utils.book_append_sheet(wb, wsDet, 'Detalle');
  }

  return wb;
}

/** Genera los bytes del archivo .xlsx listos para guardar o descargar. */
export function generarBytesReporteComidaExcel(d: DatosReporteComidaExcel): Uint8Array {
  const wb = construirLibroReporteComidaExcel(d);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/** Descarga el archivo .xlsx en navegador (PC y móvil web). */
export function descargarReporteComidaExcel(
  d: DatosReporteComidaExcel,
  nombreBase: string,
): { ok: boolean; fileName: string; sheets: string[] } {
  const safe = String(nombreBase || 'Reporte_Comidas')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 115);
  const fileName = safe.endsWith('.xlsx') ? safe : `${safe}.xlsx`;
  const wb = construirLibroReporteComidaExcel(d);
  const sheets = [...wb.SheetNames];
  const doc: any = (globalThis as any).document;
  if (!doc || typeof doc.createElement !== 'function') {
    return { ok: false, fileName, sheets };
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const bytes = out instanceof Uint8Array ? out : new Uint8Array(out);
  const blob = new Blob([bytes as any], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a: any = doc.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  doc.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { a.remove(); } catch {}
    try { URL.revokeObjectURL(url); } catch {}
  }, 15000);
  return { ok: true, fileName, sheets };
}
