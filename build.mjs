/* ============================================================
   Сборка сайта: src/ + content/site.json → dist/
   ------------------------------------------------------------
     dist/<язык>/<страница>/index.html   готовый HTML каждой страницы
     dist/404.html            страница «не найдено»
     dist/assets/css, js      стили и скрипт: сжатые, хеш в имени
     dist/assets/img, fonts   логотипы и шрифты
     dist/assets/photos/      фото (WebP 1600 и 800 px)
     dist/assets/videos/      ролики первого экрана и их постеры
     dist/assets/docs/        документы для пациентов
     dist/robots.txt, dist/sitemap.xml, dist/version.json
     dist/admin/              админка (/admin)

   Страницы рисует тот же код, что и в браузере (src/pages, src/sections,
   src/components), — поэтому готовый HTML совпадает с тем, что видит
   посетитель, а новая страница, врач или услуга сами получают файл,
   canonical и место в sitemap.xml.

   На Vercel сборка запускается сама при каждом изменении в main —
   в том числе после публикации из админки. Локально: npm run build.
   Данные проверяются перед сборкой: с ошибками в content/site.json
   сайт не соберётся, и на Vercel останется предыдущая версия.
   ============================================================ */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync, statSync, unlinkSync, rmSync } from 'node:fs';
import { join, dirname, basename, extname, sep, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import * as esbuild from 'esbuild';
import { LANGS as LANG_LIST, DEFAULT_LANG, SITE_URL, SERVICES, DOCTORS, applyContent } from './src/data/clinic.js';
import { PAGES, routePath, setPathMode, state, i18n, esc, langMeta, assetUrl } from './src/lib/core.js';
import { seoFor, headTags } from './src/lib/seo.js';
import { SHELL, renderView } from './src/pages/index.js';
import { DICT } from './src/i18n/index.js';
import { DICT_FILES, LOGO, PHOTO_FILES, DOC_FILES, VIDEOS } from './src/lib/assets.js';
import { validateContent } from './src/data/validate.js';
import {
  PHOTO_SLOTS, DOCUMENT_LIST, MEDIA_DIRS, SERVICE_SLUGS, PRICE_CATEGORIES, REVIEW_SOURCE_IDS, DOCTOR_LANG_CODES
} from './src/data/schema.js';

const root = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const posix = (p) => p.split(sep).join('/');
const IS_VERCEL = !!process.env.VERCEL;

/* ---- Куда кладём результат ----
   dist/ — то, что раздаёт Vercel. Локально ещё одна копия рядом
   с исходниками (index.html + assets/), чтобы открыть двойным кликом;
   обе в .gitignore. На Vercel вторая копия не нужна. */
const OUT_ROOTS = IS_VERCEL ? ['dist'] : ['dist', '.'];

/* ============================================================
   1. Данные: content/site.json проверяется до всего остального
   ============================================================ */
const CONTENT_FILE = 'content/site.json';
let contentRaw;
try { contentRaw = JSON.parse(read(CONTENT_FILE)); }
catch (e) { console.error(`✖ ${CONTENT_FILE}: не удалось прочитать JSON — ${e.message}`); process.exit(1); }
const checked = validateContent(contentRaw);
if (!checked.ok) {
  console.error(`✖ ${CONTENT_FILE}: ошибки в данных, сборка остановлена`);
  checked.errors.forEach((e) => console.error(`  - ${e.path || '(весь файл)'}: ${e.message}`));
  process.exit(1);
}
const CONTENT = checked.value;
applyContent(CONTENT);

/* sharp — только для сборки. Если его нет, картинки лягут как есть. */
let sharp = null;
try { sharp = (await import('sharp')).default; }
catch { console.warn('  ! sharp не установлен — фотографии публикуются без сжатия (npm i -D sharp)'); }

/** Хеш содержимого для имён файлов (кеш браузера на год) */
const hash8 = (...parts) => {
  const h = createHash('sha1');
  parts.forEach((p) => h.update(p));
  return h.digest('hex').slice(0, 8);
};
/** Хеш, как его считает git (blob sha) — по нему админка узнаёт, опубликован ли файл */
const gitBlobSha = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');

/** Пишет файлы во все копии сайта и удаляет из папки то, чего больше нет */
function syncDir(rel, files, isOurs) {
  const log = [];
  for (const outRoot of OUT_ROOTS) {
    const dir = join(root, outRoot, rel);
    if (!files.length && !existsSync(dir)) continue;
    mkdirSync(dir, { recursive: true });
    let written = 0, removed = 0;
    for (const f of files) {
      const to = join(dir, f.name);
      mkdirSync(dirname(to), { recursive: true });
      if (existsSync(to) && statSync(to).size === f.size) continue;   /* имя с хешем: тот же размер — тот же файл */
      if (f.buffer) writeFileSync(to, f.buffer); else copyFileSync(f.from, to);
      written++;
    }
    const keep = new Set(files.map((f) => posix(f.name)));
    const walk = (d, prefix = '') => {
      for (const name of readdirSync(d)) {
        const full = join(d, name);
        const relName = prefix + name;
        if (statSync(full).isDirectory()) { walk(full, relName + '/'); continue; }
        if (isOurs(relName) && !keep.has(relName)) { unlinkSync(full); removed++; }
      }
    };
    walk(dir);
    const parts = [written && `${written} обновлено`, removed && `${removed} удалено`].filter(Boolean);
    log.push(`  ${rel} → ${posix(join(outRoot, rel))} (${parts.length ? parts.join(', ') : 'без изменений'})`);
  }
  return log;
}

/* ============================================================
   2. Фотографии: src/assets/photos/<слот>.* и …/photos/doctors/<slug>.*
   → assets/photos/<имя>.<хеш>.webp (1600 px) и …-800.webp (800 px).
   ============================================================ */
const PHOTO_OUT = 'assets/photos';
const PHOTO_RE = /\.(webp|jpe?g|png|avif)$/i;
const PHOTO_PREF = ['webp', 'jpg', 'jpeg', 'png', 'avif'];
const PHOTO_BIG = 1600;
const PHOTO_SMALL = 800;
const PHOTO_QUALITY = 78;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif' };

async function collectPhotos() {
  const report = [];
  const doctorSlugs = CONTENT.doctors.map((d) => d.slug);
  const byKey = new Map();                       /* ключ → { file, out } */
  const add = (key, file, out) => {
    const prev = byKey.get(key);
    const ext = (f) => f.split('.').pop().toLowerCase();
    if (prev) {
      const keepNew = PHOTO_PREF.indexOf(ext(file)) < PHOTO_PREF.indexOf(ext(prev.file));
      report.push(`  ! для «${key}» несколько файлов — используется ${keepNew ? file : prev.file}`);
      if (!keepNew) return;
    }
    byKey.set(key, { file, out });
  };

  const dir = join(root, MEDIA_DIRS.photos);
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).sort()) {
      if (!PHOTO_RE.test(f) || statSync(join(dir, f)).isDirectory()) continue;
      const name = f.replace(PHOTO_RE, '');
      if (Object.prototype.hasOwnProperty.call(PHOTO_SLOTS, name)) add(name, `${MEDIA_DIRS.photos}/${f}`, name);
      /* Старое место фото врача: photos/<slug>.jpg (теперь — photos/doctors/) */
      else if (doctorSlugs.includes(name)) add('doctors/' + name, `${MEDIA_DIRS.photos}/${f}`, 'doctors/' + name);
      else report.push(`  ! ${MEDIA_DIRS.photos}/${f}: такого места под фото нет — файл пропущен`);
    }
  }
  const ddir = join(root, MEDIA_DIRS.doctors);
  if (existsSync(ddir)) {
    for (const f of readdirSync(ddir).sort()) {
      if (!PHOTO_RE.test(f)) continue;
      const slug = f.replace(PHOTO_RE, '');
      if (!doctorSlugs.includes(slug)) { report.push(`  · ${MEDIA_DIRS.doctors}/${f}: врача «${slug}» нет в данных — фото не публикуется`); continue; }
      byKey.delete('doctors/' + slug);           /* папка doctors/ главнее старого места */
      add('doctors/' + slug, `${MEDIA_DIRS.doctors}/${f}`, 'doctors/' + slug);
    }
  }

  const manifest = {};
  const files = [];
  const published = {};
  for (const [key, { file, out }] of [...byKey.entries()].sort()) {
    const raw = readFileSync(join(root, file));
    const h = hash8(raw, `photo-v1:${PHOTO_BIG}:${PHOTO_SMALL}:${PHOTO_QUALITY}`);
    if (sharp) {
      const big = await sharp(raw).rotate().resize({ width: PHOTO_BIG, withoutEnlargement: true })
        .webp({ quality: PHOTO_QUALITY }).toBuffer({ resolveWithObject: true });
      const bigName = `${out}.${h}.webp`;
      files.push({ name: bigName, buffer: big.data, size: big.data.length });
      const entry = { src: `${PHOTO_OUT}/${bigName}`, srcset: [[`${PHOTO_OUT}/${bigName}`, big.info.width]], w: big.info.width, h: big.info.height };
      let thumb = entry.src;
      if (big.info.width > PHOTO_SMALL) {
        const small = await sharp(raw).rotate().resize({ width: PHOTO_SMALL })
          .webp({ quality: PHOTO_QUALITY }).toBuffer({ resolveWithObject: true });
        const smallName = `${out}.${h}-${PHOTO_SMALL}.webp`;
        files.push({ name: smallName, buffer: small.data, size: small.data.length });
        entry.srcset.unshift([`${PHOTO_OUT}/${smallName}`, PHOTO_SMALL]);
        thumb = `${PHOTO_OUT}/${smallName}`;
      }
      manifest[key] = entry;
      published[file] = { sha: gitBlobSha(raw), url: entry.src, thumb };
      report.push(`  photo ${key}: ${kb(raw.length)} → ${kb(big.data.length)} webp${entry.srcset.length > 1 ? ` + ${PHOTO_SMALL}px` : ''}`);
    } else {
      const ext = file.slice(file.lastIndexOf('.')).toLowerCase();
      const name = `${out}.${h}${ext}`;
      files.push({ name, from: join(root, file), size: raw.length });
      manifest[key] = { src: `${PHOTO_OUT}/${name}` };
      published[file] = { sha: gitBlobSha(raw), url: manifest[key].src, thumb: manifest[key].src };
      report.push(`  photo ${key}: ${kb(raw.length)} без сжатия (${MIME[ext] || ext})`);
    }
  }
  if (!byKey.size) report.push('  photos: пока нет — загрузите в админке (раздел «Фотографии»)');
  const log = syncDir(PHOTO_OUT, files, (n) => PHOTO_RE.test(n));
  return { manifest, report, log, published };
}

