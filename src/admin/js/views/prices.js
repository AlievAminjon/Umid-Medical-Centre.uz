/* Цены: «от …» на карточках услуг и прайс-лист по категориям */
import { h, button, note, confirmDialog, toast, formatMoney } from '../dom.js';
import { store, change, changeQuiet } from '../store.js';
import { viewHead } from '../components.js';

/** Поле цены: «250 000» с разделителями, пустое = «по запросу» */
function priceInput(value, onValue, label) {
  const input = h('input', { class: 'input', inputmode: 'numeric', autocomplete: 'off', placeholder: 'по запросу', 'aria-label': label, value: value != null ? formatMoney(value) : '' });
  const wrap = h('div', { class: 'input-group' }, input, h('span', { class: 'addon' }, store.labels.currency || 'сум'));
  input.addEventListener('input', () => {
    const digits = input.value.replace(/\D/g, '').slice(0, 12);
    const n = digits ? Number(digits) : null;
    onValue(n);
    /* Форматируем на лету, сохраняя позицию курсора от конца */
    const fromEnd = input.value.length - (input.selectionStart || 0);
    input.value = n != null ? formatMoney(n) : '';
    const pos = Math.max(0, input.value.length - fromEnd);
    try { input.setSelectionRange(pos, pos); } catch { /* тип не поддерживает */ }
  });
  return wrap;
}

export default {
  id: 'prices',
  title: 'Цены',
  icon: 'price',
  render() {
    const c = store.content;
    c.prices = c.prices || {};
    c.servicePrices = c.servicePrices || {};
    const filled = () => Object.values(c.prices).filter((v) => v != null && v !== '').length;
    const counter = h('span', { class: 'badge' });
    const paintCounter = () => { const n = filled(); counter.textContent = n ? `заполнено ${n}` : 'пока пусто'; };
    paintCounter();

    const services = h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {},
        h('h2', {}, 'Цены на карточках услуг'),
        h('p', { class: 'muted small' }, 'Показываются как «от 150 000 сум» на главной и на странице услуги. Пусто — кнопка «Уточнить цену».'))),
      Object.entries(store.labels.services).map(([slug, name]) => h('div', { class: 'price-row' },
        h('span', {}, name),
        priceInput(c.servicePrices[slug], (n) => changeQuiet((d) => { if (n == null) delete d.servicePrices[slug]; else d.servicePrices[slug] = n; }), name))));

    const search = h('input', { class: 'input', type: 'search', placeholder: 'Найти позицию прайса…' });
    const cats = store.labels.priceCategories.map((cat) => {
      const rows = cat.items.map((it) => h('div', { class: 'price-row', dataset: { name: it.name.toLowerCase() } },
        h('span', {}, it.name),
        priceInput(c.prices[it.id], (n) => { changeQuiet((d) => { if (n == null) delete d.prices[it.id]; else d.prices[it.id] = n; }); paintCounter(); }, it.name)));
      const count = cat.items.filter((it) => c.prices[it.id] != null).length;
      return h('details', { class: 'acc', open: count > 0 ? true : null },
        h('summary', {}, cat.name, h('span', { class: count ? 'badge badge--ok' : 'badge badge--muted' }, `${count} из ${cat.items.length}`)),
        h('div', { class: 'acc__body' }, rows));
    });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      cats.forEach((d) => {
        let any = false;
        d.querySelectorAll('.price-row').forEach((r) => { const hit = !q || r.dataset.name.includes(q); r.hidden = !hit; any = any || hit; });
        d.hidden = !any;
        if (q && any) d.open = true;
      });
    });

    const list = h('div', { class: 'card' },
      h('div', { class: 'card__head' },
        h('div', {}, h('h2', {}, 'Прайс-лист'), h('p', { class: 'muted small' }, 'Страница «Цены». Пока не заполнено ни одной цены, там стоит пометка «Прайс готовится» и кнопки «Спросить цену».')),
        counter),
      h('div', { style: { marginBottom: '12px' } }, search),
      cats,
      h('div', { class: 'row', style: { marginTop: '14px' } }, button('Очистить все цены прайса', { size: 'sm', variant: 'ghost', icon: 'trash', onClick: async () => {
        if (!await confirmDialog('Стереть все цены прайс-листа? Цены на карточках услуг останутся.', { ok: 'Очистить', danger: true })) return;
        change((d) => { d.prices = {}; });
        toast('Цены очищены в черновике');
      } })));

    return h('div', {},
      viewHead('Цены', 'Суммы в сумах, без пробелов и букв — разделители тысяч поставятся сами. На всех шести языках сайта цены одинаковые.'),
      services, list,
      h('div', { style: { marginTop: '16px' } }, note('Рядом с ценами на сайте всегда стоит оговорка: окончательная стоимость определяется после осмотра и диагностики.')));
  }
};
