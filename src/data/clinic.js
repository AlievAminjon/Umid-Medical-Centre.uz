/* ============================================================
   UMID Medical Centre — данные клиники для сайта.
   ------------------------------------------------------------
   Редактируемые значения (контакты, врачи, цены, отзывы, ссылки)
   лежат в content/site.json — их меняют в админке (/admin).
   Здесь они превращаются в структуры, которые читает вёрстка.
   Каркас данных (слоты фото, позиции прайса, документы) — в
   ./schema.js.
   ============================================================ */
import CONTENT from '../../content/site.json' with { type: 'json' };
import { SERVICE_SLUGS, PHOTO_SLOTS, DOCUMENT_LIST, REVIEW_SOURCE_IDS, SOCIAL_IDS, SLUG_RE } from './schema.js';
import { DOC_FILES } from '../lib/assets.js';

export const CLINIC = {
  name: 'UMID Medical Centre',
  phone: '',
  phoneHref: '',
  telegram: '',
  whatsapp: '',
  /* Соцсети целиком — в SOCIALS; instagram оставлен здесь для совместимости */
  instagram: null,
  /* Строка для поиска клиники на картах (кнопки «Открыть в Google/Яндекс Картах») */
  mapSearch: '',
  /* Точная точка на карте [широта, долгота] — задаётся в админке */
  coords: null,
  /* Куда отправлять заявку с формы: Vercel-функция api/booking.js пересылает
     её в Telegram клиники (TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID) и/или
     создаёт сделку в amoCRM (AMOCRM_DOMAIN и AMOCRM_TOKEN) — переменные
     в настройках проекта на Vercel. Если функция не настроена или недоступна,
     а также при открытии файла с диска форма работает в демо-режиме и
     предлагает продублировать заявку в Telegram/WhatsApp. null — всегда демо. */
  bookingEndpoint: '/api/booking',
  currency: 'UZS'
};

/** Ссылки «Открыть в Google/Яндекс Картах» основного филиала: по точке, если она задана, иначе по адресу */
export const mapLinks = { google: '', yandex: '' };

/* ---------------- Филиалы ----------------
   Тексты — в словарях (src/i18n, раздел common): у основного филиала — street / city /
   addressShort / addressFull, у второго — те же ключи с цифрой 2.
   Карты основного филиала задаются в админке (точка или адрес для поиска — mapLinks),
   у филиала в Бухаре — ссылки, которые прислала клиника. */
export const BRANCHES = [
  {
    id: 'kogon', main: true, label: 'common.branchMain', city: 'common.city', street: 'common.street',
    short: 'common.addressShort', full: 'common.addressFull', map: mapLinks
  },
  {
    id: 'bukhara', main: false, label: 'common.branch2', city: 'common.city2', street: 'common.street2',
    short: 'common.addressShort2', full: 'common.addressFull2',
    map: { google: 'https://maps.app.goo.gl/MHoZzm5uWWCXtFEt7', yandex: 'https://yandex.uz/maps/-/CXH-FP2z' }
  }
];

/* ---------------- Услуги ----------------
   price: null → цена не указана, на карточке «Уточнить цену».
   Цены «от …» задаются в админке (раздел «Цены»). */
const SERVICE_ICONS = {
  therapy: 'tooth', implantation: 'implant', prosthetics: 'crown', orthodontics: 'braces',
  pediatric: 'kid', hygiene: 'sparkle', surgery: 'scalpel', whitening: 'shine'
};
export const SERVICES = SERVICE_SLUGS.map((slug) => ({ slug, icon: SERVICE_ICONS[slug], price: null, featured: true }));

/* Связанные услуги для перелинковки */
export const RELATED = {
  therapy: ['hygiene', 'surgery', 'prosthetics'],
  implantation: ['surgery', 'prosthetics', 'therapy'],
  prosthetics: ['implantation', 'therapy', 'whitening'],
  orthodontics: ['hygiene', 'pediatric', 'whitening'],
  pediatric: ['hygiene', 'therapy', 'orthodontics'],
  hygiene: ['whitening', 'therapy', 'pediatric'],
  surgery: ['implantation', 'therapy', 'prosthetics'],
  whitening: ['hygiene', 'prosthetics', 'therapy']
};

/* Цены прайса в сумах: { caries: 250000 }. Пусто = «уточняется». */
export const PRICES = {};

/* Врачи — только те, что отмечены «Показывать на сайте».
   placeholder: true — карточка-заготовка без данных. */
export const DOCTORS = [];

/* ---------------- Как проходит приём ---------------- */
export const PROCESS = ['booking', 'consult', 'diagnostics', 'plan', 'cost', 'treatment', 'aftercare'];

/* Отзывы — только реальные, со ссылкой на источник. Новые — сверху. */
export const REVIEWS = [];
export const REVIEW_SOURCES = REVIEW_SOURCE_IDS.map((id) => ({ id, url: null }));

/* Соцсети клиники: [{ id: 'instagram', url }] — только заполненные */
export const SOCIALS = [];

/* Документы: route — страница сайта, file — загруженный файл (assets/docs/…) */
export const DOCUMENTS = DOCUMENT_LIST.map((d) => ({ ...d, file: null }));

