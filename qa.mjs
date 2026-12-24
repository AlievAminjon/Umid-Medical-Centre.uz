/* ============================================================
   QA: как сайт работает в браузере (jsdom) и как api/booking.js
   принимает заявки. Адреса и готовый HTML всех страниц проверяет
   tests/pages.test.mjs, общие функции — в tests/site.mjs.
   Запуск: npm run qa (после npm run build)
   ============================================================ */
import { readFileSync, existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import bookingHandler, { cleanAttribution, sourceLine } from './api/booking.js';
import { normalizePhone, amoBase, resetAmoFieldsCache } from './server/amocrm.js';
import { DICT } from './src/i18n/index.js';
import { state, i18n, setPathMode } from './src/lib/core.js';
import { SERVICES } from './src/data/clinic.js';
import { bookingModal, bookingForm, successView } from './src/components/booking.js';
import { SITE, LANGS, fail, wait, boot, go, click, visibleText, jsonLd, checkPage, report } from './tests/site.mjs';

const content = JSON.parse(readFileSync(new URL('./content/site.json', import.meta.url), 'utf8'));

/* ============================================================
   1. Словари: одинаковые ключи на всех языках. Окно записи и экран
   успеха рисует только браузер — здесь проверяем, что и для них
   есть все тексты (страницы проверяет сборка).
   ============================================================ */
{
  /* Формы слов «год» и «отзыв» у каждого языка свои */
  const keysOf = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => keysOf(x, `${p}.${k}`)) : [p.slice(1)]).filter((k) => !/^(doctors\.years|reviews\.count)\./.test(k));
  const base = keysOf(DICT.ru);
  setPathMode(true);
  for (const l of LANGS) {
    const own = keysOf(DICT[l]);
    const diff = [...base.filter((k) => !own.includes(k)), ...own.filter((k) => !base.includes(k))];
    if (diff.length) fail(`I18N ${l}: ключи отличаются от русских: ${diff.slice(0, 5)}`);
    state.lang = l;
    i18n.onMissing = (key) => fail(`I18N ${l}: нет текста ${key}`);
    bookingModal();
    bookingForm();
    for (const { slug } of SERVICES) for (const time of ['', 'morning', 'day', 'evening', 'night']) successView({ name: 'Тест', phone: '1', service: slug, date: '', time, comment: '' }, {});
  }
}

/* ============================================================
   2. Первая страница визита и несуществующие адреса
   ============================================================ */
const win = await boot(SITE + '/ru');
if (win.location.pathname !== '/ru') fail(`BOOT /ru → ${win.location.pathname}`);
if (!win.document.querySelector('#view > *').fromServer) fail('ПЕРВАЯ СТРАНИЦА нарисована заново, а должна ожить готовая');
if (win.document.querySelector('#home-booking-form [type="submit"]').disabled) fail('ФОРМА: кнопка готовой страницы не включилась');
checkPage(win, '/ru', { expectCanonical: SITE + '/ru' });

for (const path of ['/ru/nonexistent', '/ru/services/unknown-service', '/ru/about/extra', '/en/doctors/doctor-1/x']) {
  await go(win, path);
  checkPage(win, path, { missing: true });
  /* Хостинг отдаёт 404.html на русском — на другом языке скрипт рисует страницу заново */
  const w = await boot(SITE + path);
  checkPage(w, 'direct ' + path, { missing: true });
  if (w.document.documentElement.lang !== path.split('/')[1] || w.location.pathname !== path) fail(`404 at ${path}: ${w.document.documentElement.lang} ${w.location.pathname}`);
  w.close();
}

/* ============================================================
   3. Навигация в режиме путей: клик по ссылке, язык, «назад»
   ============================================================ */
{
  let doc = await go(win, '/ru');
  click(win, doc.querySelector('.nav__link[href="/ru/prices"]') || doc.querySelector('a[href="/ru/prices"]'));
  await wait();
  if (win.location.pathname !== '/ru/prices') fail(`LINK CLICK: ожидался /ru/prices, получили ${win.location.pathname}`);
  if (!win.document.getElementById('price-search')) fail('LINK CLICK: страница цен не отрисовалась');

  win.history.back();
  await wait(80);
  if (win.location.pathname !== '/ru') fail(`HISTORY BACK: ожидался /ru, получили ${win.location.pathname}`);
  if (win.document.getElementById('price-search')) fail('HISTORY BACK: осталась страница цен');

  /* Якорь «к содержимому» не должен ломать маршрут */
  doc = await go(win, '/ru/about');
  win.location.hash = '#view';
  await wait();
  if (win.location.pathname !== '/ru/about' || !win.document.querySelector('link[rel="canonical"]').href.endsWith('/ru/about')) fail('SKIP LINK #view сломал маршрут');
}

/* ============================================================
   4. Прямые заходы по адресу
   ============================================================ */
{
  const w = await boot(SITE + '/de/services/therapy');
  checkPage(w, 'deep /de/services/therapy', { expectCanonical: SITE + '/de/services/therapy' });
  if (w.document.documentElement.lang !== 'de' || !w.document.querySelector('#view > *').fromServer) fail('DEEP LINK: страница не та или нарисована заново');
  w.close();
}
/* Корень сайта и /index.html открывают язык браузера (в jsdom — английский) */
for (const from of ['/', '/index.html']) {
  const w = await boot(SITE + from);
  if (w.location.pathname !== '/en') fail(`ROOT ${from}: ожидался /en, получили ${w.location.pathname}`);
  w.close();
}
/* Адрес без языка: сервер отвечает 404.html, скрипт открывает страницу на языке посетителя */
{
  const w = await boot(SITE + '/services/therapy?utm_source=test');
  if (w.location.pathname + w.location.search !== '/en/services/therapy?utm_source=test') fail(`АДРЕС БЕЗ ЯЗЫКА: ${w.location.href}`);
  checkPage(w, '/services/therapy', { expectCanonical: SITE + '/en/services/therapy' });
  w.close();
}
/* Со дня сборки сменился год — страница обновляется сама: от года зависят стаж врачей и подвал */
{
  const w = await boot(SITE + '/ru/about', { before: (window) => {
    const Now = window.Date;
    window.Date = class extends Now { getFullYear() { return super.getFullYear() + 1; } };
  } });
  if (w.document.querySelector('#view > *').fromServer) fail('НОВЫЙ ГОД: страница осталась прошлогодней');
  if (!visibleText(w.document).includes(`© ${new Date().getFullYear() + 1}`)) fail('НОВЫЙ ГОД: в подвале прошлый год');
  w.close();
}

/* ============================================================
   5. Старые хеш-ссылки /#/ru/... → путь
   ============================================================ */
const { slug: someDoctor } = content.doctors.find((d) => d.visible !== false);
for (const [from, to] of [['/#/en/prices', '/en/prices'], ['/#/fr/', '/fr'], ['/#/uz/services/therapy', '/uz/services/therapy'], [`/#/de/doctors/${someDoctor}/`, `/de/doctors/${someDoctor}`]]) {
  const w = await boot(SITE + from);
  if (w.location.pathname !== to || w.location.hash !== '') fail(`LEGACY ${from}: получили ${w.location.pathname}${w.location.hash}, ожидался ${to}`);
  checkPage(w, 'legacy ' + from, { expectCanonical: SITE + to });
  w.close();
}
{
  /* Старую ссылку вставили в адресную строку на уже открытом сайте */
  win.location.hash = '#/es/contacts';
  await wait(200);
  if (win.location.pathname !== '/es/contacts' || win.location.hash) fail(`LEGACY HASHCHANGE: ${win.location.pathname}${win.location.hash}`);
}

