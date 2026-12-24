/* ============================================================
   Каркас страницы: topline, header, language switcher,
   mobile menu, bottom bar, floating actions, footer.
   Какие блоки входят в страницу — SHELL в pages/index.js.
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, href, hrefLang, assetUrl, state, langMeta } from '../lib/core.js';
import { CLINIC, LANGS, SERVICES, DOCUMENTS, SOCIALS, BRANCHES } from '../data/clinic.js';
import { LOGO } from '../lib/assets.js';
import { btn, bookBtn } from './ui.js';

const NAV = ['about', 'services', 'prices', 'doctors', 'reviews', 'patients', 'contacts'];

/* ---------- «К содержимому»: первая остановка клавиши Tab ---------- */
export const skipLink = () => `<a class="skip-link" href="#view">${esc(t('common.skip'))}</a>`;

/* ---------- Language switcher ----------
   Языки — обычные ссылки на ту же страницу: их видит поиск, и они работают без скрипта */
const langLink = (l, cls, inner) =>
  `<a${cls ? ` class="${cls}"` : ''} href="${hrefLang(l.code)}" hreflang="${l.htmlLang}" lang="${l.htmlLang}" data-lang="${l.code}"${l.code === state.lang ? ' aria-current="true"' : ''}>${inner}</a>`;

const langMenu = (cls) => LANGS.map((l) => langLink(l, cls, `
      <span class="lang__flag">${l.label}</span>
      <span class="lang__native">${esc(l.native)}<small>${esc(l.en)}</small></span>
    `)).join('');

function langSwitcher() {
  const cur = langMeta(state.lang);
  return `<div class="lang" data-open="false">
    <button type="button" class="lang__toggle" aria-expanded="false" aria-controls="lang-menu" aria-label="${esc(t('common.chooseLanguage'))}">
      ${icon('globe')}<span class="lang__code">${cur.label}</span>${icon('chevronDown', 'chev')}
    </button>
    <nav class="lang__menu" id="lang-menu" aria-label="${esc(t('common.language'))}">${langMenu('lang__item')}</nav>
  </div>`;
}

/** Отметка текущего раздела в меню */
const current = (route, page) => (route.page === page ? ' aria-current="page"' : '');

/* ---------- Header ---------- */
export function header(route) {
  return `<header class="header">
    <div class="topline">
      <div class="container">
        <div class="row">
          ${BRANCHES.map((b, i) => `${i ? '<i class="topline__sep"></i>' : ''}<span>${icon('pin')} ${esc(t(b.short))}</span>`).join('')}
        </div>
        <div class="row">
          <span class="topline__hours">${icon('clock')} ${esc(t('common.hours'))}</span>
          <i class="topline__sep"></i>
          <a href="${CLINIC.phoneHref}">${esc(CLINIC.phone)}</a>
        </div>
      </div>
    </div>

    <div class="header__bar">
      <div class="container container--wide header__inner">
        <a class="brand" href="${href('home')}" aria-label="${esc(CLINIC.name)}">
          <img class="brand__mark" src="${assetUrl(LOGO.mark)}" alt="${esc(CLINIC.name)}" width="44" height="38">
          <span class="brand__text">
            <span class="brand__name">UMID</span>
            <span class="brand__sub">${esc(t('common.brandSub'))}</span>
          </span>
        </a>

        <nav class="nav" aria-label="${esc(t('common.menu'))}">
          ${NAV.map((p) => `<a class="nav__link" href="${href(p)}"${current(route, p)}>${esc(t('nav.' + p))}</a>`).join('')}
        </nav>

        <div class="header__actions">
          <a class="header__phone" href="${CLINIC.phoneHref}">
            <b>${esc(CLINIC.phone)}</b>
            <span><span class="dot-live"></span>${esc(t('common.hoursShort'))}</span>
          </a>
          <a class="icon-btn icon-btn--tg" href="${CLINIC.telegram}" target="_blank" rel="noopener" aria-label="Telegram">${icon('telegram')}</a>
          <a class="icon-btn icon-btn--wa" href="${CLINIC.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('whatsapp')}</a>
          ${langSwitcher()}
          ${bookBtn({ label: t('common.book'), size: 'sm', icon: null })}
          <button type="button" class="icon-btn burger" data-menu-toggle aria-label="${esc(t('common.menu'))}" aria-expanded="false" aria-controls="mmenu">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
    </div>
  </header>`;
}

