# DATA_MODEL — данные F1 (`apps/f1data`)

```
Event (год, этап) ──< Session (FP1|FP2|FP3|SQ|S|Q|R, status, step, error, has_telemetry)
                         ├──< Result (пилот, команда, позиция, сетка, очки, время, Q1–Q3)
                         └──< Lap (пилот, номер, время, started_at — начало круга UTC, секторы, шина, pit, deleted)
                                  └── LapTelemetry (JSON-блок: d, t, v, th, br, g, rpm, drs, x, y)
                └──< CarTrack (пилот, start, data {x[], y[]} — координаты раз в секунду; только гонка и спринт)
Driver (abbr, номер, имя, страна, photo)  — общий для всех сезонов
SourceSettings (одна строка): calendar / results / telemetry = auto | fastf1 | openf1
```

- Ограничения уникальности: (year, round), (event, kind), (session, driver), (session, driver, number).
- Время хранится в миллисекундах (`*_ms`, целое). Цвет команды — hex без `#`, берётся из результата сессии (меняется по годам).
- Перезагрузка сессии удаляет её Result/Lap (телеметрия — каскадом) и пишет заново одной транзакцией. Driver не удаляется (на него ссылаются результаты других сессий).
- `Session.results_source` / `telemetry_source` — откуда загружено («Авто» раскрывается в конкретный источник при загрузке); у старых загрузок пусто.
- Статусы: `new` → `loading` → `loaded` | `error`. `loading` старше 3 ч считается мёртвым процессом (`Session.is_stale`).
- Телеметрия: время `t` — мс от начала круга, `d` — метры от старта круга, остальное — как в FastF1 (`v` км/ч, `th`/`br` газ/тормоз, `g` передача, `x`/`y` координаты на трассе).
- Источник и порядок разбора колонок — `transform.py` (чистые функции, тесты без БД).
- Оба источника дают одинаковые строки (`transform.py` для FastF1, `openf1.py` для OpenF1). Отличия OpenF1: очков нет (0), `position` круга пустая, `deleted` всегда false.
