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
    if (spec === './supabase' || spec.endsWith('/supabase')) {
      return { supabase: { from: (...args) => globalThis.__mockSupabase.from(...args) } };
    }
    if (spec === './tableCache' || spec.endsWith('/tableCache')) {
      return { invalidateTableCache: (t) => globalThis.__invalidatedTables?.push(t) };
    }
    if (spec.startsWith('.')) return loadTs(path.resolve(path.dirname(full), spec));
    throw new Error(`Unexpected external import in test: ${spec}`);
  };
  vm.runInNewContext(out, {
    module: mod,
    exports: mod.exports,
    require: localRequire,
    globalThis,
    Promise,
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

// 8) Regresión real de ejecutarDevolucionPorPagarARequerimiento (sin columna recibo_url + casos REQ-0452 y REQ-0497)
const EJEC = loadTs('src/lib/ejecutarDevolucionReq.ts');
const REAL_CUENTAS_COLS = new Set([
  'id', 'tipo', 'contraparte', 'supplier_id', 'company_id', 'order_id', 'concepto',
  'documento', 'monto', 'moneda', 'fecha_emision', 'fecha_vencimiento', 'estado',
  'nota', 'created_by', 'created_at', 'updated_at', 'settled_by', 'settled_at',
  'hose_service_id', 'inventory_requirement_id', 'client_id', 'sale_id', 'factura_url',
  'prioridad', 'presupuesto_files', 'alicuota_iva', 'aprobado_por', 'aprobado_por_nombre',
  'aprobado_at', 'plan_pago', 'servicio_id', 'machinery_id', 'vehicle_id',
  'equipos_desglose', 'comida_factura_id', 'code',
]);

function crearMockSupabase(estadoInicial, opts = {}) {
  const db = JSON.parse(JSON.stringify(estadoInicial));
  const invalidColErrors = [];
  const ordenesActualizadas = [];
  const cuentasActualizadas = [];
  const makeBuilder = (table) => {
    let op = 'select';
    let patch = null;
    let filters = [];
    let selectedCols = null;
    const exec = () => {
      if (table === 'cuentas' && op === 'select' && selectedCols) {
        const cols = selectedCols.split(',').map((c) => c.trim()).filter(Boolean);
        for (const c of cols) {
          if (c !== '*' && !REAL_CUENTAS_COLS.has(c)) {
            const msg = `column cuentas.${c} does not exist`;
            invalidColErrors.push(msg);
            return { data: null, error: { message: msg } };
          }
        }
      }
      const rows = (db[table] || []).filter((r) => filters.every((f) => f(r)));
      if (op === 'select') return { data: rows.map((r) => ({ ...r })), error: null };
      if (op === 'update') {
        if (table === 'cuentas' && opts.rlsBloqueaCuentas) return { data: [], error: null };
        rows.forEach((r) => {
          Object.assign(r, patch);
          if (table === 'cuentas') cuentasActualizadas.push(r.id);
          if (table === 'purchase_orders') ordenesActualizadas.push(r.id);
        });
        return { data: rows.map((r) => ({ id: r.id })), error: null };
      }
      return { data: [], error: null };
    };
    const b = {
      select(cols) { selectedCols = cols || '*'; return b; },
      update(p) { op = 'update'; patch = p; return b; },
      eq(k, v) { filters.push((r) => r[k] === v); return b; },
      neq(k, v) { filters.push((r) => r[k] !== v); return b; },
      in(k, arr) { filters.push((r) => arr.includes(r[k])); return b; },
      or(expr) {
        // Evaluación simple para documento.ilike.%REQ-%N%
        const m = String(expr || '').match(/%REQ-%(\d+)%/i);
        if (m) {
          const re = new RegExp(`REQ-0*${m[1]}\\b`, 'i');
          filters.push((r) => re.test(`${r.documento || ''} ${r.concepto || ''} ${r.nota || ''}`));
        }
        return b;
      },
      maybeSingle() { const res = exec(); return Promise.resolve({ data: res.data?.[0] ?? null, error: res.error }); },
      then(resolve, reject) { return Promise.resolve(exec()).then(resolve, reject); },
    };
    return b;
  };
  return {
    supabase: { from: (t) => makeBuilder(t) },
    db,
    invalidColErrors,
    cuentasActualizadas,
    ordenesActualizadas,
  };
}

// 8a) Caso REQ-0452: req ya 'pendiente', orden ya 'anulada', cuenta sigue 'pendiente' en Por Pagar
{
  globalThis.__invalidatedTables = [];
  const mock = crearMockSupabase({
    inventory_requirements: [{ id: 'req-452', code: 'REQ-0452', status: 'pendiente', items: [{ name: 'Item', qty: 1, est_price: 2305.6 }], supplier_id: 's1', observaciones: '' }],
    purchase_orders: [{ id: 'po-452', inventory_requirement_id: 'req-452', status: 'anulada' }],
    cuentas: [{ id: 'cta-452', tipo: 'por_pagar', estado: 'pendiente', inventory_requirement_id: 'req-452', order_id: 'po-452', nota: '', documento: '', concepto: 'REQ-0452' }],
    cuenta_abonos: [],
  });
  globalThis.__mockSupabase = mock.supabase;
  const res = await EJEC.ejecutarDevolucionPorPagarARequerimiento({
    req: mock.db.inventory_requirements[0],
    cuentaIdHint: 'cta-452',
    tienePermiso: true,
    motivo: 'Gabriela debe buscar mejores precios',
    desmarcarCotizacionElegida: true,
    limpiarPreciosYProveedor: true,
    actorNombre: 'Admin',
    actorId: 'u1',
    fechaIso: '2026-12-28T20:00:00Z',
  });
  check('REQ-0452: no consulta columnas inexistentes (sin recibo_url)', mock.invalidColErrors.length === 0, mock.invalidColErrors.join('; '));
  check('REQ-0452: devuelve ok=true, anula cuenta y no toca orden ya anulada', res.ok === true && res.cuentasAnuladas === 1 && mock.db.cuentas[0].estado === 'anulada' && mock.ordenesActualizadas.length === 0, JSON.stringify(res));
  check('REQ-0452: limpia proveedor y precios cuando se marca la opción', mock.db.inventory_requirements[0].supplier_id === null && mock.db.inventory_requirements[0].items[0].est_price === 0);
}

// 8b) Caso REQ-0497: req 'aprobado', orden 'aprobada', cuenta 'pendiente' en Por Pagar
{
  globalThis.__invalidatedTables = [];
  const mock = crearMockSupabase({
    inventory_requirements: [{ id: 'req-497', code: 'REQ-0497', status: 'aprobado', items: [{ name: 'Item', qty: 1, est_price: 121.8 }], supplier_id: 's1', observaciones: '' }],
    purchase_orders: [{ id: 'po-497', inventory_requirement_id: 'req-497', status: 'aprobada', code: 'OC-2026-0272' }],
    cuentas: [{ id: 'cta-497', tipo: 'por_pagar', estado: 'pendiente', inventory_requirement_id: 'req-497', order_id: 'po-497', nota: '', documento: '', concepto: 'REQ-0497' }],
    cuenta_abonos: [],
  });
  globalThis.__mockSupabase = mock.supabase;
  const res = await EJEC.ejecutarDevolucionPorPagarARequerimiento({
    req: mock.db.inventory_requirements[0],
    cuentaIdHint: 'cta-497',
    tienePermiso: true,
    motivo: 'Eliezer debe averiguar si se necesita todavía',
    desmarcarCotizacionElegida: true,
    limpiarPreciosYProveedor: false,
    actorNombre: 'Admin',
    actorId: 'u1',
    fechaIso: '2026-12-28T20:00:00Z',
  });
  check('REQ-0497: anula cuenta, anula OC-2026-0272 y vuelve req a pendiente', res.ok === true && mock.db.cuentas[0].estado === 'anulada' && mock.db.purchase_orders[0].status === 'anulada' && mock.db.inventory_requirements[0].status === 'pendiente', JSON.stringify(res));
  check('REQ-0497: invalida caché de inventory_requirements, cuentas y purchase_orders',
    globalThis.__invalidatedTables.includes('inventory_requirements') &&
    globalThis.__invalidatedTables.includes('cuentas') &&
    globalThis.__invalidatedTables.includes('purchase_orders'));
}

// 8c) Bloquea si la nota trae [RECIBO_PAGO:...] aunque no exista columna recibo_url
{
  const mock = crearMockSupabase({
    inventory_requirements: [{ id: 'req-rec', code: 'REQ-0999', status: 'aprobado', items: [], supplier_id: 's1', observaciones: '' }],
    purchase_orders: [{ id: 'po-rec', inventory_requirement_id: 'req-rec', status: 'aprobada' }],
    cuentas: [{ id: 'cta-rec', tipo: 'por_pagar', estado: 'pendiente', inventory_requirement_id: 'req-rec', nota: '[RECIBO_PAGO: Url: https://x/r.pdf | Tipo: pdf | Nombre: recibo.pdf | Fecha: 2026-12-28 | Ref: 123 | SubidoPor: Ana | SubidoAt: 2026-12-28T10:00:00Z]', documento: '', concepto: 'REQ-0999' }],
    cuenta_abonos: [],
  });
  globalThis.__mockSupabase = mock.supabase;
  const res = await EJEC.ejecutarDevolucionPorPagarARequerimiento({
    req: mock.db.inventory_requirements[0],
    tienePermiso: true,
    motivo: 'Intento con comprobante',
    desmarcarCotizacionElegida: false,
    limpiarPreciosYProveedor: false,
    actorNombre: 'Admin',
    actorId: 'u1',
    fechaIso: '2026-12-28T20:00:00Z',
  });
  check('Bloquea devolución si cuentas.nota trae comprobante [RECIBO_PAGO:...]', res.ok === false && /comprobante/i.test(res.error || ''), JSON.stringify(res));
}

// 8d) RLS silenciosa (0 filas actualizadas) se reporta como error visible
{
  const mock = crearMockSupabase({
    inventory_requirements: [{ id: 'req-rls', code: 'REQ-0888', status: 'aprobado', items: [], supplier_id: 's1', observaciones: '' }],
    purchase_orders: [],
    cuentas: [{ id: 'cta-rls', tipo: 'por_pagar', estado: 'pendiente', inventory_requirement_id: 'req-rls', nota: '', documento: '', concepto: 'REQ-0888' }],
    cuenta_abonos: [],
  }, { rlsBloqueaCuentas: true });
  globalThis.__mockSupabase = mock.supabase;
  const res = await EJEC.ejecutarDevolucionPorPagarARequerimiento({
    req: mock.db.inventory_requirements[0],
    tienePermiso: true,
    motivo: 'Prueba bloqueo RLS',
    desmarcarCotizacionElegida: false,
    limpiarPreciosYProveedor: false,
    actorNombre: 'SinPermiso',
    actorId: 'u2',
    fechaIso: '2026-12-28T20:00:00Z',
  });
  check('Si RLS devuelve 0 filas al anular cuenta, retorna error visible', res.ok === false && /permiso|sacar la cuenta/i.test(res.error || ''), JSON.stringify(res));
}

console.log(`test-requerimiento-devolucion: ${ok} ok, ${fail} fail`);
if (fail > 0) process.exit(1);
