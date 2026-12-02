from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Simply Lovely F1 — админка"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/shop/", include("apps.shop.urls")),
]
