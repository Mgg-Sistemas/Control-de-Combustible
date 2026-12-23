// Pruebas unitarias de scripts/auto-backup-gh.mjs (sin red ni secretos).
// Ejecutar: node scripts/test-auto-backup-gh.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  construirArgsPgDump,
  construirMensajeMime,
  debeEjecutarRespaldo,
  fmtBytes,
  insertsDeTablaRest,
  seRespaldaTablaRest,
  valorSql,
} from './auto-backup-gh.mjs';

let ok = 0;
function test(name, fn) {
  fn();
  ok++;
  console.log(`  ✅ ${name}`);
}

test('construirArgsPgDump excluye audit_log, sesiones_usuario, spatial_ref_sys y backup_*', () => {
  const args = construirArgsPgDump('postgresql://user:pass@host:5432/db');
  assert(args.includes('--schema=public'));
  assert(args.includes('--no-owner'));
  assert(args.includes('--no-acl'));
  assert(args.includes('--exclude-table=public.audit_log'));
  assert(args.includes('--exclude-table=public.sesiones_usuario'));
  assert(args.includes('--exclude-table=public.spatial_ref_sys'));
  assert(args.includes('--exclude-table=public.backup_*'));
});

test('debeEjecutarRespaldo respeta día, hora de Caracas, yaCorrioHoy y forceRun', () => {
  const cfg = { enabled: true, days_of_week: [3], hour_caracas: 22, minute_caracas: 0 };
  // Miércoles 23/12/2026 22:05 Caracas = Jueves 24/12/2026 02:05 UTC
  assert.equal(debeEjecutarRespaldo(cfg, new Date('2026-12-24T02:05:00Z'), false, false).run, true);
  assert.equal(debeEjecutarRespaldo(cfg, new Date('2026-12-24T02:05:00Z'), true, false).run, false);
  assert.equal(debeEjecutarRespaldo(cfg, new Date('2026-12-24T01:55:00Z'), false, false).run, false);
  assert.equal(debeEjecutarRespaldo(cfg, new Date('2026-12-25T02:05:00Z'), false, false).run, false);
  assert.equal(debeEjecutarRespaldo({ ...cfg, enabled: false }, new Date('2026-12-24T02:05:00Z'), false, false).run, false);
  assert.equal(debeEjecutarRespaldo({ ...cfg, enabled: false }, new Date('2026-12-24T02:05:00Z'), true, true).run, true);
});

test('construirMensajeMime genera adjunto base64 y remitente correcto', () => {
  const mime = construirMensajeMime({
    from: 'remitente@example.com',
    to: ['destino@example.com'],
    subject: 'Respaldo de prueba',
    html: '<p>Hola</p>',
    attachment: { filename: 'test.sql.gz', content: Buffer.from('gzip-data') },
  });
  assert(mime.includes('From: "Respaldos SOS La Guaira" <remitente@example.com>'));
  assert(mime.includes('To: destino@example.com'));
  assert(mime.includes('filename="test.sql.gz"'));
  assert(mime.includes('Content-Transfer-Encoding: base64'));
});

test('fmtBytes formatea B, KB y MB correctamente', () => {
  assert.equal(fmtBytes(500), '500 B');
  assert.equal(fmtBytes(2048), '2.0 KB');
  assert.equal(fmtBytes(5 * 1024 * 1024), '5.00 MB');
});

test('workflow y script no contienen secretos reales hardcoded', () => {
  const yml = fs.readFileSync('.github/workflows/auto-backup.yml', 'utf8');
  const script = fs.readFileSync('scripts/auto-backup-gh.mjs', 'utf8');
  assert(yml.includes('secrets.SUPABASE_DB_URL'));
  assert(yml.includes('secrets.GMAIL_APP_PASSWORD'));
  assert(!/ddcwqmuqdqnsrtpticpx|eyJhbGci|re_[A-Za-z0-9_]{10,}/.test(yml + script));
});

test('modo REST sin clave de BD filtra tablas y escapa SQL correctamente', () => {
  assert.equal(seRespaldaTablaRest('machines'), true);
  assert.equal(seRespaldaTablaRest('audit_log'), false);
  assert.equal(seRespaldaTablaRest('spatial_ref_sys'), false);
  assert.equal(seRespaldaTablaRest('backup_20261223_x'), false);
  assert.equal(valorSql("ATLANTA'S"), "'ATLANTA''S'");
  const ins = insertsDeTablaRest('companies', [{ id: '1', name: "D'ACQUA" }]);
  assert(ins.includes('INSERT INTO public."companies"'));
  assert(ins.includes("'D''ACQUA'"));
  assert(ins.includes('ON CONFLICT DO NOTHING;'));
});

console.log(`\n✅ test-auto-backup-gh: ${ok} ok · 0 fail`);
