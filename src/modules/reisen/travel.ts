import type { Id } from '@/core/types';

declare module '@/core/types' { interface DataMap { journey: JourneyData } }

export type TerrainId = 'strasse' | 'ebene' | 'huegel' | 'wald' | 'gebirge' | 'sumpf' | 'wueste' | 'kueste' | 'eis' | 'wasser' | 'tiefe';
export type Pace = 'langsam' | 'normal' | 'schnell';
export type TransportId = 'fuss' | 'pferd' | 'kutsche' | 'ruderboot' | 'segelschiff' | 'luftschiff' | 'greif';
export interface Stop { id: Id; name: string; placeId?: Id | null; /** cells on the map of the journey */ x?: number; y?: number; /** way to this stop by hand; without it the map measures */ km?: number | null; /** ground on the way to this stop */ terrain: TerrainId }
export interface Encounter { roll?: number; hit: boolean; text: string; /** only for the game master */ secret?: string }
/** Everything decided for the current day. Nothing here has consequences before the day is closed. */
export interface Today {
  nav?: { who?: string; total?: number; hours: number } | null;
  day?: Encounter | null;
  event?: string | null;
  forage?: { who?: string; total?: number; found: number } | null;
  night?: (Encounter & { watch?: number }) | null;
  /** distance set by hand */
  km?: number | null;
  note?: string;
}
export interface LogDay { id: Id; day: number; /** ingame time at the start */ time: number; km: number; /** km since the start, where the camp stands */ at: number; text: string }
export interface JourneyData {
  status: 'geplant' | 'unterwegs' | 'angekommen' | 'abgebrochen';
  stops: Stop[];
  mapId?: Id | null;
  transport: TransportId;
  pace: Pace;
  /** hours on the road per day */
  hours: number;
  /** km per day by hand */
  kmPerDay?: number | null;
  progress: number;
  day: number;
  startTime?: number | null;
  watch: Id[];
  /** switched-off steps of the day */
  off: string[];
  today: Today;
  log: LogDay[];
  [k: string]: any;
}
export const freshJourney = (): JourneyData => ({ status: 'geplant', stops: [], mapId: null, transport: 'fuss', pace: 'normal', hours: 8, kmPerDay: null, progress: 0, day: 0, startTime: null, watch: [], off: [], today: {}, log: [] });

/** hard = difficult terrain, halves the distance (SRD). nav and forage match the rules module, chance = encounter on a d20 from this number. */
export interface Terrain { id: TerrainId; name: string; along: string; hard: boolean; nav: number; forage: number | null; chance: number; color: string; generator: string }
export const TERRAINS: Terrain[] = [
  { id: 'strasse', name: 'Straße', along: 'auf der Straße', hard: false, nav: 0, forage: 15, chance: 19, color: '#b79a6b', generator: 'strasse' },
  { id: 'ebene', name: 'Offenes Land', along: 'durch offenes Land', hard: false, nav: 10, forage: 15, chance: 18, color: '#8fa24e', generator: 'strasse' },
  { id: 'huegel', name: 'Hügel', along: 'über die Hügel', hard: false, nav: 10, forage: 15, chance: 18, color: '#6f8f4a', generator: 'gebirge' },
  { id: 'kueste', name: 'Küste', along: 'an der Küste entlang', hard: false, nav: 0, forage: 10, chance: 18, color: '#c9b27a', generator: 'kueste' },
  { id: 'wald', name: 'Dichter Wald', along: 'durch dichten Wald', hard: true, nav: 15, forage: 10, chance: 17, color: '#3f7048', generator: 'wald' },
  { id: 'gebirge', name: 'Gebirge', along: 'durch das Gebirge', hard: true, nav: 15, forage: 15, chance: 17, color: '#7d8190', generator: 'gebirge' },
  { id: 'sumpf', name: 'Sumpf', along: 'durch den Sumpf', hard: true, nav: 20, forage: 15, chance: 16, color: '#5f7357', generator: 'sumpf' },
  { id: 'wueste', name: 'Wüste', along: 'durch die Wüste', hard: true, nav: 20, forage: 20, chance: 18, color: '#d2a45a', generator: 'wueste' },
  { id: 'eis', name: 'Eis und Schnee', along: 'über Eis und Schnee', hard: true, nav: 15, forage: 20, chance: 18, color: '#bcd0e2', generator: 'eis' },
  { id: 'tiefe', name: 'Unter der Erde', along: 'durch die Tiefe', hard: true, nav: 15, forage: 20, chance: 16, color: '#5d5068', generator: 'untergrund' },
  { id: 'wasser', name: 'Wasser', along: 'über das Wasser', hard: false, nav: 10, forage: 10, chance: 19, color: '#3f7d95', generator: 'kueste' },
];
export const terrainById = (id?: string | null) => TERRAINS.find((t) => t.id === id) ?? TERRAINS[1];

