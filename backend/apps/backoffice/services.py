from datetime import timedelta

from django.db import transaction
from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.f1data.models import Session
from apps.shop.models import Order, OrderStatusChange, Product

LOW_STOCK = 5


def kzt(order: Order) -> int:
    return int(round(order.total * order.kzt_rate))


def customer(order: Order) -> tuple[str, str]:
    """(имя, email). Пока нет регистрации (M4) все заказы гостевые."""
    u = order.user
    if u is None:
        return "Гость", ""
    return u.get_full_name() or u.get_username(), u.email


def last_ingest():
    s = Session.objects.filter(status=Session.Status.LOADED).select_related("event").order_by("-loaded_at").first()
    return {"name": s.event.name + " · " + s.label, "at": s.loaded_at} if s else None


def overview(now=None) -> dict:
    now = now or timezone.now()
    today = timezone.localdate(now)
    first = today - timedelta(days=13)
    live = Product.objects.filter(deleted_at=None)
    low = live.filter(stock__lte=LOW_STOCK).order_by("stock", "name")
    revenue = (
        Order.objects.exclude(status=Order.Status.CANCELLED)
        .filter(created_at__gte=now - timedelta(days=7))
        .aggregate(s=Sum(ExpressionWrapper(F("total") * F("kzt_rate"), output_field=DecimalField(max_digits=16, decimal_places=4))))["s"]
    )
    per_day = {r["d"]: r["n"] for r in Order.objects.filter(created_at__date__gte=first).annotate(d=TruncDate("created_at")).values("d").annotate(n=Count("id"))}
    return {
        "new_orders": Order.objects.filter(status=Order.Status.CREATED).count(),
        "revenue_7d_kzt": int(round(revenue or 0)),
        "low_stock_count": low.count(),
        "low_stock": [{"id": p.pk, "name": p.name, "team": p.team, "stock": p.stock} for p in low[:5]],
        "orders_by_day": [{"date": (first + timedelta(days=i)).isoformat(), "orders": per_day.get(first + timedelta(days=i), 0)} for i in range(14)],
        "last_ingest": last_ingest(),
    }


@transaction.atomic
def change_status(order: Order, status: str, by) -> Order:
    if status == order.status:
        return order
    order.status = status
    order.save(update_fields=["status", "updated_at"])
    OrderStatusChange.objects.create(order=order, status=status, by=by)
    return order
