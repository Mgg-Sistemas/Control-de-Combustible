// IMPRESIÓN EN LOTE DE RECIBOS DE PAGO DE NÓMINA (01-dic-2026)
//
// Adaptado de La Cantera (`Recibos.tsx` / `reciboPdf.ts`) y Golden Touch (`recibosLote.ts`).
// Permite imprimir TODOS los recibos de pago de un período (o los seleccionados / filtrados)
// de una sola vez en un único documento PDF listo para impresora, con:
// - Membrete institucional BCV / SOS La Guaira en cada recibo.
// - Modo 1 recibo por página (hoja completa) o 2 recibos por hoja con línea de corte (✂️ ahorro de papel).
// - Montos bimonetarios (USD y Bs a la tasa del período o del día) y doble línea de firma.
// - Cero dependencias de React Native / Expo para poder probarse directo en Node.

import { BCV_LOGO_DATA_URI } from './logoBcvData';
import { LOGO_DATA_URI } from './logoData';
import { calcularVesDesdeUsd, fmtMontoVes, fmtTasaCambio, round2 } from './nominaBimonetario';

export type RecibosPorHoja = 1 | 2;

const PDF_ACCENT = '#1E3A5F';
const REPORT_BRAND_TXT = 'Banco Central de Venezuela / SOS La Guaira';
const MESES_CORTOS = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];