/** SRD travel pace in metric: 27, 36 and 45 km in a day of 8 hours. */
export const PACES: { id: Pace; name: string; kmh: number; r2024: string; r2014: string }[] = [
  { id: 'langsam', name: 'Langsam', kmh: 27 / 8, r2024: 'Vorteil auf Wahrnehmung und Überleben', r2014: 'Die Gruppe kann schleichen' },
  { id: 'normal', name: 'Normal', kmh: 4.5, r2024: 'Nachteil auf Heimlichkeit', r2014: 'Keine Besonderheit' },
  { id: 'schnell', name: 'Schnell', kmh: 45 / 8, r2024: 'Nachteil auf Wahrnehmung, Überleben und Heimlichkeit', r2014: '−5 auf passive Wahrnehmung' },
];
export const paceById = (id: Pace) => PACES.find((p) => p.id === id) ?? PACES[1];
export interface Transport { id: TransportId; name: string; verb: string; /** km per hour, null = pace of the walkers */ kmh: number | null; hours: number; where: 'land' | 'wasser' | 'luft'; note: string }
export const TRANSPORTS: Transport[] = [
  { id: 'fuss', name: 'Zu Fuß', verb: 'marschiert', kmh: null, hours: 8, where: 'land', note: 'Acht Stunden am Tag, in schwerem Gelände die Hälfte.' },
  { id: 'pferd', name: 'Pferd', verb: 'reitet', kmh: null, hours: 8, where: 'land', note: 'Wie zu Fuß, dazu eine Stunde Galopp mit 12 km.' },
  { id: 'kutsche', name: 'Kutsche', verb: 'fährt', kmh: null, hours: 8, where: 'land', note: 'Trägt Gepäck. Abseits der Straße in schwerem Gelände nur ein Viertel.' },
  { id: 'ruderboot', name: 'Ruderboot', verb: 'rudert', kmh: 2.25, hours: 8, where: 'wasser', note: '2,25 km je Stunde, mit der Strömung mehr.' },
  { id: 'segelschiff', name: 'Segelschiff', verb: 'segelt', kmh: 3, hours: 24, where: 'wasser', note: '3 km je Stunde, Tag und Nacht.' },
  { id: 'luftschiff', name: 'Luftschiff', verb: 'fliegt', kmh: 12, hours: 24, where: 'luft', note: '12 km je Stunde, Tag und Nacht, über alles hinweg.' },
  { id: 'greif', name: 'Greif', verb: 'fliegt', kmh: 12, hours: 8, where: 'luft', note: '12 km je Stunde, das Gelände ist egal.' },
];
export const transportById = (id: TransportId) => TRANSPORTS.find((t) => t.id === id) ?? TRANSPORTS[0];

/** km on good ground in `hours` hours. */
export function reach(transport: TransportId, pace: Pace, hours: number): number {
  const t = transportById(transport), h = Math.max(0, hours), kmh = paceById(pace).kmh;
  if (t.kmh !== null) return t.kmh * h;
  return t.id === 'pferd' && h >= 1 ? kmh * (h - 1) + 12 : kmh * h;
}
export function groundFactor(transport: TransportId, terrain: TerrainId): number {
  const t = transportById(transport), g = terrainById(terrain);
  if (t.where !== 'land' || !g.hard) return 1;
  return t.id === 'kutsche' ? .25 : .5;
}
const round = (n: number) => Math.round(n * 10) / 10;

export interface Leg { from: Stop; to: Stop; km: number; start: number; terrain: TerrainId; measured: boolean }
/** kmPerCell null = no map, then every way is entered by hand (36 km without an entry). */
export function legsOf(stops: Stop[], kmPerCell: number | null): Leg[] {
  let start = 0;
  return stops.slice(1).map((to, i) => {
    const from = stops[i], onMap = kmPerCell !== null && [from.x, from.y, to.x, to.y].every((n) => typeof n === 'number');
    const measured = to.km == null && onMap;
    const km = round(to.km ?? (onMap ? Math.hypot(to.x! - from.x!, to.y! - from.y!) * kmPerCell! : 36));
    const leg = { from, to, km, start, terrain: to.terrain, measured };
    start = round(start + km);
    return leg;
  });
}
export const totalKm = (legs: Leg[]) => (legs.length ? round(legs[legs.length - 1].start + legs[legs.length - 1].km) : 0);
export const legAt = (legs: Leg[], km: number): Leg | undefined => legs.find((l) => km < l.start + l.km - .001) ?? legs[legs.length - 1];
/** Kilometres per cell of a map; battle maps say something useless here, then it is null. */
export function kmPerCell(map?: { kmPerCell?: number; grid?: { unit?: number } } | null): number | null {
  const km = map?.kmPerCell ?? (map?.grid?.unit ?? 0) / 1000;
  return km >= .05 ? km : null;
}

