# Datenhaltung und Übernahme

## Welche Daten gespeichert werden

Die neue Version speichert Name, Zahl der Begleitpersonen, freiwilligen Buffet-Beitrag und organisatorischen Hinweis zentral in Cloudflare D1. Es gibt keine öffentlich lesbare Teilnehmerliste. `localStorage` und `sessionStorage` werden nicht verwendet. Der Service Worker legt weder API-Antworten noch Teilnehmerdaten in einem Offline-Cache ab.

Die Veranstaltungseinstellungen sind öffentlich lesbar, die Teilnehmerdaten nur nach Admin-Anmeldung. SQL-Werte werden als gebundene Parameter verarbeitet; übergebene zusätzliche Felder werden nicht ungeprüft übernommen. Formularinhalte werden im React-Frontend als Text ausgegeben.

## Aufbewahrung und Löschung

Neue Anmeldungen erhalten ein Ablaufdatum: Veranstaltungstag plus konfigurierter Aufbewahrung, spätestens 90 Tage nach Erfassung. Voreinstellung sind 30 Tage nach dem Veranstaltungstag. Bei Änderung des Veranstaltungstags berechnet der Server die Fristen der vorhandenen Anmeldungen neu, weiterhin mit der 90-Tage-Grenze.

Abgelaufene Datensätze erscheinen bereits vor dem Löschlauf nicht mehr in der Admin-Liste. Der tägliche Cloudflare-Cron um 03:17 UTC entfernt abgelaufene Anmeldungen, Sitzungen und temporäre Rate-Limit-Einträge. Bei einer Störung wird der nächste erfolgreiche Lauf benötigt. Sehr alte importierte Datensätze ohne Ablaufdatum werden spätestens nach 90 Tagen bereinigt.

Die Organisation kann einzelne Anmeldungen jederzeit im Admin-Bereich löschen. Heruntergeladene CSV-Dateien und eigene Sicherungen liegen außerhalb dieser automatischen Löschung und müssen separat geschützt und gelöscht werden. Cloudflare D1 behält außerdem Wiederherstellungshistorie; im Free-Tarif derzeit bis zu sieben Tage. Ein SQL-DELETE ist deshalb keine sofortige Vernichtung sämtlicher Sicherungskopien.

## Vorhandene Anmeldungen sichern

Die neue Bereitstellung startet mit einer neuen Datenbank. Die Daten der bisherigen Sites-Seite wurden nicht ausgelesen, kopiert oder verändert.

Für eine Übernahme zunächst im Organisationsbereich der bisherigen Seite anmelden. Dann im selben Browser die ursprüngliche Seitenadresse mit dem angehängten Pfad `/api/admin` öffnen und die JSON-Antwort als `anmeldungen.json` außerhalb dieses Repositorys speichern. Anschließend `/api/event` als `event.json` sichern. Diese Wege verwenden den bestehenden geschützten Zugang; bei Zugriff über die Sites-Plattform muss auch deren Freigabe erfüllt sein. Die JSON-Sicherung nicht an Dritte senden und nicht in GitHub hochladen.

Der vorhandene CSV-Export der alten Seite ist vor dieser Überarbeitung nicht gegen Tabellenformeln geschützt. Für die Übernahme JSON verwenden und unbekannte Formelinhalte nicht in Excel ausführen.

## Kontrolliert importieren

Zuerst die neue Datenbank anlegen und beide Migrationen anwenden. Dann die JSON-Dateien prüfen und mit dem lokalen Importwerkzeug eine validierte SQL-Datei erstellen:

```sh
pnpm exec node scripts/import-backup.mjs /ABSOLUTER/PFAD/anmeldungen.json /ABSOLUTER/PFAD/event.json
pnpm exec wrangler d1 execute DB --remote --file .local/import.sql
```

Der Import übernimmt Veranstaltungsdetails und gültige Anmeldungen. Er erhält deren IDs und ignoriert beim erneuten Import bereits vorhandene IDs. Er führt keine fremden SQL-Dateien aus und importiert keine Sitzungen oder Admin-Passwörter. Vor mehrfachem Import Datum, Fristen und bereits nachgepflegte Daten prüfen. Die generierte `.local/import.sql` enthält personenbezogene Angaben, ist ignoriert und muss nach erfolgreicher Kontrolle sicher entfernt werden.

Danach die Zahl der Anmeldungen und Begleitpersonen mit der Sicherung vergleichen. Mit einer Testanmeldung prüfen, ob neue Einträge ankommen, und den Testeintrag entfernen. Die alte Seite nicht vor dieser Kontrolle abschalten.

## Sicherungen im neuen Betrieb

Für Arbeitslisten kann der abgesicherte CSV-Export verwendet werden. Die Datenbank zusätzlich kontrolliert sichern, beispielsweise:

```sh
pnpm exec wrangler d1 export DB --remote --output .local/backup.sql
```

Sicherungsdateien gehören in einen geschützten lokalen Ordner oder verschlüsselten Speicher, niemals in öffentliche Git-Repositories oder Build-Artefakte. Ein Datenbankexport enthält möglicherweise auch Sitzungshashes und Rate-Limit-Einträge. Zur Wiederherstellung im gleichen technischen Kontext einsetzen; keine gültigen Sitzungen bewusst auf eine andere öffentliche Seite übertragen.

Quellen: [D1 Import und Export](https://developers.cloudflare.com/d1/best-practices/import-export-data/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).
