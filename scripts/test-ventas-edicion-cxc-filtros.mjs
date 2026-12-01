import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const moduleCache = new Map();

function loadTs(relPath) {
  const full = path.resolve(root, relPath);
  if (moduleCache.has(full)) return moduleCache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: full,
  });
  const mod = { exports: {} };
  moduleCache.set(full, mod.exports);
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      const base = path.resolve(path.dirname(full), spec);
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return loadTs(path.relative(root, cand));
        }
      }
    }
    throw new Error(`No se pudo resolver ${spec} desde ${relPath}`);
  };
  const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', outputText);
  fn(mod.exports, localRequire, mod, full, path.dirname(full));
  moduleCache.set(full, mod.exports);
  return mod.exports;
}

let pass = 0;
let fail = 0;
function check(label, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    console.error(`  ✗ ${label}\n    ${e.message}`);
  }
}

const ventas = loadTs('src/lib/ventas.ts');
const ventaServicios = loadTs('src/lib/ventaServicios.ts');

// 1. Estado de cobranza derivado de Por Cobrar -> Ventas
check('estadoCobranzaVenta clasifica contado, sin_enviar, pendiente, abonada, pagada y anulada', () => {
  assert.equal(typeof ventas.estadoCobranzaVenta, 'function');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'contado', doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'contado');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'credito', cuenta_id: null, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'sin_enviar');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'pendiente', total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'pendiente');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'abonada', cxc_abonado: 40, cxc_saldo: 60, total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'abonada');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'pagada', cxc_abonado: 100, cxc_saldo: 0, total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'pagada');
  assert.equal(ventas.estadoCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'anulada', total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' }), 'anulada');
});

check('etiquetaCobranzaVenta muestra texto claro de abono, saldo, cobrada y contado', () => {
  assert.equal(typeof ventas.etiquetaCobranzaVenta, 'function');
  const ab = ventas.etiquetaCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'abonada', cxc_abonado: 40, cxc_saldo: 60, total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' });
  assert.match(ab, /Abonad/i);
  assert.match(ab, /40/);
  assert.match(ab, /60/);

  const pg = ventas.etiquetaCobranzaVenta({ condicion: 'credito', cuenta_id: 'c1', cxc_estado: 'pagada', total: 100, doc_kind: 'nota_entrega', client_name: 'A', sale_date: '2026-12-01' });
  assert.match(pg, /Cobrad/i);
});

// 2. Filtros y búsqueda avanzada en Ventas (incluye cobranza y máquinas)
const muestra = [
  { id: 'v1', code: 'VTA-0001', doc_kind: 'nota_entrega', doc_number: 'NE-0001', client_id: 'cli1', client_name: 'TECNOASFALTO', sale_date: '2026-11-27', condicion: 'contado', payment_method: 'transferencia', total: 70, total_bs: 3500, items: [{ kind: 'material', name: 'Manguera R2', qty: 1, price: 70 }] },
  { id: 'v2', code: 'VTA-0002', doc_kind: 'factura', doc_number: 'FAC-0001', client_id: 'cli2', client_name: 'FERRECONSTRUCCIONES', sale_date: '2026-11-28', condicion: 'credito', cuenta_id: 'c2', cxc_estado: 'pendiente', cxc_saldo: 240, total: 240, total_bs: 12000, items: [{ kind: 'servicio', name: 'Soldadura', maquina: 'JUMBO 320', maquina_placa: 'A11BC2D', qty: 1, price: 240 }] },
  { id: 'v3', code: 'VTA-0003', doc_kind: 'nota_entrega', doc_number: 'NE-0002', client_id: 'cli2', client_name: 'FERRECONSTRUCCIONES', sale_date: '2026-11-29', condicion: 'credito', cuenta_id: 'c3', cxc_estado: 'abonada', cxc_abonado: 100, cxc_saldo: 40, total: 140, total_bs: 7000, items: [{ kind: 'material', name: 'Aceite 15W40', qty: 2, price: 70 }] },
  { id: 'v4', code: 'VTA-0004', doc_kind: 'nota_entrega', doc_number: 'NE-0003', client_id: 'cli3', client_name: 'ALBERTO SALAZAR', sale_date: '2026-11-30', condicion: 'credito', cuenta_id: 'c4', cxc_estado: 'pagada', cxc_abonado: 412, cxc_saldo: 0, total: 412, total_bs: 20600, items: [] },
  { id: 'v5', code: 'VTA-0005', doc_kind: 'nota_entrega', doc_number: 'NE-0004', client_id: 'cli3', client_name: 'ALBERTO SALAZAR', sale_date: '2026-12-01', condicion: 'credito', cuenta_id: null, total: 80, total_bs: 4000, items: [] },
];

