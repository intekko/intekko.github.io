# Деплой и настройка

## Сейчас: превью на GitHub Pages
- Адрес: https://intekko.github.io/
- Каждый push в `main` и ежедневно в 06:17 (Астана) workflow `pages.yml` собирает Astro и публикует `dist/`.
- На GitHub Pages нет PHP, поэтому заявки временно уходят письмом на **info@intekko.kz** через FormSubmit.co (`leadEmailEndpoint` в `src/data/site.json`). Первая заявка присылает на ящик письмо активации — по ссылке нужно перейти один раз. Если отправка не удалась, пользователь видит кнопку «Отправить в WhatsApp» с текстом заявки.
- ⚠️ FormSubmit — зарубежный сервис: ПДн проходят через его серверы. Только для временного режима; на боевом хостинге заявки обрабатывает `lead.php` (Bitrix24 + SMTP), а `leadEmailEndpoint` нужно очистить.
- График курсов ведётся только в админке (`/admin/`), без внешних источников. Ежедневная пересборка нужна, чтобы прошедшие даты пропадали с сайта: фильтрация идёт при сборке.

## Боевой хостинг hoster.kz
1. Тариф: PHP ≥ 8.1 (curl, json, mbstring), Let's Encrypt, SFTP, cron, SMTP, `.htaccess`.
2. Скопировать `config/config.example.php` в `config.php` **вне webroot** (уровнем выше `public_html`) и заполнить: вебхук Bitrix24 (`crm.lead.add`), SMTP, ключ SmartCaptcha. Сначала `bitrix_dry_run => true`.
3. В GitHub → Settings → Secrets: `SFTP_HOST`, `SFTP_USER`, `SFTP_PASSWORD`, `SFTP_PATH`; запустить workflow «Deploy to hoster.kz (SFTP)» (см. «Что делает деплой»).
4. Проверить на `new.intekko.kz`: тестовая заявка → лид в Bitrix24 со всеми полями и UTM; при отключённом Bitrix — письмо на sales@intekko.kz.
5. Перенести DNS intekko.kz на hoster.kz (MX-записи почты не трогать), выпустить SSL, проверить редиректы из `.htaccess`.

### Что делает деплой
- `lftp mirror -R --delete`: сначала заливает новые и изменённые файлы (`--only-newer`), затем удаляет на сервере всё, чего нет в `dist/` (порядок по умолчанию, `--delete-first` не используем: при сбое заливки сайт не остаётся без файлов). `--only-newer` удалению не мешает. Причина удаления: убранные страницы и картинки не должны оставаться доступными.
- Исключения (не трогаются): `.well-known/` (проверки Let's Encrypt), `cgi-bin/`, `stats/`, `awstats/`, `webstats/`, `logs/`, `tmp/`, `.user.ini`, `php.ini`, `error_log`, `php_errorlog`, `.ftpquota`. Если панель создаёт в webroot что-то ещё, посмотреть листинг на первом dry-run и дополнить список в workflow.
- `config.php` и `storage_dir` (`intekko-data`, логи заявок) лежат выше webroot, а `SFTP_PATH` указывает на webroot: mirror их не видит. Условие: `SFTP_PATH` — именно папка сайта (`public_html`), а не домашний каталог.
- У workflow есть параметр `dry_run`, по умолчанию включён: lftp только печатает, что зальёт и удалит. Случайный запуск ничего не меняет; для реального деплоя галочку снимают осознанно. **Первый запуск — всегда dry-run**, проверить в логе список удаляемых файлов.

### Перед первым деплоем на hoster.kz (условие, пока не реализовано)
Сейчас сборка и SFTP-пароль находятся в одном job. После включения админки право записи в репозиторий есть у всех редакторов, а `npm ci` и `npm run build` выполняют код из репозитория: правка `package.json` или скриптов сборки получила бы доступ к SFTP-паролю. Поэтому до реального деплоя workflow нужно разделить:
- job `build`: checkout, `npm ci`, `npm run build`, upload-artifact с `dist/`; секретов нет;
- job `deploy` (`needs: build`) в environment `production` с обязательным одобрением: без checkout и npm, только download-artifact и lftp; пароль через переменную окружения (`--env-password`, не `-u user,pass`);
- `SFTP_HOST`, `SFTP_USER`, `SFTP_PASSWORD`, `SFTP_PATH` хранить как секреты environment `production`, а не репозитория (иначе их увидит и build).

## Админка
- Адрес: `/admin/` (Sveltia CMS, статическая страница). Работает в браузере редактора и ходит напрямую в GitHub API; своего сервера и OAuth нет.
- Вход: коллаборатор репозитория `intekko/intekko.github.io` с ролью Write (не Maintain и не Admin) плюс собственный fine-grained personal access token. Причина: сохранение в CMS — это коммит в `main`, права определяет GitHub. Токен создаёт и хранит сам редактор, в репозиторий и на сервер он не попадает.
- Токен: только fine-grained; только репозиторий `intekko/intekko.github.io`; права Contents: Read and write (+ Metadata: Read); без Workflows, Actions, Secrets и прочих; срок не больше 90 дней. Токен хранится в браузере до выхода, поэтому после работы нажимать «Выйти».
- CMS раздаётся со своего домена (`/admin/cms/`) из npm-пакета `@sveltia/cms` точной версии, а не с CDN: сторонний `script-src` позволял бы выполнить любой npm-пакет (обход CSP). Обновление: поднять версию в `package.json`, затем заменить `unpkg.com/@sveltia/cms@<версия>/` в CSP в двух местах — `public/admin/.htaccess` и мета-тег страницы админки (оттуда CMS берёт данные локали, это не код).
- Загрузка файлов в админке отключена намеренно: репозиторий публичный, всё загруженное становится доступно всем (персональные данные, SVG со скриптами).
- Сохранение = коммит JSON в `main`. Превью на GitHub Pages пересобирается за 1–2 минуты. На hoster.kz изменения попадают только после ручного запуска «Deploy to hoster.kz (SFTP)»: автодеплоя на прод нет намеренно.
- `public/admin/.htaccess` (только Apache) задаёт для `/admin/` свой CSP вместо общего: скрипты только со своего домена; `cdn.jsdelivr.net` для шрифтов и иконок CMS; `api.github.com`, `*.githubusercontent.com`, `githubstatus.com` и локаль с unpkg (по точной версии) для запросов. Остальному сайту это закрыто. Там же `frame-ancestors 'none'`, `X-Robots-Tag: noindex`, запрет кэша для `index.html` и `config.yml` и `no-cache` (с ревалидацией) для `/admin/cms/`: путь без версии, при обновлении пакета браузер должен получить новый файл. В `robots.txt` путь закрыт. Если CMS начинает грузить новые домены, CSP правится здесь и в мета-теге, а не в общем файле.
- На GitHub Pages `.htaccess` не действует и удаляется из `dist` в `pages.yml`: там действует CSP из мета-тега страницы админки, кроме `frame-ancestors` (в мета-теге он не работает) и заголовков noindex/no-cache.

## Bitrix24
Пользовательские поля лида: `UF_CRM_COURSE`, `UF_CRM_SCHEDULE_DATE`, `UF_CRM_CITY`, `UF_CRM_PARTICIPANTS` (коды настраиваются в `config.php`). Адаптер — `public/api/lib/bitrix.php`.
