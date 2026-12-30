// ============================================================================
// 📄 REPORTE PDF — CONTROL DE PAGO A PERSONAL (28-dic-2026)
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// consistencia en:
//   - Filtrado por empresa de nómina (`payroll_companies`)
//   - Selección de empresa en el reporte: Por defecto (período), Golden Touch,
//     Liccione o Ambas (Golden Touch / Liccione)
//   - Columna opcional «%» (participación porcentual sobre el total)
//   - Columnas opcionales «Pagado» y «Saldo» (ocultas por defecto a pedido)
// ============================================================================
import { StaffPayItem, StaffPayPeriod } from '../types/database';
import {
  devengadoTotalOf,
  escHtmlNomina,
  extraerQuincenaFijaNomina,
  horasExtrasEfectivas,
  montoHorasExtrasOf,
  precioHoraExtraOf,
  sumarLineasNomina,
  type StatusPeriodoNomina,
} from './horasExtrasNomina';
import { calcularVesDesdeUsd, fmtMontoVes, fmtTasaCambio } from './nominaBimonetario';
import { cmpText } from './text';

export const SIN_EMPRESA_NOMINA = 'Sin empresa';

export type EmpresaMembretePago = 'periodo' | 'golden' | 'liccione' | 'ambas';

export const EMPRESAS_MEMBRETE_PAGO: readonly {
  key: EmpresaMembretePago;
  chip: string;
  nombre: string;
  archivo: string;
}[] = [
  { key: 'periodo', chip: '🏛️ Por defecto (período)', nombre: '', archivo: '' },
  { key: 'golden', chip: '✨ Golden Touch', nombre: 'GOLDEN TOUCH 1127 C.A.', archivo: 'Golden Touch' },
  { key: 'liccione', chip: '🏗️ Liccione', nombre: 'CONSTRUCCIONES LICCIONE, C.A.', archivo: 'Liccione' },
  {
    key: 'ambas',
    chip: '🤝 Ambas (Golden Touch y Liccione)',
    nombre: 'GOLDEN TOUCH 1127 C.A. / CONSTRUCCIONES LICCIONE, C.A.',
    archivo: 'Golden Touch y Liccione',
  },
];

export type OpcionesReportePagoPersonal = {
  /** Qué empresa colocar en el encabezado/subtítulo del PDF. */
  empresaMembrete: EmpresaMembretePago;
  /** Columnas de detalle (opcionales; si se apagan queda solo Persona, Total USD/Bs y %). */
  mostrarCargo: boolean;
  mostrarPrecio: boolean;
  mostrarCant: boolean;
  mostrarDevengado: boolean;
  mostrarBonos: boolean;
  mostrarDeducciones: boolean;
  /** Incluir columnas «Pagado» y «Saldo». Por defecto FALSE (eliminadas del PDF). */
  mostrarPagadoYSaldo: boolean;
  /** Incluir columna «%» (participación sobre el total). Por defecto TRUE. */
  mostrarPorcentaje: boolean;
};

export const OPCIONES_REPORTE_PAGO_DEFAULT: OpcionesReportePagoPersonal = {
  empresaMembrete: 'periodo',
  mostrarCargo: true,
  mostrarPrecio: true,
  mostrarCant: true,
  mostrarDevengado: true,
  mostrarBonos: true,
  mostrarDeducciones: true,
  mostrarPagadoYSaldo: false,
  mostrarPorcentaje: true,
};

/** Preset compacto: quita Precio, Cant., Devengado, Bonos, Deducc., Pagado y Saldo; deja solo Persona, Cargo, Total USD/Bs y %. */
export const COLUMNAS_PAGO_SOLO_TOTAL_PCT = {
  mostrarCargo: true,
  mostrarPrecio: false,
  mostrarCant: false,
  mostrarDevengado: false,
  mostrarBonos: false,
  mostrarDeducciones: false,
  mostrarPorcentaje: true,
  mostrarPagadoYSaldo: false,
} as const;