check('filtrarVentas filtra por estado de cobranza (por_cobrar_abierta, abonada, cobrada, sin_enviar) y busca por placa/máquina', () => {
  assert.deepEqual(ventas.filtrarVentas(muestra, { cobranza: 'por_cobrar_abierta' }).map((x) => x.id), ['v2', 'v3']);
  assert.deepEqual(ventas.filtrarVentas(muestra, { cobranza: 'abonada' }).map((x) => x.id), ['v3']);
  assert.deepEqual(ventas.filtrarVentas(muestra, { cobranza: 'cobrada' }).map((x) => x.id), ['v4']);
  assert.deepEqual(ventas.filtrarVentas(muestra, { cobranza: 'sin_enviar' }).map((x) => x.id), ['v5']);
  assert.deepEqual(ventas.filtrarVentas(muestra, { texto: 'A11BC2D' }).map((x) => x.id), ['v2']);
});

// 3. Selección múltiple y clasificación para enviar a Por Cobrar
check('resumenSeleccionVentas separa crédito sin enviar, contado convertibles y ya activas en Por cobrar', () => {
  assert.equal(typeof ventas.resumenSeleccionVentas, 'function');
  const sel = new Set(['v1', 'v2', 'v5']);
  const r = ventas.resumenSeleccionVentas(muestra, sel);
  assert.equal(r.cantidad, 3);
  assert.equal(r.totalUsd, 390);
  assert.deepEqual(r.creditoSinEnviarIds, ['v5']);
  assert.deepEqual(r.contadoIds, ['v1']);
  assert.deepEqual(r.yaActivasIds, ['v2']);
});

// 4. Verificación en pantallas (VentasScreen, VentaServiciosTab, CuentasScreen)
const srcVentas = fs.readFileSync(path.resolve(root, 'src/screens/VentasScreen.tsx'), 'utf8');
const srcServicios = fs.readFileSync(path.resolve(root, 'src/components/VentaServiciosTab.tsx'), 'utf8');
const srcCuentas = fs.readFileSync(path.resolve(root, 'src/screens/CuentasScreen.tsx'), 'utf8');

check('VentasScreen permite editar venta, seleccionar varias, buscar/filtrar y enviar a Por cobrar', () => {
  assert.match(srcVentas, /enviar_ventas_a_por_cobrar/);
  assert.match(srcVentas, /Editar venta/);
  assert.match(srcVentas, /Seleccionar visibles|seleccionadas/i);
});

check('VentaServiciosTab también permite editar venta de servicio y refleja estado de Por cobrar', () => {
  assert.match(srcServicios, /Editar venta de servicio/);
  assert.match(srcServicios, /etiquetaCobranzaVenta/);
});

check('CuentasScreen resuelve el nombre de client_id desde contactos en Por cobrar y permite editar cuentas nacidas en Ventas', () => {
  assert.match(srcCuentas, /c\.client_id/);
});

// 5. Los 5 estados seleccionables en Ventas (Contado, Crédito, Por cobrar, Abonada, Cobrada)
check('ESTADOS_VENTA_SELECCIONABLES expone los 5 estados exactos y estadoSeleccionableDeVenta mapea cada venta', () => {
  assert.deepEqual(
    ventas.ESTADOS_VENTA_SELECCIONABLES.map((x) => x.key),
    ['contado', 'credito', 'por_cobrar', 'abonada', 'cobrada'],
  );
  assert.equal(ventas.estadoSeleccionableDeVenta(muestra[0]), 'contado');
  assert.equal(ventas.estadoSeleccionableDeVenta(muestra[1]), 'por_cobrar');
  assert.equal(ventas.estadoSeleccionableDeVenta(muestra[2]), 'abonada');
  assert.equal(ventas.estadoSeleccionableDeVenta(muestra[3]), 'cobrada');
  assert.equal(ventas.estadoSeleccionableDeVenta(muestra[4]), 'credito');
  assert.equal(
    ventas.estadoSeleccionableDeVenta({
      condicion: 'credito',
      cxc_estado: 'sin_enviar',
      cuenta_id: null,
      doc_kind: 'nota_entrega',
      client_name: 'X',
      sale_date: '2026-12-01',
    }),
    'credito',
  );
});

