from django.urls import path

from . import api

urlpatterns = [
    path("years/", api.YearsView.as_view()),
    path("calendar/", api.CalendarView.as_view()),
    path("sessions/<int:pk>/", api.SessionView.as_view()),
    path("sessions/<int:pk>/laps/", api.LapsView.as_view()),
    path("sessions/<int:pk>/telemetry/", api.TelemetryView.as_view()),
    path("sessions/<int:pk>/replay/", api.ReplayView.as_view()),
]