/* ---------- Mobile menu — premium fullscreen ---------- */
export function mobileMenu(route) {
  return `<div class="mmenu" id="mmenu">
    <div class="mmenu__inner">
      <nav class="mmenu__nav" aria-label="${esc(t('common.menu'))}">
        ${['home', ...NAV].map((p, i) => `
          <a class="mmenu__link" href="${href(p)}"${current(route, p)}>
            <span>${esc(t('nav.' + p))}</span>
            <span class="mmenu__num">${String(i + 1).padStart(2, '0')}</span>
            ${icon('chevronRight')}
          </a>`).join('')}
      </nav>

      <div>
        <div class="mmenu__label">${esc(t('common.language'))}</div>
        <div class="mmenu__langs">${langMenu('mmenu__lang')}</div>
      </div>

      <div>
        <div class="mmenu__label">${esc(t('common.book'))}</div>
        <div class="mmenu__contact">
          ${bookBtn({ block: true, size: 'lg' })}
          ${btn({ variant: 'tg', label: 'Telegram', icon: 'telegram', href: CLINIC.telegram, target: '_blank', block: true })}
          ${btn({ variant: 'wa', label: 'WhatsApp', icon: 'whatsapp', href: CLINIC.whatsapp, target: '_blank', block: true })}
          ${btn({ variant: 'ghost', label: CLINIC.phone, icon: 'phone', href: CLINIC.phoneHref, block: true })}
        </div>
      </div>

      <div class="mmenu__foot">
        ${icon('pin')}
        <span>${BRANCHES.map((b) => esc(t(b.short))).join('<br>')}<br>${esc(t('common.hours'))}</span>
      </div>
    </div>
  </div>`;
}

/* ---------- Mobile bottom bar ---------- */
export function bottomBar() {
  return `<nav class="bottombar" aria-label="${esc(t('common.bookLong'))}">
    <div class="bottombar__grid">
      <a class="bottombar__item" href="${CLINIC.phoneHref}">${icon('phone')}<span>${esc(t('common.call'))}</span></a>
      <a class="bottombar__item bottombar__item--tg" href="${CLINIC.telegram}" target="_blank" rel="noopener">${icon('telegram')}<span>Telegram</span></a>
      <a class="bottombar__item bottombar__item--wa" href="${CLINIC.whatsapp}" target="_blank" rel="noopener">${icon('whatsapp')}<span>WhatsApp</span></a>
      <button type="button" class="bottombar__item bottombar__item--cta" data-book>${icon('calendar')}<span>${esc(t('common.book'))}</span></button>
    </div>
  </nav>`;
}

/* ---------- Desktop floating actions ----------
   Минималистичные кнопки; подпись раскрывается при наведении. */
function floater(tag, mod, ic, label, attrs) {
  return `<${tag} class="floater floater--${mod}" ${attrs} aria-label="${esc(label)}">
    <span class="floater__label" aria-hidden="true">${esc(label)}</span>${icon(ic)}
  </${tag}>`;
}

export function floaters() {
  return `<div class="floaters">
    ${floater('a', 'tg', 'telegram', 'Telegram', `href="${CLINIC.telegram}" target="_blank" rel="noopener"`)}
    ${floater('a', 'wa', 'whatsapp', 'WhatsApp', `href="${CLINIC.whatsapp}" target="_blank" rel="noopener"`)}
    ${floater('a', 'call', 'phone', CLINIC.phone, `href="${CLINIC.phoneHref}"`)}
    ${floater('button', 'top', 'arrowUp', t('common.toTop'), 'type="button" data-scroll-top')}
  </div>`;
}

