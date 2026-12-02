// Lógica pura y sin red para filtrar maquinaria en Mantenimiento y Servicio
// por TODAS las dimensiones existentes de la flota:
//   1. Empresa (company)
//   2. Categoría de maquinaria (clasificacion)
//   3. Encargado (encargado — unificando mayúsculas/minúsculas y tildes, ej. "Alberto" y "ALBERTO")
//   4. Inspector asignado (machine_inspectors: turno día / noche)
//   5. Modelo / Tipo de equipo (tipo)
//   6. Sector / Zona (GPS / referencia)
//   7. Estado operativo (todas / operativas / no operativas)

export const SIN_EMPRESA_KEY = '__sin_empresa__';
export const SIN_CATEGORIA_KEY = '__sin_categoria__';
export const SIN_ENCARGADO_KEY = '__sin_encargado__';
export const SIN_INSPECTOR_KEY = '__sin_inspector__';
export const SIN_TIPO_KEY = '__sin_tipo__';
export const SIN_SECTOR_KEY = '__sin_sector__';

export type OperatividadFiltro = 'all' | 'operativa' | 'no_operativa';

export interface FiltrosMantenimientoFlota {
  empresas: string[];
  categorias: string[];
  encargados: string[];
  inspectores: string[];
  tipos: string[];
  sectores: string[];
  operatividad: OperatividadFiltro;
}

export const FILTROS_MANTENIMIENTO_VACIOS: FiltrosMantenimientoFlota = {
  empresas: [],
  categorias: [],
  encargados: [],
  inspectores: [],
  tipos: [],
  sectores: [],
  operatividad: 'all',
};

export interface OpcionFiltroFlota {
  key: string;
  label: string;
  count: number;
  esSinDato?: boolean;
}

export interface CatalogoOpcionesMantenimiento {
  empresas: OpcionFiltroFlota[];
  categorias: OpcionFiltroFlota[];
  encargados: OpcionFiltroFlota[];
  inspectores: OpcionFiltroFlota[];
  tipos: OpcionFiltroFlota[];
  sectores: OpcionFiltroFlota[];
}

export interface MaquinaFiltrable {
  id: string;
  code?: string | null;
  company?: string | null;
  clasificacion?: string | null;
  encargado?: string | null;
  tipo?: string | null;
  referencia?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  operational?: boolean | null;
}

export type AsignacionInspectorTurno = { day?: string | null; night?: string | null };

export interface ContextoFiltroMantenimiento {
  asigByMachine?: Record<string, AsignacionInspectorTurno | undefined>;
  obtenerSector?: (m: MaquinaFiltrable) => string | null | undefined;
}

/**
 * Normaliza un texto para comparar y agrupar opciones sin duplicados por
 * mayúsculas/minúsculas, tildes o espacios repetidos (conservando la ñ).
 * Ej.: "Alberto", " ALBERTO " y "álberto" producen la misma clave "alberto".
 */
export function claveFiltroTexto(raw: string | null | undefined): string {
  const limpio = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!limpio) return '';
  return limpio
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0000/g, 'ñ');
}

function compararNatural(a: string, b: string): number {
  const ka = claveFiltroTexto(a);
  const kb = claveFiltroTexto(b);
  if (!ka && !kb) return 0;
  if (!ka) return 1;
  if (!kb) return -1;
  return ka.localeCompare(kb, 'es', { numeric: true, sensitivity: 'base' });
}

function esSinEmpresaTexto(raw: string | null | undefined): boolean {
  const k = claveFiltroTexto(raw);
  return !k || k === 'sin empresa' || k === '—' || k === '-';
}

function esSinZonaTexto(raw: string | null | undefined): boolean {
  const k = claveFiltroTexto(raw);
  return !k || k === 'sin zona' || k === 'sin sector' || k === '—' || k === '-';
}

function claveEmpresaDe(m: MaquinaFiltrable): string {
  return esSinEmpresaTexto(m.company) ? SIN_EMPRESA_KEY : claveFiltroTexto(m.company);
}

function claveCategoriaDe(m: MaquinaFiltrable): string {
  const k = claveFiltroTexto(m.clasificacion);
  return !k || k === 'sin clasificacion' || k === 'sin categoria' ? SIN_CATEGORIA_KEY : k;
}

