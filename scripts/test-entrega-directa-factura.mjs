// ============================================================================
// Pruebas automatizadas: Carga de Factura en Entrega Directa y sincronización CXP
// Se ejecuta con: node scripts/test-entrega-directa-factura.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = process.cwd();
const moduleCache = new Map();

function loadTsModule(relPath) {
  const abs = path.resolve(root, relPath);
  if (moduleCache.has(abs)) return moduleCache.get(abs).exports;
  const code = fs.readFileSync(abs, 'utf8');
  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  moduleCache.set(abs, mod);
  const localRequire = (spec) => {
    if (spec === 'react-native') return { Platform: { OS: 'web' }, Alert: { alert: () => {} } };
    if (spec === 'expo-print') return { printAsync: async () => {} };
    if (spec === 'expo-sharing') return { isAvailableAsync: async () => false, shareAsync: async () => {} };
    if (spec.startsWith('.')) {
      const base = path.resolve(path.dirname(abs), spec);
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return loadTsModule(path.relative(root, cand));
        }
      }
    }
    return require(spec);
  };
  const ctx = vm.createContext({
    exports: mod.exports,
    module: mod,
    require: localRequire,
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Map,
    Set,
    JSON,
    encodeURIComponent,
    decodeURIComponent,
  });
  vm.runInContext(transpiled, ctx, { filename: abs });
  return mod.exports;
}

const {
  esEntregaDirecta,
  extraerEntregaDirecta,
  inyectarEntregaDirectaEnObservaciones,
} = loadTsModule('src/lib/requerimientoFlujo.ts');

const {
  extraerFactura,
  inyectarFacturaEnObservaciones,
  limpiarObservacionesUsuario,
  expedienteCompletoHtml,
  esUrlSoporteFiscalOPago,
} = loadTsModule('src/lib/requerimientoExpediente.ts');

const {
  inyectarFacturaEnCuentaNota,
  extraerFacturaCuenta,
} = loadTsModule('src/lib/cuentasPago.ts');

const {
  cuentaTieneFacturaSubida,
  cantidadFacturasSubidas,
} = loadTsModule('src/lib/cuentasFactura.ts');

