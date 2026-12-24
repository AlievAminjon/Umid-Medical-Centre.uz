import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { ratingText } from '../lib/content.js';
import { CLINIC, REVIEWS } from '../data/clinic.js';
import { btn, secHead, pageHero, ctaBand, stars, badge, maskLine } from '../components/ui.js';
import { reviewsEmpty, reviewSources, averageRating } from '../sections/reviews-strip.js';

export default function reviewsPage() {
  const avg = averageRating();
  return pageHero({
    title: t('reviews.title'),
    lead: t('reviews.lead'),
    badgeIcon: 'quote'
  }) + `
  <section class="section">
    <div class="container container--wide">
      <div class="rating-hero" data-reveal="up">
        <div>
          <div class="rating-hero__score">${avg ? ratingText(avg) : '—'}</div>
          <div class="small muted mt-2">${esc(t('reviews.ratingLabel'))}</div>
        </div>
        <div>
          ${stars(avg)}
          <div class="small muted mt-2">${REVIEWS.length} ${esc(t('reviews.countLabel'))}</div>
        </div>
        ${REVIEWS.length ? '' : badge(t('reviews.pending'), 'badge--soon')}
      </div>

      <div class="mt-4">${reviewsEmpty()}</div>

      <div class="mt-6">
        ${secHead({ title: t('reviews.sourcesTitle'), lead: t('reviews.sourcesLead') })}
        ${reviewSources()}
      </div>
    </div>
  </section>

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
