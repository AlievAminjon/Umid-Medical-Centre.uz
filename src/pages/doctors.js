import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { CLINIC, DOCTORS } from '../data/clinic.js';
import { isPlaceholder, pickText, doctorPhoto } from '../lib/content.js';
import { btn, bookBtn, frame, pageHero, ctaBand, note, chip, maskLines, secHead } from '../components/ui.js';
import { doctorCard, doctorsStage, doctorFacts, hasPlaceholders, STAGE_SIZE } from '../sections/doctors-stage.js';

export function doctorsPage() {
  return pageHero({
    title: t('doctors.title'),
    lead: t('doctors.lead'),
    crumbItems: [{ label: t('nav.home'), href: href('home') }, { label: t('nav.doctors') }],
    meta: `${chip('users', t('doctors.specialtyLabel'))}${chip('language', t('doctors.langsValue'))}`
  }) + `
  <section class="section">
    <div class="container container--wide">
      ${doctorsStage()}
      ${DOCTORS.length > STAGE_SIZE ? `<div class="docs mt-5" data-stagger="90">
        ${DOCTORS.slice(STAGE_SIZE).map((d, i) => doctorCard(d, i)).join('')}
      </div>` : ''}
      ${hasPlaceholders() || !DOCTORS.length ? `<div class="mt-5">${note(t('doctors.placeholderLead'), 'info')}</div>` : ''}
    </div>
  </section>

  <section class="section section--sky">
    <div class="container container--wide">
      ${secHead({
        eyebrow: t('doctors.specialtyLabel'),
        titleLines: [esc(t('doctors.ctaTitle'))],
        lead: t('doctors.ctaLead'),
        center: true
      })}
      <div class="row" style="justify-content:center" data-reveal="up">
        ${bookBtn({ size: 'lg' })}
        ${btn({ variant: 'ghost', label: CLINIC.phone, icon: 'phone', href: CLINIC.phoneHref, size: 'lg' })}
      </div>
    </div>
  </section>` + ctaBand();
}

export function doctorPage(slug) {
  const d = DOCTORS.find((x) => x.slug === slug);
  const facts = doctorFacts(d);
  const name = facts.name;
  const spec = facts.role;
  const ph = isPlaceholder(d);
  const bio = pickText(d.bio);
  const file = doctorPhoto(d);
  const others = DOCTORS.filter((x) => x.slug !== slug).slice(0, 3);
  const row = (label, value) => value
    ? `<div><b>${esc(label)}</b><div class="muted" style="white-space:pre-line">${esc(value)}</div></div>`
    : '';
  const rows = [
    row(t('doctors.specialtyLabel'), spec),
    row(t('doctors.card.experience'), facts.exp),
    row(t('doctors.card.education'), facts.edu),
    row(t('doctors.card.focus'), facts.focus),
    row(t('doctors.card.langs'), facts.langs)
  ].filter(Boolean);

  return pageHero({
    title: name,
    lead: spec,
    crumbItems: [
      { label: t('nav.home'), href: href('home') },
      { label: t('nav.doctors'), href: href('doctors') },
      { label: name }
    ],
    meta: `${facts.exp ? chip('award', `${t('doctors.card.experience')}: ${facts.exp}`) : ''}
           ${facts.langs ? chip('language', facts.langs) : ''}`
  }) + `
  <section class="section">
    <div class="container container--wide">
      <div class="split split--wide">
        <div data-reveal="clip">${file
          ? frame('team', { file, pos: d.photoPos, ratio: '4/4.6', shape: 'soft', title: name, sizes: '(max-width: 899px) 100vw, 45vw' })
          : ph
            ? frame('team', { ratio: '4/4.6', shape: 'soft', tag: 'doctor', title: t('doctors.photoNote'), hint: t('doctors.placeholderLead') })
            : frame('team', { ratio: '4/4.6', shape: 'soft', quiet: true, title: name })}</div>
        <div>
          <div class="eyebrow" data-reveal="fade">${esc(t('doctors.specialtyLabel'))}</div>
          <h2 data-reveal="fade">${maskLines([esc(t('doctors.profileTitle'))])}</h2>
          ${ph
            ? `<p class="lead mt-3" data-reveal="up" data-reveal-delay="3">${esc(t('doctors.profileLead'))}</p>`
            : bio ? `<p class="lead mt-3" data-reveal="up" data-reveal-delay="3" style="white-space:pre-line">${esc(bio)}</p>` : ''}

          <div class="card card--flat mt-4" style="border-color:var(--sky-200)" data-reveal="up">
            <div class="grid" style="gap:16px">
              ${rows.join('<hr class="divider">')}
            </div>
          </div>

          <div class="row mt-4" data-reveal="up">
            ${bookBtn({ label: t('doctors.card.book'), service: d.specialty })}
            ${btn({ variant: 'ghost', label: t('nav.doctors'), iconAfter: 'arrowUpRight', href: href('doctors') })}
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section section--paper">
    <div class="container container--wide">
      ${others.length ? `${secHead({
        eyebrow: t('nav.doctors'),
        titleLines: [esc(t('home.doctors.title'))],
        right: btn({ variant: 'ghost', label: t('home.doctors.cta'), iconAfter: 'arrowUpRight', href: href('doctors') })
      })}
      <div class="docs" data-stagger="90">
        ${others.map((x, i) => doctorCard(x, i)).join('')}
      </div>` : ''}
      <div class="${others.length ? 'mt-5 ' : ''}card card--tint" data-reveal="up">
        <span class="icon-tile icon-tile--ink">${icon('handshake')}</span>
        <h3 class="mt-3">${esc(t('doctors.ctaTitle'))}</h3>
        <p class="muted mt-2">${esc(t('doctors.ctaLead'))}</p>
        <div class="row mt-3">
          ${bookBtn({ size: 'sm' })}
          ${btn({ variant: 'ghost', label: t('common.call'), icon: 'phone', href: CLINIC.phoneHref, size: 'sm' })}
        </div>
      </div>
    </div>
  </section>` + ctaBand();
}
