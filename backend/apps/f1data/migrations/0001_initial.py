import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Event",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("year", models.PositiveSmallIntegerField(verbose_name="сезон")),
                ("round", models.PositiveSmallIntegerField(verbose_name="номер этапа")),
                ("name", models.CharField(max_length=120, verbose_name="название")),
                ("official_name", models.CharField(blank=True, max_length=200, verbose_name="официальное название")),
                ("country", models.CharField(max_length=80, verbose_name="страна")),
                ("location", models.CharField(max_length=80, verbose_name="город")),
                ("format", models.CharField(blank=True, max_length=20, verbose_name="формат")),
                ("date", models.DateField(verbose_name="день гонки")),
            ],
            options={"ordering": ["year", "round"]},
        ),
        migrations.CreateModel(
            name="Driver",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("abbr", models.CharField(max_length=3, unique=True, verbose_name="код")),
                ("number", models.PositiveSmallIntegerField(blank=True, null=True, verbose_name="номер")),
                ("full_name", models.CharField(max_length=120, verbose_name="имя")),
                ("country_code", models.CharField(blank=True, max_length=3)),
                ("photo", models.FileField(blank=True, upload_to="drivers/", verbose_name="фото")),
            ],
            options={"ordering": ["abbr"]},
        ),
        migrations.CreateModel(
            name="Session",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("FP1", "Практика 1"),
                            ("FP2", "Практика 2"),
                            ("FP3", "Практика 3"),
                            ("SQ", "Спринт-квалификация"),
                            ("S", "Спринт"),
                            ("Q", "Квалификация"),
                            ("R", "Гонка"),
                        ],
                        max_length=3,
                    ),
                ),
                ("name", models.CharField(max_length=40, verbose_name="название у FastF1")),
                ("starts_at", models.DateTimeField(blank=True, null=True, verbose_name="начало (UTC)")),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("new", "Не загружена"),
                            ("loading", "Загружается"),
                            ("loaded", "Загружена"),
                            ("error", "Ошибка"),
                        ],
                        default="new",
                        max_length=8,
                    ),
                ),
                ("step", models.CharField(blank=True, max_length=60, verbose_name="текущий шаг загрузки")),
                ("error", models.TextField(blank=True, verbose_name="ошибка")),
                ("started_at", models.DateTimeField(blank=True, null=True, verbose_name="загрузка началась")),
                ("loaded_at", models.DateTimeField(blank=True, null=True)),
                ("has_telemetry", models.BooleanField(default=False)),
                (
                    "event",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="sessions", to="f1data.event"),
                ),
            ],
            options={"ordering": ["event__year", "event__round", "starts_at"]},
        ),
        migrations.CreateModel(
            name="Result",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("team_name", models.CharField(max_length=80)),
                ("team_color", models.CharField(blank=True, max_length=6)),
                ("position", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("grid", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("status", models.CharField(blank=True, max_length=40)),
                ("points", models.DecimalField(decimal_places=1, default=0, max_digits=5)),
                ("laps", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("time_ms", models.IntegerField(blank=True, null=True, verbose_name="время, мс")),
                ("q1_ms", models.IntegerField(blank=True, null=True)),
                ("q2_ms", models.IntegerField(blank=True, null=True)),
                ("q3_ms", models.IntegerField(blank=True, null=True)),
                (
                    "driver",
                    models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="results", to="f1data.driver"),
                ),
                (
                    "session",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="results", to="f1data.session"),
                ),
            ],
            options={"ordering": ["session", "position"]},
        ),
        migrations.CreateModel(
            name="Lap",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("number", models.PositiveSmallIntegerField()),
                ("time_ms", models.IntegerField(blank=True, null=True)),
                ("s1_ms", models.IntegerField(blank=True, null=True)),
                ("s2_ms", models.IntegerField(blank=True, null=True)),
                ("s3_ms", models.IntegerField(blank=True, null=True)),
                ("compound", models.CharField(blank=True, max_length=12)),
                ("tyre_life", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("stint", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("position", models.PositiveSmallIntegerField(blank=True, null=True)),
                ("pit_in", models.BooleanField(default=False)),
                ("pit_out", models.BooleanField(default=False)),
                ("personal_best", models.BooleanField(default=False)),
                ("deleted", models.BooleanField(default=False)),
                ("accurate", models.BooleanField(default=False)),
                (
                    "driver",
                    models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="laps", to="f1data.driver"),
                ),
                (
                    "session",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="laps", to="f1data.session"),
                ),
            ],
            options={"ordering": ["session", "driver", "number"]},
        ),
        migrations.CreateModel(
            name="LapTelemetry",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("data", models.JSONField()),
                (
                    "lap",
                    models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="telemetry", to="f1data.lap"),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="event",
            constraint=models.UniqueConstraint(fields=("year", "round"), name="f1_event_year_round_uniq"),
        ),
        migrations.AddConstraint(
            model_name="session",
            constraint=models.UniqueConstraint(fields=("event", "kind"), name="f1_session_event_kind_uniq"),
        ),
        migrations.AddConstraint(
            model_name="result",
            constraint=models.UniqueConstraint(fields=("session", "driver"), name="f1_result_session_driver_uniq"),
        ),
        migrations.AddConstraint(
            model_name="lap",
            constraint=models.UniqueConstraint(fields=("session", "driver", "number"), name="f1_lap_session_driver_num_uniq"),
        ),
    ]
