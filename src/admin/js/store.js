/* ============================================================
   Состояние админки.
   ------------------------------------------------------------
   base   — то, что сейчас в GitHub (опубликовано или публикуется)
   draft  — правки: данные (content) и файлы (files: путь → запись)
   Черновик сохраняется сам: текст — в localStorage, выбранные
   файлы — в IndexedDB. Закрыли вкладку — ничего не потерялось.
   Файлы загружаются на сервер сразу после выбора, в фоне;
   «Опубликовать» только собирает всё в один коммит.
   ============================================================ */
import { api, fileUrl } from './api.js';
import { idbGet, idbSet, idbDel, idbKeys } from './idb.js';
import { uploadBlob, uploadKind } from './media.js';
import { validateContent } from './shared/validate.js';

const DRAFT_KEY = 'umid.admin.draft.v1';
const PROXY_LIMIT = 4 * 1024 * 1024;

const clone = (v) => JSON.parse(JSON.stringify(v));
const stable = (v) => JSON.stringify(v);

export const store = {
  status: null,       /* ответ status: что настроено */
  base: null,         /* ответ state: данные и файлы из GitHub */
  published: null,    /* /admin/published.json: что уже на сайте */
  labels: null,       /* /admin/labels.json: названия на русском */
  content: null,      /* данные черновика */
  files: {},          /* файлы черновика: путь → { sha, size } | { local, id, … } */
  savedAt: null,
  draftBase: null     /* contentSha, с которого начат восстановленный черновик */
};

const blobs = new Map();        /* id → Blob выбранного файла */
const urls = new Map();         /* id → objectURL для превью */
const listeners = new Set();
let persistTimer = null;

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
function notify() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

/* ---------------- Загрузка и черновик ---------------- */

export function setBase(state) {
  store.base = state;
  store.content = clone(state.content || {});
  store.files = clone(state.files || {});
  store.draftBase = null;
}

/* Черновик из браузера начат на данных, которые с тех пор уже
   опубликовали заново (с другого устройства или прямо в GitHub).
   Публикация тогда спросит, что оставить, а не затрёт сайт молча. */
const draftBaseSha = () => store.draftBase || (store.base && store.base.contentSha);
export const draftIsStale = () => !!(store.draftBase && store.base && store.draftBase !== store.base.contentSha);

/** Восстанавливает черновик после перезагрузки страницы */
export async function restoreDraft() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch { raw = null; }
  if (!raw || raw.v !== 1 || !raw.content) return false;
  store.content = raw.content;
  store.files = raw.files || {};
  store.savedAt = raw.savedAt || null;
  store.draftBase = raw.baseContentSha || null;
  for (const [path, e] of Object.entries(store.files)) {
    if (!e.local) continue;
    const blob = await idbGet('blob:' + e.id);
    if (blob) blobs.set(e.id, blob);
    if (e.status !== 'done') {
      if (blob) startUpload(path);
      else { e.status = 'error'; e.error = 'Файл не сохранился в браузере — выберите его заново'; }
    }
  }
  notify();
  return hasChanges();
}

function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      if (!hasChanges()) { localStorage.removeItem(DRAFT_KEY); store.savedAt = null; return; }
      store.savedAt = new Date().toISOString();
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        v: 1,
        baseHead: store.base && store.base.head,
        baseContentSha: draftBaseSha(),
        savedAt: store.savedAt,
        content: store.content,
        files: store.files
      }));
    } catch { /* приватный режим или нет места — черновик живёт только в памяти */ }
  }, 250);
}

/** Изменить данные черновика: change((c) => { c.contacts.phone = … }) */
export function change(mutator, { silent = false } = {}) {
  mutator(store.content);
  persist();
  if (!silent) notify();
}

/** Сохранить без перерисовки — для полей ввода (чтобы не терять фокус) */
export const changeQuiet = (mutator) => { mutator(store.content); persist(); notifyStatus(); };

/* Лёгкое оповещение: только счётчик изменений в шапке, без перерисовки раздела */
const statusListeners = new Set();
export const subscribeStatus = (fn) => { statusListeners.add(fn); return () => statusListeners.delete(fn); };
function notifyStatus() { statusListeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }
listeners.add(notifyStatus);

/* ---------------- Файлы ---------------- */

