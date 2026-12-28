import { OWN } from './eigene';
import { type ClassRule, type Edition, lines, type Mods, type Pack, steps } from './typen';

/**
 * The twelve classes of the SRD 5.2 (2024) and SRD 5.1 (2014), CC BY 4.0.
 * The texts are short summaries in own words, not the rule text.
 */
const PREP_FULL = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const PREP_WIZARD = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25];
const PREP_SORCERER = [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const PREP_WARLOCK = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const PREP_HALF = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
const KNOWN_BARD = [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22];
const KNOWN_SORCERER = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15];
const KNOWN_RANGER = [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11];
const at = (t: number[], level: number) => t[Math.min(20, Math.max(1, level)) - 1];
const cantrips = (first: number) => (level: number) => first + (level >= 4 ? 1 : 0) + (level >= 10 ? 1 : 0);
const pack = (label: string, gold: number, list: string): Pack => ({ label, gold, gear: list ? list.split(',').map((x) => { const m = x.trim().match(/^(\*)?(?:(\d+)\s)?(.+)$/)!; return { name: m[3], qty: m[2] ? Number(m[2]) : 1, equipped: !!m[1] }; }) : [] });
const long = () => 'lang' as const, short = () => 'kurz' as const, in24 = (ed: Edition) => ed === '2024';
const ASI = [4, 8, 12, 16, 19];

