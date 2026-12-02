"""Эталонные векторы RFC 6238, приложение B (SHA1, 8 цифр, ключ "12345678901234567890")."""

import pytest

from apps.accounts import totp

KEY = b"12345678901234567890"


@pytest.mark.parametrize(
    "t, code",
    [(59, "94287082"), (1111111109, "07081804"), (1111111111, "14050471"), (1234567890, "89005924"), (2000000000, "69279037")],
)
def test_rfc6238_vectors(t, code):
    assert totp.code_at(KEY, t // totp.STEP, digits=8) == code


def test_window_and_format():
    s = totp.new_secret()
    now = 1_800_000_000
    step = now // totp.STEP
    assert totp.match_step(s, totp.code_at(s, step), now) == step
    assert totp.match_step(s, totp.code_at(s, step - 1), now) == step - 1  # часы отстают на шаг
    assert totp.match_step(s, totp.code_at(s, step - 2), now) is None
    assert totp.match_step(s, "12345", now) is None
    assert totp.match_step(s, "abcdef", now) is None
