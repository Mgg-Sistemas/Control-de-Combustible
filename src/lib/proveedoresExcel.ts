// 🏭 PROVEEDORES POR EXCEL (03-dic-2026).
//
// Pedido: «plantilla Excel para descargar la base de datos de proveedores y
// permitir carga masiva/actualización de su información», siguiendo la
// plantilla que envió el cliente (rif, nombre, nombre_comercial, contacto,
// telefono, correo, direccion, condicion_pago, moneda_preferida, notas).
//
// Reglas:
//   · La plantilla vacía NO trae filas de ejemplo en la hoja de carga (los
//     ejemplos van en otra hoja): nadie crea proveedores falsos sin querer.
//   · La base descargada trae una columna `id` al final. Sirve para distinguir
//     proveedores que comparten RIF (hoy hay varios). Sin `id` se busca por RIF
//     y, si hay más de uno con ese RIF, la fila se marca con error.
//   · Nada se guarda hasta confirmar. Si UNA fila queda mal, NO entra ninguna:
//     se corrige el archivo y se vuelve a subir (como dice la plantilla).
//   · En una actualización, dejar una columna opcional vacía NO borra el dato
//     que ya tenía el proveedor; para borrarlo se hace en su ficha.
//
// La lógica es pura (sin pantalla ni base): se prueba en
// scripts/test-proveedores-excel.mjs.

import * as XLSX from 'xlsx-js-style';
import type { Supplier } from '../types/database';

export const COLUMNAS_PROVEEDORES = [
  'rif',
  'nombre',
  'nombre_comercial',
  'contacto',
  'telefono',
  'correo',
  'direccion',
  'condicion_pago',
  'moneda_preferida',
  'notas',
  'id',
] as const;

export type CampoProveedor = (typeof COLUMNAS_PROVEEDORES)[number];

export const CONDICIONES_PAGO = ['CONTADO', 'CREDITO_15', 'CREDITO_30', 'CREDITO_60', 'CONTRA_ENTREGA'] as const;
export type CondicionPago = (typeof CONDICIONES_PAGO)[number];

export const MONEDAS_PREFERIDAS = ['USD', 'VES', 'EUR'] as const;

const ETIQUETA_CONDICION: Record<CondicionPago, string> = {
  CONTADO: 'Contado',
  CREDITO_15: 'Crédito 15 días',
  CREDITO_30: 'Crédito 30 días',
  CREDITO_60: 'Crédito 60 días',
  CONTRA_ENTREGA: 'Contra entrega',
};

export const etiquetaCondicionPago = (c: unknown): string => ETIQUETA_CONDICION[(String(c ?? '').toUpperCase() as CondicionPago)] ?? String(c ?? '');

const sinAcentos = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

const texto = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim();

const textoOpcional = (v: unknown): string | null => texto(v) || null;

/** Encabezado escrito por la persona → campo. Tolera mayúsculas, acentos y guiones. */
export function campoDeEncabezado(h: unknown): CampoProveedor | null {
  const t = sinAcentos(h).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!t) return null;
  if (t === 'id' || t === 'id_no_cambiar' || t === 'id_interno' || t === 'uuid') return 'id';
  if (t === 'rif' || t === 'cedula_rif' || t === 'documento') return 'rif';
  if (t.startsWith('nombre_comercial') || t === 'nombre_fantasia' || t === 'fantasia') return 'nombre_comercial';
  if (t === 'nombre' || t === 'nombre_razon_social' || t === 'razon_social' || t === 'proveedor') return 'nombre';
  if (t === 'contacto' || t === 'persona_contacto' || t === 'persona_de_contacto') return 'contacto';
  if (t === 'telefono' || t === 'telefonos' || t === 'celular') return 'telefono';
  if (t === 'correo' || t === 'email' || t === 'e_mail' || t === 'correo_electronico') return 'correo';
  if (t === 'direccion' || t === 'direccion_fiscal' || t === 'direccion_fisica') return 'direccion';
  if (t.startsWith('condicion')) return 'condicion_pago';
  if (t.startsWith('moneda')) return 'moneda_preferida';
  if (t === 'notas' || t === 'nota' || t === 'observaciones' || t === 'observacion') return 'notas';
  return null;
}

export type FilaCrudaProveedor = { n: number } & Partial<Record<CampoProveedor, unknown>>;

