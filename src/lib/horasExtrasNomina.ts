import { leerNumero, textoDeCampo } from './numeros';
import { onlyDecimal } from './text';

/**
 * ⏱️ HORAS EXTRAS EN CONTROL DE PAGO A PERSONAL (28-nov-2026).
 *
 * En los períodos "Por día" y "Por semana", cada trabajador puede tener además
 * horas extras cargadas en los campos «Precio hora ($)» (`precio_hora`) y
 * «Horas» (`horas`). Antes esos dos campos solo se leían cuando el período
 * entero era "Por hora", dejando en $0 las horas extras del personal por día
 * o por semana.
 *
 * REGLAS DE BLINDAJE EN PRODUCCIÓN:
 * 1. En modo "Por hora", todas las `horas` siguen siendo la base normal
 *    (`horas × precio_hora`), nunca se suman dos veces.
 * 2. En modos "Por día" y "Por semana":
 *    - `devengado = devengadoBase + (horasExtras × precio_hora)`.
 *    - Para operadores automáticos (`source === 'auto'`) cuya fila NO ha sido
 *      ajustada con horas extras (`!overridden` o `precio_hora <= 0`), cualquier
 *      valor arrastrado de `worked_hours` de máquina vale 0 horas extras para
 *      jamás cobrar dos veces la misma jornada (por día y por horas de máquina).
 * 3. Períodos CERRADOS (`aprobada` / `pagada`): son foto histórica congelada.
 *    Si un período viejo se cerró antes de existir esta regla (su `devengado`
 *    guardado coincide con `devengadoBase` sin horas extras), se respeta
 *    exactamente su monto congelado sin alterarlo retroactivamente.
 */

export type ModeNomina = 'hora' | 'dia' | 'semana';
export type StatusPeriodoNomina = 'borrador' | 'aprobada' | 'pagada';

export interface LineaMontoNomina {
  label?: string | null;
  amount?: number | string | null;
}

export interface ItemCalculoNomina {
  source?: 'auto' | 'manual' | string | null;
  overridden?: boolean | null;
  precio_hora?: number | string | null;
  precio_dia?: number | string | null;
  precio_noche?: number | string | null;
  precio_semana?: number | string | null;
  dias?: number | string | null;
  dias_noche?: number | string | null;
  horas?: number | string | null;
  semanas?: number | string | null;
  devengado?: number | string | null;
  bonos?: LineaMontoNomina[] | null;
  deducciones?: LineaMontoNomina[] | null;
  total?: number | string | null;
  nota?: string | null;
}

const r2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r6 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 1000000) / 1000000;
const pos = (v: unknown) => Math.max(0, leerNumero(v));

const RE_TOTAL_EXACTO = /\[TOTAL_EXACTO:\s*([^\]]+)\]/i;
const RE_QUINCENA_FIJA = /\[QUINCENA_FIJA:\s*([^\]]+)\]/i;

export interface QuincenaFijaNomina {
  /** Tarifa fija de 1 quincena completa (ej. $300 si el sueldo mensual es $600). */
  precioQuincena: number;
  /** Cantidad de quincenas a pagar en este período (por defecto 1; acepta decimales como 0.5). */
  quincenas: number;
}

/** Extrae la configuración de «Quincena fija» (`[QUINCENA_FIJA: precio|cantidad]`) si está activa en el renglón. */
export function extraerQuincenaFijaNomina(nota: string | null | undefined): QuincenaFijaNomina | null {
  if (!nota) return null;
  const m = String(nota).match(RE_QUINCENA_FIJA);
  if (!m) return null;
  const partes = m[1].split('|').map((s) => s.trim());
  const precioQuincena = r6(pos(partes[0]));
  const quincenas = partes.length >= 2 && partes[1] !== '' ? r2(pos(partes[1])) : 1;
  if (!Number.isFinite(precioQuincena) || !Number.isFinite(quincenas)) return null;
  return { precioQuincena, quincenas };
}

