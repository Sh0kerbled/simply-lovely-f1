from datetime import UTC, datetime, timedelta

import pytest

from apps.f1data import openf1

T0 = datetime(2025, 5, 25, 13, 0, tzinfo=UTC)
RealClient = openf1.Client  # другие тесты подменяют openf1.Client; здесь нужен настоящий


def iso(sec):
    return (T0 + timedelta(seconds=sec)).isoformat()


MEETINGS = [
    {"meeting_key": 1, "meeting_name": "Pre-Season Testing", "date_start": "2025-02-26T07:00:00+00:00"},
    {"meeting_key": 2, "meeting_name": "Monaco Grand Prix", "meeting_official_name": "FORMULA 1 GRAND PRIX DE MONACO 2025", "country_name": "Monaco", "location": "Monte Carlo", "date_start": "2025-05-23T11:30:00+00:00"},
    {"meeting_key": 3, "meeting_name": "Cancelled Grand Prix", "is_cancelled": True, "date_start": "2025-06-01T11:30:00+00:00"},
]
SESSIONS = [
    {"meeting_key": 2, "session_key": 20, "session_name": "Practice 1", "date_start": "2025-05-23T11:30:00+00:00", "gmt_offset": "02:00:00"},
    {"meeting_key": 2, "session_key": 21, "session_name": "Race", "date_start": "2025-05-25T22:30:00+00:00", "gmt_offset": "02:00:00"},  # по местному времени уже 00:30 следующего дня
    {"meeting_key": 2, "session_key": 22, "session_name": "Mystery Session", "date_start": "2025-05-24T11:30:00+00:00"},
    {"meeting_key": 1, "session_key": 10, "session_name": "Practice 1", "date_start": "2025-02-26T07:00:00+00:00"},
]


def fake(data):
    """Подменяет сеть: endpoint → строки; фильтры вида `key=value` учитываются, остальные игнорируются."""
    calls = []

    def fetch(endpoint, filters):
        calls.append((endpoint, tuple(filters)))
        rows = data.get(endpoint, [])
        for f in filters:
            if f.startswith("driver_number="):
                rows = [r for r in rows if r.get("driver_number") == int(f.split("=")[1])]
        return rows

    return RealClient(fetch), calls


def test_calendar_skips_testing_cancelled_and_unknown_sessions():
    c, _ = fake({"meetings": MEETINGS, "sessions": SESSIONS})
    rows = openf1.calendar_rows(c, 2025)
    assert len(rows) == 1
    r = rows[0]
    assert (r["round"], r["name"], r["format"]) == (1, "Monaco Grand Prix", "conventional")
    assert [s["kind"] for s in r["sessions"]] == ["FP1", "R"]  # «Mystery Session» пропущена
    assert str(r["date"]) == "2025-05-26"  # день по местному времени, не по UTC
    assert r["sessions"][1]["starts_at"].tzinfo is not None


def test_find_session_picks_closest_and_refuses_far():
    c, _ = fake({"sessions": SESSIONS})
    assert openf1.find_session(c, 2025, "R", datetime(2025, 5, 25, 13, tzinfo=UTC))["session_key"] == 21
    with pytest.raises(openf1.OpenF1Error, match="не нашёл"):
        openf1.find_session(c, 2025, "R", datetime(2025, 8, 1, tzinfo=UTC))


DRIVERS = [
    {"driver_number": 4, "name_acronym": "NOR", "full_name": "Lando NORRIS", "team_name": "McLaren", "team_colour": "F47600", "country_code": "GBR"},
    {"driver_number": 81, "name_acronym": "PIA", "full_name": "Oscar PIASTRI", "team_name": "McLaren", "team_colour": "F47600"},
    {"driver_number": 16, "name_acronym": "LEC", "full_name": "Charles LECLERC", "team_name": "Ferrari", "team_colour": "ED1131"},
]
RESULT = [
    {"driver_number": 4, "position": 1, "duration": 6000.5, "gap_to_leader": 0, "number_of_laps": 3},
    {"driver_number": 81, "position": 2, "duration": 6001.0, "gap_to_leader": 1.5, "number_of_laps": 3},
    {"driver_number": 16, "position": 3, "duration": None, "gap_to_leader": "+1 LAP", "number_of_laps": 2, "dnf": False},
]
LAPS = [
    {"driver_number": 4, "lap_number": 1, "lap_duration": 92.0, "duration_sector_1": 30.0, "duration_sector_2": 31.0, "duration_sector_3": 31.0, "date_start": iso(0), "is_pit_out_lap": False},
    {"driver_number": 4, "lap_number": 2, "lap_duration": 90.5, "date_start": iso(92), "is_pit_out_lap": False},
    {"driver_number": 4, "lap_number": 3, "lap_duration": 95.0, "date_start": iso(182.5), "is_pit_out_lap": True},
    {"driver_number": 81, "lap_number": 1, "lap_duration": None, "date_start": None},
]
STINTS = [{"driver_number": 4, "stint_number": 1, "compound": "SOFT", "lap_start": 1, "lap_end": 2, "tyre_age_at_start": 3}]


def core_data():
    return {"drivers": DRIVERS, "session_result": RESULT, "starting_grid": [{"driver_number": 4, "position": 1}], "laps": LAPS, "stints": STINTS, "pit": [{"driver_number": 4, "lap_number": 2}]}


