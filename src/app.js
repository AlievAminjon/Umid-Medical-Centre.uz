/* ============================================================
   UMID Medical Centre — точка входа
   ============================================================ */
import { $, $$, on, state, detectLang, hasLang, loadLang, parseRoute, routePath, usePaths, toHref, rememberLang, syncLangCookie, safeRemove } from './lib/core.js';
import { applySeo } from './lib/seo.js';
import { runPageMotion, restartEntrance, initScrollState, hideLoader, prefersReducedMotion } from './lib/motion.js';
import { bookingModal, bookingForm, enableForms, validate, submitBooking, successView, bookingWaHref } from './components/booking.js';
import { bookingCardInner } from './sections/booking-panel.js';
import { initHeroVideo } from './sections/hero.js';
import { previewRequested, readPreviewSnapshot, applyPreview, previewBar } from './lib/preview.js';
import { captureAttribution, bookingAttribution } from './lib/attribution.js';
import { SHELL, renderView } from './pages/index.js';

/* ---------------- Первая страница визита ----------------
   Приходит с сервера готовой (её собирает build.mjs). Перерисовывать её
   незачем — только включаем формы, меню, анимации и видео.
   Рисуем заново, если разметка не от этого адреса (404.html), если показываем
   черновик из админки, если сайт открыт с диска или если со дня сборки
   сменился год: от него зависят стаж врачей и подпись в подвале. */
let painted = false;

function adoptPage() {
  const { path, year } = $('#view').dataset;
  if (state.preview || !usePaths() || path !== location.pathname || Number(year) !== new Date().getFullYear()) return false;
  const { lang, page, slug } = parseRoute(path);
  painted = true;
  state.lang = lang;
  state.route = { page, slug };
  restartEntrance();
  enliven();
  hideLoader();
  trackPageView();
  return true;
}

/** Включает всё, чему нужен скрипт, в уже готовой разметке */
function enliven() {
  enableForms();
  syncAccordions();
  runPageMotion();
  initHeroVideo();
  closeMenu();
}

/* ---------------- Переход на другую страницу ---------------- */
function paint(route) {
  painted = true;
  state.route = route;
  Object.entries(SHELL).forEach(([selector, part]) => { $(selector).outerHTML = part(route); });
  $('#view').innerHTML = renderView(route);
  applySeo(route);
  enliven();
  hideLoader();
  window.scrollTo({ top: 0, behavior: 'auto' });
  trackPageView();
}

/* ---------------- Аналитика: события для Google Tag Manager ----------------
   Код GTM — в src/index.template.html, описание событий — README, 4.5.
   В dataLayer только обезличенные данные: без имён, телефонов и комментариев.

   Страницы сайта открываются без перезагрузки. Первую страницу визита GTM
   видит сам (триггер «Все страницы»), о каждом следующем переходе сообщаем
   событием virtual_page_view — уже с новым заголовком и языком. */
let lastPage = null;

function trackPageView() {
  const page = currentAddress();
  if (lastPage === null) { lastPage = { page, url: location.href }; return; }
  if (page === lastPage.page) return;   /* та же страница нарисована заново */
  const referrer = lastPage.url;
  lastPage = { page, url: location.href };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: 'virtual_page_view',
    page_path: usePaths() ? location.pathname : page.replace(/^#/, ''),
    page_location: location.href,
    page_referrer: referrer,
    page_title: document.title,
    page_language: state.lang
  });
}

/**
 * Мягкий переход между страницами.
 * Там, где браузер умеет View Transitions, — плавное перекрытие;
 * везде остальное отрисовка синхронная, поведение не меняется.
 */
let latest = null;

function render(route) {
  latest = route;
  const vt = document.startViewTransition;
  if (typeof vt === 'function' && !prefersReducedMotion()) {
    try {
      /* Браузер рисует чуть позже. Если за это время открыли ещё одну страницу,
         рисуем только её, а прерванная анимация — не ошибка */
      vt.call(document, () => { if (route === latest) paint(route); }).ready.catch(() => {});
      return;
    } catch { /* если что-то пошло не так — рисуем обычным способом */ }
  }
  paint(route);
}

/* ---------------- Роутинг ----------------
   По http(s): адрес — путь (/ru/services), переходы через History API.
   С диска (file://): адрес — хеш (#/ru/services), как раньше.
   Правила выбора режима — usePaths() в lib/core.js. */
