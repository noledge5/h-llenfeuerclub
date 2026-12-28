# KI-Assistent: Plan

Stand 28.12.2026. Stufe 1 ist gebaut (Modul `gedaechtnis`), alles mit KI noch nicht. Wünsche: [ANLEITUNG.md](ANLEITUNG.md), Abschnitte 26 und 33 („Kampagnengedächtnis“).

## Kurz gesagt

1. **Zuerst das Kampagnengedächtnis, ganz ohne KI.** Es findet offene Fäden, Widersprüche und Vergessenes durch Regeln. Kostet nichts, schickt nichts weg, braucht keine Entscheidung.
2. **Dann Claude als Ideengeber**, nur auf deinem Gerät, mit deinem eigenen Zugang und einer harten Kostengrenze.
3. **Die KI ändert nie etwas selbst.** Sie legt Vorschläge in den Stapel, den es für die Automatik schon gibt. Du sagst Ja oder Nein.
4. **Namen von Schülerinnen und Schülern verlassen das Gerät nicht.**

## Was du entscheidest

| Frage | Empfehlung | Alternative |
|---|---|---|
| **Zugang** | Eigenes Konto auf platform.claude.com mit eigenem Schlüssel nur für diese App | Ein Modell auf dem eigenen Rechner: kein Datenversand, dafür schwächere Texte, ein kräftiger Rechner und ein Zusatzprogramm. Nicht getestet. |
| **Kosten** | 10 $ Guthaben, automatisches Nachladen aus, zusätzlich eine Monatsgrenze in der App | Kleineres Modell, etwa halber Preis |
| **Schulgruppe** | Nur deine Vorbereitung und deine Notizen, ohne Personendaten. Die Gruppe spricht nie selbst mit der KI. | Assistent für die Schulkampagne ganz ausschalten. Der Schalter gilt pro Kampagne. |

## Kosten

Die Beispielkampagne Rabengrund hat rund 53.000 Zeichen Text. Das sind geschätzt 25.000 Token und passt vollständig in jede Anfrage. Der Dienst merkt sich den Kampagnentext eine Stunde lang, Folgefragen werden dadurch viel billiger.

| Ein Spielabend mit | Claude Opus 5.6 | Claude Sonnet 5.6 |
|---|---|---|
| Vorbereitung (10 Aufträge) | 0,80 $ | 0,40 $ |
| am Tisch (15 schnelle Fragen) | 1,10 $ | 0,55 $ |
| Nachbereitung | 0,50 $ | 0,25 $ |
| **zusammen** | **etwa 2,50 $** | **etwa 1,20 $** |
| bei vierfach so großer Kampagne | etwa 6 $ | etwa 3 $ |

