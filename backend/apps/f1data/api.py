"""Публичный API данных F1 (только чтение): годы → календарь → результаты сессии → круги → телеметрия круга."""

from statistics import median

from django.db.models import Exists, F, OuterRef
from django.http import Http404
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Event, Lap, LapTelemetry, Result, Session


def pretty(name: str) -> str:
    """OpenF1 отдаёт «Max VERSTAPPEN» — приводим фамилию к обычному виду."""
    return " ".join(w.capitalize() if len(w) > 1 and w.isupper() else w for w in name.split())


def driver_dict(r: Result) -> dict:
    d = r.driver
    return {"abbr": d.abbr, "number": d.number, "name": pretty(d.full_name), "team": r.team_name, "color": r.team_color}


def session_dict(s: Session) -> dict:
    return {"id": s.id, "kind": s.kind, "label": s.label, "starts_at": s.starts_at, "telemetry": s.has_telemetry}


def loaded(pk: int) -> Session:
    s = Session.objects.select_related("event").filter(pk=pk, status=Session.Status.LOADED).first()
    if not s:
        raise Http404
    return s


class YearsView(APIView):
    def get(self, request):
        def years(**filters):
            return list(Event.objects.filter(**filters).order_by("-year").values_list("year", flat=True).distinct())

        loaded = {"sessions__status": Session.Status.LOADED}
        # years — есть календарь; loaded — есть загруженные сессии; telemetry — есть сессии с телеметрией
        return Response({"years": years(), "loaded": years(**loaded), "telemetry": years(**loaded, sessions__has_telemetry=True)})


class CalendarView(APIView):
    def get(self, request):
        try:
            year = int(request.query_params["year"])
        except (KeyError, ValueError):
            year = Event.objects.order_by("-year").values_list("year", flat=True).first()
        events = Event.objects.filter(year=year).prefetch_related("sessions")
        wins = {
            r.session.event_id: r
            for r in Result.objects.filter(session__event__year=year, session__kind="R", session__status="loaded", position=1).select_related("driver", "session")
        }
        out = []
        for e in events:
            sessions = e.sessions.all()  # порядок задаёт Meta.ordering
            w = wins.get(e.id)
            out.append({
                "round": e.round, "name": e.name, "country": e.country, "location": e.location, "format": e.format, "date": e.date,
                "sessions": [session_dict(s) | {"loaded": s.status == Session.Status.LOADED} for s in sessions],
                "winner": driver_dict(w) if w else None,
            })
        return Response({"year": year, "events": out})


class SessionView(APIView):
    def get(self, request, pk):
        s = loaded(pk)
        results = s.results.select_related("driver").order_by(F("position").asc(nulls_last=True))
        e = s.event
        return Response({
            **session_dict(s),
            "event": {"year": e.year, "round": e.round, "name": e.name, "country": e.country, "location": e.location, "date": e.date},
            "results": [
                driver_dict(r) | {
                    "position": r.position, "grid": r.grid, "status": r.status, "points": float(r.points), "laps": r.laps,
                    "time_ms": r.time_ms, "q": [r.q1_ms, r.q2_ms, r.q3_ms],
                }
                for r in results
            ],
        })


class LapsView(APIView):
    def get(self, request, pk):
        s = loaded(pk)
        abbr = request.query_params.get("driver", "")
        qs = s.laps.filter(driver__abbr=abbr).annotate(has_t=Exists(LapTelemetry.objects.filter(lap=OuterRef("pk"))))
        return Response({"laps": [
            {"n": x.number, "t": x.time_ms, "s": [x.s1_ms, x.s2_ms, x.s3_ms], "compound": x.compound, "stint": x.stint, "tyre_life": x.tyre_life,
             "pit_in": x.pit_in, "pit_out": x.pit_out, "best": x.personal_best, "ok": x.accurate and not x.deleted, "telemetry": x.has_t}
            for x in qs
        ]})


class TelemetryView(APIView):
    """Телеметрия круга. Без `lap` — самый быстрый круг пилота, у которого есть телеметрия."""

    def get(self, request, pk):
        s = loaded(pk)
        qs = LapTelemetry.objects.select_related("lap").filter(lap__session=s, lap__driver__abbr=request.query_params.get("driver", ""))
        try:
            qs = qs.filter(lap__number=int(request.query_params["lap"]))
        except KeyError:
            qs = qs.filter(lap__accurate=True, lap__deleted=False, lap__time_ms__isnull=False).order_by("lap__time_ms")
        except ValueError:
            raise Http404 from None
        t = qs.first()
        if not t:
            raise Http404
        lap: Lap = t.lap
        return Response({"lap": {"n": lap.number, "t": lap.time_ms, "s": [lap.s1_ms, lap.s2_ms, lap.s3_ms]}, "data": t.data})


