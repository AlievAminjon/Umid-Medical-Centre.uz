/* ============================================================
   Начальное состояние фейкового GitHub для npm run qa:admin.
   ------------------------------------------------------------
   Тесты не читают настоящие content/site.json и src/assets/:
   их меняют через админку, и каждая такая правка ломала бы
   проверки. Здесь — свои данные сайта (site.json рядом) и свой
   набор файлов: по медиафайлу каждого вида, которым управляет
   админка, и файлы, которые она трогать не должна.
   ============================================================ */
import { readFileSync } from 'node:fs';

/* Содержимое «файлов»: только правильное начало (сервер проверяет
   тип по первым байтам) и метка, чтобы у каждого был свой sha */
export const fakePng = (tag) => Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), Buffer.from(tag)]);
export const fakeWebp = (tag) => {
  const b = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.from(tag)]);
  b.writeUInt32LE(b.length - 8, 4);
  return b;
};
export const fakeMp4 = (tag) => Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.from(tag)]);
export const fakePdf = (tag) => Buffer.from(`%PDF-1.7\n% ${tag}\n%%EOF\n`);

/** content/site.json фикстуры — текстом, как он лежит в репозитории */
export const FIXTURE_CONTENT_TEXT = readFileSync(new URL('./site.json', import.meta.url), 'utf8');
export const fixtureContent = () => JSON.parse(FIXTURE_CONTENT_TEXT);

/** Медиа, которыми управляет админка: путь → содержимое.
    Тесты на них опираются: hero.png удаляется, facade.webp заменяется,
    а docs/license.pdf здесь нарочно нет. */
export const FIXTURE_MEDIA = {
  'src/assets/photos/hero.png': fakePng('hero'),
  'src/assets/photos/facade.webp': fakeWebp('facade'),
  'src/assets/photos/doctors/doctor-1.webp': fakeWebp('doctor-1'),
  'src/assets/videos/video-1.mp4': fakeMp4('video-1'),
  'src/assets/videos/video-1.mobile.mp4': fakeMp4('video-1 mobile'),
  'src/assets/videos/video-1.webp': fakeWebp('video-1 poster'),
  'src/assets/docs/rules.pdf': fakePdf('rules')
};

/** Код сайта и прочие файлы — админка не должна их показывать и менять */
export const FIXTURE_OTHER = {
  'src/app.js': '/* код сайта */\n',
  'package.json': '{ "name": "site", "private": true }\n',
  'src/assets/videos/README.md': '# Видео первого экрана\n'
};

/** Все файлы ветки main фейкового GitHub: { путь: содержимое } */
export const fixtureFiles = () => ({ 'content/site.json': FIXTURE_CONTENT_TEXT, ...FIXTURE_MEDIA, ...FIXTURE_OTHER });
