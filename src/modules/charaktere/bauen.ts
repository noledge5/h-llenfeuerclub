import { createEntity, db, newId, updateEntity, type NewEntity } from '@/core/db';
import { ABILITIES, mod } from '@/core/rules';
import { campaignId as activeCampaign } from '@/core/store';
import type { Ability, CharacterData, Entity, Id, InventoryEntry, RuleProfile } from '@/core/types';
import { itemKey } from './daten/ausruestung';
import { classRule, slug } from './daten/klassen';
import { backgroundRule, featRule, speciesRule } from './daten/spezies';
import type { Edition, Gear } from './daten/typen';
import { applyRules, deriveCharacter, fixedHp, type ItemMap, itemMap, shortForm, kindOf } from './regeln';

/** Everything the creation wizard collects. */
export interface Choice {
  rules: RuleProfile;
  species: string;
  speciesOption?: string;
  speciesSkills: string[];
  /** human 2024: a second origin feat */
  extraFeat?: string;
  classId: string;
  background: string;
  /** free background */
  own?: { name: string; skills: string[]; feat?: string };
  base: Record<Ability, number>;
  /** points from background (2024) or species (2014, half-elf) */
  plus: Partial<Record<Ability, number>>;
  skills: string[];
  expertise: string[];
  style?: string;
  languages: string[];
  classPack: number;
  bgPack: number;
  spells: CharacterData['spells'];
  /** spells of the feat "In die Magie eingeweiht", by feat id */
  featSpells: Record<string, CharacterData['spells']>;
  /** cleric and druid 2024: protector or scholar */
  order?: 'schutz' | 'magie';
  name: string;
  player?: string;
  image?: Id;
  traits: NonNullable<CharacterData['traits']>;
}
export const emptyChoice = (rules: RuleProfile): Choice => ({ rules, species: '', speciesSkills: [], classId: '', background: '', base: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }, plus: {}, skills: [], expertise: [], languages: ['Gemeinsprache'], classPack: 0, bgPack: 0, spells: [], featSpells: {}, name: '', traits: {} });
/** Class list behind the feat "In die Magie eingeweiht". */
export const magicFeats = (c: Choice) => (edOf(c.rules) === '2024' ? [...new Set([c.own ? c.own.feat : backgroundRule(c.background, '2024')?.feat, c.extraFeat])].filter((f): f is string => !!f?.startsWith('eingeweihter-')) : []);
export const magicFeatClass = (feat: string) => feat.replace('eingeweihter-', '');
const FEAT_SPELLS: Record<string, [string[], string[]]> = { kleriker: [['Thaumaturgie', 'Widerstand', 'Licht', 'Heilige Flamme'], ['Heilendes Wort', 'Wunden heilen', 'Segnen']], magier: [['Taschenspielerei', 'Botschaft', 'Magierhand', 'Licht'], ['Magie entdecken', 'Federfall']], druide: [['Druidenkunst', 'Sternenlicht', 'Botschaft'], ['Gute Beeren', 'Mit Tieren sprechen']] };
/** Two cantrips and one spell the figure does not know yet. */
export function suggestFeatSpells(feat: string, known: string[]): CharacterData['spells'] {
  const [tricks, first] = FEAT_SPELLS[magicFeatClass(feat)] ?? [[], []], free = (l: string[], n: number) => l.filter((x) => !known.includes(x)).slice(0, n);
  return [...free(tricks, 2).map((name) => ({ name, level: 0, prepared: true })), ...free(first, 1).map((name) => ({ name, level: 1, prepared: true }))];
}
const edOf = (r: RuleProfile): Edition => (r === '2014' ? '2014' : '2024');

