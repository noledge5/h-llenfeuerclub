# 🎲 Der ultimative D&D Dungeon Master Baukasten

Ich würde die App als eine Kombination aus **Foundry VTT, D&D Beyond, World Anvil, Inkarnate, Obsidian und einem digitalen DM-Spielleiterbildschirm** konzipieren – mit einer einheitlichen Oberfläche und vollständig miteinander verknüpften Funktionen.

Das Ziel ist, dass du vom ersten Gedanken an ein Abenteuer bis zum letzten Würfelwurf einer Kampagne alles in einer einzigen App erledigen kannst.

---

# 1. 🏠 Dashboard & Kampagnenverwaltung

Deine zentrale Schaltzentrale als Dungeon Master.

- Mehrere Kampagnen gleichzeitig verwalten
- Kampagnen erstellen, kopieren und archivieren
- Eigene Titelbilder und Hintergrundbilder
- Übersicht über die nächste Spielsession
- Aktuelle Spielergruppe
- Zuletzt bearbeitete Inhalte
- Offene Quests und Handlungsstränge
- Aktueller Aufenthaltsort der Gruppe
- Ingame-Datum und Uhrzeit
- Kampagnenfortschritt
- Schnellzugriff auf wichtige Werkzeuge
- Favoriten und Lesezeichen
- Aufgabenliste für den DM
- Kalender und Terminplanung
- Kampagnenstatistiken
- Automatische Zusammenfassung der letzten Session
- Individuell anpassbare Widgets
- Globale Suche über sämtliche Inhalte

# 2. 📖 Abenteuer- & Story-Baukasten

Ein visueller Editor, mit dem du komplette Abenteuer schreiben und strukturieren kannst.

### Abenteuerstruktur

- Kampagnen
- Akte
- Kapitel
- Abenteuer
- Szenen
- Begegnungen
- Ereignisse
- Dialoge
- Entscheidungen
- Alternative Enden

### Visueller Story-Editor

- Drag-and-drop-Editor
- Verzweigte Handlungsstränge
- Entscheidungsbäume
- Verbindungen zwischen Szenen
- Voraussetzungen für Ereignisse
- Konsequenzen von Spielerentscheidungen
- Automatische Ereignisauslöser
- Zeitabhängige Ereignisse
- Zufallsereignisse
- Verschiedene Lösungswege
- Markierung abgeschlossener Szenen
- Geheime Informationen für den DM
- Vorlesetexte für Spieler
- Checklisten pro Szene
- Versionierung und Rückgängig-Funktion

### Beispiel einer Abenteuerstruktur

```mermaid
flowchart TD
    A["Ankunft im Dorf"] --> B["Taverne"]
    A --> C["Tempel"]
    A --> D["Marktplatz"]
    B --> E["Gerücht über eine Mine"]
    C --> F["Verschwundener Priester"]
    D --> G["Diebstahl"]
    E --> H["Verlassene Mine"]
    F --> H
    G --> I["Diebesgilde"]
    I --> H
    H --> J["Bosskampf"]
    J --> K["Dorf gerettet"]
    J --> L["Fluch freigesetzt"]
```

# 3. 🌍 Weltenbau & Lore-System

Eine eigene, miteinander verknüpfte Enzyklopädie deiner Spielwelt.

### Geografie

- Universen
- Dimensionen und Ebenen
- Kontinente
- Königreiche
- Regionen
- Städte
- Dörfer
- Gebäude
- Dungeons
- Sehenswürdigkeiten
- Straßen und Handelsrouten
- Geheime Orte
- Klimazonen
- Biome

### Gesellschaft und Geschichte

- Völker und Kulturen
- Königshäuser
- Religionen
- Götter und Pantheons
- Organisationen
- Fraktionen
- Gilden
- Politische Systeme
- Gesetze
- Sprachen
- Währungen
- Kriege und Konflikte
- Historische Ereignisse
- Legenden und Mythen
- Prophezeiungen
- Eigene Magiesysteme

### Besondere Funktionen

- Interaktive Zeitleiste
- Stammbäume
- Beziehungsnetzwerke
- Politische Karten
- Verlinkungen wie bei Wikipedia
- Automatische Rückverweise
- Wissensstand einzelner Spieler
- Verborgene und öffentliche Informationen
- Veränderung der Welt durch Spieleraktionen
- Unterschiedliche historische Kartenzustände

# 4. 🗺️ Karteneditor & Map-Baukasten

Ein integrierter Editor für sämtliche Kartenarten.

| Kartentyp | Funktionen |
|---|---|
| Weltkarte | Kontinente, Meere, Gebirge |
| Regionskarte | Wälder, Straßen, Grenzen |
| Stadtkarte | Gebäude, Bezirke, Geschäfte |
| Dungeonkarte | Räume, Türen, Fallen |
| Battlemap | Taktische Kämpfe |
| Innenräume | Tavernen, Häuser, Schlösser |
| Schiffskarte | Decks, Kabinen, Geschütze |
| Höhlenkarte | Tunnel, Abgründe, Wasser |
| Hexmap | Erkundung und Reisen |
| Dreidimensionale Karte | Gelände, Höhen, Gebäude |

### Editor-Werkzeuge

