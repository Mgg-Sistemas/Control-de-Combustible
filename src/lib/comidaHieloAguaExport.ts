// Exportación PDF (HTML ejecutivo) y Excel (.xlsx) del módulo independiente de Hielo y Agua (26-dic-2026).
// Lógica pura (sin React ni Supabase) para probar directo en Node.
import * as XLSX from 'xlsx-js-style';
import {
  DiaHistoricoHieloAgua,
  GrupoCarnetHieloAgua,
  MovimientoHieloAgua,
  ResumenHieloAgua,
  etiquetaCortaHieloAgua,
} from './comidaHieloAgua';

const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const dmy = (iso: string) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso ?? '');
};

const horaCaracas = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-VE', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
};

const signo = (n: number) => (n > 0 ? `+${n}` : String(n));

export type DatosExportHieloAgua = {
  desde: string;
  hasta: string;
  resumen: ResumenHieloAgua;
  porCarnet: GrupoCarnetHieloAgua[];
  historicoDiario: DiaHistoricoHieloAgua[];
  movimientos: MovimientoHieloAgua[];
};

export const CSS_REPORTE_HIELO_AGUA = `
  h2{font-size:12.5px;margin:15px 0 6px;color:#16324F;padding-bottom:3px;border-bottom:1.5px solid #E2E8F0}
  .kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 12px}
  .kpi-card{border:1px solid #D8E0EA;border-radius:8px;padding:8px 10px;background:#F8FAFC}
  .kpi-card.pri{background:#16324F;border-color:#16324F;color:#fff}
  .kpi-lbl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;color:#64748B}
  .kpi-card.pri .kpi-lbl{color:#CBD5E1}
  .kpi-val{font-size:15px;font-weight:900;color:#0F172A;margin-top:2px;font-variant-numeric:tabular-nums}
  .kpi-card.pri .kpi-val{color:#fff}
  .kpi-sub{font-size:9px;color:#475569;margin-top:2px}
  .kpi-card.pri .kpi-sub{color:#E2E8F0}
  table{border-collapse:collapse;width:100%;font-size:10.5px;margin-bottom:8px}
  th,td{border:1px solid #D8E0EA;padding:5px 7px}
  th{background:#16324F;color:#fff;font-weight:700;text-align:center}
  tbody tr:nth-child(even) td{background:#F8FAFC}
  td.l,th.l{text-align:left} td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}
  tr.tot td{background:#EAF1FB !important;font-weight:800;color:#16324F;border-top:2px solid #16324F}
  .ok{color:#15803D;font-weight:800} .warn{color:#B45309;font-weight:800}
`;

