// 📡 RECORTE DE LA PUBLICACIÓN `supabase_realtime` (02-dic-2026) — pruebas.
//
// Ese día se sacaron de la publicación 16 tablas de módulos sin uso ni escrituras
// (Geodesta, Obras Públicas y las órdenes de trabajo de Fabricación). Sacar una tabla
// de la publicación NO borra datos ni código: solo deja de emitir eventos en vivo.
//
// Esta prueba fija las condiciones que hacen seguro el recorte y evita que se deshaga
// por accidente:
//   1) la app ya no tiene pantallas de Geodesta ni Obras Públicas, y ninguna fuente
//      menciona sus tablas;
//   2) el helper que publicaba "todas las tablas" ya no vuelve a publicar
//      `work_orders` ni `wo_time_logs`;
//   3) `schema.sql` (base de un entorno nuevo) tampoco las publica;
//   4) el bus compartido de Realtime se suscribe a cualquier tabla que le pidan, sin
//      lista blanca: una tabla fuera de la publicación queda muda, pero no rompe el
//      canal ni a las demás pantallas;
//   5) `useTable` refresca al volver a la pantalla (focus/visibilitychange), así los
//      módulos que quedaron sin "en vivo" igual muestran datos frescos al abrirlos.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

let pass = 0;
const ok = (msg, cond) => {
  assert.equal(Boolean(cond), true, msg);
  pass++;
};

// ── 1. Las tablas de Geodesta / Obras Públicas ya no existen en el código ──────────
const tablasRetiradas = [
  'geodesta_projects', 'geodesta_points', 'geodesta_breaklines',
  'geodesta_surfaces', 'geodesta_inspections',
  'op_daily_reports', 'op_edificio_base', 'op_edificio_removidos',
  'op_external_machines', 'op_machine_rounds', 'op_machine_supervisors',
  'op_maintenance', 'op_report_settings', 'op_supervisor_visits',
];

const fuentes = [];
(function recorrer(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(full);
    else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) fuentes.push(full);
  }
})(path.join(ROOT, 'src'));

// `auditModulos.ts` y `types/database.ts` son catálogos históricos (etiquetas de
// auditoría y tipos), NO lectores ni suscripciones; se excluyen del escaneo.
const excluidos = new Set([
  path.join(ROOT, 'src/lib/auditModulos.ts'),
  path.join(ROOT, 'src/types/database.ts'),
]);
const textoFuentes = fuentes
  .filter((f) => !excluidos.has(f))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');
const conReferencias = tablasRetiradas.filter((t) => textoFuentes.includes(t));
ok('ninguna pantalla ni lector de src/ usa tablas de Geodesta u Obras Públicas',
  conReferencias.length === 0);

// Las etiquetas de auditoría se conservan para que los registros viejos mantengan su módulo.
const auditModulos = leer('src/lib/auditModulos.ts');
ok('auditModulos conserva las etiquetas históricas de Geodesta/Obras',
  /geodesta_projects: 'geodesta'/.test(auditModulos) && /op_daily_reports: 'obras'/.test(auditModulos));

// Las pantallas propias ya se habían eliminado: no puede haber un canal "mudo".
for (const rel of ['src/screens/GeodestaScreen.tsx', 'src/screens/ObrasPublicasScreen.tsx']) {
  ok(`no existe ${rel}`, fs.existsSync(path.join(ROOT, rel)) === false);
}

// ── 2. El helper "publicar todas las tablas" no debe re-publicar lo recortado ──────
const helperCrudo = leer('supabase/realtime_todas_las_tablas.sql');
// Se ignoran los comentarios: el aviso del recorte sí nombra las tablas.
const helper = helperCrudo.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
ok('realtime_todas_las_tablas.sql no publica work_orders', !/'work_orders'/.test(helper));
ok('realtime_todas_las_tablas.sql no publica wo_time_logs', !/'wo_time_logs'/.test(helper));
ok('realtime_todas_las_tablas.sql documenta el recorte del 02-dic-2026',
  /02-dic-2026/.test(helperCrudo));

// ── 3. schema.sql (entorno nuevo) tampoco las publica ─────────────────────────────
const schema = leer('supabase/schema.sql');
for (const t of ['work_orders', 'wo_time_logs', ...tablasRetiradas]) {
  ok(`schema.sql no publica ${t} en Realtime`, !new RegExp(`'${t}'`).test(schema));
}

// ── 4. El bus se suscribe a TODO lo pedido, sin lista blanca ──────────────────────
const bus = leer('src/lib/realtimeBus.ts');
ok('el bus enlaza un binding por cada tabla conocida', /tables\.forEach\(\(t\) => ch\.on\('postgres_changes'/.test(bus));
ok('el bus no filtra por una lista de tablas publicadas', !/PUBLICADAS|publicadas\s*=\s*new Set|ALLOWLIST/i.test(bus));
ok('el bus tolera tablas fuera de la publicación (documentado)', /NO está en la publicación/.test(bus));
ok('subscribeRealtime solo descarta entradas vacías', /tables\.filter\(Boolean\)/.test(bus));

// ── 5. Sin "en vivo", la pantalla igual carga al abrirse y al volver ──────────────
const useTable = leer('src/hooks/useTable.ts');
ok('useTable refresca al recuperar foco/visibilidad', /addEventListener\('focus', onWake\)/.test(useTable)
  && /addEventListener\('visibilitychange', onWake\)/.test(useTable));
ok('useTable aplica el cooldown anti-ráfagas', /WAKE_COOLDOWN_MS/.test(useTable));

const workOrders = leer('src/screens/WorkOrdersScreen.tsx');
ok('WorkOrdersScreen lee con useTable (carga inicial aunque no haya Realtime)',
  /useTable<WoTimeLog>\('wo_time_logs'/.test(workOrders) && /useTable<WorkOrder>\('work_orders'/.test(workOrders));

const kiosco = leer('src/screens/PlantaKioskScreen.tsx');
ok('PlantaKioskScreen sigue leyendo manufacturing_orders (sin depender de Realtime)',
  /manufacturing_orders/.test(kiosco));

console.log(`✅ test-optimizacion-realtime-publicacion: todas las verificaciones pasaron (${pass}/${pass}).`);
