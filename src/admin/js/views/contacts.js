/* Контакты и ссылки: телефон, мессенджеры, соцсети, точка на карте */
import { h, field, setFieldError, note, button, icon, fill } from '../dom.js';
import { store, changeQuiet } from '../store.js';
import { viewHead, errorFor } from '../components.js';
import {
  normalizePhone, normalizeTelegram, normalizeWhatsapp, normalizeSocial, parseCoords
} from '../shared/validate.js';

const SOCIALS = [
  { id: 'instagram', label: 'Instagram', ph: '@umid.medical или ссылка на профиль' },
  { id: 'facebook', label: 'Facebook', ph: 'ссылка на страницу' },
  { id: 'youtube', label: 'YouTube', ph: '@канал или ссылка' },
  { id: 'tiktok', label: 'TikTok', ph: '@аккаунт или ссылка' }
];

/**
 * Поле, которое сразу показывает, как значение будет выглядеть на сайте,
 * и ошибку, если что-то не так.
 */
function liveField({ label, hint, value, placeholder, path, normalize, show, onValue, type = 'text', inputmode }) {
  const input = h('input', { class: 'input', type, value: value || '', placeholder, inputmode, autocomplete: 'off', spellcheck: 'false' });
  const preview = h('div', { class: 'field__ok' });
  const f = field({ label, hint, input, extra: preview });
  const refresh = () => {
    const raw = input.value;
    const v = normalize ? normalize(raw) : raw.trim();
    fill(preview, );
    if (v && show) preview.append(show(v));
    setFieldError(f, errorFor(path));
  };
  input.addEventListener('input', () => { onValue(input.value); refresh(); });
  input.addEventListener('blur', () => {
    /* Приводим к виду, в котором значение сохранится */
    const v = normalize ? normalize(input.value) : input.value.trim();
    if (v !== input.value) { input.value = v; onValue(v); refresh(); }
  });
  refresh();
  return f;
}

const linkPreview = (url) => h('span', {}, '→ ', h('a', { href: url, target: '_blank', rel: 'noopener' }, url), ' ', icon('external', 'inline-ico'));

