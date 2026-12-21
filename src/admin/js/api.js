/* ============================================================
   Запросы к серверной части админки (/api/admin).
   ============================================================ */

export class ApiError extends Error {
  constructor(status, data) {
    super((data && data.message) || `Ошибка ${status}`);
    this.status = status;
    this.code = data && data.error;
    this.data = data || {};
  }
}

const BASE = '/api/admin';

async function request(op, { method = 'GET', params = {}, json, body, headers = {}, timeout = 60000 } = {}) {
  const qs = new URLSearchParams({ op, ...params });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${BASE}?${qs}`, {
      method,
      credentials: 'same-origin',
      headers: { 'X-Admin-Request': '1', ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : body,
      signal: ctrl.signal
    });
  } catch (e) {
    throw new ApiError(0, { error: 'network', message: e.name === 'AbortError' ? 'Сервер не ответил вовремя. Проверьте интернет и попробуйте ещё раз.' : 'Нет связи с сервером. Проверьте интернет.' });
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try { data = await res.json(); } catch { /* не JSON */ }
  if (!res.ok || !data || data.ok === false) {
    /* Сессия закончилась посреди работы — админка покажет вход, черновик сохранён */
    if (res.status === 401 && op !== 'login' && op !== 'status') window.dispatchEvent(new CustomEvent('umid:unauthorized'));
    if (res.status === 404 && !data) throw new ApiError(404, { error: 'no_api', message: 'Серверная часть админки не найдена. Админка работает только на сайте, опубликованном на Vercel (или через npm run dev).' });
    throw new ApiError(res.status, data || { message: `Ошибка сервера (${res.status})` });
  }
  return data;
}

export const api = {
  status: () => request('status'),
  login: (password) => request('login', { method: 'POST', json: { password } }),
  logout: () => request('logout', { method: 'POST', json: {} }),
  state: () => request('state'),
  publish: (payload) => request('publish', { method: 'POST', json: payload, timeout: 90000 }),
  deploy: (sha) => request('deploy', { params: { sha } }),
  history: () => request('history'),
  restore: (sha) => request('restore', { method: 'POST', json: { sha }, timeout: 90000 }),
  telegram: () => request('telegram', { method: 'POST', json: {} }),
  amocrm: () => request('amocrm', { method: 'POST', json: {} }),
  /** Кусок файла → { sha, size } */
  upload: (blob, kind, index) => request('upload', {
    method: 'POST',
    params: { kind, index: String(index) },
    body: blob,
    headers: { 'Content-Type': 'application/octet-stream' },
    timeout: 120000
  })
};

/** Адрес файла из репозитория для превью (через сервер) */
export const fileUrl = (path, sha) => `${BASE}?${new URLSearchParams({ op: 'file', path, sha })}`;

/** Статичные файлы админки, которые кладёт сборка */
export async function loadJson(url) {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
