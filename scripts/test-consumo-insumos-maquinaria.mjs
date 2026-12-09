import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();

function cargarTs(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  const tsCode = fs.readFileSync(fullPath, 'utf8');
  const jsCode = ts.transpileModule(tsCode, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', jsCode);
  fn((p) => {
    throw new Error(`No debería requerir módulos externos en lógica pura: ${p}`);
  }, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

test('filtrarRenglonesConsumo y rankings calculan correctamente qué se consumió más', () => {
  const {
    filtrarRenglonesConsumo,
    rankingInsumosConsumidos,
    rankingMaquinasConsumidoras,
  } = cargarTs('src/lib/consumoInsumosMaquinaria.ts');

  const informes = [
    {
      id: 'inf-1',
      codigo: 'CI-261209-0001',
      fechaEmision: '2026-12-09',
      desde: '2026-11-01',
      hasta: '2026-11-15',
      empresaId: 'emp-1',
      empresaNombre: 'GOLDEN TOUCH 1127 CA',
      motivo: 'Aval reposición aceites noviembre',
      observacion: '',
      anulado: false,
      createdByNombre: 'Anthony',
      createdAt: '2026-12-09T12:00:00Z',
      renglones: [
        {
          id: 'r1',
          machineryId: 'm1',
          equipoCodigo: 'JUMBO 0246',
          equipoPlaca: 'AB123',
          empresaNombre: 'GOLDEN TOUCH 1127 CA',
          inventoryItemId: 'it1',
          insumoNombre: 'Aceite Hidráulico',
          cantidad: 12,
          unidad: 'Pailas',
          desde: '2026-11-05',
          hasta: '2026-11-10',
          observacion: 'Cambio inicial',
        },
        {
          id: 'r2',
          machineryId: 'm2',
          equipoCodigo: 'PAYLOADER 6040',
          equipoPlaca: 'CD456',
          empresaNombre: 'GOLDEN TOUCH 1127 CA',
          inventoryItemId: 'it1',
          insumoNombre: 'Aceite Hidráulico',
          cantidad: 28,
          unidad: 'Pailas',
          desde: '2026-11-01',
          hasta: '2026-11-15',
          observacion: '',
        },
        {
          id: 'r3',
          machineryId: 'm1',
          equipoCodigo: 'JUMBO 0246',
          equipoPlaca: 'AB123',
          empresaNombre: 'GOLDEN TOUCH 1127 CA',
          inventoryItemId: 'it2',
          insumoNombre: 'Motul 15W40',
          cantidad: 8,
          unidad: 'Litros',
          desde: '2026-11-05',
          hasta: '2026-11-10',
          observacion: '',
        },
      ],
    },
    {
      id: 'inf-anulado',
      codigo: 'CI-261209-9999',
      fechaEmision: '2026-12-09',
      desde: '2026-11-01',
      hasta: '2026-11-15',
      empresaId: 'emp-1',
      empresaNombre: 'GOLDEN TOUCH 1127 CA',
      motivo: 'Anulado',
      observacion: '',
      anulado: true,
      createdByNombre: 'Anthony',
      createdAt: '2026-12-09T12:00:00Z',
      renglones: [
        {
          id: 'r-an',
          machineryId: 'm1',
          equipoCodigo: 'JUMBO 0246',
          equipoPlaca: 'AB123',
          empresaNombre: 'GOLDEN TOUCH 1127 CA',
          inventoryItemId: 'it1',
          insumoNombre: 'Aceite Hidráulico',
          cantidad: 999,
          unidad: 'Pailas',
          desde: '2026-11-01',
          hasta: '2026-11-15',
          observacion: '',
        },
      ],
    },
  ];

  // Todos activos
  const todos = filtrarRenglonesConsumo(informes, {});
  assert.equal(todos.length, 3);

  const topIns = rankingInsumosConsumidos(todos);
  assert.equal(topIns[0].insumoNombre, 'Aceite Hidráulico');
  assert.equal(topIns[0].totalCantidad, 40);
  assert.equal(topIns[0].equiposDistintos, 2);
  assert.equal(topIns[1].insumoNombre, 'Motul 15W40');
  assert.equal(topIns[1].totalCantidad, 8);

  const topMaq = rankingMaquinasConsumidoras(todos);
  assert.equal(topMaq[0].equipoCodigo, 'PAYLOADER 6040');
  assert.equal(topMaq[0].totalPrincipal, 28);
  assert.equal(topMaq[1].equipoCodigo, 'JUMBO 0246');
  assert.equal(topMaq[1].totalPrincipal, 20);

  // Filtro por insumo 'motul'
  const soloMotul = filtrarRenglonesConsumo(informes, { insumoQuery: 'motul' });
  assert.equal(soloMotul.length, 1);
  assert.equal(soloMotul[0].cantidad, 8);

  // Filtro por máquina m1
  const soloM1 = filtrarRenglonesConsumo(informes, { machineryId: 'm1' });
  assert.equal(soloM1.length, 2);
});

test('cuerpoPdfConsumoInsumos respeta opciones de ocultar y escapa HTML', () => {
  const {
    cuerpoPdfConsumoInsumos,
    OPCIONES_PDF_CONSUMO_INICIAL,
  } = cargarTs('src/lib/consumoInsumosMaquinaria.ts');

  const html = cuerpoPdfConsumoInsumos({
    titulo: 'Informe de Consumo',
    codigo: 'CI-01',
    empresaNombre: 'GOLDEN TOUCH 1127 CA',
    desde: '2026-11-05',
    hasta: '2026-11-10',
    motivo: 'Reposición <script>xss</script>',
    renglones: [
      {
        id: '1',
        machineryId: 'm1',
        equipoCodigo: 'JUMBO 0246',
        equipoPlaca: 'AB123',
        empresaNombre: 'GOLDEN TOUCH 1127 CA',
        inventoryItemId: null,
        insumoNombre: 'Aceite Hidráulico',
        cantidad: 12,
        unidad: 'Pailas',
        desde: '2026-11-05',
        hasta: '2026-11-10',
        observacion: '<b>nota</b>',
      },
    ],
    opciones: { ...OPCIONES_PDF_CONSUMO_INICIAL, sinPlaca: true },
    incluirRankingMaquinas: true,
  });

  assert.ok(html.includes('Aceite Hidráulico'));
  assert.ok(html.includes('12 Pailas'));
  assert.ok(!html.includes('<th>Placa</th>'));
  assert.ok(!html.includes('AB123'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;xss&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;nota&lt;/b&gt;'));
});