const newId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/**
 * Кладёт новый файл по пути (заменяя старый) и сразу начинает загрузку.
 * meta — что показать в интерфейсе (размеры, длительность…).
 */
export function putFile(path, blob, meta = {}) {
  const prev = store.files[path];
  if (prev && prev.local) dropLocal(prev);
  const id = newId();
  blobs.set(id, blob);
  idbSet('blob:' + id, blob);
  store.files[path] = { local: true, id, size: blob.size, type: blob.type, name: meta.name || '', meta, status: 'queued', done: 0, total: 0, chunks: [] };
  persist();
  notify();
  startUpload(path);
  return store.files[path];
}

export function removeFile(path) {
  const e = store.files[path];
  if (!e) return;
  if (e.local) dropLocal(e);
  delete store.files[path];
  persist();
  notify();
}

/** Переносит файл на другой путь (переименование врача, порядок видео) — без повторной загрузки */
export function moveFile(from, to) {
  if (from === to || !store.files[from]) return;
  if (store.files[to] && store.files[to].local) dropLocal(store.files[to]);
  store.files[to] = store.files[from];
  delete store.files[from];
  persist();
  notify();
}

/** Несколько переносов разом (например, перестановка видео): { старый путь: новый } */
export function moveFiles(map) {
  const taken = {};
  for (const from of Object.keys(map)) { if (store.files[from]) taken[from] = store.files[from]; delete store.files[from]; }
  for (const [from, to] of Object.entries(map)) { if (taken[from]) store.files[to] = taken[from]; }
  persist();
  notify();
}

function dropLocal(e) {
  blobs.delete(e.id);
  idbDel('blob:' + e.id);
  const u = urls.get(e.id);
  if (u) { URL.revokeObjectURL(u); urls.delete(e.id); }
  e.cancelled = true;
}

/** Пути черновика, подходящие под регулярное выражение */
export const findFiles = (re) => Object.keys(store.files).filter((p) => re.test(p)).sort();

