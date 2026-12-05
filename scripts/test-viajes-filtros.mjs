/*
 * LOS FILTROS DE LA LISTA COMPLETA DE VIAJES (22-ago-2026).
 *
 * Lo que fijan estos casos es UNA sola cosa, dicha de varias maneras: el numero
 * que sale en el chip tiene que ser el numero de viajes que van a salir abajo.
 * Antes no lo era — los contadores se calculaban sobre el rango de fechas
 * entero, ignorando los otros filtros marcados, asi que con un listero marcado
 * los chips de empresa seguian mostrando el total de TODOS los listeros.
 *
 *   node scripts/test-viajes-filtros.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const srcPath = path.join(ROOT, 'src/lib/viajesFiltros.ts');
const out = ts.transpileModule(fs.readFileSync(srcPath, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
}).outputText;
const m = new Module(srcPath);
m.filename = srcPath;
m.paths = Module._nodeModulePaths(path.dirname(srcPath));
m._compile(out, m.filename);
const { pasaFiltros, opcionesDeEje, conCatalogoOpciones, marcadosFueraDelRango, etiquetaRangoViajes, tiqueBuscado, coincideTique, normalizaHora, pasaRangoHoras, textoRangoHoras, esFechaISODia, agregarDiaEspecifico, TODOS_LOS_EJES_FILTRO } = m.exports;

let pass = 0, fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) pass++; else { fail++; failures.push(`✗ ${name}\n    esperado: ${w}\n    obtenido: ${g}`); }
};

const cmp = (a, b) => String(a).localeCompare(String(b), 'es');
// Lo marcado va en Map id->etiqueta: la etiqueta es lo unico que permite
// dibujar el chip de algo que ya no aparece en ningun viaje del rango.
const mk = (ids) => new Map(ids.map((id) => [id, id]));
const sel = (l = [], e = [], c = [], t = []) => ({ listero: mk(l), empresa: mk(e), camion: mk(c), turno: mk(t) });
const clavesDe = (r) => ({ listero: r.listero, empresa: r.empresa, camion: r.camion, turno: r.turno });
const opcionEn = (eje) => (r) => ({ id: r[eje], label: r[eje] });
const opts = (rows, eje, s) => opcionesDeEje(rows, eje, clavesDe, opcionEn(eje), s, cmp);
const conteo = (rows, eje, s) => Object.fromEntries(opts(rows, eje, s).map((o) => [o.id, o.count]));
const visibles = (rows, eje, s) => opts(rows, eje, s).map((o) => o.id);
/** Lo que realmente termina en la lista de abajo y en el PDF. */
const listados = (rows, s) => rows.filter((r) => pasaFiltros(clavesDe(r), s)).length;
const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);

// Un dia cualquiera: 2 listeros, 2 empresas, 3 camiones, 2 turnos.
// ely trabaja SOLO de dia (4). arcy es nocturno (2) con un viaje suelto de
// dia (1) — el caso que de verdad cruza los ejes.
const v = (listero, empresa, camion, turno = 'day') => ({ listero, empresa, camion, turno });
const ROWS = [
  v('ely', 'beraca', 'c1'), v('ely', 'beraca', 'c1'), v('ely', 'beraca', 'c2'),
  v('ely', 'savanna', 'c3'),
  v('arcy', 'beraca', 'c1'),
  v('arcy', 'savanna', 'c3', 'night'), v('arcy', 'savanna', 'c3', 'night'),
];
// ely: 4 (beraca 3, savanna 1) - arcy: 3 (beraca 1, savanna 2)
// beraca: 4 - savanna: 3 - c1: 3 - c2: 1 - c3: 3
// ☀️ dia: 5 (los 4 de ely + el suelto de arcy) - 🌙 noche: 2 (arcy en savanna/c3)

// -- 1) SIN NADA MARCADO: los contadores son el rango entero -----------------
eq('listeros sin filtros', conteo(ROWS, 'listero', sel()), { arcy: 3, ely: 4 });
eq('empresas sin filtros', conteo(ROWS, 'empresa', sel()), { beraca: 4, savanna: 3 });
eq('camiones sin filtros', conteo(ROWS, 'camion', sel()), { c1: 3, c2: 1, c3: 3 });
eq('los tres ejes suman el mismo total',
  [suma(conteo(ROWS, 'listero', sel())), suma(conteo(ROWS, 'empresa', sel())), suma(conteo(ROWS, 'camion', sel()))],
  [ROWS.length, ROWS.length, ROWS.length]);

