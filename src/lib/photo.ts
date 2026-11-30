import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';
import { cropImageWeb } from '../components/PhotoCropper';

// Decodifica base64 a bytes (sin depender de atob/Buffer, sirve en web y nativo).
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decodeB64(b64: string): Uint8Array {
  const str = b64.replace(/=+$/, '');
  const bytes = new Uint8Array((str.length * 3) >> 2);
  let p = 0,
    buffer = 0,
    bits = 0;
  for (let i = 0; i < str.length; i++) {
    buffer = (buffer << 6) | CH.indexOf(str[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[p++] = (buffer >> bits) & 0xff;
    }
  }
  return bytes;
}

// Calidad de compresión: baja para que la subida sea RÁPIDA (las fotos de máquina
// y horómetro no necesitan alta resolución).
const PICK_QUALITY = 0.35;

// Resultado "cancelado" uniforme (sirve para web y nativo).
const CANCELED = { canceled: true, assets: null } as unknown as ImagePicker.ImagePickerResult;

/**
 * En WEB, expo-image-picker NO resuelve la promesa cuando el usuario CANCELA el
 * selector de archivos (no hay evento de cancelación en <input type=file>), así que
 * el `await` se cuelga y el botón se queda en "Subiendo…" para siempre.
 * Este wrapper detecta el cierre del diálogo por el `focus` de la ventana: si se
 * eligió archivo, la promesa real resuelve enseguida; si se canceló, nunca resuelve,
 * así que tras un pequeño margen lo damos por cancelado y liberamos el botón.
 * En nativo devuelve la promesa tal cual (allí sí resuelve al cancelar).
 */
async function pick(
  launch: () => Promise<ImagePicker.ImagePickerResult>
): Promise<ImagePicker.ImagePickerResult> {
  const real = launch();
  if (Platform.OS !== 'web') return real;
  return await new Promise<ImagePicker.ImagePickerResult>((resolve) => {
    let settled = false;
    const finish = (r: ImagePicker.ImagePickerResult) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('focus', onFocus);
      resolve(r);
    };
    // La ventana recupera el foco cuando el diálogo se cierra (elija o cancele).
    const onFocus = () => setTimeout(() => finish(CANCELED), 1500);
    window.addEventListener('focus', onFocus);
    real.then(finish).catch(() => finish(CANCELED));
  });
}

/**
 * (WEB) Redimensiona/recomprime una imagen con canvas ANTES de subirla. Una foto de
 * cámara de teléfono trae miles de px (varios MB) aunque se baje la calidad; subir eso
 * por datos móviles es lo que tarda. Bajarla a máx `maxDim` px de lado + JPEG deja el
 * archivo en ~100-300 KB → la subida es mucho más rápida. Sin dependencias nativas
 * (el teléfono usa la app web). Si algo falla, devuelve null y se cae al blob original.
 */
async function resizeImageWeb(uri: string, maxDim = 1600, quality = 0.5): Promise<Blob | null> {
  try {
    const d: any = (globalThis as any).document;
    if (!d) return null;
    const img: any = await new Promise((resolve, reject) => {
      const im = new (globalThis as any).Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = uri;
    });
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) return null;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    // Si ya es pequeña (scale=1) igual la recomprimimos a JPEG (baja el peso de PNG/HEIC).
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    const canvas: any = d.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob((b: any) => resolve(b), 'image/jpeg', quality));
    return blob && blob.size > 0 ? blob : null;
  } catch { return null; }
}

/**
 * (NATIVO) Redimensiona/recomprime con expo-image-manipulator ANTES de subir
 * (auditoría frontend#4). Antes el nativo subía la foto TAL CUAL (varios MB de la
 * cámara) → subida lentísima por datos móviles en campo. Ahora se baja a máx
 * `maxDim` px de lado + JPEG (~100-300 KB). Usa las dimensiones que ya trae el
 * asset para NO agrandar imágenes pequeñas (solo recomprime). Si algo falla,
 * devuelve null y el llamador cae al camino anterior (base64/fetch).
 */
