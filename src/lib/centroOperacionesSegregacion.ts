// 🏭 CENTRO DE OPERACIONES — ♻️ ENTRADA DIARIA DE MATERIALES SEGREGADOS (14-dic-2026).
//
// Lo que recuperan a diario los segregadores a partir de los escombros en el CDT:
//   · Los cuatro rubros base: Plástico, Aluminio, Cobre y Tela (más cualquier otro material
//     segregado activo de ⚙️ Ajustes → Materiales).
//   · Se carga en lote (los 4 rubros de una vez) o pesada por pesada, en kg (por defecto) o en t,
//     conservando 3 decimales en toneladas (1.234 kg = 1,234 t) para no perder ni un kilo.
//   · Opción «📦 Es inventario inicial en patio» para sembrar el stock físico actual sin arrastrar
//     faltantes de despachos históricos previos.
//   · El saldo acumulado en patio («Saldo anterior + Recuperado − Salidas = Disponible») vive en
//     `calcularSaldoSegregacion` (`./centroOperaciones`), compartido por Parte Diario y los PDFs.
//
// TODO ESTE ARCHIVO ES PURO: sin React ni Supabase.
import {
  cmpMovimientoJornada,
  esRecuperacionSegregada,
  esRubroSegregadoBase,
  esSaldoInicialSegregacion,
  esSalidaSegregada,
  fechaValida,
  ORIGEN_SALDO_INICIAL_SEGREGACION,
  ORIGEN_SEGREGACION,
  rotuloRubroSegregado,
  RUBROS_SEGREGADOS,
} from './centroOperaciones';
import type { ItemLista, Movimiento, ResumenSegregacion, RubroSegregadoBase } from './centroOperaciones';
import { cifraDeCampo, itemDeLista } from './centroOperacionesCarga';
import type { ValorLista } from './centroOperacionesCarga';
import { esDeBloques, materialDeBloques } from './centroOperacionesMaquinariaBloques';
import { convertirCantidad } from './centroOperacionesMateriales';
import { cmpText, norm } from './text';

export type UnidadPesoSegregado = 'kg' | 't';

export const UNIDADES_SEGREGACION: { key: UnidadPesoSegregado; label: string }[] = [
  { key: 'kg', label: 'kg (kilos)' },
  { key: 't', label: 't (toneladas)' },
];

export const CAMPOS_RUBROS_BASE: {
  campo: 'plastico' | 'aluminio' | 'cobre' | 'tela';
  material: RubroSegregadoBase;
  icono: string;
  placeholderKg: string;
  placeholderTon: string;
}[] = [
  { campo: 'plastico', material: 'Plástico', icono: '🧴', placeholderKg: 'Ej. 180', placeholderTon: 'Ej. 0,18' },
  { campo: 'aluminio', material: 'Aluminio', icono: '🥫', placeholderKg: 'Ej. 95', placeholderTon: 'Ej. 0,095' },
  { campo: 'cobre', material: 'Cobre', icono: '🟠', placeholderKg: 'Ej. 40', placeholderTon: 'Ej. 0,04' },
  { campo: 'tela', material: 'Tela', icono: '🧵', placeholderKg: 'Ej. 220', placeholderTon: 'Ej. 0,22' },
];

export type FormLoteSegregacion = {
  unidad: UnidadPesoSegregado;
  plastico: string;
  aluminio: string;
  cobre: string;
  tela: string;
  otroMaterial: ValorLista;
  otroCantidad: string;
  observacion: string;
  esInicial: boolean;
};

export type FormEditSegregacion = {
  material: ValorLista;
  cantidad: string;
  unidad: UnidadPesoSegregado;
  observacion: string;
  esInicial: boolean;
};

const limpia = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim();
const llave = (s: unknown): string => norm(limpia(s));
const esNumero = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const VACIO_LISTA = (): ValorLista => ({ texto: '', listaId: null });