// -- 2) EL BUG: con un listero marcado, los otros ejes tienen que bajar ------
const soloEly = sel(['ely']);
eq('* empresas con ELY marcado', conteo(ROWS, 'empresa', soloEly), { beraca: 3, savanna: 1 });
eq('* camiones con ELY marcado', conteo(ROWS, 'camion', soloEly), { c1: 2, c2: 1, c3: 1 });
// Y el propio eje NO se filtra a si mismo: si no, arcy caeria a 0 y no habria
// forma de comparar ni de marcarlo tambien.
eq('* el eje marcado se sigue viendo entero', conteo(ROWS, 'listero', soloEly), { arcy: 3, ely: 4 });
eq('* el chip de empresa coincide con lo que se lista',
  conteo(ROWS, 'empresa', soloEly).beraca, listados(ROWS, sel(['ely'], ['beraca'])));

// -- 3) DOS EJES A LA VEZ ---------------------------------------------------
const elyEnBeraca = sel(['ely'], ['beraca']);
eq('camiones con ELY + BERACA', conteo(ROWS, 'camion', elyEnBeraca), { c1: 2, c2: 1 });
eq('el chip del camion coincide con lo listado',
  conteo(ROWS, 'camion', elyEnBeraca).c1, listados(ROWS, sel(['ely'], ['beraca'], ['c1'])));
eq('c3 desaparece de camiones (ELY no lo uso en BERACA)', visibles(ROWS, 'camion', elyEnBeraca), ['c1', 'c2']);

// Marcar DOS opciones del mismo eje suma, no resta.
eq('dos listeros marcados = todo', listados(ROWS, sel(['ely', 'arcy'])), 7);
eq('dos empresas marcadas = todo', listados(ROWS, sel([], ['beraca', 'savanna'])), 7);

// -- 4) UNA OPCION MARCADA NUNCA DESAPARECE, AUNQUE CAIGA A 0 ---------------
// Si desapareciera, quedaria un filtro activo invisible: lista vacia y sin
// manera de saber que la esta tapando.
const c3ConEly = sel(['ely'], ['beraca'], ['c3']);
eq('* el camion marcado sigue visible con cuenta 0', conteo(ROWS, 'camion', c3ConEly).c3, 0);
eq('* y se puede desmarcar porque el chip esta ahi', visibles(ROWS, 'camion', c3ConEly).includes('c3'), true);
eq('* la lista queda vacia, coherente con el 0', listados(ROWS, c3ConEly), 0);
// Ojo: aca NINGUNO de los tres sobra por si solo (ely, beraca y c3 existen en
// el rango); lo que no existe es la COMBINACION. El aviso no debe senalar a uno.
eq('* una combinacion imposible no culpa a ningun filtro suelto',
  marcadosFueraDelRango(ROWS, clavesDe, c3ConEly), []);

// El caso de cambiar de dia: quedo marcado un listero que ese dia no trabajo.
const otroDia = [v('arcy', 'beraca', 'c1')];
const marcadoElyOtroDia = sel(['ely']);
eq('* el listero marcado que no trabajo ese dia NO se pierde de la vista',
  visibles(otroDia, 'listero', marcadoElyOtroDia), ['arcy', 'ely']);
eq('* y sale en 0', conteo(otroDia, 'listero', marcadoElyOtroDia).ely, 0);
eq('* con la lista vacia', listados(otroDia, marcadoElyOtroDia), 0);
// ⭐ El aviso dice de QUE EJE es cada sobrante. Sin el eje, un mensaje como
// «(MGG, MGG)» es irresoluble cuando un listero se apellida igual que una
// empresa — y eso es exactamente lo que pasaba antes.
eq('* el aviso dice cual filtro sobra Y de que eje',
  marcadosFueraDelRango(otroDia, clavesDe, marcadoElyOtroDia), [{ eje: 'listero', label: 'ely' }]);
