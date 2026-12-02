// RESPALDO EN .SQL — cómo se escribe cada valor (23-sep-2026).
//
// Pedido del cliente: «ese backup que sea en .SQL, me generó un .json».
//
// Un .json solo se puede leer; un .sql se puede VOLVER A METER en la base, que es
// para lo que sirve un respaldo. Este archivo arma el texto y no habla con nadie:
// sin React ni Supabase, para poder probarlo entero.
// Prueba: scripts/test-backup-sql.mjs
//
// ⚠️ ESCAPAR MAL UNA COMILLA ARRUINA EL RESPALDO ENTERO. Un nombre como
//    «ATLANTA´S CENTRO FERRETERO» o una nota con un apóstrofo cierran la cadena
//    antes de tiempo y, al restaurar, PostgreSQL se pierde a mitad del archivo. Por
//    eso el escapado vive acá, en una función probada, y no repartido por la app.

/** Las tablas `backup_*`, `bkp_*`, `bk_*`, `respaldo_*`, `rls_backup_*` y
 *  `permisos_backup_*` (incluso con `_` delante como `_backup_*` o sufijo fechado
 *  como `*_backup_20261123`) son respaldos manuales viejos dentro de la propia base:
 *  respaldarlas otra vez es respaldar un respaldo. */
export const esTablaDeRespaldoViejo = (t: string): boolean =>
  /^_?(backup|bkp|bk|respaldo|rls_backup|permisos_backup)[_-]|[_-](backup|bkp|respaldo)[_-]\d{6,8}/i.test(String(t ?? ''));

/**
 * `audit_log` queda fuera: son 115 mil filas y 181 MB de BITÁCORA, no de datos del
 * negocio. Meterla haría un archivo que el navegador no puede armar, y sin ella el
 * respaldo sigue teniendo todo lo que hace falta para volver a levantar el sistema.
 *
 * `sesiones_usuario` queda fuera: son sesiones efímeras de conexión/login, no datos
 * del negocio que deban restaurarse.
 */
export const TABLAS_EXCLUIDAS = ['audit_log', 'sesiones_usuario'];

export const seRespalda = (t: string): boolean =>
  !!t && !TABLAS_EXCLUIDAS.includes(t) && !esTablaDeRespaldoViejo(t);

/** Un identificador entre comillas dobles: así un nombre raro no rompe el SQL. */
export const ident = (v: string): string => `"${String(v ?? '').replace(/"/g, '""')}"`;

/**
 * Un valor, escrito como literal de PostgreSQL.
 *
 * ⚠️ Las comillas simples se DUPLICAN (''), que es como las escapa el estándar.
 *    Con `standard_conforming_strings` en on —el de siempre desde PostgreSQL 9— la
 *    barra invertida es un carácter normal y no hay que tocarla.
 */