const TEXTO_DA_CERO =
  'La cantidad convertida da 0: revisa la cifra y la unidad (¿1.500 kg son mil quinientos? escríbelo 1500, sin punto).';

export function formLoteSegregacionNuevo(unidad: UnidadPesoSegregado = 'kg'): FormLoteSegregacion {
  return {
    unidad,
    plastico: '',
    aluminio: '',
    cobre: '',
    tela: '',
    otroMaterial: VACIO_LISTA(),
    otroCantidad: '',
    observacion: '',
    esInicial: false,
  };
}

/** ¿Hay algún peso o texto escrito en el formulario de lote sin guardar? */
export function loteSegregacionSinGuardar(f: FormLoteSegregacion): boolean {
  return Boolean(
    limpia(f.plastico)
    || limpia(f.aluminio)
    || limpia(f.cobre)
    || limpia(f.tela)
    || limpia(f.otroMaterial?.texto)
    || limpia(f.otroCantidad)
    || limpia(f.observacion),
  );
}

/** Aviso en vivo si en kg escribió un punto o coma decimal («12.500» → se leyó 12,5 kg). */
export function avisoKgSegregacion(txt: string, unidad: UnidadPesoSegregado): string | null {
  if (unidad !== 'kg') return null;
  const v = cifraDeCampo(txt).valor;
  if (v === null || Number.isInteger(v)) return null;
  const leido = `${v.toLocaleString('es-VE', { maximumFractionDigits: 3 })} kg`;
  if (/^\s*\d{1,3}\.\d{3}\s*$/.test(String(txt ?? ''))) {
    const miles = Math.round(v * 1000);
    return `⚠️ Se leyó ${leido}. Si son ${miles.toLocaleString('es-VE')} kg, escríbelo sin punto: ${miles}.`;
  }
  return `⚠️ Se leyó ${leido}, con decimales: revisa la cifra (en kg va un número entero).`;
}

/** Equivalencia en vivo para mostrar debajo de cada casilla («= 0,180 t» o «= 1.250 kg»). */
export function conversionVivoSegregacion(txt: string, unidad: UnidadPesoSegregado): string {
  const v = cifraDeCampo(txt, { mayorQueCero: true }).valor;
  if (v === null || !(v > 0)) return '';
  const conv = convertirCantidad(v, unidad, null);
  if (unidad === 'kg') {
    return conv.t !== null && conv.t > 0
      ? `= ${conv.t.toLocaleString('es-VE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} t`
      : '';
  }
  return conv.kg !== null && conv.kg > 0
    ? `= ${Math.round(conv.kg).toLocaleString('es-VE', { maximumFractionDigits: 0 })} kg`
    : '';
}

/** Formato legible de un peso segregado en kg y toneladas («250 kg (0,250 t)»). */
export function textoPesoSegregado(toneladas: number | null | undefined): string {
  if (!esNumero(toneladas)) return '—';
  const kg = Math.round((toneladas + Number.EPSILON) * 1000);
  const t = Math.round((toneladas + Number.EPSILON) * 1000) / 1000;
  return `${kg.toLocaleString('es-VE', { maximumFractionDigits: 0 })} kg (${t.toLocaleString('es-VE', { maximumFractionDigits: 3 })} t)`;
}

/** Busca el material en `cop_listas` para vincular `materialId` si existe. */
function resolverMaterialLista(nombre: string, listaIdSugerido: string | null, listas: ItemLista[]): string | null {
  const materiales = (listas ?? []).filter((i) => i && i.clase === 'material');
  if (listaIdSugerido) {
    const porId = materiales.find((i) => i.id === listaIdSugerido);
    if (porId && llave(porId.nombre) === llave(nombre)) return porId.id;
  }
  return itemDeLista(nombre, materiales)?.id ?? null;
}

function esAceroNombre(nombre: string): boolean {
  return llave(nombre) === 'acero';
}

