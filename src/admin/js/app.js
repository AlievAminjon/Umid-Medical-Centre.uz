/* ============================================================
   Админка UMID Medical Centre — точка входа.
   Вход → загрузка данных из GitHub → разделы → публикация.
   ============================================================ */
import { h, icon, logo, button, busy, toast, openModal, confirmDialog, note, clear, formatDate, fill } from './dom.js';
import { api, loadJson } from './api.js';
import {
  store, setBase, restoreDraft, subscribe, subscribeStatus, hasChanges, changedSections, sectionName,
  uploadsState, draftErrors, publish, discardDraft, reloadBase, draftIsStale
} from './store.js';
import { openPreview } from './preview.js';
import overview from './views/overview.js';
import contacts from './views/contacts.js';
import doctors from './views/doctors.js';
import photos from './views/photos.js';
import videos from './views/videos.js';
import prices from './views/prices.js';
import reviews from './views/reviews.js';
import documents from './views/documents.js';
import settings from './views/settings.js';
import history from './views/history.js';

const VIEWS = [overview, contacts, doctors, photos, videos, prices, reviews, documents, settings, history];
/* Какой раздел подсвечивать при правках (ключи — как в store.changedSections) */
const SECTION_VIEW = { contacts: 'contacts', doctors: 'doctors', photos: 'photos', videos: 'videos', prices: 'prices', reviews: 'reviews', documents: 'documents' };

const app = document.getElementById('app');
let current = null;
let viewHost, statusHost, actionsHost, nav;
let deploy = null;
let renderTimer = null;
let wired = false;   /* глобальные обработчики вешаются один раз, даже после повторного входа */

/* ---------------- Экраны до входа ---------------- */

function screen(...children) {
  app.className = 'login';
  fill(app, h('div', { class: 'login__card' },
    h('div', { class: 'login__brand' }, logo(), h('div', {}, h('b', {}, 'UMID Medical Centre'), h('span', {}, 'Админка сайта'))),
    ...children));
}

function showFatal(message, actions) {
  screen(note(message, 'err'), actions || h('div', { class: 'row' }, button('Обновить страницу', { icon: 'refresh', onClick: () => location.reload() })));
}

function showSetupPassword() {
  screen(
    h('h1', {}, 'Админка почти готова'),
    note(h('div', {}, h('b', {}, 'Не задан пароль админки.'), h('ol', {},
      h('li', {}, 'Откройте Vercel → проект umid-medical-centre-uz → Settings → Environment Variables.'),
      h('li', {}, h('span', {}, 'Добавьте переменную ', h('code', {}, 'ADMIN_PASSWORD'), ' — пароль не короче 8 символов (лучше 12+, например три случайных слова).')),
      h('li', {}, 'Deployments → последний деплой → ⋯ → Redeploy. Затем обновите эту страницу.'))), 'warn'),
    h('div', { class: 'row' }, button('Проверить снова', { icon: 'refresh', variant: 'primary', onClick: () => location.reload() })));
}

function showSetupGithub(problem) {
  screen(
    h('h1', {}, problem ? 'Нет доступа к GitHub' : 'Последний шаг настройки'),
    problem ? note(problem, 'err') : null,
    note(h('div', {}, h('b', {}, 'Админке нужен токен GitHub, чтобы сохранять изменения сайта.'), h('ol', {},
      h('li', {}, h('span', {}, 'GitHub → Settings → Developer settings → Personal access tokens → ', h('b', {}, 'Fine-grained tokens'), ' → Generate new token.')),
      h('li', {}, 'Repository access: Only select repositories → Umid-Medical-Centre.uz.'),
      h('li', {}, h('span', {}, 'Permissions → Repository: ', h('b', {}, 'Contents — Read and write'), ', ', h('b', {}, 'Commit statuses — Read-only'), '.')),
      h('li', {}, h('span', {}, 'Скопируйте токен и добавьте в Vercel → Settings → Environment Variables как ', h('code', {}, 'GITHUB_TOKEN'), ', затем Redeploy.')))), 'info'),
    h('div', { class: 'row' },
      button('Проверить снова', { icon: 'refresh', variant: 'primary', onClick: () => location.reload() }),
      button('Выйти', { icon: 'logout', variant: 'ghost', onClick: logout })));
}

