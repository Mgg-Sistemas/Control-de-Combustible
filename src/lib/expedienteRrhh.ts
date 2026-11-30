// EXPEDIENTE INTEGRAL DE RRHH (ALINEADO CON MINERAL Y GOLDEN TOUCH · 30-nov-2026)
//
// Lógica pura (sin red ni React Native) para gestionar todo lo que Mineral (MGG) y
// Golden Touch capturan en el expediente del trabajador sin alterar el flujo rápido:
// 1. Identificación extra: RIF personal, País de nacimiento, Teléfono habitación y Vigencia del carnet.
// 2. Métodos de pago múltiples: Pago Móvil (Bs), Transferencia (Bs), Binance (USDT) y Red TRC20 (USDT).
// 3. Salud en 3 estados (Sin indicar / No / Sí): Alergias y Enfermedades (limpia detalle al pasar a No).
// 4. Nivel académico oficial (códigos 01..07) + Título obtenido + Último trabajo (empresa, cargo, duración, sueldo).
// 5. Dirección exacta desglosada y Vivienda (condición, tipo, tiempo residiendo, municipio, parroquia, zona postal).
// 6. Soportes digitales del expediente: Cédula, RIF, CV, Tipiaje, Informe médico y Otros documentos (sin DELETE físico).
// 7. Detector de Cumpleañeros del día (hora de Caracas).

import { leerNumero } from './numeros';
import { onlyDigits } from './text';

export const PREFIX_EXPEDIENTE_RRHH = '__expediente_rrhh__:';

// ── 1. Grado de instrucción (alineado con MGG / catálogo bancario 01..07) ──
export type GradoInstruccionRrhh =
  | ''
  | 'ninguno'
  | 'primaria'
  | 'bachiller'
  | 'tecnico_medio'
  | 'tsu'
  | 'universitario'
  | 'postgrado'
  | 'doctorado';

export const GRADOS_INSTRUCCION_RRHH: readonly {
  key: Exclude<GradoInstruccionRrhh, ''>;
  label: string;
  codigo: string;
}[] = [
  { key: 'ninguno', label: 'Sin estudios formales', codigo: '' },
  { key: 'primaria', label: 'Primaria', codigo: '01' },
  { key: 'bachiller', label: 'Bachiller', codigo: '02' },
  { key: 'tecnico_medio', label: 'Técnico medio', codigo: '03' },
  { key: 'tsu', label: 'TSU', codigo: '04' },
  { key: 'universitario', label: 'Universitario', codigo: '05' },
  { key: 'postgrado', label: 'Postgrado / Maestría', codigo: '06' },
  { key: 'doctorado', label: 'Doctorado', codigo: '07' },
];

export function etiquetaGradoInstruccionRrhh(g?: string | null): string {
  const k = String(g ?? '').trim().toLowerCase();
  const item = GRADOS_INSTRUCCION_RRHH.find((x) => x.key === k);
  if (!item) return '';
  return item.codigo ? `${item.codigo} · ${item.label}` : item.label;
}

// ── 2. Vivienda y Domicilio detallado ──
export type CondicionInmuebleRrhh = '' | 'propia' | 'alquilada' | 'familiar' | 'prestada';
export type TipoViviendaRrhh = '' | 'casa' | 'quinta' | 'apartamento' | 'rancho' | 'barraca' | 'anexo';

export const CONDICIONES_INMUEBLE_RRHH: readonly { key: Exclude<CondicionInmuebleRrhh, ''>; label: string }[] = [
  { key: 'propia', label: 'Propia' },
  { key: 'alquilada', label: 'Alquilada' },
  { key: 'familiar', label: 'De un familiar' },
  { key: 'prestada', label: 'Prestada / Otra' },
];

export const TIPOS_VIVIENDA_RRHH: readonly { key: Exclude<TipoViviendaRrhh, ''>; label: string }[] = [
  { key: 'casa', label: 'Casa' },
  { key: 'apartamento', label: 'Apartamento' },
  { key: 'quinta', label: 'Quinta' },
  { key: 'rancho', label: 'Rancho' },
  { key: 'barraca', label: 'Barraca' },
  { key: 'anexo', label: 'Anexo / Habitación' },
];

