> Dieser Bericht stammt aus der technischen Weihnachtsversion. Die Frühlingsanpassung wurde zusätzlich mit 29 automatischen Tests und einem erfolgreichen Produktionsbuild geprüft. Eine Vercel-Anbindung ist noch nicht implementiert.

# Sicherheitsprüfung der Frühlingsfest Seite

Prüfstand: 24. November 2026. Geprüfte Ausgangsversion: Sites-Veröffentlichung 5, Quellstand `d6ca2b73d135d51f3af8c344eb31963374f8839b`. Die ursprüngliche Veröffentlichung und ihre Datenbank wurden nicht verändert. Die Korrekturen liegen in diesem eigenständigen GitHub-Paket.

## Ergebnis für die Organisation

Die ursprüngliche Seite sollte mit ihrem bisherigen Admin-Verfahren nicht einfach öffentlich geschaltet werden. Die vorbereitete Version beseitigt die unten beschriebenen Probleme und enthält eine Veröffentlichungssperre für unvollständige Konfiguration. Die Anmeldung, Buffet-Übersicht und Veranstaltungsverwaltung bleiben erhalten.

Für den öffentlichen Betrieb fehlen noch die eigene Cloudflare-Datenbank, tatsächliche Kontakt- und Verantwortlichenangaben, Turnstile-Schlüssel und neue Zugangsdaten. Bestehende Teilnehmerdaten wurden nicht übernommen. Ein öffentliches GitHub-Repository oder eine neue Internetadresse wurde nicht angelegt.

## Befunde und Korrekturen

| Priorität | Befund im ursprünglichen Quellcode | Vorbereitung in dieser Version |
| --- | --- | --- |
| Hoch | `app/api/login/route.ts` setzt den dauerhaften Admin-Zugangscode selbst als Cookie. Wer dieses Sitzungscookie erlangt, erhält damit auch das langfristige gemeinsame Geheimnis. Abmelden löscht nur das Browsercookie. | Cookie enthält einen eigenen zufälligen 256-Bit-Sitzungstoken. D1 hält nur dessen Hash, Ablaufzeit und Version. Abmelden widerruft serverseitig; Codewechsel macht alte Sitzungen ungültig. |
| Hoch | Keine Begrenzung der Loginversuche und keine serverseitige Spam-Begrenzung der öffentlichen Anmeldung. | Persistente, atomare D1-Zähler: 10 Loginversuche pro IP in 10 Minuten, 5 Anmeldungen pro IP in 10 Minuten und 200 Anmeldeversuche pro Stunde insgesamt. Öffentliche Freischaltung verlangt zusätzlich Turnstile. |
| Mittel | CSV-Werte werden nur in Anführungszeichen gesetzt. Tabellenprogramme können Inhalte wie `=...` trotzdem als Formel interpretieren. | Gefährliche Präfixe werden vor dem Export neutralisiert; Anführungszeichen bleiben korrekt maskiert. |
| Mittel | Keine automatische Aufbewahrungsfrist, keine Einzel-Löschung und keine dokumentierte Datenübernahme. | Ablaufdatum pro Anmeldung, geschützter Lösch-Endpunkt und täglicher Löschlauf; Anleitung und validierender JSON-Import. |
| Mittel | Der Admin-Endpunkt prüft vier Textfelder, speichert danach aber das gesamte Objekt. Der öffentliche Event-Endpunkt gibt gespeicherte Zusatzfelder zurück und nimmt nicht gezielt den Datensatz `event`. | Explizite Feldliste, echte Datums- und Uhrzeitprüfung, gezielte Auswahl von `event`, gebundene SQL-Parameter. |
| Mittel | Keine Begrenzung der JSON-Anfragegröße und keine einheitliche Behandlung ungültigen JSONs. | Höchstens 8 KiB, auch bei gestreamten Anfragen; JSON-Inhaltstyp, Feldlängen, gültige Kategorien, Begleitpersonenzahl und Datumswerte werden geprüft. |
| Mittel | Kein eigener Schutz gegen wiederholte Verarbeitung einer Anmeldung nach Netzwerkfehlern. | Zufällige Anfrage-ID und serverseitiger eindeutiger Index; gleiche Anfrage wird nicht doppelt gespeichert. Unterschiedliche Inhalte unter derselben ID werden abgewiesen. |
| Härtung | Keine zusätzliche Herkunftsprüfung für schreibende API-Aufrufe; `SameSite=Strict` war bereits vorhanden. | Schreibende Aufrufe verlangen passende Origin; keine offene CORS-Freigabe. Sichere `__Host`-, HttpOnly-, Secure- und SameSite-Cookies. |
| Härtung | Keine durchgehend festgelegten Sicherheitsheader. | Content Security Policy, Clickjacking-Schutz, `nosniff`, HSTS über HTTPS, eingeschränkte Browserfunktionen und `no-store` für API sowie Service Worker. |
| Funktionsfehler | Erfolgsbestätigung enthält fest eingetragenes Datum und Uhrzeit, auch nach einer Änderung durch den Admin. | Bestätigung verwendet die tatsächlich geladenen Veranstaltungsdaten; bei fehlgeschlagenem Laden ist die Anmeldung gesperrt. |
| Datenschutz | Admin-Daten bleiben im Komponentenstatus nach Abmelden; keine zugehörigen Veröffentlichungsangaben. | Daten werden bei Abmelden, Schließen oder fehlgeschlagener Autorisierung aus dem angezeigten Zustand entfernt. Konfigurierbare Hinweise und Kontakt; fehlende Angaben verhindern öffentliche Registrierung. |

