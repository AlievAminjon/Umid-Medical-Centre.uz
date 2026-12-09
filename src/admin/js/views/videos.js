/* Видео первого экрана: главный ролик + до трёх миниатюр */
import { h, icon, button, note, toast, confirmDialog, openModal, formatBytes } from '../dom.js';
import { store, putFile, removeFile, moveFiles, findByStem, previewUrl } from '../store.js';
import { viewHead, uploadBar, uploadBadge, uploadError } from '../components.js';
import { readVideo, captureFrame } from '../media.js';
import { MEDIA_DIRS, PHOTO_EXT, VIDEO_EXT, VIDEO_SLOTS, LIMITS } from '../shared/schema.js';

const DIR = MEDIA_DIRS.videos;
const WARN_BYTES = 12 * 1024 * 1024;

/** Файлы ролика n: { video, mobile, poster } — пути в черновике */
function slotFiles(n) {
  return {
    video: findByStem(`${DIR}/video-${n}`, VIDEO_EXT),
    mobile: findByStem(`${DIR}/video-${n}.mobile`, VIDEO_EXT),
    poster: findByStem(`${DIR}/video-${n}`, PHOTO_EXT)
  };
}
const allSlotPaths = (n) => Object.keys(store.files).filter((p) => p.startsWith(`${DIR}/video-${n}.`));
const usedSlots = () => Array.from({ length: VIDEO_SLOTS }, (_, i) => i + 1).filter((n) => slotFiles(n).video);

const extOf = (file) => {
  const byName = (file.name || '').split('.').pop().toLowerCase();
  if (VIDEO_EXT.includes(byName)) return byName;
  if (file.type === 'video/mp4') return 'mp4';
  if (file.type === 'video/webm') return 'webm';
  return null;
};

const HOWTO = h('div', {},
  h('b', {}, 'Как подготовить видео'),
  h('ul', {},
    h('li', {}, 'Формат MP4 (видео H.264) или WebM. Видео с iPhone (MOV, HEVC) браузеры часто не показывают — его нужно перекодировать.'),
    h('li', {}, 'Ширина около 1280 px, без звука (ролик всё равно играет беззвучно), 10–40 секунд.'),
    h('li', {}, 'Лучше до 8–10 МБ: посетители с телефона не будут ждать. Бесплатная программа HandBrake: пресет «Fast 720p30», галочка «Web Optimized», звук — удалить.')));

/** Проверяет файл и готовит обложку из кадра */
async function prepareVideo(file) {
  const ext = extOf(file);
  if (!ext) throw new Error(/\.mov$/i.test(file.name || '') ? 'Формат MOV (iPhone) не подходит — сохраните ролик как MP4 (H.264).' : 'Нужен файл MP4 или WebM.');
  if (file.size > LIMITS.videoBytes) throw new Error(`Видео весит ${formatBytes(file.size)} — больше допустимых ${formatBytes(LIMITS.videoBytes)}. Сожмите его (подсказка ниже).`);
  const meta = await readVideo(file);
  const poster = await captureFrame(meta.video, Math.min(1.5, meta.duration * 0.1));
  URL.revokeObjectURL(meta.url);
  return { ext, meta: { duration: meta.duration, width: meta.width, height: meta.height }, poster };
}

async function setVideo(n, file) {
  const t = toast.bind(null);
  const p = await prepareVideo(file);
  allSlotPaths(n).forEach((path) => removeFile(path));   /* старый ролик, его лёгкая версия и обложка */
  putFile(`${DIR}/video-${n}.${p.ext}`, file, { name: file.name, ...p.meta });
  putFile(`${DIR}/video-${n}.${p.poster.ext}`, p.poster.blob, { name: 'обложка', width: p.poster.width, height: p.poster.height });
  t(`Видео загружается${file.size > WARN_BYTES ? ' — файл большой, это займёт время' : ''}. Обложка сделана из кадра — её можно выбрать другую.`, file.size > WARN_BYTES ? 'warn' : 'ok', 6000);
}

async function setMobile(n, file) {
  const ext = extOf(file);
  if (!ext) throw new Error('Нужен файл MP4 или WebM.');
  if (file.size > LIMITS.videoBytes) throw new Error(`Файл больше ${formatBytes(LIMITS.videoBytes)}`);
  await readVideo(file).then((m) => URL.revokeObjectURL(m.url));
  const old = slotFiles(n).mobile;
  if (old) removeFile(old);
  putFile(`${DIR}/video-${n}.mobile.${ext}`, file, { name: file.name });
  toast('Лёгкая версия загружается');
}

