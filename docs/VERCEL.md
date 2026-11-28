# Vercel: Bereitstellung und Anmeldung

## Einladung zunächst ansehen

Dieses Repository in Vercel importieren: Framework **Vite**, Root Directory unverändert, Node.js **24.x**. `vercel.json` enthält die übrigen Build- und Routing-Einstellungen. Es ist kein kostenpflichtiges Zusatzprodukt im Projekt aktiviert.

Ohne Datenbankzugang liefern `/api/event` und `/api/config` eine Einladung mit offenem Termin und geschlossener Anmeldung. Alle Anmelde- und Organisationsaufrufe bleiben gesperrt. Es werden keine Daten ersatzweise im Browser oder im Server-Dateisystem abgelegt.

Ob der Hobby-Plan für den tatsächlichen Veranstalter und Zweck geeignet ist, vor Veröffentlichung prüfen. Vercel-Hobby ist auf persönliche/nicht kommerzielle Nutzung beschränkt. Kontingente, Datenbank, Domain und gegebenenfalls weitere Dienste sind getrennt zu betrachten.

## Datenbank einrichten

Die Vercel Functions verwenden die bestehende D1-Datenbank über die Cloudflare-REST-API. Zusätzlich ist ein Cloudflare-Konto notwendig.

1. Eine neue Cloudflare-D1-Datenbank anlegen; möglichst den für das Projekt vorgesehenen EU-Standort verwenden.
2. Die Datenbank-ID in `wrangler.jsonc` eintragen und beide Migrationen aus `migrations/` anwenden. Die Anleitung für die Cloudflare-Variante beschreibt diese Schritte ausführlich.
3. Einen auf den benötigten Account begrenzten API-Token mit D1-Bearbeitungsrecht bereitstellen. Er wird nur serverseitig in Vercel gespeichert, niemals im Browser und niemals im GitHub-Repository. Wenn Cloudflare keine Begrenzung auf die einzelne D1-Datenbank anbietet, kann der Token auf weitere D1-Datenbanken desselben Accounts zugreifen; bei der Auswahl des Accounts berücksichtigen.
4. Tatsächliche Veranstalter-, Kontakt- und Adressangaben einsetzen.
5. Turnstile für die echte Vercel-Domain einrichten.

## Umgebungsvariablen in Vercel

Siehe auch die leere Vorlage `.env.example`. Geheimnisse als sensitive Umgebungsvariablen für die beabsichtigte Umgebung eintragen.

| Name | Zweck |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Account der D1-Datenbank |
| `CLOUDFLARE_DATABASE_ID` | ID der migrierten Datenbank |
| `CLOUDFLARE_API_TOKEN` | Serverseitiger D1-API-Zugang |
| `ADMIN_CODE_HASH` | SHA-256-Prüfwert aus `pnpm admin:generate` |
| `RATE_LIMIT_SECRET` | Zufälliges Geheimnis aus demselben Generator |
| `CRON_SECRET` | Eigenes zufälliges Geheimnis mit mindestens 32 Zeichen für den täglichen Löschlauf |
| `PUBLIC_DEPLOYMENT` | Erst nach Einrichtung auf `true` setzen |
| `PRIVACY_CONTROLLER` | Verantwortliche Organisation |
| `PRIVACY_CONTACT` | Kontakt für Datenschutz und Korrekturen |
| `PRIVACY_ADDRESS` | Anschrift |
| `TURNSTILE_SITE_KEY` | Öffentlicher Schlüssel für die echte Domain |
| `TURNSTILE_SECRET_KEY` | Privater Turnstile-Schlüssel |
| `RETENTION_DAYS` | Optional: 1–90, standardmäßig 30 |

Nach Änderungen neu bereitstellen. Im Organisationsbereich anschließend Datum, Uhrzeit und Ort festlegen. Die Anmeldung öffnet nur bei vorhandener Datenbankkonfiguration, freigegebener öffentlicher Konfiguration, vollständigen Pflichtangaben, Bot-Schutz, Cron-Geheimnis und bestätigtem zukünftigen Termin.

Preview-Deployments sollten keine produktiven Datenbankzugänge erhalten. Sonst würden sie dieselben echten Teilnehmerdaten verwenden. `PUBLIC_DEPLOYMENT` und private Datenzugänge deshalb nur für die vorgesehene produktive Umgebung setzen.

## Abschließend live prüfen

- Ohne Anmeldung ist die Teilnehmerliste nicht abrufbar.
- Organisation kann Veranstaltung bearbeiten, Testanmeldung sehen und löschen.
- Eine echte Anmeldung mit Turnstile wird nach Neuladen wiedergefunden; Wiederholung erzeugt kein Duplikat.
- Der tägliche Cron-Aufruf `/api/cron` funktioniert mit dem konfigurierten `CRON_SECRET`; ohne dieses Geheimnis wird er abgewiesen.
- Domain, Datenschutzangaben und Aufbewahrung stimmen. Erst danach den Link für echte Anmeldungen verteilen.

## Technische Quellen

- [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js)
- [Vercel-Konfiguration](https://vercel.com/docs/project-configuration/vercel-json)
- [Cloudflare D1 Query API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/)
