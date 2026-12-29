# Architektur: der Vertrag für alle Module

Web-App, offlinefähig, ohne Server nutzbar. React 19, TypeScript, Vite, Dexie (IndexedDB), Canvas 2D, three.js. UI-Sprache Deutsch (Du), Code und Kommentare Englisch.

**Leitidee:** ein gemeinsames, verknüpftes Datensystem. Alles ist eine `Entity` in einer Tabelle. Module kennen sich nicht gegenseitig, sie teilen Daten (`src/core/db.ts`) und Ereignisse (`src/core/bus.ts`). Ein Monster aus dem Bestiarium liegt deshalb sofort auf dem Spieltisch, im Kampf, in der Quest und in der Suche.

## Ordner

| Ordner | Inhalt |
|---|---|
| `src/core/` | Vertrag: Typen, Datenbank, Bus, Router, Register, Würfel, Uhr, Bühne, Sichtbarkeit, Regelfakten |
| `src/ui/` | Design-Tokens und Bausteine. **Vor dem Bauen lesen:** `src/ui/index.tsx`, `kit.css`, `tokens.css` |
| `src/app/` | Hülle, Startseite, Suche, Hilfe, Schnellansicht |
| `src/modules/<id>/` | ein Modul, gehört genau einem Zuständigen |
| `server/` | Relay für Spielergeräte |
| `eulenbach/` | eingefrorenes Mini-Abenteuer, wird noch gespielt. **Nicht anfassen.** |
| `src/eulenbach/` | dasselbe Abenteuer als Kampagne. `inhalt.json` und `klassen.json` sind wörtlich übernommen, `eulenbachEntities()` baut daraus alle Einträge, `spielstand.ts` liest den Projekt-Export des DM-Helfers, `helfer.ts` denselben Stand direkt aus dem Browserspeicher. Tests vergleichen Texte und Werte mit dem Original, solange es im Repo liegt. |

## Ein Modul

`src/modules/<id>/manifest.tsx` mit `export default { … } satisfies ModuleManifest` (Typ in `src/core/registry.ts`). Es wird automatisch gefunden, keine zentrale Datei ändern. Id, Bereich, Titel, Reihenfolge, Phase stehen in `src/core/roadmap.ts`. Das Manifest lädt nur Icons und `React.lazy`-Teile, damit der Start schnell bleibt.

- Adresse: `#/m/<modul>/<entity-id>`. `openEntity(id)` und `EntityChip` führen über `kinds` ins richtige Modul.
- `widgets` erscheinen auf der Startseite und im Spielleiterschirm (12 Spalten, Zeilen je 72 px).
- `global`: einmal für die ganze App (Würfelschale, Klangleiste). `boot`: Bus-Zuhörer, Generatoren anmelden.
- `seeds`: Bibliotheks-Inhalte (`campaignId: null`), einmal je Version geschrieben, mit festen ids.

## Regeln

1. **Daten** nur über `createEntity / updateEntity / deleteEntity / linkEntities`. Lesen über `useEntity`, `useEntities`, `useCampaign`. Neue Einträge der Kampagne bekommen `campaignId: useCampaignId()`.
2. **Typen** in `src/core/types.ts` sind der Vertrag zwischen Modulen. Eigene Datentypen im Modul über `declare module '@/core/types' { interface DataMap { … } }`.
3. **Ereignisse:** Wer etwas tut, meldet es mit `emit(...)`. Wer reagiert, hört mit `on(...)` oder `useBus(...)`. Keine Modul-zu-Modul-Aufrufe, außer über die Fassaden `sound`, `generate`, `roll`, `advanceTime`, `setStage`.
4. **Geheimnisse:** Was Spielende sehen, geht immer durch `forPlayers()` in `src/core/visibility.ts`. `secret`, versteckte Figuren, Fallen und DM-Notizen verlassen nie das Gerät der Spielleitung. Rätsel gehen nur über `publicPuzzle()` hinaus und Züge nur über `applyMove()` hinein (`src/modules/raetsel/moves.ts`). Kneipenspiele gehen nur über `publicGame()` hinaus (`raetsel/kneipe/tisch.ts`). Läden gehen nur über `publicShop()` hinaus (`handel/public.ts`), Festungen nur über `publicStronghold()` (`festungen/public.ts`). Die Weltkarte geht nur über `publicWorld()` hinaus (`welt/wandel/oeffentlich.ts`). Schiffe gehen nur über `publicShip()` in `src/modules/schiffe/public.ts`: Rumpf und Segel in Vierteln, der Gegner ohne Namen. Die Kulisse für den 3D-Tisch (Räume, Gelände, Möbel) baut nur `sceneryOf()`: Formen ohne Namen und Notizen, und nur für Fenster auf dem Gerät der Spielleitung. Handys bekommen sie nicht.
   Einträge der Bibliothek nie direkt ändern: Favoriten und Monsterwissen laufen über `setFavorite`, `setFact` und `setMonsterOpen` in `src/core/library.ts`, sonst gelten sie für alle Kampagnen.
