/* ============================================================
   PRICES TEASER — направления прайса и честная оговорка
   о том, что окончательная стоимость определяется после осмотра.
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, tl, href } from '../lib/core.js';
import { CLINIC, HOME_FAQ } from '../data/clinic.js';
import { PRICE_CATEGORIES } from '../data/schema.js';
import { btn, note, accordion, secHead, maskLine } from '../components/ui.js';

export function pricesTeaser() {
  return `<section class="section">
    <div class="container container--wide">
      <div class="split split--rev">

        <div data-reveal="right">
          <div class="card card--tint pcats">
            ${PRICE_CATEGORIES.map((c) => `<a class="pcat" href="${href('prices')}">
              <span class="icon-tile icon-tile--sm">${icon(c.icon)}</span>
              <span class="pcat__name">${esc(t(`prices.categories.${c.id}.name`))}</span>
            </a>`).join('')}
          </div>
        </div>

        <div>
          <div class="eyebrow" data-reveal="fade">${esc(t('home.prices.eyebrow'))}</div>
          <h2 data-reveal="fade">${maskLine(esc(t('home.prices.title')))}</h2>
          <p class="lead mt-3" data-reveal="up" data-reveal-delay="3">${esc(t('home.prices.lead'))}</p>
          <div class="mt-4">${note(t('prices.note'))}</div>
          <div class="row mt-4" data-reveal="up">
            ${btn({ variant: 'primary', label: t('home.prices.cta'), iconAfter: 'arrowUpRight', href: href('prices') })}
            ${btn({ variant: 'ghost', label: t('common.askPrice'), icon: 'chat', href: CLINIC.telegram, target: '_blank' })}
          </div>
        </div>

      </div>
    </div>
  </section>`;
}

export function faqSection() {
  const items = tl('patients.faq').slice(0, HOME_FAQ);
  return `<section class="section section--stone">
    <div class="container container--narrow">
      ${secHead({
        eyebrow: t('home.faq.eyebrow'),
        title: t('home.faq.title'),
        lead: t('home.faq.lead'),
        center: true
      })}
      ${accordion(items)}
      <div class="mt-4 tc" data-reveal="up">
        ${btn({ variant: 'ghost', label: t('home.faq.cta'), iconAfter: 'arrowUpRight', href: href('patients') })}
      </div>
    </div>
  </section>`;
}
