from django.urls import path

from . import views

urlpatterns = [
    path("overview/", views.OverviewView.as_view(), name="bo-overview"),
    path("analytics/", views.AnalyticsView.as_view(), name="bo-analytics"),
    path("orders/", views.OrderListView.as_view(), name="bo-orders"),
    path("orders/<str:number>/", views.OrderDetailView.as_view(), name="bo-order"),
    path("products/", views.ProductListView.as_view(), name="bo-products"),
    path("products/<int:pk>/", views.ProductDetailView.as_view(), name="bo-product"),
    path("products/<int:pk>/restore/", views.ProductRestoreView.as_view(), name="bo-product-restore"),
    path("data/", views.DataView.as_view(), name="bo-data"),
    path("data/sources/", views.DataSourcesView.as_view(), name="bo-data-sources"),
    path("data/season/", views.DataSeasonView.as_view(), name="bo-data-season"),
    path("data/sessions/<int:pk>/load/", views.DataLoadView.as_view(), name="bo-data-load"),
    path("users/", views.UserListView.as_view(), name="bo-users"),
    path("users/<int:pk>/", views.UserDetailView.as_view(), name="bo-user"),
]
