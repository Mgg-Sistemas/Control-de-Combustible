import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { LOGO_DATA_URI } from './logoData';
import { BCV_LOGO_DATA_URI } from './logoBcvData';
import { GOLDEN_TOUCH_LOGO_DATA_URI } from './logoGoldenTouchData';
import { RENACE_LOGO_DATA_URI } from './logoRenaceData';
import { JHENZAEN_LOGO_DATA_URI } from './logoJhenzaenData';
import { COMPANY_NAME } from './company';

const MESES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
/** Fecha/hora de emisión en formato "07 jul. 2026, 06:53 p. m." */
export function nowStamp(): string {
  const d = new Date();
  let h = d.getHours();
  const ap = h < 12 ? 'a. m.' : 'p. m.';
  h = h % 12;
  if (h === 0) h = 12;
  const mm = `${d.getMinutes()}`.padStart(2, '0');
  const dd = `${d.getDate()}`.padStart(2, '0');
  return `${dd} ${MESES[d.getMonth()]} ${d.getFullYear()}, ${`${h}`.padStart(2, '0')}:${mm} ${ap}`;
}

/** Etiqueta de rango para el nombre de archivo: "del 06 al 12" (mismo mes) o
 *  "del 26/06 al 05/07" (meses distintos). Recibe fechas ISO "AAAA-MM-DD". */
export function dateRangeLabel(fromISO?: string, toISO?: string): string {
  const a = (fromISO || '').split('-');
  const b = (toISO || '').split('-');
  if (a.length < 3 || b.length < 3) return '';
  return a[1] === b[1] ? `del ${a[2]} al ${b[2]}` : `del ${a[2]}/${a[1]} al ${b[2]}/${b[1]}`;
}

const PDF_ACCENT = '#1E3A5F';
/** Marca institucional de los reportes: ambos entes juntos (BCV + SOS La Guaira).
 *  Aparece en la línea de empresa y el pie de TODOS los reportes con membrete. */
export const REPORT_BRAND = 'Banco Central de Venezuela / SOS La Guaira';
/** CSS común del membrete. `@page{margin:2cm}` da 2 cm en todos los lados de
 *  CADA página; el `<title>` vacío evita el título del navegador. */
export const PDF_BASE_CSS = `
  @page{margin:2cm}
  /* Forzar que se IMPRIMAN los fondos de color (encabezados azules de tablas, etc.).
     Sin esto, al imprimir/guardar como PDF el navegador quita los fondos y el
     encabezado azul se ve gris/blanco. */
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-family:Tahoma,Geneva,Verdana,sans-serif;color:#333;padding:0;background:#fff;text-transform:uppercase}
  /* En pantalla (vista previa) el documento se ve como una hoja blanca con márgenes. */
  @media screen{ body{ padding:28px 34px } }
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
  .brand{display:flex;gap:16px;align-items:center}
  .brand-right{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
  .brand img{height:70px;width:auto}
  /* Logo + su título institucional (BCV / SOS LA GUAIRA) apilados y centrados. */
  .logo-box{display:flex;flex-direction:column;align-items:center;gap:4px}
  .logo-box img{height:62px;width:auto}
  .logo-cap{font-size:10px;font-weight:800;color:${PDF_ACCENT};letter-spacing:.3px;text-align:center;max-width:130px;line-height:1.15}
  .doc-title{font-size:26px;font-weight:800;color:${PDF_ACCENT};letter-spacing:1px;text-transform:uppercase;margin:0;line-height:1.02}
  .doc-sub{color:#6B7280;font-size:12px;margin-top:5px}
  .emit{text-align:right;font-size:12px;color:#333;white-space:nowrap}
  .emit .k{color:#6B7280;font-weight:700}
  .rule{height:4px;background:${PDF_ACCENT};border:0;margin:14px 0 16px}
  .company{font-size:12px;line-height:1.6;margin-bottom:10px}
  .company b{color:${PDF_ACCENT};font-size:13px}
  .foot{margin-top:26px;padding-top:10px;border-top:1px solid #E5E7EB;text-align:center;color:#9CA3AF;font-size:10px}
  /* Al cortarse una tabla entre páginas, el navegador REPITE el <tfoot> (fila de
     TOTAL) al pie de cada página. Con display:table-row-group deja de repetirse y
     el TOTAL aparece UNA sola vez, al final real de cada agrupado. El <thead>
     (encabezado de columnas) sí se mantiene repitiéndose en cada página. */
  tfoot{display:table-row-group}
  tr{page-break-inside:avoid}
`;

/**
 * Envuelve el cuerpo de un PDF en el membrete de la empresa (logo + título +
 * datos de la empresa + pie), igual en todos los reportes.
 * @param extraCss estilos propios del reporte (tablas, etc.).
 */
