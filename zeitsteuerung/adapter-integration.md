# Auftrag 03: Website-Anbindung und Datenadapter

## Aktuelle Wetteranbindung

Der Wetterauftrag ruft ohne zusätzliche Servicebindung direkt die vorhandene
Website auf: `/api/weather?part=weather&verify=1`. Die Website verwendet dabei
ihren bestehenden Abruf mit Sperre, Ersatzquellen und eigenem D1-Speicher.
Erfolg wird nur bestätigt, wenn aktuelle Daten für Adeje und Küste aus dem
Website-Speicher zurückgelesen wurden und zum ausgegebenen Wetterstand passen.
Ein nur im Arbeitsspeicher frischer Bericht reicht nicht. Veraltete oder
unplausibel zukünftige Zeiten und nicht erreichbarer Speicher ergeben Fehler.
Die normale Wetter-API-Antwort bleibt unverändert.

Website-Quellcommit: fe5b377c5d28c1506d382b7977278bf0376e66f0,
Mein Adeje Version 293, veröffentlichte Ergänzung. Der Scheduler-Zweig muss noch
im vorhandenen Cloudflare-Worker bereitgestellt und dort live getestet werden.

Der Scheduler akzeptiert nur `ok: true`, `verified: true` und
`status: updated|unchanged`. HTTP 200 allein genügt nicht. Bei fehlender
Bestätigung bleibt der letzte Erfolg erhalten, und der vorhandene Retry greift.
Ein einmaliger Abruf aktiviert die regelmäßige Ausführung nicht.

## Meldungen

Der vorbereitete Regierungs-RSS-Adapter sammelt Quellkandidaten, ergänzt seinen
Bestand ohne Alterslöschung und erhält Originaldaten sowie gespeicherte Merkmale
bei Duplikaten. Dieser Cache ist keine veröffentlichte deutsche Nachrichtenausgabe.
Die Website benötigt geprüfte deutsche Zusammenfassungen und ihr Editionsschema.
Die Verbindung zur tatsächlichen Meldungsanzeige bleibt offen. Deshalb bindet
die aktuelle Standard-Schedulerkonfiguration diesen Quellcache nicht automatisch
als fertige Meldungspublikation ein. Der Bus bleibt ebenfalls ohne Adapter.

## Prüfung

- Bestehende RPC/D1-Regression: Migration, Einmalabruf, Retry, Intervalle,
  Sperren, Abbruch und Versuchslimit.
- Zehn lokale Integrationstests mit Scheduler/Wetter/Meldungen/RSS-Quellenworker
  und D1, auch gegen die Ein-Datei-Schedulerfassung. Externe Antworten: Fixtures.
- Wetteradapter- und Wetterworker-Prüfungen.
- Direkte Website-Brücke mit realem lokalen Scheduler-RPC/D1: ohne Servicebindung,
  korrekte Zieladresse, Einmaligkeit, wiederverwendeter Stand, Speicherfehler und
  ungültige HTML-Antwort; auch gegen die Ein-Datei-Fassung.
- Im Website-Repository: bestehende Wetterregression und neuer Test für bestätigte
  Speicherung, Wiederverwendung, Ersatzquelle, alte/verlorene/zukünftige Daten,
  Speicherfehler und unveränderte normale API-Antwort; Website-Build erfolgreich.

Miniflare 4.20260730.0 lokal, compatibilityDate 2026-08-01. Bestehende
Produktionskonfigurationen behalten 2026-12-12. Kein exakter Test dieser neueren
Scheduler-Laufzeit. Der Veröffentlichungs- und Live-Teststand wird zusätzlich
im Projektprotokoll festgehalten.

## Nächster Bereitstellungsschritt

`node build-scheduler.mjs` erzeugt `deploy/zeitsteuerung-worker.js`. Diese eine
Datei ersetzt den vollständigen Quelltext des vorhandenen Workers zeitsteuerung.
Bestehende DB, Minuten-Cron und Bindung der privaten Verwaltung erhalten.
Für die Standard-Wetteranbindung sind keine neuen Worker, Geheimnisse oder
Servicebindungen erforderlich. `scheduler.production.json` enthält bewusst nur
DB und Cron. Bereits vorhandene zusätzliche Bindungen vor einer Konfigurations-
Übernahme abgleichen; eine ausdrücklich vorhandene JOB_WETTER-Bindung hat Vorrang.
Pausierte Aufträge bleiben pausiert. Zuerst über die private Verwaltung Wetter
einmalig aktualisieren und neuen Erfolg samt weiterhin inaktiver Aktivierung prüfen.

## Weiter offen

Schedulerbereitstellung und dessen Live-Ausführung, tatsächliche Meldungspublikation,
Busadapter sowie bestätigte automatische Erneuerung der ChatGPT-Anzeige. Die
neue private Verwaltungsquelle ist bereits in Privat/main integriert; dieser
Public-Zweig ist noch nicht gemergt. Keine produktiven Jobs oder Zeitpläne geändert.
