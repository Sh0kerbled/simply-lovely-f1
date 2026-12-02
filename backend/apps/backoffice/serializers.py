import secrets

from django.contrib.auth import get_user_model
from django.utils.text import slugify
from rest_framework import serializers

from apps.shop.models import Order, Product

from . import services

SIZES = ["XS", "S", "M", "L", "XL", "XXL"]
MAX_PHOTO = 5 * 1024 * 1024
# Проверяем содержимое, а не расширение: переименованный .exe с именем photo.jpg не пройдёт.
MAGIC = [(b"\xff\xd8\xff", "jpg"), (b"\x89PNG\r\n\x1a\n", "png")]


def image_kind(head: bytes) -> str | None:
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return next((kind for sig, kind in MAGIC if head.startswith(sig)), None)


class OrderRowSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    email = serializers.SerializerMethodField()
    items_count = serializers.IntegerField(read_only=True)
    total_kzt = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["number", "customer", "email", "created_at", "status", "items_count", "total", "total_kzt"]

    def get_customer(self, o):
        return services.customer(o)[0]

    def get_email(self, o):
        return services.customer(o)[1]

    def get_total_kzt(self, o):
        return services.kzt(o)


class OrderDetailSerializer(OrderRowSerializer):
    items = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()

    class Meta(OrderRowSerializer.Meta):
        fields = [*OrderRowSerializer.Meta.fields, "kzt_rate", "items", "history"]

    def get_items(self, o):
        return [{"name": i.name, "size": i.size, "quantity": i.quantity, "unit_price": str(i.unit_price),
                 "sum_kzt": int(round(i.unit_price * i.quantity * o.kzt_rate))} for i in o.items.all()]

    def get_history(self, o):
        return [{"status": "created", "at": o.created_at}] + [{"status": c.status, "at": c.at} for c in o.status_changes.all()]


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)


class AdminProductSerializer(serializers.ModelSerializer):
    sizes = serializers.JSONField(required=False)  # из формы приходит строкой '["S","M"]'; [] = один размер

    class Meta:
        model = Product
        fields = ["id", "sku", "name", "team", "category", "price", "currency", "sizes", "stock", "is_active", "source_url", "photo"]
        read_only_fields = ["id", "sku", "currency"]
        extra_kwargs = {"source_url": {"required": True, "allow_blank": False}}

    def validate_name(self, v):
        if not v.strip():
            raise serializers.ValidationError("Введите название товара")
        return v.strip()

    def validate_price(self, v):
        if v <= 0:
            raise serializers.ValidationError("Цена должна быть больше нуля")
        return v

    def validate_sizes(self, v):
        if not isinstance(v, list) or any(s not in SIZES for s in v) or len(set(v)) != len(v):
            raise serializers.ValidationError("Размеры: " + ", ".join(SIZES) + " или пусто (один размер)")
        return [s for s in SIZES if s in v]  # порядок как в магазине

    def validate_source_url(self, v):
        if not v.startswith("https://"):
            raise serializers.ValidationError("Ссылка должна начинаться с https://")
        return v

    def validate_photo(self, f):
        if f.size > MAX_PHOTO:
            raise serializers.ValidationError("Файл больше 5 МБ")
        head = f.read(12)
        f.seek(0)
        kind = image_kind(head)
        if kind is None:
            raise serializers.ValidationError("Нужен JPG, PNG или WebP")
        f.name = f"{secrets.token_hex(8)}.{kind}"  # своё имя: не доверяем имени файла от клиента
        return f

    def create(self, data):
        data["sku"] = f"{slugify(data['name'])[:48] or 'item'}-{secrets.token_hex(3)}"
        return super().create(data)

    def to_representation(self, obj):
        d = super().to_representation(obj)
        d["photo"] = obj.photo.url if obj.photo else None
        return d


class AdminUserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    orders = serializers.IntegerField(source="orders_count", read_only=True)

    class Meta:
        model = get_user_model()
        fields = ["id", "name", "email", "date_joined", "orders", "is_staff"]

    def get_name(self, u):
        return u.get_full_name() or u.get_username()
