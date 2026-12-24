/* ============================================================
   SEO: заголовок, описание, canonical, hreflang, Open Graph, Schema.org
   ------------------------------------------------------------
   headTags() — единственное место, где собираются эти теги. Сборка
   печатает их в <head> каждой готовой страницы, а сайт обновляет при
   переходах без перезагрузки (applySeo). Поэтому у новой страницы
   canonical и остальные теги появляются сами.
   ============================================================ */
import { LANGS, DEFAULT_LANG, SITE_URL, CLINIC, SERVICES, DOCTORS, SOCIALS, REVIEW_SOURCES, BRANCHES, HOME_FAQ, mapLinks } from '../data/clinic.js';
import { $$, state, t, tl, esc, langMeta, absUrl } from './core.js';
import { isPlaceholder, doctorName, doctorRole, doctorExperience, doctorLangs, doctorPhoto, pickText, trail } from './content.js';

const doctorOf = (route) => (route.page === 'doctors' && route.slug ? DOCTORS.find((d) => d.slug === route.slug) : null);

/** Заголовок и описание страницы на текущем языке */
export function seoFor(route) {
  const { page, slug } = route;
  if (page === '404') return { title: `${t('notFound.title')} — ${CLINIC.name}`, desc: t('notFound.lead') };

  if (page === 'services' && slug) {
    return {
      title: t('seo.serviceTitle', { name: t(`services.items.${slug}.name`) }),
      /* Описание собираем из короткого текста услуги и данных о клинике: город, часы, телефон */
      desc: `${t(`services.items.${slug}.short`)} ${CLINIC.name}, ${t('common.city')}, ${t('common.region')}. ${t('common.hours')}. ${CLINIC.phone}`
    };
  }

  const doctor = doctorOf(route);
  if (doctor && isPlaceholder(doctor)) {
    return { title: t('seo.doctorTitle'), desc: `${t('doctors.placeholderLead')} ${CLINIC.name}, ${t('common.city')}.` };
  }
  if (doctor) {
    /* «Алиева Нигора — Терапия — UMID Medical Centre» + стаж, языки и начало «о враче» */
    const name = doctorName(doctor);
    const role = doctorRole(doctor);
    const exp = doctorExperience(doctor);
    const langs = doctorLangs(doctor);
    const bio = pickText(doctor.bio).replace(/\s+/g, ' ');
    return {
      title: `${name} — ${role} — ${CLINIC.name}`,
      desc: [
        `${name} — ${role}.`,
        exp ? `${t('doctors.card.experience')}: ${exp}.` : '',
        langs ? `${t('doctors.card.langs')}: ${langs}.` : '',
        bio.length > 140 ? bio.slice(0, 137).replace(/\s+\S*$/, '') + '…' : bio,
        `${CLINIC.name}, ${t('common.city')}.`
      ].filter(Boolean).join(' ')
    };
  }

  return { title: t(`seo.pages.${page}.title`), desc: t(`seo.pages.${page}.description`) };
}

/* ---------------- Schema.org ---------------- */

const CLINIC_ID = `${SITE_URL}/#clinic`;
/* Клиника — одновременно Dentist, MedicalClinic и LocalBusiness: так
   поиск понимает и профиль, и то, что это организация с адресом. */
const CLINIC_TYPE = ['Dentist', 'MedicalClinic', 'LocalBusiness'];

const postalAddress = (street, city) => ({
  '@type': 'PostalAddress',
  streetAddress: t(street),
  addressLocality: t(city),
  addressRegion: t('common.region'),
  addressCountry: 'UZ'
});

function clinicNodes() {
  const branches = BRANCHES.filter((b) => !b.main);
  const clinic = {
    '@type': CLINIC_TYPE,
    '@id': CLINIC_ID,
    name: CLINIC.name,
    url: SITE_URL,
    telephone: CLINIC.phone,
    currenciesAccepted: CLINIC.currency,
    areaServed: [t('common.city'), t('common.city2'), t('common.region')].map((name) => ({ '@type': 'Place', name })),
    hasMap: mapLinks.google,
    description: t('seo.pages.home.description'),
    address: postalAddress('common.street', 'common.city'),
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59'
    }],
    availableService: SERVICES.map((s) => ({ '@type': 'MedicalProcedure', name: t(`services.items.${s.slug}.name`) })),
    medicalSpecialty: 'Dentistry',
    availableLanguage: LANGS.map((l) => l.en),
    sameAs: [CLINIC.telegram, CLINIC.whatsapp, ...SOCIALS.map((x) => x.url), ...REVIEW_SOURCES.map((x) => x.url)].filter(Boolean)
  };
  /* Координаты — только после подтверждения клиникой: точку не выдумываем */
  if (CLINIC.coords) clinic.geo = { '@type': 'GeoCoordinates', latitude: CLINIC.coords[0], longitude: CLINIC.coords[1] };
  if (branches.length) clinic.subOrganization = branches.map((b) => ({ '@id': `${SITE_URL}/#clinic-${b.id}` }));

  /* Другие филиалы — отдельными точками клиники: свой адрес, ссылка на карту и связь
     с основной. Часы работы не указываем, пока клиника их не подтвердила. */
  return [clinic, ...branches.map((b) => ({
    '@type': CLINIC_TYPE,
    '@id': `${SITE_URL}/#clinic-${b.id}`,
    name: `${CLINIC.name} — ${t(b.city)}`,
    url: absUrl(state.lang, { page: 'contacts' }),
    telephone: CLINIC.phone,
    hasMap: b.map.google,
    parentOrganization: { '@id': CLINIC_ID },
    medicalSpecialty: 'Dentistry',
    address: postalAddress(b.street, b.city)
  }))];
}

