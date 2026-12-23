# Проверка и публикация

## Тесты (перед каждой публикацией кода)
```
pip install playwright && python -m playwright install chromium   # или CHROME=/usr/bin/google-chrome
python3 tests/run_all.py --quick                                  # структура, поля, код без браузера (секунды)
python3 tests/run_all.py                                          # все; --only слово — часть; код выхода 1 = есть упавшие
```
Те же тесты запускаются на GitHub при каждом push (`.github/workflows/tests.yml`, вкладка Actions). После правки модулей — `python3 tools/codemap.py`. Подробности — `tests/README.md`. Смотреть скриншоты: ширины 320–1440px и тёмная тема. Новая функция → новый тест по образцу.
Строка `ERRORS: ['An unknown error occurred when fetching the script.']` — service worker в тестах, не ошибка.

## Публикация
- Основной сайт https://zoojournal.pl/ публикуется через Cloudflare Workers из ветки `main`. GitHub Pages остаётся для совместимости со старыми ссылками.
- Сборку Cloudflare (Workers & Pages → zoojournal → Deployments) запускает каждый push в `main`. Если https://zoojournal.pl/sw.js показывает старый `CACHE`, а GitHub Pages — новый: проверь Settings → Builds — надпись «This project is disconnected from your Git account» значит, что связь с GitHub потеряна (частая причина: у приложения GitHub «Cloudflare Workers and Pages» нет доступа к bird-department-log — github.com/settings/installations → Repository access → добавить репозиторий → Save; затем в Cloudflare Disconnect → Connect, команды сборки: build `mkdir -p dist && cp -r v2 index.html sw.js manifest.webmanifest manifest-phone.webmanifest icon.svg icon-maskable.svg dist/`, deploy `npx wrangler deploy --name zoojournal --assets ./dist --compatibility-date 2026-12-08`), после этого нужен новый push.
- `git -c push.negotiate=true push origin <ветка>:main`. Если 403 — GitHub API / MCP (`push_files`, или `create_or_update_file` с полным содержимым и актуальным `sha`).
- Связанные файлы (CSS + JS, `index.html` + новый модуль + `sw.js`) — **одним коммитом**, иначе на сайте полуготовое состояние.
- Проверить: `git fetch -q origin main && git diff --stat origin/main` (пусто = совпадает).
- MCP может превращать экранирования невидимых символов (`﻿`) в сами символы — функционально то же; после публикации синхронизируй локальную копию.
- После публикации: `select app.ai_dev('pl', 'ru', 'en')` — кратко, для пользователей, на трёх языках.
- Телефон может до 10 минут показывать старый код (кэш GitHub Pages); service worker сверяется с сервером (`cache: 'no-cache'`). Меняя список файлов — поднимай `CACHE` в `sw.js`.

## Сеть песочницы
Wikipedia/Commons из shell недоступны — для имён файлов Commons и данных используй веб-поиск.
