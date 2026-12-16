/*
 * 🏭 BAJA LÓGICA, VALIDACIÓN DE DEPENDENCIAS Y REASIGNACIÓN/FUSIÓN DE PROVEEDORES (16-dic-2026)
 *
 *   node scripts/test-proveedores-baja-fusion.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

require.extensions['.ts'] = (m, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
  }).outputText;
  m._compile(out, filename);
};

const P = require(path.join(ROOT, 'src/lib/proveedoresBaja.ts'));
const S = require(path.join(ROOT, 'src/lib/selectoresCompras.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g === w) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${g}\n    esperado: ${w}`);
  }
};
const ok = (name, cond, detail) => {
  if (cond) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}${detail !== undefined ? ` (${JSON.stringify(detail)})` : ''}`);
  }
};

console.log('\n🏭 Probando validación, baja lógica y reasignación de proveedores:\n');

// 1) Conteo y resumen claro en español de dependencias
{
  const depsVacio = P.crearDependenciasProveedor({});
  eq('sin dependencias -> total 0', depsVacio.total, 0);
  ok(
    'sin dependencias -> mensaje limpio',
    P.resumirDependenciasProveedor(depsVacio).mensaje.includes('no tiene registros vinculados'),
  );

  const depsMix = P.crearDependenciasProveedor({
    purchase_orders: 3,
    direct_purchases: 2,
    cuentas: 4,
    inventory_requirements: 1,
  });
  eq('suma total de dependencias', depsMix.total, 10);
  const res = P.resumirDependenciasProveedor(depsMix);
  ok(
    'resumen detalla en español órdenes, compras de contado, cuentas y requerimientos',
    res.mensaje.includes('3 orden(es) de compra') &&
      res.mensaje.includes('2 compra(s) de contado') &&
      res.mensaje.includes('4 cuenta(s) por pagar/cobrar') &&
      res.mensaje.includes('1 requerimiento(s)') &&
      res.mensaje.includes('no puede borrarse directamente'),
    res.mensaje,
  );
}

// 2) Traducción de error crudo de FK de PostgreSQL
{
  const msgFk = P.formatearErrorFkProveedor(
    'update or delete on table "suppliers" violates foreign key constraint "purchase_orders_supplier_id_fkey" on table "purchase_orders"',
    'BORRAR NO LO PUEDO ELIMINAR',
  );
  ok(
    'error FK purchase_orders_supplier_id_fkey se traduce a español sin jerga técnica',
    msgFk.includes('órdenes de compra asociadas') &&
      msgFk.includes('BORRAR NO LO PUEDO ELIMINAR') &&
      !/violates foreign key constraint/i.test(msgFk),
    msgFk,
  );
}

// 3) Baja lógica: esProveedorActivo + filtrarContrapartesLista + filtrarProveedoresDestino
{
  const lista = [
    { id: 's1', name: 'FERRETERÍA ALFA', rif: 'J-11111111-1', active: true },
    { id: 's2', name: 'BORRAR NO LO PUEDO ELIMINAR', rif: 'J-00000000-0', active: false },
    { id: 's3', name: 'SUMINISTROS BETA', rif: 'J-22222222-2', active: true },
    { id: 's4', name: 'PROVEEDOR SIN CAMPO ACTIVE', rif: 'J-33333333-3' },
  ];
  eq(
    'esProveedorActivo oculta solo active === false',
    lista.map((x) => P.esProveedorActivo(x)),
    [true, false, true, true],
  );
  eq(
    'filtrarContrapartesLista (SupplierListPicker) excluye inactivos',
    S.filtrarContrapartesLista(lista, '').map((x) => x.id),
    ['s1', 's4', 's3'],
  );
  eq(
    'filtrarProveedoresDestino excluye el origen y los inactivos',
    P.filtrarProveedoresDestino(lista, 's1', '').map((x) => x.id),
    ['s4', 's3'],
  );
  eq(
    'filtrarProveedoresDestino busca por RIF o nombre',
    P.filtrarProveedoresDestino(lista, 's1', '22222222').map((x) => x.id),
    ['s3'],
  );
}

// 4) Candados en pantallas y componentes
{
  const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
  const reqSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
  const solSrc = fs.readFileSync(path.join(ROOT, 'src/screens/SolicitudesCompraTab.tsx'), 'utf8');
  const cotSrc = fs.readFileSync(path.join(ROOT, 'src/components/CotizacionesModal.tsx'), 'utf8');
  const manualSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ManualScreen.tsx'), 'utf8');

  ok(
    'ComprasScreen consulta dependencias antes de borrar y muestra opciones Desactivar / Reasignar y eliminar',
    comprasSrc.includes('consultarDependenciasProveedor') &&
      comprasSrc.includes('desactivarProveedor') &&
      comprasSrc.includes('reasignarYEliminarProveedor') &&
      comprasSrc.includes('🚫 Desactivar proveedor (conservar historial)') &&
      comprasSrc.includes('🔄 Reasignar registros a otro proveedor y eliminar') &&
      comprasSrc.includes('🚫 Ver inactivos') &&
      comprasSrc.includes('♻️ Reactivar'),
  );
  ok(
    'RequerimientoTab, SolicitudesCompraTab y CotizacionesModal filtran s.active !== false',
    reqSrc.includes('s.active !== false') &&
      solSrc.includes('s.active !== false') &&
      cotSrc.includes('s.active !== false'),
  );
  ok(
    'ManualScreen documenta la baja lógica y reasignación de proveedores (16/12/2026)',
    manualSrc.includes('16/12/2026') && manualSrc.includes('Ver inactivos'),
  );
}

console.log(`\n${fail === 0 ? '✅' : '❌'} ${pass} correctas, ${fail} fallidas.`);
if (fail > 0) {
  console.error('\nFallos:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
