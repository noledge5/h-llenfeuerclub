import type { Entity, Id } from '@/core/types';

/** Strongholds: buildings, people, land. Pure house rules, written for this app. One month = 30 days, all money in gold pieces. */
export type Res = 'nahrung' | 'holz' | 'stein' | 'eisen';
export const RES: { id: Res; name: string; price: number }[] = [{ id: 'nahrung', name: 'Nahrung', price: 1 }, { id: 'holz', name: 'Holz', price: 2 }, { id: 'stein', name: 'Stein', price: 3 }, { id: 'eisen', name: 'Eisen', price: 6 }];
export type Goods = Partial<Record<Res | 'gold', number>>;
type Three = [number, number, number];
export interface BuildingType { id: string; name: string; text: string; cost: Three; wood: Three; stone: Three; days: Three; /** what it brings every month */ makes?: Partial<Record<Res | 'gold', Three>>; upkeep?: Three; defence?: Three; mood?: Three; /** soldiers it houses */ beds?: Three; words: Three | [string, string, string]; needs?: string }
const B = (id: string, name: string, text: string, cost: Three, wood: Three, stone: Three, days: Three, rest: Omit<BuildingType, 'id' | 'name' | 'text' | 'cost' | 'wood' | 'stone' | 'days'>): BuildingType => ({ id, name, text, cost, wood, stone, days, ...rest });
export const BUILDINGS: BuildingType[] = [
  B('bergfried', 'Bergfried', 'Der letzte Ort, der fällt. Und der erste, den man von Weitem sieht.', [500, 1500, 4000], [40, 80, 150], [120, 260, 600], [30, 60, 120], { defence: [3, 5, 8], upkeep: [8, 16, 30], beds: [10, 20, 40], words: ['Wohnturm', 'Bergfried', 'Hoher Bergfried'] }),
  B('mauer', 'Ringmauer', 'Hält Feinde draußen und Hühner drinnen.', [300, 900, 2500], [60, 60, 120], [80, 260, 700], [20, 50, 100], { defence: [3, 6, 10], upkeep: [3, 8, 18], words: ['Palisade', 'Steinmauer', 'Doppelte Mauer'] }),
  B('tor', 'Torhaus', 'Fallgitter, Zugbrücke und jemand, der nach dem Losungswort fragt.', [150, 450, 1200], [40, 50, 80], [30, 100, 240], [12, 25, 50], { defence: [1, 2, 4], upkeep: [2, 4, 8], words: ['Holztor', 'Torhaus', 'Torburg'], needs: 'mauer' }),
  B('graben', 'Burggraben', 'Nass, tief und angeblich unbewohnt.', [100, 300, 900], [10, 20, 40], [0, 40, 160], [15, 30, 50], { defence: [1, 2, 3], words: ['Trockengraben', 'Wassergraben', 'Tiefer Graben'] }),
  B('wachturm', 'Wachtürme', 'Wer weiter sieht, schläft länger.', [120, 380, 1000], [40, 60, 80], [20, 90, 240], [12, 25, 45], { defence: [1, 2, 4], upkeep: [3, 6, 10], words: ['Ausguck', 'Wachturm', 'Zwillingstürme'] }),
  B('halle', 'Große Halle', 'Hier wird gefeiert, geurteilt und gestritten, oft gleichzeitig.', [250, 800, 2200], [80, 120, 200], [20, 90, 240], [18, 40, 80], { mood: [4, 8, 13], upkeep: [6, 14, 28], words: ['Langhaus', 'Große Halle', 'Fürstensaal'] }),
  B('kaserne', 'Kaserne', 'Doppelstockbetten, Drill und ein Koch, über den niemand lacht.', [200, 600, 1600], [70, 100, 180], [20, 80, 200], [15, 30, 60], { beds: [40, 100, 240], upkeep: [4, 9, 18], words: ['Schlafsaal', 'Kaserne', 'Garnison'] }),
  B('stall', 'Stallungen', 'Pferde, Heu und die besten Verstecke für verliebte Knechte.', [150, 450, 1100], [70, 90, 140], [0, 30, 70], [10, 20, 40], { makes: { gold: [6, 14, 26] }, words: ['Stall', 'Stallungen', 'Gestüt'] }),
  B('schmiede', 'Schmiede', 'Waffen für die Truppe, Hufeisen für alle anderen.', [200, 600, 1500], [30, 50, 70], [30, 80, 160], [12, 25, 45], { makes: { gold: [15, 32, 60] }, words: ['Esse', 'Schmiede', 'Waffenschmiede'] }),
  B('markt', 'Markt', 'Je mehr Stände, desto mehr Steuern, desto mehr Geschrei.', [180, 550, 1500], [50, 80, 120], [0, 50, 160], [10, 25, 50], { makes: { gold: [30, 70, 145] }, mood: [1, 3, 5], words: ['Wochenmarkt', 'Marktplatz', 'Markthalle'] }),
  B('taverne', 'Taverne', 'Quelle aller Einnahmen und aller Gerüchte.', [160, 480, 1200], [60, 80, 120], [10, 40, 90], [10, 20, 40], { makes: { gold: [20, 45, 85] }, mood: [3, 5, 8], words: ['Schenke', 'Taverne', 'Gasthof'] }),
  B('tempel', 'Tempel', 'Trost, Segen und eine Glocke, die zu früh läutet.', [220, 700, 2000], [40, 60, 90], [40, 140, 340], [15, 35, 75], { mood: [5, 9, 15], upkeep: [5, 11, 20], words: ['Schrein', 'Tempel', 'Hoher Tempel'] }),
  B('heiler', 'Heilerhaus', 'Verwundete kommen schneller zurück. Manche freiwillig.', [180, 520, 1300], [40, 60, 90], [10, 40, 100], [10, 22, 40], { mood: [2, 4, 6], upkeep: [6, 12, 20], words: ['Kräuterstube', 'Heilerhaus', 'Hospital'] }),
  B('bibliothek', 'Bibliothek', 'Wer nachliest, muss seltener nachgraben.', [250, 800, 2200], [50, 80, 120], [30, 100, 220], [15, 35, 70], { mood: [1, 2, 4], upkeep: [6, 12, 22], words: ['Lesestube', 'Bibliothek', 'Archiv'] }),
  B('garten', 'Garten', 'Bringt nichts ein. Alle wären sauer, wenn er weg wäre.', [80, 220, 600], [10, 20, 30], [5, 20, 60], [6, 12, 25], { mood: [2, 5, 8], upkeep: [1, 3, 6], words: ['Kräutergarten', 'Garten', 'Rosengarten'] }),
  B('hof', 'Gutshof', 'Felder, Vieh und Leute, die vor dir wach sind.', [120, 380, 900], [60, 90, 140], [0, 20, 50], [10, 20, 35], { makes: { nahrung: [45, 100, 180] }, words: ['Acker', 'Gutshof', 'Kornkammer'] }),
  B('muehle', 'Mühle', 'Klappert auch dann, wenn jemand schlafen will.', [150, 420, 950], [50, 70, 100], [15, 40, 80], [10, 20, 35], { makes: { nahrung: [15, 35, 70], gold: [8, 18, 34] }, words: ['Bockwindmühle', 'Windmühle', 'Turmmühle'], needs: 'hof' }),
  B('saegewerk', 'Sägewerk', 'Aus Wald wird Wand.', [120, 360, 850], [20, 40, 60], [0, 20, 40], [8, 16, 30], { makes: { holz: [25, 55, 100] }, words: ['Holzplatz', 'Sägewerk', 'Großes Sägewerk'] }),
  B('steinbruch', 'Steinbruch', 'Der Berg gibt nach, wenn man lange genug fragt.', [150, 420, 1000], [30, 50, 80], [0, 0, 0], [10, 20, 35], { makes: { stein: [20, 45, 85] }, words: ['Steingrube', 'Steinbruch', 'Großer Steinbruch'] }),
  B('mine', 'Erzmine', 'Eisen, Staub und ein Klopfen, das nicht von uns ist.', [300, 850, 2000], [60, 100, 160], [0, 20, 50], [15, 35, 60], { makes: { eisen: [8, 20, 40], gold: [15, 40, 90] }, words: ['Schürfstelle', 'Erzmine', 'Tiefe Mine'] }),
  B('hafen', 'Hafen', 'Alles, was es hier nicht gibt, kommt von dort.', [350, 1000, 2600], [100, 180, 300], [20, 90, 220], [20, 45, 80], { makes: { gold: [45, 105, 210], nahrung: [10, 25, 45] }, words: ['Steg', 'Hafen', 'Handelshafen'] }),
];
export const buildingType = (id: string) => BUILDINGS.find((b) => b.id === id);
export const wordOf = (id: string, level: number) => String(buildingType(id)?.words[Math.max(1, Math.min(3, level)) - 1] ?? id);

