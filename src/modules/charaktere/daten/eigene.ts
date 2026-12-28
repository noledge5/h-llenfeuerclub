import { ABILITIES, mod, pbForLevel } from '@/core/rules';
import type { Ability, Entity } from '@/core/types';
import type { BackgroundRule, ClassRule, Edition, FeatRule, Gear, LevelFeature, Mods, ResourceRule, SpeciesRule, SubclassRule, Trait } from './typen';

/**
 * Homebrew: own classes, subclasses, species, backgrounds and feats. They are normal entries with
 * `data.own`, this file turns them into the same rules the SRD uses. No database, no React.
 */
export type Count = { kind: 'tabelle'; steps: [number, number][] } | { kind: 'pb' } | { kind: 'stufe' } | { kind: 'mod'; ability: Ability; plus?: number };
export interface OwnResource { id: string; name: string; count: Count; per: 'kurz' | 'lang'; dice?: string }
export interface OwnFeature { id: string; level: number; name: string; text: string; uses?: Trait['uses']; bonus?: Record<string, number> }
export interface OwnClass {
  own: true; hitDie: 6 | 8 | 10 | 12; play?: string; difficulty: 1 | 2 | 3; primary: Ability[]; saves: Ability[]; skillCount: number; skills: string[];
  armor: ClassRule['armor']; weapons: '' | 'einfach' | 'einfach krieg'; tools?: string;
  /** SRD class whose built-in mechanics count too, e.g. unarmoured defence, sneak attack, rage damage */
  like?: string;
  caster?: { kind: 'voll' | 'halb' | 'pakt'; ability: Ability; /** SRD class whose spells may be learned */ list: string } | null;
  subclassLevel: number; features: OwnFeature[]; resources: OwnResource[]; gear: string; gold: number; icon?: string; color?: string;
}
export interface OwnSubclass { own: true; parent: string; features: OwnFeature[] }
export interface OwnSpecies { own: true; size: SpeciesRule['size']; speed: number; darkvision: number; bonus: Partial<Record<Ability, number>>; freeSkills: number; hpPerLevel: number; languages: string; names: string; features: OwnFeature[]; icon?: string }
export interface OwnBackground { own: true; abilities: Ability[]; skills: string[]; tool?: string; feat?: string; languages: number; featureName?: string; featureText?: string; gear: string; gold: number }
export interface OwnFeat { own: true; group: FeatRule['group']; condition?: string; minLevel?: number; bonus?: Record<string, number> }

interface Registry { classes: ClassRule[]; subs: SubclassRule[]; species: SpeciesRule[]; backgrounds: BackgroundRule[]; feats: FeatRule[] }
const reg: Registry = { classes: [], subs: [], species: [], backgrounds: [], feats: [] };
export const OWN: Readonly<Registry> = reg;
let version = 0; const watchers = new Set<() => void>();
export const ownVersion = () => version;
export const watchOwn = (f: () => void) => { watchers.add(f); return () => void watchers.delete(f); };

const both = <T,>(v: T): Record<Edition, T> => ({ 2024: v, 2014: v });
export const countAt = (c: Count, level: number, mods: Mods) => (c.kind === 'pb' ? pbForLevel(level) : c.kind === 'stufe' ? level : c.kind === 'mod' ? Math.max(1, mods[c.ability] + (c.plus ?? 0)) : [...c.steps].sort((a, b) => a[0] - b[0]).reduce((v, [from, n]) => (level >= from ? n : v), 0));
/** "Langschwert, 20 Pfeile, *Schild": a star means it is worn from the start */
export const parseGear = (list: string): Gear[] => list.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = x.match(/^(\*)?\s*(?:(\d+)\s+)?(.+)$/)!; return { name: m[3], qty: m[2] ? Number(m[2]) : 1, equipped: !!m[1] }; });
export const gearText = (g: Gear[]) => g.map((x) => `${x.equipped ? '*' : ''}${(x.qty ?? 1) > 1 ? `${x.qty} ` : ''}${x.name}`).join(', ');
const words = (s?: string) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
const levels = (l: OwnFeature[] = []): LevelFeature[] => [...l].filter((f) => f.name.trim()).sort((a, b) => a.level - b.level).map((f) => ({ level: f.level, name: f.name.trim(), text: f.text, uses: f.uses, bonus: f.bonus }));
const full = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22], half = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15], pact = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const at = (t: number[], l: number) => t[Math.min(20, Math.max(1, l)) - 1];
/** the standard array, best values where the class needs them, then constitution and dexterity */
const spreadOf = (primary: Ability[]): ClassRule['array'] => { const order = [...new Set<Ability>([...primary, 'con', 'dex', 'wis', 'str', 'cha', 'int'])], v = [15, 14, 13, 12, 10, 8]; return ABILITIES.map((a) => v[order.indexOf(a.id)]) as ClassRule['array']; };

