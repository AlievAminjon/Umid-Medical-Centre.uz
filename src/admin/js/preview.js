/* ============================================================
   Предпросмотр: снимок черновика → IndexedDB → сайт с ?preview=1.
   Сайт (src/lib/preview.js) читает снимок до первой отрисовки.
   Новые файлы передаются как Blob, опубликованные — адресом.
   ============================================================ */
import { store, getBlob, previewUrl, findByStem } from './store.js';
import { idbSet } from './idb.js';
import { MEDIA_DIRS, PHOTO_EXT, VIDEO_EXT, DOC_EXT, PHOTO_SLOTS, VIDEO_SLOTS } from './shared/schema.js';
import { doctorPhotoPath } from './views/doctors.js';

function source(path) {
  if (!path) return null;
  const e = store.files[path];
  if (!e) return null;
  if (e.local) { const blob = getBlob(e.id); return blob ? { blob } : null; }
  const url = previewUrl(path);
  return url ? { url } : null;
}

export async function openPreview(lang = 'ru') {
  const photos = {};
  Object.keys(PHOTO_SLOTS).forEach((key) => {
    const s = source(findByStem(`${MEDIA_DIRS.photos}/${key}`, PHOTO_EXT));
    if (s) photos[key] = s;
  });
  (store.content.doctors || []).forEach((d) => {
    const s = source(doctorPhotoPath(d.slug));
    if (s) photos['doctors/' + d.slug] = s;
  });
  const videos = [];
  for (let n = 1; n <= VIDEO_SLOTS; n++) {
    const vPath = findByStem(`${MEDIA_DIRS.videos}/video-${n}`, VIDEO_EXT);
    if (!vPath) continue;
    const video = source(vPath);
    if (!video) continue;
    videos.push({
      video,
      mobile: source(findByStem(`${MEDIA_DIRS.videos}/video-${n}.mobile`, VIDEO_EXT)),
      poster: source(findByStem(`${MEDIA_DIRS.videos}/video-${n}`, PHOTO_EXT)),
      type: /\.webm$/.test(vPath) ? 'video/webm' : 'video/mp4'
    });
  }
  const docs = {};
  store.labels.documents.filter((d) => !d.route).forEach((d) => {
    const s = source(findByStem(`${MEDIA_DIRS.docs}/${d.id}`, DOC_EXT));
    if (s) docs[d.id] = s;
  });
  await idbSet('preview', { content: JSON.parse(JSON.stringify(store.content)), photos, videos, docs, savedAt: Date.now() });
  window.open(`/${lang}?preview=1`, 'umid-preview');
}
