/* ============================================================
   Файлы сайта: словари, логотипы, фотографии, документы, ролики.
   ------------------------------------------------------------
   Здесь только пустые манифесты. Их заполняет build.mjs: он готовит
   файлы из src/assets, кладёт их в assets/ с хешем в имени и передаёт
   пути и в готовый HTML, и в скрипт сайта.
   Предпросмотр черновика из админки подменяет их своими файлами
   (lib/preview.js).
   ============================================================ */

/** Словари: { ru: 'assets/js/ru.<хеш>.js', … } — см. loadLang() в lib/core.js */
export const DICT_FILES = {};

/** Логотипы: { mark: 'assets/img/logo-mark.<хеш>.png', full: … } */
export const LOGO = { mark: '', full: '' };

/* Фотографии клиники загружают в админке (/admin → «Фотографии», «Врачи»)
   или кладут руками под именем слота:

       src/assets/photos/facade.webp          → фасад и вход
       src/assets/photos/reception.jpg        → ресепшен
       src/assets/photos/doctors/<slug>.webp  → фото врача

   Сборка ужимает снимок до 1600 и 800 px и переводит в WebP. Запись:
   { facade: { src, srcset: [[путь, ширина]…], w, h } }, ключ врача —
   'doctors/<slug>'. Список слотов — src/data/schema.js. */
export const PHOTO_FILES = {};

/* Документы для пациентов (лицензия, правила…): src/assets/docs/<id>.pdf
   → { license: 'assets/docs/license.<хеш>.pdf' } */
export const DOC_FILES = {};

/* Ролики первого экрана: src/assets/videos/

       video-1.mp4         → главный ролик
       video-2.mp4 … -4    → миниатюры
       video-1.jpg         → кадр-постер (.png / .webp): виден до старта
       video-1.mobile.mp4  → облегчённая версия для телефонов и миниатюр

   Запись: { key, src, mobile, type, poster }. Ролик подключается позже
   постера — см. initHeroVideo(). Роликов нет — на первом экране фото. */
export const VIDEOS = [];
