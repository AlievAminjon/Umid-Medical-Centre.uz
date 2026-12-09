/* ============================================================
   Помощники для данных из админки.
   ------------------------------------------------------------
   • тексты на нескольких языках: если перевода нет, показываем
     ближайший доступный (для es/fr/de — сначала английский);
   • врачи: ФИО кириллицей для русской версии и латиницей для
     остальных, стаж из года начала практики, языки приёма;
   • фото из манифеста сборки: srcset и «фокусная точка».
   ============================================================ */
import { state, t, esc, assetUrl, langMeta } from './core.js';
import { PHOTO_FILES } from './assets.js';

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
  if (!(years >= 1)) return t('doctors.yearsLess');
  const forms = t('doctors.years') || {};
  let cat = 'other';
  try { cat = new Intl.PluralRules(langMeta(state.lang).htmlLang).select(years); } catch { /* старый браузер */ }
  return `${years} ${forms[cat] || forms.other || ''}`.trim();
}

/* Названия языков, если браузер не умеет Intl.DisplayNames */
const LANG_NAMES = {
  ru: { ru: 'русский', uz: 'узбекский', tg: 'таджикский', en: 'английский', tr: 'турецкий', kk: 'казахский', ky: 'киргизский', fa: 'персидский', ar: 'арабский', de: 'немецкий', fr: 'французский', es: 'испанский', ko: 'корейский', zh: 'китайский' },
  en: { ru: 'Russian', uz: 'Uzbek', tg: 'Tajik', en: 'English', tr: 'Turkish', kk: 'Kazakh', ky: 'Kyrgyz', fa: 'Persian', ar: 'Arabic', de: 'German', fr: 'French', es: 'Spanish', ko: 'Korean', zh: 'Chinese' }
};

/** Языки приёма на языке страницы: «Русский, узбекский, английский» */
export function doctorLangs(d) {
  const codes = d && Array.isArray(d.langs) ? d.langs : [];
  if (!codes.length) return '';
  const html = langMeta(state.lang).htmlLang;
  let dn = null;
  try { dn = new Intl.DisplayNames([html], { type: 'language' }); } catch { /* нет поддержки */ }
  const table = LANG_NAMES[html] || LANG_NAMES.en;
  const names = codes.map((c) => {
    const v = dn ? dn.of(c) : '';
    return v && v !== c ? v : (table[c] || LANG_NAMES.en[c] || c);
  });
  const s = names.join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Фото врача из манифеста сборки (src/assets/photos/doctors/<slug>.*) */
export const doctorPhoto = (d) => (d ? PHOTO_FILES['doctors/' + d.slug] || null : null);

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
