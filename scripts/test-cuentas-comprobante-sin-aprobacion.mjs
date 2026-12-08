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
  const dir = path.dirname(fullPath);
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', jsCode);
  fn((p) => {
    if (p.startsWith('./') || p.startsWith('../')) {
      const targetTs = path.resolve(dir, `${p}.ts`);
      if (fs.existsSync(targetTs)) {
        return cargarTs(path.relative(ROOT, targetTs));
      }
    }
    throw new Error(`No debería requerir módulos externos en lógica pura: ${p}`);
  }, mod, mod.exports, fullPath, dir);
  return mod.exports;
}

test('resolverTrazabilidadComprobanteCxp permite guardar comprobante y marcar pagada sin aprobación previa', () => {
  const { resolverTrazabilidadComprobanteCxp } = cargarTs('src/lib/cuentasPago.ts');

  const resUrgencia = resolverTrazabilidadComprobanteCxp({
    tipoCuenta: 'por_pagar',
    aprobacionEstado: 'esperando_aprobacion',
    requiereAprobacionPendiente: true,
    marcarPagada: true,
    autor: 'Gabriela Gonzalez',
    referencia: 'TRF-9988',
    metodo: 'Transferencia Banesco',
    montoTexto: '$120.00',
    nota: 'Pago urgente autorizado por WhatsApp',
  });

  assert.equal(resUrgencia.permitido, true);
  assert.equal(resUrgencia.sinAprobacionPrevia, true);
  assert.match(resUrgencia.tituloEvento, /PAGADA sin aprobación previa \(urgencia\)/);
  assert.match(resUrgencia.tituloEvento, /Gabriela Gonzalez/);
  assert.match(resUrgencia.detalleEvento, /Pendiente por regularizar aprobación administrativa/);
  assert.match(resUrgencia.mensajeExito, /pendiente de regularizar aprobación administrativa/i);

  const resAprobada = resolverTrazabilidadComprobanteCxp({
    tipoCuenta: 'por_pagar',
    aprobacionEstado: 'esperando_pago',
    requiereAprobacionPendiente: false,
    marcarPagada: true,
    autor: 'Gabriela Gonzalez',
    referencia: 'TRF-9989',
    metodo: 'Pago Móvil',
    montoTexto: '$50.00',
  });

  assert.equal(resAprobada.permitido, true);
  assert.equal(resAprobada.sinAprobacionPrevia, false);
  assert.ok(!resAprobada.tituloEvento.includes('sin aprobación previa'));
  assert.ok(!resAprobada.detalleEvento.includes('Pendiente por regularizar'));
});

test('CuentasScreen desbloquea guardarComprobanteDirecto y muestra indicador de regularización', () => {
  const src = fs.readFileSync(path.resolve(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');

  // Extraer el bloque de guardarComprobanteDirecto hasta guardarFacturaDirecta/autorizarPagoCuenta
  const ini = src.indexOf('const guardarComprobanteDirecto = async () => {');
  const fin = src.indexOf('const autorizarPagoCuenta = async', ini);
  assert.ok(ini > 0 && fin > ini, 'No se encontró guardarComprobanteDirecto en CuentasScreen.tsx');
  const bloqueComp = src.slice(ini, fin);

  assert.ok(
    !bloqueComp.includes('el aprobador designado debe aprobarla antes de marcarla pagada'),
    'guardarComprobanteDirecto NO debe bloquear por falta de aprobación previa',
  );
  assert.ok(
    bloqueComp.includes('resolverTrazabilidadComprobanteCxp'),
    'guardarComprobanteDirecto debe registrar trazabilidad vía resolverTrazabilidadComprobanteCxp',
  );

  // El candado en marcarPagada sin comprobante se mantiene intacto
  const iniMarcar = src.indexOf('const marcarPagada = async');
  assert.ok(iniMarcar > 0, 'Debe existir marcarPagada');
  const bloqueMarcar = src.slice(iniMarcar, iniMarcar + 450);
  assert.ok(
    bloqueMarcar.includes("c.aprobacionEstado === 'esperando_aprobacion' && !puedeAprobarPagos"),
    'marcarPagada sin comprobante debe seguir exigiendo aprobación previa',
  );

  // Indicador visible y botón de regularización cuando quedó pagada sin aprobación
  assert.ok(src.includes('⚠️ Pagada sin aprobación previa · Pendiente de'), 'Falta indicador visual en tarjeta pagada');
  assert.ok(src.includes('👔 Regularizar Aprobación'), 'Falta botón de regularización para aprobadores');
});