let passed = 0;
let failed = 0;
function check(desc, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ✅ ${desc}`);
  } else {
    failed++;
    console.error(`  ❌ ${desc}${detail ? ` — ${detail}` : ''}`);
  }
}

console.log('\n🧪 1. Coexistencia limpia de [ENTREGA_DIRECTA] (soporte de entrega) y [FACTURA PROVEEDOR] (factura fiscal)');
{
  const obsInicial = '[ORIGEN:SOLICITUD] [CONVERTIDO_EN_REQ] Se requiere urgente para retroexcavadora 420F2';
  const obsConEd = inyectarEntregaDirectaEnObservaciones(obsInicial, {
    receptor: 'OSMAR ZAMBRANO',
    maquinaria: 'RETROEXCAVADORA CAT 420F2 · SERIAL CAT0420FTHWC06040',
    entregadoPor: 'ABRAHAM ALONZO',
    fecha: '2026-12-02T14:30:00.000Z',
    nota: 'Instalado en taller de inmediato',
    soporteUrl: 'https://cdn.test/entregas/foto-osmar.jpg',
    soporteArchivos: [
      { url: 'https://cdn.test/entregas/foto-osmar.jpg', tipo: 'image', nombre: 'Foto Entrega #1.jpg' },
      { url: 'https://cdn.test/entregas/acta-firmada.pdf', tipo: 'pdf', nombre: 'Acta Firmada.pdf' },
    ],
  });

  const dataFac = {
    numero: 'FACT-009912',
    empresa: 'LA QUINTA MILIMETRICA 2013, C.A',
    fecha: '2026-12-02',
    url: 'https://cdn.test/facturas/req-0279/factura1.jpg',
    tipo: 'image',
    nombre: 'Foto Factura #1.jpg',
    archivos: [
      { url: 'https://cdn.test/facturas/req-0279/factura1.jpg', tipo: 'image', nombre: 'Foto Factura #1.jpg' },
      { url: 'https://cdn.test/facturas/req-0279/factura2.pdf', tipo: 'pdf', nombre: 'Factura2.pdf' },
    ],
    nota: null,
    subidaPor: 'ABRAHAM ALONZO',
    subidaAt: '2026-12-02T14:30:00.000Z',
  };

  const obsFinal = inyectarFacturaEnObservaciones(obsConEd, dataFac);
  const reqCerrado = {
    id: 'req-0279',
    code: 'REQ-0279',
    title: 'PEDIDO TÉCNICO: RELE AUTOMOTRIZ DE ALTA POTENCIA 80/100A 24V-C',
    status: 'recibido',
    received_at: '2026-12-02T14:30:00.000Z',
    items: [{ name: 'RELE AUTOMOTRIZ 24V', qty: 6, unit: 'UND', est_price: 5.93, price_usd: 5.93, currency: 'USD', received: true }],
    observaciones: obsFinal,
  };

  check('esEntregaDirecta detecta correctamente el requerimiento cerrado', esEntregaDirecta(reqCerrado) === true);

  const edExtraida = extraerEntregaDirecta(reqCerrado);
  check(
    'extraerEntregaDirecta conserva receptor, maquinaria y múltiples archivos de entrega',
    edExtraida?.receptor === 'OSMAR ZAMBRANO' &&
      edExtraida?.soporteArchivos?.length === 2 &&
      edExtraida?.soporteArchivos?.[1]?.tipo === 'pdf',
  );

  const facExtraida = extraerFactura(reqCerrado);
  check(
    'extraerFactura recupera N° FACT-009912 y los 2 archivos de factura sin mezclarlos con la foto de entrega',
    facExtraida?.numero === 'FACT-009912' &&
      facExtraida?.empresa === 'LA QUINTA MILIMETRICA 2013, C.A' &&
      facExtraida?.archivos?.length === 2 &&
      !facExtraida.archivos.some((a) => a.url.includes('foto-osmar')),
  );

  check(
    'Foto de entrega directa NO es clasificada como factura fiscal y la factura SÍ es protegida como soporte fiscal',
    esUrlSoporteFiscalOPago(reqCerrado, 'https://cdn.test/facturas/req-0279/factura1.jpg') === true &&
      esUrlSoporteFiscalOPago(reqCerrado, 'https://cdn.test/entregas/foto-osmar.jpg') === false,
  );

  const textoHumano = limpiarObservacionesUsuario(obsFinal);
  check(
    'limpiarObservacionesUsuario elimina [ENTREGA_DIRECTA] y [FACTURA PROVEEDOR] dejando solo la nota original',
    textoHumano === 'Se requiere urgente para retroexcavadora 420F2',
    `Obtuvo: "${textoHumano}"`,
  );

  // Sincronización con Cuentas por Pagar
  const ctaPorPagar = {
    id: 'cta-0279',
    tipo: 'por_pagar',
    inventory_requirement_id: 'req-0279',
    documento: 'FACT-009912',
    factura_url: dataFac.url,
    nota: inyectarFacturaEnCuentaNota('Cuenta generada de REQ-0279', dataFac),
  };
  const facCta = extraerFacturaCuenta(ctaPorPagar);
  check(
    'La cuenta vinculada en Por Pagar recibe los 2 archivos y marca tieneFacturaSubida = true',
    facCta?.archivos?.length === 2 &&
      cuentaTieneFacturaSubida(ctaPorPagar, reqCerrado) === true &&
      cantidadFacturasSubidas(ctaPorPagar, reqCerrado) === 2,
  );

  // Expediente Completo PDF
  const htmlPdf = expedienteCompletoHtml({
    req: reqCerrado,
    factura: facExtraida,
    despacho: { estado: 'disponible' },
    proveedorNombre: 'LA QUINTA MILIMETRICA 2013, C.A',
    maquinariaLabel: 'RETROEXCAVADORA CAT 420F2 · SERIAL: CAT0420FTHWC06040',
  });
  check(
    'Expediente Completo PDF muestra la Factura N° FACT-009912 y la sección 6 como ENTREGA DIRECTA (no como estante de almacén)',
    htmlPdf.includes('FACT-009912') &&
      htmlPdf.includes('6. ENTREGA DIRECTA / CONSUMO EN CAMPO') &&
      htmlPdf.includes('OSMAR ZAMBRANO') &&
      !htmlPdf.includes('Físicamente disponible en el estante de almacén'),
  );
}

console.log('\n🧪 2. Caso sin factura al entregar -> subida posterior sin perder datos de Entrega Directa');
{
  const obsSoloEntrega = inyectarEntregaDirectaEnObservaciones('Pedido urgente', {
    receptor: 'CARLOS PEREZ',
    maquinaria: 'PAYLOADER · PLACA: A12BC3D',
    entregadoPor: 'ALMACEN',
    fecha: '2026-12-01T10:00:00.000Z',
    soporteUrl: 'https://cdn.test/entregas/carlos.jpg',
  });
  check('Sin factura adjunta en Entrega Directa, extraerFactura devuelve null (no usa foto de entrega como factura)', extraerFactura({ observaciones: obsSoloEntrega }) === null);

  const obsDespuesDeSubirFac = inyectarFacturaEnObservaciones(obsSoloEntrega, {
    numero: 'F-5501',
    empresa: 'REPUESTOS VARGAS',
    fecha: '2026-12-02',
    url: 'https://cdn.test/facturas/f5501.pdf',
    tipo: 'pdf',
    nombre: 'f5501.pdf',
    archivos: [{ url: 'https://cdn.test/facturas/f5501.pdf', tipo: 'pdf', nombre: 'f5501.pdf' }],
  });
  check(
    'Al subir la factura días después, conserva intacta la Entrega Directa y agrega la factura',
    esEntregaDirecta({ observaciones: obsDespuesDeSubirFac }) === true &&
      extraerEntregaDirecta({ observaciones: obsDespuesDeSubirFac })?.receptor === 'CARLOS PEREZ' &&
      extraerFactura({ observaciones: obsDespuesDeSubirFac })?.numero === 'F-5501',
  );
}

console.log('\n🧪 3. Verificación estática de controles de cámara, galería y sincronización en RequerimientoTab');
{
  const reqTabSrc = fs.readFileSync(path.resolve(root, 'src/screens/RequerimientoTab.tsx'), 'utf8');
  const modalSrc = fs.readFileSync(path.resolve(root, 'src/components/EditarSoporteReqModal.tsx'), 'utf8');

  check(
    'Modal de Entrega Directa incluye Cámara y Galería/PDF para la Factura',
    reqTabSrc.includes("subirFacturaEntregaDirecta('camara')") &&
      reqTabSrc.includes("subirFacturaEntregaDirecta('archivo')"),
  );
  check(
    'confirmarEntregaDirecta inyecta [FACTURA PROVEEDOR] y sincroniza con public.cuentas (Por Pagar)',
    reqTabSrc.includes('inyectarFacturaEnObservaciones(obsConTag, dataFacEd)') &&
      reqTabSrc.includes('inyectarFacturaEnCuentaNota(notaCxp, dataFacEd)'),
  );
  check(
    'Tarjeta del requerimiento ofrece botón directo "🧾 Subir Factura" y "✏️ Editar Entrega Directa"',
    reqTabSrc.includes('🧾 Subir Factura') && reqTabSrc.includes('✏️ Editar Entrega Directa'),
  );
  check(
    'EditarSoporteReqModal valida que no se guarde vacío cuando se abre para subir factura por primera vez',
    modalSrc.includes('teniaDatosPrevios') && modalSrc.includes('🧾 Subir factura'),
  );
}

console.log(`\nResultado final: ${passed} pruebas pasaron, ${failed} fallaron.`);
if (failed > 0) process.exit(1);