eq('* sin filtros no hay nada que avisar', marcadosFueraDelRango(otroDia, clavesDe, sel()), []);
// Dos sobrantes de ejes distintos con la MISMA etiqueta: sin el eje serian
// indistinguibles.
eq('* dos homonimos de ejes distintos se distinguen',
  marcadosFueraDelRango(otroDia, clavesDe, sel(['MGG'], ['MGG'])),
  [{ eje: 'listero', label: 'MGG' }, { eje: 'empresa', label: 'MGG' }]);
eq('* el turno tambien se reporta con su eje',
  marcadosFueraDelRango([v('ely', 'beraca', 'c1')], clavesDe, sel([], [], [], ['night'])),
  [{ eje: 'turno', label: 'night' }]);

// -- 4b) EL TURNO ES UN EJE MAS -------------------------------------------
// Va por el mismo camino que los otros tres a proposito: si fuera un filtro
// aparte, marcar «noche» no bajaria las cuentas de empresa/listero/camion y la
// pantalla se contradiria en cuanto se marcaran juntos.
const soloNoche = sel([], [], [], ['night']);
eq('turnos sin filtros', conteo(ROWS, 'turno', sel()), { day: 5, night: 2 });
eq('* marcar NOCHE baja las cuentas de listero', conteo(ROWS, 'listero', soloNoche), { arcy: 2 });
eq('* marcar NOCHE baja las cuentas de empresa', conteo(ROWS, 'empresa', soloNoche), { savanna: 2 });
eq('* marcar NOCHE baja las cuentas de camion', conteo(ROWS, 'camion', soloNoche), { c3: 2 });
eq('* y el eje turno NO se filtra a si mismo', conteo(ROWS, 'turno', soloNoche), { day: 5, night: 2 });
eq('* lo listado con NOCHE coincide con su chip', listados(ROWS, soloNoche), 2);
eq('marcar los DOS turnos es no filtrar', listados(ROWS, sel([], [], [], ['day', 'night'])), 7);

// ⭐ ely DESAPARECE de los chips de listero cuando se marca noche, y esta bien:
// no tiene un solo viaje nocturno. Es lo que hace util la fila —dice QUIENES
// trabajaron de noche— y es distinto del caso protegido de mas arriba, donde lo
// que no puede desaparecer es un filtro MARCADO (ese si tapa la lista).
eq('* ely no sale entre los listeros de noche: no trabajo ninguna', visibles(ROWS, 'listero', soloNoche), ['arcy']);
eq('* pero si ely estuviera MARCADO, seguiria visible en 0',
  visibles(ROWS, 'listero', sel(['ely'], [], [], ['night'])), ['arcy', 'ely']);
eq('* ely de noche no da nada', listados(ROWS, sel(['ely'], [], [], ['night'])), 0);

// arcy trabaja los dos turnos: el cruce turno x listero tiene que cuadrar.
eq('arcy de dia tiene 1', listados(ROWS, sel(['arcy'], [], [], ['day'])), 1);
eq('arcy de noche tiene 2', listados(ROWS, sel(['arcy'], [], [], ['night'])), 2);
eq('* y dia + noche de arcy da su total', 1 + 2, listados(ROWS, sel(['arcy'])));
// El desglose por turno de TODO tiene que sumar el total, sin perder ni repetir.
eq('* dia + noche = total general',
  listados(ROWS, sel([], [], [], ['day'])) + listados(ROWS, sel([], [], [], ['night'])), ROWS.length);

// ⚠️ Con el rango VACIO la libreria reporta TODO lo marcado como «fuera del
// rango» — es correcto literalmente, pero como mensaje culpa a un filtro
// inocente: el usuario lo quita y la lista sigue vacia porque ese dia no se
// trabajo. Por eso la pantalla solo pregunta cuando hay filas (ver
// `filtrosSobrantes` en ViajesCamionesScreen).
eq('* con el rango vacio, todo lo marcado sale «fuera»',
  marcadosFueraDelRango([], clavesDe, sel(['ely'])), [{ eje: 'listero', label: 'ely' }]);

