from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import services
from .models import PageView


class TrackSerializer(serializers.Serializer):
    path = serializers.RegexField(r"^/[^\s]{0,199}$")
    lang = serializers.ChoiceField(choices=["ru", "kz", "en"], required=False, default="")
    event = serializers.ChoiceField(choices=PageView.Event.values, required=False, default=PageView.Event.VIEW)
    ref = serializers.CharField(max_length=500, required=False, allow_blank=True)  # только у первого просмотра


class TrackView(APIView):
    """Маячок от фронта: POST при каждой смене страницы и при «В корзину». Отвечает 204 всегда, кроме мусора."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "track"

    def post(self, request):
        data = TrackSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        v = data.validated_data
        services.record(request, path=v["path"], lang=v["lang"], event=v["event"], ref=v.get("ref"))
        return Response(status=status.HTTP_204_NO_CONTENT)
