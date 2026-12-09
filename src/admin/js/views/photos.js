/* Фотографии: места на сайте, загрузка, фокусная точка, удаление */
import { h, icon, button, note, toast, confirmDialog, formatBytes, fill } from '../dom.js';
import { store, change, changeQuiet, putFile, removeFile, findByStem, previewUrl } from '../store.js';
import { viewHead, uploadBar, uploadBadge, uploadError, pickFocus, enableDrop, parsePos } from '../components.js';
import { processImage } from '../media.js';
import { MEDIA_DIRS, PHOTO_EXT, PHOTO_SLOTS } from '../shared/schema.js';

/* Что за место и где его видно на сайте */
export const SLOT_INFO = {
  hero: { title: 'Первый экран главной', where: 'Главная, справа от заголовка. Видно, только пока на первом экране нет видео.', orient: 'вертикальное' },
  facade: { title: 'Фасад и вход', where: '«О клинике» — галерея: как найти клинику с улицы.', orient: 'горизонтальное' },
  reception: { title: 'Ресепшен', where: 'Главная (блок «Клиника изнутри») и галерея «О клинике».', orient: 'горизонтальное' },
  cabinet: { title: 'Кабинет врача', where: 'Главная, карточки услуг, страницы услуг, «О клинике».', orient: 'вертикальное' },
  equipment: { title: 'Оборудование', where: 'Главная («Клиника изнутри», «Технологии»), карточки услуг, галерея.', orient: 'горизонтальное' },
  sterilization: { title: 'Стерилизационная', where: 'Галерея «О клинике».', orient: 'горизонтальное' },
  team: { title: 'Команда', where: 'Галерея «О клинике» и страница врача, у которого нет своего фото.', orient: 'широкое горизонтальное' }
};
const ORDER = ['hero', 'facade', 'reception', 'cabinet', 'equipment', 'sterilization', 'team'];

export const slotPath = (key) => findByStem(`${MEDIA_DIRS.photos}/${key}`, PHOTO_EXT);

async function upload(key, file, statusEl) {
  fill(statusEl, h('span', { class: 'muted small' }, 'Готовим фото…'));
  try {
    const p = await processImage(file, { maxSide: 2400 });
    /* Старые файлы этого места (другого формата) удаляются */
    Object.keys(store.files).filter((x) => new RegExp(`^${MEDIA_DIRS.photos}/${key}\\.`).test(x)).forEach((x) => removeFile(x));
    putFile(`${MEDIA_DIRS.photos}/${key}.${p.ext}`, p.blob, { name: file.name, width: p.width, height: p.height });
    toast(`Фото «${SLOT_INFO[key].title}» загружается — оно появится на сайте после публикации`);
    if (p.original.width < 1000 && p.original.height < 1000) toast('Фото небольшое — на большом экране может быть нечётким. Лучше от 1600 px.', 'warn', 6000);
  } catch (e) {
    fill(statusEl, h('div', { class: 'field__error' }, e.message));
  }
}

function slotCard(key) {
  const info = SLOT_INFO[key];
  const ratio = PHOTO_SLOTS[key];
  const path = slotPath(key);
  const src = path ? previewUrl(path, { thumb: true }) : null;
  const pos = (store.content.photos && store.content.photos[key] && store.content.photos[key].pos) || '50% 50%';
  const [x, y] = parsePos(pos);
  const status = h('div', {});
  const input = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', tabindex: '-1' });
  input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) upload(key, f, status); });

  const slot = h('div', { class: `slot${src ? ' has-image' : ''}`, style: { aspectRatio: ratio }, tabindex: src ? null : '0', role: src ? null : 'button', 'aria-label': src ? null : `Загрузить фото: ${info.title}` },
    src ? h('img', { src, alt: info.title, style: { objectPosition: `${x}% ${y}%` } })
      : h('div', { class: 'slot__empty' }, icon('upload'), h('b', {}, 'Загрузить фото'), h('span', {}, `${info.orient}, перетащите сюда или нажмите`)),
    path ? h('div', { class: 'slot__badges' }, uploadBadge(path)) : null,
    path ? uploadBar(path) : null);
  if (!src) {
    slot.addEventListener('click', () => input.click());
    slot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  }
  enableDrop(slot, (f) => upload(key, f, status));

  const entry = path ? store.files[path] : null;
  return h('div', { class: 'card photo-card' },
    h('div', { class: 'photo-card__meta' },
      h('b', {}, info.title),
      h('span', { class: 'muted small' }, info.where),
      h('span', { class: 'small' }, `Пропорции рамки ${ratio.replace('/', ':')} · ${info.orient}`)),
    slot,
    status,
    path ? uploadError(path) : null,
    h('div', { class: 'row' },
      button(src ? 'Заменить' : 'Выбрать фото', { size: 'sm', icon: 'upload', onClick: () => input.click() }),
      src ? button('Главное на фото', {
        size: 'sm', icon: 'target',
        onClick: async () => {
          const full = previewUrl(path) || src;
          const p = await pickFocus(full, pos, [ratio, '4/3', '1/1', '16/9']);
          if (p) change((c) => { c.photos = c.photos || {}; c.photos[key] = { pos: p }; });
        }
      }) : null,
      src ? button('Удалить', {
        size: 'sm', icon: 'trash', variant: 'ghost',
        onClick: async () => {
          if (!await confirmDialog(`Убрать фото «${info.title}»? На его месте снова будет аккуратная заглушка.`, { ok: 'Убрать', danger: true })) return;
          removeFile(path);
          changeQuiet((c) => { if (c.photos) delete c.photos[key]; });
        }
      }) : null,
      entry && !entry.local && entry.size ? h('span', { class: 'muted small' }, formatBytes(entry.size)) : null),
    input);
}

export default {
  id: 'photos',
  title: 'Фотографии',
  icon: 'photo',
  live: true,
  render() {
    const videos = Object.keys(store.files).some((p) => /^src\/assets\/videos\/video-\d\.(mp4|webm)$/.test(p));
    return h('div', {},
      viewHead('Фотографии', 'Каждое фото встаёт на своё место на сайте. Загружайте как есть — админка сама уменьшит снимок, а сайт сделает версии для телефона и компьютера.'),
      h('div', { style: { marginBottom: '16px' } }, note(h('span', {}, 'Сайт обрезает фото под рамку. Если на превью обрезалось важное — нажмите ', h('b', {}, '«Главное на фото»'), ' и отметьте это место. ',
        videos ? 'Фото первого экрана сейчас не видно — на его месте видео.' : ''))),
      h('div', { class: 'grid grid--auto' }, ORDER.map(slotCard)),
      h('div', { style: { marginTop: '16px' } }, note('Фото врачей загружаются в карточке врача (раздел «Врачи»), обложки роликов — в разделе «Видео».')));
  }
};
