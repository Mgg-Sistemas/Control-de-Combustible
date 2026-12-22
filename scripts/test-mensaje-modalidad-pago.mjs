// Pruebas unitarias de filtrado de datos bancarios y monto en Bs según modalidad de pago
// (Binance/USDT, Pago Móvil, Transferencia, Zelle, Efectivo $) en mensajes y PDF de Tesorería.
// Ejecutar: node scripts/test-mensaje-modalidad-pago.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function loadTs(relOrAbsPath) {
  let full = path.resolve(relOrAbsPath);
  if (!fs.existsSync(full) && fs.existsSync(`${full}.ts`)) full = `${full}.ts`;
  if (cache.has(full)) return cache.get(full).exports;
  const src = fs.readFileSync(full, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    fileName: full,
  }).outputText;
  const mod = { exports: {} };
  cache.set(full, mod);
  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      const target = path.resolve(path.dirname(full), spec);
      if (target.endsWith('pdf') || target.endsWith('pdf.ts')) {
        return {
          pdfDocument: ({ body }) => `<html>${body}</html>`,
        };
      }
      return loadTs(target);
    }
    throw new Error(`Unexpected external import in test: ${spec}`);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    console,
    Map,
    Set,
    String,
    Array,
    Object,
    Boolean,
    Number,
    Math,
    RegExp,
    Date,
    JSON,
    encodeURIComponent,
  });
  return mod.exports;
}

const CM = loadTs('src/lib/cuentaMensaje.ts');
const CD = loadTs('src/lib/comprasDirectas.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const bancoCompleto = {
  titular: 'el mundo de la balanza, c.a.',
  rifTitular: 'j-40680539-4',
  banco: 'BANESCO',
  tipoCuenta: 'Corriente',
  numeroCuenta: '01340368603681076957',
  pagoMovilBanco: 'BANESCO',
  pagoMovilTelefono: '04141234567',
  pagoMovilCedulaRif: 'J-40680539-4',
  binanceId: 'balanza@binance.com',
};

const bancoSinBinance = {
  ...bancoCompleto,
  binanceId: null,
};

const opDefecto = CM.OPCIONES_MENSAJE_DEFECTO;

// 1) Caso real CD-0222 (CONTADO · BINANCE / USDT) cuando el proveedor tiene BANESCO + PM pero NO tiene Binance ID
{
  const cuentaCd0222 = {
    orden: 'CD-0222',
    prioridad: 'alta',
    proveedor: 'el mundo de la balanza, c.a.',
    detalle: '1 UNIDAD SERVICIO REPARACION ROMANA CAMIONERA METALICA',
    nota: 'SIN FACTURA, CON NOTA DE ENTREGA SEGUN CHELI',
    solicita: 'Frente BALANZA CDT',
    autorizo: 'DIANA DE LA RANS',
    fechaAprobacion: '22 dic. 2026, 01:50 p. m.',
    condiciones: 'CONTADO · 🪙 BINANCE / USDT',
    totalUsd: 2200,
    totalBs: 2084286.16,
    tasaBs: 947.4,
    bsFijos: true,
    empresa: 'GOLDEN TOUCH 1127 CA',
    banco: bancoSinBinance,
    desgloseProveedores: [{
      proveedor: 'el mundo de la balanza, c.a.',
      totalUsd: 2200,
      totalBs: 2084286.16,
      banco: bancoSinBinance,
      items: [{ name: 'SERVICIO REPARACION ROMANA CAMIONERA METALICA', qty: 1, unit: 'UNIDAD', uUsd: 2200, lineUsd: 2200 }],
    }],
  };

  const msg = CM.construirMensajeCuentas([cuentaCd0222], opDefecto);
  check('CD-0222 Binance/USDT NO muestra Transferencia ni BANESCO', !msg.includes('Transferencia') && !msg.includes('BANESCO') && !msg.includes('01340368603681076957'), msg);
  check('CD-0222 Binance/USDT NO muestra Pago móvil', !msg.includes('Pago móvil') && !msg.includes('04141234567'), msg);
  check('CD-0222 Binance/USDT NO muestra línea En Bs', !msg.includes('En Bs') && !msg.includes('2.084.286,16'), msg);
  check('CD-0222 Binance/USDT muestra aviso claro de que falta ID/wallet Binance en ficha', msg.includes('🪙 Binance / USDT:') && msg.includes('Sin ID / wallet registrado en la ficha del proveedor'), msg);

  const html = CM.mensajeCuentasHtml([cuentaCd0222], opDefecto);
  check('CD-0222 PDF tampoco muestra BANESCO ni En Bs', !html.includes('BANESCO') && !html.includes('2.084.286,16') && html.includes('Sin ID / wallet registrado en la ficha del proveedor'));
}

// 2) Proveedor con TODOS los canales cargados, pero orden en BINANCE / USDT -> solo sale Binance ID
{
  const cuentaConBinance = {
    orden: 'CD-0223',
    prioridad: 'alta',
    proveedor: 'el mundo de la balanza, c.a.',
    detalle: '1 UNIDAD SERVICIO REPARACION ROMANA CAMIONERA METALICA',
    condiciones: 'CONTADO · 🪙 BINANCE / USDT',
    totalUsd: 2200,
    totalBs: 2084286.16,
    tasaBs: 947.4,
    bsFijos: true,
    empresa: 'GOLDEN TOUCH 1127 CA',
    banco: bancoCompleto,
  };
  const msg = CM.construirMensajeCuentas([cuentaConBinance], opDefecto);
  check('Con Binance cargado + condición USDT: sale solo Binance ID, sin BANESCO, sin PM, sin Bs',
    msg.includes('🪙 Binance / USDT:') &&
      msg.includes('ID: balanza@binance.com') &&
      !msg.includes('BANESCO') &&
      !msg.includes('Pago móvil') &&
      !msg.includes('En Bs'),
    msg,
  );
}

