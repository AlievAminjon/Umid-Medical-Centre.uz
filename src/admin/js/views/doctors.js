/* Врачи: список, порядок, добавление, редактирование, фото */
import { h, icon, button, field, setFieldError, note, openModal, confirmDialog, toast, plural, fill } from '../dom.js';
import { store, change, putFile, removeFile, moveFile, findByStem, previewUrl } from '../store.js';
import { viewHead, uploadBar, uploadBadge, uploadError, pickFocus, langText, sortable, enableDrop } from '../components.js';
import { processImage } from '../media.js';
import { transliterate, slugify } from '../shared/validate.js';
import { MEDIA_DIRS, PHOTO_EXT, PHOTO_SLOTS, SLUG_RE, DOCTOR_LANG_CODES } from '../shared/schema.js';

const year = new Date().getFullYear();

/** Путь к фото врача в черновике (новое место или старое photos/<slug>.*) */
export function doctorPhotoPath(slug) {
  return findByStem(`${MEDIA_DIRS.doctors}/${slug}`, PHOTO_EXT)
    || (!Object.prototype.hasOwnProperty.call(PHOTO_SLOTS, slug) ? findByStem(`${MEDIA_DIRS.photos}/${slug}`, PHOTO_EXT) : null);
}

/** Все файлы фото врача (при замене и удалении убираем все) */
function doctorPhotoPaths(slug) {
  return Object.keys(store.files).filter((p) => {
    const m = p.match(/^src\/assets\/photos\/(?:doctors\/)?([a-z0-9-]+)\.(webp|jpe?g|png|avif)$/i);
    return m && m[1] === slug && (p.includes('/doctors/') || !Object.prototype.hasOwnProperty.call(PHOTO_SLOTS, slug));
  });
}

const displayName = (d) => (d.name && (d.name.ru || d.name.latin)) || (d.placeholder ? 'Заготовка: «Специалист клиники»' : 'Без имени');
const roleName = (d) => (d.role && d.role.ru) || (d.specialty && store.labels.services[d.specialty]) || 'Направление не указано';

function experience(since) {
  if (!since) return '';
  const n = year - Number(since);
  if (n < 1) return 'меньше года';
  return `${n} ${plural(n, 'год', 'года', 'лет')}`;
}

/* ---------------- Редактор карточки ---------------- */