export interface Building { type: string; /** 0 = still being built for the first time */ level: number; /** 0 to 100 */ damage?: number }
export interface Site { id: Id; type: string; to: number; days: number; done: number; working: boolean; repair?: boolean }
export interface Staff { id: Id; role: string; npcId?: Id | null; name?: string; count: number; /** per head and month */ wage: number }
export type Tax = 0 | 1 | 2 | 3;
export interface Land { id: Id; name: string; placeId?: Id | null; people: number; /** 0 to 100 */ loyalty: number; tax: Tax }
export const TREATIES = [{ value: 'keiner', label: 'Kein Vertrag' }, { value: 'handel', label: 'Handelsvertrag' }, { value: 'beistand', label: 'Beistandspakt' }, { value: 'tribut-ein', label: 'Zahlt uns Tribut' }, { value: 'tribut-aus', label: 'Wir zahlen Tribut' }, { value: 'waffenruhe', label: 'Waffenruhe' }, { value: 'krieg', label: 'Krieg' }] as const;
export type Treaty = (typeof TREATIES)[number]['value'];
export interface Realm { id: Id; factionId?: Id | null; name: string; /** -100 to 100 */ stance: number; treaty: Treaty; /** gold per month */ gold: number; note?: string }
export interface Troop { id: Id; unit: string; name: string; count: number; /** 1 raw to 4 elite */ skill: number; commanderId?: Id | null; away?: boolean; wounded?: number }
export interface Chronicle { id: Id; day: number; text: string }
export interface StrongholdData {
  type: string; state: 'besitz' | 'angebot' | 'fremd'; price?: number; placeId?: Id | null; mapId?: Id | null; factionId?: Id | null; motto?: string; color?: string;
  gold: number; res: Record<Res, number>; /** 0 to 100 */ mood: number;
  buildings: Building[]; sites: Site[]; staff: Staff[]; troops: Troop[]; land: Land[]; realms: Realm[]; chronicle: Chronicle[];
  /** ingame day of the last settlement */
  settled?: number | null; event?: { id: string; day: number } | null; past?: string[]; battle?: any; siege?: boolean; [k: string]: any;
}
declare module '@/core/types' { interface DataMap { stronghold: StrongholdData } }
export type Stronghold = Entity<'stronghold'>;

