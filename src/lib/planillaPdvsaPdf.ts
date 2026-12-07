// Generador HTML/PDF en formato horizontal (Landscape) fiel a la planilla oficial PDVSA:
// «VOLUMEN DE COMBUSTIBLES DESPACHADOS A ENTES PÚBLICOS DEL ESTADO» (07-dic-2026).
// Puro (sin imports de React/Expo), para probarse directamente en Node.
import {
  EncabezadoPlanillaPdvsa,
  FILAS_POR_HOJA_PDVSA,
  FilaPlanillaPdvsa,
  paginarFilasPlanilla,
} from './planillaPdvsa';

export type HojaPlanillaPdvsa = {
  encabezado: EncabezadoPlanillaPdvsa;
  filas: FilaPlanillaPdvsa[];
  totalGasolina: number;
  totalDiesel: number;
};

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const fmtLitros = (n: number): string =>
  n > 0
    ? (Math.round(n * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    : '';

// Logo vectorial PDVSA fiel al estilo monocromo de la planilla oficial
const PDVSA_LOGO_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 185 44" width="140" height="34" aria-label="PDVSA">
  <g fill="#111">
    <circle cx="22" cy="22" r="17" fill="none" stroke="#111" stroke-width="2.2"/>
    <path d="M9 13 L35 13 M7 18 L37 18 M7 23 L37 23 M9 28 L35 28 M13 33 L31 33" stroke="#111" stroke-width="1.6"/>
    <path d="M12 10 L32 34 M32 10 L12 34" stroke="#fff" stroke-width="2.4"/>
    <path d="M12 10 L32 34 M32 10 L12 34" stroke="#111" stroke-width="1.4"/>
    <text x="48" y="31" font-family="Arial Black, Arial, Helvetica, sans-serif" font-size="27" font-weight="900" letter-spacing="1.5">PDVSA</text>
  </g>
</svg>`;

const CSS_PLANILLA_PDVSA = `
  @page { size: letter landscape; margin: 9mm 11mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; color: #111; font-family: Arial, Helvetica, sans-serif; }
  @media screen {
    body { background: #e5e7eb; padding: 16px; }
    .sheet { background: #fff; max-width: 1060px; margin: 0 auto 20px; padding: 18px 22px; box-shadow: 0 2px 10px rgba(0,0,0,.15); }
  }
  .sheet { page-break-after: always; }
  .sheet:last-child { page-break-after: auto; }
  .hdr-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
  .hdr-title { flex: 1; text-align: center; font-size: 13.5px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; }
  .hdr-meta { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; margin-bottom: 10px; font-size: 11px; }
  .hdr-left { flex: 1; }
  .hdr-row { display: flex; align-items: baseline; gap: 8px; margin-bottom: 4px; }
  .hdr-lbl { width: 128px; font-weight: 700; flex-shrink: 0; }
  .hdr-val { flex: 1; border-bottom: 1px solid #111; min-height: 15px; padding: 0 4px 1px; font-weight: 600; text-transform: uppercase; }
  .hdr-right { width: 185px; display: flex; align-items: baseline; gap: 6px; padding-top: 2px; }
  .hdr-right .hdr-lbl { width: auto; }
  .hdr-page { font-size: 9.5px; color: #555; text-align: right; margin-top: 4px; }

  table.pdvsa { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 10px; }
  table.pdvsa th, table.pdvsa td { border: 1.2px solid #111; padding: 3px 4px; vertical-align: middle; overflow: hidden; text-overflow: ellipsis; }
  table.pdvsa th { text-align: center; font-weight: 700; background: #f3f4f6; line-height: 1.15; }
  table.pdvsa tbody tr { height: 22px; }
  table.pdvsa td.c { text-align: center; }
  table.pdvsa td.r { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }
  table.pdvsa td.u { text-transform: uppercase; }
  .top-litros-empty { border: none !important; background: transparent !important; }
  .tot-empty { border: none !important; background: transparent !important; }
  .tot-label { text-align: center; font-weight: 800; font-size: 10px; background: #f3f4f6; letter-spacing: .2px; }
  .tot-val { text-align: right; font-weight: 800; font-size: 10.5px; font-variant-numeric: tabular-nums; background: #f9fafb; }

  .foot-sig { display: flex; justify-content: space-between; align-items: flex-end; gap: 18px; margin-top: 18px; font-size: 10.5px; }
  .sig-item { display: flex; align-items: baseline; gap: 6px; }
  .sig-item.rep { flex: 1.4; }
  .sig-item.ci { flex: 1.1; }
  .sig-item.fir { flex: 0.9; }
  .sig-lbl { font-weight: 700; white-space: nowrap; }
  .sig-line { flex: 1; border-bottom: 1.2px solid #111; min-height: 16px; padding: 0 4px 1px; font-weight: 600; text-transform: uppercase; }
`;

function renderHoja(
  encabezado: EncabezadoPlanillaPdvsa,
  renglones: { numero: number; fila: FilaPlanillaPdvsa | null }[],
  mostrarTotales: boolean,
  totalGasolina: number,
  totalDiesel: number,
  paginaActual: number,
  totalPaginas: number,
): string {
  const filasHtml = renglones
    .map(({ numero, fila }) => `
      <tr>
        <td class="c">${numero}</td>
        <td class="u">${esc(fila?.entePublico ?? '')}</td>
        <td class="c u">${esc(fila?.rifInstitucional ?? '')}</td>
        <td class="u">${esc(fila?.tipoVehiculo ?? '')}</td>
        <td class="c u">${esc(fila?.placa ?? '')}</td>
        <td class="r">${fila ? fmtLitros(fila.gasolina) : ''}</td>
        <td class="r">${fila ? fmtLitros(fila.diesel) : ''}</td>
        <td class="u">${esc(fila?.nombreChofer ?? '')}</td>
        <td class="c">${esc(fila?.ciChofer ?? '')}</td>
        <td></td>
      </tr>`)
    .join('');

  return `
  <section class="sheet">
    <div class="hdr-top">
      <div>${PDVSA_LOGO_SVG}</div>
      <div class="hdr-title">VOLUMEN DE COMBUSTIBLES DESPACHADOS A ENTES PÚBLICOS DEL ESTADO</div>
      <div style="width:140px">${totalPaginas > 1 ? `<div class="hdr-page">Hoja ${paginaActual} de ${totalPaginas}</div>` : ''}</div>
    </div>

    <div class="hdr-meta">
      <div class="hdr-left">
        <div class="hdr-row"><span class="hdr-lbl">Estación de Servicio:</span><span class="hdr-val">${esc(encabezado.estacionServicio)}</span></div>
        <div class="hdr-row"><span class="hdr-lbl">Código SAP:</span><span class="hdr-val">${esc(encabezado.codigoSap)}</span></div>
        <div class="hdr-row"><span class="hdr-lbl">Dirección:</span><span class="hdr-val">${esc(encabezado.direccion)}</span></div>
        <div class="hdr-row"><span class="hdr-lbl">Estado:</span><span class="hdr-val">${esc(encabezado.estado)}</span></div>
      </div>
      <div class="hdr-right">
        <span class="hdr-lbl">Fecha</span>
        <span class="hdr-val" style="text-align:center">${esc(encabezado.fecha)}</span>
      </div>
    </div>

    <table class="pdvsa">
      <colgroup>
        <col style="width:3.2%" />
        <col style="width:18.8%" />
        <col style="width:9.5%" />
        <col style="width:12%" />
        <col style="width:7.5%" />
        <col style="width:6.8%" />
        <col style="width:6.8%" />
        <col style="width:15.4%" />
        <col style="width:9.5%" />
        <col style="width:10.5%" />
      </colgroup>
      <thead>
        <tr>
          <th class="top-litros-empty" colspan="5"></th>
          <th colspan="2">Cantidad Litros</th>
          <th class="top-litros-empty" colspan="3"></th>
        </tr>
        <tr>
          <th>N°</th>
          <th>Ente Público / Institución</th>
          <th>RIF<br/>Institucional</th>
          <th>Tipo de Vehículo<br/>/<br/>Maquinaria</th>
          <th>Placa</th>
          <th>Gasolina</th>
          <th>Diésel</th>
          <th>Nombre y Apellido del<br/>Chofer</th>
          <th>C.I. del Chofer</th>
          <th>Firma del<br/>Chofer</th>
        </tr>
      </thead>
      <tbody>
        ${filasHtml}
        <tr>
          <td class="tot-empty" colspan="2"></td>
          <td class="tot-label" colspan="3">TOTAL LITROS ENTREGADOS</td>
          <td class="tot-val">${mostrarTotales ? fmtLitros(totalGasolina) : ''}</td>
          <td class="tot-val">${mostrarTotales ? fmtLitros(totalDiesel) : ''}</td>
          <td class="tot-empty" colspan="3"></td>
        </tr>
      </tbody>
    </table>

    <div class="foot-sig">
      <div class="sig-item rep">
        <span class="sig-lbl">Representante de la E/S:</span>
        <span class="sig-line">${esc(encabezado.representanteNombre)}</span>
      </div>
      <div class="sig-item ci">
        <span class="sig-lbl">C.I. del Representante E/S</span>
        <span class="sig-line" style="text-align:center">${esc(encabezado.representanteCi)}</span>
      </div>
      <div class="sig-item fir">
        <span class="sig-lbl">Firma:</span>
        <span class="sig-line"></span>
      </div>
    </div>
  </section>`;
}

/** Construye el documento HTML completo (listo para `exportPdf`) con una o varias planillas PDVSA. */
export function construirHtmlPlanillaPdvsa(planillas: HojaPlanillaPdvsa[]): string {
  const secciones: string[] = [];
  for (const p of planillas) {
    const paginas = paginarFilasPlanilla(p.filas, FILAS_POR_HOJA_PDVSA);
    paginas.forEach((renglones, idx) => {
      const esUltima = idx === paginas.length - 1;
      secciones.push(
        renderHoja(p.encabezado, renglones, esUltima, p.totalGasolina, p.totalDiesel, idx + 1, paginas.length),
      );
    });
  }

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Planilla PDVSA - Volumen de Combustibles Despachados</title>
  <style>${CSS_PLANILLA_PDVSA}</style>
</head>
<body>
  ${secciones.join('\n')}
</body>
</html>`;
}