- Freihandzeichnen
- Terrain-Pinsel
- Automatische Küstenlinien
- Gebäude platzieren
- Räume automatisch erstellen
- Wände und Türen zeichnen
- Fenster und Geheimtüren
- Treppen und Portale
- Mehrere Stockwerke
- Höhenunterschiede
- Texturen und Materialien
- Objektbibliothek
- Ebenensystem
- Raster und Hexfelder
- Rasterlose Karten
- Maßstab einstellen
- Kartenbeschriftungen
- Kartenmarker mit Verlinkungen
- Eigene Bilder importieren
- Zufällige Dungeon-Generierung
- Automatische Raumgestaltung
- Karten direkt als Spieltisch öffnen

# 5. 🎮 Virtueller Spieltisch – VTT

Das Herzstück während einer laufenden Spielsession.

### Grundfunktionen

- 2D-, isometrische und optionale 3D-Ansicht
- Zoomen und Verschieben
- Figuren per Drag-and-drop bewegen
- Mehrfachauswahl
- Figuren gruppieren
- Bewegungsreichweite anzeigen
- Entfernungsmessung
- Bewegungspfade planen
- Wegpunkte setzen
- Kollision mit Wänden
- Sichtlinienberechnung
- Dynamische Beleuchtung
- Fog of War
- Bereits erkundete Bereiche
- Individuelle Spielersicht
- Geheime DM-Ebene
- Versteckte Gegner
- Interaktive Türen und Truhen
- Portale zwischen Karten
- Szenenwechsel
- Ping-System
- Zeichnen auf der Karte
- Temporäre Markierungen
- Rückgängig-Funktion

### Taktische Werkzeuge

- Kegel
- Kreise
- Linien
- Würfel und Quadrate
- Zauberradien
- Explosionen
- Auren
- Reichweiten
- Deckungsberechnung
- Schwieriges Gelände
- Flughöhe
- Unterwasserkampf
- Sichtbehinderungen
- Gefahrenzonen
- Automatische Flächeneffekte

### Ansichtsmodi

- DM-Ansicht
- Spieleransicht
- Zuschaueransicht
- Präsentationsmodus
- Fernseher- und Beamer-Modus
- Digitaler Tisch mit Touchscreen
- Vollbildmodus
- Geteilter Bildschirm
- Cinematic-Modus

# 6. 🧙 Figuren- & Miniaturen-Baukasten

Ein eigener Editor, mit dem du individuelle Helden, NPCs und Monster gestalten kannst.

### Figur nehmen und gestalten

- Körperbau
- Größe
- Spezies
- Gesicht
- Hautfarbe
- Haare
- Augen
- Narben
- Tätowierungen
- Hörner
- Flügel
- Schwänze
- Kleidung
- Rüstungen
- Waffen
- Schilde
- Accessoires
- Umhänge
- Magische Effekte
- Sockelgestaltung
- Individuelle Farbpaletten

### Darstellungsformen

- 2D-Token
- Animierte 2D-Figuren
- Top-down-Figuren
- Charakterporträts
- 3D-Miniaturen
- Isometrische Figuren
- Eigene importierte Modelle
- Verschiedene Posen

### Dynamische Veränderungen

- Ausgerüstete Gegenstände werden sichtbar
- Waffenwechsel
- Verwandlungen
- Tiergestalten
- Beschwörungen
- Unsichtbarkeit
- Verletzungszustände
- Magische Verzauberungen
- Größenveränderungen
- Alternative Erscheinungsformen

# 7. ✨ Animationen & Spezialeffekte

Damit sich der Spieltisch lebendig anfühlt.

### Figurenanimationen

- Atmen und Leerlauf
- Gehen
- Rennen
- Schleichen
- Springen
- Fliegen
- Schwimmen
- Klettern
- Angreifen
- Blocken
- Ausweichen
- Zaubern
- Trefferreaktionen
- Umfallen
- Bewusstlosigkeit
- Aufstehen
- Sterben
- Wiederbelebung
- Gesten und Emotionen

### Zauberanimationen

- Feuerbälle
- Blitze
- Eisgeschosse
- Magische Projektile
- Heilung
- Schutzschilde
- Teleportation
- Beschwörungen
- Nekromantie
- Giftwolken
- Tornados
- Lichtstrahlen
- Portale
- Magische Runen
- Elementareffekte
- Anhaltende Zauberflächen

### Umgebungseffekte

- Regen
- Schnee
- Nebel
- Gewitter
- Sandstürme
- Wind
- Fließendes Wasser
- Lava
- Flackernde Fackeln
- Rauch
- Funken
- Fallende Blätter
- Tageszeitenwechsel
- Erdbeben
- Einstürzende Gebäude

### Animationseditor

- Eigene Effektkombinationen
- Flugbahnen
- Geschwindigkeit
- Partikel
- Farben
- Dauer
- Verzögerungen
- Soundverknüpfungen
- Kameraeffekte
- Zeitlupe
- Automatische Auslösung durch Aktionen

# 8. 📜 Digitale Charakterbögen

Vollständig interaktiv und regelbasiert.

### Charaktererstellung

