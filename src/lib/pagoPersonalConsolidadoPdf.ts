// ============================================================================
// 📊 REPORTE GENERAL CONSOLIDADO POR EMPRESAS / GRUPOS — CONTROL DE PAGO A PERSONAL
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// que el PDF consolidado refleje con exactitud los montos USD/Bs, cantidad de
// personal y distribución porcentual (%) de cada empresa/grupo seleccionado,
// siguiendo el mismo modelo ejecutivo del informe de Distribución de Comida.
// ============================================================================
import { StaffPayItem, StaffPayPeriod } from '../types/database';
import {
  devengadoTotalOf,
  escHtmlNomina,
  sumarLineasNomina,
  type StatusPeriodoNomina,
} from './horasExtrasNomina';
import { calcularVesDesdeUsd, fmtMontoVes, fmtTasaCambio } from './nominaBimonetario';
import { GrupoApartadoConfig } from './nominaGrupos';
import {
  EMPRESAS_MEMBRETE_PAGO,
  empresaEfectivaReportePago,
  logosReportePagoPersonal,
  nombreEmpresaNominaDe,
  type EmpresaMembretePago,
} from './pagoPersonalReportePdf';
import { esDesincorporado, pasaFiltroEstado } from './staffPayEstado';
import { cmpText } from './text';

export type ModoConsolidadoEmpresas = 'resumido' | 'detallado';
export type CriterioAgrupacionConsolidado = 'grupos' | 'empresa_ficha';
export type OrdenConsolidadoEmpresas = 'monto_desc' | 'alfabetico';

export type CargoConsolidado = {
  cargo: string;
  personas: number;
  conPago: number;
  totalUsd: number;
};

export type GrupoConsolidadoNomina = {
  id: string;
  label: string;
  color: string;
  esGrupoApartado: boolean;
  personas: number;
  conPago: number;
  devengadoUsd: number;
  bonosUsd: number;
  deduccionesUsd: number;
  totalUsd: number;
  cargos: CargoConsolidado[];
};

