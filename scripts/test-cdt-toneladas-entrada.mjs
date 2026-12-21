// Prueba unitaria: Toneladas de entrada en CDT (Parte Diario -> Entrada por patio y Reporte Completo).
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

function cargarTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(target + '.ts')) return cargarTs(target + '.ts');
    }
    return orig(id);
  };
  m._compile(out, full);
  return m.exports;
}

const CO = cargarTs('src/lib/centroOperaciones.ts');
const PD = cargarTs('src/components/centroOperaciones/parteDiario.ts');
const RC = cargarTs('src/lib/centroOperacionesReporteCompleto.ts');

let ok = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) ok++;
  else {
    fail++;
    console.error('✗', msg);
  }
};

const movBase = {
  id: '1',
  sitioId: 's1',
  fecha: '2026-12-20',
  hora: null,
  tipo: 'entrada',
  unidadId: null,
  unidadTexto: null,
  placa: null,
  transportista: null,
  origen: null,
  destino: 'Patio A',
  destinoId: 'pa',
  material: null,
  capacidadM3: null,
  viajes: 5,
  toneladas: null,
  m3: null,
  estado: 'confirmado',
  observacion: null,
  unidadIngresada: null,
};

// 1. esRenglonDePatio preserva aislamiento con Carga libre
assert(CO.esRenglonDePatio(movBase) === true, 'Entrada pelada de patio debe ser true');
assert(CO.esRenglonDePatio({ ...movBase, toneladas: 14 }) === false, 'Carga libre con toneladas (sin PATIO_PARTE) NO es renglón de patio');
assert(CO.esRenglonDePatio({ ...movBase, toneladas: 150.5, unidadIngresada: CO.MARCA_PATIO_PARTE }) === true, 'Patio con toneladas y marca PATIO_PARTE SÍ es renglón de patio');

// 2. patiosGuardados acumula viajes y toneladasPorPatio
const patios = [{ id: 'pa', sitioId: 's1', clase: 'terraza', nombre: 'Patio A', activo: true }];
const g = PD.patiosGuardados([
  { ...movBase, id: '1', viajes: 5, toneladas: 120.25, unidadIngresada: CO.MARCA_PATIO_PARTE },
  { ...movBase, id: '2', viajes: 3, toneladas: 30.25, unidadIngresada: CO.MARCA_PATIO_PARTE },
  { ...movBase, id: '3', viajes: 1, toneladas: 14, unidadIngresada: null }, // Carga libre: aparte
], patios);
assert(g.porPatio.pa === 8, `viajes acumulados esperado 8, obtenido ${g.porPatio.pa}`);
assert(g.toneladasPorPatio.pa === 150.5, `toneladas acumuladas esperado 150.5, obtenido ${g.toneladasPorPatio.pa}`);
assert(g.cargaLibre.pa?.viajes === 1, 'Carga libre sigue yendo aparte');

// 3. Reporte Completo PDF: tarjetas de Entradas/Salidas y columna Toneladas (t) en Patios
const modelo = RC.modeloReporteCompleto({
  sitio: 'CDT',
  desde: '2026-12-20',
  hasta: '2026-12-20',
  movimientos: [
    { ...movBase, id: '1', viajes: 5, toneladas: 150.5, unidadIngresada: CO.MARCA_PATIO_PARTE },
  ],
  listas: patios,
  unidades: [],
  reportes: [
    {
      fecha: '2026-12-20',
      viajesTotal: 10,
      toneladasTotal: 300,
      empresas: [{ nombre: 'EMP 1', viajes: 5, toneladas: 160 }],
      frentes: [{ nombre: 'FRENTE 1', viajes: 5, toneladas: 160 }],
      productos: {
        escombros: { viajes: 5, toneladas: 160 },
        procesado: { viajes: 5, toneladas: 140 },
      },
    },
  ],
  produccion: [],
});

assert(modelo.reporteGeneral.entradas?.toneladas === 160, `reporteGeneral.entradas.toneladas debe ser 160, obtenido ${modelo.reporteGeneral.entradas?.toneladas}`);
assert(modelo.reporteGeneral.salidas?.toneladas === 140, `reporteGeneral.salidas.toneladas debe ser 140, obtenido ${modelo.reporteGeneral.salidas?.toneladas}`);
assert(modelo.patios.sumaToneladas === 150.5, `patios.sumaToneladas debe ser 150.5, obtenido ${modelo.patios.sumaToneladas}`);
assert(modelo.patios.comparacionTon && modelo.patios.comparacionTon.includes('150,50 t'), `comparacionTon debe incluir 150,50 t, obtenido ${modelo.patios.comparacionTon}`);

const html = RC.cuerpoReporteCompleto(modelo, { ocultas: [] });
assert(html.includes('Total Entradas (Escombros)') && html.includes('160,00 t'), 'HTML debe mostrar tarjeta Total Entradas (Escombros)');
assert(html.includes('Total Salidas (Procesado)') && html.includes('140,00 t'), 'HTML debe mostrar tarjeta Total Salidas (Procesado)');
assert(html.includes('Toneladas (t)') && html.includes('150,50 t'), 'HTML debe mostrar columna Toneladas (t) en Patios');

// 4. Rango de varios días: la comparación de Patios usa Escombros (entradas), no el total combinado
const modeloRango = RC.modeloReporteCompleto({
  sitio: 'CDT',
  desde: '2026-12-20',
  hasta: '2026-12-21',
  movimientos: [
    { ...movBase, id: 'r1', fecha: '2026-12-20', viajes: 5, toneladas: 150, unidadIngresada: CO.MARCA_PATIO_PARTE },
    { ...movBase, id: 'r2', fecha: '2026-12-21', viajes: 4, toneladas: 100, unidadIngresada: CO.MARCA_PATIO_PARTE },
  ],
  listas: patios,
  unidades: [],
  reportes: [
    {
      fecha: '2026-12-20',
      viajesTotal: 10,
      toneladasTotal: 300,
      empresas: [{ nombre: 'EMP 1', viajes: 10, toneladas: 300, productos: { escombros: { viajes: 5, toneladas: 160 }, procesado: { viajes: 5, toneladas: 140 } } }],
      frentes: [],
    },
    {
      fecha: '2026-12-21',
      viajesTotal: 8,
      toneladasTotal: 220,
      empresas: [{ nombre: 'EMP 1', viajes: 8, toneladas: 220, productos: { escombros: { viajes: 4, toneladas: 100 }, procesado: { viajes: 4, toneladas: 120 } } }],
      frentes: [],
    },
  ],
  produccion: [],
});
assert(
  modeloRango.patios.comparacion && modeloRango.patios.comparacion.includes('Patios 9 · Reporte 9 · sin diferencia'),
  `rango debe comparar viajes contra Escombros (9 vs 9), obtenido: ${modeloRango.patios.comparacion}`,
);
assert(
  modeloRango.patios.comparacionTon && modeloRango.patios.comparacionTon.includes('250,00 t') && modeloRango.patios.comparacionTon.includes('260,00 t'),
  `rango debe comparar toneladas contra Escombros (250 vs 260), obtenido: ${modeloRango.patios.comparacionTon}`,
);

console.log(`test-cdt-toneladas-entrada: ${ok} ok · ${fail} fallos`);
if (fail > 0) process.exit(1);
