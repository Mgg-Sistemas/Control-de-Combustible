// 💳 PLAN DE PAGO EN CREACIÓN DE NUEVA CUENTA POR PAGAR (08-dic-2026)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let ok = 0;
const fallas = [];
const check = (cond, msg) => {
  if (cond) ok++;
  else fallas.push('  ✗ ' + msg);
};

const cuentas = leer('src/screens/CuentasScreen.tsx');
const manual = leer('src/screens/ManualScreen.tsx');

check(cuentas.includes('const [draftPlanPago, setDraftPlanPago] = useState<PlanPago | null>(null);'), 'CuentasScreen declara draftPlanPago');
check(cuentas.includes('const [draftPlanModalOpen, setDraftPlanModalOpen] = useState(false);'), 'CuentasScreen declara draftPlanModalOpen');
check(cuentas.includes("...(PLAN_PAGO_ACTIVO ? { plan_pago: draftPlanPago } : {})"), 'CuentasScreen guarda plan_pago al crear/editar cuenta por pagar');
check(cuentas.includes('Configurar plan de pago') && cuentas.includes('Editar plan de pago'), 'CuentasScreen muestra botón de configurar/editar plan de pago en el formulario');
check(cuentas.includes('setDraftPlanModalOpen(true)') && cuentas.includes('setDraftPlanPago(plan)'), 'CuentasScreen monta PlanPagoModal para el borrador de nueva cuenta');
check(manual.includes('08/12/2026') && manual.includes('PLAN DE PAGO EN NUEVA CUENTA POR PAGAR'), 'ManualScreen documenta el plan de pago en nueva cuenta por pagar');

console.log(`test-cuentas-plan-pago-creacion: ${ok} checks ok${fallas.length ? `, ${fallas.length} fallas` : ''}`);
if (fallas.length) {
  console.error(fallas.join('\n'));
  process.exit(1);
}