/* ============================================================
   3. Документы: src/assets/docs/<id>.pdf → assets/docs/<id>.<хеш>.pdf
   ============================================================ */
const DOC_OUT = 'assets/docs';
const DOC_RE = /\.(pdf|jpe?g|png|webp)$/i;

function collectDocs() {
  const report = [];
  const manifest = {};
  const files = [];
  const published = {};
  const fileDocs = DOCUMENT_LIST.filter((d) => !d.route).map((d) => d.id);
  const dir = join(root, MEDIA_DIRS.docs);
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).sort()) {
      if (!DOC_RE.test(f)) continue;
      const id = f.replace(DOC_RE, '');
      if (!fileDocs.includes(id)) { report.push(`  ! ${MEDIA_DIRS.docs}/${f}: такого документа нет — файл пропущен`); continue; }
      if (manifest[id]) { report.push(`  ! для документа «${id}» несколько файлов — используется первый`); continue; }
      const raw = readFileSync(join(dir, f));
      const ext = f.slice(f.lastIndexOf('.')).toLowerCase();
      const name = `${id}.${hash8(raw)}${ext}`;
      files.push({ name, from: join(dir, f), size: raw.length });
      manifest[id] = `${DOC_OUT}/${name}`;
      published[`${MEDIA_DIRS.docs}/${f}`] = { sha: gitBlobSha(raw), url: manifest[id] };
      report.push(`  doc ${id}: ${kb(raw.length)}`);
    }
  }
  const log = syncDir(DOC_OUT, files, (n) => DOC_RE.test(n));
  return { manifest, report, log, published };
}

