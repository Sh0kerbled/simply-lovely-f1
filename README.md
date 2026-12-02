# Simply Lovely F1

Учебный fullstack-проект: данные и телеметрия Формулы-1 + демо-магазин мерча с реальными ценами (без оплаты — «Купить» создаёт заказ).
Не связан с Formula 1 и командами.

- **backend/** — Django 5.2 + DRF, PostgreSQL 16
- **frontend/** — React 19 + TypeScript + Vite
- **docs/context/** — память проекта (прогресс, решения, каталог)

## Запуск через Docker (основной способ)

Нужен только Docker Desktop.

```powershell
docker compose up --build            # первый раз ~2–3 мин: образы + npm install
```

- сайт — http://localhost:5173, админка — http://localhost:5173/admin (вход — `/admin/login`)
- запасная Django-админка — http://localhost:5173/django-admin/ (пускает только после входа через `/admin/login`)
- при старте сами выполняются `migrate` и `seed_shop`
- правки в `backend/` и `frontend/src/` подхватываются без перезапуска

```powershell
docker compose exec backend python manage.py createsuperuser          # сотрудник для /admin
docker compose exec backend python manage.py setup_2fa you@mail.kz    # 2FA: секрет для Google Authenticator + 10 резервных кодов
docker compose exec backend python manage.py ingest_season 2025 [--source openf1]   # календарь сезона (нужен интернет)
docker compose exec backend python manage.py ingest_session 2025 Monaco R   # результаты, круги, телеметрия (минуты; --no-telemetry — быстро)
docker compose exec backend pytest
docker compose exec backend ruff check .
docker compose exec frontend npm run typecheck
docker compose exec backend python manage.py makemigrations   # после изменения моделей

docker compose build backend         # после изменения requirements*.txt
docker compose down                  # остановить (данные БД сохранятся)
docker compose down -v               # остановить и стереть БД и node_modules
```

## Запуск без Docker (Windows, PowerShell)

Нужны: Python 3.12+, Node 20+ и Postgres — проще всего поднять только его: `docker compose up -d postgres`.

```powershell
# 1. База
docker compose up -d postgres

# 2. Backend
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_shop          # 25 товаров, по 25 шт.
python manage.py createsuperuser    # для /admin (2FA: python manage.py setup_2fa you@mail.kz)
python manage.py runserver          # http://127.0.0.1:8000

# 3. Frontend (второй терминал)
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

Vite проксирует `/api`, `/media`, `/django-admin` и `/accounts` на Django, поэтому открываем всё через `http://localhost:5173`.

**Вход в админку.** В dev 2FA не обязательна: без `setup_2fa` вход только по паролю. В проде (`ADMIN_REQUIRE_2FA=True`) без 2FA не пустит. Код из приложения меняется каждые 30 с; резервный код работает один раз. «Забыли пароль?» в dev печатает письмо в лог backend (`docker compose logs backend`).

## Проверки

```powershell
cd backend; pytest; ruff check .; ruff format --check .
cd frontend; npm run typecheck; npm run build
```

Тесты по умолчанию идут на SQLite в памяти. На Postgres: `$env:DATABASE_URL="postgres://slf1:slf1@localhost:5432/slf1"; pytest`.

## API (сейчас)

| Метод | URL | Что делает |
|---|---|---|
| GET | `/api/auth/session/` | ставит cookie `csrftoken`, говорит, вошёл ли пользователь |
| GET | `/api/shop/products/` | каталог + курс ₸ |
| POST | `/api/shop/orders/` | `{idempotency_key, items:[{sku,size,quantity}]}` → 201 заказ; тот же ключ → 200 тот же заказ; нет остатка → 409 |
| POST | `/api/track/` | маячок аналитики `{path, lang, event?, ref?}` → 204 |
| POST | `/api/auth/admin/login/`, `/otp/`, `/logout/` | вход в админку: пароль → код 2FA; 429 при блокировке |
| GET/PATCH/POST/DELETE | `/api/admin/…` | overview, analytics, orders, products, users — только для вошедших сотрудников |

## Страницы

`/` главная · `/calendar` · `/results` (Катар 2026) · `/telemetry` · `/shop` · `/replays` (повтор Катара, демо-позиции) · `/admin` · `/login` — заглушка до M4.
Данные F1 на страницах пока статические (`frontend/src/data/season2026.ts`) — в M2 их заменит API на FastF1.
