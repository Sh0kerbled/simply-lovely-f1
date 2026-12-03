"""Выбор источника (FastF1 / OpenF1) и загрузка через OpenF1 целиком — на подменённой сети."""

from datetime import UTC, datetime, timedelta

import pytest

from apps.f1data import openf1, services
from apps.f1data.models import CarTrack, Event, Lap, LapTelemetry, Result, Session, SourceSettings
from apps.f1data.services import IngestError
from apps.f1data.tests.test_openf1 import LAPS, MEETINGS, SESSIONS, STINTS, T0, core_data, fake, iso

pytestmark = pytest.mark.django_db


def test_auto_means_openf1_from_2023_and_fastf1_before():
    cfg = SourceSettings.get()
    assert [cfg.resolve("results", y) for y in (2022, 2023, 2025)] == ["fastf1", "openf1", "openf1"]
    cfg.results, cfg.telemetry = "fastf1", "openf1"
    assert (cfg.resolve("results", 2025), cfg.resolve("telemetry", 2018), cfg.resolve("calendar", 2025)) == ("fastf1", "openf1", "openf1")


def use_openf1(monkeypatch, data):
    client, calls = fake(data)
    monkeypatch.setattr(services.openf1, "Client", lambda: client)
    return calls


def season(monkeypatch):
    use_openf1(monkeypatch, {"meetings": MEETINGS, "sessions": SESSIONS})
    assert services.ingest_season(2025) == 1  # «Авто» для 2025 = OpenF1
    return services.find_session(2025, "monaco", "R")


def test_season_from_openf1_creates_events_and_sessions(monkeypatch):
    season(monkeypatch)
    e = Event.objects.get()
    assert (e.name, e.round, str(e.date)) == ("Monaco Grand Prix", 1, "2025-05-26")
    assert sorted(Session.objects.values_list("kind", flat=True)) == ["FP1", "R"]


def telemetry_data():
    car = [{"driver_number": 4, "date": iso(i * 0.27), "speed": 300, "rpm": 11000, "n_gear": 7, "throttle": 90, "brake": 0, "drs": 0} for i in range(700)]
    loc = [{"driver_number": 4, "date": iso(i * 0.27), "x": i, "y": -i} for i in range(700)]
    return core_data() | {"car_data": car, "location": loc}


def test_session_from_openf1_saves_results_laps_telemetry_and_sources(monkeypatch):
    s = season(monkeypatch)
    # у сессии из календаря время начала — как в OpenF1; подгоняем под данные теста
    Session.objects.filter(pk=s.pk).update(starts_at=T0)
    use_openf1(monkeypatch, {"sessions": [{**SESSIONS[1], "date_start": T0.isoformat()}]} | telemetry_data())
    services.ingest_session(Session.objects.get(pk=s.pk))
    s.refresh_from_db()
    assert (s.status, s.results_source, s.telemetry_source, s.has_telemetry) == ("loaded", "openf1", "openf1", True)
    assert Result.objects.filter(session=s).count() == 3 and Lap.objects.filter(session=s).count() == 4
    assert LapTelemetry.objects.count() == 3  # круги NOR 1–3; у PIA круг без времени
    assert LapTelemetry.objects.first().data["v"][0] == 300
    t = CarTrack.objects.get(session=s)  # траектория из тех же координат, без лишних запросов
    assert t.driver.abbr == "NOR" and t.start == T0 and t.data["x"][:2] == [1, 4]  # точка (0, 0) отброшена; 1 с ≈ 3,7 отсчёта по 0,27 с


def test_openf1_error_is_saved_as_plain_text(monkeypatch):
    s = season(monkeypatch)
    use_openf1(monkeypatch, {"sessions": []})
    with pytest.raises(IngestError):
        services.ingest_session(s, telemetry=False)
    s.refresh_from_db()
    assert s.status == "error" and s.error.startswith("OpenF1 не нашёл эту сессию") and "Error:" not in s.error


def test_mixed_sources_results_from_openf1_telemetry_from_fastf1(monkeypatch):
    s = season(monkeypatch)
    Session.objects.filter(pk=s.pk).update(starts_at=T0)
    use_openf1(monkeypatch, {"sessions": [{**SESSIONS[1], "date_start": T0.isoformat()}]} | core_data())

    class FakeFastF1:
        def __init__(self, session, telemetry, step):
            assert telemetry  # FastF1 просят грузить телеметрию, раз она оттуда

        def tracks(self):
            return []

        def telemetry(self):
            return iter([("NOR", 1, {"d": [0], "t": [0], "v": [111], "th": [0], "br": [0], "g": [1], "rpm": [0], "drs": [0], "x": [0], "y": [0]})])

    monkeypatch.setattr(services, "_FastF1", FakeFastF1)
    services.ingest_session(s, results_source="openf1", telemetry_source="fastf1")
    s.refresh_from_db()
    assert (s.results_source, s.telemetry_source) == ("openf1", "fastf1")
    assert LapTelemetry.objects.get().data["v"] == [111]


def test_without_telemetry_leaves_telemetry_source_empty(monkeypatch):
    s = season(monkeypatch)
    Session.objects.filter(pk=s.pk).update(starts_at=T0)
    use_openf1(monkeypatch, {"sessions": [{**SESSIONS[1], "date_start": T0.isoformat()}]} | core_data())
    services.ingest_session(s, telemetry=False)
    s.refresh_from_db()
    assert (s.status, s.results_source, s.telemetry_source, s.has_telemetry) == ("loaded", "openf1", "", False)
