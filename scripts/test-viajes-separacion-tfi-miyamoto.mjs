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
const HT = loadTs('src/lib/horometroTrabajo.ts');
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

// 5) PDF de Pago por Peso y Pago por Viajes: separación automática de TFI (Escombro) y Miyamoto (Procesado)
{
  const nombresEmpresa = new Map([['emp-ferre', 'FERRECONSTRUCCIONES 3-G, C.A']]);
  const fichas = new Map([['cam-a74', { marca: 'SINOTRUK', modelo: 'HOWO', placa: 'A74AB3P', serial: 'A74AB3P', encargado: '' }]]);
  const makeLinea = (id, op, mat) => ({
    viaje: {
      id,
      machinery_id: 'cam-a74',
      machine_code: 'CAMION VOLTEO TORONTO',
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
    tarifa: { precio: 2, unidad: 'ton' },
    precio: 40,
    unidad: 'viaje',
    toneladas: 20,
    monto: 40,
    motivoSinPago: null,
  });

  const mixtas = [
    makeLinea('v1', 'tfi', 'Escombro'),
    makeLinea('v2', 'tfi', 'Escombro'),
    makeLinea('v3', 'miyamoto', 'Material Triturado'),
    makeLinea('v4', 'miyamoto', 'Material Triturado'),
    makeLinea('v5', 'miyamoto', 'Material Triturado'),
  ];
  const soloTfi = mixtas.slice(0, 2);

  // Pago por Peso — mixto agrupado por empresa
  const htmlPesoMix = PP.cuerpoPagoPeso({
    lineas: mixtas,
    eje: 'empresa',
    filtro: PP.FILTRO_PESO_TODO,
    unidad: 'ton',
    nombresEmpresa,
    fichas,
    opciones: PP.OPCIONES_PESO_POR_DEFECTO,
  });
  check(
    'PagoPeso PDF (mixto, eje empresa) muestra Desglose por Operación (Escombro vs Procesado)',
    htmlPesoMix.includes('Desglose por Operación (Escombro vs Procesado)'),
  );
  check(
    'PagoPeso PDF (mixto, eje empresa) separa sub-bloques ▸ TFI (Escombro) y ▸ Miyamoto (Procesado) dentro de la empresa',
    htmlPesoMix.includes('▸ TFI (Escombro)') && htmlPesoMix.includes('▸ Miyamoto (Procesado)'),
  );

  // Pago por Peso — agrupado por operación
  const htmlPesoOp = PP.cuerpoPagoPeso({
    lineas: mixtas,
    eje: 'operacion',
    filtro: PP.FILTRO_PESO_TODO,
    unidad: 'ton',
    nombresEmpresa,
    fichas,
    opciones: PP.OPCIONES_PESO_POR_DEFECTO,
  });
  check(
    'PagoPeso PDF (eje operacion) agrupa directamente en TFI (Escombro) y Miyamoto (Procesado) sin tabla redundante',
    htmlPesoOp.includes('TFI (Escombro)') &&
      htmlPesoOp.includes('Miyamoto (Procesado)') &&
      !htmlPesoOp.includes('Desglose por Operación (Escombro vs Procesado)') &&
      !htmlPesoOp.includes('▸ TFI (Escombro)'),
  );

  // Pago por Peso — una sola operación (no duplica encabezados)
  const htmlPesoSolo = PP.cuerpoPagoPeso({
    lineas: soloTfi,
    eje: 'empresa',
    filtro: PP.FILTRO_PESO_TODO,
    unidad: 'ton',
    nombresEmpresa,
    fichas,
    opciones: PP.OPCIONES_PESO_POR_DEFECTO,
  });
  check(
    'PagoPeso PDF (solo TFI) omite Desglose por Operación y sub-encabezados redundantes',
    !htmlPesoSolo.includes('Desglose por Operación (Escombro vs Procesado)') &&
      !htmlPesoSolo.includes('▸ TFI (Escombro)'),
  );

  // Pago por Viajes — mixto agrupado por empresa
  const htmlViajesMix = PR.cuerpoPagoViajes({
    lineas: mixtas,
    eje: 'empresa',
    filtro: PR.FILTRO_PAGO_TODO,
    nombresEmpresa,
    fichas,
    opciones: PR.OPCIONES_PAGO_COMO_ANTES,
    etiquetaMotivo: () => '',
  });
  check(
    'PagoViajes PDF (mixto, eje empresa) muestra Desglose por Operación y sub-bloques TFI/Miyamoto',
    htmlViajesMix.includes('Desglose por Operación (Escombro vs Procesado)') &&
      htmlViajesMix.includes('▸ TFI (Escombro)') &&
      htmlViajesMix.includes('▸ Miyamoto (Procesado)'),
  );

  // Pago por Viajes — agrupado por operación
  const htmlViajesOp = PR.cuerpoPagoViajes({
    lineas: mixtas,
    eje: 'operacion',
    filtro: PR.FILTRO_PAGO_TODO,
    nombresEmpresa,
    fichas,
    opciones: PR.OPCIONES_PAGO_COMO_ANTES,
    etiquetaMotivo: () => '',
  });
  check(
    'PagoViajes PDF (eje operacion) agrupa en TFI (Escombro) y Miyamoto (Procesado) sin duplicar desglose',
    htmlViajesOp.includes('TFI (Escombro)') &&
      htmlViajesOp.includes('Miyamoto (Procesado)') &&
      !htmlViajesOp.includes('Desglose por Operación (Escombro vs Procesado)'),
  );

  // Pago por Viajes — una sola operación
  const htmlViajesSolo = PR.cuerpoPagoViajes({
    lineas: soloTfi,
    eje: 'empresa',
    filtro: PR.FILTRO_PAGO_TODO,
    nombresEmpresa,
    fichas,
    opciones: PR.OPCIONES_PAGO_COMO_ANTES,
    etiquetaMotivo: () => '',
  });
  check(
    'PagoViajes PDF (solo TFI) omite Desglose por Operación y sub-encabezados',
    !htmlViajesSolo.includes('Desglose por Operación (Escombro vs Procesado)') &&
      !htmlViajesSolo.includes('▸ TFI (Escombro)'),
  );
}

// 6) Resumen de toneladas (sin camiones) en Consolidado + Horómetro:
// Caso real Ferreconstrucciones (A74 + 98WGBI en quinta RABICOM = 470,60 T)
// NO debe arrastrar viajes de Miyamoto ni viajes de otros frentes.
{
  const maqMap = new Map([
    ['cam-a74', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A', placa: 'A74AB3P' }],
    ['cam-98w', { empresa: 'FERRECONSTRUCCIONES 3-G, C.A', placa: '98WGBI' }],
    ['cam-otra', { empresa: 'OTRA EMPRESA C.A', placa: 'ZZZ999' }],
  ]);
  const viajes = [
    // Escombros reales en quinta RABICOM (259,9 + 210,7 = 470,6 T)
    { machinery_id: 'cam-a74', peso_neto_kg: 259900, material_nombre: 'Escombro', proyecto_operacion: 'tfi', frente_nombre: 'quinta RABICOM', registered_at: '2026-12-18T15:00:00Z' },
    { machinery_id: 'cam-98w', peso_neto_kg: 210700, material_nombre: 'Escombro', proyecto_operacion: 'tfi', frente_nombre: 'quinta RABICOM', registered_at: '2026-12-19T15:00:00Z' },
    // 3 viajes de Miyamoto del mismo A74 (sin material o con "Procesado") — NO deben entrar en Escombros ni en quinta RABICOM
    { machinery_id: 'cam-a74', peso_neto_kg: 32000, material_nombre: null, proyecto_operacion: 'miyamoto', frente_nombre: 'quinta RABICOM', registered_at: '2026-12-18T17:00:00Z' },
    { machinery_id: 'cam-a74', peso_neto_kg: 32000, material_nombre: 'Procesado', proyecto_operacion: 'miyamoto', frente_nombre: 'Coral Beach', registered_at: '2026-12-18T18:00:00Z' },
    { machinery_id: 'cam-a74', peso_neto_kg: 32000, material_nombre: 'Piedra', proyecto_operacion: 'miyamoto', frente_nombre: 'quinta RABICOM', registered_at: '2026-12-19T16:00:00Z' },
    // 1 viaje de Escombro de A74 en OTRO frente (Coral Beach) — NO debe entrar si se filtró a quinta RABICOM
    { machinery_id: 'cam-a74', peso_neto_kg: 32640, material_nombre: 'Escombro', proyecto_operacion: 'tfi', frente_nombre: 'Coral Beach', registered_at: '2026-12-19T17:00:00Z' },
    // 1 viaje de otra empresa en quinta RABICOM — NO debe entrar si se filtró a Ferreconstrucciones
    { machinery_id: 'cam-otra', peso_neto_kg: 25000, material_nombre: 'Escombro', proyecto_operacion: 'tfi', frente_nombre: 'quinta RABICOM', registered_at: '2026-12-18T16:00:00Z' },
  ];

  const res = RC.resumenToneladasSinCamionesConsolidado(viajes, maqMap, {
    desde: '2026-12-18',
    hasta: '2026-12-19',
    tipoMaterial: 'escombros',
    soloEmpresas: ['FERRECONSTRUCCIONES 3-G, C.A'],
    soloFrentes: ['quinta RABICOM'],
  });
  check(
    'resumenToneladasSinCamionesConsolidado filtra frente + empresa + escombros y excluye Miyamoto y otros frentes (470,60 T)',
    res.totalToneladas === 470.6 && res.viajesPesados === 2 && res.porEmpresa.length === 1 && res.porMaterial.length === 1 && res.porMaterial[0].material === 'Escombros',
    JSON.stringify(res),
  );

  const resSoloOp = RC.resumenToneladasSinCamionesConsolidado(viajes, maqMap, {
    desde: '2026-12-18',
    hasta: '2026-12-19',
    tipoMaterial: 'ambos',
    soloEmpresas: ['FERRECONSTRUCCIONES 3-G, C.A'],
    soloFrentes: ['quinta RABICOM'],
    soloOperacionesViaje: ['TFI (Escombro)'],
  });
  check(
    'resumenToneladasSinCamionesConsolidado respeta soloOperacionesViaje incluso con material=ambos',
    resSoloOp.totalToneladas === 470.6 && resSoloOp.viajesPesados === 2,
    JSON.stringify(resSoloOp),
  );

  const resHoroEsc = HT.resumenToneladasHorometro(viajes, maqMap, {
    desde: '2026-12-18',
    hasta: '2026-12-19',
    cos: ['FERRECONSTRUCCIONES 3-G, C.A'],
    tipoMaterial: 'escombros',
  });
  check(
    'resumenToneladasHorometro excluye Miyamoto (null / Procesado / Piedra) cuando tipoMaterial=escombros',
    resHoroEsc.totalToneladas === 503.24 && resHoroEsc.viajesPesados === 3,
    JSON.stringify(resHoroEsc),
  );

  const resHoroTri = HT.resumenToneladasHorometro(viajes, maqMap, {
    desde: '2026-12-18',
    hasta: '2026-12-19',
    cos: ['FERRECONSTRUCCIONES 3-G, C.A'],
    tipoMaterial: 'triturado',
  });
  check(
    'resumenToneladasHorometro agrupa Miyamoto (null / Procesado / Piedra) en Material Triturado',
    resHoroTri.totalToneladas === 96 && resHoroTri.viajesPesados === 3 && resHoroTri.toneladasPorMaterial[0]?.material === 'Material Triturado',
    JSON.stringify(resHoroTri),
  );
}

console.log(`test-viajes-separacion-tfi-miyamoto: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