/* ============================================================
   4. Видео клиники: src/assets/videos/*.mp4 → assets/videos/ рядом с HTML.
   Страницы и скрипт получают манифест: путь assets/videos/<файл> и
   постер. На сайте путь превращается в /assets/videos/… (от корня), а
   при открытии файла с диска остаётся относительным — см. assetUrl().

   video-1.mobile.mp4 рядом с video-1.mp4 — облегчённая версия того же
   ролика для телефонов и миниатюр. Отдельным роликом она не считается.

   В имя копии добавляется хеш содержимого (video-1.3f9a1c2e.mp4):
   ролики отдаются с Cache-Control immutable на год, и без хеша
   заменённый файл посетители увидели бы только через год.
   ============================================================ */
const VIDEO_DIR = MEDIA_DIRS.videos;
const VIDEO_OUT = 'assets/videos';                 /* относительно каждого HTML */
const VIDEO_EXT = /\.(mp4|webm|m4v)$/i;
const MOBILE_RE = /\.mobile\.(mp4|webm|m4v)$/i;
const POSTER_EXT = /\.(png|jpe?g|webp|avif)$/i;
const VIDEO_MIME = { '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm' };
const POSTER_MAX_WIDTH = 900;
const VIDEO_WARN_SIZE = 8 * 1024 * 1024;

