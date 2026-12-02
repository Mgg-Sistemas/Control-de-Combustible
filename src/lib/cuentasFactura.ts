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

export type FiltroFacturaCuenta = 'todas' | 'con_factura' | 'sin_factura';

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

/** Cuenta cuántas filas del listado visible tienen o no factura subida. */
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

/** Filtra una lista de cuentas según la categoría de factura elegida. */
export function filtrarCuentasPorFactura<T extends { tieneFacturaSubida: boolean }>(
  lista: T[] | null | undefined,
  filtro: FiltroFacturaCuenta,
): T[] {
  const rows = lista ?? [];
  if (filtro === 'con_factura') return rows.filter((r) => r.tieneFacturaSubida);
  if (filtro === 'sin_factura') return rows.filter((r) => !r.tieneFacturaSubida);
  return rows;
}

/** Etiqueta corta para mostrar en reportes / nombres de archivo cuando está activo el filtro. */
export function etiquetaFiltroFactura(filtro: FiltroFacturaCuenta): string | null {
  if (filtro === 'con_factura') return 'Con factura';
  if (filtro === 'sin_factura') return 'Sin factura';
  return null;
}
