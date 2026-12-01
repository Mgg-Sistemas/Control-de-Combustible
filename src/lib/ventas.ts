// VENTAS — la cuenta, el documento y los filtros del historial, en un solo lugar.
//
// Vive aparte de la pantalla (sin React ni Supabase) para poder probarlo de
// verdad: la plata de una venta no puede depender de que alguien lea bien un
// `useMemo` de 300 líneas. Ver `scripts/test-ventas.mjs`.
//
// REGLAS QUE BLINDA:
//  · El total de un renglón es cantidad × precio, redondeado a 2 decimales UNA
//    sola vez. Si se redondea al final, 3 renglones de 0.005 desaparecen.
//  · El IVA es OPCIONAL por venta (pedido del cliente): apagado = el precio es
//    el total. No se calcula "por si acaso".
//  · El equivalente en Bs se congela con la tasa del día de la venta. Si mañana
//    cambia la tasa, el papel impreso ayer NO cambia.
//  · Una CÉDULA (o un RIF) no puede entrar dos veces: se comparan solo los
//    DÍGITOS, así "V-12.345.678" y "V12345678" son la misma persona.
import { norm } from './text';

// ── Tipos ────────────────────────────────────────────────────────────────────
export type VentaDocKind = 'factura' | 'nota_entrega';
export type VentaCondicion = 'contado' | 'credito';
export type MetodoPago = 'bs' | 'transferencia' | 'pago_movil' | 'zelle' | 'usdt' | 'efectivo_usd';

/** Los métodos de pago, con su rótulo para la pantalla y el papel. */
export const METODOS_PAGO: { key: MetodoPago; label: string; icon: string }[] = [
  { key: 'bs', label: 'Bolívares (efectivo)', icon: '💵' },
  { key: 'transferencia', label: 'Transferencia', icon: '🏦' },
  { key: 'pago_movil', label: 'Pago móvil', icon: '📱' },
  { key: 'zelle', label: 'Zelle', icon: '💳' },
  { key: 'usdt', label: 'USDT', icon: '🪙' },
  { key: 'efectivo_usd', label: 'Dólares (efectivo)', icon: '💲' },
];
export const metodoLabel = (k?: MetodoPago | null): string =>
  METODOS_PAGO.find((m) => m.key === k)?.label ?? '—';

export const DOC_KINDS: { key: VentaDocKind; label: string; icon: string }[] = [
  { key: 'factura', label: 'Factura', icon: '🧾' },
  { key: 'nota_entrega', label: 'Nota de entrega', icon: '📄' },
];
export const docKindLabel = (k?: VentaDocKind | null): string =>
  DOC_KINDS.find((d) => d.key === k)?.label ?? '—';

/** Un renglón de la venta: material del inventario o servicio del catálogo. */
export type VentaItem = {
  kind: 'material' | 'servicio';
  item_id?: string | null;     // inventory_items.id (solo material: es lo que descuenta stock)
  service_id?: string | null;  // sales_services.id
  name: string;
  unit?: string | null;
  qty: number;
  price: number;               // $ por unidad (referencial, el usuario lo puede cambiar)

  // ── A QUÉ MÁQUINA SE LE HIZO (23-sep-2026) ────────────────────────────────
  // Pedido del cliente: poder elegir la maquinaria al vender un SERVICIO. Se
  // guarda el NOMBRE ya armado, no solo el id: la venta congela lo que se acordó,
  // igual que congela el nombre y el RIF del cliente. Si mañana le cambian el
  // encargado o la retiran del catálogo, el papel firmado no cambia.
  maquina_id?: string | null;   // contacto_maquinas.id, solo para saber de dónde salió
  maquina?: string | null;      // «EX-012 · EXCAVADORA CAT 320», como se imprime
  maquina_serial?: string | null;
  maquina_placa?: string | null;
};