export const CLASSES: ClassRule[] = [
  {
    id: 'barbar', name: 'Barbar', en: 'barbarian', hitDie: 12, difficulty: 1, primary: ['str'], saves: ['str', 'con'], skillCount: 2,
    motto: 'Du stürzt dich im Kampfrausch nach vorn und steckst mehr ein als alle anderen.', play: 'Einfach und wuchtig: hinrennen, zuschlagen, stehen bleiben.',
    skills: ['mit-tieren-umgehen', 'athletik', 'einschuechtern', 'naturkunde', 'wahrnehmung', 'ueberleben'],
    armor: ['leicht', 'mittel', 'schild'], weapons: 'einfach krieg', asi: ASI, subclassLevel: { 2024: 3, 2014: 3 }, array: [15, 13, 14, 10, 12, 8],
    features: {
      2024: lines(`
1|Kampfrausch|Bonusaktion: Resistenz gegen Hieb, Stich und Wucht, Bonusschaden bei Stärke-Angriffen, Vorteil auf Stärke-Proben und Stärke-Rettungswürfe. Kein Zaubern, keine schwere Rüstung.
1|Ungerüstete Verteidigung|Ohne Rüstung beträgt deine RK 10 + GES + KON. Ein Schild ist erlaubt.
1|Waffenmeisterschaft|Du nutzt die Meisterschaftseigenschaft von zwei Nahkampfwaffen, später von mehr. Nach einer langen Rast kannst du wechseln.
2|Gefahrengespür|Vorteil auf Geschicklichkeits-Rettungswürfe, solange du nicht kampfunfähig bist.
2|Rücksichtsloser Angriff|Vorteil auf Stärke-Angriffe in deinem Zug, dafür haben Angriffe gegen dich bis zu deinem nächsten Zug Vorteil.
3|Urtümliches Wissen|Eine weitere Fertigkeit. Im Kampfrausch darfst du einige Fertigkeiten mit Stärke würfeln.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem, wenn du die Angriffsaktion nutzt.
5|Schnelle Bewegung|3 m mehr Bewegung ohne schwere Rüstung.
7|Wilder Instinkt|Vorteil auf Initiative.
7|Instinktiver Ansturm|Beginnst du den Kampfrausch, bewegst du dich sofort bis zur Hälfte deiner Bewegung.
9|Brutaler Schlag|Verzichte beim rücksichtslosen Angriff auf den Vorteil: +1W10 Schaden und das Ziel wird gestoßen oder gebremst.
11|Unerbittlicher Kampfrausch|Fällst du im Kampfrausch auf 0 TP, hält dich ein KON-Rettungswurf (SG 10, jedes Mal +5) auf den Beinen.
13|Verbesserter brutaler Schlag|Neue Wirkungen für den brutalen Schlag: Ziel taumelt oder ist leichter zu treffen.
15|Andauernder Kampfrausch|Der Kampfrausch hält 10 Minuten. Beim Initiativewurf füllst du einmal je langer Rast alle Anwendungen auf.
17|Verbesserter brutaler Schlag|Der Bonusschaden steigt auf 2W10 und du wählst zwei Wirkungen.
18|Unbezwingbare Kraft|Ist das Ergebnis einer Stärke-Probe oder eines Stärke-Rettungswurfs kleiner als dein Stärkewert, zählt der Stärkewert.
20|Urtümlicher Champion|Stärke und Konstitution steigen um 4, höchstens auf 25.`),
      2014: lines(`
1|Kampfrausch|Bonusaktion, 1 Minute: Resistenz gegen Hieb, Stich und Wucht, Bonusschaden bei Stärke-Angriffen, Vorteil auf Stärke-Proben und Stärke-Rettungswürfe.
1|Ungerüstete Verteidigung|Ohne Rüstung beträgt deine RK 10 + GES + KON. Ein Schild ist erlaubt.
2|Rücksichtsloser Angriff|Vorteil auf Stärke-Nahkampfangriffe in deinem Zug, dafür haben Angriffe gegen dich Vorteil.
2|Gefahrengespür|Vorteil auf GES-Rettungswürfe gegen Wirkungen, die du siehst.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem, wenn du die Angriffsaktion nutzt.
5|Schnelle Bewegung|3 m mehr Bewegung ohne schwere Rüstung.
7|Wilder Instinkt|Vorteil auf Initiative. Überrascht handelst du trotzdem, wenn du zuerst in den Kampfrausch gehst.
9|Brutaler kritischer Treffer|Ein zusätzlicher Waffenwürfel bei kritischen Nahkampftreffern.
11|Unerbittlicher Kampfrausch|Fällst du im Kampfrausch auf 0 TP, hält dich ein KON-Rettungswurf (SG 10, jedes Mal +5) bei 1 TP.
13|Brutaler kritischer Treffer|Zwei zusätzliche Waffenwürfel bei kritischen Nahkampftreffern.
15|Andauernder Kampfrausch|Der Kampfrausch endet nur, wenn du bewusstlos wirst oder ihn beendest.
17|Brutaler kritischer Treffer|Drei zusätzliche Waffenwürfel bei kritischen Nahkampftreffern.
18|Unbezwingbare Kraft|Ist das Ergebnis einer Stärke-Probe kleiner als dein Stärkewert, zählt der Stärkewert.
20|Urtümlicher Champion|Stärke und Konstitution steigen um 4, höchstens auf 24.`),
    },
    subclass: {
      2024: { name: 'Pfad des Berserkers', text: 'Rohe Wut als Waffe.', features: lines(`
3|Raserei|Greifst du im Kampfrausch rücksichtslos an, macht der erste Treffer in deinem Zug Zusatzschaden in W6 (so viele wie dein Rauschbonus).
6|Blinder Kampfrausch|Im Kampfrausch bist du gegen Bezaubert und Verängstigt immun.
10|Vergeltung|Verletzt dich jemand aus 1,5 m Nähe, schlägst du als Reaktion zurück.
14|Einschüchternde Präsenz|Bonusaktion: Gegner in 9 m machen einen WEI-Rettungswurf oder sind 1 Minute verängstigt.`) },
      2014: { name: 'Pfad des Berserkers', text: 'Rohe Wut als Waffe.', features: lines(`
3|Raserei|Im Kampfrausch jede Runde ein zusätzlicher Nahkampfangriff als Bonusaktion. Danach eine Stufe Erschöpfung.
6|Blinder Kampfrausch|Im Kampfrausch bist du gegen Bezaubert und Verängstigt immun.
10|Einschüchternde Präsenz|Aktion: Eine Kreatur in 9 m macht einen WEI-Rettungswurf oder ist verängstigt.
14|Vergeltung|Verletzt dich jemand aus 1,5 m Nähe, schlägst du als Reaktion zurück.`) },
    },
    resources: [{ id: 'kampfrausch', name: 'Kampfrausch', max: (l, _m, ed) => (ed === '2014' && l >= 20 ? 99 : steps(l, [1, 2], [3, 3], [6, 4], [12, 5], [17, 6])), per: long, oneOnShort: in24 }],
    packs: {
      2024: [pack('Axtkämpfer', 15, '*Zweihandaxt, 4 Beil, Entdeckerausrüstung'), pack('Nur Gold', 75, '')],
      2014: [pack('Axtkämpfer', 0, '*Zweihandaxt, 2 Beil, 4 Wurfspeer, Entdeckerausrüstung'), pack('Nur Gold', 50, '')],
    },
    quick: { species: 'goliath', species2014: 'halbork', background: 'soldat', plus: ['str', 'con'], skills: ['wahrnehmung', 'ueberleben'], cantrips: [], spells: [] },
  },
  {
    id: 'barde', name: 'Barde', en: 'bard', hitDie: 8, difficulty: 2, primary: ['cha'], saves: ['dex', 'cha'], skillCount: 3,
    motto: 'Du zauberst mit Musik und Worten und machst alle anderen besser.', play: 'Vielseitig: helfen, reden, zaubern, ein bisschen kämpfen.',
    skills: ['akrobatik', 'arkane-kunde', 'athletik', 'auftreten', 'einschuechtern', 'fingerfertigkeit', 'geschichte', 'heilkunde', 'heimlichkeit', 'mit-tieren-umgehen', 'motiv-erkennen', 'nachforschungen', 'naturkunde', 'religion', 'taeuschen', 'ueberleben', 'ueberzeugen', 'wahrnehmung'],
    armor: ['leicht'], weapons: 'einfach', weapons2014: 'einfach handarmbrust langschwert rapier kurzschwert', tools: 'Drei Musikinstrumente', asi: ASI, subclassLevel: { 2024: 3, 2014: 3 }, array: [8, 14, 12, 13, 10, 15],
    caster: { kind: 'voll', ability: 'cha', cantrips: cantrips(2), prepared: (l, _m, ed) => at(ed === '2024' ? PREP_FULL : KNOWN_BARD, l) },
    features: {
      2024: lines(`
1|Bardeninspiration|Bonusaktion: Jemand in 18 m bekommt einen Inspirationswürfel und addiert ihn später auf einen misslungenen W20-Wurf.
1|Zauberwirken|Du wirkst Bardenzauber mit Charisma. Dein Instrument dient als Fokus.
2|Expertise|Doppelter Übungsbonus auf zwei Fertigkeiten, in denen du geübt bist.
2|Alleskönner|Halber Übungsbonus auf alle Fertigkeiten, in denen du nicht geübt bist.
5|Quell der Inspiration|Bardeninspiration kommt schon nach einer kurzen Rast zurück. Zauberplätze lassen sich in Anwendungen umwandeln.
7|Gegenzauber der Klänge|Reaktion: Wer in 9 m gegen Bezaubert oder Verängstigt scheitert, würfelt mit Vorteil neu.
9|Expertise|Doppelter Übungsbonus auf zwei weitere Fertigkeiten.
10|Magische Geheimnisse|Neue Zauber darfst du auch aus den Listen von Kleriker, Druide und Magier wählen.
18|Überlegene Inspiration|Beim Initiativewurf füllst du Bardeninspiration auf mindestens zwei Anwendungen auf.
20|Worte der Schöpfung|Machtwort Heilung und Machtwort Tod sind immer vorbereitet und wirken auf ein zweites Ziel.`),
      2014: lines(`
1|Zauberwirken|Du wirkst Bardenzauber mit Charisma. Dein Instrument dient als Fokus.
1|Bardeninspiration|Bonusaktion: Jemand in 18 m bekommt einen Inspirationswürfel für einen Wurf in den nächsten 10 Minuten.
2|Alleskönner|Halber Übungsbonus auf Attributsproben, in denen du nicht geübt bist.
2|Lied der Erholung|Wer bei einer kurzen Rast Trefferwürfel ausgibt, heilt einen Zusatzwürfel (W6, später mehr).
3|Expertise|Doppelter Übungsbonus auf zwei Fertigkeiten.
5|Quell der Inspiration|Bardeninspiration kommt schon nach einer kurzen Rast zurück.
6|Gegenzauber der Klänge|Aktion: Verbündete in 9 m haben Vorteil auf Rettungswürfe gegen Bezaubert und Verängstigt.
10|Expertise|Doppelter Übungsbonus auf zwei weitere Fertigkeiten.
10|Magische Geheimnisse|Zwei Zauber aus einer beliebigen Klassenliste.
14|Magische Geheimnisse|Zwei weitere Zauber aus einer beliebigen Klassenliste.
18|Magische Geheimnisse|Zwei weitere Zauber aus einer beliebigen Klassenliste.
20|Überlegene Inspiration|Hast du beim Initiativewurf keine Bardeninspiration mehr, bekommst du eine zurück.`),
    },
    subclass: {
      2024: { name: 'Kolleg des Wissens', text: 'Geheimnisse sammeln, Gegner mit Worten treffen.', features: lines(`
3|Weitere Übung|Du bist in drei weiteren Fertigkeiten geübt.
3|Schneidende Worte|Reaktion: Zieh deinen Inspirationswürfel von einem Angriff, einer Probe oder einem Schadenswurf in 18 m ab.
6|Magische Entdeckungen|Zwei Zauber von Kleriker, Druide oder Magier sind immer vorbereitet.
14|Unerreichtes Können|Misslingt dir eine Probe oder ein Angriff, darfst du Bardeninspiration auf dich selbst nutzen.`) },
      2014: { name: 'Kolleg des Wissens', text: 'Geheimnisse sammeln, Gegner mit Worten treffen.', features: lines(`
3|Weitere Übung|Du bist in drei weiteren Fertigkeiten geübt.
3|Schneidende Worte|Reaktion: Zieh deinen Inspirationswürfel von einem Angriff, einer Probe oder einem Schadenswurf in 18 m ab.
6|Weitere magische Geheimnisse|Zwei Zauber aus beliebigen Klassenlisten.
14|Unerreichtes Können|Du darfst Bardeninspiration auf eine eigene Attributsprobe nutzen.`) },
    },
    resources: [{ id: 'bardeninspiration', name: 'Bardeninspiration', max: (_l, m) => Math.max(1, m.cha), per: (l) => (l >= 5 ? 'kurz' : 'lang'), dice: (l) => `1d${steps(l, [1, 6], [5, 8], [10, 10], [15, 12])}` }],
    packs: {
      2024: [pack('Spielmann', 19, '*Lederrüstung, *2 Dolch, Laute, Unterhaltungskünstler-Ausrüstung'), pack('Nur Gold', 90, '')],
      2014: [pack('Spielmann', 0, '*Lederrüstung, *Rapier, Dolch, Laute, Unterhaltungskünstler-Ausrüstung'), pack('Nur Gold', 125, '')],
    },
    quick: { species: 'halbling', species2014: 'halbelf', background: 'akolyth', plus: ['cha', 'int'], skills: ['auftreten', 'ueberzeugen', 'taeuschen'], cantrips: ['Gehässiger Spott', 'Tanzende Lichter'], spells: ['Heilendes Wort', 'Schlaf', 'Feenfeuer', 'Person bezaubern'] },
  },
  {
    id: 'kleriker', name: 'Kleriker', en: 'cleric', hitDie: 8, difficulty: 2, primary: ['wis'], saves: ['wis', 'cha'], skillCount: 2,
    motto: 'Eine Gottheit leiht dir Macht: Du heilst, schützt und strafst.', play: 'Robust und hilfreich: Ohne dich fällt die Gruppe schneller um.',
    skills: ['geschichte', 'motiv-erkennen', 'heilkunde', 'ueberzeugen', 'religion'],
    armor: ['leicht', 'mittel', 'schild'], weapons: 'einfach', asi: ASI, subclassLevel: { 2024: 3, 2014: 1 }, array: [14, 8, 13, 10, 15, 12],
    caster: { kind: 'voll', ability: 'wis', cantrips: cantrips(3), prepared: (l, m, ed) => (ed === '2024' ? at(PREP_FULL, l) : Math.max(1, l + m.wis)) },
    features: {
      2024: lines(`
1|Zauberwirken|Du wirkst Klerikerzauber mit Weisheit. Dein heiliges Symbol dient als Fokus.
1|Göttliche Ordnung|Beschützer: schwere Rüstung und Kriegswaffen. Oder Thaumaturg: ein Zaubertrick mehr und besser in Arkaner Kunde und Religion.
2|Göttliche Kraft fokussieren|Göttlicher Funke: heile oder verletze eine Kreatur mit W8. Oder Untote vertreiben: Untote in 9 m fliehen nach misslungenem WEI-Rettungswurf.
5|Untote versengen|Vertriebene Untote nehmen strahlenden Schaden in W8, so viele wie dein WEI-Modifikator.
7|Gesegnete Schläge|Einmal je Zug +1W8 Schaden mit einer Waffe, oder dein WEI-Modifikator auf den Schaden von Zaubertricks.
10|Göttliches Eingreifen|Einmal je langer Rast: Wirke einen Klerikerzauber bis Grad 5 ohne Platz und Material.
14|Verbesserte gesegnete Schläge|Der Bonusschaden steigt auf 2W8, oder dein Zaubertrick gibt jemandem temporäre TP.
20|Mächtiges göttliches Eingreifen|Beim göttlichen Eingreifen darfst du Wunsch wählen.`),
      2014: lines(`
1|Zauberwirken|Du wirkst Klerikerzauber mit Weisheit. Dein heiliges Symbol dient als Fokus.
2|Göttliche Kraft fokussieren|Untote vertreiben: Untote in 9 m fliehen nach misslungenem WEI-Rettungswurf.
5|Untote vernichten|Vertriebene Untote bis HG 1/2 werden sofort zerstört. Der Grenzwert steigt später bis HG 4.
10|Göttliches Eingreifen|Bitte deine Gottheit um Hilfe. Ein W100 höchstens gleich deiner Klerikerstufe: Sie greift ein.
20|Göttliches Eingreifen|Die Bitte gelingt ohne Wurf.`),
    },
    subclass: {
      2024: { name: 'Domäne des Lebens', text: 'Heilung in ihrer reinsten Form.', features: lines(`
3|Jünger des Lebens|Heilzauber mit Zauberplatz heilen zusätzlich 2 + Grad des Platzes.
3|Domänenzauber|Hilfe, Segnen, Wunden heilen und Teilweise Genesung sind immer vorbereitet.
3|Leben bewahren|Göttliche Kraft: Verteile fünfmal deine Klerikerstufe an TP auf Verletzte in 9 m, höchstens bis zur Hälfte.
6|Gesegneter Heiler|Heilst du andere mit einem Zauberplatz, heilst du selbst 2 + Grad des Platzes.
17|Überragende Heilung|Heilwürfel zeigen immer ihren Höchstwert.`) },
      2014: { name: 'Domäne des Lebens', text: 'Heilung in ihrer reinsten Form.', features: lines(`
1|Schwere Rüstung|Du bist im Tragen schwerer Rüstung geübt.
1|Jünger des Lebens|Heilzauber ab Grad 1 heilen zusätzlich 2 + Grad des Zaubers.
2|Leben bewahren|Göttliche Kraft: Verteile fünfmal deine Klerikerstufe an TP auf Verletzte in 9 m, höchstens bis zur Hälfte.
6|Gesegneter Heiler|Heilst du andere, heilst du selbst 2 + Grad des Zaubers.
8|Göttlicher Schlag|Einmal je Zug +1W8 strahlender Schaden mit einer Waffe, ab Stufe 14 2W8.
17|Überragende Heilung|Heilwürfel zeigen immer ihren Höchstwert.`) },
    },
    resources: [{ id: 'goettliche-kraft', name: 'Göttliche Kraft fokussieren', max: (l, _m, ed) => (ed === '2024' ? steps(l, [2, 2], [6, 3], [18, 4]) : steps(l, [2, 1], [6, 2], [18, 3])), per: (_l, ed) => (ed === '2024' ? 'lang' : 'kurz'), oneOnShort: in24 }],
    packs: {
      2024: [pack('Schild und Streitkolben', 7, '*Kettenhemd, *Schild, *Streitkolben, Heiliges Symbol, Priesterausrüstung'), pack('Nur Gold', 110, '')],
      2014: [pack('Schild und Streitkolben', 0, '*Schuppenpanzer, *Schild, *Streitkolben, Leichte Armbrust, 20 Bolzen, Heiliges Symbol, Priesterausrüstung'), pack('Nur Gold', 125, '')],
    },
    quick: { species: 'zwerg', species2014: 'huegelzwerg', background: 'akolyth', plus: ['wis', 'cha'], skills: ['heilkunde', 'ueberzeugen'], cantrips: ['Heilige Flamme', 'Licht', 'Göttliche Führung'], spells: ['Segnen', 'Wunden heilen', 'Lenkendes Geschoss', 'Schild des Glaubens'] },
  },
  {
    id: 'druide', name: 'Druide', en: 'druid', hitDie: 8, difficulty: 3, primary: ['wis'], saves: ['int', 'wis'], skillCount: 2,
    motto: 'Die Natur hört auf dich, und du kannst dich in Tiere verwandeln.', play: 'Trickreich: Du bist Zauberin, Heilerin und Wolf in einer Figur.',
    skills: ['arkane-kunde', 'mit-tieren-umgehen', 'motiv-erkennen', 'heilkunde', 'naturkunde', 'wahrnehmung', 'religion', 'ueberleben'],
    armor: ['leicht', 'schild'], armor2014: ['leicht', 'mittel', 'schild'], weapons: 'einfach', weapons2014: 'knueppel dolch wurfpfeil wurfspeer streitkolben kampfstab krummsaebel sichel schleuder speer', tools: 'Kräuterkundeausrüstung', asi: ASI, subclassLevel: { 2024: 3, 2014: 2 }, array: [8, 12, 14, 13, 15, 10],
    caster: { kind: 'voll', ability: 'wis', cantrips: cantrips(2), prepared: (l, m, ed) => (ed === '2024' ? at(PREP_FULL, l) : Math.max(1, l + m.wis)) },
    features: {
      2024: lines(`
1|Zauberwirken|Du wirkst Druidenzauber mit Weisheit. Mit Tieren sprechen ist immer vorbereitet.
1|Druidisch|Du kennst die Geheimsprache der Druiden und hinterlässt verborgene Zeichen.
1|Urtümliche Ordnung|Magier: ein Zaubertrick mehr und besser in Arkaner Kunde und Naturkunde. Oder Hüter: Kriegswaffen und mittlere Rüstung.
2|Wilde Gestalt|Bonusaktion: Verwandle dich in ein bekanntes Tier und bekomme temporäre TP gleich deiner Druidenstufe.
2|Wilder Gefährte|Setze einen Zauberplatz oder eine Wilde Gestalt ein und rufe einen Vertrauten.
5|Wildes Wiedererstarken|Tausche einmal je Zug einen Zauberplatz gegen eine Wilde Gestalt, einmal je langer Rast auch umgekehrt.
7|Elementare Wut|Zaubertricks machen mehr Schaden (+WEI), oder einmal je Zug +1W8 Schaden mit Waffe oder Tiergestalt.
15|Verbesserte elementare Wut|Zaubertricks reichen 90 m weiter, oder der Bonusschaden steigt auf 2W8.
18|Tierzauber|In Tiergestalt darfst du zaubern, wenn kein teures Material nötig ist.
20|Erzdruide|Beim Initiativewurf bekommst du eine Wilde Gestalt zurück, wenn keine übrig ist. Du alterst zehnmal langsamer.`),
      2014: lines(`
1|Druidisch|Du kennst die Geheimsprache der Druiden.
1|Zauberwirken|Du wirkst Druidenzauber mit Weisheit.
2|Wilde Gestalt|Aktion: Verwandle dich zweimal je kurzer Rast in ein Tier, das du gesehen hast (bis HG 1/4, später mehr).
4|Bessere Wilde Gestalt|Tiere bis HG 1/2, auch mit Schwimmbewegung.
8|Bessere Wilde Gestalt|Tiere bis HG 1, auch mit Flugbewegung.
18|Zeitloser Körper|Du alterst zehnmal langsamer.
18|Tierzauber|In Tiergestalt darfst du Gesten und Worte der Zauber ausführen.
20|Erzdruide|Wilde Gestalt ohne Begrenzung. Worte, Gesten und einfaches Material kannst du weglassen.`),
    },
    subclass: {
      2024: { name: 'Zirkel des Landes', text: 'Die Kraft einer Landschaft fließt durch dich.', features: lines(`
3|Zirkelzauber|Wähle nach jeder langen Rast ein Land (trocken, polar, gemäßigt, tropisch). Seine Zauber sind vorbereitet.
3|Hilfe des Landes|Wilde Gestalt ausgeben: In 3 m Umkreis nehmen Feinde 2W6 nekrotischen Schaden (KON halbiert), eine Kreatur heilt 2W6.
6|Natürliche Erholung|Einmal je langer Rast: ein Zirkelzauber ohne Platz und bei einer kurzen Rast einige Zauberplätze zurück.
10|Schutz der Natur|Immun gegen Vergiftet und Resistenz passend zu deinem Land.
14|Zuflucht der Natur|Wilde Gestalt ausgeben: Geisterbäume geben halbe Deckung und deine Resistenz an Verbündete.`) },
      2014: { name: 'Zirkel des Landes', text: 'Die Kraft einer Landschaft fließt durch dich.', features: lines(`
2|Zusätzlicher Zaubertrick|Ein weiterer Druiden-Zaubertrick.
2|Natürliche Erholung|Einmal am Tag bei einer kurzen Rast: Zauberplätze bis zur halben Druidenstufe zurück.
3|Zirkelzauber|Zauber deiner Landschaft sind immer vorbereitet.
6|Tritt des Landes|Natürliches schwieriges Gelände kostet keine zusätzliche Bewegung.
10|Schutz der Natur|Immun gegen Gift und Krankheit, Elementare und Feen können dich nicht bezaubern oder verängstigen.
14|Zuflucht der Natur|Tiere und Pflanzen brauchen einen WEI-Rettungswurf, um dich anzugreifen.`) },
    },
    resources: [{ id: 'wilde-gestalt', name: 'Wilde Gestalt', max: (l, _m, ed) => (ed === '2024' ? steps(l, [2, 2], [6, 3], [17, 4]) : l >= 20 ? 99 : steps(l, [2, 2])), per: (_l, ed) => (ed === '2024' ? 'lang' : 'kurz'), oneOnShort: in24 }],
    packs: {
      2024: [pack('Hüterin des Waldes', 9, '*Lederrüstung, *Schild, *Sichel, Kampfstab, Entdeckerausrüstung, Kräuterkundeausrüstung'), pack('Nur Gold', 50, '')],
      2014: [pack('Hüterin des Waldes', 0, '*Lederrüstung, *Schild, *Krummsäbel, Druidischer Fokus, Entdeckerausrüstung'), pack('Nur Gold', 50, '')],
    },
    quick: { species: 'elf', species2014: 'hochelf', background: 'gelehrter', plus: ['wis', 'con'], skills: ['naturkunde', 'wahrnehmung'], cantrips: ['Druidenkunst', 'Flammen erzeugen'], spells: ['Verstricken', 'Heilendes Wort', 'Gute Beeren', 'Donnerwoge'] },
  },
  {
    id: 'kaempfer', name: 'Kämpfer', en: 'fighter', hitDie: 10, difficulty: 1, primary: ['str', 'dex'], saves: ['str', 'con'], skillCount: 2,
    motto: 'Du beherrschst jede Waffe und jede Rüstung und verlierst nie die Übersicht.', play: 'Klar und verlässlich: ideal für die erste Figur.',
    skills: ['akrobatik', 'mit-tieren-umgehen', 'athletik', 'geschichte', 'motiv-erkennen', 'einschuechtern', 'ueberzeugen', 'wahrnehmung', 'ueberleben'],
    armor: ['leicht', 'mittel', 'schwer', 'schild'], weapons: 'einfach krieg', asi: [4, 6, 8, 12, 14, 16, 19], subclassLevel: { 2024: 3, 2014: 3 }, array: [15, 14, 13, 8, 10, 12],
    features: {
      2024: lines(`
1|Kampfstil|Ein Kampfstil-Talent deiner Wahl, zum Beispiel Verteidigung oder Bogenschießen.
1|Durchschnaufen|Bonusaktion: Heile 1W10 + deine Kämpferstufe.
1|Waffenmeisterschaft|Du nutzt die Meisterschaftseigenschaft von drei Waffenarten, später von mehr.
2|Tatendrang|Einmal je Rast: eine zusätzliche Aktion in deinem Zug (nicht für Magie).
2|Taktischer Verstand|Misslingt eine Attributsprobe, gib ein Durchschnaufen aus und addiere 1W10.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
5|Taktischer Schritt|Beim Durchschnaufen bewegst du dich bis zur halben Bewegung ohne Gelegenheitsangriffe.
9|Unbeugsam|Wiederhole einen misslungenen Rettungswurf mit Bonus gleich deiner Kämpferstufe.
9|Taktischer Meister|Tausche die Meisterschaft deiner Waffe gegen Stoßen, Entkräften oder Verlangsamen.
11|Zwei zusätzliche Angriffe|Drei Angriffe statt einem.
13|Studierte Angriffe|Verfehlst du eine Kreatur, hast du Vorteil auf den nächsten Angriff gegen sie.
20|Drei zusätzliche Angriffe|Vier Angriffe statt einem.`),
      2014: lines(`
1|Kampfstil|Bogenschießen, Verteidigung, Duellieren, Kampf mit großen Waffen, Schutz oder Zweiwaffenkampf.
1|Durchschnaufen|Bonusaktion, einmal je Rast: Heile 1W10 + deine Kämpferstufe.
2|Tatendrang|Einmal je Rast: eine zusätzliche Aktion in deinem Zug.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
9|Unbeugsam|Wiederhole einen misslungenen Rettungswurf.
11|Zwei zusätzliche Angriffe|Drei Angriffe statt einem.
20|Drei zusätzliche Angriffe|Vier Angriffe statt einem.`),
    },
    subclass: {
      2024: { name: 'Champion', text: 'Reine Körperkraft, perfekt geübt.', features: lines(`
3|Verbesserter kritischer Treffer|Waffenangriffe sind schon bei 19 und 20 kritisch.
3|Bemerkenswerter Athlet|Vorteil auf Initiative und Athletik. Nach einem kritischen Treffer bewegst du dich bis zur halben Bewegung.
7|Weiterer Kampfstil|Noch ein Kampfstil-Talent.
10|Heldenhafter Krieger|Hast du im Kampf zu Beginn deines Zuges keine heroische Inspiration, bekommst du sie.
15|Überlegener kritischer Treffer|Waffenangriffe sind schon ab 18 kritisch.
18|Überlebenskünstler|Vorteil auf Todesrettungswürfe. Bist du schwer verletzt, heilst du zu Beginn deines Zuges 5 + KON.`) },
      2014: { name: 'Champion', text: 'Reine Körperkraft, perfekt geübt.', features: lines(`
3|Verbesserter kritischer Treffer|Waffenangriffe sind schon bei 19 und 20 kritisch.
7|Bemerkenswerter Athlet|Halber Übungsbonus auf STR-, GES- und KON-Proben ohne Übung, weitere Sprünge.
10|Weiterer Kampfstil|Noch ein Kampfstil.
15|Überlegener kritischer Treffer|Waffenangriffe sind schon ab 18 kritisch.
18|Überlebenskünstler|Mit höchstens halben TP heilst du zu Beginn deines Zuges 5 + KON.`) },
    },
    resources: [
      { id: 'durchschnaufen', name: 'Durchschnaufen', max: (l, _m, ed) => (ed === '2024' ? steps(l, [1, 2], [4, 3], [10, 4]) : 1), per: (_l, ed) => (ed === '2024' ? 'lang' : 'kurz'), oneOnShort: in24, dice: (l) => `1d10+${l}` },
      { id: 'tatendrang', name: 'Tatendrang', max: (l) => steps(l, [2, 1], [17, 2]), per: short },
      { id: 'unbeugsam', name: 'Unbeugsam', max: (l) => steps(l, [9, 1], [13, 2], [17, 3]), per: long },
    ],
    packs: {
      2024: [pack('Schwere Rüstung', 4, '*Kettenrüstung, *Zweihandschwert, Flegel, 8 Wurfspeer, Gewölbeforscherausrüstung'), pack('Bogen und Klinge', 11, '*Beschlagene Lederrüstung, *Krummsäbel, *Kurzschwert, *Langbogen, 20 Pfeile, Köcher, Gewölbeforscherausrüstung'), pack('Nur Gold', 155, '')],
      2014: [pack('Schwert und Schild', 0, '*Kettenrüstung, *Langschwert, *Schild, Leichte Armbrust, 20 Bolzen, Gewölbeforscherausrüstung'), pack('Bogen und Klinge', 0, '*Lederrüstung, *Langbogen, 20 Pfeile, *Kurzschwert, Kurzschwert, Gewölbeforscherausrüstung'), pack('Nur Gold', 125, '')],
    },
    quick: { species: 'mensch', species2014: 'mensch-2014', background: 'soldat', plus: ['str', 'con'], skills: ['wahrnehmung', 'ueberleben'], cantrips: [], spells: [] },
  },
  {
    id: 'moench', name: 'Mönch', en: 'monk', hitDie: 8, difficulty: 2, primary: ['dex', 'wis'], saves: ['str', 'dex'], skillCount: 2,
    motto: 'Dein Körper ist deine Waffe: schnell, beweglich, kaum zu fassen.', play: 'Flink: viele Schläge, viel Bewegung, wenig Ausrüstung.',
    skills: ['akrobatik', 'athletik', 'geschichte', 'motiv-erkennen', 'religion', 'heimlichkeit'],
    armor: [], weapons: 'einfach krieg-leicht', weapons2014: 'einfach kurzschwert', tools: 'Ein Handwerkszeug oder Musikinstrument', asi: ASI, subclassLevel: { 2024: 3, 2014: 3 }, array: [12, 15, 13, 10, 14, 8],
    features: {
      2024: lines(`
1|Kampfkunst|Ohne Rüstung nutzt du für Mönchswaffen und waffenlose Schläge Geschicklichkeit und deinen Kampfkunstwürfel. Bonusaktion: ein waffenloser Schlag.
1|Ungerüstete Verteidigung|Ohne Rüstung und Schild beträgt deine RK 10 + GES + WEI.
2|Fokus des Mönchs|Fokuspunkte für Schlaghagel (zwei Schläge), Geduldige Verteidigung (Ausweichen) und Schritt des Windes (Spurt und Rückzug).
2|Ungerüstete Bewegung|3 m mehr Bewegung ohne Rüstung und Schild, später bis zu 9 m.
2|Unheimlicher Stoffwechsel|Einmal je langer Rast beim Initiativewurf: alle Fokuspunkte zurück und etwas Heilung.
3|Angriffe ablenken|Reaktion: Verringere Schaden eines Treffers um 1W10 + GES + Mönchsstufe. Bei 0 kannst du ihn zurückwerfen.
4|Sanfter Fall|Reaktion: Verringere Fallschaden um das Fünffache deiner Stufe.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
5|Betäubender Schlag|Einmal je Zug nach einem Treffer 1 Fokuspunkt: Das Ziel macht einen KON-Rettungswurf oder ist betäubt.
6|Bestärkte Schläge|Waffenlose Schläge dürfen Energieschaden machen.
7|Entrinnen|GES-Rettungswurf gegen Flächenschaden: geschafft kein Schaden, misslungen nur die Hälfte.
9|Akrobatische Bewegung|Du läufst in deinem Zug über Wände und Wasser.
10|Erhöhter Fokus|Schlaghagel gibt drei Schläge, Geduldige Verteidigung temporäre TP, Schritt des Windes nimmt jemanden mit.
10|Selbstheilung|Am Ende deines Zuges beendest du Bezaubert, Verängstigt oder Vergiftet bei dir.
13|Energie ablenken|Angriffe ablenken wirkt gegen jede Schadensart.
14|Disziplinierter Überlebender|Du bist in allen Rettungswürfen geübt und darfst für 1 Fokuspunkt wiederholen.
15|Vollkommener Fokus|Beim Initiativewurf hast du mindestens 4 Fokuspunkte.
18|Überlegene Verteidigung|3 Fokuspunkte: 1 Minute Resistenz gegen fast jeden Schaden.
20|Körper und Geist|Geschicklichkeit und Weisheit steigen um 4, höchstens auf 25.`),
      2014: lines(`
1|Ungerüstete Verteidigung|Ohne Rüstung und Schild beträgt deine RK 10 + GES + WEI.
1|Kampfkunst|Ohne Rüstung nutzt du für Mönchswaffen und waffenlose Schläge Geschicklichkeit und deinen Kampfkunstwürfel. Bonusaktion: ein waffenloser Schlag.
2|Ki|Ki-Punkte für Schlaghagel, Geduldige Verteidigung und Schritt des Windes.
2|Ungerüstete Bewegung|3 m mehr Bewegung ohne Rüstung und Schild, später bis zu 9 m.
3|Geschosse abwehren|Reaktion: Verringere Fernkampfschaden um 1W10 + GES + Mönchsstufe.
4|Sanfter Fall|Reaktion: Verringere Fallschaden um das Fünffache deiner Stufe.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
5|Betäubender Schlag|Nach einem Nahkampftreffer 1 Ki: Das Ziel macht einen KON-Rettungswurf oder ist betäubt.
6|Ki-verstärkte Schläge|Waffenlose Schläge gelten als magisch.
7|Entrinnen|GES-Rettungswurf gegen Flächenschaden: geschafft kein Schaden, misslungen nur die Hälfte.
7|Ruhiger Geist|Aktion: Beende Bezaubert oder Verängstigt bei dir.
9|Bessere ungerüstete Bewegung|Du läufst in deinem Zug über Wände und Wasser.
10|Reinheit des Körpers|Immun gegen Krankheit und Gift.
13|Zunge der Sonne und des Mondes|Du verstehst alle gesprochenen Sprachen.
14|Diamantseele|Du bist in allen Rettungswürfen geübt und darfst für 1 Ki wiederholen.
15|Zeitloser Körper|Du leidest nicht mehr am Alter und brauchst weder Essen noch Wasser.
18|Leerer Körper|4 Ki: 1 Minute unsichtbar und resistent gegen fast jeden Schaden.
20|Vollendung|Hast du beim Initiativewurf kein Ki, bekommst du 4 zurück.`),
    },
    subclass: {
      2024: { name: 'Krieger der offenen Hand', text: 'Meisterschaft im waffenlosen Kampf.', features: lines(`
3|Technik der offenen Hand|Schläge des Schlaghagels werfen um, stoßen 4,5 m weg oder verhindern Gelegenheitsangriffe.
6|Unversehrtheit des Körpers|Bonusaktion: Heile dich um einen Kampfkunstwürfel + WEI.
11|Flinker Schritt|Nach jeder anderen Bonusaktion nutzt du sofort auch Schritt des Windes.
17|Bebende Hand|4 Fokuspunkte: Tödliche Schwingungen im Ziel, die du später auslöst (10W12, KON halbiert).`) },
      2014: { name: 'Weg der offenen Hand', text: 'Meisterschaft im waffenlosen Kampf.', features: lines(`
3|Technik der offenen Hand|Schläge des Schlaghagels werfen um, stoßen 4,5 m weg oder verhindern Reaktionen.
6|Unversehrtheit des Körpers|Aktion, einmal je langer Rast: Heile das Dreifache deiner Mönchsstufe.
11|Ruhe|Nach jeder langen Rast wirkt Zuflucht auf dich.
17|Bebende Hand|3 Ki: Tödliche Schwingungen im Ziel, die du später auslöst.`) },
    },
    resources: [{ id: 'fokus', name: 'Fokuspunkte', max: (l) => (l >= 2 ? l : 0), per: short }],
    packs: {
      2024: [pack('Wanderer', 11, '*Speer, 5 Dolch, Musikinstrument, Entdeckerausrüstung'), pack('Nur Gold', 50, '')],
      2014: [pack('Wanderer', 0, '*Kurzschwert, 10 Wurfpfeil, Entdeckerausrüstung'), pack('Nur Gold', 12, '')],
    },
    quick: { species: 'mensch', species2014: 'mensch-2014', background: 'krimineller', plus: ['dex', 'con'], skills: ['akrobatik', 'motiv-erkennen'], cantrips: [], spells: [] },
  },
  {
    id: 'paladin', name: 'Paladin', en: 'paladin', hitDie: 10, difficulty: 2, primary: ['str', 'cha'], saves: ['wis', 'cha'], skillCount: 2,
    motto: 'Ein heiliger Schwur gibt dir Kraft: Du schützt, heilst und schlägst hart zu.', play: 'Stark in allem: schwere Rüstung, Heilung und Zauber.',
    skills: ['athletik', 'motiv-erkennen', 'einschuechtern', 'heilkunde', 'ueberzeugen', 'religion'],
    armor: ['leicht', 'mittel', 'schwer', 'schild'], weapons: 'einfach krieg', asi: ASI, subclassLevel: { 2024: 3, 2014: 3 }, array: [15, 10, 13, 8, 12, 14],
    caster: { kind: 'halb', ability: 'cha', cantrips: () => 0, prepared: (l, m, ed) => (ed === '2024' ? at(PREP_HALF, l) : l < 2 ? 0 : Math.max(1, Math.floor(l / 2) + m.cha)) },
    features: {
      2024: lines(`
1|Handauflegen|Bonusaktion: Verteile TP aus einem Vorrat von 5 mal Paladinstufe. 5 Punkte heilen Vergiftet.
1|Zauberwirken|Du wirkst Paladinzauber mit Charisma.
1|Waffenmeisterschaft|Du nutzt die Meisterschaftseigenschaft von zwei Waffenarten.
2|Kampfstil|Ein Kampfstil-Talent oder zwei Kleriker-Zaubertricks.
2|Niederstrecken des Paladins|Göttliches Niederstrecken ist immer vorbereitet, einmal je langer Rast ohne Zauberplatz.
3|Göttliche Kraft fokussieren|Göttliches Gespür: 10 Minuten lang spürst du Himmlische, Unholde und Untote in 18 m.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
5|Treues Ross|Reittier finden ist immer vorbereitet, einmal je langer Rast ohne Zauberplatz.
6|Aura des Schutzes|Du und Verbündete in 3 m addieren deinen CHA-Modifikator auf Rettungswürfe.
9|Feinde bannen|Göttliche Kraft: Mehrere Gegner in 18 m sind nach misslungenem WEI-Rettungswurf verängstigt.
10|Aura des Mutes|Du und Verbündete in der Aura sind gegen Verängstigt immun.
11|Strahlende Schläge|Nahkampftreffer machen +1W8 strahlenden Schaden.
14|Wiederherstellende Berührung|Handauflegen beendet auch andere Zustände.
18|Größere Aura|Deine Aura reicht 9 m weit.`),
      2014: lines(`
1|Göttliches Gespür|Aktion: Du spürst Himmlische, Unholde und Untote in 18 m.
1|Handauflegen|Aktion: Verteile TP aus einem Vorrat von 5 mal Paladinstufe.
2|Kampfstil|Verteidigung, Duellieren, Kampf mit großen Waffen oder Schutz.
2|Zauberwirken|Du wirkst Paladinzauber mit Charisma.
2|Göttliches Niederstrecken|Nach einem Nahkampftreffer einen Zauberplatz ausgeben: 2W8 strahlender Schaden, +1W8 je Grad über 1.
3|Göttliche Gesundheit|Immun gegen Krankheiten.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
6|Aura des Schutzes|Du und Verbündete in 3 m addieren deinen CHA-Modifikator auf Rettungswürfe.
10|Aura des Mutes|Du und Verbündete in 3 m können nicht verängstigt werden.
11|Verbessertes göttliches Niederstrecken|Jeder Nahkampftreffer macht +1W8 strahlenden Schaden.
14|Reinigende Berührung|Aktion: Beende einen Zauber auf dir oder einer willigen Kreatur.
18|Größere Auren|Deine Auren reichen 9 m weit.`),
    },
    subclass: {
      2024: { name: 'Schwur der Hingabe', text: 'Ehre, Mut und Mitgefühl.', features: lines(`
3|Schwurzauber|Schutz vor Gut und Böse und Schild des Glaubens sind immer vorbereitet.
3|Heilige Waffe|Göttliche Kraft: 10 Minuten lang addierst du CHA auf Angriffe mit einer Nahkampfwaffe, die hell leuchtet.
7|Aura der Hingabe|Du und Verbündete in der Aura sind gegen Bezaubert immun.
15|Niederstrecken des Schutzes|Nach Göttlichem Niederstrecken haben alle in deiner Aura halbe Deckung.
20|Heiliger Nimbus|10 Minuten lang strahlst du: Schaden für Feinde in der Aura, Vorteil gegen Unholde und Untote.`) },
      2014: { name: 'Schwur der Hingabe', text: 'Ehre, Mut und Mitgefühl.', features: lines(`
3|Schwurzauber|Schutz vor Gut und Böse und Zuflucht sind immer vorbereitet.
3|Heilige Waffe|Göttliche Kraft: 1 Minute lang addierst du CHA auf Angriffe mit einer Waffe, die hell leuchtet.
3|Unheilige vertreiben|Göttliche Kraft: Unholde und Untote in 9 m fliehen nach misslungenem WEI-Rettungswurf.
7|Aura der Hingabe|Du und Verbündete in 3 m können nicht bezaubert werden.
15|Reinheit des Geistes|Schutz vor Gut und Böse wirkt immer auf dich.
20|Heiliger Nimbus|1 Minute lang strahlst du: 10 Schaden für Feinde in 9 m, Vorteil gegen Zauber von Unholden und Untoten.`) },
    },
    resources: [
      { id: 'handauflegen', name: 'Handauflegen', max: (l) => l * 5, per: long },
      { id: 'goettliche-kraft', name: 'Göttliche Kraft fokussieren', max: (l, _m, ed) => (ed === '2024' ? steps(l, [3, 2], [11, 3]) : steps(l, [3, 1])), per: (_l, ed) => (ed === '2024' ? 'lang' : 'kurz'), oneOnShort: in24 },
      { id: 'goettliches-gespuer', name: 'Göttliches Gespür', max: (_l, m, ed) => (ed === '2014' ? Math.max(1, 1 + m.cha) : 0), per: long },
    ],
    packs: {
      2024: [pack('Schwert und Schild', 9, '*Kettenrüstung, *Schild, *Langschwert, 6 Wurfspeer, Heiliges Symbol, Priesterausrüstung'), pack('Nur Gold', 150, '')],
      2014: [pack('Schwert und Schild', 0, '*Kettenrüstung, *Schild, *Langschwert, 5 Wurfspeer, Heiliges Symbol, Priesterausrüstung'), pack('Nur Gold', 125, '')],
    },
    quick: { species: 'drachenbluetige', species2014: 'drachenbluetige-2014', background: 'soldat', plus: ['str', 'con'], skills: ['ueberzeugen', 'religion'], cantrips: [], spells: ['Segnen', 'Schild des Glaubens'] },
  },
  {
    id: 'waldlaeufer', name: 'Waldläufer', en: 'ranger', hitDie: 10, difficulty: 2, primary: ['dex', 'wis'], saves: ['str', 'dex'], skillCount: 3,
    motto: 'Du liest Spuren, triffst aus der Ferne und findest immer einen Weg.', play: 'Beweglich: mit dem Bogen, mit zwei Klingen und ein wenig Naturmagie.',
    skills: ['mit-tieren-umgehen', 'athletik', 'motiv-erkennen', 'nachforschungen', 'naturkunde', 'wahrnehmung', 'heimlichkeit', 'ueberleben'],
    armor: ['leicht', 'mittel', 'schild'], weapons: 'einfach krieg', asi: ASI, subclassLevel: { 2024: 3, 2014: 3 }, array: [12, 15, 13, 8, 14, 10],
    caster: { kind: 'halb', ability: 'wis', cantrips: () => 0, prepared: (l, _m, ed) => at(ed === '2024' ? PREP_HALF : KNOWN_RANGER, l) },
    features: {
      2024: lines(`
1|Zauberwirken|Du wirkst Waldläuferzauber mit Weisheit.
1|Erzfeind|Zeichen des Jägers ist immer vorbereitet und mehrmals je langer Rast ohne Zauberplatz nutzbar.
1|Waffenmeisterschaft|Du nutzt die Meisterschaftseigenschaft von zwei Waffenarten.
2|Geschickter Erkunder|Expertise in einer Fertigkeit und zwei weitere Sprachen.
2|Kampfstil|Ein Kampfstil-Talent oder zwei Druiden-Zaubertricks.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
6|Umherstreifen|3 m mehr Bewegung ohne schwere Rüstung, Klettern und Schwimmen in voller Geschwindigkeit.
9|Expertise|Doppelter Übungsbonus auf zwei weitere Fertigkeiten.
10|Unermüdlich|Aktion: 1W8 + WEI temporäre TP. Kurze Rasten senken deine Erschöpfung um 1.
13|Unerbittlicher Jäger|Schaden bricht deine Konzentration auf Zeichen des Jägers nicht mehr.
14|Schleier der Natur|Bonusaktion: Bis zum Ende deines nächsten Zuges unsichtbar.
17|Präziser Jäger|Vorteil auf Angriffe gegen das Ziel deines Zeichens des Jägers.
18|Wilde Sinne|Blindsicht 9 m.
20|Feindtöter|Zeichen des Jägers macht W10 statt W6.`),
      2014: lines(`
1|Erzfeind|Vorteil beim Aufspüren und Wissen über eine Art von Kreaturen. Dazu eine ihrer Sprachen.
1|Naturforscher|In deinem Lieblingsgelände reist und suchst du besser und verirrst dich nicht.
2|Kampfstil|Bogenschießen, Verteidigung, Duellieren oder Zweiwaffenkampf.
2|Zauberwirken|Du wirkst Waldläuferzauber mit Weisheit.
3|Urtümliches Gespür|Zauberplatz ausgeben: Spüre besondere Kreaturen im weiten Umkreis.
5|Zusätzlicher Angriff|Zwei Angriffe statt einem.
8|Tritt des Landes|Natürliches schwieriges Gelände kostet keine zusätzliche Bewegung.
10|Vor aller Augen verstecken|Mit Tarnung +10 auf Heimlichkeit, solange du stillhältst.
14|Verschwinden|Verstecken als Bonusaktion, du hinterlässt keine Spuren.
18|Wilde Sinne|Unsichtbare Gegner geben dir keinen Nachteil.
20|Feindtöter|Einmal je Zug WEI auf Angriff oder Schaden gegen deinen Erzfeind.`),
    },
    subclass: {
      2024: { name: 'Jäger', text: 'Du kennst die Schwächen deiner Beute.', features: lines(`
3|Wissen des Jägers|Du kennst Immunitäten, Resistenzen und Anfälligkeiten des Ziels deines Zeichens.
3|Beute des Jägers|Kolosstöter: +1W8 gegen Verletzte. Oder Hordenbrecher: ein zusätzlicher Angriff auf ein zweites Ziel.
7|Defensive Taktiken|Gelegenheitsangriffe gegen dich haben Nachteil, oder Mehrfachangriffe treffen dich schlechter.
11|Überlegene Beute des Jägers|Einmal je Zug trifft der Schaden des Zeichens auch ein zweites Ziel in 9 m.
15|Überlegene Verteidigung des Jägers|Reaktion: Resistenz gegen eine Schadensart bis zum Ende des Zuges.`) },
      2014: { name: 'Jäger', text: 'Du kennst die Schwächen deiner Beute.', features: lines(`
3|Beute des Jägers|Kolosstöter, Riesentöter oder Hordenbrecher.
7|Defensive Taktiken|Schutz vor Horden, vor Mehrfachangriffen oder vor Angst.
11|Mehrfachangriff|Salve auf alle in 3 m Umkreis oder Wirbelangriff um dich herum.
15|Überlegene Verteidigung des Jägers|Entrinnen, Gegen den Strom oder Unglaubliches Ausweichen.`) },
    },
    resources: [{ id: 'erzfeind', name: 'Zeichen des Jägers (frei)', max: (l, _m, ed) => (ed === '2024' ? steps(l, [1, 2], [5, 3], [9, 4], [13, 5], [17, 6]) : 0), per: long }],
    packs: {
      2024: [pack('Bogen und zwei Klingen', 7, '*Beschlagene Lederrüstung, *Krummsäbel, *Kurzschwert, *Langbogen, 20 Pfeile, Köcher, Druidischer Fokus, Entdeckerausrüstung'), pack('Nur Gold', 150, '')],
      2014: [pack('Bogen und zwei Klingen', 0, '*Lederrüstung, *Kurzschwert, Kurzschwert, *Langbogen, 20 Pfeile, Köcher, Entdeckerausrüstung'), pack('Nur Gold', 125, '')],
    },
    quick: { species: 'elf', species2014: 'hochelf', background: 'soldat', plus: ['dex', 'con'], skills: ['wahrnehmung', 'heimlichkeit', 'ueberleben'], cantrips: [], spells: ['Zeichen des Jägers', 'Wunden heilen'] },
  },
  {
    id: 'schurke', name: 'Schurke', en: 'rogue', hitDie: 8, difficulty: 1, primary: ['dex'], saves: ['dex', 'int'], skillCount: 4,
    motto: 'Du schleichst, öffnest Schlösser und triffst genau dort, wo es wehtut.', play: 'Schlau und leise: viele Fertigkeiten, ein großer Treffer je Zug.',
    skills: ['akrobatik', 'athletik', 'taeuschen', 'motiv-erkennen', 'einschuechtern', 'nachforschungen', 'wahrnehmung', 'ueberzeugen', 'fingerfertigkeit', 'heimlichkeit'],
    armor: ['leicht'], weapons: 'einfach krieg-leicht krieg-finesse', weapons2014: 'einfach handarmbrust langschwert rapier kurzschwert', tools: 'Diebeswerkzeug', asi: [4, 8, 10, 12, 16, 19], subclassLevel: { 2024: 3, 2014: 3 }, array: [12, 15, 13, 14, 10, 8],
    features: {
      2024: lines(`
1|Expertise|Doppelter Übungsbonus auf zwei Fertigkeiten.
1|Hinterhältiger Angriff|Einmal je Zug Zusatzschaden in W6, wenn du Vorteil hast oder ein Verbündeter neben dem Ziel steht. Nur mit Finesse- oder Fernkampfwaffe.
1|Diebessprache|Geheime Zeichen und Worte der Unterwelt, dazu eine weitere Sprache.
1|Waffenmeisterschaft|Du nutzt die Meisterschaftseigenschaft von zwei Waffenarten.
2|Raffinierte Aktion|Bonusaktion: Spurt, Rückzug oder Verstecken.
3|Ruhige Hand|Bonusaktion ohne Bewegung: Vorteil auf deinen nächsten Angriff.
5|Raffinierter Schlag|Gib Würfel des hinterhältigen Angriffs für Gift, Beinstellen oder Rückzug aus.
5|Unglaubliches Ausweichen|Reaktion: Halbiere den Schaden eines Treffers.
6|Expertise|Doppelter Übungsbonus auf zwei weitere Fertigkeiten.
7|Entrinnen|GES-Rettungswurf gegen Flächenschaden: geschafft kein Schaden, misslungen nur die Hälfte.
7|Verlässliches Talent|Bei geübten Fertigkeiten und Werkzeugen zählt eine 9 oder weniger als 10.
11|Verbesserter raffinierter Schlag|Zwei Wirkungen auf einmal.
14|Hinterlistige Schläge|Neue Wirkungen: Benommen, Bewusstlos, Blind.
15|Schlüpfriger Geist|Übung in WEI- und CHA-Rettungswürfen.
18|Schwer zu fassen|Kein Angriff hat Vorteil gegen dich, solange du nicht kampfunfähig bist.
20|Glückstreffer|Einmal je Rast: Mach aus einem misslungenen W20-Wurf eine 20.`),
      2014: lines(`
1|Expertise|Doppelter Übungsbonus auf zwei Fertigkeiten.
1|Hinterhältiger Angriff|Einmal je Zug Zusatzschaden in W6, wenn du Vorteil hast oder ein Verbündeter neben dem Ziel steht. Nur mit Finesse- oder Fernkampfwaffe.
1|Diebessprache|Geheime Zeichen und Worte der Unterwelt.
2|Raffinierte Aktion|Bonusaktion: Spurt, Rückzug oder Verstecken.
5|Unglaubliches Ausweichen|Reaktion: Halbiere den Schaden eines Treffers.
6|Expertise|Doppelter Übungsbonus auf zwei weitere Fertigkeiten.
7|Entrinnen|GES-Rettungswurf gegen Flächenschaden: geschafft kein Schaden, misslungen nur die Hälfte.
11|Verlässliches Talent|Bei geübten Proben zählt eine 9 oder weniger als 10.
14|Blindgespür|Du bemerkst versteckte und unsichtbare Kreaturen in 3 m.
15|Schlüpfriger Geist|Übung in WEI-Rettungswürfen.
18|Schwer zu fassen|Kein Angriff hat Vorteil gegen dich, solange du nicht kampfunfähig bist.
20|Glückstreffer|Einmal je Rast: Mach aus einem Fehlschlag einen Treffer oder aus einer Probe eine 20.`),
    },
    subclass: {
      2024: { name: 'Dieb', text: 'Klettern, klauen, verschwinden.', features: lines(`
3|Schnelle Hände|Raffinierte Aktion auch für Fingerfertigkeit, Diebeswerkzeug und magische Gegenstände.
3|Fassadenkletterer|Klettern in voller Geschwindigkeit, Sprünge mit Geschicklichkeit.
9|Überragende Heimlichkeit|Ein Angriff aus dem Versteck verrät dich nicht, wenn du 1W6 des hinterhältigen Angriffs ausgibst.
13|Magische Gegenstände nutzen|Du stimmst dich auf vier Gegenstände ein und nutzt jede Schriftrolle.
17|Diebesreflexe|In der ersten Kampfrunde hast du zwei Züge.`) },
      2014: { name: 'Dieb', text: 'Klettern, klauen, verschwinden.', features: lines(`
3|Schnelle Hände|Raffinierte Aktion auch für Fingerfertigkeit, Diebeswerkzeug und Gegenstände.
3|Fassadenkletterer|Klettern kostet keine zusätzliche Bewegung, Sprünge reichen weiter.
9|Überragende Heimlichkeit|Vorteil auf Heimlichkeit, wenn du dich höchstens halb so weit bewegst.
13|Magische Gegenstände nutzen|Du ignorierst Klassen-, Volks- und Stufenvorgaben magischer Gegenstände.
17|Diebesreflexe|In der ersten Kampfrunde hast du zwei Züge.`) },
    },
    resources: [{ id: 'glueckstreffer', name: 'Glückstreffer', max: (l) => (l >= 20 ? 1 : 0), per: short }],
    packs: {
      2024: [pack('Schatten der Gasse', 8, '*Lederrüstung, *Kurzschwert, *2 Dolch, *Kurzbogen, 20 Pfeile, Köcher, Diebeswerkzeug, Einbrecherausrüstung'), pack('Nur Gold', 100, '')],
      2014: [pack('Schatten der Gasse', 0, '*Lederrüstung, *Rapier, 2 Dolch, *Kurzbogen, 20 Pfeile, Diebeswerkzeug, Einbrecherausrüstung'), pack('Nur Gold', 100, '')],
    },
    quick: { species: 'halbling', species2014: 'leichtfuss-halbling', background: 'krimineller', plus: ['dex', 'int'], skills: ['akrobatik', 'nachforschungen', 'wahrnehmung', 'taeuschen'], cantrips: [], spells: [] },
  },
  {
    id: 'zauberer', name: 'Zauberer', en: 'sorcerer', hitDie: 6, difficulty: 2, primary: ['cha'], saves: ['con', 'cha'], skillCount: 2,
    motto: 'Magie steckt dir im Blut, und du verbiegst sie nach deinem Willen.', play: 'Explosiv: wenige Zauber, aber die mit voller Wucht.',
    skills: ['arkane-kunde', 'taeuschen', 'motiv-erkennen', 'einschuechtern', 'ueberzeugen', 'religion'],
    armor: [], weapons: 'einfach', weapons2014: 'dolch wurfpfeil schleuder kampfstab leichte-armbrust', asi: ASI, subclassLevel: { 2024: 3, 2014: 1 }, array: [10, 13, 14, 8, 12, 15],
    caster: { kind: 'voll', ability: 'cha', cantrips: cantrips(4), prepared: (l, _m, ed) => at(ed === '2024' ? PREP_SORCERER : KNOWN_SORCERER, l) },
    features: {
      2024: lines(`
1|Zauberwirken|Du wirkst Zaubererzauber mit Charisma. Ein arkaner Fokus hilft dir.
1|Angeborene Zauberei|Bonusaktion, 1 Minute: SG deiner Zauber +1 und Vorteil auf Zauberangriffe.
2|Quell der Magie|Zauberpunkte. Tausche sie gegen Zauberplätze und umgekehrt.
2|Metamagie|Zwei Arten, Zauber zu verändern, zum Beispiel beschleunigen oder auf zwei Ziele wirken.
5|Magische Wiederherstellung|Einmal je langer Rast bei einer kurzen Rast: Zauberpunkte bis zur halben Stufe zurück.
7|Verkörperte Zauberei|Angeborene Zauberei auch für 2 Zauberpunkte, dabei zwei Metamagien je Zauber.
10|Metamagie|Zwei weitere Arten.
17|Metamagie|Zwei weitere Arten.
20|Arkane Vollendung|Während der angeborenen Zauberei einmal je Zug eine Metamagie kostenlos.`),
      2014: lines(`
1|Zauberwirken|Du wirkst Zaubererzauber mit Charisma.
2|Quell der Magie|Zauberpunkte. Tausche sie gegen Zauberplätze und umgekehrt.
3|Metamagie|Zwei Arten, Zauber zu verändern.
10|Metamagie|Eine weitere Art.
17|Metamagie|Eine weitere Art.
20|Magische Wiederherstellung|Nach einer kurzen Rast 4 Zauberpunkte zurück.`),
    },
    subclass: {
      2024: { name: 'Drachenzauberei', text: 'Drachenmagie fließt in deinen Adern.', features: lines(`
3|Drachische Widerstandskraft|1 TP mehr je Zaubererstufe. Ohne Rüstung beträgt deine RK 10 + GES + CHA.
3|Drachenzauber|Farbkugel, Befehl und Drachenodem gehören zu den immer vorbereiteten Zaubern.
6|Elementare Verbundenheit|Wähle eine Schadensart: Resistenz und CHA auf den Schaden passender Zauber.
14|Drachenflügel|Bonusaktion: 1 Stunde lang fliegst du 18 m.
18|Drachengefährte|Einmal je langer Rast: Drachen beschwören ohne Zauberplatz.`) },
      2014: { name: 'Drachenblutlinie', text: 'Drachenmagie fließt in deinen Adern.', features: lines(`
1|Drachenahn|Wähle einen Drachen. Du sprichst Drakonisch, dein Übungsbonus zählt bei Drachen doppelt.
1|Drachische Widerstandskraft|1 TP mehr je Zaubererstufe. Ohne Rüstung beträgt deine RK 13 + GES.
6|Elementare Verbundenheit|CHA auf den Schaden passender Zauber, für 1 Zauberpunkt eine Stunde Resistenz.
14|Drachenflügel|Bonusaktion: Du bekommst Flügel und fliegst so schnell, wie du läufst.
18|Drachische Präsenz|5 Zauberpunkte: Aura aus Ehrfurcht oder Angst in 18 m.`) },
    },
    resources: [
      { id: 'zauberpunkte', name: 'Zauberpunkte', max: (l) => (l >= 2 ? l : 0), per: long },
      { id: 'angeborene-zauberei', name: 'Angeborene Zauberei', max: (_l, _m, ed) => (ed === '2024' ? 2 : 0), per: long },
    ],
    packs: {
      2024: [pack('Funkenträger', 28, '*Speer, 2 Dolch, Arkaner Fokus, Gewölbeforscherausrüstung'), pack('Nur Gold', 50, '')],
      2014: [pack('Funkenträger', 0, '*Leichte Armbrust, 20 Bolzen, 2 Dolch, Arkaner Fokus, Gewölbeforscherausrüstung'), pack('Nur Gold', 75, '')],
    },
    quick: { species: 'tiefling', species2014: 'tiefling-2014', background: 'akolyth', plus: ['cha', 'wis'], skills: ['arkane-kunde', 'ueberzeugen'], cantrips: ['Feuerpfeil', 'Kältestrahl', 'Magierhand', 'Licht'], spells: ['Brennende Hände', 'Schild'] },
  },
  {
    id: 'hexenmeister', name: 'Hexenmeister', en: 'warlock', hitDie: 8, difficulty: 2, primary: ['cha'], saves: ['wis', 'cha'], skillCount: 2,
    motto: 'Ein mächtiges Wesen hat dir Magie geliehen, und das hat seinen Preis.', play: 'Geheimnisvoll: wenige Zauberplätze, die nach jeder kurzen Rast zurückkommen.',
    skills: ['arkane-kunde', 'taeuschen', 'geschichte', 'einschuechtern', 'nachforschungen', 'naturkunde', 'religion'],
    armor: ['leicht'], weapons: 'einfach', asi: ASI, subclassLevel: { 2024: 3, 2014: 1 }, array: [8, 14, 13, 12, 10, 15],
    caster: { kind: 'pakt', ability: 'cha', cantrips: cantrips(2), prepared: (l) => at(PREP_WARLOCK, l) },
    features: {
      2024: lines(`
1|Schaurige Anrufungen|Dauerhafte Kräfte deines Patrons, zum Beispiel ein Pakt. Mit der Stufe werden es mehr.
1|Paktmagie|Deine Zauberplätze haben immer den höchsten Grad und kommen nach einer kurzen Rast zurück.
2|Magische Gerissenheit|Ritual von 1 Minute, einmal je langer Rast: die Hälfte der Paktplätze zurück.
9|Patron kontaktieren|Kontakt zu anderen Ebenen ist immer vorbereitet und einmal je langer Rast frei.
11|Mystisches Arkanum|Ein Zauber des 6. Grades, einmal je langer Rast ohne Platz.
13|Mystisches Arkanum|Ein Zauber des 7. Grades, einmal je langer Rast ohne Platz.
15|Mystisches Arkanum|Ein Zauber des 8. Grades, einmal je langer Rast ohne Platz.
17|Mystisches Arkanum|Ein Zauber des 9. Grades, einmal je langer Rast ohne Platz.
20|Schauriger Meister|Magische Gerissenheit gibt alle Paktplätze zurück.`),
      2014: lines(`
1|Paktmagie|Deine Zauberplätze haben immer den höchsten Grad und kommen nach einer kurzen Rast zurück.
2|Schaurige Anrufungen|Zwei dauerhafte Kräfte deines Patrons. Mit der Stufe werden es mehr.
3|Paktgabe|Pakt der Kette, der Klinge oder des Buches.
11|Mystisches Arkanum|Ein Zauber des 6. Grades, einmal je langer Rast ohne Platz.
13|Mystisches Arkanum|Ein Zauber des 7. Grades, einmal je langer Rast ohne Platz.
15|Mystisches Arkanum|Ein Zauber des 8. Grades, einmal je langer Rast ohne Platz.
17|Mystisches Arkanum|Ein Zauber des 9. Grades, einmal je langer Rast ohne Platz.
20|Schauriger Meister|Einmal je langer Rast: 1 Minute bitten, alle Paktplätze zurück.`),
    },
    subclass: {
      2024: { name: 'Unhold als Patron', text: 'Ein Wesen der niederen Ebenen steht hinter dir.', features: lines(`
3|Segen des Finsteren|Besiegst du einen Gegner, bekommst du temporäre TP in Höhe von CHA + Hexenmeisterstufe.
3|Unholdzauber|Brennende Hände, Befehl und Vorschlag gehören zu den immer vorbereiteten Zaubern.
6|Glück des Finsteren|Addiere 1W10 auf eine Probe oder einen Rettungswurf.
10|Unholdische Widerstandskraft|Wähle nach jeder Rast eine Schadensart: Du bist resistent dagegen.
14|Sturz durch die Hölle|Schleudere ein getroffenes Ziel kurz durch die niederen Ebenen (8W10 psychisch, CHA verhindert es).`) },
      2014: { name: 'Unhold als Patron', text: 'Ein Wesen der niederen Ebenen steht hinter dir.', features: lines(`
1|Segen des Finsteren|Besiegst du einen Gegner, bekommst du temporäre TP in Höhe von CHA + Hexenmeisterstufe.
6|Glück des Finsteren|Einmal je Rast: Addiere 1W10 auf eine Probe oder einen Rettungswurf.
10|Unholdische Widerstandskraft|Wähle nach jeder Rast eine Schadensart: Du bist resistent dagegen.
14|Sturz durch die Hölle|Einmal je langer Rast: Schleudere ein getroffenes Ziel durch die niederen Ebenen (10W10 psychisch).`) },
    },
    resources: [{ id: 'magische-gerissenheit', name: 'Magische Gerissenheit', max: (l, _m, ed) => (ed === '2024' && l >= 2 ? 1 : 0), per: long }],
    packs: {
      2024: [pack('Paktträger', 15, '*Lederrüstung, *Sichel, 2 Dolch, Arkaner Fokus, Buch, Gelehrtenausrüstung'), pack('Nur Gold', 100, '')],
      2014: [pack('Paktträger', 0, '*Lederrüstung, *Leichte Armbrust, 20 Bolzen, 2 Dolch, Arkaner Fokus, Gelehrtenausrüstung'), pack('Nur Gold', 100, '')],
    },
    quick: { species: 'tiefling', species2014: 'tiefling-2014', background: 'akolyth', plus: ['cha', 'int'], skills: ['arkane-kunde', 'taeuschen'], cantrips: ['Unheimlicher Strahl', 'Magierhand'], spells: ['Verhexen', 'Höllischer Tadel'] },
  },
  {
    id: 'magier', name: 'Magier', en: 'wizard', hitDie: 6, difficulty: 3, primary: ['int'], saves: ['int', 'wis'], skillCount: 2,
    motto: 'Du hast Magie studiert und trägst dein Wissen im Zauberbuch.', play: 'Klug und zerbrechlich: für jede Lage der passende Zauber.',
    skills: ['arkane-kunde', 'geschichte', 'motiv-erkennen', 'nachforschungen', 'heilkunde', 'naturkunde', 'religion'],
    armor: [], weapons: 'einfach', weapons2014: 'dolch wurfpfeil schleuder kampfstab leichte-armbrust', asi: ASI, subclassLevel: { 2024: 3, 2014: 2 }, array: [8, 12, 13, 15, 14, 10],
    caster: { kind: 'voll', ability: 'int', cantrips: cantrips(3), prepared: (l, m, ed) => (ed === '2024' ? at(PREP_WIZARD, l) : Math.max(1, l + m.int)) },
    features: {
      2024: lines(`
1|Zauberwirken|Du wirkst Magierzauber mit Intelligenz. Dein Zauberbuch enthält zu Beginn sechs Zauber.
1|Ritualkundiger|Rituale aus deinem Zauberbuch wirkst du, ohne sie vorzubereiten.
1|Arkane Erholung|Einmal je langer Rast bei einer kurzen Rast: Zauberplätze bis zur halben Magierstufe (aufgerundet) zurück.
2|Gelehrter|Expertise in einem Wissensgebiet, in dem du geübt bist.
5|Zauber einprägen|Nach einer kurzen Rast tauschst du einen vorbereiteten Zauber aus.
18|Zauberbeherrschung|Ein Zauber des 1. und einer des 2. Grades gehen ohne Zauberplatz.
20|Paradezauber|Zwei Zauber des 3. Grades sind immer vorbereitet und je Rast einmal frei.`),
      2014: lines(`
1|Zauberwirken|Du wirkst Magierzauber mit Intelligenz. Dein Zauberbuch enthält zu Beginn sechs Zauber.
1|Arkane Erholung|Einmal am Tag bei einer kurzen Rast: Zauberplätze bis zur halben Magierstufe (aufgerundet) zurück.
18|Zauberbeherrschung|Ein Zauber des 1. und einer des 2. Grades gehen ohne Zauberplatz.
20|Paradezauber|Zwei Zauber des 3. Grades sind immer vorbereitet und je Rast einmal frei.`),
    },
    subclass: {
      2024: { name: 'Hervorrufer', text: 'Feuer, Frost und Blitz in Perfektion.', features: lines(`
3|Gelehrter der Hervorrufung|Zwei Hervorrufungszauber kommen kostenlos ins Zauberbuch, später je neuem Grad einer.
3|Mächtiger Zaubertrick|Verfehlte Zaubertricks machen trotzdem halben Schaden.
6|Zauber formen|Verbündete in deiner Hervorrufung bestehen automatisch und nehmen keinen Schaden.
10|Verstärkte Hervorrufung|INT auf den Schaden deiner Hervorrufungszauber.
14|Überladen|Höchstschaden für einen Zauber bis Grad 5. Wiederholt kostet das TP.`) },
      2014: { name: 'Schule der Hervorrufung', text: 'Feuer, Frost und Blitz in Perfektion.', features: lines(`
2|Gelehrter der Hervorrufung|Hervorrufungszauber abzuschreiben kostet nur die Hälfte.
2|Zauber formen|Verbündete in deiner Hervorrufung bestehen automatisch und nehmen keinen Schaden.
6|Mächtiger Zaubertrick|Bestandene Rettungswürfe gegen deine Zaubertricks halbieren den Schaden nur.
10|Verstärkte Hervorrufung|INT auf den Schaden deiner Hervorrufungszauber.
14|Überladen|Höchstschaden für einen Zauber bis Grad 5. Wiederholt kostet das TP.`) },
    },
    resources: [{ id: 'arkane-erholung', name: 'Arkane Erholung', max: () => 1, per: long }],
    packs: {
      2024: [pack('Bücherwurm', 5, '*Kampfstab, 2 Dolch, Robe, Zauberbuch, Gelehrtenausrüstung'), pack('Nur Gold', 55, '')],
      2014: [pack('Bücherwurm', 0, '*Kampfstab, Arkaner Fokus, Zauberbuch, Gelehrtenausrüstung'), pack('Nur Gold', 100, '')],
    },
    quick: { species: 'gnom', species2014: 'felsengnom', background: 'gelehrter', plus: ['int', 'con'], skills: ['nachforschungen', 'motiv-erkennen'], cantrips: ['Feuerpfeil', 'Magierhand', 'Licht'], spells: ['Magisches Geschoss', 'Schild', 'Magierrüstung', 'Schlaf'] },
  },
];
export const slug = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const classRule = (idOrName?: string): ClassRule | undefined => { if (!idOrName) return undefined; const mine = OWN.classes.find((c) => c.id === idOrName); if (mine) return mine; const s = slug(idOrName); return CLASSES.find((c) => c.id === s || c.en === s || slug(c.name) === s || s === `${c.id}in` || s === `klasse-${c.id}`) ?? OWN.classes.find((c) => c.name === idOrName); };
export type { Edition, Mods };
