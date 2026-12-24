/* ============================================================
   DOCTORS — крупный портрет + дополнительные карточки.
   Данные врачей заполняются в админке (/admin → «Врачи»).
   Пока карточка — заготовка (placeholder), она честно помечена
   как «Специалист клиники» с подписями «Уточняется».
   ============================================================ */
import { icon } from '../lib/icons.js';
import { esc, t, href } from '../lib/core.js';
import { DOCTORS } from '../data/clinic.js';
import { isPlaceholder, doctorName, doctorRole, doctorExperience, doctorLangs, doctorPhoto, pickText, photoImg } from '../lib/content.js';
import { cx, btn, bookBtn, secHead, note } from '../components/ui.js';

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

/** Фото врача — загружается в админке. Пока фото нет: у заполненной
    карточки — спокойная заглушка со знаком клиники, у заготовки —
    с подписью «Место под фотографию врача». */
function docPhoto(d, name, sizes) {
  const file = doctorPhoto(d);
  if (file) return photoImg(file, { alt: name, pos: d.photoPos, sizes });
  return isPlaceholder(d)
    ? `<span class="ph ph--sm"><span class="ph__mark"></span><span class="ph__title">${esc(t('doctors.photoNote'))}</span></span>`
    : '<span class="ph ph--quiet"><span class="ph__mark"></span></span>';
}

/** Первые пункты образования: строки текста из админки без маркеров «- », «• », «1.» */
function eduItems(text, max) {
  return String(text || '').split(/\n+/)
    .map((s) => s.replace(/\*\*/g, '').replace(/^\s*(?:[-–—•*]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .slice(0, max);
}

/** Карточка врача. o.lead — крупный «главный» портрет, o.h — уровень заголовка (имени):
    h2 прямо под заголовком страницы, h3 внутри раздела. */
export function doctorCard(d, i = 0, o = {}) {
  const h = o.h || 'h3';
  const { name, role, exp, edu, langs } = doctorFacts(d);

  const photo = docPhoto(d, name, o.lead ? '(max-width: 899px) 100vw, 45vw' : '(max-width: 899px) 50vw, 25vw');

  return `<article class="${cx('doc', o.lead && 'doc--lead', o.compact && 'doc--compact')}" data-reveal="${o.lead ? 'clip' : 'rise'}" data-reveal-delay="${i}">
    <div class="doc__photo">
      ${photo}
      <div class="doc__hover" aria-hidden="true">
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
        <${h} class="doc__name">${esc(name)}</${h}>
        <p class="doc__role">${esc(role)}</p>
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

/** Один врач: цельная карточка на всю ширину — портрет слева, данные и запись справа. */
function doctorSolo(d, h) {
  const { name, role, exp, edu, focus, langs } = doctorFacts(d);
  const fact = (ic, label, value) => value
    ? `<div>${icon(ic)}<span><b>${esc(label)}:</b> ${esc(value)}</span></div>`
    : '';
  const edus = eduItems(edu, 3);
  return `<article class="doc doc--solo" data-reveal="clip">
    <div class="doc__photo">${docPhoto(d, name, '(max-width: 699px) 100vw, 42vw')}</div>
    <div class="doc__body">
      <div>
        <${h} class="doc__name">${esc(name)}</${h}>
        <p class="doc__role">${esc(role)}</p>
      </div>
      <div class="doc__meta">
        ${fact('award', t('doctors.card.experience'), exp)}
        ${fact('stethoscope', t('doctors.card.focus'), focus)}
        ${fact('language', t('doctors.card.langs'), langs)}
      </div>
      ${edus.length ? `<div class="doc__edu">
        <b>${icon('doc')}${esc(t('doctors.card.education'))}</b>
        <ul>${edus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>` : ''}
      <div class="doc__cta">
        ${bookBtn({ label: t('doctors.card.book'), service: d.specialty })}
        <a class="link-arrow" href="${href('doctors', d.slug)}">${esc(t('common.more'))}${icon('arrowUpRight')}</a>
      </div>
    </div>
  </article>`;
}

/** Композиция первых STAGE_SIZE врачей: один — цельная карточка, двое — два портрета рядом,
    трое и больше — крупный портрет и колонка меньших. h — уровень заголовка карточек. */
export function doctorsStage(h = 'h3') {
  const [lead, ...rest] = DOCTORS.slice(0, STAGE_SIZE);
  if (!lead) return '';
  if (!rest.length) return `<div class="docstage docstage--solo">${doctorSolo(lead, h)}</div>`;
  if (rest.length === 1) return `<div class="docstage docstage--duo" data-stagger="110">
    ${doctorCard(lead, 0, { lead: true, h })}
    ${doctorCard(rest[0], 1, { lead: true, h })}
  </div>`;
  return `<div class="${cx('docstage', rest.length === 2 && 'docstage--trio')}" data-stagger="110">
    ${doctorCard(lead, 0, { lead: true, h })}
    <div class="docstage__side">
      ${rest.map((d, i) => doctorCard(d, i + 1, { compact: true, h })).join('')}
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
        title: t('home.doctors.title'),
        lead: t('home.doctors.lead'),
        right: btn({ variant: 'ghost', label: t('home.doctors.cta'), iconAfter: 'arrowUpRight', href: href('doctors') })
      })}
      ${doctorsStage()}
      ${hasPlaceholders() ? `<div class="mt-4">${note(t('doctors.placeholderLead'), 'info')}</div>` : ''}
    </div>
  </section>`;
}
