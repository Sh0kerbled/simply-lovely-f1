# PROGRESS

Новая запись сверху.

## 2026-12-03 — Повтор: точные траектории на карте

**Сделано**
- `CarTrack` (миграция 0004): координаты болида раз в секунду (`tracks.per_second`, линейно между отсчётами; точки (0, 0) — не на трассе — отбрасываются). Только гонка и спринт.
- Откуда: OpenF1 с телеметрией — из уже скачанных `location` (лишних запросов нет); OpenF1 без телеметрии — отдельно `location` по пилоту кусками по 30 мин (~80 запросов, ~3 мин на гонку); FastF1 — из `pos_data`, **только если грузить с телеметрией** (без неё FastF1 координат не отдаёт).
- `replay/` отдаёт `xy` на шкале гонки. Фронт: общий масштаб по всем траекториям (`real.fitter`), контур трассы — траектория болида за 2-й круг; без траектории — прежняя доля круга.
- Тесты: per_second, openf1.tracks, траектория из телеметрии OpenF1, xy в API; самопроверка `where`/контура; Chromium на тестовой базе.

**Не проверено**
- Реальные координаты: что у OpenF1 и FastF1 одни единицы и ориентация (контур берётся из тех же траекторий, так что карта сама с собой согласована всегда).
- Размер ответа `replay/` на настоящей гонке: оценка ~1–1,5 МБ JSON без сжатия. В проде включить gzip в nginx (M5).

## 2026-12-03 — «Повторы» на реальных гонках, лимит OpenF1

**Сделано**
- OpenF1: пауза между запросами 2 с (бесплатный лимит — 30 запросов/мин; раньше было 0,4 с и клиент упирался в 429).
- `Lap.started_at` (миграция 0003): начало круга из OpenF1 `date_start` и FastF1 `LapStartDate`. Старые загрузки без него — повтор складывает длительности кругов от нуля.
- `GET /api/f1/sessions/<id>/replay/` + `api.bounds()` (достраивает пропущенные начала/длительности). Тесты.
- `telemetry/replay.ts`: одна модель для API и демо (шкала — секунды гонки), `pages/Replay.tsx`: выбор сезона и гонки, шины и пит-стопы выбранного пилота, финиш с именем победителя. Демо Катара: исправлен сход (болиды ехали медленным темпом всю гонку). На «Результатах» гонки — ссылка «Повтор гонки».
- Проверено: pytest, tsc, Chromium (демо и тестовая база, desktop и mobile), самопроверка модели (демо финиширует в официальном порядке).

**Не проверено**
- Реальные данные: у первого круга начало у источников может быть с открытия пит-лейна — берём длительность круга, если она есть; у FastF1 время первого круга гонки бывает пустым.
- Нужно перезагрузить гонки, загруженные до миграции, чтобы появилось `started_at`.

## 2026-12-02 — M2, часть 1: публичный API и страницы с реальными данными

**Сделано**
- `apps/f1data/api.py`: `/api/f1/years|calendar|sessions/<id>|…/laps|…/telemetry` (только чтение, 404 для незагруженных сессий). 4 теста.
- Календарь: выбор сезона, полоса сезона по цветам победителей, «следующий этап» с отсчётом и расписанием из БД. Результаты: сезон → Гран-при → сессия, подиум и таблица (гонка, квалификация, практика). Телеметрия: сезон/Гран-при/сессия/пилот 1 и 2/круг каждого; `telemetry/real.ts` → `compose()`; без данных — демо-модель.
- Прогнано в Chromium на тестовой базе (Django + SQLite, синтетические круги): desktop и mobile, без ошибок в консоли. `tsc` на всём фронте — чисто (впервые: в песочнице теперь есть @types/react).

**Не проверено**
- Реальные ответы OpenF1/FastF1 (поля, имена пилотов в верхнем регистре приводятся к обычному виду в `api.pretty`).
- Очки: OpenF1 их не отдаёт → у таких сессий колонка очков скрыта. Зачёты и «Главная»/«Повторы» остались на `season2026.ts`.
- Названия Гран-при и стран приходят как в источнике (английские), не переводятся на RU/KZ.

## 2026-12-02 — OpenF1 как второй источник + переключатель в админке