export interface DomicilioExactoRrhh {
  calleAvenida: string;
  casaEdificio: string;
  pisoNivel: string;
  numeroInmueble: string;
  puntoReferencia: string;
  region: string;
  estado: string;
  ciudad: string;
  municipio: string;
  parroquia: string;
  zonaPostal: string;
  condicionInmueble: CondicionInmuebleRrhh;
  tipoVivienda: TipoViviendaRrhh;
  tiempoResidencia: string;
}

export const DOMICILIO_VACIO_RRHH: DomicilioExactoRrhh = {
  calleAvenida: '',
  casaEdificio: '',
  pisoNivel: '',
  numeroInmueble: '',
  puntoReferencia: '',
  region: '',
  estado: '',
  ciudad: '',
  municipio: '',
  parroquia: '',
  zonaPostal: '',
  condicionInmueble: '',
  tipoVivienda: '',
  tiempoResidencia: '',
};

/** Arma una dirección legible en una sola línea a partir de los campos detallados. */
export function componerDireccionCompleta(d?: Partial<DomicilioExactoRrhh> | null): string {
  if (!d) return '';
  const partes = [
    d.calleAvenida?.trim(),
    d.casaEdificio?.trim(),
    d.pisoNivel?.trim() ? `PISO/NIVEL ${d.pisoNivel.trim()}` : '',
    d.numeroInmueble?.trim() ? `N° ${d.numeroInmueble.trim()}` : '',
    d.puntoReferencia?.trim() ? `(REF: ${d.puntoReferencia.trim()})` : '',
    d.parroquia?.trim() ? `PQ. ${d.parroquia.trim()}` : '',
    d.municipio?.trim() ? `MUN. ${d.municipio.trim()}` : '',
  ].filter(Boolean);
  return partes.join(', ');
}

// ── 3. Métodos de pago (Pago Móvil, Transferencia, Binance, TRC20) ──
export type TipoMetodoPagoRrhh = 'pago_movil' | 'transferencia' | 'binance' | 'trc20';

export interface MetodoPagoRrhh {
  id: string;
  tipo: TipoMetodoPagoRrhh;
  banco?: string;
  telefono?: string;
  cedula?: string;
  cuenta?: string;
  tipoCuenta?: 'corriente' | 'ahorro';
  titular?: string;
  binanceUsuario?: string;
  trc20Direccion?: string;
  principal?: boolean;
}

export const TIPOS_METODO_PAGO_RRHH: readonly {
  tipo: TipoMetodoPagoRrhh;
  label: string;
  moneda: 'Bs' | 'USDT';
  icono: string;
}[] = [
  { tipo: 'pago_movil', label: 'Pago Móvil', moneda: 'Bs', icono: '📱' },
  { tipo: 'transferencia', label: 'Transferencia', moneda: 'Bs', icono: '🏦' },
  { tipo: 'binance', label: 'Binance', moneda: 'USDT', icono: '🟡' },
  { tipo: 'trc20', label: 'Red TRC20 (TRON)', moneda: 'USDT', icono: '🔗' },
];

export function telefonoPagoMovilValido(t?: string | null): boolean {
  let d = onlyDigits(String(t ?? ''));
  if (d.startsWith('58') && d.length === 12) d = `0${d.slice(2)}`;
  return /^04(12|14|16|24|26|22)\d{7}$/.test(d);
}

export function direccionTronValida(dir?: string | null): boolean {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(String(dir ?? '').trim());
}

