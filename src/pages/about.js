import { esc, t, tl } from '../lib/core.js';
import { secHead, frame, pageHero, ctaBand, chip, orbit, maskLine } from '../components/ui.js';
import { processSection } from '../sections/process.js';
import { technologySection } from '../sections/technology.js';
import { whyItem } from '../sections/why.js';

export default function aboutPage() {
  const story = tl('about.story');
  const values = tl('about.values');
  const gallery = tl('about.gallery');
  /* В мозаике ниже: в высокой левой ячейке — вертикальный кадр, справа горизонтальные */
  const photoKeys = ['facade', 'reception', 'cabinet', 'equipment', 'sterilization', 'team'];

  return pageHero({
    title: t('about.title'),
    lead: t('about.lead'),
    meta: `${chip('clock', t('common.hours'))}${chip('pin', t('common.branchesCities'))}`
  }) + `

  <section class="section">
    <div class="container container--wide">
      <div class="split split--wide">
        <div>
          <div class="eyebrow" data-reveal="fade">${esc(t('about.storyTitle'))}</div>
          <h2 data-reveal="fade">${maskLine(esc(t('about.storyTitle')))}</h2>
          <div data-stagger="90" class="mt-3">
            ${story.map((p) => `<p class="lead mt-3" data-reveal="up">${esc(p)}</p>`).join('')}
          </div>
        </div>
        <div class="mosaic" data-reveal="fade" data-stagger="120">
          ${frame('cabinet', { tag: '01', title: gallery[2]?.t, small: true, ratio: '3/4.75' })}
          ${frame('facade', { tag: '02', title: gallery[0]?.t, small: true })}
          ${frame('sterilization', { tag: '03', title: gallery[4]?.t, small: true })}
        </div>
      </div>
    </div>
  </section>

  <section class="section section--sky" data-parallax-scene>
    <div class="aurora"></div>
    <div class="container container--wide">
      ${secHead({ eyebrow: t('about.valuesTitle'), title: t('about.valuesTitle'), center: true })}
      <div class="why">
        <div class="why__col why__col--l" data-stagger="110">
          ${values.slice(0, 3).map((v, i) => whyItem(v, i, 'up-sm')).join('')}
        </div>
        ${orbit('shield')}
        <div class="why__col" data-stagger="110" data-stagger-from="140">
          ${values.slice(3, 6).map((v, i) => whyItem(v, i + 3, 'up-sm')).join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container container--wide">
      ${secHead({ eyebrow: t('about.galleryTitle'), title: t('about.galleryTitle') })}
      <div class="grid g-3 gallery" data-stagger="90">
        ${gallery.map((g, i) => `<div data-reveal="rise">
          ${frame(photoKeys[i], { ratio: i === 5 ? '16/9' : '4/3', tag: String(i + 1).padStart(2, '0'), title: g.t, hint: g.d, small: true, shape: 'soft' })}
        </div>`).join('')}
      </div>
    </div>
  </section>

  ${processSection()}
  ` + technologySection() + ctaBand();
}
