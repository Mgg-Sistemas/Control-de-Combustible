// 📦 Lógica de Flujo de Estatus y Asignación de Proveedores para Requerimientos de Compra
// Implementa:
// 1) Asignación individual de proveedores por renglón (compras consolidadas multi-proveedor).
// 2) Flujo dinámico de estados:
//    - "esperando proveedor" si falta proveedor en la orden/ítems.
//    - "esperando pago" si ya tiene cotización y proveedor para montos <= $1,000 USD.
//    - "esperando aprobación del gerente general" si supera los $1,000 USD (filtro de seguridad).
import type { Cuenta, InventoryRequirement, PurchaseOrder, RequirementLine, Supplier } from '../types/database';

export interface SincronizacionCuentaPorPagar {
  /** ¿Existe al menos una cuenta por pagar activa (no anulada) vinculada al requerimiento? */
  tieneCuentaActiva: boolean;
  /** Estado real en Por Pagar: true = pagada, false = pendiente por pagar. */
  estaPagadaEnCxp: boolean;
  /** true si existen cuentas vinculadas pero todas están anuladas. */
  cuentaAnulada?: boolean;
  /** Cuenta principal vinculada (prefiere activa pendiente, luego pagada). */
  cuentaPrincipalId?: string | null;
  /** Aprobación gerencial leída desde la nota de la cuenta en Por Pagar (`[APROBADO_CXP: ...]`). */
  aprobacionCxp?: { estado: 'aprobado' | 'pendiente'; aprobadoPor?: string | null } | null;
}

function normalizarCodigoReqSync(code?: string | null): string | null {
  if (!code) return null;
  const m = String(code).trim().match(/^REQ-0*(\d+)$/i);
  return m ? `REQ-${parseInt(m[1], 10)}` : String(code).trim().toUpperCase();
}

/**
 * Cruza en memoria todos los requerimientos contra las cuentas de `💸 Por Pagar`
 * (por `inventory_requirement_id`, `order_id` o código `REQ-####` en documento/concepto/nota)
 * para que `📝 Requerimiento` y `📥 Solicitudes` reflejen siempre en tiempo real el estado
 * verdadero de `Por Pagar` (evitando desincronizaciones como REQ-0385).
 */
export function indexarSincronizacionCxpPorRequerimiento(
  reqs: readonly Partial<InventoryRequirement>[] | null | undefined,
  cuentas: readonly Partial<Cuenta>[] | null | undefined,
  orders?: readonly Partial<PurchaseOrder>[] | null,
): Map<string, SincronizacionCuentaPorPagar> {
  const resultado = new Map<string, SincronizacionCuentaPorPagar>();
  if (!Array.isArray(reqs) || !reqs.length || !Array.isArray(cuentas) || !cuentas.length) {
    return resultado;
  }

  const reqPorId = new Map<string, Partial<InventoryRequirement>>();
  const reqIdPorCodigo = new Map<string, string>();
  for (const r of reqs) {
    if (!r?.id) continue;
    reqPorId.set(r.id, r);
    const codNorm = normalizarCodigoReqSync(r.code);
    if (codNorm && !reqIdPorCodigo.has(codNorm)) {
      reqIdPorCodigo.set(codNorm, r.id);
    }
  }

  const reqIdPorOrderId = new Map<string, string>();
  for (const o of orders ?? []) {
    if (o?.id && o.inventory_requirement_id && reqPorId.has(o.inventory_requirement_id)) {
      reqIdPorOrderId.set(o.id, o.inventory_requirement_id);
    }
  }

  const cuentasPorReq = new Map<string, Partial<Cuenta>[]>();
  for (const c of cuentas) {
    if (!c || (c.tipo && c.tipo !== 'por_pagar')) continue;
    let targetReqId: string | null = null;
    if (c.inventory_requirement_id && reqPorId.has(c.inventory_requirement_id)) {
      targetReqId = c.inventory_requirement_id;
    } else if (c.order_id && reqPorId.has(c.order_id)) {
      targetReqId = c.order_id;
    } else if (c.order_id && reqIdPorOrderId.has(c.order_id)) {
      targetReqId = reqIdPorOrderId.get(c.order_id) ?? null;
    } else {
      const hay = `${c.documento || ''} ${c.concepto || ''} ${c.nota || ''}`;
      const m = hay.match(/\b(REQ-\d+)\b/i);
      if (m) {
        const codNorm = normalizarCodigoReqSync(m[1]);
        if (codNorm && reqIdPorCodigo.has(codNorm)) {
          targetReqId = reqIdPorCodigo.get(codNorm) ?? null;
        }
      }
    }
    if (!targetReqId) continue;
    const arr = cuentasPorReq.get(targetReqId) ?? [];
    arr.push(c);
    cuentasPorReq.set(targetReqId, arr);
  }

  for (const [reqId, lista] of cuentasPorReq.entries()) {
    const activas = lista.filter((c) => c.estado !== 'anulada');
    if (activas.length === 0) {
      resultado.set(reqId, {
        tieneCuentaActiva: false,
        estaPagadaEnCxp: false,
        cuentaAnulada: true,
        cuentaPrincipalId: lista[0]?.id ?? null,
        aprobacionCxp: null,
      });
      continue;
    }
    const pendientePrincipal = activas.find((c) => c.estado !== 'pagada');
    const cuentaPrincipal = pendientePrincipal ?? activas[0];
    const estaPagadaEnCxp = activas.every((c) => c.estado === 'pagada');
    let aprobacionCxp: { estado: 'aprobado' | 'pendiente'; aprobadoPor?: string | null } | null = null;
    for (const c of activas) {
      const ap = extraerAprobacionCxpReq(c.nota);
      if (ap?.estado === 'aprobado') {
        aprobacionCxp = ap;
        break;
      }
      if (ap && !aprobacionCxp) aprobacionCxp = ap;
    }
    resultado.set(reqId, {
      tieneCuentaActiva: true,
      estaPagadaEnCxp,
      cuentaAnulada: false,
      cuentaPrincipalId: cuentaPrincipal?.id ?? null,
      aprobacionCxp,
    });
  }

  return resultado;
}

export function tieneReciboPagoReq(r?: Partial<InventoryRequirement> | null): boolean {
  if (!r) return false;
  const obs = r.observaciones || '';
  return /\[RECIBO PAGO:\s*Url:\s*[^|\]]+/i.test(obs) || /\[RECIBO PAGO:[^\]]*Ref:\s*[^|\]]+/i.test(obs);
}

