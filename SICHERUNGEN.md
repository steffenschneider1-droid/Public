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


## Automatische Ausführung außerhalb von ChatGPT

`.github/workflows/auto-sichern.yml` läuft täglich um 03:00 Uhr Atlantic/Canary,
außerdem manuell und einmal zur Prüfung bei Änderungen am Sicherungsablauf.
GitHub Actions führt normalen Python-/Git-Code aus; ChatGPT ist für diese Läufe
nicht erforderlich. Die bestehenden manuellen Sichern-/Zurück-Schalter bleiben erhalten.

Alle fünf GitHub-Repositories sichern ihre eigenen Quelldateien mit dem vorhandenen,
kurzlebigen repositoryeigenen GITHUB_TOKEN. Es werden keine neuen dauerhaften Schlüssel
oder Zugriffe auf andere private Repositories eingerichtet. Unveränderte Quellbäume
verwenden den zuletzt verifizierten Stand weiter; geänderte Quellen erhalten einen neuen
Sicherungszweig. Alte Stände werden nicht gelöscht. Jeder Lauf prüft den entfernten
Sicherungszweig und schreibt einen bestätigten Status unter `sicherungen/status/status.json`.
main und Sicherungshistorie werden dadurch nicht gegenseitig verändert.

Zusätzlich sichert nur das private Repository Privat die öffentlichen gespeicherten
Mein-Adeje-Nachrichtenausgaben aus den lesenden festen API-Endpunkten. Private Sichtbarkeit
wird vor dem Schreiben geprüft. Vollständige JSON-Payloads, Originaldaten und updated_at
werden unter `sicherungen/nachrichten` als JSON und integritätsgeprüfte SQLite-Datei bewahrt.
Die Quell-API listet höchstens 60 Ausgaben; bereits extern gesicherte ältere Ausgaben bleiben
erhalten. Bei Erreichen der Quellgrenze wird keine vollständige Archivabdeckung behauptet.

Diese externe Routine ersetzt die ChatGPT-Ausführung für die genannten Teile.
ChatGPT-Sites-Quellarchive, andere D1-Tabellen, private Auftragsmeldungen,
Cloudflare-Betriebsdaten und fremde Gerätespeicher sind noch nicht extern angebunden.
Die frühere ChatGPT-Aufgabe darf deshalb nicht als weiterhin erforderlicher
Auslöser dieser bereits übertragenen GitHub-Läufe dargestellt werden; Restlücken
bleiben ausdrücklich offen. GitHub-Zeitpläne können sich verzögern; aktuelle
Laufergebnisse stehen unter Actions und im Sicherungsstatus.
