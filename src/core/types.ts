/**
 * The shared contract. Every module reads and writes these shapes, that is what links the app.
 * Change only additively. A module may add the data type of its own kinds by declaration merging:
 *   declare module '@/core/types' { interface DataMap { recipe: RecipeData } }
 */

export type Id = string;

/** Six main areas of the front page. */
export type AreaId = 'zentrale' | 'planen' | 'welt' | 'erstellen' | 'spielen' | 'bibliothek';

export type Kind =
  // zentrale
  | 'campaign' | 'session' | 'todo' | 'note' | 'tracker' | 'layout'
  // planen
  | 'adventure' | 'scene' | 'encounter' | 'quest' | 'handout' | 'dialogue' | 'puzzle' | 'trap'
  // welt
  | 'place' | 'faction' | 'lore' | 'event' | 'npc' | 'calendar' | 'journey' | 'shop' | 'recipe' | 'stronghold' | 'ship' | 'warrant'
  // regeln und inhalte
  | 'character' | 'monster' | 'item' | 'spell' | 'feature' | 'class' | 'species' | 'background' | 'feat' | 'condition' | 'rule'
  // spielen
  | 'map' | 'combat' | 'figure' | 'effect' | 'playlist' | 'sound' | 'table' | 'dicepreset'
  // automatik
  | 'automation' | 'proposal' | 'template';

export interface Link { to: Id; rel: string; note?: string }

/** One table for everything. `data` depends on the kind. */
export interface Entity<K extends Kind = Kind> {
  id: Id;
  kind: K;
  /** null = library, visible in every campaign (SRD content, own templates) */
  campaignId: Id | null;
  name: string;
  /** one line for cards, search and tooltips */
  summary?: string;
  /** asset id of the picture */
  image?: Id;
  tags: string[];
  favorite?: boolean;
  /** 'dm' = only the game master. 'players' = everybody. `knownBy` opens it for single characters. */
  visibility: 'dm' | 'players';
  knownBy?: Id[];
  /** Markdown with [[Name]] links. Players may read it once visibility allows. */
  body?: string;
  /** Markdown. Never leaves the game master's browser. */
  secret?: string;
  data: K extends keyof DataMap ? DataMap[K] : Record<string, any>;
  links: Link[];
  /** 'srd-5.1' | 'srd-5.2' | 'eigen' | 'beispiel' … shown as the source */
  source?: string;
  createdAt: number;
  updatedAt: number;
  /** set = in the trash */
  deletedAt?: number | null;
}

export interface DataMap {
  campaign: CampaignData;
  session: SessionData;
  todo: { done: boolean; due?: number | null; order?: number };
  tracker: TrackerData;
  adventure: AdventureData;
  scene: SceneData;
  encounter: EncounterData;
  quest: QuestData;
  handout: HandoutData;
  place: PlaceData;
  faction: FactionData;
  lore: { type: LoreType; [k: string]: any };
  event: WorldEventData;
  npc: NpcData;
  calendar: CalendarData;
  character: CharacterData;
  monster: MonsterData;
  item: ItemData;
  spell: SpellData;
  map: MapData;
  combat: CombatState;
  figure: FigureData;
  effect: EffectData;
  playlist: PlaylistData;
  table: RandomTableData;
  automation: AutomationData;
  proposal: ProposalData;
}

// ------------------------------------------------------------------ campaign

export type RuleProfile = '2024' | '2014' | 'frei';

export interface CampaignData {
  subtitle?: string;
  rules: RuleProfile;
  /** ingame time in minutes since year 0, day 0 of the calendar. Change it only with advanceTime(). */
  time: number;
  calendarId?: Id | null;
  /** place entity where the party is */
  locationId?: Id | null;
  weather: Weather;
  /** character ids of the party */
  party: Id[];
  progress?: number;
  archived?: boolean;
  /** accent of the panorama: hue shift of the front page scene */
  scenery?: 'glut' | 'frost' | 'wald' | 'wueste' | 'meer' | 'schatten';
  gold?: number;
  [k: string]: any;
}

export type WeatherKind = 'klar' | 'wolkig' | 'regen' | 'gewitter' | 'schnee' | 'nebel' | 'sturm' | 'asche';
export interface Weather { kind: WeatherKind; temperature: number; wind?: number; text?: string }

