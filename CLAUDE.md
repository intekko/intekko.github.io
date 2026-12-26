# Сайт INTEKKO (intekko.kz)

Сайт учебного центра ТОО «INTEKKO» (обучение по ОТ, ТБ и HSE): каталог курсов, график, форма заявки с передачей лида в Bitrix24. Пользователи — посетители сайта, входа и учётных записей нет. Контент правит менеджер заказчика: каталог — в JSON в репозитории, график — в Google Таблице. ТЗ — [`PRD.md`](PRD.md), состояние передачи — [`HANDOVER.md`](HANDOVER.md).

Этот файл — источник правил для людей и агентов. Здесь только то, что не видно из кода: инварианты, причины решений, порядок работы. Подробности — в документах, на которые он ссылается.

## Стек

- **Frontend и сборка:** Astro 5 (статическая сборка в `dist/`, `trailingSlash: 'always'`, `build.format: 'directory'`), TypeScript (strict), чистый CSS без UI-фреймворка (`src/styles/global.css`), шрифты из `@fontsource`, поиск — Fuse.js. Node.js 22 (в CI). Клиентский JS — один файл `src/scripts/main.ts`: поиск и фильтры каталога, график, форма заявки. Общего API-клиента нет; запросы к API — в `main.ts` (`timedFetch`, `sendPrimary`, `sendEmail`).
- **Backend:** PHP ≥ 8.1 без фреймворка и Composer, нужны `curl`, `json`, `mbstring`. Код — `public/api/`. Astro копирует его в `dist/api/` как статику, исполняется он только на hoster.kz (Apache).
- **Фоновые задачи:** очередей и воркеров нет. Единственное расписание — ежедневная пересборка превью в `.github/workflows/pages.yml` (06:17 по Астане), она обновляет снимок графика.
- **БД:** нет. Данные:
  - `src/data/courses.json` — каталог (направления и курсы); `src/data/site.json` — контакты, цифры, аккредитации, эндпоинты, `metrikaId`;
  - `src/data/schedule.snapshot.json` — снимок графика из Google Таблицы, его пишет `scripts/fetch-schedule.mjs` при сборке (сейчас там демонстрационные даты);
  - на проде график отдаёт ещё и `public/api/schedule.php` (CSV → JSON, кэш 15 минут в `storage_dir`);
  - файлы сервера (логи заявок, rate-limit, кэш графика) лежат в `storage_dir` вне webroot.
- **Внешние сервисы:**
  - Bitrix24 — входящий вебхук `crm.lead.add`, адаптер `public/api/lib/bitrix.php`;
  - SMTP hoster.kz — запасной канал для заявок;
  - Yandex SmartCaptcha — включается, если задан `smartcaptcha_server_key`; при недоступности сервиса заявку не блокирует;
  - Google Таблица — опубликованный CSV графика;
  - Яндекс Метрика — `metrikaId` в `site.json`;
  - FormSubmit.co — отправка заявок письмом, только на превью (`leadEmailEndpoint` в `site.json`).

  Автоматической проверки доступности нет. Bitrix проверяется режимом `bitrix_dry_run` и логом `leads-failed.log`. Если Google недоступен, `schedule.php` отдаёт последний кэш (без кэша — 503 `source_unavailable`), а `fetch-schedule` оставляет прежний снимок.
- **Конфигурация:**
  - несекретная — `src/data/site.json` и `astro.config.mjs` (`SITE_URL`, `BASE_PATH` берутся из окружения CI);
  - секреты сервера — `config.php` вне webroot (шаблон `config/config.example.php`). Путь задаёт `INTEKKO_CONFIG`, по умолчанию `config.php` лежит уровнем выше webroot;
  - секреты CI — GitHub Secrets/Variables: `FTP_*` в environment `production`, `SCHEDULE_CSV_URL`;
  - локальные переменные (токен GitHub, FTP, переменные сборки) — `.env` по шаблону `.env.example`. Сборка его сама не читает: `node --env-file=.env …` или переменные окружения. В CI `.env` не используется, секреты сервера в него не кладутся.

  `config/config.php`, `.env`, `github.token` — в `.gitignore`.

## Инварианты

Нарушение любого пункта — ошибка, даже если код работает.

