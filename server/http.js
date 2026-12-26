/* ============================================================
   HTTP-помощники для функций api/admin.js и api/booking.js.
   Работают и на Vercel (там req.body уже разобран), и в
   локальном dev-server.mjs (там тело читаем из потока сами).
   ============================================================ */

/** Ошибка с HTTP-кодом и понятным сообщением для админки */
export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function send(res, status, payload, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(payload));
}

export function sendBinary(res, buffer, type, headers = {}) {
  res.statusCode = 200;
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(buffer);
}

/** Параметры строки запроса */
export function query(req) {
  try { return new URL(req.url, 'http://localhost').searchParams; }
  catch { return new URLSearchParams(); }
}

/** Тело запроса как Buffer, не больше max байт */
export async function readRaw(req, max) {
  let body;
  try { body = req.body; } catch { body = undefined; }
  if (Buffer.isBuffer(body)) {
    if (body.length > max) throw new HttpError(413, 'too_large', 'Слишком большой кусок файла');
    return body;
  }
  if (typeof body === 'string') {
    const buf = Buffer.from(body, 'latin1');
    if (buf.length > max) throw new HttpError(413, 'too_large', 'Слишком большой кусок файла');
    return buf;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw new HttpError(413, 'too_large', 'Слишком большой кусок файла');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Тело запроса как JSON-объект */
export async function readJson(req, max) {
  let body;
  try { body = req.body; } catch { throw new HttpError(400, 'bad_json', 'Запрос не похож на JSON'); }
  if (body === undefined || Buffer.isBuffer(body) || typeof body === 'string') {
    const raw = body === undefined ? await readRaw(req, max) : Buffer.isBuffer(body) ? body : Buffer.from(body);
    if (raw.length > max) throw new HttpError(413, 'too_large', 'Слишком большой запрос');
    try { body = raw.length ? JSON.parse(raw.toString('utf8')) : {}; }
    catch { throw new HttpError(400, 'bad_json', 'Запрос не похож на JSON'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_json', 'Ожидался объект JSON');
  return body;
}

/** Запрос пришёл по https (Vercel) или по http (локальная разработка)? */
export const isHttps = (req) => String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https'
  || !!(req.socket && req.socket.encrypted);

/** Адрес клиента для ограничения попыток входа */
export const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  || String(req.headers['x-real-ip'] || '')
  || (req.socket && req.socket.remoteAddress) || 'unknown';

/** Домен, на который пришёл запрос. Прокси может дописать свой через запятую — нужен первый */
export const requestHost = (req) => String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();

/** Запрос с этого же сайта? Без Origin (не браузер или GET) — не мешаем */
export function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === requestHost(req); } catch { return false; }
}