export function cuerpoPdfHieloAgua(d: DatosExportHieloAgua): string {
  const { resumen: r } = d;
  const kpis = `
    <div class="kpi-grid">
      <div class="kpi-card pri">
        <div class="kpi-lbl">🧊 Hielo despachado</div>
        <div class="kpi-val">${r.hielo.despachado}</div>
        <div class="kpi-sub">Carnet ${r.hielo.despachadoCarnet} · Emp. ${r.hielo.despachadoEmpresa} · Cont. ${r.hielo.despachadoPersona - r.hielo.despachadoCarnet}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-lbl">🧊 Hielo llegaron / saldo</div>
        <div class="kpi-val">${r.hielo.llegaron} / <span class="${r.hielo.saldo >= 0 ? 'ok' : 'warn'}">${signo(r.hielo.saldo)}</span></div>
        <div class="kpi-sub">Bolsas de hielo</div>
      </div>
      <div class="kpi-card pri">
        <div class="kpi-lbl">💧 Agua despachada</div>
        <div class="kpi-val">${r.agua.despachado}</div>
        <div class="kpi-sub">Carnet ${r.agua.despachadoCarnet} · Emp. ${r.agua.despachadoEmpresa} · Cont. ${r.agua.despachadoPersona - r.agua.despachadoCarnet}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-lbl">💧 Agua llegaron / saldo</div>
        <div class="kpi-val">${r.agua.llegaron} / <span class="${r.agua.saldo >= 0 ? 'ok' : 'warn'}">${signo(r.agua.saldo)}</span></div>
        <div class="kpi-sub">Botellones / entregas</div>
      </div>
    </div>`;

  const secCarnet = d.porCarnet.length
    ? `<h2>👤 Consumo por carnet / persona (${d.porCarnet.length})</h2>
      <table>
        <thead><tr><th class="r">#</th><th class="l">Persona</th><th class="l">Cédula</th><th class="l">Empresa</th><th class="r">🧊 Hielo</th><th class="r">💧 Agua</th><th class="r">Total</th><th class="r">Días</th></tr></thead>
        <tbody>
          ${d.porCarnet.map((g, i) => `<tr><td class="r">${i + 1}</td><td class="l"><b>${esc(g.nombre)}</b></td><td class="l">${esc(g.cedula || '—')}</td><td class="l">${esc(g.empresa || '—')}</td><td class="r">${g.hielo}</td><td class="r">${g.agua}</td><td class="r"><b>${g.total}</b></td><td class="r">${g.dias}</td></tr>`).join('')}
          <tr class="tot"><td></td><td class="l">TOTAL</td><td></td><td></td><td class="r">${d.porCarnet.reduce((a, g) => a + g.hielo, 0)}</td><td class="r">${d.porCarnet.reduce((a, g) => a + g.agua, 0)}</td><td class="r">${d.porCarnet.reduce((a, g) => a + g.total, 0)}</td><td></td></tr>
        </tbody>
      </table>`
    : '';

  const secDiario = d.historicoDiario.length
    ? `<h2>📅 Histórico diario (${d.historicoDiario.length} día(s))</h2>
      <table>
        <thead><tr><th class="l">Fecha</th><th class="r">🧊 Llegaron</th><th class="r">🧊 Despachado</th><th class="r">🧊 Carnet</th><th class="r">🧊 Saldo</th><th class="r">💧 Llegaron</th><th class="r">💧 Despachado</th><th class="r">💧 Carnet</th><th class="r">💧 Saldo</th></tr></thead>
        <tbody>
          ${d.historicoDiario.map((x) => `<tr><td class="l"><b>${esc(dmy(x.fecha))}</b></td><td class="r">${x.hieloLlegaron}</td><td class="r">${x.hieloDespachado}</td><td class="r">${x.hieloCarnet}</td><td class="r ${x.hieloSaldo >= 0 ? 'ok' : 'warn'}">${signo(x.hieloSaldo)}</td><td class="r">${x.aguaLlegaron}</td><td class="r">${x.aguaDespachado}</td><td class="r">${x.aguaCarnet}</td><td class="r ${x.aguaSaldo >= 0 ? 'ok' : 'warn'}">${signo(x.aguaSaldo)}</td></tr>`).join('')}
          <tr class="tot"><td class="l">TOTAL</td><td class="r">${r.hielo.llegaron}</td><td class="r">${r.hielo.despachado}</td><td class="r">${r.hielo.despachadoCarnet}</td><td class="r">${signo(r.hielo.saldo)}</td><td class="r">${r.agua.llegaron}</td><td class="r">${r.agua.despachado}</td><td class="r">${r.agua.despachadoCarnet}</td><td class="r">${signo(r.agua.saldo)}</td></tr>
        </tbody>
      </table>`
    : '';

  return [kpis, secCarnet, secDiario].filter(Boolean).join('\n');
}

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
} as const;

const STYLE_HDR = {
  fill: { patternType: 'solid', fgColor: { rgb: '16324F' } },
  font: { bold: true, sz: 10, color: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'center', vertical: 'center' },
  border: BORDER_THIN,
} as const;

const STYLE_TOT = {
  fill: { patternType: 'solid', fgColor: { rgb: 'EAF1FB' } },
  font: { bold: true, sz: 10, color: { rgb: '16324F' } },
  alignment: { horizontal: 'right', vertical: 'center' },
  border: BORDER_THIN,
} as const;

function autoCols(aoa: unknown[][]) {
  const maxC = Math.max(0, ...aoa.map((r) => r.length));
  return Array.from({ length: maxC }, (_, c) => {
    let w = 10;
    for (const r of aoa) {
      const len = String(r[c] ?? '').length;
      if (len + 3 > w) w = Math.min(40, len + 3);
    }
    return { wch: w };
  });
}

function pintarTabla(ws: XLSX.WorkSheet, aoa: unknown[][], hdrRow: number, totRow = -1) {
  ws['!cols'] = autoCols(aoa);
  const cols = (aoa[hdrRow] ?? []).length;
  for (let c = 0; c < cols; c++) {
    const ref = XLSX.utils.encode_cell({ r: hdrRow, c });
    if (ws[ref]) ws[ref].s = STYLE_HDR;
  }
  if (totRow >= 0) {
    for (let c = 0; c < cols; c++) {
      const ref = XLSX.utils.encode_cell({ r: totRow, c });
      if (ws[ref]) ws[ref].s = STYLE_TOT;
    }
  }
}

