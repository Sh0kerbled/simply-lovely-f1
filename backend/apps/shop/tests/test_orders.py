import uuid
from decimal import Decimal

import pytest
from django.core.management import call_command

from apps.shop.models import Order, Product
from apps.shop.services import CartLine, OrderError, place_order

pytestmark = pytest.mark.django_db


@pytest.fixture
def cap():
    return Product.objects.create(sku="cap", name="Team Cap", team="MER", category="cap", price=Decimal("57.00"), stock=5)


@pytest.fixture
def tee():
    return Product.objects.create(
        sku="tee", name="Team Tee", team="FER", category="tee", price=Decimal("83.00"), stock=3, sizes=["S", "M", "L"]
    )


def test_order_uses_db_price_and_decrements_stock(cap, tee):
    order, created = place_order(
        lines=[CartLine("cap", "", 2), CartLine("tee", "M", 1), CartLine("tee", "L", 1)], idempotency_key=uuid.uuid4()
    )
    assert created
    assert order.number.startswith("SL-2026-")
    assert order.total == Decimal("57.00") * 2 + Decimal("83.00") * 2
    assert order.items.count() == 3
    cap.refresh_from_db()
    tee.refresh_from_db()
    assert (cap.stock, tee.stock) == (3, 1)


def test_same_key_returns_same_order(cap):
    key = uuid.uuid4()
    first, created1 = place_order(lines=[CartLine("cap", "", 1)], idempotency_key=key)
    second, created2 = place_order(lines=[CartLine("cap", "", 1)], idempotency_key=key)
    assert (created1, created2) == (True, False)
    assert first.pk == second.pk
    cap.refresh_from_db()
    assert cap.stock == 4  # списали один раз


def test_out_of_stock_changes_nothing(cap):
    with pytest.raises(OrderError) as e:
        place_order(lines=[CartLine("cap", "", 6)], idempotency_key=uuid.uuid4())
    assert e.value.code == "out_of_stock"
    cap.refresh_from_db()
    assert cap.stock == 5
    assert Order.objects.count() == 0


def test_stock_is_checked_across_sizes(tee):
    with pytest.raises(OrderError) as e:
        place_order(lines=[CartLine("tee", "S", 2), CartLine("tee", "M", 2)], idempotency_key=uuid.uuid4())
    assert e.value.code == "out_of_stock"


@pytest.mark.parametrize("line", [CartLine("tee", "", 1), CartLine("tee", "XXXL", 1), CartLine("cap", "M", 1), CartLine("nope", "", 1)])
def test_invalid_lines(cap, tee, line):
    with pytest.raises(OrderError) as e:
        place_order(lines=[line], idempotency_key=uuid.uuid4())
    assert e.value.code == "invalid_items"


def test_inactive_product_cannot_be_bought(cap):
    cap.is_active = False
    cap.save()
    with pytest.raises(OrderError):
        place_order(lines=[CartLine("cap", "", 1)], idempotency_key=uuid.uuid4())


def test_api_flow(client, cap, tee):
    r = client.get("/api/shop/products/")
    assert r.status_code == 200
    assert {p["sku"] for p in r.json()["results"]} == {"cap", "tee"}

    body = {"idempotency_key": str(uuid.uuid4()), "items": [{"sku": "tee", "size": "M", "quantity": 2}]}
    r1 = client.post("/api/shop/orders/", body, content_type="application/json")
    r2 = client.post("/api/shop/orders/", body, content_type="application/json")
    assert (r1.status_code, r2.status_code) == (201, 200)
    assert r1.json()["number"] == r2.json()["number"]
    assert r1.json()["items_count"] == 2
    assert r1.json()["total"] == "166.00"


def test_api_out_of_stock_is_409(client, tee):
    body = {"idempotency_key": str(uuid.uuid4()), "items": [{"sku": "tee", "size": "M", "quantity": 4}]}
    r = client.post("/api/shop/orders/", body, content_type="application/json")
    assert r.status_code == 409
    assert r.json()["error"] == "out_of_stock"


def test_api_rejects_garbage(client):
    r = client.post("/api/shop/orders/", {"items": []}, content_type="application/json")
    assert r.status_code == 400


def test_seed_shop_is_idempotent():
    call_command("seed_shop")
    call_command("seed_shop")
    assert Product.objects.count() == 25
    assert Product.objects.filter(stock=25).count() == 25
