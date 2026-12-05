// Копирует собранную Sveltia CMS из node_modules в public/admin/cms/, чтобы админка грузила скрипт
// со своего домена (без unpkg). Главный файл ищет чанки в chunks/ рядом с собой (по document.currentScript.src).
// Карты исходников (*.map, ~24 МБ) не копируются. Результат в git не попадает (.gitignore).
import { cpSync, rmSync, existsSync } from 'node:fs';
const src = new URL('../node_modules/@sveltia/cms/dist/', import.meta.url);
const dst = new URL('../public/admin/cms/', import.meta.url);
if (!existsSync(new URL('sveltia-cms.js', src))) { console.error('copy-cms: нет node_modules/@sveltia/cms — выполните npm ci'); process.exit(1); }
rmSync(dst, { recursive: true, force: true });
cpSync(new URL('sveltia-cms.js', src), new URL('sveltia-cms.js', dst));
cpSync(new URL('chunks/', src), new URL('chunks/', dst), { recursive: true, filter: (p) => !p.endsWith('.map') });
console.log('copy-cms: Sveltia CMS скопирована в public/admin/cms/');
