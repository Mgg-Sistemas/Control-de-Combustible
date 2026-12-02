// ============================================================================
// 🧾 FACTURAS DE SERVICIOS Y SINCRONIZACIÓN CON POR PAGAR — Lógica pura
// ============================================================================
// Unifica todas las fuentes reales donde puede vivir la factura o soporte de un
// servicio (`SRV-####`) y su Cuenta por Pagar asociada (`public.cuentas`):
//   1. `servicios.factura_url` (subida directa en Servicios y Mano de Obra).
//   2. `items[].ac_presupuestos` y `[[FORMATOS_ADJUNTOS:...]]` en `servicios.note`
//      (subida desde Control de Aires Acondicionados).
//   3. `[FACTURA_CUENTA: ...]` y `cuentas.factura_url` (subida desde Por Pagar).
//   4. Emparejamiento 1-a-1 estricto con registros hermanos de `servicios` donde
//      Almacén subió la foto de la factura en un `SRV` separado del mismo proveedor,
//      equipo/placa/serial, fecha cercana y monto equivalente (sin tocar `[RECIBO_PAGO]`).
// ============================================================================

import type { Cuenta, ServicioItem, ServicioRecord } from '../types/database';
import { cuentaEsDeServicio, normTxt } from './serviciosManoObra';

export type FiltroFacturaServicio = 'todas' | 'con_factura' | 'sin_factura';

export interface FacturaServicioDoc {
  url: string;
  kind: 'image' | 'pdf';
  name: string;
  origen: 'servicio' | 'aire_adjunto' | 'cuenta_cxp' | 'servicio_hermano';
  origenCodigo?: string | null;
  numeroFactura?: string | null;
}

const esUrlHttpValida = (u?: string | null): boolean => {
  const s = String(u ?? '').trim();
  return s.length > 0 && /^https?:\/\//i.test(s);
};

