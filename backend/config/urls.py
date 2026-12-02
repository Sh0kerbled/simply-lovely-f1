from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.shortcuts import redirect
from django.urls import include, path

from apps.accounts.services import is_verified_staff

admin.site.site_header = "Simply Lovely F1 — админка"
# Стандартная Django admin — запасной вход. Пускает только после нашей формы с 2FA,
# иначе через неё можно было бы обойти второй шаг.
admin.site.has_permission = is_verified_staff
admin.site.login = lambda request, extra_context=None: redirect("/admin/login")

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/shop/", include("apps.shop.urls")),
    path("api/f1/", include("apps.f1data.urls")),
    path("api/admin/", include("apps.backoffice.urls")),
    path("api/", include("apps.analytics.urls")),
    # ссылка из письма «новый пароль» (шаблоны — из django.contrib.admin)
    path(
        "accounts/reset/<uidb64>/<token>/",
        auth_views.PasswordResetConfirmView.as_view(success_url="/accounts/reset/done/"),
        name="password_reset_confirm",
    ),
    path("accounts/reset/done/", auth_views.PasswordResetCompleteView.as_view(), name="password_reset_complete"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
