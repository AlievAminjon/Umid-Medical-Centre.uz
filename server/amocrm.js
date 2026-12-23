/* ============================================================
   Заявки с сайта → amoCRM (REST API v4).
   Без зависимостей: только fetch.

   Переменные окружения (Vercel → Project → Settings →
   Environment Variables):
     AMOCRM_DOMAIN        адрес аккаунта: umid.amocrm.ru (можно
                          просто umid или ссылку из браузера)
     AMOCRM_TOKEN         долгосрочный токен частной интеграции
                          (amoCRM → amoМаркет → ⋯ → «Создать интеграцию»
                          → «Ключи и доступы» → «Долгосрочный токен»)
     AMOCRM_PIPELINE_ID   необязательно: id воронки
     AMOCRM_STATUS_ID     необязательно: id этапа в этой воронке
   Без воронки и этапа сделка попадает на первый этап основной
   воронки. AMOCRM_API_URL — только для тестов (подменный сервер).

   Метки рекламы (ТЗ «UTM в заявках») пишутся в системные поля сделки
   amoCRM: UTM_SOURCE … UTM_TERM, GCLID, YCLID и _YM_UID (ClientID
   Метрики). Системного поля для страницы входа нет: сайт ищет поле
   сделки с названием «Страница входа» (тип «Ссылка» или «Текст»).
   Всё это продублировано в примечании к сделке.

   Токен и данные пациента не пишутся в логи: в ошибках только код
   ответа amoCRM и его краткое описание.
   ============================================================ */

const LEAD_TIMEOUT = 6000;
const NOTE_TIMEOUT = 3000;
/* Форма на сайте ждёт ответа 12 с: на amoCRM целиком — не больше 9 с */
const LEAD_BUDGET = 9000;
const CHECK_TIMEOUT = 8000;
/* Список полей сделок — до создания сделки, поэтому не дольше 1,5 с */
const FIELDS_TIMEOUT = 1500;
const FIELDS_TTL = 10 * 60 * 1000;
const FIELD_MAX = 255;
const HOST_RE = /^[a-z0-9][a-z0-9-]{0,62}\.(?:amocrm\.ru|amocrm\.com|kommo\.com)$/;

/** https://<аккаунт>.amocrm.ru или null, если адрес не задан или не похож на amoCRM */
export function amoBase() {
  const override = String(process.env.AMOCRM_API_URL || '').trim().replace(/\/+$/, '');
  if (override) return override;
  let d = String(process.env.AMOCRM_DOMAIN || '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/^www\./, '');
  if (/^[a-z0-9][a-z0-9-]{0,62}$/.test(d)) d += '.amocrm.ru';
  return HOST_RE.test(d) ? `https://${d}` : null;
}

/* При копировании легко захватить «Bearer», кавычки, пробелы или перенос
   строки — в самом токене их не бывает, поэтому убираем. */
const amoToken = () => String(process.env.AMOCRM_TOKEN || '')
  .trim()
  .replace(/^["'`«»]+|["'`«»]+$/g, '')
  .trim()
  .replace(/^Bearer\s+/i, '')
  .replace(/\s+/g, '');
const positiveInt = (v) => (/^\d{1,12}$/.test(String(v || '').trim()) ? Number(String(v).trim()) : null);

export const amocrmConfigured = () => !!(amoBase() && amoToken());

export class AmoError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* Краткое описание ошибки amoCRM — без значений полей */
function describe(status, j) {
  if (!j || typeof j !== 'object') return `amoCRM ${status}`;
  const parts = [j.title, j.detail].filter((s) => typeof s === 'string' && s).map((s) => s.slice(0, 160));
  const v = Array.isArray(j['validation-errors']) ? j['validation-errors'] : [];
  const codes = v.flatMap((e) => (Array.isArray(e && e.errors) ? e.errors : []))
    .map((e) => [e.path, e.code].filter(Boolean).join(': '))
    .filter(Boolean).slice(0, 5);
  return [`amoCRM ${status}`, ...parts, codes.length ? `(${codes.join('; ')})` : ''].filter(Boolean).join(' ');
}

async function amo(path, { method = 'GET', body, timeout = LEAD_TIMEOUT } = {}) {
  const base = amoBase();
  const token = amoToken();
  if (!base || !token) throw new AmoError(0, 'amoCRM не настроен');
  let r;
  try {
    r = await fetch(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      /* Перенаправление значит неверный адрес аккаунта; токен никуда не уходит */
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout)
    });
  } catch (e) {
    throw new AmoError(0, e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'amoCRM не ответил вовремя' : 'нет связи с amoCRM');
  }
  if (r.status >= 300 && r.status < 400) throw new AmoError(r.status, `amoCRM ${r.status}: перенаправление — неверный адрес аккаунта`);
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const err = new AmoError(r.status, describe(r.status, j));
    err.paths = validationPaths(j);
    throw err;
  }
  return j;
}

