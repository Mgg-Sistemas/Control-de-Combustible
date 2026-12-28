// Exportación a Excel (.xlsx) del Resumen OC y SV (28-dic-2026).
import * as XLSX from 'xlsx-js-style';
import {
  etiquetaFacturaResumen,
  etiquetaTipoResumen,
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
  const incBs = Boolean(op.incluirBs);

  const headers: string[] = [
    'Tipo',
    'Código',
    'Fecha',
    'Empresa',
    'Proveedor',
    'RIF',
    ...(incMat ? ['Materiales / Detalle'] : []),
    'Status',
    'Factura',
    'N° Factura',
    'Monto (USD)',
    ...(incBs ? ['Monto (Bs)'] : []),
  ];

  const aoa: any[][] = [
    ['RESUMEN DE ÓRDENES (OC) Y SERVICIOS (SV)'],
    [`Período: ${op.periodoLabel} | Empresa: ${op.empresaLabel}${op.filtrosTexto ? ` | ${op.filtrosTexto}` : ''}`],
    [
      `Total: ${tot.total} ($ ${r2(tot.totalUsd).toFixed(2)}) | OC/REQ/CD: ${tot.ocCount} | SV: ${tot.svCount} | Con factura: ${tot.conFacturaCount} | Sin factura: ${tot.sinFacturaCount}${tot.justificadaCount > 0 ? ` | Justificadas: ${tot.justificadaCount}` : ''}`,
    ],
    [],
    headers,
  ];

  for (const f of filas) {
    aoa.push([
      etiquetaTipoResumen(f.tipo),
      f.codigo,
      fmtFechaCortaDmy(f.fecha),
      f.empresaNombre,
      f.proveedor,
      f.proveedorRif || '',
      ...(incMat ? [formatearMaterialesTexto(f.materiales)] : []),
      f.statusLabel,
      f.estadoFactura === 'con_factura' ? 'Sí' : f.estadoFactura === 'justificada' ? 'Justificada' : 'No',
      f.estadoFactura === 'con_factura' ? (f.numeroFactura || '') : f.estadoFactura === 'justificada' ? (f.facturaMotivo || '') : '',
      r2(f.montoUsd),
      ...(incBs ? [r2(Number(f.montoBs) || 0)] : []),
    ]);
  }

  const totalRow: any[] = new Array(headers.length).fill('');
  const idxUsd = headers.indexOf('Monto (USD)');
  totalRow[idxUsd - 1] = `TOTAL (${tot.total}):`;
  totalRow[idxUsd] = r2(tot.totalUsd);
  if (incBs) {
    totalRow[idxUsd + 1] = r2(tot.totalBs);
  }
  aoa.push(totalRow);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: headers.length - 1 } },
  ];

  // Estilos encabezado y título
  setCellStyle(ws, 0, 0, { font: { bold: true, sz: 14, color: { rgb: '0A2540' } }, alignment: { horizontal: 'left', vertical: 'center' } });
  setCellStyle(ws, 1, 0, { font: { italic: true, sz: 10, color: { rgb: '475569' } }, alignment: { horizontal: 'left', vertical: 'center' } });
  setCellStyle(ws, 2, 0, { font: { bold: true, sz: 10, color: { rgb: '0369A1' } }, alignment: { horizontal: 'left', vertical: 'center' } });

  const headerRowIdx = 4;
  for (let c = 0; c < headers.length; c++) {
    setCellStyle(ws, headerRowIdx, c, HEADER_STYLE);
  }

  const idxFactura = headers.indexOf('Factura');
  const idxTipo = 0;
  const idxFecha = 2;
  const idxStatus = headers.indexOf('Status');
  const idxMat = headers.indexOf('Materiales / Detalle');

  filas.forEach((f, idx) => {
    const r = headerRowIdx + 1 + idx;
    const zebra = idx % 2 === 1;
    for (let c = 0; c < headers.length; c++) {
      let align: 'left' | 'right' | 'center' = 'left';
      let numFmt: string | undefined;
      let fg: string | undefined;
      let bold = c === 1;
      if (c === idxTipo || c === idxFecha || c === idxStatus || c === idxFactura) align = 'center';
      if (c === idxUsd || (incBs && c === idxUsd + 1)) {
        align = 'right';
        numFmt = '#,##0.00';
        bold = true;
      }
      if (c === idxFactura) {
        fg = f.estadoFactura === 'con_factura' ? '15803D' : f.estadoFactura === 'justificada' ? 'B45309' : 'B91C1C';
        bold = true;
      }
      setCellStyle(ws, r, c, cellStyle({ align, bold, zebra, numFmt, fg }));
    }
  });

  const totR = headerRowIdx + 1 + filas.length;
  for (let c = 0; c < headers.length; c++) {
    const isNum = c === idxUsd || (incBs && c === idxUsd + 1);
    const isLbl = c === idxUsd - 1;
    setCellStyle(ws, totR, c, cellStyle({
      align: isNum || isLbl ? 'right' : 'left',
      total: true,
      numFmt: isNum ? '#,##0.00' : undefined,
    }));
  }

  // Anchos de columna cómodos
  ws['!cols'] = headers.map((h, i) => {
    if (i === idxTipo) return { wch: 7 };
    if (h === 'Código') return { wch: 15 };
    if (h === 'Fecha') return { wch: 12 };
    if (h === 'Empresa') return { wch: 22 };
    if (h === 'Proveedor') return { wch: 30 };
    if (h === 'RIF') return { wch: 16 };
    if (i === idxMat) return { wch: 46 };
    if (h === 'Status') return { wch: 20 };
    if (h === 'Factura') return { wch: 13 };
    if (h === 'N° Factura') return { wch: 20 };
    if (h === 'Monto (USD)') return { wch: 15 };
    return { wch: 18 };
  });

  // AutoFilter en la tabla
  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRowIdx, c: 0 },
      e: { r: headerRowIdx + filas.length, c: headers.length - 1 },
    }),
  };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen OC y SV');
  // Evitar warning de unused en caso de futuro uso
  void etiquetaFacturaResumen;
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