/** Кадр-постер рядом с роликом: video-1.jpg → assets/videos/video-1.<хеш>.poster.webp */
async function posterFor(dir, files, key) {
  const file = files.find((f) => POSTER_EXT.test(f) && f.replace(POSTER_EXT, '') === key);
  if (!file) return null;
  const raw = readFileSync(join(dir, file));
  const ext = file.slice(file.lastIndexOf('.')).toLowerCase();
  const out = sharp
    ? await sharp(raw).rotate().resize({ width: POSTER_MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 70 }).toBuffer()
    : raw;
  const name = `${key}.${hash8(raw)}.poster${sharp ? '.webp' : ext}`;
  return {
    file: { name, buffer: out, size: out.length },
    source: `${VIDEO_DIR}/${file}`,
    sha: gitBlobSha(raw)
  };
}

async function collectVideos() {
  const dir = join(root, VIDEO_DIR);
  if (!existsSync(dir)) return { list: [], posters: [], published: {}, report: ['  videos: папки ' + VIDEO_DIR + ' нет — первый экран покажет фотографию'] };
  const files = readdirSync(dir);
  const clips = files.filter((f) => VIDEO_EXT.test(f) && !MOBILE_RE.test(f)).sort();
  const list = [];
  const posters = [];
  const published = {};
  const report = [];
  const heavy = (n) => (n > VIDEO_WARN_SIZE ? '  ← тяжёлый файл, стоит пережать (см. src/assets/videos/README.md)' : '');
  /** video-1.mp4 → video-1.<хеш>.mp4 */
  const hashed = (file) => {
    const ext = file.slice(file.lastIndexOf('.'));
    const raw = readFileSync(join(dir, file));
    published[`${VIDEO_DIR}/${file}`] = { sha: gitBlobSha(raw) };
    return `${file.slice(0, -ext.length)}.${hash8(raw)}${ext}`;
  };
  for (const file of clips) {
    const key = file.replace(VIDEO_EXT, '');
    const size = statSync(join(dir, file)).size;
    const ext = file.slice(file.lastIndexOf('.')).toLowerCase();
    const mobileFile = files.find((f) => MOBILE_RE.test(f) && f.replace(MOBILE_RE, '') === key);
    const out = hashed(file);
    const mobileOut = mobileFile ? hashed(mobileFile) : null;
    published[`${VIDEO_DIR}/${file}`].url = `${VIDEO_OUT}/${out}`;
    if (mobileFile) published[`${VIDEO_DIR}/${mobileFile}`].url = `${VIDEO_OUT}/${mobileOut}`;
    const poster = await posterFor(dir, files, key);
    if (poster) {
      posters.push(poster.file);
      published[poster.source] = { sha: poster.sha, url: `${VIDEO_OUT}/${poster.file.name}` };
    }
    list.push({
      key,
      copies: [[file, out], ...(mobileFile ? [[mobileFile, mobileOut]] : [])],
      src: `${VIDEO_OUT}/${out}`,
      type: VIDEO_MIME[ext] || 'video/mp4',
      poster: poster ? `${VIDEO_OUT}/${poster.file.name}` : null,
      mobile: mobileOut ? `${VIDEO_OUT}/${mobileOut}` : null
    });
    report.push(`  video ${key}: ${kb(size)}${heavy(size)}`);
    if (mobileFile) {
      const msize = statSync(join(dir, mobileFile)).size;
      report.push(`  video ${key} (mobile): ${kb(msize)}${heavy(msize)}`);
    }
  }
  if (!clips.length) report.push('  videos: пока нет — первый экран покажет фотографию');
  return { list, posters, published, report };
}