async function resizeImageNative(
  uri: string, srcW?: number, srcH?: number, maxDim = 1600, quality = 0.5
): Promise<Uint8Array | null> {
  try {
    const longest = Math.max(srcW ?? 0, srcH ?? 0);
    const actions = longest > maxDim
      ? [{ resize: (srcW ?? 0) >= (srcH ?? 0) ? { width: maxDim } : { height: maxDim } }]
      : []; // ya es pequeña: solo recomprimir a JPEG (baja peso de PNG/HEIC)
    const out = await manipulateAsync(uri, actions, { compress: quality, format: SaveFormat.JPEG, base64: true });
    if (out?.base64) return decodeB64(out.base64);
    if (out?.uri) {
      const resp = await fetch(out.uri);
      const blob = await resp.blob();
      if (blob && blob.size > 0) return new Uint8Array(await blob.arrayBuffer());
    }
    return null;
  } catch { return null; }
}

/** Convierte el asset elegido en el cuerpo a subir. En WEB redimensiona con canvas
 *  y en NATIVO con expo-image-manipulator (rápido, archivo liviano); ambos caen al
 *  blob/base64 directo si el resize falla. */
async function assetToBody(asset: any): Promise<Blob | Uint8Array | null> {
  if (Platform.OS === 'web' && asset?.uri) {
    const resized = await resizeImageWeb(asset.uri);
    if (resized) return resized;
    try {
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      if (blob && blob.size > 0) return blob;
    } catch {}
  }
  if (Platform.OS !== 'web' && asset?.uri) {
    const resized = await resizeImageNative(asset.uri, asset.width, asset.height);
    if (resized) return resized;
  }
  if (asset?.base64) return decodeB64(asset.base64);
  if (asset?.uri) {
    try {
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      if (blob && blob.size > 0) return blob;
    } catch {}
  }
  return null;
}

// ── 🗜️ OPTIMIZAR TODA IMAGEN ANTES DE GUARDARLA (11-nov-2026) ─────────────────
// A pedido: «necesito que todas las imágenes que se suban en SOS se optimicen
// automáticamente… que no pesen tanto y no consuman tanto» (y se apagó en Supabase el
// redimensionador al vuelo, que cobraba por foto). UNA sola regla para todo el sistema:
// máximo 1600 px de lado y JPEG comprimido (≈100-300 KB). La usan las subidas al Storage
// Y las fotos que se guardan dentro de la base como data-url (actas, inventario…), que
// eran las más caras: cada vez que se abre la lista se vuelven a descargar.
// Si optimizar falla, se guarda la original (nunca se pierde una foto por esto).

/** Un asset del selector (cámara o galería) → data-url JPEG optimizado. */
export async function optimizarAssetADataUrl(asset: any): Promise<string | null> {
  const r = await assetADataUrlLocal(asset);
  return r.ok && r.dataUrl ? r.dataUrl : null;
}

/** Un asset del selector → el cuerpo a subir al Storage, ya optimizado. */
export async function optimizarAssetParaSubir(asset: any): Promise<Blob | Uint8Array | null> {
  return await assetToBody(asset);
}

/** ¿Es una imagen que vale la pena recomprimir? (no PDF, ni GIF animado, ni SVG). */
export function esImagenOptimizable(tipo?: string | null, nombre?: string | null): boolean {
  const t = String(tipo ?? '').toLowerCase();
  const n = String(nombre ?? '').toLowerCase();
  if (t === 'application/pdf' || /\.pdf$/.test(n)) return false;
  if (/gif|svg/.test(t) || /\.(gif|svg)$/.test(n)) return false;
  return t.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|bmp)$/.test(n);
}

/** (WEB) Un archivo elegido con <input type=file> o un data-url → Blob JPEG optimizado; null si no se pudo. */
export async function optimizarImagenWeb(origen: Blob | string): Promise<Blob | null> {
  if (Platform.OS !== 'web') return null;
  let url = '';
  let temporal = false;
  try {
    if (typeof origen === 'string') url = origen;
    else { url = (globalThis as any).URL.createObjectURL(origen); temporal = true; }
    const r = await resizeImageWeb(url);
    // Solo si de verdad pesa menos (una imagen ya chica no se agranda).
    if (r && (typeof origen === 'string' || r.size < (origen as Blob).size)) return r;
    return null;
  } catch { return null; }
  finally { if (temporal) { try { (globalThis as any).URL.revokeObjectURL(url); } catch {} } }
}

/** Sube el cuerpo (blob/bytes) al bucket 'machinery' y devuelve la URL pública. */
async function uploadToMachinery(path: string, body: Blob | Uint8Array): Promise<{ ok: boolean; url?: string; error?: string }> {
  const up = await supabase.storage.from('machinery').upload(path, body as any, { contentType: 'image/jpeg', upsert: true });
  if (up.error) return { ok: false, error: up.error.message };
  const { data } = supabase.storage.from('machinery').getPublicUrl(path);
  return { ok: true, url: data.publicUrl };
}

