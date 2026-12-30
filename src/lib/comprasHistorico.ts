// 📜 Histórico y Trazabilidad Completa de Compras (Solicitudes -> Requerimientos -> Por Pagar -> Almacén)
// Diseñado con compatibilidad 100% en columnas existentes (`observaciones` y `nota`) sin requerir
// migraciones destructivas ni columnas inexistentes en Supabase.

import type {
  InventoryRequirement,
  RequirementLine,
  Cuenta,
  CuentaAbono,
  PurchaseOrder,
  Machinery,
  Vehicle,
  Company,
  Supplier,
  AuditLog,
} from '../types/database';
import { machineLabel } from './machineLabel';
import {
  extraerFactura,
  extraerReciboPago,
  extraerDespacho,
  extraerProveedorSugerido,
} from './requerimientoExpediente';
import {
  extraerAprobacionCxp,
  extraerFacturaCuenta,
  extraerReciboPagoCuenta,
  extraerIvaCuenta,
} from './cuentasPago';
import {
  esSolicitudDeCompra,
  estaSolicitudConvertidaEnRequerimiento,
  resolverEmpresaRequerimiento,
  ID_SIN_EMPRESA_REQ,
} from './requerimientoFlujo';
import { resolverEmpresaDeCuenta, extraerEmpresaDeNota } from './cuentasEmpresa';
import { extraerContadoMeta } from './comprasDirectas';
import { etiquetaMaquinariaConPlaca, etiquetaVehiculoConPlaca } from './serviciosManoObra';

export type ModuloEventoCompra = 'Solicitudes' | 'Requerimientos' | 'Por Pagar' | 'Almacén';

export type TipoEventoCompra =
  | 'solicitud_creada'
  | 'solicitud_editada'
  | 'convertido_req'
  | 'req_creado'
  | 'estado_flujo'
  | 'aclaratoria_pedida'
  | 'aclaratoria_respondida'
  | 'cotizacion_registrada'
  | 'enviado_por_pagar'
  | 'aprobado_gerencia_cxp'
  | 'aprobacion_gerencial'
  | 'items_modificados'
  | 'factura_registrada'
  | 'factura_adjuntada'
  | 'abono_registrado'
  | 'pago_registrado'
  | 'pago_completado'
  | 'pagado_completo'
  | 'recepcion_almacen'
  | 'despacho_almacen'
  | 'rechazado_o_anulado'
  | 'reabierto'
  | 'reabierto_pendiente'
  | 'condicion_actualizada';

export interface CambioItemDetalle {
  accion: 'agregado' | 'eliminado' | 'modificado';
  nombre: string;
  antes?: {
    qty: number;
    unit: string;
    priceUsd: number;
    subtotalUsd: number;
    supplier?: string | null;
  };
  despues?: {
    qty: number;
    unit: string;
    priceUsd: number;
    subtotalUsd: number;
    supplier?: string | null;
  };
  resumen: string;
}

export interface EventoHistorialCompra {
  id: string;
  at: string; // ISO timestamp (fecha y hora)
  by: string; // Nombre del usuario
  byId?: string | null;
  modulo: ModuloEventoCompra;
  tipo: TipoEventoCompra;
  titulo: string;
  detalle: string;
  motivo?: string | null;
  montoAntesUsd?: number | null;
  montoDespuesUsd?: number | null;
  cambiosItems?: CambioItemDetalle[];
  // Metadatos de contexto para el feed global de Histórico de Compras
  reqId?: string | null;
  reqCode?: string | null;
  cuentaId?: string | null;
  empresaNombre?: string | null;
  proveedorNombre?: string | null;
  solicitanteNombre?: string | null;
  destinoTexto?: string | null;
  areaTexto?: string | null;
}

export interface EnvioCxpInfo {
  enviadoPor: string | null;
  enviadoPorId?: string | null;
  fecha: string; // ISO timestamp
  origen?: string | null;
}

const REGEX_BLOQUE_HISTORIAL = /\[\[HISTORIAL_COMPRA:([\s\S]*?):FIN_HISTORIAL\]\]/i;
const REGEX_REMOVE_HISTORIAL = /\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi;
const REGEX_TAG_ENVIADO_CXP = /\[ENVIADO_CXP:\s*Por:\s*([^|]*)\|\s*Id:\s*([^|]*)\|\s*Fecha:\s*([^|\]]*)(?:\|\s*Origen:\s*([^\]]*))?\]/i;
const REGEX_REMOVE_ENVIADO_CXP = /\[ENVIADO_CXP:[^\]]*\]/gi;

function cleanTagVal(s?: string | null): string {
  return String(s ?? '')
    .replace(/\|/g, '/')
    .replace(/\]/g, ')')
    .replace(/\r?\n/g, ' ')
    .trim();
}

export function fmtFechaHora(iso?: string | null): string {
  if (!iso) return '—';
  const raw = String(iso).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(raw);
  if (isNaN(dt.getTime())) return raw;
  const p = (n: number) => String(n).padStart(2, '0');
  const h24 = dt.getHours();
  const ampm = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 || 12;
  return `${p(dt.getDate())}/${p(dt.getMonth() + 1)}/${dt.getFullYear()} ${p(h12)}:${p(dt.getMinutes())} ${ampm}`;
}

export function fmtFechaCorta(iso?: string | null): string {
  if (!iso) return '—';
  const raw = String(iso).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(raw);
  if (isNaN(dt.getTime())) return raw.slice(0, 10);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(dt.getDate())}/${p(dt.getMonth() + 1)}/${dt.getFullYear()}`;
}

export function fmtSoloHora(iso?: string | null): string | null {
  if (!iso) return null;
  const raw = String(iso).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const dt = new Date(raw);
  if (isNaN(dt.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  const h24 = dt.getHours();
  const ampm = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 || 12;
  return `${p(h12)}:${p(dt.getMinutes())} ${ampm}`;
}

export function toLocalYMD(isoOrDate?: string | Date | null): string {
  if (!isoOrDate) return '';
  if (typeof isoOrDate === 'string') {
    const trimmed = isoOrDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const d = new Date(trimmed);
    if (isNaN(d.getTime())) return trimmed.slice(0, 10);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  if (isNaN(isoOrDate.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${isoOrDate.getFullYear()}-${p(isoOrDate.getMonth() + 1)}-${p(isoOrDate.getDate())}`;
}

// ── 1. Etiqueta de Envío a Por Pagar [ENVIADO_CXP: ...] ──────────────────────

export function extraerEnvioCxp(texto?: string | null): EnvioCxpInfo | null {
  if (!texto) return null;
  const m = String(texto).match(REGEX_TAG_ENVIADO_CXP);
  if (!m) return null;
  const enviadoPor = m[1]?.trim() || 'Compras';
  const enviadoPorId = m[2]?.trim() || null;
  const fecha = m[3]?.trim() || '';
  const origen = m[4]?.trim() || null;
  if (!fecha && !enviadoPor) return null;
  return { enviadoPor, enviadoPorId, fecha, origen };
}

export function inyectarEnvioCxpEnTexto(
  textoActual: string | null | undefined,
  info: EnvioCxpInfo | null
): string | null {
  const base = String(textoActual ?? '').replace(REGEX_REMOVE_ENVIADO_CXP, '').trim();
  if (!info) return base || null;
  const tag = `[ENVIADO_CXP: Por: ${cleanTagVal(info.enviadoPor || 'Compras')} | Id: ${cleanTagVal(info.enviadoPorId)} | Fecha: ${cleanTagVal(info.fecha || new Date().toISOString())} | Origen: ${cleanTagVal(info.origen || 'requerimiento')}]`;
  return base ? `${base}\n${tag}` : tag;
}

// ── 2. Bloque [[HISTORIAL_COMPRA:...:FIN_HISTORIAL]] ─────────────────────────

export function extraerBloqueHistorialRaw(texto?: string | null): string | null {
  if (!texto) return null;
  const m = String(texto).match(REGEX_BLOQUE_HISTORIAL);
  return m ? m[0] : null;
}

export function limpiarHistorialYEnvioDeTexto(texto?: string | null): string {
  if (!texto) return '';
  return String(texto)
    .replace(REGEX_REMOVE_HISTORIAL, '')
    .replace(REGEX_REMOVE_ENVIADO_CXP, '')
    .trim();
}

export function extraerEventosHistorial(texto?: string | null): EventoHistorialCompra[] {
  if (!texto) return [];
  const m = String(texto).match(REGEX_BLOQUE_HISTORIAL);
  if (!m || !m[1]) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(m[1].trim()));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((ev) => ev && typeof ev === 'object' && ev.at && ev.titulo);
  } catch {
    return [];
  }
}

export function empaquetarEventosHistorialEnTexto(
  textoActual: string | null | undefined,
  eventos: EventoHistorialCompra[]
): string | null {
  const sinBloque = String(textoActual ?? '').replace(REGEX_REMOVE_HISTORIAL, '').trim();
  const limpios = (eventos || []).slice(-80); // Límite sano de 80 eventos por registro
  if (limpios.length === 0) return sinBloque || null;
  try {
    const encoded = encodeURIComponent(JSON.stringify(limpios));
    const tag = `[[HISTORIAL_COMPRA:${encoded}:FIN_HISTORIAL]]`;
    return sinBloque ? `${sinBloque}\n${tag}` : tag;
  } catch {
    return sinBloque || null;
  }
}

export interface EntradaEventoHistorialCompra {
  id?: string;
  at?: string;
  fecha?: string;
  by?: string | null;
  usuarioNombre?: string | null;
  byId?: string | null;
  usuarioId?: string | null;
  modulo?: ModuloEventoCompra;
  origen?: 'por_pagar' | 'requerimientos' | 'solicitudes' | 'almacen' | string;
  tipo: TipoEventoCompra;
  titulo: string;
  detalle: string;
  motivo?: string | null;
  montoAntesUsd?: number | null;
  montoAntes?: number | null;
  montoDespuesUsd?: number | null;
  montoDespues?: number | null;
  cambiosItems?: CambioItemDetalle[];
  reqId?: string | null;
  reqCode?: string | null;
  cuentaId?: string | null;
  empresaNombre?: string | null;
  proveedorNombre?: string | null;
  solicitanteNombre?: string | null;
  destinoTexto?: string | null;
  areaTexto?: string | null;
}

export function anexarEventoHistorial(
  textoActual: string | null | undefined,
  nuevo: EntradaEventoHistorialCompra
): string {
  const actuales = extraerEventosHistorial(textoActual);
  const ahoraIso = nuevo.at || nuevo.fecha || new Date().toISOString();
  const id = nuevo.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const byNorm = (nuevo.by || nuevo.usuarioNombre || 'Usuario').trim() || 'Usuario';
  const byIdNorm = nuevo.byId ?? nuevo.usuarioId ?? null;
  const moduloNorm: ModuloEventoCompra =
    nuevo.modulo ||
    (nuevo.origen === 'por_pagar'
      ? 'Por Pagar'
      : nuevo.origen === 'solicitudes'
        ? 'Solicitudes'
        : nuevo.origen === 'almacen'
          ? 'Almacén'
          : 'Requerimientos');
  const montoAntesUsd = nuevo.montoAntesUsd ?? nuevo.montoAntes ?? null;
  const montoDespuesUsd = nuevo.montoDespuesUsd ?? nuevo.montoDespues ?? null;

  // Evitar duplicados exactos en menos de 3 segundos
  const ultimo = actuales[actuales.length - 1];
  if (
    ultimo &&
    ultimo.tipo === nuevo.tipo &&
    ultimo.detalle === nuevo.detalle &&
    Math.abs(new Date(ahoraIso).getTime() - new Date(ultimo.at).getTime()) < 3000
  ) {
    return empaquetarEventosHistorialEnTexto(textoActual, actuales) || '';
  }

  const eventoNorm: EventoHistorialCompra = {
    id,
    at: ahoraIso,
    by: byNorm,
    byId: byIdNorm,
    modulo: moduloNorm,
    tipo: nuevo.tipo,
    titulo: nuevo.titulo,
    detalle: nuevo.detalle,
    ...(nuevo.motivo != null ? { motivo: nuevo.motivo } : {}),
    ...(montoAntesUsd != null ? { montoAntesUsd } : {}),
    ...(montoDespuesUsd != null ? { montoDespuesUsd } : {}),
    ...(nuevo.cambiosItems ? { cambiosItems: nuevo.cambiosItems } : {}),
    ...(nuevo.reqId != null ? { reqId: nuevo.reqId } : {}),
    ...(nuevo.reqCode != null ? { reqCode: nuevo.reqCode } : {}),
    ...(nuevo.cuentaId != null ? { cuentaId: nuevo.cuentaId } : {}),
    ...(nuevo.empresaNombre != null ? { empresaNombre: nuevo.empresaNombre } : {}),
    ...(nuevo.proveedorNombre != null ? { proveedorNombre: nuevo.proveedorNombre } : {}),
    ...(nuevo.solicitanteNombre != null ? { solicitanteNombre: nuevo.solicitanteNombre } : {}),
    ...(nuevo.destinoTexto != null ? { destinoTexto: nuevo.destinoTexto } : {}),
    ...(nuevo.areaTexto != null ? { areaTexto: nuevo.areaTexto } : {}),
  };

  const lista = [...actuales, eventoNorm];
  return empaquetarEventosHistorialEnTexto(textoActual, lista) || '';
}

export function preservarHistorialYEnvioEnTexto(
  textoOriginal: string | null | undefined,
  textoNuevo: string | null | undefined
): string | null {
  let res = String(textoNuevo ?? '').trim();
  const envOrig = extraerEnvioCxp(textoOriginal);
  if (envOrig && !extraerEnvioCxp(res)) {
    res = inyectarEnvioCxpEnTexto(res, envOrig) || '';
  }
  const evOrig = extraerEventosHistorial(textoOriginal);
  const evNuevo = extraerEventosHistorial(res);
  if (evOrig.length > 0 && evNuevo.length === 0) {
    res = empaquetarEventosHistorialEnTexto(res, evOrig) || '';
  }
  return res || null;
}

