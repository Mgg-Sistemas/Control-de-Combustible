// Pruebas unitarias de filtros en ⚡ Compras de Contado / Urgentes (14-dic-2026).
// Ejecutar: node scripts/test-compras-directas-filtros.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);
const cache = new Map();

function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      const target = path.resolve(path.dirname(full), spec);
      const tsPath = target.endsWith('.ts') ? target : `${target}.ts`;
      if (fs.existsSync(tsPath)) return loadTs(tsPath);
    }
    return nodeRequire(spec);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Intl,
    Map,
    Set,
    Number,
    Math,
    String,
    Array,
    Object,
    Boolean,
    Date,
    RegExp,
  });
  cache.set(full, mod.exports);
  return mod.exports;
}

const F = loadTs('src/lib/comprasDirectasFiltros.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Fechas (Caracas UTC-4 y rangos)
check('fechaIsoCompraDirecta convierte UTC a día Caracas',
  F.fechaIsoCompraDirecta({ created_at: '2026-12-14T02:30:00Z' }) === '2026-12-13',
  F.fechaIsoCompraDirecta({ created_at: '2026-12-14T02:30:00Z' }),
);
check('desplazarDiasIso ayer de 2026-12-14 es 2026-12-13', F.desplazarDiasIso('2026-12-14', -1) === '2026-12-13');
check('inicioMesIso de 2026-12-14 es 2026-12-01', F.inicioMesIso('2026-12-14') === '2026-12-01');
check('cumpleFechaCompraDirecta modo dia exacto',
  F.cumpleFechaCompraDirecta('2026-12-13', 'dia', '2026-12-13', '2026-12-13') === true &&
  F.cumpleFechaCompraDirecta('2026-12-12', 'dia', '2026-12-13', '2026-12-13') === false,
);
check('cumpleFechaCompraDirecta rango inclusivo e invertido',
  F.cumpleFechaCompraDirecta('2026-12-10', 'rango', '2026-12-14', '2026-12-08') === true &&
  F.cumpleFechaCompraDirecta('2026-12-07', 'rango', '2026-12-08', '2026-12-14') === false,
);

// 2. Clasificación de moneda / método
check('Detecta BS por CONTADO_META Moneda: VES',
  F.clasificarMonedaCompraDirecta({ note: '[CONTADO_META: Moneda: VES | TotalBs: 5000]' }) === 'BS',
);
check('Detecta ZELLE en nota',
  F.clasificarMonedaCompraDirecta({ note: 'Pagado por Zelle ref 9911' }) === 'ZELLE',
);
check('Detecta USDT en nota',
  F.clasificarMonedaCompraDirecta({ note: 'Transferido en Binance USDT' }) === 'USDT',
);
check('Detecta EFECTIVO $ en nota',
  F.clasificarMonedaCompraDirecta({ note: 'Pagado en efectivo USD caja chica' }) === 'USD_EFECTIVO',
);
check('Detecta MIXTO cuando combina Bs y Zelle',
  F.clasificarMonedaCompraDirecta({ note: 'Base en Zelle + IVA en Bs' }) === 'MIXTO',
);
check('Detecta POR_DEFINIR si no hay pista de moneda',
  F.clasificarMonedaCompraDirecta({ note: 'Repuesto urgente' }) === 'POR_DEFINIR',
);

// 3. Clasificación y conteo de facturas
const listaFac = [
  { factura_url: 'https://x/f1.pdf', note: '' },
  { factura_url: null, note: '' },
  { factura_url: null, note: '[SIN_FACTURA_JUSTIFICADA: Motivo: Caja chica informal | Por: Antoni | Fecha: 2026-12-14]' },
];
const cf = F.contarFacturasComprasDirectas(listaFac, () => null);
check('Conteo de facturas: 3 total, 1 con factura, 1 sin factura, 1 justificada',
  cf.total === 3 && cf.conFactura === 1 && cf.sinFactura === 1 && cf.sinFacturaJustificada === 1,
  JSON.stringify(cf),
);

// 4. Resumen por día
const comprasDia = [
  { created_at: '2026-12-14T14:00:00Z', total: 100, note: '' },
  { created_at: '2026-12-14T16:00:00Z', total: 50, note: '[CONTADO_META: Moneda: VES | TotalBs: 2500]' },
  { created_at: '2026-12-13T15:00:00Z', total: 80, note: '' },
];
const rd = F.resumenComprasDirectasPorDia(comprasDia, '2026-12-14', 50);
check('Resumen del día 14/12 suma 2 compras, $150 y 7500 Bs',
  rd.count === 2 && rd.totalUsd === 150 && rd.totalBs === 7500 && rd.diasRecientes.length === 2,
  JSON.stringify(rd),
);

console.log(`test-compras-directas-filtros: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
