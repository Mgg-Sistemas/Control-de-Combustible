// SELECTORES INTELIGENTES EN FORMATO LISTA PARA PEDIR MATERIAL, COMPRAS Y POR PAGAR (30-nov-2026)
//
// Lógica pura (sin red ni React Native) para:
// 1. Construir y filtrar el catálogo unificado de Áreas / Departamentos (Nómina + Solicitudes + Requerimientos)
//    con autocompletado al escribir (p. ej. "CDT") y opción de crear una nueva al instante.
// 2. Filtrar proveedores / contrapartes en formato lista vertical buscable (por nombre, RIF o rubro).
// 3. Describir, ordenar (más recientes primero) y filtrar órdenes/solicitudes al vincular una Cuenta por Pagar,
//    priorizando las del proveedor elegido sin estirar el formulario.

import { norm, cmpText } from './text';

export function limpiarTextoArea(raw?: string | null): string {
  const s = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (!s || s.startsWith('__')) return '';
  return s;
}

/**
 * Une todas las fuentes reales de áreas/departamentos del sistema sin duplicados:
 * departamentos y grupos de empleados, empresas filtro nómina (ej. CDT), áreas de solicitudes
 * de almacén y áreas de requerimientos de compra, ordenadas A→Z.
 */
export function construirCatalogoAreas(
  ...fuentes: readonly (readonly (string | null | undefined)[] | null | undefined)[]
): string[] {
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const lista of fuentes) {
    if (!Array.isArray(lista)) continue;
    for (const item of lista) {
      const limpio = limpiarTextoArea(item);
      if (!limpio) continue;
      const clave = norm(limpio);
      if (!clave || vistas.has(clave)) continue;
      vistas.add(clave);
      out.push(limpio);
    }
  }
  return out.sort((a, b) => cmpText(a, b));
}

/**
 * Filtra el catálogo de áreas según lo que escribe el usuario (ej. "CDT"):
 * - Pone primero las áreas que empiezan con el texto buscado y luego las que lo contienen.
 * - Indica si ya existe coincidencia exacta o si debe ofrecerse `➕ Usar / crear nueva área: «...»`.
 */
export function filtrarAreasAutocompletar(
  catalogo: readonly string[],
  texto: string | null | undefined
): {
  opciones: string[];
  coincideExacta: boolean;
  nuevaPropuesta: string | null;
} {
  const limpio = limpiarTextoArea(texto);
  const qNorm = norm(limpio);
  if (!qNorm) {
    return {
      opciones: [...catalogo],
      coincideExacta: true,
      nuevaPropuesta: null,
    };
  }

  const palabras = qNorm.split(/\s+/).filter(Boolean);
  const empiezan: string[] = [];
  const contienen: string[] = [];
  let coincideExacta = false;

  for (const area of catalogo) {
    const aNorm = norm(area);
    if (aNorm === qNorm) coincideExacta = true;
    const pasa = palabras.every((p) => aNorm.includes(p));
    if (!pasa) continue;
    if (aNorm.startsWith(qNorm)) {
      empiezan.push(area);
    } else {
      contienen.push(area);
    }
  }

  return {
    opciones: [...empiezan, ...contienen],
    coincideExacta,
    nuevaPropuesta: !coincideExacta && limpio.length >= 2 ? limpio : null,
  };
}

export interface ContraparteItem {
  id: string;
  name: string;
  rif?: string | null;
  tags?: string[] | null;
  active?: boolean | null;
}

/**
 * Filtra proveedores o empresas para mostrarlos en lista vertical buscable
 * (busca por nombre, RIF o etiquetas en cualquier orden de palabras).
 * Excluye proveedores desactivados (`active === false`).
 */
export function filtrarContrapartesLista<T extends ContraparteItem>(
  lista: readonly T[],
  query: string | null | undefined
): T[] {
  const base = [...(lista ?? [])].filter((x) => x?.active !== false).sort((a, b) => cmpText(a.name, b.name));
  const qNorm = norm(String(query ?? '').trim());
  if (!qNorm) return base;

  const palabras = qNorm.split(/\s+/).filter(Boolean);
  const empiezan: T[] = [];
  const contienen: T[] = [];

  for (const item of base) {
    const tagsTxt = Array.isArray(item.tags) ? item.tags.join(' ') : '';
    const bolsa = norm(`${item.name ?? ''} ${item.rif ?? ''} ${tagsTxt}`);
    if (!palabras.every((p) => bolsa.includes(p))) continue;
    if (norm(item.name ?? '').startsWith(qNorm)) {
      empiezan.push(item);
    } else {
      contienen.push(item);
    }
  }
  return [...empiezan, ...contienen];
}

