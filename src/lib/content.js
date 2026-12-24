/* ============================================================
   Помощники для данных из админки.
   ------------------------------------------------------------
   • тексты на нескольких языках: если перевода нет, показываем
     ближайший доступный (для es/fr/de — сначала английский);
   • врачи: ФИО кириллицей для русской версии и латиницей для
     остальных, стаж из года начала практики, языки приёма;
   • отзывы: дата и оценка в формате языка;
   • хлебные крошки: путь к странице;
   • фото из манифеста сборки: srcset и «фокусная точка».
   ============================================================ */
import { state, t, esc, assetUrl, langMeta } from './core.js';
import { PHOTO_FILES } from './assets.js';
import { DOCTORS } from '../data/clinic.js';

const TEXT_FALLBACK = {
  ru: ['ru', 'uz', 'en'],
  uz: ['uz', 'ru', 'en'],
  en: ['en', 'ru', 'uz'],
  es: ['es', 'en', 'ru', 'uz'],
  fr: ['fr', 'en', 'ru', 'uz'],
  de: ['de', 'en', 'ru', 'uz']
};

/** { ru: '…', en: '…' } → текст на текущем языке или ближайший доступный */
export function pickText(v, lang = state.lang) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  for (const l of TEXT_FALLBACK[lang] || [lang, 'ru']) if (typeof v[l] === 'string' && v[l]) return v[l];
  const any = Object.keys(v).find((k) => typeof v[k] === 'string' && v[k]);
  return any ? v[any] : '';
}

/* ---------------- Врачи ---------------- */

export const isPlaceholder = (d) => !!(d && d.placeholder);

/** ФИО: кириллица на русской версии, латиница на остальных */
export function doctorName(d, lang = state.lang) {
  const n = d && d.name;
  if (typeof n === 'string' && n) return n;
  const v = n ? (lang === 'ru' ? (n.ru || n.latin) : (n.latin || n.ru)) : '';
  return v || t('doctors.placeholderName');
}

/** Должность: своя формулировка на этом языке → название направления → любая своя */
export function doctorRole(d, lang = state.lang) {
  if (!d) return '';
  const own = d.role && typeof d.role === 'object' ? d.role[lang] : '';
  if (own) return own;
  if (d.specialty) return t(`services.items.${d.specialty}.name`);
  return pickText(d.role, lang);
}

/** Стаж из года начала практики: «12 лет», «1 year», «menos de un año» */
export function doctorExperience(d) {
  if (!d || !d.since) return '';
  const years = new Date().getFullYear() - Number(d.since);
  return years >= 1 ? countText(years, 'doctors.years') : t('doctors.yearsLess');
}

/** Число со словом в нужной форме: «5 лет», «2 отзыва». key — формы слова в словаре. */
export function countText(n, key) {
  const forms = t(key) || {};
  let cat = 'other';
  try { cat = new Intl.PluralRules(langMeta(state.lang).htmlLang).select(n); } catch { /* старый браузер */ }
  return `${n} ${forms[cat] || forms.other || ''}`.trim();
}

/* Названия языков приёма — свои, а не из браузера: в Chrome нет узбекских названий,
   и текст на экране отличался бы от готового HTML. Коды — DOCTOR_LANG_CODES (data/schema.js). */