/** Lee la primera hoja que tenga RIF y NOMBRE. El encabezado puede estar hasta la fila 15. */
export function leerExcelProveedores(data: ArrayBuffer): { filas: FilaCrudaProveedor[]; error: string | null } {
  let wb: XLSX.WorkBook;
  try { wb = XLSX.read(data, { type: 'array' }); } catch { return { filas: [], error: 'No se pudo leer el archivo: ¿es un Excel (.xlsx)?' }; }
  for (const nombre of wb.SheetNames) {
    const ws = wb.Sheets[nombre];
    const aoa: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }) as any;
    const iEnc = aoa.slice(0, 15).findIndex((r) => (r ?? []).some((c) => campoDeEncabezado(c) === 'rif') && (r ?? []).some((c) => campoDeEncabezado(c) === 'nombre'));
    if (iEnc < 0) continue;
    const mapa = (aoa[iEnc] ?? []).map(campoDeEncabezado);
    const filas: FilaCrudaProveedor[] = [];
    for (let i = iEnc + 1; i < aoa.length; i++) {
      const r = aoa[i] ?? [];
      if (!r.some((c) => String(c ?? '').trim())) continue; // fila vacía
      if (/^(total|totales)\b/.test(sinAcentos(r[0]))) continue;
      const f: FilaCrudaProveedor = { n: i + 1 };
      mapa.forEach((campo, j) => { if (campo && f[campo] === undefined) f[campo] = r[j]; });
      filas.push(f);
    }
    return { filas, error: filas.length ? null : 'La hoja tiene el encabezado pero ninguna fila con datos.' };
  }
  return { filas: [], error: 'No encontré una hoja con las columnas rif y nombre. Usa la plantilla.' };
}

/** «J-50.129.999-3» y «j501299993» son el mismo RIF para buscar. */
export const normalizarRif = (v: unknown): string => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** CONDICIÓN: vacío = contado; acepta «CRÉDITO 30», «credito_30», «30 días»… */
export function condicionDeCelda(v: unknown): CondicionPago | null {
  const t = sinAcentos(v).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!t) return 'CONTADO';
  if (t.includes('contra')) return 'CONTRA_ENTREGA';
  if (t.includes('contado')) return 'CONTADO';
  const dias = t.match(/(15|30|60)/);
  if (t.includes('credito') || t.includes('credito_')) return dias ? (`CREDITO_${dias[1]}` as CondicionPago) : null;
  if (dias) return `CREDITO_${dias[1]}` as CondicionPago;
  return null;
}

/** MONEDA: vacío = USD; acepta Bs/Bolívares, €, USDT… */
export function monedaDeCelda(v: unknown): string | null {
  const crudo = String(v ?? '').trim();
  if (!crudo) return 'USD';
  if (crudo === '$') return 'USD';
  if (crudo === '€') return 'EUR';
  const t = sinAcentos(crudo).replace(/[^a-z0-9]/g, '');
  if (['usd', 'usdt', 'dolar', 'dolares'].includes(t)) return 'USD';
  if (['ves', 'bs', 'bsd', 'bolivar', 'bolivares'].includes(t)) return 'VES';
  if (['eur', 'euro', 'euros'].includes(t)) return 'EUR';
  if (/^[a-z]{3,4}$/.test(t)) return t.toUpperCase();
  return null;
}

export type ProveedorExistente = {
  id: string;
  name: string;
  rif: string | null;
  nombre_comercial?: string | null;
  contacto?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  condicion_pago?: string | null;
  moneda_preferida?: string | null;
  notas?: string | null;
};

export type EstadoFilaProveedor = 'nuevo' | 'actualiza' | 'error';

export type FilaProveedorValidada = {
  n: number;
  estado: EstadoFilaProveedor;
  errores: string[];
  avisos: string[];
  ver: {
    nombre: string;
    rif: string;
    contacto: string;
    condicion: string;
    moneda: string;
    id: string | null;
  };
  /** Lo que se manda a la base. Solo si la fila no tiene errores. */
  guardar: {
    id?: string;
    rif: string;
    nombre: string;
    nombre_comercial: string | null;
    contacto: string | null;
    telefono: string | null;
    correo: string | null;
    direccion: string | null;
    condicion_pago: CondicionPago;
    moneda_preferida: string;
    notas: string | null;
  } | null;
};

type Resuelta = FilaProveedorValidada & { _destino: string | null; _rifNuevo: string | null };

