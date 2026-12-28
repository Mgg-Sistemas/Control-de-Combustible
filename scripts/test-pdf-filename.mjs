// 🧪 Pruebas unitarias de sanitización, resolución e inyección de nombre de archivo PDF (28-dic-2026).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-pdf-filename-'));
let src = fs.readFileSync(path.join(ROOT, 'src/lib/pdf.ts'), 'utf8')
  .replace(/import\s+\{\s*Platform\s*\}\s+from\s+['"]react-native['"];?/, "const Platform = { OS: 'web' };")
  .replace(/import\s+\*\s+as\s+Print\s+from\s+['"]expo-print['"];?/, 'const Print = { printToFileAsync: async () => ({ uri: "" }) };')
  .replace(/import\s+\*\s+as\s+Sharing\s+from\s+['"]expo-sharing['"];?/, 'const Sharing = { isAvailableAsync: async () => false, shareAsync: async () => {} };')
  .replace(/import\s+\{[^}]*\}\s+from\s+['"]\.\/logo[^'"]*['"];?/g, '')
  .replace(/import\s+\{[^}]*\}\s+from\s+['"]\.\/company['"];?/g, "const COMPANY_NAME = 'SOS La Guaira';");

// Stub de constantes de logos eliminadas
src =
  "const LOGO_DATA_URI = ''; const BCV_LOGO_DATA_URI = ''; const GOLDEN_TOUCH_LOGO_DATA_URI = ''; const RENACE_LOGO_DATA_URI = ''; const JHENZAEN_LOGO_DATA_URI = '';\n" +
  src;

const out = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.ES2020,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;
const dest = path.join(TMP, 'pdf.mjs');
fs.writeFileSync(dest, out, 'utf8');
const P = await import(pathToFileURL(dest).href);

let okCount = 0;
let failCount = 0;
const ok = (name, cond, detail = '') => {
  if (cond) okCount++;
  else {
    failCount++;
    console.error(`  ✗ ${name}${detail ? ` (${detail})` : ''}`);
  }
};

console.log('\n📄 Probando nombre de archivo al guardar/imprimir PDF (src/lib/pdf.ts):\n');

// 1. sanitizePdfFileName
ok('Quita extensión .pdf final para evitar .pdf.pdf', P.sanitizePdfFileName('resumen-oc-sv-20261228.pdf') === 'resumen-oc-sv-20261228');
ok('Quita doble extensión .PDF.pdf', P.sanitizePdfFileName('Orden-CD-0223.PDF.pdf') === 'Orden-CD-0223');
ok('Reemplaza caracteres inválidos / \\ : * ? " < > |',
  P.sanitizePdfFileName('Pago REQ/0570: Proveedor*A? "X" <1>|2') === 'Pago REQ-0570- Proveedor-A-X-1-2' &&
  !/[\\/:*?"<>|]/.test(P.sanitizePdfFileName('Pago REQ/0570: Proveedor*A? "X" <1>|2')),
  P.sanitizePdfFileName('Pago REQ/0570: Proveedor*A? "X" <1>|2'));
ok('Preserva guiones legibles con espacio en nombres humanos',
  P.sanitizePdfFileName('Pago CD-0223 - GOLDEN TOUCH') === 'Pago CD-0223 - GOLDEN TOUCH');
ok('Recorta espacios, puntos y guiones sobrantes', P.sanitizePdfFileName('  -- Reporte Consolidado...  ') === 'Reporte Consolidado');
ok('Limita longitud máxima a 120 caracteres', P.sanitizePdfFileName('A'.repeat(160)).length === 120);
ok('Devuelve vacío si no hay nombre', P.sanitizePdfFileName('') === '' && P.sanitizePdfFileName(undefined) === '');

// 2. resolvePdfTitle
ok('Prioriza fileName explícito sobre <title> y <h1>',
  P.resolvePdfTitle('<html><head><title>Viejo</title></head><body><h1>Otro</h1></body></html>', 'Resumen-OC-SV-20261228.pdf') === 'Resumen-OC-SV-20261228');
ok('Usa <title> no vacío cuando falta fileName',
  P.resolvePdfTitle('<html><head><title>Resumen OC y SV</title></head><body><h1>H1</h1></body></html>') === 'Resumen OC y SV');
ok('Usa <h1> cuando fileName y <title> están vacíos (caso fragmentos Ventas)',
  P.resolvePdfTitle('<html><head><title></title></head><body><h1>Consolidado &amp; Pagos</h1></body></html>') === 'Consolidado & Pagos');
ok('Usa Documento como respaldo final si nada trae nombre',
  P.resolvePdfTitle('<div>sin titulo</div>') === 'Documento');

// 3. injectHtmlTitle
const rVacio = P.injectHtmlTitle('<!doctype html><html><head><title></title></head><body></body></html>', 'Orden-CD-0223.pdf');
ok('Reemplaza <title></title> vacío', rVacio.includes('<title>Orden-CD-0223</title>'));

const rNoVacio = P.injectHtmlTitle('<html><head><title>Resumen OC y SV</title></head><body></body></html>', 'Resumen-OC-SV-20261228.pdf');
ok('Reemplaza <title> ya existente', rNoVacio.includes('<title>Resumen-OC-SV-20261228</title>') && !rNoVacio.includes('Resumen OC y SV'));

const rSinTitle = P.injectHtmlTitle('<html><head><meta charset="utf-8"/></head><body></body></html>', 'Distribucion-Guardias-20261228');
ok('Inserta <title> en <head> si no existía', rSinTitle.includes('<head><title>Distribucion-Guardias-20261228</title><meta'));

const rFrag = P.injectHtmlTitle('<h1>Reporte Ventas</h1>', 'Ventas-Hoy');
ok('Envuelve fragmento HTML con <head><title>...</title></head>', rFrag.includes('<title>Ventas-Hoy</title>') && rFrag.includes('<h1>Reporte Ventas</h1>'));

const rXss = P.injectHtmlTitle('<html><head><title></title></head><body></body></html>', 'A&B <script>alert(1)</script>');
ok('Escapa caracteres HTML peligrosos en <title>', rXss.includes('&amp;') && !rXss.includes('<script>'));

// 4. Simulación web de previewHtmlWeb: d.title cambia temporalmente y se restaura en afterprint y cleanup
const listeners = {};
let fakeTitle = 'SOS La Guaira';
const fakeDoc = {
  get title() { return fakeTitle; },
  set title(v) { fakeTitle = v; },
  body: { appendChild() {} },
  addEventListener() {},
  removeEventListener() {},
  createElement(tag) {
    const el = {
      tag,
      textContent: '',
      children: [],
      setAttribute() {},
      appendChild(c) { el.children.push(c); },
      remove() {},
      addEventListener() {},
    };
    if (tag === 'iframe') {
      el.contentWindow = {
        document: { title: '', open() {}, write() {}, close() {}, images: [] },
        addEventListener(ev, fn) { (listeners[`cw:${ev}`] ||= []).push(fn); },
        focus() {},
        print() {},
      };
    }
    return el;
  },
};
const prevDoc = globalThis.document;
const prevAdd = globalThis.addEventListener;
const prevRem = globalThis.removeEventListener;
const prevRaf = globalThis.requestAnimationFrame;
globalThis.document = fakeDoc;
globalThis.addEventListener = (ev, fn) => { (listeners[`win:${ev}`] ||= []).push(fn); };
globalThis.removeEventListener = () => {};
globalThis.requestAnimationFrame = (fn) => fn();

const prom = P.exportPdf('<!doctype html><html><head><title></title></head><body><h1>Test</h1></body></html>', 'Resumen-OC-SV-20261228.pdf');
ok('Al abrir vista previa, document.title cambia al nombre real del archivo', fakeTitle === 'Resumen-OC-SV-20261228', fakeTitle);
(listeners['win:afterprint'] || []).forEach((fn) => fn());
ok('Tras afterprint, document.title vuelve a SOS La Guaira', fakeTitle === 'SOS La Guaira', fakeTitle);
(listeners['win:beforeprint'] || []).forEach((fn) => fn());
ok('Si se imprime con Ctrl+P (beforeprint), document.title vuelve a fijarse al nombre real', fakeTitle === 'Resumen-OC-SV-20261228', fakeTitle);
(listeners['win:afterprint'] || []).forEach((fn) => fn());
ok('Tras segundo afterprint, document.title vuelve a restaurarse', fakeTitle === 'SOS La Guaira', fakeTitle);
const resProm = await prom;
ok('beforeprint confirma promesa con true', resProm === true);

// 5. injectCleanPrintCss: suprime encabezados/pies del navegador y preserva size: landscape y carnets/tiques
const htmlClean = P.injectCleanPrintCss('<!doctype html><html><head><style>@page { size: landscape; margin: 9mm; }</style></head><body><table></table></body></html>');
ok('Inyecta @media print con @page { margin: 0 !important; }',
  /@media print[\s\S]*@page\s*\{\s*margin:\s*0\s*!important;\s*\}/i.test(htmlClean));
ok('Preserva intacto @page { size: landscape; } sin sobrescribir size',
  htmlClean.includes('size: landscape;') && !/data-sos-clean-print="1"[\s\S]*?\bsize\s*:/i.test(htmlClean));
ok('Agrega padding seguro 10mm 12mm en body al imprimir reportes estándar',
  htmlClean.includes('padding: 10mm 12mm !important;') && htmlClean.includes('box-sizing: border-box !important;'));
ok('Es idempotente (no duplica el <style data-sos-clean-print="1">)',
  P.injectCleanPrintCss(htmlClean).split('data-sos-clean-print="1"').length === 2);

const htmlNamed = P.injectCleanPrintCss('<html><head><style>@page portraitPage { size: letter portrait; margin: 16mm; } @page landscapePage { size: letter landscape; margin: 14mm; }</style></head><body></body></html>');
ok('Suprime margin en páginas nombradas portraitPage y landscapePage sin tocar size',
  htmlNamed.includes('@page portraitPage { margin: 0 !important; }') &&
  htmlNamed.includes('@page landscapePage { margin: 0 !important; }'));

const htmlCarnet = P.injectCleanPrintCss('<html><head><style>@page{size:54mm 86mm;margin:0}</style></head><body><div>Carnet</div></body></html>');
ok('No agrega padding 10mm 12mm a carnets físicos de 54mm',
  htmlCarnet.includes('margin: 0 !important;') && !htmlCarnet.includes('padding: 10mm 12mm !important;'));

const htmlTique = P.injectCleanPrintCss('<html><head><style>@page{size:80mm 200mm;margin:4mm 4mm}</style></head><body><div>Ticket</div></body></html>');
ok('No agrega padding 10mm 12mm a tiques térmicos de 80mm',
  htmlTique.includes('margin: 0 !important;') && !htmlTique.includes('padding: 10mm 12mm !important;'));

// Capturar HTML escrito en el iframe de vista previa web
let writtenIframeHtml = '';
const origCreate = fakeDoc.createElement.bind(fakeDoc);
fakeDoc.createElement = (tag) => {
  const el = origCreate(tag);
  if (tag === 'iframe') {
    el.contentWindow.document.write = (h) => { writtenIframeHtml = String(h); };
  }
  return el;
};
const promLimpio = P.exportPdf('<!doctype html><html><head><title></title><style>@page{size:landscape;margin:9mm}</style></head><body><h1>Resumen</h1></body></html>', 'Resumen-Limpio.pdf');
(listeners['win:beforeprint'] || []).forEach((fn) => fn());
await promLimpio;
ok('Vista previa web (iframe) recibe título real + CSS @page margin 0 !important',
  writtenIframeHtml.includes('<title>Resumen-Limpio</title>') &&
  writtenIframeHtml.includes('data-sos-clean-print="1"') &&
  writtenIframeHtml.includes('margin: 0 !important;') &&
  writtenIframeHtml.includes('size:landscape'));

globalThis.document = prevDoc;
globalThis.addEventListener = prevAdd;
globalThis.removeEventListener = prevRem;
globalThis.requestAnimationFrame = prevRaf;

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