export default {
  id: 'contacts',
  title: 'Контакты и ссылки',
  nav: 'Контакты',
  icon: 'phone',
  render() {
    const c = store.content;
    c.contacts = c.contacts || {};
    c.socials = c.socials || {};

    const main = h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Связь с клиникой'), h('p', { class: 'muted small' }, 'Эти кнопки есть на каждой странице: в шапке, внизу экрана на телефоне, в форме записи.'))),
      h('div', { class: 'grid grid--3' },
        liveField({
          label: 'Телефон', path: 'contacts.phone', value: c.contacts.phone, placeholder: '+998 95 604 70 10',
          type: 'tel', inputmode: 'tel', normalize: normalizePhone,
          show: (v) => h('span', {}, 'На сайте: ', h('b', {}, v)),
          hint: 'Номер для звонка. Обновится везде, включая тексты страниц.',
          onValue: (v) => changeQuiet((d) => { d.contacts.phone = v; })
        }),
        liveField({
          label: 'Telegram', path: 'contacts.telegram', value: c.contacts.telegram, placeholder: '@umid_clinic или https://t.me/…',
          normalize: normalizeTelegram, show: linkPreview,
          hint: 'Можно написать @username, ссылку t.me или номер телефона.',
          onValue: (v) => changeQuiet((d) => { d.contacts.telegram = v; })
        }),
        liveField({
          label: 'WhatsApp', path: 'contacts.whatsapp', value: c.contacts.whatsapp, placeholder: '+998 95 604 70 10',
          normalize: normalizeWhatsapp, show: linkPreview, inputmode: 'tel',
          hint: 'Номер, к которому привязан WhatsApp.',
          onValue: (v) => changeQuiet((d) => { d.contacts.whatsapp = v; })
        })
      ));

    const socials = h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Соцсети'), h('p', { class: 'muted small' }, 'Заполненные появятся иконками в подвале сайта и в разделе «Контакты». Пустые просто не показываются.'))),
      h('div', { class: 'grid grid--2' }, SOCIALS.map((s) => liveField({
        label: s.label, path: `socials.${s.id}`, value: c.socials[s.id], placeholder: s.ph,
        normalize: (v) => normalizeSocial(s.id, v), show: linkPreview,
        onValue: (v) => changeQuiet((d) => { d.socials[s.id] = v; })
      }))));

    /* --- Карта --- */
    const coordsText = c.contacts.coords ? `${c.contacts.coords[0]}, ${c.contacts.coords[1]}` : '';
    const coordsInput = h('input', { class: 'input', value: coordsText, placeholder: 'Вставьте ссылку из Google/Яндекс Карт или «39.7234, 64.5521»', autocomplete: 'off' });
    const coordsInfo = h('div', { class: 'field__ok' });
    const coordsField = field({ label: 'Точка на карте', input: coordsInput, extra: coordsInfo, hint: 'Откройте клинику в Google Картах → «Поделиться» → «Копировать ссылку» и вставьте сюда. Или нажмите правой кнопкой на точке → скопируйте координаты.' });
    const paintCoords = () => {
      const raw = coordsInput.value.trim();
      const parsed = raw ? parseCoords(raw) : null;
      fill(coordsInfo, );
      if (!raw) { setFieldError(coordsField, ''); coordsInfo.append(h('span', { class: 'muted' }, 'Не указана: кнопки «Открыть на карте» ищут клинику по адресу.')); return; }
      if (!parsed) {
        setFieldError(coordsField, /goo\.gl|maps\.app/i.test(raw)
          ? 'Короткая ссылка не содержит координат. Откройте её в браузере и скопируйте полную ссылку из адресной строки.'
          : 'Координаты не распознаны: вставьте полную ссылку на карту или два числа через запятую.');
        return;
      }
      setFieldError(coordsField, '');
      coordsInfo.append(h('span', {}, `Широта ${parsed[0]}, долгота ${parsed[1]} · `,
        h('a', { href: `https://www.google.com/maps/search/?api=1&query=${parsed[0]}%2C${parsed[1]}`, target: '_blank', rel: 'noopener' }, 'проверить в Google Картах'), ' · ',
        h('a', { href: `https://yandex.com/maps/?pt=${parsed[1]}%2C${parsed[0]}&z=17&l=map`, target: '_blank', rel: 'noopener' }, 'в Яндекс Картах')));
    };
    coordsInput.addEventListener('input', () => {
      const raw = coordsInput.value.trim();
      const parsed = raw ? parseCoords(raw) : null;
      changeQuiet((d) => { d.contacts.coords = raw ? (parsed || raw) : null; });
      paintCoords();
    });
    coordsInput.addEventListener('blur', () => { const p = parseCoords(coordsInput.value); if (p) coordsInput.value = `${p[0]}, ${p[1]}`; });
    paintCoords();

    const query = h('input', { class: 'input', value: c.contacts.mapQuery || '', maxlength: '200', placeholder: 'UMID Medical Centre, Bukhara ave 21A, Kogon' });
    query.addEventListener('input', () => changeQuiet((d) => { d.contacts.mapQuery = query.value; }));

    const map = h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Карта основного филиала (Когон)'), h('p', { class: 'muted small' }, 'С точкой на карте кнопки «Открыть в Google/Яндекс Картах» ведут ровно к клинике, а поисковики точнее показывают её в локальном поиске. У филиала в Бухаре кнопки ведут по ссылкам, которые прислала клиника.'))),
      h('div', { class: 'grid' },
        coordsField,
        field({ label: 'Адрес для поиска на картах', input: query, hint: 'Используется, пока точка не указана. Латиницей карты ищут надёжнее.' })),
      h('div', { class: 'row mt' }, button('Убрать точку', { size: 'sm', icon: 'trash', variant: 'ghost', onClick: () => { coordsInput.value = ''; coordsInput.dispatchEvent(new Event('input')); } })));

    return h('div', {},
      viewHead('Контакты и ссылки', 'Телефон, мессенджеры, соцсети и точка на карте. Изменения сохраняются в черновик автоматически — на сайт они попадут после кнопки «Опубликовать».'),
      main, socials, map,
      h('div', { style: { marginTop: '16px' } }, note(h('span', {}, 'Адреса филиалов, часы работы и тексты страниц хранятся в словарях сайта на шести языках (', h('code', {}, 'src/i18n'), '), ссылки на карты филиала в Бухаре — в ', h('code', {}, 'src/data/clinic.js'), '. Их меняет разработчик.'))));
  }
};
