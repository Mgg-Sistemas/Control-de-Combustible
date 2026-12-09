// 📊 REPORTE PERSONALIZADO: FILTRO POR FRENTE Y EMPRESA UNIFICADA (08-dic-2026)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const origLoad = require.extensions['.ts'];
require.extensions['.ts'] = function loadTsExt(mod, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  mod._compile(out, filename);
};

const P = require(path.join(ROOT, 'src/lib/reporteMaquinariaPersonalizado.ts'));
const F = require(path.join(ROOT, 'src/lib/frentesReporte.ts'));
if (origLoad) require.extensions['.ts'] = origLoad;

let ok = 0;
const fallas = [];
const check = (cond, msg, extra) => {
  if (cond) ok++;
  else fallas.push('  ✗ ' + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : ''));
};
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg, { esperado: b, obtenido: a });
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const cat = [
  { ...P.filaVacia('m1'), code: 'EX-01', empresa: 'SOS La Guaira', frente: 'Frente Macuto', estado: 'Operativa' },
  { ...P.filaVacia('m2'), code: 'EX-02', empresa: 'Construcciones Liccione, C.A.', frente: 'Frente Maiquetía', estado: 'Operativa' },
  { ...P.filaVacia('m3'), code: 'EX-03', empresa: 'Minería Internacional TS C.A.', frente: '', estado: 'Averiada' },
  { ...P.filaVacia('veh-1'), code: 'V-01', empresa: 'SOS La Guaira', frente: '', estado: 'Operativa' },
];

// 1) frentesCatalogoPersonalizado
const frentes = P.frentesCatalogoPersonalizado(cat, 'maq');
eq(frentes.map((f) => f.nombre), ['Frente Macuto', 'Frente Maiquetía', 'Sin frente'], 'ordena frentes y deja Sin frente al final');
eq(frentes.map((f) => f.count), [1, 1, 1], 'cuenta equipos por frente');

// 2) filtrarCatalogoPersonalizado por uno o varios frentes
const resUno = P.filtrarCatalogoPersonalizado({ catalogo: cat, fuente: 'maq', frentesSel: ['Frente Macuto'] });
eq(resUno.map((x) => x.id), ['m1'], 'filtra por 1 frente');

const resVarios = P.filtrarCatalogoPersonalizado({ catalogo: cat, fuente: 'maq', frentesSel: ['Frente Macuto', 'Sin frente'] });
eq(resVarios.map((x) => x.id), ['m1', 'm3'], 'filtra por varios frentes a la vez');

// 3) aplicarEmpresaUnificadaPersonalizado no muta el arreglo original
const unif = P.aplicarEmpresaUnificadaPersonalizado(cat.slice(0, 2), 'Golden Touch 1127 C.A.');
eq(unif.map((x) => x.empresa), ['Golden Touch 1127 C.A.', 'Golden Touch 1127 C.A.'], 'reemplaza empresa en vista/PDF');
eq(cat[0].empresa, 'SOS La Guaira', 'mantiene intacta la empresa original en el catálogo');
eq(cat[1].empresa, 'Construcciones Liccione, C.A.', 'mantiene intacta la segunda empresa en el catálogo');

const sinUnif = P.aplicarEmpresaUnificadaPersonalizado(cat.slice(0, 2), '   ');
eq(sinUnif.map((x) => x.empresa), ['SOS La Guaira', 'Construcciones Liccione, C.A.'], 'vacío mantiene empresas originales');

// 4) cuerpoReportePersonalizado refleja empresa unificada en HTML
const html = P.cuerpoReportePersonalizado({
  filas: unif,
  opciones: { ...P.OPCIONES_PERSONALIZADO_INICIAL, sinPorEmpresa: false },
  nota: '',
  dias: 1,
  agruparPor: 'empresa',
});
check(html.includes('Golden Touch 1127 C.A.') && !html.includes('Construcciones Liccione'), 'el PDF muestra únicamente la empresa unificada');
check(html.includes('<th>Frente</th>') && html.includes('Frente Macuto'), 'el PDF muestra la columna Frente cuando sinFrente=false');
const htmlSinFrente = P.cuerpoReportePersonalizado({
  filas: unif,
  opciones: { ...P.OPCIONES_PERSONALIZADO_INICIAL, sinFrente: true },
  nota: '',
  dias: 1,
  agruparPor: 'ninguno',
});
check(!htmlSinFrente.includes('<th>Frente</th>') && !htmlSinFrente.includes('Frente Macuto'), 'ocultar Frente (sinFrente=true) lo quita del PDF');
check(P.PASTILLAS_PERSONALIZADO.some((p) => p.key === 'sinFrente' && p.chip === '🚫 Frente'), 'existe pastilla 🚫 Frente para ocultarlo');

