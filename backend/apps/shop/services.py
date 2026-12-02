"""Бизнес-логика магазина. Views только вызывают эти функции.

«Купить» = создать заказ. Платежей нет. Правила (см. CLAUDE.md §8):
- одна транзакция; остатки блокируются select_for_update;
- цена берётся из БД на момент покупки, клиентской цене не верим;
- повтор с тем же idempotency_key возвращает уже созданный заказ, а не дубль.
"""

import secrets
from dataclasses import dataclass
from decimal import Decimal

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import F

from .models import Order, OrderItem, Product

MAX_QTY_PER_LINE = 10


@dataclass(frozen=True)
class CartLine:
    sku: str
    size: str
    quantity: int


class OrderError(Exception):
    """Заказ нельзя создать. `code` уходит во фронт, `details` — что именно не так."""

    def __init__(self, code: str, details: list[dict] | None = None):
        super().__init__(code)
        self.code = code
        self.details = details or []


def kzt_rate() -> Decimal:
    return Decimal(settings.SHOP_KZT_PER_USD)


def _new_order_number() -> str:
    while True:
        number = f"SL-2026-{secrets.randbelow(900_000) + 100_000}"
        if not Order.objects.filter(number=number).exists():
            return number


def place_order(*, lines: list[CartLine], idempotency_key, user=None, session_key: str = "") -> tuple[Order, bool]:
    """Создаёт заказ. Возвращает (order, created). created=False — это повтор уже оформленного заказа."""
    existing = Order.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        return existing, False
    try:
        return _create(lines, idempotency_key, user, session_key), True
    except IntegrityError:
        # Два одинаковых запроса пришли одновременно: второй упёрся в unique — отдаём первый.
        existing = Order.objects.filter(idempotency_key=idempotency_key).first()
        if existing:
            return existing, False
        raise


@transaction.atomic
def _create(lines, idempotency_key, user, session_key) -> Order:
    if not lines:
        raise OrderError("empty_cart")

    skus = sorted({line.sku for line in lines})
    # order_by('pk') — блокируем строки всегда в одном порядке, чтобы два заказа не ждали друг друга по кругу.
    products = {p.sku: p for p in Product.objects.select_for_update().filter(sku__in=skus, is_active=True, deleted_at=None).order_by("pk")}

    problems = []
    need: dict[str, int] = {}
    for line in lines:
        product = products.get(line.sku)
        if product is None:
            problems.append({"sku": line.sku, "reason": "not_found"})
            continue
        if not 1 <= line.quantity <= MAX_QTY_PER_LINE:
            problems.append({"sku": line.sku, "reason": "bad_quantity"})
        if (line.size or "") not in (product.sizes or [""]):
            problems.append({"sku": line.sku, "reason": "bad_size", "size": line.size})
        need[line.sku] = need.get(line.sku, 0) + line.quantity
    if problems:
        raise OrderError("invalid_items", problems)

    short = [
        {"sku": sku, "reason": "out_of_stock", "available": products[sku].stock}
        for sku, qty in need.items()
        if products[sku].stock < qty
    ]
    if short:
        raise OrderError("out_of_stock", short)

    total = sum((products[line.sku].price * line.quantity for line in lines), Decimal("0"))
    order = Order.objects.create(
        number=_new_order_number(),
        user=user if user is not None and user.is_authenticated else None,
        session_key=session_key or "",
        idempotency_key=idempotency_key,
        total=total,
        currency="USD",
        kzt_rate=kzt_rate(),
    )
    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            product=products[line.sku],
            name=products[line.sku].name,
            size=line.size or "",
            quantity=line.quantity,
            unit_price=products[line.sku].price,
        )
        for line in lines
    )
    for sku, qty in need.items():
        Product.objects.filter(pk=products[sku].pk).update(stock=F("stock") - qty)
    return order
