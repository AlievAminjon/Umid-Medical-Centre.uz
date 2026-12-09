/* ============================================================
   Общие части разделов: заголовок, зона загрузки файлов,
   статус загрузки, фокусная точка фото, тексты на 6 языках,
   перетаскивание для порядка.
   ============================================================ */
import { h, icon, button, openModal, note, formatBytes, fill } from './dom.js';
import { store, startUpload, draftErrors } from './store.js';

export function viewHead(title, desc, actions) {
  return h('div', { class: 'view__head' },
    h('div', {}, h('h1', {}, title), desc ? h('p', { class: 'muted' }, desc) : null),
    actions ? h('div', { class: 'row' }, actions) : null);
}

/* ---------------- Загрузка файлов ---------------- */

/**
 * Кнопка/зона выбора файла с перетаскиванием.
 * dropTarget — элемент, на который можно бросить файл (по умолчанию сама зона).
 */
export function filePicker({ accept, onFile, label = 'Выбрать файл', icon: ic = 'upload', variant, size, dropTarget }) {
  const input = h('input', { type: 'file', accept, class: 'sr-only', tabindex: '-1', 'aria-hidden': 'true' });
  input.addEventListener('change', () => { const f = input.files && input.files[0]; input.value = ''; if (f) onFile(f); });
  const btn = button(label, { icon: ic, variant, size, onClick: () => input.click() });
  if (dropTarget) enableDrop(dropTarget, onFile);
  return h('span', {}, btn, input);
}

/** Перетаскивание файла на элемент */
export function enableDrop(el, onFile) {
  const on = (e) => { e.preventDefault(); el.classList.add('is-drag'); };
  const off = () => el.classList.remove('is-drag');
  el.addEventListener('dragover', on);
  el.addEventListener('dragenter', on);
  el.addEventListener('dragleave', off);
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    off();
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) onFile(f);
  });
}

/** Значок состояния выбранного файла: загружается / готов / ошибка (с повтором) */
export function uploadBadge(path) {
  const e = store.files[path];
  if (!e || !e.local) return null;
  if (e.status === 'error') {
    return h('span', { class: 'row', style: { gap: '6px' } },
      h('span', { class: 'badge badge--err' }, 'Ошибка загрузки'),
      button('Повторить', { size: 'sm', icon: 'refresh', onClick: () => startUpload(path) }));
  }
  if (e.status === 'done') return h('span', { class: 'badge badge--ok' }, 'Загружено · ждёт публикации');
  const pct = e.total ? Math.round((e.done / e.total) * 100) : 0;
  return h('span', { class: 'badge' }, `Загрузка… ${pct}%`);
}

/** Полоска прогресса поверх превью */
export function uploadBar(path) {
  const e = store.files[path];
  if (!e || !e.local || e.status === 'done' || e.status === 'error') return null;
  const pct = e.total ? Math.max(4, Math.round((e.done / e.total) * 100)) : 4;
  return h('div', { class: 'progress' }, h('i', { style: { width: pct + '%' } }));
}

export const uploadError = (path) => {
  const e = store.files[path];
  return e && e.local && e.status === 'error' ? h('div', { class: 'field__error' }, e.error) : null;
};

/* ---------------- Фокусная точка ---------------- */

/** "50% 30%" → [50, 30] */
export const parsePos = (pos) => {
  const m = /^(\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/.exec(pos || '');
  return m ? [Number(m[1]), Number(m[2])] : [50, 50];
};

/**
 * Окно выбора «главной точки» фото: клик по фото — и при обрезке
 * под разные рамки этот участок останется в кадре.
 * @returns Promise<string|null> «50% 30%» или null, если отменили
 */
export function pickFocus(src, pos, ratios = ['4/3', '3/4', '1/1', '16/9']) {
  return new Promise((resolve) => {
    let [x, y] = parsePos(pos);
    const img = h('img', { src, alt: 'Фото' });
    const dot = h('span', { class: 'slot__focus' });
    const pick = h('div', { class: 'focus-pick', title: 'Нажмите на главное на фото' }, img, dot);
    const frames = ratios.map((r) => {
      const im = h('img', { src, alt: '' });
      return { r, im, fig: h('figure', {}, h('div', { class: 'fr', style: { aspectRatio: r } }, im), h('figcaption', {}, r.replace('/', ':'))) };
    });
    const place = () => {
      const box = img.getBoundingClientRect();
      const wrap = pick.getBoundingClientRect();
      dot.style.left = `${box.left - wrap.left + (box.width * x) / 100}px`;
      dot.style.top = `${box.top - wrap.top + (box.height * y) / 100}px`;
      frames.forEach((f) => { f.im.style.objectPosition = `${x}% ${y}%`; });
    };
    img.addEventListener('load', place);
    window.addEventListener('resize', place);
    pick.addEventListener('click', (e) => {
      const box = img.getBoundingClientRect();
      x = Math.round(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100)));
      y = Math.round(Math.min(100, Math.max(0, ((e.clientY - box.top) / box.height) * 100)));
      place();
    });
    openModal({
      title: 'Главное на фото',
      wide: true,
      body: h('div', { class: 'grid' },
        h('p', { class: 'muted' }, 'Нажмите на то, что важно (лицо врача, вывеска). Сайт обрезает фото под рамки разной формы — эта точка всегда останется в кадре.'),
        pick,
        h('div', { class: 'focus-previews' }, frames.map((f) => f.fig))),
      actions: [
        { label: 'По центру', onClick: (close) => { x = 50; y = 50; place(); } },
        { label: 'Отмена', value: null },
        { label: 'Готово', variant: 'primary', icon: 'check', onClick: (close) => close(`${x}% ${y}%`) }
      ],
      onClose: (v) => { window.removeEventListener('resize', place); resolve(typeof v === 'string' ? v : null); }
    });
    setTimeout(place, 60);
  });
}

