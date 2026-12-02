import pytest

from apps.f1data import services
from apps.f1data.api import pretty
from apps.f1data.tests.test_ingest import fake_loader, race

pytestmark = pytest.mark.django_db


def loaded_race():
    s = race()
    services.ingest_session(s, loader=fake_loader())
    return s


def test_pretty_name():
    assert pretty("Max VERSTAPPEN") == "Max Verstappen"
    assert pretty("Lando Norris") == "Lando Norris"


def test_years_and_calendar_with_winner(client):
    loaded_race()
    assert client.get("/api/f1/years/").json() == {"years": [2025], "loaded": [2025], "telemetry": [2025]}
    cal = client.get("/api/f1/calendar/?year=2025").json()
    assert [e["name"] for e in cal["events"]] == ["Monaco Grand Prix", "Spanish Grand Prix"]
    assert cal["events"][0]["winner"]["abbr"] == "NOR" and cal["events"][1]["winner"] is None
    assert client.get("/api/f1/calendar/").json()["year"] == 2025  # без года — последний сезон с данными


def test_session_laps_and_telemetry(client):
    s = loaded_race()
    r = client.get(f"/api/f1/sessions/{s.id}/").json()
    assert [x["abbr"] for x in r["results"]] == ["NOR", "PIA"] and r["event"]["name"] == "Monaco Grand Prix"
    laps = client.get(f"/api/f1/sessions/{s.id}/laps/?driver=NOR").json()["laps"]
    assert [x["n"] for x in laps] == [1, 2] and laps[0]["telemetry"]
    t = client.get(f"/api/f1/sessions/{s.id}/telemetry/?driver=NOR").json()  # самый быстрый круг — первый
    assert t["lap"]["n"] == 1 and "v" in t["data"]
    assert client.get(f"/api/f1/sessions/{s.id}/telemetry/?driver=NOR&lap=2").json()["lap"]["n"] == 2


def test_not_loaded_session_and_missing_lap_are_404(client):
    s = race()  # статус «new»
    assert client.get("/api/f1/years/").json() == {"years": [2025], "loaded": [], "telemetry": []}
    assert client.get(f"/api/f1/sessions/{s.id}/").status_code == 404
    s = loaded_race()
    assert client.get(f"/api/f1/sessions/{s.id}/telemetry/?driver=NOR&lap=99").status_code == 404
    assert client.get(f"/api/f1/sessions/{s.id}/telemetry/?driver=NOR&lap=x").status_code == 404
