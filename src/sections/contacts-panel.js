/* ============================================================
   CONTACTS — финальный контактный блок: адреса двух филиалов,
   режим, телефон, мессенджеры и карты. На каждой карте-схеме —
   подпись филиала и кнопки Google и Яндекс Карт. Точка основного
   филиала появится после того, как клиника подтвердит координаты.
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t } from '../lib/core.js';
import { CLINIC, SOCIALS, BRANCHES } from '../data/clinic.js';
import { SOCIAL_LABELS } from '../components/layout.js';
import { btn, bookBtn, secHead, note } from '../components/ui.js';

/** Карта-схема филиала: точка, подпись с адресом и кнопки карт */
function branchMap(b) {
  const name = `${t(b.label)}: ${t(b.full)}`;
  return `<div class="map map--${b.id}" data-reveal="scale" role="group" aria-label="${esc(name)}">
    <div class="map__pin">
      <span class="map__dot"></span>
      <div class="map__card">
        <b>${esc(t(b.label))}</b>
        <span>${esc(t(b.full))}</span>
      </div>
    </div>
    <div class="map__actions">
      ${btn({ variant: 'glass', label: t('contacts.openGoogle'), icon: 'mapPlus', href: b.map.google, target: '_blank', size: 'sm' })}
      ${btn({ variant: 'glass', label: t('contacts.openYandex'), icon: 'route', href: b.map.yandex, target: '_blank', size: 'sm' })}
    </div>
  </div>`;
}

/** Карты обоих филиалов (и подсказка, пока у основного нет точной точки) */
export function mapBlock() {
  return `<div class="maps">${BRANCHES.map(branchMap).join('')}</div>
    ${CLINIC.coords ? '' : `<div class="mt-3">${note(t('contacts.mapNote'), 'info')}</div>`}`;
}

/** Список контактных данных — используется на главной и в «Контактах». */
export function contactInfo() {
  const item = (ic, label, body, sub) => `<div class="cinfo__item" data-reveal="up-sm">
    <span class="icon-tile icon-tile--sm">${icon(ic)}</span>
    <div>
      <b>${esc(label)}</b>
      ${body}
      ${sub ? `<small>${esc(sub)}</small>` : ''}
    </div>
  </div>`;

  return `<div class="cinfo" data-stagger="80">
    ${BRANCHES.map((b) => item('pin', t(b.label), `<p>${esc(t(b.full))}</p>`)).join('')}
    ${item('phone', t('contacts.labels.phone'), `<p><a href="${CLINIC.phoneHref}">${esc(CLINIC.phone)}</a></p>`)}
    ${item('clock', t('contacts.labels.hours'), `<p>${esc(t('common.hours'))}</p>`, t('contacts.hoursNote'))}
    ${item('chat', t('contacts.labels.messengers'), `<div class="row mt-1">
      ${btn({ variant: 'tg', label: 'Telegram', icon: 'telegram', href: CLINIC.telegram, target: '_blank', size: 'sm' })}
      ${btn({ variant: 'wa', label: 'WhatsApp', icon: 'whatsapp', href: CLINIC.whatsapp, target: '_blank', size: 'sm' })}
    </div>`)}
    ${SOCIALS.length ? item('heart', t('contacts.labels.socials'), `<div class="row mt-1">
      ${SOCIALS.map((s) => btn({ variant: 'ghost', label: SOCIAL_LABELS[s.id] || s.id, icon: s.id, href: s.url, target: '_blank', size: 'sm' })).join('')}
    </div>`) : ''}
    ${item('route', t('contacts.landmarksTitle'), '', t('contacts.landmarksText'))}
  </div>`;
}

export function contactsSection() {
  return `<section class="section section--stone">
    <div class="container container--wide">
      ${secHead({
        eyebrow: t('home.contacts.eyebrow'),
        titleLines: [esc(t('home.contacts.title'))],
        lead: t('home.contacts.lead'),
        right: bookBtn({ size: 'lg' })
      })}
      <div class="contact-grid">
        <div>
          ${contactInfo()}
        </div>
        <div>
          ${mapBlock()}
        </div>
      </div>
    </div>
  </section>`;
}
