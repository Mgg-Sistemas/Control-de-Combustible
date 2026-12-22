// Pruebas unitarias de cuadre de Total Neto (Ferroso / Otros sin clasificar) y nota
// aclaratoria de Producción de Trituración en Reporte Completo CDT (22-dic-2026).
// Ejecutar: node scripts/test-centro-operaciones-cuadre-toneladas.mjs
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
    if (spec === 'react-native') return { Platform: { OS: 'web' } };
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

const RC = loadTs('src/lib/centroOperacionesReporteCompleto.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1) Caso real CDT (14/12 al 20/12): Total Neto > Entradas + Salidas → aparece tarjeta Otros / Sin clasificar y nota de cuadre
{
  const modelo = RC.modeloReporteCompleto({
    sitio: 'CDT',
    desde: '2026-12-14',
    hasta: '2026-12-15',
    hoy: '2026-12-22',
    reportes: [
      {
        id: 'r1',
        sitioId: 's1',
        fecha: '2026-12-14',
        viajesTotal: 100,
        toneladasTotal: 2500,
        empresas: [
          { nombre: 'TFI', viajes: 60, toneladas: 1500, producto: 'escombros', productos: { escombros: { viajes: 60, toneladas: 1500 } } },
          { nombre: 'GOLDEN TOUCH', viajes: 40, toneladas: 1000, producto: 'procesado', productos: { procesado: { viajes: 40, toneladas: 1000 } } },
        ],
        frentes: [],
      },
      {
        id: 'r2',
        sitioId: 's1',
        fecha: '2026-12-15',
        // Reporte del 15/12 sin etiquetas de producto (27 viajes / 134,50 t)
        viajesTotal: 27,
        toneladasTotal: 134.5,
        empresas: [{ nombre: 'TFI', viajes: 27, toneladas: 134.5 }],
        frentes: [],
      },
    ],
    produccion: [
      {
        id: 'p1',
        sitioId: 's1',
        fecha: '2026-12-14',
        equipoId: 'eq1',
        equipoNombre: 'TRITURADORA 1',
        modo: 'mixto',
        horas: 10,
        tPorHora: 200,
        toneladas: 2000,
        reparto: [{ producto: 'Triturado mixto', pct: 100, factor: 1.2 }],
        nota: null,
        creadoPor: null,
        creadoAt: null,
        editadoPor: null,
        editadoAt: null,
      },
    ],
    movimientos: [],
    listas: [],
    maquinas: [],
    segregacion: [],
  });

  const rg = modelo.reporteGeneral;
  check('Detecta exactamente 27 viajes y 134,50 t en otrosSinClasificar',
    rg.otrosSinClasificar !== null && rg.otrosSinClasificar.viajes === 27 && rg.otrosSinClasificar.toneladas === 134.5,
    JSON.stringify(rg.otrosSinClasificar),
  );
  check('Entradas + Salidas + Otros cuadran 100% con Total Neto',
    rg.entradas.viajes + rg.salidas.viajes + rg.otrosSinClasificar.viajes === rg.viajesTotal &&
      Math.abs((rg.entradas.toneladas + rg.salidas.toneladas + rg.otrosSinClasificar.toneladas) - rg.toneladasTotal) < 0.01,
  );

  const html = RC.cuerpoReporteCompleto(modelo, {});
  check('HTML de Sección 1 muestra tarjeta Otros / Sin clasificar y nota de cuadre',
    html.includes('Otros / Sin clasificar') && html.includes('Cuadre de Total Neto:'),
  );
  check('HTML de Sección 2 incluye nota aclaratoria de producción estimada en planta vs salidas',
    html.includes('Producción estimada en planta (horas trabajadas × t/h)') && html.includes('Total Salidas de la Sección 1'),
  );
}

// 2) Cuando Entradas + Salidas ya suman el 100% del Total Neto, NO aparece Otros / Sin clasificar
{
  const modelo = RC.modeloReporteCompleto({
    sitio: 'CDT',
    desde: '2026-12-14',
    hasta: '2026-12-14',
    hoy: '2026-12-22',
    reportes: [
      {
        id: 'r1',
        sitioId: 's1',
        fecha: '2026-12-14',
        viajesTotal: 100,
        toneladasTotal: 2500,
        empresas: [
          { nombre: 'TFI', viajes: 60, toneladas: 1500, producto: 'escombros', productos: { escombros: { viajes: 60, toneladas: 1500 } } },
          { nombre: 'GOLDEN TOUCH', viajes: 40, toneladas: 1000, producto: 'procesado', productos: { procesado: { viajes: 40, toneladas: 1000 } } },
        ],
        frentes: [],
      },
    ],
    produccion: [],
    movimientos: [],
    listas: [],
    maquinas: [],
    segregacion: [],
  });
  check('Sin diferencia: otrosSinClasificar es null y no ensucia el HTML',
    modelo.reporteGeneral.otrosSinClasificar === null && !RC.cuerpoReporteCompleto(modelo, {}).includes('Otros / Sin clasificar'),
  );
}

console.log(`test-centro-operaciones-cuadre-toneladas: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
