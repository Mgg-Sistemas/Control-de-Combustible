// ============================================================================
// Pruebas automatizadas (10/12/2026):
// Permitir editar ítems y datos de un requerimiento aunque ya tenga factura,
// comprobante o entrega directa (caso real REQ-0464), sincronizando con
// Por Pagar sin perder soportes y registrando auditoría antes/después.
// Ejecutar con: node scripts/test-editar-req-con-factura-y-entrega.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(HERE, '..');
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
    if (spec === './pdf' || spec === '../lib/pdf') {
      return { pdfDocument: () => '', exportPdf: async () => {}, urlToDataUri: async () => null };
    }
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
  puedeEditarRequerimientoCompra,
  preservarMarcasExpedienteAlEditarReq,
  sincronizarTituloRequerimientoEditado,
  sincronizarConceptoCuentaConRequerimiento,
  preservarMarcadoresSolicitudEnObservaciones,
} = loadTsModule('src/lib/requerimientoFlujo.ts');

const {
  extraerFactura,
  inyectarFacturaEnObservaciones,
  extraerReciboPago,
  inyectarReciboPagoEnObservaciones,
  limpiarObservacionesUsuario,
} = loadTsModule('src/lib/requerimientoExpediente.ts');

const {
  anexarEventoHistorial,
  calcularDiffItemsCompra,
  construirTimelineExpediente,
  extraerDestinoDeRequerimiento,
  extraerEventosHistorial,
  inyectarEnvioCxpEnTexto,
  limpiarTextoCompraSinEtiquetas,
  preservarHistorialYEnvioEnTexto,
  resumirCambiosCabeceraCompra,
} = loadTsModule('src/lib/comprasHistorico.ts');

const {
  inyectarCondicionesPagoEnNota,
  inyectarIvaEnCuentaNota,
  inyectarAprobacionCxpEnNota,
  inyectarFacturaEnCuentaNota,
  extraerFacturaCuenta,
} = loadTsModule('src/lib/cuentasPago.ts');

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

console.log('\n🧪 1. Permiso de edición en todos los estados (incluyendo Con Factura, Comprobante y Entrega Directa)');
{
  const estados = ['pendiente', 'aclaratoria_solicitada', 'aprobado', 'esperando_recepcion', 'pagado', 'recibido', 'rechazado'];
  check(
    'puedeEditarRequerimientoCompra habilita edición en TODOS los estados cuando canWrite = true',
    estados.every((status) => puedeEditarRequerimientoCompra({ id: 'r1', status }, true) === true),
  );
  check(
    'puedeEditarRequerimientoCompra bloquea edición cuando canWrite = false o sin requerimiento',
    puedeEditarRequerimientoCompra({ id: 'r1', status: 'recibido' }, false) === false &&
      puedeEditarRequerimientoCompra(null, true) === false,
  );
}

