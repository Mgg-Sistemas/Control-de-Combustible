/*
 * Pruebas de persistencia y sincronización de IVA, Retención ISLR y Saldo por Pagar
 * en Compras de Contado / Urgentes, Servicios y Cuentas por Pagar (23-dic-2026).
 *
 * Cubre el caso real reportado (CD-0224 y Servicios):
 *   1. Al quitar ISLR explícitamente (`[ISLR:OFF]`), jamás revive desde `cuentaEspejo` ni `reqOrigen`.
 *   2. `[ISLR:OFF]` es 100% invisible en `limpiarTagIslrDeNota` y `limpiarNotaFotoProducto`.
 *   3. `resolverEstadoLiquidacionContado` alinea `saldoUsd` con `compra.total` (ej. $449.75 aunque
 *      `cuentaEspejo.monto` haya quedado rezagada en $468.28) y descuenta ISLR cuando está activo.
 *   4. `actualizarMontosIslrEnNota` actualiza `BASE` y `FAC` cuando cambian los ítems.
 *   5. Verificación de código en `ServiciosTab.tsx`, `ComprasScreen.tsx`,
 *      `CompraContadoAccionesBlock.tsx` y `CuentasScreen.tsx`:
 *      - Sin resurrección de `ivaTagPrevio` al quitar IVA en Servicios.
 *      - `alicuota_iva: 0` explícito (nunca `null`) en Servicios y CxP.
 *      - Sincronización bidireccional desde Por Pagar hacia `direct_purchases` y `servicios`.
 *
 *   node scripts/test-iva-islr-sync-compras-servicios.mjs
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

const cache = new Map();
function loadTs(abs) {
  const full = abs.endsWith('.ts') ? abs : `${abs}.ts`;
  if (cache.has(full)) return cache.get(full);
  const out = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  const m = new Module(full);
  m.filename = full;
  m.paths = Module._nodeModulePaths(path.dirname(full));
  const orig = m.require.bind(m);
  m.require = (id) => {
    if (id.startsWith('.')) {
      const target = path.resolve(path.dirname(full), id);
      if (fs.existsSync(`${target}.ts`)) return loadTs(`${target}.ts`);
    }
    return orig(id);
  };
  m._compile(out, m.filename);
  cache.set(full, m.exports);
  return m.exports;
}

const islr = loadTs(path.join(ROOT, 'src/lib/islrRetencion.ts'));
const cd = loadTs(path.join(ROOT, 'src/lib/comprasDirectas.ts'));
const cp = loadTs(path.join(ROOT, 'src/lib/cuentasPago.ts'));

let pass = 0;
let fail = 0;
const failures = [];
const eq = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else {
    fail++;
    failures.push(`✗ ${name}\n    obtenido: ${JSON.stringify(got)}\n    esperado: ${JSON.stringify(want)}`);
  }
};
const ok = (name, cond) => eq(name, !!cond, true);

// 1. [ISLR:OFF] corta el fallback al requerimiento origen y cuenta espejo
const notaConIslr = islr.aplicarIslrEnNota('COMPRA ACEITE', {
  activo: true,
  pct: 2,
  codigo: '004',
  baseImponibleUsd: 449.75,
  totalFacturaUsd: 449.75,
});
ok('ISLR activo se lee correctamente', islr.leerIslrDeNota(notaConIslr)?.pct === 2);

const notaDesactivada = islr.aplicarIslrEnNota(notaConIslr, { activo: false, explicito: true });
ok('aplicarIslrEnNota({ activo: false, explicito: true }) escribe [ISLR:OFF]', islr.estaIslrDesactivadoEnNota(notaDesactivada));
eq('leerIslrDeNota devuelve null cuando está [ISLR:OFF]', islr.leerIslrDeNota(notaDesactivada), null);
eq('limpiarTagIslrDeNota oculta [ISLR:OFF] al usuario', islr.limpiarTagIslrDeNota(notaDesactivada), 'COMPRA ACEITE');
eq('limpiarNotaFotoProducto oculta [ISLR:OFF] al usuario', cd.limpiarNotaFotoProducto(notaDesactivada), 'COMPRA ACEITE');

const reqConIslr = 'CONVERTIDO\n[ISLR:2%|004|BASE:449.75|FAC:521.71]';
const ctaViejaConIslr = '[COMPRA_DIRECTA_ID:cd-0224]\n[ISLR:2%|004|BASE:449.75|FAC:521.71]';
eq(
  'resolverIslrEfectivoEnCadena respeta [ISLR:OFF] en compra y NO revive ISLR de cuenta ni REQ',
  islr.resolverIslrEfectivoEnCadena([notaDesactivada, ctaViejaConIslr, reqConIslr]),
  null,
);
ok(
  'Compra legacy sin [ISLR] ni [ISLR:OFF] sí mantiene fallback al REQ origen',
  islr.resolverIslrEfectivoEnCadena(['Nota simple', null, reqConIslr])?.pct === 2,
);

// 2. Reactivar ISLR después de [ISLR:OFF] elimina [ISLR:OFF] y activa la retención
const notaReactivada = islr.aplicarIslrEnNota(notaDesactivada, {
  activo: true,
  pct: 3,
  codigo: '006',
  baseImponibleUsd: 200,
  totalFacturaUsd: 232,
});
ok('Reactivar ISLR quita [ISLR:OFF]', !islr.estaIslrDesactivadoEnNota(notaReactivada));
eq('Reactivar ISLR deja pct=3 y codigo=006', {
  pct: islr.leerIslrDeNota(notaReactivada)?.pct,
  codigo: islr.leerIslrDeNota(notaReactivada)?.codigo,
}, { pct: 3, codigo: '006' });

// 3. Caso real CD-0224: compra editada a $449.75 SIN IVA y SIN ISLR aunque cuenta espejo vieja tenía $468.28 e ISLR
const compraCd0224 = {
  id: 'cd-0224',
  code: 'CD-0224',
  supplier_id: 'sup-1',
  total: 449.75,
  alicuota_iva: 0,
  note: notaDesactivada,
  items: [{ description: 'GASOIL COCINA', qty: 750, unit: 'LITROS', price: 0.5996667 }],
};
const ctaDesincronizada = {
  id: 'cta-0224',
  estado: 'pendiente',
  monto: 468.28,
  alicuota_iva: 16,
  nota: ctaViejaConIslr,
};
const estCd0224 = cd.resolverEstadoLiquidacionContado(compraCd0224, ctaDesincronizada, []);
eq('CD-0224: Saldo por pagar alinea con compra.total ($449.75), NO con cuenta vieja ($468.28)', {
  totalUsd: estCd0224.totalUsd,
  saldoUsd: estCd0224.saldoUsd,
  situacion: estCd0224.situacion,
}, { totalUsd: 449.75, saldoUsd: 449.75, situacion: 'pendiente' });

const desgCd0224 = cd.desgloseProveedoresDeCompraContado({
  compra: compraCd0224,
  reqOrigen: { id: 'req-1', iva_alicuota: 16, observaciones: reqConIslr },
  cuentaEspejo: ctaDesincronizada,
  suppliers: [{ id: 'sup-1', name: 'DISTRIBUIDORA' }],
  tasaBcvHoy: 948.9664,
});
eq('CD-0224: desglose mantiene alicuotaIva=0 y SIN retención ISLR', {
  alicuotaIva: desgCd0224.alicuotaIva,
  totalRetencionIslrUsd: desgCd0224.totalRetencionIslrUsd,
  totalAPagarUsd: desgCd0224.totalAPagarUsd,
}, { alicuotaIva: 0, totalRetencionIslrUsd: 0, totalAPagarUsd: 449.75 });

// 4. Cuando SÍ hay ISLR activo (Factura $116, IVA 16%, ISLR 2% sobre $100 = -$2 -> Neto $114)
const notaIslr116 = islr.aplicarIslrEnNota('SERVICIO BOMBA', {
  activo: true,
  pct: 2,
  codigo: '004',
  baseImponibleUsd: 100,
  totalFacturaUsd: 116,
});
const estConIslr = cd.resolverEstadoLiquidacionContado(
  { total: 116, alicuota_iva: 16, note: notaIslr116 },
  { estado: 'pendiente', monto: 116, alicuota_iva: 16, nota: notaIslr116 },
  [],
);
eq('Con ISLR activo, saldo por pagar refleja neto a transferir ($114.00)', {
  totalUsd: estConIslr.totalUsd,
  saldoUsd: estConIslr.saldoUsd,
}, { totalUsd: 116, saldoUsd: 114 });

const estPagadaConIslr = cd.resolverEstadoLiquidacionContado(
  { total: 116, alicuota_iva: 16, note: notaIslr116 },
  { estado: 'pendiente', monto: 116, alicuota_iva: 16, nota: notaIslr116 },
  [{ monto: 114 }],
);
eq('Al abonar el neto ($114.00), la compra con ISLR queda pagada con saldo $0', {
  situacion: estPagadaConIslr.situacion,
  saldoUsd: estPagadaConIslr.saldoUsd,
}, { situacion: 'pagada', saldoUsd: 0 });

// 5. actualizarMontosIslrEnNota recalcula BASE y FAC tras modificar ítems
const notaItemsEdit = islr.actualizarMontosIslrEnNota(notaIslr116, 200, 232);
const metaEdit = islr.leerIslrDeNota(notaItemsEdit);
eq('actualizarMontosIslrEnNota actualiza BASE=200 y FAC=232', {
  pct: metaEdit?.pct,
  base: metaEdit?.baseImponibleUsd,
  fac: metaEdit?.totalFacturaUsd,
}, { pct: 2, base: 200, fac: 232 });
eq('actualizarMontosIslrEnNota no agrega ISLR si estaba desactivado', islr.leerIslrDeNota(islr.actualizarMontosIslrEnNota(notaDesactivada, 200, 232)), null);

// 6. inyectarIvaEnCuentaNota(nota, 0) sobrescribe [IVA_CUENTA: 16] a [IVA_CUENTA: 0]
const notaIvaQuitado = cp.inyectarIvaEnCuentaNota('Servicio\n[IVA_CUENTA: 16]', 0);
eq('Quitar IVA guarda [IVA_CUENTA: 0] explícito', cp.extraerIvaCuenta(notaIvaQuitado), 0);

// 7. Regresión estática en pantallas clave
const srcSrv = fs.readFileSync(path.join(ROOT, 'src/screens/ServiciosTab.tsx'), 'utf8');
const srcCta = fs.readFileSync(path.join(ROOT, 'src/screens/CuentasScreen.tsx'), 'utf8');
const srcCom = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
const srcBlk = fs.readFileSync(path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');

ok('ServiciosTab ya no resucita ivaTagPrevio cuando alicuotaIva = 0', !srcSrv.includes('alicuotaIva > 0 ? alicuotaIva : ivaTagPrevio'));
ok('ServiciosTab guarda alicuota_iva explícito (0 en vez de null)', srcSrv.includes('alicuota_iva: alicGuardar') && srcSrv.includes('alicuota_iva: ivaNum,'));
ok('CuentasScreen no inventa 16% al abrir cuenta de servicio/contado con alicuota_iva null', srcCta.includes('esVinculadaCompraOSrv'));
ok('CuentasScreen sincroniza de vuelta direct_purchases y servicios al editar en Por Pagar', srcCta.includes("from('direct_purchases')") && srcCta.includes("from('servicios')"));
ok('ComprasScreen sincroniza siempre cuenta espejo existente aunque se desmarque revisión', srcCom.includes('tieneCtaActiva || enviarARevisionChely'));
ok('CompraContadoAccionesBlock actualiza BASE/FAC de ISLR y alicuota_iva al modificar ítems', srcBlk.includes('actualizarMontosIslrEnNota'));

console.log(`test-iva-islr-sync-compras-servicios: ${pass} ok · ${fail} fallando`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