export interface SessionData {
  number: number;
  /** real date, ms */
  date?: number | null;
  durationMin?: number;
  status: 'geplant' | 'laeuft' | 'fertig';
  startedAt?: number | null;
  endedAt?: number | null;
  checklist?: { id: Id; text: string; done: boolean }[];
  sceneIds?: Id[];
  participants?: string[];
  recap?: string;
  xp?: number;
  [k: string]: any;
}

export interface TrackerData {
  value: number;
  max: number;
  unit?: string;
  style: 'uhr' | 'balken' | 'punkte' | 'countdown' | 'prozent';
  color?: string;
  /** what happens at a value; `done` once fired */
  thresholds?: { at: number; text: string; done?: boolean }[];
  category?: string;
  /** countdowns can run on game time: ingame minute when it ends */
  dueTime?: number | null;
}

// ------------------------------------------------------------------ story

export interface AdventureData {
  level: 'akt' | 'kapitel' | 'abenteuer';
  parentId?: Id | null;
  order?: number;
  status?: 'entwurf' | 'bereit' | 'laeuft' | 'fertig';
  levelRange?: string;
  [k: string]: any;
}

export type SceneType = 'szene' | 'begegnung' | 'ereignis' | 'dialog' | 'entscheidung' | 'ende';
export interface SceneData {
  type: SceneType;
  adventureId?: Id | null;
  /** position in the story graph, px */
  x: number;
  y: number;
  next: { id: Id; to: Id; label?: string; condition?: string }[];
  readAloud?: string;
  checklist?: { id: Id; text: string; done: boolean }[];
  condition?: string;
  consequence?: string;
  placeId?: Id | null;
  mapId?: Id | null;
  encounterId?: Id | null;
  /** playlist entity or built-in mood id */
  music?: string | null;
  npcIds?: Id[];
  done?: boolean;
  /** 'zeit' | 'zufall' | 'ausloeser' for automatic events */
  trigger?: { kind: 'zeit' | 'zufall' | 'ausloeser'; at?: number; chance?: number; event?: string } | null;
  [k: string]: any;
}

export interface QuestData {
  type: 'haupt' | 'neben' | 'persoenlich' | 'geheim' | 'fraktion' | 'wiederkehrend';
  status: 'geruecht' | 'offen' | 'aktiv' | 'erledigt' | 'gescheitert';
  goals: { id: Id; text: string; done: boolean; optional?: boolean; hidden?: boolean }[];
  giverId?: Id | null;
  placeId?: Id | null;
  reward?: { xp?: number; gold?: number; itemIds?: Id[]; text?: string };
  /** ingame minute */
  deadline?: number | null;
  consequence?: string;
  nextQuestIds?: Id[];
  characterId?: Id | null;
  factionId?: Id | null;
  [k: string]: any;
}

export interface HandoutData {
  style: 'brief' | 'pergament' | 'vertrag' | 'steckbrief' | 'tagebuch' | 'zeitung' | 'karte' | 'bild' | 'geheim';
  text: string;
  font?: string;
  seal?: string;
  [k: string]: any;
}

// ------------------------------------------------------------------ world

export type PlaceType = 'universum' | 'ebene' | 'kontinent' | 'reich' | 'region' | 'stadt' | 'dorf' | 'gebaeude' | 'dungeon' | 'wahrzeichen' | 'strasse' | 'geheim' | 'gewaesser' | 'wildnis';
export interface PlaceData {
  type: PlaceType;
  parentId?: Id | null;
  climate?: string;
  population?: number | null;
  government?: string;
  mapId?: Id | null;
  /** state after changes by the party: 'bluehend' … 'zerstoert' */
  state?: string;
  discovered?: boolean;
  [k: string]: any;
}

export interface FactionData {
  type: string;
  leaderId?: Id | null;
  seatId?: Id | null;
  goals?: string;
  influence?: number;
  /** -100 … 100 */
  reputation: number;
  relations?: { to: Id; value: number; note?: string }[];
  [k: string]: any;
}

export type LoreType = 'gott' | 'religion' | 'volk' | 'haus' | 'gesetz' | 'sprache' | 'waehrung' | 'krieg' | 'legende' | 'prophezeiung' | 'magie' | 'politik' | 'sonstiges';