export function pdfDocument(opts: {
  title: string; subtitle?: string; body: string; extraCss?: string;
  /**
   * 🏷️ Qué logos lleva el membrete (28-sep-2026). SIN pasarlo, sale el de
   * siempre (BCV a la izquierda, SOS a la derecha), byte a byte: los ~20
   * reportes que comparten este membrete no cambian en nada. El reporte que
   * lo pasa (viajes de camiones) decide los suyos; Golden Touch y Renace se
   * suman a la izquierda cuando se piden.
   */
  logos?: { bcv?: boolean; sos?: boolean; golden?: boolean; renace?: boolean; jhenzaen?: boolean };
  /**
   * 📝 La MARCA EN TEXTO (28-sep-2026, pedido del cliente): la línea de empresa
   * «Banco Central de Venezuela / SOS La Guaira · Sistema de control interno» y
   * el pie «… · Documento generado por el sistema de control interno». SIN
   * pasarlo salen como siempre (los ~20 reportes que comparten este membrete no
   * cambian en nada); los reportes de viajes de camiones lo apagan. No se borra
   * del código: es un interruptor, como los logos.
   */
  marcaTexto?: boolean;
  /**
   * 📅 El texto de la línea «Emitida:» (09-oct-2026). SIN pasarlo sale la
   * fecha/hora real de siempre (nowStamp()): los reportes que ya existen no
   * cambian en nada. El reporte personalizado de maquinaria lo pasa para que
   * la fecha de emisión sea elegible — es otro interruptor, como los logos.
   */
  emitida?: string;
  /** Mostrar u ocultar la fecha y hora de emisión (por defecto true) */
  verEmitida?: boolean;
}): string {
  // 🔒 03-nov-2026: título, subtítulo y «Emitida» son TEXTO, nunca HTML. Los
  //    escribe gente (el reporte personalizado los guarda en su histórico y un
  //    admin los reimprime), y la vista previa web pinta este HTML con
  //    document.write en un iframe del mismo origen: un <script> ahí correría
  //    con la sesión de quien reimprime. Se escapan aquí, para todos.
  //    ⚠️ Doce papeles ya escapaban su subtítulo por su cuenta: un «&amp;» que ya
  //    viene escapado NO se vuelve a escapar (saldría «&amp;amp;» en el papel). Lo
  //    peligroso son < > " ' crudos, y esos se escapan siempre.
  const escTxt = (v: unknown) => String(v ?? '')
    .replace(/&(?!(?:amp|lt|gt|quot|#39|#\d{1,6}|#x[0-9a-fA-F]{1,6});)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const title = escTxt(opts.title);
  const subtitle = escTxt(opts.subtitle ?? '');
  const { body, extraCss = '' } = opts;
  const L = { bcv: opts.logos?.bcv ?? true, sos: opts.logos?.sos ?? true, golden: opts.logos?.golden ?? false, renace: opts.logos?.renace ?? false, jhenzaen: opts.logos?.jhenzaen ?? false };
  const conMarca = opts.marcaTexto !== false;
  const izq = [
    L.bcv ? `<div class="logo-box"><img src="${BCV_LOGO_DATA_URI}"/><div class="logo-cap">Banco Central de Venezuela</div></div>` : '',
    L.golden ? `<div class="logo-box"><img src="${GOLDEN_TOUCH_LOGO_DATA_URI}" style="object-fit:contain;background:#fff"/><div class="logo-cap">Golden Touch</div></div>` : '',
    L.renace ? `<div class="logo-box"><img src="${RENACE_LOGO_DATA_URI}" style="object-fit:contain"/><div class="logo-cap">Plan Venezuela Renace</div></div>` : '',
    L.jhenzaen ? `<div class="logo-box"><img src="${JHENZAEN_LOGO_DATA_URI}" style="object-fit:contain;background:#fff"/><div class="logo-cap">Jhenzaen 2.012 C.A</div></div>` : '',
  ].join('');
  return `<!doctype html><html><head><meta charset="utf-8"/><title></title>
    <style>${PDF_BASE_CSS}${extraCss}</style></head><body>
    <div class="top">
      <div class="brand">
        ${izq}
        <div><h1 class="doc-title">${title}</h1>${subtitle ? `<div class="doc-sub">${subtitle}</div>` : ''}</div>
      </div>
      <div class="brand-right">
        ${L.sos ? `<div class="logo-box"><img src="${LOGO_DATA_URI}"/><div class="logo-cap">SOS La Guaira</div></div>` : ''}
        ${opts.verEmitida !== false ? `<div class="emit"><span class="k">Emitida:</span> ${escTxt(opts.emitida ?? nowStamp())}</div>` : ''}
      </div>
    </div>
    <div class="rule"></div>
    ${conMarca ? `<div class="company"><b>${REPORT_BRAND}</b><br/>Sistema de control interno</div>` : ''}
    ${body}
    ${conMarca ? `<div class="foot">${REPORT_BRAND} · Documento generado por el sistema de control interno</div>` : ''}
  </body></html>`;
}

/**
 * Genera/descarga un PDF a partir de HTML.
 * - Web: abre una VENTANA DEL SISTEMA (modal) con la vista previa del documento
 *   y una barra con "🖨️ Imprimir" y "Cancelar". Solo al tocar Imprimir se manda
 *   a la impresora. IMPORTANTE: Print.printAsync en web ignora el html y solo
 *   imprime la página actual, por eso el documento se renderiza en un iframe.
 * - Nativo: genera el archivo y abre la hoja para compartir/guardar.
 */
export async function exportPdf(html: string, fileName?: string): Promise<boolean> {
  // Nombre sugerido del archivo (sin extensión). En web los navegadores basados
  // en Chromium y Safari toman el nombre de "Guardar como PDF" del `document.title`
  // de la ventana PRINCIPAL (no solo del iframe), por eso lo fijamos en ambos
  // y lo restauramos al cerrar la impresión / vista previa.
  // Devuelve `true` si el usuario CONFIRMÓ (imprimió / guardó) y `false` si
  // CANCELÓ la vista previa (para no ejecutar efectos como descontar stock).
  const docTitle = resolvePdfTitle(html, fileName);
  const htmlListo = injectCleanPrintCss(injectHtmlTitle(html, docTitle));
  if (Platform.OS === 'web') {
    return await previewHtmlWeb(htmlListo, docTitle);
  }
  const { uri } = await Print.printToFileAsync({ html: htmlListo });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: docTitle });
  }
  return true;
}

