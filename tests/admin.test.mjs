/* ============================================================
   Тесты серверной части админки (api/admin.js) на фейковом GitHub.
   Запуск: npm run qa:admin
   ============================================================ */
import { Readable } from 'node:stream';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import handler from '../api/admin.js';
import { createFakeGitHub, filesFromDisk, gitBlobSha } from './fake-github.mjs';
import { issueSession, verifySession, checkPassword, SESSION_TTL } from '../server/admin/auth.js';
import { classifyPath, sniffOk, CHUNK_BYTES } from '../server/admin/media.js';
import { validateContent } from '../src/data/validate.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) errors.push(msg); };

/* ---------- Окружение ---------- */
const API = 'https://fake-github.test';
const PASSWORD = 'correct horse battery';
Object.assign(process.env, {
  ADMIN_PASSWORD: PASSWORD,
  GITHUB_TOKEN: 'test-token',
  GITHUB_REPO: 'owner/site',
  GITHUB_BRANCH: 'main',
  GITHUB_API_URL: API
});
delete process.env.ADMIN_SESSION_SECRET;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;
for (const k of ['AMOCRM_DOMAIN', 'AMOCRM_TOKEN', 'AMOCRM_PIPELINE_ID', 'AMOCRM_STATUS_ID', 'AMOCRM_API_URL']) delete process.env[k];

let gh = createFakeGitHub({ repo: 'owner/site', files: filesFromDisk(root) });
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => gh.fetchFor(API, realFetch)(url, init);

/* ---------- Запросы к обработчику ---------- */
function fakeReq({ method = 'GET', op, params = {}, body, raw, headers = {}, cookie } = {}) {
  const qs = new URLSearchParams({ op, ...params }).toString();
  const buf = raw !== undefined ? raw : body !== undefined ? Buffer.from(JSON.stringify(body)) : Buffer.alloc(0);
  const req = Readable.from(buf.length ? [buf] : []);
  req.method = method;
  req.url = `/api/admin?${qs}`;
  req.headers = {
    host: 'site.test',
    'x-admin-request': '1',
    'content-type': raw !== undefined ? 'application/octet-stream' : 'application/json',
    ...(cookie ? { cookie } : {}),
    ...headers
  };
  req.socket = { remoteAddress: headers['x-test-ip'] || '10.0.0.1' };
  return req;
}
function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: Buffer.alloc(0) };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.getHeader = (k) => res.headers[k.toLowerCase()];
  res.end = (b) => { res.body = Buffer.isBuffer(b) ? b : Buffer.from(b || ''); };
  return res;
}
async function call(opts) {
  const res = fakeRes();
  await handler(fakeReq(opts), res);
  let json = null;
  if (/json/.test(res.headers['content-type'] || '')) { try { json = JSON.parse(res.body.toString('utf8')); } catch { /* пусто */ } }
  return { status: res.statusCode, json, headers: res.headers, body: res.body };
}

/* ============================================================
   1. Сессии и пароль
   ============================================================ */
{
  const s = issueSession(Date.parse('2026-01-01T00:00:00Z'));
  ok(verifySession(s, Date.parse('2026-01-02T00:00:00Z')), 'сессия должна быть действительной на следующий день');
  ok(!verifySession(s, Date.parse('2026-01-01T00:00:00Z') + (SESSION_TTL + 5) * 1000), 'просроченная сессия принимается');
  ok(!verifySession(s.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))), 'подделанная подпись принимается');
  ok(!verifySession('v1.9999999999.' + 'x'.repeat(43)), 'чужая подпись принимается');
  const prev = process.env.ADMIN_PASSWORD;
  const live = issueSession();
  process.env.ADMIN_PASSWORD = 'another long password';
  ok(!verifySession(live), 'после смены пароля старая сессия должна перестать работать');
  process.env.ADMIN_PASSWORD = prev;
  ok(verifySession(live), 'сессия с прежним паролем снова действительна');
  ok(checkPassword(PASSWORD) && !checkPassword(PASSWORD + ' ') && !checkPassword(''), 'проверка пароля');
  process.env.ADMIN_PASSWORD = 'short';
  ok(!checkPassword('short'), 'пароль короче 8 символов не должен работать');
  process.env.ADMIN_PASSWORD = prev;
}