/* ============================================================
   6. Хеш-режим при открытии файла с диска (file://)
   ============================================================ */
{
  const w = await boot('file:///tmp/umid/index.html#/fr/contacts');
  if (w.location.hash !== '#/fr/contacts') fail(`FILE MODE: адрес изменился на ${w.location.href}`);
  checkPage(w, 'file #/fr/contacts', { expectCanonical: SITE + '/fr/contacts', pathMode: false });
  const link = w.document.querySelector('.nav__link');
  if (!link || !link.getAttribute('href').startsWith('#/fr')) fail(`FILE MODE: ссылки не хешевые (${link && link.getAttribute('href')})`);
  w.location.hash = '#/fr/prices';
  await wait();
  if (!w.document.getElementById('price-search')) fail('FILE MODE: переход по хешу не сработал');
  /* Якорь «к содержимому» в хеш-режиме не уводит со страницы */
  w.location.hash = '#view';
  await wait();
  if (!w.document.getElementById('price-search')) fail('FILE MODE: якорь #view сменил страницу');
  w.location.hash = '#/fr/';
  await wait(260);
  const v = w.document.querySelector('[data-vslot="0"]');
  if (v && v.getAttribute('src') && !/^assets\/videos\//.test(v.getAttribute('src'))) fail(`FILE MODE: путь к видео ${v.getAttribute('src')} должен быть относительным`);
  w.close();
}

{
  /* Файл открыт сразу с якорем — показываем главную, а не пустую страницу */
  const w = await boot('file:///tmp/umid/index.html#view');
  await wait(60);
  if (!/^#\/(ru|uz|en|es|fr|de)$/.test(w.location.hash)) fail(`FILE MODE #view: адрес ${w.location.hash}`);
  checkPage(w, 'file #view', { pathMode: false });
  w.close();
}

/* ============================================================
   7. Видео первого экрана: постер сразу, файл — после загрузки страницы
   ============================================================ */
{
  /* Сначала — сразу после отрисовки главной: у <video> ещё нет src */
  const doc = await go(win, '/ru');
  const v0 = doc.querySelector('[data-vslot="0"]');
  if (v0) {
    if (v0.getAttribute('src')) fail('VIDEO: src подключён сразу при отрисовке, а должен — позже');
    if (v0.getAttribute('preload') !== 'none') fail('VIDEO: preload должен быть none до подключения');
    if (!/^\/assets\/videos\/video-1\.[0-9a-f]{8}\.poster\.webp$/.test(v0.getAttribute('poster') || '')) fail(`VIDEO: постер ${v0.getAttribute('poster')}`);
    await wait(300);
    const src = v0.getAttribute('src') || '';
    if (!/^\/assets\/videos\/video-1\.[0-9a-f]{8}\.mp4$/.test(src)) fail(`VIDEO: ожидался путь от корня /assets/videos/video-1.<хеш>.mp4, получили "${src}"`);
  } else fail('VIDEO: на главной нет проигрывателя');

  /* Телефон → облегчённая версия, если она загружена */
  const wm = await boot(SITE + '/ru', { media: { '(max-width: 767px)': true } });
  await wait(300);
  const vm = wm.document.querySelector('[data-vslot="0"]')?.getAttribute('src') || '';
  const light = existsSync(new URL('./src/assets/videos/video-1.mobile.mp4', import.meta.url)) ? 'video-1.mobile' : 'video-1';
  if (!new RegExp(`^/assets/videos/${light}\\.[0-9a-f]{8}\\.mp4$`).test(vm)) fail(`VIDEO MOBILE: ожидался ${light}, получили "${vm}"`);
  wm.close();

  /* prefers-reduced-motion и Save-Data → только постер */
  for (const [label, opts] of [['reduced-motion', { media: { '(prefers-reduced-motion: reduce)': true } }], ['save-data', { saveData: true }]]) {
    const w = await boot(SITE + '/ru', opts);
    await wait(300);
    const v = w.document.querySelector('[data-vslot="0"]');
    if (!v || v.getAttribute('src')) fail(`VIDEO ${label}: ролик подключён, а должен остаться постер`);
    /* Явное нажатие Play всё-таки запускает ролик */
    click(w, w.document.querySelector('[data-video-toggle]'));
    await wait();
    if (!v || !v.getAttribute('src')) fail(`VIDEO ${label}: Play не подключил ролик`);
    w.close();
  }
}

/* ============================================================
   8. Форма записи
   ============================================================ */
const sent = [];
let fetchMode = 'unconfigured';
win.fetch = async (url, init) => {
  sent.push({ url, body: JSON.parse(init.body) });
  if (fetchMode === 'network') throw new TypeError('Failed to fetch');
  const status = fetchMode === 'ok' ? 200 : 503;
  return { ok: status === 200, status, json: async () => ({ ok: status === 200 }) };
};

/* События формы записи в dataLayer (для GTM) */
const bookingEvents = () => (win.dataLayer || []).filter((e) => e && /^booking_/.test(e.event));
function checkBookingEvent(label, want) {
  const ev = bookingEvents().at(-1);
  if (!ev || ev.event !== want.event || ev.booking_form !== want.form || ev.booking_service !== want.service
    || Object.keys(ev).sort().join() !== 'booking_form,booking_service,event') fail(`GTM ${label}: событие ${JSON.stringify(ev)}`);
}

const ATTR_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'yclid'];
const ATTR_KEYS = [...ATTR_PARAMS, 'landing_page', 'referrer', 'landed_at', 'ym_client_id'].sort().join();
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

async function submitValid(doc, form) {
  form.elements.name.value = 'Тест';
  form.elements.phone.value = '+998 90 123 45 67';
  form.elements.consent.checked = true;
  form.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
  await wait(120);
}

{
  let doc = await go(win, '/ru');
  click(win, doc.querySelector('[data-book]'));
  await wait();
  if (doc.getElementById('booking').dataset.open !== 'true') fail('MODAL DID NOT OPEN');
  const form = doc.getElementById('booking-form');
  if (!form) fail('NO BOOKING FORM');
  if (!form.elements.website) fail('NO HONEYPOT FIELD');

  /* Валидация: пустая форма не должна отправляться */
  form.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  if (doc.querySelectorAll('#booking-form .field[data-invalid="true"]').length !== 3) fail('VALIDATION DID NOT FIRE');
  if (sent.length) fail('INVALID FORM WAS SENT');

  /* Вебвизор Метрики не записывает имя, телефон и комментарий */
  for (const n of ['name', 'phone', 'comment']) {
    const cl = form.elements[n].classList;
    if (!cl.contains('ym-disable-keys') || !cl.contains('ym-hide-content')) fail(`ВЕБВИЗОР: поле ${n} без защиты от записи`);
  }

  /* 503 (функция не настроена) → демо-сценарий */
  await submitValid(doc, form);
  checkBookingEvent('503', { event: 'booking_fallback', form: 'modal', service: '' });
  if (!doc.querySelector('.success__summary.ym-hide-content')) fail('ВЕБВИЗОР: сводка заявки с именем и телефоном не скрыта');
  const req = sent[0];
  if (!req || req.url !== '/api/booking') fail(`BOOKING: запрос ушёл не на /api/booking (${req && req.url})`);
  if (req && (req.body.name !== 'Тест' || req.body.consent !== true || req.body.website !== '' || req.body.lang !== 'ru')) fail('BOOKING: неверное тело запроса ' + JSON.stringify(req && req.body));
  /* Источник заявки (раздел 8б): все поля на месте, пустые — пустые строки.
     Заход без меток — страница входа этого визита */
  const at = req && req.body.attribution;
  if (!at || Object.keys(at).sort().join() !== ATTR_KEYS) fail('UTM: в заявке не все поля источника ' + JSON.stringify(at));
  else if (ATTR_PARAMS.some((k) => at[k] !== '') || at.landing_page !== SITE + '/ru' || at.referrer !== '' || !ISO_TIME.test(at.landed_at) || at.ym_client_id !== '') fail('UTM: заход без меток ' + JSON.stringify(at));
  if (!doc.querySelector('.success')) fail('NO SUCCESS STATE (503)');
  if (!doc.querySelector('.success [data-demo-note]')) fail('BOOKING 503: нет пометки о демо-режиме');
  click(win, doc.querySelector('.success [data-close-modal]'));
  await wait();
  if (doc.getElementById('booking').dataset.open !== 'false') fail('MODAL DID NOT CLOSE');

  /* 200 → обычный экран успеха, без демо-пометки */
  fetchMode = 'ok';
  click(win, doc.querySelector('[data-book]'));
  await wait();
  doc.getElementById('booking-form').elements.service.value = 'therapy';
  doc.getElementById('booking-form').elements.comment.value = 'Болит зуб';
  await submitValid(doc, doc.getElementById('booking-form'));
  if (!doc.querySelector('.success') || doc.querySelector('.success [data-demo-note]')) fail('BOOKING 200: должен быть успех без демо-пометки');
  checkBookingEvent('200', { event: 'booking_success', form: 'modal', service: 'therapy' });

  /* WhatsApp на экране успеха: в адресе ссылки нет данных заявки
     (аналитика пишет адреса ссылок), текст подставляется при клике */
  const wa = doc.querySelector('.success [data-wa-booking]');
  const waHref = wa ? wa.getAttribute('href') : '';
  if (!wa || /[?&]text=/.test(waHref) || /%D0%A2|90%20123/.test(waHref)) fail('WHATSAPP: в адресе ссылки данные заявки: ' + waHref);
  let opened = null;
  const realOpen = win.open;
  win.open = (u) => { opened = u; return {}; };
  const waClick = new win.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
  if (wa) wa.dispatchEvent(waClick);
  win.open = realOpen;
  if (!opened || !waClick.defaultPrevented || !opened.includes(encodeURIComponent('Тест')) || !opened.includes(encodeURIComponent('+998 90 123 45 67'))) fail('WHATSAPP: при клике не открылся чат с текстом заявки: ' + opened);
  click(win, doc.querySelector('.success [data-close-modal]'));
  await wait();

  /* Бот заполнил ловушку: сервер отвечает «ок», но заявка никуда не ушла —
     событие для рекламы не отправляем */
  const before = bookingEvents().length;
  click(win, doc.querySelector('[data-book]'));
  await wait();
  doc.getElementById('booking-form').elements.website.value = 'http://spam.example';
  await submitValid(doc, doc.getElementById('booking-form'));
  if (bookingEvents().length !== before) fail('GTM: заявка бота засчитана как booking_success');
  click(win, doc.querySelector('.success [data-close-modal]'));
  await wait();

  /* Сеть недоступна → демо-сценарий; встроенная форма на странице «Контакты» */
  fetchMode = 'network';
  doc = await go(win, '/ru/contacts');
  const inline = doc.querySelector('.bookcard form[data-booking-form]');
  if (inline) {
    await submitValid(doc, inline);
    if (!doc.querySelector('.bookcard .success [data-demo-note]')) fail('BOOKING NETWORK ERROR: нет демо-сценария во встроенной форме');
    checkBookingEvent('встроенная форма, нет сети', { event: 'booking_fallback', form: 'inline', service: '' });
  } else fail('NO INLINE BOOKING FORM on /ru/contacts');

  /* Ни имени, ни телефона, ни комментария в dataLayer */
  const layerText = JSON.stringify(win.dataLayer || []);
  if (/Тест|123 45 67|Болит/.test(layerText)) fail('GTM: персональные данные в dataLayer');

  let stored = null;
  try { stored = win.localStorage.getItem('umid.requests'); } catch { /* нет хранилища */ }
  if (stored !== null) fail('BOOKING: заявки снова сохраняются в localStorage');
}
{
  /* Старые заявки, оставшиеся от прошлой версии, удаляются при загрузке */
  const w = await boot(SITE + '/ru', { before: (window) => window.localStorage.setItem('umid.requests', '[{"name":"x","phone":"1"}]') });
  if (w.localStorage.getItem('umid.requests') !== null) fail('BOOKING: старые заявки не удалены из localStorage');
  w.close();
}

/* ============================================================
   8б. Источник заявки: UTM-метки, клики рекламы, ClientID Метрики
       (ТЗ маркетологов, src/lib/attribution.js)
   ============================================================ */
{
  const AD = '/ru?utm_source=test&utm_medium=cpc&utm_campaign=test&gclid=TEST123';
  const DAY = 24 * 60 * 60 * 1000;
  const readAttr = (w) => { try { return JSON.parse(w.localStorage.getItem('umid.attribution') || 'null'); } catch { return 'нет доступа'; } };
  const preset = (rec) => (window) => window.localStorage.setItem('umid.attribution', JSON.stringify(rec));
  /* Заявка со встроенной формы «Контакты»: тела запросов и задержка отправки */
  async function bookFrom(w, { path = '/ru/contacts', waitMs = 150, twice = false } = {}) {
    const bodies = [];
    let t0 = 0;
    w.fetch = async (url, init) => {
      bodies.push(JSON.parse(init.body));
      bodies.delay = Date.now() - t0;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    };
    const doc = await go(w, path);
    const form = doc.querySelector('.bookcard form[data-booking-form]');
    if (!form) { fail('UTM: нет встроенной формы на ' + path); return []; }
    form.elements.name.value = 'Тест';
    form.elements.phone.value = '+998 90 123 45 67';
    form.elements.comment.value = 'ТЕСТ';
    form.elements.consent.checked = true;
    t0 = Date.now();
    form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    if (twice) form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await wait(waitMs);
    return bodies;
  }

  /* Проверка из ТЗ: вход по рекламной ссылке → другая страница → заявка «ТЕСТ» */
  let w = await boot(SITE + AD, { referrer: 'https://www.google.com/' });
  let rec = readAttr(w);
  if (!rec || rec.utm_source !== 'test' || rec.utm_medium !== 'cpc' || rec.utm_campaign !== 'test' || rec.gclid !== 'TEST123' || rec.utm_term !== '' || rec.yclid !== ''
    || rec.landing_page !== SITE + AD || rec.referrer !== 'https://www.google.com/' || !(Date.now() - rec.ts < 60000)) fail('UTM: метки не сохранены при входе ' + JSON.stringify(rec));
  w.ym = (id, method, cb) => { if (id === 115249679 && method === 'getClientID') cb('1766473500123456789'); };
  let bodies = await bookFrom(w, { twice: true });
  let at = bodies[0] && bodies[0].attribution;
  if (!at || at.utm_source !== 'test' || at.utm_medium !== 'cpc' || at.utm_campaign !== 'test' || at.gclid !== 'TEST123' || at.utm_content !== '' || at.yclid !== ''
    || at.landing_page !== SITE + AD || at.referrer !== 'https://www.google.com/' || at.landed_at !== new Date(rec.ts).toISOString()
    || at.ym_client_id !== '1766473500123456789' || bodies[0].comment !== 'ТЕСТ') fail('UTM: сценарий из ТЗ ' + JSON.stringify(bodies));
  if (bodies.length !== 1) fail(`UTM: повторное нажатие отправило заявку ${bodies.length} раз(а)`);
  /* dataLayer как был: событие заявки — те же три поля, меток там нет */
  const ev = (w.dataLayer || []).filter((e) => e && /^booking_/.test(e.event)).at(-1);
  if (!ev || Object.keys(ev).sort().join() !== 'booking_form,booking_service,event') fail('UTM: изменилось событие заявки ' + JSON.stringify(ev));
  if ((w.dataLayer || []).some((e) => e && ['attribution', 'utm_source', 'gclid', 'ym_client_id', 'landing_page'].some((k) => k in e))) fail('UTM: метки попали в dataLayer');
  w.close();

  /* Новый заход с метками перезаписывает старые целиком */
  const old = { v: 1, ts: Date.now() - 5 * DAY, landing_page: SITE + '/ru?utm_source=old', referrer: '', landed_at: new Date(Date.now() - 5 * DAY).toISOString(),
    utm_source: 'old', utm_medium: 'banner', utm_campaign: 'autumn', utm_content: '', utm_term: '', gclid: '', gbraid: '', wbraid: '', yclid: '' };
  w = await boot(SITE + '/uz/prices?utm_source=yandex&yclid=777', { before: preset(old) });
  rec = readAttr(w);
  if (!rec || rec.utm_source !== 'yandex' || rec.yclid !== '777' || rec.utm_medium !== '' || rec.utm_campaign !== '' || rec.landing_page !== SITE + '/uz/prices?utm_source=yandex&yclid=777') fail('UTM: новый заход с метками не перезаписал старые ' + JSON.stringify(rec));
  w.close();

  /* Заход без меток не трогает сохранённые: в заявку уходят они и их страница входа */
  w = await boot(SITE + '/en', { before: preset(old) });
  if (!readAttr(w) || readAttr(w).utm_source !== 'old') fail('UTM: заход без меток стёр сохранённые метки');
  bodies = await bookFrom(w, { path: '/en/contacts' });
  at = bodies[0] && bodies[0].attribution;
  if (!at || at.utm_source !== 'old' || at.utm_medium !== 'banner' || at.utm_campaign !== 'autumn' || at.landing_page !== SITE + '/ru?utm_source=old' || at.landed_at !== old.landed_at) fail('UTM: в заявке нет сохранённых меток ' + JSON.stringify(at));
  w.close();

  /* Через 30 дней метки удаляются; в заявку идёт вход этого визита */
  w = await boot(SITE + '/ru/doctors', { before: preset({ ...old, ts: Date.now() - 31 * DAY }) });
  if (w.localStorage.getItem('umid.attribution') !== null) fail('UTM: метки старше 30 дней не удалены');
  bodies = await bookFrom(w);
  at = bodies[0] && bodies[0].attribution;
  if (!at || ATTR_PARAMS.some((k) => at[k] !== '') || at.landing_page !== SITE + '/ru/doctors') fail('UTM: просроченные метки ушли в заявку ' + JSON.stringify(at));
  w.close();

  /* Предпросмотр из админки — не визит пациента */
  w = await boot(SITE + '/ru?preview=1&utm_source=admin');
  if (w.localStorage.getItem('umid.attribution') !== null || w.sessionStorage.getItem('umid.visit') !== null) fail('UTM: предпросмотр из админки записал источник');
  w.close();

  /* Переход с этого же сайта — не referrer; значения чистятся и обрезаются */
  w = await boot(SITE + '/ru?utm_source=%20vk%20&utm_campaign=' + 'a'.repeat(300) + '%0Aend', { referrer: SITE + '/ru/prices' });
  rec = readAttr(w);
  if (!rec || rec.utm_source !== 'vk' || rec.utm_campaign !== 'a'.repeat(200) || rec.referrer !== '') fail('UTM: значения не очищены ' + JSON.stringify(rec && { s: rec.utm_source, c: rec.utm_campaign.length, r: rec.referrer }));
  w.close();

  /* Метрика заблокирована (колбэк не придёт) — ClientID из cookie _ym_uid, отправка не держится */
  w = await boot(SITE + '/ru');
  w.document.cookie = '_ym_uid=1766473500987654321; path=/';
  w.ym = () => {};
  bodies = await bookFrom(w, { waitMs: 800 });
  at = bodies[0] && bodies[0].attribution;
  if (!at || at.ym_client_id !== '1766473500987654321') fail('UTM: ClientID из cookie _ym_uid ' + JSON.stringify(at));
  if (!(bodies.delay < 700)) fail(`UTM: ожидание Метрики задержало заявку на ${bodies.delay} мс`);
  w.close();

  /* Метрика с ошибкой, cookie нет — ClientID пустой, заявка уходит */
  w = await boot(SITE + '/ru');
  w.ym = () => { throw new Error('ym'); };
  bodies = await bookFrom(w);
  if (bodies.length !== 1 || bodies[0]?.attribution?.ym_client_id !== '') fail('UTM: ошибка Метрики помешала заявке ' + JSON.stringify(bodies));
  w.close();

  /* Хранилище браузера запрещено — сайт работает, метки живут до конца визита */
  w = await boot(SITE + AD, { before: (window) => {
    for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { throw new window.DOMException('blocked', 'SecurityError'); } });
  } });
  bodies = await bookFrom(w);
  at = bodies[0] && bodies[0].attribution;
  if (!at || at.utm_source !== 'test' || at.gclid !== 'TEST123' || at.landing_page !== SITE + AD) fail('UTM: без хранилища метки потерялись ' + JSON.stringify(at));
  w.close();
}