5. **Eingaben:** `TextInput`, `TextArea`, `NumberInput`, `MarkdownEditor` speichern selbst verzögert, direkt an `updateEntity` binden. Kein Speichern-Knopf.
6. **Aussehen:** nur Bausteine aus `@/ui` und Variablen aus `tokens.css`. Akzent ist immer `var(--bereich)`. Titel in `var(--schrift-titel)`, Vorlesetext auf Pergament (`.vorlesen`). Eigene Klassen mit Modulnamen als Vorsatz. Icons aus `~icons/game-icons/*` (Inhalt) und `~icons/lucide/*` (Bedienung), keine Emojis. Zeigt eine Seite das Porträt eines Charakters, NSC oder Monsters groß, gehört `PortraitButton` in den Rahmen (eigenes Bild). Kleine Bilder nehmen `faceOf()`, neue Marken `tokenImageOf()` aus `src/core/portrait.ts`.
7. **Automatik schlägt vor, die Spielleitung entscheidet.** Jede Automatik ist abschaltbar, jeder Wert von Hand änderbar.
8. **Löschen** = zweimal tippen (`ConfirmButton`), landet im Papierkorb, Meldung mit „Rückgängig“.
9. **Maße:** Meter, 1 Feld = 1,5 m. Würfel intern `2d6+3`, angezeigt `2W6+3`. Kartenkoordinaten in Feldern.
10. **Regelinhalte** nur aus SRD 5.1 und SRD 5.2 (CC BY 4.0) oder selbst geschrieben. Keine geschützten Namen und Texte (kein Betrachter, kein Strahd, keine Vergessenen Reiche). `source` setzen.
11. Läuft ohne Netz, auch als einzelne HTML-Datei (`file://`), am Tablet (Touch, Stift) und lesbar bei 400 px Breite. `prefers-reduced-motion` beachten, Kontrast AA, alles per Tastatur erreichbar.

## Für Neulinge

- `src/core/faden.ts` weiß, welche Szene läuft oder als Nächstes kommt (`findNext`, `useFaden`, `spielHref`). Alles, was „Spielen“ oder „Zur Geschichte“ heißt, fragt dort.
- `src/core/hilfe.ts` hat je Modul einen Eintrag: `wozu`, erste Schritte `so`, `woerter` und `kern`. `kern` heißt: gehört zu den zwei bis fünf Seiten, die im Bereich vorn stehen. Ein neues Modul braucht einen Eintrag, sonst schlägt `hilfe.test.ts` fehl.
- `WOERTER` in derselben Datei ist das Wörterbuch. Kürzel in kurzen Beschriftungen erklärt `src/app/Worterklaerung.tsx` von selbst, an der Seite ist nichts zu tun. Ein eigenes `title` hat Vorrang.
- `<Einstieg id schritte>` aus `@/ui` ist die Schrittleiste, die nach „Verstanden“ verschwindet. Höchstens vier Schritte, nur auf Seiten, die man am Abend braucht.
- Texte ohne Fachwort, oder das Fachwort steht im Wörterbuch. Knöpfe mit Wort, nicht nur mit Zeichen.

## Der Spieltisch in 3D