/**
 * Toma/selecciona una foto (p. ej. del horómetro) y la sube al bucket 'machinery'
 * en una subcarpeta, devolviendo la URL pública. NO modifica la máquina.
 * Intenta abrir la cámara; si no hay permiso/soporte, cae a la galería.
 */
export async function captureAndUploadPhoto(
  machineryId: string,
  folder = 'horometro'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  let res: ImagePicker.ImagePickerResult | null = null;
  try {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (cam.granted) {
      res = await pick(() => ImagePicker.launchCameraAsync({ quality: PICK_QUALITY, base64: webBase64 }));
    }
  } catch {
    res = null;
  }
  // Sin cámara disponible o permiso denegado → galería / selector de archivo.
  if (!res || res.canceled || !res.assets?.[0]) {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return { ok: false, error: 'Permiso de cámara/galería denegado.' };
    res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  }
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };

  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const path = `${machineryId}/${folder}/${Date.now()}.jpg`;
  return uploadToMachinery(path, body);
}

/** SOLO cámara (sin caer a galería si falla) — para cuando el llamador ya ofreció
 *  la opción de elegir origen y el usuario tocó específicamente "Tomar foto". */
export async function takePhotoAndUpload(
  machineryId: string,
  folder = 'horometro'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  const cam = await ImagePicker.requestCameraPermissionsAsync();
  if (!cam.granted) return { ok: false, error: 'Permiso de cámara denegado.' };
  const res = await pick(() => ImagePicker.launchCameraAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const path = `${machineryId}/${folder}/${Date.now()}.jpg`;
  return uploadToMachinery(path, body);
}

/** SOLO galería — para cuando el usuario tocó específicamente "Elegir de galería". */
export async function pickPhotoFromGalleryAndUpload(
  machineryId: string,
  folder = 'horometro'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };
  const res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const path = `${machineryId}/${folder}/${Date.now()}.jpg`;
  return uploadToMachinery(path, body);
}

/** Sube un Blob de imagen (p. ej. pegado desde el portapapeles) al bucket 'machinery'. */
export async function uploadImageBlobToMachinery(
  blob: Blob,
  machineryId: string,
  folder = 'horometro',
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (!blob || !(blob.size > 0)) return { ok: false, error: 'La imagen pegada está vacía.' };
  let body: Blob = blob;
  if (Platform.OS === 'web') {
    const opt = await optimizarImagenWeb(blob);
    if (opt && opt.size > 0) body = opt;
  }
  const path = `${machineryId}/${folder}/${Date.now()}.jpg`;
  return uploadToMachinery(path, body);
}

/** Extrae el primer archivo de imagen de un evento `paste` (Ctrl+V) en navegador web. */
export function extractImageBlobFromClipboardEvent(e: any): Blob | null {
  const items = e?.clipboardData?.items;
  if (!items) return null;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it && it.kind === 'file' && String(it.type || '').toLowerCase().startsWith('image/')) {
      const f = typeof it.getAsFile === 'function' ? it.getAsFile() : null;
      if (f && f.size > 0) return f;
    }
  }
  return null;
}

/** Lee una imagen copiada en el portapapeles (Web) y la sube al bucket 'machinery'. */
export async function pastePhotoFromClipboardAndUpload(
  machineryId: string,
  folder = 'horometro',
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (Platform.OS !== 'web') {
    return { ok: false, error: 'En esta app móvil usa Cámara o Galería.' };
  }
  const nav: any = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav?.clipboard?.read) {
    return { ok: false, error: 'Este navegador no permite leer el botón Pegar. Prueba pegando directo con Ctrl+V.' };
  }
  try {
    const items = await nav.clipboard.read();
    for (const item of items) {
      const imgType = (item.types || []).find((t: string) => String(t).toLowerCase().startsWith('image/'));
      if (imgType) {
        const blob = await item.getType(imgType);
        return await uploadImageBlobToMachinery(blob, machineryId, folder);
      }
    }
    return { ok: false, error: 'No hay ninguna imagen copiada en el portapapeles. Copia una foto primero y vuelve a tocar Pegar.' };
  } catch (e: any) {
    const msg = String(e?.name || e?.message || '');
    if (/NotAllowed|Permission/i.test(msg)) {
      return { ok: false, error: 'El navegador bloqueó el acceso al portapapeles. Permite el acceso o pega directo con Ctrl+V.' };
    }
    return { ok: false, error: e?.message || 'No se pudo leer la imagen del portapapeles.' };
  }
}

