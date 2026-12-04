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
  leerReporteGeneral,
  reporteCuadra,
  resumenEntradaSalidaReporte,
} = loadTsModule('src/lib/centroOperacionesReporteGeneral.ts');

const REPORTE_NUEVO = `REPORTE DE VIAJES Y TONELAJE - CDT PLAYA ESCONDIDA - TANAGUERENA
Fecha de corte: 30/11/2026 (10:00 PM)
Viajes Totales: 299
Total Neto: 7,773.64 TNS

Por Producto:
ESCOMBROS: 221 viajes | 5,187.78 TNS
PROCESADO: 78 viajes | 2,585.86 TNS
FERROSO: 0 viajes | 0.00 TNS

Por Empresa:
TFI: 172 viajes | 4,248.80 TNS (Escombros: 172 viajes / 4,248.80 TNS | Procesado: 0 viajes / 0.00 TNS | Ferroso: 0 viajes / 0.00 TNS)
GOLDEN TOUCH: 78 viajes | 2,585.86 TNS (Escombros: 0 viajes / 0.00 TNS | Procesado: 78 viajes / 2,585.86 TNS | Ferroso: 0 viajes / 0.00 TNS)
DELL'ACQUA: 49 viajes | 938.98 TNS (Escombros: 49 viajes / 938.98 TNS | Procesado: 0 viajes / 0.00 TNS | Ferroso: 0 viajes / 0.00 TNS)

Por Frente:
RESIDENCIAS ILONA: 91 viajes | 2,439.78 TNS (Escombros: 2,439.78 TNS)
RESIDENCIA CARMELA MAR: 34 viajes | 663.62 TNS (Escombros: 663.62 TNS)
EL MAMON: 32 viajes | 766.40 TNS (Escombros: 766.40 TNS)
AURAIMA: 23 viajes | 748.42 TNS (Procesado: 748.42 TNS)
AURO MAR (RESIDENCIAS): 21 viajes | 411.80 TNS (Escombros: 411.80 TNS)
CALLE LOS CORALES: 20 viajes | 438.92 TNS (Escombros: 438.92 TNS)
PORTOFINO: 19 viajes | 660.20 TNS (Procesado: 660.20 TNS)
BAHIA MAR: 16 viajes | 529.64 TNS (Procesado: 529.64 TNS)
PUERTA AL MAR: 15 viajes | 275.36 TNS (Escombros: 275.36 TNS)
RESIDENCIAS GOLF CLUB 2: 14 viajes | 452.44 TNS (Procesado: 452.44 TNS)
SAIME CARABALLEDA: 8 viajes | 191.90 TNS (Escombros: 191.90 TNS)
RESIDENCIA JARDIN BOTANICO: 5 viajes | 167.64 TNS (Procesado: 167.64 TNS)
MINEC: 1 viaje | 27.52 TNS (Procesado: 27.52 TNS)`;

const r = leerReporteGeneral(REPORTE_NUEVO);

assert.equal(r.fecha, '2026-11-30');
assert.equal(r.horaCorte, '22:00');
assert.equal(r.jornada, '2026-11-30');
assert.equal(r.viajesTotal, 299);
assert.equal(r.toneladasTotal, 7773.64);
assert.equal(r.empresas.length, 3);
assert.equal(r.frentes.length, 13);
assert.equal(r.lineasNoLeidas.length, 0, `No deberían quedar líneas sin leer: ${JSON.stringify(r.lineasNoLeidas)}`);
assert.equal(reporteCuadra(r), true, `Debe cuadrar el total combinado: ${JSON.stringify(r.avisos)}`);

const sep = resumenEntradaSalidaReporte(r);
assert.equal(sep.tieneProductos, true);
assert.equal(sep.escombros.viajes, 221);
assert.equal(sep.escombros.toneladas, 5187.78);
assert.equal(sep.procesado.viajes, 78);
assert.equal(sep.procesado.toneladas, 2585.86);
assert.equal(sep.ferroso.viajes, 0);

// Empresas separadas: TFI y DELL'ACQUA en Entradas; GOLDEN TOUCH en Salidas
assert.deepEqual(
  sep.empresasEntrada.map((e) => [e.nombre, e.viajes, e.toneladas]),
  [
    ['TFI', 172, 4248.8],
    ["DELL'ACQUA", 49, 938.98],
  ],
);
assert.deepEqual(
  sep.empresasSalida.map((e) => [e.nombre, e.viajes, e.toneladas]),
  [['GOLDEN TOUCH', 78, 2585.86]],
);

// Frentes separados: 7 de Escombros (221 v) y 6 de Procesado (78 v)
assert.equal(sep.frentesEntrada.length, 7);
assert.equal(sep.frentesSalida.length, 6);
assert.equal(sep.frentesEntrada.reduce((s, f) => s + f.viajes, 0), 221);
assert.equal(sep.frentesSalida.reduce((s, f) => s + f.viajes, 0), 78);

// Formato versátil: empresa mixta (Escombros + Procesado + Ferroso en la misma empresa)
const REPORTE_MIXTO = `REPORTE DE VIAJES Y TONELAJE - CDT PLAYA ESCONDIDA
Fecha de corte: 04/12/2026 (07:00 PM)
Viajes Totales: 15
Total Neto: 350.00 TNS

Por Empresa:
MIXTA CA: 15 viajes | 350.00 TNS (Escombros: 10 viajes / 200.00 TNS | Procesado: 4 viajes / 120.00 TNS | Ferroso: 1 viaje / 30.00 TNS)

Por Frente:
OBRA A: 10 viajes | 200.00 TNS (Escombros: 200.00 TNS)
OBRA B: 4 viajes | 120.00 TNS (Procesado: 120.00 TNS)
PATIO HIERRO: 1 viaje | 30.00 TNS (Ferroso: 30.00 TNS)`;

const rMix = leerReporteGeneral(REPORTE_MIXTO);
const sepMix = resumenEntradaSalidaReporte(rMix);
assert.equal(sepMix.escombros.viajes, 10);
assert.equal(sepMix.procesado.viajes, 4);
assert.equal(sepMix.ferroso.viajes, 1);
assert.equal(sepMix.empresasEntrada[0].viajes, 10);
assert.equal(sepMix.empresasSalida[0].viajes, 4);
assert.equal(sepMix.empresasFerroso[0].viajes, 1);

console.log('✅ test-centro-operaciones-productos-whatsapp.mjs: todas las pruebas pasaron correctamente.');