**Сделано**
- `f1data/openf1.py`: календарь, результаты, круги (шины из `stints`, пит-стопы из `pit`), телеметрия кусками по 30 минут (car_data + location → блок на круг). Ограничитель частоты, повтор при 429/5xx, понятные ошибки сети. Тесты на подменном HTTP (`test_openf1.py`).
- `services.py` переделан на провайдеры `_FastF1` / `_OpenF1`: источники можно смешивать (результаты из одного, телеметрия из другого); `ingest_season(year, source=…)`, `ingest_session(..., results_source=…, telemetry_source=…)`; команды получили `--source`, `--results-source`, `--telemetry-source`. Без источника в команде — настройка из админки. Ошибка OpenF1 сохраняется простым текстом.
- Модели: `SourceSettings` (calendar / results / telemetry), `Session.results_source` / `telemetry_source`; миграция `0002_sources` (сгенерирована, применяется на Postgres 16).
- Админка → «Данные F1»: три переключателя «Авто / FastF1 / OpenF1», в таблице у загруженной сессии видно источник. API: `PUT /api/admin/data/sources/`.
- Прогнано здесь (впервые с настоящими Django и Postgres): 80+ тестов проходят, `migrate` на Postgres 16 и `makemigrations --check` чистые, скриншоты на мок-сервере.
- Найдено и исправлено попутно: `DataNotLoadedError` лежит в `fastf1.exceptions`; `starts_at` писался без часового пояса; часть файлов не доходила на диск (теперь после отправки сверяю md5).

**Не проверено:** реальные запросы к OpenF1 и FastF1 (сеть песочницы закрыта) — названия полей по документации; typecheck фронта (нет `@types/react`).

**Следующий шаг:** `ingest_session 2025 Monaco R --results-source openf1 --no-telemetry` на вашей машине → если полей не хватает, пришлите текст ошибки; потом M2 (API страниц).

## 2026-12-02 — M1: данные F1 (модели, загрузка из FastF1, раздел админки «Данные F1»)

**Сделано**
- `apps/f1data`: модели Event / Session (статус new→loading→loaded/error) / Driver / Result / Lap / LapTelemetry, миграция 0001 (вручную), `transform.py` — чистые функции FastF1 → строки БД, `services.py` — `ingest_season`, `ingest_session` (загрузчик подменяется в тестах), `find_session`, защита «одна загрузка за раз».
- Команды: `ingest_season <год>`, `ingest_session <год> <этап|название> <FP1|FP2|FP3|SQ|S|Q|R> [--no-telemetry]`. `fastf1` добавлен в `requirements.txt`, кэш — `backend/fastf1_cache/`.
- Админка → «Данные F1»: выбор сезона, «Загрузить календарь», таблица сессий со статусом/шагом/ошибкой, «Загрузить / Обновить / Повторить», галка «с телеметрией». API: `GET /api/admin/data/`, `POST /api/admin/data/season/`, `POST /api/admin/data/sessions/<id>/load/`. «Последняя загрузка» на Обзоре показывает реальную сессию.
- Тесты: `f1data/tests/test_transform.py` (5, прогнаны здесь на pandas — проходят), `test_ingest.py` и `backoffice/tests/test_data.py` на подменных данных.
- Проверено здесь: py_compile, сборка esbuild, скриншоты раздела на мок-сервере (пусто → календарь → прогресс → «Загружена»), без ошибок консоли.

**Не проверено (в песочнице нет Django и FastF1):** pytest по `test_ingest` / `test_data`, миграция 0001 (`makemigrations --check`), реальная загрузка из FastF1, typecheck. Имена колонок FastF1 взяты из документации, но на живых данных не прогонялись — первая реальная загрузка может потребовать правки `transform.py`.

**Прогнать у себя**
```
docker compose build backend && docker compose up -d
docker compose exec backend pytest
docker compose exec backend python manage.py makemigrations --check --dry-run
docker compose exec backend python manage.py ingest_season 2025
docker compose exec backend python manage.py ingest_session 2025 Monaco R --no-telemetry   # сначала без телеметрии
docker compose exec backend python manage.py ingest_session 2025 Monaco R
```
Либо то же через админку: Данные F1 → сезон 2025 → «Загрузить календарь» → «Загрузить» у Monaco / Race.

**Следующий шаг:** M2 — API (календарь, результаты, круги, телеметрия) и перевод страниц с `season2026.ts` на него.

## 2026-12-02 — Админка по макетам: вход с 2FA, Обзор, Аналитика, Заказы, Товары, Пользователи

**Сделано**
- Backend: `accounts` — вход в админку (`/api/auth/admin/login|otp|logout|me`), TOTP + резервные коды, блокировка 5/15 мин, «доверять устройству», сброс пароля, команда `setup_2fa`. Django admin → `/django-admin/` только после нашего входа.
- `analytics` — `PageView`, `/api/track/`, `report(days)`. `backoffice` — `/api/admin/` overview, analytics, orders (+ смена статуса с историей `OrderStatusChange`), products (CRUD, фото, мягкое удаление/восстановление), users (доступ к админке, только superuser, себе нельзя).
- `shop`: миграция 0002 (photo, deleted_at, OrderStatusChange); каталог и `place_order` не видят удалённые товары; в каталоге поле `photo`.
- Frontend: `/admin/login` и `/admin/*` по макетам (RU), маячок аналитики в `App.tsx` и при «В корзину». Vite проксирует `/media`, `/django-admin`, `/accounts`.
- Тесты: `accounts/tests/test_admin_login.py`, `analytics/tests/test_track.py`, `backoffice/tests/test_backoffice.py`, `conftest.py` (фикстуры staff).
- Проверено здесь: py_compile, TOTP по векторам RFC 6238, сборка esbuild, скриншоты всех разделов на мок-сервере (desktop 1440 + mobile 390), без ошибок консоли.