function showLogin(message) {
  const pw = h('input', { class: 'input', type: 'password', id: 'pw', autocomplete: 'current-password', required: true, placeholder: 'Пароль' });
  const toggle = button('Показать пароль', { iconOnly: true, icon: 'eye', variant: 'ghost', onClick: () => { pw.type = pw.type === 'password' ? 'text' : 'password'; } });
  const err = h('div', { class: 'field__error', hidden: !message }, message || '');
  const submit = button('Войти', { variant: 'primary', type: 'submit', icon: 'check' });
  const form = h('form', { class: 'grid', novalidate: true },
    h('div', { class: 'field' }, h('label', { htmlFor: 'pw' }, 'Пароль'), h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, pw, toggle), err),
    submit);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!pw.value) { err.hidden = false; err.textContent = 'Введите пароль'; pw.focus(); return; }
    busy(submit, async () => {
      try {
        await api.login(pw.value);
        store.status.authed = true;
        relogin = false;
        await enter();
      } catch (ex) {
        err.hidden = false;
        err.textContent = ex.message;
        pw.select();
      }
    });
  });
  screen(h('h1', {}, 'Вход в админку'), h('p', { class: 'muted' }, 'Здесь меняют врачей, фото, видео, цены и контакты сайта.'), form);
  setTimeout(() => pw.focus(), 50);
}

async function logout() {
  try { await api.logout(); } catch { /* всё равно на экран входа */ }
  store.status && (store.status.authed = false);
  showLogin();
}

/* ---------------- Вход и загрузка данных ---------------- */

async function boot() {
  try { store.status = await api.status(); }
  catch (e) { showFatal(e.message); return; }
  if (!store.status.configured.password) { showSetupPassword(); return; }
  if (!store.status.authed) { showLogin(); return; }
  await enter();
}

async function enter() {
  app.className = 'boot';
  fill(app, h('div', { class: 'boot__card' }, h('div', { class: 'boot__logo' }, 'UMID'), h('div', { class: 'spinner' }), h('p', {}, 'Загружаем данные сайта…')));
  if (!store.status.configured.github) { showSetupGithub(); return; }
  let state;
  try {
    [state, store.published, store.labels] = await Promise.all([api.state(), loadJson('/admin/published.json'), loadJson('/admin/labels.json')]);
  } catch (e) {
    if (e.status === 401) { showLogin('Сессия закончилась — войдите снова'); return; }
    if (/^github_/.test(e.code || '')) { showSetupGithub(e.message); return; }
    showFatal(e.message);
    return;
  }
  if (!store.labels) { showFatal('Не найден файл /admin/labels.json — сайт собран без админки. Пересоберите сайт (npm run build).'); return; }
  if (!state.content) { showFatal('В репозитории нет content/site.json — данных сайта. Проверьте, что ветка с админкой слита в main.'); return; }
  setBase(state);
  const restored = await restoreDraft();
  renderShell();
  route();
  if (restored && draftIsStale()) {
    toast(`Восстановлены неопубликованные правки${store.savedAt ? ` от ${formatDate(store.savedAt)}` : ''}, но сайт с тех пор уже обновлялся. Если эти правки не нужны — нажмите «Отменить правки» вверху; при публикации админка спросит, что оставить.`, 'info', 15000);
  } else if (restored) toast(`Восстановлены неопубликованные правки${store.savedAt ? ` от ${formatDate(store.savedAt)}` : ''}`, 'info', 6000);
  resumeDeploy();
}

/* ---------------- Каркас ---------------- */

