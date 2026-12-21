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

   Токен и данные пациента не пишутся в логи: в ошибках только код
   ответа amoCRM и его краткое описание.
   ============================================================ */

const LEAD_TIMEOUT = 6000;
const NOTE_TIMEOUT = 3000;
/* Форма на сайте ждёт ответа 12 с: на amoCRM целиком — не больше 9 с */
const LEAD_BUDGET = 9000;
const CHECK_TIMEOUT = 8000;
const HOST_RE = /^[a-z0-9][a-z0-9-]{0,62}\.(?:amocrm\.ru|amocrm\.com|kommo\.com)$/;

/** https://<аккаунт>.amocrm.ru или null, если адрес не задан или не похож на amoCRM */
export function amoBase() {
  const override = String(process.env.AMOCRM_API_URL || '').trim().replace(/\/+$/, '');
  if (override) return override;
  let d = String(process.env.AMOCRM_DOMAIN || '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
  if (/^[a-z0-9][a-z0-9-]{0,62}$/.test(d)) d += '.amocrm.ru';
  return HOST_RE.test(d) ? `https://${d}` : null;
}

const amoToken = () => String(process.env.AMOCRM_TOKEN || '').trim().replace(/^Bearer\s+/i, '');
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
  if (!r.ok) throw new AmoError(r.status, describe(r.status, j));
  return j;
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
 * Создаёт сделку с контактом (имя и телефон) и примечанием с полной заявкой.
 * @param lead { name, phone, serviceName, text, page } — text: заявка обычным текстом
 * @returns {{ leadId: number, contactId: number|null, merged: boolean }}
 */
export async function createAmoLead({ name, phone, serviceName = '', text = '', page = '' }, { now = Date.now() } = {}) {
  const deadline = Date.now() + LEAD_BUDGET;
  const left = (max) => Math.min(max, deadline - Date.now());
  const pipelineId = positiveInt(process.env.AMOCRM_PIPELINE_ID);
  const statusId = positiveInt(process.env.AMOCRM_STATUS_ID);
  const lead = {
    name: `Заявка с сайта${serviceName ? `: ${serviceName}` : ''}`,
    ...(pipelineId ? { pipeline_id: pipelineId } : {}),
    ...(statusId ? { status_id: statusId } : {}),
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
    /* Если amoCRM не принял метаданные формы — создаём сделку без них */
    if (e.status !== 400 || left(LEAD_TIMEOUT) < 1500) throw e;
    delete lead._embedded.metadata;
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
  const account = await amo('/api/v4/account', { timeout: CHECK_TIMEOUT });
  const list = await amo('/api/v4/leads/pipelines', { timeout: CHECK_TIMEOUT });
  const pipelines = (list && list._embedded && Array.isArray(list._embedded.pipelines)) ? list._embedded.pipelines : [];
  const wantPipeline = positiveInt(process.env.AMOCRM_PIPELINE_ID);
  const wantStatus = positiveInt(process.env.AMOCRM_STATUS_ID);
  const pipeline = wantPipeline ? pipelines.find((p) => p.id === wantPipeline) : (pipelines.find((p) => p.is_main) || pipelines[0]);
  if (wantPipeline && !pipeline) throw new AmoError(404, `в amoCRM нет воронки с id ${wantPipeline} (AMOCRM_PIPELINE_ID)`);
  const statuses = statusesOf(pipeline);
  const status = wantStatus ? statuses.find((s) => s.id === wantStatus) : openStatuses(pipeline)[0];
  if (wantStatus && !status) throw new AmoError(404, `в воронке «${pipeline ? pipeline.name : '?'}» нет этапа с id ${wantStatus} (AMOCRM_STATUS_ID)`);
  return {
    account: (account && account.name) || '',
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
