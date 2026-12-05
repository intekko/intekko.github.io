import courseData from '../data/courses.json';
import directionData from '../data/directions.json';
import schedule from '../data/schedule.json';
import options from '../data/options.json';

/** Курс каталога. Поля и их порядок — те же, что в админке (/admin/config.yml → «Курсы»); пустые необязательные поля — '' или []. */
export interface Course {
  slug: string; direction: string; subgroup: string; title: string; shortTitle: string;
  formats: string[]; duration: string; languages: string[]; certificate: string;
  flagship: boolean; hasPage: boolean; status: string; summary: string;
  keywords: string[]; audience: string[];
  modules: { title: string; text: string }[]; faq: { q: string; a: string }[];
  /** null, если в админке блок SEO не заполняли */
  seo: { title: string; description: string } | null;
  /** Публичный путь к фото (/img/…), пусто — без фото. Новые фото админка кладёт в public/img/uploads. */
  image: string;
}
// Порядок курсов и направлений на сайте — порядок в файлах (в админке меняется перетаскиванием).
export const courses = courseData as Course[];
/** Направления; count считается по каталогу, а не хранится в данных */
export const directions = directionData.items.map((d) => ({ ...d, count: courses.filter((c) => c.direction === d.slug).length }));
export type Direction = (typeof directions)[number];

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Ссылка с учётом base-пути (GitHub Pages / hoster.kz) */
export const url = (p: string) => (p.startsWith('http') || p.startsWith('#') ? p : base + (p.startsWith('/') ? p : '/' + p));

export const dirBySlug = (s: string) => directions.find((d) => d.slug === s)!;
export const courseBySlug = (s: string) => courses.find((c) => c.slug === s);
export const courseUrl = (c: Course) => (c.hasPage ? url(`/courses/${c.direction}/${c.slug}/`) : url(`/courses/${c.direction}/#${c.slug}`));

export const FORMAT_LABEL: Record<string, string> = { center: 'Очно в центре', onsite: 'Выезд к заказчику', webinar: 'Онлайн-вебинар', elearning: 'E-learning' };
export const CERT_LABEL: Record<string, string> = { rospa: 'Сертификат RoSPA', iosh: 'Сертификат IOSH', nebosh: 'NEBOSH', kz: 'Удостоверение РК', intekko: 'Сертификат INTEKKO' };
export const LANG_LABEL: Record<string, string> = { ru: 'Русский', kk: 'Казахский', en: 'Английский' };
/** Статусы набора: подписи и классы бейджей (справочник — src/data/options.json) */
export const STATUS: Record<string, { label: string; cls: string }> = Object.fromEntries(options.statuses.map((s) => [s.value, { label: s.label, cls: s.cls }]));

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function formatRange(a: string, b: string) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = (b || a).split('-').map(Number);
  if (a === b || !b) return `${d1} ${MONTHS[m1 - 1]} ${y1} г.`;
  if (y1 === y2 && m1 === m2) return `${d1}–${d2} ${MONTHS[m1 - 1]} ${y1} г.`;
  if (y1 === y2) return `${d1} ${MONTHS[m1 - 1]} – ${d2} ${MONTHS[m2 - 1]} ${y1} г.`;
  return `${d1} ${MONTHS[m1 - 1]} ${y1} – ${d2} ${MONTHS[m2 - 1]} ${y2} г.`;
}

export type ScheduleItem = (typeof schedule.items)[number];
const today = new Date().toISOString().slice(0, 10);
/** Актуальный график: только будущие даты с известным курсом, по дате начала */
export const upcoming = (schedule.items as ScheduleItem[])
  .filter((s) => (s.end_date || s.start_date) >= today && courseBySlug(s.course_slug))
  .sort((a, b) => a.start_date.localeCompare(b.start_date));

/** Города графика → ключ фильтра. Админка (/admin/config.yml) и check-data допускают только эти города (src/data/options.json). */
export const CITY_KEY: Record<string, string> = Object.fromEntries(options.cities.map((c) => [c.name, c.key]));
export const cityKey = (c: string) => CITY_KEY[c] || c.toLowerCase();
export const LANGUAGES = options.languages;
/** Форматы графика; от них зависит фильтр «Онлайн / Очный класс» (formatKey ищет «дистанц» / «виртуал») */
export const FORMATS = options.formats;
export const formatKey = (f: string) => (/дистанц|виртуал/i.test(f) ? 'online' : 'offline');
/** Справочники полей курса (src/data/options.json) — для админки */
export const COURSE_STATUS = options.courseStatuses;

/** «1 курс», «3 курса», «11 курсов» */
export const plural = (n: number, [one, few, many]: [string, string, string]) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

/** Компактный индекс курсов для клиентского JS (поиск, график, форма) */
export const courseIndex = courses.map((c) => ({ s: c.slug, t: c.title, st: c.shortTitle, d: c.direction, k: c.keywords.join(' '), u: courseUrl(c), f: c.formats, c: c.certificate, cs: c.status }));

/** JSON для вставки в <script> через set:html: экранирует <, >, & и U+2028/2029, чтобы данные (в т.ч. из админки) не могли закрыть тег и выполнить код */
export const jsonLd = (v: unknown) =>
  JSON.stringify(v).replace(/[<>&\u2028\u2029]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