/* ---------------- Тексты на нескольких языках ---------------- */

export const LANG_NAMES = { ru: 'Русский', uz: 'Oʻzbekcha', en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch' };

/**
 * Поле с вкладками языков. RU — основной; остальные необязательны:
 * если перевода нет, сайт покажет текст на ближайшем языке.
 * value — { ru: '…', en: '…' }; onChange(newValue) вызывается при вводе.
 */
export function langText({ id, value, onChange, multiline = false, placeholder = '', langs = ['ru', 'uz', 'en', 'es', 'fr', 'de'], maxLength = 2000 }) {
  const data = { ...(value || {}) };
  let current = langs[0];
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const input = multiline
    ? h('textarea', { class: 'textarea', id, maxlength: String(maxLength), rows: '4' })
    : h('input', { class: 'input', id, maxlength: String(maxLength) });
  const hint = h('div', { class: 'field__hint' });
  const paint = () => {
    fill(tabs, ...langs.map((l) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(l === current),
      onClick: () => { current = l; paint(); input.focus(); }
    }, l.toUpperCase(), data[l] ? h('span', { class: 'dot', title: 'заполнено' }) : null)));
    input.value = data[current] || '';
    input.placeholder = current === 'ru' ? placeholder : `Перевод: ${LANG_NAMES[current]} (необязательно)`;
    hint.textContent = current === 'ru'
      ? 'Основной текст. Переводы на другие вкладках — по желанию.'
      : `Если оставить пустым, на этой версии сайта будет показан ${data.en && ['es', 'fr', 'de'].includes(current) ? 'английский' : 'русский'} текст.`;
  };
  input.addEventListener('input', () => {
    const v = input.value;
    if (v.trim()) data[current] = v; else delete data[current];
    onChange({ ...data });
    const tab = tabs.querySelector('[aria-selected="true"]');
    if (tab) { const dot = tab.querySelector('.dot'); if (data[current] && !dot) tab.append(h('span', { class: 'dot' })); if (!data[current] && dot) dot.remove(); }
  });
  paint();
  return h('div', {}, tabs, input, hint);
}

/* ---------------- Порядок перетаскиванием ---------------- */

/**
 * Перетаскивание элементов списка мышью (на телефоне — кнопки ↑↓).
 * onMove(from, to) вызывается с индексами.
 */
export function sortable(list, onMove) {
  let from = null;
  [...list.children].forEach((item, i) => {
    item.draggable = true;
    item.addEventListener('dragstart', (e) => { from = i; item.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(i)); } catch { /* старый браузер */ } });
    item.addEventListener('dragend', () => { item.classList.remove('is-dragging'); [...list.children].forEach((x) => x.classList.remove('is-drop')); });
    item.addEventListener('dragover', (e) => { if (from === null) return; e.preventDefault(); item.classList.add('is-drop'); });
    item.addEventListener('dragleave', () => item.classList.remove('is-drop'));
    item.addEventListener('drop', (e) => { e.preventDefault(); item.classList.remove('is-drop'); if (from !== null && from !== i) onMove(from, i); from = null; });
  });
}

/* ---------------- Ошибки данных ---------------- */

/** Первая ошибка проверки для пути вида 'contacts.phone' (или вложенных) */
export function errorFor(path) {
  const e = draftErrors().find((x) => x.path === path || x.path.startsWith(path + '.'));
  return e ? e.message : '';
}

/** Подсказка о размере файла */
export function sizeNote(bytes, warnAt, maxAt, what = 'файл') {
  if (bytes > maxAt) return note(`${what[0].toUpperCase() + what.slice(1)} весит ${formatBytes(bytes)} — это больше допустимых ${formatBytes(maxAt)}. Сожмите его и загрузите снова.`, 'err');
  if (bytes > warnAt) return note(`${what[0].toUpperCase() + what.slice(1)} весит ${formatBytes(bytes)} — посетители с телефона будут ждать его загрузки. Лучше до ${formatBytes(warnAt)}.`, 'warn');
  return null;
}

export { icon };
