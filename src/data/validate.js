/* ============================================================
   Проверка и нормализация данных сайта (content/site.json).
   ------------------------------------------------------------
   Один и тот же код работает в трёх местах:
     • сборка (build.mjs) — не даёт опубликовать битые данные;
     • сервер админки (api/admin.js) — проверяет перед коммитом;
     • интерфейс админки — подсказывает ошибки сразу при вводе.
   Поэтому здесь нет ничего, кроме чистого JavaScript.
   ============================================================ */
import {
  SITE_LANGS, SERVICE_SLUGS, PRICE_ITEM_IDS, PHOTO_SLOTS, REVIEW_SOURCE_IDS,
  SOCIAL_IDS, DOCTOR_LANG_CODES, LIMITS, SLUG_RE
} from './schema.js';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------------- Нормализация ввода ----------------
   Принимаем то, как люди обычно пишут, и приводим к одному виду. */

/** «+998 (95) 604-70-10» → «+998 95 604 70 10» для узбекских номеров; остальные — как есть */
export function normalizePhone(v) {
  const s = str(v);
  const digits = s.replace(/\D/g, '');
  if (/^998\d{9}$/.test(digits)) {
    return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`;
  }
  if (/^\d{9}$/.test(digits) && !s.startsWith('+')) {
    return `+998 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;
  }
  return s.replace(/\s+/g, ' ');
}

const withHttps = (s) => (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'https://' + s.replace(/^\/+/, ''));

