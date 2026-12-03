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


def test_bounds_fill_gaps():
    from apps.f1data.api import bounds
    # начало есть у всех кругов, первый круг — по длительности, а не по началу
    assert bounds([(1, 0.0, 95.0), (2, 100.0, 90.0), (3, 190.0, 91.0)]) == [5.0, 100.0, 190.0, 281.0]
    # нет начала второго круга и длительности третьего: вперёд от первого, конец — шагом типичного круга
    assert bounds([(1, None, 100.0), (2, None, 90.0), (3, 200.0, None)]) == [10.0, 110.0, 200.0, 295.0]
    assert bounds([(1, None, None)]) == []
    assert bounds([(1, None, 90.0), (2, None, 91.0)]) == [0.0, 90.0, 181.0]
    b = bounds([(1, 0.0, None), (3, 200.0, 100.0)])  # круг 2 пропущен совсем — между известными линейно
    assert b == [0.0, 100.0, 200.0, 300.0]


def test_replay(client):
    s = loaded_race()
    r = client.get(f"/api/f1/sessions/{s.id}/replay/").json()
    nor = r["cars"][0]
    assert nor["abbr"] == "NOR" and len(nor["b"]) == r["laps"] + 1 and nor["b"][0] == 0
    assert nor["b"] == sorted(nor["b"]) and nor["tyres"] == "SS" and r["outline"] is None  # в фикстуре нет координат
    from apps.f1data.models import LapTelemetry
    t = LapTelemetry.objects.filter(lap__session=s).first()
    t.data |= {"x": list(range(len(t.data["d"]))), "y": list(range(len(t.data["d"])))}
    t.save()
    assert set(client.get(f"/api/f1/sessions/{s.id}/replay/").json()["outline"]) == {"x", "y", "t"}


def test_replay_track_is_on_race_timeline(client):
    from datetime import timedelta

    from apps.f1data.models import CarTrack, Driver, Lap
    s = loaded_race()
    t0 = s.starts_at
    for lap in Lap.objects.filter(session=s):  # начало кругов: NOR и PIA стартуют одновременно
        lap.started_at = t0 + timedelta(seconds=91 * (lap.number - 1))
        lap.save()
    CarTrack.objects.create(session=s, driver=Driver.objects.get(abbr="NOR"), start=t0 + timedelta(seconds=5), data={"x": [1, 2], "y": [3, 4]})
    cars = {c["abbr"]: c for c in client.get(f"/api/f1/sessions/{s.id}/replay/").json()["cars"]}
    assert cars["NOR"]["xy"] == {"s": 5.0, "x": [1, 2], "y": [3, 4]} and cars["PIA"]["xy"] is None