/* ============================================================
   2. Пути файлов, которые может менять админка
   ============================================================ */
{
  const yes = ['src/assets/photos/facade.webp', 'src/assets/photos/hero.png', 'src/assets/photos/doctors/aliyeva-nigora.webp',
    'src/assets/photos/service-implantation.webp', 'src/assets/photos/service-whitening.jpg',
    'src/assets/videos/video-1.mp4', 'src/assets/videos/video-4.webm', 'src/assets/videos/video-2.mobile.mp4',
    'src/assets/videos/video-3.webp', 'src/assets/docs/license.pdf', 'src/assets/docs/info.jpg'];
  const no = ['api/admin.js', 'src/app.js', 'package.json', 'vercel.json', 'src/assets/photos/facade.js', 'src/assets/photos/../app.js',
    'src/assets/videos/video-5.mp4', 'src/assets/videos/video-1.exe', 'src/assets/docs/privacy.pdf', 'src/assets/photos/doctors/Bad_Slug.webp',
    'content/site.json', 'src/assets/photos/doctors/x/y.webp', '/src/assets/photos/facade.webp'];
  yes.forEach((p) => ok(!!classifyPath(p) && !classifyPath(p).deleteOnly, `путь должен быть разрешён: ${p}`));
  no.forEach((p) => ok(!classifyPath(p) || classifyPath(p).deleteOnly, `путь должен быть запрещён: ${p}`));
  ok(classifyPath('src/assets/photos/doctor-1.jpg')?.deleteOnly === true, 'старое место фото врача — только удаление');
  ok(classifyPath('src/assets/photos/service-surgery.webp')?.kind === 'photo', 'фото карточки услуги — обычное место под фото');
  ok(classifyPath('src/assets/photos/service-cosmetology.webp')?.kind !== 'photo', 'фото несуществующей услуги не должно приниматься как место под фото');
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom0000000000000000')]);
  ok(sniffOk('image', png) && !sniffOk('video', png) && sniffOk('video', mp4) && !sniffOk('image', mp4), 'распознавание типа по первым байтам');
  ok(sniffOk('doc', Buffer.from('%PDF-1.7 aaaaaaaaaa')) && !sniffOk('doc', Buffer.from('<html>aaaaaaaaaaaa')), 'распознавание PDF');
}

/* ============================================================
   3. Вход, защита запросов
   ============================================================ */
let cookie = '';
{
  let r = await call({ op: 'status' });
  ok(r.status === 200 && r.json.configured.password && r.json.configured.github && !r.json.configured.telegram && r.json.configured.amocrm === false && !r.json.authed, 'status: ' + JSON.stringify(r.json));

  r = await call({ op: 'state' });
  ok(r.status === 401, `state без входа: ожидался 401, получили ${r.status}`);

  r = await call({ op: 'login', method: 'POST', body: { password: 'wrong password' }, headers: { 'x-test-ip': '10.1.1.1' } });
  ok(r.status === 401 && r.json.error === 'wrong_password', 'неверный пароль: ' + r.status);
  for (let i = 0; i < 4; i++) await call({ op: 'login', method: 'POST', body: { password: 'nope' }, headers: { 'x-test-ip': '10.1.1.1' } });
  r = await call({ op: 'login', method: 'POST', body: { password: PASSWORD }, headers: { 'x-test-ip': '10.1.1.1' } });
  ok(r.status === 429, `после 5 ошибок вход должен блокироваться, получили ${r.status}`);

  r = await call({ op: 'login', method: 'POST', body: { password: PASSWORD } });
  const setCookie = r.headers['set-cookie'] || '';
  ok(r.status === 200 && /umid_admin=v1\./.test(setCookie), 'вход: нет cookie');
  ok(/HttpOnly/.test(setCookie) && /SameSite=Strict/.test(setCookie) && /Path=\/api\/admin/.test(setCookie), 'cookie без нужных флагов: ' + setCookie);
  ok(!/Secure/.test(setCookie), 'по http cookie не должна быть Secure');
  const httpsLogin = await call({ op: 'login', method: 'POST', body: { password: PASSWORD }, headers: { 'x-forwarded-proto': 'https' } });
  ok(/; Secure/.test(httpsLogin.headers['set-cookie'] || ''), 'по https cookie должна быть Secure');
  cookie = setCookie.split(';')[0];

  r = await call({ op: 'state', cookie, headers: { 'x-admin-request': '' } });
  ok(r.status === 400, `без заголовка X-Admin-Request: ожидался 400, получили ${r.status}`);
  r = await call({ op: 'state', cookie, headers: { origin: 'https://evil.test' } });
  ok(r.status === 403, `чужой Origin: ожидался 403, получили ${r.status}`);
  r = await call({ op: 'publish', cookie });
  ok(r.status === 405, `publish через GET: ожидался 405, получили ${r.status}`);
  r = await call({ op: 'nope', cookie });
  ok(r.status === 404, `неизвестная операция: ожидался 404, получили ${r.status}`);
}

