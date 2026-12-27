// m9_classes.js — freie Klassen- und Volkswahl (D&D 2024, Stufe 1).
// Nur Funktionsdeklarationen: die Datei wird in einen großen Funktionsbereich
// gehängt und ihre Daten werden gebraucht, bevor ihre eigenen Anweisungen laufen.
// Fertigkeiten und Attributswerte sind pro Klasse fest (Standardreihe 15,14,13,12,10,8
// plus +2/+1 des Hintergrunds, schon eingerechnet). Ausrüstung: Paket A = offizielle
// Startausrüstung 2024 (Option A der Klasse, ohne Hintergrund-Ausrüstung).
// Paket B ist eine HAUSVARIANTE (offiziell wäre B nur Gold): eine andere sinnvolle
// Waffen-/Rüstungswahl aus den Übungen derselben Klasse.

function m9Mod(v) { return Math.floor((v - 10) / 2); }
function m9Sgn(n) { return n < 0 ? '−' + (-n) : '+' + n; }
function m9DmgMod(n) { return n === 0 ? '' : (n < 0 ? '−' + (-n) : '+' + n); }
function m9AbNames() { return ['ST', 'GE', 'KO', 'IN', 'WE', 'CH']; }
function m9SkillAb() {
  return { 'Akrobatik': 1, 'Arkane Kunde': 3, 'Athletik': 0, 'Auftreten': 5, 'Einschüchtern': 5, 'Einsicht': 4,
    'Fingerfertigkeit': 1, 'Geschichte': 3, 'Heilkunde': 4, 'Heimlichkeit': 1, 'Mit Tieren umgehen': 4,
    'Nachforschungen': 3, 'Naturkunde': 3, 'Religion': 3, 'Täuschen': 5, 'Überlebenskunst': 4, 'Überzeugen': 5, 'Wahrnehmung': 4 };
}

// d: Schaden, t: Art, r: Reichweite (Wurf/Fernkampf), rg: Fernkampfwaffe (GE), fin: Finesse,
// mw: Mönchswaffe, m: Meisterschaft
function m9Weapons() {
  return {
    'Großaxt': { d: '1W12', t: 'Hieb', m: 'Spalten' },
    'Handaxt': { d: '1W6', t: 'Hieb', r: '6/18 m', m: 'Plagen' },
    'Streitaxt': { d: '1W8', t: 'Hieb', m: 'Umstoßen' },
    'Wurfspeer': { d: '1W6', t: 'Stich', r: '9/36 m', m: 'Verlangsamen' },
    'Speer': { d: '1W6', t: 'Stich', r: '6/18 m', m: 'Auslaugen', mw: 1 },
    'Dolch': { d: '1W4', t: 'Stich', r: '6/18 m', fin: 1, m: 'Einkerben', mw: 1 },
    'Kurzschwert': { d: '1W6', t: 'Stich', fin: 1, m: 'Plagen', mw: 1 },
    'Krummsäbel': { d: '1W6', t: 'Hieb', fin: 1, m: 'Einkerben' },
    'Rapier': { d: '1W8', t: 'Stich', fin: 1, m: 'Plagen' },
    'Langschwert': { d: '1W8', t: 'Hieb', m: 'Auslaugen' },
    'Großschwert': { d: '2W6', t: 'Hieb', m: 'Streifen' },
    'Flegel': { d: '1W8', t: 'Wucht', m: 'Auslaugen' },
    'Streitkolben': { d: '1W6', t: 'Wucht', m: 'Auslaugen', mw: 1 },
    'Kriegshammer': { d: '1W8', t: 'Wucht', m: 'Stoßen' },
    'Kampfstab': { d: '1W6', t: 'Wucht', m: 'Umstoßen', mw: 1 },
    'Sichel': { d: '1W4', t: 'Hieb', m: 'Einkerben', mw: 1 },
    'Kurzbogen': { d: '1W6', t: 'Stich', r: '24/96 m', rg: 1, m: 'Plagen' },
    'Langbogen': { d: '1W8', t: 'Stich', r: '45/180 m', rg: 1, m: 'Verlangsamen' },
    'Leichte Armbrust': { d: '1W8', t: 'Stich', r: '24/96 m', rg: 1, m: 'Verlangsamen' },
    'Handarmbrust': { d: '1W6', t: 'Stich', r: '9/36 m', rg: 1, m: 'Plagen' },
    'Schleuder': { d: '1W4', t: 'Wucht', r: '9/36 m', rg: 1, m: 'Verlangsamen' },
    'Wurfpfeil': { d: '1W4', t: 'Stich', r: '6/18 m', rg: 1, fin: 1, m: 'Plagen' }
  };
}
function m9MasteryText(m, mod, dc) {
  switch (m) {
    case 'Auslaugen': return 'Ziel hat Nachteil auf seinen nächsten Angriff.';
    case 'Verlangsamen': return '−3 m Bewegung bis zu deinem nächsten Zug.';
    case 'Plagen': return 'Vorteil auf deinen nächsten Angriff gegen das Ziel.';
    case 'Spalten': return 'Treffer: 1× pro Zug ein zweites Ziel daneben angreifen (Schaden ohne Mod).';
    case 'Streifen': return 'Daneben: trotzdem ' + Math.max(mod, 0) + ' Schaden.';
    case 'Umstoßen': return 'Treffer: KO-Rettungswurf SG ' + dc + ', sonst liegt das Ziel am Boden.';
    case 'Stoßen': return 'Treffer: Ziel 3 m wegstoßen.';
    case 'Einkerben': return 'Zweiter Angriff mit leichter Waffe ohne Bonusaktion.';
  }
  return '';
}

