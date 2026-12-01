/*
 * ════════════════════════════════════════════════════════════════════════════
 * 🧪 TEST DE REGRESIÓN: MOTIVO / JUSTIFICACIÓN DE COMPRA EN SOLICITUDES Y
 *    REQUERIMIENTOS (Caso real REQ-0440 — 01-dic-2026)
 *
 * Verifica:
 *  1. El párrafo escrito en «Motivo / Justificación de la compra» dentro de
 *     «Pedir Material / Repuesto» (`SolicitudMaterialScreen`) se guarda íntegro
 *     en `inventory_requirements.note` (tanto al agregar al carrito y enviar la
 *     solicitud completa como con «Enviar solo este»), sin ser pisado por el
 *     texto automático `EQUIPOS: ... · SOLICITUD TÉCNICA CON N RENGLÓN(ES)`.
 *  2. Si el motivo opcional se deja vacío, `note` queda `null` (limpio) y NO se
 *     inventa un texto automático en la casilla de justificación.
 *  3. Solicitudes con varios renglones conservan motivos iguales (una vez) o
 *     motivos distintos desglosados por ítem y por renglón.
 *  4. `esSolicitudDeCompra` sigue reconociendo 100% la solicitud antes de
 *     convertirla y dejando de contarla como solicitud al oficializarla en
 *     Requerimiento.
 *  5. Solicitudes viejas con el boilerplate `EQUIPOS: ... · SOLICITUD TÉCNICA
 *     CON 1 RENGLÓN(ES)` se limpian al abrir «Convertir», «Editar» o imprimir
 *     PDF, sin borrar jamás ningún texto escrito por una persona.
 *  6. El Motivo / Justificación se muestra en la tarjeta de `SolicitudesCompraTab`,
 *     en la tarjeta de `RequerimientoTab`, en `Mis Solicitudes` y en los PDFs
 *     (`requerimiento.ts` y `requerimientoExpediente.ts`).
 *
 *   node scripts/test-motivo-solicitud-requerimiento.mjs
 * ════════════════════════════════════════════════════════════════════════════
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function loadTs(rel) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs);
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const base = path.resolve(path.dirname(abs), id);
      const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`];
      for (const c of candidates) {
        if (fs.existsSync(c) && !fs.statSync(c).isDirectory()) {
          return loadTs(c);
        }
      }
    }
    if (id === 'expo-print' || id === 'expo-sharing') return {};
    if (id === 'react-native') return { Platform: { OS: 'web' } };
    return orig(id);
  };
  m._compile(out, abs);
  cache.set(abs, m.exports);
  return m.exports;
}

let ok = 0;
let fail = 0;
function assert(cond, msg) {
  if (cond) {
    ok++;
    console.log(`  ✅ ${msg}`);
  } else {
    fail++;
    console.error(`  ❌ FALLÓ: ${msg}`);
  }
}

const {
  limpiarBoilerplateNotaSolicitud,
  construirNotaJustificacionSolicitudCompra,
  construirNotaLineaSolicitudCompra,
  debeIncluirMotivoPorRenglon,
} = loadTs('src/lib/solicitudJustificacion.ts');

const {
  esSolicitudDeCompra,
  estaSolicitudConvertidaEnRequerimiento,
  esRequerimientoVisibleEnBandejaRequerimientos,
  marcarObservacionesComoSolicitud,
  marcarObservacionesComoConvertidaEnReq,
} = loadTs('src/lib/requerimientoFlujo.ts');

const { requerimientoHtml } = loadTs('src/lib/requerimiento.ts');
const { expedienteCompletoHtml } = loadTs('src/lib/requerimientoExpediente.ts');

console.log('\n── 1. Caso real REQ-0440: párrafo largo de justificación se conserva íntegro ──');
const parrafoReal =
  'Se solicita con urgencia la base enfriadora para la laptop de la caseta de balanza camionera (CDT),\n' +
  'debido a las altas temperaturas durante la jornada continua de pesaje de gandolas; el equipo se está ' +
  'recalentando y apagando en plena operación, deteniendo el despacho y pesaje.';

const notaUnItem = construirNotaJustificacionSolicitudCompra([
  {
    name: 'BASE ENFRIADORA PARA LAPTOP',
    medidas: 'base enfriadora para laptop. con ventiladores',
    reason: parrafoReal,
    proveedorSugerido: { nombre: 'TecnoGuaira C.A.', telefono: '0414-0001122', direccion: 'Maiquetía' },
  },
]);
assert(notaUnItem === parrafoReal, 'Con 1 renglón, `note` conserva exactamente el párrafo completo con sus saltos de línea');
assert(!notaUnItem.includes('SOLICITUD TÉCNICA CON'), '`note` NO se pisa con el texto automático de renglones');

const lineaUnItem = construirNotaLineaSolicitudCompra(
  {
    name: 'BASE ENFRIADORA PARA LAPTOP',
    medidas: 'base enfriadora para laptop. con ventiladores',
    reason: parrafoReal,
    proveedorSugerido: { nombre: 'TecnoGuaira C.A.', telefono: '0414-0001122' },
  },
  { incluirMotivoEnLinea: debeIncluirMotivoPorRenglon([{ name: 'BASE ENFRIADORA PARA LAPTOP', reason: parrafoReal }]) },
);
assert(
  lineaUnItem === 'base enfriadora para laptop. con ventiladores · Prov. sugerido: TecnoGuaira C.A. - 0414-0001122',
  'Con 1 renglón, la línea conserva medidas + prov. sugerido sin duplicar el párrafo entero',
);

console.log('\n── 2. Motivo vacío y múltiples renglones ──');
assert(
  construirNotaJustificacionSolicitudCompra([
    { name: 'FILTRO DE ACEITE', medidas: 'LF9009', reason: '   ' },
  ]) === null,
  'Si el motivo opcional se deja en blanco, `note` queda `null` (sin texto inventado)',
);

const itemsDistintos = [
  { name: 'CORREA ALTERNADOR', medidas: '8PK1420', reason: 'Correa rota en turno diurno' },
  { name: 'TENSOR DE CORREA', medidas: 'OEM 6CT', reason: 'Rodamiento del tensor trancado' },
];
assert(debeIncluirMotivoPorRenglon(itemsDistintos) === true, 'Con varios renglones y motivos distintos se marca motivo por renglón');
const notaMultiDistinta = construirNotaJustificacionSolicitudCompra(itemsDistintos);
assert(
  notaMultiDistinta === '• CORREA ALTERNADOR: Correa rota en turno diurno\n• TENSOR DE CORREA: Rodamiento del tensor trancado',
  'Con varios renglones de motivos distintos, `note` consolida todos los motivos identificando cada producto',
);
const lineaMulti0 = construirNotaLineaSolicitudCompra(itemsDistintos[0], { incluirMotivoEnLinea: true });
assert(
  lineaMulti0.includes('8PK1420') && lineaMulti0.includes('Motivo: Correa rota en turno diurno'),
  'En solicitud múltiple con motivos distintos, cada renglón conserva también su propio motivo',
);

const itemsMismoMotivo = [
  { name: 'SELLO HIDRÁULICO A', medidas: '50x60x8', reason: 'Fuga severa en cilindro de levante' },
  { name: 'SELLO HIDRÁULICO B', medidas: '60x70x8', reason: 'Fuga severa en cilindro de levante' },
];
assert(debeIncluirMotivoPorRenglon(itemsMismoMotivo) === false, 'Si todos los renglones tienen el mismo motivo, no se repite en cada línea');
assert(
  construirNotaJustificacionSolicitudCompra(itemsMismoMotivo) === 'Fuga severa en cilindro de levante',
  'Si todos los renglones comparten el mismo motivo, `note` lo guarda una sola vez limpio',
);

console.log('\n── 3. Limpieza de boilerplate antiguo sin tocar notas humanas ──');
assert(
  limpiarBoilerplateNotaSolicitud('EQUIPOS: CDT - CASETA DE BALANZA CAMIONERA · SOLICITUD TÉCNICA CON 1 RENGLÓN(ES)') === '',
  'Limpia el boilerplate exacto de REQ-0440 que antes pisaba la justificación',
);
assert(
  limpiarBoilerplateNotaSolicitud(
    'EQUIPOS: PAYLOADER ZL50GN · SOLICITUD TÉCNICA CON 3 RENGLÓN(ES) · PROVEEDORES SUGERIDOS: Repuestos El Tren',
  ) === '',
  'Limpia el boilerplate antiguo también cuando traía proveedores sugeridos concatenados',
);
assert(
  limpiarBoilerplateNotaSolicitud(
    'Falla eléctrica en tablero.\n[PROVEEDOR SUGERIDO: Nombre: Electro Auto | Tel: 0412-1112233 | Dirección: Centro]',
  ) === 'Falla eléctrica en tablero.',
  'Quita etiquetas internas `[PROVEEDOR SUGERIDO: ...]` dejando intacta la justificación humana',
);
const textoHumanoConPalabraEquipos = 'Equipos: necesitamos cubrir las dos laptops de pesaje porque trabajan 24 horas.';
assert(
  limpiarBoilerplateNotaSolicitud(textoHumanoConPalabraEquipos) === textoHumanoConPalabraEquipos,
  'Jamás borra un texto real escrito por el usuario aunque empiece con la palabra "Equipos:"',
);

console.log('\n── 4. Compatibilidad con flujo Solicitud → Requerimiento (`esSolicitudDeCompra`) ──');
const reqSolicitudNueva = {
  id: 'req-test-1',
  code: 'REQ-0999',
  title: 'Pedido técnico: BASE ENFRIADORA PARA LAPTOP para CDT',
  note: parrafoReal,
  status: 'pendiente',
  supplier_id: null,
  observaciones: marcarObservacionesComoSolicitud('Solicitud creada desde el portal técnico de taller para CDT.'),
  items: [{ name: 'BASE ENFRIADORA PARA LAPTOP', qty: 1, unit: 'UND', est_price: 0, currency: 'USD' }],
};
assert(
  esSolicitudDeCompra(reqSolicitudNueva) === true &&
    estaSolicitudConvertidaEnRequerimiento(reqSolicitudNueva) === false &&
    esRequerimientoVisibleEnBandejaRequerimientos(reqSolicitudNueva) === false,
  'Solicitud con párrafo real en `note` entra únicamente a 📥 Solicitudes mientras no se convierta',
);

const reqConvertido = {
  ...reqSolicitudNueva,
  observaciones: marcarObservacionesComoConvertidaEnReq(reqSolicitudNueva.observaciones),
  decision_note: '[CONVERTIDO_EN_REQ] Solicitud convertida en Requerimiento oficial.',
};
assert(
  estaSolicitudConvertidaEnRequerimiento(reqConvertido) === true &&
    esRequerimientoVisibleEnBandejaRequerimientos(reqConvertido) === true,
  'Al oficializarla, pasa a 📝 Requerimiento conservando intacto su `note`',
);
assert(reqConvertido.note === parrafoReal, 'El párrafo de justificación permanece idéntico tras convertir a Requerimiento');

console.log('\n── 4b. Generación real de HTML PDF (Requerimiento y Expediente) y escape XSS ──');
const htmlReqReal = requerimientoHtml({
  code: 'REQ-0999',
  fecha: '01/12/2026',
  title: 'Pedido técnico: BASE ENFRIADORA PARA LAPTOP',
  note: `${parrafoReal} <script>alert(1)</script>`,
  statusLabel: 'Pendiente',
  rate: 50,
  items: [{ name: 'BASE ENFRIADORA PARA LAPTOP', unit: 'UND', qty: 1, est_price: 25, currency: 'USD' }],
});
assert(
  htmlReqReal.includes('Motivo / Justificación:') &&
    htmlReqReal.includes('caseta de balanza camionera') &&
    htmlReqReal.includes('&lt;script&gt;alert(1)&lt;/script&gt;') &&
    !htmlReqReal.includes('<script>alert(1)</script>'),
  'PDF de Requerimiento imprime el párrafo completo y escapa caracteres peligrosos (`<script>`)',
);

const htmlReqViejo = requerimientoHtml({
  code: 'REQ-0440',
  fecha: '01/12/2026',
  title: 'Pedido técnico: BASE ENFRIADORA PARA LAPTOP',
  note: 'EQUIPOS: CDT - CASETA DE BALANZA CAMIONERA · SOLICITUD TÉCNICA CON 1 RENGLÓN(ES)',
  statusLabel: 'Pendiente',
  rate: 50,
  items: [{ name: 'BASE ENFRIADORA PARA LAPTOP', unit: 'UND', qty: 1, est_price: 25, currency: 'USD' }],
});
assert(
  !htmlReqViejo.includes('SOLICITUD TÉCNICA CON 1 RENGLÓN(ES)'),
  'PDF de Requerimiento omite automáticamente el boilerplate antiguo sin valor humano',
);

const htmlExpReal = expedienteCompletoHtml({
  req: { ...reqConvertido, note: `${parrafoReal} <img src=x onerror=alert(1)>` },
  factura: null,
  despacho: { estado: 'disponible' },
  maquinariaLabel: 'CDT - CASETA DE BALANZA CAMIONERA · Placa: S/P',
});
assert(
  htmlExpReal.includes('Motivo / Justificación de la Compra:') &&
    htmlExpReal.includes('caseta de balanza camionera') &&
    htmlExpReal.includes('&lt;img src=x onerror=alert(1)&gt;') &&
    !htmlExpReal.includes('<img src=x onerror=alert(1)>'),
  'PDF de Expediente Completo imprime el Motivo / Justificación en Datos del Requerimiento con escape seguro',
);

console.log('\n── 5. Cableado real en pantallas y reportes PDF ──');
const srcPedir = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudMaterialScreen.tsx'), 'utf8');
const srcSolTab = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudesCompraTab.tsx'), 'utf8');
const srcReqTab = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
const srcReqPdf = fs.readFileSync(path.join(ROOT, 'src/lib/requerimiento.ts'), 'utf8');
const srcExpPdf = fs.readFileSync(path.join(ROOT, 'src/lib/requerimientoExpediente.ts'), 'utf8');

assert(
  !srcPedir.includes('SOLICITUD TÉCNICA CON ${compraItems.length} RENGLÓN(ES)'),
  'SolicitudMaterialScreen ya NO sobrescribe `note` con `SOLICITUD TÉCNICA CON N RENGLÓN(ES)`',
);
assert(
  srcPedir.includes('construirNotaJustificacionSolicitudCompra(compraItems)'),
  'SolicitudMaterialScreen usa `construirNotaJustificacionSolicitudCompra(compraItems)` al enviar el carrito',
);
assert(
  (srcPedir.match(/marcarObservacionesComoSolicitud\(/g) || []).length >= 2,
  'Ambos caminos de creación (`enviarSolicitudCompra` y `enviarSolicitudCompleta`) marcan `[ORIGEN:SOLICITUD]` en observaciones',
);
assert(
  /value=\{compraMotivo\}[\s\S]{0,320}multiline/.test(srcPedir),
  'El campo `Motivo / Justificación de la compra` en `SolicitudMaterialScreen` es `multiline` para escribir párrafos cómodamente',
);
assert(
  srcSolTab.includes('limpiarBoilerplateNotaSolicitud') && srcSolTab.includes('Motivo / Justificación'),
  'SolicitudesCompraTab muestra el `Motivo / Justificación` en la tarjeta y limpia boilerplate viejo al convertir/editar',
);
assert(
  srcReqTab.includes('limpiarBoilerplateNotaSolicitud') && srcReqTab.includes('Motivo / Justificación'),
  'RequerimientoTab muestra el `Motivo / Justificación` en la tarjeta del requerimiento y limpia boilerplate viejo al editar',
);
assert(
  srcReqPdf.includes('limpiarBoilerplateNotaSolicitud') && srcExpPdf.includes('limpiarBoilerplateNotaSolicitud'),
  'Los PDFs (`requerimiento.ts` y `requerimientoExpediente.ts`) imprimen la justificación real y omiten el boilerplate antiguo',
);

console.log(`\n══════════════════════════════════════════════════════════════`);
console.log(`Resultado: ${ok} pruebas OK, ${fail} fallidas`);
console.log(`══════════════════════════════════════════════════════════════\n`);
if (fail > 0) process.exit(1);