function renderShell() {
  app.className = 'shell';
  nav = h('nav', { class: 'nav', 'aria-label': 'Разделы' });
  statusHost = h('div', { class: 'top__status' });
  actionsHost = h('div', { class: 'top__actions' });
  viewHost = h('main', { class: 'view', id: 'view', tabindex: '-1' });
  const side = h('aside', { class: 'side' },
    h('a', { class: 'side__brand', href: '#/' }, logo(), h('div', {}, h('b', {}, 'UMID'), h('span', {}, 'Админка сайта'))),
    nav,
    h('div', { class: 'side__foot' },
      button('Открыть сайт', { icon: 'external', variant: 'ghost', size: 'sm', href: '/ru', target: '_blank' }),
      button('Выйти', { icon: 'logout', variant: 'ghost', size: 'sm', onClick: logout })));
  const top = h('header', { class: 'top' },
    button('Меню', { iconOnly: true, icon: 'menu', variant: 'ghost', cls: 'top__menu', onClick: () => document.body.classList.toggle('nav-open') }),
    statusHost, actionsHost);
  fill(app, side, h('div', { class: 'main' }, top, viewHost));
  if (!wired) {
    wired = true;
    document.addEventListener('click', (e) => { if (document.body.classList.contains('nav-open') && !e.target.closest('.side') && !e.target.closest('.top__menu')) document.body.classList.remove('nav-open'); });
    /* Любая правка (в том числе ввод в поле) обновляет шапку и меню; перерисовка
       раздела — только для изменений списков и файлов */
    subscribeStatus(() => { paintTop(); paintNav(); });
    subscribe(scheduleRender);
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', (e) => {
      if (uploadsState().pending.length) { e.preventDefault(); e.returnValue = ''; }
    });
  }
  paintNav();
  paintTop();
}

function paintNav() {
  const changed = changedSections();
  const changedViews = new Set([...changed].map((s) => SECTION_VIEW[s]));
  fill(nav, ...VIEWS.map((v) => h('a', {
    href: `#/${v.id === 'overview' ? '' : v.id}`,
    'aria-current': current === v ? 'page' : null,
    onClick: () => document.body.classList.remove('nav-open')
  }, icon(v.icon), v.nav || v.title, changedViews.has(v.id) ? h('span', { class: 'count', title: 'Есть неопубликованные правки' }, '●') : null)));
}

function route() {
  const id = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'overview';
  const view = VIEWS.find((v) => v.id === id) || overview;
  const same = current === view;
  current = view;
  renderView(same);
  paintNav();
  if (!same) { window.scrollTo(0, 0); viewHost.focus({ preventScroll: true }); }
  document.title = `${view.title} — админка UMID`;
}

const ctx = {
  logout,
  afterPublish: (sha) => afterPublish(sha),
  rerender: () => renderView(true)
};

function renderView(keepScroll) {
  const y = window.scrollY;
  let node;
  try { node = current.render(ctx); }
  catch (e) { console.error(e); node = note(`Раздел не открылся: ${e.message}`, 'err'); }
  fill(viewHost, node);
  if (keepScroll) window.scrollTo(0, y);
}

/* Правки и загрузки часто присылают оповещения — перерисовываем не чаще 4 раз в секунду */
function scheduleRender() {
  if (renderTimer) return;
  renderTimer = setTimeout(() => {
    renderTimer = null;
    /* Не мешаем, пока человек печатает в поле раздела */
    const a = document.activeElement;
    if (a && viewHost.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'file') return;
    renderView(true);
  }, 250);
}

/* ---------------- Шапка: состояние и публикация ---------------- */

