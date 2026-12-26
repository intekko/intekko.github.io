// Конфиг Sveltia CMS (/admin/config.yml). Генерируется при сборке, чтобы списки выбора
// (курсы, иконки, города, статусы) брались из тех же данных, что и сайт, и редактор не мог опечататься.
// JSON — валидный YAML, поэтому отдаём JSON-текст.
// Важно: CMS может выбросить из файла ключи, не описанные здесь, — каждый ключ редактируемого JSON должен быть описан.
import type { APIRoute } from 'astro';
import { courses, directions, STATUS, CITY_KEY, LANGUAGES, FORMATS, FORMAT_LABEL, CERT_LABEL, LANG_LABEL, COURSE_STATUS } from '../../lib/util';
import options from '../../data/options.json';
import { ICONS } from '../../lib/icons';

export const prerender = true;

const opt = (values: string[]) => values.map((v) => ({ label: v, value: v }));
const iconField = { name: 'icon', label: 'Иконка', widget: 'select', options: opt(Object.keys(ICONS)) };
// Шаблоны проверки — те же, что в scripts/check-data.mjs (src/data/options.json): [regex, текст ошибки]
const P = options.patterns;

const schedule = {
  name: 'schedule', label: 'График курсов', file: 'src/data/schedule.json',
  fields: [{
    name: 'items', label: 'Даты курсов', widget: 'list', label_singular: 'дату',
    summary: '{{fields.start_date}} · {{fields.course_slug}} · {{fields.city}}',
    hint: 'Прошедшие даты скрываются на сайте автоматически.',
    fields: [
      { name: 'id', label: 'ID', widget: 'string', required: true, pattern: P.scheduleId, hint: 'Латиница, уникальный, напр. 2026-11-ptm-ast' },
      { name: 'course_slug', label: 'Курс', widget: 'select', options: courses.map((c) => ({ label: c.title, value: c.slug })) },
      { name: 'start_date', label: 'Дата начала', widget: 'datetime', format: 'YYYY-MM-DD', time_format: false },
      { name: 'end_date', label: 'Дата окончания', widget: 'datetime', format: 'YYYY-MM-DD', time_format: false, required: false, hint: 'Для однодневного курса можно оставить пустой.' },
      { name: 'country', label: 'Страна', widget: 'string', default: 'Казахстан', hint: 'Для онлайн-курсов — «Онлайн».' },
      { name: 'city', label: 'Город', widget: 'select', options: opt(Object.keys(CITY_KEY)), hint: 'Для онлайн-курсов — «Дистанционно». Новый город добавляет разработчик (от списка зависит фильтр графика).' },
      { name: 'format', label: 'Формат', widget: 'select', options: opt(FORMATS) },
      { name: 'language', label: 'Язык', widget: 'select', options: opt(LANGUAGES), default: 'RU' },
      { name: 'status', label: 'Статус', widget: 'select', options: Object.entries(STATUS).map(([value, s]) => ({ label: s.label, value })), default: 'open' },
      { name: 'seats_left', label: 'Осталось мест', widget: 'number', value_type: 'int', min: 0, required: false },
      { name: 'note', label: 'Примечание', widget: 'string', required: false, hint: 'Показывается под названием курса.' },
    ],
  }],
};

const consulting = {
  name: 'consulting', label: 'Консалтинг', file: 'src/data/consulting.json',
  fields: [
    {
      name: 'areas', label: 'Направления (карточки вверху страницы)', widget: 'list', label_singular: 'направление', summary: '{{fields.title}}',
      fields: [iconField, { name: 'title', label: 'Заголовок', widget: 'string' }, { name: 'text', label: 'Текст', widget: 'text' }],
    },
    {
      name: 'services', label: 'Услуги (нумерованный список; их число подставляется в заголовок)', widget: 'list', label_singular: 'услугу',
      field: { name: 'service', label: 'Услуга', widget: 'string' },
    },
  ],
};

const contacts = {
  name: 'contacts', label: 'Контакты', file: 'src/data/contacts.json',
  fields: [
    {
      name: 'phones', label: 'Телефоны', widget: 'list', label_singular: 'телефон', summary: '{{fields.label}}: {{fields.display}}',
      hint: 'Первый номер — основной (шапка, подвал, кнопка WhatsApp); он должен быть мобильным KZ (+77…).',
      fields: [
        { name: 'label', label: 'Подпись', widget: 'string' },
        { name: 'e164', label: 'Номер для ссылок', widget: 'string', pattern: P.phone },
        { name: 'display', label: 'Номер для показа', widget: 'string', hint: 'Как номер выглядит на сайте, напр. +7 (708) 555 01 23' },
        { name: 'whatsapp', label: 'Есть WhatsApp', widget: 'boolean', default: false },
        { name: 'telegram', label: 'Есть Telegram', widget: 'boolean', default: false },
      ],
    },
    { name: 'email', label: 'E-mail', widget: 'string', pattern: P.email },
    { name: 'address', label: 'Адрес', widget: 'string' },
    { name: 'instagram', label: 'Instagram (ссылка)', widget: 'string', pattern: P.instagram },
    { name: 'instagramHandle', label: 'Instagram (имя для показа)', widget: 'string', hint: 'Напр. @intekko.kz' },
    { name: 'telegram', label: 'Telegram (ссылка)', widget: 'string', pattern: P.telegram },
  ],
};

