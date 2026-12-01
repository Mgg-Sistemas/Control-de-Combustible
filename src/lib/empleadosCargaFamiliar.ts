// CARGA FAMILIAR E HIJOS DE EMPLEADOS (30-nov-2026)
//
// Lógica pura (sin red ni dependencias de React Native) para:
// 1. Registrar si el trabajador tiene hijos o carga familiar (Interruptor No / Sí).
// 2. Soportar parentesco (Hijo/a por defecto, Esposo/a o Pareja, Madre/Padre, Otro),
//    nombre y apellido, sexo opcional (M/F) y edad (ya sea por fecha de nacimiento
//    que se actualiza sola cada año, o edad escrita manualmente).
// 3. Formatear resúmenes legibles y seguros para tarjetas, Ficha y Reporte PDF.
// 4. Serializar/extraer respaldos multi-dispositivo en `payroll_companies` (`active: false`)
//    bajo el prefijo `__carga_familiar__:<employeeId>:<json>` (usando UPDATE/INSERT, nunca DELETE).

import { leerNumero } from './numeros';

export const MAX_CARGA_FAMILIAR = 20;
export const PREFIX_CARGA_FAMILIAR = '__carga_familiar__:';

export type ParentescoCargaFamiliar = 'hijo' | 'pareja' | 'padres' | 'otro';
export type SexoCargaFamiliar = 'M' | 'F' | '';

export interface SoporteFamiliar {
  id: string;
  tipo: 'partida_nacimiento' | 'cedula' | 'informe_medico' | 'otro';
  nombre: string;
  url: string;
  kind: 'image' | 'pdf';
  fecha: string;
  anulado?: boolean;
}

export interface FamiliarEmpleado {
  nombre: string;
  parentesco: ParentescoCargaFamiliar;
  parentescoOtro?: string;
  /** Fecha de nacimiento en formato YYYY-MM-DD (opcional; si existe calcula la edad al día). */
  fechaNacimiento?: string;
  /** Edad en años escrita manualmente cuando no se conoce la fecha exacta (0..125). */
  edadManual?: number | null;
  /** Sexo opcional ('M' = Niño/Masculino, 'F' = Niña/Femenino, '' = sin especificar). */
  sexo?: SexoCargaFamiliar;
  /** Cédula de identidad si el familiar ya es cedulado (opcional). */
  cedula?: string;
  /** Indica si el hijo/familiar estudia actualmente. */
  estudia?: boolean;
  /** Indica si presenta alguna condición médica o discapacidad. */
  condicionMedica?: boolean;
  /** Observación adicional (grado que estudia, si trabaja, detalle médico, etc.). */
  observacion?: string;
  /** Soportes digitales del familiar (partida de nacimiento, cédula, informe médico). */
  soportes?: SoporteFamiliar[];
}

export type MapaCargaFamiliar = Record<string, FamiliarEmpleado[]>;

export const OPCIONES_PARENTESCO_FAMILIAR: readonly {
  key: ParentescoCargaFamiliar;
  label: string;
  icon: string;
}[] = [
  { key: 'hijo', label: 'Hijo(a)', icon: '👶' },
  { key: 'pareja', label: 'Esposo(a) / Pareja', icon: '💑' },
  { key: 'padres', label: 'Madre / Padre', icon: '👵' },
  { key: 'otro', label: 'Otro familiar', icon: '👤' },
];

export function hoyIsoCaracas(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Normaliza una fecha `YYYY-MM-DD` o `DD/MM/YYYY` a `YYYY-MM-DD` válida, o devuelve `''`. */
export function normalizarFechaNacimientoFamiliar(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  let y = 0;
  let m = 0;
  let d = 0;
  const iso = s.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    y = Number(iso[1]);
    m = Number(iso[2]);
    d = Number(iso[3]);
  } else {
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
      d = Number(dmy[1]);
      m = Number(dmy[2]);
      y = Number(dmy[3]);
    } else {
      return '';
    }
  }
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Calcula la edad cumplida en años desde una fecha de nacimiento (`YYYY-MM-DD` o `DD/MM/YYYY`). */
export function calcularEdadDesdeFecha(
  fechaNacimiento?: string | null,
  hoyIso?: string
): number | null {
  const normFecha = normalizarFechaNacimientoFamiliar(fechaNacimiento);
  if (!normFecha) return null;
  const ref = normalizarFechaNacimientoFamiliar(hoyIso) || hoyIsoCaracas();
  const [y, m, d] = normFecha.split('-').map(Number);
  const [hy, hm, hd] = ref.split('-').map(Number);
  let edad = hy - y;
  if (hm < m || (hm === m && hd < d)) {
    edad -= 1;
  }
  if (edad < 0 || edad > 125) return null;
  return edad;
}