/* Пути полей, которые amoCRM не принял: «custom_fields_values.2.field_code» */
const validationPaths = (j) => (j && Array.isArray(j['validation-errors']) ? j['validation-errors'] : [])
  .flatMap((e) => (Array.isArray(e && e.errors) ? e.errors : []))
  .map((e) => String((e && e.path) || ''))
  .filter(Boolean)
  .slice(0, 20);

/* ---------- Поля сделки для меток рекламы ---------- */
/* [ключ в заявке, код системного поля amoCRM, название для админки] */
export const TRACKING_FIELDS = [
  ['utm_source', 'UTM_SOURCE', 'utm_source'],
  ['utm_medium', 'UTM_MEDIUM', 'utm_medium'],
  ['utm_campaign', 'UTM_CAMPAIGN', 'utm_campaign'],
  ['utm_content', 'UTM_CONTENT', 'utm_content'],
  ['utm_term', 'UTM_TERM', 'utm_term'],
  ['gclid', 'GCLID', 'gclid'],
  ['yclid', 'YCLID', 'yclid'],
  ['ym_client_id', '_YM_UID', 'ClientID Метрики']
];
const LANDING_NAMES = ['страница входа', 'посадочная страница', 'landing page'];
const LANDING_TYPES = ['url', 'text', 'textarea'];

let fieldsCache = null;   /* { key, at, list } — пока жив экземпляр функции */
export function resetAmoFieldsCache() { fieldsCache = null; }

/** Поля сделок аккаунта: id, название, код и тип. Кэш на 10 минут. */
async function leadFields(timeout, { fresh = false } = {}) {
  const key = amoBase();
  if (!fresh && fieldsCache && fieldsCache.key === key && Date.now() - fieldsCache.at < FIELDS_TTL) return fieldsCache.list;
  const deadline = Date.now() + timeout;
  const list = [];
  for (let page = 1; page <= 5; page++) {
    const left = deadline - Date.now();
    if (left < 300) throw new AmoError(0, 'amoCRM не ответил вовремя');
    const j = await amo(`/api/v4/leads/custom_fields?limit=50&page=${page}`, { timeout: left });
    const items = (j && j._embedded && Array.isArray(j._embedded.custom_fields)) ? j._embedded.custom_fields : [];
    for (const f of items) {
      list.push({ id: Number(f.id), name: String(f.name || ''), code: typeof f.code === 'string' ? f.code.toUpperCase() : '', type: String(f.type || '') });
    }
    if (items.length < 50 || !(j._links && j._links.next)) break;
  }
  fieldsCache = { key, at: Date.now(), list };
  return list;
}

const landingField = (fields) => fields.find((f) => LANDING_NAMES.includes(f.name.trim().toLowerCase()) && LANDING_TYPES.includes(f.type)) || null;

/**
 * Значения меток для полей сделки. fields — поля аккаунта; null — список
 * получить не удалось, тогда пишем по кодам системных полей наудачу.
 */