/** Файл по базовому пути без расширения: photo('src/assets/photos/facade') */
export function findByStem(stem, exts) {
  const re = new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(${exts.join('|')})$`, 'i');
  return findFiles(re)[0] || null;
}

export const getBlob = (id) => blobs.get(id) || null;

/** Адрес для превью: выбранный файл, опубликованный файл или файл из GitHub через сервер */
export function previewUrl(path, { thumb = false } = {}) {
  const e = store.files[path];
  if (!e) return null;
  if (e.local) {
    const b = blobs.get(e.id);
    if (!b) return null;
    if (!urls.has(e.id)) urls.set(e.id, URL.createObjectURL(b));
    return urls.get(e.id);
  }
  const pub = store.published && store.published.files && store.published.files[path];
  if (pub && pub.sha === e.sha && pub.url) return '/' + ((thumb && pub.thumb) || pub.url);
  if (e.size <= PROXY_LIMIT) return fileUrl(path, e.sha);
  return null;
}

/* ---------------- Загрузка на сервер ---------------- */

export function startUpload(path) {
  const e = store.files[path];
  if (!e || !e.local) return;
  const blob = blobs.get(e.id);
  if (!blob) { e.status = 'error'; e.error = 'Файл не найден — выберите его заново'; notify(); return; }
  e.status = 'uploading';
  e.error = '';
  e.done = 0;
  e.total = Math.max(1, Math.ceil(blob.size / ((store.base && store.base.chunkBytes) || 3.5 * 1048576)));
  notify();
  uploadBlob(blob, uploadKind(path), (store.base && store.base.chunkBytes) || 3.5 * 1048576, (done, total) => {
    if (e.cancelled) return;
    e.done = done;
    e.total = total;
    notify();
  }).then((chunks) => {
    if (e.cancelled) return;
    e.chunks = chunks;
    e.status = 'done';
    persist();
    notify();
  }).catch((err) => {
    if (e.cancelled) return;
    e.status = 'error';
    e.error = err.message || 'Не удалось загрузить файл';
    persist();
    notify();
  });
}

/** Файлы, которые ещё грузятся или не загрузились */
export function uploadsState() {
  const list = Object.entries(store.files).filter(([, e]) => e.local);
  const pending = list.filter(([, e]) => e.status === 'queued' || e.status === 'uploading');
  const failed = list.filter(([, e]) => e.status === 'error');
  const parts = list.reduce((a, [, e]) => [a[0] + (e.status === 'done' ? e.total || 1 : e.done || 0), a[1] + (e.total || 1)], [0, 0]);
  return { pending, failed, percent: parts[1] ? Math.round((parts[0] / parts[1]) * 100) : 100 };
}

/* ---------------- Что изменилось ---------------- */

const norm = (c) => {
  const v = validateContent(c || {}).value;
  delete v.updatedAt;
  return v;
};

const SECTIONS = {
  contacts: ['contacts', 'socials', 'site'],
  doctors: ['doctors'],
  photos: ['photos'],
  prices: ['prices', 'servicePrices'],
  reviews: ['reviews', 'reviewSources']
};

/** Разделы, в которых есть неопубликованные изменения: Set('contacts', 'doctors', 'videos', …) */
export function changedSections() {
  const out = new Set();
  if (!store.base) return out;
  const a = norm(store.base.content);
  const b = norm(store.content);
  for (const [section, keys] of Object.entries(SECTIONS)) {
    if (keys.some((k) => stable(a[k]) !== stable(b[k]))) out.add(section);
  }
  for (const path of fileDiffPaths()) {
    if (/\/photos\/doctors\//.test(path)) out.add('doctors');
    else if (/\/photos\//.test(path)) out.add('photos');
    else if (/\/videos\//.test(path)) out.add('videos');
    else if (/\/docs\//.test(path)) out.add('documents');
  }
  return out;
}

function fileDiffPaths() {
  const base = (store.base && store.base.files) || {};
  const paths = new Set([...Object.keys(base), ...Object.keys(store.files)]);
  return [...paths].filter((p) => {
    const a = base[p];
    const b = store.files[p];
    if (!a || !b) return true;
    return !!b.local || a.sha !== b.sha;
  });
}

export const hasChanges = () => changedSections().size > 0;

/** Список изменений файлов для публикации */
export function fileChanges() {
  const base = (store.base && store.base.files) || {};
  return fileDiffPaths().map((path) => {
    const b = store.files[path];
    if (!b) return { path, delete: true };
    if (b.local) return { path, chunks: b.chunks };
    return { path, chunks: [b.sha] };
  }).filter((f) => f.delete ? !!base[f.path] : true);
}

const SECTION_NAMES = { contacts: 'контакты и ссылки', doctors: 'врачи', photos: 'фото', videos: 'видео', prices: 'цены', reviews: 'отзывы', documents: 'документы' };
export const sectionName = (s) => SECTION_NAMES[s] || s;

/** Текст коммита: «контакты и ссылки, врачи, фото» */
export const changeSummary = () => [...changedSections()].map(sectionName).join(', ');

/** Ошибки данных черновика (те же правила, что на сервере и при сборке) */
export const draftErrors = () => validateContent(store.content || {}).errors;

/* ---------------- Публикация ---------------- */

export async function publish({ force = false } = {}) {
  const up = uploadsState();
  if (up.pending.length) throw new Error('Дождитесь окончания загрузки файлов');
  if (up.failed.length) throw new Error('Некоторые файлы не загрузились — загрузите их заново или удалите');
  const result = await api.publish({
    baseContentSha: force ? undefined : draftBaseSha(),
    force,
    content: store.content,
    files: fileChanges(),
    message: changeSummary()
  });
  await clearDraftStorage();
  return result;
}

/** Отбросить все правки и вернуться к опубликованному */
export async function discardDraft() {
  Object.values(store.files).forEach((e) => { if (e.local) dropLocal(e); });
  await clearDraftStorage();
  setBase(store.base);
  notify();
}

async function clearDraftStorage() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* нет доступа */ }
  store.savedAt = null;
  const keys = await idbKeys();
  await Promise.all(keys.filter((k) => String(k).startsWith('blob:')).map((k) => idbDel(k)));
}

/** После публикации: свежие данные из GitHub становятся основой */
export async function reloadBase() {
  const state = await api.state();
  Object.values(store.files).forEach((e) => { if (e.local) dropLocal(e); });
  setBase(state);
  notify();
  return state;
}

export { notify };