function extraerAprobacionCxpReq(obs?: string | null): { estado: 'aprobado' | 'pendiente'; aprobadoPor?: string | null } | null {
  if (!obs) return null;
  const match = String(obs).match(/\[APROBADO_CXP:\s*Estado:\s*([^|]*)(?:\|\s*Por:\s*([^|]*))?/i);
  if (!match) return null;
  return {
    estado: match[1].trim().toLowerCase() === 'aprobado' ? 'aprobado' : 'pendiente',
    aprobadoPor: match[2]?.trim() || null,
  };
}

export const LIMITE_MONTO_GERENTE_GENERAL_USD = 1000;

export interface ReglaAprobacionMonto {
  montoLimiteUSD: number;
  exigirEnTodos?: boolean; // true = todos los requerimientos deben ser aprobados primero por el usuario designado
  empresaId: string | null; // null = Todas las empresas
  empresaNombre?: string | null;
  aprobadoresIds: string[]; // Lista de IDs de usuarios autorizados (profiles.id)
  aprobadoresNombres: string[]; // Lista de nombres de personas/cargos autorizados
  activo?: boolean;
}

export const REGLA_APROBACION_DEFAULT: ReglaAprobacionMonto = {
  montoLimiteUSD: 0,
  exigirEnTodos: true,
  empresaId: null,
  empresaNombre: 'Todas las empresas',
  aprobadoresIds: [],
  aprobadoresNombres: ['Gerente General'],
  activo: true,
};

const STORAGE_KEY_REGLA_APROBACION = 'compras_regla_aprobacion_monto_v1';

let memoriaReglaAprobacion: ReglaAprobacionMonto = { ...REGLA_APROBACION_DEFAULT };

function normClean(s?: string | null): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// 🔒 30-oct-2026: quién configura al aprobador y quién aprueba ya NO se decide aquí
// comparando nombres, usuarios, cédulas o correos (se podía suplantar y dejaba datos
// personales en el código público). Lo decide la base por la cuenta conectada:
// ver src/lib/permisosAprobacion.ts (es_admin_config_aprobacion / es_aprobador_cxp).

/**
 * Evalúa si el usuario actual está designado para aprobar requerimientos según la configuración activa.
 */
export function puedeUsuarioAprobarRequerimiento(params: {
  userId?: string | null;
  fullName?: string | null;
  username?: string | null;
  cedula?: string | null;
  email?: string | null;
  role?: string | null;
  appRoleName?: string | null;
  config?: ReglaAprobacionMonto | null;
}): boolean {
  const cfg = params.config || obtenerConfigAprobacionMonto();
  // Solo orientativo para la pantalla: la base es la que decide (es_aprobador_cxp).
  if (params.role === 'admin') return true;
  if (cfg.activo === false) return false;

  const uid = String(params.userId ?? '').trim();
  const ar = normClean(params.appRoleName);
  const ids = Array.isArray(cfg.aprobadoresIds) ? cfg.aprobadoresIds.filter(Boolean) : [];

  // 1. Si hay usuarios designados, solo ellos (por su cuenta, nunca por el nombre)
  if (ids.length > 0) {
    return Boolean(uid && ids.includes(uid));
  }

  // 2. Sin usuarios designados: el rol de gerencia (asignado en la base, no un nombre).
  return ar.includes('geren');
}

export const ID_SIN_EMPRESA_REQ = '__sin_empresa__';

export interface EmpresaFiltroItem {
  id: string;
  name: string;
  count: number;
}

/**
 * Resuelve la empresa asociada a una Solicitud o Requerimiento (company_id o empresa_pagadora_id).
 */
export function resolverEmpresaRequerimiento(
  r: Partial<InventoryRequirement>,
  companies: Array<{ id: string; name: string }> = []
): { id: string; name: string } {
  if (r.company_id) {
    const found = companies.find((c) => c.id === r.company_id);
    if (found) return { id: found.id, name: found.name };
    return { id: r.company_id, name: 'Empresa asignada' };
  }
  if (r.empresa_pagadora_id) {
    const found = companies.find((c) => c.id === r.empresa_pagadora_id);
    if (found) return { id: found.id, name: found.name };
    if (r.empresa_pagadora_nombre) {
      return { id: r.empresa_pagadora_id, name: r.empresa_pagadora_nombre };
    }
  }
  if (r.empresa_pagadora_nombre && r.empresa_pagadora_nombre.trim()) {
    const clean = normClean(r.empresa_pagadora_nombre);
    const byName = companies.find((c) => normClean(c.name) === clean);
    if (byName) return { id: byName.id, name: byName.name };
    return { id: `nombre:${clean}`, name: r.empresa_pagadora_nombre.trim() };
  }
  return { id: ID_SIN_EMPRESA_REQ, name: 'Sin empresa' };
}

/**
 * Verifica si una Solicitud o Requerimiento pasa el filtro multi-empresa.
 * Si el conjunto está vacío, pasan todas.
 */
export function pasaFiltroEmpresasReq(
  r: Partial<InventoryRequirement>,
  empresaSel: Set<string> | string[],
  companies: Array<{ id: string; name: string }> = []
): boolean {
  if (!empresaSel) return true;
  const set = Array.isArray(empresaSel) ? new Set(empresaSel) : empresaSel;
  if (set.size === 0) return true;
  const info = resolverEmpresaRequerimiento(r, companies);
  if (set.has(info.id)) return true;
  if (r.company_id && set.has(r.company_id)) return true;
  if (r.empresa_pagadora_id && set.has(r.empresa_pagadora_id)) return true;
  return false;
}

/**
 * Calcula la lista de empresas con sus conteos para el filtro multi-empresa en Solicitudes y Requerimientos.
 */
export function calcularConteoEmpresasReq(
  reqs: Array<Partial<InventoryRequirement>>,
  companies: Array<{ id: string; name: string }> = []
): EmpresaFiltroItem[] {
  const map = new Map<string, EmpresaFiltroItem>();
  (companies || []).forEach((c) => {
    if (c && c.id && c.name) {
      map.set(c.id, { id: c.id, name: c.name, count: 0 });
    }
  });

  (reqs || []).forEach((r) => {
    const info = resolverEmpresaRequerimiento(r, companies);
    const prev = map.get(info.id) || { id: info.id, name: info.name, count: 0 };
    prev.count += 1;
    map.set(info.id, prev);
  });

  return Array.from(map.values())
    .filter((item) => item.id !== ID_SIN_EMPRESA_REQ || item.count > 0)
    .sort((a, b) => {
      if (a.id === ID_SIN_EMPRESA_REQ) return 1;
      if (b.id === ID_SIN_EMPRESA_REQ) return -1;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, 'es');
    });
}

export function obtenerConfigAprobacionMonto(): ReglaAprobacionMonto {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY_REGLA_APROBACION);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.montoLimiteUSD === 'number' && parsed.montoLimiteUSD >= 0) {
          memoriaReglaAprobacion = {
            ...REGLA_APROBACION_DEFAULT,
            ...parsed,
            exigirEnTodos:
              typeof parsed.exigirEnTodos === 'boolean'
                ? parsed.exigirEnTodos
                : parsed.montoLimiteUSD === 0,
          };
          return memoriaReglaAprobacion;
        }
      }
    }
  } catch (e) {
    // Silencioso, usa memoria
  }
  return memoriaReglaAprobacion;
}

export function guardarConfigAprobacionMonto(regla: ReglaAprobacionMonto): void {
  memoriaReglaAprobacion = { ...regla };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY_REGLA_APROBACION, JSON.stringify(regla));
    }
  } catch (e) {
    // Silencioso
  }
}

// ── Separación estricta de Fases: 📥 Solicitud → 📝 Requerimiento → 💸 Por Pagar ──
export const MARCADOR_ORIGEN_SOLICITUD = '[ORIGEN:SOLICITUD]';
export const MARCADOR_CONVERTIDO_EN_REQ = '[CONVERTIDO_EN_REQ]';

/**
 * Identifica si un registro de `inventory_requirements` nació como una Solicitud
 * (creada desde "Pedir Material / Repuesto" en campo/taller) y pertenece a la bandeja `📥 Solicitudes`.
 * Los requerimientos creados directamente en `📝 Requerimiento` (botón ➕ Nuevo) devuelven `false`.
 */
