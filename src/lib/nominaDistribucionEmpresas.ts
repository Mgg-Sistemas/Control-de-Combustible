// ============================================================================
// 🤝 DISTRIBUCIÓN EMPRESARIAL DE NÓMINA GENERAL:
//    GOLDEN TOUCH 1127 C.A. · COMPARTIDOS (GOLDEN TOUCH / LICCIONE) · CONSTRUCCIONES LICCIONE, C.A.
//
// Función PURA (sin React ni Supabase) para poder probarla en Node y garantizar
// que la clasificación del personal, totales USD/Bs, porcentajes y el informe
// PDF combinado (Resumen Ejecutivo + 3 informes detallados en un solo documento)
// cuadren al centavo.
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
import { cmpText, norm } from './text';

export type EmpresaDistribucionKey = 'golden' | 'compartidos' | 'liccione' | 'sin_asignar';
export type EmpresaDistribucionAsignable = 'golden' | 'compartidos' | 'liccione';

export const PREFIX_DISTRIBUCION_GT_LIC = '__nomina_dist_gt_lic__:';

export const EMPRESAS_DISTRIBUCION_META: Record<
  EmpresaDistribucionKey,
  {
    key: EmpresaDistribucionKey;
    label: string;
    shortLabel: string;
    icon: string;
    color: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  golden: {
    key: 'golden',
    label: 'GOLDEN TOUCH 1127 C.A.',
    shortLabel: 'Golden Touch',
    icon: '✨',
    color: '#D97706',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
  },
  compartidos: {
    key: 'compartidos',
    label: 'COMPARTIDOS (GOLDEN TOUCH / LICCIONE)',
    shortLabel: 'Compartidos (GT / Liccione)',
    icon: '🤝',
    color: '#2563EB',
    badgeBg: '#DBEAFE',
    badgeText: '#1E40AF',
  },
  liccione: {
    key: 'liccione',
    label: 'CONSTRUCCIONES LICCIONE, C.A.',
    shortLabel: 'Liccione',
    icon: '🏗️',
    color: '#0D9488',
    badgeBg: '#CCFBF1',
    badgeText: '#115E59',
  },
  sin_asignar: {
    key: 'sin_asignar',
    label: 'SIN ASIGNAR (OTRO PERSONAL)',
    shortLabel: 'Sin asignar',
    icon: '⬜',
    color: '#64748B',
    badgeBg: '#F1F5F9',
    badgeText: '#334155',
  },
};

export const ORDEN_EMPRESAS_DISTRIBUCION: readonly EmpresaDistribucionKey[] = [
  'golden',
  'compartidos',
  'liccione',
  'sin_asignar',
];

/**
 * Mapa de asignaciones guardadas por el usuario (sincronizado en Supabase + AsyncStorage).
 * Soporta claves por `employee_id` (`byEmployeeId`) y por nombre normalizado (`byName`).
 */
export type MapaDistribucionGtLic = {
  byEmployeeId: Record<string, EmpresaDistribucionAsignable>;
  byName: Record<string, EmpresaDistribucionAsignable>;
};

export const MAPA_DISTRIBUCION_VACIO: MapaDistribucionGtLic = {
  byEmployeeId: {},
  byName: {},
};

/**
 * Plantilla base oficial (verificada contra los 3 informes de Nómina General del 29/12/2026):
 * - 17 personas en Golden Touch 1127 C.A.
 * - 70 personas en Compartidos (Golden Touch / Liccione)
 * - 12 personas en Construcciones Liccione, C.A.
 * Cualquier cambio que haga el usuario en pantalla sobreescribe este respaldo y se
 * guarda en Supabase para futuras quincenas.
 */
const DEFAULT_GOLDEN_NAMES = [
  'MARIAN MALDONADO',
  'WINNERLY RODRIGUEZ',
  'EDUARDO HENRIQUEZ',
  'LUIS ARVELO',
  'FEIBER ALGUERA',
  'MAYKER NARVAEZ',
  'ORLANDO TROCER',
  'TITO VELIZ',
  'VIVIANA VELASQUEZ',
  'YORWINS ROJAS',
  'BREINER RODRIGUEZ',
  'GLENDER RODRIGUEZ',
  'JULIO GUILLEN',
  'LUIS SANCHEZ',
  'ANDRIHU CHIRINOS',
  'YHONAIKEL BONACI',
  'NELSON MODUGNO',
] as const;

const DEFAULT_LICCIONE_NAMES = [
  'CARLOS PERDOMO',
  'FERNANDO MARTINEZ',
  'RICHARD GARCIA',
  'DARBI MENDOZA',
  'DOUGLAS URIBE',
  'JAIME REQUENA',
  'JAIRO RAMIREZ',
  'JOSE BURGOS',
  'JUAN CELIS',
  'MIGUEL SANTAELLA',
  'NELSON VERA',
  'WALTER YRIARTE',
] as const;

