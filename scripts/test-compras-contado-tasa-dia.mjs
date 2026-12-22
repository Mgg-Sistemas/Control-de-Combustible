// Pruebas unitarias de actualización automática de tasa BCV del día en Compras de Contado
// sin alterar registros históricos ya pagados/cerrados (22-dic-2026).
// Ejecutar: node scripts/test-compras-contado-tasa-dia.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function loadTs(relOrAbsPath) {
  let full = path.resolve(relOrAbsPath);
  if (!fs.existsSync(full) && fs.existsSync(`${full}.ts`)) full = `${full}.ts`;
  if (cache.has(full)) return cache.get(full).exports;
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  cache.set(full, mod);
  const localRequire = (spec) => {
    if (spec.startsWith('.')) return loadTs(path.resolve(path.dirname(full), spec));
    throw new Error(`Unexpected external import in test: ${spec}`);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Map,
    Set,
    String,
    Array,
    Object,
    Boolean,
    Number,
    Math,
    RegExp,
    Date,
    JSON,
  });
  return mod.exports;
}

const CD = loadTs('src/lib/comprasDirectas.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1) Compra cargada en USD guarda price_bs de referencia -> NO debe detectarse falsamente como VES
{
  const lineaUsd = CD.normalizarRenglonCompraContado(
    { description: 'ACEITE HIDRAULICO', qty: 2, unit: 'PAILA', price: 50 },
    'USD',
    930,
  );
  check('normalizarRenglonCompraContado en USD guarda currency=USD y price_bs de referencia',
    lineaUsd.currency === 'USD' && lineaUsd.price === 50 && lineaUsd.price_bs === 46500 && lineaUsd.total_bs === 93000,
    JSON.stringify(lineaUsd),
  );
  check('esCompraContadoEnVes devuelve false para compra USD aunque tenga price_bs > 0',
    CD.esCompraContadoEnVes({ moneda: 'USD' }, [lineaUsd]) === false &&
      CD.esCompraContadoEnVes(null, [lineaUsd]) === false,
  );
  check('esCompraContadoEnVes devuelve true para compra realmente en VES',
    CD.esCompraContadoEnVes({ moneda: 'VES' }, [lineaUsd]) === true &&
      CD.esCompraContadoEnVes(null, [{ ...lineaUsd, currency: 'VES' }]) === true,
  );
}

// 2) Compra ABIERTA (pendiente / abonada) creada ayer a Bs 930/$ -> hoy con BCV Bs 947,40/$ DEBE actualizarse
{
  const lineaAyer = CD.normalizarRenglonCompraContado(
    { description: 'FILTRO ACEITE', qty: 1, unit: 'UND', price: 100 },
    'USD',
    930,
  );
  const notaAyer = CD.inyectarContadoMetaEnNota('COMPRA DE PRUEBA', {
    moneda: 'USD',
    tasaBcv: 930,
    totalBs: 107880, // 116 USD * 930
  });
  const compraAbierta = {
    id: 'cd-1',
    code: 'CD-0300',
    supplier_id: 'sup-1',
    items: [lineaAyer],
    total: 116, // 100 + 16% IVA
    alicuota_iva: 16,
    note: notaAyer,
    created_at: '2026-12-21T14:00:00Z',
  };
  const suppliers = [{ id: 'sup-1', name: 'PROVEEDOR DEMO' }];

  const tasaResAbierta = CD.resolverTasaCompraContado({
    situacion: 'pendiente',
    moneda: 'USD',
    totalUsd: 116,
    meta: CD.extraerContadoMeta(notaAyer),
    items: compraAbierta.items,
    tasaBcvHoy: 947.4,
    fechaTasaHoy: '2026-12-22',
    fechaCompra: compraAbierta.created_at,
  });
  check('Compra pendiente actualiza a tasa BCV vigente de hoy (947,40) y fecha 2026-12-22',
    tasaResAbierta.usaTasaHoy === true &&
      tasaResAbierta.tasaEfectiva === 947.4 &&
      tasaResAbierta.fechaTasa === '2026-12-22' &&
      tasaResAbierta.totalBs === 109898.4,
    JSON.stringify(tasaResAbierta),
  );

  const desgAbierta = CD.desgloseProveedoresDeCompraContado({
    compra: compraAbierta,
    suppliers,
    tasaBcvHoy: 947.4,
    esHistorica: false,
  });
  check('desgloseProveedoresDeCompraContado en compra abierta USD usa tasa de hoy (947,40) y Bs 109.898,40',
    desgAbierta.tasaEfectiva === 947.4 &&
      desgAbierta.totalAPagarUsd === 116 &&
      desgAbierta.totalAPagarBs === 109898.4 &&
      desgAbierta.grupos[0].totalBs === 109898.4,
    JSON.stringify({ tasa: desgAbierta.tasaEfectiva, bs: desgAbierta.totalAPagarBs, gBs: desgAbierta.grupos[0]?.totalBs }),
  );
}

// 3) Compra HISTÓRICA YA PAGADA / CERRADA -> conserva intacta su tasa original (930) y sus Bs originales
{
  const lineaVesPagada = CD.normalizarRenglonCompraContado(
    { description: 'CORREA', qty: 1, unit: 'UND', price: 0, price_bs: 93000, total_bs: 93000 },
    'VES',
    930,
  );
  const notaPagada = CD.inyectarContadoMetaEnNota('COMPRA PAGADA AYER', {
    moneda: 'VES',
    tasaBcv: 930,
    totalBs: 107880,
  });
  const compraPagada = {
    id: 'cd-2',
    code: 'CD-0299',
    supplier_id: 'sup-1',
    items: [lineaVesPagada],
    total: 116,
    alicuota_iva: 16,
    note: notaPagada,
    created_at: '2026-12-21T10:00:00Z',
  };
  const suppliers = [{ id: 'sup-1', name: 'PROVEEDOR DEMO' }];

  const tasaResPagada = CD.resolverTasaCompraContado({
    situacion: 'pagada',
    moneda: 'VES',
    totalUsd: 116,
    meta: CD.extraerContadoMeta(notaPagada),
    items: compraPagada.items,
    tasaBcvHoy: 947.4,
    fechaTasaHoy: '2026-12-22',
    fechaCompra: compraPagada.created_at,
  });
  check('Compra pagada conserva su tasa histórica (930), fecha original (2026-12-21) y Bs 107.880,00',
    tasaResPagada.esHistorica === true &&
      tasaResPagada.usaTasaHoy === false &&
      tasaResPagada.tasaEfectiva === 930 &&
      tasaResPagada.fechaTasa === '2026-12-21' &&
      tasaResPagada.totalBs === 107880,
    JSON.stringify(tasaResPagada),
  );

  const desgPagada = CD.desgloseProveedoresDeCompraContado({
    compra: compraPagada,
    suppliers,
    tasaBcvHoy: 947.4,
    esHistorica: true,
  });
  check('desgloseProveedoresDeCompraContado en compra pagada NO altera Bs ni tasa histórica',
    desgPagada.tasaEfectiva === 930 && desgPagada.totalAPagarBs === 107880,
    JSON.stringify({ tasa: desgPagada.tasaEfectiva, bs: desgPagada.totalAPagarBs }),
  );
}

// 4) Recálculo de Subtotal, IVA 16% y Total al actualizar tasa en USD y en VES
{
  const itemsUsd = [{ description: 'BATERIA', qty: 2, unit: 'UND', price: 100 }];
  const resUsdHoy = CD.calcularResumenCompraContado(itemsUsd, 'USD', 947.4, 16);
  check('calcularResumenCompraContado en USD recalcula Subtotal, IVA 16% y Total a tasa 947,40',
    resUsdHoy.subtotalUsd === 200 &&
      resUsdHoy.ivaUsd === 32 &&
      resUsdHoy.totalUsd === 232 &&
      resUsdHoy.subtotalBs === 189480 &&
      resUsdHoy.ivaBs === 30316.8 &&
      resUsdHoy.totalBs === 219796.8,
    JSON.stringify(resUsdHoy),
  );

  const itemsVes = [{ description: 'REPUESTO', qty: 1, unit: 'UND', price: 0, price_bs: 94740, total_bs: 94740 }];
  const resVesHoy = CD.calcularResumenCompraContado(itemsVes, 'VES', 947.4, 16);
  check('calcularResumenCompraContado en VES recalcula USD exacto a tasa 947,40',
    resVesHoy.subtotalUsd === 100 &&
      resVesHoy.ivaUsd === 16 &&
      resVesHoy.totalUsd === 116 &&
      resVesHoy.totalBs === 109898.4,
    JSON.stringify(resVesHoy),
  );
}

console.log(`test-compras-contado-tasa-dia: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
