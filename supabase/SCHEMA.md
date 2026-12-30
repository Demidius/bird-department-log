# Схема базы (снимок 2026-11-22)

Справка для доработок (пояснения к таблицам). Точный и полный текст схемы — `schema.sql`. Для заполнения данными не нужна — см. `docs/data.md`.
Если меняешь схему: миграция в `supabase/migrations/ГГГГММДД_имя.sql` (и применить через MCP `apply_migration`), затем обнови этот файл.
Тело любой функции: `select pg_get_functiondef('app.имя'::regproc);`

## Таблицы `public` (RLS везде включён)
```
profiles   (id → auth.users, login unique lower без пробелов, display_name, role admin|staff|viewer, active, show_in_lists boolean not null default true (выбор исполнителей и адресатов напоминаний), created_at)
species    (id, name_ru, name_pl, name_en, latin, note, info jsonb object, created_by, created_at, updated_at)
           info.group: bird (default), mammal, reptile, amphibian, fish, invertebrate
           хоть одно из названий/латыни непустое; latin уникальна без учёта регистра (если непустая)
collection (id, name unique lower(btrim), species_id → species, sex ''|m|f, ring, chip, born date, arrived date, origin,
           encl text = ИМЯ места, encl_at, status active|out, note, names jsonb [{l,v}], locked jsonb [], grp jsonb {m,f,u,j[,unk:true,about]}|null,
           parents jsonb [id карточек], shared_history_ids uuid[] (общие записи до отделения), age_class chick|young|adult|old|num, age_n (месяцы при num), age_at date — примерный возраст
           на дату оценки (прибытие), created_by, created_at, updated_at)
enclosures (id, name unique lower(btrim) по всей базе, kind building|aviary|enclosure|cage|incubator|brooder|room|quarantine|pond|other,
           area, size, capacity 1..10000, active, note, parent_id → enclosures (без циклов, глубина ≤ 50), names [{l,v}], locked [], …)
records    (id, type expo|obs|tstart|tdose|tend|lay|incub|hatch|fledge|birth|injury|proc|watch|wend|score|mate|diet|env|enr|leave|arrive|dept,
           species_id, bird text = ИМЯ из collection (или имя места при f.place; пусто можно только у dept),
           event_at, f jsonb (expo: {from,to} = имена мест; nt:1 = без времени; v2 пишет новые виды как obs + f.k), note, created_by, …)
comments   (id, record_id → records on delete cascade, parent_id → comments (ответ), body 1–2000, created_by, created_at) — RLS как у records: читают все, пишут can_write, удаляет автор или admin
drugs      (id, name unique lower(btrim), substance, form 0–7 (OPT.dform), conc, routes jsonb [индексы OPT.routes], maker,
           dose, use, contra, storage, note, locked [], created_by, created_at, updated_at) — каталог лекарств; связь с записями по имени (records.f.drug)
photos     (id, owner_type record|bird|species|encl|drug, owner_id, path '<uid>/<uuid>.jpg', width, height, pos jsonb {x,y,z} — кадр, created_by, created_at)
           менять можно только pos (grant update (pos), политика photos_update_pos: can_write)
account_passwords (user_id → profiles on delete cascade, password, updated_at) — копия пароля, заданного через admin-users (просьба владельца);
           читает только admin (RLS app.is_admin()), пишет только Edge Function; старые пароли неизвестны
app_settings (key PK a-z0-9_, value jsonb ≤ 4000 байт, updated_by, updated_at — ставит триггер app.settings_stamp) — настройки сайта для всех; ключ look = цвета {sp, pl, dr, recIcon, recNum, expIcon} (expIcon задаёт цвет часов и числа ожидаемых событий): имя готового цвета или #rrggbb; и пределы списков выбора {ddMax 3–20 (по умолчанию 10), ddLen 10–60 (25)} — больше кнопок или длиннее пункт → выпадающий список; читают все с доступом (can_read), пишет только admin
change_log (id bigint, at, actor → profiles, kind user|ai|dev, entity, entity_id, action insert|update|delete|note, label, fields[], extra, summary ≤1000, ver)
notify_subs (id, user_id → profiles cascade, kind task|an|pl|sp|rec|once, target uuid, opts jsonb, created_by → profiles set null default auth.uid(), created_at) — подписки на уведомления; видят и удаляют получатель (user_id) и автор (created_by); staff/admin могут создавать строки для других активных аккаунтов (20261215_notify_others.sql)
push_devices (id = id устройства, user_id, label, endpoint, keys, lang, enabled, last_seen) — устройства для пушей; только свои строки
notify_events (очередь изменений от триггеров app.notify_queue на records/comments/collection/enclosures/species), notify_sent (уже отправленные напоминания) — только для Edge Function notify; pg_cron 'notify-tick' раз в минуту → app.notify_tick()
```
Связи по **имени** (не по id): `collection.encl` → `enclosures.name`, `records.bird` → `collection.name`, `records.f.from/to` и `records.f.place` → `enclosures.name` (переименование места обновляет их триггером).
Переименование поддерживают триггеры `*_sync`. Поэтому имена мест и животных уникальны по всей базе.
Realtime (`supabase_realtime`): species, collection, enclosures, records, photos, profiles, change_log, comments, drugs, app_settings — приложение слушает их и перечитывает изменённое.
Старые таблицы `birds`, `bird_events`, `department_members` в текущем журнале не используются. Для резервной копии действует `backup_one_legacy_photo` на `storage.objects`. Только чтение одной версии одного объекта `bird-photos` по UUID и версии для исходного пользователя `backup` с активным доступом к `ptaszarnia`. Членство в старом отделе не выдаётся.

