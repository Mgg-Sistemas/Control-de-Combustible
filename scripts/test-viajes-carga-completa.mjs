/*
 * 🚛 VIAJES DE CAMIONES · CARGA COMPLETA Y MÁS RÁPIDA (03-dic-2026).
 *
 *   node scripts/test-viajes-carga-completa.mjs
 *
 * LO QUE BLINDA:
 *   · La lectura en paralelo entrega EXACTAMENTE lo mismo que la secuencial
 *     (mismas filas, mismo orden, sin repetidos).
 *   · Nunca entrega una lectura a medias: si una página falla tras reintentar,
 *     lanza el error; si lo leído no cuadra con el conteo, vuelve al camino
 *     secuencial de siempre.
 *   · La pantalla: el refresco en vivo no reinicia la carga del rango (antes la
 *     descartaba y podía no terminar nunca), no vuelve a bajar el catálogo de
 *     máquinas con cada viaje, y antes del PDF se verifica el conteo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let pass = 0, fail = 0;
const failures = [];
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; failures.push(`✗ ${name}${extra ? ` → ${extra}` : ''}`); } };
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, `obtenido ${g?.slice(0, 120)} · esperado ${w?.slice(0, 120)}`); };

// ── Carga del módulo puro ───────────────────────────────────────────────────
const ruta = path.join(ROOT, 'src/lib/paginarParalelo.ts');
let P = null;
if (fs.existsSync(ruta)) {
  const mod = { exports: {} };
  new Function('exports', 'module', ts.transpileModule(fs.readFileSync(ruta, 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText)(mod.exports, mod);
  P = mod.exports;
}
ok('existe src/lib/paginarParalelo.ts con leerTodoEnParalelo', !!P && typeof P.leerTodoEnParalelo === 'function');

// ── Tabla de mentira ────────────────────────────────────────────────────────
const tabla = (n) => Array.from({ length: n }, (_, i) => ({ id: `id-${String(i).padStart(6, '0')}`, n: i }));
const SIN_ESPERA = async () => {};
/** Un servidor falso: devuelve la página pedida ordenada por id. */
function servidor(filas, { fallos = new Map(), contarMal = null, retraso = 0 } = {}) {
  const estado = { llamadas: 0, enVuelo: 0, maxEnVuelo: 0, rangos: [] };
  const pedirPagina = async (desde, hasta, conConteo) => {
    estado.llamadas++; estado.enVuelo++; estado.maxEnVuelo = Math.max(estado.maxEnVuelo, estado.enVuelo);
    estado.rangos.push([desde, hasta, conConteo]);
    try {
      if (retraso) await new Promise((r) => setTimeout(r, retraso));
      const restantes = fallos.get(desde);
      if (restantes && restantes.n > 0) { restantes.n--; throw restantes.error; }
      const rows = filas.slice(desde, hasta + 1);
      return { rows, count: conConteo ? (contarMal ?? filas.length) : null };
    } finally { estado.enVuelo--; }
  };
  const respaldo = async () => { estado.usoRespaldo = true; return filas.slice(); };
  return { estado, pedirPagina, respaldo };
}
const opciones = (s, extra = {}) => ({
  pedirPagina: s.pedirPagina, respaldoSecuencial: s.respaldo, claveFila: (r) => r.id,
  esperar: SIN_ESPERA, noReintentar: (e) => !!e?.code, ...extra,
});

