// Exportación a Excel (.xlsx) del Resumen OC y SV (28-dic-2026) — Fiscal en Bs (Bruto + Impuestos + Neto + Retención + Factura + columnas reordenables).
import * as XLSX from 'xlsx-js-style';
import {
  columnasVisiblesResumenOcSv,
  fmtFechaCortaDmy,
  formatearMaterialesTexto,
  ordenarFilasResumenOcSv,
  resumirTotalesOcSv,
  type ColumnaResumenOcSv,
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

interface ExcelColSpec {
  header: string;
  width: number;
  align: 'left' | 'center' | 'right';
  isNum?: boolean;
  boldRow?: boolean;
  kind?: 'codigo' | 'factura' | 'retencion' | 'netoBs' | 'netoUsd';
  value: (f: FilaResumenOcSv) => string | number;
  totalValue?: (tot: ReturnType<typeof resumirTotalesOcSv>) => string | number;
}

function specsParaColumna(col: ColumnaResumenOcSv): ExcelColSpec[] {
  switch (col) {
    case 'codigo':
      return [{ header: 'Código OC - SV', width: 16, align: 'left', boldRow: true, kind: 'codigo', value: (f) => f.codigo }];
    case 'fechaPago':
      return [{ header: 'Fecha de pago', width: 14, align: 'center', value: (f) => (f.fechaPago ? fmtFechaCortaDmy(f.fechaPago) : '') }];
    case 'proveedor':
      return [{ header: 'Nombre proveedor', width: 30, align: 'left', value: (f) => f.proveedor }];
    case 'rif':
      return [{ header: 'RIF - CI', width: 16, align: 'center', value: (f) => f.proveedorRif || '' }];
    case 'materiales':
      return [{ header: 'Materiales / Detalle', width: 46, align: 'left', value: (f) => formatearMaterialesTexto(f.materiales) }];
    case 'brutoBs':
      return [{ header: 'Monto Bruto (Bs)', width: 17, align: 'right', isNum: true, value: (f) => r2(f.netoBs), totalValue: (t) => r2(t.totalNetoBs) }];
    case 'impuestosBs':
      return [
        { header: '¿Impuestos?', width: 12, align: 'center', value: (f) => (f.llevaIva ? 'Sí' : 'No') },
        { header: 'Detalle Imp.', width: 14, align: 'center', value: (f) => (f.llevaIva ? (f.impuestoLabel || `IVA ${f.alicuotaIva}%`) : 'No') },
        { header: 'Impuestos (Bs)', width: 17, align: 'right', isNum: true, value: (f) => r2(f.ivaBs), totalValue: (t) => r2(t.totalIvaBs) },
      ];
    case 'netoBs':
      return [{ header: 'Monto Neto (Bs)', width: 17, align: 'right', isNum: true, boldRow: true, kind: 'netoBs', value: (f) => r2(f.totalBs), totalValue: (t) => r2(t.totalBs) }];
    case 'brutoUsd':
      return [{ header: 'Monto Bruto (USD)', width: 17, align: 'right', isNum: true, value: (f) => r2(f.netoUsd), totalValue: (t) => r2(t.totalNetoUsd) }];
    case 'impuestosUsd':
      return [{ header: 'Impuestos (USD)', width: 17, align: 'right', isNum: true, value: (f) => r2(f.ivaUsd), totalValue: (t) => r2(t.totalIvaUsd) }];
    case 'netoUsd':
      return [{ header: 'Monto Neto (USD)', width: 17, align: 'right', isNum: true, boldRow: true, kind: 'netoUsd', value: (f) => r2(f.totalUsd), totalValue: (t) => r2(t.totalUsd) }];
    case 'retencion':
      return [{
        header: 'Retención',
        width: 13,
        align: 'center',
        kind: 'retencion',
        value: (f) => (f.tieneRetencion ? `Sí${f.retencionPct ? ` (${f.retencionPct}%)` : ''}` : 'No'),
        totalValue: (t) => `${t.conRetencionCount} ret.`,
      }];
    case 'factura':
      return [
        {
          header: 'Factura',
          width: 12,
          align: 'center',
          kind: 'factura',
          value: (f) => (f.estadoFactura === 'con_factura' ? 'Sí' : 'No'),
          totalValue: (t) => `${t.conFacturaCount} fact.`,
        },
        {
          header: 'N° Factura / Obs.',
          width: 24,
          align: 'left',
          value: (f) => {
            const refReq = f.codigoOrigen && f.codigoOrigen !== f.codigo ? `Ref: ${f.codigoOrigen}` : '';
            const facInfo =
              f.estadoFactura === 'con_factura'
                ? (f.numeroFactura || '')
                : f.estadoFactura === 'justificada'
                  ? `Justificada: ${f.facturaMotivo || ''}`
                  : '';
            return [facInfo, refReq].filter(Boolean).join(' · ');
          },
        },
      ];
    case 'status':
      return [{ header: 'Status', width: 24, align: 'center', value: (f) => f.statusLabel }];
  }
}

export function construirLibroResumenOcSvExcel(
  filas: ReadonlyArray<FilaResumenOcSv>,
  op: OpcionesSalidaResumenOcSv,
): XLSX.WorkBook {
  const filasOrd = ordenarFilasResumenOcSv(filas, op.ordenarPor ?? 'codigo');
  const tot = resumirTotalesOcSv(filasOrd);
  const incMat = Boolean(op.incluirMateriales);
  const incUsd = Boolean(op.incluirUsd);
  const orderedCols = columnasVisiblesResumenOcSv(op.ordenColumnas, { incluirMateriales: incMat, incluirUsd: incUsd });
  const specs: ExcelColSpec[] = orderedCols.flatMap(specsParaColumna);
  const headers = specs.map((s) => s.header);

  const aoa: any[][] = [
    ['RESUMEN DE ÓRDENES DE COMPRA (OC) Y SERVICIOS (SV)'],
    [`Período: ${op.periodoLabel} | Empresa: ${op.empresaLabel}${op.filtrosTexto ? ` | ${op.filtrosTexto}` : ''}`],
    [
      `TOTAL GENERAL — MONTO NETO (CON IMPUESTOS INCLUIDOS): Bs ${r2(tot.totalBs).toFixed(2)} (Monto Bruto: Bs ${r2(tot.totalNetoBs).toFixed(2)} + Impuestos: Bs ${r2(tot.totalIvaBs).toFixed(2)})${incUsd ? ` | USD: $ ${r2(tot.totalUsd).toFixed(2)}` : ''} | Con factura: ${tot.conFacturaCount} | Sin factura: ${tot.sinFacturaCount + tot.justificadaCount} | Con retención: ${tot.conRetencionCount}`,
    ],
    [],
    headers,
  ];

  for (const f of filasOrd) {
    aoa.push(specs.map((s) => s.value(f)));
  }

  let labelPlaced = false;
  const totalRow: any[] = specs.map((s) => {
    if (s.totalValue) return s.totalValue(tot);
    if (!labelPlaced && !s.isNum) {
      labelPlaced = true;
      return `TOTAL (${tot.total}):`;
    }
    return '';
  });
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
  for (let c = 0; c < specs.length; c++) {
    setCellStyle(ws, headerRowIdx, c, HEADER_STYLE);
  }

  filasOrd.forEach((f, idx) => {
    const r = headerRowIdx + 1 + idx;
    const zebra = idx % 2 === 1;
    specs.forEach((s, c) => {
      let fg: string | undefined;
      let bold = Boolean(s.boldRow);
      if (s.kind === 'factura') {
        fg = f.estadoFactura === 'con_factura' ? '15803D' : 'B91C1C';
        bold = true;
      } else if (s.kind === 'retencion') {
        fg = f.tieneRetencion ? '15803D' : '64748B';
        bold = f.tieneRetencion;
      }
      setCellStyle(ws, r, c, cellStyle({
        align: s.align,
        bold,
        zebra,
        numFmt: s.isNum ? '#,##0.00' : undefined,
        fg,
      }));
    });
  });

  const totR = headerRowIdx + 1 + filasOrd.length;
  specs.forEach((s, c) => {
    setCellStyle(ws, totR, c, cellStyle({
      align: s.isNum ? 'right' : s.kind === 'factura' || s.kind === 'retencion' ? 'center' : 'left',
      total: true,
      numFmt: s.isNum ? '#,##0.00' : undefined,
    }));
  });

  ws['!cols'] = specs.map((s) => ({ wch: s.width }));

  ws['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: headerRowIdx, c: 0 },
      e: { r: headerRowIdx + filasOrd.length, c: specs.length - 1 },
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