function openEditor(index) {
  const isNew = index === -1;
  const source = isNew ? { slug: '', visible: true, placeholder: false, specialty: '' } : store.content.doctors[index];
  const d = JSON.parse(JSON.stringify(source));
  d.name = d.name || {};
  const wasPlaceholder = !!source.placeholder;
  const oldSlug = source.slug;
  let slugAuto = isNew || wasPlaceholder;      /* адрес страницы следует за именем, пока его не правили руками */
  let newPhoto = null;                          /* { blob, ext, width, height } */
  let removePhoto = false;
  const existingPath = isNew ? null : doctorPhotoPath(oldSlug);

  /* --- Фото --- */
  const photoBox = h('div', { class: 'slot', style: { aspectRatio: '4/4.4' }, tabindex: '0', role: 'button', 'aria-label': 'Загрузить фото врача' });
  const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', tabindex: '-1' });
  const photoActions = h('div', { class: 'row' });
  const photoMsg = h('div', {});
  const currentSrc = () => (newPhoto ? newPhoto.url : (!removePhoto && existingPath ? previewUrl(existingPath) : null));
  const paintPhoto = () => {
    const src = currentSrc();
    fill(photoBox, );
    photoBox.classList.toggle('has-image', !!src);
    if (src) {
      const [x, y] = (d.photoPos || '50% 50%').split(' ');
      photoBox.append(h('img', { src, alt: 'Фото врача', style: { objectPosition: `${x} ${y}` } }));
    } else {
      photoBox.append(h('div', { class: 'slot__empty' }, icon('upload'), h('b', {}, 'Загрузить фото'), h('span', {}, 'Вертикальное, лицо по центру. Перетащите файл сюда или нажмите.')));
    }
    fill(photoActions, 
      button(src ? 'Заменить фото' : 'Выбрать фото', { size: 'sm', icon: 'upload', onClick: () => fileInput.click() }),
      src ? button('Главное на фото', { size: 'sm', icon: 'target', onClick: async () => { const p = await pickFocus(src, d.photoPos, ['4/4.4', '4/4.6', '1/1']); if (p) { d.photoPos = p; paintPhoto(); } } }) : null,
      src ? button('Убрать фото', { size: 'sm', icon: 'trash', variant: 'ghost', onClick: () => { if (newPhoto) { URL.revokeObjectURL(newPhoto.url); newPhoto = null; } else removePhoto = true; delete d.photoPos; paintPhoto(); } }) : null
    );
  };
  const takeFile = async (file) => {
    fill(photoMsg, h('span', { class: 'muted small' }, 'Готовим фото…'));
    try {
      const p = await processImage(file, { maxSide: 1600 });
      if (newPhoto) URL.revokeObjectURL(newPhoto.url);
      newPhoto = { ...p, url: URL.createObjectURL(p.blob) };
      removePhoto = false;
      d.photoPos = d.photoPos || '50% 30%';
      fill(photoMsg, h('span', { class: 'field__ok' }, `Фото готово: ${p.width}×${p.height}. Нажмите «Главное на фото», если лицо обрезается.`));
      if (p.original.width < 700) photoMsg.append(h('div', { class: 'field__error' }, 'Фото маленькое — на сайте может быть нечётким. Лучше от 1000 px по ширине.'));
      paintPhoto();
    } catch (e) {
      fill(photoMsg, h('div', { class: 'field__error' }, e.message));
    }
  };
  fileInput.addEventListener('change', () => { const f = fileInput.files[0]; fileInput.value = ''; if (f) takeFile(f); });
  photoBox.addEventListener('click', () => { if (!currentSrc()) fileInput.click(); });
  photoBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  enableDrop(photoBox, takeFile);
  paintPhoto();

  /* --- ФИО и адрес страницы --- */
  const nameRu = h('input', { class: 'input', value: d.name.ru || '', maxlength: '160', placeholder: 'Алиева Нигора Шукуровна', autocomplete: 'off' });
  const nameLat = h('input', { class: 'input', value: d.name.latin || '', maxlength: '160', placeholder: 'Aliyeva Nigora Shukurovna', autocomplete: 'off' });
  const slugInput = h('input', { class: 'input', value: d.slug || '', maxlength: '60', autocomplete: 'off', spellcheck: 'false' });
  const fName = field({ label: 'ФИО — для русской версии сайта', input: nameRu });
  const fLat = field({
    label: 'ФИО латиницей — для узбекской и остальных версий',
    input: nameLat,
    extra: h('div', {}, button('Заполнить из русского написания', { size: 'sm', icon: 'sparkle', variant: 'ghost', onClick: () => { nameLat.value = transliterate(nameRu.value); nameLat.dispatchEvent(new Event('input')); } }))
  });
  const fSlug = field({ label: 'Адрес страницы врача', input: slugInput, hint: 'Только латиница, цифры и дефис. Получится: /ru/doctors/…' });
  const syncSlug = () => {
    if (!slugAuto) return;
    const base = slugify(nameLat.value || nameRu.value);
    if (!base) return;
    let s = base;
    let n = 2;
    while (store.content.doctors.some((x, i) => i !== index && x.slug === s)) s = `${base}-${n++}`;
    slugInput.value = s;
  };
  nameRu.addEventListener('input', () => { if (!nameLat.dataset.touched) nameLat.value = transliterate(nameRu.value); syncSlug(); });
  nameLat.addEventListener('input', () => { nameLat.dataset.touched = '1'; syncSlug(); });
  slugInput.addEventListener('input', () => { slugAuto = false; });

  /* --- Направление и должность --- */
  const spec = h('select', { class: 'select' },
    h('option', { value: '' }, '— без направления —'),
    Object.entries(store.labels.services).map(([slug, name]) => h('option', { value: slug, selected: d.specialty === slug }, name)));
  spec.addEventListener('change', () => { d.specialty = spec.value; });
  const role = langText({ value: d.role, onChange: (v) => { d.role = v; }, placeholder: 'Например: «Главный врач, стоматолог-терапевт» (необязательно)', maxLength: 160 });

  /* --- Стаж --- */
  const since = h('input', { class: 'input', type: 'number', min: '1950', max: String(year), step: '1', value: d.since || '', placeholder: 'например, 2012', inputmode: 'numeric' });
  const sinceInfo = h('div', { class: 'field__ok' });
  const paintSince = () => { sinceInfo.textContent = since.value ? `На сайте: «Стаж: ${experience(since.value)}» — каждый год обновится сам` : ''; };
  since.addEventListener('input', paintSince);
  paintSince();

  /* --- Языки --- */
  const langs = new Set(d.langs || []);
  const langBox = h('div', { class: 'chips' }, DOCTOR_LANG_CODES.map((code) => {
    const cb = h('input', { type: 'checkbox', checked: langs.has(code) });
    cb.addEventListener('change', () => { if (cb.checked) langs.add(code); else langs.delete(code); });
    return h('label', { class: 'check' }, cb, store.labels.doctorLangs[code] || code);
  }));

  const visible = h('input', { type: 'checkbox', checked: d.visible !== false });
  const edu = langText({ value: d.education, multiline: true, onChange: (v) => { d.education = v; }, placeholder: 'Вуз, год окончания, ординатура, курсы повышения квалификации' });
  const focus = langText({ value: d.focus, multiline: true, onChange: (v) => { d.focus = v; }, placeholder: 'Чем занимается врач: лечение каналов, эстетическая реставрация…' });
  const bio = langText({ value: d.bio, multiline: true, onChange: (v) => { d.bio = v; }, placeholder: 'Пара предложений о враче — показываются на его странице' });

  const body = h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(0, 260px) 1fr' } },
    h('div', { class: 'grid', style: { alignContent: 'start' } }, photoBox, photoActions, photoMsg, fileInput),
    h('div', { class: 'grid' },
      wasPlaceholder ? note('Это заготовка карточки. Впишите данные врача — и на сайте вместо «Специалист клиники» появится настоящая карточка.', 'info') : null,
      fName, fLat,
      h('div', { class: 'grid grid--2' },
        field({ label: 'Направление', input: spec, hint: 'Название берётся из раздела «Услуги» и переведено на все языки.' }),
        field({ label: 'Работает с (год)', input: since, extra: sinceInfo })),
      field({ label: 'Должность (необязательно)', input: role }),
      h('div', { class: 'field' }, h('div', { class: 'field__label' }, 'Языки приёма'), langBox),
      field({ label: 'Образование', input: edu }),
      field({ label: 'Направления работы', input: focus }),
      field({ label: 'О враче', input: bio }),
      fSlug,
      h('label', { class: 'switch' }, visible, h('span', {}, 'Показывать на сайте'))));
  /* На телефоне — одна колонка */
  if (window.matchMedia('(max-width: 760px)').matches) {
    body.style.gridTemplateColumns = '1fr';
    photoBox.style.maxWidth = '220px';
    photoBox.style.width = '100%';
    photoBox.style.justifySelf = 'center';
  }

  const save = (close) => {
    d.name = {};
    if (nameRu.value.trim()) d.name.ru = nameRu.value.trim();
    if (nameLat.value.trim()) d.name.latin = nameLat.value.trim();
    const slug = slugInput.value.trim().toLowerCase();
    let bad = false;
    setFieldError(fName, '');
    setFieldError(fSlug, '');
    if (!d.name.ru && !d.name.latin) { setFieldError(fName, 'Укажите ФИО врача'); bad = true; }
    if (!SLUG_RE.test(slug)) { setFieldError(fSlug, 'Адрес: латиница, цифры и дефис, например aliyeva-nigora'); bad = true; }
    else if (store.content.doctors.some((x, i) => i !== index && x.slug === slug)) { setFieldError(fSlug, 'Такой адрес уже у другого врача'); bad = true; }
    if (bad) { (fName.dataset.invalid === 'true' ? nameRu : slugInput).focus(); return; }

    d.slug = slug;
    d.placeholder = false;
    d.visible = visible.checked;
    d.since = since.value ? Number(since.value) : null;
    if (d.since === null) delete d.since;
    d.langs = DOCTOR_LANG_CODES.filter((c) => langs.has(c));
    ['role', 'education', 'focus', 'bio'].forEach((k) => { if (!d[k] || !Object.keys(d[k]).length) delete d[k]; });
    if (!d.langs.length) delete d.langs;

    /* Файлы: перенос при смене адреса, новое фото, удаление */
    if (!isNew && oldSlug !== slug) {
      doctorPhotoPaths(oldSlug).forEach((p) => {
        const ext = p.split('.').pop();
        moveFile(p, `${MEDIA_DIRS.doctors}/${slug}.${ext}`);
      });
    }
    if (removePhoto || newPhoto) doctorPhotoPaths(slug).forEach((p) => removeFile(p));
    if (newPhoto) {
      putFile(`${MEDIA_DIRS.doctors}/${slug}.${newPhoto.ext}`, newPhoto.blob, { name: `${slug}.${newPhoto.ext}`, width: newPhoto.width, height: newPhoto.height });
      URL.revokeObjectURL(newPhoto.url);
    }
    change((c) => {
      if (isNew) c.doctors.push(d); else c.doctors[index] = d;
    });
    toast(isNew ? 'Врач добавлен в черновик' : 'Карточка обновлена в черновике');
    close();
  };

  openModal({
    title: isNew ? 'Новый врач' : (wasPlaceholder ? 'Заполнить карточку' : displayName(source)),
    wide: true,
    body,
    actions: [
      ...(isNew ? [] : [{ label: 'Удалить врача', variant: 'danger', icon: 'trash', onClick: async (close) => { if (await removeDoctor(index)) close(); } }]),
      { label: 'Отмена' },
      { label: isNew ? 'Добавить' : 'Готово', variant: 'primary', icon: 'check', onClick: save }
    ],
    onClose: () => { if (newPhoto) URL.revokeObjectURL(newPhoto.url); }
  });
}

