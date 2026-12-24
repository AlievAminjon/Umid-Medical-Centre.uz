/* ============================================================
   UMID SIGNATURE — дизайн-система: переиспользуемые примитивы
   ============================================================ */
import { icon, iconFilled } from '../lib/icons.js';
import { esc, t, href, initials, priceFrom } from '../lib/core.js';
import { CLINIC, PHOTOS, SERVICES } from '../data/clinic.js';
import { servicePhotoKey } from '../data/schema.js';
import { PHOTO_FILES } from '../lib/assets.js';
import { photoImg, trail } from '../lib/content.js';

/** Список классов без пустых значений: cx('btn', big && 'btn--lg') */
export const cx = (...names) => names.filter(Boolean).join(' ');

/* ---------- Text mask reveal ----------
   Строка заголовка «выезжает» из-под маски. */
export const maskLine = (html) => `<span class="mask"><span class="mask__i">${html}</span></span>`;

/* ---------- Button ---------- */
export function btn(o = {}) {
  const cls = cx('btn', o.variant && `btn--${o.variant}`, o.size && `btn--${o.size}`, o.block && 'btn--block');
  const ic = o.icon ? icon(o.icon) : '';
  const inner = `${o.iconAfter ? '' : ic}<span>${esc(o.label)}</span>${o.iconAfter ? icon(o.iconAfter) : ''}`;
  const attrs = `${o.data ? ` ${o.data}` : ''}${o.target ? ` target="${o.target}" rel="noopener"` : ''}`;
  if (o.href) return `<a class="${cls}" href="${o.href}"${attrs}>${inner}</a>`;
  return `<button type="${o.type || 'button'}" class="${cls}"${attrs}>${inner}</button>`;
}

/** Кнопка «Записаться» — открывает модальное окно */
export const bookBtn = (o = {}) => btn({ variant: 'primary', label: o.label || t('common.bookLong'), icon: o.icon === null ? null : 'calendar', data: `data-book${o.service ? `="${o.service}"` : ''}`, ...o });

/* ---------- Section heading ----------
   right — кнопка на уровне заголовка (на узком экране встаёт под ним) */
export function secHead({ eyebrow, title, lead, right, center = false }) {
  const text = `${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ''}
    <h2>${maskLine(esc(title))}</h2>
    ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}`;
  return `<div class="${cx('sec-head', right && 'sec-head--split', center && 'sec-head--center')}" data-reveal="up">
    ${right ? `<div>${text}</div>${right}` : text}
  </div>`;
}

/* ---------- Photo frame ----------
   Пока фотографии не загружены, показывается премиальная заглушка.
   Как только фото загружено (админка → «Фотографии»), на этом же месте
   отрисуется снимок с тем же кадрированием и той же анимацией проявления.
   o.file — готовая запись манифеста (например, фото врача) вместо слота.
   key = null — рамка без слота: снимок только из o.file, иначе заглушка. */
export function frame(key, o = {}) {
  const photo = PHOTOS[key] || {};
  const file = o.file || PHOTO_FILES[key] || null;
  const ratio = o.ratio || photo.ratio || '4/3';
  /* Пропорции кадра — классом: 4/4.6 → .r-4-46 (список — в 04-sections.css) */
  const ratioCls = `r-${ratio.replace('/', '-').replace('.', '')}`;
  const cls = cx('frame', 'reveal-img', !o.fill && ratioCls, o.shape && `frame--${o.shape}`, o.tint && 'frame--tint');
  const tag = o.tag ? `<span class="ph__tag">${esc(o.tag)}</span>` : '';
  if (file) {
    return `<div class="${cls}">${tag}${photoImg(file, { alt: o.title, eager: o.eager, pos: o.pos || photo.pos, sizes: o.sizes })}</div>`;
  }
  /* quiet — заглушка без подписей: используется там, где название
     услуги уже написано поверх изображения. */
  const inner = o.quiet
    ? '<span class="ph ph--quiet"><span class="ph__mark"></span></span>'
    : `<span class="${cx('ph', o.small && 'ph--sm')}">
        <span class="ph__mark"></span>
        <span class="ph__title">${esc(o.title || '')}</span>
        ${o.hint ? `<span class="ph__hint">${esc(o.hint)}</span>` : ''}
      </span>`;
  return `<div class="${cls}" role="img" aria-label="${esc(o.title || t('about.galleryTitle'))}">
    ${tag}
    <span class="ph-inner">${inner}</span>
  </div>`;
}

