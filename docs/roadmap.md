# Roadmap und Entscheidungen

Aufgabe laut `HANDOFF_ClaudeCode.md`: Datei real testen, Kaputtes finden, fixen, Anforderungen A bis G abhaken. Der Look bleibt unverändert.

## Entscheidungen

| Entscheidung | Warum |
|---|---|
| **Beamer = dieselbe Datei mit `#beamer`** (`window.open('', 'eulenbach-beamer')`, dann `location = …#beamer`). Vorher: leeres Fenster, mit `document.write` gefüllt. | Nach dem Neuladen einer `file://`-Seite hat sie eine neue „Herkunft“ (origin). Das alte Beamer-Fenster ist dann für sie fremd: `PW.__evPlayer` warf `SecurityError`, der Knopf „Beamer“ tat nichts, und ein neu geladener Beamer war leer (`about:blank`). Mit einer echten URL überlebt das Fenster jedes Neuladen. |
| **Nur Nachrichten, keine Fenster-Eigenschaften.** Der Beamer sendet alle 2 s `alive` mit der Kennung der DM-Seite, die er zuletzt gehört hat. Kennt der DM ihn nicht (Neuladen auf einer Seite), schickt er alles neu. | Verbindet sich nach Neuladen von selbst wieder (B5). Zustand und Bilder kommen vollständig nach. |
| Auf der Beamer-Seite läuft nichts vom DM-Code (frühes `return` am Anfang des v5-Skripts, `build.py` patcht das). | Sonst würde das Beamer-Fenster beim Schließen den DM-Zustand mit alten Werten überschreiben. |
| **Skizzen:** Raster und Rahmen nicht mehr ins Bild brennen, Farb-Variablen auflösen, Schrift EB Garamond einbetten. | Sonst: schwarzer Balken an den Türöffnungen, „Raster aus“ ohne Wirkung, doppelte Linien. |
| **Markierungen der Skizzen (G, S, O, F, P, Z, R …) gehören zur DM-Ebene.** Für die Spielerinnen übernehmen die Figuren des Spieltischs. | Sonst stehen Gegner-Markierungen fest im Bild, und gesetzte Figuren doppeln sie. **Offen für Lu:** Wenn die Spielerinnen sie sehen sollen, ist es eine Zeile in `src/m1_store.js` (Markierungs-Gruppen nicht als `dm` kennzeichnen). |
| Nebel: jeder Eingriff ist ein Schritt (auch „Alles verdecken“/„aufdecken“), Rückgängig geht über alle. Erst ab mehr als 300 Schritten fallen die Schritte vor dem vorletzten „alles“ weg. | „Alles verdecken“ löschte vorher die ganze Arbeit ohne Rückweg. Die gespeicherte Liste bleibt klein. |
| **Gegner, Verbündete und DM-Marker liegen für die Spielerinnen unter dem Nebel, Heldinnen darüber.** Die Spielleitung sieht alles über dem Nebel. | Sonst zeigte der Beamer einen Gegner im noch verdeckten Bereich (Fund des Reviews, reproduziert). |
| Figuren auch auf Karten ohne Raster (virtuelle Felder, Bildbreite ÷ 16). Das Lineal sagt dort klar, dass es nichts messen kann. | Szenen 0, 2, 3 nutzen „Die Gegend“ ohne Raster; vorher ließ sich dort nichts setzen. |
| Lineal rastet auf Feldmitten. | Frei gesetzte Endpunkte rundeten falsch (4 diagonal in 5-10-5 ergab 5 statt 6 Felder). |
| Ton: weicher Begrenzer (tanh) am Master. Effekte-Bus 0,75. Klangteppiche neu: Akkordfolge, Zupfnoten, Echo, Nachhall, im Kampf ein Herzschlag-Puls. | Effekte erreichten Pegel 1,04 (Übersteuern). Die alten Teppiche waren ein einzelner stehender Akkord. |
| Panik-Knopf stoppt nach der Ausblendung alles und stellt erst dann den Master zurück. | Vorher war die noch ausklingende Atmosphäre wieder laut zu hören. |
| Export baut die Datei aus Blob-Teilen, Import prüft Größe und rollt bei Fehlern zurück; `NOSAVE` gilt erst direkt vor dem Neuladen. | Über 100 MB geht. Ab etwa 350 MB Medien kommt eine verständliche Meldung statt eines Absturzes. Ein gescheiterter Import hat vorher das Speichern der Seite dauerhaft abgeschaltet. |
| Kontrast AA: `--ink-muted`, `--gold-ink`, `--forest` im Standard-Thema etwas dunkler, im Kerzenlicht `--ink-muted` heller und grüner Text in `--forest-bright`. | Gemessen auf dem echten Bild (`tests/contrast.cjs`). Die Farbrollen bleiben, nur die Helligkeit ändert sich. |
| **Die v5-Ansicht „Karten“ bleibt** als Druck- und Übersichtsansicht (Risiko 7 im Handoff). | Sie enthält die Spielerinnen-Ansicht und Vollbild für Papier oder Fernseher; nichts doppelt sich mehr, seit die Skizzen im Spieltisch aus denselben SVGs kommen. |