export function leadFieldValues(a = {}, fields = null) {
  const out = [];
  const byCode = fields ? new Map(fields.filter((f) => f.code).map((f) => [f.code, f])) : null;
  for (const [key, code] of TRACKING_FIELDS) {
    const value = String(a[key] || '').slice(0, FIELD_MAX);
    if (!value) continue;
    if (!byCode) out.push({ field_code: code, values: [{ value }] });
    else if (byCode.has(code)) out.push({ field_id: byCode.get(code).id, values: [{ value }] });
  }
  const landing = fields && a.landing_page ? landingField(fields) : null;
  if (landing) out.push({ field_id: landing.id, values: [{ value: String(a.landing_page).slice(0, FIELD_MAX) }] });
  return out;
}

/** Телефон для карточки контакта: +998901234567 (9 цифр без кода — номер Узбекистана) */
export function normalizePhone(v) {
  const s = String(v || '').trim();
  const digits = s.replace(/\D/g, '');
  if (!digits) return s;
  if (!s.startsWith('+') && digits.length === 9) return `+998${digits}`;
  if (s.startsWith('+') || digits.startsWith('998')) return `+${digits}`;
  return digits;
}

/**
 * Создаёт сделку с контактом (имя и телефон), метками рекламы в полях сделки
 * и примечанием с полной заявкой.
 * @param lead { name, phone, serviceName, text, page, attribution } — text: заявка
 *   обычным текстом; attribution: метки из api/booking.js (cleanAttribution)
 * @returns {{ leadId: number, contactId: number|null, merged: boolean }}
 */
export async function createAmoLead({ name, phone, serviceName = '', text = '', page = '', attribution = {} }, { now = Date.now() } = {}) {
  const deadline = Date.now() + LEAD_BUDGET;
  const left = (max) => Math.min(max, deadline - Date.now());
  const pipelineId = positiveInt(process.env.AMOCRM_PIPELINE_ID);
  const statusId = positiveInt(process.env.AMOCRM_STATUS_ID);

  /* Поля аккаунта нужны, чтобы писать метки по id и найти «Страницу входа».
     Не получилось — метки идут по кодам системных полей, всё есть в примечании. */
  let fields = null;
  if (TRACKING_FIELDS.some(([key]) => attribution[key]) || attribution.landing_page) {
    try { fields = await leadFields(left(FIELDS_TIMEOUT)); }
    catch (e) { console.error('[amocrm] список полей сделки не получен:', e.message); }
  }
  const values = leadFieldValues(attribution, fields);

  const lead = {
    name: `Заявка с сайта${serviceName ? `: ${serviceName}` : ''}`,
    ...(pipelineId ? { pipeline_id: pipelineId } : {}),
    ...(statusId ? { status_id: statusId } : {}),
    ...(values.length ? { custom_fields_values: values } : {}),
    _embedded: {
      tags: [{ name: 'Сайт' }, ...(serviceName ? [{ name: serviceName }] : [])],
      contacts: [{
        name,
        custom_fields_values: [{ field_code: 'PHONE', values: [{ enum_code: 'MOB', value: normalizePhone(phone) }] }]
      }],
      /* Метаданные формы: по ним работает «Контроль дублей» amoCRM */
      metadata: {
        category: 'forms',
        form_id: 'umid-booking',
        form_name: 'Запись на приём — сайт',
        form_page: page || 'https://umid-medical-centre.uz',
        form_sent_at: Math.floor(now / 1000)
      }
    }
  };

  let created;
  try {
    created = await amo('/api/v4/leads/complex', { method: 'POST', body: [lead], timeout: left(LEAD_TIMEOUT) });
  } catch (e) {
    /* amoCRM не принял поле меток или метаданные формы: убираем то, на что он
       указал (непонятно на что — все поля меток и метаданные), и создаём
       сделку ещё раз. Метки при этом остаются в примечании. */
    if (e.status !== 400 || left(LEAD_TIMEOUT) < 1500) throw e;
    const paths = e.paths || [];
    const badIdx = new Set();
    let badAll = false;
    for (const p of paths) {
      const m = /^(?:\d+\.)?custom_fields_values(?:\.(\d+))?\b/.exec(p);
      if (m) { if (m[1] === undefined) badAll = true; else badIdx.add(Number(m[1])); }
    }
    const badFields = badAll || badIdx.size > 0;
    const badMeta = paths.some((p) => /metadata/.test(p));
    if (lead.custom_fields_values && (badFields || !badMeta)) {
      const keep = badFields && !badAll ? lead.custom_fields_values.filter((_, i) => !badIdx.has(i)) : [];
      console.error(`[amocrm] поля меток не приняты (${keep.length ? 'часть' : 'все'}), сделка создаётся без них:`, e.message);
      if (keep.length) lead.custom_fields_values = keep;
      else delete lead.custom_fields_values;
    }
    if (badMeta || !badFields) delete lead._embedded.metadata;
    created = await amo('/api/v4/leads/complex', { method: 'POST', body: [lead], timeout: left(LEAD_TIMEOUT) });
  }
  const row = Array.isArray(created) ? created[0] : null;
  const leadId = row && Number(row.id);
  if (!leadId) throw new AmoError(200, 'amoCRM не вернул номер сделки');

  /* Примечание с заявкой целиком. Не добавилось — сделка всё равно есть. */
  if (text) {
    try {
      const timeout = left(NOTE_TIMEOUT);
      if (timeout < 500) throw new AmoError(0, 'не хватило времени');
      await amo(`/api/v4/leads/${leadId}/notes`, { method: 'POST', body: [{ note_type: 'common', params: { text } }], timeout });
    } catch (e) {
      console.error('[amocrm] примечание к сделке не добавлено:', e.message);
    }
  }
  return { leadId, contactId: row.contact_id ? Number(row.contact_id) : null, merged: row.merged === true };
}

