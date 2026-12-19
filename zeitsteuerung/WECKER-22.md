# Scheduler-Ergänzung für Wecker 22

Auf dem bestätigten Wetter-Einmalabrufstand `14af77bb12392efb2906df18ccc6e0cfe04a7551` aufgebaut. Keine Übernahme der veralteten Schedulerfassung aus den alten Countdown-/Bereinigungszweigen.

`npm ci && npm run build && npm test` erstellt `deploy/zeitsteuerung-worker.js` als eine Datei mit eingebundener unveränderter Web-Push-Bibliothek. Einziger externer Import bleibt `cloudflare:workers`. Bestehende Datenbank, Cron und Bindungen erhalten.

Neue Geräte-RPCs werden ausschließlich vom vorhandenen privat-test-Worker aufgerufen. Öffentliche Scheduler-HTTP-Endpunkte enthalten keine privaten Reminder-/Pushdaten und keine Schlüssel. Gerätewecker sind durch einen serverseitig abgeleiteten Gerätebezug getrennt. Alte gemeinsame private Einträge bleiben erhalten.

Der bestehende Minuten-Cron markiert Fälligkeit, versendet bestätigte Push-Abonnements und wiederholt fehlgeschlagene Übergaben begrenzt. Ein bestätigter Versand wird nicht jede Minute wiederholt. Abgelaufene Abonnements werden entfernt. Netzwerkfehler führen nicht zu einer vorgetäuschten erfolgreichen Zustellung; Empfang/Ton am Gerät sind separat zu testen. VAPID-Schlüssel verbleiben einmalig in D1 und werden nicht ins Repository geschrieben.

Einmal täglich, unabhängig von pausiertem oder fehlgeschlagenem Busauftrag: nur ausdrücklich erledigte Wecker mit Fälligkeit und Erledigung vor mehr als 24 Stunden werden entfernt. Unbestätigte fällige, zukünftige und abgesagte Einträge bleiben erhalten. Es gibt keinen neuen Cron oder ChatGPT-Auftrag.

`reminder-integration.test.mjs` erwartet daneben den gebauten Privat-Zweig unter `../Private/deploy/privat-test-worker.js` oder den Pfad aus `PRIVATE_WORKER_PATH`. Er prüft echte Miniflare-RPCs und D1, Geräteisolation, Anmeldungsschutz, CSRF, Zeiteingaben, bestätigte Speicherung, Bibliotheksverschlüsselung mit simuliertem Push-HTTP-Dienst, Wiederholung, keine Doppelversände, abgelaufene Abonnements, tägliche Bereinigung und den weiterhin inaktiven Wetter-Einmalabruf. Kein realer Browser-/Geräte-Push-Empfang wird dadurch behauptet.