export function validarMetodoPagoRrhh(m: MetodoPagoRrhh): string | null {
  if (m.tipo === 'pago_movil') {
    if (!m.banco?.trim()) return 'Selecciona el banco del Pago Móvil.';
    if (!telefonoPagoMovilValido(m.telefono)) return 'El teléfono de Pago Móvil debe tener formato 04xx-xxxxxxx.';
    if (!m.cedula?.trim()) return 'Indica la cédula asociada al Pago Móvil.';
    return null;
  }
  if (m.tipo === 'transferencia') {
    if (!m.banco?.trim()) return 'Selecciona el banco de la cuenta.';
    const d = onlyDigits(m.cuenta ?? '');
    if (d.length !== 20) return 'El número de cuenta bancaria debe tener exactamente 20 dígitos.';
    const prefijo = m.banco.trim().slice(0, 4);
    if (/^\d{4}$/.test(prefijo) && !d.startsWith(prefijo)) {
      return `La cuenta debe comenzar por ${prefijo} (código del banco elegido).`;
    }
    if (!m.titular?.trim()) return 'Indica el nombre del titular de la cuenta.';
    if (!m.cedula?.trim()) return 'Indica la cédula o RIF del titular.';
    return null;
  }
  if (m.tipo === 'binance') {
    return m.binanceUsuario?.trim() ? null : 'Indica el correo, usuario o Binance ID.';
  }
  if (m.tipo === 'trc20') {
    return direccionTronValida(m.trc20Direccion)
      ? null
      : 'La dirección USDT TRC20 debe empezar por "T" y tener 34 caracteres exactos.';
  }
  return null;
}

