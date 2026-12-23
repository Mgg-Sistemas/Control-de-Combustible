// ── Módulo de Cotizaciones y Multi-Moneda ──────────────────────────────────────
// Soporte para cotizar en USD ($), VES (Bs.), EUR (€), COP ($) u otra divisa,
// con comparativa multi-oferta (2 o más cotizaciones por compra), cálculo de
// equivalencia en USD y selección/sincronización entre Requerimientos y Por Pagar.

import type { InventoryRequirement, RequirementLine, Supplier } from '../types/database';

export type MonedaCotizacion = 'USD' | 'VES' | 'EUR' | 'COP' | string;

export interface MonedaConfig {
  codigo: string;
  simbolo: string;
  nombre: string;
  bandera: string;
  esFijaBcv?: boolean;
}

export const MONEDAS_COMUNES: MonedaConfig[] = [
  { codigo: 'USD', simbolo: '$', nombre: 'Dólares Americanos', bandera: '🇺🇸' },
  { codigo: 'VES', simbolo: 'Bs.', nombre: 'Bolívares Digitales', bandera: '🇻🇪', esFijaBcv: true },
  { codigo: 'EUR', simbolo: '€', nombre: 'Euros', bandera: '🇪🇺' },
  { codigo: 'COP', simbolo: 'COP $', nombre: 'Pesos Colombianos', bandera: '🇨🇴' },
];

export interface ArchivoPresupuestoCotizacion {
  id: string;
  url: string;
  name: string;
  kind?: 'image' | 'pdf';
}

export interface PresupuestoLineaCotizacion {
  id: string;
  item_index?: number | null; // Índice del objeto en el requerimiento (si aplica)
  descripcion: string;        // Nombre del objeto o concepto del presupuesto
  qty: number;                // Cantidad de objetos
  unit?: string | null;       // Unidad (UND, CAJA, etc.)
  modo_precio: 'unidad' | 'total'; // Si el precio se colocó por unidad o total
  precio_unitario: number;    // Precio por 1 unidad en la moneda de la cotización
  precio_total: number;       // Precio total por las `qty` unidades
  unit_price?: number;        // Alias de compatibilidad para precio unitario
  total_price?: number;       // Alias de compatibilidad para precio total
  precio_bs_unitario?: number;// Equivalente/monto en Bs por unidad
  precio_bs_total?: number;   // Equivalente/monto en Bs total
  proveedor_sub?: string | null; // Proveedor o referencia del presupuesto específico
  file_url?: string | null;   // Archivo/foto específico de este presupuesto
  file_name?: string | null;
}

export interface CotizacionAlternativa {
  id: string;
  supplier_id?: string | null;
  supplier_name: string;
  price: number; // Monto total de la cotización (suma de presupuestos o monto directo)
  modo_precio?: 'unidad' | 'total'; // Si se ingresó por unidad o por total
  unit_price?: number; // Precio unitario si aplica a un objeto
  qty_total?: number;  // Cantidad considerada
  currency: MonedaCotizacion;
  exchange_rate?: number; // Tasa de conversión a USD si no es USD
  price_usd_equiv: number; // Precio equivalente normalizado a USD
  price_bs_equiv?: number; // Precio equivalente o pactado en Bolívares
  delivery_days?: string | null; // Tiempo de entrega (ej. "Inmediata", "3 días", "15 días")
  payment_terms?: string | null; // Términos de pago (ej. "Contado", "Crédito 15 días")
  metodo_pago?: string | null;   // Método de pago (Efectivo USD, Pago Móvil, Zelle, etc.)
  file_url?: string | null; // Archivo / Foto principal del presupuesto del proveedor (compatibilidad)
  file_name?: string | null;
  files?: ArchivoPresupuestoCotizacion[]; // Uno o varios archivos de presupuestos adjuntos
  presupuestos?: PresupuestoLineaCotizacion[]; // Uno o varios presupuestos / objetos cotizados dentro de la cotización
  is_selected?: boolean; // Oferta ganadora/seleccionada
  notes?: string | null;
  created_at: string;
  created_by?: string | null;
  /** Marca informativa cuando la oferta proviene de los datos base actuales del requerimiento/cuenta. */
  es_base_actual?: boolean;
}

export interface CotizacionEvaluada extends CotizacionAlternativa {
  cotizacion: CotizacionAlternativa;
  usdEquiv: number;
  esSeleccionada: boolean;
  esMasFavorable: boolean;
  /** Diferencia en USD contra la oferta más favorable (>= 0). */
  diferenciaVsFavorableUsd: number;
  /** Porcentaje adicional contra la oferta más favorable (>= 0). */
  diferenciaVsFavorablePct: number;
  /** Diferencia en USD contra la oferta actualmente seleccionada (+ más cara, - más barata). */
  diferenciaVsSeleccionadaUsd: number;
  archivos: ArchivoPresupuestoCotizacion[];
}

