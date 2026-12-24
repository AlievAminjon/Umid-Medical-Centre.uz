/* ============================================================
   Все страницы без JavaScript — такими их получает поисковый робот.
   ------------------------------------------------------------
   Каждый адрес из sitemap.xml открываем по правилам хостинга и
   проверяем исходный HTML: текст, заголовки, ссылки, картинки,
   canonical, hreflang, Schema.org, чистоту кода. Потом рисуем ту же
   страницу скриптом сайта: содержимое должно совпасть.
   Новая страница, услуга или врач попадают в проверку сами.

   Запуск: npm run qa:pages (после npm run build)
   ============================================================ */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { respond } from '../dev-server.mjs';
import { root, SITE, LANGS, locs, errors, stats, fail, openRaw, boot, go, visibleText, checkPage, report } from './site.mjs';

const GTM_ID = 'GTM-KHMXBZ78';
const list = (doc, sel) => [...doc.querySelectorAll(sel)];
/** Внутренние ссылки страницы — по ним робот идёт дальше */
const inner = (doc) => [...new Set(list(doc, 'a[href^="/"]').map((a) => a.getAttribute('href')))];

/* ---------- Исходный HTML одной страницы ---------- */
function checkHtml(path, { status, html, window }, { missing = false } = {}) {
  const doc = window.document;
  const lang = missing ? 'ru' : path.split('/')[1];
  if (status !== (missing ? 404 : 200)) fail(`HTTP ${status} at ${path}`);
  checkPage(window, path, missing ? { missing } : { expectCanonical: SITE + path });
  if (doc.documentElement.lang !== lang) fail(`HTML LANG at ${path}: ${doc.documentElement.lang}`);

  /* Теги для поиска — в исходном <head>, по одному */
  for (const sel of missing ? ['title'] : ['title', 'link[rel="canonical"]', 'meta[name="robots"]']) {
    if (list(doc, sel).length !== 1 || !doc.head.querySelector(sel)) fail(`${sel} at ${path}: должен быть один и в <head>`);
  }
  if (!missing && doc.querySelector('meta[name="robots"]')?.content !== 'index,follow') fail(`ROBOTS at ${path}`);

  /* Меню, подвал, языки и крошки — обычные ссылки */
  for (const page of ['about', 'services', 'prices', 'doctors', 'reviews', 'patients', 'contacts']) {
    if (!doc.querySelector(`.nav a[href="/${lang}/${page}"]`) || !doc.querySelector(`.mmenu a[href="/${lang}/${page}"]`)) fail(`MENU at ${path}: нет ссылки на ${page}`);
  }
  for (const l of LANGS) {
    const to = missing ? `/${l}` : path.replace(/^\/\w+/, `/${l}`);
    if (!doc.querySelector(`.lang__menu a[hreflang="${l}"][href="${to}"]`)) fail(`LANG LINK at ${path}: нет ссылки на ${to}`);
  }
  if (!['header', 'nav', 'main', 'footer'].every((tag) => doc.querySelector(tag))) fail(`SEMANTICS at ${path}: нет header, nav, main или footer`);

  /* Чистый код: без комментариев, стилей и обработчиков внутри разметки */
  if (html.includes('<!--')) fail(`HTML COMMENT at ${path}: ${html.match(/<!--[\s\S]{0,80}/)[0]}`);
  if (doc.querySelector('style')) fail(`INLINE <style> at ${path}`);
  for (const el of list(doc, '*')) {
    for (const { name, value } of el.attributes) {
      if (/^on/.test(name)) fail(`INLINE HANDLER at ${path}: ${name}`);
      /* Единственный стиль в разметке — главная точка фотографии, её задают в админке */
      if (name === 'style' && !(el.tagName === 'IMG' && /^object-position:[\d.%\s]+$/.test(value))) fail(`INLINE STYLE at ${path}: ${value}`);
    }
  }

  /* Скрипты: внутри страницы — только код GTM и Schema.org, остальное файлами с defer */
  const scripts = list(doc, 'script');
  const files = scripts.filter((s) => s.src).map((s) => s.getAttribute('src'));
  const inline = scripts.filter((s) => !s.src && s.type !== 'application/ld+json');
  if (files.length !== 2 || !files[0].startsWith(`/assets/js/${lang}.`) || !files[1].startsWith('/assets/js/main.')) fail(`SCRIPTS at ${path}: ${files}`);
  if (scripts.some((s) => s.src && !s.defer)) fail(`SCRIPT WITHOUT DEFER at ${path}`);
  if (inline.length !== 1 || !inline[0].textContent.includes(`'${GTM_ID}'`)) fail(`INLINE SCRIPT at ${path}: ${inline.length} шт.`);
  /* GTM — официальный код, выше <title> */
  if (!inline[0]?.textContent.includes("'https://www.googletagmanager.com/gtm.js?id='+i+dl") || html.indexOf(`'${GTM_ID}');`) > html.indexOf('<title>')) fail(`GTM at ${path}: код контейнера не в начале <head>`);
  if (list(doc, 'link[rel="stylesheet"]').length !== 2 || list(doc, 'noscript link[rel="stylesheet"]').length !== 1) fail(`STYLESHEETS at ${path}`);

  /* Все файлы страницы есть на месте */
  const srcset = list(doc, '[srcset]').flatMap((n) => n.getAttribute('srcset').split(',').map((s) => s.trim().split(/\s+/)[0]));
  const urls = [...list(doc, '[src]').map((n) => n.getAttribute('src')), ...srcset, ...list(doc, '[poster]').map((n) => n.getAttribute('poster')), ...list(doc, 'link[href^="/"], a[href^="/assets/"]').map((n) => n.getAttribute('href'))];
  for (const u of new Set(urls)) if (!u.startsWith('/assets/') || respond(u).status !== 200) fail(`FILE NOT FOUND at ${path}: ${u}`);

  /* Внутренние ссылки ведут на настоящие страницы, без редиректов */
  for (const h of inner(doc)) if (!h.startsWith('/assets/') && !locs.includes(SITE + h)) fail(`BROKEN LINK at ${path}: ${h}`);
}