/* ============================================================
   4. Состояние из GitHub
   ============================================================ */
let state, heroPhoto;
{
  const r = await call({ op: 'state', cookie });
  state = r.json;
  ok(r.status === 200 && state.content && state.contentSha && state.head === gh.head(), 'state: ' + r.status);
  ok(state.content.contacts.phone === '+998 95 604 70 10', 'state: данные сайта не прочитаны');
  heroPhoto = Object.keys(state.files).find((p) => p.startsWith('src/assets/photos/hero.'));
  ok(state.files['src/assets/videos/video-1.mp4'] && heroPhoto, 'state: нет файлов медиа');
  ok(!state.files['src/app.js'] && !state.files['package.json'], 'state: в список попали файлы кода');
  ok(state.chunkBytes === CHUNK_BYTES, 'state: размер куска');
}

/* ============================================================
   5. Загрузка файлов
   ============================================================ */
const PNG = readFileSync(join(root, 'src/assets/img/logo-mark.png'));
let photoSha, videoChunks = [];
{
  let r = await call({ op: 'upload', method: 'POST', cookie, params: { kind: 'image', index: '0' }, raw: PNG });
  photoSha = r.json && r.json.sha;
  ok(r.status === 200 && photoSha === gitBlobSha(PNG) && gh.hasBlob(photoSha), 'загрузка фото: ' + JSON.stringify(r.json));

  r = await call({ op: 'upload', method: 'POST', cookie, params: { kind: 'image', index: '0' }, raw: Buffer.from('<?php echo 1; ?>'.repeat(4)) });
  ok(r.status === 415, `не-картинка как фото: ожидался 415, получили ${r.status}`);

  r = await call({ op: 'upload', method: 'POST', cookie, params: { kind: 'video', index: '0' }, raw: Buffer.alloc(CHUNK_BYTES + 1, 1) });
  ok(r.status === 413, `слишком большой кусок: ожидался 413, получили ${r.status}`);

  /* «Видео» из трёх кусков: начало как у MP4 */
  const video = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypisom'), Buffer.alloc(CHUNK_BYTES * 2 + 1000, 7)]);
  for (let i = 0, n = 0; i < video.length; i += CHUNK_BYTES, n++) {
    const part = video.subarray(i, i + CHUNK_BYTES);
    r = await call({ op: 'upload', method: 'POST', cookie, params: { kind: 'video', index: String(n) }, raw: part });
    videoChunks.push(r.json.sha);
  }
  ok(videoChunks.length === 3 && videoChunks.every(Boolean), 'видео: куски не загрузились');
  var VIDEO = video; /* eslint-disable-line no-var */
}

/* ============================================================
   6. Публикация
   ============================================================ */
