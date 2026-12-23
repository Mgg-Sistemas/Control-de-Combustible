/*
 * PRUEBA — Leyendas / tooltips de «Reportes → 💰 Consolidado».
 * Verifica que todas las leyendas estén completas, claras y cableadas en
 * ReporteConsolidadoCard.tsx con soporte hover (PC) y toque (teléfono).
 *
 *   node scripts/test-ayudas-consolidado.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');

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

// 1) Cargar módulo puro src/lib/ayudasConsolidado.ts
const srcAyudas = fs.readFileSync(path.join(ROOT, 'src/lib/ayudasConsolidado.ts'), 'utf8');
const jsAyudas = ts.transpileModule(srcAyudas, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mod = { exports: {} };
new Function('exports', 'module', jsAyudas)(mod.exports, mod);
const { AYUDAS_CONSOLIDADO } = mod.exports;

const clavesEsperadas = [
  'material', 'operacion', 'formatoTicket', 'sentido', 'fuentes',
  'columnasPorGrupo', 'agrupar', 'soloEmpresas', 'incluirCamionesAcarreo',
  'resumen', 'cuadroEmpresas', 'cuadroResumenFrentes', 'soloResumenEjecutivo',
  'costoOperativoTon', 'participacionPorcentual', 'desgloseTurnosGrupo',
  'tablaDiaria', 'graficoDiario', 'seleccionAutomatica', 'rellenoAutomaticoDia',
  'incluirResumenToneladas', 'resumenToneladasMaterial',
  'unificarHorasSinIconos', 'placaSerial', 'nombresEmpresa', 'sinPagos',
];

const faltantes = clavesEsperadas.filter((k) => !AYUDAS_CONSOLIDADO[k] || AYUDAS_CONSOLIDADO[k].trim().length < 20);
ok('todas las claves esperadas existen y tienen leyenda clara (>=20 chars)', faltantes.length === 0, faltantes.join(', '));

const entries = Object.entries(AYUDAS_CONSOLIDADO);
ok('contiene al menos 30 leyendas completas', entries.length >= 30, `actual=${entries.length}`);

// 2) Verificar cableado en ReporteConsolidadoCard.tsx y HelpTooltip.tsx
const cardSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReporteConsolidadoCard.tsx'), 'utf8');
ok('ReporteConsolidadoCard importa WithHelpTip', cardSrc.includes("import { WithHelpTip } from './HelpTooltip'"));
ok('ReporteConsolidadoCard importa AYUDAS_CONSOLIDADO', cardSrc.includes("import { AYUDAS_CONSOLIDADO } from '../lib/ayudasConsolidado'"));
const usos = (cardSrc.match(/<WithHelpTip\s+texto=\{AYUDAS_CONSOLIDADO\./g) ?? []).length;
ok('ReporteConsolidadoCard envuelve los controles clave con WithHelpTip (>=25 usos)', usos >= 25, `usos=${usos}`);

const tipSrc = fs.readFileSync(path.join(ROOT, 'src/components/HelpTooltip.tsx'), 'utf8');
ok('HelpTooltip soporta hover en web (onMouseEnter / onMouseLeave)', tipSrc.includes('onMouseEnter') && tipSrc.includes('onMouseLeave'));
ok('HelpTooltip detiene propagación al tocar el ícono i (teléfono)', tipSrc.includes('stopPropagation'));

console.log(`\nResultado: ${okCount} ok · ${failCount} fail`);
if (failCount > 0) process.exit(1);
