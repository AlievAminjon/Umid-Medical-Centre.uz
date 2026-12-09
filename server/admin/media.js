/* ============================================================
   Какие файлы репозитория может менять админка.
   ------------------------------------------------------------
   Только content/site.json и медиа в src/assets/ по строгим
   шаблонам имён — ни код сайта, ни настройки, ни что-то ещё
   через админку изменить нельзя.
   ============================================================ */
import {
  MEDIA_DIRS, PHOTO_SLOTS, PHOTO_EXT, VIDEO_EXT, DOC_EXT, DOCUMENT_LIST, VIDEO_SLOTS, SLUG_RE, LIMITS
} from '../../src/data/schema.js';

export const CONTENT_PATH = 'content/site.json';

/** Размер одного куска при загрузке: Vercel принимает тело запроса до 4,5 МБ */
export const CHUNK_BYTES = 3.5 * 1024 * 1024;

export const MIME = {
  webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', avif: 'image/avif',
  mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf'
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const alt = (list) => list.map(esc).join('|');
const FILE_DOCS = DOCUMENT_LIST.filter((d) => !d.route).map((d) => d.id);
const VIDEO_N = `[1-${VIDEO_SLOTS}]`;

const RULES = [
  { kind: 'photo', re: new RegExp(`^${esc(MEDIA_DIRS.photos)}/(${alt(Object.keys(PHOTO_SLOTS))})\\.(${alt(PHOTO_EXT)})$`), limit: LIMITS.photoBytes },
  { kind: 'doctorPhoto', re: new RegExp(`^${esc(MEDIA_DIRS.doctors)}/([a-z0-9-]{1,60})\\.(${alt(PHOTO_EXT)})$`), limit: LIMITS.photoBytes, slug: true },
  { kind: 'videoMobile', re: new RegExp(`^${esc(MEDIA_DIRS.videos)}/(video-${VIDEO_N})\\.mobile\\.(${alt(VIDEO_EXT)})$`), limit: LIMITS.videoBytes },
  { kind: 'video', re: new RegExp(`^${esc(MEDIA_DIRS.videos)}/(video-${VIDEO_N})\\.(${alt(VIDEO_EXT)})$`), limit: LIMITS.videoBytes },
  { kind: 'poster', re: new RegExp(`^${esc(MEDIA_DIRS.videos)}/(video-${VIDEO_N})\\.(${alt(PHOTO_EXT)})$`), limit: LIMITS.photoBytes },
  { kind: 'doc', re: new RegExp(`^${esc(MEDIA_DIRS.docs)}/(${alt(FILE_DOCS)})\\.(${alt(DOC_EXT)})$`), limit: LIMITS.docBytes },
  /* Старое место фото врача (photos/<slug>.jpg): только удаление при замене */
  { kind: 'legacyDoctorPhoto', re: new RegExp(`^${esc(MEDIA_DIRS.photos)}/([a-z0-9-]{1,60})\\.(${alt(PHOTO_EXT)})$`), limit: LIMITS.photoBytes, slug: true, deleteOnly: true }
];

/**
 * Что это за файл: { kind, key, ext, limit, mime, deleteOnly } или null,
 * если админке его трогать нельзя.
 */
export function classifyPath(path) {
  if (typeof path !== 'string' || path.length > 200 || path.includes('..')) return null;
  for (const r of RULES) {
    const m = r.re.exec(path);
    if (!m) continue;
    if (r.slug && !SLUG_RE.test(m[1])) return null;
    const ext = m[2].toLowerCase();
    return { kind: r.kind, key: m[1], ext, limit: r.limit, mime: MIME[ext] || 'application/octet-stream', deleteOnly: !!r.deleteOnly };
  }
  return null;
}

export const isManagedPath = (path) => path === CONTENT_PATH || !!classifyPath(path);

/* ---------------- Проверка содержимого по первым байтам ----------------
   Защита от случайностей: в слот фото не должен попасть PDF, а в видео —
   картинка. Проверяется первый кусок каждого файла. */
const SNIFF = {
  image: (b) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)                                  /* JPEG */
    || (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))      /* PNG */
    || (b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP')
    || (b.slice(4, 8).toString('latin1') === 'ftyp' && /^(avif|avis|mif1|heic)/.test(b.slice(8, 12).toString('latin1'))),
  video: (b) => b.slice(4, 8).toString('latin1') === 'ftyp'                                         /* MP4 / MOV */
    || (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3),                         /* WebM */
  pdf: (b) => b.slice(0, 5).toString('latin1') === '%PDF-'
};

/** Подходит ли начало файла под заявленный тип: image | video | doc */
export function sniffOk(kind, firstBytes) {
  if (!firstBytes || firstBytes.length < 12) return false;
  if (kind === 'image') return SNIFF.image(firstBytes);
  if (kind === 'video') return SNIFF.video(firstBytes);
  if (kind === 'doc') return SNIFF.pdf(firstBytes) || SNIFF.image(firstBytes);
  return false;
}