- Der Tisch (`spieltisch/tisch.ts`) bleibt in 3D derselbe: Werkzeuge, Regeln, Nebel und Rückgängig ändern sich nicht. Nur Auge und Hand tauscht er über die Schnittstelle `Space` aus. `tisch3d/raum.ts` erfüllt sie: Es legt die sechs flachen Ebenen als Bilder auf den Boden und rechnet Zeiger in Felder um.
- `<MapView drei>` schaltet um. Ohne Angabe folgt eine Karte der Bühne (`stage.raum`). Kann der Browser kein WebGL oder geht es unterwegs verloren, bleibt die flache Karte.
- Neues Werkzeug für den Tisch: auf eine der Ebenen zeichnen, dann stimmt es in beiden Ansichten.
- Neuer Stempel im Karteneditor: ein Modell unter demselben Namen in `tisch3d/dinge.ts` ergänzen. Ohne Modell bleibt er auf den Boden gemalt.

## Kampf am Spieltisch

- `kampf/AmTisch.tsx` bringt Angriffe (`Taten`), den Wurf (`Angriff`) und den Zugwechsel (`Zug`) an den Tisch. Der Tisch lädt die Datei nur, wenn es sie gibt.
- `Angriff` nutzt `Wurf` aus dem Kampfmodul. Ohne laufenden Kampf stehen die Figuren der Karte für die Kämpfenden, der Schaden geht dann durch `hit`.
- Aus einer Figur wird mit `combatantFor` (`spieltisch/aktionen.ts`) jemand, der kämpft, mit denselben Bauteilen wie im Kampfmodul (`kampf/logik.ts`). Keine zweite Liste von Feldern anlegen.
- Namensschilder legt `spieltisch/schilder.ts`, eine reine Funktion. Platz für Leisten hält der Innenabstand (`padding`) von `.st-tisch` frei, `fit` richtet sich danach.

## Karten mit mehreren Ebenen

- Ein Generator darf in `GenResult.decks` mehrere Karten und in `stairs` die Treppen dazwischen liefern. `karteneditor/decks.ts` legt sie zusammen an (`createDecks`), verbindet sie über `levels` und `targetMapId` und zeichnet sie später neu, ohne Figuren anzufassen (`redrawDecks`).
- Der Spieltisch zeigt den Deckwechsler, sobald eine Karte `levels` hat.
- Eine Zone mit `quiet` zählt für die Regeln, wird aber nicht schraffiert, weil das Bild sie schon zeigt. Sichtbar wird sie mit dem Zonenwerkzeug.

## Gestalten und Begleiter

- Eine Gestalt (`Gestalt` in `core/types.ts`) liegt als `data.gestalt` am Bogen, als `gestalt` am Kämpfer und an der Figur. Sie trägt den Block des Wesens und unter `eigen` alles, was danach zurückkommt. Gerechnet wird nur in `core/gestalt.ts` (rein, getestet).
- Drei Arten, TP zu zählen: `tausch` (SRD 5.1: Das Tier hat eigene TP, Überschuss trifft den Menschen), `puffer` (Verwandlung nach 5.2: temporäre TP, danach ist Schluss) und `zugabe` (Tiergestalt nach 5.2: eigene TP plus temporäre).
- **Schaden an Helden und Kämpfern immer über `treffe`** (steckt in `takeDamage` und `L.schaden`). Wer `hp` selbst abzieht und bei 0 kappt, verliert den Überschuss.
- Werte eines Bogens immer über `deriveCharacter`. Es legt die Gestalt über die eigenen Werte, niemand sonst muss davon wissen.
- Verwandelt wird mit `werdeZu` und `werdeWieder` (`charaktere/gestaltTaten.ts`), im Kampf mit `L.verwandle`. Figuren, Kampf und Bogen gleichen sich danach selbst ab.
- Ein Begleiter ist eine Person mit `data.begleiter`. Beschworene Wesen haben keinen Eintrag, nur `begleiterVon` an Figur und Kämpfer. Wer Figuren bewegt, ruft danach `zieheMit` auf, damit Reiter und Reittier zusammenbleiben.

## Aufzeichnung eines Kampfes

