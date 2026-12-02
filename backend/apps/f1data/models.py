from datetime import timedelta

from django.db import models
from django.utils import timezone


class Event(models.Model):
    """Этап сезона (Гран-при)."""

    year = models.PositiveSmallIntegerField("сезон")
    round = models.PositiveSmallIntegerField("номер этапа")
    name = models.CharField("название", max_length=120)
    official_name = models.CharField("официальное название", max_length=200, blank=True)
    country = models.CharField("страна", max_length=80)
    location = models.CharField("город", max_length=80)
    format = models.CharField("формат", max_length=20, blank=True)  # conventional / sprint / sprint_qualifying …
    date = models.DateField("день гонки")

    class Meta:
        ordering = ["year", "round"]
        constraints = [models.UniqueConstraint(fields=["year", "round"], name="f1_event_year_round_uniq")]

    def __str__(self):
        return f"{self.year} R{self.round} {self.name}"


class Session(models.Model):
    class Kind(models.TextChoices):
        FP1 = "FP1", "Практика 1"
        FP2 = "FP2", "Практика 2"
        FP3 = "FP3", "Практика 3"
        SQ = "SQ", "Спринт-квалификация"
        S = "S", "Спринт"
        Q = "Q", "Квалификация"
        R = "R", "Гонка"

    class Status(models.TextChoices):
        NEW = "new", "Не загружена"
        LOADING = "loading", "Загружается"
        LOADED = "loaded", "Загружена"
        ERROR = "error", "Ошибка"

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="sessions")
    kind = models.CharField(max_length=3, choices=Kind.choices)
    name = models.CharField("название у FastF1", max_length=40)
    starts_at = models.DateTimeField("начало (UTC)", null=True, blank=True)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.NEW)
    step = models.CharField("текущий шаг загрузки", max_length=60, blank=True)
    error = models.TextField("ошибка", blank=True)
    started_at = models.DateTimeField("загрузка началась", null=True, blank=True)
    loaded_at = models.DateTimeField(null=True, blank=True)
    has_telemetry = models.BooleanField(default=False)

    class Meta:
        ordering = ["event__year", "event__round", "starts_at"]
        constraints = [models.UniqueConstraint(fields=["event", "kind"], name="f1_session_event_kind_uniq")]

    @property
    def label(self):
        return self.get_kind_display()

    def __str__(self):
        return f"{self.event} {self.kind}"

    def is_stale(self, hours=3) -> bool:
        """«Загружается» дольше трёх часов — процесс, скорее всего, умер (перезапуск, нехватка памяти)."""
        return self.status == self.Status.LOADING and (not self.started_at or timezone.now() - self.started_at > timedelta(hours=hours))


class Driver(models.Model):
    abbr = models.CharField("код", max_length=3, unique=True)
    number = models.PositiveSmallIntegerField("номер", null=True, blank=True)
    full_name = models.CharField("имя", max_length=120)
    country_code = models.CharField(max_length=3, blank=True)
    photo = models.FileField("фото", upload_to="drivers/", blank=True)  # загружает владелец, из интернета не качаем

    class Meta:
        ordering = ["abbr"]

    def __str__(self):
        return self.abbr


class Result(models.Model):
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name="results")
    driver = models.ForeignKey(Driver, on_delete=models.PROTECT, related_name="results")
    team_name = models.CharField(max_length=80)
    team_color = models.CharField(max_length=6, blank=True)
    position = models.PositiveSmallIntegerField(null=True, blank=True)
    grid = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(max_length=40, blank=True)  # Finished, +1 Lap, Retired …
    points = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    laps = models.PositiveSmallIntegerField(null=True, blank=True)
    time_ms = models.IntegerField("время, мс", null=True, blank=True)  # как отдаёт FastF1: победитель — полное время, остальные — отставание
    q1_ms = models.IntegerField(null=True, blank=True)
    q2_ms = models.IntegerField(null=True, blank=True)
    q3_ms = models.IntegerField(null=True, blank=True)

    class Meta:
        ordering = ["session", "position"]
        constraints = [models.UniqueConstraint(fields=["session", "driver"], name="f1_result_session_driver_uniq")]


class Lap(models.Model):
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name="laps")
    driver = models.ForeignKey(Driver, on_delete=models.PROTECT, related_name="laps")
    number = models.PositiveSmallIntegerField()
    time_ms = models.IntegerField(null=True, blank=True)
    s1_ms = models.IntegerField(null=True, blank=True)
    s2_ms = models.IntegerField(null=True, blank=True)
    s3_ms = models.IntegerField(null=True, blank=True)
    compound = models.CharField(max_length=12, blank=True)
    tyre_life = models.PositiveSmallIntegerField(null=True, blank=True)
    stint = models.PositiveSmallIntegerField(null=True, blank=True)
    position = models.PositiveSmallIntegerField(null=True, blank=True)  # только гонка и спринт
    pit_in = models.BooleanField(default=False)
    pit_out = models.BooleanField(default=False)
    personal_best = models.BooleanField(default=False)
    deleted = models.BooleanField(default=False)  # круг аннулирован (track limits и т.п.)
    accurate = models.BooleanField(default=False)

    class Meta:
        ordering = ["session", "driver", "number"]
        constraints = [models.UniqueConstraint(fields=["session", "driver", "number"], name="f1_lap_session_driver_num_uniq")]


class LapTelemetry(models.Model):
    """Телеметрия одного круга одним блоком: массивы одинаковой длины. Строк в БД в ~700 раз меньше, чем по точке.

    Ключи data: d — дистанция (м), t — время от начала круга (мс), v — скорость, th — газ 0–100,
    br — тормоз 0/1, g — передача, rpm, drs, x и y — координаты на трассе (1/10 м).
    """

    lap = models.OneToOneField(Lap, on_delete=models.CASCADE, related_name="telemetry")
    data = models.JSONField()
