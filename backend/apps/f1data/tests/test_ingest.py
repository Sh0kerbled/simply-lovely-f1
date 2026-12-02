import pandas as pd
import pytest

from apps.f1data import services, transform
from apps.f1data.models import Driver, Event, Lap, LapTelemetry, Result, Session
from apps.f1data.services import IngestError, Loaded

pytestmark = pytest.mark.django_db
TD = pd.Timedelta


def schedule():
    def ev(rnd, name, country):
        return {"RoundNumber": rnd, "Country": country, "Location": country, "EventName": name, "OfficialEventName": name.upper(),
                "EventDate": pd.Timestamp("2025-05-25"), "EventFormat": "conventional",
                "Session1": "Practice 1", "Session1DateUtc": pd.Timestamp("2025-05-23 11:30"),
                "Session2": "Qualifying", "Session2DateUtc": pd.Timestamp("2025-05-24 14:00"),
                "Session3": "Race", "Session3DateUtc": pd.Timestamp("2025-05-25 13:00")}
    return pd.DataFrame([ev(6, "Monaco Grand Prix", "Monaco"), ev(7, "Spanish Grand Prix", "Spain")])


def fake_loader(telemetry_rows=True):
    def load(session, telemetry, step):
        step("fake")
        results = pd.DataFrame([
            {"Abbreviation": "NOR", "DriverNumber": "4", "FullName": "Lando Norris", "TeamName": "McLaren", "TeamColor": "F47600", "Position": 1.0, "GridPosition": 1.0,
             "Status": "Finished", "Points": 25.0, "Laps": 2.0, "Time": TD(minutes=3)},
            {"Abbreviation": "PIA", "DriverNumber": "81", "FullName": "Oscar Piastri", "TeamName": "McLaren", "TeamColor": "F47600", "Position": 2.0, "GridPosition": 2.0,
             "Status": "Finished", "Points": 18.0, "Laps": 2.0, "Time": TD(seconds=1.5)},
        ])
        laps = pd.DataFrame([
            {"Driver": d, "LapNumber": float(n), "LapTime": TD(seconds=90 + n), "Compound": "SOFT", "TyreLife": float(n), "Stint": 1.0, "Position": 1.0,
             "IsPersonalBest": False, "Deleted": False, "IsAccurate": True}
            for d in ("NOR", "PIA") for n in (1, 2)
        ])
        tel = pd.DataFrame({"Time": [TD(seconds=i * 0.25) for i in range(12)], "Distance": [i * 20.0 for i in range(12)], "Speed": [250.0] * 12,
                            "Throttle": [100.0] * 12, "Brake": [False] * 12, "nGear": [8.0] * 12, "RPM": [11000.0] * 12, "DRS": [0] * 12})
        block = transform.telemetry_block(tel)
        rows = [(d, n, block) for d in ("NOR", "PIA") for n in (1, 2)] if telemetry and telemetry_rows else []
        return Loaded(transform.result_rows(results), transform.lap_rows(laps), iter(rows))
    return load


def race():
    services.ingest_season(2025, rows=transform.schedule_rows(schedule()))
    return services.find_session(2025, "monaco", "r")


def test_season_is_idempotent_and_keeps_status():
    assert services.ingest_season(2025, rows=transform.schedule_rows(schedule())) == 2
    Session.objects.filter(kind="R", event__round=6).update(status="loaded")
    services.ingest_season(2025, rows=transform.schedule_rows(schedule()))
    assert Event.objects.count() == 2 and Session.objects.count() == 6
    assert Session.objects.get(kind="R", event__round=6).status == "loaded"


def test_find_session_errors():
    services.ingest_season(2025, rows=transform.schedule_rows(schedule()))
    assert services.find_session(2025, "6", "Q").kind == "Q"
    for args, text in [((2025, "grand prix", "R"), "несколько"), ((2025, "Belgium", "R"), "не найден"), ((2025, "monaco", "XX"), "Неизвестная"), ((2025, "monaco", "S"), "нет сессии")]:
        with pytest.raises(IngestError, match=text):
            services.find_session(*args)


def test_ingest_session_saves_everything():
    s = race()
    services.ingest_session(s, loader=fake_loader())
    s.refresh_from_db()
    assert s.status == "loaded" and s.has_telemetry and s.loaded_at and s.error == ""
    assert Driver.objects.count() == 2 and Result.objects.filter(session=s).count() == 2
    assert Lap.objects.filter(session=s).count() == 4 and LapTelemetry.objects.count() == 4
    assert Result.objects.get(session=s, driver__abbr="NOR").time_ms == 180000


def test_reload_replaces_old_data():
    s = race()
    services.ingest_session(s, loader=fake_loader())
    services.ingest_session(s, loader=fake_loader())
    assert Lap.objects.filter(session=s).count() == 4 and LapTelemetry.objects.count() == 4 and Driver.objects.count() == 2


def test_without_telemetry():
    s = race()
    services.ingest_session(s, telemetry=False, loader=fake_loader())
    s.refresh_from_db()
    assert s.status == "loaded" and not s.has_telemetry and LapTelemetry.objects.count() == 0


def test_error_is_recorded_and_memory_hint():
    s = race()

    def boom(*a):
        raise ValueError("нет данных")

    with pytest.raises(ValueError):
        services.ingest_session(s, loader=boom)
    s.refresh_from_db()
    assert s.status == "error" and "нет данных" in s.error

    def oom(*a):
        raise MemoryError

    with pytest.raises(MemoryError):
        services.ingest_session(s, loader=oom)
    s.refresh_from_db()
    assert "памяти" in s.error


def test_only_one_loading_at_a_time_and_stale_is_ignored():
    s = race()
    other = services.find_session(2025, "monaco", "Q")
    services.claim(other)
    with pytest.raises(IngestError, match="Уже идёт"):
        services.ingest_session(s, loader=fake_loader())
    Session.objects.filter(pk=other.pk).update(started_at=pd.Timestamp("2025-01-01", tz="UTC"))  # процесс умер давно
    services.ingest_session(s, loader=fake_loader())
    s.refresh_from_db()
    assert s.status == "loaded"
