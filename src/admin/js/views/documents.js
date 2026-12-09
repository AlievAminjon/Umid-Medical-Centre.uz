/* Документы для пациентов: лицензия, правила, согласие… */
import { h, icon, button, note, toast, confirmDialog, formatBytes } from '../dom.js';
import { store, putFile, removeFile, findByStem, previewUrl } from '../store.js';
import { viewHead, uploadBadge, uploadBar, uploadError, enableDrop } from '../components.js';
import { MEDIA_DIRS, DOC_EXT, LIMITS } from '../shared/schema.js';

const docPath = (id) => findByStem(`${MEDIA_DIRS.docs}/${id}`, DOC_EXT);

function take(id, file) {
  const ext = (file.name || '').split('.').pop().toLowerCase();
  const byType = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  const e = DOC_EXT.includes(ext) ? ext : byType;
  if (!e) { toast('Подойдёт PDF или фото документа (JPG, PNG)', 'err'); return; }
  if (file.size > LIMITS.docBytes) { toast(`Файл больше ${formatBytes(LIMITS.docBytes)} — уменьшите его`, 'err'); return; }
  Object.keys(store.files).filter((p) => p.startsWith(`${MEDIA_DIRS.docs}/${id}.`)).forEach((p) => removeFile(p));
  putFile(`${MEDIA_DIRS.docs}/${id}.${e === 'jpeg' ? 'jpg' : e}`, file, { name: file.name });
  toast('Документ загружается');
}

export default {
  id: 'documents',
  title: 'Документы',
  icon: 'doc',
  live: true,
  render() {
    const rows = store.labels.documents.map((d) => {
      if (d.route) {
        return h('div', { class: 'item' },
          h('div', { class: 'item__thumb' }, icon('doc')),
          h('div', { class: 'item__body' }, h('b', {}, d.title), h('span', { class: 'muted small' }, 'Страница сайта — текст хранится в словарях сайта и меняется разработчиком.')),
          h('div', { class: 'item__actions' }, button('Открыть', { size: 'sm', icon: 'external', href: `/ru/${d.route}`, target: '_blank' })));
      }
      const path = docPath(d.id);
      const entry = path ? store.files[path] : null;
      const input = h('input', { type: 'file', accept: 'application/pdf,image/jpeg,image/png,.pdf', class: 'sr-only', tabindex: '-1' });
      input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) take(d.id, f); });
      const url = path ? previewUrl(path) : null;
      const item = h('div', { class: 'item', style: { position: 'relative' } },
        h('div', { class: 'item__thumb' }, icon('doc')),
        h('div', { class: 'item__body' },
          h('b', {}, d.title),
          h('span', { class: 'muted small' }, d.desc),
          h('div', { class: 'row' },
            path ? h('span', { class: 'badge badge--ok' }, `${path.split('.').pop().toUpperCase()} · ${formatBytes(entry.size)}`) : h('span', { class: 'badge badge--warn' }, 'Не загружен — на сайте «Готовится»'),
            path ? uploadBadge(path) : null),
          path ? uploadError(path) : null),
        h('div', { class: 'item__actions' },
          url ? button('Открыть', { iconOnly: true, icon: 'eye', size: 'sm', variant: 'ghost', href: url, target: '_blank' }) : null,
          button(path ? 'Заменить' : 'Загрузить', { icon: 'upload', size: 'sm', onClick: () => input.click() }),
          path ? button('Удалить', { iconOnly: true, icon: 'trash', size: 'sm', variant: 'ghost', onClick: async () => {
            if (await confirmDialog(`Убрать «${d.title}» с сайта?`, { ok: 'Убрать', danger: true })) removeFile(path);
          } }) : null),
        input,
        path ? uploadBar(path) : null);
      enableDrop(item, (f) => take(d.id, f));
      return item;
    });
    return h('div', {},
      viewHead('Документы', 'Страница «Пациентам» → вкладка «Документы». Загрузите скан или PDF — на сайте появится ссылка «Открыть». Файл можно перетащить на нужную строку.'),
      h('div', { class: 'list' }, rows),
      h('div', { style: { marginTop: '16px' } }, note('Перед публикацией проверьте, что на скане нет лишних персональных данных (например, паспортных данных сотрудников).', 'warn')));
  }
};
