/* ============================================================
   Локальный просмотр dist/ так, как его раздаёт Vercel:
   redirects, rewrites, trailingSlash и headers берутся из vercel.json,
   несуществующий адрес отвечает 404.html, /api/<имя> выполняет
   api/<имя>.js. Без зависимостей. Правила адресов — respond(): по ним
   же проверяет сайт qa.mjs.

     npm run dev                       → http://localhost:3000
     PORT=8080 npm run dev
     TELEGRAM_BOT_TOKEN=… TELEGRAM_CHAT_ID=… npm run dev   — с отправкой заявок
     AMOCRM_DOMAIN=… AMOCRM_TOKEN=… npm run dev           — заявки в amoCRM

   Без переменных Telegram форма записи показывает демо-сценарий
   (функция отвечает 503) — как на Vercel до настройки.
   ============================================================ */
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { amocrmConfigured } from './server/amocrm.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const publicDir = join(root, config.outputDirectory || 'dist');
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

/** Шаблон пути Vercel (/:path*, /assets/(css|js)/(.*)) → RegExp, параметры — именованными группами.
 *  Хватает для правил этого проекта. */
function toRegExp(source) {
  let re = '';
  for (let i = 0; i < source.length;) {
    const rest = source.slice(i);
    const param = rest.match(/^\/:(\w+)(\([^)]*\))?([*+?])?/);
    if (param) {
      const [all, name, group, mod] = param;
      const part = group ? group.slice(1, -1) : '[^/]+';
      const many = mod === '*' || mod === '+' ? `(?:/(?:${part}))*` : '';
      const value = `/(?<${name}>(?:${part})${many})`;
      re += mod === '*' || mod === '?' ? `(?:${value})?` : value;
      i += all.length;
    } else if (rest.startsWith('(')) {
      const close = rest.indexOf(')');
      re += rest.slice(0, close + 1);
      i += close + 1;
    } else {
      re += source[i].replace(/[.+?^${}|[\]\\]/g, '\\$&');
      i += 1;
    }
  }
  return new RegExp(`^${re}$`);
}

const rules = (list) => (list || []).map((r) => ({ ...r, re: toRegExp(r.source) }));
const redirects = rules(config.redirects);
const rewrites = rules(config.rewrites);
const headerRules = rules(config.headers);

const cookieOf = (headers, name) => (String(headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '=')) || '').slice(name.length + 1);

/** Подходит ли правило: возвращает значения для :параметров адреса назначения или null */
function matchRule(rule, pathname, headers) {
  const path = rule.re.exec(pathname);
  if (!path) return null;
  const params = { ...path.groups };
  for (const cond of rule.has || []) {
    const value = cond.type === 'cookie' ? cookieOf(headers, cond.key) : headers[cond.key.toLowerCase()];
    const found = value && new RegExp(`^${cond.value}$`).exec(value);
    if (!found) return null;
    Object.assign(params, found.groups);
  }
  return params;
}
const fill = (to, params) => to.replace(/:(\w+)\*?/g, (_, name) => params[name] || '');

/** Файл внутри dist/ (без выхода за его пределы) или null */
function fileFor(pathname) {
  const p = normalize(join(publicDir, decodeURIComponent(pathname)));
  if (!p.startsWith(publicDir + sep) && p !== publicDir) return null;
  if (existsSync(p) && statSync(p).isFile()) return p;
  if (existsSync(join(p, 'index.html'))) return join(p, 'index.html');
  return null;
}

/**
 * Ответ хостинга на запрос страницы или файла: { status, headers, file }.
 * Порядок как у Vercel: слеш в конце → redirects → файл → rewrites → 404.html.
 */
export function respond(target, requestHeaders = {}) {
  const { pathname, search } = new URL(target, 'http://localhost');
  const redirect = (status, to) => ({ status, headers: { Location: to + search }, file: null });

  if (config.trailingSlash === false && pathname.length > 1 && pathname.endsWith('/')) {
    return redirect(308, pathname.replace(/\/+$/, ''));
  }
  for (const rule of redirects) {
    const params = matchRule(rule, pathname, requestHeaders);
    if (params) return redirect(rule.permanent ? 308 : 307, fill(rule.destination, params));
  }
  const headers = {};
  headerRules.filter((r) => r.re.test(pathname)).forEach((r) => r.headers.forEach((h) => { headers[h.key] = h.value; }));

  let file = fileFor(pathname);
  for (const rule of file ? [] : rewrites) {
    const params = matchRule(rule, pathname, requestHeaders);
    if (params) { file = fileFor(fill(rule.destination, params)); break; }
  }
  return file ? { status: 200, headers, file } : { status: 404, headers, file: fileFor('/404.html') };
}

function sendFile(req, res, file) {
  const { size } = statSync(file);
  res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  /* Range нужен браузеру, чтобы проигрывать и перематывать видео */
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (res.statusCode === 200 && m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start); end = Math.min(end, size - 1);
    if (start > end) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${size}`); return res.end(); }
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', end - start + 1);
    if (req.method === 'HEAD') return res.end();
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.setHeader('Content-Length', size);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

async function runFunction(req, res, name) {
  const file = join(root, 'api', name + '.js');
  if (!/^[\w-]+$/.test(name) || !existsSync(file)) { res.statusCode = 404; return res.end('Not Found'); }
  const mod = await import(pathToFileURL(file).href);
  await mod.default(req, res);
}

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (/^\/api\/[^/]+$/.test(pathname)) {
      Object.entries(respond(req.url, req.headers).headers).forEach(([key, value]) => res.setHeader(key, value));
      return await runFunction(req, res, pathname.slice(5));
    }
    const { status, headers, file } = respond(req.url, req.headers);
    Object.entries(headers).forEach(([key, value]) => res.setHeader(key, value));
    res.statusCode = status;
    if (!file) return res.end();
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.statusCode = 405;
      return res.end('Method Not Allowed');
    }
    sendFile(req, res, file);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) { res.statusCode = 500; res.end('Internal Server Error'); }
  }
});

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) server.listen(PORT, () => {
  console.log(`dist/ с правилами vercel.json: http://localhost:${PORT}`);
  console.log(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
    ? 'Заявки с формы уходят в Telegram.'
    : 'TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID не заданы — заявки в Telegram не уходят.');
  console.log(amocrmConfigured()
    ? 'Заявки с формы создают сделки в amoCRM.'
    : 'AMOCRM_DOMAIN/AMOCRM_TOKEN не заданы — заявки в amoCRM не уходят.');
});
