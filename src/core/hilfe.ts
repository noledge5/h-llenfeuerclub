/**
 * What a page is for, in words for somebody who never played and never led a game.
 * `kern` = belongs to the few tools one needs first. The others wait behind "Mehr".
 */
export interface Hilfe { kern?: boolean; /** one sentence: what is it good for */ wozu: string; /** first steps on this page */ so: string[]; /** words from the glossary that appear here */ woerter?: string[] }

export const HILFE: Record<string, Hilfe> = {
  // ---- Zentrale
  kampagnen: { kern: true, wozu: 'Hier liegen deine Geschichten. Eine Kampagne ist eine Geschichte, die ihr über mehrere Abende spielt.', so: ['Nimm für den Anfang ein fertiges Abenteuer. Dort ist alles vorbereitet.', 'Klick auf eine Kampagne, um sie zu öffnen.', 'Die orange beleuchtete Kampagne ist die, die gerade gespielt wird.'], woerter: ['Kampagne', 'Abenteuer', 'Spielleitung'] },
  sitzungen: { kern: true, wozu: 'Eine Sitzung ist ein Spielabend. Hier planst du ihn, lässt die Uhr laufen und hältst fest, was passiert ist.', so: ['Trag ein, wann ihr euch trefft.', 'Klick am Abend auf „Sitzung starten“ und dann auf „Zur Geschichte“.', 'Klick am Ende auf „Beenden“. Die App schreibt dir eine Zusammenfassung.'], woerter: ['Sitzung', 'X-Karte'] },
  tracker: { wozu: 'Zähler für alles, was heimlich näher rückt: ein Ritual, eine Frist, der Verdacht der Wache.', so: ['Leg einen Zähler an und gib ihm einen Namen.', 'Erhöhe ihn, wenn die Gruppe trödelt oder scheitert.', 'Ist er voll, passiert, was du dir dafür ausgedacht hast.'] },
  gedaechtnis: { wozu: 'Findet wieder, was ihr vor Wochen gespielt habt, und zeigt, welche Fäden noch offen sind.', so: ['Stell eine Frage wie „Wer hat den Schlüssel?“', 'Schau vor dem Abend unter den offenen Fäden nach, was ihr vergessen habt.'] },
  statistik: { wozu: 'Zahlen und Rekorde eurer Abende: die besten Würfe, die längsten Kämpfe.', so: ['Spiel einfach. Die App zählt von selbst mit.', 'Zeig die Titel des Abends zum Schluss der Gruppe.'] },
  einstellungen: { kern: true, wozu: 'Schriftgröße, Farben und das Wichtigste: deine Daten sichern.', so: ['Alles liegt nur in diesem Browser. Speichere ab und zu eine Sicherung als Datei.', 'Ist dir die Schrift zu klein, stell sie unter „Aussehen“ größer.'] },
  // ---- Planen
  abenteuer: { kern: true, wozu: 'Der Bauplan deiner Geschichte. Jeder Punkt ist eine Szene, die Linien zeigen, wie es weitergehen kann.', so: ['Klick auf eine Szene, um sie zu lesen.', 'Mit „Spielen“ öffnest du sie so, wie du sie am Abend brauchst: Vorlesetext, Personen, nächste Schritte.', 'Du willst selbst schreiben? „Aus Vorlage“ baut dir ein Gerüst, das du nur ausfüllst.'], woerter: ['Szene', 'Vorlesetext', 'Begegnung'] },
  quests: { kern: true, wozu: 'Die Aufträge der Gruppe: wer hat worum gebeten, was fehlt noch, was gibt es dafür?', so: ['Hake ein Ziel ab, sobald die Gruppe es geschafft hat.', 'Lies am Anfang des Abends die offenen Ziele vor. Das bringt alle zurück ins Spiel.'], woerter: ['Quest', 'EP'] },
  begegnungen: { kern: true, wozu: 'Kämpfe vorbereiten. Die Glut zeigt dir sofort, ob es für deine Gruppe leicht oder gefährlich wird.', so: ['Such rechts ein Monster und tipp auf das Plus.', 'Schau auf die Glut: Für den Anfang ist „Leicht“ genau richtig.', 'Am Abend startest du den Kampf mit einem Klick.'], woerter: ['Begegnung', 'HG', 'RK', 'TP'] },
  handouts: { wozu: 'Briefe, Steckbriefe und Gespräche, die du der Gruppe zeigen oder ausdrucken kannst.', so: ['Such dir ein Papier aus und schreib den Text hinein.', 'Mit „Zeigen“ sehen es alle auf dem großen Bildschirm.'], woerter: ['Handout'] },
  raetsel: { wozu: 'Schlösser, Fallen, Rätsel und Spiele für die Taverne, die ihr gemeinsam am Bildschirm löst.', so: ['Such ein Rätsel aus und probier es zuerst selbst.', 'Leg es der Gruppe vor. Hinweise gibst du frei, wenn alle feststecken.'], woerter: ['SG', 'Probe'] },
  // ---- Welt
  welt: { kern: true, wozu: 'Das Nachschlagewerk deiner Welt: Orte, Reiche, Götter und Legenden.', so: ['Leg nur an, was ihr bald braucht. Ein Dorf reicht für den Anfang.', 'Klick auf einen Ort und mach ihn zum Aufenthaltsort der Gruppe.'] },
  personen: { kern: true, wozu: 'Alle Figuren, die du spielst: die Wirtin, der Schmied, die Schurkin. Mit Stimme, Wunsch und Geheimnis.', so: ['„Zufällige Person“ erfindet dir jemanden, wenn die Gruppe plötzlich mit dem Bäcker reden will.', 'Lies vor dem Auftritt nur zwei Dinge: Was will die Person, und wie spricht sie?'], woerter: ['NSC'] },
  fraktionen: { wozu: 'Gruppen mit eigenen Zielen, zum Beispiel die Wache oder eine Diebesgilde, und was sie von euch halten.', so: ['Verschieb den Ruf, wenn die Gruppe jemandem hilft oder schadet.'] },
  zeitleiste: { wozu: 'Was in deiner Welt geschehen ist und was noch kommt.', so: ['Trag ein, was ohne die Gruppe passieren würde. So fühlt sich die Welt lebendig an.'] },
  kalender: { kern: true, wozu: 'Uhrzeit, Wetter und Rasten im Spiel. Geht im Spiel eine Stunde vorbei, stellst du hier die Uhr weiter.', so: ['Klick auf „1 Std.“ oder „Lange Rast“, wenn die Gruppe reist oder schläft.', 'Lies das Wetter vor. Das macht jede Szene lebendiger.'], woerter: ['Kurze Rast', 'Lange Rast'] },
  reisen: { wozu: 'Der Weg von einem Ort zum nächsten: Strecke, Wachen, Vorräte und was unterwegs passiert.', so: ['Wähl Start und Ziel.', 'Geh Tag für Tag weiter und lies vor, was geschieht.'], woerter: ['Probe'] },
  schiffe: { wozu: 'Schiffe und Wagen mit Mannschaft, Ladung und eigenen Kämpfen.', so: ['Brauchst du erst, wenn die Gruppe ein eigenes Schiff oder einen Wagen bekommt.'] },
  handel: { wozu: 'Läden mit Waren und Preisen, dazu Handwerk und Auktionen.', so: ['Eröffne einen Laden. Die Regale füllen sich von selbst.', 'Klick auf eine Ware, um sie an eine Figur zu verkaufen.'], woerter: ['GM'] },
  festungen: { wozu: 'Eine eigene Burg ausbauen, Truppen führen, Verträge schließen.', so: ['Etwas für später, wenn die Gruppe berühmt ist und ein Zuhause sucht.'] },
  zwischenzeit: { wozu: 'Was die Figuren zwischen zwei Abenteuern tun: lernen, arbeiten, Unfug treiben.', so: ['Frag alle, womit ihre Figur die Wochen verbringt, und lass die App das Ergebnis würfeln.'] },
  // ---- Erstellen
  charaktere: { kern: true, wozu: 'Die Bögen der Heldinnen und Helden. Jede Person am Tisch spielt eine Figur, und hier steht, was sie kann.', so: ['„Charakter erschaffen“ führt dich Schritt für Schritt. Rechnen musst du nichts.', 'Klick auf einen runden Wert, um dafür zu würfeln.', 'Druck die Bögen aus, wenn ihr lieber auf Papier spielt.'], woerter: ['TP', 'RK', 'Attribut', 'Probe', 'Rettungswurf', 'Übungsbonus', 'EP'] },
  bestiarium: { kern: true, wozu: 'Über dreihundert Monster zum Nachschlagen, Verändern und Selberbauen.', so: ['Filter nach dem Herausforderungsgrad: Er sollte höchstens so hoch sein wie die Stufe deiner Gruppe.', 'Im Kampf brauchst du nur drei Dinge: Rüstungsklasse, Trefferpunkte und den Angriff.'], woerter: ['HG', 'RK', 'TP'] },
  zauber: { wozu: 'Alle Zauber mit Reichweite, Dauer und Wirkung.', so: ['Such den Namen, wenn jemand zaubert, und lies vor, was passiert.'], woerter: ['Zauberplatz', 'Konzentration', 'SG'] },
  gegenstaende: { kern: true, wozu: 'Waffen, Rüstungen, Tränke und magische Schätze.', so: ['Such dir eine Belohnung aus und gib sie einer Figur.', 'Ein Heiltrank für jede Person ist am Anfang ein gutes Geschenk.'], woerter: ['GM', 'RK'] },
  figuren: { wozu: 'Zeichnet Porträts und Spielmarken für Figuren, die noch kein Bild haben.', so: ['Klick dich durch Gesicht, Haare und Kleidung.', 'Du hast ein eigenes Bild? Das lädst du direkt auf dem Bogen der Figur hoch.'], woerter: ['Spielmarke'] },
  karteneditor: { kern: true, wozu: 'Karten bauen: Verliese, Dörfer, ganze Länder.', so: ['„Karte erzeugen“ zeichnet dir in Sekunden eine fertige Karte.', 'Male darauf weiter, oder leg sie gleich auf den Spieltisch.'] },
  effekte: { wozu: 'Feuerbälle, Blitze und Nebel, die über die Karte ziehen.', so: ['Klick auf einen Effekt, um ihn anzusehen. Im Kampf erscheinen sie von selbst.'] },
  automatik: { wozu: 'Regeln nach dem Muster: Wenn dies geschieht, dann schlag mir das vor. Für alle, die gern basteln.', so: ['Du brauchst das nicht, um zu spielen.', 'Jede Regel lässt sich einzeln ausschalten.'] },
  // ---- Spielen
  spieltisch: { kern: true, wozu: 'Die Karte, auf der eure Figuren stehen. Praktisch im Kampf, in Gesprächen brauchst du sie nicht.', so: ['Stell die Gruppe mit einem Klick auf die Karte.', 'Zieh eine Figur mit der Maus, um sie zu bewegen.', '„Auf Beamer zeigen“ bringt die Karte auf den zweiten Bildschirm.'], woerter: ['Spielmarke', 'Initiative', 'Feld'] },
  kampf: { kern: true, wozu: 'Die App führt dich durch den Kampf und sagt immer, wer dran ist.', so: ['Alle würfeln Initiative. Das entscheidet, wer zuerst handelt.', 'Wer dran ist, darf sich bewegen und eine Aktion machen, meist einen Angriff.', 'Angriff: ein W20 plus Bonus. Erreicht er die Rüstungsklasse, trifft er, und du würfelst den Schaden.', 'Bei null Trefferpunkten ist ein Monster besiegt.'], woerter: ['Initiative', 'RK', 'TP', 'W20', 'Aktion', 'Vorteil', 'HG'] },
  schirm: { kern: true, wozu: 'Alles auf einer Seite, was du am Abend im Blick haben willst: Szene, Geheimnisse, Regeln, Würfel.', so: ['Wechsle oben zwischen Erkundung, Kampf, Gespräch und Reise.', 'Fenster kannst du verschieben, vergrößern und schließen.'], woerter: ['SG', 'Spielleitung'] },
  wuerfel: { wozu: 'Würfel für alle Fälle. Den orangen Knopf unten links findest du auf jeder Seite.', so: ['Klick auf einen Würfel, oder schreib „2W6+3“.', '„Geheim“ sieht nur du.'], woerter: ['W20', 'Vorteil', 'Probe'] },
  klang: { kern: true, wozu: 'Musik und Geräusche. Ein Klick, und ihr sitzt in einer Taverne oder im Sturm.', so: ['Tipp auf eine der gemalten Szenen.', 'Zum Vorlesen stellst du mit einem Klick alles leiser.'] },
  spieler: { kern: true, wozu: 'Was die Gruppe sieht: auf einem zweiten Bildschirm oder auf den eigenen Handys. Beides ist freiwillig.', so: ['Ohne Technik geht es auch: Du liest vor, alle würfeln mit echten Würfeln.', 'Mit Fernseher oder Beamer: Klick auf „Beamer öffnen“ und zieh das neue Fenster hinüber.'], woerter: ['Handout'] },
  tisch3d: { wozu: 'Der Spieltisch in 3D mit Miniaturen und Gelände.', so: ['Öffne eine Karte. Dreh sie mit der rechten Maustaste.', 'Läuft es langsam, bleib bei der flachen Karte. Sie kann alles genauso.'] },
  // ---- Bibliothek
  regelwerk: { kern: true, wozu: 'Die Regeln, kurz erklärt und schnell gefunden. Du musst sie nicht vorher lernen.', so: ['Lies für den Anfang nur Kapitel I, Grundlagen.', 'Such am Abend nach dem Wort, das du gerade brauchst.', 'Findest du nichts: Entscheide selbst und spielt weiter. Das ist erlaubt.'], woerter: ['W20', 'SG', 'Vorteil', 'Probe'] },
  generatoren: { kern: true, wozu: 'Namen, Tavernen, Gerüchte und Schätze auf Knopfdruck, wenn dir gerade nichts einfällt.', so: ['Klick auf eine Tafel und nimm das erste Ergebnis, das dir gefällt.'] },
  medien: { kern: true, wozu: 'Alle Bilder und Klänge an einem Ort, auch deine eigenen.', so: ['Zieh Bilder vom Computer einfach in das Fenster.'] },
};
export const istKern = (id: string) => !!HILFE[id]?.kern;

