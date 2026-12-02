import time

from django.contrib.auth import get_user_model, logout
from django.contrib.auth.forms import PasswordResetForm
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import services as s


@method_decorator(ensure_csrf_cookie, name="dispatch")
class SessionView(APIView):
    """SPA дёргает это при старте: получает csrftoken-cookie и знает, вошёл ли пользователь."""

    def get(self, request):
        user = request.user
        return Response({"authenticated": user.is_authenticated, "username": user.get_username() if user.is_authenticated else None})


def _me(request) -> dict:
    u = request.user
    if not s.is_verified_staff(request):
        return {"staff": False}
    return {"staff": True, "name": u.get_full_name() or u.get_username(), "email": u.email, "superuser": u.is_superuser}


def _locked(retry: int) -> Response:
    return Response({"error": "locked", "retry_after": retry}, status=status.HTTP_429_TOO_MANY_REQUESTS)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class AdminMeView(APIView):
    def get(self, request):
        return Response(_me(request))


class AdminLoginView(APIView):
    def post(self, request):
        ip = s.client_ip(request)
        fails, retry = s.lock_state(ip)
        if retry:
            return _locked(retry)
        email, password = str(request.data.get("email", "")), str(request.data.get("password", ""))
        remember = bool(request.data.get("remember"))
        user = s.check_credentials(email, password)
        if user is None:
            fails, retry = s.record_failure(ip)
            if retry:
                return _locked(retry)
            return Response({"error": "invalid", "attempts_left": s.MAX_FAILS - fails}, status=status.HTTP_400_BAD_REQUEST)
        s.clear_failures(ip)
        if not user.is_staff:
            return Response({"error": "no_access"}, status=status.HTTP_403_FORBIDDEN)
        if not s.has_2fa(user):
            if s.require_2fa():
                return Response({"error": "2fa_not_set"}, status=status.HTTP_403_FORBIDDEN)
        elif not s.trusted_device(request, user):
            request.session[s.PENDING] = {"uid": user.pk, "remember": remember, "at": time.time()}
            return Response({"step": "otp", "email": user.email})
        s.complete_login(request, user, remember)
        return Response({"step": "done", **_me(request)})


class AdminOtpView(APIView):
    def post(self, request):
        pending = request.session.get(s.PENDING)
        if not pending or time.time() - pending["at"] > s.PENDING_TTL:
            request.session.pop(s.PENDING, None)
            return Response({"error": "expired"}, status=status.HTTP_400_BAD_REQUEST)
        ip = s.client_ip(request)
        fails, retry = s.lock_state(ip)
        if retry:
            return _locked(retry)
        user = get_user_model().objects.filter(pk=pending["uid"], is_active=True, is_staff=True).first()
        ok = user is not None and s.verify_second_factor(user, str(request.data.get("code", "")), bool(request.data.get("backup")))
        if not ok:
            fails, retry = s.record_failure(ip)
            if retry:
                request.session.pop(s.PENDING, None)
                return _locked(retry)
            return Response({"error": "bad_code", "attempts_left": s.MAX_FAILS - fails}, status=status.HTTP_400_BAD_REQUEST)
        s.clear_failures(ip)
        request.session.pop(s.PENDING, None)
        s.complete_login(request, user, pending["remember"])
        resp = Response({"step": "done", **_me(request)})
        if request.data.get("trust"):
            resp.set_cookie(s.TRUST_COOKIE, s.trust_cookie_value(user), max_age=s.TRUST_DAYS * 86400,
                            httponly=True, samesite="Lax", secure=request.is_secure())
        return resp


class AdminLogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetView(APIView):
    """Всегда один и тот же ответ — по нему нельзя узнать, есть ли такой email."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        form = PasswordResetForm({"email": str(request.data.get("email", ""))})
        if form.is_valid():
            form.save(request=request, use_https=request.is_secure())
        return Response({"ok": True})