/**
 * Exporta una TARJETA (carnet) como IMAGEN PNG con medidas físicas exactas
 * (por defecto 54×86 mm) a 300 dpi. Web: rasteriza el HTML con un <foreignObject>
 * y descarga el PNG. Nativo: cae al PDF (que también respeta las medidas).
 */
export async function exportCardImage(opts: {
  styles: string; card: string; mmW: number; mmH: number; dpi?: number; fileName?: string; htmlForFallback?: string;
}): Promise<void> {
  const { styles, card, mmW, mmH, dpi = 300, fileName, htmlForFallback } = opts;
  const name = sanitizeFileName(fileName) || 'carnet';
  if (Platform.OS !== 'web') {
    if (htmlForFallback) await exportPdf(htmlForFallback, fileName);
    return;
  }
  const d: any = (globalThis as any).document;
  const pxW = Math.round((mmW / 25.4) * dpi);
  const pxH = Math.round((mmH / 25.4) * dpi);
  const cssPxPerMm = 96 / 25.4;               // px CSS por mm a 96 dpi
  const scale = pxW / (mmW * cssPxPerMm);      // escala para llegar a 300 dpi
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}">` +
    `<foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${pxW}px;height:${pxH}px;background:#fff">` +
    `<div style="transform:scale(${scale});transform-origin:top left;width:${mmW}mm;height:${mmH}mm">` +
    `<style>${styles}</style>${card}` +
    `</div></div></foreignObject></svg>`;

  await new Promise<void>((resolve) => {
    const img: any = new (globalThis as any).Image();
    img.onload = () => {
      try {
        const canvas: any = d.createElement('canvas');
        canvas.width = pxW; canvas.height = pxH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pxW, pxH);
        ctx.drawImage(img, 0, 0, pxW, pxH);
        const url = canvas.toDataURL('image/png');
        const a: any = d.createElement('a');
        a.href = url; a.download = `${name}.png`;
        d.body.appendChild(a); a.click(); a.remove();
      } catch (e) {
        if (htmlForFallback) previewHtmlWeb(htmlForFallback, fileName);
      }
      resolve();
    };
    img.onerror = () => { if (htmlForFallback) previewHtmlWeb(htmlForFallback, fileName); resolve(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/**
 * Exporta un bloque de HTML de ALTO VARIABLE (un "recibo") como imagen PNG,
 * lista para descargar/compartir por WhatsApp. A diferencia de exportCardImage
 * (medidas físicas FIJAS en mm, para carnets), aquí el alto se MIDE renderizando
 * el contenido real fuera de pantalla — sirve para reportes cuyo tamaño depende
 * de cuántas filas tengan (p. ej. el reporte personal de cierre de jornada de
 * un inspector). Web: mide + rasteriza con <foreignObject> + canvas. Nativo: cae
 * al PDF (htmlForFallback).
 */
export async function exportReceiptImage(opts: {
  styles: string; card: string; widthPx?: number; fileName?: string; htmlForFallback?: string;
}): Promise<void> {
  const { styles, card, widthPx = 420, fileName, htmlForFallback } = opts;
  const name = sanitizeFileName(fileName) || 'reporte';
  if (Platform.OS !== 'web') {
    if (htmlForFallback) await exportPdf(htmlForFallback, fileName);
    return;
  }
  const d: any = (globalThis as any).document;
  if (!d || !d.body) {
    if (htmlForFallback) await previewHtmlWeb(htmlForFallback, fileName);
    return;
  }
  // Mide el alto real renderizando el contenido oculto fuera de pantalla.
  const measure: any = d.createElement('div');
  measure.setAttribute('style', `position:fixed;left:-99999px;top:0;width:${widthPx}px;`);
  measure.innerHTML = `<style>${styles}</style>${card}`;
  d.body.appendChild(measure);
  const heightPx = Math.ceil(measure.scrollHeight) || 200;
  d.body.removeChild(measure);

  const scale = 2; // nitidez tipo retina
  const pxW = widthPx * scale;
  const pxH = heightPx * scale;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}">` +
    `<foreignObject width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${pxW}px;height:${pxH}px;background:#fff">` +
    `<div style="transform:scale(${scale});transform-origin:top left;width:${widthPx}px">` +
    `<style>${styles}</style>${card}` +
    `</div></div></foreignObject></svg>`;

  await new Promise<void>((resolve) => {
    const img: any = new (globalThis as any).Image();
    img.onload = () => {
      try {
        const canvas: any = d.createElement('canvas');
        canvas.width = pxW; canvas.height = pxH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pxW, pxH);
        ctx.drawImage(img, 0, 0, pxW, pxH);
        const url = canvas.toDataURL('image/png');
        const a: any = d.createElement('a');
        a.href = url; a.download = `${name}.png`;
        d.body.appendChild(a); a.click(); a.remove();
      } catch (e) {
        if (htmlForFallback) previewHtmlWeb(htmlForFallback, fileName);
      }
      resolve();
    };
    img.onerror = () => { if (htmlForFallback) previewHtmlWeb(htmlForFallback, fileName); resolve(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/** Convierte un Blob a data-URI con FileReader. */
function blobToDataUri(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const fr: any = new (globalThis as any).FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => resolve(null);
    fr.readAsDataURL(blob);
  });
}

/** Respaldo: carga la imagen en un <img crossOrigin> y la rasteriza en un canvas.
 *  Sirve cuando el fetch falla (p. ej. una respuesta "opaca" quedó en caché). */
function imgElementToDataUri(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const d: any = (globalThis as any).document;
      const img: any = new (globalThis as any).Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas: any = d.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          canvas.getContext('2d').drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    } catch { resolve(null); }
  });
}

/** WEB: descarga una URL (p. ej. una foto) y la convierte a data-URI, para poder
 *  incrustarla al generar el PDF/imagen (evita que el canvas quede "tainted").
 *
 *  IMPORTANTE: la foto se ve en pantalla con un <img> normal (sin CORS), que deja
 *  una respuesta "opaca" en la caché del navegador. Un fetch(mode:'cors') que
 *  reutilice esa respuesta falla el chequeo CORS y devolvía null la PRIMERA vez
 *  (a la segunda ya estaba cacheada la respuesta CORS y salía). Para que salga a
 *  la primera: se fuerza `cache:'reload'`, se reintenta, y si aún falla se cae al
 *  respaldo por <img crossOrigin> + canvas. */
export async function urlToDataUri(url?: string | null): Promise<string | null> {
  if (Platform.OS !== 'web' || !url) return null;
  // 1) fetch CORS. El primer intento fuerza red (cache:'reload') para no reutilizar
  //    una respuesta opaca; el segundo es un reintento normal.
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(url, { mode: 'cors', cache: i === 0 ? 'reload' : 'default' });
      if (res.ok) {
        const data = await blobToDataUri(await res.blob());
        if (data) return data;
      }
    } catch { /* probamos el respaldo abajo */ }
  }
  // 2) Respaldo: <img crossOrigin> + canvas.
  return await imgElementToDataUri(url);
}