/* Места под фотографии: пропорции рамки и фокусная точка («50% 30%»).
   Сами файлы — src/assets/photos/<ключ>.* (их загружает админка). */
export const PHOTOS = Object.fromEntries(Object.entries(PHOTO_SLOTS).map(([key, ratio]) => [key, { ratio, pos: null }]));

export const LANGS = [
  { code: 'ru', label: 'RU', native: 'Русский',  en: 'Russian',  htmlLang: 'ru' },
  { code: 'uz', label: 'UZ', native: "O‘zbekcha", en: 'Uzbek',   htmlLang: 'uz' },
  { code: 'en', label: 'EN', native: 'English',  en: 'English',  htmlLang: 'en' },
  { code: 'es', label: 'ES', native: 'Español',  en: 'Spanish',  htmlLang: 'es' },
  { code: 'fr', label: 'FR', native: 'Français', en: 'French',   htmlLang: 'fr' },
  { code: 'de', label: 'DE', native: 'Deutsch',  en: 'German',   htmlLang: 'de' }
];

export const DEFAULT_LANG = 'ru';

/** Адрес сайта для canonical, hreflang и sitemap.xml — без слеша на конце */
export const SITE_URL = siteUrlOf(CONTENT) || 'https://umid-medical-centre.uz';

/* ---------------- Применение данных ---------------- */

function siteUrlOf(c) {
  const raw = c && c.site && typeof c.site.url === 'string' ? c.site.url.trim() : '';
  return /^https?:\/\/[^\s/]+$/i.test(raw.replace(/\/+$/, '')) ? raw.replace(/\/+$/, '') : '';
}

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

/** tel:-ссылка из номера в любом виде: «+998 95 604 70 10» → tel:+998956047010 */
export function phoneToHref(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return 'tel:' + (String(phone).trim().startsWith('+') ? '+' : '') + digits;
}

function validCoords(v) {
  return Array.isArray(v) && v.length === 2
    && v.every((x) => typeof x === 'number' && Number.isFinite(x))
    && Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180 ? [v[0], v[1]] : null;
}

/** Заменяет содержимое массива или объекта, сохраняя сам объект (на него ссылается вёрстка) */
function refill(target, items) {
  if (Array.isArray(target)) { target.splice(0, target.length, ...items); return; }
  Object.keys(target).forEach((k) => delete target[k]);
  Object.assign(target, items);
}

/**
 * Применяет данные из content/site.json (или черновик из админки для
 * предпросмотра). Структуры не пересоздаются, а заполняются заново —
 * поэтому модули, которые их уже импортировали, видят новые значения.
 */
export function applyContent(c = {}) {
  const contacts = c.contacts || {};
  const socials = c.socials || {};

  CLINIC.phone = str(contacts.phone);
  CLINIC.phoneHref = phoneToHref(CLINIC.phone);
  CLINIC.telegram = str(contacts.telegram);
  CLINIC.whatsapp = str(contacts.whatsapp);
  CLINIC.instagram = str(socials.instagram) || null;
  CLINIC.mapSearch = str(contacts.mapQuery) || CLINIC.name;
  CLINIC.coords = validCoords(contacts.coords);

  if (CLINIC.coords) {
    const [lat, lng] = CLINIC.coords;
    mapLinks.google = `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
    mapLinks.yandex = `https://yandex.com/maps/?pt=${lng}%2C${lat}&z=17&l=map`;
  } else {
    mapLinks.google = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(CLINIC.mapSearch);
    mapLinks.yandex = 'https://yandex.com/maps/?text=' + encodeURIComponent(CLINIC.mapSearch);
  }

  const servicePrices = c.servicePrices || {};
  SERVICES.forEach((s) => { s.price = num(servicePrices[s.slug]); });

  const prices = {};
  Object.entries(c.prices || {}).forEach(([k, v]) => { if (num(v) !== null) prices[k] = v; });
  refill(PRICES, prices);

  refill(DOCTORS, (Array.isArray(c.doctors) ? c.doctors : [])
    .filter((d) => d && d.visible !== false && SLUG_RE.test(d.slug || '')));

  const reviews = (Array.isArray(c.reviews) ? c.reviews : []).filter((r) => r && str(r.text) && str(r.author));
  /* Новые отзывы сверху; без даты — в конце, в исходном порядке */
  refill(REVIEWS, reviews
    .map((r, i) => ({ r, i }))
    .sort((a, b) => (str(b.r.date) || '').localeCompare(str(a.r.date) || '') || a.i - b.i)
    .map(({ r }) => r));

  const sources = c.reviewSources || {};
  REVIEW_SOURCES.forEach((s) => { s.url = str(sources[s.id]) || null; });

  refill(SOCIALS, SOCIAL_IDS.filter((id) => str(socials[id])).map((id) => ({ id, url: str(socials[id]) })));

  DOCUMENTS.forEach((d) => { d.file = d.route ? null : (DOC_FILES[d.id] || null); });

  const photos = c.photos || {};
  Object.keys(PHOTOS).forEach((key) => {
    const pos = photos[key] && str(photos[key].pos);
    PHOTOS[key].pos = pos || null;
  });
}

/* Опубликованные данные. Предпросмотр черновика из админки применяет
   свои поверх них — см. src/lib/preview.js. */
applyContent(CONTENT);