export interface OrdenCompraMin {
  id: string;
  supplier_id?: string | null;
  company_id?: string | null;
  inventory_requirement_id?: string | null;
  note?: string | null;
  items?: readonly { name?: string | null; qty?: number | null }[] | null;
  total?: number | string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface RequerimientoMin {
  id: string;
  code?: string | null;
  title?: string | null;
  area?: string | null;
  supplier_id?: string | null;
  items?: readonly { name?: string | null; qty?: number | null }[] | null;
}

export interface OrdenVinculableVista {
  id: string;
  codigoTxt: string;
  fechaCorta: string;
  contraparteTxt: string;
  resumenTxt: string;
  montoUsd: number;
  esDeContraparte: boolean;
  etiquetaSeleccionada: string;
}

function fmtFechaDMY(iso?: string | null): string {
  const s = String(iso ?? '').trim().slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s || '—';
}

function resumirItemsOrden(
  ordenItems?: readonly { name?: string | null; qty?: number | null }[] | null,
  reqItems?: readonly { name?: string | null; qty?: number | null }[] | null,
  tituloReq?: string | null,
  notaOrden?: string | null
): string {
  const fuente = (ordenItems && ordenItems.length > 0 ? ordenItems : reqItems) ?? [];
  const nombres = fuente
    .map((it) => String(it?.name ?? '').trim())
    .filter(Boolean);
  if (nombres.length > 0) {
    const primeros = nombres.slice(0, 2).join(', ');
    return nombres.length > 2 ? `${primeros} (+${nombres.length - 2} más)` : primeros;
  }
  const tit = String(tituloReq ?? '').trim();
  if (tit) return tit;
  const nt = String(notaOrden ?? '').trim();
  if (nt) return nt.slice(0, 80);
  return 'Orden de compra';
}

/**
 * Prepara y filtra las órdenes de compra para el selector desplegable de Nueva Cuenta por Pagar:
 * - Ordenadas de la más reciente a la más antigua.
 * - Muestra código REQ (si existe), fecha, proveedor, resumen de repuestos y monto.
 * - Permite acotar automáticamente a las órdenes del proveedor elegido arriba.
 */
export function prepararOrdenesVinculables(params: {
  orders: readonly OrdenCompraMin[];
  requirements?: readonly RequerimientoMin[];
  suppliers?: readonly { id: string; name: string }[];
  companies?: readonly { id: string; name: string }[];
  contraparteId?: string | null;
  soloDelProveedor?: boolean;
  query?: string | null;
}): {
  todasPreparadas: OrdenVinculableVista[];
  filtradas: OrdenVinculableVista[];
  totalDeContraparte: number;
  usandoFiltroProveedor: boolean;
} {
  const reqMap = new Map<string, RequerimientoMin>();
  for (const r of params.requirements ?? []) {
    if (r?.id) reqMap.set(r.id, r);
  }
  const supMap = new Map<string, string>();
  for (const s of params.suppliers ?? []) {
    if (s?.id) supMap.set(s.id, s.name);
  }
  const compMap = new Map<string, string>();
  for (const c of params.companies ?? []) {
    if (c?.id) compMap.set(c.id, c.name);
  }

  const ordenadas = [...(params.orders ?? [])].sort((a, b) =>
    String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))
  );

  const cId = String(params.contraparteId ?? '').trim() || null;

  const todasPreparadas: OrdenVinculableVista[] = ordenadas.map((o) => {
    const req = o.inventory_requirement_id ? reqMap.get(o.inventory_requirement_id) : undefined;
    const supId = o.supplier_id || req?.supplier_id || null;
    const contraparteTxt =
      (supId ? supMap.get(supId) : null) ||
      (o.company_id ? compMap.get(o.company_id) : null) ||
      'Sin proveedor';
    const codigoTxt = String(req?.code ?? '').trim() || `OC-${String(o.id).slice(0, 6).toUpperCase()}`;
    const fechaCorta = fmtFechaDMY(o.created_at);
    const resumenTxt = resumirItemsOrden(o.items, req?.items, req?.title, o.note);
    const montoUsd = Math.round((Number(o.total) || 0) * 100) / 100;
    const esDeContraparte = Boolean(
      cId && (o.supplier_id === cId || o.company_id === cId || req?.supplier_id === cId)
    );
    const montoFmt = `$${montoUsd.toFixed(2)}`;
    const etiquetaSeleccionada = `${codigoTxt} · ${fechaCorta} · ${contraparteTxt} · ${montoFmt}`;

    return {
      id: o.id,
      codigoTxt,
      fechaCorta,
      contraparteTxt,
      resumenTxt,
      montoUsd,
      esDeContraparte,
      etiquetaSeleccionada,
    };
  });

  const totalDeContraparte = cId ? todasPreparadas.filter((x) => x.esDeContraparte).length : 0;
  const usandoFiltroProveedor = Boolean(cId && params.soloDelProveedor && totalDeContraparte > 0);
  const base = usandoFiltroProveedor
    ? todasPreparadas.filter((x) => x.esDeContraparte)
    : todasPreparadas;

  const qNorm = norm(String(params.query ?? '').trim());
  if (!qNorm) {
    return { todasPreparadas, filtradas: base, totalDeContraparte, usandoFiltroProveedor };
  }

  const palabras = qNorm.split(/\s+/).filter(Boolean);
  const filtradas = base.filter((x) => {
    const bolsa = norm(
      `${x.codigoTxt} ${x.fechaCorta} ${x.contraparteTxt} ${x.resumenTxt} ${x.montoUsd.toFixed(2)}`
    );
    return palabras.every((p) => bolsa.includes(p));
  });

  return { todasPreparadas, filtradas, totalDeContraparte, usandoFiltroProveedor };
}
