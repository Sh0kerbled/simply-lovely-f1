"""Траектории болидов для повтора гонки: координаты раз в секунду (линейно между отсчётами источника).

Без pandas — общий код для OpenF1 и FastF1. Раз в секунду хватает: между точками фронт тоже ведёт линейно,
а данных в ~4 раза меньше, чем у источника (~3,7 Гц).
"""

from datetime import datetime, timedelta


def per_second(samples: list[tuple[datetime, float, float]]) -> tuple[datetime, list[int], list[int]] | None:
    """[(время UTC, x, y)] → (время первой точки, x[], y[]) с шагом 1 с. Меньше двух точек → None."""
    pts = sorted(samples, key=lambda s: s[0])
    if len(pts) < 2:
        return None
    start, end = pts[0][0].replace(microsecond=0), pts[-1][0]
    xs: list[int] = []
    ys: list[int] = []
    t, j = start, 0
    while t <= end:
        while j < len(pts) - 2 and pts[j + 1][0] <= t:
            j += 1
        a, b = pts[j], pts[j + 1]
        span = (b[0] - a[0]).total_seconds()
        w = min(1.0, max(0.0, (t - a[0]).total_seconds() / span)) if span > 0 else 0.0
        xs.append(round(a[1] + (b[1] - a[1]) * w))
        ys.append(round(a[2] + (b[2] - a[2]) * w))
        t += timedelta(seconds=1)
    return start, xs, ys