/** Всё, что страница показывает: сравниваем готовый HTML с тем, что рисует скрипт */
const words = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const shown = (doc) => ({
  'теги <head>': list(doc, 'title, head meta, link[rel="canonical"], link[rel="alternate"], script[data-jsonld]').map((n) => n.outerHTML).sort(),
  текст: visibleText(doc).split(/(?<=[.!?]) /),
  заголовки: list(doc, 'h1,h2,h3,h4,h5,h6').map((h) => `${h.tagName} ${words(h)}`),
  ссылки: list(doc, 'a').map((a) => `${a.getAttribute('href')} ${words(a)}`),
  картинки: list(doc, 'img').map((i) => `${i.getAttribute('src')} ${i.alt}`)
});
function compare(path, html, live) {
  const a = shown(html), b = shown(live);
  for (const key of Object.keys(a)) {
    const i = a[key].findIndex((v, n) => v !== b[key][n]);
    if (i >= 0 || a[key].length !== b[key].length) fail(`HTML ≠ ЭКРАН at ${path}, ${key}: «${String(a[key][i]).slice(0, 90)}» / «${String(b[key][i]).slice(0, 90)}»`);
  }
}

/* ---------- Один язык: все его страницы ---------- */
async function checkLanguage(lang) {
  const links = {};
  const seo = [];
  /* Первая страница визита: скрипт оживляет готовый HTML, не рисуя его заново */
  const live = await boot(`${SITE}/${lang}`);
  if (!live.document.querySelector('#view > *').fromServer) fail(`ПЕРВАЯ СТРАНИЦА /${lang} нарисована заново`);
  for (const path of locs.map((l) => l.slice(SITE.length)).filter((p) => p.split('/')[1] === lang)) {
    const raw = openRaw(path);
    const doc = raw.window.document;
    checkHtml(path, raw);
    compare(path, doc, live.location.pathname === path ? live.document : await go(live, path, 0));
    links[path] = inner(doc);
    seo.push({ path, title: doc.title, description: doc.querySelector('meta[name="description"]')?.content });
    raw.window.close();
  }
  live.close();
  return { links, seo };
}

