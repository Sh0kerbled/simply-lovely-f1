from django.core.management.base import BaseCommand, CommandError

from apps.f1data.models import Session
from apps.f1data.services import IngestError, find_session, ingest_session


class Command(BaseCommand):
    help = "Загрузить одну сессию: результаты, круги и телеметрию. Пример: ingest_session 2025 Monaco R"

    def add_arguments(self, parser):
        parser.add_argument("year", type=int)
        parser.add_argument("event", help="номер этапа или часть названия/страны/города")
        parser.add_argument("kind", help="/".join(Session.Kind.values))
        parser.add_argument("--results-source", choices=["fastf1", "openf1"], help="откуда результаты и круги (по умолчанию — настройка из админки)")
        parser.add_argument("--telemetry-source", choices=["fastf1", "openf1"], help="откуда телеметрия (по умолчанию — настройка из админки)")
        parser.add_argument("--no-telemetry", action="store_true", help="только результаты и круги (быстро, мало памяти)")

    def handle(self, year, event, kind, no_telemetry, results_source, telemetry_source, **opts):
        try:
            session = find_session(year, event, kind)
            self.stdout.write(f"{session}…")
            ingest_session(session, telemetry=not no_telemetry, results_source=results_source, telemetry_source=telemetry_source)
        except IngestError as e:
            raise CommandError(str(e)) from e
        except Exception as e:  # noqa: BLE001 — причина уже записана в Session.error
            raise CommandError(f"Загрузка не удалась: {e}") from e
        self.stdout.write(self.style.SUCCESS("Готово"))