- `kampf/film.ts` ist reine Rechnung: ein Anfangsbild (`Bild`) und Schritte (`FilmSchritt`) mit dem, was sich geändert hat, dazu Treffer, Wurf, Effekt und Zeilen. `bilder(film)` rechnet jedes Bild wieder aus.
- `kampf/filmTaten.ts` schreibt mit. `tu` meldet Treffer mit Namen, `bootFilm` beobachtet Karte und Bögen, `rueckgaengig` schneidet. Fenster der Spielenden schreiben nie.
- Schlüssel in `db.kv`: `kampf-film:<Kampagne>:<Kampf>` und `kampf-kulisse:<Kampagne>:<Kampf>` (die Karte ohne Figuren). `purgeEntity` löscht alles, was auf `:<id>` endet.
- `kampf/Leinwand.tsx` zeigt den Film, `Replay.tsx` ist das Pult. Die Uhr ist ein `Steuer` (Stelle, Zeitpunkt, läuft, Tempo). Auf dem Beamer steht dasselbe `Steuer` in der Bühne (`mode: 'replay'`), so laufen beide Fenster gleich.
- Für Spielende geht jedes Bild durch `combatForPlayers` und `mapForPlayers`, jeder Satz durch `satz(…, sichtbare)`.
- Effekte und Klänge kommen über `showOnly` und `klangZu`, nie über den Bus. Sonst hielten andere Module den Rückblick für einen echten Kampf.

## Kneipenspiele

- `raetsel/kneipe/regeln.ts` enthält alle Spiele als reine Regeln (`Rules`): `start`, `turn`, `move` (prüft jeden Zug), `tick` (Pausen, Rennen), `view` (was ein Platz wissen darf), `bot` und `ends`. Neues Spiel: dort eintragen, in `GAMES` beschreiben und in `Brett.tsx` unter `PARTS` Platz, Mitte und Hand zeichnen.
- `bot` bekommt nur `view`, nie den Spielstand.
- `tisch.ts` hält den einen Tisch einer Kampagne (`kneipe:<Kampagne>` in `db.kv`). Hinaus geht es nur über `publicGame()`, hinein nur über `playMove()`. Beamer und Handys zeigen dasselbe `GameBoard`, die Bühne steht dabei auf `mode: 'spiel'`.
- `uhr.ts` spielt für die Gäste und beendet Pausen, solange der Tisch „von selbst“ läuft. Der Zähler `n` sorgt dafür, dass zwei Fenster keinen Zug doppelt spielen. Fenster der Spielenden rühren den Tisch nie an.

## Weltkarte im Wandel

- Alles liegt an der Weltkarte in `data.macht` (`welt/wandel/grenzen.ts`): ein Raster von 240 Feldern Breite, die Reiche und die Stände. Ein `Stand` ist ein kompletter Grenzverlauf ab einem Zeitpunkt, gepackt als Text. Heute gilt der letzte Stand ohne `geplant`, dessen Zeit erreicht ist.
- Name, Wappen und Bekanntheit eines Reichs kommen über `realmInfo()` live vom Reich oder der Fraktion dahinter.
- Wann es einen Ort gab, steht in `data.seit`, sein Zustand zu einer Zeit in `data.stateLog`. Beides liest `placeAt()`.
- Geändert wird nur über `welt/wandel/taten.ts`. `change()` merkt sich die Schritte für Rückgängig.
- `Grenzen.tsx` zeichnet die Ebene und lässt Grenzen wandern. Spielleitung, Beamer und Handys nutzen dieselbe Zeichnung, Spielende über `Weltschau`.
- Die Bühne steht dabei auf `mode: 'welt'` mit `welt: { mapId, stand }`. `stage.mapId` bleibt die Karte des Spieltischs.
- `publicWorld()` gibt nur geschehene, nicht geheime Stände heraus. Unbekannte Reiche werden aus dem Raster geschnitten und sehen aus wie freies Land.

## Viele Porträts auf einmal

- `medien/zuordnen.ts` rät aus Datei- und Ordnernamen, wen ein Bild zeigt (`matcher`), reine Rechnung ohne Bilder. „sicher“ heißt: genau eine Figur passt deutlich besser als alle anderen.
- `medien/stapel.ts` hält den Stapel außerhalb der Seite, damit ein Seitenwechsel nichts verliert. Gespeichert wird nur über `setPortrait()`, dadurch gelten Ausschnitt, Marken und das Entfernen des Prompts wie beim einzelnen Bild.
- `#/m/medien/portraits` ist die Seite dazu. Andere Module verlinken nur dorthin.

