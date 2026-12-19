# Auftrag 03: Wetter- und Meldungsadapter

Der Scheduler erkennt einen Datenabruf erst als erfolgreich, wenn der Adapter
`ok: true`, `verified: true` und `status: updated|unchanged` bestätigt. HTTP 200
allein genügt nicht. Bei ungültiger Rückmeldung bleibt der bisherige letzte
Erfolg erhalten; der vorhandene Wiederholungsweg wird verwendet.

Der Wetteradapter ruft MET Norway am bisherigen Bezugspunkt mit Modellhöhe 270 m
ab und schreibt nach Prüfung nach D1. Der Meldungsadapter liest die bestehende
Regierungs-RSS-Quelle, speichert neue Meldungen zusammen mit dem vorhandenen
Bestand und liest den geschriebenen Text zurück. Dieser Cache löscht nichts:
ältere Originaldaten und vorhandene Merkmale bleiben erhalten, auch wenn ein
erneuter Feed denselben Artikel unter einer Tracking-URL liefert. Neun pro Seite
und mindestens zehn je Rubrik sind weiterhin Regeln der Website-Auswahl.

## Geprüft

- Bestehende Regression mit tatsächlichem Worker-RPC und lokalem D1: Migration,
  einmaliger Abruf, Wiederholung, Intervalle, Sperren, Abbruch und Versuchslimit.
- Zehn Integrationsszenarien mit Scheduler, Wetterworker, Meldungsworker,
  RSS-Quellenworker und lokalem D1. Externe Antworten sind feste Testdaten.
  Geprüft: einmalige Speicherung, kein Folgelauf, Bestanderhalt bei alter und
  doppelter Meldung mit Merkliste-Merkmal, drei ungültige Erfolgsrückmeldungen,
  ungültige Wetterdaten, RSS-HTTP-429 und beschädigter Bestands-Cache.
- Bestehende Wetteradapter- und Wetterworker-Prüfungen.
- Dieselben zehn Integrationsszenarien auch gegen die Ein-Datei-Schedulerfassung.

Lokale Laufzeit: Miniflare 4.20260730.0, compatibilityDate 2026-08-01. Die
vorhandenen Produktionsdateien behalten 2026-12-12; kein exakter Test dieser
neueren Produktionslaufzeit und kein neuer Live-Quellenabruf in diesem Lauf.

## Bereitstellung

1. `news-source.production.json`: interner Worker `news-source`.
2. `news-worker.production.json`: interner Worker `news-adapter`, mit DB und
   `NEWS_SOURCE` -> `news-source`.
3. `weather-worker.production.json`: interner Worker `weather-adapter`, mit DB.
4. `scheduler.production.json`: vorhandener `zeitsteuerung`-Worker, vorhandene
   D1-Datenbank und Minuten-Cron; `JOB_WETTER` -> `weather-adapter`,
   `JOB_MELDUNGEN` -> `news-adapter`. Vorhandene Bindungen/Variablen vor Übernahme
   mit der echten Cloudflare-Konfiguration abgleichen und erhalten.

Für manuelles Einfügen erzeugt `node build-scheduler.mjs` die Datei
`deploy/zeitsteuerung-worker.js` ohne lokalen Modulimport. Die zwei Adapter und
der RSS-Quellenworker werden durch Wrangler aus ihren Produktionsdateien gebaut.
Diese Konfigurationen enthalten keine automatische Aktivierung der pausierten
Wetter-/Meldungsjobs. Nach Bereitstellung zuerst einen einmaligen Abruf testen,
gespeicherte Nutzdaten prüfen und regelmäßige Ausführung unverändert lassen.
Der Bus bleibt ohne Datenadapter.

## Noch offen

Die Quellen und Konfigurationen sind hier nur als geprüfter Git-Zweig gesichert.
Es gab kein Merge, keine neue Cloudflare-Bereitstellung, keine produktiven
DB-Schreibvorgänge und keine Zeitplanänderung. Die tatsächliche Übernahme der
D1-Nutzdaten in die bestehenden Wetter-/Meldungsseiten ist noch anzuschließen;
der Cache allein aktualisiert keine Website. Auch die automatisch erneuerte
ChatGPT-Momentaufnahme der privaten Verwaltung ist weiterhin offen. Die
erfolgreiche Anmeldung, kombinierte Verwaltungsansicht und Scheduler-Verbindung
vom Nutzer bleiben bestätigt.