export function formatearMetodoPagoParaCopiar(m: MetodoPagoRrhh): string {
  if (m.tipo === 'pago_movil') {
    return [
      '📱 PAGO MÓVIL (Bs)',
      m.banco ? `Banco: ${m.banco}` : '',
      m.telefono ? `Teléfono: ${m.telefono}` : '',
      m.cedula ? `C.I.: ${m.cedula}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (m.tipo === 'transferencia') {
    return [
      '🏦 TRANSFERENCIA (Bs)',
      m.banco ? `Banco: ${m.banco}` : '',
      m.cuenta ? `Cuenta: ${onlyDigits(m.cuenta)}` : '',
      m.tipoCuenta ? `Tipo: ${m.tipoCuenta === 'ahorro' ? 'Ahorro' : 'Corriente'}` : '',
      m.titular ? `Titular: ${m.titular}` : '',
      m.cedula ? `C.I./RIF: ${m.cedula}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }
  if (m.tipo === 'binance') {
    return `🟡 BINANCE (USDT)\nUsuario / ID: ${m.binanceUsuario ?? ''}`;
  }
  return `🔗 USDT RED TRC20 (TRON)\nDirección: ${m.trc20Direccion ?? ''}`;
}

// ── 4. Salud (3 estados: null = Sin indicar · false = No · true = Sí) ──
export type RespuestaSaludRrhh = boolean | null;

export interface SaludEmpleadoRrhh {
  tieneAlergias: RespuestaSaludRrhh;
  alergiasDetalle: string;
  tieneEnfermedad: RespuestaSaludRrhh;
  enfermedadDetalle: string;
}

export const SALUD_VACIA_RRHH: SaludEmpleadoRrhh = {
  tieneAlergias: null,
  alergiasDetalle: '',
  tieneEnfermedad: null,
  enfermedadDetalle: '',
};

export function normalizarSaludRrhh(raw?: Partial<SaludEmpleadoRrhh> | null): SaludEmpleadoRrhh {
  const tieneAl =
    raw?.tieneAlergias === true ? true : raw?.tieneAlergias === false ? false : null;
  const tieneEnf =
    raw?.tieneEnfermedad === true ? true : raw?.tieneEnfermedad === false ? false : null;
  return {
    tieneAlergias: tieneAl,
    alergiasDetalle: tieneAl === true ? String(raw?.alergiasDetalle ?? '').trim().slice(0, 300) : '',
    tieneEnfermedad: tieneEnf,
    enfermedadDetalle: tieneEnf === true ? String(raw?.enfermedadDetalle ?? '').trim().slice(0, 300) : '',
  };
}

export function textoCondicionSalud(tiene: RespuestaSaludRrhh, detalle?: string | null): string {
  if (tiene === null || tiene === undefined) return 'Sin indicar';
  if (tiene === false) return 'No';
  const det = String(detalle ?? '').trim();
  return det ? `Sí · ${det}` : 'Sí (sin detallar)';
}

// ── 5. Último trabajo ──
export interface UltimoTrabajoRrhh {
  empresa: string;
  cargo: string;
  duracion: string;
  sueldo: number | null;
  moneda: 'USD' | 'Bs';
}

export const ULTIMO_TRABAJO_VACIO_RRHH: UltimoTrabajoRrhh = {
  empresa: '',
  cargo: '',
  duracion: '',
  sueldo: null,
  moneda: 'USD',
};

// ── 6. Soportes digitales del expediente (sin borrado físico: `anulado = true`) ──
export type TipoSoporteFijoRrhh = 'cedula' | 'rif' | 'cv' | 'tipiaje' | 'informe_medico';
export type TipoSoporteExpedienteRrhh = TipoSoporteFijoRrhh | 'otro';

export interface SoporteExpedienteRrhh {
  id: string;
  tipo: TipoSoporteExpedienteRrhh;
  etiqueta: string;
  nombreArchivo: string;
  url: string;
  kind: 'image' | 'pdf';
  fecha: string;
  subidoPor?: string;
  anulado?: boolean;
  anuladoAt?: string;
}

export const DEFINICION_SOPORTES_FIJOS_RRHH: readonly {
  tipo: TipoSoporteFijoRrhh;
  label: string;
  corto: string;
  icono: string;
  ayuda: string;
  esBasico: boolean;
}[] = [
  { tipo: 'cedula', label: 'Copia de Cédula de Identidad', corto: 'Cédula', icono: '🪪', ayuda: 'Ampliada y legible (PDF o foto).', esBasico: true },
  { tipo: 'rif', label: 'Copia de RIF (SENIAT)', corto: 'RIF', icono: '🆔', ayuda: 'Comprobante digital vigente del SENIAT.', esBasico: true },
  { tipo: 'cv', label: 'Resumen Curricular (CV)', corto: 'CV', icono: '📄', ayuda: 'Síntesis curricular actualizada.', esBasico: true },
  { tipo: 'tipiaje', label: 'Soporte de Tipiaje Sanguíneo', corto: 'Tipiaje', icono: '🩸', ayuda: 'Resultado de grupo sanguíneo y factor RH.', esBasico: true },
  { tipo: 'informe_medico', label: 'Copia de Informe Médico', corto: 'Informe médico', icono: '🩺', ayuda: 'Respaldo médico si declaró alergia o enfermedad.', esBasico: false },
];

// ── 7. Estructura completa del Expediente RRHH por trabajador ──
export interface ExpedienteRrhhData {
  rif: string;
  paisNacimiento: string;
  telefonoHabitacion: string;
  carnetVence: string;
  gradoInstruccion: GradoInstruccionRrhh;
  gradosCursados: GradoInstruccionRrhh[];
  tituloObtenido: string;
  salud: SaludEmpleadoRrhh;
  ultimoTrabajo: UltimoTrabajoRrhh;
  domicilio: DomicilioExactoRrhh;
  metodosPago: MetodoPagoRrhh[];
  soportes: SoporteExpedienteRrhh[];
  updatedAt?: string;
  updatedBy?: string;
}

export type MapaExpedienteRrhh = Record<string, ExpedienteRrhhData>;

export function normalizarRifPersonal(raw?: unknown): string {
  const s = String(raw ?? '')
    .toUpperCase()
    .replace(/[^VEJGP0-9]/g, '');
  if (!s) return '';
  const m = s.match(/^([VEJGP])(\d{6,9})(\d)$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const m2 = String(raw ?? '').trim().toUpperCase();
  return m2.slice(0, 20);
}

export function normalizarExpedienteRrhh(raw?: unknown): ExpedienteRrhhData {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const strUp = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
  const strTrim = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();

  const gradoRaw = String(o.gradoInstruccion ?? '').trim().toLowerCase();
  const gradoValido = GRADOS_INSTRUCCION_RRHH.some((g) => g.key === gradoRaw)
    ? (gradoRaw as GradoInstruccionRrhh)
    : '';
  const gradosCursadosRaw = Array.isArray(o.gradosCursados) ? o.gradosCursados : [];
  const gradosCursados = gradosCursadosRaw
    .map((x) => String(x ?? '').trim().toLowerCase())
    .filter((x): x is GradoInstruccionRrhh => GRADOS_INSTRUCCION_RRHH.some((g) => g.key === x));

  const utRaw = o.ultimoTrabajo && typeof o.ultimoTrabajo === 'object'
    ? (o.ultimoTrabajo as Record<string, unknown>)
    : {};
  const sueldoNum =
    utRaw.sueldo === null || utRaw.sueldo === undefined || utRaw.sueldo === ''
      ? null
      : leerNumero(utRaw.sueldo as string | number);

  const domRaw = o.domicilio && typeof o.domicilio === 'object'
    ? (o.domicilio as Record<string, unknown>)
    : {};
  const condRaw = String(domRaw.condicionInmueble ?? '').toLowerCase();
  const condicionInmueble: CondicionInmuebleRrhh =
    CONDICIONES_INMUEBLE_RRHH.some((c) => c.key === condRaw)
      ? (condRaw as CondicionInmuebleRrhh)
      : '';
  const tipoVivRaw = String(domRaw.tipoVivienda ?? '').toLowerCase();
  const tipoVivienda: TipoViviendaRrhh =
    TIPOS_VIVIENDA_RRHH.some((t) => t.key === tipoVivRaw)
      ? (tipoVivRaw as TipoViviendaRrhh)
      : '';

  const metodosRaw = Array.isArray(o.metodosPago) ? o.metodosPago : [];
  const metodosPago: MetodoPagoRrhh[] = metodosRaw
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, i) => {
      const tipo: TipoMetodoPagoRrhh =
        m.tipo === 'pago_movil' || m.tipo === 'transferencia' || m.tipo === 'binance' || m.tipo === 'trc20'
          ? m.tipo
          : 'pago_movil';
      return {
        id: String(m.id || `mp-${i}`),
        tipo,
        ...(m.banco ? { banco: strTrim(m.banco) } : {}),
        ...(m.telefono ? { telefono: strTrim(m.telefono) } : {}),
        ...(m.cedula ? { cedula: strUp(m.cedula) } : {}),
        ...(m.cuenta ? { cuenta: onlyDigits(String(m.cuenta)) } : {}),
        ...(m.tipoCuenta === 'ahorro' || m.tipoCuenta === 'corriente' ? { tipoCuenta: m.tipoCuenta } : {}),
        ...(m.titular ? { titular: strUp(m.titular) } : {}),
        ...(m.binanceUsuario ? { binanceUsuario: strTrim(m.binanceUsuario) } : {}),
        ...(m.trc20Direccion ? { trc20Direccion: strTrim(m.trc20Direccion) } : {}),
        ...(m.principal ? { principal: true } : {}),
      };
    });

  const soportesRaw = Array.isArray(o.soportes) ? o.soportes : [];
  const soportes: SoporteExpedienteRrhh[] = soportesRaw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && (s as Record<string, unknown>).url))
    .map((s, i) => {
      const t = String(s.tipo ?? 'otro');
      const tipo: TipoSoporteExpedienteRrhh =
        t === 'cedula' || t === 'rif' || t === 'cv' || t === 'tipiaje' || t === 'informe_medico'
          ? t
          : 'otro';
      return {
        id: String(s.id || `sop-${i}`),
        tipo,
        etiqueta: strTrim(s.etiqueta) || DEFINICION_SOPORTES_FIJOS_RRHH.find((d) => d.tipo === tipo)?.label || 'Documento adjunto',
        nombreArchivo: strTrim(s.nombreArchivo) || 'documento',
        url: strTrim(s.url),
        kind: s.kind === 'pdf' ? 'pdf' : 'image',
        fecha: String(s.fecha ?? '').slice(0, 10),
        ...(s.subidoPor ? { subidoPor: strTrim(s.subidoPor) } : {}),
        ...(s.anulado ? { anulado: true } : {}),
        ...(s.anuladoAt ? { anuladoAt: String(s.anuladoAt) } : {}),
      };
    });

  const carnetVenceRaw = String(o.carnetVence ?? '').trim().slice(0, 10);
  const carnetVence = /^\d{4}-\d{2}-\d{2}$/.test(carnetVenceRaw) ? carnetVenceRaw : '';

  return {
    rif: normalizarRifPersonal(o.rif),
    paisNacimiento: strUp(o.paisNacimiento),
    telefonoHabitacion: strTrim(o.telefonoHabitacion),
    carnetVence,
    gradoInstruccion: gradoValido,
    gradosCursados,
    tituloObtenido: gradoValido && gradoValido !== 'ninguno' ? strUp(o.tituloObtenido) : '',
    salud: normalizarSaludRrhh(o.salud as Partial<SaludEmpleadoRrhh> | undefined),
    ultimoTrabajo: {
      empresa: strUp(utRaw.empresa),
      cargo: strUp(utRaw.cargo),
      duracion: strUp(utRaw.duracion),
      sueldo: sueldoNum !== null && Number.isFinite(sueldoNum) && sueldoNum >= 0 ? Math.round(sueldoNum * 100) / 100 : null,
      moneda: utRaw.moneda === 'Bs' ? 'Bs' : 'USD',
    },
    domicilio: {
      calleAvenida: strUp(domRaw.calleAvenida),
      casaEdificio: strUp(domRaw.casaEdificio),
      pisoNivel: strUp(domRaw.pisoNivel),
      numeroInmueble: strUp(domRaw.numeroInmueble),
      puntoReferencia: strUp(domRaw.puntoReferencia),
      region: strUp(domRaw.region),
      estado: strUp(domRaw.estado),
      ciudad: strUp(domRaw.ciudad),
      municipio: strUp(domRaw.municipio),
      parroquia: strUp(domRaw.parroquia),
      zonaPostal: strUp(domRaw.zonaPostal),
      condicionInmueble,
      tipoVivienda,
      tiempoResidencia: strUp(domRaw.tiempoResidencia),
    },
    metodosPago,
    soportes,
    ...(o.updatedAt ? { updatedAt: String(o.updatedAt) } : {}),
    ...(o.updatedBy ? { updatedBy: strTrim(o.updatedBy) } : {}),
  };
}