- Geführter Charaktergenerator
- D&D 5e 2014 und 2024 als getrennte Regelprofile
- Spezies und Abstammung
- Klassen und Unterklassen
- Multiclassing
- Hintergründe
- Talente
- Attribute
- Point Buy
- Standardwerte
- Auswürfeln
- Fertigkeiten
- Sprachen
- Startausrüstung
- Persönlichkeitsmerkmale
- Hintergrundgeschichte
- Charakterporträts

### Automatische Berechnungen

- Attributsmodifikatoren
- Übungsbonus
- Rüstungsklasse
- Initiative
- Trefferpunkte
- Rettungswürfe
- Passive Wahrnehmung
- Angriffswerte
- Schadenswerte
- Zauber-SG
- Traglast
- Bewegung
- Konzentration
- Ressourcen
- Resistenzen und Immunitäten

### Live-Tracking

- Aktuelle und maximale Lebenspunkte
- Temporäre Trefferpunkte
- Trefferwürfel
- Zauberplätze
- Fähigkeiten
- Inspiration
- Erschöpfung
- Todesrettungswürfe
- Zustände
- Verbrauchsgegenstände
- Munition
- Konzentration
- Kurze und lange Rast
- Erfahrungspunkte
- Levelaufstieg

### Komfortfunktionen

- Direkt vom Charakterbogen würfeln
- Automatische Levelaufstiege mit Auswahlmöglichkeiten
- Eigene Felder
- Layout anpassen
- Charakterentwicklung dokumentieren
- Charakterbogen als PDF exportieren
- Mobile Ansicht
- Offline-Nutzung
- Änderungen zwischen DM und Spieler synchronisieren

# 9. ⚔️ Kampfsystem & Encounter Builder

### Begegnungen vorbereiten

- Gegner auswählen
- Gegnergruppen erstellen
- Schwierigkeit berechnen
- Gruppengröße berücksichtigen
- Gegner auf Karten platzieren
- Verstärkungswellen
- Hinterhalte
- Bossphasen
- Umweltgefahren
- Alternative Kampfziele
- Zeitlimits
- Fluchtbedingungen
- Begegnungen als Vorlage speichern

### Laufender Kampf

- Automatische Initiative
- Manuelle Initiative
- Rundenübersicht
- Aktiver Charakter hervorgehoben
- Zugreihenfolge ändern
- Aktionen
- Bonusaktionen
- Reaktionen
- Bewegung
- Legendäre Aktionen
- Hortaktionen
- Mehrfachangriffe
- Gelegenheitsangriffe
- Automatische Schadensberechnung
- Kritische Treffer
- Heilung
- Resistenzen
- Verwundbarkeiten
- Rettungswürfe
- Konzentrationsprüfungen
- Automatisches Ablaufen von Effekten
- Kampfprotokoll
- Kampf pausieren und später fortsetzen

### Optional intelligente Gegner

- Aggressiv
- Defensiv
- Taktisch
- Ängstlich
- Beschützend
- Hinterhältig
- Fluchtverhalten
- Moralwert
- Zielprioritäten
- Gruppenverhalten

**Wichtig wäre eine jederzeit mögliche manuelle Entscheidung des DMs.** Sämtliche Automatisierungen sollten einzeln deaktivierbar sein.

# 10. 👹 Monster- & Bestiarium-Baukasten

- Monsterdatenbank
- Eigene Monster erstellen
- Statblock-Editor
- Herausforderungsgrad
- Trefferpunkte
- Angriffe
- Fähigkeiten
- Sinne
- Bewegungsarten
- Resistenzen
- Immunitäten
- Verhaltensweisen
- Lebensräume
- Beutetabellen
- Monsterfamilien
- Varianten
- Elitegegner
- Bossgegner
- Mehrphasige Gegner
- Zufällige Monster generieren
- Monster skalieren
- Eigene Tokens und Animationen
- Monster direkt auf den Spieltisch ziehen
- Statblocks importieren und exportieren
- Spielerwissen über Monster freischalten

# 11. 👥 NPC-Verwaltung

Jeder NPC bekommt eine eigene digitale Karteikarte.

- Name und Spitzname
- Porträt
- Alter
- Beruf
- Herkunft
- Aufenthaltsort
- Persönlichkeit
- Stimme und Sprechweise
- Motivation
- Ziele
- Ängste
- Geheimnisse
- Beziehungen
- Fraktionszugehörigkeit
- Inventar
- Fähigkeiten
- Einstellung gegenüber der Gruppe
- Wissen über die Spieler
- Frühere Begegnungen
- Gesprächsnotizen
- Tagesablauf
- Aufenthaltswechsel
- Lebendig, vermisst oder verstorben

### Erweiterte NPC-Simulation

- NPCs erinnern sich an Spielerhandlungen
- Beziehungen verändern sich
- NPCs verfolgen eigene Ziele
- Händler passen Preise an
- NPCs reagieren auf Weltereignisse
- Rivalitäten und Freundschaften entstehen
- Informationen und Gerüchte verbreiten sich

# 12. 📚 Digitales DM-Handbuch & Regelwerk

Ein durchsuchbares Nachschlagewerk direkt am Spieltisch.

### Regelbibliothek

