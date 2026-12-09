// ============================================================================
// 📊 CONSUMO DE INSUMOS POR MAQUINARIA — Lógica pura (09-dic-2026)
// ============================================================================
// Modulo para Servicio de Maquinaria: permite registrar informes multi-máquina
// (estilo Ventas, sin precios/costos) como respaldo/aval ante Compras, buscar
// consumos históricos por máquina/insumo/empresa/fechas y calcular qué se
// consumió más. Sin imports de React ni Supabase para probarse 100% en Node.
// ============================================================================

export const UNIDADES_CONSUMO_SUGERIDAS = [
  'Pailas',
  'Litros',
  'Baldes',
  'Galones',
  'Unidades',
  'Kilos',
] as const;

export type ConsumoInsumoRenglon = {
  id: string;
  informeId?: string;
  machineryId: string | null;
  equipoCodigo: string;
  equipoPlaca: string;
  empresaNombre: string;
  inventoryItemId: string | null;
  insumoNombre: string;
  cantidad: number;
  unidad: string;
  desde: string;
  hasta: string;
  observacion: string;
};

export type ConsumoInsumoInforme = {
  id: string;
  codigo: string;
  fechaEmision: string;
  desde: string;
  hasta: string;
  empresaId: string | null;
  empresaNombre: string;
  motivo: string;
  observacion: string;
  anulado: boolean;
  anuladoMotivo?: string | null;
  createdByNombre: string;
  createdAt: string;
  renglones: ConsumoInsumoRenglon[];
};

export type FiltroConsumoInsumos = {
  desde?: string;
  hasta?: string;
  empresa?: string;
  machineryId?: string;
  insumoQuery?: string;
  incluirAnulados?: boolean;
};

export type RankingInsumo = {
  insumoNombre: string;
  unidad: string;
  totalCantidad: number;
  equiposDistintos: number;
  registros: number;
};

export type RankingMaquina = {
  clave: string;
  machineryId: string | null;
  equipoCodigo: string;
  equipoPlaca: string;
  empresaNombre: string;
  registros: number;
  totalesPorUnidad: Array<{ unidad: string; cantidad: number }>;
  totalPrincipal: number;
};

export type OpcionesPdfConsumoInsumos = {
  sinResumen: boolean;
  sinEmpresa: boolean;
  sinPlaca: boolean;
  sinPeriodo: boolean;
  sinObservacion: boolean;
};

export const OPCIONES_PDF_CONSUMO_INICIAL: OpcionesPdfConsumoInsumos = {
  sinResumen: false,
  sinEmpresa: false,
  sinPlaca: false,
  sinPeriodo: false,
  sinObservacion: false,
};

export const PASTILLAS_PDF_CONSUMO: Array<{
  key: keyof OpcionesPdfConsumoInsumos;
  chip: string;
  archivo: string;
}> = [
  { key: 'sinResumen', chip: '🚫 Resumen consolidado', archivo: 'sin resumen' },
  { key: 'sinEmpresa', chip: '🚫 Empresa', archivo: 'sin empresa' },
  { key: 'sinPlaca', chip: '🚫 Placa', archivo: 'sin placa' },
  { key: 'sinPeriodo', chip: '🚫 Período', archivo: 'sin periodo' },
  { key: 'sinObservacion', chip: '🚫 Observación', archivo: 'sin observacion' },
];

const limpio = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim();

