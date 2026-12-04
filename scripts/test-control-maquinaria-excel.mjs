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
