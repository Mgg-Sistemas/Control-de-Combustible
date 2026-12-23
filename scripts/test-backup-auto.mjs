// ============================================================================
// Pruebas automatizadas: Respaldo automático programado por correo y bóveda
// Se ejecuta con: node scripts/test-backup-auto.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = process.cwd();

function loadTsModule(relPath) {
  const abs = path.resolve(root, relPath);
  const code = fs.readFileSync(abs, 'utf8');
  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  const ctx = vm.createContext({
    exports: mod.exports,
    module: mod,
    require,
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Map,
    Set,
    JSON,
  });
  vm.runInContext(transpiled, ctx, { filename: abs });
  return mod.exports;
}

const {
  parsearCorreosDestino,
  toggleDiaRespaldo,
  caracasAhora,
  debeEjecutarCronRespaldo,
  formatearTamanoBytes,
  formatearHora12,
  etiquetaEstadoRespaldo,
} = loadTsModule('src/lib/backupAuto.ts');

let passed = 0;
let failed = 0;
function check(desc, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`  ✅ ${desc}`);
  } else {
    failed++;
    console.error(`  ❌ ${desc}${detail ? ` — ${detail}` : ''}`);
  }
}

console.log('\n🧪 1. Validación y deduplicación de correos destinatarios');
{
  const r1 = parsearCorreosDestino('Gerencia@sos.com, admin@sos.com; GERENCIA@sos.com');
  check('Deduplica correos sin distinguir mayúsculas', r1.validos.length === 2 && r1.invalidos.length === 0);

  const r2 = parsearCorreosDestino('ok@gmail.com, correo-malo, otro@');
  check('Separa válidos de inválidos correctamente', r2.validos.length === 1 && r2.invalidos.length === 2);
}

console.log('\n🧪 2. Días de la semana y ventana horaria de Caracas (UTC-4)');
{
  const d1 = toggleDiaRespaldo([1, 5], 3);
  check('toggleDiaRespaldo agrega Miércoles ordenado (Lun, Mié, Vie)', d1.join(',') === '1,3,5');
  const d2 = toggleDiaRespaldo(d1, 1);
  check('toggleDiaRespaldo quita Lunes sin perder orden', d2.join(',') === '3,5');

  // 2026-12-02 es Miércoles (dayOfWeek = 3). 06:15 Caracas = 10:15 UTC
  const mie0615Ccs = new Date('2026-12-02T10:15:00.000Z');
  const ccs = caracasAhora(mie0615Ccs);
  check('caracasAhora calcula fecha, día 3 y hora 06:15 en UTC-4', ccs.isoDate === '2026-12-02' && ccs.dayOfWeek === 3 && ccs.hour === 6 && ccs.minute === 15);

  const cfg = { enabled: true, days_of_week: [1, 3, 5], hour_caracas: 6, minute_caracas: 0 };
  check('Dispara cron cuando está activado, es día programado, pasó la hora y no ha corrido hoy', debeEjecutarCronRespaldo(cfg, mie0615Ccs, null).run === true);
  check('No duplica cron si ya corrió hoy en Caracas', debeEjecutarCronRespaldo(cfg, mie0615Ccs, '2026-12-02').run === false);
  check('No dispara antes de la hora programada (05:45 Caracas)', debeEjecutarCronRespaldo(cfg, new Date('2026-12-02T09:45:00.000Z'), null).run === false);
  check('No dispara en día no seleccionado (Jueves)', debeEjecutarCronRespaldo(cfg, new Date('2026-12-03T11:00:00.000Z'), null).run === false);
  check('No dispara cuando enabled = false', debeEjecutarCronRespaldo({ ...cfg, enabled: false }, mie0615Ccs, null).run === false);
}

console.log('\n🧪 3. Formateo y cableado en AjustesScreen y Edge Function auto-backup');
{
  check('formatearTamanoBytes formatea KB y MB correctamente', formatearTamanoBytes(1536) === '1.5 KB' && formatearTamanoBytes(2 * 1024 * 1024) === '2.00 MB');
  check('formatearHora12 muestra formato 12h legible', formatearHora12(6, 0) === '06:00 a. m.' && formatearHora12(18, 0) === '06:00 p. m.');
  check('etiquetaEstadoRespaldo cubre sent y stored_no_email', etiquetaEstadoRespaldo('sent').icono === '✅' && etiquetaEstadoRespaldo('stored_no_email').icono === '📦');

  const ajustesSrc = fs.readFileSync(path.resolve(root, 'src/screens/AjustesScreen.tsx'), 'utf8');
  const fnSrc = fs.readFileSync(path.resolve(root, 'supabase/functions/auto-backup/index.ts'), 'utf8');
  check('AjustesScreen invoca Edge Function auto-backup y lee backup_schedule_config', ajustesSrc.includes("functions.invoke('auto-backup'") && ajustesSrc.includes("from('backup_schedule_config')"));
  check('AjustesScreen permite eliminar respaldos del historial y bóveda con confirmación', ajustesSrc.includes("action: 'delete_run'") && ajustesSrc.includes('eliminarRespaldoBoveda'));
  check('auto-backup comprime con gzip, usa bucket privado backups-privados y excluye tablas backup_*', fnSrc.includes("CompressionStream('gzip')") && fnSrc.includes('backups-privados') && fnSrc.includes('esTablaDeRespaldoViejo'));
  check('auto-backup soporta delete_run y usa tablas_para_respaldo_servidor', fnSrc.includes("action === 'delete_run'") && fnSrc.includes("rpc('tablas_para_respaldo_servidor')") && (fnSrc.includes('tablas.length === 0') || fnSrc.includes('tablasRaw.length === 0')));
  check('auto-backup comprime en streaming (paginarTablaStream) para evitar HTTP 546 por RAM', fnSrc.includes('paginarTablaStream') && fnSrc.includes('cs.writable.getWriter()') && !fnSrc.includes('const cuerpo = new Array<string>'));
  check('AjustesScreen traduce HTTP 546 a un mensaje claro en español', ajustesSrc.includes('ctx.status === 546'));
}

console.log(`\nResultado final: ${passed} pruebas pasaron, ${failed} fallaron.`);
if (failed > 0) process.exit(1);
