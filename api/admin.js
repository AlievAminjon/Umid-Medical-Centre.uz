/* ============================================================
   /api/admin?op=… — серверная часть админки (Vercel Function).
   ------------------------------------------------------------
   Без входа доступны только status и login. Остальное — после
   входа по паролю (cookie). Изменения сохраняются коммитом в
   GitHub, после чего Vercel пересобирает сайт.

   Переменные окружения (Vercel → Settings → Environment Variables):
     ADMIN_PASSWORD   пароль админки, не короче 8 символов (лучше 12+)
     GITHUB_TOKEN     токен GitHub с правом записи в репозиторий
                      (подробно — README, раздел «Админка»)
     GITHUB_REPO, GITHUB_BRANCH, ADMIN_SESSION_SECRET — необязательно

   op           метод  что делает
   status       GET    что настроено, выполнен ли вход
   login        POST   { password } → cookie
   logout       POST   удаляет cookie
   state        GET    данные сайта и список файлов из GitHub
   file         GET    ?path&sha — файл из репозитория для превью
   upload       POST   кусок файла (до 3,5 МБ) → { sha }
   publish      POST   { content, files, baseContentSha, message } → коммит
   deploy       GET    ?sha — статус сборки Vercel для коммита
   history      GET    последние публикации
   restore      POST   { sha } — вернуть данные и файлы к этой версии
   telegram     POST   тестовое сообщение в Telegram клиники
   amocrm       POST   проверка подключения к amoCRM (ничего не создаёт)
   ============================================================ */
import { HttpError, send, sendBinary, query, readJson, readRaw, isHttps, clientIp, sameOrigin } from '../server/admin/http.js';
import {
  passwordConfigured, checkPassword, issueSession, isAuthed, sessionCookie, clearCookie,
  loginBlockedFor, noteLoginFailure, noteLoginSuccess
} from '../server/admin/auth.js';
import { createGitHub, githubConfig, GitHubError } from '../server/admin/github.js';
import { loadState, uploadChunk, publish, history, restore, deployStatus } from '../server/admin/publish.js';
import { classifyPath, CHUNK_BYTES, sniffOk } from '../server/admin/media.js';
import { telegramConfigured, sendTelegram } from '../server/telegram.js';
import { amocrmConfigured, checkAmocrm, amoMessage } from '../server/amocrm.js';

const JSON_LIMIT = 2 * 1024 * 1024;
const FILE_PROXY_LIMIT = 4 * 1024 * 1024;   /* ответ функции Vercel — до 4,5 МБ */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function requireMethod(req, method) {
  if (req.method !== method) throw new HttpError(405, 'method_not_allowed', `Нужен метод ${method}`);
}

function github() {
  const cfg = githubConfig();
  if (!cfg.configured) {
    throw new HttpError(503, 'github_not_configured', 'Не задан GITHUB_TOKEN — без него админка не может сохранять изменения. Как его получить — README, раздел «Админка».');
  }
  return createGitHub(cfg);
}

/** Ошибки GitHub → понятные сообщения */
function githubMessage(e) {
  if (e.status === 0) return { status: 502, code: 'github_unreachable', message: 'GitHub сейчас недоступен. Попробуйте ещё раз через минуту.' };
  if (e.status === 401) return { status: 502, code: 'github_auth', message: 'GitHub не принял токен: он неверный или его срок истёк. Создайте новый GITHUB_TOKEN (README, раздел «Админка»).' };
  if (e.status === 403 && /rate limit/i.test(e.message)) return { status: 502, code: 'github_rate_limit', message: 'GitHub временно ограничил число запросов. Подождите несколько минут.' };
  if ((e.status === 409 || e.status === 422 || e.status === 403) && /protected|rule/i.test(e.message)) return { status: 502, code: 'github_protected', message: 'Ветка main защищена правилами GitHub и не принимает прямые изменения. Разрешите их в настройках репозитория (Settings → Branches/Rules) или укажите другую ветку в GITHUB_BRANCH.' };
  if (e.status === 403) return { status: 502, code: 'github_forbidden', message: 'У GITHUB_TOKEN нет права записи в репозиторий (нужно «Contents: Read and write»).' };
  if (e.status === 404) return { status: 502, code: 'github_not_found', message: 'Репозиторий или ветка не найдены. Проверьте, что токен выдан на этот репозиторий.' };
  if (e.status === 409 || e.status === 422) return { status: 502, code: 'github_conflict', message: 'GitHub отклонил изменение. Обновите страницу и попробуйте ещё раз.' };
  return { status: 502, code: 'github_error', message: `GitHub ответил ошибкой (${e.status}). Попробуйте ещё раз.` };
}