/** Parsea una edad manual (acepta número o texto con coma/punto) entre 0 y 125 años. */
export function normalizarEdadManual(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;
  const n = leerNumero(raw as string | number);
  if (n === null || !Number.isFinite(n)) return null;
  const entero = Math.floor(n);
  if (entero < 0 || entero > 125) return null;
  return entero;
}

export function normalizarParentescoFamiliar(raw: unknown): ParentescoCargaFamiliar {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'pareja' || s === 'esposo' || s === 'esposa' || s === 'concubino' || s === 'concubina') {
    return 'pareja';
  }
  if (s === 'padres' || s === 'madre' || s === 'padre' || s === 'mama' || s === 'mamá' || s === 'papa' || s === 'papá') {
    return 'padres';
  }
  if (s === 'otro') return 'otro';
  return 'hijo';
}

export function normalizarSexoFamiliar(raw: unknown): SexoCargaFamiliar {
  const s = String(raw ?? '').trim().toUpperCase();
  if (s === 'M' || s === 'MASCULINO' || s === 'NIÑO' || s === 'NINO' || s === 'VARON' || s === 'VARÓN') return 'M';
  if (s === 'F' || s === 'FEMENINO' || s === 'NIÑA' || s === 'NINA' || s === 'HEMBRA') return 'F';
  return '';
}

/** Normaliza un registro individual conservando campos en edición (incluso si el nombre aún está vacío). */
export function normalizarFamiliar(raw: unknown): FamiliarEmpleado {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const parentesco = normalizarParentescoFamiliar(o.parentesco);
  const sexo = normalizarSexoFamiliar(o.sexo);
  const fechaRaw = String(o.fechaNacimiento ?? o.fecha_nacimiento ?? '').trim();
  const fechaNorm = normalizarFechaNacimientoFamiliar(fechaRaw);
  const edadManual = normalizarEdadManual(o.edadManual ?? o.edad_manual ?? o.edad);
  const parentescoOtro = String(o.parentescoOtro ?? o.parentesco_otro ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  const nombre = String(o.nombre ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  const cedula = String(o.cedula ?? '').replace(/[^0-9VEJGP-]/gi, '').trim().toUpperCase();
  const estudia = Boolean(o.estudia);
  const condicionMedica = Boolean(o.condicionMedica ?? o.discapacidad);
  const observacion = String(o.observacion ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const soportesRaw = Array.isArray(o.soportes) ? o.soportes : [];
  const soportes: SoporteFamiliar[] = soportesRaw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).url))
    .map((s, idx) => ({
      id: String(s.id || `sfam-${idx}`),
      tipo:
        s.tipo === 'partida_nacimiento' || s.tipo === 'cedula' || s.tipo === 'informe_medico'
          ? s.tipo
          : 'otro',
      nombre: String(s.nombre || 'Soporte familiar').trim(),
      url: String(s.url).trim(),
      kind: s.kind === 'pdf' ? 'pdf' : 'image',
      fecha: String(s.fecha || '').slice(0, 10),
      ...(s.anulado ? { anulado: true } : {}),
    }));

  return {
    nombre,
    parentesco,
    ...(parentesco === 'otro' && parentescoOtro ? { parentescoOtro } : {}),
    ...(fechaNorm ? { fechaNacimiento: fechaNorm } : {}),
    edadManual,
    sexo,
    ...(cedula ? { cedula } : {}),
    ...(estudia ? { estudia: true } : {}),
    ...(condicionMedica ? { condicionMedica: true } : {}),
    ...(observacion ? { observacion } : {}),
    ...(soportes.length > 0 ? { soportes } : {}),
  };
}

/**
 * Limpia la lista de carga familiar antes de guardar o mostrar:
 * descarta tarjetas sin nombre, normaliza mayúsculas/espacios y limita a `MAX_CARGA_FAMILIAR`.
 */
export function limpiarCargaFamiliar(raw: unknown): FamiliarEmpleado[] {
  if (!raw) return [];
  let arr: unknown[] = [];
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const p = JSON.parse(t);
      if (Array.isArray(p)) arr = p;
    } catch {
      return [];
    }
  } else if (Array.isArray(raw)) {
    arr = raw;
  } else {
    return [];
  }

  const out: FamiliarEmpleado[] = [];
  for (const item of arr) {
    const f = normalizarFamiliar(item);
    if (!f.nombre) continue;
    out.push(f);
    if (out.length >= MAX_CARGA_FAMILIAR) break;
  }
  return out;
}

