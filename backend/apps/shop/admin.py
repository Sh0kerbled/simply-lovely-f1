from django.contrib import admin

from .models import Order, OrderItem, Product


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "team", "category", "price", "currency", "stock", "position", "is_active"]
    list_editable = ["stock", "position", "is_active"]
    list_filter = ["team", "category", "is_active"]
    search_fields = ["name", "sku"]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["product", "name", "size", "quantity", "unit_price"]
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "status", "total", "currency", "user", "created_at"]
    list_editable = ["status"]
    list_filter = ["status", "created_at"]
    search_fields = ["number", "user__username", "user__email"]
    readonly_fields = ["number", "user", "session_key", "idempotency_key", "total", "currency", "kzt_rate", "created_at", "updated_at"]
    inlines = [OrderItemInline]