function classData() {
  var ENT = ['Rucksack', 'Schlafsack', 'Seil (15 m)', 'Zunderkästchen', 'Fackeln', 'Rationen (5 Tage)', 'Wasserschlauch'];
  var GEW = ['Rucksack', 'Brecheisen', 'Hammer', 'Seil (15 m)', 'Zunderkästchen', 'Fackeln', 'Rationen (5 Tage)'];
  var GEL = ['Rucksack', 'Buch', 'Tinte und Feder', 'Pergament', 'Lampe'];
  var PRI = ['Rucksack', 'Decke', 'Weihwasser', 'Lampe', 'Rationen (5 Tage)'];
  function L() { var o = []; for (var i = 0; i < arguments.length; i++) o = o.concat(arguments[i]); return o; }
  var SLOTS = ['Zauberplätze (Grad 1)', 2, 'lange Rast'];
  return {
    barbarin: { name: 'Barbarin', hd: 12, ab: [17, 13, 15, 8, 12, 10], bg: 'Soldatin', role: 'stürmt los, hält viel aus',
      saves: [0, 2], skills: ['Athletik', 'Einschüchtern', 'Wahrnehmung', 'Überlebenskunst'], unarmored: 'barb',
      feat: 'wild',
      features: ['Kampfrausch: Bonusaktion. +2 Schaden mit ST-Angriffen, Resistenz gegen Hieb, Stich und Wucht, Vorteil auf ST-Würfe. Nicht in schwerer Rüstung, keine Zauber. 2×, 1 Ladung pro kurzer Rast zurück.',
        'Ungerüstete Verteidigung: ohne Rüstung RK 10 + GE + KO, Schild erlaubt (eingerechnet).',
        'Waffenmeisterschaft: 2 Waffen (siehe Angriffe).'],
      res: [['Kampfrausch', 2, 'lange Rast']],
      packs: {
        A: { items: L(['Großaxt', '4 Handäxte'], ENT), gold: 15, armor: 'none', weapons: ['Großaxt', 'Handaxt'], mastery: ['Großaxt', 'Handaxt'] },
        B: { items: L(['Streitaxt', 'Schild', '4 Wurfspeere'], ENT), gold: 15, armor: 'none+shield', weapons: ['Streitaxt', 'Wurfspeer'], mastery: ['Streitaxt', 'Wurfspeer'] }
      } },
    bardin: { name: 'Bardin', hd: 8, ab: [8, 15, 13, 10, 12, 17], bg: 'Unterhalterin', role: 'redet, singt, heilt',
      saves: [1, 5], skills: ['Akrobatik', 'Auftreten', 'Überzeugen', 'Täuschen', 'Wahrnehmung'], tools: [['Laute', 5]],
      feat: 'musik', cast: 5,
      features: ['Bardische Inspiration: Bonusaktion, ein W6 an ein Wesen in 18 m. Es addiert ihn zu einem misslungenen W20-Wurf. {CHM}× pro langer Rast.'],
      cantrips: [['Gehässiger Spott', 'WE-Rettungswurf SG {SG}, 18 m, 1W6 psychisch, Nachteil auf seinen nächsten Angriff.'], ['Magierhand', '']],
      spellLine: '2 Zauberplätze, SG {SG}: Heilendes Wort (Bonusaktion, 18 m, 2W4+{M} TP), Wunden heilen (Berührung, 2W8+{M} TP), Donnerwoge (Würfel 4,5 m, KO-RW, 2W8 Schall, 3 m wegstoßen), Feenfeuer (Würfel 6 m, GE-RW, Ziele leuchten, Vorteil gegen sie).',
      res: [['Bardische Inspiration', 3, 'lange Rast'], SLOTS],
      packs: {
        A: { items: L(['Lederrüstung', '2 Dolche', 'Laute', 'Rucksack', 'Schlafsack', 'Kostüm', 'Kerzen', 'Rationen (5 Tage)']), gold: 19, armor: 'light:11', weapons: ['Dolch'] },
        B: { items: L(['Lederrüstung', 'Leichte Armbrust', '20 Bolzen', 'Dolch', 'Laute', 'Rucksack', 'Schlafsack', 'Rationen (5 Tage)']), gold: 10, armor: 'light:11', weapons: ['Leichte Armbrust', 'Dolch'] }
      } },
    druidin: { name: 'Druidin', hd: 8, ab: [8, 13, 15, 12, 17, 10], bg: 'Bäuerin', role: 'Naturzauber, heilt',
      saves: [3, 4], skills: ['Mit Tieren umgehen', 'Naturkunde', 'Heilkunde', 'Wahrnehmung'], tools: [['Kräuterkunde-Ausrüstung', 4]],
      feat: 'zaeh', cast: 4,
      features: ['Druidisch: die Geheimsprache der Druiden.', 'Ur-Orden Wächterin: Übung mit Kriegswaffen und mittlerer Rüstung.'],
      cantrips: [['Flammen erzeugen', '+{ZA}, 18 m, 1W8 Feuer. Die Flamme leuchtet auch.'], ['Göttliche Führung', '']],
      spellLine: '2 Zauberplätze, SG {SG}: Wunden heilen (Berührung, 2W8+{M} TP), Gute Beeren (10 Beeren, je 1 TP), Verstricken (Fläche 6 m, ST-RW oder festgehalten, Konzentration), Donnerwoge (Würfel 4,5 m, KO-RW, 2W8 Schall, 3 m wegstoßen).',
      res: [SLOTS],
      packs: {
        A: { items: L(['Lederrüstung', 'Schild', 'Sichel', 'Kampfstab (Druidenfokus)', 'Kräuterkunde-Ausrüstung'], ENT), gold: 9, armor: 'light:11+shield', weapons: ['Kampfstab', 'Sichel'] },
        B: { items: L(['Fellrüstung', 'Schild', 'Schleuder', '20 Schleudersteine', 'Mistelzweig (Druidenfokus)', 'Kräuterkunde-Ausrüstung'], ENT), gold: 9, armor: 'medium:12+shield', weapons: ['Schleuder'] }
      } },
    hexenmeisterin: { name: 'Hexenmeisterin', hd: 8, ab: [8, 13, 15, 12, 10, 17], bg: 'Scharlatanin', role: 'Pakt mit einem fremden Wesen',
      saves: [4, 5], skills: ['Täuschen', 'Fingerfertigkeit', 'Arkane Kunde', 'Einschüchtern', 'Überzeugen', 'Einsicht', 'Nachforschungen'],
      feat: 'geuebt', cast: 5,
      features: ['Schauerliche Anrufung Pakt der Kette: du kannst Vertrauten finden ohne Zauberplatz wirken. Dein Vertrauter ist ein Tiergeist, z. B. Eule oder Katze.',
        'Paktmagie: 1 Zauberplatz, kommt schon nach einer kurzen Rast zurück.'],
      cantrips: [['Schauriger Strahl', '+{ZA}, 36 m, 1W10 Energie.'], ['Magierhand', '']],
      spellLine: '1 Paktplatz, SG {SG}: Hexenfluch (Bonusaktion, +1W6 nekrotisch pro Treffer, Konzentration), Höllischer Tadel (Reaktion wenn getroffen, GE-RW, 2W10 Feuer). Immer: Vertrauten finden.',
      res: [['Paktplatz', 1, 'kurze Rast']],
      packs: {
        A: { items: L(['Lederrüstung', 'Sichel', '2 Dolche', 'Arkaner Fokus (Kugel)', 'Buch (okkulte Lehren)'], GEL), gold: 15, armor: 'light:11', weapons: ['Dolch', 'Sichel'] },
        B: { items: L(['Lederrüstung', 'Leichte Armbrust', '20 Bolzen', 'Speer', 'Arkaner Fokus (Kugel)'], GEL), gold: 10, armor: 'light:11', weapons: ['Leichte Armbrust', 'Speer'] }
      } },
    kaempferin: { name: 'Kämpferin', hd: 10, ab: [17, 13, 15, 8, 12, 10], bg: 'Soldatin', role: 'hält die Frontlinie',
      saves: [0, 2], skills: ['Athletik', 'Einschüchtern', 'Wahrnehmung', 'Überlebenskunst'], defense: 1,
      feat: 'wild',
      features: ['Kampfstil Verteidigung: +1 RK in Rüstung (eingerechnet).',
        'Durchatmen: Bonusaktion, 1W10+1 TP zurück. 2×, 1 Ladung pro kurzer Rast zurück.',
        'Waffenmeisterschaft: 3 Waffen (siehe Angriffe).'],
      res: [['Durchatmen', 2, 'kurze Rast']],
      packs: {
        A: { items: L(['Kettenpanzer', 'Großschwert', 'Flegel', '8 Wurfspeere'], GEW), gold: 4, armor: 'heavy:16', weapons: ['Großschwert', 'Flegel', 'Wurfspeer'], mastery: ['Großschwert', 'Flegel', 'Wurfspeer'] },
        B: { items: L(['Kettenpanzer', 'Schild', 'Langschwert', '2 Handäxte', '6 Wurfspeere'], GEW), gold: 4, armor: 'heavy:16+shield', weapons: ['Langschwert', 'Handaxt', 'Wurfspeer'], mastery: ['Langschwert', 'Handaxt', 'Wurfspeer'] }
      } },
    klerikerin: { name: 'Klerikerin', hd: 8, ab: [14, 10, 14, 8, 17, 12], bg: 'Einsiedlerin', role: 'heilt und schützt',
      saves: [4, 5], skills: ['Heilkunde', 'Religion', 'Einsicht', 'Überzeugen'], tools: [['Kräuterkunde-Ausrüstung', 4]],
      feat: 'heiler', cast: 4,
      features: ['Göttlicher Orden Beschützerin: Übung mit schwerer Rüstung und Kriegswaffen.'],
      cantrips: [['Heilige Flamme', 'GE-Rettungswurf SG {SG}, 18 m, 1W8 gleißend.'], ['Göttliche Führung', ''], ['Ausbessern', '']],
      spellLine: '2 Zauberplätze, SG {SG}: Segnen (3 Wesen +1W4 auf Angriffe und Rettungswürfe, Konzentration), Wunden heilen (Berührung, 2W8+{M} TP), Heilendes Wort (Bonusaktion, 18 m, 2W4+{M} TP), Schild des Glaubens (Bonusaktion, +2 RK, Konzentration).',
      res: [SLOTS],
      packs: {
        A: { items: L(['Kettenhemd', 'Schild', 'Streitkolben', 'Heiliges Symbol'], PRI), gold: 7, armor: 'medium:13+shield', weapons: ['Streitkolben'] },
        B: { items: L(['Kettenpanzer', 'Schild', 'Kriegshammer', 'Heiliges Symbol'], PRI), gold: 7, armor: 'heavy:16+shield', weapons: ['Kriegshammer'] }
      } },
    magierin: { name: 'Magierin', hd: 6, ab: [8, 13, 15, 17, 12, 10], bg: 'Weise', role: 'Zauber aus der Ferne',
      saves: [3, 4], skills: ['Arkane Kunde', 'Geschichte', 'Nachforschungen', 'Naturkunde'], unarmored: 'mage',
      feat: 'magie', cast: 3,
      features: ['Ritualkunst: Rituale aus dem Zauberbuch ohne Vorbereitung wirken.', 'Arkane Erholung: 1× am Tag nach einer kurzen Rast 1 Zauberplatz zurück.'],
      cantrips: [['Feuerblitz', '+{ZA}, 36 m, 1W10 Feuer.'], ['Schockgriff', '+{ZA}, 1,5 m, 1W8 Blitz. Ziel hat bis zu seinem Zug keine Reaktion.'], ['Magierhand', ''], ['Botschaft', ''], ['Tanzende Lichter', '']],
      spellLine: '2 Zauberplätze, SG {SG}: Magisches Geschoss (3× 1W4+1 Energie, trifft immer), Brennende Hände (Kegel 4,5 m, GE-RW, 3W6 Feuer), Schild (Reaktion, +5 RK), Magierrüstung (RK {MA} ohne Rüstung).',
      res: [SLOTS, ['Arkane Erholung', 1, 'lange Rast'], ['Schlaf ohne Platz', 1, 'lange Rast']],
      packs: {
        A: { items: L(['2 Dolche', 'Kampfstab (Arkaner Fokus)', 'Robe', 'Zauberbuch'], GEL), gold: 5, armor: 'none', weapons: ['Kampfstab', 'Dolch'] },
        B: { items: L(['Leichte Armbrust', '20 Bolzen', 'Dolch', 'Arkaner Fokus (Kristall)', 'Robe', 'Zauberbuch'], GEL), gold: 5, armor: 'none', weapons: ['Leichte Armbrust', 'Dolch'] }
      } },
    moenchin: { name: 'Mönchin', hd: 8, ab: [12, 17, 13, 10, 15, 8], bg: 'Vagabundin', role: 'schnelle Fäuste',
      saves: [0, 1], skills: ['Einsicht', 'Heimlichkeit', 'Akrobatik', 'Athletik'], unarmored: 'monk', monk: 1,
      feat: 'glueck',
      features: ['Kampfkunst: Mönchswaffen und waffenlose Schläge mit GE, Schaden mindestens 1W6 (eingerechnet). Nach einem Angriff: Bonusaktion für einen waffenlosen Schlag.',
        'Ungerüstete Verteidigung: ohne Rüstung und Schild RK 10 + GE + WE (eingerechnet).'],
      res: [],
      packs: {
        A: { items: L(['Speer', '5 Dolche', 'Flöte'], ENT), gold: 11, armor: 'none', weapons: ['Speer', 'Dolch'] },
        B: { items: L(['Kurzschwert', '10 Wurfpfeile', 'Flöte'], ENT), gold: 11, armor: 'none', weapons: ['Kurzschwert', 'Wurfpfeil'] }
      } },
    paladinin: { name: 'Paladinin', hd: 10, ab: [17, 10, 13, 8, 12, 15], bg: 'Adlige', role: 'heilige Kriegerin',
      saves: [4, 5], skills: ['Geschichte', 'Überzeugen', 'Athletik', 'Einschüchtern', 'Wahrnehmung', 'Einsicht', 'Heilkunde'],
      feat: 'geuebt', cast: 5,
      features: ['Handauflegen: Vorrat von 5 TP pro langer Rast. Bonusaktion, Berührung: so viele TP heilen, wie du willst, oder für 5 TP eine Vergiftung beenden.',
        'Waffenmeisterschaft: 2 Waffen (siehe Angriffe).'],
      spellLine: '2 Zauberplätze, SG {SG}: Segnen (3 Wesen +1W4 auf Angriffe und Rettungswürfe, Konzentration), Wunden heilen (Berührung, 2W8+{M} TP).',
      res: [['Handauflegen (TP)', 5, 'lange Rast'], SLOTS],
      packs: {
        A: { items: L(['Kettenpanzer', 'Schild', 'Langschwert', '6 Wurfspeere', 'Heiliges Symbol'], PRI), gold: 9, armor: 'heavy:16+shield', weapons: ['Langschwert', 'Wurfspeer'], mastery: ['Langschwert', 'Wurfspeer'] },
        B: { items: L(['Kettenpanzer', 'Großschwert', '6 Wurfspeere', 'Heiliges Symbol'], PRI), gold: 9, armor: 'heavy:16', weapons: ['Großschwert', 'Wurfspeer'], mastery: ['Großschwert', 'Wurfspeer'] }
      } },
    schurkin: { name: 'Schurkin', hd: 8, ab: [8, 17, 15, 12, 13, 10], bg: 'Kriminelle', role: 'schleicht, trifft präzise',
      saves: [1, 3], skills: ['Heimlichkeit', 'Wahrnehmung', 'Fingerfertigkeit', 'Akrobatik', 'Nachforschungen', 'Täuschen'], expertise: ['Heimlichkeit', 'Wahrnehmung'],
      tools: [['Diebeswerkzeug', 1]], feat: 'wach',
      features: ['Hinterhältiger Angriff: 1× pro Zug +1W6 mit Finesse- oder Fernkampfwaffe, wenn du Vorteil hast oder ein Verbündeter neben dem Ziel steht.',
        'Expertise: Heimlichkeit und Wahrnehmung (doppelter Übungsbonus, eingerechnet). Diebessprache.',
        'Waffenmeisterschaft: 2 Waffen (siehe Angriffe).'],
      res: [],
      packs: {
        A: { items: L(['Lederrüstung', '2 Dolche', 'Kurzschwert', 'Kurzbogen', '20 Pfeile', 'Köcher', 'Diebeswerkzeug', 'Rucksack', 'Brecheisen', 'Kerzen', 'Rationen (5 Tage)']), gold: 8, armor: 'light:11', weapons: ['Kurzschwert', 'Kurzbogen', 'Dolch'], mastery: ['Kurzschwert', 'Kurzbogen'] },
        B: { items: L(['Lederrüstung', 'Rapier', 'Handarmbrust', '20 Bolzen', 'Dolch', 'Diebeswerkzeug', 'Rucksack', 'Brecheisen', 'Kerzen', 'Rationen (5 Tage)']), gold: 8, armor: 'light:11', weapons: ['Rapier', 'Handarmbrust', 'Dolch'], mastery: ['Rapier', 'Handarmbrust'] }
      } },
    waldlaeuferin: { name: 'Waldläuferin', hd: 10, ab: [12, 17, 14, 10, 14, 8], bg: 'Soldatin', role: 'Bogen, Spuren, Natur',
      saves: [0, 1], skills: ['Athletik', 'Einschüchtern', 'Heimlichkeit', 'Überlebenskunst', 'Wahrnehmung'],
      feat: 'wild', cast: 4,
      features: ['Erzfeind: Jägermal 2× pro langer Rast ohne Zauberplatz. Bonusaktion, Konzentration, +1W6 Energie bei jedem Treffer gegen das Ziel.',
        'Waffenmeisterschaft: 2 Waffen (siehe Angriffe).'],
      spellLine: '2 Zauberplätze, SG {SG}: Jägermal (siehe oben), Wunden heilen (Berührung, 2W8+{M} TP), Gute Beeren (10 Beeren, je 1 TP).',
      res: [['Jägermal ohne Platz', 2, 'lange Rast'], SLOTS],
      packs: {
        A: { items: L(['Beschlagenes Leder', 'Krummsäbel', 'Kurzschwert', 'Langbogen', '20 Pfeile', 'Köcher', 'Mistelzweig (Druidenfokus)'], ENT), gold: 7, armor: 'light:12', weapons: ['Langbogen', 'Kurzschwert', 'Krummsäbel'], mastery: ['Langbogen', 'Kurzschwert'] },
        B: { items: L(['Beschlagenes Leder', 'Schild', 'Rapier', '10 Wurfpfeile', 'Mistelzweig (Druidenfokus)'], ENT), gold: 7, armor: 'light:12+shield', weapons: ['Rapier', 'Wurfpfeil'], mastery: ['Rapier', 'Wurfpfeil'] }
      } },
    zauberin: { name: 'Zauberin', hd: 6, ab: [8, 13, 15, 10, 12, 17], bg: 'Händlerin', role: 'Magie im Blut',
      saves: [2, 5], skills: ['Mit Tieren umgehen', 'Überzeugen', 'Arkane Kunde', 'Einschüchtern'], unarmored: 'mage',
      feat: 'glueck', cast: 5,
      features: ['Angeborene Zauberei: Bonusaktion, 1 Minute lang SG +1 und Vorteil auf Zauberangriffe. 2× pro langer Rast.'],
      cantrips: [['Feuerblitz', '+{ZA}, 36 m, 1W10 Feuer.'], ['Schockgriff', '+{ZA}, 1,5 m, 1W8 Blitz. Ziel hat bis zu seinem Zug keine Reaktion.'], ['Magierhand', ''], ['Tanzende Lichter', '']],
      spellLine: '2 Zauberplätze, SG {SG}: Magisches Geschoss (3× 1W4+1 Energie, trifft immer), Schild (Reaktion, +5 RK).',
      res: [['Angeborene Zauberei', 2, 'lange Rast'], SLOTS],
      packs: {
        A: { items: L(['Speer', '2 Dolche', 'Arkaner Fokus (Kristall)'], GEW), gold: 28, armor: 'none', weapons: ['Speer', 'Dolch'] },
        B: { items: L(['Leichte Armbrust', '20 Bolzen', 'Dolch', 'Arkaner Fokus (Kristall)'], GEW), gold: 20, armor: 'none', weapons: ['Leichte Armbrust', 'Dolch'] }
      } }
  };
}

