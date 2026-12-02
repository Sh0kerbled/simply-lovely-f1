from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.response import Response
from rest_framework.views import APIView


@method_decorator(ensure_csrf_cookie, name="dispatch")
class SessionView(APIView):
    """SPA дёргает это при старте: получает csrftoken-cookie и знает, вошёл ли пользователь."""

    def get(self, request):
        user = request.user
        return Response({"authenticated": user.is_authenticated, "username": user.get_username() if user.is_authenticated else None})
