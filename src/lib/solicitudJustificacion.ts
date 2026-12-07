// Lógica pura para conservar, formatear y limpiar el Motivo / Justificación
// de una Solicitud Técnica de Compra desde «Pedir Material / Repuesto»
// hacia «Solicitudes», «Requerimientos», «Por Pagar» y reportes PDF.

export interface ItemSolicitudJustificacionInput {
  name: string;
  medidas?: string | null;
  reason?: string | null;
  proveedorSugerido?: {
    nombre?: string | null;
    telefono?: string | null;
    direccion?: string | null;
  } | null;
}

const RE_TAG_PROVEEDOR_SUGERIDO = /\[PROVEEDOR SUGERIDO(?:\s*\([^)]*\))?:[^\]]*\]/gi;
const RE_TAGS_SOLICITUD_V2 = /\[(?:TIEMPO_ENTREGA|DESTINO_DETALLE|COMPRAS_RESPONSABLE):[^\]]*\]/gi;

const RE_BOILERPLATE_SOLICITUD_ANTIGUA =
  /^EQUIPOS:\s*.+?\s*·\s*SOLICITUD\s+T[ÉE]CNICA\s+CON\s+\d+\s+RENGL[ÓO]N\(ES\)(?:\s*·\s*PROVEEDORES\s+SUGERIDOS:[\s\S]*)?$/i;

/**
 * Quita únicamente las etiquetas internas (`[PROVEEDOR SUGERIDO: ...]`) y el texto
 * automático antiguo (`EQUIPOS: ... · SOLICITUD TÉCNICA CON N RENGLÓN(ES)`) que antes
 * pisaba la casilla «Nota / justificación», respetando intacto cualquier párrafo
 * escrito por una persona (incluyendo saltos de línea).
 */
export function limpiarBoilerplateNotaSolicitud(note?: string | null): string {
  if (!note) return '';
  const sinTags = String(note)
    .replace(RE_TAG_PROVEEDOR_SUGERIDO, '')
    .replace(RE_TAGS_SOLICITUD_V2, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!sinTags) return '';
  if (RE_BOILERPLATE_SOLICITUD_ANTIGUA.test(sinTags)) {
    return '';
  }
  return sinTags;
}

/**
 * Construye el campo `note` («Nota / justificación») del requerimiento/solicitud
 * a partir de los renglones agregados en «Pedir Material / Repuesto».
 *
 * - Si hay 1 renglón con motivo, devuelve su texto íntegro tal cual lo escribió el usuario.
 * - Si hay varios renglones y todos comparten el mismo motivo, lo devuelve una sola vez.
 * - Si hay varios renglones con motivos distintos, los agrupa por renglón (`• PRODUCTO: motivo`).
 * - Si ningún renglón trae motivo (campo opcional vacío), devuelve `null` para no ensuciar
 *   «Nota / justificación» con texto automático del sistema.
 */
export function construirNotaJustificacionSolicitudCompra(
  items: ItemSolicitudJustificacionInput[],
): string | null {
  if (!Array.isArray(items) || items.length === 0) return null;

  const conMotivo = items
    .map((it) => ({
      name: String(it?.name ?? '').trim() || 'Ítem',
      reason: limpiarBoilerplateNotaSolicitud(it?.reason),
    }))
    .filter((it) => Boolean(it.reason));

  if (conMotivo.length === 0) return null;

  if (items.length === 1) {
    return conMotivo[0].reason;
  }

  // Verificar si los motivos escritos son todos iguales (ignorando mayúsculas/espacios extra)
  const normalizarClave = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const primeroClave = normalizarClave(conMotivo[0].reason);
  const todosIguales = conMotivo.every((it) => normalizarClave(it.reason) === primeroClave);

  if (todosIguales && conMotivo.length === items.length) {
    return conMotivo[0].reason;
  }

  if (conMotivo.length === 1 && items.length > 1) {
    return `• ${conMotivo[0].name}: ${conMotivo[0].reason}`;
  }

  return conMotivo.map((it) => `• ${it.name}: ${it.reason}`).join('\n');
}

/**
 * Construye la nota técnica individual (`items[i].note`) de cada renglón de compra.
 * Conserva las medidas/especificaciones técnicas y el resumen del proveedor sugerido;
 * cuando una solicitud múltiple tiene motivos distintos por renglón, incluye también
 * el motivo específico de ese renglón para no perder contexto por ítem.
 */
export function construirNotaLineaSolicitudCompra(
  item: ItemSolicitudJustificacionInput,
  opciones?: { incluirMotivoEnLinea?: boolean },
): string {
  const medidas = String(item?.medidas ?? '').trim();
  const motivo = limpiarBoilerplateNotaSolicitud(item?.reason);
  const provNombre = String(item?.proveedorSugerido?.nombre ?? '').trim();
  const provTel = String(item?.proveedorSugerido?.telefono ?? '').trim();

  const partes: string[] = [];
  if (medidas) partes.push(medidas);
  if (opciones?.incluirMotivoEnLinea && motivo) {
    partes.push(`Motivo: ${motivo}`);
  }
  if (provNombre || provTel) {
    partes.push(`Prov. sugerido: ${[provNombre, provTel].filter(Boolean).join(' - ')}`);
  }
  return partes.join(' · ');
}

/**
 * Determina si en una lista de renglones de compra conviene repetir el motivo
 * también en cada renglón individual (solo cuando hay >1 renglón y no todos tienen
 * exactamente el mismo motivo general).
 */
export function debeIncluirMotivoPorRenglon(items: ItemSolicitudJustificacionInput[]): boolean {
  if (!Array.isArray(items) || items.length <= 1) return false;
  const razones = items.map((it) => limpiarBoilerplateNotaSolicitud(it?.reason));
  const noVacias = razones.filter(Boolean);
  if (noVacias.length === 0) return false;
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const base = norm(noVacias[0]);
  const todasIgualesYCompletas =
    noVacias.length === items.length && noVacias.every((r) => norm(r) === base);
  return !todasIgualesYCompletas;
}
