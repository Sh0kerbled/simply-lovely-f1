import pytest

from apps.analytics.models import PageView
from apps.analytics.services import report

pytestmark = pytest.mark.django_db
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"


def track(client, ua=UA, **data):
    return client.post("/api/track/", {"path": "/shop", "lang": "ru", **data}, content_type="application/json", HTTP_USER_AGENT=ua)


def test_track_and_report(client):
    assert track(client, ref="https://www.instagram.com/x").status_code == 204
    track(client)
    track(client, event="cart_add")
    pv = PageView.objects.order_by("pk")
    assert [(p.referrer_host, p.device) for p in pv[:2]] == [("instagram.com", "phone"), ("", "phone")]
    d = report(7)
    assert (d["visitors"], d["pageviews"]) == (1, 2)
    assert d["funnel"]["shop"] == 1 and d["funnel"]["cart"] == 1


def test_bots_staff_and_junk_skipped(client, staff):
    track(client, ua="Googlebot/2.1")
    assert track(client, path="javascript:alert(1)").status_code == 400
    client.force_login(staff)
    track(client)
    assert PageView.objects.count() == 0