export const pickPhotoAndUpload = pickPhotoFromGalleryAndUpload;

/**
 * Selecciona un FORMATO (imagen o PDF) y lo sube al bucket 'machinery' en la carpeta
 * requerimientos/<reqId>/, devolviendo la URL pública, el tipo ('image'|'pdf') y el nombre.
 * - WEB: usa un <input type=file> nativo (acepta imagen Y PDF), sin dependencias nuevas.
 * - NATIVO: cae a la galería (solo imagen; el PDF requeriría expo-document-picker).
 */
export async function pickAndUploadRequirementFile(
  reqId: string
): Promise<{ ok: boolean; url?: string; kind?: 'image' | 'pdf'; name?: string; error?: string }> {
  return pickAndUploadDocFile('requerimientos', reqId);
}

export interface UploadedDocFile {
  url: string;
  kind: 'image' | 'pdf';
  name: string;
}

/**
 * Selecciona UNO O MÁS FORMATOS (imágenes o PDFs) y los sube en lote
 * al bucket 'machinery' en la carpeta requerimientos/<reqId>/.
 */
export async function pickAndUploadRequirementFiles(
  reqId: string
): Promise<{ ok: boolean; files?: UploadedDocFile[]; error?: string }> {
  return pickAndUploadDocFiles('requerimientos', reqId);
}

/**
 * Selecciona un FORMATO (imagen o PDF) y lo sube al bucket 'machinery' en la carpeta
 * `<folder>/<id>/`, devolviendo la URL pública, el tipo ('image'|'pdf') y el nombre.
 * Genérico: sirve para facturas de Cuentas (folder 'facturas'), formatos de
 * requerimientos (folder 'requerimientos'), etc.
 * - WEB: <input type=file> nativo (acepta imagen Y PDF), sin dependencias nuevas.
 * - NATIVO: cae a la galería (solo imagen).
 */
export async function pickAndUploadDocFile(
  folder: string,
  id: string
): Promise<{ ok: boolean; url?: string; kind?: 'image' | 'pdf'; name?: string; error?: string }> {
  if (Platform.OS === 'web') {
    const file = await new Promise<File | null>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,application/pdf';
      let done = false;
      const finish = (f: File | null) => {
        if (done) return;
        done = true;
        window.removeEventListener('focus', onFocus);
        resolve(f);
      };
      // Cancelar: la ventana recupera el foco sin elegir archivo (no hay evento de cancel).
      const onFocus = () => setTimeout(() => finish(null), 1500);
      input.onchange = () => finish(input.files && input.files[0] ? input.files[0] : null);
      window.addEventListener('focus', onFocus);
      input.click();
    });
    if (!file) return { ok: false };
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    // 🗜️ Una imagen se sube OPTIMIZADA (JPEG ≤1600 px); un PDF va tal cual.
    const opt = !isPdf && esImagenOptimizable(file.type, file.name) ? await optimizarImagenWeb(file) : null;
    const ext = isPdf ? 'pdf' : opt ? 'jpg' : ((file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg');
    const path = `${folder}/${id}/${Date.now()}.${ext}`;
    const up = await supabase.storage.from('machinery').upload(path, opt ?? file, {
      contentType: opt ? 'image/jpeg' : (file.type || (isPdf ? 'application/pdf' : 'image/jpeg')),
      upsert: true,
    });
    if (up.error) return { ok: false, error: up.error.message };
    const { data } = supabase.storage.from('machinery').getPublicUrl(path);
    return { ok: true, url: data.publicUrl, kind: isPdf ? 'pdf' : 'image', name: file.name };
  }
  // NATIVO: solo imagen (galería).
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };
  const res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: true }));
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const path = `${folder}/${id}/${Date.now()}.jpg`;
  const r = await uploadToMachinery(path, body);
  return r.ok ? { ok: true, url: r.url, kind: 'image', name: 'formato.jpg' } : { ok: false, error: r.error };
}

/**
 * Toma una FOTO DIRECTA con la cámara (documento o presupuesto físico) y la sube
 * al bucket 'machinery' en la carpeta `<folder>/<id>/`.
 */