export type VentaRow = {
  id?: string;
  code?: string | null;
  doc_kind: VentaDocKind;
  doc_number?: string | null;
  client_id?: string | null;
  client_name: string;
  client_doc?: string | null;
  sale_date: string;
  items?: VentaItem[] | null;
  subtotal?: number;
  con_iva?: boolean;
  iva_pct?: number;
  iva_monto?: number;
  total?: number;
  condicion: VentaCondicion;
  payment_method?: MetodoPago | null;
  rate_bs?: number;
  total_bs?: number;
  cuenta_id?: string | null;
  cxc_estado?: 'sin_enviar' | 'pendiente' | 'abonada' | 'pagada' | 'anulada' | null;
  cxc_monto?: number | null;
  cxc_abonado?: number | null;
  cxc_saldo?: number | null;
  cxc_vencimiento?: string | null;
  cxc_settled_at?: string | null;
  factura_url?: string | null;
  note?: string | null;
  created_by_name?: string | null;
};

export type EstadoCobranzaVenta = 'contado' | 'sin_enviar' | 'pendiente' | 'abonada' | 'pagada' | 'anulada';
export type EstadoSeleccionableVenta = 'contado' | 'credito' | 'por_cobrar' | 'abonada' | 'cobrada';
export type FiltroCobranzaVenta = 'todas' | 'contado' | 'credito' | 'por_cobrar_abierta' | 'abonada' | 'cobrada' | 'sin_enviar';

/** Los 5 estados seleccionables en una venta, alineados con las pastillas de filtro. */
export const ESTADOS_VENTA_SELECCIONABLES: {
  key: EstadoSeleccionableVenta;
  label: string;
  icon: string;
  ayuda: string;
}[] = [
  {
    key: 'contado',
    label: 'Contado',
    icon: '🟢',
    ayuda: 'Cobrada al momento de la venta (entra directo a Caja).',
  },
  {
    key: 'credito',
    label: 'Crédito',
    icon: '🟠',
    ayuda: 'Queda a crédito en Ventas sin enviarse aún; podrás enviarla cuando decidas con «📤 Enviar a Por cobrar».',
  },
  {
    key: 'por_cobrar',
    label: 'Por cobrar',
    icon: '🕓',
    ayuda: 'Se envía y sincroniza de inmediato con 💰 Por cobrar como saldo pendiente.',
  },
  {
    key: 'abonada',
    label: 'Abonada',
    icon: '🟡',
    ayuda: 'Se sincroniza con 💰 Por cobrar registrando el monto abonado y dejando el resto pendiente.',
  },
  {
    key: 'cobrada',
    label: 'Cobrada',
    icon: '✅',
    ayuda: 'Se sincroniza con 💰 Por cobrar y Caja como cobrada al 100%.',
  },
];

// ── Dinero ───────────────────────────────────────────────────────────────────
/** IVA de Venezuela. Es el valor por defecto; la venta guarda el que se usó. */
export const IVA_PCT = 16;

const n = (v: any): number => {
  const x = Number(v);
  return isFinite(x) ? x : 0;
};
/** Redondeo a 2 decimales "de dinero" (evita 17.169999999999998). */
export const money = (v: any): number => Math.round((n(v) + Number.EPSILON) * 100) / 100;

/** Total de UN renglón: cantidad × precio, redondeado ya. */
export const lineaTotal = (it: Pick<VentaItem, 'qty' | 'price'>): number => money(n(it?.qty) * n(it?.price));

/** Suma de los renglones (cada uno ya redondeado). */
export const subtotalDe = (items?: VentaItem[] | null): number =>
  money((items ?? []).reduce((a, it) => a + lineaTotal(it), 0));

/** IVA del subtotal. Si la venta va SIN IVA, es 0 (no se calcula "por si acaso"). */
export const ivaDe = (subtotal: number, conIva: boolean, pct: number = IVA_PCT): number =>
  conIva ? money(n(subtotal) * n(pct) / 100) : 0;