/** Edad efectiva del familiar: prioriza `fechaNacimiento` (dinámica) y cae en `edadManual`. */
export function edadEfectivaFamiliar(
  f: FamiliarEmpleado | null | undefined,
  hoyIso?: string
): number | null {
  if (!f) return null;
  const calc = calcularEdadDesdeFecha(f.fechaNacimiento, hoyIso);
  if (calc !== null) return calc;
  const man = normalizarEdadManual(f.edadManual);
  return man;
}

export function formatearEdadFamiliar(
  f: FamiliarEmpleado | null | undefined,
  hoyIso?: string
): string {
  const edad = edadEfectivaFamiliar(f, hoyIso);
  if (edad === null) return '';
  return edad === 1 ? '1 año' : `${edad} años`;
}

export function etiquetaParentescoFamiliar(f: FamiliarEmpleado | null | undefined): string {
  if (!f) return 'Familiar';
  const sx = normalizarSexoFamiliar(f.sexo);
  if (f.parentesco === 'hijo') {
    if (sx === 'F') return 'Hija';
    if (sx === 'M') return 'Hijo';
    return 'Hijo(a)';
  }
  if (f.parentesco === 'pareja') {
    if (sx === 'F') return 'Esposa / Pareja';
    if (sx === 'M') return 'Esposo / Pareja';
    return 'Esposo(a) / Pareja';
  }
  if (f.parentesco === 'padres') {
    if (sx === 'F') return 'Madre';
    if (sx === 'M') return 'Padre';
    return 'Madre / Padre';
  }
  const otro = String(f.parentescoOtro ?? '').trim();
  return otro || 'Familiar';
}

/** Formatea una línea legible como `JUAN PÉREZ (Hijo · 7 años)` o `ANA LÓPEZ (Esposa / Pareja)`. */
export function formatearDetalleFamiliar(
  f: FamiliarEmpleado,
  hoyIso?: string
): string {
  const par = etiquetaParentescoFamiliar(f);
  const edadTxt = formatearEdadFamiliar(f, hoyIso);
  const meta = [par, edadTxt].filter(Boolean).join(' · ');
  return meta ? `${f.nombre} (${meta})` : f.nombre;
}

/** Incluye también cédula, si estudia, condición médica y observación para la Ficha y Hoja de Ingreso. */
export function formatearDetalleCompletoFamiliar(
  f: FamiliarEmpleado,
  hoyIso?: string
): string {
  const edadTxt = formatearEdadFamiliar(f, hoyIso);
  const ciTxt = f.cedula ? `C.I. ${f.cedula}` : '';
  const estTxt = f.estudia ? 'Estudia' : '';
  const medTxt = f.condicionMedica ? 'Condición médica' : '';
  const obsTxt = f.observacion ? f.observacion : '';
  const sopsActivos = (f.soportes ?? []).filter((s) => !s.anulado).length;
  const sopTxt = sopsActivos > 0 ? `${sopsActivos} soporte(s)` : '';
  return [f.nombre, edadTxt, ciTxt, estTxt, medTxt, obsTxt, sopTxt].filter(Boolean).join(' · ');
}

/** Resumen corto del conteo, p. ej. `2 hijo(s)` o `2 hijo(s) + 1 familiar`. */
export function resumenConteoCargaFamiliar(lista: readonly FamiliarEmpleado[]): string {
  if (!Array.isArray(lista) || lista.length === 0) return '';
  const hijos = lista.filter((f) => f.parentesco === 'hijo').length;
  const otros = lista.length - hijos;
  const partes: string[] = [];
  if (hijos > 0) partes.push(`${hijos} ${hijos === 1 ? 'hijo(a)' : 'hijos'}`);
  if (otros > 0) partes.push(`${otros} ${otros === 1 ? 'familiar' : 'familiares'}`);
  return partes.join(' + ');
}

/** Lee la carga familiar de un empleado combinando columna directa (si existiera) y mapa sincronizado. */
export function leerCargaFamiliarEmpleado(
  emp?: { id?: string | null; carga_familiar?: unknown } | null,
  mapa?: MapaCargaFamiliar | null
): FamiliarEmpleado[] {
  if (!emp) return [];
  const deColumna = limpiarCargaFamiliar(emp.carga_familiar);
  if (deColumna.length > 0) return deColumna;
  const id = String(emp.id ?? '').trim();
  if (id && mapa && Object.prototype.hasOwnProperty.call(mapa, id)) {
    return limpiarCargaFamiliar(mapa[id]);
  }
  return [];
}