export async function takeAndUploadDocPhoto(
  folder: string,
  id: string
): Promise<{ ok: boolean; url?: string; kind?: 'image'; name?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  const cam = await ImagePicker.requestCameraPermissionsAsync();
  if (!cam.granted) return { ok: false, error: 'Permiso de cámara denegado.' };
  const res = await pick(() => ImagePicker.launchCameraAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la foto tomada.' };
  const path = `${folder}/${id}/${Date.now()}.jpg`;
  const r = await uploadToMachinery(path, body);
  return r.ok ? { ok: true, url: r.url, kind: 'image', name: `presupuesto_${Date.now()}.jpg` } : { ok: false, error: r.error };
}


/**
 * Selecciona UNO O MÁS FORMATOS (imágenes o PDFs) y los sube al bucket 'machinery'
 * en la carpeta `<folder>/<id>/`.
 * - WEB: <input type=file multiple> (permite elegir 2 o más archivos a la vez).
 * - NATIVO: ImagePicker con allowsMultipleSelection.
 */
export async function pickAndUploadDocFiles(
  folder: string,
  id: string
): Promise<{ ok: boolean; files?: UploadedDocFile[]; error?: string }> {
  if (Platform.OS === 'web') {
    const selectedFiles = await new Promise<File[] | null>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = 'image/*,application/pdf';
      let done = false;
      const finish = (f: File[] | null) => {
        if (done) return;
        done = true;
        window.removeEventListener('focus', onFocus);
        resolve(f);
      };
      const onFocus = () => setTimeout(() => finish(null), 1500);
      input.onchange = () => {
        const arr = input.files ? Array.from(input.files) : [];
        finish(arr.length > 0 ? arr : null);
      };
      window.addEventListener('focus', onFocus);
      input.click();
    });

    if (!selectedFiles || selectedFiles.length === 0) return { ok: false };

    const results: UploadedDocFile[] = [];
    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      // 🗜️ Cada imagen se sube OPTIMIZADA (JPEG ≤1600 px); los PDF van tal cual.
      const opt = !isPdf && esImagenOptimizable(file.type, file.name) ? await optimizarImagenWeb(file) : null;
      const ext = isPdf ? 'pdf' : opt ? 'jpg' : ((file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg');
      const path = `${folder}/${id}/${Date.now()}_${i}.${ext}`;
      const up = await supabase.storage.from('machinery').upload(path, opt ?? file, {
        contentType: opt ? 'image/jpeg' : (file.type || (isPdf ? 'application/pdf' : 'image/jpeg')),
        upsert: true,
      });
      if (!up.error) {
        const { data } = supabase.storage.from('machinery').getPublicUrl(path);
        results.push({ url: data.publicUrl, kind: isPdf ? 'pdf' : 'image', name: file.name });
      }
    }
    return results.length > 0 ? { ok: true, files: results } : { ok: false, error: 'No se pudo subir ningún archivo.' };
  }

  // NATIVO: galería con selección múltiple
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };
  const res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: true, allowsMultipleSelection: true }));
  if (!res || res.canceled || !res.assets || res.assets.length === 0) return { ok: false };

  const results: UploadedDocFile[] = [];
  for (let i = 0; i < res.assets.length; i++) {
    const asset = res.assets[i];
    const body = await assetToBody(asset);
    if (body) {
      const path = `${folder}/${id}/${Date.now()}_${i}.jpg`;
      const r = await uploadToMachinery(path, body);
      if (r.ok && r.url) {
        results.push({ url: r.url, kind: 'image', name: (asset as any).fileName || `formato_${i + 1}.jpg` });
      }
    }
  }
  return results.length > 0 ? { ok: true, files: results } : { ok: false, error: 'No se pudo subir la imagen.' };
}

/**
 * Toma/selecciona la foto de un EMPLEADO y la normaliza a un encuadre estándar
 * (5:6) antes de subir, para que todos los carnets se vean parejos.
 * - Web: pasa por el recortador con guía (óvalo para centrar el rostro).
 * - Nativo: usa el editor propio de ImagePicker (allowsEditing + aspect 5:6... el
 *   nativo solo admite enteros, usamos [5,6]).
 */
