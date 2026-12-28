import type { CharacterData, Id } from '@/core/types';

/** What heroes do between two adventures. Training (250 days, 1 GP a day), recuperating, research and living costs follow the SRD 5.1; the rest is a house rule. */
export interface Fx { /** gold pieces for the hero */ gold?: number; exhaustion?: number; inspiration?: boolean; heal?: boolean; /** things somebody finds out; the DM writes them down */ facts?: number; contact?: string; /** days of progress in a training */ learn?: number; crime?: string }
export interface Tier { text: string; fx: Fx }
export interface Trouble { text: string; fx: Fx; ways?: { label: string; then: string; fx: Fx }[] }
export interface Activity { id: string; name: string; house: string; text: string; /** shortest useful time */ min: number; /** GP a day on top of living costs */ cost: number; /** the first is preselected */ skills: string[]; /** bad, fair, good, great */ tiers: [Tier, Tier, Tier, Tier]; trouble: Trouble[] }
const pay = (perDay: number): Fx => ({ gold: perDay });
/** `gold` and `learn` in tiers are per day, everything in trouble is flat. */
export const ACTIVITIES: Activity[] = [
  { id: 'arbeit', name: 'Arbeiten', house: 'Marktplatz', text: 'Säcke schleppen, Schilder malen, höflich lächeln', min: 5, cost: 0, skills: ['athletik', 'fingerfertigkeit', 'ueberzeugen', 'auftreten', 'naturkunde', 'mit-tieren-umgehen'], tiers: [
    { text: 'Der erste Lohn ging für zerbrochene Krüge drauf.', fx: pay(0.2) }, { text: 'Ehrliche Arbeit, ehrlicher Muskelkater.', fx: pay(1) }, { text: 'Der Meister will gar nicht mehr verzichten.', fx: pay(2) }, { text: 'Es gibt Trinkgeld, Kuchen und ein Übernahmeangebot.', fx: pay(3.5) }],
    trouble: [{ text: 'Der Auftraggeber behauptet, es sei ein Praktikum gewesen.', fx: {}, ways: [{ label: 'Laut werden', then: 'Es gibt Geld und eine Anzeige.', fx: { gold: 8, crime: 'schlaegerei' } }, { label: 'Lehrgeld', then: 'Man lernt daraus. Vor allem Schimpfwörter.', fx: { gold: -5 } }] }, { text: 'Ein Esel frisst den Lohn. Buchstäblich.', fx: { gold: -6 } }, { text: 'In einer Kiste liegt etwas, das niemand sehen sollte.', fx: { facts: 1 } }] },
  { id: 'ausbildung', name: 'Ausbildung', house: 'Akademie', text: 'Sprachen, Werkzeuge und alles, wofür sonst nie Zeit ist', min: 5, cost: 1, skills: ['geschichte', 'arkane-kunde', 'motiv-erkennen'], tiers: [
    { text: 'Hauptsächlich gelernt, wie man unauffällig gähnt.', fx: { learn: 0.6 } }, { text: 'Seite um Seite, Übung um Übung.', fx: { learn: 1 } }, { text: 'Die Lehrerin nickt. Das tut sie sonst nie.', fx: { learn: 1.4 } }, { text: 'Etwas macht Klick, und zwar laut.', fx: { learn: 2, inspiration: true } }],
    trouble: [{ text: 'Ein Mitschüler schreibt ab und beschwert sich über die Fehler.', fx: { contact: 'Eifersüchtiger Mitschüler' } }, { text: 'Der Lehrer verschwindet mitten im Satz. Der Hut bleibt.', fx: { facts: 1 } }, { text: 'Das Lehrbuch beißt.', fx: { gold: -10 } }] },
  { id: 'forschung', name: 'Nachforschen', house: 'Bibliothek', text: 'Staub, Kerzen und eine Frage, die nicht loslässt', min: 5, cost: 1, skills: ['nachforschungen', 'geschichte', 'arkane-kunde', 'religion', 'naturkunde'], tiers: [
    { text: 'Viel Staub, wenig Licht. Immerhin ein sehr gutes Rezept.', fx: {} }, { text: 'Zwischen zwei Buchdeckeln steckt ein Hinweis.', fx: { facts: 1 } }, { text: 'Zwei Quellen erzählen dieselbe Lüge. Das ist verdächtig.', fx: { facts: 2 } }, { text: 'Alles passt zusammen. Leider.', fx: { facts: 3 } }],
    trouble: [{ text: 'Jemand hat das entscheidende Kapitel vor drei Tagen ausgeliehen.', fx: { contact: 'Unbekannte Person mit demselben Interesse' } }, { text: 'Eine Kerze, ein Ärmel, ein wertvolles Buch.', fx: {}, ways: [{ label: 'Bezahlen', then: 'Die Bibliothekarin zählt sehr langsam nach.', fx: { gold: -25 } }, { label: 'Unauffällig zurückstellen', then: 'Es war nicht unauffällig.', fx: { crime: 'sachbeschaedigung' } }] }] },
  { id: 'feiern', name: 'Feiern', house: 'Taverne', text: 'Neue Freunde, alte Lieder, fremde Hüte', min: 2, cost: 5, skills: ['ueberzeugen', 'auftreten', 'taeuschen', 'einschuechtern'], tiers: [
    { text: 'Der Morgen kommt zu früh, der Hut ist fremd, das Pony auch.', fx: { exhaustion: 1 } }, { text: 'Eine Bekanntschaft, die sich an deinen Namen erinnert.', fx: { contact: 'Bekanntschaft aus der Taverne' } }, { text: 'Jemand Wichtiges trinkt auf dein Wohl.', fx: { contact: 'Gut vernetzte Trinkbekanntschaft', facts: 1 } }, { text: 'Es gibt jetzt ein Lied über dich, mit sieben Strophen.', fx: { contact: 'Glühende Bewunderin deiner Taten', inspiration: true } }],
    trouble: [{ text: 'Du bist jetzt verlobt. Vermutlich.', fx: { contact: 'Verlobte Person mit ernsten Absichten' } }, { text: 'Zwei Tische, ein Kronleuchter, eine Rechnung.', fx: {}, ways: [{ label: 'Bezahlen', then: 'Der Wirt hängt den Kronleuchter wieder auf.', fx: { gold: -20 } }, { label: 'Zum Fenster hinaus', then: 'Das Fenster war zu.', fx: { crime: 'schlaegerei' } }] }, { text: 'Du hast geschworen, einen Drachen zu besuchen. Vor Zeugen.', fx: { facts: 1 } }] },
  { id: 'genesung', name: 'Sich pflegen lassen', house: 'Haus der Heilung', text: 'Kräutertee, Bettruhe und strenge Blicke', min: 3, cost: 1, skills: ['heilkunde', 'athletik'], tiers: [
    { text: 'Der Tee schmeckt schlimmer als die Wunde.', fx: { heal: true, exhaustion: -1 } }, { text: 'Schlaf, Suppe, noch mehr Schlaf.', fx: { heal: true, exhaustion: -2 } }, { text: 'Selbst das alte Knie ist still.', fx: { heal: true, exhaustion: -4 } }, { text: 'Wie neu geboren, nur mit mehr Meinungen.', fx: { heal: true, exhaustion: -6, inspiration: true } }],
    trouble: [{ text: 'Im Nachbarbett redet jemand im Schlaf. Über euch.', fx: { facts: 1 } }, { text: 'Eine Verwechslung der Fläschchen. Du siehst kurz Musik.', fx: { exhaustion: 1 } }] },
  { id: 'spiel', name: 'Glücksspiel', house: 'Zur letzten Münze', text: 'Das Haus gewinnt immer. Fast immer', min: 1, cost: 2, skills: ['motiv-erkennen', 'taeuschen', 'einschuechtern', 'fingerfertigkeit'], tiers: [
    { text: 'Alles auf die Sieben. Es kam nie die Sieben.', fx: pay(-6) }, { text: 'Am Ende ist es fast derselbe Beutel wie vorher.', fx: pay(2) }, { text: 'Die anderen am Tisch lächeln nicht mehr.', fx: pay(8) }, { text: 'Jemand setzt seinen Stiefel. Du gewinnst beide.', fx: pay(16) }],
    trouble: [{ text: 'Ein sehr breiter Mensch hält dich für einen Falschspieler.', fx: {}, ways: [{ label: 'Gewinn zurückgeben', then: 'Er zählt mit den Fingern. Das dauert.', fx: { gold: -30 } }, { label: 'Tisch umwerfen', then: 'Jetzt suchen dich zwei breite Menschen.', fx: { crime: 'schlaegerei' } }] }, { text: 'Du hast ein Haus gewonnen. Es spukt darin.', fx: { facts: 1 } }] },
  { id: 'arena', name: 'In der Arena kämpfen', house: 'Arena', text: 'Sand, Schweiß und ein sehr lautes Publikum', min: 3, cost: 0, skills: ['athletik', 'akrobatik', 'auftreten'], tiers: [
    { text: 'Das Publikum mochte vor allem, wie du gefallen bist.', fx: { gold: 0, exhaustion: 1 } }, { text: 'Ein Sieg, eine Niederlage, zwei blaue Augen.', fx: pay(4) }, { text: 'Kinder spielen deinen letzten Kampf nach.', fx: pay(9) }, { text: 'Man wirft Blumen. Und Gemüse, aber freundlich.', fx: { gold: 16, inspiration: true } }],
    trouble: [{ text: 'Man bietet dir Geld dafür, in der dritten Runde umzufallen.', fx: {}, ways: [{ label: 'Umfallen', then: 'Sehr überzeugend. Zu überzeugend.', fx: { gold: 60, crime: 'betrug' } }, { label: 'Stehen bleiben', then: 'Du stehst. Jemand im Schatten merkt sich dein Gesicht.', fx: { contact: 'Verärgerter Wettmeister' } }] }, { text: 'Ein Gegner war gar nicht als Gegner gemeldet.', fx: { exhaustion: 1 } }] },
  { id: 'tempel', name: 'Im Tempel dienen', house: 'Tempel', text: 'Fegen, singen, zuhören', min: 5, cost: 0, skills: ['religion', 'ueberzeugen', 'heilkunde'], tiers: [
    { text: 'Du hast beim Gebet geschnarcht. Im Takt, immerhin.', fx: {} }, { text: 'Die Stufen glänzen, das Gewissen auch.', fx: { heal: true } }, { text: 'Die Priesterschaft schuldet dir einen Gefallen.', fx: { heal: true, contact: 'Dankbare Priesterin' } }, { text: 'In der letzten Nacht antwortet jemand.', fx: { heal: true, inspiration: true, facts: 1 } }],
    trouble: [{ text: 'In der Opferschale fehlt etwas, und alle schauen dich an.', fx: { contact: 'Misstrauischer Tempeldiener' } }, { text: 'Hinter dem Altar steht eine Tür, die gestern nicht da war.', fx: { facts: 1 } }] },
  { id: 'kontakte', name: 'Kontakte knüpfen', house: 'Zunfthaus', text: 'Die richtigen Hände schütteln, die falschen Namen vergessen', min: 5, cost: 3, skills: ['ueberzeugen', 'taeuschen', 'motiv-erkennen'], tiers: [
    { text: 'Man hat dich für den Kellner gehalten. Du hast Trinkgeld bekommen.', fx: { gold: 0.2 } }, { text: 'Ein Name, eine Karte, ein fester Händedruck.', fx: { contact: 'Kontakt aus dem Zunfthaus' } }, { text: 'Jemand mit Schlüsseln zu vielen Türen mag dich.', fx: { contact: 'Einflussreicher Kontakt', facts: 1 } }, { text: 'Man lädt dich ein. Hinten herum. Mit Losungswort.', fx: { contact: 'Mitglied eines sehr stillen Kreises', facts: 2 } }],
    trouble: [{ text: 'Der Kontakt führt genau Buch darüber, was du ihm schuldest.', fx: { contact: 'Gläubiger mit gutem Gedächtnis' } }, { text: 'Du hast der falschen Person ein Kompliment gemacht.', fx: { contact: 'Nachtragender Ratsherr' } }] },
  { id: 'verbrechen', name: 'Ein Ding drehen', house: 'Dunkle Gasse', text: 'Schnell reich, noch schneller auf einem Plakat', min: 3, cost: 0, skills: ['heimlichkeit', 'fingerfertigkeit', 'taeuschen', 'nachforschungen'], tiers: [
    { text: 'Der Hund war wach, die Wache auch, nur du nicht.', fx: { crime: 'einbruch' } }, { text: 'Hinein, heraus, kaum Beute.', fx: pay(3) }, { text: 'Niemand hat etwas gesehen. Vor allem nicht mehr das Silber.', fx: pay(14) }, { text: 'Man wird den Diebstahl erst im Frühling bemerken.', fx: pay(28) }],
    trouble: [{ text: 'Das gestohlene Kästchen tickt.', fx: { facts: 1 } }, { text: 'Die örtliche Diebesgilde hätte gern ihren Anteil.', fx: {}, ways: [{ label: 'Den Anteil zahlen', then: 'Sie geben dir einen Mitgliedsausweis. Aus Papier.', fx: { gold: -40, contact: 'Eintreiberin der Diebesgilde' } }, { label: 'Ablehnen', then: 'Am nächsten Morgen weiß die Wache Bescheid.', fx: { crime: 'diebstahl' } }] }, { text: 'Ein Kind hat alles gesehen und zeichnet sehr gut.', fx: { crime: 'diebstahl' } }] },
];
export const activity = (id: string) => ACTIVITIES.find((a) => a.id === id);
/** Living costs a day, SRD. */
export const LIFE = [{ value: 'elend', label: 'Im Heuschober', cost: 0.1 }, { value: 'arm', label: 'Ärmlich', cost: 0.2 }, { value: 'bescheiden', label: 'Bescheiden', cost: 1 }, { value: 'angenehm', label: 'Angenehm', cost: 2 }, { value: 'wohlhabend', label: 'Wohlhabend', cost: 4 }, { value: 'fuerstlich', label: 'Fürstlich', cost: 10 }];
export const lifeCost = (v?: string) => LIFE.find((l) => l.value === v)?.cost ?? 1;

