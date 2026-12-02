# PROGRESS

Новая запись сверху.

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