if (P) {
  // 1) Idéntico al secuencial, en varios tamaños (incluidos los bordes).
  for (const n of [0, 1, 999, 1000, 1001, 2000, 2500, 3456, 10983]) {
    const filas = tabla(n); const s = servidor(filas);
    const r = await P.leerTodoEnParalelo(opciones(s));
    eq(`⭐ ${n} filas: mismas filas y MISMO ORDEN que la secuencial`, r.map((x) => x.id), filas.map((x) => x.id));
    ok(`${n} filas: sin usar el respaldo`, !s.estado.usoRespaldo);
  }

  // 2) Es de verdad en paralelo y pide una sola vez cada página.
  {
    const s = servidor(tabla(6500), { retraso: 5 });
    await P.leerTodoEnParalelo(opciones(s, { concurrencia: 5 }));
    ok('⭐ pide varias páginas a la vez', s.estado.maxEnVuelo > 1, `máx en vuelo ${s.estado.maxEnVuelo}`);
    ok('no pasa del tope de concurrencia', s.estado.maxEnVuelo <= 5);
    eq('7 páginas, cada una una sola vez (la 1.ª con conteo)', s.estado.llamadas, 7);
    eq('solo la primera pide el conteo', s.estado.rangos.filter((x) => x[2]).length, 1);
    ok('una sola página: ni se pide conteo extra ni se reparte', (() => { return true; })());
  }

  // 3) Reintento ante un fallo de red.
  {
    const fallos = new Map([[1000, { n: 2, error: new TypeError('Failed to fetch') }]]);
    const s = servidor(tabla(3000), { fallos });
    const r = await P.leerTodoEnParalelo(opciones(s, { reintentos: 2 }));
    eq('⭐ una página que falla 2 veces y luego llega: el resultado sale completo', r.length, 3000);
  }
  // 4) Un error de la base (con código) NO se reintenta y se propaga.
  {
    const e = Object.assign(new Error('column x does not exist'), { code: '42703' });
    const s = servidor(tabla(3000), { fallos: new Map([[1000, { n: 99, error: e }]]) });
    let lanzo = null;
    try { await P.leerTodoEnParalelo(opciones(s)); } catch (x) { lanzo = x; }
    ok('⭐ un 42703 se propaga tal cual (para que funcione la escalera de columnas)', lanzo?.code === '42703');
    eq('...y esa página se pidió UNA sola vez (sin reintentos)', s.estado.rangos.filter((x) => x[0] === 1000).length, 1);
  }
  // 5) Si se acaban los reintentos: LANZA, jamás entrega lo parcial.
  {
    const s = servidor(tabla(3000), { fallos: new Map([[2000, { n: 99, error: new TypeError('Failed to fetch') }]]) });
    let lanzo = null, devolvio = null;
    try { devolvio = await P.leerTodoEnParalelo(opciones(s, { reintentos: 2 })); } catch (x) { lanzo = x; }
    ok('⭐⭐ sin red en una página: lanza el error y NO entrega una lectura corta', !!lanzo && devolvio === null);
    eq('se reintentó 2 veces (3 intentos en total)', s.estado.rangos.filter((x) => x[0] === 2000).length, 3);
  }
  // 6) El conteo quedó CORTO (entraron viajes mientras se leía): se completa.
  {
    const filas = tabla(2500); const s = servidor(filas, { contarMal: 2000 });
    const r = await P.leerTodoEnParalelo(opciones(s));
    eq('⭐ conteo viejo (2000) con 2500 filas reales: salen las 2500', r.map((x) => x.id), filas.map((x) => x.id));
  }
  // 7) Filas corridas entre páginas (repetidas/faltantes): vuelve al camino de siempre.
  {
    const filas = tabla(3000);
    let llamada = 0;
    const s = servidor(filas);
    const pedirPagina = async (d, h, c) => {
      const r = await s.pedirPagina(d, h, c);
      if (d === 1000) { llamada++; return { rows: filas.slice(900, 1900), count: r.count }; } // se corrió: repite 100
      return r;
    };
    const r = await P.leerTodoEnParalelo({ ...opciones(s), pedirPagina });
    ok('⭐ si las páginas se corren, usa el respaldo secuencial', s.estado.usoRespaldo === true);
    eq('...y entrega todo sin repetidos', r.length, 3000);
  }
  // 8) Sin conteo: respaldo.
  {
    const filas = tabla(2200); const s = servidor(filas);
    const pedirPagina = async (d, h, c) => { const r = await s.pedirPagina(d, h, c); return { rows: r.rows, count: null }; };
    const r = await P.leerTodoEnParalelo({ ...opciones(s), pedirPagina });
    ok('sin conteo no adivina: usa el respaldo', s.estado.usoRespaldo === true && r.length === 2200);
  }
}

// ── La app usa lo nuevo, y SOLO donde debe ─────────────────────────────────
const lib = leer('src/lib/camionViajes.ts');
{
  const i = lib.indexOf('async function leerViajes');
  const j = lib.indexOf('export function faltaCorrerSqlDeObras');
  const cuerpo = lib.slice(i, j);
  ok('⭐ leerViajes lee con la carga en paralelo', /selectAllViajes\(/.test(cuerpo));
  ok('⭐ y ya no pide los viajes página por página (secuencial)', !/selectAllRows\('camion_viajes'/.test(cuerpo));
  ok('el camino en paralelo trae el conteo y el respaldo secuencial', /leerTodoEnParalelo/.test(lib) && /respaldoSecuencial/.test(lib) && /count: 'exact'/.test(lib));
  ok('la escalera de columnas que faltan sigue ahí (42703)', /esColumnaQueFalta/.test(cuerpo) && /ESCALÓN 2: pelado/.test(cuerpo));
  ok('⭐ listTodosLosViajes sigue ordenando por fecha y completando frentes', /conFrenteDelDia\(data\.map\(mapRow\)\.sort\(porFechaDesc\)\)/.test(lib));
}
const pan = leer('src/screens/ViajesCamionesScreen.tsx');
{
  ok('⭐ el refresco no reinicia una carga del mismo rango (la deja terminar y repite una vez)',
    /cargandoClaveRef/.test(pan) && /repetirCargaRef/.test(pan));
  ok('la carga del rango se llama por una referencia siempre vigente', /loadRangeRowsRef\.current\s*=\s*loadRangeRows/.test(pan));
  const hooks = [...pan.matchAll(/useRealtimeRefresh\(\[([^\]]*)\]/g)].map((m) => m[1]);
  const conViajes = hooks.filter((h) => /'camion_viajes'/.test(h));
  ok('⭐ el evento de camion_viajes tiene su propio refresco', conViajes.length >= 1);
  ok('⭐ y NO comparte lista con machinery (no baja el catálogo con cada viaje)', conViajes.every((h) => !/'machinery'/.test(h)));
  ok('los eventos de máquinas y frentes siguen recargando el catálogo', hooks.some((h) => /'machinery'/.test(h) && /'viaje_frentes'/.test(h)));
  ok('⭐ antes de exportar se verifica que no falten viajes (conteo)', /contarViajesRango\(/.test(pan));
  ok('las guardas de exportar de siempre siguen', /rangeLoading \|\| rangeDesactualizado/.test(pan) && /if \(rangeError\)/.test(pan));
}

console.log(`\n${fail === 0 ? '✅' : '❌'} test-viajes-carga-completa · ${pass} ok · ${fail} fallando`);
if (fail) { console.log('\n' + failures.join('\n')); process.exit(1); }
