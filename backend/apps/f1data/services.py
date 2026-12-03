"""Загрузка данных F1 в БД из двух источников: FastF1 и OpenF1 (какой — решает SourceSettings, меняется в админке).

Оба источника приводятся к одному виду — строкам-словарям (см. `Loaded`), дальше сохранение общее.
FastF1 тяжёлый (память, минуты работы), поэтому импортируется только внутри `_FastF1`, а из админки загрузка
запускается отдельным процессом (см. backoffice.data). Источник можно взять разный для календаря, результатов и телеметрии.
Загрузчик подменяется в тестах (`loader=`), чтобы не ходить в сеть.
"""

import logging
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import UTC, datetime, time

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import openf1
from .errors import IngestError
from .models import CarTrack, Driver, Event, Lap, LapTelemetry, Result, Session, SourceSettings, busy

CHUNK = 200  # кругов телеметрии за одну запись в БД
Step = Callable[[str], None]


@dataclass
class Loaded:
    """Результат загрузки в общем для обоих источников виде (поля — как в transform.result_rows / lap_rows / telemetry_block)."""

    results: list[dict]
    laps: list[dict]
    telemetry: Iterable[tuple[str, int, dict]]  # (код пилота, номер круга, блок)
    tracks: Callable[[], list] = list  # вызывается ПОСЛЕ телеметрии: [(код пилота, start, x[], y[])]


Loader = Callable[[Session, bool, Step], Loaded]


def _fastf1():
    import fastf1  # noqa: PLC0415 — тяжёлый импорт только здесь

    settings.FASTF1_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    fastf1.Cache.enable_cache(str(settings.FASTF1_CACHE_DIR))
    return fastf1


def ingest_season(year: int, *, source: str | None = None, rows: list[dict] | None = None) -> int:
    """Календарь сезона: этапы и их сессии (статус сессий не трогаем). Возвращает число этапов."""
    if rows is None:
        source = source or SourceSettings.get().resolve("calendar", year)
        if source == "openf1":
            rows = openf1.calendar_rows(openf1.Client(), year)
        else:
            from . import transform  # noqa: PLC0415

            rows = transform.schedule_rows(_fastf1().get_event_schedule(year, include_testing=False))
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


class _Tail(logging.Handler):
    """FastF1 не бросает ошибку, если часть данных не скачалась, — только пишет в лог. Собираем эти записи, чтобы показать причину."""

    def __init__(self):
        super().__init__(logging.DEBUG)
        self.lines: list[str] = []

    def emit(self, record):
        if record.levelno >= logging.WARNING or record.exc_info:
            err = f" ({record.exc_info[1]!r})" if record.exc_info else ""
            self.lines.append(record.getMessage() + err)


class _FastF1:
    """Одна загрузка FastF1 на сессию: результаты, круги и телеметрия берутся из одного объекта."""

    def __init__(self, session: Session, telemetry: bool, step: Step):
        self.session, self.want_telemetry, self.step, self._ses = session, telemetry, step, None

    def _load(self):
        if self._ses is None:
            from fastf1.exceptions import DataNotLoadedError  # noqa: PLC0415

            ff1 = _fastf1()
            self.step("FastF1: скачиваю данные (первый раз долго)")
            tail, log = _Tail(), logging.getLogger("fastf1")
            log.addHandler(tail)
            try:
                ses = ff1.get_session(self.session.event.year, self.session.event.round, self.session.name)
                ses.load(laps=True, telemetry=self.want_telemetry, weather=False, messages=True)
                ses.results, ses.laps  # noqa: B018 — если часть данных не скачалась, тут DataNotLoadedError
                self._ses = ses
            except DataNotLoadedError as e:
                why = "; ".join(dict.fromkeys(tail.lines))[-350:] or str(e).splitlines()[0]
                raise IngestError(f"FastF1 не отдал данные: {why}") from e
            finally:
                log.removeHandler(tail)
        return self._ses

    def core(self) -> tuple[list[dict], list[dict]]:
        from . import transform  # noqa: PLC0415

        ses = self._load()
        return transform.result_rows(ses.results), transform.lap_rows(ses.laps)

    def telemetry(self) -> Iterable[tuple[str, int, dict]]:
        ses = self._load()  # грузим сразу, а не при первом круге: ошибка должна прийти до сохранения результатов

        def blocks():
            from . import transform  # noqa: PLC0415

            for _, lap in ses.laps.iterlaps():
                if transform.clean(lap["LapTime"]) is None:
                    continue
                try:
                    block = transform.telemetry_block(lap.get_telemetry())
                except Exception:  # noqa: BLE001 — у отдельных кругов телеметрии может не быть
                    continue
                if block:
                    yield lap["Driver"], int(lap["LapNumber"]), block

        return blocks()


    def tracks(self) -> list:
        """Траектории из pos_data. FastF1 отдаёт координаты только вместе с телеметрией — без неё пусто."""
        if not self.want_telemetry:
            return []
        from . import transform  # noqa: PLC0415
        from .tracks import per_second  # noqa: PLC0415
        ses, out = self._load(), []
        abbr = {str(r["DriverNumber"]): r["Abbreviation"] for _, r in ses.results.iterrows()}
        for num, pos in ses.pos_data.items():
            if str(num) not in abbr:
                continue
            pos = pos[(pos["X"] != 0) | (pos["Y"] != 0)]
            t = per_second([(transform.utc(d), x, y) for d, x, y in zip(pos["Date"], pos["X"], pos["Y"], strict=True)])
            if t:
                out.append((abbr[str(num)], *t))
        return out