const PALETA_CONSOLIDADO = [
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

/**
 * Agrupa los renglones de un período en buckets disjuntos (sin duplicar a nadie):
 * - Criterio `'grupos'`: Plantilla base + cada grupo apartado configurado (Carbozulia,
 *   Seguridad, Operadores de Maquinaria, Alimentación, CDT-Segregadores, Puerto Ordaz,
 *   Choferes de Camiones, Nómina CDT, Personal-Criba, Trituradora, Construcción, etc.)
 *   + Inactivos/Desincorporados (solo si hay renglones desincorporados en el período).
 * - Criterio `'empresa_ficha'`: agrupa por `employees.payroll_company_id` → `payroll_companies.name`.
 */
export function construirGruposConsolidadoNomina(params: {
  items: readonly StaffPayItem[];
  mode: StaffPayPeriod['mode'];
  status?: StaffPayPeriod['status'];
  criterio: CriterioAgrupacionConsolidado;
  gruposConfig: readonly GrupoApartadoConfig[];
  statusById: Map<string, string>;
  statusLoaded: boolean;
  grupoById: Map<string, string>;
  empresaDe: (it: StaffPayItem) => string;
  cargoOf: (cargo?: string | null) => string;
}): GrupoConsolidadoNomina[] {
  const {
    items,
    mode,
    status = 'borrador',
    criterio,
    gruposConfig,
    statusById,
    statusLoaded,
    grupoById,
    empresaDe,
    cargoOf,
  } = params;
  const stPeriodo = (status ?? 'borrador') as StatusPeriodoNomina;

  type Acc = {
    id: string;
    label: string;
    color: string;
    esGrupoApartado: boolean;
    items: StaffPayItem[];
  };
  const mapa = new Map<string, Acc>();

  const ensure = (id: string, label: string, color: string, esGrupoApartado: boolean): Acc => {
    let cur = mapa.get(id);
    if (!cur) {
      cur = { id, label, color, esGrupoApartado, items: [] };
      mapa.set(id, cur);
    }
    return cur;
  };

  if (criterio === 'grupos') {
    // Creamos primero todos los grupos configurados para mantener su orden y color
    // (incluyendo los que estén en 0 si el usuario los quiere ver en el selector).
    gruposConfig.forEach((g, idx) => {
      ensure(g.id, g.label, g.color || PALETA_CONSOLIDADO[idx % PALETA_CONSOLIDADO.length], true);
    });

    const gruposIds = gruposConfig.map((g) => g.id);

    for (const it of items) {
      let matchedId: string | null = null;
      for (const gid of gruposIds) {
        if (pasaFiltroEstado(it.employee_id, gid, statusById, statusLoaded, grupoById)) {
          matchedId = gid;
          break;
        }
      }
      if (matchedId) {
        mapa.get(matchedId)!.items.push(it);
        continue;
      }
      if (pasaFiltroEstado(it.employee_id, 'plantilla', statusById, statusLoaded, grupoById)) {
        ensure('plantilla', 'Plantilla base', '#1E3A5F', false).items.push(it);
        continue;
      }
      const stEmp = it.employee_id ? statusById.get(it.employee_id) : undefined;
      if (esDesincorporado(stEmp)) {
        ensure('inactivos', 'Inactivos / Desincorporados', '#64748B', false).items.push(it);
      } else {
        ensure('otros_estado', 'Otro estado', '#94A3B8', false).items.push(it);
      }
    }
  } else {
    let colorIdx = 0;
    for (const it of items) {
      const emp = nombreEmpresaNominaDe(empresaDe(it));
      const key = `emp:${emp}`;
      if (!mapa.has(key)) {
        ensure(key, emp, PALETA_CONSOLIDADO[colorIdx % PALETA_CONSOLIDADO.length], true);
        colorIdx++;
      }
      mapa.get(key)!.items.push(it);
    }
  }

  // Convertimos cada bucket en su resumen con totales exactos y desglose por cargo.
  const resultado: GrupoConsolidadoNomina[] = [];
  for (const acc of mapa.values()) {
    let devengadoUsd = 0;
    let bonosUsd = 0;
    let deduccionesUsd = 0;
    let totalUsd = 0;
    let conPago = 0;
    const byCargo = new Map<string, { personas: number; conPago: number; totalUsd: number }>();

    for (const it of acc.items) {
      const dev = devengadoTotalOf(it, mode, stPeriodo);
      const bon = sumarLineasNomina(it.bonos);
      const ded = sumarLineasNomina(it.deducciones);
      const tot = round2(Number(it.total) || 0);
      devengadoUsd += dev;
      bonosUsd += bon;
      deduccionesUsd += ded;
      totalUsd += tot;
      if (tot > 0) conPago++;

      const c = cargoOf(it.cargo);
      const curC = byCargo.get(c) ?? { personas: 0, conPago: 0, totalUsd: 0 };
      curC.personas += 1;
      if (tot > 0) curC.conPago += 1;
      curC.totalUsd = round2(curC.totalUsd + tot);
      byCargo.set(c, curC);
    }

    const cargos: CargoConsolidado[] = [...byCargo.entries()]
      .map(([cargo, v]) => ({ cargo, ...v }))
      .sort((a, b) => (b.totalUsd !== a.totalUsd ? b.totalUsd - a.totalUsd : cmpText(a.cargo, b.cargo)));

    resultado.push({
      id: acc.id,
      label: acc.label,
      color: acc.color,
      esGrupoApartado: acc.esGrupoApartado,
      personas: acc.items.length,
      conPago,
      devengadoUsd: round2(devengadoUsd),
      bonosUsd: round2(bonosUsd),
      deduccionesUsd: round2(deduccionesUsd),
      totalUsd: round2(totalUsd),
      cargos,
    });
  }

  // En criterio `'grupos'`, mostramos los grupos apartados primero en orden de configuración
  // y luego Plantilla base / Inactivos si tienen personal; en `'empresa_ficha'` A→Z.
  if (criterio === 'empresa_ficha') {
    resultado.sort((a, b) => cmpText(a.label, b.label));
  } else {
    resultado.sort((a, b) => {
      if (a.esGrupoApartado !== b.esGrupoApartado) return a.esGrupoApartado ? -1 : 1;
      if (a.id === 'plantilla') return -1;
      if (b.id === 'plantilla') return 1;
      return 0;
    });
  }

  return resultado;
}

/**
 * Asigna colores bien diferenciados para la barra proporcional y leyendas,
 * evitando que dos grupos seguidos queden del mismo color.
 */
function asignarColoresDistintos(grupos: readonly GrupoConsolidadoNomina[]): string[] {
  const usados = new Set<string>();
  let fallbackIdx = 0;
  return grupos.map((g) => {
    const pref = (g.color || '').trim().toUpperCase();
    if (pref && !usados.has(pref)) {
      usados.add(pref);
      return pref;
    }
    while (fallbackIdx < PALETA_CONSOLIDADO.length && usados.has(PALETA_CONSOLIDADO[fallbackIdx].toUpperCase())) {
      fallbackIdx++;
    }
    const chosen = PALETA_CONSOLIDADO[fallbackIdx % PALETA_CONSOLIDADO.length];
    fallbackIdx++;
    usados.add(chosen.toUpperCase());
    return chosen;
  });
}

export const CSS_CONSOLIDADO_EMPRESAS_NOMINA = `
  .foot{margin-top:10px;padding-top:6px}
  .pp-emp-banner{margin:0 0 8px;padding:6px 10px;border:1px solid #C9D2DC;border-left:4px solid #16324F;border-radius:5px;background:#F1F5F9;font-size:10.5px;color:#16324F;font-weight:800;letter-spacing:.3px}
  .pp-emp-banner span{color:#475569;font-weight:700;margin-right:6px}
  .ch-kpis{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 9px}
  .ch-kpi{flex:1 1 110px;min-width:105px;border:1px solid #C9D2DC;border-top:3px solid #16324F;border-radius:6px;padding:6px 8px;background:#FAFBFD}
  .ch-kpi.pri{border-top-color:#1E3A5F;background:#F1F5F9}
  .ch-kpi .v{font-size:15px;font-weight:800;color:#16324F;line-height:1.15;font-variant-numeric:tabular-nums}
  .ch-kpi .v.bs{color:#0F766E;font-size:12.2px;white-space:nowrap}
  .ch-kpi .l{font-size:7.6px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.3px;margin-top:2px}
  .ch-kpi .s{font-size:7.8px;color:#475569;margin-top:2px}
  .ch-badge{display:inline-block;margin-top:3px;padding:1.5px 6px;border-radius:999px;font-size:7.6px;font-weight:800;background:#E0E7FF;color:#1E3A8A;border:1px solid #A5B4FC}
  .ch-bar-wrap{margin:4px 0 9px;padding:7px 10px;border:1px solid #C9D2DC;border-radius:6px;background:#FAFBFD;break-inside:avoid;page-break-inside:avoid}
  .ch-bar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:#E2E8F0;gap:2px}
  .ch-bar-seg{height:100%}
  .ch-bar-leg{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:6px;font-size:8.2px;color:#334155;font-weight:700}
  .ch-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:middle;flex-shrink:0}
  .ch .emp-cell{display:inline-flex;align-items:center;gap:5px}
  .ch .emp-cell .ch-dot{margin-right:0}
  .ch h2{font-size:12px;color:#16324F;margin:10px 0 4px;border-bottom:2px solid #16324F;padding-bottom:2px;page-break-after:avoid}
  .ch h3{font-size:10px;color:#1E3A5F;margin:9px 0 3px;page-break-after:avoid}
  .ch table{width:100%;border-collapse:collapse;font-size:9.2px;margin-bottom:7px}
  .ch th,.ch td{border:1px solid #C9D2DC;padding:4px 6px;text-align:left;vertical-align:middle}
  .ch th{background:#16324F;color:#FFFFFF;font-size:8px;letter-spacing:.3px;white-space:nowrap}
  .ch th.r,.ch td.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .ch tr:nth-child(even) td{background:#FAFBFD}
  .ch tr.tot td{background:#16324F;color:#FFFFFF;font-weight:800}
  .ch tr.sub td{background:#E8EEF5;color:#16324F;font-weight:800}
  .ch .bs-txt{color:#0F766E;font-weight:700}
  .ch tr.tot .bs-txt{color:#A7F3D0}
  .ch .pct-wrap{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;width:100%}
  .ch .pct-track{display:inline-block;width:36px;height:5px;border-radius:999px;background:#E2E8F0;overflow:hidden;vertical-align:middle}
  .ch .pct-fill{display:block;height:100%;border-radius:999px}
  .ch .sub-txt{font-size:8px;color:#64748B;font-weight:400}
  .ch .nota{font-size:8.4px;color:#475569;margin:4px 0 6px}
  .ch .empty{padding:14px;border:1px dashed #CBD5E1;border-radius:6px;text-align:center;color:#64748B;font-size:10px}
`;

export type OpcionesConsolidadoEmpresasPdf = {
  modo?: ModoConsolidadoEmpresas;
  empresaMembrete?: EmpresaMembretePago;
  orden?: OrdenConsolidadoEmpresas;
  ocultarEnCero?: boolean;
};

export type DatosConsolidadoEmpresasPdf = {
  periodo: Pick<StaffPayPeriod, 'name' | 'period_type' | 'date_from' | 'date_to' | 'mode' | 'status'>;
  empresaPeriodo: string;
  gruposDisponibles: readonly GrupoConsolidadoNomina[];
  selectedIds: ReadonlySet<string>;
  tasaPeriodo: number | null;
  totalPeriodoUsd?: number;
  criterio?: CriterioAgrupacionConsolidado;
  opciones?: OpcionesConsolidadoEmpresasPdf;
};

export function construirReporteConsolidadoEmpresasPdf(d: DatosConsolidadoEmpresasPdf): {
  title: string;
  subtitle: string;
  body: string;
  extraCss: string;
  logos: { bcv: boolean; sos: boolean; golden: boolean };
  fileName: string;
  gruposIncluidos: GrupoConsolidadoNomina[];
  totalGeneralUsd: number;
  totalPersonas: number;
  porcentajesPorId: Record<string, number>;
} {
  const modo: ModoConsolidadoEmpresas = d.opciones?.modo === 'detallado' ? 'detallado' : 'resumido';
  const empresaMembrete: EmpresaMembretePago = d.opciones?.empresaMembrete ?? 'periodo';
  const orden: OrdenConsolidadoEmpresas = d.opciones?.orden === 'alfabetico' ? 'alfabetico' : 'monto_desc';
  const ocultarEnCero = Boolean(d.opciones?.ocultarEnCero);
  const tasaP = d.tasaPeriodo && d.tasaPeriodo > 0 ? d.tasaPeriodo : null;
  const empresaMostrar = empresaEfectivaReportePago(empresaMembrete, d.empresaPeriodo);

  let seleccionados = d.gruposDisponibles.filter((g) => d.selectedIds.has(g.id));
  if (ocultarEnCero) {
    seleccionados = seleccionados.filter((g) => g.totalUsd > 0);
  }

  const gruposOrd = seleccionados.slice().sort((a, b) => {
    if (orden === 'alfabetico') return cmpText(a.label, b.label);
    if (b.totalUsd !== a.totalUsd) return b.totalUsd - a.totalUsd;
    if (b.personas !== a.personas) return b.personas - a.personas;
    return cmpText(a.label, b.label);
  });

  const totalGeneralUsd = round2(gruposOrd.reduce((s, g) => s + g.totalUsd, 0));
  const totalDevengadoUsd = round2(gruposOrd.reduce((s, g) => s + g.devengadoUsd, 0));
  const totalBonosUsd = round2(gruposOrd.reduce((s, g) => s + g.bonosUsd, 0));
  const totalDeduccionesUsd = round2(gruposOrd.reduce((s, g) => s + g.deduccionesUsd, 0));
  const totalPersonas = gruposOrd.reduce((s, g) => s + g.personas, 0);
  const totalConPago = gruposOrd.reduce((s, g) => s + g.conPago, 0);

  const porcentajesPorId: Record<string, number> = {};
  for (const g of gruposOrd) {
    porcentajesPorId[g.id] = totalGeneralUsd > 0 ? round2((g.totalUsd / totalGeneralUsd) * 100) : 0;
  }

  const foundEmp = EMPRESAS_MEMBRETE_PAGO.find((e) => e.key === empresaMembrete);
  const sufArchivo = foundEmp && foundEmp.archivo ? ` - ${foundEmp.archivo}` : '';
  const tagModo = modo === 'detallado' ? 'Detallado' : 'Resumido';
  const fileName = `Consolidado Empresas (${tagModo})${sufArchivo} - ${d.periodo.name}`;

  const title = modo === 'detallado'
    ? '📊 Reporte General Consolidado por Empresas (Detallado)'
    : '📊 Reporte General Consolidado por Empresas';

  const subtitle = `${empresaMostrar} · ${d.periodo.name} · ${TYPE_LABEL[d.periodo.period_type] ?? d.periodo.period_type} ${fmtDMY(d.periodo.date_from)} → ${fmtDMY(d.periodo.date_to)} · ${MODE_LABEL[d.periodo.mode] ?? d.periodo.mode}${tasaP ? ` · Tasa: ${fmtTasaCambio(tasaP)}` : ''} · ${gruposOrd.length} empresa(s) consolidada(s)`;

  const bannerEmpresa = empresaMembrete !== 'periodo'
    ? `<div class="pp-emp-banner"><span>🏢 ${empresaMembrete === 'ambas' ? 'EMPRESAS:' : 'EMPRESA:'}</span>${escHtmlNomina(empresaMostrar)}</div>`
    : '';

  if (gruposOrd.length === 0) {
    return {
      title,
      subtitle,
      body: `<div class="ch">${bannerEmpresa}<div class="empty">No hay empresas seleccionadas con datos para consolidar en este período.</div></div>`,
      extraCss: CSS_CONSOLIDADO_EMPRESAS_NOMINA,
      logos: logosReportePagoPersonal(empresaMembrete),
      fileName,
      gruposIncluidos: [],
      totalGeneralUsd: 0,
      totalPersonas: 0,
      porcentajesPorId,
    };
  }

  const colores = asignarColoresDistintos(gruposOrd);
  const lider = gruposOrd.slice().sort((a, b) => b.totalUsd - a.totalUsd)[0];
  const promPers = totalConPago > 0 ? round2(totalGeneralUsd / totalConPago) : 0;
  const totalPerBase = Number(d.totalPeriodoUsd) || 0;
  const muestraBadgePeriodo = totalPerBase > 0 && Math.abs(totalPerBase - totalGeneralUsd) > 0.01;

  // 1. Tarjetas KPI (exactamente el mismo estilo visual de Distribución de Comida)
  const kpis: string[] = [
    `<div class="ch-kpi pri">
      <div class="v">${usd(totalGeneralUsd)}</div>
      <div class="l">💵 Total consolidado (USD)</div>
      ${
        muestraBadgePeriodo
          ? `<div class="ch-badge">${fmtPct(totalGeneralUsd, totalPerBase)} del período (${usd(totalPerBase)})</div>`
          : `<div class="s">${TYPE_LABEL[d.periodo.period_type] ?? d.periodo.period_type} ${fmtDMY(d.periodo.date_from)} → ${fmtDMY(d.periodo.date_to)}</div>`
      }
    </div>`,
  ];

  if (tasaP) {
    kpis.push(
      `<div class="ch-kpi pri">
        <div class="v bs">${fmtMontoVes(calcularVesDesdeUsd(totalGeneralUsd, tasaP))}</div>
        <div class="l">💱 Total consolidado (Bs)</div>
        <div class="s">Tasa aplicada: ${fmtTasaCambio(tasaP)}</div>
      </div>`,
    );
  }

  kpis.push(
    `<div class="ch-kpi">
      <div class="v">${gruposOrd.length}</div>
      <div class="l">🏢 Empresas consolidadas</div>
      <div class="s">de ${d.gruposDisponibles.length} disponible(s) en nómina</div>
    </div>`,
    `<div class="ch-kpi">
      <div class="v">${totalPersonas}</div>
      <div class="l">👥 Personal consolidado</div>
      <div class="s">${totalConPago} con pago${promPers > 0 ? ` · Prom. ${usd(promPers)}/pers.` : ''}</div>
    </div>`,
  );

  if (lider && totalGeneralUsd > 0) {
    kpis.push(
      `<div class="ch-kpi">
        <div class="v">${fmtPct(lider.totalUsd, totalGeneralUsd)}</div>
        <div class="l">🏆 Mayor participación</div>
        <div class="s">${escHtmlNomina(lider.label)} · ${usd(lider.totalUsd)}</div>
      </div>`,
    );
  }

  // 2. Barra visual de distribución porcentual + leyenda (idéntica a Distribución de Comida)
  const segsBar = gruposOrd
    .map((g, idx) => {
      if (g.totalUsd <= 0) return '';
      return `<div class="ch-bar-seg" style="flex:${g.totalUsd};background:${colores[idx]}"></div>`;
    })
    .filter(Boolean)
    .join('');

  const leyendasBar = gruposOrd
    .map((g, idx) =>
      `<span><i class="ch-dot" style="background:${colores[idx]}"></i>${escHtmlNomina(g.label)}: <b>${usd(g.totalUsd)}</b> (${fmtPct(g.totalUsd, totalGeneralUsd)})</span>`,
    )
    .join('');

  const bloqueBarra = `
    <h2>📊 Distribución porcentual por empresa</h2>
    <div class="ch-bar-wrap">
      ${segsBar ? `<div class="ch-bar">${segsBar}</div>` : '<div class="sub-txt">Todas las empresas seleccionadas tienen saldo $0,00 en este período.</div>'}
      <div class="ch-bar-leg">${leyendasBar}</div>
    </div>
  `;

  // 3. Tabla principal consolidada por empresa
  const mostrarDesgloseColumnas = modo === 'detallado';
  const filasEmpresas = gruposOrd
    .map((g, idx) => {
      const pctNum = totalGeneralUsd > 0 ? Math.min(100, Math.max(0, (g.totalUsd / totalGeneralUsd) * 100)) : 0;
      const pctStr = fmtPct(g.totalUsd, totalGeneralUsd);
      const col = colores[idx];
      return `<tr>
        <td class="r">${idx + 1}</td>
        <td><span class="emp-cell"><i class="ch-dot" style="background:${col}"></i><b>${escHtmlNomina(g.label)}</b></span></td>
        <td class="r">${g.personas}</td>
        ${!mostrarDesgloseColumnas ? `<td class="r">${g.conPago}</td>` : ''}
        ${mostrarDesgloseColumnas ? `<td class="r">${usd(g.devengadoUsd)}</td><td class="r">${usd(g.bonosUsd)}</td><td class="r">${usd(g.deduccionesUsd)}</td>` : ''}
        <td class="r"><b>${usd(g.totalUsd)}</b></td>
        ${tasaP ? `<td class="r bs-txt">${fmtMontoVes(calcularVesDesdeUsd(g.totalUsd, tasaP))}</td>` : ''}
        <td class="r">
          <div class="pct-wrap">
            <span class="pct-track"><span class="pct-fill" style="width:${pctNum.toFixed(1)}%;background:${col}"></span></span>
            <b>${pctStr}</b>
          </div>
        </td>
      </tr>`;
    })
    .join('');

  const tablaConsolidado = `
    <h2>🏢 Consolidado por empresa (${gruposOrd.length})</h2>
    <table>
      <thead>
        <tr>
          <th class="r">#</th>
          <th>Empresa / Grupo</th>
          <th class="r">Personal</th>
          ${!mostrarDesgloseColumnas ? '<th class="r">Con pago</th>' : ''}
          ${mostrarDesgloseColumnas ? '<th class="r">Devengado ($)</th><th class="r">Bonos ($)</th><th class="r">Deducc. ($)</th>' : ''}
          <th class="r">Total (USD)</th>
          ${tasaP ? '<th class="r">Total (Bs)</th>' : ''}
          <th class="r">Participación (%)</th>
        </tr>
      </thead>
      <tbody>
        ${filasEmpresas}
        <tr class="tot">
          <td></td>
          <td>TOTAL GENERAL CONSOLIDADO (${gruposOrd.length} EMPRESA(S))</td>
          <td class="r">${totalPersonas}</td>
          ${!mostrarDesgloseColumnas ? `<td class="r">${totalConPago}</td>` : ''}
          ${mostrarDesgloseColumnas ? `<td class="r">${usd(totalDevengadoUsd)}</td><td class="r">${usd(totalBonosUsd)}</td><td class="r">${usd(totalDeduccionesUsd)}</td>` : ''}
          <td class="r">${usd(totalGeneralUsd)}</td>
          ${tasaP ? `<td class="r bs-txt">${fmtMontoVes(calcularVesDesdeUsd(totalGeneralUsd, tasaP))}</td>` : ''}
          <td class="r">${totalGeneralUsd > 0 ? '100,00%' : '0,00%'}</td>
        </tr>
      </tbody>
    </table>
    <div class="nota">
      ℹ️ Cada porcentaje representa la participación de la empresa sobre el <b>Total General Consolidado (${usd(totalGeneralUsd)})</b> de las empresas seleccionadas.${
        d.criterio === 'empresa_ficha'
          ? ' Agrupación basada en la empresa asignada en la ficha del empleado.'
          : ' Agrupación basada en los grupos / empresas de nómina del período (sin duplicar personal).'
      }
    </div>
  `;

  // 4. Bloque Detallado: desglose por cargo dentro de cada empresa seleccionada
  let bloqueDetalleCargos = '';
  if (modo === 'detallado') {
    const subtablas = gruposOrd
      .filter((g) => g.cargos.length > 0)
      .map((g, idx) => {
        const col = colores[idx];
        const filasCargos = g.cargos
          .map((c, cIdx) => `<tr>
            <td class="r">${cIdx + 1}</td>
            <td><b>${escHtmlNomina(c.cargo)}</b></td>
            <td class="r">${c.personas}</td>
            <td class="r"><b>${usd(c.totalUsd)}</b></td>
            ${tasaP ? `<td class="r bs-txt">${fmtMontoVes(calcularVesDesdeUsd(c.totalUsd, tasaP))}</td>` : ''}
            <td class="r">${fmtPct(c.totalUsd, g.totalUsd)}</td>
            <td class="r">${fmtPct(c.totalUsd, totalGeneralUsd)}</td>
          </tr>`)
          .join('');
        return `
          <h3><i class="ch-dot" style="background:${col}"></i>🏢 ${escHtmlNomina(g.label)} — ${g.personas} persona(s) · ${usd(g.totalUsd)} (${fmtPct(g.totalUsd, totalGeneralUsd)} del total)</h3>
          <table>
            <thead>
              <tr>
                <th class="r">#</th>
                <th>Cargo</th>
                <th class="r">Personal</th>
                <th class="r">Total (USD)</th>
                ${tasaP ? '<th class="r">Total (Bs)</th>' : ''}
                <th class="r">% Empresa</th>
                <th class="r">% General</th>
              </tr>
            </thead>
            <tbody>
              ${filasCargos}
              <tr class="sub">
                <td></td>
                <td>SUBTOTAL ${escHtmlNomina(g.label)} (${g.cargos.length} cargo(s))</td>
                <td class="r">${g.personas}</td>
                <td class="r">${usd(g.totalUsd)}</td>
                ${tasaP ? `<td class="r bs-txt">${fmtMontoVes(calcularVesDesdeUsd(g.totalUsd, tasaP))}</td>` : ''}
                <td class="r">${g.totalUsd > 0 ? '100,00%' : '0,00%'}</td>
                <td class="r">${fmtPct(g.totalUsd, totalGeneralUsd)}</td>
              </tr>
            </tbody>
          </table>
        `;
      })
      .join('');

    if (subtablas) {
      bloqueDetalleCargos = `<h2>📋 Desglose por cargo en cada empresa</h2>${subtablas}`;
    }
  }

  return {
    title,
    subtitle,
    body: `<div class="ch">
      ${bannerEmpresa}
      <div class="ch-kpis">${kpis.join('')}</div>
      ${bloqueBarra}
      ${tablaConsolidado}
      ${bloqueDetalleCargos}
    </div>`,
    extraCss: CSS_CONSOLIDADO_EMPRESAS_NOMINA,
    logos: logosReportePagoPersonal(empresaMembrete),
    fileName,
    gruposIncluidos: gruposOrd,
    totalGeneralUsd,
    totalPersonas,
    porcentajesPorId,
  };
}