export interface DayPlan { km: number; hours: number; arrived: boolean; /** ground crossed, longest first */ terrains: TerrainId[]; passed: Stop[] }
/** Walks along the route for one day. `budget` = km on good ground, `factor` = weather. */
export function planDay(legs: Leg[], progress: number, j: Pick<JourneyData, 'transport' | 'pace' | 'hours' | 'kmPerDay'>, o: { factor?: number; lost?: number; km?: number | null } = {}): DayPlan {
  const total = totalKm(legs), hours = Math.max(0, j.hours), perHour = hours ? (j.kmPerDay ?? reach(j.transport, j.pace, hours)) / hours : 0;
  let left = Math.max(0, hours - (o.lost ?? 0)), at = progress, used = 0;
  const ground = new Map<TerrainId, number>(), passed: Stop[] = [];
  for (const l of legs) {
    const end = l.start + l.km;
    if (end <= at + .001 && l.km > 0) continue;
    const speed = perHour * groundFactor(j.transport, l.terrain) * (o.factor ?? 1);
    let step = Math.max(0, end - at);
    if (o.km != null) step = Math.min(step, Math.max(0, o.km - (at - progress)));
    else if (speed <= 0) step = 0; else step = Math.min(step, speed * left);
    if (step > 0 || l.km === 0) { ground.set(l.terrain, (ground.get(l.terrain) ?? 0) + step); if (speed > 0) { used += step / speed; left -= step / speed; } at += step; }
    if (at < end - .05) break;
    passed.push(l.to);
  }
  if (!ground.size) { const l = legAt(legs, progress); if (l) ground.set(l.terrain, 0); }
  const arrived = legs.length > 0 && at >= total - .05;
  return { km: round(at - progress), hours: arrived ? round(Math.min(hours, used + (o.lost ?? 0))) : hours, arrived, terrains: [...ground].sort((a, b) => b[1] - a[1]).map(([t]) => t), passed };
}
/** Where the camps will stand, km from the start. The last one is the goal. */
export function camps(legs: Leg[], progress: number, j: Pick<JourneyData, 'transport' | 'pace' | 'hours' | 'kmPerDay'>, factor = 1): number[] {
  const out: number[] = [], total = totalKm(legs);
  for (let at = progress, i = 0; at < total - .05 && i < 400; i++) { const d = planDay(legs, at, j, { factor }); if (d.km <= 0) break; at = round(at + d.km); out.push(at); }
  return out;
}

// ------------------------------------------------------------------ the ground decides the hardest number of the day
export const navDc = (terrains: TerrainId[], weather = 0) => { const dc = Math.max(0, ...terrains.map((t) => terrainById(t).nav)); return dc ? Math.min(25, dc + weather) : 0; };
export const forageDc = (terrains: TerrainId[]) => Math.min(...(terrains.length ? terrains : (['ebene'] as TerrainId[])).map((t) => terrainById(t).forage ?? 20));
export const encounterFrom = (terrains: TerrainId[]) => Math.min(20, ...terrains.map((t) => terrainById(t).chance));

