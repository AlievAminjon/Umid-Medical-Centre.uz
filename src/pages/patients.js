import { icon } from '../lib/icons.js';
import { esc, t, tl, href, assetUrl } from '../lib/core.js';
import { DOC_FILES } from '../lib/assets.js';
import { DOCUMENTS } from '../data/clinic.js';
import { secHead, tabs, tabPanel, accordion, pageHero, ctaBand, note, badge } from '../components/ui.js';
import { processSteps } from '../sections/process.js';

const PATIENT_TABS = ['visit', 'prepare', 'faq', 'payment', 'docs'];

function panelVisit() {
  return `${secHead({ title: t('patients.visitTitle'), lead: t('patients.visitLead') })}
    ${processSteps()}
    <div class="mt-5">${note(t('prices.note'))}</div>`;
}

/** Карточка памятки: значок, заголовок, текст */
const tipCard = (it, ic) => `<div class="card card--hover" data-reveal="rise">
        <span class="icon-tile icon-tile--sm">${icon(ic)}</span>
        <h3 class="h4 mt-3">${esc(it.t)}</h3>
        <p class="small muted mt-2">${esc(it.d)}</p>
      </div>`;

function panelPrepare() {
  const icons = ['doc', 'microscope', 'heart', 'clock', 'gift', 'chat'];
  return `${secHead({ title: t('patients.prepareTitle'), lead: t('patients.prepareLead') })}
    <div class="grid g-3" data-stagger="90">
      ${tl('patients.prepare').map((it, i) => tipCard(it, icons[i])).join('')}
    </div>`;
}

function panelFaq() {
  return `<div class="container--narrow">
    ${secHead({ title: t('patients.faqTitle') })}
    ${accordion(tl('patients.faq'))}
  </div>`;
}

function panelPayment() {
  const icons = ['check', 'wallet', 'card'];
  return `${secHead({ title: t('patients.paymentTitle'), lead: t('patients.paymentLead') })}
    <div class="grid g-3" data-stagger="90">
      ${tl('patients.payment').map((it, i) => tipCard(it, icons[i])).join('')}
    </div>
    <div class="mt-5">${note(t('prices.note'))}</div>`;
}

/** Документы — только те, что можно открыть: страница сайта или загруженный файл */
function panelDocs() {
  return `${secHead({ title: t('patients.docsTitle'), lead: t('patients.docsLead') })}
    <div class="doclist" data-stagger="70">
      ${DOCUMENTS.filter((d) => d.route || DOC_FILES[d.id]).map((d) => {
        const title = t(`patients.documents.${d.id}.t`);
        const sub = t(`patients.documents.${d.id}.d`);
        const inner = `<span class="icon-tile icon-tile--sm">${icon('doc')}</span>
          <span><b>${esc(title)}</b><small>${esc(sub)}</small></span>
          ${badge(t('patients.open'))}`;
        return d.route
          ? `<a class="docitem" href="${href(d.route)}" data-reveal="up-sm">${inner}</a>`
          : `<a class="docitem" href="${esc(assetUrl(DOC_FILES[d.id]))}" target="_blank" rel="noopener" data-reveal="up-sm">${inner}</a>`;
      }).join('')}
    </div>`;
}

const PATIENT_PANELS = { visit: panelVisit, prepare: panelPrepare, faq: panelFaq, payment: panelPayment, docs: panelDocs };

export default function patientsPage() {
  return pageHero({
    title: t('patients.title'),
    lead: t('patients.lead'),
    badgeIcon: 'heart'
  }) + `
  <section class="section">
    <div class="container container--wide">
      <div data-reveal="up">${tabs(PATIENT_TABS.map((id) => ({ id, label: t('patients.tabs.' + id) })))}</div>
      <div class="mt-5" id="patients-panels">
        ${PATIENT_TABS.map((id, i) => tabPanel(id, PATIENT_PANELS[id](), i > 0)).join('')}
      </div>
    </div>
  </section>` + ctaBand();
}