/** Хлебные крошки — те же, что видны на странице */
const breadcrumbNode = (route) => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail(route).map((step, i) => ({ '@type': 'ListItem', position: i + 1, name: step.label, item: absUrl(state.lang, step) }))
});

/** Карточка врача: Person с должностью и местом работы — только заполненные данные */
function personNode(doctor, route) {
  const photo = doctorPhoto(doctor);
  const person = {
    '@type': 'Person',
    name: doctorName(doctor),
    jobTitle: doctorRole(doctor),
    worksFor: { '@id': CLINIC_ID },
    url: absUrl(state.lang, route)
  };
  if (photo && !/^[a-z][a-z0-9+.-]*:/i.test(photo.src)) person.image = `${SITE_URL}/${String(photo.src).replace(/^\/+/, '')}`;
  if (Array.isArray(doctor.langs) && doctor.langs.length) person.knowsLanguage = doctor.langs;
  return person;
}

const faqNode = (items) => ({
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
});

/** Блоки Schema.org страницы. В них только то, что посетитель видит на ней же. */
export function schemaFor(route) {
  if (route.page === '404') return [];
  const nodes = clinicNodes();
  if (route.page !== 'home') nodes.push(breadcrumbNode(route));
  const doctor = doctorOf(route);
  if (doctor && !isPlaceholder(doctor)) nodes.push(personNode(doctor, route));
  if (route.page === 'home') nodes.push(faqNode(tl('patients.faq').slice(0, HOME_FAQ)));
  if (route.page === 'patients') nodes.push(faqNode(tl('patients.faq').slice(0, 6)));
  return nodes.map((node) => ({ '@context': 'https://schema.org', ...node }));
}

/* ---------------- Теги ---------------- */

/** Теги <head>, которые зависят от страницы и языка, — всё, кроме <title> */
export function headTags(route) {
  const { title, desc } = seoFor(route);
  const lang = langMeta(state.lang);
  const missing = route.page === '404';
  const url = absUrl(state.lang, route);
  const meta = (attr, key, content) => `<meta ${attr}="${key}" content="${esc(content)}">`;

  const tags = [
    meta('name', 'description', desc),
    meta('name', 'robots', state.preview ? 'noindex,nofollow' : missing ? 'noindex,follow' : 'index,follow'),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', CLINIC.name),
    meta('property', 'og:locale', lang.htmlLang),
    meta('property', 'og:title', title),
    meta('property', 'og:description', desc),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', desc)
  ];
  /* У несуществующего адреса нет ни основного адреса, ни версий на других языках */
  if (!missing) {
    tags.push(
      meta('property', 'og:url', url),
      `<link rel="canonical" href="${esc(url)}">`,
      ...[...LANGS.map((l) => [l.htmlLang, l.code]), ['x-default', DEFAULT_LANG]]
        .map(([hreflang, code]) => `<link rel="alternate" hreflang="${hreflang}" href="${esc(absUrl(code, route))}">`)
    );
  }
  /* «<» внутри JSON экранируем: текст отзыва или биографии не закроет тег раньше времени */
  tags.push(...schemaFor(route).map((node) => `<script type="application/ld+json" data-jsonld>${JSON.stringify(node).replace(/</g, '\\u003c')}</script>`));
  return tags;
}

/* То, что applySeo меняет при переходе. Чужие блоки (например, добавленные через GTM) не трогаем. */
const OWN_TAGS = [
  'meta[name="description"]', 'meta[name="robots"]', 'meta[property^="og:"]', 'meta[name^="twitter:"]',
  'link[rel="canonical"]', 'link[rel="alternate"][hreflang]', 'script[data-jsonld]'
].join(',');

/** Обновляет <head> в браузере при переходе на другую страницу или язык */
export function applySeo(route) {
  document.title = seoFor(route).title;
  document.documentElement.lang = langMeta(state.lang).htmlLang;
  $$(OWN_TAGS, document.head).forEach((n) => n.remove());
  document.head.insertAdjacentHTML('beforeend', headTags(route).join('\n'));
}