export function esSolicitudDeCompra(r: Partial<InventoryRequirement>): boolean {
  if (!r) return false;
  const title = normClean(r.title);
  const obs = normClean(r.observaciones);
  const note = normClean(r.note);
  const decNote = normClean(r.decision_note);
  const rawObs = String(r.observaciones ?? '');
  const rawNote = String(r.note ?? '');
  const rawDec = String(r.decision_note ?? '');

  if (
    rawObs.includes(MARCADOR_ORIGEN_SOLICITUD) ||
    rawObs.includes(MARCADOR_CONVERTIDO_EN_REQ) ||
    rawNote.includes(MARCADOR_ORIGEN_SOLICITUD) ||
    rawDec.includes(MARCADOR_CONVERTIDO_EN_REQ)
  ) {
    return true;
  }

  if (
    title.includes('pedido tecnico') ||
    obs.includes('portal tecnico') ||
    note.includes('solicitud tecnica con') ||
    decNote.includes('solicitud convertida') ||
    decNote.includes('cotizacion cargada en solicitudes')
  ) {
    return true;
  }

  if (normClean(r.area) === 'taller / mantenimiento' && Boolean(r.solicitante_nombre)) {
    return true;
  }

  return false;
}

/**
 * Determina si una Solicitud ya fue CONVERTIDA explícitamente en un Requerimiento
 * mediante el botón "🔄 Convertir a Requerimiento" en la pestaña `📥 Solicitudes`.
 * Mientras devuelva `false`, es únicamente una Solicitud y NO debe aparecer en `📝 Requerimiento`.
 */
export function estaSolicitudConvertidaEnRequerimiento(r: Partial<InventoryRequirement>): boolean {
  if (!r) return false;
  const rawObs = String(r.observaciones ?? '');
  const rawNote = String(r.note ?? '');
  const rawDec = String(r.decision_note ?? '');
  const decClean = normClean(r.decision_note);

  // 1. Marcador explícito de conversión a Requerimiento
  if (
    rawObs.includes(MARCADOR_CONVERTIDO_EN_REQ) ||
    rawNote.includes(MARCADOR_CONVERTIDO_EN_REQ) ||
    rawDec.includes(MARCADOR_CONVERTIDO_EN_REQ) ||
    decClean.includes('solicitud convertida') ||
    decClean.includes('cotizacion cargada en solicitudes')
  ) {
    return true;
  }

  // 2. Registros históricos que ya avanzaron a fases posteriores del requerimiento
  const st = String(r.status ?? '');
  if (st === 'aprobado' || st === 'esperando_recepcion' || st === 'recibido' || st === 'pagado') {
    return true;
  }

  // 3. Solicitudes históricas a las que ya se les asignó proveedor y precio en Compras
  const items = Array.isArray(r.items) ? r.items : [];
  const tieneProveedor = Boolean(r.supplier_id) || items.some((it) => Boolean(it?.supplier_id));
  const tienePrecio = items.some((it) => Number(it?.est_price) > 0);
  if (tieneProveedor && tienePrecio) {
    return true;
  }

  return false;
}

/**
 * Define qué registros pueden aparecer en la pestaña `📝 Requerimiento`:
 * - Requerimientos creados directamente en `📝 Requerimiento` (`!esSolicitudDeCompra(r)`): SIEMPRE visibles.
 * - Solicitudes de compra (`esSolicitudDeCompra(r)`): SOLO visibles cuando ya fueron convertidas en Requerimiento (`estaSolicitudConvertidaEnRequerimiento(r)`).
 */
export function esRequerimientoVisibleEnBandejaRequerimientos(r: Partial<InventoryRequirement>): boolean {
  if (!r) return false;
  if (!esSolicitudDeCompra(r)) return true;
  return estaSolicitudConvertidaEnRequerimiento(r);
}

/**
 * Asegura que las observaciones lleven el marcador de origen de Solicitud.
 */
export function marcarObservacionesComoSolicitud(observaciones?: string | null): string {
  const base = String(observaciones ?? '').trim();
  if (base.includes(MARCADOR_ORIGEN_SOLICITUD)) return base;
  return base ? `${MARCADOR_ORIGEN_SOLICITUD} ${base}` : MARCADOR_ORIGEN_SOLICITUD;
}

/**
 * Marca las observaciones de una Solicitud como convertida en Requerimiento oficial.
 */
export function marcarObservacionesComoConvertidaEnReq(observaciones?: string | null): string {
  let base = marcarObservacionesComoSolicitud(observaciones);
  if (!base.includes(MARCADOR_CONVERTIDO_EN_REQ)) {
    base = `${MARCADOR_CONVERTIDO_EN_REQ} ${base}`.trim();
  }
  return base;
}

/**
 * Al editar una Solicitud o un Requerimiento proveniente de Solicitud, preserva
 * los marcadores internos (`[ORIGEN:SOLICITUD]`, `[CONVERTIDO_EN_REQ]`) aunque el usuario edite el texto.
 */
export function preservarMarcadoresSolicitudEnObservaciones(
  observacionesOriginal?: string | null,
  nuevasObservaciones?: string | null
): string | null {
  const orig = String(observacionesOriginal ?? '');
  let res = String(nuevasObservaciones ?? '').trim();
  const teniaConvertido = orig.includes(MARCADOR_CONVERTIDO_EN_REQ);
  const teniaOrigen = orig.includes(MARCADOR_ORIGEN_SOLICITUD) || teniaConvertido;

  if (teniaOrigen && !res.includes(MARCADOR_ORIGEN_SOLICITUD)) {
    res = res ? `${MARCADOR_ORIGEN_SOLICITUD} ${res}` : MARCADOR_ORIGEN_SOLICITUD;
  }
  if (teniaConvertido && !res.includes(MARCADOR_CONVERTIDO_EN_REQ)) {
    res = res ? `${MARCADOR_CONVERTIDO_EN_REQ} ${res}` : MARCADOR_CONVERTIDO_EN_REQ;
  }
  const mEnv = orig.match(/\[ENVIADO_CXP:[^\]]*\]/i);
  if (mEnv && !/\[ENVIADO_CXP:[^\]]*\]/i.test(res)) {
    res = res ? `${res}\n${mEnv[0]}` : mEnv[0];
  }
  const mHist = orig.match(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/i);
  if (mHist && !/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/i.test(res)) {
    res = res ? `${res}\n${mHist[0]}` : mHist[0];
  }
  for (const tagRe of [
    /\[TIEMPO_ENTREGA:[^\]]*\]/i,
    /\[DESTINO_DETALLE:[^\]]*\]/i,
    /\[COMPRAS_RESPONSABLE:[^\]]*\]/i,
    /\[ISLR:[^\]]*\]/i,
  ]) {
    const mTag = orig.match(tagRe);
    if (mTag && !tagRe.test(res)) {
      res = res ? `${res}\n${mTag[0]}` : mTag[0];
    }
  }
  return res || null;
}

// 🧷 31-oct-2026: marcas de la casa en `observaciones`. Las de bloque van entre
//    corchetes dobles ([[FORMATOS_ADJUNTOS:…:FIN_FORMATOS]], [[HISTORIAL_COMPRA:…]]…) y
//    las sueltas son [ETIQUETA] o [ETIQUETA: valor] en MAYÚSCULA ([CONDICIONES_PAGO: …],
//    [IVA_CUENTA: 16], [APROBADO_CXP: …]…). El editor de Solicitudes reescribía el texto
//    con el destino y se comía las que preservarMarcadoresSolicitudEnObservaciones no
//    conocía (formatos adjuntos, condiciones de pago, IVA, aprobación de CxP).
const REGEX_MARCA_BLOQUE = /\[\[[A-Z_]+:[\s\S]*?:FIN_[A-Z_]+\]\]/g;
// Admite espacios y acentos: [FACTURA PROVEEDOR: …], [RECIBO PAGO: …], [RECEPCIÓN ALMACÉN: …].
const REGEX_MARCA_SUELTA = /\[[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_ ]+(?::[^\[\]]*)?\]/g;

