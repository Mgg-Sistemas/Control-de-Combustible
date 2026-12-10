// Categorización de cuentas (Por pagar y Por cobrar) según si tienen o no
// factura subida (foto o PDF adjunto).
//
// Regla de negocio (01-dic-2026):
//  · "Con factura" = tiene al menos un archivo de factura subido (`factura_url`
//    o soporte `[FACTURA_CUENTA: ...]` / `[FACTURA PROVEEDOR: ...]` con URL o
//    archivos adjuntos en la cuenta o en su requerimiento vinculado).
//  · NO cuentan como factura los comprobantes de pago (`[RECIBO PAGO]`), los
//    presupuestos/cotizaciones ni un texto suelto en `documento` sin archivo.
//
// Módulo 100% puro (sin React ni Supabase) para poder probarlo en Node.

export type FiltroFacturaCuenta = 'todas' | 'con_factura' | 'sin_factura' | 'sin_factura_justificada';

export type SinFacturaJustificadaInfo = {
  motivo: string;
  autor: string;
  fecha: string;
};

const RE_SIN_FACTURA_JUST = /\[SIN_FACTURA_JUSTIFICADA:\s*([^\]]+)\]/i;

/** Extrae el motivo y autor cuando una cuenta fue marcada formalmente como «Sin factura (justificada)». */
export function extraerSinFacturaJustificada(nota: string | null | undefined): SinFacturaJustificadaInfo | null {
  if (!nota) return null;
  const m = String(nota).match(RE_SIN_FACTURA_JUST);
  if (!m) return null;
  const cuerpo = m[1] || '';
  const mMotivo = cuerpo.match(/(?:^|\|)\s*MOTIVO:\s*([^|\]]+)/i);
  const mAutor = cuerpo.match(/(?:^|\|)\s*AUTOR:\s*([^|\]]+)/i);
  const mFecha = cuerpo.match(/(?:^|\|)\s*FECHA:\s*([^|\]]+)/i);
  const motivo = (mMotivo?.[1] ?? cuerpo).replace(/\s+/g, ' ').trim();
  if (!motivo) return null;
  return {
    motivo,
    autor: (mAutor?.[1] ?? '').replace(/\s+/g, ' ').trim(),
    fecha: (mFecha?.[1] ?? '').replace(/\s+/g, ' ').trim(),
  };
}

const limpiarCampoTag = (v: unknown) => String(v ?? '').replace(/[\[\]|]/g, ' ').replace(/\s+/g, ' ').trim();

/** Inserta o actualiza la marca `[SIN_FACTURA_JUSTIFICADA: ...]` en la nota de la cuenta. */
export function aplicarSinFacturaJustificadaEnNota(
  notaActual: string | null | undefined,
  info: SinFacturaJustificadaInfo,
): string {
  const base = quitarSinFacturaJustificadaEnNota(notaActual);
  const tag = `[SIN_FACTURA_JUSTIFICADA: MOTIVO: ${limpiarCampoTag(info.motivo)} | AUTOR: ${limpiarCampoTag(info.autor) || 'Sistema'} | FECHA: ${limpiarCampoTag(info.fecha)}]`;
  return base ? `${base}\n${tag}` : tag;
}

/** Elimina la marca `[SIN_FACTURA_JUSTIFICADA: ...]` de la nota de la cuenta. */
export function quitarSinFacturaJustificadaEnNota(notaActual: string | null | undefined): string {
  return String(notaActual ?? '')
    .replace(/\n?\[SIN_FACTURA_JUSTIFICADA:\s*[^\]]*\]/gi, '')
    .trim();
}

/** Valida que el motivo de «Sin factura» sea obligatorio (mínimo 5 caracteres). */
export function validarMotivoSinFactura(motivo: unknown): string | null {
  const limpio = String(motivo ?? '').replace(/\s+/g, ' ').trim();
  if (!limpio) return 'Escribe el motivo obligatorio para marcar como «Sin factura».';
  if (limpio.length < 5) return 'El motivo debe tener al menos 5 caracteres.';
  return null;
}

type CuentaFacturaMin = {
  factura_url?: string | null;
  nota?: string | null;
};

type ReqFacturaMin = {
  observaciones?: string | null;
};

const esUrlValida = (u?: string | null): boolean => {
  const s = String(u ?? '').trim();
  return s.length > 0 && /^https?:\/\//i.test(s);
};

