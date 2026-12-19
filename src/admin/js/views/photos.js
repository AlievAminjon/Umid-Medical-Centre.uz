/* Фотографии: места на сайте, загрузка, фокусная точка, удаление */
import { h, icon, button, note, toast, confirmDialog, formatBytes, fill } from '../dom.js';
import { store, change, changeQuiet, putFile, removeFile, findByStem, previewUrl } from '../store.js';
import { viewHead, uploadBar, uploadBadge, uploadError, pickFocus, enableDrop, parsePos } from '../components.js';
import { processImage } from '../media.js';
import { MEDIA_DIRS, PHOTO_EXT, PHOTO_SLOTS, SERVICE_SLUGS, servicePhotoKey } from '../shared/schema.js';

/* Что за место и где его видно на сайте */
export const SLOT_INFO = {
  hero: { title: 'Первый экран главной', where: 'Главная, справа от заголовка. Видно, только пока на первом экране нет видео.', orient: 'вертикальное' },
  facade: { title: 'Фасад и вход', where: '«О клинике» — галерея: как найти клинику с улицы.', orient: 'горизонтальное' },
  reception: { title: 'Ресепшен', where: 'Главная (блок «Клиника изнутри») и галерея «О клинике».', orient: 'горизонтальное' },
  cabinet: { title: 'Кабинет врача', where: 'Главная, «О клинике»; карточка «Терапия» и страницы услуг, пока у них нет своего фото.', orient: 'вертикальное' },
  equipment: { title: 'Оборудование', where: 'Главная («Клиника изнутри», «Технологии»); карточка «Отбеливание», пока у неё нет своего фото.', orient: 'горизонтальное' },
  sterilization: { title: 'Стерилизационная', where: 'Галерея «О клинике».', orient: 'горизонтальное' },
  team: { title: 'Команда', where: 'Галерея «О клинике» и страница врача, у которого нет своего фото.', orient: 'широкое горизонтальное' }
};
/** Фото клиники — в порядке раздела */
export const CLINIC_SLOTS = ['hero', 'facade', 'reception', 'cabinet', 'equipment', 'sterilization', 'team'];

/** Свои фото карточек услуг ('service-therapy'…) — в порядке карточек на сайте */
export const SERVICE_SLOTS = SERVICE_SLUGS.map(servicePhotoKey);

/* Что стоит на карточке, пока у услуги нет своего фото: «Терапия» и «Отбеливание»
   берут общее фото клиники, если оно загружено (SERVICE_FALLBACK_PHOTO в src/components/ui.js),
   остальные — без фото */
const SERVICE_FALLBACK = { therapy: 'cabinet', whitening: 'equipment' };

/** Подписи места: название, где его видно на сайте, ориентация снимка */
export function slotInfo(key) {
  if (SLOT_INFO[key]) return SLOT_INFO[key];
  const slug = SERVICE_SLUGS.find((s) => servicePhotoKey(s) === key) || key;
  const name = (store.labels && store.labels.services && store.labels.services[slug]) || slug;
  const fallback = SERVICE_FALLBACK[slug];
  return {
    title: name,
    where: 'Карточка услуги на главной и в разделе «Услуги», а также страница этой услуги.',
    orient: 'горизонтальное',
    frame: 'Снимок 4:3, лучше 2000×1500: слева на карточке текст, фото видно в овале справа',
    ratios: ['4/3', '1/1', '4/4.4'],
    empty: fallback && slotPath(fallback) ? `Сейчас на карточке фото «${SLOT_INFO[fallback].title}».` : 'Сейчас карточка без фото.',
    removed: 'Карточка услуги вернётся к прежнему виду.'
  };
}

export const slotPath = (key) => findByStem(`${MEDIA_DIRS.photos}/${key}`, PHOTO_EXT);

async function upload(key, file, statusEl) {
  fill(statusEl, h('span', { class: 'muted small' }, 'Готовим фото…'));
  try {
    const p = await processImage(file, { maxSide: 2400 });
    /* Старые файлы этого места (другого формата) удаляются */
    Object.keys(store.files).filter((x) => new RegExp(`^${MEDIA_DIRS.photos}/${key}\\.`).test(x)).forEach((x) => removeFile(x));
    putFile(`${MEDIA_DIRS.photos}/${key}.${p.ext}`, p.blob, { name: file.name, width: p.width, height: p.height });
    toast(`Фото «${slotInfo(key).title}» загружается — оно появится на сайте после публикации`);
    if (p.original.width < 1000 && p.original.height < 1000) toast('Фото небольшое — на большом экране может быть нечётким. Лучше от 1600 px.', 'warn', 6000);
  } catch (e) {
    fill(statusEl, h('div', { class: 'field__error' }, e.message));
  }
}

function slotCard(key) {
  const info = slotInfo(key);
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
      h('span', { class: 'small' }, `${info.frame || `Пропорции рамки ${ratio.replace('/', ':')}`} · ${info.orient}`),
      !src && info.empty ? h('span', { class: 'muted small' }, info.empty) : null),
    slot,
    status,
    path ? uploadError(path) : null,
    h('div', { class: 'row' },
      button(src ? 'Заменить' : 'Выбрать фото', { size: 'sm', icon: 'upload', onClick: () => input.click() }),
      src ? button('Главное на фото', {
        size: 'sm', icon: 'target',
        onClick: async () => {
          const full = previewUrl(path) || src;
          const p = await pickFocus(full, pos, info.ratios || [ratio, '4/3', '1/1', '16/9']);
          if (p) change((c) => { c.photos = c.photos || {}; c.photos[key] = { pos: p }; });
        }
      }) : null,
      src ? button('Удалить', {
        size: 'sm', icon: 'trash', variant: 'ghost',
        onClick: async () => {
          if (!await confirmDialog(`Убрать фото «${info.title}»? ${info.removed || 'На его месте снова будет аккуратная заглушка.'}`, { ok: 'Убрать', danger: true })) return;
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
      h('div', { class: 'grid grid--auto' }, CLINIC_SLOTS.map(slotCard)),
      h('div', { class: 'view__sub' },
        h('h2', {}, 'Карточки услуг'),
        h('p', { class: 'muted' }, 'Своё фото для каждой услуги. Карточка с фото на главной и в разделе «Услуги» выглядит как «Терапия»: снимок на всю карточку, название поверх. Это же фото встанет на страницу услуги. Пока фото нет, карточка остаётся как сейчас.')),
      h('div', { class: 'grid grid--auto' }, SERVICE_SLOTS.map(slotCard)),
      h('div', { style: { marginTop: '16px' } }, note('Фото врачей загружаются в карточке врача (раздел «Врачи»), обложки роликов — в разделе «Видео».')));
  }
};
