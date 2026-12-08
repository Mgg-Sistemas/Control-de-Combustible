// Validación pura del formulario de Empleados (08-dic-2026).
// Sin imports de React ni Supabase para probarse directamente en Node.

export const DIGITOS_CUENTA_BANCARIA = 20;

/** Extrae únicamente los dígitos numéricos de un número de cuenta (ignora espacios o guiones al copiar/pegar). */
export function digitosCuentaBancaria(valor: unknown): string {
  return String(valor ?? '').replace(/\D/g, '');
}

/**
 * Valida que el N° de cuenta bancaria tenga exactamente 20 dígitos si fue llenado.
 * - Vacío = válido (campo opcional) → devuelve null.
 * - Menos o más de 20 dígitos → devuelve mensaje claro en español para mostrar en rojo debajo del campo e impedir guardar.
 */
export function validarCuentaBancaria20Digitos(valor: unknown): string | null {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  const digitos = digitosCuentaBancaria(texto);
  const n = digitos.length;
  if (n === DIGITOS_CUENTA_BANCARIA) return null;
  if (n === 0) {
    return `El N° de cuenta debe tener ${DIGITOS_CUENTA_BANCARIA} dígitos numéricos (llevas 0 de ${DIGITOS_CUENTA_BANCARIA}).`;
  }
  if (n < DIGITOS_CUENTA_BANCARIA) {
    const faltan = DIGITOS_CUENTA_BANCARIA - n;
    return faltan === 1
      ? `Falta 1 dígito: el N° de cuenta debe tener ${DIGITOS_CUENTA_BANCARIA} dígitos (llevas ${n} de ${DIGITOS_CUENTA_BANCARIA}).`
      : `Faltan ${faltan} dígitos: el N° de cuenta debe tener ${DIGITOS_CUENTA_BANCARIA} dígitos (llevas ${n} de ${DIGITOS_CUENTA_BANCARIA}).`;
  }
  const sobran = n - DIGITOS_CUENTA_BANCARIA;
  return sobran === 1
    ? `Sobra 1 dígito: el N° de cuenta debe tener exactamente ${DIGITOS_CUENTA_BANCARIA} dígitos (llevas ${n} de ${DIGITOS_CUENTA_BANCARIA}).`
    : `Sobran ${sobran} dígitos: el N° de cuenta debe tener exactamente ${DIGITOS_CUENTA_BANCARIA} dígitos (llevas ${n} de ${DIGITOS_CUENTA_BANCARIA}).`;
}