/* ---------- Chips / badges ---------- */
export const chip = (ic, text) => `<span class="chip">${icon(ic)}${esc(text)}</span>`;
export const badge = (text, cls = '') => `<span class="${cx('badge', cls)}">${esc(text)}</span>`;
export const liveChip = (text) => `<span class="chip chip--live"><span class="dot-live"></span>${esc(text)}</span>`;

/* ---------- Декоративный объект «орбита» ----------
   Собственная графика: три кольца, световое ядро и знак клиники.
   Не сток-иллюстрация и не тяжёлая 3D-сцена. */
export function orbit(centerIcon = 'tooth') {
  return `<div class="why__orbit-wrap" data-reveal="scale">
    <div class="orbit" aria-hidden="true">
      <span class="orbit__glow"></span>
      <span class="orbit__ring orbit__ring--1"></span>
      <span class="orbit__ring orbit__ring--2"></span>
      <span class="orbit__ring orbit__ring--3"></span>
      <span class="orbit__core parallax">${icon(centerIcon)}</span>
    </div>
  </div>`;
}

/* ---------- Accordion: частые вопросы ----------
   Первый вопрос открыт. Ответы всегда есть в разметке, закрытые только свёрнуты. */
export function accordion(items) {
  return `<div data-stagger="60">${items.map((it, i) => `
    <div class="acc" data-acc data-open="${i === 0}" data-reveal="up-sm">
      <h3><button type="button" class="acc__btn" aria-expanded="${i === 0}" aria-controls="faq-${i + 1}">
        <span>${esc(it.q)}</span>
        <span class="acc__ico">${icon('chevronDown')}</span>
      </button></h3>
      <div class="acc__panel" id="faq-${i + 1}"><p class="acc__inner">${esc(it.a)}</p></div>
    </div>`).join('')}</div>`;
}

/* ---------- Tabs ----------
   Содержимое всех вкладок есть в разметке, у неактивных — атрибут hidden */
export const tabs = (items) =>
  `<div class="tabs" role="tablist">${items.map((it, i) =>
    `<button type="button" class="tab" role="tab" id="tab-${it.id}" aria-controls="panel-${it.id}" data-tab="${it.id}" aria-selected="${i === 0}">${esc(it.label)}</button>`).join('')}</div>`;
export const tabPanel = (id, html, hidden) =>
  `<div role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" data-panel="${id}"${hidden ? ' hidden' : ''}>${html}</div>`;

/* ---------- Breadcrumbs ---------- */
export function crumbs() {
  const steps = trail();
  const here = steps.pop();
  return `<nav class="crumbs" aria-label="breadcrumb">
    ${steps.map((s) => `<a href="${href(s.page, s.slug)}">${esc(s.label)}</a>${icon('chevronRight')}`).join('')}<span aria-current="page">${esc(here.label)}</span>
  </nav>`;
}

/* ---------- Avatar & rating ---------- */
export const avatar = (name) => name
  ? `<span class="avatar">${esc(initials(name))}</span>`
  : `<span class="avatar avatar--ph" aria-hidden="true"></span>`;
/** Звёзды оценки: n закрашенных из max (n = 0 — пустая шкала) */
export const stars = (n = 0, max = 5) =>
  `<span class="${cx('stars', !n && 'stars--empty')}" aria-hidden="true">${Array.from({ length: max }, (_, i) => iconFilled('star', n && i >= Math.round(n) ? 'is-off' : '')).join('')}</span>`;

/** Своё фото услуги, если оно загружено (админка → «Фотографии» → «Карточки услуг»):
 *  ключ слота 'service-therapy' или null */
export const servicePhoto = (slug) => (PHOTO_FILES[servicePhotoKey(slug)] ? servicePhotoKey(slug) : null);

/* ---------- Service card ----------
   Светлая карточка: слева значок, название, описание и «Уточнить цену»,
   справа — фото услуги (админка → «Фотографии» → «Карточки услуг»).
   Снимки для карточек — горизонтальные 4:3: левая половина белая (под текст),
   сам объект — в овале справа. Фокус фото из админки, если задан, учитывается. */

/** Пока у услуги нет своего фото, на главной и в «Услугах» эти две карточки
 *  берут общее фото клиники, если оно загружено (так и подписано в админке у этих мест).
 *  Заглушку с логотипом овал разрезал бы пополам — без фото карточка просто светлая. */
