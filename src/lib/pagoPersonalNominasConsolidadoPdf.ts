// ============================================================================
// 📊 REPORTE GENERAL CONSOLIDADO DE NÓMINAS SELECCIONADAS — PAGO A PERSONAL
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// que el PDF consolidado de múltiples períodos/nóminas seleccionados coincida
// al centavo en USD, Bolívares (respetando la tasa de cada período) y % de
// participación, siguiendo el mismo modelo ejecutivo de Distribución de Comida.
// ============================================================================
import { StaffPayFolder, StaffPayPeriod } from '../types/database';
import { escHtmlNomina } from './horasExtrasNomina';
import { calcularVesDesdeUsd, fmtMontoVes, fmtTasaCambio } from './nominaBimonetario';
import {
  EMPRESAS_MEMBRETE_PAGO,
  empresaEfectivaReportePago,
  logosReportePagoPersonal,
  type EmpresaMembretePago,
} from './pagoPersonalReportePdf';
import { cmpText, norm } from './text';

export type ModoConsolidadoNominas = 'resumido' | 'detallado';
export type OrdenConsolidadoNominas = 'monto_desc' | 'fecha_desc' | 'alfabetico';

export type FilaNominaConsolidada = {
  id: string;
  name: string;
  folderId: string | null;
  folderName: string;
  folderColor: string;
  periodType: StaffPayPeriod['period_type'];
  mode: StaffPayPeriod['mode'];
  dateFrom: string;
  dateTo: string;
  status: StaffPayPeriod['status'];
  totalUsd: number;
  tasa: number | null;
  totalVes: number | null;
  pct: number;
};

export type ResumenCarpetaConsolidada = {
  key: string;
  label: string;
  color: string;
  cantidad: number;
  totalUsd: number;
  totalVes: number;
  conTasaCount: number;
  pct: number;
};

const PALETA_NOMINAS = [
  '#2563EB', // azul
  '#7C3AED', // violeta
  '#0891B2', // cian
  '#D97706', // ámbar
  '#16A34A', // verde
  '#DC2626', // rojo
  '#4F46E5', // índigo
  '#0D9488', // teal
  '#DB2777', // fucsia
  '#EA580C', // naranja
  '#65A30D', // lima
  '#475569', // pizarra
];

const TYPE_LABEL: Record<string, string> = { dia: 'Día', semana: 'Semana', quincena: 'Quincena' };
const MODE_LABEL: Record<string, string> = { hora: 'Por hora', dia: 'Por día', semana: 'Por semana' };
const STATUS_LABEL: Record<string, string> = { borrador: 'Borrador', aprobada: 'Aprobada', pagada: 'Pagada' };

const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const usd = (n: number) =>
  `$${round2(Number(n) || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtPct = (parte: number, todo: number) => {
  if (!todo || todo <= 0) return '0,00%';
  const pct = (Math.max(0, Number(parte) || 0) / todo) * 100;
  return `${pct.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
};

