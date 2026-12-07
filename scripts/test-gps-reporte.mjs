// 📡 REPORTE OPERATIVO GPS / DETEKTOR (07-dic-2026)
// Verifica:
//   · rangoDetenciones7Dias (recorte automático a 7 días para wsDetenciones)
//   · enriquecerUbicacion (georeferencia Detektor + sectorOf/sectorLabel + código/placa + hora Caracas)
//   · resumirKpisActividad (horas encendido, movimiento, ralentí %, motor apagado, km)
//   · analizarZonasVisitadas (paradas ordenadas y resumen agrupado por zona)
//   · nombreArchivoGps y generarCuerpoHtmlGps (escape HTML + opciones «¿Qué se oculta?»)
//   · Integración en src/screens/GpsScreen.tsx (selector wrap con código+placa+buscador, Excel, PDF, opciones)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const Module = require('module');

const origLoad = require.extensions['.ts'];
require.extensions['.ts'] = function loadTsExt(mod, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  }).outputText;
  mod._compile(out, filename);
};

let ok = 0;
const fallas = [];
const check = (c, m, x) => {
  if (c) ok++;
  else fallas.push('  ✗ ' + m + (x !== undefined ? '  ' + JSON.stringify(x) : ''));
};
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m, { esperado: b, obtenido: a });
const leer = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const R = require(path.join(ROOT, 'src/lib/gpsReporte.ts'));
if (origLoad) require.extensions['.ts'] = origLoad;

// ── 1) Rango de detenciones (máx. 7 días) ──
eq(
  R.rangoDetenciones7Dias('2026-12-01', '2026-12-07'),
  { desdeDet: '2026-12-01', hastaDet: '2026-12-07', recortado: false },
  'rango de 7 días o menos no se recorta',
);
eq(
  R.rangoDetenciones7Dias('2026-11-20', '2026-12-07'),
  { desdeDet: '2026-12-01', hastaDet: '2026-12-07', recortado: true },
  'rango > 7 días se recorta automáticamente a los últimos 7 días',
);

// ── 2) Enriquecimiento de última ubicación ──
const hastaMs = Date.parse('2026-12-07T14:30:00Z'); // 10:30 a. m. Caracas
const desdeMs = Date.parse('2026-12-07T13:00:00Z');
const ubi = R.enriquecerUbicacion(
  {
    placaAlias: 'A22CY0J',
    lat: 10.6001,
    lng: -66.9331,
    detenida: true,
    desdeMs,
    hastaMs,
    lugar: 'Muelle Norte - Patio BCV',
    velocidad: 0,
    motorEncendido: false,
  },
  {
    placaAlias: 'A22CY0J',
    code: 'JUMBO 320',
    plate: 'A22-CY0J',
    referencia: 'Muelle Norte',
  },
  hastaMs + 300_000,
);
check(!!ubi, 'enriquecerUbicacion devuelve objeto válido');
check(ubi.nombreEquipo === 'JUMBO 320 · A22-CY0J', 'nombreEquipo incluye código y placa', ubi.nombreEquipo);
check(ubi.zonaNombre === 'Muelle Norte - Patio BCV', 'usa lugar de Detektor como zonaNombre principal', ubi.zonaNombre);
check(ubi.ultimaTransmisionTxt.includes('07/12/2026') && ubi.ultimaTransmisionTxt.includes('10:30'), 'formatea última transmisión en hora Caracas', ubi.ultimaTransmisionTxt);
check(ubi.mapsUrl === 'https://www.google.com/maps?q=10.6001,-66.9331', 'genera enlace válido de Google Maps', ubi.mapsUrl);
check(ubi.estadoMotorTxt.toLowerCase().includes('apagado'), 'muestra estado del motor', ubi.estadoMotorTxt);

// ── 3) Resumen KPIs de actividad ──
const act = [
  {
    placa: 'A22-CY0J',
    alias: 'JUMBO 320',
    fecha: '2026-12-06',
    primerEncendido: '07:00:00',
    ultimoApagado: '17:00:00',
    horasEncendidoApagado: 10,
    horasEfectivas: 8,
    horasDetenidoEncendido: 2,
    horasDetenidoApagado: 14,
    km: 12.5,
  },
  {
    placa: 'A22-CY0J',
    alias: 'JUMBO 320',
    fecha: '2026-12-07',
    primerEncendido: null,
    ultimoApagado: null,
    horasEncendidoApagado: 0,
    horasEfectivas: 0,
    horasDetenidoEncendido: 0,
    horasDetenidoApagado: 24,
    km: 0,
  },
];
const kpis = R.resumirKpisActividad(act, '2026-12-07');
eq(kpis.equiposConActividad, 1, 'cuenta 1 equipo único por placa normalizada');
eq(kpis.diasActivos, 1, 'cuenta 1 día activo');
eq(kpis.horasEncendido, 10, 'suma 10h encendida');
eq(kpis.horasMovimiento, 8, 'suma 8h en movimiento');
eq(kpis.horasRalenti, 2, 'suma 2h en ralentí');
eq(kpis.horasMotorApagado, 38, 'suma 38h motor apagado');
eq(kpis.pctRalenti, 20, 'calcula 20% de ralentí sobre 10h encendida');
eq(kpis.kmTotales, 12.5, 'suma 12.5 km');