export async function captureAndUploadEmployeePhoto(
  employeeId: string,
  folder = 'empleados',
  mode: 'auto' | 'camera' | 'gallery' = 'auto'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const web = Platform.OS === 'web';
  let res: ImagePicker.ImagePickerResult | null = null;

  // En WEB con modo explícito 'camera', usamos <input type="file" capture="environment">
  // para abrir directamente la cámara en navegadores móviles (o selector en PC) y pasar por el recortador 5:6.
  if (web && mode === 'camera') {
    const file = await new Promise<File | null>((resolve) => {
      const d: any = (globalThis as any).document;
      if (!d) {
        resolve(null);
        return;
      }
      const input = d.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('capture', 'environment');
      let done = false;
      const finish = (f: File | null) => {
        if (done) return;
        done = true;
        window.removeEventListener('focus', onFocus);
        resolve(f);
      };
      const onFocus = () => setTimeout(() => finish(null), 1500);
      input.onchange = () => {
        const f = input.files?.[0] ?? null;
        finish(f);
      };
      window.addEventListener('focus', onFocus);
      input.click();
    });
    if (!file) return { ok: false };
    const blobUrl = URL.createObjectURL(file);
    try {
      const blob = await cropImageWeb(blobUrl);
      if (!blob) return { ok: false };
      const path = `${employeeId}/${folder}/${Date.now()}.jpg`;
      return await uploadToMachinery(path, blob);
    } finally {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {}
    }
  }

  if (mode !== 'gallery') {
    try {
      const cam = await ImagePicker.requestCameraPermissionsAsync();
      if (cam.granted) {
        res = await pick(() =>
          ImagePicker.launchCameraAsync({ quality: 0.85, base64: false, allowsEditing: !web, aspect: [5, 6] })
        );
      } else if (mode === 'camera') {
        return { ok: false, error: 'Permiso de cámara denegado.' };
      }
    } catch {
      res = null;
    }
  }

  if (mode !== 'camera' && (!res || res.canceled || !res.assets?.[0])) {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };
    res = await pick(() =>
      ImagePicker.launchImageLibraryAsync({ quality: 0.85, base64: false, allowsEditing: !web, aspect: [5, 6] })
    );
  }
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };

  const asset = res.assets[0];
  let body: Blob | Uint8Array | null = null;
  if (web) {
    // Recortador con guía → devuelve el Blob ya normalizado (o null si cancela).
    const blob = await cropImageWeb(asset.uri);
    if (!blob) return { ok: false }; // canceló el recorte
    body = blob;
  } else {
    body = await assetToBody(asset);
  }
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const path = `${employeeId}/${folder}/${Date.now()}.jpg`;
  return uploadToMachinery(path, body);
}

/** Un Blob a data-url (base64), para poder GUARDARLO en el teléfono. */
async function blobADataUrl(blob: Blob): Promise<string | null> {
  return await new Promise((resolve) => {
    try {
      const fr = new (globalThis as any).FileReader();
      fr.onload = () => resolve(typeof fr.result === 'string' && fr.result ? fr.result : null);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    } catch { resolve(null); }
  });
}

/**
 * TOMA UNA FOTO Y **NO LA SUBE**: la devuelve como data-url (jpeg ya
 * redimensionado/comprimido, ~100-300 KB).
 *
 * Existe para la FOTO DE LA ROMANA de los viajes (26-sep-2026): es obligatoria
 * y el listero trabaja donde no hay señal, así que la foto tiene que poder
 * viajar DENTRO de la cola offline y subirse con el viaje cuando vuelva la
 * conexión. Subir acá rompería justo ese caso.
 *
 * Cámara primero; si no hay permiso/soporte, galería (igual que
 * `captureAndUploadPhoto`).
 */
export async function capturarFotoLocal(): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  let res: ImagePicker.ImagePickerResult | null = null;
  try {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (cam.granted) {
      res = await pick(() => ImagePicker.launchCameraAsync({ quality: PICK_QUALITY, base64: webBase64 }));
    }
  } catch {
    res = null;
  }
  if (!res || res.canceled || !res.assets?.[0]) {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return { ok: false, error: 'Permiso de cámara/galería denegado.' };
    res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  }
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  return await assetADataUrlLocal(res.assets[0] as any);
}

/**
 * SOLO GALERÍA Y **NO SUBE**: para el botón «🖼️ Galería» al lado de cada
 * cámara (regla de la casa desde el 27-sep-2026: donde se puede tomar foto,
 * también se puede subir de la galería). Devuelve el mismo data-url local que
 * `capturarFotoLocal`, así la cola offline no distingue de dónde salió.
 */
export async function elegirFotoLocal(): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  const webBase64 = Platform.OS !== 'web';
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };
  const res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: webBase64 }));
  if (!res || res.canceled || !res.assets?.[0]) return { ok: false };
  return await assetADataUrlLocal(res.assets[0] as any);
}

/** El tramo común de las dos de arriba: un asset del picker → data-url jpeg
 *  achicado (~100-300 KB), con los mismos respaldos por plataforma. */