export function soportesActivosExpediente(exp?: ExpedienteRrhhData | null): SoporteExpedienteRrhh[] {
  if (!exp) return [];
  return (exp.soportes ?? []).filter((s) => !s.anulado);
}

/** Cuenta cuántos de los 4 recaudos básicos (Cédula, RIF, CV, Tipiaje) están cargados. */
export function resumenRecaudosExpediente(exp?: ExpedienteRrhhData | null): {
  cargadosBasicos: number;
  totalBasicos: number;
  totalActivos: number;
  faltantesBasicos: string[];
} {
  const activos = soportesActivosExpediente(exp);
  const tiposPresentes = new Set<string>(activos.map((s) => s.tipo));
  const basicos = DEFINICION_SOPORTES_FIJOS_RRHH.filter((d) => d.esBasico);
  const faltantes = basicos.filter((b) => !tiposPresentes.has(b.tipo)).map((b) => b.corto);
  return {
    cargadosBasicos: basicos.length - faltantes.length,
    totalBasicos: basicos.length,
    totalActivos: activos.length,
    faltantesBasicos: faltantes,
  };
}

export function estadoVigenciaCarnet(
  carnetVence?: string | null,
  hoyIso?: string
): { estado: 'sin_fecha' | 'vigente' | 'por_vencer' | 'vencido'; etiqueta: string } {
  const v = String(carnetVence ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { estado: 'sin_fecha', etiqueta: '' };
  let ref = String(hoyIso ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ref)) {
    try {
      ref = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
    } catch {
      ref = new Date().toISOString().slice(0, 10);
    }
  }
  const [vy, vm, vd] = v.split('-').map(Number);
  const dmy = `${String(vd).padStart(2, '0')}/${String(vm).padStart(2, '0')}/${vy}`;
  if (v < ref) return { estado: 'vencido', etiqueta: `Vencido (${dmy})` };
  const msDiff = Date.UTC(vy, vm - 1, vd) - new Date(`${ref}T00:00:00Z`).getTime();
  const dias = Math.round(msDiff / 86400000);
  if (dias <= 30) return { estado: 'por_vencer', etiqueta: `Vence pronto (${dmy})` };
  return { estado: 'vigente', etiqueta: dmy };
}