/** La cuenta completa de una venta, en $. */
export function cuentaDe(items?: VentaItem[] | null, conIva = false, pct: number = IVA_PCT) {
  const subtotal = subtotalDe(items);
  const iva = ivaDe(subtotal, conIva, pct);
  return { subtotal, iva, total: money(subtotal + iva) };
}

/** $ → Bs con la tasa dada (la del BCV del día de la venta). */
export const bsDeUsd = (usd: any, tasa: any): number => money(n(usd) * n(tasa));
/** Bs → $ (0 si no hay tasa: dividir entre 0 no es "gratis"). */
export const usdDeBs = (bs: any, tasa: any): number => (n(tasa) > 0 ? money(n(bs) / n(tasa)) : 0);

// ── Cédula / RIF · el CATÁLOGO DE CONTACTOS ─────────────────────────────────
//
// ⭐ 23-sep-2026: esto se mudó a `src/lib/contactos.ts`. La lista de clientes de
//    Ventas y la de proveedores de Compras pasaron a ser UN SOLO catálogo, el del
//    módulo 📇 Contactos (pedido del cliente). Acá quedan los re-exports para que
//    Ventas siga llamándolos por su nombre de siempre.
//
// ⚠️ NO VOLVER A ESCRIBIR ESTAS REGLAS AQUÍ. Dos sitios decidiendo cuándo una
//    cédula está repetida es como se termina con el mismo cliente dos veces y su
//    cuenta por cobrar partida en dos.
export {
  DOC_LETRAS, docCanonico, docDigitos, docTipoLabel, docValido, docDuplicado, esRif, esPersona,
  componerNombre, partirNombre, repartirBusqueda, limpiarNombre, validarContacto, filaContacto,
} from './contactos';
export type { DocLetra, ContactoRow } from './contactos';

/** Alias histórico: en Ventas un contacto se llama «cliente». */
export type ClienteRow = ContactoRowImport;
import type { ContactoRow as ContactoRowImport } from './contactos';
import { buscarContactos, contactoHaystack } from './contactos';

/** Todo lo buscable de un cliente. Es el del catálogo: una sola manera de buscar. */
export const clienteHaystack = contactoHaystack;
/** Busca clientes por CUALQUIER característica. Sin texto, devuelve todos. */
export const buscarClientes = buscarContactos;

// ── Servicios del catálogo ───────────────────────────────────────────────────
export type ServicioRow = { id: string; name: string; description?: string | null; price?: number | null; active?: boolean | null };

export const servicioHaystack = (s: ServicioRow): string =>
  norm([s.name, s.description, s.price].filter(Boolean).join(' '));

/** Busca servicios por cualquier característica (nombre, descripción, precio). */
export function buscarServicios<T extends ServicioRow>(lista: T[] | null | undefined, texto?: string | null): T[] {
  const q = norm(texto ?? '');
  const rows = lista ?? [];
  if (!q) return [...rows];
  return rows.filter((s) => servicioHaystack(s).includes(q));
}

// ── Cobranza (espejo vivo desde Cuentas por Cobrar → Ventas) ─────────────────
const fmtMontoCxc = (v: any): string => `$${money(v).toFixed(2)}`;

/** Estado real de cobranza de una venta según su condición y su cuenta en Por cobrar. */
export function estadoCobranzaVenta(v: VentaRow): EstadoCobranzaVenta {
  if (v.condicion !== 'credito') return 'contado';
  if (!v.cuenta_id || v.cxc_estado === 'sin_enviar') return 'sin_enviar';
  if (v.cxc_estado === 'anulada') return 'anulada';
  if (v.cxc_estado === 'pagada') return 'pagada';
  if (v.cxc_estado === 'abonada') return 'abonada';
  const monto = v.cxc_monto != null ? n(v.cxc_monto) : n(v.total);
  const abonado = n(v.cxc_abonado);
  const saldo = v.cxc_saldo != null ? n(v.cxc_saldo) : Math.max(0, money(monto - abonado));
  if (monto > 0 && saldo <= 0.005 && abonado > 0) return 'pagada';
  if (abonado > 0.005) return 'abonada';
  return 'pendiente';
}