const esPdf = (url: string, rawKind?: string | null, rawName?: string | null): boolean => {
  const k = String(rawKind ?? '').toLowerCase();
  if (k === 'pdf' || k === 'application/pdf') return true;
  if (/\.pdf($|\?|#)/i.test(url)) return true;
  if (rawName && /\.pdf$/i.test(String(rawName).trim())) return true;
  return false;
};

function pushUnico(
  out: FacturaServicioDoc[],
  seen: Set<string>,
  doc: {
    url?: string | null;
    kind?: string | null;
    name?: string | null;
    origen: FacturaServicioDoc['origen'];
    origenCodigo?: string | null;
    numeroFactura?: string | null;
  },
) {
  if (!esUrlHttpValida(doc.url)) return;
  const url = String(doc.url).trim();
  if (seen.has(url)) return;
  seen.add(url);
  const pdf = esPdf(url, doc.kind, doc.name);
  const nombreLimpio = String(doc.name ?? '').trim() || (pdf ? 'Factura.pdf' : 'Factura');
  out.push({
    url,
    kind: pdf ? 'pdf' : 'image',
    name: nombreLimpio,
    origen: doc.origen,
    origenCodigo: doc.origenCodigo ?? null,
    numeroFactura: doc.numeroFactura ?? null,
  });
}

/** Extrae bloques `[[FORMATOS_ADJUNTOS:[...]:FIN_FORMATOS]]` de una nota/observación. */
export function extraerFormatosDeTextoNota(nota?: string | null): Array<{ url: string; kind: 'image' | 'pdf'; name: string }> {
  if (!nota) return [];
  const out: Array<{ url: string; kind: 'image' | 'pdf'; name: string }> = [];
  const seen = new Set<string>();
  const re = /\[\[FORMATOS_ADJUNTOS:([\s\S]*?):FIN_FORMATOS\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(nota))) !== null) {
    try {
      const parsed = JSON.parse(m[1]);
      if (Array.isArray(parsed)) {
        for (const raw of parsed) {
          if (!raw || !esUrlHttpValida(raw.url)) continue;
          const url = String(raw.url).trim();
          if (seen.has(url)) continue;
          seen.add(url);
          const pdf = esPdf(url, raw.kind ?? raw.tipo, raw.name ?? raw.nombre);
          out.push({
            url,
            kind: pdf ? 'pdf' : 'image',
            name: String(raw.name || raw.nombre || (pdf ? 'Factura.pdf' : 'Factura')).trim(),
          });
        }
      }
    } catch {
      // ignorar JSON corrupto
    }
  }
  return out;
}

/** Extrae bloques `[FACTURA_CUENTA: ...]` o `[FACTURA PROVEEDOR: ...]` (nunca `[RECIBO_PAGO]`). */
export function extraerBloquesFacturaDeNota(
  texto?: string | null,
): Array<{ url: string; kind: 'image' | 'pdf'; name: string; numero?: string | null }> {
  if (!texto) return [];
  const out: Array<{ url: string; kind: 'image' | 'pdf'; name: string; numero?: string | null }> = [];
  const seen = new Set<string>();
  const re = /\[(?:FACTURA_CUENTA|FACTURA PROVEEDOR):\s*([^\]]+)\]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(texto))) !== null) {
    const cuerpo = m[1] || '';
    const mNro = cuerpo.match(/(?:^|\|)\s*Nro:\s*([^|\]]*)/i);
    const nro = mNro && mNro[1] ? mNro[1].trim() : null;
    const mNombre = cuerpo.match(/(?:^|\|)\s*Nombre:\s*([^|\]]*)/i);
    const nombreTag = mNombre && mNombre[1] ? mNombre[1].trim() : '';
    const mTipo = cuerpo.match(/(?:^|\|)\s*Tipo:\s*([^|\]]*)/i);
    const tipoTag = mTipo && mTipo[1] ? mTipo[1].trim() : '';

    const mArch = cuerpo.match(/(?:^|\|)\s*Archivos:\s*([^|\]]*)/i);
    if (mArch && mArch[1]?.trim()) {
      const raw = mArch[1].trim();
      try {
        const decoded = raw.startsWith('%') ? decodeURIComponent(raw) : raw;
        const parsed = JSON.parse(decoded);
        if (Array.isArray(parsed)) {
          for (const a of parsed) {
            if (!a || !esUrlHttpValida(a.url)) continue;
            const url = String(a.url).trim();
            if (seen.has(url)) continue;
            seen.add(url);
            const pdf = esPdf(url, a.tipo ?? a.kind, a.nombre ?? a.name);
            out.push({
              url,
              kind: pdf ? 'pdf' : 'image',
              name: String(a.nombre || a.name || nombreTag || (pdf ? 'Factura.pdf' : 'Factura')).trim(),
              numero: nro,
            });
          }
        }
      } catch {
        // continuar con Url individual
      }
    }

    const mUrl = cuerpo.match(/(?:^|\|)\s*Url:\s*([^|\]]*)/i);
    if (mUrl && esUrlHttpValida(mUrl[1])) {
      const url = mUrl[1].trim();
      if (!seen.has(url)) {
        seen.add(url);
        const pdf = esPdf(url, tipoTag, nombreTag);
        out.push({
          url,
          kind: pdf ? 'pdf' : 'image',
          name: nombreTag || (pdf ? 'Factura.pdf' : 'Factura'),
          numero: nro,
        });
      }
    }
  }
  return out;
}

/** Conserva los bloques internos `[[FORMATOS_ADJUNTOS:...]]` al editar una nota humana en Servicios. */
export function extraerBloquesRawFormatosAdjuntos(nota?: string | null): string[] {
  if (!nota) return [];
  return String(nota).match(/\[\[FORMATOS_ADJUNTOS:[\s\S]*?:FIN_FORMATOS\]\]/g) ?? [];
}

/** Archivos propios guardados directamente dentro de un `ServicioRecord` (`factura_url` + adjuntos AC). */
export function extraerFacturasPropiasDeServicio(s?: Partial<ServicioRecord> | null): FacturaServicioDoc[] {
  if (!s) return [];
  const out: FacturaServicioDoc[] = [];
  const seen = new Set<string>();

  pushUnico(out, seen, {
    url: s.factura_url,
    kind: s.factura_type,
    name: s.factura_name || (s.numero_factura ? `Factura ${s.numero_factura}` : null),
    origen: 'servicio',
    origenCodigo: s.code ?? null,
    numeroFactura: s.numero_factura ?? null,
  });

  const itemsArr = Array.isArray(s.items) ? (s.items as Array<ServicioItem & Record<string, unknown>>) : [];
  for (const it of itemsArr) {
    const pres = it && Array.isArray(it.ac_presupuestos) ? (it.ac_presupuestos as Array<Record<string, unknown>>) : [];
    for (const p of pres) {
      pushUnico(out, seen, {
        url: typeof p?.url === 'string' ? p.url : null,
        kind: typeof p?.kind === 'string' ? p.kind : null,
        name: typeof p?.name === 'string' ? p.name : null,
        origen: 'aire_adjunto',
        origenCodigo: s.code ?? null,
        numeroFactura: s.numero_factura ?? null,
      });
    }
  }

  for (const f of extraerFormatosDeTextoNota(s.note)) {
    pushUnico(out, seen, {
      url: f.url,
      kind: f.kind,
      name: f.name,
      origen: 'aire_adjunto',
      origenCodigo: s.code ?? null,
      numeroFactura: s.numero_factura ?? null,
    });
  }

  for (const b of extraerBloquesFacturaDeNota(s.note)) {
    pushUnico(out, seen, {
      url: b.url,
      kind: b.kind,
      name: b.name,
      origen: 'servicio',
      origenCodigo: s.code ?? null,
      numeroFactura: b.numero ?? s.numero_factura ?? null,
    });
  }

  return out;
}