const codeBefore = gh.files()['src/app.js'];
{
  const content = structuredClone(state.content);
  content.contacts.phone = '+998 90 111 22 33';
  content.socials.instagram = '@umid.medical';
  content.doctors.push({ slug: 'xayrulloyev-islom', name: { ru: 'Хайруллоев Ислом', latin: 'Xayrulloyev Islom' }, specialty: 'therapy', since: 2014, langs: ['ru', 'uz'] });
  const r = await call({
    op: 'publish', method: 'POST', cookie, body: {
      baseContentSha: state.contentSha,
      content,
      message: 'контакты, врачи (+1), фото, видео',
      files: [
        { path: 'src/assets/photos/facade.webp', chunks: [photoSha] },
        { path: 'src/assets/photos/doctors/xayrulloyev-islom.webp', chunks: [photoSha] },
        { path: 'src/assets/videos/video-2.mp4', chunks: videoChunks },
        { path: heroPhoto, delete: true },
        { path: 'src/assets/docs/license.pdf', delete: true }        /* такого нет — просто пропускается */
      ]
    }
  });
  ok(r.status === 200 && r.json.commit && gh.head() === r.json.commit, 'публикация: ' + JSON.stringify(r.json));
  const files = gh.files();
  const saved = JSON.parse(files['content/site.json'].toString('utf8'));
  ok(saved.contacts.phone === '+998 90 111 22 33' && saved.socials.instagram === 'https://www.instagram.com/umid.medical/', 'публикация: данные не сохранились/не нормализованы');
  ok(saved.doctors.length === content.doctors.length && saved.doctors.at(-1).slug === 'xayrulloyev-islom' && saved.doctors.at(-1).visible === true && saved.updatedAt, 'публикация: врач или updatedAt');
  ok(files['src/assets/photos/facade.webp'] && files['src/assets/photos/facade.webp'].equals(PNG), 'публикация: фото не попало в коммит');
  ok(files['src/assets/videos/video-2.mp4'] && files['src/assets/videos/video-2.mp4'].equals(VIDEO), 'публикация: видео из кусков собрано неверно');
  ok(!files[heroPhoto], 'публикация: удаление файла не сработало');
  ok(files['src/app.js'].equals(codeBefore), 'публикация: код сайта изменился');
  ok(/^Админка: контакты/.test(gh.commit(gh.head()).message), 'сообщение коммита: ' + gh.commit(gh.head()).message);
  state = (await call({ op: 'state', cookie })).json;
}

/* Неверные данные и пути */
{
  let r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: state.contentSha, content: { ...state.content, contacts: { ...state.content.contacts, phone: '' } } } });
  ok(r.status === 400 && r.json.error === 'invalid_content' && r.json.errors.some((e) => e.path === 'contacts.phone'), 'пустой телефон должен отклоняться: ' + r.status);
  for (const path of ['api/admin.js', 'src/assets/photos/../../api/admin.js', 'vercel.json', 'src/assets/photos/doctor-1.jpg']) {
    r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: state.contentSha, content: state.content, files: [{ path, chunks: [photoSha] }] } });
    ok(r.status === 400, `запись в ${path} должна быть запрещена, получили ${r.status}`);
  }
  r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: state.contentSha, content: state.content, files: [{ path: 'src/assets/photos/team.webp', chunks: ['0'.repeat(40)] }] } });
  ok(r.status === 502 && r.json.error === 'github_conflict', `несуществующий кусок: ожидался 502/github_conflict, получили ${r.status} ${r.json && r.json.error}`);
}

/* Конфликт: данные изменились в другом окне */
{
  const head = gh.head();
  const r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: 'f'.repeat(40), content: state.content } });
  ok(r.status === 409 && r.json.error === 'conflict' && r.json.currentContentSha === state.contentSha, 'конфликт: ' + r.status);
  ok(gh.head() === head, 'при конфликте ветка не должна двигаться');
  const forced = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: 'f'.repeat(40), content: state.content, force: true } });
  ok(forced.status === 200 && gh.head() === forced.json.commit, 'force-публикация после конфликта');
  state = (await call({ op: 'state', cookie })).json;
}

/* Гонка: пока строился коммит, кто-то запушил код */
{
  const other = { sha: null };
  gh.onNextRefUpdate(() => { other.sha = gh.pushOther('src/app.js', '/* чужое изменение */', 'Код: правка'); });
  const content = structuredClone(state.content);
  content.prices = { caries: 250000 };
  const r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: state.contentSha, content, message: 'цены' } });
  ok(r.status === 200 && r.json.parent === other.sha && gh.head() === r.json.commit, 'гонка: коммит должен лечь поверх чужого');
  ok(gh.files()['src/app.js'].toString() === '/* чужое изменение */', 'гонка: чужое изменение потерялось');
  ok(JSON.parse(gh.files()['content/site.json']).prices.caries === 250000, 'гонка: наши данные потерялись');
  state = (await call({ op: 'state', cookie })).json;
}

