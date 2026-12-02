from datetime import date, datetime, timedelta, timezone

import pytest

from apps.backoffice import data
from apps.f1data.models import Event, Session, SourceSettings

pytestmark = pytest.mark.django_db


@pytest.fixture
def race():
    e = Event.objects.create(year=2025, round=6, name="Monaco Grand Prix", country="Monaco", location="Monaco", date=date(2025, 5, 25))
    Session.objects.create(event=e, kind="Q", name="Qualifying", starts_at=datetime(2025, 5, 24, 14, tzinfo=timezone.utc))
    return Session.objects.create(event=e, kind="R", name="Race", starts_at=datetime(2025, 5, 25, 13, tzinfo=timezone.utc))


@pytest.fixture
def spawned(monkeypatch):
    calls = []
    monkeypatch.setattr(data, "run_command", lambda *a, **k: calls.append(a))
    return calls


def test_data_requires_staff(client):
    assert client.get("/api/admin/data/").status_code == 403


def test_listing(staff_client, race):
    d = staff_client.get("/api/admin/data/").json()
    assert d["years"] == [2025] and d["year"] == 2025
    assert [s["kind"] for s in d["events"][0]["sessions"]] == ["Q", "R"]  # по времени начала


def test_load_starts_process_without_waiting(staff_client, race, spawned):
    r = staff_client.post(f"/api/admin/data/sessions/{race.pk}/load/", {"telemetry": False}, content_type="application/json")
    assert r.status_code == 202 and spawned == [("ingest_session", "2025", "6", "R", "--no-telemetry")]


def test_load_refused_while_busy(staff_client, race, spawned):
    Session.objects.filter(kind="Q").update(status="loading", started_at=datetime.now(timezone.utc))
    assert staff_client.post(f"/api/admin/data/sessions/{race.pk}/load/", {}, content_type="application/json").status_code == 409
    assert spawned == []


def test_stale_loading_is_shown_as_error(staff_client, race):
    Session.objects.filter(pk=race.pk).update(status="loading", started_at=datetime.now(timezone.utc) - timedelta(hours=5))
    row = [s for s in staff_client.get("/api/admin/data/").json()["events"][0]["sessions"] if s["kind"] == "R"][0]
    assert row["status"] == "error" and "прервалась" in row["error"]


def test_season_validates_year(staff_client, spawned):
    assert staff_client.post("/api/admin/data/season/", {"year": 1999}, content_type="application/json").status_code == 400
    assert spawned == []


def test_overview_shows_last_loaded_session(staff_client, race):
    assert staff_client.get("/api/admin/overview/").json()["last_ingest"] is None
    Session.objects.filter(pk=race.pk).update(status="loaded", loaded_at=datetime.now(timezone.utc))
    assert staff_client.get("/api/admin/overview/").json()["last_ingest"]["name"] == "Monaco Grand Prix · Гонка"


def test_sources_default_and_change(staff_client, race):
    assert staff_client.get("/api/admin/data/").json()["sources"] == {"calendar": "auto", "results": "auto", "telemetry": "auto"}
    r = staff_client.put("/api/admin/data/sources/", {"telemetry": "fastf1"}, content_type="application/json")
    assert r.status_code == 200 and r.json() == {"calendar": "auto", "results": "auto", "telemetry": "fastf1"}
    assert staff_client.get("/api/admin/data/").json()["sources"]["telemetry"] == "fastf1"


def test_sources_rejects_unknown_value(staff_client):
    bad = staff_client.put("/api/admin/data/sources/", {"results": "openf1", "calendar": "nope"}, content_type="application/json")
    assert bad.status_code == 400 and bad.json()["fields"] == ["calendar"]
    assert staff_client.get("/api/admin/data/").json()["sources"]["results"] == "auto"  # ничего не сохранилось


def test_sources_requires_staff(client):
    assert client.put("/api/admin/data/sources/", {"results": "fastf1"}, content_type="application/json").status_code == 403
    assert SourceSettings.get().results == "auto"


def test_session_row_shows_sources(staff_client, race):
    Session.objects.filter(pk=race.pk).update(status="loaded", results_source="openf1", telemetry_source="fastf1")
    row = [s for s in staff_client.get("/api/admin/data/").json()["events"][0]["sessions"] if s["kind"] == "R"][0]
    assert (row["results_source"], row["telemetry_source"]) == ("openf1", "fastf1")