**Не проверено (нет Django в песочнице):** pytest, миграции на Postgres, typecheck с настоящими типами React. Прогнать: `docker compose up --build`, `docker compose exec backend pytest`, `docker compose exec frontend npm run typecheck`.

**Следующий шаг:** прогнать проверки → завести сотрудника (`createsuperuser` + `setup_2fa`) → M1 (f1data + ingest), затем раздел «Данные F1».

## 2026-12-02 — Фронт переведён на unslop-версию + страница «Повторы»

**Сделано**
- Все страницы приведены к макетам `*U.dc.html`: заголовки 600 обычным регистром, подписи без капса/разрядки, три цвета текста, радиусы 8/12/16 (`--r-ctl/--r-card/--r-block`), красный только на логотипе/текущем пункте/следующем этапе/drag, фиолетовый `--best` на рекордах (лидер зачёта, P1, «Победитель», фамилия чемпиона, время победителя).
- Убрано: свечение за курсором, контурная «12» и номера на подиуме, гигантская надпись в подвале, цветные пятна за товарами, подписи-заглушки. Корзина в навбаре — тихий счётчик.
- Герой: заголовок выезжает построчно из маски (вместо побуквенного), линии скорости белые, параллакс ±8px, слайдер не встаёт на паузу от курсора; на слайде «Чемпион» — трасса.
- Новая страница `/replays` (`pages/Replay.tsx` + модель `telemetry/replay.ts`); трасса вынесена в `trackPoints()` (общая с телеметрией).
- Проверено: esbuild + Chromium, все страницы без ошибок консоли (desktop 1440, mobile 390); модель повтора — на 57-м круге порядок = протокол, сходы на 12/25/34.

**Следующий шаг:** как раньше — прогнать pytest/typecheck в Docker, затем M1.

## 2026-12-01 — Docker Compose для разработки

**Сделано**
- `docker-compose.yml`: postgres (healthcheck) + backend (`backend/Dockerfile`, runserver, на старте migrate + seed_shop) + frontend (`node:22-alpine`, `npm install && vite`). Код примонтирован, node_modules — в отдельном томе.
- `vite.config.ts`: адрес прокси из `API_PROXY_TARGET`, опрос файлов при `VITE_POLLING` (на Windows без него Vite не видит правок).
- README: Docker — основной способ запуска.

**Проверить:** `docker compose up --build` на Windows — в облаке Docker нет, compose не запускался.

**Следующий шаг:** прогнать pytest/typecheck в контейнерах, затем M1.

## 2026-11-30 — M0 + фронт по макетам + магазин (бэкенд заказа)

**Сделано**
- Backend: Django 5.2 + DRF, settings base/dev/prod/test (django-environ), docker-compose с Postgres 16, ruff + pytest в `pyproject.toml`.
- `apps/shop`: модели Product / Order / OrderItem, миграция 0001 (написана вручную — см. «Проверить»), `services.place_order` (atomic, select_for_update, цена из БД, idempotency_key), API каталога и заказа, админка (статусы заказа меняются в списке), `seed_shop` из `apps/shop/data/catalog.json`, 13 тестов.
- `apps/accounts`: только `GET /api/auth/session/` (CSRF-cookie). Вход/регистрация — M4.
- Frontend: Vite + React 19 + TS. Общий layout (навбар, RU/KZ/EN, бургер-меню, футер), страницы Главная, Календарь, Результаты, Телеметрия, Магазин по макетам desktop + mobile. Корзина-drawer глобальная, заказ идёт в реальный API.
- Проверено в Chromium (сборка esbuild + мок-API): все страницы без ошибок в консоли, desktop 1440 и mobile 390, двойной клик «Оформить заказ» шлёт один POST.

**Проверить на своей машине (в облаке не было Django и npm-пакетов)**
- `pip install -r requirements-dev.txt && pytest` — тесты ни разу не запускались.
- `python manage.py makemigrations --check --dry-run` — убедиться, что ручная миграция совпадает с моделями.
- `npm install && npm run typecheck` — TypeScript не проверялся (не было @types/react).

**Следующий шаг:** M1 — `apps/f1data` (модели сезона/сессий/пилотов, `Driver.photo`), ingest-команды на FastF1, затем M2 — перевести Календарь/Результаты/Телеметрию с `season2026.ts` на API.
