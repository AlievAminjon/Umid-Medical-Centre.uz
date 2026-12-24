/* ============================================================
   Ядро: утилиты, языки, адреса страниц.
   Этот же модуль работает при сборке (Node), поэтому к window и
   document обращаются только функции, которые вызывает браузер.
   ============================================================ */
import { LANGS, DEFAULT_LANG, SITE_URL, CLINIC, SERVICES, DOCTORS } from '../data/clinic.js';
import { DICT } from '../i18n/index.js';
import { DICT_FILES } from './assets.js';

/* ---------------- DOM utils ---------------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const on = (ev, sel, fn, root = document) => root.addEventListener(ev, (e) => {
  const el = e.target.closest(sel);
  if (el && root.contains(el)) fn(e, el);
});

/* ---------------- i18n ---------------- */
/* preview — предпросмотр черновика из админки (см. lib/preview.js) */
export const state = { lang: DEFAULT_LANG, route: { page: 'home', slug: null }, preview: null };

export const isLang = (c) => LANGS.some((l) => l.code === c);

/** Язык посетителя, когда в адресе его нет: выбранный раньше → язык браузера → русский.
 *  Для адреса «/» то же самое делает сервер (redirects в vercel.json). */
export function detectLang() {
  const saved = safeGet(LANG_KEY);
  if (isLang(saved)) return saved;
  const nav = (navigator.languages || [navigator.language || '']).map((l) => String(l).slice(0, 2).toLowerCase());
  return nav.find(isLang) || DEFAULT_LANG;
}

const LANG_KEY = 'umid.lang';
const LANG_COOKIE = 'umid_lang';

/** Запоминает язык: в localStorage — для сайта, в cookie — для сервера, который
 *  по нему открывает нужную версию с адреса «/». */