export interface FortType { name: string; text: string; price: number; start: [string, number][]; gold: number }
export const FORT_TYPES: FortType[] = [
  { name: 'Burg', text: 'Mauern, Turm und Verantwortung', price: 6000, gold: 400, start: [['bergfried', 1], ['mauer', 1], ['tor', 1], ['hof', 1]] },
  { name: 'Turm', text: 'Ein Turm im Nirgendwo, ideal für Magie und schlechte Laune', price: 2200, gold: 150, start: [['bergfried', 1], ['bibliothek', 1], ['garten', 1]] },
  { name: 'Landgut', text: 'Felder, Vieh und ein Haupthaus mit undichtem Dach', price: 1800, gold: 150, start: [['halle', 1], ['hof', 1], ['stall', 1], ['garten', 1]] },
  { name: 'Taverne', text: 'Eigene Betten, eigenes Bier, eigene Probleme', price: 900, gold: 80, start: [['taverne', 1]] },
  { name: 'Tempel', text: 'Ein heiliger Ort, der Schutz braucht', price: 1500, gold: 100, start: [['tempel', 1], ['heiler', 1], ['garten', 1]] },
  { name: 'Hafen', text: 'Steg, Speicher und Möwen', price: 3200, gold: 250, start: [['hafen', 1], ['markt', 1], ['wachturm', 1]] },
  { name: 'Ruine', text: 'Billig. Es gibt Gründe.', price: 400, gold: 0, start: [['bergfried', 1], ['mauer', 1]] },
];
export const fortType = (name?: string) => FORT_TYPES.find((t) => t.name === name) ?? FORT_TYPES[0];
export const freshFort = (type: string): StrongholdData => { const t = fortType(type); return { type: t.name, state: 'besitz', price: t.price, gold: t.gold, res: { nahrung: 60, holz: 60, stein: 40, eisen: 5 }, mood: 60, color: '#a83a3a', buildings: t.start.map(([type, level]) => ({ type, level, ...(t.name === 'Ruine' ? { damage: 60 } : {}) })), sites: [], staff: [], troops: [], land: [], realms: [], chronicle: [], settled: null, event: null, past: [] }; };
/** Entities from the "Neu" menu or from older versions have gaps. */
export const fortOf = (e?: Pick<Entity<any>, 'data'>): StrongholdData => { const d = (e?.data ?? {}) as Partial<StrongholdData>; return d.buildings ? { ...freshFort('Turm'), ...d, res: { nahrung: 0, holz: 0, stein: 0, eisen: 0, ...d.res } } as StrongholdData : { ...freshFort('Burg'), ...d } as StrongholdData; };