/** Проверка из админки: аккаунт, воронка и этап, куда попадут заявки. Ничего не создаёт. */
export async function checkAmocrm() {
  let account;
  try {
    account = await amo('/api/v4/account', { timeout: CHECK_TIMEOUT });
  } catch (e) {
    if (e.status === 401) e.hint = await explainAuth(e.message);
    throw e;
  }
  const list = await amo('/api/v4/leads/pipelines', { timeout: CHECK_TIMEOUT });
  const pipelines = (list && list._embedded && Array.isArray(list._embedded.pipelines)) ? list._embedded.pipelines : [];
  const wantPipeline = positiveInt(process.env.AMOCRM_PIPELINE_ID);
  const wantStatus = positiveInt(process.env.AMOCRM_STATUS_ID);
  const pipeline = wantPipeline ? pipelines.find((p) => p.id === wantPipeline) : (pipelines.find((p) => p.is_main) || pipelines[0]);
  if (wantPipeline && !pipeline) throw new AmoError(404, `в amoCRM нет воронки с id ${wantPipeline} (AMOCRM_PIPELINE_ID)`);
  const statuses = statusesOf(pipeline);
  const status = wantStatus ? statuses.find((s) => s.id === wantStatus) : openStatuses(pipeline)[0];
  if (wantStatus && !status) throw new AmoError(404, `в воронке «${pipeline ? pipeline.name : '?'}» нет этапа с id ${wantStatus} (AMOCRM_STATUS_ID)`);

  /* Поля для меток рекламы: какие системные поля есть и есть ли «Страница входа» */
  let marks;
  try {
    const fields = await leadFields(CHECK_TIMEOUT, { fresh: true });
    const codes = new Set(fields.map((f) => f.code).filter(Boolean));
    const landing = landingField(fields);
    marks = {
      found: TRACKING_FIELDS.filter(([, code]) => codes.has(code)).map(([, , label]) => label),
      missing: TRACKING_FIELDS.filter(([, code]) => !codes.has(code)).map(([, , label]) => label),
      landing: landing ? landing.name : ''
    };
  } catch (e) {
    marks = { error: e.message };
  }

  return {
    account: (account && account.name) || '',
    marks,
    domain: amoBase().replace(/^https?:\/\//, ''),
    pipeline: pipeline ? pipeline.name : '',
    status: status ? status.name : '',
    /* Для выбора AMOCRM_PIPELINE_ID и AMOCRM_STATUS_ID в админке */
    pipelines: pipelines.slice(0, 30).map((p) => ({
      id: p.id,
      name: String(p.name || ''),
      main: p.is_main === true,
      statuses: openStatuses(p).slice(0, 40).map((s) => ({ id: s.id, name: String(s.name || '') }))
    }))
  };
}

const statusesOf = (p) => ((p && p._embedded && Array.isArray(p._embedded.statuses)) ? p._embedded.statuses : []);
/* Этапы, куда можно поставить сделку: без «Неразобранного» (type 1) и закрытых (142, 143) */
const openStatuses = (p) => statusesOf(p)
  .filter((s) => s.type !== 1 && s.id !== 142 && s.id !== 143)
  .sort((x, y) => (x.sort || 0) - (y.sort || 0));

/** Понятное сообщение для админки */
export function amoMessage(e) {
  if (e && e.hint) return e.hint;
  const s = e && e.status;
  if (s === 401) return 'amoCRM не принял токен: он неверный, истёк или его удалили. Создайте новый долгосрочный токен и обновите AMOCRM_TOKEN в Vercel.';
  if (s === 402) return 'Аккаунт amoCRM не оплачен — amoCRM не принимает заявки через API.';
  if (s === 403) return 'amoCRM отказал в доступе: у интеграции нет прав на сделки и контакты или аккаунт заблокирован.';
  if (s >= 300 && s < 400) return 'Адрес аккаунта amoCRM указан неверно: проверьте AMOCRM_DOMAIN (например, umid.amocrm.ru).';
  if (s === 404 && /AMOCRM_/.test(e.message)) return `Не найдено: ${e.message}.`;
  if (s === 404) return 'Аккаунт amoCRM не найден: проверьте AMOCRM_DOMAIN (например, umid.amocrm.ru).';
  if (s === 429) return 'amoCRM временно ограничил число запросов. Попробуйте через минуту.';
  if (!s) return `${(e && e.message) || 'нет связи с amoCRM'}. Проверьте AMOCRM_DOMAIN и попробуйте ещё раз.`;
  return `amoCRM ответил ошибкой: ${e.message}`;
}

/* ---------- Почему amoCRM не принял токен (значение токена не показывается) ---------- */

const BASE_ORIGINS = { 'amocrm.ru': 'https://www.amocrm.ru', 'amocrm.com': 'https://www.amocrm.com', 'kommo.com': 'https://www.kommo.com' };
const HOW_TO_TOKEN = 'Нужен долгосрочный токен интеграции: amoCRM → amoМаркет → «⋯» → «Создать интеграцию» → в интеграции вкладка «Ключи и доступы» → «Долгосрочные токены» → создать и скопировать.';
const UPDATE = ' Затем замените AMOCRM_TOKEN в Vercel и сделайте Redeploy.';

/** Что вставлено в AMOCRM_TOKEN — по виду строки */
export function tokenKind(t) {
  if (!t) return 'empty';
  if (/^\d{6,12}:[\w-]{30,}$/.test(t)) return 'telegram';                 /* 123456789:AAH… */
  if (/^def50200[0-9a-f]{40,}$/i.test(t)) return 'auth_code';            /* «Код авторизации» */
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return 'client_id';  /* «ID интеграции» */
  if (/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+$/.test(t)) return 'jwt';            /* долгосрочный токен */
  if (/^[A-Za-z0-9]{40,90}$/.test(t)) return 'secret';                   /* «Секретный ключ» */
  return 'other';
}

function jwtClaims(t) {
  try {
    const c = JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8'));
    return c && typeof c === 'object' ? c : null;
  } catch {
    return null;
  }
}

const ruDate = (sec) => {
  const d = new Date(sec * 1000);
  return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;
};

/* Адрес аккаунта, которому выдан токен. Если amoCRM так не отвечает — пусто. */
async function tokenOwner(token, base) {
  const origin = BASE_ORIGINS[base];
  if (!origin) return '';
  try {
    const r = await fetch(`${origin}/oauth2/account/subdomain`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return '';
    const j = await r.json().catch(() => null);
    const d = j && (typeof j.domain === 'string' ? j.domain : (typeof j.subdomain === 'string' ? `${j.subdomain}.${base}` : ''));
    const host = String(d || '').trim().toLowerCase();
    return HOST_RE.test(host) ? host : '';
  } catch {
    return '';
  }
}

/** Понятная причина ответа 401 для админки */
export async function explainAuth(answer = '') {
  const token = amoToken();
  const host = (amoBase() || '').replace(/^https?:\/\//, '');
  const kind = tokenKind(token);
  if (kind === 'telegram') return 'В AMOCRM_TOKEN вставлен токен Telegram-бота — amoCRM его не принимает. ' + HOW_TO_TOKEN + UPDATE;
  if (kind === 'auth_code') return 'В AMOCRM_TOKEN вставлен «Код авторизации» — он действует 20 минут и для сайта не подходит. ' + HOW_TO_TOKEN + UPDATE;
  if (kind === 'client_id') return 'В AMOCRM_TOKEN вставлен «ID интеграции» — это не токен. ' + HOW_TO_TOKEN + UPDATE;
  if (kind === 'secret') return 'В AMOCRM_TOKEN, похоже, вставлен «Секретный ключ» интеграции — это не токен. ' + HOW_TO_TOKEN + UPDATE;
  if (kind !== 'jwt') return `В AMOCRM_TOKEN не долгосрочный токен amoCRM: настоящий токен очень длинный (сотни символов) и начинается с «eyJ», а сейчас в переменной ${token.length} симв. ` + HOW_TO_TOKEN + UPDATE;

  const c = jwtClaims(token) || {};
  if (Number.isFinite(c.exp) && c.exp * 1000 < Date.now()) return `Срок действия токена закончился ${ruDate(c.exp)}. Создайте новый долгосрочный токен.` + UPDATE;
  if (Array.isArray(c.scopes) && c.scopes.length && !c.scopes.includes('crm')) return 'У интеграции нет доступа к данным аккаунта. В amoCRM откройте интеграцию, разрешите доступ к данным аккаунта и создайте новый долгосрочный токен.' + UPDATE;

  const base = host.split('.').slice(1).join('.');
  const tokenBase = typeof c.base_domain === 'string' && BASE_ORIGINS[c.base_domain.toLowerCase()] ? c.base_domain.toLowerCase() : '';
  const owner = await tokenOwner(token, tokenBase || base);
  if (owner && owner !== host) return `Токен выдан для аккаунта ${owner}, а в AMOCRM_DOMAIN указан ${host}. Поставьте в AMOCRM_DOMAIN значение ${owner} и сделайте Redeploy.`;
  if (!owner && tokenBase && tokenBase !== base) return `Токен от аккаунта на ${tokenBase}, а в AMOCRM_DOMAIN указан ${host}. Впишите в AMOCRM_DOMAIN адрес аккаунта точно как в браузере (оканчивается на ${tokenBase}) и сделайте Redeploy.`;
  return `amoCRM не принял токен для аккаунта ${host}. Проверьте, что AMOCRM_DOMAIN — адрес именно того аккаунта, где создана интеграция (как в адресной строке браузера), и что токен скопирован целиком. Если всё верно, токен отозван или интеграция удалена — создайте новый долгосрочный токен.` + UPDATE + (answer ? ` Ответ amoCRM: ${answer.replace(/^amoCRM\s+/, '')}.` : '');
}