const normTxt = (v: unknown): string =>
  limpio(v)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export function escHtmlConsumo(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function dmyConsumo(iso: string): string {
  const m = String(iso || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(iso || '');
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function fmtCantConsumo(n: number): string {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0';
  const r = Math.round(num * 100) / 100;
  return r.toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Filtra renglones de consumo por rango de fechas (solapamiento), empresa, máquina y texto de insumo. */
export function filtrarRenglonesConsumo(
  informes: readonly ConsumoInsumoInforme[],
  filtro: FiltroConsumoInsumos,
): Array<ConsumoInsumoRenglon & { informeCodigo: string; informeFecha: string; informeMotivo: string }> {
  const fDesde = limpio(filtro.desde).slice(0, 10);
  const fHasta = limpio(filtro.hasta).slice(0, 10);
  const fEmp = normTxt(filtro.empresa);
  const fMaq = limpio(filtro.machineryId);
  const fQ = normTxt(filtro.insumoQuery);

  const out: Array<ConsumoInsumoRenglon & { informeCodigo: string; informeFecha: string; informeMotivo: string }> = [];

  for (const inf of informes || []) {
    if (!filtro.incluirAnulados && inf.anulado) continue;
    for (const r of inf.renglones || []) {
      const rDesde = limpio(r.desde || inf.desde).slice(0, 10);
      const rHasta = limpio(r.hasta || inf.hasta).slice(0, 10);
      if (fDesde && rHasta && rHasta < fDesde) continue;
      if (fHasta && rDesde && rDesde > fHasta) continue;

      if (fEmp && fEmp !== 'todas') {
        const emp = normTxt(r.empresaNombre || inf.empresaNombre);
        if (emp !== fEmp) continue;
      }
      if (fMaq && limpio(r.machineryId) !== fMaq) continue;

      if (fQ) {
        const hay = normTxt(
          `${r.insumoNombre} ${r.unidad} ${r.equipoCodigo} ${r.equipoPlaca} ${r.empresaNombre || inf.empresaNombre} ${r.observacion} ${inf.motivo} ${inf.codigo}`,
        );
        if (!hay.includes(fQ)) continue;
      }

      out.push({
        ...r,
        empresaNombre: r.empresaNombre || inf.empresaNombre || '',
        desde: rDesde,
        hasta: rHasta,
        informeCodigo: inf.codigo,
        informeFecha: inf.fechaEmision,
        informeMotivo: inf.motivo,
      });
    }
  }

  return out;
}

/** Agrupa por (insumo, unidad) y ordena de mayor a menor consumo. */
export function rankingInsumosConsumidos(renglones: readonly ConsumoInsumoRenglon[]): RankingInsumo[] {
  const mapa = new Map<
    string,
    { insumoNombre: string; unidad: string; totalCantidad: number; equipos: Set<string>; registros: number }
  >();

  for (const r of renglones || []) {
    const nom = limpio(r.insumoNombre);
    if (!nom) continue;
    const uni = limpio(r.unidad) || 'Unidades';
    const cant = Number(r.cantidad) || 0;
    const key = `${normTxt(nom)}|${normTxt(uni)}`;
    let cur = mapa.get(key);
    if (!cur) {
      cur = { insumoNombre: nom, unidad: uni, totalCantidad: 0, equipos: new Set<string>(), registros: 0 };
      mapa.set(key, cur);
    }
    cur.totalCantidad += cant;
    cur.registros += 1;
    const eqKey = limpio(r.machineryId) || `${limpio(r.equipoCodigo)}|${limpio(r.equipoPlaca)}`;
    if (eqKey) cur.equipos.add(eqKey);
  }

  return Array.from(mapa.values())
    .map((x) => ({
      insumoNombre: x.insumoNombre,
      unidad: x.unidad,
      totalCantidad: Math.round(x.totalCantidad * 100) / 100,
      equiposDistintos: x.equipos.size,
      registros: x.registros,
    }))
    .sort((a, b) => b.totalCantidad - a.totalCantidad || b.registros - a.registros || a.insumoNombre.localeCompare(b.insumoNombre, 'es'));
}

/** Agrupa por máquina (código + placa) y ordena de mayor a menor consumo. */
export function rankingMaquinasConsumidoras(renglones: readonly ConsumoInsumoRenglon[]): RankingMaquina[] {
  const mapa = new Map<
    string,
    {
      clave: string;
      machineryId: string | null;
      equipoCodigo: string;
      equipoPlaca: string;
      empresaNombre: string;
      registros: number;
      unidades: Map<string, { unidad: string; cantidad: number }>;
      totalPrincipal: number;
    }
  >();

  for (const r of renglones || []) {
    const cod = limpio(r.equipoCodigo) || 'Sin código';
    const pla = limpio(r.equipoPlaca);
    const key = limpio(r.machineryId) || `${normTxt(cod)}|${normTxt(pla)}`;
    const uni = limpio(r.unidad) || 'Unidades';
    const cant = Number(r.cantidad) || 0;
    let cur = mapa.get(key);
    if (!cur) {
      cur = {
        clave: key,
        machineryId: r.machineryId ?? null,
        equipoCodigo: cod,
        equipoPlaca: pla,
        empresaNombre: limpio(r.empresaNombre),
        registros: 0,
        unidades: new Map(),
        totalPrincipal: 0,
      };
      mapa.set(key, cur);
    }
    cur.registros += 1;
    cur.totalPrincipal += cant;
    const uKey = normTxt(uni);
    const prevU = cur.unidades.get(uKey);
    if (prevU) prevU.cantidad += cant;
    else cur.unidades.set(uKey, { unidad: uni, cantidad: cant });
  }

  return Array.from(mapa.values())
    .map((x) => ({
      clave: x.clave,
      machineryId: x.machineryId,
      equipoCodigo: x.equipoCodigo,
      equipoPlaca: x.equipoPlaca,
      empresaNombre: x.empresaNombre,
      registros: x.registros,
      totalesPorUnidad: Array.from(x.unidades.values())
        .map((u) => ({ unidad: u.unidad, cantidad: Math.round(u.cantidad * 100) / 100 }))
        .sort((a, b) => b.cantidad - a.cantidad),
      totalPrincipal: Math.round(x.totalPrincipal * 100) / 100,
    }))
    .sort((a, b) => b.totalPrincipal - a.totalPrincipal || b.registros - a.registros || a.equipoCodigo.localeCompare(b.equipoCodigo, 'es'));
}

export function sufijoArchivoConsumo(fechaEmision: string, o: OpcionesPdfConsumoInsumos): string {
  const extras = PASTILLAS_PDF_CONSUMO.filter((p) => o[p.key]).map((p) => p.archivo);
  return [dmyConsumo(fechaEmision).replace(/\//g, '-'), ...extras].filter(Boolean).join(' · ');
}

export const CSS_CONSUMO_INSUMOS = `
  .ci-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; }
  .ci-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .ci-card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 10px; min-width: 145px; }
  .ci-card-lbl { font-size: 10px; color: #475569; font-weight: 700; text-transform: uppercase; }
  .ci-card-val { font-size: 14px; color: #0f172a; font-weight: 800; margin-top: 2px; }
  .ci-card-sub { font-size: 10px; color: #64748b; margin-top: 1px; }
  .ci-sec { font-size: 12px; font-weight: 800; color: #1e3a8a; margin: 12px 0 6px; text-transform: uppercase; }
  table.ci-tbl { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; }
  table.ci-tbl th { background: #1e3a8a; color: #fff; padding: 6px 7px; text-align: left; font-weight: 700; }
  table.ci-tbl td { border-bottom: 1px solid #e2e8f0; padding: 5px 7px; vertical-align: top; color: #1e293b; }
  table.ci-tbl tr:nth-child(even) td { background: #f8fafc; }
  .ci-num { text-align: right; font-weight: 700; white-space: nowrap; }
  .ci-motivo { font-size: 11px; color: #334155; margin: 4px 0 0; }
`;

export function cuerpoPdfConsumoInsumos(params: {
  titulo: string;
  codigo?: string;
  empresaNombre?: string;
  desde: string;
  hasta: string;
  motivo?: string;
  observacion?: string;
  responsable?: string;
  renglones: readonly ConsumoInsumoRenglon[];
  opciones: OpcionesPdfConsumoInsumos;
  incluirRankingMaquinas?: boolean;
}): string {
  const { renglones, opciones: o } = params;
  const rankIns = rankingInsumosConsumidos(renglones);
  const rankMaq = rankingMaquinasConsumidoras(renglones);

  const infoMeta: string[] = [];
  if (params.codigo) infoMeta.push(`<b>Informe:</b> ${escHtmlConsumo(params.codigo)}`);
  if (params.empresaNombre && !o.sinEmpresa) infoMeta.push(`<b>Empresa:</b> ${escHtmlConsumo(params.empresaNombre)}`);
  if (!o.sinPeriodo) {
    infoMeta.push(`<b>Período:</b> ${escHtmlConsumo(dmyConsumo(params.desde))} al ${escHtmlConsumo(dmyConsumo(params.hasta))}`);
  }
  if (params.responsable) infoMeta.push(`<b>Registrado por:</b> ${escHtmlConsumo(params.responsable)}`);

  const cabeceraHtml = `
    <div class="ci-box">
      <div style="font-size:11px;color:#0f172a;">${infoMeta.join(' &nbsp;·&nbsp; ')}</div>
      ${params.motivo ? `<p class="ci-motivo"><b>Justificación / Motivo:</b> ${escHtmlConsumo(params.motivo)}</p>` : ''}
      ${params.observacion ? `<p class="ci-motivo"><b>Observación:</b> ${escHtmlConsumo(params.observacion)}</p>` : ''}
    </div>
  `;

  let resumenHtml = '';
  if (!o.sinResumen) {
    const tarjetas = rankIns
      .map(
        (r) => `
          <div class="ci-card">
            <div class="ci-card-lbl">${escHtmlConsumo(r.insumoNombre)}</div>
            <div class="ci-card-val">${escHtmlConsumo(fmtCantConsumo(r.totalCantidad))} ${escHtmlConsumo(r.unidad)}</div>
            <div class="ci-card-sub">${r.equiposDistintos} equipo(s) · ${r.registros} reg.</div>
          </div>
        `,
      )
      .join('');
    resumenHtml = `
      <div class="ci-sec">📦 Resumen consolidado de consumo (${rankIns.length} insumo(s) · ${rankMaq.length} equipo(s))</div>
      <div class="ci-grid">${tarjetas || '<span style="font-size:11px;color:#64748b;">Sin insumos registrados.</span>'}</div>
    `;
  }

  let topMaqHtml = '';
  if (params.incluirRankingMaquinas && !o.sinResumen && rankMaq.length > 0) {
    const filasTop = rankMaq
      .slice(0, 15)
      .map((m, idx) => {
        const totTxt = m.totalesPorUnidad.map((u) => `${fmtCantConsumo(u.cantidad)} ${u.unidad}`).join(' · ');
        return `<tr>
          <td>${idx + 1}</td>
          <td><b>${escHtmlConsumo(m.equipoCodigo)}</b></td>
          ${!o.sinPlaca ? `<td>${escHtmlConsumo(m.equipoPlaca || 'S/P')}</td>` : ''}
          ${!o.sinEmpresa ? `<td>${escHtmlConsumo(m.empresaNombre || '—')}</td>` : ''}
          <td class="ci-num">${escHtmlConsumo(totTxt)}</td>
        </tr>`;
      })
      .join('');
    topMaqHtml = `
      <div class="ci-sec">🏆 Equipos con mayor consumo</div>
      <table class="ci-tbl">
        <thead>
          <tr>
            <th>#</th>
            <th>Equipo</th>
            ${!o.sinPlaca ? '<th>Placa</th>' : ''}
            ${!o.sinEmpresa ? '<th>Empresa</th>' : ''}
            <th style="text-align:right">Total consumido</th>
          </tr>
        </thead>
        <tbody>${filasTop}</tbody>
      </table>
    `;
  }

  const filasDetalle = renglones
    .map((r, idx) => {
      const perTxt = `${dmyConsumo(r.desde)} – ${dmyConsumo(r.hasta)}`;
      return `<tr>
        <td>${idx + 1}</td>
        <td><b>${escHtmlConsumo(r.equipoCodigo || '—')}</b></td>
        ${!o.sinPlaca ? `<td>${escHtmlConsumo(r.equipoPlaca || 'S/P')}</td>` : ''}
        ${!o.sinEmpresa ? `<td>${escHtmlConsumo(r.empresaNombre || '—')}</td>` : ''}
        <td>${escHtmlConsumo(r.insumoNombre)}</td>
        ${!o.sinPeriodo ? `<td>${escHtmlConsumo(perTxt)}</td>` : ''}
        <td class="ci-num">${escHtmlConsumo(fmtCantConsumo(r.cantidad))} ${escHtmlConsumo(r.unidad)}</td>
        ${!o.sinObservacion ? `<td>${escHtmlConsumo(r.observacion || '—')}</td>` : ''}
      </tr>`;
    })
    .join('');

  const detalleHtml = `
    <div class="ci-sec">🚜 Detalle de consumo por máquina (${renglones.length} registro(s))</div>
    <table class="ci-tbl">
      <thead>
        <tr>
          <th>N°</th>
          <th>Máquina</th>
          ${!o.sinPlaca ? '<th>Placa</th>' : ''}
          ${!o.sinEmpresa ? '<th>Empresa</th>' : ''}
          <th>Insumo</th>
          ${!o.sinPeriodo ? '<th>Período</th>' : ''}
          <th style="text-align:right">Cantidad</th>
          ${!o.sinObservacion ? '<th>Observación</th>' : ''}
        </tr>
      </thead>
      <tbody>${filasDetalle || '<tr><td colspan="8" style="text-align:center;color:#64748b;">Sin registros para mostrar.</td></tr>'}</tbody>
    </table>
  `;

  return `${cabeceraHtml}${resumenHtml}${topMaqHtml}${detalleHtml}`;
}