const lv = (t: Three | undefined, level: number) => (t && level > 0 ? t[Math.min(3, level) - 1] : 0);
/** A damaged building does half as much at 50 percent. */
const whole = (b: Building) => 1 - Math.min(100, b.damage ?? 0) / 100;
const sum = (d: StrongholdData, k: 'defence' | 'mood' | 'beds' | 'upkeep') => Math.round(d.buildings.reduce((s, b) => s + lv(buildingType(b.type)?.[k], b.level) * (k === 'upkeep' ? 1 : whole(b)), 0));
export const levelOf = (d: StrongholdData, type: string) => d.buildings.find((b) => b.type === type)?.level ?? 0;
export const defenceOf = (d: StrongholdData) => sum(d, 'defence');
export const bedsOf = (d: StrongholdData) => sum(d, 'beds');
/** Where the mood is heading on its own. */
export const moodGoal = (d: StrongholdData) => Math.max(0, Math.min(100, 45 + sum(d, 'mood') - (d.land.length ? Math.round(d.land.reduce((s, l) => s + (l.tax - 1) * 5, 0) / d.land.length) : 0) - d.realms.filter((r) => r.treaty === 'krieg').length * 5));
export const MOODS: [number, string][] = [[0, 'Aufruhr'], [20, 'Murren'], [40, 'Zufrieden genug'], [60, 'Gut gelaunt'], [80, 'Begeistert']];
export const moodWord = (n: number) => MOODS.filter(([at]) => n >= at).at(-1)![1];
/** 50 = normal work, a happy place earns up to a quarter more. */
export const moodFactor = (n: number) => 0.75 + n / 200;

