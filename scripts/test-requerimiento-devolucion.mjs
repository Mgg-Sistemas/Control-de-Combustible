// Pruebas unitarias de «↩️ Devolver de Por Pagar a Requerimiento» (19-dic-2026).
// Ejecutar: node scripts/test-requerimiento-devolucion.mjs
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
    if (spec === 'react-native') return { Platform: { OS: 'web' } };
    if (spec.startsWith('expo-')) return {};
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
    encodeURIComponent,
    decodeURIComponent,
  });
  return mod.exports;
}

const DEV = loadTs('src/lib/requerimientoDevolucion.ts');
const PERMS = loadTs('src/lib/permissions.ts');
const COT = loadTs('src/lib/cotizaciones.ts');
const CXP = loadTs('src/lib/cuentasPago.ts');
const HIST = loadTs('src/lib/comprasHistorico.ts');

let ok = 0;
let fail = 0;
function check(name, cond, detail = '') {
  if (cond) ok++;
  else {
    fail++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1) Permiso nace cerrado por defecto y es solo por persona
check(
  'Permiso compras_devolver_requerimiento existe en MODULES, SOLO_POR_PERSONA y nace cerrado',
  PERMS.MODULES.some((m) => m.key === DEV.MODULO_DEVOLVER_REQ) &&
    PERMS.MODULOS_SOLO_POR_PERSONA.includes(DEV.MODULO_DEVOLVER_REQ) &&
    PERMS.defaultLevel(DEV.MODULO_DEVOLVER_REQ) === 'none',
);

// 2) Candados de seguridad
check('Bloquea sin permiso', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: false, reqStatus: 'aprobado' }).ok);
check('Bloquea si ya está recibido', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'recibido' }).ok);
check('Bloquea si orden ya fue recibida', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'aprobado', ordenRecibida: true }).ok);
check('Bloquea si cuenta ya pagada', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'aprobado', cuentaEstado: 'pagada' }).ok);
check('Bloquea si cuenta tiene abonos', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'aprobado', cuentaEstado: 'pendiente', abonosCount: 1 }).ok);
check('Bloquea si tiene comprobante de pago', !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'aprobado', cuentaEstado: 'pendiente', tieneComprobantePago: true }).ok);
check('Permite si tiene permiso, está en Por Pagar (aprobado) y cuenta pendiente sin pagos', DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'aprobado', cuentaEstado: 'pendiente', abonosCount: 0, tieneComprobantePago: false, ordenRecibida: false }).ok);

// 3) Motivo obligatorio
check('Rechaza motivo vacío o muy corto', !DEV.validarMotivoDevolucionReq('   ').ok && !DEV.validarMotivoDevolucionReq('no').ok);
check('Acepta motivo válido', DEV.validarMotivoDevolucionReq('Chely solicitó cotizar todo Caterpillar').ok);

