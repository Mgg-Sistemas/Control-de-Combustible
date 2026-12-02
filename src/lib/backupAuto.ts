// ============================================================================
// 📧 RESPALDO AUTOMÁTICO POR CORREO Y BÓVEDA PRIVADA — Lógica pura
// ============================================================================
// Helpers puros (sin red ni React) para:
//   - Validar y normalizar correos destinatarios.
//   - Seleccionar días de la semana y hora en Caracas (UTC-4).
//   - Decidir si el cron debe ejecutarse en la ventana actual.
//   - Formatear tamaños y estados del historial de respaldos.
// ============================================================================

export interface BackupScheduleConfig {
  id: number;
  enabled: boolean;
  emails: string[];
  days_of_week: number[]; // 0 = Dom, 1 = Lun, ..., 6 = Sáb
  hour_caracas: number; // 0..23
  minute_caracas: number; // 0..59
  keep_last: number;
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface BackupRunRecord {
  id: string;
  started_at: string;
  finished_at: string | null;
  trigger_kind: 'cron' | 'manual_test' | string;
  triggered_by: string | null;
  status: 'running' | 'sent' | 'stored_no_email' | 'partial' | 'error' | string;
  tablas_ok: number;
  tablas_fallidas: string[];
  total_filas: number;
  bytes_sql: number;
  bytes_gz: number;
  storage_path: string | null;
  emails_sent_to: string[];
  error_message: string | null;
}

export const DIAS_SEMANA_RESPALDO: Array<{ id: number; corto: string; largo: string }> = [
  { id: 1, corto: 'Lun', largo: 'Lunes' },
  { id: 2, corto: 'Mar', largo: 'Martes' },
  { id: 3, corto: 'Mié', largo: 'Miércoles' },
  { id: 4, corto: 'Jue', largo: 'Jueves' },
  { id: 5, corto: 'Vie', largo: 'Viernes' },
  { id: 6, corto: 'Sáb', largo: 'Sábado' },
  { id: 0, corto: 'Dom', largo: 'Domingo' },
];

export const HORAS_PREDEFINIDAS_RESPALDO: Array<{ hour: number; minute: number; label: string }> = [
  { hour: 2, minute: 0, label: '02:00 a. m.' },
  { hour: 5, minute: 0, label: '05:00 a. m.' },
  { hour: 6, minute: 0, label: '06:00 a. m.' },
  { hour: 12, minute: 0, label: '12:00 m.' },
  { hour: 18, minute: 0, label: '06:00 p. m.' },
  { hour: 22, minute: 0, label: '10:00 p. m.' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

/** Separa y valida una lista de correos escritos por el usuario (comas, espacios, ; o saltos). */
export function parsearCorreosDestino(raw: string): { validos: string[]; invalidos: string[] } {
  const tokens = String(raw ?? '')
    .split(/[\s,;]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const seen = new Set<string>();
  const validos: string[] = [];
  const invalidos: string[] = [];

  for (const tk of tokens) {
    if (seen.has(tk)) continue;
    seen.add(tk);
    if (EMAIL_RE.test(tk)) validos.push(tk);
    else invalidos.push(tk);
  }
  return { validos, invalidos };
}

/** Alterna un día de la semana (0..6) conservando orden Lun..Dom. */
export function toggleDiaRespaldo(dias: number[], diaId: number): number[] {
  const set = new Set((dias ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6));
  if (set.has(diaId)) set.delete(diaId);
  else set.add(diaId);
  return DIAS_SEMANA_RESPALDO.map((d) => d.id).filter((id) => set.has(id));
}

/** Obtiene fecha, día de la semana y hora actual en Caracas (UTC-4 fijo). */
export function caracasAhora(now: Date = new Date()): {
  isoDate: string;
  dayOfWeek: number;
  hour: number;
  minute: number;
  label: string;
} {
  const caracasMs = now.getTime() - 4 * 60 * 60 * 1000;
  const d = new Date(caracasMs);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = d.getUTCHours();
  const mi = d.getUTCMinutes();
  return {
    isoDate: `${yyyy}-${mm}-${dd}`,
    dayOfWeek: d.getUTCDay(),
    hour: hh,
    minute: mi,
    label: `${dd}/${mm}/${yyyy} ${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')}`,
  };
}

/** Decide si el cron automático debe disparar un respaldo en este momento (hora de Caracas). */
export function debeEjecutarCronRespaldo(
  cfg: Pick<BackupScheduleConfig, 'enabled' | 'days_of_week' | 'hour_caracas' | 'minute_caracas'>,
  now: Date = new Date(),
  ultimoCronIsoDateCaracas?: string | null,
): { run: boolean; reason: string; isoDateCaracas: string } {
  const ccs = caracasAhora(now);
  if (!cfg.enabled) {
    return { run: false, reason: 'Respaldo automático desactivado.', isoDateCaracas: ccs.isoDate };
  }
  const dias = Array.isArray(cfg.days_of_week) ? cfg.days_of_week : [];
  if (!dias.includes(ccs.dayOfWeek)) {
    return { run: false, reason: 'Hoy no es un día programado.', isoDateCaracas: ccs.isoDate };
  }
  const ahoraMin = ccs.hour * 60 + ccs.minute;
  const progMin = (Number(cfg.hour_caracas) || 0) * 60 + (Number(cfg.minute_caracas) || 0);
  if (ahoraMin < progMin) {
    return { run: false, reason: 'Aún no llega la hora programada en Caracas.', isoDateCaracas: ccs.isoDate };
  }
  if (ultimoCronIsoDateCaracas && ultimoCronIsoDateCaracas === ccs.isoDate) {
    return { run: false, reason: 'Ya se ejecutó el respaldo automático de hoy.', isoDateCaracas: ccs.isoDate };
  }
  return { run: true, reason: 'Ventana válida para ejecutar respaldo.', isoDateCaracas: ccs.isoDate };
}

export function formatearTamanoBytes(bytes?: number | null): string {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatearHora12(hour: number, minute: number): string {
  const h24 = Math.max(0, Math.min(23, Number(hour) || 0));
  const min = Math.max(0, Math.min(59, Number(minute) || 0));
  const suf = h24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${suf}`;
}

export function etiquetaEstadoRespaldo(status?: string | null): {
  icono: string;
  texto: string;
  tono: 'success' | 'warning' | 'danger' | 'info';
} {
  switch (status) {
    case 'sent':
      return { icono: '✅', texto: 'Enviado al correo', tono: 'success' };
    case 'stored_no_email':
      return { icono: '📦', texto: 'Guardado en bóveda (falta llave de correo)', tono: 'warning' };
    case 'partial':
      return { icono: '⚠️', texto: 'Completado con tablas parciales', tono: 'warning' };
    case 'running':
      return { icono: '⏳', texto: 'Generando respaldo…', tono: 'info' };
    case 'error':
      return { icono: '❌', texto: 'Error al generar/enviar', tono: 'danger' };
    default:
      return { icono: 'ℹ️', texto: String(status || 'Desconocido'), tono: 'info' };
  }
}
