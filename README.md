# Höllenfeuerclub

Der Baukasten für Spielleitungen: vom ersten Gedanken bis zum letzten Würfelwurf. Läuft im Browser, auch offline, ohne Konto. Alle Daten bleiben auf deinem Gerät.

## Starten

```bash
npm install
```

```bash
npm run dev
```

Dann <http://localhost:5173> öffnen. Ohne Installation: `npm run build:datei` erzeugt eine einzige HTML-Datei, die sich per Doppelklick öffnet.

## Mit der Runde im selben WLAN

```bash
npm run build
```

```bash
npm run server
```

Das Fenster nennt die Adresse für die Spielenden.

## Sichern

Die Daten liegen im Browser. Wer den Browserspeicher löscht, löscht auch die Kampagne. Unter Einstellungen gibt es Sicherung und Übertragung als Datei.

## Aufbau

[Fahrplan](docs/FAHRPLAN.md), [Architektur](docs/ARCHITEKTUR.md), [die ursprüngliche Anleitung](docs/ANLEITUNG.md). Das Abenteuer Eulenbach liegt unverändert in [eulenbach/](eulenbach/README.md) und als Kampagne in der App: Halle der Kampagnen, „Die Laterne von Eulenbach“.