export interface WorldEventData {
  /** ingame minutes; negative = before year 0 */
  time: number;
  endTime?: number | null;
  type: 'geschichte' | 'krieg' | 'katastrophe' | 'gruppe' | 'geplant' | 'feiertag';
  placeId?: Id | null;
  done?: boolean;
  [k: string]: any;
}

export interface NpcData {
  nickname?: string;
  species?: string;
  age?: string;
  gender?: string;
  job?: string;
  origin?: string;
  placeId?: Id | null;
  personality?: string;
  voice?: string;
  motivation?: string;
  goals?: string;
  fears?: string;
  /** -100 (hasst) … 100 (liebt) the party */
  attitude: number;
  status: 'lebt' | 'vermisst' | 'tot';
  factionId?: Id | null;
  relations?: { to: Id; type: string; value: number; note?: string }[];
  /** what this person remembers about the party */
  memories?: { id: Id; time: number; text: string; delta?: number }[];
  schedule?: { from: string; to: string; what: string; placeId?: Id | null }[];
  statblockId?: Id | null;
  begleiter?: Begleiter | null;
  itemIds?: Id[];
  [k: string]: any;
}

export interface CalendarData {
  months: { name: string; days: number; season?: 'fruehling' | 'sommer' | 'herbst' | 'winter' }[];
  weekdays: string[];
  moons: { name: string; cycle: number; shift: number; color?: string }[];
  holidays: { name: string; month: number; day: number; text?: string }[];
  yearName?: string;
  /** hour of sunrise and sunset per season */
  sun?: Record<'fruehling' | 'sommer' | 'herbst' | 'winter', [number, number]>;
}

// ------------------------------------------------------------------ rules: creatures, items, spells

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type DamageType = 'hieb' | 'stich' | 'wucht' | 'feuer' | 'kaelte' | 'blitz' | 'donner' | 'gift' | 'saeure' | 'nekrotisch' | 'strahlend' | 'psychisch' | 'energie';
export type Size = 'winzig' | 'klein' | 'mittel' | 'gross' | 'riesig' | 'gigantisch';
export type ConditionId =
  | 'betaeubt' | 'bewusstlos' | 'bezaubert' | 'blind' | 'erschoepft' | 'festgesetzt' | 'gelaehmt' | 'gepackt'
  | 'kampfunfaehig' | 'liegend' | 'taub' | 'unsichtbar' | 'veraengstigt' | 'vergiftet' | 'versteinert' | (string & {});

export interface Feature { id?: Id; name: string; text: string; uses?: { max: number; per: 'kurz' | 'lang' | 'tag' | 'runde'; used?: number }; /** counted by the character sheet, same keys as magic items */ bonus?: Record<string, number> }
export interface Action extends Feature {
  attack?: { bonus: number; reach?: number; range?: [number, number]; kind?: 'nah' | 'fern' | 'zauber' };
  /** dice like '2d6+3' */
  damage?: { dice: string; type: DamageType }[];
  save?: { ability: Ability; dc: number; half?: boolean };
  area?: Area;
  recharge?: string;
  effect?: string;
  sound?: string;
}
/** size in metres */
export interface Area { shape: 'kegel' | 'kreis' | 'linie' | 'wuerfel' | 'aura'; size: number; width?: number }

export interface StatBlock {
  size: Size;
  type: string;
  alignment?: string;
  ac: number;
  acNote?: string;
  hp: number;
  hitDice?: string;
  /** metres per turn */
  speed: Partial<Record<'gehen' | 'fliegen' | 'schwimmen' | 'klettern' | 'graben', number>>;
  abilities: Record<Ability, number>;
  saves?: Partial<Record<Ability, number>>;
  skills?: Record<string, number>;
  resistances?: DamageType[];
  immunities?: DamageType[];
  vulnerabilities?: DamageType[];
  conditionImmunities?: ConditionId[];
  senses?: { dunkelsicht?: number; blindsicht?: number; erschuetterungssinn?: number; wahrsicht?: number; passiv: number };
  languages?: string;
  cr: number;
  xp: number;
  pb: number;
  traits?: Feature[];
  actions?: Action[];
  bonusActions?: Action[];
  reactions?: Action[];
  legendary?: { count: number; text?: string; actions: Action[] };
  lair?: Action[];
}