def test_core_results_laps_and_windows():
    c, _ = fake(core_data())
    results, laps, windows, abbr = openf1.core(c, 21)
    assert abbr == {4: "NOR", 81: "PIA", 16: "LEC"}
    nor, pia, lec = results
    assert nor["driver"]["abbr"] == "NOR" and nor["time_ms"] == 6000500 and nor["grid"] == 1 and nor["status"] == "Finished"
    assert pia["time_ms"] == 1500 and pia["grid"] is None  # отставание, как у FastF1
    assert lec["status"] == "+1 Lap" and lec["time_ms"] is None  # отставание текстом — не число
    by = {(r["abbr"], r["number"]): r for r in laps}
    assert by["NOR", 1]["compound"] == "SOFT" and by["NOR", 1]["tyre_life"] == 3 and by["NOR", 2]["tyre_life"] == 4
    assert by["NOR", 1]["personal_best"] and by["NOR", 2]["personal_best"] and not by["NOR", 3]["personal_best"]
    assert by["NOR", 2]["pit_in"] and not by["NOR", 2]["accurate"] and by["NOR", 3]["pit_out"]
    assert by["PIA", 1]["time_ms"] is None
    assert [(w[0], w[1]) for w in windows] == [("NOR", 1), ("NOR", 2), ("NOR", 3)]  # круг без времени/старта окна не получает
    assert windows[0][4] == windows[1][3]  # конец круга = начало следующего


def test_qualifying_duration_is_split_into_q1_q2_q3():
    data = core_data() | {"session_result": [{"driver_number": 4, "position": 1, "duration": [80.1, 79.2, 78.3], "number_of_laps": 20}]}
    results = openf1.core(fake(data)[0], 21)[0]
    assert (results[0]["q1_ms"], results[0]["q2_ms"], results[0]["q3_ms"], results[0]["time_ms"]) == (80100, 79200, 78300, None)


def test_no_drivers_is_a_clear_error():
    with pytest.raises(openf1.OpenF1Error, match="список пилотов"):
        openf1.core(fake({})[0], 21)


def test_telemetry_block_per_lap_with_distance_and_position():
    car = [{"driver_number": 4, "date": iso(i * 0.27), "speed": 360, "rpm": 11000, "n_gear": 8, "throttle": 100, "brake": 100 if i == 3 else 0, "drs": 12} for i in range(400)]
    loc = [{"driver_number": 4, "date": iso(i * 0.27), "x": 100 + i, "y": -50} for i in range(400)]
    c, calls = fake({"car_data": car, "location": loc})
    window = [("NOR", 1, 4, T0, T0 + timedelta(seconds=10))]
    (abbr, num, b), = list(openf1.telemetry(c, 21, window, lambda text: None))
    assert (abbr, num) == ("NOR", 1)
    assert len(b["t"]) == len(b["d"]) == len(b["x"]) and b["t"][0] == 0 and 36 <= len(b["t"]) <= 38  # 10 с при ~3,7 Гц
    assert b["d"][-1] == pytest.approx(100 * 0.27 * (len(b["t"]) - 1), abs=2)  # 360 км/ч = 100 м/с
    assert b["br"][3] == 1 and b["br"][4] == 0 and b["x"][5] == 105 and b["drs"][0] == 12
    assert [c_[0] for c_ in calls] == ["car_data", "location"]


def test_lap_with_too_few_samples_has_no_telemetry():
    c, _ = fake({"car_data": [{"driver_number": 4, "date": iso(i), "speed": 200} for i in range(5)], "location": []})
    assert list(openf1.telemetry(c, 21, [("NOR", 1, 4, T0, T0 + timedelta(seconds=10))], lambda t: None)) == []


def test_http_404_means_no_rows_and_filters_are_encoded(monkeypatch):
    import io
    import urllib.error

    seen = []

    def urlopen(req, timeout):
        seen.append(req.full_url)
        raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, io.BytesIO(b'{"detail":"No results found."}'))

    monkeypatch.setattr(openf1.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(openf1, "MIN_INTERVAL", 0)
    assert RealClient().get("car_data", "session_key=9", "date>=2025-05-25T13:00:00+00:00", "session_name=Sprint Qualifying") == []
    assert seen == ["https://api.openf1.org/v1/car_data?session_key=9&date>=2025-05-25T13:00:00%2B00:00&session_name=Sprint%20Qualifying"]


def test_http_failure_raises_readable_error(monkeypatch):
    import urllib.error

    def urlopen(req, timeout):
        raise urllib.error.URLError("Name or service not known")

    monkeypatch.setattr(openf1.urllib.request, "urlopen", urlopen)
    monkeypatch.setattr(openf1, "MIN_INTERVAL", 0)
    monkeypatch.setattr(openf1.time, "sleep", lambda s: None)
    with pytest.raises(openf1.OpenF1Error, match="не удалось подключиться"):
        RealClient().get("sessions", "year=2025")


def test_tracks_without_telemetry_once_per_second_skipping_off_track():
    from apps.f1data.tracks import per_second
    assert per_second([(T0, 0, 0)]) is None
    start, xs, ys = per_second([(T0 + timedelta(seconds=2), 20, 0), (T0, 0, 10)])  # порядок не важен
    assert (start, xs, ys) == (T0, [0, 10, 20], [10, 5, 0])
    loc = [{"driver_number": 4, "date": iso(i), "x": i * 10, "y": 7} for i in range(5)] + [{"driver_number": 4, "date": iso(5), "x": 0, "y": 0}]
    c, calls = fake({"location": loc})
    (abbr, start, xs, _), = openf1.tracks(c, 21, [("NOR", 1, 4, T0, T0 + timedelta(seconds=6))], lambda t: None)
    assert (abbr, start, xs) == ("NOR", T0, [0, 10, 20, 30, 40]) and [x[0] for x in calls] == ["location"]