/* ============================================================
   5. Стили, скрипты, логотипы, шрифты → assets/{css,js,img,fonts}
   В имени файла — хеш содержимого: браузер хранит файл год, а после
   изменения сайта у него новое имя, и посетитель сразу видит новое.
   ============================================================ */
const emitted = { css: [], js: [], img: [], fonts: [] };

/** Ставит файл в очередь на запись, возвращает путь: assets/js/main.3f9a1c2e.js */
function emit(dir, file, content) {
  const buffer = Buffer.from(content);
  const ext = extname(file);
  const name = `${basename(file, ext)}.${hash8(buffer)}${ext}`;
  if (!emitted[dir].some((f) => f.name === name)) emitted[dir].push({ name, buffer, size: buffer.length });
  return `assets/${dir}/${name}`;
}
const emitFile = (dir, file) => emit(dir, file, readFileSync(join(root, file)));

/** Сборка для браузеров не старше этих: более новый синтаксис esbuild перепишет */
const BROWSERS = ['chrome87', 'edge88', 'firefox78', 'safari14.1'];
const MINIFY = { minify: true, charset: 'utf8', legalComments: 'none' };

/** Картинки и шрифты из стилей: url(…) → файл с хешем рядом, в assets/ */
const cssFiles = {
  name: 'css-files',
  setup: (b) => b.onResolve({ filter: /\.(png|woff2)$/ }, ({ path, resolveDir }) => {
    const file = resolve(resolveDir, path);
    const dir = extname(file) === '.png' ? 'img' : 'fonts';
    return { path: `../${dir}/${basename(emit(dir, file, readFileSync(file)))}`, external: true };
  })
};

/** В браузер вместо пустых манифестов и всех словарей идут:
 *  пути к готовым файлам, проверенные данные и общий объект для словарей. */
const siteData = {
  name: 'site-data',
  setup(b) {
    const js = (values) => Object.entries(values).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join('\n');
    b.onLoad({ filter: /src\/lib\/assets\.js$/ }, () => ({ contents: js({ DICT_FILES, LOGO, PHOTO_FILES, DOC_FILES, VIDEOS }) }));
    b.onLoad({ filter: /src\/i18n\/index\.js$/ }, () => ({ contents: 'export const DICT = window.UMID_DICT || (window.UMID_DICT = {});' }));
    b.onLoad({ filter: /content\/site\.json$/ }, () => ({ contents: JSON.stringify(CONTENT), loader: 'json' }));
  }
};

async function bundle(entry, options) {
  const { outputFiles } = await esbuild.build({ ...MINIFY, entryPoints: [join(root, entry)], bundle: true, write: false, ...options });
  return outputFiles[0].text;
}

