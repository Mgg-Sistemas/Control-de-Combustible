// ============================================================================
// 🛡️ RESPALDO AUTOMÁTICO POR GITHUB ACTIONS (pg_dump nativo, SOLO LECTURA)
// ============================================================================
// Evita el límite HTTP 546 (CPU/RAM) de las Supabase Edge Functions al respaldar
// las 186+ tablas (215k+ filas) de producción.
//
// Garantías:
//   · SOLO LECTURA en Postgres (`pg_dump` con snapshot MVCC consistente).
//   · No modifica tablas de negocio, columnas ni políticas RLS.
//   · Lee la configuración editable desde `public.backup_schedule_config` (id=1).
//   · Sube el `.sql.gz` al bucket privado `backups-privados` y conserva los
//     últimos `keep_last` archivos.
//   · Registra el resultado en `public.backup_runs` para que se vea en Ajustes.
//   · Envía correo vía Gmail SMTP TLS (465) usando GMAIL_USER/GMAIL_APP_PASSWORD
//     (sin dependencias externas ni secretos en Git).
// ============================================================================
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

export const BUCKET_RESPALDOS = 'backups-privados';
export const MAX_EMAIL_ATTACHMENT_BYTES = 18 * 1024 * 1024; // 18 MB

// Tablas excluidas para no inflar el respaldo con bitácoras, sesiones efímeras o
// datos fijos de PostGIS. NUNCA se toca ni borra nada en la base de datos.
export const TABLAS_EXCLUIDAS_PATRONES = [
  'public.audit_log',
  'public.sesiones_usuario',
  'public.backup_runs',
  'public.spatial_ref_sys',
  'public.backup_*',
  'public._backup_*',
  'public.bkp_*',
  'public._bkp_*',
  'public.bk_*',
  'public._bk_*',
  'public.respaldo_*',
  'public._respaldo_*',
  'public.rls_backup_*',
  'public.permisos_backup_*',
];

export function construirArgsPgDump(dbUrl) {
  const args = [
    dbUrl,
    '--schema=public',
    '--no-owner',
    '--no-acl',
    '--format=plain',
  ];
  for (const pat of TABLAS_EXCLUIDAS_PATRONES) {
    args.push(`--exclude-table=${pat}`);
  }
  return args;
}