- Grundregeln
- Kampfregeln
- Magieregeln
- Fähigkeiten
- Fertigkeiten
- Rettungswürfe
- Zustände
- Ausrüstung
- Reisen
- Erkundung
- Rast
- Krankheiten
- Gifte
- Fallen
- Umwelteinflüsse
- Soziale Begegnungen
- Deckung
- Sicht und Beleuchtung

### Intelligente Funktionen

- Volltextsuche
- Regelbegriffe per Hover erklären
- Querverweise
- Quellenangaben
- Eigene Hausregeln
- Regelvarianten
- Favoriten
- Schnellzugriff
- Eigene Kommentare
- Mehrere Editionen
- Regelkonflikte kennzeichnen
- Kontextabhängige Regelvorschläge

Die App sollte mit offenen beziehungsweise entsprechend lizenzierten Regelinhalten und eigenen Inhalten arbeiten. Geschützte offizielle Bücher lassen sich als separat autorisierte Inhalte vorsehen.

# 13. 🛡️ Individueller DM-Screen

Ein frei konfigurierbarer digitaler Spielleiterschirm.

| Widget | Inhalt |
|---|---|
| Gruppenübersicht | HP, AC, passive Werte |
| Initiative | Aktuelle Kampfreihenfolge |
| Schnellwürfel | Alle Würfelarten |
| NPC-Karten | Wichtige Personen |
| Szenennotizen | Aktuelle Handlung |
| Regelwerk | Häufig benötigte Regeln |
| Zufallstabellen | Spontane Ereignisse |
| Weltzeit | Datum, Uhrzeit, Wetter |
| Musiksteuerung | Atmosphäre und Effekte |
| Geheimnisse | Verborgene Informationen |
| Questübersicht | Aktuelle Aufgaben |
| Timer | Zeitdruck und Ereignisse |
| Monsterkarten | Gegnerwerte |
| Schnellgenerator | Namen, Orte, Gegenstände |

Alle Fenster sollten verschiebbar, skalierbar, minimierbar und als individuelle Layouts speicherbar sein.

# 14. 🎲 Würfelsystem

- W2, W4, W6, W8, W10, W12, W20, W100
- Individuelle Würfel
- Physikalisch animierte 3D-Würfel
- Würfelfarben und Materialien
- Eigene Würfelsets
- Vorteil und Nachteil
- Automatische Modifikatoren
- Geheime DM-Würfe
- Blindwürfe
- Gruppenwürfe
- Massenwürfe
- Schadenswürfe
- Würfelmakros
- Explodierende Würfel
- Würfelhistorie
- Würfelstatistiken
- Manuelle Eingabe echter Würfelergebnisse
- Besondere Animationen bei kritischen Ergebnissen

# 15. 🎒 Inventar, Gegenstände & Ausrüstung

### Inventarsystem

- Drag-and-drop-Inventar
- Ausrüstungsslots
- Rucksäcke und Behälter
- Verschachtelte Behälter
- Gewicht und Traglast
- Währungen
- Geteilte Gruppenkasse
- Gruppeninventar
- Gegenstände übergeben
- Gegenstände auf der Karte ablegen
- Verbrauchsgegenstände
- Munition
- Haltbarkeit als optionale Regel
- Identifizierte und unbekannte Gegenstände

### Gegenstands-Baukasten

- Waffen
- Rüstungen
- Schilde
- Schmuck
- Tränke
- Schriftrollen
- Artefakte
- Verfluchte Gegenstände
- Magische Gegenstände
- Materialien
- Questgegenstände
- Eigene Effekte
- Einstimmung
- Ladungen
- Seltenheitsstufen
- Individuelle Illustrationen
- Automatische Charakterboni

# 16. 🔮 Zauber- & Fähigkeiten-Baukasten

- Zauberdatenbank
- Eigene Zauber erstellen
- Zaubergrade
- Magieschulen
- Komponenten
- Reichweite
- Wirkungsdauer
- Konzentration
- Ritualzauber
- Schadensarten
- Rettungswürfe
- Skalierung bei höheren Zaubergraden
- Flächenvorlagen
- Verknüpfte Animationen
- Soundeffekte
- Automatisierte Wirkungen
- Beschwörungen
- Buffs und Debuffs
- Eigene Klassenfähigkeiten
- Abklingzeiten
- Ressourcenverbrauch

# 17. 🧪 Crafting, Handel & Wirtschaft

- Händler erstellen
- Interaktive Geschäfte
- Händlerbestände
- Kauf und Verkauf
- Feilschen
- Regionale Preise
- Angebot und Nachfrage
- Schwarzmarkt
- Auktionen
- Banken
- Schulden
- Immobilien
- Herstellungsrezepte
- Alchemie
- Schmiedekunst
- Verzauberung
- Kräuterkunde
- Materialsammlung
- Herstellungskosten
- Herstellungszeiten
- Arbeitsfortschritt
- Eigene Handwerksberufe

# 18. 📋 Questverwaltung & Spielerjournal