// Herkunftstalente der Hintergründe (2024)
function m9Feats() {
  return {
    wild: ['Wilder Angreifer', '1× pro Zug Waffenschaden zweimal würfeln, den höheren nehmen.'],
    musik: ['Musikerin', 'Nach einer Rast ein Lied spielen: 2 Verbündete bekommen Heldenhafte Inspiration.'],
    zaeh: ['Zäh', '+2 TP pro Stufe (eingerechnet).'],
    geuebt: ['Geübt', '3 Fertigkeiten mehr (eingerechnet).'],
    heiler: ['Heilerin', 'Mit Heilerausrüstung, Aktion: ein Verbündeter gibt einen Trefferwürfel aus und heilt Wurf +2. Einsen bei Heilwürfeln neu würfeln.'],
    wach: ['Aufmerksam', 'Initiative +2 (eingerechnet). Du darfst die Initiative mit einem Verbündeten tauschen.'],
    glueck: ['Glückspilz', '2 Glückspunkte pro langer Rast: Vorteil auf einen eigenen W20-Wurf oder Nachteil für einen Angriff gegen dich.'],
    magie: ['Magie-Einweihung (Magierin)', 'Zaubertricks Schockgriff und Tanzende Lichter, Schlaf (WE-RW, Ziele schlafen ein) 1× pro langer Rast ohne Platz.']
  };
}

