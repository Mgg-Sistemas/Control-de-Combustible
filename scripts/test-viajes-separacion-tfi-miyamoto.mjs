// Pruebas unitarias de separación TFI (Escombro) vs MIYAMOTO (Procesado) en
// Control de Pagos (Viajes y Peso), Reporte Consolidado, Rótulos y Listero (22-dic-2026).
// Ejecutar: node scripts/test-viajes-separacion-tfi-miyamoto.mjs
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
    if (spec.startsWith('.')) return loadTs(path.resolve(path.dirname(full), spec));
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
  });
  return mod.exports;
}

const PR = loadTs('src/lib/pagoViajesReporte.ts');
const PP = loadTs('src/lib/pagoPeso.ts');
const RC = loadTs('src/lib/reporteConsolidado.ts');
const TC = loadTs('src/lib/tiqueConfig.ts');
const UO = loadTs('src/lib/ubicacionesObra.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1) Caso real A74 Ferreconstrucciones en Control de Pagos (Por Viajes y Por Peso):
// Mismo camión y mismo frente (Coral Beach) con 2 viajes TFI (Escombro) y 3 viajes MIYAMOTO (Procesado)
{
  const makeLinea = (id, op, mat) => ({
    viaje: {
      id,
      machinery_id: 'cam-a74',
      machine_code: 'A74',
      company_id: 'emp-ferre',
      ubicacion_nombre: 'CDT Playa Escondida',
      frente_nombre: 'Coral Beach',
      proyecto_operacion: op,
      material_nombre: mat,
      registered_at: '2026-12-16T14:00:00Z',
      peso_neto_kg: 20000,
    },
    jornada: '2026-12-16',
    zona: 'este',
    kg: 20000,
    tarifa: null,
    monto: 100,
    motivoSinPago: null,
  });

  const lineas = [
    makeLinea('v1', 'tfi', 'Escombro'),
    makeLinea('v2', 'tfi', 'Escombro'),
    makeLinea('v3', 'miyamoto', 'Material Triturado'),
    makeLinea('v4', 'miyamoto', 'Material Triturado'),
    makeLinea('v5', 'miyamoto', 'Material Triturado'),
  ];

  const soloTfiViajes = PR.filtrarLineasPago(lineas, { ...PR.FILTRO_PAGO_TODO, operaciones: ['tfi'] });
  const soloMiyViajes = PR.filtrarLineasPago(lineas, { ...PR.FILTRO_PAGO_TODO, operaciones: ['miyamoto'] });
  check('PagoViajes separa TFI (2) vs Miyamoto (3) en el mismo camión A74 y mismo frente', soloTfiViajes.length === 2 && soloMiyViajes.length === 3);

  const soloEscPeso = PP.filtrarLineasPeso(lineas, { ...PP.FILTRO_PESO_TODO, materiales: ['Escombro'] });
  const soloMiyPeso = PP.filtrarLineasPeso(lineas, { ...PP.FILTRO_PESO_TODO, operaciones: ['miyamoto'] });
  check('PagoPeso separa Escombro (2) y Miyamoto (3) sin mezclar', soloEscPeso.length === 2 && soloMiyPeso.length === 3);

  const opsDisp = PP.operacionesDisponiblesPeso(lineas);
  check(
    'operacionesDisponiblesPeso muestra rótulos claros TFI (Escombro) y Miyamoto (Procesado)',
    opsDisp.some((o) => o.id === 'tfi' && o.name === 'TFI (Escombro)' && o.viajes === 2) &&
      opsDisp.some((o) => o.id === 'miyamoto' && o.name === 'Miyamoto (Procesado)' && o.viajes === 3),
    JSON.stringify(opsDisp),
  );
}

// 2) Reporte Consolidado: viaje Miyamoto SIN material NO debe colarse en Solo Escombros
{
  const viajeMiySinMat = { material_nombre: null, proyecto_operacion: 'miyamoto', formato_nombre: 'MIYAMOTO' };
  const viajeTfiSinMat = { material_nombre: null, proyecto_operacion: 'tfi', formato_nombre: 'Formato Principal' };
  const viajeHistorico = { material_nombre: null, proyecto_operacion: null, formato_nombre: 'Formato Principal' };

  check('Consolidado clasifica viaje Miyamoto sin material como triturado (Procesado)', RC.clasificarMaterialViaje(viajeMiySinMat) === 'triturado');
  check('Consolidado clasifica viaje TFI sin material como escombros', RC.clasificarMaterialViaje(viajeTfiSinMat) === 'escombros');
  check('Consolidado mantiene histórico sin material ni operación en escombros', RC.clasificarMaterialViaje(viajeHistorico) === 'escombros');

  check(
    'pasaFiltroAcarreoViaje filtra por soloOperacionesViaje',
    RC.pasaFiltroAcarreoViaje(viajeTfiSinMat, { tipoMaterial: 'ambos', soloOperacionesViaje: ['TFI (Escombro)'] }) &&
      !RC.pasaFiltroAcarreoViaje(viajeMiySinMat, { tipoMaterial: 'ambos', soloOperacionesViaje: ['TFI (Escombro)'] }),
  );
}

// 3) Rótulos visuales de Formato de Ticket (Formato Principal -> TFI (Escombro), MIYAMOTO -> MIYAMOTO (Procesado))
{
  check('etiquetaVisualFormatoTicket transforma Formato Principal y MIYAMOTO',
    TC.etiquetaVisualFormatoTicket('Formato Principal') === 'TFI (Escombro)' &&
      TC.etiquetaVisualFormatoTicket('MIYAMOTO') === 'MIYAMOTO (Procesado)' &&
      TC.etiquetaVisualFormatoTicket('Otro') === 'Otro',
  );
  check('etiquetaVisualFormatoConsolidado coincide exactamente',
    RC.etiquetaVisualFormatoConsolidado('Formato Principal') === 'TFI (Escombro)' &&
      RC.etiquetaVisualFormatoConsolidado('MIYAMOTO') === 'MIYAMOTO (Procesado)',
  );
}

// 4) Listero: auto-sincronización Operación -> Material/Sentido + validación obligatoria
{
  const mats = [
    { id: 'm-esc', nombre: 'Escombro' },
    { id: 'm-tri', nombre: 'Material Triturado' },
  ];
  const sugTfi = UO.sugerirMaterialYSentidoPorOperacion('tfi', mats);
  const sugMiy = UO.sugerirMaterialYSentidoPorOperacion('miyamoto', mats);
  check('TFI sugiere Escombro + entrada', sugTfi.materialId === 'm-esc' && sugTfi.sentido === 'entrada', JSON.stringify(sugTfi));
  check('Miyamoto sugiere Material Triturado + salida', sugMiy.materialId === 'm-tri' && sugMiy.sentido === 'salida', JSON.stringify(sugMiy));
  check('motivoMaterialInvalido exige material si hay catálogo', Boolean(UO.motivoMaterialInvalido(null, true, 'registrar')) && UO.motivoMaterialInvalido('m-esc', true, 'registrar') === null);
  check('motivoMaterialInvalido no bloquea si no hay catálogo de materiales', UO.motivoMaterialInvalido(null, false, 'registrar') === null);
}

console.log(`test-viajes-separacion-tfi-miyamoto: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