/** Quita únicamente la etiqueta `[QUINCENA_FIJA: ...]` conservando el resto de la nota (incl. `[TOTAL_EXACTO]`). */
export function quitarQuincenaFijaDeNota(nota: string | null | undefined): string {
  return String(nota ?? '')
    .replace(/\n?\[QUINCENA_FIJA:\s*[^\]]*\]/gi, '')
    .trim();
}

/** Inserta o reemplaza `[QUINCENA_FIJA: precio|quincenas]` dentro de la nota del renglón. */
export function inyectarQuincenaFijaEnNota(
  nota: string | null | undefined,
  precioQuincena: number,
  quincenas = 1,
): string {
  const base = quitarQuincenaFijaDeNota(nota);
  const p = r6(Math.max(0, Number(precioQuincena) || 0));
  const q = r2(Math.max(0, Number(quincenas) || 0));
  const pTxt = Number.isInteger(p) ? p.toFixed(2) : String(p);
  const tag = `[QUINCENA_FIJA: ${pTxt}|${q}]`;
  return base ? `${base}\n${tag}` : tag;
}

/** Limpia TODAS las etiquetas internas (`[TOTAL_EXACTO]` y `[QUINCENA_FIJA]`) dejando solo el texto visible. */
export function notaVisibleNomina(nota: string | null | undefined): string {
  return quitarQuincenaFijaDeNota(notaSinTotalExacto(nota));
}

/** Compone la nota final del renglón combinando texto libre + `[QUINCENA_FIJA]` + `[TOTAL_EXACTO]` sin duplicados. */
export function armarNotaNomina(params: {
  textoLibre?: string | null;
  totalExacto?: number | null;
  quincenaFija?: QuincenaFijaNomina | null;
}): string | null {
  let res = notaVisibleNomina(params.textoLibre);
  if (params.quincenaFija) {
    res = inyectarQuincenaFijaEnNota(res, params.quincenaFija.precioQuincena, params.quincenaFija.quincenas);
  }
  if (params.totalExacto !== undefined && params.totalExacto !== null && Number.isFinite(params.totalExacto)) {
    res = inyectarTotalExactoEnNota(res, params.totalExacto);
  }
  return res || null;
}

/**
 * Sugiere la tarifa fija de 1 quincena a partir de los precios existentes del trabajador:
 * 1) `precio_quincena` de la ficha si ya está cargado (> 0)
 * 2) `precio_mes / 2` (ej. $600 mensual → $300 quincenal)
 * 3) `precio_semana * 2` (ej. $150 semanal → $300 quincenal)
 * 4) `precio_dia * 15` como respaldo si solo tiene tarifa diaria
 */
export function sugerirPrecioQuincenaNomina(params: {
  precioQuincenaFicha?: unknown;
  precioMesFicha?: unknown;
  precioSemana?: unknown;
  precioDia?: unknown;
}): number {
  const pq = r2(pos(params.precioQuincenaFicha));
  if (pq > 0) return pq;
  const pm = r2(pos(params.precioMesFicha));
  if (pm > 0) return r2(pm / 2);
  const ps = r2(pos(params.precioSemana));
  if (ps > 0) return r2(ps * 2);
  const pd = pos(params.precioDia);
  if (pd > 0) return r2(pd * 15);
  return 0;
}

/** Redondea una tarifa unitaria conservando hasta 6 decimales (evita desfases de céntimos al multiplicar por días). */
export function redondearTarifaNomina(v: unknown): number {
  return r6(pos(v));
}

/** Calcula tarifa por día/unidad prorrateada con 6 decimales (ej. montoBase / diasBase). */
export function calcularTarifaProrrateada(montoBase: unknown, diasBase: unknown): number {
  const m = pos(montoBase);
  const d = pos(diasBase);
  if (!(m > 0) || !(d > 0)) return 0;
  return r6(m / d);
}