/** Valida TODAS las filas contra los proveedores que ya existen. Nada se guarda aquí. */
export function validarFilasProveedores(filas: FilaCrudaProveedor[], existentes: ProveedorExistente[]): FilaProveedorValidada[] {
  const porId = new Map((existentes ?? []).map((p) => [p.id.toLowerCase(), p]));
  const porRif = new Map<string, ProveedorExistente[]>();
  for (const p of existentes ?? []) {
    const k = normalizarRif(p.rif);
    if (!k) continue;
    const lista = porRif.get(k) ?? [];
    lista.push(p);
    porRif.set(k, lista);
  }

  const resueltas: Resuelta[] = filas.map((f) => {
    const errores: string[] = [];
    const avisos: string[] = [];

    const nombre = texto(f.nombre).slice(0, 240);
    if (!nombre) errores.push('Falta el nombre o la razón social.');

    const rif = texto(f.rif).toUpperCase().slice(0, 60);
    const rifNorm = normalizarRif(rif);
    const id = texto(f.id).toLowerCase();

    // Vacío no es lo mismo que «CONTADO»/«USD» al corregir: una celda vacía deja
    // lo que el proveedor ya tenía; solo se pone el valor por defecto al crearlo.
    const condicionCruda = texto(f.condicion_pago);
    const condicion = condicionCruda ? condicionDeCelda(condicionCruda) : null;
    if (condicionCruda && !condicion) errores.push(`La condición de pago «${condicionCruda.slice(0, 40)}» no se entiende (CONTADO, CREDITO_15, CREDITO_30, CREDITO_60 o CONTRA_ENTREGA).`);

    const monedaCruda = texto(f.moneda_preferida);
    const moneda = monedaCruda ? monedaDeCelda(monedaCruda) : null;
    if (monedaCruda && !moneda) errores.push(`La moneda «${monedaCruda.slice(0, 20)}» no se entiende (USD, VES, EUR…).`);

    let existente: ProveedorExistente | null = null;
    if (id) {
      if (!UUID_RE.test(id)) errores.push('El id de la columna «id» no es válido. Déjalo como vino al descargar la base.');
      else {
        existente = porId.get(id) ?? null;
        if (!existente) errores.push('El id de esta fila ya no existe en el sistema. Vuelve a descargar la base.');
      }
    } else if (rifNorm) {
      const conEseRif = porRif.get(rifNorm) ?? [];
      if (conEseRif.length > 1) {
        errores.push(`Hay ${conEseRif.length} proveedores con el RIF ${rif}. Descarga la base actualizada y usa la columna «id» para decir cuál es.`);
      } else if (conEseRif.length === 1) {
        existente = conEseRif[0];
      }
    } else {
      errores.push('Falta el RIF. Es lo que decide si el proveedor se crea o se corrige.');
    }

    if (!id && existente && normalizarRif(existente.rif) && rifNorm !== normalizarRif(existente.rif)) {
      avisos.push('Se corrige el RIF de este proveedor.');
    }
    if (id && existente && !rifNorm && normalizarRif(existente.rif)) {
      avisos.push(`Se conserva el RIF ${existente.rif} (la celda vino vacía).`);
    }

    const destino = existente?.id ?? null;
    const nuevo = !existente;
    const nombreComercial = textoOpcional(f.nombre_comercial) ?? (nuevo ? null : existente?.nombre_comercial ?? null);
    const contacto = textoOpcional(f.contacto) ?? (nuevo ? null : existente?.contacto ?? null);
    const telefono = textoOpcional(f.telefono) ?? (nuevo ? null : existente?.phone ?? null);
    const correo = textoOpcional(f.correo) ?? (nuevo ? null : existente?.email ?? null);
    const direccion = textoOpcional(f.direccion) ?? (nuevo ? null : existente?.address ?? null);
    const notas = textoOpcional(f.notas) ?? (nuevo ? null : existente?.notas ?? null);
    const condicionFinal = condicion ?? ((nuevo ? 'CONTADO' : existente?.condicion_pago ?? 'CONTADO') as CondicionPago);
    const monedaFinal = moneda ?? (nuevo ? 'USD' : existente?.moneda_preferida ?? 'USD');
    const rifFinal = rif || (existente?.rif ?? '');

    const ver = {
      nombre,
      rif: rifFinal,
      contacto: contacto ?? '',
      condicion: etiquetaCondicionPago(condicionFinal),
      moneda: monedaFinal,
      id: destino,
    };

    if (errores.length) {
      return { n: f.n, estado: 'error', errores, avisos, ver, guardar: null, _destino: destino, _rifNuevo: destino ? null : rifNorm };
    }

    return {
      n: f.n,
      estado: destino ? 'actualiza' : 'nuevo',
      errores,
      avisos,
      ver,
      guardar: {
        ...(destino ? { id: destino } : {}),
        rif: rifFinal,
        nombre,
        nombre_comercial: nombreComercial,
        contacto,
        telefono,
        correo,
        direccion,
        condicion_pago: condicionFinal,
        moneda_preferida: monedaFinal,
        notas,
      },
      _destino: destino,
      _rifNuevo: destino ? null : rifNorm,
    };
  });

  // Dos filas del archivo que caen en el MISMO proveedor: no se puede saber cuál manda.
  const grupos = new Map<string, number[]>();
  resueltas.forEach((r, i) => {
    const k = r._destino ? `id:${r._destino}` : r._rifNuevo ? `rif:${r._rifNuevo}` : '';
    if (!k) return;
    const lista = grupos.get(k) ?? [];
    lista.push(i);
    grupos.set(k, lista);
  });
  grupos.forEach((idx) => {
    if (idx.length < 2) return;
    const filasTxt = idx.map((i) => resueltas[i].n).join(' y ');
    idx.forEach((i) => {
      const r = resueltas[i];
      r.errores.push(`Las filas ${filasTxt} apuntan al mismo proveedor. Deja una sola.`);
      r.estado = 'error';
      r.guardar = null;
    });
  });

  return resueltas.map(({ _destino, _rifNuevo, ...r }) => r);
}

