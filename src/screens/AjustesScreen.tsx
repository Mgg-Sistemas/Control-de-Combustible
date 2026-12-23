import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Screen, Card, SectionTitle } from '../components/ui';
import { useConfirm } from '../components/ConfirmProvider';
import { useToast } from '../components/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  BackupRunRecord,
  DIAS_SEMANA_RESPALDO,
  etiquetaEstadoRespaldo,
  formatearHora12,
  formatearTamanoBytes,
  HORAS_PREDEFINIDAS_RESPALDO,
  parsearCorreosDestino,
  toggleDiaRespaldo,
} from '../lib/backupAuto';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';

/**
 * AJUSTES — preferencias de la cuenta y del dispositivo, reunidas en un módulo
 * propio: apariencia (modo oscuro), seguridad (contraseña + huella/Face ID) y
 * cerrar sesión. Antes vivían al final de la pantalla "Más"; se separaron para
 * que "Más" sea solo el menú de módulos.
 */
export default function AjustesScreen() {
  const { signOut, session, configured, fullName, role } = useAuth();
  const { colors } = useTheme();
  const confirm = useConfirm();
  const toast = useToast();

  // ⭐ REGLA DE LA CASA (27-sep-2026, pedido explícito): UN ADMIN TIENE ACCESO A
  //    TODO. El respaldo estaba gateado SOLO por nombre propio, y un admin
  //    llamado de otra forma abría Ajustes y veía únicamente «Cerrar sesión»,
  //    como si el módulo estuviera roto. El rol manda; los nombres quedan solo
  //    para quien puede descargar sin ser admin (Antoni Vargas).
  const nfull = (fullName ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();
  const esSuperadmin = nfull.includes('ANTHONY') || nfull.includes('ANGELICA');
  // "frank vargas" también existe, por eso se exige ANTONI + VARGAS.
  const esAntoniVargas = nfull.includes('ANTONI') && nfull.includes('VARGAS');
  const puedeBackup = role === 'admin' || esSuperadmin || esAntoniVargas;
  const esAdmin = role === 'admin';

  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const doBackup = async () => {
    setBackupBusy(true); setBackupMsg('Preparando…');
    try {
      const { runBackup } = await import('../lib/backup');
      const res = await runBackup((name, i, total) => setBackupMsg(`Respaldando ${i}/${total}: ${name}…`));
      // ⚠️ SI ALGUNA TABLA FALLÓ, SE DICE CON SU NOMBRE. Un respaldo incompleto que
      //    parece completo es peor que uno que falla: nadie lo revisa hasta el día
      //    que hace falta restaurarlo.
      if (res.fallidas.length) {
        setBackupMsg(
          `⚠️ Respaldo descargado PERO INCOMPLETO: ${res.fallidas.length} tabla(s) no se pudieron leer `
          + `(${res.fallidas.map((f) => f.tabla).join(', ')}). Vuelve a generarlo antes de confiar en él. `
          + `Se llevó ${res.filas.toLocaleString('es-VE')} filas de ${res.tablas} tablas.`,
        );
        toast.error(`Respaldo INCOMPLETO: fallaron ${res.fallidas.length} tabla(s).`);
      } else {
        setBackupMsg(`✓ Respaldo .sql descargado: ${res.filas.toLocaleString('es-VE')} filas de ${res.tablas} tablas.`);
        toast.success('Respaldo descargado.');
      }
    } catch (e: any) {
      setBackupMsg(`❌ No se pudo generar el respaldo (${e?.message ?? 'revisa la conexión'}).`);
      toast.error('No se pudo generar el respaldo.');
    } finally {
      setBackupBusy(false);
    }
  };

  // ── Respaldo automático programado en servidor (por correo + bóveda privada) ──
  const [autoLoaded, setAutoLoaded] = useState(false);
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoEmailsText, setAutoEmailsText] = useState('');
  const [autoDays, setAutoDays] = useState<number[]>([1, 3, 5]);
  const [autoHour, setAutoHour] = useState(6);
  const [autoMinute, setAutoMinute] = useState(0);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoStatusMsg, setAutoStatusMsg] = useState<string | null>(null);
  const [autoRuns, setAutoRuns] = useState<BackupRunRecord[]>([]);
  const [downloadingPath, setDownloadingPath] = useState<string | null>(null);
  const [deletingRunId, setDeletingRunId] = useState<string | null>(null);

  const cargarAutoRespaldo = useCallback(async () => {
    if (!esAdmin) return;
    try {
      const [{ data: cfg }, { data: runs }] = await Promise.all([
        supabase.from('backup_schedule_config').select('*').eq('id', 1).maybeSingle(),
        supabase.from('backup_runs').select('*').order('started_at', { ascending: false }).limit(5),
      ]);
      if (cfg) {
        setAutoEnabled(Boolean(cfg.enabled));
        setAutoEmailsText(Array.isArray(cfg.emails) ? cfg.emails.join(', ') : '');
        setAutoDays(Array.isArray(cfg.days_of_week) ? cfg.days_of_week : [1, 3, 5]);
        setAutoHour(Number(cfg.hour_caracas ?? 6));
        setAutoMinute(Number(cfg.minute_caracas ?? 0));
      }
      if (Array.isArray(runs)) {
        setAutoRuns(runs as BackupRunRecord[]);
      }
      setAutoLoaded(true);
    } catch {
      // silencioso hasta que exista la tabla
    }
  }, [esAdmin]);

  useEffect(() => {
    cargarAutoRespaldo();
  }, [cargarAutoRespaldo]);

  const guardarProgramacion = async () => {
    const { validos, invalidos } = parsearCorreosDestino(autoEmailsText);
    if (invalidos.length > 0) {
      toast.error(`Revisa estos correos: ${invalidos.join(', ')}`);
      return;
    }
    if (autoEnabled && validos.length === 0) {
      toast.error('Escribe al menos un correo destinatario para activar el respaldo automático.');
      return;
    }
    if (autoEnabled && autoDays.length === 0) {
      toast.error('Elige al menos un día de la semana.');
      return;
    }

    setAutoSaving(true);
    setAutoStatusMsg(null);
    try {
      const { data: upd, error } = await supabase
        .from('backup_schedule_config')
        .update({
          enabled: autoEnabled,
          emails: validos,
          days_of_week: autoDays,
          hour_caracas: autoHour,
          minute_caracas: autoMinute,
          updated_by: session?.user?.id ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
        .select('id');

      if (error) throw error;
      if (!upd || upd.length === 0) {
        throw new Error('No tienes permisos de administrador para guardar la programación.');
      }
      setAutoEmailsText(validos.join(', '));
      setAutoStatusMsg(
        autoEnabled
          ? `✅ Programación guardada: ${validos.join(', ')} a las ${formatearHora12(autoHour, autoMinute)} (Caracas).`
          : '✅ Programación guardada (envío automático desactivado).',
      );
      toast.success('Programación de respaldo guardada.');
    } catch (e: any) {
      const msg = e?.message || 'No se pudo guardar la programación.';
      setAutoStatusMsg(`❌ ${msg}`);
      toast.error(msg);
    } finally {
      setAutoSaving(false);
    }
  };

  const ejecutarPruebaAutoRespaldo = async () => {
    const { validos, invalidos } = parsearCorreosDestino(autoEmailsText);
    if (invalidos.length > 0) {
      toast.error(`Revisa estos correos: ${invalidos.join(', ')}`);
      return;
    }
    setAutoRunning(true);
    setAutoStatusMsg('⏳ Iniciando respaldo completo en el servidor…');
    try {
      const { data, error } = await supabase.functions.invoke('auto-backup', {
        body: {
          action: 'run_now',
          test_emails: validos,
        },
      });
      if (error) {
        let detalle = error.message || 'No se pudo ejecutar el respaldo en el servidor.';
        const ctx: any = (error as any)?.context;
        if (ctx && typeof ctx.status === 'number' && ctx.status === 546) {
          detalle = 'El servidor se quedó sin memoria o CPU (HTTP 546) al armar el respaldo. Usa el respaldo manual de arriba o verifica el secreto GH_BACKUP_TOKEN en Supabase.';
        } else if (ctx && typeof ctx.text === 'function') {
          try {
            const raw = await ctx.text();
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (parsed?.error) detalle = String(parsed.error);
              } catch {
                detalle = raw.slice(0, 220);
              }
            }
          } catch {
            // conservar error.message
          }
        }
        throw new Error(detalle);
      }
      if (data?.error) throw new Error(String(data.error));

      const msg = data?.emailNote
        ? String(data.emailNote)
        : data?.dispatched
          ? '🚀 Respaldo iniciado en segundo plano. Tardará ~2-3 minutos y llegará al correo configurado.'
          : data?.emailSent
            ? `✅ Respaldo generado y enviado a ${validos.join(', ')}.`
            : '📦 Respaldo generado y guardado en la bóveda privada.';
      setAutoStatusMsg(msg);
      if (data?.dispatched) toast.success('Respaldo iniciado. Llegará al correo en ~2-3 min.');
      else if (data?.emailSent) toast.success('Respaldo enviado al correo.');
      else toast.success('Respaldo guardado en bóveda privada.');
      await cargarAutoRespaldo();
    } catch (e: any) {
      const msg = e?.message || 'Error al ejecutar respaldo en servidor.';
      setAutoStatusMsg(`❌ ${msg}`);
      toast.error(msg);
    } finally {
      setAutoRunning(false);
    }
  };

  const descargarRespaldoBoveda = async (storagePath: string) => {
    setDownloadingPath(storagePath);
    try {
      const { data, error } = await supabase.functions.invoke('auto-backup', {
        body: { action: 'signed_url', storage_path: storagePath },
      });
      if (error) throw new Error(error.message);
      if (data?.error || !data?.signedUrl) throw new Error(data?.error || 'No se pudo generar el enlace.');
      await Linking.openURL(String(data.signedUrl));
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo descargar el respaldo.');
    } finally {
      setDownloadingPath(null);
    }
  };

  const eliminarRespaldoBoveda = async (run: BackupRunRecord) => {
    const ok = await confirm({
      title: 'Eliminar respaldo del servidor',
      message: '¿Seguro que deseas eliminar este respaldo del historial y de la bóveda privada? Tus datos actuales del sistema no se tocan.',
      confirmText: '🗑️ Sí, eliminar',
      danger: true,
    });
    if (!ok) return;

    setDeletingRunId(run.id);
    try {
      const { data, error } = await supabase.functions.invoke('auto-backup', {
        body: { action: 'delete_run', run_id: run.id },
      });
      if (error) throw new Error(error.message || 'No se pudo eliminar el respaldo.');
      if (data?.error) throw new Error(String(data.error));
      setAutoRuns((prev) => prev.filter((x) => x.id !== run.id));
      toast.success('Respaldo eliminado de la bóveda.');
    } catch (e: any) {
      toast.error(e?.message || 'No se pudo eliminar el respaldo.');
    } finally {
      setDeletingRunId(null);
    }
  };

  return (
    <Screen>
      {/* Apariencia (modo oscuro) y Seguridad (contraseña + huella) viven SOLO en la
          tuerca ⚙️ del encabezado (HeaderSettings). Aquí quedan el respaldo y
          cerrar sesión, para no repetir las mismas opciones. */}
      {puedeBackup && Platform.OS === 'web' ? (
        <>
          <SectionTitle>Respaldo</SectionTitle>
          <Card>
            <Text style={{ fontWeight: '700', color: colors.text }}>Respaldo manual en esta computadora</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: spacing.sm }}>
              Descarga un archivo <Text style={{ fontWeight: '800' }}>.sql</Text> con los datos de TODAS las tablas
              (máquinas, jornadas, empleados, pagos, inventario, ventas, compras…), listo para volver a meterlo en
              Supabase. No trae el esquema ni la bitácora de auditoría. Tarda unos minutos: no cierres la pestaña.
              Acceso para administradores.
            </Text>
            <TouchableOpacity onPress={doBackup} disabled={backupBusy} style={{ backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', opacity: backupBusy ? 0.6 : 1 }}>
              <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>{backupBusy ? 'Generando…' : '⬇️ Descargar respaldo (.sql)'}</Text>
            </TouchableOpacity>
            {backupMsg ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>{backupMsg}</Text> : null}
          </Card>
        </>
      ) : null}

      {esAdmin ? (
        <>
          <View style={{ height: spacing.md }} />
          <SectionTitle>Respaldo automático por correo</SectionTitle>
          <Card>
            <Text style={{ fontWeight: '800', color: colors.text, fontSize: 14, marginBottom: 4 }}>
              📧 Envío automático programado y bóveda privada
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12.5, marginBottom: spacing.sm }}>
              El servidor genera automáticamente el archivo <Text style={{ fontWeight: '800' }}>.sql.gz</Text> comprimido,
              guarda una copia privada en la nube (últimos 10 respaldos) y lo envía a tu correo en los días y hora que elijas.
            </Text>

            <TouchableOpacity
              onPress={() => setAutoEnabled((v) => !v)}
              activeOpacity={0.8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: radius.md,
                backgroundColor: autoEnabled ? colors.successSoftBg : colors.surfaceAlt,
                borderWidth: 1,
                borderColor: autoEnabled ? colors.successSoftBorder : colors.border,
                marginBottom: spacing.sm,
              }}
            >
              <Text style={{ fontSize: 18 }}>{autoEnabled ? '☑️' : '⬜'}</Text>
              <Text style={{ color: autoEnabled ? colors.successSoftText : colors.text, fontWeight: '800', fontSize: 13 }}>
                {autoEnabled ? 'Envío automático ACTIVADO' : 'Envío automático DESACTIVADO'}
              </Text>
            </TouchableOpacity>

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
              Correo(s) destinatario(s) (separados por coma):
            </Text>
            <TextInput
              value={autoEmailsText}
              onChangeText={setAutoEmailsText}
              placeholder="ejemplo@gmail.com, otro@empresa.com"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={{
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.sm,
                paddingVertical: 8,
                color: colors.text,
                fontSize: 13,
                marginBottom: spacing.sm,
              }}
            />

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
              Días de la semana:
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
              {DIAS_SEMANA_RESPALDO.map((d) => {
                const on = autoDays.includes(d.id);
                return (
                  <TouchableOpacity
                    key={d.id}
                    onPress={() => setAutoDays((prev) => toggleDiaRespaldo(prev, d.id))}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surfaceAlt,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {d.corto}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
              Hora de envío (hora de Caracas):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md }}>
              {HORAS_PREDEFINIDAS_RESPALDO.map((h) => {
                const on = autoHour === h.hour && autoMinute === h.minute;
                return (
                  <TouchableOpacity
                    key={h.label}
                    onPress={() => {
                      setAutoHour(h.hour);
                      setAutoMinute(h.minute);
                    }}
                    style={{
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surfaceAlt,
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {h.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <TouchableOpacity
                onPress={guardarProgramacion}
                disabled={autoSaving || !autoLoaded}
                style={{
                  flex: 1,
                  minWidth: 160,
                  backgroundColor: colors.primary,
                  borderRadius: radius.md,
                  paddingVertical: 11,
                  alignItems: 'center',
                  opacity: autoSaving ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.primaryContrast, fontWeight: '800', fontSize: 13 }}>
                  {autoSaving ? 'Guardando…' : '💾 Guardar programación'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={ejecutarPruebaAutoRespaldo}
                disabled={autoRunning}
                style={{
                  flex: 1,
                  minWidth: 180,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: 11,
                  alignItems: 'center',
                  opacity: autoRunning ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '800', fontSize: 13 }}>
                  {autoRunning ? '⏳ Generando respaldo…' : '📧 Generar y enviar respaldo ahora'}
                </Text>
              </TouchableOpacity>
            </View>

            {autoStatusMsg ? (
              <Text style={{ color: colors.text, fontSize: 12, marginTop: spacing.sm, fontWeight: '600' }}>
                {autoStatusMsg}
              </Text>
            ) : null}

            {autoRuns.length > 0 ? (
              <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                  Últimos respaldos en servidor:
                </Text>
                {autoRuns.map((run) => {
                  const est = etiquetaEstadoRespaldo(run.status);
                  const fechaFmt = new Date(run.started_at).toLocaleString('es-VE', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <View
                      key={run.id}
                      style={{
                        backgroundColor: colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.sm,
                        padding: 8,
                        gap: 3,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12, flex: 1, minWidth: 180 }}>
                          {est.icono} {est.texto} · {fechaFmt}
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          {run.storage_path ? (
                            <TouchableOpacity
                              onPress={() => descargarRespaldoBoveda(run.storage_path!)}
                              disabled={downloadingPath === run.storage_path}
                              style={{
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.brand,
                                borderRadius: radius.pill,
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                              }}
                            >
                              <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>
                                {downloadingPath === run.storage_path ? '⏳…' : '⬇️ Descargar (.sql.gz)'}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => eliminarRespaldoBoveda(run)}
                            disabled={deletingRunId === run.id}
                            style={{
                              backgroundColor: colors.surface,
                              borderWidth: 1,
                              borderColor: colors.danger,
                              borderRadius: radius.pill,
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              opacity: deletingRunId === run.id ? 0.6 : 1,
                            }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11 }}>
                              {deletingRunId === run.id ? '⏳…' : '🗑️ Eliminar'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        {run.trigger_kind === 'cron' ? '⏰ Automático' : '🧪 Prueba manual'} · {run.tablas_ok} tablas · {(Number(run.total_filas) || 0).toLocaleString('es-VE')} filas · {formatearTamanoBytes(run.bytes_gz)} comprimido
                      </Text>
                      {run.error_message ? (
                        <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={2}>
                          {run.error_message}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}
          </Card>
        </>
      ) : null}

      <View style={{ height: spacing.lg }} />
      {configured && session ? (
        <TouchableOpacity onPress={signOut}>
          <Card style={{ alignItems: 'center' }}>
            <Text style={{ color: colors.danger, fontWeight: '700' }}>Cerrar sesión</Text>
          </Card>
        </TouchableOpacity>
      ) : null}
    </Screen>
  );
}