const currentAddress = () => (usePaths() ? location.pathname : location.hash);

/** Хеш вида #/ru/services — маршрут. Хеш вида #view — обычный якорь. */
const isRouteHash = (h) => /^#\//.test(h);

/**
 * Старые ссылки /#/ru/services (сайт раньше работал только на хешах)
 * переводим на путь /ru/services. Сервер хеш не видит, поэтому это
 * делается здесь, через replaceState — без лишней записи в истории.
 */
function upgradeLegacyHash() {
  if (!usePaths() || !isRouteHash(location.hash)) return false;
  const parts = location.hash.slice(1).split(/[?#]/)[0].split('/').filter(Boolean);
  history.replaceState(null, '', '/' + parts.join('/') + location.search);
  return true;
}

function route() {
  upgradeLegacyHash();
  /* В хеш-режиме якорь вроде #view (ссылка «к содержимому») — не маршрут:
     страницу не трогаем, а если открыли сразу с ним — показываем главную. */
  const anchorOnly = !usePaths() && location.hash && !isRouteHash(location.hash);
  if (anchorOnly && painted) return;
  const parsed = parseRoute(anchorOnly ? '' : currentAddress());
  const { page, slug } = parsed;
  const lang = parsed.lang || detectLang();
  if (!hasLang(lang)) {
    /* Словарь не загрузился: обновление страницы возьмёт готовую с сервера,
       а первая страница визита остаётся такой, какой пришла */
    loadLang(lang).then(route, () => { if (painted) location.reload(); else hideLoader(); });
    return;
  }
  /* Язык всегда присутствует в адресе — так ссылкой можно поделиться:
     /services → /ru/services. Несуществующий адрес оставляем как есть. */
  if (!parsed.lang && page !== '404') {
    const url = toHref(routePath(lang, page, slug));
    if (!usePaths()) { location.replace(url); return; }
    history.replaceState(null, '', url + location.search);
  }
  if (painted && lang !== state.lang) rememberLang(lang);
  state.lang = lang;
  render({ page, slug });
}

/** Переход на адрес из href(): путь в режиме History API, хеш — иначе. */
function navigate(url) {
  if (!usePaths()) { location.hash = url.replace(/^#/, ''); return; }
  if (url === location.pathname) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  history.pushState(null, '', url);
  route();
}

/** Обычный клик — не «открыть в новой вкладке» и не отменённый другим обработчиком */
const plainClick = (e) => !(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

/** Клики по внутренним ссылкам (/ru/...) обрабатываем без перезагрузки страницы. */
function interceptLinks(e) {
  if (!usePaths() || !plainClick(e)) return;
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = a.getAttribute('href');
  if (!/^\/(?!\/)/.test(url) || !parseRoute(url).lang) return;
  e.preventDefault();
  navigate(url.split('#')[0]);
}

/* ---------------- Мобильное меню ---------------- */
function openMenu() {
  document.body.classList.add('menu-open', 'is-locked');
  const btn = $('[data-menu-toggle]'); if (btn) btn.setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  document.body.classList.remove('menu-open');
  if (!isModalOpen()) document.body.classList.remove('is-locked');
  const btn = $('[data-menu-toggle]'); if (btn) btn.setAttribute('aria-expanded', 'false');
}

/* ---------------- Модальное окно записи ---------------- */
let lastFocused = null;
const isModalOpen = () => $('#booking')?.dataset.open === 'true';

function openBooking(service = '') {
  if (!$('#booking')) document.body.insertAdjacentHTML('beforeend', bookingModal());
  const modal = $('#booking');
  lastFocused = document.activeElement;
  $('#booking-content').innerHTML = bookingForm(service);
  enableForms(modal);
  modal.dataset.open = 'true';
  document.body.classList.add('is-locked');
  closeMenu();
  setTimeout(() => $('#bf-name')?.focus(), 60);
}

function closeBooking() {
  const modal = $('#booking');
  if (!modal || modal.dataset.open !== 'true') return;
  modal.dataset.open = 'false';
  document.body.classList.remove('is-locked');
  if (lastFocused && lastFocused.focus) lastFocused.focus();
}

function trapFocus(e) {
  if (!isModalOpen() || e.key !== 'Tab') return;
  const box = $('#booking .modal__box');
  const f = $$('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])', box)
    .filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* ---------------- Отправка заявки ----------------
   Одна и та же логика для модального окна и встроенной секции. */
async function handleSubmit(e, form) {
  e.preventDefault();
  const submitBtn = form.querySelector('button[type="submit"]');
  /* Enter в поле, пока заявка уходит, не должен отправить её второй раз */
  if (submitBtn.classList.contains('btn--loading')) return;
  if (!validate(form)) {
    form.querySelector('[data-invalid="true"] input, [data-invalid="true"] select')?.focus();
    return;
  }
  submitBtn.classList.add('btn--loading');
  const f = form.elements;
  const data = {
    name: f.name.value.trim(),
    phone: f.phone.value.trim(),
    service: f.service.value,
    date: f.date.value,
    time: f.time.value,
    comment: f.comment.value.trim(),
    consent: f.consent.checked,
    website: f.website ? f.website.value : '',   /* ловушка для ботов, у людей пустая */
    lang: state.lang
  };
  const inline = form.id !== 'booking-form';
  /* Источник заявки: метки рекламы, страница входа, ClientID Метрики.
     Персональных данных нет; ждём их не дольше 0,4 с и отправку не блокируем. */
  data.attribution = await bookingAttribution().catch(() => null);
  /* Не доставили (функция не настроена или недоступна) — показываем
     демо-сценарий: экран успеха с просьбой продублировать заявку в мессенджер. */
  const { delivered } = await submitBooking(data);
  /* Событие для GTM (ТЗ маркетологов): booking_success — заявка дошла до
     /api/booking, booking_fallback — нет, показан демо-экран с просьбой
     написать в мессенджер. Имя, телефон и комментарий не передаём.
     Заполненное поле-ловушка — это бот: сервер ответил «ок», но заявку
     никуда не отправил, поэтому в рекламе такую «заявку» не считаем. */
  if (!data.website) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: delivered ? 'booking_success' : 'booking_fallback',
      booking_service: data.service || '',
      booking_form: inline ? 'inline' : 'modal'
    });
  }
  if (inline) {
    const card = form.closest('.bookcard');
    if (card) card.innerHTML = successView(data, { inline: true, delivered });
  } else {
    $('#booking-content').innerHTML = successView(data, { delivered });
    $('#booking .modal__box').scrollTop = 0;
  }
}

/* ---------------- Аккордеон ---------------- */
/** Блоки, открытые по умолчанию, получают реальную высоту панели. */
function syncAccordions() {
  $$('[data-acc][data-open="true"] .acc__panel').forEach((panel) => {
    panel.style.maxHeight = panel.scrollHeight + 'px';
  });
}

function toggleAcc(el) {
  const acc = el.closest('[data-acc]');
  const open = acc.dataset.open === 'true';
  acc.dataset.open = open ? 'false' : 'true';
  acc.querySelector('.acc__btn').setAttribute('aria-expanded', open ? 'false' : 'true');
  const panel = acc.querySelector('.acc__panel');
  panel.style.maxHeight = open ? '0px' : panel.scrollHeight + 'px';
}

/* ---------------- Табы ---------------- */
function selectTab(btn) {
  const id = btn.dataset.tab;
  $$('.tab').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
  $$('#patients-panels [data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  runPageMotion($('#patients-panels'));
}

/* ---------------- Фильтр прайса ---------------- */
function filterPrices() {
  const q = ($('#price-search')?.value || '').trim().toLowerCase();
  const cat = $('.pill[aria-pressed="true"]')?.dataset.cat || 'all';
  let visible = 0;
  $$('[data-cat-block]').forEach((block) => {
    const inCat = cat === 'all' || block.dataset.catBlock === cat;
    let rows = 0;
    $$('[data-price-row]', block).forEach((r) => {
      const match = inCat && (!q || r.dataset.name.includes(q));
      r.hidden = !match;
      if (match) rows++;
    });
    block.hidden = rows === 0;
    visible += rows;
  });
  const empty = $('#price-empty');
  if (empty) empty.hidden = visible !== 0;
}

/* ---------------- Инициализация ---------------- */
function init() {
  /* Метки рекламы из адреса — до любых переходов (ТЗ «UTM в заявках», lib/attribution.js).
     Предпросмотр черновика из админки — не визит пациента. */
  if (!state.preview) {
    try { captureAttribution(); } catch { /* без меток сайт работает как обычно */ }
  }
  syncLangCookie();
  upgradeLegacyHash();
  /* Прежняя версия формы складывала заявки (имя и телефон) в localStorage.
     Больше этого не делаем — и убираем то, что могло остаться. */
  safeRemove('umid.requests');

  /* hashchange нужен и в режиме путей: так ловим вставленную старую ссылку #/ru/... */
  window.addEventListener('hashchange', () => { if (usePaths() && !isRouteHash(location.hash)) return; route(); });
  window.addEventListener('popstate', () => { if (usePaths()) route(); });
  if (!adoptPage()) route();
  initScrollState();

  /* --- Делегирование событий --- */
  on('click', '[data-book]', (e, el) => { e.preventDefault(); openBooking(el.dataset.book || ''); });
  on('click', '[data-close-modal]', (e, el) => { if (!el.matches('a[href]')) e.preventDefault(); closeBooking(); });
  on('click', '[data-booking-reset]', (e, el) => {
    e.preventDefault();
    const card = el.closest('.bookcard');
    if (card) { card.innerHTML = bookingCardInner(); enableForms(card); }
  });
  /* WhatsApp на экране успеха: текст заявки подставляем только при клике,
     в адресе ссылки его нет (см. bookingWaHref в components/booking.js) */
  on('click', '[data-wa-booking]', (e) => {
    const url = bookingWaHref();
    if (!url || !plainClick(e)) return;
    e.preventDefault();
    const w = window.open(url, '_blank');
    if (w) w.opener = null; else window.location.href = url;
  });
  on('click', '[data-menu-toggle]', () => (document.body.classList.contains('menu-open') ? closeMenu() : openMenu()));
  on('click', '.mmenu__link', () => closeMenu());
  on('click', '[data-scroll-top]', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  on('click', '.acc__btn', (e, el) => toggleAcc(el));
  on('click', '.tab', (e, el) => selectTab(el));
  on('click', '.pill', (e, el) => {
    $$('.pill').forEach((p) => p.setAttribute('aria-pressed', String(p === el)));
    filterPrices();
  });
  on('input', '#price-search', () => filterPrices());

  /* Переключение языка: ссылка ведёт на ту же страницу, выбор запоминаем */
  on('click', '[data-lang]', (e, el) => {
    if (!plainClick(e)) return;
    e.preventDefault();
    closeLangMenus();
    rememberLang(el.dataset.lang);
    if (el.dataset.lang !== state.lang) navigate(el.getAttribute('href'));
  });

  /* Выпадающий список языков */
  on('click', '.lang__toggle', (e, el) => {
    e.stopPropagation();
    const box = el.closest('.lang');
    const open = box.dataset.open === 'true';
    closeLangMenus();
    box.dataset.open = open ? 'false' : 'true';
    el.setAttribute('aria-expanded', open ? 'false' : 'true');
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.lang')) closeLangMenus(); });

  /* Форма записи — и в модальном окне, и на странице */
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (form && form.matches && form.matches('[data-booking-form]')) handleSubmit(e, form);
  });
  document.addEventListener('input', (e) => {
    const field = e.target.closest?.('.field');
    if (field && field.dataset.invalid === 'true') field.dataset.invalid = 'false';
  });

  /* Внутренние ссылки — последним обработчиком кликов: data-lang, data-book
     и прочие уже успели отменить переход, если он им не нужен. */
  document.addEventListener('click', interceptLinks);

  /* Клавиатура */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isModalOpen()) closeBooking();
      else if (document.body.classList.contains('menu-open')) closeMenu();
      else closeLangMenus();
    }
    trapFocus(e);
  });
}

function closeLangMenus() {
  $$('.lang').forEach((l) => { l.dataset.open = 'false'; l.querySelector('.lang__toggle')?.setAttribute('aria-expanded', 'false'); });
}

/* Предпросмотр черновика из админки: сначала применяем черновик, потом рисуем */
function boot() {
  if (!previewRequested()) { init(); return; }
  readPreviewSnapshot()
    .then((snap) => applyPreview(snap))
    .catch(() => applyPreview(null))
    .then(() => {
      init();
      document.body.insertAdjacentHTML('afterbegin', previewBar());
    });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
