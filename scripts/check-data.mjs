// Проверка данных перед сборкой. Файлы в src/data/ правят и разработчики, и админка (/admin/),
// поэтому всё, что CMS могла пропустить (ручная правка JSON, старый конфиг админки), ловим здесь, до публикации.
// Справочники (города, форматы, языки, статусы, шаблоны) — src/data/options.json, те же, что у сайта и админки.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const text = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const read = (p) => JSON.parse(text(p));
const contacts = read('../src/data/contacts.json');
const courses = read('../src/data/courses.json');
const directions = read('../src/data/directions.json').items;
const sched = read('../src/data/schedule.json');
const about = read('../src/data/about.json');
const consulting = read('../src/data/consulting.json');
const options = read('../src/data/options.json');
// Имена иконок — ключи карты ICONS в src/lib/icons.ts (TS из Node не импортировать, читаем ключи из текста)
const ICON_NAMES = new Set([...text('../src/lib/icons.ts').matchAll(/^\s+([A-Za-z][A-Za-z0-9]*):\s*'</gm)].map((m) => m[1]));
const RE = Object.fromEntries(Object.entries(options.patterns).map(([k, [re]]) => [k, new RegExp(re)]));

const errors = [];
const filled = (v) => typeof v === 'string' && v.trim() !== '';
const need = (tag, obj, keys) => { for (const k of keys) if (!filled(obj?.[k])) errors.push(`${tag} не заполнено поле «${k}»`); };

// Контакты
for (const [i, p] of (contacts.phones || []).entries()) {
  const tag = `[contacts телефон ${i + 1}]`;
  if (!RE.phone.test(p.e164 || '')) errors.push(`${tag} неверный номер: ${p.e164} (нужно +7 и 10 цифр без пробелов)`);
  if (!filled(p.display)) errors.push(`${tag} пустой «Номер для показа»`);
}
if (!contacts.phones?.length) errors.push('[contacts] нет ни одного телефона');
if (!/^\+77\d{9}$/.test(contacts.phones?.[0]?.e164 || '')) errors.push('[contacts] основной (первый) номер должен быть мобильным KZ (+77xx…)');
if (!RE.email.test(contacts.email || '')) errors.push(`[contacts] неверный e-mail: ${contacts.email}`);
if (!RE.instagram.test(contacts.instagram || '')) errors.push(`[contacts] ссылка Instagram должна начинаться с https://www.instagram.com/: ${contacts.instagram}`);
if (!RE.telegram.test(contacts.telegram || '')) errors.push(`[contacts] ссылка Telegram должна начинаться с https://t.me/: ${contacts.telegram}`);
need('[contacts]', contacts, ['address', 'instagramHandle']);

// Направления
const dirSlugs = new Set();
for (const [i, d] of directions.entries()) {
  const tag = `[directions ${d.slug || i + 1}]`;
  if (!RE.slug.test(d.slug || '')) errors.push(`${tag} неверный slug: только строчная латиница, цифры и дефис`);
  else if (dirSlugs.has(d.slug)) errors.push(`${tag} дубль slug`);
  dirSlugs.add(d.slug);
  need(tag, d, ['title', 'short']);
  if (!ICON_NAMES.has(d.icon)) errors.push(`${tag} неизвестная иконка: ${d.icon}`);
}

// Курсы
const slugs = new Set();
const within = (tag, name, values, allowed) => {
  if (!Array.isArray(values) || !values.length) errors.push(`${tag} «${name}»: нужно выбрать хотя бы одно значение`);
  else for (const v of values) if (!allowed.includes(v)) errors.push(`${tag} «${name}»: неизвестное значение ${v} (допустимы: ${allowed.join(', ')})`);
};
for (const [i, c] of courses.entries()) {
  const tag = `[courses ${c.slug || '№' + (i + 1)}]`;
  if (!RE.slug.test(c.slug || '')) errors.push(`${tag} неверный slug: только строчная латиница, цифры и дефис`);
  else if (slugs.has(c.slug)) errors.push(`${tag} дубль slug: адрес курса должен быть уникальным`);
  slugs.add(c.slug);
  need(tag, c, ['title', 'shortTitle']);
  if (!dirSlugs.has(c.direction)) errors.push(`${tag} неизвестное направление: ${c.direction}`);
  within(tag, 'Форматы', c.formats, options.courseFormats);
  within(tag, 'Языки', c.languages, options.courseLanguages);
  if (!options.certificates.includes(c.certificate)) errors.push(`${tag} неизвестный документ об обучении: ${c.certificate}`);
  if (!options.courseStatuses.some((s) => s.value === c.status)) errors.push(`${tag} неизвестный статус: ${c.status}`);
  if (c.image && !RE.image.test(c.image)) errors.push(`${tag} неверный путь к фото: ${c.image} (нужно /img/… и .webp, .jpg или .png)`);
  // Пропавший файл фото сборку не останавливает: фото могли удалить в медиатеке админки, сайт при этом должен публиковаться
  else if (c.image && !existsSync(new URL('../public' + c.image, import.meta.url))) console.warn(`check-data: ${tag} файл фото не найден: public${c.image}`);
  // По этим полям строятся страница курса и поиск: без списка шаблон упадёт
  for (const k of ['keywords', 'audience', 'modules', 'faq']) if (!Array.isArray(c[k])) errors.push(`${tag} поле «${k}» должно быть списком`);
  for (const [j, m] of (Array.isArray(c.modules) ? c.modules : []).entries()) need(`${tag} модуль ${j + 1}:`, m, ['title']);
  for (const [j, f] of (Array.isArray(c.faq) ? c.faq : []).entries()) need(`${tag} вопрос ${j + 1}:`, f, ['q', 'a']);
  if (c.hasPage) need(`${tag} (есть своя страница)`, c, ['summary']);
}

// График
const CITIES = new Set(options.cities.map((c) => c.name));
const FORMATS = new Set(options.formats);
const LANGUAGES = new Set(options.languages);
const STATUSES = new Set(options.statuses.map((s) => s.value));
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().startsWith(d);
const ids = new Set();
for (const s of sched.items) {
  const tag = `[schedule ${s.id || '(без id)'}]`;
  if (!s.id) errors.push(`${tag} пустой id`);
  else if (!RE.scheduleId.test(s.id)) errors.push(`${tag} неверный id: только строчная латиница, цифры и дефис`);
  else if (ids.has(s.id)) errors.push(`${tag} дубль id`);
  ids.add(s.id);
  if (!slugs.has(s.course_slug)) errors.push(`${tag} неизвестный курс (course_slug): ${s.course_slug} — дата не показалась бы на сайте`);
  if (!isDate(s.start_date)) errors.push(`${tag} неверная дата начала: ${s.start_date} (нужно ГГГГ-ММ-ДД)`);
  if (s.end_date && !isDate(s.end_date)) errors.push(`${tag} неверная дата окончания: ${s.end_date} (нужно ГГГГ-ММ-ДД)`);
  else if (s.end_date && isDate(s.start_date) && s.end_date < s.start_date) errors.push(`${tag} дата окончания ${s.end_date} раньше даты начала ${s.start_date}`);
  if (!CITIES.has(s.city)) errors.push(`${tag} неизвестный город: ${s.city} (допустимы: ${[...CITIES].join(', ')})`);
  if (!FORMATS.has(s.format)) errors.push(`${tag} неизвестный формат: ${s.format} (допустимы: ${[...FORMATS].join(', ')})`);
  if (!LANGUAGES.has(s.language)) errors.push(`${tag} неизвестный язык: ${s.language} (допустимы: ${[...LANGUAGES].join(', ')})`);
  if (!STATUSES.has(s.status)) errors.push(`${tag} неизвестный статус: ${s.status}`);
}

// О компании
need('[about]', about, ['title', 'lead', 'intro', 'text', 'accreditationNote']);
need('[about seo]', about.seo, ['title', 'description']);
need('[about аккредитации]', about.accreditations, ['rospa', 'iosh', 'mchs']);
for (const [i, st] of (about.stats || []).entries()) {
  if (!Number.isInteger(st.value) || st.value < 0) errors.push(`[about цифра ${i + 1}] «Число» должно быть целым ≥ 0: ${st.value}`);
  need(`[about цифра ${i + 1}]`, st, ['label']);
}
for (const [i, it] of (about.industries || []).entries()) {
  need(`[about отрасль ${i + 1}]`, it, ['title', 'text']);
  if (!ICON_NAMES.has(it.icon)) errors.push(`[about отрасль ${i + 1}] неизвестная иконка: ${it.icon}`);
}

// Консалтинг
for (const [i, a] of (consulting.areas || []).entries()) {
  need(`[consulting направление ${i + 1}]`, a, ['title', 'text']);
  if (!ICON_NAMES.has(a.icon)) errors.push(`[consulting направление ${i + 1}] неизвестная иконка: ${a.icon}`);
}
for (const [i, s] of (consulting.services || []).entries()) if (!filled(s)) errors.push(`[consulting услуга ${i + 1}] пустая строка`);
if (!consulting.services?.length) errors.push('[consulting] список услуг пуст');

// Адрес (slug) существующего курса не меняется: на него ссылаются график, страницы и внешние ссылки.
// Админка не умеет делать поле нередактируемым только после создания, поэтому смену ловим здесь.
// База — последняя выкладка на hoster.kz (тег deployed-prod), без него — предыдущий коммит.
// Смена адреса = прежний slug пропал, новый появился, а число курсов то же. Удаление и создание курса
// по отдельности это правило не задевает.
{
  let base = null, baseRef = null;
  for (const ref of ['deployed-prod', 'HEAD~1']) {
    try {
      base = JSON.parse(execFileSync('git', ['show', `${ref}:src/data/courses.json`], { cwd: new URL('..', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
      baseRef = ref; break;
    } catch { /* нет тега/истории (мелкий checkout) — пробуем следующую базу */ }
  }
  if (!Array.isArray(base)) console.warn('check-data: нет предыдущей версии courses.json в git — проверка смены адресов курсов пропущена');
  else {
    const before = new Set(base.map((c) => c.slug)), now = new Set(courses.map((c) => c.slug));
    const gone = [...before].filter((s) => !now.has(s)), added = [...now].filter((s) => !before.has(s));
    if (gone.length && added.length && base.length === courses.length)
      errors.push(`[courses] похоже, изменён адрес (slug) курса: ${gone.join(', ')} → ${added.join(', ')} (по сравнению с ${baseRef}). ` +
        'Адрес существующего курса менять нельзя — верните прежний. Если нужен курс с новым адресом: уберите даты старого из графика, удалите его и создайте новый — отдельными сохранениями.');
  }
}

if (errors.length) { console.error('check-data: ошибки в данных сайта (src/data/*.json):\n' + errors.map((e) => '  - ' + e).join('\n')); process.exit(1); }
console.log(`check-data: OK (${courses.length} курсов, ${directions.length} направлений, ${contacts.phones.length} телефон(а), ${sched.items.length} дат в графике, ${ICON_NAMES.size} иконок)`);
