/*
 * 🍽️ COMIDAS ↔ POR COBRAR (02-dic-2026).
 *
 * Blinda lo que ve el usuario cuando una factura de comida se espeja como
 * cuenta por cobrar:
 *   · la cuenta se reconoce por `comida_factura_id` y muestra su origen;
 *   · en Por Cobrar SOLO queda abonar/recibo/quitar abono — nada de editar,
 *     anular, marcar pagada ni subir factura/comprobante (la base lo bloquea);
 *   · en Comidas el botón dice «📤 Enviar a Por Cobrar» y avisa cuáles ya
 *     están allá.
 *
 * Sin este arreglo la lib no existe y las pruebas de pantalla fallan: la
 * persona vuelve a ver botones que la base rechaza con 42501.
 *
 *   node scripts/test-comida-por-cobrar.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// comidaPorCobrar.ts es PURA (sin imports) → se transpila y evalúa directo.
const srcLib = leer('src/lib/comidaPorCobrar.ts');
const js = ts.transpileModule(srcLib, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
}).outputText;
const mod = { exports: {} };
new Function('exports', 'module', js)(mod.exports, mod);
const { AVISO_CUENTA_COMIDA, esCuentaDeComida, etiquetaOrigenComida, puedeAccionCuenta } = mod.exports;

let pass = 0, fail = 0; const failures = [];
const ok = (name, cond, extra = '') => {
  if (cond) pass++; else { fail++; failures.push(name + (extra ? `  → ${extra}` : '')); }
};

console.log('COMIDAS ↔ POR COBRAR — reglas de la cuenta espejo\n');

// ── 1) Origen de la cuenta ───────────────────────────────────────────────────
ok('sin comida_factura_id NO es cuenta de comida', esCuentaDeComida({ comida_factura_id: null }) === false);
ok('undefined NO es cuenta de comida', esCuentaDeComida({}) === false);
ok('cuenta nula NO es cuenta de comida', esCuentaDeComida(null) === false);
ok('con comida_factura_id SÍ es cuenta de comida', esCuentaDeComida({ comida_factura_id: 'abc' }) === true);

ok('etiqueta con documento', etiquetaOrigenComida('COM-0001') === '🍽️ Comida · COM-0001', etiquetaOrigenComida('COM-0001'));
ok('etiqueta sin documento', etiquetaOrigenComida('') === '🍽️ Comida', etiquetaOrigenComida(''));
ok('etiqueta con espacios', etiquetaOrigenComida('  COM-0007  ') === '🍽️ Comida · COM-0007');
ok('el aviso dice de dónde se edita', /solo se registran abonos/i.test(AVISO_CUENTA_COMIDA) && /Distribución de comida/i.test(AVISO_CUENTA_COMIDA));

// ── 2) Acciones permitidas ───────────────────────────────────────────────────
const PROHIBIDAS = ['marcarPagada', 'editar', 'anular', 'volverPendiente', 'subirFactura', 'subirComprobante'];
for (const a of PROHIBIDAS) {
  ok(`comida: NO se muestra «${a}»`, puedeAccionCuenta(true, a) === false);
  ok(`normal: SÍ se muestra «${a}»`, puedeAccionCuenta(false, a) === true);
}
for (const a of ['registrarAbono', 'recibo', 'quitarAbono']) {
  ok(`comida: SÍ se muestra «${a}»`, puedeAccionCuenta(true, a) === true);
}

ok('la lib es pura (no importa supabase)', !/from\s+['"][^'"]*supabase/.test(srcLib));

// ── 3) CuentasScreen: esconde justo lo que la base bloquea ───────────────────
const cuentas = leer('src/screens/CuentasScreen.tsx');
ok('CuentasScreen importa las reglas', /from '\.\.\/lib\/comidaPorCobrar'/.test(cuentas));
ok('CuentasScreen marca la cuenta de comida', /esCuentaDeComida\(c\)/.test(cuentas));
ok('CuentasScreen muestra la etiqueta de origen', /etiquetaOrigenComida\(c\.documento\)/.test(cuentas));
ok('CuentasScreen muestra el aviso', /AVISO_CUENTA_COMIDA/.test(cuentas));
ok('CuentasScreen usa el contacto cuando la factura no tiene empresa', /esComida && c\.empresaId === ID_SIN_EMPRESA/.test(cuentas) && /📇 \$\{c\.contraparte\}/.test(cuentas));
for (const a of PROHIBIDAS.filter((x) => x !== 'volverPendiente')) {
  ok(`CuentasScreen condiciona «${a}»`, new RegExp(`puedeAccionCuenta\\(esComida, '${a}'\\)`).test(cuentas));
}
ok('CuentasScreen deja «registrarAbono» condicionado (y permitido)',
  /puedeAccionCuenta\(esComida, 'registrarAbono'\)/.test(cuentas));
ok('CuentasScreen NO deja «Volver a pendiente» en comida', /!esComida \? \(\s*<TouchableOpacity onPress=\{\(\) => reabrir\(c\)\}/.test(cuentas));

// ── 4) Comidas: «Enviar a Por Cobrar» + aviso de espejo ─────────────────────
const resumen = leer('src/components/CobroComidasResumen.tsx');
ok('el botón dice «Enviar a Por Cobrar»', /📤 Enviar a Por Cobrar/.test(resumen));
ok('ya no dice «🧾 Facturar» en el botón', !/🧾 Facturar/.test(resumen));
ok('el modal confirma «enviar a Por Cobrar»', /Sí, enviar a Por Cobrar/.test(resumen));
ok('el aviso dice que se refleja en Comidas', /Ya está en Por Cobrar/.test(resumen));
ok('el resumen lee el espejo de cuentas', /cargarFacturasEnPorCobrar/.test(resumen) && /'cuentas'/.test(resumen));

const panel = leer('src/components/FacturasComidaPanel.tsx');
ok('el panel de facturas avisa «En Por Cobrar»', /🍽️ En Por Cobrar/.test(panel));
ok('el panel lee el espejo de cuentas', /cargarFacturasEnPorCobrar/.test(panel) && /'cuentas'/.test(panel));

// ── 5) Lectura tolerante del puente ─────────────────────────────────────────
const db = leer('src/lib/comidaFacturasDb.ts');
ok('cargarFacturasEnPorCobrar existe', /export async function cargarFacturasEnPorCobrar/.test(db));
ok('lee solo las cuentas con factura de comida', /\.not\('comida_factura_id', 'is', null\)/.test(db));
ok('si no hay permiso/columna devuelve vacío sin romper', /if \(error \|\| !data\) return new Set\(\)/.test(db));

const tipos = leer('src/types/database.ts');
ok('Cuenta declara comida_factura_id', /comida_factura_id\?: string \| null/.test(tipos));
ok('CuentaAbono declara comida_pago_id', /comida_pago_id\?: string \| null/.test(tipos));

// ── 6) El comprobante viaja en los dos sentidos ─────────────────────────────
// comidaFacturas.ts también es PURA (sin imports) → se transpila y evalúa.
const srcFacturas = leer('src/lib/comidaFacturas.ts');
const jsFacturas = ts.transpileModule(srcFacturas, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
}).outputText;
const modFacturas = { exports: {} };
new Function('exports', 'module', jsFacturas)(modFacturas.exports, modFacturas);
const {
  comprobanteDePago, notaPagoVisible, urlComprobanteSegura, urlSoporteAbonoSegura,
} = modFacturas.exports;

const URL_PAGO = 'https://abcd.supabase.co/storage/v1/object/public/machinery/comida-pagos/pago.jpg';
const URL_ABONO = 'https://abcd.supabase.co/storage/v1/object/public/machinery/abonos_comprobantes/abono.jpg';
const tagAbono = (u) => `[COMPROBANTE_ABONO: Url: ${u} | Tipo: image | Nombre: Soporte abono]`;

ok('URL de Comidas se acepta como comprobante', urlComprobanteSegura(URL_PAGO) === URL_PAGO);
ok('Comidas NO acepta el soporte de Por Cobrar como comprobante propio', urlComprobanteSegura(URL_ABONO) === null);
ok('el soporte de Por Cobrar sí se acepta como soporte de abono', urlSoporteAbonoSegura(URL_ABONO) === URL_ABONO);
ok('el soporte también acepta la carpeta de Comidas', urlSoporteAbonoSegura(URL_PAGO) === URL_PAGO);
ok('soporte rechaza javascript:', urlSoporteAbonoSegura('javascript:alert(1)') === null);
ok('soporte rechaza otro dominio', urlSoporteAbonoSegura('https://evil.example.com/storage/v1/object/public/machinery/abonos_comprobantes/x.jpg') === null);

ok('pago de Comidas: usa su columna comprobante_url',
  comprobanteDePago({ comprobante_url: URL_PAGO, nota: null }) === URL_PAGO);
ok('pago espejo de Por Cobrar: saca el enlace del tag en la nota',
  comprobanteDePago({ comprobante_url: null, nota: `nota humana\n${tagAbono(URL_ABONO)}` }) === URL_ABONO);
ok('pago sin comprobante no inventa uno',
  comprobanteDePago({ comprobante_url: null, nota: 'solo una nota' }) === null);
ok('tag con javascript: se ignora',
  comprobanteDePago({ comprobante_url: null, nota: tagAbono('javascript:alert(1)') }) === null);

ok('la nota visible quita el tag interno',
  notaPagoVisible({ nota: `nota humana\n${tagAbono(URL_ABONO)}` }) === 'nota humana');
ok('la nota visible queda vacía si solo había tag',
  notaPagoVisible({ nota: tagAbono(URL_ABONO) }) === null);

ok('el panel de facturas usa el comprobante puenteado',
  /comprobanteDePago\(p\)/.test(panel) && /notaPagoVisible\(p\)/.test(panel));
ok('el PDF de la factura usa el comprobante puenteado',
  /comprobanteDePago\(p\)/.test(leer('src/lib/comidaFacturaHtml.ts')));

// ── Resumen ──────────────────────────────────────────────────────────────────
console.log(`\n${pass} pasaron, ${fail} fallaron`);
if (fail) {
  console.log('\nFallaron:');
  failures.forEach((f) => console.log(` ❌ ${f}`));
  process.exit(1);
}
console.log('✅ Comidas ↔ Por Cobrar en orden.');