// -- 5) BORDES --------------------------------------------------------------
eq('sin viajes no hay opciones', opts([], 'listero', sel()), []);
eq('sin viajes tampoco revienta el listado', listados([], sel(['ely'])), 0);
eq('un solo viaje', conteo([v('ely', 'beraca', 'c1')], 'listero', sel()), { ely: 1 });
// Orden: por etiqueta, con el comparador de la app (arcy antes que ely).
eq('las opciones salen ordenadas por nombre', visibles(ROWS, 'listero', sel()), ['arcy', 'ely']);
// Claves vacias (empresa sin asignar) se tratan como una mas, no se pierden.
const conSinEmpresa = [...ROWS, v('ely', '__sin_empresa__', 'c9')];
eq('«sin empresa» es una opcion mas', conteo(conSinEmpresa, 'empresa', sel()).__sin_empresa__, 1);
eq('y filtra bien', listados(conSinEmpresa, sel([], ['__sin_empresa__'])), 1);

// -- 6) INVARIANTE GENERAL: chip == lista, para TODA combinacion -------------
// Barrido a fuerza bruta: para cada eje y cada opcion, marcar esa opcion y
// comprobar que la lista de abajo trae exactamente lo que decia el chip.
let descuadres = 0;
const combos = [sel(), sel(['ely']), sel(['arcy']), sel([], ['beraca']), sel([], ['savanna']),
  sel([], [], ['c1']), sel(['ely'], ['beraca']), sel(['arcy'], ['savanna']), sel(['ely'], [], ['c3']),
  sel([], [], [], ['day']), sel([], [], [], ['night']), sel(['arcy'], [], [], ['night']),
  sel([], ['beraca'], [], ['day'])];
for (const base of combos) {
  for (const eje of ['listero', 'empresa', 'camion', 'turno']) {
    for (const o of opts(ROWS, eje, base)) {
      // Marcar SOLO esa opcion en su eje, dejando los otros ejes como estaban.
      // Con `mk` (Map id->etiqueta), no con un Set: el Map ES el contrato.
      const s = { ...base, [eje]: mk([o.id]) };
      if (listados(ROWS, s) !== o.count) descuadres++;
    }
  }
}
eq('* ningun chip miente, en ninguna combinacion', descuadres, 0);

// -- 7) COMO SE NOMBRA EL RANGO EN EL ENCABEZADO DEL PDF ---------------------
// Un encabezado que dice «del 5 al 22» sobre un reporte que trae 2 dias hace
// leer 18 jornadas donde hay 2: el total parece un desastre operativo.
const dmy = (iso) => { const [y, mm, d] = String(iso).split('-'); return `${d}/${mm}/${y}`; };
const et = (porDias, desde, hasta, dias = []) => etiquetaRangoViajes(porDias, desde, hasta, dias, dmy);

eq('un solo dia no se dice dos veces', et(false, '2026-08-22', '2026-08-22'), '22/08/2026');
eq('un rango de verdad si es «al»', et(false, '2026-08-18', '2026-08-22'), '18/08/2026 al 22/08/2026');
eq('* dias sueltos NO se dicen como rango',
  et(true, '2026-08-05', '2026-08-22', ['2026-08-05', '2026-08-22']),
  '2 jornadas sueltas: 05/08/2026, 22/08/2026');
eq('* y nunca aparece la palabra «al» ahi',
  et(true, '2026-08-05', '2026-08-22', ['2026-08-05', '2026-08-22']).includes(' al '), false);
eq('un dia marcado se dice pelado', et(true, '2026-08-22', '2026-08-22', ['2026-08-22']), '22/08/2026');
eq('ningun dia marcado se dice', et(true, '2026-08-22', '2026-08-22', []), 'sin días marcados');
eq('los dias salen ordenados aunque se marquen al reves',
  et(true, '2026-08-05', '2026-08-22', ['2026-08-22', '2026-08-05']),
  '2 jornadas sueltas: 05/08/2026, 22/08/2026');
eq('con muchos dias se dice la cantidad y los extremos',
  et(true, '2026-08-01', '2026-08-12', ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04',
    '2026-08-05', '2026-08-06', '2026-08-07', '2026-08-08', '2026-08-12']),
  '9 jornadas sueltas entre 01/08/2026 y 12/08/2026');
eq('ocho dias todavia se listan uno por uno',
  et(true, '2026-08-01', '2026-08-08', ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04',
    '2026-08-05', '2026-08-06', '2026-08-07', '2026-08-08']).startsWith('8 jornadas sueltas: '), true);

