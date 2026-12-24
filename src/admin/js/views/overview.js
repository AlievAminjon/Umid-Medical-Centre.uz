/* Обзор: что заполнено, что осталось, состояние публикации */
import { h, icon, button, formatDate, plural } from '../dom.js';
import { store, changedSections, sectionName } from '../store.js';
import { viewHead } from '../components.js';
import { slotPath, slotInfo, CLINIC_SLOTS, SERVICE_SLOTS } from './photos.js';
import { doctorPhotoPath } from './doctors.js';
import { VIDEO_SLOTS } from '../shared/schema.js';

function checklist() {
  const c = store.content;
  const items = [];
  const add = (done, title, sub, route) => items.push({ done, title, sub, route });

  const doctors = c.doctors || [];
  const ph = doctors.filter((d) => d.placeholder).length;
  const real = doctors.filter((d) => !d.placeholder);
  const noPhoto = real.filter((d) => !doctorPhotoPath(d.slug)).length;
  add(real.length > 0 && !ph, 'Врачи', ph ? `${ph} ${plural(ph, 'карточка-заготовка', 'карточки-заготовки', 'карточек-заготовок')} без данных` : real.length ? `${real.length} ${plural(real.length, 'врач', 'врача', 'врачей')}${noPhoto ? `, без фото: ${noPhoto}` : ''}` : 'Добавьте врачей клиники', 'doctors');

  const slots = CLINIC_SLOTS.filter((k) => k !== 'hero');
  const empty = slots.filter((k) => !slotPath(k));
  add(!empty.length, 'Фотографии клиники', empty.length ? `Пустых мест: ${empty.length} из ${slots.length} (${empty.map((k) => slotInfo(k).title.toLowerCase()).join(', ')})` : 'Все места заполнены', 'photos');

  const noSvcPhoto = SERVICE_SLOTS.filter((k) => !slotPath(k));
  add(!noSvcPhoto.length, 'Фото услуг', !noSvcPhoto.length ? 'У всех карточек услуг есть фото'
    : noSvcPhoto.length === SERVICE_SLOTS.length ? 'Пока нет — карточки услуг без своих фото'
      : `Без фото: ${noSvcPhoto.map((k) => slotInfo(k).title.toLowerCase()).join(', ')}`, 'photos');

  const videos = Array.from({ length: VIDEO_SLOTS }, (_, i) => i + 1).filter((n) => Object.keys(store.files).some((p) => new RegExp(`/videos/video-${n}\\.(mp4|webm)$`).test(p))).length;
  add(videos > 0, 'Видео первого экрана', videos ? `${videos} из ${VIDEO_SLOTS}${videos < VIDEO_SLOTS ? ' — можно добавить ещё миниатюры' : ''}` : 'Роликов нет — на первом экране фото', 'videos');

  const prices = Object.keys(c.prices || {}).length;
  add(prices > 0, 'Цены', prices ? `Заполнено позиций прайса: ${prices}` : 'Прайс пуст — на сайте вместо сумм «Спросить цену»', 'prices');

  add(!!(c.contacts && c.contacts.coords), 'Точка основного филиала на карте', c.contacts && c.contacts.coords ? 'Указана' : 'Кнопки карт ищут клинику по адресу — точнее с точкой', 'contacts');
  const socials = Object.values(c.socials || {}).filter(Boolean).length;
  add(socials > 0, 'Соцсети', socials ? `Указано: ${socials}` : 'Instagram и другие соцсети не указаны', 'contacts');

  const reviews = (c.reviews || []).length;
  const sources = Object.values(c.reviewSources || {}).filter(Boolean).length;
  add(reviews > 0 || sources > 0, 'Отзывы', reviews ? `${reviews} ${plural(reviews, 'отзыв', 'отзыва', 'отзывов')}` : sources ? 'Есть ссылки на площадки, отзывов пока нет' : 'Нет ни отзывов, ни ссылок на площадки — раздел на главной скрыт', 'reviews');

  const docs = store.labels.documents.filter((d) => !d.route);
  const missing = docs.filter((d) => !Object.keys(store.files).some((p) => p.startsWith(`src/assets/docs/${d.id}.`)));
  add(!missing.length, 'Документы', missing.length ? `Не загружены и на сайте не показаны: ${missing.map((d) => d.title.toLowerCase()).join(', ')}` : 'Все загружены', 'documents');

  add(!!(store.status && store.status.configured.telegram), 'Заявки в Telegram', store.status && store.status.configured.telegram ? 'Заявки с сайта приходят в Telegram' : 'Не настроено — заявки с сайта не доставляются', 'settings');
  return items;
}

