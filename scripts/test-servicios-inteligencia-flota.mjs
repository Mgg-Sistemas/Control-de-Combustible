/*
 * ════════════════════════════════════════════════════════════════════════════
 * 🧪 TEST INTEGRAL: SERVICIOS Y MANO DE OBRA + POR PAGAR POR MÁQUINA +
 *    INTELIGENCIA DE FLOTA Y COMPARATIVO DE MARCAS (01-dic-2026)
 *
 * Verifica con casos reales de producción (Payloader XCMG 0889, 1422, Lovol,
 * facturero de Emilio, vehículos/motos y obras):
 *  1. Etiquetas canónicas SIEMPRE muestran PLACA (`Placa: ...` o `SIN PLACA`).
 *  2. Normalización de marcas ("XCMG ZL50GN" -> "XCMG", "CAT" -> "CATERPILLAR")
 *     y familias ("PAYLODER" -> "PAYLOADER").
 *  3. Detección histórica automática en cuentas libres de Emilio (0889, 1422,
 *     seriales completos, placas y desglose proporcional con IVA 16%).
 *  4. Vínculo idempotente `cuentaEsDeServicio` (por `servicio_id` o `SRV-####`
 *     con frontera de palabra: SRV-001 no confunde a SRV-0010).
 *  5. CERO DOBLE CONTEO cuando un SRV o REQ genera su Cuenta por Pagar, y las
 *     cuentas anuladas o requerimientos rechazados no suman $0.01.
 *  6. Conteo exacto de cambios de filtro/aceite sin duplicar mismo día entre
 *     Taller y Preventivo, y cálculo de horas trabajadas y costo por hora ($/h).
 *  7. Comparativo justo por marca (`gastoPromedioPorUnidadUsd` sobre toda la
 *     flota de esa marca, incluyendo las unidades con $0 de fallas).
 *  8. Reportes PDF (Por Pagar modo `maquinas`, Expediente de Equipo y
 *     Comparativo de Marcas): todo texto de usuario escapado (`<script>` -> `&lt;`),
 *     y cualquier columna/sección apagada NO deja rastro en el HTML y pasa al
 *     nombre del archivo.
 *  9. Cableado real en pantallas (`ServiciosTab`, `CuentasScreen`,
 *     `ReporteCuentasModal`, `RequerimientoTab`, `ComprasScreen`, `ManualScreen`):
 *     cámara + galería en Servicios, `.select('id')` contra rechazos silenciosos
 *     de RLS y selectores `flexWrap` sin `ScrollView horizontal`.
 *
 *   node scripts/test-servicios-inteligencia-flota.mjs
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
      const file = fs.existsSync(base + '.ts') ? base + '.ts' : base;
      return loadTs(file);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
};
const ok = (name, cond) => eq(name, Boolean(cond), true);

const S = loadTs('src/lib/serviciosManoObra.ts');
const F = loadTs('src/lib/inteligenciaFlota.ts');
const R = loadTs('src/lib/cuentasReporte.ts');

// ── Flota de prueba inspirada en datos reales de SOS La Guaira ───────────────
const MAQUINAS = [
  {
    id: 'maq-0889',
    code: 'PAYLOADER',
    identifier: '71',
    plate: null,
    serial: 'XUG0050GNRKL10889',
    marca: 'XCMG ZL50GN',
    modelo: 'ZL50GN',
    tipo: 'XCMG ZL50GN ZL50GN',
    clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
  },
  {
    id: 'maq-1422',
    code: 'PAYLOADER',
    identifier: '75',
    plate: null,
    serial: 'XUG0050GNRVB61422',
    marca: 'XCMG',
    modelo: 'ZL50GN',
    tipo: 'XCMG ZL50GN',
    clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
  },
  {
    id: 'maq-lovol-1',
    code: 'PAYLOADER',
    identifier: '067',
    plate: 'A12BC3D',
    serial: 'CLW009LDTSM001072',
    marca: 'LOVOL',
    modelo: 'FL936H',
    tipo: 'LOVOL FL936H',
    clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
  },
  {
    id: 'maq-lovol-2',
    code: 'PAYLOADER',
    identifier: '068',
    plate: null,
    serial: 'CLW009LDHSU003111',
    marca: 'LOVOL',
    modelo: 'FL936H',
    tipo: 'LOVOL FL936H',
    clasificacion: 'REMOCIÓN Y EXCAVACIÓN',
  },
];

const VEHICULOS = [
  {
    id: 'veh-moto-1',
    name: 'MOTO MENSAJERIA',
    vehicle_type: 'MOTO',
    plate: 'AC456DE',
    brand: 'BERA',
    model: 'SBR 150',
  },
];

// ── 1) ETIQUETAS CON PLACA Y NORMALIZACIÓN DE MARCA/FAMILIA ──────────────────
ok('1a. etiquetaMaquinariaConPlaca incluye siempre Placa: SIN PLACA cuando es null', S.etiquetaMaquinariaConPlaca(MAQUINAS[0]).includes('Placa: SIN PLACA'));
ok('1b. etiquetaMaquinariaConPlaca incluye la placa real cuando existe', S.etiquetaMaquinariaConPlaca(MAQUINAS[2]).includes('Placa: A12BC3D'));
ok('1c. etiquetaVehiculoConPlaca incluye nombre y Placa', S.etiquetaVehiculoConPlaca(VEHICULOS[0]).includes('MOTO MENSAJERIA · Placa: AC456DE'));
eq('1d. normalizarMarcaEquipo quita modelo repetido ("XCMG ZL50GN" -> "XCMG")', S.normalizarMarcaEquipo('XCMG ZL50GN', 'ZL50GN', 'XCMG ZL50GN ZL50GN'), 'XCMG');
eq('1e. normalizarMarcaEquipo unifica CAT en CATERPILLAR', S.normalizarMarcaEquipo('CAT', '950B', null), 'CATERPILLAR');
eq('1f. normalizarMarcaEquipo rescata marca desde tipo cuando marca es null', S.normalizarMarcaEquipo(null, null, 'CASE 621D'), 'CASE');
eq('1g. normalizarFamiliaEquipo reconoce PAYLODER/PAYLOADER', S.normalizarFamiliaEquipo('PAYLODER 2', 'REMOCIÓN'), 'PAYLOADER');

// ── 2) DETECCIÓN INTELIGENTE DE FACTURAS HISTÓRICAS DE EMILIO ────────────────
const det0889 = S.detectarEquipoEnTextoLibre(
  'MANO DE OBRA DEL PAYLODER XCMG 0889. REPARACION DE CILINRO, CORRECCION DE BOTE DE ACEITE DEL MOTOR',
  MAQUINAS,
  VEHICULOS,
);
eq('2a. detecta Payloader 0889 por sufijo único de serial', det0889?.machinery_id, 'maq-0889');

const det1422Serial = S.detectarEquipoEnTextoLibre(
  'Ajuste de tramicion reparación de cajetin de dirección DEL PAYLODER XUG0050GNRVB61422',
  MAQUINAS,
  VEHICULOS,
);
eq('2b. detecta Payloader 1422 por serial completo', det1422Serial?.machinery_id, 'maq-1422');

const detMotoPlaca = S.detectarEquipoEnTextoLibre('Cambio de kit de arrastre moto placa AC456DE', MAQUINAS, VEHICULOS);
eq('2c. detecta moto por placa exacta', detMotoPlaca?.vehicle_id, 'veh-moto-1');

// Desglose proporcional exacto con IVA 16% ($1200 + $350 + $300 + $380 = $2230 -> +16% IVA = $2586.80)
const subLineasEmilio = S.extraerRenglonesDeConceptoLibre(
  'MANO DE OBRA 1200$ - MANTENIMEINTO DE INYECTORES 350$ - MANTENIMIENTO DE LAS CAMARAS Y ACENTADA 300$ - COMPRA DE EMPCADURAS 380$ - DE LA PAYLODER 1422',
  2586.8,
);
eq('2d. extrae los 4 sub-renglones de la factura compuesta de Emilio', subLineasEmilio.length, 4);
eq(
  '2e. la suma escalada con IVA cuadra al centavo con $2586.80',
  Math.round(subLineasEmilio.reduce((s, x) => s + x.montoUsd, 0) * 100) / 100,
  2586.8,
);
eq('2f. separa mano_obra vs repuesto en sub-renglones', subLineasEmilio.map((x) => x.tipoGasto), [
  'mano_obra',
  'mano_obra',
  'mano_obra',
  'repuesto',
]);

// ── 3) VÍNCULO IDEMPOTENTE SERVICIO ↔ CUENTA POR PAGAR ───────────────────────
ok(
  '3a. cuentaEsDeServicio distingue SRV-0001 de SRV-00010 (frontera de palabra)',
  !S.cuentaEsDeServicio(
    { tipo: 'por_pagar', servicio_id: null, documento: 'SRV-00010', concepto: 'SERVICIO SRV-00010' },
    { id: 's1', code: 'SRV-0001' },
  ) &&
    S.cuentaEsDeServicio(
      { tipo: 'por_pagar', servicio_id: null, documento: 'SRV-0001 · FACT 45', concepto: 'SERVICIO SRV-0001' },
      { id: 's1', code: 'SRV-0001' },
    ),
);
ok(
  '3b. cuentaEsDeServicio enlaza directo por servicio_id',
  S.cuentaEsDeServicio(
    { tipo: 'por_pagar', servicio_id: 'uuid-srv-99', documento: 'FACT-0099', concepto: 'REPARACION CAJA' },
    { id: 'uuid-srv-99', code: 'SRV-0099' },
  ),
);

// ── 4) CONSOLIDACIÓN DE FLOTA SIN DOBLE CONTEO + COMPARATIVO XCMG VS LOVOL ───
const srvNuevo = {
  id: 'srv-1',
  code: 'SRV-0100',
  company_id: 'comp-1',
  supplier_id: 'sup-emilio',
  service_date: '2026-11-28',
  numero_factura: '0048',
  alicuota_iva: 0,
  total: 600,
  factura_url: null,
  factura_type: null,
  factura_name: null,
  note: null,
  created_by: null,
  created_at: '2026-11-28T12:00:00Z',
  items: [
    {
      categoria: 'MANTENIMIENTO DE MAQUINARIA',
      tipo: 'REPARACION DE CAJA / TRANSMISION',
      destino_tipo: 'maquinaria',
      machinery_id: 'maq-0889',
      sistema: 'CAJA / TRANSMISION',
      tipo_gasto: 'mano_obra',
      machine_label: S.etiquetaMaquinariaConPlaca(MAQUINAS[0]),
      qty: 1,
      price: 600,
      usa_inventario: false,
      item_id: null,
      item_name: '',
      detalle: 'Reparación completa de caja',
    },
  ],
};

// Cuenta generada por SRV-0100 (NO debe sumarse dos veces; solo aporta estado de pago abonada $200)
const ctaDeSrv = {
  id: 'cta-srv-1',
  tipo: 'por_pagar',
  servicio_id: 'srv-1',
  supplier_id: 'sup-emilio',
  company_id: null,
  contraparte: null,
  order_id: null,
  documento: 'SRV-0100 · FACT 0048',
  concepto: 'SERVICIO SRV-0100',
  monto: 600,
  moneda: 'USD',
  fecha_emision: '2026-11-28',
  fecha_vencimiento: null,
  estado: 'pendiente',
  nota: null,
  factura_url: null,
  prioridad: null,
  created_by: null,
  created_at: '2026-11-28T12:00:00Z',
  updated_at: '2026-11-28T12:00:00Z',
  settled_by: null,
  settled_at: null,
};

// Requerimiento aprobado de cámaras nuevas para 0889 ($1200) + su cuenta por pagar (NO debe duplicarse)
const reqCamaras = {
  id: 'req-1',
  code: 'REQ-0500',
  title: 'Cámaras nuevas para Payloader 0889',
  note: null,
  status: 'aprobado',
  machinery_id: 'maq-0889',
  vehicle_id: null,
  company_id: 'comp-1',
  supplier_id: 'sup-repuestos',
  iva_alicuota: 0,
  items: [
    {
      product_id: null,
      name: 'CAMARA NUEVA COMPLETA',
      unit: 'UND',
      qty: 2,
      est_price: 600,
      price_usd: 600,
      currency: 'USD',
      exento: true,
    },
  ],
  requested_by: null,
  requested_by_name: null,
  decided_by: null,
  decided_by_name: null,
  decided_at: '2026-11-26T10:00:00Z',
  decision_note: null,
  received_at: null,
  attachment_url: null,
  attachment_type: null,
  attachment_name: null,
  created_at: '2026-11-26T09:00:00Z',
};

const ctaDeReq = {
  ...ctaDeSrv,
  id: 'cta-req-1',
  servicio_id: null,
  inventory_requirement_id: 'req-1',
  supplier_id: 'sup-repuestos',
  documento: 'REQ-0500',
  concepto: 'Requerimiento REQ-0500 · Cámaras nuevas',
  monto: 1200,
  estado: 'pagada',
};

// Cuenta directa histórica de Emilio en 1422 ($1000 pagada) + una cuenta ANULADA ($9999 que NO debe sumar)
const ctaDirecta1422 = {
  ...ctaDeSrv,
  id: 'cta-emilio-1422',
  servicio_id: null,
  documento: null,
  concepto: 'Reparación de cajetin de dirección DEL PAYLODER XUG0050GNRVB61422',
  monto: 1000,
  fecha_emision: '2026-11-25',
  estado: 'pagada',
};

const ctaAnulada = {
  ...ctaDirecta1422,
  id: 'cta-anulada',
  monto: 9999,
  estado: 'anulada',
};

// Cambio de filtro en Lovol #067 ($150 compra directa) + orden taller y preventivo el mismo día
const cdFiltroLovol = {
  id: 'cd-1',
  code: 'CD-0020',
  company_id: 'comp-1',
  supplier_id: 'sup-repuestos',
  category: 'repuestos',
  machinery_id: 'maq-lovol-1',
  alicuota_iva: 0,
  total: 150,
  items: [{ description: 'KIT DE FILTROS Y ACEITE MOTOR', qty: 1, unit: 'KIT', price: 150, exento: true }],
  factura_url: null,
  factura_type: null,
  factura_name: null,
  note: null,
  created_by: null,
  created_at: '2026-11-20T10:00:00Z',
};

const abonosMap = new Map([['cta-srv-1', 200]]);
const eventos = F.consolidarEventosFlota({
  machinery: MAQUINAS,
  vehicles: VEHICULOS,
  suppliers: [
    { id: 'sup-emilio', name: 'EMILIO BERMUDEZ' },
    { id: 'sup-repuestos', name: 'CASA DEL DIESEL' },
  ],
  servicios: [srvNuevo],
  cuentas: [ctaDeSrv, ctaDeReq, ctaDirecta1422, ctaAnulada],
  abonosPorCuenta: abonosMap,
  requirements: [reqCamaras],
  directPurchases: [cdFiltroLovol],
  tallerOrdenes: [
    {
      id: 'tal-0889',
      machinery_id: 'maq-0889',
      service_date: '2026-11-10',
      work_done: 'Cambio de aceite y filtros preventivos',
      parts: [{ quantity: 2, description: 'FILTRO DE ACEITE' }],
    },
  ],
  preventivos: [
    // Mismo día 2026-11-10 en maq-0889: NO debe duplicar el contador de cambios de filtro
    { id: 'prev-0889-dup', machinery_id: 'maq-0889', fecha_servicio: '2026-11-10T14:00:00Z', anulado: false },
    // Otro día distinto 2026-10-05 en maq-0889: SÍ cuenta como segundo cambio de filtro
    { id: 'prev-0889-ok', machinery_id: 'maq-0889', fecha_servicio: '2026-10-05T14:00:00Z', anulado: false },
  ],
});

const horasMap = F.calcularHorasPorMaquina([
  { machinery_id: 'maq-0889', round_date: '2026-11-01', horas: 90, valida: true },
  { machinery_id: 'maq-1422', round_date: '2026-11-02', horas: 50, valida: true },
  { machinery_id: 'maq-lovol-1', round_date: '2026-11-03', horas: 150, valida: true },
  { machinery_id: 'maq-lovol-2', round_date: '2026-11-04', horas: 150, valida: true },
]);

const exp0889 = F.construirExpedienteUnidad({ tipo: 'maquinaria', maquina: MAQUINAS[0] }, eventos, horasMap);
eq('4a. Payloader 0889 suma exacto $600 M.O + $1200 Repuestos = $1800 (sin duplicar CXP ni sumar anulada)', {
  total: exp0889.totalInvertidoUsd,
  mo: exp0889.manoObraUsd,
  rep: exp0889.repuestosUsd,
  pagado: exp0889.pagadoUsd,
  pendiente: exp0889.pendienteUsd,
}, {
  total: 1800,
  mo: 600,
  rep: 1200,
  pagado: 1400, // $1200 req pagada + $200 abono en srv
  pendiente: 400,
});
eq('4b. Payloader 0889 cuenta 2 cambios de filtro reales (deduplicando taller+preventivo del mismo día)', exp0889.cambiosFiltroAceiteCount, 2);
eq('4c. Payloader 0889 calcula costo por hora ($1800 / 90h = $20/h)', exp0889.costoPorHoraUsd, 20);

const comp = F.construirComparativoMarcasFlota(MAQUINAS, eventos, horasMap, { familia: 'PAYLOADER' });
eq('4d. Comparativo PAYLOADER agrupa XCMG (2 eq) vs LOVOL (2 eq) sin partir "XCMG ZL50GN"', comp.filas.map((f) => `${f.marca}:${f.unidadesFlota}`), [
  'XCMG:2',
  'LOVOL:2',
]);
const filaXcmg = comp.filas.find((f) => f.marca === 'XCMG');
const filaLovol = comp.filas.find((f) => f.marca === 'LOVOL');
eq('4e. XCMG suma $2800 total ($1400 promedio/equipo) y $20/h (140h)', {
  total: filaXcmg.totalInvertidoUsd,
  prom: filaXcmg.gastoPromedioPorUnidadUsd,
  costoHora: filaXcmg.costoPorHoraUsd,
}, { total: 2800, prom: 1400, costoHora: 20 });
eq('4f. LOVOL incluye la unidad sin gastos en su promedio ($150 / 2 equipos = $75/equipo) y $0.50/h (300h)', {
  total: filaLovol.totalInvertidoUsd,
  prom: filaLovol.gastoPromedioPorUnidadUsd,
  costoHora: filaLovol.costoPorHoraUsd,
}, { total: 150, prom: 75, costoHora: 0.5 });

// ── 5) REPORTES PDF: ESCAPADO XSS Y CERO RASTRO DE OPCIONES APAGADAS ─────────
const expXss = {
  ...exp0889,
  equipoLabel: 'PAYLOADER <script>alert(1)</script> · Placa: SIN PLACA',
};
const pdfEqSinSist = F.armarPdfExpedienteUnidad({
  expediente: expXss,
  op: {
    ...F.OPCIONES_PDF_EXPEDIENTE_DEFECTO,
    verSistemas: false,
    verHorasCosto: false,
    verManoObraRepuestos: false,
  },
  hoyISO: '2026-12-01',
  tasaBcv: 50,
});
ok('5a. PDF Expediente escapa HTML peligroso', !pdfEqSinSist.cuerpo.includes('<script>') && !pdfEqSinSist.subtitulo.includes('<script>'));
ok(
  '5b. PDF Expediente con sistemas, horas y rubro apagados NO deja rastro en el cuerpo y lo lleva al nombre del archivo',
  !pdfEqSinSist.cuerpo.includes('Resumen por sistema') &&
    !pdfEqSinSist.cuerpo.includes('HORAS TRABAJADAS') &&
    !pdfEqSinSist.cuerpo.includes('MANO DE OBRA / SERVICIOS') &&
    pdfEqSinSist.nombreArchivo.includes('sin rubro') &&
    pdfEqSinSist.nombreArchivo.includes('sin sistemas'),
);

const pdfMarcasSinUnidades = F.armarPdfComparativoMarcas({
  filas: comp.filas,
  familiaLabel: 'PAYLOADER',
  op: {
    ...F.OPCIONES_PDF_COMPARATIVO_DEFECTO,
    verDetalleUnidades: false,
    verSistemaCritico: false,
  },
  hoyISO: '2026-12-01',
  tasaBcv: 50,
});
ok(
  '5c. PDF Comparativo con detalle de unidades y sistema crítico apagados no deja rastro',
  !pdfMarcasSinUnidades.cuerpo.includes('Unidades de la marca') &&
    !pdfMarcasSinUnidades.cuerpo.includes('Sistema con mayor gasto') &&
    pdfMarcasSinUnidades.nombreArchivo.includes('sin detalle unidades'),
);

// Modo `maquinas` en cuentasReporte.ts (Reporte de Emilio en Por Pagar)
const repEmilioMaq = R.armarReporteCuentas({
  tipo: 'por_pagar',
  hoyISO: '2026-12-01',
  filtrado: true,
  tasaBcv: 50,
  op: { ...R.OPCIONES_CUENTAS_POR_DEFECTO, modo: 'maquinas' },
  cuentas: [
    {
      id: 'c1',
      contraparte: 'EMILIO JOSE BERMUDEZ Q.',
      empresaNombre: 'SOS La Guaira',
      concepto: 'Reparación de caja y cajetín',
      documento: 'FACT-0048',
      fecha_emision: '2026-11-28',
      fecha_vencimiento: null,
      monto: 1000,
      abonado: 400,
      saldo: 600,
      situacion: 'pendiente',
      equipoGrupo: S.etiquetaMaquinariaConPlaca(MAQUINAS[0]),
      desgloseEquipos: [
        {
          equipoLabel: S.etiquetaMaquinariaConPlaca(MAQUINAS[0]),
          sistema: 'CAJA / TRANSMISION',
          tipoGasto: 'mano_obra',
          detalle: 'Reparación de caja <img onerror=1>',
          montoUsd: 650,
          facturaNro: 'FACT-0048',
        },
        {
          equipoLabel: S.etiquetaMaquinariaConPlaca(MAQUINAS[0]),
          sistema: 'CAJETIN / DIRECCION',
          tipoGasto: 'repuesto',
          detalle: 'Kit sellos de cajetín',
          montoUsd: 350,
          facturaNro: 'FACT-0048',
        },
      ],
    },
  ],
});
ok(
  '5d. Reporte Por Pagar en modo `maquinas` desglosa por equipo con Placa, separa M.O ($650) vs Repuestos ($350) y escapa XSS',
  repEmilioMaq.cuerpo.includes('Placa: SIN PLACA') &&
    repEmilioMaq.cuerpo.includes('$650,00') &&
    repEmilioMaq.cuerpo.includes('$350,00') &&
    !repEmilioMaq.cuerpo.includes('<img onerror=1>') &&
    repEmilioMaq.nombreArchivo.includes('desglose por maquina'),
);

// ── 6) CABLEADO DE PANTALLAS Y REGLAS DE PRODUCCIÓN ──────────────────────────
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const codSrv = leer('src/screens/ServiciosTab.tsx');
const codCxp = leer('src/screens/CuentasScreen.tsx');
const codMod = leer('src/components/ReporteCuentasModal.tsx');
const codComp = leer('src/screens/ComprasScreen.tsx');
const codFlota = leer('src/components/InteligenciaFlotaModal.tsx');
const codManual = leer('src/screens/ManualScreen.tsx');

ok('6a. ServiciosTab ofrece Cámara Y Galería para la factura (Regla 4)', codSrv.includes('takeAndUploadDocPhoto') && codSrv.includes('pickAndUploadDocFile'));
ok('6b. ServiciosTab verifica .select(\'id\') en servicios, cuentas y vehicles (Regla 3 RLS)', (codSrv.match(/\.select\(['"]id/g) || []).length >= 5);
ok('6c. ServiciosTab, CuentasScreen e InteligenciaFlotaModal NO usan ScrollView horizontal rígido', !/horizontal\s*(\=\{true\}|(?=[\s>]))/.test(codSrv + codFlota));
ok('6d. ReporteCuentasModal expone el modo 🚜 Desglose por Máquina / Reparaciones', codMod.includes("modo === 'maquinas'") && codMod.includes('Desglose por Máquina'));
ok('6e. ComprasScreen conecta Servicios y Mano de Obra + Gasto por Máquina y Marcas', codComp.includes('Servicios y Mano de Obra') && codComp.includes('InteligenciaFlotaModal'));
ok('6f. ManualScreen documenta el cambio con fecha 01/12/2026', codManual.includes('01/12/2026') && codManual.includes('SERVICIOS Y MANO DE OBRA'));

console.log(`\n🚜 Servicios, Por Pagar e Inteligencia de Flota: ${pass} OK · ${fail} FALLO(S)`);
failures.forEach((f) => console.log('  ' + f));
process.exit(fail ? 1 : 0);