export function costOf(type: string, to: number): Required<Pick<Goods, 'gold' | 'holz' | 'stein'>> & { days: number } { const b = buildingType(type)!; return { gold: lv(b.cost, to), holz: lv(b.wood, to), stein: lv(b.stone, to), days: lv(b.days, to) }; }
/** Repairing costs the share that is broken, and half the time. */
export function repairOf(b: Building) { const c = costOf(b.type, b.level), f = Math.min(100, b.damage ?? 0) / 100; return { gold: Math.ceil((c.gold * f) / 2), holz: Math.ceil((c.holz * f) / 2), stein: Math.ceil((c.stein * f) / 2), days: Math.max(1, Math.ceil((c.days * f) / 2)) }; }
/** What stands in the way of building it, or null. */
export function cannotBuild(d: StrongholdData, type: string): string | null {
  const b = buildingType(type), l = levelOf(d, type);
  if (!b) return 'Das kennt hier niemand.'; if (d.sites.some((s) => s.type === type)) return 'Daran wird schon gebaut.'; if (l >= 3) return 'Größer geht es nicht.';
  if (b.needs && !levelOf(d, b.needs)) return `Braucht zuerst: ${buildingType(b.needs)!.name}`;
  if ((d.buildings.find((x) => x.type === type)?.damage ?? 0) > 0) return 'Erst muss es repariert werden.';
  return null;
}
/** Missing materials can be bought at a price. */
export const missingFor = (d: StrongholdData, need: Goods) => RES.flatMap((r) => { const n = Math.max(0, (need[r.id] ?? 0) - (d.res[r.id] ?? 0)); return n ? [{ ...r, n }] : []; });
export const priceOfMissing = (l: { n: number; price: number }[]) => l.reduce((s, x) => s + x.n * x.price, 0);

/** Days on the building sites. Two sites at once get half the hands each. Returns what is finished. */
export function buildOn(d: StrongholdData, days: number): { data: StrongholdData; done: Site[] } {
  const busy = d.sites.filter((s) => s.working).length, pace = busy > 1 ? 1 / Math.sqrt(busy) : 1, done: Site[] = [];
  let buildings = d.buildings; const sites = d.sites.flatMap((s) => {
    if (!s.working) return [s];
    const n = { ...s, done: Math.min(s.days, Math.round((s.done + days * pace) * 100) / 100) };
    if (n.done < n.days - 1e-9) return [n];
    done.push(n); buildings = finishSite(buildings, n); return [];
  });
  return { data: { ...d, sites, buildings }, done };
}
export const finishSite = (l: Building[], s: Site): Building[] => (l.some((b) => b.type === s.type) ? l.map((b) => (b.type === s.type ? { ...b, level: s.repair ? b.level : s.to, damage: 0 } : b)) : [...l, { type: s.type, level: s.to }]);

// ------------------------------------------------------------------ people under arms
export interface UnitType { id: string; name: string; text: string; /** strength per head */ might: number; hire: number; /** gold per head and month */ wage: number; walls: number; needs?: string }
export const UNITS: UnitType[] = [
  { id: 'miliz', name: 'Miliz', text: 'Bauern mit Mistgabeln und Meinung', might: 1, hire: 1, wage: 0.3, walls: 0.2 },
  { id: 'fuss', name: 'Fußsoldaten', text: 'Schild an Schild', might: 2, hire: 5, wage: 1, walls: 0.4 },
  { id: 'schuetzen', name: 'Bogenschützen', text: 'Auf Mauern doppelt so wertvoll', might: 1.8, hire: 6, wage: 1.1, walls: 0.2 },
  { id: 'reiter', name: 'Reiterei', text: 'Schnell, teuer, unaufhaltsam bergab', might: 4, hire: 25, wage: 3, walls: 0.1, needs: 'stall' },
  { id: 'soeldner', name: 'Söldner', text: 'Treu bis zum letzten Zahltag', might: 3, hire: 4, wage: 3.5, walls: 0.5 },
  { id: 'geschuetz', name: 'Belagerungsgerät', text: 'Zählt je Maschine, nicht je Kopf', might: 6, hire: 120, wage: 6, walls: 12, needs: 'schmiede' },
];
export const unitOf = (id: string) => UNITS.find((u) => u.id === id) ?? UNITS[0];
export const SKILLS = ['', 'Grün', 'Geübt', 'Kampferprobt', 'Elite'];
export const mightOf = (t: Pick<Troop, 'unit' | 'count' | 'skill'>) => t.count * unitOf(t.unit).might * (0.7 + t.skill * 0.2);
export const heads = (d: StrongholdData) => d.troops.reduce((s, t) => s + t.count + (t.wounded ?? 0), 0);
export const ROLES: [string, number][] = [['Verwalter', 12], ['Kastellan', 15], ['Köchin', 4], ['Knecht oder Magd', 1.5], ['Baumeister', 14], ['Heilerin', 10], ['Hofmagier', 40], ['Waffenmeister', 15], ['Schreiber', 7], ['Falknerin', 6], ['Spion', 18]];
export const TAXES = ['Keine', 'Milde', 'Übliche', 'Harte'];

