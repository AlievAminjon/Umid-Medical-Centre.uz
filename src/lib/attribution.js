/* ============================================================
   Источник заявки: UTM-метки и идентификаторы кликов рекламы
   (ТЗ маркетологов «Передавать источник рекламы вместе с заявкой»).

   1. При входе на сайт по ссылке с метками (хотя бы одна из
      ATTR_PARAMS) сохраняем их в localStorage вместе со страницей
      входа, document.referrer и временем входа. Новый заход с метками
      перезаписывает старые, через 30 дней запись удаляется.
   2. При отправке формы метки уходят в заявку (поле attribution)
      вместе с ClientID Яндекс Метрики. Пустые значения — пустые
      строки. Ожидание Метрики ограничено и отправку не держит.
   3. Если за 30 дней входа с метками не было, в заявку идут страница
      входа и referrer текущего визита (вкладки): так видно поиск,
      соцсети или прямой заход.

   Персональных данных здесь нет. В dataLayer ничего не уходит.
   Как источник показывается в Telegram и amoCRM — api/booking.js.
   ============================================================ */

export const ATTR_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'yclid'];
/* Счётчик Яндекс Метрики: его ставят маркетологи через GTM */
export const YM_COUNTER = 115249679;
export const ATTR_KEY = 'umid.attribution';
export const VISIT_KEY = 'umid.visit';
export const ATTR_TTL = 30 * 24 * 60 * 60 * 1000;
const ATTR_MAX_VALUE = 200;
const ATTR_MAX_URL = 500;
const ATTR_YM_WAIT = 400;

/* ---------- Хранилище браузера ----------
   В приватном режиме или при запрете cookie обращение к хранилищу
   бросает исключение: тогда просто работаем без него. */
function attrStorage(name) {
  try {
    const s = window[name];
    s.getItem(ATTR_KEY);
    return s;
  } catch {
    return null;
  }
}
function attrRead(s, key) {
  if (!s) return null;
  try {
    const v = JSON.parse(s.getItem(key) || 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}
function attrWrite(s, key, v) {
  if (!s) return;
  try { s.setItem(key, JSON.stringify(v)); } catch { /* хранилище переполнено или запрещено */ }
}
function attrDrop(s, key) {
  if (!s) return;
  try { s.removeItem(key); } catch { /* хранилище запрещено */ }
}
/* Хранилище запрещено — метки и вход визита живут в памяти до закрытия вкладки:
   сайт одностраничный, поэтому переходы по страницам их не теряют */
const attrMemo = { rec: null, visit: null };

/* ---------- Значения ---------- */
/** Строка без управляющих символов, не длиннее max */
const attrText = (v, max = ATTR_MAX_VALUE) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max) : '');
const attrIsIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s);

/** Адрес http(s) не длиннее ATTR_MAX_URL. external — переход с этого же сайта не считается referrer. */
function attrUrl(v, { external = false } = {}) {
  let u;
  try { u = new URL(attrText(v, 4000)); } catch { return ''; }
  if (!/^https?:$/.test(u.protocol)) return '';
  if (external && u.host === window.location.host) return '';
  return u.href.slice(0, ATTR_MAX_URL);
}

export function emptyAttribution() {
  const out = {};
  for (const k of ATTR_PARAMS) out[k] = '';
  return Object.assign(out, { landing_page: '', referrer: '', landed_at: '' });
}

/** Сохранённые метки, если им не больше 30 дней; просроченные удаляются */
function attrStored(ls, now) {
  const rec = attrRead(ls, ATTR_KEY);
  if (!rec) return null;
  const ts = Number(rec.ts);
  if (!Number.isFinite(ts) || ts > now + 60 * 1000 || now - ts > ATTR_TTL) {
    attrDrop(ls, ATTR_KEY);
    return null;
  }
  return rec;
}

/**
 * При загрузке сайта: сохраняет метки из адреса страницы, убирает
 * просроченные и запоминает вход текущего визита.
 * @returns {boolean} в адресе были метки
 */
export function captureAttribution({ href = window.location.href, search = window.location.search, referrer = document.referrer, now = Date.now() } = {}) {
  const ls = attrStorage('localStorage');
  const ss = attrStorage('sessionStorage');
  let q;
  try { q = new URLSearchParams(search || ''); } catch { q = new URLSearchParams(''); }
  const marks = {};
  let found = false;
  for (const k of ATTR_PARAMS) {
    marks[k] = attrText(q.get(k) || '');
    if (marks[k]) found = true;
  }
  const entry = { landing_page: attrUrl(href), referrer: attrUrl(referrer, { external: true }), landed_at: new Date(now).toISOString() };
  if (found) {
    attrMemo.rec = { v: 1, ts: now, ...entry, ...marks };
    attrWrite(ls, ATTR_KEY, attrMemo.rec);
  } else attrStored(ls, now);
  if (!attrMemo.visit) attrMemo.visit = entry;
  if (ss && !attrRead(ss, VISIT_KEY)) attrWrite(ss, VISIT_KEY, entry);
  return found;
}

/** Метки для заявки: сохранённые за 30 дней или вход текущего визита */
export function storedAttribution(now = Date.now()) {
  const ls = attrStorage('localStorage');
  const rec = ls ? attrStored(ls, now) : attrMemo.rec;
  const src = rec || attrRead(attrStorage('sessionStorage'), VISIT_KEY) || attrMemo.visit || {};
  const out = emptyAttribution();
  if (rec) for (const k of ATTR_PARAMS) out[k] = attrText(rec[k]);
  out.landing_page = attrUrl(src.landing_page);
  out.referrer = attrUrl(src.referrer, { external: true });
  out.landed_at = attrIsIso(src.landed_at) ? src.landed_at : '';
  return out;
}

function ymCookieId() {
  try {
    const m = /(?:^|;\s*)_ym_uid=(\d{5,32})(?:;|$)/.exec(document.cookie || '');
    return m ? m[1] : '';
  } catch {
    return '';
  }
}

/**
 * ClientID Яндекс Метрики. Если счётчик ещё не загрузился или заблокирован,
 * берём его из cookie _ym_uid (там тот же ClientID), иначе пусто.
 * Ждём не дольше wait мс.
 */
export function ymClientId(wait = ATTR_YM_WAIT) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (id) => {
      if (done) return;
      done = true;
      const s = id == null ? '' : String(id);
      resolve(/^\d{5,32}$/.test(s) ? s : ymCookieId());
    };
    if (typeof window.ym !== 'function') { finish(''); return; }
    setTimeout(() => finish(''), wait);
    try { window.ym(YM_COUNTER, 'getClientID', finish); } catch { finish(''); }
  });
}

/** Всё про источник для заявки. Не бросает исключений и держит отправку не дольше ATTR_YM_WAIT. */
export async function bookingAttribution() {
  let a;
  try { a = storedAttribution(); } catch { a = emptyAttribution(); }
  a.ym_client_id = await ymClientId().catch(() => '');
  return a;
}
