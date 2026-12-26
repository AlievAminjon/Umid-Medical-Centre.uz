/* Отзывы: ссылки на площадки и сами отзывы (только реальные) */
import { h, icon, button, field, setFieldError, note, openModal, confirmDialog, toast, stars, formatDate, fill, plural } from '../dom.js';
import { store, change, changeQuiet } from '../store.js';
import { viewHead, errorFor } from '../components.js';
import { normalizeUrl, validateContent } from '../shared/validate.js';

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function editReview(index) {
  const isNew = index === -1;
  const r = isNew ? { id: newId(), author: '', rating: 5, text: '', source: 'google', date: today(), url: '' } : { ...store.content.reviews[index] };

  const author = h('input', { class: 'input', value: r.author, maxlength: '80', placeholder: 'Имя, как на площадке' });
  const text = h('textarea', { class: 'textarea', rows: '6', maxlength: '2000', placeholder: 'Текст отзыва без изменений' }, r.text);
  text.value = r.text;
  const date = h('input', { class: 'input', type: 'date', value: r.date || '', max: today() });
  const url = h('input', { class: 'input', value: r.url || '', placeholder: 'https://… — ссылка на сам отзыв (желательно)' });
  const source = h('select', { class: 'select' },
    Object.entries(store.labels.reviewSources).map(([id, name]) => h('option', { value: id, selected: r.source === id }, name)),
    h('option', { value: 'other', selected: r.source === 'other' }, 'Другая площадка'));
  let rating = r.rating || 5;
  const pick = h('div', { class: 'star-pick', role: 'radiogroup', 'aria-label': 'Оценка' });
  const paintStars = () => fill(pick, ...[1, 2, 3, 4, 5].map((n) => {
    const b = h('button', { type: 'button', class: n <= rating ? 'on' : '', role: 'radio', 'aria-checked': String(n === rating), 'aria-label': `${n} из 5`, onClick: () => { rating = n; paintStars(); } }, icon('star'));
    if (n <= rating) b.firstChild.setAttribute('fill', 'currentColor');
    return b;
  }));
  paintStars();

  const fAuthor = field({ label: 'Автор', input: author });
  const fText = field({ label: 'Текст отзыва', input: text, hint: 'Публикуется на всех языковых версиях сайта как есть — это цитата.' });
  const fDate = field({ label: 'Дата', input: date });
  const fUrl = field({ label: 'Ссылка на отзыв', input: url });

  openModal({
    title: isNew ? 'Новый отзыв' : 'Отзыв',
    body: h('div', { class: 'grid' },
      note('Публикуйте только настоящие отзывы пациентов — со ссылкой на площадку, где они оставлены. Так требует закон о рекламе, и так честнее.', 'warn'),
      fAuthor,
      h('div', { class: 'field' }, h('div', { class: 'field__label' }, 'Оценка'), pick),
      fText,
      h('div', { class: 'grid grid--2' }, field({ label: 'Площадка', input: source }), fDate),
      fUrl),
    actions: [
      ...(isNew ? [] : [{ label: 'Удалить', variant: 'danger', icon: 'trash', onClick: async (close) => { if (await removeReview(index)) close(); } }]),
      { label: 'Отмена' },
      { label: isNew ? 'Добавить' : 'Готово', variant: 'primary', icon: 'check', onClick: (close) => {
        const out = { id: r.id, author: author.value.trim(), rating, text: text.value.trim(), source: source.value, date: date.value };
        const link = normalizeUrl(url.value);
        if (link) out.url = link;
        /* Правила — те же, что при публикации: что приняла форма, то и опубликуется */
        const { errors } = validateContent({ reviews: [out] });
        let bad = false;
        Object.entries({ author: fAuthor, text: fText, date: fDate, url: fUrl }).forEach(([key, f]) => {
          const e = errors.find((x) => x.path === `reviews.0.${key}`);
          setFieldError(f, e ? e.message : '');
          if (e) bad = true;
        });
        if (bad) return;
        if (!out.date) delete out.date;
        change((c) => { c.reviews = c.reviews || []; if (isNew) c.reviews.unshift(out); else c.reviews[index] = out; });
        toast(isNew ? 'Отзыв добавлен в черновик' : 'Отзыв обновлён');
        close();
      } }
    ]
  });
}