Gerechnet mit den [Preisen vom 28.12.2026](https://platform.claude.com/docs/en/about-claude/pricing) (Opus 4 $ und 20 $, Sonnet 2 $ und 10 $ je Million Token hinein und hinaus) und angenommenen Textlängen. Gemessen wird erst, wenn die Verbindung steht. Voreinstellung ist Opus, umschaltbar.

- Ein Gratiskontingent gibt es nicht, das kleinste Guthaben kostet 5 $.
- Wer Claude Max, Ultra oder Team hat, bekommt [monatliches Guthaben](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) dafür dazu (Max: 100 $). Bei Pro ist keins dabei.
- Die App zählt mit, zeigt den Verbrauch und fragt bei 80 % der Monatsgrenze nach. Bei 100 % ist Schluss. Verlässlich ist am Ende nur die Grenze im Konto selbst.

## Datenschutz

**Was der Dienst zusagt** ([Quelle](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)): Eingaben werden ohne ausdrückliche Erlaubnis nicht zum Trainieren verwendet. Opus 5.6 verlangt 30 Tage Speicherung. Gespeichert wird in den USA, einen [Speicherort in der EU](https://platform.claude.com/docs/en/manage-claude/data-residency) bietet der direkte Zugang derzeit nicht.

**Daraus folgt für die App:**

- Eine eigene Erlaubnisliste `fuerAssistent()` in `src/core/visibility.ts`, gebaut wie die für Handys: Nur was ausdrücklich draufsteht, geht hinaus. Neue Felder bleiben von allein zu Hause.
- **Nie dabei:** Namen der Spielenden, Anwesenheit, Grenzen und Schleier aus den Sicherheitswerkzeugen, Einladungscodes, Bilder, Tonaufnahmen, Einstellungen.
- Freitext wird vor dem Senden nach den eingetragenen Spielernamen durchsucht und ersetzt („Spieler 1“). Namen, die nirgends eingetragen sind, erkennt die App nicht. Darum gibt es die Vorschau.
- **Vorschau:** „Was wird geschickt?“ zeigt den vollständigen Text, vor der ersten Anfrage ungefragt, danach jederzeit.
- **Aus** ist die Grundeinstellung, eingeschaltet wird pro Kampagne.
- Enthält deine Schulkampagne doch Personendaten, kläre die Nutzung vorher mit der Schule. Das kann dir die App nicht abnehmen.
- Anthropic stellt [eigene Auflagen](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors), sobald Minderjährige direkt mit der KI umgehen. Deshalb gibt es sie auf Handys und Beamer nicht.

**Der Schlüssel:** Er bleibt nur im Arbeitsspeicher, bis du die App schließt. Auf Wunsch merkt ihn sich die App, verschlüsselt mit einem Kennwort von dir. Offen speichern scheidet aus: Im Test konnte eine zweite HTML-Datei auf demselben Rechner alles lesen, was die erste im Browser abgelegt hatte. Er landet nie in „Alles sichern“, in Zeitpunkten, im Protokoll oder auf einem Handy.

## Was er kann

### Stufe 1: Kampagnengedächtnis (ohne KI), gebaut

- **Offene Fäden:** Quests ohne Fortschritt, Szenen mit losem Ende, nie eingelöste Hinweise.
- **Widersprüche:** Verstorbene, die noch Aufträge geben. Personen an zwei Orten. Ereignisse in falscher Reihenfolge. Fristen, die verstrichen sind.
- **Vergessenes:** Wer seit drei Sitzungen nicht mehr vorkam, was die Gruppe versprochen hat.
- **Fragen nach Namen:** „Wer war der Wirt in Rabengrund?“ über alle Einträge, Notizen und das Protokoll.

Jeder Fund nennt seine Quelle, lässt sich öffnen und für immer wegklicken.

### Stufe 2: Verbindung und Vorbereitung

- Seite „KI-Assistent“ mit Einrichtung in drei Schritten, Vorschau, Verbrauch und Ausschalter.
- Aufträge mit einem Klick, dort wo du gerade arbeitest: Person ausarbeiten, Dialog schreiben, Ort beschreiben, Begegnung vorschlagen, Rätsel und Gegenstand entwerfen, Hintergründe verknüpfen, Logik prüfen.
- Ergebnisse erscheinen als fertige Karte zum Übernehmen, Ändern oder Verwerfen, nicht als Textwand.

### Stufe 3: am Tisch

- Ein Feld im Spielleiterschirm und in der Schnellsuche, mit kurzen Antworten, die sofort zu laufen beginnen.
- Knöpfe für den Moment: „Die Gruppe tut etwas Unerwartetes“, „Wer steht da?“, „Beschreib das“, „Was tut der Gegner?“, „Welche Folgen hat das?“
- Regelfragen beantwortet er nur aus dem Regelwerk der App und mit Link zur Stelle. Findet er nichts, sagt er das.

### Stufe 4: nach der Sitzung

- Aus dem Protokoll und deinen Stichworten entsteht eine Zusammenfassung, einmal für dich und einmal ohne Geheimnisse für die Gruppe. Die zweite gibst du selbst frei.
- Vorschläge für neue Personen, Questfortschritt, Weltveränderungen und die nächste Vorbereitung, jeder einzeln zu bestätigen.

### Bewusst nicht dabei

- **Gespräche mitschneiden.** Das braucht die Zustimmung aller, bei Minderjährigen die der Eltern, und zusätzlich eine Spracherkennung. Stattdessen sprichst du nach dem Spiel zwei Minuten Stichworte ein, mit der Diktierfunktion deines Geräts.
- **Automatische Änderungen** und eine KI, die von sich aus loslegt. Jede Anfrage beginnt mit deinem Klick.
- **Bilder erzeugen.** Claude schreibt nur Text.

## Technik

- Offizielles Paket `@anthropic-ai/sdk`, erst geladen, wenn der Assistent an ist. Aufruf direkt aus dem Browser, ohne eigenen Server. Geprüft: Der Dienst nimmt auch Anfragen einer per Doppelklick geöffneten Datei an (`Origin: null`).
- Kampagnentext in fester Reihenfolge als gemerkter Anfang (Zwischenspeicher 1 Stunde), Frage und aktuelle Lage dahinter. Passt eine Kampagne nicht mehr sinnvoll hinein, bekommt das Modell zwei Lesewerkzeuge, `suchen` und `lesen`, beide hinter `fuerAssistent()`.
- Entwürfe als strukturierte Ausgabe, danach gegen die Datentypen geprüft. Änderungen nur als `proposal`, mit einer eigenen Erlaubnisliste von Aktionen.
- Texte von Handys gelten als Inhalt, nicht als Anweisung. Weil das Modell nur lesen und vorschlagen kann, bleibt auch ein untergeschobener Satz folgenlos.
- Jeder Vorschlag trägt das Zeichen „KI“, bis du ihn übernimmst. Geschützte Namen und Texte aus offiziellen Büchern sind in der Anweisung ausgeschlossen, prüfen musst du trotzdem.
- Ohne Netz, ohne Guthaben, bei Ablehnung oder falschem Schlüssel: klare Meldung, und die App läuft weiter wie bisher.

## Woran ich merke, dass es stimmt

- Das Wort „GEHEIM“ und alle Personendaten einer Testkampagne tauchen in keiner Anfrage auf, geprüft wie heute bei den Handys.
- Ein nachgestellter Dienst spielt Antwort, Abbruch, Ablehnung, leeres Guthaben und Unsinn durch, ohne echte Kosten.
- Zwanzig typische Aufträge laufen einmal gegen das echte Modell. Das kostet etwa 1 $ und passiert erst nach deinem Ja.
- Der Schlüssel fehlt nachweislich in Sicherung, Zeitpunkt, Protokoll und Runde.