export function rememberLang(code) {
  safeSet(LANG_KEY, code);
  try { document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`; } catch { /* cookie запрещены */ }
}

/** Язык, выбранный до появления cookie, сообщаем и серверу */
export function syncLangCookie() {
  const saved = safeGet(LANG_KEY);
  try { if (isLang(saved) && !document.cookie.includes(`${LANG_COOKIE}=${saved}`)) rememberLang(saved); } catch { /* cookie запрещены */ }
}

function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { /* приватный режим */ } }
export function safeRemove(k) { try { localStorage.removeItem(k); } catch { /* приватный режим */ } }

/** На странице сразу есть только словарь её языка (<script> в <head>).
 *  Остальные догружаем, когда посетитель переключает язык. */
export const hasLang = (code) => !!DICT[code];
export function loadLang(code) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = assetUrl(DICT_FILES[code]);
    s.onload = () => (hasLang(code) ? resolve() : reject());
    s.onerror = reject;
    document.head.append(s);
  });
}

/** Обработчик на случай, если текста нет в словаре: сборка на этом останавливается */
export const i18n = { onMissing: null };

/** t('home.hero.titleA') — строка из словаря текущего языка */
export function t(path, vars) {
  const val = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), DICT[state.lang]);
  if (val === undefined) { if (i18n.onMissing) i18n.onMissing(path, state.lang); return ''; }
  /* {phone} подставляется везде — номер меняют в админке, а не в словарях */
  return fillVars(val, vars ? { phone: CLINIC.phone, ...vars } : { phone: CLINIC.phone });
}

/** Подстановка {ключ} в строку, а также во все строки массивов и объектов словаря */
function fillVars(val, vars) {
  if (typeof val === 'string') {
    return val.indexOf('{') === -1 ? val : val.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
  }
  if (Array.isArray(val)) return val.map((v) => fillVars(v, vars));
  if (val && typeof val === 'object') {
    const out = {};
    Object.keys(val).forEach((k) => { out[k] = fillVars(val[k], vars); });
    return out;
  }
  return val;
}
/** Массивы/объекты из словаря */
export const tl = (path) => { const v = t(path); return Array.isArray(v) ? v : []; };

export const langMeta = (code) => LANGS.find((l) => l.code === code) || LANGS[0];

/* ---------------- Числа ----------------
   Разделители задаём сами: в части браузеров (Chrome) нет узбекского
   формата, и цена в готовом HTML отличалась бы от цены на экране. */
const THOUSANDS = { ru: '\u00a0', uz: '\u00a0', en: ',', es: '.', fr: '\u202f', de: '.' };
export const groupDigits = (n, lang = state.lang) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS[lang] || '\u00a0');

/** 250000 → «250 000»; цены нет → null */
export const money = (v) => (v == null ? null : groupDigits(v));
/** «от 250 000 сум» либо null, если цена ещё не утверждена клиникой */
export function priceFrom(v) {
  const n = money(v);
  return n ? `${t('common.from')} ${n} ${t('common.currency')}` : null;
}

/* ---------------- Router ----------------
   Адрес страницы — настоящий путь: /ru, /ru/services, /ru/services/therapy.
   Без завершающего слеша — так же, как его отдаёт сервер (trailingSlash: false
   в vercel.json). По http(s) переходы идут через History API.

   Запасной вариант — хеш (#/ru/services). Он включается, когда сайт открыт
   с диска двойным кликом (file://): там серверных путей нет, и обычные
   ссылки вели бы в никуда. */
export const PAGES = ['home', 'about', 'services', 'prices', 'doctors', 'reviews', 'patients', 'contacts', 'privacy', 'terms'];

/** Путь маршрута без домена: /ru, /ru/services/therapy. Один источник
 *  для ссылок, canonical, hreflang и sitemap.xml. */
export function routePath(lang, page, slug) {
  if (!page || page === 'home') return `/${lang}`;
  return `/${lang}/${page}${slug ? '/' + slug : ''}`;
}

/** Путь маршрута на нужном языке. У несуществующей страницы версий на других
 *  языках нет — переключатель языка ведёт с неё на главную. */
const pathFor = (lang, route) => (route.page === '404' ? routePath(lang) : routePath(lang, route.page, route.slug));

/** Полный адрес страницы для canonical, hreflang, og:url и sitemap. */
export const absUrl = (lang, route) => SITE_URL + pathFor(lang, route);

let pathMode = null;
/** true — роутинг по путям (History API), false — хеш-режим. Решается один раз. */
export function usePaths() {
  if (pathMode === null) pathMode = /^https?:$/.test(window.location.protocol);
  return pathMode;
}
/** Сборка рисует страницы без браузера и режим задаёт сама */
export function setPathMode(v) { pathMode = v; }

/** Путь → значение для href: в хеш-режиме перед ним ставится «#». */
export const toHref = (path) => (usePaths() ? path : '#' + path);

/** Ссылка на страницу на текущем языке: /ru/services/therapy */
export const href = (page, slug) => toHref(routePath(state.lang, page, slug));
/** Та же страница на другом языке */
export const hrefLang = (code, route = state.route) => toHref(pathFor(code, route));

/** Файл из dist/assets: от корня сайта в режиме путей, иначе относительно HTML. */
export const assetUrl = (p) => {
  const s = String(p);
  /* blob:, data:, https: — уже готовые адреса (предпросмотр черновика из админки) */
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  const rel = s.replace(/^\/+/, '');
  return usePaths() ? '/' + rel : rel;
};

/**
 * Разбор адреса. Принимает и путь (/ru/services), и хеш (#/ru/services) —
 * второй нужен для хеш-режима и для старых ссылок вида /#/ru/services.
 * lang: null — языка в адресе нет, его достраивает route() в app.js.
 */
export function parseRoute(input) {
  const raw = String(input || '').replace(/^#/, '').split(/[?#]/)[0];
  const parts = raw.split('/').filter(Boolean);
  if (parts[parts.length - 1] === 'index.html') parts.pop();
  let lang = null, page = 'home', slug = null;
  if (parts.length && isLang(parts[0])) { lang = parts[0]; parts.shift(); }
  if (parts.length) page = parts[0];
  if (parts.length > 1) slug = parts[1];
  if (!PAGES.includes(page) || parts.length > 2) page = '404';
  if (page === 'services' && slug && !SERVICES.some((s) => s.slug === slug)) page = '404';
  if (page === 'doctors' && slug && !DOCTORS.some((d) => d.slug === slug)) page = '404';
  if (slug && !['services', 'doctors'].includes(page)) page = '404';
  return { lang, page, slug };
}

/* ---------------- Прочее ---------------- */
export const initials = (s = '') => s.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
export const waLink = (text) => CLINIC.whatsapp + (text ? '?text=' + encodeURIComponent(text) : '');