/* ============================================================
   8а. Google Tag Manager: загрузка и переходы по страницам
   ============================================================ */
{
  /* Сам код контейнера на каждой странице проверяет tests/pages.test.mjs.
     Вызова gtag('js') быть не должно: событие gtm.js (триггер «Все страницы»)
     сработало бы дважды */
  if (/gtag\(\s*['"]js['"]/.test(readFileSync(new URL('./dist/ru/index.html', import.meta.url), 'utf8'))) fail("GTM: вызов gtag('js') продублирует событие gtm.js");
  if (/googletagmanager/.test(readFileSync(new URL('./dist/admin/index.html', import.meta.url), 'utf8'))) fail('GTM: код попал в админку');

  const gtmScript = (w) => w.document.querySelector('script[src="https://www.googletagmanager.com/gtm.js?id=GTM-KHMXBZ78"]');
  const w = await boot(SITE + '/ru/services');
  const dl = w.dataLayer || [];
  if (!gtmScript(w) || !gtmScript(w).async) fail('GTM: скрипт контейнера не добавлен');
  if (!dl.some((e) => e && e.event === 'gtm.js' && typeof e['gtm.start'] === 'number')) fail('GTM: нет события gtm.js');
  if (typeof w.gtag !== 'function') fail('GTM: нет функции gtag');
  const views = () => dl.filter((e) => e && e.event === 'virtual_page_view');
  if (views().length) fail('GTM: virtual_page_view на первой загрузке (её считает «Все страницы»)');

  /* Переход внутри сайта — событие с новым адресом, заголовком и языком */
  let doc = await go(w, '/ru/doctors');
  let v = views();
  if (v.length !== 1 || v[0].page_path !== '/ru/doctors' || v[0].page_location !== SITE + '/ru/doctors' || v[0].page_referrer !== SITE + '/ru/services'
    || v[0].page_title !== doc.title || !/врач/i.test(v[0].page_title) || v[0].page_language !== 'ru') fail('GTM: virtual_page_view ' + JSON.stringify(v));
  await go(w, '/ru/doctors');
  if (views().length !== 1) fail('GTM: повторное событие для той же страницы');
  doc = await go(w, '/de/doctors');
  v = views();
  if (v.length !== 2 || v[1].page_path !== '/de/doctors' || v[1].page_language !== 'de' || v[1].page_title !== doc.title || v[1].page_referrer !== SITE + '/ru/doctors') fail('GTM: смена языка ' + JSON.stringify(v[1]));
  /* Клик по обычной ссылке меню */
  const link = doc.querySelector('a[href="/de/contacts"]');
  if (link) {
    click(w, link);
    await wait();
    if (views().length !== 3 || views()[2].page_path !== '/de/contacts') fail('GTM: переход по ссылке ' + JSON.stringify(views()[2]));
  } else fail('GTM: нет ссылки на /de/contacts');
  w.close();

  /* Предпросмотр черновика из админки — не визит: GTM не загружается,
     в том числе после переходов в той же вкладке; ?preview=0 — снова загружается */
  const snap = { content, photos: {}, docs: {} };
  const p1 = await boot(SITE + '/ru?preview=1', { before: (x) => { x.__UMID_PREVIEW__ = snap; } });
  if (gtmScript(p1) || (p1.dataLayer || []).some((e) => e && e.event === 'gtm.js')) fail('GTM: загружен в предпросмотре');
  p1.close();
  const p2 = await boot(SITE + '/ru/contacts', { before: (x) => { x.sessionStorage.setItem('umid.preview', '1'); x.__UMID_PREVIEW__ = snap; } });
  if (gtmScript(p2)) fail('GTM: загружен в предпросмотре после перехода');
  p2.close();
  const p3 = await boot(SITE + '/ru?preview=0', { before: (x) => { x.sessionStorage.setItem('umid.preview', '1'); } });
  if (!gtmScript(p3)) fail('GTM: не загружен после выхода из предпросмотра');
  p3.close();
}

/* ============================================================
   9. Остальной интерактив
   ============================================================ */
{
  const doc = await go(win, '/ru');
  /* Аккордеон */
  click(win, doc.querySelector('.acc__btn'));
  await wait();
  if (doc.querySelector('.acc').dataset.open !== 'false') fail('ACCORDION TOGGLE FAILED');

  /* Смена языка через переключатель */
  click(win, doc.querySelector('.lang__item[data-lang="de"]'));
  await wait(200);
  if (win.location.pathname !== '/de') fail('LANG SWITCH FAILED: ' + win.location.pathname);
  if (!/umid_lang=de/.test(win.document.cookie)) fail('LANG SWITCH: язык не запомнен для сервера: ' + win.document.cookie);
  if (win.document.documentElement.lang !== 'de') fail('HTML LANG NOT UPDATED');

  /* Фильтр и поиск в прайсе */
  const d2 = await go(win, '/ru/prices');
  const search = d2.getElementById('price-search');
  search.value = 'кариес';
  search.dispatchEvent(new win.Event('input', { bubbles: true }));
  await wait();
  const visibleRows = [...d2.querySelectorAll('[data-price-row]')].filter((r) => !r.hidden);
  if (!visibleRows.length) fail('PRICE SEARCH FOUND NOTHING');
  if (visibleRows.some((r) => !r.dataset.name.includes('кариес'))) fail('PRICE SEARCH WRONG RESULTS');
  search.value = '';
  search.dispatchEvent(new win.Event('input', { bubbles: true }));
  click(win, d2.querySelector('.pill[data-cat="implant"]'));
  await wait();
  const blocks = [...d2.querySelectorAll('[data-cat-block]')].filter((b) => !b.hidden);
  if (blocks.length !== 1 || blocks[0].dataset.catBlock !== 'implant') fail('PRICE FILTER FAILED');

  /* Табы «Пациентам» */
  const d3 = await go(win, '/ru/patients');
  click(win, d3.querySelector('.tab[data-tab="faq"]'));
  await wait();
  if (d3.querySelector('[data-panel="faq"]').hidden) fail('TAB SWITCH FAILED');

  /* Мобильное меню */
  click(win, d3.querySelector('[data-menu-toggle]'));
  await wait();
  if (!win.document.body.classList.contains('menu-open')) fail('MOBILE MENU DID NOT OPEN');
  click(win, d3.querySelector('[data-menu-toggle]'));
  await wait();
  if (win.document.body.classList.contains('menu-open')) fail('MOBILE MENU DID NOT CLOSE');
}
win.close();

/* ============================================================
   10. Заполненные данные (как после правок в админке): врачи,
   отзывы, цены, соцсети, точка на карте, документы — на всех языках.
   Данные подаются через тот же механизм, что предпросмотр админки.
   ============================================================ */
{
  const filled = structuredClone(content);
  filled.contacts.phone = '+998 90 111 22 33';
  filled.contacts.coords = [39.72341, 64.55212];
  filled.socials.instagram = 'https://www.instagram.com/umid.medical/';
  filled.servicePrices = { therapy: 150000 };
  filled.prices = { caries: 250000, implantPlacement: 4500000 };
  const since = new Date().getFullYear() - 12;
  filled.doctors = [
    { slug: 'xayrulloyev-islom', placeholder: false, visible: true, specialty: 'therapy', name: { ru: 'Хайруллоев Ислом', latin: 'Xayrulloyev Islom' }, since, langs: ['ru', 'uz', 'en'], education: { ru: 'Бухарский медицинский институт', en: 'Bukhara Medical Institute' }, focus: { ru: 'Лечение каналов' }, bio: { ru: 'Врач-стоматолог.' }, photoPos: '50% 30%' },
    { slug: 'doctor-2', placeholder: true, visible: true, specialty: 'implantation' },
    { slug: 'skrytyy-vrach', placeholder: false, visible: false, specialty: 'surgery', name: { ru: 'Скрытый Врач' } }
  ];
  filled.reviews = [
    { id: 'r1', author: 'Мадина', rating: 5, text: 'Отлично! <script>alert(1)</script>', source: 'google', date: '2026-10-12', url: 'https://maps.google.com/x' },
    { id: 'r2', author: 'Aziz', rating: 4, text: 'Yaxshi', source: 'yandex', date: '2026-11-01' }
  ];
  filled.reviewSources.google = 'https://maps.google.com/?cid=1';
  filled.photos = { ...(filled.photos || {}), 'service-implantation': { pos: '30% 40%' } };
  const snap = {
    content: filled,
    photos: { 'doctors/xayrulloyev-islom': { url: 'https://example.org/doc.webp' }, 'service-implantation': { url: 'https://example.org/implant.webp' } },
    docs: { license: { url: 'https://example.org/license.pdf' } }
  };
  const YEARS = { ru: '12 лет', uz: '12 yil', en: '12 years', es: '12 años', fr: '12 ans', de: '12 Jahre' };
  const REVIEWS = { ru: '2 отзыва', uz: '2 sharh', en: '2 reviews', es: '2 opiniones', fr: '2 avis', de: '2 Bewertungen' };

  for (const l of LANGS) {
    const w = await boot(`${SITE}/${l}/doctors/xayrulloyev-islom`, { before: (window) => { window.__UMID_PREVIEW__ = snap; } });
    const d = checkPage(w, `filled ${l} doctor`, { expectCanonical: `${SITE}/${l}/doctors/xayrulloyev-islom` });
    const name = l === 'ru' ? 'Хайруллоев Ислом' : 'Xayrulloyev Islom';
    if (!d.title.startsWith(name)) fail(`FILLED ${l}: заголовок врача «${d.title}»`);
    if (!visibleText(d).includes(YEARS[l])) fail(`FILLED ${l}: стаж «${YEARS[l]}» не найден`);
    if (!d.querySelector('.split img[src="https://example.org/doc.webp"]')) fail(`FILLED ${l}: нет фото врача`);
    if (!d.querySelector('.preview-bar')) fail(`FILLED ${l}: нет плашки предпросмотра`);
    if (d.querySelector('meta[name="robots"]').content !== 'noindex,nofollow') fail(`FILLED ${l}: предпросмотр не закрыт от индексации`);
    const person = jsonLd(d).find((x) => x['@type'] === 'Person');
    if (!person || person.name !== name) fail(`FILLED ${l}: нет разметки Person`);
    await go(w, `/${l}/doctors/skrytyy-vrach`);
    if (/Скрытый/.test(visibleText(w.document))) fail(`FILLED ${l}: страница скрытого врача должна быть 404`);
    await go(w, `/${l}/doctors`);
    if (/Скрытый/.test(visibleText(w.document))) fail(`FILLED ${l}: скрытый врач виден в списке`);

    await go(w, `/${l}/reviews`);
    checkPage(w, `filled ${l} reviews`, { expectCanonical: `${SITE}/${l}/reviews` });
    const score = w.document.querySelector('.rating-hero__score').textContent.trim();
    if (!/^4[.,]5$/.test(score)) fail(`FILLED ${l}: средняя оценка «${score}»`);
    if (w.document.querySelectorAll('.review').length !== 2) fail(`FILLED ${l}: должно быть 2 отзыва`);
    if (!w.document.querySelector('.rating-hero').textContent.includes(REVIEWS[l])) fail(`FILLED ${l}: нет подписи «${REVIEWS[l]}»`);
    if (w.document.querySelector('.review__q').innerHTML.includes('<script')) fail(`FILLED ${l}: текст отзыва не экранирован`);
    /* Ссылка указана только у Google Карт — остальных площадок на сайте нет */
    const platforms = () => [...w.document.querySelectorAll('.source')].map((n) => n.getAttribute('href')).join();
    if (platforms() !== filled.reviewSources.google) fail(`FILLED ${l}: площадки с отзывами — ${platforms()}`);

    await go(w, `/${l}/prices`);
    checkPage(w, `filled ${l} prices`, { expectCanonical: `${SITE}/${l}/prices` });
    const vals = [...w.document.querySelectorAll('.prow__val')].map((x) => x.textContent.replace(/\s+/g, ''));
    if (vals.length !== 2 || !vals.some((v) => v.includes('250'))) fail(`FILLED ${l}: цены прайса ${vals.join(' | ')}`);

    await go(w, `/${l}/contacts`);
    checkPage(w, `filled ${l} contacts`, { expectCanonical: `${SITE}/${l}/contacts` });
    if (!visibleText(w.document).includes('+998 90 111 22 33')) fail(`FILLED ${l}: нет нового телефона`);
    if (!w.document.querySelector('a[href="https://www.instagram.com/umid.medical/"]')) fail(`FILLED ${l}: нет ссылки на Instagram`);
    if (!/query=39\.72341%2C64\.55212/.test(w.document.querySelector('.map__actions a').getAttribute('href'))) fail(`FILLED ${l}: карта не по координатам`);

    await go(w, `/${l}/patients`);
    const docs = [...w.document.querySelectorAll('.docitem')].map((n) => n.getAttribute('href')).join();
    if (docs !== `https://example.org/license.pdf,/${l}/privacy,/${l}/terms`) fail(`FILLED ${l}: в документах — ${docs}`);

    await go(w, `/${l}`);
    checkPage(w, `filled ${l} home`, { expectCanonical: `${SITE}/${l}` });
    const svc = [...w.document.querySelectorAll('.svc__price')].map((x) => x.textContent);
    if (!svc.some((x) => /150/.test(x))) fail(`FILLED ${l}: нет цены «от» на карточке услуги`);
    if (w.document.querySelectorAll('.review').length !== 2 || platforms() !== filled.reviewSources.google) fail(`FILLED ${l}: на главной нет отзывов или ссылки на площадку`);

    /* Свои фото карточек услуг: фото встаёт в овал справа, текст карточки остаётся на месте */
    const card = (slug) => w.document.querySelector(`#services a.svc[href$="/services/${slug}"]`);
    const implant = card('implantation');
    const implantImg = implant && implant.querySelector('.svc__media img[src="https://example.org/implant.webp"]');
    if (!implant || !implant.classList.contains('svc--photo') || !implantImg) fail(`FILLED ${l}: на карточке «Имплантация» нет своего фото`);
    else if (!/object-position:\s*30% 40%/.test(implantImg.getAttribute('style') || '')) fail(`FILLED ${l}: у фото карточки услуги не учтена главная точка`);
    if (implant && !['.icon-tile', '.svc__title', '.svc__desc', '.svc__foot'].every((s) => implant.querySelector(s))) fail(`FILLED ${l}: на карточке с фото пропал текст`);
    const ortho = card('orthodontics');
    if (!ortho || ortho.classList.contains('svc--photo') || ortho.querySelector('.svc__media')) fail(`FILLED ${l}: карточка без фото стала фотографической`);
    /* «Терапия» без своего фото берёт фото кабинета, только если оно загружено (здесь его нет) — без заглушки */
    const therapy = card('therapy');
    if (!therapy || therapy.classList.contains('svc--photo') || therapy.querySelector('.svc__media')) fail(`FILLED ${l}: «Терапия» без фото — на карточке не должно быть заглушки`);
    if (w.document.querySelectorAll('#services a.svc').length !== 8) fail(`FILLED ${l}: на главной должно быть 8 карточек услуг`);

    await go(w, `/${l}/services/implantation`);
    checkPage(w, `filled ${l} service photo`, { expectCanonical: `${SITE}/${l}/services/implantation` });
    if (!w.document.querySelector('.split img[src="https://example.org/implant.webp"]')) fail(`FILLED ${l}: на странице услуги нет её фото`);
    await go(w, `/${l}/services/orthodontics`);
    if (w.document.querySelector('.split img[src="https://example.org/implant.webp"]')) fail(`FILLED ${l}: чужое фото услуги на странице «Ортодонтия»`);
    w.close();
  }
}

/* ============================================================
   10а. Клиника ещё не внесла цены, отзывы, площадки, документы и точку
   на карте: на сайте нет ни пустых блоков, ни обещаний заполнить их позже.
   ============================================================ */
{
  const empty = { ...structuredClone(content), prices: {}, servicePrices: {}, reviews: [], reviewSources: {} };
  empty.contacts.coords = null;
  const LATER = /готовится|уточняется|появ(ит|ят)ся|(будет|будут) (добавл|опублик|утвержд|реальн)|мере подготовки|tayyorlanmoqda|paydo bo‘ladi|in preparation|will (appear|be (added|published|approved))|en preparación|aparecer|en préparation|apparaîtr|in vorbereitung|erschein/i;
  await Promise.all(LANGS.map(async (l) => {
    const w = await boot(`${SITE}/${l}/about`, { before: (window) => { window.__UMID_PREVIEW__ = { content: empty, photos: {}, docs: {} }; } });
    for (const page of ['/about', '', '/prices', '/patients', '/reviews', '/contacts', '/privacy', '/terms']) {
      const path = `/${l}${page}`;
      if (w.location.pathname !== path) await go(w, path);
      const d = checkPage(w, `empty ${path}`, { expectCanonical: SITE + path });
      const later = visibleText(d).match(LATER);
      if (later) fail(`EMPTY ${path}: временный текст «${later[0]}»`);
      if (d.querySelector('.rating-hero, .reviews, .sources')) fail(`EMPTY ${path}: блок отзывов без отзывов`);
      if ([...d.querySelectorAll('.docitem')].some((n) => !n.getAttribute('href'))) fail(`EMPTY ${path}: документ, который нельзя открыть`);
    }
    w.close();
  }));
}

/* ============================================================
   11. Функция api/booking.js (без сети: fetch подменяется)
   ============================================================ */
function fakeReq({ method = 'POST', body, headers = {} } = {}) {
  const raw = body === undefined ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
  const req = Readable.from(raw ? [Buffer.from(raw)] : []);
  req.method = method;
  req.headers = { host: 'umid-medical-centre.uz', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw)), ...headers };
  return req;
}
function fakeRes() {
  const res = { statusCode: 200, headers: {}, body: '' };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.end = (b) => { res.body = b || ''; };
  return res;
}
async function call(opts) {
  const res = fakeRes();
  await bookingHandler(fakeReq(opts), res);
  let json = null;
  try { json = JSON.parse(res.body); } catch { /* не JSON */ }
  return { status: res.statusCode, json, headers: res.headers };
}

{
  const valid = { name: 'Тест <b>Пациент</b>', phone: '+998 90 123 45 67', service: 'therapy', date: '2026-12-01', time: 'morning', comment: 'Болит зуб & <script>', consent: true, website: '', lang: 'ru' };
  const realFetch = globalThis.fetch;
  const tg = [];
  let tgOk = true;
  const amo = [];
  let amoMode = 'ok';
  /* Поля сделок подменного amoCRM: 57 штук, две страницы по 50 */
  const AMO_FIELDS = [
    ...Array.from({ length: 48 }, (_, i) => ({ id: 9000 + i, name: `Поле ${i}`, type: 'text', code: null })),
    { id: 101, name: 'utm_source', type: 'tracking_data', code: 'UTM_SOURCE' },
    { id: 102, name: 'utm_medium', type: 'tracking_data', code: 'UTM_MEDIUM' },
    { id: 103, name: 'utm_campaign', type: 'tracking_data', code: 'UTM_CAMPAIGN' },
    { id: 104, name: 'utm_content', type: 'tracking_data', code: 'UTM_CONTENT' },
    { id: 105, name: 'utm_term', type: 'tracking_data', code: 'UTM_TERM' },
    { id: 106, name: 'gclid', type: 'tracking_data', code: 'GCLID' },
    { id: 107, name: 'yclid', type: 'tracking_data', code: 'YCLID' },
    { id: 108, name: '_ym_uid', type: 'tracking_data', code: '_YM_UID' },
    { id: 200, name: 'Страница входа', type: 'url', code: null }
  ];
  let amoFields = AMO_FIELDS;
  globalThis.fetch = async (url, init) => {
    /* Подменный amoCRM: сделка 777, контакт 888 */
    if (String(url).startsWith('https://umid-test.amocrm.ru/')) {
      const u = new URL(url);
      const body = init.body ? JSON.parse(init.body) : null;
      amo.push({ path: u.pathname, method: init.method, auth: init.headers.Authorization, body });
      const reply = (status, j) => ({ ok: status >= 200 && status < 300, status, json: async () => j });
      if (amoMode === 'fail') return reply(500, { title: 'Internal Server Error', status: 500 });
      if (u.pathname === '/api/v4/leads/custom_fields') {
        if (amoFields === 'fail') return reply(500, { title: 'Internal Server Error', status: 500 });
        const page = Number(u.searchParams.get('page') || 1);
        const items = amoFields.slice((page - 1) * 50, page * 50);
        return reply(200, { _embedded: { custom_fields: items }, _links: items.length === 50 ? { next: { href: 'next' } } : {} });
      }
      if (u.pathname === '/api/v4/leads/complex') {
        const bad = (path) => reply(400, { title: 'Bad Request', 'validation-errors': [{ request_id: '0', errors: [{ code: 'NotSupportedChoice', path }] }] });
        const cf = body[0].custom_fields_values;
        if (amoMode === 'meta400' && body[0]._embedded.metadata) return bad('_embedded.metadata.form_id');
        /* Не принято одно поле меток (utm_medium, второе в списке) или поля целиком */
        if (amoMode === 'cf400-one' && cf && cf.some((f) => f.field_id === 102)) return bad('custom_fields_values.1.values.0.value');
        if (amoMode === 'cf400-all' && cf) return bad('custom_fields_values');
        return reply(200, [{ id: 777, contact_id: 888, company_id: null, request_id: ['0'], merged: false }]);
      }
      if (u.pathname === '/api/v4/leads/777/notes') return amoMode === 'note-fail' ? reply(500, {}) : reply(200, { _embedded: { notes: [{ id: 1 }] } });
      return reply(404, {});
    }
    tg.push({ url, body: JSON.parse(init.body) });
    return { ok: tgOk, status: tgOk ? 200 : 400, json: async () => (tgOk ? { ok: true } : { ok: false, description: 'Bad Request: chat not found' }) };
  };
  const quiet = console.error;
  console.error = () => {};
  try {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    let r = await call({ body: valid });
    if (r.status !== 503) fail(`API без переменных: ожидался 503, получили ${r.status}`);
    r = await call({ method: 'GET' });
    if (r.status !== 405 || r.headers.allow !== 'POST') fail(`API GET: ожидался 405, получили ${r.status}`);

    process.env.TELEGRAM_BOT_TOKEN = 'test-token';
    process.env.TELEGRAM_CHAT_ID = '-100123';

    r = await call({ body: valid });
    if (r.status !== 200 || !r.json?.ok) fail(`API valid: ожидался 200, получили ${r.status} ${JSON.stringify(r.json)}`);
    const msg = tg[0];
    if (!msg || msg.url !== 'https://api.telegram.org/bottest-token/sendMessage' || msg.body.chat_id !== '-100123') fail('API: неверный запрос в Telegram');
    if (msg && (/<script>|<b>Пациент/.test(msg.body.text) || !/Терапия/.test(msg.body.text) || !/&lt;script&gt;/.test(msg.body.text))) fail('API: текст сообщения не экранирован или без услуги: ' + (msg && msg.body.text));
    if (msg && !/\nИсточник: не определён$/.test(msg.body.text)) fail('API: в Telegram нет строки «Источник» для заявки без меток: ' + msg.body.text);
    if (r.headers['cache-control'] !== 'no-store') fail('API: нет Cache-Control: no-store');

    /* Тело уже разобрано (так делает Vercel) */
    const res = fakeRes();
    const pre = fakeReq({ body: valid });
    pre.body = valid;
    await bookingHandler(pre, res);
    if (res.statusCode !== 200) fail(`API с req.body: ожидался 200, получили ${res.statusCode}`);

    const before = tg.length;
    r = await call({ body: { ...valid, website: 'http://spam.example' } });
    if (r.status !== 200 || tg.length !== before) fail('API honeypot: бот не должен доходить до Telegram');

    r = await call({ body: { ...valid, name: 'A', phone: 'abc', service: 'magic', date: '2026-02-30', time: 'noon', consent: false } });
    if (r.status !== 400 || ['name', 'phone', 'service', 'date', 'time', 'consent'].some((f) => !r.json?.fields?.includes(f))) fail(`API invalid: ${r.status} ${JSON.stringify(r.json)}`);
    r = await call({ body: { ...valid, comment: 'x'.repeat(1001) } });
    if (r.status !== 400) fail(`API длинный комментарий: ожидался 400, получили ${r.status}`);
    r = await call({ body: '{not json' });
    if (r.status !== 400) fail(`API битый JSON: ожидался 400, получили ${r.status}`);
    r = await call({ body: valid, headers: { 'content-type': 'text/plain' } });
    if (r.status !== 415) fail(`API text/plain: ожидался 415, получили ${r.status}`);
    r = await call({ body: { ...valid, comment: 'x'.repeat(17000) } });
    if (r.status !== 413) fail(`API большое тело: ожидался 413, получили ${r.status}`);
    /* Самая длинная заявка, какую соберёт сайт (метки и адреса по пределам, комментарий на кириллице), принимается */
    r = await call({ body: { ...valid, comment: 'ж'.repeat(1000), attribution: { ...Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'yclid'].map((k) => [k, 'ж'.repeat(200)])),
      landing_page: 'https://umid-medical-centre.uz/ru?q=' + '%D0%B6'.repeat(80), referrer: 'https://www.google.com/search?q=' + 'x'.repeat(460), landed_at: '2026-12-23T07:05:00.000Z', ym_client_id: '1'.repeat(32) } } });
    if (r.status !== 200) fail(`API заявка с длинными метками: ожидался 200, получили ${r.status}`);
    r = await call({ body: valid, headers: { origin: 'https://evil.example' } });
    if (r.status !== 403) fail(`API чужой Origin: ожидался 403, получили ${r.status}`);
    r = await call({ body: valid, headers: { origin: 'https://umid-medical-centre.uz' } });
    if (r.status !== 200) fail(`API свой Origin: ожидался 200, получили ${r.status}`);

    tgOk = false;
    r = await call({ body: valid });
    if (r.status !== 502) fail(`API Telegram недоступен: ожидался 502, получили ${r.status}`);

    /* ---- amoCRM: сделка с контактом и примечанием, вместе с Telegram ---- */
    const setTg = (on) => {
      if (on) { process.env.TELEGRAM_BOT_TOKEN = 'test-token'; process.env.TELEGRAM_CHAT_ID = '-100123'; }
      else { delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID; }
    };
    tgOk = true;
    process.env.AMOCRM_DOMAIN = 'https://umid-test.amocrm.ru/leads/pipeline/';
    process.env.AMOCRM_TOKEN = 'amo-token';
    let tgBefore = tg.length;
    r = await call({ body: valid, headers: { referer: 'https://umid-medical-centre.uz/ru/services/therapy?utm=1' } });
    const cx = amo.find((a) => a.path === '/api/v4/leads/complex');
    const lead = cx && cx.body[0];
    const contact = lead && lead._embedded.contacts[0];
    if (r.status !== 200 || tg.length !== tgBefore + 1) fail(`amoCRM + Telegram: ожидались 200 и сообщение в Telegram, получили ${r.status}`);
    if (!cx || cx.method !== 'POST' || cx.auth !== 'Bearer amo-token') fail('amoCRM: неверный запрос сделки ' + JSON.stringify(cx && { method: cx.method, auth: cx.auth }));
    if (lead && (lead.name !== 'Заявка с сайта: Терапия' || !lead._embedded.tags.some((t) => t.name === 'Сайт') || !lead._embedded.tags.some((t) => t.name === 'Терапия')
      || contact.name !== 'Тест <b>Пациент</b>' || contact.custom_fields_values[0].field_code !== 'PHONE' || contact.custom_fields_values[0].values[0].value !== '+998901234567'
      || lead._embedded.metadata.category !== 'forms' || lead._embedded.metadata.form_page !== 'https://umid-medical-centre.uz/ru/services/therapy' || 'pipeline_id' in lead)) fail('amoCRM: поля сделки ' + JSON.stringify(lead));
    const nt = amo.find((a) => a.path === '/api/v4/leads/777/notes');
    if (!nt || nt.body[0].note_type !== 'common' || !/Комментарий: Болит зуб & <script>/.test(nt.body[0].params.text) || !/Телефон: \+998 90 123 45 67/.test(nt.body[0].params.text)) fail('amoCRM: примечание ' + JSON.stringify(nt && nt.body));
    /* Заявка без меток (старая версия страницы в кэше): полей меток нет, список полей не запрашивается */
    if (lead && 'custom_fields_values' in lead) fail('amoCRM: поля меток без меток ' + JSON.stringify(lead.custom_fields_values));
    if (amo.some((a) => a.path === '/api/v4/leads/custom_fields')) fail('amoCRM: список полей запрошен для заявки без меток');

    /* Воронка и этап из переменных */
    process.env.AMOCRM_PIPELINE_ID = '3383152';
    process.env.AMOCRM_STATUS_ID = '33929749';
    amo.length = 0;
    r = await call({ body: valid });
    const lp = amo[0] && amo[0].body[0];
    if (r.status !== 200 || !lp || lp.pipeline_id !== 3383152 || lp.status_id !== 33929749) fail('amoCRM: воронка и этап не переданы ' + JSON.stringify(lp));
    delete process.env.AMOCRM_PIPELINE_ID;
    delete process.env.AMOCRM_STATUS_ID;

    /* Только amoCRM, без Telegram */
    setTg(false);
    tgBefore = tg.length;
    amo.length = 0;
    r = await call({ body: valid });
    if (r.status !== 200 || tg.length !== tgBefore || !amo.length) fail(`amoCRM без Telegram: ожидался 200 без Telegram, получили ${r.status}`);

    /* Один канал упал — заявка всё равно доставлена */
    setTg(true);
    tgOk = false;
    r = await call({ body: valid });
    if (r.status !== 200) fail(`Telegram упал, amoCRM принял: ожидался 200, получили ${r.status}`);
    tgOk = true;
    amoMode = 'fail';
    r = await call({ body: valid });
    if (r.status !== 200) fail(`amoCRM упал, Telegram принял: ожидался 200, получили ${r.status}`);
    tgOk = false;
    r = await call({ body: valid });
    if (r.status !== 502) fail(`оба канала упали: ожидался 502, получили ${r.status}`);

    /* amoCRM не принял метаданные формы — сделка создаётся без них */
    tgOk = true;
    amoMode = 'meta400';
    amo.length = 0;
    r = await call({ body: valid });
    const tries = amo.filter((a) => a.path === '/api/v4/leads/complex');
    if (r.status !== 200 || tries.length !== 2 || tries[1].body[0]._embedded.metadata) fail('amoCRM: повтор без метаданных ' + JSON.stringify(tries.map((t) => Object.keys(t.body[0]._embedded))));

    /* ---- Источник заявки: метки в поля сделки, строка в Telegram, подробности в примечании ---- */
    const LANDING = 'https://umid-medical-centre.uz/ru?utm_source=test&utm_medium=cpc&utm_campaign=test&gclid=TEST123';
    const attribution = { utm_source: 'test', utm_medium: 'cpc', utm_campaign: 'test', utm_content: '', utm_term: '', gclid: 'TEST123', gbraid: '', wbraid: '', yclid: '',
      landing_page: LANDING, referrer: 'https://www.google.com/', landed_at: '2026-12-23T07:05:00.000Z', ym_client_id: '1766473500123456789' };
    const ad = { ...valid, comment: 'ТЕСТ', attribution };
    const lastLead = () => amo.filter((a) => a.path === '/api/v4/leads/complex').map((a) => a.body[0]);
    const want = JSON.stringify([
      { field_id: 101, values: [{ value: 'test' }] }, { field_id: 102, values: [{ value: 'cpc' }] }, { field_id: 103, values: [{ value: 'test' }] },
      { field_id: 106, values: [{ value: 'TEST123' }] }, { field_id: 108, values: [{ value: '1766473500123456789' }] }, { field_id: 200, values: [{ value: LANDING }] }
    ]);
    amoMode = 'ok';
    resetAmoFieldsCache();
    amo.length = 0;
    tgBefore = tg.length;
    r = await call({ body: ad });
    let leads = lastLead();
    const pages = amo.filter((a) => a.path === '/api/v4/leads/custom_fields');
    if (r.status !== 200 || pages.length !== 2 || pages.some((p) => p.method !== 'GET')) fail(`amoCRM: список полей сделок (2 страницы): ${r.status} ${pages.length}`);
    if (leads.length !== 1 || JSON.stringify(leads[0].custom_fields_values) !== want) fail('amoCRM: метки в полях сделки ' + JSON.stringify(leads.map((l) => l.custom_fields_values)));
    const tgText = tg[tgBefore] && tg[tgBefore].body.text;
    if (!tgText || !tgText.endsWith('\nИсточник: test / cpc / test') || (tgText.match(/Источник/g) || []).length !== 1) fail('Telegram: строка «Источник» ' + tgText);
    const note = (amo.find((a) => a.path === '/api/v4/leads/777/notes') || { body: [{ params: {} }] }).body[0].params.text || '';
    for (const line of ['Источник: test / cpc / test', 'utm_source: test', 'gclid: TEST123', `Страница входа: ${LANDING}`, 'Переход с: https://www.google.com/', 'Вход на сайт: 23.12.2026, 12:05 (Ташкент)', 'ClientID Метрики: 1766473500123456789']) {
      if (!note.split('\n').includes(line)) fail(`amoCRM: в примечании нет строки «${line}»: ${note}`);
    }
    if (/utm_content|gbraid|yclid/.test(note)) fail('amoCRM: пустые метки в примечании ' + note);

    /* Поля закэшированы: второй заявке список не нужен */
    amo.length = 0;
    r = await call({ body: ad });
    if (amo.some((a) => a.path === '/api/v4/leads/custom_fields') || JSON.stringify(lastLead()[0]?.custom_fields_values) !== want) fail('amoCRM: поля сделок не закэшированы');

    /* amoCRM не принял одно поле — повтор без него, остальные метки и метаданные на месте */
    amoMode = 'cf400-one';
    amo.length = 0;
    r = await call({ body: ad });
    leads = lastLead();
    if (r.status !== 200 || leads.length !== 2 || (leads[1].custom_fields_values || []).some((f) => f.field_id === 102) || (leads[1].custom_fields_values || []).length !== 5 || !leads[1]._embedded.metadata) fail('amoCRM: повтор без одного поля ' + JSON.stringify(leads.map((l) => [l.custom_fields_values, !!l._embedded.metadata])));

    /* Не принял поля целиком — повтор без полей меток, метаданные на месте */
    amoMode = 'cf400-all';
    amo.length = 0;
    r = await call({ body: ad });
    leads = lastLead();
    if (r.status !== 200 || leads.length !== 2 || 'custom_fields_values' in leads[1] || !leads[1]._embedded.metadata) fail('amoCRM: повтор без полей меток ' + JSON.stringify(leads.map((l) => [l.custom_fields_values, !!l._embedded.metadata])));

    /* Не принял метаданные — повтор без них, метки остаются */
    amoMode = 'meta400';
    amo.length = 0;
    r = await call({ body: ad });
    leads = lastLead();
    if (r.status !== 200 || leads.length !== 2 || leads[1]._embedded.metadata || JSON.stringify(leads[1].custom_fields_values) !== want) fail('amoCRM: повтор без метаданных потерял метки ' + JSON.stringify(leads.map((l) => [l.custom_fields_values, !!l._embedded.metadata])));

    /* Список полей недоступен — метки по кодам системных полей, без «Страницы входа» */
    amoMode = 'ok';
    amoFields = 'fail';
    resetAmoFieldsCache();
    amo.length = 0;
    r = await call({ body: ad });
    leads = lastLead();
    if (r.status !== 200 || leads.length !== 1 || JSON.stringify(leads[0].custom_fields_values) !== JSON.stringify([
      { field_code: 'UTM_SOURCE', values: [{ value: 'test' }] }, { field_code: 'UTM_MEDIUM', values: [{ value: 'cpc' }] }, { field_code: 'UTM_CAMPAIGN', values: [{ value: 'test' }] },
      { field_code: 'GCLID', values: [{ value: 'TEST123' }] }, { field_code: '_YM_UID', values: [{ value: '1766473500123456789' }] }
    ])) fail('amoCRM: метки по кодам полей ' + JSON.stringify(leads.map((l) => l.custom_fields_values)));

    /* В аккаунте нет полей меток и «Страницы входа» — сделка без полей, всё в примечании */
    amoFields = AMO_FIELDS.slice(0, 48);
    resetAmoFieldsCache();
    amo.length = 0;
    r = await call({ body: ad });
    leads = lastLead();
    if (r.status !== 200 || leads.length !== 1 || 'custom_fields_values' in leads[0]) fail('amoCRM: поля меток, которых нет в аккаунте ' + JSON.stringify(leads.map((l) => l.custom_fields_values)));
    amoFields = AMO_FIELDS;
    resetAmoFieldsCache();

    /* Строка источника и очистка присланных значений */
    const sources = [
      [{}, 'не определён'],
      [{ landing_page: 'https://umid-medical-centre.uz/ru' }, 'прямой заход'],
      [{ landing_page: 'https://umid-medical-centre.uz/ru', referrer: 'https://www.google.com/' }, 'переход с google.com'],
      [{ gclid: 'x' }, 'Google Ads (без UTM-меток)'],
      [{ wbraid: 'x' }, 'Google Ads (без UTM-меток)'],
      [{ yclid: '1' }, 'Яндекс Директ (без UTM-меток)'],
      [{ utm_source: 'ya', utm_campaign: 'brand' }, 'ya / — / brand'],
      [{ utm_medium: 'cpc', gclid: 'x' }, '— / cpc']
    ];
    for (const [a, w] of sources) if (sourceLine(cleanAttribution(a)) !== w) fail(`источник ${JSON.stringify(a)}: ожидалось «${w}», получили «${sourceLine(cleanAttribution(a))}»`);
    const dirty = cleanAttribution({ utm_source: 5, utm_medium: ['x'], utm_campaign: 'x'.repeat(500), utm_term: ' a\n\tb ', landing_page: 'javascript:alert(1)', referrer: 'ftp://x.example', landed_at: '2026-13-45T99:99:99Z', ym_client_id: '12ab', evil: 'x' });
    if (Object.keys(dirty).sort().join() !== ATTR_KEYS || dirty.utm_source || dirty.utm_medium || dirty.utm_campaign.length !== 200 || dirty.utm_term !== 'a b' || dirty.landing_page || dirty.referrer || dirty.landed_at || dirty.ym_client_id) fail('очистка меток ' + JSON.stringify(dirty));
    if (Object.values(cleanAttribution(null)).some(Boolean) || Object.keys(cleanAttribution('x')).sort().join() !== ATTR_KEYS) fail('очистка меток: не объект');
    tgBefore = tg.length;
    setTg(true);
    r = await call({ body: { ...valid, attribution: { utm_source: '<b>x</b>&', utm_medium: 'cpc' } } });
    if (!tg[tgBefore] || !tg[tgBefore].body.text.endsWith('\nИсточник: &lt;b&gt;x&lt;/b&gt;&amp; / cpc')) fail('Telegram: источник не экранирован ' + (tg[tgBefore] && tg[tgBefore].body.text));

    /* Примечание не добавилось — сделка всё равно засчитана */
    setTg(false);
    amoMode = 'note-fail';
    r = await call({ body: valid });
    if (r.status !== 200) fail(`amoCRM без примечания: ожидался 200, получили ${r.status}`);

    /* Не адрес amoCRM — канал не считается настроенным */
    process.env.AMOCRM_DOMAIN = 'evil.example.com';
    r = await call({ body: valid });
    if (r.status !== 503) fail(`amoCRM с чужим адресом: ожидался 503, получили ${r.status}`);

    /* Адрес аккаунта и телефон */
    const bases = { 'umid': 'https://umid.amocrm.ru', 'UMID.amocrm.ru': 'https://umid.amocrm.ru', 'https://umid.amocrm.ru/leads/': 'https://umid.amocrm.ru', 'umid.kommo.com': 'https://umid.kommo.com', 'evil.com': null, 'umid.amocrm.ru.evil.com': null, '': null };
    for (const [v, want] of Object.entries(bases)) {
      process.env.AMOCRM_DOMAIN = v;
      if (amoBase() !== want) fail(`amoCRM адрес «${v}»: ожидался ${want}, получили ${amoBase()}`);
    }
    const phones = { '90 123 45 67': '+998901234567', '+998 (90) 123-45-67': '+998901234567', '998901234567': '+998901234567', '+7 912 000 00 00': '+79120000000' };
    for (const [v, want] of Object.entries(phones)) if (normalizePhone(v) !== want) fail(`телефон «${v}»: ожидался ${want}, получили ${normalizePhone(v)}`);
  } finally {
    globalThis.fetch = realFetch;
    console.error = quiet;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    for (const k of ['AMOCRM_DOMAIN', 'AMOCRM_TOKEN', 'AMOCRM_PIPELINE_ID', 'AMOCRM_STATUS_ID']) delete process.env[k];
  }
}

report('Сайт в браузере и заявки');
