import { LOGO_DATA_URI } from './logoData';
import { GOLDEN_TOUCH_LOGO_DATA_URI } from './logoGoldenTouchData';
import type { Employee } from '../types/database';
import { leerExpedienteRrhhEmpleado } from './expedienteRrhh';

const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmtCarnetDMY = (iso?: string | null) => {
  const m = String(iso ?? '').trim().slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

/** Nombre completo del empleado. */
export function fullName(e: Pick<Employee, 'first_name' | 'last_name'>): string {
  return `${e.first_name ?? ''} ${e.last_name ?? ''}`.trim();
}

/** Edad (años) a partir de la fecha de nacimiento ISO. */
export function ageFrom(birth?: string | null): number | null {
  if (!birth || !/^\d{4}-\d{2}-\d{2}/.test(birth)) return null;
  const [y, m, d] = birth.slice(0, 10).split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const mm = now.getMonth() + 1;
  if (mm < m || (mm === m && now.getDate() < d)) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

// Medidas de credencial estándar: 54 mm × 86 mm (vertical). El logo va DIRECTO
// (sin recuadro blanco) y un poco más grande. Todo autocontenido (logo en base64,
// sin imágenes externas) para que sirva igual en PDF y como imagen.
export const CARNET_MM = { w: 54, h: 86 };
export const carnetStyles = `
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;padding:0}
  body{font-family:Tahoma,Geneva,Verdana,sans-serif}
  .card{position:relative;width:54mm;height:86mm;background:linear-gradient(160deg,#f4f8ff,#e8eef8);
    border:0.4mm solid #16324F;border-radius:3mm;overflow:hidden;padding:2.5mm 2.5mm 1.5mm;
    display:flex;flex-direction:column;align-items:center}
  .wm{position:absolute;top:52%;left:50%;transform:translate(-50%,-50%);width:66mm;opacity:.06;z-index:0}
  .logo,.photoBox,.name,.cargo,.rows,.qr,.foot{position:relative;z-index:1}
  .logo{height:11mm;width:auto;display:block;margin:0 auto 0.8mm}
  .photoBox{width:25mm;height:30mm;border-radius:2mm;border:0.6mm solid #16324F;background:#eef2f7;overflow:hidden;display:block;margin:0 auto}
  .photo{width:100%;height:100%;object-fit:cover;object-position:center;display:block}
  .photoBox.ph{display:flex;align-items:center;justify-content:center;font-size:13mm;color:#9aa7b6}
  .name{font-size:3.6mm;font-weight:800;color:#16324F;text-align:center;line-height:1.1;margin:1mm 0 0.2mm}
  .cargo{font-size:2.4mm;color:#5b6b7c;text-transform:uppercase;letter-spacing:.2mm;text-align:center;margin-bottom:0.8mm}
  .rows{width:100%;border-top:0.3mm solid #c9d6e6;padding-top:0.8mm}
  .row{display:flex;justify-content:space-between;gap:2mm;padding:0.4mm 0;font-size:2.6mm}
  .row .k{color:#7a8797;font-weight:600}
  .row .v{color:#16324F;font-weight:800;text-align:right}
  .qr{width:17mm;height:17mm;margin:0.8mm auto 0;background:#fff;padding:0.6mm;border-radius:1mm}
  .qr svg{width:100%;height:100%;display:block}
  .foot{font-size:1.9mm;color:#7a8797;text-align:center;margin-top:auto;padding-top:1mm}
`;

/** Solo el <div class="card"> del carnet (sin <html>), para reutilizarlo también
 *  al exportarlo como imagen. `photoOverride` reemplaza la foto (p. ej. por su
 *  versión en data-URI cuando se genera la imagen). */
export function carnetCard(
  e: Employee,
  opts: { companyName?: string; qrSvg: string; photoOverride?: string; carnetVence?: string | null }
): string {
  const name = fullName(e);
  const src = opts.photoOverride ?? e.photo_url;
  const venceIso = opts.carnetVence !== undefined ? opts.carnetVence : leerExpedienteRrhhEmpleado(e).carnetVence;
  const venceTxt = fmtCarnetDMY(venceIso);
  const photo = src
    ? `<div class="photoBox"><img class="photo" src="${esc(src)}"/></div>`
    : `<div class="photoBox ph">👤</div>`;
  const row = (k: string, v?: string | null) =>
    v ? `<div class="row"><span class="k">${k}</span><span class="v">${esc(v)}</span></div>` : '';
  return `<div class="card">
      <img class="wm" src="${LOGO_DATA_URI}"/>
      <img class="logo" src="${LOGO_DATA_URI}"/>
      ${photo}
      <div class="name">${esc(name)}</div>
      <div class="cargo">${esc(e.cargo || 'Trabajador')}</div>
      <div class="rows">
        ${row('N° de ficha', e.ficha_number)}
        ${row('Cédula', e.cedula)}
        ${row('Grupo sanguíneo', e.blood_type)}
        ${row('Vence', venceTxt || null)}
      </div>
      <div class="qr">${opts.qrSvg}</div>
      <div class="foot">Carnet de Identificación</div>
    </div>`;
}

/**
 * Carnet imprimible en formato credencial 54×86 mm (vertical). Logo + foto +
 * nombre + cargo + N° de ficha + cédula + grupo sanguíneo (+ vencimiento si aplica) + QR.
 */
export function carnetHtml(e: Employee, opts: { companyName?: string; qrSvg: string; carnetVence?: string | null }): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title></title><style>
    @page{size:${CARNET_MM.w}mm ${CARNET_MM.h}mm;margin:0}
    body{display:flex;justify-content:center;align-items:flex-start}
    @media screen{ body{ padding:16px } }
    ${carnetStyles}
  </style></head><body>${carnetCard(e, opts)}</body></html>`;
}

/** Aliado mínimo para el carnet. */
export type AliadoCard = {
  first_name?: string | null;
  last_name?: string | null;
  ficha_number?: string | null;
  cedula?: string | null;
  organizacion?: string | null;
  photo_url?: string | null;
  tipo?: 'aliado' | 'invitado' | null;  // invitado → carnet dice INVITADO + empresa
};

export const CARNET_ALIADO_MM = { w: 54, h: 86 };

// Diseño credencial "olas azules" sobre blanco. UNA sola cara (frente):
// logo + foto + nombre + N° de ficha + QR.
export const carnetAliadoStyles = `
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;padding:0}
  body{font-family:Tahoma,Geneva,Verdana,sans-serif}
  .card{position:relative;width:54mm;height:86mm;background:#fff;border-radius:3mm;overflow:hidden;
    display:flex;flex-direction:column;align-items:center;padding:7mm 4mm 6mm}
  .bg{position:absolute;top:0;left:0;width:100%;height:100%;z-index:0}
  .logo,.photoBox,.name,.kind,.company,.ficha,.qr,.qrlabel{position:relative;z-index:1}
  .logo{height:8mm;width:auto;margin:0 auto 1mm;display:block}
  .photoBox{width:24mm;height:26mm;border-radius:2mm;border:0.5mm solid #16324F;background:#eef2f7;overflow:hidden;display:block}
  .photoBox.ph{display:flex;align-items:center;justify-content:center;font-size:13mm;color:#9aa7b6}
  .photo{width:100%;height:100%;object-fit:cover;object-position:center;display:block}
  .name{font-size:3.8mm;font-weight:800;color:#16324F;text-align:center;line-height:1.1;margin:1.2mm 0 0.4mm}
  .kind{font-size:2.4mm;font-weight:800;color:#fff;background:#16324F;border-radius:1.2mm;padding:0.7mm 3.5mm;letter-spacing:.5mm}
  .company{font-size:2.6mm;font-weight:800;color:#16324F;text-align:center;margin:1mm 0 0;letter-spacing:.2mm}
  .ficha{margin-top:1mm;text-align:center}
  .ficha small{display:block;font-size:2mm;font-weight:700;color:#5b6b7c;letter-spacing:.3mm}
  .ficha b{font-size:5.5mm;font-weight:900;color:#16324F;letter-spacing:1.2mm}
  .qr{width:15mm;height:15mm;background:#fff;padding:0.8mm;border-radius:1mm;margin:1.5mm auto 0}
  .qr svg,.qr img{width:100%;height:100%;display:block}
  .qrlabel{font-size:2mm;font-weight:700;color:#5b6b7c;text-align:center;letter-spacing:.2mm;margin:0.8mm 0 0}
`;

/** SVG de olas azules (fondo decorativo del carnet, arriba y abajo). */
function aliadoWave(): string {
  return `<svg class="bg" viewBox="0 0 540 860" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="agr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2E6FB6"/><stop offset="1" stop-color="#16324F"/></linearGradient></defs>
    <path fill="url(#agr)" d="M0 0 H540 V120 C400 205 150 55 0 165 Z"/>
    <path fill="#7FB2E6" opacity="0.55" d="M0 165 C150 55 400 205 540 120 V152 C400 237 150 92 0 197 Z"/>
    <path fill="url(#agr)" d="M0 860 H540 V812 C400 762 140 858 0 796 Z"/>
    <path fill="#7FB2E6" opacity="0.5" d="M0 796 C140 858 400 762 540 812 V788 C400 738 140 834 0 772 Z"/>
  </svg>`;
}

/** Convierte el QR (svg o data URI) en <img> para que siempre se rasterice al exportar. */
function qrToImg(qr?: string): string {
  const q = (qr || '').trim();
  if (!q) return '';
  if (q.startsWith('data:')) return `<img src="${q}"/>`;
  if (q.startsWith('<svg')) return `<img src="data:image/svg+xml;utf8,${encodeURIComponent(q)}"/>`;
  return q;
}

/** ÚNICA cara del carnet. Aliado: logo SOS + foto + nombre + N° de ficha + QR.
 *  Invitado: logo GOLDEN TOUCH + "INVITADO" + empresa + N° de ficha + QR, SIN
 *  foto ni datos personales (pedido del cliente 12-sep-2026). */
export function carnetAliadoFront(a: AliadoCard, opts: { photoOverride?: string; qrSvg?: string } = {}): string {
  const qr = qrToImg(opts.qrSvg);

  // ── INVITADO: solo empresa + N° de ficha (sin foto ni nombre) ──────────────
  if (a.tipo === 'invitado') {
    return `<div class="card">
      ${aliadoWave()}
      <img class="logo" src="${GOLDEN_TOUCH_LOGO_DATA_URI}" style="width:42mm;height:auto;max-height:24mm;object-fit:contain;margin-top:12mm"/>
      <div class="kind" style="margin-top:4mm">INVITADO</div>
      <div class="company" style="font-size:4mm;margin-top:3mm">GOLDEN TOUCH 1127 CA</div>
      <div class="ficha" style="margin-top:5mm"><small>N° DE FICHA</small><b>${esc(a.ficha_number || '----')}</b></div>
      ${qr ? `<div class="qr" style="margin-top:1mm">${qr}</div><div class="qrlabel">QR de control</div>` : ''}
    </div>`;
  }

  // ── ALIADO: carnet normal con foto y nombre ────────────────────────────────
  const name = `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim();
  const src = opts.photoOverride ?? a.photo_url;
  const photo = src ? `<div class="photoBox"><img class="photo" src="${esc(src)}"/></div>` : `<div class="photoBox ph">👤</div>`;
  return `<div class="card">
      ${aliadoWave()}
      <img class="logo" src="${LOGO_DATA_URI}"/>
      ${photo}
      <div class="name">${esc(name)}</div>
      <div class="kind">ALIADO</div>
      <div class="ficha"><small>N° DE FICHA</small><b>${esc(a.ficha_number || '----')}</b></div>
      ${qr ? `<div class="qr">${qr}</div><div class="qrlabel">QR de acceso y control</div>` : ''}
    </div>`;
}

/** Carnet imprimible de ALIADO (54×86 mm) — una sola cara (frente con QR). */
export function carnetAliadoHtml(a: AliadoCard, opts: { qrSvg?: string; photoOverride?: string }): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title></title><style>
    @page{size:${CARNET_ALIADO_MM.w}mm ${CARNET_ALIADO_MM.h}mm;margin:0}
    body{margin:0}
    @media screen{ body{ display:flex; padding:16px } }
    ${carnetAliadoStyles}
  </style></head><body>${carnetAliadoFront(a, opts)}</body></html>`;
}