function speciesData() {
  return {
    mensch: { name: 'Mensch', label: 'Mensch', speed: '9 m', size: 'mittelgroß', darkvision: 0, hpBonus: 0, humanFeat: 1,
      extraSkill: ['Wahrnehmung', 'Einsicht', 'Heimlichkeit', 'Überlebenskunst', 'Athletik'],
      traits: ['Einfallsreich: Heldenhafte Inspiration nach jeder langen Rast', 'Geschickt: 1 Fertigkeit mehr ({XS}, eingerechnet)', 'Vielseitig: Talent {HF}'] },
    elfin: { name: 'Elfin', label: 'Hochelfin', speed: '9 m', size: 'mittelgroß', darkvision: 18, hpBonus: 0,
      extraSkill: ['Wahrnehmung', 'Einsicht', 'Überlebenskunst'], cantrip: 'Taschenspielerei',
      traits: ['Dunkelsicht 18 m', 'Feenblut (Vorteil gegen Bezaubert)', 'Scharfe Sinne ({XS}, eingerechnet)', 'Trance (4 Stunden statt Schlaf)', 'Zaubertrick Taschenspielerei'] },
    zwergin: { name: 'Zwergin', label: 'Zwergin', speed: '9 m', size: 'mittelgroß', darkvision: 36, hpBonus: 1, extraSkill: null,
      traits: ['Dunkelsicht 36 m', 'Zwergische Widerstandskraft (Resistenz gegen Gift, Vorteil gegen Vergiftet)', 'Zwergische Zähigkeit (+1 TP, eingerechnet)', 'Steingespür (Bonusaktion, 10 Min. Erschütterungssinn 18 m auf Stein, 2× pro langer Rast)'],
      res: [['Steingespür', 2, 'lange Rast']] },
    halbling: { name: 'Halbling', label: 'Halbling', speed: '9 m', size: 'klein', darkvision: 0, hpBonus: 0, extraSkill: null,
      traits: ['Glück (eine 1 auf dem W20 neu würfeln)', 'Mutig (Vorteil gegen Verängstigt)', 'Halbling-Gewandtheit (durch den Platz größerer Wesen gehen)', 'Natürlich verstohlen (hinter größeren Wesen verstecken)'] },
    gnomin: { name: 'Gnomin', label: 'Waldgnomin', speed: '9 m', size: 'klein', darkvision: 18, hpBonus: 0, extraSkill: null, cantrip: 'Kleine Illusion',
      traits: ['Dunkelsicht 18 m', 'Gnomische List (Vorteil auf IN-, WE- und CH-Rettungswürfe)', 'Waldgnomin: Zaubertrick Kleine Illusion, Mit Tieren sprechen 2× pro langer Rast ohne Platz'],
      res: [['Mit Tieren sprechen', 2, 'lange Rast']] },
    orkin: { name: 'Orkin', label: 'Orkin', speed: '9 m', size: 'mittelgroß', darkvision: 36, hpBonus: 0, extraSkill: null,
      traits: ['Dunkelsicht 36 m', 'Adrenalinschub (Bonusaktion Spurt und 2 temporäre TP, 2× pro kurzer Rast)', 'Unerbittliche Ausdauer (bei 0 TP stattdessen 1 TP, 1× pro langer Rast)'],
      res: [['Adrenalinschub', 2, 'kurze Rast'], ['Unerbittliche Ausdauer', 1, 'lange Rast']] },
    drachenbluetige: { name: 'Drachenblütige', label: 'Drachenblütige (rot)', speed: '9 m', size: 'mittelgroß', darkvision: 18, hpBonus: 0, extraSkill: null, breath: 1,
      traits: ['Rote Drachenahnen: Odemwaffe Feuer (siehe Angriffe, 2× pro langer Rast)', 'Resistenz gegen Feuer', 'Dunkelsicht 18 m'],
      res: [['Odemwaffe', 2, 'lange Rast']] },
    tieflingin: { name: 'Tieflingin', label: 'Tieflingin (infernalisch)', speed: '9 m', size: 'mittelgroß', darkvision: 18, hpBonus: 0, extraSkill: null, cantrip: 'Feuerblitz', cantrip2: 'Thaumaturgie', fireBolt: 1,
      traits: ['Dunkelsicht 18 m', 'Infernalisches Erbe: Resistenz gegen Feuer, Zaubertrick Feuerblitz', 'Jenseitige Präsenz: Zaubertrick Thaumaturgie'] },
    goliath: { name: 'Goliath', label: 'Goliath (Steinriese)', speed: '10,5 m', size: 'mittelgroß', darkvision: 0, hpBonus: 0, extraSkill: null,
      traits: ['Steinriesen-Ahnen: Steinausdauer (Reaktion, Schaden um 1W12+{KOM} verringern, 2× pro langer Rast)', 'Mächtiger Körperbau (Vorteil gegen Gepackt, trägt mehr)'],
      res: [['Steinausdauer', 2, 'lange Rast']] },
    aasimar: { name: 'Aasimar', label: 'Aasimar', speed: '9 m', size: 'mittelgroß', darkvision: 18, hpBonus: 0, extraSkill: null, cantrip: 'Licht',
      traits: ['Dunkelsicht 18 m', 'Himmlische Resistenz (nekrotisch und gleißend)', 'Heilende Hände (Aktion, Berührung, 2W4 TP, 1× pro langer Rast)', 'Lichtträgerin: Zaubertrick Licht'],
      res: [['Heilende Hände', 1, 'lange Rast']] }
  };
}