/** Traduce el estado vivo de una venta a uno de los 5 botones seleccionables del formulario/tarjeta. */
export function estadoSeleccionableDeVenta(v: VentaRow): EstadoSeleccionableVenta {
  const est = estadoCobranzaVenta(v);
  if (est === 'contado') return 'contado';
  if (est === 'sin_enviar' || est === 'anulada') return 'credito';
  if (est === 'abonada') return 'abonada';
  if (est === 'pagada') return 'cobrada';
  return 'por_cobrar';
}

/** Valida los datos requeridos al elegir cualquiera de los 5 estados de una venta. */
export function validarEstadoSeleccionableVenta(datos: {
  estado: EstadoSeleccionableVenta;
  tieneCliente: boolean;
  totalUsd: number;
  montoAbono?: number | null;
}): string | null {
  if (datos.estado !== 'contado' && !datos.tieneCliente) {
    return 'Elige primero el cliente o proveedor (es a quien se le cobra).';
  }
  if (datos.estado === 'abonada') {
    const tot = money(datos.totalUsd);
    const ab = money(datos.montoAbono);
    if (!(tot > 0)) {
      return 'El total de la venta debe ser mayor a $0 para registrar un abono parcial.';
    }
    if (!(ab > 0)) {
      return 'Escribe el monto abonado por el cliente (mayor a $0).';
    }
    if (ab >= tot) {
      return 'El abono iguala o supera el total: elige el estado «✅ Cobrada».';
    }
  }
  return null;
}

/** Prepara los campos base de `sales` según el estado elegido por el usuario. */
export function camposBaseEstadoVenta(
  estado: EstadoSeleccionableVenta,
  metodo: MetodoPago,
): {
  condicion: VentaCondicion;
  payment_method: MetodoPago | null;
  cxc_estado?: 'sin_enviar';
  requiereSyncEstadoRpc: boolean;
} {
  if (estado === 'contado') {
    return { condicion: 'contado', payment_method: metodo, requiereSyncEstadoRpc: false };
  }
  if (estado === 'credito') {
    return {
      condicion: 'credito',
      payment_method: null,
      cxc_estado: 'sin_enviar',
      requiereSyncEstadoRpc: false,
    };
  }
  return {
    condicion: 'credito',
    payment_method: null,
    requiereSyncEstadoRpc: true,
  };
}

/** Conteos vivos por cada pastilla de filtro para mostrar cuántos documentos hay en cada estado. */
export function contarPorFiltroCobranza(rows: VentaRow[] | null | undefined) {
  const list = rows ?? [];
  let contado = 0;
  let credito = 0;
  let porCobrar = 0;
  let abonada = 0;
  let cobrada = 0;
  let sinEnviar = 0;
  list.forEach((v) => {
    const est = estadoCobranzaVenta(v);
    if (est === 'contado') {
      contado += 1;
      return;
    }
    credito += 1;
    if (est === 'sin_enviar' || est === 'anulada') sinEnviar += 1;
    else if (est === 'pagada') cobrada += 1;
    else if (est === 'abonada') {
      abonada += 1;
      porCobrar += 1;
    } else {
      porCobrar += 1;
    }
  });
  return {
    todas: list.length,
    contado,
    credito,
    por_cobrar_abierta: porCobrar,
    abonada,
    cobrada,
    sin_enviar: sinEnviar,
  };
}