export interface MonsterData extends StatBlock {
  family?: string;
  habitat?: string[];
  behaviour?: 'aggressiv' | 'defensiv' | 'taktisch' | 'aengstlich' | 'beschuetzend' | 'hinterhaeltig';
  morale?: number;
  lootTableId?: Id | null;
  phases?: { atHpPercent: number; name: string; text: string }[];
  figureId?: Id | null;
  music?: string | null;
  /** facts players may learn, shown once `known` */
  lore?: { text: string; dc: number; known?: boolean }[];
  [k: string]: any;
}

export type Rarity = 'gewoehnlich' | 'ungewoehnlich' | 'selten' | 'sehr-selten' | 'legendaer' | 'artefakt';
export interface ItemData {
  category: 'waffe' | 'ruestung' | 'schild' | 'schmuck' | 'trank' | 'schriftrolle' | 'magisch' | 'werkzeug' | 'material' | 'quest' | 'ausruestung' | 'munition' | 'behaelter' | 'reittier';
  /** kilogram */
  weight?: number;
  /** price in gold pieces */
  price?: number;
  rarity?: Rarity;
  attunement?: boolean;
  charges?: { max: number; recharge?: string };
  cursed?: boolean;
  unidentified?: { name: string; text?: string } | null;
  weapon?: { damage: string; type: DamageType; versatile?: string; properties: string[]; range?: [number, number]; mastery?: string; ability?: Ability; group: 'einfach' | 'krieg'; ranged?: boolean };
  armor?: { base: number; kind: 'leicht' | 'mittel' | 'schwer' | 'schild'; maxDex?: number | null; strength?: number; stealthDisadvantage?: boolean };
  slot?: 'kopf' | 'hals' | 'ruecken' | 'koerper' | 'haende' | 'finger' | 'taille' | 'fuesse' | 'haupthand' | 'nebenhand' | 'beidhaendig';
  /** automatic bonuses, e.g. { ac: 1, attack: 1, damage: 1, saves: 1, 'ability:str': 19 } */
  bonus?: Record<string, number>;
  capacity?: number;
  consumable?: boolean;
  effect?: string;
  [k: string]: any;
}

export interface SpellData {
  level: number;
  school: 'bannmagie' | 'beschwoerung' | 'erkenntnis' | 'verzauberung' | 'hervorrufung' | 'illusion' | 'nekromantie' | 'verwandlung';
  castingTime: string;
  range: string;
  /** metres, for the table: 0 = self, 1.5 = touch */
  rangeM?: number;
  components: { v?: boolean; s?: boolean; m?: string | false };
  duration: string;
  concentration?: boolean;
  ritual?: boolean;
  classes: string[];
  attack?: 'nah' | 'fern';
  save?: Ability;
  halfOnSave?: boolean;
  damage?: { dice: string; type: DamageType }[];
  heal?: string;
  area?: Area;
  higher?: string;
  /** effect id for the table and sound id */
  effect?: string;
  sound?: string;
  [k: string]: any;
}

