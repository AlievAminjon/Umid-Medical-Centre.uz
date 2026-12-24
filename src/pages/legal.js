import { esc, t, tl, href } from '../lib/core.js';
import { btn, chip, pageHero, note, ctaBand, maskLine } from '../components/ui.js';

export function legalPage(kind) {
  const base = `legal.${kind}`;
  const blocks = tl(`${base}.blocks`);
  return pageHero({
    title: t(`${base}.title`),
    lead: t(`${base}.lead`),
    badgeIcon: 'doc'
  }) + `
  <section class="section">
    <div class="container">
      <div class="prose" data-stagger="60">
        ${blocks.map((b) => `
          <div data-reveal="up-sm">
            <h2>${esc(b.h)}</h2>
            ${b.p ? `<p>${esc(b.p)}</p>` : ''}
            ${b.list ? `<ul>${b.list.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>` : ''}
          </div>
        `).join('')}
      </div>
      <div class="mt-5 measure">${note(t('legal.updated'), 'info')}</div>
      <div class="row mt-4" data-reveal="up">
        ${btn({ variant: 'ghost', label: t('nav.patients'), iconAfter: 'arrowUpRight', href: href('patients') })}
        ${btn({ variant: 'ghost', label: t('nav.contacts'), iconAfter: 'arrowUpRight', href: href('contacts') })}
      </div>
    </div>
  </section>`;
}

export function notFoundPage() {
  return `<section class="nf">
    <div class="aurora"></div>
    <div class="dotgrid"></div>
    <div class="container container--narrow">
      <div class="nf__code" data-reveal="scale" aria-hidden="true">404</div>
      <h1 class="h2" data-reveal="fade">${maskLine(esc(t('notFound.title')))}</h1>
      <p class="lead mt-3" data-reveal="up" data-reveal-delay="2">${esc(t('notFound.lead'))}</p>
      <div class="row row--center mt-4" data-reveal="up" data-reveal-delay="3">
        ${btn({ variant: 'primary', label: t('notFound.cta'), iconAfter: 'arrowRight', href: href('home'), size: 'lg' })}
        ${btn({ variant: 'ghost', label: t('nav.services'), href: href('services') })}
        ${btn({ variant: 'ghost', label: t('nav.contacts'), href: href('contacts') })}
      </div>
      <div class="row row--center nf__facts mt-5" data-reveal="up" data-reveal-delay="4">
        ${chip('phone', t('common.call'))}
        ${chip('clock', t('common.hours'))}
      </div>
    </div>
  </section>` + ctaBand();
}