export interface ResumenComparativaCotizaciones {
  totalCotizaciones: number;
  cumpleMinimoDos: boolean;
  estadoBadge: 'sin_cotizacion' | 'una_sola' | 'comparadas';
  etiquetaBadge: string;
  seleccionada: CotizacionEvaluada | null;
  masFavorable: CotizacionEvaluada | null;
  /** Ofertas ordenadas: primero la seleccionada, luego las competidoras de menor a mayor precio USD. */
  ofertas: CotizacionEvaluada[];
  /** Ahorro de la oferta seleccionada frente a la cotización más costosa (>= 0). */
  ahorroVsMasCaraUsd: number;
}

const r2 = (n: number): number => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const normProveedor = (s: string | null | undefined): string =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Calcula el monto equivalente en USD dado un monto, moneda y tasas disponibles.
 */
export function calcularEquivalenteUsd(
  monto: number,
  moneda: MonedaCotizacion,
  tasaBcv: number = 0,
  tasaManual: number = 0
): number {
  const m = Number(monto) || 0;
  if (m <= 0) return 0;
  const curr = String(moneda || 'USD').toUpperCase().trim();

  if (curr === 'USD' || curr === 'USDT') return r2(m);

  if (curr === 'VES' || curr === 'BS' || curr === 'BOLIVARES') {
    if (tasaManual > 0) return r2(m / tasaManual);
    if (tasaBcv > 0) return r2(m / tasaBcv);
    return r2(m);
  }

  // Si tiene tasa manual directa (ej: COP por USD o EUR a USD)
  if (tasaManual > 0) {
    if (curr === 'EUR') {
      return r2(m * (tasaManual >= 1 ? tasaManual : 1 / tasaManual));
    }
    if (tasaManual > 10) {
      return r2(m / tasaManual);
    }
    return r2(m * tasaManual);
  }

  return r2(m);
}

/**
 * Formatea un monto con el símbolo correspondiente de su divisa.
 */
export function formatearMoneda(monto: number, moneda: MonedaCotizacion): string {
  const m = Number(monto) || 0;
  const numStr = m.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const curr = String(moneda || 'USD').toUpperCase().trim();

  switch (curr) {
    case 'USD':
      return `$ ${numStr}`;
    case 'VES':
    case 'BS':
      return `Bs. ${numStr}`;
    case 'EUR':
      return `€ ${numStr}`;
    case 'COP':
      return `COP $ ${numStr}`;
    default:
      return `${curr} ${numStr}`;
  }
}

/**
 * Obtiene el símbolo abreviado de una moneda.
 */
export function simboloMoneda(moneda: MonedaCotizacion): string {
  const curr = String(moneda || 'USD').toUpperCase().trim();
  switch (curr) {
    case 'USD': return '$';
    case 'VES':
    case 'BS': return 'Bs';
    case 'EUR': return '€';
    case 'COP': return 'COP';
    default: return curr.slice(0, 4);
  }
}

/**
 * Extrae todos los archivos adjuntos (PDFs / imágenes) asociados a una cotización.
 */
export function archivosDeCotizacion(c: Partial<CotizacionAlternativa> | null | undefined): ArchivoPresupuestoCotizacion[] {
  if (!c) return [];
  const vistos = new Set<string>();
  const out: ArchivoPresupuestoCotizacion[] = [];
  const push = (url: string | null | undefined, name?: string | null, kind?: 'image' | 'pdf', id?: string) => {
    const u = String(url ?? '').trim();
    if (!u || vistos.has(u)) return;
    vistos.add(u);
    const esPdf = kind === 'pdf' || /\.pdf(\?|$)/i.test(u) || /\.pdf$/i.test(String(name ?? ''));
    out.push({
      id: id || `f-${out.length + 1}`,
      url: u,
      name: String(name ?? '').trim() || `Cotización #${out.length + 1}`,
      kind: esPdf ? 'pdf' : 'image',
    });
  };
  if (Array.isArray(c.files)) {
    for (const f of c.files) push(f?.url, f?.name, f?.kind, f?.id);
  }
  push(c.file_url, c.file_name);
  if (Array.isArray(c.presupuestos)) {
    for (const p of c.presupuestos) push(p?.file_url, p?.file_name);
  }
  return out;
}

/**
 * Empaqueta la lista de cotizaciones en la nota u observaciones para asegurar
 * persistencia transparente sin requerir nuevas columnas SQL obligatorias.
 */
const TAG_COTIZACIONES_INICIO = '[[COTIZACIONES_COMPLETAS:';
const TAG_COTIZACIONES_FIN = ':FIN_COTIZACIONES]]';