export function escReciboHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&(?!(?:amp|lt|gt|quot|#39|#\d{1,6}|#x[0-9a-fA-F]{1,6});)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stampEmision(custom?: string): string {
  if (custom && custom.trim()) return custom.trim();
  const d = new Date();
  let h = d.getHours();
  const ap = h < 12 ? 'a. m.' : 'p. m.';
  h = h % 12;
  if (h === 0) h = 12;
  const mm = `${d.getMinutes()}`.padStart(2, '0');
  const dd = `${d.getDate()}`.padStart(2, '0');
  return `${dd} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}, ${`${h}`.padStart(2, '0')}:${mm} ${ap}`;
}

export function fmtUsdRecibo(n: number): string {
  return `$${round2(Number(n) || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function fmtFechaDMYRecibo(iso?: string | null): string {
  const s = String(iso ?? '').trim().slice(0, 10);
  const p = s.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : s || '—';
}

/**
 * Separa una lista de renglones de nómina entre los que tienen monto > 0 y los que están en $0.
 * Por defecto `soloConMonto = false` conserva exactamente la selección/filtro visible;
 * cuando `soloConMonto = true` omite renglones en $0 (como en La Cantera / Golden).
 */
export function filtrarRecibosImprimibles<T>(
  items: readonly T[],
  obtenerMonto: (it: T) => number,
  soloConMonto = false
): { imprimibles: T[]; omitidosSinMonto: T[] } {
  const imprimibles: T[] = [];
  const omitidosSinMonto: T[] = [];
  for (const it of items ?? []) {
    const m = round2(Number(obtenerMonto(it)) || 0);
    if (soloConMonto && m <= 0) {
      omitidosSinMonto.push(it);
    } else {
      imprimibles.push(it);
    }
  }
  return { imprimibles, omitidosSinMonto };
}

function membreteReciboHtml(opts: {
  titulo: string;
  subtitulo: string;
  emitida: string;
  compacto?: boolean;
  indiceTexto?: string;
}): string {
  const { titulo, subtitulo, emitida, compacto = false, indiceTexto } = opts;
  return `
    <div class="top ${compacto ? 'top-compact' : ''}">
      <div class="brand">
        <div class="logo-box"><img src="${BCV_LOGO_DATA_URI}"/><div class="logo-cap">Banco Central de Venezuela</div></div>
        <div>
          <h1 class="doc-title">${escReciboHtml(titulo)}</h1>
          ${subtitulo ? `<div class="doc-sub">${escReciboHtml(subtitulo)}</div>` : ''}
        </div>
      </div>
      <div class="brand-right">
        <div class="logo-box"><img src="${LOGO_DATA_URI}"/><div class="logo-cap">SOS La Guaira</div></div>
        <div class="emit"><span class="k">Emitida:</span> ${escReciboHtml(emitida)}${indiceTexto ? ` · <b>${escReciboHtml(indiceTexto)}</b>` : ''}</div>
      </div>
    </div>
    <div class="rule"></div>
    <div class="company"><b>${REPORT_BRAND_TXT}</b>${compacto ? ' · Sistema de control interno' : '<br/>Sistema de control interno'}</div>
  `;
}

const LOTE_CSS = `
  @page{margin:1.5cm 1.8cm}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact;margin:0;padding:0}
  body{font-family:Tahoma,Geneva,Verdana,sans-serif;color:#333;background:#fff;text-transform:uppercase}
  @media screen{
    body{padding:20px 28px;background:#F1F5F9}
    .pagina-lote{background:#fff;padding:24px 28px;margin:0 auto 22px;max-width:900px;border:1px solid #CBD5E1;border-radius:8px;box-shadow:0 2px 8px rgba(15,23,42,0.06)}
  }
  .pagina-lote{page-break-after:always;break-after:page}
  .pagina-lote:last-child{page-break-after:auto;break-after:auto;margin-bottom:0}
  .recibo-bloque{page-break-inside:avoid;break-inside:avoid}
  .corte-mitad{margin:16px 0;border-top:1.5px dashed #94A3B8;text-align:center;position:relative;height:0}
  .corte-mitad span{position:relative;top:-9px;background:#fff;padding:0 10px;font-size:10px;color:#64748B;font-weight:700;letter-spacing:1px}
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}
  .brand{display:flex;gap:14px;align-items:center}
  .brand-right{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
  .logo-box{display:flex;flex-direction:column;align-items:center;gap:3px}
  .logo-box img{height:56px;width:auto}
  .logo-cap{font-size:9.5px;font-weight:800;color:${PDF_ACCENT};letter-spacing:.3px;text-align:center;max-width:125px;line-height:1.15}
  .doc-title{font-size:22px;font-weight:800;color:${PDF_ACCENT};letter-spacing:.8px;text-transform:uppercase;margin:0;line-height:1.05}
  .doc-sub{color:#6B7280;font-size:11px;margin-top:4px}
  .emit{text-align:right;font-size:10.5px;color:#333;white-space:nowrap}
  .emit .k{color:#6B7280;font-weight:700}
  .rule{height:3px;background:${PDF_ACCENT};border:0;margin:10px 0 12px}
  .company{font-size:11px;line-height:1.45;margin-bottom:8px}
  .company b{color:${PDF_ACCENT};font-size:12px}
  .foot{margin-top:18px;padding-top:8px;border-top:1px solid #E5E7EB;text-align:center;color:#9CA3AF;font-size:9.5px}

  /* Tablas de recibo */
  table.rc-tbl{width:100%;border-collapse:collapse;margin-top:8px;font-size:11.5px}
  table.rc-tbl th,table.rc-tbl td{border:1px solid #CBD5E1;padding:5px 8px;vertical-align:top}
  table.rc-tbl th{background:${PDF_ACCENT};color:#fff;text-align:left;font-weight:800}
  table.rc-tbl td.k{background:#F3F4F6;color:#374151;font-weight:700;width:18%;white-space:nowrap}
  .tot{font-weight:800;background:#EEF2F7}
  .net{font-size:17px;font-weight:800;color:${PDF_ACCENT};text-align:right;margin-top:10px}
  .sec-h{font-size:12px;color:${PDF_ACCENT};margin:10px 0 4px;border-bottom:1px solid #E5E7EB;padding-bottom:2px;font-weight:800}
  .monto-box{margin:12px 0 6px;padding:10px 14px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:8px;font-size:15px;color:#065F46;text-align:right}
  .monto-box b{font-size:20px}
  .nota-rc{font-size:11px;color:#374151;margin-top:4px}
  .firmas{display:flex;gap:36px;margin-top:42px}
  .firmas .firma{flex:1;text-align:center}
  .firmas .firma .l{border-top:1px solid #1a1a1a;margin:0 8px;padding-top:5px;font-weight:800;color:${PDF_ACCENT};font-size:11.5px}
  .firmas .firma .s{color:#6B7280;font-size:9.5px;margin-top:1px}

  /* Modo compacto: 2 recibos por hoja */
  .modo-2 .logo-box img{height:36px}
  .modo-2 .logo-cap{font-size:8px}
  .modo-2 .doc-title{font-size:16px}
  .modo-2 .doc-sub{font-size:9.5px;margin-top:2px}
  .modo-2 .emit{font-size:9px}
  .modo-2 .rule{height:2px;margin:6px 0 7px}
  .modo-2 .company{font-size:9.5px;margin-bottom:4px}
  .modo-2 .company b{font-size:10px}
  .modo-2 table.rc-tbl{margin-top:5px;font-size:9.8px}
  .modo-2 table.rc-tbl th,.modo-2 table.rc-tbl td{padding:3px 6px}
  .modo-2 .net{font-size:13.5px;margin-top:6px}
  .modo-2 .monto-box{margin:7px 0 4px;padding:6px 10px;font-size:12.5px}
  .modo-2 .monto-box b{font-size:16px}
  .modo-2 .sec-h{font-size:10.5px;margin:6px 0 3px}
  .modo-2 .firmas{margin-top:22px;gap:28px}
  .modo-2 .firmas .firma .l{font-size:10px;padding-top:3px}
  .modo-2 .firmas .firma .s{font-size:8.5px}
  .modo-2 .foot{margin-top:8px;padding-top:4px;font-size:8.5px}
`;

function envolverBloquesEnDocumento(bloquesHtml: readonly string[], porHoja: RecibosPorHoja, docTitle: string): string {
  const paginas: string[] = [];
  if (porHoja === 2) {
    for (let i = 0; i < bloquesHtml.length; i += 2) {
      const primero = `<div class="recibo-bloque">${bloquesHtml[i]}</div>`;
      const segundo =
        i + 1 < bloquesHtml.length
          ? `<div class="corte-mitad"><span>✂ CORTE AQUÍ</span></div><div class="recibo-bloque">${bloquesHtml[i + 1]}</div>`
          : '';
      paginas.push(`<section class="pagina-lote modo-2">${primero}${segundo}</section>`);
    }
  } else {
    for (const b of bloquesHtml) {
      paginas.push(`<section class="pagina-lote">${b}</section>`);
    }
  }
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escReciboHtml(docTitle)}</title><style>${LOTE_CSS}</style></head><body>${paginas.join('')}</body></html>`;
}

// ── 1) CONTROL DE PAGO A PERSONAL (StaffPayPeriod + StaffPayItem[]) ──────────

export interface LineaConceptoRecibo {
  label?: string | null;
  amount: number;
}

export interface AbonoReciboStaff {
  item_id: string;
  fecha: string;
  metodo?: string | null;
  monto: number;
}

export interface ItemReciboPagoPersonal {
  id: string;
  person_name: string;
  cargo?: string | null;
  cedula?: string | null;
  source?: string | null;
  precio_hora?: number | null;
  precio_dia?: number | null;
  precio_noche?: number | null;
  precio_semana?: number | null;
  horas?: number | null;
  dias?: number | null;
  dias_noche?: number | null;
  semanas?: number | null;
  jornadas_validadas?: number | null;
  jornadas_pendientes?: number | null;
  bonos?: readonly LineaConceptoRecibo[] | null;
  deducciones?: readonly LineaConceptoRecibo[] | null;
  total: number;
  // Valores ya resueltos por las reglas de PagoPersonalScreen:
  devengadoBase: number;
  desgloseBaseTxt: string;
  devengadoTotal: number;
  devengadoDescTxt: string;
  horasExtrasCant: number;
  horasExtrasPrecio: number;
  horasExtrasMonto: number;
  precioNocheEfectivo: number;
  diasNocheEfectivos: number;
  precioModoSimple: number;
  cantidadModoSimple: number;
  quincenaFija?: { precio: number; cantidad: number } | null;
  pagado: number;
  saldo: number;
  abonos: readonly AbonoReciboStaff[];
}

export interface OpcionesLotePagoPersonal {
  empresaNombre: string;
  periodoNombre: string;
  periodoTipoLabel: string;
  modoPago: 'hora' | 'dia' | 'semana';
  modoLabel: string;
  unidadModo: string;
  fechaDesde: string;
  fechaHasta: string;
  tasaPeriodo?: number | null;
  items: readonly ItemReciboPagoPersonal[];
  porHoja?: RecibosPorHoja;
  emitida?: string;
}

export function armarRecibosLotePagoPersonal(opts: OpcionesLotePagoPersonal): string {
  const {
    empresaNombre,
    periodoNombre,
    periodoTipoLabel,
    modoPago,
    modoLabel,
    unidadModo,
    fechaDesde,
    fechaHasta,
    tasaPeriodo,
    items,
    porHoja = 1,
  } = opts;
  const emitida = stampEmision(opts.emitida);
  const compacto = porHoja === 2;
  const tasa = tasaPeriodo && tasaPeriodo > 0 ? tasaPeriodo : null;
  const bimo = (m: number) =>
    tasa ? `${fmtUsdRecibo(m)} (${fmtMontoVes(calcularVesDesdeUsd(m, tasa))})` : fmtUsdRecibo(m);

  const bloques = items.map((it, idx) => {
    const sub = `${it.person_name || '—'} · ${empresaNombre} · ${periodoNombre}${tasa ? ` · Tasa: ${fmtTasaCambio(tasa)}` : ''}`;
    const cab = membreteReciboHtml({
      titulo: 'Recibo de pago a personal',
      subtitulo: sub,
      emitida,
      compacto,
      indiceTexto: items.length > 1 ? `Recibo ${idx + 1} de ${items.length}` : undefined,
    });

    const bonosHtml = (it.bonos ?? [])
      .map((l) => `<tr><td>+ Bono: ${escReciboHtml(l.label || '—')}</td><td style="text-align:right">${bimo(l.amount)}</td></tr>`)
      .join('');
    const dedHtml = (it.deducciones ?? [])
      .map((l) => `<tr><td>− Deducción: ${escReciboHtml(l.label || '—')}</td><td style="text-align:right">−${bimo(l.amount)}</td></tr>`)
      .join('');
    const abonosHtml = it.abonos.length
      ? `<table class="rc-tbl"><thead><tr><th>Abono</th><th>Fecha</th><th>Método</th><th style="text-align:right">Monto</th></tr></thead>
          <tbody>${it.abonos
            .map(
              (p, i) =>
                `<tr><td>🟢 Abono ${i + 1}</td><td>${escReciboHtml(fmtFechaDMYRecibo(p.fecha))}</td><td>${escReciboHtml(p.metodo || '—')}</td><td style="text-align:right">${bimo(p.monto)}</td></tr>`
            )
            .join('')}
          <tr class="tot"><td colspan="3" style="text-align:right">Total abonado</td><td style="text-align:right">${bimo(it.pagado)}</td></tr></tbody></table>`
      : '';

    return `
      ${cab}
      <table class="rc-tbl"><tbody>
        <tr><td>Persona</td><td style="text-align:right"><b>${escReciboHtml(it.person_name || '—')}</b></td></tr>
        <tr><td>Cargo</td><td style="text-align:right">${escReciboHtml(it.cargo || '—')}</td></tr>
        <tr><td>Cédula</td><td style="text-align:right">${escReciboHtml(it.cedula || '—')}</td></tr>
        <tr><td>Empresa</td><td style="text-align:right">${escReciboHtml(empresaNombre)}</td></tr>
        <tr><td>Período</td><td style="text-align:right">${escReciboHtml(periodoTipoLabel)} · ${escReciboHtml(fmtFechaDMYRecibo(fechaDesde))} → ${escReciboHtml(fmtFechaDMYRecibo(fechaHasta))}</td></tr>
        <tr><td>Pago</td><td style="text-align:right">${escReciboHtml(it.quincenaFija ? 'Quincena fija' : modoLabel)}</td></tr>
        ${tasa ? `<tr><td>Tasa de cambio aplicada</td><td style="text-align:right"><b>${escReciboHtml(fmtTasaCambio(tasa))}</b></td></tr>` : ''}
        ${
          it.quincenaFija
            ? `<tr><td>Precio 📅 quincena fija</td><td style="text-align:right">${fmtUsdRecibo(it.quincenaFija.precio)}</td></tr>
               <tr><td>Cantidad</td><td style="text-align:right">${it.quincenaFija.cantidad} quinc.</td></tr>`
            : modoPago === 'dia'
              ? `<tr><td>Precio ☀️ día / 🌙 noche</td><td style="text-align:right">${fmtUsdRecibo(Number(it.precio_dia) || 0)} / ${fmtUsdRecibo(it.precioNocheEfectivo)}</td></tr>
                 <tr><td>Jornadas ☀️ día / 🌙 noche</td><td style="text-align:right">${Number(it.dias) || 0} / ${it.diasNocheEfectivos}</td></tr>`
              : `<tr><td>Precio (${escReciboHtml(modoLabel.toLowerCase())})</td><td style="text-align:right">${fmtUsdRecibo(it.precioModoSimple)}</td></tr>
                 <tr><td>Cantidad</td><td style="text-align:right">${it.cantidadModoSimple} ${escReciboHtml(unidadModo)}</td></tr>`
        }
        ${
          it.horasExtrasMonto > 0
            ? `<tr><td>Precio ⏱️ hora extra</td><td style="text-align:right">${fmtUsdRecibo(it.horasExtrasPrecio)}</td></tr>
               <tr><td>Cantidad ⏱️ horas extras</td><td style="text-align:right">${it.horasExtrasCant} h</td></tr>`
            : ''
        }
        ${
          it.source === 'auto'
            ? `<tr><td>Jornadas validadas / pendientes</td><td style="text-align:right">${Number(it.jornadas_validadas) || 0} / ${Number(it.jornadas_pendientes) || 0}</td></tr>`
            : ''
        }
      </tbody></table>
      <table class="rc-tbl"><thead><tr><th>Concepto</th><th style="text-align:right">Monto (USD / Bs)</th></tr></thead>
      <tbody>
        ${
          it.horasExtrasMonto > 0
            ? `<tr><td>Devengado base (${escReciboHtml(it.desgloseBaseTxt)})</td><td style="text-align:right">${bimo(it.devengadoBase)}</td></tr>
               <tr><td>+ ⏱️ Horas extras (${it.horasExtrasCant} h × ${fmtUsdRecibo(it.horasExtrasPrecio)})</td><td style="text-align:right">${bimo(it.horasExtrasMonto)}</td></tr>`
            : `<tr><td>Devengado (${escReciboHtml(it.devengadoDescTxt)})</td><td style="text-align:right">${bimo(it.devengadoTotal)}</td></tr>`
        }
        ${bonosHtml}
        ${dedHtml}
        <tr class="tot"><td>Total a pagar</td><td style="text-align:right">${bimo(it.total)}</td></tr>
      </tbody></table>
      ${abonosHtml}
      <div class="net" style="color:#111827">Total: ${bimo(it.total)}</div>
      <div class="net">Saldo pendiente: ${bimo(it.saldo)}</div>
      <div class="firmas">
        <div class="firma"><div class="l">${escReciboHtml(it.person_name || 'Trabajador')}</div><div class="s">Recibí conforme${it.cedula ? ' · C.I. ' + escReciboHtml(it.cedula) : ''}</div></div>
        <div class="firma"><div class="l">Administración</div><div class="s">Pagado por</div></div>
      </div>
      <div class="foot">${REPORT_BRAND_TXT} · Documento generado por el sistema de control interno</div>
    `;
  });

  return envolverBloquesEnDocumento(bloques, porHoja, `Recibos - ${periodoNombre}`);
}

// ── 2) NÓMINA POR EMPRESA / PERÍODO (`NominaScreen`: PayrollItem[]) ──────────

export interface ItemReciboNominaEmpresa {
  id: string;
  employee_name?: string | null;
  cargo?: string | null;
  ficha_number?: string | null;
  cedula?: string | null;
  hire_date?: string | null;
  base_amount: number;
  additions?: readonly LineaConceptoRecibo[] | null;
  deductions?: readonly LineaConceptoRecibo[] | null;
  net_amount: number;
}

export interface OpcionesLoteNominaEmpresa {
  empresaNombre: string;
  periodoNombre: string;
  fechaDesde: string;
  fechaHasta: string;
  tasaPeriodo?: number | null;
  items: readonly ItemReciboNominaEmpresa[];
  porHoja?: RecibosPorHoja;
  emitida?: string;
}

function sumarLineas(arr?: readonly LineaConceptoRecibo[] | null): number {
  return round2((arr ?? []).reduce((s, l) => s + (Number(l.amount) || 0), 0));
}

export function armarRecibosLoteNominaEmpresa(opts: OpcionesLoteNominaEmpresa): string {
  const { empresaNombre, periodoNombre, fechaDesde, fechaHasta, tasaPeriodo, items, porHoja = 1 } = opts;
  const emitida = stampEmision(opts.emitida);
  const compacto = porHoja === 2;
  const tasa = tasaPeriodo && tasaPeriodo > 0 ? tasaPeriodo : null;
  const bimo = (amt: number) => {
    const ves = calcularVesDesdeUsd(amt, tasa);
    return tasa && ves > 0
      ? `${fmtUsdRecibo(amt)} <span style="color:#475569;font-size:10.5px">(${escReciboHtml(fmtMontoVes(ves))})</span>`
      : fmtUsdRecibo(amt);
  };

  const bloques = items.map((it, idx) => {
    const add = it.additions ?? [];
    const ded = it.deductions ?? [];
    const totalAsig = round2((Number(it.base_amount) || 0) + sumarLineas(add));
    const totalDed = sumarLineas(ded);
    const sub = `${it.employee_name || '—'} · ${empresaNombre} · ${periodoNombre}${tasa ? ` · Tasa: ${fmtTasaCambio(tasa)}` : ''}`;
    const cab = membreteReciboHtml({
      titulo: 'Recibo de pago',
      subtitulo: sub,
      emitida,
      compacto,
      indiceTexto: items.length > 1 ? `Recibo ${idx + 1} de ${items.length}` : undefined,
    });
    const filaLinea = (l: LineaConceptoRecibo) =>
      `<tr><td>${escReciboHtml(l.label || '—')}</td><td style="text-align:right">${bimo(l.amount)}</td></tr>`;

    return `
      ${cab}
      <table class="rc-tbl"><tbody>
        <tr><td>Empleado</td><td style="text-align:right"><b>${escReciboHtml(it.employee_name || '—')}</b></td></tr>
        <tr><td>Cargo</td><td style="text-align:right">${escReciboHtml(it.cargo || '—')}</td></tr>
        <tr><td>N° de ficha</td><td style="text-align:right">${escReciboHtml(it.ficha_number || '—')}</td></tr>
        <tr><td>Cédula</td><td style="text-align:right">${escReciboHtml(it.cedula || '—')}</td></tr>
        <tr><td>Fecha de ingreso</td><td style="text-align:right">${escReciboHtml(fmtFechaDMYRecibo(it.hire_date))}</td></tr>
        <tr><td>Período</td><td style="text-align:right">${escReciboHtml(fmtFechaDMYRecibo(fechaDesde))} → ${escReciboHtml(fmtFechaDMYRecibo(fechaHasta))}</td></tr>
        ${tasa ? `<tr><td>Tasa de cambio aplicada</td><td style="text-align:right;font-weight:700">${escReciboHtml(fmtTasaCambio(tasa))}</td></tr>` : ''}
      </tbody></table>
      <table class="rc-tbl"><thead><tr><th>Asignaciones</th><th style="text-align:right">Monto</th></tr></thead>
      <tbody>
        <tr><td>Salario Semanal / Base</td><td style="text-align:right">${bimo(it.base_amount)}</td></tr>
        ${add.map(filaLinea).join('')}
        <tr class="tot"><td>Total asignaciones</td><td style="text-align:right">${bimo(totalAsig)}</td></tr>
      </tbody></table>
      ${
        ded.length
          ? `<table class="rc-tbl"><thead><tr><th>Deducciones</th><th style="text-align:right">Monto</th></tr></thead>
             <tbody>${ded.map(filaLinea).join('')}
               <tr class="tot"><td>Total deducciones</td><td style="text-align:right">${bimo(totalDed)}</td></tr>
             </tbody></table>`
          : ''
      }
      <div class="net">Neto a pagar: ${fmtUsdRecibo(it.net_amount)}${
        tasa
          ? `<div style="font-size:13px;color:#0f766e;margin-top:2px">Equivalente: ${escReciboHtml(fmtMontoVes(calcularVesDesdeUsd(it.net_amount, tasa)))}</div>`
          : ''
      }</div>
      <div class="firmas">
        <div class="firma"><div class="l">${escReciboHtml(it.employee_name || 'Trabajador')}</div><div class="s">Recibí conforme${it.cedula ? ' · C.I. ' + escReciboHtml(it.cedula) : ''}</div></div>
        <div class="firma"><div class="l">Administración</div><div class="s">Pagado por · ${escReciboHtml(empresaNombre)}</div></div>
      </div>
      <div class="foot">${REPORT_BRAND_TXT} · Documento generado por el sistema de control interno</div>
    `;
  });

  return envolverBloquesEnDocumento(bloques, porHoja, `Recibos - ${periodoNombre}`);
}

// ── 3) PAGO POR PERSONA (`PagoPorPersona`: movimientos individuales en lote) ─

export interface EntradaReciboPorPersona {
  empleadoNombre: string;
  cedula?: string | null;
  ficha?: string | null;
  cargo?: string | null;
  telefono?: string | null;
  estado?: string | null;
  bancoNombre?: string | null;
  bancoCuenta?: string | null;
  bancoTitular?: string | null;
  bancoCedulaTitular?: string | null;
  titularidadTerceroEtiqueta?: string | null;
  pagoMovilTelefono?: string | null;
  periodoTexto: string;
  frecuenciaDetalle: string;
  metodo?: string | null;
  concepto?: string | null;
  montoUsd: number;
  nota?: string | null;
  fechaPagoIso: string;
}

export function armarRecibosLotePorPersona(opts: {
  entradas: readonly EntradaReciboPorPersona[];
  tasaDia?: number | null;
  porHoja?: RecibosPorHoja;
  tituloArchivo?: string;
  emitida?: string;
}): string {
  const { entradas, tasaDia, porHoja = 1, tituloArchivo = 'Recibos de pago' } = opts;
  const emitida = stampEmision(opts.emitida);
  const compacto = porHoja === 2;
  const tasa = tasaDia && tasaDia > 0 ? tasaDia : null;

  const bloques = entradas.map((r, idx) => {
    const cab = membreteReciboHtml({
      titulo: 'Recibo de pago',
      subtitulo: `${r.empleadoNombre || '—'} · ${fmtFechaDMYRecibo(r.fechaPagoIso)}`,
      emitida,
      compacto,
      indiceTexto: entradas.length > 1 ? `Recibo ${idx + 1} de ${entradas.length}` : undefined,
    });
    const vesTxt = tasa ? fmtMontoVes(calcularVesDesdeUsd(r.montoUsd, tasa)) : '';
    return `
      ${cab}
      <h3 class="sec-h">Datos del trabajador</h3>
      <table class="rc-tbl"><tbody>
        <tr><td class="k">Nombre</td><td><b>${escReciboHtml(r.empleadoNombre || '—')}</b></td><td class="k">Cédula</td><td>${escReciboHtml(r.cedula || '—')}</td></tr>
        <tr><td class="k">Ficha</td><td>${escReciboHtml(r.ficha || '—')}</td><td class="k">Cargo</td><td>${escReciboHtml(r.cargo || '—')}</td></tr>
        <tr><td class="k">Teléfono</td><td>${escReciboHtml(r.telefono || '—')}</td><td class="k">Estado</td><td>${escReciboHtml(r.estado || '—')}</td></tr>
      </tbody></table>
      <h3 class="sec-h">Datos bancarios</h3>
      <table class="rc-tbl"><tbody>
        <tr><td class="k">Banco</td><td>${escReciboHtml(r.bancoNombre || '—')}</td><td class="k">Cuenta</td><td>${escReciboHtml(r.bancoCuenta || '—')}</td></tr>
        <tr><td class="k">Titular</td><td>${escReciboHtml(r.bancoTitular || r.empleadoNombre || '—')}</td><td class="k">C.I. titular</td><td>${escReciboHtml(r.bancoCedulaTitular || r.cedula || '—')}</td></tr>
        ${
          r.titularidadTerceroEtiqueta
            ? `<tr><td class="k">Titularidad</td><td colspan="3"><b>${escReciboHtml(r.titularidadTerceroEtiqueta)}</b>${
                r.pagoMovilTelefono ? ` · Pago Móvil: ${escReciboHtml(r.pagoMovilTelefono)}` : ''
              }</td></tr>`
            : ''
        }
      </tbody></table>
      <h3 class="sec-h">Detalle del pago</h3>
      <table class="rc-tbl"><tbody>
        <tr><td class="k">Período</td><td>${escReciboHtml(r.periodoTexto)}</td><td class="k">Frecuencia</td><td>${escReciboHtml(r.frecuenciaDetalle)}</td></tr>
        <tr><td class="k">Método</td><td>${escReciboHtml(r.metodo || '—')}</td><td class="k">Concepto</td><td>${escReciboHtml(r.concepto || '—')}</td></tr>
      </tbody></table>
      <div class="monto-box">
        MONTO PAGADO: <b>${fmtUsdRecibo(r.montoUsd)}</b>
        ${vesTxt ? `<div style="font-size:12.5px;margin-top:2px;font-weight:700">Equivalente: ${escReciboHtml(vesTxt)} (Tasa: ${escReciboHtml(fmtTasaCambio(tasa!))})</div>` : ''}
      </div>
      ${r.nota ? `<div class="nota-rc"><b>Nota:</b> ${escReciboHtml(r.nota)}</div>` : ''}
      <div class="firmas">
        <div class="firma"><div class="l">${escReciboHtml(r.empleadoNombre || 'Trabajador')}</div><div class="s">Recibí conforme${r.cedula ? ' · C.I. ' + escReciboHtml(r.cedula) : ''}</div></div>
        <div class="firma"><div class="l">SOS LA GUAIRA</div><div class="s">Entregó</div></div>
      </div>
      <div class="foot">${REPORT_BRAND_TXT} · Documento generado por el sistema de control interno</div>
    `;
  });

  return envolverBloquesEnDocumento(bloques, porHoja, tituloArchivo);
}