export function construirLibroHieloAguaExcel(d: DatosExportHieloAgua): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const rango = d.desde === d.hasta ? dmy(d.desde) : `${dmy(d.desde)} al ${dmy(d.hasta)}`;

  // Hoja 1: Resumen + Histórico Diario
  const resAoa: (string | number)[][] = [
    ['CONTROL DE HIELO Y AGUA'],
    [`Período: ${rango}`],
    [],
    ['Concepto', 'Llegaron', 'Empresas', 'Carnet (Individual)', 'Contactos', 'Total Despachado', 'Saldo'],
    [
      'Bolsas de hielo',
      d.resumen.hielo.llegaron,
      d.resumen.hielo.despachadoEmpresa,
      d.resumen.hielo.despachadoCarnet,
      d.resumen.hielo.despachadoPersona - d.resumen.hielo.despachadoCarnet,
      d.resumen.hielo.despachado,
      d.resumen.hielo.saldo,
    ],
    [
      'Botellones de agua',
      d.resumen.agua.llegaron,
      d.resumen.agua.despachadoEmpresa,
      d.resumen.agua.despachadoCarnet,
      d.resumen.agua.despachadoPersona - d.resumen.agua.despachadoCarnet,
      d.resumen.agua.despachado,
      d.resumen.agua.saldo,
    ],
  ];
  const wsRes = XLSX.utils.aoa_to_sheet(resAoa);
  pintarTabla(wsRes, resAoa, 3);
  XLSX.utils.book_append_sheet(wb, wsRes, 'Resumen');

  // Hoja 2: Consumo por Carnet
  const carAoa: (string | number)[][] = [
    ['#', 'Persona', 'Cédula', 'Empresa', 'Hielo', 'Agua', 'Total', 'Días'],
    ...d.porCarnet.map((g, i) => [i + 1, g.nombre, g.cedula || '—', g.empresa || '—', g.hielo, g.agua, g.total, g.dias]),
    [
      '',
      'TOTAL',
      '',
      '',
      d.porCarnet.reduce((a, g) => a + g.hielo, 0),
      d.porCarnet.reduce((a, g) => a + g.agua, 0),
      d.porCarnet.reduce((a, g) => a + g.total, 0),
      '',
    ],
  ];
  const wsCar = XLSX.utils.aoa_to_sheet(carAoa);
  pintarTabla(wsCar, carAoa, 0, carAoa.length - 1);
  XLSX.utils.book_append_sheet(wb, wsCar, 'Por Carnet');

  // Hoja 3: Histórico Diario
  const diaAoa: (string | number)[][] = [
    ['Fecha', 'Hielo Llegaron', 'Hielo Despachado', 'Hielo Carnet', 'Hielo Saldo', 'Agua Llegaron', 'Agua Despachado', 'Agua Carnet', 'Agua Saldo'],
    ...d.historicoDiario.map((x) => [
      dmy(x.fecha),
      x.hieloLlegaron,
      x.hieloDespachado,
      x.hieloCarnet,
      x.hieloSaldo,
      x.aguaLlegaron,
      x.aguaDespachado,
      x.aguaCarnet,
      x.aguaSaldo,
    ]),
  ];
  const wsDia = XLSX.utils.aoa_to_sheet(diaAoa);
  pintarTabla(wsDia, diaAoa, 0);
  XLSX.utils.book_append_sheet(wb, wsDia, 'Histórico Diario');

  // Hoja 4: Movimientos
  const movAoa: (string | number)[][] = [
    ['Fecha', 'Hora', 'Origen', 'Tipo', 'Cantidad', 'Persona / Empresa', 'Detalle', 'Registró', 'Nota'],
    ...d.movimientos.filter((m) => !m.anulada).map((m) => [
      dmy(m.fecha),
      horaCaracas(m.horaIso),
      m.origen.toUpperCase(),
      etiquetaCortaHieloAgua(m.tipo).replace(/^[^\p{L}]+/u, ''),
      m.cantidad,
      m.titulo.replace(/^[^\p{L}\p{N}]+/u, ''),
      m.subtitulo,
      m.registradoPor || '—',
      m.nota || '',
    ]),
  ];
  const wsMov = XLSX.utils.aoa_to_sheet(movAoa);
  pintarTabla(wsMov, movAoa, 0);
  XLSX.utils.book_append_sheet(wb, wsMov, 'Movimientos');

  return wb;
}

export function generarBytesHieloAguaExcel(d: DatosExportHieloAgua): Uint8Array {
  const wb = construirLibroHieloAguaExcel(d);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

export function descargarHieloAguaExcel(d: DatosExportHieloAgua): { ok: boolean; fileName: string } {
  const rango = d.desde === d.hasta ? dmy(d.desde) : `${dmy(d.desde)}_a_${dmy(d.hasta)}`;
  const fileName = `Control_Hielo_y_Agua_${rango.replace(/\//g, '-')}.xlsx`;
  const doc: any = (globalThis as any).document;
  if (!doc || typeof doc.createElement !== 'function') return { ok: false, fileName };
  const bytes = generarBytesHieloAguaExcel(d);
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