async function assetADataUrlLocal(asset: any): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  // NATIVO: expo-image-manipulator ya devuelve el base64 del jpeg achicado.
  if (Platform.OS !== 'web' && asset?.uri) {
    try {
      const longest = Math.max(asset.width ?? 0, asset.height ?? 0);
      const actions = longest > 1600
        ? [{ resize: (asset.width ?? 0) >= (asset.height ?? 0) ? { width: 1600 } : { height: 1600 } }]
        : [];
      const out = await manipulateAsync(asset.uri, actions, { compress: 0.5, format: SaveFormat.JPEG, base64: true });
      if (out?.base64) return { ok: true, dataUrl: `data:image/jpeg;base64,${out.base64}` };
    } catch { /* se cae a los respaldos de abajo */ }
  }
  // WEB: canvas → blob → data-url.
  if (Platform.OS === 'web' && asset?.uri) {
    const resized = await resizeImageWeb(asset.uri);
    if (resized) {
      const d = await blobADataUrl(resized);
      if (d) return { ok: true, dataUrl: d };
    }
  }
  // Respaldos: el base64 crudo del picker, o el blob del uri.
  if (asset?.base64) return { ok: true, dataUrl: `data:image/jpeg;base64,${asset.base64}` };
  if (asset?.uri) {
    try {
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      if (blob && blob.size > 0) {
        const d = await blobADataUrl(blob);
        if (d) return { ok: true, dataUrl: d };
      }
    } catch {}
  }
  return { ok: false, error: 'No se pudo leer la imagen.' };
}

/** Quita una foto de un registro (pone la columna = null). Sirve para empleados,
 *  aliados y maquinaria. `column` por defecto es 'photo_url' (la foto principal);
 *  en maquinaria también existe 'photo_serial_url' (foto del serial/placa).
 *  No borra el archivo del bucket (queda huérfano, sin costo). */
export async function removePhoto(table: string, id: string, column: string = 'photo_url'): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from(table).update({ [column]: null }).eq('id', id);
  return { ok: !error, error: error?.message };
}

/**
 * Selecciona una imagen, la sube al bucket 'machinery' y guarda la URL en la máquina.
 * `column` decide QUÉ foto se actualiza:
 *  - 'photo_url'        → foto de la MAQUINARIA (por defecto).
 *  - 'photo_serial_url' → foto del SERIAL / PLACA (se guarda en la subcarpeta serial/).
 */
export async function pickAndUploadPhoto(
  machineryId: string,
  column: 'photo_url' | 'photo_serial_url' = 'photo_url',
  // Tabla destino: 'machinery' (por defecto) o 'vehicles'. Los vehículos ahora también
  // tienen foto (mismo bucket de Storage 'machinery' — solo cambia la fila que se actualiza).
  table: 'machinery' | 'vehicles' = 'machinery'
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { ok: false, error: 'Permiso de galería denegado.' };

  const res = await pick(() => ImagePicker.launchImageLibraryAsync({ quality: PICK_QUALITY, base64: Platform.OS !== 'web' }));
  if (res.canceled || !res.assets?.[0]) return { ok: false };

  const body = await assetToBody(res.assets[0]);
  if (!body) return { ok: false, error: 'No se pudo leer la imagen.' };
  const folder = column === 'photo_serial_url' ? 'serial/' : '';
  const path = `${machineryId}/${folder}${Date.now()}.jpg`;
  const up = await uploadToMachinery(path, body);
  if (!up.ok) return up;
  const { error } = await supabase.from(table).update({ [column]: up.url }).eq('id', machineryId);
  if (error) return { ok: false, error: error.message };
  return up;
}

/**
 * QUITA la foto de una máquina, sin tener que poner otra en su lugar. Hasta el
 * 18-ago-2026 solo se podía REEMPLAZAR: si una foto estaba mala o no
 * correspondía, había que subir otra cualquiera para taparla.
 *
 * Solo vacía la columna. El archivo se DEJA en Storage a propósito: la bitácora
 * de auditoría guarda la URL anterior en `changes`, y si borráramos el archivo
 * ese rastro quedaría apuntando a un enlace muerto — justo cuando alguien
 * pregunta "¿qué foto había antes?". Un JPG suelto no pesa nada; perder la
 * prueba sí cuesta.
 */
