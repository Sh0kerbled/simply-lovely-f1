"""Клиент OpenF1 (https://openf1.org/docs/) — запасной источник вместо FastF1.

Без pandas и без тяжёлых загрузок: обычный HTTP + JSON на стандартной библиотеке. Данные есть с 2023 года.
Отдаёт те же строки-словари, что и `transform.py` для FastF1, так что дальше всё сохраняется одним кодом.
"""

import bisect
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta

from .errors import IngestError
from .kinds import KINDS
from .tracks import per_second

BASE = "https://api.openf1.org/v1/"
MIN_INTERVAL = 2.0  # сек между запросами: бесплатный доступ — не больше 30 запросов в минуту
RETRIES = 4
WINDOW = timedelta(minutes=30)  # телеметрия качается кусками по 30 минут, чтобы ответы не были огромными
_FILTER = re.compile(r"^(\w+)(>=|<=|=|>|<)(.*)$")


class OpenF1Error(IngestError):
    """OpenF1 не отдал данные."""


class Client:
    """`fetch(endpoint, filters) -> list[dict]` подменяется в тестах; по умолчанию — настоящий HTTP."""

    def __init__(self, fetch: Callable[[str, list[str]], list[dict]] | None = None):
        self._fetch = fetch or self._http
        self._last = 0.0

    def get(self, endpoint: str, *filters: str) -> list[dict]:
        """filters — строки вида `session_key=9158`, `date>=2025-05-25T13:00:00+00:00`."""
        return self._fetch(endpoint, list(filters))

    def _http(self, endpoint: str, filters: list[str]) -> list[dict]:
        query = "&".join(m[1] + m[2] + urllib.parse.quote(m[3], safe=":.-T") for m in map(_FILTER.match, filters))
        url = f"{BASE}{endpoint}" + (f"?{query}" if query else "")
        reason = ""
        for attempt in range(RETRIES):
            time.sleep(max(0.0, self._last + MIN_INTERVAL - time.monotonic()))
            self._last = time.monotonic()
            try:
                req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "simply-lovely-f1"})
                with urllib.request.urlopen(req, timeout=60) as r:
                    return json.load(r)
            except urllib.error.HTTPError as e:
                if e.code == 404:  # у OpenF1 «ничего не найдено» — это 404, а не пустой список
                    return []
                reason = f"OpenF1 ответил {e.code}"
                if e.code not in (429, 500, 502, 503, 504):
                    raise OpenF1Error(reason) from e
            except (urllib.error.URLError, TimeoutError) as e:
                reason = f"не удалось подключиться к OpenF1: {getattr(e, 'reason', e)}"
            time.sleep(2 * (attempt + 1))  # ждём дольше с каждой попыткой (лимит запросов)
        raise OpenF1Error(reason)


# ---------- разбор значений ----------

def _dt(s: str) -> datetime:
    d = datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=UTC)


def _ms(x) -> int | None:
    return round(x * 1000) if isinstance(x, (int, float)) and not isinstance(x, bool) else None


def _local_date(session: dict):
    """День сессии по местному времени (gmt_offset вида «-05:00:00»), а не по UTC — иначе ночные гонки уедут на сутки."""
    sign = -1 if str(session.get("gmt_offset", "")).startswith("-") else 1
    h, m, *_ = (str(session.get("gmt_offset") or "0:0").lstrip("+-").split(":") + ["0", "0"])
    return (_dt(session["date_start"]) + sign * timedelta(hours=int(h), minutes=int(m))).date()


# ---------- календарь ----------

def calendar_rows(c: Client, year: int) -> list[dict]:
    """Тот же вид, что `transform.schedule_rows`. Номер этапа — порядок по дате (в OpenF1 его нет)."""
    meetings = c.get("meetings", f"year={year}")
    by_meeting = defaultdict(list)
    for s in c.get("sessions", f"year={year}"):
        by_meeting[s["meeting_key"]].append(s)
    rows = []
    for m in sorted(meetings, key=lambda m: m["date_start"]):
        found = sorted((s for s in by_meeting[m["meeting_key"]] if s["session_name"] in KINDS), key=lambda s: s["date_start"])
        if m.get("is_cancelled") or "testing" in m["meeting_name"].lower() or not found:
            continue
        kinds = [KINDS[s["session_name"]] for s in found]
        rows.append({
            "round": len(rows) + 1,
            "name": m["meeting_name"],
            "official_name": m.get("meeting_official_name") or "",
            "country": m.get("country_name") or "",
            "location": m.get("location") or "",
            "format": "sprint" if {"S", "SQ"} & set(kinds) else "conventional",
            "date": _local_date(found[-1]),
            "sessions": [{"kind": k, "name": s["session_name"], "starts_at": _dt(s["date_start"])} for k, s in zip(kinds, found, strict=True)],
        })
    return rows


