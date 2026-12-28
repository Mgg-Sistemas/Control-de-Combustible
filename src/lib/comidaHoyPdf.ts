// ============================================================================
// 📄 INFORME PDF DEL DÍA — PESTAÑA «📅 HOY» DE DISTRIBUCIÓN DE COMIDA (28-dic-2026)
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// que el PDF refleje exactamente los mismos totales, porcentajes, empresas,
// personas y montos mostrados en la pestaña «📅 Hoy».
// ============================================================================
import { DescuentoComida, PrecioComida } from './cobroComidas';
import {
  EntregaEmpresa,
  EntregaPersona,
  OptsPrecioReporte,
  PlatoAPrecio,
  montoDeEmpresa,
  montoDePersona,
} from './comidaReporte';
import {
  calcularValorEntregasComida,
  compararDiaComida,
  descuentosEfectivos,
} from './comidaVista';

const CARACAS_TZ = 'America/Caracas';
const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export const escHoy = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string
  ));

const usd = (n: number) =>
  `$${Number(n || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const pctFmt = (parte: number, todo: number) => {
  if (!todo || todo <= 0) return '0%';
  return `${Math.round((Math.max(0, parte) / todo) * 100)}%`;
};

const dmy = (iso: string) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso ?? '');
};

function fechaLargaCaracas(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      timeZone: CARACAS_TZ,
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${String(iso).slice(0, 10)}T12:00:00`));
  } catch {
    return dmy(iso);
  }
}

