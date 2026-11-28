# Bereitstellung über GitHub und Cloudflare

Die Internetseite wird bei Cloudflare bereitgestellt. GitHub verwaltet Quellcode und die automatische Prüfung. GitHub Pages wird für diese Version nicht verwendet, weil es weder die Datenbank noch den geschützten Serverteil ausführen kann. Diese Anleitung dokumentiert die bisherige Cloudflare-Variante. Für den gewünschten Weg über Vercel muss die vorhandene API samt Datenbank zuerst angebunden oder migriert werden; dieser Schritt ist noch offen.

## 1 GitHub vorbereiten

Ein neues Repository, vorzugsweise privat, anlegen. Den Inhalt dieses Projektordners einschließlich `.github`, `.gitignore`, der Beispieldatei und des Lockfiles übernehmen. Keine Dateien aus dem ursprünglichen Sites-Checkout, keine Teilnehmerexporte, `.dev.vars`, `.local` oder `.wrangler` übernehmen.

Beispiel bei vorhandener Git-Installation; Repository-Adresse durch die eigene ersetzen:

```sh
git init -b main
git add .
git status --short
# Vor dem Commit die vorgemerkten Dateien prüfen.
git commit -m "Frühlingsfest für öffentliche Bereitstellung vorbereiten"
git remote add origin https://github.com/DEIN-KONTO/DEIN-REPOSITORY.git
git push -u origin main
```

Auf diesem Mac hat das System-Git eine noch nicht bestätigte Xcode-Lizenz gemeldet. Eine solche Lizenz wird hier nicht automatisch bestätigt. Bei Bedarf eine funktionierende Git-Installation verwenden oder die entpackten Dateien über die GitHub-Weboberfläche hochladen; auch den versteckten Ordner `.github` mitnehmen.

In GitHub die Umgebung `production` anlegen. Falls der eigene GitHub-Tarif Freigaben unterstützt, vor der Veröffentlichung eine Prüfung verlangen. Der Workflow wird nicht durch einen normalen Push oder eine fremde Pull-Request ausgeführt, sondern nur manuell auf `main`.

## 2 Cloudflare Free vorbereiten

Cloudflare-Konto mit Workers Free verwenden, Zwei-Faktor-Anmeldung einschalten. Keine kostenpflichtigen Zusatzfunktionen aktivieren. Eigene Domain optional; für den kostenlosen Einstieg reicht `workers.dev`.

