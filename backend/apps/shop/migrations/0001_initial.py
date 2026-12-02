import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Product",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("sku", models.SlugField(max_length=64, unique=True, verbose_name="артикул")),
                ("name", models.CharField(max_length=200, verbose_name="название")),
                (
                    "team",
                    models.CharField(
                        choices=[
                            ("MER", "Mercedes"),
                            ("FER", "Ferrari"),
                            ("MCL", "McLaren"),
                            ("RBR", "Red Bull Racing"),
                            ("AST", "Aston Martin"),
                            ("WIL", "Williams"),
                            ("VCARB", "Racing Bulls"),
                            ("ALP", "Alpine"),
                        ],
                        max_length=8,
                        verbose_name="команда",
                    ),
                ),
                (
                    "category",
                    models.CharField(
                        choices=[
                            ("cap", "Кепки"),
                            ("tee", "Футболки"),
                            ("polo", "Поло"),
                            ("hoodie", "Худи"),
                            ("jacket", "Куртки"),
                            ("acc", "Аксессуары"),
                        ],
                        max_length=8,
                        verbose_name="категория",
                    ),
                ),
                ("price", models.DecimalField(decimal_places=2, max_digits=10, verbose_name="цена")),
                ("currency", models.CharField(default="USD", max_length=3, verbose_name="валюта")),
                (
                    "sizes",
                    models.JSONField(
                        blank=True,
                        default=list,
                        help_text='Например ["S","M","L"]. Пусто — один размер.',
                        verbose_name="размеры",
                    ),
                ),
                ("stock", models.PositiveIntegerField(default=0, verbose_name="остаток")),
                ("position", models.PositiveIntegerField(default=0, verbose_name="порядок (популярность)")),
                ("is_active", models.BooleanField(default=True, verbose_name="в продаже")),
                ("source_url", models.URLField(blank=True, verbose_name="источник цены")),
                ("price_checked_at", models.DateField(blank=True, null=True, verbose_name="цена проверена")),
            ],
            options={
                "verbose_name": "товар",
                "verbose_name_plural": "товары",
                "ordering": ["position", "id"],
                "indexes": [models.Index(fields=["team", "category"], name="shop_product_team_cat_idx")],
            },
        ),
        migrations.CreateModel(
            name="Order",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("number", models.CharField(max_length=20, unique=True, verbose_name="номер")),
                ("session_key", models.CharField(blank=True, db_index=True, max_length=40)),
                ("idempotency_key", models.UUIDField(unique=True, verbose_name="ключ повтора")),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("created", "Создан"),
                            ("processing", "В обработке"),
                            ("shipped", "Отправлен"),
                            ("delivered", "Доставлен"),
                            ("cancelled", "Отменён"),
                        ],
                        default="created",
                        max_length=12,
                        verbose_name="статус",
                    ),
                ),
                ("total", models.DecimalField(decimal_places=2, max_digits=10, verbose_name="сумма")),
                ("currency", models.CharField(default="USD", max_length=3, verbose_name="валюта")),
                ("kzt_rate", models.DecimalField(decimal_places=2, max_digits=10, verbose_name="курс ₸ за 1 $")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="создан")),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="orders",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "заказ",
                "verbose_name_plural": "заказы",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="OrderItem",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=200, verbose_name="название на момент покупки")),
                ("size", models.CharField(blank=True, max_length=8, verbose_name="размер")),
                ("quantity", models.PositiveIntegerField(verbose_name="кол-во")),
                ("unit_price", models.DecimalField(decimal_places=2, max_digits=10, verbose_name="цена на момент покупки")),
                (
                    "order",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE, related_name="items", to="shop.order"
                    ),
                ),
                (
                    "product",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="order_items", to="shop.product"
                    ),
                ),
            ],
            options={
                "verbose_name": "позиция заказа",
                "verbose_name_plural": "позиции заказа",
            },
        ),
    ]