## Datenhaltung und Admin Zugang

Die bisherige Seite verwendet bereits eine zentrale Cloudflare-D1-Datenbank, nicht nur Browser-Speicher. Auch die neue Version hält Teilnehmerdaten zentral. Eine rein statische Umstellung auf GitHub Pages würde Serverfunktionen verlieren; ein Passwortvergleich im Browser wäre keine sichere Alternative.

Die neue Version setzt für den gemeinsamen Organisationszugang bewusst einen langen zufällig erzeugten Code voraus. SHA-256 schützt hier einen gleichverteilten 256-Bit-Code, kein gewöhnliches menschliches Passwort. Es gibt keine individuellen Konten, Rollen oder zusätzliche zweite Anmeldestufe im Organisationsbereich. Den Code nur an die zuständigen Personen geben, im Passwortmanager halten und bei Ausscheiden einer Person wechseln. GitHub- und Cloudflare-Konten separat mit Zwei-Faktor-Anmeldung schützen.

Die Sitzung läuft nach einer Stunde aus. Aktuelle Teilnehmerdaten werden nur nach erfolgreicher serverseitiger Prüfung geliefert. Ein im Browser lediglich ausgeblendeter Admin-Bereich bildet nicht die Sicherheitsgrenze; die API prüft jede geschützte Operation selbst.

IP-Adressen werden für die Begrenzung nicht im Klartext in der Anwendungsdatenbank gespeichert, sondern mit einem separaten geheimen Schlüssel in einen HMAC-Zählerschlüssel umgewandelt. Cloudflare verarbeitet unabhängig davon technische Verbindungsdaten als Hostinganbieter. Die temporären Zähler laufen aus und werden im täglichen Lauf gelöscht.

## Durchgeführte Prüfungen

- 27 automatisierte Tests erfolgreich: anonyme und gefälschte Zugriffe, Sitzungshash, Ablauf und Widerruf, Codewechsel, Rate-Limits, Cross-Origin-Aufrufe, JSON-/Größenlimits, Validierung, SQL-Sonderzeichen, Idempotenz einschließlich paralleler Versuche, Turnstile-Hostname und Aktion, Aufbewahrungsfristen, Löschung, CSV-Formeln, Importwerkzeug, Zugangscodegenerator und Veröffentlichungssperre.
- TypeScript-Prüfung und Produktionsbuild erfolgreich.
- Beide SQL-Migrationen in der lokalen Cloudflare-D1-Emulation erfolgreich angewandt.
- Lokaler Cloudflare-Laufzeittest erfolgreich: HTML und Sicherheitsheader, Event und öffentliche Konfiguration, Anmeldung und Wiederholung, Admin-Login, Teilnehmerabfrage, atomare Aktualisierung der Veranstaltungseinstellungen, Einzel-Löschung und Sitzungswiderruf. Ausschließlich synthetische Testdaten; der Testeintrag wurde entfernt.
- Paketprüfung mit `pnpm audit --audit-level=high`: derzeit keine bekannten Schwachstellen gemeldet. Versionen und Integritätswerte sind im Lockfile fixiert; GitHub-Actions auf konkrete Commit-IDs festgelegt.
- Worker-Veröffentlichungspaket lässt sich im Dry-Run bauen; es wurde kein öffentlicher Worker veröffentlicht.

## Grenzen und verbleibende Freigabeschritte

Dies ist eine Quellcode- und lokale Funktionsprüfung, kein externer Penetrationstest und keine Zusage vollständiger Sicherheit. Die tatsächlichen Secrets, Cloudflare-Kontorechte, ursprüngliche Live-Daten und vorhandene Sicherungen wurden nicht ausgelesen oder geprüft.

Die Browseransicht konnte nicht abschließend geprüft werden: Der Mac war gesperrt und die Browser-Anbindung ließ sich deshalb nicht öffnen. Insbesondere iOS/Safari, Android/Chrome, PC-Browser, reale Turnstile-Schlüssel und die Installation auf dem Startbildschirm müssen nach Einrichtung am echten Ziel geprüft werden. Die bestehenden responsiven Ansichten und PWA-Funktionen sind im Quellcode erhalten.

Rate-Limits und Turnstile verhindern nicht jede Form von Missbrauch oder Überlastung. Kostenlose Kontingente können erschöpft werden; dann können Anmeldungen ausfallen. Das aktuelle Limit von fünf Anmeldungen pro IP in zehn Minuten kann auch mehrere Personen im selben Vereins-WLAN betreffen und muss bei Bedarf bewusst angepasst werden.

Der tägliche Löschlauf setzt einen funktionierenden Cloudflare-Cron voraus. Exporte und Wiederherstellungshistorie werden nicht sofort durch das Löschen eines Datensatzes vernichtet. Verantwortlichenangaben, Datenschutztext, Datenverarbeitung mit dem Anbieter und tatsächliche Aufbewahrungsfristen müssen für den eigenen Verein geprüft werden; die technische Umsetzung ist keine rechtliche Freigabe.

Vor dem Verteilen des öffentlichen Links: echte Konfiguration und Secrets setzen, Datenübernahme kontrollieren, Testanmeldung auf dem Ziel durchführen und prüfen, dass ein frisches Browserprofil ohne Admin-Code keine Teilnehmerdaten sieht. Details stehen in BEREITSTELLUNG.md.
