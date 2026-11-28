# Frühlingsfest · SV Greven

**Erst Aufschlag. Dann Nachschlag.** Eine für Handys optimierte Einladung zum Frühlingsfest nach dem Tennisturnier: Anmeldung mit Begleitung, freiwillige Buffet-Beiträge, geschützter Organisationsbereich und CSV-Export.

## Aktueller Stand

- Aktuelle Gestaltung ohne „Tennis Springtime“-Beschriftung und ohne Beschreibungstext unter der Überschrift.
- Datum und Uhrzeit sind noch offen; die Anmeldung bleibt geschlossen, bis der Termin feststeht.
- Der Quellcode enthält keine Teilnehmerdaten, Zugangscodes oder produktiven Datenbankzugänge.
- Vercel ist als Hosting vorbereitet. Ohne Datenbankkonfiguration kann die Einladung angesehen werden; es werden keine Anmeldungen angenommen oder als gespeichert bestätigt.
- Die vorhandene Cloudflare-Worker-Variante bleibt zusätzlich nutzbar.

## Veröffentlichung über Vercel

1. Dieses GitHub-Repository in Vercel importieren, Projektstamm unverändert lassen.
2. Framework **Vite**, Node.js **24.x** verwenden. Installation, Build, API-Routing und täglicher Löschlauf stehen in `vercel.json`.
3. Zum Anschauen der Einladung sind keine Umgebungsvariablen nötig. Für echte Anmeldungen die Datenbank und weiteren Pflichtangaben gemäß [Vercel-Einrichtung](docs/VERCEL.md) konfigurieren.
4. Nach Konfigurationsänderungen erneut bereitstellen. Anschließend Anmeldung, Organisationszugang und Datenlöschung auf der echten Domain prüfen.

Die API auf Vercel verwendet die bestehende Cloudflare-D1-Datenbank über einen serverseitigen HTTP-Adapter. Es ist zusätzlich zu Vercel ein Cloudflare-Konto mit eingerichteter D1-Datenbank erforderlich. Daten werden nicht auf dem flüchtigen Dateisystem einer Vercel Function gespeichert. Eine eigene Domain ist optional.

## Entwicklung und Prüfung

Voraussetzungen: Node.js 24 und pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm build
```

Die automatischen Tests prüfen den bisherigen Server und die Vercel-Anbindung einschließlich Sitzungsschutz, CSRF, Eingabeprüfung, Speicherung, wiederholten Anfragen, D1-Batches und geschütztem Löschlauf. Die HTTP-Datenbank und Turnstile werden in diesen Tests simuliert; Live-Zugänge und eine echte Vercel-Bereitstellung müssen separat geprüft werden.

Die lokale Vorschau mit Datenbank läuft über die Cloudflare-Entwicklungsumgebung:

```sh
cp .dev.vars.example .dev.vars
pnpm admin:generate
# Die erzeugten Werte ausschließlich lokal in .dev.vars hinterlegen.
pnpm build
pnpm db:local
pnpm preview
```

`.dev.vars`, `.env`, Datenbanken, Exporte und Zugangscodes niemals ins Repository übernehmen.

## Weitere Unterlagen

- [Vercel-Einrichtung und noch offene Angaben](docs/VERCEL.md)
- [Bisherige Cloudflare-Bereitstellung](docs/BEREITSTELLUNG.md)
- [Datenübernahme und Sicherung](docs/DATENHALTUNG.md)
- [Sicherheitsbericht der technischen Vorversion](docs/SICHERHEITSPRUEFUNG.md)
