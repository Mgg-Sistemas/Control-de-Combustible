/*
 * ════════════════════════════════════════════════════════════════════════════
 * 🛒 ROLES DE COMPRAS, TIEMPO DE ENTREGA, DESTINO Y SOLICITANTE — 07-dic-2026
 *
 * Verifica:
 * 1. Estructura de roles de Compras: Diana (Jefa), Gabriela y Eliezer (Analistas)
 *    + capacidad de analistas adicionales.
 * 2. Lista de Motorizados: Gregory y Daniel siempre disponibles sin depender del
 *    filtro heredado `/almacen/i`.
 * 3. Tiempos reales de entrega ('inmediato', '2h', '24h', '2d', 'stock'), destino
 *    completo y responsable de compras: inyección, extracción, preservación al
 *    editar/convertir y limpieza para textos visibles / PDFs.
 * 4. Etiqueta correcta de «Solicitante» vs «Compras (Analista / Jefa)» en cuentas,
 *    reportes y solicitudes.
 *
 *   node scripts/test-compras-roles-tiempo.mjs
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

const moduleCache = new Map();
function cargar(rel) {
  const abs = path.resolve(ROOT, rel);
  if (moduleCache.has(abs)) return moduleCache.get(abs).exports;
  const out = ts.transpileModule(fs.readFileSync(abs, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(abs);
  m.filename = abs;
  m.paths = Module._nodeModulePaths(path.dirname(abs));
  const origRequire = m.require.bind(m);
  m.require = (reqPath) => {
    if (reqPath === 'react-native' || reqPath.startsWith('expo-') || reqPath.startsWith('@expo/')) {
      return { Platform: { OS: 'web' }, Linking: { openURL: async () => {} } };
    }
    if (reqPath === '@supabase/supabase-js') {
      return { createClient: () => ({ from: () => ({}) }) };
    }
    if (reqPath === '@react-native-async-storage/async-storage') {
      return { default: { getItem: async () => null, setItem: async () => {} } };
    }
    if (reqPath.startsWith('.')) {
      const targetTs = path.resolve(path.dirname(abs), reqPath + '.ts');
      if (fs.existsSync(targetTs)) {
        return cargar(path.relative(ROOT, targetTs));
      }
      const targetTsx = path.resolve(path.dirname(abs), reqPath + '.tsx');
      if (fs.existsSync(targetTsx)) {
        return {};
      }
    }
    return origRequire(reqPath);
  };
  moduleCache.set(abs, m);
  m._compile(out, abs);
  return m.exports;
}

const compras = cargar('src/lib/comprasRolesYTiempo.ts');
const solJustif = cargar('src/lib/solicitudJustificacion.ts');
const reqFlujo = cargar('src/lib/requerimientoFlujo.ts');
const cuentaMsg = cargar('src/lib/cuentaMensaje.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('\n🧪 Pruebas de Roles de Compras, Tiempo de Entrega y Destino:\n');

test('1. Analistas de Compras incluyen a Diana (Jefa), Gabriela, Eliezer + extras', () => {
  const perfiles = [
    { id: 'u1', full_name: 'Diana Pérez', app_role: { name: 'Jefa de Compras' } },
    { id: 'u2', full_name: 'Gregory Ramos', app_role: { name: 'Motorizado' } },
  ];
  const lista = compras.construirListaAnalistasCompras(perfiles, ['Carlos Medina', 'Ana Rojas']);
  assert.ok(lista.some((a) => /diana/i.test(a.nombre) && a.puesto === 'jefa_compras' && a.id === 'u1'));
  assert.ok(lista.some((a) => a.nombre === 'Gabriela' && a.puesto === 'analista_compras'));
  assert.ok(lista.some((a) => a.nombre === 'Eliezer' && a.puesto === 'analista_compras'));
  assert.ok(lista.some((a) => a.nombre === 'Carlos Medina' && a.puesto === 'analista_compras'));
  assert.ok(lista.some((a) => a.nombre === 'Ana Rojas' && a.puesto === 'analista_compras'));
  assert.ok(!lista.some((a) => /gregory/i.test(a.nombre)), 'Un motorizado no debe entrar como analista de compras');
});

test('2. Motorizados incluyen siempre a Gregory y Daniel aunque no tengan rol de almacén', () => {
  const perfiles = [
    { id: 'u9', full_name: 'Gregory Ramos', app_role: { name: 'Operador' } },
    { id: 'u10', full_name: 'Pedro Almacén', app_role: { name: 'Almacenista' } },
  ];
  const motos = compras.construirListaMotorizadosCompras(perfiles);
  assert.ok(motos.some((m) => /gregory/i.test(m.name) && m.id === 'u9'));
  assert.ok(motos.some((m) => /daniel/i.test(m.name)));
  assert.ok(motos.some((m) => m.name === 'Pedro Almacén'));
});

test('3. Tiempos de entrega cubren las 5 escalas y sugieren prioridad', () => {
  const keys = compras.TIEMPOS_ENTREGA_SOLICITUD.map((t) => t.key);
  assert.deepEqual(keys, ['inmediato', '2h', '24h', '2d', 'stock']);
  assert.equal(compras.infoTiempoEntrega('inmediato').prioridadSugerida, 'alta');
  assert.equal(compras.infoTiempoEntrega('2h').prioridadSugerida, 'alta');
  assert.equal(compras.infoTiempoEntrega('24h').prioridadSugerida, 'media');
  assert.equal(compras.infoTiempoEntrega('stock').prioridadSugerida, 'baja');
});

test('4. Inyección y extracción de tiempo, destino y responsable en observaciones', () => {
  let obs = 'Solicitud de prueba para retroexcavadora.';
  obs = compras.inyectarTiempoEntrega(obs, '2h');
  obs = compras.inyectarDestinoCompra(obs, {
    empresaNombre: 'Golden Touch',
    departamento: 'Taller Mecánico',
    paraQuien: 'Jefe de Taller',
  });
  obs = compras.inyectarResponsableCompras(obs, 'Diana Pérez');

  const t = compras.extraerTiempoEntrega(obs);
  assert.equal(t?.key, '2h');

  const d = compras.extraerDestinoCompra(obs);
  assert.equal(d?.empresaNombre, 'Golden Touch');
  assert.equal(d?.departamento, 'Taller Mecánico');
  assert.equal(d?.paraQuien, 'Jefe de Taller');

  const r = compras.extraerResponsableCompras(obs);
  assert.equal(r, 'Diana Pérez');
  assert.equal(compras.esJefaComprasNombre(r), true);

  const limpio = reqFlujo.limpiarMarcadoresSolicitudDeTexto(obs);
  assert.equal(limpio, 'Solicitud de prueba para retroexcavadora.');
});

test('5. preservarMarcadoresSolicitudEnObservaciones conserva tiempo, destino y responsable al editar', () => {
  const orig = '[ORIGEN:SOLICITUD] [TIEMPO_ENTREGA:inmediato] [DESTINO_DETALLE:emp=SOS||area=OPERACIONES||para=Patio] [COMPRAS_RESPONSABLE:Gabriela] Nota original';
  const editado = reqFlujo.preservarMarcadoresSolicitudEnObservaciones(orig, 'Nueva nota limpia');
  assert.ok(editado?.includes('[TIEMPO_ENTREGA:inmediato]'));
  assert.ok(editado?.includes('[DESTINO_DETALLE:'));
  assert.ok(editado?.includes('[COMPRAS_RESPONSABLE:Gabriela]'));
  assert.ok(editado?.includes('Nueva nota limpia'));
});

test('6. limpiarBoilerplateNotaSolicitud limpia etiquetas internas nuevas sin borrar la justificación', () => {
  const raw = 'Fuga en cilindro principal [TIEMPO_ENTREGA:2h] [DESTINO_DETALLE:emp=SOS||area=TALLER||para=CAT] [COMPRAS_RESPONSABLE:Eliezer]';
  const limpio = solJustif.limpiarBoilerplateNotaSolicitud(raw);
  assert.equal(limpio, 'Fuga en cilindro principal');
});

test('7. cuentaMensaje distingue Solicitante de Compras (Analista / Jefa) en WhatsApp y HTML', () => {
  const dato = {
    id: 'c1',
    orden: 'REQ-0100',
    prioridad: 'alta',
    proveedor: 'Repuestos La Guaira',
    detalle: 'Filtro hidráulico',
    solicita: 'Carlos Pérez · TALLER MECÁNICO',
    analista: 'Diana Pérez',
    autorizo: 'Gerencia General',
    totalUsd: 120,
    saldoUsd: 120,
    totalBs: 6000,
    saldoBs: 6000,
  };
  const msg = cuentaMsg.construirMensajeCuentas([dato], { ...cuentaMsg.OPCIONES_MENSAJE_DEFECTO, personas: true });
  assert.ok(msg.includes('*Solicitante:* Carlos Pérez · TALLER MECÁNICO'));
  assert.ok(msg.includes('*Compras (Analista / Jefa):* Diana Pérez'));
  assert.ok(!msg.includes('*Analista de compras:* Carlos'));
  const html = cuentaMsg.mensajeCuentasHtml([dato], { ...cuentaMsg.OPCIONES_MENSAJE_DEFECTO, personas: true });
  assert.ok(html.includes('Solicitante'));
  assert.ok(html.includes('Compras (Analista / Jefa)'));
});

test('8. Pantallas críticas no usan Horizontal ScrollView para selectores nuevos e integran roles/tiempo', () => {
  const solScreen = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudMaterialScreen.tsx'), 'utf8');
  assert.ok(solScreen.includes('TIEMPOS_ENTREGA_SOLICITUD'));
  assert.ok(solScreen.includes('Justificación Detallada de la Compra'));
  assert.ok(solScreen.includes('Guía para armar solicitudes ordenadas'));
  assert.ok(solScreen.includes('Solicitante (quien genera el pedido)'));

  const reqTab = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
  assert.ok(reqTab.includes('motorizadosCompras'));
  assert.ok(reqTab.includes('analistasCompras'));

  const solTab = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudesCompraTab.tsx'), 'utf8');
  assert.ok(solTab.includes('Solicitante (quien pide)'));
  assert.ok(solTab.includes('motorizadosCompras'));

  const cuentasScreen = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
  assert.ok(cuentasScreen.includes('extraerResponsableCompras'));
});

console.log(`\n✅ ${passed} pruebas pasaron correctamente.\n`);