# ---------- одна сессия ----------

def find_session(c: Client, year: int, kind: str, near: datetime) -> dict:
    """Нашу сессию → сессия OpenF1: тот же год и тип, ближайшая по времени (не дальше 2 суток)."""
    found = [s for s in c.get("sessions", f"year={year}") if KINDS.get(s["session_name"]) == kind]
    best = min(found, key=lambda s: abs(_dt(s["date_start"]) - near), default=None)
    if best is None or abs(_dt(best["date_start"]) - near) > timedelta(days=2):
        raise OpenF1Error(f"OpenF1 не нашёл эту сессию ({year}, {kind}). Данные OpenF1 есть только с 2023 года.")
    return best


def core(c: Client, key: int) -> tuple[list[dict], list[dict], list[tuple], dict[int, str]]:
    """Результаты, круги, окна кругов для телеметрии и {номер болида: код пилота}."""
    drivers = {d["driver_number"]: d for d in c.get("drivers", f"session_key={key}")}
    if not drivers:
        raise OpenF1Error("OpenF1 не отдал список пилотов этой сессии (данные ещё не появились?)")
    abbr = {n: d.get("name_acronym") or str(n) for n, d in drivers.items()}
    laps, windows = _laps(c, key, abbr)
    return _results(c, key, drivers, abbr), laps, windows, abbr


def _results(c: Client, key: int, drivers: dict, abbr: dict) -> list[dict]:
    raw = c.get("session_result", f"session_key={key}")
    grid = {g["driver_number"]: g.get("position") for g in c.get("starting_grid", f"session_key={key}")}
    most = max((r.get("number_of_laps") or 0 for r in raw), default=0)
    out = []
    for r in raw:
        n = r["driver_number"]
        if n not in drivers:
            continue
        d, dur, gap = drivers[n], r.get("duration"), r.get("gap_to_leader")
        quali = list(dur) if isinstance(dur, list) else []  # в квалификации duration — три времени Q1–Q3
        quali += [None] * (3 - len(quali))
        behind = most - (r.get("number_of_laps") or most)
        out.append({
            "driver": {"abbr": abbr[n], "number": n, "full_name": d.get("full_name") or "", "country_code": d.get("country_code") or ""},
            "team_name": d.get("team_name") or "",
            "team_color": (d.get("team_colour") or "").lstrip("#")[:6],
            "position": r.get("position"),
            "grid": grid.get(n) or None,
            "status": "DSQ" if r.get("dsq") else "DNS" if r.get("dns") else "Retired" if r.get("dnf") else f"+{behind} Lap{'s' * (behind > 1)}" if behind else "Finished",
            "points": 0.0,  # OpenF1 очков в результатах не отдаёт
            "laps": r.get("number_of_laps"),
            "time_ms": None if isinstance(dur, list) else _ms(dur if r.get("position") == 1 else gap),  # как у FastF1: победитель — полное время, остальные — отставание
            "q1_ms": _ms(quali[0]), "q2_ms": _ms(quali[1]), "q3_ms": _ms(quali[2]),
        })
    return out


def _laps(c: Client, key: int, abbr: dict) -> tuple[list[dict], list[tuple]]:
    stint_of = {}  # (номер болида, круг) → (шина, возраст шины, стинт)
    for s in c.get("stints", f"session_key={key}"):
        for lap in range(s.get("lap_start") or 0, (s.get("lap_end") or 0) + 1):
            stint_of[(s["driver_number"], lap)] = (s.get("compound") or "", (s.get("tyre_age_at_start") or 0) + lap - s["lap_start"], s.get("stint_number"))
    pit_laps = {(p["driver_number"], p.get("lap_number")) for p in c.get("pit", f"session_key={key}")}
    raw = sorted((lap for lap in c.get("laps", f"session_key={key}") if lap["driver_number"] in abbr), key=lambda lap: (lap["driver_number"], lap["lap_number"]))

    rows, windows, best = [], [], {}
    for i, lap in enumerate(raw):
        n, num, dur = lap["driver_number"], lap["lap_number"], lap.get("lap_duration")
        compound, age, stint = stint_of.get((n, num), ("", None, None))
        pit_in, pit_out = (n, num) in pit_laps, bool(lap.get("is_pit_out_lap"))
        personal = dur is not None and dur < best.get(n, float("inf"))
        if personal:
            best[n] = dur
        rows.append({
            "abbr": abbr[n], "number": num, "time_ms": _ms(dur), "started_at": _dt(lap["date_start"]) if lap.get("date_start") else None,
            "s1_ms": _ms(lap.get("duration_sector_1")), "s2_ms": _ms(lap.get("duration_sector_2")), "s3_ms": _ms(lap.get("duration_sector_3")),
            "compound": compound, "tyre_life": age, "stint": stint, "position": None,
            "pit_in": pit_in, "pit_out": pit_out, "personal_best": personal, "deleted": False, "accurate": dur is not None and not (pit_in or pit_out),
        })
        if lap.get("date_start") and dur is not None:
            nxt = raw[i + 1] if i + 1 < len(raw) and raw[i + 1]["driver_number"] == n else None
            start = _dt(lap["date_start"])
            end = _dt(nxt["date_start"]) if nxt and nxt.get("date_start") else start + timedelta(seconds=dur)
            windows.append((abbr[n], num, n, start, end))
    return rows, windows


