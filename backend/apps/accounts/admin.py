from django.contrib import admin

from .models import LoginFailure, TwoFactor


@admin.register(TwoFactor)
class TwoFactorAdmin(admin.ModelAdmin):
    list_display = ["user", "created_at"]
    exclude = ["secret", "last_step"]  # ключ не показываем; новый — командой setup_2fa


@admin.register(LoginFailure)
class LoginFailureAdmin(admin.ModelAdmin):
    list_display = ["ip", "at"]
