# Höllenfeuerclub

Web-App für Spielleitungen: Abenteuer planen, gestalten, spielen. Oberfläche auf Deutsch, Du-Form.

- **Was und warum:** [docs/ANLEITUNG.md](docs/ANLEITUNG.md) (Wünsche), [docs/FAHRPLAN.md](docs/FAHRPLAN.md) (Rangfolge, Entscheidungen mit Grund)
- **Wie:** [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) (Datensystem, Modul-Vertrag, Bausteine). Vor jeder Änderung an einem Modul lesen.

## Regeln

- `eulenbach/` ist weggeschlossen: Das Abenteuer wird noch gespielt. Die Fassung für die App liegt in `src/eulenbach/`, ihre Texte und Werte bleiben Wort für Wort wie dort. Nur auf ausdrücklichen Wunsch anfassen, dort gilt `eulenbach/CLAUDE.md`.
- Nicht auf den Hauptzweig committen, Pull Request nur auf Wunsch.
- Module liegen in `src/modules/<id>/` und reden nur über Daten (`src/core/db.ts`) und Ereignisse (`src/core/bus.ts`) miteinander.
- Alles, was Spielende sehen, geht durch `src/core/visibility.ts`.
- Dauerhafte Folgen schlägt die Automatik vor, die Spielleitung bestätigt. Jede Automatik ist abschaltbar.
- Regelinhalte nur aus SRD 5.1 oder 5.2 (CC BY 4.0) oder selbst geschrieben. Quellen stehen in der App unter Medien.
- Ehrliche Oberfläche: keine toten Knöpfe, keine Platzhalter.
- Neue Entscheidungen mit Grund in den Fahrplan.

## Befehle

```bash
npm run dev          # Entwicklung auf Port 5173
npm run check        # Typen und Unit-Tests
npm run e2e -- wuerfel   # Browsertests eines Moduls (Dev-Server muss laufen)
npm run build        # Web-App nach dist/
npm run build:datei  # eine einzige HTML-Datei nach dist-datei/
npm run server       # Runde im WLAN: Spielende verbinden sich per Handy
```
