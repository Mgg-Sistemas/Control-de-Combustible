// 💵 COBROS DE SERVICIO — las cuentas por cobrar que nacieron de una VENTA DE
// SERVICIO, agrupadas por EMPRESA, para que Tesorería las vea y las cobre.
//
// Pedido del cliente: «extraer de Mantenimiento Preventivo las CxC de servicios,
// reflejarlas por empresa y que al tildarlas queden en cero».
//
// ⭐ QUÉ ES Y QUÉ NO ES ESTO
//   · NO es un módulo contable nuevo. Lee las MISMAS tablas de siempre
//     (`cuentas`, `cuenta_abonos`, `sales`) y cobra con el MISMO insert de abono
//     que usa 💰 Por cobrar. Un solo registro, sin doble conteo.
//   · NO descuenta de los pagos/horas del Consolidado. Muestra plata por cobrar.
//   · «Cobrada» NO borra la cuenta: la cuenta sigue, con su abono, su fecha, su
//     método y quién lo registró. Por eso todo se calcula desde `cuenta_abonos`
//     y no desde un booleano.
//
// ⭐ QUÉ CUENTA COMO SERVICIO
//   La cuenta cuyo `sale_id` apunta a una venta de servicio PURO (todos los
//   renglones `kind='servicio'`). Reusa la regla de `ventaServicios.ts`: una venta
//   mixta (material + servicio) NO entra acá — su plata ya se cuenta en Ventas.
//
// ⭐ CÓMO SE SABE LA EMPRESA (en este orden, y sin inventar)
//   1. `cuentas.company_id`
//   2. el cliente de la venta → `contactos.company_id`
//   3. la etiqueta `[EMPRESA:…]` o el nombre de la empresa en la nota/concepto
//   4. «Sin empresa» (se muestra aparte; nunca se esconde)
//   La empresa DUEÑA DE LA MÁQUINA no se usa como fuente: en el histórico hay
//   `maquina_id` que ya no existen en `machinery` y el deudor correcto es a quien
//   se le vendió el servicio.
//
// Regla pura, sin React ni Supabase. Prueba: scripts/test-cobros-servicio.mjs
import {
  ID_SIN_EMPRESA,
  NOMBRE_SIN_EMPRESA,
  resolverEmpresaDeCuenta,
  type InfoEmpresaCuenta,
} from './cuentasEmpresa';
import { esVentaDeServicio, renglonesDeServicio } from './ventaServicios';
import { norm } from './text';
import type { VentaItem, VentaRow } from './ventas';

// ── Tipos mínimos de entrada ────────────────────────────────────────────────
// Se piden solo las columnas que se usan, para que la prueba pueda pasar datos
// inventados y para no atarse a la forma completa de `Cuenta`/`Sale`.
export type CuentaCobroMin = {
  id: string;
  tipo?: 'por_pagar' | 'por_cobrar' | string;
  company_id?: string | null;
  client_id?: string | null;
  sale_id?: string | null;
  contraparte?: string | null;
  concepto?: string | null;
  documento?: string | null;
  monto?: number | string | null;
  fecha_emision?: string | null;
  fecha_vencimiento?: string | null;
  estado?: 'pendiente' | 'pagada' | 'anulada' | string | null;
  nota?: string | null;
};

export type AbonoCobroMin = {
  id?: string;
  cuenta_id: string;
  monto?: number | string | null;
  fecha?: string | null;
  created_at?: string | null;
  metodo?: string | null;
  referencia?: string | null;
  nota?: string | null;
  usuarioNombre?: string | null;
};

export type VentaCobroMin = {
  id: string;
  code?: string | null;
  doc_number?: string | null;
  client_id?: string | null;
  client_name?: string | null;
  sale_date?: string | null;
  items?: VentaItem[] | null;
  total?: number | string | null;
  cuenta_id?: string | null;
};

export type EmpresaMin = { id: string; name: string };
export type ContactoMin = { id: string; company_id?: string | null };

