/* ============================================================
   TECHNOLOGY — тёмная секция «Технологии, которым доверяют»
   Здесь описано, как проходит приём. Конкретные модели
   оборудования не указываем: клиника не дала их перечень.
   ============================================================ */
import { esc, t, tl, href } from '../lib/core.js';
import { btn, frame, maskLine } from '../components/ui.js';

export function technologySection() {
  const items = tl('home.tech.items');
  return `<section class="section section--dark">
    <div class="aurora aurora--ink"></div>
    <div class="gridlines"></div>
    <div class="container container--wide">
      <div class="tech">

        <div class="tech__visual" data-reveal="clip">
          ${frame('equipment', { ratio: '4/4.6', tint: true, tag: 'equipment', title: t('about.techTitle') })}
        </div>

        <div>
          <div class="eyebrow" data-reveal="fade">${esc(t('home.tech.eyebrow'))}</div>
          <h2 data-reveal="fade">${maskLine(esc(t('home.tech.title')))}</h2>
          <p class="lead mt-3" data-reveal="up" data-reveal-delay="3">${esc(t('home.tech.lead'))}</p>

          <div class="tech__list" data-stagger="90">
            ${items.map((it, i) => `<div class="tech__item" data-reveal="up">
              <i>${String(i + 1).padStart(2, '0')}</i>
              <b>${esc(it.t)}</b>
              <span>${esc(it.d)}</span>
            </div>`).join('')}
          </div>

          <div class="row mt-4" data-reveal="up">
            ${btn({ variant: 'onink', label: t('nav.about'), iconAfter: 'arrowUpRight', href: href('about') })}
            ${btn({ variant: 'outline-ink', label: t('nav.services'), iconAfter: 'arrowUpRight', href: href('services') })}
          </div>
        </div>

      </div>
    </div>
  </section>`;
}
