from django.conf import settings
from django.db import models


class Team(models.TextChoices):
    MERCEDES = "MER", "Mercedes"
    FERRARI = "FER", "Ferrari"
    MCLAREN = "MCL", "McLaren"
    RED_BULL = "RBR", "Red Bull Racing"
    ASTON_MARTIN = "AST", "Aston Martin"
    WILLIAMS = "WIL", "Williams"
    RACING_BULLS = "VCARB", "Racing Bulls"
    ALPINE = "ALP", "Alpine"


class Category(models.TextChoices):
    CAP = "cap", "Кепки"
    TEE = "tee", "Футболки"
    POLO = "polo", "Поло"
    HOODIE = "hoodie", "Худи"
    JACKET = "jacket", "Куртки"
    ACCESSORY = "acc", "Аксессуары"


class Product(models.Model):
    sku = models.SlugField("артикул", max_length=64, unique=True)
    name = models.CharField("название", max_length=200)
    team = models.CharField("команда", max_length=8, choices=Team.choices)
    category = models.CharField("категория", max_length=8, choices=Category.choices)
    price = models.DecimalField("цена", max_digits=10, decimal_places=2)
    currency = models.CharField("валюта", max_length=3, default="USD")
    sizes = models.JSONField("размеры", default=list, blank=True, help_text='Например ["S","M","L"]. Пусто — один размер.')
    stock = models.PositiveIntegerField("остаток", default=0)
    position = models.PositiveIntegerField("порядок (популярность)", default=0)
    is_active = models.BooleanField("в продаже", default=True)
    source_url = models.URLField("источник цены", blank=True)
    price_checked_at = models.DateField("цена проверена", null=True, blank=True)
    photo = models.FileField("фото", upload_to="products/", blank=True)  # проверка «это картинка ≤5 МБ» — backoffice.serializers
    deleted_at = models.DateTimeField("удалён", null=True, blank=True)  # мягкое удаление: товар остаётся в старых заказах

    class Meta:
        ordering = ["position", "id"]
        verbose_name = "товар"
        verbose_name_plural = "товары"
        indexes = [models.Index(fields=["team", "category"], name="shop_product_team_cat_idx")]

    def __str__(self):
        return self.name


class Order(models.Model):
    class Status(models.TextChoices):
        CREATED = "created", "Создан"
        PROCESSING = "processing", "В обработке"
        SHIPPED = "shipped", "Отправлен"
        DELIVERED = "delivered", "Доставлен"
        CANCELLED = "cancelled", "Отменён"

    number = models.CharField("номер", max_length=20, unique=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    # Пока нет входа (M4) — гостевой заказ привязан к сессии браузера.
    session_key = models.CharField(max_length=40, blank=True, db_index=True)
    idempotency_key = models.UUIDField("ключ повтора", unique=True)
    status = models.CharField("статус", max_length=12, choices=Status.choices, default=Status.CREATED)
    total = models.DecimalField("сумма", max_digits=10, decimal_places=2)
    currency = models.CharField("валюта", max_length=3, default="USD")
    kzt_rate = models.DecimalField("курс ₸ за 1 $", max_digits=10, decimal_places=2)
    created_at = models.DateTimeField("создан", auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "заказ"
        verbose_name_plural = "заказы"

    def __str__(self):
        return self.number


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="order_items")
    name = models.CharField("название на момент покупки", max_length=200)
    size = models.CharField("размер", max_length=8, blank=True)
    quantity = models.PositiveIntegerField("кол-во")
    unit_price = models.DecimalField("цена на момент покупки", max_digits=10, decimal_places=2)

    class Meta:
        verbose_name = "позиция заказа"
        verbose_name_plural = "позиции заказа"

    def __str__(self):
        return f"{self.name} × {self.quantity}"

    @property
    def line_total(self):
        return self.unit_price * self.quantity


class OrderStatusChange(models.Model):
    """История смены статуса из админки (вкладка «История» в шторке заказа)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_changes")
    status = models.CharField(max_length=12, choices=Order.Status.choices)
    by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["at"]

    def __str__(self):
        return f"{self.order} → {self.status}"
