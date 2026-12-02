"""Своя аналитика без cookies (CLAUDE.md §8 «Аналитика»).

Посетитель = sha256(дата + SECRET_KEY + IP + User-Agent)[:16]. Соль меняется каждые сутки и нигде не хранится,
поэтому один человек в разные дни — разные посетители, а сам IP восстановить нельзя.
shortcut: сырые просмотры копятся без ограничения; когда таблица станет большой — команда, сворачивающая
старше 90 дней в дневные итоги.
"""

import hashlib
import re
from datetime import timedelta
from urllib.parse import urlparse

from django.conf import settings
from django.db.models import Count
from django.db.models.functions import ExtractHour, TruncDate
from django.utils import timezone

from apps.accounts.services import client_ip

from .models import PageView

BOT_RE = re.compile(r"bot|crawl|spider|slurp|headless|lighthouse|python|curl|wget|httpclient|preview", re.I)
SOURCES = [("google.", "Google"), ("yandex.", "Яндекс"), ("t.me", "Telegram"), ("telegram", "Telegram"),
           ("instagram", "Instagram"), ("github", "GitHub")]


def visitor_hash(ip: str, ua: str, day) -> str:
    return hashlib.sha256(f"{day.isoformat()}|{settings.SECRET_KEY}|{ip}|{ua}".encode()).hexdigest()[:16]


def device_of(ua: str) -> str:
    u = ua.lower()
    if "ipad" in u or "tablet" in u or ("android" in u and "mobi" not in u):
        return PageView.Device.TABLET
    if "mobi" in u or "iphone" in u:
        return PageView.Device.PHONE
    return PageView.Device.DESKTOP


def record(request, *, path: str, lang: str = "", event: str = PageView.Event.VIEW, ref: str | None = None) -> bool:
    """ref=None — переход внутри сайта; строка (можно пустую) — первый просмотр, откуда пришёл человек."""
    ua = request.META.get("HTTP_USER_AGENT", "")
    if not ua or BOT_RE.search(ua) or request.user.is_staff:
        return False
    host = ""
    if ref is not None:
        host = (urlparse(ref).hostname or "").removeprefix("www.")
        if not host or host == request.get_host().split(":")[0]:
            host = "direct"
    PageView.objects.create(
        visitor=visitor_hash(client_ip(request), ua, timezone.localdate()),
        path=path, lang=lang, event=event, referrer_host=host[:100], device=device_of(ua),
    )
    return True


def source_label(host: str) -> str:
    if host == "direct":
        return "Прямые заходы"
    return next((label for key, label in SOURCES if key in host), host)


def report(days: int, now=None) -> dict:
    """Сырые цифры за последние `days` дней (включая сегодня) и за такой же период до них.
    Дельты, проценты и подписи считает фронт."""
    now = now or timezone.now()
    today = timezone.localdate(now)
    start, prev_start = today - timedelta(days=days - 1), today - timedelta(days=2 * days - 1)
    views = PageView.objects.filter(event=PageView.Event.VIEW)
    cur = views.filter(created_at__date__gte=start)
    prev = views.filter(created_at__date__gte=prev_start, created_at__date__lt=start)

    def visitors(qs):
        return qs.values("visitor").distinct().count()

    by_day = {r["d"]: r for r in cur.annotate(d=TruncDate("created_at")).values("d").annotate(pv=Count("id"), vis=Count("visitor", distinct=True))}
    series = []
    for i in range(days):
        d = start + timedelta(days=i)
        r = by_day.get(d, {})
        series.append({"date": d.isoformat(), "visitors": r.get("vis", 0), "pageviews": r.get("pv", 0)})

    sources: dict[str, int] = {}
    for r in cur.exclude(referrer_host="").values("referrer_host").annotate(v=Count("visitor", distinct=True)):
        label = source_label(r["referrer_host"])
        sources[label] = sources.get(label, 0) + r["v"]

    hours = [0] * 24
    for r in cur.annotate(h=ExtractHour("created_at")).values("h").annotate(n=Count("id")):
        hours[r["h"]] = r["n"]

    from apps.shop.models import Order  # отложенный импорт: аналитика не должна зависеть от магазина при загрузке

    return {
        "days": days,
        "start": start.isoformat(),
        "end": today.isoformat(),
        "visitors": visitors(cur),
        "pageviews": cur.count(),
        "prev_visitors": visitors(prev),
        "prev_pageviews": prev.count(),
        "live": PageView.objects.filter(created_at__gte=now - timedelta(minutes=5)).values("visitor").distinct().count(),
        "series": series,
        "pages": list(cur.values("path").annotate(pageviews=Count("id"), visitors=Count("visitor", distinct=True)).order_by("-pageviews")[:10]),
        "sources": sorted(({"label": k, "visitors": v} for k, v in sources.items()), key=lambda x: -x["visitors"])[:8],
        "devices": {r["device"]: r["v"] for r in cur.values("device").annotate(v=Count("visitor", distinct=True))},
        "langs": {r["lang"]: r["v"] for r in cur.exclude(lang="").values("lang").annotate(v=Count("visitor", distinct=True))},
        "hours": hours,
        "funnel": {
            "shop": visitors(cur.filter(path__startswith="/shop")),
            "cart": PageView.objects.filter(event=PageView.Event.CART_ADD, created_at__date__gte=start).values("visitor").distinct().count(),
            "orders": Order.objects.filter(created_at__date__gte=start).count(),
        },
    }
