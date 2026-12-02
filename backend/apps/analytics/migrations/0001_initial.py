from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="PageView",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("visitor", models.CharField(max_length=16)),
                ("path", models.CharField(max_length=200)),
                (
                    "event",
                    models.CharField(
                        choices=[("view", "Просмотр"), ("cart_add", "В корзину")], default="view", max_length=10
                    ),
                ),
                ("referrer_host", models.CharField(blank=True, max_length=100)),
                ("lang", models.CharField(blank=True, max_length=2)),
                (
                    "device",
                    models.CharField(
                        choices=[("phone", "Телефон"), ("desktop", "Компьютер"), ("tablet", "Планшет")], max_length=8
                    ),
                ),
            ],
            options={
                "verbose_name": "просмотр",
                "verbose_name_plural": "просмотры",
                "indexes": [models.Index(fields=["created_at"], name="analytics_pv_created_idx")],
            },
        ),
    ]