/** Собирает файлы и возвращает пути, которые нужны каждой странице */
async function buildAssets({ photos, docs, videos }) {
  LOGO.mark = emitFile('img', 'src/assets/img/logo-mark.png');
  LOGO.full = emitFile('img', 'src/assets/img/logo-full.png');
  Object.assign(PHOTO_FILES, photos.manifest);
  Object.assign(DOC_FILES, docs.manifest);
  VIDEOS.push(...videos.list.map(({ key, src, mobile, type, poster }) => ({ key, src, mobile, type, poster })));

  for (const { code } of LANG_LIST) {
    const { code: js } = await esbuild.transform(`(window.UMID_DICT = window.UMID_DICT || {}).${code} = ${JSON.stringify(DICT[code])};`, { ...MINIFY, target: BROWSERS });
    DICT_FILES[code] = emit('js', `${code}.js`, js);
  }
  return {
    css: emit('css', 'main.css', await bundle('src/styles/main.css', { plugins: [cssFiles] })),
    noscriptCss: emit('css', 'noscript.css', await bundle('src/styles/noscript.css', {})),
    js: emit('js', 'main.js', await bundle('src/app.js', { format: 'iife', target: BROWSERS, plugins: [siteData] }))
  };
}

/* ============================================================
   6. Страницы: шаблон src/index.template.html + код из src/pages.
   Весь текст, ссылки, заголовки, canonical и разметка Schema.org
   оказываются в HTML сразу — их видно без JavaScript.
   ============================================================ */
const TEMPLATE = read('src/index.template.html').replace(/<!--[\s\S]*?-->\n?/g, '');

/**
 * Готовый HTML страницы. path — адрес, на котором её откроют: по нему скрипт
 * узнаёт, что рисовать страницу заново не нужно (adoptPage в src/app.js).
 */
function renderPage(lang, route, files, path = '') {
  state.lang = lang;
  state.route = route;
  const parts = {
    lang: langMeta(lang).htmlLang,
    title: esc(seoFor(route).title),
    head: headTags(route).join('\n'),
    icon: assetUrl(LOGO.mark),
    css: assetUrl(files.css),
    noscriptCss: assetUrl(files.noscriptCss),
    dict: assetUrl(DICT_FILES[lang]),
    js: assetUrl(files.js),
    path,
    year: new Date().getFullYear(),
    view: renderView(route)
  };
  return TEMPLATE
    .replace(/\{\{(\.?[\w-]+)\}\}/g, (_, key) => (key.startsWith('.') ? SHELL[key](route) : parts[key]))
    /* Отступы шаблонов в готовом HTML не нужны: между тегами остаётся перенос строки */
    .replace(/>\s*\n\s*</g, '>\n<');
}

/** Все страницы сайта — список для HTML-файлов и sitemap.xml */
const siteRoutes = () => [
  ...PAGES.map((page) => ({ page, slug: null })),
  ...SERVICES.map((s) => ({ page: 'services', slug: s.slug })),
  ...DOCTORS.map((d) => ({ page: 'doctors', slug: d.slug }))
];

function buildPages(files) {
  /* Пропущенный перевод оставил бы на странице пустое место */
  const missing = new Set();
  i18n.onMissing = (key, lang) => missing.add(`${lang}: ${key}`);
  let count = 0, bytes = 0;
  const save = (file, html) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), html, 'utf8');
    count++; bytes += Buffer.byteLength(html);
  };

  setPathMode(true);
  for (const { code } of LANG_LIST) {
    rmSync(join(root, 'dist', code), { recursive: true, force: true });
    for (const route of siteRoutes()) {
      const path = routePath(code, route.page, route.slug);
      save(`dist${path}/index.html`, renderPage(code, route, files, path));
    }
  }
  save('dist/404.html', renderPage(DEFAULT_LANG, { page: '404', slug: null }, files));
  /* С адреса «/» сервер сразу отправляет на /ru или другой язык (redirects в vercel.json) */
  save('dist/index.html', renderPage(DEFAULT_LANG, { page: 'home', slug: null }, files));

  /* Копия для открытия с диска: ссылки через # и пути к файлам относительно HTML */
  if (OUT_ROOTS.includes('.')) {
    setPathMode(false);
    writeFileSync(join(root, 'index.html'), renderPage(DEFAULT_LANG, { page: 'home', slug: null }, files), 'utf8');
    setPathMode(true);
  }
  if (missing.size) {
    console.error('✖ Нет переводов, сборка остановлена:');
    missing.forEach((m) => console.error('  - ' + m));
    process.exit(1);
  }
  return `  страницы: ${count} (${siteRoutes().length} × ${LANG_LIST.length} языков, 404 и корень), в среднем ${kb(bytes / count)}`;
}

