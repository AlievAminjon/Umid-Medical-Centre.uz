/* ============================================================
   Общее для тестов сайта: открыть страницу из dist/ так, как её
   отдаёт хостинг (respond() из dev-server.mjs), — без JavaScript
   или в jsdom со скриптами — и проверить её разметку.
   ============================================================ */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, ResourceLoader, VirtualConsole } from 'jsdom';
import { respond } from '../dev-server.mjs';

export const root = fileURLToPath(new URL('..', import.meta.url));
export const SITE = 'https://umid-medical-centre.uz';
export const LANGS = ['ru', 'uz', 'en', 'es', 'fr', 'de'];
/** Адреса всех страниц — из sitemap.xml */
export const locs = [...readFileSync(root + 'dist/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

export const errors = [];
export const fail = (msg) => { errors.push(msg); };
export const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

const cache = new Map();
const readCached = (file) => cache.get(file) || cache.set(file, readFileSync(file)).get(file);

/* ---------- Страница без JavaScript ---------- */

/** Что получит браузер по адресу: проходит редиректы и сохраняет часть после «#» */
export function openUrl(url, headers = {}) {
  let at = new URL(url);
  for (let i = 0; i < 5; i++) {
    const res = respond(at.pathname + at.search, headers);
    if (!res.headers.Location) return { url: at.href, status: res.status, file: res.file };
    const next = new URL(res.headers.Location, at);
    if (!next.hash) next.hash = at.hash;
    at = next;
  }
  throw new Error('редиректы по кругу: ' + url);
}

/** Исходный HTML страницы: текст и дерево без запуска скриптов — то, что видит поисковый робот */
export function openRaw(path) {
  const { status, file } = respond(path);
  const html = file ? readFileSync(file, 'utf8') : '';
  return { status, html, window: new JSDOM(html, { url: SITE + path }).window };
}

/* ---------- Страница в браузере ---------- */

/** Файлы страницы берутся из dist/ (или рядом с index.html, если сайт открыт с диска).
 *  Чужие адреса (GTM) и стили не загружаются. */
class SiteFiles extends ResourceLoader {
  fetch(address) {
    const url = new URL(address);
    if (/\.css$/.test(url.pathname)) return null;
    if (url.protocol === 'file:') return Promise.resolve(readCached(root + url.pathname.slice(url.pathname.indexOf('assets/'))));
    if (url.origin !== SITE) return null;
    const { status, file } = respond(url.pathname);
    return status === 200 ? Promise.resolve(readCached(file)) : Promise.reject(new Error(`нет файла ${url.pathname}`));
  }
}

/**
 * Открывает адрес в jsdom со скриптами сайта.
 * media: { '(prefers-reduced-motion: reduce)': true, … } — какие медиазапросы «срабатывают»;
 * before(window) — что сделать до запуска скриптов; headers — заголовки запроса страницы.
 */
export async function boot(url, { media = {}, saveData = false, before, referrer, headers = { 'accept-language': 'en-US,en;q=0.9' } } = {}) {
  const page = /^file:/.test(url) ? { url, file: root + 'index.html' } : openUrl(url, headers);
  const vc = new VirtualConsole();
  /* jsdom не реализует scrollTo/play/load у видео — это ограничение среды, не сайта */
  vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) fail(`jsdomError at ${url}: ${e.message}`); });
  for (const level of ['error', 'warn', 'log', 'info', 'debug']) vc.on(level, (...a) => fail(`console.${level} at ${url}: ${a.join(' ')}`));
  /* Метка на готовой разметке: осталась на месте — значит, скрипт не рисовал первую страницу заново */
  const html = readFileSync(page.file, 'utf8').replace('</body>', "<script>document.getElementById('view').firstElementChild.fromServer = true</script></body>");
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', resources: new SiteFiles(), url: page.url, virtualConsole: vc, pretendToBeVisual: true,
    ...(referrer ? { referrer } : {}),
    beforeParse(window) {
      /* matchMedia в jsdom нет — минимальная замена */
      window.matchMedia = (q) => ({ matches: !!media[q], media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      if (saveData) Object.defineProperty(window.navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } });
      if (before) before(window);
    }
  });
  const { window } = dom;
  await new Promise((r) => (window.document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
  await settled(window);
  return window;
}

/** Ждёт, пока страница нарисована: словарь другого языка сайт сначала догружает */
async function settled(window, pause = 30) {
  const { location, document } = window;
  const lang = (location.pathname + location.hash).match(/\/(ru|uz|en|es|fr|de)(?=\/|$)/)?.[1];
  for (let i = 0; i < 200 && lang && document.documentElement.lang !== lang; i++) await wait(5);
  await wait(pause);
}

/** Переход внутри сайта: так же, как кнопки «назад/вперёд» браузера */
export async function go(window, path, pause) {
  window.history.pushState(null, '', path);
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  await settled(window, pause);
  return window.document;
}

export const click = (window, el) => el && el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));

