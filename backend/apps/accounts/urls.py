from django.urls import path

from . import views

urlpatterns = [
    path("session/", views.SessionView.as_view(), name="auth-session"),
    path("admin/me/", views.AdminMeView.as_view(), name="admin-me"),
    path("admin/login/", views.AdminLoginView.as_view(), name="admin-login"),
    path("admin/otp/", views.AdminOtpView.as_view(), name="admin-otp"),
    path("admin/logout/", views.AdminLogoutView.as_view(), name="admin-logout"),
    path("password-reset/", views.PasswordResetView.as_view(), name="api-password-reset"),
]
