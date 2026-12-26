/* ============================================================
   Главная — визуальный ритм из независимых секций.
   Порядок и состав меняются здесь, не трогая сами секции.
   ============================================================ */
import { heroSection } from '../sections/hero.js';
import { aboutBand } from '../sections/about-band.js';
import { servicesSection } from '../sections/services-grid.js';
import { technologySection } from '../sections/technology.js';
import { whySection } from '../sections/why.js';
import { processSection } from '../sections/process.js';
import { pricesTeaser, faqSection } from '../sections/prices-teaser.js';
import { doctorsSection } from '../sections/doctors-stage.js';
import { reviewsSection } from '../sections/reviews-strip.js';
import { bookingSection } from '../sections/booking-panel.js';
import { contactsSection } from '../sections/contacts-panel.js';

export default function homePage() {
  return [
    heroSection(),        /* Первый экран */
    aboutBand(),          /* Клиника изнутри */
    servicesSection(),    /* Услуги */
    technologySection(),  /* Технологии (тёмная секция) */
    whySection(),         /* Почему UMID */
    processSection(),     /* План лечения */
    pricesTeaser(),       /* Цены */
    doctorsSection(),     /* Врачи */
    reviewsSection(),     /* Отзывы */
    faqSection(),         /* Частые вопросы */
    bookingSection(),     /* Удобная запись */
    contactsSection()     /* Контакты и карта */
  ].join('');
}