// ── BUSCAR POR NÚMERO DE TICKET (17-sep-2026) ────────────────────────────────
// Pedido del cliente: con el número del papel (CDT-000410) llegar al viaje.
// Lo que duele si se rompe: que buscar un nombre o una placa deje la lista en
// CERO, o que un número encuentre el viaje equivocado y se cobre o se reimprima
// un ticket que no era.
eq('puros dígitos es un ticket', tiqueBuscado('191'), '191');
eq('con ceros también', tiqueBuscado('000191'), '000191');
eq('el folio entero también', tiqueBuscado('CDT-000191'), 'CDT000191');
eq('en minúsculas y con espacios', tiqueBuscado(' cdt 000191 '), 'CDT000191');
eq('* un nombre NO es un ticket', tiqueBuscado('ELY'), null);
eq('* una placa tampoco', tiqueBuscado('A74AB3P'), null);
eq('* ni el nombre de un camión', tiqueBuscado('TORONTO'), null);
eq('vacío no es búsqueda', tiqueBuscado('  '), null);
eq('«CDT» solo, sin número, no es ticket', tiqueBuscado('CDT'), null);

const busca = (q) => tiqueBuscado(q);
eq('⭐ el número encuentra el folio sin escribir los ceros', coincideTique('CDT-000191', busca('191')), true);
eq('⭐ y escribiéndolos también', coincideTique('CDT-000191', busca('000191')), true);
eq('⭐ y con el folio entero', coincideTique('CDT-000191', busca('cdt-000191')), true);
eq('* otro número no coincide', coincideTique('CDT-000191', busca('1910')), false);
eq('* ni uno parecido', coincideTique('CDT-000191', busca('19')), false);
eq('un pedazo del folio sí sirve de repuesto', coincideTique('CDT-000410', busca('CDT0004')), true);
eq('⭐ un viaje SIN ticket nunca es el ticket buscado', coincideTique(null, busca('191')), false);
eq('sin búsqueda, pasan todos', coincideTique('CDT-000191', null), true);
eq('...incluidos los que no tienen ticket', coincideTique(null, null), true);

