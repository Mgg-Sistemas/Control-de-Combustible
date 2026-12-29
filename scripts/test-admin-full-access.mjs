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
check('CuentasScreen respalda puedeAprobarPagos con role === admin',
  cuentas.includes("const puedeAprobarPagos = role === 'admin' || permisosAprob.puedeAprobar;"));
check('CuentasScreen mantiene puedeVerConfigAprobacion solo en RPC (Anthony / Angélica)',
  cuentas.includes('const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;'));
check('RequerimientoTab respalda puedeAprobarRequerimientos con isAdmin',
  req.includes('const puedeAprobarRequerimientos = isAdmin || permisosAprob.puedeAprobar;'));
check('RequerimientoTab mantiene puedeVerConfigAprobacion solo en RPC (Anthony / Angélica)',
  req.includes('const puedeVerConfigAprobacion = permisosAprob.puedeConfigurar;'));
check('ComprasScreen (Directas) respalda puedeAprobarPagos con role === admin',
  compras.includes("const puedeAprobarPagos = role === 'admin' || permisosAprob.puedeAprobar;"));
check('ComprasScreen (raíz) respalda esLozada con role === admin sin llamar hook condicional',
  compras.includes('const permisosAprobCompras = usePermisosAprobacion(session?.user?.id);') &&
  compras.includes("const esLozada = role === 'admin' || permisosAprobCompras.puedeAprobar;"));
check('AjustesScreen permite backup a todo role === admin',
  ajustes.includes("const puedeBackup = role === 'admin' || esSuperadmin || esAntoniVargas;"));
check('InspectionsSummary permite bulk toggle a todo role === admin (si enabled)',
  insp.includes("enabled && (role === 'admin' || whitelisted || extraIds.includes(uid))"));

console.log(`\nResultado: ${ok} OK · ${fail} FALLO(S)\n`);
if (fail > 0) process.exit(1);
