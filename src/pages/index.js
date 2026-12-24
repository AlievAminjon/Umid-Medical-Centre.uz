/* ============================================================
   Страница целиком: какой шаблон у какого адреса и что стоит вокруг.
   ------------------------------------------------------------
   Этот код рисует страницу дважды: при сборке — в готовый HTML
   (build.mjs), в браузере — при переходах без перезагрузки (app.js).
   Новая страница, добавленная сюда и в PAGES (lib/core.js), сама
   получает HTML-файл, canonical, hreflang и место в sitemap.xml.
   ============================================================ */
import { skipLink, header, mobileMenu, footer, bottomBar, floaters } from '../components/layout.js';
import homePage from './home.js';
import aboutPage from './about.js';
import { servicesPage, servicePage } from './services.js';
import pricesPage from './prices.js';
import { doctorsPage, doctorPage } from './doctors.js';
import reviewsPage from './reviews.js';
import patientsPage from './patients.js';
import contactsPage from './contacts.js';
import { legalPage, notFoundPage } from './legal.js';

/** Содержимое <main> */
export function renderView({ page, slug }) {
  switch (page) {
    case 'home': return homePage();
    case 'about': return aboutPage();
    case 'services': return slug ? servicePage(slug) : servicesPage();
    case 'prices': return pricesPage();
    case 'doctors': return slug ? doctorPage(slug) : doctorsPage();
    case 'reviews': return reviewsPage();
    case 'patients': return patientsPage();
    case 'contacts': return contactsPage();
    case 'privacy':
    case 'terms': return legalPage(page);
    default: return notFoundPage();
  }
}

/** Всё вокруг <main>: селектор блока → его разметка. При переходе блок заменяется целиком. */
export const SHELL = {
  '.skip-link': skipLink,
  '.header': header,
  '.mmenu': mobileMenu,
  '.footer': footer,
  '.bottombar': bottomBar,
  '.floaters': floaters
};