- Hauptquests
- Nebenquests
- Persönliche Charakterquests
- Geheime Quests
- Fraktionsquests
- Wiederkehrende Aufgaben
- Questketten
- Teilziele
- Optionale Ziele
- Zeitlimits
- Auftraggeber
- Belohnungen
- Questgegenstände
- Alternative Lösungswege
- Konsequenzen
- Automatische Fortschrittsanzeige
- Gemeinsames Spielerjournal
- Private Spielernotizen
- Entdeckte Hinweise
- Automatische Verlinkung mit Karten und NPCs

# 19. ⏳ Tracking-System für wirklich alles

Ein zentrales System, mit dem der DM sämtliche Veränderungen verfolgen kann.

| Kategorie | Tracking |
|---|---|
| Charaktere | HP, Ressourcen, Zustände |
| Kampf | Initiative, Runden, Aktionen |
| Magie | Zauberplätze, Konzentration |
| Ausrüstung | Gewicht, Munition, Ladungen |
| Gruppe | Nahrung, Wasser, Gold |
| Zeit | Stunden, Tage, Jahreszeiten |
| Reisen | Entfernung, Tempo, Erschöpfung |
| Quests | Fortschritt, Fristen |
| Fraktionen | Ruf, Einfluss, Feindschaften |
| NPCs | Aufenthaltsort, Beziehung, Status |
| Welt | Kriege, Ereignisse, Veränderungen |
| Gefahren | Krankheiten, Flüche, Gifte |
| Gebäude | Baufortschritt, Einnahmen |
| Story | Entscheidungen und Konsequenzen |
| Spielerwissen | Bekannte und unbekannte Informationen |

### Universelle Fortschrittsanzeigen

Du solltest eigene Tracker erstellen können, beispielsweise:

- Ritual der Kultisten – 7/10
- Verdacht der Stadtwache – 45 %
- Vertrauen des Königs – 3/5
- Ausbreitung der Seuche – 62 %
- Einsturz der Höhle – 4 Runden
- Vollmond – 2 Tage
- Wiedererwachen des Drachen – 8/12

Bei bestimmten Werten können automatisch Ereignisse ausgelöst werden.

# 20. 🌦️ Kalender, Wetter & Weltsimulation

- Eigene Kalender erstellen
- Eigene Monatsnamen
- Unterschiedliche Jahreslängen
- Wochentage
- Feiertage
- Mondphasen
- Mehrere Monde
- Jahreszeiten
- Sonnenaufgang und Sonnenuntergang
- Dynamisches Wetter
- Regionale Wetterbedingungen
- Temperatur
- Naturkatastrophen
- Zeit vorspulen
- Automatischer Zeitfortschritt
- Geplante Ereignisse
- Fristen und Erinnerungen
- Auswirkungen auf Reisen und Kämpfe

# 21. 🐎 Reise- & Erkundungssystem

- Routenplanung auf Weltkarten
- Entfernung berechnen
- Reisegeschwindigkeit
- Unterschiedliche Fortbewegungsmittel
- Pferde und Reittiere
- Schiffe
- Luftschiffe
- Wetterauswirkungen
- Zufallsbegegnungen
- Nachtlager
- Wachschichten
- Nahrung und Wasser
- Orientierung
- Verlaufen
- Spuren lesen
- Ressourcen sammeln
- Überlebensmechaniken
- Erkundungsfortschritt
- Hexcrawl-Unterstützung
- Automatische Reisetagebücher

# 22. 🎵 Musik, Soundboard & Atmosphäre

- Hintergrundmusik
- Umgebungsgeräusche
- Kampfmusik
- Bossmusik
- Tavernengeräusche
- Waldatmosphäre
- Höhlenatmosphäre
- Wettergeräusche
- Waffen- und Zaubereffekte
- Individuelles Soundboard
- Mehrere Tonspuren gleichzeitig
- Lautstärkeregelung pro Spur
- Sanfte Übergänge
- Automatische Musikwechsel
- Ortsabhängige Geräusche
- Räumlicher Sound
- Eigene Audiodateien importieren
- Synchronisierte Wiedergabe für Spieler
- Szenenbezogene Playlists

# 23. 🎭 Dialoge, Handouts & Inszenierung

- Dialogeditor
- Verzweigte Gespräche
- NPC-Porträts einblenden
- Sprechblasen
- Charakterstimmen
- Vorlesefunktion
- Briefe erstellen
- Pergamente
- Verträge
- Steckbriefe
- Tagebuchseiten
- Kartenfragmente
- Zeitungen
- Geheime Botschaften
- Übersetzbare Schriftzeichen
- Individuelle Handouts für einzelne Spieler
- Bilder auf dem Spielerbildschirm anzeigen
- Cinematische Kamerafahrten
- Szenenübergänge
- Intro- und Outro-Sequenzen

# 24. 🧩 Rätsel, Fallen & Minispiele

### Rätsel

- Zahlenrätsel
- Schieberätsel
- Runenrätsel
- Kombinationenschlösser
- Symbolrätsel
- Labyrinthe
- Logikrätsel
- Licht- und Spiegelrätsel
- Musikrätsel
- Interaktive Gegenstände

### Fallen

- Druckplatten
- Giftpfeile
- Fallgruben
- Magische Fallen
- Auslöser
- Entschärfungsmechaniken
- Versteckte Mechanismen
- Mehrstufige Fallen

### Minispiele

