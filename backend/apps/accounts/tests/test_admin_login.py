import time

import pytest
from django.contrib.auth import get_user_model

from apps.accounts import services, totp
from apps.accounts.models import TwoFactor
from conftest import PASSWORD

pytestmark = pytest.mark.django_db
LOGIN, OTP, ME = "/api/auth/admin/login/", "/api/auth/admin/otp/", "/api/auth/admin/me/"


def post(client, url, **data):
    return client.post(url, data, content_type="application/json")


def test_login_without_2fa(client, staff):
    assert client.get(ME).json() == {"staff": False}
    r = post(client, LOGIN, email="ADMIN@simplylovely.kz", password=PASSWORD)  # email без учёта регистра
    assert r.json()["step"] == "done"
    assert client.get(ME).json()["staff"] is True


def test_wrong_password_counts_down_then_locks(client, staff):
    for left in (4, 3, 2, 1):
        r = post(client, LOGIN, email=staff.email, password="nope")
        assert (r.status_code, r.json()) == (400, {"error": "invalid", "attempts_left": left})
    r = post(client, LOGIN, email=staff.email, password="nope")
    assert r.status_code == 429 and r.json()["retry_after"] > 0
    # даже верный пароль не пускает, пока блок
    assert post(client, LOGIN, email=staff.email, password=PASSWORD).status_code == 429


def test_unknown_email_same_answer(client, staff):
    r = post(client, LOGIN, email="nobody@mail.kz", password=PASSWORD)
    assert r.json()["error"] == "invalid"


def test_customer_gets_no_access(client):
    get_user_model().objects.create_user("aigerim", "aigerim.n@mail.kz", PASSWORD)
    r = post(client, LOGIN, email="aigerim.n@mail.kz", password=PASSWORD)
    assert (r.status_code, r.json()["error"]) == (403, "no_access")
    assert client.get(ME).json()["staff"] is False


def test_2fa_flow_replay_and_trust(client, staff):
    secret = totp.new_secret()
    TwoFactor.objects.create(user=staff, secret=secret)
    assert post(client, LOGIN, email=staff.email, password=PASSWORD).json() == {"step": "otp", "email": staff.email}
    assert client.get(ME).json()["staff"] is False  # пароль верный, но без кода не вошли

    r = post(client, OTP, code="000000")
    assert r.json()["error"] == "bad_code"

    code = totp.code_at(secret, int(time.time() // totp.STEP))
    r = post(client, OTP, code=code, trust=True)
    assert r.json()["step"] == "done" and services.TRUST_COOKIE in r.cookies
    assert client.get(ME).json()["staff"] is True

    # тот же код повторно не проходит
    client.post("/api/auth/admin/logout/")
    client.cookies.pop(services.TRUST_COOKIE)
    post(client, LOGIN, email=staff.email, password=PASSWORD)
    assert post(client, OTP, code=code).json()["error"] == "bad_code"


def test_trusted_device_skips_code(client, staff):
    TwoFactor.objects.create(user=staff, secret=totp.new_secret())
    client.cookies[services.TRUST_COOKIE] = services.trust_cookie_value(staff)
    assert post(client, LOGIN, email=staff.email, password=PASSWORD).json()["step"] == "done"


def test_backup_code_works_once(client, staff):
    TwoFactor.objects.create(user=staff, secret=totp.new_secret())
    code = services.new_backup_codes(staff)[0]
    post(client, LOGIN, email=staff.email, password=PASSWORD)
    assert post(client, OTP, code=code.lower(), backup=True).json()["step"] == "done"
    client.post("/api/auth/admin/logout/")
    post(client, LOGIN, email=staff.email, password=PASSWORD)
    assert post(client, OTP, code=code, backup=True).json()["error"] == "bad_code"


def test_require_2fa_setting(client, staff, settings):
    settings.ADMIN_REQUIRE_2FA = True
    r = post(client, LOGIN, email=staff.email, password=PASSWORD)
    assert (r.status_code, r.json()["error"]) == (403, "2fa_not_set")


def test_api_and_django_admin_need_our_login(client, staff):
    assert client.get("/api/admin/overview/").status_code == 403
    client.force_login(staff)  # вошёл в обход формы (без флага 2FA)
    assert client.get("/api/admin/overview/").status_code == 403
    r = client.get("/django-admin/")
    assert r.status_code == 302 and "/login" in r["Location"]
    post(client, LOGIN, email=staff.email, password=PASSWORD)
    assert client.get("/api/admin/overview/").status_code == 200


def test_password_reset_same_answer(client, staff, mailoutbox):
    assert post(client, "/api/auth/password-reset/", email=staff.email).json() == {"ok": True}
    assert post(client, "/api/auth/password-reset/", email="nobody@mail.kz").json() == {"ok": True}
    assert len(mailoutbox) == 1 and "/accounts/reset/" in mailoutbox[0].body