export function caracasAhora(now = new Date()) {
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

export function debeEjecutarRespaldo(cfg, now = new Date(), yaCorrioHoy = false, forceRun = false) {
  if (forceRun) return { run: true, reason: 'Ejecución manual solicitada.' };
  if (!cfg?.enabled) return { run: false, reason: 'Respaldo automático desactivado en Ajustes.' };
  const ccs = caracasAhora(now);
  const dias = Array.isArray(cfg.days_of_week) ? cfg.days_of_week : [];
  if (!dias.includes(ccs.dayOfWeek)) {
    return { run: false, reason: `Hoy (${ccs.isoDate}) no está en los días programados.` };
  }
  const ahoraMin = ccs.hour * 60 + ccs.minute;
  const progMin = (Number(cfg.hour_caracas) || 0) * 60 + (Number(cfg.minute_caracas) || 0);
  if (ahoraMin < progMin) {
    return { run: false, reason: `Aún no llega la hora programada (${String(cfg.hour_caracas).padStart(2, '0')}:${String(cfg.minute_caracas).padStart(2, '0')} Caracas).` };
  }
  if (yaCorrioHoy) {
    return { run: false, reason: `Ya existe un respaldo automático exitoso hoy (${ccs.isoDate}).` };
  }
  return { run: true, reason: 'Ventana válida para ejecutar respaldo.' };
}

export function fmtBytes(n) {
  const bytes = Number(n) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function wrapBase64(b64, width = 76) {
  const out = [];
  for (let i = 0; i < b64.length; i += width) {
    out.push(b64.slice(i, i + width));
  }
  return out.join('\r\n');
}

function b64Utf8(text) {
  return Buffer.from(String(text), 'utf8').toString('base64');
}

export function construirMensajeMime({ from, to, subject, html, attachment }) {
  const boundary = `----=_SOS_GH_Backup_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const lines = [
    `From: "Respaldos SOS La Guaira" <${from}>`,
    `To: ${to.join(', ')}`,
    `Subject: =?UTF-8?B?${b64Utf8(subject)}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(b64Utf8(html)),
    '',
  ];
  if (attachment) {
    lines.push(
      `--${boundary}`,
      `Content-Type: application/gzip; name="${attachment.filename}"`,
      `Content-Disposition: attachment; filename="${attachment.filename}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64(attachment.content.toString('base64')),
      '',
    );
  }
  lines.push(`--${boundary}--`, '');
  return lines.join('\r\n').replace(/\r\n\./g, '\r\n..');
}

function enviarPorGmailSmtp({ user, appPassword, to, subject, html, attachment }) {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });
    let buf = '';
    let espera = null;
    let cerrado = false;

    const terminar = (err) => {
      if (cerrado) return;
      cerrado = true;
      try { sock.end(); } catch { /* ignorar */ }
      if (err) reject(err);
      else resolve();
    };

    sock.on('error', (err) => terminar(err));
    sock.setTimeout(120_000, () => terminar(new Error('Tiempo de espera agotado en Gmail SMTP.')));

    sock.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      while (espera) {
        const idx = buf.indexOf('\n');
        if (idx < 0) return;
        const line = buf.slice(0, idx + 1).replace(/\r?\n$/, '');
        buf = buf.slice(idx + 1);
        espera.lines.push(line);
        if (line.length >= 4 && line[3] === ' ') {
          const done = espera;
          espera = null;
          done.resolve(done.lines);
        }
      }
    });

    const readReply = (expectedPrefix) =>
      new Promise((res, rej) => {
        const check = (lines) => {
          const last = lines[lines.length - 1] || '';
          if (!last.startsWith(expectedPrefix)) {
            rej(new Error(`Gmail SMTP respondió: ${lines.join(' | ')}`));
          } else {
            res(lines.join('\n'));
          }
        };
        const lines = [];
        espera = { lines, resolve: check };
        // Procesar si ya hay datos completos en el buffer
        while (espera) {
          const idx = buf.indexOf('\n');
          if (idx < 0) break;
          const line = buf.slice(0, idx + 1).replace(/\r?\n$/, '');
          buf = buf.slice(idx + 1);
          espera.lines.push(line);
          if (line.length >= 4 && line[3] === ' ') {
            const done = espera;
            espera = null;
            done.resolve(done.lines);
          }
        }
      });

    const sendCmd = async (cmd, expectedPrefix) => {
      sock.write(`${cmd}\r\n`);
      return readReply(expectedPrefix);
    };

    (async () => {
      await readReply('220');
      await sendCmd('EHLO soslaguaira.com', '250');
      await sendCmd('AUTH LOGIN', '334');
      await sendCmd(b64Utf8(user), '334');
      await sendCmd(b64Utf8(appPassword.replace(/\s+/g, '')), '235');
      await sendCmd(`MAIL FROM:<${user}>`, '250');
      for (const rcpt of to) {
        await sendCmd(`RCPT TO:<${rcpt}>`, '250');
      }
      await sendCmd('DATA', '354');
      const mime = construirMensajeMime({ from: user, to, subject, html, attachment });
      sock.write(`${mime}\r\n.\r\n`);
      await readReply('250');
      await sendCmd('QUIT', '221').catch(() => {});
      terminar();
    })().catch(terminar);
  });
}

async function sbRest(url, serviceKey, restPath, init = {}) {
  const res = await fetch(`${url}${restPath}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase API ${res.status} (${restPath}): ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}

function ejecutarPgDumpGzip(dbUrl, outPath) {
  return new Promise((resolve, reject) => {
    const args = construirArgsPgDump(dbUrl);
    const proc = spawn('pg_dump', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const gz = zlib.createGzip({ level: 6 });
    const out = fs.createWriteStream(outPath);

    let bytesSql = 0;
    let stderr = '';
    proc.stdout.on('data', (chunk) => {
      bytesSql += chunk.length;
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    let errSalida = null;
    proc.on('error', (e) => { errSalida = e; });
    gz.on('error', (e) => { errSalida = e; });
    out.on('error', (e) => { errSalida = e; });

    proc.stdout.pipe(gz).pipe(out);

    let procCerrado = false;
    let outCerrado = false;
    let exitCode = null;
    const revisarFin = () => {
      if (!procCerrado || !outCerrado) return;
      if (errSalida) return reject(errSalida);
      if (exitCode !== 0) {
        return reject(new Error(`pg_dump falló (código ${exitCode}): ${stderr.slice(0, 400)}`));
      }
      const stat = fs.statSync(outPath);
      if (stat.size < 100) {
        return reject(new Error('El archivo comprimido quedó vacío (<100 bytes).'));
      }
      resolve({ bytesSql, bytesGz: stat.size });
    };

    proc.on('close', (code) => {
      procCerrado = true;
      exitCode = code;
      revisarFin();
    });
    out.on('close', () => {
      outCerrado = true;
      revisarFin();
    });
  });
}

async function main() {
  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const dbUrl = (process.env.SUPABASE_DB_URL || '').trim();
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').trim();
  const forceRun = String(process.env.FORCE_RUN || '').toLowerCase() === 'true';

  if (!supabaseUrl || !serviceKey || !dbUrl) {
    throw new Error('Faltan secretos obligatorios en GitHub Actions: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o SUPABASE_DB_URL.');
  }

  const ccs = caracasAhora(new Date());
  const cfgRows = await sbRest(supabaseUrl, serviceKey, '/rest/v1/backup_schedule_config?id=eq.1&select=*');
  const cfg = Array.isArray(cfgRows) ? cfgRows[0] : null;

  const inicioDiaUtc = `${ccs.isoDate}T04:00:00.000Z`;
  const corridasHoy = await sbRest(
    supabaseUrl,
    serviceKey,
    `/rest/v1/backup_runs?trigger_kind=eq.cron&started_at=gte.${encodeURIComponent(inicioDiaUtc)}&status=in.(sent,stored_no_email,partial)&select=id&limit=1`,
  );
  const yaCorrioHoy = Array.isArray(corridasHoy) && corridasHoy.length > 0;

  const decision = debeEjecutarRespaldo(cfg, new Date(), yaCorrioHoy, forceRun);
  if (!decision.run) {
    console.log(`⏭️ Omitido: ${decision.reason}`);
    return;
  }

  const triggerKind = forceRun ? 'manual_test' : 'cron';
  const runRows = await sbRest(supabaseUrl, serviceKey, '/rest/v1/backup_runs', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ trigger_kind: triggerKind, status: 'running' }),
  });
  const runId = runRows?.[0]?.id;
  const filename = `respaldo-sos-${ccs.stamp}.sql.gz`;
  const storagePath = `auto/${filename}`;
  const tmpFile = path.join(os.tmpdir(), filename);

  try {
    console.log(`🛡️ Ejecutando pg_dump solo lectura (${ccs.human})…`);
    const { bytesSql, bytesGz } = await ejecutarPgDumpGzip(dbUrl, tmpFile);
    const gzBytes = fs.readFileSync(tmpFile);
    console.log(`✅ Dump listo: ${fmtBytes(bytesGz)} comprimido (${fmtBytes(bytesSql)} sin comprimir).`);

    // Subir a bucket privado `backups-privados`
    const upRes = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET_RESPALDOS}/${storagePath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/gzip',
        'x-upsert': 'true',
      },
      body: gzBytes,
    });
    if (!upRes.ok) {
      throw new Error(`No se pudo subir a ${BUCKET_RESPALDOS}: ${await upRes.text()}`);
    }

    // Rotar bóveda (mantener últimos keep_last)
    const keepLast = Math.max(1, Math.min(60, Number(cfg?.keep_last) || 10));
    const listRes = await fetch(`${supabaseUrl}/storage/v1/object/list/${BUCKET_RESPALDOS}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prefix: 'auto',
        limit: 100,
        sortBy: { column: 'name', order: 'desc' },
      }),
    });
    if (listRes.ok) {
      const files = await listRes.json();
      if (Array.isArray(files) && files.length > keepLast) {
        const prefixes = files.slice(keepLast).map((f) => `auto/${f.name}`);
        await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET_RESPALDOS}`, {
          method: 'DELETE',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prefixes }),
        });
      }
    }

    // Enlace firmado temporal de 7 días
    let signedUrl = null;
    const signRes = await fetch(`${supabaseUrl}/storage/v1/object/sign/${BUCKET_RESPALDOS}/${storagePath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: 60 * 60 * 24 * 7 }),
    });
    if (signRes.ok) {
      const signData = await signRes.json();
      if (signData?.signedURL) {
        signedUrl = `${supabaseUrl}/storage/v1${signData.signedURL}`;
      }
    }

    // Enviar correo por Gmail SMTP
    const destinatarios = Array.isArray(cfg?.emails) ? cfg.emails.map(String).filter(Boolean) : [];
    let finalStatus = 'stored_no_email';
    let emailNote = '';
    const emailsSentTo = [];

    if (destinatarios.length === 0) {
      emailNote = 'Respaldo guardado en bóveda privada; no hay correos destinatarios configurados.';
    } else if (!gmailUser || !gmailAppPassword) {
      emailNote = 'Respaldo guardado en bóveda privada; falta GMAIL_USER o GMAIL_APP_PASSWORD en GitHub Secrets.';
    } else {
      const adjuntoIncluido = bytesGz <= MAX_EMAIL_ATTACHMENT_BYTES;
      const subject = `✅ Respaldo SOS La Guaira · ${ccs.isoDate} (${fmtBytes(bytesGz)})`;
      const html = `
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0">
          <h2 style="margin:0 0 8px;color:#0f172a">🛡️ Respaldo Completo de Base de Datos — SOS La Guaira</h2>
          <p style="color:#475569;font-size:14px;margin:0 0 16px">Generado el <b>${ccs.human}</b> con <code>pg_dump</code> (solo lectura, esquema + datos + RLS).</p>
          <div style="background:#fff;padding:14px;border-radius:8px;border:1px solid #cbd5e1;font-size:13px;color:#1e293b">
            <p style="margin:4px 0"><b>Estado:</b> ✅ Completo</p>
            <p style="margin:4px 0"><b>Tamaño:</b> ${fmtBytes(bytesGz)} comprimido (${fmtBytes(bytesSql)} sin comprimir)</p>
            ${adjuntoIncluido ? '<p style="margin:6px 0 0;color:#047857"><b>📎 El archivo .sql.gz va adjunto en este correo.</b></p>' : '<p style="margin:6px 0 0;color:#b45309">Por su tamaño (&gt;18 MB), descárgalo de forma segura con el botón de abajo.</p>'}
          </div>
          ${signedUrl ? `<p style="margin:18px 0"><a href="${signedUrl}" style="display:inline-block;background:#0284c7;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:700;font-size:14px">⬇️ Descargar respaldo (.sql.gz)</a></p><p style="color:#64748b;font-size:12px">Enlace privado válido por 7 días.</p>` : ''}
        </div>
      `;
      await enviarPorGmailSmtp({
        user: gmailUser,
        appPassword: gmailAppPassword,
        to: destinatarios,
        subject,
        html,
        attachment: adjuntoIncluido ? { filename, content: gzBytes } : null,
      });
      finalStatus = 'sent';
      emailsSentTo.push(...destinatarios);
      emailNote = `Correo enviado desde ${gmailUser} a ${destinatarios.join(', ')} (GitHub Actions pg_dump).`;
    }

    if (runId) {
      await sbRest(supabaseUrl, serviceKey, `/rest/v1/backup_runs?id=eq.${encodeURIComponent(runId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          finished_at: new Date().toISOString(),
          status: finalStatus,
          tablas_ok: 1,
          tablas_fallidas: [],
          total_filas: 0,
          bytes_sql: bytesSql,
          bytes_gz: bytesGz,
          storage_path: storagePath,
          emails_sent_to: emailsSentTo,
          error_message: emailNote || null,
        }),
      });
    }
    console.log(`🎉 Respaldo finalizado (${finalStatus}): ${emailNote}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`❌ Error en respaldo: ${msg}`);
    if (runId) {
      await sbRest(supabaseUrl, serviceKey, `/rest/v1/backup_runs?id=eq.${encodeURIComponent(runId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          finished_at: new Date().toISOString(),
          status: 'error',
          error_message: msg,
        }),
      }).catch(() => {});
    }
    throw err;
  } finally {
    try { fs.rmSync(tmpFile, { force: true }); } catch { /* ignorar */ }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