- Kartenspiele
- Tavernenwürfelspiele
- Wettrennen
- Verfolgungsjagden
- Gladiatorenkämpfe
- Schlösserknacken
- Angeln
- Handwerk
- Diplomatie
- Gerichtsverhandlungen

# 25. 🎰 Zufallsgeneratoren

Ein kompletter Werkzeugkasten für spontane Improvisation.

| Generatoren | |
|---|---|
| NPCs | Namen |
| Tavernen | Speisekarten |
| Städte | Dörfer |
| Königreiche | Religionen |
| Dungeons | Räume |
| Monster | Bossgegner |
| Begegnungen | Hinterhalte |
| Quests | Abenteuerideen |
| Schätze | Magische Gegenstände |
| Händler | Ladeninventare |
| Wetter | Naturereignisse |
| Gerüchte | Geheimnisse |
| Flüche | Krankheiten |
| Rätsel | Fallen |
| Bücher | Briefe |
| Fraktionen | Konflikte |
| Persönlichkeiten | Hintergrundgeschichten |
| Wildmagie | Magische Ereignisse |

Zusätzlich sollte es einen Editor für eigene Zufallstabellen mit Gewichtungen, Bedingungen und verschachtelten Tabellen geben.

# 26. 🤖 Optionaler KI-DM-Assistent

Ein Assistent, der den Inhalt deiner Kampagne kennt und dir während der Vorbereitung und beim Spielen hilft.

### Vorbereitung

- Abenteuerideen entwickeln
- NPCs ausarbeiten
- Dialoge schreiben
- Orte beschreiben
- Begegnungen vorbereiten
- Hintergrundgeschichten verknüpfen
- Logikfehler finden
- Offene Handlungsstränge erkennen
- Rätsel entwickeln
- Eigene Gegenstände entwerfen

### Während des Spiels

- Spontane NPCs erstellen
- Regelstellen finden
- Auf unerwartete Entscheidungen reagieren
- Szenenbeschreibungen formulieren
- Konsequenzen vorschlagen
- Gegnerverhalten vorschlagen
- Namen und Details wiederfinden
- Vergessene Ereignisse melden
- Improvisationshilfe
- Alternative Handlungswege vorschlagen

### Nach der Session

- Mit Zustimmung der Beteiligten Gespräche transkribieren
- Session zusammenfassen
- Entscheidungen dokumentieren
- Neue NPCs erkennen
- Questfortschritte vorschlagen
- Weltveränderungen erfassen
- Vorbereitung für die nächste Session

Der DM sollte sämtliche vorgeschlagenen dauerhaften Änderungen bestätigen können. Geheime Informationen müssen vor dem Zugriff durch Spieler geschützt bleiben.

# 27. 🌐 Multiplayer & Spieler-App

- Spieler per Einladungscode hinzufügen
- Online- und lokale Spielrunden
- Gemeinsamer Spieltisch
- Echtzeitsynchronisation
- Eigene Spielerprofile
- Charakterzuweisung
- Individuelle Sichtbereiche
- Berechtigungssystem
- Private Nachrichten
- Geheime Würfe
- Gruppenchat
- Sprachchat
- Optionaler Videochat
- Abstimmungen
- Bereitschaftsanzeige
- Handheben
- Figurenkontrolle
- Gemeinsame Notizen
- Mobile Begleit-App
- Wiederverbindung nach Verbindungsabbruch
- Asynchrones Spielen zwischen Sessions

# 28. 🏰 Erweiterte Spielsysteme

Für langfristige und besonders umfangreiche Kampagnen.

### Festungen & Königreiche

- Eigene Burgen
- Gebäude ausbauen
- Personal einstellen
- Einnahmen und Ausgaben
- Ressourcenverwaltung
- Verteidigungsanlagen
- Politische Entscheidungen
- Armeen
- Diplomatie
- Gebietskontrolle

### Weitere Spielmechaniken

- Massenkämpfe
- Belagerungen
- Schiffskämpfe
- Fahrzeugkämpfe
- Luftkämpfe
- Fraktionskriege
- Begleiter und Haustiere
- Söldner
- Ausbildungen
- Berufe
- Downtime-Aktivitäten
- Ruf und Bekanntheit
- Kopfgelder
- Kriminalität
- Gefängnis
- Langfristige Projekte

# 29. ⚙️ Homebrew- & Automatisierungs-Baukasten

Das wäre eines der wichtigsten Features der gesamten App.

Du solltest nahezu jede Spielmechanik selbst erstellen können, ohne programmieren zu müssen.

### Eigene Inhalte erstellen

- Klassen
- Unterklassen
- Spezies
- Talente
- Fertigkeiten
- Zauber
- Monster
- Gegenstände
- Zustände
- Schadensarten
- Attribute
- Ressourcen
- Würfelregeln
- Charakterbögen
- Komplette eigene Regelsysteme

### Visueller Wenn-dann-Editor