// ------------------------------------------------------------------ settlement
export interface Line { label: string; part: 'ein' | 'aus'; gold?: number; nahrung?: number; holz?: number; stein?: number; eisen?: number }
export interface Settlement { lines: Line[]; total: Record<Res | 'gold', number>; mood: number; loyalty: Record<Id, number>; notes: string[] }
/** One month. Pure: shows what would happen, the game master confirms it. */
export function settle(d: StrongholdData): Settlement {
  const f = moodFactor(d.mood), lines: Line[] = [], notes: string[] = [], put = (l: Line) => { for (const k of ['gold', 'nahrung', 'holz', 'stein', 'eisen'] as const) if (l[k]) l[k] = Math.round(l[k]!); if (l.gold || l.nahrung || l.holz || l.stein || l.eisen) lines.push(l); };
  for (const b of d.buildings) { const t = buildingType(b.type); if (!t?.makes || !b.level) continue; const l: Line = { label: wordOf(b.type, b.level), part: 'ein' }; for (const [k, v] of Object.entries(t.makes)) l[k as Res] = lv(v as Three, b.level) * whole(b) * f; put(l); }
  for (const l of d.land) put({ label: `Steuern aus ${l.name}`, part: 'ein', gold: l.people * [0, 0.05, 0.1, 0.17][l.tax] * (0.4 + l.loyalty / 125) });
  for (const r of d.realms) { if (r.treaty === 'handel') put({ label: `Handel mit ${r.name}`, part: 'ein', gold: Math.max(0, r.gold) }); if (r.treaty === 'tribut-ein') put({ label: `Tribut von ${r.name}`, part: 'ein', gold: Math.abs(r.gold) }); if (r.treaty === 'tribut-aus') put({ label: `Tribut an ${r.name}`, part: 'aus', gold: -Math.abs(r.gold) }); }
  put({ label: 'Unterhalt der Gebäude', part: 'aus', gold: -sum(d, 'upkeep') });
  put({ label: 'Löhne', part: 'aus', gold: -d.staff.reduce((s, x) => s + x.count * x.wage, 0) });
  put({ label: 'Sold', part: 'aus', gold: -d.troops.reduce((s, t) => s + (t.count + (t.wounded ?? 0)) * unitOf(t.unit).wage * (levelOf(d, 'kaserne') ? 0.9 : 1), 0) });
  put({ label: 'Verpflegung', part: 'aus', nahrung: -(d.staff.reduce((s, x) => s + x.count, 0) + heads(d)) * 0.6 });
  const total = { gold: 0, nahrung: 0, holz: 0, stein: 0, eisen: 0 }; for (const l of lines) for (const k of Object.keys(total) as (Res | 'gold')[]) total[k] += l[k] ?? 0;
  let mood = d.mood + Math.sign(moodGoal(d) - d.mood) * Math.min(6, Math.abs(moodGoal(d) - d.mood));
  // hungry people eat the treasury
  const hungry = -(d.res.nahrung + total.nahrung);
  if (hungry > 0) { const cost = Math.ceil(hungry * 1.5); lines.push({ label: 'Nahrung teuer zugekauft', part: 'aus', gold: -cost, nahrung: Math.round(hungry) }); total.gold -= cost; total.nahrung += hungry; mood -= 4; notes.push('Die Speicher waren leer.'); }
  if (d.gold + total.gold < 0) { mood -= 12; notes.push('Löhne und Sold bleiben offen.'); }
  const loyalty = Object.fromEntries(d.land.map((l) => [l.id, Math.max(0, Math.min(100, l.loyalty + [5, 2, 0, -5][l.tax] + (mood >= 60 ? 1 : mood < 30 ? -2 : 0)))]));
  if (d.land.some((l) => loyalty[l.id] < 20)) notes.push(`Unruhe in ${d.land.filter((l) => loyalty[l.id] < 20).map((l) => l.name).join(', ')}.`);
  return { lines, total: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, Math.round(v)])) as Settlement['total'], mood: Math.max(0, Math.min(100, Math.round(mood))), loyalty, notes };
}
export function applySettlement(d: StrongholdData, s: Settlement): StrongholdData {
  // half of the wounded return each month, with a healer's house three quarters
  const back = levelOf(d, 'heiler') ? 0.75 : 0.5, res = { ...d.res }; for (const r of RES) res[r.id] = Math.max(0, Math.round(res[r.id] + s.total[r.id]));
  return { ...d, gold: Math.max(0, Math.round((d.gold + s.total.gold) * 100) / 100), res, mood: s.mood, land: d.land.map((l) => ({ ...l, loyalty: s.loyalty[l.id] ?? l.loyalty })), troops: d.troops.map((t) => { const n = Math.ceil((t.wounded ?? 0) * back); return n ? { ...t, count: t.count + n, wounded: (t.wounded ?? 0) - n } : t; }) };
}
export const monthsDue = (d: StrongholdData, day: number) => (d.state !== 'besitz' || d.settled == null ? 0 : Math.max(0, Math.floor((day - d.settled) / 30)));