export function valorSql(v: any): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
  // jsonb / arreglos / objetos: van como texto JSON y se convierten al insertar.
  // El `::jsonb` es lo que hace que una columna jsonb lo acepte sin pelear.
  if (Array.isArray(v) || typeof v === 'object') {
    return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** Las columnas de una tabla, sacadas de sus filas (la primera puede traer nulls). */
export function columnasDe(filas: any[] | null | undefined): string[] {
  const cols: string[] = [];
  const vistas = new Set<string>();
  (filas ?? []).forEach((f) => {
    if (!f || typeof f !== 'object') return;
    Object.keys(f).forEach((k) => { if (!vistas.has(k)) { vistas.add(k); cols.push(k); } });
  });
  return cols;
}

/** Cuántas filas van en cada INSERT. Lotes: un INSERT por fila hace un archivo
 *  enorme, y uno solo con 17 mil filas es una línea que ningún editor abre. */
export const FILAS_POR_INSERT = 200;
/** Tope aproximado de caracteres por cada sentencia INSERT (~500 KB). Evita que
 *  tablas con fotos/documentos incrustados en base64 (ej. `actas_recepcion`, ~3 MB
 *  por fila) junten decenas de MB en un único INSERT imposible de correr al restaurar. */
export const MAX_CARACTERES_POR_INSERT = 512_000;

/** Filas por petición para tablas normales y para tablas con adjuntos/snapshots pesados. */
export const PAGINA_POR_DEFECTO = 1000;
export const TABLAS_PAGINA_CHICA: Record<string, number> = {
  // En producción cada fila de actas_recepcion pesa ~3 MB (fotos/firmas en datos jsonb):
  // pedir 1.000 de golpe corta por statement_timeout (8 s) o en conexiones lentas.
  actas_recepcion: 2,
  informes_archivos: 5,
  staff_pay_item_docs: 5,
  tique_config: 5,
  employee_commitment_acts: 10,
  reportes_personalizados_historial: 20,
  control_closures: 25,
};

export function filasPorPagina(tabla: string): number {
  const clave = String(tabla ?? '').trim();
  const n = Object.prototype.hasOwnProperty.call(TABLAS_PAGINA_CHICA, clave)
    ? TABLAS_PAGINA_CHICA[clave]
    : undefined;
  return typeof n === 'number' && n > 0 ? n : PAGINA_POR_DEFECTO;
}

/** Si una página falla por peso o tiempo, reduce el lote antes de rendirse (1000 → 50 → 5 → 1). */
export function siguienteTamanoPagina(actual: number): number | null {
  if (actual > 50) return 50;
  if (actual > 5) return 5;
  if (actual > 1) return 1;
  return null;
}

/** Distingue un corte por tiempo/peso/red (vale la pena pedir menos filas) de un permiso denegado. */
export function esErrorPorPesoOTiempo(motivo: string): boolean {
  const m = String(motivo ?? '');
  if (/permission denied|42501|42P01|does not exist/i.test(m)) return false;
  return /timeout|tardó más de|canceling statement|fetch|network|aborted|502|503|504|payload|memory|too large|json/i.test(m);
}

/**
 * Lee todas las filas de una tabla por lotes, empezando con `filasPorPagina(tabla)` y
 * reduciendo automáticamente el tamaño del lote si una consulta se corta por tiempo o peso.
 */
export async function paginarTabla<T = Record<string, unknown>>(
  tabla: string,
  leerRango: (desde: number, hasta: number) => Promise<T[]>,
  maxFilas: number = PAGINA_POR_DEFECTO * 1000,
  onProgreso?: (leidas: number) => void,
): Promise<T[]> {
  const out: T[] = [];
  let tamano = filasPorPagina(tabla);
  const topeIntentos = maxFilas + 10;
  for (let intento = 0; intento < topeIntentos; intento++) {
    const desde = out.length;
    if (desde >= maxFilas) {
      throw new Error(`pasó de ${maxFilas} filas: se cortó por seguridad`);
    }
    const pedir = Math.min(tamano, maxFilas - desde);
    try {
      const filas = await leerRango(desde, desde + pedir - 1);
      out.push(...filas);
      if (filas.length > 0) onProgreso?.(out.length);
      if (filas.length < pedir) return out;
    } catch (e: unknown) {
      const motivo = e instanceof Error ? e.message : String(e ?? 'error desconocido');
      const menor = esErrorPorPesoOTiempo(motivo) ? siguienteTamanoPagina(tamano) : null;
      if (menor !== null && menor < tamano) {
        tamano = menor;
        continue;
      }
      throw e;
    }
  }
  throw new Error(`pasó de ${maxFilas} filas: se cortó por seguridad`);
}

/**
 * El bloque SQL de UNA tabla. Vacía, solo deja constancia: que una tabla esté
 * vacía es un dato, y borrarla del archivo haría dudar de si se respaldó o no.
 */
export function insertsDeTabla(tabla: string, filas: any[] | null | undefined): string {
  const rows = (filas ?? []).filter((f) => f && typeof f === 'object');
  if (!rows.length) return `-- ${tabla}: sin filas\n`;
  const cols = columnasDe(rows);
  if (!cols.length) return `-- ${tabla}: sin columnas legibles\n`;
  const lista = cols.map(ident).join(', ');
  const partes: string[] = [`-- ${tabla}: ${rows.length} fila(s)`];
  let loteActual: string[] = [];
  let charsActual = 0;
  const cerrarLote = () => {
    if (!loteActual.length) return;
    // ⭐ `on conflict do nothing`: restaurar dos veces no revienta ni duplica. Un
    //    respaldo que solo sirve sobre una base vacía sirve para la mitad de los
    //    casos en los que de verdad se usa.
    partes.push(`insert into public.${ident(tabla)} (${lista}) values\n${loteActual.join(',\n')}\non conflict do nothing;`);
    loteActual = [];
    charsActual = 0;
  };
  for (let i = 0; i < rows.length; i++) {
    const f = rows[i];
    const tupla = `  (${cols.map((c) => valorSql(f[c])).join(', ')})`;
    if (
      loteActual.length > 0 &&
      (loteActual.length >= FILAS_POR_INSERT || charsActual + tupla.length > MAX_CARACTERES_POR_INSERT)
    ) {
      cerrarLote();
    }
    loteActual.push(tupla);
    charsActual += tupla.length;
  }
  cerrarLote();
  return partes.join('\n') + '\n';
}

export type TablaRespaldada = { tabla: string; filas: number; error?: string };

/** La cabecera del archivo: qué es, de cuándo, y —sobre todo— qué NO trae. */
export function cabeceraSql(resumen: TablaRespaldada[], generadoEn: string): string {
  const okey = resumen.filter((r) => !r.error);
  const malas = resumen.filter((r) => r.error);
  const filas = okey.reduce((a, r) => a + r.filas, 0);
  const l: string[] = [
    '-- ============================================================================',
    '-- RESPALDO · SOS LA GUAIRA · Control de Combustible',
    `-- Generado: ${generadoEn}`,
    `-- Tablas respaldadas: ${okey.length} · Filas: ${filas}`,
    '--',
    '-- CÓMO SE RESTAURA: pegarlo en Supabase → SQL Editor y darle RUN. Cada INSERT',
    '-- lleva «on conflict do nothing», así que correrlo sobre una base que ya tiene',
    '-- datos no duplica ni revienta: solo mete lo que falta.',
    '--',
    '-- ⚠️ QUÉ NO TRAE: solo DATOS. No trae el esquema (tablas, índices, funciones,',
    '--    triggers ni políticas RLS): eso vive en los archivos de supabase/. Tampoco',
    `--    trae la bitácora «audit_log» (son más de 100 mil filas de auditoría, no de`,
    '--    datos del negocio), ni «sesiones_usuario», ni las tablas «backup_*», «bkp_*»',
    '--    y «bk_*», que ya son respaldos viejos guardados dentro de la propia base.',
  ];
  // ⭐ Las tablas que fallaron van ARRIBA y con nombre. Un respaldo incompleto que
  //    parece completo es peor que uno que falla: nadie lo revisa hasta que hace
  //    falta restaurarlo, y para entonces ya no hay a quién preguntarle.
  if (malas.length) {
    l.push('--');
    l.push(`-- ❌❌ ATENCIÓN: ${malas.length} TABLA(S) NO SE PUDIERON RESPALDAR.`);
    l.push('--    ESTE RESPALDO ESTÁ INCOMPLETO. Vuelve a generarlo antes de confiar en él:');
    malas.forEach((r) => l.push(`--      · ${r.tabla} → ${r.error}`));
  }
  l.push('-- ============================================================================');
  l.push('');
  l.push('begin;');
  l.push('');
  return l.join('\n');
}

export const pieSql = (): string => '\ncommit;\n';

/** El nombre del archivo: `respaldo-soslaguaira-2026-09-23-14-05-11.sql`. */
export function nombreArchivoRespaldo(fecha: Date = new Date()): string {
  const s = fecha.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `respaldo-soslaguaira-${s}.sql`;
}
