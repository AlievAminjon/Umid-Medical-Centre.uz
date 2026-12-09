/* ============================================================
   Вход в админку.
   ------------------------------------------------------------
   Пароль — переменная окружения ADMIN_PASSWORD на Vercel (не
   короче 8 символов). После входа браузер получает подписанную
   cookie на 14 дней: HttpOnly, SameSite=Strict, только для
   /api/admin. Подпись зависит от пароля — сменили пароль, и все
   прежние входы перестают действовать.
   Необязательная ADMIN_SESSION_SECRET позволяет «разлогинить»
   всех, не меняя пароль.
   ============================================================ */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE_NAME = 'umid_admin';
export const SESSION_TTL = 14 * 24 * 60 * 60;          /* секунд */
const MIN_PASSWORD = 8;

export const passwordConfigured = () => String(process.env.ADMIN_PASSWORD || '').length >= MIN_PASSWORD;

function sessionKey() {
  return createHash('sha256')
    .update(`umid-admin-session:v1\0${process.env.ADMIN_PASSWORD || ''}\0${process.env.ADMIN_SESSION_SECRET || ''}`)
    .digest();
}

const sign = (payload) => createHmac('sha256', sessionKey()).update(payload).digest('base64url');

/** Новая сессия: строка для cookie */
export function issueSession(now = Date.now()) {
  const exp = Math.floor(now / 1000) + SESSION_TTL;
  const payload = `v1.${exp}`;
  return `${payload}.${sign(payload)}`;
}

/** Подпись верна и срок не вышел? */
export function verifySession(value, now = Date.now()) {
  if (!passwordConfigured() || typeof value !== 'string') return false;
  const m = /^v1\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!m || Number(m[1]) * 1000 < now) return false;
  const expected = Buffer.from(sign(`v1.${m[1]}`), 'base64url');
  const got = Buffer.from(m[2], 'base64url');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** Сравнение пароля за постоянное время */
export function checkPassword(input) {
  if (!passwordConfigured()) return false;
  const a = createHash('sha256').update(String(input == null ? '' : input)).digest();
  const b = createHash('sha256').update(String(process.env.ADMIN_PASSWORD)).digest();
  return timingSafeEqual(a, b);
}

export function readCookie(req, name = COOKIE_NAME) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

export const isAuthed = (req) => verifySession(readCookie(req));

export function sessionCookie(value, secure) {
  return `${COOKIE_NAME}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL}${secure ? '; Secure' : ''}`;
}

export function clearCookie(secure) {
  return `${COOKIE_NAME}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

/* ---------------- Защита от подбора пароля ----------------
   Не больше 5 неудачных попыток подряд с одного адреса, потом пауза
   на 10 минут. Счётчик живёт в памяти функции — это не абсолютная
   защита, но вместе с задержкой ответа делает перебор бессмысленным.
   Главное — длинный пароль (12+ символов). */
const attempts = new Map();
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000;

export function loginBlockedFor(ip, now = Date.now()) {
  const a = attempts.get(ip);
  if (!a || a.until <= now) return 0;
  return Math.ceil((a.until - now) / 1000);
}

export function noteLoginFailure(ip, now = Date.now()) {
  const a = attempts.get(ip) || { fails: 0, until: 0 };
  a.fails += 1;
  if (a.fails >= MAX_FAILS) { a.until = now + LOCK_MS; a.fails = 0; }
  attempts.set(ip, a);
  if (attempts.size > 5000) attempts.clear();
}

export const noteLoginSuccess = (ip) => attempts.delete(ip);