/** Rótulo legible en español del estado de la venta y su cuenta por cobrar. */
export function etiquetaCobranzaVenta(v: VentaRow): string {
  const est = estadoCobranzaVenta(v);
  if (est === 'contado') return `🟢 Contado · ${metodoLabel(v.payment_method)}`;
  const monto = v.cxc_monto != null ? money(v.cxc_monto) : money(v.total);
  const abonado = money(v.cxc_abonado);
  const saldo = v.cxc_saldo != null ? money(v.cxc_saldo) : Math.max(0, money(monto - abonado));
  if (est === 'sin_enviar') return '⚠️ Crédito · Sin enviar a Por cobrar';
  if (est === 'anulada') return '🚫 Por cobrar anulada · Reenviar si aplica';
  if (est === 'pagada') return `✅ Cobrada en Por cobrar (${fmtMontoCxc(monto)})`;
  if (est === 'abonada') return `🟡 Abonada ${fmtMontoCxc(abonado)} · Resta ${fmtMontoCxc(saldo)}`;
  return `🟠 Por cobrar · Pendiente ${fmtMontoCxc(saldo)}`;
}

/** Totales de cuentas por cobrar reflejados sobre un conjunto de ventas. */
export function totalesCobranzaVentas(rows: VentaRow[] | null | undefined) {
  let pendiente = 0;
  let abonado = 0;
  let cobrado = 0;
  let sinEnviar = 0;
  (rows ?? []).forEach((v) => {
    const est = estadoCobranzaVenta(v);
    if (est === 'contado') return;
    const monto = v.cxc_monto != null ? money(v.cxc_monto) : money(v.total);
    const ab = money(v.cxc_abonado);
    const sal = v.cxc_saldo != null ? money(v.cxc_saldo) : Math.max(0, money(monto - ab));
    if (est === 'sin_enviar' || est === 'anulada') sinEnviar += 1;
    else if (est === 'pagada') cobrado += monto;
    else {
      pendiente += sal;
      abonado += ab;
    }
  });
  return {
    porCobrarSaldo: money(pendiente),
    abonadoParcial: money(abonado),
    cobradoCredito: money(cobrado),
    sinEnviarCount: sinEnviar,
  };
}

/** Clasifica las ventas marcadas con casilla para acciones en lote (Por cobrar / PDF). */
export function resumenSeleccionVentas<T extends VentaRow>(
  rows: T[] | null | undefined,
  selectedIds: Set<string> | string[] | null | undefined,
) {
  const set = selectedIds instanceof Set ? selectedIds : new Set(selectedIds ?? []);
  const seleccionadas = (rows ?? []).filter((r) => r.id && set.has(r.id));
  let totalUsd = 0;
  let totalBs = 0;
  const creditoSinEnviarIds: string[] = [];
  const contadoIds: string[] = [];
  const yaActivasIds: string[] = [];
  seleccionadas.forEach((v) => {
    const id = String(v.id);
    totalUsd += n(v.total);
    totalBs += n(v.total_bs);
    const est = estadoCobranzaVenta(v);
    if (est === 'contado') contadoIds.push(id);
    else if (est === 'sin_enviar' || est === 'anulada') creditoSinEnviarIds.push(id);
    else yaActivasIds.push(id);
  });
  return {
    seleccionadas,
    cantidad: seleccionadas.length,
    totalUsd: money(totalUsd),
    totalBs: money(totalBs),
    creditoSinEnviarIds,
    contadoIds,
    yaActivasIds,
  };
}

// ── Historial ────────────────────────────────────────────────────────────────
export type VentaFiltro = {
  desde?: string | null;          // ISO 'YYYY-MM-DD'
  hasta?: string | null;
  texto?: string | null;          // busca por TODAS las características
  docKind?: VentaDocKind | 'todas' | null;
  condicion?: VentaCondicion | 'todas' | null;
  cobranza?: FiltroCobranzaVenta | null;
  metodo?: MetodoPago | 'todos' | null;
  clientId?: string | null;
};