export function empaquetarCotizacionesEnTexto(
  textoOriginal: string | null | undefined,
  cotizaciones: CotizacionAlternativa[]
): string {
  const base = limpiarTextoDeCotizaciones(textoOriginal);
  const limpias = (cotizaciones || []).map(({ es_base_actual: _omit, ...rest }) => rest);
  if (limpias.length === 0) return base;
  const payload = JSON.stringify(limpias);
  const bloque = `${TAG_COTIZACIONES_INICIO}${payload}${TAG_COTIZACIONES_FIN}`;
  return base ? `${base}\n\n${bloque}` : bloque;
}

export function limpiarTextoDeCotizaciones(texto: string | null | undefined): string {
  if (!texto) return '';
  const regex = new RegExp(`\\s*${escapeRegExp(TAG_COTIZACIONES_INICIO)}[\\s\\S]*?${escapeRegExp(TAG_COTIZACIONES_FIN)}\\s*`, 'g');
  return texto.replace(regex, '').trim();
}

export function extraerCotizacionesDeTexto(texto: string | null | undefined): CotizacionAlternativa[] {
  if (!texto) return [];
  const regex = new RegExp(`${escapeRegExp(TAG_COTIZACIONES_INICIO)}([\\s\\S]*?)${escapeRegExp(TAG_COTIZACIONES_FIN)}`);
  const match = texto.match(regex);
  if (!match || !match[1]) return [];
  try {
    const parsed = JSON.parse(match[1]);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function precioLineaUsd(it: RequirementLine, rateBcv: number): { unitUsd: number; totalUsd: number } {
  const qty = Math.max(0.0001, Number(it.qty) || 1);
  if (it.modo_precio === 'total' && Number(it.total_usd) > 0) {
    const tot = Number(it.total_usd);
    return { unitUsd: r2(tot / qty), totalUsd: r2(tot) };
  }
  if (Number(it.price_usd) > 0) {
    const u = Number(it.price_usd);
    return { unitUsd: u, totalUsd: r2(u * qty) };
  }
  const est = Number(it.est_price) || 0;
  const curr = String(it.currency || 'USD').toUpperCase();
  if (curr === 'USD' || curr === 'USDT') {
    return { unitUsd: est, totalUsd: r2(est * qty) };
  }
  const tasa = Number(it.exchange_rate) > 0 ? Number(it.exchange_rate) : rateBcv;
  const u = calcularEquivalenteUsd(est, curr, tasa, tasa);
  return { unitUsd: u, totalUsd: r2(u * qty) };
}

/**
 * Unifica todas las cotizaciones de una compra (Requerimiento y/o Cuenta por Pagar):
 *   1. Cotizaciones explícitas de la compra (`req.cotizaciones`, `req.observaciones` o `cuentaNota`).
 *   2. Presupuestos alternativos cargados por ítem dentro del formulario (`req.items[].cotizaciones`),
 *      agrupados por proveedor cuando aún no están en la lista general.
 *   3. Si la compra ya tiene proveedor y precio activo (> $0) pero aún no estaba representado en la
 *      lista de cotizaciones, lo incluye como oferta base actual para que Compras/Cheli vean de
 *      inmediato «⚠️ 1 sola cotización» y al abrir el comparador solo tengan que agregar las competidoras.
 */
export function resolverCotizacionesCompra(params: {
  req?: Partial<InventoryRequirement> | null;
  cuentaNota?: string | null;
  cuentaMontoUsd?: number | null;
  cuentaSupplierId?: string | null;
  cuentaContraparte?: string | null;
  suppliers?: readonly Supplier[];
  rateBcv?: number;
}): CotizacionAlternativa[] {
  const {
    req,
    cuentaNota,
    cuentaMontoUsd,
    cuentaSupplierId,
    cuentaContraparte,
    suppliers = [],
    rateBcv = 0,
  } = params;

  const porId = new Map<string, Supplier>();
  const porNombre = new Map<string, Supplier>();
  for (const s of suppliers) {
    if (s?.id) porId.set(s.id, s);
    if (s?.name) porNombre.set(normProveedor(s.name), s);
  }

  // 1) Lista explícita (prioridad: cuentaNota si fue editada más reciente y req no trae, o req.cotizaciones / req.observaciones)
  const deReqCol = Array.isArray(req?.cotizaciones) && req!.cotizaciones!.length > 0 ? (req!.cotizaciones as CotizacionAlternativa[]) : [];
  const deReqObs = extraerCotizacionesDeTexto(req?.observaciones);
  const deCtaNota = extraerCotizacionesDeTexto(cuentaNota);

  const explicitasBase: CotizacionAlternativa[] =
    deReqCol.length >= deCtaNota.length && deReqCol.length > 0
      ? deReqCol
      : deCtaNota.length > 0
        ? deCtaNota
        : deReqObs;

  const resultado: CotizacionAlternativa[] = explicitasBase.map((c, idx) => {
    const supMatch = (c.supplier_id ? porId.get(c.supplier_id) : undefined) ?? porNombre.get(normProveedor(c.supplier_name));
    const usdEq =
      Number(c.price_usd_equiv) > 0
        ? Number(c.price_usd_equiv)
        : calcularEquivalenteUsd(Number(c.price) || 0, c.currency || 'USD', rateBcv, Number(c.exchange_rate) || 0);
    return {
      ...c,
      id: c.id || `cot-exp-${idx + 1}`,
      supplier_id: c.supplier_id || supMatch?.id || null,
      supplier_name: String(c.supplier_name || supMatch?.name || `Proveedor #${idx + 1}`).trim(),
      price_usd_equiv: usdEq,
    };
  });

  const proveedoresYa = new Set<string>(
    resultado.map((c) => (c.supplier_id ? `id:${c.supplier_id}` : `n:${normProveedor(c.supplier_name)}`)),
  );
  const nombresYa = new Set<string>(resultado.map((c) => normProveedor(c.supplier_name)));

  // 2) Presupuestos cargados por ítem en el formulario del requerimiento (`it.cotizaciones`)
  const items = Array.isArray(req?.items) ? req!.items! : [];
  const agrupadosItem = new Map<
    string,
    {
      supplierName: string;
      supplierId: string | null;
      metodoPago: string | null;
      lineas: PresupuestoLineaCotizacion[];
      files: ArchivoPresupuestoCotizacion[];
      totalUsd: number;
    }
  >();

  items.forEach((it, itemIdx) => {
    if (!Array.isArray(it?.cotizaciones)) return;
    const qty = Math.max(0.0001, Number(it.qty) || 1);
    for (const c of it.cotizaciones) {
      const nombre = String(c?.supplier_name || c?.proveedor || '').trim();
      const uUsd = Number(c?.unit_price_usd ?? c?.price_usd ?? c?.precio_usd ?? 0) || 0;
      const tUsd = Number(c?.total_price_usd ?? c?.total_usd ?? 0) || r2(uUsd * qty);
      if (!nombre && !(tUsd > 0)) continue;
      const supNombre = nombre || 'Proveedor cotizado en ítem';
      const k = normProveedor(supNombre);
      if (nombresYa.has(k)) continue;
      const supCat = porNombre.get(k);
      let g = agrupadosItem.get(k);
      if (!g) {
        g = {
          supplierName: supCat?.name || supNombre,
          supplierId: supCat?.id || null,
          metodoPago: c?.metodo_pago || null,
          lineas: [],
          files: [],
          totalUsd: 0,
        };
        agrupadosItem.set(k, g);
      }
      g.totalUsd = r2(g.totalUsd + tUsd);
      g.lineas.push({
        id: `pl-${itemIdx}-${g.lineas.length + 1}`,
        item_index: itemIdx,
        descripcion: it.name,
        qty,
        unit: it.unit || 'UND',
        modo_precio: c?.modo_precio === 'total' ? 'total' : 'unidad',
        precio_unitario: uUsd > 0 ? uUsd : r2(tUsd / qty),
        precio_total: tUsd,
      });
      if (Array.isArray(c?.files)) {
        for (const f of c.files) {
          if (f?.url) g.files.push({ id: f.id || `fi-${g.files.length}`, url: f.url, name: f.name || 'Presupuesto', kind: f.kind });
        }
      } else if (c?.file_url) {
        g.files.push({ id: `fi-${g.files.length}`, url: c.file_url, name: c.file_name || 'Presupuesto' });
      }
    }
  });

  for (const [k, g] of agrupadosItem.entries()) {
    if (!(g.totalUsd > 0)) continue;
    nombresYa.add(k);
    if (g.supplierId) proveedoresYa.add(`id:${g.supplierId}`);
    resultado.push({
      id: `cot-item-${k}`,
      supplier_id: g.supplierId,
      supplier_name: g.supplierName,
      price: g.totalUsd,
      modo_precio: 'total',
      qty_total: g.lineas.reduce((acc, l) => acc + (Number(l.qty) || 0), 0) || 1,
      currency: 'USD',
      price_usd_equiv: g.totalUsd,
      payment_terms: 'Contado',
      metodo_pago: g.metodoPago,
      files: g.files.length > 0 ? g.files : undefined,
      file_url: g.files[0]?.url || null,
      file_name: g.files[0]?.name || null,
      presupuestos: g.lineas,
      is_selected: false,
      created_at: req?.created_at || new Date().toISOString(),
    });
  }

  // 3) Oferta activa actual del requerimiento o cuenta (cuando aún no está en la lista)
  const activeSupId = req?.supplier_id || cuentaSupplierId || items.find((i) => i?.supplier_id)?.supplier_id || null;
  const activeSupCat = activeSupId ? porId.get(activeSupId) : undefined;
  const activeSupName = String(
    activeSupCat?.name ||
      items.find((i) => i?.supplier_name)?.supplier_name ||
      cuentaContraparte ||
      '',
  ).trim();

  const subtotalItemsUsd = r2(
    items.reduce((acc, it) => acc + precioLineaUsd(it, rateBcv).totalUsd, 0),
  );
  const montoBaseUsd = subtotalItemsUsd > 0 ? subtotalItemsUsd : r2(Number(cuentaMontoUsd) || 0);

  const yaEstaActivo =
    (activeSupId && proveedoresYa.has(`id:${activeSupId}`)) ||
    (activeSupName && nombresYa.has(normProveedor(activeSupName)));

  if (montoBaseUsd > 0 && (activeSupName || resultado.length === 0) && !yaEstaActivo) {
    const lineasBase: PresupuestoLineaCotizacion[] | undefined =
      items.length > 0
        ? items.map((it, idx) => {
            const p = precioLineaUsd(it, rateBcv);
            return {
              id: `base-line-${idx}`,
              item_index: idx,
              descripcion: it.name,
              qty: Number(it.qty) || 1,
              unit: it.unit || 'UND',
              modo_precio: it.modo_precio || 'unidad',
              precio_unitario: p.unitUsd,
              precio_total: p.totalUsd,
            };
          })
        : undefined;

    const hayOtraSeleccionada = resultado.some((c) => c.is_selected);
    resultado.unshift({
      id: `cot-actual-${req?.id || activeSupId || 'base'}`,
      supplier_id: activeSupId,
      supplier_name: activeSupName || 'Proveedor actual cotizado',
      price: montoBaseUsd,
      modo_precio: 'total',
      qty_total: items.reduce((acc, it) => acc + (Number(it.qty) || 0), 0) || 1,
      currency: 'USD',
      price_usd_equiv: montoBaseUsd,
      payment_terms: 'Contado',
      file_url: req?.attachment_url || null,
      file_name: req?.attachment_name || null,
      files: req?.attachment_url
        ? [
            {
              id: 'f-req-att',
              url: req.attachment_url,
              name: req.attachment_name || 'Cotización adjunta',
              kind: req.attachment_type === 'pdf' ? 'pdf' : 'image',
            },
          ]
        : undefined,
      presupuestos: lineasBase,
      is_selected: !hayOtraSeleccionada,
      created_at: req?.created_at || new Date().toISOString(),
      es_base_actual: true,
    });
  }

  // Si hay ofertas pero ninguna quedó marcada como seleccionada, marcar la que coincida con el proveedor activo o la más económica
  if (resultado.length > 0 && !resultado.some((c) => c.is_selected)) {
    let idxSel = resultado.findIndex(
      (c) =>
        (activeSupId && c.supplier_id === activeSupId) ||
        (activeSupName && normProveedor(c.supplier_name) === normProveedor(activeSupName)),
    );
    if (idxSel < 0) {
      let bestUsd = Infinity;
      resultado.forEach((c, idx) => {
        const u = Number(c.price_usd_equiv) || 0;
        if (u > 0 && u < bestUsd) {
          bestUsd = u;
          idxSel = idx;
        }
      });
    }
    if (idxSel < 0) idxSel = 0;
    resultado[idxSel] = { ...resultado[idxSel], is_selected: true };
  }

  return resultado;
}

export interface DesgloseIvaCotizacion {
  tieneIva: boolean;
  alicuota: number;
  baseUsd: number;
  ivaUsd: number;
  totalConIvaUsd: number;
  totalConIvaBs: number;
}

/**
 * Calcula el total con IVA (USD y Bs) de una cotización registrada en precio base sin IVA,
 * usando la alícuota del requerimiento / compra / cuenta (Opción A: claridad visual sin alterar la base).
 */
export function calcularTotalConIvaCotizacion(
  baseUsdRaw: number,
  ivaAlicuotaRaw?: number | null,
  rateBcvRaw: number = 0,
): DesgloseIvaCotizacion {
  const baseUsd = r2(Math.max(0, Number(baseUsdRaw) || 0));
  const alicuota = Math.min(100, Math.max(0, Number(ivaAlicuotaRaw) || 0));
  const rateBcv = Number(rateBcvRaw) > 0 ? Number(rateBcvRaw) : 0;
  if (!(alicuota > 0) || !(baseUsd > 0)) {
    return {
      tieneIva: false,
      alicuota: 0,
      baseUsd,
      ivaUsd: 0,
      totalConIvaUsd: baseUsd,
      totalConIvaBs: rateBcv > 0 ? r2(baseUsd * rateBcv) : 0,
    };
  }
  const ivaUsd = r2(baseUsd * (alicuota / 100));
  const totalConIvaUsd = r2(baseUsd + ivaUsd);
  const totalConIvaBs = rateBcv > 0 ? r2(totalConIvaUsd * rateBcv) : 0;
  return {
    tieneIva: true,
    alicuota,
    baseUsd,
    ivaUsd,
    totalConIvaUsd,
    totalConIvaBs,
  };
}

/**
 * Construye el cuadro comparativo completo de las cotizaciones de una compra:
 * identifica la oferta seleccionada, la más económica (más favorable), las diferencias en $ y %,
 * y el semáforo no bloqueante («⚠️ 1 sola cotización» vs. «⚖️ N cotizaciones»).
 */
export function resumirComparativaCotizaciones(
  cotizaciones: readonly CotizacionAlternativa[] | null | undefined,
  rateBcv: number = 0,
): ResumenComparativaCotizaciones {
  const lista = Array.isArray(cotizaciones) ? cotizaciones : [];
  if (lista.length === 0) {
    return {
      totalCotizaciones: 0,
      cumpleMinimoDos: false,
      estadoBadge: 'sin_cotizacion',
      etiquetaBadge: '⚠️ Sin cotizaciones',
      seleccionada: null,
      masFavorable: null,
      ofertas: [],
      ahorroVsMasCaraUsd: 0,
    };
  }

  const conUsd = lista.map((c) => {
    const usdEquiv =
      Number(c.price_usd_equiv) > 0
        ? r2(Number(c.price_usd_equiv))
        : calcularEquivalenteUsd(Number(c.price) || 0, c.currency || 'USD', rateBcv, Number(c.exchange_rate) || 0);
    return { c, usdEquiv };
  });

  const positivas = conUsd.filter((x) => x.usdEquiv > 0);
  const minUsd = positivas.length > 0 ? Math.min(...positivas.map((x) => x.usdEquiv)) : 0;
  const maxUsd = positivas.length > 0 ? Math.max(...positivas.map((x) => x.usdEquiv)) : 0;

  let idxSel = conUsd.findIndex((x) => Boolean(x.c.is_selected));
  if (idxSel < 0) {
    idxSel = minUsd > 0 ? conUsd.findIndex((x) => x.usdEquiv === minUsd) : 0;
  }
  const usdSeleccionada = conUsd[idxSel]?.usdEquiv ?? minUsd;

  // Solo la primera con `minUsd` (o todas las empatadas en el mínimo) se marca como más favorable
  const evaluadas: CotizacionEvaluada[] = conUsd.map(({ c, usdEquiv }, idx) => {
    const esSeleccionada = idx === idxSel;
    const esMasFavorable = minUsd > 0 && Math.abs(usdEquiv - minUsd) < 0.005;
    const difFav = minUsd > 0 && usdEquiv > minUsd ? r2(usdEquiv - minUsd) : 0;
    const pctFav = minUsd > 0 && difFav > 0 ? Math.round((difFav / minUsd) * 1000) / 10 : 0;
    const difSel = usdSeleccionada > 0 ? r2(usdEquiv - usdSeleccionada) : 0;
    const cotLimpia: CotizacionAlternativa = {
      ...c,
      price_usd_equiv: usdEquiv,
    };
    return {
      ...cotLimpia,
      cotizacion: cotLimpia,
      usdEquiv,
      esSeleccionada,
      esMasFavorable,
      diferenciaVsFavorableUsd: difFav,
      diferenciaVsFavorablePct: pctFav,
      diferenciaVsSeleccionadaUsd: difSel,
      archivos: archivosDeCotizacion(c),
    };
  });

  const ordenada = [...evaluadas].sort((a, b) => {
    if (a.esSeleccionada !== b.esSeleccionada) return a.esSeleccionada ? -1 : 1;
    const ua = a.usdEquiv > 0 ? a.usdEquiv : Infinity;
    const ub = b.usdEquiv > 0 ? b.usdEquiv : Infinity;
    if (ua !== ub) return ua - ub;
    return String(a.supplier_name || '').localeCompare(String(b.supplier_name || ''), 'es');
  });

  const seleccionada = ordenada.find((x) => x.esSeleccionada) || ordenada[0] || null;
  const masFavorable = ordenada.find((x) => x.esMasFavorable) || ordenada[0] || null;
  const ahorroVsMasCaraUsd =
    seleccionada && maxUsd > seleccionada.usdEquiv ? r2(maxUsd - seleccionada.usdEquiv) : 0;

  const n = ordenada.length;
  const cumpleMinimoDos = n >= 2;

  return {
    totalCotizaciones: n,
    cumpleMinimoDos,
    estadoBadge: cumpleMinimoDos ? 'comparadas' : 'una_sola',
    etiquetaBadge: cumpleMinimoDos ? `⚖️ ${n} cotizaciones` : '⚠️ 1 sola cotización',
    seleccionada,
    masFavorable,
    ofertas: ordenada,
    ahorroVsMasCaraUsd,
  };
}

/**
 * Aplica una cotización ganadora sobre los renglones de un requerimiento y calcula
 * los nuevos totales (con y sin IVA) para sincronizar de forma idéntica Requerimiento y Por Pagar.
 */
export function aplicarCotizacionGanadoraARequerimiento(params: {
  itemsActuales: readonly RequirementLine[];
  ivaAlicuota?: number | null;
  ganadora: CotizacionAlternativa;
  todasLasCotizaciones: readonly CotizacionAlternativa[];
  suppliers?: readonly Supplier[];
  rateBcv?: number;
}): {
  cotizacionesActualizadas: CotizacionAlternativa[];
  itemsActualizados: RequirementLine[];
  supplierId: string | null;
  supplierName: string;
  subtotalSinIvaUsd: number;
  ivaUsd: number;
  totalConIvaUsd: number;
} {
  const {
    itemsActuales = [],
    ivaAlicuota = 0,
    ganadora,
    todasLasCotizaciones = [],
    suppliers = [],
    rateBcv = 0,
  } = params;

  const supMatch =
    (ganadora.supplier_id ? suppliers.find((s) => s.id === ganadora.supplier_id) : undefined) ??
    suppliers.find((s) => normProveedor(s.name) === normProveedor(ganadora.supplier_name));

  const supplierId = ganadora.supplier_id || supMatch?.id || null;
  const supplierName = String(supMatch?.name || ganadora.supplier_name || '').trim();

  const existeEnLista = todasLasCotizaciones.some((c) => c.id === ganadora.id);
  const baseLista = existeEnLista ? [...todasLasCotizaciones] : [...todasLasCotizaciones, ganadora];
  const cotizacionesActualizadas: CotizacionAlternativa[] = baseLista.map(({ es_base_actual: _omit, ...c }) => ({
    ...c,
    ...(c.id === ganadora.id
      ? {
          supplier_id: supplierId || c.supplier_id || null,
          supplier_name: supplierName || c.supplier_name,
          is_selected: true,
        }
      : { is_selected: false }),
  }));

  const tasaGan = Number(ganadora.exchange_rate) > 0 ? Number(ganadora.exchange_rate) : rateBcv;
  const currGan = String(ganadora.currency || 'USD').toUpperCase().trim();
  const toUsd = (monto: number): number => {
    if (currGan === 'USD' || currGan === 'USDT') return r2(monto);
    return calcularEquivalenteUsd(monto, currGan, rateBcv, tasaGan);
  };
  const toBs = (montoOriginal: number, montoUsd: number): number => {
    if (currGan === 'VES' || currGan === 'BS') return r2(montoOriginal);
    const t = tasaGan > 0 ? tasaGan : rateBcv;
    return t > 0 ? r2(montoUsd * t) : 0;
  };

  let itemsActualizados: RequirementLine[] = itemsActuales.map((it) => ({ ...it }));

  if (itemsActuales.length > 0) {
    if (Array.isArray(ganadora.presupuestos) && ganadora.presupuestos.length > 0) {
      itemsActualizados = itemsActuales.map((item, idx) => {
        const presLinea =
          ganadora.presupuestos!.find((p) => p.item_index === idx) ??
          ganadora.presupuestos!.find((p) => normProveedor(p.descripcion) === normProveedor(item.name)) ??
          (itemsActuales.length === 1 ? ganadora.presupuestos![0] : null);
        if (!presLinea) {
          return {
            ...item,
            supplier_id: supplierId || item.supplier_id,
            supplier_name: supplierName || item.supplier_name,
          };
        }
        const cant = Math.max(0.0001, Number(item.qty) || Number(presLinea.qty) || 1);
        const unitMoneda =
          presLinea.modo_precio === 'unidad'
            ? Number(presLinea.precio_unitario ?? presLinea.unit_price) || 0
            : (Number(presLinea.precio_total ?? presLinea.total_price) || 0) / cant;
        const totMoneda =
          presLinea.modo_precio === 'total'
            ? Number(presLinea.precio_total ?? presLinea.total_price) || 0
            : unitMoneda * cant;
        const unitUsd = toUsd(unitMoneda);
        const totUsd = toUsd(totMoneda);
        return {
          ...item,
          modo_precio: presLinea.modo_precio || 'unidad',
          est_price: unitUsd,
          price_usd: unitUsd,
          price_bs: toBs(unitMoneda, unitUsd),
          total_usd: totUsd,
          total_bs: toBs(totMoneda, totUsd),
          currency: 'USD',
          exchange_rate: tasaGan > 0 ? tasaGan : item.exchange_rate,
          supplier_id: supplierId || item.supplier_id,
          supplier_name: supplierName || item.supplier_name,
        };
      });
    } else if (itemsActuales.length === 1) {
      const item0 = itemsActuales[0];
      const cant = Math.max(0.0001, Number(item0.qty) || 1);
      const modoGan = ganadora.modo_precio || 'total';
      const totMoneda = Number(ganadora.price) || 0;
      const unitMoneda =
        modoGan === 'unidad' && Number(ganadora.unit_price) > 0
          ? Number(ganadora.unit_price)
          : totMoneda / cant;
      const totUsd = Number(ganadora.price_usd_equiv) > 0 ? r2(Number(ganadora.price_usd_equiv)) : toUsd(totMoneda);
      const unitUsd = modoGan === 'unidad' && Number(ganadora.unit_price) > 0 ? toUsd(unitMoneda) : r2(totUsd / cant);
      itemsActualizados = [
        {
          ...item0,
          modo_precio: modoGan,
          est_price: unitUsd,
          price_usd: unitUsd,
          price_bs: toBs(unitMoneda, unitUsd),
          total_usd: totUsd,
          total_bs: toBs(totMoneda, totUsd),
          currency: 'USD',
          exchange_rate: tasaGan > 0 ? tasaGan : item0.exchange_rate,
          supplier_id: supplierId || item0.supplier_id,
          supplier_name: supplierName || item0.supplier_name,
        },
      ];
    } else {
      // Varios ítems y la cotización ganadora se cargó por monto global sin desglose por línea:
      // repartir proporcionalmente al peso actual (o por cantidad si estaban en $0), cuadrando el centavo final.
      const metaTotalUsd =
        Number(ganadora.price_usd_equiv) > 0
          ? r2(Number(ganadora.price_usd_equiv))
          : toUsd(Number(ganadora.price) || 0);
      if (metaTotalUsd > 0) {
        const subActual = itemsActuales.reduce((s, it) => s + precioLineaUsd(it, rateBcv).totalUsd, 0);
        const sumQty = itemsActuales.reduce((s, it) => s + Math.max(0.0001, Number(it.qty) || 1), 0) || 1;
        let acumulado = 0;
        itemsActualizados = itemsActuales.map((item, idx) => {
          const cant = Math.max(0.0001, Number(item.qty) || 1);
          const esUltimo = idx === itemsActuales.length - 1;
          const peso =
            subActual > 0
              ? precioLineaUsd(item, rateBcv).totalUsd / subActual
              : cant / sumQty;
          const totUsd = esUltimo ? Math.max(0, r2(metaTotalUsd - acumulado)) : r2(metaTotalUsd * peso);
          acumulado = r2(acumulado + totUsd);
          const unitUsd = r2(totUsd / cant);
          return {
            ...item,
            modo_precio: 'total',
            est_price: unitUsd,
            price_usd: unitUsd,
            price_bs: toBs(0, unitUsd),
            total_usd: totUsd,
            total_bs: toBs(0, totUsd),
            currency: 'USD',
            exchange_rate: tasaGan > 0 ? tasaGan : item.exchange_rate,
            supplier_id: supplierId || item.supplier_id,
            supplier_name: supplierName || item.supplier_name,
          };
        });
      }
    }
  }

  const subtotalSinIvaUsd =
    itemsActualizados.length > 0
      ? r2(itemsActualizados.reduce((acc, it) => acc + precioLineaUsd(it, rateBcv).totalUsd, 0))
      : Number(ganadora.price_usd_equiv) > 0
        ? r2(Number(ganadora.price_usd_equiv))
        : toUsd(Number(ganadora.price) || 0);

  const baseGravableUsd =
    itemsActualizados.length > 0
      ? r2(itemsActualizados.reduce((acc, it) => acc + (it.exento ? 0 : precioLineaUsd(it, rateBcv).totalUsd), 0))
      : subtotalSinIvaUsd;

  const alic = Math.max(0, Number(ivaAlicuota) || 0);
  const ivaUsd = alic > 0 ? r2(baseGravableUsd * (alic / 100)) : 0;
  const totalConIvaUsd = r2(subtotalSinIvaUsd + ivaUsd);

  return {
    cotizacionesActualizadas,
    itemsActualizados,
    supplierId,
    supplierName,
    subtotalSinIvaUsd,
    ivaUsd,
    totalConIvaUsd,
  };
}