function claveEncargadoDe(m: MaquinaFiltrable): string {
  const k = claveFiltroTexto(m.encargado);
  return !k || k === 'sin encargado' || k === '—' || k === '-' ? SIN_ENCARGADO_KEY : k;
}

function claveTipoDe(m: MaquinaFiltrable): string {
  const k = claveFiltroTexto(m.tipo);
  return !k || k === 'sin tipo' || k === '—' || k === '-' ? SIN_TIPO_KEY : k;
}

function claveSectorDe(m: MaquinaFiltrable, ctx?: ContextoFiltroMantenimiento): string {
  const raw = ctx?.obtenerSector ? ctx.obtenerSector(m) : m.referencia;
  return esSinZonaTexto(raw) ? SIN_SECTOR_KEY : claveFiltroTexto(raw);
}

function clavesInspectoresDe(m: MaquinaFiltrable, ctx?: ContextoFiltroMantenimiento): string[] {
  const asig = ctx?.asigByMachine?.[m.id];
  const dayK = claveFiltroTexto(asig?.day);
  const nightK = claveFiltroTexto(asig?.night);
  const set = new Set<string>();
  if (dayK && dayK !== '—' && dayK !== '-') set.add(dayK);
  if (nightK && nightK !== '—' && nightK !== '-') set.add(nightK);
  if (set.size === 0) return [SIN_INSPECTOR_KEY];
  return Array.from(set);
}

class AcumuladorOpciones {
  private map = new Map<string, { count: number; variants: Map<string, number> }>();
  private sinCount = 0;
  constructor(
    private readonly sinKey: string,
    private readonly sinLabel: string,
    private readonly preferUppercase = false,
  ) {}

  add(key: string, rawLabel: string | null | undefined) {
    if (!key || key === this.sinKey) {
      this.sinCount += 1;
      return;
    }
    const clean = String(rawLabel ?? '').trim().replace(/\s+/g, ' ');
    const g = this.map.get(key) ?? { count: 0, variants: new Map<string, number>() };
    g.count += 1;
    if (clean) {
      g.variants.set(clean, (g.variants.get(clean) ?? 0) + 1);
    }
    this.map.set(key, g);
  }

  build(): OpcionFiltroFlota[] {
    const out: OpcionFiltroFlota[] = [];
    for (const [key, g] of this.map.entries()) {
      let bestLabel = key.toUpperCase();
      let bestScore = -1;
      for (const [variant, cnt] of g.variants.entries()) {
        const isUpper = variant === variant.toUpperCase() && variant !== variant.toLowerCase();
        // Si hay empate o se prefiere mayúscula uniforme (ej. "ALBERTO" vs "Alberto"), prioriza la más frecuente y en mayúsculas.
        const score = cnt * 10 + (this.preferUppercase && isUpper ? 5 : isUpper ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestLabel = this.preferUppercase ? variant.toUpperCase() : variant;
        }
      }
      out.push({ key, label: bestLabel, count: g.count });
    }
    out.sort((a, b) => compararNatural(a.label, b.label));
    if (this.sinCount > 0) {
      out.push({ key: this.sinKey, label: this.sinLabel, count: this.sinCount, esSinDato: true });
    }
    return out;
  }
}

/**
 * Construye el catálogo completo de opciones con conteos reales a partir de las máquinas activas.
 */
export function construirOpcionesFiltroMantenimiento(
  machines: MaquinaFiltrable[],
  ctx?: ContextoFiltroMantenimiento,
): CatalogoOpcionesMantenimiento {
  const emp = new AcumuladorOpciones(SIN_EMPRESA_KEY, 'Sin empresa', false);
  const cat = new AcumuladorOpciones(SIN_CATEGORIA_KEY, 'Sin categoría', true);
  const enc = new AcumuladorOpciones(SIN_ENCARGADO_KEY, 'Sin encargado', true);
  const ins = new AcumuladorOpciones(SIN_INSPECTOR_KEY, 'Sin inspector asignado', false);
  const tip = new AcumuladorOpciones(SIN_TIPO_KEY, 'Sin modelo / tipo', false);
  const sec = new AcumuladorOpciones(SIN_SECTOR_KEY, 'Sin zona / referencia', false);

  for (const m of machines) {
    emp.add(claveEmpresaDe(m), m.company);
    cat.add(claveCategoriaDe(m), m.clasificacion);
    enc.add(claveEncargadoDe(m), m.encargado);
    tip.add(claveTipoDe(m), m.tipo);

    const rawSec = ctx?.obtenerSector ? ctx.obtenerSector(m) : m.referencia;
    sec.add(claveSectorDe(m, ctx), rawSec);

    const inspKeys = clavesInspectoresDe(m, ctx);
    if (inspKeys.length === 1 && inspKeys[0] === SIN_INSPECTOR_KEY) {
      ins.add(SIN_INSPECTOR_KEY, null);
    } else {
      const asig = ctx?.asigByMachine?.[m.id];
      const dayK = claveFiltroTexto(asig?.day);
      const nightK = claveFiltroTexto(asig?.night);
      if (dayK && dayK !== '—' && dayK !== '-') ins.add(dayK, asig?.day);
      if (nightK && nightK !== '—' && nightK !== '-' && nightK !== dayK) ins.add(nightK, asig?.night);
    }
  }

  return {
    empresas: emp.build(),
    categorias: cat.build(),
    encargados: enc.build(),
    inspectores: ins.build(),
    tipos: tip.build(),
    sectores: sec.build(),
  };
}