class _OpenF1:
    def __init__(self, session: Session, step: Step):
        self.session, self.step, self.client, self._data = session, step, openf1.Client(), None
        self._tracks: list | None = None  # заполняется по ходу телеметрии

    def _prepare(self):
        if self._data is None:
            ev = self.session.event
            near = self.session.starts_at or datetime.combine(ev.date, time(12), UTC)
            self.step("OpenF1: ищу сессию")
            key = openf1.find_session(self.client, ev.year, self.session.kind, near)["session_key"]
            self.step("OpenF1: результаты и круги")
            self._data = (key, *openf1.core(self.client, key))
        return self._data

    def core(self) -> tuple[list[dict], list[dict]]:
        _, results, laps, _, _ = self._prepare()
        return results, laps

    def telemetry(self) -> Iterable[tuple[str, int, dict]]:
        key, _, _, windows, _ = self._prepare()
        self._tracks = []
        return openf1.telemetry(self.client, key, windows, self.step, self._tracks)

    def tracks(self) -> list:
        if self._tracks is not None:
            return self._tracks
        key, _, _, windows, _ = self._prepare()
        return openf1.tracks(self.client, key, windows, self.step)


def make_loader(results_source: str, telemetry_source: str) -> Loader:
    def load(session: Session, telemetry: bool, step: Step) -> Loaded:
        made: dict[str, _FastF1 | _OpenF1] = {}

        def source(name: str):
            if name not in made:
                made[name] = _FastF1(session, telemetry and telemetry_source == "fastf1", step) if name == "fastf1" else _OpenF1(session, step)
            return made[name]

        results, laps = source(results_source).core()
        tel = source(telemetry_source)
        race = session.kind in (Session.Kind.R, Session.Kind.S)  # траектории нужны только повтору гонки
        return Loaded(results, laps, tel.telemetry() if telemetry else iter(()), tel.tracks if race else list)

    return load


def ingest_session(
    session: Session, *, telemetry: bool = True, results_source: str | None = None, telemetry_source: str | None = None, loader: Loader | None = None
) -> None:
    """Загрузить одну сессию. Ошибка записывается в Session.error и пробрасывается дальше."""
    claim(session)
    step = lambda text: _set(session, step=text)  # noqa: E731
    try:
        cfg, year = SourceSettings.get(), session.event.year
        rs, ts = results_source or cfg.resolve("results", year), telemetry_source or cfg.resolve("telemetry", year)
        data = (loader or make_loader(rs, ts))(session, telemetry, step)
        step("Сохраняю результаты и круги")
        laps = _save_core(session, data)
        n = _save_telemetry(data.telemetry, laps, step) if telemetry else 0
        _save_tracks(session, data.tracks())
        _set(session, status=Session.Status.LOADED, step="", loaded_at=timezone.now(), has_telemetry=n > 0, results_source=rs, telemetry_source=ts if n else "")
    except MemoryError:
        _fail(session, "Не хватило памяти. Загрузите без телеметрии (--no-telemetry) или дайте Docker больше RAM.")
        raise
    except IngestError as e:
        _fail(session, str(e)[:500])  # текст уже написан для человека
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
        session.tracks.all().delete()
        drivers: dict[str, Driver] = {}
        results = []
        for r in data.results:
            r = dict(r)  # noqa: PLW2901 — ниже вынимаем поля, исходные строки не трогаем
            d = r.pop("driver")
            drivers[d["abbr"]], _ = Driver.objects.update_or_create(abbr=d["abbr"], defaults={k: v for k, v in d.items() if k != "abbr"})
            results.append(Result(session=session, driver=drivers[d["abbr"]], **r))
        Result.objects.bulk_create(results)

        laps = []
        for r in data.laps:
            r = dict(r)  # noqa: PLW2901
            abbr = r.pop("abbr")
            if abbr not in drivers:
                drivers[abbr], _ = Driver.objects.get_or_create(abbr=abbr, defaults={"full_name": abbr})
            laps.append(Lap(session=session, driver=drivers[abbr], **r))
        Lap.objects.bulk_create(laps, batch_size=2000)
        return {(abbr, n): pk for pk, abbr, n in Lap.objects.filter(session=session).values_list("pk", "driver__abbr", "number")}


def _save_telemetry(items: Iterable[tuple[str, int, dict]], lap_ids: dict[tuple[str, int], int], step: Step) -> int:
    done, chunk = 0, []

    def flush():
        LapTelemetry.objects.bulk_create(chunk)
        chunk.clear()

    for abbr, number, block in items:
        pk = lap_ids.get((abbr, number))
        if pk is None:
            continue
        chunk.append(LapTelemetry(lap_id=pk, data=block))
        done += 1
        if len(chunk) >= CHUNK:
            flush()
            step(f"Телеметрия: сохранено {done} из {len(lap_ids)} кругов")
    flush()
    return done


def _save_tracks(session: Session, items: list) -> None:
    drivers = {d.abbr: d for d in Driver.objects.filter(abbr__in=[i[0] for i in items])}
    CarTrack.objects.bulk_create(
        [CarTrack(session=session, driver=drivers[a], start=start, data={"x": xs, "y": ys}) for a, start, xs, ys in items if a in drivers]
    )