function heroChoices() {
  return {
    classes: [
      ['barbarin', 'Barbarin', 'Wilde Kämpferin mit Kampfrausch, hält viel aus'],
      ['bardin', 'Bardin', 'Musik, Worte und Heilzauber'],
      ['druidin', 'Druidin', 'Naturmagie: Flammen, Ranken, Heilung'],
      ['hexenmeisterin', 'Hexenmeisterin', 'Pakt mit einem Wesen, Strahl und Vertrauter'],
      ['kaempferin', 'Kämpferin', 'Beste Rüstung und Waffen, hält die Front'],
      ['klerikerin', 'Klerikerin', 'Heilt, segnet und kämpft in schwerer Rüstung'],
      ['magierin', 'Magierin', 'Zauberbuch, viele Zauber, wenig TP'],
      ['moenchin', 'Mönchin', 'Schnelle Schläge ohne Rüstung'],
      ['paladinin', 'Paladinin', 'Heilige Ritterin: Schwert, Schild, Handauflegen'],
      ['schurkin', 'Schurkin', 'Schleicht, knackt Schlösser, trifft hinterhältig'],
      ['waldlaeuferin', 'Waldläuferin', 'Fährtenleserin mit Bogen und Naturzaubern'],
      ['zauberin', 'Zauberin', 'Magie im Blut, starke Angriffszauber']
    ],
    species: [
      ['mensch', 'Mensch', 'Vielseitig, extra Fertigkeit und mehr TP'],
      ['elfin', 'Elfin', 'Hochelfin: sieht im Dunkeln, scharfe Sinne'],
      ['zwergin', 'Zwergin', 'Zäh, giftfest, sieht weit im Dunkeln'],
      ['halbling', 'Halbling', 'Klein, mutig, hat oft Glück'],
      ['gnomin', 'Gnomin', 'Waldgnomin: klein, schlau, spricht mit Tieren'],
      ['orkin', 'Orkin', 'Stark, schnell, steht wieder auf'],
      ['drachenbluetige', 'Drachenblütige', 'Rote Drachenahnen: speit Feuer'],
      ['tieflingin', 'Tieflingin', 'Höllisches Erbe: Feuerzauber, feuerfest'],
      ['goliath', 'Goliath', 'Steinriesen-Ahnen: groß, schnell, robust'],
      ['aasimar', 'Aasimar', 'Himmlisches Erbe: heilende Hände, Licht']
    ]
  };
}