| **Spielleitung 2.1 (24.11.2026, mit Lu):** Namen der Spielerinnen und Heldinnen (Bereich Heldinnen, Schlüssel `players`), Reiter „Regeln“ im Dock, „Spontane Figur“ unter Ideen, Kampf mit Karte „Am Zug“, Initiative-Schritt mit „Für Fehlende würfeln“ und Schnell-Schaden (−1 … −12). Neues Modul `src/m8_dm.js` ersetzt `renderCombat` und `showDock` aus v5 (gleiche data-Attribute, v5-Klicklogik bleibt). | Lu wollte für den Start der AG einen einfacheren Kampf, Spickzettel, NSC-Ideen und Namen der Kinder überall sichtbar. |
| **Heldinnen-Bögen zum Drucken** (`src/m7_sheet.js`): eine A4-Seite je Heldin im D&D-Stil, schwarz-weiß, mit kurzen Erklärungen für die Kinder. | Vorschlag aus „Nächste Schritte“, von Lu gewünscht. |
| **Beamer stimmungsvoller:** treibender Nebel, Glut, flackernde Laterne, Überblenden zwischen den Bildern, Nebel des Krieges als bewegter Dunst (deckend, darunter bleibt alles verborgen), Würfel-Effekte bei 20 und 1. Bei „weniger Bewegung“ alles ruhig. | Lu wollte die Präsentation atmosphärischer. |
| **Eigene Gruppe (24.11.2026, mit Lu):** Die Kinder wählen eine der 12 Klassen (2024), ein Volk und Ausrüstungspaket A oder B. Werte, Hintergrund und Fertigkeiten stehen pro Klasse fest. Daten in `src/m9_classes.js` (nur Funktionsdeklarationen, weil `build.py` `HEROES = rosterHeroes(HEROES)` direkt im v5-Skript einsetzt). Paket B ist eine Hausregel (offiziell nur Gold). Umschalten unter Heldinnen → „Gruppe zusammenstellen“; „Übernehmen“ lädt neu und füllt die Inventare frisch. | Lu wollte freie Klassenwahl mit festen Fertigkeiten und Ausrüstung zur Auswahl. Die 5 Vorlagen bleiben als Standard. |
| **Musik neu komponiert (24.11.2026):** statt verstimmter Oszillator-Akkorde und zufälliger Zupftöne jetzt feste Tonart, Takt und Akkordfolge je Stimmung (Dorf: D-dorisch 3/4, Nacht: A-moll langsam, Staunen: C-lydisch, Spannung: D-harmonisch-moll 116 bpm mit Trommeln). Laute/Harfe als Karplus-Strong-Saite, Flöte mit Vibrato und wiederkehrenden Viertaktern, Bass, Pad. Gleiche IDs und Schnittstelle (`musicBed`). | Lu: „Musik ist etwas komisch.“ |
| **Held oder Heldin (24.11.2026):** je Figur wählbar (Heldinnen → Schalter unter dem Namen, Schlüssel `players[n].g`). Nur die Anzeige ändert sich: Klasse, Volk, Hintergrund auf Bogen, Kampf und Beamer in männlicher Form (`gform` in `m8_dm.js`). | Lu: Es spielen Jungen und Mädchen. |
| **3 bis 6 Kinder:** Vorlagen abwählbar (mind. 3), eigene Gruppe 3 bis 6. Zweiglinge und Goblins werden auf `round(Anzahl × Kinder / 5)` angepasst, Bosse (Snirk, Rankenhirte) bleiben. | Lu weiß nicht, wie viele Kinder kommen. |
| **Einführung für die Kinder:** 13 Folien als eigene Beamer-Bühne „Einführung“ (Rollenspiel, Würfel, Bogen, Klassen, Völker, Kampf, Tischregeln mit X-Karte, Abenteuer-Teaser). Steuerung oben in „Spielen“, Tipps nur für die Spielleitung, Blättern per Pfeiltaste/Presenter auch im Beamer-Fenster. | Kein eigenes Programm nötig, gleiche Stimmung wie das Spiel. |
| Nebel am Beamer heller (grau-grüner Dunst statt fast schwarz), weiter deckend. | Am echten Bildschirm wirkte das Beamer-Fenster schwarz. |
| Kontrasttest überspringt Text direkt unter der festen Kopfleiste (ihr Schatten), wie schon über der Tonleiste. | Sonst meldete er je nach Scrollstelle falsche Werte. |
| **Nach dem ersten Abend mit der Gruppe (01.12.2026, mit Lu): Beamer zeigte nur grauen Nebel.** Jede Karte startet ganz verdeckt (C3, bleibt so). Neu: unter der laufenden Szene und am Spieltisch eine Zeile „Am Beamer …“ mit kleinem Bild der Spielersicht. Liegt die gezeigte Karte (fast) ganz im Nebel (über 97 %), steht dort eine Warnung mit „Alles aufdecken“, „Nebel aus“ und „Am Spieltisch aufdecken“; „Szene starten“ und der Wechsel auf „Karte“ sagen es auch im Hinweis. Neuer Schalter „Nebel“ am Spieltisch (Feld `fogOn` im Kartenmodell, gab es schon): aus zeigt die ganze Karte, die Aufdeck-Arbeit bleibt; ein Nebel-Werkzeug schaltet ihn wieder ein. | Lu: „Ich konnte keine Karten am Beamer zeigen“, gesehen hat Lu nur grauen Dunst. Die Spielleitung sieht die Karte mit halbdurchsichtigem Nebel und merkt nicht, dass die Kinder nichts sehen. Versteckte Figuren und DM-Marker bleiben auch ohne Nebel verborgen (Test). |
| **Musik: echte Aufnahmen statt Synthesizer (01.12.2026, mit Lu).** Fünf Stücke von Kevin MacLeod (incompetech.com, CC BY 4.0), als Ogg Opus 48 kbit/s in die Datei eingebettet (`assets/music/`, `build.py`, 6,6 MB, die Datei wächst auf etwa 9,4 MB): Abend im Dorf „Village Consort“, Geheimnisvoll „The Path of the Goblin King“, Staunen „Frost Waltz“, Unheimlich „Lost Frontier“ (neu), Kampf „Clash Defiant“. Lautstärke je Stück angeglichen (gemessener Effektivwert). IDs bleiben `syn:pad-*`, gespeicherte Szenen funktionieren weiter. Szenen-Vorgaben: Wald und Finale „Unheimlich“, Snirk „Geheimnisvoll“. Die synthetischen Klangteppiche bleiben nur als Ersatz für Browser ohne Opus. Nennung in der Sound-Ansicht und in `assets/music/CREDITS.md`. | Lu: die eingebaute Musik klang künstlich, lieber echte Aufnahmen. Eigene Musik geht weiter über die Bibliothek. `afconvert` schreibt Opus nur in CAF, `tools/caf2ogg.py` packt es ohne Neukodierung in Ogg um (kein zusätzliches Programm nötig). |