export function leerExpedienteRrhhEmpleado(
  emp?: { id?: string | null; expediente_rrhh?: unknown } | null,
  mapa?: MapaExpedienteRrhh | null
): ExpedienteRrhhData {
  if (emp?.expediente_rrhh && typeof emp.expediente_rrhh === 'object') {
    return normalizarExpedienteRrhh(emp.expediente_rrhh);
  }
  const id = String(emp?.id ?? '').trim();
  if (id && mapa && mapa[id]) {
    return normalizarExpedienteRrhh(mapa[id]);
  }
  return normalizarExpedienteRrhh({});
}

/** Detecta qué empleados activos cumplen años hoy en la zona horaria de Caracas. */
export function obtenerCumpleanerosHoy<
  T extends {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    birth_date?: string | null;
    cargo?: string | null;
    status?: string | null;
  }
>(empleados: readonly T[], hoyIso?: string): (T & { edadCumplida: number | null })[] {
  let ref = String(hoyIso ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ref)) {
    try {
      ref = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Caracas' }).format(new Date());
    } catch {
      ref = new Date().toISOString().slice(0, 10);
    }
  }
  const [ry, rm, rd] = ref.split('-').map(Number);
  const out: (T & { edadCumplida: number | null })[] = [];

  for (const e of empleados ?? []) {
    const st = String(e?.status ?? 'activo').trim().toLowerCase();
    if (st === 'inactivo' || st === 'suspendido') continue;
    const b = String(e?.birth_date ?? '').trim().slice(0, 10);
    const m = b.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) continue;
    const by = Number(m[1]);
    const bm = Number(m[2]);
    const bd = Number(m[3]);
    if (bm === rm && bd === rd) {
      const edad = ry - by;
      out.push({
        ...e,
        edadCumplida: edad >= 0 && edad <= 125 ? edad : null,
      });
    }
  }
  return out;
}

export function construirPayloadExpedienteEmpresa(
  employeeId: string,
  exp: ExpedienteRrhhData
): string {
  return `${PREFIX_EXPEDIENTE_RRHH}${String(employeeId).trim()}:${JSON.stringify(normalizarExpedienteRrhh(exp))}`;
}

export function extraerMapaExpedienteDeEmpresas(
  rows?: readonly { id?: string; name?: string | null }[] | null
): MapaExpedienteRrhh {
  const out: MapaExpedienteRrhh = {};
  if (!Array.isArray(rows)) return out;
  for (const r of rows) {
    const name = String(r?.name ?? '');
    if (!name.startsWith(PREFIX_EXPEDIENTE_RRHH)) continue;
    const resto = name.slice(PREFIX_EXPEDIENTE_RRHH.length);
    const idx = resto.indexOf(':');
    if (idx <= 0) continue;
    const empId = resto.slice(0, idx).trim();
    const jsonStr = resto.slice(idx + 1).trim();
    if (!empId || !jsonStr) continue;
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed && typeof parsed === 'object') {
        out[empId] = normalizarExpedienteRrhh(parsed);
      }
    } catch {}
  }
  return out;
}
