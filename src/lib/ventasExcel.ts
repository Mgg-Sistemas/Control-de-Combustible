// Exportación a Excel (.xlsx) del Historial de Ventas.
// Lógica pura (sin React ni Supabase) para poder probarla directo en Node
// (ver scripts/test-ventas-excel.mjs).
import * as XLSX from 'xlsx-js-style';
import {
  docKindLabel,
  etiquetaCobranzaVenta,
  metodoLabel,
  money,
  porCliente,
  totalesVentas,
  type VentaFiltro,
  type VentaItem,
  type VentaRow,
} from './ventas';

const dmy = (iso?: string | null): string => {
  const s = String(iso ?? '').slice(0, 10);
  const [a, m, d] = s.split('-');
  return a && m && d ? `${d}/${m}/${a}` : s || '—';
};

const n = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** Quita emojis decorativos al inicio para que filtrar/ordenar en Excel sea limpio. */
function limpiarEmoji(s: string): string {
  return String(s ?? '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
    .trim();
}

/** Resume los ítems/servicios de una venta en una sola celda legible. */
export function formatearItemsVentaExcel(items?: VentaItem[] | null): string {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return '—';
  return list
    .map((it) => {
      const qty = n(it.qty);
      const price = money(it.price);
      const unit = it.unit ? ` ${it.unit}` : '';
      const maq = it.maquina ? ` [${it.maquina}]` : '';
      return `${qty}${unit} × ${it.name || 'Ítem'} ($${price.toFixed(2)})${maq}`;
    })
    .join('; ');
}

const COBRANZA_LABEL: Record<string, string> = {
  todas: 'Todas',
  contado: 'Contado',
  credito: 'Crédito',
  por_cobrar_abierta: 'Por cobrar',
  abonada: 'Abonadas',
  cobrada: 'Cobradas',
  sin_enviar: 'Sin enviar',
};

/** Subtítulo legible con el rango de fechas y filtros activos aplicados. */
export function resumenFiltrosVentasExcel(
  filtro?: VentaFiltro | null,
  clienteNombre?: string | null,
): string {
  const f = filtro ?? {};
  const partes: string[] = [];
  const rango =
    f.desde || f.hasta
      ? `${f.desde ? dmy(f.desde) : 'Inicio'} a ${f.hasta ? dmy(f.hasta) : 'Hoy'}`
      : 'Todo el histórico';
  partes.push(`Período: ${rango}`);
  if (f.docKind && f.docKind !== 'todas') partes.push(`Documento: ${docKindLabel(f.docKind)}`);
  if (f.cobranza && f.cobranza !== 'todas') {
    partes.push(`Estado: ${COBRANZA_LABEL[f.cobranza] ?? f.cobranza}`);
  }
  if (f.metodo && f.metodo !== 'todos') partes.push(`Método: ${metodoLabel(f.metodo)}`);
  if (clienteNombre) partes.push(`Cliente: ${clienteNombre}`);
  if (f.texto && f.texto.trim()) partes.push(`Búsqueda: "${f.texto.trim()}"`);
  return partes.join(' · ');
}

/** Nombre limpio del archivo .xlsx según el rango de fechas. */
export function nombreArchivoVentasExcel(filtro?: VentaFiltro | null): string {
  const f = filtro ?? {};
  let sufijo = 'Todo';
  if (f.desde || f.hasta) {
    const a = f.desde ? dmy(f.desde).replace(/\//g, '-') : 'Inicio';
    const b = f.hasta ? dmy(f.hasta).replace(/\//g, '-') : 'Hoy';
    sufijo = `${a}_a_${b}`;
  }
  return `Historial_Ventas_${sufijo}`.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 115) + '.xlsx';
}

// ── Estilos ──────────────────────────────────────────────────────────────────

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
  border: {
    top: { style: 'thin', color: { rgb: '16324F' } },
    bottom: { style: 'thin', color: { rgb: '16324F' } },
    left: { style: 'thin', color: { rgb: '16324F' } },
    right: { style: 'thin', color: { rgb: '16324F' } },
  },
} as const;

const STYLE_TOTAL_TEXT = {
  fill: { patternType: 'solid', fgColor: { rgb: 'E2E8F0' } },
  font: { bold: true, sz: 10, color: { rgb: '0F172A' } },
  alignment: { horizontal: 'left', vertical: 'center' },
  border: {
    top: { style: 'medium', color: { rgb: '16324F' } },
    bottom: { style: 'medium', color: { rgb: '16324F' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  },
} as const;

const STYLE_TOTAL_NUM = {
  ...STYLE_TOTAL_TEXT,
  alignment: { horizontal: 'right', vertical: 'center' },
  numFmt: '#,##0.00',
} as const;

const STYLE_TOTAL_INT = {
  ...STYLE_TOTAL_TEXT,
  alignment: { horizontal: 'center', vertical: 'center' },
  numFmt: '#,##0',
} as const;

function cellStyle(opts: {
  align?: 'left' | 'center' | 'right';
  zebra?: boolean;
  numFmt?: string;
  bold?: boolean;
  wrap?: boolean;
}) {
  return {
    font: { sz: 10, bold: !!opts.bold, color: { rgb: '0F172A' } },
    fill: opts.zebra ? { patternType: 'solid', fgColor: { rgb: 'F8FAFC' } } : undefined,
    alignment: {
      horizontal: opts.align ?? 'left',
      vertical: 'center',
      wrapText: !!opts.wrap,
    },
    border: BORDER_THIN,
    numFmt: opts.numFmt,
  };
}

function setStyle(ws: XLSX.WorkSheet, r: number, c: number, style: any) {
  const ref = XLSX.utils.encode_cell({ r, c });
  if (!(ws as any)[ref]) (ws as any)[ref] = { t: 's', v: '' };
  (ws as any)[ref].s = style;
}

// ── Constructor del libro Excel (2 hojas: Detalle de Ventas + Resumen) ──────

export const COLUMNAS_DETALLE_VENTAS = [
  'N° Venta',
  'N° Documento',
  'Tipo Doc.',
  'Fecha',
  'Cliente',
  'C.I. / RIF',
  'Estado / Cobranza',
  'Método de pago',
  'Detalle de ítems / servicios',
  'Subtotal ($)',
  'IVA ($)',
  'Total ($)',
  'Tasa BCV',
  'Total Bs.',
  'Nota',
] as const;

export function construirLibroVentasExcel(
  rows: VentaRow[],
  opts?: { filtro?: VentaFiltro | null; clienteNombre?: string | null },
): XLSX.WorkBook {
  const list = rows ?? [];
  const subtitulo = `${resumenFiltrosVentasExcel(opts?.filtro, opts?.clienteNombre)} · ${list.length} venta(s)`;
  const tot = totalesVentas(list);
  const grupos = porCliente(list);

  // Totales acumulados adicionales (subtotal e IVA)
  let sumSubtotal = 0;
  let sumIva = 0;
  let sumTotal = 0;
  let sumBs = 0;

  // ── HOJA 1: DETALLE DE VENTAS ─────────────────────────────────────────────
  const detalleData: (string | number)[][] = [
    ['HISTORIAL DE VENTAS — DETALLE'],
    [subtitulo],
    [],
    [...COLUMNAS_DETALLE_VENTAS],
  ];

  list.forEach((v) => {
    const sub = money(v.subtotal ?? v.total);
    const iva = v.con_iva ? money(v.iva_monto) : 0;
    const total = money(v.total);
    const tasa = n(v.rate_bs);
    const totalBs = money(v.total_bs);

    sumSubtotal = money(sumSubtotal + sub);
    sumIva = money(sumIva + iva);
    sumTotal = money(sumTotal + total);
    sumBs = money(sumBs + totalBs);

    detalleData.push([
      v.code ?? '—',
      v.doc_number ?? '—',
      docKindLabel(v.doc_kind),
      dmy(v.sale_date),
      v.client_name ?? '—',
      v.client_doc ?? '',
      limpiarEmoji(etiquetaCobranzaVenta(v)),
      v.condicion === 'contado' ? metodoLabel(v.payment_method) : (v.payment_method ? metodoLabel(v.payment_method) : '—'),
      formatearItemsVentaExcel(v.items),
      sub,
      iva,
      total,
      tasa > 0 ? money(tasa) : 0,
      totalBs,
      v.note ?? '',
    ]);
  });

  // Fila de totales del detalle
  const totalRowIdx = detalleData.length;
  detalleData.push([
    'TOTALES',
    `${list.length} venta(s)`,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    sumSubtotal,
    sumIva,
    sumTotal,
    '',
    sumBs,
    '',
  ]);

  const wsDetalle = XLSX.utils.aoa_to_sheet(detalleData);
  (wsDetalle as any)['!cols'] = [
    { wch: 13 }, // N° Venta
    { wch: 15 }, // N° Documento
    { wch: 16 }, // Tipo Doc.
    { wch: 12 }, // Fecha
    { wch: 28 }, // Cliente
    { wch: 16 }, // C.I. / RIF
    { wch: 26 }, // Estado / Cobranza
    { wch: 19 }, // Método de pago
    { wch: 44 }, // Detalle de ítems / servicios
    { wch: 14 }, // Subtotal ($)
    { wch: 12 }, // IVA ($)
    { wch: 14 }, // Total ($)
    { wch: 12 }, // Tasa BCV
    { wch: 16 }, // Total Bs.
    { wch: 26 }, // Nota
  ];
  (wsDetalle as any)['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: COLUMNAS_DETALLE_VENTAS.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: COLUMNAS_DETALLE_VENTAS.length - 1 } },
  ];
  (wsDetalle as any)['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 8 }, { hpt: 26 }];

  setStyle(wsDetalle, 0, 0, STYLE_TITLE);
  setStyle(wsDetalle, 1, 0, STYLE_SUBTITLE);

  for (let c = 0; c < COLUMNAS_DETALLE_VENTAS.length; c++) {
    setStyle(wsDetalle, 3, c, STYLE_HEADER);
  }

  const numColsDetalle = new Set([9, 10, 11, 12, 13]);
  const centerColsDetalle = new Set([0, 1, 2, 3, 5]);
  for (let r = 4; r < totalRowIdx; r++) {
    const zebra = (r - 4) % 2 === 1;
    for (let c = 0; c < COLUMNAS_DETALLE_VENTAS.length; c++) {
      const isNum = numColsDetalle.has(c);
      const isCenter = centerColsDetalle.has(c);
      setStyle(
        wsDetalle,
        r,
        c,
        cellStyle({
          align: isNum ? 'right' : isCenter ? 'center' : 'left',
          zebra,
          numFmt: isNum ? '#,##0.00' : undefined,
          bold: c === 11,
          wrap: c === 8 || c === 14,
        }),
      );
    }
  }

  for (let c = 0; c < COLUMNAS_DETALLE_VENTAS.length; c++) {
    const isNum = c === 9 || c === 10 || c === 11 || c === 13;
    setStyle(wsDetalle, totalRowIdx, c, isNum ? STYLE_TOTAL_NUM : STYLE_TOTAL_TEXT);
  }

  // ── HOJA 2: RESUMEN (TOTALES GENERALES + DESGLOSE POR CLIENTE) ────────────
  const resumenData: (string | number)[][] = [
    ['HISTORIAL DE VENTAS — RESUMEN'],
    [subtitulo],
    [],
    ['TOTALES GENERALES', ''],
    ['Concepto', 'Valor'],
    ['Cantidad de ventas', tot.ventas],
    ['Total Ventas ($)', tot.usd],
    ['Total Contado ($)', tot.contado],
    ['Total Crédito ($)', tot.credito],
    ['Total IVA ($)', sumIva],
    ['Total Equivalente (Bs.)', tot.bs],
    [],
    ['DESGLOSE POR CLIENTE'],
    ['Cliente', 'C.I. / RIF', 'Ventas', 'Contado ($)', 'Crédito ($)', 'Total ($)', 'Total Bs.'],
  ];

  const clienteHeaderRow = 13;
  let cliSumVentas = 0;
  let cliSumContado = 0;
  let cliSumCredito = 0;
  let cliSumTotal = 0;
  let cliSumBs = 0;

  grupos.forEach((g) => {
    const contadoCli = money(g.usd - g.credito);
    const bsCli = money(g.ventas.reduce((s, v) => s + n(v.total_bs), 0));
    cliSumVentas += g.ventas.length;
    cliSumContado = money(cliSumContado + contadoCli);
    cliSumCredito = money(cliSumCredito + g.credito);
    cliSumTotal = money(cliSumTotal + g.usd);
    cliSumBs = money(cliSumBs + bsCli);

    resumenData.push([
      g.name || '—',
      g.doc || '',
      g.ventas.length,
      contadoCli,
      g.credito,
      g.usd,
      bsCli,
    ]);
  });

  const cliTotalRowIdx = resumenData.length;
  resumenData.push([
    'TOTAL',
    '',
    cliSumVentas,
    cliSumContado,
    cliSumCredito,
    cliSumTotal,
    cliSumBs,
  ]);

  const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
  (wsResumen as any)['!cols'] = [
    { wch: 34 }, // Cliente / Concepto
    { wch: 18 }, // C.I./RIF / Valor
    { wch: 11 }, // Ventas
    { wch: 15 }, // Contado ($)
    { wch: 15 }, // Crédito ($)
    { wch: 15 }, // Total ($)
    { wch: 18 }, // Total Bs.
  ];
  (wsResumen as any)['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 1 } },
    { s: { r: 12, c: 0 }, e: { r: 12, c: 6 } },
  ];
  (wsResumen as any)['!rows'] = [{ hpt: 24 }, { hpt: 18 }, { hpt: 8 }, { hpt: 22 }, { hpt: 22 }];

  setStyle(wsResumen, 0, 0, STYLE_TITLE);
  setStyle(wsResumen, 1, 0, STYLE_SUBTITLE);
  setStyle(wsResumen, 3, 0, STYLE_SECTION);
  setStyle(wsResumen, 4, 0, STYLE_HEADER);
  setStyle(wsResumen, 4, 1, STYLE_HEADER);

  for (let r = 5; r <= 10; r++) {
    const zebra = (r - 5) % 2 === 1;
    const isInt = r === 5;
    setStyle(wsResumen, r, 0, cellStyle({ align: 'left', zebra, bold: r === 6 }));
    setStyle(
      wsResumen,
      r,
      1,
      cellStyle({
        align: 'right',
        zebra,
        bold: r === 6,
        numFmt: isInt ? '#,##0' : '#,##0.00',
      }),
    );
  }

  setStyle(wsResumen, 12, 0, STYLE_SECTION);
  for (let c = 0; c <= 6; c++) {
    setStyle(wsResumen, clienteHeaderRow, c, STYLE_HEADER);
  }

  for (let r = clienteHeaderRow + 1; r < cliTotalRowIdx; r++) {
    const zebra = (r - clienteHeaderRow - 1) % 2 === 1;
    setStyle(wsResumen, r, 0, cellStyle({ align: 'left', zebra }));
    setStyle(wsResumen, r, 1, cellStyle({ align: 'center', zebra }));
    setStyle(wsResumen, r, 2, cellStyle({ align: 'center', zebra, numFmt: '#,##0' }));
    setStyle(wsResumen, r, 3, cellStyle({ align: 'right', zebra, numFmt: '#,##0.00' }));
    setStyle(wsResumen, r, 4, cellStyle({ align: 'right', zebra, numFmt: '#,##0.00' }));
    setStyle(wsResumen, r, 5, cellStyle({ align: 'right', zebra, bold: true, numFmt: '#,##0.00' }));
    setStyle(wsResumen, r, 6, cellStyle({ align: 'right', zebra, numFmt: '#,##0.00' }));
  }

  setStyle(wsResumen, cliTotalRowIdx, 0, STYLE_TOTAL_TEXT);
  setStyle(wsResumen, cliTotalRowIdx, 1, STYLE_TOTAL_TEXT);
  setStyle(wsResumen, cliTotalRowIdx, 2, STYLE_TOTAL_INT);
  setStyle(wsResumen, cliTotalRowIdx, 3, STYLE_TOTAL_NUM);
  setStyle(wsResumen, cliTotalRowIdx, 4, STYLE_TOTAL_NUM);
  setStyle(wsResumen, cliTotalRowIdx, 5, STYLE_TOTAL_NUM);
  setStyle(wsResumen, cliTotalRowIdx, 6, STYLE_TOTAL_NUM);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsDetalle, 'Detalle de Ventas');
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');
  return wb;
}

/** Genera los bytes del archivo .xlsx listos para guardar o descargar. */
export function generarBytesVentasExcel(
  rows: VentaRow[],
  opts?: { filtro?: VentaFiltro | null; clienteNombre?: string | null },
): Uint8Array {
  const wb = construirLibroVentasExcel(rows, opts);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/**
 * Descarga el archivo .xlsx en navegador (escritorio y móvil).
 * Usa timeout generoso en revokeObjectURL para no cortar descargas en iOS/Android.
 */
export function descargarVentasExcel(
  rows: VentaRow[],
  opts?: { filtro?: VentaFiltro | null; clienteNombre?: string | null },
): { ok: boolean; fileName: string; count: number } {
  const fileName = nombreArchivoVentasExcel(opts?.filtro);
  const d: any = (globalThis as any).document;
  if (!d || typeof d.createElement !== 'function') {
    return { ok: false, fileName, count: (rows ?? []).length };
  }
  const bytes = generarBytesVentasExcel(rows, opts);
  const blob = new Blob([bytes as any], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a: any = d.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  a.style.display = 'none';
  d.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { a.remove(); } catch {}
    try { URL.revokeObjectURL(url); } catch {}
  }, 15000);
  return { ok: true, fileName, count: (rows ?? []).length };
}