function horaCaracas(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('es-VE', {
      timeZone: CARACAS_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '—';
  }
}

const TURNOS_BASE: readonly { key: string; label: string; icon: string; color: string }[] = [
  { key: 'desayuno', label: 'Desayuno', icon: '🌅', color: '#D97706' },
  { key: 'almuerzo', label: 'Almuerzo', icon: '🍽️', color: '#2563EB' },
  { key: 'lunch', label: 'Lunch', icon: '🥪', color: '#16A34A' },
  { key: 'cena', label: 'Cena', icon: '🌙', color: '#7C3AED' },
];

const OTROS_TURNO = { key: 'otros', label: 'Otros', icon: '➕', color: '#64748B' };

export type ModoInformeHoyComida = 'resumido' | 'detallado';

export type DatosInformeHoyComida = {
  fecha: string;
  modo?: ModoInformeHoyComida;
  entregasEmpresa: readonly EntregaEmpresa[];
  entregasPersona: readonly EntregaPersona[];
  ayerTotal?: number | null;
  puedeVerMontos: boolean;
  precios?: PrecioComida[] | null;
  platoAPrecio?: PlatoAPrecio;
  descuentos?: readonly DescuentoComida[] | null;
  conDescuentos?: boolean;
  encargadoPorContacto?: Map<string, string | null> | null;
  encargadoPorEmpleado?: Map<string, string | null> | null;
};

export const CSS_INFORME_HOY_COMIDA = `
  .foot{margin-top:10px;padding-top:6px}
  .ch-kpis{display:flex;flex-wrap:wrap;gap:7px;margin:2px 0 9px}
  .ch-kpi{flex:1 1 135px;border:1px solid #C9D2DC;border-top:3px solid #16324F;border-radius:6px;padding:7px 9px;background:#FAFBFD}
  .ch-kpi.pri{border-top-color:#1E3A5F;background:#F1F5F9}
  .ch-kpi .v{font-size:17px;font-weight:800;color:#16324F;line-height:1.12}
  .ch-kpi .l{font-size:8.2px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.35px;margin-top:2px}
  .ch-kpi .s{font-size:8.2px;color:#475569;margin-top:2px}
  .ch-badge{display:inline-block;margin-top:3px;padding:1.5px 6px;border-radius:999px;font-size:7.8px;font-weight:800}
  .ch-badge.sube{background:#DCFCE7;color:#166534;border:1px solid #86EFAC}
  .ch-badge.baja{background:#FEF3C7;color:#92400E;border:1px solid #FCD34D}
  .ch-badge.igual{background:#E2E8F0;color:#334155;border:1px solid #CBD5E1}
  .ch-bar-wrap{margin:4px 0 8px;padding:6px 9px;border:1px solid #C9D2DC;border-radius:6px;background:#FAFBFD;break-inside:avoid;page-break-inside:avoid}
  .ch-bar{display:flex;height:8px;border-radius:999px;overflow:hidden;background:#E2E8F0;gap:2px}
  .ch-bar-seg{height:100%}
  .ch-bar-leg{display:flex;flex-wrap:wrap;gap:9px;margin-top:5px;font-size:8.2px;color:#334155;font-weight:700}
  .ch-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:middle}
  .ch h2{font-size:12px;color:#16324F;margin:10px 0 4px;border-bottom:2px solid #16324F;padding-bottom:2px;page-break-after:avoid}
  .ch table{width:100%;border-collapse:collapse;font-size:9.2px;margin-bottom:6px}
  .ch th,.ch td{border:1px solid #C9D2DC;padding:3.5px 6px;text-align:left;vertical-align:top}
  .ch th{background:#16324F;color:#FFFFFF;font-size:8px;letter-spacing:.3px}
  .ch th.r,.ch td.r{text-align:right;font-variant-numeric:tabular-nums}
  .ch td.nw{white-space:nowrap}
  .ch tr:nth-child(even) td{background:#FAFBFD}
  .ch tr.tot td{background:#16324F;color:#FFFFFF;font-weight:800}
  .ch .sub-txt{font-size:8px;color:#64748B;font-weight:400}
  .ch .nota{font-size:8.5px;color:#475569;margin:3px 0 6px}
  .ch .warn{color:#B45309;font-weight:700}
  .ch .empty{padding:14px;border:1px dashed #CBD5E1;border-radius:6px;text-align:center;color:#64748B;font-size:10px}
`;

export function tituloInformeHoyComida(modo: ModoInformeHoyComida = 'detallado'): string {
  return modo === 'resumido'
    ? '🍽️ Informe diario de comidas (Resumido)'
    : '🍽️ Informe diario de comidas (Detallado)';
}

export function subtituloInformeHoyComida(fechaIso: string, modo?: ModoInformeHoyComida): string {
  const base = `${fechaLargaCaracas(fechaIso)} · ${dmy(fechaIso)}`;
  if (!modo) return base;
  return `${base} · ${modo === 'resumido' ? 'Resumen ejecutivo' : 'Detalle completo'}`;
}

export function nombreArchivoInformeHoyComida(fechaIso: string, modo: ModoInformeHoyComida = 'detallado'): string {
  const tag = modo === 'resumido' ? 'Resumido' : 'Detallado';
  return `Informe Comidas ${tag} ${dmy(fechaIso).replace(/\//g, '-')}`;
}

export function cuerpoInformeHoyComida(d: DatosInformeHoyComida): string {
  const empresas = d.entregasEmpresa ?? [];
  const personas = d.entregasPersona ?? [];
  const conMontos = !!(d.puedeVerMontos && d.precios);
  const conDesc = d.conDescuentos !== false;
  const descAct = descuentosEfectivos(d.descuentos, conDesc);
  const optsPrecio: OptsPrecioReporte | undefined =
    descAct.length || d.encargadoPorContacto?.size || d.encargadoPorEmpleado?.size
      ? {
          descuentos: descAct,
          encargadoPorContacto: d.encargadoPorContacto,
          encargadoPorEmpleado: d.encargadoPorEmpleado,
        }
      : undefined;

  // Totales por turno (separando empresas y personas)
  const empPorTurno: Record<string, number> = {};
  const perPorTurno: Record<string, number> = {};
  const usdPorTurno: Record<string, number> = {};

  type EmpAgg = {
    nombre: string;
    porTurno: Record<string, number>;
    entregas: number;
    lastAt: string;
    total: number;
    usd: number;
    sinPrecio: number;
  };
  const empMap = new Map<string, EmpAgg>();

  let totalEmp = 0;
  let usdEmpTotal = 0;

  for (const r of empresas) {
    const qty = Math.max(0, Number(r.delivered) || 0);
    if (!qty) continue;
    const mt = String(r.meal_type || 'otros');
    const tk = TURNOS_BASE.some((t) => t.key === mt) ? mt : 'otros';
    totalEmp += qty;
    empPorTurno[tk] = (empPorTurno[tk] || 0) + qty;

    const k = String(r.company_id ?? r.company_name ?? 'Sin empresa');
    const cur = empMap.get(k) ?? {
      nombre: String(r.company_name ?? 'Sin empresa'),
      porTurno: {},
      entregas: 0,
      lastAt: '',
      total: 0,
      usd: 0,
      sinPrecio: 0,
    };
    cur.porTurno[tk] = (cur.porTurno[tk] || 0) + qty;
    cur.entregas += 1;
    cur.total += qty;
    const at = String(r.delivered_at ?? '');
    if (at > cur.lastAt) cur.lastAt = at;

    if (conMontos && d.precios) {
      const m = montoDeEmpresa(r, d.precios, d.platoAPrecio, optsPrecio);
      if (m.conPrecio) {
        cur.usd = r2(cur.usd + m.monto);
        usdEmpTotal = r2(usdEmpTotal + m.monto);
        usdPorTurno[tk] = r2((usdPorTurno[tk] || 0) + m.monto);
      } else {
        cur.sinPrecio += Math.floor(qty);
      }
    }
    empMap.set(k, cur);
  }

  type PerAgg = {
    nombre: string;
    porTurno: Record<string, number>;
    total: number;
    usd: number;
    sinPrecio: number;
    horas: string[];
    notas: string[];
  };
  const perMap = new Map<string, PerAgg>();

  let totalPers = 0;
  let usdPersTotal = 0;

  for (const r of personas) {
    const qty = Math.max(0, Number(r.meals) || 0);
    if (!qty) continue;
    const mt = String(r.meal_type || 'otros');
    const tk = TURNOS_BASE.some((t) => t.key === mt) ? mt : 'otros';
    totalPers += qty;
    perPorTurno[tk] = (perPorTurno[tk] || 0) + qty;

    const k = String(r.contacto_id ?? r.employee_id ?? r.employee_name ?? 'Sin nombre');
    const cur = perMap.get(k) ?? {
      nombre: String(r.employee_name ?? 'Sin nombre'),
      porTurno: {},
      total: 0,
      usd: 0,
      sinPrecio: 0,
      horas: [],
      notas: [],
    };
    cur.porTurno[tk] = (cur.porTurno[tk] || 0) + qty;
    cur.total += qty;
    const hr = horaCaracas(r.delivered_at);
    if (hr !== '—' && !cur.horas.includes(hr)) cur.horas.push(hr);
    const nota = String(r.note ?? '').trim();
    if (nota && !cur.notas.includes(nota)) cur.notas.push(nota);

    if (conMontos && d.precios) {
      const m = montoDePersona(r, d.precios, d.platoAPrecio, optsPrecio);
      if (m.conPrecio) {
        cur.usd = r2(cur.usd + m.monto);
        usdPersTotal = r2(usdPersTotal + m.monto);
        usdPorTurno[tk] = r2((usdPorTurno[tk] || 0) + m.monto);
      } else {
        cur.sinPrecio += Math.floor(qty);
      }
    }
    perMap.set(k, cur);
  }

  const totalGeneral = totalEmp + totalPers;
  const listaEmp = Array.from(empMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  const listaPer = Array.from(perMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));

  const valor = conMontos
    ? calcularValorEntregasComida({
        empresas,
        personas,
        precios: d.precios,
        platoAPrecio: d.platoAPrecio,
        descuentos: d.descuentos,
        conDescuentos: conDesc,
        encargadoPorContacto: d.encargadoPorContacto,
        encargadoPorEmpleado: d.encargadoPorEmpleado,
      })
    : null;

  const comp = compararDiaComida(totalGeneral, d.ayerTotal);

  if (totalGeneral === 0) {
    return `<div class="ch"><div class="empty">Sin comidas registradas el ${escHoy(dmy(d.fecha))}.</div></div>`;
  }

  const hayOtros = ((empPorTurno.otros || 0) + (perPorTurno.otros || 0)) > 0;
  const turnos = hayOtros ? [...TURNOS_BASE, OTROS_TURNO] : [...TURNOS_BASE];

  // 1. Tarjetas KPI
  const kpis: string[] = [
    `<div class="ch-kpi pri">
      <div class="v">${totalGeneral}</div>
      <div class="l">🍽️ Total comidas del día</div>
      ${comp ? `<div class="ch-badge ${comp.direccion}">${escHoy(comp.texto)}</div>` : ''}
    </div>`,
    `<div class="ch-kpi">
      <div class="v">${totalEmp}</div>
      <div class="l">🏢 Por empresa</div>
      <div class="s">${listaEmp.length} empresa(s) · ${pctFmt(totalEmp, totalGeneral)} del total${conMontos ? ` · ${usd(usdEmpTotal)}` : ''}</div>
    </div>`,
    `<div class="ch-kpi">
      <div class="v">${totalPers}</div>
      <div class="l">👤 Por persona / carnet</div>
      <div class="s">${listaPer.length} persona(s) · ${pctFmt(totalPers, totalGeneral)} del total${conMontos ? ` · ${usd(usdPersTotal)}` : ''}</div>
    </div>`,
  ];

  if (valor) {
    kpis.push(
      `<div class="ch-kpi pri">
        <div class="v">${usd(valor.totalUsd)}</div>
        <div class="l">💵 Valor estimado${conDesc ? ' (con desc.)' : ''}</div>
        <div class="s">${
          valor.descuentoAplicadoUsd > 0 ? `Desc. aplicados: −${usd(valor.descuentoAplicadoUsd)}` : 'Precios vigentes del día'
        }${valor.sinPrecio > 0 ? ` · <span class="warn">${valor.sinPrecio} sin precio</span>` : ''}</div>
      </div>`,
    );
  }

  // 2. Barra visual de proporción por turno + tabla de turnos
  const segsBar = turnos
    .map((t) => {
      const q = (empPorTurno[t.key] || 0) + (perPorTurno[t.key] || 0);
      if (q <= 0) return '';
      return `<div class="ch-bar-seg" style="flex:${q};background:${t.color}"></div>`;
    })
    .filter(Boolean)
    .join('');

  const leyendasBar = turnos
    .map((t) => {
      const q = (empPorTurno[t.key] || 0) + (perPorTurno[t.key] || 0);
      return `<span><i class="ch-dot" style="background:${t.color}"></i>${escHoy(t.label)}: <b>${q}</b> (${pctFmt(q, totalGeneral)})</span>`;
    })
    .join('');

  const filasTurnos = turnos
    .map((t) => {
      const qe = empPorTurno[t.key] || 0;
      const qp = perPorTurno[t.key] || 0;
      const qt = qe + qp;
      return `<tr>
        <td><b>${t.icon} ${escHoy(t.label)}</b></td>
        <td class="r">${qe}</td>
        <td class="r">${qp}</td>
        <td class="r"><b>${qt}</b></td>
        <td class="r">${pctFmt(qt, totalGeneral)}</td>
        ${conMontos ? `<td class="r">${usd(usdPorTurno[t.key] || 0)}</td>` : ''}
      </tr>`;
    })
    .join('');

  const tablaTurnos = `
    <h2>📊 Distribución por turno</h2>
    <div class="ch-bar-wrap">
      <div class="ch-bar">${segsBar}</div>
      <div class="ch-bar-leg">${leyendasBar}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Turno / Comida</th>
          <th class="r">Empresas</th>
          <th class="r">Personas / Carnet</th>
          <th class="r">Total</th>
          <th class="r">Participación (%)</th>
          ${conMontos ? '<th class="r">Valor estimado ($)</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${filasTurnos}
        <tr class="tot">
          <td>TOTAL DEL DÍA</td>
          <td class="r">${totalEmp}</td>
          <td class="r">${totalPers}</td>
          <td class="r">${totalGeneral}</td>
          <td class="r">100%</td>
          ${conMontos ? `<td class="r">${usd(valor?.totalUsd ?? 0)}</td>` : ''}
        </tr>
      </tbody>
    </table>
    ${valor && valor.sinPrecio > 0 ? `<div class="nota warn">⚠️ ${valor.sinPrecio} comida(s) del día no tienen precio asignado en Cobro y precios.</div>` : ''}
  `;

  // 3. Tabla de Empresas
  let bloqueEmp = '';
  if (listaEmp.length > 0) {
    const thTurnos = turnos.map((t) => `<th class="r">${escHoy(t.label)}</th>`).join('');
    const totTurnosEmp = turnos.map((t) => `<td class="r">${empPorTurno[t.key] || 0}</td>`).join('');
    const totEntregasEmp = listaEmp.reduce((a, g) => a + g.entregas, 0);
    const filasEmp = listaEmp
      .map((g, idx) => {
        const tdsTurno = turnos.map((t) => `<td class="r">${g.porTurno[t.key] || 0}</td>`).join('');
        return `<tr>
          <td class="r">${idx + 1}</td>
          <td><b>${escHoy(g.nombre)}</b></td>
          ${tdsTurno}
          <td class="r">${g.entregas}</td>
          <td class="r nw">${escHoy(horaCaracas(g.lastAt))}</td>
          <td class="r"><b>${g.total}</b></td>
          ${conMontos ? `<td class="r">${usd(g.usd)}${g.sinPrecio > 0 ? ` <span class="warn">(${g.sinPrecio} s/p)</span>` : ''}</td>` : ''}
        </tr>`;
      })
      .join('');

    bloqueEmp = `
      <h2>🏢 Entregas por empresa (${listaEmp.length})</h2>
      <table>
        <thead>
          <tr>
            <th class="r">#</th>
            <th>Empresa</th>
            ${thTurnos}
            <th class="r">Entregas</th>
            <th class="r">Última hora</th>
            <th class="r">Total</th>
            ${conMontos ? '<th class="r">Valor ($)</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${filasEmp}
          <tr class="tot">
            <td></td>
            <td>TOTAL EMPRESAS (${listaEmp.length})</td>
            ${totTurnosEmp}
            <td class="r">${totEntregasEmp}</td>
            <td class="r">—</td>
            <td class="r">${totalEmp}</td>
            ${conMontos ? `<td class="r">${usd(usdEmpTotal)}</td>` : ''}
          </tr>
        </tbody>
      </table>
    `;
  }

  // 4. Tabla de Personas / Carnet (completa en modo detallado; nota resumen en modo resumido)
  const modo: ModoInformeHoyComida = d.modo === 'resumido' ? 'resumido' : 'detallado';
  let bloquePers = '';
  if (listaPer.length > 0 && modo === 'resumido') {
    const detTurnosPer = turnos
      .filter((t) => (perPorTurno[t.key] || 0) > 0)
      .map((t) => `${t.label}: <b>${perPorTurno[t.key]}</b>`)
      .join(' · ');
    bloquePers = `
      <div class="ch-bar-wrap" style="margin-top:8px">
        <div style="font-size:9.5px;color:#16324F;font-weight:800;margin-bottom:3px">
          👤 Entregas individuales por persona / carnet (resumen)
        </div>
        <div style="font-size:9px;color:#334155">
          <b>${listaPer.length}</b> persona(s) atendida(s) · <b>${totalPers}</b> comida(s)${conMontos ? ` · Valor: <b>${usd(usdPersTotal)}</b>` : ''}${detTurnosPer ? ` (${detTurnosPer})` : ''}.
          <span class="sub-txt">El listado individual completo figura en el PDF Detallado.</span>
        </div>
      </div>
    `;
  } else if (listaPer.length > 0) {
    const thTurnos = turnos.map((t) => `<th class="r">${escHoy(t.label)}</th>`).join('');
    const totTurnosPer = turnos.map((t) => `<td class="r">${perPorTurno[t.key] || 0}</td>`).join('');
    const filasPer = listaPer
      .map((p, idx) => {
        const tdsTurno = turnos.map((t) => `<td class="r">${p.porTurno[t.key] || 0}</td>`).join('');
        const det = [
          p.horas.length ? p.horas.join(', ') : '',
          p.notas.length ? p.notas.join(' · ') : '',
        ].filter(Boolean).join(' · ') || '—';
        return `<tr>
          <td class="r">${idx + 1}</td>
          <td><b>${escHoy(p.nombre)}</b></td>
          ${tdsTurno}
          <td class="r"><b>${p.total}</b></td>
          ${conMontos ? `<td class="r">${usd(p.usd)}${p.sinPrecio > 0 ? ` <span class="warn">(${p.sinPrecio} s/p)</span>` : ''}</td>` : ''}
          <td><span class="sub-txt">${escHoy(det)}</span></td>
        </tr>`;
      })
      .join('');

    bloquePers = `
      <h2>👤 Entregas por persona / carnet (${listaPer.length})</h2>
      <table>
        <thead>
          <tr>
            <th class="r">#</th>
            <th>Persona / Carnet</th>
            ${thTurnos}
            <th class="r">Total</th>
            ${conMontos ? '<th class="r">Valor ($)</th>' : ''}
            <th>Hora(s) / Detalle</th>
          </tr>
        </thead>
        <tbody>
          ${filasPer}
          <tr class="tot">
            <td></td>
            <td>TOTAL PERSONAS (${listaPer.length})</td>
            ${totTurnosPer}
            <td class="r">${totalPers}</td>
            ${conMontos ? `<td class="r">${usd(usdPersTotal)}</td>` : ''}
            <td></td>
          </tr>
        </tbody>
      </table>
    `;
  }

  return `<div class="ch">
    <div class="ch-kpis">${kpis.join('')}</div>
    ${tablaTurnos}
    ${bloqueEmp}
    ${bloquePers}
  </div>`;
}
