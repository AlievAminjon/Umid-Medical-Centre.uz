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
    heroSection(),        /* 1. Первый экран */
    aboutBand(),          /* 2. Клиника изнутри */
    servicesSection(),    /* 3. Услуги */
    technologySection(),  /* 4. Технологии (тёмная секция) */
    whySection(),         /* 5. Почему UMID */
    processSection(),     /* 6. План лечения */
    pricesTeaser(),       /* 7. Цены */
    doctorsSection(),     /* 8. Врачи */
    reviewsSection(),     /* 9. Отзывы */
    faqSection(),         /* 10. Частые вопросы */
    bookingSection(),     /* 11. Удобная запись */
    contactsSection()     /* 12. Контакты и карта */
  ].join('');
}