function paintTop() {
  if (!statusHost) return;
  const changed = [...changedSections()];
  const up = uploadsState();
  let chip;
  if (deploy && deploy.state === 'building') {
    chip = h('span', { class: 'chip chip--info' }, h('span', { class: 'spinner spinner--sm' }), h('span', { class: 'chip__full' }, 'Сайт обновляется', h('span', { class: 'chip__text-long' }, ' — около минуты')), h('span', { class: 'chip__short' }, 'Обновляется'));
  } else if (up.pending.length) {
    chip = h('span', { class: 'chip chip--info' }, h('span', { class: 'spinner spinner--sm' }), `Загрузка файлов: ${up.percent}%`);
  } else if (up.failed.length) {
    chip = h('span', { class: 'chip chip--err' }, icon('alert'), 'Файл не загрузился');
  } else if (deploy && deploy.state === 'failed') {
    chip = h('a', { class: 'chip chip--err', href: deploy.url || '#/history', target: deploy.url ? '_blank' : null, rel: 'noopener' }, icon('alert'), 'Сборка сайта не удалась');
  } else if (changed.length) {
    chip = h('span', { class: 'chip chip--warn', title: changed.map(sectionName).join(', ') }, icon('edit'), h('span', { class: 'chip__full' }, 'Не опубликовано', h('span', { class: 'chip__text-long' }, `: ${changed.map(sectionName).join(', ')}`)), h('span', { class: 'chip__short' }, 'Черновик'));
  } else if (deploy && deploy.state === 'done') {
    chip = h('a', { class: 'chip chip--ok', href: '/ru', target: '_blank', rel: 'noopener' }, icon('checkCircle'), 'Опубликовано на сайте');
  } else {
    chip = h('span', { class: 'chip chip--ok' }, icon('checkCircle'), 'Всё опубликовано');
  }
  fill(statusHost, chip);

  const pub = button(up.pending.length ? `Загрузка… ${up.percent}%` : 'Опубликовать', { variant: 'primary', icon: 'rocket', disabled: !changed.length || up.pending.length > 0 });
  pub.addEventListener('click', () => onPublish(pub));
  fill(actionsHost, 
    button('Предпросмотр', { icon: 'eye', variant: 'ghost', cls: 'top__preview', title: 'Посмотреть сайт с вашими правками', onClick: () => openPreview().catch((e) => toast(e.message, 'err')) }),
    changed.length ? button('Отменить правки', { iconOnly: true, icon: 'undo', variant: 'ghost', onClick: onDiscard }) : null,
    pub);
}

async function onDiscard() {
  const ok = await confirmDialog(`Отменить все неопубликованные правки (${[...changedSections()].map(sectionName).join(', ')})? Вернётся то, что сейчас на сайте.`, { ok: 'Отменить правки', danger: true, icon: 'undo' });
  if (!ok) return;
  await discardDraft();
  toast('Правки отменены');
}

/** Куда вести по ошибке данных: 'doctors.2.name' → раздел «Врачи» */
function errorLink(path) {
  const top = path.split('.')[0];
  const map = { contacts: 'contacts', socials: 'contacts', site: 'settings', doctors: 'doctors', prices: 'prices', servicePrices: 'prices', reviews: 'reviews', reviewSources: 'reviews', photos: 'photos' };
  const route = map[top] || '';
  const m = path.match(/^(doctors|reviews)\.(\d+)/);
  const where = m ? `${m[1] === 'doctors' ? 'Врач' : 'Отзыв'} №${Number(m[2]) + 1}` : '';
  return { route, where };
}

function showErrors(errors) {
  let close = null;
  const list = h('ul', { class: 'errors-list' }, errors.slice(0, 20).map((e) => {
    const { route, where } = errorLink(e.path);
    return h('li', {}, h('a', { href: `#/${route}`, onClick: () => { if (close) close(); } }, where ? `${where}: ` : '', e.message));
  }));
  close = openModal({
    title: 'Нужно исправить перед публикацией',
    body: h('div', { class: 'grid' },
      h('p', { class: 'muted' }, 'Сайт не опубликует данные с ошибками — так он защищён от поломок. Нажмите на ошибку, чтобы перейти к полю.'),
      list),
    actions: [{ label: 'Понятно', variant: 'primary' }]
  });
}

async function onPublish(btn) {
  const errors = draftErrors();
  if (errors.length) { showErrors(errors); return; }
  const up = uploadsState();
  if (up.pending.length) { toast('Дождитесь окончания загрузки файлов', 'warn'); return; }
  if (up.failed.length) { toast('Некоторые файлы не загрузились — повторите загрузку или удалите их', 'err', 7000); return; }
  const sections = [...changedSections()].map(sectionName);
  const ok = await confirmDialog(h('div', { class: 'grid' },
    h('p', {}, 'На сайт попадут изменения: ', h('b', {}, sections.join(', ')), '.'),
    h('p', { class: 'muted small' }, 'Сайт пересоберётся и обновится примерно через минуту. Если что-то пойдёт не так, в разделе «История» можно вернуть прошлую версию.')),
  { title: 'Опубликовать изменения?', ok: 'Опубликовать', icon: 'rocket' });
  if (!ok) return;
  await busy(btn, () => doPublish(false));
}

