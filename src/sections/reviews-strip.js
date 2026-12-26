/* ============================================================
   REVIEWS — только реальные отзывы с внешних площадок.
   Их добавляют в админке (/admin → «Отзывы») вместе со ссылкой
   на источник. Нет ни отзывов, ни ссылок на площадки — раздела
   на сайте нет, он появится вместе с данными.
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { REVIEWS, REVIEW_SOURCES } from '../data/clinic.js';
import { longDate } from '../lib/content.js';
import { btn, secHead, stars, avatar } from '../components/ui.js';

/** Средняя оценка без округления (до «4,8» её приводит ratingText); отзывов нет — 0 */
export function averageRating() {
  if (!REVIEWS.length) return 0;
  return REVIEWS.reduce((a, r) => a + (Number(r.rating) || 0), 0) / REVIEWS.length;
}

function reviewCard(r) {
  const source = r.source && r.source !== 'other' ? t('reviews.sources.' + r.source) : '';
  const meta = [source, longDate(r.date)].filter(Boolean).join(' · ');
  return `<article class="review" data-reveal="rise">
    <span class="sr-only">${esc(String(r.rating))}/5</span>
    ${stars(r.rating)}
    <p class="review__q">${esc(r.text)}</p>
    <div class="review__by">${avatar(r.author)}<div><b>${esc(r.author)}</b>${meta ? `<div class="small muted">${esc(meta)}</div>` : ''}</div>
      ${r.url ? `<a class="icon-btn" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="${esc(t('reviews.source'))}">${icon('arrowUpRight')}</a>` : ''}
    </div>
  </article>`;
}

/** Отзывы карточками; limit — сколько показать (на главной — последние 3) */
export function reviewCards(limit) {
  if (!REVIEWS.length) return '';
  return `<div class="reviews" data-stagger="80">${REVIEWS.slice(0, limit).map(reviewCard).join('')}</div>`;
}

/** Кнопки площадок, у которых в админке указана ссылка */
export function reviewSources() {
  const list = REVIEW_SOURCES.filter((s) => s.url);
  if (!list.length) return '';
  return `<div class="sources" data-reveal="up">
    ${list.map((s) => `<a class="source" href="${esc(s.url)}" target="_blank" rel="noopener">${icon('star')}${esc(t('reviews.sources.' + s.id))}</a>`).join('')}
  </div>`;
}

export function reviewsSection() {
  const cards = reviewCards(3);
  const sources = reviewSources();
  if (!cards && !sources) return '';
  return `<section class="section section--paper">
    <div class="container container--wide">
      ${secHead({
        eyebrow: t('home.reviews.eyebrow'),
        title: t('home.reviews.title'),
        lead: t('home.reviews.lead'),
        right: btn({ variant: 'ghost', label: t('nav.reviews'), iconAfter: 'arrowUpRight', href: href('reviews') })
      })}
      ${cards}
      ${cards && sources ? `<div class="mt-4">${sources}</div>` : sources}
    </div>
  </section>`;
}