// ── Qué muestra cada fila ───────────────────────────────────────────────────
export type EstadoCobroServicio = 'pendiente' | 'abonada' | 'cobrada' | 'anulada';

export type CobroRegistrado = {
  fecha: string;
  monto: number;
  metodo: string | null;
  referencia: string | null;
  nota: string | null;
  usuario: string | null;
};

export type MaquinaServicioCobro = {
  maquinaId: string | null;
  code: string;
  placa: string;
  servicio: string;
};

export type FilaCobroServicio = {
  cuentaId: string;
  ventaId: string | null;
  ventaCodigo: string | null;
  documento: string | null;
  cliente: string;
  empresaId: string;
  empresaNombre: string;
  /** Fecha de emisión de la cuenta (AAAA-MM-DD). */
  fecha: string;
  vencimiento: string | null;
  concepto: string;
  /** «EX-012 · MANTENIMIENTO» — lo que se le hizo y a qué máquina. */
  servicios: string;
  /** Detalle estructurado con código + placa de cada máquina atendida. */
  maquinasDetalle: MaquinaServicioCobro[];
  /** Nota original de la cuenta (para anexar historial al cobrar sin perder etiquetas). */
  notaCuenta: string | null;
  /** ¿Nació de una venta de servicio puro? false = cuenta manual («otros»). */
  esServicio: boolean;
  /** Se marcó «pagada» a mano, sin abonos que la respalden (datos viejos). */
  pagadaAMano: boolean;
  monto: number;
  abonado: number;
  saldo: number;
  estado: EstadoCobroServicio;
  cobros: CobroRegistrado[];
  ultimoCobro: CobroRegistrado | null;
};

// ── Utilidades de dinero y fecha ────────────────────────────────────────────
const n = (v: unknown): number => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
/** Redondeo "de dinero" a 2 decimales (evita 17.169999999999998). */
const money = (v: unknown): number => Math.round((n(v) + Number.EPSILON) * 100) / 100;
const dia = (v: unknown): string => String(v ?? '').slice(0, 10);
const EPS = 0.005;

/** Estado visible a partir de la cuenta y sus abonos (nunca de un booleano). */
export function estadoCobroServicio(c: {
  estado?: string | null;
  monto: number;
  abonado: number;
}): EstadoCobroServicio {
  if (c.estado === 'anulada') return 'anulada';
  const saldo = money(c.monto - c.abonado);
  if (c.estado === 'pagada' || (c.monto > 0 && saldo <= EPS)) return 'cobrada';
  if (c.abonado > EPS) return 'abonada';
  return 'pendiente';
}

/** Lo que se debía al cierre de `hasta` (solo cuentan los abonos hechos hasta esa fecha). */
export function saldoAlCierre(fila: FilaCobroServicio, hasta: string | null | undefined): number {
  // «Pagada» a mano (sin abonos que la respalden): ya no se debe. Sin fecha de
  // cobro confiable, no se inventa deuda histórica.
  if (fila.pagadaAMano) return 0;
  const corte = dia(hasta);
  if (!corte) return fila.saldo;
  const abonado = fila.cobros
    .filter((a) => !a.fecha || a.fecha <= corte)
    .reduce((s, a) => s + a.monto, 0);
  return Math.max(0, money(fila.monto - abonado));
}

/**
 * Estado que tenía la cuenta AL CIERRE de `hasta`, mirando solo los abonos de
 * esa fecha o anteriores.
 *
 * ⭐ Para qué: si una cuenta se cobró en diciembre, HOY está 🟢 cobrada, pero al
 * cierre de noviembre todavía se debía. En el modo «pendientes al cierre» la
 * deuda histórica no puede desaparecer por un cobro posterior.
 */
export function estadoAlCierre(
  fila: FilaCobroServicio,
  hasta: string | null | undefined,
): EstadoCobroServicio {
  if (fila.estado === 'anulada') return 'anulada';
  if (!dia(hasta)) return fila.estado;
  const saldo = saldoAlCierre(fila, hasta);
  if (fila.monto > 0 && saldo <= EPS) return 'cobrada';
  // Cuenta marcada «pagada» a mano, sin abonos que la respalden: no se inventa
  // una deuda histórica que nadie registró. (Pasa con datos viejos.)
  if (fila.pagadaAMano) return 'cobrada';
  const abonado = money(fila.monto - saldo);
  return abonado > EPS ? 'abonada' : 'pendiente';
}