/** Archivos de factura guardados directamente en una `Cuenta` (`[FACTURA_CUENTA]` o `factura_url`). */
export function extraerFacturasPropiasDeCuenta(
  c?: Pick<Cuenta, 'factura_url' | 'nota' | 'documento'> | null,
): FacturaServicioDoc[] {
  if (!c) return [];
  const out: FacturaServicioDoc[] = [];
  const seen = new Set<string>();

  for (const b of extraerBloquesFacturaDeNota(c.nota)) {
    pushUnico(out, seen, {
      url: b.url,
      kind: b.kind,
      name: b.name,
      origen: 'cuenta_cxp',
      origenCodigo: c.documento ?? null,
      numeroFactura: b.numero ?? c.documento ?? null,
    });
  }

  pushUnico(out, seen, {
    url: c.factura_url,
    kind: null,
    name: c.documento ? `Factura ${c.documento}` : 'Factura en Por Pagar',
    origen: 'cuenta_cxp',
    origenCodigo: c.documento ?? null,
    numeroFactura: c.documento ?? null,
  });

  return out;
}

function diasEntreIso(a?: string | null, b?: string | null): number {
  const sa = String(a ?? '').slice(0, 10);
  const sb = String(b ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sa) || !/^\d{4}-\d{2}-\d{2}$/.test(sb)) return 999;
  const [ya, ma, da] = sa.split('-').map(Number);
  const [yb, mb, db] = sb.split('-').map(Number);
  const ta = Date.UTC(ya, ma - 1, da);
  const tb = Date.UTC(yb, mb - 1, db);
  return Math.round(Math.abs(ta - tb) / 86400000);
}

function limpiarNotaParaIdentidad(nota?: string | null): string {
  return String(nota ?? '')
    .replace(/\[\[FORMATOS_ADJUNTOS:[\s\S]*?:FIN_FORMATOS\]\]/gi, ' ')
    .replace(/\[\[HISTORIAL_COMPRA:[\s\S]*?:FIN_HISTORIAL\]\]/gi, ' ')
    .replace(/\[(?:CONDICIONES_PAGO|IVA_CUENTA|EMPRESA|APROBADO_CXP|RECIBO_PAGO|FACTURA_CUENTA|FACTURA PROVEEDOR):[^\]]*\]/gi, ' ')
    .trim();
}

function textoIdentidadServicio(s: Partial<ServicioRecord>): string {
  const itemsArr = Array.isArray(s.items) ? (s.items as Array<ServicioItem & Record<string, unknown>>) : [];
  const partes: string[] = [];
  for (const it of itemsArr) {
    if (!it) continue;
    // Importante: NO incluir `ac_checklist` porque menciona palabras genéricas ("manguera", "cabina", "condensador").
    const detalleSinChecklist =
      typeof it.ac_detalle_libre === 'string'
        ? it.ac_detalle_libre
        : String(it.detalle ?? '').replace(/^\[[^\]]*\]\s*·?\s*/, '');
    partes.push(
      String(it.machine_label ?? ''),
      String(it.placa ?? ''),
      String(it.area_obra ?? ''),
      String(it.ac_unit_code ?? ''),
      String(it.ac_unit_placa ?? ''),
      String(it.ac_unit_area ?? ''),
      String(it.categoria ?? ''),
      String(it.tipo ?? ''),
      detalleSinChecklist,
    );
  }
  partes.push(limpiarNotaParaIdentidad(s.note));
  return normTxt(partes.filter(Boolean).join(' '));
}

