# Fahrplan: was zuerst gebaut wird

Grundlage ist die [Anleitung](ANLEITUNG.md) mit ihren 35 Abschnitten. Dieses Dokument ordnet sie, prüft die dort empfohlene Reihenfolge (Abschnitt 35) und hält Entscheidungen mit Begründung fest.

## Ergebnis der Prüfung

Die empfohlene Reihenfolge ist im Kern richtig: erst Daten, dann Inhalte, dann Tisch, dann Glanz. Fünf Dinge habe ich verschoben.

| Änderung | Warum |
|---|---|
| **Ereignisse und Automatik-Anschluss** von Phase 10 ins Fundament | Die Kettenreaktion „Drache besiegt“ braucht Ereignisse aus Kampf, Quests, Beute und Musik. Später müsste jedes Modul noch einmal angefasst werden. Der Regel-Editor selbst bleibt in Phase 10. |
| **Geheimhaltung** von Phase 6 ins Fundament | „Verborgen“ und „öffentlich“ gehört an jeden Eintrag. Nachträglich eingebaut entstehen Lecks: ein vergessenes Feld genügt. |
| **Globale Suche, Sichern und Übertragen** ins Fundament | Beides greift auf alle Daten zu. Ohne Sicherung sollte niemand eine echte Kampagne eintragen. |
| **Monster, Zauber, Gegenstände** von Phase 7 vor den Kampf | Kampf, Begegnungen und Spieltisch sind ohne Inhalt leere Hüllen. |
| **2D-Figuren** von Phase 13 nach Phase 7 | Der Spieltisch braucht Token vom ersten Tag an. Nur die 3D-Miniaturen bleiben spät. |

## Rangfolge

**A. Fundament.** Ein Datensystem, in dem jedes Ding mit jedem verknüpft werden kann. Ereignisse, Sichtbarkeit, Suche, Sicherung, Modul-Register, Startseite.

**B. Ein Spielabend von Anfang bis Ende.** Abenteuer planen, Personen und Orte, Charakterbögen, Würfel, Karte mit Nebel, Kampf, Schirm. Erst wenn das trägt, lohnt sich der Rest.

**C. Inhalt und Mitspielen.** Bestiarium, Zauber, Gegenstände, Regelwerk, Spieleransicht, Karteneditor, Generatoren.

**D. Stimmung und Automatik.** Klang, Effekte, Licht, Wetter, Wenn-dann-Regeln.

**E. Lebendige Welt.** Handel, Handwerk, Festungen, Reiche, Fraktionskriege.

**F. Ausbau.** KI-Assistent, 3D-Tisch, Gemeinschaft.

## Phasen und Module

| Phase | Inhalt | Module | Abschnitte |
|---|---|---|---|
| 1 | Grundgerüst, Kampagnen, Sichern | `kampagnen`, `einstellungen`, Startseite | 1, 32, 34 |
| 2 | Abenteuer, Welt, Personen, Quests | `abenteuer`, `welt`, `personen`, `fraktionen`, `zeitleiste`, `quests`, `handouts` | 2, 3, 11, 18, 23 |
| 3 | Bögen, Regeln, Würfel | `charaktere`, `regelwerk`, `wuerfel` | 8, 12, 14, 15 |
| 4 | 2D-Spieltisch | `spieltisch` | 5 |
| 5 | Kampf, Schirm, Tracker, Sitzungen | `kampf`, `begegnungen`, `schirm`, `tracker`, `sitzungen`, `statistik`, `kalender` | 9, 13, 19, 20, 30 |
| 6 | Spieleransicht und Mehrspieler | `spieler`, `server/` | 27 |
| 7 | Monster, Zauber, Gegenstände, 2D-Figuren, Medien | `bestiarium`, `zauber`, `gegenstaende`, `figuren`, `medien` | 6, 10, 15, 16, 31 |
| 8 | Karteneditor, Zufall, Rätsel | `karteneditor`, `generatoren`, `raetsel` | 4, 24, 25 |
| 9 | Klang und Effekte | `klang`, `effekte` | 7, 22 |
| 10 | Automatik, Kettenreaktionen | `automatik` | 29 |
| 11 | Weltsimulation, Wirtschaft | `reisen`, `handel`, `festungen`, `schiffe`, `zwischenzeit` | 17, 21, 28 |
| 12 | Kampagnengedächtnis, KI-Assistent | `gedaechtnis`, `assistent` | 26, 33 |
| 13 | 3D-Tisch und Miniaturen | `tisch3d` | 4, 5, 6, 33 |
| 14 | Gemeinschaft und Erweiterungen | `gemeinschaft` | 32, 33 |