async function removeReview(index) {
  if (!await confirmDialog('Удалить этот отзыв с сайта?', { ok: 'Удалить', danger: true, icon: 'trash' })) return false;
  change((c) => { c.reviews.splice(index, 1); });
  return true;
}

export default {
  id: 'reviews',
  title: 'Отзывы',
  icon: 'star',
  render() {
    const c = store.content;
    c.reviews = c.reviews || [];
    c.reviewSources = c.reviewSources || {};
    const avg = c.reviews.length ? c.reviews.reduce((a, r) => a + (Number(r.rating) || 0), 0) / c.reviews.length : 0;

    const sources = h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Площадки с отзывами'), h('p', { class: 'muted small' }, 'Ссылки на профили клиники. На сайте это кнопки «Google Карты», «Яндекс Карты»… Без ссылки кнопки на сайте нет.'))),
      h('div', { class: 'grid grid--2' }, Object.entries(store.labels.reviewSources).map(([id, name]) => {
        const input = h('input', { class: 'input', value: c.reviewSources[id] || '', placeholder: 'https://…' });
        const f = field({ label: name, input });
        input.addEventListener('input', () => { changeQuiet((d) => { d.reviewSources[id] = input.value; }); setFieldError(f, errorFor(`reviewSources.${id}`)); });
        input.addEventListener('blur', () => { const v = normalizeUrl(input.value); if (v !== input.value) { input.value = v; changeQuiet((d) => { d.reviewSources[id] = v; }); setFieldError(f, errorFor(`reviewSources.${id}`)); } });
        return f;
      })));

    const list = c.reviews.length
      ? h('div', { class: 'list' }, c.reviews.map((r, i) => h('div', { class: 'item' },
        h('div', { class: 'item__body' },
          h('div', { class: 'row' }, stars(r.rating), h('b', {}, r.author)),
          h('span', { class: 'muted small' }, [store.labels.reviewSources[r.source] || (r.source === 'other' ? 'Другая площадка' : ''), r.date ? formatDate(r.date, false) : ''].filter(Boolean).join(' · ')),
          h('span', { class: 'small', style: { whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: '2', WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, r.text)),
        h('div', { class: 'item__actions' },
          r.url ? button('Открыть оригинал', { iconOnly: true, icon: 'external', size: 'sm', variant: 'ghost', href: r.url, target: '_blank' }) : null,
          button('Изменить', { icon: 'edit', size: 'sm', onClick: () => editReview(i) }),
          button('Удалить', { iconOnly: true, icon: 'trash', size: 'sm', variant: 'ghost', onClick: () => removeReview(i) })))))
      : h('div', { class: 'card empty-state' }, icon('star'), h('b', {}, 'Отзывов пока нет'), h('span', {}, 'Раздел с отзывами появится на главной и на странице «Отзывы» вместе с первым отзывом или ссылкой на площадку.'));

    return h('div', {},
      viewHead('Отзывы', c.reviews.length ? `${c.reviews.length} ${plural(c.reviews.length, 'отзыв', 'отзыва', 'отзывов')}, средняя оценка ${avg.toFixed(1).replace('.', ',')}. На главной видны три последних.` : 'Скопируйте отзывы с Google/Яндекс Карт или 2ГИС — со ссылкой на оригинал.',
        button('Добавить отзыв', { variant: 'primary', icon: 'plus', onClick: () => editReview(-1) })),
      sources,
      h('div', { style: { marginTop: '16px' } }, list));
  }
};