def bounds(laps: list[tuple[int, float | None, float | None]]) -> list[float]:
    """Границы кругов одного пилота на общей шкале, сек: b[k] — начало круга k+1, b[-1] — конец последнего.

    laps — (номер, начало круга в сек или None, длительность в сек или None). Источники часто теряют
    начало первого круга или время отдельных кругов: недостающее достраиваем от соседей, в крайнем случае — по медиане.
    """
    if not laps:
        return []
    n = max(x[0] for x in laps)
    start = {k: s for k, s, _ in laps}
    dur = {k: d for k, _, d in laps}
    b: list[float | None] = [start.get(k) for k in range(1, n + 1)] + [None]
    if all(x is None for x in b) and any(dur.values()):
        b[0] = 0.0  # начал кругов нет совсем (старые данные) — старт в ноль, дальше складываем длительности
    if dur.get(1) and b[1] is not None:
        b[0] = b[1] - dur[1]  # первый круг: начало у источников бывает с момента открытия пит-лейна, длительность надёжнее
    for k in range(n):  # вперёд: конец круга = начало + длительность
        if b[k + 1] is None and b[k] is not None and dur.get(k + 1):
            b[k + 1] = b[k] + dur[k + 1]
    for k in range(n - 1, -1, -1):  # назад: начало = конец − длительность
        if b[k] is None and b[k + 1] is not None and dur.get(k + 1):
            b[k] = b[k + 1] - dur[k + 1]
    known = [i for i, x in enumerate(b) if x is not None]
    if not known:
        return []
    ds = [d for d in dur.values() if d]
    typical = median(ds) if ds else 90.0
    for i in range(len(b)):  # остальные дыры: между известными — линейно, по краям — шагом типичного круга
        if b[i] is None:
            lo = max((j for j in known if j < i), default=None)
            hi = min((j for j in known if j > i), default=None)
            if lo is not None and hi is not None:
                b[i] = b[lo] + (b[hi] - b[lo]) * (i - lo) / (hi - lo)
            elif lo is not None:
                b[i] = b[lo] + typical * (i - lo)
            else:
                b[i] = b[hi] - typical * (hi - i)
    out: list[float] = []
    for x in b:  # на всякий случай строго по возрастанию
        out.append(max(x, out[-1] + 0.001) if out else x)
    return out


def outline(s: Session) -> dict | None:
    """Контур трассы — круг с координатами из этой сессии, иначе из любой сессии этапа. ~500 точек хватает для карты."""
    for qs in (LapTelemetry.objects.filter(lap__session=s), LapTelemetry.objects.filter(lap__session__event=s.event)):
        for t in qs.filter(lap__accurate=True, lap__time_ms__isnull=False).order_by("lap__time_ms")[:5]:
            d = t.data
            if d.get("x") and d.get("y") and len(d["x"]) >= 10:
                step = max(1, len(d["x"]) // 500)
                return {k: d[k][::step] for k in ("x", "y", "t")}
    return None


class ReplayView(APIView):
    """Всё для повтора гонки: границы кругов каждого пилота на общей шкале, пит-стопы, шины, итог, контур трассы."""

    def get(self, request, pk):
        s = loaded(pk)
        results = list(s.results.select_related("driver").order_by(F("position").asc(nulls_last=True)))
        by_driver: dict[int, list] = {}
        for lap in s.laps.order_by("number").only("driver_id", "number", "started_at", "time_ms", "pit_in", "compound"):
            by_driver.setdefault(lap.driver_id, []).append(lap)
        starts = [lap.started_at.timestamp() for laps in by_driver.values() for lap in laps if lap.started_at]
        zero = min(starts) if starts else 0.0
        raw = {
            d: bounds([(x.number, x.started_at.timestamp() - zero if x.started_at else None, x.time_ms / 1000 if x.time_ms else None) for x in laps])
            for d, laps in by_driver.items()
        }
        t0 = min((b[0] for b in raw.values() if b), default=0.0)  # старт гонки = самое раннее начало первого круга
        tracks = {t.driver_id: t for t in s.tracks.all()} if starts else {}  # без времени начала кругов не совместить
        cars = []
        for r in results:
            laps = by_driver.get(r.driver_id, [])
            cars.append(driver_dict(r) | {
                "position": r.position, "status": r.status,
                "out": r.status != "" and not any(w in r.status.lower() for w in ("finish", "lap")),
                "b": [round(x - t0, 3) for x in raw.get(r.driver_id, [])],
                "pits": [x.number for x in laps if x.pit_in],
                "tyres": "".join((x.compound[:1] or "?") for x in laps),
                # траектория: s — секунда гонки первой точки, дальше по точке в секунду
                "xy": {"s": round(tr.start.timestamp() - zero - t0, 3), **tr.data} if (tr := tracks.get(r.driver_id)) else None,
            })
        return Response({**session_dict(s), "event": {"year": s.event.year, "round": s.event.round, "name": s.event.name, "location": s.event.location,
                                                         "country": s.event.country, "date": s.event.date},
                         "laps": max((len(c["b"]) - 1 for c in cars), default=0), "cars": cars, "outline": outline(s)})