const DEFAULT_COMPARTIDOS_NAMES = [
  'ADRIANA PIMENTEL',
  'ANA NIETO',
  'YAMILET OROPEZA',
  'ABRAHAM ALONZO',
  'ELIEZER ROA',
  'GABRIELA GONZALEZ',
  'ANDREA VEGAS',
  'ANTHONY MANSILLA',
  'ANTONI VARGAS',
  'ALZURIS GUZMAN',
  'ZAIMILE GUARDIA',
  'JOSE GUERRA',
  'JESUS ANTONIO GUERRA',
  'LUIS LONGART',
  'JOSNEIKER SAAVEDRA',
  'WILDERSON ROA',
  'JESUS PETIT',
  'ANGEL CADENA',
  'GREGORIS TORRES',
  'RICHARD YEGRES',
  'ALBERTO HERNANDEZ',
  'JESUS GUERRA',
  'JOHAN PROIETTO',
  'OSMAR ZAMBRANO',
  'MOISES MORA',
  'ANTHONY RIVERO',
  'AGATHA MENDOZA',
  'KRISMAR GARCIAS',
  'SUSEJ ROJAS',
  'NEYLIN AGUILERA',
  'ANGEL ROMERO',
  'CARLOS ARIENTA',
  'FRANK NARRO',
  'JAVIER LOPEZ',
  'JESUS BELTRAN',
  'JESUS PEREZ',
  'EDIONIS MORA',
  'REMBERTO ROJAS',
  'WENDY LOZADA',
  'DORIANNE PEREZ',
  'DIANA DE LA RANS',
  'JOEL GOMEZ',
  'YENNY GUANCHEZ',
  'YENNY HENANDEZ',
  'YENNY HERNANDEZ',
  'YULCELYS VERA',
  'DANIEL JIMENEZ',
  'ISRAEL URDANETA',
  'LUIS SOSA',
  'GREGORY CAMACHO',
  'DANIEL MACHADO',
  'ARCY FLAMES',
  'EDERSON MORA',
  'HARDOWAY BORJAS',
  'LUIS FERRER',
  'REINALDO GIL',
  'ROBINSSON ROA',
  'WILDEIBER ROA',
  'ABRAHAM OCHOA',
  'ALBERTO ACEVEDO',
  'ALBERTO VALDEZ',
  'JHON ROMERO',
  'JOSE BENITEZ',
  'JOSE DURAN',
  'LUIS FREITEZ',
  'PEDRO SILVA',
  'RAMON MARTINEZ',
  'ADELSO MARTINEZ',
  'MARTIN PEREZ',
  'LENISKA LEZAMA',
  'RAMON VILLAMIZAR',
] as const;

export function claveNombrePersona(nombre?: string | null): string {
  return norm(nombre ?? '').replace(/\s+/g, ' ').trim();
}

const DEFAULT_BY_NAME: Record<string, EmpresaDistribucionAsignable> = (() => {
  const m: Record<string, EmpresaDistribucionAsignable> = {};
  for (const n of DEFAULT_GOLDEN_NAMES) m[claveNombrePersona(n)] = 'golden';
  for (const n of DEFAULT_LICCIONE_NAMES) m[claveNombrePersona(n)] = 'liccione';
  for (const n of DEFAULT_COMPARTIDOS_NAMES) m[claveNombrePersona(n)] = 'compartidos';
  return m;
})();

