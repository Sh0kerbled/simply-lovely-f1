import pandas as pd

from apps.f1data import transform as t

NaT = pd.NaT
TD = pd.Timedelta


def test_ms_and_clean():
    assert t.ms(TD(minutes=1, seconds=23, milliseconds=456)) == 83456
    assert t.ms(NaT) is None and t.ms(None) is None and t.num(float("nan")) is None
    assert t.num(3.0) == 3 and t.text(float("nan")) == ""


def test_schedule_skips_testing_and_unknown_sessions():
    df = pd.DataFrame([
        {"RoundNumber": 0, "Country": "Bahrain", "Location": "Sakhir", "EventName": "Pre-Season Testing", "EventDate": pd.Timestamp("2025-02-28"),
         "EventFormat": "testing", "Session1": "Practice 1", "Session1DateUtc": pd.Timestamp("2025-02-26 07:00")},
        {"RoundNumber": 6, "Country": "Monaco", "Location": "Monaco", "EventName": "Monaco Grand Prix", "OfficialEventName": "FORMULA 1 GRAND PRIX DE MONACO 2025",
         "EventDate": pd.Timestamp("2025-05-25"), "EventFormat": "conventional",
         "Session1": "Practice 1", "Session1DateUtc": pd.Timestamp("2025-05-23 11:30"), "Session2": "Practice 2", "Session2DateUtc": pd.Timestamp("2025-05-23 15:00"),
         "Session3": "Practice 3", "Session3DateUtc": pd.Timestamp("2025-05-24 10:30"), "Session4": "Qualifying", "Session4DateUtc": pd.Timestamp("2025-05-24 14:00"),
         "Session5": "Race", "Session5DateUtc": pd.Timestamp("2025-05-25 13:00")},
    ])
    rows = t.schedule_rows(df)
    assert [r["round"] for r in rows] == [6]
    assert [s["kind"] for s in rows[0]["sessions"]] == ["FP1", "FP2", "FP3", "Q", "R"]
    assert str(rows[0]["date"]) == "2025-05-25" and rows[0]["sessions"][4]["starts_at"].hour == 13 and rows[0]["sessions"][4]["starts_at"].utcoffset().total_seconds() == 0


def test_results():
    df = pd.DataFrame([
        {"Abbreviation": "NOR", "DriverNumber": "4", "FullName": "Lando Norris", "TeamName": "McLaren", "TeamColor": "F47600", "Position": 1.0, "GridPosition": 1.0,
         "Status": "Finished", "Points": 25.0, "Laps": 78.0, "Time": TD(hours=1, minutes=40, seconds=18), "Q1": NaT, "Q2": NaT, "Q3": NaT},
        {"Abbreviation": "HAM", "DriverNumber": "44", "FullName": "Lewis Hamilton", "TeamName": "Ferrari", "TeamColor": "ED1131", "Position": float("nan"), "GridPosition": 0.0,
         "Status": "Retired", "Points": float("nan"), "Laps": 12.0, "Time": NaT, "Q1": TD(seconds=70.1), "Q2": NaT, "Q3": NaT},
    ])
    a, b = t.result_rows(df)
    assert a["driver"] == {"abbr": "NOR", "number": 4, "full_name": "Lando Norris", "country_code": ""}
    assert (a["position"], a["grid"], a["points"], a["time_ms"]) == (1, 1, 25.0, 6018000)
    assert (b["position"], b["grid"], b["points"], b["time_ms"], b["q1_ms"]) == (None, None, 0.0, None, 70100)


def test_laps():
    df = pd.DataFrame([
        {"Driver": "NOR", "LapNumber": 1.0, "LapTime": TD(seconds=95.5), "Sector1Time": TD(seconds=30), "Sector2Time": TD(seconds=35), "Sector3Time": TD(seconds=30.5),
         "Compound": "MEDIUM", "TyreLife": 1.0, "Stint": 1.0, "Position": 2.0, "PitInTime": NaT, "PitOutTime": TD(seconds=5), "IsPersonalBest": False, "Deleted": None, "IsAccurate": True},
        {"Driver": "NOR", "LapNumber": 2.0, "LapTime": NaT, "Sector1Time": NaT, "Sector2Time": NaT, "Sector3Time": NaT,
         "Compound": None, "TyreLife": float("nan"), "Stint": float("nan"), "Position": float("nan"), "PitInTime": TD(seconds=9), "PitOutTime": NaT, "IsPersonalBest": True, "Deleted": True, "IsAccurate": False},
    ])
    a, b = t.lap_rows(df)
    assert (a["time_ms"], a["compound"], a["tyre_life"], a["position"], a["pit_out"], a["deleted"], a["accurate"]) == (95500, "MEDIUM", 1, 2, True, False, True)
    assert (b["time_ms"], b["compound"], b["tyre_life"], b["pit_in"], b["deleted"], b["personal_best"]) == (None, "", None, True, True, True)


def test_telemetry_block():
    n = 12
    tel = pd.DataFrame({
        "Time": [TD(seconds=100 + i * 0.25) for i in range(n)], "Distance": [i * 20.4 for i in range(n)], "Speed": [200.6 + i for i in range(n)],
        "Throttle": [100.0] * n, "Brake": [False] * 5 + [True] * 7, "nGear": [7.0] * n, "RPM": [11000.4] * n, "DRS": [0, 0, 12] + [0] * 9,
        "X": [1.0 * i for i in range(n)], "Y": [-5.0] * n,
    })
    b = t.telemetry_block(tel)
    assert b["t"][:3] == [0, 250, 500] and b["d"][1] == 20 and b["v"][0] == 201 and b["br"][4:6] == [0, 1] and b["drs"][2] == 12
    assert len({len(v) for v in b.values()}) == 1  # массивы одной длины
    assert t.telemetry_block(tel.head(3)) is None and t.telemetry_block(None) is None
