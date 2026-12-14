// Pruebas unitarias del Control de Retención ISLR (14-dic-2026).
// Ejecutar: node scripts/test-islr-retencion.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function loadTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    console,
    Intl,
    Map,
    Set,
    Number,
    Math,
    String,
    Array,
    Object,
    Boolean,
    RegExp,
  });
  return mod.exports;
}

const I = loadTs('src/lib/islrRetencion.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Catálogo oficial 001..013
check('Catálogo ISLR tiene 13 conceptos (001 al 013)', I.CONCEPTOS_ISLR.length === 13 && I.CONCEPTOS_ISLR[0].codigo === '001' && I.CONCEPTOS_ISLR[12].codigo === '013');
const c004 = I.buscarConceptoIslr('004');
check('Concepto 004 es Ejecución de obras y prestaciones de servicios en general (2%)', c004 && c004.pct === 2 && c004.nombre.includes('servicios'));

// 2. Caso exacto del requerimiento: Base $100 + IVA 16% ($16) = $116 -> ISLR 2% = -$2 -> Neto $114
const d1 = I.calcularRetencionIslr({
  totalFacturaUsd: 116,
  alicuotaIva: 16,
  pct: 2,
  codigo: '004',
  tasaBs: 50,
});
check('Base despejada de $116 con IVA 16% es $100.00', d1.baseImponibleUsd === 100, String(d1.baseImponibleUsd));
check('IVA es $16.00 y no se afecta por ISLR', d1.ivaUsd === 16, String(d1.ivaUsd));
check('Retención ISLR 2% sobre base $100 es $2.00', d1.retencionUsd === 2, String(d1.retencionUsd));
check('Neto a transferir al proveedor es $114.00', d1.netoTransferirUsd === 114, String(d1.netoTransferirUsd));
check('Equivalentes en Bs a tasa 50: Factura 5800, ISLR 100, Neto 5700',
  d1.totalFacturaBs === 5800 && d1.retencionBs === 100 && d1.netoTransferirBs === 5700,
  JSON.stringify([d1.totalFacturaBs, d1.retencionBs, d1.netoTransferirBs]),
);

// 3. Caso con base imponible explícita y factura sin IVA
const d2 = I.calcularRetencionIslr({ totalFacturaUsd: 200, alicuotaIva: 0, pct: 3, codigo: '006' });
check('Factura exenta $200 con 3% (fletes) -> retención $6, neto $194',
  d2.baseImponibleUsd === 200 && d2.retencionUsd === 6 && d2.netoTransferirUsd === 194,
  JSON.stringify(d2),
);

// 4. Serialización en nota preservando otros tags
const notaOrig = 'Reparación bomba hidráulica\n[IVA_CUENTA:16]';
const notaCon = I.aplicarIslrEnNota(notaOrig, { activo: true, pct: 2, codigo: '004', baseImponibleUsd: 100, totalFacturaUsd: 116 });
check('aplicarIslrEnNota agrega tag [ISLR:2%|004|BASE:100.00|FAC:116.00] sin borrar el resto',
  notaCon.includes('[IVA_CUENTA:16]') && notaCon.includes('[ISLR:2%|004|BASE:100.00|FAC:116.00]'),
  notaCon,
);
const meta = I.leerIslrDeNota(notaCon);
check('leerIslrDeNota recupera pct=2, codigo=004, base=100, fac=116',
  meta && meta.pct === 2 && meta.codigo === '004' && meta.baseImponibleUsd === 100 && meta.totalFacturaUsd === 116,
  JSON.stringify(meta),
);
const notaLimpia = I.limpiarTagIslrDeNota(notaCon);
check('limpiarTagIslrDeNota quita solo el tag ISLR', notaLimpia === notaOrig, notaLimpia);

// 5. Saldo neto en Por Pagar: al abonar $114 de factura $116 con $2 ISLR, queda 100% saldada
const desCta = I.resolverDesgloseIslrCuenta({ nota: notaCon, montoCuentaUsd: 116, alicuotaIva: 16 });
const sal0 = I.netoPendienteProveedor({ montoCuentaUsd: 116, abonadoUsd: 0, desgloseIslr: desCta });
check('Antes de pagar, saldo neto pendiente = $114.00', sal0.saldoNetoUsd === 114 && !sal0.saldadaConRetencion, JSON.stringify(sal0));
const salPagado = I.netoPendienteProveedor({ montoCuentaUsd: 116, abonadoUsd: 114, desgloseIslr: desCta });
check('Al transferir $114.00 netos, saldo queda en $0.00 y cuenta saldada',
  salPagado.saldoNetoUsd === 0 && salPagado.saldadaConRetencion === true,
  JSON.stringify(salPagado),
);

// 6. Detección Golden Touch y líneas para Tesorería
check('esEmpresaGoldenTouch detecta Golden Touch 1127 CA y rechaza otras',
  I.esEmpresaGoldenTouch('GOLDEN TOUCH 1127 CA') === true && I.esEmpresaGoldenTouch('LA CANTERA') === false,
);
const lineas = I.lineasTextoIslrTesoreria(d1, 'GOLDEN TOUCH 1127 CA');
check('lineasTextoIslrTesoreria incluye Total Factura, Retención ISLR y NETO A TRANSFERIR',
  lineas.length === 3 && lineas[0].includes('116') && lineas[1].includes('Golden Touch') && lineas[2].includes('114'),
  JSON.stringify(lineas),
);

// 7. Desmarcar ISLR cuando la nota solo tenía el tag devuelve string limpio sin reinyectar [ISLR:...]
const soloIslr = I.aplicarIslrEnNota('', { activo: true, pct: 2, codigo: '004' });
const desmarcado = I.aplicarIslrEnNota(soloIslr, null);
check('Desmarcar ISLR sobre nota sin texto adicional deja la nota completamente vacía',
  desmarcado === '' && I.leerIslrDeNota(desmarcado) === null,
  JSON.stringify({ soloIslr, desmarcado }),
);

// 8. Integración completa en pantallas de entrada, conversión, envío en lote y limpiadores visuales
const leerSrc = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');
const srcSolMat = leerSrc('src/screens/SolicitudMaterialScreen.tsx');
const srcSolTab = leerSrc('src/screens/SolicitudesCompraTab.tsx');
const srcReqTab = leerSrc('src/screens/RequerimientoTab.tsx');
const srcCompras = leerSrc('src/screens/ComprasScreen.tsx');
const srcServicios = leerSrc('src/screens/ServiciosTab.tsx');
const srcCuentasPago = leerSrc('src/lib/cuentasPago.ts');
const srcReqFlujo = leerSrc('src/lib/requerimientoFlujo.ts');

check('SolicitudMaterialScreen permite marcar retención ISLR al montar nueva solicitud',
  srcSolMat.includes('IslrRetencionField') && srcSolMat.includes('solicitudIslrCfg') && srcSolMat.includes('aplicarIslrEnNota'),
);
check('SolicitudesCompraTab permite marcar/editar ISLR tanto en Edición como en Convertir a Requerimiento',
  srcSolTab.includes('editIslrCfg') && srcSolTab.includes('convertIslrCfg') && srcSolTab.includes('onChange={setConvertIslrCfg}'),
);
check('RequerimientoTab propaga ISLR tanto en envío individual como en aprobarLote y muestra IslrDesgloseCard',
  srcReqTab.includes('islrItemLote = leerIslrDeNota(reqItem.observaciones)') && srcReqTab.includes('<IslrDesgloseCard desglose={desgIslrReq} compact />'),
);
check('ComprasDirectas y ServiciosTab no reinyectan el tag viejo con || nota al desmarcar ISLR',
  !srcCompras.includes('} : null) || notaGuardar') &&
  !srcCompras.includes('} : null) || notaCta') &&
  !srcServicios.includes('} : null) || notaCxp') &&
  !srcServicios.includes('} : null) || notaFinal'),
);
check('cuentasPago y requerimientoFlujo limpian el tag técnico [ISLR:...] de notas visuales',
  srcCuentasPago.includes('.replace(/\\[ISLR:[^\\]]*\\]/gi') &&
  srcReqFlujo.includes('/\\[ISLR:[^\\]]*\\]/i'),
);

console.log(`test-islr-retencion: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