/* ---------- Весь сайт ---------- */
if (isMainThread) {
  const content = JSON.parse(readFileSync(root + 'content/site.json', 'utf8'));
  const text = (path) => readFileSync(root + 'dist/' + path, 'utf8');
  const walk = (dir) => readdirSync(root + 'dist/' + dir).flatMap((n) => (statSync(root + 'dist/' + dir + n).isDirectory() ? walk(dir + n + '/') : [dir + n]));

  /* Страниц в sitemap: 10 разделов + 8 услуг + видимые врачи — на каждом языке */
  const perLang = 10 + 8 + content.doctors.filter((d) => d.visible !== false).length;
  const sitemap = text('sitemap.xml');
  if (locs.length !== perLang * LANGS.length || new Set(locs).size !== locs.length) fail(`SITEMAP: адресов ${locs.length}, ожидалось ${perLang * LANGS.length} без повторов`);
  if ((sitemap.match(/<xhtml:link /g) || []).length !== locs.length * 7) fail('SITEMAP: у каждого адреса должно быть 7 hreflang');
  for (const l of locs) if (!l.startsWith(SITE + '/') || /\/$|[#?]/.test(l)) fail(`SITEMAP: плохой адрес ${l}`);
  for (const line of ['Disallow: /admin', 'Disallow: /api/', `Sitemap: ${SITE}/sitemap.xml`]) if (!text('robots.txt').split('\n').includes(line)) fail(`ROBOTS: нет строки «${line}»`);

  /* Языки независимы — проверяем их одновременно */
  const queue = [...LANGS];
  const links = {};
  const seo = [];
  const next = () => queue.length && new Promise((done, broken) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { lang: queue.shift() } });
    worker.on('message', (r) => { errors.push(...r.errors); stats.push(...r.stats); Object.assign(links, r.links); seo.push(...r.seo); });
    worker.on('error', broken);
    worker.on('exit', done);
  }).then(next);
  await Promise.all(Array.from({ length: Math.min(LANGS.length, availableParallelism()) }, next));

  /* Обход по обычным ссылкам с главной доходит до каждой страницы */
  const reached = new Set(['/ru']);
  for (const path of reached) (links[path] || []).forEach((h) => { if (links[h]) reached.add(h); });
  const lost = locs.map((l) => l.slice(SITE.length)).filter((p) => !reached.has(p));
  if (lost.length) fail(`НЕТ ССЫЛОК на ${lost.length} страниц: ${lost.slice(0, 5)}`);

  /* Заголовок и описание у каждой страницы свои (кроме врачей-заготовок без имени) */
  const drafts = content.doctors.filter((d) => d.placeholder).map((d) => `/doctors/${d.slug}`);
  for (const key of ['title', 'description']) {
    const seen = new Map();
    for (const p of seo.filter((x) => !drafts.some((d) => x.path.endsWith(d)))) {
      const id = p.path.split('/')[1] + ' ' + p[key];
      if (seen.has(id)) fail(`ОДИНАКОВЫЙ ${key} у ${seen.get(id)} и ${p.path}: ${p[key]}`);
      seen.set(id, p.path);
    }
  }

  /* Несуществующие адреса: ответ 404, страница со ссылками, закрыта от индексации */
  for (const path of ['/ru/nonexistent', '/ru/services/unknown-service', '/ru/about/extra', '/en/doctors/doctor-1/x', '/xx', '/services', '/assets/js/none.js']) {
    if (respond(path).status !== 404) fail(`HTTP ${respond(path).status} вместо 404 at ${path}`);
  }
  checkHtml('/ru/nonexistent', openRaw('/ru/nonexistent'), { missing: true });

  /* Редиректы: корень открывает язык посетителя, у страницы один адрес */
  for (const [path, headers, status, to] of [
    ['/', {}, 307, '/ru'],
    ['/', { 'accept-language': 'uz-UZ,uz;q=0.9,ru;q=0.8' }, 307, '/uz'],
    ['/', { 'accept-language': 'ja,it;q=0.9,de-AT;q=0.8' }, 307, '/de'],
    ['/', { 'accept-language': 'ja-JP' }, 307, '/ru'],
    ['/', { cookie: 'a=1; umid_lang=fr', 'accept-language': 'en' }, 307, '/fr'],
    ['/', { cookie: 'umid_lang=xx', 'accept-language': 'en' }, 307, '/en'],
    ['/?utm_source=test&gclid=1', {}, 307, '/ru?utm_source=test&gclid=1'],
    ['/index.html', {}, 308, '/'],
    ['/ru/', {}, 308, '/ru'],
    ['/ru/prices/', {}, 308, '/ru/prices'],
    ['/ru/prices/?utm_source=test', {}, 308, '/ru/prices?utm_source=test'],
    ['/uz/services/therapy/index.html', {}, 308, '/uz/services/therapy']
  ]) {
    const r = respond(path, headers);
    if (r.status !== status || r.headers.Location !== to) fail(`РЕДИРЕКТ ${path} ${JSON.stringify(headers)}: ${r.status} ${r.headers.Location}, ожидалось ${status} ${to}`);
  }

  /* Файлы сайта: сжаты, без комментариев, отладки и упоминаний генераторов кода */
  const files = walk('').filter((f) => /\.(html|js|css|txt|xml|json)$/.test(f));
  const TOOLS = /chatgpt|openai|anthropic|\bclaude\b|copilot|\bgemini\b|lovable|bolt\.new|v0\.dev|generated (by|with)|ai[- ]generated|нейросет|искусственн\S+ интеллект|промпт/i;
  for (const f of files) {
    const found = text(f).match(TOOLS);
    if (found) fail(`СЛЕД ГЕНЕРАТОРА в ${f}: ${found[0]}`);
  }
  for (const f of files.filter((n) => /^assets\/(js|css)\//.test(n))) {
    const code = text(f);
    if (/\/\*[^/]*\*\/|\bconsole\.|\bdebugger\b|sourceMappingURL/.test(code)) fail(`КОММЕНТАРИЙ ИЛИ ОТЛАДКА в ${f}`);
    if (/^\s*(const|let|return|if|function|@media|\.[\w-]+\s*\{)\s/m.test(code)) fail(`НЕ СЖАТ ${f}`);
    if (!/\.[0-9a-f]{8}\.(js|css)$/.test(f)) fail(`НЕТ ХЕША в имени ${f}`);
  }
  /* Стили без применения: класс должен встречаться в разметке страниц или в скрипте */
  const asset = (re) => text(files.find((f) => re.test(f)));
  const used = new Set(asset(/^assets\/js\/main\./).match(/-?[A-Za-z_][\w-]*/g));
  for (const f of files.filter((n) => /\.html$/.test(n) && !n.startsWith('admin/'))) {
    for (const m of text(f).matchAll(/ class="([^"]*)"/g)) m[1].split(/\s+/).forEach((c) => used.add(c));
  }
  const rules = asset(/^assets\/css\/main\./).replace(/url\([^)]*\)/g, '');
  const idle = [...new Set([...rules.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]))].filter((c) => !used.has(c));
  if (idle.length) fail(`СТИЛИ БЕЗ ПРИМЕНЕНИЯ: ${idle}`);
  /* Поиск и фильтр прайса, вкладки «Пациентам» прячут блоки атрибутом hidden */
  if (!rules.includes('[hidden]{display:none!important}')) fail('СТИЛИ: блоки с hidden остаются на экране');

  report('Страницы без JavaScript');
} else {
  const { links, seo } = await checkLanguage(workerData.lang);
  parentPort.postMessage({ errors, stats, links, seo });
}