/** Abilities including species (2014) or background (2024). */
export function finalAbilities(c: Choice): Record<Ability, number> {
  const s = speciesRule(c.species, edOf(c.rules));
  return Object.fromEntries(ABILITIES.map(({ id }) => [id, Math.min(20, c.base[id] + (edOf(c.rules) === '2014' ? s?.bonus?.[id] ?? 0 : 0) + (c.plus[id] ?? 0))])) as Record<Ability, number>;
}
export function chosenSkills(c: Choice): string[] {
  const s = speciesRule(c.species, edOf(c.rules)), b = backgroundRule(c.background, edOf(c.rules));
  return [...new Set([...(s?.skills ?? []), ...c.speciesSkills, ...(c.own?.skills ?? b?.skills ?? []), ...c.skills])];
}
function gearFor(c: Choice): { gear: Gear[]; gold: number } {
  const ed = edOf(c.rules), a = classRule(c.classId)?.packs[ed][c.classPack], b = backgroundRule(c.background, ed)?.packs[c.bgPack];
  const own = c.background === 'eigen' ? { gear: [{ name: 'Reisekleidung' }, { name: 'Gürteltasche' }] as Gear[], gold: 10 } : undefined;
  return { gear: [...(a?.gear ?? []), ...(b?.gear ?? own?.gear ?? [])], gold: (a?.gold ?? 0) + (b?.gold ?? own?.gold ?? 0) };
}
/** Turns names into inventory entries, linked to the library where the item exists. */
export function toInventory(gear: Gear[], library: Entity<'item'>[]): InventoryEntry[] {
  const byKey = new Map(library.map((i) => [slug(i.name), i])), out: InventoryEntry[] = [];
  for (const g of gear) {
    const hit = byKey.get(itemKey(g.name)) ?? byKey.get(slug(g.name)), same = out.find((o) => o.name === g.name);
    if (same) { same.qty += g.qty ?? 1; same.equipped ||= g.equipped; } else out.push({ id: newId(), itemId: hit?.id ?? null, name: g.name, qty: g.qty ?? 1, equipped: !!g.equipped });
  }
  return out;
}
const allSpells = (c: Choice) => { const seen = new Set<string>(); return [...c.spells, ...magicFeats(c).flatMap((f) => c.featSpells[f] ?? [])].filter((s) => !seen.has(s.name) && !!seen.add(s.name)); };
export function buildCharacter(c: Choice, library: Entity<'item'>[] = []): NewEntity<'character'> {
  const ed = edOf(c.rules), r = classRule(c.classId)!, s = speciesRule(c.species, ed), b = backgroundRule(c.background, ed), opt = s?.options?.list.find((o) => o.name === c.speciesOption);
  const abilities = finalAbilities(c), { gear, gold } = gearFor(c), feat = (id?: string) => { const f = featRule(id); return f ? [{ name: f.name, text: f.text, ...(f.own ? { id: f.id, bonus: f.bonus } : {}) }] : []; };
  const skills: Record<string, number> = {};
  for (const x of chosenSkills(c)) skills[x] = 1;
  for (const x of c.expertise) if (skills[x]) skills[x] = 2;
  let data = {
    rules: c.rules, player: c.player, species: s?.name ?? c.species, speciesOption: opt?.name, ...(s?.own ? { speciesId: s.id } : {}), ...(b?.own && !c.own ? { backgroundId: b.id } : {}), background: c.own?.name || (b?.name ?? c.background), classes: [{ id: r.id, name: r.name, level: 1, hitDie: r.hitDie }], xp: 0, abilities, skills, saves: r.saves,
    languages: [...new Set([...c.languages, ...(s?.languages ?? []).filter((l) => !l.startsWith('Eine'))])], proficiencies: [r.tools, b?.tool].filter(Boolean) as string[],
    feats: [...feat(ed === '2024' ? c.own?.feat ?? b?.feat : undefined), ...feat(c.extraFeat), ...feat(c.style)], features: [], tempHp: 0, hitDiceUsed: 0, deathSaves: { success: 0, fail: 0 }, exhaustion: 0, inspiration: false, conditions: [], slotsUsed: {}, resources: [], spells: allSpells(c), spellAbility: r.caster?.ability ?? (magicFeats(c).length ? magicFeats(c)[0].endsWith('magier') ? 'int' : 'wis' : undefined), order: ['kleriker', 'druide'].includes(kindOf(r)!) && ed === '2024' ? c.order : undefined,
    inventory: toInventory(gear, library), coins: { gm: gold, sm: 0, km: 0 }, speed: opt?.speed ?? s?.speed ?? 9, traits: c.traits, journal: [], hp: 1, maxHp: 1,
  } as CharacterData;
  data = applyRules(data);
  data.maxHp = data.hp = fixedHp(data);
  if (!s && c.species) data.species = c.species;
  // two weapons that need both hands or a bow next to a shield are fine to carry, the first set stays in hand
  const x = deriveCharacter({ data }, itemMap(library));
  data.derived = shortForm(x);
  return { name: c.name || 'Namenlos', summary: summaryOf(data), image: c.image, visibility: 'players', source: 'eigen', data };
}
export const summaryOf = (d: CharacterData) => [d.species, d.classes.map((c) => `${c.name} ${c.level}`).join(', ')].filter(Boolean).join(', ');

