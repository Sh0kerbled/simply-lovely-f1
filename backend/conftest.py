import pytest
from django.contrib.auth import get_user_model

PASSWORD = "correct-horse-42"


@pytest.fixture
def staff(db):
    return get_user_model().objects.create_user("dauren", "admin@simplylovely.kz", PASSWORD, is_staff=True, is_superuser=True, first_name="Даурен")


@pytest.fixture
def staff_client(client, staff):
    """Сотрудник, вошедший через нашу форму (2FA не настроена → вход сразу)."""
    r = client.post("/api/auth/admin/login/", {"email": staff.email, "password": PASSWORD}, content_type="application/json")
    assert r.status_code == 200, r.content
    return client
