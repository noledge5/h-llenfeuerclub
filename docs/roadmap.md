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
| **Plan „alles umsetzen“ (01.12.2026, mit Lu), Teil 1: Atmosphäre und Effekte als Aufnahmen.** 14 CC0-Aufnahmen von freesound.org (HQ-Vorschauen), geschnitten und im Pegel angeglichen mit `tools/prep_sound.py`, die fünf Atmosphären als nahtlose Schleifen (Überblendung am Schnitt, abgespielt als schleifender AudioBuffer, 4 ms Blende am Loop-Punkt), Ogg Opus, 1,35 MB (`assets/sound/`, Nennung in `CREDITS.md`). IDs bleiben `syn:*`; ohne Opus klingt der alte Synthesizer. | Gleiches Problem wie die Musik: künstlich. CC0 heißt: keine Nennung nötig, keine Lizenzfragen beim Weitergeben der Datei. Fehler im eigenen Umpacker gefunden und behoben (Granule ab 0 zählen, sonst fehlten am Ende 312 Samples). |
| **Teil 2: Beamer auf den Projektor.** Beim Öffnen mit nur einem Bildschirm (`screen.isExtended`) sagt der Hinweis „Erweitern statt Spiegeln“ (Mac/Windows). „Beamer auf den Projektor legen“ (Probelauf) fragt einmal nach „Fenster verwalten“ (Window Management API); danach öffnet sich das Beamer-Fenster auf dem zweiten Bildschirm, ein offenes schiebt sich selbst hin (Nachricht `place`). Vollbild bleibt F, das erlaubt der Browser nur mit einem Klick im Fenster. | Ein gespiegelter Beamer zeigt den Kindern die Notizen der Spielleitung. |
| **Teil 3: Probelauf** oben in „Spielen“: Ton (mit Testglocke), Beamer verbunden, zwei Bildschirme, Fenster auf dem Beamer, Vollbild (meldet der Beamer im Herzschlag), Karte ganz im Nebel, Musik, Kindernamen, letzte Sicherung (`ST.lastExport`). Jede Zeile mit Knopf zum Beheben. | Ein Klick vor dem Spiel statt Überraschungen vor der Klasse. |
| **Teil 4: Musik je Stimmung** (Sound): ein eigenes Stück ersetzt eine Stimmung in allen Szenen (`ST.moodMusic`). Ganzer Ordner per Knopf oder Ziehen; Dateinamen mit „kampf“, „dorf“, „nacht“, „magie“, „unheimlich“ … werden selbst zugeordnet. | Vorher musste jede Szene einzeln umgestellt werden. |
| **Teil 5: Karten schneller an den Beamer.** Knöpfe „Am Beamer zeigen“ im Reiter Karten, Karten-Chips in der Szenenleiste bei Szenen mit zwei Karten, die Karten-Auswahl am Spieltisch zeigt alle Karten („Diese Szene“, „Alle Karten“). | Hochgeladene Karten tauchten am Spieltisch erst nach dem Zuordnen zu einer Szene auf. |
| **Teil 6: Große Bilder werden beim Laden verkleinert:** Karten auf 4096 px, Stimmungsbilder auf 3840 px an der langen Seite (WebP 0,9). Der Hinweis nennt die alte und neue Größe. | Ein Battlemap-Export mit 8000 px legt zwei Fenster mit mehreren Leinwänden in voller Größe auf Schul-Laptops lahm; der Beamer zeigt höchstens 1920 × 1080. |
| **Teil 7: Notizen** (neuer Reiter im Dock): je Sitzung „Was ist passiert?“, Beute, offene Spuren, Feedback, nächstes Mal (`notes`), dazu ein Logbuch, das sich selbst schreibt (`log`: Szene gestartet, Kampf beginnt/vorbei mit Runden, Laterne, Heldin auf 0 TP, natürliche 20/1). „Rückblick am Beamer“ zeigt die Zusammenfassung als „Was bisher geschah“ (sucht rückwärts die letzte Sitzung mit Text). | Der Anfang von Sitzung 2 verlangt eine Zusammenfassung; das Logbuch hilft beim Schreiben. |
| **Teil 8: Spoiler-Beschriftungen** der Skizzen gehören zur DM-Ebene (`SPOILER_LABELS` in `m1_store.js`): Halle „Falltür“; Keller/Turm „Falltür“, „Truhe“, „Rinne (C)“, „Ost (B)“, „Zwillingslaterne“; Gegend „Goblinhöhle (überflutet)“, „Wurzeldamm“, „Bach (fast trocken)“. Schalter unter Vorbereiten zeigt sie den Kindern doch. | Die Gegend verriet sonst die Lösung (überflutete Höhle durch den Wurzeldamm). Die v5-Texte bleiben unverändert, nur wer sie sieht. |
| **Teil 9: Feedback-Runde** als zweiter Foliensatz der Bühne „Einführung“ (5 Folien: Wie war's, Daumen-Abstimmung, Lieblingsmoment, Was anders, Danke), Steuerung in der Szene „Ausklang“ und in den Notizen; was die Kinder sagen, landet in den Notizen. | Rückmeldung der Kinder nach jedem Abend, ohne eigenes Programm. |
| **Zweiter Abend (02.12.2026): eine Regel, welche Figur zu welchem Kämpfer gehört** (`tokFighters`/`tokDead` in `m5_vtt.js`), für Spieltisch, kleines Beamer-Bild und Beamer. Eine Figur ist nur besiegt, wenn alle ihre Kämpfer auf 0 sind. Nummern werden nie doppelt vergeben: neue Gegner zählen ab der höchsten Nummer weiter (`addMon` in `m8_dm.js`), eine Figur aus der Palette bekommt die Nummer des Kämpfers ohne Figur (`foeNum`). | Am Abend war ein lebender Zweigling am Beamer durchgestrichen, am Spieltisch nicht. Ursache: v5 nummerierte nach der Länge der Liste; nach dem Entfernen eines Besiegten kam „Zweigling 3“ zweimal vor, und DM-Karte und Beamer lösten die Dublette verschieden auf. |
| **Welle 2 sichtbar:** im Kampf-Reiter steht von Anfang an „Welle 2 kommt zu Beginn von Runde 3 (in N Runden)“ mit „Jetzt holen“; ist sie fällig, kommt zusätzlich eine Meldung (auch am Spieltisch). Nach „Hinzufügen“ stehen die neuen Zweiglinge sofort auf der Karte, an der Ostgasse (`SPAWN` in `m5_vtt.js`, wie die Marken der Skizze), wenn der Kampf mit Figuren gespielt wird. Auch „Kampf-Gegner setzen“ stellt die Gegner an die Marken der Skizze (Dorfplatz, Keller, Halle). | Unklar war, wann die zweite Welle kommt; der Hinweis stand nur im Kampf-Reiter und erst in Runde 3, Figuren musste man von Hand setzen. |
| **Initiative-Leiste am Beamer passt immer:** ab 9 Beteiligten fallen besiegte Gegner aus der Leiste (die Figur auf der Karte bleibt durchgestrichen), und die Medaillons werden kleiner, bis die Reihe in 1920 px passt. | Mit 11 im Kampf ragte die Leiste rechts aus dem Bild. |
| **„Weiter →“ startet beim Spielen die nächste Szene** (Ton, Karte, Beamer), wenn die angezeigte Szene die laufende ist. Wer nur blättert (Leiste, „Zurück“, Szene, die nicht läuft), startet nichts; die Szenenleiste sagt dann „Ton und Beamer gehören noch zur Szene …“. Mit „Szene starten“ klappen Probelauf und Einführung zu. | „Musik kam gar nicht in den Szenen“: mit „Weiter“ blätterte man nur, die Musik blieb die der ersten Szene. |
| **Musik lauter und gleich laut:** die fünf Stücke sind auf denselben Pegel gebracht (RMS des ganzen Stücks × trim ≈ 0,085, Nacht 3 dB leiser wegen der Trommeln), etwa so laut wie die Effekte. Neu: Regler „Lautstärke Musik“ (0 bis 150 %, alle Szenen) unter Sound. | Gemessen lag die Musik 10 bis 20 dB unter den Effekten (−30 bis −38 dBFS), im Klassenzimmer war sie nicht zu hören. |
| **Musik, die nicht startet, wird ersetzt:** nach 5 s ein zweiter Versuch, nach 7,5 s spielt statt eines eigenen Stücks das eingebaute, statt des eingebauten der Synthesizer, mit Meldung. Fällt das Audiogerät aus (Lautsprecher gewechselt, Beamer übernimmt den Ton), startet der Ton auf einem neuen AudioContext neu. Der Probelauf hört nach, ob Musik ankommt („stumm“ mit „Neu starten“). | Vorher blieb so ein Fehler still. Bei den Tests fiel einmal das Audiogerät des Macs aus; danach war alles stumm, ohne Hinweis. |
| **„Senden: von Hand“** steht als Warnung in der Zeile „Am Beamer“, mit „Wieder automatisch“. | In dieser Stellung kommt am Beamer nichts mehr an, bis man sendet; das sah aus wie ein Synchronisationsfehler. |
| **Tests mit `--disable-audio-output`** (Chrome spielt in ein Ersatz-Ausgabegerät). | Die Pegeltests hängen dann nicht an der Tonhardware des Rechners. |
| **Umzug auf Atlas VTT (14.12.2026, auf Lus Wunsch „direkt alles in Atlas“):** das Abenteuer liegt als Atlas-Sammlung in `atlas/` (`Die Laterne von Eulenbach v1.atlas-collection.zip`: 10 Szenen, 5 Karten, 24 Tokens, Statblocks der vier Gegnerarten und der fünf Vorlage-Heldinnen, 6 Begegnungen, Szenentexte und Wissen als Notizen) plus `Eulenbach Klang.zip` (Musik und Ambiente). Gebaut mit `npm run atlas`: `extract.cjs` holt die Inhalte aus dem gebauten DM-Helfer, Atlas' eigener Code (in einer Kopie von Atlas VTT, `eulenbach.atlas.test.ts`) schreibt die Sammlung und importiert sie zur Probe in einen leeren Tresor. Gegner stehen versteckt auf den SPAWN-Feldern, DM-Beschriftungen sind versteckte Texte, Keller und Turmstube beginnen im Nebel. Würfel in den Statblocks als „d“, Maße in Metern, Zustände deutsch. Der DM-Helfer bleibt für Gruppenbau, Bögen, Folien, Probelauf, Notizen, Laternenzähler, Welle-2-Timer und Soundeffekte. | Atlas gefiel Lu beim ersten Blick (Obsidian-Plugin, offline, kostenlos, Spielerfenster am Beamer). Eine Sammlung aus Atlas' eigenem Code statt von Hand geschriebener JSON übersteht Atlas-Updates und wird beim Import geprüft. Spielergruppen und Stimmungen reisen in Atlas-Sammlungen nicht mit (Stimmungen hängen an Atlas' Klangbibliothek), daher stehen sie als Schritte in `atlas/README.md`. |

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
23. Zweiter Abend: lebende Zweiglinge waren am Beamer durchgestrichen, Spieltisch und Beamer zeigten Verschiedenes (doppelte Nummern nach dem Entfernen eines Besiegten).
24. Zweiter Abend: Welle 2 kam ohne Vorwarnung, nur im Kampf-Reiter, ohne Figuren auf der Karte.
25. Zweiter Abend: Initiative-Leiste ragte mit 11 Beteiligten aus dem Beamer-Bild.
26. Zweiter Abend: „Weiter →“ wechselte die Musik nicht; die Musik war ohnehin 10 bis 20 dB zu leise; ein Stück, das nicht startete, blieb still.

## Von Hand zu prüfen (geht in der Cloud nicht)

- Chrome **und** Edge mit `file://`-Doppelklick, echter zweiter Monitor oder Beamer: Fenster hinüberziehen, F für Vollbild, Cursor verschwindet nach 2,5 s.
- Echte Lautsprecher im Klassenzimmer (nach dem zweiten Abend): ist die Musik jetzt gut hörbar, ohne die Stimme zu übertönen? Sonst unter Sound → „Lautstärke Musik“ nachregeln.
- Echte Lautsprecher: passen die fünf Musikstücke, die fünf Atmosphären und die neun Effekte zu den Szenen, und ist alles unter der Stimme leise genug? Gemessen sind nur Pegel (kein Übersteuern) und dass die Schleifen ohne Lücke laufen.
- Mit echtem zweitem Bildschirm in Chrome und Edge per Doppelklick (`file://`): Fragt „Beamer auf den Projektor legen“ nach „Fenster verwalten“, und landet das Fenster dann auf dem Beamer? Meldet der Probelauf Vollbild und Bildschirm richtig?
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
| F1 bis F9 Sound | `40-sound`, `45-music` (Aufnahmen), `46-sound-rec` (Atmosphäre und Effekte als Aufnahmen), `70-scene-keys` |
| F10 Eigene Musik je Stimmung, ganzer Ordner, Zuordnung nach Dateiname | `46-sound-rec` |
| B10 Beamer auf den Projektor, Hinweis bei gespiegeltem Bildschirm; B11 Spoiler-Beschriftungen nur für die Spielleitung; C12 Karten aus Reiter Karten und Szenenleiste; D6 große Bilder verkleinern | `90-spieltag` |
| H1 Probelauf, H2 Notizen, Logbuch, Rückblick, H3 Feedback-Runde | `90-spieltag` |
| G1, G2 Export/Import | `50-export` |
| Zweiter Abend: B12 Initiative-Leiste passt, C13 Figuren und Kämpfer stimmen überein (keine doppelten Nummern), C14 Welle 2 angekündigt und auf der Karte, E5 „Weiter“ startet die nächste Szene, F11 Musikpegel, F12 Musik, die nicht startet, F13 Audiogerät fällt aus | `92-abend2` |

## Nächste Schritte (nicht Teil dieses Auftrags)

- **Unterlagen für die Spielerinnen** (Vorschlag, wartet auf Zustimmung): zwei Seiten „So funktioniert D&D“ in einfachem Deutsch und fünf einseitige Heldinnen-Bögen aus den vorhandenen Werten (`HEROES`), als neuer Reiter „Drucken“ (A4, schwarz-weiß tauglich). Eigene Texte, weil die offiziellen 2024er-Bögen englisch und nicht ausfüllbar sind und die kostenlosen 2024-Regeln nur auf Englisch vorliegen.
- Erledigt (01.12.2026): Spoiler-Beschriftungen der Skizzen, siehe Entscheidungen.