// ------------------------------------------------------------------ supplies (campaign.data.vorraete: nahrung = rations, wasser = litres)
export interface Need { food: number; water: number }
export const needOf = (people: number, waterFactor = 1): Need => ({ food: people, water: people * 4 * waterFactor });
export interface Supply { food: number; water: number; /** hungry persons and missing litres */ missingFood: number; missingWater: number }
export function consume(have: { nahrung?: number; wasser?: number }, need: Need, found = 0): Supply {
  const food = (have.nahrung ?? 0) + found - need.food, water = (have.wasser ?? 0) - need.water;
  return { food: Math.max(0, food), water: Math.max(0, water), missingFood: Math.max(0, -food), missingWater: Math.max(0, -water) };
}
export const daysLeft = (have: { nahrung?: number; wasser?: number }, need: Need) => ({ food: need.food ? Math.floor((have.nahrung ?? 0) / need.food) : 0, water: need.water ? Math.floor((have.wasser ?? 0) / need.water) : 0 });
export function hungerHints(s: Supply, need: Need, rules: string): string[] {
  const out: string[] = [];
  if (s.missingWater > 0) out.push(s.missingWater > need.water / 2 ? 'Weniger als die Hälfte Wasser: 1 Stufe Erschöpfung am Tagesende.' : rules === '2014' ? 'Nur halb getrunken: Konstitutions-Rettungswurf SG 15, sonst 1 Stufe Erschöpfung.' : 'Das Wasser ist knapp, aber mehr als die Hälfte ist da: noch keine Folgen.');
  if (s.missingFood > 0) out.push(rules === '2014' ? 'Zu wenig Essen: Nach 3 Tagen + KON-Modifikator gibt es je Tag 1 Stufe Erschöpfung.' : s.missingFood >= need.food ? 'Kein Essen: Nach 5 Tagen gibt es je Tag 1 Stufe Erschöpfung.' : s.missingFood > need.food / 2 ? 'Weniger als die Hälfte Essen: Konstitutions-Rettungswurf SG 10, sonst 1 Stufe Erschöpfung.' : 'Das Essen ist knapp, aber mehr als die Hälfte ist da: noch keine Folgen.');
  return out;
}
/** Extra hours of a forced march with their difficulty. */
export const marchDc = (hours: number) => (hours > 8 ? 10 + Math.ceil(hours) - 8 : 0);