function esBloquesMaterial(nombre: string, materialId: string | null, listas: ItemLista[]): boolean {
  if (!limpia(nombre)) return false;
  return esDeBloques({ material: nombre, materialId }, materialDeBloques(listas ?? []));
}

/** Otros materiales activos de la lista que pueden segregarse (excluye Acero, Bloques y los 4 base). */
export function otrosMaterialesSegregacion(listas: ItemLista[]): string[] {
  const vistos = new Map<string, string>();
  (listas ?? [])
    .filter((i) => i && i.activo && i.clase === 'material' && limpia(i.nombre))
    .filter((i) => !esAceroNombre(i.nombre) && !esBloquesMaterial(i.nombre, i.id, listas) && !esRubroSegregadoBase(i.nombre))
    .map((i) => limpia(i.nombre))
    .sort(cmpText)
    .forEach((n) => {
      if (!vistos.has(llave(n))) vistos.set(llave(n), n);
    });
  return [...vistos.values()];
}

/** Pastillas rápidas de material para Salidas y Edición de segregación: los 4 rubros base + otros activos. */
export function pastillasMaterialSegregado(listas: ItemLista[]): string[] {
  return [...RUBROS_SEGREGADOS, ...otrosMaterialesSegregacion(listas)];
}

/** Ícono visual para cada rubro segregado. */
export function iconoRubroSegregado(material: string | null | undefined): string {
  const k = llave(material);
  if (k === 'plastico') return '🧴';
  if (k === 'aluminio') return '🥫';
  if (k === 'cobre') return '🟠';
  if (k === 'tela') return '🧵';
  return '♻️';
}

/**
 * Valida la carga diaria en lote de materiales recuperados por segregadores y devuelve
 * un renglón `Partial<Movimiento>` por cada rubro con peso > 0.
 */
export function validarLoteSegregacion(
  f: FormLoteSegregacion,
  fecha: string,
  listas: ItemLista[],
): { errores: string[]; renglones: Partial<Movimiento>[] } {
  const errores: string[] = [];
  if (!fechaValida(fecha)) {
    errores.push('La fecha de la jornada no es válida: elígela arriba en el Parte diario.');
  }
  if (f.unidad !== 'kg' && f.unidad !== 't') {
    errores.push('Elige la unidad de peso: kg o t.');
  }

  const renglones: Partial<Movimiento>[] = [];
  const origen = f.esInicial ? ORIGEN_SALDO_INICIAL_SEGREGACION : ORIGEN_SEGREGACION;
  const observacion = limpia(f.observacion) || null;
  const basesConValor = new Set<string>();

  for (const r of CAMPOS_RUBROS_BASE) {
    const crudo = limpia(f[r.campo]);
    if (!crudo) continue;
    const cifra = cifraDeCampo(crudo, { mayorQueCero: true });
    if (cifra.error) {
      errores.push(`${r.material}: ${cifra.error}`);
      continue;
    }
    if (cifra.valor === null) continue;
    const toneladas = convertirCantidad(cifra.valor, f.unidad, null).t;
    if (toneladas === null || toneladas === 0) {
      errores.push(`${r.material}: ${TEXTO_DA_CERO}`);
      continue;
    }
    basesConValor.add(llave(r.material));
    renglones.push({
      tipo: 'produccion',
      fecha,
      estado: 'confirmado',
      material: r.material,
      materialId: resolverMaterialLista(r.material, null, listas),
      m3: null,
      toneladas,
      cantidad: null,
      unidadIngresada: f.unidad,
      origen,
      observacion,
    });
  }

  const otroMatCrudo = limpia(f.otroMaterial?.texto);
  const otroCantCruda = limpia(f.otroCantidad);
  if (otroMatCrudo || otroCantCruda) {
    if (!otroMatCrudo) {
      errores.push('Elige o escribe el nombre del otro material segregado.');
    } else if (esAceroNombre(otroMatCrudo)) {
      errores.push('El acero se gestiona en su bloque «6 · 🔩 Acero».');
    } else if (esBloquesMaterial(otroMatCrudo, f.otroMaterial?.listaId ?? null, listas)) {
      errores.push('Los bloques se anotan en su bloque «🧱 Bloques».');
    } else if (basesConValor.has(llave(otroMatCrudo))) {
      errores.push(`${rotuloRubroSegregado(otroMatCrudo)} ya tiene peso en su casilla superior: anótalo en un solo lugar.`);
    } else if (!otroCantCruda) {
      errores.push(`Escribe el peso recuperado de ${otroMatCrudo}.`);
    } else {
      const cifra = cifraDeCampo(otroCantCruda, { mayorQueCero: true });
      if (cifra.error) {
        errores.push(`${otroMatCrudo}: ${cifra.error}`);
      } else if (cifra.valor !== null) {
        const toneladas = convertirCantidad(cifra.valor, f.unidad, null).t;
        if (toneladas === null || toneladas === 0) {
          errores.push(`${otroMatCrudo}: ${TEXTO_DA_CERO}`);
        } else {
          const rotulo = rotuloRubroSegregado(otroMatCrudo);
          renglones.push({
            tipo: 'produccion',
            fecha,
            estado: 'confirmado',
            material: rotulo,
            materialId: resolverMaterialLista(rotulo, f.otroMaterial?.listaId ?? null, listas),
            m3: null,
            toneladas,
            cantidad: null,
            unidadIngresada: f.unidad,
            origen,
            observacion,
          });
        }
      }
    }
  }

  if (errores.length === 0 && renglones.length === 0) {
    errores.push('Escribe el peso recuperado de al menos un material (Plástico, Aluminio, Cobre o Tela).');
  }

  return { errores, renglones };
}

