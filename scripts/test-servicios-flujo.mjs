// 🛠️ FLUJO SERVICIOS / OPERACIONES ➔ REVISIÓN JEFA DE COMPRAS ➔ POR PAGAR (07-dic-2026)
// Verifica:
//   · Compatibilidad retroactiva: servicios históricos sin `estado_flujo` cuentan como `aprobado_por_pagar`
//   · Edición/anulación por Operaciones: permitida solo en `por_revision_compras` y `observado_por_compras`
//   · Aprobación hacia Por Pagar: restringida a permiso `full` en Compras o `admin`
//   · Exclusión de `cuentas` mientras esté pendiente, observado, anulado o rechazado
//   · Cableado en MantenimientoMaquinariaScreen y ServiciosTab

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

const F = require(path.join(ROOT, 'src/lib/serviciosFlujo.ts'));
if (origLoad) require.extensions['.ts'] = origLoad;

let ok = 0;
const fallas = [];
const check = (c, m, x) => {
  if (c) ok++;
  else fallas.push('  ✗ ' + m + (x !== undefined ? '  ' + JSON.stringify(x) : ''));
};
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m, { esperado: b, obtenido: a });
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// ── 1) Estado efectivo retrocompatible ──
eq(F.estadoFlujoEfectivo({ estado_flujo: null }), 'aprobado_por_pagar', 'sin estado_flujo cae en aprobado_por_pagar');
eq(F.estadoFlujoEfectivo({ estado_flujo: 'por_revision_compras' }), 'por_revision_compras', 'reconoce por_revision_compras');
eq(F.estadoFlujoEfectivo({ estado_flujo: 'observado_por_compras' }), 'observado_por_compras', 'reconoce observado_por_compras');

// ── 2) Permisos de edición / anulación por Operaciones ──
check(F.puedeOperacionesEditarServicio({ estado_flujo: 'por_revision_compras' }), 'Operaciones puede editar/anular en por_revision_compras');
check(F.puedeOperacionesEditarServicio({ estado_flujo: 'observado_por_compras' }), 'Operaciones puede editar/anular en observado_por_compras');
check(!F.puedeOperacionesEditarServicio({ estado_flujo: 'aprobado_por_pagar' }), 'Operaciones NO puede editar una vez aprobado_por_pagar');
check(!F.puedeOperacionesEditarServicio({ estado_flujo: 'anulado' }), 'Operaciones NO puede editar un registro anulado');

// ── 3) Aprobación restringida a `compras` full o `admin` ──
check(F.puedeAprobarServiciosAPorPagar(true, 'none'), 'Admin siempre puede aprobar hacia Por Pagar');
check(F.puedeAprobarServiciosAPorPagar(false, 'full'), 'Jefa de Compras (compras=full) puede aprobar hacia Por Pagar');
check(!F.puedeAprobarServiciosAPorPagar(false, 'escritura'), 'Analista (compras=escritura) NO puede aprobar directo a Por Pagar');
check(!F.puedeAprobarServiciosAPorPagar(false, 'lectura'), 'Lectura en Compras NO puede aprobar');

// ── 4) Bloqueo de sincronización a Cuentas por Pagar antes de aprobar ──
check(!F.puedeSincronizarServicioACxp({ estado_flujo: 'por_revision_compras' }), 'por_revision_compras NO se sincroniza a cuentas');
check(!F.puedeSincronizarServicioACxp({ estado_flujo: 'observado_por_compras' }), 'observado_por_compras NO se sincroniza a cuentas');
check(!F.puedeSincronizarServicioACxp({ estado_flujo: 'anulado' }), 'anulado NO se sincroniza a cuentas');
check(F.puedeSincronizarServicioACxp({ estado_flujo: 'aprobado_por_pagar' }), 'aprobado_por_pagar SÍ puede sincronizar a cuentas');
check(F.puedeSincronizarServicioACxp({ estado_flujo: null }), 'históricos (null) SÍ pueden sincronizar a cuentas');

// ── 5) Badges combinados con Por Pagar ──
check(
  F.etiquetaBadgeFlujoServicio({ estado_flujo: 'por_revision_compras', origen_area: 'operaciones' }, null).label.includes('Por Revisión'),
  'badge de por_revision_compras indica Revisión de Jefa de Compras',
);
check(
  F.etiquetaBadgeFlujoServicio({ estado_flujo: 'aprobado_por_pagar', origen_area: 'operaciones' }, { estado: 'pagada', saldo: 0, monto_pagado: 100 }).label.includes('Pagado'),
  'al aprobarse y pagarse, Operaciones ve Pagado en Tesorería',
);