/** Every abbreviation and every word a newcomer stumbles over. `kurz` is what stands on the pages. */
export interface Wort { wort: string; kurz?: string; text: string }
export const WOERTER: Wort[] = [
  { wort: 'Spielleitung', text: 'Du. Du beschreibst die Welt, spielst alle außer den Heldinnen und Helden und entscheidest, wenn etwas unklar ist.' },
  { wort: 'Kampagne', text: 'Eine lange Geschichte über mehrere Abende, mit denselben Figuren.' },
  { wort: 'Abenteuer', text: 'Ein Abschnitt der Geschichte mit Anfang und Ende, wie ein Buchkapitel.' },
  { wort: 'Szene', text: 'Ein Moment der Geschichte an einem Ort, zum Beispiel das Gespräch in der Taverne.' },
  { wort: 'Sitzung', text: 'Ein Spielabend.' },
  { wort: 'Vorlesetext', text: 'Der Text auf dem hellen Papier. Lies ihn laut vor, danach fragst du: „Was tut ihr?“' },
  { wort: 'Begegnung', text: 'Ein vorbereitetes Zusammentreffen mit Gegnern.' },
  { wort: 'Quest', text: 'Ein Auftrag für die Gruppe.' },
  { wort: 'Handout', text: 'Etwas, das du den anderen in die Hand gibst oder zeigst, zum Beispiel ein Brief.' },
  { wort: 'Nichtspielerfigur', kurz: 'NSC', text: 'Eine Figur, die du spielst, zum Beispiel die Wirtin.' },
  { wort: 'Spielmarke', text: 'Das runde Bild einer Figur auf der Karte, oft auch Token genannt.' },
  { wort: 'Herausforderungsgrad', kurz: 'HG', text: 'Wie stark ein Monster ist. HG 1 ist ein guter Gegner für vier Figuren der Stufe 1.' },
  { wort: 'Rüstungsklasse', kurz: 'RK', text: 'So schwer ist jemand zu treffen. Der Angriffswurf muss diese Zahl mindestens erreichen.' },
  { wort: 'Trefferpunkte', kurz: 'TP', text: 'So viel hält jemand aus. Schaden zieht davon ab, bei 0 geht die Figur zu Boden.' },
  { wort: 'Schwierigkeitsgrad', kurz: 'SG', text: 'Die Zahl, die ein Wurf mindestens erreichen muss. 10 ist leicht, 15 mittel, 20 schwer.' },
  { wort: 'Erfahrungspunkte', kurz: 'EP', text: 'Gibt es für Siege und gute Ideen. Mit genug davon steigen die Figuren eine Stufe auf.' },
  { wort: 'Goldmünzen', kurz: 'GM', text: 'Das Geld im Spiel. 1 Goldmünze sind 10 Silber oder 100 Kupfer.' },
  { wort: 'W20', text: 'Der Würfel mit 20 Seiten. Fast alles beginnt mit ihm. W6 ist der normale Würfel, 2W6 heißt: zwei davon zusammenzählen.' },
  { wort: 'Probe', text: 'Ist etwas ungewiss, würfelt die Person einen W20 und zählt den Wert vom Bogen dazu.' },
  { wort: 'Vorteil', text: 'Zwei W20 würfeln, der höhere zählt.' },
  { wort: 'Nachteil', text: 'Zwei W20 würfeln, der niedrigere zählt.' },
  { wort: 'Attribut', text: 'Die sechs Grundwerte: Stärke, Geschicklichkeit, Konstitution, Intelligenz, Weisheit, Charisma. Die große Zahl mit Plus oder Minus zählst du zum Wurf.' },
  { wort: 'Rettungswurf', text: 'Eine Probe, um einer Gefahr zu entgehen, zum Beispiel einem Feuerball auszuweichen.' },
  { wort: 'Übungsbonus', text: 'Kommt zu allem dazu, was die Figur gelernt hat. Er wächst mit der Stufe.' },
  { wort: 'Passive Wahrnehmung', text: 'So aufmerksam ist die Figur, ohne zu suchen. Du vergleichst sie heimlich mit versteckten Dingen, niemand würfelt.' },
  { wort: 'Initiative', text: 'Der Wurf am Anfang des Kampfes. Wer am höchsten würfelt, ist zuerst dran.' },
  { wort: 'Aktion', text: 'Das Wichtigste, was du in deinem Zug tust: angreifen, zaubern, helfen, rennen oder etwas anderes.' },
  { wort: 'Zauberplatz', text: 'Die Kraft für Zauber. Jeder stärkere Zauber verbraucht einen Platz, nach dem Schlafen sind sie wieder da.' },
  { wort: 'Konzentration', text: 'Manche Zauber halten nur, solange sich die Figur darauf konzentriert. Immer nur einer gleichzeitig.' },
  { wort: 'Kurze Rast', text: 'Eine Stunde verschnaufen. Die Figuren können sich etwas heilen.' },
  { wort: 'Lange Rast', text: 'Eine Nacht schlafen. Danach sind Trefferpunkte und Zauberplätze wieder voll.' },
  { wort: 'Feld', text: 'Ein Kästchen auf der Karte, 1,5 Meter breit.' },
  { wort: 'X-Karte', text: 'Wird es jemandem zu viel, hebt die Person die Hand oder die Karte. Dann hält das Spiel an, ohne Nachfragen.' },
];
const NACH = new Map(WOERTER.flatMap((w) => [[w.wort.toLowerCase(), w], ...(w.kurz ? [[w.kurz, w] as const] : [])] as [string, Wort][]));
export const wortFuer = (t: string) => NACH.get(t) ?? NACH.get(t.toLowerCase());
const KURZ = new RegExp(`(?:^|[^\\p{L}])(${WOERTER.filter((w) => w.kurz).map((w) => w.kurz).join('|')})(?![\\p{L}])`, 'gu');
/** The words to explain in a short label: a whole label that is a word of its own, or the abbreviations in it. */
export function erklaere(label: string): Wort[] {
  const t = label.trim(); if (!t || t.length > 90) return [];
  const ganz = NACH.get(t.replace(/:$/, '').toLowerCase()); if (ganz) return [ganz];
  return [...new Set([...t.matchAll(KURZ)].map((m) => NACH.get(m[1])!))];
}