// ── Descargas ──────────────────────────────────────────────────────────────────

const HEADER_STYLE = {
  fill: { patternType: 'solid', fgColor: { rgb: '16324F' } },
  font: { color: { rgb: 'FFFFFF' }, bold: true, sz: 10 },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: { top: { style: 'thin', color: { rgb: '16324F' } }, bottom: { style: 'thin', color: { rgb: '16324F' } }, left: { style: 'thin', color: { rgb: '16324F' } }, right: { style: 'thin', color: { rgb: '16324F' } } },
} as const;

const ANCHOS = [16, 34, 26, 22, 18, 30, 34, 16, 14, 34, 38];

const ENCABEZADOS = COLUMNAS_PROVEEDORES.map((c) => c);

function hoja(encabezado: readonly string[], filas: (string | number)[][], anchos: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([[...encabezado], ...filas]);
  (ws as any)['!cols'] = anchos.map((wch) => ({ wch }));
  (ws as any)['!rows'] = [{ hpt: 28 }];
  encabezado.forEach((_, c) => { const cell = (ws as any)[XLSX.utils.encode_cell({ r: 0, c })]; if (cell) cell.s = HEADER_STYLE; });
  (ws as any)['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(0, filas.length), c: Math.max(0, encabezado.length - 1) } }) };
  return ws;
}

/** Las filas de la hoja para un proveedor (el `id` va al final). */
export function filaProveedor(p: Supplier): (string | number)[] {
  return [
    p.rif ?? '',
    p.name,
    p.nombre_comercial ?? '',
    p.contacto ?? '',
    p.phone ?? '',
    p.email ?? '',
    p.address ?? '',
    p.condicion_pago ?? 'CONTADO',
    p.moneda_preferida ?? 'USD',
    p.notas ?? '',
    p.id,
  ];
}

export function filasBaseProveedores(proveedores: Supplier[]): (string | number)[][] {
  return [...proveedores].sort((a, b) => a.name.localeCompare(b.name, 'es')).map(filaProveedor);
}

function hojaInstrucciones(): XLSX.WorkSheet {
  const filas = [
    ['Cómo se llena la plantilla de proveedores', '', ''],
    ['Si una fila queda mal, NO entra ninguna: se corrige y se vuelve a subir.', '', ''],
    ['', '', ''],
    ['Columna', '¿Obligatoria?', 'Qué va ahí'],
    ['rif', 'Sí (salvo filas con id de un proveedor sin RIF)', 'Con o sin guiones: J-12345678-9 o J123456789. Es lo que decide si la fila crea al proveedor o lo corrige.'],
    ['nombre', 'Sí', 'La razón social, como aparece en el RIF.'],
    ['nombre_comercial', 'No', 'Con qué nombre se le conoce, si es otro.'],
    ['contacto', 'No', 'Con quién se habla ahí.'],
    ['telefono', 'No', 'Para llamarlo cuando el pedido se atrasa.'],
    ['correo', 'No', 'A dónde se le manda la orden de compra.'],
    ['direccion', 'No', 'Dónde está. Va impresa en la orden de compra.'],
    ['condicion_pago', 'No', 'CONTADO, CREDITO_15, CREDITO_30, CREDITO_60 o CONTRA_ENTREGA. Vacío es CONTADO al crear; al corregir, vacío deja lo que ya tenía.'],
    ['moneda_preferida', 'No', 'USD, VES, EUR… Vacío es USD al crear; al corregir, vacío deja lo que ya tenía.'],
    ['notas', 'No', 'Lo que convenga recordar de él.'],
    ['id', 'No', 'LO PONE EL SISTEMA al descargar la base. No lo cambies. Sirve para distinguir proveedores con el mismo RIF.'],
    ['', '', ''],
    ['Si una fila queda mal', '', ''],
    ['No entra ninguna. Se indica la fila y el motivo; se corrige en la pantalla o en el archivo, y se vuelve a subir.', '', ''],
    ['Al corregir, una columna opcional vacía NO borra el dato que ya tenía el proveedor.', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet(filas);
  (ws as any)['!cols'] = [{ wch: 20 }, { wch: 38 }, { wch: 100 }];
  return ws;
}

function hojaEjemplos(): XLSX.WorkSheet {
  const filas: (string | number)[][] = [
    ['J-12345678-9', 'Ferretería Industrial C.A.', 'Ferreindustrial', 'Luis Marcano', '0286-9515000', 'ventas@ferreindustrial.com', 'Puerto Ordaz, zona industrial', 'CREDITO_30', 'USD', ''],
    ['V-87654321-0', 'José Ramírez', '', '', '0414-1234567', '', '', 'CONTADO', 'VES', ''],
  ];
  return hoja(ENCABEZADOS, filas, ANCHOS);
}

/** El libro completo: la hoja de carga (vacía o con la base) + instrucciones + ejemplos. */
export function libroProveedores(proveedores: Supplier[] | null): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const filas = proveedores ? filasBaseProveedores(proveedores) : [];
  XLSX.utils.book_append_sheet(wb, hoja(ENCABEZADOS, filas, ANCHOS), 'Proveedores');
  XLSX.utils.book_append_sheet(wb, hojaInstrucciones(), 'Instrucciones');
  XLSX.utils.book_append_sheet(wb, hojaEjemplos(), 'Ejemplos');
  return wb;
}

function descargar(wb: XLSX.WorkBook, nombre: string): boolean {
  if (typeof document === 'undefined') return false;
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const d: any = (globalThis as any).document;
  const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a: any = d.createElement('a');
  a.href = url;
  a.download = `${nombre.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120)}.xlsx`;
  d.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

/** 📥 La plantilla vacía. */
export function descargarPlantillaProveedores(): boolean {
  return descargar(libroProveedores(null), 'Plantilla - Proveedores');
}

/** ⬇️ La base actual, en el mismo formato (se puede editar y volver a subir). */
export function descargarBaseProveedores(proveedores: Supplier[], fecha = new Date()): boolean {
  const d = String(fecha.getDate()).padStart(2, '0');
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  return descargar(libroProveedores(proveedores), `Proveedores - ${d}-${m}-${fecha.getFullYear()}`);
}

/** (WEB) Elegir el archivo Excel. */
export function elegirExcelProveedores(): Promise<ArrayBuffer | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(null); return; }
    const d: any = (globalThis as any).document;
    const input: any = d.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel';
    input.style.display = 'none';
    let listo = false;
    const fin = (v: ArrayBuffer | null) => { if (listo) return; listo = true; try { input.remove(); } catch {} resolve(v); };
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) { fin(null); return; }
      const fr: any = new (globalThis as any).FileReader();
      fr.onload = () => fin(fr.result as ArrayBuffer);
      fr.onerror = () => fin(null);
      fr.readAsArrayBuffer(file);
    };
    d.body.appendChild(input);
    input.click();
  });
}