/** Serializa una entrada `__carga_familiar__:<employeeId>:<json>` para `payroll_companies` (`active: false`). */
export function construirPayloadCargaFamiliarEmpresa(
  employeeId: string,
  lista: readonly FamiliarEmpleado[]
): string {
  const limpia = limpiarCargaFamiliar(lista);
  return `${PREFIX_CARGA_FAMILIAR}${String(employeeId).trim()}:${JSON.stringify(limpia)}`;
}

/** Extrae el mapa completo de carga familiar desde las filas de `payroll_companies`. */
export function extraerMapaCargaFamiliarDeEmpresas(
  rows?: readonly { id?: string; name?: string | null }[] | null
): MapaCargaFamiliar {
  const out: MapaCargaFamiliar = {};
  if (!Array.isArray(rows)) return out;
  for (const r of rows) {
    const name = String(r?.name ?? '');
    if (!name.startsWith(PREFIX_CARGA_FAMILIAR)) continue;
    const resto = name.slice(PREFIX_CARGA_FAMILIAR.length);
    const idx = resto.indexOf(':');
    if (idx <= 0) continue;
    const empId = resto.slice(0, idx).trim();
    const jsonStr = resto.slice(idx + 1).trim();
    if (!empId || !jsonStr) continue;
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        out[empId] = limpiarCargaFamiliar(parsed);
      }
    } catch {}
  }
  return out;
}

// ── FILTROS, CONTEOS Y AGRUPACIÓN POR CARGA FAMILIAR E HIJOS (01-dic-2026) ──
// Adaptado de Golden Touch / Mineral (MGG) / La Cantera para filtrar y agrupar
// personal en Empleados, Control de Pago a Personal y Nómina por Empresa.

export type FiltroCargaFamiliar = 'todos' | 'con_carga' | 'sin_carga' | 'con_pareja' | 'con_padres';
export type FiltroHijos = 'todos' | 'con_hijos' | 'sin_hijos' | 'menores_18';

export interface CriterioFiltroFamilia {
  carga?: FiltroCargaFamiliar;
  hijos?: FiltroHijos;
  sexoHijo?: SexoCargaFamiliar;
  edadHijoMin?: number | string | null;
  edadHijoMax?: number | string | null;
}

export interface ResumenCargaFamiliarGrupo {
  totalPersonas: number;
  conCarga: number;
  sinCarga: number;
  conHijos: number;
  sinHijos: number;
  conHijosMenores: number;
  conPareja: number;
  conPadres: number;
  personasConNinos: number;
  personasConNinas: number;
  totalFamiliares: number;
  totalHijos: number;
  totalHijosMenores: number;
  totalNinos: number;
  totalNinas: number;
}

export function tieneCargaFamiliar(lista: readonly FamiliarEmpleado[] | null | undefined): boolean {
  return Array.isArray(lista) && lista.length > 0;
}

export function cantidadHijos(lista: readonly FamiliarEmpleado[] | null | undefined): number {
  if (!Array.isArray(lista) || lista.length === 0) return 0;
  return lista.filter((f) => f.parentesco === 'hijo').length;
}

export function tieneHijos(lista: readonly FamiliarEmpleado[] | null | undefined): boolean {
  return cantidadHijos(lista) > 0;
}

export function cantidadHijosMenores(
  lista: readonly FamiliarEmpleado[] | null | undefined,
  hoyIso?: string,
  edadCorte = 18
): number {
  if (!Array.isArray(lista) || lista.length === 0) return 0;
  return lista.filter((f) => {
    if (f.parentesco !== 'hijo') return false;
    const edad = edadEfectivaFamiliar(f, hoyIso);
    return edad !== null && edad < edadCorte;
  }).length;
}

export function tieneHijosMenores(
  lista: readonly FamiliarEmpleado[] | null | undefined,
  hoyIso?: string,
  edadCorte = 18
): boolean {
  return cantidadHijosMenores(lista, hoyIso, edadCorte) > 0;
}

export function tieneParejaRegistrada(lista: readonly FamiliarEmpleado[] | null | undefined): boolean {
  return Array.isArray(lista) && lista.some((f) => f.parentesco === 'pareja');
}

