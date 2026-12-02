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

- сайт — http://localhost:5173, админка — http://localhost:5173/admin/
- при старте сами выполняются `migrate` и `seed_shop`
- правки в `backend/` и `frontend/src/` подхватываются без перезапуска

```powershell
docker compose exec backend python manage.py createsuperuser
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
python manage.py createsuperuser    # для /admin
python manage.py runserver          # http://127.0.0.1:8000

# 3. Frontend (второй терминал)
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

Vite проксирует `/api` и `/admin` на Django, поэтому открываем всё через `http://localhost:5173`.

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

## Страницы

`/` главная · `/calendar` · `/results` (Катар 2026) · `/telemetry` · `/shop` · `/replays` и `/login` — заглушки до M2/M4.
Данные F1 на страницах пока статические (`frontend/src/data/season2026.ts`) — в M2 их заменит API на FastF1.