/** Preset completo: todas las columnas de cálculo + % (sin Pagado/Saldo). */
export const COLUMNAS_PAGO_COMPLETO = {
  mostrarCargo: true,
  mostrarPrecio: true,
  mostrarCant: true,
  mostrarDevengado: true,
  mostrarBonos: true,
  mostrarDeducciones: true,
  mostrarPorcentaje: true,
  mostrarPagadoYSaldo: false,
} as const;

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

const TYPE_LABEL: Record<string, string> = { dia: 'Día', semana: 'Semana', quincena: 'Quincena' };
const MODE_LABEL: Record<string, string> = { hora: 'Por hora', dia: 'Por día', semana: 'Por semana' };
const UNIT: Record<string, string> = { hora: 'h', dia: 'd', semana: 'sem' };

/** Nombre limpio de la empresa de nómina de una persona (con respaldo «Sin empresa»). */
export function nombreEmpresaNominaDe(nombre?: string | null): string {
  const limpio = String(nombre ?? '').trim();
  return limpio && !limpio.startsWith('__') ? limpio : SIN_EMPRESA_NOMINA;
}

/** Cuenta las empresas presentes en la lista (A→Z, con «Sin empresa» al final). */
export function contarEmpresasNominaDisponibles<T>(
  items: readonly T[],
  empresaDe: (it: T) => string,
): { empresa: string; count: number }[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const emp = nombreEmpresaNominaDe(empresaDe(it));
    m.set(emp, (m.get(emp) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([empresa, count]) => ({ empresa, count }))
    .sort((a, b) => {
      if (a.empresa === SIN_EMPRESA_NOMINA && b.empresa !== SIN_EMPRESA_NOMINA) return 1;
      if (b.empresa === SIN_EMPRESA_NOMINA && a.empresa !== SIN_EMPRESA_NOMINA) return -1;
      return cmpText(a.empresa, b.empresa);
    });
}

/** Filtra una lista por el conjunto de empresas seleccionadas (vacío = todas). */
export function filtrarItemsPorEmpresasNomina<T>(
  items: readonly T[],
  empresasSel: ReadonlySet<string>,
  empresaDe: (it: T) => string,
): T[] {
  if (!empresasSel.size) return [...items];
  return items.filter((it) => empresasSel.has(nombreEmpresaNominaDe(empresaDe(it))));
}

/** Etiqueta de empresa que aparece en el reporte PDF. */
export function empresaEfectivaReportePago(
  empresaMembrete: EmpresaMembretePago,
  empresaPeriodo: string,
): string {
  const found = EMPRESAS_MEMBRETE_PAGO.find((e) => e.key === empresaMembrete);
  if (found && found.nombre) return found.nombre;
  return String(empresaPeriodo || 'SOS LA GUAIRA').trim();
}

/** Logos recomendados para `pdfDocument(...)` según la empresa elegida. */
export function logosReportePagoPersonal(empresaMembrete: EmpresaMembretePago) {
  return {
    bcv: true,
    sos: true,
    golden: empresaMembrete === 'golden' || empresaMembrete === 'ambas',
  };
}

/** Nombre sugerido del archivo PDF descargado. */
export function nombreArchivoReportePagoPersonal(
  periodoNombre: string,
  empresaMembrete: EmpresaMembretePago,
): string {
  const found = EMPRESAS_MEMBRETE_PAGO.find((e) => e.key === empresaMembrete);
  const suf = found && found.archivo ? ` - ${found.archivo}` : '';
  return `Pago personal${suf} - ${periodoNombre}`;
}

export const CSS_REPORTE_PAGO_PERSONAL = `
  .logo-box img,.brand img{height:50px;max-width:110px;object-fit:contain}
  .doc-title{font-size:21px}
  .doc-sub{font-size:10.5px;line-height:1.35}
  .pp-emp-banner{margin:0 0 10px;padding:7px 10px;border:1px solid #C9D2DC;border-left:4px solid #1E3A5F;border-radius:4px;background:#F1F5F9;font-size:11px;color:#1E3A5F;font-weight:800;letter-spacing:.3px}
  .pp-emp-banner span{color:#475569;font-weight:700;margin-right:6px}
  table{width:100%;border-collapse:collapse;margin-top:8px;font-size:10px}
  th,td{border:1px solid #ccc;padding:5px 6px;text-align:left;vertical-align:middle}
  th{background:#1E3A5F;color:#fff;font-size:9px;white-space:nowrap}
  tr.depto td{background:#1E3A5F;color:#fff;font-weight:800;text-transform:uppercase}
  tr.sub td{background:#EEF2F7;font-weight:700}
  tfoot td{background:#DDE6F0;font-weight:800}
  td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  td.cant{text-align:center;white-space:nowrap}
  td.pct,th.pct{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
`;

export type DatosReportePagoPersonalPdf = {
  periodo: Pick<StaffPayPeriod, 'name' | 'period_type' | 'date_from' | 'date_to' | 'mode' | 'status'>;
  empresaPeriodo: string;
  items: readonly StaffPayItem[];
  tasaPeriodo: number | null;
  cargoOf: (cargo?: string | null) => string;
  paidOf: (itemId: string) => number;
  saldoOf: (it: StaffPayItem) => number;
  filtroNote?: string;
  opciones?: Partial<OpcionesReportePagoPersonal>;
};

export function construirReportePagoPersonalPdf(d: DatosReportePagoPersonalPdf): {
  title: string;
  subtitle: string;
  body: string;
  extraCss: string;
  logos: { bcv: boolean; sos: boolean; golden: boolean };
  fileName: string;
  totalCols: number;
  totalUsd: number;
} {
  const opts: OpcionesReportePagoPersonal = {
    ...OPCIONES_REPORTE_PAGO_DEFAULT,
    ...(d.opciones ?? {}),
  };
  const { periodo, items, tasaPeriodo: tasaP, cargoOf, paidOf, saldoOf } = d;
  const mode = periodo.mode;
  const status = (periodo.status ?? 'borrador') as StatusPeriodoNomina;
  const empresaMostrar = empresaEfectivaReportePago(opts.empresaMembrete, d.empresaPeriodo);

  const cellBimo = (m: number) =>
    tasaP
      ? `${usd(m)}<br/><span style="font-size:9px;color:#0F766E;font-weight:700">${fmtMontoVes(calcularVesDesdeUsd(m, tasaP))}</span>`
      : usd(m);

  const qtyOf = (it: StaffPayItem) => Number(mode === 'hora' ? it.horas : mode === 'semana' ? it.semanas : it.dias) || 0;
  const priceOf = (it: StaffPayItem) => Number(mode === 'hora' ? it.precio_hora : mode === 'semana' ? it.precio_semana : it.precio_dia) || 0;
  const nightQty = (it: StaffPayItem) => Number(it.dias_noche) || 0;
  const nightPrice = (it: StaffPayItem) => Number(it.precio_noche) || 0;

  const totalGeneral = round2(items.reduce((s, it) => s + (Number(it.total) || 0), 0));
  const pagadoT = round2(items.reduce((s, it) => s + paidOf(it.id), 0));
  const saldoT = round2(items.reduce((s, it) => s + saldoOf(it), 0));

  const leftCols =
    1 +
    (opts.mostrarCargo ? 1 : 0) +
    (opts.mostrarPrecio ? 1 : 0) +
    (opts.mostrarCant ? 1 : 0) +
    (opts.mostrarDevengado ? 1 : 0) +
    (opts.mostrarBonos ? 1 : 0) +
    (opts.mostrarDeducciones ? 1 : 0);
  const totalCols = leftCols + 1 + (opts.mostrarPorcentaje ? 1 : 0) + (opts.mostrarPagadoYSaldo ? 2 : 0);

  const rowFor = (it: StaffPayItem) => {
    const pagado = paidOf(it.id);
    const saldo = saldoOf(it);
    const hExt = horasExtrasEfectivas(it, mode, status);
    const pExt = precioHoraExtraOf(it);
    const mExt = montoHorasExtrasOf(it, mode, status);
    const dev = devengadoTotalOf(it, mode, status);
    const qf = extraerQuincenaFijaNomina(it.nota);
    const basePrecioCell = qf
      ? `📅 ${usd(qf.precioQuincena)}<br/><span style="font-size:8px;color:#475569">Quinc. fija</span>`
      : mode === 'dia'
        ? `☀️ ${usd(Number(it.precio_dia) || 0)}<br/>🌙 ${usd(nightPrice(it))}`
        : usd(priceOf(it));
    const baseCantCell = qf
      ? `📅 ${qf.quincenas} quinc.`
      : mode === 'dia'
        ? `☀️ ${Number(it.dias) || 0}<br/>🌙 ${nightQty(it)}`
        : `${qtyOf(it)} ${UNIT[mode] ?? ''}`;
    const precioCell = mExt > 0
      ? `${basePrecioCell}<br/><span style="color:#0369A1;font-weight:700">⏱️ H.Ext: ${usd(pExt)}</span>`
      : basePrecioCell;
    const cantCell = mExt > 0
      ? `${baseCantCell}<br/><span style="color:#0369A1;font-weight:700">⏱️ ${hExt} h ext.</span>`
      : baseCantCell;
    const devCell = mExt > 0
      ? `${cellBimo(dev)}<br/><span style="font-size:8.5px;color:#0369A1;font-weight:700">incl. H.Ext: ${usd(mExt)}</span>`
      : cellBimo(dev);

    const tdPct = opts.mostrarPorcentaje
      ? `<td class="pct">${fmtPct(Number(it.total) || 0, totalGeneral)}</td>`
      : '';
    const tdPagSal = opts.mostrarPagadoYSaldo
      ? `<td class="num" style="color:#087443">${cellBimo(pagado)}</td><td class="num" style="font-weight:700">${cellBimo(saldo)}</td>`
      : '';

    return `<tr><td>${escHtmlNomina(it.person_name)}</td>` +
      (opts.mostrarCargo ? `<td>${escHtmlNomina(it.cargo || '—')}</td>` : '') +
      (opts.mostrarPrecio ? `<td class="num">${precioCell}</td>` : '') +
      (opts.mostrarCant ? `<td class="cant">${cantCell}</td>` : '') +
      (opts.mostrarDevengado ? `<td class="num">${devCell}</td>` : '') +
      (opts.mostrarBonos ? `<td class="num">${usd(sumarLineasNomina(it.bonos))}</td>` : '') +
      (opts.mostrarDeducciones ? `<td class="num">${usd(sumarLineasNomina(it.deducciones))}</td>` : '') +
      `<td class="num" style="font-weight:800">${cellBimo(Number(it.total) || 0)}</td>` +
      `${tdPct}${tdPagSal}</tr>`;
  };

  // Agrupa por CARGO. Cada cargo: sus personas + subtotal.
  const byCargo = new Map<string, StaffPayItem[]>();
  items.forEach((it) => {
    const c = cargoOf(it.cargo);
    if (!byCargo.has(c)) byCargo.set(c, []);
    byCargo.get(c)!.push(it);
  });
  const cargos = [...byCargo.keys()].sort((a, b) => cmpText(a, b));

  const secciones = cargos.map((c) => {
    const list = byCargo.get(c)!.slice().sort((a, b) => cmpText(a.person_name, b.person_name));
    const sub = round2(list.reduce((s, it) => s + (Number(it.total) || 0), 0));
    const subPag = round2(list.reduce((s, it) => s + paidOf(it.id), 0));
    const subSal = round2(list.reduce((s, it) => s + saldoOf(it), 0));
    const tdSubPct = opts.mostrarPorcentaje ? `<td class="pct">${fmtPct(sub, totalGeneral)}</td>` : '';
    const tdSubPagSal = opts.mostrarPagadoYSaldo
      ? `<td class="num">${cellBimo(subPag)}</td><td class="num">${cellBimo(subSal)}</td>`
      : '';
    return `<tr class="depto"><td colspan="${totalCols}">💼 ${escHtmlNomina(c)} — ${list.length} persona(s)</td></tr>
      ${list.map(rowFor).join('')}
      <tr class="sub"><td colspan="${leftCols}" style="text-align:right">Subtotal ${escHtmlNomina(c)}</td>
        <td class="num">${cellBimo(sub)}</td>${tdSubPct}${tdSubPagSal}</tr>`;
  }).join('');

  const thPct = opts.mostrarPorcentaje ? '<th class="pct">%</th>' : '';
  const thPagSal = opts.mostrarPagadoYSaldo
    ? '<th class="num">Pagado</th><th class="num">Saldo</th>'
    : '';
  const tdTotPct = opts.mostrarPorcentaje
    ? `<td class="pct">${totalGeneral > 0 ? '100,00%' : '0,00%'}</td>`
    : '';
  const tdTotPagSal = opts.mostrarPagadoYSaldo
    ? `<td class="num">${cellBimo(pagadoT)}</td><td class="num">${cellBimo(saldoT)}</td>`
    : '';

  const bannerEmpresa = opts.empresaMembrete !== 'periodo'
    ? `<div class="pp-emp-banner"><span>🏢 ${opts.empresaMembrete === 'ambas' ? 'EMPRESAS:' : 'EMPRESA:'}</span>${escHtmlNomina(empresaMostrar)}</div>`
    : '';

  const subtitle = `${empresaMostrar} · ${periodo.name} · ${TYPE_LABEL[periodo.period_type] ?? periodo.period_type} ${fmtDMY(periodo.date_from)} → ${fmtDMY(periodo.date_to)} · ${MODE_LABEL[mode] ?? mode}${tasaP ? ` · Tasa: ${fmtTasaCambio(tasaP)}` : ''}${d.filtroNote ?? ''}`;

  const body = `
    ${bannerEmpresa}
    <table>
      <thead>
        <tr>
          <th>Persona</th>
          ${opts.mostrarCargo ? '<th>Cargo</th>' : ''}
          ${opts.mostrarPrecio ? '<th class="num">Precio</th>' : ''}
          ${opts.mostrarCant ? '<th style="text-align:center">Cant.</th>' : ''}
          ${opts.mostrarDevengado ? '<th class="num">Devengado</th>' : ''}
          ${opts.mostrarBonos ? '<th class="num">Bonos</th>' : ''}
          ${opts.mostrarDeducciones ? '<th class="num">Deducc.</th>' : ''}
          <th class="num">Total (USD/Bs)</th>
          ${thPct}
          ${thPagSal}
        </tr>
      </thead>
      <tbody>${secciones || `<tr><td colspan="${totalCols}" style="text-align:center">Sin personal</td></tr>`}</tbody>
      <tfoot>
        <tr>
          <td colspan="${leftCols}" style="text-align:right">TOTAL (${items.length} persona(s))${tasaP ? ` · Tasa ${fmtTasaCambio(tasaP)}` : ''}</td>
          <td class="num">${cellBimo(totalGeneral)}</td>
          ${tdTotPct}
          ${tdTotPagSal}
        </tr>
      </tfoot>
    </table>`;

  return {
    title: 'Control de pago a personal',
    subtitle,
    body,
    extraCss: CSS_REPORTE_PAGO_PERSONAL,
    logos: logosReportePagoPersonal(opts.empresaMembrete),
    fileName: nombreArchivoReportePagoPersonal(periodo.name, opts.empresaMembrete),
    totalCols,
    totalUsd: totalGeneral,
  };
}
