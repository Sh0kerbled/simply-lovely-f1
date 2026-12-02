"""TOTP (RFC 6238) на стандартной библиотеке — тот же алгоритм, что в Google Authenticator / 1Password.

Почему не django-otp: это 30 строк, их легко проверить эталонными векторами RFC (tests/test_totp.py),
а лишняя зависимость тянет свои модели и админку. См. docs/context/DECISIONS.md.
"""

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote

STEP = 30  # секунд на один код
WINDOW = 1  # принимаем соседний шаг: часы телефона и сервера могут разойтись на ~30 с


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode()  # 160 бит, как советует RFC 4226


def code_at(secret: str | bytes, step: int, digits: int = 6) -> str:
    key = secret if isinstance(secret, bytes) else base64.b32decode(secret)
    mac = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    off = mac[-1] & 0x0F
    num = struct.unpack(">I", mac[off : off + 4])[0] & 0x7FFFFFFF
    return str(num % 10**digits).zfill(digits)


def match_step(secret: str, code: str, now: float | None = None) -> int | None:
    """Номер шага, для которого код верен, или None. Сравнение за постоянное время."""
    if not (code.isdigit() and len(code) == 6):
        return None
    step = int((time.time() if now is None else now) // STEP)
    for s in range(step - WINDOW, step + WINDOW + 1):
        if hmac.compare_digest(code_at(secret, s), code):
            return s
    return None


def provisioning_uri(secret: str, email: str, issuer: str = "Simply Lovely F1") -> str:
    """otpauth://-ссылка — её превращают в QR или вставляют в приложение вручную."""
    return f"otpauth://totp/{quote(issuer)}:{quote(email)}?secret={secret}&issuer={quote(issuer)}&period={STEP}&digits=6"