// La pantalla: la lista obedece al ticket, y el buscador de pastillas sigue igual.
const scr = fs.readFileSync(path.join(ROOT, 'src/screens/ViajesCamionesScreen.tsx'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
eq('⭐ la lista completa filtra por ticket', /pasaFiltros\(clavesDe\(r\), seleccion\) && coincideTique\(r\.folio, busqTique\)/.test(scr), true);
eq('...y se recalcula al escribir', /\[dateScopedRows, seleccion, truckById, busqTique\]/.test(scr), true);
eq('el buscador dice que también busca tickets', /Buscar por N\.º de ticket/.test(scr), true);
eq('⭐ si no lo encuentra, dice que amplíe el rango', /Amplía el rango de fechas/.test(scr), true);
// ── ⏱️ LA FRANJA DE HORAS Y MINUTOS (28-sep-2026) ───────────────────────────
// «quiero la opción también de minutos y horas, por si quiero un rango de
// horas en específico». Lo que se amarra: cómo se lee lo tecleado, los
// extremos inclusive, el cruce de medianoche, y que la pantalla la aplique
// ANTES de contar los chips (mismo conjunto para chips, lista y PDF).

// Cómo se entiende lo tecleado.
eq('normaliza 08:30', normalizaHora('08:30'), '08:30');
eq('normaliza 8:5 → 08:05', normalizaHora('8:5'), '08:05');
eq('⭐ una hora sola vale en punto: 8 → 08:00', normalizaHora('8'), '08:00');
eq('cuatro números: 0830 → 08:30', normalizaHora('0830'), '08:30');
eq('tres números: 830 → 08:30', normalizaHora('830'), '08:30');
eq('también con punto: 8.30', normalizaHora('8.30'), '08:30');
eq('vacío = sin filtro (null)', normalizaHora(''), null);
eq('⭐ 25:00 no es una hora', normalizaHora('25:00'), null);
eq('08:60 tampoco', normalizaHora('08:60'), null);
eq('texto no es hora', normalizaHora('8am'), null);

// La franja. Minutos del día = hora·60 + minuto.
const min = (h, m) => h * 60 + m;
eq('sin filtro pasa todo', pasaRangoHoras(min(3, 0), null, null), true);
eq('dentro de la franja', pasaRangoHoras(min(9, 0), '08:00', '10:15'), true);
eq('⭐ el extremo DESDE entra (inclusive)', pasaRangoHoras(min(8, 0), '08:00', '10:15'), true);
eq('⭐ el extremo HASTA entra (inclusive)', pasaRangoHoras(min(10, 15), '08:00', '10:15'), true);
eq('un minuto después, fuera', pasaRangoHoras(min(10, 16), '08:00', '10:15'), false);
eq('un minuto antes, fuera', pasaRangoHoras(min(7, 59), '08:00', '10:15'), false);
eq('solo DESDE: lo de después pasa', pasaRangoHoras(min(23, 0), '08:00', null), true);
eq('solo DESDE: lo de antes no', pasaRangoHoras(min(7, 0), '08:00', null), false);
eq('solo HASTA: lo de antes pasa', pasaRangoHoras(min(0, 5), null, '10:15'), true);
eq('solo HASTA: lo de después no', pasaRangoHoras(min(10, 16), null, '10:15'), false);
// ⭐ DESDE > HASTA cruza la medianoche: la noche con su madrugada, de una vez.
eq('⭐ cruce: las 23:30 entran en 22:00–02:00', pasaRangoHoras(min(23, 30), '22:00', '02:00'), true);
eq('⭐ cruce: la 01:00 también', pasaRangoHoras(min(1, 0), '22:00', '02:00'), true);
eq('cruce: las 12:00 no', pasaRangoHoras(min(12, 0), '22:00', '02:00'), false);
eq('cruce: los extremos también entran', pasaRangoHoras(min(22, 0), '22:00', '02:00') && pasaRangoHoras(min(2, 0), '22:00', '02:00'), true);
eq('desde == hasta: ese minuto exacto', pasaRangoHoras(min(8, 30), '08:30', '08:30'), true);
eq('desde == hasta: otro minuto no', pasaRangoHoras(min(8, 31), '08:30', '08:30'), false);

// Cómo se nombra (va al encabezado del PDF).
eq('sin filtro no dice nada (null)', textoRangoHoras(null, null), null);
eq('las dos puntas', textoRangoHoras('08:00', '10:15'), 'de 08:00 a 10:15');
eq('solo desde', textoRangoHoras('08:00', null), 'desde las 08:00');
eq('solo hasta', textoRangoHoras(null, '10:15'), 'hasta las 10:15');
eq('⭐ el cruce se dice con todas sus letras', textoRangoHoras('22:00', '02:00'), 'de 22:00 a 02:00 (cruza la medianoche)');
eq('un minuto exacto', textoRangoHoras('08:30', '08:30'), 'a las 08:30');

// La pantalla: la franja recorta dateScopedRows (ANTES de los chips), la
// etiqueta con horas va a la lista y al PDF, y una hora mal tecleada avisa y
// NO filtra. El cubicaje conserva la etiqueta de fechas a secas (consulta lo
// guardado por rango de fechas: ponerle la franja mentiría).
eq('⭐ la franja recorta dateScopedRows con la hora de Caracas',
  /if \(!horasActivas\) return base;[\s\S]*?caracasParts\(new Date\(r\.registeredAt\)\)[\s\S]*?pasaRangoHoras\(p\.hour \* 60 \+ p\.minute, horaDesde, horaHasta\)/.test(scr), true);
eq('⭐ el PDF sale con la etiqueta CON horas', /subtitle: `\$\{etiquetaRangoConHoras\}/.test(scr), true);
eq('el cubicaje conserva la de fechas a secas', /etiqueta: etiquetaRango \}/.test(scr), true);
eq('una hora mal tecleada avisa y no filtra',
  /horaMalEscrita = \(horaDesdeTxt\.trim\(\) !== '' && horaDesde === null\) \|\| \(horaHastaTxt\.trim\(\) !== '' && horaHasta === null\)/.test(scr), true);
eq('«Limpiar filtros» limpia también la franja',
  /setFilterUbicacionSel\(new Map\(\)\); setHoraDesdeTxt\(''\); setHoraHastaTxt\(''\);/.test(scr), true);
eq('la lista vacía por la franja lo dice',
  /Sin viajes \$\{textoRangoHoras\(horaDesde, horaHasta\)\} en este rango/.test(scr), true);

const md = fs.readFileSync(path.join(ROOT, 'docs/MANUAL-USUARIO.md'), 'utf8');
eq('el manual .md lo explica', /Buscar un viaje por su n.mero de ticket \(17\/09\/2026/.test(md), true);
eq('el manual en pantalla también',
  /BUSCAR UN VIAJE POR SU N.MERO DE TICKET \(17\/09\/2026/.test(fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8')), true);

// ── ⛏️🎟️👤 FILTRAR POR UNO O VARIOS FRENTES, FORMATOS Y LISTEROS (13-nov-2026) ──
eq('TODOS_LOS_EJES_FILTRO incluye frente, formato y listero',
  ['listero', 'formato', 'frente'].every((e) => TODOS_LOS_EJES_FILTRO.includes(e)), true);

const filasExt = [
  { listero: 'l1', listeroN: 'Junior', empresa: 'e1', camion: 'c1', turno: 'day', ubicacion: 'u1', formato: 'fmt1', formatoN: 'Formato Principal', frente: 'f1', frenteN: 'Frente Norte' },
  { listero: 'l1', listeroN: 'Junior', empresa: 'e1', camion: 'c2', turno: 'day', ubicacion: 'u1', formato: 'fmt2', formatoN: 'CDT Sur', frente: 'f2', frenteN: 'Frente Sur' },
  { listero: 'l2', listeroN: 'Ely', empresa: 'e2', camion: 'c3', turno: 'night', ubicacion: 'u2', formato: 'fmt2', formatoN: 'CDT Sur', frente: 'f1', frenteN: 'Frente Norte' },
  { listero: 'l3', listeroN: 'María', empresa: 'e2', camion: 'c3', turno: 'day', ubicacion: 'u2', formato: 'fmt3', formatoN: 'CDT Este', frente: '__sin_frente__', frenteN: 'Sin frente' },
];
const clavesExt = (r) => ({
  listero: r.listero, empresa: r.empresa, camion: r.camion, turno: r.turno,
  ubicacion: r.ubicacion, formato: r.formato, frente: r.frente,
});
const selExt = ({ listero = [], empresa = [], camion = [], turno = [], ubicacion = [], formato = [], frente = [] } = {}) => ({
  listero: new Map(listero), empresa: new Map(empresa), camion: new Map(camion),
  turno: new Map(turno), ubicacion: new Map(ubicacion), formato: new Map(formato), frente: new Map(frente),
});

// Filtrar por 1 frente y por varios frentes (OR dentro de frente).
eq('filtrar por 1 frente trae solo los de ese frente',
  filasExt.filter((r) => pasaFiltros(clavesExt(r), selExt({ frente: [['f1', 'Frente Norte']] }))).length, 2);
eq('filtrar por 2 frentes trae la unión de ambos',
  filasExt.filter((r) => pasaFiltros(clavesExt(r), selExt({ frente: [['f1', 'Frente Norte'], ['f2', 'Frente Sur']] }))).length, 3);

// Filtrar por 1 formato y por varios formatos (OR dentro de formato).
eq('filtrar por 1 formato trae solo los de ese formato',
  filasExt.filter((r) => pasaFiltros(clavesExt(r), selExt({ formato: [['fmt2', 'CDT Sur']] }))).length, 2);
eq('filtrar por 2 formatos trae la unión de ambos',
  filasExt.filter((r) => pasaFiltros(clavesExt(r), selExt({ formato: [['fmt1', 'Formato Principal'], ['fmt3', 'CDT Este']] }))).length, 2);

// Combinar varios listeros + varios frentes + varios formatos (AND entre ejes, OR dentro de cada eje).
eq('combinar 2 listeros + 1 frente + 1 formato cruza con AND entre ejes',
  filasExt.filter((r) => pasaFiltros(clavesExt(r), selExt({
    listero: [['l1', 'Junior'], ['l2', 'Ely']],
    frente: [['f1', 'Frente Norte']],
    formato: [['fmt2', 'CDT Sur']],
  }))).length, 1);

// conCatalogoOpciones incorpora ítems del catálogo con count: 0 y deja __sin_frente__ al final.
const optsFrenteRango = opcionesDeEje(filasExt, 'frente', clavesExt, (r) => ({ id: r.frente, label: r.frenteN }), selExt(), cmp);
const optsFrenteConCat = conCatalogoOpciones(optsFrenteRango, [
  { id: 'f1', label: 'Frente Norte' },
  { id: 'f2', label: 'Frente Sur' },
  { id: 'f3', label: 'Frente Oeste' },
], cmp);
eq('conCatalogoOpciones suma el frente del catálogo sin viajes en (0) y deja Sin frente al final',
  optsFrenteConCat,
  [
    { id: 'f1', label: 'Frente Norte', count: 2 },
    { id: 'f3', label: 'Frente Oeste', count: 0 },
    { id: 'f2', label: 'Frente Sur', count: 1 },
    { id: '__sin_frente__', label: 'Sin frente', count: 1 },
  ]);

// Guardas en ViajesCamionesScreen.tsx para frentes, formatos y listeros en Lista completa de viajes.
eq('la pantalla declara filterFrenteSel y frenteOptionsVisibles',
  /filterFrenteSel/.test(scr) && /frenteOptionsVisibles\.map\(/.test(scr), true);
eq('la fila de frente tiene su pastilla «Todos»',
  scr.includes("{chipTodos('Todos', filterFrenteSel, setFilterFrenteSel)}"), true);
eq('la fila de formato tiene su pastilla «Todos»',
  scr.includes("{chipTodos('Todos', filterFormatoSel, setFilterFormatoSel)}"), true);
eq('las filas de listero, frente y formato se alimentan también del catálogo del módulo',
  /conCatalogoOpciones\(\s*opcionesDeEje\(dateScopedRows, 'listero'/.test(scr)
  && /conCatalogoOpciones\(\s*opcionesDeEje\(dateScopedRows, 'frente'/.test(scr)
  && /conCatalogoOpciones\(\s*opcionesDeEje\(dateScopedRows, 'formato'/.test(scr), true);
eq('el encabezado del PDF deja constancia de los frentes filtrados',
  /filterFrenteSel\.size \? `Frentes: \$\{esc\(Array\.from\(filterFrenteSel\.values\(\)\)\.join\(', '\)\)\}` : null/.test(scr), true);
eq('«Limpiar filtros» limpia también filterFrenteSel',
  /setFilterFrenteSel\(new Map\(\)\);/.test(scr), true);
eq('el manual .md explica el filtro por uno o varios frentes, formatos y listeros',
  /Filtrar por uno o varios frentes, formatos y listeros en la Lista completa de viajes \(13\/11\/2026\)/.test(md), true);
eq('el manual en pantalla también lo explica',
  /FILTRAR POR UNO O VARIOS FRENTES, FORMATOS Y LISTEROS EN LA LISTA COMPLETA \(13\/11\/2026\)/.test(fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8')), true);

// ── 🎯 DÍAS ESPECÍFICOS: NO SE CIERRA AL CAMBIAR DE MES NI METE VACÍOS (05-dic-2026) ──
eq('esFechaISODia acepta fecha real', esFechaISODia('2026-12-05'), true);
eq('esFechaISODia rechaza vacío (botón Borrar)', esFechaISODia(''), false);
eq('esFechaISODia rechaza fecha inexistente (31 feb)', esFechaISODia('2026-02-31'), false);
{
  const base = new Set(['2026-12-01']);
  const rOk = agregarDiaEspecifico(base, '2026-12-05');
  eq('agregarDiaEspecifico agrega fecha válida sin mutar el Set original', [rOk.estado, rOk.dias.has('2026-12-05'), base.has('2026-12-05')], ['agregado', true, false]);
  const rDup = agregarDiaEspecifico(rOk.dias, '2026-12-05');
  eq('agregarDiaEspecifico detecta duplicado', rDup.estado, 'duplicado');
  const rInv = agregarDiaEspecifico(rOk.dias, '');
  eq('agregarDiaEspecifico rechaza vacío y no corrompe diasSel', [rInv.estado, rInv.dias.has('')], ['invalido', false]);
}
eq('⭐ DateField en Días específicos solo actualiza diaBorrador y NO cierra en onChange',
  /<DateField value=\{diaBorrador\} onChange=\{\(iso\) => setDiaBorrador\(iso\)\} \/>/.test(scr), true);

console.log(`\n${fail === 0 ? '✅' : '❌'} test-viajes-filtros · ${pass} ok · ${fail} fallando`);
if (fail) { console.log('\n' + failures.join('\n')); process.exit(1); }
