// ============================================================================
// 📄 INFORME PDF (UN DÍA O POR RANGO) — PESTAÑA «📅 HOY» DE DISTRIBUCIÓN DE COMIDA
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// que el PDF refleje exactamente los mismos totales, porcentajes, empresas,
// carnets grupales, personas individuales y montos mostrados en pantalla,
// tanto para 1 día como para un rango de fechas.
// ============================================================================
import { DescuentoComida, PrecioComida } from './cobroComidas';
import {
  EntregaEmpresa,
  EntregaPersona,
  MapaGrupoQrReporte,
  OptsPrecioReporte,
  PlatoAPrecio,
  entregaPerteneceAGrupoQr,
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

function normalizarRango(fecha: string, hasta?: string | null): { desde: string; hasta: string; esRango: boolean; diasCalendario: number } {
  const a = String(fecha ?? '').slice(0, 10);
  const b = String(hasta || fecha || '').slice(0, 10);
  const desde = a <= b ? a : b;
  const fin = a <= b ? b : a;
  const esRango = !!desde && !!fin && desde !== fin;
  let diasCalendario = 1;
  if (esRango) {
    const t1 = Date.parse(`${desde}T12:00:00Z`);
    const t2 = Date.parse(`${fin}T12:00:00Z`);
    if (Number.isFinite(t1) && Number.isFinite(t2)) {
      diasCalendario = Math.max(1, Math.round((t2 - t1) / 86400000) + 1);
    }
  }
  return { desde, hasta: fin, esRango, diasCalendario };
}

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

function diaCortoCaracas(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      timeZone: CARACAS_TZ,
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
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

/** Detecta el nombre de un carnet grupal a partir de `gruposQrMapa` o, como respaldo, de la nota automática. */
function resolverGrupoQrDeEntrega(
  r: EntregaPersona,
  gruposQrMapa?: readonly MapaGrupoQrReporte[] | null,
): { id: string; nombre: string } | null {
  if (gruposQrMapa?.length) {
    for (const g of gruposQrMapa) {
      if (entregaPerteneceAGrupoQr(r, g)) return { id: g.id, nombre: g.nombre };
    }
  }
  const nota = String(r.note ?? '').trim();
  const m = nota.match(/^Despachado por QR grupal:\s*([^|·[\]]+)/i);
  if (m && m[1]?.trim()) {
    const nombre = m[1].trim();
    return { id: `nota:${nombre.toLowerCase()}`, nombre };
  }
  return null;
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
  /** Fecha del día (o fecha «Desde» cuando se pasa `hasta`). */
  fecha: string;
  /** Fecha «Hasta» opcional. Si difiere de `fecha`, genera informe por rango. */
  hasta?: string | null;
  modo?: ModoInformeHoyComida;
  entregasEmpresa: readonly EntregaEmpresa[];
  entregasPersona: readonly EntregaPersona[];
  /** Carnets grupales activos para separar «Carnets grupales» del personal individual. */
  gruposQrMapa?: readonly MapaGrupoQrReporte[] | null;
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
  .ch-kpis{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px}
  .ch-kpi{flex:1 1 100px;min-width:96px;border:1px solid #C9D2DC;border-top:3px solid #16324F;border-radius:6px;padding:6px 8px;background:#FAFBFD}
  .ch-kpi.pri{border-top-color:#1E3A5F;background:#F1F5F9}
  .ch-kpi .v{font-size:15.5px;font-weight:800;color:#16324F;line-height:1.12}
  .ch-kpi .l{font-size:7.8px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.3px;margin-top:2px}
  .ch-kpi .s{font-size:7.8px;color:#475569;margin-top:2px}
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
  .ch h3{font-size:10.2px;color:#1E3A5F;margin:8px 0 3px;page-break-after:avoid}
  .ch table{width:100%;border-collapse:collapse;font-size:9.2px;margin-bottom:6px}
  .ch th,.ch td{border:1px solid #C9D2DC;padding:3.5px 6px;text-align:left;vertical-align:top}
  .ch th{background:#16324F;color:#FFFFFF;font-size:8px;letter-spacing:.3px}
  .ch th.r,.ch td.r{text-align:right;font-variant-numeric:tabular-nums}
  .ch td.nw{white-space:nowrap}
  .ch tr:nth-child(even) td{background:#FAFBFD}
  .ch tr.tot td{background:#16324F;color:#FFFFFF;font-weight:800}
  .ch tr.sub td{background:#E8EEF5;color:#16324F;font-weight:800}
  .ch .sub-txt{font-size:8px;color:#64748B;font-weight:400}
  .ch .nota{font-size:8.5px;color:#475569;margin:3px 0 6px}
  .ch .warn{color:#B45309;font-weight:700}
  .ch .empty{padding:14px;border:1px dashed #CBD5E1;border-radius:6px;text-align:center;color:#64748B;font-size:10px}
`;

export function tituloInformeHoyComida(
  modo: ModoInformeHoyComida = 'detallado',
  esRango = false,
): string {
  const alcance = esRango ? 'de comidas por rango' : 'diario de comidas';
  return modo === 'resumido'
    ? `🍽️ Informe ${alcance} (Resumido)`
    : `🍽️ Informe ${alcance} (Detallado)`;
}

export function subtituloInformeHoyComida(
  fechaIso: string,
  modo?: ModoInformeHoyComida,
  hastaIso?: string | null,
): string {
  const { desde, hasta, esRango, diasCalendario } = normalizarRango(fechaIso, hastaIso);
  const base = esRango
    ? `Del ${dmy(desde)} al ${dmy(hasta)} (${diasCalendario} días)`
    : `${fechaLargaCaracas(desde)} · ${dmy(desde)}`;
  if (!modo) return base;
  return `${base} · ${modo === 'resumido' ? 'Resumen ejecutivo' : 'Detalle completo'}`;
}

export function nombreArchivoInformeHoyComida(
  fechaIso: string,
  modo: ModoInformeHoyComida = 'detallado',
  hastaIso?: string | null,
): string {
  const { desde, hasta, esRango } = normalizarRango(fechaIso, hastaIso);
  const tag = modo === 'resumido' ? 'Resumido' : 'Detallado';
  const rango = esRango
    ? `${dmy(desde)} a ${dmy(hasta)}`
    : dmy(desde);
  return `Informe Comidas ${tag} ${rango}`.replace(/\//g, '-');
}

export function cuerpoInformeHoyComida(d: DatosInformeHoyComida): string {
  const { desde, hasta, esRango, diasCalendario } = normalizarRango(d.fecha, d.hasta);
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

  const empPorTurno: Record<string, number> = {};
  const grpPorTurno: Record<string, number> = {};
  const indPorTurno: Record<string, number> = {};
  const usdPorTurno: Record<string, number> = {};

  type DiaAgg = { fecha: string; empresas: number; grupales: number; individuales: number; total: number; usd: number };
  const porDiaMap = new Map<string, DiaAgg>();
  const getDia = (iso: string): DiaAgg => {
    const f = String(iso || desde).slice(0, 10);
    let cur = porDiaMap.get(f);
    if (!cur) {
      cur = { fecha: f, empresas: 0, grupales: 0, individuales: 0, total: 0, usd: 0 };
      porDiaMap.set(f, cur);
    }
    return cur;
  };

  type EmpAgg = {
    nombre: string;
    porTurno: Record<string, number>;
    entregas: number;
    dias: Set<string>;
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
    const fDia = String(r.meal_date || desde).slice(0, 10);
    totalEmp += qty;
    empPorTurno[tk] = (empPorTurno[tk] || 0) + qty;

    const diaAgg = getDia(fDia);
    diaAgg.empresas += qty;
    diaAgg.total += qty;

    const k = String(r.company_id ?? r.company_name ?? 'Sin empresa');
    const cur = empMap.get(k) ?? {
      nombre: String(r.company_name ?? 'Sin empresa'),
      porTurno: {},
      entregas: 0,
      dias: new Set<string>(),
      lastAt: '',
      total: 0,
      usd: 0,
      sinPrecio: 0,
    };
    cur.porTurno[tk] = (cur.porTurno[tk] || 0) + qty;
    cur.entregas += 1;
    cur.dias.add(fDia);
    cur.total += qty;
    const at = String(r.delivered_at ?? '');
    if (at > cur.lastAt) cur.lastAt = at;

    if (conMontos && d.precios) {
      const m = montoDeEmpresa(r, d.precios, d.platoAPrecio, optsPrecio);
      if (m.conPrecio) {
        cur.usd = r2(cur.usd + m.monto);
        usdEmpTotal = r2(usdEmpTotal + m.monto);
        usdPorTurno[tk] = r2((usdPorTurno[tk] || 0) + m.monto);
        diaAgg.usd = r2(diaAgg.usd + m.monto);
      } else {
        cur.sinPrecio += Math.floor(qty);
      }
    }
    empMap.set(k, cur);
  }

  type PerAgg = {
    nombre: string;
    porTurno: Record<string, number>;
    dias: Set<string>;
    total: number;
    usd: number;
    sinPrecio: number;
    horas: string[];
    notas: string[];
  };

  type GrpAgg = {
    id: string;
    nombre: string;
    porTurno: Record<string, number>;
    personas: Map<string, PerAgg>;
    dias: Set<string>;
    lastAt: string;
    total: number;
    usd: number;
    sinPrecio: number;
  };

  const grpMap = new Map<string, GrpAgg>();
  const indMap = new Map<string, PerAgg>();

  let totalGrp = 0;
  let usdGrpTotal = 0;
  let totalInd = 0;
  let usdIndTotal = 0;

  const acumularPersona = (
    destino: Map<string, PerAgg>,
    r: EntregaPersona,
    tk: string,
    qty: number,
    fDia: string,
    montoRes: { conPrecio: boolean; monto: number } | null,
  ) => {
    const k = String(r.contacto_id ?? r.employee_id ?? r.employee_name ?? 'Sin nombre');
    const cur = destino.get(k) ?? {
      nombre: String(r.employee_name ?? 'Sin nombre'),
      porTurno: {},
      dias: new Set<string>(),
      total: 0,
      usd: 0,
      sinPrecio: 0,
      horas: [],
      notas: [],
    };
    cur.porTurno[tk] = (cur.porTurno[tk] || 0) + qty;
    cur.dias.add(fDia);
    cur.total += qty;
    const hr = horaCaracas(r.delivered_at);
    if (hr !== '—' && !cur.horas.includes(hr)) cur.horas.push(hr);
    const nota = String(r.note ?? '').trim();
    if (nota && !cur.notas.includes(nota)) cur.notas.push(nota);
    if (montoRes) {
      if (montoRes.conPrecio) cur.usd = r2(cur.usd + montoRes.monto);
      else cur.sinPrecio += Math.floor(qty);
    }
    destino.set(k, cur);
  };

  for (const r of personas) {
    const qty = Math.max(0, Number(r.meals) || 0);
    if (!qty) continue;
    const mt = String(r.meal_type || 'otros');
    const tk = TURNOS_BASE.some((t) => t.key === mt) ? mt : 'otros';
    const fDia = String(r.distribution_date || desde).slice(0, 10);
    const diaAgg = getDia(fDia);

    const montoRes = conMontos && d.precios
      ? montoDePersona(r, d.precios, d.platoAPrecio, optsPrecio)
      : null;
    if (montoRes?.conPrecio) {
      usdPorTurno[tk] = r2((usdPorTurno[tk] || 0) + montoRes.monto);
      diaAgg.usd = r2(diaAgg.usd + montoRes.monto);
    }

    const grp = resolverGrupoQrDeEntrega(r, d.gruposQrMapa);
    if (grp) {
      totalGrp += qty;
      grpPorTurno[tk] = (grpPorTurno[tk] || 0) + qty;
      diaAgg.grupales += qty;
      diaAgg.total += qty;
      if (montoRes?.conPrecio) usdGrpTotal = r2(usdGrpTotal + montoRes.monto);

      const gCur = grpMap.get(grp.id) ?? {
        id: grp.id,
        nombre: grp.nombre,
        porTurno: {},
        personas: new Map<string, PerAgg>(),
        dias: new Set<string>(),
        lastAt: '',
        total: 0,
        usd: 0,
        sinPrecio: 0,
      };
      gCur.porTurno[tk] = (gCur.porTurno[tk] || 0) + qty;
      gCur.dias.add(fDia);
      gCur.total += qty;
      const at = String(r.delivered_at ?? '');
      if (at > gCur.lastAt) gCur.lastAt = at;
      if (montoRes) {
        if (montoRes.conPrecio) gCur.usd = r2(gCur.usd + montoRes.monto);
        else gCur.sinPrecio += Math.floor(qty);
      }
      acumularPersona(gCur.personas, r, tk, qty, fDia, montoRes);
      grpMap.set(grp.id, gCur);
    } else {
      totalInd += qty;
      indPorTurno[tk] = (indPorTurno[tk] || 0) + qty;
      diaAgg.individuales += qty;
      diaAgg.total += qty;
      if (montoRes?.conPrecio) usdIndTotal = r2(usdIndTotal + montoRes.monto);
      acumularPersona(indMap, r, tk, qty, fDia, montoRes);
    }
  }

  const totalGeneral = totalEmp + totalGrp + totalInd;
  const hayGrupales = totalGrp > 0;
  const listaEmp = Array.from(empMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  const listaGrp = Array.from(grpMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  const listaInd = Array.from(indMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  const listaDias = Array.from(porDiaMap.values()).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const totalPersonasEnGrupos = listaGrp.reduce((s, g) => s + g.personas.size, 0);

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

  const comp = !esRango ? compararDiaComida(totalGeneral, d.ayerTotal) : null;

  if (totalGeneral === 0) {
    const msg = esRango
      ? `Sin comidas registradas del ${escHoy(dmy(desde))} al ${escHoy(dmy(hasta))}.`
      : `Sin comidas registradas el ${escHoy(dmy(desde))}.`;
    return `<div class="ch"><div class="empty">${msg}</div></div>`;
  }

  const hayOtros = ((empPorTurno.otros || 0) + (grpPorTurno.otros || 0) + (indPorTurno.otros || 0)) > 0;
  const turnos = hayOtros ? [...TURNOS_BASE, OTROS_TURNO] : [...TURNOS_BASE];

  // 1. Tarjetas KPI
  const kpis: string[] = [
    `<div class="ch-kpi pri">
      <div class="v">${totalGeneral}</div>
      <div class="l">🍽️ ${esRango ? 'Total comidas del rango' : 'Total comidas del día'}</div>
      ${
        esRango
          ? `<div class="s">${listaDias.length} día(s) con actividad · Prom. ${Math.round(totalGeneral / Math.max(1, listaDias.length))}/día (${diasCalendario} d en rango)</div>`
          : (comp ? `<div class="ch-badge ${comp.direccion}">${escHoy(comp.texto)}</div>` : '')
      }
    </div>`,
    `<div class="ch-kpi">
      <div class="v">${totalEmp}</div>
      <div class="l">🏢 Por empresa</div>
      <div class="s">${listaEmp.length} empresa(s) · ${pctFmt(totalEmp, totalGeneral)} del total${conMontos ? ` · ${usd(usdEmpTotal)}` : ''}</div>
    </div>`,
  ];

  if (hayGrupales) {
    kpis.push(
      `<div class="ch-kpi">
        <div class="v">${totalGrp}</div>
        <div class="l">👥 Carnets grupales</div>
        <div class="s">${listaGrp.length} grupo(s) · ${totalPersonasEnGrupos} pers. · ${pctFmt(totalGrp, totalGeneral)}${conMontos ? ` · ${usd(usdGrpTotal)}` : ''}</div>
      </div>`,
    );
  }

  kpis.push(
    `<div class="ch-kpi">
      <div class="v">${totalInd}</div>
      <div class="l">👤 ${hayGrupales ? 'Personal individual' : 'Por persona / carnet'}</div>
      <div class="s">${listaInd.length} persona(s) · ${pctFmt(totalInd, totalGeneral)} del total${conMontos ? ` · ${usd(usdIndTotal)}` : ''}</div>
    </div>`,
  );

  if (valor) {
    kpis.push(
      `<div class="ch-kpi pri">
        <div class="v">${usd(valor.totalUsd)}</div>
        <div class="l">💵 Valor estimado${conDesc ? ' (con desc.)' : ''}</div>
        <div class="s">${
          valor.descuentoAplicadoUsd > 0 ? `Desc. aplicados: −${usd(valor.descuentoAplicadoUsd)}` : (esRango ? 'Precios vigentes del rango' : 'Precios vigentes del día')
        }${valor.sinPrecio > 0 ? ` · <span class="warn">${valor.sinPrecio} sin precio</span>` : ''}</div>
      </div>`,
    );
  }

  // 2. Barra visual de proporción por turno + tabla de turnos
  const segsBar = turnos
    .map((t) => {
      const q = (empPorTurno[t.key] || 0) + (grpPorTurno[t.key] || 0) + (indPorTurno[t.key] || 0);
      if (q <= 0) return '';
      return `<div class="ch-bar-seg" style="flex:${q};background:${t.color}"></div>`;
    })
    .filter(Boolean)
    .join('');

  const leyendasBar = turnos
    .map((t) => {
      const q = (empPorTurno[t.key] || 0) + (grpPorTurno[t.key] || 0) + (indPorTurno[t.key] || 0);
      return `<span><i class="ch-dot" style="background:${t.color}"></i>${escHoy(t.label)}: <b>${q}</b> (${pctFmt(q, totalGeneral)})</span>`;
    })
    .join('');

  const filasTurnos = turnos
    .map((t) => {
      const qe = empPorTurno[t.key] || 0;
      const qg = grpPorTurno[t.key] || 0;
      const qi = indPorTurno[t.key] || 0;
      const qt = qe + qg + qi;
      return `<tr>
        <td><b>${t.icon} ${escHoy(t.label)}</b></td>
        <td class="r">${qe}</td>
        ${hayGrupales ? `<td class="r">${qg}</td>` : ''}
        <td class="r">${qi}</td>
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
          ${hayGrupales ? '<th class="r">Carnets grupales</th>' : ''}
          <th class="r">${hayGrupales ? 'Personal individual' : 'Personas / Carnet'}</th>
          <th class="r">Total</th>
          <th class="r">Participación (%)</th>
          ${conMontos ? '<th class="r">Valor estimado ($)</th>' : ''}
        </tr>
      </thead>
      <tbody>
        ${filasTurnos}
        <tr class="tot">
          <td>${esRango ? 'TOTAL DEL RANGO' : 'TOTAL DEL DÍA'}</td>
          <td class="r">${totalEmp}</td>
          ${hayGrupales ? `<td class="r">${totalGrp}</td>` : ''}
          <td class="r">${totalInd}</td>
          <td class="r">${totalGeneral}</td>
          <td class="r">100%</td>
          ${conMontos ? `<td class="r">${usd(valor?.totalUsd ?? 0)}</td>` : ''}
        </tr>
      </tbody>
    </table>
    ${valor && valor.sinPrecio > 0 ? `<div class="nota warn">⚠️ ${valor.sinPrecio} comida(s) del período no tienen precio asignado en Cobro y precios.</div>` : ''}
  `;

  // 2b. Resumen día por día (solo cuando es un rango multi-día)
  let bloqueDias = '';
  if (esRango && listaDias.length > 0) {
    const filasDias = listaDias
      .map((dia) => `<tr>
        <td class="nw"><b>${escHoy(diaCortoCaracas(dia.fecha))}</b></td>
        <td class="r">${dia.empresas}</td>
        ${hayGrupales ? `<td class="r">${dia.grupales}</td>` : ''}
        <td class="r">${dia.individuales}</td>
        <td class="r"><b>${dia.total}</b></td>
        <td class="r">${pctFmt(dia.total, totalGeneral)}</td>
        ${conMontos ? `<td class="r">${usd(dia.usd)}</td>` : ''}
      </tr>`)
      .join('');
    bloqueDias = `
      <h2>📅 Resumen día por día (${listaDias.length} día(s) con actividad)</h2>
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th class="r">Empresas</th>
            ${hayGrupales ? '<th class="r">Carnets grupales</th>' : ''}
            <th class="r">${hayGrupales ? 'Personal individual' : 'Personas / Carnet'}</th>
            <th class="r">Total</th>
            <th class="r">Participación (%)</th>
            ${conMontos ? '<th class="r">Valor estimado ($)</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${filasDias}
          <tr class="tot">
            <td>TOTAL (${listaDias.length} día(s))</td>
            <td class="r">${totalEmp}</td>
            ${hayGrupales ? `<td class="r">${totalGrp}</td>` : ''}
            <td class="r">${totalInd}</td>
            <td class="r">${totalGeneral}</td>
            <td class="r">100%</td>
            ${conMontos ? `<td class="r">${usd(valor?.totalUsd ?? 0)}</td>` : ''}
          </tr>
        </tbody>
      </table>
    `;
  }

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
          <td class="r nw">${esRango ? `${g.dias.size} d` : escHoy(horaCaracas(g.lastAt))}</td>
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
            <th class="r">${esRango ? 'Días' : 'Última hora'}</th>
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

  // 4. Tabla de Carnets Grupales (mismo formato ejecutivo que Empresas — visible en Resumido y Detallado)
  let bloqueGrp = '';
  if (listaGrp.length > 0) {
    const thTurnos = turnos.map((t) => `<th class="r">${escHoy(t.label)}</th>`).join('');
    const totTurnosGrp = turnos.map((t) => `<td class="r">${grpPorTurno[t.key] || 0}</td>`).join('');
    const filasGrp = listaGrp
      .map((g, idx) => {
        const tdsTurno = turnos.map((t) => `<td class="r">${g.porTurno[t.key] || 0}</td>`).join('');
        return `<tr>
          <td class="r">${idx + 1}</td>
          <td><b>${escHoy(g.nombre)}</b></td>
          ${tdsTurno}
          <td class="r">${g.personas.size}</td>
          <td class="r nw">${esRango ? `${g.dias.size} d` : escHoy(horaCaracas(g.lastAt))}</td>
          <td class="r"><b>${g.total}</b></td>
          ${conMontos ? `<td class="r">${usd(g.usd)}${g.sinPrecio > 0 ? ` <span class="warn">(${g.sinPrecio} s/p)</span>` : ''}</td>` : ''}
        </tr>`;
      })
      .join('');

    bloqueGrp = `
      <h2>👥 Entregas por carnet grupal (${listaGrp.length})</h2>
      <table>
        <thead>
          <tr>
            <th class="r">#</th>
            <th>Carnet grupal</th>
            ${thTurnos}
            <th class="r">Personas</th>
            <th class="r">${esRango ? 'Días' : 'Última hora'}</th>
            <th class="r">Total</th>
            ${conMontos ? '<th class="r">Valor ($)</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${filasGrp}
          <tr class="tot">
            <td></td>
            <td>TOTAL CARNETS GRUPALES (${listaGrp.length})</td>
            ${totTurnosGrp}
            <td class="r">${totalPersonasEnGrupos}</td>
            <td class="r">—</td>
            <td class="r">${totalGrp}</td>
            ${conMontos ? `<td class="r">${usd(usdGrpTotal)}</td>` : ''}
          </tr>
        </tbody>
      </table>
    `;
  }

  const renderTablaPersonas = (lista: PerAgg[], etiquetaTotal: string, porTurnoTot: Record<string, number>, totComidas: number, totUsd: number): string => {
    const thTurnos = turnos.map((t) => `<th class="r">${escHoy(t.label)}</th>`).join('');
    const totTurnosPer = turnos.map((t) => `<td class="r">${porTurnoTot[t.key] || 0}</td>`).join('');
    const filasPer = lista
      .map((p, idx) => {
        const tdsTurno = turnos.map((t) => `<td class="r">${p.porTurno[t.key] || 0}</td>`).join('');
        const fechasOrd = Array.from(p.dias).sort().map((f) => dmy(f).slice(0, 5));
        const det = esRango
          ? [
              fechasOrd.length <= 4 ? fechasOrd.join(', ') : `${fechasOrd[0]} … ${fechasOrd[fechasOrd.length - 1]} (${fechasOrd.length} d)`,
              p.notas.length ? p.notas.slice(0, 2).join(' · ') : '',
            ].filter(Boolean).join(' · ') || '—'
          : [
              p.horas.length ? p.horas.join(', ') : '',
              p.notas.length ? p.notas.join(' · ') : '',
            ].filter(Boolean).join(' · ') || '—';
        return `<tr>
          <td class="r">${idx + 1}</td>
          <td><b>${escHoy(p.nombre)}</b></td>
          ${tdsTurno}
          ${esRango ? `<td class="r nw">${p.dias.size} d</td>` : ''}
          <td class="r"><b>${p.total}</b></td>
          ${conMontos ? `<td class="r">${usd(p.usd)}${p.sinPrecio > 0 ? ` <span class="warn">(${p.sinPrecio} s/p)</span>` : ''}</td>` : ''}
          <td><span class="sub-txt">${escHoy(det)}</span></td>
        </tr>`;
      })
      .join('');

    return `
      <table>
        <thead>
          <tr>
            <th class="r">#</th>
            <th>Persona / Carnet</th>
            ${thTurnos}
            ${esRango ? '<th class="r">Días</th>' : ''}
            <th class="r">Total</th>
            ${conMontos ? '<th class="r">Valor ($)</th>' : ''}
            <th>${esRango ? 'Fechas / Detalle' : 'Hora(s) / Detalle'}</th>
          </tr>
        </thead>
        <tbody>
          ${filasPer}
          <tr class="tot">
            <td></td>
            <td>${escHoy(etiquetaTotal)}</td>
            ${totTurnosPer}
            ${esRango ? '<td class="r">—</td>' : ''}
            <td class="r">${totComidas}</td>
            ${conMontos ? `<td class="r">${usd(totUsd)}</td>` : ''}
            <td></td>
          </tr>
        </tbody>
      </table>
    `;
  };

  // 5. Detalle de personas (en Detallado: primero desglose de cada carnet grupal, luego personal individual; en Resumido: nota resumen de personal individual)
  const modo: ModoInformeHoyComida = d.modo === 'resumido' ? 'resumido' : 'detallado';
  let bloqueDetGrupos = '';
  let bloqueInd = '';

  if (modo === 'resumido') {
    if (listaInd.length > 0) {
      const detTurnosInd = turnos
        .filter((t) => (indPorTurno[t.key] || 0) > 0)
        .map((t) => `${t.label}: <b>${indPorTurno[t.key]}</b>`)
        .join(' · ');
      bloqueInd = `
        <div class="ch-bar-wrap" style="margin-top:8px">
          <div style="font-size:9.5px;color:#16324F;font-weight:800;margin-bottom:3px">
            👤 ${hayGrupales ? 'Personal individual / otros carnets (resumen)' : 'Entregas individuales por persona / carnet (resumen)'}
          </div>
          <div style="font-size:9px;color:#334155">
            <b>${listaInd.length}</b> persona(s) atendida(s) · <b>${totalInd}</b> comida(s)${conMontos ? ` · Valor: <b>${usd(usdIndTotal)}</b>` : ''}${detTurnosInd ? ` (${detTurnosInd})` : ''}.
            <span class="sub-txt">El listado individual completo figura en el PDF Detallado.</span>
          </div>
        </div>
      `;
    }
  } else {
    if (listaGrp.length > 0) {
      const subtablas = listaGrp.map((g) => {
        const integrantes = Array.from(g.personas.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
        return `
          <h3>👥 ${escHoy(g.nombre)} — ${integrantes.length} persona(s) · ${g.total} comida(s)${conMontos ? ` · ${usd(g.usd)}` : ''}</h3>
          ${renderTablaPersonas(integrantes, `SUBTOTAL ${g.nombre} (${integrantes.length})`, g.porTurno, g.total, g.usd)}
        `;
      }).join('');
      bloqueDetGrupos = `<h2>👥 Detalle de personal por carnet grupal</h2>${subtablas}`;
    }
    if (listaInd.length > 0) {
      bloqueInd = `
        <h2>👤 ${hayGrupales ? `Personal individual / otros carnets (${listaInd.length})` : `Entregas por persona / carnet (${listaInd.length})`}</h2>
        ${renderTablaPersonas(listaInd, `TOTAL ${hayGrupales ? 'PERSONAL INDIVIDUAL' : 'PERSONAS'} (${listaInd.length})`, indPorTurno, totalInd, usdIndTotal)}
      `;
    }
  }

  return `<div class="ch">
    <div class="ch-kpis">${kpis.join('')}</div>
    ${tablaTurnos}
    ${bloqueDias}
    ${bloqueEmp}
    ${bloqueGrp}
    ${bloqueDetGrupos}
    ${bloqueInd}
  </div>`;
}
