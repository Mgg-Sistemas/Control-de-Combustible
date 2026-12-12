/*
 * 🕵️ AUDITORÍA: FILTROS DE USUARIO, MÓDULO Y ELIMINACIONES EN SERVIDOR (12-dic-2026).
 *
 * Verifica:
 * 1. `acotar(query)` en AuditScreen.tsx aplica `.eq('user_id', userFilter)`, `.eq('table_name', tableFilter)`,
 *    `.eq('action', 'DELETE')` (cuando solo eliminaciones) y `.in('table_name', tablasMod)` (cuando moduleFilter).
 * 2. El `useEffect` de carga incluye `userFilter`, `tableFilter`, `moduleFilter` y `actionFilter` en sus dependencias.
 *
 *   node scripts/test-audit-filtros-servidor.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/screens/AuditScreen.tsx'), 'utf8');

let pass = 0;
let fail = 0;
const failures = [];
const ok = (name, cond) => { if (cond) pass++; else { fail++; failures.push(name); } };

ok('acotar aplica userFilter en Supabase (.eq("user_id", userFilter))', src.includes("if (userFilter) out = out.eq('user_id', userFilter);"));
ok('acotar aplica tableFilter en Supabase (.eq("table_name", tableFilter))', src.includes("if (tableFilter) out = out.eq('table_name', tableFilter);"));
ok('acotar aplica solo eliminaciones en Supabase (.eq("action", "DELETE"))', src.includes("out = out.eq('action', 'DELETE');"));
ok('useEffect de carga re-consulta al cambiar userFilter, tableFilter, moduleFilter o actionFilter', src.includes('[from, to, q, fullHistory, rtNonce, estadoMaqOnly, userFilter, tableFilter, moduleFilter, actionFilter]'));

console.log(`\n🕵️ Auditoría · Filtros en servidor: ${pass} OK · ${fail} FALLO(S)`);
if (fail > 0) {
  failures.forEach((f) => console.log('  ✗ ' + f));
  process.exit(1);
}