// ── 4) Zonas visitadas y agrupación ──
const dets = [
  {
    placa: 'A22-CY0J',
    alias: 'JUMBO 320',
    inicioMs: Date.parse('2026-12-06T12:00:00Z'),
    finMs: Date.parse('2026-12-06T13:00:00Z'),
    segundos: 3600,
    lat: 10.6001,
    lng: -66.9331,
    lugar: 'Patio BCV',
    motorEncendido: true,
  },
  {
    placa: 'A22-CY0J',
    alias: 'JUMBO 320',
    inicioMs: Date.parse('2026-12-06T15:00:00Z'),
    finMs: Date.parse('2026-12-06T15:30:00Z'),
    segundos: 1800,
    lat: 10.6001,
    lng: -66.9331,
    lugar: 'Patio BCV',
    motorEncendido: false,
  },
];
const zonas = R.analizarZonasVisitadas(dets);
eq(zonas.visitas.length, 2, 'conserva las 2 paradas individuales');
eq(zonas.agrupadas.length, 1, 'agrupa las 2 paradas en 1 zona');
eq(zonas.agrupadas[0].visitas, 2, 'registra 2 visitas a Patio BCV');
eq(zonas.agrupadas[0].segundosTotales, 5400, 'suma 5400s (1h 30m) en Patio BCV');

// ── 4b) Sitios recorridos por día (fusión consecutiva + orden cronológico) ──
const detsDia = [
  ...dets,
  {
    placa: 'A22-CY0J',
    alias: 'JUMBO 320',
    inicioMs: Date.parse('2026-12-06T16:30:00Z'),
    finMs: Date.parse('2026-12-06T17:15:00Z'),
    segundos: 2700,
    lat: 10.6135,
    lng: -66.8294,
    lugar: 'Tanaguarena',
    motorEncendido: false,
  },
];
const sitiosMap = R.construirSitiosPorDia(detsDia);
const sitios06 = R.obtenerSitiosDiaLineas(sitiosMap, act[0], { sinActividad: false, detencionesConsultadas: true, desdeDet: '2026-12-01' });
eq(sitios06.length, 2, 'fusiona las 2 paradas consecutivas en Patio BCV y conserva Tanaguarena aparte');
check(sitios06[0].includes('Patio BCV') && sitios06[1].includes('Tanaguarena'), 'ordena sitios cronológicamente con su hora', sitios06);
eq(R.obtenerSitiosDiaLineas(sitiosMap, act[1], { sinActividad: true }), ['—'], 'día sin actividad devuelve guion');
eq(
  R.obtenerSitiosDiaLineas(sitiosMap, { placa: 'A22-CY0J', alias: '', fecha: '2026-11-20' }, { detencionesConsultadas: true, desdeDet: '2026-12-01' }),
  ['Solo últimos 7 días disponibles'],
  'indica límite de 7 días para fechas antiguas',
);

// ── 5) Nombre de archivo y HTML configurable ──
check(
  R.nombreArchivoGps({ desde: '2026-12-01', hasta: '2026-12-07', equipoFiltro: { placaAlias: 'A22CY0J', code: 'JUMBO 320', plate: 'A22-CY0J' } })
    .includes('JUMBO 320 (A22-CY0J)'),
  'nombreArchivoGps incluye código y placa cuando hay equipo seleccionado',
);
check(
  R.nombreArchivoGps({ desde: '2026-12-01', hasta: '2026-12-07', equipoFiltro: null }).includes('Flota Completa'),
  'nombreArchivoGps indica Flota Completa sin filtro individual',
);
check(
  R.nombreArchivoGps({
    desde: '2026-12-01',
    hasta: '2026-12-07',
    equiposFiltro: [
      { placaAlias: 'A22CY0J', code: 'TORONTO 1', plate: 'A22-CY0J' },
      { placaAlias: 'A01FE8M', code: 'TORONTO 2', plate: 'A01-FE8M' },
    ],
  }).includes('2 equipos (TORONTO 1, TORONTO 2)'),
  'nombreArchivoGps incluye conteo y códigos cuando hay varios equipos seleccionados',
);