| Auslöser | Bedingung | Aktion |
|---|---|---|
| Spieler betritt Raum | Falle aktiv | Rettungswurf starten |
| Boss erreicht 50 % HP | Phase 1 aktiv | Phase 2 starten |
| Truhe wird geöffnet | Schlüssel vorhanden | Beute verteilen |
| Spieler wirkt Zauber | Ziel ausgewählt | Animation abspielen |
| Mitternacht beginnt | Vollmond | Verwandlung auslösen |
| Quest abgeschlossen | Alle Ziele erfüllt | Belohnung vergeben |
| NPC stirbt | Mitglied einer Gilde | Ruf reduzieren |
| Tür wird geöffnet | Gegner dahinter | Gegner sichtbar machen |
| Kampf beginnt | Boss anwesend | Bossmusik starten |

# 30. 📊 Sessionverwaltung & Statistiken

### Vor der Session

- Vorbereitungscheckliste
- Geplante Szenen
- Benötigte NPCs
- Begegnungen
- Karten und Handouts
- Offene Fragen
- Spieltermin
- Teilnehmer

### Während der Session

- Session-Timer
- Pausen-Timer
- Live-Notizen
- Automatisches Ereignisprotokoll
- Wichtige Entscheidungen markieren
- Improvisierte Inhalte speichern

### Nach der Session

- Zusammenfassung
- Erfahrungspunkte verteilen
- Beute verteilen
- Queststatus aktualisieren
- Änderungen der Spielwelt
- Nächste Session vorbereiten

### Statistiken

- Gesamtspielzeit
- Anzahl der Sessions
- Besiegte Gegner
- Verursachter Schaden
- Erhaltene Heilung
- Kritische Treffer
- Kritische Fehlschläge
- Würfelverteilung
- Häufig verwendete Zauber
- Gesammeltes Gold
- Zurückgelegte Entfernung
- Charaktertode
- Abgeschlossene Quests
- Wichtigste Entscheidungen

# 31. 🎨 Asset- & Medienbibliothek

Eine zentrale Verwaltung sämtlicher kreativer Inhalte.

- Bilder
- Illustrationen
- Porträts
- Token
- 3D-Modelle
- Animationen
- Karten
- Texturen
- Musik
- Soundeffekte
- Videos
- Schriftarten
- Icons
- Effektvorlagen
- Dokumente
- PDFs
- Eigene Ordner
- Tags und Filter
- Favoriten
- Vorschau
- Duplikaterkennung
- Quellen- und Lizenzinformationen
- Kampagnenübergreifende Nutzung

# 32. 🔧 Technische Grundfunktionen

Diese Funktionen werden bei solchen Projekten häufig unterschätzt.

- Automatisches Speichern
- Lokale Speicherung
- Offline-Modus
- Optionale Cloud-Synchronisation
- Automatische Backups
- Versionsverlauf
- Wiederherstellung gelöschter Inhalte
- Komplette Kampagnen exportieren
- Import und Export über JSON
- PDF-Export
- ZIP-Export inklusive Assets
- Unterstützung mehrerer Bildschirme
- Desktop-, Browser- und Tablet-Unterstützung
- Smartphone-Ansicht
- Dark Mode
- Individuelle Designs
- Skalierbare Oberfläche
- Tastenkürzel
- Barrierefreiheit
- Farbenblindheitsmodus
- Mehrsprachigkeit
- Leistungsmodus für schwache Geräte
- Mod- und Plugin-System
- Datenschutz und differenzierte Zugriffsrechte
- Session-Zero-Werkzeuge und Sicherheitskarten

---

# 33. 💎 Besondere Premium-Features

Folgende Funktionen könnten die App besonders machen.

| Feature | Beschreibung |
|---|---|
| **Lebendige Spielwelt** | NPCs und Fraktionen entwickeln sich im Hintergrund weiter. |
| **Zeitrückspulung** | Einen früheren Zustand einer Kampagne wiederherstellen. |
| **Alternative Zeitlinien** | Unterschiedliche Entscheidungen als separate Kampagnenzweige ausprobieren. |
| **Kampagnengedächtnis** | Sämtliche Ereignisse und Beziehungen miteinander verknüpfen. |
| **Cinematic Mode** | Inszenierte Szenen mit Kamera, Licht, Musik und Figuren. |
| **Director Mode** | Ereignisse während des Spielens im Hintergrund vorbereiten. |
| **Spielerwissen** | Jeder Spieler sieht ausschließlich die ihm bekannten Informationen. |
| **Dynamische Weltkarte** | Städte, Grenzen und Orte verändern sich im Spielverlauf. |
| **Digitale Miniaturen** | Animierte Figuren mit sichtbarer Ausrüstung. |
| **Interaktive Bücher** | Spieler können Bücher innerhalb der Spielwelt lesen. |
| **Live-Codex** | Eine Enzyklopädie wächst automatisch mit den Entdeckungen der Gruppe. |
| **Replay-System** | Kämpfe und Spielereignisse erneut abspielen. |
| **Abenteuer-Simulator** | Vorbereitete Begegnungen testweise durchspielen. |
| **Komplett zufälliger Dungeon** | Räume, Gegner, Beute, Licht und Fallen gemeinsam generieren. |
| **Physischer Tischmodus** | Echte Miniaturen auf einem digitalen Spielbrett verwenden. |
| **Solo-Abenteuer** | Abenteuer alleine mit optionalem automatisiertem Spielleiter erleben. |
| **Co-DM-Modus** | Mehrere Spielleiter verwalten gemeinsam eine Kampagne. |
| **Community-Hub** | Eigene freigegebene Abenteuer, Karten und Erweiterungen austauschen. |