console.log('\n🧪 2. Caso real REQ-0464: edición de ítems/motivo preservando 4 facturas, comprobante, entrega directa e historial');
{
  const cuatroFacturas = [
    { url: 'https://cdn.test/fac/15392.jpg', tipo: 'image', nombre: 'Factura 15392.jpg' },
    { url: 'https://cdn.test/fac/013434.jpg', tipo: 'image', nombre: 'Factura 013434.jpg' },
    { url: 'https://cdn.test/fac/001682.pdf', tipo: 'pdf', nombre: 'Factura 001682.pdf' },
    { url: 'https://cdn.test/fac/0009458.jpg', tipo: 'image', nombre: 'Factura 0009458.jpg' },
  ];

  let obsOriginal = '[ORIGEN:SOLICITUD] [CONVERTIDO_EN_REQ] Observación de campo inicial\n[TIEMPO_ENTREGA: hoy]\n[DESTINO_DETALLE: Empresa: GOLDEN TOUCH 1127 CA | Departamento: CDT PLAYA ESCONDIDA | ParaQuien: MARIA ROMERO]';
  obsOriginal = inyectarCondicionesPagoEnNota(obsOriginal, 'CONTADO');
  obsOriginal = inyectarIvaEnCuentaNota(obsOriginal, 16);
  obsOriginal = inyectarEnvioCxpEnTexto(obsOriginal, {
    enviadoPor: 'GABRIELA GONZALEZ',
    enviadoPorId: 'u-gaby',
    fecha: '2026-12-04T17:53:00.000Z',
    origen: 'requerimiento',
  });
  obsOriginal = inyectarAprobacionCxpEnNota(obsOriginal, {
    estado: 'aprobado',
    aprobadoPor: 'JESUS LOZADA',
    aprobadoPorId: 'u-chely',
    fecha: '2026-12-05T14:00:00.000Z',
  });
  obsOriginal = inyectarEntregaDirectaEnObservaciones(obsOriginal, {
    receptor: 'MARIA ROMERO',
    maquinaria: 'CDT PLAYA ESCONDIDA',
    entregadoPor: 'ABRAHAM ALONZO',
    fecha: '2026-12-08T15:20:00.000Z',
    nota: 'Entregado directo en obra',
    soporteArchivos: [{ url: 'https://cdn.test/ed/entrega-maria.jpg', tipo: 'image', nombre: 'Entrega Maria.jpg' }],
  });
  obsOriginal = inyectarFacturaEnObservaciones(obsOriginal, {
    numero: '00015392 / 013434 / 001682 /00009458',
    empresa: 'LA QUINTA MILIMETRICA 2013, C.A',
    fecha: '2026-12-08',
    url: cuatroFacturas[0].url,
    tipo: 'image',
    nombre: cuatroFacturas[0].nombre,
    archivos: cuatroFacturas,
    subidaPor: 'ABRAHAM ALONZO',
    subidaAt: '2026-12-08T15:25:00.000Z',
  });
  obsOriginal = inyectarReciboPagoEnObservaciones(obsOriginal, {
    url: 'https://cdn.test/pago/comprobante-991.jpg',
    tipo: 'image',
    nombre: 'Pago Movil.jpg',
    referencia: '991122',
    metodo: 'Pago Móvil',
    fecha: '2026-12-08',
    subidoPor: 'TESORERIA',
    subidoAt: '2026-12-08T16:00:00.000Z',
  });
  obsOriginal = anexarEventoHistorial(obsOriginal, {
    id: 'ev-inicial-cxp',
    at: '2026-12-04T17:53:00.000Z',
    by: 'GABRIELA GONZALEZ',
    modulo: 'Requerimientos',
    tipo: 'enviado_por_pagar',
    titulo: 'Enviado a Por Pagar desde Requerimientos',
    detalle: 'Enviado a Cuentas por Pagar por GABRIELA GONZALEZ.',
    reqId: 'req-0464',
    reqCode: 'REQ-0464',
  });

  const textoEditableObs = limpiarObservacionesUsuario(obsOriginal);
  check(
    'limpiarObservacionesUsuario deja solo la observación humana sin filtrar etiquetas técnicas al abrir Editar',
    textoEditableObs === 'Observación de campo inicial' && !textoEditableObs.includes('['),
    `Obtuvo: "${textoEditableObs}"`,
  );
  check(
    'limpiarTextoCompraSinEtiquetas también limpia ENTREGA_DIRECTA, FACTURA PROVEEDOR y DESTINO_DETALLE',
    limpiarTextoCompraSinEtiquetas(obsOriginal) === 'Observación de campo inicial',
    `Obtuvo: "${limpiarTextoCompraSinEtiquetas(obsOriginal)}"`,
  );

  // Simular edición del usuario en RequerimientoTab: cambia observación, quita condición CONTADO -> CREDITO 7 DIAS
  const obsBaseEdit = preservarMarcadoresSolicitudEnObservaciones(obsOriginal, 'Observación corregida tras revisión');
  let obsEditada = inyectarCondicionesPagoEnNota(obsBaseEdit, 'CREDITO 7 DIAS') ?? '';
  obsEditada = inyectarIvaEnCuentaNota(obsEditada, 16) ?? obsEditada;
  const facPrev = extraerFactura({ observaciones: obsOriginal });
  if (facPrev) obsEditada = inyectarFacturaEnObservaciones(obsEditada, facPrev);
  const recPrev = extraerReciboPago({ observaciones: obsOriginal });
  if (recPrev) obsEditada = inyectarReciboPagoEnObservaciones(obsEditada, recPrev);
  const edPrev = extraerEntregaDirecta({ observaciones: obsOriginal });
  if (edPrev) obsEditada = inyectarEntregaDirectaEnObservaciones(obsEditada, edPrev);
  obsEditada = preservarHistorialYEnvioEnTexto(obsOriginal, obsEditada) ?? obsEditada;
  obsEditada = preservarMarcasExpedienteAlEditarReq(obsOriginal, obsEditada);

  const facDespues = extraerFactura({ observaciones: obsEditada });
  const edDespues = extraerEntregaDirecta({ observaciones: obsEditada });
  const recDespues = extraerReciboPago({ observaciones: obsEditada });

  check(
    'Las 4 facturas de REQ-0464 quedan intactas tras editar el requerimiento',
    facDespues?.numero === '00015392 / 013434 / 001682 /00009458' &&
      facDespues?.archivos?.length === 4 &&
      facDespues?.empresa === 'LA QUINTA MILIMETRICA 2013, C.A',
  );
  check(
    'El registro de Entrega Directa (receptor, maquinaria y foto de entrega) queda intacto',
    esEntregaDirecta({ observaciones: obsEditada }) === true &&
      edDespues?.receptor === 'MARIA ROMERO' &&
      edDespues?.maquinaria === 'CDT PLAYA ESCONDIDA' &&
      edDespues?.soporteArchivos?.length === 1,
  );
  check(
    'El comprobante de pago, la aprobación gerencial y los marcadores de solicitud/destino se conservan sin revivir CONTADO',
    recDespues?.referencia === '991122' &&
      /\[APROBADO_CXP:\s*Estado:\s*aprobado/i.test(obsEditada) &&
      obsEditada.includes('[ORIGEN:SOLICITUD]') &&
      obsEditada.includes('[CONVERTIDO_EN_REQ]') &&
      obsEditada.includes('[CREDITO 7 DIAS') === false &&
      /\[CONDICIONES_PAGO:\s*CREDITO 7 DIAS\]/i.test(obsEditada) &&
      !/\[CONDICIONES_PAGO:\s*CONTADO\]/i.test(obsEditada),
  );
}

console.log('\n🧪 3. Sincronización de título, destino («MESAS ... PARA EXTERIORES ... PARA CDT PLAYA ESCONDIDA») y concepto en Por Pagar');
{
  const itemsAntes = [
    { name: 'REFLECTORES', qty: 10, unit: 'UND', est_price: 20, price_usd: 20, note: '50W' },
    { name: 'RADIOS DE COMUNICACION', qty: 4, unit: 'UND', est_price: 35, price_usd: 35, note: 'UHF' },
    { name: 'MESAS PLASTICAS O DE METAL PARA EXTERIORES', qty: 4, unit: 'UND', est_price: 25, price_usd: 25, note: 'BLANCAS' },
    { name: 'CANDADOS CHIQUITOS', qty: 3, unit: 'UND', est_price: 5, price_usd: 5, note: '30MM' },
  ];
  const itemsDespues = [
    { name: 'REFLECTORES', qty: 8, unit: 'UND', est_price: 20, price_usd: 20, note: '100W EXTERIOR IP66' },
    { name: 'MESAS PLASTICAS O DE METAL PARA EXTERIORES', qty: 4, unit: 'UND', est_price: 25, price_usd: 25, note: 'BLANCAS' },
  ];

  const tituloViejo =
    'PEDIDO TÉCNICO: REFLECTORES, RADIOS DE COMUNICACION, MESAS PLASTICAS O DE METAL PARA EXTERIORES, CANDADOS CHIQUITOS PARA CDT PLAYA ESCONDIDA';

  const destExtraido = extraerDestinoDeRequerimiento({ title: tituloViejo }, [], []);
  check(
    'extraerDestinoDeRequerimiento toma el destino real después del último «para» («CDT PLAYA ESCONDIDA»)',
    destExtraido === 'CDT PLAYA ESCONDIDA',
    `Obtuvo: "${destExtraido}"`,
  );

  const tituloSync = sincronizarTituloRequerimientoEditado({
    tituloFormulario: tituloViejo,
    tituloAnterior: tituloViejo,
    itemsAntes,
    itemsDespues,
  });
  check(
    'sincronizarTituloRequerimientoEditado quita ítems eliminados del título automático y conserva «PARA CDT PLAYA ESCONDIDA»',
    tituloSync === 'PEDIDO TÉCNICO: REFLECTORES, MESAS PLASTICAS O DE METAL PARA EXTERIORES PARA CDT PLAYA ESCONDIDA',
    `Obtuvo: "${tituloSync}"`,
  );

  const tituloManual = sincronizarTituloRequerimientoEditado({
    tituloFormulario: 'DOTACIÓN LUMINARIAS Y MOBILIARIO CDT',
    tituloAnterior: tituloViejo,
    itemsAntes,
    itemsDespues,
  });
  check(
    'Si el usuario edita manualmente el título, se respeta exactamente lo que escribió',
    tituloManual === 'DOTACIÓN LUMINARIAS Y MOBILIARIO CDT',
  );

  const conceptoCxpAprobada = sincronizarConceptoCuentaConRequerimiento({
    conceptoActual: `Compra aprobada: ${tituloViejo}`,
    reqCode: 'REQ-0464',
    tituloEfectivo: tituloSync,
    items: itemsDespues,
  });
  const conceptoCxpEd = sincronizarConceptoCuentaConRequerimiento({
    conceptoActual: `Entrega directa en campo: ${tituloViejo}`,
    reqCode: 'REQ-0464',
    tituloEfectivo: tituloSync,
    items: itemsDespues,
  });
  check(
    'sincronizarConceptoCuentaConRequerimiento actualiza el concepto en Por Pagar conservando el prefijo administrativo',
    conceptoCxpAprobada === `Compra aprobada: ${tituloSync}` &&
      conceptoCxpEd === `Entrega directa en campo: ${tituloSync}`,
  );
}

console.log('\n🧪 4. Auditoría completa en 📜 Histórico de movimientos (quién, fecha/hora, antes/después en ítems, descripciones y cabecera)');
{
  const itemsAntes = [
    { name: 'REFLECTORES', qty: 10, unit: 'UND', est_price: 20, price_usd: 20, note: '50W', exento: false },
    { name: 'CANDADOS CHIQUITOS', qty: 3, unit: 'UND', est_price: 5, price_usd: 5, note: '30MM', exento: false },
  ];
  const itemsDespues = [
    { name: 'REFLECTORES', qty: 8, unit: 'UND', est_price: 20, price_usd: 20, note: '100W LED', exento: true },
  ];

  const diff = calcularDiffItemsCompra({
    itemsAntes,
    itemsDespues,
    autor: 'DIANA COMPRAS',
    modulo: 'Requerimientos',
    ivaAntes: 16,
    ivaDespues: 16,
  });

  check(
    'calcularDiffItemsCompra detecta ítem eliminado, cambio de cantidad, cambio de descripción/nota y cambio de exención IVA',
    diff.hayCambios === true &&
      diff.cambiosItems.some((c) => c.accion === 'eliminado' && c.nombre === 'CANDADOS CHIQUITOS') &&
      diff.cambiosItems.some(
        (c) =>
          c.accion === 'modificado' &&
          c.resumen.includes('cantidad 10 UND → 8 UND') &&
          c.resumen.includes('descripción/nota «50W» → «100W LED»') &&
          c.resumen.includes('Exento de IVA'),
      ),
    `Resumen: ${diff.resumenDetalle}`,
  );

  const cambiosCab = resumirCambiosCabeceraCompra([
    { etiqueta: 'Proveedor', antes: 'PROVEEDOR VIEJO, C.A', despues: 'LA QUINTA MILIMETRICA 2013, C.A' },
    { etiqueta: 'Motivo / Nota', antes: 'Motivo con ítem erróneo', despues: 'Motivo corregido para luminarias CDT' },
  ]);
  check(
    'resumirCambiosCabeceraCompra registra antes → después para Proveedor y Motivo / Nota',
    cambiosCab.length === 2 &&
      cambiosCab[0].includes('Proveedor: «PROVEEDOR VIEJO, C.A» → «LA QUINTA MILIMETRICA 2013, C.A»') &&
      cambiosCab[1].includes('Motivo / Nota: «Motivo con ítem erróneo» → «Motivo corregido para luminarias CDT»'),
  );

  // Simular escritura simultánea del mismo evento en req.observaciones y cuenta.nota
  const tsEdit = '2026-12-10T15:10:00.000Z';
  const evItems = {
    id: 'ev-req-items-test464',
    at: tsEdit,
    by: 'DIANA COMPRAS',
    byId: 'u-diana',
    modulo: 'Requerimientos',
    tipo: 'items_modificados',
    titulo: 'Modificación de ítems / precios en Requerimiento',
    detalle: diff.resumenDetalle,
    montoAntesUsd: diff.montoAntesUsd,
    montoDespuesUsd: diff.montoDespuesUsd,
    cambiosItems: diff.cambiosItems,
    reqId: 'req-0464',
    reqCode: 'REQ-0464',
  };

  const obsReqConHist = anexarEventoHistorial('Obs req', evItems);
  const dataFacCxp = {
    numero: '00015392',
    empresa: 'LA QUINTA MILIMETRICA 2013, C.A',
    fecha: '2026-12-08',
    url: 'https://cdn.test/fac/15392.jpg',
    tipo: 'image',
    archivos: [{ url: 'https://cdn.test/fac/15392.jpg', tipo: 'image', nombre: 'Factura 15392.jpg' }],
  };
  let notaCxpInicial = inyectarFacturaEnCuentaNota('Nota cuenta', dataFacCxp);
  notaCxpInicial = anexarEventoHistorial(notaCxpInicial, {
    id: 'ev-previo-cxp',
    at: '2026-12-04T17:53:00.000Z',
    by: 'GABRIELA GONZALEZ',
    modulo: 'Requerimientos',
    tipo: 'enviado_por_pagar',
    titulo: 'Enviado a Por Pagar',
    detalle: 'Enviado a Por Pagar',
  });
  const notaCxpConHist = anexarEventoHistorial(notaCxpInicial, { ...evItems, cuentaId: 'cta-0464' });

  check(
    'La cuenta en Por Pagar recibe el nuevo evento en su [[HISTORIAL_COMPRA]] aunque ya tuviera eventos previos y conserva su factura',
    extraerEventosHistorial(notaCxpConHist).some((e) => e.id === 'ev-req-items-test464') &&
      extraerFacturaCuenta({ nota: notaCxpConHist, factura_url: 'https://cdn.test/fac/15392.jpg' })?.numero === '00015392',
  );

  const timeline = construirTimelineExpediente({
    req: { id: 'req-0464', code: 'REQ-0464', status: 'recibido', items: itemsDespues, observaciones: obsReqConHist, created_at: '2026-12-03T22:30:00.000Z' },
    cuenta: { id: 'cta-0464', inventory_requirement_id: 'req-0464', estado: 'pendiente', monto: diff.montoDespuesUsd, nota: notaCxpConHist },
  });
  const aparicionesMod = timeline.filter((e) => e.id === 'ev-req-items-test464');
  check(
    'construirTimelineExpediente muestra la modificación con autor, fecha/hora y cambios antes/después sin duplicarla entre Req y CxP',
    aparicionesMod.length === 1 &&
      aparicionesMod[0].by === 'DIANA COMPRAS' &&
      aparicionesMod[0].at === tsEdit &&
      aparicionesMod[0].cambiosItems?.length === 2,
  );
}

console.log('\n🧪 5. Verificación estructural en RequerimientoTab.tsx y CuentasScreen.tsx');
{
  const reqSrc = fs.readFileSync(path.resolve(root, 'src/screens/RequerimientoTab.tsx'), 'utf8');
  const cxpSrc = fs.readFileSync(path.resolve(root, 'src/screens/CuentasScreen.tsx'), 'utf8');

  check(
    'RequerimientoTab ya NO oculta el botón «✏️ Editar» con r.status !== \'recibido\' y usa puedeEditarRequerimientoCompra(r, canWrite)',
    !reqSrc.includes("canWrite && r.status !== 'recibido'") &&
      reqSrc.includes('puedeEditarRequerimientoCompra(r, canWrite)'),
  );
  check(
    'RequerimientoTab preserva Entrega Directa, Factura, Recibo y marcas de expediente al guardar una edición',
    reqSrc.includes('inyectarEntregaDirectaEnObservaciones(obsCompuesta, edPrev)') &&
      reqSrc.includes('preservarMarcasExpedienteAlEditarReq(reqAnterior.observaciones, obsCompuesta)'),
  );
  check(
    'RequerimientoTab verifica con .select(\'id\') que la base guardó la edición y sincroniza concepto + eventos hacia Por Pagar',
    reqSrc.includes(".eq('id', editId).select('id')") &&
      reqSrc.includes('sincronizarConceptoCuentaConRequerimiento({') &&
      reqSrc.includes('anexarEventoHistorial(nuevaNotaCxp, { ...eventoItemsHist, cuentaId: cxp.id })'),
  );
  check(
    'RequerimientoTab permite destrabar el nombre de un producto del catálogo con «✏️ Editar nombre» dentro del editor',
    reqSrc.includes('✏️ Editar nombre') && reqSrc.includes("upd(x.key, 'product_id', null)"),
  );
  check(
    'CuentasScreen también sincroniza el concepto y conserva metadatos originales del renglón al modificar ítems desde Por Pagar',
    cxpSrc.includes('sincronizarConceptoCuentaConRequerimiento({') &&
      cxpSrc.includes('...(orig || {}),'),
  );
}

console.log(`\nResultado final: ${passed} pruebas pasaron, ${failed} fallaron.`);
if (failed > 0) process.exit(1);
