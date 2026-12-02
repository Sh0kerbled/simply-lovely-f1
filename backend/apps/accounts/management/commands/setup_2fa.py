"""Подключить приложение-аутентификатор администратору: python manage.py setup_2fa admin@mail.kz

Печатает otpauth-ссылку (вставить в 1Password / сделать из неё QR) и 10 резервных кодов.
Повторный запуск выдаёт новый ключ и новые коды — старые перестают работать."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.accounts import services, totp
from apps.accounts.models import TwoFactor


class Command(BaseCommand):
    help = "Выдать ключ 2FA и резервные коды сотруднику"

    def add_arguments(self, parser):
        parser.add_argument("email")

    def handle(self, *args, email, **options):
        user = get_user_model().objects.filter(email__iexact=email).first()
        if user is None or not user.is_staff:
            raise CommandError(f"Нет сотрудника с email {email} (нужен is_staff)")
        secret = totp.new_secret()
        TwoFactor.objects.update_or_create(user=user, defaults={"secret": secret, "last_step": 0})
        codes = services.new_backup_codes(user)
        self.stdout.write(self.style.SUCCESS(f"2FA для {user.email} включена.\n"))
        self.stdout.write("Ключ (ввести вручную):  " + secret)
        self.stdout.write("Ссылка для приложения:  " + totp.provisioning_uri(secret, user.email) + "\n")
        self.stdout.write("Резервные коды — сохраните, каждый работает один раз:")
        for c in codes:
            self.stdout.write("  " + c)
