from django.db import models


class PageView(models.Model):
    """Один просмотр страницы (или событие «в корзину»). Без cookies и без IP: visitor — хэш с суточной солью."""

    class Device(models.TextChoices):
        PHONE = "phone", "Телефон"
        DESKTOP = "desktop", "Компьютер"
        TABLET = "tablet", "Планшет"

    class Event(models.TextChoices):
        VIEW = "view", "Просмотр"
        CART_ADD = "cart_add", "В корзину"

    created_at = models.DateTimeField(auto_now_add=True)
    visitor = models.CharField(max_length=16)
    path = models.CharField(max_length=200)
    event = models.CharField(max_length=10, choices=Event.choices, default=Event.VIEW)
    referrer_host = models.CharField(max_length=100, blank=True)
    lang = models.CharField(max_length=2, blank=True)
    device = models.CharField(max_length=8, choices=Device.choices)

    class Meta:
        indexes = [models.Index(fields=["created_at"], name="analytics_pv_created_idx")]
        verbose_name = "просмотр"
        verbose_name_plural = "просмотры"

    def __str__(self):
        return f"{self.path} · {self.created_at:%Y-%m-%d %H:%M}"