// 5) Cableado en Card, frentesReporte y Manual
const frentesCatMap = new Map([['cdt playa escondida', 'CDT PLAYA ESCONDIDA']]);
const mapaFrentes = F.resolverFrentePorMaquinaCombinado({
  asigMaq: [
    // m1: tuvo frente el 19/10, pero le quitaron el frente el 11/11 (frenteId vacío)
    { machineryId: 'm1', frenteId: 'f1', frenteNombre: 'cdt playa escondida', jornada: '2026-10-19', creadoAt: '2026-10-19T10:00:00Z' },
    { machineryId: 'm1', frenteId: '', frenteNombre: '', jornada: '2026-11-11', creadoAt: '2026-11-11T10:00:00Z' },
    // m2: sigue vigente en Maquinaria
    { machineryId: 'm2', frenteId: 'f1', frenteNombre: 'cdt playa escondida', jornada: '2026-10-19', creadoAt: '2026-10-19T10:00:00Z' },
  ],
  asigViajes: [
    // m1 tuvo un viaje el 12/10 en Playa Escondida, pero NO debe revivir porque se retiró explícitamente en Maquinaria
    { machineryId: 'm1', frenteId: 'fv1', frenteNombre: 'CDT PLAYA ESCONDIDA', jornada: '2026-10-12', creadoAt: '2026-10-12T10:00:00Z' },
    // m3 nunca estuvo en Maquinaria: sí toma el frente de Viajes
    { machineryId: 'm3', frenteId: 'fv1', frenteNombre: 'CDT PLAYA ESCONDIDA', jornada: '2026-12-08', creadoAt: '2026-12-08T10:00:00Z' },
  ],
  fecha: '2026-12-09',
  frentesCatMap,
});
check(!mapaFrentes.has('m1'), 'retiro explícito en Maquinaria (frenteId vacío) NO cae al respaldo de Viajes');
check(mapaFrentes.get('m2') === 'CDT PLAYA ESCONDIDA', 'equipo vigente en Maquinaria conserva su frente');
check(mapaFrentes.get('m3') === 'CDT PLAYA ESCONDIDA', 'equipo sin historial en Maquinaria toma el frente de Viajes');

const card = leer('src/components/ReporteMaquinariaPersonalizadoCard.tsx');
const manual = leer('src/screens/ManualScreen.tsx');
check(card.includes('frentesCatalogoPersonalizado') && card.includes('Filtrar por frente'), 'Card integra filtro múltiple por frente');
check(card.includes('FRENTES_VIAJES') && card.includes('resolverFrentePorMaquinaCombinado'), 'Card sincroniza frentes desde reporte de frentes y viajes de camiones respetando retiros');
check(card.includes('catalogoAbierto') && card.includes('filasListaAbierta') && card.includes('filaEditandoId'), 'Card hace colapsables catálogo y filas del papel (edición individual)');
check(card.includes('aplicarEmpresaUnificadaPersonalizado') && card.includes('Mostrar todas las máquinas a nombre de'), 'Card integra selector de empresa unificada');
check(manual.includes('08/12/2026') && manual.includes('EMPRESA UNIFICADA EN REPORTE PERSONALIZADO'), 'ManualScreen documenta el cambio con fecha 08/12/2026');

console.log(`test-reporte-personalizado-frente-empresa: ${ok} checks ok${fallas.length ? `, ${fallas.length} fallas` : ''}`);
if (fallas.length) {
  console.error(fallas.join('\n'));
  process.exit(1);
}