/** Todas las marcas de la casa que trae un texto de observaciones, en su orden. */
export function extraerTodasLasMarcas(texto?: string | null): string[] {
  const t = String(texto ?? '');
  const bloques = t.match(REGEX_MARCA_BLOQUE) || [];
  const sueltas = t.replace(REGEX_MARCA_BLOQUE, '').match(REGEX_MARCA_SUELTA) || [];
  return [...sueltas, ...bloques];
}

/** El texto que escribió la persona, sin ninguna marca de la casa. */
export function quitarTodasLasMarcasDeTexto(texto?: string | null): string {
  return String(texto ?? '')
    .replace(REGEX_MARCA_BLOQUE, '')
    .replace(REGEX_MARCA_SUELTA, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Como preservarMarcadoresSolicitudEnObservaciones, pero conserva TODAS las marcas del
 * original que el texto nuevo no traiga (31-oct-2026). Las de origen/convertido van
 * delante, igual que antes; el resto se agrega al final.
 */
export function preservarTodasLasMarcasEnObservaciones(
  observacionesOriginal?: string | null,
  nuevasObservaciones?: string | null
): string | null {
  let res = preservarMarcadoresSolicitudEnObservaciones(observacionesOriginal, nuevasObservaciones) || '';
  const faltan = extraerTodasLasMarcas(observacionesOriginal).filter((m) => !res.includes(m));
  if (faltan.length > 0) res = [res, ...faltan].filter(Boolean).join('\n');
  return res.trim() || null;
}

/**
 * Limpia los marcadores internos de Solicitud para mostrar texto limpio en pantalla o PDF.
 */
export function limpiarMarcadoresSolicitudDeTexto(texto?: string | null): string {
  return String(texto ?? '')
    .replace(/\[ORIGEN:SOLICITUD\]/g, '')
    .replace(/\[CONVERTIDO_EN_REQ\]/g, '')
    .replace(/\[ENVIADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[TIEMPO_ENTREGA:[^\]]*\]/gi, '')
    .replace(/\[DESTINO_DETALLE:[^\]]*\]/gi, '')
    .replace(/\[COMPRAS_RESPONSABLE:[^\]]*\]/gi, '')
    .replace(/\[ISLR:[^\]]*\]/gi, '')
    .replace(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi, '')
    .trim();
}

export type CodigoEstadoDinamico =
  | 'esperando_proveedor'
  | 'esperando_cotizacion'
  | 'esperando_aprobacion_gg'
  | 'esperando_pago'
  | 'aprobado'
  | 'esperando_recepcion'
  | 'recibido'
  | 'despachado'
  | 'entrega_directa'
  | 'rechazado'
  | 'aclaratoria_solicitada'
  | 'enviado_contado';

export interface EntregaDirectaArchivo {
  url: string;
  tipo: 'image' | 'pdf';
  nombre?: string | null;
}

export interface EntregaDirectaData {
  receptor: string;
  maquinaria?: string | null;
  entregadoPor?: string | null;
  fecha?: string | null;
  nota?: string | null;
  soporteUrl?: string | null;
  soporteArchivos?: EntregaDirectaArchivo[];
}

/**
 * Indica si un requerimiento fue entregado/consumido directamente en campo u obra sin ingresar al stock del almacén.
 */