check('validarEstadoSeleccionableVenta y camposBaseEstadoVenta validan cliente, abono parcial y envio diferido vs inmediato', () => {
  assert.equal(ventas.validarEstadoSeleccionableVenta({ estado: 'contado', tieneCliente: false, totalUsd: 100 }), null);
  assert.match(ventas.validarEstadoSeleccionableVenta({ estado: 'credito', tieneCliente: false, totalUsd: 100 }) || '', /cliente/i);
  assert.match(ventas.validarEstadoSeleccionableVenta({ estado: 'abonada', tieneCliente: true, totalUsd: 100, montoAbono: 0 }) || '', /monto abonado/i);
  assert.match(ventas.validarEstadoSeleccionableVenta({ estado: 'abonada', tieneCliente: true, totalUsd: 100, montoAbono: 100 }) || '', /Cobrada/i);
  assert.equal(ventas.validarEstadoSeleccionableVenta({ estado: 'abonada', tieneCliente: true, totalUsd: 100, montoAbono: 40 }), null);
  assert.equal(ventas.validarEstadoSeleccionableVenta({ estado: 'cobrada', tieneCliente: true, totalUsd: 100 }), null);

  const bCred = ventas.camposBaseEstadoVenta('credito', 'efectivo_usd');
  assert.equal(bCred.condicion, 'credito');
  assert.equal(bCred.cxc_estado, 'sin_enviar');
  assert.equal(bCred.requiereSyncEstadoRpc, false);

  const bPorCobrar = ventas.camposBaseEstadoVenta('por_cobrar', 'efectivo_usd');
  assert.equal(bPorCobrar.condicion, 'credito');
  assert.equal(bPorCobrar.requiereSyncEstadoRpc, true);
});

check('contarPorFiltroCobranza y filtrarVentasServicio cuentan y filtran los mismos estados en Ventas y Servicios', () => {
  const c = ventas.contarPorFiltroCobranza(muestra);
  assert.deepEqual(c, {
    todas: 5,
    contado: 1,
    credito: 4,
    por_cobrar_abierta: 2,
    abonada: 1,
    cobrada: 1,
    sin_enviar: 1,
  });
  assert.deepEqual(ventaServicios.filtrarVentasServicio(muestra, { cobranza: 'por_cobrar_abierta' }).map((x) => x.id), ['v2']);
  assert.deepEqual(ventaServicios.filtrarVentasServicio(muestra, { cobranza: 'cobrada' }).map((x) => x.id), []);
});

const srcEstadoModal = fs.readFileSync(path.resolve(root, 'src/components/VentaEstadoModal.tsx'), 'utf8');
check('VentasScreen, VentaServiciosTab y VentaEstadoModal cablean los 5 estados y aplicar_estado_venta sin ScrollView horizontal rígido', () => {
  assert.match(srcEstadoModal, /ESTADOS_VENTA_SELECCIONABLES/);
  assert.match(srcVentas, /SelectorEstadoVentaInline/);
  assert.match(srcVentas, /VentaEstadoModal/);
  assert.match(srcVentas, /aplicar_estado_venta/);
  assert.match(srcVentas, /Cambiar estado/);
  assert.match(srcServicios, /SelectorEstadoVentaInline/);
  assert.match(srcServicios, /VentaEstadoModal/);
  assert.match(srcServicios, /aplicar_estado_venta/);
  assert.doesNotMatch(srcVentas, /<ScrollView\s+horizontal/);
  assert.doesNotMatch(srcServicios, /<ScrollView\s+horizontal/);
});

console.log(`test-ventas-edicion-cxc-filtros: ${pass} pasaron, ${fail} fallaron.`);
if (fail > 0) process.exit(1);