/** Another body on loan: wild shape, polymorph, a curse at full moon. See core/gestalt.ts. */
export interface Gestalt {
  id: Id;
  /** name of the new body, "Schwarzbär" */
  name: string;
  /** wild: keeps mind, training and class features. verwandlung: everything becomes the beast's */
  art: 'wild' | 'verwandlung';
  /** tausch: hit points of the beast, what is too much goes on to the owner (5.1). puffer: temporary hit points, with the last one the shape ends (polymorph 5.2). zugabe: some temporary hit points, the own ones stay (wild shape 5.2) */
  tp: 'tausch' | 'puffer' | 'zugabe';
  block: Partial<StatBlock> & Pick<StatBlock, 'size' | 'type' | 'ac' | 'hp' | 'speed' | 'abilities'>;
  monsterId?: Id | null;
  image?: Id | null;
  /** what comes back afterwards; in a fight also armour class, speed and resistances */
  eigen: { hp: number; maxHp: number; tempHp: number; [k: string]: any };
  /** ends by itself at 0 hit points */
  auto: boolean;
  /** took one use of wild shape; undo gives it back */
  kostet?: boolean;
  /** campaign time in minutes */
  bis?: number | null;
  /** combatant who concentrates on it */
  vonId?: Id | null;
  /** damage beyond the last hit point of the shape, kept while it does not end by itself */
  ueber?: number;
}
/** Animal at somebody's side. The person entry (npc) stays a normal person with a stat block. */
export interface Begleiter {
  /** hero */
  von: Id;
  art: 'vertrauter' | 'gefaehrte' | 'reittier' | 'haustier' | 'soeldner';
  hp: number;
  maxHp: number;
  ac: number;
  size: Size;
  /** joins fights by itself */
  dabei: boolean;
  /** acts right after the hero, else rolls an own initiative */
  nach: boolean;
}
export interface CharacterData {
  player?: string;
  /** the body right now, null = the own one */
  gestalt?: Gestalt | null;
  /** beasts this hero knows as wild shapes */
  formen?: Id[];
  rules: RuleProfile;
  species: string;
  background: string;
  /** several entries = multiclass */
  classes: { id: string; name: string; level: number; subclass?: string; /** own subclass */ subclassId?: Id; hitDie: number }[];
  xp: number;
  abilities: Record<Ability, number>;
  /** proficiency: 0.5 half, 1 proficient, 2 expertise */
  skills: Record<string, number>;
  saves: Ability[];
  languages: string[];
  proficiencies: string[];
  feats: { name: string; text?: string; id?: Id; bonus?: Record<string, number> }[];
  /** own species and background, see charaktere/daten/eigene.ts */
  speciesId?: Id;
  backgroundId?: Id;
  features: Feature[];
  hp: number;
  maxHp: number;
  tempHp: number;
  hitDiceUsed: number;
  deathSaves: { success: number; fail: number };
  exhaustion: number;
  inspiration: boolean;
  conditions: { id: ConditionId; rounds?: number | null }[];
  concentration?: string | null;
  /** used slots by level; maximum comes from the rules */
  slotsUsed: Record<number, number>;
  resources: { id: Id; name: string; max: number; used: number; per: 'kurz' | 'lang' }[];
  spells: { spellId?: Id; name: string; level: number; prepared?: boolean }[];
  spellAbility?: Ability;
  inventory: InventoryEntry[];
  coins: { gm: number; sm: number; km: number; pm?: number; em?: number };
  speed: number;
  /** computed by the character module, cached for combat, table and DM screen */
  derived?: { ac: number; initiative: number; passive: number; pb: number; spellDc?: number; spellAttack?: number; level: number };
  appearance?: Record<string, any>;
  traits?: { personality?: string; ideals?: string; bonds?: string; flaws?: string; backstory?: string };
  figureId?: Id | null;
  journal?: { id: Id; at: number; text: string }[];
  [k: string]: any;
}
export interface InventoryEntry { id: Id; itemId?: Id | null; name: string; qty: number; equipped?: boolean; attuned?: boolean; parentId?: Id | null; slot?: string; note?: string; weight?: number; chargesUsed?: number; unidentified?: boolean }

// ------------------------------------------------------------------ map and table

/** All map coordinates are in cells (fields), origin top left, fractions allowed. 1 cell = grid.unit metres. */
export type Pt = [number, number];