async function removeDoctor(index) {
  const d = store.content.doctors[index];
  const ok = await confirmDialog(`Удалить «${displayName(d)}»? Карточка и фото исчезнут с сайта после публикации. Вернуть можно через «Историю».`, { ok: 'Удалить', danger: true, icon: 'trash' });
  if (!ok) return false;
  doctorPhotoPaths(d.slug).forEach((p) => removeFile(p));
  change((c) => { c.doctors.splice(index, 1); });
  toast('Врач удалён из черновика');
  return true;
}

function move(from, to) {
  if (to < 0 || to >= store.content.doctors.length) return;
  change((c) => { const [x] = c.doctors.splice(from, 1); c.doctors.splice(to, 0, x); });
}

/* ---------------- Раздел ---------------- */

export default {
  id: 'doctors',
  title: 'Врачи',
  icon: 'doctor',
  live: true,
  render() {
    const doctors = store.content.doctors = store.content.doctors || [];
    const placeholders = doctors.filter((d) => d.placeholder).length;

    const list = h('div', { class: 'list' }, doctors.map((d, i) => {
      const photoPath = doctorPhotoPath(d.slug);
      const src = photoPath ? previewUrl(photoPath, { thumb: true }) : null;
      const [x, y] = (d.photoPos || '50% 50%').split(' ');
      return h('div', { class: 'item' },
        h('span', { class: 'item__handle', title: 'Перетащите, чтобы изменить порядок' }, icon('drag')),
        h('div', { class: 'item__thumb', style: { position: 'relative' } },
          src ? h('img', { src, alt: '', style: { objectPosition: `${x} ${y}` } }) : icon('doctor'),
          photoPath ? uploadBar(photoPath) : null),
        h('div', { class: 'item__body' },
          h('b', {}, displayName(d)),
          h('span', { class: 'muted small' }, [roleName(d), d.since ? `стаж ${experience(d.since)}` : ''].filter(Boolean).join(' · ')),
          h('div', { class: 'row' },
            i === 0 ? h('span', { class: 'badge' }, 'Крупно на главной') : null,
            d.placeholder ? h('span', { class: 'badge badge--warn' }, 'Заготовка') : null,
            d.visible === false ? h('span', { class: 'badge badge--muted' }, 'Скрыт') : null,
            !photoPath && !d.placeholder ? h('span', { class: 'badge badge--warn' }, 'Без фото') : null,
            photoPath ? uploadBadge(photoPath) : null),
          photoPath ? uploadError(photoPath) : null),
        h('div', { class: 'item__actions' },
          button('Выше', { iconOnly: true, icon: 'up', size: 'sm', variant: 'ghost', disabled: i === 0, onClick: () => move(i, i - 1) }),
          button('Ниже', { iconOnly: true, icon: 'down', size: 'sm', variant: 'ghost', disabled: i === doctors.length - 1, onClick: () => move(i, i + 1) }),
          button(d.visible === false ? 'Показать на сайте' : 'Скрыть с сайта', { iconOnly: true, icon: d.visible === false ? 'eye' : 'eyeOff', size: 'sm', variant: 'ghost', onClick: () => change((c) => { c.doctors[i].visible = c.doctors[i].visible === false; }) }),
          button(d.placeholder ? 'Заполнить' : 'Изменить', { icon: 'edit', size: 'sm', variant: d.placeholder ? 'primary' : null, onClick: () => openEditor(i) }),
          button('Удалить', { iconOnly: true, icon: 'trash', size: 'sm', variant: 'ghost', onClick: () => removeDoctor(i) })));
    }));
    sortable(list, move);

    return h('div', {},
      viewHead('Врачи', 'Первый врач в списке показывается крупно на главной, следующие три — рядом с ним. Порядок меняется перетаскиванием или стрелками.',
        button('Добавить врача', { variant: 'primary', icon: 'plus', onClick: () => openEditor(-1) })),
      placeholders ? h('div', { style: { marginBottom: '14px' } }, note(h('div', { class: 'grid', style: { gap: '8px' } },
        h('span', {}, `${placeholders} ${plural(placeholders, 'карточка — заготовка', 'карточки — заготовки', 'карточек — заготовки')}: на сайте они выглядят как «Специалист клиники · Уточняется». Заполните их данными врачей или удалите лишние.`),
        h('div', {}, button('Удалить все заготовки', { size: 'sm', icon: 'trash', onClick: async () => {
          if (!await confirmDialog('Удалить все карточки-заготовки? Заполненные врачи останутся.', { ok: 'Удалить', danger: true })) return;
          change((c) => { c.doctors = c.doctors.filter((d) => !d.placeholder); });
          toast('Заготовки удалены из черновика');
        } }))), 'warn')) : null,
      doctors.length ? list : h('div', { class: 'card empty-state' }, icon('doctor'), h('b', {}, 'Врачей пока нет'), h('span', {}, 'Раздел «Врачи» на сайте покажет пояснение, а на главной блок с врачами будет скрыт.'), button('Добавить врача', { variant: 'primary', icon: 'plus', onClick: () => openEditor(-1) })));
  }
};
