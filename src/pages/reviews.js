import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { ratingText, countText } from '../lib/content.js';
import { CLINIC, REVIEWS } from '../data/clinic.js';
import { btn, secHead, pageHero, ctaBand, stars, maskLine } from '../components/ui.js';
import { reviewCards, reviewSources, averageRating } from '../sections/reviews-strip.js';

/** Средняя оценка, отзывы и ссылки на площадки. Данных нет — нет и блока. */
function reviewsBlock() {
  const cards = reviewCards();
  const sources = reviewSources();
  if (!cards && !sources) return '';
  const avg = averageRating();
  const platforms = sources && `${secHead({ title: t('reviews.sourcesTitle') })}
        ${sources}`;
  return `
  <section class="section">
    <div class="container container--wide">
      ${cards && `<div class="rating-hero" data-reveal="up">
        <div>
          <div class="rating-hero__score">${ratingText(avg)}</div>
          <div class="small muted mt-2">${esc(t('reviews.ratingLabel'))}</div>
        </div>
        <div>
          ${stars(avg)}
          <div class="small muted mt-2">${esc(countText(REVIEWS.length, 'reviews.count'))}</div>
        </div>
      </div>

      <div class="mt-4">${cards}</div>`}
      ${cards && platforms ? `<div class="mt-6">${platforms}</div>` : platforms}
    </div>
  </section>
`;
}

export default function reviewsPage() {
  return pageHero({
    title: t('reviews.title'),
    lead: t('reviews.lead'),
    badgeIcon: 'quote'
  }) + reviewsBlock() + `
  <section class="section section--stone">
    <div class="container container--narrow tc">
      <div data-reveal="up">
        <span class="icon-tile icon-tile--ink mx-auto">${icon('chat')}</span>
        <h2 class="mt-3">${maskLine(esc(t('reviews.leaveTitle')))}</h2>
        <p class="lead mt-3 mx-auto measure--sm">${esc(t('reviews.leaveLead'))}</p>
      </div>
      <div class="row row--center mt-4" data-reveal="up">
        ${btn({ variant: 'tg', label: t('reviews.leaveCta'), icon: 'telegram', href: CLINIC.telegram, target: '_blank', size: 'lg' })}
        ${btn({ variant: 'ghost', label: t('common.call'), icon: 'phone', href: CLINIC.phoneHref, size: 'lg' })}
      </div>
    </div>
  </section>` + ctaBand();
}
