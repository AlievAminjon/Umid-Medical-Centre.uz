/* История публикаций и возврат к прошлой версии */
import { h, icon, button, note, busy, toast, confirmDialog, formatDate, fill } from '../dom.js';
import { api } from '../api.js';
import { store, hasChanges } from '../store.js';
import { viewHead } from '../components.js';

export default {
  id: 'history',
  title: 'История',
  icon: 'history',
  render(ctx) {
    const box = h('div', { class: 'list' }, h('div', { class: 'card empty-state' }, h('span', { class: 'spinner' }), 'Загружаем историю…'));
    api.history().then(({ items }) => {
      if (!items.length) { fill(box, h('div', { class: 'card empty-state' }, icon('history'), 'Публикаций из админки пока не было.')); return; }
      fill(box, ...items.map((it, i) => {
        const restore = i === 0 ? null : button('Вернуть эту версию', { size: 'sm', icon: 'undo' });
        if (restore) restore.addEventListener('click', () => busy(restore, async () => {
          if (hasChanges()) { toast('Сначала опубликуйте или отмените текущие изменения', 'warn'); return; }
          const ok = await confirmDialog(h('div', { class: 'grid' },
            h('p', {}, `Вернуть данные и файлы сайта к состоянию от ${formatDate(it.date)}?`),
            h('p', { class: 'muted small' }, 'Врачи, цены, контакты, фото, видео и документы станут такими, какими были тогда. Более поздние изменения можно будет вернуть так же — они останутся в истории.')),
          { ok: 'Вернуть', icon: 'undo' });
          if (!ok) return;
          try {
            const r = await api.restore(it.sha);
            if (r.unchanged) { toast('Сайт уже в этом состоянии'); return; }
            toast('Версия возвращена — сайт обновится примерно через минуту');
            await ctx.afterPublish(r.commit);
          } catch (e) { toast(e.message, 'err', 8000); }
        }));
        return h('div', { class: 'item' },
          h('div', { class: 'item__thumb', style: { width: '44px', height: '44px' } }, icon(i === 0 ? 'checkCircle' : 'history')),
          h('div', { class: 'item__body' },
            h('b', { style: { whiteSpace: 'normal' } }, it.message.replace(/^Админка:\s*/, '') || 'Изменение'),
            h('span', { class: 'muted small' }, `${formatDate(it.date)}${it.author ? ` · ${it.author}` : ''}${i === 0 ? ' · текущая версия' : ''}`)),
          h('div', { class: 'item__actions' }, restore));
      }));
    }).catch((e) => fill(box, note(e.message, 'err')));

    return h('div', {},
      viewHead('История', 'Каждая публикация сохраняется. Если что-то пошло не так — верните сайт к любой прошлой версии. Код сайта при этом не меняется, только данные и файлы из админки.'),
      box);
  }
};