export function formEditSegregacionDesde(m: Movimiento): FormEditSegregacion {
  const unidad: UnidadPesoSegregado = m.unidadIngresada === 't' ? 't' : 'kg';
  const cantidad = unidad === 'kg'
    ? (esNumero(m.toneladas) ? String(Math.round((m.toneladas + Number.EPSILON) * 1000)) : '')
    : (esNumero(m.toneladas) ? String(m.toneladas) : '');
  return {
    material: { texto: rotuloRubroSegregado(m.material), listaId: m.materialId ?? null },
    cantidad,
    unidad,
    observacion: m.observacion ?? '',
    esInicial: esSaldoInicialSegregacion(m),
  };
}

export function validarEditSegregacion(
  f: FormEditSegregacion,
  fecha: string,
  listas: ItemLista[],
  editando: Movimiento,
): { errores: string[]; datos: Partial<Movimiento> } {
  const errores: string[] = [];
  const fechaDestino = editando?.fecha || fecha;
  if (!fechaValida(fechaDestino)) {
    errores.push('La fecha de la jornada no es válida.');
  }
  const matCrudo = limpia(f.material?.texto);
  if (!matCrudo) errores.push('Elige el material segregado (Plástico, Aluminio, Cobre, Tela u otro).');
  else if (esAceroNombre(matCrudo)) errores.push('El acero se gestiona en su bloque «6 · 🔩 Acero».');
  else if (esBloquesMaterial(matCrudo, f.material?.listaId ?? null, listas)) errores.push('Los bloques se anotan en su bloque «🧱 Bloques».');

  if (f.unidad !== 'kg' && f.unidad !== 't') errores.push('Elige la unidad: kg o t.');
  const cifra = cifraDeCampo(f.cantidad, { mayorQueCero: true });
  if (cifra.error) errores.push(`Peso: ${cifra.error}`);
  else if (cifra.valor === null) errores.push('Escribe el peso recuperado.');
  const toneladas = convertirCantidad(cifra.valor, f.unidad, null).t;
  if (!cifra.error && cifra.valor !== null && cifra.valor > 0 && (!toneladas || toneladas === 0)) {
    errores.push(TEXTO_DA_CERO);
  }

  const material = matCrudo ? rotuloRubroSegregado(matCrudo) : null;
  return {
    errores,
    datos: {
      id: editando.id,
      tipo: 'produccion',
      fecha: fechaDestino,
      estado: 'confirmado',
      material,
      materialId: material ? resolverMaterialLista(material, f.material?.listaId ?? null, listas) : null,
      m3: null,
      toneladas,
      cantidad: null,
      unidadIngresada: f.unidad,
      origen: f.esInicial ? ORIGEN_SALDO_INICIAL_SEGREGACION : ORIGEN_SEGREGACION,
      observacion: limpia(f.observacion) || null,
    },
  };
}