export function tienePadresACargo(lista: readonly FamiliarEmpleado[] | null | undefined): boolean {
  return Array.isArray(lista) && lista.some((f) => f.parentesco === 'padres');
}

export function hayFiltroFamiliaActivo(criterio?: CriterioFiltroFamilia | null): boolean {
  if (!criterio) return false;
  if (criterio.carga && criterio.carga !== 'todos') return true;
  if (criterio.hijos && criterio.hijos !== 'todos') return true;
  if (normalizarSexoFamiliar(criterio.sexoHijo)) return true;
  if (normalizarEdadManual(criterio.edadHijoMin) !== null) return true;
  if (normalizarEdadManual(criterio.edadHijoMax) !== null) return true;
  return false;
}

/**
 * Evalúa si la carga familiar de un trabajador cumple todos los filtros combinados (AND):
 * - Carga familiar general (`con_carga`, `sin_carga`, `con_pareja`, `con_padres`)
 * - Hijos (`con_hijos`, `sin_hijos`, `menores_18`)
 * - Subfiltros sobre un mismo hijo/a (`sexoHijo`, `edadHijoMin`, `edadHijoMax`)
 */
export function cumpleFiltroCargaFamiliarEHijos(
  listaRaw: readonly FamiliarEmpleado[] | null | undefined,
  criterio?: CriterioFiltroFamilia | null,
  hoyIso?: string
): boolean {
  if (!hayFiltroFamiliaActivo(criterio)) return true;
  const lista = Array.isArray(listaRaw) ? listaRaw : [];
  const carga = criterio?.carga ?? 'todos';
  const hijos = criterio?.hijos ?? 'todos';
  const sexoNorm = normalizarSexoFamiliar(criterio?.sexoHijo);
  let minEdad = normalizarEdadManual(criterio?.edadHijoMin);
  let maxEdad = normalizarEdadManual(criterio?.edadHijoMax);
  if (minEdad !== null && maxEdad !== null && minEdad > maxEdad) {
    const tmp = minEdad;
    minEdad = maxEdad;
    maxEdad = tmp;
  }

  if (carga === 'con_carga' && lista.length === 0) return false;
  if (carga === 'sin_carga' && lista.length > 0) return false;
  if (carga === 'con_pareja' && !tieneParejaRegistrada(lista)) return false;
  if (carga === 'con_padres' && !tienePadresACargo(lista)) return false;

  if (hijos === 'sin_hijos') {
    if (tieneHijos(lista)) return false;
    if (sexoNorm || minEdad !== null || maxEdad !== null) return false;
    return true;
  }

  if (hijos === 'con_hijos' && !tieneHijos(lista)) return false;

  const requiereEvaluarHijoEspecifico =
    hijos === 'menores_18' || Boolean(sexoNorm) || minEdad !== null || maxEdad !== null;

  if (requiereEvaluarHijoEspecifico) {
    const coincideAlgunHijo = lista.some((f) => {
      if (f.parentesco !== 'hijo') return false;
      if (sexoNorm && normalizarSexoFamiliar(f.sexo) !== sexoNorm) return false;
      const edad = edadEfectivaFamiliar(f, hoyIso);
      if (hijos === 'menores_18' && (edad === null || edad >= 18)) return false;
      if (minEdad !== null && (edad === null || edad < minEdad)) return false;
      if (maxEdad !== null && (edad === null || edad > maxEdad)) return false;
      return true;
    });
    if (!coincideAlgunHijo) return false;
  }

  return true;
}