Nach Installation von Node.js 24 und pnpm:

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec wrangler login
pnpm exec wrangler d1 create tennis-springtime --jurisdiction=eu
```

Die ausgegebene Datenbank-ID in `wrangler.jsonc` eintragen. Den Datenbanknamen und die Bindung `DB` beibehalten. EU-Jurisdiktion wird ausdrücklich beim Anlegen gewählt; dies ersetzt keine Prüfung der weiteren Auftragsverarbeitung.

Den Worker-Namen in `wrangler.jsonc` vorab auf Kollisionen mit bestehenden Projekten prüfen. Für das erste Setzen eines Secrets kann Wrangler anbieten, den neuen Worker anzulegen; nur für das gewünschte neue Projekt bestätigen. Ein bereits bestehender fremder Worker darf nicht überschrieben werden.

## 3 Pflichtangaben und Bot-Schutz

In `wrangler.jsonc` unter `vars` die tatsächlichen Werte für `PRIVACY_CONTROLLER`, `PRIVACY_ADDRESS` und `PRIVACY_CONTACT` eintragen. Dies sind öffentlich angezeigte Angaben, keine Secrets. `PUBLIC_DEPLOYMENT` bleibt `true`, `RETENTION_DAYS` zunächst `30`.

In Cloudflare Turnstile eine kostenlose Widget-Konfiguration für den späteren vollständigen Hostnamen des Workers anlegen. Den öffentlichen Site-Key als `TURNSTILE_SITE_KEY` zu `vars` hinzufügen. Den geheimen Schlüssel ausschließlich als Runtime-Secret hinterlegen. Bei einer eigenen Domain auch diesen Hostnamen beim Widget zulassen. Kein Demo- oder Testschlüssel im öffentlichen Betrieb.

Die ausgelieferten Datenschutztexte beschreiben den technischen Ablauf. Verantwortliche Stelle, zulässige Nutzung, Kontakt, Anbieterbedingungen und die vereinseigenen Hinweise müssen vor Veröffentlichung inhaltlich geprüft und nötigenfalls ergänzt werden.

## 4 Sichere Zugangsdaten erzeugen

```sh
pnpm admin:generate
```

Das Programm erzeugt einen langen zufälligen Zugangscode, seinen Prüfwert und ein unabhängiges Rate-Limit-Geheimnis. Den Zugangscode im Passwortmanager speichern und nur der Organisation geben. Er wird nicht im GitHub-Repository gespeichert. Als Server-Geheimnisse setzen:

```sh
pnpm exec wrangler secret put ADMIN_CODE_HASH
pnpm exec wrangler secret put RATE_LIMIT_SECRET
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY
```

Wrangler fragt die Werte interaktiv ab. Nicht den Zugangscode als `ADMIN_CODE_HASH` eintragen, sondern den ausgegebenen Hash. Keine Secrets in Befehlsargumente, Screenshots, Issues oder Workflow-Dateien schreiben.

Der Zugang wird mit dem erzeugten 43 Zeichen langen Code geöffnet. Eine Sitzung gilt eine Stunde. „Abmelden“ widerruft sie in der Datenbank. Ein neuer `ADMIN_CODE_HASH` macht bestehende Sitzungen sofort ungültig; nach Wechsel muss die Organisation den neuen Code verwenden.

## 5 GitHub mit Cloudflare verbinden

Im Cloudflare-Konto einen auf das Zielkonto begrenzten API-Token für Workers-Veröffentlichung und D1-Verwaltung anlegen. Keine globalen API-Schlüssel verwenden. Die notwendigen Bereiche sind Workers Scripts bearbeiten, D1 bearbeiten und erforderliche Konto-Metadaten lesen. Die Cloudflare-Tokenvorlage für Workers kann hierfür angepasst werden.

In der GitHub-Umgebung `production` die Secrets `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID` hinterlegen. Das sind andere Werte als die drei Runtime-Secrets. Letztere gehören nur in Cloudflare und werden vom Workflow ausschließlich auf Vorhandensein geprüft.

## 6 Daten übernehmen und veröffentlichen

Zuerst die bisherigen Anmeldungen sichern, siehe DATENHALTUNG.md. Ein Sites-Deployment oder neues GitHub-Repository verschiebt diese Daten nicht automatisch.

Konfiguration committen und auf `main` übertragen. In GitHub unter Actions den Workflow **Öffentlich bereitstellen** manuell starten. Dieser führt vor der Veröffentlichung Konfigurationsprüfung, Tests, Build, Schwachstellenprüfung und Secret-Prüfung aus. Anschließend wendet er die Datenbankmigrationen an und veröffentlicht den Worker. Der tatsächlich ausgegebene HTTPS-Link ist die neue Internetadresse; eine Adresse wurde in dieser Vorbereitung noch nicht erzeugt.

Bei bestehender Datenübernahme die Erstbereitstellung in einem kontrollierten Zeitfenster durchführen, Sicherung importieren und Teilnehmerzahl sowie Veranstaltungsdetails prüfen, bevor der Link verteilt wird. Während des Wechsels Anmeldungen an der alten Seite organisatorisch pausieren, damit nichts zwischen Sicherung und Umstieg verloren geht. Die alte Seite erst nach erfolgreicher Kontrolle abkündigen.

## 7 Freigabe prüfen

- Webseite ohne ChatGPT-Anmeldung aufrufen.
- Mit einem frischen Browserprofil prüfen: Teilnehmerliste bleibt ohne Admin-Code gesperrt.
- Testanmeldung mit echter Turnstile-Prüfung absenden; Erfolg erst nach Speicherung.
- Im Admin-Bereich Teilnehmerzahl, Buffet-Beitrag, CSV und Einstellungen prüfen.
- Testeintrag löschen; abmelden; die alte Sitzung darf keinen Zugriff mehr erhalten.
- iPhone/Safari, Android/Chrome und PC-Browser prüfen. Die bestehende Installation auf dem Startbildschirm ist enthalten; Anmeldung benötigt weiterhin Internet.
- GitHub-Artefakte, Repository und Fehlerprotokolle dürfen keine Teilnehmerexporte oder Secrets enthalten.

## Rücknahme und Wiederherstellung

Ein früherer Commit kann erneut gebaut und veröffentlicht werden. Bereits angewandte Datenbankmigrationen werden dadurch nicht rückgängig gemacht. Vor strukturellen Änderungen eine geschützte Sicherung erstellen. Im D1-Free-Tarif ermöglicht Time Travel derzeit bis zu sieben Tage Wiederherstellung. Eine Datenwiederherstellung kann bereits gelöschte Anmeldungen zurückbringen; Löschungen danach erneut abgleichen.

Quellen: [GitHub Pages und Servercode](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), [Worker Assets](https://developers.cloudflare.com/workers/static-assets/), [D1 EU-Jurisdiktion](https://developers.cloudflare.com/d1/configuration/data-location/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).
