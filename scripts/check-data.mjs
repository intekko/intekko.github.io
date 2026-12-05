// Проверка данных перед сборкой: телефоны в формате E.164 (+7 и 10 цифр), уникальность slug,
// корректность графика (его правят в админке /admin/, поэтому ошибки ловим здесь, до публикации).
import { readFileSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const contacts = read('../src/data/contacts.json');
const { courses } = read('../src/data/courses.json');
const sched = read('../src/data/schedule.json');
const errors = [];
for (const p of contacts.phones) if (!/^\+7\d{10}$/.test(p.e164)) errors.push(`Неверный номер телефона: ${p.e164}`);
if (!/^\+7(7\d{2})/.test(contacts.phones[0]?.e164 || '')) errors.push('Основной номер должен быть мобильным KZ (+77xx…)');
const slugs = new Set();
for (const c of courses) { if (slugs.has(c.slug)) errors.push(`Дубль slug: ${c.slug}`); slugs.add(c.slug); }

const STATUSES = new Set(['open', 'few_seats', 'planned', 'closed']);
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().startsWith(d);
const ids = new Set();
for (const s of sched.items) {
  const tag = `[schedule ${s.id || '(без id)'}]`;
  if (!s.id) errors.push(`${tag} пустой id`);
  else if (ids.has(s.id)) errors.push(`${tag} дубль id`);
  ids.add(s.id);
  if (!isDate(s.start_date)) errors.push(`${tag} неверная дата начала: ${s.start_date} (нужно ГГГГ-ММ-ДД)`);
  if (s.end_date && !isDate(s.end_date)) errors.push(`${tag} неверная дата окончания: ${s.end_date} (нужно ГГГГ-ММ-ДД)`);
  else if (s.end_date && isDate(s.start_date) && s.end_date < s.start_date) errors.push(`${tag} дата окончания ${s.end_date} раньше даты начала ${s.start_date}`);
  if (!STATUSES.has(s.status)) errors.push(`${tag} неизвестный статус: ${s.status}`);
  if (!slugs.has(s.course_slug)) console.warn(`[schedule] неизвестный course_slug пропущен: ${s.course_slug}`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`check-data: OK (${courses.length} курсов, ${contacts.phones.length} телефон(а), ${sched.items.length} дат в графике)`);