// ── Empresa ─────────────────────────────────────────────────────────────────
function empresaDe(
  c: CuentaCobroMin,
  venta: VentaCobroMin | null,
  companies: readonly EmpresaMin[],
  contactos: readonly ContactoMin[],
): InfoEmpresaCuenta {
  const porId = (id?: string | null): InfoEmpresaCuenta | null => {
    const clean = String(id ?? '').trim();
    if (!clean) return null;
    const co = companies.find((x) => x.id === clean);
    return co ? { id: co.id, name: co.name } : null;
  };

  // 1. La cuenta ya trae su empresa.
  const directa = porId(c.company_id);
  if (directa) return directa;

  // 2. El cliente de la venta tiene empresa en el catálogo de contactos.
  const clientId = venta?.client_id ?? c.client_id ?? null;
  if (clientId) {
    const contacto = contactos.find((x) => x.id === clientId);
    const delCliente = porId(contacto?.company_id);
    if (delCliente) return delCliente;
  }

  // 3. Etiqueta [EMPRESA:…] / nombre en la nota o el concepto.
  const deTexto = resolverEmpresaDeCuenta(
    { company_id: c.company_id ?? null, nota: c.nota ?? null, concepto: c.concepto ?? '' },
    { companies: companies as any },
  );
  if (deTexto.id !== ID_SIN_EMPRESA) return deTexto;

  // 4. Si el contacto o contraparte lleva literalmente el nombre de la empresa del catálogo.
  const textoCliente = `${c.contraparte ?? ''} ${venta?.client_name ?? ''}`.trim();
  if (textoCliente) {
    const deClienteTexto = resolverEmpresaDeCuenta(
      { concepto: textoCliente },
      { companies: companies as any },
    );
    if (deClienteTexto.id !== ID_SIN_EMPRESA) return deClienteTexto;
  }

  return { id: ID_SIN_EMPRESA, name: NOMBRE_SIN_EMPRESA };
}

/** Detalle estructurado de máquinas (código + placa) y servicios de una venta. */
export function detalleMaquinasDeVenta(
  venta: VentaCobroMin | null | undefined,
  placasPorMaquina?: ReadonlyMap<string, string> | null,
): MaquinaServicioCobro[] {
  const items = renglonesDeServicio((venta ?? null) as VentaRow | null);
  if (!items.length) return [];
  const vistos = new Set<string>();
  const out: MaquinaServicioCobro[] = [];
  for (const it of items) {
    const maqId = it.maquina_id ? String(it.maquina_id).trim() : null;
    const code = String(it.maquina ?? '').trim();
    const placaCatalogo =
      (maqId && placasPorMaquina?.get(maqId)) ||
      (code && placasPorMaquina?.get(`code:${norm(code)}`)) ||
      '';
    const placa =
      String(it.maquina_placa ?? '').trim() ||
      String(placaCatalogo).trim() ||
      String(it.maquina_serial ?? '').trim();
    const servicio = String(it.name ?? '').trim();
    const key = `${code}|${placa}|${servicio}`;
    if (!code && !servicio) continue;
    if (vistos.has(key)) continue;
    vistos.add(key);
    out.push({ maquinaId: maqId, code, placa, servicio });
  }
  return out;
}

