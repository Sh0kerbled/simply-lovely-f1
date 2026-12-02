"""Вход в админку: пароль → (код из приложения или резервный) → сессия с флагом VERIFIED.

Правила из макета AdminLoginU: 5 ошибок с одного адреса → блок на 15 минут; ошибка кода тоже считается
(иначе 6 цифр перебираются); ответ «неверный email или пароль» одинаковый для любой причины.
"""

import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.core import signing
from django.utils import timezone

from . import totp
from .models import BackupCode, LoginFailure

MAX_FAILS = 5
LOCK = timedelta(minutes=15)
REMEMBER = timedelta(days=14)
TRUST_DAYS = 30
TRUST_COOKIE = "slf1_trust"
TRUST_SALT = "slf1.admin.trust"
VERIFIED = "slf1_2fa"  # ключ сессии: вход прошёл через нашу форму (с кодом, если он настроен)
PENDING = "slf1_pending"  # ключ сессии: пароль верный, ждём код
PENDING_TTL = 300  # секунд на ввод кода
BACKUP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # без 0/O и 1/I


def client_ip(request) -> str:
    # shortcut: доверяем X-Forwarded-For от nginx; без прокси перед Django заголовок можно подделать — тогда брать REMOTE_ADDR.
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return (fwd.split(",")[0].strip() if fwd else "") or request.META.get("REMOTE_ADDR") or "0.0.0.0"


def lock_state(ip: str) -> tuple[int, int]:
    """(ошибок за 15 минут, секунд до разблокировки — 0, если вход открыт)."""
    now = timezone.now()
    LoginFailure.objects.filter(at__lt=now - LOCK).delete()
    recent = LoginFailure.objects.filter(ip=ip).order_by("-at")
    n = recent.count()
    if n < MAX_FAILS:
        return n, 0
    return n, max(1, int((recent[0].at + LOCK - now).total_seconds()))


def record_failure(ip: str) -> tuple[int, int]:
    LoginFailure.objects.create(ip=ip)
    return lock_state(ip)


def clear_failures(ip: str) -> None:
    LoginFailure.objects.filter(ip=ip).delete()


def check_credentials(email: str, password: str):
    """Пользователь с таким email и паролем или None. Время ответа не выдаёт, есть ли такой email."""
    User = get_user_model()
    user = User.objects.filter(email__iexact=email.strip()).order_by("pk").first() if email.strip() else None
    if user is None:
        User().set_password(password)  # та же работа хэширования, что и при настоящей проверке
        return None
    return user if user.is_active and user.check_password(password) else None


def _hash_backup(code: str) -> str:
    return hashlib.sha256(code.upper().replace("-", "").strip().encode()).hexdigest()


def new_backup_codes(user, n: int = 10) -> list[str]:
    user.backup_codes.all().delete()
    codes = []
    for _ in range(n):
        raw = "".join(secrets.choice(BACKUP_ALPHABET) for _ in range(8))
        codes.append(f"{raw[:4]}-{raw[4:]}")
    BackupCode.objects.bulk_create(BackupCode(user=user, code_hash=_hash_backup(c)) for c in codes)
    return codes


def verify_second_factor(user, code: str, backup: bool) -> bool:
    if backup:
        bc = user.backup_codes.filter(used_at=None, code_hash=_hash_backup(code)).first()
        if bc is None:
            return False
        bc.used_at = timezone.now()
        bc.save(update_fields=["used_at"])
        return True
    tf = getattr(user, "two_factor", None)
    step = totp.match_step(tf.secret, code.strip()) if tf else None
    if step is None or step <= tf.last_step:  # тот же код второй раз не пройдёт
        return False
    tf.last_step = step
    tf.save(update_fields=["last_step"])
    return True


def has_2fa(user) -> bool:
    return hasattr(user, "two_factor")


def trusted_device(request, user) -> bool:
    try:
        return signing.loads(request.COOKIES.get(TRUST_COOKIE, ""), salt=TRUST_SALT, max_age=TRUST_DAYS * 86400) == user.pk
    except signing.BadSignature:
        return False


def trust_cookie_value(user) -> str:
    return signing.dumps(user.pk, salt=TRUST_SALT)


def complete_login(request, user, remember: bool) -> None:
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    request.session[VERIFIED] = True
    request.session.set_expiry(int(REMEMBER.total_seconds()) if remember else 0)


def is_verified_staff(request) -> bool:
    u = request.user
    return bool(u.is_authenticated and u.is_active and u.is_staff and request.session.get(VERIFIED))


def require_2fa() -> bool:
    return getattr(settings, "ADMIN_REQUIRE_2FA", False)