/** Названия соцсетей — бренды, не переводятся */
export const SOCIAL_LABELS = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok' };

/* ---------- Footer ---------- */

/** Колонка ссылок подвала с подписью */
const footerNav = (id, title, links) => `<nav aria-labelledby="footer-${id}">
          <p class="footer__title" id="footer-${id}">${esc(t(title))}</p>
          <div class="footer__links">${links.map(([label, url]) => `<a href="${url}">${esc(label)}</a>`).join('')}</div>
        </nav>`;

export function footer() {
  return `<footer class="footer">
    <div class="container container--wide">
      <div class="footer__top">
        <p class="footer__slogan">${esc(t('footer.slogan'))}</p>
        <div class="row footer__cta">
          ${bookBtn({ variant: 'onink', size: 'lg' })}
          ${btn({ variant: 'outline-ink', label: CLINIC.phone, icon: 'phone', href: CLINIC.phoneHref, size: 'lg' })}
        </div>
      </div>

      <div class="footer__grid">
        <div>
          <img class="footer__logo" src="${assetUrl(LOGO.full)}" alt="${esc(CLINIC.name)}" width="140" height="54" loading="lazy">
          <p class="footer__about">${esc(t('footer.about'))}</p>
          <div class="footer__social">
            <a class="icon-btn" href="${CLINIC.telegram}" target="_blank" rel="noopener" aria-label="Telegram">${icon('telegram')}</a>
            <a class="icon-btn" href="${CLINIC.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('whatsapp')}</a>
            <a class="icon-btn" href="${CLINIC.phoneHref}" aria-label="${esc(t('common.call'))}">${icon('phone')}</a>
            ${SOCIALS.map((s) => `<a class="icon-btn" href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(SOCIAL_LABELS[s.id] || s.id)}">${icon(s.id)}</a>`).join('')}
          </div>
        </div>

        ${footerNav('nav', 'footer.navTitle', ['about', 'prices', 'doctors', 'reviews', 'patients', 'contacts'].map((p) => [t('nav.' + p), href(p)]))}

        ${footerNav('services', 'footer.servicesTitle', [
          ...SERVICES.slice(0, 6).map((s) => [t(`services.items.${s.slug}.name`), href('services', s.slug)]),
          [t('common.all'), href('services')]
        ])}

        <div>
          <p class="footer__title">${esc(t('footer.contactsTitle'))}</p>
          <div class="footer__contact">
            ${BRANCHES.map((b) => `<div class="footer__item">${icon('pin')}<span>${esc(t(b.full))}</span></div>`).join('')}
            <div class="footer__item">${icon('phone')}<a href="${CLINIC.phoneHref}">${esc(CLINIC.phone)}</a></div>
            <div class="footer__item">${icon('clock')}<span>${esc(t('common.hours'))}</span></div>
          </div>
          ${footerNav('docs', 'footer.docsTitle', DOCUMENTS.filter((d) => d.route).map((d) => [t(`patients.documents.${d.id}.t`), href(d.route)]))}
        </div>
      </div>

      <p class="footer__disclaimer">${esc(t('footer.disclaimer'))}</p>

      <div class="footer__bottom">
        <span>© ${new Date().getFullYear()} ${esc(CLINIC.name)}. ${esc(t('footer.rights'))}</span>
        <span class="row footer__legal">
          <a href="${href('privacy')}">${esc(t('nav.privacy'))}</a>
          <a href="${href('terms')}">${esc(t('nav.terms'))}</a>
        </span>
        <span class="row footer__langs">
          ${icon('language')}
          ${LANGS.map((l) => langLink(l, '', l.label)).join('')}
        </span>
      </div>
    </div>
  </footer>`;
}