/**
 * Alterna un valor dentro de un arreglo de claves seleccionadas (multi-selección intuitiva).
 */
export function toggleValorFiltro(actual: string[], key: string): string[] {
  return actual.includes(key) ? actual.filter((x) => x !== key) : [...actual, key];
}

/**
 * Une varias claves seleccionadas sin duplicar ninguna (útil para «☑ Marcar visibles»).
 */
export function seleccionarMultiplesFiltro(actual: string[], nuevasClaves: string[]): string[] {
  const set = new Set(actual);
  for (const k of nuevasClaves) {
    if (k) set.add(k);
  }
  return Array.from(set);
}

/**
 * Texto corto de estado para el botón desplegable de una dimensión:
 * - 0 seleccionadas -> `Todas (N)` / `Todos (N)`
 * - 1 seleccionada  -> etiqueta exacta de la opción elegida
 * - 2+ seleccionadas -> `K seleccionadas` / `K seleccionados`
 */
export function resumenBotonDimension(
  seleccionados: string[],
  opciones: OpcionFiltroFlota[],
  opts?: { genero?: 'F' | 'M'; mostrarConteoTotal?: boolean },
): string {
  const esMasc = opts?.genero === 'M';
  if (seleccionados.length === 0) {
    const base = esMasc ? 'Todos' : 'Todas';
    return opts?.mostrarConteoTotal === false ? base : `${base} (${opciones.length})`;
  }
  if (seleccionados.length === 1) {
    const k = seleccionados[0];
    return opciones.find((o) => o.key === k)?.label ?? k;
  }
  return `${seleccionados.length} ${esMasc ? 'seleccionados' : 'seleccionadas'}`;
}

/**
 * Filtra una lista de opciones por texto de búsqueda rápido (sin distinguir mayúsculas ni tildes).
 */
export function buscarOpcionesFiltro(opciones: OpcionFiltroFlota[], query: string): OpcionFiltroFlota[] {
  const q = claveFiltroTexto(query);
  if (!q) return opciones;
  return opciones.filter((op) => claveFiltroTexto(op.label).includes(q));
}

/**
 * ¿Cuántos criterios individuales están activos en este momento?
 */
export function contarFiltrosActivosMantenimiento(f: FiltrosMantenimientoFlota): number {
  return (
    f.empresas.length +
    f.categorias.length +
    f.encargados.length +
    f.inspectores.length +
    f.tipos.length +
    f.sectores.length +
    (f.operatividad !== 'all' ? 1 : 0)
  );
}

export function hayFiltrosActivosMantenimiento(f: FiltrosMantenimientoFlota): boolean {
  return contarFiltrosActivosMantenimiento(f) > 0;
}

export interface ChipFiltroActivo {
  dimension: 'empresas' | 'categorias' | 'encargados' | 'inspectores' | 'tipos' | 'sectores' | 'operatividad';
  key: string;
  prefijo: string;
  label: string;
}

/**
 * Devuelve la lista legible de chips activos para mostrar debajo del botón de filtros y en los PDFs.
 */