// ── 2.b Cambios de la cabecera (título, nota, proveedor, destino…) ──────────
// 📜 31-oct-2026: editar una solicitud o un requerimiento SIN tocar renglones no dejaba
//    rastro en el Histórico (solo se anotaba el diff de ítems). Esto arma el «qué cambió»
//    legible de los campos de cabecera: una línea por campo que de verdad cambió.
export interface CampoCabeceraCompra {
  etiqueta: string;
  antes?: string | number | null;
  despues?: string | number | null;
}

function textoCampoCabecera(v?: string | number | null): string {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function recortarCampoCabecera(s: string): string {
  if (!s) return '—';
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
}

export function resumirCambiosCabeceraCompra(campos: readonly CampoCabeceraCompra[]): string[] {
  const out: string[] = [];
  for (const c of campos || []) {
    const a = textoCampoCabecera(c.antes);
    const d = textoCampoCabecera(c.despues);
    // Mayúsculas/minúsculas y espacios no cuentan como cambio (el formulario normaliza).
    if (a.toLowerCase() === d.toLowerCase()) continue;
    out.push(`${c.etiqueta}: «${recortarCampoCabecera(a)}» → «${recortarCampoCabecera(d)}»`);
  }
  return out;
}

/**
 * Limpia todas las etiquetas técnicas embebidas en `nota` (cuentas) u `observaciones` (requerimientos)
 * para dejar únicamente el texto de nota escrito por el usuario.
 */
export function limpiarTextoCompraSinEtiquetas(texto?: string | null): string {
  if (!texto) return '';
  return String(texto)
    .replace(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi, '')
    .replace(/\[\[CONTADO_PLAN_PAGO:[\s\S]*?:FIN_PLAN_PAGO\]\]/gi, '')
    .replace(/\[\[FORMATOS_ADJUNTOS:[\s\S]*?:FIN_FORMATOS\]\]/gi, '')
    .replace(/\[\[COTIZACIONES_COMPLETAS:[\s\S]*?:FIN_COTIZACIONES\]\]/gi, '')
    .replace(/\[RECIBO_PAGO:[^\]]*\]/gi, '')
    .replace(/\[RECIBO PAGO:[^\]]*\]/gi, '')
    .replace(/\[FACTURA_CUENTA:[^\]]*\]/gi, '')
    .replace(/\[FACTURA_REQ:[^\]]*\]/gi, '')
    .replace(/\[FACTURA PROVEEDOR:[^\]]*\]/gi, '')
    .replace(/\[ENTREGA_DIRECTA:[^\]]*\]/gi, '')
    .replace(/\[RECEPCIÓN ALMACÉN:[^\]]*\]/gi, '')
    .replace(/\[APROBADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[REVISION_CONTADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[ENVIADO_CXP:[^\]]*\]/gi, '')
    .replace(/\[PRESUPUESTO_CUENTA:[^\]]*\]/gi, '')
    .replace(/\[IVA_CUENTA:[^\]]*\]/gi, '')
    .replace(/\[COMPROBANTE_ABONO:[^\]]*\]/gi, '')
    .replace(/\[EMPRESA:[^\]]*\]/gi, '')
    .replace(/\[SIN_EMPRESA_REQ\]/gi, '')
    .replace(/\[ORIGEN:SOLICITUD\]/gi, '')
    .replace(/\[CONVERTIDO_EN_REQ\]/gi, '')
    .replace(/\[CONVERTIDA_REQ\]/gi, '')
    .replace(/\[CONDICIONES_PAGO:[^\]]*\]/gi, '')
    .replace(/\[DESPACHO_ALMACEN:[^\]]*\]/gi, '')
    .replace(/\[DESPACHO ALMACEN:[^\]]*\]/gi, '')
    .replace(/\[DESTINO_MAQUINA:[^\]]*\]/gi, '')
    .replace(/\[DESTINO_DETALLE:[^\]]*\]/gi, '')
    .replace(/\[TIEMPO_ENTREGA:[^\]]*\]/gi, '')
    .replace(/\[COMPRAS_RESPONSABLE:[^\]]*\]/gi, '')
    .replace(/\[COMPRA_DIRECTA_ID:[^\]]*\]/gi, '')
    .replace(/\[CONTADO_META:[^\]]*\]/gi, '')
    .replace(/\[FOTO PRODUCTO:[^\]]*\]/gi, '')
    .replace(/\[PROVEEDOR SUGERIDO[^\]]*\]/gi, '')
    .replace(/Generada automáticamente desde Requerimiento REQ-\d+\. El monto se sincroniza con los ítems aprobados\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extraerCondicionEtiqueta(texto?: string | null): string {
  if (!texto) return '';
  const m = String(texto).match(/\[CONDICIONES_PAGO:\s*([^\]]*)\]/i);
  return m && m[1] ? m[1].trim() : '';
}

/**
 * Compara dos textos de `nota` (cuentas) u `observaciones` (requerimientos) y devuelve
 * frases legibles con cada cambio (nota del usuario, empresa, condiciones de pago,
 * comprobante de pago, factura, IVA, etc.), omitiendo el ruido de `[[HISTORIAL_COMPRA]]`.
 */
export function extraerCambiosLegiblesDeTextoCompra(
  textoAntes?: string | null,
  textoDespues?: string | null,
  companies?: readonly Company[] | null
): {
  frases: string[];
  cambioEmpresa: boolean;
  cambioNota: boolean;
  cambioRecibo: boolean;
  cambioFactura: boolean;
  cambioCondiciones: boolean;
} {
  const antesRaw = String(textoAntes ?? '');
  const despuesRaw = String(textoDespues ?? '');
  const frases: string[] = [];
  let cambioEmpresa = false;
  let cambioNota = false;
  let cambioRecibo = false;
  let cambioFactura = false;
  let cambioCondiciones = false;

  // 1. Nota limpia del usuario
  const notaA = limpiarTextoCompraSinEtiquetas(antesRaw);
  const notaD = limpiarTextoCompraSinEtiquetas(despuesRaw);
  if (notaA.toLowerCase() !== notaD.toLowerCase()) {
    cambioNota = true;
    if (notaA && !notaD) {
      frases.push(`Nota eliminada: tenía «${recortarCampoCabecera(notaA)}» → quedó vacía`);
    } else if (!notaA && notaD) {
      frases.push(`Nota agregada: «${recortarCampoCabecera(notaD)}»`);
    } else {
      frases.push(`Nota modificada: «${recortarCampoCabecera(notaA)}» → «${recortarCampoCabecera(notaD)}»`);
    }
  }

  // 2. Etiqueta [EMPRESA:id:nombre] o [SIN_EMPRESA_REQ]
  const empTagA = extraerEmpresaDeNota(antesRaw);
  const empTagD = extraerEmpresaDeNota(despuesRaw);
  const sinEmpReqA = /\[SIN_EMPRESA_REQ\]/i.test(antesRaw);
  const sinEmpReqD = /\[SIN_EMPRESA_REQ\]/i.test(despuesRaw);
  const resolverNombreEmp = (info: { id: string; name: string } | null): string => {
    if (!info) return '';
    if (companies && companies.length > 0) {
      const c = companies.find((co) => co.id === info.id);
      if (c?.name) return c.name;
    }
    return info.name || info.id;
  };
  const nombreEmpA = empTagA ? resolverNombreEmp(empTagA) : sinEmpReqA ? 'Sin empresa asignada' : '';
  const nombreEmpD = empTagD ? resolverNombreEmp(empTagD) : sinEmpReqD ? 'Sin empresa asignada' : '';
  if (nombreEmpA.toLowerCase() !== nombreEmpD.toLowerCase() && (empTagA || empTagD || sinEmpReqA !== sinEmpReqD)) {
    cambioEmpresa = true;
    if (nombreEmpA && (!nombreEmpD || nombreEmpD === 'Sin empresa asignada')) {
      frases.push(`Empresa quitada: «${nombreEmpA}» → «Sin empresa asignada»`);
    } else if ((!nombreEmpA || nombreEmpA === 'Sin empresa asignada') && nombreEmpD) {
      frases.push(`Empresa asignada: «Sin empresa asignada» → «${nombreEmpD}»`);
    } else {
      frases.push(`Empresa modificada: «${nombreEmpA || '—'}» → «${nombreEmpD || '—'}»`);
    }
  }

  // 3. Etiqueta [CONDICIONES_PAGO: ...]
  const condA = extraerCondicionEtiqueta(antesRaw);
  const condD = extraerCondicionEtiqueta(despuesRaw);
  if (condA.toLowerCase() !== condD.toLowerCase()) {
    cambioCondiciones = true;
    frases.push(`Condiciones de pago: «${recortarCampoCabecera(condA)}» → «${recortarCampoCabecera(condD)}»`);
  }

  // 4. Etiqueta [RECIBO_PAGO: ...]
  const recA = extraerReciboPagoCuenta({ nota: antesRaw }) || extraerReciboPago({ observaciones: antesRaw } as any);
  const recD = extraerReciboPagoCuenta({ nota: despuesRaw }) || extraerReciboPago({ observaciones: despuesRaw } as any);
  const recKey = (r: any) =>
    r
      ? `${r.url || ''}|${r.referencia || ''}|${r.metodo || ''}|${r.fecha || ''}|${r.nota || ''}|${(r.archivos || []).map((a: any) => a.url).join(',')}`
      : '';
  if (recKey(recA) !== recKey(recD)) {
    cambioRecibo = true;
    if (!recA && recD) {
      const nArch = recD.archivos?.length || (recD.url ? 1 : 0);
      frases.push(
        `Comprobante de pago subido${recD.subidoPor ? ` por ${recD.subidoPor}` : ''}${recD.metodo ? ` · Método: ${recD.metodo}` : ''}${recD.referencia ? ` · Ref: ${recD.referencia}` : ''}${nArch > 0 ? ` (${nArch} archivo(s))` : ''}`
      );
    } else if (recA && !recD) {
      frases.push(
        `Comprobante de pago eliminado (tenía${recA.referencia ? ` Ref: ${recA.referencia}` : ''} ${recA.archivos?.length || 1} archivo(s))`
      );
    } else if (recA && recD) {
      const subCambios: string[] = [];
      if ((recA.referencia || '') !== (recD.referencia || '')) {
        subCambios.push(`Ref «${recA.referencia || '—'}» → «${recD.referencia || '—'}»`);
      }
      if ((recA.metodo || '') !== (recD.metodo || '')) {
        subCambios.push(`Método «${recA.metodo || '—'}» → «${recD.metodo || '—'}»`);
      }
      if ((recA.fecha || '') !== (recD.fecha || '')) {
        subCambios.push(`Fecha «${recA.fecha || '—'}» → «${recD.fecha || '—'}»`);
      }
      if ((recA.nota || '') !== (recD.nota || '')) {
        subCambios.push(`Nota «${recA.nota || '—'}» → «${recD.nota || '—'}»`);
      }
      const nA = recA.archivos?.length || (recA.url ? 1 : 0);
      const nD = recD.archivos?.length || (recD.url ? 1 : 0);
      if (nA !== nD || (recA.url || '') !== (recD.url || '')) {
        subCambios.push(`Archivos ${nA} → ${nD}`);
      }
      if (subCambios.length > 0) {
        frases.push(`Comprobante de pago editado (${subCambios.join(' · ')})`);
      }
    }
  }

  // 5. Etiqueta [FACTURA_CUENTA: ...] / [FACTURA_REQ: ...]
  const facA = extraerFacturaCuenta({ nota: antesRaw }) || extraerFactura({ observaciones: antesRaw } as any);
  const facD = extraerFacturaCuenta({ nota: despuesRaw }) || extraerFactura({ observaciones: despuesRaw } as any);
  const facKey = (f: any) =>
    f
      ? `${f.numero || ''}|${f.empresa || ''}|${f.fecha || ''}|${f.url || ''}|${f.nota || ''}|${(f.archivos || []).map((a: any) => a.url).join(',')}`
      : '';
  if (facKey(facA) !== facKey(facD)) {
    cambioFactura = true;
    if (!facA && facD) {
      const nArch = facD.archivos?.length || (facD.url ? 1 : 0);
      frases.push(
        `Factura cargada${facD.subidaPor ? ` por ${facD.subidaPor}` : ''}: N° ${facD.numero || 'S/N'}${facD.empresa ? ` (${facD.empresa})` : ''}${nArch > 0 ? ` · ${nArch} archivo(s)` : ''}`
      );
    } else if (facA && !facD) {
      frases.push(`Factura eliminada (tenía N° ${facA.numero || 'S/N'})`);
    } else if (facA && facD) {
      const subFac: string[] = [];
      if ((facA.numero || '') !== (facD.numero || '')) subFac.push(`N° «${facA.numero || '—'}» → «${facD.numero || '—'}»`);
      if ((facA.empresa || '') !== (facD.empresa || '')) subFac.push(`Empresa «${facA.empresa || '—'}» → «${facD.empresa || '—'}»`);
      if ((facA.nota || '') !== (facD.nota || '')) subFac.push(`Nota «${facA.nota || '—'}» → «${facD.nota || '—'}»`);
      const nA = facA.archivos?.length || (facA.url ? 1 : 0);
      const nD = facD.archivos?.length || (facD.url ? 1 : 0);
      if (nA !== nD || (facA.url || '') !== (facD.url || '')) subFac.push(`Archivos ${nA} → ${nD}`);
      if (subFac.length > 0) {
        frases.push(`Factura editada (${subFac.join(' · ')})`);
      }
    }
  }

  // 6. Etiqueta [IVA_CUENTA: ...]
  const ivaA = extraerIvaCuenta(antesRaw);
  const ivaD = extraerIvaCuenta(despuesRaw);
  if (ivaA !== ivaD && (ivaA != null || ivaD != null)) {
    frases.push(`IVA en nota: ${ivaA ?? 16}% → ${ivaD ?? 16}%`);
  }

  return {
    frases,
    cambioEmpresa,
    cambioNota,
    cambioRecibo,
    cambioFactura,
    cambioCondiciones,
  };
}

