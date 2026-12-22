// VIAJES DE CAMIONES: bitácora de viajes de los camiones de volteo (filas de
// `machinery` con "Camion Volteo Toronto"/"Chuto con Volqueta"), registrada en
// campo por los LISTEROS. Pantalla dual, igual criterio que otras pantallas del
// sistema (p. ej. `ManguerasScreen`): el NIVEL de permiso del módulo decide qué
// se ve —
//   · escritura (o superior): vista del LISTERO — buscar camión, registrar un
//     viaje (con hora capturada en el teléfono, funciona offline) y ver/editar
//     (solo la HORA, solo dentro de su jornada actual) sus propios viajes de hoy.
//   · full: ADEMÁS (full incluye escritura) el panel de la JEFA/ADMIN — resumen
//     por camión/listero, alerta de camiones sin viaje reciente, lista completa
//     filtrable con edición/borrado, configuración de metas y umbral de alerta,
//     y exportar el reporte del rango filtrado.
// Pedido del cliente 12-ago-2026.
import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Modal, StyleSheet, Image, Linking, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, Card, SectionTitle, EmptyState, Loading, Badge } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import { DateField } from '../components/DateField';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius, AppColors } from '../theme';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { supabase, selectAllRows } from '../lib/supabase';
import { levelMeets } from '../lib/permissions';
import { norm, cmpText } from '../lib/text';
import { caracasParts } from '../lib/jornada';
import { caracasNowShift, caracasBusinessToday, jornadaWindowISO, jornadaDeFecha } from '../lib/caracasDay';
import { indexarAjustesLista, saleEnViajes, type IndiceAjustesLista } from '../lib/viajesListaCamiones';
import { cargarAjustesListaViajes } from '../lib/viajesListaCamionesDb';
import { ListaCamionesViajes } from '../components/ListaCamionesViajes';
import {
  fetchAveriaCat,
  fetchJornadaCat,
  fetchInspByShift,
  makeLiveStatusOf,
  AveriaEntry,
  JornadaEntry,
  InspByShiftEntry,
} from '../lib/machineLiveStatus';
import { pdfDocument, exportPdf } from '../lib/pdf';
import { CubicajeTab, OpcionesReporteBox, useCubicaje, type CamionCubicaje } from '../components/CubicajeTab';
import {
  repartirVolumen, sumaVolumen, volumenDe, redondear, columnasDetalle, columnasResumen, columnasCamiones,
  valoresEnOrden, reporteSinCifras, etiquetaClase, dimsTexto, m3Texto, num as cubNum, MODOS,
  volumenConGuardado, LOGOS_POR_DEFECTO, type LogosReporte,
  RESUMEN_POR_DEFECTO, tarjetasResumen, htmlResumenEjecutivo, CSS_RESUMEN_EJECUTIVO, type OpcionesResumen,
} from '../lib/cubicaje';
import { resumirViajes, camionesQueSalieron, agruparDetalle, resumirFrentesListero, SIN_EMPRESA, SIN_LISTERO, claveCamion, claveUbicacionViaje, claveFrenteViaje, claveResponsableViaje, placaDeCamion, type EjeResumen } from '../lib/viajesResumen';
import {
  SIN_UBICACION_LABEL, nombreLimpio, obraParaGrabar, ordenarUbicaciones, validarNombre, type UbicacionObra,
  avisoCambioCdt, cdtsParaElegir, etiquetaZonaPago, zonaPagoValida,
  PROYECTOS_OPERACION, proyectoOperacionValido, etiquetaProyectoOperacion, resolverProyectoOperacionDeRegistro, motivoOperacionInvalida, sugerirMaterialYSentidoPorOperacion, motivoMaterialInvalido, type ProyectoOperacion,
} from '../lib/ubicacionesObra';
import { ViajesMaterialesBox } from '../components/ViajesMaterialesBox';
import { datosDelCamion, folioDeTique, placaDeTique, empresaDeTique, tieneTique, SIN_DATO as SIN_DATO_TIQUE } from '../lib/tique';
import { pasaFiltros, opcionesDeEje, conCatalogoOpciones, filtrarOpciones, marcadosFueraDelRango, etiquetaRangoViajes, tiqueBuscado, coincideTique, normalizaHora, pasaRangoHoras, textoRangoHoras, agregarDiaEspecifico, type ClavesViaje, type SeleccionFiltros, type EjeFiltro } from '../lib/viajesFiltros';
import { useTable } from '../hooks/useTable';
import { ObrasListeros } from '../components/ObrasListeros';
import { FrentesTrabajo, type CamionParaFrente, type DatosDelDiaFrente } from '../components/FrentesTrabajo';
import { TiqueConfigCard } from '../components/TiqueConfigCard';
import { ReporteTarasBox } from '../components/ReporteTarasBox';
import { ChoferesCamionesBox } from '../components/ChoferesCamionesBox';
import { ResponsablesCamionesBox } from '../components/ResponsablesCamionesBox';
import { listarResponsablesCamiones, listarAsignacionesResponsables } from '../lib/camionResponsablesDb';
import {
  SIN_RESPONSABLE, ETIQUETA_SIN_RESPONSABLE, mapaNombresResponsables,
  nombreResponsableDeViaje, responsableVigentePorCamion, responsableCongeladoParaViaje,
  etiquetaFiltroResponsables, sufijoArchivoResponsables, claveResponsableDeViaje, pasaFiltroResponsables,
  type ResponsableCamion, type AsignacionResponsable,
} from '../lib/camionResponsables';
import { EstadoCamionPermisosBox } from '../components/EstadoCamionPermisosBox';
import { leerPermisoEstado, cambiarEstadoCamion, ESTADO_BASICO_META, type EstadoBasico } from '../lib/estadoCamionListero';
import { PagoViajesResumen } from '../components/PagoViajesResumen';
import { PagoPesoResumen } from '../components/PagoPesoResumen';
import { InformeOperativoCard } from '../components/InformeOperativoCard';
import { ValuacionViajesCard } from '../components/ValuacionViajesCard';
import { HistorialTiqueModal } from '../components/HistorialTiqueModal';
import QrScanner from '../components/QrScanner';
import { resolverCamionDeQr, MENSAJE_QR } from '../lib/viajesQr';
import { CONFIG_POR_DEFECTO, PAPELES, crearFormatoDefecto, resolverFormatoDeViaje, resolverFormatoParaListero, etiquetaVisualFormatoTicket, FORMATO_DEFECTO_ID, type TiqueConfig, type FormatoTique } from '../lib/tiqueConfig';
import { leerConfigTique, registrarFoliosFormatosEnBase, leerCombustibleTarasDia, guardarCombustibleTaraCamion, type CombustibleTaraEntry } from '../lib/tiqueConfigDatos';
import { avisoDeCapacidad, documentoDeTiques, hojasQueSalen, medioDeImpresion, nombreArchivoTiques, type DatosTique, type TiqueParaImprimir } from '../lib/tiqueDocumento';
import { contarEmisionesPendientes, contarEmisionesPorFolio, flushEmisionesPendientes, nuevoUuid, registrarEmisiones, type EmisionNueva } from '../lib/tiqueEmisiones';
import { LOGO_DATA_URI } from '../lib/logoData';
import { GOLDEN_TOUCH_LOGO_DATA_URI } from '../lib/logoGoldenTouchData';
import { RENACE_LOGO_DATA_URI } from '../lib/logoRenaceData';
import { BCV_LOGO_DATA_URI } from '../lib/logoBcvData';
import { Plegable } from '../components/Plegable';
import { turnoDeViaje, desacuerdoDeTurno, turnoLabel, turnoLabelConHorario, leyendaTurnos, TURNO_NOMBRE, TURNO_ICONO, TURNO_HORARIO, turnoDeHora, HORA_INICIO_TURNO, Turno, contarTurnos, resumenTurno, perfilDeTurno, PERFIL_CORTO } from '../lib/viajesTurno';
import { isOnline, onConnectivityChange } from '../lib/offlineQueue';
import {
  CamionViajeRow,
  registrarViaje,
  listMisViajesHoy,
  listTodosLosViajes,
  editarViaje,
  borrarViaje,
  getMetasPorCamion,
  setMetaCamion,
  getAlertaHoras,
  setAlertaHoras,
  resolveChoferActual,
  listListeros,
  listTaras,
  setTaraCamion,
  quitarTaraCamion,
  setExentoRomana,
  subirFotoRomana,
  faltaCorrerSqlDePeso,
  listTiposViaje,
  crearTipoViaje,
  editarTipoViaje,
  setActivoTipoViaje,
  listFrentes,
  crearFrente,
  setActivoFrente,
  listAsignacionesFrente,
  listAsignacionesFrenteConMaquinariaRango,
  listAsignacionesFrenteConMaquinariaRangoSeguro,
  asignarFrente,
  quitarAsignacionFrente,
  listMaterialesViaje,
  cambiarMiCdtListero,
  sentidoViajeValido,
  etiquetaSentidoViaje,
  contarViajesRango,
  type SentidoViaje,
  type MaterialViaje,
  type ListeroConRol,
  type TaraCamion,
  type TipoViaje,
  type FrenteTrabajo,
  type AsignacionFrente,
} from '../lib/camionViajes';
import { asignarModoPago } from '../lib/pagoViajesDb';
import { resolverFrenteParaViaje, preseleccionarFrenteListero } from '../lib/frentesAuto';
import {
  pesoTecleadoAKg, kgTexto, kgTextoOpcional, tonTexto, tonTextoOpcional, netoDe, motivoPesoInvalido,
  avisoPesoSospechoso, pesosParaTique, UNIDADES_PESO, type UnidadPeso,
} from '../lib/viajesPeso';
import { unidadTarifa, tarifaTexto, unidadTexto, type UnidadTarifaViaje } from '../lib/tarifaViajeUnidad';
import { capturarFotoLocal, elegirFotoLocal } from '../lib/photo';
import { leerNumero } from '../lib/numeros';
import { esRolListero } from '../lib/rolListero';
import {
  normalizarHora,
  isoDeJornadaHora,
  mismoMinuto,
  horariosDeCarga,
  jornadasDeCarga,
  turnosDeCarga,
  turnoParaGuardar,
  avisosDeCambio,
  validarCargaManual,
  notaCargaManual,
  esCargaManual,
  claveViajeEstable,
  horariosOcupados,
  tandaEnElSiguienteHueco,
  fueraDeJornada,
  rastroDeEdicion,
  MAX_CARGA,
  SEPARACION_MIN,
} from '../lib/viajesEdicion';
import { desfaseMinutos, avisoDesfase } from '../lib/relojDesfase';
import { logAudit } from '../lib/audit';
import { QueuedViaje, QuarantinedViaje, subscribeViajesQueue, subscribeViajesQuarantine, enqueueViaje, flushViajesQueue, retryQuarantinedViajes, nuevoClientActionId, falloDeGuardadoLocal } from '../lib/viajesOfflineQueue';
import { accionTrasFalloConSenal, motivoLegible } from '../lib/colaOfflinePolicy';

/**
 * LOS CUATRO LOGOS QUE PUEDE LLEVAR EL TICKET, ya incrustados como data URI.
 *
 * ⚠️ TIENEN QUE IR INCRUSTADOS, NO POR URL. El documento se imprime dentro de un
 *    iframe sin red propia, y en la ticketera del CDT puede no haber internet;
 *    una imagen por URL saldría como un hueco justo en el encabezado del papel
 *    oficial. Ninguno agranda el paquete: los cuatro ya venían con los reportes
 *    de esta misma pantalla.
 */
const LOGOS_DEL_TIQUE = {
  sos: LOGO_DATA_URI,
  goldenTouch: GOLDEN_TOUCH_LOGO_DATA_URI,
  renace: RENACE_LOGO_DATA_URI,
  bcv: BCV_LOGO_DATA_URI,
};

/** Cuántos tickets como máximo se le piden a la base de una sentada para saber
 *  cuáles ya se entregaron. Por encima de esto la lista es de un mes entero y
 *  la consulta no vale lo que cuesta: la marca se resuelve igual al imprimir,
 *  que es el momento en que de verdad importa. Ver `emisionesPorFolio`. */
const TOPE_FOLIOS_A_CONSULTAR = 600;

// ── Fecha/hora en Caracas (mismas utilidades locales que otras pantallas de
//    reportes, p. ej. AuditScreen/CoordinadorOperadoresScreen) ──────────────
const CARACAS_TZ = 'America/Caracas';
function fmtHora(iso: string): string {
  return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso));
}
function fmtFecha(iso: string): string {
  return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}
function dmy(iso: string): string {
  const [y, m, d] = (iso || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}
function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const nd = new Date(Date.UTC(y, m - 1, d + n));
  const p = (x: number) => `${x}`.padStart(2, '0');
  return `${nd.getUTCFullYear()}-${p(nd.getUTCMonth() + 1)}-${p(nd.getUTCDate())}`;
}
function weekStartISO(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=domingo..6=sábado
  return addDaysISO(iso, dow === 0 ? -6 : -(dow - 1));
}
const pad2 = (n: number) => `${n}`.padStart(2, '0');

/** Ventana [inicio,fin) de la jornada ACTUAL (día 07:00–19:00 · noche 19:00–07:00
 *  del día siguiente), mismo criterio 7am/7pm ya usado en toda la app (ver
 *  `caracasNowShift`/`caracasBusinessToday` en `src/lib/caracasDay.ts` y
 *  `horarioNominal` en `src/lib/jornada.ts`) — para decidir si un viaje del
 *  listero todavía se puede corregir ("editar hora") o ya quedó en el pasado. */
function currentJornadaWindow(): { startMs: number; endMs: number } {
  const bDay = caracasBusinessToday();
  const shift = caracasNowShift();
  if (shift === 'day') {
    return { startMs: new Date(`${bDay}T07:00:00-04:00`).getTime(), endMs: new Date(`${bDay}T19:00:00-04:00`).getTime() };
  }
  const nextDay = addDaysISO(bDay, 1);
  return { startMs: new Date(`${bDay}T19:00:00-04:00`).getTime(), endMs: new Date(`${nextDay}T07:00:00-04:00`).getTime() };
}

/**
 * La ventana de LA JORNADA EN CURSO: 7am a 7am, el DÍA DE TRABAJO completo.
 *
 * ⚠️ NO ES LO MISMO QUE `currentJornadaWindow`, aunque el nombre de aquélla lo
 *    sugiera. Ésa devuelve el TURNO de 12 horas (día o noche) y sirve para
 *    decidir hasta cuándo el listero puede corregir lo suyo — eso se queda como
 *    está, es de siempre.
 *
 * ⭐ ACÁ HACE FALTA LA JORNADA ENTERA, y la diferencia se ve en el caso más
 *    común de todos: la jefa cuadrando el día a las 8 de la noche y corrigiendo
 *    un viaje de las 10 de la mañana DEL MISMO DÍA DE TRABAJO. Con la ventana de
 *    turno, ese viaje cae "fuera" y se escribía una fila en Auditoría que decía
 *    «corrigió un viaje de OTRO DÍA». Falso, y encima rutinario: exactamente el
 *    ruido que el cliente pidió evitar («que no se dañe ni abuse el módulo de
 *    auditoría»). Y el manual promete lo contrario, que las correcciones
 *    normales del día no generan ese registro.
 *
 *    Además es la regla de la casa: la jornada es el día de trabajo, no el
 *    calendario ni el turno.
 */
function ventanaJornadaEnCurso(): { startMs: number; endMs: number } {
  const { desdeISO, hastaExclusivoISO } = jornadaWindowISO(caracasBusinessToday());
  return { startMs: new Date(desdeISO).getTime(), endMs: new Date(hastaExclusivoISO).getTime() };
}

/**
 * LA HORA DEL SERVIDOR, PARA PODER CONTRASTAR LA DEL TELÉFONO (02-sep-2026).
 *
 * ⚠️ NO SE USA PARA SELLAR NADA. El viaje se sigue sellando con `new Date()`,
 *    la hora del teléfono, porque el registro sin conexión es la razón de ser de
 *    este módulo y sin internet el único reloj que existe es ese. Esto sirve
 *    únicamente para AVISAR cuando el teléfono está corrido — ver `relojDesfase`.
 *
 * Sale de la cabecera `Date` de la respuesta, que todo servidor HTTP manda de
 * todas formas: no hace falta una tabla nueva, ni una función en la base, ni
 * traer una sola fila (el HEAD no descarga cuerpo).
 *
 * ⚠️⚠️ VA CONTRA UNA TABLA, **NO** CONTRA LA RAÍZ DE PostgREST, y esa diferencia
 *      es la que hace que esto funcione o no en la web. Verificado contra el
 *      servidor real el 02-sep-2026:
 *
 *        · `HEAD /rest/v1/`                  → 401 y SIN `Access-Control-Expose-Headers`
 *        · `HEAD /rest/v1/camion_viajes?…`   → 200 y expone `Date` entre otras
 *
 *      `Date` no es una cabecera «CORS-segura», así que el navegador solo la deja
 *      leer si el servidor la nombra en `Access-Control-Expose-Headers`. Contra
 *      la raíz, `res.headers.get('date')` devuelve `null` EN EL NAVEGADOR aunque
 *      la cabecera viaje por el cable — y como acá «no poder medir» no dice nada
 *      a propósito, el aviso no salía NUNCA en soslaguaira.com, ni con el reloj
 *      tres horas corrido. En la app nativa sí funcionaba (no hay CORS), que es
 *      lo que hacía el fallo tan fácil de no ver.
 *
 * `limit=0` no trae ni una fila: solo interesa la cabecera.
 *
 * Es UN chequeo al abrir la pantalla, no un latido: con tope de tiempo para que
 * el wifi del patio (señal sin internet) no deje nada colgado, y devolviendo
 * `null` ante cualquier tropiezo — no poder medir NO es lo mismo que estar mal,
 * y de eso se encarga `avisoDesfase`, que ante `null` no dice nada.
 */
async function horaDelServidor(): Promise<string | null> {
  const base = String(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  const apikey = String(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '');
  if (!base || !apikey) return null;
  try {
    const res = await Promise.race([
      fetch(`${base}/rest/v1/camion_viajes?select=id&limit=0`, { method: 'HEAD', headers: { apikey } }),
      new Promise<null>((r) => setTimeout(() => r(null), 4000)),
    ]);
    return res ? res.headers.get('date') : null;
  } catch {
    return null;
  }
}

// ── Camión (fila de `machinery`, filtrada a volteos/volquetas) ─────────────
type TruckRow = {
  id: string;
  code: string;
  plate: string | null;
  serial: string | null;
  clasificacion: string | null;
  marca: string | null;
  modelo: string | null;
  companyId: string | null;
  companyName: string;
  operational: boolean;
  enEspera: boolean;
};

// Mismos 5 estados EXCLUYENTES que el selector de "máquina suelta" de
// UsersScreen (ver `EstadoConteo`/`ESTADO_CONTEO_META` ahí) — se reproducen acá
// tal cual para dar la MISMA experiencia visual en el buscador de camión.
type EstadoConteo = 'operativa' | 'averiada' | 'parada' | 'retirada' | 'espera';
const ESTADO_CONTEO_ORDER: EstadoConteo[] = ['operativa', 'averiada', 'parada', 'retirada', 'espera'];
// Estados "adversos": disparan el aviso no bloqueante al registrar un viaje Y
// se EXCLUYEN de la alerta de "camión sin viaje" (legítimamente no viajan).
// 'espera' entró el 18-ago-2026: una máquina EN ESPERA DE INSTRUCCIONES está
// congelada por completo (no se le inicia jornada ni se le surte), así que
// legítimamente no viaja — reclamarle "sin viaje reciente" a la jefa era ruido.
//
// ⚠️ HOY ESTA LISTA SOLO SIRVE PARA ESA ALERTA. El 31-ago-2026 se quitó su uso
//    en el REGISTRO: ni esconde el camión del buscador ni pide confirmación
//    antes de guardar (el cliente pidió que el estado no frene al listero). La
//    única exclusión que quedó en el buscador es la de las RETIRADAS, y se hace
//    aparte — ver la nota larga de `trucksSeleccionables`.
const ESTADO_ADVERSO: EstadoConteo[] = ['averiada', 'parada', 'retirada', 'espera'];

/**
 * ⭐ «⚠️ CAMIONES SIN VIAJE RECIENTE» ESTÁ OCULTO, NO ELIMINADO (19-sep-2026).
 *
 * El cliente pidió OCULTAR el apartado. Todo su código sigue acá, intacto: el
 * apartado, su umbral de horas en Configuración, su cálculo y su consulta. Con el
 * interruptor en `false` no se pinta NI consulta la base (la consulta traía 7 días
 * de viajes cada vez que alguien registraba uno: escondida no tiene por qué correr).
 *
 * Para volver a mostrarlo: poner `true`. No hay que tocar nada más.
 */
const MOSTRAR_SIN_VIAJE_RECIENTE = false;

type Preset = 'hoy' | 'semana' | 'mes' | 'rango' | 'dias';

// `queued` = guardado en el teléfono, esperando señal (normal, ámbar).
// `stuck`  = APARTADO: no pudo subirse por un error que no se resuelve solo
//            (camión borrado, dato inválido). Rojo + motivo — necesita que
//            alguien actúe, ver `src/lib/colaOfflinePolicy.ts`.
type DisplayViaje = CamionViajeRow & { queued?: boolean; stuck?: boolean; stuckError?: string };

/** Id CENTINELA del camión que el listero anota a mano por no estar en el
 *  catálogo. No es un uuid ni existe en `machinery`: solo sirve para que el
 *  flujo de la pantalla sea el mismo. Al guardar se manda `machinery_id = null`. */
const FUERA_CATALOGO_ID = '__fuera_catalogo__';

/**
 * QUÉ CAMIÓN ES, PARA LA CLAVE DE IDEMPOTENCIA (02-sep-2026).
 *
 * ⚠️ NO se manda el `code` pelado, y es a propósito: en esta flota casi todos
 *    los camiones se llaman IGUAL («Camion Volteo Toronto» repetido en casi
 *    toda la flota) — es el motivo de que media pantalla arrastre la placa a
 *    todos lados para poder distinguirlos. Con el código solo, dos camiones
 *    DISTINTOS del mismo listero en el mismo minuto darían LA MISMA clave y la
 *    base rechazaría el segundo como si fuera un doble toque: un viaje real
 *    perdido en silencio, que es peor que el duplicado que se está evitando. Y
 *    en la carga a mano sería aún más visible: cargarle la misma tanda a dos
 *    camiones con el mismo código rebotaría entera la segunda.
 *
 *    Con la ficha del camión delante, cada camión tiene su propia clave y la
 *    idempotencia sigue funcionando igual: el mismo camión, el mismo listero y
 *    el mismo minuto vuelven a dar exactamente la misma.
 *
 * Los camiones de fuera de catálogo no tienen ficha: ahí manda el texto que
 * escribió el listero, que es todo lo que hay para identificarlos.
 */
const identidadParaClave = (t: TruckRow): string =>
  t.id === FUERA_CATALOGO_ID ? t.code : `${t.id} ${t.code}`;

/**
 * Lo que devuelve la consulta del chofer cuando SE VENCIÓ EL TIEMPO.
 *
 * ⚠️ Hace falta un valor aparte porque `null` YA significa algo: «este camión no
 *    tiene chofer asignado en este turno». Confundir las dos cosas es justo el
 *    bug — el viaje se guardaba con el chofer vacío y ese dato queda congelado
 *    en la fila para siempre, indistinguible de un camión sin chofer de verdad.
 */
const CHOFER_SIN_RESPUESTA = '__chofer_sin_respuesta__';

/**
 * Cuánto se espera por la consulta del chofer antes de seguir sin ella.
 *
 * ⚠️ NO SE ALARGA. Existe para que la pantalla no se congele con el wifi del
 *    patio —señal sin internet, portal cautivo— donde el `fetch` de Supabase se
 *    queda colgado sin timeout propio. Esperar más no consigue el chofer: solo
 *    aumenta la ventana en la que el listero se cansa, cierra la app y pierde el
 *    viaje entero.
 */
const TOPE_CHOFER_MS = 4000;

/**
 * La marca que queda en el viaje cuando NO SE PUDO AVERIGUAR el chofer.
 *
 * Va en `note` —la misma columna que usa «Cargado a mano»— porque es lo único
 * que viaja con la fila hasta el reporte de la jefa. Sin esto, un viaje sin
 * chofer por un problema de red se ve idéntico a uno de un camión que de verdad
 * no tiene chofer asignado, y nadie sabe a cuál hay que ir a preguntarle.
 */
const MARCA_CHOFER_SIN_CONFIRMAR = 'Chofer sin confirmar';
const esChoferSinConfirmar = (note: string | null | undefined): boolean =>
  String(note ?? '').startsWith(MARCA_CHOFER_SIN_CONFIRMAR);

export default function ViajesCamionesScreen() {
  const { colors } = useTheme();
  const { session, fullName, moduleLevel, appRole } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const uid = session?.user?.id ?? '';
  const listeroName = fullName || 'Usuario';

  const level = moduleLevel('viajes_camiones');

  const ESTADO_CONTEO_META: Record<EstadoConteo, { label: string; icon: string; color: string }> = {
    operativa: { label: 'Operativa', icon: '✅', color: colors.success },
    averiada: { label: 'Averiada', icon: '🔴', color: colors.danger },
    parada: { label: 'Parada', icon: '🟡', color: colors.warning },
    retirada: { label: 'Retirada', icon: '⬛', color: colors.muted },
    espera: { label: 'Esperando instrucciones', icon: '⏳', color: colors.warning },
  };

  const canRead = levelMeets(level, 'lectura');
  const canWrite = levelMeets(level, 'escritura');
  const canFull = levelMeets(level, 'full');
  const esSoloLectura = canRead && !canWrite;
  const canVerPanel = canFull || esSoloLectura;
  // ¿El usuario ES un listero (rol cuyo único módulo es viajes)? Los listeros
  // tienen escritura, pero a su teléfono no se le cargan listas de administración.
  const soyListero = esRolListero(appRole?.modules);

  // ── Camiones + estatus EN VIVO (compartido por el buscador del listero y el
  //    panel de la jefa: alerta y resumen). Mismas queries que Catálogo, ver
  //    src/lib/machineLiveStatus.ts — no se reimplementa la clasificación. ──
  const [trucksLoading, setTrucksLoading] = useState(true);
  const [allTrucks, setAllTrucks] = useState<TruckRow[]>([]);
  // Catálogo COMPLETO (todas las máquinas activas), no solo las que el código
  // delata como camión. Sirve para que el listero pueda encontrar un camión que
  // SÍ existe en el catálogo pero no entró a su lista. Ver `loadTrucks`.
  const [catalogoTrucks, setCatalogoTrucks] = useState<TruckRow[]>([]);
  // Máquinas del catálogo que el listero SUMÓ A SU LISTA desde el buscador.
  // Solo viven en esta pantalla: no se escribe nada en `machinery`.
  const [extraTruckIds, setExtraTruckIds] = useState<Set<string>>(new Set());
  // Máquinas que el ADMIN puso o quitó de la lista a mano (17-sep-2026). Manda sobre la
  // regla del código. Ver src/lib/viajesListaCamiones.ts. El ref guarda los últimos que
  // se pudieron leer: si una lectura falla, la lista no vuelve de golpe a lo automático.
  const [ajustesLista, setAjustesLista] = useState<IndiceAjustesLista>(new Map());
  const [faltaSqlLista, setFaltaSqlLista] = useState(false);
  const ajustesListaRef = useRef<IndiceAjustesLista>(new Map());
  // 🧑‍🔧 Responsables propios del módulo (23-nov-2026). Si falta el SQL, se
  // avisa en la caja de Configuración y el resto de Viajes sigue igual.
  const [responsablesCamiones, setResponsablesCamiones] = useState<Record<string, string>>({});
  const [faltaSqlResponsables, setFaltaSqlResponsables] = useState(false);
  // Se guarda el catálogo completo para CONGELAR en cada viaje (no solo el mapa de hoy).
  const [catalogoResponsables, setCatalogoResponsables] = useState<ResponsableCamion[]>([]);
  const [asignacionesResponsables, setAsignacionesResponsables] = useState<AsignacionResponsable[]>([]);
  // Nombres para rotular los chips del filtro. La cubeta «Sin responsable» siempre
  // está incluida: viajes viejos y camiones sin asignación no son un dato perdido.
  const nombresResponsables = useMemo(
    () => mapaNombresResponsables(catalogoResponsables),
    [catalogoResponsables]
  );
  // VIGENTE por camión, en el MISMO espacio de claves del filtro. Lo usan las
  // vistas por camión (lista, metas, taras); los viajes siguen usando el congelado.
  const responsableVigenteClavePorCamion = useMemo(() => {
    const out: Record<string, string> = {};
    Object.entries(responsableVigentePorCamion(asignacionesResponsables)).forEach(([camionId, responsableId]) => {
      out[camionId] = claveResponsableDeViaje({ responsable_id: responsableId });
    });
    return out;
  }, [asignacionesResponsables]);
  const [averiaCat, setAveriaCat] = useState<Record<string, AveriaEntry>>({});
  const [jornadaCat, setJornadaCat] = useState<Record<string, JornadaEntry>>({});
  const [inspByShift, setInspByShift] = useState<Record<string, InspByShiftEntry>>({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const estadoOf = useMemo(
    () => makeLiveStatusOf({ jornadaCat, averiaCat, inspByShift, retiredIds: new Set(), nowTick }),
    [jornadaCat, averiaCat, inspByShift, nowTick]
  );
  const truckEstadoConteo = (t: TruckRow): EstadoConteo => {
    if (!t.operational) return 'retirada';
    if (t.enEspera) return 'espera';
    const live = estadoOf(t.id).estado;
    if (live === 'averiada') return 'averiada';
    if (live === 'parada') return 'parada';
    return 'operativa';
  };

  const loadTrucks = async () => {
    // ⭐ SOLO se pone en "cargando" cuando NO hay nada que enseñar — la MISMA
    //    regla que `loadMisViajes` unas líneas más abajo, y por la misma razón.
    //
    //    El realtime de `camion_viajes` lo dispara el INSERT de CUALQUIER listero
    //    de la flota. En hora pico, con cuatro listeros registrando, esto corría
    //    cada pocos segundos y desmontaba el buscador ENTERO: las filas de
    //    camiones y el botón de "fuera de catálogo" viven dentro de esa rama del
    //    render. El listero tocaba un camión, la lista se iba a mitad del toque,
    //    y no pasaba nada. Sin error, sin viaje, y él creyendo que lo registró.
    //    Es la explicación más probable de los viajes que "faltan".
    setTrucksLoading((prev) => prev || allTrucks.length === 0);
    // ⚠️ `selectAllRows` y no un `.select()` pelado: PostgREST corta la
    //    respuesta en su tope de filas y lo hace SIN AVISAR — no llega un error,
    //    llega una página. Un catálogo que pase ese tope dejaría camiones reales
    //    fuera de la lista del listero y fuera de la alerta de «camión sin
    //    viajes», que es justo lo contrario de lo que la alerta promete. El
    //    resto de las pantallas que leen `machinery` ya lo hacen así
    //    (ReportsScreen, InspectionsSummary, HistoricoJornadas…). El orden por
    //    código se hace acá abajo con `cmpText`, porque `selectAllRows` pagina
    //    por id y no admite un `.order()` propio.
    const [cat, aCat, jCat, iShift, ajLista, respResp, respAsig] = await Promise.all([
      selectAllRows('machinery', 'id, code, plate, serial, clasificacion, marca, modelo, company_id, operational, en_espera, company:company_id(name)', (q: any) => q.eq('active', true))
        .then((rows: any[]) => ({ rows, error: null as string | null }))
        .catch((e: any) => ({ rows: [] as any[], error: String(e?.message ?? e) })),
      fetchAveriaCat(),
      fetchJornadaCat(),
      fetchInspByShift(),
      cargarAjustesListaViajes(),
      listarResponsablesCamiones(),
      listarAsignacionesResponsables(),
    ]);
    // 🧑‍🔧 El mapa es solo para PINTAR "Le trabaja a". Los reportes usan el
    // responsable CONGELADO en cada viaje, nunca este mapa (que es el de hoy).
    setFaltaSqlResponsables(respResp.missing || respAsig.missing);
    setCatalogoResponsables(respResp.missing ? [] : respResp.rows);
    setAsignacionesResponsables(respAsig.missing ? [] : respAsig.rows);
    if (!respResp.missing && !respAsig.missing) {
      const nombresResp = mapaNombresResponsables(respResp.rows);
      const vigentesResp = responsableVigentePorCamion(respAsig.rows);
      const mapa: Record<string, string> = {};
      Object.entries(vigentesResp).forEach(([camionId, responsableId]) => {
        mapa[camionId] = nombresResp[responsableId] ?? 'Sin responsable';
      });
      setResponsablesCamiones(mapa);
    }
    if (!ajLista.error) {
      ajustesListaRef.current = indexarAjustesLista(ajLista.filas);
      setAjustesLista(ajustesListaRef.current);
      setFaltaSqlLista(ajLista.falta);
    }
    const ajustes = ajustesListaRef.current;
    const data = cat.rows;
    const error = cat.error ? { message: cat.error } : null;
    setTrucksLoading(false);
    if (error) { toast.error(error.message); return; }
    setAveriaCat(aCat);
    setJornadaCat(jCat);
    setInspByShift(iShift);
    // ⭐ SE GUARDA EL CATÁLOGO COMPLETO, no solo lo que parece camión.
    //
    // La lista del listero se arma con `isVolteoVolqueta(code)`, o sea mirando si
    // el CÓDIGO dice "volteo", "volqueta" o "toronto". Eso deja fuera a cualquier
    // camión real cuyo código no tenga esas palabras, y el listero no tiene manera
    // de encontrarlo aunque esté cargado en el catálogo. Es la causa del pedido
    // del cliente (21-ago-2026): «si una de las máquinas que registra no la tiene
    // en la lista pero SÍ existe en el catálogo, que se agregue a la lista».
    //
    // Se conserva el catálogo entero para poder ofrecérselo en el buscador; la
    // lista de siempre NO cambia (ver `trucksSeleccionables` y `pickExtras`).
    const catalogo = ((data ?? []) as any[]).map((m) => ({
      id: m.id as string,
      code: m.code ?? '—',
      plate: m.plate ?? null,
      serial: m.serial ?? null,
      clasificacion: m.clasificacion ?? null,
      marca: m.marca ?? null,
      modelo: m.modelo ?? null,
      companyId: m.company_id ?? null,
      companyName: m.company?.name ?? 'Sin empresa',
      operational: m.operational !== false,
      enEspera: !!m.en_espera,
    })) as TruckRow[];
    setCatalogoTrucks([...catalogo].sort((a, b) => cmpText(a.code, b.code)));
    setAllTrucks(
      ((data ?? []) as any[])
        // El ajuste del admin manda; sin ajuste, la regla de siempre (volteo/volqueta/toronto).
        .filter((m) => saleEnViajes(m.code || '', ajustes.get(m.id)))
        .map((m) => ({
          id: m.id as string,
          code: m.code ?? '—',
          plate: m.plate ?? null,
          serial: m.serial ?? null,
          clasificacion: m.clasificacion ?? null,
          marca: m.marca ?? null,
          modelo: m.modelo ?? null,
          companyId: m.company_id ?? null,
          companyName: m.company?.name ?? 'Sin empresa',
          operational: m.operational !== false,
          enEspera: !!m.en_espera,
        }))
        .sort((a, b) => cmpText(a.code, b.code))
    );
  };
  // Muchos camiones comparten el mismo "code" (ej. "Camion Volteo Toronto"
  // repetido en casi toda la flota) — la placa/serial es lo que en la práctica
  // distingue uno de otro, así que se resuelve acá para mostrarla donde falte.
  //
  // ⭐ Se arma con el CATÁLOGO COMPLETO, no con `allTrucks`. Desde que el listero
  //    puede agregar a su lista una máquina cuyo código NO dice volteo/volqueta
  //    (ver `extraTruckIds`), esos viajes traen un `machinery_id` que no está en
  //    `allTrucks`: buscarlo ahí devolvía `undefined` y el viaje salía sin placa
  //    ("—") y bajo "Sin empresa" en el resumen, en los filtros y en el PDF de la
  //    jefa. Se abrió la puerta de entrada y no se había cableado la de salida.
  //    `catalogoTrucks` incluye a `allTrucks`, así que no se pierde nada.
  const truckById = useMemo(() => new Map(catalogoTrucks.map((t) => [t.id, t])), [catalogoTrucks]);

  // ── Vista LISTERO: buscador de camión ───────────────────────────────────
  const [pickOpen, setPickOpen] = useState(false);
  const [pickQuery, setPickQuery] = useState('');
  const [pickEstadoSel, setPickEstadoSel] = useState<Set<EstadoConteo>>(new Set());
  const togglePickEstado = (e: EstadoConteo) =>
    setPickEstadoSel((prev) => { const n = new Set(prev); n.has(e) ? n.delete(e) : n.add(e); return n; });
  // Camiones que se pueden ESCOGER para registrar un viaje: TODOS, sin importar
  // en qué estado figure el camión.
  //
  // ⭐ ESTE MÓDULO ES LA EXCEPCIÓN DEL SISTEMA, Y ES A PROPÓSITO (pedido del
  //    cliente 31-ago-2026: «para y solo para el módulo de viajes de camiones,
  //    no importa el estado del camión, si está averiado o algo por el estilo;
  //    si colocan que se hizo un viaje, lo registre»).
  //
  //    El motivo: un viaje es un HECHO OBSERVADO —el listero vio entrar el
  //    camión— y AVERIADA / PARADA / EN ESPERA son ANOTACIONES de otro módulo
  //    que pueden estar viejas, mal puestas o sin actualizar. Cuando las dos
  //    cosas se contradicen, gana lo que se vio. Antes, un camión marcado por
  //    error dejaba al listero sin manera de anotar viajes que sí ocurrieron.
  //
  // ⚠️⚠️ CON UNA EXCEPCIÓN: LAS **RETIRADAS** SIGUEN FUERA (31-ago-2026, mismo
  //    día, después de verlo en producción). Al quitar el filtro entero, la
  //    lista del listero pasó de 61 a 89 camiones: los 28 nuevos eran RETIRADOS,
  //    con motivos como «Fin de contrato» o «reemplazo por A74AB3P». El cliente
  //    lo reportó ese mismo día como «se están registrando máquinas que no
  //    están», y tenía razón literalmente: esos camiones ya no están en la obra.
  //
  //    RETIRADA NO ES LO MISMO que las otras tres. Averiada o parada es una
  //    anotación dudosa sobre un camión que SIGUE en el patio; retirada es un
  //    HECHO ADMINISTRATIVO — el camión se fue. No hay «viaje observado» que
  //    pueda contradecirlo, así que acá no aplica la regla de arriba.
  //
  //    Y la puerta no se cierra, se muda: si de verdad hubo un viaje de un
  //    camión ya retirado, la jefa lo carga desde «✍️ Cargar viajes a mano»,
  //    que tiene el catálogo completo. Queda en manos de quien puede juzgarlo.
  //
  // ⚠️ NO SE PIERDE LA ADVERTENCIA, solo deja de ser un obstáculo: el estado se
  //    sigue viendo en el buscador y en el camión escogido (chip de color), y se
  //    congela en el viaje (`estado_maquina`), así que la jefa puede revisar
  //    después cuáles se registraron contra un camión averiado.
  //
  // ⚠️ Y NO SE TOCA LA MÁQUINA: registrar un viaje contra un camión averiado NO
  //    lo pone operativo ni cambia nada en `machinery`. Este módulo solo escribe
  //    filas en `camion_viajes`.
  //
  // A la lista de siempre se le suman las máquinas que el listero AGREGÓ desde el
  // buscador (`extraTruckIds`): existen en el catálogo pero su código no dice
  // "volteo"/"volqueta"/"toronto", así que nunca habrían entrado. Agregarlas NO
  // escribe nada en `machinery` — es una lista de esta pantalla y nada más.
  /** RETIRADA = `operational === false`. En este sistema ese es el retiro de
   *  servicio; `active = false` es otra cosa (eliminada del catálogo) y esa la
   *  consulta ya no la trae. Ver `src/lib/auditMachineState.ts`. */
  const estaRetirada = (t: TruckRow) => !t.operational;
  const trucksSeleccionables = useMemo(() => {
    const base = allTrucks.filter((t) => !estaRetirada(t));
    if (extraTruckIds.size === 0) return base;
    const yaEstan = new Set(base.map((t) => t.id));
    const sumadas = catalogoTrucks.filter((t) => extraTruckIds.has(t.id) && !yaEstan.has(t.id) && !estaRetirada(t));
    return [...base, ...sumadas].sort((a, b) => cmpText(a.code, b.code));
  }, [allTrucks, catalogoTrucks, extraTruckIds]);
  /**
   * La flota que ESTÁ en la obra: los camiones de siempre, menos las RETIRADAS y
   * menos las que están EN ESPERA DE INSTRUCCIONES.
   *
   * Es lo que se le enseña a la jefa. El arreglo del 31-ago sacó las retiradas
   * de la lista del LISTERO, pero en el panel de la jefa seguían en dos sitios:
   * pedían meta diaria y salían en el resumen por camión con 0 viajes, o sea
   * contadas como flota parada. Un camión con "Fin de contrato" no tiene meta
   * que cumplir ni está parado: no está.
   *
   * ⭐ EN ESPERA ENTRA EN LA MISMA REGLA (12-sep-2026, pedido del cliente: «no
   *    debe ver las que están esperando instrucciones ni las retiradas»). El
   *    argumento es idéntico: un camión que espera instrucciones no está
   *    trabajando, así que no tiene meta diaria que cumplir y contarlo como
   *    flota con 0 viajes dice que la obra rinde menos de lo que rinde.
   *
   * ⚠️ ESTO NO TOCA LA LISTA DEL LISTERO. Ahí las EN ESPERA se siguen ofreciendo
   *    a propósito (ver la nota larga de `trucksSeleccionables`): un viaje es un
   *    HECHO OBSERVADO y «en espera» es una anotación de otro módulo que puede
   *    estar vieja. Si se filtrara también allá, un camión mal marcado dejaría al
   *    listero sin manera de anotar viajes que sí ocurrieron, que es exactamente
   *    el bug que se arregló el 31-ago.
   *
   * Los viajes de un camión retirado o en espera NO se pierden: el resumen suma
   * ADEMÁS los camiones que aparecen en los viajes del rango (ver `ids`).
   */
  const fueraDeLaObra = (t: TruckRow) => estaRetirada(t) || t.enEspera;
  const camionesEnObra = useMemo(() => allTrucks.filter((t) => !fueraDeLaObra(t)), [allTrucks]);
  const pickEstadoOptions = useMemo(() => {
    const counts: Record<EstadoConteo, number> = { operativa: 0, averiada: 0, parada: 0, retirada: 0, espera: 0 };
    // Cuenta sobre la MISMA lista que se va a mostrar: si contara sobre
    // `allTrucks` saldría un chip "retirada 3" que al tocarlo no muestra nada.
    trucksSeleccionables.forEach((t) => { counts[truckEstadoConteo(t)] += 1; });
    return ESTADO_CONTEO_ORDER.map((key) => ({ key, count: counts[key] })).filter((o) => o.count > 0);
  }, [trucksSeleccionables, estadoOf]);
  const nqPick = norm(pickQuery.trim());
  const pickFiltered = trucksSeleccionables.filter(
    (t) =>
      (pickEstadoSel.size === 0 || pickEstadoSel.has(truckEstadoConteo(t))) &&
      (!nqPick || [t.code, t.clasificacion, t.marca, t.modelo, t.plate, t.serial, t.companyName].some((f) => f != null && norm(String(f)).includes(nqPick)))
  );

  // ⭐ SEGUNDO GRUPO del buscador: máquinas que SÍ están en el catálogo pero NO
  // en la lista del listero (su código no dice volteo/volqueta/toronto). Solo
  // salen cuando se escribe algo — si salieran siempre, la lista se llenaría de
  // excavadoras y payloaders y el listero no encontraría sus camiones.
  //
  // El MISMO criterio que la lista principal (31-ago-2026): averiadas, paradas y
  // en espera SÍ se ofrecen; las RETIRADAS no. Si acá se filtrara distinto,
  // quedaría un camión imposible de encontrar por un lado y un fantasma por el
  // otro. Ver la nota larga de `trucksSeleccionables`.
  const pickExtras = useMemo(() => {
    if (!nqPick) return [] as TruckRow[];
    const yaOfrecidas = new Set(trucksSeleccionables.map((t) => t.id));
    return catalogoTrucks
      .filter(
        (t) =>
          !yaOfrecidas.has(t.id) &&
          !estaRetirada(t) &&
          // La que el admin QUITÓ de Viajes tampoco se ofrece por el buscador.
          ajustesLista.get(t.id)?.visible !== false &&
          [t.code, t.clasificacion, t.marca, t.modelo, t.plate, t.serial, t.companyName]
            .some((f) => f != null && norm(String(f)).includes(nqPick))
      )
      .sort((a, b) => cmpText(a.code, b.code))
      .slice(0, 30);
  }, [nqPick, catalogoTrucks, trucksSeleccionables, ajustesLista]);

  const [selectedTruck, setSelectedTruck] = useState<TruckRow | null>(null);
  const [selectedShift, setSelectedShift] = useState<'day' | 'night'>('day');
  const [selectedChofer, setSelectedChofer] = useState<string | null>(null);
  const [choferLoading, setChoferLoading] = useState(false);
  /** true = la consulta del chofer NO contestó a tiempo, así que no se sabe si
   *  este camión tiene chofer o no. Distinto de `selectedChofer === null`, que
   *  significa «se preguntó y no tiene». Ver `CHOFER_SIN_RESPUESTA`. */
  const [choferIncierto, setChoferIncierto] = useState(false);
  const [registering, setRegistering] = useState(false);
  /** Guard del doble toque. En un ref porque el state no cambia hasta el próximo
   *  render y dos toques del mismo frame pasarían los dos. */
  const registeringRef = useRef(false);
  const retryingRef = useRef(false);

  // ── PESO DE ROMANA (26-sep-2026) ──────────────────────────────────────────
  // El listero teclea el BRUTO, el sistema resta la TARA de la placa y muestra
  // el NETO en vivo (el que vale lo calcula la base). Peso y foto OBLIGATORIOS.
  //
  // Las taras las lee TODO el mundo (el listero las necesita para el cálculo);
  // las administra solo quien tiene full, más abajo en ⚙️ Configuración.
  const [taras, setTaras] = useState<Map<string, TaraCamion>>(new Map());
  const [tarasMissing, setTarasMissing] = useState(false);
  const [tarasRecarga, setTarasRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    listTaras().then((r) => {
      if (!vivo) return;
      setTaras(r.taras);
      setTarasMissing(r.missing);
      // Que un fallo de red no se vea igual que «ningún camión tiene tara»: si
      // no se pudo leer, el registro va a pedir tara manual y el listero tiene
      // que saber por qué.
      if (r.error && !r.missing) console.warn('[viajes] no se pudo leer las taras:', r.error);
    });
    return () => { vivo = false; };
  }, [tarasRecarga]);

  // ── TIPOS DE VIAJE (26-sep-2026): tarifas con nombre («Oeste → Este»…).
  // Los lee TODO el mundo: el listero necesita las pastillas para marcar el
  // tipo al registrar. Los administra solo quien tiene full, más abajo.
  const [tipos, setTipos] = useState<TipoViaje[]>([]);
  const [tiposMissing, setTiposMissing] = useState(false);
  const [tiposRecarga, setTiposRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    listTiposViaje().then((r) => {
      if (!vivo) return;
      setTipos(r.tipos);
      setTiposMissing(r.missing);
      if (r.error && !r.missing) console.warn('[viajes] no se pudo leer los tipos de viaje:', r.error);
    });
    return () => { vivo = false; };
  }, [tiposRecarga]);
  const tiposActivos = useMemo(() => tipos.filter((t) => t.activo), [tipos]);
  /** El tipo marcado para ESTE registro. null = viaje normal (tarifa de zona). */
  const [tipoSel, setTipoSel] = useState<string | null>(null);
  // ⚖️ EL TIPO ELEGIDO, Y SI COBRA POR TONELADA (07-oct-2026). Con 'ton' el
  //    viaje paga precio × toneladas del peso a pagar, así que el peso deja de
  //    ser un dato más y pasa a ser parte del precio: se le avisa al listero
  //    ANTES de registrar, mientras todavía está frente a la romana.
  const tipoSelFicha = useMemo(() => (tipoSel ? (tiposActivos.find((t) => t.id === tipoSel) ?? null) : null), [tipoSel, tiposActivos]);
  const tipoPorTonelada = tipoSelFicha?.unidad === 'ton';
  const tipoSelTarifa = tipoSelFicha?.tarifaUsd ?? null;

  // ── 🪨 MATERIALES DE VIAJE, SENTIDO (Entrada/Salida) y OPERACIÓN (Miyamoto/TFI) ──
  const [materiales, setMateriales] = useState<MaterialViaje[]>([]);
  const [materialesMissing, setMaterialesMissing] = useState(false);
  const [materialesRecarga, setMaterialesRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    listMaterialesViaje().then((r) => {
      if (!vivo) return;
      setMateriales(r.materiales);
      setMaterialesMissing(r.faltaSql);
      if (r.error && !r.faltaSql) console.warn('[viajes] no se pudo leer materiales:', r.error);
    });
    return () => { vivo = false; };
  }, [materialesRecarga]);
  const materialesActivos = useMemo(() => materiales.filter((m) => m.active), [materiales]);
  const [sentidoSel, setSentidoSel] = useState<SentidoViaje | null>(null);
  const [materialSel, setMaterialSel] = useState<string | null>(null);
  const [operacionSel, setOperacionSel] = useState<ProyectoOperacion | null>(null);
  const claveStorageOperacion = uid ? `viajes_operacion_sel_v1:${uid}` : '';
  useEffect(() => {
    if (!claveStorageOperacion) return;
    let vivo = true;
    AsyncStorage.getItem(claveStorageOperacion).then((raw) => {
      if (!vivo) return;
      const guardada = proyectoOperacionValido(raw);
      if (guardada) setOperacionSel((prev) => prev ?? guardada);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [claveStorageOperacion]);
  const cambiarOperacionSel = useCallback((nueva: ProyectoOperacion | null) => {
    setOperacionSel(nueva);
    if (nueva) {
      const sug = sugerirMaterialYSentidoPorOperacion(nueva, materialesActivos);
      if (sug.materialId) setMaterialSel(sug.materialId);
      if (sug.sentido) setSentidoSel(sug.sentido);
    }
    if (!claveStorageOperacion) return;
    if (nueva) AsyncStorage.setItem(claveStorageOperacion, nueva).catch(() => {});
    else AsyncStorage.removeItem(claveStorageOperacion).catch(() => {});
  }, [claveStorageOperacion, materialesActivos]);

  // Auto-sincronizar material cuando se carga operacionSel guardada o llega el catálogo de materiales
  useEffect(() => {
    if (!operacionSel || materialSel || materialesActivos.length === 0) return;
    const sug = sugerirMaterialYSentidoPorOperacion(operacionSel, materialesActivos);
    if (sug.materialId) setMaterialSel(sug.materialId);
    if (!sentidoSel && sug.sentido) setSentidoSel(sug.sentido);
  }, [operacionSel, materialSel, sentidoSel, materialesActivos]);

  // ── FRENTES DE TRABAJO (28-sep-2026, selector listero blindado 21-nov-2026):
  // La oficina asigna por jornada; además el listero puede elegir el frente
  // puntual para ESTE viaje (o dejarlo "Según oficina"). La elección del listero
  // se congela DIRECTAMENTE en `camion_viajes` y NO muta `viaje_frente_asignaciones`,
  // evitando choques RLS, offline o carreras entre teléfonos.
  const [frentes, setFrentes] = useState<FrenteTrabajo[]>([]);
  const [frentesMissing, setFrentesMissing] = useState(false);
  const [frentesRecarga, setFrentesRecarga] = useState(0);
  /** machineryId → asignación de la jornada de HOY. */
  const [asignacionesHoy, setAsignacionesHoy] = useState<Map<string, AsignacionFrente[]>>(new Map());
  /** Elección explícita del listero por camión en la jornada actual (clave: truck.id). */
  const [frenteManualPorCamion, setFrenteManualPorCamion] = useState<Map<string, { frenteId: string; frenteNombre: string }>>(new Map());
  const [frenteJornadaActual, setFrenteJornadaActual] = useState<string>(() => caracasBusinessToday());
  const [frenteExpandido, setFrenteExpandido] = useState(false);
  const [frenteBusqueda, setFrenteBusqueda] = useState('');

  // Hidratación única de caché local al montar (para abrir la app sin señal en el patio)
  useEffect(() => {
    let vivo = true;
    const hoy = caracasBusinessToday();
    AsyncStorage.getItem('viajes_frentes_cache_v1').then((raw) => {
      if (!vivo || !raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFrentes((prev) => (prev.length > 0 ? prev : parsed));
        }
      } catch { /* ignore */ }
    }).catch(() => {});
    AsyncStorage.getItem('viajes_asigs_hoy_cache_v1').then((raw) => {
      if (!vivo || !raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.jornada === hoy && Array.isArray(parsed.asigs)) {
          const porCamion = new Map<string, AsignacionFrente[]>();
          parsed.asigs.forEach((a: AsignacionFrente) => {
            const l = porCamion.get(a.machineryId) ?? [];
            if (!l.some((x) => x.frenteId === a.frenteId)) l.push(a);
            porCamion.set(a.machineryId, l);
          });
          setAsignacionesHoy((prev) => (prev.size > 0 ? prev : porCamion));
        }
      } catch { /* ignore */ }
    }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  // Cruce automático de las 7:00 AM Caracas (usando nowTick cada 60s): limpia selección manual y asignaciones de ayer
  useEffect(() => {
    const hoy = caracasBusinessToday();
    if (hoy !== frenteJornadaActual) {
      setFrenteJornadaActual(hoy);
      setFrenteManualPorCamion(new Map());
      setAsignacionesHoy(new Map());
      setFrentesRecarga((n) => n + 1);
    }
  }, [nowTick, frenteJornadaActual]);

  useEffect(() => {
    let vivo = true;
    if (!isOnline()) return () => { vivo = false; };
    const hoy = caracasBusinessToday();
    listFrentes().then((r) => {
      if (!vivo) return;
      setFrentesMissing(r.missing);
      if (r.error && !r.missing) {
        console.warn('[viajes] no se pudo leer los frentes:', r.error);
        return; // NO pisar catálogo existente/cacheado con [] en fallo de red
      }
      if (!r.error) {
        setFrentes(r.frentes);
        AsyncStorage.setItem('viajes_frentes_cache_v1', JSON.stringify(r.frentes)).catch(() => {});
      }
    });
    listAsignacionesFrenteConMaquinariaRangoSeguro([hoy]).then((res) => {
      if (!vivo) return;
      if (res.error) {
        console.warn('[viajes] no se pudo leer las asignaciones de frente:', res.error);
        return; // NO pisar asignacionesHoy ni borrar caché en fallo de red/offline
      }
      const porCamion = new Map<string, AsignacionFrente[]>();
      res.asignaciones.forEach((a) => {
        const l = porCamion.get(a.machineryId) ?? [];
        if (!l.some((x) => x.frenteId === a.frenteId)) l.push(a);
        porCamion.set(a.machineryId, l);
      });
      setAsignacionesHoy(porCamion);
      AsyncStorage.setItem('viajes_asigs_hoy_cache_v1', JSON.stringify({ jornada: hoy, asigs: res.asignaciones })).catch(() => {});
    }).catch((err) => {
      if (vivo) console.warn('[viajes] no se pudo leer las asignaciones de frente:', err);
    });
    return () => { vivo = false; };
  }, [frentesRecarga]);
  const frentesActivos = useMemo(() => frentes.filter((f) => f.activo), [frentes]);

  const seleccionManualActual = selectedTruck ? (frenteManualPorCamion.get(selectedTruck.id) ?? null) : null;
  const frenteEstadoActual = useMemo(() => preseleccionarFrenteListero({
    seleccionManual: seleccionManualActual,
    machineryId: selectedTruck && selectedTruck.id !== FUERA_CATALOGO_ID ? selectedTruck.id : null,
    asignacionesCamion: selectedTruck && selectedTruck.id !== FUERA_CATALOGO_ID ? (asignacionesHoy.get(selectedTruck.id) ?? []) : [],
    frentesCatalogo: frentes,
  }), [seleccionManualActual, selectedTruck, asignacionesHoy, frentes]);

  /**
   * El frente congelado que se graba en ESTE viaje:
   * Prioridad 1: elección explícita del listero para este camión/viaje.
   * Prioridad 2: asignación planificada de oficina hoy (si no es ambigua).
   */
  const frenteParaGrabar = (machineryId: string | null) => {
    const key = machineryId ?? (selectedTruck?.id === FUERA_CATALOGO_ID ? FUERA_CATALOGO_ID : null);
    const manual = key ? frenteManualPorCamion.get(key) : undefined;
    return resolverFrenteParaViaje({
      frenteElegidoId: manual?.frenteId ?? null,
      frenteElegidoNombre: manual?.frenteNombre ?? null,
      machineryId,
      asignacionesCamion: machineryId ? (asignacionesHoy.get(machineryId) ?? []) : [],
      frentesCatalogo: frentes,
    });
  };

  const [pesoTexto, setPesoTexto] = useState('');
  const [unidadPeso, setUnidadPeso] = useState<UnidadPeso>('kg');
  /** Tara tecleada a mano — solo cuando el camión no tiene tara cargada (o es
   *  de fuera de catálogo, que no tiene ficha donde tenerla). */
  const [taraManualTexto, setTaraManualTexto] = useState('');
  /** La foto de la romana, como data-url LOCAL. No se sube al tomarla: se sube
   *  con el viaje (con señal al momento; sin señal, viaja en la cola). */
  const [fotoPeso, setFotoPeso] = useState<string | null>(null);
  const [fotoTomando, setFotoTomando] = useState(false);
  // El tipo también es DE ESTE viaje: se limpia junto con el peso.
  const limpiarPeso = () => {
    setPesoTexto('');
    setTaraManualTexto('');
    setFotoPeso(null);
    setTipoSel(null);
  };

  // Cámara o galería (27-sep-2026, a pedido: «si deja tomar foto, también debe
  // dejar subir de la galería»). Las dos entregan el MISMO data-url local, así
  // que la cola offline y la subida no distinguen de dónde salió la evidencia.
  const tomarFotoPeso = async (via: 'camara' | 'galeria' = 'camara') => {
    if (fotoTomando) return;
    setFotoTomando(true);
    try {
      const r = via === 'galeria' ? await elegirFotoLocal() : await capturarFotoLocal();
      if (r.ok && r.dataUrl) { setFotoPeso(r.dataUrl); return; }
      if (r.error) toast.error(r.error);
    } finally {
      setFotoTomando(false);
    }
  };

  // Lo que la tarjeta de registro necesita EN VIVO mientras el listero teclea.
  // El neto que vale lo calcula la base al guardar; este es el mismo cálculo,
  // para que él vea el resultado antes de tocar el botón.
  const taraSeleccion = selectedTruck && selectedTruck.id !== FUERA_CATALOGO_ID
    ? (taras.get(selectedTruck.id) ?? null)
    : null;
  /** 🚫 Este camión NO pasa por romana: la tarjeta del peso ni se pinta y el
   *  viaje entra sin peso, como antes del 26-sep. Los de fuera de catálogo
   *  nunca están exentos (no tienen ficha donde marcarlo, a propósito). */
  const camionExentoRomana = taraSeleccion?.exentoRomana === true;
  const taraCatalogo = taraSeleccion?.pesoTaraKg ?? null;
  const brutoKgVivo = pesoTecleadoAKg(pesoTexto, unidadPeso);
  const taraKgViva = taraCatalogo ?? pesoTecleadoAKg(taraManualTexto, unidadPeso);
  const netoVivo = netoDe(brutoKgVivo, taraKgViva);
  const avisoSospechoso = avisoPesoSospechoso(brutoKgVivo, taraKgViva);

  const openPicker = () => {
    setPickQuery('');
    setPickEstadoSel(new Set());
    setPickOpen(true);
  };

  // ══ ESCANEAR EL QR DEL CAMIÓN (13-sep-2026) ═══════════════════════════════
  //
  // Pedido del cliente: que el listero pueda escribir la placa O escanear el QR,
  // «sin que dañe ni rompa nada». El QR es un atajo al mismo toque de la lista:
  // lo que pasa después —chofer, estado, registrar, cola— es idéntico.
  const [scanOpen, setScanOpen] = useState(false);
  // Abrir la cámara CIERRA el buscador. En web dos ventanas encimadas se pelean
  // por quién queda arriba (gana la última montada), y la cámara tiene que
  // quedar sola en pantalla.
  const abrirEscaner = () => { setPickOpen(false); setScanOpen(true); };
  const onQrDetectado = (texto: string) => {
    setScanOpen(false);
    const r = resolverCamionDeQr(texto, catalogoTrucks, trucksSeleccionables);
    if (!r.ok) { toast.error(MENSAJE_QR[r.motivo]); return; }
    // Un camión del catálogo que no está en la lista del listero se suma a su
    // lista, exactamente como hace el buscador cuando lo encuentra por escrito.
    if (r.fueraDeLista) setExtraTruckIds((prev) => new Set(prev).add(r.ficha.id));
    onSelectTruck(r.ficha);
  };
  // Qué pedido de chofer es el que vale. Escoger el camión A (consulta lenta) y
  // cambiar al B (rápida) terminaba pintando el chofer de A ENCIMA del de B: la
  // respuesta vieja llega después y pisa. Y su `setChoferLoading(false)` soltaba
  // el botón de Registrar mientras la consulta de B seguía corriendo, anulando la
  // defensa que ese botón tiene puesta justo para eso.
  const choferPedidoRef = useRef(0);
  const onSelectTruck = async (t: TruckRow) => {
    setPickOpen(false);
    setSelectedTruck(t);
    setSelectedChofer(null);
    setChoferIncierto(false);
    setFrenteBusqueda('');
    setFrenteExpandido(false);
    const hoy = caracasBusinessToday();
    if (hoy !== frenteJornadaActual) {
      setFrenteJornadaActual(hoy);
      setFrenteManualPorCamion(new Map());
    }
    // El peso es DE ESTE viaje: cambiar de camión lo limpia, o el bruto del
    // camión anterior se registraría en el nuevo sin que nadie lo note.
    limpiarPeso();
    const shift = caracasNowShift();
    setSelectedShift(shift);
    // Un camión fuera de catálogo no tiene ficha ni chofer asignado que consultar:
    // `machine_operators` va contra un `machinery_id` que no existe.
    if (t.id === FUERA_CATALOGO_ID) return;
    const pedido = ++choferPedidoRef.current;
    setChoferLoading(true);
    // ⚠️ CON TOPE DE TIEMPO, igual que en `doRegistrarViaje`. El cliente de
    //    Supabase no lleva timeout propio: con el wifi del patio (señal sin
    //    internet) o un portal cautivo este `fetch` se queda colgado y
    //    `choferLoading` no volvía NUNCA a `false`. El botón de Registrar se
    //    quedaba gris diciendo «Buscando el chofer…» el resto de la sesión y el
    //    listero no podía registrar ni un viaje más. Sin error y sin cola.
    //
    //    Ahí abajo, al registrar, se vuelve a preguntar. Un chofer que falta se
    //    corrige; un viaje perdido no se recupera.
    //
    // ⚠️⚠️ PERO EL TOPE YA NO SE TRAGA LA RESPUESTA. Antes, vencido el tiempo,
    //    esto guardaba `null` — el MISMO valor que significa «se preguntó y este
    //    camión no tiene chofer asignado»— y el viaje se subía con el chofer
    //    vacío como si eso fuera un hecho comprobado. Ese dato queda congelado
    //    en la fila y ya no se recupera: es la explicación más probable de los
    //    viajes sin chofer del reporte de la jefa. Ahora el vencimiento devuelve
    //    su propio centinela y la pantalla se acuerda de que NO SABE.
    const chofer = await Promise.race([
      resolveChoferActual(t.id, shift).catch(() => null),
      new Promise<string | null>((r) => setTimeout(() => r(CHOFER_SIN_RESPUESTA), TOPE_CHOFER_MS)),
    ]);
    if (pedido !== choferPedidoRef.current) return; // llegó tarde: manda el camión de ahora
    setChoferLoading(false);
    const sinRespuesta = chofer === CHOFER_SIN_RESPUESTA;
    setChoferIncierto(sinRespuesta);
    setSelectedChofer(sinRespuesta ? null : chofer);
  };

  // ── CAMIÓN QUE NO ESTÁ EN EL CATÁLOGO ───────────────────────────────────
  // El listero lo anota a mano y queda SOLO en la fila de este viaje. No se crea
  // nada en `machinery`, así que no aparece en Control de Maquinaria, ni en
  // Mantenimiento, ni en los reportes de flota, ni le llega a los inspectores.
  // Pedido del cliente (21-ago-2026). Ver supabase/viajes_camion_fuera_catalogo.sql.
  const [fcOpen, setFcOpen] = useState(false);
  const [fcCode, setFcCode] = useState('');
  const [fcRef, setFcRef] = useState('');
  const abrirFueraCatalogo = (semilla: string) => {
    // Lo que ya escribió en el buscador se aprovecha como nombre: si tecleó
    // "VOLTEO 88" y no salió nada, no tiene por qué escribirlo dos veces.
    setFcCode(semilla);
    setFcRef('');
    setFcOpen(true);
  };
  const confirmarFueraCatalogo = async () => {
    const code = fcCode.trim().toUpperCase();
    if (!code) { toast.error('Escribe al menos cómo identificar el camión.'); return; }
    // ⚠️ ANTES DE INVENTAR UN CAMIÓN, MIRAR SI YA EXISTE.
    //
    //    Esta es la puerta de atrás del filtro de retiradas, y el arreglo que las
    //    sacó de la lista la dejó a DOS toques: el listero busca "TORONTO
    //    A74AB3P" (retirado), no sale nada, y justo debajo del "Sin coincidencias"
    //    está el botón de anotarlo a mano — con el texto que acaba de escribir ya
    //    puesto. Toca, toca otra vez, y el camión fantasma vuelve. Y vuelve PEOR:
    //    sin `machinery_id`, sin placa, sin empresa, marcado "FUERA DE CATÁLOGO"
    //    en el reporte y cayendo en la cubeta "Sin empresa".
    //
    //    Tampoco hay nada que impida anotar a mano un camión que SÍ está en la
    //    lista, seleccionable, ahí mismo.
    //
    //    No se bloquea, se avisa: la regla del módulo es que si el listero VIO el
    //    viaje, el viaje se registra. Pero que sea una decisión y no un descuido.
    const yaExiste = catalogoTrucks.filter((t) =>
      [t.code, t.plate, t.serial].some((f) => f != null && norm(String(f)) === norm(code)));
    if (yaExiste.length > 0) {
      const t = yaExiste[0];
      const placa = [t.plate, t.serial].map((x) => String(x ?? '').trim()).filter(Boolean).join(' · ') || 'sin placa';
      const seleccionable = trucksSeleccionables.some((s) => s.id === t.id);
      const ok = await confirm({
        title: 'Ese camión sí existe',
        message: seleccionable
          ? `${t.code} · ${placa} YA está en tu lista. Búscalo por su placa y regístralo normal: anotado a mano el viaje queda suelto, sin ficha y sin empresa, y no cuenta para ese camión.`
          : `${t.code} · ${placa} está en el catálogo pero RETIRADO — ya no está en la obra. Si de verdad hizo este viaje, avísale a la jefa para que se lo cargue con su ficha. Anotado a mano el viaje queda suelto, sin empresa y sin contar para ese camión.`,
        confirmText: 'Anotarlo a mano igual',
        cancelText: 'Volver a buscarlo',
      });
      if (!ok) { setFcOpen(false); setPickOpen(true); return; }
    }
    setFcOpen(false);
    // Cancelar cualquier búsqueda de chofer pendiente del camión anterior
    choferPedidoRef.current++;
    setChoferLoading(false);
    setFrenteBusqueda('');
    setFrenteExpandido(false);
    const hoyFc = caracasBusinessToday();
    if (hoyFc !== frenteJornadaActual) {
      setFrenteJornadaActual(hoyFc);
      setFrenteManualPorCamion(new Map());
      setAsignacionesHoy(new Map());
    } else {
      // Cada camión fuera de catálogo es distinto: no heredar el frente manual del anterior
      setFrenteManualPorCamion((prev) => {
        if (!prev.has(FUERA_CATALOGO_ID)) return prev;
        const next = new Map(prev);
        next.delete(FUERA_CATALOGO_ID);
        return next;
      });
    }
    // Mismo motivo que en `onSelectTruck`: el peso pertenece a UN viaje.
    limpiarPeso();
    // Se arma un camión "de mentira" con el id centinela para que el resto de la
    // pantalla (el resumen de arriba, el botón de registrar) funcione igual sin
    // tener que duplicar el flujo. Al guardar, `machineryId` se manda en null.
    setSelectedTruck({
      id: FUERA_CATALOGO_ID,
      code,
      plate: fcRef.trim() || null, serial: null, clasificacion: null, marca: null, modelo: null,
      companyId: null, companyName: 'Fuera de catálogo',
      operational: true, enEspera: false,
    });
    setSelectedChofer(null);
    // De un camión anotado a mano no hay chofer que averiguar: sin chofer es un
    // HECHO, no una consulta que no contestó. Ver `CHOFER_SIN_RESPUESTA`.
    setChoferIncierto(false);
    setSelectedShift(caracasNowShift());
  };

  // 🏷️ Identificación del camión seleccionado (placa y/o serial).
  // Los camiones suelen compartir código ("Camion Volteo Toronto"); sin la placa
  // el listero no puede distinguir cuál camión físico tiene seleccionado en la tarjeta.
  const selectedTruckIdent = useMemo(() => {
    if (!selectedTruck) return '';
    const parts = [
      selectedTruck.plate ? `Placa ${selectedTruck.plate}` : null,
      selectedTruck.serial && selectedTruck.serial !== selectedTruck.plate ? `Serial ${selectedTruck.serial}` : null,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(' · ');
    if (selectedTruck.id === FUERA_CATALOGO_ID && fcRef.trim()) return fcRef.trim();
    return '';
  }, [selectedTruck, fcRef]);

  // ── Mis viajes de hoy ────────────────────────────────────────────────────
  const [misViajes, setMisViajes] = useState<CamionViajeRow[]>([]);
  const [misViajesMissing, setMisViajesMissing] = useState(false);
  /** El último error de lectura. Se muestra en vez de mentir con "no hay viajes". */
  const [misViajesError, setMisViajesError] = useState<string | null>(null);
  const [misViajesLoading, setMisViajesLoading] = useState(true);
  const loadMisViajes = async () => {
    if (!uid) { setMisViajesLoading(false); return; }  // si no, la caja gira para siempre
    // Solo se muestra el "cargando" cuando NO hay nada que enseñar. El realtime
    // lo dispara el INSERT de CUALQUIER listero de la flota, y poner la caja en
    // blanco en cada uno hacía desaparecer la lista (y las casillas de edición,
    // si estaba corrigiendo una hora) cada pocos segundos.
    setMisViajesLoading((prev) => prev || misViajes.length === 0);
    // ⭐ La JORNADA en curso (7am→7am), NO el día de calendario. Cortar a
    //    medianoche partía la noche del listero en dos fechas y le hacía creer
    //    que le faltaban viajes. Ver `jornadaWindowISO`.
    const { desdeISO, hastaExclusivoISO } = jornadaWindowISO(caracasBusinessToday());
    const { rows, missing, error } = await listMisViajesHoy(uid, desdeISO, hastaExclusivoISO);
    setMisViajesLoading(false);
    setMisViajesMissing(missing);
    setMisViajesError(error ?? null);
    // ⚠️ Ante un error NO se vacía la lista: dejarla en blanco le decía al
    // listero «no registraste nada» y lo empujaba a registrar todo otra vez.
    if (!error) setMisViajes(rows);
  };

  // ── Cola offline: mismo tratamiento visual (insignia ámbar) que la del
  //    Inspector en SupervisorScreen — reintenta sola al recuperar señal. ──
  const [queuedItems, setQueuedItems] = useState<QueuedViaje[]>([]);
  // APARTADOS: los que fallaron por algo que no se arregla solo. Van aparte para
  // que un viaje roto no siga contando como "se sube solo" cuando no es cierto.
  const [stuckItems, setStuckItems] = useState<QuarantinedViaje[]>([]);
  const [retrying, setRetrying] = useState(false);
  const [falloGuardado, setFalloGuardado] = useState<string | null>(null);
  useEffect(() => {
    // ⚠️ Acá iba un `if (!canWrite) return;` y se comía viajes ya registrados.
    //    VACIAR LA COLA NO ES REGISTRAR: el viaje ya está en el teléfono, lo
    //    escribió un listero que en ese momento SÍ tenía permiso. Si después le
    //    bajan el nivel a solo lectura, esos viajes se quedaban en el disco para
    //    siempre y nadie se enteraba — ni el listero (ya no ve el botón) ni la
    //    jefa (para ella nunca existieron). Subir lo que YA está guardado no
    //    necesita permiso de esta pantalla: la última palabra la tiene RLS en el
    //    servidor, y si lo rechaza es un error transitorio y se reintenta.
    
    // El aviso de "no se pudo guardar en el teléfono" tiene que quedarse EN
    // PANTALLA: un toast se va a los 3 segundos y el listero no puede saber que
    // no debe cerrar la app. Se revisa en cada cambio de la cola, que es cuando
    // puede haber fallado una escritura.
    const unsub = subscribeViajesQueue((items) => { setQueuedItems(items); setFalloGuardado(falloDeGuardadoLocal()); });
    // ⭐ El aviso rojo también se refresca desde ACÁ, no solo desde la cola. Si
    //    falla el guardado de la CUARENTENA, la cola no cambia y su listener no
    //    dispara: el aviso se quedaba mudo justo en el caso más grave.
    const unsubQ = subscribeViajesQuarantine((items) => { setStuckItems(items); setFalloGuardado(falloDeGuardadoLocal()); });
    const tryFlush = () => {
      flushViajesQueue()
        .then((r) => { if (r.synced > 0) loadMisViajes(); })
        .catch(() => {});
    };
    tryFlush();
    const unsubConn = onConnectivityChange((online) => { if (online) tryFlush(); });
    const poll = setInterval(tryFlush, 30000);
    return () => { unsub(); unsubQ(); unsubConn(); clearInterval(poll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWrite, uid]);

  // Reintento manual de los apartados (una vez resuelta la causa). Conservan su
  // `client_action_id`, así que reintentar NUNCA duplica un viaje ya insertado.
  const reintentarApartados = async () => {
    // Mismo motivo que `registeringRef`: el state no cambia hasta el próximo
    // render y dos toques del mismo frame pasarían los dos.
    if (retryingRef.current) return;
    retryingRef.current = true;
    setRetrying(true);
    try {
      const r = await retryQuarantinedViajes();
      if (r.synced > 0) loadMisViajes();
      // ⚠️ `quarantined === 0` NO significa que se subieran. Si el reintento
      //    vuelve a fallar por falta de señal, el viaje regresa a la COLA sin
      //    pasar por cuarentena — y antes eso sacaba un toast verde de éxito
      //    sin haber subido nada. Lo que manda es `synced`.
      if (r.synced > 0) toast.success(`${r.synced} viaje(s) subido(s).`);
      else if (r.quarantined > 0) toast.error(`Siguen sin poder subirse ${r.quarantined} viaje(s). Avisa al administrador.`);
      else if (r.remaining > 0) toast.info(`Quedaron ${r.remaining} viaje(s) esperando señal. Se suben solos.`);
      else toast.success('Listo, no quedan viajes apartados.');
    } catch {
      toast.error('No se pudo reintentar. Revisa la conexión.');
    } finally {
      retryingRef.current = false;
      setRetrying(false);
    }
  };

  const misViajesDisplay: DisplayViaje[] = useMemo(() => {
    // ⭐ Un viaje recién subido llega por realtime ANTES de que el flush reescriba
    //    la cola (solo lo hace al final de la pasada). Sin esta lista, el mismo
    //    viaje se pintaba DOS VECES —y el contador del título mentiría—
    //    durante todos los segundos que dure la subida.
    const yaEnServidor = new Set(misViajes.map((r) => r.clientActionId).filter(Boolean) as string[]);
    // El `!q.payload.listeroId` cubre los viajes encolados por el código viejo,
    // cuando todavía se podía encolar sin sesión lista: sin eso quedaban
    // INVISIBLES en la lista aunque siguieran contando en la insignia.
    const mio = (q: { payload: { listeroId: string } }) => !uid || !q.payload.listeroId || q.payload.listeroId === uid;
    const queuedRows: DisplayViaje[] = queuedItems.filter((q) => mio(q) && !yaEnServidor.has(q.id)).map((q) => ({
      id: `queued-${q.id}`,
      clientActionId: q.id,
      machineryId: q.payload.machineryId,
      machineCode: q.payload.machineCode,
      fueraCatalogo: q.payload.fueraCatalogo === true,
      camionRef: q.payload.camionRef ?? null,
      listeroId: q.payload.listeroId,
      listeroName: q.payload.listeroName,
      choferName: q.payload.choferName,
      responsableId: q.payload.responsableId ?? null,
      responsableNombre: q.payload.responsableNombre ?? null,
      shift: q.payload.shift,
      estadoMaquina: q.payload.estadoMaquina,
      // La zona la congela el SERVIDOR al entrar el viaje (por su CDT): en cola aún no hay.
      zonaPago: null,
      note: q.payload.note ?? null,
      registeredAt: q.payload.registeredAt,
      // La obra viaja en la cola con el resto del viaje: un viaje que se subió
      // tres horas después tiene que quedar en la obra donde se registró, no en
      // la que tenga el listero al momento de sincronizar.
      ubicacionId: q.payload.ubicacionId ?? null,
      ubicacionNombre: q.payload.ubicacionNombre ?? null,
      // ⚠️ SIN FOLIO, y no es un olvido: el numero lo pone la base cuando la fila
      //    llega al servidor. Un viaje que todavia esta en la cola NO tiene ticket
      //    que entregar, y la pantalla lo dice en vez de inventar un numero.
      folio: null,
      placa: q.payload.placa ?? null,
      empresa: q.payload.empresa ?? null,
      // El peso viaja en la cola con su viaje. El neto de pantalla se calcula
      // igual que lo hará la base; la foto todavía no tiene URL (está en el
      // teléfono, esperando subir junto con el viaje).
      pesoBrutoKg: q.payload.pesoBrutoKg ?? null,
      pesoTaraKg: q.payload.pesoTaraKg ?? null,
      pesoNetoKg: netoDe(q.payload.pesoBrutoKg, q.payload.pesoTaraKg),
      taraManual: q.payload.taraManual === true,
      taraManualNombre: q.payload.taraManualNombre ?? null,
      pesoFotoUrl: null,
      // Un viaje en cola vino del teléfono sin señal: su origen es la cola.
      origen: 'cola',
      tipoViajeId: q.payload.tipoViajeId ?? null,
      tipoViajeNombre: q.payload.tipoViajeNombre ?? null,
      tipoViajeTarifa: q.payload.tipoViajeTarifa ?? null,
      tipoViajeUnidad: unidadTarifa(q.payload.tipoViajeUnidad),
      // El frente viaja en la cola con su viaje, como la obra: congelado al
      // registrar, no al sincronizar.
      frenteId: q.payload.frenteId ?? null,
      frenteNombre: q.payload.frenteNombre ?? null,
      sentido: sentidoViajeValido(q.payload.sentido),
      materialId: q.payload.materialId ?? null,
      materialNombre: q.payload.materialNombre ?? null,
      proyectoOperacion: proyectoOperacionValido(q.payload.proyectoOperacion),
      queued: true,
    }));
    // Los APARTADOS también se listan: si no aparecieran, el viaje simplemente
    // se esfumaría de la pantalla del listero y él lo daría por registrado.
    const stuckRows: DisplayViaje[] = stuckItems.filter((q) => mio(q) && !yaEnServidor.has(q.id)).map((q) => ({
      id: `stuck-${q.id}`,
      clientActionId: q.id,
      machineryId: q.payload.machineryId,
      machineCode: q.payload.machineCode,
      fueraCatalogo: q.payload.fueraCatalogo === true,
      camionRef: q.payload.camionRef ?? null,
      listeroId: q.payload.listeroId,
      listeroName: q.payload.listeroName,
      choferName: q.payload.choferName,
      responsableId: q.payload.responsableId ?? null,
      responsableNombre: q.payload.responsableNombre ?? null,
      shift: q.payload.shift,
      estadoMaquina: q.payload.estadoMaquina,
      zonaPago: null,
      note: q.payload.note ?? null,
      registeredAt: q.payload.registeredAt,
      // La obra viaja en la cola con el resto del viaje: un viaje que se subió
      // tres horas después tiene que quedar en la obra donde se registró, no en
      // la que tenga el listero al momento de sincronizar.
      ubicacionId: q.payload.ubicacionId ?? null,
      ubicacionNombre: q.payload.ubicacionNombre ?? null,
      // Sin folio, por lo mismo que los de la cola: el número lo pone la base
      // cuando la fila llega, y un apartado todavía no llegó.
      folio: null,
      placa: q.payload.placa ?? null,
      empresa: q.payload.empresa ?? null,
      // Mismo criterio que en los de la cola, dos bloques más arriba.
      pesoBrutoKg: q.payload.pesoBrutoKg ?? null,
      pesoTaraKg: q.payload.pesoTaraKg ?? null,
      pesoNetoKg: netoDe(q.payload.pesoBrutoKg, q.payload.pesoTaraKg),
      taraManual: q.payload.taraManual === true,
      taraManualNombre: q.payload.taraManualNombre ?? null,
      origen: 'cola',
      pesoFotoUrl: null,
      tipoViajeId: q.payload.tipoViajeId ?? null,
      tipoViajeNombre: q.payload.tipoViajeNombre ?? null,
      tipoViajeTarifa: q.payload.tipoViajeTarifa ?? null,
      tipoViajeUnidad: unidadTarifa(q.payload.tipoViajeUnidad),
      frenteId: q.payload.frenteId ?? null,
      frenteNombre: q.payload.frenteNombre ?? null,
      sentido: sentidoViajeValido(q.payload.sentido),
      materialId: q.payload.materialId ?? null,
      materialNombre: q.payload.materialNombre ?? null,
      proyectoOperacion: proyectoOperacionValido(q.payload.proyectoOperacion),
      queued: true,
      stuck: true,
      stuckError: q.error,
    }));
    const synced: DisplayViaje[] = misViajes.map((r) => ({ ...r, queued: false }));
    return [...stuckRows, ...queuedRows, ...synced].sort((a, b) => (a.registeredAt < b.registeredAt ? 1 : -1));
  }, [queuedItems, stuckItems, misViajes, uid]);

  /** Cuántos de los que se ven todavía NO están en el servidor (en cola o apartados). */
  const sinSubirEnPantalla = useMemo(() => misViajesDisplay.filter((r) => r.queued).length, [misViajesDisplay]);
  // 🔎 BUSCADOR DE «MIS VIAJES» (20-oct-2026, a pedido: «que tengan un buscador
  //    en ese historial por si necesitan buscar una máquina para saber cuánto
  //    lleva o lo que lleva»). El listero NO ve la «Lista completa de viajes»
  //    —vive en el panel de nivel completo— así que esta era su única lista y no
  //    tenía forma de buscar. Busca por código, placa/serial congelados, empresa,
  //    ticket, chofer y la seña del camión de fuera de catálogo.
  const [misQ, setMisQ] = useState('');
  const [misFrenteOpen, setMisFrenteOpen] = useState(false);
  const [misFrenteSel, setMisFrenteSel] = useState<string>('TODOS');

  const misFrentesResumen = useMemo(
    () => resumirFrentesListero(misViajesDisplay, frentes),
    [misViajesDisplay, frentes],
  );

  const misFrenteSelLabel = useMemo(() => {
    if (misFrenteSel === 'TODOS') return '';
    return misFrentesResumen.find((f) => f.key === misFrenteSel)?.label || 'Frente';
  }, [misFrenteSel, misFrentesResumen]);

  const misViajesFiltrados = useMemo(() => {
    const q = norm(misQ.trim());
    return misViajesDisplay.filter((r) => {
      if (misFrenteSel !== 'TODOS') {
        if (claveFrenteViaje(r) !== misFrenteSel) return false;
      }
      if (!q) return true;
      const t = r.machineryId ? truckById.get(r.machineryId) : undefined;
      return [r.machineCode, r.placa, r.empresa, r.camionRef, r.choferName, r.folio, t?.plate, t?.serial, t?.companyName]
        .some((f) => f != null && norm(String(f)).includes(q));
    });
  }, [misViajesDisplay, misQ, misFrenteSel, truckById]);
  // El conteo y las toneladas del título son de LO QUE SE ESTÁ VIENDO: buscar una
  // máquina y que el título siga diciendo el total del día no respondería
  // «cuánto lleva ESA máquina», que es justo para lo que se pidió el buscador.
  // ⚖️ LAS TONELADAS QUE LLEVA (19-oct-2026, a pedido: «ven la cantidad de
  // viajes que llevan, también deberían poder [ver] las ton que llevan»).
  // Suma de los NETOS de romana de los viajes en pantalla — también los que
  // siguen en cola, que ya calculan su neto en vivo. Nada se inventa: un viaje
  // sin pesar suma 0, y si hay alguno, la línea de abajo lo dice para que el
  // listero no crea que ese total incluye todo.
  const misTons = useMemo(() => {
    let kg = 0, pesados = 0, sinPeso = 0;
    for (const r of misViajesFiltrados) {
      const n = r.pesoNetoKg ?? netoDe(r.pesoBrutoKg, r.pesoTaraKg);
      if (n != null && n > 0) { kg += n; pesados += 1; } else { sinPeso += 1; }
    }
    return { kg, pesados, sinPeso };
  }, [misViajesFiltrados]);
  // ⚠️ Las insignias usan estos contadores, NO `queuedItems.length` crudo. Los
  //    crudos incluyen viajes que ya llegaron al servidor y todavía no salieron
  //    de la cola, así que la insignia decía «1 sin subir» mientras el título de
  //    la lista ya no lo contaba — la misma contradicción que el contador vino a
  //    eliminar.
  const pendientesVisibles = useMemo(() => misViajesDisplay.filter((r) => r.queued && !r.stuck).length, [misViajesDisplay]);
  const apartadosVisibles = useMemo(() => misViajesDisplay.filter((r) => r.stuck).length, [misViajesDisplay]);
  // Los viajes en cola NO se filtran por fecha a propósito: esconder uno de
  // anteanoche sería peor (el listero lo daría por perdido). Pero entonces el
  // rótulo "de hoy" mentiría, así que se avisa en el propio título.
  const hayDeOtrosDias = useMemo(
    () => { const hoy = caracasBusinessToday(); return misViajesDisplay.some((r) => jornadaDeFecha(new Date(r.registeredAt)) !== hoy); },
    [misViajesDisplay]);

  /**
   * Guarda el viaje en el teléfono y avisa DICIENDO LA VERDAD sobre si llegó a
   * grabarse. Antes se anunciaba «quedó guardado» sin comprobarlo: si el
   * almacenamiento fallaba, el viaje se veía en pantalla (estaba en memoria) y
   * desaparecía al cerrar la app.
   */
  const guardarEnCola = async (payload: any, clientActionId: string, msgOk: string): Promise<boolean> => {
    const { ok } = await enqueueViaje(payload, clientActionId);
    if (ok) { toast.info(msgOk); return true; }
    toast.error('⚠️ El viaje se ve en pantalla pero NO se pudo guardar en el teléfono. NO cierres la aplicación hasta que suba.');
    return false;
  };

  const doRegistrarViaje = async () => {
    // El guard va en un REF, no en el state: dos toques dentro del mismo frame
    // leen el mismo `registering` del cierre y los dos pasan. Y se toma ANTES
    // del `confirm`, que es donde estaba la ventana ancha de verdad — mientras
    // el modal se monta, el botón seguía habilitado.
    if (!selectedTruck || registeringRef.current) return;
    registeringRef.current = true;
    setRegistering(true);
    try {
      if (!uid) { toast.error('Tu sesión todavía no está lista. Espera unos segundos y vuelve a intentar.'); return; }

      // ── OPERACIÓN OBLIGATORIA (27-nov-2026): Miyamoto o TFI sin excepción
      const opEfectivaCheck = resolverProyectoOperacionDeRegistro({
        elegida: operacionSel,
        obraOperacion: miObraId ? obras.find((o) => o.id === miObraId)?.proyecto_operacion : null,
      });
      const motivoOp = motivoOperacionInvalida(opEfectivaCheck, 'registrar');
      if (motivoOp) { toast.error(`⚠️ ${motivoOp}`); return; }
      const matEfectivoCheck = materialSel || sugerirMaterialYSentidoPorOperacion(opEfectivaCheck, materialesActivos).materialId;
      const motivoMat = motivoMaterialInvalido(matEfectivoCheck, materialesActivos.length > 0, 'registrar');
      if (motivoMat) { toast.error(`⚠️ ${motivoMat}`); return; }
      if (!materialSel && matEfectivoCheck) setMaterialSel(matEfectivoCheck);

      // ── EL PESO, PRIMERO (26-sep-2026). Obligatorio con su foto: sin los dos
      //    no hay viaje que registrar, y el aviso sale ANTES de tocar la red.
      //    Salvo que el camión esté marcado «🚫 no pasa por romana»: ese entra
      //    sin peso, con un toque, como antes del cambio.
      const esFueraPeso = selectedTruck.id === FUERA_CATALOGO_ID;
      const infoTara = esFueraPeso ? null : (taras.get(selectedTruck.id) ?? null);
      const exentoDeRomana = infoTara?.exentoRomana === true;
      const taraCat = exentoDeRomana ? null : (infoTara?.pesoTaraKg ?? null);
      const usaTaraManual = !exentoDeRomana && taraCat == null;
      const brutoKg = exentoDeRomana ? 0 : pesoTecleadoAKg(pesoTexto, unidadPeso);
      const taraKg = exentoDeRomana ? 0 : (taraCat ?? pesoTecleadoAKg(taraManualTexto, unidadPeso));
      if (!exentoDeRomana) {
        const motivoPeso = motivoPesoInvalido({ brutoKg, taraKg, fotoLista: !!fotoPeso });
        if (motivoPeso) { toast.error(motivoPeso); return; }
      }
      // El TIPO DE VIAJE elegido, con su tarifa CONGELADA del catálogo de este
      // momento. Sin pastilla marcada = viaje normal (tarifa de zona).
      const tipoElegido = tipoSel ? (tiposActivos.find((t) => t.id === tipoSel) ?? null) : null;
      // ⭐ EL ESTADO NO BLOQUEA NI PREGUNTA (cliente, 31-ago-2026). Acá había un
      //    `confirm` de "este camión figura AVERIADA, ¿de todas formas...?" que
      //    frenaba el registro. Se quitó: el listero está anotando algo que VIO,
      //    y ponerle un obstáculo por una anotación de otro módulo hacía que los
      //    viajes se dejaran de registrar. El estado igual queda CONGELADO en la
      //    fila (`estado_maquina`) para que la jefa lo pueda revisar después, y
      //    se sigue viendo en pantalla antes de tocar el botón.
      const estadoConteo = truckEstadoConteo(selectedTruck);
      const registeredAt = new Date().toISOString(); // capturado AHORA, en el teléfono (necesario offline)
      const shift = caracasNowShift();
      const esFuera = selectedTruck.id === FUERA_CATALOGO_ID;
      let chofer = selectedChofer;
      // Arranca donde lo dejó `onSelectTruck`: si aquella consulta no contestó,
      // esto sigue siendo «no se sabe» mientras no se compruebe otra cosa.
      let choferSinConfirmar = choferIncierto;
      // ⚠️⚠️ ESTA CONSULTA NO PUEDE FRENAR EL REGISTRO, Y ANTES LO FRENABA.
      //
      //    Iba con `await` pelado y ANTES del `if (!isOnline())` de más abajo:
      //    con el wifi del patio (señal sin internet) o un portal cautivo, el
      //    `fetch` se cuelga decenas de segundos con el botón en «Registrando…».
      //    Si el listero se cansaba y cerraba la app, el viaje NO se había
      //    encolado todavía: se perdía entero. Es el único camino del módulo que
      //    pierde el dato antes de tocar el disco, y cae justo en el cambio de
      //    turno, que es cuando más se registra.
      //
      //    Ahora tiene tope de tiempo: si no contesta en 4 segundos se sigue con
      //    el chofer que ya se tenía. Un chofer viejo es un dato imperfecto; un
      //    viaje perdido no se recupera.
      //
      // ⭐ Y AHORA TAMBIÉN SE REINTENTA CUANDO LA PRIMERA CONSULTA NO CONTESTÓ
      //    (02-sep-2026), no solo cuando cambió el turno: al escoger el camión
      //    la pantalla acababa de abrirse y la red podía estar peor que ahora, y
      //    este es el último momento en que el dato todavía se puede averiguar
      //    —después queda congelado en la fila para siempre—.
      //
      // ⚠️ SOLO CON SEÑAL. Sin ella no hay a quién preguntarle, y gastar otros
      //    cuatro segundos antes de encolar es justo la ventana por la que se
      //    pierde un viaje si el listero se cansa y cierra la app.
      if (!esFuera && (shift !== selectedShift || (choferIncierto && isOnline()))) {
        // ⚠️ El tope sigue devolviendo el chofer que YA SE TENÍA —un dato viejo
        //    es mejor que ninguno—, pero ahora deja constancia de que ganó ÉL y
        //    no la consulta. Sin esa marca, «no contestó» y «contestó que este
        //    camión no tiene chofer» son el mismo `null`, y el viaje se guardaba
        //    con el chofer vacío como si fuera un hecho comprobado.
        let vencioElTope = false;
        try {
          chofer = await Promise.race([
            resolveChoferActual(selectedTruck.id, shift),
            new Promise<string | null>((resolver) => {
              // `r` no es el `resolve` pelado: anota el vencimiento antes de
              // devolver lo que ya se tenía.
              const r = (v: string | null) => { vencioElTope = true; resolver(v); };
              setTimeout(() => r(selectedChofer), TOPE_CHOFER_MS);
            }),
          ]);
        } catch {
          // Que la consulta reviente no puede tumbar el registro: se trata igual
          // que si no hubiera contestado.
          chofer = selectedChofer;
          vencioElTope = true;
        }
        choferSinConfirmar = vencioElTope;
        // Si esta vez SÍ contestó, la pantalla deja de estar en duda: el listero
        // ve el nombre y el próximo toque no vuelve a gastar el tope entero.
        if (!vencioElTope && choferIncierto) { setChoferIncierto(false); setSelectedChofer(chofer); }
      }
      // 🧑‍🔧 El responsable se CONGELA con la fecha REAL del viaje (no con now()):
      //    si el teléfono está offline y sincroniza horas después, debe quedar
      //    quien correspondía cuando se registró, no el de ahora. Viajes viejos
      //    o fuera de catálogo caen en «Sin responsable», sin inventar nada.
      const respCongelado = responsableCongeladoParaViaje(
        asignacionesResponsables, catalogoResponsables,
        esFuera ? null : selectedTruck.id, registeredAt
      );
      const payload = {
        // ⭐ Fuera de catálogo: SIN id de máquina. Ese es todo el punto — el camión
        // existe únicamente como texto en esta fila. La BD lo exige con el CHECK
        // `cv_fuera_catalogo_coherente`.
        machineryId: esFuera ? null : selectedTruck.id,
        machineCode: selectedTruck.code,
        fueraCatalogo: esFuera,
        camionRef: esFuera ? (fcRef.trim() || null) : null,
        listeroId: uid,
        listeroName,
        choferName: chofer,
        responsableId: respCongelado.id,
        responsableNombre: respCongelado.nombre,
        shift,
        estadoMaquina: estadoConteo,
        // ⭐ QUE SE VEA QUE NO SE PUDO AVERIGUAR EL CHOFER. Es la única forma de
        //    que la duda viaje con la fila hasta el reporte: sin la marca, este
        //    viaje se lee exactamente igual que el de un camión que de verdad no
        //    tiene chofer asignado, y nadie sabe cuál hay que ir a completar.
        note: (choferSinConfirmar ? MARCA_CHOFER_SIN_CONFIRMAR : null) as string | null,
        registeredAt,
        // ⭐ LA OBRA SE CONGELA ACÁ, al registrar, y no se vuelve a mirar. Si el
        //    reporte leyera la obra que tiene el listero HOY, moverlo de obra
        //    cambiaría sus viajes de agosto de sitio y un reporte ya entregado
        //    dejaría de cuadrar. Se graban las dos cosas —id y nombre— porque el
        //    nombre sobrevive a que la obra se borre del catálogo.
        ...obraParaGrabar(miObraId, obras),
        // ⭐ Y LA PLACA Y LA EMPRESA POR LO MISMO (12-sep-2026, la ticketera). El
        //    ticket impreso queda firmado en el CDT con esa placa; si el reporte
        //    la resolviera del catálogo, corregirle la placa al camión mañana
        //    haría que una reimpresión no coincida con el papel firmado.
        //    Un camión fuera de catálogo no tiene ficha: ahí la seña que anotó
        //    el listero es lo único que hay, y es mejor que nada.
        ...datosDelCamion(esFuera ? null : selectedTruck, esFuera ? fcRef.trim() : ''),
        // ⭐ EL PESO, CONGELADO COMO LA PLACA. La tara que se graba es la de
        //    ESTE momento; el neto lo calcula la base. La foto va como data-url
        //    y se sube justo antes del insert (con señal ya; sin señal, cuando
        //    la cola vacíe) — ver `subirFotoRomana` en camionViajes.ts.
        pesoBrutoKg: exentoDeRomana ? null : brutoKg,
        pesoTaraKg: exentoDeRomana ? null : taraKg,
        taraManual: usaTaraManual,
        taraManualNombre: usaTaraManual ? listeroName : null,
        pesoFotoDataUrl: exentoDeRomana ? null : fotoPeso,
        // ⭐ EL TIPO, CONGELADO: nombre y tarifa del catálogo AHORA. Cambiar el
        //    precio del tipo la semana que viene no toca este viaje.
        tipoViajeId: tipoElegido?.id ?? null,
        tipoViajeNombre: tipoElegido?.nombre ?? null,
        tipoViajeTarifa: tipoElegido?.tarifaUsd ?? null,
        tipoViajeUnidad: tipoElegido?.unidad ?? null,
        // ⭐ EL FRENTE, CONGELADO: la asignación que este camión tiene HOY.
        //    Reasignarlo mañana no toca este viaje; un camión sin asignación
        //    registra sin frente (se le puede poner después en ✏️ Editar).
        ...frenteParaGrabar(esFuera ? null : selectedTruck.id),
        sentido: sentidoSel,
        materialId: matEfectivoCheck ? (materialesActivos.find((m) => m.id === matEfectivoCheck)?.id ?? null) : null,
        materialNombre: matEfectivoCheck ? (materialesActivos.find((m) => m.id === matEfectivoCheck)?.nombre ?? null) : null,
        proyectoOperacion: resolverProyectoOperacionDeRegistro({
          elegida: operacionSel,
          obraOperacion: miObraId ? obras.find((o) => o.id === miObraId)?.proyecto_operacion : null,
          responsableNombre: respCongelado.nombre,
          formatoNombre: resolverFormatoParaListero(formatosTique, asignacionesFormatos, uid)?.nombre,
        }),
      };

      // ⭐ UNA sola clave para el intento con señal Y para todos sus reintentos
      //    desde la cola. Sin esto, encolar tras un fallo duplicaría el viaje
      //    cuando el insert sí entró y se perdió la respuesta.
      //
      // ⭐⭐ Y LA CLAVE SALE DE LA INTENCIÓN, NO DEL RELOJ (02-sep-2026).
      //    `nuevoClientActionId()` la armaba con `Date.now()` + azar: NUEVA EN
      //    CADA TOQUE. Así el índice único de `client_action_id` solo servía
      //    para los reintentos del propio código —que sí reusan la clave— y no
      //    para lo que de verdad pasa en el patio: el listero toca dos veces
      //    porque «no pasó nada» y quedan DOS viajes de verdad, sin aviso.
      //    Con la clave estable el segundo toque rebota con un 23505, que este
      //    mismo flujo ya lee unas líneas más abajo como «ese viaje ya estaba» y
      //    responde en verde. Eso es lo correcto: el viaje SÍ quedó registrado.
      //
      // ⚠️ Si le faltara algún dato, `claveViajeEstable` devuelve cadena vacía y
      //    se cae en la de siempre: una clave a medias podría chocar con la de
      //    OTRO viaje legítimo y hacerlo desaparecer en silencio, que es mucho
      //    peor que el duplicado que estamos evitando.
      const clientActionId = claveViajeEstable({
        identidadCamion: identidadParaClave(selectedTruck),
        listeroId: uid,
        registeredAtISO: registeredAt,
      }) || nuevoClientActionId();

      if (!isOnline()) {
        if (await guardarEnCola(payload, clientActionId,
          'Sin señal: el viaje quedó guardado en el teléfono (con su foto) y se sube solo al recuperar conexión.')) limpiarPeso();
        return;
      }

      const { error } = await registrarViaje({ ...payload, clientActionId, origen: 'campo' });
      if (!error) {
        toast.success(exentoDeRomana
          ? `Viaje de ${selectedTruck.code} registrado (no pasa por romana).`
          : `Viaje de ${selectedTruck.code} registrado · neto ${kgTexto(brutoKg - taraKg)}.`);
        limpiarPeso();
        loadMisViajes();
        return;
      }

      // ⭐ DE ACÁ PARA ABAJO EL VIAJE NO SE DESCARTA NUNCA.
      //
      // El duplicado es la ÚNICA salida sin cola, y significa que el insert ya
      // entró y se perdió la respuesta: encolarlo sí lo duplicaría de verdad.
      if (accionTrasFalloConSenal(error) === 'ya_estaba') {
        toast.success(`Viaje de ${selectedTruck.code} registrado.`);
        limpiarPeso();
        loadMisViajes();
        return;
      }

      // Todo lo demás va a la cola, incluso un error de datos. Antes acá había
      // un `toast.error(error); return;` y el viaje se perdía para siempre: el
      // wifi del patio da señal sin internet a cada rato, y `isOnline()` es
      // optimista por diseño (en web es solo `navigator.onLine`).
      if (await guardarEnCola(payload, clientActionId,
        `No se pudo subir (${motivoLegible(error)}). El viaje quedó guardado en el teléfono y se reintenta solo.`)) limpiarPeso();
    } finally {
      registeringRef.current = false;
      setRegistering(false);
    }
  };

  // ── Editar un viaje (compartido: el listero solo la HORA de lo suyo dentro de
  //    su jornada; la jefa/full TODO —fecha, hora, chofer y listero— sobre
  //    cualquier viaje de cualquier día, sin esa restricción). ───────────────
  //
  // ⚠️ El camión NO se puede cambiar acá a propósito: cambiarle el camión a un
  //    viaje no es corregirlo, es otro viaje. Para eso se borra este y se carga
  //    el bueno, y así la auditoría conserva las dos cosas por separado.
  const [editing, setEditing] = useState<
    // `peso` es el BRUTO en Kg como texto (26-sep-2026) y `tara` es la TARA
    // CONGELADA de ese viaje (27-sep-2026, pedido: «por si cargaron mal la
    // tara»): solo los toca la jefa, y solo en viajes que YA traen peso (a uno
    // viejo no se le inventa). `tipoId` es el TIPO DE VIAJE ('' = normal) y
    // `frenteIdEdit` el FRENTE DE TRABAJO ('' = sin frente, 28-sep-2026).
    { id: string; fecha: string; hh: string; mm: string; chofer: string; listeroId: string; ubicacionId: string; peso: string; tara: string; tipoId: string; frenteIdEdit: string; sentido: SentidoViaje | null; materialId: string; proyectoOperacion: ProyectoOperacion | null } | null
  >(null);
  // Filas del rango filtrado de la jefa (declarado acá arriba para que `findRow`
  // pueda buscar en ambas listas — la carga/estado completo del panel de la
  // jefa vive más abajo, junto al resto de sus filtros).
  const [rangeRows, setRangeRows] = useState<CamionViajeRow[]>([]);
  const findRow = (id: string): CamionViajeRow | null =>
    misViajes.find((r) => r.id === id) ?? rangeRows.find((r) => r.id === id) ?? null;

  // Los listeros a los que la jefa le puede atribuir un viaje (al cargarlo a
  // mano o al reasignarlo). Se leen con nivel escritura o full (13-oct-2026:
  // con escritura también se mueven listeros de obra) — pero NUNCA en el
  // teléfono de un listero: a él no le hace falta y sería una consulta de más.
  const [listeros, setListeros] = useState<ListeroConRol[]>([]);
  const [listerosRecarga, setListerosRecarga] = useState(0);

  // 🚦 ¿Puedo cambiar el estado del camión? (19-oct-2026). El full siempre; el
  // listero solo si el full le otorgó el permiso (viajes_estado_permisos).
  const [permisoEstado, setPermisoEstado] = useState(false);
  useEffect(() => {
    if (!uid || !canWrite) return;
    let vivo = true;
    leerPermisoEstado(uid).then((p) => { if (vivo) setPermisoEstado(p); }).catch(() => {});
    return () => { vivo = false; };
  }, [uid, canWrite]);
  const puedoCambiarEstado = canFull || permisoEstado;
  const [estadoPanel, setEstadoPanel] = useState(false);
  const [estadoMotivo, setEstadoMotivo] = useState('');
  const [estadoBusy, setEstadoBusy] = useState(false);
  const aplicarEstado = async (estado: EstadoBasico) => {
    if (!selectedTruck || selectedTruck.id === FUERA_CATALOGO_ID || estadoBusy) return;
    const meta = ESTADO_BASICO_META[estado];
    if (meta.necesitaMotivo && !estadoMotivo.trim()) { toast.error(`Escribe el motivo de ${meta.label.toLowerCase()}.`); return; }
    setEstadoBusy(true);
    const r = await cambiarEstadoCamion(selectedTruck.id, estado, estadoMotivo, { id: uid || null, nombre: fullName || listeroName || null });
    setEstadoBusy(false);
    if (r.error) { toast.error(r.error); return; }
    setEstadoPanel(false); setEstadoMotivo('');
    toast.success(`${meta.icon} ${selectedTruck.code}: ${meta.label}. ${r.detalle ?? ''}`.trim());
    // El tiempo real no escucha maintenance_requests: refrescamos a mano para
    // que la pastilla del estado diga lo nuevo de una vez.
    loadTrucks();
  };

  // 🚦 Cambio de estado a uno, varios o todos los camiones (pedido 23-oct-2026)
  const [masivoOpen, setMasivoOpen] = useState(false);
  const [masivoSelectedIds, setMasivoSelectedIds] = useState<Set<string>>(new Set());
  const [masivoQuery, setMasivoQuery] = useState('');
  const [masivoEstado, setMasivoEstado] = useState<EstadoBasico>('operativo');
  const [masivoMotivo, setMasivoMotivo] = useState('');
  const [masivoBusy, setMasivoBusy] = useState(false);
  const [masivoProgreso, setMasivoProgreso] = useState<string | null>(null);

  const masivoFilteredTrucks = useMemo(() => {
    const list = trucksSeleccionables.filter((t) => t.id !== FUERA_CATALOGO_ID);
    const q = norm(masivoQuery);
    if (!q) return list;
    return list.filter((t) => {
      return (
        norm(t.code).includes(q) ||
        (t.plate && norm(t.plate).includes(q)) ||
        (t.marca && norm(t.marca).includes(q)) ||
        (t.modelo && norm(t.modelo).includes(q)) ||
        (t.serial && norm(t.serial).includes(q)) ||
        (t.companyName && norm(t.companyName).includes(q))
      );
    });
  }, [trucksSeleccionables, masivoQuery]);

  const toggleSelectMasivo = (id: string) => {
    setMasivoSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const seleccionarTodosMasivo = () => {
    setMasivoSelectedIds(new Set(masivoFilteredTrucks.map((t) => t.id)));
  };

  const deseleccionarTodosMasivo = () => {
    setMasivoSelectedIds(new Set());
  };

  const aplicarMasivoEstado = async () => {
    if (masivoSelectedIds.size === 0) {
      toast.error('Selecciona al menos un camión para cambiarle el estado.');
      return;
    }
    const meta = ESTADO_BASICO_META[masivoEstado];
    if (meta.necesitaMotivo && !masivoMotivo.trim()) {
      toast.error(`Escribe el motivo de ${meta.label.toLowerCase()} (obligatorio).`);
      return;
    }
    setMasivoBusy(true);
    const total = masivoSelectedIds.size;
    let exitos = 0;
    const errores: string[] = [];

    const idsArray = Array.from(masivoSelectedIds);
    for (let i = 0; i < idsArray.length; i++) {
      const id = idsArray[i];
      setMasivoProgreso(`Actualizando ${i + 1} de ${total}…`);
      const r = await cambiarEstadoCamion(id, masivoEstado, masivoMotivo, {
        id: uid || null,
        nombre: fullName || listeroName || null,
      });
      if (r.error) {
        const truckObj = truckById.get(id);
        errores.push(`${truckObj?.code || 'Camión'}: ${r.error}`);
      } else {
        exitos++;
      }
    }

    setMasivoBusy(false);
    setMasivoProgreso(null);
    loadTrucks();

    if (exitos > 0) {
      toast.success(`${meta.icon} Se actualizó el estado a ${meta.label} en ${exitos} camión(es).`);
    }
    if (errores.length > 0) {
      toast.error(`Hubo problemas con ${errores.length} camión(es):\n${errores.slice(0, 3).join('\n')}`);
    }
    if (exitos > 0 && errores.length === 0) {
      setMasivoOpen(false);
      setMasivoSelectedIds(new Set());
      setMasivoMotivo('');
    }
  };
  useEffect(() => {
    if (!canWrite || soyListero) return;
    let vivo = true;
    listListeros()
      .then((l) => { if (vivo) setListeros(l); })
      // No bloquea nada: sin la lista, la carga manual queda a nombre de quien
      // la hace (que es el valor por defecto de todos modos).
      .catch((e: any) => console.warn('[viajes] no se pudo leer la lista de listeros:', String(e?.message ?? e)));
    return () => { vivo = false; };
  }, [canWrite, soyListero, listerosRecarga]);

  /**
   * Solo los que tienen el ROL de listero, para «Listeros y su obra» (13-sep-2026).
   *
   * Pedido del cliente. Antes salía ahí todo el que tenía acceso al módulo, y
   * administradores o almacenistas con permiso aparecían como listeros sin obra.
   *
   * ⚠️ SOLO para esa lista. La carga a mano y «Lo registró» siguen usando `listeros`
   *    completa: un viaje que ya registró alguien sin el rol tiene que seguir
   *    mostrando a quién pertenece.
   */
  const listerosDeRol = useMemo(() => listeros.filter((l) => l.esListero), [listeros]);
  const listerosParaTicket = useMemo(() => (listerosDeRol.length > 0 ? listerosDeRol : listeros), [listerosDeRol, listeros]);

  // ── EL CATÁLOGO DE OBRAS ───────────────────────────────────────────────────
  // Lo lee TODO EL MUNDO, no solo quien administra: el listero necesita saber en
  // qué obra está para que su viaje se grabe con ella. Es una tabla diminuta —
  // una fila por obra— así que traerla entera no cuesta nada.
  //
  // ⚠️ `errorObras` guarda el fallo en vez de tragárselo. Mientras el `.sql` no
  //    se haya corrido, esta tabla NO EXISTE, y una lista vacía en silencio se
  //    lee igual que «todavía no han creado ninguna obra»: nadie sabría que lo
  //    que falta es correr el SQL.
  const { data: obrasRaw, error: errorObras, refetch: recargarObras } = useTable<UbicacionObra>('ubicaciones_obra', { orderBy: 'nombre' });
  const faltaSqlObras = !!errorObras && /does not exist|schema cache|could not find the (table|column)/i.test(errorObras);
  const obras = useMemo(() => ordenarUbicaciones(obrasRaw ?? []), [obrasRaw]);
  const obrasActivas = useMemo(() => obras.filter((o) => o.active), [obras]);
  const obraPorId = useMemo(() => new Map(obras.map((o) => [o.id, o])), [obras]);
  /**
   * La obra del listero que está usando la pantalla AHORA MISMO. Es lo que se
   * graba en cada viaje que registre.
   *
   * Se lee de su propio perfil y no de la lista de listeros: esa lista solo se
   * carga con nivel `full`, y el listero raso —que es justamente quien registra
   * los viajes— no la tiene. Sacándola de ahí, sus viajes saldrían todos sin
   * obra y el reporte por obra no serviría para nada.
   */
  const [miObraId, setMiObraId] = useState<string | null>(null);
  const [miCdtAbierto, setMiCdtAbierto] = useState(false);
  const [cambiandoCdt, setCambiandoCdt] = useState(false);
  useEffect(() => {
    if (!uid) { setMiObraId(null); return; }
    let vivo = true;
    supabase.from('profiles').select('ubicacion_id').eq('id', uid).maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return;
        // Sin SQL corrido la columna no existe: se sigue sin obra, y el viaje se
        // registra igual. Es preferible un viaje sin obra a un viaje perdido.
        if (error) { setMiObraId(null); return; }
        setMiObraId((data as any)?.ubicacion_id ?? null);
      });
    return () => { vivo = false; };
  }, [uid, listerosRecarga, obrasRaw]);

  const seleccionarMiCdt = async (obraId: string) => {
    setMiObraId(obraId);
    setMiCdtAbierto(false);
    const obra = obras.find((o) => o.id === obraId);
    if (obra?.proyecto_operacion) {
      cambiarOperacionSel(proyectoOperacionValido(obra.proyecto_operacion));
    }
    if (uid) {
      setCambiandoCdt(true);
      const res = await cambiarMiCdtListero(uid, obraId);
      setCambiandoCdt(false);
      if (res.error) toast.error(res.error);
      else toast.success(`📍 CDT cambiado a ${obra?.nombre || 'sin ubicación'} para los próximos viajes.`);
    }
  };

  const isEditableByListero = (row: CamionViajeRow): boolean => {
    // ⭐ FULL PRIMERO (27-sep-2026): el «¿es tuyo?» iba ANTES que el «¿tiene
    //    full?», así que quien tiene control total (admin incluido) no veía el
    //    botón de editar en los viajes de OTRO listero dentro de esta lista —
    //    justo lo contrario de lo que documenta el comentario de abajo.
    if (canFull) return true;
    if (row.listeroId !== uid) return false;
    // ⭐ CON ACCESO FULL NO HAY HORA DE CIERRE (02-sep-2026).
    //
    //    La regla de «solo dentro de tu jornada» existe para el LISTERO: él
    //    corrige la hora de un viaje que acaba de dar, y dejarlo tocar días
    //    viejos sería darle una manera silenciosa de sacar trabajo de la jornada
    //    que se le está revisando. Pero a quien tiene full le llegaba tarde justo
    //    cuando más falta hace: a las 7:01am ya no se podía corregir la noche que
    //    acababa de terminar, y la corrección de la madrugada se hace POR LA
    //    MAÑANA. En el panel de la jefa esto ya se podía; en su propia lista de
    //    «mis viajes de hoy», no — la misma persona con dos reglas distintas.
    //
    //    No queda invisible: la edición excepcional deja rastro en Auditoría.
    //    Ver `saveEdit` y `requiereRastroDeEdicion`. (El `return true` de full
    //    vive arriba del todo desde el 27-sep-2026.)
    const { startMs, endMs } = currentJornadaWindow();
    const t = new Date(row.registeredAt).getTime();
    return t >= startMs && t < endMs;
  };

  const startEdit = (row: CamionViajeRow) => {
    const p = caracasParts(new Date(row.registeredAt));
    setEditing({
      id: row.id,
      // ⭐ La JORNADA, no la fecha de calendario: es el "día" con el que trabaja
      //    todo el módulo (7am a 7am). Un viaje de las 2am pertenece al día
      //    ANTERIOR del calendario, y mostrar el del calendario haría que la
      //    jefa "corrigiera" un día que en realidad estaba bien.
      fecha: jornadaDeFecha(new Date(row.registeredAt)),
      hh: pad2(p.hour),
      mm: pad2(p.minute),
      chofer: row.choferName ?? '',
      listeroId: row.listeroId,
      ubicacionId: row.ubicacionId ?? '',
      peso: row.pesoBrutoKg != null ? String(row.pesoBrutoKg) : '',
      tara: row.pesoTaraKg != null ? String(row.pesoTaraKg) : '',
      tipoId: row.tipoViajeId ?? '',
      frenteIdEdit: row.frenteId ?? '',
      sentido: row.sentido ?? null,
      materialId: row.materialId ?? '',
      proyectoOperacion: row.proyectoOperacion ?? null,
    });
  };
  const cancelEdit = () => setEditing(null);
  // Mismo motivo que `registeringRef` y `borrandoRef`: el state no cambia hasta
  // el próximo render, así que dos toques dentro del mismo frame leen los dos el
  // mismo cierre y pasan los dos. Acá la ventana ancha es el `confirm` de "esto
  // cambia de día/turno": mientras el modal se monta, el botón Guardar sigue
  // habilitado — dos toques ahí eran DOS updates y DOS filas de auditoría.
  const guardandoEdicionRef = useRef(false);
  // El ref es el que FRENA (se lee y se escribe sin esperar al re-render, que es
  // lo que hace falta contra el doble toque). Este estado es solo para que se
  // VEA: sin el, el boton no cambiaba nada en pantalla y quien tocaba dos veces
  // no tenia forma de saber que el primer toque habia contado.
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const saveEdit = async () => {
    if (!editing || guardandoEdicionRef.current) return;
    guardandoEdicionRef.current = true;
    setGuardandoEdicion(true);
    try {
      const row = findRow(editing.id);
      if (!row) { setEditing(null); return; }
      const { hh, mm } = normalizarHora(editing.hh, editing.mm);
      // El listero solo mueve la HORA: la jornada que se manda es la que ya tenía
      // el viaje. La jefa sí puede haber cambiado el día en el selector.
      const jornada = canFull ? editing.fecha : jornadaDeFecha(new Date(row.registeredAt));
      // ⭐ NO SE PUEDE MANDAR UN VIAJE AL FUTURO, ni por acá. La carga manual ya lo
      //    prohíbe; sin esto se prohibía por una puerta y se permitía por la otra,
      //    y un viaje con fecha de mañana envenena la alerta de "camión sin viaje"
      //    (le da horas negativas y ese camión no vuelve a salir en la lista).
      if (canFull && jornada > caracasBusinessToday()) {
        toast.error('Esa fecha todavía no llega. Un viaje no puede quedar en el futuro.');
        return;
      }
      const newIso = isoDeJornadaHora(jornada, hh, mm);

      // ⚠️ Cambiar fecha u hora puede MUDAR EL VIAJE DE DÍA o DE TURNO sin que
      //    nadie lo pida (el corte del negocio son las 7am, y el turno las 7pm).
      //    No se bloquea —a veces es justo lo que se quiere corregir— pero se
      //    pregunta antes, porque si no el viaje se "desaparece" de la lista al
      //    guardar y no hay manera de entender por qué. Ver `viajesEdicion.ts`.
      //
      // ⚠️ Se compara POR MINUTO, no por instante: el viaje de campo trae segundos
      //    y el formulario solo llega al minuto, así que comparar los instantes
      //    daba "cambió" SIEMPRE y abrir/guardar sin tocar nada movía el viaje.
      const cambioDeInstante = !mismoMinuto(newIso, row.registeredAt);
      if (cambioDeInstante) {
        const avisos = avisosDeCambio(row.registeredAt, newIso);
        if (avisos.length > 0) {
          const ok = await confirm(`${avisos.join('\n\n')}\n\n¿Lo dejas así?`);
          if (!ok) return;
        }
      }

      const cambios: Parameters<typeof editarViaje>[1] = {};
      // Qué cambió, en palabras, para el rastro de Auditoría. Se arma con LO
      // MISMO que decide qué se manda a la base: si algún día divergen, la
      // bitácora contaría una historia distinta de la que quedó en la fila.
      const queCambio: string[] = [];
      if (cambioDeInstante) { cambios.registeredAtISO = newIso; queCambio.push('hora'); }
      if (canFull) {
        const choferNuevo = editing.chofer.trim() || null;
        if (choferNuevo !== (row.choferName ?? null)) {
          cambios.choferName = choferNuevo;
          queCambio.push(`chofer: ${row.choferName || 'sin chofer'} → ${choferNuevo || 'sin chofer'}`);
        }
        if (editing.listeroId && editing.listeroId !== row.listeroId) {
          const nuevo = listeros.find((l) => l.id === editing.listeroId);
          // Sin nombre no se reasigna: `listero_name` es lo que sale en el reporte
          // y dejarlo desactualizado mostraría al listero VIEJO con el id del nuevo.
          if (!nuevo) { toast.error('No se pudo identificar a ese listero. Refresca la pantalla.'); return; }
          const ok = await confirm(`El viaje va a quedar a nombre de ${nuevo.full_name} en vez de ${row.listeroName}. Deja de contar para uno y cuenta para el otro en el resumen por listero. ¿Lo cambias?`);
          if (!ok) return;
          cambios.listeroId = nuevo.id;
          cambios.listeroName = nuevo.full_name;
          queCambio.push(`lo registró: ${row.listeroName} → ${nuevo.full_name}`);
        }
        // ⭐ CDT DE ESTE VIAJE (16-sep-2026). Cambia SOLO esta fila: los demás viajes
        //    del camión o del listero no se tocan, y lo ya registrado sigue igual.
        //    La base pone el nombre y la zona de pago del CDT nuevo, y rechaza el
        //    cambio si no viene de quien tiene permiso completo.
        if (editing.ubicacionId && editing.ubicacionId !== (row.ubicacionId ?? '')) {
          const obra = obraPorId.get(editing.ubicacionId);
          if (!obra) { toast.error('Ese CDT ya no existe. Refresca la pantalla.'); return; }
          const ok = await confirm(`${avisoCambioCdt(row.ubicacionNombre, obra)}\n\n¿Lo cambias?`);
          if (!ok) return;
          cambios.ubicacionId = obra.id;
          queCambio.push(`CDT: ${row.ubicacionNombre || SIN_UBICACION_LABEL} → ${obra.nombre}`);
        }
        // ⚖️ CORREGIR EL PESO BRUTO (26-sep-2026) Y LA TARA (27-sep-2026,
        //    pedido: «por si cargaron mal la tara»). Solo en viajes que YA
        //    traen peso — con UNA excepción (28-sep-2026, a pedido): a un
        //    viaje CARGADO A MANO sin peso se le puede AGREGAR, porque la
        //    oficina lo cuadra con el papel de la romana en la mano. A uno
        //    del patio sin peso se le sigue sin inventar. El neto lo
        //    recalcula la base sola, y las dos correcciones se validan ENTRE
        //    SÍ: tocadas ambas, el candado bruto > tara mira los números nuevos.
        const agregandoPeso = row.origen === 'manual' && row.pesoBrutoKg == null;
        if (agregandoPeso && (editing.peso.trim() !== '' || editing.tara.trim() !== '')) {
          const brutoNuevo = pesoTecleadoAKg(editing.peso, 'kg');
          const taraNueva = pesoTecleadoAKg(editing.tara, 'kg');
          if (!(brutoNuevo > 0) || !(taraNueva > 0)) {
            toast.error('Para agregarle el peso van LOS DOS números: bruto y tara (en Kg).'); return;
          }
          if (brutoNuevo <= taraNueva) {
            toast.error(`El bruto (${kgTexto(brutoNuevo)}) tiene que superar la tara (${kgTexto(taraNueva)}).`); return;
          }
          cambios.pesoBrutoKg = brutoNuevo;
          cambios.pesoTaraKg = taraNueva;
          // La tecleó una persona: misma marca «✍️ tara manual» del registro.
          cambios.taraManual = true;
          cambios.taraManualNombre = listeroName || null;
          queCambio.push(`peso agregado: bruto ${kgTexto(brutoNuevo)} · tara ${kgTexto(taraNueva)}`);
        }
        const taraFinal = row.pesoTaraKg != null && editing.tara.trim() !== ''
          ? pesoTecleadoAKg(editing.tara, 'kg') : row.pesoTaraKg;
        if (row.pesoBrutoKg != null && editing.peso.trim() !== '') {
          const kgNuevo = pesoTecleadoAKg(editing.peso, 'kg');
          if (kgNuevo !== row.pesoBrutoKg) {
            if (kgNuevo <= 0) { toast.error('El peso bruto tiene que ser mayor que cero.'); return; }
            if (taraFinal != null && taraFinal > 0 && kgNuevo <= taraFinal) {
              toast.error(`El bruto tiene que superar la tara de este viaje (${kgTexto(taraFinal)}).`);
              return;
            }
            cambios.pesoBrutoKg = kgNuevo;
            queCambio.push(`peso bruto: ${kgTexto(row.pesoBrutoKg)} → ${kgTexto(kgNuevo)}`);
          }
        }
        if (row.pesoTaraKg != null && editing.tara.trim() !== '') {
          const taraNueva = pesoTecleadoAKg(editing.tara, 'kg');
          if (taraNueva !== row.pesoTaraKg) {
            if (taraNueva <= 0) { toast.error('La tara tiene que ser mayor que cero.'); return; }
            const brutoFinal = cambios.pesoBrutoKg ?? row.pesoBrutoKg;
            if (brutoFinal != null && taraNueva >= brutoFinal) {
              toast.error(`La tara (${kgTexto(taraNueva)}) no puede alcanzar el bruto (${kgTexto(brutoFinal)}): el peso a pagar saldría en cero o negativo.`);
              return;
            }
            cambios.pesoTaraKg = taraNueva;
            queCambio.push(`tara: ${kgTexto(row.pesoTaraKg)} → ${kgTexto(taraNueva)}`);
          }
        }
        // 🧾 CORREGIR EL TIPO DE VIAJE (26-sep-2026). Congela el nombre y la
        //    tarifa del catálogo DE AHORA — es una corrección, no un registro
        //    viejo. '' = volverlo viaje normal (tarifa de zona).
        if (editing.tipoId !== (row.tipoViajeId ?? '')) {
          const tipoNuevo = editing.tipoId ? (tipos.find((t) => t.id === editing.tipoId) ?? null) : null;
          if (editing.tipoId && !tipoNuevo) { toast.error('Ese tipo de viaje ya no existe. Refresca la pantalla.'); return; }
          cambios.tipoViaje = tipoNuevo
            ? { id: tipoNuevo.id, nombre: tipoNuevo.nombre, tarifa: tipoNuevo.tarifaUsd, unidad: tipoNuevo.unidad }
            : { id: null, nombre: null, tarifa: null, unidad: null };
          queCambio.push(`tipo de viaje: ${row.tipoViajeNombre || 'normal'} → ${tipoNuevo?.nombre || 'normal'}`);
        }
        // ⛏️ PONER O CORREGIR EL FRENTE (28-sep-2026, pedido: «el histórico
        //    debería poder agregarle frentes a los que ya se hicieron»).
        //    '' = quitárselo. Congela nombre e id, como todo lo demás.
        if (editing.frenteIdEdit !== (row.frenteId ?? '')) {
          const frenteNuevo = editing.frenteIdEdit ? (frentes.find((f) => f.id === editing.frenteIdEdit) ?? null) : null;
          if (editing.frenteIdEdit && !frenteNuevo) { toast.error('Ese frente ya no existe. Refresca la pantalla.'); return; }
          cambios.frente = frenteNuevo
            ? { id: frenteNuevo.id, nombre: frenteNuevo.nombre }
            : { id: null, nombre: null };
          queCambio.push(`frente: ${row.frenteNombre || 'sin frente'} → ${frenteNuevo?.nombre || 'sin frente'}`);
        }
        if (editing.sentido !== (row.sentido ?? null)) {
          cambios.sentido = editing.sentido;
          queCambio.push(`sentido: ${etiquetaSentidoViaje(row.sentido)} → ${etiquetaSentidoViaje(editing.sentido)}`);
        }
        if (editing.materialId !== (row.materialId ?? '')) {
          const matNuevo = editing.materialId ? (materiales.find((m) => m.id === editing.materialId) ?? null) : null;
          cambios.material = matNuevo ? { id: matNuevo.id, nombre: matNuevo.nombre } : { id: null, nombre: null };
          queCambio.push(`material: ${row.materialNombre || 'sin material'} → ${matNuevo?.nombre || 'sin material'}`);
        }
        if (editing.proyectoOperacion !== (row.proyectoOperacion ?? null)) {
          const motivoOpEdit = motivoOperacionInvalida(editing.proyectoOperacion, 'editar');
          if (motivoOpEdit) { toast.error(motivoOpEdit); return; }
          cambios.proyectoOperacion = editing.proyectoOperacion;
          queCambio.push(`operación: ${etiquetaProyectoOperacion(row.proyectoOperacion)} → ${etiquetaProyectoOperacion(editing.proyectoOperacion)}`);
        }
      }
      if (Object.keys(cambios).length === 0) { setEditing(null); return; }

      const { error } = await editarViaje(editing.id, cambios);
      if (error) { toast.error(error); return; }

      // ⭐⭐ RASTRO DE LA EDICIÓN EXCEPCIONAL (02-sep-2026).
      //
      //    Ahora que quien tiene full puede corregir CUALQUIER día, esa puerta no
      //    puede quedar sin testigo: tocar la noche del mes pasado no se parece
      //    en nada a corregirle la hora al viaje que se acaba de dar.
      //
      // ⚠️ PERO SOLO LA EXCEPCIONAL. Las ediciones del día corriente NO escriben
      //    nada desde acá: ya las cubre el trigger `trg_audit` de `camion_viajes`,
      //    y duplicar el rastro llenaría la bitácora de ruido. Es pedido explícito
      //    del cliente: «que no se dañe ni abuse el módulo de auditoría, y que no
      //    se tumbe ni consuma en exceso». Quién decide es `requiereRastroDeEdicion`,
      //    que está probada aparte — acá no se rehace ese criterio.
      //
      // Sin `await` a propósito, igual que en el resto de la app: la bitácora es
      // secundaria y `logAudit` nunca lanza. Que la auditoría vaya lenta no puede
      // dejar a la jefa mirando un botón que no responde.
      // La placa se busca en el catálogo porque NO viaja en la fila del viaje.
      // Sin ella el rastro diría «CAMION VOLTEO TORONTO» y no serviría para
      // identificar cuál de los treinta fue. Para los de fuera de catálogo no hay
      // catálogo que consultar: ahí la seña que anotó el listero es lo único que
      // distingue, y es justo para lo que existe ese campo.
      const camionDeLaFila = row.machineryId ? truckById.get(row.machineryId) : undefined;
      // ⭐ QUIÉN DECIDE NO ES ESTA PANTALLA. `rastroDeEdicion` devuelve `null`
      //    cuando no hay nada que escribir, y ese `null` es toda la protección
      //    contra llenar la bitácora de ruido — pedido del cliente: «que no se
      //    dañe ni abuse el módulo de auditoría». Acá solo se obedece.
      const rastro = rastroDeEdicion({
        registeredAtAntesISO: row.registeredAt,
        registeredAtDespuesISO: cambios.registeredAtISO ?? row.registeredAt,
        ventana: ventanaJornadaEnCurso(),
        huboCambios: queCambio.length > 0,
        machineCode: row.machineCode,
        placa: camionDeLaFila?.plate || camionDeLaFila?.serial || row.camionRef,
        cambios: queCambio,
      });
      // Sin `await` a propósito: la bitácora es secundaria y `logAudit` nunca
      // lanza. Que la auditoría vaya lenta no puede dejar a la jefa mirando un
      // botón que no responde.
      if (rastro) logAudit(rastro.accion as any, 'camion_viajes', editing.id, rastro.detalle);

      // ⛏️ EL FRENTE QUE SE LE PONE A UN VIAJE QUEDA ASIGNADO AL CAMIÓN PARA ESA
      //    JORNADA (29-sep-2026, a pedido: «las máquinas a las que se les coloca
      //    un frente para un viaje deberían tomarlo para esa fecha, y en los
      //    viajes que vienen deberían tomarlo»). Así no hay que repetir la
      //    asignación camión por camión: se corrige un viaje y el resto del día
      //    sale solo.
      //
      // ⚠️ SOLO AL PONER, NUNCA AL QUITAR: quitarle el frente a UN viaje no
      //    significa que el camión no tenga frente ese día, y borrar la
      //    asignación dejaría sin frente a los viajes que vengan después.
      // ⚠️ Y NO TOCA LOS VIAJES YA REGISTRADOS: cada uno guardó el suyo al
      //    grabarse (misma regla que la obra y la placa).
      let avisoFrente = '';
      if (cambios.frente?.id && row.machineryId && !row.fueraCatalogo) {
        const jornadaDelViaje = jornadaDeFecha(new Date(cambios.registeredAtISO ?? row.registeredAt));
        const rAsig = await asignarFrente(jornadaDelViaje, [row.machineryId], cambios.frente.id, uid, fullName || listeroName || null);
        if (rAsig.error) {
          // El viaje YA se corrigió: esto es el extra. Se dice, no se esconde.
          avisoFrente = ` (pero no se pudo dejar asignado el frente para el ${dmy(jornadaDelViaje)}: ${rAsig.error})`;
        } else {
          avisoFrente = ` · ⛏️ ${cambios.frente.nombre} queda asignado a ${row.machineCode} para el ${dmy(jornadaDelViaje)}: los viajes que se registren después lo toman solos.`;
          // Si es la jornada de HOY, el teléfono tiene que verlo YA: si no, el
          // próximo viaje se registraría con la asignación vieja en memoria.
          if (jornadaDelViaje === caracasBusinessToday()) setFrentesRecarga((n) => n + 1);
        }
      }
      if (cambios.frente !== undefined || cambios.registeredAtISO !== undefined) {
        setFrentesRecarga((n) => n + 1);
      }

      setEditing(null);
      toast.success(`Viaje actualizado.${avisoFrente}`);
      loadMisViajes();
      if (canFull) { loadRangeRows(); loadResumen(); }
    } finally {
      guardandoEdicionRef.current = false;
      setGuardandoEdicion(false);
    }
  };

  // Mismo motivo que `registeringRef`: el state no cambia hasta el próximo
  // render. Sin esto, dos toques seguidos en el tacho borraban bien la primera
  // vez y la segunda sacaba un toast ROJO ("ese viaje ya no existe") sobre una
  // operación que SÍ funcionó — la jefa creyendo que algo falló cuando no.
  const borrandoRef = useRef(false);
  const onBorrar = async (row: CamionViajeRow) => {
    if (borrandoRef.current) return;
    const ok = await confirm({
      title: 'Borrar viaje',
      message: `¿Borrar el viaje de ${row.machineCode} de las ${fmtHora(row.registeredAt)}? Esta acción no se puede deshacer.`,
      confirmText: 'Borrar',
      danger: true,
    });
    if (!ok) return;
    borrandoRef.current = true;
    try {
      const { error } = await borrarViaje(row.id);
      if (error) { toast.error(error); return; }
      toast.success('Viaje borrado.');
      loadRangeRows();
      loadResumen();
    } finally {
      borrandoRef.current = false;
    }
  };

  // ── CARGA MANUAL DE VIAJES (nivel full) ──────────────────────────────────
  // Pedido del cliente 31-ago-2026. El botón de registrar de la vista del
  // listero sella `new Date()`: solo sirve para AHORA. Esto es lo que faltaba
  // para poder cuadrar un día pasado — agregar los viajes que no se anotaron.
  //
  // ⚠️ NO TOCA LA MÁQUINA. Escribe filas en `camion_viajes` y nada más: no le
  //    cambia el estado al camión, ni el horómetro, ni le abre jornadas.
  const [cargaTruckId, setCargaTruckId] = useState<string | null>(null);
  const [cargaQuery, setCargaQuery] = useState('');
  const [cargaFecha, setCargaFecha] = useState<string>(() => caracasBusinessToday());
  const [cargaHH, setCargaHH] = useState('08');
  const [cargaMM, setCargaMM] = useState('00');
  const [cargaCantidad, setCargaCantidad] = useState('1');
  const [cargaChofer, setCargaChofer] = useState('');
  // ⚖️ PESO EN LA CARGA MANUAL (28-sep-2026, a pedido). OPCIONAL: vacío, el
  // viaje entra sin peso como siempre. Solo con UN viaje por carga: la tanda
  // separa varios a 5 minutos y un mismo bruto repetido en todos sería
  // inventar la romana. Sin foto: nadie la tomó, y el sistema no la finge.
  const [cargaBrutoTexto, setCargaBrutoTexto] = useState('');
  const [cargaTaraTexto, setCargaTaraTexto] = useState('');
  const [cargaPesoUnidad, setCargaPesoUnidad] = useState<UnidadPeso>('kg');
  const [cargaListeroId, setCargaListeroId] = useState<string>('');
  /** CDT de la carga manual. '' = el del listero a cuyo nombre queda (lo de antes). */
  const [cargaUbicacionId, setCargaUbicacionId] = useState<string>('');
  // ⛏️ FRENTE de la carga manual (28-sep-2026, a pedido: «poder cargarlos a
  // mano»). Al elegir camión y fecha se PROPONE la asignación de esa jornada
  // (si la hubo); lo que se marque a mano manda. null = sin frente.
  const [cargaFrenteId, setCargaFrenteId] = useState<string | null>(null);
  /**
   * 🧾 TARIFA DE LA CARGA MANUAL (07-oct-2026, a pedido: «poder seleccionar las
   * tarifas porque ya no lo veo o no está en la parte de registrar viajes a
   * mano (…) ya sea las tarifas por nombre o tarifas generales»).
   *
   * El registro del patio SÍ tenía el 🧾 Tipo de viaje desde el 26-sep; la carga
   * manual nunca lo tuvo, así que un viaje cargado por la oficina no podía
   * llevar su tarifa con nombre y salía a la tarifa de zona.
   *
   * `null` = TARIFA GENERAL: el viaje no congela precio y se paga con la tarifa
   * que le toque por zona/empresa/grupo/camión ese día — que es «las tarifas
   * generales». Con un tipo elegido, el viaje congela ESA tarifa.
   */
  const [cargaTipoId, setCargaTipoId] = useState<string | null>(null);
  const [cargaSentido, setCargaSentido] = useState<SentidoViaje | null>(null);
  const [cargaMaterialId, setCargaMaterialId] = useState<string | null>(null);
  const [cargaOperacion, setCargaOperacion] = useState<ProyectoOperacion | null>(null);
  /**
   * 💵 «SOLO POR VIAJE» (07-oct-2026, a pedido: «hay camiones que solo cobran
   * por viaje, necesito la opción de colocarle si es solo por viaje»).
   *
   * No es un dato del viaje: es el MODO DE PAGO del camión, que ya existe en
   * `machinery_modo_pago` y vale DESDE una fecha. Marcarlo acá le pone el modo
   * «por viaje» al camión desde la fecha de la carga, para no tener que ir al
   * apartado de pagos a hacerlo aparte.
   *
   * ⚠️ Va APAGADO siempre al abrir: es un cambio que afecta TODO lo que ese
   *    camión cobre desde esa fecha, no solo los viajes de esta tanda.
   */
  const [cargaSoloPorViaje, setCargaSoloPorViaje] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (!cargaTruckId || !/^\d{4}-\d{2}-\d{2}$/.test(cargaFecha)) { setCargaFrenteId(null); return; }
    listAsignacionesFrente(cargaFecha).then((r) => {
      if (!vivo) return;
      const a = r.asignaciones.find((x) => x.machineryId === cargaTruckId);
      setCargaFrenteId(a?.frenteId ?? null);
    });
    return () => { vivo = false; };
  }, [cargaTruckId, cargaFecha]);
  const [cargaBusy, setCargaBusy] = useState(false);
  const cargaBusyRef = useRef(false);

  const cargaTruck = useMemo(
    () => allTrucks.find((t) => t.id === cargaTruckId) ?? catalogoTrucks.find((t) => t.id === cargaTruckId) ?? null,
    [allTrucks, catalogoTrucks, cargaTruckId],
  );
  const cargaTruckIdent = useMemo(() => {
    if (!cargaTruck) return '';
    const parts = [
      cargaTruck.plate ? `Placa ${cargaTruck.plate}` : null,
      cargaTruck.serial && cargaTruck.serial !== cargaTruck.plate ? `Serial ${cargaTruck.serial}` : null,
    ].filter(Boolean);
    return parts.join(' · ');
  }, [cargaTruck]);
  // TODOS los camiones, en cualquier estado, RETIRADAS INCLUIDAS. Acá la regla
  // NO es la misma que la del listero, y es a propósito: `trucksSeleccionables`
  // deja las retiradas fuera de la lista del listero (un camión con "Fin de
  // contrato" no debería ofrecérsele a nadie en el patio), pero la jefa tiene que
  // poder cuadrar un día viejo en el que ese camión SÍ trabajó. Esta es la puerta
  // por la que entra ese caso, y por eso acá no se filtra: si el viaje ocurrió,
  // se carga.
  //
  // Se busca primero en la lista de camiones y después en el catálogo COMPLETO,
  // por el mismo motivo que el buscador del listero (21-ago-2026): la lista se
  // arma mirando si el código dice "volteo"/"volqueta"/"toronto", así que un
  // camión real con otro código nunca saldría. Si un listero ya le registró
  // viajes por la vía de "agregar a mi lista", la jefa tiene que poder
  // completarle el día igual.
  const cargaFiltrados = useMemo(() => {
    const nq = norm(cargaQuery.trim());
    if (!nq) return [] as TruckRow[];
    const coincide = (t: TruckRow) =>
      [t.code, t.plate, t.serial, t.clasificacion, t.marca, t.modelo, t.companyName]
        .some((f) => f != null && norm(String(f)).includes(nq));
    const camiones = allTrucks.filter(coincide);
    const yaEstan = new Set(camiones.map((t) => t.id));
    const delCatalogo = catalogoTrucks.filter((t) => !yaEstan.has(t.id) && coincide(t));
    return [...camiones, ...delCatalogo].slice(0, 25);
  }, [allTrucks, catalogoTrucks, cargaQuery]);

  const doCargarViajes = async () => {
    // ⚠️ EL GUARD SE TOMA ANTES DEL `confirm`, NO DESPUÉS. Mientras el modal se
    //    monta el botón sigue habilitado, y esa —no el guardado— es la ventana
    //    ancha de verdad: dos toques ahí son DOS TANDAS de viajes. Va en un ref
    //    porque el state no cambia hasta el próximo render. Mismo criterio que
    //    `doRegistrarViaje`, que ya tenía este bug y ya lo tiene resuelto así.
    if (cargaBusyRef.current) return;
    cargaBusyRef.current = true;
    setCargaBusy(true);
    try {
      const { hh, mm } = normalizarHora(cargaHH, cargaMM);
      const cantidad = parseInt(cargaCantidad, 10);
      const motivo = validarCargaManual(
        { machineryId: cargaTruckId, fechaISO: cargaFecha, hh, mm, cantidad },
        caracasBusinessToday(),
      );
      if (motivo) { toast.error(motivo); return; }
      if (!cargaTruck) { toast.error('Ese camión ya no está en la lista. Refresca la pantalla.'); return; }
      if (!uid) { toast.error('Tu sesión todavía no está lista. Espera unos segundos y vuelve a intentar.'); return; }
      // 🧾 La tarifa con nombre elegida (null = tarifa general por zona).
      const cargaTipo = cargaTipoId ? (tiposActivos.find((t) => t.id === cargaTipoId) ?? null) : null;

      // ⚖️ EL PESO DE LA CARGA MANUAL (28-sep-2026). Opcional; con reglas:
      // ambos números o ninguno (el neto no existe a medias), bruto > tara
      // (mismo candado de la base), y UN solo viaje por carga — un mismo
      // bruto repetido en una tanda sería inventar la romana.
      const cargaBrutoKg = pesoTecleadoAKg(cargaBrutoTexto, cargaPesoUnidad);
      const taraCatCarga = taras.get(cargaTruck.id)?.pesoTaraKg ?? null;
      const taraTecleada = cargaTaraTexto.trim() !== '';
      const cargaTaraKg = taraTecleada ? pesoTecleadoAKg(cargaTaraTexto, cargaPesoUnidad) : (taraCatCarga ?? 0);
      const conPeso = cargaBrutoKg > 0;
      if (!conPeso && taraTecleada) { toast.error('Tecleaste la tara pero falta el peso bruto: van juntos, o ninguno.'); return; }
      if (conPeso) {
        if (cantidad !== 1) { toast.error('El peso va en UN viaje por carga: cada viaje tiene su propia romana. Carga los demás aparte, cada uno con su peso.'); return; }
        if (!(cargaTaraKg > 0)) { toast.error('Este camión no tiene tara cargada: teclea también la tara para poder poner el peso.'); return; }
        if (cargaBrutoKg <= cargaTaraKg) { toast.error(`El bruto (${kgTexto(cargaBrutoKg)}) no supera la tara (${kgTexto(cargaTaraKg)}): el peso a pagar saldría en cero o negativo.`); return; }
      }
      // La tara es «manual» si la tecleó la oficina o si el catálogo no tenía.
      const cargaTaraManual = conPeso && (taraTecleada || taraCatCarga == null);

      // Por defecto el viaje queda a nombre de quien lo carga. Se puede atribuir a
      // otro listero para que el resumen por listero siga diciendo la verdad.
      const listero = listeros.find((l) => l.id === cargaListeroId) ?? { id: uid, full_name: listeroName };
      // CDT de la tanda: el que se eligió; si no se eligió, el del listero (como antes).
      const obraCarga = obraParaGrabar(cargaUbicacionId || (listeros.find((l) => l.id === listero.id)?.ubicacion_id ?? null), obras);

      // ── OPERACIÓN OBLIGATORIA (27-nov-2026): Miyamoto o TFI sin excepción
      const respPrevCarga = cargaTruckId
        ? responsableCongeladoParaViaje(asignacionesResponsables, catalogoResponsables, cargaTruckId, `${cargaFecha}T12:00:00-04:00`).nombre
        : null;
      const fmtPrevCarga = cargaListeroId
        ? resolverFormatoParaListero(formatosTique, asignacionesFormatos, cargaListeroId)?.nombre
        : null;
      const opCargaEfectiva = resolverProyectoOperacionDeRegistro({
        elegida: cargaOperacion,
        obraOperacion: obraCarga.ubicacionId ? obras.find((o) => o.id === obraCarga.ubicacionId)?.proyecto_operacion : null,
        responsableNombre: respPrevCarga,
        formatoNombre: fmtPrevCarga,
      });
      const motivoOpCarga = motivoOperacionInvalida(opCargaEfectiva, 'cargar');
      if (motivoOpCarga) { toast.error(`⚠️ ${motivoOpCarga}`); return; }
      const matCargaEfectivo = cargaMaterialId || sugerirMaterialYSentidoPorOperacion(opCargaEfectiva, materialesActivos).materialId;
      const motivoMatCarga = motivoMaterialInvalido(matCargaEfectivo, materialesActivos.length > 0, 'cargar');
      if (motivoMatCarga) { toast.error(`⚠️ ${motivoMatCarga}`); return; }

      const horariosPedidos = horariosDeCarga(cargaFecha, hh, mm, cantidad);

      // ⛔ ¿ESOS HORARIOS YA TIENEN VIAJE? (29-sep-2026, reportado por la oficina:
      //    «no las deja registrar viajes a mano, sale ese mensaje y cuando buscan
      //    no sale el viaje»).
      //
      //    La clave anti-duplicado es (camión + listero + minuto) y la carga
      //    manual arranca siempre a la misma hora, así que el SEGUNDO viaje del
      //    día para el mismo camión rebotaba contra el primero — y se anunciaba
      //    en verde como si todo hubiera salido bien. Ahora se mira ANTES, con
      //    las claves que la base ya tiene, y se dice qué está pasando.
      const claveDe = (iso: string) => claveViajeEstable({
        identidadCamion: identidadParaClave(cargaTruck),
        listeroId: listero.id,
        registeredAtISO: iso,
      });
      // Ventana amplia (±1 día) alrededor de la tanda: basta para traer los
      // viajes de ese camión que podrían chocar, y se compara por la clave
      // GUARDADA, no por la hora — así no hay que re-deducir husos ni jornadas.
      const msIni = Date.parse(horariosPedidos[0] ?? '');
      const msFin = Date.parse(horariosPedidos[horariosPedidos.length - 1] ?? '');
      let yaCargadas = new Set<string>();
      if (Number.isFinite(msIni) && Number.isFinite(msFin)) {
        const { rows: deEseCamion, error: errCarga } = await listTodosLosViajes({
          desdeISO: new Date(msIni - 24 * 3600 * 1000).toISOString(),
          hastaExclusivoISO: new Date(msFin + 24 * 3600 * 1000).toISOString(),
          machineryIds: [cargaTruck.id],
        });
        // Si la consulta falla NO se bloquea la carga: se sigue como antes y la
        // base tiene la última palabra. Avisar de un choque que no se pudo
        // comprobar sería peor que no avisar.
        if (!errCarga) yaCargadas = new Set(deEseCamion.map((r) => r.clientActionId).filter(Boolean) as string[]);
      }
      const chocan = horariosOcupados(horariosPedidos, claveDe, yaCargadas);

      // TODOS chocan = no entraría ni uno. Es el caso de «quiero cargarle otro
      // viaje a este camión»: se ofrece correr la tanda al siguiente hueco.
      const todosChocan = chocan.length > 0 && chocan.length === horariosPedidos.length;
      const corrida = todosChocan ? tandaEnElSiguienteHueco(horariosPedidos, claveDe, yaCargadas) : null;
      if (todosChocan && !corrida) {
        toast.error(`${cargaTruck.code} ya tiene viajes de ${listero.full_name} en todas las horas del día. Cambia el listero o la fecha.`);
        return;
      }
      const horarios = corrida ?? horariosPedidos;
      const horaDe = (iso: string) => { const p = caracasParts(new Date(iso)); return `${pad2(p.hour)}:${pad2(p.minute)}`; };
      const avisoChoque = todosChocan && corrida
        ? `\n\n⛔ OJO: ${cargaTruck.code} YA tiene ${chocan.length} viaje(s) de ${listero.full_name} a esa(s) hora(s) (${chocan.map(horaDe).join(', ')}).`
          + `\n\n➡️ Estos ${cantidad} viaje(s) se van a cargar A PARTIR DE LAS ${horaDe(corrida[0])}, que es la primera hora libre.`
          + `\n\n⚠️ Si lo que querías era volver a cargar la MISMA tanda de antes, dale Cancelar: esos viajes ya están y no hace falta repetirlos.`
        : chocan.length > 0
          ? `\n\n⛔ OJO: ${chocan.length} de los ${horariosPedidos.length} horarios YA tienen viaje (${chocan.map(horaDe).join(', ')}). Esos NO se van a duplicar: solo entran los ${horariosPedidos.length - chocan.length} que faltan.`
          : '';

      // ⚠️ Una tanda puede DESBORDARSE a la jornada siguiente (empezar 6:50am y
      //    cargar cuatro deja dos de cada lado de las 7). No se prohíbe, pero se
      //    dice: si no, esos viajes salen en un día que la jefa no eligió y
      //    parecen perdidos.
      const jornadas = jornadasDeCarga(horarios);
      const desborde = jornadas.length > 1
        ? `\n\n⚠️ OJO: la tanda cruza las 7am, así que NO cae toda en el mismo día. Se reparte entre las jornadas del ${jornadas.map(dmy).join(' y del ')}.`
        : '';
      // ⚠️ Mismo problema que el desborde de jornada, pero con las 7pm: una tanda
      //    que arranca a las 6:50pm parte en dos turnos. Como el turno se deduce
      //    de la hora, esos viajes salen en el turno que diga su hora y no en el
      //    que se eligió arriba — hay que decirlo antes de guardar.
      const turnos = turnosDeCarga(horarios);
      const cruceTurno = turnos.length > 1
        ? `\n\n⚠️ OJO: la tanda cruza las 7pm, así que NO cae toda en el mismo turno. Se reparte entre ${turnos.map((t) => `${TURNO_ICONO[t]} ${TURNO_NOMBRE[t].toLowerCase()}`).join(' y ')}.`
        : '';
      const turnoElegido = turnos[0];
      const ok = await confirm({
        title: 'Cargar viajes a mano',
        message:
          `Se van a agregar ${cantidad} viaje(s) al camión ${cargaTruck.code} el ${dmy(cargaFecha)}, ` +
          // La hora que se ANUNCIA es la que de verdad se va a grabar: si la
          // tanda se corrió al siguiente hueco, decir la que se tecleó sería
          // mentirle a quien está confirmando.
          `desde las ${horaDe(horarios[0])}${cantidad > 1 ? ` y cada ${SEPARACION_MIN} minutos` : ''}` +
          `${turnos.length === 1 ? ` (turno de ${TURNO_NOMBRE[turnoElegido].toLowerCase()})` : ''}, ` +
          `a nombre de ${listero.full_name}, en ${obraCarga.ubicacionNombre ? `el CDT «${obraCarga.ubicacionNombre}»` : 'ningún CDT (sin ubicación)'}.` +
          (conPeso ? `\n\n⚖️ Con peso: bruto ${kgTexto(cargaBrutoKg)} − tara ${kgTexto(cargaTaraKg)} = a pagar ${kgTexto(cargaBrutoKg - cargaTaraKg)}${cargaTaraManual ? ' (tara tecleada a mano)' : ' (tara del catálogo)'}. Sin foto: la carga manual no la finge.` : '') +
          (cargaFrenteId ? `\n⛏️ Frente: ${frentes.find((f) => f.id === cargaFrenteId)?.nombre ?? ''}.` : '') +
          `\n\nQuedan marcados como «cargado a mano».${desborde}${cruceTurno}${avisoChoque}`,
        confirmText: todosChocan ? `Cargar desde las ${horaDe(horarios[0])}` : 'Cargar',
      });
      if (!ok) return;

      const nota = notaCargaManual(fullName || '');
      let hechos = 0;      // entraron AHORA
      let yaEstaban = 0;   // rebotaron por clave repetida: ya estaban de antes
      let ultimoError = '';
      for (const iso of horarios) {
        // 🧑‍🔧 Igual congelado que en el patio, con la fecha DE ESTE viaje.
        const respCarga = responsableCongeladoParaViaje(
          asignacionesResponsables, catalogoResponsables, cargaTruck.id, iso
        );
        const { error } = await registrarViaje({
          machineryId: cargaTruck.id,
          machineCode: cargaTruck.code,
          fueraCatalogo: false,
          camionRef: null,
          listeroId: listero.id,
          listeroName: listero.full_name,
          choferName: cargaChofer.trim() || null,
          responsableId: respCarga.id,
          responsableNombre: respCarga.nombre,
          shift: turnoParaGuardar(iso),
          // ⚠️ `null` a propósito: `estado_maquina` es la foto del estado EN EL
          //    MOMENTO del viaje, y de un día pasado no se sabe. Poner el estado
          //    de hoy sería inventarlo.
          estadoMaquina: null,
          note: nota,
          origen: 'manual',
          // ⚖️ El peso, si lo trajeron del papel de la romana (28-sep-2026).
          //    Nulls = sin peso, como siempre fue la carga manual. Sin foto.
          pesoBrutoKg: conPeso ? cargaBrutoKg : null,
          pesoTaraKg: conPeso ? cargaTaraKg : null,
          taraManual: cargaTaraManual,
          taraManualNombre: cargaTaraManual ? (fullName || listeroName || null) : null,
          // ⛏️ El frente elegido (o el propuesto por la asignación de ese día).
          frenteId: cargaFrenteId,
          frenteNombre: cargaFrenteId ? (frentes.find((f) => f.id === cargaFrenteId)?.nombre ?? null) : null,
          // 🧾 La tarifa CON NOMBRE, congelada igual que en el registro del
          //    patio (07-oct-2026). Sin tipo elegido van los tres en null y el
          //    viaje se paga con la tarifa general que le toque ese día.
          tipoViajeId: cargaTipo?.id ?? null,
          tipoViajeNombre: cargaTipo?.nombre ?? null,
          tipoViajeTarifa: cargaTipo?.tarifaUsd ?? null,
          tipoViajeUnidad: cargaTipo?.unidad ?? null,
          sentido: cargaSentido,
          materialId: matCargaEfectivo ? (materialesActivos.find((m) => m.id === matCargaEfectivo)?.id ?? null) : null,
          materialNombre: matCargaEfectivo ? (materialesActivos.find((m) => m.id === matCargaEfectivo)?.nombre ?? null) : null,
          proyectoOperacion: resolverProyectoOperacionDeRegistro({
            elegida: cargaOperacion,
            obraOperacion: obraCarga.ubicacionId ? obras.find((o) => o.id === obraCarga.ubicacionId)?.proyecto_operacion : null,
            responsableNombre: respCarga.nombre,
            formatoNombre: resolverFormatoParaListero(formatosTique, asignacionesFormatos, listero.id)?.nombre,
          }),
          registeredAt: iso,
          // La obra del LISTERO ELEGIDO, no la de quien está cargando: el viaje
          // va a quedar a nombre de él, y contarlo en la obra de la jefa diría
          // que ella estuvo en el patio.
          //
          // ⚠️ Es su obra de HOY, que es lo único que se sabe: de un día pasado
          //    no hay registro de dónde estaba. Si lo movieron desde entonces,
          //    esta carga manual lo pone en la obra equivocada — por eso el
          //    aviso de la pantalla dice que conviene cargar el mismo día.
          ...obraCarga,
          // La placa y la empresa SÍ salen de la ficha de hoy, y acá sí es lo
          // correcto: son datos del camión, no del día. La placa de un camión no
          // cambia por cargarle un viaje de la semana pasada.
          ...datosDelCamion(cargaTruck),
          // ⭐⭐ CLAVE ESTABLE, NO UNA NUEVA EN CADA INTENTO (02-sep-2026).
          //
          //    `nuevoClientActionId()` daba una clave distinta en cada pasada, así
          //    que si la tanda fallaba a la mitad y la jefa volvía a cargar la
          //    misma cantidad, los que YA habían entrado se repetían: el camión
          //    terminaba con el doble de viajes y no había forma de saber cuáles
          //    sobraban. La única salida era contarlos a ojo y borrarlos a mano.
          //
          //    Con la clave derivada de la intención, recargar la MISMA tanda
          //    regenera LAS MISMAS claves y el índice único de la base rechaza
          //    solo los que ya estaban. Los horarios van de 5 en 5 minutos, así
          //    que dentro de una tanda cada viaje cae en un minuto distinto y
          //    tiene su propia clave: no se pisan entre ellos.
          //
          // ⚠️ El listero de la clave es el ELEGIDO (`listero.id`), no el usuario
          //    que está cargando: es el que va a quedar en la fila, y usar otro
          //    haría que la misma tanda atribuida a la misma persona diera claves
          //    distintas según quién estuviera sentado frente a la pantalla.
          clientActionId: claveViajeEstable({
            identidadCamion: identidadParaClave(cargaTruck),
            listeroId: listero.id,
            registeredAtISO: iso,
          }) || nuevoClientActionId(),
        });
        if (!error) { hechos++; continue; }
        // ⭐⭐ EL DUPLICADO NO ES UN FALLO: ES LA CLAVE ESTABLE HACIENDO SU TRABAJO.
        //
        //    Este `continue` es lo que hace que la promesa del aviso de abajo sea
        //    verdad. Cuando la tanda se recarga —que es justo lo que se le pide a
        //    la jefa cuando falla a la mitad— los renglones que YA entraron
        //    rebotan con un 23505. Tratarlos como error y cortar el bucle dejaba
        //    el peor de los mundos: cero cargados, el texto crudo de Postgres en
        //    inglés en pantalla, y los que faltaban sin entrar NUNCA. La única
        //    salida habría sido cambiar la hora de arranque, y eso no se lo dice
        //    nadie.
        //
        //    Los otros dos caminos ya sabían leerlo así: el registro en el patio
        //    (`accionTrasFalloConSenal` → `ya_estaba`) y la cola offline
        //    (`decidirAccionCola` → `exito`). Éste era el único que faltaba.
        if (accionTrasFalloConSenal(error) === 'ya_estaba') { yaEstaban++; continue; }
        ultimoError = error; break;
      }
      // Se dice EXACTAMENTE cuántos entraron. Un fallo a mitad de camino dejaba
      // la mitad cargada, y anunciar "listo" haría que se cargara otra vez.
      //
      // ⭐ Y ahora se puede DECIR QUÉ HACER. Antes el aviso terminaba en «cargar
      //    de nuevo los duplicaría», que dejaba a la jefa sin salida más que
      //    contar y borrar a mano. Con la clave estable, repetir la MISMA tanda
      //    es seguro: los que ya entraron rebotan solos.
      // Los que ya estaban se DICEN aparte. Si se sumaran a `hechos`, recargar
      // una tanda entera anunciaría "10 viajes cargados" sin haber creado uno
      // solo, y la jefa no tendría forma de saber si su reintento sirvió.
      const yaTxt = yaEstaban ? ` (${yaEstaban} ya estaba${yaEstaban === 1 ? '' : 'n'} de antes)` : '';

      // 💵 «SOLO POR VIAJE» (07-oct-2026). Se hace DESPUÉS y SOLO si entró algún
      //    viaje: es un cambio sobre el camión —vale desde esa fecha para todo
      //    lo que cobre— y no tiene sentido dejarlo puesto por una tanda que no
      //    entró. Si falla NO se pierde la carga: el viaje ya está, esto es el
      //    extra, y se dice en vez de esconderlo (igual que el frente).
      let avisoModo = '';
      if (cargaSoloPorViaje && hechos > 0) {
        const r = await asignarModoPago([cargaTruck.id], 'viaje', cargaFecha, 'Puesto desde la carga manual de viajes.');
        avisoModo = r.error
          ? ` ⚠️ Pero NO se pudo dejarlo «solo por viaje»: ${r.error}`
          : ` 💵 ${cargaTruck.code} queda «solo por viaje» desde el ${dmy(cargaFecha)}.`;
        if (!r.error) setCargaSoloPorViaje(false);
      }
      if (ultimoError) {
        toast.error(
          hechos === 0 && yaEstaban === 0
            ? `No se pudo cargar ninguno (${motivoLegible(ultimoError)}).`
            : `Se cargaron ${hechos} de ${horarios.length}${yaTxt} y falló el siguiente (${motivoLegible(ultimoError)}). Vuelve a cargar la MISMA tanda —mismo camión, misma fecha, misma hora de arranque y mismo listero— y solo entrarán los que faltan.`,
        );
      } else if (hechos === 0 && yaEstaban > 0) {
        // ⚠️ NO ES UN ÉXITO Y NO PUEDE IR EN VERDE (29-sep-2026). Acá NO SE
        //    AGREGÓ NADA, y el aviso verde «ya estaban cargados, no se duplicó
        //    ninguno» hacía creer que la carga había salido bien: la oficina lo
        //    reportó como «no me deja registrar viajes a mano y después no sale
        //    el viaje». Ahora se dice que no entró ninguno y QUÉ HACER.
        //    (Con la comprobación previa esto ya casi no debería pasar: solo si
        //    alguien cargó los mismos viajes entre la confirmación y el guardado.)
        toast.error(
          `No se agregó ninguno: ${cargaTruck.code} ya tiene esos ${yaEstaban} viaje(s) a esa(s) hora(s) a nombre de ${listero.full_name}. `
          + 'Si querías cargarle MÁS viajes, cambia la hora de arranque y vuelve a intentar.',
          9000,
        );
      } else {
        toast.success(
          `${hechos} viaje(s) cargado(s) para ${cargaTruck.code}${yaTxt}`
          + `${cargaTipo ? ` · 🧾 ${cargaTipo.nombre}${cargaTipo.tarifaUsd != null ? ` $${cargaTipo.tarifaUsd}` : ''}` : ''}`
          + `${conPeso ? ` · a pagar ${kgTexto(cargaBrutoKg - cargaTaraKg)}` : ''}.${avisoModo}`,
          avisoModo ? 9000 : undefined,
        );
        setCargaCantidad('1');
      }
      // ⛏️ El frente elegido en la carga a mano TAMBIÉN queda asignado al camión
      //    para esa jornada (29-sep-2026, misma regla que ✏️ Editar): se carga
      //    un viaje con su frente y los que vengan después lo toman solos.
      //    Solo si de verdad entró algún viaje, y nunca para quitarlo.
      if (cargaFrenteId && hechos > 0) {
        const rAsig = await asignarFrente(cargaFecha, [cargaTruck.id], cargaFrenteId, uid, fullName || listeroName || null);
        if (!rAsig.error && cargaFecha === caracasBusinessToday()) setFrentesRecarga((n) => n + 1);
      }
      // El peso es de ESE viaje: no puede quedar esperando a la próxima carga.
      setCargaBrutoTexto('');
      setCargaTaraTexto('');
      loadRangeRows();
      loadResumen();
    } finally {
      cargaBusyRef.current = false;
      setCargaBusy(false);
    }
  };

  // ── Panel de la JEFA/ADMIN (nivel full) ─────────────────────────────────
  // Resumen del día.
  const [resumenRows, setResumenRows] = useState<CamionViajeRow[]>([]);
  const [metasByTruck, setMetasByTruck] = useState<Record<string, number | null>>({});
  /** Errores de lectura del panel: se muestran en vez de fingir que no hay datos. */
  const [resumenError, setResumenError] = useState<string | null>(null);
  const [alertaError, setAlertaError] = useState<string | null>(null);
  const loadResumen = async () => {
    if (!canVerPanel) return;
    const { rows, error } = await listTodosLosViajes(jornadaWindowISO(caracasBusinessToday()));
    setResumenError(error ?? null);
    // Si falló, se conserva lo último bueno: un resumen en ceros hacía concluir
    // que los listeros no trabajaron hoy.
    if (!error) setResumenRows(rows);
  };
  useEffect(() => {
    if (!canFull || camionesEnObra.length === 0) return;
    getMetasPorCamion(camionesEnObra.map((t) => t.id)).then(setMetasByTruck);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canFull, camionesEnObra]);

  // El "code" de estos camiones suele repetirse (ej. "Camion Volteo Toronto" en
  // casi toda la flota) — sin placa/serial no se puede distinguir uno de otro
  // en estas listas, así que se arrastran también aquí.
  const resumenPorCamion = useMemo(() => {
    // ⭐ El CATÁLOGO COMPLETO, no `allTrucks`: desde que el admin puede quitar una máquina
    //    de la lista (17-sep-2026), esa máquina sale de `allTrucks` pero SUS VIAJES DE HOY
    //    siguen contando acá — y sin su ficha la fila salía sin placa, con treinta camiones
    //    llamados igual. Mismo criterio que `truckById`.
    const infoOf = new Map<string, { code: string; plate: string | null; serial: string | null }>();
    catalogoTrucks.forEach((t) => infoOf.set(t.id, { code: t.code, plate: t.plate, serial: t.serial }));
    // Se cuenta por CLAVE, no por id: los camiones fuera de catálogo no tienen id
    // y si se agruparan por `null` saldrían todos sumados como uno solo
    // (ver `claveCamion` en src/lib/viajesResumen.ts, que es la única verdad).
    resumenRows.forEach((r) => { const k = claveCamion(r); if (!infoOf.has(k)) infoOf.set(k, { code: r.machineCode, plate: r.fueraCatalogo ? 'FUERA DE CATÁLOGO' : null, serial: null }); });
    const counts = new Map<string, number>();
    // ⭐ Y en qué TURNO los hizo. Es lo que pidió la jefa: mirar la lista y ver
    //    de un vistazo cuáles camiones andan de día y cuáles de noche, sin
    //    tener que abrir el detalle viaje por viaje.
    const turnos = new Map<string, ('day' | 'night')[]>();
    resumenRows.forEach((r) => {
      const k = claveCamion(r);
      counts.set(k, (counts.get(k) ?? 0) + 1);
      const t = turnos.get(k) ?? [];
      t.push(turnoDeViaje(r.registeredAt));
      turnos.set(k, t);
    });
    // Los camiones que están en la obra MÁS los que tengan viajes en el rango
    // (por si a uno lo retiraron hoy después de haber trabajado: sus viajes se
    // siguen viendo, es la fila inventada la que ya no sale).
    const ids = new Set<string>([...camionesEnObra.map((t) => t.id), ...resumenRows.map((r) => claveCamion(r))]);
    const arr = Array.from(ids).map((id) => {
      const info = infoOf.get(id) ?? { code: '—', plate: null, serial: null };
      const conteo = contarTurnos(turnos.get(id) ?? []);
      return { id, ...info, count: counts.get(id) ?? 0, meta: metasByTruck[id] ?? null, conteo, perfil: perfilDeTurno(conteo) };
    });
    arr.sort((a, b) => b.count - a.count || cmpText(a.code, b.code));
    return arr;
  }, [resumenRows, catalogoTrucks, camionesEnObra, metasByTruck]);

  const resumenPorListero = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    resumenRows.forEach((r) => {
      const e = m.get(r.listeroId) ?? { name: r.listeroName, count: 0 };
      e.count += 1;
      m.set(r.listeroId, e);
    });
    return Array.from(m.values()).sort((a, b) => b.count - a.count || cmpText(a.name, b.name));
  }, [resumenRows]);

  // Alerta de camiones sin viaje reciente.
  const [alertaHoras, setAlertaHorasState] = useState(6);
  const [alertaHorasInput, setAlertaHorasInput] = useState('6');
  const [lastTripByTruck, setLastTripByTruck] = useState<Record<string, string>>({});
  const loadAlertaCfg = async () => {
    if (!canFull || !MOSTRAR_SIN_VIAJE_RECIENTE) return;
    const h = await getAlertaHoras();
    setAlertaHorasState(h);
    setAlertaHorasInput(String(h));
  };
  const loadAlerta = async () => {
    if (!canFull || !MOSTRAR_SIN_VIAJE_RECIENTE) return;
    const lookbackHours = Math.max(168, alertaHoras * 3);
    const desdeISO = new Date(Date.now() - lookbackHours * 3600000).toISOString();
    // El tope es MAÑANA, no "ahora": `registered_at` lo pone el reloj del
    // TELÉFONO, y acotar con "ahora" dejaba fuera el viaje de un aparato
    // adelantado unos minutos. Pero quitarlo del todo era peor: un solo viaje
    // con fecha futura da horas NEGATIVAS y ese camión no vuelve a salir en la
    // alerta NUNCA. Un día de margen cubre el reloj corrido sin abrir esa puerta.
    const hastaExclusivoISO = new Date(Date.now() + 86400000).toISOString();
    const { rows, error } = await listTodosLosViajes({ desdeISO, hastaExclusivoISO });
    // ⚠️ Si la consulta falló, NO se pinta la alerta: con `last` vacío, TODOS
    //    los camiones dan "sin viaje reciente" y la jefa recibe una alarma falsa
    //    de flota entera parada. Mejor no decir nada que decir una barbaridad.
    setAlertaError(error ?? null);
    if (error) return;
    const last: Record<string, string> = {};
    // `rows` ya viene ordenado registered_at desc: la primera aparición de cada
    // camión es su viaje MÁS RECIENTE.
    // Los fuera de catálogo NO entran a esta alerta: es "camiones de la flota sin
    // viaje reciente", y un camión prestado que se anotó una vez no está parado,
    // simplemente ya no está. Meterlo daría una alarma que nadie puede atender.
    rows.forEach((r) => { if (r.machineryId && !last[r.machineryId]) last[r.machineryId] = r.registeredAt; });
    setLastTripByTruck(last);
  };
  const alertList = useMemo(() => {
    const now = nowTick;
    return allTrucks
      .filter((t) => !ESTADO_ADVERSO.includes(truckEstadoConteo(t)))
      .map((t) => {
        const last = lastTripByTruck[t.id] ?? null;
        const hrs = last ? (now - new Date(last).getTime()) / 3600000 : Infinity;
        return { truck: t, hrs, last };
      })
      .filter((x) => x.hrs > alertaHoras)
      .sort((a, b) => b.hrs - a.hrs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTrucks, lastTripByTruck, alertaHoras, averiaCat, jornadaCat, inspByShift, nowTick]);

  const saveAlertaHoras = async () => {
    const n = Number(alertaHorasInput.replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) { toast.error('Ingresa un número de horas válido.'); return; }
    const { error } = await setAlertaHoras(n, uid);
    if (error) { toast.error(error); return; }
    setAlertaHorasState(n);
    toast.success('Umbral de alerta actualizado.');
    loadAlerta();
  };

  // Lista completa filtrable.
  const [preset, setPreset] = useState<Preset>('hoy');
  const [rangeFrom, setRangeFrom] = useState(caracasBusinessToday());
  const [rangeTo, setRangeTo] = useState(caracasBusinessToday());
  const [diasSel, setDiasSel] = useState<Set<string>>(new Set([caracasBusinessToday()]));
  const [diasPickOpen, setDiasPickOpen] = useState(false);
  const [diaBorrador, setDiaBorrador] = useState(caracasBusinessToday());
  // ⏱️ RANGO DE HORAS Y MINUTOS (28-sep-2026, pedido): recorta los viajes de los
  // días elegidos a una franja horaria — de 08:00 a 10:15, o solo desde, o solo
  // hasta. Se aplica en `dateScopedRows` a propósito: chips, lista, resumen y
  // PDF salen del MISMO conjunto y no se contradicen. DESDE > HASTA cruza la
  // medianoche (22:00–02:00 = la noche con su madrugada, como la jornada).
  const [horaDesdeTxt, setHoraDesdeTxt] = useState('');
  const [horaHastaTxt, setHoraHastaTxt] = useState('');
  const horaDesde = normalizaHora(horaDesdeTxt);
  const horaHasta = normalizaHora(horaHastaTxt);
  const horasActivas = horaDesde !== null || horaHasta !== null;
  // Texto escrito que NO es una hora: se avisa y NO filtra — filtrar con una
  // hora a medio teclear vaciaría la lista sin explicación.
  const horaMalEscrita = (horaDesdeTxt.trim() !== '' && horaDesde === null) || (horaHastaTxt.trim() !== '' && horaHasta === null);
  // ⛏️ DEJAR FUERA LOS VIAJES SIN FRENTE (28-sep-2026, a pedido). Es un FILTRO,
  // no una opción de columna: cambia QUÉ viajes entran y por tanto el total —
  // por eso vive acá con los filtros y no en «Qué sale en el reporte», que
  // promete que el total no se mueve. El papel lo dice en su encabezado.
  const [soloConFrente, setSoloConFrente] = useState(false);
  // ⚠️ Map id→ETIQUETA, no Set: hace falta el nombre para poder dibujar el chip
  //    de un filtro que quedó marcado y que en el rango de HOY ya no aparece en
  //    ningún viaje. Con un Set ese chip desaparecía, la lista salía vacía y no
  //    había cómo saber qué la estaba tapando (ver src/lib/viajesFiltros.ts).
  const [filterListeroSel, setFilterListeroSel] = useState<Map<string, string>>(new Map());
  const [filterTruckSel, setFilterTruckSel] = useState<Map<string, string>>(new Map());
  // Filtro por EMPRESA y modo del reporte (pedido del cliente 20-ago-2026). La
  // empresa NO viaja en `camion_viajes`: se resuelve por el camión (`truckById`),
  // que ya trae `companyId`/`companyName` desde `machinery`.
  const [filterCompanySel, setFilterCompanySel] = useState<Map<string, string>>(new Map());
  // ⭐ TURNO (☀️ día 7am–7pm · 🌙 noche 7pm–7am). Es un filtro más del PANEL DE
  //    LA JEFA; la vista del listero no lo lleva — él ya ve el turno escrito en
  //    cada uno de sus viajes y no tiene nada que filtrar.
  const [filterTurnoSel, setFilterTurnoSel] = useState<Map<string, string>>(new Map());
  // ⭐ OBRA / UBICACIÓN. A diferencia de la empresa, esta SÍ viaja en la fila del
  //    viaje (`ubicacion_id` + `ubicacion_nombre`), congelada al registrarlo: es
  //    la obra donde estaba el listero ESE DÍA, no donde esté hoy.
  const [filterUbicacionSel, setFilterUbicacionSel] = useState<Map<string, string>>(new Map());
  // 🎟️ FORMATO DE TICKET (23-oct-2026, a pedido: filtrar por formato asignado o sellado).
  const [filterFormatoSel, setFilterFormatoSel] = useState<Map<string, string>>(new Map());
  // ⛏️ FRENTE DE TRABAJO (13-nov-2026, a pedido: filtrar por uno o varios frentes en la Lista completa de viajes).
  const [filterFrenteSel, setFilterFrenteSel] = useState<Map<string, string>>(new Map());
  // 🧑‍🔧 RESPONSABLE (23-nov-2026): el guardado en CADA VIAJE, no el vigente de
  // hoy. Clave → etiqueta, para que un chip marcado siga visible aunque ese
  // responsable ya no aparezca en el rango. Vacío = todos.
  const [filterResponsableSel, setFilterResponsableSel] = useState<Map<string, string>>(new Map());
  // 🧑‍🔧 El VIGENTE manda en los reportes por CAMIÓN (lista, metas y taras).
  // Es una selección aparte: la de arriba es la foto congelada de cada viaje.
  const [filterRespVigenteSel, setFilterRespVigenteSel] = useState<Map<string, string>>(new Map());
  const [filterSentidoSel, setFilterSentidoSel] = useState<Map<string, string>>(new Map());
  const [filterMaterialSel, setFilterMaterialSel] = useState<Map<string, string>>(new Map());
  const [filterOperacionSel, setFilterOperacionSel] = useState<Map<string, string>>(new Map());
  const [ocultarSentido, setOcultarSentido] = useState(false);
  const [ocultarMaterial, setOcultarMaterial] = useState(false);
  const [ocultarOperacion, setOcultarOperacion] = useState(false);

  /** El formato del papel. Vive en la base (una sola fila para todo el sistema)
   *  y se lee acá aparte de la tarjeta de configuración: el listero imprime sin
   *  abrir esa tarjeta —ni siquiera la ve— y necesita el mismo formato. */
  const [configTique, setConfigTique] = useState<TiqueConfig>(CONFIG_POR_DEFECTO);
  const [formatosTique, setFormatosTique] = useState<FormatoTique[]>([crearFormatoDefecto()]);
  const [asignacionesFormatos, setAsignacionesFormatos] = useState<Record<string, string>>({});
  const [foliosFormatos, setFoliosFormatos] = useState<Record<string, string>>({});
  const [sinTablaTique, setSinTablaTique] = useState(false);

  // 💸 09-nov-2026 (la factura de Supabase subió): este efecto dependía de `configTique`
  //    y él mismo lo cambiaba con cada lectura → se releía EN BUCLE, sin parar, mientras la
  //    pantalla estuviera abierta (127.243 lecturas en 2,7 días, ~15 GB de tráfico diario
  //    cuando la fila pesaba 333 KB). Ahora se lee al abrir, cuando la tarjeta de
  //    configuración guarda (`versionTique`), y cada 5 minutos para tomar lo que cambie
  //    otro equipo. Lo sellado aquí y aún no subido (`foliosFormatos`) no se pisa: se
  //    junta con lo de la base, que manda.
  const [versionTique, setVersionTique] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setVersionTique((v) => v + 1), 5 * 60 * 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    let vivo = true;
    leerConfigTique().then((r) => {
      if (!vivo) return;
      setConfigTique(r.config);
      setFormatosTique(r.formatos);
      setAsignacionesFormatos(r.asignaciones);
      setFoliosFormatos((prev) => ({ ...prev, ...r.foliosFormatos }));
      setSinTablaTique(r.sinTabla);
    });
    return () => { vivo = false; };
  }, [versionTique]);

  const formatoDeViaje = React.useCallback(
    (r: any) => {
      const folio = (r && (folioDeTique(r) || r.folio)) || null;
      const listeroId = (r && (r.listeroId || r.listero_id || r.usuarioId || r.usuario_id)) || null;
      const proyectoOperacion = (r && (r.proyectoOperacion ?? r.proyecto_operacion)) || null;
      const responsableNombre = (r && (r.responsableNombre ?? r.responsable_nombre)) || null;
      return resolverFormatoDeViaje(
        { folio, listeroId, proyectoOperacion, responsableNombre },
        formatosTique,
        asignacionesFormatos,
        foliosFormatos,
      );
    },
    [formatosTique, asignacionesFormatos, foliosFormatos]
  );
  // 'detallado' = una línea por viaje (como siempre) · 'resumen' = cantidad de
  // viajes por camión, agrupada por empresa, sin desglosar viaje por viaje ·
  // 'camiones' = qué camiones salieron, SIN ninguna cantidad (14-sep-2026).
  const [reporteModo, setReporteModo] = useState<'detallado' | 'resumen' | 'camiones'>('detallado');
  const soloCamiones = reporteModo === 'camiones';
  // 🏷️ Qué logos lleva el membrete del PDF de viajes (28-sep-2026, a pedido).
  // Arranca como salía siempre este papel (BCV + SOS); cada papel tiene su
  // propia memoria de logos, igual que el conteo de equipos y el horómetro.
  const [logosRep, setLogosRep] = useState<LogosReporte>(LOGOS_POR_DEFECTO);
  // ⚖️ En qué unidad salen los pesos del PDF: Kg de siempre, o toneladas.
  const [pesoUnidadRep, setPesoUnidadRep] = useState<UnidadPeso>('kg');
  // 📊 El RESUMEN EJECUTIVO del papel (28-sep-2026, a pedido). Apagado de
  // fábrica; encendido trae las tres tarjetas de la imagen y las otras cuatro
  // se marcan aparte. La lógica (qué dice cada tarjeta y qué NO se inventa)
  // vive en `tarjetasResumen`, en cubicaje.ts, probada sola.
  const [resumenRep, setResumenRep] = useState<OpcionesResumen>(RESUMEN_POR_DEFECTO);
  // Por cuál eje se parte el resumen (pedido del cliente 22-ago-2026: poder
  // sacarlo también por listero). Va APARTE del modo a propósito: "detallado vs
  // resumido" y "por empresa vs por listero" son dos preguntas distintas, y
  // meterlas en un solo selector de tres opciones obligaría a repetir el eje en
  // cada modo. Solo se muestra cuando el modo es 'resumen', igual que el
  // "Agrupar por" del informe por jornada en ReportsScreen.
  const [resumenEje, setResumenEje] = useState<EjeResumen>('empresa');
  // ⭐ El DETALLADO también se puede partir (19-sep-2026). Va en su propio estado y
  //    arranca «sin agrupar»: quien saca el detallado de siempre no debe encontrarlo
  //    cambiado por haber mirado antes el resumido por obra.
  const [detalleEje, setDetalleEje] = useState<EjeResumen | 'ninguno'>('ninguno');
  const porListero = resumenEje === 'listero';
  const porUbicacion = resumenEje === 'ubicacion';
  const porFrente = resumenEje === 'frente';
  const porFormato = resumenEje === 'formato';
  const porResponsable = resumenEje === 'responsable';
  const toggleEn = (set: React.Dispatch<React.SetStateAction<Map<string, string>>>) =>
    (id: string, label: string) => set((prev) => { const n = new Map(prev); n.has(id) ? n.delete(id) : n.set(id, label); return n; });
  const toggleFilterListero = toggleEn(setFilterListeroSel);
  const toggleFilterTruck = toggleEn(setFilterTruckSel);
  const toggleFilterCompany = toggleEn(setFilterCompanySel);
  const toggleFilterTurno = toggleEn(setFilterTurnoSel);
  const toggleFilterUbicacion = toggleEn(setFilterUbicacionSel);
  const toggleFilterFormato = toggleEn(setFilterFormatoSel);
  const toggleFilterFrente = toggleEn(setFilterFrenteSel);
  const toggleFilterResponsable = toggleEn(setFilterResponsableSel);
  // Los reportes hermanos comparten ESTA MISMA selección. La etiqueta del chip
  // se resuelve acá, que es donde está el catálogo de nombres.
  const responsablesSelArray = Array.from(filterResponsableSel.keys());
  const toggleResponsableCompartido = (clave: string) =>
    toggleFilterResponsable(clave, nombresResponsables[clave] || clave);
  const limpiarResponsablesCompartido = () => setFilterResponsableSel(new Map());
  const toggleRespVigente = (clave: string) => {
    setFilterRespVigenteSel((prev) => {
      const n = new Map(prev);
      if (n.has(clave)) n.delete(clave); else n.set(clave, nombresResponsables[clave] || clave);
      return n;
    });
  };
  const responsablesVigentesSelArray = Array.from(filterRespVigenteSel.keys());
  const pasaRespVigente = (camionId: string) =>
    pasaFiltroResponsables(responsablesVigentesSelArray, responsableVigenteClavePorCamion[camionId] ?? SIN_RESPONSABLE);
  const toggleFilterSentido = toggleEn(setFilterSentidoSel);
  const toggleFilterMaterial = toggleEn(setFilterMaterialSel);
  const toggleFilterOperacion = toggleEn(setFilterOperacionSel);
  /**
   * ⭐ La pastilla «Todos / Todas» de cada fila de filtros (19-sep-2026).
   *
   * Las filas YA dejaban marcar varias a la vez, pero nada lo decía, y para volver a
   * «todas» en UNA sola fila había que desmarcar una por una (o «Limpiar filtros», que
   * borra las cinco). Encendida = no hay nada marcado en esa fila = salen todas.
   * Tocarla desmarca esa fila y no toca las demás.
   */
  const chipTodos = (label: string, sel: Map<string, string>, limpiar: React.Dispatch<React.SetStateAction<Map<string, string>>>) => {
    const on = sel.size === 0;
    return (
      <TouchableOpacity
        key="__todos__"
        onPress={() => limpiar(new Map())}
        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
      >
        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{on ? '✓ ' : ''}{label}</Text>
      </TouchableOpacity>
    );
  };
  const toggleDia = (iso: string) => setDiasSel((prev) => { const n = new Set(prev); n.has(iso) ? n.delete(iso) : n.add(iso); return n; });

  // ⚠️ De NEGOCIO, no de calendario: a las 3 de la mañana la jornada en curso
  //    sigue siendo la que arrancó ayer a las 7am.
  const todayISO = caracasBusinessToday();
  const rangeBounds = useMemo(() => {
    if (preset === 'hoy') return { desde: todayISO, hasta: todayISO };
    if (preset === 'semana') return { desde: weekStartISO(todayISO), hasta: todayISO };
    if (preset === 'mes') return { desde: `${todayISO.slice(0, 7)}-01`, hasta: todayISO };
    if (preset === 'rango') return { desde: rangeFrom || todayISO, hasta: rangeTo || todayISO };
    const arr = Array.from(diasSel).sort();
    return arr.length ? { desde: arr[0], hasta: arr[arr.length - 1] } : { desde: todayISO, hasta: todayISO };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, rangeFrom, rangeTo, diasSel, todayISO]);
  // ⭐ El rango son JORNADAS COMPLETAS: de las 7am del primer día a las 7am del
  //    siguiente al último. Semiabierto, para que no quede el hueco de
  //    milisegundos que dejaba un tope de 23:59:59.
  const { desdeISO, hastaExclusivoISO } = jornadaWindowISO(rangeBounds.desde, rangeBounds.hasta);
  // ⭐ Un rango AL REVÉS (DESDE después de HASTA) no falla: devuelve CERO viajes.
  //    En web el campo de fecha deja escribir cualquier valor —el min/max del
  //    navegador marca el campo como inválido pero NO impide el valor, y además
  //    se puede borrar el HASTA y elegir un DESDE futuro—, así que se llegaba
  //    acá con desde > hasta y la pantalla decía «Sin viajes en el rango
  //    seleccionado». Es mentira: el rango no existe, y con ese vacío se podía
  //    exportar un PDF que decía «Total: 0 viajes».
  const rangoInvalido = rangeBounds.desde > rangeBounds.hasta;
  // Ningún día marcado en «días específicos». Antes caía al rango de HOY por
  // defecto y mostraba la jornada de hoy sin decirlo: se leía como si esos
  // fueran los viajes de los días elegidos, sin que hubiera ninguno elegido.
  const sinDiasMarcados = preset === 'dias' && diasSel.size === 0;
  // Cómo se nombra el rango en pantalla y en el encabezado del PDF. La regla
  // (y el porqué de no decir «del 5 al 22») vive en src/lib/viajesFiltros.ts,
  // con sus casos en scripts/test-viajes-filtros.mjs.
  const etiquetaRango = useMemo(
    () => etiquetaRangoViajes(preset === 'dias', rangeBounds.desde, rangeBounds.hasta, diasSel, dmy),
    [preset, rangeBounds.desde, rangeBounds.hasta, diasSel]
  );
  // ⏱️ La MISMA etiqueta pero diciendo la franja horaria cuando está puesta. Es
  // la que llevan la lista y el PDF (que salen recortados por la franja); la de
  // fechas a secas queda para lo que NO se recorta por hora (el cubicaje, que
  // consulta lo guardado por rango de fechas — ponerle la franja ahí mentiría).
  const etiquetaRangoConHoras = useMemo(() => {
    const horas = textoRangoHoras(horaDesde, horaHasta);
    // ⚠️ El aviso del frente va en la MISMA etiqueta que el papel imprime: un
    // reporte al que se le sacaron viajes no puede leerse como el completo.
    const conFrente = soloConFrente ? ' · ⛏️ SOLO viajes con frente' : '';
    return `${horas ? `${etiquetaRango} · ⏱️ ${horas}` : etiquetaRango}${conFrente}`;
  }, [etiquetaRango, horaDesde, horaHasta, soloConFrente]);

  const [rangeLoading, setRangeLoading] = useState(false);
  const [rangeMissing, setRangeMissing] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);
  /**
   * ⭐ A QUÉ VENTANA PERTENECEN LAS FILAS QUE HAY CARGADAS.
   *
   * Sin esto, al cambiar de rango la pantalla seguía mostrando los viajes del
   * rango ANTERIOR bajo la etiqueta y el conteo del NUEVO, y el botón de
   * exportar no tenía ninguna guarda: salía un PDF con el subtítulo de «este
   * mes» y las doce filas de hoy. Es exactamente la clase de mentira que este
   * módulo lleva dos revisiones tratando de eliminar.
   */
  const rangeKey = `${desdeISO}|${hastaExclusivoISO}`;
  const [rangeRowsKey, setRangeRowsKey] = useState('');
  const rangeDesactualizado = rangeRowsKey !== rangeKey;
  /** Contador de peticiones: si dos rangos se piden seguidos y el PRIMERO
   *  responde de último, su respuesta se descarta. Manda siempre la última. */
  const pedidoRef = useRef(0);
  /** ⭐ Carga del rango EN CURSO (03-dic-2026). Antes, cada evento en vivo lanzaba
   *  otra carga y DESCARTABA la anterior (`nro !== pedidoRef.current`): en un rango
   *  largo, que tarda varios segundos, los eventos seguidos reiniciaban la carga una
   *  y otra vez y podía no terminar nunca. Ahora, si ya se está cargando ESTE mismo
   *  rango, no se reinicia: se deja terminar y se repite UNA vez al final para
   *  traer lo que llegó mientras tanto. Un rango DISTINTO sí reemplaza al anterior. */
  const cargandoClaveRef = useRef<string | null>(null);
  const repetirCargaRef = useRef(false);
  const loadRangeRowsRef = useRef<() => Promise<void>>(async () => {});
  const loadRangeRows = async () => {
    // Un rango al revés no se le pregunta a la base: no hay respuesta correcta
    // que dar. Sin días marcados, tampoco: el rango caería a HOY por defecto y
    // se consultaría algo que el usuario no pidió.
    if (!canVerPanel || rangoInvalido || sinDiasMarcados) return;
    const key = rangeKey;
    if (cargandoClaveRef.current === key) { repetirCargaRef.current = true; return; }
    cargandoClaveRef.current = key;
    repetirCargaRef.current = false;
    const nro = ++pedidoRef.current;
    setRangeLoading((prev) => prev || rangeRows.length === 0 || rangeRowsKey !== key);
    try {
      const { rows, missing, error } = await listTodosLosViajes({ desdeISO, hastaExclusivoISO });
      if (nro !== pedidoRef.current) return;   // llegó tarde: ya hay otro rango pedido
      setRangeLoading(false);
      setRangeMissing(missing);
      setRangeError(error ?? null);
      // ⚠️ Ante un error se conserva lo anterior: si no, la lista queda vacía Y
      //    ESE VACÍO ES EL QUE SE EXPORTA AL PDF, con "Total: 0 viajes".
      if (!error) { setRangeRows(rows); setRangeRowsKey(key); }
    } finally {
      if (nro === pedidoRef.current) {
        cargandoClaveRef.current = null;
        if (repetirCargaRef.current) {
          repetirCargaRef.current = false;
          setTimeout(() => { loadRangeRowsRef.current(); }, 50);
        }
      }
    }
  };
  loadRangeRowsRef.current = loadRangeRows;
  /** ¿El rango llega hasta la jornada de hoy? Si no, es historia cerrada y su
   *  refresco en vivo puede ir más despacio (ver el useRealtimeRefresh de abajo). */
  const rangoIncluyeHoy = (() => {
    const fin = Date.parse(hastaExclusivoISO);
    const iniHoy = Date.parse(jornadaWindowISO(caracasBusinessToday()).desdeISO);
    return !Number.isFinite(fin) || !Number.isFinite(iniHoy) || fin > iniHoy;
  })();

  useEffect(() => {
    if (canVerPanel) loadRangeRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canVerPanel, desdeISO, hastaExclusivoISO, rangoInvalido, sinDiasMarcados]);

  const dateScopedRowsConSinFrente = useMemo(() => {
    // Sin ningún día marcado no hay nada que mostrar. Devolver el rango entero
    // (que por defecto es HOY) haría pasar la jornada de hoy por «los días que
    // elegiste», y de ahí a un reporte con la fecha equivocada hay un paso.
    if (sinDiasMarcados || rangoInvalido || rangeDesactualizado) return [];
    const base = preset === 'dias'
      // Por JORNADA: un viaje de la madrugada pertenece a la jornada de la noche
      // anterior, así que marcar un día trae también su madrugada.
      ? rangeRows.filter((r) => diasSel.has(jornadaDeFecha(new Date(r.registeredAt))))
      : rangeRows;
    // ⏱️ La franja horaria recorta ENCIMA de los días elegidos. La hora del
    // viaje es la de Caracas (la misma que se ve en la fila), ambos extremos
    // inclusive; desde > hasta cruza la medianoche (ver pasaRangoHoras).
    if (!horasActivas) return base;
    return base.filter((r) => {
      const p = caracasParts(new Date(r.registeredAt));
      return pasaRangoHoras(p.hour * 60 + p.minute, horaDesde, horaHasta);
    });
  }, [rangeRows, preset, diasSel, sinDiasMarcados, rangoInvalido, rangeDesactualizado, horasActivas, horaDesde, horaHasta]);

  /** ⛏️ ¿Este viaje trae frente? El id manda, y el NOMBRE congelado vale de
   *  repuesto: si el frente se borró del catálogo el viaje conserva su nombre y
   *  sigue siendo un viaje CON frente (misma regla que la obra). */
  const tieneFrente = (r: CamionViajeRow) => !!r.frenteId || String(r.frenteNombre ?? '').trim() !== '';
  /** Cuántos viajes dejaría fuera la casilla, para decirlo ANTES de marcarla. */
  const viajesSinFrente = useMemo(() => dateScopedRowsConSinFrente.filter((r) => !tieneFrente(r)).length, [dateScopedRowsConSinFrente]);
  /** Lo que de verdad alimenta chips, lista, resumen y PDF. */
  const dateScopedRows = useMemo(
    () => (soloConFrente ? dateScopedRowsConSinFrente.filter(tieneFrente) : dateScopedRowsConSinFrente),
    [dateScopedRowsConSinFrente, soloConFrente],
  );

  // ── CUÁNTOS VIAJES TIENE YA ESE CAMIÓN EN ESA JORNADA (02-sep-2026) ───────
  //
  // La casilla de la carga a mano decía «¿CUÁNTOS VIAJES?», que se lee como
  // «cuántos hubo ese día». Y el campo NO fija el total: SUMA. Quien quería
  // dejar un camión en 8 escribía 8 sobre uno que ya tenía 3 y lo dejaba en 11,
  // sin que nada se lo dijera hasta ir a contar la lista.
  //
  // ⚠️ NO SE LE PREGUNTA A LA BASE. Los viajes ya están cargados en la pantalla
  //    —el resumen de hoy y la lista del rango de la jefa—, y una consulta por
  //    cada tecleo del formulario sería peso puro en un teléfono.
  //
  // ⚠️ Y POR ESO PUEDE DEVOLVER `null`: si la jornada elegida no cae dentro de lo
  //    que se leyó, NO SE SABE. Pintar un 0 en ese caso sería inventar el dato
  //    justo con la misma confianza que el rótulo que estamos corrigiendo.
  const cargaYaEnJornada = useMemo<number | null>(() => {
    if (!cargaTruck || !/^\d{4}-\d{2}-\d{2}$/.test(cargaFecha)) return null;
    // La lista del rango es la que puede cubrir días viejos; el resumen solo sabe
    // de hoy. Sirve cualquiera de las dos, siempre que de verdad abarque ese día
    // y no venga de una consulta que falló (ahí las filas son las de antes).
    const cubreRango = !rangeDesactualizado && !rangoInvalido && !sinDiasMarcados && !rangeError
      && cargaFecha >= rangeBounds.desde && cargaFecha <= rangeBounds.hasta;
    const filas = cubreRango
      ? rangeRows
      : (cargaFecha === todayISO && !resumenError ? resumenRows : null);
    if (!filas) return null;
    return filas.filter(
      (r) => r.machineryId === cargaTruck.id && jornadaDeFecha(new Date(r.registeredAt)) === cargaFecha
    ).length;
  }, [cargaTruck, cargaFecha, rangeRows, rangeDesactualizado, rangoInvalido, sinDiasMarcados,
      rangeError, rangeBounds, resumenRows, resumenError, todayISO]);

  /** Cómo queda el camión si se carga la tanda tal como está escrita. `null`
   *  mientras la cantidad no sea usable: no se promete un total con la casilla a
   *  medio escribir (ni con una que la validación va a rechazar igual). */
  const cargaQuedaraEn = useMemo<number | null>(() => {
    if (cargaYaEnJornada === null) return null;
    const n = parseInt(cargaCantidad, 10);
    if (!Number.isFinite(n) || n < 1 || n > MAX_CARGA) return null;
    return cargaYaEnJornada + n;
  }, [cargaYaEnJornada, cargaCantidad]);

  /** La frase completa, o `null` si no hay nada honesto que decir. */
  const cargaConteoTexto = useMemo<string | null>(() => {
    if (cargaYaEnJornada === null) return null;
    const ya = cargaYaEnJornada === 0
      ? 'Ese camión todavía no tiene viajes en esa jornada.'
      : `Ese camión ya tiene ${cargaYaEnJornada} ${cargaYaEnJornada === 1 ? 'viaje' : 'viajes'} en esa jornada.`;
    if (cargaQuedaraEn === null) return ya;
    return `${ya} ${cargaQuedaraEn === 1 ? 'Quedará' : 'Quedarán'} ${cargaQuedaraEn}.`;
  }, [cargaYaEnJornada, cargaQuedaraEn]);

  // Empresa de un viaje: la del camión que lo hizo. Los camiones sin empresa
  // asignada caen en una sola cubeta, para que no desaparezcan del filtro.
  const companyOfRow = (r: CamionViajeRow) => {
    // Un camión fuera de catálogo no tiene ficha que consultar: no se le inventa
    // empresa, cae en la misma cubeta que los que no la tienen asignada.
    const t = r.machineryId ? truckById.get(r.machineryId) : undefined;
    return { key: t?.companyId ?? SIN_EMPRESA, name: t?.companyName || 'Sin empresa' };
  };

  // ⭐ LOS TRES FILTROS. La cuenta de cada chip sale sobre los viajes que YA
  //    pasan los OTROS dos filtros — antes se contaba sobre el rango entero, así
  //    que con un listero marcado los chips de empresa seguían mostrando el
  //    total de TODOS los listeros y no cuadraban ni con la lista de abajo ni
  //    con el PDF. La regla, el porqué y sus casos: src/lib/viajesFiltros.ts.
  // Por CLAVE y no por id en el camión: los fuera de catálogo no tienen id y se
  // fundirían todos en una sola opción del filtro (ver `claveCamion`).
  // ⚠️ El turno se DEDUCE DE LA HORA, no se lee de la columna `shift`: esa es
  //    nullable en los viajes viejos y `editarViaje` la deja
  //    desactualizada al corregir una hora que cruza las 7pm. El porqué
  //    completo está en src/lib/viajesTurno.ts.
  /**
   * El ícono con el que se dibuja cada eje. Hace falta para nombrar un filtro
   * sobrante SIN AMBIGÜEDAD: un mensaje como «(MGG, MGG)» no se puede resolver
   * cuando un listero se apellida igual que una empresa. El turno no lleva
   * ícono acá porque su etiqueta ya trae el suyo (☀️/🌙).
   */
  const ICONO_EJE: Record<EjeFiltro, string> = {
    listero: '👤 ', empresa: '🏢 ', camion: '🚜 ', turno: '', ubicacion: '🏗️ ', formato: '🎟️ ', frente: '⛏️ ',
    sentido: '↕️ ', material: '🪨 ', operacion: '🏢 ', responsable: '🧑‍🔧 ',
  };

  const clavesDe = (r: CamionViajeRow): ClavesViaje => ({
    listero: r.listeroId || SIN_LISTERO,
    empresa: companyOfRow(r).key,
    camion: claveCamion(r),
    turno: turnoDeViaje(r.registeredAt),
    ubicacion: claveUbicacionViaje({ ubicacionId: r.ubicacionId, ubicacionName: r.ubicacionNombre }),
    formato: formatoDeViaje(r).id,
    frente: claveFrenteViaje(r),
    sentido: r.sentido || '__sin_sentido__',
    material: r.materialNombre || '__sin_material__',
    operacion: r.proyectoOperacion || '__sin_operacion__',
    responsable: claveResponsableViaje(r),
  });
  const seleccion: SeleccionFiltros = useMemo(
    () => ({
      listero: filterListeroSel, empresa: filterCompanySel, camion: filterTruckSel, turno: filterTurnoSel,
      ubicacion: filterUbicacionSel, formato: filterFormatoSel, frente: filterFrenteSel,
      sentido: filterSentidoSel, material: filterMaterialSel, operacion: filterOperacionSel,
      responsable: filterResponsableSel,
    }),
    [filterListeroSel, filterCompanySel, filterTruckSel, filterTurnoSel, filterUbicacionSel, filterFormatoSel, filterFrenteSel, filterSentidoSel, filterMaterialSel, filterOperacionSel, filterResponsableSel]
  );
  const listeroOptions = useMemo(
    () => conCatalogoOpciones(
      opcionesDeEje(dateScopedRows, 'listero', clavesDe, (r) => ({ id: r.listeroId || SIN_LISTERO, label: r.listeroName || 'Sin listero' }), seleccion, cmpText),
      listerosParaTicket.map((l) => ({ id: l.id, label: l.full_name })),
      cmpText,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById, listerosParaTicket]
  );
  const companyOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'empresa', clavesDe, (r) => ({ id: companyOfRow(r).key, label: companyOfRow(r).name }), seleccion, cmpText),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );
  const truckOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'camion', clavesDe,
      // ⭐ LA PLACA VA EN LA ETIQUETA, no solo el código. Todos estos camiones se
      //    llaman igual —"CAMION VOLTEO TORONTO"— así que sin la placa el filtro
      //    mostraba treinta pastillas idénticas y no había forma de saber cuál
      //    tocar. Misma regla que el resumen y el PDF: `placaDeCamion`.
      (r) => {
        if (r.fueraCatalogo) return { id: claveCamion(r), label: `${r.machineCode} (fuera de catálogo)` };
        const t = r.machineryId ? truckById.get(r.machineryId) : undefined;
        const placa = placaDeCamion(t);
        return { id: claveCamion(r), label: placa === '—' ? r.machineCode : `${r.machineCode} · ${placa}` };
      }, seleccion, cmpText),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  // 🧑‍🔧 RESPONSABLE: se cuenta igual que las demás facetas (los otros filtros
  // SI, el suyo NO), pero el valor sale del VIAJE, congelado al registrarlo.
  // El catálogo solo da las etiquetas; no inventa viajes para quien hoy tiene
  // camiones asignados pero no registró ninguno en este rango.
  const responsableOptions = useMemo(
    () => conCatalogoOpciones(
      opcionesDeEje(dateScopedRows, 'responsable', clavesDe,
        (r) => ({
          id: claveResponsableViaje(r),
          label: nombreResponsableDeViaje(r, nombresResponsables),
        }), seleccion, cmpText),
      catalogoResponsables.map((r) => ({ id: r.id, label: nombresResponsables[r.id] || r.name })),
      cmpText,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, catalogoResponsables, nombresResponsables]
  );

  const turnoOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'turno', clavesDe,
      (r) => { const t = turnoDeViaje(r.registeredAt); return { id: t, label: turnoLabel(t) }; }, seleccion, cmpText)
      // Día primero, noche después: es el orden de la jornada. Ordenar por la
      // etiqueta dejaría el orden a merced de cómo colacione el emoji.
      .sort((a, b) => (a.id === b.id ? 0 : a.id === 'day' ? -1 : 1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  // Las OBRAS que aparecen en los viajes del rango. Salen de los viajes y no del
  // catálogo: una obra recién creada, sin un solo viaje, no tiene por qué
  // ofrecerse como filtro — marcarla dejaría la lista vacía sin explicar nada.
  const ubicacionOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'ubicacion', clavesDe,
      (r) => ({
        id: claveUbicacionViaje({ ubicacionId: r.ubicacionId, ubicacionName: r.ubicacionNombre }),
        label: r.ubicacionNombre || SIN_UBICACION_LABEL,
      }), seleccion, cmpText),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  // ── BUSCADOR DE LOS FILTROS (31-ago-2026) ────────────────────────────────
  // La fila de CAMIÓN son treinta pastillas que dicen todas lo mismo. Con el
  // buscador se escribe la placa (o parte del nombre del listero, o la empresa)
  // y quedan las que coinciden. Lo MARCADO no se esconde nunca — ver
  // `filtrarOpciones`.
  const [busqFiltros, setBusqFiltros] = useState('');
  const listeroOptionsVisibles = useMemo(
    () => filtrarOpciones(listeroOptions, busqFiltros, filterListeroSel, norm),
    [listeroOptions, busqFiltros, filterListeroSel]
  );
  const companyOptionsVisibles = useMemo(
    () => filtrarOpciones(companyOptions, busqFiltros, filterCompanySel, norm),
    [companyOptions, busqFiltros, filterCompanySel]
  );
  const truckOptionsVisibles = useMemo(
    () => filtrarOpciones(truckOptions, busqFiltros, filterTruckSel, norm),
    [truckOptions, busqFiltros, filterTruckSel]
  );
  const responsableOptionsVisibles = useMemo(
    () => filtrarOpciones(responsableOptions, busqFiltros, filterResponsableSel, norm),
    [responsableOptions, busqFiltros, filterResponsableSel]
  );
  const ubicacionOptionsVisibles = useMemo(
    () => filtrarOpciones(ubicacionOptions, busqFiltros, filterUbicacionSel, norm),
    [ubicacionOptions, busqFiltros, filterUbicacionSel]
  );

  // 🎟️ FORMATO DE TICKET (23-oct-2026, a pedido: filtrar por formato asignado o sellado)
  const formatoOptions = useMemo(
    () => conCatalogoOpciones(
      opcionesDeEje(dateScopedRows, 'formato', clavesDe,
        (r) => {
          const fmt = formatoDeViaje(r);
          return { id: fmt.id, label: fmt.nombre };
        }, seleccion, cmpText),
      formatosTique.map((f) => ({ id: f.id, label: f.nombre })),
      cmpText,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById, formatosTique, asignacionesFormatos, foliosFormatos]
  );
  const formatoOptionsVisibles = useMemo(
    () => filtrarOpciones(formatoOptions, busqFiltros, filterFormatoSel, norm),
    [formatoOptions, busqFiltros, filterFormatoSel]
  );

  // ⛏️ FRENTE DE TRABAJO (13-nov-2026, a pedido: filtrar por uno o varios frentes en Lista completa de viajes)
  const frenteOptions = useMemo(
    () => conCatalogoOpciones(
      opcionesDeEje(dateScopedRows, 'frente', clavesDe,
        (r) => ({
          id: claveFrenteViaje(r),
          label: r.frenteNombre || 'Sin frente',
        }), seleccion, cmpText),
      frentesActivos.map((f) => ({ id: f.id, label: f.nombre })),
      cmpText,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById, frentesActivos]
  );
  const frenteOptionsVisibles = useMemo(
    () => filtrarOpciones(frenteOptions, busqFiltros, filterFrenteSel, norm),
    [frenteOptions, busqFiltros, filterFrenteSel]
  );

  const sentidoOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'sentido', clavesDe,
      (r) => ({ id: r.sentido || '__sin_sentido__', label: r.sentido === 'entrada' ? '⬇️ Entrada' : r.sentido === 'salida' ? '⬆️ Salida' : 'Sin sentido' }),
      seleccion, cmpText),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  const materialOptions = useMemo(
    () => conCatalogoOpciones(
      opcionesDeEje(dateScopedRows, 'material', clavesDe,
        (r) => ({ id: r.materialNombre || '__sin_material__', label: r.materialNombre || 'Sin material' }),
        seleccion, cmpText),
      materialesActivos.map((m) => ({ id: m.nombre, label: m.nombre })),
      cmpText,
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById, materialesActivos]
  );
  const materialOptionsVisibles = useMemo(
    () => filtrarOpciones(materialOptions, busqFiltros, filterMaterialSel, norm),
    [materialOptions, busqFiltros, filterMaterialSel]
  );

  const operacionOptions = useMemo(
    () => opcionesDeEje(dateScopedRows, 'operacion', clavesDe,
      (r) => ({ id: r.proyectoOperacion || '__sin_operacion__', label: etiquetaProyectoOperacion(r.proyectoOperacion) }),
      seleccion, cmpText),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  /** Cuántas opciones dejó fuera la búsqueda — para no dejar la fila vacía y muda. */
  const ocultasPorBusqueda =
    (listeroOptions.length - listeroOptionsVisibles.length) +
    (companyOptions.length - companyOptionsVisibles.length) +
    (truckOptions.length - truckOptionsVisibles.length) +
    (ubicacionOptions.length - ubicacionOptionsVisibles.length) +
    (formatoOptions.length - formatoOptionsVisibles.length) +
    (frenteOptions.length - frenteOptionsVisibles.length) +
    (responsableOptions.length - responsableOptionsVisibles.length);

  // ⭐ BUSCAR POR NÚMERO DE TICKET (17-sep-2026). Lo escrito en el buscador recorta
  //    la lista SOLO si parece un ticket (dígitos o CDT-…); ver `tiqueBuscado`. Si no,
  //    sigue haciendo lo de siempre: esconder pastillas que no coinciden.
  const busqTique = useMemo(() => tiqueBuscado(busqFiltros), [busqFiltros]);
  const filteredRangeRows = useMemo(
    () => dateScopedRows.filter((r) => pasaFiltros(clavesDe(r), seleccion) && coincideTique(r.folio, busqTique)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById, busqTique]
  );
  // Filtros marcados que no le tocan a NINGÚN viaje del rango — casi siempre uno
  // que quedó puesto de otro día. Es la explicación concreta de una lista vacía.
  // ⚠️ Solo tiene sentido señalar un filtro si HAY viajes que podría estar
  //    tapando. Con el rango vacío, todo lo marcado sale «fuera del rango» y el
  //    mensaje culpaba a un filtro inocente: el usuario lo quitaba y la lista
  //    seguía igual de vacía, porque ese día no se trabajó.
  const filtrosSobrantes = useMemo(
    () => (dateScopedRows.length === 0 ? [] : marcadosFueraDelRango(dateScopedRows, clavesDe, seleccion)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateScopedRows, seleccion, truckById]
  );

  /**
   * VIAJES GLOBALIZADOS: cuántos viajes hizo cada camión, agrupados por empresa,
   * en vez de una línea por viaje. Es lo que pide el cliente para el reporte
   * "no desglosado": camión X → N viajes; y si se filtra por empresa, salen
   * TODOS sus camiones con el total de la empresa y su desglose.
   * Respeta exactamente los mismos filtros que la lista detallada.
   * La cuenta vive en `src/lib/viajesResumen.ts` (función pura, con test propio).
   */
  // `resumirViajes` es una función pura SIN imports (a propósito, ver su
  // cabecera), así que no puede deducir el turno sola: se lo damos ya masticado.
  const filasResumen = useMemo(
    // ⚠️ `ubicacionName` a mano: la fila de la pantalla lo trae como `ubicacionNombre` y
    //    el resumen lo lee como `ubicacionName`. Sin esto, «Agrupar por obra» separaba bien
    //    los viajes (por id) pero rotulaba todas las obras «Sin ubicación» (15-sep-2026).
    () => filteredRangeRows.map((r) => {
      const fmt = formatoDeViaje(r);
      return {
        ...r,
        ubicacionName: r.ubicacionNombre ?? null,
        turno: turnoDeViaje(r.registeredAt),
        formatoId: fmt.id,
        formatoNombre: fmt.nombre,
      };
    }),
    [filteredRangeRows, formatoDeViaje]
  );
  const resumenViajes = useMemo(
    () => resumirViajes(filasResumen, (id) => truckById.get(id), resumenEje),
    [filasResumen, truckById, resumenEje]
  );
  /** El grupo de un viaje en el eje pedido. Las MISMAS claves que usan los filtros
   *  (`clavesDe`) y el resumido: si el detallado agrupara por su cuenta, una obra
   *  podría traer distinta cantidad de viajes en un papel y en el otro. */
  const grupoDeViaje = (r: CamionViajeRow, eje: EjeResumen): { key: string; name: string } => {
    if (eje === 'listero') return { key: r.listeroId || SIN_LISTERO, name: r.listeroName || 'Sin listero' };
    if (eje === 'ubicacion') {
      return {
        key: claveUbicacionViaje({ ubicacionId: r.ubicacionId, ubicacionName: r.ubicacionNombre }),
        name: r.ubicacionNombre || SIN_UBICACION_LABEL,
      };
    }
    if (eje === 'frente') {
      return {
        key: claveFrenteViaje(r),
        name: r.frenteNombre || 'Sin frente',
      };
    }
    if (eje === 'formato') {
      const fmt = formatoDeViaje(r);
      return {
        key: fmt.id,
        name: fmt.nombre,
      };
    }
    if (eje === 'responsable') {
      return {
        key: claveResponsableViaje(r),
        name: nombreResponsableDeViaje(r, nombresResponsables),
      };
    }
    return companyOfRow(r);
  };
  /** El detallado partido por empresa, listero u obra; null = una sola lista. */
  const gruposDetalle = useMemo(
    () => (detalleEje === 'ninguno' ? null : agruparDetalle(filteredRangeRows, (r) => grupoDeViaje(r, detalleEje))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredRangeRows, detalleEje, truckById, nombresResponsables]
  );

  /** «Solo camiones»: los mismos camiones del resumido, sin cantidades y en
   *  orden alfabético. Ver `camionesQueSalieron`. */
  const camionesSalieron = useMemo(() => camionesQueSalieron(resumenViajes), [resumenViajes]);

  // ── CUBICAJE: METROS CÚBICOS POR CAMIÓN (09-sep-2026) ────────────────────
  //
  // Todo el estado vive en un hook aparte (src/components/CubicajeTab.tsx) porque
  // lo necesitan las DOS sub-pestañas: se mide en «Cubicaje» y se imprime desde
  // «Viajes». Si viviera dentro del componente, cambiar de pestaña lo desmontaría
  // y las medidas se perderían justo antes de exportar.
  //
  // ⚠️ NO TOCA LA BASE. El catálogo se lee; las medidas se guardan en el teléfono.
  const camionesCubicaje = useMemo<CamionCubicaje[]>(
    () => catalogoTrucks.map((t) => ({
      id: t.id, code: t.code, plate: t.plate, serial: t.serial,
      marca: t.marca, modelo: t.modelo, companyName: t.companyName,
      // Activa = operativa y NO en espera de instrucciones. Mismo criterio que
      // el conteo de Reportes, para que los dos papeles cuenten igual.
      activo: t.operational !== false && !t.enEspera,
    })),
    [catalogoTrucks]
  );

  const cub = useCubicaje(uid ?? null, camionesCubicaje);
  const [panelTab, setPanelTab] = useState<'viajes' | 'cubicaje'>('viajes');

  /** Cuántos viajes hizo cada camión del catálogo EN LO QUE HAY FILTRADO. Es la
   *  base de los tres modos de reparto: respeta el rango y los filtros de
   *  arriba, así que el volumen nunca cubre un período distinto al del reporte. */
  const viajesPorCamion = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of filteredRangeRows) if (r.machineryId) m.set(r.machineryId, (m.get(r.machineryId) ?? 0) + 1);
    return m;
  }, [filteredRangeRows]);

  /** Los mismos viajes, abiertos POR JORNADA. Es lo que permite guardar el
   *  volumen día por día y, después, buscarlo por un día, por un mes o por un
   *  rango. Sin este corte solo se podría guardar un total del rango entero. */
  const viajesPorDia = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (const r of filteredRangeRows) {
      if (!r.machineryId) continue;
      const j = jornadaDeFecha(new Date(r.registeredAt));
      const d = m.get(r.machineryId) ?? new Map<string, number>();
      d.set(j, (d.get(j) ?? 0) + 1);
      m.set(r.machineryId, d);
    }
    return m;
  }, [filteredRangeRows]);

  /** m³ de cada camión en el rango, según el modo elegido. `porViaje` sale del
   *  total y no al revés: así la columna de cada línea y la sumatoria del pie no
   *  pueden dejar de cuadrar. */
  const volumenCalculado = useMemo(() => {
    const filas = Array.from(viajesPorCamion.entries()).map(([key, viajes]) => {
      const md = cub.porTruck.get(key);
      return { key, viajes, m3Tolva: md ? volumenDe(md) : 0, manual: cubNum(cub.manual[key]) };
    });
    return repartirVolumen(cub.modo, filas, cubNum(cub.totalGlobal));
  }, [viajesPorCamion, cub.porTruck, cub.modo, cub.manual, cub.totalGlobal]);

  /**
   * ⭐ LO GUARDADO MANDA, jornada por jornada.
   *
   * Un reporte de un mes viejo tiene que salir HOY con los mismos números que
   * salió aquel día. Si mandara el cálculo, cambiar el modo o corregir una
   * medida reescribiría el pasado en silencio y dos impresiones del mismo mes
   * no coincidirían. Lo que no se guardó se sigue calculando al vuelo.
   */
  const volumenPorCamion = useMemo(() => {
    const pv = new Map<string, number>();
    volumenCalculado.forEach((v, id) => pv.set(id, v.porViaje));
    return volumenConGuardado(pv, viajesPorDia, cub.guardadas);
  }, [volumenCalculado, viajesPorDia, cub.guardadas]);

  /**
   * ⛏️ Los camiones para la hoja de FRENTES, con lo que sus columnas opcionales
   * necesitan (03-oct-2026): medidas y capacidad de la tolva (de Cubicaje) y el
   * estado de la ficha. Solo agrega datos para pintar; la asignación no cambia.
   */
  const camionesFrentes = useMemo<CamionParaFrente[]>(() => allTrucks.map((t) => {
    const md = cub.porTruck.get(t.id);
    const m3 = md ? volumenDe(md) : 0;
    return {
      ...t,
      medidas: md && m3 > 0 ? `${dimsTexto(md)} m` : null,
      clasificacion: m3 > 0 ? etiquetaClase(m3) : null,
      estado: !t.operational ? 'Retirada' : t.enEspera ? 'En espera' : 'Operativa',
    };
  }), [allTrucks, cub.porTruck]);

  /**
   * Lo del DÍA para la hoja de frentes: obra, chofer, turno, estado y viajes de
   * cada camión en esa jornada (7am a 7am), sacado de SUS viajes. Si la lectura
   * falla, lanza: la hoja avisa en vez de salir con columnas vacías.
   */
  const datosDelDiaFrentes = useCallback(async (jornadaISO: string) => {
    const { rows, error } = await listTodosLosViajes(jornadaWindowISO(jornadaISO));
    if (error) throw new Error(error);
    const acc = new Map<string, { obras: Set<string>; choferes: Set<string>; turnos: Set<Turno>; estados: Set<string>; viajes: number }>();
    rows.forEach((r) => {
      if (!r.machineryId) return;
      const a = acc.get(r.machineryId) ?? { obras: new Set(), choferes: new Set(), turnos: new Set(), estados: new Set(), viajes: 0 };
      a.viajes += 1;
      if (r.ubicacionNombre) a.obras.add(r.ubicacionNombre.trim());
      if (r.choferName) a.choferes.add(r.choferName.trim());
      if (r.estadoMaquina) a.estados.add(r.estadoMaquina.trim());
      a.turnos.add(turnoDeViaje(r.registeredAt));
      acc.set(r.machineryId, a);
    });
    const out = new Map<string, DatosDelDiaFrente>();
    acc.forEach((a, id) => out.set(id, {
      obra: Array.from(a.obras).join(' / ') || null,
      chofer: Array.from(a.choferes).join(' / ') || null,
      turno: a.turnos.has('day') && a.turnos.has('night') ? 'Día y noche' : a.turnos.has('night') ? 'Noche' : 'Día',
      estado: Array.from(a.estados).join(' / ') || null,
      viajes: a.viajes,
    }));
    return out;
  }, []);

  /** id del camión → m³ de un viaje, para la columna opcional del PDF de pagos. */
  const m3PorViajePago = useMemo(() => {
    const m = new Map<string, number>();
    volumenPorCamion.forEach((v, id) => m.set(id, v.porViaje));
    return m;
  }, [volumenPorCamion]);

  /** Días guardados a los que hoy les corresponden otros viajes. No se corrige
   *  solo: se avisa. Corregirlo en silencio cambiaría un número ya cobrado. */
  const diasDesactualizados = useMemo(() => {
    let n = 0;
    volumenPorCamion.forEach((v) => { n += v.desactualizados; });
    return n;
  }, [volumenPorCamion]);

  /** Un resumido sin conteo de viajes Y sin m³ es una tabla de camiones sin una
   *  sola cifra. Se avisa en pantalla y se bloquea la exportación. */
  const avisoReporte = reporteSinCifras(cub.op, reporteModo === 'resumen')
    ? '⚠️ Con «Conteo de viajes» y «Metros cúbicos» apagados, el resumido queda sin ninguna cifra. Enciende al menos uno.'
    : null;

  // Viajes cuya columna `shift` contradice a su hora — pasa al corregir una hora
  // cruzando las 7am o las 7pm. No se corrige solo: se DICE, para que nadie
  // concluya que el reporte cambió de números por su cuenta.
  const viajesConTurnoDesacordado = useMemo(
    () => filteredRangeRows.filter((r) => desacuerdoDeTurno(r.shift, r.registeredAt)).length,
    [filteredRangeRows]
  );

  // Metas por camión (editable).
  const [metaEdits, setMetaEdits] = useState<Record<string, string>>({});
  const saveMeta = async (truckId: string) => {
    const raw = (metaEdits[truckId] ?? '').trim();
    const n = raw === '' ? null : Math.max(0, Math.round(Number(raw.replace(',', '.'))));
    if (raw !== '' && !Number.isFinite(n)) { toast.error('Meta inválida.'); return; }
    const { error } = await setMetaCamion(truckId, n);
    if (error) { toast.error(error); return; }
    setMetasByTruck((prev) => ({ ...prev, [truckId]: n }));
    toast.success('Meta actualizada.');
  };

  // ⚖️ Taras por camión (editable, solo full — el RLS de `camion_taras` lo
  //    exige igual; acá solo se evita el error feo). SE GUARDA SIEMPRE EN KILOS:
  //    es el catálogo oficial. Lo que cambia (27-sep-2026, a pedido) es en qué
  //    unidad se TECLEA: Kg o toneladas, con las mismas pastillas del registro.
  const [taraEdits, setTaraEdits] = useState<Record<string, string>>({});
  const [taraUnidad, setTaraUnidad] = useState<UnidadPeso>('kg');
  // 🔎 El buscador de la lista de taras (27-sep-2026, a pedido): con 60+
  // camiones, cargar la tara de UNO era pura rueda de ratón. Mismos campos
  // que el buscador del listero: código, placa, serial, marca, modelo, empresa.
  const [taraQuery, setTaraQuery] = useState('');
  const tarasPorResponsable = useMemo(
    () => (responsablesVigentesSelArray.length === 0
      ? camionesEnObra
      : camionesEnObra.filter((t) => pasaRespVigente(t.id))),
    [camionesEnObra, responsablesVigentesSelArray, responsableVigenteClavePorCamion],
  );
  const tarasFiltradas = useMemo(() => {
    const nq = norm(taraQuery.trim());
    if (!nq) return tarasPorResponsable;
    return tarasPorResponsable.filter((t) =>
      [t.code, t.clasificacion, t.marca, t.modelo, t.plate, t.serial, t.companyName]
        .some((f) => f != null && norm(String(f)).includes(nq)));
  }, [tarasPorResponsable, taraQuery]);
  /** La tara guardada (kg), mostrada en la unidad elegida para poder editarla
   *  sin convertir de cabeza. En toneladas va con coma: leerNumero la entiende. */
  const taraMostrada = (kg: number) => taraUnidad === 'kg' ? String(kg) : String(kg / 1000).replace('.', ',');
  const saveTara = async (truckId: string) => {
    const raw = (taraEdits[truckId] ?? '').trim();
    if (raw === '') return; // vaciar el campo no borra: para eso está el ✕, que confirma
    const kg = pesoTecleadoAKg(raw, taraUnidad);
    if (kg <= 0) { toast.error(`La tara tiene que ser un peso en ${taraUnidad === 'kg' ? 'Kg' : 'toneladas'} mayor que cero.`); return; }
    const { error } = await setTaraCamion(truckId, kg, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTaraEdits((prev) => { const p = { ...prev }; delete p[truckId]; return p; });
    setTarasRecarga((x) => x + 1);
    toast.success(`Tara guardada: ${kgTexto(kg)}.`);
  };
  const borrarTara = async (truckId: string, code: string) => {
    const ok = await confirm({
      title: 'Quitar la tara',
      message: `¿Quitar la tara de ${code}? Los viajes YA registrados conservan la suya (quedó congelada); los PRÓXIMOS van a pedir tara tecleada a mano.`,
      confirmText: 'Quitar',
      cancelText: 'Cancelar',
    });
    if (!ok) return;
    const { error } = await quitarTaraCamion(truckId);
    if (error) { toast.error(error); return; }
    setTarasRecarga((x) => x + 1);
    toast.success('Tara quitada.');
  };
  /** 🚫 Marca o desmarca «no pasa por romana». La tara guardada NO se toca:
   *  queda esperando por si el camión vuelve a pasar. */
  const toggleExentoRomana = async (truckId: string, code: string) => {
    const yaExento = taras.get(truckId)?.exentoRomana === true;
    if (!yaExento) {
      const ok = await confirm({
        title: 'No pasa por romana',
        message: `A ${code} ya no se le va a exigir peso ni foto: el listero lo registra con un toque, como antes. Sus viajes salen SIN peso (con raya) y no suman kilos. ¿Lo marcas?`,
        confirmText: '🚫 No pasa por romana',
        cancelText: 'Cancelar',
      });
      if (!ok) return;
    }
    const { error } = await setExentoRomana(truckId, !yaExento, listeroName || null);
    if (error) { toast.error(error); return; }
    setTarasRecarga((x) => x + 1);
    toast.success(yaExento ? `${code} vuelve a pasar por romana: sus próximos viajes exigen peso y foto.` : `${code} marcado: no pasa por romana.`);
  };

  // ⛽ Combustible diario por maquinaria en el apartado de Tara de romana y Reporte de taras
  const [taraCombFecha, setTaraCombFecha] = useState<string>(() => caracasBusinessToday());
  const [taraCombDia, setTaraCombDia] = useState<Record<string, CombustibleTaraEntry>>({});
  const [taraCombEdits, setTaraCombEdits] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(taraCombFecha)) return;
    leerCombustibleTarasDia(taraCombFecha).then((mapa) => {
      if (!vivo) return;
      setTaraCombDia(mapa);
    });
    return () => { vivo = false; };
  }, [taraCombFecha, tarasRecarga]);

  const cambiarDiaCombustibleTara = (deltaDias: number) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(taraCombFecha)) return;
    const [y, m, d] = taraCombFecha.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDias));
    const pad = (n: number) => String(n).padStart(2, '0');
    setTaraCombFecha(`${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`);
    setTaraCombEdits({});
  };

  const saveCombustibleTara = async (truckId: string) => {
    const raw = (taraCombEdits[truckId] ?? '').trim();
    if (raw === '') return;
    const litros = leerNumero(raw);
    if (!Number.isFinite(litros) || litros <= 0) {
      toast.error('La cantidad de combustible tiene que ser mayor que 0 litros.');
      return;
    }
    const { error } = await guardarCombustibleTaraCamion(taraCombFecha, truckId, litros, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTaraCombDia((prev) => ({
      ...prev,
      [truckId]: { litros: Math.round(litros * 10) / 10, updatedByNombre: listeroName || null, updatedAt: new Date().toISOString() },
    }));
    setTaraCombEdits((prev) => { const p = { ...prev }; delete p[truckId]; return p; });
    toast.success(`Combustible guardado para el ${dmy(taraCombFecha)}: ${Math.round(litros * 10) / 10} L.`);
  };

  const borrarCombustibleTara = async (truckId: string, code: string) => {
    const { error } = await guardarCombustibleTaraCamion(taraCombFecha, truckId, null, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTaraCombDia((prev) => {
      const n = { ...prev };
      delete n[truckId];
      return n;
    });
    setTaraCombEdits((prev) => { const p = { ...prev }; delete p[truckId]; return p; });
    toast.success(`Combustible del ${dmy(taraCombFecha)} quitado de ${code}.`);
  };

  const tarasConCombustible = useMemo(() => {
    const m = new Map<string, TaraCamion & { combustibleLitros?: number | null }>();
    taras.forEach((v, k) => {
      m.set(k, { ...v, combustibleLitros: taraCombDia[k]?.litros ?? null });
    });
    return m;
  }, [taras, taraCombDia]);

  const camionesEnObraConCombustible = useMemo(() => {
    return camionesEnObra.map((c) => ({
      ...c,
      combustibleLitros: taraCombDia[c.id]?.litros ?? null,
    }));
  }, [camionesEnObra, taraCombDia]);

  // Permitir ocultar o mostrar la columna de tara en la lista de esta pantalla
  const [ocultarTaraEnPantalla, setOcultarTaraEnPantalla] = useState(false);

  const resumenCombDia = useMemo(() => {
    let equipos = 0;
    let totalLitros = 0;
    for (const c of camionesEnObra) {
      const l = taraCombDia[c.id]?.litros;
      if (l != null && l > 0) {
        equipos += 1;
        totalLitros += l;
      }
    }
    return { equipos, totalLitros: Math.round(totalLitros * 10) / 10 };
  }, [camionesEnObra, taraCombDia]);

  // 🧾 Administración de TIPOS DE VIAJE (solo full; el RLS lo exige igual).
  const [nuevoTipoNombre, setNuevoTipoNombre] = useState('');
  const [nuevoTipoTarifa, setNuevoTipoTarifa] = useState('');
  // ⚖️ Nace POR VIAJE, que es lo que han sido todos los tipos hasta hoy: una
  //    opción nueva que cambia el precio del que no la pidió es una trampa.
  const [nuevoTipoUnidad, setNuevoTipoUnidad] = useState<UnidadTarifaViaje>('viaje');
  const [tipoTarifaEdits, setTipoTarifaEdits] = useState<Record<string, string>>({});
  const [tipoOcupado, setTipoOcupado] = useState(false);
  const crearTipo = async () => {
    if (tipoOcupado) return;
    setTipoOcupado(true);
    try {
      const tarifa = nuevoTipoTarifa.trim() === '' ? null : leerNumero(nuevoTipoTarifa);
      const { error } = await crearTipoViaje(nuevoTipoNombre, tarifa, uid || null, listeroName || null, nuevoTipoUnidad);
      if (error) { toast.error(error); return; }
      setNuevoTipoNombre(''); setNuevoTipoTarifa(''); setNuevoTipoUnidad('viaje');
      setTiposRecarga((x) => x + 1);
      toast.success(nuevoTipoUnidad === 'ton'
        ? 'Tipo de viaje creado, POR TONELADA. Sus viajes pagan la tarifa × las toneladas del peso a pagar, así que exigen peso cargado.'
        : 'Tipo de viaje creado. Los listeros ya lo ven al registrar.');
    } finally { setTipoOcupado(false); }
  };
  const guardarTarifaTipo = async (t: TipoViaje) => {
    const raw = (tipoTarifaEdits[t.id] ?? '').trim();
    if (raw === '') return;
    const tarifa = leerNumero(raw);
    const { error } = await editarTipoViaje(t.id, { tarifaUsd: tarifa }, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTipoTarifaEdits((prev) => { const p = { ...prev }; delete p[t.id]; return p; });
    setTiposRecarga((x) => x + 1);
    toast.success(`Tarifa de «${t.nombre}» guardada: ${tarifaTexto(tarifa, t.unidad)}. Solo aplica a los viajes que vengan; los registrados llevan la suya congelada.`);
  };
  // ⚖️ CAMBIAR LA UNIDAD DE UN TIPO (07-oct-2026). Se pregunta porque multiplica
  //    o divide por veinte lo que cobra ese tipo de aquí en adelante — y porque
  //    pasarlo a tonelada hace que sus viajes SIN PESO dejen de pagarse.
  const cambiarUnidadTipo = async (t: TipoViaje) => {
    const aTon = t.unidad !== 'ton';
    const ok = await confirm({
      title: aTon ? 'Cobrar por TONELADA' : 'Cobrar por VIAJE',
      message: aTon
        ? `«${t.nombre}» pasaría a cobrar $${t.tarifaUsd ?? '—'} POR CADA TONELADA del peso a pagar, en vez de por el viaje entero. Ojo con dos cosas: la tarifa casi seguro hay que bajarla (no es lo mismo $30 el viaje que $30 la tonelada), y sus viajes SIN PESO cargado dejan de pagarse hasta que alguien les meta la romana. Los viajes YA registrados no cambian.`
        : `«${t.nombre}» volvería a cobrar $${t.tarifaUsd ?? '—'} por el viaje entero, pese lo que pese. Los viajes YA registrados no cambian.`,
      confirmText: aTon ? 'Cobrar por tonelada' : 'Cobrar por viaje',
      cancelText: 'Cancelar',
    });
    if (!ok) return;
    const { error } = await editarTipoViaje(t.id, { unidad: aTon ? 'ton' : 'viaje' }, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTiposRecarga((x) => x + 1);
    toast.success(`«${t.nombre}» ahora cobra ${aTon ? 'POR TONELADA' : 'POR VIAJE'}. Solo para los viajes que vengan.`);
  };
  const toggleActivoTipo = async (t: TipoViaje) => {
    if (t.activo) {
      const ok = await confirm({
        title: 'Apagar el tipo',
        message: `«${t.nombre}» deja de ofrecerse a los listeros. Los viajes que ya lo llevan NO cambian (el tipo va congelado en cada viaje). ¿Lo apagas?`,
        confirmText: 'Apagar',
        cancelText: 'Cancelar',
      });
      if (!ok) return;
    }
    const { error } = await setActivoTipoViaje(t.id, !t.activo, uid || null, listeroName || null);
    if (error) { toast.error(error); return; }
    setTiposRecarga((x) => x + 1);
    toast.success(t.activo ? `«${t.nombre}» apagado.` : `«${t.nombre}» prendido: los listeros ya lo ven.`);
  };

  // Compartir / exportar el reporte del rango filtrado (mismo mecanismo PDF
  // que el resto del sistema, ver src/lib/pdf.ts + CoordinadorOperadoresScreen).
  const [shareBusy, setShareBusy] = useState(false);
  const compartirReporte = async () => {
    // ⚠️ Un reporte sacado sobre una lectura fallida sale con menos viajes de los
    //    que hay y NO lo dice. Se cobra por viaje: mejor no emitirlo.
    if (rangeError) {
      toast.error(`No se pueden exportar los viajes ahora (${motivoLegible(rangeError)}). El reporte saldría incompleto.`);
      return;
    }
    // Mismo criterio: un reporte que sale en 0 porque el filtro está mal puesto
    // parece un reporte de un día flojo. Mejor no emitirlo y decir qué corregir.
    if (rangoInvalido) {
      toast.error(`El rango está al revés: DESDE (${dmy(rangeBounds.desde)}) es posterior a HASTA (${dmy(rangeBounds.hasta)}). Corrige las fechas.`);
      return;
    }
    if (sinDiasMarcados) {
      toast.error('No hay ningún día marcado. Agrega al menos uno con «+ agregar día».');
      return;
    }
    // Las filas que hay en pantalla todavía son de otro rango: el PDF saldría
    // con el subtítulo del rango nuevo y los viajes del viejo.
    if (rangeLoading || rangeDesactualizado) {
      toast.error('Los viajes de ese rango todavía se están cargando. Espera a que termine.');
      return;
    }
    // Un resumido con el conteo de viajes Y los m³ apagados es una tabla de
    // camiones sin una sola cifra: parece un reporte y no dice nada.
    if (reporteSinCifras(cub.op, reporteModo === 'resumen')) {
      toast.error('El resumido quedaría sin ninguna cifra. Enciende «Conteo de viajes» o «Metros cúbicos» en «Qué sale en el reporte».');
      return;
    }
    setShareBusy(true);
    try {
      // ⭐ ÚLTIMA COMPROBACIÓN (03-dic-2026): ¿lo que hay en pantalla es TODO lo que
      //    hay en la base para este rango? Un solo conteo, sin bajar filas. Si no
      //    cuadra (llegaron, se borraron o se corrigieron viajes), el reporte
      //    saldría con menos o más viajes de los que hay: mejor no emitirlo y
      //    refrescar. Si no se puede contar (sin red), no se bloquea nada.
      const enBase = await contarViajesRango(desdeISO, hastaExclusivoISO);
      if (enBase != null && enBase !== rangeRows.length) {
        toast.error(`Hay ${enBase} viajes en ese rango y en pantalla ${rangeRows.length}: se está actualizando la lista. Espera unos segundos y toca de nuevo «Compartir / exportar».`);
        loadRangeRows();
        return;
      }
      const esc = (t: any) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      // Un camión fuera de catálogo no tiene ficha: se imprime la seña que anotó
      // el listero (placa dicha, empresa, "el rojo de Pérez") y se marca como tal,
      // para que quien lea el reporte NO lo confunda con un camión de la flota.
      const placaDe = (r: CamionViajeRow) => {
        if (r.fueraCatalogo) return `⚠️ FUERA DE CATÁLOGO${r.camionRef ? ` · ${r.camionRef}` : ''}`;
        const t = r.machineryId ? truckById.get(r.machineryId) : undefined;
        return placaDeCamion(t);
      };

      // Un encabezado común que deja constancia de con qué filtros se sacó, para
      // que el reporte se pueda auditar después sin adivinar.
      // Los nombres salen de lo MARCADO, no de las opciones visibles: si un
      // filtro quedó puesto sobre algo que este rango no tiene, igual hay que
      // decirlo en el encabezado — es la explicación de por qué salió corto.
      // ⚠️ `esc()` también acá. El subtítulo se interpola CRUDO en el HTML del
      //    PDF (src/lib/pdf.ts), y estos nombres los teclea gente: el código de
      //    un camión «fuera de catálogo» lo escribe el listero a mano. Un `<`
      //    suelto rompe el documento; algo peor, lo reescribe.
      const filtros = [
        filterCompanySel.size ? `Empresas: ${esc(Array.from(filterCompanySel.values()).join(', '))}` : null,
        filterTruckSel.size ? `Camiones: ${esc(Array.from(filterTruckSel.values()).join(', '))}` : null,
        filterListeroSel.size ? `Listeros: ${esc(Array.from(filterListeroSel.values()).join(', '))}` : null,
        filterTurnoSel.size ? `Turno: ${esc(Array.from(filterTurnoSel.values()).join(', '))}` : null,
        filterUbicacionSel.size ? `Obras: ${esc(Array.from(filterUbicacionSel.values()).join(', '))}` : null,
        filterFrenteSel.size ? `Frentes: ${esc(Array.from(filterFrenteSel.values()).join(', '))}` : null,
        filterFormatoSel.size ? `Formatos: ${esc(Array.from(filterFormatoSel.values()).join(', '))}` : null,
        filterResponsableSel.size ? esc(etiquetaFiltroResponsables(Array.from(filterResponsableSel.keys()), nombresResponsables)) : null,
      ].filter(Boolean).join(' · ');

      // ── RESUMIDO (globalizado): total de viajes por camión, agrupado por
      //    empresa O POR LISTERO, con el total de cada grupo y el total general.
      //    Sin una línea por viaje — es justo lo contrario del detallado.
      //
      //    El HTML es UNO SOLO para los dos ejes: lo único que cambia son los
      //    rótulos. Si se partiera en dos plantillas, cualquier arreglo futuro
      //    habría que hacerlo dos veces y los totales podrían dejar de cuadrar.
      // Los tres ejes se rotulan desde un solo sitio: dos ternarios encadenados en
      // cada punto del PDF acabarian discrepando entre si.
      const icoGrupo = porUbicacion ? '🏗️' : porListero ? '👤' : porFrente ? '⛏️' : porFormato ? '🎟️' : porResponsable ? '🧑‍🔧' : '🏢';
      const palabraGrupo = porUbicacion ? 'obra(s)' : porListero ? 'listero(s)' : porFrente ? 'frente(s)' : porFormato ? 'formato(s)' : porResponsable ? 'responsable(s)' : 'empresa(s)';
      // Un 0 en una columna de números se lee peor que un guion: la fila del
      // camión que solo trabaja de día queda limpia en vez de arrastrar un
      // «0» en la de noche.
      const num = (n: number) => (n > 0 ? String(n) : '—');

      // ── QUÉ COLUMNAS LLEVA ESTE REPORTE (09-sep-2026) ──────────────────
      //
      // Las columnas ya no están escritas a mano en el HTML: las decide
      // `columnasDetalle`/`columnasResumen` a partir de los interruptores de
      // «Qué sale en el reporte», y `valoresEnOrden` toma de cada fila justo
      // esas y en ese orden. Así encabezado, celdas y pie no pueden
      // desalinearse: los tres salen de la MISMA lista.
      //
      // ⚠️ Con todo por defecto, las columnas son EXACTAMENTE las de siempre.
      const op = cub.op;
      const medidaDe = (id: string | null | undefined) => (id ? cub.porTruck.get(id) : undefined);
      // Marca y modelo salen de la ficha del catálogo; si no los tiene, de lo que
      // se escribió al medir. Nunca al revés: manda el catálogo.
      const marcaModeloDe = (id: string | null | undefined) => {
        const t = id ? truckById.get(id) : undefined;
        const m = medidaDe(id);
        return [t?.marca || m?.marca, t?.modelo || m?.modelo].filter(Boolean).join(' ') || '—';
      };
      const dimsDe = (id: string | null | undefined) => dimsTexto(medidaDe(id)) || '—';
      // La empresa de un camión del resumen, por su clave. Uno fuera de catálogo
      // no tiene ficha: raya, no «Sin empresa», que sería afirmar algo.
      const empresaDe = (key: string) => {
        const t = truckById.get(key);
        return t ? (t.companyName || 'Sin empresa') : '—';
      };
      const claseDe = (id: string | null | undefined) => {
        const m = medidaDe(id);
        return m ? etiquetaClase(volumenDe(m)) : '—';
      };
      // ⚠️ El m³ de una línea del RESUMIDO es `porViaje × sus viajes`, NO el total
      //    del camión. Agrupando por listero un mismo camión aparece bajo cada
      //    listero que lo registró: con el total entero en cada uno, el reporte
      //    sumaría el mismo volumen dos y tres veces.
      const porViajeDe = (key: string) => volumenPorCamion.get(key)?.porViaje ?? 0;
      const m3Fila = (key: string, viajes: number) => redondear(porViajeDe(key) * viajes);
      const totalM3 = sumaVolumen(volumenPorCamion);
      // ── EL PESO DE ROMANA en el papel (26-sep-2026). Kilos que EXISTEN: los
      //    viajes sin peso (anteriores) no suman ni aparecen como cero. Un
      //    total en 0 se imprime como raya: «0,00 Kg» diría que se pesó nada.
      //    Desde el 28-sep el papel puede salir en TONELADAS (solo el texto:
      //    el dato guardado y las sumas siguen en kilos).
      // ⭐ LOS PESOS DE ESTE PAPEL VAN CON UN SOLO DECIMAL, EN LA UNIDAD QUE
      //    SEA (07-oct-2026: «redondea la cifra» → «que sea un solo decimal»
      //    → «déjale un solo decimal como el ejemplo», con el papel de otro
      //    sistema de patrón). Toneladas Y kilos: lo que se busca es que toda
      //    la columna se lea igual, no afinar cada unidad por su lado.
      //    El TICKET sigue con TRES: se firma en el CDT y ahí un redondeo de
      //    5 kg sí importa (ver `tonTexto` en viajesPeso.ts).
      const kgOpc = (n: number | null | undefined) => (pesoUnidadRep === 't' ? tonTextoOpcional(n, 1) : kgTextoOpcional(n, 1)) ?? '—';
      const kgPie = (n: number) => (n > 0 ? (pesoUnidadRep === 't' ? tonTexto(n, 1) : kgTexto(n, 1)) : '—');
      const netoDeFilas = (fs: CamionViajeRow[]) => fs.reduce((a, r) => a + (r.pesoNetoKg ?? 0), 0);
      const brutoDeFilas = (fs: CamionViajeRow[]) => fs.reduce((a, r) => a + (r.pesoBrutoKg ?? 0), 0);
      const taraDeFilas = (fs: CamionViajeRow[]) => fs.reduce((a, r) => a + (r.pesoTaraKg ?? 0), 0);

      /** Arma una tabla con las columnas visibles. `pie` ya viene con su HTML
       *  hecho (lleva <b>), así que NO se escapa: lo arma este mismo archivo. */
      const tabla = (
        cols: { key: string; head: string; num?: boolean }[],
        filas: string[][],
        pie: string[],
      ) => {
        const al = (i: number) => (cols[i]?.num ? ' style="text-align:right"' : '');
        return `
        <table>
          <thead><tr>${cols.map((c, i) => `<th${al(i)}>${esc(c.head)}</th>`).join('')}</tr></thead>
          <tbody>
            ${filas.map((f) => `<tr>${f.map((v, i) => `<td${al(i)}>${esc(v)}</td>`).join('')}</tr>`).join('')}
          </tbody>
          <tfoot><tr>${pie.map((v, i) => `<td${al(i)}>${v}</td>`).join('')}</tr></tfoot>
        </table>`;
      };

      // ── RESUMIDO (globalizado): total de viajes por camión, agrupado por
      //    empresa O POR LISTERO, con el total de cada grupo y el total general.
      //    Sin una línea por viaje — es justo lo contrario del detallado.
      //
      //    El HTML es UNO SOLO para los dos ejes: lo único que cambia son los
      //    rótulos. Si se partiera en dos plantillas, cualquier arreglo futuro
      //    habría que hacerlo dos veces y los totales podrían dejar de cuadrar.
      // El eje decide qué columna sobra: la suya ya está en el encabezado del grupo.
      const colsR = columnasResumen(op, resumenEje, pesoUnidadRep);
      const bodyResumen = `
        <p class="tot">TOTAL GENERAL: ${op.viajes ? `${resumenViajes.total} viaje(s) · ` : ''}${resumenViajes.totalCamiones} camión(es) · ${resumenViajes.empresas.length} ${palabraGrupo}${op.m3 ? ` · ${m3Texto(totalM3, 1)} m³` : ''}${op.pesoNeto ? ` · peso a pagar ${kgPie(resumenViajes.netoKg)}` : ''}${op.pesoPromedio ? ` · promedio por viaje ${kgPie(resumenViajes.total > 0 ? resumenViajes.netoKg / resumenViajes.total : 0)}` : ''}
          ${op.viajes ? `<br><span style="font-weight:600">${turnoLabelConHorario('day')}: ${resumenViajes.dia} · ${turnoLabelConHorario('night')}: ${resumenViajes.noche}</span>` : ''}</p>
        ${resumenViajes.empresas.map((e) => {
          const g3 = redondear(e.camiones.reduce((a, c) => a + m3Fila(c.key, c.viajes), 0));
          const cab = [
            op.viajes ? `${e.total} viaje(s)` : null,
            `${e.camiones.length} camión(es)`,
            op.viajes ? `${turnoLabel('day')} ${e.dia} · ${turnoLabel('night')} ${e.noche}` : null,
            op.m3 ? `${m3Texto(g3, 1)} m³` : null,
            op.pesoNeto ? `a pagar ${kgPie(e.netoKg)}` : null,
          ].filter(Boolean).join(' · ');
          const filas = e.camiones.map((c) => valoresEnOrden(colsR, {
            camion: c.code,
            // Faltaba: con «Empresa» encendida y agrupando por listero u obra,
            // la columna salía toda en raya.
            empresa: empresaDe(c.key),
            placa: c.placa,
            marcaModelo: marcaModeloDe(c.key),
            dims: dimsDe(c.key),
            clase: claseDe(c.key),
            dia: num(c.dia),
            noche: num(c.noche),
            viajes: String(c.viajes),
            m3: m3Texto(m3Fila(c.key, c.viajes), 1),
            pesoNeto: kgPie(c.netoKg),
            // 📊 Promedio por viaje de ESE camión (29-sep-2026). Sin viajes no se
            // divide; sin peso, la raya la pone kgPie.
            pesoPromedio: kgPie(c.viajes > 0 ? c.netoKg / c.viajes : 0),
          }));
          const pie = colsR.map((c, i) => (
            i === 0 ? `<b>Total ${esc(e.name)}</b>`
              : c.key === 'dia' ? `<b>${num(e.dia)}</b>`
              : c.key === 'noche' ? `<b>${num(e.noche)}</b>`
              : c.key === 'viajes' ? `<b>${e.total}</b>`
              : c.key === 'm3' ? `<b>${m3Texto(g3, 1)}</b>`
              : c.key === 'pesoNeto' ? `<b>${kgPie(e.netoKg)}</b>`
              : c.key === 'pesoPromedio' ? `<b>${kgPie(e.total > 0 ? e.netoKg / e.total : 0)}</b>` : ''
          ));
          return `<h3>${icoGrupo} ${esc(e.name)} — ${cab}</h3>${tabla(colsR, filas, pie)}`;
        }).join('')}`;

      // ── SOLO CAMIONES (14-sep-2026): qué camiones salieron, sin cuántos
      //    viajes hizo cada uno ni m³. Mismos filtros y mismo eje que el resumido.
      const colsC = columnasCamiones(op, resumenEje);
      const bodyCamiones = `
        <p class="tot">${camionesSalieron.totalCamiones} camión(es) · ${camionesSalieron.grupos.length} ${palabraGrupo}</p>
        ${camionesSalieron.grupos.map((g) => {
          const filas = g.camiones.map((c, i) => valoresEnOrden(colsC, {
            n: i + 1,
            camion: c.code,
            empresa: empresaDe(c.key),
            placa: c.placa,
            marcaModelo: marcaModeloDe(c.key),
            dims: dimsDe(c.key),
            clase: claseDe(c.key),
          }));
          const pie = colsC.map((_, i) => (i === 1 ? `<b>${g.camiones.length} camión(es)</b>` : ''));
          return `<h3>${icoGrupo} ${esc(g.name)} — ${g.camiones.length} camión(es)</h3>${tabla(colsC, filas, pie)}`;
        }).join('')}`;

      // ── DETALLADO: una línea por viaje, con las columnas que estén encendidas.
      // ⚠️ El eje del DETALLADO es el suyo (`detalleEje`), no el del resumido. Antes se
      //    le pasaba `resumenEje`: quien había mirado el resumido «por obra» sacaba
      //    después el detallado SIN la columna Obra (la librería la omite porque la da
      //    por puesta en el encabezado del grupo) y sin ningún encabezado que la dijera.
      const ejeD: EjeResumen = detalleEje === 'ninguno' ? 'empresa' : detalleEje;
      const colsD = columnasDetalle(op, ejeD, pesoUnidadRep);
      const filaD = (r: CamionViajeRow) => valoresEnOrden(colsD, {
        fecha: fmtFecha(r.registeredAt),
        hora: fmtHora(r.registeredAt),
        empresa: companyOfRow(r).name,
        camion: r.machineCode,
        // El nombre GRABADO en el viaje, no el del catálogo de hoy: si la obra se
        // renombró o se borró, el papel tiene que seguir diciendo dónde fue.
        ubicacion: r.ubicacionNombre || SIN_UBICACION_LABEL,
        frente: r.frenteNombre || 'Sin frente',
        // 🧭 La zona congelada en el viaje (03-oct-2026): la misma del pago.
        //    Sin zona = raya, no se adivina (el CDT no la tenía ese día).
        zona: r.zonaPago === 'este' ? 'Este' : r.zonaPago === 'oeste' ? 'Oeste' : '—',
        sentido: r.sentido ? etiquetaSentidoViaje(r.sentido) : '—',
        material: r.materialNombre || '—',
        operacion: r.proyectoOperacion ? etiquetaProyectoOperacion(r.proyectoOperacion) : '—',
        placa: placaDe(r),
        marcaModelo: marcaModeloDe(r.machineryId),
        dims: dimsDe(r.machineryId),
        m3: m3Texto(r.machineryId ? porViajeDe(r.machineryId) : 0, 1),
        pesoBruto: kgOpc(r.pesoBrutoKg),
        pesoTara: kgOpc(r.pesoTaraKg),
        pesoNeto: kgOpc(r.pesoNetoKg),
        clase: claseDe(r.machineryId),
        chofer: r.choferName ?? '—',
        listero: r.listeroName,
        turno: TURNO_NOMBRE[turnoDeViaje(r.registeredAt)],
        estado: r.estadoMaquina ?? '—',
      });
      const filasD = filteredRangeRows.map(filaD);
      const pieD = colsD.map((c, i) => (
        i === 0 ? `<b>Total: ${filteredRangeRows.length} viajes</b>`
          : c.key === 'm3' ? `<b>${m3Texto(totalM3, 1)}</b>`
          : c.key === 'pesoBruto' ? `<b>${kgPie(brutoDeFilas(filteredRangeRows))}</b>`
          : c.key === 'pesoTara' ? `<b>${kgPie(taraDeFilas(filteredRangeRows))}</b>`
          : c.key === 'pesoNeto' ? `<b>${kgPie(netoDeFilas(filteredRangeRows))}</b>` : ''
      ));
      // m³ de un grupo: la suma de lo que vale cada uno de SUS viajes. El total general
      // sigue siendo el de siempre (arriba); el del grupo es su parte.
      const m3DeFilas = (fs: CamionViajeRow[]) => redondear(fs.reduce((a, r) => a + (r.machineryId ? porViajeDe(r.machineryId) : 0), 0));
      const icoD = ejeD === 'ubicacion' ? '🏗️' : ejeD === 'listero' ? '👤' : ejeD === 'frente' ? '⛏️' : ejeD === 'formato' ? '🎟️' : ejeD === 'responsable' ? '🧑‍🔧' : '🏢';
      const cuerpoD = gruposDetalle
        ? gruposDetalle.map((g) => {
          const pieG = colsD.map((c, i) => (
            i === 0 ? `<b>${g.filas.length} viaje(s)</b>`
              : c.key === 'm3' ? `<b>${m3Texto(m3DeFilas(g.filas), 1)}</b>`
              : c.key === 'pesoBruto' ? `<b>${kgPie(brutoDeFilas(g.filas))}</b>`
              : c.key === 'pesoTara' ? `<b>${kgPie(taraDeFilas(g.filas))}</b>`
              : c.key === 'pesoNeto' ? `<b>${kgPie(netoDeFilas(g.filas))}</b>` : ''
          ));
          return `<h3>${icoD} ${esc(g.name)} — ${g.filas.length} viaje(s)</h3>${tabla(colsD, g.filas.map(filaD), pieG)}`;
        }).join('')
        : tabla(colsD, filasD, pieD);
      const bodyDetalle = `
        <p class="tot">TOTAL: ${filteredRangeRows.length} viaje(s)${gruposDetalle ? ` · ${gruposDetalle.length} ${ejeD === 'ubicacion' ? 'obra(s)' : ejeD === 'listero' ? 'listero(s)' : ejeD === 'frente' ? 'frente(s)' : ejeD === 'formato' ? 'formato(s)' : 'empresa(s)'}` : ''}${op.m3 ? ` · ${m3Texto(totalM3, 1)} m³` : ''}${op.pesoNeto ? ` · peso a pagar ${kgPie(netoDeFilas(filteredRangeRows))}` : ''}</p>
        ${cuerpoD}`;

      // El corte es por JORNADA (7am→7am), que es como cuenta el negocio: turno
      // de día 7am–7pm más turno de noche 7pm–7am. Se dice en el subtítulo para
      // que nadie compare estas cifras contra un conteo hecho por calendario.
      const corte = 'por jornada (7am a 7am), no por día de calendario';
      // 📊 EL RESUMEN EJECUTIVO (28-sep-2026), con las MISMAS cifras que la
      // tabla de abajo: los viajes del papel, los camiones que salieron, el
      // peso a pagar y los m³ medidos. El peso se escribe en la unidad del
      // reporte — la misma pastilla que manda en las columnas.
      //
      // ⚠️ En «Solo camiones» NO va: ese papel existe para no llevar NINGUNA
      //    cantidad (por eso hasta se le esconden los interruptores), y un
      //    bloque de totales arriba lo contradiría entero.
      const tarjetas = soloCamiones ? [] : tarjetasResumen(
        {
          viajes: filteredRangeRows.length,
          camiones: resumenViajes.totalCamiones,
          pesoKg: netoDeFilas(filteredRangeRows),
          m3: totalM3,
        },
        resumenRep,
        pesoUnidadRep,
        // ⭐ La misma cifra, con los mismos decimales que las columnas.
        //    Una tarjeta en «21.200,00 Kg» sobre una tabla en «21.200 Kg» se
        //    lee como dos cuentas distintas del mismo peso.
        (kg) => (pesoUnidadRep === 't' ? tonTexto(kg, 1) : kgTexto(kg, 1)),
      );
      const bloqueResumen = htmlResumenEjecutivo(tarjetas, esc);
      const html = pdfDocument({
        title: soloCamiones
          ? (porUbicacion ? 'Camiones que salieron · por obra' : porListero ? 'Camiones que salieron · por listero' : porFrente ? 'Camiones que salieron · por frente' : porFormato ? 'Camiones que salieron · por formato' : porResponsable ? 'Camiones que salieron · por responsable' : 'Camiones que salieron · por empresa')
          : reporteModo === 'resumen'
          ? (porUbicacion ? 'Viajes de camiones · resumen por obra' : porListero ? 'Viajes de camiones · resumen por listero' : porFrente ? 'Viajes de camiones · resumen por frente' : porFormato ? 'Viajes de camiones · resumen por formato' : porResponsable ? 'Viajes de camiones · resumen por responsable' : 'Viajes de camiones · resumen por camión')
          : detalleEje === 'ubicacion' ? 'Viajes de camiones · detallado por obra'
          : detalleEje === 'listero' ? 'Viajes de camiones · detallado por listero'
          : detalleEje === 'empresa' ? 'Viajes de camiones · detallado por empresa'
          : detalleEje === 'frente' ? 'Viajes de camiones · detallado por frente'
          : detalleEje === 'formato' ? 'Viajes de camiones · detallado por formato'
          : detalleEje === 'responsable' ? 'Viajes de camiones · detallado por responsable'
          : 'Viajes de camiones',
        // El modo de volumen va en el subtítulo: dos reportes del mismo rango
        // pueden traer m³ distintos y muy legales (tolva vs. total repartido),
        // y sin decirlo uno de los dos parece un error de cálculo.
        subtitle: `${etiquetaRangoConHoras} · ${corte}${filtros ? ` · ${filtros}` : ''}${op.m3 && !soloCamiones ? ` · m³ ${(MODOS.find((m) => m.key === cub.modo) ?? MODOS[0]).label.replace(/^\S+\s/, '')}` : ''}`,
        extraCss: `table{width:100%;border-collapse:collapse;margin:6px 0 14px;font-size:11px}
          th,td{border:1px solid #c9d2dc;padding:5px 7px;text-align:left} th{background:#16324F;color:#fff}
          tr:nth-child(even) td{background:#f4f7fb}
          tfoot td{background:#e8eef6;font-weight:700}
          h3{margin:14px 0 4px;font-size:13px;color:#16324F;border-bottom:2px solid #16324F;padding-bottom:2px}
          .tot{margin:4px 0 10px;font-size:13px;font-weight:800;color:#16324F}${CSS_RESUMEN_EJECUTIVO}`,
        body: bloqueResumen + (soloCamiones ? bodyCamiones : reporteModo === 'resumen' ? bodyResumen : bodyDetalle),
        // 🏷️ Los logos que el usuario marcó para ESTE papel (28-sep-2026).
        logos: logosRep,
        // 📝 Sin la marca en texto (28-sep-2026, pedido): ni la línea «BCV /
        // SOS La Guaira · Sistema de control interno» ni el pie «Documento
        // generado por…». Solo en los reportes de viajes; el resto no cambia.
        marcaTexto: false,
      });
      // ⚠️ El nombre TIENE que decir por dónde se partió: dos PDF del mismo día
      //    con el mismo nombre se pisan uno al otro al guardarlos, y quien los
      //    reciba no sabría cuál es cuál. Mismo criterio que porEmpresaReport.
      const sufijo = soloCamiones
        ? (porUbicacion ? 'camiones por obra ' : porListero ? 'camiones por listero ' : porFrente ? 'camiones por frente ' : porFormato ? 'camiones por formato ' : porResponsable ? 'camiones por responsable ' : 'camiones por empresa ')
        : reporteModo === 'resumen'
        ? (porUbicacion ? 'resumen por obra ' : porListero ? 'resumen por listero ' : porFrente ? 'resumen por frente ' : porFormato ? 'resumen por formato ' : porResponsable ? 'resumen por responsable ' : 'resumen por camion ')
        : detalleEje === 'ubicacion' ? 'detallado por obra ' : detalleEje === 'listero' ? 'detallado por listero ' : detalleEje === 'empresa' ? 'detallado por empresa ' : detalleEje === 'frente' ? 'detallado por frente ' : detalleEje === 'formato' ? 'detallado por formato ' : detalleEje === 'responsable' ? 'detallado por responsable ' : '';
      const sufijoResp = sufijoArchivoResponsables(Array.from(filterResponsableSel.keys())).replace(/^-/, ' ');
      await exportPdf(html, `Viajes de camiones ${sufijo}${sufijoResp}${todayISO}`);
    } catch (e: any) {
      // Sin este catch, un fallo de exportPdf dejaba el botón como si nada y la
      // jefa concluía que «no hizo nada», sin saber por qué.
      toast.error(`No se pudo generar el reporte: ${String(e?.message ?? e)}`);
    } finally {
      setShareBusy(false);
    }
  };

  // ── EL RELOJ DEL TELÉFONO, CONTRASTADO CON EL DEL SERVIDOR (02-sep-2026) ──
  //
  // El viaje se sella con `new Date()`, y esa hora decide dos cosas que después
  // nadie puede corregir a ojo: a qué JORNADA pertenece (el día va de 7am a 7am)
  // y a qué TURNO (el turno se deduce de la hora). Un teléfono corrido media
  // hora manda los viajes de las 6:45am a la jornada anterior y los de las
  // 6:45pm al turno de día. No revienta nada: simplemente salen en el día
  // equivocado, y el listero jura que los registró.
  //
  // ⚠️ ESTO SOLO AVISA. NO cambia la hora con la que se sella el viaje: el
  //    registro sin conexión depende del reloj del teléfono, que sin internet es
  //    el único que hay. Lo que se corrige es el reloj, no el dato.
  //
  // UNA vez al abrir, no un latido: el reloj no se descuadra a media jornada, y
  // este módulo trabaja en teléfonos con la señal justa. Si no se puede medir
  // (sin internet), `avisoDesfase` devuelve `null` y no se dice nada — no saber
  // no es lo mismo que estar mal.
  const [avisoReloj, setAvisoReloj] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    horaDelServidor()
      .then((iso) => { if (vivo) setAvisoReloj(avisoDesfase(desfaseMinutos(iso))); })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  // ══ TICKETERA: IMPRIMIR Y ENTREGAR ═══════════════════════════════════════
  //
  // Pedido del cliente: «cuando marcan el viaje, deben dar el ticket, y debe
  // guardarse tanto lo que marcaron, como los ticket que en teoría imprimieron
  // o dieron».

  /** Cuántas veces se imprimió cada folio. Vacío NO significa «ninguno»: puede
   *  ser que la lista sea muy grande y no se haya consultado. Ver `foliosMedidos`. */
  const [emisionesPorFolio, setEmisionesPorFolio] = useState<Map<string, number>>(new Map());
  const [foliosMedidos, setFoliosMedidos] = useState<Set<string>>(new Set());
  /** Constancias que salieron impresas pero no llegaron al servidor. Se muestra
   *  el número: son papeles entregados que la oficina todavía no ve. */
  const [tiquesPendientes, setTiquesPendientes] = useState(0);
  const [imprimiendo, setImprimiendo] = useState(false);
  /** De qué ticket se está mirando el historial de entregas. Null = ventana cerrada.
   *  Pedido del cliente (14-sep-2026): tocar «entregado ×7» y ver quién y cuándo. */
  const [historialFolio, setHistorialFolio] = useState<string | null>(null);

  // Sube lo que quedó esperando señal: al entrar y cada vez que vuelva la
  // conexión. Sin esto, una constancia apartada en el teléfono se quedaría ahí
  // hasta que alguien imprimiera otro ticket.
  useEffect(() => {
    let vivo = true;
    const intentar = () => {
      flushEmisionesPendientes()
        .then(() => contarEmisionesPendientes())
        .then((n) => { if (vivo) setTiquesPendientes(n); })
        .catch(() => {});
    };
    intentar();
    const off = onConnectivityChange((online) => { if (online) intentar(); });
    return () => { vivo = false; off(); };
  }, []);

  /**
   * CUÁLES DE LOS QUE SE VEN YA SE ENTREGARON.
   *
   * ⚠️ SE CONSULTA CON TOPE. La lista del panel puede ser un mes entero —miles
   *    de viajes— y preguntar por todos en cada cambio de filtro tumba la
   *    pantalla en un teléfono con señal de patio. Por encima del tope no se
   *    consulta y no se pinta la marca: al imprimir se vuelve a preguntar por
   *    los folios que de verdad van a salir, que es cuando importa.
   */
  const foliosVisibles = useMemo(() => {
    const set = new Set<string>();
    misViajesDisplay.forEach((r) => { if (tieneTique(r)) set.add(folioDeTique(r)); });
    filteredRangeRows.forEach((r) => { if (tieneTique(r)) set.add(folioDeTique(r)); });
    return Array.from(set);
  }, [misViajesDisplay, filteredRangeRows]);

  const refrescarEmisiones = React.useCallback(async (folios: string[]) => {
    if (folios.length === 0 || folios.length > TOPE_FOLIOS_A_CONSULTAR) return;
    const r = await contarEmisionesPorFolio(folios);
    if (r.sinTabla) { setSinTablaTique(true); return; }
    // Se MEZCLA con lo que ya se sabía en vez de reemplazar: al imprimir se
    // refrescan solo los folios impresos, y pisar el mapa entero borraría las
    // marcas del resto de la lista.
    setEmisionesPorFolio((prev) => {
      const m = new Map(prev);
      folios.forEach((f) => m.set(f, r.porFolio.get(f) ?? 0));
      return m;
    });
    setFoliosMedidos((prev) => {
      const s2 = new Set(prev);
      folios.forEach((f) => s2.add(f));
      return s2;
    });
  }, []);

  useEffect(() => {
    if (foliosVisibles.length === 0 || foliosVisibles.length > TOPE_FOLIOS_A_CONSULTAR) return;
    let vivo = true;
    // Se espera un momento: mientras alguien mueve los filtros esto cambiaría
    // en cada tecla, y son consultas de red.
    const t = setTimeout(() => { if (vivo) refrescarEmisiones(foliosVisibles); }, 400);
    return () => { vivo = false; clearTimeout(t); };
  }, [foliosVisibles, refrescarEmisiones]);

  /** De la lista filtrada del panel, los que de verdad tienen papel que sacar. */
  const tiquesDeLaLista = useMemo(
    () => filteredRangeRows.filter((r) => tieneTique(r)),
    [filteredRangeRows],
  );

  // ── Carga inicial + tiempo real ─────────────────────────────────────────
  useEffect(() => {
    loadTrucks();
    if (canWrite) loadMisViajes();
    if (canVerPanel) { loadAlertaCfg(); loadResumen(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canWrite, canVerPanel, uid]);
  useEffect(() => {
    if (canVerPanel) loadAlerta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canVerPanel, alertaHoras]);
  useRealtimeRefresh(['camion_viajes'], () => {
    // ⚡ Un viaje nuevo de CUALQUIER listero ya NO vuelve a bajar el catálogo de
    //    máquinas ni sus consultas (03-dic-2026): eso no cambia con un viaje.
    setFrentesRecarga((n) => n + 1);
    if (canWrite) loadMisViajes();
    if (canVerPanel) { loadResumen(); loadAlerta(); }
  });
  // El rango del reporte: con hoy dentro se refresca como siempre; si es historia
  // cerrada (días ya pasados) se refresca más despacio —sigue al día, por si alguien
  // corrige un viaje viejo desde otro aparato— sin competir con el reporte.
  useRealtimeRefresh(
    ['camion_viajes'],
    () => { if (canVerPanel) loadRangeRowsRef.current(); },
    rangoIncluyeHoy ? undefined : { debounceMs: 10000, maxWaitMs: 40000 },
  );
  useRealtimeRefresh(['machine_operators', 'machinery', 'viaje_frente_asignaciones', 'maquinaria_frente_asignaciones', 'viaje_frentes', 'maquinaria_frentes'], () => {
    loadTrucks();
    setFrentesRecarga((n) => n + 1);
    if (canWrite) loadMisViajes();
    if (canVerPanel) { loadResumen(); loadAlerta(); loadRangeRows(); }
  });

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      setFrentesRecarga((n) => n + 1);
      await loadTrucks();
      if (canWrite) await loadMisViajes();
      if (canVerPanel) { await loadResumen(); await loadAlerta(); await loadRangeRows(); }
    } finally {
      // Sin el `finally`, una sola consulta colgada (el wifi del patio otra vez)
      // dejaba el "deslizar para refrescar" girando hasta cerrar la app.
      setRefreshing(false);
    }
  };

  // ── Sin acceso ───────────────────────────────────────────────────────────
  if (!canRead) {
    return (
      <Screen>
        <SectionTitle>🚛 Viajes de camiones</SectionTitle>
        <EmptyState title="Sin acceso" subtitle="No tienes permiso para ver este módulo. Pídeselo a un administrador." />
      </Screen>
    );
  }

  // ── Fila de viaje (reutilizada por "Mis viajes de hoy" y "Lista completa"). ─

  /** ¿Cuántas veces salió este ticket? `null` = no se preguntó (lista muy grande). */
  const vecesImpreso = (row: DisplayViaje): number | null => {
    if (!tieneTique(row)) return null;
    const f = folioDeTique(row);
    return foliosMedidos.has(f) ? (emisionesPorFolio.get(f) ?? 0) : null;
  };

  /**
   * LOS DATOS DE UN VIAJE, LISTOS PARA EL PAPEL.
   *
   * ⭐ Se arman TODOS los campos aunque estén apagados. Cuál sale lo decide la
   *    configuración dentro de `renglonesDelTique`; decidirlo acá también sería
   *    tener la regla en dos sitios, y el día que se enciendan los metros
   *    cúbicos habría que acordarse de los dos.
   *
   * ⚠️ LA PLACA Y LA EMPRESA SALEN DE LO CONGELADO EN EL VIAJE, no del catálogo
   *    de hoy. Es la misma regla con la que se pinta la fila en pantalla: el
   *    papel firmado en el CDT no puede dejar de coincidir con su reimpresión
   *    porque alguien le corrigió la ficha al camión la semana siguiente.
   */
  const datosTiqueDeViaje = (row: DisplayViaje): DatosTique => {
    const truck = row.machineryId ? truckById.get(row.machineryId) : undefined;
    const vol = volumenPorCamion.get(claveCamion(row))?.porViaje ?? 0;
    const marcaModelo = [truck?.marca, truck?.modelo].map((x) => String(x ?? '').trim()).filter(Boolean).join(' ');
    return {
      folio: folioDeTique(row),
      fecha: fmtFecha(row.registeredAt),
      hora: fmtHora(row.registeredAt),
      // Un camión anotado a mano no tiene ficha: lo único que identifica la
      // unidad es la seña que escribió el listero, y es mejor que una raya.
      placa: row.fueraCatalogo ? (row.camionRef ?? null) : placaDeTique(row, truck),
      empresa: row.fueraCatalogo ? null : empresaDeTique(row, truck),
      cdt: row.ubicacionNombre ?? (row.ubicacionId ? obraPorId.get(row.ubicacionId)?.nombre ?? null : null),
      frente: row.frenteNombre ?? null,
      jornada: dmy(jornadaDeFecha(new Date(row.registeredAt))),
      turno: turnoLabel(turnoDeViaje(row.registeredAt)),
      codigo: row.machineCode,
      marcaModelo: marcaModelo || null,
      serial: truck?.serial ?? null,
      chofer: row.choferName,
      listero: row.listeroName,
      m3: vol > 0 ? `${m3Texto(vol)} m³` : null,
      // Los tres renglones del peso, en la unidad que el admin eligió para el
      // papel (Kg de fábrica, como el papel de muestra; o Ton). Un viaje sin
      // peso los deja en null y salen con raya.
      ...pesosParaTique(row, configTique.pesosUnidad),
      sentido: row.sentido ? etiquetaSentidoViaje(row.sentido) : null,
      material: row.materialNombre ?? null,
      operacion: row.proyectoOperacion ? etiquetaProyectoOperacion(row.proyectoOperacion) : null,
      estado: row.estadoMaquina,
      nota: row.note,
    };
  };

  /**
   * IMPRIMIR Y DEJAR CONSTANCIA.
   *
   * ⚠️ EL ORDEN NO SE PUEDE INVERTIR: primero se imprime, y SOLO si el usuario
   *    confirmó en la vista previa se guarda la constancia. Guardar antes
   *    dejaría anotado como entregado un ticket que se canceló, y ese registro
   *    es la única prueba que va a haber de qué papel salió.
   *
   * ⚠️ Y AL REVÉS TAMBIÉN IMPORTA: si el papel salió y el guardado falla, la
   *    constancia NO se descarta —se aparta en el teléfono y sube sola— porque
   *    el camionero ya tiene su ticket en la mano.
   */
  const imprimirTiques = async (rows: DisplayViaje[], origen: 'uno' | 'lote') => {
    if (imprimiendo) return;
    const conTique = rows.filter((r) => tieneTique(r) && !r.queued);
    const sinTique = rows.length - conTique.length;
    if (conTique.length === 0) {
      toast.error(
        rows.length === 1
          ? 'Ese viaje todavía no tiene número de ticket. Los que están en la cola reciben su número cuando suben.'
          : 'Ninguno de esos viajes tiene número de ticket todavía.',
      );
      return;
    }
    if (sinTablaTique) {
      toast.error('Falta correr el SQL de la ticketera. Se podría imprimir, pero la entrega no quedaría guardada.');
      return;
    }

    setImprimiendo(true);
    try {
      const folios = conTique.map((r) => folioDeTique(r));
      // Se vuelve a preguntar contra la base y no se usa el mapa de la pantalla:
      // el mapa puede estar viejo, o no haberse consultado por lista grande, y
      // marcar «primera vez» un papel que ya se entregó es el error caro.
      const cuenta = await contarEmisionesPorFolio(folios);
      if (cuenta.sinTabla) {
        setSinTablaTique(true);
        toast.error('Falta correr el SQL de la ticketera. No se imprimió.');
        return;
      }
      const repetidos = folios.filter((f) => (cuenta.porFolio.get(f) ?? 0) > 0).length;
      const papelLabel = PAPELES.find((x) => x.k === configTique.papel)?.label ?? configTique.papel;
      const hojas = hojasQueSalen(conTique.length, configTique.papel);
      const unidad = configTique.papel.startsWith('rollo') ? 'corte(s) de rollo' : 'hoja(s)';

      const partes = [
        `Van a salir ${conTique.length} ticket(s) en ${hojas} ${unidad} · ${papelLabel}.`,
      ];
      if (repetidos > 0) {
        partes.push(
          repetidos === conTique.length
            ? `⚠️ ${repetidos === 1 ? 'Ese ticket ya se entregó y va' : `Esos ${repetidos} ya se entregaron y van`} a salir marcado(s) como REIMPRESIÓN.`
            : `⚠️ ${repetidos} de esos tickets ya se entregaron: esos salen marcados como REIMPRESIÓN.`,
        );
      }
      // ⚠️ Que se entere ACA TAMBIEN, no solo en la tarjeta de configuracion.
      //    Quien imprime en el CDT no es quien configuro el papel, y el aviso
      //    de la tarjeta esta en un panel que el listero ni siquiera ve.
      const apretado = avisoDeCapacidad(configTique);
      if (apretado) partes.push(apretado);
      if (sinTique > 0) {
        partes.push(`${sinTique} viaje(s) quedan fuera porque todavía no tienen número de ticket.`);
      }
      partes.push('Al confirmar queda registrado quién los entregó y desde dónde.');

      const ok = await confirm({
        title: origen === 'uno' ? 'Imprimir el ticket' : 'Imprimir la ticketera',
        message: partes.join('\n\n'),
        confirmText: '🖨️ Imprimir',
        cancelText: 'Cancelar',
      });
      if (!ok) return;

      const tickets: TiqueParaImprimir[] = conTique.map((r) => {
        const fmt = formatoDeViaje(r);
        return {
          datos: datosTiqueDeViaje(r),
          reimpresion: (cuenta.porFolio.get(folioDeTique(r)) ?? 0) > 0,
          config: fmt?.config,
        };
      });
      const primerFormato = conTique.length > 0 ? formatoDeViaje(conTique[0]) : null;
      const configAUsar = primerFormato?.config ?? configTique;
      const html = documentoDeTiques(tickets, configAUsar, LOGOS_DEL_TIQUE, { titulo: 'Ticket de viaje' });
      const confirmado = await exportPdf(html, nombreArchivoTiques(tickets));
      // En la web se resuelve `false` si cerró la vista previa sin imprimir. Ese
      // papel no salió, así que no se entregó nada y no hay nada que anotar.
      if (!confirmado) return;
      // ⚠️ LA HORA ES LA DEL BOTÓN. `exportPdf` resuelve en el instante en que se toca
      //    «Imprimir»; se anota acá, antes de cualquier espera de red, y viaja con la
      //    entrega aunque quede apartada sin señal y suba horas después.
      const emitidoAt = new Date().toISOString();

      // 🎟️ Sellar el formato con el que se emitió cada ticket permanentemente
      const paresFormatos = conTique.map((r) => ({ folio: folioDeTique(r), formatoNombreOId: formatoDeViaje(r).nombre }));
      void registrarFoliosFormatosEnBase(paresFormatos, uid);
      setFoliosFormatos((prev) => {
        const next = { ...prev };
        for (const p of paresFormatos) {
          if (p.folio) next[p.folio] = p.formatoNombreOId;
        }
        return next;
      });

      // Un mandado, un número de lote: los tickets que se imprimieron juntos se
      // pueden volver a encontrar juntos, que es como se reparten y como se
      // reclaman.
      const loteId = nuevoUuid();
      const medio = medioDeImpresion(configTique.papel);
      const obraMia = miObraId ? obraPorId.get(miObraId) ?? null : null;
      const nuevas: EmisionNueva[] = conTique.map((r) => ({
        viajeId: r.id,
        folio: folioDeTique(r),
        loteId,
        medio,
        // ⚠️ ES EL CDT DE QUIEN IMPRIME, no el del viaje. El cliente pidió que
        //    quede «el CDT en que imprimieron»; el del viaje ya está guardado en
        //    el viaje. Cuando la jefa saca un lote desde la oficina no hay CDT, y
        //    eso también es un dato: ese ticket no lo entregó nadie en el patio.
        ubicacionId: obraMia?.id ?? null,
        ubicacionNombre: obraMia?.nombre ?? null,
        emitidoPor: uid || null,
        emitidoPorNombre: listeroName,
        emitidoAt,
        clientActionId: `${loteId}:${folioDeTique(r)}`,
      }));

      const res = await registrarEmisiones(nuevas);
      if (res.sinTabla) {
        setSinTablaTique(true);
        toast.error('El papel salió, pero falta correr el SQL de la ticketera y la entrega no se pudo guardar.');
      } else if (res.pendientes > 0) {
        setTiquesPendientes(await contarEmisionesPendientes());
        toast.error(
          res.error
            ? `El papel salió, pero la entrega no se pudo guardar (${res.error}). Queda apartada y sube sola.`
            : 'El papel salió. Sin señal para guardar la entrega: queda apartada y sube sola cuando vuelva.',
        );
      } else {
        toast.success(
          conTique.length === 1
            ? `Ticket ${folios[0]} entregado. Queda registrado.`
            : `${conTique.length} tickets entregados. Quedan registrados.`,
        );
      }
      await refrescarEmisiones(folios);
    } catch (e: any) {
      toast.error(`No se pudo imprimir: ${String(e?.message ?? e)}`);
    } finally {
      setImprimiendo(false);
    }
  };

  const renderRow = (row: DisplayViaje, opts: { canEdit: boolean; canDelete: boolean; showListero?: boolean }) => {
    const isEditing = editing?.id === row.id;
    // ⚠️ QUE SEPA QUE VA A QUEDAR REGISTRADO, ANTES DE GUARDAR.
    //
    //    Desde que quien tiene full puede corregir cualquier día, esa corrección
    //    deja rastro en Auditoría. Enterarse después, revisando la bitácora, no
    //    es lo mismo que saberlo mientras se decide: el aviso convierte el
    //    rastro en algo aceptado y no en algo que a uno le hicieron a la espalda.
    //
    //    Se usa el MISMO criterio con el que `saveEdit` decide escribir la fila
    //    —fuera de jornada por donde ESTABA o por donde va a QUEDAR— para que no
    //    haya ni un aviso sin rastro ni un rastro sin aviso.
    const edicionExcepcional = isEditing && canFull && editing != null && (() => {
      const ventana = ventanaJornadaEnCurso();
      const { hh, mm } = normalizarHora(editing.hh, editing.mm);
      return fueraDeJornada(row.registeredAt, ventana)
        || fueraDeJornada(isoDeJornadaHora(editing.fecha, hh, mm), ventana);
    })();
    const truck = row.machineryId ? truckById.get(row.machineryId) : undefined;
    // Del camión de fuera no hay placa ni serial que buscar: se muestra la seña
    // que escribió el listero, que es lo único que permite identificarlo.
    //
    // ⭐ DESDE LA TICKETERA (12-sep-2026) SE MUESTRA LO QUE VA IMPRESO EN EL
    //    TICKET, no lo que diga el catálogo hoy. Si los dos no coinciden porque
    //    alguien corrigió la ficha después, el papel firmado en el CDT es el que
    //    manda, y quien mira la pantalla tiene que ver eso y no otra cosa.
    // 20-oct-2026: si la placa YA subió al título, acá queda solo la empresa —
    // repetirla dos veces en la misma fila es ruido en una pantalla de teléfono.
    const placaArriba = !row.fueraCatalogo && placaDeTique(row, truck) !== SIN_DATO_TIQUE;
    const placaSerial = row.fueraCatalogo
      ? (row.camionRef ? `Anotado a mano · ${row.camionRef}` : 'Anotado a mano por el listero')
      : placaArriba
        ? `🏢 ${empresaDeTique(row, truck)}`
        : `Placa ${placaDeTique(row, truck)} · ${empresaDeTique(row, truck)}`;
    const impresiones = vecesImpreso(row);
    return (
      <View key={row.id} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
          {/* ⭐ LA PLACA VA EN EL TÍTULO, PEGADA AL CÓDIGO (20-oct-2026, a pedido:
              «que les salga la placa de la maquinaria»). Treinta camiones se
              llaman todos «CAMION VOLTEO TORONTO»: con el código solo, el
              listero no sabe cuál de ellos es. Es la placa CONGELADA en el
              viaje (la que lleva el ticket), con la de la ficha de respaldo
              para los viajes anteriores a la ticketera — la misma escalera de
              `placaDeTique`. Debajo sigue la línea con la empresa. */}
          <Text style={{ color: colors.text, fontWeight: '700', flexShrink: 1 }}>
            {row.fueraCatalogo ? '🚚' : '🚜'} {row.machineCode}
            {!row.fueraCatalogo && placaDeTique(row, truck) !== SIN_DATO_TIQUE ? ` · ${placaDeTique(row, truck)}` : ''}
            {opts.showListero ? ` · ${row.listeroName}` : ''}
          </Text>
          {/* La marca de "fuera de catálogo" va SIEMPRE, para el listero y para
              quien supervisa: un viaje contra un camión anotado a mano no se
              puede confundir con uno de la flota al revisar o al cobrar. */}
          {row.fueraCatalogo ? <Badge label="🚚 fuera de catálogo" tone="warning" /> : null}
          {/* ⭐ Un viaje que cargó la oficina NO se puede confundir con uno que
              un listero tocó en el patio: el reporte tiene que poder responder
              «¿esto lo contó alguien, o lo cuadraron después?». */}
          {esCargaManual(row.note) ? <Badge label="✍️ cargado a mano" tone="warning" /> : null}
          {/* ⚠️ NO ES LO MISMO «no tiene chofer» que «no se pudo averiguar». Sin
              esta marca los dos casos se ven idénticos en el reporte y nadie
              sabe cuál hay que ir a completar. Ver `CHOFER_SIN_RESPUESTA`. */}
          {esChoferSinConfirmar(row.note) ? <Badge label="👤 chofer sin confirmar" tone="warning" /> : null}
          {row.stuck ? <Badge label="⚠️ no subió" tone="danger" /> : row.queued ? <Badge label="📤 pendiente" tone="warning" /> : null}
          {/* ⭐ EL NÚMERO DEL TICKET, que es lo que se canta por radio y lo que
              lleva el papel que firma el CDT. Solo sale si existe: un viaje en
              cola o anterior a la ticketera NO tiene ticket que entregar, y
              enseñar un número provisional sería peor que no enseñar ninguno,
              porque alguien lo cantaría y después no existiría. */}
          {tieneTique(row) ? <Badge label={`🎫 ${folioDeTique(row)}`} tone="success" /> : null}
          {/* 🎟️ FORMATO DE TICKET: visible y fácilmente identificable */}
          {(() => {
            const fmt = formatoDeViaje(row);
            const esDefecto = fmt.id === FORMATO_DEFECTO_ID;
            return <Badge label={`🎟️ ${fmt.nombre}`} tone={esDefecto ? 'muted' : 'brand'} />;
          })()}
          {/* ⭐ SI EL PAPEL YA SALIÓ, TIENE QUE VERSE. Volver a imprimir un ticket
              que ya se entregó pone dos papeles con el mismo número en el patio,
              y al cobrar se cuentan dos viajes donde hubo uno. La marca no
              impide reimprimir —a veces hace falta— pero obliga a saberlo.
              Sin marca no significa «no se entregó»: en una lista muy grande no
              se consulta, y ahí `vecesImpreso` devuelve null. Ver el tope. */}
          {impresiones != null && impresiones > 0 ? (
            // ⭐ Se toca y abre el historial: quién lo imprimió o reimprimió, y a
            //    qué hora. La flecha es la seña de que se puede tocar.
            <TouchableOpacity
              onPress={() => setHistorialFolio(folioDeTique(row))}
              accessibilityRole="button"
              accessibilityLabel={`Ver quién entregó el ticket ${folioDeTique(row)}`}
            >
              <Badge label={impresiones > 1 ? `🔁 entregado ×${impresiones} ›` : '✅ entregado ›'} tone="muted" />
            </TouchableOpacity>
          ) : null}
        </View>
        {row.stuck && row.stuckError ? (
          <Text style={{ color: '#B42318', fontSize: 11, fontStyle: 'italic' }}>{motivoLegible(row.stuckError)}</Text>
        ) : null}
        {placaSerial ? <Text style={{ color: colors.muted, fontSize: 11.5 }}>{placaSerial}</Text> : null}
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {fmtFecha(row.registeredAt)} · {fmtHora(row.registeredAt)} · {turnoLabel(turnoDeViaje(row.registeredAt))}
          {row.choferName ? ` · 👤 ${row.choferName}` : ''}
          {row.estadoMaquina ? ` · ${row.estadoMaquina}` : ''}
          {row.ubicacionNombre ? ` · 🏗️ ${row.ubicacionNombre}` : ''}
          {row.sentido ? ` · ${row.sentido === 'entrada' ? '⬇️ Entrada' : '⬆️ Salida'}` : ''}
          {row.materialNombre ? ` · 🪨 ${row.materialNombre}` : ''}
          {row.proyectoOperacion ? ` · ${etiquetaProyectoOperacion(row.proyectoOperacion)}` : ''}
          {row.tipoViajeNombre ? ` · 🧾 ${row.tipoViajeNombre}` : ''}
          {row.frenteNombre ? ` · ⛏️ ${row.frenteNombre}` : ''}
        </Text>
        {/* ⚖️ El peso del viaje, si lo trae (los anteriores al 26-sep-2026 no
            tienen y no se les inventa). La foto se abre aparte: es la evidencia
            del bruto que tecleó el listero. */}
        {row.pesoBrutoKg != null || row.pesoNetoKg != null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
              ⚖️ Bruto {kgTextoOpcional(row.pesoBrutoKg) ?? '—'} · Tara {kgTextoOpcional(row.pesoTaraKg) ?? '—'} · Neto {kgTextoOpcional(row.pesoNetoKg ?? netoDe(row.pesoBrutoKg, row.pesoTaraKg)) ?? '—'}
              {row.taraManual ? ` · ✍️ tara manual${row.taraManualNombre ? ` (${row.taraManualNombre})` : ''}` : ''}
            </Text>
            {row.pesoFotoUrl ? (
              <TouchableOpacity onPress={() => Linking.openURL(row.pesoFotoUrl!).catch(() => toast.error('No se pudo abrir la foto.'))}>
                <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800' }}>📷 Ver foto ›</Text>
              </TouchableOpacity>
            ) : row.queued ? (
              <Text style={{ color: colors.muted, fontSize: 11 }}>📷 la foto sube con el viaje</Text>
            ) : null}
          </View>
        ) : null}
        {isEditing ? (
          <View style={{ marginTop: spacing.xs, gap: spacing.xs }}>
            {edicionExcepcional ? (
              <View style={{ backgroundColor: '#FEF3C7', borderRadius: radius.md, borderWidth: 1, borderColor: '#F59E0B', padding: spacing.xs }}>
                <Text style={{ color: '#92400E', fontSize: 11.5, fontWeight: '700' }}>
                  ⚠️ Este viaje no es de la jornada en curso. Puedes corregirlo igual, pero la corrección queda registrada en Auditoría con tu nombre.
                </Text>
              </View>
            ) : null}
            {/* ⭐ LA FECHA SOLO LA MUEVE LA JEFA. Para el listero no aparece
                siquiera: él corrige la hora de un viaje que acaba de dar, y
                dejarle mover el día sería darle una manera silenciosa de sacar
                trabajo de la jornada que se le está revisando. */}
            {canFull ? (
              <View>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>DÍA (JORNADA DE 7AM A 7AM)</Text>
                <DateField
                  value={editing.fecha}
                  onChange={(iso) => setEditing((e) => (e ? { ...e, fecha: iso } : e))}
                  maxISO={caracasBusinessToday()}
                />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>HORA</Text>
              <TextInput
                value={editing.hh}
                onChangeText={(t) => setEditing((e) => (e ? { ...e, hh: t.replace(/[^0-9]/g, '').slice(0, 2) } : e))}
                keyboardType="number-pad"
                maxLength={2}
                style={[styles.timeInput]}
              />
              <Text style={{ color: colors.text, fontWeight: '800' }}>:</Text>
              <TextInput
                value={editing.mm}
                onChangeText={(t) => setEditing((e) => (e ? { ...e, mm: t.replace(/[^0-9]/g, '').slice(0, 2) } : e))}
                keyboardType="number-pad"
                maxLength={2}
                style={[styles.timeInput]}
              />
            </View>
            {canFull ? (
              <>
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>CHOFER / RESPONSABLE</Text>
                  <TextInput
                    value={editing.chofer}
                    onChangeText={(t) => setEditing((e) => (e ? { ...e, chofer: t } : e))}
                    placeholder="Sin chofer anotado"
                    placeholderTextColor={colors.muted}
                    style={[styles.input]}
                  />
                </View>
                {/* ⚖️ El BRUTO se puede corregir (26-sep) y la TARA también
                    (27-sep, pedido: «por si cargaron mal la tara»). Solo en
                    viajes que ya traen peso — y desde el 28-sep, también en
                    los CARGADOS A MANO sin peso, para AGREGÁRSELO (la oficina
                    lo cuadra con el papel de la romana; a uno del patio sin
                    peso se le sigue sin inventar). La base recalcula el neto. */}
                {row.pesoBrutoKg != null || row.origen === 'manual' ? (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>PESO BRUTO (KG)</Text>
                      <TextInput
                        value={editing.peso}
                        onChangeText={(t) => setEditing((e) => (e ? { ...e, peso: t } : e))}
                        keyboardType="numeric"
                        placeholder="Peso bruto en Kg"
                        placeholderTextColor={colors.muted}
                        style={[styles.input]}
                      />
                    </View>
                    {row.pesoTaraKg != null || row.origen === 'manual' ? (
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>TARA DE ESTE VIAJE (KG)</Text>
                        <TextInput
                          value={editing.tara}
                          onChangeText={(t) => setEditing((e) => (e ? { ...e, tara: t } : e))}
                          keyboardType="numeric"
                          placeholder="Tara en Kg"
                          placeholderTextColor={colors.muted}
                          style={[styles.input]}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {row.pesoBrutoKg != null ? (
                  <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: -4 }}>
                    Corregir la tara es solo para cuando LA CARGARON MAL en este viaje: el peso a pagar se recalcula solo y el cambio queda en Auditoría. La tara del catálogo del camión no se toca desde acá.
                  </Text>
                ) : row.origen === 'manual' ? (
                  <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: -4 }}>
                    Este viaje fue CARGADO A MANO y no trae peso: puedes agregárselo (bruto y tara juntos, en Kg). El peso a pagar lo calcula la base, la tara queda ✍️ manual con tu nombre, y todo va a Auditoría.
                  </Text>
                ) : null}
                {/* 🧾 Corregir el TIPO — por si el listero marcó mal el cruce.
                    Sale si hay tipos creados O si el viaje ya trae uno puesto. */}
                {tiposActivos.length > 0 || row.tipoViajeId ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>TIPO DE VIAJE</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[{ id: '', nombre: '🚚 Normal' }, ...tiposActivos.map((t) => ({ id: t.id, nombre: t.nombre }))].map((t) => {
                        const marcado = editing.tipoId === t.id;
                        return (
                          <TouchableOpacity
                            key={t.id || '__normal__'}
                            onPress={() => setEditing((e) => (e ? { ...e, tipoId: t.id } : e))}
                            style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: marcado ? colors.primary : colors.border, backgroundColor: marcado ? colors.primary : colors.surface }}
                          >
                            <Text style={{ color: marcado ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{t.nombre}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                      Cambiarlo congela la tarifa que el tipo tenga HOY y queda en Auditoría.
                    </Text>
                  </View>
                ) : null}
                {/* ⛏️ FRENTE DE TRABAJO (28-sep-2026): ponérselo o corregirlo a
                    un viaje ya hecho — pedido explícito para el histórico. */}
                {frentesActivos.length > 0 || row.frenteId ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>⛏️ FRENTE DE TRABAJO</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {[{ id: '', nombre: '∅ Sin frente' }, ...frentesActivos.map((f) => ({ id: f.id, nombre: f.nombre }))].map((f) => {
                        const marcado = editing.frenteIdEdit === f.id;
                        return (
                          <TouchableOpacity
                            key={f.id || '__sin_frente__'}
                            onPress={() => setEditing((e) => (e ? { ...e, frenteIdEdit: f.id } : e))}
                            style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: marcado ? colors.primary : colors.border, backgroundColor: marcado ? colors.primary : colors.surface }}
                          >
                            <Text style={{ color: marcado ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{f.nombre}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                      De dónde recogió el camión. El cambio queda en Auditoría.
                    </Text>
                  </View>
                ) : null}
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>↕️ ENTRADA / SALIDA</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {([{ k: 'entrada' as const, label: '⬇️ Entrada' }, { k: 'salida' as const, label: '⬆️ Salida' }]).map((s) => {
                      const on = editing.sentido === s.k;
                      return (
                        <TouchableOpacity
                          key={s.k}
                          onPress={() => setEditing((e) => (e ? { ...e, sentido: e.sentido === s.k ? null : s.k } : e))}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface }}
                        >
                          <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{s.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                {materialesActivos.length > 0 || editing.materialId ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>🪨 MATERIAL</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[{ id: '', nombre: 'Sin material' }, ...materialesActivos].map((m) => {
                        const on = editing.materialId === m.id;
                        return (
                          <TouchableOpacity
                            key={m.id || '__sin_mat__'}
                            onPress={() => setEditing((e) => (e ? { ...e, materialId: m.id } : e))}
                            style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface }}
                          >
                            <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>{m.id ? `🪨 ${m.nombre}` : m.nombre}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>🏗️ OPERACIÓN (OBLIGATORIA)</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {PROYECTOS_OPERACION.map((p) => {
                      const on = editing.proyectoOperacion === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          onPress={() => setEditing((e) => (e ? { ...e, proyectoOperacion: p.key } : e))}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#0284C7' : colors.border, backgroundColor: on ? '#0284C7' : colors.surface }}
                        >
                          <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 11.5 }}>🏗️ {p.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
                {listeros.length > 0 ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>LO REGISTRÓ</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {listeros.map((l) => {
                        const activo = editing.listeroId === l.id;
                        return (
                          <TouchableOpacity
                            key={l.id}
                            onPress={() => setEditing((e) => (e ? { ...e, listeroId: l.id } : e))}
                            style={{
                              paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                              borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                              backgroundColor: activo ? colors.primary : colors.surface,
                            }}
                          >
                            <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                              👤 {l.full_name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
                {obras.length > 0 ? (
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>CDT / UBICACIÓN DE ESTE VIAJE</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {cdtsParaElegir(obras, editing.ubicacionId).map((o) => {
                        const activo = editing.ubicacionId === o.id;
                        return (
                          <TouchableOpacity
                            key={o.id}
                            onPress={() => setEditing((e) => (e ? { ...e, ubicacionId: o.id } : e))}
                            style={{
                              paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                              borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                              backgroundColor: activo ? colors.primary : colors.surface,
                            }}
                          >
                            <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                              🏗️ {o.nombre} · {zonaPagoValida(o.zona_pago) ? etiquetaZonaPago(o.zona_pago) : 'sin zona'}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                      {editing.ubicacionId ? 'Solo cambia este viaje; con el CDT cambia la zona con la que se paga.' : 'Este viaje no tiene CDT: elige a dónde fue.'}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <TouchableOpacity onPress={saveEdit} disabled={guardandoEdicion} style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.primary, opacity: guardandoEdicion ? 0.6 : 1 }}>
                <Text style={{ color: colors.primaryContrast, fontWeight: '700', fontSize: 12 }}>Guardar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={cancelEdit} style={{ paddingHorizontal: spacing.sm, paddingVertical: 8 }}>
                <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs, flexWrap: 'wrap' }}>
            {opts.canEdit ? (
              <TouchableOpacity onPress={() => startEdit(row)}>
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12.5 }}>
                  {canFull ? '✏️ Editar' : '✏️ Editar hora'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {/* ⭐ EL PAPEL QUE SE LE DA AL CAMIONERO. Va en la fila del viaje y no
                en una pantalla aparte porque el momento de entregarlo es este:
                se marcó el viaje, se imprime, se entrega. Cualquier desvío en el
                medio termina en un ticket que nadie dio.

                Sale para TODO EL QUE VEA LA FILA, no solo para quien puede
                editar: el listero del CDT es justamente quien entrega, y él no
                tiene permiso para corregir nada de días viejos. */}
            {tieneTique(row) && !row.queued ? (
              <TouchableOpacity onPress={() => imprimirTiques([row], 'uno')} disabled={imprimiendo}>
                <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12.5, opacity: imprimiendo ? 0.5 : 1 }}>
                  {impresiones != null && impresiones > 0 ? '🔁 Reimprimir ticket' : '🖨️ Imprimir ticket'}
                </Text>
              </TouchableOpacity>
            ) : null}
            {opts.canDelete ? (
              <TouchableOpacity onPress={() => onBorrar(row)}>
                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12.5 }}>🗑️ Borrar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>
    );
  };

  const PRESETS: { key: Preset; label: string }[] = [
    { key: 'hoy', label: '📅 Hoy' },
    { key: 'semana', label: '🗓️ Esta semana' },
    { key: 'mes', label: '🗓️ Este mes' },
    { key: 'rango', label: '↔️ Rango libre' },
    { key: 'dias', label: '🎯 Días específicos' },
  ];

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <ConfigBanner />
      <SectionTitle>🚛 Viajes de camiones</SectionTitle>

      {esSoloLectura ? (
        <View style={{ backgroundColor: '#EFF8FF', borderRadius: radius.md, borderWidth: 1, borderColor: '#B2DDFF', padding: spacing.sm, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 16 }}>ℹ️</Text>
          <Text style={{ color: '#175CD3', fontSize: 13, fontWeight: '700', flex: 1 }}>
            Modo solo lectura: Puedes consultar la bitácora, resúmenes, cubicaje y reportes. El registro y la modificación de viajes están deshabilitados.
          </Text>
        </View>
      ) : null}

      {/* ── Vista LISTERO ─────────────────────────────────────────────── */}
      {canWrite ? (
        <>
      {falloGuardado ? (
        <View style={{ backgroundColor: '#FEF3F2', borderRadius: radius.md, borderWidth: 1, borderColor: '#F97066', padding: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: '#B42318', fontSize: 12.5, fontWeight: '800' }}>
            ⚠️ El teléfono no está pudiendo guardar los viajes en su memoria. Se ven en pantalla y se están subiendo, pero NO CIERRES LA APLICACIÓN hasta que no quede ninguno pendiente.
          </Text>
          <Text style={{ color: '#B42318', fontSize: 11, marginTop: 4 }}>{falloGuardado}</Text>
        </View>
      ) : null}

      {/* ⏰ El reloj del teléfono está corrido. Se avisa y ya: la hora del viaje
          NO se toca (el registro sin conexión depende de ese reloj), lo que hay
          que arreglar es el teléfono. Ver `horaDelServidor` y `relojDesfase`. */}
      {avisoReloj ? (
        <View style={{ backgroundColor: '#FEF3C7', borderRadius: radius.md, borderWidth: 1, borderColor: '#F59E0B', padding: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: '#92400E', fontSize: 12.5, fontWeight: '700' }}>{avisoReloj}</Text>
        </View>
      ) : null}

      {pendientesVisibles > 0 ? (
        <View style={{ backgroundColor: '#FEF3C7', borderRadius: radius.md, borderWidth: 1, borderColor: '#F59E0B', padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 16 }}>📶</Text>
          <Text style={{ color: '#92400E', fontSize: 12.5, fontWeight: '700', flex: 1 }}>
            {pendientesVisibles} {pendientesVisibles === 1 ? 'viaje guardado' : 'viajes guardados'} en el teléfono sin subir. Se suben solos al recuperar señal.
          </Text>
        </View>
      ) : null}

      {/* ⭐ TICKETS ENTREGADOS QUE LA OFICINA NO VE TODAVÍA.
          Va aparte del aviso de viajes sin subir porque son dos cosas distintas
          y la diferencia importa: allá falta que suba el VIAJE; acá el viaje ya
          está y lo que falta es la constancia de que el papel se entregó. El
          camionero ya tiene su ticket en la mano. Sube solo al volver la señal. */}
      {tiquesPendientes > 0 ? (
        <View style={{ backgroundColor: '#FEF3C7', borderRadius: radius.md, borderWidth: 1, borderColor: '#F59E0B', padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.xs }}>
          <Text style={{ fontSize: 16 }}>🎫</Text>
          <Text style={{ color: '#92400E', fontSize: 12.5, fontWeight: '700', flex: 1 }}>
            {tiquesPendientes} {tiquesPendientes === 1 ? 'ticket entregado' : 'tickets entregados'} sin registrar en el
            servidor. El papel ya salió; la constancia sube sola al recuperar señal.
          </Text>
        </View>
      ) : null}

      {/* APARTADOS: no se suben solos por más que se espere — hace falta que
          alguien resuelva la causa. Aviso ROJO y separado del ámbar de arriba,
          justamente para que no se confunda con "esperando señal". */}
      {apartadosVisibles > 0 ? (
        <View style={{ backgroundColor: '#FEF3F2', borderRadius: radius.md, borderWidth: 1, borderColor: '#F97066', padding: spacing.sm, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 16 }}>⚠️</Text>
            <Text style={{ color: '#B42318', fontSize: 12.5, fontWeight: '700', flex: 1 }}>
              {apartadosVisibles} {apartadosVisibles === 1 ? 'viaje no pudo subirse' : 'viajes no pudieron subirse'}. NO se pierden, pero tampoco se suben solos: avisa al administrador.
            </Text>
          </View>
          <TouchableOpacity
            onPress={reintentarApartados}
            disabled={retrying}
            style={{ alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: retrying ? colors.muted : '#B42318' }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{retrying ? 'Reintentando…' : '🔄 Reintentar'}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
          <SectionTitle>Registrar viaje</SectionTitle>
          {obras.length > 0 ? (
            <TouchableOpacity
              onPress={() => setMiCdtAbierto((v) => !v)}
              disabled={cambiandoCdt}
              style={{
                borderWidth: 1,
                borderColor: miCdtAbierto ? colors.primary : colors.border,
                backgroundColor: miCdtAbierto ? colors.primary : colors.surfaceAlt,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.sm,
                paddingVertical: 5,
              }}
            >
              <Text style={{ color: miCdtAbierto ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                📍 {miObraId ? (obras.find((o) => o.id === miObraId)?.nombre || 'Sin CDT') : 'Sin CDT'} · 🔄 Cambiar CDT
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {miCdtAbierto && obras.length > 0 ? (
          <View style={{ marginBottom: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
              ELIGE TU CDT ACTUAL (solo aplica a los próximos viajes):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {cdtsParaElegir(obras, miObraId).map((o) => {
                const activo = miObraId === o.id;
                return (
                  <TouchableOpacity
                    key={o.id}
                    onPress={() => seleccionarMiCdt(o.id)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: activo ? colors.primary : colors.border,
                      backgroundColor: activo ? colors.primary : colors.surface,
                    }}
                  >
                    <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                      🏗️ {o.nombre}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <TouchableOpacity onPress={openPicker} style={[styles.pickButton, { flex: 1 }]}>
            <Text style={{ color: selectedTruck ? colors.text : colors.muted, fontWeight: '700' }}>
              {selectedTruck
                ? `🚜 ${selectedTruck.code}${selectedTruckIdent ? ` · ${selectedTruckIdent}` : ''}`
                : '🔎 Buscar camión…'}
            </Text>
          </TouchableOpacity>
          {/* El QR pegado en el camión: un toque en vez de escribir la placa. */}
          <TouchableOpacity onPress={abrirEscaner} style={[styles.pickButton, { borderColor: colors.brand }]}>
            <Text style={{ color: colors.brandText, fontWeight: '800' }}>📷 Escanear QR</Text>
          </TouchableOpacity>
        </View>

        {puedoCambiarEstado ? (
          <TouchableOpacity
            onPress={() => {
              setMasivoSelectedIds(new Set());
              setMasivoQuery('');
              setMasivoMotivo('');
              setMasivoOpen(true);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: '#F59E0B',
              paddingVertical: 9,
              borderRadius: radius.md,
              marginTop: spacing.xs,
            }}
          >
            <Text style={{ fontSize: 16 }}>🚦</Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
              Cambiar estado a uno, varios o todos los camiones
            </Text>
          </TouchableOpacity>
        ) : null}

        {selectedTruck ? (
          <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
              <Text style={{ color: ESTADO_CONTEO_META[truckEstadoConteo(selectedTruck)].color, fontWeight: '700' }}>
                {ESTADO_CONTEO_META[truckEstadoConteo(selectedTruck)].icon} {ESTADO_CONTEO_META[truckEstadoConteo(selectedTruck)].label}
              </Text>
              {selectedTruckIdent ? (
                <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>
                  · 🏷️ {selectedTruckIdent}
                </Text>
              ) : null}
              {/* 🚦 Cambiar el estado (19-oct-2026): solo con el permiso otorgado
                  (o full), nunca para un camión fuera de catálogo, y solo los 3
                  estados básicos — en espera/retirada se rechazan en la librería. */}
              {puedoCambiarEstado && selectedTruck.id !== FUERA_CATALOGO_ID ? (
                <TouchableOpacity onPress={() => { setEstadoPanel((v) => !v); setEstadoMotivo(''); }}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{estadoPanel ? 'Cerrar' : '🚦 Cambiar estado'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {estadoPanel && puedoCambiarEstado && selectedTruck.id !== FUERA_CATALOGO_ID ? (
              <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs }}>
                <TextInput
                  value={estadoMotivo}
                  onChangeText={setEstadoMotivo}
                  placeholder="Motivo (obligatorio para avería o parada)…"
                  placeholderTextColor={colors.muted}
                  style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
                  autoCorrect={false}
                />
                <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                  {(['operativo', 'averiado', 'parado'] as EstadoBasico[]).map((e) => (
                    <TouchableOpacity key={e} disabled={estadoBusy} onPress={() => aplicarEstado(e)}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: 6, opacity: estadoBusy ? 0.5 : 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{ESTADO_BASICO_META[e].icon} {ESTADO_BASICO_META[e].label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                  Averiado crea el reporte en Servicio de Maquinaria. En espera, retirada y transferida las maneja la oficina.
                </Text>
              </View>
            ) : null}
            {/* ⚠️ «No se pudo averiguar» NO es «sin asignar». Antes las dos cosas
                se leían igual acá y se guardaban igual en la fila: el listero
                daba por bueno un vacío que en realidad era una consulta que no
                contestó. Ver `CHOFER_SIN_RESPUESTA`. */}
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              👤 Chofer del turno {selectedShift === 'night' ? '🌙 noche' : '☀️ día'}: {choferLoading ? 'cargando…' : choferIncierto ? '❓ no se pudo averiguar' : (selectedChofer ?? 'sin asignar')}
            </Text>
            {!choferLoading && choferIncierto ? (
              <Text style={{ color: '#92400E', fontSize: 11.5 }}>
                Se vuelve a intentar al registrar. Si tampoco se logra, el viaje se guarda igual y queda marcado «chofer sin confirmar» para completarlo después.
              </Text>
            ) : null}

            {/* ── ↕️ SENTIDO, 🪨 MATERIAL Y 🏗️ OPERACIÓN (Miyamoto / TFI) ── */}
            <View style={{ gap: 6 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>↕️ ENTRADA / SALIDA</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {([{ k: 'entrada', label: '⬇️ Entrada' }, { k: 'salida', label: '⬆️ Salida' }] as const).map((s) => {
                  const on = sentidoSel === s.k;
                  return (
                    <TouchableOpacity
                      key={s.k}
                      onPress={() => setSentidoSel((prev) => (prev === s.k ? null : s.k))}
                      style={{
                        paddingHorizontal: spacing.md,
                        paddingVertical: 8,
                        borderRadius: radius.pill,
                        borderWidth: 1.5,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? colors.primary : colors.surface,
                      }}
                    >
                      <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>{s.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {materialesActivos.length > 0 ? (
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>🪨 MATERIAL</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {materialesActivos.map((m) => {
                    const on = materialSel === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => setMaterialSel((prev) => (prev === m.id ? null : m.id))}
                        style={{
                          paddingHorizontal: spacing.md,
                          paddingVertical: 8,
                          borderRadius: radius.pill,
                          borderWidth: 1.5,
                          borderColor: on ? colors.primary : colors.border,
                          backgroundColor: on ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12.5 }}>🪨 {m.nombre}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {(() => {
              const respPrevOp = selectedTruck && selectedTruck.id !== FUERA_CATALOGO_ID
                ? responsableCongeladoParaViaje(asignacionesResponsables, catalogoResponsables, selectedTruck.id, new Date().toISOString()).nombre
                : null;
              const fmtPrevOp = resolverFormatoParaListero(formatosTique, asignacionesFormatos, uid)?.nombre;
              const opEfectiva = resolverProyectoOperacionDeRegistro({
                elegida: operacionSel,
                obraOperacion: miObraId ? obras.find((o) => o.id === miObraId)?.proyecto_operacion : null,
                responsableNombre: respPrevOp,
                formatoNombre: fmtPrevOp,
              });
              const sinOp = !opEfectiva;
              return (
                <View
                  style={{
                    gap: 6,
                    padding: sinOp ? spacing.sm : 0,
                    borderRadius: radius.md,
                    backgroundColor: sinOp ? 'rgba(239, 68, 68, 0.08)' : 'transparent',
                    borderWidth: sinOp ? 1.5 : 0,
                    borderColor: sinOp ? '#EF4444' : 'transparent',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ color: sinOp ? '#EF4444' : colors.muted, fontSize: 11, fontWeight: '800' }}>
                      🏗️ OPERACIÓN (OBLIGATORIO: MIYAMOTO O TFI)
                    </Text>
                    {sinOp ? (
                      <View style={{ backgroundColor: '#EF4444', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                        <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '900' }}>⚠️ SELECCIONA UNA</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {PROYECTOS_OPERACION.map((p) => {
                      const on = opEfectiva === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          onPress={() => cambiarOperacionSel(p.key)}
                          style={{
                            paddingHorizontal: spacing.md,
                            paddingVertical: 8,
                            borderRadius: radius.pill,
                            borderWidth: 1.5,
                            borderColor: on ? '#0284C7' : (sinOp ? '#EF4444' : colors.border),
                            backgroundColor: on ? '#0284C7' : colors.surface,
                          }}
                        >
                          <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '800', fontSize: 12.5 }}>🏗️ {p.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })()}

            {/* ── ⛏️ FRENTE DE TRABAJO (selector listero blindado 21-nov-2026) ── */}
            {frentesActivos.length > 0 && selectedTruck ? (() => {
              const asigsTruck = selectedTruck.id !== FUERA_CATALOGO_ID
                ? (asignacionesHoy.get(selectedTruck.id) ?? [])
                : [];
              const idsOficina = new Set(asigsTruck.map((a) => a.frenteId));
              const q = norm(frenteBusqueda);
              const ordenados = [...frentesActivos].sort((a, b) => {
                const aSel = seleccionManualActual?.frenteId === a.id ? 0 : 1;
                const bSel = seleccionManualActual?.frenteId === b.id ? 0 : 1;
                if (aSel !== bSel) return aSel - bSel;
                const aOfi = idsOficina.has(a.id) ? 0 : 1;
                const bOfi = idsOficina.has(b.id) ? 0 : 1;
                if (aOfi !== bOfi) return aOfi - bOfi;
                return cmpText(a.nombre, b.nombre);
              });
              const filtrados = q ? ordenados.filter((f) => norm(f.nombre).includes(q)) : ordenados;
              const hayMuchos = frentesActivos.length > 6;
              const visibles = q || frenteExpandido || !hayMuchos ? filtrados : filtrados.slice(0, 6);
              const elegirFrenteManual = (f: FrenteTrabajo | null) => {
                const hoySel = caracasBusinessToday();
                if (hoySel !== frenteJornadaActual) {
                  setFrenteJornadaActual(hoySel);
                  setAsignacionesHoy(new Map());
                }
                const key = selectedTruck.id;
                setFrenteManualPorCamion((prev) => {
                  const base = hoySel !== frenteJornadaActual ? new Map<string, { frenteId: string; frenteNombre: string }>() : new Map(prev);
                  if (!f || base.get(key)?.frenteId === f.id) base.delete(key);
                  else base.set(key, { frenteId: f.id, frenteNombre: f.nombre });
                  return base;
                });
              };
              return (
                <View style={{ gap: 6, borderWidth: 1, borderColor: frenteEstadoActual.ambiguoOficina ? colors.warning : colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surface }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>⛏️ FRENTE DE TRABAJO</Text>
                    {frenteEstadoActual.origen === 'listero' ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}>
                          <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '800' }}>👷 Elegido por ti: {frenteEstadoActual.frenteNombre}</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => elegirFrenteManual(null)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
                        >
                          <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>↩️ Usar el de oficina</Text>
                        </TouchableOpacity>
                      </View>
                    ) : frenteEstadoActual.origen === 'oficina' ? (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder }}>
                        <Text style={{ color: colors.infoSoftText, fontSize: 11, fontWeight: '800' }}>🏢 Según oficina: {frenteEstadoActual.frenteNombre}</Text>
                      </View>
                    ) : frenteEstadoActual.ambiguoOficina ? (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}>
                        <Text style={{ color: colors.warningSoftText, fontSize: 11, fontWeight: '800' }}>⚠️ Varios frentes hoy — toca el de este viaje</Text>
                      </View>
                    ) : (
                      <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>∅ Sin frente asignado</Text>
                      </View>
                    )}
                  </View>

                  {hayMuchos ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TextInput
                        value={frenteBusqueda}
                        onChangeText={setFrenteBusqueda}
                        placeholder="🔎 Buscar frente por nombre…"
                        placeholderTextColor={colors.muted}
                        autoCorrect={false}
                        style={{
                          flex: 1,
                          backgroundColor: colors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          paddingHorizontal: spacing.sm,
                          paddingVertical: 7,
                          color: colors.text,
                          fontSize: 13,
                        }}
                      />
                      {frenteBusqueda ? (
                        <TouchableOpacity
                          onPress={() => setFrenteBusqueda('')}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✕</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => elegirFrenteManual(null)}
                      style={{
                        minHeight: 38,
                        justifyContent: 'center',
                        paddingHorizontal: spacing.md,
                        paddingVertical: 8,
                        borderRadius: radius.pill,
                        borderWidth: 1.5,
                        borderColor: !seleccionManualActual ? colors.primary : colors.border,
                        backgroundColor: !seleccionManualActual ? colors.primary : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ color: !seleccionManualActual ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                        📋 {frenteEstadoActual.oficinaFrenteNombre ? `Según oficina (${frenteEstadoActual.oficinaFrenteNombre})` : 'Según oficina (Sin asignar)'}
                      </Text>
                    </TouchableOpacity>
                    {visibles.map((f) => {
                      const onManual = seleccionManualActual?.frenteId === f.id;
                      const esOfi = idsOficina.has(f.id);
                      return (
                        <TouchableOpacity
                          key={f.id}
                          onPress={() => elegirFrenteManual(f)}
                          style={{
                            minHeight: 38,
                            justifyContent: 'center',
                            paddingHorizontal: spacing.md,
                            paddingVertical: 8,
                            borderRadius: radius.pill,
                            borderWidth: 1.5,
                            borderColor: onManual ? colors.accent : esOfi ? colors.infoSoftBorder : colors.border,
                            backgroundColor: onManual ? colors.accent : colors.surfaceAlt,
                          }}
                        >
                          <Text style={{ color: onManual ? colors.accentContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                            {esOfi && !onManual ? '🏢 ' : '⛏️ '}{f.nombre}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    {q && visibles.length === 0 ? (
                      <Text style={{ color: colors.muted, fontSize: 12, paddingVertical: 4 }}>
                        Ningún frente coincide con «{frenteBusqueda}».
                      </Text>
                    ) : null}
                  </View>

                  {hayMuchos && !q ? (
                    <TouchableOpacity
                      onPress={() => setFrenteExpandido((v) => !v)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={{ alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 10 }}
                    >
                      <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12.5 }}>
                        {frenteExpandido ? '▴ Mostrar menos' : `▾ Ver todos los frentes (${frentesActivos.length})`}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })() : null}

            {/* ── 🧾 TIPO DE VIAJE (26-sep-2026) — solo si hay tipos creados. El
                normal viene marcado: el toque extra es SOLO para el cruzado. */}
            {tiposActivos.length > 0 ? (
              <View style={{ gap: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>🧾 TIPO DE VIAJE</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {[{ id: null as string | null, nombre: '🚚 Normal', tarifaUsd: null as number | null, unidad: 'viaje' as UnidadTarifaViaje }, ...tiposActivos].map((t) => {
                    const marcado = tipoSel === t.id;
                    return (
                      <TouchableOpacity
                        key={t.id ?? '__normal__'}
                        onPress={() => setTipoSel(t.id)}
                        style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: marcado ? colors.primary : colors.border, backgroundColor: marcado ? colors.primary : colors.surface }}
                      >
                        {/* ⚖️ LA UNIDAD VA PEGADA AL PRECIO (07-oct-2026): un «$2»
                            suelto al lado de un «$30» se lee como un tipo
                            baratísimo, cuando es el precio de UNA tonelada de
                            las veinte que lleva el camión. */}
                        <Text style={{ color: marcado ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          {t.unidad === 'ton' ? '⚖️ ' : ''}{t.nombre}{t.id && t.tarifaUsd != null ? ` · ${tarifaTexto(t.tarifaUsd, t.unidad)}` : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {tipoSel && (tiposActivos.find((t) => t.id === tipoSel)?.tarifaUsd ?? null) == null ? (
                  <Text style={{ color: '#92400E', fontSize: 11 }}>
                    Ese tipo todavía no tiene tarifa: el viaje se registra igual y sale «tipo sin tarifa» en el pago hasta que le pongan precio.
                  </Text>
                ) : null}
                {/* ⚠️ POR TONELADA SIN PESO NO SE PAGA. Se avisa ACÁ, antes de
                    registrar, porque el listero todavía está frente a la
                    romana; descubrirlo en el papel de pago es tarde. */}
                {tipoPorTonelada ? (
                  <Text style={{ color: camionExentoRomana || brutoKgVivo <= 0 ? '#B91C1C' : colors.muted, fontSize: 11 }}>
                    ⚖️ Esta tarifa es POR TONELADA: el viaje paga {tarifaTexto(tipoSelTarifa, 'ton')} × las toneladas del peso a pagar
                    {netoVivo != null && netoVivo > 0 && tipoSelTarifa != null
                      ? ` — con el peso que va tecleado serían ${tonTexto(netoVivo, 1)} × $${tipoSelTarifa} = $${(Math.round((netoVivo / 1000) * tipoSelTarifa * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
                      : '. SIN PESO CARGADO NO SE PUEDE PAGAR: saldría «tarifa por tonelada sin peso» en el pago.'}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* 🚫 Camión marcado «no pasa por romana»: la tarjeta del peso NI SE
                PINTA — un campo opcional que a veces es obligatorio confunde
                más que no verlo. El viaje entra sin peso, con un toque. */}
            {camionExentoRomana ? (
              <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                🚫 Este camión no pasa por romana{taraSeleccion?.exentoPorNombre ? ` (lo marcó ${taraSeleccion.exentoPorNombre})` : ''}: se registra sin peso.
              </Text>
            ) : null}
            {/* ── ⚖️ PESO DE ROMANA (26-sep-2026) — obligatorio con su foto. El
                listero teclea el BRUTO, el sistema resta la TARA de la placa y
                muestra el NETO en vivo; el que vale lo calcula la base. */}
            {!camionExentoRomana ? (
            <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs, backgroundColor: colors.surface }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5, flex: 1 }}>⚖️ Peso de la romana (obligatorio)</Text>
                {/* Kilos por defecto; toneladas «por si acaso» (pedido 26-sep). */}
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {UNIDADES_PESO.map((u) => (
                    <TouchableOpacity
                      key={u.k}
                      onPress={() => setUnidadPeso(u.k)}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: unidadPeso === u.k ? colors.primary : colors.border, backgroundColor: unidadPeso === u.k ? colors.primary : 'transparent' }}
                    >
                      <Text style={{ color: unidadPeso === u.k ? colors.primaryContrast : colors.muted, fontWeight: '700', fontSize: 11 }}>{u.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {faltaCorrerSqlDePeso() ? (
                <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '700' }}>
                  ⚠️ Falta configurar el peso en la base de datos: el viaje entra pero SIN peso. Avisa al administrador.
                </Text>
              ) : null}
              <TextInput
                value={pesoTexto}
                onChangeText={setPesoTexto}
                keyboardType="numeric"
                placeholder={unidadPeso === 'kg' ? 'Peso bruto de la romana, en Kg (ej. 32540)' : 'Peso bruto en toneladas (ej. 32,54)'}
                placeholderTextColor={colors.muted}
                style={[styles.input]}
              />
              {taraCatalogo != null ? (
                <Text style={{ color: colors.muted, fontSize: 11.5 }}>
                  Tara de esta placa: <Text style={{ fontWeight: '800', color: colors.text }}>{kgTexto(taraCatalogo)}</Text>
                  {taraSeleccion?.updatedByNombre ? ` · la cargó ${taraSeleccion.updatedByNombre}` : ''}
                </Text>
              ) : (
                <>
                  <Text style={{ color: '#92400E', fontSize: 11.5 }}>
                    Este camión no tiene tara cargada: tecléala tú. Queda registrado que fue manual y con tu nombre.
                  </Text>
                  <TextInput
                    value={taraManualTexto}
                    onChangeText={setTaraManualTexto}
                    keyboardType="numeric"
                    placeholder={unidadPeso === 'kg' ? 'Tara (peso vacío), en Kg' : 'Tara en toneladas'}
                    placeholderTextColor={colors.muted}
                    style={[styles.input]}
                  />
                </>
              )}
              {netoVivo != null ? (
                <Text style={{ color: netoVivo > 0 ? colors.success : colors.danger, fontWeight: '900', fontSize: 14 }}>
                  Peso a pagar (neto): {kgTexto(netoVivo)}
                </Text>
              ) : null}
              {avisoSospechoso ? (
                <Text style={{ color: '#92400E', fontSize: 11.5, fontWeight: '700' }}>{avisoSospechoso}</Text>
              ) : null}
              {/* 📷 cámara + 🖼️ galería (27-sep-2026): la evidencia puede venir
                  de cualquiera de las dos; repetirla la reemplaza. */}
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                <TouchableOpacity
                  onPress={() => tomarFotoPeso('camara')}
                  disabled={fotoTomando}
                  style={{ flex: 2, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: fotoPeso ? colors.success : colors.brand, borderRadius: radius.md, padding: spacing.sm, opacity: fotoTomando ? 0.6 : 1 }}
                >
                  {fotoPeso ? <Image source={{ uri: fotoPeso }} style={{ width: 44, height: 44, borderRadius: 6 }} /> : null}
                  <Text style={{ color: fotoPeso ? colors.success : colors.brandText, fontWeight: '800', flex: 1 }}>
                    {fotoTomando ? 'Abriendo…' : fotoPeso ? '✅ Foto de la romana lista · tocar para repetirla' : '📷 Foto de la romana (obligatoria)'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => tomarFotoPeso('galeria')}
                  disabled={fotoTomando}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, opacity: fotoTomando ? 0.6 : 1 }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>🖼️ Galería</Text>
                </TouchableOpacity>
              </View>
            </View>
            ) : null}
            {selectedTruck ? (
              <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.md, borderWidth: 1, borderColor: frenteEstadoActual.origen === 'listero' ? colors.warningSoftBorder : colors.border, backgroundColor: frenteEstadoActual.origen === 'listero' ? colors.warningSoftBg : colors.surfaceAlt }}>
                <Text style={{ color: frenteEstadoActual.origen === 'listero' ? colors.warningSoftText : colors.text, fontSize: 12, fontWeight: '700' }}>
                  {`🚜 ${selectedTruck.code}${selectedTruckIdent ? ` · 🏷️ ${selectedTruckIdent}` : ''} · ⛏️ ${frenteEstadoActual.frenteNombre ?? 'Sin frente'}${frenteEstadoActual.origen === 'listero' ? ' (elegido por ti)' : frenteEstadoActual.origen === 'oficina' ? ' (oficina)' : ''}`}
                </Text>
              </View>
            ) : null}
            {/* ⚠️ TAMBIÉN DESHABILITADO MIENTRAS CARGA EL CHOFER. El listero
                cierra el buscador y toca Registrar de una —su trabajo es un
                toque por camión, lo va a hacer siempre—; si la consulta del
                chofer no había vuelto, el viaje se guardaba con el chofer VACÍO
                y después la pantalla pintaba el nombre como si todo hubiera
                salido bien. Es la explicación más probable de los viajes sin
                chofer en el reporte de la jefa. */}
            <TouchableOpacity
              onPress={doRegistrarViaje}
              disabled={registering || choferLoading}
              style={[styles.registerBtn, { opacity: registering || choferLoading ? 0.6 : 1 }]}
            >
              <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 15 }}>
                {registering ? 'Registrando…' : choferLoading ? 'Buscando el chofer…' : '🚛 Registrar viaje'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </Card>

      <Card>
        {/* ⭐ EL CONTADOR VA EN EL TÍTULO. La caja mostraba ~4 renglones y no
            tenía número: el listero contaba lo que veía y reclamaba viajes
            faltantes que sí estaban. Y va DESGLOSADO porque un total a secas
            mentiría al revés: haría creer que están todos en el sistema cuando
            algunos siguen en el teléfono. */}
        <SectionTitle>
          {`${hayDeOtrosDias ? 'Mis viajes' : 'Mis viajes de hoy'} · ${misViajesFiltrados.length}`}
          {misTons.kg > 0 ? ` · ⚖️ ${tonTexto(misTons.kg, 1)}` : ''}
          {sinSubirEnPantalla > 0 ? ` (${sinSubirEnPantalla} sin subir)` : ''}
          {hayDeOtrosDias ? ' · incluye pendientes de días anteriores' : ''}
        </SectionTitle>
        {/* 🔎 El buscador del listero (20-oct-2026). Solo aparece cuando ya hay
            viajes: con la lista vacía sería un campo que no puede encontrar nada. */}
        {misViajesDisplay.length > 0 ? (
          <>
            <View style={{ marginBottom: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  onPress={() => setMisFrenteOpen((v) => !v)}
                  activeOpacity={0.85}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 6,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: misFrenteOpen || misFrenteSel !== 'TODOS' ? colors.brand : colors.border,
                    backgroundColor: misFrenteOpen || misFrenteSel !== 'TODOS' ? colors.surfaceAlt : colors.surface,
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                    📊 Viajes por frente (Total: {misViajesDisplay.length}) {misFrenteOpen ? '▴' : '▾'}
                  </Text>
                </TouchableOpacity>
                {misFrenteSel !== 'TODOS' ? (
                  <TouchableOpacity
                    onPress={() => setMisFrenteSel('TODOS')}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 5,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceAlt,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>
                      ✕ Limpiar ({misFrenteSelLabel})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {misFrenteOpen ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  <TouchableOpacity
                    onPress={() => setMisFrenteSel('TODOS')}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: misFrenteSel === 'TODOS' ? colors.brand : colors.border,
                      backgroundColor: misFrenteSel === 'TODOS' ? colors.brand : colors.surfaceAlt,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ color: misFrenteSel === 'TODOS' ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      Todos ({misViajesDisplay.length})
                    </Text>
                  </TouchableOpacity>
                  {misFrentesResumen.map((f) => {
                    const active = misFrenteSel === f.key;
                    return (
                      <TouchableOpacity
                        key={f.key}
                        onPress={() => setMisFrenteSel(active ? 'TODOS' : f.key)}
                        style={{
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: active ? colors.brand : colors.border,
                          backgroundColor: active ? colors.brand : colors.surfaceAlt,
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                        }}
                      >
                        <Text style={{ color: active ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          {f.label} ({f.count})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  {misFrenteSel !== 'TODOS' ? (
                    <TouchableOpacity
                      onPress={() => setMisFrenteSel('TODOS')}
                      style={{
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                      }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>✕ Limpiar</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
            <TextInput
              value={misQ}
              onChangeText={setMisQ}
              placeholder="🔎 Buscar máquina: placa, código, empresa, ticket…"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, color: colors.text, fontSize: 13, marginBottom: 4 }}
            />
            {misQ.trim() ? (
              // Buscando, el título cuenta SOLO lo encontrado: hay que decir de
              // cuántos sale, para que nadie crea que perdió viajes.
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 }}>
                <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>
                  Mostrando {misViajesFiltrados.length} de {misViajesDisplay.length} viaje(s)
                  {misTons.kg > 0 ? ` · ⚖️ ${tonTexto(misTons.kg, 1)}` : ''}
                </Text>
                <TouchableOpacity onPress={() => setMisQ('')}>
                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>✕ Limpiar</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        ) : null}
        {/* Si hay viajes sin pesar, el total de toneladas NO los incluye y hay
            que decirlo — un total callado haría creer que ya está todo pesado. */}
        {misTons.kg > 0 && misTons.sinPeso > 0 ? (
          <Text style={{ color: colors.muted, fontSize: 11 }}>
            ⚖️ Las toneladas son de {misTons.pesados} viaje(s) pesado(s); {misTons.sinPeso} sin peso.
          </Text>
        ) : null}
        {misViajesLoading && misViajesDisplay.length === 0 ? (
          <Loading />
        ) : misViajesMissing ? (
          <Text style={{ color: colors.muted }}>Aún no se configuró esta función en la base de datos. Avisa al administrador.</Text>
        ) : misViajesError ? (
          // NO se dice "no hay viajes": la consulta falló y sus viajes SIGUEN en
          // el sistema. Decirle que no registró nada lo empuja a registrar todo
          // otra vez, y ahí sí se duplica.
          <Text style={{ color: colors.danger, fontWeight: '700' }}>
            ⚠️ No se pudo leer la lista ({motivoLegible(misViajesError)}). Tus viajes NO se perdieron: desliza hacia abajo para reintentar.
          </Text>
        ) : misViajesDisplay.length === 0 ? (
          <Text style={{ color: colors.muted }}>Todavía no registras viajes hoy.</Text>
        ) : misViajesFiltrados.length === 0 ? (
          // Sin resultados NO se dice «no registras viajes»: los tiene, la
          // búsqueda es la que no encontró nada.
          <Text style={{ color: colors.muted }}>Ninguno de tus {misViajesDisplay.length} viaje(s) coincide con «{misQ.trim()}».</Text>
        ) : (
          // Sin `maxHeight` ni ScrollView anidado: el recorte no ahorraba nada
          // (React Native renderiza igual todos los hijos, solo los tapaba) y en
          // Android el scroll anidado casi no se puede accionar con el dedo.
          <View>
            {/* ⭐ BORRAR DESDE «MIS VIAJES», PERO SOLO CON FULL (12-sep-2026).
                Pedido del cliente: «no me deja eliminar los viajes, admins
                deberían poder eliminar los viajes». Y tenía razón: el tacho
                estaba solo en «Lista completa de viajes», así que quien
                registraba un viaje de prueba no tenía cómo quitarlo desde
                donde lo estaba viendo.

                ⚠️ PARA EL LISTERO SIGUE APAGADO, Y ESO NO SE TOCA. Si él
                   pudiera borrar los suyos, podría sacar trabajo de la jornada
                   que le están revisando y nadie se enteraría. Su corrección es
                   la hora, y nada más.

                ⚠️ Y UN VIAJE EN COLA TAMPOCO SE BORRA ACÁ: todavía no existe en
                   el servidor, así que `borrarViaje` no tendría qué borrar. Lo
                   que se ve es una fila local esperando señal. */}
            {misViajesFiltrados.map((row) => renderRow(row, {
              canEdit: !row.queued && isEditableByListero(row),
              canDelete: canFull && !row.queued,
            }))}
          </View>
        )}
      </Card>

      {/* Selector de camión (mismo estilo del selector "Agregar máquina suelta" de UsersScreen). */}
      {/* Historial de entregas de un ticket: se abre tocando «entregado ×N». */}
      {/* Borrar una entrega es de nivel completo, igual que borrar un viaje. Al
          borrar se recuenta ese folio para que la pastilla baje en el acto. */}
      <HistorialTiqueModal
        folio={historialFolio}
        puedeBorrar={canFull}
        onCambio={(f) => refrescarEmisiones([f])}
        onClose={() => setHistorialFolio(null)}
      />

      {/* La cámara. Misma pieza que usan las otras pantallas del sistema. */}
      <Modal visible={scanOpen} animationType="slide" onRequestClose={() => setScanOpen(false)}>
        <QrScanner onDetected={onQrDetectado} onClose={() => setScanOpen(false)} />
      </Modal>

      <Modal visible={pickOpen} animationType="slide" transparent onRequestClose={() => setPickOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { maxHeight: '82%' }]}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17, marginBottom: spacing.xs }}>🔎 Buscar camión</Text>
            <TextInput
              value={pickQuery}
              onChangeText={setPickQuery}
              placeholder="Buscar por código, categoría, marca, modelo, placa o serial…"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <TouchableOpacity onPress={abrirEscaner} style={{ marginTop: spacing.xs, paddingVertical: 8, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand }}>
              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>📷 Escanear el QR del camión</Text>
            </TouchableOpacity>
            {puedoCambiarEstado ? (
              <TouchableOpacity
                onPress={() => {
                  setPickOpen(false);
                  setMasivoSelectedIds(new Set());
                  setMasivoQuery(pickQuery);
                  setMasivoMotivo('');
                  setMasivoOpen(true);
                }}
                style={{
                  marginTop: spacing.xs,
                  paddingVertical: 7,
                  alignItems: 'center',
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: '#F59E0B',
                  backgroundColor: colors.surfaceAlt,
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Text style={{ fontSize: 14 }}>🚦</Text>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                  Cambiar estado a uno, varios o todos los camiones
                </Text>
              </TouchableOpacity>
            ) : null}
            {pickEstadoOptions.length > 1 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  ESTADO{pickEstadoSel.size > 0 ? ` (${pickEstadoSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  <TouchableOpacity
                    onPress={() => setPickEstadoSel(new Set())}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: pickEstadoSel.size === 0 ? colors.brand : colors.border, backgroundColor: pickEstadoSel.size === 0 ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                  >
                    <Text style={{ color: pickEstadoSel.size === 0 ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>Todos</Text>
                  </TouchableOpacity>
                  {pickEstadoOptions.map((o) => {
                    const meta = ESTADO_CONTEO_META[o.key];
                    const on = pickEstadoSel.has(o.key);
                    return (
                      <TouchableOpacity
                        key={o.key}
                        onPress={() => togglePickEstado(o.key)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? meta.color : colors.border, backgroundColor: on ? meta.color : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{meta.icon} {meta.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
            {trucksLoading ? (
              <Loading />
            ) : (
              <ScrollView style={{ marginTop: spacing.sm }}>
                {pickFiltered.map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => onSelectTruck(t)}
                    style={{ padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.xs, backgroundColor: colors.surface }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: colors.text, fontWeight: '700', flexShrink: 1 }}>
                        🚜 {t.code}{(t.marca || t.modelo) ? ` · ${[t.marca, t.modelo].filter(Boolean).join(' ')}` : ''}
                      </Text>
                      <Text style={{ color: ESTADO_CONTEO_META[truckEstadoConteo(t)].color, fontWeight: '700', fontSize: 12 }}>
                        {ESTADO_CONTEO_META[truckEstadoConteo(t)].icon} {ESTADO_CONTEO_META[truckEstadoConteo(t)].label}
                      </Text>
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {[t.clasificacion, t.plate ? `Placa ${t.plate}` : null, t.serial ? `Serial ${t.serial}` : null].filter(Boolean).join(' · ') || 'Sin categoría/placa/serial'}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>🏢 {t.companyName}</Text>
                  </TouchableOpacity>
                ))}
                {pickFiltered.length === 0 && pickExtras.length === 0 ? <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: spacing.md }}>Sin coincidencias.</Text> : null}

                {/* ⭐ ESTÁ EN EL CATÁLOGO PERO NO EN TU LISTA. Al tocarla se suma a
                    la lista (solo en esta pantalla: no se escribe en el catálogo). */}
                {pickExtras.length ? (
                  <View style={{ marginTop: spacing.md }}>
                    <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '800', marginBottom: spacing.xs }}>
                      No están en tu lista, pero sí en el catálogo · {pickExtras.length}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
                      Tócala y se agrega a tu lista para poder registrarle viajes. No cambia nada en el catálogo.
                    </Text>
                    {pickExtras.map((t) => (
                      <TouchableOpacity
                        key={'extra-' + t.id}
                        onPress={() => { setExtraTruckIds((prev) => new Set(prev).add(t.id)); onSelectTruck(t); }}
                        style={{ padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.brand, marginBottom: spacing.xs, backgroundColor: colors.surface }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700', flexShrink: 1 }}>
                          ➕ {t.code}{(t.marca || t.modelo) ? ` · ${[t.marca, t.modelo].filter(Boolean).join(' ')}` : ''}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>
                          {[t.clasificacion, t.plate ? `Placa ${t.plate}` : null, t.serial ? `Serial ${t.serial}` : null].filter(Boolean).join(' · ') || 'Sin categoría/placa/serial'}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 12 }}>🏢 {t.companyName}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {/* ⭐ NO ESTÁ EN NINGÚN LADO. Se anota a mano SOLO para este viaje:
                    no se crea nada en el catálogo ni en ningún otro módulo. */}
                <TouchableOpacity
                  onPress={() => { setPickOpen(false); abrirFueraCatalogo(pickQuery.trim()); }}
                  style={{ marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.warning, backgroundColor: colors.surface }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '800' }}>🚚 El camión no está en la lista</Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
                    Anótalo a mano para este viaje. No se guarda en el catálogo ni afecta nada más del sistema.
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}
            <TouchableOpacity onPress={() => setPickOpen(false)} style={{ marginTop: spacing.sm, padding: spacing.md, alignItems: 'center' }}>
              <Text style={{ color: colors.muted, fontWeight: '700' }}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal de cambio masivo de estado a camiones (pedido 23-oct-2026) ── */}
      <Modal
        visible={masivoOpen}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!masivoBusy) setMasivoOpen(false);
        }}
      >
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { maxHeight: '90%', paddingBottom: spacing.md }]}>
            {/* Cabecera */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>
                🚦 Cambiar estado de camiones
              </Text>
              <TouchableOpacity
                disabled={masivoBusy}
                onPress={() => setMasivoOpen(false)}
                style={{ padding: 4 }}
              >
                <Text style={{ color: colors.muted, fontSize: 18, fontWeight: 'bold' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
              Selecciona uno, varios o todos los camiones para asignarles un estado operativo, averiado o parado sin registrar un viaje.
            </Text>

            {/* Buscador */}
            <TextInput
              value={masivoQuery}
              onChangeText={setMasivoQuery}
              placeholder="Buscar por código, placa, marca o empresa…"
              placeholderTextColor={colors.muted}
              style={styles.input}
              editable={!masivoBusy}
            />

            {/* Barra de selección masiva */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, marginBottom: spacing.xs }}>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                <TouchableOpacity
                  disabled={masivoBusy || masivoFilteredTrucks.length === 0}
                  onPress={seleccionarTodosMasivo}
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11.5 }}>
                    ☑️ Seleccionar todos ({masivoFilteredTrucks.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={masivoBusy || masivoSelectedIds.size === 0}
                  onPress={deseleccionarTodosMasivo}
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.pill,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 11.5 }}>
                    ◻️ Deseleccionar
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={{ color: masivoSelectedIds.size > 0 ? colors.brandText : colors.muted, fontWeight: '800', fontSize: 11.5 }}>
                {masivoSelectedIds.size} de {masivoFilteredTrucks.length} seleccionados
              </Text>
            </View>

            {/* Lista de camiones con selector */}
            <ScrollView style={{ maxHeight: 220, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, padding: spacing.xs }}>
              {masivoFilteredTrucks.length === 0 ? (
                <Text style={{ color: colors.muted, textAlign: 'center', marginVertical: spacing.md, fontSize: 12 }}>
                  No se encontraron camiones que coincidan con la búsqueda.
                </Text>
              ) : (
                masivoFilteredTrucks.map((t) => {
                  const sel = masivoSelectedIds.has(t.id);
                  const metaConteo = ESTADO_CONTEO_META[truckEstadoConteo(t)] || { icon: '⚪', label: 'Desconocido', color: colors.muted };
                  return (
                    <TouchableOpacity
                      key={t.id}
                      disabled={masivoBusy}
                      onPress={() => toggleSelectMasivo(t.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: spacing.sm,
                        borderRadius: radius.sm,
                        backgroundColor: sel ? colors.brand + '20' : colors.surface,
                        borderWidth: 1,
                        borderColor: sel ? colors.brand : colors.border,
                        marginBottom: 4,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1, marginRight: spacing.xs }}>
                        <Text style={{ fontSize: 16 }}>{sel ? '☑️' : '◻️'}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                            🚜 {t.code} <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>· Placa: {t.plate || 'Sin placa'}</Text>
                          </Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            🏢 {t.companyName || 'Sin empresa'}{(t.marca || t.modelo) ? ` · ${[t.marca, t.modelo].filter(Boolean).join(' ')}` : ''}
                          </Text>
                        </View>
                      </View>
                      <View
                        style={{
                          backgroundColor: metaConteo.color + '22',
                          borderColor: metaConteo.color,
                          borderWidth: 1,
                          borderRadius: radius.pill,
                          paddingHorizontal: 7,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: metaConteo.color, fontSize: 11, fontWeight: '700' }}>
                          {metaConteo.icon} {metaConteo.label}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>

            {/* Selector del nuevo estado */}
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5, marginTop: spacing.sm, marginBottom: 4 }}>
              Estado a aplicar:
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
              {(['operativo', 'averiado', 'parado'] as EstadoBasico[]).map((e) => {
                const meta = ESTADO_BASICO_META[e];
                const active = masivoEstado === e;
                return (
                  <TouchableOpacity
                    key={e}
                    disabled={masivoBusy}
                    onPress={() => setMasivoEstado(e)}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: active ? colors.brand : colors.border,
                      backgroundColor: active ? colors.brand : colors.surface,
                      paddingHorizontal: spacing.md,
                      paddingVertical: 6,
                    }}
                  >
                    <Text style={{ color: active ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {meta.icon} {meta.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Campo motivo */}
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: spacing.xs }}>
              {ESTADO_BASICO_META[masivoEstado].necesitaMotivo
                ? `Motivo de ${ESTADO_BASICO_META[masivoEstado].label.toLowerCase()} (OBLIGATORIO):`
                : 'Motivo u observación (opcional):'}
            </Text>
            <TextInput
              value={masivoMotivo}
              onChangeText={setMasivoMotivo}
              placeholder={
                ESTADO_BASICO_META[masivoEstado].necesitaMotivo
                  ? 'Escribe la falla, avería o razón de parada...'
                  : 'Detalle u observación opcional...'
              }
              placeholderTextColor={colors.muted}
              editable={!masivoBusy}
              style={[styles.input, { minHeight: 38 }]}
            />

            {/* Progreso */}
            {masivoBusy ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginVertical: spacing.xs }}>
                <ActivityIndicator size="small" color={colors.brand} />
                <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 13 }}>
                  {masivoProgreso || 'Actualizando camiones…'}
                </Text>
              </View>
            ) : null}

            {/* Botones de acción */}
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
              <TouchableOpacity
                disabled={masivoBusy}
                onPress={() => setMasivoOpen(false)}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  alignItems: 'center',
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={masivoBusy || masivoSelectedIds.size === 0}
                onPress={aplicarMasivoEstado}
                style={{
                  flex: 2,
                  paddingVertical: 11,
                  alignItems: 'center',
                  borderRadius: radius.md,
                  backgroundColor: masivoSelectedIds.size > 0 && !masivoBusy ? colors.brand : colors.muted,
                  opacity: masivoSelectedIds.size > 0 && !masivoBusy ? 1 : 0.6,
                }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
                  🚀 Aplicar {ESTADO_BASICO_META[masivoEstado].label} ({masivoSelectedIds.size})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
        </>
      ) : null}

      {/* ── Panel de INFORMACIÓN ────────────────────────────────────────── */}
      {canVerPanel ? (
        <>
          <SectionTitle>📊 Panel de información</SectionTitle>

          {/* ── SUB-PESTAÑAS (09-sep-2026) ────────────────────────────────
              ⚠️ La de VIAJES es la que abre por defecto y trae exactamente lo
                 que había antes, en el mismo orden. El cubicaje es un apartado
                 nuevo AL LADO, no un cambio de lo que ya se usaba todos los días. */}
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm }}>
            {([['viajes', '🚛 Viajes'], ['cubicaje', '📐 Cubicaje y volumen']] as const).map(([key, label]) => {
              const on = panelTab === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setPanelTab(key)}
                  style={{ flex: 1, alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingVertical: 7 }}
                >
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {panelTab === 'cubicaje' ? (
            <CubicajeTab
              cub={cub}
              trucks={camionesCubicaje}
              viajesPorCamion={viajesPorCamion}
              viajesPorDia={viajesPorDia}
              rango={{ desde: rangeBounds.desde, hasta: rangeBounds.hasta, etiqueta: etiquetaRango }}
              volumen={volumenPorCamion}
            />
          ) : (
          <>

          <Plegable titulo="📋 Resumen de hoy" resumen={`${resumenPorCamion.length} camión(es) con viajes hoy`} abiertaPorDefecto>
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs, fontWeight: '800' }}>POR CAMIÓN</Text>
            {resumenPorCamion.length === 0 ? (
              <Text style={{ color: colors.muted }}>Sin camiones registrados.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled>
                {resumenPorCamion.map((r) => (
                  <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                    <View style={{ flexShrink: 1 }}>
                      <Text style={{ color: colors.text }}>🚜 {r.code}</Text>
                      {(r.plate || r.serial) ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }}>{[r.plate ? `Placa ${r.plate}` : null, r.serial ? `Serial ${r.serial}` : null].filter(Boolean).join(' · ')}</Text>
                      ) : null}
                      {/* ⭐ En qué turno anda ESTE camión hoy. «mixto» solo si el
                          turno menor pesa de verdad (ver `perfilDeTurno`): con un
                          viaje suelto de noche, un camión diurno sigue siendo
                          diurno, si no toda la flota saldría «mixto». */}
                      {r.count > 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }}>
                          {PERFIL_CORTO[r.perfil]} · {resumenTurno(r.conteo)}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{r.meta != null ? `${r.count}/${r.meta}` : `${r.count}`}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: spacing.xs, fontWeight: '800' }}>POR LISTERO</Text>
            {resumenPorListero.length === 0 ? (
              <Text style={{ color: resumenError ? colors.danger : colors.muted, fontWeight: resumenError ? '700' : '400' }}>{resumenError ? `⚠️ No se pudo leer el resumen (${motivoLegible(resumenError)}).` : 'Sin viajes registrados hoy.'}</Text>
            ) : (
              <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
                {resumenPorListero.map((l) => (
                  <View key={l.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <Text style={{ color: colors.text }}>👤 {l.name}</Text>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{l.count}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </Plegable>

          {/* ── CARGAR VIAJES A MANO (solo nivel full) ───────────────────────
              Lo que faltaba para poder cuadrar un día pasado: el botón del
              listero sella la hora del toque, así que nunca sirvió para agregar
              un viaje de anteayer. Borrar ya se podía; agregar, no. */}
          {canFull ? (
            <Plegable titulo="✍️ Cargar viajes a mano" resumen="Para completar un día que quedó incompleto">
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
                Para completar un día que quedó incompleto. Los viajes quedan marcados
                como «cargado a mano» para que se distingan de los que se anotaron en el patio.
              </Text>

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>CAMIÓN</Text>
            {cargaTruck ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm }}>
                <Text style={{ color: colors.text, fontWeight: '800', flexShrink: 1 }} numberOfLines={2}>
                  🚜 {cargaTruck.code}
                  {cargaTruckIdent ? ` · ${cargaTruckIdent}` : ''}
                  {` · ${ESTADO_CONTEO_META[truckEstadoConteo(cargaTruck)].icon} ${ESTADO_CONTEO_META[truckEstadoConteo(cargaTruck)].label}`}
                </Text>
                <TouchableOpacity onPress={() => { setCargaTruckId(null); setCargaQuery(''); }}>
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12.5 }}>Cambiar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ marginBottom: spacing.sm }}>
                <TextInput
                  value={cargaQuery}
                  onChangeText={setCargaQuery}
                  placeholder="🔎 Escribe el código, placa o serial…"
                  placeholderTextColor={colors.muted}
                  style={[styles.input]}
                />
                {cargaQuery.trim() && cargaFiltrados.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>Ningún camión coincide.</Text>
                ) : null}
                {cargaFiltrados.length > 0 ? (
                  <ScrollView style={{ maxHeight: 200, marginTop: spacing.xs }} nestedScrollEnabled>
                    {cargaFiltrados.map((t) => (
                      <TouchableOpacity
                        key={t.id}
                        onPress={() => { setCargaTruckId(t.id); setCargaQuery(''); }}
                        style={{ paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '700' }}>🚜 {t.code}</Text>
                        <Text style={{ color: colors.muted, fontSize: 11 }}>
                          {[t.plate ? `Placa ${t.plate}` : null, t.serial ? `Serial ${t.serial}` : null, t.companyName].filter(Boolean).join(' · ')}
                        </Text>
                        {/* El estado se VE, pero no impide nada: en este módulo
                            un viaje observado gana sobre la anotación de estado. */}
                        <Text style={{ color: ESTADO_CONTEO_META[truckEstadoConteo(t)].color, fontSize: 11, fontWeight: '700' }}>
                          {ESTADO_CONTEO_META[truckEstadoConteo(t)].icon} {ESTADO_CONTEO_META[truckEstadoConteo(t)].label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            )}

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>DÍA DEL VIAJE (JORNADA DE 7AM A 7AM)</Text>
            <DateField value={cargaFecha} onChange={setCargaFecha} maxISO={caracasBusinessToday()} />
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
              Es el día de trabajo, no el del calendario: un viaje de la madrugada
              pertenece al día que arrancó la mañana anterior.
            </Text>

            {/* TURNO (31-ago-2026). El turno NO se guarda aparte: se DEDUCE de la
                hora (ver la cabecera de src/lib/viajesTurno.ts), así que estos dos
                botones no son un campo más — son un atajo que PONE la hora de
                arranque del turno elegido. Y el que se ve marcado sale de la hora
                que hay escrita, así que siempre dice la verdad aunque después se
                teclee otra cosa a mano. */}
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>TURNO</Text>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              {(['day', 'night'] as Turno[]).map((t) => {
                const on = turnoDeHora(normalizarHora(cargaHH, cargaMM).hh) === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => { setCargaHH(pad2(HORA_INICIO_TURNO[t].hh)); setCargaMM(pad2(HORA_INICIO_TURNO[t].mm)); }}
                    style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surfaceAlt }}
                  >
                    <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 13 }}>
                      {TURNO_ICONO[t]} {TURNO_NOMBRE[t]}
                    </Text>
                    <Text style={{ color: on ? colors.primaryContrast : colors.muted, fontSize: 10, marginTop: 1 }}>{TURNO_HORARIO[t]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
              Tocar un turno pone su hora de arranque. Si prefieres una hora exacta,
              escríbela abajo: el turno se ajusta solo a lo que diga la hora.
            </Text>

            <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>HORA DEL PRIMERO</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                  <TextInput
                    value={cargaHH}
                    onChangeText={(t) => setCargaHH(t.replace(/[^0-9]/g, '').slice(0, 2))}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={[styles.timeInput]}
                  />
                  <Text style={{ color: colors.text, fontWeight: '800' }}>:</Text>
                  <TextInput
                    value={cargaMM}
                    onChangeText={(t) => setCargaMM(t.replace(/[^0-9]/g, '').slice(0, 2))}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={[styles.timeInput]}
                  />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                {/* ⭐ «AGREGAR», no «¿cuántos viajes?». Esta casilla SUMA: no fija
                    el total del día. Con el rótulo viejo se leía como «cuántos
                    hubo ese día», y quien quería dejar el camión en 8 escribía 8
                    sobre los 3 que ya tenía y lo dejaba en 11. */}
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>¿CUÁNTOS VIAJES AGREGAR?</Text>
                <TextInput
                  value={cargaCantidad}
                  onChangeText={(t) => setCargaCantidad(t.replace(/[^0-9]/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={[styles.input]}
                />
              </View>
            </View>
            {/* La suma, dicha antes de tocar el botón. Solo aparece cuando se
                puede saber de verdad — ver `cargaYaEnJornada`. */}
            {cargaConteoTexto ? (
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 4 }}>
                🧮 {cargaConteoTexto}
              </Text>
            ) : null}
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
              Si cargas más de uno, se separan {SEPARACION_MIN} minutos a partir de esa hora
              (máximo {MAX_CARGA} por vez). Después le puedes corregir la hora a cada uno.
            </Text>

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>CHOFER / RESPONSABLE</Text>
            <TextInput
              value={cargaChofer}
              onChangeText={setCargaChofer}
              placeholder="Opcional"
              placeholderTextColor={colors.muted}
              style={[styles.input]}
            />

            {/* ⚖️ EL PESO DE ROMANA, OPCIONAL (28-sep-2026, a pedido): para
                cuadrar un viaje con el papel de la romana en la mano. Vacío =
                sin peso, como siempre. Solo con UN viaje por carga y sin foto. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', flex: 1 }}>⚖️ PESO DE ROMANA (OPCIONAL)</Text>
              {UNIDADES_PESO.map((u) => (
                <TouchableOpacity
                  key={`cu-${u.k}`}
                  onPress={() => setCargaPesoUnidad(u.k)}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: cargaPesoUnidad === u.k ? colors.primary : colors.border, backgroundColor: cargaPesoUnidad === u.k ? colors.primary : 'transparent' }}
                >
                  <Text style={{ color: cargaPesoUnidad === u.k ? colors.primaryContrast : colors.muted, fontWeight: '700', fontSize: 11 }}>{u.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInput
                  value={cargaBrutoTexto}
                  onChangeText={setCargaBrutoTexto}
                  keyboardType="numeric"
                  placeholder={`Bruto (${cargaPesoUnidad === 'kg' ? 'Kg' : 'Ton'})`}
                  placeholderTextColor={colors.muted}
                  style={[styles.input]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextInput
                  value={cargaTaraTexto}
                  onChangeText={setCargaTaraTexto}
                  keyboardType="numeric"
                  placeholder={`Tara (${cargaPesoUnidad === 'kg' ? 'Kg' : 'Ton'})`}
                  placeholderTextColor={colors.muted}
                  style={[styles.input]}
                />
              </View>
            </View>
            <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
              {cargaTruck && taras.get(cargaTruck.id)?.pesoTaraKg != null
                ? `Tara de esta placa en el catálogo: ${kgTexto(taras.get(cargaTruck.id)!.pesoTaraKg!)} — se usa si dejas la tara vacía; tecleada, queda ✍️ manual.`
                : 'Este camión no tiene tara en el catálogo: si pones bruto, teclea también la tara (queda ✍️ manual).'}
              {' '}Vacío = el viaje entra sin peso, como siempre. Solo con 1 viaje por carga, y sin foto (nadie la tomó).
            </Text>

            {listeros.length > 0 ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  A NOMBRE DE (por defecto, tú)
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {[{ id: '', full_name: `Yo (${listeroName})` }, ...listeros.filter((l) => l.id !== uid)].map((l) => {
                    const activo = cargaListeroId === l.id;
                    return (
                      <TouchableOpacity
                        key={l.id || '__yo__'}
                        onPress={() => setCargaListeroId(l.id)}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          👤 {l.full_name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {obras.length > 0 ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  CDT / UBICACIÓN (por defecto, el del listero)
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {[{ id: '', nombre: 'El del listero', zona_pago: null, active: true } as UbicacionObra, ...cdtsParaElegir(obras, cargaUbicacionId)].map((o) => {
                    const activo = cargaUbicacionId === o.id;
                    return (
                      <TouchableOpacity
                        key={o.id || '__del_listero__'}
                        onPress={() => setCargaUbicacionId(o.id)}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          {o.id ? `🏗️ ${o.nombre} · ${zonaPagoValida(o.zona_pago) ? etiquetaZonaPago(o.zona_pago) : 'sin zona'}` : '📍 El del listero'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {/* ⛏️ FRENTE de la carga manual (28-sep-2026). Al elegir camión y
                fecha se PROPONE la asignación de esa jornada; se puede cambiar
                o dejar «Sin frente». */}
            {frentesActivos.length > 0 || cargaFrenteId ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  ⛏️ FRENTE DE TRABAJO (de dónde recogió)
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {[{ id: null as string | null, nombre: 'Sin frente' }, ...frentesActivos].map((f) => {
                    const activo = cargaFrenteId === f.id;
                    return (
                      <TouchableOpacity
                        key={f.id ?? '__sin_frente__'}
                        onPress={() => setCargaFrenteId(f.id)}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          {f.id ? `⛏️ ${f.nombre}` : '∅ Sin frente'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                  Si ese día el camión tenía frente asignado, ya viene marcado; lo que toques manda.
                </Text>
              </>
            ) : null}

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
              ↕️ ENTRADA / SALIDA
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {([{ k: 'entrada' as const, label: '⬇️ Entrada' }, { k: 'salida' as const, label: '⬆️ Salida' }]).map((s) => {
                const activo = cargaSentido === s.k;
                return (
                  <TouchableOpacity
                    key={s.k}
                    onPress={() => setCargaSentido((prev) => (prev === s.k ? null : s.k))}
                    style={{
                      paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                      borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                      backgroundColor: activo ? colors.primary : colors.surface,
                    }}
                  >
                    <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{s.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {materialesActivos.length > 0 ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  🪨 MATERIAL
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {materialesActivos.map((m) => {
                    const activo = cargaMaterialId === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => setCargaMaterialId((prev) => (prev === m.id ? null : m.id))}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🪨 {m.nombre}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {(() => {
              const respPrevCarga = cargaTruckId
                ? responsableCongeladoParaViaje(asignacionesResponsables, catalogoResponsables, cargaTruckId, `${cargaFecha}T12:00:00-04:00`).nombre
                : null;
              const fmtPrevCarga = cargaListeroId
                ? resolverFormatoParaListero(formatosTique, asignacionesFormatos, cargaListeroId)?.nombre
                : null;
              const opEfectivaCarga = resolverProyectoOperacionDeRegistro({
                elegida: cargaOperacion,
                obraOperacion: cargaUbicacionId ? obras.find((o) => o.id === cargaUbicacionId)?.proyecto_operacion : null,
                responsableNombre: respPrevCarga,
                formatoNombre: fmtPrevCarga,
              });
              const sinOp = !opEfectivaCarga;
              return (
                <View style={{
                  marginTop: spacing.sm,
                  marginBottom: spacing.xs,
                  padding: sinOp ? spacing.sm : 0,
                  borderRadius: radius.md,
                  backgroundColor: sinOp ? 'rgba(239, 68, 68, 0.08)' : 'transparent',
                  borderWidth: sinOp ? 1.5 : 0,
                  borderColor: sinOp ? '#EF4444' : 'transparent',
                  gap: 4,
                }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ color: sinOp ? '#EF4444' : colors.muted, fontSize: 11, fontWeight: '800' }}>
                      🏗️ OPERACIÓN (OBLIGATORIO: MIYAMOTO O TFI)
                    </Text>
                    {sinOp ? (
                      <View style={{ backgroundColor: '#EF4444', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                        <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '900' }}>⚠️ SELECCIONA UNA</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    {PROYECTOS_OPERACION.map((p) => {
                      const activo = opEfectivaCarga === p.key;
                      return (
                        <TouchableOpacity
                          key={p.key}
                          onPress={() => {
                            setCargaOperacion(p.key);
                            const sug = sugerirMaterialYSentidoPorOperacion(p.key, materialesActivos);
                            if (sug.materialId) setCargaMaterialId(sug.materialId);
                            if (sug.sentido) setCargaSentido(sug.sentido);
                          }}
                          style={{
                            paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                            borderWidth: 1, borderColor: activo ? '#0284C7' : (sinOp ? '#EF4444' : colors.border),
                            backgroundColor: activo ? '#0284C7' : colors.surface,
                          }}
                        >
                          <Text style={{ color: activo ? '#fff' : colors.text, fontWeight: '700', fontSize: 12 }}>🏗️ {p.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })()}

            {/* 🧾 LA TARIFA DEL VIAJE (07-oct-2026, a pedido: «poder seleccionar
                las tarifas (…) ya sea las tarifas por nombre o tarifas
                generales»). El registro del patio ya lo tenía; la carga manual
                no, así que un viaje cargado por la oficina no podía llevar su
                tarifa con nombre. */}
            {tiposActivos.length > 0 || cargaTipoId ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  🧾 TARIFA DEL VIAJE
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {[{ id: null as string | null, nombre: 'Tarifa general', tarifaUsd: null as number | null, unidad: 'viaje' as UnidadTarifaViaje }, ...tiposActivos].map((t) => {
                    const activo = cargaTipoId === t.id;
                    return (
                      <TouchableOpacity
                        key={t.id ?? '__general__'}
                        onPress={() => setCargaTipoId(t.id)}
                        style={{
                          paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill,
                          borderWidth: 1, borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                          {t.id ? `🧾 ${t.nombre}${t.tarifaUsd != null ? ` · $${t.tarifaUsd}` : ''}` : '💲 Tarifa general'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                  {cargaTipoId
                    ? 'El viaje queda con ESA tarifa congelada, pase lo que pase con las tarifas después.'
                    : 'Tarifa general: el viaje se paga con la tarifa que le toque por zona, empresa, grupo o camión ese día.'}
                </Text>
                {cargaTipoId && (tiposActivos.find((t) => t.id === cargaTipoId)?.tarifaUsd ?? null) == null ? (
                  <Text style={{ color: '#92400E', fontSize: 11, marginTop: 2 }}>
                    Ese tipo todavía no tiene tarifa: el viaje se carga igual y sale «tipo sin tarifa» en el pago hasta que le pongan precio.
                  </Text>
                ) : null}
              </>
            ) : null}

            {/* 💵 SOLO POR VIAJE (07-oct-2026, a pedido: «hay camiones que solo
                cobran por viaje, necesito la opción de colocarle si es solo por
                viaje»). No es del viaje: es el MODO DE PAGO del camión. */}
            {cargaTruck ? (
              <>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: spacing.xs }}>
                  💵 CÓMO COBRA ESTE CAMIÓN
                </Text>
                <TouchableOpacity
                  onPress={() => setCargaSoloPorViaje((v) => !v)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
                    paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md,
                    borderWidth: 1, borderColor: cargaSoloPorViaje ? colors.primary : colors.border,
                    backgroundColor: cargaSoloPorViaje ? colors.primary : colors.surface,
                  }}
                >
                  <Text style={{ fontSize: 14 }}>{cargaSoloPorViaje ? '☑️' : '⬜'}</Text>
                  <Text style={{ color: cargaSoloPorViaje ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12, flex: 1 }}>
                    Este camión cobra SOLO POR VIAJE
                  </Text>
                </TouchableOpacity>
                <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                  {cargaSoloPorViaje
                    ? `⚠️ Al cargar, ${cargaTruck.code} queda «solo por viaje» DESDE el ${dmy(cargaFecha)}: deja de cobrar por jornada y cobra cada viaje. Afecta todo lo que cobre desde esa fecha, no solo esta tanda.`
                    : 'Déjalo apagado si este camión cobra por jornada (lo normal). Marcarlo le cambia el modo de pago desde la fecha de la carga.'}
                </Text>
              </>
            ) : null}

            <TouchableOpacity
              onPress={doCargarViajes}
              disabled={cargaBusy}
              style={[styles.registerBtn, { marginTop: spacing.md, opacity: cargaBusy ? 0.6 : 1 }]}
            >
              <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 14 }}>
                {cargaBusy ? 'Cargando…' : '✍️ Cargar viajes'}
              </Text>
            </TouchableOpacity>
          </Plegable>
          ) : null}

          {/* OCULTO, no eliminado: ver MOSTRAR_SIN_VIAJE_RECIENTE arriba. */}
          {MOSTRAR_SIN_VIAJE_RECIENTE ? (
          <Plegable
            titulo="⚠️ Camiones sin viaje reciente"
            resumen={alertaError ? `No se pudo revisar la alerta` : alertList.length ? `${alertList.length} camión(es) llevan más de ${alertaHoras}h sin viaje` : `✅ Todos con viajes recientes`}
            alerta={!!alertaError || alertList.length > 0}
            abiertaPorDefecto={!!alertaError || alertList.length > 0}
          >
            <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
              Más de {alertaHoras}h sin registrar viaje (no incluye averiados, parados ni retirados).
            </Text>
            {alertList.length === 0 ? (
              <Text style={{ color: alertaError ? colors.danger : colors.success, fontWeight: '700' }}>{alertaError ? `⚠️ No se pudo revisar la alerta (${motivoLegible(alertaError)}). No se sabe si hay camiones parados.` : '✅ Todos los camiones tienen viajes recientes.'}</Text>
            ) : (
              <ScrollView style={{ maxHeight: 280 }} nestedScrollEnabled>
                {alertList.map((x) => (
                  <View key={x.truck.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                    <View style={{ flexShrink: 1 }}>
                      <Text style={{ color: colors.text }}>🚜 {x.truck.code}</Text>
                      {(x.truck.plate || x.truck.serial) ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }}>{[x.truck.plate ? `Placa ${x.truck.plate}` : null, x.truck.serial ? `Serial ${x.truck.serial}` : null].filter(Boolean).join(' · ')}</Text>
                      ) : null}
                    </View>
                    <Text style={{ color: colors.danger, fontWeight: '700' }}>
                      {x.last ? `${Math.floor(x.hrs)}h sin viaje` : 'sin viajes registrados'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </Plegable>
          ) : null}

          {/* Las obras y quién está en cada una. Va ANTES de la lista de viajes
              porque es lo que hay que tener puesto para que los viajes que se
              registren hoy salgan con su obra. */}
          <ObrasListeros
            obras={obras}
            listeros={listerosDeRol}
            faltaSql={faltaSqlObras}
            canFull={canFull}
            // Con escritura también se mueven listeros — pero no en el teléfono
            // del propio listero, que ni carga esa lista.
            canMover={canWrite && !soyListero}
            onCambioObras={recargarObras}
            onCambioListeros={() => setListerosRecarga((n) => n + 1)}
            extra={
              /* ⛏️ Los frentes viven DENTRO de esta tarjeta (28-sep-2026, a
                 pedido): frente = de dónde recogen; obra = a dónde llevan. */
              <FrentesTrabajo
                frentes={frentes}
                faltaSql={frentesMissing}
                canFull={canFull}
                camiones={camionesFrentes}
                datosDelDia={datosDelDiaFrentes}
                jornadaHoy={caracasBusinessToday()}
                uid={uid}
                userName={fullName || listeroName || null}
                refreshKey={frentesRecarga}
                onCambio={() => setFrentesRecarga((n) => n + 1)}
              />
            }
          />

          {/* Qué sale en el ticket. Va acá, pegado a las obras, porque las dos
              cosas se configuran una vez y se dejan quietas: la obra de cada
              listero y el formato del papel. */}
          {canFull ? <TiqueConfigCard uid={uid} onGuardado={(c) => { setConfigTique(c); setVersionTique((v) => v + 1); }} /> : null}
          {canFull ? (
            <ViajesMaterialesBox
              materiales={materiales}
              faltaSql={materialesMissing}
              canFull={canFull}
              onCambio={() => setMaterialesRecarga((v) => v + 1)}
            />
          ) : null}

          {/* Lo que hay que pagarle a cada empresa por los viajes de sus camiones
              (15-sep-2026). Vive acá y solo acá: no toca jornadas ni Control de Pagos. */}
          <PagoViajesResumen
            canEdit={canFull}
            usuarioId={uid || null}
            m3PorViaje={m3PorViajePago}
            responsablesSel={responsablesSelArray}
            nombresResponsables={nombresResponsables}
            onToggleResponsable={toggleResponsableCompartido}
            onLimpiarResponsables={limpiarResponsablesCompartido}
          />

          {/* ⚖️ Pago POR PESO (03-oct-2026, a pedido: «un reporte aparte del de
              viajes; de normal se paga por el peso que cargue el camión»). Apartado
              hermano con tablas y papel propios; respeta el «no facturó» de arriba. */}
          <PagoPesoResumen
            canEdit={canFull}
            usuarioId={uid || null}
            responsablesSel={responsablesSelArray}
            nombresResponsables={nombresResponsables}
            onToggleResponsable={toggleResponsableCompartido}
            onLimpiarResponsables={limpiarResponsablesCompartido}
          />

          {/* 📊 INFORME OPERATIVO (09-oct-2026, a pedido, con un consolidado de
              otra empresa de muestra): flota, viajes y toneladas por día, con
              gráfico — SIN montos. No toca pagos: es papel de lectura. */}
          <InformeOperativoCard
            canVer={canVerPanel}
            responsablesSel={responsablesSelArray}
            nombresResponsables={nombresResponsables}
            onToggleResponsable={toggleResponsableCompartido}
            onLimpiarResponsables={limpiarResponsablesCompartido}
          />

          <ValuacionViajesCard canVer={canVerPanel} />

          <Plegable
            titulo="🚛 Lista completa de viajes"
            resumen={`${filteredRangeRows.length} viaje(s) · ${etiquetaRangoConHoras}`}
            abiertaPorDefecto
          >
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {PRESETS.map((p) => {
                const on = preset === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    onPress={() => setPreset(p.key)}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Qué se está mirando, dicho en una línea. Sin esto, «días
                específicos» sin ningún día marcado se veía igual que «hoy». */}
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
              📅 {etiquetaRangoConHoras}{rangoInvalido || sinDiasMarcados ? '' : ` · ${filteredRangeRows.length} viaje(s) · ${resumenTurno({ dia: resumenViajes.dia, noche: resumenViajes.noche, total: resumenViajes.total })}`}
            </Text>

            {preset === 'rango' ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>DESDE</Text>
                  <DateField value={rangeFrom} onChange={setRangeFrom} maxISO={rangeTo} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>HASTA</Text>
                  <DateField value={rangeTo} onChange={setRangeTo} minISO={rangeFrom} />
                </View>
              </View>
            ) : null}

            {preset === 'dias' ? (
              <View style={{ marginTop: spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {Array.from(diasSel).sort().map((d) => (
                    <TouchableOpacity
                      key={d}
                      onPress={() => toggleDia(d)}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '700', fontSize: 12 }}>{dmy(d)} ✕</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => { setDiaBorrador((prev) => prev || todayISO); setDiasPickOpen((o) => !o); }}
                    style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{diasPickOpen ? 'Cerrar calendario' : '+ agregar día'}</Text>
                  </TouchableOpacity>
                </View>
                {diasPickOpen ? (
                  <View style={{ marginTop: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <DateField value={diaBorrador} onChange={(iso) => setDiaBorrador(iso)} />
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        const res = agregarDiaEspecifico(diasSel, diaBorrador);
                        if (res.estado === 'invalido') { toast.error('Elige una fecha válida antes de agregar.'); return; }
                        if (res.estado === 'duplicado') { toast.info('Ese día ya está agregado.'); return; }
                        setDiasSel(res.dias);
                      }}
                      style={{ borderRadius: radius.md, backgroundColor: colors.brand, paddingHorizontal: spacing.md, paddingVertical: 10 }}
                    >
                      <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>✓ Agregar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setDiasPickOpen(false)}
                      style={{ borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: 10 }}
                    >
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Listo</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* ⏱️ FRANJA DE HORAS (28-sep-2026). Recorta los viajes de los días
                elegidos a un rango de horas y minutos. Va aquí, pegado a las
                fechas, porque ES parte del «cuándo»: primero los días, después
                la franja. Vacío = todas las horas (la pantalla de siempre). */}
            <View style={{ marginTop: spacing.sm }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>⏱️ FRANJA DE HORAS (OPCIONAL)</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginTop: 4 }}>
                <TextInput
                  value={horaDesdeTxt}
                  onChangeText={setHoraDesdeTxt}
                  placeholder="Desde · 08:00"
                  placeholderTextColor={colors.muted}
                  keyboardType="numbers-and-punctuation"
                  autoCorrect={false}
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={horaHastaTxt}
                  onChangeText={setHoraHastaTxt}
                  placeholder="Hasta · 10:15"
                  placeholderTextColor={colors.muted}
                  keyboardType="numbers-and-punctuation"
                  autoCorrect={false}
                  style={[styles.input, { flex: 1 }]}
                />
                {horaDesdeTxt || horaHastaTxt ? (
                  <TouchableOpacity onPress={() => { setHoraDesdeTxt(''); setHoraHastaTxt(''); }}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Quitar</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {horaMalEscrita ? (
                <Text style={{ color: colors.danger, fontSize: 11, marginTop: 3 }}>
                  ⚠️ Esa hora no se entiende: usa HH:MM (08:30), la hora sola (8) o los cuatro números (0830). Mientras tanto NO se está filtrando por esa casilla.
                </Text>
              ) : horasActivas ? (
                <Text style={{ color: colors.brandText, fontSize: 11, marginTop: 3 }}>
                  ⏱️ Mostrando solo los viajes {textoRangoHoras(horaDesde, horaHasta)} (extremos incluidos). La lista y el PDF salen recortados igual.
                </Text>
              ) : (
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>
                  Se aplica sobre los días elegidos. Puedes llenar solo una casilla; DESDE mayor que HASTA cruza la medianoche (22:00 a 02:00 = la noche con su madrugada).
                </Text>
              )}
            </View>

            {/* ⛏️ SOLO LOS VIAJES CON FRENTE (28-sep-2026, a pedido). Va acá,
                con los filtros, y NO en «Qué sale en el reporte»: esa caja
                promete que el total no se mueve, y esto SACA viajes. */}
            <TouchableOpacity
              onPress={() => setSoloConFrente((v) => !v)}
              activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }}
            >
              <Text style={{ fontSize: 15 }}>{soloConFrente ? '☑️' : '⬜'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}>
                  ⛏️ No mostrar los viajes SIN frente
                </Text>
                <Text style={{ color: soloConFrente ? colors.warning : colors.muted, fontSize: 10.5 }}>
                  {soloConFrente
                    ? '⚠️ El reporte está FILTRADO: su total no es el de todos los viajes del rango. El PDF lo dice en el encabezado.'
                    : viajesSinFrente > 0
                      ? `Marcándola dejarías fuera ${viajesSinFrente} viaje(s) que no tienen frente.`
                      : 'Todos los viajes del rango tienen frente: marcarla no cambiaría nada.'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* ⭐ BUSCADOR DE FILTROS. Con treinta camiones que se llaman todos
                "CAMION VOLTEO TORONTO", buscar a ojo no es viable: acá se
                escribe la placa (o el listero, o la empresa) y quedan las que
                coinciden. Lo marcado NO se esconde — ver `filtrarOpciones`. */}
            <View style={{ marginTop: spacing.sm }}>
              <TextInput
                value={busqFiltros}
                onChangeText={setBusqFiltros}
                placeholder="🔎 Buscar por N.º de ticket (191 o CDT-000191), placa, frente, formato, listero o empresa…"
                placeholderTextColor={colors.muted}
                style={[styles.input]}
                autoCorrect={false}
              />
              {busqFiltros.trim() ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                  {/* ⚠️ El ticket se busca DENTRO DEL RANGO elegido. Sin decirlo, un ticket
                      de otro mes parece no existir y alguien iría a buscarlo a la base. */}
                  <Text style={{ color: busqTique && filteredRangeRows.length === 0 ? colors.warning : colors.muted, fontSize: 11, flexShrink: 1 }}>
                    {busqTique
                      ? (filteredRangeRows.length > 0
                        ? `🎫 Ticket ${busqFiltros.trim()}: ${filteredRangeRows.length} viaje(s) en este rango.`
                        : `🎫 Ningún viaje con el ticket ${busqFiltros.trim()} en ${etiquetaRango}. Amplía el rango de fechas para buscarlo en otros días.`)
                      : ocultasPorBusqueda > 0
                        ? `${ocultasPorBusqueda} opción(es) ocultas por la búsqueda. Las que tengas marcadas siguen a la vista.`
                        : 'Ninguna opción quedó fuera de la búsqueda.'}
                  </Text>
                  <TouchableOpacity onPress={() => setBusqFiltros('')}>
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Limpiar</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm }}>
              Toca una o varias pastillas de cada fila para sacar solo esas; «Todos» vuelve a traerlas todas. La lista y el PDF salen con lo que esté marcado.
            </Text>

            {/* ⭐ TURNO. Va primero de los cuatro filtros porque es el corte más
                grueso: día o noche parte la jornada en dos mitades, y las otras
                tres preguntas (quién, de qué empresa, cuál camión) casi siempre
                se hacen ya dentro de una de las dos. */}
            {turnoOptions.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  TURNO{filterTurnoSel.size > 0 ? ` (${filterTurnoSel.size})` : ' (los dos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Los dos', filterTurnoSel, setFilterTurnoSel)}
                  {turnoOptions.map((o) => {
                    const on = filterTurnoSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterTurno(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                  {leyendaTurnos()}. El turno sale de la HORA del viaje, que es la misma regla con la que se corta el día.
                </Text>
                {/* Se DICE en vez de corregirlo por lo bajo: son viajes a los que
                    alguien les movió la hora cruzando las 7am o las 7pm, así que
                    lo que quedó guardado en su día ya no concuerda con su hora. */}
                {viajesConTurnoDesacordado > 0 ? (
                  <Text style={{ color: colors.warning, fontSize: 11, marginTop: 2 }}>
                    ⚠️ {viajesConTurnoDesacordado} viaje(s) tienen guardado un turno distinto al de su hora (les corrigieron la hora). Manda la hora.
                  </Text>
                ) : null}
              </View>
            ) : null}

            {listeroOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  LISTERO{filterListeroSel.size > 0 ? ` (${filterListeroSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterListeroSel, setFilterListeroSel)}
                  {listeroOptionsVisibles.map((o) => {
                    const on = filterListeroSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterListero(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>👤 {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* 🧑‍🔧 RESPONSABLE CONGELADO. Mandan los viajes, no la asignación de hoy. */}
            {responsableOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  RESPONSABLE{filterResponsableSel.size > 0 ? ` (${filterResponsableSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterResponsableSel, setFilterResponsableSel)}
                  {responsableOptionsVisibles.map((o) => {
                    const on = filterResponsableSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterResponsable(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🧑‍🔧 {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {companyOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  EMPRESA{filterCompanySel.size > 0 ? ` (${filterCompanySel.size})` : ' (todas)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todas', filterCompanySel, setFilterCompanySel)}
                  {companyOptionsVisibles.map((o) => {
                    const on = filterCompanySel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterCompany(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🏢 {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {truckOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  CAMIÓN{filterTruckSel.size > 0 ? ` (${filterTruckSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterTruckSel, setFilterTruckSel)}
                  {truckOptionsVisibles.map((o) => {
                    const on = filterTruckSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterTruck(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🚜 {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {ubicacionOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  OBRA{filterUbicacionSel.size > 0 ? ` (${filterUbicacionSel.size})` : ' (todas)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todas', filterUbicacionSel, setFilterUbicacionSel)}
                  {ubicacionOptionsVisibles.map((o) => {
                    const on = filterUbicacionSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterUbicacion(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🏗️ {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* ⛏️ FRENTE DE TRABAJO. Permite sacar la lista y el PDF por uno o varios frentes. */}
            {frenteOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  FRENTE{filterFrenteSel.size > 0 ? ` (${filterFrenteSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterFrenteSel, setFilterFrenteSel)}
                  {frenteOptionsVisibles.map((o) => {
                    const on = filterFrenteSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterFrente(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>⛏️ {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* FORMATO DE TICKET. Permite sacar la lista y el PDF por uno o varios formatos. */}
            {formatoOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  FORMATO DE TICKET{filterFormatoSel.size > 0 ? ` (${filterFormatoSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterFormatoSel, setFilterFormatoSel)}
                  {formatoOptionsVisibles.map((o) => {
                    const on = filterFormatoSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterFormato(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🎟️ {etiquetaVisualFormatoTicket(o.label)}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {sentidoOptions.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  SENTIDO{filterSentidoSel.size > 0 ? ` (${filterSentidoSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterSentidoSel, setFilterSentidoSel)}
                  {sentidoOptions.map((o) => {
                    const on = filterSentidoSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterSentido(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {materialOptionsVisibles.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  MATERIAL{filterMaterialSel.size > 0 ? ` (${filterMaterialSel.size})` : ' (todos)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todos', filterMaterialSel, setFilterMaterialSel)}
                  {materialOptionsVisibles.map((o) => {
                    const on = filterMaterialSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterMaterial(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>🪨 {o.label}</Text>
                        <Text style={{ color: on ? colors.brandContrast : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {operacionOptions.length > 0 ? (
              <View style={{ marginTop: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                  OPERACIÓN (MIYAMOTO / TFI){filterOperacionSel.size > 0 ? ` (${filterOperacionSel.size})` : ' (todas)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                  {chipTodos('Todas', filterOperacionSel, setFilterOperacionSel)}
                  {operacionOptions.map((o) => {
                    const on = filterOperacionSel.has(o.id);
                    return (
                      <TouchableOpacity
                        key={o.id}
                        onPress={() => toggleFilterOperacion(o.id, o.label)}
                        style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? '#0284C7' : colors.border, backgroundColor: on ? '#0284C7' : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                      >
                        <Text style={{ color: on ? '#fff' : colors.text, fontWeight: '700', fontSize: 12 }}>🏗️ {o.label}</Text>
                        <Text style={{ color: on ? '#fff' : colors.muted, fontSize: 11 }}>({o.count})</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {(filterListeroSel.size > 0 || filterTruckSel.size > 0 || filterCompanySel.size > 0 || filterTurnoSel.size > 0 || filterUbicacionSel.size > 0 || filterFormatoSel.size > 0 || filterFrenteSel.size > 0 || filterResponsableSel.size > 0 || filterSentidoSel.size > 0 || filterMaterialSel.size > 0 || filterOperacionSel.size > 0 || horaDesdeTxt || horaHastaTxt || soloConFrente) ? (
              <TouchableOpacity onPress={() => { setFilterListeroSel(new Map()); setFilterTruckSel(new Map()); setFilterCompanySel(new Map()); setFilterTurnoSel(new Map()); setFilterFormatoSel(new Map()); setFilterFrenteSel(new Map()); setFilterResponsableSel(new Map()); setFilterSentidoSel(new Map()); setFilterMaterialSel(new Map()); setFilterOperacionSel(new Map()); setFilterUbicacionSel(new Map()); setHoraDesdeTxt(''); setHoraHastaTxt(''); setSoloConFrente(false); }} style={{ marginTop: spacing.xs, alignSelf: 'flex-start' }}>
                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Limpiar filtros</Text>
              </TouchableOpacity>
            ) : null}

            {/* Modo del reporte: viaje por viaje, o globalizado por camión. */}
            <View style={{ marginTop: spacing.sm }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>VISTA Y REPORTE</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                {([['detallado', '📋 Detallado (viaje por viaje)'], ['resumen', '📊 Resumido (viajes por camión)'], ['camiones', '🚚 Solo camiones (sin cantidades)']] as const).map(([key, label]) => {
                  const on = reporteModo === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => setReporteModo(key)}
                      style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                    >
                      <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Eje del resumen. Solo tiene sentido en modo resumido: el
                  detallado ya trae una columna "Listero" en cada línea. */}
              {reporteModo !== 'detallado' ? (
                <View style={{ marginTop: spacing.sm }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>AGRUPAR POR</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                    {([['empresa', '🏢 Empresa'], ['listero', '👤 Listero'], ['ubicacion', '🏗️ Obra'], ['frente', '⛏️ Frente'], ['formato', '🎟️ Formato'], ['responsable', '🧑‍🔧 Responsable']] as const).map(([key, label]) => {
                      const on = resumenEje === key;
                      return (
                        <TouchableOpacity
                          key={key}
                          onPress={() => setResumenEje(key)}
                          style={{ flexGrow: 1, alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 6 }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                    No saca ni agrega ningún viaje: solo cambia si el reporte viene partido por empresa o por quien registró. El total general es el mismo en los dos.
                  </Text>
                </View>
              ) : (
                // ⭐ El detallado también se parte (19-sep-2026). «Sin agrupar» es la lista
                //    de siempre: una sola tabla, viaje por viaje.
                <View style={{ marginTop: spacing.sm }}>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>AGRUPAR POR</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                    {([['ninguno', '📄 Sin agrupar'], ['empresa', '🏢 Empresa'], ['listero', '👤 Listero'], ['ubicacion', '🏗️ Obra'], ['frente', '⛏️ Frente'], ['formato', '🎟️ Formato'], ['responsable', '🧑‍🔧 Responsable']] as const).map(([key, label]) => {
                      const on = detalleEje === key;
                      return (
                        <TouchableOpacity
                          key={key}
                          onPress={() => setDetalleEje(key)}
                          style={{ flexGrow: 1, alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.brand : colors.border, backgroundColor: on ? colors.brand : colors.surface, paddingHorizontal: spacing.sm, paddingVertical: 6 }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                    No saca ni agrega ningún viaje: la lista y el PDF salen partidos por empresa, por listero o por obra, cada grupo con su total. El total general es el mismo.
                  </Text>
                </View>
              )}
            </View>

            <View style={{ marginTop: spacing.sm }}>
              {/* ⚠️ EL ORDEN DE ESTAS RAMAS IMPORTA. «Rango al revés» y «ningún día
                  marcado» van PRIMERO porque en esos dos casos no se consulta
                  nada: si el spinner fuera antes, el aviso que explica qué
                  corregir quedaría tapado por un «cargando…» que no termina. */}
              {rangoInvalido || sinDiasMarcados ? (
                <Text style={{ color: rangoInvalido ? colors.danger : colors.muted, fontWeight: '700' }}>
                  {rangoInvalido
                    ? `⚠️ El rango está al revés: DESDE (${dmy(rangeBounds.desde)}) es posterior a HASTA (${dmy(rangeBounds.hasta)}). No se consultó nada — corrige las fechas.`
                    : 'No hay ningún día marcado. Toca «+ agregar día» y elige al menos uno.'}
                </Text>
              ) : rangeLoading || rangeDesactualizado ? (
                // `rangeDesactualizado`: lo cargado es de OTRO rango. Mostrarlo
                // bajo la etiqueta del rango nuevo era una mentira exportable.
                <Loading />
              ) : rangeMissing ? (
                <Text style={{ color: colors.muted }}>Aún no se configuró esta función en la base de datos.</Text>
              ) : filteredRangeRows.length === 0 ? (
                // Una lista vacía tiene varias causas MUY distintas y hasta ahora
                // todas decían lo mismo. Cada una se nombra con lo que hay que
                // hacer para arreglarla; si no, se lee como «ese día no se trabajó».
                <Text style={{ color: rangeError ? colors.danger : colors.muted, fontWeight: rangeError || filtrosSobrantes.length > 0 ? '700' : '400' }}>
                  {rangeError
                    ? `⚠️ No se pudieron cargar los viajes (${motivoLegible(rangeError)}). NO exportes el reporte hasta resolverlo: saldría incompleto.`
                    : filtrosSobrantes.length > 0
                      ? `Sin viajes: hay filtros marcados que no aparecen en este rango (${filtrosSobrantes.map((f) => ICONO_EJE[f.eje] + f.label).join(', ')}). Toca «✕ Limpiar filtros» o desmárcalos.`
                      : soloConFrente && dateScopedRowsConSinFrente.length > 0
                        ? 'Sin viajes: la casilla «⛏️ No mostrar los viajes SIN frente» dejó fuera todos los del rango. Desmárcala, o asígnales frente en ⚙️ Obras y ubicaciones.'
                      : horasActivas
                        // La franja horaria también puede ser la que vacía la lista —
                        // y como es un campo y no una pastilla, se olvida fácil.
                        ? `Sin viajes ${textoRangoHoras(horaDesde, horaHasta)} en este rango. Amplía la ⏱️ franja de horas o tócale «✕ Quitar».`
                        : (seleccion.listero?.size ?? 0) + (seleccion.empresa?.size ?? 0) + (seleccion.camion?.size ?? 0) + (seleccion.turno?.size ?? 0) + (seleccion.ubicacion?.size ?? 0) + (seleccion.formato?.size ?? 0) + (seleccion.frente?.size ?? 0) + filterResponsableSel.size > 0
                          ? 'Sin viajes con esa combinación de filtros. Cada uno por separado sí tiene viajes en este rango, pero juntos no.'
                          : 'Sin viajes en el rango seleccionado.'}
                </Text>
              ) : soloCamiones ? (
                // Lo mismo que el PDF: qué camiones salieron, sin ninguna cantidad.
                <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15, marginBottom: spacing.xs }}>
                    🚚 {camionesSalieron.totalCamiones} camión(es) salieron
                  </Text>
                  {camionesSalieron.grupos.map((g) => (
                    <View key={g.key} style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }} numberOfLines={2}>
                        {porUbicacion ? '🏗️' : porListero ? '👤' : porFrente ? '⛏️' : porFormato ? '🎟️' : '🏢'} {g.name} · {g.camiones.length} camión(es)
                      </Text>
                      {g.camiones.map((c, i) => (
                        <Text key={`${g.key}-${c.key}`} style={{ color: colors.muted, fontSize: 12, paddingVertical: 3, paddingLeft: spacing.sm }} numberOfLines={1}>
                          {i + 1}. 🚜 {c.code} · {c.placa}
                        </Text>
                      ))}
                    </View>
                  ))}
                </ScrollView>
              ) : reporteModo === 'resumen' ? (
                // Lo mismo que va a salir en el PDF, en pantalla: total general,
                // total por empresa y el desglose de sus camiones.
                <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
                  {/* La vista previa enseña LO MISMO que el PDF: si se apaga el
                      conteo de viajes, tampoco sale acá — si no, quien lo apaga
                      lo ve igual en pantalla y concluye que no funcionó. */}
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 15, marginBottom: spacing.xs }}>
                    TOTAL: {cub.op.viajes ? `${resumenViajes.total} viaje(s) · ` : ''}{resumenViajes.totalCamiones} camión(es)
                    {cub.op.m3 ? ` · ${m3Texto(sumaVolumen(volumenPorCamion), 1)} m³` : ''}
                  </Text>
                  {/* El desglose siempre suma el total: `turnoDeViaje` le da turno
                      a TODAS las filas (nunca devuelve null), así que acá no hay
                      caso «sin turno» que contemplar. La librería sí lo admite,
                      para quien la llame con datos de otra procedencia. */}
                  {cub.op.viajes ? (
                    <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.xs }}>
                      {resumenTurno({ dia: resumenViajes.dia, noche: resumenViajes.noche, total: resumenViajes.total })}
                    </Text>
                  ) : null}
                  {resumenViajes.empresas.map((e) => (
                    <View key={e.key} style={{ marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={2}>{porUbicacion ? '🏗️' : porListero ? '👤' : porFrente ? '⛏️' : porFormato ? '🎟️' : '🏢'} {e.name}</Text>
                        <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13 }}>
                          {cub.op.viajes ? `${e.total} viaje(s)` : `${e.camiones.length} camión(es)`}
                          {cub.op.m3 ? ` · ${m3Texto(redondear(e.camiones.reduce((a, c) => a + (volumenPorCamion.get(c.key)?.porViaje ?? 0) * c.viajes, 0)), 1)} m³` : ''}
                        </Text>
                      </View>
                      {cub.op.viajes ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }}>{resumenTurno({ dia: e.dia, noche: e.noche, total: e.total })}</Text>
                      ) : null}
                      {e.camiones.map((c, i) => (
                        <View key={`${e.key}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3, paddingLeft: spacing.sm }}>
                          <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }} numberOfLines={1}>🚜 {c.code} · {c.placa}</Text>
                          {cub.op.viajes ? (
                            <Text style={{ color: colors.muted, fontSize: 11, marginRight: spacing.xs }}>{resumenTurno({ dia: c.dia, noche: c.noche, total: c.viajes })}</Text>
                          ) : null}
                          {/* La vista previa enseña lo MISMO que va a salir impreso:
                              el m³ de la línea es por-viaje × sus viajes, igual que
                              en el PDF, para que no haya dos cuentas distintas. */}
                          {cub.op.m3 ? (
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12, marginRight: spacing.xs }}>
                              {m3Texto(redondear((volumenPorCamion.get(c.key)?.porViaje ?? 0) * c.viajes), 1)} m³
                            </Text>
                          ) : null}
                          {cub.op.viajes ? <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{c.viajes}</Text> : null}
                        </View>
                      ))}
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <View>
                  {/* ⭐ LA TICKETERA COMPLETA, DE UNA. El cliente pidió las dos
                      formas: uno por uno desde la ticketera en el momento, o un
                      mandado entero en hojas para repartir después. Este es el
                      segundo, y sale de la lista TAL COMO ESTÁ FILTRADA: si
                      filtró por CDT y por día, eso es lo que se imprime, sin
                      inventar un selector nuevo que después no coincida con lo
                      que se ve en pantalla. */}
                  {tiquesDeLaLista.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => imprimirTiques(tiquesDeLaLista, 'lote')}
                      disabled={imprimiendo}
                      style={{
                        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
                        borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand,
                        paddingVertical: spacing.sm, marginBottom: spacing.sm, opacity: imprimiendo ? 0.5 : 1,
                      }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
                        {imprimiendo ? 'Preparando…' : `🖨️ Imprimir los ${tiquesDeLaLista.length} tickets de esta lista`}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {/* Que se sepa POR QUÉ quedan viajes fuera. Sin esto, «41 viajes»
                      arriba y «38 tickets» en el botón parece un error del sistema. */}
                  {filteredRangeRows.length > tiquesDeLaLista.length ? (
                    <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
                      {filteredRangeRows.length - tiquesDeLaLista.length} viaje(s) de esta lista no tienen número de
                      ticket: son anteriores a la ticketera o todavía no subieron.
                    </Text>
                  ) : null}
                  <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
                    {gruposDetalle
                      ? gruposDetalle.map((g) => (
                        <View key={g.key}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4, marginTop: spacing.xs, marginBottom: 2 }}>
                            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, flex: 1 }} numberOfLines={1}>
                              {detalleEje === 'ubicacion' ? '🏗️' : detalleEje === 'listero' ? '👤' : detalleEje === 'frente' ? '⛏️' : detalleEje === 'formato' ? '🎟️' : '🏢'} {g.name}
                            </Text>
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>{g.filas.length} viaje(s)</Text>
                          </View>
                          {g.filas.map((row) => renderRow(row, { canEdit: canFull, canDelete: canFull, showListero: true }))}
                        </View>
                      ))
                      : filteredRangeRows.map((row) => renderRow(row, { canEdit: canFull, canDelete: canFull, showListero: true }))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Los interruptores van PEGADOS al botón de exportar, no en la otra
                sub-pestaña: configurar en un sitio y exportar en otro es como se
                quedan encendidos los filtros que nadie quería. */}
            <OpcionesReporteBox
              op={cub.op}
              setOp={cub.setOp}
              modoResumen={reporteModo !== 'detallado'}
              soloCamiones={soloCamiones}
              aviso={avisoReporte}
              logos={logosRep}
              setLogo={(k, v) => setLogosRep((p) => ({ ...p, [k]: v }))}
              pesoUnidad={pesoUnidadRep}
              setPesoUnidad={setPesoUnidadRep}
              resumenEjec={resumenRep}
              setResumenEjec={(k, v) => setResumenRep((p) => ({ ...p, [k]: v }))}
            />
            {cub.op.m3 && diasDesactualizados > 0 ? (
              <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 11, marginTop: spacing.xs }}>
                ⚠️ {diasDesactualizados} día(s) con m³ guardados tienen HOY otra cantidad de viajes que cuando se
                guardaron. Sale el volumen guardado, no el recalculado. Para actualizarlo, vuelve a guardar el rango
                desde 📐 Cubicaje.
              </Text>
            ) : null}

            <TouchableOpacity onPress={compartirReporte} disabled={shareBusy || !!avisoReporte} style={[styles.registerBtn, { marginTop: spacing.md, opacity: shareBusy || avisoReporte ? 0.6 : 1 }]}>
              <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 14 }}>
                {shareBusy ? 'Generando…' : '📤 Compartir / exportar reporte'}
              </Text>
            </TouchableOpacity>
          </Plegable>

          {canFull ? (
            <Plegable
              titulo="🚜 Máquinas que salen en Viajes"
              resumen={faltaSqlLista ? 'Falta crear la tabla en la base' : `${allTrucks.length} le salen al listero · ${Object.keys(responsablesCamiones).length} con responsable`}
            >
              <ListaCamionesViajes
                catalogo={catalogoTrucks}
                ajustes={ajustesLista}
                faltaSql={faltaSqlLista}
                onChanged={loadTrucks}
                responsablesPorCamion={faltaSqlResponsables ? undefined : responsablesCamiones}
                responsableVigenteClave={responsableVigenteClavePorCamion}
                responsablesSel={responsablesVigentesSelArray}
              />
            </Plegable>
          ) : null}

          {canFull ? (
          <Plegable titulo="⚙️ Configuración" resumen={MOSTRAR_SIN_VIAJE_RECIENTE ? `Avisar a las ${alertaHoras}h sin viaje` : 'Meta de viajes diarios por camión'}>
            {/* El umbral solo sirve para el apartado oculto: se esconde con él. */}
            {MOSTRAR_SIN_VIAJE_RECIENTE ? (
            <>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>UMBRAL DE ALERTA (HORAS SIN VIAJE)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <TextInput
                value={alertaHorasInput}
                onChangeText={setAlertaHorasInput}
                keyboardType="numeric"
                style={[styles.input, { flex: 1 }]}
              />
              <TouchableOpacity onPress={saveAlertaHoras} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primary }}>
                <Text style={{ color: colors.primaryContrast, fontWeight: '700' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
            </>
            ) : null}

            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: MOSTRAR_SIN_VIAJE_RECIENTE ? spacing.md : 0, marginBottom: spacing.xs }}>META DE VIAJES DIARIOS POR CAMIÓN</Text>
            {camionesEnObra.length === 0 ? (
              <Text style={{ color: colors.muted }}>Sin camiones.</Text>
            ) : camionesEnObra.every((t) => !pasaRespVigente(t.id)) ? (
              <Text style={{ color: colors.muted }}>Ningún camión le trabaja a los responsables elegidos.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {camionesEnObra.filter((t) => pasaRespVigente(t.id)).map((t) => (
                  <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text }}>🚜 {t.code}</Text>
                      {(t.plate || t.serial) ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }}>{[t.plate ? `Placa ${t.plate}` : null, t.serial ? `Serial ${t.serial}` : null].filter(Boolean).join(' · ')}</Text>
                      ) : null}
                    </View>
                    <TextInput
                      value={metaEdits[t.id] ?? (metasByTruck[t.id] != null ? String(metasByTruck[t.id]) : '')}
                      onChangeText={(v) => setMetaEdits((prev) => ({ ...prev, [t.id]: v }))}
                      onBlur={() => { if (metaEdits[t.id] !== undefined) saveMeta(t.id); }}
                      keyboardType="numeric"
                      placeholder="—"
                      placeholderTextColor={colors.muted}
                      style={[styles.input, { width: 70, paddingVertical: 6, textAlign: 'center' }]}
                    />
                    <TouchableOpacity onPress={() => saveMeta(t.id)}>
                      <Text style={{ fontSize: 16 }}>💾</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* 👤 CHOFERES POR CAMIÓN (19-oct-2026, a pedido: «que yo pueda
                modificar o colocar los choferes»). Escribe en machine_operators
                (la misma asignación del Coordinador de Operadores), que es de
                donde cada viaje congela su chofer al registrarse. */}
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.xs }}>👤 CHOFERES POR CAMIÓN</Text>
            <ChoferesCamionesBox camiones={camionesEnObra} uid={uid || null} />
            <View style={{ height: spacing.md }} />
            <ResponsablesCamionesBox
              camiones={camionesEnObra}
              uid={uid || null}
              onChanged={loadTrucks}
              resumenInicial={faltaSqlResponsables ? undefined : {
                responsables: catalogoResponsables.filter((r) => r.active).length,
                asignados: Object.keys(responsablesCamiones).length,
              }}
            />

            {/* 🧑‍🔧 Filtro de los reportes por CAMIÓN: aquí manda el responsable
                VIGENTE. La lista de viajes y los PDFs por viaje usan el congelado. */}
            {!faltaSqlResponsables ? (
              <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>
                  🧑‍🔧 FILTRAR REPORTES POR CAMIÓN (RESPONSABLE VIGENTE)
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => setFilterRespVigenteSel(new Map())}
                    style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: responsablesVigentesSelArray.length === 0 ? colors.primary : colors.border }}
                  >
                    <Text style={{ color: responsablesVigentesSelArray.length === 0 ? colors.primary : colors.text, fontWeight: '700', fontSize: 11 }}>✅ Todos</Text>
                  </TouchableOpacity>
                  {Object.entries(nombresResponsables)
                    .sort((a, b) => Number(a[0] === SIN_RESPONSABLE) - Number(b[0] === SIN_RESPONSABLE) || a[1].localeCompare(b[1], 'es'))
                    .map(([clave, nombre]) => {
                      const on = filterRespVigenteSel.has(clave);
                      return (
                        <TouchableOpacity
                          key={'rv' + clave}
                          onPress={() => toggleRespVigente(clave)}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border }}
                        >
                          <Text style={{ color: on ? colors.primary : colors.text, fontWeight: '700', fontSize: 11 }}>
                            🧑‍🔧 {nombre} ({camionesEnObra.filter((t) => (responsableVigenteClavePorCamion[t.id] ?? SIN_RESPONSABLE) === clave).length})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>
                  Aplica a la lista de máquinas, las metas y el reporte de taras. Vacío = todos.
                </Text>
              </View>
            ) : null}

            {/* 🚦 Permiso por listero para cambiar el estado del camión (19-oct-2026). */}
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.xs }}>🚦 ESTADO DEL CAMIÓN DESDE EL TELÉFONO</Text>
            <EstadoCamionPermisosBox listeros={listerosDeRol} uid={uid || null} nombre={fullName || listeroName || null} />

            {/* ⚖️ LA TARA OFICIAL POR CAMIÓN (26-sep-2026). La carga quien tiene
                full, de una vez, con lo que pesaron en la romana. El listero
                solo la ve restándose en su registro. */}
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.md, marginBottom: spacing.xs }}>⚖️ TARA DE ROMANA POR CAMIÓN</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.xs }}>
              Es el peso del camión vacío. Al registrar, el sistema la resta del bruto y arroja el peso a pagar. Cambiarla NO toca los viajes ya registrados: cada viaje se llevó su tara congelada.
            </Text>
            {/* La unidad en que se TECLEA (27-sep-2026, a pedido). Se guarda
                siempre en Kg; esto solo cambia cómo se escribe y cómo se ve
                el campo. Mismas pastillas que el peso bruto del registro. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
              {!ocultarTaraEnPantalla ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%' }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Escribo la tara en:</Text>
                  {UNIDADES_PESO.map((u) => (
                    <TouchableOpacity
                      key={`tu-${u.k}`}
                      // Cambiar la unidad bota lo tecleado sin guardar: un «32540»
                      // escrito pensando en Kg no puede guardarse como toneladas.
                      onPress={() => { setTaraUnidad(u.k); setTaraEdits({}); }}
                      style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: taraUnidad === u.k ? colors.primary : colors.border, backgroundColor: taraUnidad === u.k ? colors.primary : 'transparent' }}
                    >
                      <Text style={{ color: taraUnidad === u.k ? colors.primaryContrast : colors.muted, fontWeight: '700', fontSize: 11 }}>{u.label}</Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={{ color: colors.muted, fontSize: 10.5 }}>· se guarda en Kg</Text>
                </View>
              ) : (
                <Text style={{ color: colors.muted, fontSize: 11 }}>⚖️ Columna de tara oculta en pantalla</Text>
              )}

              {/* Botón para ocultar / mostrar la columna de tara en pantalla */}
              <TouchableOpacity
                onPress={() => setOcultarTaraEnPantalla((v) => !v)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: ocultarTaraEnPantalla ? colors.brand : colors.border,
                  backgroundColor: ocultarTaraEnPantalla ? colors.brand : colors.surface,
                }}
              >
                <Text style={{ color: ocultarTaraEnPantalla ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11 }}>
                  {ocultarTaraEnPantalla ? '👁️ Mostrar columna de tara' : '🙈 Ocultar columna de tara'}
                </Text>
              </TouchableOpacity>
            </View>
            {tarasMissing ? (
              <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>
                ⚠️ Falta correr el SQL del peso de romana en la base de datos. Avisa al administrador.
              </Text>
            ) : camionesEnObra.length === 0 ? (
              <Text style={{ color: colors.muted }}>Sin camiones.</Text>
            ) : (
              <>
              {/* 📄 Reporte de taras (06-oct-2026, pedido del cliente): cuántos
                  camiones ya tienen tara, con opción de sacarlo sin empresas. */}
              <ReporteTarasBox
                camiones={camionesEnObraConCombustible}
                taras={tarasConCombustible}
                fechaCombustible={taraCombFecha}
                responsablesSel={responsablesVigentesSelArray}
                nombresResponsables={nombresResponsables}
                responsableVigenteClave={responsableVigenteClavePorCamion}
              />
              {/* ⛽ Selector de fecha para colocar la cantidad de combustible del día en cada maquinaria */}
              <View style={{
                flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs,
                padding: spacing.xs, marginBottom: spacing.xs, borderRadius: radius.md,
                borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
              }}>
                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>⛽ Combustible del día:</Text>
                <TouchableOpacity
                  onPress={() => cambiarDiaCombustibleTara(-1)}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11 }}>◀</Text>
                </TouchableOpacity>
                <TextInput
                  value={taraCombFecha}
                  onChangeText={(v) => { setTaraCombFecha(v.trim()); setTaraCombEdits({}); }}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, { width: 110, paddingVertical: 4, textAlign: 'center', fontSize: 12, fontWeight: '700' }]}
                />
                <TouchableOpacity
                  onPress={() => cambiarDiaCombustibleTara(1)}
                  style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11 }}>▶</Text>
                </TouchableOpacity>
                {taraCombFecha !== caracasBusinessToday() ? (
                  <TouchableOpacity
                    onPress={() => { setTaraCombFecha(caracasBusinessToday()); setTaraCombEdits({}); }}
                    style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.primary }}
                  >
                    <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 10.5 }}>Hoy</Text>
                  </TouchableOpacity>
                ) : null}
                <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>
                  {resumenCombDia.equipos > 0
                    ? `${dmy(taraCombFecha)} · ${resumenCombDia.equipos} equipo(s) · ${resumenCombDia.totalLitros} L en total`
                    : `${dmy(taraCombFecha)} · escribe los litros (L) al lado de la tara de cada maquinaria`}
                </Text>
              </View>
              {/* 🔎 Buscar el camión al que se le va a cargar la tara: por
                  código, placa, serial, marca, modelo o empresa. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
                <TextInput
                  value={taraQuery}
                  onChangeText={setTaraQuery}
                  placeholder="🔎 Buscar por placa, código, serial, empresa…"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, { flex: 1, paddingVertical: 6 }]}
                />
                {taraQuery.trim() ? (
                  <TouchableOpacity onPress={() => setTaraQuery('')} accessibilityLabel="Limpiar la búsqueda de taras">
                    <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '900' }}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {(taraQuery.trim() || responsablesVigentesSelArray.length > 0) ? (
                <Text style={{ color: colors.muted, fontSize: 10.5, marginBottom: 2 }}>
                  {tarasFiltradas.length === 0
                    ? 'Ningún camión coincide con ese filtro.'
                    : `${tarasFiltradas.length} de ${tarasPorResponsable.length} camión(es)${responsablesVigentesSelArray.length > 0 ? ' del responsable seleccionado' : ''}.`}
                </Text>
              ) : null}
              <ScrollView style={{ maxHeight: 360 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {tarasFiltradas.map((t) => {
                  const tara = taras.get(t.id);
                  const exento = tara?.exentoRomana === true;
                  const combGuardado = taraCombDia[t.id];
                  return (
                    <View key={`tara-${t.id}`} style={{ paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                        <View style={{ flex: 1, minWidth: 180 }}>
                          <Text style={{ color: colors.text }}>🚜 {t.code}</Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            {[t.plate ? `Placa ${t.plate}` : null, t.serial ? `Serial ${t.serial}` : null].filter(Boolean).join(' · ') || 'Sin placa ni serial'}
                            {tara?.pesoTaraKg != null && tara.updatedByNombre ? ` · la cargó ${tara.updatedByNombre}` : ''}
                            {combGuardado?.litros != null ? ` · ⛽ ${combGuardado.litros} L (${dmy(taraCombFecha)})` : ''}
                            {exento ? ` · 🚫 no pasa por romana${tara?.exentoPorNombre ? ` (${tara.exentoPorNombre})` : ''}` : ''}
                          </Text>
                        </View>
                        {/* ⚖️ Tara (ocultable) */}
                        {!ocultarTaraEnPantalla ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <View style={{ alignItems: 'center' }}>
                              <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '700', marginBottom: 1 }}>
                                ⚖️ Tara ({taraUnidad === 'kg' ? 'Kg' : 'Ton'})
                              </Text>
                              <TextInput
                                value={taraEdits[t.id] ?? (tara?.pesoTaraKg != null ? taraMostrada(tara.pesoTaraKg) : '')}
                                onChangeText={(v) => setTaraEdits((prev) => ({ ...prev, [t.id]: v }))}
                                onBlur={() => { if (taraEdits[t.id] !== undefined) saveTara(t.id); }}
                                keyboardType="numeric"
                                placeholder={taraUnidad === 'kg' ? 'Kg' : 'Ton'}
                                placeholderTextColor={colors.muted}
                                style={[styles.input, { width: 86, paddingVertical: 5, textAlign: 'center' }]}
                              />
                            </View>
                            <TouchableOpacity onPress={() => saveTara(t.id)} style={{ marginTop: 12 }}>
                              <Text style={{ fontSize: 15 }}>💾</Text>
                            </TouchableOpacity>
                            {tara?.pesoTaraKg != null ? (
                              <TouchableOpacity onPress={() => borrarTara(t.id, t.code)} accessibilityLabel={`Quitar la tara de ${t.code}`} style={{ marginTop: 12 }}>
                                <Text style={{ fontSize: 13, color: colors.danger, fontWeight: '900' }}>✕</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        ) : null}
                        {/* ⛽ Combustible del día */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '700', marginBottom: 1 }}>
                              ⛽ Combustible (L)
                            </Text>
                            <TextInput
                              value={taraCombEdits[t.id] ?? (combGuardado?.litros != null ? String(combGuardado.litros).replace('.', ',') : '')}
                              onChangeText={(v) => setTaraCombEdits((prev) => ({ ...prev, [t.id]: v }))}
                              onBlur={() => { if (taraCombEdits[t.id] !== undefined) saveCombustibleTara(t.id); }}
                              keyboardType="numeric"
                              placeholder="Litros (L)"
                              placeholderTextColor={colors.muted}
                              style={[styles.input, { width: 86, paddingVertical: 5, textAlign: 'center' }]}
                            />
                          </View>
                          <TouchableOpacity onPress={() => saveCombustibleTara(t.id)} style={{ marginTop: 12 }}>
                            <Text style={{ fontSize: 15 }}>💾</Text>
                          </TouchableOpacity>
                          {combGuardado?.litros != null ? (
                            <TouchableOpacity onPress={() => borrarCombustibleTara(t.id, t.code)} accessibilityLabel={`Quitar el combustible de ${t.code}`} style={{ marginTop: 12 }}>
                              <Text style={{ fontSize: 13, color: colors.danger, fontWeight: '900' }}>✕</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                      {/* 🚫 El interruptor de la romana, debajo de cada camión:
                          quién no pasa se decide acá, no en el teléfono. */}
                      <TouchableOpacity onPress={() => toggleExentoRomana(t.id, t.code)} style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                        <Text style={{ color: exento ? colors.danger : colors.muted, fontSize: 11, fontWeight: '700' }}>
                          {exento ? '🚫 No pasa por romana · tocar para que vuelva a pasar' : '⚖️ Pasa por romana · tocar si NO debe pasar'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
              </>
            )}
          </Plegable>
          ) : null}

          {/* 🧾 TIPOS DE VIAJE (26-sep-2026): el catálogo abierto de tarifas con
              nombre — «Oeste → Este» y las que inventen después. Crear un tipo
              nuevo es este formulario, sin tocar código. */}
          {canFull ? (
          <Plegable
            titulo="🧾 Tipos de viaje (tarifas con nombre)"
            resumen={tiposMissing ? 'Falta correr el SQL en la base' : `${tiposActivos.length} activo(s)${tipos.some((t) => t.activo && t.tarifaUsd == null) ? ' · hay tipos SIN tarifa' : ''}`}
          >
            <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: spacing.sm }}>
              El listero marca el tipo al registrar (una pastilla; «Normal» viene marcado). El tipo y su tarifa se CONGELAN en el viaje: cambiar el precio mañana no toca lo ya registrado. Un viaje sin tipo se paga como siempre, con la tarifa de su zona.
            </Text>
            {tiposMissing ? (
              <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>⚠️ Falta correr el SQL de los tipos de viaje. Avisa al administrador.</Text>
            ) : (
              <>
                {tipos.length === 0 ? <Text style={{ color: colors.muted }}>Todavía no hay tipos creados.</Text> : null}
                {tipos.map((t) => (
                  <View key={t.id} style={{ paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border, opacity: t.activo ? 1 : 0.55 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
                      <View style={{ flex: 1, minWidth: 150 }}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>🧾 {t.nombre}</Text>
                        <Text style={{ color: t.activo && t.tarifaUsd == null ? '#92400E' : colors.muted, fontSize: 11 }}>
                          {t.tarifaUsd != null ? `$${t.tarifaUsd} ${unidadTexto(t.unidad)}` : '⚠️ sin tarifa: sus viajes salen «tipo sin tarifa» en el pago'}
                          {t.updatedByNombre ? ` · ${t.updatedByNombre}` : ''}
                        </Text>
                        {/* ⚠️ Por tonelada el peso deja de ser opcional: sin él
                            no hay por qué multiplicar y el viaje no se paga. */}
                        {t.unidad === 'ton' ? (
                          <Text style={{ color: colors.muted, fontSize: 10.5 }}>
                            ⚖️ Se multiplica por las toneladas del peso a pagar. Sus viajes SIN peso salen «tarifa por tonelada sin peso».
                          </Text>
                        ) : null}
                      </View>
                      <TextInput
                        value={tipoTarifaEdits[t.id] ?? (t.tarifaUsd != null ? String(t.tarifaUsd) : '')}
                        onChangeText={(v) => setTipoTarifaEdits((prev) => ({ ...prev, [t.id]: v }))}
                        onBlur={() => { if (tipoTarifaEdits[t.id] !== undefined) guardarTarifaTipo(t); }}
                        keyboardType="numeric"
                        placeholder="$—"
                        placeholderTextColor={colors.muted}
                        style={[styles.input, { width: 80, paddingVertical: 6, textAlign: 'center' }]}
                      />
                      <TouchableOpacity onPress={() => guardarTarifaTipo(t)}>
                        <Text style={{ fontSize: 16 }}>💾</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => cambiarUnidadTipo(t)}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: t.unidad === 'ton' ? colors.primary : colors.muted }}>
                          {t.unidad === 'ton' ? '⚖️ /Ton' : '🚚 /viaje'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => toggleActivoTipo(t)}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: t.activo ? colors.danger : colors.success }}>{t.activo ? 'Apagar' : 'Prender'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginTop: spacing.sm, marginBottom: 2 }}>➕ CREAR UN TIPO NUEVO</Text>
                <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                  <TextInput
                    value={nuevoTipoNombre}
                    onChangeText={setNuevoTipoNombre}
                    placeholder="Nombre (ej. Oeste → Este, doble carga…)"
                    placeholderTextColor={colors.muted}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={nuevoTipoTarifa}
                    onChangeText={setNuevoTipoTarifa}
                    keyboardType="numeric"
                    placeholder="$ tarifa"
                    placeholderTextColor={colors.muted}
                    style={[styles.input, { width: 80, textAlign: 'center' }]}
                  />
                  <TouchableOpacity onPress={crearTipo} disabled={tipoOcupado} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primary, opacity: tipoOcupado ? 0.6 : 1 }}>
                    <Text style={{ color: colors.primaryContrast, fontWeight: '700' }}>{tipoOcupado ? '…' : 'Crear'}</Text>
                  </TouchableOpacity>
                </View>
                {/* ⚖️ POR VIAJE O POR TONELADA (07-oct-2026, a pedido). */}
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
                  {([
                    { k: 'viaje' as UnidadTarifaViaje, label: '🚚 Precio por viaje' },
                    { k: 'ton' as UnidadTarifaViaje, label: '⚖️ Precio por tonelada' },
                  ]).map((o) => {
                    const marcado = nuevoTipoUnidad === o.k;
                    return (
                      <TouchableOpacity
                        key={o.k}
                        onPress={() => setNuevoTipoUnidad(o.k)}
                        style={{ paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: marcado ? colors.primary : colors.border, backgroundColor: marcado ? colors.primary : colors.surface }}
                      >
                        <Text style={{ color: marcado ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{o.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 2 }}>
                  La tarifa se puede dejar vacía y ponerla después. Apagar un tipo lo esconde del listero sin tocar los viajes que ya lo llevan.
                  {'\n'}⚖️ POR TONELADA: el precio es el de UNA tonelada y el viaje paga ese precio × las toneladas del peso a pagar (el neto de la romana).
                  Un viaje con esa tarifa y SIN peso cargado no se paga —sale «tarifa por tonelada sin peso»— en vez de pagarse mal en silencio.
                </Text>
              </>
            )}
          </Plegable>
          ) : null}

          </>
          )}
        </>
      ) : null}

      {/* CAMIÓN QUE NO ESTÁ EN EL CATÁLOGO — se anota a mano SOLO para este viaje.
          No crea nada en `machinery`: no aparece en Control de Maquinaria, ni en
          Mantenimiento, ni en los reportes de flota, ni le llega a los inspectores. */}
      <Modal visible={fcOpen} transparent animationType="fade" onRequestClose={() => setFcOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: spacing.lg }}>
          <View style={{ backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>🚚 Camión que no está en la lista</Text>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4, marginBottom: spacing.md }}>
              Se guarda <Text style={{ fontWeight: '800' }}>solo para este viaje</Text>. No se agrega al catálogo ni cambia nada más del sistema.
            </Text>

            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 2 }}>Cómo se identifica *</Text>
            <TextInput
              value={fcCode}
              onChangeText={setFcCode}
              autoCapitalize="characters"
              placeholder="VOLTEO 88, CAMIÓN DE PÉREZ…"
              placeholderTextColor={colors.muted}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
            />

            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: spacing.sm, marginBottom: 2 }}>Placa, empresa o seña (opcional)</Text>
            <TextInput
              value={fcRef}
              onChangeText={setFcRef}
              autoCapitalize="characters"
              placeholder="A12BC3D · Transporte X · el rojo"
              placeholderTextColor={colors.muted}
              style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }}
            />
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
              Mientras más datos pongas, más fácil le va a ser identificarlo a quien revisa los viajes.
            </Text>

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
              <TouchableOpacity onPress={() => setFcOpen(false)} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmarFueraCatalogo} style={{ flex: 2, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: colors.warning }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>Usar este camión</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: colors.background,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      padding: spacing.lg,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      color: colors.text,
    },
    pickButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      padding: spacing.md,
      backgroundColor: colors.surface,
    },
    registerBtn: {
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    timeInput: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      color: colors.text,
      width: 44,
      textAlign: 'center',
      fontWeight: '700',
    },
  });
