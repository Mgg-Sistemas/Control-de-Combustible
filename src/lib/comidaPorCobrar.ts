// 🍽️ COMIDAS ↔ POR COBRAR (02-dic-2026).
//
// Una factura de Distribución de comida se ESPEJA como una cuenta por cobrar
// (`cuentas.comida_factura_id`). En Por Cobrar esa cuenta es SOLO para abonar:
// el monto, el documento y el estado mandan desde Comidas, y la base lo hace
// cumplir con una guardia. Estas son las reglas puras que usa la pantalla para
// esconder lo que no aplica y decir de dónde viene la cuenta.
//
// PURA: sin Supabase ni React.

/** Lo mínimo de una cuenta para saber si viene de una factura de comida. */
export type CuentaDeComidaLike = { comida_factura_id?: string | null } | null | undefined;

/** ¿La cuenta nació de una factura de comida? */
export const esCuentaDeComida = (c: CuentaDeComidaLike): boolean => Boolean(c?.comida_factura_id);

/** La etiqueta de origen: «🍽️ Comida · COM-0001» (o «🍽️ Comida» sin documento). */
export const etiquetaOrigenComida = (documento: string | null | undefined): string => {
  const d = String(documento ?? '').trim();
  return d ? `🍽️ Comida · ${d}` : '🍽️ Comida';
};

export const AVISO_CUENTA_COMIDA =
  'Esta cuenta viene de una factura de comida. Aquí solo se registran abonos; para editar, anular o marcar pagada, usa Distribución de comida.';

export type AccionCuentaComida =
  | 'marcarPagada'
  | 'editar'
  | 'anular'
  | 'volverPendiente'
  | 'subirFactura'
  | 'subirComprobante'
  | 'registrarAbono'
  | 'recibo'
  | 'quitarAbono';

/** En una cuenta de comida solo quedan abonar, ver el recibo y quitar abonos. */
const PERMITIDAS_EN_COMIDA: Record<AccionCuentaComida, boolean> = {
  marcarPagada: false,
  editar: false,
  anular: false,
  volverPendiente: false,
  subirFactura: false,
  subirComprobante: false,
  registrarAbono: true,
  recibo: true,
  quitarAbono: true,
};

/** ¿Se muestra esta acción? Fuera de comida se muestran todas. */
export const puedeAccionCuenta = (esComida: boolean, accion: AccionCuentaComida): boolean =>
  !esComida || PERMITIDAS_EN_COMIDA[accion];
