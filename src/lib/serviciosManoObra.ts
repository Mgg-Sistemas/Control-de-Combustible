// ============================================================================
// 🧰 SERVICIOS Y MANO DE OBRA — Lógica pura (sin red ni base de datos)
// ============================================================================
// Centraliza:
//  1. Etiquetas obligatorias con PLACA para maquinaria, vehículos/motos y obras.
//  2. Clasificación de sistemas mecánicos (motor, caja, cajetín, cámaras, filtros…)
//     y separación entre Mano de Obra vs. Repuestos / Insumos.
//  3. Vínculo idempotente entre `servicios` (SRV-####) y `cuentas` (Por Pagar).
//  4. Resolución automática de equipos y renglones en cuentas históricas libres
//     (p. ej. factureros de mecánicos como Emilio con seriales como 0889 / 1422).
// ============================================================================

import type {
  Cuenta,
  CuentaEquipoDesglose,
  DestinoServicio,
  ServicioItem,
  ServicioRecord,
  TipoGastoServicio,
} from '../types/database';

export interface MaquinariaMin {
  id: string;
  code: string;
  plate?: string | null;
  serial?: string | null;
  identifier?: string | null;
  marca?: string | null;
  modelo?: string | null;
  tipo?: string | null;
  clasificacion?: string | null;
  company_id?: string | null;
  company?: { name?: string | null } | null;
}

export interface VehiculoMin {
  id: string;
  plate: string;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  vehicle_type?: string | null;
  clasificacion?: string | null;
  serial?: string | null;
  identifier?: string | null;
  company_id?: string | null;
}

export const DESTINOS_SERVICIO: ReadonlyArray<{
  key: DestinoServicio;
  label: string;
  shortLabel: string;
  categoriaSugerida: string;
}> = [
  {
    key: 'maquinaria',
    label: '🚜 Maquinaria y Camiones',
    shortLabel: '🚜 Maquinaria',
    categoriaSugerida: 'MANTENIMIENTO DE MAQUINARIA',
  },
  {
    key: 'vehiculo',
    label: '🚗 Carros, Camionetas y Motos',
    shortLabel: '🚗 Carro / Moto',
    categoriaSugerida: 'MANTENIMIENTO DE VEHICULOS',
  },
  {
    key: 'obra',
    label: '🧱 Obras y Construcción (Obreros)',
    shortLabel: '🧱 Obra / Construcción',
    categoriaSugerida: 'MANO DE OBRA CONSTRUCCION / OBRAS',
  },
];

export const SISTEMAS_INTERVENCION: ReadonlyArray<{
  key: string;
  label: string;
  aplicaObra?: boolean;
}> = [
  { key: 'MOTOR', label: '🔧 Motor' },
  { key: 'CAMARAS / CABEZOTE', label: '🔩 Cámaras / Cabezote' },
  { key: 'INYECTORES / BOMBA', label: '⛽ Inyectores / Bomba' },
  { key: 'CAJA / TRANSMISION', label: '⚙️ Caja / Transmisión' },
  { key: 'CAJETIN / DIRECCION', label: '🛞 Cajetín / Dirección' },
  { key: 'HIDRAULICO / CILINDROS', label: '💧 Hidráulico / Cilindros' },
  { key: 'RECTIFICACION / TORNO', label: '🛠️ Rectificación / Torno' },
  { key: 'CAMBIO DE FILTROS Y ACEITE', label: '🛢️ Filtros y Aceite' },
  { key: 'SISTEMA ELECTRICO', label: '⚡ Sistema Eléctrico' },
  { key: 'FRENOS / TREN DELANTERO', label: '🛑 Frenos / Tren Delantero' },
  { key: 'CAUCHOS / RODAMIENTO', label: '🛞 Cauchos / Rodamiento' },
  { key: 'SOLDADURA / LATONERIA', label: '🔥 Soldadura / Latonería' },
  { key: 'AIRE ACONDICIONADO', label: '❄️ Aire Acondicionado' },
  { key: 'OBRA CIVIL / CONSTRUCCION', label: '🧱 Obra Civil / Obreros', aplicaObra: true },
  { key: 'SERVICIO GENERAL', label: '🧰 Servicio General', aplicaObra: true },
];

export function normTxt(s: string | null | undefined): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

/** Limpia placas vacías o marcadores equivalentes y garantiza mostrar siempre PLACA. */
export function placaVisible(plate?: string | null): string {
  const raw = String(plate ?? '').trim().toUpperCase();
  if (!raw || raw === '-' || raw === '—' || raw === 'N/A' || raw === 'S/P') return 'SIN PLACA';
  return raw.replace(/^PLACA\s+/i, '').trim() || 'SIN PLACA';
}