/** @username, t.me/username, номер телефона → https://t.me/… */
export function normalizeTelegram(v) {
  let s = str(v);
  if (!s) return '';
  if (/^@?[A-Za-z][A-Za-z0-9_]{3,31}$/.test(s)) return 'https://t.me/' + s.replace(/^@/, '');
  const digits = s.replace(/[\s()-]/g, '');
  if (/^\+?\d{9,15}$/.test(digits)) return 'https://t.me/+' + (digits.replace(/^\+/, '').length === 9 ? '998' : '') + digits.replace(/^\+/, '');
  s = withHttps(s).replace(/^http:\/\//i, 'https://').replace(/^https:\/\/(www\.)?telegram\.me\//i, 'https://t.me/');
  return s;
}

/** номер телефона, wa.me/…, api.whatsapp.com/send?phone=… → https://wa.me/<цифры> */
export function normalizeWhatsapp(v) {
  const s = str(v);
  if (!s) return '';
  const fromApi = s.match(/[?&]phone=(\d+)/);
  if (fromApi) return 'https://wa.me/' + fromApi[1];
  const fromLink = s.match(/wa\.me\/\+?(\d+)/i);
  if (fromLink) return 'https://wa.me/' + fromLink[1];
  const digits = s.replace(/\D/g, '');
  if (/^[+\d\s()-]+$/.test(s) && digits.length >= 9) return 'https://wa.me/' + (digits.length === 9 ? '998' : '') + digits;
  return withHttps(s);
}

const SOCIAL_BASE = {
  instagram: { url: (h) => `https://www.instagram.com/${h}/`, hosts: ['instagram.com'] },
  facebook: { url: (h) => `https://www.facebook.com/${h}`, hosts: ['facebook.com', 'fb.com'] },
  youtube: { url: (h) => `https://www.youtube.com/@${h}`, hosts: ['youtube.com', 'youtu.be'] },
  tiktok: { url: (h) => `https://www.tiktok.com/@${h}`, hosts: ['tiktok.com'] }
};

/** @handle или ссылка → полная https-ссылка на профиль */
export function normalizeSocial(id, v) {
  const s = str(v);
  if (!s) return '';
  const base = SOCIAL_BASE[id];
  if (base && /^@?[A-Za-z0-9._-]{2,60}$/.test(s) && !s.includes('..') && !/\.(com|be|uz|ru)$/i.test(s)) {
    return base.url(s.replace(/^@/, ''));
  }
  return withHttps(s).replace(/^http:\/\//i, 'https://');
}

/** Ссылка на любую площадку: просто дописываем https:// при необходимости */
export function normalizeUrl(v) {
  const s = str(v);
  return s ? withHttps(s).replace(/^http:\/\//i, 'https://') : '';
}

/** Адрес сайта: только протокол и домен, без слеша на конце */
export function normalizeSiteUrl(v) {
  const s = str(v);
  if (!s) return '';
  try {
    const u = new URL(withHttps(s));
    return `${u.protocol}//${u.host}`.toLowerCase();
  } catch { return s; }
}

/**
 * Координаты из того, что вставили: «39.72, 64.55», ссылка Google Карт
 * (…/@39.72,64.55,17z или ?q=39.72,64.55) или Яндекс Карт (?ll=64.55,39.72 / pt=…).
 * Возвращает [широта, долгота] или null.
 */
export function parseCoords(v) {
  if (Array.isArray(v)) return validCoords(v[0], v[1]);
  let s = str(v);
  if (!s) return null;
  try { s = decodeURIComponent(s); } catch { /* оставляем как есть */ }
  let m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);              /* точная метка Google */
  if (m) return validCoords(+m[1], +m[2]);
  m = s.match(/[?&](?:ll|pt|whatshere\[point\])=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/); /* Яндекс: долгота,широта */
  if (m && /yandex|ya\.ru/i.test(s)) return validCoords(+m[2], +m[1]);
  m = s.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);                    /* Google: …/@шир,долг,17z */
  if (m) return validCoords(+m[1], +m[2]);
  m = s.match(/[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (m) return validCoords(+m[1], +m[2]);
  m = s.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
  if (m) return validCoords(+m[1].replace(',', '.'), +m[2].replace(',', '.'));
  return null;
}

function validCoords(lat, lng) {
  if (![lat, lng].every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return [Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6];
}

/* Кириллица → узбекская латиница (официальная), для ФИО врачей и адресов страниц */
const CYR = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sh', ъ: '’', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o‘', қ: 'q', ғ: 'g‘', ҳ: 'h'
};
const VOWELS = 'аеёиоуыэюяў';

export function transliterate(v) {
  const s = str(v);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const lower = ch.toLowerCase();
    if (!(lower in CYR)) { out += ch; continue; }
    let lat = CYR[lower];
    /* «е» в начале слова и после гласной/ъ/ь читается как «йе» */
    if (lower === 'е') {
      const prev = (s[i - 1] || ' ').toLowerCase();
      if (!/[а-яёўқғҳ]/.test(prev) || VOWELS.includes(prev) || prev === 'ъ' || prev === 'ь') lat = 'ye';
    }
    if (ch !== lower && lat) {
      /* Заглавная: Ш → Sh, но ШУКУР → SHUKUR */
      const next = s[i + 1] || '';
      const allCaps = next && next !== next.toLowerCase();
      lat = allCaps ? lat.toUpperCase() : lat[0].toUpperCase() + lat.slice(1);
    }
    out += lat;
  }
  return out;
}

/** «Xayrulloyev Islom» → «xayrulloyev-islom» (адрес страницы врача) */
export function slugify(v) {
  return transliterate(v)
    .toLowerCase()
    .replace(/[’‘'`ʻʼ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

/* ---------------- Проверка ---------------- */

const URL_RE = /^https:\/\/[^\s/?#]+\.[^\s/?#]+(?:[/?#][^\s]*)?$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const POS_RE = /^(\d{1,3}(?:\.\d+)?)% (\d{1,3}(?:\.\d+)?)%$/;

/** «2026-12-30» — такая дата есть в календаре */
export function isRealDate(s) {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * Проверяет данные и приводит их к одному виду.
 * @returns {{ ok: boolean, errors: {path: string, message: string}[], value: object }}
 */
export function validateContent(input) {
  const errors = [];
  const err = (path, message) => errors.push({ path, message });
  const src = isObj(input) ? input : {};
  if (!isObj(input)) err('', 'Данные должны быть объектом JSON');
  const year = new Date().getFullYear();

  /** Текст на нескольких языках: { ru: '…', uz: '…' } → без пустых значений */
  const langText = (v, path, max) => {
    const out = {};
    if (v == null || v === '') return out;
    if (typeof v === 'string') { if (str(v)) out.ru = str(v); return out; }
    if (!isObj(v)) { err(path, 'Ожидался текст'); return out; }
    SITE_LANGS.forEach((l) => {
      if (!own(v, l)) return;
      const t = typeof v[l] === 'string' ? v[l].replace(/\r\n?/g, '\n').trim() : '';
      if (v[l] != null && typeof v[l] !== 'string') err(`${path}.${l}`, 'Ожидался текст');
      if (t.length > max) err(`${path}.${l}`, `Слишком длинный текст: ${t.length} из ${max} символов`);
      if (t) out[l] = t.slice(0, max);
    });
    return out;
  };

  const httpsOrEmpty = (v, path, label) => {
    const s = str(v);
    if (!s) return '';
    if (s.length > LIMITS.url) { err(path, `${label}: слишком длинная ссылка`); return ''; }
    if (!URL_RE.test(s)) { err(path, `${label}: нужна ссылка, начинающаяся с https://`); return ''; }
    return s;
  };

  /** Фокус фото «50% 30%» в одном виде; непохоже на два процента — ошибка и null */
  const focusPos = (s, path) => {
    const m = s.match(POS_RE);
    if (m && +m[1] <= 100 && +m[2] <= 100) return `${+m[1]}% ${+m[2]}%`;
    err(path, 'Фокус фото: два процента, например «50% 30%»');
    return null;
  };

  /* --- Контакты --- */
  const c = isObj(src.contacts) ? src.contacts : {};
  const phone = normalizePhone(c.phone);
  if (!phone) err('contacts.phone', 'Укажите телефон клиники');
  else if (phone.replace(/\D/g, '').length < 7 || !/^\+?[\d\s()-]{7,24}$/.test(phone)) err('contacts.phone', 'Телефон: только цифры, пробелы, скобки, дефис и + в начале');

  const telegram = normalizeTelegram(c.telegram);
  if (!telegram) err('contacts.telegram', 'Укажите Telegram клиники');
  else if (!/^https:\/\/t\.me\/[A-Za-z0-9_+/?=&-]+$/.test(telegram)) err('contacts.telegram', 'Telegram: нужна ссылка вида https://t.me/username или @username');

  const whatsapp = normalizeWhatsapp(c.whatsapp);
  if (!whatsapp) err('contacts.whatsapp', 'Укажите WhatsApp клиники');
  else if (!/^https:\/\/wa\.me\/\d{9,15}$/.test(whatsapp)) err('contacts.whatsapp', 'WhatsApp: нужен номер в международном формате, например +998 95 604 70 10');

  const mapQuery = str(c.mapQuery);
  if (mapQuery.length > 200) err('contacts.mapQuery', 'Адрес для карт: не больше 200 символов');
  let coords = null;
  if (c.coords != null && c.coords !== '') {
    coords = parseCoords(c.coords);
    if (!coords) err('contacts.coords', 'Координаты не распознаны: нужно две цифры — широта и долгота');
  }

  /* --- Соцсети --- */
  const socialsIn = isObj(src.socials) ? src.socials : {};
  const socials = {};
  SOCIAL_IDS.forEach((id) => {
    const url = httpsOrEmpty(normalizeSocial(id, socialsIn[id]), `socials.${id}`, id[0].toUpperCase() + id.slice(1));
    const hosts = (SOCIAL_BASE[id] || {}).hosts || [];
    if (url) {
      let host = '';
      try { host = new URL(url).hostname.replace(/^(www|m)\./, ''); } catch { /* проверено выше */ }
      if (hosts.length && !hosts.some((h) => host === h || host.endsWith('.' + h))) {
        err(`socials.${id}`, `Ссылка не похожа на ${id[0].toUpperCase() + id.slice(1)} (${hosts.join(', ')})`);
      }
    }
    socials[id] = url;
  });

  /* --- Сайт --- */
  const siteIn = isObj(src.site) ? src.site : {};
  const siteUrl = normalizeSiteUrl(siteIn.url);
  if (!siteUrl) err('site.url', 'Укажите адрес сайта, например https://umid-medical-centre.uz');
  else if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/.test(siteUrl)) err('site.url', 'Адрес сайта: только домен с https://, без страниц и слеша на конце');

  /* --- Цены --- */
  const priceMap = (v, allowed, path) => {
    const out = {};
    if (v == null) return out;
    if (!isObj(v)) { err(path, 'Ожидался список цен'); return out; }
    Object.keys(v).forEach((k) => {
      if (!allowed.includes(k)) { err(`${path}.${k}`, `Неизвестная позиция: ${k}`); return; }
      const raw = v[k];
      if (raw === null || raw === '' || raw === undefined) return;
      const n = typeof raw === 'string' ? Number(raw.replace(/[\s ]/g, '')) : raw;
      if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > LIMITS.price || Math.round(n) !== n) {
        err(`${path}.${k}`, 'Цена — целое число сумов без пробелов и букв');
        return;
      }
      out[k] = n;
    });
    return out;
  };
  const servicePrices = priceMap(src.servicePrices, SERVICE_SLUGS, 'servicePrices');
  const prices = priceMap(src.prices, PRICE_ITEM_IDS, 'prices');

  /* --- Врачи --- */
  const doctorsIn = Array.isArray(src.doctors) ? src.doctors : [];
  if (src.doctors != null && !Array.isArray(src.doctors)) err('doctors', 'Ожидался список врачей');
  if (doctorsIn.length > LIMITS.doctors) err('doctors', `Не больше ${LIMITS.doctors} врачей`);
  const slugs = new Set();
  const doctors = doctorsIn.slice(0, LIMITS.doctors).map((d, i) => {
    const p = `doctors.${i}`;
    if (!isObj(d)) { err(p, 'Ожидалась карточка врача'); return null; }
    const slug = str(d.slug);
    if (!SLUG_RE.test(slug) || slug.length > 60) err(`${p}.slug`, 'Адрес страницы: латиница, цифры и дефис, например aliyeva-nigora');
    else if (slugs.has(slug)) err(`${p}.slug`, `Адрес страницы «${slug}» уже занят другим врачом`);
    slugs.add(slug);

    const placeholder = d.placeholder === true;
    const nameIn = isObj(d.name) ? d.name : { ru: d.name };
    const name = {};
    ['ru', 'latin'].forEach((k) => {
      const v = str(nameIn[k]);
      if (v.length > LIMITS.shortText) err(`${p}.name.${k}`, 'ФИО слишком длинное');
      if (v) name[k] = v.slice(0, LIMITS.shortText);
    });
    if (!placeholder && !name.ru && !name.latin) err(`${p}.name`, 'Укажите ФИО врача');

    const specialty = str(d.specialty);
    if (specialty && !SERVICE_SLUGS.includes(specialty)) err(`${p}.specialty`, 'Неизвестная специализация');

    let since = null;
    if (d.since !== null && d.since !== undefined && d.since !== '') {
      since = Number(d.since);
      if (!Number.isInteger(since) || since < 1950 || since > year) { err(`${p}.since`, `Год начала практики: от 1950 до ${year}`); since = null; }
    }

    const langs = [];
    (Array.isArray(d.langs) ? d.langs : []).forEach((l) => {
      if (!DOCTOR_LANG_CODES.includes(l)) err(`${p}.langs`, `Неизвестный язык: ${l}`);
      else if (!langs.includes(l)) langs.push(l);
    });

    const photoPos = d.photoPos ? focusPos(str(d.photoPos), `${p}.photoPos`) : null;

    const out = { slug, placeholder, visible: d.visible !== false, specialty };
    if (Object.keys(name).length) out.name = name;
    const role = langText(d.role, `${p}.role`, LIMITS.shortText);
    if (Object.keys(role).length) out.role = role;
    if (since !== null) out.since = since;
    if (langs.length) out.langs = langs;
    ['education', 'focus', 'bio'].forEach((k) => {
      const v = langText(d[k], `${p}.${k}`, LIMITS.longText);
      if (Object.keys(v).length) out[k] = v;
    });
    if (photoPos) out.photoPos = photoPos;
    return out;
  }).filter(Boolean);

  /* --- Фокусные точки фото --- */
  const photosIn = isObj(src.photos) ? src.photos : {};
  const photos = {};
  Object.keys(photosIn).forEach((key) => {
    if (!own(PHOTO_SLOTS, key)) { err(`photos.${key}`, `Неизвестное место под фото: ${key}`); return; }
    const raw = str(isObj(photosIn[key]) ? photosIn[key].pos : '');
    const pos = raw && focusPos(raw, `photos.${key}.pos`);
    if (pos) photos[key] = { pos };
  });

  /* --- Отзывы --- */
  const reviewsIn = Array.isArray(src.reviews) ? src.reviews : [];
  if (reviewsIn.length > LIMITS.reviews) err('reviews', `Не больше ${LIMITS.reviews} отзывов`);
  const reviewIds = new Set();
  const reviews = reviewsIn.slice(0, LIMITS.reviews).map((r, i) => {
    const p = `reviews.${i}`;
    if (!isObj(r)) { err(p, 'Ожидался отзыв'); return null; }
    let id = str(r.id);
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || reviewIds.has(id)) id = `r${i + 1}-${Math.abs(hashCode(str(r.author) + str(r.text))).toString(36)}`;
    reviewIds.add(id);
    const author = str(r.author);
    if (!author) err(`${p}.author`, 'Укажите имя автора отзыва');
    if (author.length > 80) err(`${p}.author`, 'Имя автора: не больше 80 символов');
    const text = typeof r.text === 'string' ? r.text.replace(/\r\n?/g, '\n').trim() : '';
    if (!text) err(`${p}.text`, 'Добавьте текст отзыва');
    if (text.length > LIMITS.longText) err(`${p}.text`, `Текст отзыва: не больше ${LIMITS.longText} символов`);
    const rating = Number(r.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) err(`${p}.rating`, 'Оценка — от 1 до 5 звёзд');
    const source = str(r.source);
    if (source && !REVIEW_SOURCE_IDS.includes(source) && source !== 'other') err(`${p}.source`, 'Неизвестная площадка');
    const date = str(r.date);
    if (date && !isRealDate(date)) err(`${p}.date`, 'Дата отзыва в формате ГГГГ-ММ-ДД');
    const url = httpsOrEmpty(normalizeUrl(r.url), `${p}.url`, 'Ссылка на отзыв');
    const out = { id, author: author.slice(0, 80), rating: Number.isInteger(rating) ? Math.min(5, Math.max(1, rating)) : 5, text: text.slice(0, LIMITS.longText) };
    if (source) out.source = source;
    if (date) out.date = date;
    if (url) out.url = url;
    return out;
  }).filter(Boolean);

  const sourcesIn = isObj(src.reviewSources) ? src.reviewSources : {};
  const reviewSources = {};
  REVIEW_SOURCE_IDS.forEach((id) => {
    reviewSources[id] = httpsOrEmpty(normalizeUrl(sourcesIn[id]), `reviewSources.${id}`, 'Ссылка на площадку');
  });

  const updatedAt = typeof src.updatedAt === 'string' && !Number.isNaN(Date.parse(src.updatedAt)) ? src.updatedAt : null;

  const value = {
    contacts: { phone, telegram, whatsapp, mapQuery, coords },
    socials,
    site: { url: siteUrl },
    servicePrices,
    prices,
    doctors,
    photos,
    reviews,
    reviewSources,
    updatedAt
  };
  return { ok: errors.length === 0, errors, value };
}

function hashCode(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** Сериализация, как в репозитории: отступ 2 пробела и перевод строки в конце */
export const serializeContent = (value) => JSON.stringify(value, null, 2) + '\n';
