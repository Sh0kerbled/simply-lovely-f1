"""Загрузка данных F1 в БД.

FastF1 тяжёлый (память, минуты работы), поэтому: импортируется только в `_load_fastf1`, вызывается
только из management-команд, а из админки запускается отдельным процессом (см. backoffice.data).
Загрузчик подменяется в тестах (`loader=`), чтобы не ходить в сеть.
"""

from collections.abc import Callable, Iterable
from dataclasses import dataclass

import pandas as pd
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import transform
from .models import Driver, Event, Lap, LapTelemetry, Result, Session

CHUNK = 200  # кругов телеметрии за одну запись в БД


class IngestError(Exception):
    """Понятная человеку причина, по которой загрузка не началась или не удалась."""


@dataclass
class Loaded:
    results: pd.DataFrame
    laps: pd.DataFrame
    telemetry: Iterable[tuple[str, int, pd.DataFrame | None]]  # (код пилота, номер круга, телеметрия)


Loader = Callable[[Session, bool, Callable[[str], None]], Loaded]


def _fastf1():
    import fastf1  # noqa: PLC0415 — тяжёлый импорт только здесь

    settings.FASTF1_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    fastf1.Cache.enable_cache(str(settings.FASTF1_CACHE_DIR))
    return fastf1


def ingest_season(year: int, schedule: pd.DataFrame | None = None) -> int:
    """Календарь сезона: этапы и их сессии (статус сессий не трогаем). Возвращает число этапов."""
    if schedule is None:
        schedule = _fastf1().get_event_schedule(year, include_testing=False)
    rows = transform.schedule_rows(schedule)
    with transaction.atomic():
        for r in rows:
            event, _ = Event.objects.update_or_create(
                year=year, round=r["round"],
                defaults={k: r[k] for k in ("name", "official_name", "country", "location", "format", "date")},
            )
            for s in r["sessions"]:
                Session.objects.update_or_create(event=event, kind=s["kind"], defaults={"name": s["name"], "starts_at": s["starts_at"]})
    return len(rows)


def find_session(year: int, event: str, kind: str) -> Session:
    """`event` — номер этапа или кусок названия/страны/города («Monaco», «Qatar»)."""
    kind = kind.upper()
    if kind not in Session.Kind.values:
        raise IngestError(f"Неизвестная сессия «{kind}». Доступны: {', '.join(Session.Kind.values)}")
    events = Event.objects.filter(year=year)
    if event.isdigit():
        found = list(events.filter(round=int(event)))
    else:
        found = list(events.filter(Q(name__icontains=event) | Q(country__icontains=event) | Q(location__icontains=event)))
    if not found:
        raise IngestError(f"Этап «{event}» в сезоне {year} не найден. Сначала: manage.py ingest_season {year}")
    if len(found) > 1:
        raise IngestError("Подходит несколько этапов, уточните: " + ", ".join(f"{e.round} {e.name}" for e in found))
    try:
        return found[0].sessions.select_related("event").get(kind=kind)
    except Session.DoesNotExist:
        raise IngestError(f"У этапа «{found[0].name}» нет сессии {kind}") from None


def _set(session: Session, **fields) -> None:
    Session.objects.filter(pk=session.pk).update(**fields)  # вне общей транзакции — чтобы прогресс был виден из админки


def busy(exclude: int | None = None) -> Session | None:
    """Сессия, которая прямо сейчас грузится (зависшие — «Загружается» слишком долго — не считаются)."""
    qs = Session.objects.filter(status=Session.Status.LOADING).select_related("event")
    return next((o for o in qs.exclude(pk=exclude) if not o.is_stale()), None)


def claim(session: Session) -> None:
    """Занять загрузку: одновременно грузится только одна сессия (FastF1 ест много памяти)."""
    with transaction.atomic():
        s = Session.objects.select_for_update().get(pk=session.pk)
        other = busy(exclude=s.pk)
        if other:
            raise IngestError(f"Уже идёт загрузка: {other}. Дождитесь окончания.")
        if s.status == Session.Status.LOADING and not s.is_stale():
            raise IngestError("Эта сессия уже загружается.")
        # shortcut: два разных процесса могут занять разные сессии одновременно (блокируется только своя строка); админ один — хватает
        Session.objects.filter(pk=s.pk).update(status=Session.Status.LOADING, step="Запуск", error="", started_at=timezone.now())


