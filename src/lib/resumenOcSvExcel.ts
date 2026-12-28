// Exportación a Excel (.xlsx) del Resumen OC y SV (28-dic-2026) — Fiscal en Bs (Neto + IVA + Retención + Factura).
import * as XLSX from 'xlsx-js-style';
import {
  fmtFechaCortaDmy,
  formatearMaterialesTexto,
  resumirTotalesOcSv,
  type FilaResumenOcSv,
  type OpcionesSalidaResumenOcSv,
} from './resumenOcSv';

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

const BORDER = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
} as const;

const HEADER_STYLE = {
  fill: { patternType: 'solid', fgColor: { rgb: '0A2540' } },
  font: { bold: true, sz: 10, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: BORDER,
} as const;

function cellStyle(opts: { align?: 'left' | 'right' | 'center'; bold?: boolean; zebra?: boolean; numFmt?: string; total?: boolean; fg?: string }) {
  return {
    font: { bold: !!opts.bold || !!opts.total, sz: 10, color: { rgb: opts.fg ?? (opts.total ? '0A2540' : '0F172A') } },
    fill: opts.total
      ? { patternType: 'solid', fgColor: { rgb: 'E0F2FE' } }
      : opts.zebra
        ? { patternType: 'solid', fgColor: { rgb: 'F8FAFC' } }
        : undefined,
    alignment: { horizontal: opts.align ?? 'left', vertical: 'center', wrapText: true },
    border: BORDER,
    ...(opts.numFmt ? { numFmt: opts.numFmt } : {}),
  };
}

function setCellStyle(ws: XLSX.WorkSheet, r: number, c: number, style: any) {
  const addr = XLSX.utils.encode_cell({ r, c });
  if (!ws[addr]) ws[addr] = { t: 's', v: '' };
  ws[addr].s = style;
}

export function construirLibroResumenOcSvExcel(
  filas: ReadonlyArray<FilaResumenOcSv>,
  op: OpcionesSalidaResumenOcSv,
): XLSX.WorkBook {
  const tot = resumirTotalesOcSv(filas);
  const incMat = Boolean(op.incluirMateriales);
  const incUsd = Boolean(op.incluirUsd);

  const headers: string[] = [
    'Código OC - SV',
    'Fecha de pago',
    'Status',
    'Nombre proveedor',
    'RIF - CI',
    ...(incMat ? ['Materiales / Detalle'] : []),
    'Monto Neto (Bs)',
    '¿Impuestos?',
    'Detalle Imp.',
    'Impuestos (Bs)',
    'Total c/Imp. (Bs)',
    ...(incUsd ? ['Neto (USD)', 'Impuestos (USD)', 'Total (USD)'] : []),
    'Retención',
    'Factura',
    'N° Factura / Obs.',
  ];

  const aoa: any[][] = [
    ['RESUMEN DE ÓRDENES DE COMPRA (OC) Y SERVICIOS (SV)'],
    [`Período: ${op.periodoLabel} | Empresa: ${op.empresaLabel}${op.filtrosTexto ? ` | ${op.filtrosTexto}` : ''}`],
    [
      `TOTAL GENERAL (CON IMPUESTOS INCLUIDOS): Bs ${r2(tot.totalBs).toFixed(2)} (Neto: Bs ${r2(tot.totalNetoBs).toFixed(2)} + Impuestos: Bs ${r2(tot.totalIvaBs).toFixed(2)})${incUsd ? ` | USD: $ ${r2(tot.totalUsd).toFixed(2)}` : ''} | Con factura: ${tot.conFacturaCount} | Sin factura: ${tot.sinFacturaCount + tot.justificadaCount} | Con retención: ${tot.conRetencionCount}`,
    ],
    [],
    headers,
  ];

  for (const f of filas) {
    aoa.push([
      f.codigo,
      f.fechaPago ? fmtFechaCortaDmy(f.fechaPago) : '',
      f.statusLabel,
      f.proveedor,
      f.proveedorRif || '',
      ...(incMat ? [formatearMaterialesTexto(f.materiales)] : []),
      r2(f.netoBs),
      f.llevaIva ? 'Sí' : 'No',
      f.llevaIva ? (f.impuestoLabel || `IVA ${f.alicuotaIva}%`) : 'No',
      r2(f.ivaBs),
      r2(f.totalBs),
      ...(incUsd ? [r2(f.netoUsd), r2(f.ivaUsd), r2(f.totalUsd)] : []),
      f.tieneRetencion ? `Sí${f.retencionPct ? ` (${f.retencionPct}%)` : ''}` : 'No',
      f.estadoFactura === 'con_factura' ? 'Sí' : 'No',
      f.estadoFactura === 'con_factura' ? (f.numeroFactura || '') : f.estadoFactura === 'justificada' ? `Justificada: ${f.facturaMotivo || ''}` : '',
    ]);
  }

  const idxNetoBs = headers.indexOf('Monto Neto (Bs)');
  const idxIvaBs = headers.indexOf('Impuestos (Bs)');
  const idxTotBs = headers.indexOf('Total c/Imp. (Bs)');
  const idxNetoUsd = headers.indexOf('Neto (USD)');
  const idxIvaUsd = headers.indexOf('Impuestos (USD)');
  const idxTotUsd = headers.indexOf('Total (USD)');
  const idxRet = headers.indexOf('Retención');
  const idxFac = headers.indexOf('Factura');

  const totalRow: any[] = new Array(headers.length).fill('');
  totalRow[idxNetoBs - 1] = `TOTAL (${tot.total}):`;
  totalRow[idxNetoBs] = r2(tot.totalNetoBs);
  totalRow[idxIvaBs] = r2(tot.totalIvaBs);
  totalRow[idxTotBs] = r2(tot.totalBs);
  if (incUsd) {
    totalRow[idxNetoUsd] = r2(tot.totalNetoUsd);
    totalRow[idxIvaUsd] = r2(tot.totalIvaUsd);
    totalRow[idxTotUsd] = r2(tot.totalUsd);
  }
  aoa.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: headers.length - 1 } },
  ];

  setCellStyle(ws, 0, 0, { font: { bold: true, sz: 14, color: { rgb: '0A2540' } }, alignment: { horizontal: 'left', vertical: 'center' } });
  setCellStyle(ws, 1, 0, { font: { italic: true, sz: 10, color: { rgb: '475569' } }, alignment: { horizontal: 'left', vertical: 'center' } });
  setCellStyle(ws, 2, 0, { font: { bold: true, sz: 10.5, color: { rgb: 'FFFFFF' } }, fill: { patternType: 'solid', fgColor: { rgb: '0A2540' } }, alignment: { horizontal: 'left', vertical: 'center' } });

  const headerRowIdx = 4;
  for (let c = 0; c < headers.length; c++) {
    setCellStyle(ws, headerRowIdx, c, HEADER_STYLE);
  }

  const numCols = new Set([idxNetoBs, idxIvaBs, idxTotBs, idxNetoUsd, idxIvaUsd, idxTotUsd].filter((i) => i >= 0));
  const ctrCols = new Set([1, 2, 4, headers.indexOf('¿Impuestos?'), headers.indexOf('Detalle Imp.'), idxRet, idxFac].filter((i) => i >= 0));

  filas.forEach((f, idx) => {
    const r = headerRowIdx + 1 + idx;
    const zebra = idx % 2 === 1;
    for (let c = 0; c < headers.length; c++) {
      let align: 'left' | 'right' | 'center' = 'left';
      let numFmt: string | undefined;
      let fg: string | undefined;
      let bold = c === 0;
      if (ctrCols.has(c)) align = 'center';
      if (numCols.has(c)) {
        align = 'right';
        numFmt = '#,##0.00';
        bold = c === idxTotBs || c === idxTotUsd;
      }
      if (c === idxFac) {
        fg = f.estadoFactura === 'con_factura' ? '15803D' : 'B91C1C';
        bold = true;
      }
      if (c === idxRet) {
        fg = f.tieneRetencion ? '15803D' : '64748B';
        bold = f.tieneRetencion;
      }
      setCellStyle(ws, r, c, cellStyle({ align, bold, zebra, numFmt, fg }));
    }
  });

  const totR = headerRowIdx + 1 + filas.length;
  for (let c = 0; c < headers.length; c++) {
    const isNum = numCols.has(c);
    const isLbl = c === idxNetoBs - 1;
    setCellStyle(ws, totR, c, cellStyle({
      align: isNum || isLbl ? 'right' : 'left',
      total: true,
      numFmt: isNum ? '#,##0.00' : undefined,
    }));
  }

  ws['!cols'] = headers.map((h) => {
    if (h === 'Código OC - SV') return { wch: 16 };
    if (h === 'Fecha de pago') return { wch: 14 };
    if (h === 'Status') return { wch: 24 };
    if (h === 'Nombre proveedor') return { wch: 30 };
    if (h === 'RIF - CI') return { wch: 16 };
    if (h === 'Materiales / Detalle') return { wch: 46 };
    if (h === '¿Impuestos?') return { wch: 12 };
    if (h === 'Detalle Imp.') return { wch: 14 };
    if (h === 'Retención' || h === 'Factura') return { wch: 12 };
    if (h === 'N° Factura / Obs.') return { wch: 22 };
    return { wch: 17 };
  });

  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRowIdx, c: 0 },
      e: { r: headerRowIdx + filas.length, c: headers.length - 1 },
    }),
  };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen OC y SV');
  return wb;
}

export function descargarResumenOcSvExcel(
  filas: ReadonlyArray<FilaResumenOcSv>,
  op: OpcionesSalidaResumenOcSv,
  nombreBase: string,
): { ok: boolean; fileName: string } {
  const safe = String(nombreBase || 'Resumen_OC_SV')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 115);
  const fileName = safe.endsWith('.xlsx') ? safe : `${safe}.xlsx`;
  const wb = construirLibroResumenOcSvExcel(filas, op);
  const doc: any = (globalThis as any).document;
  if (!doc || typeof doc.createElement !== 'function') {
    return { ok: false, fileName };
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
  return { ok: true, fileName };
}