const fmtDMY = (iso?: string | null) => {
  const [y, m, d] = String(iso || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : (iso || '—');
};

/** Filtra períodos en el selector del modal por búsqueda, carpeta y estado. */
export function filtrarPeriodosParaConsolidado(params: {
  periods: readonly StaffPayPeriod[];
  folderById: ReadonlyMap<string, StaffPayFolder>;
  query: string;
  folderFilter: 'todas' | 'sueltos' | string;
  statusFilter: 'todos' | StaffPayPeriod['status'];
}): StaffPayPeriod[] {
  const { periods, folderById, query, folderFilter, statusFilter } = params;
  const nq = norm(query).trim();
  return periods.filter((p) => {
    const f = p.folder_id ? folderById.get(p.folder_id) : null;
    const activa = f && !f.archived ? f : null;
    if (folderFilter === 'sueltos' && activa) return false;
    if (folderFilter !== 'todas' && folderFilter !== 'sueltos' && activa?.id !== folderFilter) return false;
    if (statusFilter !== 'todos' && p.status !== statusFilter) return false;
    if (nq) {
      const hay = norm(
        `${p.name} ${activa?.name ?? ''} ${fmtDMY(p.date_from)} ${fmtDMY(p.date_to)} ${STATUS_LABEL[p.status] ?? p.status} ${TYPE_LABEL[p.period_type] ?? ''}`,
      );
      if (!hay.includes(nq)) return false;
    }
    return true;
  });
}

export const CSS_CONSOLIDADO_NOMINAS = `
  .foot{margin-top:10px;padding-top:6px}
  .pp-emp-banner{margin:0 0 8px;padding:6px 10px;border:1px solid #C9D2DC;border-left:4px solid #16324F;border-radius:5px;background:#F1F5F9;font-size:10.5px;color:#16324F;font-weight:800;letter-spacing:.3px}
  .pp-emp-banner span{color:#475569;font-weight:700;margin-right:6px}
  .ch-kpis{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 9px}
  .ch-kpi{flex:1 1 110px;min-width:105px;border:1px solid #C9D2DC;border-top:3px solid #16324F;border-radius:6px;padding:6px 8px;background:#FAFBFD}
  .ch-kpi.pri{border-top-color:#1E3A5F;background:#F1F5F9}
  .ch-kpi .v{font-size:14.5px;font-weight:800;color:#16324F;line-height:1.15;font-variant-numeric:tabular-nums}
  .ch-kpi .v.bs{color:#0F766E;font-size:11.8px;white-space:nowrap}
  .ch-kpi .l{font-size:7.6px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.3px;margin-top:2px}
  .ch-kpi .s{font-size:7.8px;color:#475569;margin-top:2px}
  .ch-bar-wrap{margin:4px 0 9px;padding:7px 10px;border:1px solid #C9D2DC;border-radius:6px;background:#FAFBFD;break-inside:avoid;page-break-inside:avoid}
  .ch-bar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:#E2E8F0;gap:2px}
  .ch-bar-seg{height:100%}
  .ch-bar-leg{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:6px;font-size:8px;color:#334155;font-weight:700}
  .ch-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:middle;flex-shrink:0}
  .ch .nom-cell{display:inline-flex;align-items:flex-start;gap:5px}
  .ch .nom-cell .ch-dot{margin-right:0;margin-top:3px}
  .ch .nom-folder{font-size:7.6px;color:#64748B;font-weight:600;margin-top:1px}
  .ch h2{font-size:12px;color:#16324F;margin:10px 0 4px;border-bottom:2px solid #16324F;padding-bottom:2px;page-break-after:avoid}
  .ch table{width:100%;border-collapse:collapse;font-size:8.9px;margin-bottom:7px}
  .ch th,.ch td{border:1px solid #C9D2DC;padding:4px 6px;text-align:left;vertical-align:middle}
  .ch th{background:#16324F;color:#FFFFFF;font-size:7.8px;letter-spacing:.3px;white-space:nowrap}
  .ch th.r,.ch td.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .ch td.c,.ch th.c{text-align:center;white-space:nowrap}
  .ch td.nw{white-space:nowrap}
  .ch tr:nth-child(even) td{background:#FAFBFD}
  .ch tr.tot td{background:#16324F;color:#FFFFFF;font-weight:800}
  .ch .bs-txt{color:#0F766E;font-weight:700}
  .ch tr.tot .bs-txt{color:#A7F3D0}
  .ch .st-badge{display:inline-block;padding:1.5px 6px;border-radius:999px;font-size:7.5px;font-weight:800;letter-spacing:.2px}
  .ch .st-pagada{background:#DCFCE7;color:#166534;border:1px solid #86EFAC}
  .ch .st-aprobada{background:#DBEAFE;color:#1E40AF;border:1px solid #93C5FD}
  .ch .st-borrador{background:#FEF3C7;color:#92400E;border:1px solid #FCD34D}
  .ch .pct-wrap{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;width:100%}
  .ch .pct-track{display:inline-block;width:34px;height:5px;border-radius:999px;background:#E2E8F0;overflow:hidden;vertical-align:middle}
  .ch .pct-fill{display:block;height:100%;border-radius:999px}
  .ch .sub-txt{font-size:7.6px;color:#64748B;font-weight:400}
  .ch .nota{font-size:8.2px;color:#475569;margin:4px 0 6px}
  .ch .empty{padding:14px;border:1px dashed #CBD5E1;border-radius:6px;text-align:center;color:#64748B;font-size:10px}
`;

export type OpcionesConsolidadoNominasPdf = {
  modo?: ModoConsolidadoNominas;
  empresaMembrete?: EmpresaMembretePago;
  orden?: OrdenConsolidadoNominas;
  tituloPersonalizado?: string;
  ocultarEnCero?: boolean;
};

export type DatosConsolidadoNominasPdf = {
  periods: readonly StaffPayPeriod[];
  folderById: ReadonlyMap<string, StaffPayFolder>;
  resolverTasa: (p: StaffPayPeriod) => number | null;
  empresaBase: string;
  opciones?: OpcionesConsolidadoNominasPdf;
};

export function construirReporteConsolidadoNominasPdf(d: DatosConsolidadoNominasPdf): {
  title: string;
  subtitle: string;
  body: string;
  extraCss: string;
  logos: { bcv: boolean; sos: boolean; golden: boolean };
  fileName: string;
  filas: FilaNominaConsolidada[];
  carpetasResumen: ResumenCarpetaConsolidada[];
  totalGeneralUsd: number;
  totalGeneralVes: number;
  conTasaCount: number;
  porcentajesPorId: Record<string, number>;
} {
  const modo: ModoConsolidadoNominas = d.opciones?.modo === 'detallado' ? 'detallado' : 'resumido';
  const empresaMembrete: EmpresaMembretePago = d.opciones?.empresaMembrete ?? 'periodo';
  const orden: OrdenConsolidadoNominas = d.opciones?.orden ?? 'monto_desc';
  const ocultarEnCero = Boolean(d.opciones?.ocultarEnCero);
  const tituloCustom = String(d.opciones?.tituloPersonalizado ?? '').trim();
  const empresaMostrar = empresaEfectivaReportePago(empresaMembrete, d.empresaBase);

  let lista = [...d.periods];
  if (ocultarEnCero) {
    lista = lista.filter((p) => round2(Number(p.total_amount) || 0) > 0);
  }

  lista.sort((a, b) => {
    if (orden === 'alfabetico') return cmpText(a.name, b.name);
    if (orden === 'fecha_desc') {
      const fa = String(a.date_to || a.date_from || '');
      const fb = String(b.date_to || b.date_from || '');
      if (fb !== fa) return fb.localeCompare(fa);
      return cmpText(a.name, b.name);
    }
    const ua = round2(Number(a.total_amount) || 0);
    const ub = round2(Number(b.total_amount) || 0);
    if (ub !== ua) return ub - ua;
    return cmpText(a.name, b.name);
  });

  const totalGeneralUsd = round2(lista.reduce((s, p) => s + (Number(p.total_amount) || 0), 0));

  let totalGeneralVes = 0;
  let conTasaCount = 0;
  let dateFromMin: string | null = null;
  let dateToMax: string | null = null;
  const tasasDistintas = new Set<string>();
  const porcentajesPorId: Record<string, number> = {};

  const filas: FilaNominaConsolidada[] = lista.map((p) => {
    const f = p.folder_id ? d.folderById.get(p.folder_id) : null;
    const activa = f && !f.archived ? f : null;
    const amt = round2(Number(p.total_amount) || 0);
    const tasa = d.resolverTasa(p);
    let ves: number | null = null;
    if (tasa && tasa > 0) {
      ves = calcularVesDesdeUsd(amt, tasa);
      totalGeneralVes += ves;
      conTasaCount += 1;
      tasasDistintas.add(fmtTasaCambio(tasa));
    }
    if (p.date_from && (!dateFromMin || p.date_from < dateFromMin)) dateFromMin = p.date_from;
    if (p.date_to && (!dateToMax || p.date_to > dateToMax)) dateToMax = p.date_to;
    const pct = totalGeneralUsd > 0 ? round2((amt / totalGeneralUsd) * 100) : 0;
    porcentajesPorId[p.id] = pct;

    return {
      id: p.id,
      name: p.name,
      folderId: activa?.id ?? null,
      folderName: activa?.name ?? 'Sin carpeta',
      folderColor: activa?.color || '#1E3A5F',
      periodType: p.period_type,
      mode: p.mode,
      dateFrom: p.date_from,
      dateTo: p.date_to,
      status: p.status,
      totalUsd: amt,
      tasa: tasa && tasa > 0 ? tasa : null,
      totalVes: ves,
      pct,
    };
  });

  totalGeneralVes = round2(totalGeneralVes);

  // Resumen por carpeta (para bloque Detallado y KPI de carpetas)
  const mapCarp = new Map<string, Omit<ResumenCarpetaConsolidada, 'pct'>>();
  for (const r of filas) {
    const key = r.folderId ?? '__sueltos__';
    const cur = mapCarp.get(key) ?? {
      key,
      label: r.folderName,
      color: r.folderColor,
      cantidad: 0,
      totalUsd: 0,
      totalVes: 0,
      conTasaCount: 0,
    };
    cur.cantidad += 1;
    cur.totalUsd = round2(cur.totalUsd + r.totalUsd);
    if (r.totalVes !== null) {
      cur.totalVes = round2(cur.totalVes + r.totalVes);
      cur.conTasaCount += 1;
    }
    mapCarp.set(key, cur);
  }
  const carpetasResumen: ResumenCarpetaConsolidada[] = [...mapCarp.values()]
    .map((c) => ({
      ...c,
      pct: totalGeneralUsd > 0 ? round2((c.totalUsd / totalGeneralUsd) * 100) : 0,
    }))
    .sort((a, b) => (b.totalUsd !== a.totalUsd ? b.totalUsd - a.totalUsd : cmpText(a.label, b.label)));

  const foundEmp = EMPRESAS_MEMBRETE_PAGO.find((e) => e.key === empresaMembrete);
  const sufArchivo = foundEmp && foundEmp.archivo ? ` - ${foundEmp.archivo}` : '';
  const tagModo = modo === 'detallado' ? 'Detallado' : 'Resumido';
  const baseNombreArch = tituloCustom || `Consolidado Nominas (${tagModo})`;
  const fileName = `${baseNombreArch}${sufArchivo} (${filas.length})`;

  const title = tituloCustom
    ? `📊 ${tituloCustom}`
    : modo === 'detallado'
      ? '📊 Reporte Consolidado de Nóminas (Detallado)'
      : '📊 Reporte Consolidado de Nóminas';

  const rangoTxt = dateFromMin && dateToMax ? `${fmtDMY(dateFromMin)} → ${fmtDMY(dateToMax)}` : '';
  const tasaSubTxt =
    tasasDistintas.size === 1
      ? ` · Tasa: ${[...tasasDistintas][0]}`
      : tasasDistintas.size > 1
        ? ` · ${tasasDistintas.size} tasas distintas`
        : '';

  const subtitle = `${empresaMostrar} · ${filas.length} nómina(s) seleccionada(s)${rangoTxt ? ` · ${rangoTxt}` : ''}${tasaSubTxt}`;

  const bannerEmpresa = empresaMembrete !== 'periodo'
    ? `<div class="pp-emp-banner"><span>🏢 ${empresaMembrete === 'ambas' ? 'EMPRESAS:' : 'EMPRESA:'}</span>${escHtmlNomina(empresaMostrar)}</div>`
    : '';

  if (filas.length === 0) {
    return {
      title,
      subtitle,
      body: `<div class="ch">${bannerEmpresa}<div class="empty">No hay nóminas seleccionadas para consolidar.</div></div>`,
      extraCss: CSS_CONSOLIDADO_NOMINAS,
      logos: logosReportePagoPersonal(empresaMembrete),
      fileName,
      filas: [],
      carpetasResumen: [],
      totalGeneralUsd: 0,
      totalGeneralVes: 0,
      conTasaCount: 0,
      porcentajesPorId,
    };
  }

  const colores = filas.map((_, idx) => PALETA_NOMINAS[idx % PALETA_NOMINAS.length]);
  const lider = filas.slice().sort((a, b) => b.totalUsd - a.totalUsd)[0];
  const promNomina = round2(totalGeneralUsd / filas.length);
  const hayBs = conTasaCount > 0;
  const hayCarpetasVariadas = carpetasResumen.length > 1;
  const pagadasCnt = filas.filter((f) => f.status === 'pagada').length;
  const aprobadasCnt = filas.filter((f) => f.status === 'aprobada').length;
  const borradoresCnt = filas.filter((f) => f.status === 'borrador').length;
  const estadosResumenTxt = [
    pagadasCnt ? `${pagadasCnt} pagada(s)` : '',
    aprobadasCnt ? `${aprobadasCnt} aprobada(s)` : '',
    borradoresCnt ? `${borradoresCnt} borrador(es)` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  // 1. Tarjetas KPI (exactamente el mismo estilo visual de Distribución de Comida)
  const kpis: string[] = [
    `<div class="ch-kpi pri">
      <div class="v">${usd(totalGeneralUsd)}</div>
      <div class="l">💵 Total consolidado (USD)</div>
      <div class="s">${rangoTxt || 'Nóminas seleccionadas'}</div>
    </div>`,
  ];

  if (hayBs) {
    const notaTasaKpi =
      tasasDistintas.size === 1
        ? `Tasa común: ${[...tasasDistintas][0]}`
        : `Según tasa individual (${conTasaCount}/${filas.length})`;
    kpis.push(
      `<div class="ch-kpi pri">
        <div class="v bs">${fmtMontoVes(totalGeneralVes)}</div>
        <div class="l">💱 Total consolidado (Bs)</div>
        <div class="s">${escHtmlNomina(notaTasaKpi)}</div>
      </div>`,
    );
  }

  kpis.push(
    `<div class="ch-kpi">
      <div class="v">${filas.length}</div>
      <div class="l">📋 Nóminas seleccionadas</div>
      <div class="s">${escHtmlNomina(estadosResumenTxt)}</div>
    </div>`,
    hayCarpetasVariadas
      ? `<div class="ch-kpi">
          <div class="v">${carpetasResumen.length}</div>
          <div class="l">📁 Carpetas incluidas</div>
          <div class="s">Prom. ${usd(promNomina)} / nómina</div>
        </div>`
      : `<div class="ch-kpi">
          <div class="v">${usd(promNomina)}</div>
          <div class="l">⚖️ Promedio por nómina</div>
          <div class="s">📁 ${escHtmlNomina(carpetasResumen[0]?.label ?? 'Sin carpeta')}</div>
        </div>`,
  );

  if (lider && totalGeneralUsd > 0) {
    kpis.push(
      `<div class="ch-kpi">
        <div class="v">${fmtPct(lider.totalUsd, totalGeneralUsd)}</div>
        <div class="l">🏆 Mayor participación</div>
        <div class="s">${escHtmlNomina(lider.name)} · ${usd(lider.totalUsd)}</div>
      </div>`,
    );
  }

  // 2. Barra proporcional + leyenda
  const segsBar = filas
    .map((r, idx) => (r.totalUsd > 0 ? `<div class="ch-bar-seg" style="flex:${r.totalUsd};background:${colores[idx]}"></div>` : ''))
    .filter(Boolean)
    .join('');

  const leyendasBar = filas
    .map((r, idx) =>
      `<span><i class="ch-dot" style="background:${colores[idx]}"></i>${escHtmlNomina(r.name)}: <b>${usd(r.totalUsd)}</b> (${fmtPct(r.totalUsd, totalGeneralUsd)})</span>`,
    )
    .join('');

  const bloqueBarra = `
    <h2>📊 Distribución porcentual por nómina</h2>
    <div class="ch-bar-wrap">
      ${segsBar ? `<div class="ch-bar">${segsBar}</div>` : '<div class="sub-txt">Todas las nóminas seleccionadas están en $0,00.</div>'}
      <div class="ch-bar-leg">${leyendasBar}</div>
    </div>
  `;

  // 3. Tabla principal de nóminas seleccionadas
  const mostrarColTasa = hayBs && (modo === 'detallado' || tasasDistintas.size > 1);
  const filasHtml = filas
    .map((r, idx) => {
      const col = colores[idx];
      const pctNum = totalGeneralUsd > 0 ? Math.min(100, Math.max(0, (r.totalUsd / totalGeneralUsd) * 100)) : 0;
      const pctStr = fmtPct(r.totalUsd, totalGeneralUsd);
      const stCls = r.status === 'pagada' ? 'st-pagada' : r.status === 'aprobada' ? 'st-aprobada' : 'st-borrador';
      const stTxt = STATUS_LABEL[r.status] ?? r.status;
      const folderLine = hayCarpetasVariadas || r.folderId
        ? `<div class="nom-folder">📁 ${escHtmlNomina(r.folderName)}</div>`
        : '';
      return `<tr>
        <td class="r">${idx + 1}</td>
        <td>
          <span class="nom-cell">
            <i class="ch-dot" style="background:${col}"></i>
            <span><b>${escHtmlNomina(r.name)}</b>${folderLine}</span>
          </span>
        </td>
        <td class="nw">
          <b>${fmtDMY(r.dateFrom)} → ${fmtDMY(r.dateTo)}</b>
          <div class="sub-txt">${escHtmlNomina(TYPE_LABEL[r.periodType] ?? r.periodType)} · ${escHtmlNomina(MODE_LABEL[r.mode] ?? r.mode)}</div>
        </td>
        <td class="c"><span class="st-badge ${stCls}">${escHtmlNomina(stTxt)}</span></td>
        ${mostrarColTasa ? `<td class="r nw">${r.tasa ? escHtmlNomina(fmtTasaCambio(r.tasa)) : '—'}</td>` : ''}
        <td class="r"><b>${usd(r.totalUsd)}</b></td>
        ${hayBs ? `<td class="r bs-txt">${r.totalVes !== null ? fmtMontoVes(r.totalVes) : '—'}</td>` : ''}
        <td class="r">
          <div class="pct-wrap">
            <span class="pct-track"><span class="pct-fill" style="width:${pctNum.toFixed(1)}%;background:${col}"></span></span>
            <b>${pctStr}</b>
          </div>
        </td>
      </tr>`;
    })
    .join('');

  const leftSpan = 3 + (mostrarColTasa ? 1 : 0);
  const tablaPrincipal = `
    <h2>📋 Consolidado de nóminas seleccionadas (${filas.length})</h2>
    <table>
      <thead>
        <tr>
          <th class="r">#</th>
          <th>Nómina / Período</th>
          <th>Fechas / Modalidad</th>
          <th class="c">Estado</th>
          ${mostrarColTasa ? '<th class="r">Tasa aplicada</th>' : ''}
          <th class="r">Total (USD)</th>
          ${hayBs ? '<th class="r">Total (Bs)</th>' : ''}
          <th class="r">Participación (%)</th>
        </tr>
      </thead>
      <tbody>
        ${filasHtml}
        <tr class="tot">
          <td></td>
          <td colspan="${leftSpan}">TOTAL GENERAL CONSOLIDADO (${filas.length} NÓMINA(S))</td>
          <td class="r">${usd(totalGeneralUsd)}</td>
          ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(totalGeneralVes)}</td>` : ''}
          <td class="r">${totalGeneralUsd > 0 ? '100,00%' : '0,00%'}</td>
        </tr>
      </tbody>
    </table>
    <div class="nota">
      ℹ️ Cada porcentaje representa la participación de la nómina sobre el <b>Total General Consolidado (${usd(totalGeneralUsd)})</b> de las nóminas seleccionadas.${
        hayBs ? ' El equivalente en Bolívares respeta la tasa configurada en cada período (o tasa BCV vigente si no tenía tasa fijada).' : ''
      }
    </div>
  `;

  // 4. Bloques adicionales del modo Detallado: Resumen por Carpeta + Resumen por Estado
  let bloqueDetallado = '';
  if (modo === 'detallado') {
    const filasCarp = carpetasResumen
      .map((c, idx) => {
        const col = c.color || PALETA_NOMINAS[idx % PALETA_NOMINAS.length];
        const pctNum = totalGeneralUsd > 0 ? Math.min(100, Math.max(0, (c.totalUsd / totalGeneralUsd) * 100)) : 0;
        return `<tr>
          <td class="r">${idx + 1}</td>
          <td><span class="nom-cell"><i class="ch-dot" style="background:${col}"></i><b>📁 ${escHtmlNomina(c.label)}</b></span></td>
          <td class="r">${c.cantidad}</td>
          <td class="r"><b>${usd(c.totalUsd)}</b></td>
          ${hayBs ? `<td class="r bs-txt">${c.conTasaCount > 0 ? fmtMontoVes(c.totalVes) : '—'}</td>` : ''}
          <td class="r">
            <div class="pct-wrap">
              <span class="pct-track"><span class="pct-fill" style="width:${pctNum.toFixed(1)}%;background:${col}"></span></span>
              <b>${fmtPct(c.totalUsd, totalGeneralUsd)}</b>
            </div>
          </td>
        </tr>`;
      })
      .join('');

    const estadosLista = (['pagada', 'aprobada', 'borrador'] as const)
      .map((st) => {
        const sub = filas.filter((f) => f.status === st);
        if (!sub.length) return null;
        const sUsd = round2(sub.reduce((a, b) => a + b.totalUsd, 0));
        const sVes = round2(sub.reduce((a, b) => a + (b.totalVes ?? 0), 0));
        const sConTasa = sub.filter((b) => b.totalVes !== null).length;
        const stCls = st === 'pagada' ? 'st-pagada' : st === 'aprobada' ? 'st-aprobada' : 'st-borrador';
        return `<tr>
          <td><span class="st-badge ${stCls}">${escHtmlNomina(STATUS_LABEL[st])}</span></td>
          <td class="r">${sub.length}</td>
          <td class="r"><b>${usd(sUsd)}</b></td>
          ${hayBs ? `<td class="r bs-txt">${sConTasa > 0 ? fmtMontoVes(sVes) : '—'}</td>` : ''}
          <td class="r"><b>${fmtPct(sUsd, totalGeneralUsd)}</b></td>
        </tr>`;
      })
      .filter(Boolean)
      .join('');

    bloqueDetallado = `
      <h2>📁 Resumen consolidado por carpeta (${carpetasResumen.length})</h2>
      <table>
        <thead>
          <tr>
            <th class="r">#</th>
            <th>Carpeta</th>
            <th class="r">Nóminas</th>
            <th class="r">Total (USD)</th>
            ${hayBs ? '<th class="r">Total (Bs)</th>' : ''}
            <th class="r">Participación (%)</th>
          </tr>
        </thead>
        <tbody>
          ${filasCarp}
          <tr class="tot">
            <td></td>
            <td>TOTAL GENERAL (${carpetasResumen.length} CARPETA(S))</td>
            <td class="r">${filas.length}</td>
            <td class="r">${usd(totalGeneralUsd)}</td>
            ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(totalGeneralVes)}</td>` : ''}
            <td class="r">${totalGeneralUsd > 0 ? '100,00%' : '0,00%'}</td>
          </tr>
        </tbody>
      </table>

      <h2>📌 Resumen por estado de nómina</h2>
      <table>
        <thead>
          <tr>
            <th>Estado</th>
            <th class="r">Nóminas</th>
            <th class="r">Total (USD)</th>
            ${hayBs ? '<th class="r">Total (Bs)</th>' : ''}
            <th class="r">Participación (%)</th>
          </tr>
        </thead>
        <tbody>
          ${estadosLista}
          <tr class="tot">
            <td>TOTAL GENERAL</td>
            <td class="r">${filas.length}</td>
            <td class="r">${usd(totalGeneralUsd)}</td>
            ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(totalGeneralVes)}</td>` : ''}
            <td class="r">${totalGeneralUsd > 0 ? '100,00%' : '0,00%'}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  return {
    title,
    subtitle,
    body: `<div class="ch">
      ${bannerEmpresa}
      <div class="ch-kpis">${kpis.join('')}</div>
      ${bloqueBarra}
      ${tablaPrincipal}
      ${bloqueDetallado}
    </div>`,
    extraCss: CSS_CONSOLIDADO_NOMINAS,
    logos: logosReportePagoPersonal(empresaMembrete),
    fileName,
    filas,
    carpetasResumen,
    totalGeneralUsd,
    totalGeneralVes,
    conTasaCount,
    porcentajesPorId,
  };
}
