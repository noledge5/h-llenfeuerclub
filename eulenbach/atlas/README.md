# Die Laterne von Eulenbach in Atlas VTT

Hier liegt das Abenteuer als Sammlung für [Atlas VTT](https://github.com/atlas-vtt/atlas-vtt), ein Plugin für Obsidian. Kapitel 1 (drei Sitzungen) ist komplett drin. Die Texte stammen wortgleich aus dem DM-Helfer.

| Datei | Was drin ist |
|---|---|
| `Die Laterne von Eulenbach v1.atlas-collection.zip` | 10 Szenen, 5 Karten, 24 Spielfiguren, Werte für Gegner und die fünf Vorlage-Heldinnen, 6 Begegnungen, alle Szenentexte und das Hintergrundwissen |
| `Eulenbach Klang.zip` | Die Musik (Kevin MacLeod, CC BY 4.0) und die Ambiente-Schleifen (CC0) aus dem DM-Helfer, mit Quellenangaben |

## Einrichten (einmal, ca. 20 Minuten)

1. **Obsidian** installieren (ab Version 1.8.7, auf dem Computer) und einen Tresor anlegen, z. B. „D&D“. Unter *Einstellungen → Allgemein → Sprache* Deutsch wählen; Atlas übernimmt die Sprache von Obsidian.
2. **Atlas VTT** installieren: *Einstellungen → Community-Plugins*, den eingeschränkten Modus ausschalten, *Durchsuchen*, „Atlas VTT“ suchen, *Installieren*, *Aktivieren*. Du brauchst kein Konto und kein Atlas Online.
3. **Sammlung importieren:** Befehlspalette (Strg+P bzw. Cmd+P) → *Asset-Manager öffnen* → links *Sammlung importieren…* → `Die Laterne von Eulenbach v1.atlas-collection.zip` wählen → bestätigen.
   Danach findest du alles in der Sammlung „Die Laterne von Eulenbach“ unter *Szenen*, *Karten*, *Encounter* und *Tokens*.
4. **Spielergruppe anlegen:** Gruppen reisen nicht in Sammlungen mit. Lege im Reiter *Spieler* eine Gruppe aus den Tokens mit dem Tag „Heldinnen“ an. Die fünf Vorlagen (Kämpferin, Magierin, Schurkin, Bardin, Waldläuferin) haben schon Werte. Für die anderen Klassen gibt es Tokens ohne Werte.
5. **Musik:** `Eulenbach Klang.zip` entpacken und den Ordner in den Tresor legen. Im Sound-Bereich von Atlas *Musikordner verknüpfen* → `Eulenbach Klang/Musik` und *Ambiente-Ordner verknüpfen* → `Eulenbach Klang/Ambiente`. Atlas fragt, ob es die Dateien umwandeln darf; die sind schon Opus, das geht schnell.
   Dann die Stimmungen anlegen (*Neue Stimmung*, Mix zusammenstellen, speichern) und im Menü der Stimmung *Beim Öffnen dieser Szene abspielen* bzw. *Bei Kampfbeginn hier abspielen* wählen:

   | Stimmung | Musik | Ambiente | Szenen |
   |---|---|---|---|
   | Dorf | Abend im Dorf | Feuerknistern | 1 Herbstfest, 8 Ausklang |
   | Unterwegs | Abend im Dorf | Wind | 0 Die Freundesgruppe |
   | Nacht im Dorf | Geheimnisvoll | Wind, Feuerknistern | 2 Spuren im Dorf |
   | Wald | Unheimlich | Tropfen, Wind | 3 Der Weg durch den Wald |
   | Wachturm | Geheimnisvoll | Nebelsummen, Wind | 4 Der alte Wachturm, 4 Keller |
   | Halle | Geheimnisvoll | Feuerknistern, Tropfen | 5 Snirk |
   | Turmstube | Staunen | Wind, Nebelsummen | 6 Die Turmstube |
   | Finale | Unheimlich | Regen und Sturm, Nebelsummen | 7 Der Rankenhirte |
   | Kampf | Kampf | – | Kampfstimmung in 1, 4, 4 Keller, 5, 7 |

   Das ist dieselbe Zuordnung wie im DM-Helfer.
6. **Beamer:** Befehlspalette → *Spielerfenster öffnen*, das Fenster auf den Beamer ziehen und auf Vollbild stellen. Die Kinder sehen dort nur, was du freigibst.

## Am Spieltag

- **Szenen** sind nach dem Abenteuer nummeriert. Oben links liegen in jeder Szene zwei Pins, die nur du siehst: der Szenentext (Vorlesen, Proben, Spotlight, Cliffhanger) und „Wissen“ mit Hintergrund und Personen. Am Ende jedes Szenentexts geht es mit *Weiter* zur nächsten Szene.
- **Gegner stehen schon auf der Karte, aber versteckt.** Du siehst sie, die Kinder nicht. Deck sie auf, wenn sie auftauchen. Im Herbstfest sind Zweigling 1–3 die erste Welle (Waldpfad), Zweigling 4–6 die zweite Welle in Runde 3 (Ostgasse).
  Im Keller stehen die drei Zweiglinge auf denselben Feldern wie im DM-Helfer; im Finale auch.
- **Rote Texte** auf den Karten (z. B. „Falltür“, „25 GM“, „Nebelhülle 3 m“) sind deine Notizen und erscheinen nicht am Beamer.
- **Nebel:** Keller und Turmstube sind am Anfang ganz zugedeckt. Deck mit dem Nebelwerkzeug auf, was die Gruppe sieht.
- **Gruppengröße:** Die Gegner sind für 5 Heldinnen gestellt. Bei anderer Größe Zweiglinge und Goblins anpassen: Anzahl × Heldinnen ÷ 5, gerundet, mindestens 1. Snirk und der Rankenhirte bleiben. Das steht auch in jeder Begegnung.
- **Werte:** Jeder Gegner-Token ist mit seinem Statblock verknüpft, auch Grizzel und Mok (Goblin-Krieger). Würfel stehen dort als „1d6+2“ statt „1W6+2“, weil Atlas sie nur so würfeln kann. Die Zahlen sind dieselben.
- **Regeln:** Die Sammlung spielt mit D&D 5e in Metern (1,5 m pro Feld), Bewegen und Spurt mit 9 m, Zustände auf Deutsch.

## Was im DM-Helfer bleibt

Atlas ist der Spieltisch. Diese Teile gibt es dort nicht; dafür bleibt `Eulenbach_DM-Helfer_2.0.html` daneben offen:

- Gruppe zusammenstellen mit Klassen, Völkern und Hintergründen, die druckbaren Charakterbögen und die Inventare
- Einstiegsfolien, Feedback-Folien, Probelauf, Notizen mit Logbuch und Rückblick
- Laternenlicht-Zähler im Finale und der Timer für die zweite Welle
- Soundeffekte auf Knopfdruck (Treffer, Tür, Donner …): Atlas spielt nur Musik und Ambiente
- Eigene Stimmungsbilder, die du im DM-Helfer hinterlegt hast

## Neu bauen

Wer am Abenteuer etwas ändert, baut die Sammlung neu. Das braucht eine Kopie von Atlas VTT daneben:

```bash
git clone --depth 1 https://github.com/atlas-vtt/atlas-vtt ../atlas-vtt
```

```bash
(cd ../atlas-vtt && npm install --ignore-scripts)
```

```bash
npm run atlas
```

`atlas/tools/build_atlas.sh` baut den DM-Helfer, holt mit `extract.cjs` Texte, Karten und Figuren heraus (nach `atlas/build/`, nicht im Repo) und lässt Atlas' eigenen Code die Sammlung schreiben (`eulenbach.atlas.test.ts`). Danach importiert derselbe Lauf die Datei zur Probe in einen leeren Tresor und prüft Szenen, Bilder, Werte und Notizen. `pack_sound.py` packt den Klang.
