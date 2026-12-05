# Дневник разработки

Хронология задач: Задача → Причина → Сделано → Проверка → Связи. Новые записи — сверху, заголовок `## [YYYY-MM-DD] Что сделано`. Ведёт только `docs-agent`.

## [2026-12-05] Каталог курсов в админке `/admin/`

**Задача.** Менеджер сам добавляет, меняет и удаляет курсы через Sveltia CMS 0.270.0, а не правкой JSON.

**Причина.** Просьба заказчика: нетехнический человек не должен править `courses.json` руками, ошибка в запятой роняет сборку.

**Сделано.**
- `src/data/courses.json` — массив курсов верхнего уровня (был объект `{directions, courses}`). Направления вынесены в `src/data/directions.json` (`{ items: [...] }`); поля `order` и `count` удалены: порядок равен порядку в файле, число курсов считается при сборке в `src/lib/util.ts`.
- У курса `modules` — `[{title, text}]`, `faq` — `[{q, a}]` (list-виджет CMS не умеет редактировать массивы пар строк). `subgroup`, `duration`, `image` вместо `null` хранят `""`: так CMS записывает пустое необязательное поле.
- `src/pages/admin/config.yml.ts`: коллекция «Курсы» (single-file entry collection на `src/data/courses.json`) и файл «Направления каталога» в «Разделах сайта». У направлений закрыты добавление, удаление и slug: от slug зависят адреса страниц, поле «Направление» у курсов и `dirExamples` в `src/pages/index.astro`.
- `scripts/check-data.mjs`: проверки каталога (slug по шаблону и уникальный, направление существует, форматы, языки, документ, статус и фото из справочников, описание у курса со своей страницей, структура `modules` и `faq`). Справочники — в `src/data/options.json` (`courseFormats`, `courseLanguages`, `certificates`, `courseStatuses`, `courseImages`, `patterns.slug`).
- `src/pages/index.astro`: блоки с курсами по slug пропускают удалённый курс, а не роняют сборку; подпись «N курсов» склоняется (`plural` в `util.ts`).

**Решение: одна коллекция на файл, а не «файл на курс».** Порядок курсов сохраняется без отдельного числового поля, код сайта почти не меняется.

**Решение: каждое правило `check-data` дублируется в форме CMS** (required, pattern, select, unique). Упавшая сборка редактору не видна, поэтому форма не должна пропускать то, что остановит сборку. Не покрыто формой: удаление курса или смена slug, пока на курс ссылается график; предупреждение вынесено в описание коллекции и в `docs/editor-guide.md`.

**Проверка.** `npm run build` проходит; `npx tsc --noEmit` — только 2 известные ошибки в `src/scripts/main.ts`. Сборка до и после сравнена побайтно: из 26 HTML-страниц отличается только главная («33 курсов» → «33 курса»). Ключи конфига CMS сверены со схемой `node_modules/@sveltia/cms/schema/sveltia-cms.json`. Работа формы «Курсы» в браузере не проверялась (нужен вход с токеном GitHub): проверит заказчик на превью.

**Связи.** `src/data/courses.json`, `src/data/directions.json`, `src/data/options.json`, `src/lib/util.ts`, `src/pages/admin/config.yml.ts`, `src/pages/index.astro`, `src/pages/courses/[direction]/[course].astro`, `scripts/check-data.mjs`; документы `docs/architecture/catalog.md`, `docs/editor-guide.md`.
