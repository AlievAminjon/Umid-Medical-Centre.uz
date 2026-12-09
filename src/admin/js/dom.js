/* ============================================================
   Помощники интерфейса: построение DOM без innerHTML для данных,
   иконки, уведомления, модальные окна, подтверждения.
   ============================================================ */

/**
 * h('div', { class: 'card', onClick }, 'текст', h('b', {}, '…'))
 * Строки становятся текстом (никакого HTML из данных).
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (['value', 'checked', 'disabled', 'selected', 'hidden', 'htmlFor', 'multiple', 'required', 'readOnly'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === '') continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/** Заменить содержимое элемента; null/false/'' пропускаются (в отличие от replaceChildren) */
export const fill = (el, ...children) => append(clear(el), children);

/* ---------------- Иконки (контурные, 24×24) ---------------- */
const P = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-6h4v6"/>',
  phone: '<path d="M6.3 3.5h3l1.5 4-2 1.4a12 12 0 0 0 5.6 5.6l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 4.3 5.7a2 2 0 0 1 2-2.2Z"/>',
  doctor: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 21c.6-4 3.6-6.6 7.5-6.6s6.9 2.6 7.5 6.6"/><path d="M12 14.5V18M10.3 16.3h3.4"/>',
  photo: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.5" cy="10" r="1.8"/><path d="m21 15.5-5-5-9 9"/>',
  video: '<rect x="2.5" y="5.5" width="14" height="13" rx="3"/><path d="m16.5 10 5-3v10l-5-3"/>',
  price: '<path d="M3.5 12.5 12 4h7.5v7.5L11 20a1.6 1.6 0 0 1-2.3 0l-5.2-5.2a1.6 1.6 0 0 1 0-2.3Z"/><circle cx="15.5" cy="8.5" r="1.5"/>',
  star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z"/>',
  doc: '<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8L14 3.5Z"/><path d="M14 3.5V8h4.5M9 13h6M9 16.5h6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  drag: '<path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  alert: '<path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 10v4.5M12 17.2h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
  external: '<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.6 6.6C4 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
  send: '<path d="M21 3.5 3 10.5l7 2.5 2.5 7 8.5-16.5Z"/><path d="m10 13 4.5-4.5"/>',
  rocket: '<path d="M12.5 15.5 8.5 11.5c1.6-4.6 4.9-7.9 11-8.5-.6 6.1-3.9 9.4-8.5 11"/><path d="M8.5 11.5 5 12l-2 3 4.5.5M12.5 15.5 12 19l-3 2-.5-4.5"/><circle cx="15" cy="9" r="1.5"/>',
  logout: '<path d="M14.5 4.5H18a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3.5"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12h10"/>',
  map: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  telegram: '<path d="M21 4.6 2.9 11.4c-.9.3-.9 1.5.1 1.7l4.6 1.1 1.7 5.2c.2.7 1.1.9 1.6.3l2.4-2.6 4.5 3.3c.7.5 1.6.1 1.8-.7L22 5.9c.2-.9-.6-1.6-1.4-1.3Z"/><path d="m7.6 14.2 9.7-6.6-6.4 7.4"/>',
  frame: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>',
  refresh: '<path d="M20 11.5A8 8 0 0 0 6.3 6.3L4 8.5"/><path d="M4 4v4.5h4.5"/><path d="M4 12.5a8 8 0 0 0 13.7 5.2L20 15.5"/><path d="M20 20v-4.5h-4.5"/>',
  undo: '<path d="M9 14.5 4.5 10 9 5.5"/><path d="M4.5 10h10a5 5 0 0 1 0 10H12"/>',
  sparkle: '<path d="M12 3.2 13.7 8l4.8 1.7-4.8 1.7L12 16.2l-1.7-4.8L5.5 9.7 10.3 8 12 3.2Z"/>'
};

