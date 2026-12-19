# Meldungen für Mein Adeje

`edition.json` ist die autorisierte Veröffentlichungsquelle für die öffentliche Meldungsseite. Die Datei enthält ausschließlich bereits zur Veröffentlichung bestimmte redaktionelle Daten. Private Notizen und Zugangsdaten gehören nicht hierher.

Aktualisieren nur über authentifizierten Repository-Schreibzugriff: zuerst aktuellen Inhalt und Blob-SHA laden, die vollständige Ausgabe prüfen, mit dieser SHA schreiben und am entstandenen Commit exakt zurücklesen. Anschließend `https://teneriffa-tagblick.sugaryhawk514.chatgpt.site/api/edition?sync=1` aufrufen. Erst `ok=true`, `verified=true` und `status=updated|unchanged` bestätigen die Speicherung auf der Website. Danach die datierte Ausgabe über `/api/edition?date=YYYY-MM-DD` mit dem Solltext vergleichen.

Das vollständige Editionsschema und die Redaktionsregeln stehen unter `/api/workflow`. Höchstens 30 Artikel je Ausgabe. Keine neuen Recherchezeiten für unverändert übernommene Daten. Originaldatum und IDs erhalten, Beiträge selbstständig auf Deutsch zusammenfassen und mit konkreten Originalquellen belegen. Vorhandene Archive werden nicht gelöscht; die Website wahrt Erstaufnahme, Mindestbestand zehn je Rubrik, neun Beiträge pro Seite und Merkliste.

Direkte anonyme POST-Schreibzugriffe auf die Website sind gesperrt. Die GitHub-Quelle benötigt keine neuen Dienstschlüssel. Ein einfacher Seitenabruf prüft diese feste Quelle höchstens alle 15 Minuten; `sync=1` dient der gezielten Übernahme mit Rückmeldung. Eine identische Ausgabe ändert weder Recherchezeit noch Speicherzeit.

Die erste Datei ist nur eine unveränderte Kopie der bereits veröffentlichten Ausgabe vom 18.12.2026 mit sechs Artikeln. Das ist keine neue Recherche. Automatische kostenfreie Recherche und Übersetzung sind weiterhin offen; der API-pflichtige alte Ablauf wurde nicht aktiviert.