/** «EX-012 · MANTENIMIENTO» para cada renglón de servicio, sin repetir. */
export function serviciosDeVenta(
  venta: VentaCobroMin | null | undefined,
  placasPorMaquina?: ReadonlyMap<string, string> | null,
): string {
  const items = detalleMaquinasDeVenta(venta, placasPorMaquina);
  if (!items.length) return '';
  const vistos = new Set<string>();
  const partes: string[] = [];
  for (const it of items) {
    const maqConPlaca = it.code
      ? (it.placa && !norm(it.code).includes(norm(it.placa)) ? `${it.code} (${it.placa})` : it.code)
      : '';
    const txt = [maqConPlaca, it.servicio].filter(Boolean).join(' · ');
    if (!txt || vistos.has(txt)) continue;
    vistos.add(txt);
    partes.push(txt);
  }
  return partes.join('; ');
}

// ── Construcción de las filas ───────────────────────────────────────────────
export type EntradaCobrosServicio = {
  cuentas: readonly CuentaCobroMin[];
  abonos: readonly AbonoCobroMin[];
  ventas: readonly VentaCobroMin[];
  companies?: readonly EmpresaMin[];
  contactos?: readonly ContactoMin[];
  /** Mapa opcional id o `code:<norm>` -> placa/serial del catálogo de maquinaria. */
  placasPorMaquina?: ReadonlyMap<string, string> | null;
  /** false (por defecto) = solo servicios. true = suma también las cuentas manuales. */
  incluirOtros?: boolean;
};

/**
 * Arma las filas de la vista. NO filtra por fecha ni por empresa: eso lo hace
 * `filtrarCobrosServicio`, para poder mostrar conteos y totales coherentes.
 *
 * Quedan afuera, siempre:
 *   · las cuentas que no son por cobrar,
 *   · las de monto $0 (un servicio sin precio no es plata por cobrar),
 *   · las manuales cuando `incluirOtros` es false.
 */
export function construirCobrosServicio(entrada: EntradaCobrosServicio): FilaCobroServicio[] {
  const companies = entrada.companies ?? [];
  const contactos = entrada.contactos ?? [];
  const incluirOtros = Boolean(entrada.incluirOtros);

  const ventaPorId = new Map<string, VentaCobroMin>();
  const ventaPorCuenta = new Map<string, VentaCobroMin>();
  for (const v of entrada.ventas) {
    if (v.id) ventaPorId.set(v.id, v);
    if (v.cuenta_id) ventaPorCuenta.set(v.cuenta_id, v);
  }

  const abonosPorCuenta = new Map<string, AbonoCobroMin[]>();
  for (const a of entrada.abonos) {
    if (!a?.cuenta_id) continue;
    const arr = abonosPorCuenta.get(a.cuenta_id) ?? [];
    arr.push(a);
    abonosPorCuenta.set(a.cuenta_id, arr);
  }

  const filas: FilaCobroServicio[] = [];

  for (const c of entrada.cuentas) {
    if (c.tipo && c.tipo !== 'por_cobrar') continue;

    const venta =
      (c.sale_id ? ventaPorId.get(c.sale_id) : undefined) ??
      ventaPorCuenta.get(c.id) ??
      null;

    const esServicio = Boolean(venta && esVentaDeServicio(venta as VentaRow));
    if (!esServicio && !incluirOtros) continue;

    const monto = money(c.monto);
    if (!(monto > 0)) continue; // VTA-0002 ($0) queda fuera de totales

    const cobros: CobroRegistrado[] = (abonosPorCuenta.get(c.id) ?? [])
      .map((a) => ({
        fecha: dia(a.fecha) || dia(a.created_at),
        monto: money(a.monto),
        metodo: a.metodo ?? null,
        referencia: a.referencia ?? null,
        nota: a.nota ?? null,
        usuario: a.usuarioNombre ?? null,
      }))
      .filter((a) => a.monto > 0)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));

    const abonado = money(cobros.reduce((s, a) => s + a.monto, 0));
    const saldo = Math.max(0, money(monto - abonado));
    const empresa = empresaDe(c, venta, companies, contactos);

    filas.push({
      cuentaId: c.id,
      ventaId: venta?.id ?? null,
      ventaCodigo: venta?.code ?? null,
      documento: c.documento ?? venta?.doc_number ?? null,
      cliente: String(c.contraparte ?? venta?.client_name ?? '').trim() || 'Sin cliente',
      empresaId: empresa.id,
      empresaNombre: empresa.name,
      fecha: dia(c.fecha_emision) || dia(venta?.sale_date),
      vencimiento: c.fecha_vencimiento ? dia(c.fecha_vencimiento) : null,
      concepto: String(c.concepto ?? '').trim(),
      servicios: esServicio ? serviciosDeVenta(venta, entrada.placasPorMaquina) : '',
      maquinasDetalle: esServicio ? detalleMaquinasDeVenta(venta, entrada.placasPorMaquina) : [],
      notaCuenta: c.nota ?? null,
      esServicio,
      pagadaAMano: c.estado === 'pagada' && abonado <= EPS,
      monto,
      abonado,
      saldo,
      estado: estadoCobroServicio({ estado: c.estado, monto, abonado }),
      cobros,
      ultimoCobro: cobros[0] ?? null,
    });
  }

  return filas;
}

