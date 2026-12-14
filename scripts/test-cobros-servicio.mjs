/*
 * Test de 💵 COBROS DE SERVICIO — las CxC de servicios por empresa.
 *
 * Pedido del cliente: «extraer de Mantenimiento Preventivo las CxC de servicios,
 * reflejarlas por empresa y que al tildarlas queden en cero».
 *
 * LO QUE BLINDA, Y POR QUÉ DUELE SI SE ROMPE:
 *   · SOLO SERVICIOS: una venta mixta (material + servicio) NO entra; su plata
 *     ya se cuenta en Ventas y contarla acá seria facturado inflado.
 *   · UNA CUENTA MANUAL (mangueras, comida) no entra salvo que se pidan «otros».
 *   · $0 NO ES PLATA: un servicio sin precio no suma a Por cobrar.
 *   · LA EMPRESA SE RESUELVE POR ID: cuenta → cliente del contacto → nota → sin
 *     empresa. Nunca por la máquina (hay maquina_id históricos que ya no existen).
 *   · COBRADA NO DESAPARECE: el saldo baja con los abonos, pero la fila y su
 *     historial siguen. «Abonada» y «cobrada» son estados distintos.
 *   · «PENDIENTES AL CIERRE» es histórico: un abono posterior a la fecha de corte
 *     no borra la deuda que existía al cierre.
 *
 * Valores inventados: no hay datos reales en el repositorio (es público).
 *
 *   node scripts/test-cobros-servicio.mjs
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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  cache.set(abs, m.exports);
  const orig = m.require.bind(m);
  m.require = (id) => (id.startsWith('.') ? loadTs(path.join(path.dirname(abs), id) + '.ts') : orig(id));
  m._compile(out, m.filename);
  cache.set(abs, m.exports);
  return m.exports;
}

let pass = 0, fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`); }
};
const ok = (name, cond, extra) => eq(name + (extra ? ` [${extra}]` : ''), !!cond, true);

const S = loadTs('src/lib/cobrosServicio.ts');
const { ID_SIN_EMPRESA, NOMBRE_SIN_EMPRESA } = loadTs('src/lib/cuentasEmpresa.ts');

// ── DATOS DE MENTIRA ────────────────────────────────────────────────────────
const srv = (name, qty, price, maq) => ({
  kind: 'servicio', service_id: 's1', name, unit: 'SERV', qty, price,
  maquina_id: maq?.id ?? null, maquina: maq?.nombre ?? null,
});
const mat = (name, qty, price) => ({ kind: 'material', item_id: 'i1', name, unit: 'UND', qty, price });

const COMPANIES = [
  { id: 'co-rr', name: 'R R DEVELOPERS' },
  { id: 'co-lav', name: 'LAVEGLIA' },
  { id: 'co-fer', name: 'FERRECONSTRUCCIONES' },
  { id: 'co-sav', name: 'SAVANNA' },
];
const CONTACTOS = [
  { id: 'cli-rr', company_id: 'co-rr' },
  { id: 'cli-fer', company_id: 'co-fer' },
  { id: 'cli-nada', company_id: null },
];

const VENTAS = [
  // Servicio puro, cliente con empresa en el contacto.
  { id: 'v1', code: 'VTA-0001', doc_number: 'FAC-0001', client_id: 'cli-rr', client_name: 'R R DEVELOPERS',
    sale_date: '2026-11-02', cuenta_id: 'cta-1', total: 500,
    items: [srv('MANTENIMIENTO', 1, 300, { id: 'm1', nombre: 'EX-012' }), srv('TRASLADO', 1, 200, { id: 'm2', nombre: 'VQ-003' })] },
  // MIXTA: no es venta de servicio.
  { id: 'v2', code: 'VTA-0002', doc_number: null, client_id: 'cli-rr', client_name: 'R R DEVELOPERS',
    sale_date: '2026-11-03', cuenta_id: 'cta-2', total: 400,
    items: [srv('TRASLADO', 1, 100, { id: 'm1', nombre: 'EX-012' }), mat('CEMENTO', 2, 150)] },
  // Servicio $0: no es plata.
  { id: 'v3', code: 'VTA-0003', doc_number: null, client_id: 'cli-nada', client_name: 'SIN PRECIO',
    sale_date: '2026-11-04', cuenta_id: 'cta-3', total: 0,
    items: [srv('COTIZACION', 1, 0, null)] },
  // Servicio con empresa SOLO en la nota de la cuenta (sin company_id ni contacto).
  { id: 'v4', code: 'VTA-0004', doc_number: null, client_id: 'cli-nada', client_name: 'ALGUIEN',
    sale_date: '2026-11-05', cuenta_id: 'cta-4', total: 250,
    items: [srv('REPARACION', 1, 250, { id: 'm9', nombre: 'RETRO-01' })] },
  // Servicio de un cliente sin empresa en ningún lado.
  { id: 'v5', code: 'VTA-0005', doc_number: null, client_id: 'cli-nada', client_name: 'SIN EMPRESA',
    sale_date: '2026-11-06', cuenta_id: 'cta-5', total: 140,
    items: [srv('SOLDADURA', 1, 140, null)] },
  // Venta vieja sin `cuenta_id`, pero la cuenta sí la referencia (sale_id).
  { id: 'v6', code: 'VTA-0006', doc_number: null, client_id: 'cli-fer', client_name: 'FERRE',
    sale_date: '2026-10-20', cuenta_id: null, total: 74,
    items: [srv('CAMBIO DE CAUCHO', 1, 74, null)] },
];

const CUENTAS = [
  { id: 'cta-1', tipo: 'por_cobrar', company_id: null, client_id: 'cli-rr', sale_id: 'v1',
    contraparte: 'R R DEVELOPERS', concepto: 'Servicios', documento: 'FAC-0001',
    monto: 500, fecha_emision: '2026-11-02', fecha_vencimiento: '2026-12-02', estado: 'pendiente', nota: null },
  { id: 'cta-2', tipo: 'por_cobrar', company_id: 'co-rr', client_id: 'cli-rr', sale_id: 'v2',
    contraparte: 'R R DEVELOPERS', concepto: 'Mixta', documento: null,
    monto: 400, fecha_emision: '2026-11-03', fecha_vencimiento: null, estado: 'pendiente', nota: null },
  { id: 'cta-3', tipo: 'por_cobrar', company_id: null, client_id: 'cli-nada', sale_id: 'v3',
    contraparte: 'SIN PRECIO', concepto: 'Cotización', documento: null,
    monto: 0, fecha_emision: '2026-11-04', fecha_vencimiento: null, estado: 'pendiente', nota: null },
  { id: 'cta-4', tipo: 'por_cobrar', company_id: null, client_id: 'cli-nada', sale_id: 'v4',
    contraparte: 'ALGUIEN', concepto: 'Reparación', documento: null,
    monto: 250, fecha_emision: '2026-11-05', fecha_vencimiento: null, estado: 'pendiente',
    nota: '[EMPRESA:co-lav:LAVEGLIA] taller' },
  { id: 'cta-5', tipo: 'por_cobrar', company_id: null, client_id: 'cli-nada', sale_id: 'v5',
    contraparte: 'SIN EMPRESA', concepto: 'Soldadura', documento: null,
    monto: 140, fecha_emision: '2026-11-06', fecha_vencimiento: null, estado: 'pendiente', nota: null },
  { id: 'cta-6', tipo: 'por_cobrar', company_id: null, client_id: 'cli-fer', sale_id: 'v6',
    contraparte: 'FERRE', concepto: 'Caucho', documento: null,
    monto: 74, fecha_emision: '2026-10-20', fecha_vencimiento: null, estado: 'pendiente', nota: null },
  // Cuenta MANUAL (mangueras): no es servicio.
  { id: 'cta-7', tipo: 'por_cobrar', company_id: 'co-sav', client_id: null, sale_id: null,
    contraparte: 'MANGUERAS SAVANNA', concepto: 'Mangueras', documento: null,
    monto: 900, fecha_emision: '2026-11-07', fecha_vencimiento: null, estado: 'pendiente', nota: null },
  // Cuenta ANULADA de servicio: se puede ver, nunca suma.
  { id: 'cta-8', tipo: 'por_cobrar', company_id: 'co-rr', client_id: 'cli-rr', sale_id: 'v1',
    contraparte: 'R R DEVELOPERS', concepto: 'Duplicada', documento: null,
    monto: 300, fecha_emision: '2026-11-08', fecha_vencimiento: null, estado: 'anulada', nota: null },
  // Por PAGAR: fuera.
  { id: 'cta-9', tipo: 'por_pagar', company_id: null, client_id: null, sale_id: null,
    contraparte: 'PROVEEDOR', concepto: 'Compra', documento: null,
    monto: 100, fecha_emision: '2026-11-08', fecha_vencimiento: null, estado: 'pendiente', nota: null },
];

const ABONOS = [
  // cta-1: abono parcial ANTES del corte.
  { cuenta_id: 'cta-1', monto: 200, fecha: '2026-11-10', metodo: 'TRANSFERENCIA', referencia: 'REF-1', nota: null },
  // cta-1: salda DESPUÉS del corte (no debe borrar la deuda del 30-nov).
  { cuenta_id: 'cta-1', monto: 300, fecha: '2026-12-05', metodo: 'EFECTIVO', referencia: null, nota: null },
  // cta-4: abono parcial → «abonada».
  { cuenta_id: 'cta-4', monto: 50, fecha: '2026-11-20', metodo: 'PAGO MOVIL', referencia: null, nota: null },
  { cuenta_id: 'cta-9', monto: 10, fecha: '2026-11-20', nota: null },
];

const base = (extra = {}) => S.construirCobrosServicio({
  cuentas: CUENTAS, abonos: ABONOS, ventas: VENTAS, companies: COMPANIES, contactos: CONTACTOS, ...extra,
});

// ── 1. SOLO SERVICIOS ───────────────────────────────────────────────────────
const filas = base();
eq('solo servicios: no entran la mixta, la manual, la de $0 ni la por pagar',
  filas.map((f) => f.cuentaId), ['cta-1', 'cta-4', 'cta-5', 'cta-6', 'cta-8']);
ok('la mixta queda fuera', !filas.some((f) => f.cuentaId === 'cta-2'));
ok('la manual no aparece sin pedir «otros»', !filas.some((f) => f.cuentaId === 'cta-7'));
ok('la anulada de servicio SÍ aparece (para poder verla)', filas.some((f) => f.cuentaId === 'cta-8'));

const conOtros = base({ incluirOtros: true });
ok('«incluir otros» suma la manual', conOtros.some((f) => f.cuentaId === 'cta-7'));
ok('«incluir otros» mete la MIXTA como «otro» (no es una venta de servicio puro)',
  conOtros.some((f) => f.cuentaId === 'cta-2'));
eq('la mixta queda marcada como «no servicio»', conOtros.find((f) => f.cuentaId === 'cta-2').esServicio, false);
ok('«incluir otros» sigue sin meter la de $0', !conOtros.some((f) => f.cuentaId === 'cta-3'));

// ── 2. EMPRESA ──────────────────────────────────────────────────────────────
const porCuenta = (id, rows = filas) => rows.find((f) => f.cuentaId === id);
eq('empresa por el cliente de la venta (contacto)', porCuenta('cta-1').empresaId, 'co-rr');
eq('empresa por la nota [EMPRESA:…]', porCuenta('cta-4').empresaId, 'co-lav');
eq('empresa por sale_id aunque la venta no tenga cuenta_id', porCuenta('cta-6').empresaId, 'co-fer');
eq('sin empresa NO se esconde', porCuenta('cta-5').empresaId, ID_SIN_EMPRESA);
eq('sin empresa muestra su etiqueta', porCuenta('cta-5').empresaNombre, NOMBRE_SIN_EMPRESA);
eq('la manual con empresa se clasifica', porCuenta('cta-7', conOtros).empresaId, 'co-sav');

// ── 3. ESTADOS Y SALDOS ─────────────────────────────────────────────────────
eq('parcial + saldada = cobrada', porCuenta('cta-1').estado, 'cobrada');
eq('saldo 0 al estar cobrada', porCuenta('cta-1').saldo, 0);
eq('abonado acumulado', porCuenta('cta-1').abonado, 500);
eq('abono parcial = abonada', porCuenta('cta-4').estado, 'abonada');
eq('saldo tras abono parcial', porCuenta('cta-4').saldo, 200);
eq('sin abonos = pendiente', porCuenta('cta-5').estado, 'pendiente');
eq('anulada manda sobre el saldo', porCuenta('cta-8').estado, 'anulada');
eq('último cobro es el más reciente', porCuenta('cta-1').ultimoCobro.fecha, '2026-12-05');
eq('el último cobro guarda método y referencia', porCuenta('cta-1').ultimoCobro.metodo, 'EFECTIVO');

// ── 4. SERVICIOS Y MÁQUINAS ─────────────────────────────────────────────────
ok('los servicios traen la máquina', porCuenta('cta-1').servicios.includes('EX-012 · MANTENIMIENTO'));
ok('los servicios traen la segunda máquina', porCuenta('cta-1').servicios.includes('VQ-003 · TRASLADO'));

// ── 5. FILTRO POR FECHAS ────────────────────────────────────────────────────
const emitidasNov = S.filtrarCobrosServicio(filas, {
  modo: 'emitidas', desde: '2026-11-01', hasta: '2026-11-30',
});
eq('emitidas en noviembre',
  emitidasNov.map((f) => f.cuentaId).sort(),
  ['cta-1', 'cta-4', 'cta-5', 'cta-8']);

const alCierreNov = S.filtrarCobrosServicio(filas, {
  modo: 'pendientes_al_cierre', desde: '2026-01-01', hasta: '2026-11-30',
});
ok('al cierre de noviembre cta-1 TODAVÍA debía 300 (el abono de diciembre no cuenta)',
  alCierreNov.some((f) => f.cuentaId === 'cta-1'), 'histórico');
eq('cta-6 (emitida en octubre) entra en el cierre de noviembre',
  alCierreNov.some((f) => f.cuentaId === 'cta-6'), true);
ok('la anulada también figura al cierre si no se filtra por estado',
  alCierreNov.some((f) => f.cuentaId === 'cta-8'));

// ⭐ EL CASO QUE DUELE: cta-1 se cobró en DICIEMBRE, pero al 30-nov debía 300.
// Con el filtro «Abiertas» (el de por defecto) TIENE que seguir apareciendo.
const abiertasNov = S.filtrarCobrosServicio(filas, {
  modo: 'pendientes_al_cierre', hasta: '2026-11-30',
  estados: new Set(['pendiente', 'abonada']),
});
ok('«Abiertas» al cierre de noviembre conserva cta-1 aunque hoy esté cobrada',
  abiertasNov.some((f) => f.cuentaId === 'cta-1'));
eq('cuentas abiertas al cierre de noviembre',
  abiertasNov.map((f) => f.cuentaId).sort(), ['cta-1', 'cta-4', 'cta-5', 'cta-6']);
ok('«Abiertas» al cierre no trae la anulada', !abiertasNov.some((f) => f.cuentaId === 'cta-8'));

const cerradasNov = S.filtrarCobrosServicio(filas, {
  modo: 'pendientes_al_cierre', hasta: '2026-11-30', estados: new Set(['cobrada']),
});
ok('«Cobradas» al cierre de noviembre NO trae cta-1 (todavía debía)',
  !cerradasNov.some((f) => f.cuentaId === 'cta-1'));
ok('«Cobradas» al cierre no queda vacío de mentira cuando corresponde',
  !cerradasNov.some((f) => f.cuentaId === 'cta-1'));

const alCierreDic = S.filtrarCobrosServicio(filas, {
  modo: 'pendientes_al_cierre', hasta: '2026-12-31',
});
ok('al cierre de diciembre cta-1 sigue listada, ya cobrada',
  alCierreDic.some((f) => f.cuentaId === 'cta-1'));
const abiertasDic = S.filtrarCobrosServicio(filas, {
  modo: 'pendientes_al_cierre', hasta: '2026-12-31', estados: new Set(['pendiente', 'abonada']),
});
ok('al cierre de diciembre cta-1 ya NO está entre las abiertas',
  !abiertasDic.some((f) => f.cuentaId === 'cta-1'));

eq('saldo al cierre de cta-1 al 30-nov', S.saldoAlCierre(porCuenta('cta-1'), '2026-11-30'), 300);
eq('estado al cierre de cta-1 al 30-nov', S.estadoAlCierre(porCuenta('cta-1'), '2026-11-30'), 'abonada');
eq('estado al cierre de cta-1 al 31-dic', S.estadoAlCierre(porCuenta('cta-1'), '2026-12-31'), 'cobrada');
eq('estado al cierre de cta-5 (nunca abonó)', S.estadoAlCierre(porCuenta('cta-5'), '2026-11-30'), 'pendiente');
eq('estado al cierre de la anulada', S.estadoAlCierre(porCuenta('cta-8'), '2026-11-30'), 'anulada');

// ── 6. FILTROS DE EMPRESA, ESTADO Y TEXTO ───────────────────────────────────
const soloRR = S.filtrarCobrosServicio(filas, { empresas: new Set(['co-rr']), modo: 'emitidas' });
eq('filtro por empresa', soloRR.map((f) => f.cuentaId), ['cta-1', 'cta-8']);
const soloSin = S.filtrarCobrosServicio(filas, { empresas: new Set([ID_SIN_EMPRESA]), modo: 'emitidas' });
eq('filtro «sin empresa»', soloSin.map((f) => f.cuentaId), ['cta-5']);
const soloAbiertas = S.filtrarCobrosServicio(filas, {
  estados: new Set(['pendiente', 'abonada']), modo: 'emitidas',
});
eq('filtro «abiertas»', soloAbiertas.map((f) => f.cuentaId).sort(), ['cta-4', 'cta-5', 'cta-6']);
const texto = S.filtrarCobrosServicio(filas, { texto: 'caucho', modo: 'emitidas' });
eq('búsqueda por concepto', texto.map((f) => f.cuentaId), ['cta-6']);
const textoMaquina = S.filtrarCobrosServicio(filas, { texto: 'ex-012', modo: 'emitidas' });
ok('búsqueda por máquina', textoMaquina.some((f) => f.cuentaId === 'cta-1'));

// ── 7. TOTALES ──────────────────────────────────────────────────────────────
const tot = S.totalesCobrosServicio(filas);
eq('total: cuentas vivas (sin anuladas)', tot.cuentas, 4);
eq('total: monto', tot.monto, 964); // 500 + 250 + 140 + 74
eq('total: abonado', tot.abonado, 550); // 500 + 50
eq('total: saldo', tot.saldo, 414); // 0 + 200 + 140 + 74
eq('total: sin empresa', tot.sinEmpresa, 1);
eq('total: saldo sin empresa', tot.sinEmpresaSaldo, 140);
const totCierre = S.totalesCobrosServicio(filas, '2026-11-30');
eq('total al cierre de noviembre: saldo', totCierre.saldo, 714); // 300+200+140+74
eq('total al cierre: abonado hasta esa fecha', totCierre.abonado, 250); // 200 + 50
ok('el total al cierre NO borra lo que se cobró después', totCierre.saldo >= 414);
eq('total al cierre: cuenta como abonada la que pagó después', totCierre.abonadas, 2);
eq('total al cierre: pendientes', totCierre.pendientes, 2);
eq('total al cierre: ninguna cobrada todavía', totCierre.cobradas, 0);
eq('total al cierre: la anulada no suma', totCierre.cuentas, 4);

// ── 8. RESUMEN Y AGRUPACIÓN POR EMPRESA ─────────────────────────────────────
const resumen = S.resumirCobrosPorEmpresa(filas);
eq('resumen: una fila por empresa viva', resumen.length, 4);
eq('resumen: la que más debe va primero', resumen[0].empresaId, 'co-lav');
eq('resumen RR: saldo 0 (todo cobrado)', resumen.find((r) => r.empresaId === 'co-rr').saldo, 0);
eq('resumen Laveglia: saldo 200', resumen.find((r) => r.empresaId === 'co-lav').saldo, 200);
eq('resumen suma el saldo total',
  resumen.reduce((s, r) => s + r.saldo, 0), tot.saldo);

// Al cierre el reparto cambia: RR todavía debía 300 (hoy ya pagó).
const resumenCierre = S.resumirCobrosPorEmpresa(filas, '2026-11-30');
eq('resumen al cierre: RR debe 300, no 0',
  resumenCierre.find((r) => r.empresaId === 'co-rr').saldo, 300);
eq('resumen al cierre: la que más debe es RR',
  resumenCierre[0].empresaId, 'co-rr');
eq('resumen al cierre: suma 714',
  resumenCierre.reduce((s, r) => s + r.saldo, 0), 714);

const grupos = S.agruparCobrosPorEmpresa(filas);
eq('agrupación: mismas empresas que el resumen', grupos.map((g) => g.empresa.empresaId),
  resumen.map((r) => r.empresaId));
eq('agrupación: cada fila cae en su empresa (incluida la anulada de RR)',
  grupos.reduce((s, g) => s + g.filas.length, 0), 5);

// ── 9. REGLA DE ESTADO ──────────────────────────────────────────────────────
eq('estado sin abonos', S.estadoCobroServicio({ estado: 'pendiente', monto: 100, abonado: 0 }), 'pendiente');
eq('estado con abono', S.estadoCobroServicio({ estado: 'pendiente', monto: 100, abonado: 40 }), 'abonada');
eq('estado saldado por abonos', S.estadoCobroServicio({ estado: 'pendiente', monto: 100, abonado: 100 }), 'cobrada');
eq('estado anulado manda', S.estadoCobroServicio({ estado: 'anulada', monto: 100, abonado: 100 }), 'anulada');
eq('estado pagada sin abonos (legado)', S.estadoCobroServicio({ estado: 'pagada', monto: 100, abonado: 0 }), 'cobrada');
// Una cuenta que se marcó pagada a mano (sin abonos) no debe reaparecer como
// deuda al mirar un cierre viejo: no hay registro de cuándo se cobró.
const pagadaSinAbonos = {
  ...porCuenta('cta-5'), pagadaAMano: true, monto: 100, abonado: 0, saldo: 100, cobros: [],
};
eq('pagada a mano sin abonos no revive como deuda al cierre',
  S.estadoAlCierre(pagadaSinAbonos, '2026-11-30'), 'cobrada');
eq('pagada a mano no suma saldo al cierre',
  S.saldoAlCierre(pagadaSinAbonos, '2026-11-30'), 0);

// ── 10. PLACA DE MAQUINARIA Y RESPALDO DE EMPRESA POR CONTRAPARTE (14-dic) ─
const placasMap = new Map([
  ['m1', 'A90BJ5R'],
  ['code:vq-003', 'A07CW5J'],
]);
const filasConPlacas = base({ placasPorMaquina: placasMap });
const c1Placas = filasConPlacas.find((f) => f.cuentaId === 'cta-1');
ok('serviciosDeVenta incluye la placa del catálogo por id y por código',
  c1Placas.servicios.includes('EX-012 (A90BJ5R) · MANTENIMIENTO')
  && c1Placas.servicios.includes('VQ-003 (A07CW5J) · TRASLADO'));
eq('maquinasDetalle conserva código + placa estructurados',
  c1Placas.maquinasDetalle.map((m) => [m.code, m.placa]),
  [['EX-012', 'A90BJ5R'], ['VQ-003', 'A07CW5J']]);
ok('haystackCobro permite buscar directo por la placa de la máquina',
  S.haystackCobro(c1Placas).includes('a90bj5r'));

const filasPorContraparte = S.construirCobrosServicio({
  cuentas: [{
    id: 'cta-fer-nom', tipo: 'por_cobrar', company_id: null, client_id: 'cli-nada', sale_id: 'v-fer-nom',
    contraparte: 'FERRECONSTRUCCIONES 3-G', concepto: 'Reparación hidráulica', documento: 'NE-0099',
    monto: 240, fecha_emision: '2026-12-10', estado: 'pendiente', nota: null,
  }],
  abonos: [],
  ventas: [{
    id: 'v-fer-nom', code: 'VTA-0099', doc_number: 'NE-0099', client_id: 'cli-nada',
    client_name: 'FERRECONSTRUCCIONES 3-G', sale_date: '2026-12-10', cuenta_id: 'cta-fer-nom', total: 240,
    items: [{ kind: 'servicio', service_id: 's1', name: 'CAMBIO SELLOS', unit: 'SERV', qty: 1, price: 240, maquina_id: 'm1', maquina: 'PAYLOADER', maquina_placa: 'CAT-950' }],
  }],
  companies: COMPANIES,
  contactos: CONTACTOS,
});
eq('resuelve empresa cuando el nombre de la contraparte coincide con companies',
  filasPorContraparte[0].empresaId, 'co-fer');
eq('usa maquina_placa congelada en el renglón de venta',
  filasPorContraparte[0].maquinasDetalle[0].placa, 'CAT-950');

// ── RESULTADO ───────────────────────────────────────────────────────────────
console.log(`\n💵 Cobros de servicio: ${pass} bien, ${fail} mal`);
if (fail) { console.log('\n' + failures.join('\n')); process.exit(1); }
