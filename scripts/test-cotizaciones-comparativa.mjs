import assert from 'node:assert';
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
const loadTs = (srcPath) => {
  if (cache.has(srcPath)) return cache.get(srcPath);
  const out = ts.transpileModule(fs.readFileSync(srcPath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText;
  const m = new Module(srcPath);
  m.filename = srcPath;
  m.paths = Module._nodeModulePaths(path.dirname(srcPath));
  cache.set(srcPath, m.exports);
  const origRequire = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const resolved = path.resolve(path.dirname(srcPath), id);
      const candidates = [resolved, `${resolved}.ts`, `${resolved}.tsx`, `${resolved}.js`];
      for (const c of candidates) {
        if (fs.existsSync(c) && !fs.statSync(c).isDirectory()) {
          return loadTs(c);
        }
      }
    }
    if (id === 'expo-print' || id === 'expo-sharing') return {};
    if (id === 'react-native') return { Platform: { OS: 'web' } };
    return origRequire(id);
  };
  m._compile(out, srcPath);
  return m.exports;
};

const cotMod = loadTs(path.join(ROOT, 'src/lib/cotizaciones.ts'));
const expMod = loadTs(path.join(ROOT, 'src/lib/requerimientoExpediente.ts'));

const {
  resolverCotizacionesCompra,
  resumirComparativaCotizaciones,
  aplicarCotizacionGanadoraARequerimiento,
  empaquetarCotizacionesEnTexto,
  extraerCotizacionesDeTexto,
  limpiarTextoDeCotizaciones,
} = cotMod;

const { expedienteCompletoHtml, limpiarObservacionesUsuario } = expMod;

let ok = 0;
const test = (name, fn) => {
  fn();
  ok += 1;
  console.log(`  ✅ ${name}`);
};

console.log('🧪 Pruebas de Cotizaciones Comparativas (2+ ofertas en Requerimiento y Por Pagar)...');

const suppliers = [
  { id: 'sup-1', name: 'REPUESTOS EL SOL C.A.', rif: 'J-11111111-1' },
  { id: 'sup-2', name: 'SUMINISTROS VARGAS C.A.', rif: 'J-22222222-2' },
  { id: 'sup-3', name: 'IMPORTADORA CARACAS C.A.', rif: 'J-33333333-3' },
];

test('1. Requerimiento nuevo sin precios ($0) devuelve 0 cotizaciones y aviso sin bloqueo', () => {
  const cots = resolverCotizacionesCompra({
    req: {
      id: 'r0',
      code: 'REQ-0100',
      items: [{ name: 'FILTRO DE ACEITE', qty: 2, est_price: 0, currency: 'USD' }],
      observaciones: null,
    },
    suppliers,
    rateBcv: 50,
  });
  assert.strictEqual(cots.length, 0);
  const res = resumirComparativaCotizaciones(cots, 50);
  assert.strictEqual(res.totalCotizaciones, 0);
  assert.strictEqual(res.cumpleMinimoDos, false);
  assert.strictEqual(res.etiquetaBadge, '⚠️ Sin cotizaciones');
});

test('2. Compra con 1 solo proveedor/precio activo sintetiza oferta base y muestra "⚠️ 1 sola cotización"', () => {
  const cots = resolverCotizacionesCompra({
    req: {
      id: 'r1',
      code: 'REQ-0101',
      supplier_id: 'sup-1',
      items: [{ name: 'BATERIA 1100 AMP', qty: 2, est_price: 120, price_usd: 120, currency: 'USD' }],
      observaciones: 'Compra para retroexcavadora',
    },
    suppliers,
    rateBcv: 50,
  });
  assert.strictEqual(cots.length, 1);
  assert.strictEqual(cots[0].supplier_name, 'REPUESTOS EL SOL C.A.');
  assert.strictEqual(cots[0].price_usd_equiv, 240);
  assert.strictEqual(cots[0].is_selected, true);

  const res = resumirComparativaCotizaciones(cots, 50);
  assert.strictEqual(res.totalCotizaciones, 1);
  assert.strictEqual(res.cumpleMinimoDos, false);
  assert.strictEqual(res.estadoBadge, 'una_sola');
  assert.strictEqual(res.etiquetaBadge, '⚠️ 1 sola cotización');
});