const OPS = {
  async status(req, res) {
    requireMethod(req, 'GET');
    const gh = githubConfig();
    send(res, 200, {
      ok: true,
      authed: isAuthed(req),
      configured: { password: passwordConfigured(), github: gh.configured, telegram: telegramConfigured(), amocrm: amocrmConfigured() },
      repo: gh.repo,
      branch: gh.branch
    });
  },

  async login(req, res) {
    requireMethod(req, 'POST');
    if (!passwordConfigured()) throw new HttpError(503, 'password_not_configured', 'Пароль админки не задан: добавьте ADMIN_PASSWORD (не короче 8 символов) в настройках Vercel.');
    const ip = clientIp(req);
    const wait = loginBlockedFor(ip);
    if (wait) throw new HttpError(429, 'locked', `Слишком много неудачных попыток. Попробуйте через ${Math.ceil(wait / 60)} мин.`, { retryAfter: wait });
    const { password } = await readJson(req, 4096);
    if (!checkPassword(password)) {
      noteLoginFailure(ip);
      await sleep(600);
      throw new HttpError(401, 'wrong_password', 'Неверный пароль');
    }
    noteLoginSuccess(ip);
    send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(issueSession(), isHttps(req)) });
  },

  async logout(req, res) {
    requireMethod(req, 'POST');
    send(res, 200, { ok: true }, { 'Set-Cookie': clearCookie(isHttps(req)) });
  },

  async state(req, res) {
    requireMethod(req, 'GET');
    const gh = github();
    const state = await loadState(gh);
    send(res, 200, {
      ok: true,
      ...state,
      repo: gh.cfg.repo,
      branch: gh.cfg.branch,
      chunkBytes: CHUNK_BYTES,
      telegram: telegramConfigured()
    });
  },

  async file(req, res) {
    requireMethod(req, 'GET');
    const q = query(req);
    const path = q.get('path') || '';
    const sha = q.get('sha') || '';
    const info = classifyPath(path);
    if (!info || !/^[0-9a-f]{40}$/.test(sha)) throw new HttpError(400, 'bad_path', 'Такой файл админка не показывает');
    const buf = await github().getBlob(sha);
    if (buf.length > FILE_PROXY_LIMIT) throw new HttpError(413, 'too_large', 'Файл слишком большой для предпросмотра');
    /* Адрес содержит sha содержимого — файл по нему не меняется */
    sendBinary(res, buf, info.mime, { 'Cache-Control': 'private, max-age=31536000, immutable' });
  },

  async upload(req, res) {
    requireMethod(req, 'POST');
    const q = query(req);
    const kind = q.get('kind');
    const index = Number(q.get('index') || 0);
    if (!['image', 'video', 'doc'].includes(kind)) throw new HttpError(400, 'bad_kind', 'Неизвестный тип файла');
    const buf = await readRaw(req, CHUNK_BYTES);
    if (index === 0 && !sniffOk(kind, buf.subarray(0, 32))) {
      const what = { image: 'изображение (JPG, PNG, WebP)', video: 'видео MP4 или WebM', doc: 'PDF или изображение' }[kind];
      throw new HttpError(415, 'bad_file_type', `Файл не похож на ${what}`);
    }
    send(res, 200, { ok: true, ...(await uploadChunk(github(), buf)) });
  },

  async publish(req, res) {
    requireMethod(req, 'POST');
    const body = await readJson(req, JSON_LIMIT);
    const result = await publish(github(), body);
    send(res, 200, { ok: true, ...result });
  },

  async deploy(req, res) {
    requireMethod(req, 'GET');
    send(res, 200, { ok: true, ...(await deployStatus(github(), query(req).get('sha'))) });
  },

  async history(req, res) {
    requireMethod(req, 'GET');
    send(res, 200, { ok: true, items: await history(github()) });
  },

  async restore(req, res) {
    requireMethod(req, 'POST');
    const { sha } = await readJson(req, 4096);
    send(res, 200, { ok: true, ...(await restore(github(), sha)) });
  },

  async telegram(req, res) {
    requireMethod(req, 'POST');
    if (!telegramConfigured()) throw new HttpError(503, 'telegram_not_configured', 'Не заданы TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID — заявки с сайта сейчас не приходят в Telegram.');
    try {
      await sendTelegram('✅ Проверка из админки сайта UMID Medical Centre: заявки с сайта будут приходить в этот чат.');
    } catch (e) {
      throw new HttpError(502, 'telegram_failed', `Telegram не принял сообщение: ${e.message}`);
    }
    send(res, 200, { ok: true });
  },

  async amocrm(req, res) {
    requireMethod(req, 'POST');
    if (!amocrmConfigured()) throw new HttpError(503, 'amocrm_not_configured', 'Не заданы AMOCRM_DOMAIN и AMOCRM_TOKEN (или адрес аккаунта указан неверно) — заявки с сайта сейчас не попадают в amoCRM.');
    let info;
    try {
      info = await checkAmocrm();
    } catch (e) {
      console.error('[admin] amocrm:', e.message);
      throw new HttpError(502, 'amocrm_failed', amoMessage(e));
    }
    send(res, 200, { ok: true, ...info });
  }
};

const PUBLIC_OPS = new Set(['status', 'login', 'logout']);
/* file открывается тегами <img>/<video> — им не добавить заголовок, но
   cookie SameSite=Strict не уходит с чужих сайтов, а чтение безопасно */
const NO_HEADER_OPS = new Set(['file']);

export default async function handler(req, res) {
  const op = query(req).get('op') || '';
  try {
    if (!Object.prototype.hasOwnProperty.call(OPS, op)) throw new HttpError(404, 'unknown_op', 'Неизвестная операция');
    /* Защита от подделки запросов с чужих сайтов: свой заголовок + Origin */
    if (!NO_HEADER_OPS.has(op) && req.headers['x-admin-request'] !== '1') throw new HttpError(400, 'bad_request', 'Запрос должен приходить из админки');
    if (!sameOrigin(req)) throw new HttpError(403, 'forbidden', 'Запрос с чужого сайта');
    if (!PUBLIC_OPS.has(op) && !isAuthed(req)) throw new HttpError(401, 'unauthorized', 'Нужно войти в админку');
    await OPS[op](req, res);
  } catch (e) {
    if (e instanceof HttpError) {
      send(res, e.status, { ok: false, error: e.code, message: e.message, ...e.extra });
    } else if (e instanceof GitHubError) {
      const m = githubMessage(e);
      console.error(`[admin] ${op}: GitHub ${e.status} ${e.message}`);
      send(res, m.status, { ok: false, error: m.code, message: m.message });
    } else {
      console.error(`[admin] ${op}:`, e && e.stack ? e.stack : e);
      send(res, 500, { ok: false, error: 'server_error', message: 'Внутренняя ошибка админки. Попробуйте ещё раз.' });
    }
  }
}
