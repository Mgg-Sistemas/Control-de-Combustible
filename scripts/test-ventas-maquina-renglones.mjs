/*
 * ════════════════════════════════════════════════════════════════════════════
 * 🧾 VENTAS: ASIGNACIÓN DE MÁQUINA EN + MATERIAL Y + RENGLÓN LIBRE — 07-dic-2026
 *
 * Verifica:
 * 1. `VentasScreen.tsx` ya NO restringe `🚜 ¿A cuál máquina? (opcional)` a
 *    `it.kind === 'servicio'`: aparece en todos los renglones (+ Material,
 *    + Renglón libre y + Servicio), y también dentro del modal Renglón libre.
 * 2. `ventaDocumentoHtml` imprime la máquina, serial y placa en renglones
 *    `kind: 'material'` igual que en `servicio`.
 * 3. `esVentaDeServicio` / `renglonesDeServicio` siguen clasificando solo
 *    `kind: 'servicio'`, así asignar máquina a un material no contamina Servicios.
 * 4. `contactoMaquinas.maquinaDeRenglon` produce el snapshot completo con placa
 *    y serial para cualquier renglón.
 *
 *   node scripts/test-ventas-maquina-renglones.mjs
 * ════════════════════════════════════════════════════════════════════════════
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const cache = new Map();
function cargar(rel) {
  const abs = path.resolve(ROOT, rel);
  if (cache.has(abs)) return cache.get(abs).exports;
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  const orig = m.require.bind(m);
  m.require = (reqPath) => {
    if (reqPath.startsWith('.')) {
      const targetTs = path.resolve(path.dirname(abs), reqPath + '.ts');
      if (fs.existsSync(targetTs)) return cargar(path.relative(ROOT, targetTs));
    }
    return orig(reqPath);
  };
  cache.set(abs, m);
  m._compile(out, abs);
  return m.exports;
}

const ventaDoc = cargar('src/lib/ventaDocumento.ts');
const ventaSrv = cargar('src/lib/ventaServicios.ts');
const contactoMaq = cargar('src/lib/contactoMaquinas.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('\n🧪 Pruebas de Asignación de Máquina en Material y Renglón Libre:\n');

test('1. VentasScreen habilita selector de máquina fuera de kind === servicio y dentro de Renglón libre', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/screens/VentasScreen.tsx'), 'utf8');
  assert.ok(!src.includes("{it.kind === 'servicio' ? (\n                    <View style={{ flexDirection: 'row', alignItems: 'center'"), 'No debe restringir a servicio');
  assert.ok(src.includes('abrirSelectorMaquina(i)'), 'Cada renglón debe poder abrir el selector de máquina');
  assert.ok(src.includes("abrirSelectorMaquina('libre')"), 'Renglón libre debe poder abrir el selector de máquina');
});

test('2. maquinaDeRenglon arma snapshot completo con código, serial y placa', () => {
  const snap = contactoMaq.maquinaDeRenglon({
    id: 'cm1',
    codigo: 'JUMBO 320',
    descripcion: 'EXCAVADORA CATERPILLAR 320C',
    serial: 'CAT00320CPAB05827',
    placa: 'AB123CD',
  });
  assert.equal(snap.maquina_id, 'cm1');
  assert.ok(snap.maquina.includes('JUMBO 320'));
  assert.equal(snap.maquina_serial, 'CAT00320CPAB05827');
  assert.equal(snap.maquina_placa, 'AB123CD');
});

test('3. ventaDocumentoHtml imprime máquina + serial + placa en Material / Renglón libre sin Servicio', () => {
  const html = ventaDoc.ventaDocumentoHtml({
    docKind: 'nota_entrega',
    numero: 'NE-0099',
    fecha: '07/12/2026',
    cliente: { nombre: 'Cliente Prueba' },
    items: [
      {
        kind: 'material',
        item_id: 'inv1',
        name: 'ACEITE YUKO MEGA DIESEL 15W-40 (20 LTS)',
        unit: 'PAILA',
        qty: 1,
        price: 131,
        maquina_id: 'cm1',
        maquina: 'JUMBO 320 · EXCAVADORA',
        maquina_serial: 'CAT00320',
        maquina_placa: 'AB123CD',
      },
      {
        kind: 'material',
        item_id: null,
        name: 'SUMINISTRO ESPECIAL SIN INVENTARIO',
        unit: 'UND',
        qty: 2,
        price: 50,
        maquina_id: 'cm1',
        maquina: 'JUMBO 320 · EXCAVADORA',
        maquina_serial: 'CAT00320',
        maquina_placa: 'AB123CD',
      },
    ],
    subtotal: 231,
    conIva: false,
    ivaPct: 16,
    ivaMonto: 0,
    total: 231,
    tasaBs: 50,
    totalBs: 11550,
    condicion: 'contado',
    metodo: 'efectivo_usd',
  });
  assert.ok(html.includes('ACEITE YUKO MEGA DIESEL 15W-40'));
  assert.ok(html.includes('JUMBO 320 · EXCAVADORA'));
  assert.ok(html.includes('Serial CAT00320'));
  assert.ok(html.includes('Placa AB123CD'));
});

test('4. Un material con máquina NO se clasifica como Venta de Servicio exclusiva', () => {
  const ventaSoloMaterial = {
    doc_kind: 'nota_entrega',
    client_name: 'Cliente Prueba',
    sale_date: '2026-12-07',
    condicion: 'contado',
    items: [
      {
        kind: 'material',
        item_id: 'inv1',
        name: 'ACEITE 15W-40',
        qty: 1,
        price: 131,
        maquina_id: 'cm1',
        maquina: 'JUMBO 320',
      },
    ],
  };
  assert.equal(ventaSrv.esVentaDeServicio(ventaSoloMaterial), false);
  assert.equal(ventaSrv.renglonesDeServicio(ventaSoloMaterial).length, 0);
});

console.log(`\n✅ ${passed} pruebas pasaron correctamente.\n`);