/** Todo lo buscable de una venta: código, documento, cliente, método, máquinas y renglones. */
export const ventaHaystack = (v: VentaRow): string =>
  norm([
    v.code, v.doc_number, docKindLabel(v.doc_kind), v.client_name, v.client_doc,
    v.condicion === 'credito' ? 'credito' : 'contado',
    etiquetaCobranzaVenta(v),
    metodoLabel(v.payment_method), v.note, v.created_by_name,
    (v.items ?? []).map((it) => `${it.name} ${it.unit ?? ''} ${it.maquina ?? ''} ${it.maquina_placa ?? ''} ${it.maquina_serial ?? ''}`).join(' '),
  ].filter(Boolean).join(' '));

/**
 * Filtra el historial. El rango de fechas es INCLUSIVO en los dos extremos y
 * tolera que vengan al revés (desde > hasta): se ordenan solos, porque quien
 * escribe las fechas no tiene por qué acordarse de cuál va primero.
 */
export function filtrarVentas<T extends VentaRow>(rows: T[] | null | undefined, f: VentaFiltro = {}): T[] {
  let desde = f.desde || '';
  let hasta = f.hasta || '';
  if (desde && hasta && desde > hasta) { const t = desde; desde = hasta; hasta = t; }
  const q = norm(f.texto ?? '');
  return (rows ?? []).filter((v) => {
    const d = String(v.sale_date ?? '').slice(0, 10);
    if (desde && d < desde) return false;
    if (hasta && d > hasta) return false;
    if (f.docKind && f.docKind !== 'todas' && v.doc_kind !== f.docKind) return false;
    if (f.condicion && f.condicion !== 'todas' && v.condicion !== f.condicion) return false;
    if (f.cobranza && f.cobranza !== 'todas') {
      const est = estadoCobranzaVenta(v);
      if (f.cobranza === 'contado' && est !== 'contado') return false;
      if (f.cobranza === 'credito' && v.condicion !== 'credito') return false;
      if (f.cobranza === 'por_cobrar_abierta' && est !== 'pendiente' && est !== 'abonada') return false;
      if (f.cobranza === 'abonada' && est !== 'abonada') return false;
      if (f.cobranza === 'cobrada' && est !== 'pagada') return false;
      if (f.cobranza === 'sin_enviar' && est !== 'sin_enviar' && est !== 'anulada') return false;
    }
    if (f.metodo && f.metodo !== 'todos' && v.payment_method !== f.metodo) return false;
    if (f.clientId && v.client_id !== f.clientId) return false;
    if (q && !ventaHaystack(v).includes(q)) return false;
    return true;
  });
}

/** Totales de un conjunto de ventas (para las tarjetas del historial). */
export function totalesVentas(rows: VentaRow[] | null | undefined) {
  const list = rows ?? [];
  let usd = 0, bs = 0, credito = 0, contado = 0;
  list.forEach((v) => {
    usd += n(v.total);
    bs += n(v.total_bs);
    if (v.condicion === 'credito') credito += n(v.total); else contado += n(v.total);
  });
  return { ventas: list.length, usd: money(usd), bs: money(bs), credito: money(credito), contado: money(contado) };
}

/** Agrupa el historial POR CLIENTE (lo que se le ha vendido a cada quien). */
export function porCliente<T extends VentaRow>(rows: T[] | null | undefined) {
  const map = new Map<string, { key: string; name: string; doc: string; ventas: T[]; usd: number; credito: number }>();
  (rows ?? []).forEach((v) => {
    const key = v.client_id ?? `sin:${norm(v.client_name)}`;
    if (!map.has(key)) map.set(key, { key, name: v.client_name, doc: v.client_doc ?? '', ventas: [], usd: 0, credito: 0 });
    const g = map.get(key)!;
    g.ventas.push(v);
    g.usd = money(g.usd + n(v.total));
    if (v.condicion === 'credito') g.credito = money(g.credito + n(v.total));
  });
  return [...map.values()].sort((a, b) => b.usd - a.usd);
}
