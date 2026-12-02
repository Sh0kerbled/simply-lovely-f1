from django.conf import settings
from django.db import models


class TwoFactor(models.Model):
    """Ключ приложения-аутентификатора. Создаётся командой setup_2fa."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="two_factor")
    secret = models.CharField(max_length=64)
    last_step = models.BigIntegerField(default=0)  # последний принятый 30-сек. шаг: один код нельзя ввести дважды
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "2FA-ключ"
        verbose_name_plural = "2FA-ключи"

    def __str__(self):
        return f"2FA · {self.user}"


class BackupCode(models.Model):
    """Резервный код на случай без телефона. Храним только sha256, каждый работает один раз."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="backup_codes")
    code_hash = models.CharField(max_length=64)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "резервный код"
        verbose_name_plural = "резервные коды"

    def __str__(self):
        return f"резервный код · {self.user}"


class LoginFailure(models.Model):
    """Неудачная попытка входа в админку. В БД, а не в кэше: общий счётчик для всех воркеров gunicorn.
    Старше 15 минут — удаляются при следующей проверке."""

    ip = models.GenericIPAddressField()
    at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["ip", "at"], name="accounts_fail_ip_at_idx")]

    def __str__(self):
        return f"{self.ip} · {self.at:%Y-%m-%d %H:%M}"
