import type { Ability } from '@/core/types';

export type Edition = '2024' | '2014';
export interface LevelFeature { level: number; name: string; text: string }
export type Mods = Record<Ability, number>;
export interface ResourceRule {
  id: string;
  name: string;
  /** 0 = not available yet, 99 = unlimited */
  max: (level: number, mods: Mods, ed: Edition) => number;
  per: (level: number, ed: Edition) => 'kurz' | 'lang';
  /** 2024: a short rest gives one use back even though the full refill needs a long rest */
  oneOnShort?: (ed: Edition) => boolean;
  /** die that belongs to it, click rolls it */
  dice?: (level: number, ed: Edition) => string;
}
export interface Gear { name: string; qty?: number; equipped?: boolean }
export interface Pack { label: string; gear: Gear[]; gold: number }
export interface ClassRule {
  id: string;
  name: string;
  /** English name, so that foreign data still finds it */
  en: string;
  hitDie: 6 | 8 | 10 | 12;
  /** one sentence for new players */
  motto: string;
  /** what it feels like at the table */
  play: string;
  difficulty: 1 | 2 | 3;
  primary: Ability[];
  saves: [Ability, Ability];
  skillCount: number;
  skills: string[];
  armor: ('leicht' | 'mittel' | 'schwer' | 'schild')[];
  armor2014?: ('leicht' | 'mittel' | 'schwer' | 'schild')[];
  weapons: string;
  weapons2014?: string;
  tools?: string;
  caster?: { kind: 'voll' | 'halb' | 'pakt'; ability: Ability; cantrips: (level: number) => number; prepared: (level: number, mods: Mods, ed: Edition) => number };
  subclassLevel: Record<Edition, number>;
  subclass: Record<Edition, { name: string; text: string; features: LevelFeature[] }>;
  features: Record<Edition, LevelFeature[]>;
  /** ability score improvement levels */
  asi: number[];
  resources: ResourceRule[];
  /** standard array of the SRD in the order STR GES KON INT WEI CHA */
  array: [number, number, number, number, number, number];
  packs: Record<Edition, Pack[]>;
  quick: { species: string; species2014: string; background: string; plus: [Ability, Ability]; skills: string[]; cantrips: string[]; spells: string[] };
}
export interface Trait { name: string; text: string; /** uses: 'pb' = proficiency bonus */ uses?: { max: number | 'pb'; per: 'kurz' | 'lang' }; /** from this character level on */ level?: number }
export interface SpeciesRule {
  id: string;
  name: string;
  edition: Edition;
  size: 'Klein' | 'Mittelgroß' | 'Mittelgroß oder klein';
  speed: number;
  darkvision?: number;
  motto: string;
  bonus?: Partial<Record<Ability, number>>;
  /** 2014: free points on other abilities */
  freeBonus?: number;
  traits: Trait[];
  /** choose one: lineage, ancestry, legacy */
  options?: { label: string; list: { name: string; text: string; speed?: number; darkvision?: number }[] };
  skills?: string[];
  /** free skills to choose */
  freeSkills?: number;
  /** choose one of these */
  skillChoice?: string[];
  /** extra hit points per level */
  hpPerLevel?: number;
  languages?: string[];
  names: string[];
}
export interface BackgroundRule {
  id: string;
  name: string;
  edition: Edition;
  motto: string;
  abilities: Ability[];
  skills: string[];
  tool?: string;
  feat?: string;
  languages?: number;
  feature?: { name: string; text: string };
  packs: Pack[];
}
export interface FeatRule { id: string; name: string; edition: Edition | 'beide'; group: 'herkunft' | 'allgemein' | 'kampfstil' | 'episch'; text: string; minLevel?: number; condition?: string }

/** "1|Name|Text" per line keeps the long tables readable. */
export const lines = (s: string): LevelFeature[] => s.trim().split('\n').map((l) => { const [level, name, text] = l.split('|').map((x) => x.trim()); return { level: Number(level), name, text }; });
/** Steps: value from this level on. */
export const steps = (level: number, ...pairs: [number, number][]) => { let v = 0; for (const [from, value] of pairs) if (level >= from) v = value; return v; };
