/* ============================================================
   Предпросмотр: снимок черновика → IndexedDB → сайт с ?preview=1.
   Сайт (src/lib/preview.js) читает снимок до первой отрисовки.
   Новые файлы передаются как Blob, опубликованные — адресом.
   ============================================================ */
import { store, clone, getBlob, previewUrl } from './store.js';
import { idbSet } from './idb.js';
import { PHOTO_SLOTS } from './shared/schema.js';
import { slotPath } from './views/photos.js';
import { doctorPhotoPath } from './views/doctors.js';
import { slotFiles, usedSlots } from './views/videos.js';
import { docPath } from './views/documents.js';

function source(path) {
  if (!path) return null;
  const e = store.files[path];
  if (!e) return null;
  if (e.local) { const blob = getBlob(e.id); return blob ? { blob } : null; }
  const url = previewUrl(path);
  return url ? { url } : null;
}

export async function openPreview() {
  const photos = {};
  Object.keys(PHOTO_SLOTS).forEach((key) => {
    const s = source(slotPath(key));
    if (s) photos[key] = s;
  });
  (store.content.doctors || []).forEach((d) => {
    const s = source(doctorPhotoPath(d.slug));
    if (s) photos['doctors/' + d.slug] = s;
  });
  const videos = usedSlots().map((n) => {
    const files = slotFiles(n);
    return {
      video: source(files.video),
      mobile: source(files.mobile),
      poster: source(files.poster),
      type: /\.webm$/.test(files.video) ? 'video/webm' : 'video/mp4'
    };
  }).filter((v) => v.video);
  const docs = {};
  store.labels.documents.filter((d) => !d.route).forEach((d) => {
    const s = source(docPath(d.id));
    if (s) docs[d.id] = s;
  });
  await idbSet('preview', { content: clone(store.content), photos, videos, docs, savedAt: Date.now() });
  window.open('/ru?preview=1', 'umid-preview');
}
