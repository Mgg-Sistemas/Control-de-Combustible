// EL PAPEL DEL REPORTE DE COMIDAS (18-sep-2026).
//
// Arma el CUERPO del documento; el membrete (logos, fecha de emisión, pie) lo
// pone `pdfDocument` de pdf.ts, igual que el PDF del cobro. El reporte viejo de
// comidas armaba su propio `<style>` suelto y salía sin membrete, distinto a
// todos los demás papeles del sistema; esto lo unifica.
//
// ⚠️ EL ENCABEZADO Y CADA FILA RECORREN LA MISMA LISTA DE COLUMNAS. Un `<th>`
//    sin su `<td>` corre la tabla entera y el papel sale con la cédula debajo de
//    «Almuerzo» sin que nadie lo note hasta que el cliente lo lee. Por eso las
//    tres tablas se arman con `tabla()`, que recibe las columnas una sola vez y
//    pinta cabecera y cuerpo con ellas.
//
// Devuelve texto, no toca red ni pantalla: se prueba entero.
// Prueba: scripts/test-comida-reporte.mjs

import {
  OpcionesComida, columnasEmpresa, columnasPersona, columnasDetalle,
  TITULO_EMPRESA, TITULO_PERSONA, TITULO_DETALLE,
  NUMERICA_EMPRESA, NUMERICA_PERSONA, NUMERICA_DETALLE,
  ColumnaEmpresa, ColumnaPersona, ColumnaDetalle,
} from './comidaReporteOpciones';
import { CuentaDeContacto, FiltroComida, GrupoComida, LineaDetalle, TotalesComida, alcanceEnPalabras } from './comidaReporte';
import { COMIDA_OTROS, nombreDeOpcion } from './comidaPlatos';
import { ResumenHieloAgua } from './comidaHieloAgua';

