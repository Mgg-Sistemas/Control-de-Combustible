import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

function loadTsModule(relPath) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', transpiled);
  fn((id) => {
    if (id.startsWith('.')) {
      const resolved = path.resolve(path.dirname(fullPath), id);
      if (fs.existsSync(`${resolved}.ts`)) return loadTsModule(path.relative(process.cwd(), `${resolved}.ts`));
    }
    return require(id);
  }, mod, mod.exports);
  return mod.exports;
}

const {
  calcularDescuentoCxc,
  inyectarDescuentoEnNota,
  extraerDescuentoDeNota,
  inyectarAlimentacionEnNota,
  extraerAlimentacionDeNota,
  limpiarTagsCxcVisual,
  esCuentaAlimentacion,
  claveAlimentacionPeriodo,
} = loadTsModule('src/lib/porCobrarAlimentacion.ts');

// 1. Cálculo de descuentos ($ fijo y %)
{
  const dUsd = calcularDescuentoCxc(120, 'usd', 25);
  assert.equal(dUsd.bruto, 120);
  assert.equal(dUsd.descuentoUsd, 25);
  assert.equal(dUsd.neto, 95);
  assert.equal(dUsd.porcentajeReal, 20.83);

  const dPct = calcularDescuentoCxc(200, 'pct', 15);
  assert.equal(dPct.descuentoUsd, 30);
  assert.equal(dPct.neto, 170);
  assert.equal(dPct.porcentajeReal, 15);

  // Nunca supera el bruto ni produce negativos
  const dCap = calcularDescuentoCxc(50, 'usd', 999);
  assert.equal(dCap.descuentoUsd, 50);
  assert.equal(dCap.neto, 0);

  const dPctCap = calcularDescuentoCxc(80, 'pct', 150);
  assert.equal(dPctCap.descuentoUsd, 80);
  assert.equal(dPctCap.neto, 0);
}

// 2. Inyección y extracción de [DESCUENTO_CXC: ...]
{
  const nota1 = inyectarDescuentoEnNota('Nota original de prueba', {
    bruto: 150,
    tipo: 'pct',
    valor: 10,
    descuentoUsd: 15,
    neto: 135,
    motivo: 'Acuerdo con aliado | especial [vip]',
    fecha: '2026-12-03',
    aplicadoPor: 'Admin',
  });
  assert.ok(nota1.includes('[DESCUENTO_CXC:'));
  const ext = extraerDescuentoDeNota(nota1);
  assert.ok(ext);
  assert.equal(ext.bruto, 150);
  assert.equal(ext.tipo, 'pct');
  assert.equal(ext.valor, 10);
  assert.equal(ext.descuentoUsd, 15);
  assert.equal(ext.neto, 135);
  assert.equal(ext.motivo, 'Acuerdo con aliado especial vip');

  // Quitar descuento deja la nota limpia
  const sinDesc = inyectarDescuentoEnNota(nota1, null);
  assert.equal(sinDesc, 'Nota original de prueba');
  assert.equal(extraerDescuentoDeNota(sinDesc), null);
}

// 3. Inyección, extracción y limpieza visual de [ALIMENTACION_CXC: ...]
{
  const notaA = inyectarAlimentacionEnNota('Comidas de la semana', {
    clave: 'emp-123',
    nombre: 'Constructora Test',
    clase: 'empresa',
    desde: '2026-12-01',
    hasta: '2026-12-03',
    comidas: 42,
    bruto: 210.5,
  });
  const extA = extraerAlimentacionDeNota(notaA);
  assert.ok(extA);
  assert.equal(extA.clave, 'emp-123');
  assert.equal(extA.nombre, 'Constructora Test');
  assert.equal(extA.clase, 'empresa');
  assert.equal(extA.comidas, 42);
  assert.equal(extA.bruto, 210.5);
  assert.equal(esCuentaAlimentacion(notaA, 'Cobro varios'), true);
  assert.equal(esCuentaAlimentacion('', 'Alimentación del 01/12 al 03/12'), true);
  assert.equal(esCuentaAlimentacion('', 'Venta de mangueras'), false);
  assert.equal(limpiarTagsCxcVisual(notaA), 'Comidas de la semana');
  assert.equal(claveAlimentacionPeriodo('emp-123', '2026-12-01', '2026-12-03'), 'emp-123__2026-12-01__2026-12-03');
}

// 4. Verificar que CuentasScreen.tsx y cuentasPago.ts tienen el cableado completo
{
  const cuentasSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/screens/CuentasScreen.tsx'), 'utf8');
  assert.ok(cuentasSrc.includes('abrirGestionAlimentacion'), 'Falta abrirGestionAlimentacion en CuentasScreen.tsx');
  assert.ok(cuentasSrc.includes('cargarEnPorCobrarDesdeAlimentacion'), 'Falta cargarEnPorCobrarDesdeAlimentacion en CuentasScreen.tsx');
  assert.ok(cuentasSrc.includes('abrirDescuentoModal'), 'Falta abrirDescuentoModal en CuentasScreen.tsx');
  assert.ok(cuentasSrc.includes('guardarDescuentoModal'), 'Falta guardarDescuentoModal en CuentasScreen.tsx');
  assert.ok(cuentasSrc.includes('Marcar NO pagada'), 'Falta opción Marcar NO pagada en CuentasScreen.tsx');
  assert.ok(cuentasSrc.includes("['aliado', '🤝 Aliado']"), 'Falta selector de Aliado en Por Cobrar');
  assert.ok(cuentasSrc.includes("['persona', '👤 Persona / Libre']"), 'Falta selector de Persona en Por Cobrar');
  assert.ok(cuentasSrc.includes('guardarAlimentacionManual'), 'Falta registro manual sin esperar a Cocina');
  assert.ok(cuentasSrc.includes('Cobrar desde Por Cobrar (manual'), 'Falta botón para cobrar filas marcadas como consumo interno');
  assert.ok(cuentasSrc.includes('contraparteSelCxc'), 'Falta filtro por persona/aliado/cliente en Por Cobrar');
  assert.ok(cuentasSrc.includes('alimEstadoFiltro'), 'Falta filtro por estado en Gestión de Alimentación');
  assert.ok(cuentasSrc.includes('alimEntidadSel'), 'Falta filtro rápido por empresa/persona/aliado en Gestión de Alimentación');
  assert.ok(cuentasSrc.includes('cargarTodoLoCobrableDeCocina'), 'Falta carga en lote de lo cobrable');
  assert.ok(cuentasSrc.includes("setAlimTab('cuentas')"), 'Falta separación en 2 pestañas (Cuentas / Cocina)');
  assert.ok(cuentasSrc.includes('formatearDesgloseMenuTexto'), 'Falta desglose de menú en Recibo de Cobro');

  const pagoSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/cuentasPago.ts'), 'utf8');
  assert.ok(pagoSrc.includes('DESCUENTO_CXC'), 'limpiarNotaCuentasVisual debe limpiar DESCUENTO_CXC');
  assert.ok(pagoSrc.includes('ALIMENTACION_CXC'), 'limpiarNotaCuentasVisual debe limpiar ALIMENTACION_CXC');
}

console.log('✅ test-por-cobrar-alimentacion.mjs: todas las pruebas pasaron correctamente.');