export function normalizarMapaDistribucionGtLic(raw: unknown): MapaDistribucionGtLic {
  const out: MapaDistribucionGtLic = { byEmployeeId: {}, byName: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const obj = raw as Record<string, any>;
  const valid = (v: unknown): v is EmpresaDistribucionAsignable =>
    v === 'golden' || v === 'compartidos' || v === 'liccione';

  if (obj.byEmployeeId && typeof obj.byEmployeeId === 'object') {
    for (const [k, v] of Object.entries(obj.byEmployeeId)) {
      if (k && valid(v)) out.byEmployeeId[String(k).trim()] = v;
    }
  }
  if (obj.byName && typeof obj.byName === 'object') {
    for (const [k, v] of Object.entries(obj.byName)) {
      const ck = claveNombrePersona(k);
      if (ck && valid(v)) out.byName[ck] = v;
    }
  }
  return out;
}

export function extraerMapaDistribucionDeEmpresas(
  rows?: ReadonlyArray<{ name?: string | null }> | null,
): MapaDistribucionGtLic {
  if (!Array.isArray(rows) || !rows.length) return { byEmployeeId: {}, byName: {} };
  for (let i = rows.length - 1; i >= 0; i--) {
    const nm = String(rows[i]?.name ?? '');
    if (nm.startsWith(PREFIX_DISTRIBUCION_GT_LIC)) {
      try {
        const parsed = JSON.parse(nm.slice(PREFIX_DISTRIBUCION_GT_LIC.length));
        return normalizarMapaDistribucionGtLic(parsed);
      } catch {}
    }
  }
  return { byEmployeeId: {}, byName: {} };
}

/**
 * Clasifica un renglón de nómina en `golden` | `compartidos` | `liccione` | `sin_asignar`:
 * 1. Asignación manual guardada por `employee_id`
 * 2. Asignación manual guardada por nombre normalizado
 * 3. Empresa de nómina explícita en la ficha (`payroll_company_name`) si menciona Golden / Liccione / Compartidos
 * 4. Plantilla base verificada (los 99 trabajadores de los 3 informes oficiales)
 * 5. `sin_asignar` si es personal nuevo aún no clasificado
 */
export function resolverEmpresaDistribucion(params: {
  employeeId?: string | null;
  personName?: string | null;
  empresaFicha?: string | null;
  mapaGuardado?: MapaDistribucionGtLic | null;
}): EmpresaDistribucionKey {
  const { employeeId, personName, empresaFicha, mapaGuardado } = params;
  const eid = String(employeeId ?? '').trim();
  const nk = claveNombrePersona(personName);

  if (eid && mapaGuardado?.byEmployeeId?.[eid]) return mapaGuardado.byEmployeeId[eid];
  if (nk && mapaGuardado?.byName?.[nk]) return mapaGuardado.byName[nk];

  const ef = norm(empresaFicha ?? '');
  if (ef) {
    const tieneGolden = ef.includes('golden');
    const tieneLiccione = ef.includes('liccione');
    const esComp = ef.includes('compartid') || ef.includes('ambas') || (tieneGolden && tieneLiccione);
    if (esComp) return 'compartidos';
    if (tieneGolden) return 'golden';
    if (tieneLiccione) return 'liccione';
  }

  if (nk && DEFAULT_BY_NAME[nk]) return DEFAULT_BY_NAME[nk];
  return 'sin_asignar';
}

export type ItemConPeriodoDistribucion = {
  item: StaffPayItem;
  periodName: string;
  mode: StaffPayPeriod['mode'];
  status: StatusPeriodoNomina;
  tasa: number | null;
};

export type BucketDistribucionEmpresas = {
  key: EmpresaDistribucionKey;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  items: ItemConPeriodoDistribucion[];
  personasUnicas: number;
  renglones: number;
  conPago: number;
  devengadoUsd: number;
  bonosUsd: number;
  deduccionesUsd: number;
  totalUsd: number;
  totalVes: number;
  conTasaCount: number;
};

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

const UNIT: Record<string, string> = { hora: 'h', dia: 'd', semana: 'sem' };

/**
 * Agrupa renglones de 1 o varios períodos en los buckets Golden Touch, Compartidos,
 * Liccione y (opcionalmente) Sin asignar. Por defecto ignora renglones en $0,00
 * cuando `soloConMonto` es true (como en Nómina General, donde los 237 apartados están en $0).
 */
export function agruparPorDistribucionGtLic(params: {
  entries: readonly ItemConPeriodoDistribucion[];
  empresaFichaDe?: (item: StaffPayItem) => string | null | undefined;
  mapaGuardado?: MapaDistribucionGtLic | null;
  soloConMonto?: boolean;
}): BucketDistribucionEmpresas[] {
  const { entries, empresaFichaDe, mapaGuardado, soloConMonto = true } = params;
  const buckets = new Map<EmpresaDistribucionKey, BucketDistribucionEmpresas>();
  const uniqSets = new Map<EmpresaDistribucionKey, Set<string>>();

  for (const key of ORDEN_EMPRESAS_DISTRIBUCION) {
    const meta = EMPRESAS_DISTRIBUCION_META[key];
    buckets.set(key, {
      key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      icon: meta.icon,
      color: meta.color,
      items: [],
      personasUnicas: 0,
      renglones: 0,
      conPago: 0,
      devengadoUsd: 0,
      bonosUsd: 0,
      deduccionesUsd: 0,
      totalUsd: 0,
      totalVes: 0,
      conTasaCount: 0,
    });
    uniqSets.set(key, new Set<string>());
  }

  for (const entry of entries) {
    const { item, mode, status, tasa } = entry;
    const tot = round2(Number(item.total) || 0);
    if (soloConMonto && tot <= 0) continue;

    const empKey = resolverEmpresaDistribucion({
      employeeId: item.employee_id,
      personName: item.person_name,
      empresaFicha: empresaFichaDe ? empresaFichaDe(item) : null,
      mapaGuardado,
    });

    const b = buckets.get(empKey)!;
    const uSet = uniqSets.get(empKey)!;
    const personKey = item.employee_id || claveNombrePersona(item.person_name) || item.id;
    uSet.add(personKey);

    b.items.push(entry);
    b.renglones += 1;
    if (tot > 0) b.conPago += 1;
    b.devengadoUsd = round2(b.devengadoUsd + devengadoTotalOf(item, mode, status));
    b.bonosUsd = round2(b.bonosUsd + sumarLineasNomina(item.bonos));
    b.deduccionesUsd = round2(b.deduccionesUsd + sumarLineasNomina(item.deducciones));
    b.totalUsd = round2(b.totalUsd + tot);
    if (tasa && tasa > 0) {
      b.totalVes = round2(b.totalVes + calcularVesDesdeUsd(tot, tasa));
      b.conTasaCount += 1;
    }
  }

  for (const key of ORDEN_EMPRESAS_DISTRIBUCION) {
    buckets.get(key)!.personasUnicas = uniqSets.get(key)!.size;
  }

  // Devolvemos siempre Golden, Compartidos y Liccione; Sin asignar solo si tiene personal.
  return ORDEN_EMPRESAS_DISTRIBUCION
    .map((k) => buckets.get(k)!)
    .filter((b) => b.key !== 'sin_asignar' || b.renglones > 0);
}

export const CSS_DISTRIBUCION_GT_LIC = `
  .logo-box img,.brand img{height:50px;max-width:110px;object-fit:contain}
  .doc-title{font-size:18px;line-height:1.12}
  .doc-sub{font-size:10.5px;line-height:1.3}
  .foot{margin-top:10px;padding-top:6px}
  .ch-kpis{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 9px}
  .ch-kpi{flex:1 1 110px;min-width:105px;border:1px solid #C9D2DC;border-top:3px solid #16324F;border-radius:6px;padding:6px 8px;background:#FAFBFD}
  .ch-kpi.pri{border-top-color:#1E3A5F;background:#F1F5F9}
  .ch-kpi .v{font-size:14.5px;font-weight:800;color:#16324F;line-height:1.15;font-variant-numeric:tabular-nums}
  .ch-kpi .v.bs{color:#0F766E;font-size:12px;white-space:nowrap}
  .ch-kpi .l{font-size:7.6px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.3px;margin-top:2px}
  .ch-kpi .s{font-size:7.8px;color:#475569;margin-top:2px}
  .ch-bar-wrap{margin:4px 0 9px;padding:7px 10px;border:1px solid #C9D2DC;border-radius:6px;background:#FAFBFD;break-inside:avoid;page-break-inside:avoid}
  .ch-bar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:#E2E8F0;gap:2px}
  .ch-bar-seg{height:100%}
  .ch-bar-leg{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:8.2px;color:#334155;font-weight:700}
  .ch-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:middle;flex-shrink:0}
  .ch .emp-cell{display:inline-flex;align-items:center;gap:5px}
  .ch .emp-cell .ch-dot{margin-right:0}
  .ch h2{font-size:12px;color:#16324F;margin:10px 0 5px;border-bottom:2px solid #16324F;padding-bottom:2px;page-break-after:avoid}
  .ch table{width:100%;border-collapse:collapse;font-size:9px;margin-bottom:8px}
  .ch th,.ch td{border:1px solid #C9D2DC;padding:4px 6px;text-align:left;vertical-align:middle}
  .ch th{background:#16324F;color:#FFFFFF;font-size:8px;letter-spacing:.3px;white-space:nowrap}
  .ch th.r,.ch td.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .ch td.c,.ch th.c{text-align:center;white-space:nowrap}
  .ch tr:nth-child(even) td{background:#FAFBFD}
  .ch tr.depto td{background:#1E3A5F;color:#FFFFFF;font-weight:800;font-size:8.5px;text-transform:uppercase;padding:4px 6px}
  .ch tr.sub td{background:#E8EEF5;color:#16324F;font-weight:800}
  .ch tr.tot td{background:#16324F;color:#FFFFFF;font-weight:800}
  .ch .bs-txt{color:#0F766E;font-weight:700}
  .ch tr.tot .bs-txt{color:#A7F3D0}
  .ch .pct-wrap{display:inline-flex;align-items:center;justify-content:flex-end;gap:5px;width:100%}
  .ch .pct-track{display:inline-block;width:36px;height:5px;border-radius:999px;background:#E2E8F0;overflow:hidden;vertical-align:middle}
  .ch .pct-fill{display:block;height:100%;border-radius:999px}
  .ch .gt-sec-banner{margin:14px 0 6px;padding:7px 10px;border:1px solid #C9D2DC;border-left:5px solid #16324F;border-radius:5px;background:#F1F5F9;display:flex;justify-content:space-between;align-items:center;gap:10px;page-break-after:avoid}
  .ch .gt-sec-title{font-size:11px;font-weight:800;color:#16324F;letter-spacing:.3px}
  .ch .gt-sec-meta{font-size:9px;font-weight:800;color:#334155;text-align:right;white-space:nowrap}
  .ch .gt-page-break{page-break-before:always;break-before:page}
  .ch .sub-txt{font-size:7.8px;color:#64748B;font-weight:400}
  .ch .nota{font-size:8.2px;color:#475569;margin:4px 0 6px}
  .ch .empty{padding:14px;border:1px dashed #CBD5E1;border-radius:6px;text-align:center;color:#64748B;font-size:10px}
`;

export type OpcionesBloqueGtLic = {
  empresasIncluidas: ReadonlySet<EmpresaDistribucionKey>;
  incluirDetallePersonal: boolean;
  incluirProrrateo5050?: boolean;
  mostrarPrecioYCant?: boolean;
  saltoPaginaAntesDetalle?: boolean;
  mostrarColumnaPeriodo?: boolean;
};

/**
 * Construye el HTML del bloque consolidado Golden Touch / Compartidos / Liccione,
 * reutilizable tanto en el PDF combinado dentro de un período como incrustado
 * dentro del Consolidado de Nóminas de la vista «📅 Por período».
 */
export function renderBloqueDistribucionGtLic(params: {
  buckets: readonly BucketDistribucionEmpresas[];
  cargoOf: (cargo?: string | null) => string;
  opciones: OpcionesBloqueGtLic;
  encabezadoSeccion?: string;
}): {
  html: string;
  totalUsd: number;
  totalVes: number;
  totalPersonas: number;
  bucketsIncluidos: BucketDistribucionEmpresas[];
  porcentajesPorKey: Record<string, number>;
} {
  const { buckets, cargoOf, opciones, encabezadoSeccion } = params;
  const incluidos = buckets.filter((b) => opciones.empresasIncluidas.has(b.key) && (b.renglones > 0 || b.key !== 'sin_asignar'));
  const totalUsd = round2(incluidos.reduce((s, b) => s + b.totalUsd, 0));
  const totalVes = round2(incluidos.reduce((s, b) => s + b.totalVes, 0));
  const totalPersonas = incluidos.reduce((s, b) => s + b.personasUnicas, 0);
  const hayBs = incluidos.some((b) => b.conTasaCount > 0);
  const porcentajesPorKey: Record<string, number> = {};
  for (const b of incluidos) {
    porcentajesPorKey[b.key] = totalUsd > 0 ? round2((b.totalUsd / totalUsd) * 100) : 0;
  }

  if (incluidos.length === 0 || totalPersonas === 0) {
    return {
      html: `<div class="empty">No hay personal con monto en las empresas seleccionadas (Golden Touch / Liccione / Compartidos).</div>`,
      totalUsd: 0,
      totalVes: 0,
      totalPersonas: 0,
      bucketsIncluidos: [],
      porcentajesPorKey,
    };
  }

  const lider = incluidos.slice().sort((a, b) => b.totalUsd - a.totalUsd)[0];

  // 1. Tarjetas KPI (modelo Distribución de Comida)
  const kpis: string[] = [
    `<div class="ch-kpi pri">
      <div class="v">${usd(totalUsd)}</div>
      <div class="l">💵 Total consolidado (USD)</div>
      <div class="s">${incluidos.length} bloque(s) empresarial(es)</div>
    </div>`,
  ];
  if (hayBs) {
    kpis.push(
      `<div class="ch-kpi pri">
        <div class="v bs">${fmtMontoVes(totalVes)}</div>
        <div class="l">💱 Total consolidado (Bs)</div>
        <div class="s">Equivalente a tasa del período</div>
      </div>`,
    );
  }
  kpis.push(
    `<div class="ch-kpi">
      <div class="v">${totalPersonas}</div>
      <div class="l">👥 Personal consolidado</div>
      <div class="s">Prom. ${usd(totalPersonas > 0 ? totalUsd / totalPersonas : 0)} / pers.</div>
    </div>`,
  );
  if (lider && totalUsd > 0) {
    kpis.push(
      `<div class="ch-kpi">
        <div class="v">${fmtPct(lider.totalUsd, totalUsd)}</div>
        <div class="l">🏆 Mayor participación</div>
        <div class="s">${escHtmlNomina(lider.shortLabel)} · ${usd(lider.totalUsd)}</div>
      </div>`,
    );
  }

  // 2. Barra proporcional + leyenda
  const segsBar = incluidos
    .map((b) => (b.totalUsd > 0 ? `<div class="ch-bar-seg" style="flex:${b.totalUsd};background:${b.color}"></div>` : ''))
    .filter(Boolean)
    .join('');

  const leyendasBar = incluidos
    .map(
      (b) =>
        `<span><i class="ch-dot" style="background:${b.color}"></i>${escHtmlNomina(b.shortLabel)}: <b>${b.personasUnicas} pers. · ${usd(b.totalUsd)}</b> (${fmtPct(b.totalUsd, totalUsd)})</span>`,
    )
    .join('');

  // 3. Tabla resumen consolidada (Golden Touch / Compartidos / Liccione)
  const filasResumen = incluidos
    .map((b, idx) => {
      const pctNum = totalUsd > 0 ? Math.min(100, Math.max(0, (b.totalUsd / totalUsd) * 100)) : 0;
      return `<tr>
        <td class="r">${idx + 1}</td>
        <td><span class="emp-cell"><i class="ch-dot" style="background:${b.color}"></i><b>${b.icon} ${escHtmlNomina(b.label)}</b></span></td>
        <td class="r">${b.personasUnicas}</td>
        <td class="r"><b>${usd(b.totalUsd)}</b></td>
        ${hayBs ? `<td class="r bs-txt">${b.conTasaCount > 0 ? fmtMontoVes(b.totalVes) : '—'}</td>` : ''}
        <td class="r">
          <div class="pct-wrap">
            <span class="pct-track"><span class="pct-fill" style="width:${pctNum.toFixed(1)}%;background:${b.color}"></span></span>
            <b>${fmtPct(b.totalUsd, totalUsd)}</b>
          </div>
        </td>
      </tr>`;
    })
    .join('');

  // 4. Cuadro opcional de prorrateo 50/50 de Compartidos
  let bloqueProrrateo = '';
  if (opciones.incluirProrrateo5050) {
    const bGolden = incluidos.find((b) => b.key === 'golden');
    const bLic = incluidos.find((b) => b.key === 'liccione');
    const bComp = incluidos.find((b) => b.key === 'compartidos');
    if (bComp && bComp.totalUsd > 0) {
      const mitadUsd = round2(bComp.totalUsd / 2);
      const mitadUsd2 = round2(bComp.totalUsd - mitadUsd);
      const mitadVes = round2(bComp.totalVes / 2);
      const mitadVes2 = round2(bComp.totalVes - mitadVes);
      const gDirUsd = bGolden?.totalUsd ?? 0;
      const lDirUsd = bLic?.totalUsd ?? 0;
      const gTotUsd = round2(gDirUsd + mitadUsd);
      const lTotUsd = round2(lDirUsd + mitadUsd2);
      const gTotVes = round2((bGolden?.totalVes ?? 0) + mitadVes);
      const lTotVes = round2((bLic?.totalVes ?? 0) + mitadVes2);
      const baseProrr = round2(gTotUsd + lTotUsd);

      bloqueProrrateo = `
        <h2>⚖️ Distribución estimada 50% / 50% de personal compartido</h2>
        <table>
          <thead>
            <tr>
              <th>Empresa responsable</th>
              <th class="r">Personal directo ($)</th>
              <th class="r">50% Compartidos ($)</th>
              <th class="r">Total a asumir (USD)</th>
              ${hayBs ? '<th class="r">Total a asumir (Bs)</th>' : ''}
              <th class="r">% Final</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><span class="emp-cell"><i class="ch-dot" style="background:#D97706"></i><b>✨ GOLDEN TOUCH 1127 C.A.</b></span></td>
              <td class="r">${usd(gDirUsd)}</td>
              <td class="r">${usd(mitadUsd)}</td>
              <td class="r"><b>${usd(gTotUsd)}</b></td>
              ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(gTotVes)}</td>` : ''}
              <td class="r"><b>${fmtPct(gTotUsd, baseProrr)}</b></td>
            </tr>
            <tr>
              <td><span class="emp-cell"><i class="ch-dot" style="background:#0D9488"></i><b>🏗️ CONSTRUCCIONES LICCIONE, C.A.</b></span></td>
              <td class="r">${usd(lDirUsd)}</td>
              <td class="r">${usd(mitadUsd2)}</td>
              <td class="r"><b>${usd(lTotUsd)}</b></td>
              ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(lTotVes)}</td>` : ''}
              <td class="r"><b>${fmtPct(lTotUsd, baseProrr)}</b></td>
            </tr>
            <tr class="tot">
              <td>TOTAL PRORRATEADO</td>
              <td class="r">${usd(round2(gDirUsd + lDirUsd))}</td>
              <td class="r">${usd(bComp.totalUsd)}</td>
              <td class="r">${usd(baseProrr)}</td>
              ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(round2(gTotVes + lTotVes))}</td>` : ''}
              <td class="r">${baseProrr > 0 ? '100,00%' : '0,00%'}</td>
            </tr>
          </tbody>
        </table>
      `;
    }
  }

  // 5. Detalle combinado de los 3 informes completos (uno tras otro, agrupados por cargo)
  let bloqueDetalle = '';
  if (opciones.incluirDetallePersonal) {
    const mostrarPC = opciones.mostrarPrecioYCant !== false;
    const mostrarPer = Boolean(opciones.mostrarColumnaPeriodo);
    const leftCols = 2 + (mostrarPer ? 1 : 0) + (mostrarPC ? 2 : 0);
    const totalCols = leftCols + 3; // Total (USD/Bs), % Empresa, % General

    const secciones = incluidos
      .filter((b) => b.items.length > 0)
      .map((b) => {
        // Agrupar por cargo A→Z igual que los 3 informes originales
        const byCargo = new Map<string, ItemConPeriodoDistribucion[]>();
        for (const entry of b.items) {
          const c = cargoOf(entry.item.cargo);
          if (!byCargo.has(c)) byCargo.set(c, []);
          byCargo.get(c)!.push(entry);
        }
        const cargos = [...byCargo.keys()].sort((a, x) => cmpText(a, x));

        const filasCargos = cargos
          .map((c) => {
            const list = byCargo.get(c)!.slice().sort((a, x) => cmpText(a.item.person_name, x.item.person_name));
            const subUsd = round2(list.reduce((s, e) => s + (Number(e.item.total) || 0), 0));
            const subVes = round2(
              list.reduce((s, e) => s + (e.tasa && e.tasa > 0 ? calcularVesDesdeUsd(Number(e.item.total) || 0, e.tasa) : 0), 0),
            );
            const subConTasa = list.some((e) => e.tasa && e.tasa > 0);

            const rows = list
              .map((entry) => {
                const it = entry.item;
                const mode = entry.mode;
                const tot = round2(Number(it.total) || 0);
                const vesTxt = entry.tasa && entry.tasa > 0
                  ? `<br/><span class="bs-txt" style="font-size:8px">${fmtMontoVes(calcularVesDesdeUsd(tot, entry.tasa))}</span>`
                  : '';
                const hExt = horasExtrasEfectivas(it, mode, entry.status);
                const pExt = precioHoraExtraOf(it);
                const mExt = montoHorasExtrasOf(it, mode, entry.status);
                const qf = extraerQuincenaFijaNomina(it.nota);
                const qtySimple = Number(mode === 'hora' ? it.horas : mode === 'semana' ? it.semanas : it.dias) || 0;
                const priceSimple = Number(mode === 'hora' ? it.precio_hora : mode === 'semana' ? it.precio_semana : it.precio_dia) || 0;
                const basePrecio = qf
                  ? `📅 ${usd(qf.precioQuincena)}<br/><span style="font-size:7.5px;color:#475569">Quinc. fija</span>`
                  : mode === 'dia'
                    ? `☀️ ${usd(Number(it.precio_dia) || 0)}<br/>🌙 ${usd(Number(it.precio_noche) || 0)}`
                    : usd(priceSimple);
                const baseCant = qf
                  ? `📅 ${qf.quincenas} quinc.`
                  : mode === 'dia'
                    ? `☀️ ${Number(it.dias) || 0}<br/>🌙 ${Number(it.dias_noche) || 0}`
                    : `${qtySimple} ${UNIT[mode] ?? ''}`;
                const precioCell = mExt > 0 ? `${basePrecio}<br/><span style="color:#0369A1;font-weight:700">⏱️ ${usd(pExt)}</span>` : basePrecio;
                const cantCell = mExt > 0 ? `${baseCant}<br/><span style="color:#0369A1;font-weight:700">⏱️ ${hExt}h</span>` : baseCant;

                return `<tr>
                  <td><b>${escHtmlNomina(it.person_name)}</b></td>
                  <td>${escHtmlNomina(it.cargo || '—')}</td>
                  ${mostrarPer ? `<td class="sub-txt">${escHtmlNomina(entry.periodName)}</td>` : ''}
                  ${mostrarPC ? `<td class="r">${precioCell}</td><td class="c">${cantCell}</td>` : ''}
                  <td class="r"><b>${usd(tot)}</b>${vesTxt}</td>
                  <td class="r">${fmtPct(tot, b.totalUsd)}</td>
                  <td class="r">${fmtPct(tot, totalUsd)}</td>
                </tr>`;
              })
              .join('');

            const subCell = subConTasa
              ? `${usd(subUsd)}<br/><span class="bs-txt" style="font-size:8px">${fmtMontoVes(subVes)}</span>`
              : usd(subUsd);

            return `<tr class="depto"><td colspan="${totalCols}">💼 ${escHtmlNomina(c)} — ${list.length} persona(s)</td></tr>
              ${rows}
              <tr class="sub">
                <td colspan="${leftCols}" style="text-align:right">SUBTOTAL ${escHtmlNomina(c)}</td>
                <td class="r">${subCell}</td>
                <td class="r">${fmtPct(subUsd, b.totalUsd)}</td>
                <td class="r">${fmtPct(subUsd, totalUsd)}</td>
              </tr>`;
          })
          .join('');

        const totCell = b.conTasaCount > 0
          ? `${usd(b.totalUsd)}<br/><span class="bs-txt" style="font-size:8px">${fmtMontoVes(b.totalVes)}</span>`
          : usd(b.totalUsd);

        return `
          <div class="gt-sec-banner" style="border-left-color:${b.color}">
            <div class="gt-sec-title">${b.icon} ${escHtmlNomina(b.label)}</div>
            <div class="gt-sec-meta">${b.personasUnicas} persona(s) · ${usd(b.totalUsd)} · ${fmtPct(b.totalUsd, totalUsd)} del general</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Persona</th>
                <th>Cargo</th>
                ${mostrarPer ? '<th>Nómina</th>' : ''}
                ${mostrarPC ? '<th class="r">Precio</th><th class="c">Cant.</th>' : ''}
                <th class="r">Total (USD/Bs)</th>
                <th class="r">% Empresa</th>
                <th class="r">% General</th>
              </tr>
            </thead>
            <tbody>
              ${filasCargos}
              <tr class="tot">
                <td colspan="${leftCols}" style="text-align:right">TOTAL ${escHtmlNomina(b.shortLabel)} (${b.personasUnicas} persona(s))</td>
                <td class="r">${totCell}</td>
                <td class="r">${b.totalUsd > 0 ? '100,00%' : '0,00%'}</td>
                <td class="r">${fmtPct(b.totalUsd, totalUsd)}</td>
              </tr>
            </tbody>
          </table>
        `;
      })
      .join('');

    const breakHeadingCls = opciones.saltoPaginaAntesDetalle ? ' class="gt-page-break"' : '';
    bloqueDetalle = `
      <h2${breakHeadingCls}>📋 Detalle combinado por empresa y cargo (${totalPersonas} persona(s))</h2>
      ${secciones}
      <table>
        <tbody>
          <tr class="tot">
            <td>TOTAL GENERAL COMBINADO (${incluidos.length} BLOQUE(S) · ${totalPersonas} PERSONA(S))</td>
            <td class="r">${usd(totalUsd)}</td>
            ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(totalVes)}</td>` : ''}
            <td class="r">${totalUsd > 0 ? '100,00%' : '0,00%'}</td>
          </tr>
        </tbody>
      </table>
    `;
  }

  const tituloBloque = encabezadoSeccion
    ? `<h2>${escHtmlNomina(encabezadoSeccion)}</h2>`
    : '<h2>📊 Distribución porcentual: Golden Touch · Compartidos · Liccione</h2>';

  const html = `
    <div class="ch-kpis">${kpis.join('')}</div>
    ${tituloBloque}
    <div class="ch-bar-wrap">
      ${segsBar ? `<div class="ch-bar">${segsBar}</div>` : '<div class="sub-txt">Sin montos registrados.</div>'}
      <div class="ch-bar-leg">${leyendasBar}</div>
    </div>
    <h2>🏢 Resumen consolidado por empresa (${incluidos.length})</h2>
    <table>
      <thead>
        <tr>
          <th class="r">#</th>
          <th>Empresa / Clasificación</th>
          <th class="r">Personal</th>
          <th class="r">Total (USD)</th>
          ${hayBs ? '<th class="r">Total (Bs)</th>' : ''}
          <th class="r">Participación (%)</th>
        </tr>
      </thead>
      <tbody>
        ${filasResumen}
        <tr class="tot">
          <td></td>
          <td>TOTAL GENERAL CONSOLIDADO (${incluidos.length} BLOQUE(S))</td>
          <td class="r">${totalPersonas}</td>
          <td class="r">${usd(totalUsd)}</td>
          ${hayBs ? `<td class="r bs-txt">${fmtMontoVes(totalVes)}</td>` : ''}
          <td class="r">${totalUsd > 0 ? '100,00%' : '0,00%'}</td>
        </tr>
      </tbody>
    </table>
    <div class="nota">
      ℹ️ Consolidación unificada de <b>Golden Touch 1127 C.A.</b>, <b>Compartidos (Golden Touch / Liccione)</b> y <b>Construcciones Liccione, C.A.</b> sin duplicar personal.
    </div>
    ${bloqueProrrateo}
    ${bloqueDetalle}
  `;

  return {
    html,
    totalUsd,
    totalVes,
    totalPersonas,
    bucketsIncluidos: incluidos,
    porcentajesPorKey,
  };
}