Die Phasen 1 bis 11 laufen parallel, weil alle Module denselben Vertrag nutzen ([ARCHITEKTUR.md](ARCHITEKTUR.md)). Die Startseite zeigt den echten Stand: Was fehlt, trägt ein Wachssiegel mit seiner Phase.

## Stand am 28.12.2026

39 Module sind gebaut: alle aus den Phasen 1 bis 11, das Gedächtnis (12) und der 3D-Tisch (13). Versiegelt bleiben `assistent` und `gemeinschaft`.

Bekannte Lücken in den fertigen Modulen:

1. Musik und Klang wurden gemessen, aber noch nicht von Menschen angehört. Handys und Beamer sind nur simuliert geprüft. Das kann nur ihr am Tisch.
2. Der 3D-Tisch wurde nur ohne Grafikkarte geprüft, und noch keine STL-Datei ist durch einen Drucker gelaufen. Hochgeladene Kartenbilder stehen in 3D als Platte mit den Mauern, die du einzeichnest, denn Möbel auf einem Foto erkennt die App nicht.

## Was von dir nötig ist, bevor es gebaut werden kann

- **KI-Assistent (12):** ein Zugang zu einem Sprachmodell und eine Entscheidung über Kosten und Datenschutz, gerade in der Schulgruppe. Vorschlag und Kosten stehen in [KI-ASSISTENT.md](KI-ASSISTENT.md).
- **Mitschneiden von Gesprächen (26):** nur mit Zustimmung aller Beteiligten, bei Minderjährigen auch der Eltern. Deshalb bewusst ganz hinten.
- **Online spielen über das Internet (27):** ein Ort, an dem der kleine Server läuft. Im selben WLAN geht es ohne.
- **Offizielle Bücher (12):** Die App liefert nur freie Regeln aus dem SRD mit. Eigene Inhalte trägst du selbst ein.

## Entscheidungen