const PERSON: Required<Pick<NonNullable<CharacterData['traits']>, 'personality' | 'ideals' | 'bonds' | 'flaws'>>[] = [
  { personality: 'Ich habe zu jeder Lage einen Spruch, auch wenn er nicht passt.', ideals: 'Freundschaft: Niemand bleibt zurück.', bonds: 'Meine kleine Schwester wartet zu Hause auf mich.', flaws: 'Ich kann keinem Rätsel widerstehen, auch keinem gefährlichen.' },
  { personality: 'Ich rede wenig und beobachte viel.', ideals: 'Gerechtigkeit: Wer Schwache quält, bekommt es mit mir zu tun.', bonds: 'Ich trage den Anhänger meiner verschollenen Lehrerin.', flaws: 'Ich traue niemandem, der zu freundlich ist.' },
  { personality: 'Ich lache laut, esse viel und schlafe überall.', ideals: 'Freiheit: Mir sagt niemand, wohin ich gehe.', bonds: 'Mein Heimatdorf hat mir das Leben gerettet, ich schulde ihm alles.', flaws: 'Wenn jemand mich herausfordert, sage ich immer ja.' },
  { personality: 'Ich schreibe alles in mein Notizbuch, wirklich alles.', ideals: 'Wissen: Jede Antwort ist den Weg wert.', bonds: 'Ich suche ein Buch, das meiner Familie gestohlen wurde.', flaws: 'Ich halte Pläne für wichtiger als Pausen.' },
];
const PLACE = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function quickChoice(classId: string, rules: RuleProfile): Choice {
  const ed = edOf(rules), r = classRule(classId)!, q = r.quick, c = emptyChoice(rules), s = speciesRule(ed === '2014' ? q.species2014 : q.species, ed)!, b = backgroundRule(ed === '2014' ? 'akolyth-2014' : q.background, ed)!;
  c.classId = classId; c.species = s.id; c.speciesOption = s.options?.list[0].name; c.background = b.id;
  ABILITIES.forEach((a, i) => { c.base[a.id] = r.array[i]; });
  if (ed === '2024') c.plus = { [q.plus[0]]: 2, [q.plus[1]]: 1 };
  else if (s.freeBonus) c.plus = Object.fromEntries(ABILITIES.filter((a) => !s.bonus?.[a.id]).sort((x, y) => c.base[y.id] - c.base[x.id]).slice(0, s.freeBonus).map((a) => [a.id, 1]));
  const taken = new Set([...b.skills, ...(s.skills ?? [])]);
  c.skills = [...q.skills, ...r.skills].filter((x) => !taken.has(x) && (taken.add(x), true)).slice(0, r.skillCount);
  const free = (from: string[], n: number) => { for (const x of from) { if (!n) break; if (!chosenSkills(c).includes(x)) { c.speciesSkills.push(x); n--; } } };
  if (s.skillChoice) free(['wahrnehmung', ...s.skillChoice], 1);
  if (s.freeSkills) free(['wahrnehmung', 'heimlichkeit', 'athletik', 'ueberzeugen'], s.freeSkills);
  if (ed === '2024' && s.id === 'mensch') c.extraFeat = b.feat === 'wachsam' ? 'wilder-angreifer' : 'wachsam';
  if (kindOf(r) === 'schurke') c.expertise = ['heimlichkeit', 'fingerfertigkeit', 'wahrnehmung', 'akrobatik'].filter((x) => chosenSkills(c).includes(x)).slice(0, 2);
  if (kindOf(r) === 'kaempfer') c.style = 'verteidigung';
  c.spells = [...q.cantrips.map((name) => ({ name, level: 0, prepared: true })), ...(r.caster?.kind === 'halb' && ed === '2014' ? [] : q.spells).map((name) => ({ name, level: 1, prepared: true }))];
  for (const f of magicFeats(c)) c.featSpells[f] = suggestFeatSpells(f, c.spells.map((x) => x.name));
  if (ed === '2024' && ['kleriker', 'druide'].includes(kindOf(r)!)) c.order = 'schutz';
  c.languages = ['Gemeinsprache', ed === '2024' ? 'Elfisch' : 'Zwergisch', 'Drakonisch'];
  c.name = PLACE(s.names); c.traits = PLACE(PERSON);
  return c;
}
export const quickBuild = (classId: string, rules: RuleProfile, library: Entity<'item'>[] = []) => buildCharacter(quickChoice(classId, rules), library);
/** Links spell names to the library and drops doubles. */
export async function linkSpells(spells: CharacterData['spells']): Promise<CharacterData['spells']> {
  const all = await db.entities.where('kind').equals('spell').toArray(), by = new Map(all.filter((s) => !s.deletedAt).map((s) => [slug(s.name), s]));
  const seen = new Set<string>();
  return spells.map((s) => { const hit = s.spellId ? undefined : by.get(slug(s.name)); return hit ? { ...s, spellId: hit.id, name: hit.name, level: hit.data.level } : s; }).filter((s) => !seen.has(s.name) && !!seen.add(s.name));
}
/** Writes the character into the active campaign and adds it to the party. */
export async function saveNew(init: NewEntity<'character'>): Promise<Entity<'character'>> {
  const campaignId = activeCampaign();
  init.data!.spells = await linkSpells(init.data!.spells ?? []);
  const e = await createEntity('character', { ...init, campaignId });
  if (campaignId) await updateEntity<'campaign'>(campaignId, (c) => { c.data.party = [...(c.data.party ?? []).filter((x) => x !== e.id), e.id]; });
  return e;
}
export const loadItems = async () => (await db.entities.where('kind').equals('item').toArray()) as Entity<'item'>[];
export async function quickStart(classId: string, rules: RuleProfile) { return saveNew(quickBuild(classId, rules, await loadItems())); }

