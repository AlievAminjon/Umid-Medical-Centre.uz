/* ============================================================
   Файлы в браузере: подготовка фото, данные видео, обложка
   из кадра, загрузка на сервер кусками.
   ============================================================ */
import { api } from './api.js';

const MAX_UPLOAD_PHOTO = 3.3 * 1024 * 1024;   /* фото должно уместиться в один кусок */

/** Открывает картинку с учётом поворота с телефона (EXIF) */
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* попробуем через <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
}

/** Картинка из холста: WebP, а если браузер его не умеет — JPEG. Не вышло — blob: null */
async function encode(canvas, quality) {
  const blob = await toBlob(canvas, 'image/webp', quality);
  if (blob && blob.type === 'image/webp') return { blob, ext: 'webp' };
  return { blob: await toBlob(canvas, 'image/jpeg', quality), ext: 'jpg' };
}

/**
 * Готовит фото к загрузке: уменьшает до maxSide по длинной стороне и
 * сохраняет в WebP (или JPEG, если браузер не умеет WebP).
 * @returns {{ blob, width, height, ext, type, original }}
 */
export async function processImage(file, { maxSide }) {
  const isImage = /^image\//.test(file.type) || /\.(jpe?g|png|webp|avif|heic|heif|gif|bmp)$/i.test(file.name || '');
  if (!isImage) throw new Error('Это не фотография. Подойдут JPG, PNG или WebP.');
  let img;
  try { img = await decodeImage(file); }
  catch {
    throw new Error(/\.(heic|heif)$/i.test(file.name || '')
      ? 'Браузер не открывает формат HEIC с iPhone. Сохраните фото как JPG (в «Фото» → «Поделиться» → «Сохранить как JPEG») и загрузите снова.'
      : 'Не удалось открыть фото — возможно, файл повреждён.');
  }
  const w0 = img.width || img.naturalWidth;
  const h0 = img.height || img.naturalHeight;
  if (!w0 || !h0) throw new Error('Не удалось прочитать размеры фото');

  let side = maxSide;
  let q = 0.88;
  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, side / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const hgt = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = hgt;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';            /* прозрачный PNG → белый фон, а не чёрный */
    ctx.fillRect(0, 0, w, hgt);
    ctx.drawImage(img, 0, 0, w, hgt);
    const { blob, ext } = await encode(canvas, q);
    if (!blob) throw new Error('Браузер не смог подготовить фото');
    if (blob.size <= MAX_UPLOAD_PHOTO || attempt === 4) {
      if (img.close) img.close();
      return { blob, width: w, height: hgt, ext, type: blob.type, original: { width: w0, height: h0, size: file.size } };
    }
    side = Math.round(side * 0.8);
    q = Math.max(0.7, q - 0.06);
  }
  throw new Error('Не удалось уменьшить фото');
}

/**
 * Открывает видео и читает длительность и размер кадра.
 * @returns {Promise<{ duration, width, height, video, url }>}
 */
export function readVideo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const fail = () => {
      cleanup();
      reject(new Error('Браузер не смог открыть это видео. Нужен формат MP4 (видео H.264) или WebM. Видео с iPhone (MOV/HEVC) нужно сначала перекодировать — подсказка ниже.'));
    };
    const ok = () => {
      if (!video.videoWidth || !Number.isFinite(video.duration)) return;
      cleanup();
      resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight, video, url });
    };
    const timer = setTimeout(fail, 20000);
    function cleanup() { clearTimeout(timer); video.removeEventListener('loadeddata', ok); video.removeEventListener('error', fail); }
    video.addEventListener('loadeddata', ok);
    video.addEventListener('error', fail);
    video.src = url;
  });
}

const FRAME_MAX_WIDTH = 1280;
const FRAME_QUALITY = 0.85;

/** Кадр из видео на секунде t → { blob, ext } (для обложки) */
export async function captureFrame(video, t) {
  const target = Math.max(0, Math.min(t, (video.duration || 1) - 0.05));
  if (Math.abs(video.currentTime - target) > 0.01) {
    await new Promise((resolve) => {
      const done = () => { video.removeEventListener('seeked', done); resolve(); };
      video.addEventListener('seeked', done);
      video.currentTime = target;
      setTimeout(done, 4000);
    });
  }
  const scale = Math.min(1, FRAME_MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const { blob, ext } = await encode(canvas, FRAME_QUALITY);
  if (!blob) throw new Error('Не удалось сохранить кадр');
  return { blob, ext, width: canvas.width, height: canvas.height };
}

/** Тип файла для проверки на сервере */
export const uploadKind = (path) => (/\.(mp4|webm)$/i.test(path) ? 'video' : /\/docs\//.test(path) ? 'doc' : 'image');

/**
 * Загружает файл кусками. onProgress(готово, всего).
 * Каждый кусок повторяется до 3 раз при сбое сети.
 * @returns {Promise<string[]>} sha кусков
 */
export async function uploadBlob(blob, kind, chunkBytes, onProgress) {
  const total = Math.max(1, Math.ceil(blob.size / chunkBytes));
  const shas = [];
  for (let i = 0; i < total; i++) {
    const part = blob.slice(i * chunkBytes, Math.min(blob.size, (i + 1) * chunkBytes), 'application/octet-stream');
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await api.upload(part, kind, i);
        shas.push(r.sha);
        lastErr = null;
        break;
      } catch (e) {
        lastErr = e;
        /* Ошибки «файл не того типа» или «нет входа» повторять бесполезно */
        if (e.status && e.status < 500 && e.status !== 408 && e.status !== 429) break;
        await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      }
    }
    if (lastErr) throw lastErr;
    if (onProgress) onProgress(i + 1, total);
  }
  return shas;
}
