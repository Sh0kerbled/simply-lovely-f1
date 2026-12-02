import uuid
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.shop.models import Product
from apps.shop.services import CartLine, place_order
from conftest import PASSWORD

pytestmark = pytest.mark.django_db
PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 32


@pytest.fixture
def cap():
    return Product.objects.create(sku="cap", name="Team Cap", team="MER", category="cap", price=Decimal("57.00"), stock=3)


def form(**kw):
    data = {"name": "Кепка", "team": "MER", "category": "cap", "price": "57.00", "stock": 4,
            "sizes": "[]", "source_url": "https://shop.example/cap", "is_active": True}
    return {**data, **kw}


def test_overview(staff_client, cap):
    place_order(lines=[CartLine("cap", "", 1)], idempotency_key=uuid.uuid4())
    d = staff_client.get("/api/admin/overview/").json()
    assert d["new_orders"] == 1 and d["low_stock_count"] == 1 and len(d["orders_by_day"]) == 14
    assert d["recent"][0]["customer"] == "Гость" and d["revenue_7d_kzt"] > 0


def test_status_change_writes_history(staff_client, cap):
    order, _ = place_order(lines=[CartLine("cap", "", 1)], idempotency_key=uuid.uuid4())
    url = f"/api/admin/orders/{order.number}/"
    d = staff_client.patch(url, {"status": "shipped"}, content_type="application/json").json()
    assert [h["status"] for h in d["history"]] == ["created", "shipped"]
    assert staff_client.patch(url, {"status": "lost"}, content_type="application/json").status_code == 400
    assert staff_client.get("/api/admin/orders/?status=shipped").json()["counts"] == {"shipped": 1}


def test_create_product_with_photo(staff_client):
    r = staff_client.post("/api/admin/products/", form(photo=SimpleUploadedFile("x.png", PNG)))
    assert r.status_code == 201, r.json()
    assert r.json()["photo"].startswith("/media/products/") and r.json()["photo"].endswith(".png")


@pytest.mark.parametrize("bad,field", [
    ({"photo": SimpleUploadedFile("evil.jpg", b"MZ\x90\0not an image")}, "photo"),
    ({"price": "0"}, "price"),
    ({"source_url": "http://shop.example"}, "source_url"),
    ({"sizes": '["M","XXXL"]'}, "sizes"),
])
def test_product_validation(staff_client, bad, field):
    r = staff_client.post("/api/admin/products/", form(**bad))
    assert r.status_code == 400 and field in r.json()


def test_soft_delete_and_restore(staff_client, client, cap):
    assert staff_client.delete(f"/api/admin/products/{cap.pk}/").status_code == 204
    assert [p["sku"] for p in client.get("/api/shop/products/").json()["results"]] == []
    assert staff_client.post(f"/api/admin/products/{cap.pk}/restore/").status_code == 200
    assert Product.objects.get(pk=cap.pk).deleted_at is None


def test_staff_toggle_rules(staff_client, staff):
    other = get_user_model().objects.create_user("aigerim", "aigerim.n@mail.kz", PASSWORD)
    assert staff_client.patch(f"/api/admin/users/{staff.pk}/", {"is_staff": False}, content_type="application/json").status_code == 400
    r = staff_client.patch(f"/api/admin/users/{other.pk}/", {"is_staff": True}, content_type="application/json")
    assert r.json()["is_staff"] is True
    staff.is_superuser = False
    staff.save()
    assert staff_client.patch(f"/api/admin/users/{other.pk}/", {"is_staff": False}, content_type="application/json").status_code == 403