test('3. Comparativa con 3 cotizaciones multi-moneda (USD, VES y EUR) ordena, identifica más favorable y ahorro', () => {
  const cots = [
    {
      id: 'c-cara',
      supplier_id: 'sup-3',
      supplier_name: 'IMPORTADORA CARACAS C.A.',
      price: 300,
      currency: 'USD',
      price_usd_equiv: 300,
      is_selected: false,
    },
    {
      id: 'c-ves',
      supplier_id: 'sup-2',
      supplier_name: 'SUMINISTROS VARGAS C.A.',
      price: 11000, // a tasa 50 => $220 USD (la más económica)
      currency: 'VES',
      exchange_rate: 50,
      price_usd_equiv: 220,
      is_selected: true,
      file_url: 'https://storage.test/cot-vargas.pdf',
      file_name: 'cot-vargas.pdf',
    },
    {
      id: 'c-eur',
      supplier_id: 'sup-1',
      supplier_name: 'REPUESTOS EL SOL C.A.',
      price: 250, // tasa 0.90909 -> $275 USD
      currency: 'EUR',
      exchange_rate: 0.9090909,
      price_usd_equiv: 275,
      is_selected: false,
    },
  ];

  const res = resumirComparativaCotizaciones(cots, 50);
  assert.strictEqual(res.totalCotizaciones, 3);
  assert.strictEqual(res.cumpleMinimoDos, true);
  assert.strictEqual(res.etiquetaBadge, '⚖️ 3 cotizaciones');
  assert.strictEqual(res.masFavorable.cotizacion.id, 'c-ves');
  assert.strictEqual(res.seleccionada.cotizacion.id, 'c-ves');
  // Orden: elegida primero ('c-ves' $220), luego 'c-eur' (~$275), luego 'c-cara' ($300)
  assert.deepStrictEqual(
    res.ofertas.map((o) => o.cotizacion.id),
    ['c-ves', 'c-eur', 'c-cara']
  );
  assert.strictEqual(res.ahorroVsMasCaraUsd, 80); // $300 - $220
  assert.strictEqual(res.ofertas[0].archivos.length, 1);
  assert.strictEqual(res.ofertas[2].diferenciaVsFavorableUsd, 80);
});

test('4. Unifica presupuestos cargados por ítem (it.cotizaciones) con la oferta activa del proveedor ganador', () => {
  const cots = resolverCotizacionesCompra({
    req: {
      id: 'r2',
      code: 'REQ-0102',
      supplier_id: 'sup-1',
      items: [
        {
          name: 'CORREA ALTERNADOR',
          qty: 2,
          unit: 'UND',
          est_price: 25,
          price_usd: 25,
          currency: 'USD',
          cotizaciones: [
            {
              id: 'ic-1',
              proveedor: 'SUMINISTROS VARGAS C.A.',
              modo_precio: 'unidad',
              precio_usd: 32,
              total_usd: 64,
              precio_bs: 0,
              total_bs: 0,
            },
          ],
        },
      ],
      observaciones: null,
    },
    suppliers,
    rateBcv: 50,
  });
  assert.strictEqual(cots.length, 2);
  const res = resumirComparativaCotizaciones(cots, 50);
  assert.strictEqual(res.cumpleMinimoDos, true);
  assert.strictEqual(res.etiquetaBadge, '⚖️ 2 cotizaciones');
  assert.strictEqual(res.seleccionada.cotizacion.supplier_name, 'REPUESTOS EL SOL C.A.');
  assert.strictEqual(res.seleccionada.usdEquiv, 50);
});

test('5. aplicarCotizacionGanadoraARequerimiento actualiza ítems (por línea y monto global multi-ítem) + IVA/exento', () => {
  const itemsBase = [
    { name: 'PASTILLAS DE FRENO', qty: 2, unit: 'JGO', est_price: 50, price_usd: 50, currency: 'USD', exento: false },
    { name: 'MANO DE OBRA / FLETE EXENTO', qty: 1, unit: 'SRV', est_price: 50, price_usd: 50, currency: 'USD', exento: true },
  ];
  // Base inicial = $100 gravable + $50 exento = $150.
  // Elegimos una oferta global (lump sum) de $120 USD (ahorro del 20% proporcional -> $80 gravable + $40 exento).
  const ganadoraGlobal = {
    id: 'g-1',
    supplier_id: null,
    supplier_name: 'suministros vargas c.a.',
    price: 120,
    modo_precio: 'total',
    currency: 'USD',
    price_usd_equiv: 120,
    is_selected: false,
  };
  const todas = [
    {
      id: 'g-0',
      supplier_id: 'sup-1',
      supplier_name: 'REPUESTOS EL SOL C.A.',
      price: 150,
      currency: 'USD',
      price_usd_equiv: 150,
      is_selected: true,
    },
    ganadoraGlobal,
  ];

  const out = aplicarCotizacionGanadoraARequerimiento({
    itemsActuales: itemsBase,
    ivaAlicuota: 16,
    ganadora: ganadoraGlobal,
    todasLasCotizaciones: todas,
    suppliers,
    rateBcv: 50,
  });

  assert.strictEqual(out.supplierId, 'sup-2'); // Resuelto por nombre en catálogo
  assert.strictEqual(out.subtotalSinIvaUsd, 120);
  assert.strictEqual(out.ivaUsd, 12.8); // 16% solo sobre los $80 gravables (el 2do ítem es exento)
  assert.strictEqual(out.totalConIvaUsd, 132.8);
  assert.strictEqual(out.cotizacionesActualizadas.find((c) => c.id === 'g-1').is_selected, true);
  assert.strictEqual(out.cotizacionesActualizadas.find((c) => c.id === 'g-0').is_selected, false);
});