/**
 * Construye el documento PDF completo para un período (o varios períodos) enfocado en
 * los 3 informes combinados: Golden Touch, Compartidos (Golden Touch / Liccione) y Liccione.
 */
export function construirPdfCombinadoGtLic(params: {
  titulo?: string;
  periodos: readonly Pick<StaffPayPeriod, 'id' | 'name' | 'period_type' | 'date_from' | 'date_to' | 'mode' | 'status'>[];
  entries: readonly ItemConPeriodoDistribucion[];
  empresaFichaDe?: (item: StaffPayItem) => string | null | undefined;
  mapaGuardado?: MapaDistribucionGtLic | null;
  cargoOf: (cargo?: string | null) => string;
  tasaReferencia?: number | null;
  opciones: OpcionesBloqueGtLic;
}): {
  title: string;
  subtitle: string;
  body: string;
  extraCss: string;
  logos: { bcv: boolean; sos: boolean; golden: boolean };
  fileName: string;
  totalUsd: number;
  totalVes: number;
  totalPersonas: number;
  bucketsIncluidos: BucketDistribucionEmpresas[];
  porcentajesPorKey: Record<string, number>;
} {
  const { periodos, entries, empresaFichaDe, mapaGuardado, cargoOf, tasaReferencia, opciones } = params;
  const buckets = agruparPorDistribucionGtLic({
    entries,
    empresaFichaDe,
    mapaGuardado,
    soloConMonto: true,
  });

  const bloque = renderBloqueDistribucionGtLic({
    buckets,
    cargoOf,
    opciones: {
      ...opciones,
      mostrarColumnaPeriodo: opciones.mostrarColumnaPeriodo ?? periodos.length > 1,
    },
  });

  const customTitle = String(params.titulo ?? '').trim();
  const title = customTitle
    ? `📊 ${customTitle}`
    : opciones.incluirDetallePersonal
      ? '📊 Nómina Consolidada: Golden Touch · Compartidos · Liccione (Detallado)'
      : '📊 Nómina Consolidada: Golden Touch · Compartidos · Liccione';

  const dateFrom = periodos.reduce<string | null>((min, p) => (!min || p.date_from < min ? p.date_from : min), null);
  const dateTo = periodos.reduce<string | null>((max, p) => (!max || p.date_to > max ? p.date_to : max), null);
  const nombresPer = periodos.length === 1
    ? periodos[0].name
    : `${periodos.length} nómina(s) consolidada(s)`;
  const tasaTxt = tasaReferencia && tasaReferencia > 0 ? ` · Tasa: ${fmtTasaCambio(tasaReferencia)}` : '';
  const subtitle = `GOLDEN TOUCH 1127 C.A. / CONSTRUCCIONES LICCIONE, C.A. · ${nombresPer}${
    dateFrom && dateTo ? ` · ${fmtDMY(dateFrom)} → ${fmtDMY(dateTo)}` : ''
  }${tasaTxt}`;

  const tag = opciones.incluirDetallePersonal ? 'Detallado' : 'Resumido';
  const fileName = customTitle
    ? `${customTitle} (${tag})`
    : `Consolidado Golden Touch - Liccione (${tag}) - ${periodos.length === 1 ? periodos[0].name : `${periodos.length} nominas`}`;

  return {
    title,
    subtitle,
    body: `<div class="ch">${bloque.html}</div>`,
    extraCss: CSS_DISTRIBUCION_GT_LIC,
    logos: { bcv: true, sos: true, golden: true },
    fileName,
    totalUsd: bloque.totalUsd,
    totalVes: bloque.totalVes,
    totalPersonas: bloque.totalPersonas,
    bucketsIncluidos: bloque.bucketsIncluidos,
    porcentajesPorKey: bloque.porcentajesPorKey,
  };
}