/** Extrae todas las URLs reales de archivos dentro de bloques `[FACTURA_CUENTA: ...]` o `[FACTURA PROVEEDOR: ...]`. */
function extraerUrlsDeBloquesFactura(texto: string | null | undefined, destino: Set<string>) {
  if (!texto) return;
  const re = /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):\s*([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    const cuerpo = m[1] || '';
    const mUrl = cuerpo.match(/(?:^|\|)\s*Url:\s*([^|\]]*)/i);
    if (mUrl && esUrlValida(mUrl[1])) {
      destino.add(mUrl[1].trim());
    }
    const mArch = cuerpo.match(/(?:^|\|)\s*Archivos:\s*([^|\]]*)/i);
    if (mArch) {
      const raw = mArch[1].trim();
      if (raw) {
        try {
          const decoded = raw.startsWith('%') ? decodeURIComponent(raw) : raw;
          const parsed = JSON.parse(decoded);
          if (Array.isArray(parsed)) {
            parsed.forEach((a: any) => {
              if (esUrlValida(a?.url)) destino.add(String(a.url).trim());
            });
          }
        } catch {
          // Si viene texto mal formado, intentamos rescatar cualquier URL http(s)
          const urlsEnRaw = raw.match(/https?:\/\/[^\s"'<>|\]]+/gi) ?? [];
          urlsEnRaw.forEach((u) => { if (esUrlValida(u)) destino.add(u.trim()); });
        }
      }
    }
  }
}

/** Cuenta cuántos archivos de factura distintos tiene subidos la cuenta, su requerimiento o su servicio vinculado. */
export function cantidadFacturasSubidas(
  c: CuentaFacturaMin | null | undefined,
  reqVinc?: ReqFacturaMin | null,
  archivosServicio?: ReadonlyArray<{ url?: string | null }> | null,
): number {
  if (!c) return 0;
  const urls = new Set<string>();
  const direct = String(c.factura_url ?? '').trim();
  if (esUrlValida(direct)) urls.add(direct);
  extraerUrlsDeBloquesFactura(c.nota, urls);
  extraerUrlsDeBloquesFactura(reqVinc?.observaciones, urls);
  if (Array.isArray(archivosServicio)) {
    for (const a of archivosServicio) {
      if (a && esUrlValida(a.url)) urls.add(String(a.url).trim());
    }
  }
  return urls.size;
}

/** True únicamente cuando existe al menos una foto o PDF de factura subido. */
export function cuentaTieneFacturaSubida(
  c: CuentaFacturaMin | null | undefined,
  reqVinc?: ReqFacturaMin | null,
  archivosServicio?: ReadonlyArray<{ url?: string | null }> | null,
): boolean {
  return cantidadFacturasSubidas(c, reqVinc, archivosServicio) > 0;
}

/** Cuenta cuántas filas del listado visible tienen o no factura subida (compatibilidad). */
export function contarCuentasPorFactura(
  lista: Array<{ tieneFacturaSubida: boolean }> | null | undefined,
): { total: number; conFactura: number; sinFactura: number } {
  const rows = lista ?? [];
  let conFactura = 0;
  for (const r of rows) {
    if (r.tieneFacturaSubida) conFactura += 1;
  }
  return {
    total: rows.length,
    conFactura,
    sinFactura: rows.length - conFactura,
  };
}

/** Conteo detallado separando: con factura, pendientes sin factura, y sin factura justificada. */
export function contarCuentasPorFacturaDetalle(
  lista: Array<{ tieneFacturaSubida: boolean; sinFacturaJustificada?: SinFacturaJustificadaInfo | null }> | null | undefined,
): { total: number; conFactura: number; sinFactura: number; sinFacturaJustificada: number } {
  const rows = lista ?? [];
  let conFactura = 0;
  let sinFacturaJustificada = 0;
  for (const r of rows) {
    if (r.tieneFacturaSubida) conFactura += 1;
    else if (r.sinFacturaJustificada) sinFacturaJustificada += 1;
  }
  return {
    total: rows.length,
    conFactura,
    sinFactura: rows.length - conFactura - sinFacturaJustificada,
    sinFacturaJustificada,
  };
}

/** Filtra una lista de cuentas según la categoría de factura elegida. */
export function filtrarCuentasPorFactura<T extends { tieneFacturaSubida: boolean; sinFacturaJustificada?: SinFacturaJustificadaInfo | null }>(
  lista: T[] | null | undefined,
  filtro: FiltroFacturaCuenta,
): T[] {
  const rows = lista ?? [];
  if (filtro === 'con_factura') return rows.filter((r) => r.tieneFacturaSubida);
  if (filtro === 'sin_factura_justificada') return rows.filter((r) => !r.tieneFacturaSubida && !!r.sinFacturaJustificada);
  if (filtro === 'sin_factura') return rows.filter((r) => !r.tieneFacturaSubida && !r.sinFacturaJustificada);
  return rows;
}

/** Etiqueta corta para mostrar en reportes / nombres de archivo cuando está activo el filtro. */
export function etiquetaFiltroFactura(filtro: FiltroFacturaCuenta): string | null {
  if (filtro === 'con_factura') return 'Con factura';
  if (filtro === 'sin_factura') return 'Sin factura';
  if (filtro === 'sin_factura_justificada') return 'Sin factura justificada';
  return null;
}