export interface Training { id: Id; name: string; type: 'sprache' | 'werkzeug' | 'fertigkeit' | 'talent'; need: number; done: number }
export const TRAIN_TYPES = [{ value: 'sprache' as const, label: 'Sprache' }, { value: 'werkzeug' as const, label: 'Werkzeug' }, { value: 'fertigkeit' as const, label: 'Fertigkeit' }, { value: 'talent' as const, label: 'Talent' }];
export const TOOLS = ['Alchemistenausrüstung', 'Diebeswerkzeug', 'Fälscherausrüstung', 'Heilkräuterausrüstung', 'Kochutensilien', 'Laute', 'Navigationswerkzeug', 'Schmiedewerkzeug', 'Spielkarten', 'Tischlerwerkzeug', 'Trommel', 'Verkleidungsausrüstung', 'Würfel', 'Landfahrzeuge', 'Wasserfahrzeuge'];
export interface Plan { heroId: Id; activity: string; skill?: string; life?: string; trainingId?: Id; /** what a researcher wants to know */ question?: string }
export interface Result { id: Id; heroId: Id; activity: string; days: number; from: number; roll: number; total: number; tier: number; text: string; fx: Fx; cost: number; trouble?: Trouble; way?: number; trainingId?: Id; question?: string; notes?: string[]; prison?: string }
export interface Downtime { plans: Plan[]; days: number; results: Result[] }
export const downtimeOf = (d?: { [k: string]: any } | null): Downtime => ({ plans: [], days: 7, results: [], ...(d?.downtime ?? {}) });