const SERVICE_FALLBACK_PHOTO = { therapy: 'cabinet', whitening: 'equipment' };
/** Ширина карточки по экрану: 1 / 2 / 3 в ряд; шире 1440 px карточка уже не растёт. */
const SVC_SIZES = '(max-width: 639px) 100vw, (max-width: 959px) 50vw, (max-width: 1439px) 34vw, 460px';

/** o.h — уровень заголовка карточки: h2 прямо под заголовком страницы, h3 внутри раздела */
function svcCard(slug, o) {
  const s = SERVICES.find((x) => x.slug === slug);
  const price = priceFrom(s?.price);
  const name = t(`services.items.${slug}.name`);
  const spare = o.fallback ? SERVICE_FALLBACK_PHOTO[slug] : null;
  const photo = servicePhoto(slug) || (spare && PHOTO_FILES[spare] ? spare : null);
  const media = photo
    ? `<div class="svc__media">${frame(photo, { fill: true, quiet: true, title: name, sizes: SVC_SIZES })}</div>`
    : '';
  return `<a class="${cx('svc', photo && 'svc--photo')}" href="${href('services', slug)}" data-reveal="rise">
    ${media}
    <span class="icon-tile">${icon(s?.icon || 'tooth')}</span>
    <${o.h} class="svc__title">${esc(name)}</${o.h}>
    <span class="svc__desc">${esc(t(`services.items.${slug}.short`))}</span>
    <span class="svc__foot">
      <span class="svc__price">${esc(price || t('common.askPrice'))}</span>
      <span class="svc__arrow">${icon('arrowUpRight')}</span>
    </span>
  </a>`;
}

/** Сетка карточек услуг — ровные ряды: 3 / 2 / 1 в ряд по ширине экрана,
 *  неполный последний ряд — по центру.
 *  o.fallback: false — без общего фото клиники на карточках без своего фото. */
export function servicesGrid(slugs, { fallback = true, h = 'h3' } = {}) {
  return `<div class="services" data-stagger="70">
    ${slugs.map((slug) => svcCard(slug, { fallback, h })).join('')}
  </div>`;
}

/* ---------- Note ---------- */
export const note = (text, kind = '') =>
  `<div class="${cx('note', kind === 'info' && 'note--info')}" data-reveal="up-sm">${icon(kind === 'info' ? 'info' : 'alert')}<p>${esc(text)}</p></div>`;

/* ---------- CTA band ---------- */
export function ctaBand() {
  return `<section class="section section--tight"><div class="container">
    <div class="ctaband" data-reveal="rise">
      <div class="ctaband__inner">
        <div>
          <h2>${maskLine(esc(t('home.cta.title')))}</h2>
          <p>${esc(t('home.cta.lead'))}</p>
          <div class="row mt-3">
            <span class="chip chip--ink">${icon('clock')}${esc(t('home.cta.note'))}</span>
          </div>
        </div>
        <div class="ctaband__actions">
          ${bookBtn({ variant: 'onink', block: true, size: 'lg' })}
          <div class="row">
            ${btn({ variant: 'outline-ink', label: t('common.telegram'), icon: 'telegram', href: CLINIC.telegram, target: '_blank' })}
            ${btn({ variant: 'outline-ink', label: t('common.whatsapp'), icon: 'whatsapp', href: CLINIC.whatsapp, target: '_blank' })}
          </div>
          ${btn({ variant: 'outline-ink', label: CLINIC.phone, icon: 'phone', href: CLINIC.phoneHref, block: true })}
        </div>
      </div>
    </div>
  </div></section>`;
}

/* ---------- Page hero ---------- */
export function pageHero({ title, lead, meta, badgeIcon }) {
  return `<section class="phero">
    <div class="aurora"></div>
    <div class="dotgrid"></div>
    <div class="container">
      <div class="phero__inner">
        ${crumbs()}
        ${badgeIcon ? `<div class="mb-3" data-reveal="scale"><span class="icon-tile icon-tile--ink">${icon(badgeIcon)}</span></div>` : ''}
        <h1 data-reveal="fade">${maskLine(esc(title))}</h1>
        ${lead ? `<p class="lead mt-3" data-reveal="up" data-reveal-delay="2">${esc(lead)}</p>` : ''}
        ${meta ? `<div class="phero__meta" data-reveal="up" data-reveal-delay="3">${meta}</div>` : ''}
      </div>
    </div>
  </section>`;
}
