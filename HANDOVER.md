# Передача проекта INTEKKO (intekko.kz)

Дата передачи: 01.11.2026
Передаёт: Азамат Корганбеков

## 1. Что это
Новый сайт учебного центра INTEKKO (обучение по охране труда и промышленной безопасности, HSE). Статический сайт на **Astro 5** и PHP-обработчик заявок (`lead.php`: письмо на sales@intekko.kz или лид в Bitrix24). Каталог, график и разделы сайта менеджер правит в админке `/admin/`.
Полное ТЗ — [`PRD.md`](PRD.md). Боевой хостинг — **hoster.kz** (решение принято).

## 2. Состав пакета
| Путь | Что |
|---|---|
| `intekko-site/` | исходный код сайта (этот репозиторий) |
| `intekko-site/PRD.md` | техзадание (в корне архива лежит такая же копия) |
| `intekko-site/docs/deploy.md` | деплой: GitHub Pages и hoster.kz, настройка Bitrix24 |
| `intekko-site/docs/manager-guide.md` | инструкция для менеджера заказчика |
| `intekko-site/docs/editor-guide.md` | как скачать, редактировать и опубликовать сайт без навыков программирования |
| `assets/logo/` | исходники логотипа |
| `Презентации/` | материалы заказчика: общая презентация, программы курсов, список курсов Rev.006 |

## 3. Запуск
Нужен Node.js 22.
```bash
cd intekko-site
npm ci
npm run dev        # http://localhost:4321
npm run build      # проверка данных + сборка в dist/
```

## 4. Где что лежит
- `src/data/courses.json` — каталог: 136 курсов, 6 направлений. Сгенерирован из Приложения А PRD скриптом `scripts/build-courses.py`.
- `src/data/site.json` — контакты, цифры, аккредитации, `metrikaId`, `leadEmailEndpoint`.
- `src/data/schedule.json` — график; правится в админке `/admin/`, прошедшие даты отфильтровываются при сборке.
- `src/pages/` — все страницы. `src/components/` — компоненты.
- `public/api/lead.php` — приём заявок: Bitrix24, запасной SMTP, honeypot, rate-limit, Yandex SmartCaptcha.
- `config/config.example.php` — шаблон серверного конфига.

## 5. Деплой
- **Превью:** https://intekko.github.io/ — workflow `.github/workflows/pages.yml` запускается при push в `main`, ежедневно в 06:17 (Астана) и вручную.
- **Боевой:** workflow `.github/workflows/deploy-hoster.yml` (FTPS, запуск вручную, по умолчанию dry-run). Пошаговый план — в `docs/deploy.md`.

## 6. Секреты и доступы (значения в пакет НЕ входят)
Получите у заказчика или заведите заново:

**GitHub репозиторий → Settings → Environments → `production`** (не секреты репозитория; см. `docs/deploy.md`)
- `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD`, `FTP_PATH` — доступ к hoster.kz по FTP (SFTP на хостинге нет)

**`config.php` на сервере (вне webroot, по шаблону `config/config.example.php`)**
- `lead_channel`, `lead_email` — куда идут заявки (по умолчанию письмом на sales@intekko.kz)
- `bitrix_webhook`, `bitrix_assigned_by_id`, `bitrix_uf` (коды полей `UF_CRM_COURSE`, `UF_CRM_SCHEDULE_DATE`, `UF_CRM_CITY`, `UF_CRM_PARTICIPANTS`), `bitrix_dry_run`
- `smtp_host`, `smtp_port`, `smtp_secure`, `smtp_user`, `smtp_pass`, `smtp_from`, `fallback_email`
- `smartcaptcha_server_key`, `allowed_origins`, `storage_dir`

Для работы с GitHub используйте **собственный** токен или SSH-ключ. Токен прежнего владельца не передаётся.

## 7. Статус
**Готово:** этапы 1–3 и 6–8 по PRD, клиентская часть этапов 4–5. Превью опубликовано.

**Ждёт доступов или решений заказчика (PRD §14):**
- [ ] Вебхук Bitrix24 и коды пользовательских полей лида
- [ ] Доступы к hoster.kz (FTP, SMTP), выпуск SSL, перенос DNS (MX-записи не трогать)
- [ ] Счётчик Яндекс Метрики → `metrikaId` в `site.json`
- [ ] Текст политики обработки ПДн (`src/pages/privacy.astro`)
- [ ] Подтверждение контактов и адреса, права на логотипы клиентов

**Важно перед запуском:** сейчас заявки с превью уходят через FormSubmit.co, зарубежный сервис, через который проходят персональные данные. На боевом хостинге нужно очистить `leadEmailEndpoint` в `site.json`, тогда заявки пойдут через `lead.php`. Также при первом запуске проверьте `bitrix_dry_run => true`, а потом переключите в `false`.

## 8. Контакты
- Заявки с сайта: sales@intekko.kz (превью — через FormSubmit, прод — `lead_email` в `config.php`)
- По вопросам передачи: Азамат Корганбеков