export function obtenerChipsFiltrosActivos(
  f: FiltrosMantenimientoFlota,
  catalogo: CatalogoOpcionesMantenimiento,
): ChipFiltroActivo[] {
  const chips: ChipFiltroActivo[] = [];
  const resolver = (ops: OpcionFiltroFlota[], k: string) => ops.find((o) => o.key === k)?.label ?? k;

  for (const k of f.empresas) chips.push({ dimension: 'empresas', key: k, prefijo: '🏢 Empresa', label: resolver(catalogo.empresas, k) });
  for (const k of f.categorias) chips.push({ dimension: 'categorias', key: k, prefijo: '🗂️ Categoría', label: resolver(catalogo.categorias, k) });
  for (const k of f.encargados) chips.push({ dimension: 'encargados', key: k, prefijo: '👤 Encargado', label: resolver(catalogo.encargados, k) });
  for (const k of f.inspectores) chips.push({ dimension: 'inspectores', key: k, prefijo: '👮 Inspector', label: resolver(catalogo.inspectores, k) });
  for (const k of f.tipos) chips.push({ dimension: 'tipos', key: k, prefijo: '🏷️ Modelo', label: resolver(catalogo.tipos, k) });
  for (const k of f.sectores) chips.push({ dimension: 'sectores', key: k, prefijo: '📍 Zona', label: resolver(catalogo.sectores, k) });
  if (f.operatividad === 'operativa') {
    chips.push({ dimension: 'operatividad', key: 'operativa', prefijo: '🟢 Estado', label: 'Operativas' });
  } else if (f.operatividad === 'no_operativa') {
    chips.push({ dimension: 'operatividad', key: 'no_operativa', prefijo: '🔴 Estado', label: 'No operativas' });
  }
  return chips;
}

/**
 * Evalúa si una máquina cumple TODOS los filtros activos:
 * - Dentro de una misma dimensión (ej. 2 empresas marcadas) aplica OR.
 * - Entre dimensiones distintas (ej. Empresa + Categoría + Encargado) aplica AND.
 */
export function pasaFiltrosMantenimientoMaquina(
  m: MaquinaFiltrable,
  f: FiltrosMantenimientoFlota,
  ctx?: ContextoFiltroMantenimiento,
): boolean {
  if (f.operatividad === 'operativa' && m.operational === false) return false;
  if (f.operatividad === 'no_operativa' && m.operational !== false) return false;

  if (f.empresas.length > 0 && !f.empresas.includes(claveEmpresaDe(m))) return false;
  if (f.categorias.length > 0 && !f.categorias.includes(claveCategoriaDe(m))) return false;
  if (f.encargados.length > 0 && !f.encargados.includes(claveEncargadoDe(m))) return false;
  if (f.tipos.length > 0 && !f.tipos.includes(claveTipoDe(m))) return false;
  if (f.sectores.length > 0 && !f.sectores.includes(claveSectorDe(m, ctx))) return false;

  if (f.inspectores.length > 0) {
    const mInsps = clavesInspectoresDe(m, ctx);
    if (!mInsps.some((ik) => f.inspectores.includes(ik))) return false;
  }

  return true;
}

/**
 * Evalúa si un registro asociado a una máquina (avería, reparación, servicio preventivo)
 * cumple los filtros activos. Si la máquina fue desactivada y no está en `machById`,
 * usa los datos de respaldo del registro.
 */
export function pasaFiltrosRegistroPorMaquina<T extends MaquinaFiltrable>(
  params: {
    machineryId: string | null | undefined;
    fallbackCompany?: string | null;
    fallbackTipo?: string | null;
    fallbackClasificacion?: string | null;
    fallbackReferencia?: string | null;
    fallbackLatitude?: number | null;
    fallbackLongitude?: number | null;
    fallbackOperational?: boolean | null;
  },
  machById: Map<string, T>,
  f: FiltrosMantenimientoFlota,
  ctx?: ContextoFiltroMantenimiento,
): boolean {
  if (!hayFiltrosActivosMantenimiento(f)) return true;
  const mac = params.machineryId ? machById.get(params.machineryId) : undefined;
  if (mac) return pasaFiltrosMantenimientoMaquina(mac, f, ctx);
  return pasaFiltrosMantenimientoMaquina(
    {
      id: params.machineryId ?? '',
      company: params.fallbackCompany ?? null,
      tipo: params.fallbackTipo ?? null,
      clasificacion: params.fallbackClasificacion ?? null,
      encargado: null,
      referencia: params.fallbackReferencia ?? null,
      latitude: params.fallbackLatitude ?? null,
      longitude: params.fallbackLongitude ?? null,
      operational: params.fallbackOperational ?? true,
    },
    f,
    ctx,
  );
}