// ── 6) Cableado en pantallas ──
const mant = leer('src/screens/MantenimientoMaquinariaScreen.tsx');
check(
  mant.includes("servicios_externos") && mant.includes('modo="operaciones"'),
  'MantenimientoMaquinariaScreen incorpora la pestaña de Servicios Externos en modo operaciones',
);
const srv = leer('src/screens/ServiciosTab.tsx');
check(
  srv.includes("pendientes_revision") && srv.includes('Aprobar y enviar a Por Pagar') && srv.includes('Devolver con observación'),
  'ServiciosTab incluye bandeja Por Revisión Jefa Compras, aprobación y devolución con observación',
);
check(
  srv.includes('Anular envío') && srv.includes('puedeOperacionesEditarServicio'),
  'ServiciosTab modo operaciones permite anular/editar solo mientras no se haya aprobado',
);
check(
  srv.includes('esOperaciones ? View : Screen') && srv.includes('enabled: !esOperaciones'),
  'ServiciosTab modo operaciones evita el doble Screen/ScrollView y apaga consultas masivas innecesarias',
);
check(
  mant.includes("tab !== 'servicios_externos'") && !mant.includes('<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}'),
  'MantenimientoMaquinariaScreen envuelve sus pestañas con flexWrap y oculta bloques de averías en Servicios Externos',
);

// ── 7) Desglose separado de Mano de Obra vs. Repuestos del Proveedor y PDF ──
const itemsMix = [
  { qty: 1, price: 600, tipo_gasto: 'mano_obra', sistema: 'MOTOR', tipo: 'MANO DE OBRA MECANICA', categoria: 'MANTENIMIENTO DE MAQUINARIA', machine_label: 'PAYLOADER XCMG · Serial 1422', detalle: 'Cambio de empacadura de cámara' },
  { qty: 1, price: 1320, tipo_gasto: 'repuesto', sistema: 'MOTOR', tipo: 'REPUESTO EXTERNO (PROVEEDOR)', categoria: 'MANTENIMIENTO DE MAQUINARIA', machine_label: 'PAYLOADER XCMG · Serial 1422', detalle: 'Kit de empacaduras de cámara <script>alert(1)</script>' },
];
const desg = F.desglosarTotalesServicio(itemsMix, 16);
eq(desg.subtotalManoObra, 600, 'desglosarTotalesServicio separa $600 de Mano de Obra');
eq(desg.subtotalRepuestos, 1320, 'desglosarTotalesServicio separa $1.320 de Repuestos del Proveedor');
eq(desg.subtotal, 1920, 'subtotal combina mano de obra + repuestos ($1.920)');
eq(desg.cantManoObra, 1, 'cuenta 1 renglón de mano de obra');
eq(desg.cantRepuestos, 1, 'cuenta 1 renglón de repuesto');
eq(desg.ivaMonto, 307.2, 'calcula IVA 16% sobre el total ($307,20)');
eq(desg.totalConIva, 2227.2, 'total general con IVA ($2.227,20)');

const htmlOrd = F.generarCuerpoHtmlOrdenServicio({
  servicio: {
    id: 's1', code: 'SRV-0045', company_id: 'c1', supplier_id: 'p1', service_date: '2026-12-08',
    items: itemsMix, total: 2227.2, alicuota_iva: 16, factura_url: null, factura_type: null, factura_name: null,
    note: null, created_by: null, created_at: '2026-12-08T12:00:00Z',
  },
  empresaNombre: 'Construcciones Liccione',
  proveedorNombre: 'Sr. Emilio',
  estadoLabel: '⏳ Por Revisión de Jefa de Compras',
  notaLimpia: 'Nota con <script>xss</script>',
});
check(htmlOrd.includes('MANO DE OBRA / SERVICIOS') && htmlOrd.includes('REPUESTOS / INSUMOS SUMINISTRADOS POR EL PROVEEDOR'), 'PDF de orden separa ambas tablas');
check(htmlOrd.includes('Subtotal Mano de Obra') && htmlOrd.includes('Subtotal Repuestos del Proveedor') && htmlOrd.includes('TOTAL GENERAL'), 'PDF incluye subtotales diferenciados y total general');
check(!htmlOrd.includes('<script>'), 'PDF escapa etiquetas peligrosas en detalles y notas');
check(
  srv.includes('Agregar Repuesto del Proveedor') && srv.includes('PDF Orden / Desglose') && srv.includes('desglosarTotalesServicio'),
  'ServiciosTab incluye botón de agregar repuesto del proveedor, cálculo separado y exportación PDF',
);

console.log(`test-servicios-flujo: ${ok} checks ok${fallas.length ? `, ${fallas.length} fallas` : ''}`);
if (fallas.length) {
  console.error(fallas.join('\n'));
  process.exit(1);
}