/* ============================================================
   7. История и возврат версии
   ============================================================ */
{
  let r = await call({ op: 'history', cookie });
  ok(r.status === 200 && r.json.items.length >= 3 && r.json.items[0].message === 'Админка: цены', 'история: ' + JSON.stringify(r.json.items && r.json.items.map((x) => x.message)));
  const first = r.json.items.find((x) => /контакты/.test(x.message));
  const codeNow = gh.files()['src/app.js'];
  r = await call({ op: 'restore', method: 'POST', cookie, body: { sha: first.sha } });
  ok(r.status === 200 && r.json.commit === gh.head(), 'возврат версии: ' + JSON.stringify(r.json));
  const files = gh.files();
  const saved = JSON.parse(files['content/site.json']);
  ok(!saved.prices.caries, 'возврат: цены должны вернуться к пустым');
  ok(saved.contacts.phone === '+998 90 111 22 33', 'возврат: данные той версии');
  ok(files['src/app.js'].equals(codeNow), 'возврат не должен трогать код');
  ok(/^Админка: возврат к версии от/.test(gh.commit(gh.head()).message), 'возврат: сообщение коммита');
  r = await call({ op: 'restore', method: 'POST', cookie, body: { sha: 'a'.repeat(40) } });
  ok(r.status === 502 || r.status === 400, `возврат к чужому коммиту должен отклоняться, получили ${r.status}`);
  state = (await call({ op: 'state', cookie })).json;
}