const base = (e: Entity<any>) => ({ id: e.id, own: true as const, campaignId: e.campaignId, gone: !!e.deletedAt });
export function classFrom(e: Entity<any>): ClassRule {
  const d = e.data as OwnClass, c = d.caster, primary = d.primary?.length ? d.primary : (['str'] as Ability[]), saves = (d.saves?.length === 2 ? d.saves : ['str', 'con']) as [Ability, Ability];
  return {
    ...base(e), name: e.name, en: '', hitDie: d.hitDie ?? 8, motto: e.summary ?? '', play: d.play ?? '', difficulty: d.difficulty ?? 2, primary, saves, skillCount: Math.min(d.skillCount ?? 2, d.skills?.length ?? 0), skills: d.skills ?? [],
    armor: d.armor ?? [], weapons: d.weapons ?? 'einfach', tools: d.tools || undefined, like: d.like || undefined, icon: d.icon, color: d.color,
    caster: c ? { kind: c.kind, ability: c.ability, list: c.list, cantrips: (l) => (c.kind === 'halb' ? 0 : 2 + (l >= 4 ? 1 : 0) + (l >= 10 ? 1 : 0)), prepared: (l) => at(c.kind === 'voll' ? full : c.kind === 'halb' ? half : pact, l) } : undefined,
    subclassLevel: both(d.subclassLevel ?? 3), subclass: both({ name: '', text: '', features: [] }), features: both(levels(d.features)), asi: [4, 8, 12, 16, 19],
    resources: (d.resources ?? []).filter((r) => r.name.trim()).map((r): ResourceRule => ({ id: r.id, name: r.name, max: (l, m) => countAt(r.count, l, m), per: () => r.per, dice: r.dice ? () => r.dice! : undefined })), array: spreadOf(primary),
    packs: both([{ label: 'Startausrüstung', gear: parseGear(d.gear ?? ''), gold: d.gold ?? 0 }, { label: 'Nur Gold', gear: [], gold: 100 }]),
    quick: { species: 'mensch', species2014: 'mensch-2014', background: 'soldat', plus: [primary[0] === 'con' || primary[0] === 'dex' || primary[0] === 'str' ? primary[0] : 'dex', primary[0] === 'con' ? 'str' : 'con'], skills: d.skills ?? [], cantrips: [], spells: [] },
  };
}
export const subclassFrom = (e: Entity<any>): SubclassRule => ({ ...base(e), parent: (e.data as OwnSubclass).parent, name: e.name, text: e.summary ?? '', features: levels(e.data.features) });
export function speciesFrom(e: Entity<any>): SpeciesRule {
  const d = e.data as OwnSpecies;
  return { ...base(e), name: e.name, edition: 'beide', size: d.size ?? 'Mittelgroß', speed: d.speed ?? 9, darkvision: d.darkvision || undefined, motto: e.summary ?? '', bonus: d.bonus, traits: levels(d.features).map((f) => ({ ...f })), freeSkills: d.freeSkills || undefined, hpPerLevel: d.hpPerLevel || undefined, languages: words(d.languages), names: words(d.names), icon: d.icon };
}
export function backgroundFrom(e: Entity<any>): BackgroundRule {
  const d = e.data as OwnBackground;
  return { ...base(e), name: e.name, edition: 'beide', motto: e.summary ?? '', abilities: d.abilities ?? [], skills: d.skills ?? [], tool: d.tool || undefined, feat: d.feat || undefined, languages: d.languages, feature: d.featureName ? { name: d.featureName, text: d.featureText ?? '' } : undefined, packs: [{ label: 'Startausrüstung', gear: parseGear(d.gear ?? ''), gold: d.gold ?? 0 }, { label: '50 GM', gear: [], gold: 50 }] };
}
export const featFrom = (e: Entity<any>): FeatRule => ({ ...base(e), name: e.name, edition: 'beide', group: (e.data as OwnFeat).group ?? 'allgemein', text: e.summary ?? '', minLevel: e.data.minLevel, condition: e.data.condition || undefined, bonus: e.data.bonus });

/** Entries in the trash stay known, so that figures keep their class, but nobody is offered them. */
export function registerOwn(rows: Entity<any>[]) {
  const l = rows.filter((e) => e.data?.own), of = (k: string) => l.filter((e) => e.kind === k);
  reg.classes = of('class').filter((e) => !e.data.parent).map(classFrom); reg.subs = of('class').filter((e) => e.data.parent).map(subclassFrom);
  reg.species = of('species').map(speciesFrom); reg.backgrounds = of('background').map(backgroundFrom); reg.feats = of('feat').map(featFrom);
  version++; for (const f of watchers) f();
}
/** What may be chosen in a campaign: the library and what belongs to the campaign itself. */
export const offered = <T extends { own?: true; campaignId?: string | null; gone?: boolean }>(list: T[], campaign: string | null | undefined) => list.filter((x) => !x.gone && (!x.campaignId || x.campaignId === campaign));