// ------------------------------------------------------------------ night watch
/** Eight hours of the night shared by the watch: 'von 22:00 bis 00:40'. */
export function watchTimes(n: number, start = 22 * 60): { from: string; to: string }[] {
  const f = (m: number) => { const x = Math.round(m) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
  return Array.from({ length: n }, (_, i) => ({ from: f(start + (i * 480) / n), to: f(start + ((i + 1) * 480) / n) }));
}

// ------------------------------------------------------------------ travel log
const num = (n: number) => String(round(n)).replace('.', ',');
export const km = (n: number) => `${num(n)} km`;
export const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} und ${a[a.length - 1]}`);
const dot = (s: string) => { const t = s.trim(); return !t || /[.!?…“"]$/.test(t) ? t : `${t}.`; };
export interface Story { weather?: string; transport: TransportId; plan: DayPlan; today: Today; off: string[]; watchers: string[]; supply?: Supply | null; goal?: string }
/** One day in plain sentences. */
export function tell(s: Story): string {
  const { today: t, plan: p } = s, on = (k: string) => !s.off.includes(k), out: string[] = [];
  if (s.weather && on('wetter')) out.push(dot(s.weather));
  out.push(p.km > 0 ? `Die Gruppe ${transportById(s.transport).verb} ${num(p.km)} Kilometer ${list(p.terrains.slice(0, 2).map((x) => terrainById(x).along))}.` : 'Die Gruppe kommt heute nicht voran.');
  if (on('weg') && t.nav) out.push(t.nav.hours > 0 ? `${t.nav.who ?? 'Niemand'} ${t.nav.who ? 'verliert' : 'findet'} den Weg${t.nav.who ? '' : ' sofort'}, das kostet ${t.nav.hours === 1 ? 'eine Stunde' : `${t.nav.hours} Stunden`}.` : t.nav.who ? `${t.nav.who} hält sicher die Richtung.` : '');
  if (t.event) out.push(dot(t.event));
  if (on('begegnung') && t.day?.hit && t.day.text) out.push(`Unterwegs: ${dot(t.day.text)}`);
  if (on('suche') && t.forage) out.push(t.forage.found > 0 ? `${t.forage.who ?? 'Die Gruppe'} findet Essen für ${t.forage.found === 1 ? 'eine Tagesration' : `${t.forage.found} Tagesrationen`}.` : `${t.forage.who ?? 'Die Gruppe'} sucht nach Essen und findet nichts.`);
  const goal = p.passed.map((x) => x.name);
  if (p.arrived) out.push(`Am Ende des Tages ist ${s.goal ?? goal[goal.length - 1] ?? 'das Ziel'} erreicht.`);
  else {
    if (goal.length) out.push(`Der Weg führt über ${list(goal)}.`);
    if (on('nacht') && t.night) { const w = t.night.watch != null ? s.watchers[t.night.watch] : undefined; out.push(t.night.hit ? `In der Nacht${w ? `, ${w} hat gerade Wache` : ''}: ${dot(t.night.text || 'Etwas nähert sich dem Lager.')}` : 'Die Nacht am Lagerfeuer bleibt ruhig.'); }
  }
  if (t.note?.trim()) out.push(dot(t.note));
  if (s.supply && on('vorraete')) out.push(s.supply.missingFood || s.supply.missingWater ? `${s.supply.missingFood && s.supply.missingWater ? 'Essen und Wasser reichen' : s.supply.missingFood ? 'Das Essen reicht' : 'Das Wasser reicht'} nicht für alle.` : `Übrig sind ${s.supply.food} ${s.supply.food === 1 ? 'Ration' : 'Rationen'} und ${num(s.supply.water)} Liter Wasser.`);
  return out.filter(Boolean).join(' ');
}

/** Small things by the road, without a fight. */
export const EVENTS: Record<TerrainId, string[]> = {
  strasse: ['Ein Karren mit gebrochener Achse versperrt den Weg, der Fuhrmann flucht in drei Sprachen', 'Am Wegstein liegen frische Blumen und ein Kinderschuh', 'Eine Zollschranke steht da, wo gestern noch keine war', 'Ein Bote galoppiert vorbei und verliert einen versiegelten Brief', 'Pilger teilen ihr Feuer und fragen nach Neuigkeiten'],
  ebene: ['Eine Herde wilder Pferde zieht vorbei, eines trägt noch einen Sattel', 'In der Ferne steht eine Rauchsäule kerzengerade in der Luft', 'Ein einzelner Baum hängt voller kleiner Glocken', 'Im hohen Gras liegt ein verlassenes Lager, die Asche ist noch warm', 'Ein Falke umkreist die Gruppe und lässt einen Ring fallen'],
  huegel: ['Auf der Kuppe stehen neun Steine im Kreis, der zehnte fehlt', 'Ein Hirtenmädchen sucht ein Schaf, das sprechen kann, sagt es', 'Hinter der Kuppe liegt ein Tal, das auf keiner Karte steht', 'Aus einem Hügelgrab weht warme Luft', 'Ein alter Wachturm bietet Schutz und eine gute Aussicht'],
  kueste: ['Die Ebbe legt ein Wrack frei, für ein paar Stunden', 'Am Strand liegt eine Flaschenpost mit einer halben Karte', 'Ein Leuchtturm blinkt am hellen Tag', 'Robben starren alle in dieselbe Richtung', 'Ein Fischer verkauft Muscheln und schlechte Omen'],
  wald: ['Die Vögel verstummen alle auf einmal', 'Jemand hat Zeichen in die Rinde geritzt, alle zeigen zurück', 'Auf einer Lichtung steht ein gedeckter Tisch', 'Eine Hängebrücke aus Wurzeln führt über die Schlucht, sie bewegt sich', 'Ein weißer Hirsch schaut die Gruppe an und wartet'],
  gebirge: ['Das Echo antwortet mit einem Wort, das niemand gerufen hat', 'Ein Pass ist verschüttet, ein Spalt daneben nicht', 'In einer Felsnische sitzt eine Statue und trägt einen echten Mantel', 'Steinböcke fliehen talwärts, obwohl nichts zu sehen ist', 'Eine Schutzhütte, der Holzvorrat ist frisch aufgefüllt'],
  sumpf: ['Irrlichter tanzen genau dort, wo der Weg weitergehen müsste', 'Ein versunkener Kirchturm ragt aus dem Moor, die Glocke hängt noch', 'Der Steg ist frisch geflickt, mit Knochen', 'Ein Kahn treibt vorbei, darin brennt eine Laterne', 'Der Schlamm gibt einen gut erhaltenen Stiefel frei, bewohnt'],
  wueste: ['Eine Oase am Horizont, und diesmal ist sie echt', 'Der Wind legt eine Mauer mit alter Schrift frei', 'Eine Karawane tauscht Wasser gegen Geschichten', 'Fußspuren beginnen mitten im Sand', 'In der Nacht singen die Dünen'],
  eis: ['Unter dem Eis schaut etwas herauf und schwimmt mit', 'Ein Schlitten ohne Hunde, der Tee in der Kanne ist noch warm', 'Nordlichter bilden für einen Moment einen Pfeil', 'Eine Eishöhle leuchtet von innen blau', 'Wolfsspuren begleiten den eigenen Weg'],
  tiefe: ['Pilze leuchten auf, sobald jemand spricht', 'Eine Treppe führt nach oben und endet an der Decke', 'Tropfen fallen im Takt eines Liedes', 'Jemand hat mit Kreide gezählt, bis 212', 'Ein unterirdischer Fluss trägt Papierlaternen vorbei'],
  wasser: ['Ein Schwarm fliegender Fische landet an Deck', 'Ein Boot ohne Besatzung treibt vorbei, der Tisch ist gedeckt', 'Delfine begleiten den Bug, einer trägt ein Halsband', 'Nebel zieht auf, irgendwo läutet eine Glocke', 'Eine Insel, die gestern noch nicht da war'],
};