/* ============================================================
   8. Статус сборки, файлы для превью, ошибки GitHub, Telegram
   ============================================================ */
{
  const head = gh.head();
  let r = await call({ op: 'deploy', cookie, params: { sha: head } });
  ok(r.status === 200 && r.json.state === 'unknown', 'статус без данных Vercel: ' + JSON.stringify(r.json));
  gh.setStatus(head, [{ context: 'Vercel', state: 'pending', target_url: 'https://vercel.com/x' }]);
  r = await call({ op: 'deploy', cookie, params: { sha: head } });
  ok(r.json.state === 'pending', 'статус pending');
  gh.setStatus(head, [{ context: 'Vercel', state: 'failure', target_url: 'https://vercel.com/x', description: 'Build failed' }]);
  r = await call({ op: 'deploy', cookie, params: { sha: head } });
  ok(r.json.state === 'failure' && r.json.url === 'https://vercel.com/x', 'статус failure');
  gh.failNext('GET', /\/status$/, 403, 'Resource not accessible by personal access token');
  r = await call({ op: 'deploy', cookie, params: { sha: head } });
  ok(r.status === 200 && r.json.state === 'unknown', 'нет права на статусы → unknown');

  const fileSha = state.files['src/assets/photos/facade.webp'].sha;
  r = await call({ op: 'file', cookie, params: { path: 'src/assets/photos/facade.webp', sha: fileSha }, headers: { 'x-admin-request': '' } });
  ok(r.status === 200 && r.headers['content-type'] === 'image/webp' && r.body.equals(PNG), 'файл для превью');
  r = await call({ op: 'file', cookie, params: { path: 'src/app.js', sha: fileSha } });
  ok(r.status === 400, 'чтение файла кода через превью должно быть запрещено');
  r = await call({ op: 'file', params: { path: 'src/assets/photos/facade.webp', sha: fileSha } });
  ok(r.status === 401, 'превью без входа должно быть закрыто');

  gh.failNext('GET', /\/git\/ref\//, 401, 'Bad credentials');
  r = await call({ op: 'state', cookie });
  ok(r.status === 502 && r.json.error === 'github_auth' && /токен/.test(r.json.message), 'неверный токен: ' + JSON.stringify(r.json));
  gh.failNext('PATCH', /\/git\/refs\//, 422, 'Protected branch update failed for refs/heads/main.');
  r = await call({ op: 'publish', method: 'POST', cookie, body: { baseContentSha: state.contentSha, content: state.content } });
  ok(r.status === 502 && r.json.error === 'github_protected' && /защищена/.test(r.json.message), 'защищённая ветка: ' + JSON.stringify(r.json));
  gh.failNext('GET', /\/git\/ref\//, 403, 'API rate limit exceeded');
  r = await call({ op: 'state', cookie });
  ok(r.json.error === 'github_rate_limit', 'лимит запросов GitHub');

  const token = process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_TOKEN;
  r = await call({ op: 'state', cookie });
  ok(r.status === 503 && r.json.error === 'github_not_configured', 'без GITHUB_TOKEN: ' + r.status);
  process.env.GITHUB_TOKEN = token;

  r = await call({ op: 'telegram', method: 'POST', cookie, body: {} });
  ok(r.status === 503 && r.json.error === 'telegram_not_configured', 'Telegram без переменных: ' + r.status);
  process.env.TELEGRAM_BOT_TOKEN = 'tg-token';
  process.env.TELEGRAM_CHAT_ID = '-100';
  const sent = [];
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://api.telegram.org/')) { sent.push({ url: String(url), body: JSON.parse(init.body) }); return new Response(JSON.stringify({ ok: true }), { status: 200 }); }
    return prevFetch(url, init);
  };
  r = await call({ op: 'telegram', method: 'POST', cookie, body: {} });
  ok(r.status === 200 && sent.length === 1 && sent[0].body.chat_id === '-100' && /Проверка из админки/.test(sent[0].body.text), 'тест Telegram');
  globalThis.fetch = prevFetch;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;

  /* amoCRM: проверка подключения ничего не создаёт, только читает аккаунт и воронки */
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 503 && r.json.error === 'amocrm_not_configured', 'amoCRM без переменных: ' + r.status);
  r = await call({ op: 'amocrm', method: 'POST', body: {} });
  ok(r.status === 401, 'amoCRM без входа: ' + r.status);
  process.env.AMOCRM_DOMAIN = 'umid-test';
  process.env.AMOCRM_TOKEN = 'amo-token';
  const amoCalls = [];
  let amoStatus = 200;
  const pipelines = { _embedded: { pipelines: [
    { id: 11, name: 'Продажи', is_main: false, _embedded: { statuses: [{ id: 1101, name: 'Новые', sort: 10, type: 0 }] } },
    { id: 22, name: 'Воронка', is_main: true, _embedded: { statuses: [
      { id: 143, name: 'Закрыто и не реализовано', sort: 10000, type: 0 },
      { id: 2202, name: 'Записан', sort: 20, type: 0 },
      { id: 2200, name: 'Неразобранное', sort: 0, type: 1 },
      { id: 2201, name: 'Первичный контакт', sort: 10, type: 0 },
      { id: 142, name: 'Успешно реализовано', sort: 10000, type: 0 }
    ] } }
  ] } };
  const prevFetch2 = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://umid-test.amocrm.ru/')) {
      const path = new URL(url).pathname;
      amoCalls.push({ path, method: init.method || 'GET', auth: init.headers.Authorization });
      if (amoStatus !== 200) return new Response(JSON.stringify({ title: 'Unauthorized', status: amoStatus }), { status: amoStatus });
      if (path === '/api/v4/account') return new Response(JSON.stringify({ id: 1, name: 'Umid Medical' }), { status: 200 });
      if (path === '/api/v4/leads/pipelines') return new Response(JSON.stringify(pipelines), { status: 200 });
      /* Поля сделок: часть полей меток и поле «Страница входа» */
      if (path === '/api/v4/leads/custom_fields') return new Response(JSON.stringify({ _embedded: { custom_fields: [
        { id: 101, name: 'utm_source', type: 'tracking_data', code: 'UTM_SOURCE' },
        { id: 102, name: 'utm_medium', type: 'tracking_data', code: 'UTM_MEDIUM' },
        { id: 106, name: 'gclid', type: 'tracking_data', code: 'GCLID' },
        { id: 200, name: 'Страница входа', type: 'url', code: null }
      ] } }), { status: 200 });
      return new Response('{}', { status: 404 });
    }
    return prevFetch2(url, init);
  };
  r = await call({ op: 'status' });
  ok(r.json.configured.amocrm === true, 'status: amoCRM настроен');
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 200 && r.json.account === 'Umid Medical' && r.json.domain === 'umid-test.amocrm.ru' && r.json.pipeline === 'Воронка' && r.json.status === 'Первичный контакт', 'проверка amoCRM: ' + JSON.stringify(r.json));
  ok(amoCalls.length === 3 && amoCalls.every((c) => c.method === 'GET' && c.auth === 'Bearer amo-token'), 'проверка amoCRM только читает: ' + JSON.stringify(amoCalls));
  const marks = r.json.marks || {};
  ok(String(marks.found) === 'utm_source,utm_medium,gclid' && String(marks.missing) === 'utm_campaign,utm_content,utm_term,yclid,ClientID Метрики' && marks.landing === 'Страница входа', 'amoCRM: поля для меток рекламы ' + JSON.stringify(marks));
  const main = r.json.pipelines && r.json.pipelines.find((p) => p.id === 22);
  ok(main && main.main && main.statuses.map((s) => s.id).join() === '2201,2202', 'amoCRM: этапы основной воронки ' + JSON.stringify(r.json.pipelines));
  process.env.AMOCRM_PIPELINE_ID = '11';
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 200 && r.json.pipeline === 'Продажи' && r.json.status === 'Новые', 'amoCRM: своя воронка ' + JSON.stringify(r.json));
  process.env.AMOCRM_STATUS_ID = '999';
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 502 && /AMOCRM_STATUS_ID/.test(r.json.message), 'amoCRM: нет такого этапа ' + JSON.stringify(r.json));
  delete process.env.AMOCRM_PIPELINE_ID;
  delete process.env.AMOCRM_STATUS_ID;
  amoStatus = 401;
  const quietErr = console.error;
  console.error = () => {};
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  console.error = quietErr;
  ok(r.status === 502 && r.json.error === 'amocrm_failed' && /токен/.test(r.json.message) && !/amo-token/.test(JSON.stringify(r.json)), 'amoCRM неверный токен: ' + JSON.stringify(r.json));

  /* Разбор причины 401: что вставлено вместо токена (сам токен в ответ не попадает) */
  let whoami = { status: 404, body: {} };
  const whoCalls = [];
  const prevFetch3 = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (/^https:\/\/www\.(amocrm\.ru|kommo\.com)\/oauth2\/account\/subdomain$/.test(String(url))) {
      whoCalls.push({ url: String(url), auth: init.headers.Authorization });
      return new Response(JSON.stringify(whoami.body), { status: whoami.status });
    }
    return prevFetch3(url, init);
  };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const jwt = (payload) => `${b64({ typ: 'JWT', alg: 'RS256' })}.${b64(payload)}.c2lnbmF0dXJl`;
  const future = Math.floor(Date.now() / 1000) + 86400 * 365;
  const explain = async (token) => {
    process.env.AMOCRM_TOKEN = token;
    console.error = () => {};
    const res = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
    console.error = quietErr;
    const text = JSON.stringify(res.json);
    ok(res.status === 502 && !text.includes(token.trim().replace(/^"|"$/g, '').slice(0, 24)), 'amoCRM: в ответе админки виден токен ' + text);
    return (res.json && res.json.message) || '';
  };
  let m = await explain('123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw');
  ok(/токен Telegram-бота/.test(m), 'amoCRM: токен бота ' + m);
  m = await explain('def50200' + 'a1b2c3d4'.repeat(80));
  ok(/Код авторизации/.test(m), 'amoCRM: код авторизации ' + m);
  m = await explain('86b8b3c5-a4cd-4bc0-bc2c-b4cd8c2a9b7e');
  ok(/ID интеграции/.test(m), 'amoCRM: ID интеграции ' + m);
  m = await explain('fNTdxXwRPnn7ILnxm3wqUi4TkjZSDBrxR9yglCQ4RgETgxiVzVzKV2B4Kp3nyhFC');
  ok(/Секретный ключ/.test(m), 'amoCRM: секретный ключ ' + m);
  m = await explain('short-token');
  ok(/11 симв/.test(m), 'amoCRM: короткий токен ' + m);
  m = await explain(jwt({ exp: 1600000000, base_domain: 'amocrm.ru', scopes: ['crm'] }));
  ok(/закончился 13\.09\.2020/.test(m), 'amoCRM: истёкший токен ' + m);
  m = await explain(jwt({ exp: future, base_domain: 'amocrm.ru', scopes: ['notifications'] }));
  ok(/нет доступа к данным аккаунта/.test(m), 'amoCRM: токен без доступа к сделкам ' + m);
  whoami = { status: 200, body: { id: 1, subdomain: 'umidclinic', domain: 'umidclinic.amocrm.ru', top_level_domain: 'ru' } };
  const good = jwt({ exp: future, base_domain: 'amocrm.ru', scopes: ['crm', 'notifications'] });
  m = await explain(good);
  ok(/выдан для аккаунта umidclinic\.amocrm\.ru/.test(m) && /umid-test\.amocrm\.ru/.test(m), 'amoCRM: токен другого аккаунта ' + m);
  ok(whoCalls.length && whoCalls.at(-1).url === 'https://www.amocrm.ru/oauth2/account/subdomain' && whoCalls.at(-1).auth === `Bearer ${good}`, 'amoCRM: запрос владельца токена ' + JSON.stringify(whoCalls.at(-1)));
  whoami = { status: 404, body: {} };
  m = await explain(jwt({ exp: future, base_domain: 'kommo.com', scopes: ['crm'] }));
  ok(/на kommo\.com/.test(m) && whoCalls.at(-1).url.startsWith('https://www.kommo.com/'), 'amoCRM: аккаунт на kommo.com ' + m);
  whoami = { status: 401, body: {} };
  m = await explain(good);
  ok(/не принял токен для аккаунта umid-test\.amocrm\.ru/.test(m) && /Ответ amoCRM: 401/.test(m), 'amoCRM: токен отозван ' + m);
  globalThis.fetch = prevFetch3;

  /* Кавычки, «Bearer», пробелы и перенос строки вокруг и внутри токена не мешают */
  amoStatus = 200;
  amoCalls.length = 0;
  process.env.AMOCRM_TOKEN = '  "Bearer amo-\n token"  ';
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 200 && amoCalls.length && amoCalls.every((c) => c.auth === 'Bearer amo-token'), 'amoCRM: токен с кавычками и пробелами ' + JSON.stringify(amoCalls.map((c) => c.auth)));
  process.env.AMOCRM_DOMAIN = 'https://www.umid-test.amocrm.ru/';
  r = await call({ op: 'amocrm', method: 'POST', cookie, body: {} });
  ok(r.status === 200 && r.json.domain === 'umid-test.amocrm.ru', 'amoCRM: адрес с www ' + JSON.stringify(r.json));
  globalThis.fetch = prevFetch2;
  delete process.env.AMOCRM_DOMAIN;
  delete process.env.AMOCRM_TOKEN;

  r = await call({ op: 'logout', method: 'POST', cookie });
  ok(/Max-Age=0/.test(r.headers['set-cookie'] || ''), 'выход: cookie не удалена');
}