---

# 34. 🖥️ So würde ich die App strukturieren

Ich würde die gesamte Anwendung in sechs Hauptbereiche unterteilen, damit sie trotz des enormen Funktionsumfangs übersichtlich bleibt.

| Hauptbereich | Enthaltene Module |
|---|---|
| 🏠 **Zentrale** | Dashboard, Kampagnen, Termine, Statistiken |
| 📖 **Planen** | Abenteuer, Story, Quests, Begegnungen, Sessions |
| 🌍 **Welt** | Karten, Orte, NPCs, Fraktionen, Geschichte, Kalender |
| 🛠️ **Erstellen** | Figuren, Monster, Gegenstände, Zauber, Animationen, Homebrew |
| 🎮 **Spielen** | Spieltisch, DM-Screen, Kampf, Würfel, Musik, Spieler |
| 📚 **Bibliothek** | Regelwerk, Handbuch, Assets, Vorlagen, Generatoren |

Dazu kommen eine jederzeit erreichbare globale Suche, ein Schnellzugriffsmenü und der optionale KI-Assistent.

## Aufbau des Spielbildschirms

| Linke Seitenleiste | Zentraler Spielbereich | Rechte Seitenleiste |
|---|---|---|
| Szenen | | Initiative |
| Karten | | Gegner |
| Spieler | **Interaktiver Spieltisch** | Charakterwerte |
| NPCs | Figuren und Animationen | Zustände |
| Quests | Dynamische Beleuchtung | Kampflog |
| Notizen | Effekte und Bewegungen | Chat |
| Bibliothek | | Würfelhistorie |

**Obere Werkzeugleiste:** Auswahl, Bewegung, Zeichnen, Messen, Zauberflächen, Licht, Wetter, Fog of War, Kamera.

**Untere Werkzeugleiste:** Fähigkeiten, Zauber, Angriffe, Gegenstände, Makros, Würfel, Musik und Schnellaktionen.

Alle Seitenelemente sollten ausblendbar und auf weitere Monitore verschiebbar sein.

---

# 35. 🚀 Empfohlene Entwicklungsreihenfolge

Wenn du diese App tatsächlich entwickeln möchtest, würde ich sie modular aufbauen.

| Phase | Schwerpunkt | Priorität |
|---|---|---|
| 1 | Grundgerüst, Datenbank, Kampagnen, Speichern | 🔴 Sehr hoch |
| 2 | Abenteuereditor, Notizen, NPCs, Weltverwaltung | 🔴 Sehr hoch |
| 3 | Charakterbögen, Regelwerk, Würfelsystem | 🔴 Sehr hoch |
| 4 | 2D-Spieltisch, Karten, Tokens, Fog of War | 🔴 Sehr hoch |
| 5 | Kampf, Initiative, Tracking, DM-Screen | 🔴 Sehr hoch |
| 6 | Multiplayer und Spieleransicht | 🔴 Sehr hoch |
| 7 | Gegenstände, Zauber, Monster, Homebrew | 🟠 Hoch |
| 8 | Karteneditor und Zufallsgeneratoren | 🟠 Hoch |
| 9 | Animationen, Beleuchtung, Soundeffekte | 🟠 Hoch |
| 10 | Automatisierungen und Ereignissystem | 🟠 Hoch |
| 11 | Weltsimulation, Wirtschaft und Fraktionen | 🟡 Mittel |
| 12 | KI-Assistent und Kampagnengedächtnis | 🟡 Mittel |
| 13 | 3D-Spieltisch und Miniaturen-Editor | 🟡 Mittel |
| 14 | Community, Erweiterungen und Plugins | 🟢 Ausbau |

---

# Meine wichtigste Empfehlung

Die gesamte App sollte auf einem **gemeinsamen, miteinander verknüpften Datensystem** basieren.

Stell dir beispielsweise vor, du erstellst einen Drachen.

Dieser Drache besitzt einen Statblock, eine animierte Figur, ein Porträt, einen Aufenthaltsort, eine Hintergrundgeschichte, einen Schatz, bestimmte Fähigkeiten, eine Bossmusik und eine Verbindung zu mehreren Quests.

Du ziehst ihn aus deiner Bibliothek auf den Spieltisch. Die App hat sofort alle benötigten Informationen zur Verfügung.

Wenn die Spieler ihn besiegen, kann die App automatisch oder nach deiner Bestätigung folgende Dinge erledigen:

- Todesanimation abspielen
- Kampfmusik beenden
- Beute generieren
- Erfahrungspunkte verteilen
- Quest aktualisieren
- Den Drachen als verstorben markieren
- Die Weltgeschichte ergänzen
- Den Ruf der Gruppe verändern
- Neue Ereignisse freischalten
- Das Spielerjournal aktualisieren
- Auswirkungen auf die umliegenden Ortschaften vorbereiten

**Genau diese Vernetzung würde aus einer Sammlung einzelner D&D-Werkzeuge eine echte All-in-one-Plattform für Dungeon Master machen.**