/* ---------- Проверки разметки ---------- */

/** Текст страницы без содержимого скриптов */
export function visibleText(doc) {
  const walker = doc.createTreeWalker(doc.body, 4 /* NodeFilter.SHOW_TEXT */);
  let out = '';
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!['SCRIPT', 'NOSCRIPT', 'STYLE'].includes(n.parentNode.nodeName)) out += n.nodeValue + ' ';
  }
  return out.replace(/\s+/g, ' ').trim();
}

export const jsonLd = (doc) => [...doc.querySelectorAll('script[data-jsonld]')].map((s) => JSON.parse(s.textContent));

export const stats = [];

/**
 * Правила, общие для готового HTML и для страницы, нарисованной скриптом.
 * expectCanonical — адрес, который должен стоять в canonical; missing — страница «не найдено».
 */
export function checkPage(window, label, { expectCanonical, missing = false, pathMode = true } = {}) {
  const doc = window.document;
  const all = (sel) => [...doc.querySelectorAll(sel)];
  const len = doc.getElementById('view').textContent.trim().length;
  if (len < 300) fail(`EMPTY VIEW at ${label} (${len} chars)`);
  if (all('title').length < 1 || doc.title.length < 10) fail(`NO TITLE at ${label}`);
  const desc = all('meta[name="description"]');
  if (desc.length !== 1 || desc[0].content.length < 40) fail(`DESCRIPTION at ${label}`);

  /* canonical / og:url / hreflang — настоящие пути без «#» и без слеша в конце.
     У несуществующего адреса их нет вовсе */
  const canonical = all('link[rel="canonical"]').map((l) => l.getAttribute('href'));
  const alts = all('link[rel="alternate"]').map((l) => l.getAttribute('href'));
  const ogUrl = doc.querySelector('meta[property="og:url"]')?.content;
  if (missing) {
    if (canonical.length || alts.length || ogUrl || jsonLd(doc).length) fail(`404 С КАНОНИЧЕСКИМ АДРЕСОМ at ${label}`);
    if (doc.querySelector('meta[name="robots"]')?.content !== 'noindex,follow') fail(`404 WITHOUT NOINDEX at ${label}`);
  } else {
    if (canonical.length !== 1 || canonical[0] !== (expectCanonical || canonical[0])) fail(`CANONICAL at ${label}: ${canonical} ≠ ${expectCanonical}`);
    if (ogUrl !== canonical[0]) fail(`OG:URL at ${label}: ${ogUrl} ≠ ${canonical[0]}`);
    if (alts.length !== 7) fail(`HREFLANG COUNT at ${label}: ${alts.length}`);
    for (const u of [...canonical, ...alts]) {
      if (!u.startsWith(SITE + '/') || /[#?]/.test(u) || u.endsWith('/')) fail(`BAD SEO URL at ${label}: ${u}`);
    }
    if (!jsonLd(doc).length) fail(`NO JSON-LD at ${label}`);
    /* Крошки для поиска — те же, что на странице */
    const trail = jsonLd(doc).find((x) => x['@type'] === 'BreadcrumbList');
    const shown = all('.crumbs > a, .crumbs > span').map((n) => n.textContent.trim());
    if (!!trail !== !!shown.length) fail(`BREADCRUMBS at ${label}: разметка есть не везде`);
    if (trail) {
      if (trail.itemListElement.map((it) => it.name).join(' / ') !== shown.join(' / ')) fail(`BREADCRUMBS at ${label}: ${trail.itemListElement.map((it) => it.name)} ≠ ${shown}`);
      trail.itemListElement.forEach((it) => { if (/#|\/$/.test(it.item)) fail(`BAD BREADCRUMB at ${label}: ${it.item}`); });
      if (trail.itemListElement.at(-1).item !== canonical[0]) fail(`BREADCRUMBS at ${label}: последний адрес ${trail.itemListElement.at(-1).item}`);
    }
  }

  /* Заголовки: один h1, дальше уровни без пропусков */
  const heads = all('h1,h2,h3,h4,h5,h6');
  const levels = heads.map((h) => Number(h.tagName[1]));
  if (levels.filter((n) => n === 1).length !== 1) fail(`H1 at ${label}: ${levels.filter((n) => n === 1).length} шт.`);
  heads.forEach((h, i) => {
    if (!h.textContent.trim()) fail(`EMPTY HEADING at ${label}`);
    if (levels[i] > (levels[i - 1] || 0) + 1) fail(`HEADING SKIP at ${label}: h${levels[i - 1] || 0} → h${levels[i]} «${h.textContent.trim().slice(0, 40)}»`);
  });

  const bodyHtml = doc.body.innerHTML.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<noscript[\s\S]*?<\/noscript>/gi, '');
  const bad = bodyHtml.match(/.{0,60}(undefined|\[object Object\]|NaN|Lorem ipsum).{0,60}/);
  if (bad) fail(`BAD TOKEN at ${label}: ${bad[0].replace(/\s+/g, ' ')}`);
  /* Подстановки {phone}/{name} не должны просачиваться в текст */
  if (/\{(phone|name)\}/.test(visibleText(doc))) fail(`TOKEN {phone}/{name} в тексте at ${label}`);

  for (const a of all('a')) {
    const h = a.getAttribute('href');
    if (!h || h === '#' || /undefined|^javascript:/.test(h)) fail(`BAD LINK at ${label}: ${h}`);
    /* Внутренние ссылки: в режиме путей — /ru/..., в хеш-режиме — #/ru/... */
    else if (pathMode && h.startsWith('#/')) fail(`HASH LINK IN PATH MODE at ${label}: ${h}`);
    else if (!pathMode && /^\/(ru|uz|en|es|fr|de)\b/.test(h)) fail(`PATH LINK IN HASH MODE at ${label}: ${h}`);
    else if (/^\/.+\/$/.test(h)) fail(`TRAILING SLASH LINK at ${label}: ${h}`);
    if (!a.textContent.trim() && !a.getAttribute('aria-label')) fail(`LINK WITHOUT TEXT at ${label}: ${h}`);
  }
  for (const img of all('img')) {
    if (!img.getAttribute('src')) fail(`IMG WITHOUT SRC at ${label}`);
    if (!img.getAttribute('alt')) fail(`IMG WITHOUT ALT at ${label}: ${img.getAttribute('src')}`);
  }
  for (const b of all('button')) if (!b.textContent.trim() && !b.getAttribute('aria-label')) fail(`BUTTON WITHOUT LABEL at ${label}`);

  /* id не повторяются, а ссылки на них (подписи полей, вкладки, меню) куда-то ведут */
  const ids = all('[id]').map((n) => n.id);
  if (new Set(ids).size !== ids.length) fail(`DUPLICATE ID at ${label}: ${ids.filter((id, i) => ids.indexOf(id) !== i)}`);
  for (const attr of ['for', 'aria-controls', 'aria-labelledby']) {
    for (const n of all(`[${attr}]`)) if (!ids.includes(n.getAttribute(attr))) fail(`${attr.toUpperCase()} at ${label}: нет элемента ${n.getAttribute(attr)}`);
  }
  stats.push({ label, chars: len, lang: doc.documentElement.lang });
  return doc;
}

/** Итог теста: счётчик, ошибки, код завершения */
export function report(title) {
  const chars = stats.map((s) => s.chars);
  if (chars.length) console.log(`${title}: страниц ${chars.length}, текста на странице в среднем ${Math.round(chars.reduce((a, n) => a + n, 0) / chars.length)} символов, минимум ${Math.min(...chars)}`);
  if (errors.length) {
    console.log(`\n❌ ${title} — ошибок: ${errors.length}`);
    [...new Set(errors)].slice(0, 40).forEach((e) => console.log(' -', e));
    process.exitCode = 1;
  } else console.log(`✅ ${title}: все проверки пройдены`);
}