## Триггеры (схема `app`)
| таблица | триггер | что делает |
|---|---|---|
| species, collection, enclosures, records, photos, profiles, drugs | `*_log` → `log_change` | пишет `change_log`; без `auth.uid()` → `kind='ai'` |
| change_log | `change_log_ver` (before insert) | у `dev` растёт `ver` = версия приложения |
| species | `species_locks` | поля из `info.locked` (`'*'` = всё) не меняются, если пишет не админ; не-админ не может менять сами замки |
| collection, enclosures, drugs | `*_locks` → `row_locks` | то же по колонке `locked` |
| collection | `collection_sync` | переименование/смена вида → обновляет `records.bird/species_id` |
| enclosures | `enclosures_sync` | переименование → `collection.encl`, `records.f.from/to`, `records.f.place` (+ `bird`) |
| enclosures | `enclosures_no_cycle` | запрет циклов вложенности |
| все с фото | `*_drop_photos` | удаляет фото владельца |
| все | `*_touch` | `updated_at` |

## Права
- Чтение: `app.can_read()`; запись: `app.can_write()` (staff, admin); удаление — админ (записи и фото — ещё и автор).
- Вставка требует `created_by = auth.uid()`.
- Storage bucket `journal-photos`: путь `<uid>/<uuid>(_t).jpg`.
- `public.claim_first_admin()` — единственный способ стать админом. `public.journal_has_admin()`.
- Аккаунты — Edge Function `admin-users` (копия кода: `supabase/functions/admin-users/index.ts`; разворачивать через MCP `deploy_edge_function`).

## Функции для агентов (только владелец БД, с сайта недоступны)
`app.ai_species`, `app.ai_enclosures`, `app.ai_collection`, `app.ai_ls`, `app.ai_dev` — см. `docs/data.md`, код в `supabase/migrations/20261122_ai_tools.sql`.

## Отделы

Доступы хранит `profiles.departments` (ptaszarnia, cites). Администратор назначает их через admin-users. Пользователь может скрыть выданные отделы через `department_preferences.muted`. При одном доступе фильтр игнорируется. RLS проверяет активные отделы и при чтении, и при записи. Виды общие. Карточки животных, вольеры, лекарства, события и журнал изменений содержат поле `department`; комментарии и фото наследуют область родителя. Новые корневые объекты при нескольких включённых отделах требуют явного выбора. Существующие имена животных и вольеров остаются уникальными, поскольку события ссылаются на них по имени.

## Тестовый отдел (20261222_test_department.sql)
`profiles.test_mode` (меняет только Edge Function admin-users) → `app.in_test()`; тогда `app.active_departments()` = {test}. Значение `test` допустимо в `department` у collection, enclosures, records, drugs, photos, card_tags; в `profiles.departments`, `department_preferences`, `report_subs`, `change_log` его нет. В тестовом режиме закрыты account_passwords, report_subs, feedback_*, birds, bird_events; только чтение — species (и их фото), app_settings, notify_pause, department_preferences; видны только профили в том же режиме. `my_notes.test` и `notify_subs.test` — режим, в котором строка создана. Имена животных и вольеров уникальны отдельно среди тестовых и среди настоящих. `app.log_change` тестовые строки и смену режима не пишет. Функции `app.ai_*` тестовый отдел не видят. Проверка: `tests/test_department.sql` (всё откатывается).