const htmlVisible = R.generarCuerpoHtmlGps({
  actividad: act,
  hoyISO: '2026-12-07',
  nombreDePlaca: () => 'JUMBO 320 <script>alert(1)</script>',
  ubicaciones: [ubi],
  zonasVisitadas: zonas.visitas,
  zonasAgrupadas: zonas.agrupadas,
  equiposFiltro: [
    { placaAlias: 'A22CY0J', code: 'JUMBO 320', plate: 'A22-CY0J', empresa: 'SOS La Guaira' },
    { placaAlias: 'A01FE8M', code: 'TORONTO 2', plate: 'A01-FE8M', empresa: 'Golden Touch' },
  ],
  sitiosPorDiaMap: sitiosMap,
  detencionesConsultadas: true,
  desdeDet: '2026-12-01',
  detencionesRecortadas: false,
  ocultar: R.OPCIONES_OCULTAR_GPS_DEFAULT,
});
check(!htmlVisible.includes('<script>'), 'generarCuerpoHtmlGps escapa etiquetas HTML peligrosas');
check(htmlVisible.includes('EQUIPOS SELECCIONADOS (2)'), 'HTML lista múltiples equipos seleccionados');
check(htmlVisible.includes('Sitios recorridos (hora)') && htmlVisible.includes('Tanaguarena'), 'HTML incluye columna de sitios recorridos por día');
check(htmlVisible.includes('ÚLTIMA UBICACIÓN Y TRANSMISIÓN'), 'HTML incluye sección de última ubicación cuando está visible');
check(htmlVisible.includes('HISTORIAL DE ZONAS VISITADAS'), 'HTML incluye historial de zonas cuando está visible');

const htmlOculto = R.generarCuerpoHtmlGps({
  actividad: act,
  hoyISO: '2026-12-07',
  nombreDePlaca: () => 'JUMBO 320 · A22-CY0J',
  ubicaciones: [ubi],
  zonasVisitadas: zonas.visitas,
  zonasAgrupadas: zonas.agrupadas,
  equipoFiltro: null,
  sitiosPorDiaMap: sitiosMap,
  detencionesConsultadas: true,
  detencionesRecortadas: false,
  ocultar: {
    resumenKpis: true,
    ultimaUbicacion: true,
    sitiosPorDia: true,
    horasEncendido: true,
    ralenti: true,
    motorApagado: true,
    km: true,
    zonasVisitadas: true,
    coordenadas: true,
  },
});
check(!htmlOculto.includes('ÚLTIMA UBICACIÓN Y TRANSMISIÓN'), 'ocultar.ultimaUbicacion omite bloque de ubicación');
check(!htmlOculto.includes('Sitios recorridos (hora)'), 'ocultar.sitiosPorDia omite columna de sitios');
check(!htmlOculto.includes('HISTORIAL DE ZONAS VISITADAS'), 'ocultar.zonasVisitadas omite historial de zonas');
check(!htmlOculto.includes('Total encendida'), 'ocultar.horasEncendido omite columna Total encendida');
check(!htmlOculto.includes('Ralentí (%)'), 'ocultar.ralenti omite columna Ralentí');
check(!htmlOculto.includes('Motor apagado'), 'ocultar.motorApagado omite columna Motor apagado');
check(!htmlOculto.includes('<th>Km</th>'), 'ocultar.km omite columna Km');

// ── 6) Verificación de cableado en GpsScreen.tsx ──
const gpsScreen = leer('src/screens/GpsScreen.tsx');
check(gpsScreen.includes("accion: 'ubicacion'") && gpsScreen.includes("accion: 'detenciones'"), 'GpsScreen consulta ubicacion y detenciones además de resumen');
check(gpsScreen.includes('exportarGpsDetektorExcel'), 'GpsScreen conecta exportación a Excel');
check(gpsScreen.includes('PASTILLAS_OCULTAR_GPS'), 'GpsScreen incluye pastillas ¿Qué se oculta? para PDF');
check(gpsScreen.includes("flexDirection: 'row', flexWrap: 'wrap'") && gpsScreen.includes('buscaFiltroEq'), 'Selector individual de equipo en GpsScreen usa flexWrap y buscador');
check(gpsScreen.includes('v.equipo.plate'), 'Selector de equipo en GpsScreen muestra la placa');
check(gpsScreen.includes('toggleEquipoFiltro') && gpsScreen.includes('filtroEquiposIds'), 'GpsScreen permite seleccionar uno o varios equipos');
check(gpsScreen.includes('Sitios recorridos (hora)'), 'GpsScreen muestra la columna de sitios recorridos por día');
check(
  gpsScreen.includes('Ya enlazados') && gpsScreen.includes('Por enlazar') && gpsScreen.includes('Sin GPS en catálogo'),
  'GpsScreen organiza la gestión GPS en pestañas Ya enlazados / Por enlazar / Sin GPS en catálogo',
);
check(
  gpsScreen.includes('buscaGestion') && gpsScreen.includes('empresaGestion') && gpsScreen.includes('vincularSugeridos'),
  'GpsScreen incluye buscador, filtro por empresa y vinculación en lote de sugeridos',
);
check(gpsScreen.includes('Ver reporte') && gpsScreen.includes('gestionAbierta'), 'GpsScreen permite colapsar la gestión y saltar directo al reporte de una máquina');
check(
  gpsScreen.includes('verTodosSinGps') && gpsScreen.includes('ubiRes.error') && gpsScreen.includes('erroresDet'),
  'GpsScreen permite ver todas las máquinas sin GPS y muestra avisos visibles ante errores de red/Detektor',
);

console.log(`test-gps-reporte: ${ok} checks ok${fallas.length ? `, ${fallas.length} fallas` : ''}`);
if (fallas.length) {
  console.error(fallas.join('\n'));
  process.exit(1);
}
