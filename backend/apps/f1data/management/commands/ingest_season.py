from django.core.management.base import BaseCommand, CommandError

from apps.f1data.services import IngestError, ingest_season


class Command(BaseCommand):
    help = "Загрузить календарь сезона (этапы и сессии) из FastF1. Данные сессий не трогает."

    def add_arguments(self, parser):
        parser.add_argument("year", type=int)

    def handle(self, year, **opts):
        try:
            n = ingest_season(year)
        except IngestError as e:
            raise CommandError(str(e)) from e
        self.stdout.write(self.style.SUCCESS(f"Сезон {year}: этапов {n}"))