export default {
  id: 'overview',
  title: 'Обзор',
  icon: 'home',
  render(ctx) {
    const items = checklist();
    const done = items.filter((i) => i.done).length;
    const pct = Math.round((done / items.length) * 100);
    const changed = [...changedSections()];
    const b = store.base || {};

    const todo = h('div', { class: 'todo' }, items
      .sort((a, b2) => Number(a.done) - Number(b2.done))
      .map((it) => h('a', { class: 'todo__item', href: `#/${it.route}` },
        icon(it.done ? 'checkCircle' : 'alert', it.done ? 'ok' : 'warn'),
        h('span', {}, h('b', {}, it.title), h('small', {}, it.sub)),
        icon('up', 'chev'))));
    todo.querySelectorAll('.chev').forEach((s) => { s.style.transform = 'rotate(90deg)'; s.style.color = 'var(--muted)'; });

    return h('div', {},
      viewHead('Здравствуйте!', 'Здесь собрано всё, что видно на сайте: врачи, фото, видео, цены, отзывы и контакты. Правки копятся в черновике — на сайт они попадают одной кнопкой «Опубликовать».',
        button('Открыть сайт', { icon: 'external', href: '/ru', target: '_blank' })),
      h('div', { class: 'stats' },
        h('div', { class: 'card stat' }, h('div', { class: 'ring', style: { '--p': String(pct) } }, h('span', {}, `${pct}%`)),
          h('div', {}, h('b', {}, 'Сайт заполнен'), h('span', { class: 'muted small' }, `${done} из ${items.length} пунктов`))),
        h('div', { class: 'card stat' }, h('div', { class: 'stat__ico' }, icon(changed.length ? 'edit' : 'checkCircle')),
          h('div', {}, h('b', {}, changed.length ? 'Есть неопубликованные правки' : 'Всё опубликовано'),
            h('span', { class: 'muted small' }, changed.length ? changed.map(sectionName).join(', ') : (b.updatedAt ? `последнее изменение ${formatDate(b.updatedAt)}` : '')))),
        h('div', { class: 'card stat' }, h('div', { class: 'stat__ico' }, icon('telegram')),
          h('div', {}, h('b', {}, 'Заявки с сайта'), h('span', { class: 'muted small' }, store.status && store.status.configured.telegram ? 'приходят в Telegram' : 'не настроены')))),
      h('div', { class: 'card', style: { marginTop: '16px' } },
        h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Что стоит заполнить'), h('p', { class: 'muted small' }, 'Чем полнее сайт, тем больше ему доверяют пациенты и поисковики.'))),
        todo),
      h('div', { class: 'card', style: { marginTop: '16px' } },
        h('div', { class: 'card__head' }, h('h2', {}, 'Как это работает')),
        h('ol', { style: { margin: 0, paddingLeft: '20px', display: 'grid', gap: '6px' } },
          h('li', {}, 'Меняйте что нужно в разделах слева — всё сохраняется в черновик автоматически, даже если закрыть вкладку.'),
          h('li', {}, 'Кнопка «Предпросмотр» показывает сайт с вашими правками — видите только вы.'),
          h('li', {}, '«Опубликовать» — и примерно через минуту изменения появятся на сайте для всех.'),
          h('li', {}, 'Ошиблись? Раздел «История» вернёт сайт к любой прошлой версии.'))));
  }
};