/** Deja un nombre de archivo válido (sin `.pdf` duplicado ni caracteres prohibidos por el SO). */
export function sanitizePdfFileName(name?: string): string {
  if (!name) return '';
  let clean = String(name)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*-\s*){2,}/g, '-')
    .trim();
  while (/\.pdf$/i.test(clean)) {
    clean = clean.replace(/\.pdf$/i, '').trim();
  }
  clean = clean.replace(/^[.\-\s]+|[.\-\s]+$/g, '').slice(0, 120).trim();
  return clean;
}

const sanitizeFileName = sanitizePdfFileName;

const escTitleHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const stripTagsText = (raw: string) =>
  raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** Resuelve el nombre real del documento PDF (fileName > <title> > <h1> > 'Documento'). */
export function resolvePdfTitle(html: string, fileName?: string): string {
  const fromArg = sanitizePdfFileName(fileName);
  if (fromArg) return fromArg;
  const s = String(html ?? '');
  const mTitle = s.match(/<title(?:\s[^>]*)?>([\s\S]*?)<\/title>/i);
  if (mTitle?.[1]) {
    const fromTitle = sanitizePdfFileName(stripTagsText(mTitle[1]));
    if (fromTitle) return fromTitle;
  }
  const mH1 = s.match(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/i);
  if (mH1?.[1]) {
    const fromH1 = sanitizePdfFileName(stripTagsText(mH1[1]));
    if (fromH1) return fromH1;
  }
  return 'Documento';
}

