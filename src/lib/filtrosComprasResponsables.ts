// Helper puro para extraer, contar y filtrar por Analista Responsable (👤)
// y Solicitante / Destinatario (👷) en las 4 pestañas de Compras:
// Solicitudes, Requerimiento, Por Pagar y Compras de Contado / Urgentes.

export const SIN_ASIGNAR_LABEL = 'SIN ASIGNAR';
export const SIN_SOLICITANTE_LABEL = 'SIN SOLICITANTE';

export function normalizarPersonaFiltro(v: unknown): string {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (!s || s === '—' || s === '-' || /^n\/a$/i.test(s)) return '';
  return s.toUpperCase();
}

/**
 * Extrae el Analista Responsable asignado de cualquier registro de Compras
 * (Solicitudes, Requerimientos, Por Pagar o Compras de Contado).
 * Devuelve `'SIN ASIGNAR'` cuando no tiene analista asignado.
 */
export function extraerAnalistaResponsable(r: any): string {
  if (!r || typeof r !== 'object') return SIN_ASIGNAR_LABEL;
  const directo = normalizarPersonaFiltro(
    r.analista ??
    r.assigned_analyst_name ??
    r.analista_nombre ??
    r.analyst_name ??
    r.assigned_to_name ??
    r.responsable_compra_nombre ??
    r.traza?.enviadoPorPagarPor ??
    r.enviado_por_pagar_por ??
    '',
  );
  if (directo) return directo;

  const texto = `${r.observaciones ?? ''}\n${r.note ?? ''}\n${r.nota ?? ''}\n${r.reqOrigen?.observaciones ?? ''}`;
  const re = /\[(?:COMPRAS_RESPONSABLE|ANALISTA_RESPONSABLE|ASIGNADO_A):\s*([^|\]]+)\]/gi;
  let last: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto)) !== null) {
    if (m[1]?.trim()) last = m[1];
  }
  const deMarca = normalizarPersonaFiltro(last);
  return deMarca || SIN_ASIGNAR_LABEL;
}

/**
 * Extrae el Solicitante / Destinatario desde marcas `[DESTINO_DETALLE: ... PARA: ...]`
 * en observaciones/notas o desde los campos propios del registro (incluyendo `traza.solicitadoPor`),
 * sin exponer etiquetas internas crudas.
 */
export function extraerSolicitanteDestinatario(r: any): string {
  if (!r || typeof r !== 'object') return SIN_SOLICITANTE_LABEL;

  const texto = `${r.observaciones ?? ''}\n${r.note ?? ''}\n${r.nota ?? ''}\n${r.concepto ?? ''}\n${r.reqOrigen?.observaciones ?? ''}\n${r.reqOrigen?.note ?? ''}`;
  const mDest = texto.match(/\[DESTINO_DETALLE:[^\]]*?\bPARA:\s*([^|\]]+)/i);
  const deDest = normalizarPersonaFiltro(mDest?.[1]);
  if (deDest) return deDest;

  const directo = normalizarPersonaFiltro(
    r.traza?.solicitadoPor ??
    r.solicitante_nombre ??
    r.requester_name ??
    r.solicitante ??
    r.pagado_por ??
    r.traza?.registradoPor ??
    r.created_by_name ??
    '',
  );
  if (directo) return directo;

  const mMeta = texto.match(/\[CONTADO_META:[^\]]*?\bPagadoPor:\s*([^|\]]+)/i);
  const deMeta = normalizarPersonaFiltro(mMeta?.[1]);
  return deMeta || SIN_SOLICITANTE_LABEL;
}

export type ChipConteoPersona = {
  key: string;
  label: string;
  count: number;
};

export function contarPersonasEnLista<T>(
  lista: readonly T[],
  extractor: (item: T) => string,
  emptyLabel: string,
): ChipConteoPersona[] {
  const counts = new Map<string, number>();
  for (const item of lista || []) {
    const k = extractor(item) || emptyLabel;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, label: key, count }))
    .sort((a, b) => {
      if (a.key === emptyLabel && b.key !== emptyLabel) return 1;
      if (b.key === emptyLabel && a.key !== emptyLabel) return -1;
      return b.count - a.count || a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
    });
}

export function filtrarPorAnalistaYSolicitante<T>(
  lista: readonly T[],
  analistaSel: string | null | undefined,
  solicitanteSel: string | null | undefined,
): T[] {
  const aSel = analistaSel && analistaSel !== 'TODOS' ? analistaSel : null;
  const sSel = solicitanteSel && solicitanteSel !== 'TODOS' ? solicitanteSel : null;
  if (!aSel && !sSel) return [...(lista || [])];
  return (lista || []).filter((item) => {
    if (aSel && extraerAnalistaResponsable(item) !== aSel) return false;
    if (sSel && extraerSolicitanteDestinatario(item) !== sSel) return false;
    return true;
  });
}
