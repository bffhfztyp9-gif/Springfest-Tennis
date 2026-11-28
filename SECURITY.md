# Sicherheitshinweise für die Wartung

Secrets, Teilnehmerlisten und Sicherungen gehören nicht in GitHub-Dateien, Issues, Screenshots oder Build-Artefakte. Sicherheitsvorfälle direkt mit der zuständigen Organisation beziehungsweise über eine eingerichtete private GitHub-Sicherheitsmeldung klären. Keine personenbezogenen Daten in öffentliche Fehlerberichte aufnehmen.

Abhängigkeiten werden durch ein Lockfile fixiert und vor der Veröffentlichung auf bekannte Schwachstellen geprüft. Aktualisierungen benötigen Tests, Build und erneute Prüfung. Der manuelle Veröffentlichungsworkflow ist absichtlich vom normalen Push getrennt.

Bei Verdacht auf einen kompromittierten Organisationszugang einen neuen Code mit `pnpm admin:generate` erzeugen, `ADMIN_CODE_HASH` in Cloudflare ersetzen und den neuen Code ausschließlich berechtigten Personen mitteilen. Damit werden frühere Sitzungen ungültig. Bei Verdacht auf kompromittierte Plattformzugänge zusätzlich die betroffenen GitHub-/Cloudflare-Zugangsdaten und API-Tokens über deren Kontoverwaltung widerrufen.

Der technische Prüfbericht und die bewusst nicht verifizierten Punkte stehen in `docs/SICHERHEITSPRUEFUNG.md`.
