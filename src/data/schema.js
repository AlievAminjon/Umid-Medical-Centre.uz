/* ============================================================
   Структура редактируемых данных сайта — без самих данных.
   ------------------------------------------------------------
   Сами значения (контакты, врачи, цены, отзывы…) лежат в
   content/site.json — их меняет админка (/admin). Здесь —
   только «каркас»: какие бывают слоты фото, документы, позиции
   прайса, языки. Этот модуль используют сайт, сборка (build.mjs),
   серверные функции (api) и интерфейс админки.
   ============================================================ */

/** Языки сайта */
export const SITE_LANGS = ['ru', 'uz', 'en', 'es', 'fr', 'de'];

/** Услуги (тексты — в словарях src/i18n) */
export const SERVICE_SLUGS = ['therapy', 'implantation', 'prosthetics', 'orthodontics', 'pediatric', 'hygiene', 'surgery', 'whitening'];

/* ---------------- Прайс ----------------
   Структура категорий и позиций. Названия — в файлах локализации,
   чтобы прайс был одинаковым на всех шести языках. */
export const PRICE_CATEGORIES = [
  { id: 'consult',     icon: 'stethoscope', items: ['examination', 'xrayTarget', 'xrayPano', 'plan'] },
  { id: 'therapy',     icon: 'tooth',       items: ['caries', 'pulpitis1', 'pulpitisMulti', 'restoration'] },
  { id: 'surgery',     icon: 'scalpel',     items: ['extractionSimple', 'extractionComplex', 'wisdom'] },
  { id: 'implant',     icon: 'implant',     items: ['implantPlan', 'implantPlacement', 'implantCrown'] },
  { id: 'prosthetics', icon: 'crown',       items: ['crownCeramic', 'crownZirconia', 'veneer', 'denture'] },
  { id: 'ortho',       icon: 'braces',      items: ['orthoConsult', 'bracesMetal', 'bracesCeramic', 'aligners'] },
  { id: 'kids',        icon: 'kid',         items: ['kidsConsult', 'kidsCaries', 'sealing'] },
  { id: 'hygiene',     icon: 'sparkle',     items: ['hygieneComplex', 'airflow', 'whiteningOffice'] }
];
export const PRICE_ITEM_IDS = PRICE_CATEGORIES.flatMap((c) => c.items);

/* ---------------- Места под фотографии ----------------
   Ключ слота = имя файла в src/assets/photos/ (facade.webp и т. п.).
   ratio — пропорции рамки на сайте: фото кадрируется по центру
   или по «фокусной точке», которую задают в админке. */

/** Своё фото услуги: 'service-therapy' → src/assets/photos/service-therapy.webp */
export const servicePhotoKey = (slug) => `service-${slug}`;

/** Пока у услуги нет своего фото, эти две карточки берут общее фото клиники, если оно загружено */
export const SERVICE_FALLBACK_PHOTO = { therapy: 'cabinet', whitening: 'equipment' };

export const PHOTO_SLOTS = {
  hero:          '4/4.4',  /* первый экран главной (вертикальное), если нет видео */
  facade:        '4/3',    /* фасад и вход с улицы */
  reception:     '4/3',    /* ресепшен, встреча пациента */
  cabinet:       '3/4',    /* кабинет врача (вертикальное) */
  equipment:     '4/3',    /* оборудование, диагностика */
  sterilization: '4/3',    /* стерилизационная */
  team:          '16/9',   /* команда клиники */
  entrance:      '4/3',    /* вход внутри здания — слот зарезервирован, в вёрстке пока не используется */
  /* Карточки услуг: на главной и в «Услугах» фото видно в овале справа,
     на странице услуги — в рамке. Форма карточки меняется с экраном — 4/3 условно. */
  ...Object.fromEntries(SERVICE_SLUGS.map((slug) => [servicePhotoKey(slug), '4/3']))
};

/* ---------------- Документы ----------------
   route — документ является страницей сайта; остальные загружаются файлом
   (src/assets/docs/<id>.pdf). */
export const DOCUMENT_LIST = [
  { id: 'license' },
  { id: 'rules' },
  { id: 'privacy', route: 'privacy' },
  { id: 'consent' },
  { id: 'terms', route: 'terms' },
  { id: 'info' }
];

/* ---------------- Форма записи ----------------
   Одни и те же правила для формы на сайте и для функции api/booking.js. */

/** Телефон — как его обычно пишут: цифры, пробелы, скобки, дефисы, 9–20 знаков */
export const PHONE_RE = /^[+\d][\d\s()-]{8,19}$/;

/** Метки рекламы, которые уходят вместе с заявкой */
export const ATTR_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'yclid'];

/** Площадки с отзывами */
export const REVIEW_SOURCE_IDS = ['google', 'yandex', 'twogis', 'instagram'];

/** Соцсети, которые можно указать в админке (иконки — в src/lib/icons.js) */
export const SOCIAL_IDS = ['instagram', 'facebook', 'youtube', 'tiktok'];

/** Языки приёма, которые можно отметить у врача (коды ISO 639-1) */
export const DOCTOR_LANG_CODES = ['ru', 'uz', 'tg', 'en', 'tr', 'kk', 'ky', 'fa', 'ar', 'de', 'fr', 'es', 'ko', 'zh'];

/** Сколько роликов показывает первый экран: главный + три миниатюры */
export const VIDEO_SLOTS = 4;

/* ---------------- Файлы ----------------
   Где лежат файлы, которыми управляет админка, и какие форматы допустимы. */
export const MEDIA_DIRS = {
  photos: 'src/assets/photos',
  doctors: 'src/assets/photos/doctors',
  videos: 'src/assets/videos',
  docs: 'src/assets/docs'
};
/** Если для одного места несколько файлов, сборка берёт первый в этом порядке */
export const PHOTO_EXT = ['webp', 'jpg', 'jpeg', 'png', 'avif'];
export const VIDEO_EXT = ['mp4', 'webm'];
export const DOC_EXT = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];

/** Ограничения на данные — общие для админки, сервера и сборки */
export const LIMITS = {
  doctors: 40,
  reviews: 200,
  shortText: 160,     /* имя, должность */
  longText: 2000,     /* образование, направления, «о враче», текст отзыва */
  url: 500,
  price: 1e12,
  photoBytes: 15 * 1024 * 1024,
  videoBytes: 60 * 1024 * 1024,
  docBytes: 25 * 1024 * 1024
};

/** Адрес врача на сайте: латиница, цифры и дефисы — /ru/doctors/<slug> */
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