// ---------------------------------------------------------------- SRD entries as a starting point
const uid = () => Math.random().toString(36).slice(2, 10), ZERO = Object.fromEntries(ABILITIES.map((a) => [a.id, 0])) as Mods;
const feats = (l: (LevelFeature | (Trait & { level?: number }))[]): OwnFeature[] => l.map((f) => ({ id: uid(), level: f.level ?? 1, name: f.name, text: f.text, ...(f.uses ? { uses: f.uses } : {}), ...(f.bonus ? { bonus: f.bonus } : {}) }));
/** Reads the formula of a resource by asking it for every level. */
export function countOf(r: ResourceRule, ed: Edition): Count {
  const v = Array.from({ length: 20 }, (_, i) => r.max(i + 1, ZERO, ed)), hit = ABILITIES.find((a) => r.max(20, { ...ZERO, [a.id]: 5 }, ed) !== v[19]);
  if (hit) { const plus = r.max(20, { ...ZERO, [hit.id]: 5 }, ed) - 5; return { kind: 'mod', ability: hit.id, ...(plus ? { plus } : {}) }; }
  if (v.every((n, i) => n === pbForLevel(i + 1))) return { kind: 'pb' };
  if (v.every((n, i) => n === i + 1)) return { kind: 'stufe' };
  return { kind: 'tabelle', steps: v.flatMap((n, i): [number, number][] => (n !== (v[i - 1] ?? 0) ? [[i + 1, n]] : [])) };
}
export function classData(r: ClassRule, ed: Edition): OwnClass {
  return { own: true, hitDie: r.hitDie, play: r.play, difficulty: r.difficulty, primary: [...r.primary], saves: [...r.saves], skillCount: r.skillCount, skills: [...r.skills], armor: [...((ed === '2014' && r.armor2014) || r.armor)], weapons: r.weapons.includes('krieg') ? 'einfach krieg' : 'einfach', tools: r.tools,
    like: r.like ?? r.id, caster: r.caster ? { kind: r.caster.kind, ability: r.caster.ability, list: r.caster.list ?? r.id } : null, subclassLevel: r.subclassLevel[ed], features: feats(r.features[ed]), resources: r.resources.map((q) => ({ id: q.id, name: q.name, count: countOf(q, ed), per: q.per(1, ed), ...(q.dice ? { dice: q.dice(1, ed) } : {}) })), gear: gearText(r.packs[ed][0]?.gear ?? []), gold: r.packs[ed][0]?.gold ?? 0, icon: r.icon ?? r.id, color: r.color };
}
export const speciesData = (s: SpeciesRule): OwnSpecies => ({ own: true, size: s.size, speed: s.speed, darkvision: s.darkvision ?? 0, bonus: { ...s.bonus }, freeSkills: s.freeSkills ?? 0, hpPerLevel: s.hpPerLevel ?? 0, languages: (s.languages ?? []).join(', '), names: s.names.join(', '), features: [...feats(s.traits), ...(s.options ? feats([s.options.list[0]]) : [])], icon: s.icon ?? s.id });
export const backgroundData = (b: BackgroundRule): OwnBackground => ({ own: true, abilities: [...b.abilities], skills: [...b.skills], tool: b.tool, feat: b.feat, languages: b.languages ?? 0, featureName: b.feature?.name, featureText: b.feature?.text, gear: gearText(b.packs[0]?.gear ?? []), gold: b.packs[0]?.gold ?? 0 });
export const emptyClass = (): OwnClass => ({ own: true, hitDie: 8, difficulty: 2, primary: ['dex'], saves: ['dex', 'wis'], skillCount: 2, skills: ['akrobatik', 'heimlichkeit', 'wahrnehmung', 'ueberleben'], armor: ['leicht'], weapons: 'einfach', caster: null, subclassLevel: 3, features: [], resources: [], gear: '*Lederrüstung, 2 Dolch', gold: 10, icon: 'eigen' });
export const emptySpecies = (): OwnSpecies => ({ own: true, size: 'Mittelgroß', speed: 9, darkvision: 0, bonus: {}, freeSkills: 0, hpPerLevel: 0, languages: '', names: '', features: [] });
export const emptyBackground = (): OwnBackground => ({ own: true, abilities: ['str', 'dex', 'con'], skills: ['athletik', 'wahrnehmung'], languages: 0, gear: 'Reisekleidung, Gürteltasche', gold: 10 });
