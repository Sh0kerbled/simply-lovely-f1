"""Таблицы FastF1 (pandas) → простые словари для БД. Без Django и без FastF1: чистые функции, легко тестировать.

Пустые значения в pandas бывают трёх видов (None, NaN, NaT), поэтому всё проходит через `clean()`.
"""

from datetime import UTC

import pandas as pd

from .kinds import KINDS


def clean(v):
    """None / NaN / NaT → None, иначе значение как есть."""
    return None if v is None or pd.isna(v) else v


def ms(v) -> int | None:
    """Timedelta → миллисекунды (целые)."""
    v = clean(v)
    return None if v is None else int(round(v.total_seconds() * 1000))


def utc(v):
    """pandas Timestamp (FastF1 отдаёт UTC без зоны) → datetime с зоной UTC."""
    v = clean(v)
    return None if v is None else v.to_pydatetime().replace(tzinfo=UTC)


def num(v) -> int | None:
    v = clean(v)
    return None if v is None else int(v)


def text(v) -> str:
    v = clean(v)
    return "" if v is None else str(v)


def schedule_rows(df) -> list[dict]:
    """get_event_schedule → этапы с сессиями. Тесты (RoundNumber 0) пропускаются."""
    out = []
    for _, r in df.iterrows():
        if not num(r["RoundNumber"]):
            continue
        sessions = []
        for i in range(1, 6):
            kind = KINDS.get(text(r.get(f"Session{i}")))
            if kind:
                when = clean(r.get(f"Session{i}DateUtc"))
                sessions.append({"kind": kind, "name": text(r[f"Session{i}"]), "starts_at": None if when is None else when.to_pydatetime().replace(tzinfo=UTC)})  # DateUtc в FastF1 — наивное UTC
        out.append({
            "round": num(r["RoundNumber"]),
            "name": text(r["EventName"]),
            "official_name": text(r.get("OfficialEventName")),
            "country": text(r["Country"]),
            "location": text(r["Location"]),
            "format": text(r.get("EventFormat")),
            "date": clean(r["EventDate"]).date(),
            "sessions": sessions,
        })
    return out


def driver_row(r) -> dict:
    return {"abbr": text(r["Abbreviation"]), "number": num(r.get("DriverNumber")), "full_name": text(r.get("FullName")), "country_code": text(r.get("CountryCode"))}


def result_rows(df) -> list[dict]:
    out = []
    for _, r in df.iterrows():
        if not text(r["Abbreviation"]):
            continue
        out.append({
            "driver": driver_row(r),
            "team_name": text(r.get("TeamName")),
            "team_color": text(r.get("TeamColor")).lstrip("#")[:6],
            "position": num(r.get("Position")),
            "grid": num(r.get("GridPosition")) or None,  # 0 у FastF1 = старт с пит-лейна, храним как «нет»
            "status": text(r.get("Status")),
            "points": float(clean(r.get("Points")) or 0),
            "laps": num(r.get("Laps")),
            "time_ms": ms(r.get("Time")),
            "q1_ms": ms(r.get("Q1")),
            "q2_ms": ms(r.get("Q2")),
            "q3_ms": ms(r.get("Q3")),
        })
    return out


def lap_rows(df) -> list[dict]:
    out = []
    for _, r in df.iterrows():
        n = num(r["LapNumber"])
        if not text(r["Driver"]) or n is None:
            continue
        out.append({
            "abbr": text(r["Driver"]),
            "number": n,
            "time_ms": ms(r.get("LapTime")),
            "started_at": utc(r.get("LapStartDate")),
            "s1_ms": ms(r.get("Sector1Time")),
            "s2_ms": ms(r.get("Sector2Time")),
            "s3_ms": ms(r.get("Sector3Time")),
            "compound": text(r.get("Compound")),
            "tyre_life": num(r.get("TyreLife")),
            "stint": num(r.get("Stint")),
            "position": num(r.get("Position")),
            "pit_in": clean(r.get("PitInTime")) is not None,
            "pit_out": clean(r.get("PitOutTime")) is not None,
            "personal_best": bool(clean(r.get("IsPersonalBest"))),
            "deleted": bool(clean(r.get("Deleted"))),
            "accurate": bool(clean(r.get("IsAccurate"))),
        })
    return out


def _ints(series, scale=1.0) -> list[int]:
    return [int(round(x * scale)) if pd.notna(x) else 0 for x in series]


def telemetry_block(tel) -> dict | None:
    """Lap.get_telemetry() → компактные массивы. Нет данных → None.

    Время считаем от первой точки круга, скорость и дистанцию округляем до целых: для графиков хватает, JSON втрое меньше.
    """
    if tel is None or len(tel) < 10:
        return None
    t0 = tel["Time"].iloc[0]
    block = {
        "d": _ints(tel["Distance"]),
        "t": [int(round((x - t0).total_seconds() * 1000)) for x in tel["Time"]],
        "v": _ints(tel["Speed"]),
        "th": _ints(tel["Throttle"]),
        "br": [1 if x else 0 for x in tel["Brake"]],
        "g": _ints(tel["nGear"]),
        "rpm": _ints(tel["RPM"]),
        "drs": _ints(tel["DRS"]),
    }
    if "X" in tel and "Y" in tel:
        block["x"], block["y"] = _ints(tel["X"]), _ints(tel["Y"])
    return block
