/* Настройки: адрес сайта, заявки в Telegram и amoCRM, доступ к админке */
import { h, field, setFieldError, note, button, busy, toast, formatDate, fill } from '../dom.js';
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

    const amoOk = !!(store.status && store.status.configured.amocrm);
    /* Поля для меток рекламы (UTM, gclid, yclid, ClientID Метрики) и «Страница входа» */
    const marksNote = (m) => {
      if (!m) return null;
      const box = (content, kind) => h('div', { style: { marginTop: '12px' } }, note(content, kind));
      if (m.error) return box(`Поля для меток рекламы проверить не удалось: ${m.error}. Метки всё равно будут в примечании к сделке.`, 'warn');
      const missing = Array.isArray(m.missing) ? m.missing : [];
      return box(h('div', {},
        h('b', {}, 'Метки рекламы. '),
        missing.length
          ? `Нет полей: ${missing.join(', ')} — эти значения будут только в примечании к сделке. `
          : 'Поля для UTM-меток, gclid, yclid и ClientID Метрики в amoCRM есть. ',
        m.landing
          ? `Страница входа пишется в поле «${m.landing}».`
          : 'Поля «Страница входа» нет: создайте в amoCRM поле сделки с таким названием (тип «Ссылка» или «Текст»), иначе страница входа будет только в примечании.'),
      !missing.length && m.landing ? 'ok' : 'warn');
    };
    const amoResult = h('div', {});
    const amoBtn = button('Проверить подключение', { icon: 'refresh', disabled: !amoOk });
    amoBtn.addEventListener('click', () => busy(amoBtn, async () => {
      try {
        const r = await api.amocrm();
        const pipes = Array.isArray(r.pipelines) ? r.pipelines : [];
        fill(amoResult, h('div', { style: { marginTop: '12px' } },
          note(h('div', {},
            h('b', {}, `Подключено: аккаунт «${r.account || r.domain}»`), ` (${r.domain}). `,
            r.pipeline ? `Новые заявки попадут в воронку «${r.pipeline}»${r.status ? `, этап «${r.status}»` : ''}.` : ''), 'ok'),
          marksNote(r.marks),
          pipes.length ? h('details', { class: 'acc', style: { marginTop: '12px' } },
            h('summary', {}, 'Другая воронка или этап'),
            h('div', { class: 'acc__body' },
              h('p', { class: 'muted small' }, 'Чтобы заявки попадали в другое место, добавьте в Vercel AMOCRM_PIPELINE_ID (id воронки) и AMOCRM_STATUS_ID (id этапа в ней), затем Redeploy.'),
              pipes.map((p) => h('div', { style: { marginTop: '10px' } },
                h('b', {}, `Воронка «${p.name}»`), ` — id ${p.id}${p.main ? ' (основная)' : ''}`,
                h('ul', { class: 'small', style: { margin: '4px 0 0', paddingLeft: '20px' } },
                  p.statuses.map((s) => h('li', {}, `${s.name} — id ${s.id}`))))))) : null));
      } catch (e) {
        fill(amoResult, h('div', { style: { marginTop: '12px' } }, note(e.message, 'warn')));
      }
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
        h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, 'Заявки с сайта → amoCRM'), h('p', { class: 'muted small' }, 'Каждая заявка с формы «Записаться» становится сделкой в amoCRM: контакт с именем и телефоном, теги «Сайт» и услуга, метки рекламы в полях сделки и примечание со всеми полями заявки. В Telegram заявки приходят как раньше.'))),
        amoOk
          ? note('Настроено: заявки с сайта создают сделки в amoCRM. «Проверить подключение» покажет аккаунт, воронку и этап, куда они попадают, — тестовая сделка при этом не создаётся.', 'ok')
          : note(h('div', {}, h('b', {}, 'Не настроено — заявки с сайта в amoCRM не попадают.'), h('ol', {},
            h('li', {}, 'В amoCRM откройте amoМаркет → «⋯» вверху справа → «Создать интеграцию» (если спросит тип — «Внешняя интеграция»). Ссылка для перенаправления — https://umid-medical-centre.uz, в доступах отметьте доступ к данным аккаунта, название — например, «Сайт UMID». Сохраните.'),
            h('li', {}, 'В карточке интеграции откройте вкладку «Ключи и доступы» и создайте долгосрочный токен (срок — максимальный). Скопируйте его.'),
            h('li', {}, 'В Vercel → проект → Settings → Environment Variables добавьте AMOCRM_DOMAIN — адрес аккаунта (например, umid.amocrm.ru) и AMOCRM_TOKEN — токен, затем Redeploy.')),
            h('p', { class: 'muted small' }, 'Подключать для этого Telegram-бота к amoCRM не нужно: бот пишет заявки в чат клиники, а amoCRM видит только сообщения, которые боту пишут клиенты.')), 'warn'),
        h('div', { class: 'row', style: { marginTop: '14px' } }, amoBtn),
        amoResult),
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
