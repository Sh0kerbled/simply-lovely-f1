"""«Данные F1» в админке: список сессий и запуск загрузки.

Загрузка идёт отдельным процессом (`manage.py ingest_*`): FastF1 тяжёлый, ему нельзя жить в воркере, который отвечает на запросы.
"""

import subprocess
import sys

from django.conf import settings

from apps.f1data.models import Event, Session, SourceSettings

LABEL = dict(Session.Kind.choices)
STALE = "Загрузка прервалась (перезапуск или не хватило памяти). Попробуйте ещё раз, лучше без телеметрии."


def listing(year: int | None) -> dict:
    years = list(Event.objects.order_by("-year").values_list("year", flat=True).distinct())
    year = year if year in years else (years[0] if years else None)
    events = Event.objects.filter(year=year).prefetch_related("sessions") if year else []
    return {
        "sources": sources(),
        "years": years,
        "year": year,
        "events": [
            {"round": e.round, "name": e.name, "date": e.date.isoformat(), "sessions": [session_row(s) for s in sorted(e.sessions.all(), key=lambda s: (s.starts_at is None, s.starts_at))]}
            for e in events
        ],
    }


def sources() -> dict:
    cfg = SourceSettings.get()
    return {f: getattr(cfg, f) for f in SourceSettings.FIELDS}


def session_row(s: Session) -> dict:
    stale = s.is_stale()
    return {
        "id": s.pk, "kind": s.kind, "label": LABEL[s.kind], "starts_at": s.starts_at,
        "status": Session.Status.ERROR if stale else s.status, "step": s.step, "error": STALE if stale else s.error,
        "has_telemetry": s.has_telemetry, "loaded_at": s.loaded_at, "results_source": s.results_source, "telemetry_source": s.telemetry_source,
    }


def run_command(*args: str, wait: int | None = None) -> subprocess.CompletedProcess | None:
    """manage.py в отдельном процессе. wait — секунд ждать результат; None — запустить и не ждать."""
    cmd = [sys.executable, str(settings.BASE_DIR / "manage.py"), *args]
    if wait is None:
        subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        return None
    return subprocess.run(cmd, capture_output=True, text=True, timeout=wait)
