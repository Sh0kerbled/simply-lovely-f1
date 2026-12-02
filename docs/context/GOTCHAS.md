# GOTCHAS

## 2026-12-02 — `position: fixed` внутри анимированного блока «уезжает»
- Шторка админки рисовалась не у края экрана, а относительно раздела: у предка (`.in`) анимация `transform`, а любой transform делает элемент контейнером для fixed-потомков.
- **Решение:** шторки и диалоги — через `createPortal(…, document.body)` (`admin/ui.tsx`).

## 2026-12-02 — Короткие классы админки конфликтовали с анимациями сайта
- В `global.css` уже были `.tr`, `.st`, `.sk`, `.seg`, `.side`, `.card`, `.ib` с анимациями/размерами (строки таблицы «бежали» как трасса). Классы админки — с префиксом или другим именем (`arow`, `sdot`, `aib`, `acard`…). Перед новым коротким классом — `grep` по `global.css`.

## 2026-12-02 — «Origin checking failed - http://localhost:5173 does not match any trusted origins»
- **Где:** POST через Vite-прокси (вход в /admin/, заказ), особенно в docker compose.
- **Почему:** короткая запись прокси в Vite (`'/api': 'http://backend:8000'`) молча включает `changeOrigin: true` → Django видит `Host: backend:8000`, а браузер шлёт `Origin: http://localhost:5173` → CSRF-проверка Origin не проходит.
- **Решение:** в `vite.config.ts` прокси объектом с `changeOrigin: false` — Host браузера доходит до Django как есть. `CSRF_TRUSTED_ORIGINS` для dev не нужен.
- **В проде** не повторится: nginx отдаёт фронт и `/api` с одного домена (`proxy_set_header Host $host`).

## 2026-11-30 — keyframes с `transform` затирают inline `transform`
- Анимация с `fill-mode: both` и `transform` в keyframes перекрывает позицию, заданную inline `transform: translate(...)` (карточки телеметрии слипались в угол). Анимировать свойства `scale` / `translate`, а не `transform`.

## 2026-12-02 — FastF1: `Session.load()` и кэш
- `get_session(...)` ничего не качает — данные идут только после `.load()`. Телеметрия круга — `lap.get_telemetry()` (сливает car + position, считает `Distance`); `add_distance` на всей сессии копит ошибку — считать по кругу.
- `Cache.enable_cache(dir)` требует, чтобы папка уже существовала (`services._fastf1` делает `mkdir`). Первая загрузка гонки — минуты, повторная — из кэша.
- Тестовые события (RoundNumber 0) пропускаем. Данные сессии появляются через 30–120 минут после финиша.
- Если загрузка упала по памяти — Docker Desktop: Settings → Resources → Memory ≥ 4 ГБ, либо грузить с `--no-telemetry`.
