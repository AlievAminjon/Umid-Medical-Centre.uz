/* ============================================================
   REVIEWS — только реальные отзывы с внешних площадок.
   Их добавляют в админке (/admin → «Отзывы») вместе со ссылкой
   на источник. Пока отзывов нет — честное пустое состояние.
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, href, langMeta, state } from '../lib/core.js';
import { REVIEWS, REVIEW_SOURCES } from '../data/clinic.js';
import { btn, secHead, stars, avatar, badge } from '../components/ui.js';

/** «12 октября 2026 г.» на языке страницы */
function reviewDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat(langMeta(state.lang).htmlLang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(iso + 'T00:00:00Z'));
  } catch { return iso; }
}

/** Средняя оценка с одним знаком после запятой: 4,8 */
export function averageRating() {
  if (!REVIEWS.length) return 0;
  return REVIEWS.reduce((a, r) => a + (Number(r.rating) || 0), 0) / REVIEWS.length;
}

function reviewCard(r) {
  const source = r.source && r.source !== 'other' ? t('reviews.sources.' + r.source) : '';
  const meta = [source, reviewDate(r.date)].filter(Boolean).join(' · ');
  return `<article class="review" data-reveal="rise">
    <span class="sr-only">${esc(String(r.rating))}/5</span>
    ${stars(r.rating)}
    <p class="review__q" style="white-space:pre-line">${esc(r.text)}</p>
    <div class="review__by">${avatar(r.author)}<div><b>${esc(r.author)}</b>${meta ? `<div class="small muted">${esc(meta)}</div>` : ''}</div>
      ${r.url ? `<a class="icon-btn" style="margin-left:auto" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="${esc(t('reviews.source'))}">${icon('arrowUpRight')}</a>` : ''}
    </div>
  </article>`;
}

/** Отзывы карточками; limit — сколько показать (на главной — последние 3) */
export function reviewsEmpty(limit = 0) {
  if (REVIEWS.length) {
    const list = limit ? REVIEWS.slice(0, limit) : REVIEWS;
    return `<div class="reviews" data-stagger="80">${list.map(reviewCard).join('')}</div>`;
  }
  return `<div class="empty" data-reveal="scale">
    <span class="icon-tile icon-tile--lg">${icon('quote')}</span>
    <b>${esc(t('reviews.emptyTitle'))}</b>
    <p>${esc(t('reviews.emptyText'))}</p>
  </div>`;
}

export function reviewSources() {
  return `<div class="sources" data-reveal="up">
    ${REVIEW_SOURCES.map((s) => s.url
      ? `<a class="source" href="${esc(s.url)}" target="_blank" rel="noopener">${icon('star')}${esc(t('reviews.sources.' + s.id))}</a>`
      : `<span class="source" data-disabled="true">${icon('star')}${esc(t('reviews.sources.' + s.id))} ${badge(t('common.soon'), 'badge--soon')}</span>`
    ).join('')}
  </div>`;
}

export function reviewsSection() {
  return `<section class="section section--paper">
    <div class="container container--wide">
      ${secHead({
        eyebrow: t('home.reviews.eyebrow'),
        titleLines: [esc(t('home.reviews.title'))],
        lead: t('home.reviews.lead'),
        right: btn({ variant: 'ghost', label: t('nav.reviews'), iconAfter: 'arrowUpRight', href: href('reviews') })
      })}
      ${reviewsEmpty(3)}
      <div class="mt-4">${reviewSources()}</div>
    </div>
  </section>`;
}