| Datum | Entscheidung | Grund |
|---|---|---|
| 27.12.2026 | Eulenbach liegt unverändert in `eulenbach/` und wird nicht angefasst. | Das Abenteuer wird noch zu Ende gespielt. Danach wird es als Kampagne in die neue App übernommen. |
| 27.12.2026 | Alles läuft im Browser, Daten liegen lokal (IndexedDB). Kein Konto, kein Server nötig. | Funktioniert offline, in der Schule und ohne Datenschutzfragen. |
| 27.12.2026 | Dauerhafte Folgen schlägt die Automatik vor, die Spielleitung bestätigt. Jede Automatik lässt sich einzeln abschalten. | Vorgabe der Anleitung (Abschnitte 9 und 26). |
| 27.12.2026 | Regelinhalte nur aus SRD 5.1 und 5.2 (CC BY 4.0) oder selbst geschrieben. | Lizenz. |
| 27.12.2026 | Szenenmusik startet nur das Modul `klang` über das Ereignis `scene.started`. | Sonst umgeht der direkte Aufruf den Schalter „Szenen“. |
| 27.12.2026 | Bei widersprüchlichen Gewichten gilt die Zahl aus dem deutschen Regeltext. | SRD 5.1 und 5.2 weichen voneinander ab, gelesen wird der Text. |
| 27.12.2026 | Eine Spielfigur mit `figureId` trägt kein eigenes Bild, der Spieltisch holt das runde Bild der Figur. | Änderungen an der Figur erscheinen sofort überall. |
| 27.12.2026 | Rätsel stehen als eigener Modus auf der Bühne. Beamer und Handys zeigen dasselbe Gerät, alle bedienen es gemeinsam. | Eine Gruppe rät zusammen, und niemand muss ein Tablet herumreichen. |
| 27.12.2026 | Ein Handy bekommt nur die öffentliche Ansicht eines Rätsels und schickt einzelne Züge. Ob ein Zug gilt, entscheidet das Gerät der Spielleitung. | Aus der Startzahl folgt die Lösung, beim Flammenfeld ist sogar der Spielstand die Lösung. |
| 27.12.2026 | Regionale Preise stehen am Ort, nicht am Laden. Der nächste Ort mit eigenen Preisen gilt. | Ein verschneiter Pass trifft alle Läden im Tal, und man ändert ihn an einer Stelle. |
| 27.12.2026 | Einkäufe vom Handy sind Wünsche. Verkauft wird mit dem Ja der Spielleitung, außer der Laden erlaubt den Schnellkauf. | Der Handel bleibt ein Gespräch, und niemand leert nebenbei die Regale. |
| 27.12.2026 | Obergrenzen der Mitbietenden bleiben auf dem Gerät der Spielleitung. | Sonst weiß die Gruppe, wann sie aufhören muss. |
| 27.12.2026 | Magisches Handwerk, Festungen und Massenschlachten folgen Hausregeln der App. | Das SRD regelt sie nicht oder nur knapp, offizielle Bücher sind geschützt. |
| 27.12.2026 | Festungen rechnen monatlich ab, und zwar erst auf Knopfdruck. Bauzeit läuft mit der Spielzeit, abschaltbar. | Geld, Stimmung und Treue sind dauerhafte Folgen. Bauzeit ist nur Kalender. |
| 27.12.2026 | Die Festung ist ein Bild aus denselben Daten wie die Liste. Jede Ausbaustufe hat eine eigene Zeichnung. | Die Gruppe soll sehen, wofür sie ihr Gold ausgibt. |
| 28.12.2026 | Favoriten und freigegebenes Monsterwissen an Bibliothekseinträgen gehören zur Kampagne, nicht zum Eintrag (`src/core/library.ts`). | Zwei Gruppen kennen nicht dieselben Monster. |
| 28.12.2026 | Wunden und Zustände einer Figur entstehen beim Zeichnen und werden nicht als neues Bild gespeichert. | Heilung macht sie sofort rückgängig, und nichts bläht den Speicher auf. |
| 28.12.2026 | Eigene Schadensarten und Kräfte stehen an der Kampagne und erscheinen in der Automatik wie die mitgelieferten. | Hausregeln sollen nicht in jeder Automatik neu eingetippt werden. |
| 28.12.2026 | Schiffe, Luftschiffe und Wagen sind ein Modul mit denselben Regeln. Rumpf, Rüstung und Preise kommen aus dem SRD, Manöver und Fahrtereignisse sind Hausregeln. | Wer ein Gefecht zu Wasser kann, kann es auch in der Luft und auf der Straße. |
| 28.12.2026 | Von einem Schiff sehen Spielende Rumpf und Segel nur in Vierteln, vom Gegner nicht einmal den Namen. | So viel sieht man auch vom Ufer aus. |
| 28.12.2026 | Tage vergehen sofort, ihre Ergebnisse warten auf das Ja der Spielleitung. Erst dann ändern sich Gold, Gesundheit, Kontakte und Steckbriefe. | Dauerhafte Folgen bestätigt die Spielleitung, und bei Zwischenfällen entscheidet die Gruppe. |
| 28.12.2026 | Beim Nachforschen zählt die App nur, wie viele Hinweise es gibt. Den Inhalt schreibt die Spielleitung. | Niemand sonst weiß, was in dieser Welt wahr ist. |
| 28.12.2026 | Auf dem Spieltisch steht eine Figur für ein ganzes Regiment, ihre Trefferpunkte sind die Köpfe. Die Stellung gibt Vorteile, abschaltbar. | Hunderte Einzelfiguren kann niemand führen, eine Zange aber schon. |
| 28.12.2026 | Der 3D-Tisch ist eine zweite Ansicht des Spieltischs und kein eigener Tisch. Die flachen Ebenen liegen als Bilder auf dem Boden. | Jedes Werkzeug, der Nebel und die Geheimhaltung gelten in beiden Ansichten, ohne dass etwas doppelt gebaut wird. |
| 28.12.2026 | Miniaturen entstehen aus den gezeichneten Figuren: Jede Schicht der Zeichnung wird gewölbt wie bei einer Zinnfigur. | Jede Figur aus dem Editor steht sofort im Raum, ohne fremde Modelle, Lizenzen oder Downloads. |
| 28.12.2026 | Gemauertes und Möbel stehen als Körper auf der Karte, der Boden darunter wird ohne sie gemalt. | Sonst läge jeder Tisch zweimal da, einmal flach und einmal im Raum. |
| 28.12.2026 | Handys zeigen immer die flache Karte. | Akku und Übersicht. Außerdem bleibt die Kulisse damit auf dem Gerät der Spielleitung. |
| 28.12.2026 | Auf langsamen Rechnern flackern Fackeln seltener, statt den Tisch zu bremsen. | Schulrechner haben oft keine Grafikkarte. |
| 28.12.2026 | Eigene Modelle (STL, GLB) hängen an der Figur und nicht an der Karte. | Einmal zugeordnet, stehen sie auf jeder Karte. |
| 28.12.2026 | Das Gedächtnis arbeitet nur mit Regeln, ohne Sprachmodell. | Jeder Fund ist nachvollziehbar, nichts verlässt das Gerät, und es kostet nichts. |
| 28.12.2026 | Weggelegte Funde bleiben weg, solange ihr Anlass derselbe ist. Ein neuer Anlass meldet sich neu. | Sonst nervt das Gedächtnis oder verschweigt Neues. |
| 28.12.2026 | Teilen sich zwei Personen einen Vornamen, zählt nur der volle Name. | Lieber einen Auftritt übersehen als einen falschen behaupten. |
| 28.12.2026 | Unbeantwortete Nachrichten prüft das Gedächtnis nicht. | Die App speichert keine Nachrichten zwischen Spielenden und Personen. |
| 28.12.2026 | Jedes Deck ist eine eigene Karte. Treppen und ein Deckwechsler am Spieltisch verbinden sie. | Nebel, Licht und Figuren bleiben je Deck getrennt, und der Tisch brauchte keine neuen Regeln. |
| 28.12.2026 | Eine Reling hält Füße auf, aber keine Blicke. | Sonst sähe man vom eigenen Schiff aus das Meer nicht. |
| 28.12.2026 | Neu gezeichnet wird ein Schiff nur auf Knopfdruck. Figuren bleiben stehen, eigene Änderungen am Bild gehen verloren. | Ein Schiff, das sich mitten im Spiel von selbst umbaut, verwirrt alle. |
| 28.12.2026 | Beim Entern steht eine Figur für mehrere Leute, ein Trefferpunkt ist eine Person. Verluste übernimmt das Gefecht erst nach Bestätigung. | 80 einzelne Figuren kann niemand führen, und dauerhafte Folgen bestätigt die Spielleitung. |
| 28.12.2026 | Eigene Klassen, Völker, Hintergründe und Talente sind gewöhnliche Einträge. Eine Änderung zählt sofort auf jedem Bogen, Verbrauchtes bleibt verbraucht. | Hausregeln reifen im Spiel, und niemand soll dafür Bögen neu bauen. |
| 28.12.2026 | Eine eigene Klasse kann rechnen wie eine aus dem SRD (etwa Hinterhältiger Angriff), bleibt aber eine eigene. | Die schwierigen Rechnungen sind schon geprüft und müssen nicht als Formel eingetippt werden. |
| 28.12.2026 | Eigene Regeln im Papierkorb werden nicht mehr angeboten, bestehende Figuren behalten sie. | Aufräumen darf keine Spielfigur beschädigen. |
| 28.12.2026 | Die Fernbedienung wird mit einem QR-Code gekoppelt, der einmal gilt. Es gibt immer nur eine, und der Code steht nie auf dem Beamer. | Sie zeigt alles Geheime. Wer nur den Code der Runde kennt, bekommt weiterhin nur die Ansicht der Spielenden. |
| 28.12.2026 | Der Bildschirm auf dem Tisch wird mit einer Bankkarte ausgemessen statt mit technischen Daten. | Eine Karte ist überall gleich breit und immer zur Hand, die Auflösung eines Fernsehers kennt niemand. |
| 28.12.2026 | Ein Raster im Kartenbild wird beim Hochladen gesucht und der Rand abgeschnitten. Unsicheres zählt als „kein Raster“. | Ein falsches Raster kostet mehr Zeit als eines von Hand. |
| 28.12.2026 | Karten aus Dungeondraft kommen mit Wänden, Türen und Lichtern als gewöhnliche Karte an. | Danach gelten Nebel, Sicht und Geheimhaltung wie überall. |
| 28.12.2026 | Hinter dem Titel läuft ein Film (Burg oder Taverne), die gemalte Zitadelle bleibt wählbar. | Der Film beeindruckt, aber nur die gemalte folgt Uhrzeit, Mond und Wetter der Kampagne. |
| 28.12.2026 | Die Filme liegen als stumme Schleifen in der App, je etwa 1 MB, und stehen bei wenig Bewegung oder Leistung still. | Der Startbildschirm soll ohne Internet und auf Schulrechnern gehen. |
| 28.12.2026 | Szenenkarten hängen an der Kampagne und nicht an einer Szene. | Man braucht sie auch zwischen den Szenen, und eine Szene kann ihr Bild und ihre Musik mitgeben. |
| 28.12.2026 | Tiergestalt und Verwandlung rechnen nach der Ausgabe des Bogens (5.1 oder 5.2). | Die beiden Ausgaben zählen TP ganz verschieden, und Gruppen spielen beides. |
| 28.12.2026 | Die Wahl zeigt nur erlaubte Gestalten. Mit einem Schalter gehen alle, der Grund steht dabei. | Regeln helfen, aber die Spielleitung entscheidet. |
| 28.12.2026 | Reißt die Konzentration ab, fragt die App, ob die Verwandlung endet. Bei 0 TP wechselt sie von selbst zurück, abschaltbar. | Das eine ist oft eine Ermessensfrage, das andere sagt die Regel. |
| 28.12.2026 | Begleiter sind Personen der Kampagne, beschworene Wesen nur Figuren auf Zeit. | Ein Hund hat eine Geschichte, der vierte beschworene Wolf nicht. |
| 28.12.2026 | Auf dem Handy wählen Spielende nur aus Gestalten, die am Bogen als bekannt markiert sind. | So bleibt das Bestiarium geheim. |
| 28.12.2026 | Jeder Kampf wird aufgezeichnet, abschaltbar in „Vorschläge einstellen“. | Ob ein Kampf erzählenswert war, weiß man erst hinterher. |
| 28.12.2026 | Die Aufzeichnung merkt sich nur, was sich ändert, und liegt neben dem Kampf in der Datenbank. | Sie bleibt klein und geht bei Sicherung, Kopie und endgültigem Löschen von selbst mit. |
| 28.12.2026 | Rückgängig nimmt den Schritt auch aus der Aufzeichnung. | Gezeigt wird, was gegolten hat, nicht der Vertipper. |
| 28.12.2026 | Auf dem Beamer läuft das Replay ohne Namen des Kampfes, ohne Verstecktes und ohne geheime Würfe. | Ein Rückblick darf nichts verraten, was am Abend geheim war. |
| 28.12.2026 | Im Replay klingt und blitzt es nur beim Abspielen, nie beim Springen auf der Zeitleiste. | Sonst kämen zwanzig Treffer auf einmal. |
| 28.12.2026 | Eulenbach ist jetzt auch eine Kampagne in der App. Der Ordner `eulenbach/` bleibt unverändert. | Die Gruppe spielt es noch. So geht es am Abend mit beidem, und nichts Laufendes geht kaputt. |
| 28.12.2026 | Texte und Spielwerte von Eulenbach sind wörtlich übernommen, Tests vergleichen sie mit dem Original. Angepasst sind nur fünf Hinweise auf Knöpfe des alten Helfers. | Es ist dein Abenteuer. Umschreiben wäre keine Übernahme. |
| 28.12.2026 | Die Karten von Eulenbach sind im Karteneditor nachgebaut, Feld für Feld gleich, statt die alten Pläne als Bild zu benutzen. | Nur so gibt es Wände, Licht, Sicht und den 3D-Tisch. Zwei Zweiglinge stehen im Finale ein Feld weiter innen, sonst säßen sie in der Mauer. |
| 28.12.2026 | Der Keller ist eine eigene Szene. | Er hat eine eigene Karte und einen eigenen Kampf, eine Szene kann je nur eins davon haben. |
| 28.12.2026 | Der Spielstand aus dem DM-Helfer kommt erst nach einer Vorschau und immer als neue Kampagne. Die Vorschau sagt auch, was zurückbleibt. | Nichts wird überschrieben, und niemand sucht am Spielabend etwas, das nicht mitgekommen ist. |
| 28.12.2026 | Szenen können mehrere Vorlesetexte haben, und Texte kennen Kästen wie „Kampf“ oder „Tipp“ (`> [!danger] Titel`). | In einer Szene passiert oft mehr als eine Sache. Die Schreibweise ist die von Obsidian, andere Notizen passen also auch. |
| 28.12.2026 | Begegnungen haben einen Startplatz für die Gruppe. Ohne ihn steht sie wie bisher am unteren Rand. | Im Finale von Eulenbach stünde sie sonst draußen, hinter den Gegnern. |
| 28.12.2026 | Ob im Finale ein Gegner neben der Laterne steht, fragt die Automatik ab Runde 2. Sie zählt nie von selbst. | Wer neben der Trägerin steht, weiß nur die Spielleitung. |
| 28.12.2026 | Jeder Charakter, jede Bestie und jeder NSC kann ein eigenes Bild bekommen, direkt am Porträt. Es gilt dann auch auf Spielmarken, in Kämpfen und auf den Handys. | Eigene Porträts, zum Beispiel aus ComfyUI, sollen überall zu sehen sein, nicht nur auf dem Bogen. |
| 28.12.2026 | Zum ganzen Bild gehört ein Ausschnitt fürs Gesicht. | Hochkante Porträts zeigen auf runden Marken sonst die Brust statt das Gesicht. |
| 28.12.2026 | Eigene Porträts werden beim Hochladen neu gespeichert, höchstens 2048 Pixel. | ComfyUI schreibt den Prompt in die Datei. Der soll nicht mit dem Bild zu den Spielenden wandern. |
| 28.12.2026 | Eine gemalte Figur bleibt am 3D-Tisch stehen, auch wenn ein eigenes Bild da ist. | Eine Miniatur mit Körper wirkt dort besser als eine flache Münze. |
| 28.12.2026 | Kneipenspiele laufen an einem gemeinsamen Tisch: sieben Spiele, zwei bis sechs Plätze, gespielt am Rechner, auf dem Handy oder von selbst. Schloss knacken bleibt ein Spiel für eine Person. | Ein Rahmen für alle Spiele hält Porträts, Einsatz, Bühne und Rücknahme gleich, und jedes neue Spiel braucht nur seine Regeln und ein Bild. |
| 28.12.2026 | Der Wirt und andere Gäste entscheiden aus derselben Ansicht wie ein Mensch auf ihrem Platz. | So können sie nicht unter fremde Becher schauen, und wer verliert, hat ehrlich verloren. |
| 28.12.2026 | Einsätze ändern die Geldbeutel erst, wenn die Spielleitung am Ende verbucht. Gebucht wird nur bei Helden, alles oder nichts, mit Rückgängig. | Dauerhafte Folgen bestätigt die Spielleitung. Gäste haben in der App keinen Geldbeutel. |
| 28.12.2026 | Statt eines Trinkspiels gibt es die Höllensuppe. | Die App läuft in einer Schulgruppe. |
| 28.12.2026 | Das laufende Spiel liegt in den Einstellungen der Kampagne und nicht als Eintrag. | Niemand sucht nach den Würfeln von letzter Woche. In der Sicherung einer einzelnen Kampagne fehlt es deshalb, in der Gesamtsicherung nicht. |
| 28.12.2026 | Grenzen sind gemalte Felder und keine Linienzüge. Erst die Anzeige macht daraus weiche Grenzen. | Malen, Füllen und Radieren kann jeder, auch mit dem Finger. Eckpunkte verschieben will niemand. |
| 28.12.2026 | Jeder Zeitstand speichert die ganze Karte und nicht nur die Änderung. | Man kann jeden Stand allein berichtigen oder entfernen, ohne die übrigen zu verschieben. |
| 28.12.2026 | Geplante Stände treten nicht von selbst ein. Erreicht die Spielzeit sie, fragt die App. | Dauerhafte Folgen bestätigt die Spielleitung. |
| 28.12.2026 | Ein Reich, das die Gruppe nicht kennt, erscheint bei ihr als freies Land. | Ein Loch mit Fragezeichen wäre schon ein Hinweis. |
| 28.12.2026 | „Was könnte geschehen?“ schlägt aus Lage, Einfluss und Beziehungen der Fraktionen je einen Zug vor. Es rechnet mit Regeln, ohne Sprachmodell. | Die Welt lebt weiter, und die Spielleitung bleibt die Einzige, die etwas beschließt. |
| 28.12.2026 | Die Beispielkampagne hat eine eigene Weltkarte mit Silberhaven, Aschbrück und den Südfürsten. | Den Wandel versteht man am schnellsten, wenn schon ein Krieg darin steckt. |
| 28.12.2026 | Viele Porträts werden über den Dateinamen zugeordnet. Eindeutiges ist vorgewählt, Zweifel wartet, gespeichert wird erst auf Knopfdruck und mit einem gemeinsamen Rückgängig. | ComfyUI schreibt den Namen über `filename_prefix` in die Datei. Falsche Gesichter fallen sonst erst am Spieltisch auf. |
| 28.12.2026 | Wer schon ein eigenes Bild hat, behält es, bis die Spielleitung das neue auswählt. | Ein zweiter Import soll nichts überschreiben, was schon passt. |
| 28.12.2026 | Heißen eine Person und eine Bestie der Kampagne gleich, bekommen beide das Bild, abschaltbar. | Snirk ist beides, und im Kampf soll er aussehen wie im Gespräch. |
| 28.12.2026 | Die App findet die Gruppe aus dem DM-Helfer von selbst, wenn beide als Datei im selben Chrome oder Edge liegen. Sie liest nur. „Held oder Heldin“ kommt mit. | Chrome und Edge teilen den Speicher zwischen lokal geöffneten Dateien. Ein Export, den man vergessen kann, entfällt; auf anderen Geräten bleibt der Weg über die Datei. |
| 28.12.2026 | Namen aus dem DM-Helfer, deren Klasse umgestellt wurde, finden zurück oder werden genannt. Fehlende Namen trägt man in der Vorschau ein, später unter Charakterbögen mit „Namen eintragen“. | Der DM-Helfer merkt sich Namen unter der Klasse und verliert sie beim Umstellen der Gruppe. Eine Gruppe ohne Namen ist am Spielabend nicht zu gebrauchen. |
| 28.12.2026 | „Spielen“ auf der Startseite führt in den laufenden Kampf, sonst in die laufende Szene, sonst zum Spieltisch. Der Spieltisch öffnet zuerst die Karte des Kampfes, dann die einer neuen Szene, dann die letzte. | Am Abend zählt ein Tipp. Vorher landete man auf der Landkarte, während im Turm gekämpft wurde. |
| 28.12.2026 | „Lange Rast“ und „Kurze Rast“ im Kalender wirken auf die Bögen der ganzen Gruppe, mit Rückgängig. Wer bei 0 TP liegt, bleibt liegen. Trefferwürfel gibt jeder selbst aus. | Vorher verging nur die Zeit, und alle blieben verletzt. Der Knopf ist die Entscheidung der Spielleitung, eine zweite Frage wäre eine zu viel. |
| 28.12.2026 | Wetter, das eine Kampagne mitbringt, gilt für den Tag, an dem sie beginnt. | Der Nebel von Eulenbach gehört zur Geschichte und verschwand beim ersten Blick in den Kalender. |
| 28.12.2026 | Beim Einspielen und beim Erneuern der Bibliothek schlägt eine eigene Änderung den Werksstand, auch wenn der jünger ist. | Auf einem neuen Gerät ist alles Mitgelieferte jünger als die Sicherung. Eigene Fallen und Rezepte gingen dabei verloren. |
| 28.12.2026 | Module, die nicht in die Kopfzeile passen, stehen unter „Mehr“. Am Handy bleibt die Zeile zum Wischen. | Auf einem Laptop waren Schiffe, 3D-Tisch und Automatik abgeschnitten und damit unsichtbar. |
| 28.12.2026 | Monster der eigenen Kampagne stehen in jeder Auswahl oben. | Sie sind fast immer gemeint und gingen zwischen 336 anderen unter. |
| 29.12.2026 | Angriffe laufen am Spieltisch bis zum Schaden: Angriff antippen, Ziel antippen, bestätigen. Das gilt auch für Helden, für Flächen mit Rettungswurf und ohne laufenden Kampf. „Weiter“ gibt den Zug am Tisch weiter. | Vorher rollten am Tisch nur Würfel, und für jeden Treffer wechselte man die Seite. Es ist derselbe Ablauf wie im Kampf, nicht ein zweiter. |
| 29.12.2026 | Strg Z am Tisch nimmt auch Schritte im Kampf zurück. Ist im Kampf seitdem mehr geschehen, sagt die App das und ändert nichts. | Ein Schritt am Tisch darf keinen fremden Schritt aufheben. |
| 29.12.2026 | Namensschilder weichen einander aus: darunter, darüber, gekürzt, zuletzt klein auf dem eigenen Rand. Die gewählte Figur zeigt immer den ganzen Namen. | Im Gedränge lagen Namen auf Gesichtern und übereinander, auch auf dem Beamer. |
| 29.12.2026 | Der Ring für Trefferpunkte erscheint erst, wenn jemand verletzt, gewählt oder am Zug ist. | Lauter grüne Ringe machten Freund und Feind gleich. Jetzt sieht man die Seite und wer verletzt ist. |
| 29.12.2026 | „Ganze Karte“ passt zwischen die Leisten, am Beamer unter die Reihenfolge. Die Karte wird dafür etwas kleiner. | Der obere und untere Rand waren immer verdeckt. |
| 29.12.2026 | Unter 1240 Pixeln Breite ist am Spieltisch nur eine Seitenleiste offen, zuerst die mit den Figuren. | Mit beiden Leisten blieb auf dem Tablet eine Karte von Briefmarkengröße, und der Kampfknopf war verdeckt. |
| 29.12.2026 | Spielende greifen am Handy an und zaubern: Ziel antippen, das Gerät der Spielleitung würfelt, ein Kärtchen fragt nach. Schaden gilt erst nach dem Ja, mit einem Tipp ist alles zurückgenommen, auch der Zauberplatz. | Wer am Zug ist, soll selbst handeln. Das letzte Wort behält die Spielleitung, auch gegen die Rechnung der App. |
| 29.12.2026 | Das Kärtchen liegt über jeder Seite, nicht nur im Kampf. | Die Spielleitung ist im Kampf oft am Spieltisch, im Schirm oder in den Handouts. |
| 29.12.2026 | Das Handy erfährt „Treffer“ oder „Daneben“ erst nach der Entscheidung, Rüstungsklasse und Rettungswurf nie. | Sonst verrät die Vermutung der App die Werte des Gegners, und eine Korrektur wirkt wie Willkür. |
| 29.12.2026 | Neues Recht „kämpfen“ je Person. Ohne das Recht bleiben Bogen und Würfel. | Jede Automatik ist abschaltbar. |
| 29.12.2026 | „Handys würfeln lassen“ fragt nur die Handys, deren Figur noch keinen Wert hat. | Wer analog würfelt, trägt weiter selbst ein. |
| 29.12.2026 | Der Bogen am Handy hat fünf Teile statt einer langen Seite, der Kampf steht vorn. Name, Trefferpunkte, Würfel und der eigene Zug bleiben immer sichtbar. | Vorher waren es 2300 Pixel zum Rollen, und niemand sah, wer dran ist. |
| 29.12.2026 | Zurück am Handy schließt erst, was offen ist, und fragt vor dem Verlassen der Runde nach. | Ein Wisch vom Rand warf Leute mitten im Kampf hinaus. |
| 29.12.2026 | Schaden vom Handy zieht laufende Kämpfe und Figuren sofort nach, egal auf welcher Seite die Spielleitung ist. | Bisher merkte es der Kampf erst, wenn die Kampfansicht offen war. |
| 29.12.2026 | Der Kampf nimmt Angriffswerte vom Bogen statt selbst zu rechnen. | Derselbe Dolch hatte auf dem Bogen +3 und im Kampf +1. |
| 29.12.2026 | Spielende schicken vom Handy ein Bild für ihre Figur und ihre Begleiter. Die Spielleitung sieht es zuerst, auch groß, und entscheidet. Mit einem Tipp ist es wieder weg. | In einer Gruppe kann jedes beliebige Foto kommen. Vor dem Ja erreicht es kein anderes Gerät. |
| 29.12.2026 | Das Handy malt das Foto neu: höchstens 1024 Pixel und 330 kB. | So passt es durch die Leitung, und Aufnahmeort und Kameradaten bleiben auf dem Handy. |
| 29.12.2026 | Bilder warten, solange eine Tat aus dem Kampf auf Antwort wartet. | Ein Kampf soll nicht wegen eines Porträts stocken. |
| 29.12.2026 | Maßstab für die Oberfläche ist jemand, der nie gespielt, nie geleitet und mit Computern wenig zu tun hat. Bis auf Weiteres wird geschliffen, neue Funktionen warten. | Wunsch der Auftraggebenden. Was dort verständlich ist, stört Geübte nicht. |
| 29.12.2026 | Der erste Knopf ohne Kampagne ist „Fertiges Abenteuer spielen“ (Eulenbach, Stufe 1). Eigene Geschichten stehen daneben, das Beispiel zum Umschauen darunter. | Wer neu ist, will spielen und nicht erst eine Kampagne benennen. |
| 29.12.2026 | „Spielen“ führt nach dem laufenden Kampf immer in die Szene, die läuft oder als Nächstes kommt. Zum Spieltisch geht es nur noch, wenn alles erzählt ist. Eine Stelle entscheidet das: `src/core/faden.ts`. | Vorher öffnete sich eine leere Karte, und niemand wusste, wie der Abend beginnt. |
| 29.12.2026 | Eine gespielte Szene gehört zum Bereich Spielen. Dort steht „Geschichte“ vorn, nach dem Kampf führt „Zurück zur Geschichte“ heim. | Aus Kampf und Karte fand man nicht zurück. |
| 29.12.2026 | Jeder Bereich zeigt zuerst zwei bis fünf Seiten, der Rest liegt hinter „Mehr“ und unter „Wenn du mehr willst“. Die ganze Liste auf der Startseite ist zugeklappt, noch nicht gebaute Module stehen gar nicht mehr da. | 39 gleich große Kacheln erschlagen, und „Phase 12“ sagt außerhalb des Fahrplans niemandem etwas. |
| 29.12.2026 | „Hilfe“ steht auf jeder Seite mit Wort und nicht nur als Fragezeichen: wozu, erste Schritte, Wörter. Dazu eine Einführung ins Rollenspiel. Ein Test verlangt den Text für jedes Modul. | Eine Anleitung daneben liest niemand, und vergessene Seiten fallen so sofort auf. |
| 29.12.2026 | Kürzel wie RK oder TP erklären sich, wenn die Maus darauf ruht. Abschaltbar unter Aussehen, am Handy über „Hilfe“. | Am Tisch bleibt keine Zeit zum Nachschlagen. Beim Tippen würde der Zettel stören. |
| 29.12.2026 | Szene und Kampf zeigen eine Schrittleiste, bis jemand „Verstanden“ klickt. | Geübte sehen sie einmal und nie wieder. |
| 29.12.2026 | „Wie geht es weiter?“ steht am Ende der Szene, nach allen Notizen und Vorlesetexten. | Vorher klickte man weiter, bevor der zweite Text gelesen war. |
| 29.12.2026 | Der Spieltisch zeigt sechs beschriftete Werkzeuge zum Spielen, alles zum Umbauen der Karte liegt hinter „Gestalten“. Tasten gelten weiter für alle. Eine leere Karte bietet „Die Gruppe aufstellen“ an. | Zwölf Zeichen ohne Worte musste man einzeln ausprobieren. |
| 29.12.2026 | Die Einrichtung des Servers für Handys ist zugeklappt und sagt offen, dass jemand mit etwas Erfahrung helfen sollte. | Spielen geht ohne Handys genauso, und Befehle für die Konsole schrecken ab. |
