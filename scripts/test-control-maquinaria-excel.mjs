import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

function cargarTs(relPath) {
  const fullPath = path.resolve(ROOT, relPath);
  const tsCode = fs.readFileSync(fullPath, 'utf8');
  const jsCode = ts.transpileModule(tsCode, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', jsCode);
  fn((p) => {
    if (p === 'react-native') return { Platform: { OS: 'web' } };
    if (p === 'xlsx-js-style') return require('xlsx-js-style');
    return require(p);
  }, mod, mod.exports, fullPath, path.dirname(fullPath));
  return mod.exports;
}

test('buildControlMaquinariaWorkbook genera hojas Detalle y Resumen con formato esperado', () => {
  const { buildControlMaquinariaWorkbook } = cargarTs('src/lib/controlMaquinariaExcel.ts');
  const wb = buildControlMaquinariaWorkbook({
    titulo: 'Detalles de jornada y Maquinaria',
    rangoLabel: '01-12-26 al 02-12-26',
    corteLabel: 'CORTE 01-12-26 al 02-12-26',
    fechas: ['2026-12-01', '2026-12-02'],
    nombreArchivo: 'x',
    filas: [
      {
        identificador: '034',
        numero: 1,
        status: 'ACTIVO',
        equipo: 'Jumbo 320',
        modelo: 'CAT 320D',
        serialPlaca: 'ABC123',
        clasificacion: 'Remoción',
        empresa: 'F3G',
        encargado: 'Bruno',
        ubicacion: 'Patio',
        fechaLlegada: '26-06-26',
        precioHora: 66.67,
        precioJornada: 800,
        dias: [
          { fecha: '2026-12-01', dia: 8, noche: 2 },
          { fecha: '2026-12-02', dia: 7.5, noche: 0 },
        ],
      },
    ],
  });

  assert.deepEqual(wb.SheetNames, ['Detalle Jornada', 'Resumen']);
  const det = wb.Sheets['Detalle Jornada'];
  assert.equal(det['A1'].v, 'Detalles de jornada y Maquinaria 01-12-26 al 02-12-26');
  assert.equal(det['A3'].v, 'IDENTIFICADOR');
  assert.equal(det['D3'].v, 'EQUIPO');
  assert.equal(det['L3'].v, '01-12-26');
  assert.equal(det['M3'].v, '01-12-26');
  assert.equal(det['A4'].v, '034');
  assert.equal(det['D4'].v, 'Jumbo 320');
  assert.equal(det['L4'].v, 8);
  assert.equal(det['M4'].v, 2);
  assert.equal(det['N4'].v, 7.5);
  assert.equal(det['O4'].v, 0);
  assert.equal(det['P4'].v, 15.5);
  assert.equal(det['Q4'].v, 2);
  assert.equal(det['R4'].v, 17.5);

  const res = wb.Sheets['Resumen'];
  assert.equal(res['A4'].v, 'EQUIPO');
  assert.equal(res['D4'].v, 'TOTAL JORNADA');
  assert.equal(res['E4'].v, 'NOCHE TOTAL GENERAL HOROMETRO');
  assert.equal(res['I4'].v, 'PRECIO TOTAL');
  assert.equal(res['A5'].v, 'Jumbo 320');
  assert.equal(res['D5'].v, 15.5);
  assert.equal(res['E5'].v, 2);
  assert.equal(res['F5'].v, 17.5);
  assert.equal(res['I5'].v, 1166.73);
});

test('armarDetalleHorometrosRango y hoja Horómetros y Horarios cruzan lecturas, tramos y rondas abiertas', () => {
  const {
    armarDetalleHorometrosRango,
    buildControlMaquinariaWorkbook,
    formatearHoraCaracasExcel,
  } = cargarTs('src/lib/controlMaquinariaExcel.ts');

  const detalleHorometros = armarDetalleHorometrosRango({
    lecturas: [
      { machineryId: 'm1', roundDate: '2026-12-01', shift: 'day', inicial: 1000.5, final: 1008.5, valida: true },
      { machineryId: 'm1', roundDate: '2026-12-01', shift: 'night', inicial: 1008.5, final: 1010.5, valida: true },
      { machineryId: 'm1', roundDate: '2026-12-02', shift: 'day', inicial: 1010.5, final: null, valida: true },
    ],
    segmentos: [
      {
        machinery_id: 'm1',
        round_date: '2026-12-01',
        shift: 'day',
        started_at: '2026-12-01T11:30:00Z', // 07:30 a. m. Caracas
        ended_at: '2026-12-01T16:00:00Z',
      },
      {
        machinery_id: 'm1',
        round_date: '2026-12-01',
        shift: 'day',
        started_at: '2026-12-01T17:00:00Z',
        ended_at: '2026-12-01T21:15:00Z', // 05:15 p. m. Caracas
      },
    ],
    rondasAbiertas: [
      {
        machinery_id: 'm1',
        round_date: '2026-12-02',
        jornada_start_at: '2026-12-02T12:00:00Z', // 08:00 a. m. Caracas
        jornada_shift: 'day',
      },
    ],
  });

  const wb = buildControlMaquinariaWorkbook({
    titulo: 'Detalles de jornada y Maquinaria',
    rangoLabel: '01-12-26 al 02-12-26',
    corteLabel: 'CORTE 01-12-26 al 02-12-26',
    fechas: ['2026-12-01', '2026-12-02'],
    nombreArchivo: 'x',
    detalleHorometros,
    filas: [
      {
        machineryId: 'm1',
        numero: 1,
        equipo: 'Jumbo 320',
        serialPlaca: 'ABC123',
        empresa: 'F3G',
        dias: [
          { fecha: '2026-12-01', dia: 8, noche: 2 },
          { fecha: '2026-12-02', dia: 0, noche: 0 },
        ],
      },
    ],
  });

  assert.deepEqual(wb.SheetNames, ['Detalle Jornada', 'Resumen', 'Horómetros y Horarios']);
  const hh = wb.Sheets['Horómetros y Horarios'];
  assert.equal(hh['A2'].v, 'N°');
  assert.equal(hh['B2'].v, 'FECHA');
  assert.equal(hh['C2'].v, 'TURNO');
  assert.equal(hh['G2'].v, 'HORÓMETRO INICIAL');
  assert.equal(hh['H2'].v, 'HORÓMETRO FINAL');
  assert.equal(hh['I2'].v, 'HORA INICIO');
  assert.equal(hh['J2'].v, 'HORA FINAL');
  assert.equal(hh['K2'].v, 'TOTAL HORAS');

  // Fila 3: m1 día 01-12-26 (cerrado con 2 tramos + lectura)
  assert.equal(hh['A3'].v, 1);
  assert.equal(hh['B3'].v, '01-12-26');
  assert.equal(hh['C3'].v, '☀️ Día');
  assert.equal(hh['D3'].v, 'Jumbo 320');
  assert.equal(hh['G3'].v, 1000.5);
  assert.equal(hh['H3'].v, 1008.5);
  assert.equal(hh['I3'].v, formatearHoraCaracasExcel('2026-12-01T11:30:00Z'));
  assert.equal(hh['J3'].v, formatearHoraCaracasExcel('2026-12-01T21:15:00Z'));
  assert.equal(hh['K3'].v, 8);

  // Fila 4: m1 noche 01-12-26 (con lectura sin tramos -> horas en '—')
  assert.equal(hh['A4'].v, 2);
  assert.equal(hh['C4'].v, '🌙 Noche');
  assert.equal(hh['G4'].v, 1008.5);
  assert.equal(hh['H4'].v, 1010.5);
  assert.equal(hh['I4'].v, '—');
  assert.equal(hh['J4'].v, '—');
  assert.equal(hh['K4'].v, 2);

  // Fila 5: m1 día 02-12-26 (jornada abierta: solo inicial y hora inicio)
  assert.equal(hh['A5'].v, 3);
  assert.equal(hh['B5'].v, '02-12-26');
  assert.equal(hh['G5'].v, 1010.5);
  assert.equal(hh['H5'].v, '—');
  assert.equal(hh['I5'].v, formatearHoraCaracasExcel('2026-12-02T12:00:00Z'));
  assert.equal(hh['J5'].v, '—');
  assert.equal(hh['K5'].v, '—');

  // Fila 6: TOTALES
  assert.equal(hh['D6'].v, 'TOTALES');
  assert.equal(hh['K6'].v, 10);
});