// ------------------------------------------------------------------ effects of decisions
export interface Fx extends Goods { mood?: number; loyalty?: number; /** percent of all soldiers who leave (negative) or join */ troops?: number; damage?: { type?: string; by: number }; stance?: number }
export function applyFx(d: StrongholdData, fx: Fx): StrongholdData {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n))), n: StrongholdData = { ...d, res: { ...d.res }, gold: Math.max(0, d.gold + (fx.gold ?? 0)), mood: clamp(d.mood + (fx.mood ?? 0)) };
  for (const r of RES) if (fx[r.id]) n.res[r.id] = Math.max(0, n.res[r.id] + fx[r.id]!);
  if (fx.loyalty) n.land = n.land.map((l) => ({ ...l, loyalty: clamp(l.loyalty + fx.loyalty!) }));
  if (fx.stance) n.realms = n.realms.map((r) => ({ ...r, stance: Math.max(-100, Math.min(100, r.stance + fx.stance!)) }));
  if (fx.troops) n.troops = n.troops.map((t) => ({ ...t, count: Math.max(0, Math.round(t.count * (1 + fx.troops! / 100))) })).filter((t) => t.count + (t.wounded ?? 0) > 0);
  if (fx.damage) { const hit = fx.damage.type && levelOf(d, fx.damage.type) ? fx.damage.type : [...d.buildings].filter((b) => b.level).sort((a, b) => (a.damage ?? 0) - (b.damage ?? 0))[0]?.type; n.buildings = n.buildings.map((b) => (b.type === hit ? { ...b, damage: clamp((b.damage ?? 0) + fx.damage!.by) } : b)); }
  return n;
}
export function fxText(fx: Fx): string[] {
  const s = (n: number) => (n > 0 ? `+${n}` : `−${-n}`), out: string[] = [];
  if (fx.gold) out.push(`${s(fx.gold)} GM`); for (const r of RES) if (fx[r.id]) out.push(`${s(fx[r.id]!)} ${r.name}`);
  if (fx.mood) out.push(`Stimmung ${s(fx.mood)}`); if (fx.loyalty) out.push(`Treue ${s(fx.loyalty)}`); if (fx.stance) out.push(`Nachbarn ${s(fx.stance)}`); if (fx.troops) out.push(`Truppen ${s(fx.troops)} %`); if (fx.damage) out.push(`Schaden: ${fx.damage.type ? buildingType(fx.damage.type)?.name : 'ein Gebäude'}`);
  return out;
}