const about = {
  name: 'about', label: 'О компании', file: 'src/data/about.json',
  fields: [
    {
      name: 'seo', label: 'SEO', widget: 'object', fields: [
        { name: 'title', label: 'Заголовок вкладки (title)', widget: 'string' },
        { name: 'description', label: 'Описание для поисковиков (description)', widget: 'text' },
      ],
    },
    { name: 'title', label: 'Заголовок страницы', widget: 'string' },
    { name: 'lead', label: 'Подзаголовок', widget: 'text' },
    { name: 'intro', label: 'Вводный абзац (крупный шрифт)', widget: 'text' },
    { name: 'text', label: 'Второй абзац', widget: 'text', hint: 'После него на сайте автоматически идёт фраза про портал BilimLMS.com.' },
    {
      name: 'stats', label: 'Цифры (показываются также на главной)', widget: 'list', label_singular: 'цифру', summary: '{{fields.value}}{{fields.suffix}} {{fields.label}}',
      fields: [
        { name: 'value', label: 'Число', widget: 'number', value_type: 'int', min: 0 },
        { name: 'suffix', label: 'Знак после числа', widget: 'string', required: false, hint: 'Напр. «+», можно оставить пустым.' },
        { name: 'label', label: 'Подпись', widget: 'string' },
      ],
    },
    {
      name: 'accreditations', label: 'Аккредитации', widget: 'object', fields: [
        { name: 'rospa', label: 'RoSPA', widget: 'string' },
        { name: 'iosh', label: 'IOSH', widget: 'string' },
        { name: 'mchs', label: 'МЧС РК', widget: 'string' },
      ],
    },
    { name: 'accreditationNote', label: 'Примечание под аккредитациями', widget: 'text' },
    {
      name: 'industries', label: 'Отрасли', widget: 'list', label_singular: 'отрасль', summary: '{{fields.title}}',
      fields: [iconField, { name: 'title', label: 'Название', widget: 'string' }, { name: 'text', label: 'Описание', widget: 'text' }],
    },
  ],
};

const labelled = (values: string[], labels: Record<string, string>) => values.map((v) => ({ label: labels[v] ?? v, value: v }));

// Направления: менять можно подписи, иконку и порядок. Добавление, удаление и slug — у разработчика:
// от slug зависят адреса страниц, поле «Направление» у курсов и блок примеров на главной (dirExamples в index.astro).
const directionsFile = {
  name: 'directions', label: 'Направления каталога', file: 'src/data/directions.json',
  fields: [{
    name: 'items', label: 'Направления', widget: 'list', label_singular: 'направление', summary: '{{fields.title}}',
    allow_add: false, allow_remove: false, allow_duplicate: false,
    hint: 'Порядок здесь — порядок на сайте. Число курсов в направлении считается автоматически. Новое направление добавляет разработчик.',
    fields: [
      { name: 'slug', label: 'Адрес (slug)', widget: 'string', readonly: true, pattern: P.slug },
      { name: 'title', label: 'Название', widget: 'string' },
      iconField,
      { name: 'short', label: 'Краткое описание', widget: 'string', hint: 'Строка под названием направления в каталоге и меню.' },
    ],
  }],
};

