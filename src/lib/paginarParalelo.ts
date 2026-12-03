// Lectura paginada EN PARALELO, con reintento y con verificación de que llegó todo.
//
// Contexto (03-dic-2026): `selectAllRows` pide 1.000 filas, espera la respuesta y
// pide las siguientes. Con rangos largos de Viajes de camiones son N viajes de
// red uno detrás de otro (la base contesta en ~15 ms; lo que pesa es la espera).
// Aquí se pide la primera página CON el conteo total y el resto a la vez.
//
// REGLAS QUE NO SE NEGOCIAN (el reporte se cobra por viaje):
//  · El resultado es IDÉNTICO al secuencial: mismo orden (las páginas se pegan en
//    orden de página) y sin repetidos.
//  · Nunca devuelve una lectura a medias: si una página falla tras reintentar,
//    LANZA el error (el que llama decide); no entrega las que sí llegaron.
//  · Si lo leído no cuadra con el conteo (filas movidas entre páginas por un
//    cambio en vivo), se vuelve a leer por el camino secuencial de siempre.
//  · Módulo PURO: no importa React ni Supabase, para poder probarlo en Node.

export type PaginaLeida<T> = { rows: T[]; count: number | null };

export type OpcionesParalelo<T> = {
  /** Pide las filas [desde, hasta]. Con `conConteo` debe devolver el total exacto. */
  pedirPagina: (desde: number, hasta: number, conConteo: boolean) => Promise<PaginaLeida<T>>;
  /** Lectura secuencial de siempre: respaldo cuando el conteo no cuadra o no llegó. */
  respaldoSecuencial: () => Promise<T[]>;
  pageSize?: number;
  /** Páginas en vuelo a la vez (por defecto 5: no saturar el teléfono ni la red). */
  concurrencia?: number;
  /** Reintentos por página ante un fallo de red (por defecto 2). */
  reintentos?: number;
  /** Errores que NO se reintentan (una columna que no existe no se arregla esperando). */
  noReintentar?: (e: any) => boolean;
  /** Identidad de la fila para detectar repetidos (normalmente `id`). */
  claveFila?: (r: T) => string | null;
  /** Espera entre reintentos (inyectable para las pruebas). */
  esperar?: (ms: number) => Promise<void>;
};

const dormir = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

async function conReintento<T>(fn: () => Promise<T>, o: OpcionesParalelo<any>): Promise<T> {
  const max = o.reintentos ?? 2;
  const esperar = o.esperar ?? dormir;
  let ultimo: any;
  for (let intento = 0; intento <= max; intento++) {
    try {
      return await fn();
    } catch (e: any) {
      ultimo = e;
      if (o.noReintentar?.(e)) throw e;
      if (intento < max) await esperar(300 * (intento + 1) * (intento + 1));
    }
  }
  throw ultimo;
}

export async function leerTodoEnParalelo<T>(o: OpcionesParalelo<T>): Promise<T[]> {
  const size = o.pageSize ?? 1000;
  const concurrencia = Math.max(1, o.concurrencia ?? 5);

  // 1) Primera página CON conteo.
  const primera = await conReintento(() => o.pedirPagina(0, size - 1, true), o);
  if (primera.rows.length < size) return primera.rows;

  // Sin conteo no se puede repartir el trabajo: camino de siempre.
  const total = primera.count;
  if (total == null || !Number.isFinite(total)) return o.respaldoSecuencial();

  // 2) El resto de las páginas, varias a la vez.
  const paginas = Math.ceil(total / size);
  const lecturas: (T[] | undefined)[] = new Array(Math.max(paginas, 1));
  lecturas[0] = primera.rows;
  let siguiente = 1;
  const trabajador = async () => {
    for (;;) {
      const i = siguiente++;
      if (i >= paginas) return;
      const r = await conReintento(() => o.pedirPagina(i * size, i * size + size - 1, false), o);
      lecturas[i] = r.rows;
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrencia, Math.max(paginas - 1, 0)) }, trabajador));

  // 3) Si la última página vino llena, el conteo quedó corto (entraron filas
  //    mientras se leía): se sigue de a una página hasta una corta, como siempre.
  let ultima = lecturas[paginas - 1] ?? primera.rows;
  let i = paginas;
  while (ultima.length >= size) {
    const r = await conReintento(() => o.pedirPagina(i * size, i * size + size - 1, false), o);
    lecturas[i] = r.rows;
    ultima = r.rows;
    i++;
  }

  // 4) Pegar en orden de página y quitar repetidos.
  const out: T[] = [];
  const vistos = new Set<string>();
  let repetidos = 0;
  for (const pag of lecturas) {
    for (const row of pag ?? []) {
      const k = o.claveFila ? o.claveFila(row) : null;
      if (k != null) {
        if (vistos.has(k)) { repetidos++; continue; }
        vistos.add(k);
      }
      out.push(row);
    }
  }

  // 5) Verificación: si faltan filas respecto del conteo (se corrieron entre
  //    páginas por un cambio en vivo) NO se entrega una lectura corta.
  if (repetidos > 0 || out.length < total) return o.respaldoSecuencial();
  return out;
}