// ── 3. Cálculo de Diff Detallado de Ítems (Quitar / Agregar / Modificar) ────

function precioUnitarioUsdDeItem(it: RequirementLine): number {
  const qty = Math.max(0.0001, Number(it.qty) || 1);
  if (it.modo_precio === 'total' && Number(it.total_usd) > 0) {
    return Math.round((Number(it.total_usd) / qty) * 10000) / 10000;
  }
  if (it.price_usd != null && Number(it.price_usd) > 0) {
    return Number(it.price_usd);
  }
  return Number(it.est_price) || 0;
}

function subtotalUsdDeItem(it: RequirementLine): number {
  const qty = Number(it.qty) || 0;
  if (it.modo_precio === 'total' && Number(it.total_usd) > 0) {
    return Math.round(Number(it.total_usd) * 100) / 100;
  }
  return Math.round(qty * precioUnitarioUsdDeItem(it) * 100) / 100;
}

function fmtUsd(n: number): string {
  return `$${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calcularTotalConIvaUsd(items: RequirementLine[], alicuotaIva?: number | null): number {
  const sub = (items || []).reduce((acc, it) => acc + subtotalUsdDeItem(it), 0);
  const alic = Number(alicuotaIva ?? 0);
  if (!(alic > 0)) return Math.round(sub * 100) / 100;
  const baseImp = (items || []).reduce((acc, it) => acc + (it.exento ? 0 : subtotalUsdDeItem(it)), 0);
  const iva = Math.round(baseImp * (alic / 100) * 100) / 100;
  return Math.round((sub + iva) * 100) / 100;
}

export interface ResultadoDiffItemsCompra {
  hayCambios: boolean;
  huboCambios: boolean;
  cambiosItems: CambioItemDetalle[];
  cambios: CambioItemDetalle[];
  montoAntesUsd: number;
  montoAntes: number;
  montoDespuesUsd: number;
  montoDespues: number;
  resumenDetalle: string;
  resumenTexto: string;
}

export function calcularDiffItemsCompra(
  arg1:
    | RequirementLine[]
    | {
        itemsAntes: RequirementLine[];
        itemsDespues: RequirementLine[];
        autor?: string | null;
        modulo?: ModuloEventoCompra;
        motivo?: string | null;
        ivaAntes?: number | null;
        ivaDespues?: number | null;
      },
  arg2?: RequirementLine[],
  arg3?: {
    autor?: string | null;
    modulo?: ModuloEventoCompra;
    motivo?: string | null;
    ivaAntes?: number | null;
    ivaDespues?: number | null;
  }
): ResultadoDiffItemsCompra {
  const params = Array.isArray(arg1)
    ? {
        itemsAntes: arg1,
        itemsDespues: Array.isArray(arg2) ? arg2 : [],
        autor: arg3?.autor || 'Usuario autorizado',
        modulo: arg3?.modulo || ('Por Pagar' as ModuloEventoCompra),
        motivo: arg3?.motivo ?? null,
        ivaAntes: arg3?.ivaAntes ?? null,
        ivaDespues: arg3?.ivaDespues ?? null,
      }
    : {
        itemsAntes: Array.isArray(arg1?.itemsAntes) ? arg1.itemsAntes : [],
        itemsDespues: Array.isArray(arg1?.itemsDespues) ? arg1.itemsDespues : [],
        autor: arg1?.autor || 'Usuario autorizado',
        modulo: arg1?.modulo || ('Por Pagar' as ModuloEventoCompra),
        motivo: arg1?.motivo ?? null,
        ivaAntes: arg1?.ivaAntes ?? null,
        ivaDespues: arg1?.ivaDespues ?? null,
      };
  const antes = params.itemsAntes;
  const despues = params.itemsDespues;
  const montoAntesUsd = calcularTotalConIvaUsd(antes, params.ivaAntes);
  const montoDespuesUsd = calcularTotalConIvaUsd(despues, params.ivaDespues ?? params.ivaAntes);

  const usadosDespues = new Set<number>();
  const cambios: CambioItemDetalle[] = [];

  const normKey = (s?: string | null) =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  // 1. Buscar cada ítem de "antes" en "despues"
  antes.forEach((itA, idxA) => {
    const keyA = normKey(itA.name);
    let matchIdx = -1;

    // Primero por product_id o nombre exacto no usado
    matchIdx = despues.findIndex(
      (itD, idxD) =>
        !usadosDespues.has(idxD) &&
        ((itA.product_id && itD.product_id && itA.product_id === itD.product_id) ||
          (keyA && normKey(itD.name) === keyA))
    );

    // Si se renombró en la misma posición y la cantidad de filas es igual
    if (matchIdx === -1 && antes.length === despues.length && !usadosDespues.has(idxA)) {
      matchIdx = idxA;
    }

    const qA = Number(itA.qty) || 0;
    const uA = (itA.unit || 'UND').toUpperCase();
    const pA = precioUnitarioUsdDeItem(itA);
    const subA = subtotalUsdDeItem(itA);

    if (matchIdx === -1) {
      // Eliminado
      cambios.push({
        accion: 'eliminado',
        nombre: itA.name || 'Ítem sin nombre',
        antes: { qty: qA, unit: uA, priceUsd: pA, subtotalUsd: subA, supplier: itA.supplier_name },
        resumen: `Quitó «${itA.name}» (${qA} ${uA} × ${fmtUsd(pA)} = ${fmtUsd(subA)})`,
      });
    } else {
      usadosDespues.add(matchIdx);
      const itD = despues[matchIdx];
      const qD = Number(itD.qty) || 0;
      const uD = (itD.unit || 'UND').toUpperCase();
      const pD = precioUnitarioUsdDeItem(itD);
      const subD = subtotalUsdDeItem(itD);
      const nombreCambio = normKey(itA.name) !== normKey(itD.name);
      const qtyCambio = Math.abs(qA - qD) > 0.0001 || uA !== uD;
      const priceCambio = Math.abs(pA - pD) > 0.005 || Math.abs(subA - subD) > 0.005;
      const supCambio = normKey(itA.supplier_name) !== normKey(itD.supplier_name) && Boolean(itA.supplier_name || itD.supplier_name);
      const notaCambio = normKey(itA.note) !== normKey(itD.note) && Boolean(textoCampoCabecera(itA.note) || textoCampoCabecera(itD.note));
      const exentoCambio = Boolean(itA.exento) !== Boolean(itD.exento);

      if (nombreCambio || qtyCambio || priceCambio || supCambio || notaCambio || exentoCambio) {
        const partes: string[] = [];
        if (nombreCambio) partes.push(`nombre «${itA.name}» → «${itD.name}»`);
        if (qtyCambio) partes.push(`cantidad ${qA} ${uA} → ${qD} ${uD}`);
        if (priceCambio) partes.push(`precio ${fmtUsd(pA)} → ${fmtUsd(pD)} c/u (subtotal ${fmtUsd(subA)} → ${fmtUsd(subD)})`);
        if (supCambio) partes.push(`proveedor «${itA.supplier_name || 'Sin asignar'}» → «${itD.supplier_name || 'Sin asignar'}»`);
        if (notaCambio) {
          partes.push(
            `descripción/nota «${recortarCampoCabecera(textoCampoCabecera(itA.note))}» → «${recortarCampoCabecera(textoCampoCabecera(itD.note))}»`,
          );
        }
        if (exentoCambio) partes.push(itD.exento ? 'marcado Exento de IVA' : 'marcado Gravado con IVA');

        cambios.push({
          accion: 'modificado',
          nombre: itD.name || itA.name || 'Ítem',
          antes: { qty: qA, unit: uA, priceUsd: pA, subtotalUsd: subA, supplier: itA.supplier_name },
          despues: { qty: qD, unit: uD, priceUsd: pD, subtotalUsd: subD, supplier: itD.supplier_name },
          resumen: `Modificó «${itD.name || itA.name}»: ${partes.join(' · ')}`,
        });
      }
    }
  });

  // 2. Ítems en "despues" que no estaban en "antes" -> Agregados
  despues.forEach((itD, idxD) => {
    if (usadosDespues.has(idxD)) return;
    const qD = Number(itD.qty) || 0;
    const uD = (itD.unit || 'UND').toUpperCase();
    const pD = precioUnitarioUsdDeItem(itD);
    const subD = subtotalUsdDeItem(itD);
    cambios.push({
      accion: 'agregado',
      nombre: itD.name || 'Nuevo ítem',
      despues: { qty: qD, unit: uD, priceUsd: pD, subtotalUsd: subD, supplier: itD.supplier_name },
      resumen: `Agregó «${itD.name}» (${qD} ${uD} × ${fmtUsd(pD)} = ${fmtUsd(subD)})`,
    });
  });

  const ivaCambio =
    params.ivaAntes != null &&
    params.ivaDespues != null &&
    Number(params.ivaAntes) !== Number(params.ivaDespues);

  const hayCambios = cambios.length > 0 || ivaCambio || Math.abs(montoAntesUsd - montoDespuesUsd) >= 0.01;

  const frases = cambios.map((c) => c.resumen);
  if (ivaCambio) {
    frases.push(`IVA ajustado de ${Number(params.ivaAntes || 0)}% a ${Number(params.ivaDespues || 0)}%`);
  }
  if (Math.abs(montoAntesUsd - montoDespuesUsd) >= 0.01) {
    frases.push(`Monto total pasó de ${fmtUsd(montoAntesUsd)} a ${fmtUsd(montoDespuesUsd)} USD`);
  }
  if (params.motivo && params.motivo.trim()) {
    frases.push(`Motivo: ${params.motivo.trim()}`);
  }

  const resumenDetalle =
    frases.length > 0
      ? `${params.autor} desde ${params.modulo}: ${frases.join(' · ')}.`
      : `${params.autor} actualizó los ítems en ${params.modulo}.`;

  return {
    hayCambios,
    huboCambios: hayCambios,
    cambiosItems: cambios,
    cambios,
    montoAntesUsd,
    montoAntes: montoAntesUsd,
    montoDespuesUsd,
    montoDespues: montoDespuesUsd,
    resumenDetalle,
    resumenTexto: resumenDetalle,
  };
}

// ── 4. Resolución de Trazabilidad Completa (Requerimientos <-> Por Pagar) ────

export interface TrazabilidadPorPagar {
  req: InventoryRequirement | null;
  reqVinculado: InventoryRequirement | null;
  items: RequirementLine[];
  reqCode: string | null;
  tituloReq: string | null;
  solicitadoPor: string;
  registradoPor: string | null;
  autorizadoPor: string | null;
  responsableAlmacen: string | null;
  motorizadoNombre: string | null;
  fechaSolicitudIso: string | null;
  fechaSolicitudSoloDia: string | null;
  fechaHoraSolicitudTexto: string;
  destinoTexto: string | null; // SIEMPRE incluye código + nombre + PLACA si es maquinaria/vehículo
  areaTexto: string | null;
  frenteTexto: string | null;
  empresaNombre: string;
  empresaPagadoraNombre: string | null;
  proveedorNombre: string;
  enviadoPorPagarPor: string;
  fechaEnviadoPorPagarIso: string | null;
  fechaEnvioSoloDia: string | null;
  fechaHoraEnviadoPorPagarTexto: string;
  aprobadoGerenciaPor: string | null;
  fechaHoraAprobadoGerenciaTexto: string | null;
  modificacionesItemsCount: number;
  almacenEstado: 'entrega_directa' | 'retirado' | 'recibido' | 'pendiente_entrega' | null;
  almacenTexto: string | null;
  notaReqLimpia: string | null;
  pagadoPor?: string | null;
  salidaInmediata?: boolean | null;
}

function normDestinoStr(s?: string | null): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const machinesDestinoIdxCache = new WeakMap<
  readonly Machinery[],
  { byId: Map<string, Machinery>; list: Array<{ m: Machinery; codeN: string; plateN: string }> }
>();
const vehiclesDestinoIdxCache = new WeakMap<
  readonly Vehicle[],
  { byId: Map<string, Vehicle>; list: Array<{ v: Vehicle; codeN: string; plateN: string }> }
>();
const reqsTrazaIdxCache = new WeakMap<
  readonly InventoryRequirement[],
  { byId: Map<string, InventoryRequirement>; byCodeUpper: Map<string, InventoryRequirement> }
>();
const ordersTrazaIdxCache = new WeakMap<readonly PurchaseOrder[], Map<string, PurchaseOrder>>();
const suppliersTrazaIdxCache = new WeakMap<readonly Supplier[], Map<string, Supplier>>();

function getMachinesDestinoIdx(machines: readonly Machinery[]) {
  const hit = machinesDestinoIdxCache.get(machines);
  if (hit) return hit;
  const byId = new Map<string, Machinery>();
  const list: Array<{ m: Machinery; codeN: string; plateN: string }> = [];
  for (const m of machines) {
    if (m.id) byId.set(m.id, m);
    list.push({ m, codeN: normDestinoStr(m.code), plateN: normDestinoStr(m.plate) });
  }
  const built = { byId, list };
  machinesDestinoIdxCache.set(machines, built);
  return built;
}

function getVehiclesDestinoIdx(vehicles: readonly Vehicle[]) {
  const hit = vehiclesDestinoIdxCache.get(vehicles);
  if (hit) return hit;
  const byId = new Map<string, Vehicle>();
  const list: Array<{ v: Vehicle; codeN: string; plateN: string }> = [];
  for (const v of vehicles) {
    if (v.id) byId.set(v.id, v);
    list.push({ v, codeN: normDestinoStr((v as any).code || v.name), plateN: normDestinoStr(v.plate) });
  }
  const built = { byId, list };
  vehiclesDestinoIdxCache.set(vehicles, built);
  return built;
}

function getReqsTrazaIdx(requirements: readonly InventoryRequirement[]) {
  const hit = reqsTrazaIdxCache.get(requirements);
  if (hit) return hit;
  const byId = new Map<string, InventoryRequirement>();
  const byCodeUpper = new Map<string, InventoryRequirement>();
  for (const r of requirements) {
    if (r.id) byId.set(r.id, r);
    const cu = String(r.code || '').toUpperCase();
    if (cu && !byCodeUpper.has(cu)) byCodeUpper.set(cu, r);
  }
  const built = { byId, byCodeUpper };
  reqsTrazaIdxCache.set(requirements, built);
  return built;
}

function getOrdersTrazaIdx(orders: readonly PurchaseOrder[]) {
  const hit = ordersTrazaIdxCache.get(orders);
  if (hit) return hit;
  const byId = new Map<string, PurchaseOrder>();
  for (const o of orders) {
    if (o.id) byId.set(o.id, o);
  }
  ordersTrazaIdxCache.set(orders, byId);
  return byId;
}

function getSuppliersTrazaIdx(suppliers: readonly Supplier[]) {
  const hit = suppliersTrazaIdxCache.get(suppliers);
  if (hit) return hit;
  const byId = new Map<string, Supplier>();
  for (const s of suppliers) {
    if (s.id) byId.set(s.id, s);
  }
  suppliersTrazaIdxCache.set(suppliers, byId);
  return byId;
}

/**
 * Enriquecedor que garantiza que si el texto de destino menciona una maquinaria o vehículo,
 * SIEMPRE lleve también su PLACA / Serial (cumpliendo la regla estricta de GEMINI.md).
 */
export function enriquecerDestinoConPlaca(
  textoBase: string | null | undefined,
  machines?: readonly Machinery[] | null,
  vehicles?: readonly Vehicle[] | null
): string {
  const raw = String(textoBase ?? '').trim();
  if (!raw) return '';

  const rawNorm = normDestinoStr(raw);
  // Si el texto ya trae explícitamente una placa ("placa: ..."), no agregar otra placa distinta encima
  if (rawNorm.includes('placa:') || rawNorm.includes('[placa')) {
    return raw;
  }

  if (Array.isArray(machines) && machines.length > 0) {
    const mIdx = getMachinesDestinoIdx(machines);
    for (const { m, codeN, plateN } of mIdx.list) {
      if (
        (codeN && codeN.length >= 3 && rawNorm.includes(codeN)) ||
        (plateN && plateN.length >= 4 && rawNorm.includes(plateN))
      ) {
        const lbl = machineLabel(m);
        if (m.plate && !rawNorm.includes(plateN)) {
          return `${raw} [Placa: ${m.plate}]`;
        }
        return raw || lbl;
      }
    }
  }

  if (Array.isArray(vehicles) && vehicles.length > 0) {
    const vIdx = getVehiclesDestinoIdx(vehicles);
    for (const { v, codeN, plateN } of vIdx.list) {
      if (
        (codeN && codeN.length >= 3 && rawNorm.includes(codeN)) ||
        (plateN && plateN.length >= 4 && rawNorm.includes(plateN))
      ) {
        if (v.plate && !rawNorm.includes(plateN)) {
          return `${raw} [Placa: ${v.plate}]`;
        }
        return raw;
      }
    }
  }

  return raw;
}

export function extraerDestinoDeRequerimiento(
  r?: Partial<InventoryRequirement> | null,
  machines?: readonly Machinery[] | null,
  vehicles?: readonly Vehicle[] | null
): string | null {
  if (!r) return null;
  let dest = '';
  const despacho = extraerDespacho(r as InventoryRequirement);
  const extraerDespuesDeUltimoPara = (txt: string): string => {
    const idx = txt.toLowerCase().lastIndexOf(' para ');
    if (idx >= 0) return txt.slice(idx + 6).trim();
    if (txt.toLowerCase().startsWith('para ')) return txt.slice(5).trim();
    return '';
  };
  if (despacho?.maquinariaCodigo) {
    dest = `${despacho.maquinariaCodigo}${despacho.maquinariaPlaca ? ` [Placa: ${despacho.maquinariaPlaca}]` : ''}`;
  } else if (r.title && /\bpara\s+/i.test(r.title)) {
    dest = extraerDespuesDeUltimoPara(r.title);
  } else if (r.observaciones && /\bpara\s+/i.test(r.observaciones)) {
    const primeraLinea = r.observaciones.split('\n')[0] || '';
    if (/\bpara\s+/i.test(primeraLinea)) {
      dest = extraerDespuesDeUltimoPara(primeraLinea);
    }
  } else if (r.destino_tipo === 'maquinaria') {
    dest = 'Maquinaria';
  } else if (r.destino_tipo === 'vehiculo') {
    dest = 'Vehículo';
  } else if (r.area) {
    dest = r.area;
  }

  // Limpiar cualquier tag accidental al final del destino
  dest = dest.replace(/\[[^\]]*\]/g, (m) => (m.toLowerCase().includes('placa') || m.toLowerCase().includes('serial') ? m : '')).trim();
  if (!dest) return null;
  return enriquecerDestinoConPlaca(dest, machines, vehicles);
}

export function resolverRequerimientoVinculadoACuenta(
  c: Partial<Cuenta> | null | undefined,
  requirements?: readonly InventoryRequirement[] | null,
  orders?: readonly PurchaseOrder[] | null
): InventoryRequirement | null {
  if (!c || !Array.isArray(requirements) || requirements.length === 0) return null;
  const reqIdx = getReqsTrazaIdx(requirements);
  if (c.inventory_requirement_id) {
    const byId = reqIdx.byId.get(c.inventory_requirement_id);
    if (byId) return byId;
  }
  if (c.order_id) {
    const directReq = reqIdx.byId.get(c.order_id);
    if (directReq) return directReq;
    if (Array.isArray(orders) && orders.length > 0) {
      const ord = getOrdersTrazaIdx(orders).get(c.order_id);
      if (ord?.inventory_requirement_id) {
        const byOrd = reqIdx.byId.get(ord.inventory_requirement_id);
        if (byOrd) return byOrd;
      }
    }
  }
  const haystack = `${c.documento || ''} ${c.concepto || ''} ${c.nota || ''}`;
  if (haystack.includes('REQ-') || haystack.includes('req-')) {
    const matchCode = haystack.match(/\b(REQ-\d+)\b/i);
    if (matchCode) {
      const codeUp = matchCode[1].toUpperCase();
      const byCode = reqIdx.byCodeUpper.get(codeUp);
      if (byCode) return byCode;
    }
  }
  return null;
}

export interface OpcionesTrazabilidadPorPagar {
  cuenta?: Partial<Cuenta>;
  requirements?: readonly InventoryRequirement[] | null;
  orders?: readonly PurchaseOrder[] | null;
  companies?: readonly Company[] | null;
  suppliers?: readonly Supplier[] | null;
  machines?: readonly Machinery[] | null;
  machinery?: readonly Machinery[] | null;
  vehicles?: readonly Vehicle[] | null;
  usuariosMap?: ReadonlyMap<string, string> | null;
  contraparteFallback?: string;
  empresaNombreFallback?: string;
}

export function resolverTrazabilidadPorPagar(
  arg1: Partial<Cuenta> | OpcionesTrazabilidadPorPagar,
  arg2?: OpcionesTrazabilidadPorPagar
): TrazabilidadPorPagar {
  const esFirmaDosArgs =
    arg2 !== undefined ||
    (arg1 && typeof arg1 === 'object' && !('cuenta' in arg1));
  const cuenta: Partial<Cuenta> = esFirmaDosArgs
    ? ((arg1 as Partial<Cuenta>) || {})
    : ((arg1 as OpcionesTrazabilidadPorPagar)?.cuenta || {});
  const params: OpcionesTrazabilidadPorPagar = esFirmaDosArgs
    ? (arg2 || {})
    : ((arg1 as OpcionesTrazabilidadPorPagar) || {});

  const { requirements, orders, companies, suppliers, vehicles, usuariosMap } = params;
  const machines = params.machines || params.machinery || null;

  const req = resolverRequerimientoVinculadoACuenta(cuenta, requirements, orders);
  const ord =
    cuenta?.order_id && Array.isArray(orders) && orders.length > 0
      ? getOrdersTrazaIdx(orders).get(cuenta.order_id) || null
      : null;

  const userFromId = (id?: string | null) => (id && usuariosMap ? usuariosMap.get(String(id)) || null : null);

  const metaContado = extraerContadoMeta(cuenta?.nota);

  // 1. Solicitado por y Registrado por
  const solicitadoPor =
    req?.solicitante_nombre?.trim() ||
    req?.requested_by_name?.trim() ||
    metaContado?.autorizadoPor?.trim() ||
    metaContado?.pagadoPor?.trim() ||
    userFromId(req?.requested_by) ||
    userFromId(cuenta?.created_by) ||
    'Departamento de Compras';

  const registradoPorRaw =
    req?.requested_by_name?.trim() ||
    userFromId(req?.requested_by) ||
    userFromId(cuenta?.created_by) ||
    null;

  const registradoPor =
    registradoPorRaw && registradoPorRaw.toLowerCase() !== solicitadoPor.toLowerCase()
      ? registradoPorRaw
      : registradoPorRaw;

  // 2. Fecha y hora de solicitud
  const fechaSolicitudIso = req?.created_at || ord?.created_at || cuenta?.created_at || cuenta?.fecha_emision || null;
  const fechaSolicitudSoloDia = toLocalYMD(fechaSolicitudIso) || null;
  const fechaHoraSolicitudTexto = fmtFechaHora(fechaSolicitudIso);

  // 3. Destino (para quién es) + Área + Empresa
  let destinoTexto = extraerDestinoDeRequerimiento(req, machines, vehicles);
  if (!destinoTexto && cuenta?.machinery_id && Array.isArray(machines) && machines.length > 0) {
    const mObj = getMachinesDestinoIdx(machines).byId.get(cuenta.machinery_id);
    if (mObj) destinoTexto = etiquetaMaquinariaConPlaca(mObj);
  }
  if (!destinoTexto && cuenta?.vehicle_id && Array.isArray(vehicles) && vehicles.length > 0) {
    const vObj = getVehiclesDestinoIdx(vehicles).byId.get(cuenta.vehicle_id);
    if (vObj) destinoTexto = etiquetaVehiculoConPlaca(vObj);
  }
  if (!destinoTexto && cuenta?.concepto && cuenta.concepto.includes('para ')) {
    destinoTexto = enriquecerDestinoConPlaca(
      cuenta.concepto.split('para ').slice(1).join('para ').trim(),
      machines,
      vehicles
    );
  }
  if (!destinoTexto && metaContado?.frente) {
    destinoTexto = metaContado.frente;
  }

  const areaTexto = req?.area?.trim() || metaContado?.frente?.trim() || null;
  const frenteTexto = (req as any)?.frente_nombre?.trim() || metaContado?.frente?.trim() || null;

  let empresaNombre = params.empresaNombreFallback || '';
  if (!empresaNombre && companies && companies.length > 0 && cuenta) {
    const empCta = resolverEmpresaDeCuenta(cuenta as Cuenta, {
      companies: companies as Company[],
      requirements: (requirements as InventoryRequirement[]) || [],
      orders: (orders as PurchaseOrder[]) || [],
    });
    empresaNombre = empCta.name;
  }
  if (!empresaNombre && req && companies) {
    const empReq = resolverEmpresaRequerimiento(req, companies as Company[]);
    if (empReq.id !== ID_SIN_EMPRESA_REQ) empresaNombre = empReq.name;
  }
  if (!empresaNombre) empresaNombre = 'Sin empresa asignada';

  const supIdx = suppliers && suppliers.length > 0 ? getSuppliersTrazaIdx(suppliers) : null;
  const proveedorNombre =
    params.contraparteFallback ||
    (cuenta?.supplier_id && supIdx ? supIdx.get(cuenta.supplier_id)?.name : null) ||
    (req?.supplier_id && supIdx ? supIdx.get(req.supplier_id)?.name : null) ||
    cuenta?.contraparte ||
    'Proveedor';

  // 4. Quién lo envió a Por Pagar y en qué fecha/hora
  const envioCta = extraerEnvioCxp(cuenta?.nota);
  const envioReq = extraerEnvioCxp(req?.observaciones);
  const envioInfo = envioCta || envioReq;
  const apCta = extraerAprobacionCxp(cuenta?.nota);
  const apReq = extraerAprobacionCxp(req?.observaciones);
  const apInfo = apCta?.estado === 'aprobado' ? apCta : apReq?.estado === 'aprobado' ? apReq : apCta || apReq || null;

  const enviadoPorPagarPor =
    envioInfo?.enviadoPor ||
    req?.decided_by_name?.trim() ||
    userFromId(req?.decided_by) ||
    userFromId(cuenta?.created_by) ||
    'Compras / Administración';

  const fechaEnviadoPorPagarIso =
    envioInfo?.fecha ||
    req?.decided_at ||
    (apCta?.estado === 'pendiente' ? apCta.fecha : null) ||
    (apReq?.estado === 'pendiente' ? apReq.fecha : null) ||
    cuenta?.created_at ||
    cuenta?.fecha_emision ||
    null;

  const fechaEnvioSoloDia = toLocalYMD(fechaEnviadoPorPagarIso) || null;
  const fechaHoraEnviadoPorPagarTexto = fmtFechaHora(fechaEnviadoPorPagarIso);

  const aprobadoGerenciaPor =
    apInfo?.estado === 'aprobado' ? apInfo.aprobadoPor || 'Gerencia General' : null;
  const fechaHoraAprobadoGerenciaTexto =
    apInfo?.estado === 'aprobado' && apInfo.fecha ? fmtFechaHora(apInfo.fecha) : null;

  const evReq = extraerEventosHistorial(req?.observaciones);
  const evCta = extraerEventosHistorial(cuenta?.nota);
  const modsIds = new Set<string>();
  [...evReq, ...evCta].forEach((ev) => {
    if (ev.tipo === 'items_modificados') modsIds.add(ev.id);
  });

  const itemsResueltos: RequirementLine[] =
    req && Array.isArray(req.items)
      ? req.items
      : ord && Array.isArray((ord as any).items)
        ? (ord as any).items
        : [];

  let almacenEstado: TrazabilidadPorPagar['almacenEstado'] = null;
  let almacenTexto: string | null = null;
  if (req) {
    const obsReq = String(req.observaciones || '');
    const mDirecta = obsReq.match(/\[ENTREGA_DIRECTA:\s*([^\]]+)\]/i);
    const mDesp = obsReq.match(/\[DESPACHO\s+ALMACEN:\s*([^\]]+)\]/i);
    if (mDirecta && mDirecta[1]) {
      almacenEstado = 'entrega_directa';
      const rec = mDirecta[1].match(/Receptor:\s*([^|]+)/i)?.[1]?.trim();
      almacenTexto = rec ? `🚚 Entrega directa a ${rec}` : '🚚 Entrega directa en campo';
    } else if (mDesp && mDesp[1] && /Estado:\s*retirado/i.test(mDesp[1])) {
      almacenEstado = 'retirado';
      const retPor = mDesp[1].match(/RetiradoPor:\s*([^|]+)/i)?.[1]?.trim();
      almacenTexto = retPor ? `📦 Retirado de Almacén por ${retPor}` : '📦 Retirado de Almacén';
    } else if (req.status === 'recibido') {
      almacenEstado = 'recibido';
      almacenTexto = '📦 Recibido en Almacén (disponible)';
    } else {
      almacenEstado = 'pendiente_entrega';
      almacenTexto = '⏳ Pendiente de entrega en Almacén';
    }
  } else if (metaContado?.salidaInmediata === true) {
    almacenEstado = 'entrega_directa';
    almacenTexto = '⚡ Entró y salió del inventario (consumido en destino)';
  } else if (metaContado?.salidaInmediata === false) {
    almacenEstado = 'recibido';
    almacenTexto = '📦 Cargado al stock disponible de Almacén';
  }

  const notaReqPartes = [
    req?.note?.trim() || '',
    limpiarTextoCompraSinEtiquetas(req?.observaciones),
  ].filter(Boolean);
  const notaReqLimpia = notaReqPartes.length > 0 ? Array.from(new Set(notaReqPartes)).join(' · ') : null;

  return {
    req,
    reqVinculado: req,
    items: itemsResueltos,
    reqCode: req?.code || (cuenta?.documento?.startsWith('REQ-') ? cuenta.documento : null),
    tituloReq: req?.title || cuenta?.concepto || null,
    solicitadoPor,
    registradoPor,
    autorizadoPor: req?.autorizado_nombre?.trim() || metaContado?.autorizadoPor?.trim() || null,
    pagadoPor: metaContado?.pagadoPor?.trim() || null,
    salidaInmediata: metaContado?.salidaInmediata ?? null,
    responsableAlmacen: req?.responsable_nombre?.trim() || null,
    motorizadoNombre: req?.motorizado_nombre?.trim() || null,
    fechaSolicitudIso,
    fechaSolicitudSoloDia,
    fechaHoraSolicitudTexto,
    destinoTexto,
    areaTexto,
    frenteTexto,
    empresaNombre,
    empresaPagadoraNombre: req?.empresa_pagadora_nombre?.trim() || null,
    proveedorNombre,
    enviadoPorPagarPor,
    fechaEnviadoPorPagarIso,
    fechaEnvioSoloDia,
    fechaHoraEnviadoPorPagarTexto,
    aprobadoGerenciaPor,
    fechaHoraAprobadoGerenciaTexto,
    modificacionesItemsCount: modsIds.size,
    almacenEstado,
    almacenTexto,
    notaReqLimpia,
  };
}

// ── 5. Reconstrucción de la Línea de Tiempo de un Expediente ─────────────────

const NOMBRES_AUTOR_GENERICOS = new Set([
  '',
  'usuario',
  'usuario autorizado',
  'tesoreria',
  'tesorería',
  'tesoreria / por pagar',
  'tesorería / por pagar',
  'por pagar',
  'cuentas por pagar',
  'analista de compras',
  'compras / administracion',
  'compras / administración',
  'departamento de compras',
  'compras',
  'administracion',
  'administración',
  'gerencia general',
  'gerencia / compras',
  'gerencia',
  'almacen',
  'almacén',
  'solicitante',
  'personal de campo',
  'requerimientos',
  'solicitudes',
  'sin usuario',
  'sin usuario (registro antiguo)',
]);

export function esAutorGenericoCompra(nombre?: string | null): boolean {
  const limpio = String(nombre ?? '')
    .trim()
    .toLowerCase();
  if (!limpio) return true;
  return NOMBRES_AUTOR_GENERICOS.has(limpio);
}

function grupoEquivalenteTipo(t: TipoEventoCompra): string {
  switch (t) {
    case 'pago_completado':
    case 'pagado_completo':
      return 'G_PAGO_COMPLETO';
    case 'abono_registrado':
    case 'pago_registrado':
      return 'G_ABONO';
    case 'aprobado_gerencia_cxp':
    case 'aprobacion_gerencial':
      return 'G_APROB_CXP';
    case 'factura_registrada':
    case 'factura_adjuntada':
      return 'G_FACTURA';
    case 'reabierto':
    case 'reabierto_pendiente':
      return 'G_REABIERTO';
    case 'solicitud_creada':
    case 'req_creado':
      return 'G_CREADO';
    default:
      return t;
  }
}

export function construirTimelineExpediente(params: {
  req?: InventoryRequirement | null;
  cuenta?: Partial<Cuenta> | null;
  abonos?: readonly CuentaAbono[] | null;
  companies?: readonly Company[] | null;
  suppliers?: readonly Supplier[] | null;
  machines?: readonly Machinery[] | null;
  machinery?: readonly Machinery[] | null;
  vehicles?: readonly Vehicle[] | null;
  usuariosMap?: ReadonlyMap<string, string> | null;
  auditLogs?: readonly AuditLog[] | null;
}): EventoHistorialCompra[] {
  const { req, cuenta, abonos, companies, suppliers, vehicles, usuariosMap, auditLogs } = params;
  const machines = params.machines || params.machinery || null;
  const mapaEventos = new Map<string, EventoHistorialCompra>();

  const resolverAutor = (id?: string | null, nombreCandidato?: string | null): string | null => {
    const idTrim = id ? String(id).trim() : '';
    const deMapa = idTrim && usuariosMap ? usuariosMap.get(idTrim)?.trim() || null : null;
    const cand = String(nombreCandidato ?? '').trim();
    if (deMapa && (esAutorGenericoCompra(cand) || cand.includes('@'))) {
      return deMapa;
    }
    if (cand && !esAutorGenericoCompra(cand)) {
      return cand;
    }
    return deMapa || null;
  };

  // Filtrar filas de auditoría (`audit_log`) pertenecientes a este expediente (ordenadas cronológicamente)
  const abonoIds = new Set((abonos || []).map((a) => String(a.id)));
  const logsOrdenados = Array.isArray(auditLogs)
    ? auditLogs
        .filter(
          (l) =>
            (req?.id && l.table_name === 'inventory_requirements' && l.row_id === req.id) ||
            (cuenta?.id && l.table_name === 'cuentas' && l.row_id === cuenta.id) ||
            (l.table_name === 'cuenta_abonos' &&
              ((l.row_id && abonoIds.has(String(l.row_id))) ||
                (cuenta?.id &&
                  ((l.changes as any)?.cuenta_id === cuenta.id ||
                    (l.changes as any)?.cuenta_id?.de === cuenta.id ||
                    (l.changes as any)?.cuenta_id?.a === cuenta.id))))
        )
        .slice()
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    : [];

  const logsReq = logsOrdenados.filter((l) => l.table_name === 'inventory_requirements');
  const logsCta = logsOrdenados.filter((l) => l.table_name === 'cuentas');
  const logsAbonos = logsOrdenados.filter((l) => l.table_name === 'cuenta_abonos');

  const autorDeLog = (log?: AuditLog | null): string | null => {
    if (!log) return null;
    return resolverAutor(log.user_id, log.user_name);
  };

  const tieneHoraExacta = (iso?: string | null): boolean => {
    if (!iso) return false;
    return /T\d{2}:\d{2}/.test(String(iso).trim()) || /\s\d{2}:\d{2}/.test(String(iso).trim());
  };

  const reqCode = req?.code || (cuenta?.documento?.startsWith('REQ-') ? cuenta.documento : null);
  const destinoTexto = extraerDestinoDeRequerimiento(req, machines, vehicles);
  const areaTexto = req?.area || null;
  const solicitanteNombre =
    req?.solicitante_nombre ||
    resolverAutor(req?.requested_by, req?.requested_by_name) ||
    'Personal de Campo';

  let empresaNombre = '';
  if (req && companies) {
    const empReq = resolverEmpresaRequerimiento(req, companies as Company[]);
    if (empReq.id !== ID_SIN_EMPRESA_REQ) empresaNombre = empReq.name;
  }
  if (!empresaNombre && cuenta && companies) {
    const empCta = resolverEmpresaDeCuenta(cuenta as Cuenta, {
      companies: companies as Company[],
      requirements: req ? [req] : [],
      orders: [],
    });
    empresaNombre = empCta.name;
  }

  const proveedorNombre =
    (cuenta?.supplier_id && suppliers ? suppliers.find((s) => s.id === cuenta.supplier_id)?.name : null) ||
    (req?.supplier_id && suppliers ? suppliers.find((s) => s.id === req.supplier_id)?.name : null) ||
    cuenta?.contraparte ||
    req?.items?.find((it) => it.supplier_name)?.supplier_name ||
    null;

  // 1. Cargar eventos explícitos guardados en [[HISTORIAL_COMPRA:...:FIN_HISTORIAL]]
  //    Deduplicando los que se guardan simultáneamente en `req.observaciones` y `cuenta.nota`.
  const explicitos = [
    ...extraerEventosHistorial(req?.observaciones),
    ...extraerEventosHistorial(cuenta?.nota),
  ];
  const llavesExplicitas = new Set<string>();
  explicitos.forEach((ev) => {
    const grp = grupoEquivalenteTipo(ev.tipo);
    const bucketTs = Math.floor((new Date(ev.at).getTime() || 0) / 5000);
    const dedupKey = `${grp}|${bucketTs}|${(ev.titulo || '').slice(0, 24)}`;
    if (mapaEventos.has(ev.id) || (bucketTs > 0 && llavesExplicitas.has(dedupKey))) return;
    llavesExplicitas.add(dedupKey);
    const byResuelto = resolverAutor(ev.byId, ev.by) || ev.by;
    mapaEventos.set(ev.id, {
      ...ev,
      by: byResuelto,
      reqId: ev.reqId || req?.id || cuenta?.inventory_requirement_id || null,
      reqCode: ev.reqCode || reqCode,
      cuentaId: ev.cuentaId || cuenta?.id || null,
      empresaNombre: ev.empresaNombre || empresaNombre || null,
      proveedorNombre: ev.proveedorNombre || proveedorNombre || null,
      solicitanteNombre: ev.solicitanteNombre || solicitanteNombre,
      destinoTexto: ev.destinoTexto || destinoTexto,
      areaTexto: ev.areaTexto || areaTexto,
    });
  });

  const tieneTipo = (...tipos: TipoEventoCompra[]) => {
    const gruposBuscados = new Set(tipos.map(grupoEquivalenteTipo));
    return Array.from(mapaEventos.values()).some(
      (e) => tipos.includes(e.tipo) || gruposBuscados.has(grupoEquivalenteTipo(e.tipo))
    );
  };

  // 1.b Reconstruir modificaciones de ítems históricas desde `audit_log` si no estaban en [[HISTORIAL_COMPRA]]
  logsReq.forEach((l) => {
    if (l.action !== 'UPDATE' || !l.changes?.items) return;
    const itemsDe = l.changes.items.de;
    const itemsA = l.changes.items.a;
    if (!Array.isArray(itemsDe) || !Array.isArray(itemsA)) return;
    const tsLog = new Date(l.at).getTime();
    const yaRegistrado = Array.from(mapaEventos.values()).some(
      (e) => e.tipo === 'items_modificados' && Math.abs(new Date(e.at).getTime() - tsLog) < 60000
    );
    if (yaRegistrado) return;
    const autorMod =
      autorDeLog(l) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      'Usuario';
    const diff = calcularDiffItemsCompra({
      itemsAntes: itemsDe,
      itemsDespues: itemsA,
      autor: autorMod,
      modulo: 'Requerimientos',
      ivaAntes: l.changes?.iva_alicuota?.de ?? req?.iva_alicuota ?? null,
      ivaDespues: l.changes?.iva_alicuota?.a ?? req?.iva_alicuota ?? null,
    });
    if (!diff.hayCambios || diff.cambiosItems.length === 0) return;
    const idAuditMod = `audit-items-${l.id}`;
    mapaEventos.set(idAuditMod, {
      id: idAuditMod,
      at: l.at,
      by: autorMod,
      byId: l.user_id,
      modulo: 'Requerimientos',
      tipo: 'items_modificados',
      titulo: `Modificación de ítems (${diff.cambiosItems.length} cambio${diff.cambiosItems.length === 1 ? '' : 's'})`,
      detalle: diff.resumenDetalle,
      montoAntesUsd: diff.montoAntesUsd,
      montoDespuesUsd: diff.montoDespuesUsd,
      cambiosItems: diff.cambiosItems,
      reqId: req?.id || null,
      reqCode,
      cuentaId: cuenta?.id || null,
      empresaNombre: empresaNombre || null,
      proveedorNombre,
      solicitanteNombre,
      destinoTexto,
      areaTexto,
    });
  });

  // 1.c Reconstruir ediciones de campos, notas, empresa, proveedor/beneficiario, comprobantes,
  //     facturas, condiciones, vencimiento y abonos desde `audit_log` (logsReq, logsCta, logsAbonos).
  const resolverNombreEmpresaPorId = (id?: string | null): string => {
    if (!id) return '';
    const clean = String(id).trim();
    if (!clean || clean === ID_SIN_EMPRESA_REQ || clean === '__sin_empresa__') return 'Sin empresa asignada';
    if (companies && companies.length > 0) {
      const c = companies.find((co) => co.id === clean);
      if (c?.name) return c.name;
    }
    return clean;
  };

  const resolverNombreProveedorPorId = (id?: string | null, contraparteFallback?: string | null): string => {
    const clean = id ? String(id).trim() : '';
    if (clean && suppliers && suppliers.length > 0) {
      const s = suppliers.find((su) => su.id === clean);
      if (s?.name) return s.name;
    }
    if (contraparteFallback && String(contraparteFallback).trim()) {
      return String(contraparteFallback).trim();
    }
    return clean ? clean : 'Sin proveedor / beneficiario';
  };

  [...logsReq, ...logsCta].forEach((l) => {
    if (l.action !== 'UPDATE' || !l.changes) return;
    const chg = l.changes as Record<string, { de: any; a: any }>;
    const esCuenta = l.table_name === 'cuentas';
    const moduloLog: ModuloEventoCompra = esCuenta ? 'Por Pagar' : 'Requerimientos';
    const autorLog =
      autorDeLog(l) ||
      resolverAutor(cuenta?.settled_by, null) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(cuenta?.created_by, null) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      'Usuario';

    const camposCab: CampoCabeceraCompra[] = [];
    const frasesExtra: string[] = [];
    let cambioEmpresa = false;
    let cambioProveedor = false;
    let cambioNota = false;
    let cambioRecibo = false;
    let cambioFactura = false;

    // Empresa directa en columna `company_id`
    if (chg.company_id) {
      const empA = resolverNombreEmpresaPorId(chg.company_id.de);
      const empD = resolverNombreEmpresaPorId(chg.company_id.a);
      if (empA.toLowerCase() !== empD.toLowerCase()) {
        cambioEmpresa = true;
        if (empA && empA !== 'Sin empresa asignada' && (!empD || empD === 'Sin empresa asignada')) {
          frasesExtra.push(`Empresa quitada: «${empA}» → «Sin empresa asignada»`);
        } else if ((!empA || empA === 'Sin empresa asignada') && empD && empD !== 'Sin empresa asignada') {
          frasesExtra.push(`Empresa asignada: «Sin empresa asignada» → «${empD}»`);
        } else {
          frasesExtra.push(`Empresa modificada: «${empA || 'Sin empresa'}» → «${empD || 'Sin empresa'}»`);
        }
      }
    }

    // Proveedor / Beneficiario (`supplier_id` o `contraparte`)
    if (chg.supplier_id || chg.contraparte) {
      const supIdA = chg.supplier_id ? chg.supplier_id.de : esCuenta ? cuenta?.supplier_id : req?.supplier_id;
      const supIdD = chg.supplier_id ? chg.supplier_id.a : esCuenta ? cuenta?.supplier_id : req?.supplier_id;
      const contraA = chg.contraparte ? chg.contraparte.de : esCuenta ? cuenta?.contraparte : null;
      const contraD = chg.contraparte ? chg.contraparte.a : esCuenta ? cuenta?.contraparte : null;
      const provA = resolverNombreProveedorPorId(supIdA, contraA);
      const provD = resolverNombreProveedorPorId(supIdD, contraD);
      if (provA.toLowerCase() !== provD.toLowerCase()) {
        cambioProveedor = true;
        frasesExtra.push(`Proveedor / Beneficiario: «${provA}» → «${provD}»`);
      }
    }

    if (chg.empresa_pagadora_nombre) {
      camposCab.push({
        etiqueta: 'Empresa pagadora',
        antes: chg.empresa_pagadora_nombre.de,
        despues: chg.empresa_pagadora_nombre.a,
      });
    }
    if (chg.concepto) {
      camposCab.push({ etiqueta: 'Concepto', antes: chg.concepto.de, despues: chg.concepto.a });
    }
    if (chg.title) {
      camposCab.push({ etiqueta: 'Título', antes: chg.title.de, despues: chg.title.a });
    }
    if (chg.documento) {
      camposCab.push({ etiqueta: 'Documento / Ref', antes: chg.documento.de, despues: chg.documento.a });
    }
    if (chg.monto && Math.abs(Number(chg.monto.de || 0) - Number(chg.monto.a || 0)) >= 0.01) {
      frasesExtra.push(
        `Monto: ${fmtUsd(Number(chg.monto.de || 0))} → ${fmtUsd(Number(chg.monto.a || 0))} USD`
      );
    }
    if (chg.iva_alicuota && !chg.items) {
      camposCab.push({
        etiqueta: 'Alícuota IVA (%)',
        antes: chg.iva_alicuota.de,
        despues: chg.iva_alicuota.a,
      });
    }
    if (chg.fecha_emision) {
      camposCab.push({
        etiqueta: 'Fecha de emisión',
        antes: chg.fecha_emision.de,
        despues: chg.fecha_emision.a,
      });
    }
    if (chg.fecha_vencimiento) {
      camposCab.push({
        etiqueta: 'Fecha de vencimiento',
        antes: chg.fecha_vencimiento.de,
        despues: chg.fecha_vencimiento.a,
      });
    }
    if (chg.prioridad) {
      camposCab.push({ etiqueta: 'Prioridad', antes: chg.prioridad.de, despues: chg.prioridad.a });
    }
    if (chg.plan_pago) {
      camposCab.push({
        etiqueta: 'Plan / Programación de pago',
        antes: chg.plan_pago.de,
        despues: chg.plan_pago.a,
      });
    }
    if (chg.condiciones_pago) {
      camposCab.push({
        etiqueta: 'Condiciones de pago',
        antes: chg.condiciones_pago.de,
        despues: chg.condiciones_pago.a,
      });
    }
    if (chg.solicitante_nombre) {
      camposCab.push({
        etiqueta: 'Solicitante',
        antes: chg.solicitante_nombre.de,
        despues: chg.solicitante_nombre.a,
      });
    }
    if (chg.autorizado_nombre) {
      camposCab.push({
        etiqueta: 'Autorizado por',
        antes: chg.autorizado_nombre.de,
        despues: chg.autorizado_nombre.a,
      });
    }
    if (chg.responsable_nombre) {
      camposCab.push({
        etiqueta: 'Responsable almacén',
        antes: chg.responsable_nombre.de,
        despues: chg.responsable_nombre.a,
      });
    }
    if (chg.motorizado_nombre) {
      camposCab.push({
        etiqueta: 'Motorizado / Comprador',
        antes: chg.motorizado_nombre.de,
        despues: chg.motorizado_nombre.a,
      });
    }
    if (chg.area) {
      camposCab.push({ etiqueta: 'Área / Departamento', antes: chg.area.de, despues: chg.area.a });
    }
    if (chg.note) {
      camposCab.push({ etiqueta: 'Nota técnica', antes: chg.note.de, despues: chg.note.a });
    }

    // Cambios dentro de `nota` (cuentas) u `observaciones` (requerimientos)
    const colTexto = chg.nota || chg.observaciones;
    if (colTexto) {
      const infoTxt = extraerCambiosLegiblesDeTextoCompra(colTexto.de, colTexto.a, companies);
      // Si ya reportamos cambio de empresa por `company_id`, evitar duplicar la frase de empresa
      infoTxt.frases.forEach((f) => {
        if (cambioEmpresa && f.startsWith('Empresa ')) return;
        frasesExtra.push(f);
      });
      if (infoTxt.cambioEmpresa) cambioEmpresa = true;
      if (infoTxt.cambioNota) cambioNota = true;
      if (infoTxt.cambioRecibo) cambioRecibo = true;
      if (infoTxt.cambioFactura) cambioFactura = true;
    }

    const todasFrases = [...frasesExtra, ...resumirCambiosCabeceraCompra(camposCab)];
    if (todasFrases.length === 0) return;

    const tsLog = new Date(l.at).getTime();
    // Si ya hay un evento explícito cercano (<60s) cuyo detalle ya cubre estos cambios
    // (o es el evento de pago/factura cuando lo único que cambió fue el recibo/factura), no duplicar
    const soloRecibo = cambioRecibo && todasFrases.length === 1;
    const soloFactura = cambioFactura && todasFrases.length === 1;
    const yaCubierto = Array.from(mapaEventos.values()).some((ev) => {
      if (Math.abs(new Date(ev.at).getTime() - tsLog) > 60000) return false;
      if (soloRecibo && (ev.tipo === 'pago_completado' || ev.tipo === 'pagado_completo')) return true;
      if (soloFactura && (ev.tipo === 'factura_registrada' || ev.tipo === 'factura_adjuntada')) return true;
      if (
        (ev.tipo === 'solicitud_editada' || ev.tipo === 'condicion_actualizada') &&
        todasFrases.every((f) => ev.detalle.includes(f.split(':')[0]))
      ) {
        return true;
      }
      return false;
    });
    if (yaCubierto) return;

    let tituloEdicion = esCuenta ? 'Datos editados en Por Pagar' : 'Datos editados en Requerimientos';
    let tipoEdicion: TipoEventoCompra = esCuenta ? 'condicion_actualizada' : 'solicitud_editada';
    if (cambioRecibo && todasFrases.length === 1) {
      tituloEdicion = 'Comprobante de pago actualizado';
      tipoEdicion = 'pago_completado';
    } else if (cambioFactura && todasFrases.length === 1) {
      tituloEdicion = 'Factura actualizada';
      tipoEdicion = 'factura_registrada';
    } else if (cambioEmpresa && cambioProveedor) {
      tituloEdicion = 'Empresa y Proveedor/Beneficiario modificados';
    } else if (cambioEmpresa) {
      tituloEdicion = todasFrases.some((f) => f.startsWith('Empresa quitada'))
        ? 'Empresa quitada del registro'
        : 'Empresa modificada';
    } else if (cambioProveedor) {
      tituloEdicion = 'Proveedor / Beneficiario modificado';
    } else if (cambioNota && todasFrases.length === 1) {
      tituloEdicion = todasFrases[0].startsWith('Nota eliminada') ? 'Nota eliminada' : 'Nota modificada';
    }

    const idAuditEdit = `audit-edit-${l.id}`;
    mapaEventos.set(idAuditEdit, {
      id: idAuditEdit,
      at: l.at,
      by: autorLog,
      byId: l.user_id,
      modulo: moduloLog,
      tipo: tipoEdicion,
      titulo: tituloEdicion,
      detalle: `${autorLog} en ${moduloLog}: ${todasFrases.join(' · ')}.`,
      montoAntesUsd: chg.monto ? Number(chg.monto.de || 0) : null,
      montoDespuesUsd: chg.monto ? Number(chg.monto.a || 0) : null,
      reqId: req?.id || cuenta?.inventory_requirement_id || null,
      reqCode,
      cuentaId: cuenta?.id || null,
      empresaNombre: empresaNombre || null,
      proveedorNombre,
      solicitanteNombre,
      destinoTexto,
      areaTexto,
    });
  });

  // 1.d Reconstruir ediciones o eliminaciones de abonos (`cuenta_abonos`) desde `audit_log`
  logsAbonos.forEach((l) => {
    if (l.action !== 'DELETE' && l.action !== 'UPDATE') return;
    const autorAbLog = autorDeLog(l) || 'Tesorería / Por Pagar';
    const tsLog = new Date(l.at).getTime();
    const yaExiste = Array.from(mapaEventos.values()).some(
      (ev) => Math.abs(new Date(ev.at).getTime() - tsLog) < 60000 && ev.detalle.toLowerCase().includes('abono')
    );
    if (yaExiste) return;

    if (l.action === 'DELETE') {
      const oldAb = (l.changes || {}) as any;
      const mto = Number(oldAb.monto || 0);
      const idDelAb = `audit-abono-del-${l.id}`;
      mapaEventos.set(idDelAb, {
        id: idDelAb,
        at: l.at,
        by: autorAbLog,
        byId: l.user_id,
        modulo: 'Por Pagar',
        tipo: 'reabierto_pendiente',
        titulo: `Abono eliminado (${fmtUsd(mto)})`,
        detalle: `${autorAbLog} eliminó un abono de ${fmtUsd(mto)} USD${oldAb.metodo ? ` (${oldAb.metodo})` : ''}${oldAb.referencia ? ` · Ref: ${oldAb.referencia}` : ''}.`,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    } else if (l.action === 'UPDATE' && l.changes) {
      const chgAb = l.changes as Record<string, { de: any; a: any }>;
      const camposAb: CampoCabeceraCompra[] = [];
      if (chgAb.monto) camposAb.push({ etiqueta: 'Monto abono', antes: chgAb.monto.de, despues: chgAb.monto.a });
      if (chgAb.metodo) camposAb.push({ etiqueta: 'Método', antes: chgAb.metodo.de, despues: chgAb.metodo.a });
      if (chgAb.referencia) camposAb.push({ etiqueta: 'Referencia', antes: chgAb.referencia.de, despues: chgAb.referencia.a });
      if (chgAb.fecha) camposAb.push({ etiqueta: 'Fecha', antes: chgAb.fecha.de, despues: chgAb.fecha.a });
      const resAb = resumirCambiosCabeceraCompra(camposAb);
      if (resAb.length > 0) {
        const idUpdAb = `audit-abono-upd-${l.id}`;
        mapaEventos.set(idUpdAb, {
          id: idUpdAb,
          at: l.at,
          by: autorAbLog,
          byId: l.user_id,
          modulo: 'Por Pagar',
          tipo: 'condicion_actualizada',
          titulo: 'Abono modificado',
          detalle: `${autorAbLog} modificó un abono: ${resAb.join(' · ')}.`,
          reqId: req?.id || cuenta?.inventory_requirement_id || null,
          reqCode,
          cuentaId: cuenta?.id || null,
          empresaNombre: empresaNombre || null,
          proveedorNombre,
          solicitanteNombre,
          destinoTexto,
          areaTexto,
        });
      }
    }
  });

  // 2. Síntesis automática de hitos para todos los registros (históricos y actuales)
  if (req) {
    const esSol = esSolicitudDeCompra(req);
    if (!tieneTipo('solicitud_creada', 'req_creado')) {
      const logCreate = logsReq.find((l) => l.action === 'INSERT') || null;
      const autorCreate =
        resolverAutor(req.requested_by, req.requested_by_name) ||
        autorDeLog(logCreate) ||
        req.solicitante_nombre ||
        'Solicitante';
      const fechaCreate =
        (tieneHoraExacta(req.created_at) ? req.created_at : null) ||
        logCreate?.at ||
        req.created_at;
      const itemsResumen = (req.items || [])
        .slice(0, 4)
        .map((it) => `${it.qty} ${it.unit || 'UND'} ${it.name}`)
        .join(', ');
      const masItems = (req.items?.length || 0) > 4 ? ` (+${req.items.length - 4} más)` : '';
      const idCreacion = `syn-create-${req.id}`;
      mapaEventos.set(idCreacion, {
        id: idCreacion,
        at: fechaCreate,
        by: autorCreate,
        byId: req.requested_by || logCreate?.user_id || null,
        modulo: esSol ? 'Solicitudes' : 'Requerimientos',
        tipo: esSol ? 'solicitud_creada' : 'req_creado',
        titulo: esSol ? 'Solicitud de compra creada' : 'Requerimiento de compra registrado',
        detalle: `Solicitado por ${solicitanteNombre}${autorCreate && autorCreate !== solicitanteNombre ? ` (registró: ${autorCreate})` : ''}${destinoTexto ? ` · Para: ${destinoTexto}` : ''}${areaTexto ? ` · Área: ${areaTexto}` : ''}. Renglones (${req.items?.length || 0}): ${itemsResumen}${masItems}.`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }

    if (esSol && estaSolicitudConvertidaEnRequerimiento(req) && !tieneTipo('convertido_req')) {
      const logConv =
        logsReq.find(
          (l) =>
            l.action === 'UPDATE' &&
            (String(l.changes?.observaciones?.a || '').includes('CONVERTIDA_REQ') ||
              (Array.isArray(l.changes?.items?.a) &&
                l.changes.items.a.some((it: any) => Number(it?.price_usd || it?.est_price) > 0)))
        ) || null;
      const idConv = `syn-conv-${req.id}`;
      const fechaConv =
        logConv?.at ||
        req.decided_at ||
        new Date(new Date(req.created_at).getTime() + 1000).toISOString();
      const autorConv =
        autorDeLog(logConv) ||
        resolverAutor(req.decided_by, req.decided_by_name) ||
        resolverAutor(req.requested_by, req.requested_by_name) ||
        req.solicitante_nombre ||
        'Compras';
      mapaEventos.set(idConv, {
        id: idConv,
        at: fechaConv,
        by: autorConv,
        byId: logConv?.user_id || req.decided_by || null,
        modulo: 'Requerimientos',
        tipo: 'convertido_req',
        titulo: 'Convertida en Requerimiento oficial',
        detalle: `La solicitud ${reqCode || ''} pasó a la bandeja de Requerimientos para gestión de proveedor y precios (por ${autorConv}).`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }

    if (req.aclaratoria_motivo && req.aclaratoria_fecha_solicitud && !tieneTipo('aclaratoria_pedida')) {
      const logAcl =
        logsReq.find((l) => l.action === 'UPDATE' && l.changes?.aclaratoria_motivo?.a) || null;
      const autorAcl =
        resolverAutor(null, req.aclaratoria_solicitada_por) ||
        autorDeLog(logAcl) ||
        resolverAutor(req.decided_by, req.decided_by_name) ||
        'Compras';
      const idAcl = `syn-acl-ask-${req.id}`;
      mapaEventos.set(idAcl, {
        id: idAcl,
        at: req.aclaratoria_fecha_solicitud || logAcl?.at || req.created_at,
        by: autorAcl,
        modulo: 'Requerimientos',
        tipo: 'aclaratoria_pedida',
        titulo: 'Aclaratoria técnica solicitada',
        detalle: `Pregunta: ${req.aclaratoria_motivo}`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }

    if (req.aclaratoria_respuesta && req.aclaratoria_fecha_respuesta && !tieneTipo('aclaratoria_respondida')) {
      const logAclRes =
        logsReq.find((l) => l.action === 'UPDATE' && l.changes?.aclaratoria_respuesta?.a) || null;
      const autorAclRes = autorDeLog(logAclRes) || solicitanteNombre;
      const idAclRes = `syn-acl-ans-${req.id}`;
      mapaEventos.set(idAclRes, {
        id: idAclRes,
        at: req.aclaratoria_fecha_respuesta || logAclRes?.at || req.created_at,
        by: autorAclRes,
        modulo: 'Solicitudes',
        tipo: 'aclaratoria_respondida',
        titulo: 'Respuesta técnica registrada',
        detalle: `Respuesta: ${req.aclaratoria_respuesta}`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 3. Envío a Por Pagar
  const envInfo = extraerEnvioCxp(cuenta?.nota) || extraerEnvioCxp(req?.observaciones);
  if (
    !tieneTipo('enviado_por_pagar') &&
    (envInfo || (req && (req.status === 'aprobado' || req.status === 'esperando_recepcion' || req.status === 'recibido')) || cuenta)
  ) {
    const logEnvCta = logsCta.find((l) => l.action === 'INSERT') || null;
    const logEnvReq =
      logsReq.find(
        (l) =>
          l.action === 'UPDATE' &&
          (l.changes?.status?.a === 'aprobado' ||
            String(l.changes?.observaciones?.a || '').includes('ENVIADO_CXP'))
      ) || null;
    const fechaEnv =
      (tieneHoraExacta(envInfo?.fecha) ? envInfo?.fecha : null) ||
      logEnvReq?.at ||
      logEnvCta?.at ||
      (tieneHoraExacta(req?.decided_at) ? req?.decided_at : null) ||
      (tieneHoraExacta(cuenta?.created_at) ? cuenta?.created_at : null) ||
      envInfo?.fecha ||
      req?.decided_at ||
      cuenta?.created_at ||
      req?.created_at ||
      cuenta?.fecha_emision ||
      '';
    const enviadoPor =
      resolverAutor(envInfo?.enviadoPorId, envInfo?.enviadoPor) ||
      autorDeLog(logEnvReq) ||
      autorDeLog(logEnvCta) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(cuenta?.created_by, null) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      req?.solicitante_nombre ||
      'Analista de Compras';
    const montoTotal =
      cuenta?.monto != null && Number(cuenta.monto) > 0
        ? Number(cuenta.monto)
        : req
          ? calcularTotalConIvaUsd(req.items || [], (req as any).iva_alicuota)
          : 0;
    if (fechaEnv) {
      const idEnv = `syn-env-cxp-${req?.id || cuenta?.id}`;
      mapaEventos.set(idEnv, {
        id: idEnv,
        at: fechaEnv,
        by: enviadoPor,
        byId: envInfo?.enviadoPorId || logEnvReq?.user_id || logEnvCta?.user_id || req?.decided_by || cuenta?.created_by || null,
        modulo: 'Por Pagar',
        tipo: 'enviado_por_pagar',
        titulo: 'Enviado a Cuentas por Pagar',
        detalle: `Marcado para Por Pagar por ${enviadoPor}${proveedorNombre ? ` · Proveedor: ${proveedorNombre}` : ''}${montoTotal > 0 ? ` · Monto: ${fmtUsd(montoTotal)} USD` : ''}.`,
        montoDespuesUsd: montoTotal > 0 ? montoTotal : null,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 4. Autorización Gerencial en Por Pagar
  const apCta = extraerAprobacionCxp(cuenta?.nota);
  const apReq = extraerAprobacionCxp(req?.observaciones);
  const apOk = apCta?.estado === 'aprobado' ? apCta : apReq?.estado === 'aprobado' ? apReq : null;
  if (apOk && !tieneTipo('aprobado_gerencia_cxp', 'aprobacion_gerencial')) {
    const logAp =
      [...logsCta, ...logsReq]
        .reverse()
        .find(
          (l) =>
            l.action === 'UPDATE' &&
            (String(l.changes?.nota?.a || l.changes?.observaciones?.a || '').includes('"estado":"aprobado"') ||
              String(l.changes?.nota?.a || l.changes?.observaciones?.a || '').includes('Estado: aprobado') ||
              l.changes?.gerente_aprobado?.a === true)
        ) || null;
    const fechaAp =
      (tieneHoraExacta(apOk.fecha) ? apOk.fecha : null) ||
      (tieneHoraExacta(req?.gerente_aprobado_at) ? req?.gerente_aprobado_at : null) ||
      logAp?.at ||
      apOk.fecha ||
      cuenta?.updated_at ||
      req?.decided_at ||
      cuenta?.created_at ||
      req?.created_at ||
      '';
    const autorAp =
      resolverAutor(apOk.aprobadoPorId, apOk.aprobadoPor) ||
      resolverAutor(null, req?.gerente_aprobado_por) ||
      autorDeLog(logAp) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      'Gerencia General';
    if (fechaAp) {
      const idAp = `syn-ap-cxp-${req?.id || cuenta?.id}`;
      mapaEventos.set(idAp, {
        id: idAp,
        at: fechaAp,
        by: autorAp,
        byId: apOk.aprobadoPorId || logAp?.user_id || null,
        modulo: 'Por Pagar',
        tipo: 'aprobado_gerencia_cxp',
        titulo: 'Pago autorizado por Gerencia / Aprobador',
        detalle: `Autorizado para pago por ${autorAp}. Estado: Esperando Pago.`,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 5. Factura registrada
  const fac = extraerFacturaCuenta(cuenta) || (req ? extraerFactura(req) : null);
  if (
    fac &&
    (fac.url || fac.numero || (fac.archivos && fac.archivos.length > 0)) &&
    !tieneTipo('factura_registrada', 'factura_adjuntada')
  ) {
    const logFac =
      [...logsCta, ...logsReq]
        .reverse()
        .find(
          (l) =>
            (l.action === 'UPDATE' || l.action === 'INSERT') &&
            (l.changes?.factura_url?.a ||
              l.changes?.documento?.a ||
              String(l.changes?.nota?.a || l.changes?.observaciones?.a || '').includes('FACTURA_'))
        ) || null;
    const fechaFac =
      (tieneHoraExacta(fac.subidaAt) ? fac.subidaAt : null) ||
      logFac?.at ||
      (tieneHoraExacta(cuenta?.updated_at) ? cuenta?.updated_at : null) ||
      (tieneHoraExacta(req?.decided_at) ? req?.decided_at : null) ||
      (tieneHoraExacta(cuenta?.created_at) ? cuenta?.created_at : null) ||
      (tieneHoraExacta(req?.created_at) ? req?.created_at : null) ||
      fac.subidaAt ||
      fac.fecha ||
      cuenta?.created_at ||
      req?.created_at ||
      '';
    const autorFac =
      resolverAutor(null, fac.subidaPor) ||
      autorDeLog(logFac) ||
      resolverAutor(cuenta?.settled_by, null) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(cuenta?.created_by, null) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      'Por Pagar';
    if (fechaFac) {
      const idFac = `syn-fac-${req?.id || cuenta?.id}`;
      const nFotos = fac.archivos?.length || (fac.url ? 1 : 0);
      mapaEventos.set(idFac, {
        id: idFac,
        at: fechaFac,
        by: autorFac,
        byId: logFac?.user_id || null,
        modulo: 'Por Pagar',
        tipo: 'factura_registrada',
        titulo: 'Factura fiscal / comercial cargada',
        detalle: `Factura N° ${fac.numero || 'S/N'}${fac.empresa ? ` (${fac.empresa})` : ''}${nFotos > 0 ? ` · ${nFotos} archivo(s)/foto(s) adjunto(s)` : ''}${fac.nota ? ` · Nota: ${fac.nota}` : ''}.`,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 6. Abonos registrados
  if (Array.isArray(abonos) && abonos.length > 0) {
    abonos.forEach((ab) => {
      const idAb = `syn-abono-${ab.id}`;
      const logAb = logsAbonos.find((l) => String(l.row_id) === String(ab.id) && l.action === 'INSERT') || null;
      const fechaAb =
        (tieneHoraExacta(ab.created_at) ? ab.created_at : null) ||
        logAb?.at ||
        ab.created_at ||
        ab.fecha;
      const tsAb = new Date(fechaAb).getTime();
      const yaTieneAbonoExplicito = Array.from(mapaEventos.values()).some(
        (e) =>
          (e.tipo === 'abono_registrado' || e.tipo === 'pago_registrado' || e.tipo === 'pagado_completo') &&
          Math.abs(new Date(e.at).getTime() - tsAb) < 60000
      );
      if (!mapaEventos.has(idAb) && !yaTieneAbonoExplicito) {
        const autorAb =
          resolverAutor(ab.created_by, null) ||
          autorDeLog(logAb) ||
          resolverAutor(cuenta?.settled_by, null) ||
          resolverAutor(cuenta?.created_by, null) ||
          resolverAutor(req?.decided_by, req?.decided_by_name) ||
          'Tesorería';
        mapaEventos.set(idAb, {
          id: idAb,
          at: fechaAb,
          by: autorAb,
          byId: ab.created_by || logAb?.user_id || null,
          modulo: 'Por Pagar',
          tipo: 'abono_registrado',
          titulo: `Abono registrado (${fmtUsd(Number(ab.monto) || 0)})`,
          detalle: `Abono de ${fmtUsd(Number(ab.monto) || 0)} USD por ${autorAb}${ab.metodo ? ` vía ${ab.metodo}` : ''}${ab.referencia ? ` · Ref: ${ab.referencia}` : ''}.`,
          montoDespuesUsd: Number(ab.monto) || 0,
          reqId: req?.id || cuenta?.inventory_requirement_id || null,
          reqCode,
          cuentaId: cuenta?.id || ab.cuenta_id,
          empresaNombre: empresaNombre || null,
          proveedorNombre,
          solicitanteNombre,
          destinoTexto,
          areaTexto,
        });
      }
    });
  }

  // 7. Comprobante de pago / Cuenta pagada
  const rec = extraerReciboPagoCuenta(cuenta) || (req ? extraerReciboPago(req) : null);
  const estaPagada = cuenta
    ? cuenta.estado === 'pagada' || Boolean(rec)
    : Boolean(rec) ||
      (req?.status as string) === 'pagado' ||
      (req as any)?.pagado === true ||
      req?.status === 'esperando_recepcion';

  if ((rec || estaPagada) && !tieneTipo('pago_completado', 'pagado_completo')) {
    const ultimoAbono =
      Array.isArray(abonos) && abonos.length > 0
        ? abonos
            .slice()
            .sort((a, b) => new Date(a.created_at || a.fecha).getTime() - new Date(b.created_at || b.fecha).getTime())[
            abonos.length - 1
          ]
        : null;
    const logPagoCta =
      logsCta
        .slice()
        .reverse()
        .find(
          (l) =>
            (l.action === 'UPDATE' || l.action === 'INSERT') &&
            (l.changes?.estado?.a === 'pagada' ||
              l.changes?.estado === 'pagada' ||
              l.changes?.settled_at?.a ||
              l.changes?.settled_by?.a ||
              String(l.changes?.nota?.a || '').includes('RECIBO_PAGO') ||
              String(l.changes?.nota?.a || '').includes('pagado_completo'))
        ) || null;
    const logPagoReq =
      logsReq
        .slice()
        .reverse()
        .find(
          (l) =>
            l.action === 'UPDATE' &&
            (l.changes?.status?.a === 'esperando_recepcion' ||
              l.changes?.status?.a === 'pagado' ||
              String(l.changes?.observaciones?.a || '').includes('RECIBO_PAGO') ||
              String(l.changes?.observaciones?.a || '').includes('pagado_completo'))
        ) || null;
    const logUltimoMov =
      logPagoCta ||
      logPagoReq ||
      (ultimoAbono ? logsAbonos.find((l) => String(l.row_id) === String(ultimoAbono.id)) : null) ||
      logsCta[logsCta.length - 1] ||
      logsReq[logsReq.length - 1] ||
      null;

    const fechaPago =
      (tieneHoraExacta(rec?.subidoAt) ? rec?.subidoAt : null) ||
      (tieneHoraExacta(cuenta?.settled_at) ? cuenta?.settled_at : null) ||
      logPagoCta?.at ||
      logPagoReq?.at ||
      (tieneHoraExacta(ultimoAbono?.created_at) ? ultimoAbono?.created_at : null) ||
      logUltimoMov?.at ||
      (tieneHoraExacta(cuenta?.updated_at) ? cuenta?.updated_at : null) ||
      (tieneHoraExacta(apOk?.fecha) ? apOk?.fecha : null) ||
      (tieneHoraExacta(envInfo?.fecha) ? envInfo?.fecha : null) ||
      (tieneHoraExacta(req?.decided_at) ? req?.decided_at : null) ||
      (tieneHoraExacta(req?.received_at) ? req?.received_at : null) ||
      (tieneHoraExacta(cuenta?.created_at) ? cuenta?.created_at : null) ||
      (tieneHoraExacta(req?.created_at) ? req?.created_at : null) ||
      rec?.subidoAt ||
      cuenta?.settled_at ||
      rec?.fecha ||
      cuenta?.updated_at ||
      req?.decided_at ||
      cuenta?.created_at ||
      req?.created_at ||
      '';

    const pagadoPor =
      resolverAutor(null, rec?.subidoPor) ||
      resolverAutor(cuenta?.settled_by, null) ||
      autorDeLog(logPagoCta) ||
      autorDeLog(logPagoReq) ||
      resolverAutor(ultimoAbono?.created_by, null) ||
      autorDeLog(logUltimoMov) ||
      resolverAutor(apOk?.aprobadoPorId, apOk?.aprobadoPor) ||
      resolverAutor(envInfo?.enviadoPorId, envInfo?.enviadoPor) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(cuenta?.created_by, null) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      req?.solicitante_nombre ||
      'Por Pagar';

    if (fechaPago) {
      const idPago = `syn-pago-${req?.id || cuenta?.id}`;
      const nComp = rec?.archivos?.length || (rec?.url ? 1 : 0);
      mapaEventos.set(idPago, {
        id: idPago,
        at: fechaPago,
        by: pagadoPor,
        byId:
          cuenta?.settled_by ||
          logPagoCta?.user_id ||
          logPagoReq?.user_id ||
          ultimoAbono?.created_by ||
          req?.decided_by ||
          cuenta?.created_by ||
          null,
        modulo: 'Por Pagar',
        tipo: 'pago_completado',
        titulo: estaPagada ? 'Pago liquidado en Por Pagar' : 'Comprobante de pago adjuntado',
        detalle: `${estaPagada ? `Cuenta marcada como PAGADA por ${pagadoPor}` : `Comprobante cargado por ${pagadoPor}`}${rec?.metodo ? ` · Método: ${rec.metodo}` : ''}${rec?.referencia ? ` · Ref: ${rec.referencia}` : ''}${nComp > 0 ? ` · ${nComp} comprobante(s) adjunto(s)` : ''}.`,
        montoDespuesUsd: Number(cuenta?.monto || rec?.monto || 0) || null,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 8. Recepción y Despacho en Almacén
  if (req?.status === 'recibido' && !tieneTipo('recepcion_almacen')) {
    const logRec =
      logsReq
        .slice()
        .reverse()
        .find((l) => l.action === 'UPDATE' && (l.changes?.status?.a === 'recibido' || l.changes?.received_at?.a)) ||
      null;
    const fechaRec =
      (tieneHoraExacta(req.received_at) ? req.received_at : null) ||
      logRec?.at ||
      req.received_at ||
      req.decided_at ||
      req.created_at;
    const autorRec =
      resolverAutor(null, (req as any).received_by_name) ||
      autorDeLog(logRec) ||
      resolverAutor(req.responsable_id, req.responsable_nombre) ||
      resolverAutor(req.decided_by, req.decided_by_name) ||
      resolverAutor(req.requested_by, req.requested_by_name) ||
      'Almacén';
    if (fechaRec) {
      const idRec = `syn-rec-${req.id}`;
      mapaEventos.set(idRec, {
        id: idRec,
        at: fechaRec,
        by: autorRec,
        byId: logRec?.user_id || req.responsable_id || req.decided_by || null,
        modulo: 'Almacén',
        tipo: 'recepcion_almacen',
        titulo: 'Recibido en Almacén',
        detalle: `Mercancía ingresada al inventario de almacén por ${autorRec}.`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  if (req) {
    const desp = extraerDespacho(req);
    if (desp && desp.estado === 'retirado' && !tieneTipo('despacho_almacen')) {
      const logDesp =
        logsReq
          .slice()
          .reverse()
          .find((l) => l.action === 'UPDATE' && String(l.changes?.observaciones?.a || '').includes('DESPACHO_ALMACEN')) ||
        null;
      const fechaDesp =
        (tieneHoraExacta(desp.fecha) ? desp.fecha : null) ||
        logDesp?.at ||
        desp.fecha ||
        req.received_at ||
        req.created_at;
      const autorDesp =
        resolverAutor(null, desp.despachadoPor) ||
        autorDeLog(logDesp) ||
        resolverAutor(req.responsable_id, req.responsable_nombre) ||
        resolverAutor(req.decided_by, req.decided_by_name) ||
        'Almacén';
      const idDesp = `syn-desp-${req.id}`;
      mapaEventos.set(idDesp, {
        id: idDesp,
        at: fechaDesp,
        by: autorDesp,
        byId: logDesp?.user_id || req.responsable_id || null,
        modulo: 'Almacén',
        tipo: 'despacho_almacen',
        titulo: 'Retirado de Almacén / Entregado',
        detalle: `Despachado por ${autorDesp} · Retirado por ${desp.retiradoPor || 'Personal'}${desp.retiradoCedula ? ` (C.I. ${desp.retiradoCedula})` : ''}${desp.maquinariaCodigo ? ` · Máquina: ${desp.maquinariaCodigo}${desp.maquinariaPlaca ? ` [Placa: ${desp.maquinariaPlaca}]` : ''}` : ''}.`,
        reqId: req.id,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 9. Rechazo / Anulación
  if ((req?.status === 'rechazado' || cuenta?.estado === 'anulada') && !tieneTipo('rechazado_o_anulado')) {
    const logRech =
      [...logsCta, ...logsReq]
        .reverse()
        .find(
          (l) =>
            l.action === 'UPDATE' &&
            (l.changes?.estado?.a === 'anulada' || l.changes?.status?.a === 'rechazado')
        ) || null;
    const fechaRech =
      logRech?.at ||
      (tieneHoraExacta(req?.decided_at) ? req?.decided_at : null) ||
      (tieneHoraExacta(cuenta?.updated_at) ? cuenta?.updated_at : null) ||
      req?.decided_at ||
      cuenta?.updated_at ||
      cuenta?.created_at ||
      req?.created_at ||
      '';
    const autorRech =
      autorDeLog(logRech) ||
      resolverAutor(req?.decided_by, req?.decided_by_name) ||
      resolverAutor(cuenta?.created_by, null) ||
      resolverAutor(req?.requested_by, req?.requested_by_name) ||
      'Gerencia / Compras';
    if (fechaRech) {
      const idRech = `syn-rech-${req?.id || cuenta?.id}`;
      mapaEventos.set(idRech, {
        id: idRech,
        at: fechaRech,
        by: autorRech,
        byId: logRech?.user_id || req?.decided_by || null,
        modulo: cuenta?.estado === 'anulada' ? 'Por Pagar' : 'Requerimientos',
        tipo: 'rechazado_o_anulado',
        titulo: cuenta?.estado === 'anulada' ? 'Cuenta por Pagar anulada' : 'Requerimiento rechazado',
        detalle: req?.decision_note || `Marcado como anulado / rechazado por ${autorRech}.`,
        reqId: req?.id || cuenta?.inventory_requirement_id || null,
        reqCode,
        cuentaId: cuenta?.id || null,
        empresaNombre: empresaNombre || null,
        proveedorNombre,
        solicitanteNombre,
        destinoTexto,
        areaTexto,
      });
    }
  }

  // 10. Pase final de enriquecimiento: si algún evento explícito tenía un autor genérico
  //     (ej. "Tesorería / Por Pagar", "Usuario") o una fecha sin hora (YYYY-MM-DD),
  //     lo enriquecemos con el usuario y timestamp exacto del expediente / audit_log.
  const autorFallbackExpediente =
    resolverAutor(cuenta?.settled_by, null) ||
    resolverAutor(null, rec?.subidoPor) ||
    resolverAutor(apOk?.aprobadoPorId, apOk?.aprobadoPor) ||
    resolverAutor(envInfo?.enviadoPorId, envInfo?.enviadoPor) ||
    resolverAutor(req?.decided_by, req?.decided_by_name) ||
    resolverAutor(cuenta?.created_by, null) ||
    resolverAutor(req?.requested_by, req?.requested_by_name) ||
    autorDeLog(logsOrdenados[logsOrdenados.length - 1]) ||
    req?.solicitante_nombre ||
    null;

  const horaFallbackExpediente =
    (tieneHoraExacta(cuenta?.settled_at) ? cuenta?.settled_at : null) ||
    (tieneHoraExacta(rec?.subidoAt) ? rec?.subidoAt : null) ||
    logsOrdenados[logsOrdenados.length - 1]?.at ||
    (tieneHoraExacta(cuenta?.updated_at) ? cuenta?.updated_at : null) ||
    (tieneHoraExacta(req?.decided_at) ? req?.decided_at : null) ||
    (tieneHoraExacta(cuenta?.created_at) ? cuenta?.created_at : null) ||
    (tieneHoraExacta(req?.created_at) ? req?.created_at : null) ||
    null;

  for (const [k, ev] of mapaEventos.entries()) {
    let byFinal = ev.by;
    let atFinal = ev.at;

    if (esAutorGenericoCompra(byFinal) || byFinal.includes('@')) {
      const porId = resolverAutor(ev.byId, null);
      const tsEv = new Date(ev.at).getTime();
      const logCercano =
        !isNaN(tsEv) && logsOrdenados.length > 0
          ? logsOrdenados.reduce((best: AuditLog | null, cur) => {
              const distCur = Math.abs(new Date(cur.at).getTime() - tsEv);
              const distBest = best ? Math.abs(new Date(best.at).getTime() - tsEv) : Infinity;
              return distCur < distBest ? cur : best;
            }, null)
          : null;
      byFinal = porId || autorDeLog(logCercano) || autorFallbackExpediente || byFinal;
    }

    if (!tieneHoraExacta(atFinal) && horaFallbackExpediente) {
      const ymdEv = toLocalYMD(atFinal);
      const logMismoDia = logsOrdenados.find((l) => toLocalYMD(l.at) === ymdEv);
      if (logMismoDia?.at) {
        atFinal = logMismoDia.at;
      } else if (toLocalYMD(horaFallbackExpediente) === ymdEv) {
        atFinal = horaFallbackExpediente;
      } else {
        atFinal = horaFallbackExpediente;
      }
    }

    if (byFinal !== ev.by || atFinal !== ev.at) {
      mapaEventos.set(k, { ...ev, by: byFinal, at: atFinal });
    }
  }

  return Array.from(mapaEventos.values()).sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()
  );
}