1. **Защита — на сервере.** Проверки в `src/scripts/main.ts` (формат телефона, обязательные поля) нужны только для удобства. Заявку принимает `public/api/lead.php`: honeypot `website`, rate-limit (5 заявок с IP за 10 минут), SmartCaptcha, `validate_lead()`. Эти проверки не ослаблять и не переносить на клиент. Новый эндпоинт в `public/api/` подключает `lib/bootstrap.php` (конфиг, `cors()` по `allowed_origins`, `json_out()`).
2. **Персональные данные.** Через сайт проходят ПДн посетителей: имя, телефон, email, компания, текст сообщения (Закон РК «О персональных данных и их защите»). Правила:
   - логи с ПДн (`leads-dryrun.log`, `leads-failed.log`) пишутся только в `storage_dir` вне webroot, срок хранения — 30 дней (PRD §9);
   - в ответы API данные заявки не возвращаются;
   - FormSubmit.co — зарубежный сервис, поэтому он допустим только на превью. На боевом хостинге `leadEmailEndpoint` в `site.json` должен быть пустым;
   - секреты лежат только в `config.php` вне webroot и в GitHub Secrets, в коде и в `src/data/` их быть не может.
3. **Ошибки наружу — без трейсбеков.** API отвечает через `json_out()` машинным кодом (`method`, `bad_json`, `rate_limited`, `captcha`, `config_missing`, `source_unavailable`) или полем `errors` с текстом для пользователя. Ответ Bitrix и ошибки curl пишутся только в лог.

## Слои

Backend (`public/api/`):
- `public/api/*.php` — точки входа (`lead.php`, `schedule.php`): подключают `lib/`, вызывают `cors()`, проверяют метод, вызывают функции из `lib/`, отвечают через `json_out()`.
- `public/api/lib/` — функции: `bootstrap.php` (конфиг, `json_out`, `cors`, `log_line`), `validate.php`, `ratelimit.php`, `captcha.php`, `bitrix.php`, `mailer.php`. Формат лида Bitrix24 известен только `bitrix.php`, при смене CRM меняется только он.
- БД, ORM и миграций нет.

Frontend (`src/`):
- `pages/` — страницы; курсы и направления генерируются из `courses.json` (`courses/[direction]/[course].astro`).
- `components/`, `layouts/Base.astro` — компоненты и общий каркас.
- `lib/util.ts` — доступ к данным, ссылки `url()` с учётом `BASE_PATH`, справочники подписей (форматы, сертификаты, статусы графика).
- `scripts/main.ts` — весь клиентский JS. `i18n/ru.json` — строки интерфейса.

Скрипты (`scripts/`): `check-data.mjs` проверяет данные, его запускает `npm run build`; `fetch-schedule.mjs` делает снимок графика.

**Legacy, не расширять:** `scripts/build-courses.py` — одноразовый генератор `courses.json` из Приложения А PRD. Теперь JSON правится вручную, и повторный запуск генератора перезапишет эти правки.

## Окружения