function buildHero(cls, sp, pack, n) {
  var C = classData()[cls], S = speciesData()[sp];
  if (!C) throw new Error('Unbekannte Klasse: ' + cls);
  if (!S) throw new Error('Unbekanntes Volk: ' + sp);
  pack = pack === 'B' ? 'B' : 'A';
  var P = C.packs[pack], W = m9Weapons(), FEATS = m9Feats(), SKA = m9SkillAb(), ABN = m9AbNames();
  var ab = C.ab.slice(), md = ab.map(m9Mod), PB = 2;

  // Talente: Hintergrund + (Mensch) Vielseitig
  var feats = [C.feat];
  if (S.humanFeat) feats.push(C.feat === 'zaeh' ? 'wach' : 'zaeh');
  function has(f) { return feats.indexOf(f) >= 0; }

  // Fertigkeiten
  var skills = C.skills.slice(), xs = '';
  if (S.extraSkill) {
    for (var i = 0; i < S.extraSkill.length; i++) if (skills.indexOf(S.extraSkill[i]) < 0) { xs = S.extraSkill[i]; skills.push(xs); break; }
  }
  var exp = C.expertise || [];
  function skillBonus(s) { var b = md[SKA[s]]; if (skills.indexOf(s) >= 0) b += exp.indexOf(s) >= 0 ? 2 * PB : PB; return b; }
  var skParts = skills.map(function (s) { return s + ' ' + m9Sgn(skillBonus(s)) + (exp.indexOf(s) >= 0 ? ' (Expertise)' : ''); });
  var sk = skParts.join(', ');
  if (C.tools) sk += ' · ' + C.tools.map(function (t) { return t[0] + ' ' + m9Sgn(md[t[1]] + PB); }).join(', ');
  sk += ' · Rettungswürfe ' + C.saves.map(function (i) { return ABN[i] + ' ' + m9Sgn(md[i] + PB); }).join(', ');

  // TP, RK, Initiative
  var hp = C.hd + md[2] + (S.hpBonus || 0) + (has('zaeh') ? 2 : 0);
  var arm = P.armor.split('+'), shield = arm[1] === 'shield', kind = arm[0].split(':')[0], base = +(arm[0].split(':')[1] || 0), ac;
  if (kind === 'light') ac = base + md[1];
  else if (kind === 'medium') ac = base + Math.min(md[1], 2);
  else if (kind === 'heavy') ac = base;
  else if (C.unarmored === 'barb') ac = 10 + md[1] + md[2];
  else if (C.unarmored === 'monk' && !shield) ac = 10 + md[1] + md[4];
  else ac = 10 + md[1];
  if (shield) ac += 2;
  if (C.defense && kind !== 'none') ac += 1;
  var ini = md[1] + (has('wach') ? PB : 0);
  var pp = 10 + skillBonus('Wahrnehmung');

  // Zauber-Werte
  var cm = C.cast != null ? md[C.cast] : 0;
  var tok = { SG: 8 + PB + cm, ZA: PB + cm, M: cm, MA: 13 + md[1], CHM: md[5], KOM: md[2] };
  function fill(s) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return k === 'XS' ? xs : k === 'HF' ? (feats[1] === 'wach' ? 'Aufmerksam (Initiative +2, eingerechnet)' : 'Zäh (+2 TP, eingerechnet)') : String(tok[k]); }); }

  // Angriffe
  var a = [], seenM = {};
  (P.weapons || []).forEach(function (wn) {
    var w = W[wn], useGE = w.rg || ((w.fin || (C.monk && w.mw)) && md[1] > md[0]);
    var m = useGE ? md[1] : md[0], die = w.d;
    if (C.monk && w.mw && (die === '1W4')) die = '1W6';
    var line = wn + ' ' + m9Sgn(PB + m) + (w.r ? ', ' + w.r : '') + ', ' + die + m9DmgMod(m) + ' ' + w.t + '.';
    if (P.mastery && P.mastery.indexOf(wn) >= 0) {
      line += ' Meisterschaft ' + w.m + (seenM[w.m] ? '.' : ': ' + m9MasteryText(w.m, m, 8 + PB + m));
      seenM[w.m] = 1;
    }
    a.push(line);
  });
  if (C.monk) a.push('Waffenloser Schlag ' + m9Sgn(PB + md[1]) + ', 1W6' + m9DmgMod(md[1]) + ' Wucht. Auch als Bonusaktion.');
  var known = (C.cantrips || []).map(function (c) { return c[0]; });
  (C.cantrips || []).forEach(function (c) { if (c[1] && c[1].indexOf('{SG}') + c[1].indexOf('{ZA}') > -2) a.push(c[0] + ' (Zaubertrick) ' + fill(c[1])); });
  var spNote = '';
  if (S.fireBolt) {
    if (known.indexOf('Feuerblitz') >= 0) spNote = ' (Feuerblitz schon bekannt)';
    else { var fm = Math.max(md[3], md[4], md[5]); a.push('Feuerblitz (Zaubertrick, Tieflingin) ' + m9Sgn(PB + fm) + ', 36 m, 1W10 Feuer.'); }
  }
  if (S.breath) a.push('Odemwaffe (statt eines Angriffs): Kegel 4,5 m oder Linie 9 m, GE-Rettungswurf SG ' + (8 + PB + md[2]) + ', 1W10 Feuer, halb bei Erfolg.');

  // Merkmale
  var f = C.features.map(fill);
  if (known.length) f.push('Zaubertricks: ' + known.join(', ') + '.');
  if (C.spellLine) f.push(fill(C.spellLine));
  var bf = FEATS[C.feat];
  f.push('Talent ' + bf[0] + ': ' + bf[1]);
  f.push(S.label + ': ' + S.traits.map(fill).join(', ') + '.' + spNote);

  var res = (C.res || []).map(function (r) { return r.slice(); });
  if (has('glueck')) res.push(['Glückspunkte', PB, 'lange Rast']);
  (S.res || []).forEach(function (r) { res.push(r.slice()); });
  var items = P.items.slice(); items.push('Schulabzeichen (Lehrling)');

  return { n: n || C.name, s: S.label + ' · ' + C.bg + ' · ' + C.role, ac: ac, hp: hp, ini: ini, speed: S.speed, ab: ab, pp: pp,
    sk: sk, a: a, f: f, items: items, gold: P.gold, res: res, cls: cls, sp: sp, pack: pack, clsName: C.name, spName: S.name };
}