export interface MapData {
  type?: 'welt' | 'region' | 'stadt' | 'dungeon' | 'battlemap' | 'innenraum' | 'schiff' | 'hoehle' | 'hex';
  /** size in cells */
  w: number;
  h: number;
  /** pixels per cell of the baked background picture */
  cell: number;
  grid: { type: 'quadrat' | 'hex' | 'keins'; visible: boolean; color?: string; unit: number };
  /** the picture the table draws; the map editor bakes its layers into this asset */
  background?: { assetId?: Id | null; color?: string };
  /** source layers of the map editor, opaque for everybody else */
  editor?: any;
  walls: Wall[];
  lights: Light[];
  tokens: Token[];
  /** interactive things: chests, traps, portals, pins */
  objects?: MapObject[];
  /** difficult ground or hazards as polygons */
  zones?: { id: Id; points: Pt[]; type: 'schwierig' | 'gefahr' | 'wasser' | 'hoehe'; text?: string; hidden?: boolean; /** counts, but the picture shows it already: no hatching */ quiet?: boolean }[];
  drawings?: { id: Id; points: Pt[]; color: string; width: number; dm?: boolean; temporary?: boolean }[];
  templates?: { id: Id; shape: Area['shape']; x: number; y: number; angle: number; size: number; width?: number; color: string; label?: string }[];
  fog: { enabled: boolean; /** ops are replayed in order, cells */ ops: FogOp[]; explored?: string };
  /** 0 dark … 1 daylight */
  ambient: number;
  /** true = players see only what their tokens see */
  vision?: boolean;
  weather?: WeatherKind | null;
  /** where this map belongs to, e.g. a battle: a link in the head of the table */
  back?: { href: string; label: string };
  /** what stands on a hand-made map in the 3D view. Maps of the editor get it from their layers, see sceneryOf() */
  scenery?: Scenery;
  /** true = hit points and conditions do not change the pictures of the figures */
  plainLook?: boolean;
  music?: string | null;
  levels?: { id: Id; name: string; mapId: Id }[];
  [k: string]: any;
}
/** The shape of a map for the 3D view: ground, rock and furniture. Nothing here is secret, all of it is painted on the picture of the map. */
export interface Scenery {
  theme: 'dungeon' | 'hoehle' | 'haus' | 'natur' | 'welt';
  /** terrain samples as packed by the map editor, `res` per cell and edge */
  base: number; res: number; terrain?: string;
  rooms: Pt[][];
  pieces: { t: string; x: number; y: number; /** degrees */ r: number; /** scale */ s: number; f?: boolean }[];
  wood?: boolean;
  /** walls that only block sight, because a house stands there */
  veiled?: [Pt, Pt][];
}
export interface Wall { id: Id; a: Pt; b: Pt; kind: 'wand' | 'tuer' | 'fenster' | 'geheimtuer' | 'gelaende'; open?: boolean; locked?: boolean }
export interface Light { id: Id; x: number; y: number; /** cells */ bright: number; dim: number; color: string; flicker?: 'keins' | 'fackel' | 'magie'; on: boolean; tokenId?: Id | null }
export interface Token {
  id: Id;
  /** centre, in cells */
  x: number;
  y: number;
  /** diameter in cells: 1 mittel, 2 gross, 3 riesig */
  size: number;
  name: string;
  /** character, npc or monster */
  entityId?: Id | null;
  /** asset id; without it the table draws the figure or initials */
  image?: Id | null;
  figureId?: Id | null;
  color?: string;
  side: 'held' | 'gegner' | 'verbuendet' | 'neutral';
  hidden?: boolean;
  rotation?: number;
  elevation?: number;
  hp?: number;
  maxHp?: number;
  conditions?: ConditionId[];
  /** sight in cells: bright vision range and darkvision range */
  vision?: { range: number; dark: number } | null;
  groupId?: Id | null;
  dead?: boolean;
  aura?: { size: number; color: string } | null;
  /** stands here in another shape; `vorher` brings the old look back */
  gestalt?: { id: Id; name: string; monsterId?: Id | null; vorher: { size: number; image?: Id | null; figureId?: Id | null; vision?: Token['vision']; shift: number } } | null;
  /** hero this companion or summoned creature belongs to */
  begleiterVon?: Id | null;
  /** token this one rides on; both move together */
  reitet?: Id | null;
  [k: string]: any;
}
export interface MapObject { id: Id; x: number; y: number; type: 'truhe' | 'falle' | 'portal' | 'hebel' | 'schild' | 'pin' | 'treppe' | 'gegenstand'; name: string; hidden?: boolean; state?: string; entityId?: Id | null; targetMapId?: Id | null; targetXY?: Pt; text?: string }
export type FogOp = { k: 'alles'; v: boolean } | { k: 'rechteck'; v: boolean; a: Pt; b: Pt } | { k: 'pinsel'; v: boolean; r: number; points: Pt[] } | { k: 'flaeche'; v: boolean; points: Pt[] };

// ------------------------------------------------------------------ combat

