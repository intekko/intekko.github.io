// Конфиг Sveltia CMS (/admin/config.yml). Генерируется при сборке, чтобы списки выбора
// (курсы, иконки, города, статусы) брались из тех же данных, что и сайт, и редактор не мог опечататься.
// JSON — валидный YAML, поэтому отдаём JSON-текст.
// Важно: CMS может выбросить из файла ключи, не описанные здесь, — каждый ключ редактируемого JSON должен быть описан.
import type { APIRoute } from 'astro';
import { courses, STATUS, CITY_KEY, LANGUAGES } from '../../lib/util';
import { ICONS } from '../../lib/icons';

export const prerender = true;

const opt = (values: string[]) => values.map((v) => ({ label: v, value: v }));
const iconField = { name: 'icon', label: 'Иконка', widget: 'select', options: opt(Object.keys(ICONS)) };
// Значения формата, от которых зависит фильтр «Онлайн / Очный класс» (formatKey в util.ts ищет «дистанц» / «виртуал»)
const FORMATS = ['Очный класс', 'Виртуальный класс', 'Дистанционно (Teams)'];

const schedule = {
  name: 'schedule', label: 'График курсов', file: 'src/data/schedule.json',
  fields: [{
    name: 'items', label: 'Даты курсов', widget: 'list', label_singular: 'дату',
    summary: '{{fields.start_date}} · {{fields.course_slug}} · {{fields.city}}',
    hint: 'Прошедшие даты скрываются на сайте автоматически.',
    fields: [
      { name: 'id', label: 'ID', widget: 'string', required: true, hint: 'Латиница, уникальный, напр. 2026-11-ptm-ast' },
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
        { name: 'e164', label: 'Номер для ссылок', widget: 'string', pattern: ['^\\+7\\d{10}$', 'Формат: +7 и 10 цифр без пробелов, напр. +77085550123'] },
        { name: 'display', label: 'Номер для показа', widget: 'string', hint: 'Как номер выглядит на сайте, напр. +7 (708) 555 01 23' },
        { name: 'whatsapp', label: 'Есть WhatsApp', widget: 'boolean', default: false },
        { name: 'telegram', label: 'Есть Telegram', widget: 'boolean', default: false },
      ],
    },
    { name: 'email', label: 'E-mail', widget: 'string' },
    { name: 'address', label: 'Адрес', widget: 'string' },
    { name: 'instagram', label: 'Instagram (ссылка)', widget: 'string' },
    { name: 'instagramHandle', label: 'Instagram (имя для показа)', widget: 'string', hint: 'Напр. @intekko.kz' },
    { name: 'telegram', label: 'Telegram (ссылка)', widget: 'string' },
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

const config = {
  backend: {
    name: 'github', repo: 'intekko/intekko.github.io', branch: 'main',
    commit_messages: {
      create: 'content: {{slug}} — создано через админку',
      update: 'content: {{slug}} — изменено через админку',
      delete: 'content: {{slug}} — удалено через админку',
      uploadMedia: 'content: загружен файл {{path}} через админку',
      deleteMedia: 'content: удалён файл {{path}} через админку',
    },
  },
  media_folder: 'public/img/uploads',
  public_folder: '/img/uploads',
  collections: [{ name: 'pages', label: 'Разделы сайта', files: [schedule, consulting, contacts, about] }],
};

export const GET: APIRoute = () => new Response(JSON.stringify(config, null, 2), { headers: { 'Content-Type': 'text/yaml; charset=utf-8' } });