- **Локальное:** `npm ci`, затем `npm run dev` → http://localhost:4321 (HMR). PHP локально не установлен, поэтому `public/api/` здесь не исполняется. Форма на dev-сервере работает как на превью: через `leadEmailEndpoint`, то есть шлёт реальное письмо.
- **Превью — GitHub Pages** (https://intekko.github.io/): `pages.yml` собирает сайт при push в `main`, ежедневно и вручную. PHP там нет: `dist/api` и `.htaccess` удаляются при сборке, заявки идут через FormSubmit, график берётся из снимка. **Push в `main` = публикация превью.**
- **Прод — hoster.kz** (https://intekko.kz, Apache + PHP): `deploy-hoster.yml` запускается только вручную (`workflow_dispatch`) и выкладывает `dist/` по FTPS (явный TLS, порт 21; SSH и SFTP на хостинге нет) через `lftp mirror -R --only-newer --delete`. Файлы, удалённые из `dist/`, удаляются и на сервере (кроме исключений из workflow); первый запуск — всегда `dry_run`. Деплой, правка `config.php` и проверки на проде — только по согласованию с пользователем. Ручная правка файлов на сервере не применяется, исключение — `config.php` вне webroot: он заводится вручную по `config/config.example.php`.

Что где вступает в силу:

| Что изменил | Что сделать |
|---|---|
| `src/` (страницы, компоненты, стили, `main.ts`) и `src/data/*.json` | dev — HMR; превью — push в `main`; прод — запуск «Deploy to hoster.kz (FTP)» |
| `public/api/*.php` | локально не исполняется; работает после деплоя на hoster.kz |
| `public/.htaccess` (редиректы, CSP, HSTS) | действует только на hoster.kz, на превью удаляется |
| `config.php` (секреты сервера) | правится на сервере вне репозитория, по согласованию |
| график в Google Таблице | превью — при следующей сборке (ежедневно или вручную); прод — `schedule.php`, кэш до 15 минут |
| зависимости (`package.json`) | `npm install имя-пакета` → коммит `package-lock.json`; в CI — `npm ci` |
| `astro.config.mjs`, workflows | проверить `npm run build` с `SITE_URL`/`BASE_PATH` из нужного workflow |

## Проверка изменений

Минимум перед тем, как показать работу пользователю:

- **Сборка:** `npm run build` без ошибок. Команда запускает `check-data.mjs` (телефоны в E.164, уникальность slug, ссылки графика на курсы) и `astro build`.
- **Типы:** `npx tsc --noEmit` — новых ошибок быть не должно. Сейчас есть 2 известные ошибки в `src/scripts/main.ts:375` и `:390` (`HTMLElement | null`). `tsc` не проверяет `.astro`-файлы, для них нужен `astro check`, но пакет `@astrojs/check` не установлен.
- **PHP:** `php -l` для изменённых файлов. Локально PHP нет, можно через Docker: `docker run --rm -v "$PWD/public/api:/app:ro" php:8.2-cli php -l /app/lead.php`.
- **Тестов нет** — ни на фронт, ни на PHP. Изменения UI проверяются визуально в `npm run dev`, изменения API — на сервере с `bitrix_dry_run => true`.
- Проверка не портит данные и никого не беспокоит:
  - форму на dev, превью и проде без согласования не отправлять — заявка уходит реальным письмом на sales@intekko.kz или лидом в Bitrix24;
  - тестовые лиды — только в режиме dry-run;
  - Google Таблицу графика не править.

## Документация

| Где | Что | Кто правит |
|---|---|---|
| `CLAUDE.md`, `.claude/agents/` | инварианты, порядок работы, роли | основной агент, по согласованию с пользователем |
| `PRD.md` | ТЗ заказчика: требования, модель данных, критерии приёмки, открытые вопросы | только по поручению пользователя |
| `HANDOVER.md` | состояние передачи проекта, секреты и доступы (без значений), чек-лист запуска | основной агент, по согласованию |
| `docs/deploy.md` | деплой (GitHub Pages, hoster.kz), настройка Bitrix24 | исполнитель, менявший деплой или конфиг, в той же правке |
| `docs/editor-guide.md`, `docs/manager-guide.md` | инструкции для редактора и менеджера заказчика | исполнитель, если изменение видно редактору или менеджеру |
| `docs/architecture/` | устройство модулей (форма и заявки, график, каталог) | исполнитель, менявший код, в той же правке; `docs-agent` сверяет |
| `docs/DEV_DIARY.md` | хронология: Задача → Причина → Сделано → Проверка → Связи, новое сверху | только `docs-agent` |
| `docs/planning/` | планы крупных задач `YYYY-MM-DD_тема-PLAN.md` | только `docs-agent`, по поручению основного агента |

Правила: записывать правило и причину, а не пересказ кода. Один факт — в одном месте. Исполнители новых markdown-файлов не создают. Если документ расходится с кодом не из-за текущей задачи, не править молча: описать расхождение в отчёте.

## Git

- Репозиторий — https://github.com/intekko/intekko.github.io (публичный, ветка `main`). Файлы в нём хранятся с LF; на Windows в клоне задать `git config core.autocrlf false`, иначе git помечает изменёнными все файлы.
- Перед началом работы: `git pull --ff-only origin main`.
- Каждая задача — в своей ветке (`feat/lead-…`, `fix/schedule-…`), в `main` — через Pull Request на GitHub. Merge в `main` сразу публикует превью.
- Коммитит только основной агент, после проверок. Одна логическая правка — один коммит.
- Пушит и создаёт PR основной агент только когда пользователь просит.
- Сообщения коммитов — Conventional Commits на русском. Область — модуль: `lead` (форма и `lead.php`), `schedule`, `catalog`, `ui`, `ci`, `docs`. Пример: `feat(lead): …`.
- В коммит не попадают `config.php`, `.env`, `github.token`, логи заявок и выгрузки с реальными ПДн, `dist/`.

## Агенты

Роли — в `.claude/agents/`. Основной поток: `architect` (оценка, спецификация, маршрутизация) → исполнители (`backend-dev` — PHP в `public/api/`, `frontend-dev` — Astro в `src/`, `devops` — workflows, `.htaccess`, деплой) → `qa-tester` / `code-reviewer` / `security-auditor` по решению architect → `docs-agent`. Основной агент запускает агентов, согласует с пользователем деплой и делает git. Мелкие правки без спецификации основной агент делает сам.