export async function removeMachineryPhoto(
  machineryId: string,
  column: 'photo_url' | 'photo_serial_url' = 'photo_url',
  table: 'machinery' | 'vehicles' = 'machinery'
): Promise<{ ok: boolean; error?: string }> {
  if (!machineryId) return { ok: false, error: 'Falta la máquina.' };
  const { error } = await supabase.from(table).update({ [column]: null }).eq('id', machineryId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Tope sano por documento PDF de Ficha Técnica (15 MB) para no llenar el Storage con escaneos gigantes. */
export const MAX_FICHA_PDF_BYTES = 15 * 1024 * 1024;

export type UploadedFichaPdfFile = {
  url: string;
  storagePath: string;
  name: string;
  sizeBytes: number;
};

/** Limpia un nombre de archivo para usarlo como clave segura en Supabase Storage (sin tildes, ñ ni espacios). */
export function sanitizarSlugPdfStorage(fileName: string): string {
  const sinExt = String(fileName ?? '')
    .replace(/\.pdf$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60);
  return sinExt || 'ficha_tecnica';
}

/**
 * Selecciona UNO O VARIOS archivos PDF (.pdf) desde la PC o el navegador del teléfono
 * y los sube al bucket 'machinery' bajo `fichas-tecnicas-pdf/<machineId>/`.
 */
export async function pickAndUploadFichaPdfFiles(
  machineId: string,
  onProgress?: (info: { actual: number; total: number; nombre: string; sizeBytes: number }) => void
): Promise<{ ok: boolean; files?: UploadedFichaPdfFile[]; rejected?: string[]; error?: string }> {
  if (!machineId) return { ok: false, error: 'Falta identificar el equipo.' };
  if (Platform.OS !== 'web') {
    return {
      ok: false,
      error: 'La subida directa de archivos PDF está disponible desde la versión Web (soslaguaira.com) en teléfono o PC.',
    };
  }

  const selectedFiles = await new Promise<File[] | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'application/pdf,.pdf';
    let done = false;
    const finish = (f: File[] | null) => {
      if (done) return;
      done = true;
      window.removeEventListener('focus', onFocus);
      resolve(f);
    };
    const onFocus = () => setTimeout(() => finish(null), 1500);
    input.onchange = () => {
      const arr = input.files ? Array.from(input.files) : [];
      finish(arr.length > 0 ? arr : null);
    };
    window.addEventListener('focus', onFocus);
    input.click();
  });

  if (!selectedFiles || selectedFiles.length === 0) return { ok: false };

  const files: UploadedFichaPdfFile[] = [];
  const rejected: string[] = [];

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isPdf) {
      rejected.push(`«${file.name}» no es un archivo PDF (.pdf).`);
      continue;
    }
    if (file.size > MAX_FICHA_PDF_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      rejected.push(`«${file.name}» pesa ${mb} MB y supera el tope de 15 MB por PDF.`);
      continue;
    }
    onProgress?.({
      actual: i + 1,
      total: selectedFiles.length,
      nombre: file.name,
      sizeBytes: file.size,
    });
    const slug = sanitizarSlugPdfStorage(file.name);
    const storagePath = `fichas-tecnicas-pdf/${machineId}/${Date.now()}_${i}_${slug}.pdf`;
    const up = await supabase.storage.from('machinery').upload(storagePath, file, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (up.error) {
      rejected.push(`«${file.name}»: ${up.error.message}`);
      continue;
    }
    const { data } = supabase.storage.from('machinery').getPublicUrl(storagePath);
    files.push({
      url: data.publicUrl,
      storagePath,
      name: file.name,
      sizeBytes: file.size,
    });
  }

  if (files.length === 0) {
    return {
      ok: false,
      rejected,
      error: rejected.length > 0 ? rejected.join(' ') : 'No se pudo subir ningún PDF.',
    };
  }
  return { ok: true, files, rejected: rejected.length > 0 ? rejected : undefined };
}

/**
 * Elimina archivos del bucket 'machinery' para liberar espacio real en Supabase Storage
 * (se usa al borrar un documento PDF de ficha técnica o fotos descartadas de `ficha-anexo/`).
 */
export async function removeMachineryStoragePaths(paths: string[]): Promise<{ ok: boolean; error?: string }> {
  const clean = Array.from(new Set((paths || []).map((p) => String(p ?? '').trim()).filter(Boolean)));
  if (clean.length === 0) return { ok: true };
  try {
    const { error } = await supabase.storage.from('machinery').remove(clean);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? 'No se pudo liberar el archivo del Storage.' };
  }
}
