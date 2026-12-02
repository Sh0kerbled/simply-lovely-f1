"""Публичный API данных F1 (только чтение): годы → календарь → результаты сессии → круги → телеметрия круга."""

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