/** Extrae el monto exacto fijado manualmente (`[TOTAL_EXACTO: ...]`) si existe en la nota del renglón. */
export function extraerTotalExactoNomina(nota: string | null | undefined): number | null {
  if (!nota) return null;
  const m = String(nota).match(RE_TOTAL_EXACTO);
  if (!m) return null;
  const val = leerNumero(m[1]);
  if (!Number.isFinite(val) || val < 0) return null;
  return r2(val);
}

/** Limpia la etiqueta interna `[TOTAL_EXACTO: ...]` para mostrar solo el texto libre de la nota. */
export function notaSinTotalExacto(nota: string | null | undefined): string {
  return String(nota ?? '')
    .replace(/\n?\[TOTAL_EXACTO:\s*[^\]]*\]/gi, '')
    .trim();
}

/** Inserta o reemplaza `[TOTAL_EXACTO: X.XX]` dentro de la nota del renglón. */
export function inyectarTotalExactoEnNota(nota: string | null | undefined, monto: number): string {
  const base = notaSinTotalExacto(nota);
  const val = r2(Math.max(0, Number(monto) || 0)).toFixed(2);
  const tag = `[TOTAL_EXACTO: ${val}]`;
  return base ? `${base}\n${tag}` : tag;
}

const fmtUsdDefault = (n: number) =>
  `$${r2(n).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Escapa texto libre antes de interpolarlo en HTML de recibos o reportes PDF. */
export function escHtmlNomina(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Suma líneas de bonos o deducciones aceptando números o textos con punto/coma. */
export function sumarLineasNomina(lines?: LineaMontoNomina[] | null): number {
  return r2((lines || []).reduce((s, x) => s + leerNumero(x?.amount), 0));
}

/** Devengado únicamente de la modalidad base del período (o «Quincena fija» si el renglón la tiene activa). */
export function devengadoBaseOf(it: ItemCalculoNomina, mode: ModeNomina): number {
  const qf = extraerQuincenaFijaNomina(it.nota);
  if (qf) {
    return r2(qf.quincenas * qf.precioQuincena);
  }
  if (mode === 'dia') {
    return r2(pos(it.dias) * pos(it.precio_dia) + pos(it.dias_noche) * pos(it.precio_noche));
  }
  if (mode === 'semana') {
    return r2(pos(it.semanas) * pos(it.precio_semana));
  }
  return r2(pos(it.horas) * pos(it.precio_hora));
}

/**
 * Detecta si `it.horas` proviene del conteo automático de horas de máquina
 * (`operator_assignments.worked_hours`) en un período que NO es "Por hora".
 */
export function esHorasAutoSinTocar(it: ItemCalculoNomina, mode: ModeNomina): boolean {
  if (mode === 'hora') return false;
  if (it.source !== 'auto') return false;
  if (!it.overridden) return true;
  if (pos(it.precio_hora) <= 0) return true;
  return false;
}

/** Precio unitario configurado para la hora extra ($/h), conservando hasta 6 decimales. */
export function precioHoraExtraOf(it: ItemCalculoNomina): number {
  return r6(pos(it.precio_hora));
}

/**
 * Cantidad de horas extras efectivas para períodos "Por día" o "Por semana".
 * En modo "Por hora" devuelve 0 porque allí todas las horas son horas base.
 */
export function horasExtrasEfectivas(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  periodStatus: StatusPeriodoNomina = 'borrador',
): number {
  if (mode === 'hora') return 0;
  if (esHorasAutoSinTocar(it, mode)) return 0;
  const h = r2(pos(it.horas));
  if (h <= 0) return 0;

  if (periodStatus !== 'borrador') {
    const ph = precioHoraExtraOf(it);
    const extraPotencial = r2(h * ph);
    if (extraPotencial <= 0) return 0;
    if (it.devengado !== undefined && it.devengado !== null) {
      const base = devengadoBaseOf(it, mode);
      const guardado = r2(leerNumero(it.devengado));
      if (Math.abs(guardado - (base + extraPotencial)) > 0.05) {
        return 0;
      }
    }
  }

  return h;
}

/** Monto en US$ correspondiente a las horas extras (`horasExtras × precio_hora`). */
export function montoHorasExtrasOf(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  periodStatus: StatusPeriodoNomina = 'borrador',
): number {
  const h = horasExtrasEfectivas(it, mode, periodStatus);
  const ph = precioHoraExtraOf(it);
  return h > 0 && ph > 0 ? r2(h * ph) : 0;
}

/** Devengado total = devengado base del modo + monto de horas extras (si aplica). */
export function devengadoTotalOf(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  periodStatus: StatusPeriodoNomina = 'borrador',
): number {
  return r2(devengadoBaseOf(it, mode) + montoHorasExtrasOf(it, mode, periodStatus));
}

/** Total neto a pagar al trabajador = monto exacto fijado (si existe) o devengado total + bonos − deducciones. */
export function totalRenglonOf(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  periodStatus: StatusPeriodoNomina = 'borrador',
): number {
  const exacto = extraerTotalExactoNomina(it.nota);
  if (exacto !== null) return exacto;
  return r2(
    devengadoTotalOf(it, mode, periodStatus) +
      sumarLineasNomina(it.bonos) -
      sumarLineasNomina(it.deducciones),
  );
}

/** Valor inicial para el input de Horas al abrir el editor de renglón. */
export function horasInicialesEditor(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  periodStatus: StatusPeriodoNomina = 'borrador',
): number {
  if (mode === 'hora') return r2(pos(it.horas));
  if (periodStatus !== 'borrador') return horasExtrasEfectivas(it, mode, periodStatus);
  if (esHorasAutoSinTocar(it, mode)) return 0;
  return r2(pos(it.horas));
}

/** Descripción legible de la parte base (sin horas extras). */
export function desgloseBaseTexto(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  fmtUsd: (n: number) => string = fmtUsdDefault,
): string {
  const qf = extraerQuincenaFijaNomina(it.nota);
  if (qf) {
    return `📅 ${r2(qf.quincenas)} quinc. × ${fmtUsd(qf.precioQuincena)}`;
  }
  if (mode === 'dia') {
    return `☀️ ${r2(pos(it.dias))} × ${fmtUsd(pos(it.precio_dia))} · 🌙 ${r2(pos(it.dias_noche))} × ${fmtUsd(pos(it.precio_noche))}`;
  }
  if (mode === 'semana') {
    return `${r2(pos(it.semanas))} sem × ${fmtUsd(pos(it.precio_semana))}`;
  }
  return `${r2(pos(it.horas))} h × ${fmtUsd(pos(it.precio_hora))}`;
}

/**
 * Descripción completa del devengado para tarjetas y recibos:
 * incluye jornadas/semanas y, cuando hay horas extras con precio > 0,
 * añade «· ⏱️ X h ext. × $Y ($Subtotal)».
 */
export function desgloseDevengadoTexto(
  it: ItemCalculoNomina,
  mode: ModeNomina,
  fmtUsd: (n: number) => string = fmtUsdDefault,
  periodStatus: StatusPeriodoNomina = 'borrador',
): string {
  const baseTxt = desgloseBaseTexto(it, mode, fmtUsd);
  const hExt = horasExtrasEfectivas(it, mode, periodStatus);
  const pExt = precioHoraExtraOf(it);
  const mExt = montoHorasExtrasOf(it, mode, periodStatus);
  if (mExt > 0) {
    return `${baseTxt} · ⏱️ ${hExt} h ext. × ${fmtUsd(pExt)} (${fmtUsd(mExt)})`;
  }
  return baseTxt;
}

/**
 * 💵 TEXTO CRUDO EN BONOS, ASIGNACIONES Y DEDUCCIONES (09-dic-2026).
 *
 * Si un TextInput de monto se pinta con `String(l.amount)` y guarda `parseNum(t)` en
 * cada tecla, al escribir «767,» o «767.» el número vale 767, el campo se repinta «767»
 * y el separador desaparece (terminando pegado como «76700»). Estas funciones puras
 * mantienen en paralelo el texto crudo de cada fila mientras se escribe y el monto
 * numérico redondeado a céntimos para los totales, conversiones US$/Bs y PDFs.
 */
export function textosInicialesLineasNomina(
  lines?: ReadonlyArray<LineaMontoNomina> | null,
): string[] {
  return (lines || []).map((l) => {
    const n = r2(pos(l?.amount));
    return n > 0 ? String(n) : '';
  });
}

export function valorCampoLineaNomina(
  raws: ReadonlyArray<string> | undefined,
  index: number,
  amount: unknown,
): string {
  const crudo = raws && index >= 0 && index < raws.length ? raws[index] : undefined;
  const n = r2(pos(amount));
  return textoDeCampo(crudo, n > 0 ? n : '');
}

export function editarMontoLineaNomina<T extends { label: string; amount: number }>(
  lines: ReadonlyArray<T>,
  raws: ReadonlyArray<string>,
  index: number,
  input: string,
): { lines: T[]; raws: string[] } {
  const limpio = onlyDecimal(input);
  const monto = r2(pos(limpio));
  const nextLines = lines.map((x, j) => (j === index ? { ...x, amount: monto } : x));
  const nextRaws = lines.map((x, j) => {
    if (j === index) return limpio;
    if (raws[j] !== undefined) return raws[j];
    const n = r2(pos(x.amount));
    return n > 0 ? String(n) : '';
  });
  return { lines: nextLines, raws: nextRaws };
}

export function agregarLineaMontoNomina(
  lines: ReadonlyArray<{ label: string; amount: number }>,
  raws: ReadonlyArray<string>,
): { lines: { label: string; amount: number }[]; raws: string[] } {
  const baseRaws = lines.map((x, j) => {
    if (raws[j] !== undefined) return raws[j];
    const n = r2(pos(x.amount));
    return n > 0 ? String(n) : '';
  });
  return {
    lines: [...lines, { label: '', amount: 0 }],
    raws: [...baseRaws, ''],
  };
}

export function quitarLineaMontoNomina<T extends { label: string; amount: number }>(
  lines: ReadonlyArray<T>,
  raws: ReadonlyArray<string>,
  index: number,
): { lines: T[]; raws: string[] } {
  const baseRaws = lines.map((x, j) => {
    if (raws[j] !== undefined) return raws[j];
    const n = r2(pos(x.amount));
    return n > 0 ? String(n) : '';
  });
  return {
    lines: lines.filter((_, j) => j !== index),
    raws: baseRaws.filter((_, j) => j !== index),
  };
}

/**
 * Normaliza las líneas antes de guardar en BD: redondea cada monto a céntimos exactos
 * y descarta filas completamente vacías (sin concepto y con monto 0).
 */
export function normalizarLineasParaGuardar<T extends { label: string; amount: number }>(
  lines: ReadonlyArray<T>,
): T[] {
  return lines
    .map((l) => ({ ...l, amount: r2(pos(l.amount)) }))
    .filter((l) => Boolean(l.label?.trim()) || l.amount > 0);
}

/**
 * Limita la cantidad de jornadas (día/noche en PagoPorPersona) al tope del rango
 * SIN borrar la coma o el punto decimal mientras el usuario está escribiendo (ej. «1,» o «1,5»).
 */
export function ajustarCantidadJornadaConTope(
  input: string,
  max: number,
): { texto: string; valor: number } {
  const limpio = onlyDecimal(input);
  if (!limpio) return { texto: '', valor: 0 };
  const tope = Math.max(0, r2(pos(max)));
  const valor = r2(pos(limpio));
  if (valor > tope) {
    return { texto: String(tope), valor: tope };
  }
  return { texto: limpio, valor };
}