# ---------- телеметрия ----------

def telemetry(c: Client, key: int, windows: list[tuple], step: Callable[[str], None], tracks: list | None = None) -> Iterator[tuple[str, int, dict]]:
    """Круг за кругом: (код пилота, номер круга, блок как у transform.telemetry_block). По одному пилоту в памяти.

    tracks — если передан, туда же складываются траектории пилотов (координаты уже скачаны, лишних запросов нет).
    """
    by_driver = defaultdict(list)
    for w in windows:
        by_driver[w[2]].append(w)
    for i, (n, laps) in enumerate(by_driver.items(), 1):
        step(f"OpenF1: телеметрия {laps[0][0]} ({i} из {len(by_driver)})")
        first, last = min(w[3] for w in laps), max(w[4] for w in laps)
        car = _chunks(c, "car_data", key, n, first, last)
        loc = _chunks(c, "location", key, n, first, last)
        car_t, loc_t = [s["_t"] for s in car], [s["_t"] for s in loc]
        if tracks is not None:
            _add_track(tracks, laps[0][0], loc)
        for abbr, num, _, start, end in laps:
            block = _block(car[bisect.bisect_left(car_t, start):bisect.bisect_left(car_t, end)], loc, loc_t)
            if block:
                yield abbr, num, block


def tracks(c: Client, key: int, windows: list[tuple], step: Callable[[str], None]) -> list:
    """Только траектории (без телеметрии): координаты каждого пилота за всю гонку → раз в секунду."""
    by_driver = defaultdict(list)
    for w in windows:
        by_driver[w[2]].append(w)
    out: list = []
    for i, (n, laps) in enumerate(by_driver.items(), 1):
        step(f"OpenF1: траектория {laps[0][0]} ({i} из {len(by_driver)})")
        _add_track(out, laps[0][0], _chunks(c, "location", key, n, min(w[3] for w in laps), max(w[4] for w in laps)))
    return out


def _add_track(out: list, abbr: str, loc: list[dict]) -> None:
    t = per_second([(s["_t"], s["x"], s["y"]) for s in loc if s.get("x") or s.get("y")])  # (0, 0) — болид не на трассе
    if t:
        out.append((abbr, *t))


def _chunks(c: Client, endpoint: str, key: int, n: int, first: datetime, last: datetime) -> list[dict]:
    out, t = [], first
    while t < last:
        t2 = t + WINDOW
        out += c.get(endpoint, f"session_key={key}", f"driver_number={n}", f"date>={t.isoformat()}", f"date<{t2.isoformat()}")
        t = t2
    for s in out:
        s["_t"] = _dt(s["date"])
    return sorted(out, key=lambda s: s["_t"])


def _block(car: list[dict], loc: list[dict], loc_t: list[datetime]) -> dict | None:
    if len(car) < 10:
        return None
    t0, dist, prev = car[0]["_t"], 0.0, None
    block = {k: [] for k in ("d", "t", "v", "th", "br", "g", "rpm", "drs", "x", "y")}
    for s in car:
        v = s.get("speed") or 0
        if prev:
            dist += prev[1] / 3.6 * (s["_t"] - prev[0]).total_seconds()  # путь = скорость × время, по кругу, чтобы ошибка не копилась
        prev = (s["_t"], v)
        j = bisect.bisect_right(loc_t, s["_t"]) - 1  # ближайшая прошедшая точка координат
        block["d"].append(round(dist))
        block["t"].append(round((s["_t"] - t0).total_seconds() * 1000))
        block["v"].append(round(v))
        block["th"].append(round(s.get("throttle") or 0))
        block["br"].append(1 if s.get("brake") else 0)
        block["g"].append(s.get("n_gear") or 0)
        block["rpm"].append(round(s.get("rpm") or 0))
        block["drs"].append(s.get("drs") or 0)
        block["x"].append(round(loc[j].get("x") or 0) if j >= 0 else 0)
        block["y"].append(round(loc[j].get("y") or 0) if j >= 0 else 0)
    return block