## Eigene Regeln

Eigene Klassen, Unterklassen, Spezies, Hintergründe und Talente sind normale Einträge der Arten `class`, `species`, `background` und `feat` mit `data.own: true` (Unterklasse: `class` mit `data.parent`). `charaktere/daten/eigene.ts` übersetzt sie in dieselbe Form wie die SRD-Tabellen und hält sie in `OWN` bereit, `charaktere/eigen.ts` zieht bestehende Bögen nach. Wer Regeln nachschlägt, nimmt `classRule`, `speciesRule`, `featRule` und bekommt beides. Nachgeschlagen wird über die ID, nie über den Namen.

## Fernbedienung und Bühne

- Die Fernbedienung (`spieler/fern.ts`, `fernTaten.ts`, `Fern.tsx`) tritt der Runde wie ein Handy bei. Erst mit dem einmaligen Schlüssel `Runde.fernKey` wird der Teilnehmer `fern` und bekommt die Teile `fern` und `fernwerte`. Alle anderen bekommen dort immer `null`, das überschreibt auch, was der Server noch aufbewahrt. Wünsche mit `a: 'f'` gelten nur von ihr.
- Szenenkarten (`spieler/auftritt.ts`) stehen in `data.auftritte` der Kampagne. Wer mit `setStage` einen anderen Modus zeigt, beendet die Karte von selbst.
- Karten in echter Größe (`spieler/tischmass.ts`) sind eine Einstellung dieses Browsers, keine Eigenschaft der Karte.
- Das Handy der Spielenden ist `spieler/Geraet.tsx` (Rahmen, Zugband) mit den Seiten in `spieler/handy/`. Es kennt nur die Teile aus `teileFuer()` und schickt Wünsche, die `verwaltung.ts` prüft.
- Taten vom Handy: `tat.ts` ist rein (Zauber, Gepäck, Ziele, Entfernung, was das Handy erfährt), `taten.ts` läuft bei der Spielleitung. `tuTat()` würfelt und legt einen `Antrag` in die Einstellung `spieler:antraege`, `Antraege.tsx` fragt nach, erst `bestaetige()` ändert Trefferpunkte. Zielen lässt sich nur auf das, was die letzte Projektion dieser Person gezeigt hat.
- `ziehNach(heldId)` bringt eine Änderung am Bogen in laufende Kämpfe und auf die Figuren. Wer Bögen außerhalb der Kampfansicht ändert, ruft es danach auf.
- Bilder vom Handy: `portraet.ts` ist rein (verkleinern, Stücke, Grenzen), `bildwunsch.ts` läuft bei der Spielleitung. Der Wunsch `bild` kommt in Stücken unter 16 KB, `Empfang` prüft und setzt zusammen. Die Liste `spieler:portraets` reist als Teil `portraet` nur zu der Person, die geschickt hat, die Datei liegt daneben unter `spieler:portraet-datei:<Person>`. Gesetzt wird über `setPortrait()`, wie am Rechner.
- `useZurueck(offen, zu)` in `spieler/handy/zurueck.ts` gibt jedem offenen Blatt einen Schritt für die Zurück-Taste.
- `core/gitter.ts` findet Raster in Bildern, `spieltisch/fremdkarte.ts` liest Dateien im Format Universal VTT. Beides steckt in `mapFromPicture`.

## Prüfen

- `bash tests/check.sh <modul>`: Typen und Unit-Tests eines Moduls. `npm run check`: alles.
- Logik (Regeln, Würfel, Rechnen) bekommt Vitest-Dateien neben dem Code: `src/modules/<id>/*.test.ts`.
- Oberfläche: `node tests/e2e/run.mjs <modul>` (Playwright gegen den Dev-Server auf Port 5173).
- `npm run build` baut `dist/`, `npm run build:datei` eine einzelne HTML-Datei zum Doppelklicken.