async function doPublish(force) {
  try {
    const r = await publish({ force });
    await afterPublish(r.commit);
  } catch (e) {
    if (e.status === 409) { onConflict(); return; }
    if (e.status === 401) { showLogin('Сессия закончилась — войдите снова. Ваши правки сохранены в черновике.'); return; }
    if (e.code === 'invalid_content' && e.data.errors) { showErrors(e.data.errors); return; }
    toast(e.message || 'Не удалось опубликовать', 'err', 10000);
  }
}

function onConflict() {
  openModal({
    title: 'Данные изменились',
    body: h('div', { class: 'grid' },
      h('p', {}, 'Пока ваши правки ждали публикации, данные сайта уже обновили (в другой вкладке, с другого устройства или напрямую в репозитории).'),
      h('p', { class: 'muted small' }, '«Опубликовать мои правки» заменит данные вашей версией целиком. «Загрузить свежие данные» покажет то, что сейчас на сайте, а ваши правки будут отброшены.')),
    actions: [
      { label: 'Загрузить свежие данные', icon: 'refresh', onClick: async (close) => { close(); await discardDraft(); await reloadBase(); toast('Загружены актуальные данные'); } },
      { label: 'Опубликовать мои правки', variant: 'primary', icon: 'rocket', onClick: async (close, b) => { await busy(b, () => doPublish(true)); close(); } }
    ]
  });
}

async function afterPublish(sha) {
  toast('Сохранено! Сайт обновится примерно через минуту — можно продолжать работу.');
  try { await reloadBase(); } catch (e) { toast(e.message, 'err'); }
  startDeploy(sha);
}

/* ---------------- Отслеживание публикации ----------------
   Сайт сам сообщает, какой коммит собран (/version.json). Пока он
   старый — сборка идёт; статус Vercel из GitHub подсказывает, если
   сборка упала. */
const DEPLOY_KEY = 'umid.admin.deploy';

function startDeploy(sha) {
  deploy = { sha, state: 'building', startedAt: Date.now() };
  try { sessionStorage.setItem(DEPLOY_KEY, JSON.stringify(deploy)); } catch { /* нет доступа */ }
  paintTop();
  setTimeout(pollDeploy, 8000);
}

function resumeDeploy() {
  try {
    const d = JSON.parse(sessionStorage.getItem(DEPLOY_KEY) || 'null');
    if (d && d.state === 'building' && Date.now() - d.startedAt < 10 * 60 * 1000) { deploy = d; paintTop(); pollDeploy(); }
  } catch { /* нет доступа */ }
}

async function finishDeploy(state, url) {
  deploy.state = state;
  deploy.url = url || null;
  try { sessionStorage.setItem(DEPLOY_KEY, JSON.stringify(deploy)); } catch { /* нет доступа */ }
  if (state === 'done') {
    toast('Готово — изменения уже на сайте', 'ok', 6000);
    store.published = (await loadJson('/admin/published.json')) || store.published;
    renderView(true);
  } else if (state === 'failed') {
    toast('Сборка сайта не удалась — на сайте осталась прошлая версия. Посмотрите подробности по ссылке в шапке или верните версию в «Истории».', 'err', 12000);
  } else {
    toast('Не удалось дождаться обновления сайта. Проверьте сайт через пару минут.', 'warn', 9000);
  }
  paintTop();
}

async function pollDeploy() {
  if (!deploy || deploy.state !== 'building') return;
  const elapsed = Date.now() - deploy.startedAt;
  const v = await loadJson(`/version.json?t=${Date.now()}`);
  if (v && v.commit === deploy.sha) { finishDeploy('done'); return; }
  if (elapsed > 15000) {
    try {
      const s = await api.deploy(deploy.sha);
      if (s.state === 'failure') { finishDeploy('failed', s.url); return; }
      if (s.state === 'success' && elapsed > 25000) { finishDeploy('done', s.url); return; }
    } catch { /* сеть — попробуем позже */ }
  }
  if (elapsed > 9 * 60 * 1000) { finishDeploy('unknown'); return; }
  setTimeout(pollDeploy, 5000);
}

let relogin = false;
window.addEventListener('umid:unauthorized', () => {
  if (relogin || !store.base) return;
  relogin = true;
  showLogin('Сессия закончилась — войдите снова. Правки сохранены и никуда не пропадут.');
});

boot();
