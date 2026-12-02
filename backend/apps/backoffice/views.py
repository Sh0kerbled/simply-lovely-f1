"""API админки. Всё только для сотрудников, вошедших через нашу форму (с 2FA, если она настроена)."""

from django.contrib.auth import get_user_model
from django.db.models import Count, Prefetch, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.services import is_verified_staff
from apps.f1data.models import Session, SourceSettings, busy
from apps.analytics.services import report
from apps.shop.models import Order, OrderItem, Product

from . import data, services
from .serializers import AdminProductSerializer, AdminUserSerializer, OrderDetailSerializer, OrderRowSerializer, StatusSerializer


class IsVerifiedStaff(BasePermission):
    def has_permission(self, request, view):
        return is_verified_staff(request)


class StaffView(APIView):
    permission_classes = [IsVerifiedStaff]


def orders_qs():
    return Order.objects.select_related("user").annotate(items_count=Sum("items__quantity"))


class OverviewView(StaffView):
    def get(self, request):
        data = services.overview()
        data["recent"] = OrderRowSerializer(orders_qs()[:5], many=True).data
        return Response(data)


class AnalyticsView(StaffView):
    def get(self, request):
        days = {"7": 7, "30": 30, "90": 90}.get(request.query_params.get("days", ""), 30)
        return Response(report(days))


class OrderListView(StaffView):
    def get(self, request):
        qs = orders_qs()
        st, q = request.query_params.get("status"), request.query_params.get("q", "").strip()
        counts = dict(Order.objects.order_by().values_list("status").annotate(n=Count("id")))
        if st in Order.Status.values:
            qs = qs.filter(status=st)
        if q:
            qs = qs.filter(Q(number__icontains=q) | Q(user__email__icontains=q) | Q(user__first_name__icontains=q) | Q(user__last_name__icontains=q))
        return Response({"counts": counts, "results": OrderRowSerializer(qs[:200], many=True).data})


class OrderDetailView(StaffView):
    def get_order(self, number):
        qs = orders_qs().prefetch_related(Prefetch("items", queryset=OrderItem.objects.order_by("pk")), "status_changes")
        return get_object_or_404(qs, number=number)

    def get(self, request, number):
        return Response(OrderDetailSerializer(self.get_order(number)).data)

    def patch(self, request, number):
        data = StatusSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.change_status(self.get_order(number), data.validated_data["status"], request.user)
        return Response(OrderDetailSerializer(self.get_order(number)).data)


class ProductListView(StaffView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        qs = Product.objects.filter(deleted_at=None).order_by("position", "pk")
        team, q = request.query_params.get("team"), request.query_params.get("q", "").strip()
        if team:
            qs = qs.filter(team=team)
        if q:
            qs = qs.filter(name__icontains=q)
        return Response({"total": Product.objects.filter(deleted_at=None).count(), "results": AdminProductSerializer(qs, many=True).data})

    def post(self, request):
        s = AdminProductSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data, status=status.HTTP_201_CREATED)


class ProductDetailView(StaffView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def patch(self, request, pk):
        s = AdminProductSerializer(get_object_or_404(Product, pk=pk, deleted_at=None), data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)

    def delete(self, request, pk):
        p = get_object_or_404(Product, pk=pk, deleted_at=None)
        p.deleted_at = timezone.now()
        p.save(update_fields=["deleted_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductRestoreView(StaffView):
    def post(self, request, pk):
        p = get_object_or_404(Product, pk=pk, deleted_at__isnull=False)
        p.deleted_at = None
        p.save(update_fields=["deleted_at"])
        return Response(AdminProductSerializer(p).data)


def users_qs():
    # не orders=…: у User уже есть обратная связь orders (Order.user), имя конфликтует
    return get_user_model().objects.annotate(orders_count=Count("orders")).order_by("-is_staff", "date_joined")


class UserListView(StaffView):
    def get(self, request):
        qs = users_qs()
        return Response({"me": request.user.pk, "can_edit": request.user.is_superuser, "results": AdminUserSerializer(qs, many=True).data})


class UserDetailView(StaffView):
    def patch(self, request, pk):
        if not request.user.is_superuser:
            return Response({"error": "superuser_only"}, status=status.HTTP_403_FORBIDDEN)
        if pk == request.user.pk:
            return Response({"error": "self"}, status=status.HTTP_400_BAD_REQUEST)  # себе снять доступ нельзя
        user = get_object_or_404(get_user_model(), pk=pk)
        user.is_staff = bool(request.data.get("is_staff"))
        user.save(update_fields=["is_staff"])
        return Response(AdminUserSerializer(users_qs().get(pk=pk)).data)


class DataView(StaffView):
    def get(self, request):
        year = request.query_params.get("year", "")
        return Response(data.listing(int(year) if year.isdigit() else None))


class DataSeasonView(StaffView):
    """Скачать календарь сезона. Занимает секунды, поэтому ждём ответа (в отдельном процессе)."""

    def post(self, request):
        year = request.data.get("year")
        if not isinstance(year, int) or not 2018 <= year <= timezone.now().year + 1:
            return Response({"error": "bad_year"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            r = data.run_command("ingest_season", str(year), wait=120)
        except Exception:  # noqa: BLE001 — таймаут или не запустился процесс
            return Response({"error": "ingest_failed", "message": "FastF1 не ответил за 2 минуты"}, status=status.HTTP_502_BAD_GATEWAY)
        if r.returncode:
            return Response({"error": "ingest_failed", "message": (r.stderr.strip().splitlines() or ["Неизвестная ошибка"])[-1]}, status=status.HTTP_502_BAD_GATEWAY)
        return Response(data.listing(year))


class DataLoadView(StaffView):
    def post(self, request, pk):
        session = get_object_or_404(Session.objects.select_related("event"), pk=pk)
        other = busy()
        if other:
            return Response({"error": "busy", "message": f"Уже грузится {other}"}, status=status.HTTP_409_CONFLICT)
        args = ["ingest_session", str(session.event.year), str(session.event.round), session.kind]
        data.run_command(*args, *([] if request.data.get("telemetry", True) else ["--no-telemetry"]))
        return Response(status=status.HTTP_202_ACCEPTED)


class DataSourcesView(StaffView):
    """Какой источник (auto / fastf1 / openf1) использовать для календаря, результатов и телеметрии."""

    def put(self, request):
        new = {f: request.data[f] for f in SourceSettings.FIELDS if f in request.data}
        bad = [f for f, v in new.items() if v not in SourceSettings.Source.values]
        if bad:
            return Response({"error": "bad_source", "fields": bad}, status=status.HTTP_400_BAD_REQUEST)
        cfg = SourceSettings.get()
        for f, v in new.items():
            setattr(cfg, f, v)
        cfg.save()
        return Response(data.sources())
