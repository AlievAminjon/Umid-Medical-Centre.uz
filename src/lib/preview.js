/* ============================================================
   Предпросмотр черновика из админки.
   ------------------------------------------------------------
   Кнопка «Предпросмотр» в админке кладёт черновик в IndexedDB
   этого же сайта (база umid-admin, ключ preview) и открывает
   /ru?preview=1. Здесь черновик применяется поверх опубликованных
   данных до первой отрисовки. Его видит только тот браузер, где
   открыта админка; поисковикам такая страница закрыта (noindex).

   Снимок: { content, photos: { ключ: {url}|{blob} },
             videos: [{ video, mobile, poster }], docs: { id: … } }
   ============================================================ */
import { state, esc } from './core.js';
import { applyContent } from '../data/clinic.js';
import { PHOTO_FILES, VIDEOS, DOC_FILES } from './assets.js';

const FLAG = 'umid.preview';
const DB = 'umid-admin';
const STORE = 'kv';

/** Включён ли предпросмотр: ?preview=1 запоминается на вкладку, ?preview=0 — выключает */
export function previewRequested() {
  if (typeof window !== 'undefined' && window.__UMID_PREVIEW__) return true;
  try {
    const q = window.location.search;
    if (/[?&]preview=1(?:&|$)/.test(q)) { sessionStorage.setItem(FLAG, '1'); return true; }
    if (/[?&]preview=0(?:&|$)/.test(q)) { sessionStorage.removeItem(FLAG); return false; }
    return sessionStorage.getItem(FLAG) === '1';
  } catch { return false; }
}

/** Снимок черновика: из IndexedDB (админка) или window.__UMID_PREVIEW__ (тесты) */
export function readPreviewSnapshot() {
  if (window.__UMID_PREVIEW__) return Promise.resolve(window.__UMID_PREVIEW__);
  return new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(DB, 1); } catch { resolve(null); return; }
    req.onupgradeneeded = () => { try { req.result.createObjectStore(STORE); } catch { /* уже есть */ } };
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const get = db.transaction(STORE, 'readonly').objectStore(STORE).get('preview');
        get.onsuccess = () => { resolve(get.result || null); db.close(); };
        get.onerror = () => { resolve(null); db.close(); };
      } catch { resolve(null); db.close(); }
    };
  });
}

const urlOf = (x) => {
  if (!x) return null;
  if (typeof x === 'string') return x;
  if (x.blob instanceof Blob) return URL.createObjectURL(x.blob);
  return typeof x.url === 'string' ? x.url : null;
};

/** Применяет снимок: данные, фото, видео и документы черновика */
export function applyPreview(snap) {
  state.preview = { found: !!snap, savedAt: snap && snap.savedAt };
  if (!snap) return;

  if (snap.photos) {
    Object.keys(PHOTO_FILES).forEach((k) => delete PHOTO_FILES[k]);
    Object.entries(snap.photos).forEach(([key, v]) => {
      const src = urlOf(v);
      if (src) PHOTO_FILES[key] = { src };
    });
  }
  if (Array.isArray(snap.videos)) {
    VIDEOS.splice(0, VIDEOS.length, ...snap.videos
      .map((v, i) => ({ key: `video-${i + 1}`, src: urlOf(v.video), mobile: urlOf(v.mobile), type: v.type || 'video/mp4', poster: urlOf(v.poster) }))
      .filter((v) => v.src));
  }
  if (snap.docs) {
    Object.keys(DOC_FILES).forEach((k) => delete DOC_FILES[k]);
    Object.entries(snap.docs).forEach(([id, v]) => {
      const src = urlOf(v);
      if (src) DOC_FILES[id] = src;
    });
  }
  if (snap.content) applyContent(snap.content);
}

/** Плашка «Предпросмотр» поверх сайта — с выходом из режима */
export function previewBar() {
  if (!state.preview) return '';
  const when = state.preview.savedAt
    ? new Date(state.preview.savedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : '';
  const text = state.preview.found
    ? `Предпросмотр черновика${when ? ` от ${when}` : ''} — изменения ещё не опубликованы`
    : 'Черновик для предпросмотра не найден — откройте предпросмотр из админки';
  return `<div class="preview-bar" role="status">
    <span>${esc(text)}</span>
    <a href="?preview=0" data-preview-exit>Выйти из предпросмотра</a>
  </div>`;
}