## Behobene Fehler (gefunden beim Durchspielen)

1. DM neu geladen → Beamer nicht mehr erreichbar, Knopf ohne Wirkung. Beamer neu geladen → leere Seite.
2. Skizze Keller/Turm/Halle: schwarzer Balken an den Türöffnungen.
3. „Raster aus“ wirkte bei den Skizzen nicht; bei „Raster an“ lagen zwei Raster übereinander.
4. Nebelstrich sah nach dem Neuladen minimal anders aus als beim Malen.
5. „Alles verdecken“ löschte die Nebel-Arbeit ohne Rückgängig.
6. Raum-Rechteck deckte von Feldmitte zu Feldmitte nur 2×2 statt 3×3 Felder auf.
7. Lineal: falsche Felderzahl bei freien Endpunkten (5-10-5).
8. Karte „Die Gegend“ (ohne Raster): keine Figuren möglich.
9. „Szene starten“ blieb auf der letzten Karte der Szene statt der ersten; die Kartenliste zeigte eine andere Karte als das Bild; nach dem Neuladen sprang die Karte zurück.
10. Beamer: Stimmungsbild konnte nach dem Bild-Eintreffen im Standardbild hängen bleiben; Schrift in den Medaillons erst beim zweiten Zeichnen; „AM ZUG“ ragte aus der Kampfleiste; Kampfleiste lag über Pause und Handout.
11. Panik-Knopf: Atmosphäre kam nach der Ausblendung zurück.
12. Effekte und Szenenton übersteuerten.
13. Ein Klick auf die Ablagefläche öffnete den Datei-Dialog zweimal; eine daneben fallen gelassene Datei hätte die Seite verlassen.
14. Atmosphäre-Plätze rutschten zusammen (Spur 2 wurde Spur 1).
15. Export: sehr große Projekte stürzten ab; Import: bei Fehler blieb das Speichern abgeschaltet.
16. Spieltisch auf Handy und iPad hochkant 932 px breit (Werkzeugleiste lief über), ebenso „Wissen“ und „Vorbereiten“ auf dem Handy.
17. Kontrast unter AA an mehreren Stellen (Standard und Kerzenlicht), aktiver Reiter im Kerzenlicht kaum lesbar.
18. Beamer: Gegnerfiguren in noch verdecktem Nebel waren sichtbar (Fund des Reviews).
19. Würfelergebnis: nach DM-Neuladen wurde der erste Wurf nicht gezeigt (gleiche Nummer), ein neu geladener Beamer zeigte den alten Wurf nochmal.
20. Eine Datei aus der Bibliothek löschen startete die Atmosphäre der Szene.
21. Import: ein Speicherfehler beim Abschließen der Speicherung wurde nicht bemerkt (erst die abgeschlossene Transaktion zählt).
22. Erster Abend: „Szene starten“ zeigte am Beamer eine ganz verdeckte Karte (nur grauer Dunst), ohne jeden Hinweis für die Spielleitung.