// Каталог курсов: один JSON-файл с массивом, каждый объект — запись (single-file entry collection).
// Порядок записей в списке админки = порядок курсов на сайте. Порядок полей — как в файле, чтобы сохранение не перетасовывало ключи.
// Каждое правило из scripts/check-data.mjs продублировано здесь (required, pattern, select, unique): то, что форма пропустит, остановит сборку.
const catalog = {
  name: 'courses', label: 'Курсы', label_singular: 'курс', file: 'src/data/courses.json',
  identifier_field: 'title', summary: '{{title}}',
  description: 'Новый курс появляется на сайте и в списке «Курс» графика через 1–3 минуты после сохранения (страницу админки нужно обновить). Перед удалением курса удалите его даты из графика, иначе сайт не пересоберётся.',
  view_groups: [{ label: 'Направление', field: 'direction' }, { label: 'Подгруппа', field: 'subgroup' }],
  fields: [
    { name: 'slug', label: 'Адрес (slug)', widget: 'string', pattern: P.slug, unique: true, hint: 'Часть адреса страницы, латиницей. Задаётся один раз при создании курса. Если изменить адрес существующего курса, сайт не обновится — сборка отклонит такую правку.' },
    { name: 'direction', label: 'Направление', widget: 'select', options: directions.map((d) => ({ label: d.title, value: d.slug })) },
    { name: 'subgroup', label: 'Подгруппа', widget: 'string', required: false, hint: 'Подзаголовок внутри направления, напр. «ДОПОГ/ADR». Пишите точно так же, как у соседних курсов; можно оставить пустым.' },
    { name: 'title', label: 'Полное название', widget: 'string' },
    { name: 'shortTitle', label: 'Короткое название', widget: 'string', hint: 'Для графика, формы заявки и карточек.' },
    { name: 'formats', label: 'Форматы', widget: 'select', multiple: true, min: 1, options: labelled(options.courseFormats, FORMAT_LABEL), default: ['onsite', 'center', 'webinar'] },
    { name: 'duration', label: 'Длительность', widget: 'string', required: false, hint: 'Напр. «1–2 дня». Можно оставить пустым.' },
    { name: 'languages', label: 'Языки', widget: 'select', multiple: true, min: 1, options: labelled(options.courseLanguages, LANG_LABEL), default: ['ru', 'kk'] },
    { name: 'certificate', label: 'Документ об обучении', widget: 'select', options: labelled(options.certificates, CERT_LABEL), default: 'intekko' },
    { name: 'flagship', label: 'Флагманский курс', widget: 'boolean', default: false, hint: 'Показывается в блоке похожих курсов на страницах других курсов.' },
    { name: 'hasPage', label: 'Своя страница курса', widget: 'boolean', default: false, hint: 'Включайте, когда заполнены описание, аудитория и программа. Без страницы курс виден только строкой в каталоге.' },
    { name: 'status', label: 'Статус', widget: 'select', options: COURSE_STATUS, default: 'active' },
    { name: 'summary', label: 'Краткое описание', widget: 'text', required: false, hint: 'Обязательно, если у курса есть своя страница.' },
    { name: 'keywords', label: 'Ключевые слова для поиска', widget: 'list', required: false, hint: 'По одному слову или фразе в строке: сокращения, синонимы, английские названия.' },
    { name: 'audience', label: 'Для кого курс', widget: 'list', required: false, hint: 'По одному пункту в строке.' },
    {
      name: 'modules', label: 'Программа', widget: 'list', required: false, label_singular: 'модуль', summary: '{{fields.title}}', collapsed: 'auto',
      fields: [{ name: 'title', label: 'Название модуля', widget: 'string' }, { name: 'text', label: 'Содержание', widget: 'text', required: false }],
    },
    {
      name: 'faq', label: 'Вопросы и ответы', widget: 'list', required: false, label_singular: 'вопрос', summary: '{{fields.q}}', collapsed: 'auto',
      fields: [{ name: 'q', label: 'Вопрос', widget: 'string' }, { name: 'a', label: 'Ответ', widget: 'text' }],
    },
    {
      name: 'seo', label: 'SEO (можно не заполнять: подставится автоматически)', widget: 'object', required: false, collapsed: 'auto', fields: [
        { name: 'title', label: 'Заголовок вкладки (title)', widget: 'string', required: false },
        { name: 'description', label: 'Описание для поисковиков (description)', widget: 'text', required: false },
      ],
    },
    {
      name: 'image', label: 'Фото', widget: 'image', required: false, choose_url: false, accept: 'image/jpeg,image/png,image/webp',
      hint: 'Горизонтальное фото, лучше от 1200 px по ширине. Показывается на странице курса и в карточках; при загрузке сжимается автоматически.',
    },
  ],
};

const config = {
  backend: {
    name: 'github', repo: 'intekko/intekko.github.io', branch: 'main',
    commit_messages: {
      create: 'content: {{slug}} — создано через админку',
      update: 'content: {{slug}} — изменено через админку',
      delete: 'content: {{slug}} — удалено через админку',
    },
  },
  // Загрузки из админки (фото курсов). Остальные картинки сайта лежат в public/img и из админки не видны.
  media_folder: 'public/img/uploads',
  public_folder: '/img/uploads',
  // Фото при загрузке приводится к WebP не шире 1600 px: редактор может прислать снимок с телефона на 5–10 МБ.
  // Имя файла генерируется: кириллица и пробелы в исходном имени не должны попадать в адрес.
  media_libraries: {
    default: { config: { max_file_size: 15 * 1024 * 1024, filename_template: 'course-{{uuid_short}}', transformations: { raster_image: { format: 'webp', quality: 82, width: 1600, height: 1600 } } } },
    stock_assets: false,
  },
  collections: [catalog, { name: 'pages', label: 'Разделы сайта', files: [schedule, directionsFile, consulting, contacts, about] }],
};

export const GET: APIRoute = () => new Response(JSON.stringify(config, null, 2), { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
