from django.urls import path

from . import views

urlpatterns = [
    path("products/", views.ProductListView.as_view(), name="shop-products"),
    path("orders/", views.OrderCreateView.as_view(), name="shop-order-create"),
]