function setPoster(n, blob, ext, meta = {}) {
  const old = slotFiles(n).poster;
  if (old) removeFile(old);
  putFile(`${DIR}/video-${n}.${ext}`, blob, { name: 'обложка', ...meta });
}

/** Перестановка роликов a и b — файлы переименовываются, повторной загрузки нет */
function swap(a, b) {
  const map = {};
  allSlotPaths(a).forEach((p) => { map[p] = p.replace(`/video-${a}.`, `/video-${b}.`); });
  allSlotPaths(b).forEach((p) => { map[p] = p.replace(`/video-${b}.`, `/video-${a}.`); });
  moveFiles(map);
}

async function removeSlot(n) {
  if (!await confirmDialog(n === 1 ? 'Удалить главное видео? Его место займёт следующий ролик (или фото первого экрана, если роликов не останется).' : 'Удалить этот ролик?', { ok: 'Удалить', danger: true, icon: 'trash' })) return;
  allSlotPaths(n).forEach((p) => removeFile(p));
  /* Сдвигаем следующие ролики, чтобы нумерация шла подряд */
  const map = {};
  for (let k = n + 1; k <= VIDEO_SLOTS; k++) allSlotPaths(k).forEach((p) => { map[p] = p.replace(`/video-${k}.`, `/video-${k - 1}.`); });
  if (Object.keys(map).length) moveFiles(map);
}

/** Окно выбора кадра для обложки */
function chooseFrame(n) {
  const { video: vPath } = slotFiles(n);
  const src = vPath ? previewUrl(vPath) : null;
  if (!src) { toast('Этот ролик ещё не опубликован на сайте и слишком большой для просмотра здесь. Загрузите картинку-обложку файлом.', 'warn', 7000); return; }
  const video = h('video', { src, muted: true, playsinline: true, preload: 'auto', style: { width: '100%', borderRadius: '12px', background: '#000' } });
  video.muted = true;
  const range = h('input', { type: 'range', min: '0', max: '100', step: '0.1', value: '0', style: { width: '100%' } });
  const time = h('span', { class: 'muted small' }, '0:00');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  video.addEventListener('loadedmetadata', () => { range.max = String(video.duration); range.value = String(Math.min(1.5, video.duration * 0.1)); video.currentTime = Number(range.value); time.textContent = fmt(video.currentTime); });
  range.addEventListener('input', () => { video.currentTime = Number(range.value); time.textContent = fmt(Number(range.value)); });
  openModal({
    title: 'Обложка ролика',
    wide: true,
    body: h('div', { class: 'grid' }, h('p', { class: 'muted' }, 'Передвиньте ползунок к удачному кадру — он будет виден, пока ролик загружается, и на телефонах с экономией трафика.'), video, h('div', { class: 'row row--between' }, range, time)),
    actions: [
      { label: 'Отмена' },
      { label: 'Сделать обложкой', variant: 'primary', icon: 'check', onClick: async (close, btn) => {
        try {
          const f = await captureFrame(video, Number(range.value));
          setPoster(n, f.blob, f.ext, { width: f.width, height: f.height });
          toast('Обложка обновлена');
          close();
        } catch (e) { toast(e.message, 'err'); }
      } }
    ]
  });
}

function pickFile(accept, fn) {
  const input = h('input', { type: 'file', accept });
  input.addEventListener('change', () => { const f = input.files[0]; if (f) fn(f); });
  input.click();
}

function run(fn) {
  return (...a) => Promise.resolve(fn(...a)).catch((e) => toast(e.message || String(e), 'err', 8000));
}

