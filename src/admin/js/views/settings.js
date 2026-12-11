/* Настройки: адрес сайта, заявки в Telegram, доступ к админке */
import { h, field, setFieldError, note, button, busy, toast, formatDate } from '../dom.js';
import { api } from '../api.js';
import { store, changeQuiet } from '../store.js';
import { viewHead, errorFor } from '../components.js';
import { normalizeSiteUrl } from '../shared/validate.js';

export default {
  id: 'settings',
  title: 'Настройки',
  icon: 'settings',
  render(ctx) {
    const c = store.content;
    c.site = c.site || {};

    const url = h('input', { class: 'input', value: c.site.url || '', placeholder: 'https://umid-medical-centre.uz', spellcheck: 'false' });
    const fUrl = field({ label: 'Адрес сайта', input: url, hint: 'Основной домен сайта. По нему поисковики понимают, какой адрес главный (canonical, sitemap.xml). Меняйте, только когда домен уже подключён в Vercel.' });
    url.addEventListener('input', () => { changeQuiet((d) => { d.site.url = url.value; }); setFieldError(fUrl, errorFor('site.url')); });
    url.addEventListener('blur', () => { const v = normalizeSiteUrl(url.value); if (v && v !== url.value) { url.value = v; changeQuiet((d) => { d.site.url = v; }); setFieldError(fUrl, errorFor('site.url')); } });

    const tgOk = !!(store.status && store.status.configured.telegram);
    const testBtn = button('Отправить тестовое сообщение', { icon: 'send', disabled: !tgOk });
    testBtn.addEventListener('click', () => busy(testBtn, async () => {
      try { await api.telegram(); toast('Сообщение отправлено — проверьте чат в Telegram'); }
      catch (e) { toast(e.message, 'err', 9000); }
    }));

    const b = store.base || {};
    return h('div', {},
      viewHead('Настройки'),
      h('div', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', {}, 'Сайт')), fUrl),
      h('div', { class: 'card' },
        h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Заявки с сайта → Telegram'), h('p', { class: 'muted small' }, 'Форма «Записаться» отправляет заявку в Telegram клиники.'))),
        tgOk
          ? note('Настроено: заявки приходят в Telegram. Нажмите кнопку ниже, чтобы проверить, что бот пишет в нужный чат.', 'ok')
          : note(h('div', {}, h('b', {}, 'Не настроено — заявки с сайта сейчас не доставляются.'), h('ol', {},
            h('li', {}, 'Создайте бота в Telegram через @BotFather и получите токен.'),
            h('li', {}, 'Узнайте id чата (подробно — README, раздел 4.2).'),
            h('li', {}, 'В Vercel → проект → Settings → Environment Variables добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID, затем Redeploy.'))), 'warn'),
        h('div', { class: 'row', style: { marginTop: '14px' } }, testBtn)),
      h('div', { class: 'card' },
        h('div', { class: 'card__head' }, h('h2', {}, 'Доступ к админке')),
        h('div', { class: 'grid' },
          note(h('div', {}, 'Пароль — переменная ', h('code', {}, 'ADMIN_PASSWORD'), ' в Vercel → Settings → Environment Variables. Чтобы сменить пароль, измените её и нажмите Redeploy — все, кто был в админке, выйдут автоматически.')),
          note(h('div', {}, 'Изменения сохраняются в GitHub от имени владельца токена ', h('code', {}, 'GITHUB_TOKEN'), '. Если админка пишет, что токен недействителен, — создайте новый по инструкции в README (раздел «Админка»).')),
          h('div', { class: 'row' }, button('Выйти из админки', { icon: 'logout', onClick: () => ctx.logout() })))),
      h('div', { class: 'card' },
        h('div', { class: 'card__head' }, h('h2', {}, 'Техническое')),
        h('div', { class: 'meta-list' },
          h('div', {}, h('span', {}, 'Репозиторий'), `${b.repo || '—'} · ветка ${b.branch || '—'}`),
          h('div', {}, h('span', {}, 'Последнее изменение'), b.updatedAt ? `${formatDate(b.updatedAt)} — ${b.message || ''}` : '—'),
          h('div', {}, h('span', {}, 'Версия на сайте'), store.published && store.published.commit ? store.published.commit.slice(0, 7) : '—'))));
  }
};