test('6. Serialización [[COTIZACIONES_COMPLETAS:...]] preserva notas limpias y descarta bandera transitoria es_base_actual', () => {
  const lista = [
    {
      id: 'base-1',
      supplier_id: 'sup-1',
      supplier_name: 'REPUESTOS EL SOL C.A.',
      price: 100,
      currency: 'USD',
      price_usd_equiv: 100,
      is_selected: true,
      es_base_actual: true,
    },
    {
      id: 'comp-2',
      supplier_id: 'sup-2',
      supplier_name: 'SUMINISTROS VARGAS C.A.',
      price: 118,
      currency: 'USD',
      price_usd_equiv: 118,
      is_selected: false,
    },
  ];

  const empaquetado = empaquetarCotizacionesEnTexto('Nota visible para compras', lista);
  assert.strictEqual(limpiarTextoDeCotizaciones(empaquetado), 'Nota visible para compras');
  assert.strictEqual(limpiarObservacionesUsuario(empaquetado), 'Nota visible para compras');

  const extraidas = extraerCotizacionesDeTexto(empaquetado);
  assert.strictEqual(extraidas.length, 2);
  assert.strictEqual(extraidas[0].es_base_actual, undefined);
  assert.strictEqual(extraidas[1].supplier_name, 'SUMINISTROS VARGAS C.A.');
});

test('7. Expediente Completo (PDF) imprime el Cuadro Comparativo de Cotizaciones Evaluadas y escapa HTML', () => {
  const html = expedienteCompletoHtml({
    req: {
      id: 'req-exp-1',
      code: 'REQ-0999',
      title: 'KIT DE SELLOS HIDRÁULICOS',
      status: 'aprobado',
      created_at: '2026-12-15T10:00:00Z',
      items: [{ name: 'KIT DE SELLOS', qty: 1, unit: 'KIT', est_price: 180, price_usd: 180, currency: 'USD' }],
      observaciones: null,
    },
    factura: null,
    despacho: { estado: 'disponible' },
    proveedorNombre: 'REPUESTOS EL SOL C.A.',
    maquinariaLabel: 'EXCAVADORA 320 · Placa A12BC3D',
    cotizacionesEvaluadas: [
      {
        id: 'q1',
        supplier_id: 'sup-1',
        supplier_name: 'REPUESTOS EL SOL <C.A.>',
        price: 180,
        currency: 'USD',
        price_usd_equiv: 180,
        delivery_days: 'Inmediata',
        payment_terms: 'Contado',
        is_selected: true,
      },
      {
        id: 'q2',
        supplier_id: 'sup-2',
        supplier_name: 'SUMINISTROS VARGAS C.A.',
        price: 215,
        currency: 'USD',
        price_usd_equiv: 215,
        delivery_days: '3 días',
        payment_terms: 'Crédito 7 días',
        is_selected: false,
      },
    ],
    rateBcv: 50,
  });

  assert.ok(html.includes('2 COTIZACIONES EVALUADAS'));
  assert.ok(html.includes('CUADRO COMPARATIVO DE COTIZACIONES (2)'));
  assert.ok(html.includes('Ahorro vs. oferta más alta: $35,00 USD'));
  assert.ok(html.includes('REPUESTOS EL SOL &lt;C.A.&gt;'));
  assert.ok(html.includes('ELEGIDA · MÁS FAVORABLE'));
  assert.ok(html.includes('COMPITIÓ'));
});

test('8. Alcance estricto (solo Requerimiento y Por Pagar) y usabilidad PC/Teléfono sin ScrollView horizontal', () => {
  const cuentasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
  const reqSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
  const boxSrc = fs.readFileSync(path.join(ROOT, 'src/components/ComparativaCotizacionesBox.tsx'), 'utf8');

  assert.ok(cuentasSrc.includes("if (tipo !== 'por_pagar') return false;"));
  assert.ok(cuentasSrc.includes('if (esCuentaOrigenServicio(c)) return false;'));
  assert.ok(cuentasSrc.includes('if (c.servicio_id) return true;'));
  assert.ok(cuentasSrc.includes('if (c.revisionContadoInfo || extraerContadoMeta(c.nota)) return false;'));
  assert.ok(cuentasSrc.includes('<ComparativaCotizacionesBox'));
  assert.ok(cuentasSrc.includes('draftCotizacionesCxp'));
  assert.ok(cuentasSrc.includes('aplicarCotizacionesEnDraftCxp'));
  assert.ok(cuentasSrc.includes('asegurarSupplierIdPorNombre'));
  assert.ok(!cuentasSrc.includes('patchCta.supplier_id = null;'));
  assert.ok(reqSrc.includes('<ComparativaCotizacionesBox'));
  assert.ok(reqSrc.includes('draftCotizacionesReq'));
  assert.ok(reqSrc.includes('aplicarCotizacionesEnDraftReq'));
  assert.ok(!/horizontal\s*=\s*\{?\s*true|ScrollView[^>]+horizontal/i.test(boxSrc));
});

console.log(`\n🎉 Todas las pruebas pasaron: ${ok} OK · 0 fallos.`);