/* ============================================================
   7. robots.txt и sitemap.xml: все страницы × 6 языков, у каждого
   адреса — альтернативы hreflang (как в <head> на сайте).
   Адреса строит routePath() из src/lib/core.js — тот же, что
   для canonical, поэтому расхождений быть не может.
   ============================================================ */
const xmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

function buildSitemap() {
  const url = (lang, r) => SITE_URL + routePath(lang, r.page, r.slug);
  const alternates = [...LANG_LIST.map((l) => [l.htmlLang, l.code]), ['x-default', DEFAULT_LANG]];
  const entries = [];
  for (const r of siteRoutes()) {
    for (const l of LANG_LIST) {
      entries.push([
        '  <url>',
        `    <loc>${xmlEsc(url(l.code, r))}</loc>`,
        ...alternates.map(([hl, code]) => `    <xhtml:link rel="alternate" hreflang="${hl}" href="${xmlEsc(url(code, r))}"/>`),
        '  </url>'
      ].join('\n'));
    }
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    ''
  ].join('\n');
  return { xml, count: entries.length };
}

function buildRobots() {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    ''
  ].join('\n');
}

/** Какой коммит собран: на Vercel — из переменной окружения, локально — из git */
function currentCommit() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try { return execSync('git rev-parse HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return null; }
}

/* ============================================================
   8. Админка: src/admin → dist/admin, плюс общий код проверки данных
   и подписи на русском из словаря (названия услуг, позиций прайса…)
   ============================================================ */
const ADMIN_SRC = 'src/admin';

function copyTree(fromRel, toAbs) {
  const from = join(root, fromRel);
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    const dst = join(toAbs, name);
    if (statSync(src).isDirectory()) { mkdirSync(dst, { recursive: true }); copyTree(posix(join(fromRel, name)), dst); }
    else copyFileSync(src, dst);
  }
}

function buildAdmin(published, commit) {
  if (!existsSync(join(root, ADMIN_SRC))) return ['  admin: папки src/admin нет — админка не собирается'];
  const out = join(root, 'dist/admin');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'js/shared'), { recursive: true });
  copyTree(ADMIN_SRC, out);
  /* Тот же код схемы и проверки данных, что у сборки и сервера */
  copyFileSync(join(root, 'src/data/schema.js'), join(out, 'js/shared/schema.js'));
  copyFileSync(join(root, 'src/data/validate.js'), join(out, 'js/shared/validate.js'));

  const { ru } = DICT;
  let dn = null;
  try { dn = new Intl.DisplayNames(['ru'], { type: 'language' }); } catch { /* без ICU */ }
  const labels = {
    services: Object.fromEntries(SERVICE_SLUGS.map((s) => [s, ru.services.items[s].name])),
    priceCategories: PRICE_CATEGORIES.map((c) => ({
      id: c.id,
      name: ru.prices.categories[c.id].name,
      items: c.items.map((id) => ({ id, name: ru.prices.categories[c.id].items[id] }))
    })),
    documents: DOCUMENT_LIST.map((d) => ({ id: d.id, route: d.route || null, title: ru.patients.documents[d.id].t, desc: ru.patients.documents[d.id].d })),
    reviewSources: Object.fromEntries(REVIEW_SOURCE_IDS.map((id) => [id, ru.reviews.sources[id]])),
    doctorLangs: Object.fromEntries(DOCTOR_LANG_CODES.map((c) => {
      const name = dn ? dn.of(c) : c;
      return [c, name.charAt(0).toUpperCase() + name.slice(1)];
    })),
    currency: ru.common.currency
  };
  writeFileSync(join(out, 'labels.json'), JSON.stringify(labels, null, 1));
  /* Что из файлов уже опубликовано (git blob sha → адрес на сайте):
     админка показывает превью отсюда, а не через сервер */
  writeFileSync(join(out, 'published.json'), JSON.stringify({ commit, files: published }, null, 1));
  return [`  admin → dist/admin (${readdirSync(out).length} файлов в корне)`];
}