// 4) Limpieza de marcas CXP + desmarcar cotización ELEGIDA + historial auditable
{
  let obs = 'Nota inicial';
  obs = CXP.inyectarAprobacionCxpEnNota(obs, { estado: 'pendiente', aprobadoPor: null, aprobadoPorId: null, fecha: '2026-12-19T12:00:00Z' });
  obs = HIST.inyectarEnvioCxpEnTexto(obs, { enviadoPor: 'Diana', enviadoPorId: 'u1', fecha: '2026-12-19T12:00:00Z', origen: 'requerimiento' });
  obs = COT.empaquetarCotizacionesEnTexto(obs, [
    {
      id: 'cot1',
      supplier_name: 'NASELF DISTRIBUIDORA',
      price: 254.6,
      currency: 'USD',
      price_usd_equiv: 254.6,
      is_selected: true,
      file_name: 'FILTROS_NASELF.PDF',
      file_url: 'https://example.com/naself.pdf',
      created_at: '2026-12-19T12:00:00Z',
    },
  ]);

  const limpia = DEV.prepararObservacionesDevolucionReq(obs, {
    motivo: 'Recotizar todo Caterpillar',
    actorNombre: 'Diana de la Rans',
    actorId: 'u-diana',
    reqId: 'req-558',
    reqCode: 'REQ-0558',
    fechaIso: '2026-12-19T15:30:00Z',
    desmarcarCotizacionElegida: true,
    limpiarPreciosYProveedor: false,
  });

  const cotsDespues = COT.extraerCotizacionesDeTexto(limpia);
  const eventos = HIST.extraerEventosHistorial(limpia);

  check('Elimina marca [APROBADO_CXP]', CXP.extraerAprobacionCxp(limpia) === null);
  check('Elimina marca [ENVIADO_CXP]', !/\[ENVIADO_CXP:/i.test(limpia || ''));
  check(
    'Desmarca ELEGIDA conservando el PDF de la cotización',
    cotsDespues.length === 1 && cotsDespues[0].is_selected === false && cotsDespues[0].file_name === 'FILTROS_NASELF.PDF',
    JSON.stringify(cotsDespues),
  );
  check(
    'Registra evento reabierto_pendiente en historial con motivo',
    eventos.some((e) => e.tipo === 'reabierto_pendiente' && String(e.detalle || '').includes('Recotizar todo Caterpillar')),
    JSON.stringify(eventos),
  );
}

// 5) Limpieza opcional de ítems
{
  const items = [{ name: 'Filtro', qty: 2, unit: 'UND', est_price: 50, supplier_id: 's1', supplier_name: 'NASELF' }];
  const conservados = DEV.limpiarItemsAlDevolverReq(items, false);
  const limpiados = DEV.limpiarItemsAlDevolverReq(items, true);
  check('Si limpiarPreciosYProveedor=false conserva precio y proveedor', conservados[0].est_price === 50 && conservados[0].supplier_id === 's1');
  check('Si limpiarPreciosYProveedor=true limpia precio y proveedor', limpiados[0].est_price === 0 && limpiados[0].supplier_id === null && limpiados[0].supplier_name === null);
}

// 6) Rescate si el requerimiento ya estaba en 'pendiente' pero la cuenta en Por Pagar siguió viva
check(
  'Permite devolver si reqStatus=pendiente pero la cuenta vinculada sigue pendiente en Por Pagar',
  DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'pendiente', cuentaEstado: 'pendiente', abonosCount: 0 }).ok,
);
check(
  'Sigue bloqueando reqStatus=pendiente si no hay cuenta viva en Por Pagar',
  !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'pendiente', cuentaEstado: null }).ok,
);
check(
  'Sigue bloqueando si está rechazado o enviado_contado',
  !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'rechazado', cuentaEstado: 'pendiente' }).ok &&
    !DEV.validarDevolucionPorPagarARequerimiento({ tienePermiso: true, reqStatus: 'enviado_contado', cuentaEstado: 'pendiente' }).ok,
);

// 7) Cruce robusto de cuentas vinculadas (evita dejar cuentas vivas en Por Pagar)
{
  const req = { id: 'req-574', code: 'REQ-0574' };
  const ordenesIds = ['po-1'];
  check(
    'Coincide por inventory_requirement_id',
    DEV.coincideCuentaConRequerimiento({ id: 'c1', tipo: 'por_pagar', inventory_requirement_id: 'req-574' }, req, ordenesIds),
  );
  check(
    'Coincide por order_id de orden asociada',
    DEV.coincideCuentaConRequerimiento({ id: 'c2', tipo: 'por_pagar', order_id: 'po-1' }, req, ordenesIds),
  );
  check(
    'Coincide por código canónico REQ-574 en concepto/nota aunque falte inventory_requirement_id',
    DEV.coincideCuentaConRequerimiento({ id: 'c3', tipo: 'por_pagar', concepto: 'REQUERIMIENTO REQ-0574 - TINTAS' }, req, ordenesIds) &&
      DEV.coincideCuentaConRequerimiento({ id: 'c4', tipo: 'por_pagar', nota: 'Origen REQ-574 aprobado' }, req, ordenesIds),
  );
  check(
    'Coincide por cuentaIdHint cuando viene desde tarjeta de Por Pagar',
    DEV.coincideCuentaConRequerimiento({ id: 'c5', tipo: 'por_pagar' }, req, ordenesIds, 'c5'),
  );
  check(
    'No confunde REQ-057 con REQ-0574 ni cuentas por_cobrar',
    !DEV.coincideCuentaConRequerimiento({ id: 'c6', tipo: 'por_pagar', concepto: 'REQ-057 otro pedido' }, req, ordenesIds) &&
      !DEV.coincideCuentaConRequerimiento({ id: 'c7', tipo: 'por_cobrar', inventory_requirement_id: 'req-574' }, req, ordenesIds),
  );
  check('numeroReqDeCodigo extrae entero sin ceros', DEV.numeroReqDeCodigo('REQ-0574') === '574');
}

console.log(`test-requerimiento-devolucion: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
