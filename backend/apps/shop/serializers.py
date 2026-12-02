from rest_framework import serializers

from .models import Order, Product
from .services import MAX_QTY_PER_LINE


class ProductSerializer(serializers.ModelSerializer):
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = ["sku", "name", "team", "category", "price", "currency", "sizes", "in_stock", "photo"]

    def get_in_stock(self, obj) -> bool:
        return obj.stock > 0

    def to_representation(self, obj):
        data = super().to_representation(obj)
        data["photo"] = obj.photo.url if obj.photo else None  # относительный /media/… — работает через тот же домен
        return data


class CartLineSerializer(serializers.Serializer):
    sku = serializers.SlugField(max_length=64)
    size = serializers.CharField(max_length=8, allow_blank=True, required=False, default="")
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_QTY_PER_LINE)


class PlaceOrderSerializer(serializers.Serializer):
    idempotency_key = serializers.UUIDField()
    items = CartLineSerializer(many=True, allow_empty=False, max_length=30)


class OrderSerializer(serializers.ModelSerializer):
    items_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = ["number", "status", "total", "currency", "kzt_rate", "items_count", "created_at"]

    def get_items_count(self, obj) -> int:
        return sum(i.quantity for i in obj.items.all())
