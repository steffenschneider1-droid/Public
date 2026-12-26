# Unabhängige Sicherungen und Rückkehr

Diese Werkzeuge laufen auf GitHub ohne ChatGPT und ohne zusätzliche API-Schlüssel.
Sicherungen stehen als eigene Zweige `sicherungen/…` im jeweiligen ursprünglichen Repository.
Die fünf ersten Sicherungszweige vom 26.12.2026 enthalten die zum Abrufzeitpunkt bestätigten
main-Commits. Die GitHub-ZIP-Downloads können zusätzlich auf PC/USB gespeichert werden.
Eine Sicherung im selben GitHub-Konto schützt nicht vor dessen vollständigem Verlust;
deshalb die ZIP-Dateien zusätzlich lokal aufbewahren.

## Sichern

Unter Actions den Workflow „Sichern und Zurück“ öffnen. „Run workflow“, Aktion `sichern`,
erneut „Run workflow“. Der neue Zweig wird nur angelegt, wenn der Name noch nicht besteht.
Ein bestehender Sicherungszweig wird auch bei einem möglichen Fast-forward niemals ersetzt.
Der Workflow hat keinen Zeitplan und verändert keine pausierten ChatGPT-Aufgaben.

## Zurück

1. Vollständigen gewünschten Zweignamen `sicherungen/…` aus der Übersicht kopieren.
2. Im selben Workflow zuerst `pruefen` und den Stand eingeben. Die Ausgabe nennt die Änderungen.
3. Erst für die gewollte Wiederherstellung `zurueck` wählen und `ZURUECK` als Bestätigung eingeben.

Vor dem Zurücksetzen wird der aktuelle main-Stand erneut als Sicherungszweig bewahrt.
Die Wiederherstellung erzeugt einen neuen Commit; bestehende Historie wird nicht umgeschrieben.
Ein gleichzeitig geänderter main-Zweig führt zum Abbruch statt zum Überschreiben.
Die aktuelle GitHub-Actions-Konfiguration, Sicherungsübersicht, Anleitung, Tests und das Sicherungswerkzeug bleiben erhalten,
damit alte Zeitpläne nicht unbemerkt zurückkehren und das Wiederherstellen verfügbar bleibt.

Die Funktion betrifft die Quelldateien genau dieses GitHub-Projekts. Datenbanken, Geräte-
localStorage, Anbieter-Secrets, Anmeldedaten und produktive Cron-/Service-Bindings werden
nicht zurückgesetzt. Eine angeschlossene Cloudflare-Bereitstellung muss anschließend
separat geprüft werden. ChatGPT-Sites-Quellarchive sind nicht automatisch durch das
Zurücksetzen eines ähnlich benannten GitHub-Repositories wiederhergestellt.

## Website-Gesamtsicherungen

Die bisher bestätigten Archive heißen Webseiten-Sicherung-2026-12-21.zip (Grundsicherung)
und Webseiten-Sicherung-2026-12-22.zip (Ergänzung). Die Ergänzung benötigt die Grundsicherung.
Beide enthalten die gesicherten Quellarchive und vollständigen zugänglichen Datenstände;
Einzelheiten und bekannte Lücken stehen in den jeweiligen Manifesten.
Die externe Übertragung ist erst bestätigt, wenn beide Dateien im privaten GitHub-Release
vorhanden sind und Größe/Hash geprüft wurden. Ein vorbereiteter Link ist kein Uploadnachweis.
Das Dashboard benennt diesen Zustand ausdrücklich. Keine Archivdateien werden automatisch gelöscht.