const LANG_NAMES = {
  ru: { ru: 'русский', uz: 'узбекский', tg: 'таджикский', en: 'английский', tr: 'турецкий', kk: 'казахский', ky: 'киргизский', fa: 'персидский', ar: 'арабский', de: 'немецкий', fr: 'французский', es: 'испанский', ko: 'корейский', zh: 'китайский' },
  uz: { ru: 'rus', uz: 'o‘zbek', tg: 'tojik', en: 'ingliz', tr: 'turk', kk: 'qozoq', ky: 'qirg‘iz', fa: 'fors', ar: 'arab', de: 'nemis', fr: 'fransuz', es: 'ispan', ko: 'koreys', zh: 'xitoy' },
  en: { ru: 'Russian', uz: 'Uzbek', tg: 'Tajik', en: 'English', tr: 'Turkish', kk: 'Kazakh', ky: 'Kyrgyz', fa: 'Persian', ar: 'Arabic', de: 'German', fr: 'French', es: 'Spanish', ko: 'Korean', zh: 'Chinese' },
  es: { ru: 'ruso', uz: 'uzbeko', tg: 'tayiko', en: 'inglés', tr: 'turco', kk: 'kazajo', ky: 'kirguís', fa: 'persa', ar: 'árabe', de: 'alemán', fr: 'francés', es: 'español', ko: 'coreano', zh: 'chino' },
  fr: { ru: 'russe', uz: 'ouzbek', tg: 'tadjik', en: 'anglais', tr: 'turc', kk: 'kazakh', ky: 'kirghize', fa: 'persan', ar: 'arabe', de: 'allemand', fr: 'français', es: 'espagnol', ko: 'coréen', zh: 'chinois' },
  de: { ru: 'Russisch', uz: 'Usbekisch', tg: 'Tadschikisch', en: 'Englisch', tr: 'Türkisch', kk: 'Kasachisch', ky: 'Kirgisisch', fa: 'Persisch', ar: 'Arabisch', de: 'Deutsch', fr: 'Französisch', es: 'Spanisch', ko: 'Koreanisch', zh: 'Chinesisch' }
};

/** Языки приёма на языке страницы: «Русский, узбекский, английский» */
export function doctorLangs(d) {
  const codes = d && Array.isArray(d.langs) ? d.langs : [];
  const table = LANG_NAMES[state.lang] || LANG_NAMES.en;
  const s = codes.map((c) => table[c] || c).join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Фото врача из манифеста сборки (src/assets/photos/doctors/<slug>.*) */
export const doctorPhoto = (d) => (d ? PHOTO_FILES['doctors/' + d.slug] || null : null);

/* ---------------- Отзывы ---------------- */

const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

/** «12 октября 2026 г.» на языке страницы. Узбекские месяцы — свои: в Chrome их нет. */
export function longDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (!iso || Number.isNaN(d.getTime())) return iso || '';
  if (state.lang === 'uz') return `${d.getUTCDate()}-${UZ_MONTHS[d.getUTCMonth()]}, ${d.getUTCFullYear()}`;
  return new Intl.DateTimeFormat(langMeta(state.lang).htmlLang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

/** Оценка с одним знаком: «4,8», по-английски «4.8» */
export const ratingText = (n) => n.toFixed(1).replace('.', state.lang === 'en' ? '.' : ',');

/* ---------------- Хлебные крошки ---------------- */

/** Путь к странице: Главная → раздел → услуга или врач. Он один и для строки на
 *  странице (crumbs в components/ui.js), и для Schema.org (lib/seo.js). */
export function trail({ page, slug } = state.route) {
  const section = ['privacy', 'terms'].includes(page) ? t(`legal.${page}.title`) : t(`nav.${page}`);
  const steps = [{ label: t('nav.home'), page: 'home' }, { label: section, page }];
  if (slug) {
    const label = page === 'doctors' ? doctorName(DOCTORS.find((d) => d.slug === slug)) : t(`services.items.${slug}.name`);
    steps.push({ label, page, slug });
  }
  return steps;
}

/* ---------------- Фото ---------------- */

/**
 * <img> по записи манифеста { src, srcset: [[путь, ширина]…], w, h }.
 * pos — фокусная точка «50% 30%»: при кадрировании она остаётся в кадре.
 */
export function photoImg(file, o = {}) {
  if (!file || !file.src) return '';
  const srcset = Array.isArray(file.srcset) && file.srcset.length > 1
    ? file.srcset.map(([p, w]) => `${assetUrl(p)} ${w}w`).join(', ')
    : '';
  const attrs = [
    `src="${esc(assetUrl(file.src))}"`,
    srcset ? `srcset="${esc(srcset)}" sizes="${esc(o.sizes || '(max-width: 767px) 100vw, 50vw')}"` : '',
    `alt="${esc(o.alt || '')}"`,
    `loading="${o.eager ? 'eager' : 'lazy'}"`,
    'decoding="async"',
    file.w && file.h ? `width="${file.w}" height="${file.h}"` : '',
    o.pos ? `style="object-position:${esc(o.pos)}"` : ''
  ].filter(Boolean).join(' ');
  return `<img ${attrs}>`;
}