def _load_fastf1(session: Session, telemetry: bool, step: Callable[[str], None]) -> Loaded:
    ff1 = _fastf1()
    step("Скачиваю данные FastF1 (первый раз долго)")
    ses = ff1.get_session(session.event.year, session.event.round, session.name)
    ses.load(laps=True, telemetry=telemetry, weather=False, messages=True)

    def tel():
        for _, lap in ses.laps.iterlaps():
            if pd.isna(lap["LapTime"]):
                continue
            try:
                yield lap["Driver"], int(lap["LapNumber"]), lap.get_telemetry()
            except Exception:  # noqa: BLE001 — у отдельных кругов телеметрии может не быть
                continue

    return Loaded(ses.results, ses.laps, tel() if telemetry else iter(()))


def ingest_session(session: Session, *, telemetry: bool = True, loader: Loader | None = None) -> None:
    """Загрузить одну сессию. Ошибка записывается в Session.error и пробрасывается дальше."""
    claim(session)
    step = lambda text: _set(session, step=text)  # noqa: E731
    try:
        data = (loader or _load_fastf1)(session, telemetry, step)
        step("Сохраняю результаты и круги")
        laps = _save_core(session, data)
        n = _save_telemetry(session, data.telemetry, laps, step) if telemetry else 0
        _set(session, status=Session.Status.LOADED, step="", loaded_at=timezone.now(), has_telemetry=n > 0)
    except MemoryError:
        _fail(session, "Не хватило памяти. Загрузите без телеметрии (--no-telemetry) или дайте Docker больше RAM.")
        raise
    except Exception as e:  # noqa: BLE001
        _fail(session, f"{type(e).__name__}: {e}"[:500])
        raise


def _fail(session: Session, message: str) -> None:
    _set(session, status=Session.Status.ERROR, step="", error=message)


def _save_core(session: Session, data: Loaded) -> dict[tuple[str, int], int]:
    """Результаты и круги одной транзакцией; прежние данные сессии заменяются. Возвращает {(код, круг): id}."""
    with transaction.atomic():
        session.results.all().delete()
        session.laps.all().delete()  # телеметрия уходит каскадом
        drivers: dict[str, Driver] = {}
        results = []
        for r in transform.result_rows(data.results):
            d = r.pop("driver")
            drivers[d["abbr"]], _ = Driver.objects.update_or_create(abbr=d["abbr"], defaults={k: v for k, v in d.items() if k != "abbr"})
            results.append(Result(session=session, driver=drivers[d["abbr"]], **r))
        Result.objects.bulk_create(results)

        laps = []
        for r in transform.lap_rows(data.laps):
            abbr = r.pop("abbr")
            if abbr not in drivers:
                drivers[abbr], _ = Driver.objects.get_or_create(abbr=abbr, defaults={"full_name": abbr})
            laps.append(Lap(session=session, driver=drivers[abbr], **r))
        Lap.objects.bulk_create(laps, batch_size=2000)
        return {(abbr, n): pk for pk, abbr, n in Lap.objects.filter(session=session).values_list("pk", "driver__abbr", "number")}


def _save_telemetry(session: Session, items, lap_ids: dict[tuple[str, int], int], step: Callable[[str], None]) -> int:
    done, chunk = 0, []

    def flush():
        LapTelemetry.objects.bulk_create(chunk)
        chunk.clear()

    for abbr, number, tel in items:
        pk, block = lap_ids.get((abbr, number)), transform.telemetry_block(tel)
        if pk is None or block is None:
            continue
        chunk.append(LapTelemetry(lap_id=pk, data=block))
        done += 1
        if len(chunk) >= CHUNK:
            flush()
            step(f"Телеметрия: {done} из {len(lap_ids)} кругов")
    flush()
    return done