/* ============================================================
   9. Проверка данных: сохранённый админкой файл проходит сборку
   ============================================================ */
{
  const saved = JSON.parse(gh.files()['content/site.json']);
  const again = validateContent(saved);
  ok(again.ok && JSON.stringify(again.value) === JSON.stringify(saved), 'сохранённые данные должны проходить проверку без изменений');

  /* «Главное на фото» для карточек услуг */
  const svc = validateContent({ ...saved, photos: { 'service-therapy': { pos: '30% 40%' } } });
  ok(svc.ok && svc.value.photos['service-therapy'].pos === '30% 40%', 'фокус фото карточки услуги должен сохраняться');
  ok(!validateContent({ ...saved, photos: { 'service-cosmetology': { pos: '50% 50%' } } }).ok, 'фокус фото несуществующей услуги должен отклоняться');

  /* Форма отзыва (src/admin/js/views/reviews.js) показывает ошибки под полями по этим путям */
  const paths = validateContent({ reviews: [{ author: '', rating: 5, text: '', date: '2026-02-30', url: 'https://maps.google.com/abc def' }] })
    .errors.map((e) => e.path).filter((p) => p.startsWith('reviews.'));
  ok(paths.join() === 'reviews.0.author,reviews.0.text,reviews.0.date,reviews.0.url', `ошибки отзыва должны указывать на своё поле, а пришло: ${paths}`);
}

globalThis.fetch = realFetch;
console.log(`Админка (сервер): ${checks} проверок`);
if (errors.length) {
  console.log(`\n❌ ОШИБОК: ${errors.length}`);
  errors.forEach((e) => console.log(' -', e));
  process.exit(1);
}
console.log('✅ Все проверки пройдены');