/** <svg> иконки; содержимое — статичные строки из этого файла */
export function icon(name, cls = '') {
  const s = document.createElement('span');
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${P[name] || P.info}</svg>`;
  return s.firstChild;
}

export function logo() {
  const s = document.createElement('span');
  s.innerHTML = '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#003882"/><path d="M19 18v16a13 13 0 0 0 26 0V18" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="48" cy="48" r="7" fill="#5fd0a7"/></svg>';
  return s.firstChild;
}

export function stars(n, max = 5) {
  return h('span', { class: 'stars', 'aria-label': `${n} из ${max}` },
    Array.from({ length: max }, (_, i) => { const s = icon('star'); if (i >= n) s.classList.add('off'); else s.setAttribute('fill', 'currentColor'); return s; }));
}

/* ---------------- Кнопки ---------------- */

export function button(label, o = {}) {
  const cls = ['btn', o.variant ? `btn--${o.variant}` : '', o.size ? `btn--${o.size}` : '', o.iconOnly ? 'btn--icon' : '', o.cls || ''].filter(Boolean).join(' ');
  const el = h(o.href ? 'a' : 'button', {
    class: cls,
    type: o.href ? null : (o.type || 'button'),
    href: o.href || null,
    target: o.target || null,
    rel: o.target ? 'noopener' : null,
    title: o.title || (o.iconOnly ? label : null),
    'aria-label': o.iconOnly ? label : null,
    disabled: o.disabled || null,
    onClick: o.onClick || null
  }, o.icon ? icon(o.icon) : null, o.iconOnly ? null : h('span', { class: 'btn__label' }, label));
  return el;
}

/** Кнопка с «крутилкой» на время выполнения async-действия */
export async function busy(btn, fn) {
  if (btn.dataset.busy) return undefined;
  btn.dataset.busy = '1';
  btn.setAttribute('aria-disabled', 'true');
  const spin = h('span', { class: 'spinner' });
  const firstIcon = btn.querySelector('svg');
  if (firstIcon) firstIcon.replaceWith(spin); else btn.prepend(spin);
  try { return await fn(); }
  finally {
    delete btn.dataset.busy;
    btn.removeAttribute('aria-disabled');
    if (firstIcon) spin.replaceWith(firstIcon); else spin.remove();
  }
}

/* ---------------- Уведомления ---------------- */

export function toast(text, kind = 'ok', ms = 4200) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const el = h('div', { class: `toast toast--${kind}` }, icon(kind === 'ok' ? 'checkCircle' : kind === 'err' ? 'alert' : 'info'), h('span', {}, text));
  box.append(el);
  setTimeout(() => el.remove(), ms);
}

/* ---------------- Модальные окна ---------------- */

let openModals = 0;

/**
 * openModal({ title, body, actions: [{ label, variant, onClick(close) }], wide, onClose })
 * Возвращает функцию закрытия. Esc и клик по фону закрывают окно.
 */
export function openModal({ title, body, actions = [], wide = false, onClose, dismissable = true }) {
  const prevFocus = document.activeElement;
  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    wrap.remove();
    document.removeEventListener('keydown', onKey);
    openModals--;
    if (!openModals) document.body.style.overflow = '';
    if (prevFocus && prevFocus.focus) prevFocus.focus();
    if (onClose) onClose(result);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissable) { e.preventDefault(); close(); }
    if (e.key === 'Tab') {
      const f = [...box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  const foot = actions.length ? h('div', { class: 'modal__foot' }, actions.map((a) => {
    const b = button(a.label, { variant: a.variant, icon: a.icon });
    b.addEventListener('click', () => (a.onClick ? a.onClick(close, b) : close(a.value)));
    return b;
  })) : null;
  const box = h('div', { class: `modal__box${wide ? ' modal__box--wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal__head' }, h('h2', {}, title), dismissable ? button('Закрыть', { iconOnly: true, icon: 'close', variant: 'ghost', onClick: () => close() }) : null),
    h('div', { class: 'modal__body' }, body),
    foot);
  const wrap = h('div', { class: 'modal', onMousedown: (e) => { if (e.target === wrap && dismissable) close(); } }, box);
  document.body.append(wrap);
  openModals++;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey);
  setTimeout(() => {
    const first = box.querySelector('.modal__body input, .modal__body textarea, .modal__body select') || box.querySelector('.modal__foot .btn--primary') || box.querySelector('button');
    if (first) first.focus();
  }, 30);
  return close;
}

/** Подтверждение: await confirmDialog('Удалить?') → true/false */
export function confirmDialog(text, o = {}) {
  return new Promise((resolve) => {
    openModal({
      title: o.title || 'Подтвердите действие',
      body: typeof text === 'string' ? h('p', {}, text) : text,
      actions: [
        { label: o.cancel || 'Отмена', value: false },
        { label: o.ok || 'Да', variant: o.danger ? 'danger' : 'primary', value: true, icon: o.icon }
      ],
      onClose: (v) => resolve(v === true)
    });
  });
}

/* ---------------- Поля форм ---------------- */

/**
 * field({ label, hint, input, error }) — подпись, поле, подсказка и место под ошибку.
 * Ошибку потом показывают через setFieldError(fieldEl, 'текст').
 */
export function field({ label, hint, input, id, extra }) {
  const fid = id || (input && input.id) || `f${Math.random().toString(36).slice(2, 8)}`;
  if (input && !input.id) input.id = fid;
  return h('div', { class: 'field' },
    label ? h('label', { htmlFor: fid }, label) : null,
    input,
    extra || null,
    hint ? h('div', { class: 'field__hint' }, hint) : null,
    h('div', { class: 'field__error', hidden: true }));
}

export function setFieldError(fieldEl, message) {
  if (!fieldEl) return;
  const err = fieldEl.querySelector(':scope > .field__error');
  fieldEl.dataset.invalid = message ? 'true' : 'false';
  if (err) { err.textContent = message || ''; err.hidden = !message; }
}

export function note(content, kind = 'info') {
  return h('div', { class: `note${kind !== 'info' ? ` note--${kind}` : ''}` },
    icon(kind === 'ok' ? 'checkCircle' : kind === 'info' ? 'info' : 'alert'),
    h('div', {}, content));
}

/* ---------------- Форматирование ---------------- */

export const formatBytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} МБ` : `${Math.max(1, Math.round(n / 1024))} КБ`);
export const formatMoney = (n) => new Intl.NumberFormat('ru-RU').format(n);
export function formatDate(iso, withTime = true) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ru-RU', withTime
      ? { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return iso; }
}
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