const CODIGOS_EXCLUIDOS_SERIAL = new Set([
  '134A', 'R134', 'R134A', '9000', '12000', '18000', '24000', '36000', '48000', '60000',
]);

/** Extrae placas y seriales distintivos (>=4 caracteres con dígitos, ej. A73CW7J, 555615, 0889, 3621). */
function extraerTokensSerialPlaca(txt: string): string[] {
  const limpio = normTxt(txt);
  const tokens = limpio.split(/[^A-Z0-9]+/).filter(Boolean);
  const out = new Set<string>();
  for (const tk of tokens) {
    if (tk.length < 4) continue;
    if (!/\d/.test(tk)) continue;
    if (CODIGOS_EXCLUIDOS_SERIAL.has(tk)) continue;
    if (/^\d{4}$/.test(tk)) {
      const yr = Number(tk);
      if (yr >= 2020 && yr <= 2035) continue;
    }
    out.add(tk);
    // Sufijo de 4 o 6 dígitos de un serial largo (ej. FTC003RHVTZ555615 -> 5615 / 555615, XUG0050GNRKL10889 -> 0889)
    const mSuf4 = tk.match(/(\d{4})$/);
    if (mSuf4 && tk.length >= 8) {
      const s4 = mSuf4[1];
      const n4 = Number(s4);
      if (!(n4 >= 2020 && n4 <= 2035) && !CODIGOS_EXCLUIDOS_SERIAL.has(s4)) {
        out.add(s4);
      }
    }
  }
  return Array.from(out);
}

/** Verifica si dos descripciones hablan exactamente del mismo equipo, placa/serial o trabajo específico. */
function nivelCoincidenciaIdentidad(
  txtA: string,
  txtB: string,
  machIdA?: string | null,
  machIdB?: string | null,
  vehIdA?: string | null,
  vehIdB?: string | null,
): number {
  // Retorno: 0 = sin coincidencia, 3 = mismo ID o placa/serial exacto, 2 = mismo equipo/área específica
  if (machIdA && machIdB && machIdA === machIdB) return 3;
  if (vehIdA && vehIdB && vehIdA === vehIdB) return 3;

  const serA = new Set(extraerTokensSerialPlaca(txtA));
  const serB = extraerTokensSerialPlaca(txtB);
  for (const tk of serB) {
    if (serA.has(tk)) return 3;
  }

  const a = normTxt(txtA);
  const b = normTxt(txtB);

  // Áreas / equipos específicos sin ambigüedad
  const aTieneCabana = a.includes('CABANA');
  const bTieneCabana = b.includes('CABANA');
  if (a.includes('COCINA') && b.includes('COCINA') && aTieneCabana === bTieneCabana) return 2;
  if ((a.includes('CONTMANGUERA') || (a.includes('CONTENEDOR') && a.includes('MANGUERA'))) &&
      (b.includes('CONTMANGUERA') || (b.includes('CONTENEDOR') && b.includes('MANGUERA')))) return 2;
  if ((a.includes('PAYLOADER') || a.includes('PAILOVER') || a.includes('PAYLODER')) &&
      (b.includes('PAYLOADER') || b.includes('PAILOVER') || b.includes('PAYLODER'))) return 2;
  if (a.includes('CISTERNA') && b.includes('CISTERNA')) return 2;
  if (a.includes('TRIPA INDUSTRIAL') && b.includes('TRIPA INDUSTRIAL')) return 2;
  if (a.includes('VULCANIZACION') && b.includes('VULCANIZACION')) return 2;
  if (a.includes('BOMBONA') && b.includes('BOMBONA') && a.includes('COMEDOR') && b.includes('COMEDOR')) return 2;

  return 0;
}

export interface IndiceFacturasServicios {
  porServicioId: Map<string, FacturaServicioDoc[]>;
  porCuentaId: Map<string, FacturaServicioDoc[]>;
}

/**
 * Construye de una sola pasada el índice completo de facturas resueltas para:
 *  - cada `ServicioRecord` (`porServicioId`)
 *  - cada `Cuenta` de Por Pagar (`porCuentaId`)
 */
