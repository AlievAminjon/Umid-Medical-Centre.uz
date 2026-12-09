/* ============================================================
   DOCTORS — крупный портрет + дополнительные карточки.
   Данные врачей заполняются в админке (/admin → «Врачи»).
   Пока карточка — заготовка (placeholder), она честно помечена
   как «Специалист клиники» с подписями «Уточняется».
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { DOCTORS } from '../data/clinic.js';
import { LOGO_MARK } from '../lib/assets.js';
import { isPlaceholder, doctorName, doctorRole, doctorExperience, doctorLangs, doctorPhoto, pickText, photoImg } from '../lib/content.js';
import { btn, secHead, note } from '../components/ui.js';

/** Подписи врача: у заготовок — «Уточняется», у заполненных пустые поля скрываются */
export function doctorFacts(d) {
  const ph = isPlaceholder(d);
  return {
    name: doctorName(d),
    role: doctorRole(d),
    exp: doctorExperience(d) || (ph ? t('doctors.pending') : ''),
    edu: pickText(d.education) || (ph ? t('doctors.pending') : ''),
    focus: pickText(d.focus) || (ph ? t('doctors.pending') : ''),
    langs: doctorLangs(d) || (ph ? t('doctors.langsValue') : '')
  };
}

/** Есть ли среди врачей заготовки без данных (тогда показываем пояснение) */
export const hasPlaceholders = () => DOCTORS.some(isPlaceholder);

/** Карточка врача. o.lead — крупный «главный» портрет. */
export function doctorCard(d, i = 0, o = {}) {
  const { name, role, exp, edu, langs } = doctorFacts(d);

  /* Фото врача — загружается в админке; без фото — аккуратная заглушка */
  const file = doctorPhoto(d);
  const photo = file
    ? photoImg(file, { alt: name, pos: d.photoPos, sizes: o.lead ? '(max-width: 899px) 100vw, 45vw' : '(max-width: 899px) 50vw, 25vw' })
    : `<span class="ph ph--sm"><img class="ph__mark" src="${LOGO_MARK}" alt="" aria-hidden="true"><span class="ph__title">${esc(t('doctors.photoNote'))}</span></span>`;

  const mod = [o.lead ? 'doc--lead' : '', o.compact ? 'doc--compact' : ''].filter(Boolean).join(' ');
  return `<article class="doc ${mod}" data-reveal="${o.lead ? 'clip' : 'rise'}" data-reveal-delay="${i}">
    <div class="doc__photo">
      ${photo}
      <div class="doc__hover">
        <b>${esc(name)}</b>
        <i>${esc(role)}</i>
        <ul>
          ${exp ? `<li>${icon('award')}<span>${esc(t('doctors.card.experience'))}: ${esc(exp)}</span></li>` : ''}
          ${edu ? `<li>${icon('doc')}<span>${esc(t('doctors.card.education'))}: ${esc(edu)}</span></li>` : ''}
          ${langs ? `<li>${icon('language')}<span>${esc(langs)}</span></li>` : ''}
        </ul>
      </div>
    </div>
    <div class="doc__body">
      <div>
        <div class="doc__name">${esc(name)}</div>
        <div class="doc__role">${esc(role)}</div>
      </div>
      <div class="doc__meta">
        ${exp ? `<div>${icon('award')}<span>${esc(t('doctors.card.experience'))}: ${esc(exp)}</span></div>` : ''}
        ${langs ? `<div>${icon('language')}<span>${esc(langs)}</span></div>` : ''}
      </div>
      <a class="link-arrow" href="${href('doctors', d.slug)}">${esc(t('common.more'))}${icon('arrowUpRight')}</a>
    </div>
  </article>`;
}

/** Сколько врачей помещается в композицию «крупный портрет + колонка» */
export const STAGE_SIZE = 4;

/** Композиция: один крупный портрет и колонка меньших (первые STAGE_SIZE врачей). */
export function doctorsStage() {
  const [lead, ...rest] = DOCTORS.slice(0, STAGE_SIZE);
  if (!lead) return '';
  return `<div class="docstage" data-stagger="110">
    ${doctorCard(lead, 0, { lead: true })}
    <div class="docstage__side">
      ${rest.map((d, i) => doctorCard(d, i + 1, { compact: true })).join('')}
    </div>
  </div>`;
}

export function doctorsSection() {
  /* Врачей нет (все скрыты в админке) — секцию на главной не показываем */
  if (!DOCTORS.length) return '';
  return `<section class="section">
    <div class="container container--wide">
      ${secHead({
        eyebrow: t('home.doctors.eyebrow'),
        titleLines: [esc(t('home.doctors.title'))],
        lead: t('home.doctors.lead'),
        right: btn({ variant: 'ghost', label: t('home.doctors.cta'), iconAfter: 'arrowUpRight', href: href('doctors') })
      })}
      ${doctorsStage()}
      ${hasPlaceholders() ? `<div class="mt-4">${note(t('doctors.placeholderLead'), 'info')}</div>` : ''}
    </div>
  </section>`;
}