export interface EncounterData {
  foes: { id: Id; monsterId: Id; count: number; wave?: number; hidden?: boolean; behaviour?: MonsterData['behaviour'] }[];
  mapId?: Id | null;
  placements?: { foeId: Id; n: number; x: number; y: number }[];
  /** where the party gathers when the fight starts; without it at the lower edge */
  heroStart?: { x: number; y: number } | null;
  waves?: { n: number; round: number; text?: string }[];
  goal?: string;
  timeLimit?: number | null;
  hazards?: string[];
  flee?: string;
  music?: string | null;
  loot?: { gold?: number; itemIds?: Id[]; text?: string };
  [k: string]: any;
}

export interface Combatant {
  id: Id;
  name: string;
  /** monster, npc or character entity */
  entityId?: Id | null;
  kind: 'character' | 'monster' | 'npc' | 'frei';
  side: Token['side'];
  initiative: number | null;
  /** characters: written through to the character entity by the combat module */
  hp: number;
  maxHp: number;
  tempHp: number;
  ac: number;
  conditions: { id: ConditionId; rounds?: number | null; source?: string }[];
  concentration?: string | null;
  used?: { aktion?: boolean; bonus?: boolean; reaktion?: boolean; bewegung?: number; legendaer?: number };
  deathSaves?: { success: number; fail: number };
  hidden?: boolean;
  dead?: boolean;
  tokenId?: Id | null;
  morale?: number;
  behaviour?: MonsterData['behaviour'];
  gestalt?: Gestalt | null;
  begleiterVon?: Id | null;
  /** companion: always right behind its hero in the order */
  nach?: boolean;
}
export interface CombatState {
  status: 'vorbereitung' | 'laeuft' | 'pause' | 'fertig';
  encounterId?: Id | null;
  mapId?: Id | null;
  round: number;
  /** index into the initiative order */
  turn: number;
  combatants: Combatant[];
  log: { id: Id; at: number; round: number; text: string; type?: string }[];
  startedAt?: number;
  endedAt?: number | null;
}

// ------------------------------------------------------------------ figures, effects, sound, tables

export interface FigureData {
  /** layers of the figure builder, drawn as SVG by <Figure design={...} /> */
  design: Record<string, any>;
  /** baked pictures */
  tokenAsset?: Id | null;
  portraitAsset?: Id | null;
}

export interface EffectData {
  /** chain of emitters, played by the effect engine */
  steps: { type: string; delay?: number; duration?: number; color?: string; color2?: string; size?: number; count?: number; speed?: number; path?: 'gerade' | 'bogen' | 'spirale' | 'punkt'; [k: string]: any }[];
  sound?: string;
  shake?: number;
  category?: string;
  [k: string]: any;
}

export interface PlaylistData {
  category: 'musik' | 'umgebung' | 'kampf' | 'boss' | 'effekt';
  /** built-in ids ('eingebaut:dorf') or asset ids */
  tracks: { id: Id; src: string; name: string; volume?: number }[];
  shuffle?: boolean;
  loop?: boolean;
  volume?: number;
}

export interface RandomTableData {
  dice?: string;
  category: string;
  /** text may contain dice [[2d6]] and other tables {{Name der Tabelle}} */
  rows: { id: Id; weight: number; text: string; condition?: string; entityId?: Id | null }[];
}

// ------------------------------------------------------------------ automation

export interface AutomationData {
  enabled: boolean;
  /** true = the game master confirms each action first */
  confirm: boolean;
  trigger: { event: string; filter?: Record<string, any> };
  conditions: { left: string; op: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'enthaelt'; right: any }[];
  actions: { type: string; params: Record<string, any>; delay?: number }[];
  runs?: number;
  lastRun?: number;
}
/** a change that waits for the game master's yes */
export interface ProposalData {
  automationId?: Id | null;
  actions: { type: string; params: Record<string, any>; text: string; on: boolean }[];
  status: 'offen' | 'angenommen' | 'abgelehnt';
  reason?: string;
}

// ------------------------------------------------------------------ assets and log

export interface Asset {
  id: Id;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  w?: number;
  h?: number;
  hash?: string;
  tags: string[];
  folder?: string;
  license?: string;
  favorite?: boolean;
  createdAt: number;
}

export interface LogEntry {
  id?: number;
  at: number;
  campaignId: Id | null;
  sessionId?: Id | null;
  type: string;
  text?: string;
  payload?: any;
  /** marked as an important decision */
  marked?: boolean;
}