export function construirIndiceFacturasServicios(
  servicios: ReadonlyArray<ServicioRecord>,
  cuentas: ReadonlyArray<Cuenta>,
): IndiceFacturasServicios {
  const srvsValidos = (servicios ?? []).filter((s) => s && s.code !== 'AC-CATALOG-MASTER');
  const ctasPorPagar = (cuentas ?? []).filter((c) => c && c.tipo === 'por_pagar');

  const propiasSrv = new Map<string, FacturaServicioDoc[]>();
  for (const s of srvsValidos) {
    propiasSrv.set(s.id, extraerFacturasPropiasDeServicio(s));
  }

  // Vinculación directa Servicio <-> Cuenta por código SRV o servicio_id
  const cuentaActivaPorSrv = new Map<string, Cuenta>();
  const cuentaCualquieraPorSrv = new Map<string, Cuenta>();
  const srvPorCuenta = new Map<string, ServicioRecord>();

  for (const s of srvsValidos) {
    const cands = ctasPorPagar.filter((c) => cuentaEsDeServicio(c, s));
    if (cands.length > 0) {
      const activa = cands.find((c) => c.estado !== 'anulada') ?? null;
      if (activa) cuentaActivaPorSrv.set(s.id, activa);
      cuentaCualquieraPorSrv.set(s.id, activa ?? cands[0]);
      for (const c of cands) {
        if (!srvPorCuenta.has(c.id)) srvPorCuenta.set(c.id, s);
      }
    }
  }

  // Paso 1: combinar fuentes directas (Servicio + su Cuenta vinculada)
  const directoPorSrv = new Map<string, FacturaServicioDoc[]>();
  for (const s of srvsValidos) {
    const out: FacturaServicioDoc[] = [];
    const seen = new Set<string>();
    for (const d of propiasSrv.get(s.id) ?? []) pushUnico(out, seen, d);
    const cta = cuentaCualquieraPorSrv.get(s.id);
    if (cta) {
      for (const d of extraerFacturasPropiasDeCuenta(cta)) pushUnico(out, seen, d);
    }
    directoPorSrv.set(s.id, out);
  }

  // Candidatos huérfanos con factura propia: servicios donde se subió la foto en `Servicios`
  // pero no tienen cuenta activa (`pendiente`/`pagada`) propia en Por Pagar.
  const huerfanosConFactura = srvsValidos.filter(
    (h) => (propiasSrv.get(h.id)?.length ?? 0) > 0 && !cuentaActivaPorSrv.has(h.id),
  );
  const huerfanosUsados = new Set<string>();

  // Paso 2: emparejar 1-a-1 servicios sin factura con su gemelo huérfano con factura
  type ParCandidato = { targetId: string; huerfano: ServicioRecord; score: number };
  const paresSrv: ParCandidato[] = [];

  for (const s of srvsValidos) {
    if ((directoPorSrv.get(s.id)?.length ?? 0) > 0) continue;
    if (!s.supplier_id) continue;
    const totalS = Number(s.total) || 0;
    if (!(totalS > 0)) continue;
    const txtS = textoIdentidadServicio(s);
    const machS = s.items?.find((it) => it.machinery_id)?.machinery_id ?? null;
    const vehS = s.items?.find((it) => it.vehicle_id)?.vehicle_id ?? null;

    for (const h of huerfanosConFactura) {
      if (h.id === s.id || h.supplier_id !== s.supplier_id) continue;
      const dias = diasEntreIso(s.service_date, h.service_date);
      if (dias > 15) continue;
      const totalH = Number(h.total) || 0;
      const diffUsd = Math.abs(totalS - totalH);
      const tolUsd = Math.max(5, totalS * 0.055);
      if (diffUsd > tolUsd) continue;

      const machH = h.items?.find((it) => it.machinery_id)?.machinery_id ?? null;
      const vehH = h.items?.find((it) => it.vehicle_id)?.vehicle_id ?? null;
      const nivel = nivelCoincidenciaIdentidad(txtS, textoIdentidadServicio(h), machS, machH, vehS, vehH);
      if (nivel === 0) continue;

      // Menor score = mejor coincidencia (prioriza serial/placa exacto, luego menor diferencia en $ y días)
      const diffPct = diffUsd / Math.max(1, totalS);
      const score = (3 - nivel) * 1000 + diffPct * 100 + dias;
      paresSrv.push({ targetId: s.id, huerfano: h, score });
    }
  }

  paresSrv.sort((a, b) => a.score - b.score);
  const hermanoPorSrvId = new Map<string, ServicioRecord>();
  for (const p of paresSrv) {
    if (hermanoPorSrvId.has(p.targetId) || huerfanosUsados.has(p.huerfano.id)) continue;
    hermanoPorSrvId.set(p.targetId, p.huerfano);
    huerfanosUsados.add(p.huerfano.id);
  }

  const porServicioId = new Map<string, FacturaServicioDoc[]>();
  for (const s of srvsValidos) {
    const directos = directoPorSrv.get(s.id) ?? [];
    if (directos.length > 0) {
      porServicioId.set(s.id, directos);
      continue;
    }
    const herm = hermanoPorSrvId.get(s.id);
    if (herm) {
      const docsHerm = (propiasSrv.get(herm.id) ?? []).map((d) => ({
        ...d,
        origen: 'servicio_hermano' as const,
        origenCodigo: herm.code,
      }));
      porServicioId.set(s.id, docsHerm);
    } else {
      porServicioId.set(s.id, []);
    }
  }

  // Paso 3: armar facturas de servicio para cada Cuenta por Pagar (vinculada por SRV o cuenta libre con gemelo exacto)
  const paresCtaLibre: ParCandidato[] = [];
  for (const c of ctasPorPagar) {
    if (c.estado === 'anulada' || c.inventory_requirement_id) continue;
    if (srvPorCuenta.has(c.id)) continue;
    if (extraerFacturasPropiasDeCuenta(c).length > 0) continue;
    if (!c.supplier_id) continue;
    const montoC = Number(c.monto) || 0;
    if (!(montoC > 0)) continue;
    const txtC = normTxt(`${c.concepto ?? ''} ${c.documento ?? ''} ${limpiarNotaParaIdentidad(c.nota)}`);

    for (const h of huerfanosConFactura) {
      if (huerfanosUsados.has(h.id)) continue;
      if (h.supplier_id !== c.supplier_id) continue;
      const dias = diasEntreIso(c.fecha_emision, h.service_date);
      if (dias > 14) continue;
      const totalH = Number(h.total) || 0;
      const diffUsd = Math.abs(montoC - totalH);
      if (diffUsd > Math.max(5.5, montoC * 0.045)) continue;

      const machH = h.items?.find((it) => it.machinery_id)?.machinery_id ?? null;
      const vehH = h.items?.find((it) => it.vehicle_id)?.vehicle_id ?? null;
      const nivel = nivelCoincidenciaIdentidad(txtC, textoIdentidadServicio(h), c.machinery_id, machH, c.vehicle_id, vehH);
      if (nivel === 0) continue;

      const diffPct = diffUsd / Math.max(1, montoC);
      const score = (3 - nivel) * 1000 + diffPct * 100 + dias;
      paresCtaLibre.push({ targetId: c.id, huerfano: h, score });
    }
  }

  paresCtaLibre.sort((a, b) => a.score - b.score);
  const hermanoPorCtaLibreId = new Map<string, ServicioRecord>();
  for (const p of paresCtaLibre) {
    if (hermanoPorCtaLibreId.has(p.targetId) || huerfanosUsados.has(p.huerfano.id)) continue;
    hermanoPorCtaLibreId.set(p.targetId, p.huerfano);
    huerfanosUsados.add(p.huerfano.id);
  }

  const porCuentaId = new Map<string, FacturaServicioDoc[]>();
  for (const c of ctasPorPagar) {
    const srvVinc = srvPorCuenta.get(c.id);
    if (srvVinc) {
      porCuentaId.set(c.id, porServicioId.get(srvVinc.id) ?? []);
      continue;
    }
    const hermLibre = hermanoPorCtaLibreId.get(c.id);
    if (hermLibre) {
      porCuentaId.set(
        c.id,
        (propiasSrv.get(hermLibre.id) ?? []).map((d) => ({
          ...d,
          origen: 'servicio_hermano' as const,
          origenCodigo: hermLibre.code,
        })),
      );
    }
  }

  return { porServicioId, porCuentaId };
}

/** Cuenta y filtra servicios según si tienen factura subida/resuelta o no. */
export function contarServiciosPorFactura(
  servicios: ReadonlyArray<{ id: string }>,
  porServicioId: ReadonlyMap<string, ReadonlyArray<FacturaServicioDoc>>,
): { total: number; conFactura: number; sinFactura: number } {
  let conFactura = 0;
  for (const s of servicios) {
    if ((porServicioId.get(s.id)?.length ?? 0) > 0) conFactura++;
  }
  return {
    total: servicios.length,
    conFactura,
    sinFactura: servicios.length - conFactura,
  };
}
