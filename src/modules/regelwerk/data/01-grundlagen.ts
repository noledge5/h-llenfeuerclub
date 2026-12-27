import { chapter, r } from './def';

export default chapter('grundlagen', [
  r('w20-wurf', 'W20-Wurf', 'D20 Test', {
    short: 'W20 plus Attributsmodifikator, dazu der Übungsbonus, wenn du geübt bist: Ziel erreicht oder übertroffen heißt geschafft.',
    text: `Fast alles Unsichere entscheidet derselbe Wurf:\n\n1. Wirf einen W20.\n2. Addiere den passenden Attributsmodifikator.\n3. Addiere den Übungsbonus, wenn du geübt bist.\n4. Vergleiche mit dem Zielwert: SG bei Proben und Rettungswürfen, Rüstungsklasse bei Angriffen.\n\nGleichstand genügt. Es gibt drei Arten: **Attributsprobe**, **Rettungswurf** und **Angriffswurf**.`,
    old: `Der Ablauf ist derselbe. Es gibt aber keinen gemeinsamen Namen: Regeln nennen Attributsproben, Rettungswürfe und Angriffswürfe immer einzeln.`,
    change: 'Neu ist der Sammelbegriff W20-Wurf. Eine Wirkung auf „W20-Würfe“ gilt für alle drei Arten.',
    example: 'Mira schleicht an der Wache vorbei: W20 (11) + 3 Geschicklichkeit + 2 Übung = 16. Gegen SG 15 reicht das.', related: ['schwierigkeitsgrad', 'uebungsbonus', 'attributsprobe', 'rettungswurf', 'angriffswurf'], keywords: ['Würfel', 'Wurf', 'Probe', 'D20'], terms: ['W20-Wurf', 'W20-Probe'] }),
  r('vorteil', 'Vorteil und Nachteil', 'Advantage and Disadvantage', {
    short: 'Zwei W20 werfen: bei Vorteil zählt der höhere, bei Nachteil der niedrigere.',
    text: `- **Vorteil:** Wirf zwei W20, der höhere zählt.\n- **Nachteil:** Wirf zwei W20, der niedrigere zählt.\n- Mehrere Vorteile stapeln sich nicht, mehrere Nachteile auch nicht.\n- Hast du mindestens einen Vorteil und mindestens einen Nachteil, heben sie sich komplett auf. Du wirfst einen W20, egal wie viele es je Seite sind.\n- Darfst du einen Würfel neu werfen, betrifft das nur einen der beiden.`,
    example: 'Der Goblin liegt am Boden (Vorteil im Nahkampf), aber Tarek ist vergiftet (Nachteil). Tarek wirft einen einzelnen W20.', related: ['w20-wurf', 'inspiration', 'helfen', 'irrtum-stapeln'], keywords: ['zwei Würfel', 'doppelt', 'Bonus', 'Malus'], terms: ['Vorteil', 'Nachteil'] }),
  r('schwierigkeitsgrad', 'Schwierigkeitsgrad (SG)', 'Difficulty Class (DC)', {
    short: 'Zielwert für Proben und Rettungswürfe: 10 leicht, 15 mittel, 20 schwer, 25 sehr schwer.',
    text: `Die Spielleitung legt den SG fest, bevor gewürfelt wird.\n\n| Aufgabe | SG |\n|---|---|\n| Sehr leicht | 5 |\n| Leicht | 10 |\n| Mittel | 15 |\n| Schwer | 20 |\n| Sehr schwer | 25 |\n| Fast unmöglich | 30 |\n\nZauber und Fähigkeiten von Charakteren: **SG = 8 + Übungsbonus + Attributsmodifikator**.`,
    example: 'Eine rutschige Mauer mit Ritzen hochklettern: SG 10. Dieselbe Mauer im Regen und ohne Griffe: SG 20.', related: ['sg-tabelle', 'w20-wurf', 'zauber-sg'], keywords: ['Zielwert', 'Schwierigkeit', 'SG', 'DC'], terms: ['SG', 'Schwierigkeitsgrad'] }),
  r('uebungsbonus', 'Übungsbonus', 'Proficiency Bonus', {
    short: 'Bonus auf alles, worin du geübt bist: +2 auf Stufe 1 bis +6 auf Stufe 17.',
    text: `| Stufe | Bonus |\n|---|---|\n| 1 bis 4 | +2 |\n| 5 bis 8 | +3 |\n| 9 bis 12 | +4 |\n| 13 bis 16 | +5 |\n| 17 bis 20 | +6 |\n\nDu addierst ihn bei geübten Fertigkeiten, Rettungswürfen, Waffen und Werkzeugen, bei Zauberangriffen und im SG deiner Zauber. Er zählt je Wurf nur einmal. Bei Monstern hängt er vom Herausforderungsgrad ab.`,
    related: ['expertise', 'w20-wurf', 'stufenaufstieg'], keywords: ['geübt', 'Übung', 'ÜB', 'Kompetenz'], terms: ['Übungsbonus'] }),
  r('expertise', 'Expertise', 'Expertise', {
    short: 'Der Übungsbonus zählt bei dieser Fertigkeit doppelt.',
    text: `Hast du Expertise in einer Fertigkeit, verdoppelst du dort den Übungsbonus. Du brauchst die Übung vorher. Mehr als verdoppeln geht nie, auch wenn mehrere Merkmale das versprechen.`,
    example: 'Schurkin auf Stufe 5 mit Expertise in Heimlichkeit: +4 Geschicklichkeit + 6 = +10.', related: ['uebungsbonus', 'heimlichkeit'], keywords: ['doppelter Übungsbonus', 'Schurke', 'Barde'] }),
  r('attributsmodifikator', 'Attributsmodifikator', 'Ability Modifier', {
    short: 'Attributswert minus 10, geteilt durch 2, abgerundet: 16 ergibt +3.',
    text: `| Wert | Modifikator |\n|---|---|\n| 1 | −5 |\n| 2 bis 3 | −4 |\n| 4 bis 5 | −3 |\n| 6 bis 7 | −2 |\n| 8 bis 9 | −1 |\n| 10 bis 11 | 0 |\n| 12 bis 13 | +1 |\n| 14 bis 15 | +2 |\n| 16 bis 17 | +3 |\n| 18 bis 19 | +4 |\n| 20 bis 21 | +5 |\n\nBei Abenteurern liegt die Grenze normalerweise bei 20, bei Monstern bei 30.`,
    related: ['w20-wurf', 'staerke'], keywords: ['Modifikator', 'Attributswert', 'Mod'], terms: ['Attributsmodifikator'] }),
  r('inspiration', 'Heldische Inspiration', 'Heroic Inspiration', {
    short: 'Einen beliebigen Würfel direkt nach dem Wurf neu werfen; das neue Ergebnis gilt.', oldShort: 'Einmal Vorteil auf einen Angriffswurf, Rettungswurf oder eine Attributsprobe.',
    text: `Hast du heldische Inspiration, darfst du sie ausgeben, um **einen beliebigen Würfel** direkt nach dem Wurf neu zu werfen. Das neue Ergebnis musst du nehmen.\n\n- Du hast höchstens eine. Bekommst du eine zweite, darfst du sie jemandem aus der Gruppe geben, der keine hat.\n- Die Spielleitung vergibt sie für tolle Ideen, gutes Rollenspiel oder Heldentaten. Manche Völker und Talente geben sie ebenfalls.`,
    old: `Du gibst Inspiration **vor** dem Wurf aus und bekommst **Vorteil** auf einen Angriffswurf, Rettungswurf oder eine Attributsprobe. Du hast sie oder hast sie nicht, ansammeln geht nicht. Du darfst sie auch jemand anderem für gutes Spiel schenken.`,
    change: '2024 wirfst du nach dem Wurf neu, und zwar jeden Würfel, auch Schaden. 2014 gab es vorher Vorteil.', related: ['vorteil', 'w20-wurf'], keywords: ['Belohnung', 'neu würfeln', 'Inspiration'], terms: ['Inspiration', 'Heldische Inspiration'] }),
  r('abrunden', 'Abrunden', 'Round Down', { short: 'Brüche werden immer abgerundet, auch ab ,5, außer eine Regel sagt etwas anderes.', text: `Beim Teilen und Malnehmen rundest du ab. Ausnahmen stehen ausdrücklich dabei. Halber Schaden von 13 sind also 6.`, related: ['resistenz'], keywords: ['runden', 'halbieren', 'Hälfte'], terms: [] }),
  r('speziell-vor-allgemein', 'Speziell schlägt allgemein', 'Exceptions Supersede General Rules', { short: 'Widerspricht ein Merkmal, Zauber oder Monster der Grundregel, gewinnt das Merkmal.', text: `Die Grundregeln gelten immer, bis etwas Genaueres sie bricht. Ein Merkmal, ein Zauber oder ein Gegenstand darf Ausnahmen machen. Die Ausnahme reicht nur so weit, wie der Text sagt.`, example: 'Grundregel: eine Fernkampfwaffe macht Schaden mit Geschicklichkeit. Sagt ein Zauber, du nimmst Weisheit, dann gilt für diese Waffe Weisheit.', related: ['gleichzeitige-wirkungen'], keywords: ['Ausnahme', 'Widerspruch', 'Vorrang'], terms: [] }),
  r('ruestungsklasse', 'Rüstungsklasse (RK)', 'Armor Class (AC)', {
    short: 'So schwer bist du zu treffen. Ohne Rüstung: 10 + Geschicklichkeit.',
    text: `Ein Angriff trifft, wenn er die RK erreicht oder übertrifft.\n\n- **Ohne Rüstung:** 10 + GES-Modifikator\n- **Mit Rüstung:** Wert der Rüstung, dazu GES je nach Art\n- **Schild:** +2\n- **Deckung:** +2 oder +5\n\nHast du mehrere Berechnungen (zum Beispiel ein Klassenmerkmal und einen Zauber), wählst du eine. Nur Boni wie Schild und Deckung kommen dazu.`,
    related: ['ruestungsarten', 'schild', 'deckung', 'angriffswurf'], keywords: ['Rüstung', 'RK', 'AC'], terms: ['Rüstungsklasse', 'RK'] }),
  r('trefferpunkte', 'Trefferpunkte', 'Hit Points', {
    short: 'Ausdauer, Glück und Lebenskraft. Bei 0 fällst du bewusstlos um, vorher kämpfst du mit voller Kraft.',
    text: `- Schaden zieht Trefferpunkte ab, Heilung gibt sie zurück, nie über das Maximum.\n- Solange du mindestens 1 hast, bist du nicht eingeschränkt.\n- Unter 0 geht es nicht.\n\n**Maximum auf Stufe 1:** höchster Wert des Trefferwürfels + KON-Modifikator. **Je weitere Stufe:** Wurf oder Durchschnitt des Trefferwürfels + KON-Modifikator, mindestens 1.`,
    related: ['null-trefferpunkte', 'heilung', 'temporaere-trefferpunkte', 'angeschlagen', 'trefferwuerfel'], keywords: ['Leben', 'Lebenspunkte', 'TP', 'HP', 'Gesundheit'], terms: ['Trefferpunkte'] }),
  r('natuerliche-20', 'Natürliche 20 und 1', 'Natural 20 and Natural 1', {
    short: 'Nur beim Angriffswurf besonders: 20 trifft immer und kritisch, 1 verfehlt immer.',
    text: `Gemeint ist die Zahl auf dem Würfel, ohne Boni.\n\n- **Angriffswurf:** Eine 20 trifft immer und ist ein kritischer Treffer. Eine 1 verfehlt immer.\n- **Todesrettungswurf:** Eine 20 gibt 1 Trefferpunkt zurück, eine 1 zählt als zwei Fehlschläge.\n- **Proben und andere Rettungswürfe:** keine Sonderwirkung.`,
    related: ['kritischer-treffer', 'todesrettungswurf', 'irrtum-zwanzig'], keywords: ['Patzer', 'Zwanzig', 'Eins', 'nat 20', 'Fumble'], terms: ['Natürliche 20', 'Natürliche 1'] }),
  r('gleichzeitige-wirkungen', 'Gleichzeitige Wirkungen', 'Simultaneous Effects', {
    short: 'Passiert im Zug zweierlei gleichzeitig, entscheidet, wer am Zug ist.',
    text: `Treten während eines Zuges mehrere Dinge im selben Moment ein, legt die Person am Spieltisch die Reihenfolge fest, deren Kreatur gerade am Zug ist. Bei Monstern ist das die Spielleitung.`, related: ['zug', 'speziell-vor-allgemein'], keywords: ['Reihenfolge', 'gleichzeitig', 'Zugbeginn'], terms: [] }),
  r('spielablauf', 'So läuft das Spiel', 'Rhythm of Play', {
    short: 'Beschreiben, handeln, Folgen erzählen. Gewürfelt wird nur, wenn der Ausgang offen und spannend ist.', source: 'eigen',
    text: `1. Die Spielleitung beschreibt die Lage.\n2. Die Gruppe sagt, was ihre Figuren tun.\n3. Die Spielleitung erzählt, was passiert, und fragt nach einem Wurf, wenn es nötig ist.\n\n**Würfeln lohnt sich,** wenn beides stimmt: Es kann schiefgehen, und beide Ausgänge bringen die Geschichte weiter. Sonst gelingt es einfach oder es geht eben nicht.`,
    related: ['attributsprobe', 'schwierigkeitsgrad'], keywords: ['Ablauf', 'Anfänger', 'Einstieg', 'Wann würfeln'], terms: [] }),
]);