export const tierOf = (total: number) => (total >= 20 ? 3 : total >= 15 ? 2 : total >= 10 ? 1 : 0);
const cents = (n: number) => Math.round(n * 100) / 100;
export interface Luck { d20: number; /** 0 to 1 */ trouble: number; which: number }
/** Ten percent for each started week, at most half. */
export const troubleChance = (days: number) => Math.min(0.5, Math.ceil(days / 7) * 0.1);
export function resolve(p: Plan, days: number, value: number, luck: Luck, o: { id: Id; from: number; trouble: boolean }): Result {
  const a = activity(p.activity) ?? ACTIVITIES[0], short = days < a.min, total = luck.d20 + value - (short ? 5 : 0), tier = tierOf(total), t = a.tiers[tier], fx: Fx = { ...t.fx };
  if (fx.gold !== undefined) fx.gold = cents(fx.gold * days); if (fx.learn !== undefined) fx.learn = Math.round(fx.learn * days);
  const trouble = o.trouble && luck.trouble < troubleChance(days) ? a.trouble[Math.floor(luck.which * a.trouble.length) % a.trouble.length] : undefined;
  return { id: o.id, heroId: p.heroId, activity: a.id, days, from: o.from, roll: luck.d20, total, tier, text: t.text, fx, cost: cents((a.cost + (a.id === 'arbeit' && tier > 0 ? 0 : lifeCost(p.life))) * days), trouble, trainingId: p.trainingId, question: p.question };
}
/** Everything together: outcome, trouble and the way chosen. */
export function totalFx(r: Result): Fx {
  const parts = [r.fx, r.trouble?.fx, r.way !== undefined ? r.trouble?.ways?.[r.way]?.fx : undefined].filter(Boolean) as Fx[];
  return parts.reduce<Fx>((s, f) => ({ gold: cents((s.gold ?? 0) + (f.gold ?? 0)), exhaustion: (s.exhaustion ?? 0) + (f.exhaustion ?? 0), inspiration: s.inspiration || f.inspiration, heal: s.heal || f.heal, facts: (s.facts ?? 0) + (f.facts ?? 0), contact: f.contact ?? s.contact, learn: (s.learn ?? 0) + (f.learn ?? 0), crime: f.crime ?? s.crime }), {});
}
export const open = (r: Result) => !!r.trouble?.ways && r.way === undefined;
export function applyResult(d: CharacterData, r: Result, note: { id: Id; at: number }): { d: CharacterData; done?: Training } {
  const fx = totalFx(r), purse = cents((d.coins?.gm ?? 0) + (fx.gold ?? 0) - r.cost), n: CharacterData = { ...d, coins: { ...d.coins, gm: Math.max(0, purse) }, exhaustion: Math.max(0, Math.min(5, (d.exhaustion ?? 0) + (fx.exhaustion ?? 0))) };
  if (fx.inspiration) n.inspiration = true; if (fx.heal) { n.hp = d.maxHp; n.hitDiceUsed = 0; }
  let done: Training | undefined; const list = (d.training ?? []) as Training[], t = list.find((x) => x.id === r.trainingId);
  if (t && fx.learn) { const x = { ...t, done: Math.min(t.need, t.done + fx.learn) }; if (x.done >= x.need) { done = x; n.training = list.filter((y) => y.id !== t.id); Object.assign(n, learned(n, x)); } else n.training = list.map((y) => (y.id === t.id ? x : y)); }
  const facts = (r.notes ?? []).filter((x) => x.trim()), text = [`${activity(r.activity)?.name ?? 'Haft'}, ${r.days} ${r.days === 1 ? 'Tag' : 'Tage'}. ${r.text}`, r.trouble && `${r.trouble.text}${r.way !== undefined ? ` ${r.trouble.ways![r.way].then}` : ''}`, facts.length && `Erfahren: ${facts.join(' ')}`, done && `Gelernt: ${done.name}.`].filter(Boolean).join(' ');
  n.journal = [{ id: note.id, at: note.at, text }, ...(d.journal ?? [])]; return { d: n, done };
}
/** Missing coins after paying for food and roof. */
export const debt = (d: CharacterData, r: Result) => Math.max(0, cents(r.cost - (totalFx(r).gold ?? 0) - (d.coins?.gm ?? 0)));
const add = (l: string[] | undefined, x: string) => (l?.includes(x) ? l : [...(l ?? []), x]);
function learned(d: CharacterData, t: Training): Partial<CharacterData> {
  if (t.type === 'sprache') return { languages: add(d.languages, t.name) }; if (t.type === 'werkzeug') return { proficiencies: add(d.proficiencies, t.name) };
  if (t.type === 'talent') return { feats: d.feats.some((f) => f.name === t.name) ? d.feats : [...d.feats, { name: t.name }] };
  return { skills: { ...d.skills, [t.name]: Math.max(1, d.skills[t.name] ?? 0) } };
}
const sg = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('de-DE')}`;
export const fxWords = (fx: Fx, crime: (id: string) => string): string[] => [fx.gold && `${sg(fx.gold)} GM`, fx.heal && 'Geheilt', fx.exhaustion && `Erschöpfung ${sg(fx.exhaustion)}`, fx.inspiration && 'Inspiration', fx.learn && `${fx.learn} ${fx.learn === 1 ? 'Lerntag' : 'Lerntage'}`, fx.facts && `${fx.facts} ${fx.facts === 1 ? 'Hinweis' : 'Hinweise'}`, fx.contact, fx.crime && `Gesucht wegen: ${crime(fx.crime)}`].filter(Boolean) as string[];
