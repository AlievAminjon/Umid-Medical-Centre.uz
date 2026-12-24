/* ============================================================
   Сборка с данными, которых клиника ещё не внесла: отзывы, площадка
   с отзывами, цены, документ, фото команды, соцсеть, точка на карте.
   ------------------------------------------------------------
   Временная копия проекта собирается с пробными данными и проходит те же
   проверки, что и сам сайт (pages.test.mjs): всё, что внесут в админке,
   должно быть в готовом HTML страницы, а не только на экране.

   Запуск: npm run qa:filled (npm run build не нужен — копию тест собирает сам)
   ============================================================ */
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const copy = mkdtempSync(join(tmpdir(), 'umid-filled-'));
/** Запускает скрипт копии: { ok, out } */
const run = (script) => new Promise((done) => {
  execFile(process.execPath, [join(copy, script)], { cwd: copy, maxBuffer: 1e8 }, (err, stdout, stderr) => done({ ok: !err, out: stdout + stderr }));
});

try {
  for (const path of ['src', 'content', 'server', 'tests', 'build.mjs', 'dev-server.mjs', 'vercel.json', 'package.json']) {
    cpSync(join(root, path), join(copy, path), { recursive: true });
  }
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'), 'junction');

  const file = join(copy, 'content/site.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  Object.assign(data.contacts, { coords: [39.72341, 64.55212] });
  Object.assign(data, {
    socials: { ...data.socials, instagram: 'https://www.instagram.com/umid.medical/' },
    reviewSources: { ...data.reviewSources, google: 'https://example.org/google' },
    reviews: [
      { id: 'a', author: 'Первый Пациент', rating: 5, text: 'Пробный отзыв со ссылкой.', source: 'google', date: '2026-01-20', url: 'https://example.org/a' },
      { id: 'b', author: 'Второй Пациент', rating: 4, text: 'Пробный отзыв без ссылки.', source: 'other', date: '2026-01-10' }
    ],
    prices: { ...data.prices, caries: 250000 },
    servicePrices: { ...data.servicePrices, therapy: 150000 }
  });
  writeFileSync(file, JSON.stringify(data));
  mkdirSync(join(copy, 'src/assets/docs'), { recursive: true });
  writeFileSync(join(copy, 'src/assets/docs/license.pdf'), '%PDF-1.4\n%%EOF\n');

  /* Фото команды загружено, а у врача своего снимка нет */
  const photos = join(copy, 'src/assets/photos');
  await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#2f5fa8' } }).webp().toFile(join(photos, 'team.webp'));
  const doctor = data.doctors.find((d) => d.visible !== false).slug;
  for (const f of readdirSync(join(photos, 'doctors'))) if (f.startsWith(doctor + '.')) rmSync(join(photos, 'doctors', f));

  const build = await run('build.mjs');
  if (!build.ok) throw new Error('копия не собралась:\n' + build.out);

  const { LANGS, openRaw, fail, report } = await import(pathToFileURL(join(copy, 'tests/site.mjs')).href);
  const pages = run('tests/pages.test.mjs');
  for (const l of LANGS) {
    for (const [path, sel, count, what] of [
      [`/${l}`, '.review', 2, 'отзывы'],
      [`/${l}`, '.source[href="https://example.org/google"]', 1, 'ссылка на площадку'],
      [`/${l}`, '.footer a[href="https://www.instagram.com/umid.medical/"]', 1, 'ссылка на Instagram'],
      [`/${l}/reviews`, '.rating-hero', 1, 'средняя оценка'],
      [`/${l}/reviews`, '.review', 2, 'отзывы'],
      [`/${l}/patients`, '.docitem[href^="/assets/docs/license."]', 1, 'лицензия'],
      [`/${l}/contacts`, '.map__actions a[href*="39.72341%2C64.55212"]', 1, 'точка на карте Google'],
      [`/${l}/prices`, '.prow__val', 1, 'цена в прайсе'],
      [`/${l}/about`, 'img[src^="/assets/photos/team."]', 1, 'фото команды в галерее'],
      [`/${l}/doctors/${doctor}`, '.split .ph__mark', 1, 'логотип у врача без своего фото']
    ]) {
      const found = openRaw(path).window.document.querySelectorAll(sel).length;
      if (found !== count) fail(`${path}: ${what} — ${found}, ожидалось ${count}`);
    }
  }
  const { ok, out } = await pages;
  if (!ok) fail('страницы с данными не прошли проверку:\n' + out);
  report('Сборка с внесёнными данными');
} finally {
  rmSync(copy, { recursive: true, force: true });
}