/** Characters made before the library was there get their spells and items linked by name. */
export async function relink() {
  const rows = (await db.entities.where('kind').equals('character').toArray()) as Entity<'character'>[], open = rows.filter((e) => !e.deletedAt && (e.data.spells?.some((s) => !s.spellId) || e.data.inventory?.some((i) => !i.itemId)));
  if (!open.length) return;
  const byKey = new Map((await loadItems()).filter((i) => i.campaignId === null).map((i) => [slug(i.name), i]));
  for (const e of open) {
    const spells = await linkSpells(e.data.spells ?? []), inventory = (e.data.inventory ?? []).map((i) => (i.itemId ? i : { ...i, itemId: byKey.get(itemKey(i.name))?.id ?? null }));
    const n = (l: any[], k: string) => l.filter((x) => x[k]).length;
    if (n(spells, 'spellId') > n(e.data.spells ?? [], 'spellId') || n(inventory, 'itemId') > n(e.data.inventory ?? [], 'itemId')) await updateEntity<'character'>(e.id, { data: { spells, inventory } }, { version: false });
  }
}

/** Items a character carries, for the derived values. */
export async function itemsOf(d: CharacterData): Promise<ItemMap> { return itemMap(((await db.entities.bulkGet((d.inventory ?? []).map((e) => e.itemId ?? '').filter(Boolean))) as (Entity<'item'> | undefined)[]).filter(Boolean) as Entity<'item'>[]); }
/** Keeps data.derived in step with the sheet, whoever changed it (combat, table, loot). */
export async function refreshDerived(chars: Entity<'character'>[]) {
  for (const e of chars) {
    if (e.deletedAt || !e.data.abilities) continue;
    const s = shortForm(deriveCharacter(e, await itemsOf(e.data)));
    if (JSON.stringify(s) !== JSON.stringify(e.data.derived)) await db.entities.where('id').equals(e.id).modify((x: Entity<'character'>) => { x.data.derived = s; });
  }
}
export const conMod = (d: CharacterData) => mod(d.abilities.con);