function videoCard(n, index, total) {
  const files = slotFiles(n);
  const entry = store.files[files.video];
  const posterSrc = files.poster ? previewUrl(files.poster, { thumb: true }) : null;
  const videoSrc = previewUrl(files.video);
  const meta = (entry && entry.meta) || {};
  const size = entry ? entry.size : 0;
  const media = h('div', { class: `slot${posterSrc || videoSrc ? ' has-image' : ''}` },
    videoSrc
      ? h('video', { src: videoSrc, poster: posterSrc || null, muted: true, controls: true, playsinline: true, preload: 'none' })
      : posterSrc ? h('img', { src: posterSrc, alt: 'Обложка' }) : h('div', { class: 'slot__empty' }, icon('video'), 'Нет превью'),
    h('div', { class: 'slot__badges' }, h('span', { class: 'badge' }, n === 1 ? 'Главное видео' : `Миниатюра ${n - 1}`), uploadBadge(files.video)),
    uploadBar(files.video));

  const mobileRow = files.mobile
    ? h('div', { class: 'row' }, h('span', { class: 'badge badge--ok' }, 'Лёгкая версия есть'), uploadBadge(files.mobile),
      store.files[files.mobile] ? h('span', { class: 'muted small' }, formatBytes(store.files[files.mobile].size)) : null,
      button('Убрать', { size: 'sm', variant: 'ghost', icon: 'trash', onClick: () => removeFile(files.mobile) }))
    : h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Лёгкой версии нет — телефоны получат основной файл.'),
      button('Загрузить', { size: 'sm', icon: 'upload', onClick: () => pickFile('video/mp4,video/webm', run((f) => setMobile(n, f))) }));

  return h('div', { class: 'card video-card' },
    media,
    h('div', { class: 'grid', style: { alignContent: 'start', gap: '12px' } },
      h('div', { class: 'meta-list' },
        meta.duration ? h('div', {}, h('span', {}, 'Длительность'), `${Math.round(meta.duration)} с`) : null,
        meta.width ? h('div', {}, h('span', {}, 'Размер кадра'), `${meta.width}×${meta.height}`) : null,
        size ? h('div', {}, h('span', {}, 'Вес файла'), formatBytes(size), size > WARN_BYTES ? h('span', { class: 'badge badge--warn', style: { marginLeft: '8px' } }, 'тяжёлый') : null) : null,
        h('div', {}, h('span', {}, 'Обложка'), files.poster ? h('span', {}, 'есть', uploadBadge(files.poster)) : h('span', { class: 'badge badge--warn' }, 'нет — рекомендуем добавить'))),
      uploadError(files.video),
      h('div', { class: 'field' }, h('div', { class: 'field__label' }, 'Для телефонов (необязательно)'), mobileRow, h('div', { class: 'field__hint' }, 'Уменьшенная копия того же ролика (около 854 px, 2–3 МБ) — её получат телефоны и миниатюры.')),
      h('div', { class: 'row' },
        button('Выбрать кадр обложки', { size: 'sm', icon: 'photo', onClick: () => chooseFrame(n) }),
        button('Обложка из файла', { size: 'sm', icon: 'upload', onClick: () => pickFile('image/*', run(async (f) => {
          const { processImage } = await import('../media.js');
          const p = await processImage(f, { maxSide: 1280 });
          setPoster(n, p.blob, p.ext, { width: p.width, height: p.height });
          toast('Обложка обновлена');
        })) }),
        button('Заменить видео', { size: 'sm', icon: 'refresh', onClick: () => pickFile('video/mp4,video/webm,.mp4,.webm', run((f) => setVideo(n, f))) })),
      h('div', { class: 'row' },
        button('Выше', { size: 'sm', icon: 'up', variant: 'ghost', disabled: index === 0, onClick: () => swap(n, n - 1) }),
        button('Ниже', { size: 'sm', icon: 'down', variant: 'ghost', disabled: index === total - 1, onClick: () => swap(n, n + 1) }),
        button('Удалить ролик', { size: 'sm', icon: 'trash', variant: 'danger', onClick: () => removeSlot(n) }))));
}

export default {
  id: 'videos',
  title: 'Видео',
  icon: 'video',
  live: true,
  render() {
    const used = usedSlots();
    const add = button(used.length ? 'Добавить ролик' : 'Загрузить видео', {
      variant: 'primary', icon: 'plus', disabled: used.length >= VIDEO_SLOTS,
      onClick: () => pickFile('video/mp4,video/webm,.mp4,.webm', run((f) => setVideo(used.length + 1, f)))
    });
    return h('div', {},
      viewHead('Видео первого экрана', `Главный ролик играет на первом экране главной страницы, до трёх роликов — миниатюрами под ним (посетитель может их переключать). Сейчас: ${used.length} из ${VIDEO_SLOTS}.`, add),
      used.length
        ? h('div', { class: 'grid' }, used.map((n, i) => videoCard(n, i, used.length)))
        : h('div', { class: 'card empty-state' }, icon('video'), h('b', {}, 'Роликов нет'), h('span', {}, 'Пока роликов нет, на первом экране показывается фото (раздел «Фотографии» → «Первый экран главной»).')),
      h('div', { style: { marginTop: '16px' } }, note(HOWTO)));
  }
};