/** Normaliza la marca del equipo quitando duplicaciones del modelo (ej. "XCMG ZL50GN" -> "XCMG"). */
export function normalizarMarcaEquipo(
  marca?: string | null,
  modelo?: string | null,
  tipo?: string | null,
): string {
  let m = String(marca ?? '').trim().toUpperCase();
  const mod = String(modelo ?? '').trim().toUpperCase();
  const tp = String(tipo ?? '').trim().toUpperCase();

  if (!m && tp) {
    // Si no hay marca explícita pero sí `tipo` ("CASE 621D", "JCB"), tomar la primera palabra si no parece solo modelo numérico
    const primerToken = tp.split(/\s+/)[0] || '';
    if (primerToken && /[A-Z]{2,}/.test(primerToken) && !/\d/.test(primerToken)) {
      m = primerToken;
    }
  }

  if (m && mod && m.endsWith(` ${mod}`)) {
    m = m.slice(0, m.length - mod.length).trim();
  }
  // Si se repitió dos veces ("XCMG XCMG")
  const partes = m.split(/\s+/).filter(Boolean);
  if (partes.length === 2 && partes[0] === partes[1]) m = partes[0];

  if (m === 'CAT') return 'CATERPILLAR';
  return m || 'SIN MARCA';
}

/** Familia operativa del equipo para comparar peras con peras (ej. PAYLOADER, EXCAVADORA, VOLTEO). */
export function normalizarFamiliaEquipo(code?: string | null, clasificacion?: string | null): string {
  const c = normTxt(code);
  if (!c) return normTxt(clasificacion) || 'SIN CLASIFICAR';
  if (c.includes('PAYLOADER') || c.includes('PAYLODER') || c.includes('CARGADOR FRONTAL')) return 'PAYLOADER';
  if (c.includes('RETROEXCAVADORA') || c.startsWith('RETRO')) return 'RETROEXCAVADORA';
  if (c.includes('EXCAVADORA') || c.includes('JUMBO')) return 'EXCAVADORA';
  if (c.includes('MINICARGADOR') || c.includes('MINI CARGADOR') || c.includes('BOBCAT')) return 'MINICARGADOR';
  if (c.includes('MOTONIVELADORA') || c.includes('PATROL')) return 'MOTONIVELADORA';
  if (c.includes('VIBROCOMPACTADOR') || c.includes('RODILLO') || c.includes('COMPACTADOR')) return 'VIBROCOMPACTADOR';
  if (c.includes('TRACTOR') || c.includes('BULLDOZER') || c.startsWith('D6') || c.startsWith('D8')) return 'TRACTOR DE ORUGA';
  if (c.includes('VOLTEO') || c.includes('ROQUERO') || c.includes('VOLQUETA')) return 'CAMION VOLTEO / ROQUERO';
  if (c.includes('CISTERNA')) return 'CAMION CISTERNA';
  if (c.includes('CHUTO') || c.includes('LOWBOY')) return 'CHUTO / TRANSPORTE PESADO';
  if (c.includes('CAMION')) return 'CAMION';
  // Quitar sufijo numérico ("PLANTA ELECTRICA 2" -> "PLANTA ELECTRICA")
  const base = c.replace(/[\s#-]*\d+\s*$/, '').trim();
  return base || c;
}

/** Etiqueta canónica de maquinaria: SIEMPRE incluye Código, #ID (si tiene), PLACA y Serial/Marca. */
export function etiquetaMaquinariaConPlaca(m: MaquinariaMin): string {
  const code = String(m.code || 'EQUIPO').trim().toUpperCase();
  const idf = String(m.identifier ?? '').trim();
  const placa = placaVisible(m.plate);
  const serial = String(m.serial ?? '').trim().toUpperCase();
  const marca = normalizarMarcaEquipo(m.marca, m.modelo, m.tipo);
  const modelo = String(m.modelo ?? '').trim().toUpperCase();
  const marcaMod = [marca !== 'SIN MARCA' ? marca : '', modelo].filter(Boolean).join(' ');

  const partes = [
    idf ? `${code} #${idf}` : code,
    `Placa: ${placa}`,
    serial ? `Serial: ${serial}` : '',
    marcaMod,
  ].filter(Boolean);
  return partes.join(' · ');
}

/** Etiqueta canónica de vehículo/carro/moto: SIEMPRE incluye Nombre/Tipo y PLACA. */
export function etiquetaVehiculoConPlaca(v: VehiculoMin): string {
  const nombre = String(v.name || v.vehicle_type || 'VEHÍCULO').trim().toUpperCase();
  const placa = placaVisible(v.plate);
  const marcaMod = [v.brand, v.model]
    .map((x) => String(x ?? '').trim().toUpperCase())
    .filter(Boolean)
    .join(' ');
  return [nombre, `Placa: ${placa}`, marcaMod].filter(Boolean).join(' · ');
}

/** Etiqueta canónica para obras civiles / construcción. */
export function etiquetaObraDestino(areaObra?: string | null): string {
  const limpio = String(areaObra ?? '').trim().toUpperCase();
  return limpio ? `OBRA / ÁREA: ${limpio}` : 'OBRA / CONSTRUCCIÓN GENERAL';
}

/** Buscador unificado para maquinaria (código, identificador, placa, serial, marca, modelo). */
export function coincideBusquedaMaquinaria(m: MaquinariaMin, query: string): boolean {
  const q = normTxt(query);
  if (!q) return true;
  const hay = normTxt(
    [
      m.code,
      m.identifier ? `#${m.identifier} ${m.identifier}` : '',
      placaVisible(m.plate),
      m.serial,
      m.marca,
      m.modelo,
      m.tipo,
      m.clasificacion,
      m.company?.name,
    ].join(' '),
  );
  return q.split(/\s+/).every((tok) => hay.includes(tok));
}

/** Buscador unificado para vehículos / motos (nombre, tipo, placa, marca, modelo, serial). */
export function coincideBusquedaVehiculo(v: VehiculoMin, query: string): boolean {
  const q = normTxt(query);
  if (!q) return true;
  const hay = normTxt([v.name, v.vehicle_type, placaVisible(v.plate), v.brand, v.model, v.serial, v.identifier].join(' '));
  return q.split(/\s+/).every((tok) => hay.includes(tok));
}

/** Detecta el sistema mecánico, si es cambio de filtro/aceite y si es mano de obra o repuesto. */
export function detectarSistemaYTipoGasto(
  texto?: string | null,
  categoria?: string | null,
  tipo?: string | null,
  sistemaExplicito?: string | null,
  tipoGastoExplicito?: TipoGastoServicio | 'mixto' | null,
): {
  sistemas: string[];
  sistemaPrincipal: string;
  tipoGasto: TipoGastoServicio;
  esCambioFiltroAceite: boolean;
} {
  const combinado = normTxt([sistemaExplicito, categoria, tipo, texto].filter(Boolean).join(' '));
  const sistemas: string[] = [];
  const add = (s: string) => {
    if (!sistemas.includes(s)) sistemas.push(s);
  };

  if (sistemaExplicito && normTxt(sistemaExplicito)) {
    add(String(sistemaExplicito).trim().toUpperCase());
  }

  const esFiltro = /\b(FILTRO|FILTROS|CAMBIO DE ACEITE|LUBRICACION|SERVICIO PREVENTIVO)\b/.test(combinado);
  if (esFiltro) add('CAMBIO DE FILTROS Y ACEITE');
  if (/\b(CAMARA|CAMARAS|CABEZOTE|CULATA|ACENTADA|ASENTADA)\b/.test(combinado)) add('CAMARAS / CABEZOTE');
  if (/\b(INYECTOR|INYECTORES|BOMBA DE INYECCION|TOBERA)\b/.test(combinado)) add('INYECTORES / BOMBA');
  if (/\b(CAJA|TRANSMISION|TRAMICION|CONVERTIDOR|EMBRAGUE|CLUTCH)\b/.test(combinado)) add('CAJA / TRANSMISION');
  if (/\b(CAJETIN|DIRECCION|ORBITROL|TERMINAL DE DIRECCION)\b/.test(combinado)) add('CAJETIN / DIRECCION');
  if (/\b(CILINDRO|MANGUERA HIDRAULICA|BOMBA HIDRAULICA|HIDRAULIC|SELLO HIDRAULICO|ESTRIBERA)\b/.test(combinado)) add('HIDRAULICO / CILINDROS');
  if (/\b(MOTOR|EMPACADURA DE MOTOR|ANILLOS|PISTON|CIGUENAL|BOTE DE ACEITE DEL MOTOR|CONCHA)\b/.test(combinado)) add('MOTOR');
  if (/\b(RECTIFICACION|RECTIFICADORA|TORNO|TORNERIA|BUJE|PASADOR)\b/.test(combinado)) add('RECTIFICACION / TORNO');
  if (/\b(ALTERNADOR|ARRANQUE|BATERIA|ELECTRICO|ELECTRICA|CABLEADO|BOMBILLO|ELECTROVENTILADOR)\b/.test(combinado)) add('SISTEMA ELECTRICO');
  if (/\b(FRENO|FRENOS|PASTILLA|BANDAS|TREN DELANTERO|CRUCETA|CARDAN|AMORTIGUADOR|BALLESTA)\b/.test(combinado)) add('FRENOS / TREN DELANTERO');
  if (/\b(CAUCHO|CAUCHOS|NEUMATICO|RODAMIENTO|ROLINERA|RIN)\b/.test(combinado)) add('CAUCHOS / RODAMIENTO');
  if (/\b(SOLDADURA|LATONERIA|PINTURA|ACORAZADO|BALDE|CUCHARON)\b/.test(combinado)) add('SOLDADURA / LATONERIA');
  if (/\b(AIRE ACONDICIONADO|COMPRESOR 508|EVAPORADOR|CONDENSADOR|R134A)\b/.test(combinado)) add('AIRE ACONDICIONADO');
  if (/\b(OBRA|ALBANIL|CONSTRUCCION|OBRERO|VACIADO|PARED|TECHO|PLOMERIA)\b/.test(combinado)) add('OBRA CIVIL / CONSTRUCCION');

  if (sistemas.length === 0) add('SERVICIO GENERAL');

  let tipoGasto: TipoGastoServicio = 'mano_obra';
  if (tipoGastoExplicito === 'repuesto' || tipoGastoExplicito === 'mano_obra') {
    tipoGasto = tipoGastoExplicito;
  } else {
    const diceManoObra = /\b(MANO DE OBRA|REPARACION|SERVICIO DE|MANTENIMIENTO|AJUSTE|RECTIFICACION|REVISION|INSTALACION|CORRECCION|SOLDADURA|RECARGA)\b/.test(combinado);
    const diceRepuesto = /\b(COMPRA DE|KIT DE|REPUESTO|EMPACADURA|EMPCADURAS|FILTRO|CORREA|RODAMIENTO|CAUCHO|BATERIA|CAMARA NUEVA|CAMARAS NUEVAS|ACEITE)\b/.test(combinado);
    if (diceRepuesto && !diceManoObra) tipoGasto = 'repuesto';
    else tipoGasto = 'mano_obra';
  }

  return {
    sistemas,
    sistemaPrincipal: sistemas[0],
    tipoGasto,
    esCambioFiltroAceite: esFiltro,
  };
}

export interface EquipoDetectado {
  destino_tipo: 'maquinaria' | 'vehiculo';
  machinery_id: string | null;
  vehicle_id: string | null;
  equipo_label: string;
  placa: string;
  esDetectadoAutomatico: boolean;
}

interface MachineryPreIndex {
  byId: Map<string, { m: MaquinariaMin; label: string; placa: string }>;
  serialEntries: Array<{ serAlnum: string; det: EquipoDetectado }>;
  plateTokenEntries: Array<{ plateAlnum: string; det: EquipoDetectado }>;
  allWithSerialNorm: Array<{ m: MaquinariaMin; serialNorm: string; label: string; placa: string }>;
  byFamily: Map<string, Array<{ m: MaquinariaMin; serialNorm: string; label: string; placa: string }>>;
}

interface VehiclesPreIndex {
  byId: Map<string, { v: VehiculoMin; label: string; placa: string }>;
  plateTokenEntries: Array<{ plateAlnum: string; det: EquipoDetectado }>;
}

interface ServiciosPreIndex {
  byId: Map<string, ServicioRecord>;
  byCodeUpper: Map<string, ServicioRecord>;
  prefixes: string[];
  matchers: Array<{ srv: ServicioRecord; code: string; rx: RegExp }>;
}

const machineryPreIdxCache = new WeakMap<ReadonlyArray<MaquinariaMin>, MachineryPreIndex>();
const vehiclesPreIdxCache = new WeakMap<ReadonlyArray<VehiculoMin>, VehiclesPreIndex>();
const serviciosPreIdxCache = new WeakMap<ReadonlyArray<ServicioRecord>, ServiciosPreIndex>();

function getMachineryPreIndex(machinery: ReadonlyArray<MaquinariaMin>): MachineryPreIndex {
  const hit = machineryPreIdxCache.get(machinery);
  if (hit) return hit;
  const byId = new Map<string, { m: MaquinariaMin; label: string; placa: string }>();
  const serialEntries: Array<{ serAlnum: string; det: EquipoDetectado }> = [];
  const plateTokenEntries: Array<{ plateAlnum: string; det: EquipoDetectado }> = [];
  const allWithSerialNorm: Array<{ m: MaquinariaMin; serialNorm: string; label: string; placa: string }> = [];
  const byFamily = new Map<string, Array<{ m: MaquinariaMin; serialNorm: string; label: string; placa: string }>>();

  for (const m of machinery) {
    const label = etiquetaMaquinariaConPlaca(m);
    const placa = placaVisible(m.plate);
    if (m.id) byId.set(m.id, { m, label, placa });

    const det: EquipoDetectado = {
      destino_tipo: 'maquinaria',
      machinery_id: m.id,
      vehicle_id: null,
      equipo_label: label,
      placa,
      esDetectadoAutomatico: true,
    };

    const serialNorm = normTxt(m.serial);
    const serAlnum = serialNorm.replace(/[^A-Z0-9]/g, '');
    if (serAlnum.length >= 6) {
      serialEntries.push({ serAlnum, det });
    }

    const plateAlnum = placa.replace(/[^A-Z0-9]/g, '');
    if (plateAlnum !== 'SINPLACA' && plateAlnum.length >= 5) {
      plateTokenEntries.push({ plateAlnum, det });
    }

    const entry = { m, serialNorm, label, placa };
    allWithSerialNorm.push(entry);
    const fam = normalizarFamiliaEquipo(m.code, m.clasificacion);
    const bucket = byFamily.get(fam);
    if (bucket) bucket.push(entry);
    else byFamily.set(fam, [entry]);
  }

  const built: MachineryPreIndex = {
    byId,
    serialEntries,
    plateTokenEntries,
    allWithSerialNorm,
    byFamily,
  };
  machineryPreIdxCache.set(machinery, built);
  return built;
}

function getVehiclesPreIndex(vehicles: ReadonlyArray<VehiculoMin>): VehiclesPreIndex {
  const hit = vehiclesPreIdxCache.get(vehicles);
  if (hit) return hit;
  const byId = new Map<string, { v: VehiculoMin; label: string; placa: string }>();
  const plateTokenEntries: Array<{ plateAlnum: string; det: EquipoDetectado }> = [];

  for (const v of vehicles) {
    const label = etiquetaVehiculoConPlaca(v);
    const placa = placaVisible(v.plate);
    if (v.id) byId.set(v.id, { v, label, placa });
    const plateAlnum = placa.replace(/[^A-Z0-9]/g, '');
    if (plateAlnum !== 'SINPLACA' && plateAlnum.length >= 5) {
      plateTokenEntries.push({
        plateAlnum,
        det: {
          destino_tipo: 'vehiculo',
          machinery_id: null,
          vehicle_id: v.id,
          equipo_label: label,
          placa,
          esDetectadoAutomatico: true,
        },
      });
    }
  }

  const built: VehiclesPreIndex = { byId, plateTokenEntries };
  vehiclesPreIdxCache.set(vehicles, built);
  return built;
}

function getServiciosPreIndex(servicios: ReadonlyArray<ServicioRecord>): ServiciosPreIndex {
  const hit = serviciosPreIdxCache.get(servicios);
  if (hit) return hit;
  const byId = new Map<string, ServicioRecord>();
  const byCodeUpper = new Map<string, ServicioRecord>();
  const prefixSet = new Set<string>();
  const matchers: Array<{ srv: ServicioRecord; code: string; rx: RegExp }> = [];

  for (const srv of servicios) {
    if (srv.id) byId.set(srv.id, srv);
    const code = String(srv.code ?? '').trim().toUpperCase();
    if (!code || code === 'SRV' || code === 'AC-CATALOG-MASTER') continue;
    if (!byCodeUpper.has(code)) byCodeUpper.set(code, srv);
    prefixSet.add(code.slice(0, Math.min(3, code.length)));
    const rx = new RegExp(`(?:^|[^A-Z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^A-Z0-9])`, 'i');
    matchers.push({ srv, code, rx });
  }

  const built: ServiciosPreIndex = { byId, byCodeUpper, prefixes: Array.from(prefixSet), matchers };
  serviciosPreIdxCache.set(servicios, built);
  return built;
}

/**
 * Resuelve referencias libres a equipos en cuentas/requerimientos históricos
 * (p. ej. "PAYLODER XCMG 0889", "PAYLODER 1422", "Serial: XUG0050GNRKL10889", "PLACA A06CW9J").
 */
export function detectarEquipoEnTextoLibre(
  texto: string | null | undefined,
  machinery: ReadonlyArray<MaquinariaMin>,
  vehicles: ReadonlyArray<VehiculoMin>,
): EquipoDetectado | null {
  const t = normTxt(texto);
  if (!t || t.length < 4) return null;

  const mIdx = machinery.length > 0 ? getMachineryPreIndex(machinery) : null;
  const vIdx = vehicles.length > 0 ? getVehiclesPreIndex(vehicles) : null;
  const tAlnum = t.replace(/[^A-Z0-9]/g, '');

  // 1. Coincidencia exacta por serial completo (>= 6 caracteres alfanuméricos)
  if (mIdx && tAlnum.length >= 6) {
    for (const { serAlnum, det } of mIdx.serialEntries) {
      if (tAlnum.includes(serAlnum)) return det;
    }
  }

  // 2. Coincidencia exacta por placa válida (>= 5 caracteres alfanuméricos, ignorando SIN PLACA)
  const palabras = new Set(t.split(/[^A-Z0-9]+/).filter(Boolean));
  if (mIdx) {
    for (const { plateAlnum, det } of mIdx.plateTokenEntries) {
      if (palabras.has(plateAlnum)) return det;
    }
  }
  if (vIdx) {
    for (const { plateAlnum, det } of vIdx.plateTokenEntries) {
      if (palabras.has(plateAlnum)) return det;
    }
  }

  // 3. Familia de máquina mencionada + últimos 4+ dígitos únicos del serial (ej. "PAYLODER XCMG 0889" o "PAYLODER 1422")
  if (mIdx) {
    const familiaTexto = (() => {
      if (/\b(PAYLOADER|PAYLODER)\b/.test(t)) return 'PAYLOADER';
      if (/\b(RETROEXCAVADORA|RETRO)\b/.test(t)) return 'RETROEXCAVADORA';
      if (/\b(EXCAVADORA|JUMBO)\b/.test(t)) return 'EXCAVADORA';
      if (/\b(MINICARGADOR|BOBCAT)\b/.test(t)) return 'MINICARGADOR';
      if (/\b(MOTONIVELADORA|PATROL)\b/.test(t)) return 'MOTONIVELADORA';
      if (/\b(VIBROCOMPACTADOR)\b/.test(t)) return 'VIBROCOMPACTADOR';
      return null;
    })();

    const tokensNumericos = Array.from(t.matchAll(/\b(\d{4,8})\b/g))
      .map((m) => m[1])
      .filter((num) => !(Number(num) >= 2020 && Number(num) <= 2035)); // ignorar años como 2026

    if (tokensNumericos.length > 0) {
      const candidatas = familiaTexto
        ? mIdx.byFamily.get(familiaTexto) ?? []
        : mIdx.allWithSerialNorm;

      for (const suf of tokensNumericos) {
        const porSerial = candidatas.filter((entry) => entry.serialNorm.endsWith(suf));
        if (porSerial.length === 1) {
          const hit = porSerial[0];
          return {
            destino_tipo: 'maquinaria',
            machinery_id: hit.m.id,
            vehicle_id: null,
            equipo_label: hit.label,
            placa: hit.placa,
            esDetectadoAutomatico: true,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Si una cuenta directa de Por Pagar tiene varios montos parciales escritos en el concepto
 * (p. ej. "MANO DE OBRA 1200$ - MANTENIMIENTO DE INYECTORES 350$ - COMPRA DE EMPACADURAS 380$"),
 * extrae los sub-renglones escalándolos exactamente al monto total de la cuenta (ej. cuando hay IVA).
 */
export function extraerRenglonesDeConceptoLibre(
  concepto: string | null | undefined,
  montoCuentaUsd: number,
): Array<{ detalle: string; sistema: string; tipoGasto: TipoGastoServicio; montoUsd: number }> {
  const raw = String(concepto ?? '').trim();
  const total = r2(montoCuentaUsd);
  if (!raw || !(total > 0)) return [];

  const partes = raw
    .split(/\s+-\s+|\s+·\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const hallados: Array<{ detalle: string; montoBase: number }> = [];
  for (const p of partes) {
    const m = p.match(/(?:\$\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*\$)/);
    if (!m) continue;
    const val = Number(String(m[1] ?? m[2]).replace(',', '.'));
    if (val > 0) {
      hallados.push({ detalle: p, montoBase: val });
    }
  }

  if (hallados.length < 2) {
    const det = detectarSistemaYTipoGasto(raw);
    return [{ detalle: raw, sistema: det.sistemaPrincipal, tipoGasto: det.tipoGasto, montoUsd: total }];
  }

  const sumaBase = hallados.reduce((s, h) => s + h.montoBase, 0);
  if (!(sumaBase > 0)) return [];

  let acumulado = 0;
  return hallados.map((h, idx) => {
    const esUltimo = idx === hallados.length - 1;
    const montoEsc = esUltimo ? r2(total - acumulado) : r2((h.montoBase / sumaBase) * total);
    acumulado = r2(acumulado + montoEsc);
    const det = detectarSistemaYTipoGasto(h.detalle);
    return {
      detalle: h.detalle,
      sistema: det.sistemaPrincipal,
      tipoGasto: det.tipoGasto,
      montoUsd: Math.max(0, montoEsc),
    };
  });
}

/** Determina si una Cuenta por Pagar pertenece a un ServicioRecord dado (por FK o por código SRV-####). */
export function cuentaEsDeServicio(
  c: Pick<Cuenta, 'tipo' | 'servicio_id' | 'documento' | 'concepto'>,
  srv: Pick<ServicioRecord, 'id' | 'code'>,
): boolean {
  if (c.tipo !== 'por_pagar') return false;
  if (c.servicio_id && srv.id && c.servicio_id === srv.id) return true;
  const code = String(srv.code ?? '').trim().toUpperCase();
  if (!code || code === 'SRV' || code === 'AC-CATALOG-MASTER') return false;
  const doc = String(c.documento ?? '').trim().toUpperCase();
  if (doc === code) return true;
  const rx = new RegExp(`(?:^|[^A-Z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^A-Z0-9])`, 'i');
  return rx.test(doc) || rx.test(String(c.concepto ?? ''));
}

/** Convierte los renglones de un ServicioRecord en el `equipos_desglose` estructurado para `cuentas`. */
export function construirDesgloseEquiposDeServicio(
  items: ReadonlyArray<ServicioItem>,
  totalConIvaUsd?: number,
  numeroFactura?: string | null,
): CuentaEquipoDesglose[] {
  const validos = items.filter((it) => (Number(it.qty) || 0) > 0);
  if (validos.length === 0) return [];

  const subtotalBruto = validos.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const objetivo = totalConIvaUsd != null && totalConIvaUsd > 0 ? r2(totalConIvaUsd) : r2(subtotalBruto);

  let acum = 0;
  return validos.map((it, idx) => {
    const lineaBruta = (Number(it.qty) || 0) * (Number(it.price) || 0);
    const montoLinea =
      subtotalBruto > 0
        ? idx === validos.length - 1
          ? r2(objetivo - acum)
          : r2((lineaBruta / subtotalBruto) * objetivo)
        : 0;
    acum = r2(acum + montoLinea);

    const destino: DestinoServicio =
      it.destino_tipo ||
      (it.vehicle_id ? 'vehiculo' : it.area_obra ? 'obra' : 'maquinaria');
    const det = detectarSistemaYTipoGasto(
      it.detalle || it.item_name,
      it.categoria,
      it.tipo,
      it.sistema,
      it.tipo_gasto,
    );
    const eqLabel =
      String(it.machine_label || '').trim() ||
      (destino === 'obra' ? etiquetaObraDestino(it.area_obra) : 'SIN EQUIPO ESPECIFICADO');

    return {
      destino_tipo: destino,
      machinery_id: it.machinery_id || null,
      vehicle_id: it.vehicle_id || null,
      area_obra: it.area_obra || null,
      equipo_label: eqLabel,
      placa: it.placa || null,
      sistema: it.sistema || det.sistemaPrincipal,
      tipo_gasto: it.tipo_gasto || det.tipoGasto,
      detalle: [it.tipo, it.detalle, it.usa_inventario && it.item_name ? `Inventario: ${it.item_name}` : '']
        .filter(Boolean)
        .join(' · '),
      monto_usd: Math.max(0, montoLinea),
      factura_nro: numeroFactura || null,
    };
  });
}

/** Construye un concepto claro y legible para Cuentas por Pagar desde un ServicioRecord. */
export function construirConceptoCxpDeServicio(
  srvCode: string,
  items: ReadonlyArray<ServicioItem>,
  numeroFactura?: string | null,
): string {
  const equipos = Array.from(
    new Set(
      items
        .map((it) => String(it.machine_label || (it.area_obra ? `OBRA: ${it.area_obra}` : '')).trim())
        .filter(Boolean),
    ),
  );
  const trabajos = Array.from(
    new Set(
      items
        .map((it) => [it.sistema || it.categoria, it.tipo].filter(Boolean).join(' / ').trim())
        .filter(Boolean),
    ),
  );
  const facTxt = numeroFactura && String(numeroFactura).trim() ? ` · FACT. ${String(numeroFactura).trim().toUpperCase()}` : '';
  const eqTxt = equipos.length > 0 ? ` [${equipos.slice(0, 2).join('; ')}${equipos.length > 2 ? ` +${equipos.length - 2}` : ''}]` : '';
  let moTot = 0;
  let repTot = 0;
  for (const it of items) {
    const m = (Number(it.qty) || 0) * (Number(it.price) || 0);
    if (it.tipo_gasto === 'repuesto') repTot += m;
    else moTot += m;
  }
  const desgloseGasto = moTot > 0 && repTot > 0
    ? ` (MO $${Math.round(moTot * 100) / 100} + Rep. Prov. $${Math.round(repTot * 100) / 100})`
    : repTot > 0 && moTot === 0
      ? ' (Rep. Proveedor)'
      : '';
  const trTxt = trabajos.length > 0 ? ` · ${trabajos.slice(0, 3).join(', ')}` : '';
  return `SERVICIO ${srvCode}${facTxt}${eqTxt}${desgloseGasto}${trTxt}`.slice(0, 240);
}

/**
 * Resuelve el desglose de equipos/reparaciones de CUALQUIER cuenta por pagar:
 * 1) Si tiene `equipos_desglose` explícito en `cuentas`, lo usa.
 * 2) Si está enlazada a un `ServicioRecord`, usa los renglones de ese servicio.
 * 3) Si tiene `machinery_id` o `vehicle_id` directo en `cuentas` (o en su requerimiento), lo usa.
 * 4) Si es histórica con texto libre (como las facturas de Emilio), detecta el equipo y sub-renglones.
 */
export function resolverDesgloseMaquinasDeCuenta(
  c: Cuenta,
  ctx: {
    servicios?: ReadonlyArray<ServicioRecord>;
    machinery?: ReadonlyArray<MaquinariaMin>;
    vehicles?: ReadonlyArray<VehiculoMin>;
    reqMachineryId?: string | null;
    reqVehicleId?: string | null;
  },
): CuentaEquipoDesglose[] {
  const montoCta = r2(Number(c.monto) || 0);
  const machinery = ctx.machinery ?? [];
  const vehicles = ctx.vehicles ?? [];
  const servicios = ctx.servicios ?? [];

  // 1. Desglose explícito guardado en la propia cuenta
  if (Array.isArray(c.equipos_desglose) && c.equipos_desglose.length > 0) {
    const suma = c.equipos_desglose.reduce((s, d) => s + (Number(d.monto_usd) || 0), 0);
    if (suma > 0 && Math.abs(suma - montoCta) > 0.02 && montoCta > 0) {
      let ac = 0;
      return c.equipos_desglose.map((d, i, arr) => {
        const val = i === arr.length - 1 ? r2(montoCta - ac) : r2(((Number(d.monto_usd) || 0) / suma) * montoCta);
        ac = r2(ac + val);
        return { ...d, monto_usd: Math.max(0, val) };
      });
    }
    return c.equipos_desglose;
  }

  // 2. Servicio vinculado (índice O(1) por FK / documento + RegExp precompilados)
  let srvVinc: ServicioRecord | undefined;
  if (c.tipo === 'por_pagar' && servicios.length > 0) {
    const sIdx = getServiciosPreIndex(servicios);
    if (c.servicio_id) {
      srvVinc = sIdx.byId.get(c.servicio_id);
    }
    if (!srvVinc) {
      const docUp = String(c.documento ?? '').trim().toUpperCase();
      if (docUp) srvVinc = sIdx.byCodeUpper.get(docUp);
      if (!srvVinc) {
        const conceptoUp = String(c.concepto ?? '').toUpperCase();
        // Si ni el documento ni el concepto contienen el prefijo de ningún código de servicio (ej. "SRV"),
        // ningún RegExp de servicio puede coincidir: evita evaluar N expresiones regulares en cuentas REQ-####.
        const puedeTenerCodigoSrv = sIdx.prefixes.some(
          (pref) => (docUp && docUp.includes(pref)) || (conceptoUp && conceptoUp.includes(pref)),
        );
        if (puedeTenerCodigoSrv) {
          const tokens = `${docUp} ${conceptoUp}`.match(/[A-Z0-9]+(?:-[A-Z0-9]+)+/g);
          if (tokens) {
            for (const tok of tokens) {
              const direct = sIdx.byCodeUpper.get(tok);
              if (direct) {
                srvVinc = direct;
                break;
              }
            }
          }
          if (!srvVinc) {
            for (const { srv, rx } of sIdx.matchers) {
              if ((docUp && rx.test(docUp)) || (conceptoUp && rx.test(conceptoUp))) {
                srvVinc = srv;
                break;
              }
            }
          }
        }
      }
    }
  }
  if (srvVinc && Array.isArray(srvVinc.items) && srvVinc.items.length > 0) {
    return construirDesgloseEquiposDeServicio(srvVinc.items, montoCta, srvVinc.numero_factura ?? c.documento);
  }

  // 3. Máquina o vehículo directo en la cuenta o en el requerimiento vinculado
  const machId = c.machinery_id || ctx.reqMachineryId || null;
  const vehId = c.vehicle_id || ctx.reqVehicleId || null;
  const subRenglones = extraerRenglonesDeConceptoLibre(c.concepto, montoCta);

  if (machId) {
    const mHit = machinery.length > 0 ? getMachineryPreIndex(machinery).byId.get(machId) : undefined;
    const label = mHit ? mHit.label : 'MAQUINARIA ASIGNADA · Placa: SIN PLACA';
    const placa = mHit ? mHit.placa : 'SIN PLACA';
    return (subRenglones.length ? subRenglones : [{ detalle: c.concepto, sistema: 'SERVICIO GENERAL', tipoGasto: 'mano_obra' as const, montoUsd: montoCta }]).map((sr) => ({
      destino_tipo: 'maquinaria',
      machinery_id: machId,
      vehicle_id: null,
      equipo_label: label,
      placa,
      sistema: sr.sistema,
      tipo_gasto: c.inventory_requirement_id ? 'repuesto' : sr.tipoGasto,
      detalle: sr.detalle,
      monto_usd: sr.montoUsd,
      factura_nro: c.documento || null,
    }));
  }

  if (vehId) {
    const vHit = vehicles.length > 0 ? getVehiclesPreIndex(vehicles).byId.get(vehId) : undefined;
    const label = vHit ? vHit.label : 'VEHÍCULO ASIGNADO · Placa: SIN PLACA';
    const placa = vHit ? vHit.placa : 'SIN PLACA';
    return (subRenglones.length ? subRenglones : [{ detalle: c.concepto, sistema: 'SERVICIO GENERAL', tipoGasto: 'mano_obra' as const, montoUsd: montoCta }]).map((sr) => ({
      destino_tipo: 'vehiculo',
      machinery_id: null,
      vehicle_id: vehId,
      equipo_label: label,
      placa,
      sistema: sr.sistema,
      tipo_gasto: c.inventory_requirement_id ? 'repuesto' : sr.tipoGasto,
      detalle: sr.detalle,
      monto_usd: sr.montoUsd,
      factura_nro: c.documento || null,
    }));
  }

  // 4. Detección inteligente en texto libre (histórico como Emilio)
  const detectado = detectarEquipoEnTextoLibre(`${c.concepto || ''} ${c.nota || ''}`, machinery, vehicles);
  if (detectado) {
    return (subRenglones.length ? subRenglones : [{ detalle: c.concepto, sistema: 'SERVICIO GENERAL', tipoGasto: 'mano_obra' as const, montoUsd: montoCta }]).map((sr) => ({
      destino_tipo: detectado.destino_tipo,
      machinery_id: detectado.machinery_id,
      vehicle_id: detectado.vehicle_id,
      equipo_label: detectado.equipo_label,
      placa: detectado.placa,
      sistema: sr.sistema,
      tipo_gasto: c.inventory_requirement_id ? 'repuesto' : sr.tipoGasto,
      detalle: sr.detalle,
      monto_usd: sr.montoUsd,
      factura_nro: c.documento || null,
    }));
  }

  return [];
}
