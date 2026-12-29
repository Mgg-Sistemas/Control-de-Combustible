// 🧪 Candados de acceso completo («full acceso») para administradores activos (29-dic-2026).
// Verifica que admin conserve acceso completo incluso antes de que responda la RPC
// de aprobación, y que la configuración del aprobador siga restringida a Sistemas.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let ok = 0;
let fail = 0;
const check = (name, cond) => {
  if (cond) ok++;
  else {
    fail++;
    console.error(`  ✗ ${name}`);
  }
};

const auth = leer('src/context/AuthContext.tsx');
const cuentas = leer('src/screens/CuentasScreen.tsx');
const req = leer('src/screens/RequerimientoTab.tsx');
const compras = leer('src/screens/ComprasScreen.tsx');
const ajustes = leer('src/screens/AjustesScreen.tsx');
const insp = leer('src/screens/redesign/InspectionsSummary.tsx');

console.log('\n🔐 Verificando full acceso del rol admin:\n');

check('AuthContext da full inmediato a role === admin', auth.includes("if (role === 'admin') return 'full';"));
check('AuthContext da canAudit a todo role === admin', auth.includes("setCanAudit((data?.role as UserRole) === 'admin'"));
check('CuentasScreen restringe puedeAprobarPagos estrictamente a la RPC (solo designados en compras_req_aprobacion)',
  cuentas.includes('const puedeAprobarPagos = permisosAprob.puedeAprobar;'));
check('CuentasScreen mantiene puedeOperarCxp para admin',
  cuentas.includes("const puedeOperarCxp = canWrite || puedeAprobarPagos || role === 'admin';"));
check('CuentasScreen mantiene puedeVerConfigAprobacion solo en RPC (Anthony / Angélica)',
  cuentas.includes('const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;'));
check('RequerimientoTab restringe puedeAprobarRequerimientos estrictamente a la RPC',
  req.includes('const puedeAprobarRequerimientos = permisosAprob.puedeAprobar;') &&
  !req.includes("if (status === 'aprobado' && (isAdmin || puedeAprobarRequerimientos))"));
check('RequerimientoTab mantiene puedeVerConfigAprobacion solo en RPC (Anthony / Angélica)',
  req.includes('const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;'));
check('ComprasScreen (Directas) restringe puedeAprobarPagos estrictamente a la RPC',
  compras.includes('const puedeAprobarPagos = permisosAprob.puedeAprobar;'));
check('ComprasScreen (raíz) mantiene esLozada en RPC (admins ya tienen full por moduleLevel)',
  compras.includes('const permisosAprobCompras = usePermisosAprobacion(session?.user?.id);') &&
  compras.includes('const esLozada = permisosAprobCompras.puedeAprobar;'));
check('AjustesScreen permite backup a todo role === admin',
  ajustes.includes("const puedeBackup = role === 'admin' || esSuperadmin || esAntoniVargas;"));
check('InspectionsSummary permite bulk toggle a todo role === admin (si enabled)',
  insp.includes("enabled && (role === 'admin' || whitelisted || extraIds.includes(uid))"));

const permSrc = leer('src/lib/permisosAprobacion.ts');
check('permisosAprobacion consulta es_dueno_config_aprobacion para gestionar visibles',
  permSrc.includes("supabase.rpc('es_dueno_config_aprobacion')") &&
  permSrc.includes('puedeGestionarVisibles: dueno.data === true'));
check('CuentasScreen y RequerimientoTab muestran SeccionVisiblesConfigAprobacion solo con puedeGestionarVisibles',
  cuentas.includes('<SeccionVisiblesConfigAprobacion') &&
  cuentas.includes('visible={Boolean(permisosAprob.puedeGestionarVisibles)}') &&
  req.includes('<SeccionVisiblesConfigAprobacion') &&
  req.includes('visible={Boolean(permisosAprob.puedeGestionarVisibles)}'));

console.log(`\nResultado: ${ok} OK · ${fail} FALLO(S)\n`);
if (fail > 0) process.exit(1);