## Обратная связь по приложению
Общая для отделов лента feedback_tasks (id, created_by, created_at, kind idea|bug|question, body 1..4000, status new|working|done|rejected) и feedback_comments (id, task_id cascade, created_by, created_at, body 1..2000). Активные аккаунты читают, staff/admin создают, только admin меняет status, автор с правом записи или администратор удаляет задачу. Только администратор меняет archived и видит архив с комментариями. Новые комментарии доступны после восстановления. Автор и время задаются сервером.
notify_pause (user_id → profiles cascade pk default auth.uid(), until timestamptz, created_at) — «Urlop od powiadomień»: пока until в будущем, Edge Function notify ничего не шлёт этому аккаунту; каждый видит и меняет только свою строку (20261216_notify_pause.sql)

В feedback_tasks и feedback_comments добавлены pictures (до трёх JPEG, base64 без префикса, по 960000 символов) и вычисляемый picture_count. Лента запрашивает только счётчики. Картинки читаются при раскрытии.

feedback_comments.edited_at (20261217_feedback_comment_edit.sql): автор с правом записи меняет только body (триггер feedback_comment_edited ставит edited_at при смене текста) и удаляет свой комментарий; администратор удаляет любой. Фото, обращение и автор не меняются.
feedback_watches: user_id по умолчанию auth.uid(), task_id с каскадным удалением, NULL только для администратора (весь раздел). Только свои подписки. app.queue_feedback_alert собирает для feedback_alerts по одному событию на получателя без автора действия и аккаунтов в отпуске. Доступ к очереди имеет только сервер. notify проверяет роль для общей подписки, активность и паузу, ссылка ?n=feedback:<uuid>.

card_tags (id, department, name 1–40 unique в отделе без регистра, color 0–7, sort, created_by, created_at) — теги карточек отдела (20261218_card_tags.sql): читают все с доступом к отделу, staff / admin создают, меняют name / color / sort и удаляют; удаление снимает тег со всех карточек (триггер card_tag_gone, security definer). collection.tags uuid[] — теги карточки. Realtime: card_tags.
my_notes (id, created_by, department, type='obs', species_id, bird, event_at, f, note, shared_with uuid[] ≤ 100, created_at, updated_at) — личные заметки (20261221_my_notes.sql, 20261222_my_notes_shared.sql): читают автор и участники shared_with; insert / update / delete — только автор (admin тоже не видит чужие); RPC my_note_remind(p_id, p_done) — автор или участник: p_done → f.done, иначе f.rem = завтра (Варшава); без change_log, без очереди уведомлений, без комментариев и фото; Edge Functions её не читают. f.k — вид заметки, f.priv = 1, f.rem / f.done — напоминание. Realtime: my_notes (RLS — каждый слышит только свои).
collection.zims, collection.kw (text, ≤60) — номера ZIMS и KW; collection.state (text, ≤500) — состояние животного, state_at — когда записано, state_rec — «Ocena», из которой взято (null — вручную). 20261219_animal_ids.sql: перенос из прежних мест импорта CITES (ring «Nr ZIMS: …», конец name «- Nr kw: …», строки note «Nr ZIMS / Nr kw / Stan / uwagi / Data w spisie»; адреса и прочее происхождение из «Stan / uwagi» → origin, chip → chip, клички → note «Imię: …»), резервная копия в app.collection_ids_backup. Названия карточек не меняются (уникальны, записи ссылаются по имени).

## Исследования (20261225_research.sql)
studies (id, department, kind 'feeding', name, note, unit ml|g — в чём порции, status active|done, ended) → study_foods (name, dry_g г на water_ml мл воды, note, sort), study_animals (animal_id → collection set null, animal_name, day1 дата первого дня, day1_no его номер), study_entries (participant_id, food_id, at, given в единицах studies.unit, weight_g; хотя бы одно из двух). Отдел дочерних строк ставит триггер app.study_scope из исследования. Читают все с доступом к отделу; исследование, корм и участников меняют staff / admin; записи — автор или admin; исследование удаляет автор или admin (каскадом всё). Корм и участника с записями удалить нельзя. В change_log — только studies. Realtime — все четыре.
study_plans — расписание кормления (participant_id null = все, day_from, day_to null = до конца, times text[], food_id, amount — одна порция на все / amounts numeric[] — своя на каждое время, remind uuid[], lead); меняют staff / admin; service_role читает таблицы исследований для пушей. study_entries.note — комментарий (может быть и без корма и веса; '' — только фото), фото: photos.owner_type 'study_entry'. study_entries.weight_conf — достоверность взвешивания (3 высокая, 2 средняя, 1 низкая, null = высокая). study_entries.slot — на какое плановое время ответила запись.
