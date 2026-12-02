// ============================================================================
// Pruebas automatizadas: Facturas de Servicios y sincronización con Por Pagar
// Se ejecuta con: node scripts/test-servicios-facturas-sincronizadas.mjs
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
  extraerFacturasPropiasDeServicio,
  extraerFacturasPropiasDeCuenta,
  extraerFormatosDeTextoNota,
  extraerBloquesRawFormatosAdjuntos,
  construirIndiceFacturasServicios,
  contarServiciosPorFactura,
} = loadTsModule('src/lib/serviciosFacturas.ts');

const {
  cuentaTieneFacturaSubida,
  cantidadFacturasSubidas,
  contarCuentasPorFactura,
  filtrarCuentasPorFactura,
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

console.log('\n🧪 1. Extracción directa de facturas en Servicios, Aires y Cuentas por Pagar');
{
  const srvDirecto = {
    id: 'srv-1',
    code: 'SRV-0001',
    factura_url: 'https://cdn.test/machinery/servicios/s1/foto.jpg',
    factura_type: 'image',
    factura_name: 'foto-factura.jpg',
    numero_factura: 'F-101',
    items: [],
    note: null,
  };
  const docs1 = extraerFacturasPropiasDeServicio(srvDirecto);
  check('Detecta factura_url directa en ServicioRecord', docs1.length === 1 && docs1[0].kind === 'image' && docs1[0].origen === 'servicio');

  const notaConFmt = 'PAGAR TODO A BCV\n[[FORMATOS_ADJUNTOS:[{"id":"1","url":"https://cdn.test/aires/pres.pdf","kind":"pdf","name":"FactAire.pdf"}]:FIN_FORMATOS]]';
  const srvAire = {
    id: 'srv-2',
    code: 'SRV-0080',
    factura_url: null,
    items: [
      {
        categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO',
        ac_presupuestos: [{ id: '1', url: 'https://cdn.test/aires/pres.pdf', kind: 'pdf', name: 'FactAire.pdf' }],
      },
    ],
    note: notaConFmt,
  };
  const docsAire = extraerFacturasPropiasDeServicio(srvAire);
  check('Deduplica adjunto AC presente tanto en ac_presupuestos como en FORMATOS_ADJUNTOS', docsAire.length === 1 && docsAire[0].kind === 'pdf');
  check('extraerFormatosDeTextoNota lee bloques FORMATOS_ADJUNTOS', extraerFormatosDeTextoNota(notaConFmt).length === 1);
  check('extraerBloquesRawFormatosAdjuntos conserva bloque raw al editar nota', extraerBloquesRawFormatosAdjuntos(notaConFmt).length === 1);

  const ctaSoloRecibo = {
    id: 'cta-rec',
    documento: 'SRV-0099',
    factura_url: null,
    nota: '[RECIBO_PAGO: Ref: 9988 | Url: https://cdn.test/pagos/comprobante.jpg]',
  };
  check('NUNCA confunde [RECIBO_PAGO] con factura de proveedor', extraerFacturasPropiasDeCuenta(ctaSoloRecibo).length === 0);

  const ctaConFactTag = {
    id: 'cta-fac',
    documento: 'SRV-0098',
    factura_url: null,
    nota: '[FACTURA_CUENTA: Nro: F-88 | Empresa: TALLER | Fecha: 2026-11-28 | Url: https://cdn.test/facturas/f88.pdf | Tipo: pdf | Nombre: f88.pdf]',
  };
  const docsCta = extraerFacturasPropiasDeCuenta(ctaConFactTag);
  check('Detecta [FACTURA_CUENTA] en nota de Cuenta por Pagar', docsCta.length === 1 && docsCta[0].kind === 'pdf' && docsCta[0].numeroFactura === 'F-88');
}

console.log('\n🧪 2. Índice bidireccional Servicios <-> Por Pagar y emparejamiento 1-a-1 de gemelos históricos');
{
  const servicios = [
    // Caso A: Servicio con factura propia y cuenta CXP vinculada sin factura_url en cuentas
    {
      id: 'srv-directo',
      code: 'SRV-0010',
      supplier_id: 'sup-mec',
      service_date: '2026-11-15',
      total: 150,
      factura_url: 'https://cdn.test/srv10.jpg',
      factura_type: 'image',
      factura_name: 'srv10.jpg',
      items: [{ categoria: 'MANTENIMIENTO DE MAQUINARIA', machine_label: 'EXCAVADORA · PLACA: A11BB2C', qty: 1, price: 150 }],
      note: null,
    },
    // Caso B: Servicio sin factura propia, pero le subieron la factura en Por Pagar
    {
      id: 'srv-desde-cxp',
      code: 'SRV-0073',
      supplier_id: 'sup-aires',
      service_date: '2026-11-12',
      total: 255.2,
      factura_url: null,
      items: [{ categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO', machine_label: '❄️ AA-COCINACABAÑA · BASE GENERAL', qty: 1, price: 255.2 }],
      note: '[CONDICIONES_PAGO: CONTADO]\n[IVA_CUENTA: 16]',
    },
    // Caso C: Mantenimiento AC registrado sin factura (SRV-0058) + gemelo huérfano subido en Servicios por Almacén (SRV-0069)
    {
      id: 'srv-0058',
      code: 'SRV-0058',
      supplier_id: 'sup-aires',
      service_date: '2026-11-08',
      total: 316.68,
      factura_url: null,
      items: [
        {
          categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO',
          machine_label: '❄️ AA-CISTERNA16 [PLACA: A73CW7J]',
          placa: 'A73CW7J',
          ac_detalle_libre: 'CAMBIO DE EVAPORADOR UNIVERSAL',
          qty: 1,
          price: 316.68,
        },
      ],
      note: 'PAGAR A BCV',
    },
    {
      id: 'srv-0069',
      code: 'SRV-0069',
      supplier_id: 'sup-aires',
      service_date: '2026-11-08',
      total: 316,
      factura_url: 'https://cdn.test/srv69-cisterna.jpg',
      factura_type: 'image',
      factura_name: 'cisterna-a73cw7j.jpg',
      items: [
        {
          categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO',
          tipo: 'SUMINISTRO DE EVAPORADOR DE CISTERNA PLACA A73CW7J',
          qty: 1,
          price: 316,
        },
      ],
      note: null,
    },
    // Caso D: Dos servicios de Cocina distintos (COCINA sede vs COCINACABAÑA) NO deben confundirse entre sí
    {
      id: 'srv-0029-cocina',
      code: 'SRV-0029',
      supplier_id: 'sup-aires',
      service_date: '2026-10-30',
      total: 69.6,
      factura_url: null,
      items: [
        {
          categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO',
          machine_label: '❄️ AA-COCINA · SEDE PRINCIPAL',
          ac_checklist: ['Lavado de serpentín y manguera'],
          qty: 1,
          price: 69.6,
        },
      ],
      note: null,
    },
    {
      id: 'srv-0041-manguera',
      code: 'SRV-0041',
      supplier_id: 'sup-aires',
      service_date: '2026-10-31',
      total: 68,
      factura_url: 'https://cdn.test/srv41-cont-manguera.jpg',
      factura_type: 'image',
      factura_name: 'cont-manguera.jpg',
      items: [
        {
          categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO',
          tipo: 'MANTENIMIENTO CONTENEDOR DE MANGUERA',
          qty: 1,
          price: 68,
        },
      ],
      note: null,
    },
    // Caso E: Servicio realmente sin factura subida en ningún lado (SRV-0077)
    {
      id: 'srv-0077',
      code: 'SRV-0077',
      supplier_id: 'sup-aires',
      service_date: '2026-11-26',
      total: 574.2,
      factura_url: null,
      items: [{ categoria: 'MANTENIMIENTO DE AIRE ACONDICIONADO', machine_label: '❄️ AA-ROQUERO15 [PLACA: SIN PLACA]', qty: 1, price: 574.2 }],
      note: null,
    },
    // Caso F: Gemelo para una Cuenta por Pagar libre (sin código SRV en documento) con serial largo XUG0050GNRKL10889 -> 0889
    {
      id: 'srv-0048',
      code: 'SRV-0048',
      supplier_id: 'sup-hidro',
      service_date: '2026-11-05',
      total: 36.48,
      factura_url: 'https://cdn.test/srv48-0889.jpg',
      factura_type: 'image',
      factura_name: 'manguera-0889.jpg',
      items: [{ categoria: 'MANGUERAS', tipo: 'FABRICACION MANGUERA PAYLOADER 0889', qty: 1, price: 36.48 }],
      note: null,
    },
  ];

  const cuentas = [
    {
      id: 'cta-10',
      tipo: 'por_pagar',
      servicio_id: 'srv-directo',
      supplier_id: 'sup-mec',
      documento: 'SRV-0010',
      concepto: 'SRV-0010 · EXCAVADORA',
      monto: 150,
      fecha_emision: '2026-11-15',
      estado: 'pendiente',
      factura_url: null,
      nota: null,
    },
    {
      id: 'cta-73',
      tipo: 'por_pagar',
      servicio_id: 'srv-desde-cxp',
      supplier_id: 'sup-aires',
      documento: 'SRV-0073',
      concepto: 'SRV-0073 · AA-COCINACABAÑA',
      monto: 255.2,
      fecha_emision: '2026-11-12',
      estado: 'pendiente',
      factura_url: 'https://cdn.test/cxp-73.pdf',
      nota: '[FACTURA_CUENTA: Nro: F-730 | Url: https://cdn.test/cxp-73.pdf | Tipo: pdf | Nombre: Fact73.pdf]',
    },
    {
      id: 'cta-58',
      tipo: 'por_pagar',
      servicio_id: null,
      supplier_id: 'sup-aires',
      documento: 'SRV-0058',
      concepto: 'SRV-0058 · AA-CISTERNA16 [PLACA: A73CW7J]',
      monto: 316.68,
      fecha_emision: '2026-11-08',
      estado: 'pendiente',
      factura_url: null,
      nota: null,
    },
    {
      id: 'cta-77',
      tipo: 'por_pagar',
      servicio_id: 'srv-0077',
      supplier_id: 'sup-aires',
      documento: 'SRV-0077',
      concepto: 'SRV-0077 · AA-ROQUERO15',
      monto: 574.2,
      fecha_emision: '2026-11-26',
      estado: 'pendiente',
      factura_url: null,
      nota: null,
    },
    {
      id: 'cta-libre-0889',
      tipo: 'por_pagar',
      servicio_id: null,
      supplier_id: 'sup-hidro',
      documento: '0b062d8c',
      concepto: 'MANGUERA PAYLOADER SERIAL XUG0050GNRKL10889',
      monto: 36.59,
      fecha_emision: '2026-11-05',
      estado: 'pendiente',
      factura_url: null,
      nota: null,
    },
  ];

  const idx = construirIndiceFacturasServicios(servicios, cuentas);

  check(
    'Cuenta CXP sin factura_url hereda automáticamente la factura subida en su Servicio (SRV-0010)',
    (idx.porCuentaId.get('cta-10')?.length ?? 0) === 1 && idx.porCuentaId.get('cta-10')[0].url === 'https://cdn.test/srv10.jpg',
  );
  check(
    'Servicio sin factura_url muestra automáticamente la factura subida en su Cuenta de Por Pagar (SRV-0073)',
    (idx.porServicioId.get('srv-desde-cxp')?.length ?? 0) === 1 &&
      idx.porServicioId.get('srv-desde-cxp')[0].url === 'https://cdn.test/cxp-73.pdf',
  );
  check(
    'Empareja 1-a-1 SRV-0058 (sin archivo) con su factura gemela subida en SRV-0069 por placa A73CW7J',
    idx.porServicioId.get('srv-0058')?.[0]?.origen === 'servicio_hermano' &&
      idx.porServicioId.get('srv-0058')?.[0]?.origenCodigo === 'SRV-0069',
  );
  check(
    'La Cuenta por Pagar de SRV-0058 también recibe la factura gemela de SRV-0069',
    idx.porCuentaId.get('cta-58')?.[0]?.url === 'https://cdn.test/srv69-cisterna.jpg',
  );
  check(
    'NO confunde "manguera" del checklist de AA-COCINA (SRV-0029) con CONTENEDOR DE MANGUERA (SRV-0041)',
    (idx.porServicioId.get('srv-0029-cocina')?.length ?? 0) === 0,
  );
  check(
    'SRV-0077 sin factura en ningún lado permanece honestamente como Sin factura',
    (idx.porServicioId.get('srv-0077')?.length ?? 0) === 0 && (idx.porCuentaId.get('cta-77')?.length ?? 0) === 0,
  );
  check(
    'Cuenta libre en Por Pagar con serial largo XUG0050GNRKL10889 enlaza con su factura SRV-0048 (0889)',
    idx.porCuentaId.get('cta-libre-0889')?.[0]?.origenCodigo === 'SRV-0048',
  );

  // Integración con cuentasFactura.ts
  const ctasEnriquecidas = cuentas.map((c) => ({
    ...c,
    facturasSubidasCount: cantidadFacturasSubidas(c, null, idx.porCuentaId.get(c.id)),
    tieneFacturaSubida: cuentaTieneFacturaSubida(c, null, idx.porCuentaId.get(c.id)),
  }));
  const resumenCtas = contarCuentasPorFactura(ctasEnriquecidas);
  check(
    'cuentasFactura cuenta 4 cuentas Con factura (cta-10, cta-73, cta-58, cta-libre-0889) y 1 Sin factura (cta-77)',
    resumenCtas.conFactura === 4 && resumenCtas.sinFactura === 1,
    JSON.stringify(resumenCtas),
  );
  check(
    'filtrarCuentasPorFactura("sin_factura") deja únicamente cta-77',
    filtrarCuentasPorFactura(ctasEnriquecidas, 'sin_factura').map((x) => x.id).join(',') === 'cta-77',
  );

  const conteoSrv = contarServiciosPorFactura(servicios, idx.porServicioId);
  check(
    'contarServiciosPorFactura cuenta 6 servicios Con factura y 2 Sin factura',
    conteoSrv.conFactura === 6 && conteoSrv.sinFactura === 2,
    JSON.stringify(conteoSrv),
  );
}

console.log('\n🧪 3. Verificación estática de cableado en ServiciosTab, CuentasScreen y ComprasListaTable');
{
  const srvSrc = fs.readFileSync(path.resolve(root, 'src/screens/ServiciosTab.tsx'), 'utf8');
  const ctaSrc = fs.readFileSync(path.resolve(root, 'src/screens/CuentasScreen.tsx'), 'utf8');
  const tblSrc = fs.readFileSync(path.resolve(root, 'src/components/compras/ComprasListaTable.tsx'), 'utf8');

  check('ServiciosTab usa construirIndiceFacturasServicios', srvSrc.includes('construirIndiceFacturasServicios(servicios, cuentas)'));
  check('ServiciosTab ofrece filtro Con factura / Sin factura con flexWrap', srvSrc.includes('filtroFacturaSrv') && srvSrc.includes("flexWrap: 'wrap'"));
  check('ServiciosTab ofrece Cámara y Galería/PDF en subida rápida', srvSrc.includes("subirArchivoFacturaRapida('camara')") && srvSrc.includes("subirArchivoFacturaRapida('archivo')"));
  check('ServiciosTab evita duplicar IVA 16% al editar mantenimientos de Aires', srvSrc.includes('esAcIvaYaIncluido'));
  check('CuentasScreen sincroniza facturas guardadas en Por Pagar hacia public.servicios', ctaSrc.includes("from('servicios')") && ctaSrc.includes('refetchServicios()'));
  check('ComprasListaTable muestra monedaBadge también en vista de teléfono', tblSrc.includes('item.monedaBadge'));
}

console.log(`\nResultado final: ${passed} pruebas pasaron, ${failed} fallaron.`);
if (failed > 0) process.exit(1);