export function esEntregaDirecta(r?: Partial<InventoryRequirement> | null): boolean {
  if (!r) return false;
  return /\[ENTREGA_DIRECTA:/i.test(String(r.observaciones || ''));
}

/**
 * Indica si el requerimiento ya fue trasladado a «⚡ Compras de Contado / Urgentes».
 * Se archiva de la lista activa pero se conserva (sin DELETE) para trazabilidad.
 * Cubre el estado nuevo `enviado_contado` y los históricos que quedaron en
 * `rechazado` con el marcador `[CONVERTIDO_A_CONTADO_ID:...]`.
 */
export function esRequerimientoEnviadoAContado(r?: Partial<InventoryRequirement> | null): boolean {
  if (!r) return false;
  if ((r.status as string) === 'enviado_contado') return true;
  return /\[CONVERTIDO_A_CONTADO_ID:/i.test(String(r.observaciones || ''));
}

/**
 * Extrae los metadatos de entrega directa desde el campo observaciones.
 */
export function extraerEntregaDirecta(r?: Partial<InventoryRequirement> | null): EntregaDirectaData | null {
  const obs = String(r?.observaciones || '');
  const m = obs.match(/\[ENTREGA_DIRECTA:\s*([^\]]+)\]/i);
  if (!m) return null;
  const cuerpo = m[1];
  const getCampo = (clave: string): string | null => {
    const rx = new RegExp(`(?:^|\\|)\\s*${clave}\\s*:\\s*([^|]+)`, 'i');
    const match = cuerpo.match(rx);
    return match ? match[1].trim() || null : null;
  };
  const soporteUrl = getCampo('SoporteUrl');
  const rawArch = getCampo('SoporteArchivos');
  let soporteArchivos: EntregaDirectaArchivo[] = [];
  if (rawArch) {
    try {
      const parsed = JSON.parse(decodeURIComponent(rawArch));
      if (Array.isArray(parsed)) {
        soporteArchivos = parsed
          .filter((a: any) => a && typeof a.url === 'string' && a.url.trim())
          .map((a: any) => ({
            url: String(a.url).trim(),
            tipo: a.tipo === 'pdf' || /\.pdf($|\?|#)/i.test(String(a.url)) ? ('pdf' as const) : ('image' as const),
            nombre: a.nombre ? String(a.nombre).trim() : null,
          }));
      }
    } catch {
      // respaldo a SoporteUrl individual
    }
  }
  if (soporteArchivos.length === 0 && soporteUrl) {
    const esPdf = /\.pdf($|\?|#)/i.test(soporteUrl);
    soporteArchivos = [{ url: soporteUrl, tipo: esPdf ? 'pdf' : 'image', nombre: esPdf ? 'Soporte de entrega.pdf' : 'Foto de entrega' }];
  }
  return {
    receptor: getCampo('Receptor') || 'Campo / Solicitante',
    maquinaria: getCampo('Maquinaria'),
    entregadoPor: getCampo('EntregadoPor'),
    fecha: getCampo('Fecha'),
    nota: getCampo('Nota'),
    soporteUrl: soporteUrl || soporteArchivos[0]?.url || null,
    soporteArchivos,
  };
}

/**
 * Inyecta o actualiza el marcador [ENTREGA_DIRECTA: ...] en observaciones preservando las demás marcas.
 */
export function inyectarEntregaDirectaEnObservaciones(
  observaciones: string | null | undefined,
  data: EntregaDirectaData
): string {
  const limpiar = (v?: string | null) =>
    String(v || '')
      .replace(/[\[\]|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const archivosValidos = Array.isArray(data.soporteArchivos)
    ? data.soporteArchivos
        .filter((a) => a && a.url && String(a.url).trim())
        .map((a) => ({
          url: String(a.url).trim(),
          tipo: a.tipo === 'pdf' ? ('pdf' as const) : ('image' as const),
          nombre: a.nombre ? String(a.nombre).trim() : null,
        }))
    : [];
  const urlPrimaria = data.soporteUrl || archivosValidos[0]?.url || null;
  let encArchivos = '';
  if (archivosValidos.length > 0) {
    try {
      encArchivos = encodeURIComponent(JSON.stringify(archivosValidos));
    } catch {
      encArchivos = '';
    }
  }

  const partes = [
    `Receptor: ${limpiar(data.receptor) || 'Campo'}`,
    data.maquinaria ? `Maquinaria: ${limpiar(data.maquinaria)}` : '',
    data.entregadoPor ? `EntregadoPor: ${limpiar(data.entregadoPor)}` : '',
    data.fecha ? `Fecha: ${limpiar(data.fecha)}` : '',
    data.nota ? `Nota: ${limpiar(data.nota)}` : '',
    urlPrimaria ? `SoporteUrl: ${limpiar(urlPrimaria)}` : '',
    encArchivos ? `SoporteArchivos: ${encArchivos}` : '',
  ].filter(Boolean);

  const tag = `[ENTREGA_DIRECTA: ${partes.join(' | ')}]`;
  const sinTagPrevio = String(observaciones || '')
    .replace(/\[ENTREGA_DIRECTA:[^\]]*\]/gi, '')
    .trim();

  return sinTagPrevio ? `${sinTagPrevio}\n${tag}` : tag;
}

/**
 * Indica si un requerimiento ya fue marcado como retirado / despachado físicamente del almacén.
 */
export function esRequerimientoDespachado(r?: Partial<InventoryRequirement> | null): boolean {
  if (!r) return false;
  if (r.despacho_estado === 'retirado') return true;
  const obs = String(r.observaciones || '');
  return /\[DESPACHO ALMACEN:\s*Estado:\s*retirado\b/i.test(obs);
}

/**
 * Determina si el usuario con permiso de escritura en Compras puede abrir «✏️ Editar»
 * sobre un requerimiento. Se permite en TODOS los estados (incluso con factura cargada,
 * comprobante de pago, enviado a Por Pagar, entrega directa consumida o recibido) para
 * poder corregir ítems, cantidades, descripciones, proveedor o motivo sin borrar ni rehacer.
 */
export function puedeEditarRequerimientoCompra(
  r: Partial<InventoryRequirement> | null | undefined,
  canWrite: boolean
): boolean {
  return Boolean(r && canWrite);
}

/**
 * Preserva en `observaciones` todas las etiquetas de expediente que NO se editan en el
 * formulario principal de «✏️ Editar requerimiento» (factura fiscal, comprobante/recibo,
 * entrega directa en campo, despacho/recepción de almacén, aprobación CxP, envío CxP,
 * proveedor sugerido, cotizaciones, origen de solicitud e historial), sin revivir marcas
 * controladas explícitamente por el formulario (`[CONDICIONES_PAGO]`, `[COMPRAS_RESPONSABLE]`,
 * `[IVA_CUENTA]`, `[[FORMATOS_ADJUNTOS]]`).
 */
export function preservarMarcasExpedienteAlEditarReq(
  observacionesOriginal?: string | null,
  observacionesCompuesta?: string | null
): string {
  const orig = String(observacionesOriginal ?? '');
  let res = String(observacionesCompuesta ?? '').trim();

  // Si la entrega directa existía en el original y no quedó en el texto compuesto, re-inyectarla intacta
  const edOrig = extraerEntregaDirecta({ observaciones: orig });
  if (edOrig && !esEntregaDirecta({ observaciones: res })) {
    res = inyectarEntregaDirectaEnObservaciones(res, edOrig);
  }

  // Preservar cualquier otra marca interna del expediente que no sea controlada por el formulario
  const esControladaPorFormulario = (marca: string): boolean =>
    /^\[CONDICIONES_PAGO\b/i.test(marca) ||
    /^\[COMPRAS_RESPONSABLE\b/i.test(marca) ||
    /^\[IVA_CUENTA\b/i.test(marca) ||
    /^\[\[FORMATOS_ADJUNTOS:/i.test(marca);

  const yaTieneMismaClave = (texto: string, marca: string): boolean => {
    if (texto.includes(marca)) return true;
    const mBloque = marca.match(/^\[\[([A-Z_]+):/i);
    if (mBloque) {
      return new RegExp(`\\[\\[${mBloque[1]}:`, 'i').test(texto);
    }
    const mClave = marca.match(/^\[([A-ZÁÉÍÓÚÑ0-9_ ]+?)(?::|\])/i);
    if (mClave) {
      const claveEsc = mClave[1].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\[${claveEsc}(?:\\s*:|\\])`, 'i').test(texto);
    }
    return false;
  };

  for (const marca of extraerTodasLasMarcas(orig)) {
    if (esControladaPorFormulario(marca)) continue;
    if (!yaTieneMismaClave(res, marca)) {
      res = res ? `${res}\n${marca}` : marca;
    }
  }

  return res.trim();
}

/**
 * Si el usuario NO cambió manualmente el campo Título al editar un requerimiento, pero SÍ
 * modificó los ítems (quitó, agregó o renombró renglones), actualiza automáticamente los
 * títulos autogenerados («Pedido técnico: A, B, C para DESTINO» o «A (10 UND), B (1 UND)»)
 * para que no sigan mencionando ítems eliminados ni en Requerimientos ni en Por Pagar.
 * Si el usuario escribió un título propio o lo modificó a mano, respeta exactamente lo escrito.
 */
export function sincronizarTituloRequerimientoEditado(params: {
  tituloFormulario?: string | null;
  tituloAnterior?: string | null;
  itemsAntes?: readonly RequirementLine[] | null;
  itemsDespues?: readonly RequirementLine[] | null;
}): string | null {
  const formTrim = String(params.tituloFormulario ?? '').trim();
  const antTrim = String(params.tituloAnterior ?? '').trim();
  const antes = Array.isArray(params.itemsAntes) ? params.itemsAntes : [];
  const despues = Array.isArray(params.itemsDespues) ? params.itemsDespues : [];

  // Si el usuario editó manualmente el título en el formulario, manda lo que escribió
  if (formTrim !== antTrim) {
    return formTrim || null;
  }
  if (!antTrim || despues.length === 0) {
    return formTrim || null;
  }

  const firmaItems = (arr: readonly RequirementLine[]) =>
    arr.map((it) => `${String(it.name || '').trim().toUpperCase()}|${Number(it.qty) || 0}|${String(it.unit || 'UND').trim().toUpperCase()}`).join(';;');
  if (firmaItems(antes) === firmaItems(despues)) {
    return formTrim || null;
  }

  // Caso 1: «Pedido técnico: ITEM1, ITEM2 para DESTINO» (generado desde Pedir Material)
  const mPedido = antTrim.match(/^(Pedido\s+t[eé]cnico:\s*)(.+)$/i);
  if (mPedido) {
    const prefijo = mPedido[1];
    const resto = mPedido[2].trim();
    const esTodoMayus = antTrim === antTrim.toUpperCase();
    let sufijoPara = '';
    const idxLastPara = resto.toLowerCase().lastIndexOf(' para ');
    if (idxLastPara > 0) {
      const candidatoCola = resto.slice(idxLastPara); // ej. " para CDT PLAYA ESCONDIDA"
      const colaNorm = candidatoCola.trim().toLowerCase();
      // Verificar que ese "para X" final no sea parte del nombre de ningún ítem (ej. "MESAS PARA EXTERIORES")
      const esParteDeItem = [...antes, ...despues].some((it) =>
        String(it.name || '').trim().toLowerCase().endsWith(colaNorm)
      );
      if (!esParteDeItem) {
        sufijoPara = candidatoCola;
      }
    }
    const listaNombres = despues.map((it) => String(it.name || '').trim()).filter(Boolean).join(', ');
    if (!listaNombres) return formTrim || null;
    const reconstruido = `${prefijo}${listaNombres}${sufijoPara}`.trim();
    return esTodoMayus ? reconstruido.toUpperCase() : reconstruido;
  }

  // Caso 2: Lista «ITEM1 (10 UND), ITEM2 (1 UND)» (generada al modificar ítems desde Por Pagar)
  const resumenAntes = antes
    .map((it) => `${String(it.name || '').trim()} (${Number(it.qty) || 0} ${String(it.unit || 'und').trim()})`)
    .join(', ');
  if (resumenAntes && antTrim.toLowerCase() === resumenAntes.toLowerCase()) {
    return despues
      .map((it) => `${String(it.name || '').trim()} (${Number(it.qty) || 0} ${String(it.unit || 'UND').trim()})`)
      .join(', ');
  }

  return formTrim || null;
}

/**
 * Construye el `concepto` sincronizado para la Cuenta por Pagar (`public.cuentas`) vinculada
 * a un requerimiento cuando se editan sus ítems o título, conservando el prefijo del flujo
 * («Compra aprobada:», «Entrega directa en campo:», «Compra recibida en almacén:»).
 */
export function sincronizarConceptoCuentaConRequerimiento(params: {
  conceptoActual?: string | null;
  reqCode?: string | null;
  tituloEfectivo?: string | null;
  items?: readonly RequirementLine[] | null;
}): string {
  const actual = String(params.conceptoActual ?? '').trim();
  const items = Array.isArray(params.items) ? params.items : [];
  const resumenItems = items
    .map((it) => `${String(it.name || '').trim()} (${Number(it.qty) || 0} ${String(it.unit || 'UND').trim()})`)
    .filter(Boolean)
    .join(', ');
  const base = String(params.tituloEfectivo ?? '').trim() || resumenItems || String(params.reqCode ?? '').trim() || 'Requerimiento';

  const mPrefijo = actual.match(/^(Entrega directa en campo|Compra recibida en almac[eé]n|Compra aprobada)\s*:\s*/i);
  if (mPrefijo) {
    return `${mPrefijo[1]}: ${base}`;
  }
  return base;
}

export interface InfoEstadoRequerimiento {
  codigo: CodigoEstadoDinamico;
  label: string;
  short: string;
  color: string;
  bg: string;
  icon: string;
  requiereAprobacionGG: boolean;
  totalUSD: number;
  tieneProveedorCompleto: boolean;
  tieneCotizacionCompleta: boolean;
  proveedoresNombres: string[];
  esMultiProveedor: boolean;
  montoLimiteAplicado?: number;
  empresaReglaAplicada?: string | null;
  aprobadoresNombres?: string[];
  aprobadoresIds?: string[];
}

/**
 * PRECIO UNITARIO EN US$ DE UN RENGLÓN — la regla única (30-oct-2026).
 * Un renglón guarda el precio en dos campos: `est_price` (el de siempre) y
 * `price_usd` (el explícito en dólares que muestra la tarjeta del requerimiento).
 * Si quedan distintos manda `price_usd`, igual que en la tarjeta; antes Por pagar
 * sumaba `est_price` y salía otro monto (REQ-0185: $204,12 contra $343).
 * La base calcula lo mismo en req_sync_compra.
 */
export function precioUnitarioUsdLinea(
  it: { qty?: number | string | null; est_price?: number | string | null; price_usd?: number | string | null;
        total_usd?: number | string | null; modo_precio?: string | null; currency?: string | null },
  rateBcv?: number | null
): number {
  const qty = Number(it.qty) || 0;
  if (it.modo_precio === 'total' && Number(it.total_usd) > 0 && qty > 0) return Number(it.total_usd) / qty;
  if (Number(it.price_usd) > 0) return Number(it.price_usd);
  const est = Number(it.est_price) || 0;
  const rate = Number(rateBcv) || 1;
  return !it.currency || it.currency === 'USD' ? est : est / rate;
}

/** Total de la línea en US$ con la misma regla. */
export function totalUsdLinea(
  it: Parameters<typeof precioUnitarioUsdLinea>[0],
  rateBcv?: number | null
): number {
  if (it.modo_precio === 'total' && Number(it.total_usd) > 0) return Number(it.total_usd);
  return precioUnitarioUsdLinea(it, rateBcv) * (Number(it.qty) || 0);
}

/**
 * TOTAL EN Bs DE UN RENGLÓN (02-nov-2026). Manda el monto en Bs que escribió la
 * persona (total_bs en modo total, price_bs × cantidad, o est_price si el renglón
 * está en Bs). Solo si el renglón no trae Bs se pasa el US$ con la tasa. Antes el
 * total salía de (US$ redondeado × tasa de HOY): Bs 130.000 + 20.800 = 150.800 se
 * mostraba como 150.801,60 y además cambiaba cada día con la tasa.
 */
export function totalBsLinea(
  it: Parameters<typeof precioUnitarioUsdLinea>[0] & { price_bs?: number | string | null; total_bs?: number | string | null },
  rateBcv?: number | null
): number {
  const qty = Number(it.qty) || 0;
  if (it.modo_precio === 'total' && Number(it.total_bs) > 0) return Number(it.total_bs);
  if (Number(it.price_bs) > 0) return Math.round(Number(it.price_bs) * qty * 100) / 100;
  if (it.currency === 'VES' && !(Number(it.price_usd) > 0) && Number(it.est_price) > 0) {
    return Math.round(Number(it.est_price) * qty * 100) / 100;
  }
  const rate = Number(rateBcv) || 0;
  return rate > 0 ? Math.round(totalUsdLinea(it, rateBcv) * rate * 100) / 100 : 0;
}

/** Subtotal, IVA y total en Bs con los montos en Bs de cada renglón. */
export function calcularTotalesReqBs(
  items: (Parameters<typeof totalBsLinea>[0] & { exento?: boolean | null })[],
  rateBcv: number | null | undefined,
  alicuotaIva: number
): { subtotalBs: number; ivaBs: number; totalBs: number } {
  const sub = (items || []).reduce((s, it) => s + totalBsLinea(it, rateBcv), 0);
  const base = (items || []).reduce((s, it) => s + (it.exento ? 0 : totalBsLinea(it, rateBcv)), 0);
  const alic = Math.min(100, Math.max(0, Number(alicuotaIva) || 0));
  const ivaBs = alic > 0 ? Math.round(base * (alic / 100) * 100) / 100 : 0;
  return { subtotalBs: Math.round(sub * 100) / 100, ivaBs, totalBs: Math.round((sub + ivaBs) * 100) / 100 };
}

/**
 * Calcula el monto total en USD de una lista de renglones de requerimiento,
 * considerando ítems exentos y alícuota de IVA si aplica.
 */
export function calcularTotalReqUsd(
  items: RequirementLine[],
  rateBcv?: number | null,
  alicuotaIva?: number | null
): number {
  if (!items || items.length === 0) return 0;
  const lineTotalUsd = (it: RequirementLine) => totalUsdLinea(it, rateBcv);
  const subtotal = items.reduce((sum, it) => sum + lineTotalUsd(it), 0);

  let alicFinal = alicuotaIva;
  if (alicFinal === undefined || alicFinal === null) {
    const itemConIva = items.find((it: any) => it && it.iva_alicuota != null && Number.isFinite(Number(it.iva_alicuota)));
    if (itemConIva) alicFinal = Number((itemConIva as any).iva_alicuota);
  }

  if (alicFinal === undefined || alicFinal === null) {
    return Math.round(subtotal * 100) / 100;
  }

  const baseImponible = items.reduce((sum, it) => {
    if (it.exento) return sum;
    return sum + lineTotalUsd(it);
  }, 0);

  const alic = Math.min(100, Math.max(0, Number(alicFinal) || 0));
  const iva = Math.round(baseImponible * (alic / 100) * 100) / 100;
  return Math.round((subtotal + iva) * 100) / 100;
}

/**
 * Evalúa si un renglón tiene proveedor asignado (directamente o heredado de la cabecera)
 */
export function obtenerProveedorDeLinea(
  line: RequirementLine,
  supplierIdGeneral?: string | null,
  supplierNameGeneral?: string | null
): { supplier_id: string | null; supplier_name: string | null } {
  if (line.supplier_id || (line.supplier_name && line.supplier_name.trim())) {
    return {
      supplier_id: line.supplier_id || line.supplier_name!.trim(),
      supplier_name: line.supplier_name || 'Proveedor asignado',
    };
  }
  if (supplierIdGeneral || (supplierNameGeneral && supplierNameGeneral.trim())) {
    return {
      supplier_id: supplierIdGeneral || supplierNameGeneral!.trim(),
      supplier_name: supplierNameGeneral || 'Proveedor principal',
    };
  }
  return { supplier_id: null, supplier_name: null };
}

/**
 * Calcula de manera reactiva e infalible el estatus del requerimiento de compra
 */
export function calcularEstadoRequerimiento(
  r: InventoryRequirement,
  rateBcv?: number | null,
  proveedorGeneral?: Supplier | null,
  configOverride?: ReglaAprobacionMonto | null,
  estaPagadoOverride?: boolean | null,
  syncCxp?: SincronizacionCuentaPorPagar | null
): InfoEstadoRequerimiento {
  const totalUSD = calcularTotalReqUsd(r.items || [], rateBcv, r.iva_alicuota);

  // 1. Estados finales o de ciclo técnico que prevalecen
  if (r.status === 'recibido') {
    if (esEntregaDirecta(r)) {
      return {
        codigo: 'entrega_directa',
        label: '🚀 Entrega Directa (Consumido)',
        short: 'Entrega Directa',
        color: '#4F46E5',
        bg: '#EEF2FF',
        icon: '🚀',
        requiereAprobacionGG: false,
        totalUSD,
        tieneProveedorCompleto: true,
        tieneCotizacionCompleta: true,
        proveedoresNombres: [],
        esMultiProveedor: false,
      };
    }
    if (esRequerimientoDespachado(r)) {
      return {
        codigo: 'despachado',
        label: '📤 Despachado de Almacén',
        short: 'Despachado',
        color: '#0284C7',
        bg: '#E0F2FE',
        icon: '📤',
        requiereAprobacionGG: false,
        totalUSD,
        tieneProveedorCompleto: true,
        tieneCotizacionCompleta: true,
        proveedoresNombres: [],
        esMultiProveedor: false,
      };
    }
    return {
      codigo: 'recibido',
      label: '📦 Recibido en Almacén',
      short: 'Recibido',
      color: '#16A34A',
      bg: '#DCFCE7',
      icon: '📦',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: true,
      tieneCotizacionCompleta: true,
      proveedoresNombres: [],
      esMultiProveedor: false,
    };
  }

  // ⚡ Trasladado a «Compras de Contado / Urgentes». Es un estado propio (no
  // «rechazado»); también cubre requerimientos viejos que quedaron con
  // status='rechazado' pero llevan el marcador [CONVERTIDO_A_CONTADO_ID:...].
  if (
    r.status === 'enviado_contado' ||
    /\[CONVERTIDO_A_CONTADO_ID:/i.test(String(r.observaciones || ''))
  ) {
    return {
      codigo: 'enviado_contado',
      label: '⚡ Enviado a Compras de Contado',
      short: '⚡ Enviado a Contado',
      color: '#0369A1',
      bg: '#E0F2FE',
      icon: '⚡',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: true,
      tieneCotizacionCompleta: true,
      proveedoresNombres: [],
      esMultiProveedor: false,
    };
  }

  if (r.status === 'rechazado' || (r.status as string) === 'cancelado') {
    const rawNota = String(r.decision_note || r.observaciones || '').trim();
    const esCanceladaPorSolicitante =
      (r.status as string) === 'cancelado' ||
      /^\[Cancelad[oa](?:\s+por(?:\s+(?:el\s+)?solicitante)?)?:/i.test(rawNota);

    return {
      codigo: 'rechazado',
      label: esCanceladaPorSolicitante ? '🚫 Cancelada por Solicitante' : '❌ Rechazado',
      short: esCanceladaPorSolicitante ? 'Cancelada' : 'Rechazado',
      color: esCanceladaPorSolicitante ? '#475569' : '#DC2626',
      bg: esCanceladaPorSolicitante ? '#F1F5F9' : '#FEE2E2',
      icon: esCanceladaPorSolicitante ? '🚫' : '❌',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: true,
      tieneCotizacionCompleta: true,
      proveedoresNombres: [],
      esMultiProveedor: false,
    };
  }

  if (r.status === 'aclaratoria_solicitada') {
    return {
      codigo: 'aclaratoria_solicitada',
      label: '⚠️ Aclaratoria Técnica Solicitada',
      short: 'En Aclaratoria',
      color: '#EA580C',
      bg: '#FFF7ED',
      icon: '⚠️',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: false,
      tieneCotizacionCompleta: false,
      proveedoresNombres: [],
      esMultiProveedor: false,
    };
  }

  // 2. Analizar si ya cuenta con recibo / comprobante de pago bancario o fue marcado como pagado en Cuentas por Pagar.
  //    ⭐ Si existe una Cuenta por Pagar activa vinculada (`syncCxp.tieneCuentaActiva`), el estado real
  //       de esa cuenta en 💸 Por Pagar manda sobre etiquetas viejas `[RECIBO PAGO:...]` o `esperando_recepcion`:
  //       cuando en Por Pagar se revierte a Pendiente (ej. REQ-0385), Requerimientos refleja al instante Pendiente por Pago.
  const tienePagoRegistrado = syncCxp?.tieneCuentaActiva
    ? syncCxp.estaPagadaEnCxp
    : (
        tieneReciboPagoReq(r) ||
        estaPagadoOverride === true ||
        (r as any).pagado === true ||
        (r.status as string) === 'pagado' ||
        (r.status as string) === 'esperando_recepcion'
      );

  // 3. Analizar proveedores y cotizaciones de los renglones
  const provNombresSet = new Set<string>();
  let faltanProveedores = false;
  let faltanPrecios = false;

  (r.items || []).forEach((it) => {
    const prov = obtenerProveedorDeLinea(it, r.supplier_id, proveedorGeneral?.name);
    if (!prov.supplier_id) {
      faltanProveedores = true;
    } else if (prov.supplier_name) {
      provNombresSet.add(prov.supplier_name);
    }
    if (!(Number(it.est_price) > 0)) {
      faltanPrecios = true;
    }
  });

  const proveedoresNombres = Array.from(provNombresSet);
  const esMultiProveedor = proveedoresNombres.length > 1;
  const tieneProveedorCompleto = !faltanProveedores && (Boolean(r.supplier_id) || proveedoresNombres.length > 0);
  const tieneCotizacionCompleta = !faltanPrecios && (r.items || []).length > 0;

  // 4. Si ya fue pagado (en Cuentas por Pagar o con comprobante bancario adjunto) pero no ha sido recibido físicamente
  const cfg = configOverride || obtenerConfigAprobacionMonto();
  const exigirTodos = cfg?.exigirEnTodos === true || Number(cfg?.montoLimiteUSD) === 0;
  const limiteUSD = exigirTodos
    ? 0
    : Number(cfg?.montoLimiteUSD) > 0
      ? Number(cfg!.montoLimiteUSD)
      : LIMITE_MONTO_GERENTE_GENERAL_USD;

  if (tienePagoRegistrado) {
    return {
      codigo: 'esperando_recepcion',
      label: '💳 Pagado · 📦 Esperando Recepción en Almacén',
      short: '💳 Pagado · Esperando Recepción',
      color: '#0D9488',
      bg: '#F0FDFA',
      icon: '💳',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: true,
      tieneCotizacionCompleta: true,
      proveedoresNombres,
      esMultiProveedor,
      montoLimiteAplicado: limiteUSD,
      empresaReglaAplicada: cfg?.empresaNombre || null,
      aprobadoresNombres: cfg?.aprobadoresNombres || [],
      aprobadoresIds: cfg?.aprobadoresIds || [],
    };
  }

  // Evaluar Regla de Negocio Dinámica de Aprobación por Usuario Designado, Monto y Empresa
  // Nota: Cuando Compras pasa un requerimiento a 💸 Por Pagar (`status === 'aprobado'`),
  // entra en Por Pagar con estado 👔 Esperando Aprobación del Gerente General / Usuario Designado
  // hasta que él lo autorice en Por Pagar (`[APROBADO_CXP: Estado: aprobado ...]`).
  const aplicaEmpresa = !cfg?.empresaId || r.company_id === cfg.empresaId || r.empresa_pagadora_id === cfg.empresaId;
  const reglaActiva = cfg?.activo !== false;
  const superaLimiteGG = aplicaEmpresa && reglaActiva && (exigirTodos ? totalUSD >= 0 : totalUSD > limiteUSD);
  const apReq = extraerAprobacionCxpReq(r.observaciones);
  const apCta = syncCxp?.aprobacionCxp ?? null;
  const apCxp =
    apCta?.estado === 'aprobado'
      ? apCta
      : apReq?.estado === 'aprobado'
        ? apReq
        : apCta || apReq || null;
  const yaAprobadoGG = Boolean(
    apCxp?.estado === 'aprobado' ||
    (r.gerente_aprobado && apCxp?.estado !== 'pendiente') ||
    (r.status === 'aprobado' && r.decided_by && apCxp?.estado !== 'pendiente' && !reglaActiva)
  );

  const textoMonto = limiteUSD.toLocaleString('en-US');
  const sufijoEmpresa = cfg?.empresaId && cfg?.empresaNombre ? ` [${cfg.empresaNombre}]` : '';
  const aprobadoresTxt = (cfg?.aprobadoresNombres && cfg.aprobadoresNombres.length > 0)
    ? cfg.aprobadoresNombres.join(', ')
    : 'Gerente General';
  const sufijoCondicion = exigirTodos ? '' : ` (> $${textoMonto} USD)`;

  // 5. Si ya fue enviado a 💸 Por Pagar (`r.status === 'aprobado'`, o tiene cuenta activa pendiente en Por Pagar)
  const estaEnPorPagar =
    r.status === 'aprobado' ||
    (Boolean(syncCxp?.tieneCuentaActiva) &&
      ((r.status as string) === 'esperando_recepcion' ||
        (r.status as string) === 'pagado' ||
        r.status === 'pendiente'));
  if (estaEnPorPagar) {
    if (superaLimiteGG && !yaAprobadoGG) {
      return {
        codigo: 'esperando_aprobacion_gg',
        label: `💸 En Por Pagar · 👔 Esperando Aprobación de ${aprobadoresTxt}${sufijoCondicion}${sufijoEmpresa}`,
        short: `En Por Pagar · 👔 ${aprobadoresTxt}`,
        color: '#7C3AED',
        bg: '#F5F3FF',
        icon: '👔',
        requiereAprobacionGG: true,
        totalUSD,
        tieneProveedorCompleto,
        tieneCotizacionCompleta,
        proveedoresNombres,
        esMultiProveedor,
        montoLimiteAplicado: limiteUSD,
        empresaReglaAplicada: cfg?.empresaNombre || null,
        aprobadoresNombres: cfg?.aprobadoresNombres || [],
        aprobadoresIds: cfg?.aprobadoresIds || [],
      };
    }

    return {
      codigo: 'aprobado',
      label: apCxp?.estado === 'aprobado' && apCxp?.aprobadoPor
        ? `💸 En Por Pagar · ⏳ Esperando Pago (Autorizado por ${apCxp.aprobadoPor})`
        : superaLimiteGG && !exigirTodos
          ? `💸 En Por Pagar · ⏳ Esperando Pago (> $${textoMonto})`
          : '💸 En Por Pagar · ⏳ Esperando Pago',
      short: 'En Por Pagar · Esperando Pago',
      color: '#059669',
      bg: '#ECFDF5',
      icon: '⏳',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto,
      tieneCotizacionCompleta,
      proveedoresNombres,
      esMultiProveedor,
      montoLimiteAplicado: limiteUSD,
      empresaReglaAplicada: cfg?.empresaNombre || null,
      aprobadoresNombres: cfg?.aprobadoresNombres || [],
      aprobadoresIds: cfg?.aprobadoresIds || [],
    };
  }

  // 6. Si todavía está en 📝 Requerimiento (`status === 'pendiente'`): Compras está completando información
  if (!tieneProveedorCompleto) {
    return {
      codigo: 'esperando_proveedor',
      label: '🏢 Falta Proveedor',
      short: 'Falta Proveedor',
      color: '#4B5563',
      bg: '#F3F4F6',
      icon: '🏢',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: false,
      tieneCotizacionCompleta,
      proveedoresNombres,
      esMultiProveedor,
      montoLimiteAplicado: limiteUSD,
      empresaReglaAplicada: cfg?.empresaNombre || null,
      aprobadoresNombres: cfg?.aprobadoresNombres || [],
      aprobadoresIds: cfg?.aprobadoresIds || [],
    };
  }

  if (!tieneCotizacionCompleta) {
    return {
      codigo: 'esperando_cotizacion',
      label: '💲 Falta Precio / Cotización',
      short: 'Falta Precio',
      color: '#D97706',
      bg: '#FEF3C7',
      icon: '💲',
      requiereAprobacionGG: false,
      totalUSD,
      tieneProveedorCompleto: true,
      tieneCotizacionCompleta: false,
      proveedoresNombres,
      esMultiProveedor,
      montoLimiteAplicado: limiteUSD,
      empresaReglaAplicada: cfg?.empresaNombre || null,
      aprobadoresNombres: cfg?.aprobadoresNombres || [],
      aprobadoresIds: cfg?.aprobadoresIds || [],
    };
  }

  // 7. Ya tiene proveedor y precios en 📝 Requerimiento, listo para que la analista de Compras lo envíe a 💸 Por Pagar
  return {
    codigo: 'esperando_pago',
    label: '✅ Listo para Enviar a Por Pagar',
    short: 'Listo para Por Pagar',
    color: '#2563EB',
    bg: '#EFF6FF',
    icon: '💸',
    requiereAprobacionGG: false,
    totalUSD,
    tieneProveedorCompleto: true,
    tieneCotizacionCompleta: true,
    proveedoresNombres,
    esMultiProveedor,
    montoLimiteAplicado: limiteUSD,
    empresaReglaAplicada: cfg?.empresaNombre || null,
    aprobadoresNombres: cfg?.aprobadoresNombres || [],
    aprobadoresIds: cfg?.aprobadoresIds || [],
  };
}