/* ============================================================
   Сборка
   ============================================================ */
mkdirSync(join(root, 'dist'), { recursive: true });
const photos = await collectPhotos();
const docs = collectDocs();
const videos = await collectVideos();
const files = await buildAssets({ photos, docs, videos });
const assetLog = Object.entries(emitted).flatMap(([dir, list]) => syncDir(`assets/${dir}`, list, () => true));
const videoLog = copyVideos(videos.list, OUT_ROOTS);
const posterLog = syncDir(VIDEO_OUT, videos.posters, (n) => /\.poster\.(webp|png|jpe?g|avif)$/i.test(n));
const pageLog = buildPages(files);

/* robots.txt, sitemap.xml и version.json нужны только на хостинге — кладём в dist/ */
const sitemap = buildSitemap();
writeFileSync(join(root, 'dist/sitemap.xml'), sitemap.xml, 'utf8');
writeFileSync(join(root, 'dist/robots.txt'), buildRobots(), 'utf8');
const commit = currentCommit();
writeFileSync(join(root, 'dist/version.json'), JSON.stringify({ commit, builtAt: new Date().toISOString() }) + '\n');
const adminLog = buildAdmin({ ...photos.published, ...docs.published, ...videos.published }, commit);

const sizeOf = (path) => kb(emitted[path.split('/')[1]].find((f) => path.endsWith(f.name)).size);
console.log(`Собрано: ${posix(join(root, 'dist'))}`);
console.log(pageLog);
console.log(`  css: ${sizeOf(files.css)} | js: ${sizeOf(files.js)} + словарь языка ${sizeOf(DICT_FILES[DEFAULT_LANG])}`);
console.log(`  данные: ${CONTENT.doctors.length} врачей, ${CONTENT.reviews.length} отзывов, ${Object.keys(CONTENT.prices).length} цен`);
[...assetLog, ...photos.report, ...photos.log, ...docs.report, ...docs.log, ...videos.report, ...videoLog, ...posterLog, ...adminLog].forEach((l) => console.log(l));
console.log(`  sitemap.xml: ${sitemap.count} адресов`);
console.log(`  version.json: ${commit ? commit.slice(0, 7) : 'коммит неизвестен'}`);
if (OUT_ROOTS.includes('.')) console.log(`  для открытия с диска: ${posix(join(root, 'index.html'))}`);

/* ---------------- Копирование роликов ---------------- */

/** Копируем ролики рядом с каждой копией сайта — иначе они не проиграются.
 *  Ролики, которых больше нет в src/assets/videos, удаляются из копий. */
function copyVideos(list, outRoots) {
  const done = [];
  const pairs = list.flatMap((v) => v.copies);
  const names = pairs.map(([, out]) => out);
  for (const outDir of outRoots.map((r) => join(root, r, VIDEO_OUT))) {
    if (!names.length && !existsSync(outDir)) continue;
    mkdirSync(outDir, { recursive: true });
    let copied = 0, removed = 0;
    for (const [name, outName] of pairs) {
      const from = join(root, VIDEO_DIR, name);
      const to = join(outDir, outName);
      const src = statSync(from);
      /* Не переписываем файл, если он уже такой же — сборка остаётся быстрой */
      if (existsSync(to)) {
        const dst = statSync(to);
        if (dst.size === src.size && dst.mtimeMs >= src.mtimeMs) continue;
      }
      copyFileSync(from, to);
      copied++;
    }
    for (const stale of readdirSync(outDir).filter((f) => VIDEO_EXT.test(f) && !names.includes(f))) {
      unlinkSync(join(outDir, stale));
      removed++;
    }
    const parts = [copied && `${copied} обновлено`, removed && `${removed} удалено`].filter(Boolean);
    done.push(`  videos → ${posix(outDir)} (${parts.length ? parts.join(', ') : 'без изменений'})`);
  }
  return done;
}