export const escapar = (v: unknown): string =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const usd = (n: number) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = (iso: string) => {
  const [y, m, d] = String(iso ?? '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : String(iso ?? '');
};

/** Los tiempos de comida que salen como columna, en orden, y cómo se llaman. */
export type CatalogoComidas = { key: string; label: string }[];

type Celda = { txt: string; num?: boolean };

/** Una tabla completa: cabecera y cuerpo salen de la MISMA lista de columnas. */
function tabla(titulos: string[], numericas: boolean[], filas: Celda[][], pie?: Celda[]): string {
  const th = titulos.map((t, i) => `<th class="${numericas[i] ? 'r' : 'l'}">${escapar(t)}</th>`).join('');
  const tr = filas
    .map((f) => `<tr>${f.map((c, i) => `<td class="${c.num ?? numericas[i] ? 'r' : 'l'}">${c.txt}</td>`).join('')}</tr>`)
    .join('');
  const tf = pie
    ? `<tr class="tot">${pie.map((c, i) => `<td class="${c.num ?? numericas[i] ? 'r' : 'l'}">${c.txt}</td>`).join('')}</tr>`
    : '';
  return `<table><thead><tr>${th}</tr></thead><tbody>${tr}${tf}</tbody></table>`;
}

const etiquetaComida = (k: string, cat: CatalogoComidas): string =>
  cat.find((c) => c.key === k)?.label ?? (k === 'sin_comida' ? 'Sin comida marcada' : k);

/** Cuadro por EMPRESA, CARNET GRUPAL o PERSONA: mismas reglas, columnas distintas. */
function cuadroGrupos(
  grupos: GrupoComida[],
  o: OpcionesComida,
  cat: CatalogoComidas,
  quien: 'empresa' | 'persona' | 'grupoQr',
  cedulas?: Map<string, string>,
  encargados?: Map<string, string>,
): string {
  if (!grupos.length) return '';
  // ⚠️ Una comida que NO está en el catálogo (una entrega por carnet sin comida
  //    marcada, o un tipo raro) igual suma en el Total de la fila. Sin su propia
  //    columna, la fila no cuadraba: 3 + 2 + 0 + 0 = 6. Se le abre una columna al
  //    final, con su nombre crudo, para que se vea qué quedó mal marcado.
  const extras = Array.from(new Set(grupos.flatMap((g) => Object.keys(g.porComida))))
    .filter((k) => !cat.some((m) => m.key === k))
    .sort();
  cat = [...cat, ...extras.map((k) => ({ key: k, label: k === 'sin_comida' ? 'Sin comida' : k }))];
  const esTipoEmpresa = quien === 'empresa' || quien === 'grupoQr';
  const cols: (ColumnaEmpresa | ColumnaPersona)[] = esTipoEmpresa ? columnasEmpresa(o) : columnasPersona(o);
  const TIT: Record<string, string> = quien === 'grupoQr'
    ? { ...TITULO_EMPRESA, empresa: 'Carnet grupal' }
    : quien === 'empresa'
      ? TITULO_EMPRESA
      : (TITULO_PERSONA as Record<string, string>);
  const NUM: Record<string, boolean> = esTipoEmpresa ? NUMERICA_EMPRESA : (NUMERICA_PERSONA as Record<string, boolean>);

  // «comidas» es una columna que se ABRE en una por cada tiempo de comida.
  const titulos: string[] = [];
  const numericas: boolean[] = [];
  cols.forEach((c) => {
    if (c === 'comidas') { cat.forEach((m) => { titulos.push(m.label); numericas.push(true); }); return; }
    titulos.push(TIT[c]);
    numericas.push(!!NUM[c]);
  });

  const filas = grupos.map((g, i) => {
    const celdas: Celda[] = [];
    cols.forEach((c) => {
      if (c === 'comidas') { cat.forEach((m) => celdas.push({ txt: String(g.porComida[m.key] || 0) })); return; }
      if (c === 'n') celdas.push({ txt: String(i + 1) });
      else if (c === 'empresa' || c === 'persona') celdas.push({ txt: escapar(g.nombre) });
      else if (c === 'cedula') celdas.push({ txt: escapar(cedulas?.get(g.clave) || '—') });
      else if (c === 'encargado') celdas.push({ txt: escapar(encargados?.get(g.clave) || '—') });
      else if (c === 'total') celdas.push({ txt: `<b>${g.total}</b>` });
      else if (c === 'monto') celdas.push({ txt: usd(g.monto) + (g.sinPrecio > 0 ? ` <span class="warn">(${g.sinPrecio} sin precio)</span>` : '') });
      else if (c === 'dias') celdas.push({ txt: String(g.dias) });
    });
    return celdas;
  });

  // El TOTAL se suma de los grupos que se están pintando: si mañana se filtra
  // distinto, el pie sigue cuadrando con lo que se ve arriba.
  const pie: Celda[] = [];
  cols.forEach((c) => {
    if (c === 'comidas') {
      cat.forEach((m) => pie.push({ txt: `<b>${grupos.reduce((a, g) => a + (g.porComida[m.key] || 0), 0)}</b>` }));
      return;
    }
    if (c === 'n') pie.push({ txt: '' });
    else if (c === 'empresa' || c === 'persona') pie.push({ txt: '<b>TOTAL</b>' });
    else if (c === 'cedula') pie.push({ txt: '' });
    else if (c === 'encargado') pie.push({ txt: '' });
    else if (c === 'total') pie.push({ txt: `<b>${grupos.reduce((a, g) => a + g.total, 0)}</b>` });
    else if (c === 'monto') pie.push({ txt: `<b>${usd(grupos.reduce((a, g) => a + g.monto, 0))}</b>` });
    else if (c === 'dias') pie.push({ txt: '' });
  });

  const titulo = quien === 'empresa'
    ? '🏢 Entregas por empresa'
    : quien === 'grupoQr'
      ? '👥 Entregas por carnet grupal'
      : '👤 Entregas por persona';
  return `<h2>${titulo}</h2>${tabla(titulos, numericas, filas, pie)}`;
}

/** Cómo se nombra en el cuadro un «Otros» al que nunca le escribieron qué fue. */
const OTROS_SIN_NOMBRE = 'Otros (sin nombre)';

/**
 * Cuántas de cada OPCIÓN de «Otros» (HIELO, AGUA, Refresco…), sacado del detalle.
 * Es lo que hace que el cuadro diga «AGUA 12» en vez de «Otros 12»: pedido del
 * cliente (23-sep-2026), «en la factura se debe reflejar como AGUA, Hielo».
 *
 * ⚠️ Devuelve [] —y el cuadro deja la fila «Otros» de siempre— si el detalle no
 *    suma exactamente el total de «Otros». Pasa cuando el papel salió SIN detalle
 *    (`lineas` viene vacío). Un cuadro desglosado que no cuadra con su propio
 *    total es peor que uno menos detallado: el que lo revisa deja de creerle.
 */
function porOpcionDeOtros(lineas: LineaDetalle[], totalOtros: number): { nombre: string; cantidad: number; monto: number; unit: string }[] {
  const m = new Map<string, { cantidad: number; monto: number; units: Set<number> }>();
  let suma = 0;
  for (const l of lineas) {
    if (String(l.comida ?? '').trim().toLowerCase() !== COMIDA_OTROS) continue;
    const n = nombreDeOpcion(l.comida, l.plato) ?? OTROS_SIN_NOMBRE;
    const prev = m.get(n) ?? { cantidad: 0, monto: 0, units: new Set<number>() };
    prev.cantidad += l.cantidad;
    if (l.conPrecio) {
      prev.monto = Math.round((prev.monto + l.monto) * 100) / 100;
      if (l.cantidad > 0) prev.units.add(Math.round((l.monto / l.cantidad) * 100) / 100);
    }
    m.set(n, prev);
    suma += l.cantidad;
  }
  if (!m.size || suma !== totalOtros) return [];
  return Array.from(m, ([nombre, v]) => {
    const arr = Array.from(v.units).sort((a, b) => a - b);
    const unit = arr.length === 1 ? usd(arr[0]) : arr.length > 1 ? `${usd(arr[0])} – ${usd(arr[arr.length - 1])}` : '—';
    return { nombre, cantidad: v.cantidad, monto: v.monto, unit };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function cuadroPorComida(
  t: TotalesComida,
  cat: CatalogoComidas,
  lineas: LineaDetalle[],
  montoPorComida?: Record<string, number>,
  precioUnitPorComida?: Record<string, string>,
  conMonto?: boolean,
): string {
  const opciones = porOpcionDeOtros(lineas, t.porComida[COMIDA_OTROS] || 0);
  const filas: Celda[][] = cat
    .flatMap((m) => (
      // «Otros» no es una comida: es hielo, agua y lo que el cliente haya agregado.
      // Se abre en una fila por opción, que es lo que después se le cobra.
      m.key === COMIDA_OTROS && opciones.length
        ? opciones.map((o) => {
          const row: Celda[] = [{ txt: escapar(o.nombre) }, { txt: String(o.cantidad) }];
          if (conMonto) row.push({ txt: escapar(o.unit) }, { txt: usd(o.monto) });
          return row;
        })
        : [(() => {
          const row: Celda[] = [{ txt: escapar(m.label) }, { txt: String(t.porComida[m.key] || 0) }];
          if (conMonto) row.push({ txt: escapar(precioUnitPorComida?.[m.key] || '—') }, { txt: usd(montoPorComida?.[m.key] || 0) });
          return row;
        })()]
    ))
    .concat(
      // Lo que llegó con una comida que no está en el catálogo no se esconde:
      // se ve, con su nombre crudo, para que se note que algo quedó mal marcado.
      Object.keys(t.porComida)
        .filter((k) => !cat.some((m) => m.key === k))
        .sort()
        .map((k) => {
          const row: Celda[] = [{ txt: escapar(k === 'sin_comida' ? 'Sin comida marcada' : k) }, { txt: String(t.porComida[k]) }];
          if (conMonto) row.push({ txt: escapar(precioUnitPorComida?.[k] || '—') }, { txt: usd(montoPorComida?.[k] || 0) });
          return row;
        }),
    );
  const pie: Celda[] = [{ txt: '<b>TOTAL</b>' }, { txt: `<b>${t.total}</b>` }];
  if (conMonto) pie.push({ txt: '—' }, { txt: `<b>${usd(t.monto)}</b>` });
  const cols = conMonto ? ['Comida', 'Cantidad', 'Precio unit. ($)', 'Valor ($)'] : ['Comida', 'Cantidad'];
  const nums = conMonto ? [false, true, true, true] : [false, true];
  return `<h2>🍽️ Cantidad por comida</h2>${tabla(cols, nums, filas, pie)}`;
}

/**
 * TOPE DEL LISTADO ENTREGA POR ENTREGA.
 *
 * Un mes trae miles de entregas por carnet (una semana ya tuvo 1.259), y un
 * documento de 20 mil filas cuelga la vista previa en el navegador del teléfono.
 * Pasado el tope se cortan las filas del DETALLE —nunca los cuadros ni los
 * totales, que siguen contando todo— y el papel dice cuántas quedaron fuera.
 * Es el mismo criterio del PDF de Auditoría (tope de 1.500, avisado).
 */
export const TOPE_DETALLE = 3000;

function cuadroDetalle(todas: LineaDetalle[], o: OpcionesComida, cat: CatalogoComidas): string {
  if (!todas.length) return '';
  const lineas = todas.slice(0, TOPE_DETALLE);
  const fuera = todas.length - lineas.length;
  const cols = columnasDetalle(o);
  const titulos = cols.map((c) => TITULO_DETALLE[c]);
  const numericas = cols.map((c) => !!NUMERICA_DETALLE[c]);
  const filas = lineas.map((l) => cols.map((c): Celda => {
    if (c === 'fecha') return { txt: escapar(dmy(l.fecha)) };
    if (c === 'hora') return { txt: escapar(l.hora || '—') };
    if (c === 'quienRecibe') return { txt: `${l.via === 'empresa' ? '🏢' : '👤'} ${escapar(l.quienRecibe)}` };
    // Un «Otros» se nombra por su OPCIÓN (HIELO, AGUA…), igual que en la factura:
    // el respaldo de un cobro tiene que decir lo mismo que el cobro.
    if (c === 'comida') return { txt: escapar(nombreDeOpcion(l.comida, l.plato) ?? etiquetaComida(l.comida, cat)) };
    if (c === 'cantidad') return { txt: String(l.cantidad) };
    if (c === 'monto') return { txt: l.conPrecio ? usd(l.monto) : '<span class="warn">sin precio</span>' };
    if (c === 'quien') return { txt: escapar(l.quien || '—') };
    return { txt: escapar(l.nota || '') };
  }));
  const aviso = fuera > 0
    ? `<p class="sub warn">⚠️ Se muestran las primeras ${TOPE_DETALLE} de ${todas.length} entregas: quedaron fuera ${fuera}. Los cuadros y los totales de arriba sí cuentan todas. Para verlas, achica el rango o filtra por empresa, persona o comida.</p>`
    : '';
  return `<h2>🧾 Entrega por entrega (${todas.length})</h2>${aviso}${tabla(titulos, numericas, filas)}`;
}

function cuadroAlcance(f: FiltroComida, o: OpcionesComida, t: TotalesComida, nombres: Parameters<typeof alcanceEnPalabras>[1]): string {
  const lineas = alcanceEnPalabras(f, nombres);
  const extra: string[] = [];
  if (t.sinPrecio > 0 && !o.sinMontos) {
    extra.push(`${t.sinPrecio} comida(s) sin precio ese día: se cuentan, pero NO suman al monto.`);
  }
  if (o.sinMontos) extra.push('Este papel salió SIN montos, a pedido.');
  else extra.push('El valor es cantidad × precio de ese día, el mismo de la tarjeta de cobro. Lo que se COBRA por cuenta (sin el consumo interno) sale en «PDF del cobro».');
  return `<h2>🔎 Alcance de este informe</h2>
    <p class="sub">Lo que se pidió, para que el total se pueda revisar después:</p>
    <ul>${[...lineas, ...extra].map((s) => `<li>${escapar(s)}</li>`).join('')}</ul>`;
}

const CSS = `
  h2{font-size:13px;margin:16px 0 6px;color:#16324F}
  table{border-collapse:collapse;width:100%;font-size:11px;margin-bottom:6px}
  th,td{border:1px solid #ccc;padding:5px 7px}
  th{background:#16324F;color:#fff;text-align:center}
  td.l,th.l{text-align:left} td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}
  tr.tot td{background:#EAF1FB;font-weight:800}
  .warn{color:#B45309}
  ul{margin:4px 0 0 16px;padding:0;font-size:11px} li{margin-bottom:2px}
  .kpis{font-size:12px;margin:2px 0 8px}
  .cc{font-size:12px;border:1px solid #1E3A5F;border-radius:6px;padding:6px 9px;margin:2px 0 8px}
  .cc-aviso{margin-top:4px;color:#8a4b00}
  .kpis b{font-size:14px}
`;

export type DatosReporteComida = {
  filtro: FiltroComida;
  opciones: OpcionesComida;
  comidas: CatalogoComidas;
  gruposEmpresas: GrupoComida[];
  gruposPersonas: GrupoComida[];
  /** Resumen agrupado por carnet grupal (QR grupal), cuando se incluye en el reporte. */
  gruposQr?: GrupoComida[];
  cedulas?: Map<string, string>;
  encargados?: Map<string, string>;
  montoPorComida?: Record<string, number>;
  precioUnitPorComida?: Record<string, string>;
  conMontoPorComida?: boolean;
  lineas: LineaDetalle[];
  totales: TotalesComida;
  nombres?: Parameters<typeof alcanceEnPalabras>[1];
  /** El papel es de UN contacto de cocina: se encabeza con sus datos (ver `cuentaDeContacto`). */
  cuentaContacto?: CuentaDeContacto | null;
  /** Cuadro de control de Hielo y Agua (llegaron vs. despachado). */
  resumenHieloAgua?: ResumenHieloAgua | null;
  conHielo?: boolean;
  conAgua?: boolean;
};

function cuadroHieloAgua(r: ResumenHieloAgua, conHielo: boolean, conAgua: boolean): string {
  if (!conHielo && !conAgua) return '';
  const filas: Celda[][] = [];
  if (conHielo) {
    const h = r.hielo;
    filas.push([
      { txt: '🧊 Bolsas de hielo' },
      { txt: String(h.llegaron) },
      { txt: String(h.despachadoEmpresa) },
      { txt: String(h.despachadoPersona) },
      { txt: `<b>${h.despachado}</b>` },
      { txt: `<b>${h.saldo > 0 ? `+${h.saldo}` : h.saldo}</b>` },
    ]);
  }
  if (conAgua) {
    const a = r.agua;
    filas.push([
      { txt: '💧 Botellones de agua' },
      { txt: String(a.llegaron) },
      { txt: String(a.despachadoEmpresa) },
      { txt: String(a.despachadoPersona) },
      { txt: `<b>${a.despachado}</b>` },
      { txt: `<b>${a.saldo > 0 ? `+${a.saldo}` : a.saldo}</b>` },
    ]);
  }
  return `<h2>🧊 Control de Hielo y 💧 Agua</h2>${tabla(
    ['Concepto', 'Llegaron', 'Empresa', 'Persona', 'Total despachado', 'Saldo'],
    [false, true, true, true, true, true],
    filas,
  )}`;
}

/**
 * El recuadro que abre el papel de UN contacto: quién es, y —si aplica— cuánto de lo
 * que sigue NO lo paga él sino su empresa. Sin ese aviso, un papel que se llama «su
 * cuenta» le cobraría lo que quedó a nombre de la empresa.
 */
function cuadroCuentaContacto(c: CuentaDeContacto): string {
  const deEmpresa = c.aEmpresa.reduce((a, x) => a + x.comidas, 0);
  const aviso = deEmpresa === 0 ? '' : `<div class="cc-aviso">⚠️ De las comidas de este papel, ${c.aEmpresa
    .map((x) => `<b>${x.comidas}</b> se le cobran a <b>${escapar(x.empresa)}</b>`).join(' y ')}${c.independiente
    ? `; las otras <b>${c.independiente}</b> las paga ${escapar(c.nombre)}` : `: ${escapar(c.nombre)} no paga ninguna`}.</div>`;
  return `<div class="cc">📇 Contacto de cocina: <b>${escapar(c.nombre)}</b>${c.cedula ? ` · C.I ${escapar(c.cedula)}` : ''}${c.encargado ? ` · 👤 Encargado: <b>${escapar(c.encargado)}</b>` : ''}${aviso}</div>`;
}

/** El cuerpo del documento. El membrete lo pone `pdfDocument`. */
export function cuerpoReporteComida(d: DatosReporteComida): string {
  const { opciones: o, totales: t } = d;
  const partes: string[] = [];

  if (d.cuentaContacto) {
    partes.push(cuadroCuentaContacto(o.sinEncargado ? { ...d.cuentaContacto, encargado: null } : d.cuentaContacto));
  }

  partes.push(`<div class="kpis">
    Comidas entregadas: <b>${t.total}</b> ·
    Empresas: <b>${t.empresas}</b>${d.gruposQr?.length ? ` · Carnets grupales: <b>${d.gruposQr.length}</b>` : ''} ·
    Personas: <b>${t.personas}</b>${o.sinMontos ? '' : ` · Valor: <b>${usd(t.monto)}</b>`}
  </div>`);

  if (!o.sinComidas) partes.push(cuadroPorComida(t, d.comidas, d.lineas, d.montoPorComida, d.precioUnitPorComida, !!d.conMontoPorComida && !o.sinMontos));
  if (d.resumenHieloAgua && (d.conHielo || d.conAgua)) {
    partes.push(cuadroHieloAgua(d.resumenHieloAgua, !!d.conHielo, !!d.conAgua));
  }
  if (!o.sinEmpresas) partes.push(cuadroGrupos(d.gruposEmpresas, o, d.comidas, 'empresa'));
  if (d.gruposQr?.length) partes.push(cuadroGrupos(d.gruposQr, o, d.comidas, 'grupoQr'));
  if (!o.sinPersonas) partes.push(cuadroGrupos(d.gruposPersonas, o, d.comidas, 'persona', d.cedulas, d.encargados));
  if (!o.sinDetalle) partes.push(cuadroDetalle(d.lineas, o, d.comidas));
  if (!o.sinAlcance) partes.push(cuadroAlcance(d.filtro, o, t, d.nombres ?? {}));

  return partes.filter(Boolean).join('\n');
}

export const CSS_REPORTE_COMIDA = CSS;

/**
 * Título del membrete. El de siempre, salvo que el papel sea de UN contacto.
 *
 * ⚠️ «Cuenta de comidas» SOLO si todo lo del papel lo paga esa persona. Si parte se le
 *    cobró a su empresa, el papel se llama «Comidas de…» y el recuadro de arriba dice
 *    cuánto es de quién: un papel llamado «cuenta» es un papel con el que se cobra.
 */
export function tituloReporteComida(c?: CuentaDeContacto | null): string {
  if (!c) return '🍽️ Control de entregas de comida';
  return c.aEmpresa.length === 0 ? `🍽️ Cuenta de comidas · ${c.nombre}` : `🍽️ Comidas de ${c.nombre}`;
}

/** Subtítulo del membrete: el rango, en criollo. */
export function subtituloReporteComida(f: FiltroComida): string {
  return f.desde === f.hasta ? `Día ${dmy(f.desde)}` : `Del ${dmy(f.desde)} al ${dmy(f.hasta)}`;
}

/** Nombre del archivo, con el sufijo de lo que se ocultó (lo pone quien llama). */
export function nombreArchivoComida(
  f: FiltroComida,
  sufijo: string,
  c?: CuentaDeContacto | null,
  nombreGrupoUnico?: string | null,
): string {
  const rango = f.desde === f.hasta ? dmy(f.desde) : `${dmy(f.desde)} a ${dmy(f.hasta)}`;
  // Con el nombre: las cuentas de dos personas o carnets grupales del mismo rango no se pisan en Descargas.
  const etiqueta = c?.nombre || nombreGrupoUnico || '';
  const quien = etiqueta ? ` ${etiqueta.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim()}` : '';
  return `Comidas${quien} ${rango}${sufijo}`.replace(/\//g, '-');
}