## Von Hand zu prüfen (geht in der Cloud nicht)

- Chrome **und** Edge mit `file://`-Doppelklick, echter zweiter Monitor oder Beamer: Fenster hinüberziehen, F für Vollbild, Cursor verschwindet nach 2,5 s.
- Echte Lautsprecher: passen die fünf Musikstücke zu den Szenen, und ist die Musik unter der Stimme leise genug? Gemessen sind nur Pegel (kein Übersteuern); die Effekte sind weiter synthetisch.
- Pop-up-Blocker im echten Browser: erscheint der Hinweis, und klappt der zweite Klick nach dem Erlauben?
- Spieltisch mit dem Finger und dem Stift auf dem iPad (die Ereignisse sind getestet, das Gefühl nicht).
- Ein kompletter Abend nach der Abnahme im Handoff: Szene 1 (Herbstfest) von „Szene starten“ bis Pause-Bild.

## Anforderungen und Tests

Die Tests liegen in `tests/cases/` und laufen mit `npm test`. Sie prüfen die Datei in Chromium (Playwright), in der Cloud mit Pegelmesser am Audio-Ausgang.

| Anforderung | Test |
|---|---|
| A1, A2 Start, Reiter | `00-start`, `70-scene-keys` |
| A3 v5-Funktionen (Kampf, Welle 2, Würfel) | `70-scene-keys`, `30-vtt` |
| A4 Responsive, AA, Fokusring, reduced motion, Touch/Stift | `80-a11y` |
| A5 Tasten, A6 Kopfleiste | `70-scene-keys` |
| B1 bis B8 Beamer | `10-beamer`, `20-maps`, `30-vtt`, `70-scene-keys` |
| B9 Spielleitung sieht, was der Beamer zeigt; ganz verdeckte Karte wird benannt und mit einem Tipp aufgedeckt; Schalter „Nebel“ | `12-beamer-fog` |
| C1 bis C11 Spieltisch | `20-maps`, `30-vtt`, `31-vtt-scenes` |
| D1 bis D5 Karten und Bilder | `60-prep` |
| E1 bis E4 Szene starten | `70-scene-keys` |
| F1 bis F9 Sound | `40-sound`, `45-music` (Aufnahmen), `70-scene-keys` |
| G1, G2 Export/Import | `50-export` |

## Nächste Schritte (nicht Teil dieses Auftrags)

- **Unterlagen für die Spielerinnen** (Vorschlag, wartet auf Zustimmung): zwei Seiten „So funktioniert D&D“ in einfachem Deutsch und fünf einseitige Heldinnen-Bögen aus den vorhandenen Werten (`HEROES`), als neuer Reiter „Drucken“ (A4, schwarz-weiß tauglich). Eigene Texte, weil die offiziellen 2024er-Bögen englisch und nicht ausfüllbar sind und die kostenlosen 2024-Regeln nur auf Englisch vorliegen.
- Beschriftungen der Skizzen mit Spoiler-Charakter (z. B. „Falltür“ in Halle und Keller) prüfen: sie stehen im Bild und werden sichtbar, sobald der Nebel dort offen ist.