// ── Filtros ─────────────────────────────────────────────────────────────────
export type ModoFechaCobros = 'emitidas' | 'pendientes_al_cierre';

export type FiltrosCobros = {
  /** IDs de empresa; vacío = todas. ID_SIN_EMPRESA es una opción más. */
  empresas?: ReadonlySet<string> | null;
  /** Estados visibles; vacío/null = todos. */
  estados?: ReadonlySet<EstadoCobroServicio> | null;
  modo?: ModoFechaCobros;
  desde?: string | null;
  hasta?: string | null;
  texto?: string | null;
};

/** Todo lo que se puede buscar de una fila. */
export function haystackCobro(f: FilaCobroServicio): string {
  return norm([
    f.ventaCodigo, f.documento, f.cliente, f.empresaNombre, f.concepto, f.servicios,
    ...(f.maquinasDetalle ?? []).map((m) => `${m.code} ${m.placa} ${m.servicio}`),
    f.ultimoCobro?.referencia, f.ultimoCobro?.metodo,
  ].filter(Boolean).join(' '));
}

/**
 * Filtra las filas.
 *
 * `modo`:
 *   · 'emitidas'              → las emitidas DENTRO del rango.
 *   · 'pendientes_al_cierre'  → las que YA existían al `hasta` y seguían debiendo
 *                               plata a esa fecha (los abonos posteriores no
 *                               borran la deuda histórica).
 */
export function filtrarCobrosServicio(
  filas: readonly FilaCobroServicio[],
  filtros: FiltrosCobros = {},
): FilaCobroServicio[] {
  const empresas = filtros.empresas ?? null;
  const estados = filtros.estados ?? null;
  const modo = filtros.modo ?? 'pendientes_al_cierre';
  const desde = dia(filtros.desde);
  const hasta = dia(filtros.hasta);
  const texto = norm(filtros.texto ?? '');

  return filas.filter((f) => {
    if (empresas && empresas.size > 0 && !empresas.has(f.empresaId)) return false;

    if (modo === 'emitidas') {
      if (estados && estados.size > 0 && !estados.has(f.estado)) return false;
      if (desde && f.fecha && f.fecha < desde) return false;
      if (hasta && f.fecha && f.fecha > hasta) return false;
      // Una fila sin fecha se muestra: esconderla sería perder plata.
    } else {
      if (hasta && f.fecha && f.fecha > hasta) return false;
      // El estado se evalúa A LA FECHA DE CORTE, no con el de hoy: una cuenta
      // que se cobró después seguía debiendo al cierre.
      const estado = estadoAlCierre(f, hasta);
      if (estados && estados.size > 0 && !estados.has(estado)) return false;
      // Sin filtro de estado («Todas») se muestra todo lo que existía al cierre;
      // las anuladas van aparte con su chip y nunca suman.
    }

    if (texto && !haystackCobro(f).includes(texto)) return false;
    return true;
  });
}

// ── Totales ─────────────────────────────────────────────────────────────────
export type TotalesCobros = {
  cuentas: number;
  monto: number;
  abonado: number;
  saldo: number;
  pendientes: number;
  abonadas: number;
  cobradas: number;
  sinEmpresa: number;
  sinEmpresaSaldo: number;
};

