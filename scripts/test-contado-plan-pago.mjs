/*
 * PRUEBA — Preservar, heredar, limpiar y renderizar «Plan de Pago»
 * (ej.: Base en USDT / Efectivo $ + IVA en Bs) en Compras de Contado / Urgentes
 * (casos reales REQ-0549 / CD-0247 y REQ-0560 / CD-0251 del 30/12/2026).
 *
 *   node scripts/test-contado-plan-pago.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const cache = new Map();
function loadTs(relPath) {
  const abs = path.resolve(ROOT, relPath);
  if (cache.has(abs)) return cache.get(abs).exports;
  if (!fs.existsSync(abs)) return {};
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  cache.set(abs, mod);
  const localReq = (spec) => {
    if (!spec.startsWith('.')) return {};
    const withTs = spec.endsWith('.ts') ? spec : `${spec}.ts`;
    const target = path.resolve(path.dirname(abs), withTs);
    if (fs.existsSync(target)) return loadTs(path.relative(ROOT, target));
    return {};
  };
  new Function('exports', 'module', 'require', out)(mod.exports, mod, localReq);
  return mod.exports;
}

const {
  inyectarPlanPagoContadoEnNota,
  extraerPlanPagoContado,
  resolverPlanPagoEfectivoContado,
  limpiarNotaFotoProducto,
  construirTextoCopiablePagoContado,
  construirPayloadContadoDesdeRequerimiento,
} = loadTs('src/lib/comprasDirectas.ts');
const { limpiarTextoCompraSinEtiquetas } = loadTs('src/lib/comprasHistorico.ts');
const { limpiarNotaCuentasVisual } = loadTs('src/lib/cuentasPago.ts');
const { construirMensajeCuentas, construirMensajeCuentasCorto } = loadTs('src/lib/cuentaMensaje.ts');

let okCount = 0;
let failCount = 0;
function ok(nombre, cond, detalle = '') {
  if (cond) {
    okCount++;
    console.log(`  ✅ ${nombre}`);
  } else {
    failCount++;
    console.error(`  ❌ ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  }
}

// Datos reales de producción (30/12/2026)
const planReq0549 = {
  nota: null,
  partes: [
    { id: 'pmya7hif70', concepto: 'base', etiqueta: null, monto_usd: 804, metodo: 'usdt', tasa_tipo: null, tasa: null },
    { id: 'pmya7hif71', concepto: 'iva', etiqueta: null, monto_usd: 128.64, metodo: 'transferencia_bs', tasa_tipo: 'bcv', tasa: 950.6469 },
  ],
  actualizado_at: '2026-12-30T14:04:27.876Z',
  actualizado_por: 'Gabriela Gonzalez',
};

const planReq0560 = {
  nota: null,
  partes: [
    { id: 'pmya9ghl64', concepto: 'base', etiqueta: null, monto_usd: 58.02, metodo: 'efectivo_usd', tasa_tipo: null, tasa: null },
    { id: 'pmya9ghl65', concepto: 'iva', etiqueta: null, monto_usd: 9.28, metodo: 'transferencia_bs', tasa_tipo: 'bcv', tasa: 950.6469 },
  ],
  actualizado_at: '2026-12-30T14:59:22.713Z',
  actualizado_por: 'Gabriela Gonzalez',
};

// 1) Round-trip inyectar / extraer
const notaCd247 = inyectarPlanPagoContadoEnNota('CONVERTIDO DESDE REQ-0549', planReq0549);
const ext247 = extraerPlanPagoContado(notaCd247);
ok('Round-trip CD-0247 preserva 2 partes (USDT + Transferencia Bs)', !ext247.desactivado && ext247.plan?.partes.length === 2);
ok('Round-trip CD-0247 conserva base $804 USDT', ext247.plan?.partes[0]?.monto_usd === 804 && ext247.plan?.partes[0]?.metodo === 'usdt');
ok('Round-trip CD-0247 conserva IVA $128.64 transferencia_bs BCV', ext247.plan?.partes[1]?.monto_usd === 128.64 && ext247.plan?.partes[1]?.metodo === 'transferencia_bs' && ext247.plan?.partes[1]?.tasa === 950.6469);

const notaCd251 = inyectarPlanPagoContadoEnNota('CONVERTIDO DESDE REQ-0560', planReq0560);
const ext251 = extraerPlanPagoContado(notaCd251);
ok('Round-trip CD-0251 preserva base $58.02 efectivo_usd + IVA $9.28 transferencia_bs', ext251.plan?.partes[0]?.metodo === 'efectivo_usd' && ext251.plan?.partes[1]?.metodo === 'transferencia_bs');

// 2) Herencia retroactiva sin tocar BD (CD ya convertidas hoy sin tag ni cuenta espejo)
const heredado = resolverPlanPagoEfectivoContado({
  compraNote: 'CONVERTIDO DESDE REQ-0549 · FILTROS',
  cuentaPlanPago: null,
  reqPlanPago: planReq0549,
});
ok('Hereda plan_pago desde REQ original cuando no hay tag ni cuenta espejo', heredado?.partes.length === 2 && heredado.partes[0].metodo === 'usdt');

// Prioridad cuenta espejo sobre nota CD y sobre REQ
const deCuenta = resolverPlanPagoEfectivoContado({
  compraNote: notaCd247,
  cuentaPlanPago: planReq0560,
  reqPlanPago: planReq0549,
});
ok('Prioriza plan_pago de cuenta espejo si existe', deCuenta?.partes[0]?.metodo === 'efectivo_usd');

// 3) OFF explícito anula fallback al REQ
const notaOff = inyectarPlanPagoContadoEnNota(notaCd247, null, { explicitoOff: true });
const extOff = extraerPlanPagoContado(notaOff);
ok('explicitoOff marca desactivado=true y plan=null', extOff.desactivado === true && extOff.plan === null);
const resOff = resolverPlanPagoEfectivoContado({
  compraNote: notaOff,
  cuentaPlanPago: null,
  reqPlanPago: planReq0549,
});
ok('explicitoOff anula la herencia del REQ original', resOff === null);

// 4) Limpieza en todos los cleaners
const cuentasPagoSrc = fs.readFileSync(path.join(ROOT, 'src/lib/cuentasPago.ts'), 'utf8');
ok('limpiarNotaFotoProducto elimina [[CONTADO_PLAN_PAGO:...]]', limpiarNotaFotoProducto(notaCd247) === 'CONVERTIDO DESDE REQ-0549', limpiarNotaFotoProducto(notaCd247));
ok('limpiarTextoCompraSinEtiquetas elimina [[CONTADO_PLAN_PAGO:...]]', limpiarTextoCompraSinEtiquetas(notaCd247) === 'CONVERTIDO DESDE REQ-0549', limpiarTextoCompraSinEtiquetas(notaCd247));
ok('limpiarNotaCuentasVisual elimina [[CONTADO_PLAN_PAGO:...]]', limpiarNotaCuentasVisual(notaCd247) === 'CONVERTIDO DESDE REQ-0549', limpiarNotaCuentasVisual(notaCd247));
ok('limpiarTextoRequerimientoBasico (cuentasPago.ts) contiene regla CONTADO_PLAN_PAGO', (cuentasPagoSrc.match(/CONTADO_PLAN_PAGO/g) || []).length >= 2);

// 5) Mensajes WhatsApp largo, corto y texto copiable
const datosMsg247 = {
  id: 'cd-0247',
  orden: 'CD-0247',
  prioridad: 'alta',
  proveedor: 'NASELF DISTRIBUIDORA',
  detalle: 'FILTROS JUMBO 330',
  pagadoPor: 'OSMAR ZAMBRANO',
  nota: 'CONVERTIDO DESDE REQ-0549',
  solicita: 'JUMBO 330',
  condiciones: 'CONTADO · TRANSFERENCIA BANCARIA · BINANCE / USDT',
  totalUsd: 932.64,
  saldoUsd: 932.64,
  totalBs: 886611.33,
  saldoBs: 886611.33,
  tasaBs: 950.6469,
  bsFijos: true,
  empresa: 'GOLDEN TOUCH 1127 CA',
  banco: {
    titular: 'NASELF DISTRIBUIDORA',
    rifTitular: 'J-406407836',
    banco: 'BANESCO',
    tipoCuenta: 'Corriente',
    numeroCuenta: '01340437244373018902',
    binanceId: '770085023',
  },
  plan: { partes: planReq0549.partes, alicuotaIva: 16, estados: [] },
};
const opMsg = {
  proveedor: true,
  detalle: true,
  nota: true,
  personas: true,
  condiciones: true,
  bs: true,
  banco: true,
  empresa: true,
  fecha: true,
};

const msgLargo = construirMensajeCuentas([datosMsg247], opMsg);
ok('Mensaje largo muestra Forma de pago: con Base $804,00 USDT e IVA (16%) $128,64 Transferencia Bs',
  msgLargo.includes('Forma de pago:') &&
  msgLargo.includes('804,00') &&
  /USDT/i.test(msgLargo) &&
  msgLargo.includes('128,64') &&
  msgLargo.includes('Transferencia Bs'),
  msgLargo,
);
ok('Mensaje largo NO muestra el bloque plano "En Bs: Bs 886.611,33"', !msgLargo.includes('886.611,33'), msgLargo);

const msgCorto = construirMensajeCuentasCorto([datosMsg247], opMsg);
ok('Mensaje corto muestra Forma de pago: con 804,00 USDT y 128,64 Transferencia Bs',
  msgCorto.includes('Forma de pago:') &&
  msgCorto.includes('804,00') &&
  msgCorto.includes('128,64'),
  msgCorto,
);
ok('Mensaje corto NO muestra el bloque plano "886.611,33"', !msgCorto.includes('886.611,33'), msgCorto);

const txtCopiar = construirTextoCopiablePagoContado({
  orden: 'CD-0247',
  empresaNombre: 'GOLDEN TOUCH 1127 CA',
  condicionesPago: 'CONTADO · TRANSFERENCIA BANCARIA · BINANCE / USDT',
  notaLimpia: 'CONVERTIDO DESDE REQ-0549',
  desglose: {
    grupos: [
      {
        clave: 'naself',
        proveedor: 'NASELF DISTRIBUIDORA',
        totalUsd: 932.64,
        totalBs: 886611.33,
        items: [{ name: 'FILTRO', qty: 1, unit: 'UND', uUsd: 804, lineUsd: 804, exento: false }],
        datosResumen: {
          proveedorNombre: 'NASELF DISTRIBUIDORA',
          banco: 'BANESCO',
          numeroCuenta: '01340437244373018902',
          binanceId: '770085023',
        },
        metodoPago: null,
      },
    ],
    totalFacturaUsd: 932.64,
    totalAPagarUsd: 932.64,
    totalAPagarBs: 886611.33,
    totalRetencionIslrUsd: 0,
    tasaEfectiva: 950.6469,
    islrDesglose: null,
  },
  plan: { partes: planReq0549.partes, alicuotaIva: 16, estados: [] },
});
ok('Texto copiable muestra FORMA DE PAGO con USDT + Transferencia Bs y sin EN BS plano',
  txtCopiar.includes('FORMA DE PAGO:') &&
  txtCopiar.includes('804,00') &&
  txtCopiar.includes('128,64') &&
  !txtCopiar.includes('886.611,33'),
  txtCopiar,
);

// 6) Candados: no copiar solicitante a pagadoPor y no imprimir "Pagado por"
const { meta: metaSinPagado } = construirPayloadContadoDesdeRequerimiento({
  id: 'req-0549',
  code: 'REQ-0549',
  title: 'FILTROS JUMBO 330',
  solicitante_nombre: 'OSMAR ZAMBRANO',
  area: 'AREA DE MAQUINARIA',
  items: [{ name: 'FILTRO', qty: 1, unit: 'UND', unit_price: 100 }],
});
ok('construirPayloadContadoDesdeRequerimiento sin opts.pagadoPor deja pagadoPor en null', metaSinPagado.pagadoPor === null, JSON.stringify(metaSinPagado));
ok('Mensaje largo NO muestra "Pagado por" aunque venga en datos', !msgLargo.includes('Pagado por'), msgLargo);
ok('Mensaje corto NO muestra "Pagado por" aunque venga en datos', !msgCorto.includes('Pagado por'), msgCorto);

// 7) Candados estáticos en pantallas
const comprasSrc = fs.readFileSync(path.join(ROOT, 'src/screens/ComprasScreen.tsx'), 'utf8');
const reqTabSrc = fs.readFileSync(path.join(ROOT, 'src/screens/RequerimientoTab.tsx'), 'utf8');
const blockSrc = fs.readFileSync(path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');

ok('ComprasScreen trae plan_pago en consulta de reqsConvertidos',
  comprasSrc.includes("note, plan_pago, solicitante_nombre"));
ok('ComprasScreen preserva CONTADO_PLAN_PAGO al editar compra',
  comprasSrc.includes('extraerPlanPagoContado(compraAnterior.note)'));
ok('ComprasScreen muestra Plan de pago en tarjeta colapsada',
  comprasSrc.includes('📋 Plan de pago: '));
ok('ComprasScreen no muestra "Pagó:" en tarjeta colapsada',
  !comprasSrc.includes('>Pagó:</Text>'));
ok('ComprasScreen muestra "Solicitó:" con reqOrigenCard en tarjeta colapsada',
  comprasSrc.includes('>Solicitó:</Text>') && comprasSrc.includes('reqOrigenCard.solicitante_nombre'));
ok('RequerimientoTab inyecta plan_pago al convertir REQ a Contado',
  reqTabSrc.includes('inyectarPlanPagoContadoEnNota(payloadCd.note, planReqContado)'));
ok('RequerimientoTab no copia solicitante_nombre a pagadoPor al convertir REQ a Contado',
  !reqTabSrc.includes('pagadoPor: r.solicitante_nombre'));
ok('CompraContadoAccionesBlock resuelve planActual con fallback al REQ y guarda sin exigir cuenta espejo',
  blockSrc.includes('resolverPlanPagoEfectivoContado({') &&
  blockSrc.includes('inyectarPlanPagoContadoEnNota(anexarEventoHistorial(c.note, ev), valor') &&
  blockSrc.includes('...(PLAN_PAGO_ACTIVO && planActual ? { plan_pago: planActual } : {})'));
ok('CompraContadoAccionesBlock no envía pagadoPor al mensaje de pago',
  blockSrc.includes('pagadoPor: null,'));

console.log(`\nResultado: ${okCount} ok · ${failCount} fail`);
if (failCount > 0) process.exit(1);
