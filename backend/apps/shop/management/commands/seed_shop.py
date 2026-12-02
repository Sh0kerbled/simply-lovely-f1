"""Заливает каталог из apps/shop/data/catalog.json. Повторный запуск обновляет цены/названия, остатки не трогает."""

import json
from pathlib import Path

from django.core.management.base import BaseCommand

from apps.shop.models import Product

CATALOG = Path(__file__).resolve().parents[2] / "data" / "catalog.json"


class Command(BaseCommand):
    help = "Загрузить демо-каталог магазина (реальные цены F1 Store)"

    def add_arguments(self, parser):
        parser.add_argument("--stock", type=int, default=25, help="остаток для новых товаров")

    def handle(self, *args, stock, **options):
        items = json.loads(CATALOG.read_text(encoding="utf-8"))
        created = 0
        for item in items:
            sku = item.pop("sku")
            _, is_new = Product.objects.update_or_create(sku=sku, defaults=item, create_defaults={**item, "stock": stock})
            created += is_new
        self.stdout.write(self.style.SUCCESS(f"Каталог: {len(items)} товаров, новых {created}"))