/** Renglones de entrada/recuperación segregada de una lista de movimientos, en orden de jornada. */
export function recuperacionesDelDia(movs: Movimiento[]): Movimiento[] {
  return (movs ?? []).filter((m) => esRecuperacionSegregada(m)).sort(cmpMovimientoJornada);
}

/**
 * Aviso informativo (no bloquea) cuando en «Salidas de material segregado» se anota un peso
 * mayor al disponible en patio para ese rubro. Si se está editando una salida confirmada del
 * mismo rubro, repone su peso previo para no compararse contra sí misma.
 */
export function avisoDespachoSobreSaldo(
  material: string | null | undefined,
  toneladasSalida: number | null,
  resumen: ResumenSegregacion | null | undefined,
  editando?: Movimiento | null,
): string | null {
  const mat = limpia(material);
  if (!mat || !esNumero(toneladasSalida) || !(toneladasSalida > 0) || !resumen) return null;
  const rotulo = rotuloRubroSegregado(mat);
  const k = llave(rotulo);
  const fila = resumen.rubros.find((r) => llave(r.material) === k);
  let dispKg = fila?.disponibleKg ?? 0;
  if (editando && editando.estado === 'confirmado' && esSalidaSegregada(editando) && llave(rotuloRubroSegregado(editando.material)) === k && esNumero(editando.toneladas)) {
    dispKg += Math.round((editando.toneladas + Number.EPSILON) * 1000);
  }
  const salidaKg = Math.round((toneladasSalida + Number.EPSILON) * 1000);
  if (salidaKg <= dispKg) return null;
  return `⚠️ Disponible en patio para ${rotulo}: ${dispKg.toLocaleString('es-VE')} kg, y esta salida es por ${salidaKg.toLocaleString('es-VE')} kg `
    + '(se guardará igual; si había material previo sin anotar, puedes registrarlo arriba como «Inventario inicial en patio»).';
}

/** Resumen corto para el encabezado plegado del bloque «7 · ♻️ Aluminio y plástico». */
export function resumenEncabezadoSegregacion(delDia: Movimiento[]): { texto: string; alerta: boolean } {
  const recs = recuperacionesDelDia(delDia).filter((m) => m.estado === 'confirmado');
  const sals = (delDia ?? []).filter((m) => esSalidaSegregada(m));
  const kgRec = recs.reduce((s, m) => s + (esNumero(m.toneladas) ? Math.round((m.toneladas + Number.EPSILON) * 1000) : 0), 0);
  const txtRec = recs.length === 0
    ? 'Sin recuperación ese día'
    : `📥 ${kgRec.toLocaleString('es-VE')} kg recuperados (${recs.length.toLocaleString('es-VE')})`;
  const txtSal = sals.length === 0
    ? 'ninguna salida'
    : `📤 ${sals.length.toLocaleString('es-VE')} ${sals.length === 1 ? 'salida' : 'salidas'}`;
  if (recs.length === 0 && sals.length === 0) {
    return { texto: 'Sin recuperación ni salidas ese día', alerta: false };
  }
  return { texto: `${txtRec} · ${txtSal}`, alerta: false };
}
