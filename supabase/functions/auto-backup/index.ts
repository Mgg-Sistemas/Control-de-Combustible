// ============================================================================
// Edge Function: auto-backup
// Genera respaldo completo .sql comprimido (.sql.gz) de todas las tablas de
// negocio, lo guarda en el bucket privado `backups-privados` (conservando los
// últimos `keep_last` respaldos), genera un enlace firmado de 7 días y lo envía
// por correo (vía Gmail SMTP con `GMAIL_USER`/`GMAIL_APP_PASSWORD` o vía Resend)
// según la programación en `backup_schedule_config` o bajo demanda desde Ajustes.
// ============================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const BUCKET = 'backups-privados';
const MAX_EMAIL_ATTACHMENT_BYTES = 18 * 1024 * 1024; // 18 MB (límite seguro para Gmail/Resend)
const TABLAS_EXCLUIDAS = ['audit_log', 'sesiones_usuario', 'backup_runs'];
const TABLAS_CON_BASE64_PESADO = ['actas_recepcion', 'informes_archivos', 'staff_pay_item_docs'];
const FILAS_POR_INSERT = 200;
const MAX_CARACTERES_POR_INSERT = 512_000;
const PAGINA_POR_DEFECTO = 1000;
const TABLAS_PAGINA_CHICA: Record<string, number> = {
  // En producción cada fila de actas_recepcion pesa ~3 MB (fotos/firmas en datos jsonb):
  // pedir lotes grandes corta por statement_timeout o agota la RAM (HTTP 546).
  actas_recepcion: 1,
  informes_archivos: 3,
  staff_pay_item_docs: 3,
  tique_config: 5,
  employee_commitment_acts: 10,
  reportes_personalizados_historial: 20,
  control_closures: 25,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function esTablaDeRespaldoViejo(t: string): boolean {
  return /^_?(backup|bkp|bk|respaldo|rls_backup|permisos_backup)[_-]|[_-](backup|bkp|respaldo)[_-]\d{6,8}/i.test(
    String(t ?? ''),
  );
}

function seRespalda(t: string): boolean {
  return !!t && !TABLAS_EXCLUIDAS.includes(t) && !esTablaDeRespaldoViejo(t);
}

function ident(v: string): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

function valorSql(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
  if (Array.isArray(v) || typeof v === 'object') {
    return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(v).replace(/'/g, "''")}'`;
}

function columnasDe(filas: Record<string, unknown>[]): string[] {
  const cols: string[] = [];
  const vistas = new Set<string>();
  for (const f of filas) {
    if (!f || typeof f !== 'object') continue;
    for (const k of Object.keys(f)) {
      if (!vistas.has(k)) {
        vistas.add(k);
        cols.push(k);
      }
    }
  }
  return cols;
}

function insertsDeTabla(tabla: string, filas: Record<string, unknown>[]): string {
  if (!filas || !filas.length) return `-- ${tabla}: 0 filas\n`;
  const cols = columnasDe(filas);
  if (!cols.length) return `-- ${tabla}: sin columnas\n`;
  const encabezado = `INSERT INTO public.${ident(tabla)} (${cols.map(ident).join(', ')}) VALUES\n`;
  const bloques: string[] = [`-- ── ${tabla} (${filas.length} fila${filas.length === 1 ? '' : 's'}) ──`];

  let lote: string[] = [];
  let charsLote = encabezado.length;

  const vaciar = () => {
    if (!lote.length) return;
    bloques.push(`${encabezado}${lote.join(',\n')}\nON CONFLICT DO NOTHING;`);
    lote = [];
    charsLote = encabezado.length;
  };

  for (const f of filas) {
    const tupla = `  (${cols.map((c) => valorSql(f[c])).join(', ')})`;
    const excedeFilas = lote.length >= FILAS_POR_INSERT;
    const excedeTamano = lote.length > 0 && charsLote + tupla.length + 2 > MAX_CARACTERES_POR_INSERT;
    if (excedeFilas || excedeTamano) vaciar();
    lote.push(tupla);
    charsLote += tupla.length + 2;
  }
  vaciar();

  return bloques.join('\n\n') + '\n';
}

function siguienteTamanoPagina(actual: number): number | null {
  if (actual > 50) return 50;
  if (actual > 5) return 5;
  if (actual > 1) return 1;
  return null;
}

function esErrorPorPesoOTiempo(motivo: string): boolean {
  if (/permission denied|42501|42P01|does not exist/i.test(motivo)) return false;
  return /timeout|tardó más de|canceling statement|fetch|network|aborted|502|503|504|payload|memory|too large|json/i.test(
    motivo,
  );
}

async function paginarTablaStream(
  admin: ReturnType<typeof createClient>,
  tabla: string,
  onLote: (filas: Record<string, unknown>[], esPrimero: boolean) => Promise<void>,
): Promise<number> {
  let lote = TABLAS_PAGINA_CHICA[tabla] ?? PAGINA_POR_DEFECTO;
  let desde = 0;
  let total = 0;
  let esPrimero = true;
  const maxFilas = 1_000_000;

  while (desde < maxFilas) {
    const { data, error } = await admin
      .from(tabla)
      .select('*')
      .range(desde, desde + lote - 1);

    if (error) {
      const msg = String(error.message ?? error);
      const menor = siguienteTamanoPagina(lote);
      if (menor !== null && esErrorPorPesoOTiempo(msg)) {
        lote = menor;
        continue;
      }
      throw new Error(msg);
    }

    const filas = (data ?? []) as Record<string, unknown>[];
    if (filas.length > 0) {
      await onLote(filas, esPrimero);
      esPrimero = false;
      total += filas.length;
    }
    if (filas.length < lote) break;
    desde += filas.length;
  }
  return total;
}

function caracasAhora(now: Date = new Date()) {
  const d = new Date(now.getTime() - 4 * 60 * 60 * 1000);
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
    stamp: `${yyyy}-${mm}-${dd}_${String(hh).padStart(2, '0')}${String(mi).padStart(2, '0')}`,
    human: `${dd}/${mm}/${yyyy} ${String(hh).padStart(2, '0')}:${String(mi).padStart(2, '0')} (Caracas)`,
  };
}

async function gzipText(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function b64Utf8(text: string): string {
  return toBase64(new TextEncoder().encode(text));
}

function wrapBase64(b64: string, width = 76): string {
  const out: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    out.push(b64.slice(i, i + width));
  }
  return out.join('\r\n');
}

async function enviarPorGmailSmtp(opts: {
  user: string;
  appPassword: string;
  to: string[];
  subject: string;
  html: string;
  attachment?: { filename: string; content: Uint8Array } | null;
}): Promise<void> {
  const conn = await Deno.connectTls({ hostname: 'smtp.gmail.com', port: 465 });
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  let buf = '';

  const readLine = async (): Promise<string> => {
    while (true) {
      const idx = buf.indexOf('\n');
      if (idx >= 0) {
        const line = buf.slice(0, idx + 1);
        buf = buf.slice(idx + 1);
        return line.replace(/\r?\n$/, '');
      }
      const chunk = new Uint8Array(4096);
      const n = await conn.read(chunk);
      if (n === null) throw new Error('Conexión SMTP cerrada inesperadamente por Gmail.');
      buf += dec.decode(chunk.subarray(0, n));
    }
  };

  const readReply = async (expectedPrefix: string): Promise<string> => {
    const lines: string[] = [];
    while (true) {
      const line = await readLine();
      lines.push(line);
      // En SMTP, las líneas intermedias llevan '-' tras el código de 3 dígitos; la última lleva ' '.
      if (line.length >= 4 && line[3] === ' ') break;
    }
    const last = lines[lines.length - 1] || '';
    if (!last.startsWith(expectedPrefix)) {
      throw new Error(`Gmail SMTP respondió: ${lines.join(' | ')}`);
    }
    return lines.join('\n');
  };

  const sendCmd = async (cmd: string, expectedPrefix: string) => {
    await conn.write(enc.encode(`${cmd}\r\n`));
    return await readReply(expectedPrefix);
  };

  try {
    await readReply('220');
    await sendCmd('EHLO soslaguaira.com', '250');
    await sendCmd('AUTH LOGIN', '334');
    await sendCmd(b64Utf8(opts.user), '334');
    await sendCmd(b64Utf8(opts.appPassword.replace(/\s+/g, '')), '235');
    await sendCmd(`MAIL FROM:<${opts.user}>`, '250');
    for (const rcpt of opts.to) {
      await sendCmd(`RCPT TO:<${rcpt}>`, '250');
    }
    await sendCmd('DATA', '354');

    const boundary = `----=_SOS_Backup_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const headers = [
      `From: "Respaldos SOS La Guaira" <${opts.user}>`,
      `To: ${opts.to.join(', ')}`,
      `Subject: =?UTF-8?B?${b64Utf8(opts.subject)}?=`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(b64Utf8(opts.html)),
      '',
    ];

    if (opts.attachment) {
      headers.push(
        `--${boundary}`,
        `Content-Type: application/gzip; name="${opts.attachment.filename}"`,
        `Content-Disposition: attachment; filename="${opts.attachment.filename}"`,
        'Content-Transfer-Encoding: base64',
        '',
        wrapBase64(toBase64(opts.attachment.content)),
        '',
      );
    }

    headers.push(`--${boundary}--`, '');
    // Dot-stuffing por si acaso alguna línea empieza con '.'
    const bodyRaw = headers
      .join('\r\n')
      .replace(/\r\n\./g, '\r\n..');
    await conn.write(enc.encode(`${bodyRaw}\r\n.\r\n`));
    await readReply('250');
    await sendCmd('QUIT', '221').catch(() => '');
  } finally {
    try {
      conn.close();
    } catch {
      // ignorar
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const cronSecret = Deno.env.get('BACKUP_CRON_SECRET') ?? '';
  const resendKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const resendFrom = Deno.env.get('BACKUP_FROM_EMAIL') || 'Respaldos SOS La Guaira <onboarding@resend.dev>';
  const gmailUser = (Deno.env.get('GMAIL_USER') ?? '').trim();
  const gmailAppPassword = (Deno.env.get('GMAIL_APP_PASSWORD') ?? '').trim();

  const admin = createClient(url, service);

  try {
    const reqCronSecret = req.headers.get('x-cron-secret') ?? '';
    const isCron = Boolean(cronSecret && reqCronSecret && reqCronSecret === cronSecret);

    let callerId: string | null = null;
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) ?? {};
    } catch {
      body = {};
    }

    if (!isCron) {
      const authHeader = req.headers.get('Authorization') ?? '';
      const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
      const { data: who } = await caller.auth.getUser();
      if (!who?.user) return json({ error: 'No autenticado' }, 401);
      callerId = who.user.id;
      const { data: prof } = await admin.from('profiles').select('role').eq('id', callerId).maybeSingle();
      if (prof?.role !== 'admin') {
        return json({ error: 'Solo un administrador puede ejecutar o descargar respaldos automáticos.' }, 403);
      }
    }

    const action = String(body.action ?? (isCron ? 'cron' : 'run_now'));

    // Acción rápida: firmar descarga de un respaldo guardado en la bóveda privada
    if (action === 'signed_url') {
      const storagePath = String(body.storage_path ?? '').trim();
      if (!storagePath || storagePath.includes('..')) {
        return json({ error: 'Ruta de respaldo inválida.' }, 400);
      }
      const { data: signed, error: signErr } = await admin.storage
        .from(BUCKET)
        .createSignedUrl(storagePath, 3600);
      if (signErr || !signed?.signedUrl) {
        return json({ error: signErr?.message || 'No se pudo generar el enlace de descarga.' }, 400);
      }
      return json({ signedUrl: signed.signedUrl });
    }

    // Acción rápida: eliminar un respaldo del historial y su archivo en la bóveda privada
    if (action === 'delete_run') {
      const runIdDel = String(body.run_id ?? '').trim();
      if (!runIdDel) return json({ error: 'Falta el ID del respaldo a eliminar.' }, 400);

      const { data: rowExist, error: readErr } = await admin
        .from('backup_runs')
        .select('id, storage_path')
        .eq('id', runIdDel)
        .maybeSingle();
      if (readErr) return json({ error: readErr.message }, 400);
      if (!rowExist) return json({ error: 'El respaldo ya no existe.' }, 404);

      if (rowExist.storage_path) {
        await admin.storage.from(BUCKET).remove([String(rowExist.storage_path)]);
      }
      const { error: delErr } = await admin.from('backup_runs').delete().eq('id', runIdDel);
      if (delErr) return json({ error: delErr.message }, 400);
      return json({ ok: true, deletedId: runIdDel });
    }

    // Acción: disparar el respaldo completo en GitHub Actions (evita HTTP 546 en Edge Functions)
    if (action === 'run_now') {
      const ghToken = (Deno.env.get('GH_BACKUP_TOKEN') ?? '').trim();
      const ghRepo = (Deno.env.get('GH_BACKUP_REPO') ?? 'Mgg-Sistemas/Control-de-Combustible').trim();
      const ghWorkflow = (Deno.env.get('GH_BACKUP_WORKFLOW') ?? 'auto-backup.yml').trim();
      if (!ghToken) {
        return json(
          {
            error:
              'Falta configurar el secreto GH_BACKUP_TOKEN en Supabase (Edge Functions → Secrets) para lanzar el respaldo desde este botón.',
          },
          400,
        );
      }
      const dispRes = await fetch(
        `https://api.github.com/repos/${ghRepo}/actions/workflows/${ghWorkflow}/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${ghToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'sos-la-guaira-auto-backup',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main', inputs: { force: 'true' } }),
        },
      );
      if (!dispRes.ok) {
        const errTxt = (await dispRes.text().catch(() => '')).slice(0, 220);
        return json(
          {
            error: `GitHub rechazó iniciar el respaldo (HTTP ${dispRes.status}). Revisa que GH_BACKUP_TOKEN tenga permiso Actions: Read and write.${errTxt ? ` Detalle: ${errTxt}` : ''}`,
          },
          502,
        );
      }
      return json({
        ok: true,
        dispatched: true,
        emailSent: false,
        emailNote:
          '🚀 Respaldo iniciado en segundo plano. Tardará ~2-3 minutos en completarse, guardarse en la bóveda privada y enviarse al correo configurado.',
      });
    }

    // Limpiar ejecuciones colgadas ('running' de hace más de 4 minutos) para no bloquear ni confundir
    const corteColgado = new Date(Date.now() - 4 * 60 * 1000).toISOString();
    await admin
      .from('backup_runs')
      .update({
        finished_at: new Date().toISOString(),
        status: 'error',
        error_message: 'Ejecución interrumpida por tiempo máximo del servidor.',
      })
      .eq('status', 'running')
      .lt('started_at', corteColgado);

    // Leer configuración actual
    const { data: cfg } = await admin
      .from('backup_schedule_config')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    const ccs = caracasAhora(new Date());

    if (isCron) {
      if (!cfg?.enabled) {
        return json({ skipped: true, reason: 'Respaldo automático desactivado.' });
      }
      const dias: number[] = Array.isArray(cfg.days_of_week) ? cfg.days_of_week : [];
      if (!dias.includes(ccs.dayOfWeek)) {
        return json({ skipped: true, reason: `Hoy (${ccs.isoDate}) no está en los días programados.` });
      }
      const ahoraMin = ccs.hour * 60 + ccs.minute;
      const progMin = (Number(cfg.hour_caracas) || 0) * 60 + (Number(cfg.minute_caracas) || 0);
      if (ahoraMin < progMin) {
        return json({ skipped: true, reason: 'Aún no llega la hora programada en Caracas.' });
      }

      // Evitar doble ejecución en el mismo día de Caracas (ventana desde 00:00 Caracas = 04:00 UTC)
      const inicioDiaUtc = `${ccs.isoDate}T04:00:00.000Z`;
      const { data: yaCorrio } = await admin
        .from('backup_runs')
        .select('id, status')
        .eq('trigger_kind', 'cron')
        .gte('started_at', inicioDiaUtc)
        .in('status', ['sent', 'stored_no_email', 'partial', 'running'])
        .limit(1);
      if (yaCorrio && yaCorrio.length > 0) {
        return json({ skipped: true, reason: 'Ya existe un respaldo automático ejecutado hoy.' });
      }
    }

    // Registrar inicio de ejecución
    const triggerKind = isCron ? 'cron' : 'manual_test';
    const { data: runRow, error: insRunErr } = await admin
      .from('backup_runs')
      .insert({
        trigger_kind: triggerKind,
        triggered_by: callerId,
        status: 'running',
      })
      .select('id')
      .single();

    if (insRunErr || !runRow?.id) {
      return json({ error: insRunErr?.message || 'No se pudo iniciar el registro de respaldo.' }, 500);
    }
    const runId = runRow.id as string;

    try {
      // 1) Obtener lista dinámica de tablas (función exclusiva para service_role)
      const { data: tablasData, error: tabErr } = await admin.rpc('tablas_para_respaldo_servidor');
      if (tabErr) throw new Error(`No se pudo consultar tablas_para_respaldo_servidor: ${tabErr.message}`);
      const tablasRaw = ((tablasData ?? []) as { tabla: string }[]).map((r) => r.tabla).filter(seRespalda);
      if (tablasRaw.length === 0) {
        throw new Error('La lista de tablas devolvió 0 tablas; se canceló para no generar un respaldo vacío.');
      }
      // Tablas normales primero y las con adjuntos base64 pesados al final.
      const tablas = [
        ...tablasRaw.filter((t) => !TABLAS_CON_BASE64_PESADO.includes(t)),
        ...tablasRaw.filter((t) => TABLAS_CON_BASE64_PESADO.includes(t)),
      ];

      let totalFilas = 0;
      let tablasOk = 0;
      const tablasFallidas: string[] = [];

      const conTope = <T,>(p: Promise<T>, ms: number, label: string): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`tardó más de ${Math.round(ms / 1000)}s (${label})`)), ms);
          p.then(
            (v) => {
              clearTimeout(timer);
              resolve(v);
            },
            (err) => {
              clearTimeout(timer);
              reject(err);
            },
          );
        });

      // Compresión en streaming: evita acumular 215k+ filas en RAM (HTTP 546 WORKER_LIMIT).
      const enc = new TextEncoder();
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      const gzChunks: Uint8Array[] = [];
      let bytesSql = 0;
      let bytesGz = 0;

      const readerPromise = (async () => {
        const reader = cs.readable.getReader();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            gzChunks.push(value);
            bytesGz += value.byteLength;
          }
        }
      })();

      const escribirTexto = async (txt: string) => {
        const buf = enc.encode(txt);
        bytesSql += buf.byteLength;
        await writer.write(buf);
      };

      const cabecera = [
        '-- ============================================================================',
        '-- Control de Combustible · SOS La Guaira — Respaldo automático .SQL',
        `-- Generado (Caracas): ${ccs.human}`,
        `-- Tablas previstas: ${tablas.length}`,
        '-- ============================================================================',
        'BEGIN;',
        '',
      ].join('\n');
      await escribirTexto(cabecera);

      // Procesar 1 tabla a la vez y liberar cada lote tras comprimirlo en el stream.
      for (const t of tablas) {
        try {
          let totalTabla = 0;
          await conTope(
            paginarTablaStream(admin, t, async (loteFilas, esPrimero) => {
              if (esPrimero) {
                await escribirTexto(`\n-- ── ${t} ──\n`);
              }
              await escribirTexto(insertsDeTabla(t, loteFilas) + '\n');
              totalTabla += loteFilas.length;
            }),
            25_000,
            t,
          );
          if (totalTabla === 0) {
            await escribirTexto(`\n-- ${t}: 0 filas\n`);
          } else {
            await escribirTexto(`-- ${t}: total ${totalTabla} fila(s)\n`);
          }
          totalFilas += totalTabla;
          tablasOk += 1;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          tablasFallidas.push(`${t}: ${msg}`);
          await escribirTexto(`\n-- ❌ ${t}: NO SE PUDO RESPALDAR (${msg})\n`);
        }
      }

      const resumenPie = [
        '',
        `-- Tablas respaldadas: ${tablasOk}/${tablas.length} · Filas: ${totalFilas}`,
        tablasFallidas.length > 0
          ? `-- ⚠️ TABLAS FALLIDAS (${tablasFallidas.length}): ${tablasFallidas.join(' | ')}`
          : '-- ✅ Estado: COMPLETO (0 tablas fallidas)',
        'COMMIT;',
        '',
      ].join('\n');
      await escribirTexto(resumenPie);
      await writer.close();
      await readerPromise;

      const gzBytes = new Uint8Array(bytesGz);
      let pos = 0;
      for (const ch of gzChunks) {
        gzBytes.set(ch, pos);
        pos += ch.byteLength;
      }
      gzChunks.length = 0;

      // 2) Guardar en bóveda privada de Supabase Storage
      const filename = `respaldo-sos-${ccs.stamp}.sql.gz`;
      const storagePath = `auto/${filename}`;
      const { error: upErr } = await admin.storage
        .from(BUCKET)
        .upload(storagePath, gzBytes, {
          contentType: 'application/gzip',
          upsert: true,
        });
      if (upErr) throw new Error(`No se pudo guardar en Storage (${BUCKET}): ${upErr.message}`);

      // 3) Mantener solo los últimos `keep_last` respaldos en la bóveda
      const keepLast = Math.max(1, Math.min(60, Number(cfg?.keep_last) || 10));
      const { data: existentes } = await admin.storage
        .from(BUCKET)
        .list('auto', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
      if (existentes && existentes.length > keepLast) {
        const borrar = existentes.slice(keepLast).map((f) => `auto/${f.name}`);
        await admin.storage.from(BUCKET).remove(borrar);
      }

      // 4) Generar enlace firmado temporal de 7 días
      const { data: signed } = await admin.storage
        .from(BUCKET)
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
      const signedUrl = signed?.signedUrl ?? null;

      // 5) Enviar por correo si hay destinatarios y RESEND_API_KEY configurado
      const destinatarios: string[] = Array.isArray(body.test_emails) && body.test_emails.length > 0
        ? body.test_emails.map(String)
        : Array.isArray(cfg?.emails)
          ? cfg.emails.map(String)
          : [];

      let finalStatus = tablasFallidas.length > 0 ? 'partial' : 'stored_no_email';
      let emailNote = '';
      const emailsSentTo: string[] = [];

      if (destinatarios.length === 0) {
        emailNote = 'Respaldo guardado en bóveda privada; no hay correos destinatarios configurados.';
      } else if (!gmailUser && !gmailAppPassword && !resendKey) {
        emailNote = 'Respaldo guardado en bóveda privada; falta configurar GMAIL_USER + GMAIL_APP_PASSWORD (o RESEND_API_KEY) en Supabase para enviar correos.';
      } else {
        const adjuntoIncluido = bytesGz <= MAX_EMAIL_ATTACHMENT_BYTES;
        const subjectMail = `${tablasFallidas.length ? '⚠️' : '✅'} Respaldo SOS La Guaira · ${ccs.isoDate} (${totalFilas.toLocaleString('es-VE')} filas)`;
        const htmlBody = `
          <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0">
            <h2 style="margin:0 0 8px;color:#0f172a">🛡️ Respaldo de Base de Datos — SOS La Guaira</h2>
            <p style="color:#475569;font-size:14px;margin:0 0 16px">Generado el <b>${ccs.human}</b>.</p>
            <div style="background:#fff;padding:14px;border-radius:8px;border:1px solid #cbd5e1;font-size:13px;color:#1e293b">
              <p style="margin:4px 0"><b>Estado:</b> ${tablasFallidas.length ? `⚠️ Parcial (${tablasFallidas.length} tabla(s) con error)` : '✅ Completo (0 fallos)'}</p>
              <p style="margin:4px 0"><b>Tablas respaldadas:</b> ${tablasOk} de ${tablas.length}</p>
              <p style="margin:4px 0"><b>Total de filas:</b> ${totalFilas.toLocaleString('es-VE')}</p>
              <p style="margin:4px 0"><b>Tamaño:</b> ${fmtBytes(bytesGz)} comprimido (${fmtBytes(bytesSql)} sin comprimir)</p>
              ${adjuntoIncluido ? '<p style="margin:6px 0 0;color:#047857"><b>📎 El archivo .sql.gz va adjunto en este correo.</b></p>' : '<p style="margin:6px 0 0;color:#b45309">Por su tamaño (&gt;18 MB), descárgalo de forma segura con el botón de abajo.</p>'}
            </div>
            ${signedUrl ? `<p style="margin:18px 0"><a href="${signedUrl}" style="display:inline-block;background:#0284c7;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:700;font-size:14px">⬇️ Descargar respaldo (.sql.gz)</a></p><p style="color:#64748b;font-size:12px">Enlace privado válido por 7 días.</p>` : ''}
          </div>
        `;

        if (gmailUser && gmailAppPassword) {
          try {
            await enviarPorGmailSmtp({
              user: gmailUser,
              appPassword: gmailAppPassword,
              to: destinatarios,
              subject: subjectMail,
              html: htmlBody,
              attachment: adjuntoIncluido ? { filename, content: gzBytes } : null,
            });
            finalStatus = tablasFallidas.length > 0 ? 'partial' : 'sent';
            emailsSentTo.push(...destinatarios);
            emailNote = `Correo enviado desde ${gmailUser} a ${destinatarios.join(', ')}.`;
          } catch (eSmtp) {
            const errTxt = eSmtp instanceof Error ? eSmtp.message : String(eSmtp);
            finalStatus = 'error';
            emailNote = `Respaldo guardado en bóveda, pero falló el envío por Gmail (${gmailUser}): ${errTxt}`;
          }
        } else if (resendKey) {
          const payloadResend: Record<string, unknown> = {
            from: resendFrom,
            to: destinatarios,
            subject: subjectMail,
            html: htmlBody,
          };
          if (adjuntoIncluido) {
            payloadResend.attachments = [
              {
                filename,
                content: toBase64(gzBytes),
              },
            ];
          }

          const respMail = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payloadResend),
          });

          if (!respMail.ok) {
            const errTxt = await respMail.text();
            finalStatus = 'error';
            emailNote = `Respaldo guardado en bóveda, pero falló el envío de correo: ${errTxt}`;
          } else {
            finalStatus = tablasFallidas.length > 0 ? 'partial' : 'sent';
            emailsSentTo.push(...destinatarios);
            emailNote = `Correo enviado a ${destinatarios.join(', ')}.`;
          }
        } else {
          emailNote = 'Respaldo guardado en bóveda privada; falta configurar GMAIL_APP_PASSWORD para enviar desde sistemamgg2@gmail.com.';
        }
      }

      const { data: runFinal } = await admin
        .from('backup_runs')
        .update({
          finished_at: new Date().toISOString(),
          status: finalStatus,
          tablas_ok: tablasOk,
          tablas_fallidas: tablasFallidas,
          total_filas: totalFilas,
          bytes_sql: bytesSql,
          bytes_gz: bytesGz,
          storage_path: storagePath,
          emails_sent_to: emailsSentTo,
          error_message: emailNote || null,
        })
        .eq('id', runId)
        .select('*')
        .single();

      return json({
        ok: true,
        run: runFinal,
        signedUrl,
        emailSent: emailsSentTo.length > 0,
        emailNote,
      });
    } catch (eRun) {
      const errMsg = eRun instanceof Error ? eRun.message : String(eRun);
      await admin
        .from('backup_runs')
        .update({
          finished_at: new Date().toISOString(),
          status: 'error',
          error_message: errMsg,
        })
        .eq('id', runId);
      return json({ error: errMsg }, 500);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