/**
 * Totales de lo que se está viendo. Las anuladas nunca suman.
 * Si se pasa `hasta`, el saldo es el del CIERRE de esa fecha (coherente con el
 * modo «pendientes al cierre»); si no, el saldo de hoy.
 */
export function totalesCobrosServicio(
  filas: readonly FilaCobroServicio[],
  hasta?: string | null,
): TotalesCobros {
  const estadoDe = (f: FilaCobroServicio) => (hasta ? estadoAlCierre(f, hasta) : f.estado);
  const vivas = filas.filter((f) => estadoDe(f) !== 'anulada');
  const saldoDe = (f: FilaCobroServicio) => (hasta ? saldoAlCierre(f, hasta) : f.saldo);
  const abonadoDe = (f: FilaCobroServicio) => (hasta ? money(f.monto - saldoDe(f)) : f.abonado);

  return {
    cuentas: vivas.length,
    monto: money(vivas.reduce((s, f) => s + f.monto, 0)),
    abonado: money(vivas.reduce((s, f) => s + abonadoDe(f), 0)),
    saldo: money(vivas.reduce((s, f) => s + saldoDe(f), 0)),
    pendientes: vivas.filter((f) => estadoDe(f) === 'pendiente').length,
    abonadas: vivas.filter((f) => estadoDe(f) === 'abonada').length,
    cobradas: vivas.filter((f) => estadoDe(f) === 'cobrada').length,
    sinEmpresa: vivas.filter((f) => f.empresaId === ID_SIN_EMPRESA).length,
    sinEmpresaSaldo: money(
      vivas.filter((f) => f.empresaId === ID_SIN_EMPRESA).reduce((s, f) => s + saldoDe(f), 0),
    ),
  };
}

// ── Resumen por empresa (las tarjetas de arriba y las cabeceras) ────────────
export type ResumenEmpresaCobros = {
  empresaId: string;
  empresaNombre: string;
  cuentas: number;
  monto: number;
  abonado: number;
  saldo: number;
};

/** Una fila por empresa con su plata. Ordenado por saldo (lo que más se debe, arriba). */
export function resumirCobrosPorEmpresa(
  filas: readonly FilaCobroServicio[],
  hasta?: string | null,
): ResumenEmpresaCobros[] {
  const mapa = new Map<string, ResumenEmpresaCobros>();
  for (const f of filas) {
    const estado = hasta ? estadoAlCierre(f, hasta) : f.estado;
    if (estado === 'anulada') continue;
    const saldo = hasta ? saldoAlCierre(f, hasta) : f.saldo;
    const abonado = hasta ? money(f.monto - saldo) : f.abonado;
    const acc = mapa.get(f.empresaId) ?? {
      empresaId: f.empresaId,
      empresaNombre: f.empresaNombre,
      cuentas: 0,
      monto: 0,
      abonado: 0,
      saldo: 0,
    };
    acc.cuentas += 1;
    acc.monto = money(acc.monto + f.monto);
    acc.abonado = money(acc.abonado + abonado);
    acc.saldo = money(acc.saldo + saldo);
    mapa.set(f.empresaId, acc);
  }
  return Array.from(mapa.values()).sort(
    (a, b) => b.saldo - a.saldo || a.empresaNombre.localeCompare(b.empresaNombre),
  );
}

/**
 * Agrupa las filas ya filtradas por empresa, en el mismo orden del resumen.
 * Devuelve `{ empresa, filas }` listo para dibujar una sección por empresa.
 */
export function agruparCobrosPorEmpresa(
  filas: readonly FilaCobroServicio[],
  hasta?: string | null,
): { empresa: ResumenEmpresaCobros; filas: FilaCobroServicio[] }[] {
  const resumen = resumirCobrosPorEmpresa(filas, hasta);
  return resumen.map((empresa) => ({
    empresa,
    filas: filas
      .filter((f) => f.empresaId === empresa.empresaId)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)),
  }));
}
