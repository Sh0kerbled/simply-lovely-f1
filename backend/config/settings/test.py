from .base import *  # noqa: F401,F403
from .base import env

# Тесты по умолчанию на SQLite — быстро и без докера. Для проверки на Postgres: DATABASE_URL=... pytest
DATABASES = {"default": env.db("DATABASE_URL", default="sqlite://:memory:")}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
REST_FRAMEWORK = {
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_THROTTLE_RATES": {"orders": "1000/min", "track": "1000/min", "password_reset": "1000/min"},
}
MEDIA_ROOT = BASE_DIR / "test-media"  # noqa: F405