/** Calcula en una sola pasada todos los contadores de carga familiar e hijos de un conjunto de trabajadores. */
export function contarResumenCargaFamiliar<T>(
  personas: readonly T[],
  obtenerCarga: (p: T) => readonly FamiliarEmpleado[],
  hoyIso?: string
): ResumenCargaFamiliarGrupo {
  const out: ResumenCargaFamiliarGrupo = {
    totalPersonas: 0,
    conCarga: 0,
    sinCarga: 0,
    conHijos: 0,
    sinHijos: 0,
    conHijosMenores: 0,
    conPareja: 0,
    conPadres: 0,
    personasConNinos: 0,
    personasConNinas: 0,
    totalFamiliares: 0,
    totalHijos: 0,
    totalHijosMenores: 0,
    totalNinos: 0,
    totalNinas: 0,
  };
  for (const p of personas ?? []) {
    out.totalPersonas++;
    const fam = obtenerCarga(p) ?? [];
    if (fam.length > 0) out.conCarga++;
    else out.sinCarga++;
    const nHijos = cantidadHijos(fam);
    if (nHijos > 0) out.conHijos++;
    else out.sinHijos++;
    const nMenores = cantidadHijosMenores(fam, hoyIso, 18);
    if (nMenores > 0) out.conHijosMenores++;
    if (tieneParejaRegistrada(fam)) out.conPareja++;
    if (tienePadresACargo(fam)) out.conPadres++;
    out.totalFamiliares += fam.length;
    out.totalHijos += nHijos;
    out.totalHijosMenores += nMenores;

    let tieneM = false;
    let tieneF = false;
    for (const f of fam) {
      if (f.parentesco !== 'hijo') continue;
      const sx = normalizarSexoFamiliar(f.sexo);
      if (sx === 'M') {
        tieneM = true;
        out.totalNinos++;
      } else if (sx === 'F') {
        tieneF = true;
        out.totalNinas++;
      }
    }
    if (tieneM) out.personasConNinos++;
    if (tieneF) out.personasConNinas++;
  }
  return out;
}

/** Reparte una lista ya filtrada y ordenada en bloques «Con hijos / Sin hijos» o «Con carga / Sin carga». */
export function agruparPorCargaFamiliarOHijos<T>(
  personas: readonly T[],
  modo: 'hijos' | 'carga',
  obtenerCarga: (p: T) => readonly FamiliarEmpleado[]
): { key: string; titulo: string; icono: string; empleados: T[] }[] {
  const con: T[] = [];
  const sin: T[] = [];
  for (const p of personas ?? []) {
    const fam = obtenerCarga(p) ?? [];
    const cumple = modo === 'hijos' ? tieneHijos(fam) : tieneCargaFamiliar(fam);
    if (cumple) con.push(p);
    else sin.push(p);
  }
  const grupos =
    modo === 'hijos'
      ? [
          { key: 'con_hijos', titulo: 'Con hijos', icono: '👶', empleados: con },
          { key: 'sin_hijos', titulo: 'Sin hijos', icono: '🚫', empleados: sin },
        ]
      : [
          { key: 'con_carga', titulo: 'Con carga familiar', icono: '👨‍👩‍👧‍👦', empleados: con },
          { key: 'sin_carga', titulo: 'Sin carga familiar', icono: '👤', empleados: sin },
        ];
  return grupos.filter((g) => g.empleados.length > 0);
}

/** Etiqueta legible en español del filtro familiar activo (para chips, cabeceras de PDF y nombres de archivo). */
export function etiquetaFiltroCargaFamiliar(criterio?: CriterioFiltroFamilia | null): string {
  if (!hayFiltroFamiliaActivo(criterio)) return '';
  const partes: string[] = [];
  const carga = criterio?.carga ?? 'todos';
  const hijos = criterio?.hijos ?? 'todos';
  const sexoNorm = normalizarSexoFamiliar(criterio?.sexoHijo);
  let minEdad = normalizarEdadManual(criterio?.edadHijoMin);
  let maxEdad = normalizarEdadManual(criterio?.edadHijoMax);
  if (minEdad !== null && maxEdad !== null && minEdad > maxEdad) {
    const tmp = minEdad;
    minEdad = maxEdad;
    maxEdad = tmp;
  }

  if (carga === 'con_carga') partes.push('Con carga familiar');
  else if (carga === 'sin_carga') partes.push('Sin carga familiar');
  else if (carga === 'con_pareja') partes.push('Con esposo(a) / pareja');
  else if (carga === 'con_padres') partes.push('Con padres a cargo');

  if (hijos === 'con_hijos') partes.push('Con hijos');
  else if (hijos === 'sin_hijos') partes.push('Sin hijos');
  else if (hijos === 'menores_18') partes.push('Hijos menores de 18 años');

  if (sexoNorm === 'M') partes.push('Hijos varones (Niños)');
  else if (sexoNorm === 'F') partes.push('Hijas hembras (Niñas)');

  if (minEdad !== null && maxEdad !== null) {
    partes.push(minEdad === maxEdad ? `Edad hijo: ${minEdad} años` : `Edad hijo: ${minEdad} a ${maxEdad} años`);
  } else if (minEdad !== null) {
    partes.push(`Edad hijo: desde ${minEdad} años`);
  } else if (maxEdad !== null) {
    partes.push(`Edad hijo: hasta ${maxEdad} años`);
  }

  return partes.join(' · ');
}