/** Inserta o reemplaza `<title>...</title>` en cualquier HTML (vacío, existente o fragmento). */
export function injectHtmlTitle(html: string, title: string): string {
  const s = String(html ?? '');
  const safe = escTitleHtml(sanitizePdfFileName(title) || 'Documento');
  if (/<title(?:\s[^>]*)?>[\s\S]*?<\/title>/i.test(s)) {
    return s.replace(/<title(?:\s[^>]*)?>[\s\S]*?<\/title>/i, () => `<title>${safe}</title>`);
  }
  if (/<head(?:\s[^>]*)?>/i.test(s)) {
    return s.replace(/<head(?:\s[^>]*)?>/i, (m) => `${m}<title>${safe}</title>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${safe}</title></head><body>${s}</body></html>`;
}

/** Detecta formatos físicos pequeños (carnets 54mm o rollos térmicos 58/80mm)
 *  donde agregar `padding: 10mm 12mm` al `body` arruinaría la medida real. */
function esDocumentoPequenoOFijo(html: string): boolean {
  const s = String(html ?? '');
  const m = s.match(/@page\s*\{[^}]*\bsize\s*:\s*(\d+(?:\.\d+)?)\s*mm\b/i);
  if (!m) return false;
  const anchoMm = Number(m[1]);
  return anchoMm > 0 && anchoMm <= 120;
}

/**
 * Inyecta CSS global de impresión limpia para suprimir encabezados y pies de
 * página nativos del navegador (fecha/hora, título, URL y numeración), incluso
 * si el usuario deja activada la casilla «Encabezados y pies de página» en el
 * diálogo de impresión.
 *
 * - Solo declara `margin: 0 !important` dentro de `@media print { @page ... }`
 *   (nunca sobrescribe `size`), preservando intacta la orientación `landscape`
 *   y los tamaños `letter` / `A4` / rollo / carnet.
 * - También aplica `margin: 0 !important` a páginas nombradas (`@page <nombre>`).
 * - Compensa el margen de hoja en `body` con `padding: 10mm 12mm; box-sizing: border-box;`
 *   (excepto en carnets/tiques ≤120 mm para no deformar sus medidas físicas).
 */
export function injectCleanPrintCss(html: string): string {
  const s = String(html ?? '');
  if (/data-sos-clean-print=['"]1['"]/i.test(s)) return s;

  const paginasNombradas = new Set<string>();
  const reNamed = /@page\s+([A-Za-z_-][A-Za-z0-9_-]*)\s*\{/gi;
  let mn: RegExpExecArray | null;
  while ((mn = reNamed.exec(s)) !== null) {
    const name = mn[1];
    if (!/^(first|left|right|blank)$/i.test(name)) paginasNombradas.add(name);
  }
  const namedCss = Array.from(paginasNombradas)
    .map((n) => `  @page ${n} { margin: 0 !important; }`)
    .join('\n');

  const esPequeno = esDocumentoPequenoOFijo(s);
  const paddingCss = esPequeno
    ? ''
    : `\n  html, body {\n    margin: 0 !important;\n    box-sizing: border-box !important;\n  }\n  body {\n    padding: 10mm 12mm !important;\n    box-sizing: border-box !important;\n  }`;

  const styleBlock =
    `<style data-sos-clean-print="1">\n` +
    `@media print {\n` +
    `  @page {\n` +
    `    margin: 0 !important;\n` +
    `  }\n` +
    (namedCss ? `${namedCss}\n` : '') +
    `  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }` +
    paddingCss +
    `\n}\n` +
    `</style>`;

  if (/<\/head>/i.test(s)) {
    return s.replace(/<\/head>/i, (m) => `${styleBlock}${m}`);
  }
  if (/<head(?:\s[^>]*)?>/i.test(s)) {
    return s.replace(/<head(?:\s[^>]*)?>/i, (m) => `${m}${styleBlock}`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"/>${styleBlock}</head><body>${s}</body></html>`;
}

/**
 * Ventana del sistema (web) con la VISTA PREVIA del documento y una barra con
 * "🖨️ Imprimir" y "Cancelar". El documento se renderiza en un iframe visible
 * (con su logo y estilos); solo al tocar Imprimir se abre el diálogo de la
 * impresora. Reemplaza el salto directo al diálogo del navegador.
 *
 * ⭐⭐ RESUELVE `true` EN CUANTO SALE EL PAPEL, NO AL CERRAR LA VENTANA
 *     (17-sep-2026). Antes solo resolvía dentro de `cleanup()`, o sea cuando el
 *     usuario cerraba la vista previa. Quien imprimía y se iba —cerrar la
 *     pestaña, volver atrás, o que el teléfono matara el navegador— dejaba esta
 *     promesa colgada PARA SIEMPRE, y lo que venía después nunca corría.
 *
 *     En los tickets de viaje eso es plata: el papel salió, el camionero se lo
 *     llevó, y la constancia de entrega no se escribió nunca. Pasó con los
 *     CDT-000419, 420 y 421 (reportados el 17-sep-2026), tres seguidos, que es
 *     justo la seña de una tanda impresa y abandonada sin cerrar la ventana.
 *
 * ⭐ Y TAMBIÉN CUENTA LA IMPRESIÓN DEL NAVEGADOR (Ctrl+P o su menú): el evento
 *    `beforeprint` del documento avisa igual. Antes, imprimir por esa vía se
 *    contaba como CANCELADO —la app solo miraba su propio botón— y el papel
 *    salía sin quedar registrado.
 *
 * La ventana NO se cierra sola al imprimir: quien manda a la impresora muchas
 * veces necesita verla otra vez (se quedó sin papel, salió torcido). Cerrarla
 * solo deja de tener efecto sobre lo que ya se resolvió.
 */
function previewHtmlWeb(html: string, fileName?: string): Promise<boolean> {
  return new Promise((resolve) => {
    const d: any = (globalThis as any).document;
    if (!d || !d.body) {
      resolve(false);
      return;
    }

    // Fondo oscuro que cubre la pantalla (la "ventana" del sistema).
    const overlay: any = d.createElement('div');
    overlay.setAttribute(
      'style',
      'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.55);' +
        'display:flex;align-items:center;justify-content:center;padding:24px;' +
        'font-family:Tahoma,Geneva,Verdana,sans-serif;',
    );

    // Tarjeta central (la ventana).
    const card: any = d.createElement('div');
    card.setAttribute(
      'style',
      'background:#fff;border-radius:14px;overflow:hidden;width:min(920px,96vw);' +
        'height:min(90vh,1200px);display:flex;flex-direction:column;' +
        'box-shadow:0 20px 60px rgba(0,0,0,.35);',
    );

    // Barra superior con título + botones Imprimir / Cancelar.
    const bar: any = d.createElement('div');
    bar.setAttribute(
      'style',
      'display:flex;align-items:center;justify-content:space-between;gap:12px;' +
        'padding:12px 16px;background:#1E3A5F;color:#fff;flex:0 0 auto;',
    );
    const barTitle: any = d.createElement('div');
    barTitle.setAttribute(
      'style',
      'font-weight:800;font-size:15px;letter-spacing:.3px;flex:1;min-width:0;' +
        'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
    );
    const docTitle = resolvePdfTitle(html, fileName);
    const tituloOriginal: string = typeof d.title === 'string' ? d.title : '';
    const htmlConTitulo = injectCleanPrintCss(injectHtmlTitle(html, docTitle));
    const textoBarraLista = `Vista previa · ${docTitle}`;
    barTitle.textContent = textoBarraLista;
    const aplicarTituloDocumento = () => {
      try { d.title = docTitle; } catch (e) {}
      try {
        const cdoc: any = cw?.document;
        if (cdoc) cdoc.title = docTitle;
      } catch (e) {}
    };
    const restaurarTituloDocumento = () => {
      try { d.title = tituloOriginal; } catch (e) {}
    };
    // Aplicarlo mientras la vista previa está abierta cubre tanto el botón
    // "Imprimir" como Ctrl+P / menú del navegador en Chrome, Edge y Safari.
    aplicarTituloDocumento();

    const btns: any = d.createElement('div');
    btns.setAttribute('style', 'display:flex;gap:10px;');
    const btnCancel: any = d.createElement('button');
    btnCancel.textContent = 'Cancelar';
    btnCancel.setAttribute(
      'style',
      'cursor:pointer;border:1px solid rgba(255,255,255,.55);background:transparent;' +
        'color:#fff;font-weight:700;font-size:14px;padding:9px 16px;border-radius:9px;',
    );
    const btnPrint: any = d.createElement('button');
    btnPrint.textContent = '🖨️  Imprimir';
    btnPrint.setAttribute(
      'style',
      'cursor:pointer;border:0;background:#fff;color:#1E3A5F;font-weight:800;' +
        'font-size:14px;padding:9px 18px;border-radius:9px;',
    );
    btns.appendChild(btnCancel);
    btns.appendChild(btnPrint);
    bar.appendChild(barTitle);
    bar.appendChild(btns);

    // Cuerpo: el documento renderizado en un iframe.
    const iframe: any = d.createElement('iframe');
    iframe.setAttribute('style', 'flex:1 1 auto;width:100%;border:0;background:#525659;');
    card.appendChild(bar);
    card.appendChild(iframe);
    overlay.appendChild(card);
    d.body.appendChild(overlay);

    const cw: any = iframe.contentWindow;

    // Solo se considera CONFIRMADO si el usuario tocó "Imprimir" (guardar/imprimir).
    // Si cierra con "Cancelar", Escape o clic afuera, se resuelve `false` para que
    // quien llama NO ejecute efectos (p. ej. descontar del inventario).
    let printed = false;
    let closed = false;
    // Se resuelve UNA sola vez: al imprimir (por el botón o por el navegador) o
    // al cerrar sin imprimir. Sin este candado, cerrar después de imprimir
    // resolvería una promesa ya resuelta —inofensivo— o, peor, al revés.
    let resuelta = false;
    const confirmarImpreso = () => {
      printed = true;
      btnCancel.textContent = 'Cerrar';
      if (resuelta) return;
      resuelta = true;
      resolve(true);
    };

    /**
     * ⭐ ESCRIBIR EL DOCUMENTO **DESPUÉS** DE QUE LA VENTANA SE HAYA PINTADO.
     *
     * ⚠️ EL PORQUÉ, QUE NO ES OBVIO. Antes esto era `cdoc.write(html)` pegado al
     *    `appendChild(overlay)` de arriba, o sea TODO en la misma tarea del hilo
     *    principal. El navegador no pinta a mitad de una tarea: primero terminaba
     *    de parsear el documento entero y recién ahí dibujaba… las dos cosas
     *    juntas. Con un reporte grande (300 servicios ≈ 580 KB de HTML y ~9.000
     *    nodos, todos con `page-break-inside:avoid`) eso son varios segundos en
     *    los que la aplicación se ve CONGELADA: ni la ventana de vista previa, ni
     *    el botón atenuado, ni nada. El usuario del taller lo reportó como «la
     *    vista previa tarda muchísimo en cargar» (26-ago-2026).
     *
     *    Cediendo el hilo, la ventana aparece de inmediato diciendo «Preparando…»
     *    y el documento se arma después. El tiempo TOTAL es el mismo; lo que
     *    cambia es que se ve lo que está pasando y se puede cancelar mientras
     *    tanto. Eso es justo lo que se estaba perdiendo.
     *
     *    Se piden DOS cuadros seguidos a propósito: con uno, algunos navegadores
     *    todavía no habían pintado el overlay recién insertado.
     */
    const escribirDocumento = () => {
      if (closed) return; // cerró la ventana mientras se preparaba: no hay nada que escribir
      try {
        const cdoc: any = cw.document;
        cdoc.open();
        cdoc.write(htmlConTitulo);
        cdoc.close();
        // Fijamos el título tanto en el iframe como en la pestaña principal
        // (Chrome/Edge/Safari leen `window.document.title` al "Guardar como PDF").
        aplicarTituloDocumento();
      } catch (e) { /* si el iframe ya no está, no hay nada que hacer */ }
      if (!closed) barTitle.textContent = textoBarraLista;
    };

    // Ctrl+P (o el menú del navegador) sobre la vista previa: el documento avisa
    // con `beforeprint` y cuenta igual que el botón. Se engancha al iframe y, de
    // repuesto, a la ventana principal —según el navegador, el evento le llega a
    // una o a la otra.
    try {
      cw.addEventListener('beforeprint', () => {
        if (!closed) { aplicarTituloDocumento(); confirmarImpreso(); }
      });
      cw.addEventListener('afterprint', restaurarTituloDocumento);
    } catch (e) { /* navegador que no lo expone: queda el botón, como antes */ }
    const onBeforePrint = () => {
      if (!closed) { aplicarTituloDocumento(); confirmarImpreso(); }
    };
    const onAfterPrint = () => { restaurarTituloDocumento(); };
    try { (globalThis as any).addEventListener?.('beforeprint', onBeforePrint); } catch (e) {}
    try { (globalThis as any).addEventListener?.('afterprint', onAfterPrint); } catch (e) {}

    barTitle.textContent = 'Preparando la vista previa…';
    const raf: any = (globalThis as any).requestAnimationFrame;
    if (typeof raf === 'function') raf(() => raf(escribirDocumento));
    else setTimeout(escribirDocumento, 0);
    const cleanup = () => {
      if (closed) return;
      closed = true;
      restaurarTituloDocumento();
      try { d.removeEventListener('keydown', onKey); } catch (e) {}
      try { (globalThis as any).removeEventListener?.('beforeprint', onBeforePrint); } catch (e) {}
      try { (globalThis as any).removeEventListener?.('afterprint', onAfterPrint); } catch (e) {}
      try { overlay.remove(); } catch (e) {}
      if (resuelta) return; // ya se confirmó al imprimir
      resuelta = true;
      resolve(printed);
    };
    const onKey = (ev: any) => { if (ev.key === 'Escape') cleanup(); };

    btnCancel.onclick = cleanup;
    // Cerrar al tocar fuera de la tarjeta.
    overlay.onclick = (ev: any) => { if (ev.target === overlay) cleanup(); };
    d.addEventListener('keydown', onKey);

    /**
     * ⭐ NO SE IMPRIME HASTA QUE LAS FOTOS ESTÉN.
     *
     * ⚠️ EL PORQUÉ. Las fotos de las máquinas son URL remotas de Supabase
     *    Storage: el documento se arma y se muestra enseguida, pero las
     *    imágenes siguen bajando. Si `print()` sale en ese momento, el navegador
     *    congela lo que hay EN ESE INSTANTE y las hojas salen con el recuadro
     *    vacío —o negro, si la foto estaba a medio decodificar—. Lo reportó el
     *    taller el 26-ago-2026 con un PDF de 11 servicios donde 4 hojas salieron
     *    así. No era nuevo del todo: con conexión lenta ya podía pasar.
     *
     *    `complete === false` = todavía viene en camino. Una que ya llegó rota
     *    tiene `complete === true`, así que NO se espera: nunca va a cargar y
     *    dejaría el botón trancado para siempre.
     *
     * ⚠️ CON TOPE DE TIEMPO, Y NO ES OPCIONAL. Si una foto se queda pegada (red
     *    caída, archivo borrado del bucket), el usuario TIENE que poder imprimir
     *    igual. Vencido el plazo se imprime con lo que haya — que es exactamente
     *    lo que pasaba antes, nunca peor.
     */
    const esperarFotos = async (limiteMs = 15000): Promise<void> => {
      try {
        const cdoc: any = cw.document;
        const pendientes: any[] = Array.from(cdoc.images ?? []).filter((im: any) => !im.complete);
        if (!pendientes.length) return;
        barTitle.textContent = `Cargando las fotos… (${pendientes.length})`;
        await Promise.race([
          Promise.all(pendientes.map((im: any) => new Promise<void>((res) => {
            // `error` también resuelve: una foto rota no puede trancar el botón.
            im.addEventListener('load', () => res(), { once: true });
            im.addEventListener('error', () => res(), { once: true });
          }))),
          new Promise<void>((res) => { setTimeout(res, limiteMs); }),
        ]);
      } catch (e) { /* si no se pueden mirar las imágenes, se imprime igual */ }
      if (!closed) barTitle.textContent = textoBarraLista;
    };

    btnPrint.onclick = async () => {
      try {
        await esperarFotos();
        if (closed) return; // cerró la ventana mientras cargaban las fotos
        // Reaplicamos el título justo antes de imprimir por si `afterprint` de
        // una impresión previa ya había restaurado el título normal de la pestaña.
        aplicarTituloDocumento();
        /**
         * ⭐ PLAN B PARA LOS TELÉFONOS DONDE `print()` DEL IFRAME NO HACE NADA
         *    (17-oct-2026, reporte real: «al darle al botón de imprimir no le
         *    deja»). En algunos Android, Chrome IGNORA EN SILENCIO el print()
         *    de un marco interno: ni diálogo, ni error, ni nada. En otros (los
         *    de la tiquetera de viajes) sí funciona — por eso NO se cambia la
         *    vía principal, que además es la que RawBT ya conoce.
         *
         *    La seña de que SÍ salió es el `beforeprint` del documento (el
         *    mismo evento que ya cuenta el Ctrl+P). Si en ~1 segundo no llegó,
         *    el documento se abre en una PESTAÑA PROPIA (nivel superior, que
         *    Android sí imprime) y se manda a imprimir ahí. El segundo de
         *    espera sigue dentro de la activación del toque, así que el
         *    navegador no bloquea la pestaña como ventana emergente.
         */
        let dialogoSalio = false;
        try { cw.addEventListener('beforeprint', () => { dialogoSalio = true; }, { once: true }); } catch (e) {}
        cw.focus();
        cw.print();
        setTimeout(() => {
          if (dialogoSalio || closed) return;
          try {
            const blob = new Blob([htmlConTitulo], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            const w: any = (globalThis as any).open?.(url, '_blank');
            if (w) {
              try {
                w.onload = () => {
                  try {
                    if (w.document) w.document.title = docTitle;
                    w.focus();
                    w.print();
                  } catch (e) { /* queda el menú del navegador */ }
                };
              } catch (e) {}
            }
            setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
          } catch (e) { /* sin plan B posible: queda el comportamiento de antes */ }
        }, 1000);
        // El papel salió: se confirma YA, sin esperar a que cierre la ventana.
        confirmarImpreso();
      } catch (e) {
        // ignorar
      }
    };
  });
}
