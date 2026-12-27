import type { Ability, Entity, Id } from '@/core/types';

/** Chapters of the book, in reading order. */
export const CHAPTERS = [
  { id: 'grundlagen', title: 'Grundlagen', motto: 'Würfel, Vorteil, Boni', color: 'var(--arkan)' },
  { id: 'proben', title: 'Attribute und Fertigkeiten', motto: 'Proben, Rettungswürfe, Beispiele', color: 'var(--gruenspan)' },
  { id: 'kampf', title: 'Kampf', motto: 'Reihenfolge, Bewegung, Angriffe', color: 'var(--blut)' },
  { id: 'aktionen', title: 'Aktionen im Kampf', motto: 'Was du in deinem Zug tun kannst', color: 'var(--glut)' },
  { id: 'schaden', title: 'Schaden, Heilung, Tod', motto: 'Trefferpunkte und was danach kommt', color: 'var(--blut)' },
  { id: 'zustaende', title: 'Zustände', motto: 'Von betäubt bis versteinert', color: 'var(--amethyst)' },
  { id: 'magie', title: 'Magie', motto: 'Plätze, Konzentration, Bereiche', color: 'var(--arkan)' },
  { id: 'erkundung', title: 'Erkundung und Reisen', motto: 'Licht, Wege, Springen, Vorräte', color: 'var(--gruenspan)' },
  { id: 'gefahren', title: 'Rast und Gefahren', motto: 'Schlaf, Gift, Fallen, Wetter', color: 'var(--gold)' },
  { id: 'soziales', title: 'Soziales', motto: 'Reden, bitten, drohen', color: 'var(--amethyst)' },
  { id: 'ausruestung', title: 'Ausrüstung', motto: 'Eigenschaften, Meisterschaften, Rüstung', color: 'var(--glut)' },
  { id: 'leitung', title: 'Für die Spielleitung', motto: 'SG, Stufen, Begegnungen, Schätze', color: 'var(--gold)' },
  { id: 'irrtuemer', title: 'Häufige Irrtümer', motto: 'Was am Tisch oft falsch läuft', color: 'var(--blut)' },
] as const;
export type ChapterId = (typeof CHAPTERS)[number]['id'];
export const chapterOf = (id?: string) => CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
export type Edition = '2024' | '2014';

/** How a house rule relates to the rule in `target`. */
export type HouseMode = 'neu' | 'ergaenzt' | 'ersetzt';

export interface RuleData {
  category: ChapterId;
  /** one sentence for tooltips */
  short: string;
  /** Markdown */
  text2024: string;
  /** only when it differs */
  text2014?: string;
  /** one line: what changed from 2014 to 2024 */
  change?: string;
  example?: string;
  /** 2014 sentence when `short` would be wrong there */
  short2014?: string;
  /** slugs of other rules */
  related: string[];
  keywords: string[];
  /** English name (empty for own texts), many groups use English books */
  english?: string;
  /** words that RuleText links; default: the name. An empty list = never */
  terms?: string[];
  /** house rules only (campaignId is set) */
  house?: boolean;
  mode?: HouseMode;
  target?: Id | null;
  inactive?: boolean;
  [k: string]: any;
}

export type ConditionEnd = 'runden' | 'rettungswurf' | 'kurz' | 'lang' | 'dauerhaft';
/** Homebrew conditions. The 15 standard ones are rules with the id `regel-<ConditionId>`. */
export interface ConditionData {
  color: string;
  icon: string;
  text: string;
  duration: { end: ConditionEnd; rounds?: number; save?: Ability; dc?: number };
  [k: string]: any;
}

declare module '@/core/types' {
  interface DataMap { rule: RuleData; condition: ConditionData }
}

export type Rule = Entity<'rule'>;
export type Condition = Entity<'condition'>;
export const RULE_PREFIX = 'regel-';
export const ruleId = (slug: string) => (slug.startsWith(RULE_PREFIX) ? slug : RULE_PREFIX + slug);
export const slugOf = (id: string) => (id.startsWith(RULE_PREFIX) ? id.slice(RULE_PREFIX.length) : id);
export const textFor = (d: RuleData, e: Edition) => (e === '2014' && d.text2014 ? d.text2014 : d.text2024) ?? '';
