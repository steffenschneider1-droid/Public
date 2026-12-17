# Bereitstellung – noch nicht ausgeführt
1. Bestehende produktive D1 und Scheduler-Konfiguration unverändert sichern.
2. Wetter-, Nachrichtenquellen- und Nachrichtenadapter als private Worker bereitstellen; bestehende D1 verwenden, keine neue kostenpflichtige Ressource. Adaptertabellen getrennt halten.
3. Servicebindungen erst nach erfolgreicher privater Funktionsprüfung in Scheduler übernehmen. Bus bleibt pausiert.
4. Bestehende Jobs und Intervalle erhalten; keine automatische Aktivierung vor Prüfung. Manuell Wetter und Meldungen testen, Datenbank-Rücklesen und nächsten Termin kontrollieren.
5. Bei Fehlern vorherige Worker-Version wiederherstellen, Jobs pausieren, Datenbank nicht löschen.
6. Aufgabentrennung und gemeinsame private Hintergrundauftragsübersicht abschließen. Veröffentlichung auf Mein Adeje separat verifizieren.
Voraussetzung: autorisierter Cloudflare-Bereitstellungsweg. Keine Tokens im Repository speichern.
