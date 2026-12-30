// 🧪 Pruebas unitarias de «📄 Versión larga (completa)» y «⚡ Versión corta»
// en mensajes de WhatsApp y PDF de pago (28-dic-2026).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-mensaje-corta-'));

function transpile(rel) {
  const abs = path.join(ROOT, rel);
  let src = fs.readFileSync(abs, 'utf8')
    .replace(/import\s+\{[^}]*\}\s+from\s+['"]\.\/pdf['"];?/g, 'const pdfDocument = ({ title, subtitle, body }) => `<h1>${title}</h1><h2>${subtitle}</h2>${body}`;')
    .replace(/import\s+\{[^}]*\}\s+from\s+['"]\.\/planPago['"];?/g, 'const lineaParte = () => "Parte 1"; const bloquesBancoDelPlan = () => ({ transferencia: true, pagoMovil: true, binance: true }); const actualizarPlanABcv = (p) => ({ plan: p });')
    .replace(/from\s+['"]\.\/([^'"]+)['"]/g, "from './$1.mjs'");
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.ES2020,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const dest = path.join(TMP, path.basename(rel, '.ts') + '.mjs');
  fs.writeFileSync(dest, out, 'utf8');
  return dest;
}

transpile('src/lib/cuentasEmpresa.ts');
transpile('src/lib/islrRetencion.ts');
transpile('src/lib/cuentaPagoResuelto.ts');
const M = await import(pathToFileURL(transpile('src/lib/cuentaMensaje.ts')).href);

const OP = M.OPCIONES_MENSAJE_DEFECTO;

let okCount = 0;
let failCount = 0;
const ok = (name, cond) => {
  if (cond) {
    okCount++;
  } else {
    failCount++;
    console.error(`  ✗ ${name}`);
  }
};

console.log('\n⚡ Probando Versión larga (completa) vs. Versión corta en mensajes de pago:\n');

const ordenUnica = {
  solicitud: 'SP-2026-0814',
  orden: 'OC-2026-0360',
  prioridad: null,
  proveedor: 'CHUTO DIESEL',
  detalle: 'Palanca para el pitman Astra',
  nota: 'SOLICITUD DE PALANCA PARA EL PITMAN ASTRA (PLACA A50BA9M)',
  solicita: 'GREGORIO GOMEZ · TRANSPORTE',
  analista: 'NAZARET SALAZAR',
  autorizo: 'WENDY LOZADA',
  fechaAprobacion: '28/12/2026, 09:37 a. m.',
  condiciones: 'CONTADO · TRANSFERENCIA BANCARIA',
  totalUsd: 174,
  saldoUsd: 174,
  totalBs: 165164.28,
  tasaBs: 949.22,
  bsFijos: false,
  empresa: 'GOLDEN TOUCH 1127 C.A.',
  banco: {
    titular: 'CHUTO DIESEL GUAYANA',
    rifTitular: 'J-50209610-8',
    banco: 'Mercantil (0105)',
    numeroCuenta: '01050686781686159056',
  },
  desgloseProveedores: [
    {
      proveedor: 'CHUTO DIESEL',
      totalUsd: 174,
      totalBs: 165164.28,
      items: [{ name: 'PALANCA PITMAN ASTRA', qty: 1, unit: 'UND', uUsd: 174, lineUsd: 174 }],
    },
  ],
};

// 1. Versión corta exacta (1 proveedor)
const corta = M.construirMensajeCuentasCorto([ordenUnica], OP);
ok('Corta incluye encabezado ORDEN PARA PAGAR', corta.includes('💸 *ORDEN PARA PAGAR*'));
ok('Corta incluye Solicitud cuando difiere de orden', corta.includes('📄 *Solicitud:* SP-2026-0814'));
ok('Corta incluye ORDEN', corta.includes('🔹 *ORDEN:* OC-2026-0360'));
ok('Corta incluye Solicitado por', corta.includes('👤 *Solicitado por:* GREGORIO GOMEZ · TRANSPORTE'));
ok('Corta incluye Autorizado por', corta.includes('✅ *Autorizado por:* WENDY LOZADA'));
ok('Corta incluye Requerimiento', corta.includes('🟢 *Requerimiento:* Normal'));
ok('Corta incluye Nota', corta.includes('📌 *Nota:* SOLICITUD DE PALANCA'));
ok('Corta incluye Total en USD', corta.includes('💵 *Total:* $174,00'));
ok('Corta incluye Monto en Bs y tasa BCV', corta.includes('💱 *Monto en Bs:* Bs 165.164,28 (tasa BCV 949,22)'));
ok('Corta incluye Transferencia con titular, RIF, banco y cuenta',
  corta.includes('💳 Transferencia:') &&
  corta.includes('• Titular: CHUTO DIESEL GUAYANA') &&
  corta.includes('• CI/RIF: J-50209610-8') &&
  corta.includes('• Banco: Mercantil (0105)') &&
  corta.includes('• Cuenta: 01050686781686159056'));
ok('Corta incluye empresa al pie', corta.includes('🏢 *GOLDEN TOUCH 1127 C.A.*'));

// Omite campos largos
ok('Corta omite Detalle', !corta.includes('📝 *Detalle:*'));
ok('Corta omite Productos', !corta.includes('📦 *Productos'));
ok('Corta omite Analista/Compras', !corta.includes('🛒 *Compras'));
ok('Corta omite Fecha de aprobación', !corta.includes('📅 *Fecha de aprobación:*'));
ok('Corta omite Condiciones', !corta.includes('🤝 *Condiciones:*'));
ok('Corta omite Proveedor duplicado si ya sale Titular en banco', !corta.includes('🏭 *Proveedor:*'));

// 2. Versión larga sigue intacta
const larga = M.construirMensajeCuentas([ordenUnica], OP);
ok('Larga mantiene Detalle', larga.includes('📝 *Detalle:* Palanca para el pitman Astra'));
ok('Larga mantiene Productos', larga.includes('📦 *Productos (1):*'));
ok('Larga mantiene Analista/Compras', larga.includes('🛒 *Compras (Analista / Jefa):* NAZARET SALAZAR'));
ok('Larga mantiene Condiciones', larga.includes('🤝 *Condiciones:* CONTADO'));
ok('Larga es más extensa que corta', larga.length > corta.length);

// 3. Solicitud igual a orden → se omite para no repetir
const sinSolDup = M.construirMensajeCuentasCorto([{ ...ordenUnica, solicitud: 'OC-2026-0360' }], OP);
ok('Corta omite Solicitud si es igual a orden', !sinSolDup.includes('📄 *Solicitud:*'));

// 4. Sin datos bancarios → SÍ muestra Proveedor para que nunca falte a quién pagar
const sinBanco = M.construirMensajeCuentasCorto([{ ...ordenUnica, banco: null, desgloseProveedores: null }], OP);
ok('Corta muestra Proveedor cuando no hay datos bancarios', sinBanco.includes('🏭 *Proveedor:* CHUTO DIESEL'));

// 5. Opciones apagadas no dejan rastro
const apagado = M.construirMensajeCuentasCorto([ordenUnica], {
  ...OP, nota: false, personas: false, bs: false, banco: false, empresa: false,
});
ok('Corta respeta nota=false', !apagado.includes('Nota:'));
ok('Corta respeta personas=false', !apagado.includes('Solicitado por:') && !apagado.includes('Autorizado por:'));
ok('Corta respeta bs=false', !apagado.includes('Monto en Bs:'));
ok('Corta respeta banco=false', !apagado.includes('01050686781686159056'));
ok('Corta respeta empresa=false', !apagado.includes('GOLDEN TOUCH 1127 C.A.'));

// 6. Solo divisas (Binance) → no imprime Bs
const binanceCorta = M.construirMensajeCuentasCorto([{
  ...ordenUnica,
  condiciones: 'CONTADO · BINANCE / USDT',
  banco: { binanceId: '123456789' },
}], OP);
ok('Corta en solo divisas (Binance) omite Monto en Bs', !binanceCorta.includes('Monto en Bs:'));
ok('Corta en Binance incluye ID', binanceCorta.includes('123456789'));

// 7. Retención ISLR y pago parcial
const islrCorta = M.construirMensajeCuentasCorto([{
  ...ordenUnica,
  totalUsd: 116,
  saldoUsd: 50,
  islr: {
    activo: true,
    pct: 2,
    codigo: '004',
    baseImponibleUsd: 100,
    ivaUsd: 16,
    totalFacturaUsd: 116,
    retencionUsd: 2,
    netoTransferirUsd: 114,
    netoTransferirBs: 108211.08,
  },
}], OP);
ok('Corta incluye retención ISLR', islrCorta.includes('Menos Retención ISLR (2%)'));
ok('Corta incluye Neto a transferir', islrCorta.includes('Neto a transferir:* $114,00'));
ok('Corta incluye saldo parcial', islrCorta.includes('Falta por pagar:* $50,00'));

// 8. Multi-proveedor → resumen compacto sin lista de ítems
const multiCorta = M.construirMensajeCuentasCorto([{
  ...ordenUnica,
  orden: 'CD-0223',
  solicitud: 'REQ-0570',
  banco: null,
  desgloseProveedores: [
    {
      proveedor: 'PROV A',
      totalUsd: 100,
      totalBs: 94922,
      banco: { banco: 'Mercantil', numeroCuenta: '01050000000000000001' },
      items: [{ name: 'ITEM LARGO A', qty: 10, unit: 'UND', uUsd: 10, lineUsd: 100 }],
    },
    {
      proveedor: 'PROV B',
      totalUsd: 74,
      totalBs: 70242.28,
      banco: { banco: 'BDV', numeroCuenta: '01020000000000000002' },
      items: [{ name: 'ITEM LARGO B', qty: 2, unit: 'UND', uUsd: 37, lineUsd: 74 }],
    },
  ],
}], OP);
ok('Corta multi-proveedor muestra ambos proveedores y montos', multiCorta.includes('PROV A') && multiCorta.includes('$100,00') && multiCorta.includes('PROV B') && multiCorta.includes('$74,00'));
ok('Corta multi-proveedor omite lista larga de ítems', !multiCorta.includes('ITEM LARGO A') && !multiCorta.includes('ITEM LARGO B'));

// 9. Varias cuentas separadas por \n\n
const variasCorta = M.construirMensajeCuentasCorto([
  ordenUnica,
  { ...ordenUnica, orden: 'OC-2026-0361', solicitud: null },
], OP);
ok('Corta múltiple usa encabezado plural y separa con \\n\\n',
  variasCorta.includes('ÓRDENES PARA PAGAR (2)') && variasCorta.includes('\n\n*2.*'));

// 10. PDF corto vs largo
const htmlCorta = M.mensajeCuentasHtml([ordenUnica], OP, 'corta');
const htmlLarga = M.mensajeCuentasHtml([ordenUnica], OP, 'larga');
ok('PDF corto usa título ORDEN PARA PAGAR y omite tabla de productos',
  htmlCorta.includes('<h1>ORDEN PARA PAGAR</h1>') && !htmlCorta.includes('PALANCA PITMAN ASTRA'));
ok('PDF largo mantiene título SOLICITUD DE PAGO y tabla de productos',
  htmlLarga.includes('<h1>SOLICITUD DE PAGO</h1>') && htmlLarga.includes('PALANCA PITMAN ASTRA'));

// 11. Caso real CD-0250 convertido desde REQ-0545 (sin materiales, detalle, pagado por ni condiciones)
const cd0250Corta = M.construirMensajeCuentasCorto([{
  solicitud: 'REQ-0545',
  orden: 'CD-0250',
  prioridad: 'alta',
  proveedor: 'NASELF DISTRIBUIDORA',
  detalle: '3 UND FILTRO DE ACEITE DE MOTOR / CODIGO 1R-1808',
  nota: 'CONVERTIDO DESDE REQ-0545 · COMPRA PREVENTIVA PARA MAQUINAS NUEVAS',
  solicita: 'OSMAR ZAMBRANO · Frente PARA MAQUINARIA NUEVA (GOLDEN TOUCH) JUMBO 349D2 CODIGO 1718',
  pagadoPor: 'OSMAR ZAMBRANO',
  condiciones: 'CONTADO · TRANSFERENCIA BANCARIA · BINANCE / USDT',
  totalUsd: 635.68,
  saldoUsd: 635.68,
  empresa: 'GOLDEN TOUCH 1127 CA',
  banco: {
    titular: 'NASELF DISTRIBUIDORA',
    rifTitular: 'j-406407836',
    banco: 'banesco',
    tipoCuenta: 'Corriente',
    numeroCuenta: '01340437244373018902',
  },
  desgloseProveedores: [
    {
      proveedor: 'NASELF DISTRIBUIDORA',
      totalUsd: 635.68,
      items: [{ name: 'FILTRO DE ACEITE DE MOTOR / CODIGO 1R-1808', qty: 3, unit: 'UND', uUsd: 27, lineUsd: 81 }],
    },
  ],
}], OP);
ok('CD-0250 corta incluye ORDEN PARA PAGAR, Solicitud REQ-0545 y ORDEN CD-0250',
  cd0250Corta.includes('💸 *ORDEN PARA PAGAR*') &&
  cd0250Corta.includes('📄 *Solicitud:* REQ-0545') &&
  cd0250Corta.includes('🔹 *ORDEN:* CD-0250'));
ok('CD-0250 corta incluye Solicitado por, Nota, Transferencia y empresa',
  cd0250Corta.includes('👤 *Solicitado por:* OSMAR ZAMBRANO') &&
  cd0250Corta.includes('📌 *Nota:* CONVERTIDO DESDE REQ-0545') &&
  cd0250Corta.includes('💳 Transferencia:') &&
  cd0250Corta.includes('🏢 *GOLDEN TOUCH 1127 CA*'));
ok('CD-0250 corta omite Detalle, Productos, Pagado por y Condiciones',
  !cd0250Corta.includes('📝 *Detalle:*') &&
  !cd0250Corta.includes('📦 *Productos') &&
  !cd0250Corta.includes('Pagado por:') &&
  !cd0250Corta.includes('🤝 *Condiciones:*'));

// 12. Candados estáticos en MensajeCuentaModal y CompraContadoAccionesBlock
const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/MensajeCuentaModal.tsx'), 'utf8');
const contadoSrc = fs.readFileSync(path.join(ROOT, 'src/components/compras/CompraContadoAccionesBlock.tsx'), 'utf8');
ok('MensajeCuentaModal usa versionInicial ?? \'corta\' en useState',
  modalSrc.includes("useState<VersionMensajeFicha>(versionInicial ?? 'corta')"));
ok('MensajeCuentaModal reinicia a versionInicial ?? \'corta\' al abrir (visible)',
  modalSrc.includes("if (visible) setVersionFicha(versionInicial ?? 'corta');"));
const idxCorta = modalSrc.indexOf("['corta', '⚡ Versión corta']");
const idxLarga = modalSrc.indexOf("['larga', '📄 Versión larga (completa)']");
ok('MensajeCuentaModal ordena Versión corta antes de Versión larga',
  idxCorta > -1 && idxLarga > -1 && idxCorta < idxLarga);
ok('MensajeCuentaModal conserva modos tesoreria y decision',
  modalSrc.includes("['tesoreria',") && modalSrc.includes("['decision',"));
ok('CompraContadoAccionesBlock pasa solicitud: reqOrigen?.code || null en datosMensaje',
  contadoSrc.includes('solicitud: reqOrigen?.code || null,'));

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\nResultado: ${okCount} OK · ${failCount} FALLO(S)\n`);
if (failCount > 0) process.exit(1);
