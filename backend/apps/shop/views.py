from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Product
from .serializers import OrderSerializer, PlaceOrderSerializer, ProductSerializer
from .services import CartLine, OrderError, place_order


class ProductListView(APIView):
    def get(self, request):
        products = Product.objects.filter(is_active=True, deleted_at=None)
        return Response(
            {
                "rate": {"kzt_per_usd": settings.SHOP_KZT_PER_USD, "date": settings.SHOP_KZT_RATE_DATE},
                "results": ProductSerializer(products, many=True).data,
            }
        )


class OrderCreateView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "orders"

    def post(self, request):
        data = PlaceOrderSerializer(data=request.data)
        data.is_valid(raise_exception=True)

        if not request.session.session_key:
            request.session.save()  # гостю нужна сессия, чтобы потом найти свои заказы

        lines = [CartLine(sku=i["sku"], size=i.get("size", ""), quantity=i["quantity"]) for i in data.validated_data["items"]]
        try:
            order, created = place_order(
                lines=lines,
                idempotency_key=data.validated_data["idempotency_key"],
                user=request.user,
                session_key=request.session.session_key,
            )
        except OrderError as e:
            code = status.HTTP_409_CONFLICT if e.code == "out_of_stock" else status.HTTP_400_BAD_REQUEST
            return Response({"error": e.code, "details": e.details}, status=code)

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