// 3) Condición PAGO MÓVIL -> sale solo Pago móvil + En Bs (sin Transferencia ni Binance)
{
  const cuentaPm = {
    orden: 'CD-0224',
    proveedor: 'el mundo de la balanza, c.a.',
    condiciones: 'CONTADO · 📲 PAGO MÓVIL',
    totalUsd: 100,
    totalBs: 94740,
    tasaBs: 947.4,
    bsFijos: true,
    banco: bancoCompleto,
  };
  const msg = CM.construirMensajeCuentas([cuentaPm], opDefecto);
  check('Condición Pago móvil: muestra Pago móvil y En Bs, oculta Transferencia y Binance',
    msg.includes('📲 Pago móvil:') &&
      msg.includes('04141234567') &&
      msg.includes('En Bs') &&
      !msg.includes('Transferencia') &&
      !msg.includes('Binance / USDT'),
    msg,
  );
}

// 4) Condición TRANSFERENCIA BANCARIA -> sale solo Transferencia + En Bs (sin Pago móvil ni Binance)
{
  const cuentaTr = {
    orden: 'CD-0225',
    proveedor: 'el mundo de la balanza, c.a.',
    condiciones: 'CONTADO · 🏦 TRANSFERENCIA BANCARIA',
    totalUsd: 100,
    totalBs: 94740,
    tasaBs: 947.4,
    bsFijos: true,
    banco: bancoCompleto,
  };
  const msg = CM.construirMensajeCuentas([cuentaTr], opDefecto);
  check('Condición Transferencia: muestra Transferencia y En Bs, oculta Pago móvil y Binance',
    msg.includes('💳 Transferencia:') &&
      msg.includes('01340368603681076957') &&
      msg.includes('En Bs') &&
      !msg.includes('Pago móvil') &&
      !msg.includes('Binance / USDT'),
    msg,
  );
}

// 5) Condición genérica sin método (CONTADO / URGENTE) -> comportamiento anterior intacto
{
  const cuentaGen = {
    orden: 'CD-0218',
    proveedor: 'MARKET LUB PLUS, C.A.',
    condiciones: 'CONTADO / URGENTE',
    totalUsd: 2250,
    totalBs: 2131656.3,
    tasaBs: 947.4,
    bsFijos: true,
    banco: bancoCompleto,
  };
  const msg = CM.construirMensajeCuentas([cuentaGen], opDefecto);
  check('Condición genérica sin método mantiene todos los canales y En Bs',
    msg.includes('💳 Transferencia:') &&
      msg.includes('📲 Pago móvil:') &&
      msg.includes('🪙 Binance / USDT:') &&
      msg.includes('En Bs'),
    msg,
  );
}

// 6) Condición ZELLE o EFECTIVO USD -> oculta Transferencia, Pago móvil, Binance y En Bs
{
  const cuentaZelle = {
    orden: 'CD-0226',
    proveedor: 'PROVEEDOR ZELLE',
    condiciones: 'CONTADO · 💸 ZELLE',
    totalUsd: 500,
    totalBs: 473700,
    tasaBs: 947.4,
    bsFijos: true,
    banco: bancoCompleto,
  };
  const msg = CM.construirMensajeCuentas([cuentaZelle], opDefecto);
  check('Condición Zelle oculta Transferencia, Pago móvil, Binance y En Bs',
    !msg.includes('Transferencia') &&
      !msg.includes('Pago móvil') &&
      !msg.includes('Binance / USDT') &&
      !msg.includes('En Bs'),
    msg,
  );
}

// 7) Botón «Copiar datos de pago» en Compras de Contado (`construirTextoCopiablePagoContado`)
{
  const txtCopiar = CD.construirTextoCopiablePagoContado({
    orden: 'CD-0222',
    empresaNombre: 'GOLDEN TOUCH 1127 CA',
    condicionesPago: 'CONTADO · 🪙 BINANCE / USDT',
    notaLimpia: 'SIN FACTURA',
    desglose: {
      totalFacturaUsd: 2200,
      totalRetencionIslrUsd: 0,
      totalAPagarUsd: 2200,
      totalAPagarBs: 2084286.16,
      tasaEfectiva: 947.4,
      islrDesglose: null,
      grupos: [{
        proveedor: 'el mundo de la balanza, c.a.',
        totalUsd: 2200,
        totalBs: 2084286.16,
        metodoPago: '🪙 Binance / USDT',
        items: [{ name: 'SERVICIO REPARACION ROMANA', qty: 1, unit: 'UNIDAD', uUsd: 2200, lineUsd: 2200 }],
        datosResumen: {
          proveedorNombre: 'el mundo de la balanza, c.a.',
          proveedorRif: 'J-40680539-4',
          banco: 'BANESCO',
          tipoCuenta: 'Corriente',
          numeroCuenta: '01340368603681076957',
          pagoMovilBanco: 'BANESCO',
          pagoMovilTelefono: '04141234567',
          binanceId: 'balanza@binance.com',
        },
      }],
    },
  });
  check('Copiar datos de pago (Contado) en Binance/USDT solo muestra Binance y omite BANESCO, PM y EN BS',
    txtCopiar.includes('🪙 Binance / USDT: balanza@binance.com') &&
      !txtCopiar.includes('BANESCO') &&
      !txtCopiar.includes('Pago móvil') &&
      !txtCopiar.includes('EN BS'),
    txtCopiar,
  );
}

console.log(`test-mensaje-modalidad-pago: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
