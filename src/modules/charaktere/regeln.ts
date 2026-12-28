import { attribute, treffe, zurueck } from '@/core/gestalt';
import { ABILITIES, abilityName, damageName, mod, pbForLevel, SKILLS, XP_BY_LEVEL } from '@/core/rules';
import type { Ability, CharacterData, DamageType, Entity, Feature, Gestalt, InventoryEntry, ItemData } from '@/core/types';
import { BUILTIN, isLight, itemKey } from './daten/ausruestung';
import { classRule } from './daten/klassen';
import { offered, OWN } from './daten/eigene';
import { BACKGROUNDS, backgroundRule, FEATS, SPECIES, speciesRule } from './daten/spezies';
import { CLASSES } from './daten/klassen';
import { type ClassRule, type Edition, type Mods, steps, type SubclassRule } from './daten/typen';

/** Pure rules of the character sheet (SRD 5.1 / 5.2). No database, no React. */
export const edition = (d: Pick<CharacterData, 'rules'>): Edition => (d.rules === '2014' ? '2014' : '2024');
export const totalLevel = (d: Pick<CharacterData, 'classes'>) => Math.max(1, d.classes.reduce((s, c) => s + (c.level || 0), 0));
export const levelForXp = (xp: number) => { let l = 1; XP_BY_LEVEL.forEach((need, i) => { if (xp >= need) l = i + 1; }); return l; };
/** Levels that bring the built-in mechanics of a class. Own classes may borrow them (`like`). */
export const classLevel = (d: Pick<CharacterData, 'classes'>, id: string) => d.classes.filter((c) => { const r = classRule(c.id) ?? classRule(c.name); return r?.id === id || r?.like === id; }).reduce((s, c) => s + c.level, 0);
const levelIn = (d: Pick<CharacterData, 'classes'>, id: string) => d.classes.filter((c) => (classRule(c.id) ?? classRule(c.name))?.id === id).reduce((s, c) => s + c.level, 0);
export const kindOf = (r?: ClassRule) => r?.like ?? r?.id;
/** Own species and backgrounds are found by id, so they may be renamed. */
export const speciesOf = (d: CharacterData) => (d.speciesId ? OWN.species.find((s) => s.id === d.speciesId) : undefined) ?? speciesRule(d.species, edition(d));
export const backgroundOf = (d: CharacterData) => (d.backgroundId ? OWN.backgrounds.find((b) => b.id === d.backgroundId) : undefined) ?? backgroundRule(d.background, edition(d));
/** The SRD subclass of a class and the own ones. */
export const subclassesOf = (r: ClassRule, ed: Edition): (SubclassRule | { id?: undefined; name: string; text: string; features: SubclassRule['features'] })[] => [...(r.subclass[ed].name ? [r.subclass[ed]] : []), ...OWN.subs.filter((s) => s.parent === r.id)];
export const subclassOf = (r: ClassRule, ed: Edition, c?: CharacterData['classes'][number]) => { const l = c?.subclass || c?.subclassId ? subclassesOf(r, ed) : []; return l.find((s) => s.id && s.id === c!.subclassId) ?? l.find((s) => s.name === c!.subclass); };
const hasFeat = (d: CharacterData, name: string) => (d.feats ?? []).some((f) => f.name === name);
const subclassIs = (d: CharacterData, id: string) => { const c = d.classes.find((x) => classRule(x.id)?.id === id), r = classRule(id); return !!c?.subclass && !!r && c.level >= r.subclassLevel[edition(d)] && c.subclass === r.subclass[edition(d)].name; };

// ---------------------------------------------------------------- spell slots
const FULL = [[], [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1]];
/** slots[0] = level 1 … slots[8] = level 9. Pact magic is separate, it comes back on a short rest. */
export function spellSlots(classes: CharacterData['classes'], ed: Edition): { slots: number[]; pact: { count: number; level: number } | null } {
  const casters = classes.map((c) => ({ level: c.level, kind: classRule(c.id)?.caster?.kind })).filter((c) => c.kind && c.level > 0);
  const w = casters.filter((c) => c.kind === 'pakt').reduce((s, c) => s + c.level, 0);
  const normal = casters.filter((c) => c.kind !== 'pakt');
  let level = 0;
  if (normal.length === 1) { const c = normal[0]; level = c.kind === 'voll' ? c.level : ed === '2014' && c.level < 2 ? 0 : Math.ceil(c.level / 2); }
  else level = normal.reduce((s, c) => s + (c.kind === 'voll' ? c.level : ed === '2024' ? Math.ceil(c.level / 2) : Math.floor(c.level / 2)), 0);
  const row = FULL[Math.min(20, level)];
  return { slots: Array.from({ length: 9 }, (_, i) => row[i] ?? 0), pact: w ? { count: steps(w, [1, 1], [2, 2], [11, 3], [17, 4]), level: Math.min(5, Math.ceil(w / 2)) } : null };
}
/** Highest spell level a class may prepare on its own. */
export const maxSpellLevel = (classId: string, level: number, ed: Edition) => { const s = spellSlots([{ id: classId, name: '', level, hitDie: 8 }], ed); const n = s.slots.filter((x) => x > 0).length; return s.pact ? s.pact.level : n; };

// ---------------------------------------------------------------- hit points
export const averageDie = (die: number) => die / 2 + 1;
/** Extra hit points per level that are not constitution (dwarf, draconic sorcery). */
export function bonusHp(d: CharacterData) { return (speciesOf(d)?.hpPerLevel ?? 0) * totalLevel(d) + (subclassIs(d, 'zauberer') ? classLevel(d, 'zauberer') : 0); }
/** Full die at level 1, fixed average afterwards. */
export function fixedHp(d: CharacterData, conMod = mod(d.abilities.con)) {
  let sum = 0;
  d.classes.forEach((c, i) => { for (let l = 1; l <= c.level; l++) sum += Math.max(1, (i === 0 && l === 1 ? c.hitDie : averageDie(c.hitDie)) + conMod); });
  return Math.max(1, sum + bonusHp(d));
}

// ---------------------------------------------------------------- equipment
export type ItemMap = Map<string, Entity<'item'>>;
export const itemMap = (items: Entity<'item'>[]): ItemMap => new Map(items.map((i) => [i.id, i]));
export const itemOf = (e: InventoryEntry, items: ItemMap): ItemData | undefined => (e.itemId ? items.get(e.itemId)?.data : undefined) ?? BUILTIN.get(itemKey(e.name));
const active = (e: InventoryEntry, i?: ItemData) => !!e.equipped && !e.unidentified && (!i?.attunement || !!e.attuned);
export const entryWeight = (e: InventoryEntry, items: ItemMap) => (e.weight ?? itemOf(e, items)?.weight ?? 0) * (e.qty || 0);
export interface Attack { id: string; name: string; bonus: number; damage: string; /** what else a hit does, from the stat block */ note?: string; versatile?: string; type?: DamageType; range?: string; mastery?: string; props: string[]; proficient: boolean; qty?: number }
const add = (dice: string, n: number) => (n ? `${dice}${n > 0 ? '+' : '-'}${Math.abs(n)}` : dice);
const metres = (n: number) => String(n).replace('.', ',');
export const PROP_NAMES: Record<string, string> = { finesse: 'Finesse', leicht: 'Leicht', wurfwaffe: 'Wurfwaffe', vielseitig: 'Vielseitig', zweihaendig: 'Zweihändig', schwer: 'Schwer', weitreichend: 'Weitreichend', geschosse: 'Geschosse', laden: 'Laden' };

/** Weapon and armour training of all classes. Later classes give less (multiclass rules). */
export function training(d: CharacterData) {
  const ed = edition(d), armor = new Set<string>(), weapons = new Set<string>();
  d.classes.forEach((c, i) => {
    const r = classRule(c.id); if (!r) return;
    const a = (ed === '2014' && r.armor2014) || r.armor, w = ((ed === '2014' && r.weapons2014) || r.weapons).split(' ');
    a.filter((x) => i === 0 || (x !== 'schwer' && (r.id !== 'barbar' || x === 'schild'))).forEach((x) => armor.add(x));
    if (i === 0 || w.includes('krieg')) w.forEach((x) => weapons.add(x));
  });
  const free = (d.proficiencies ?? []).join('|').toLowerCase();
  if (free.includes('kriegswaffen')) weapons.add('krieg');
  if (free.includes('einfache waffen')) weapons.add('einfach');
  if (free.includes('schwere rüstung') || (ed === '2014' && subclassIs(d, 'kleriker'))) armor.add('schwer');
  // divine order (cleric) and primal order (druid) of the 2024 rules
  if (d.order === 'schutz') { weapons.add('krieg'); armor.add(classLevel(d, 'kleriker') ? 'schwer' : 'mittel'); }
  if (free.includes('mittlere rüstung')) armor.add('mittel');
  if (free.includes('leichte rüstung')) armor.add('leicht');
  if (free.includes('schilde')) armor.add('schild');
  const s = speciesOf(d)?.id;
  if (s === 'huegelzwerg') ['streitaxt', 'beil', 'leichter-hammer', 'kriegshammer'].forEach((x) => weapons.add(x));
  if (s === 'hochelf') ['langschwert', 'kurzschwert', 'langbogen', 'kurzbogen'].forEach((x) => weapons.add(x));
  return { armor, weapons, knows: (key: string, w: NonNullable<ItemData['weapon']>, name: string) => weapons.has(w.group) || weapons.has(key) || weapons.has(itemKey(name)) || (key === 'armbrust-leicht' && weapons.has('leichte-armbrust')) || (key === 'armbrust-handarmbrust' && weapons.has('handarmbrust')) || (weapons.has('krieg-leicht') && isLight(name, w.properties)) || (weapons.has('krieg-finesse') && w.properties.includes('finesse')) || free.includes(name.toLowerCase()) };
}
export const martialDie = (level: number, ed: Edition) => `1d${ed === '2024' ? steps(level, [1, 6], [5, 8], [11, 10], [17, 12]) : steps(level, [1, 4], [5, 6], [11, 8], [17, 10])}`;

// ---------------------------------------------------------------- everything
export interface Derived {
  level: number; pb: number; scores: Record<Ability, number>; mods: Mods;
  ac: number; acParts: string[]; initiative: number; initiativeAdv: boolean; speed: number; /** other ways to move, only in a shape */ speeds?: Record<string, number>; darkvision: number;
  saves: Record<Ability, { value: number; prof: boolean }>; skills: Record<string, { value: number; prof: number }>;
  passive: number; passiveInsight: number; passiveInvestigation: number;
  attacks: Attack[]; sneak?: string; rage?: number;
  casting: { classId: string; name: string; ability: Ability; dc: number; attack: number; cantrips: number; prepared: number; maxLevel: number }[];
  slots: number[]; pact: { count: number; level: number } | null;
  carried: number; capacity: number; overloaded: boolean; attuned: number;
  /** added to every d20 roll (exhaustion 2024) */
  d20: number; warnings: string[]; maxHpFixed: number;
}

/** Every number of the sheet. In another shape the body's numbers come from its stat block, `data` itself stays as it is. */
export function deriveCharacter(entity: Pick<Entity<'character'>, 'data'>, itemList: Entity<'item'>[] | ItemMap = []): Derived {
  const g = entity.data.gestalt, own = deriveOwn(entity, itemList);
  return g?.block?.abilities ? shaped(entity.data, g, own) : own;
}
/** SRD: a wild shape keeps mind, training and class features, and the better number counts. Any other shape replaces everything. */
function shaped(d: CharacterData, g: Gestalt, own: Derived): Derived {
  const b = g.block, wild = g.art === 'wild', abilities = attribute(d.abilities, g), bare = deriveOwn({ data: { ...d, gestalt: null, abilities, inventory: [] } }, []);
  const mods = Object.fromEntries(ABILITIES.map(({ id }) => [id, mod(abilities[id])])) as Mods, pb = wild ? own.pb : b.pb ?? 2;
  const saves = Object.fromEntries(ABILITIES.map(({ id }) => { const v = b.saves?.[id]; return [id, wild ? { value: Math.max(bare.saves[id].value, v ?? -99), prof: bare.saves[id].prof || (v ?? -99) > bare.saves[id].value } : { value: v ?? mods[id], prof: v !== undefined }]; })) as Derived['saves'];
  const skills = Object.fromEntries(SKILLS.map((s) => { const v = b.skills?.[s.id], w = bare.skills[s.id]; return [s.id, wild ? { value: Math.max(w.value, v ?? -99), prof: Math.max(w.prof, v !== undefined ? 1 : 0) } : { value: v ?? mods[s.ability], prof: v !== undefined ? 1 : 0 }]; }));
  const slow = edition(d) === '2024' ? 1.5 * Math.min(6, d.exhaustion ?? 0) : 0, walk = b.speed.gehen ?? 0, cast = wild && classLevel(d, 'druide') >= 18;
  const attacks: Attack[] = [...(b.actions ?? []), ...(b.bonusActions ?? [])].flatMap((a, i) => (!a.attack ? [] : [{
    id: `gestalt:${i}`, name: a.name, bonus: a.attack.bonus, damage: a.damage?.[0]?.dice ?? '0', type: a.damage?.[0]?.type, props: [], proficient: true,
    range: a.attack.range ? `${metres(a.attack.range[0])}/${metres(a.attack.range[1])} m` : (a.attack.reach ?? 1.5) > 1.5 ? `${metres(a.attack.reach!)} m` : undefined,
    note: [...(a.damage ?? []).slice(1).map((x) => `dazu ${x.dice.replace(/d/g, 'W')} ${x.type ? damageName(x.type) : ''}`.trim()), a.save && `${abilityName(a.save.ability)}-Rettungswurf SG ${a.save.dc}`].filter(Boolean).join(', ') || undefined,
  }]));
  return {
    ...own, pb, scores: abilities, mods, ac: b.ac + (Number(d.acBonus) || 0), acParts: [`${g.name} ${b.ac}`, ...(d.acBonus ? [`Eigener Bonus ${d.acBonus}`] : [])], initiative: wild ? bare.initiative : mods.dex, initiativeAdv: wild && own.initiativeAdv,
    speed: Math.max(0, walk - slow), speeds: Object.fromEntries(Object.entries(b.speed).filter(([k, v]) => k !== 'gehen' && v)), darkvision: b.senses?.dunkelsicht ?? 0,
    saves, skills, passive: 10 + skills.wahrnehmung.value, passiveInsight: 10 + skills['motiv-erkennen'].value, passiveInvestigation: 10 + skills.nachforschungen.value,
    attacks, sneak: undefined, rage: wild ? own.rage : undefined, casting: wild ? own.casting : [],
    warnings: own.casting.length && !cast ? ['In dieser Gestalt kannst du nicht zaubern. Eine laufende Konzentration bleibt bestehen.'] : [],
  };
}
function deriveOwn(entity: Pick<Entity<'character'>, 'data'>, itemList: Entity<'item'>[] | ItemMap = []): Derived {
  const d = entity.data, items = itemList instanceof Map ? itemList : itemMap(itemList), ed = edition(d), level = totalLevel(d);
  const inv = (d.inventory ?? []).map((e) => ({ e, i: itemOf(e, items), key: itemKey((e.itemId && items.get(e.itemId)?.name) || e.name) }));
  const on = inv.filter((x) => active(x.e, x.i));
  // bonuses of worn magic items; attack and damage belong to the weapon itself
  // and what own traits, class features and feats add
  const given = (k: string) => [...(d.features ?? []), ...(d.feats ?? [])].reduce((s, f) => s + (Number(f.bonus?.[k]) || 0), 0);
  const sum = (k: string) => on.reduce((s, x) => s + (Number(x.i?.bonus?.[k]) || 0), 0) + given(k);
  const scores = Object.fromEntries(ABILITIES.map(({ id }) => { const plus = (d.abilities[id] ?? 10) + sum(`abilityPlus:${id}`); return [id, Math.max(plus, ...[...on.map((x) => x.i?.bonus), ...(d.features ?? []).map((f) => f.bonus), ...(d.feats ?? []).map((f) => f.bonus)].map((b) => Number(b?.[`ability:${id}`]) || 0))]; })) as Record<Ability, number>;
  const m = Object.fromEntries(ABILITIES.map(({ id }) => [id, mod(scores[id])])) as Mods;
  const pb = pbForLevel(level) + sum('pb');
  const tr = training(d), warnings: string[] = [];
  const lv = (id: string) => classLevel(d, id);

  // armour class: the best allowed way counts
  const armor = on.find((x) => x.i?.armor && x.i.armor.kind !== 'schild'), shield = on.find((x) => x.i?.armor?.kind === 'schild');
  const extra = on.filter((x) => x !== armor && x !== shield).reduce((s, x) => s + (x.i?.weapon ? 0 : Number(x.i?.bonus?.ac) || 0), 0);
  const shieldAc = shield ? shield.i!.armor!.base + (Number(shield.i!.bonus?.ac) || 0) : 0;
  let ac = 10 + m.dex + shieldAc, parts = ['Ohne Rüstung 10', `GES ${m.dex}`];
  if (armor) {
    const a = armor.i!.armor!, dex = a.kind === 'schwer' ? 0 : a.kind === 'mittel' ? Math.min(a.maxDex ?? 2, m.dex) : m.dex, plus = Number(armor.i!.bonus?.ac) || 0;
    ac = a.base + dex + plus + shieldAc; parts = [`${armor.e.name} ${a.base + plus}`, ...(a.kind === 'schwer' ? [] : [`GES ${dex}`])];
    if (hasFeat(d, 'Verteidigung')) { ac += 1; parts.push('Verteidigung 1'); }
    if (!tr.armor.has(a.kind)) warnings.push(`Nicht geübt in ${armor.e.name}: Nachteil auf STR- und GES-Würfe, kein Zaubern.`);
    if (a.strength && scores.str < a.strength) warnings.push(`${armor.e.name} braucht STR ${a.strength}: 3 m weniger Bewegung.`);
  } else {
    const ways: [number, string[]][] = [];
    if (lv('barbar')) ways.push([10 + m.dex + m.con + shieldAc, ['Ungerüstete Verteidigung 10', `GES ${m.dex}`, `KON ${m.con}`]]);
    if (lv('moench') && !shield) ways.push([10 + m.dex + m.wis, ['Ungerüstete Verteidigung 10', `GES ${m.dex}`, `WEI ${m.wis}`]]);
    if (subclassIs(d, 'zauberer')) ways.push(ed === '2024' ? [10 + m.dex + m.cha + shieldAc, ['Drachenhaut 10', `GES ${m.dex}`, `CHA ${m.cha}`]] : [13 + m.dex + shieldAc, ['Drachenhaut 13', `GES ${m.dex}`]]);
    for (const [v, p] of ways) if (v > ac) { ac = v; parts = p; }
  }
  if (shield) { parts.push(`Schild ${shieldAc}`); if (!tr.armor.has('schild')) warnings.push('Nicht geübt mit Schilden.'); }
  if (extra) { ac += extra; parts.push(`Magie ${extra}`); }
  if (given('ac')) { ac += given('ac'); parts.push(`Merkmale ${given('ac')}`); }
  if (d.acBonus) { ac += Number(d.acBonus); parts.push(`Eigener Bonus ${d.acBonus}`); }

  // saves and skills
  const profSaves = new Set(d.saves ?? []);
  if (lv('moench') >= 14) ABILITIES.forEach((a) => profSaves.add(a.id));
  if (lv('schurke') >= 15) { profSaves.add('wis'); if (ed === '2024') profSaves.add('cha'); }
  const aura = lv('paladin') >= 6 ? Math.max(1, m.cha) : 0, saveBonus = sum('saves') + aura;
  const saves = Object.fromEntries(ABILITIES.map(({ id }) => [id, { value: m[id] + (profSaves.has(id) ? pb : 0) + saveBonus, prof: profSaves.has(id) }])) as Derived['saves'];
  const jack = lv('barde') >= 2 ? 0.5 : 0, athlete = ed === '2014' && lv('kaempfer') >= 7 && subclassIs(d, 'kaempfer');
  const wise = d.order !== 'magie' ? [] : lv('kleriker') ? ['arkane-kunde', 'religion'] : lv('druide') ? ['arkane-kunde', 'naturkunde'] : [];
  const skills = Object.fromEntries(SKILLS.map((s) => {
    const own = d.skills?.[s.id] ?? 0, half = own ? own : athlete && ['str', 'dex', 'con'].includes(s.ability) ? -0.5 : jack;
    const p = half === -0.5 ? Math.ceil(pb / 2) : Math.floor(pb * half);
    return [s.id, { value: m[s.ability] + p + sum(`skill:${s.id}`) + sum('checks') + (wise.includes(s.id) ? Math.max(1, m.wis) : 0), prof: Math.abs(half) }];
  }));
  const p10 = (id: string) => 10 + skills[id].value;

  // weapons in hand
  const monk = lv('moench'), monkOk = monk > 0 && !armor && !shield;
  const inHand = on.filter((x) => x.i?.weapon), melee = inHand.filter((x) => !x.i!.weapon!.ranged);
  const attacks: Attack[] = inHand.map(({ e, i, key }) => {
    const w = i!.weapon!, props = w.properties ?? [], light = isLight(key, props), ranged = !!w.ranged && !props.includes('wurfwaffe') || !!w.ranged && !props.includes('finesse');
    const known = tr.knows(key, w, e.name);
    const isMonk = monkOk && !w.ranged && (w.group === 'einfach' || light) && !props.includes('zweihaendig') && (ed === '2024' || w.group === 'einfach' || key === 'kurzschwert');
    let ab: Ability = w.ranged ? 'dex' : 'str';
    if ((props.includes('finesse') || isMonk) && m.dex > m[ab]) ab = 'dex';
    if (w.ranged && props.includes('finesse') && m.str > m.dex) ab = 'str';
    if (w.ability && !['str', 'dex'].includes(w.ability)) ab = w.ability;
    const attackPlus = (Number(i!.bonus?.attack) || 0) + given('attack') + (ranged && hasFeat(d, 'Bogenschießen') ? 2 : 0);
    const single = !w.ranged && !props.includes('zweihaendig') && melee.length === 1 && hasFeat(d, 'Duellieren');
    const dmg = m[ab] + (Number(i!.bonus?.damage) || 0) + given('damage') + (single ? 2 : 0);
    const die = isMonk && avg(martialDie(monk, ed)) > avg(w.damage) ? martialDie(monk, ed) : w.damage;
    return { id: e.id, name: e.name, bonus: m[ab] + (known ? pb : 0) + attackPlus, damage: add(die, dmg), versatile: w.versatile && !shield ? add(w.versatile, m[ab] + (Number(i!.bonus?.damage) || 0)) : undefined, type: w.type, range: w.range ? `${metres(w.range[0])}/${metres(w.range[1])} m` : props.includes('weitreichend') ? '3 m' : undefined, mastery: ed === '2024' && ['barbar', 'kaempfer', 'paladin', 'waldlaeufer', 'schurke'].some((c) => lv(c)) ? w.mastery : undefined, props: [...(light && !props.includes('leicht') ? ['leicht'] : []), ...props], proficient: known, qty: e.qty > 1 ? e.qty : undefined };
  });
  const fist = monkOk ? Math.max(m.dex, m.str) : m.str;
  attacks.push({ id: 'waffenlos', name: 'Waffenloser Schlag', bonus: fist + pb, damage: monkOk ? add(martialDie(monk, ed), fist) : String(Math.max(0, 1 + m.str)), type: 'wucht', props: [], proficient: true });

  // casting
  const casting = d.classes.flatMap((c) => {
    const r = classRule(c.id); if (!r?.caster || (ed === '2014' && r.caster.kind === 'halb' && c.level < 2)) return [];
    const a = r.caster.ability;
    return [{ classId: r.id, name: r.name, ability: a, dc: 8 + pb + m[a] + sum('spellDc'), attack: pb + m[a] + sum('spellAttack'), cantrips: r.caster.cantrips(c.level) + (d.order === 'magie' && ['kleriker', 'druide'].includes(r.id) ? 1 : 0), prepared: r.caster.prepared(c.level, m, ed), maxLevel: maxSpellLevel(r.id, c.level, ed) }];
  });
  if (!casting.length && d.spellAbility) casting.push({ classId: 'eigen', name: 'Eigene Magie', ability: d.spellAbility, dc: 8 + pb + m[d.spellAbility], attack: pb + m[d.spellAbility], cantrips: 0, prepared: 0, maxLevel: 9 });

  const ex = Math.min(6, d.exhaustion ?? 0), heavy = armor?.i?.armor?.kind === 'schwer';
  let speed = (Number(d.speed) || 9) + sum('speed');
  if (lv('barbar') >= 5 && !heavy) speed += 3;
  if (ed === '2024' && lv('waldlaeufer') >= 6 && !heavy) speed += 3;
  if (monk >= 2 && !armor && !shield) speed += steps(monk, [2, 3], [6, 4.5], [10, 6], [14, 7.5], [18, 9]);
  if (armor?.i?.armor?.strength && scores.str < armor.i.armor.strength && speciesOf(d)?.id !== 'huegelzwerg') speed -= 3;
  if (ed === '2024') speed -= 1.5 * ex; else if (ex >= 5) speed = 0; else if (ex >= 2) speed /= 2;
  const carried = Math.round(inv.reduce((s, x) => s + entryWeight(x.e, items), 0) * 100) / 100;
  // small counts like medium here, a goliath counts one size larger
  const capacity = scores.str * 7.5 * (speciesOf(d)?.id === 'goliath' ? 2 : 1);
  const attuned = (d.inventory ?? []).filter((e) => e.attuned).length;
  if (attuned > (lv('schurke') >= 13 && ed === '2024' && subclassIs(d, 'schurke') ? 4 : 3)) warnings.push('Auf zu viele Gegenstände eingestimmt.');
  if (carried > capacity) warnings.push('Zu schwer beladen.');
  const rogue = lv('schurke'), barb = lv('barbar');
  const species = speciesOf(d);
  return {
    level, pb, scores, mods: m, ac, acParts: parts,
    initiative: m.dex + sum('initiative') + (hasFeat(d, 'Wachsam') ? pb : 0) + Math.floor(pb * (ed === '2014' || jack === 0 ? jack : 0)) + (athlete ? Math.ceil(pb / 2) : 0),
    initiativeAdv: barb >= 7 || (ed === '2024' && subclassIs(d, 'kaempfer')), speed: Math.max(0, speed), darkvision: Math.max(sum('darkvision'), species?.options?.list.find((o) => o.name === d.speciesOption)?.darkvision ?? species?.darkvision ?? 0),
    saves, skills, passive: p10('wahrnehmung'), passiveInsight: p10('motiv-erkennen'), passiveInvestigation: p10('nachforschungen'),
    attacks, sneak: rogue ? `${Math.ceil(rogue / 2)}d6` : undefined, rage: barb ? steps(barb, [1, 2], [9, 3], [16, 4]) : undefined,
    casting, ...spellSlots(d.classes, ed), carried, capacity, overloaded: carried > capacity, attuned,
    d20: ed === '2024' ? -2 * ex : 0, warnings, maxHpFixed: fixedHp(d, m.con),
  };
}
const avg = (dice: string) => { const x = dice.match(/(\d+)d(\d+)/); return x ? (Number(x[1]) * (Number(x[2]) + 1)) / 2 : Number(dice) || 0; };
export const shortForm = (x: Derived): NonNullable<CharacterData['derived']> => ({ ac: x.ac, initiative: x.initiative, passive: x.passive, pb: x.pb, spellDc: x.casting[0]?.dc, spellAttack: x.casting[0]?.attack, level: x.level });

/** Disadvantage from conditions, exhaustion 2014 and armour. The sheet shows the reason and it can be switched off. */
export function autoDisadvantage(d: CharacterData, what: 'probe' | 'angriff' | 'rettung', key: string | undefined, items: ItemMap): string | null {
  if (d.autoNachteil === false) return null;
  const has = (id: string) => (d.conditions ?? []).some((c) => c.id === id), ex = edition(d) === '2014' ? d.exhaustion ?? 0 : 0;
  if (what === 'probe') {
    if (has('vergiftet')) return 'vergiftet'; if (has('veraengstigt')) return 'verängstigt'; if (ex >= 1) return 'erschöpft';
    if (key === 'heimlichkeit' && !d.gestalt && (d.inventory ?? []).some((e) => e.equipped && itemOf(e, items)?.armor?.stealthDisadvantage)) return 'laute Rüstung';
  }
  if (what === 'angriff') { for (const [id, t] of [['vergiftet', 'vergiftet'], ['veraengstigt', 'verängstigt'], ['blind', 'blind'], ['liegend', 'liegend'], ['festgesetzt', 'festgesetzt']]) if (has(id)) return t; if (ex >= 3) return 'erschöpft'; }
  if (what === 'rettung') { if (key === 'dex' && has('festgesetzt')) return 'festgesetzt'; if (ex >= 3) return 'erschöpft'; }
  return null;
}

// ---------------------------------------------------------------- features and resources from the rules
/** Rebuilds everything the rules give. Own entries (id starts with "eigen:") and used charges stay. */
export function applyRules(d: CharacterData): CharacterData {
  const ed = edition(d), level = totalLevel(d), pb = pbForLevel(level), out: Feature[] = [];
  const m = Object.fromEntries(ABILITIES.map(({ id }) => [id, mod(d.abilities[id])])) as Mods;
  const used = new Map((d.features ?? []).map((f) => [f.id, f.uses?.used ?? 0]));
  const s = speciesOf(d);
  for (const t of s?.traits ?? []) if ((t.level ?? 1) <= level) { const id = `spezies:${t.name}`; out.push({ id, name: t.name, text: t.text, ...(t.bonus ? { bonus: t.bonus } : {}), uses: t.uses ? { max: t.uses.max === 'pb' ? pb : t.uses.max, per: t.uses.per, used: used.get(id) } : undefined }); }
  const o = s?.options?.list.find((x) => x.name === d.speciesOption);
  if (o) out.push({ id: `spezies:${o.name}`, name: o.name, text: o.text });
  const bg = backgroundOf(d);
  if (bg?.feature) out.push({ id: `hintergrund:${bg.id}`, name: bg.feature.name, text: bg.feature.text });
  const res: CharacterData['resources'] = [], usedRes = new Map((d.resources ?? []).map((r) => [r.id, r.used]));
  for (const c of d.classes) {
    const r = classRule(c.id); if (!r) continue;
    const sub = subclassOf(r, ed, c);
    const mine = [...r.features[ed].map((f) => ({ ...f, p: r.id })), ...(sub ? sub.features.map((f) => ({ ...f, p: `${r.id}-u` })) : [])].filter((f) => f.level <= c.level).sort((a, b) => a.level - b.level);
    // an improved version replaces the entry of the same name
    const byName = new Map(mine.map((f) => [f.name, f]));
    for (const f of byName.values()) { const id = `klasse:${f.p}:${f.level}:${f.name}`; out.push({ id, name: f.name, text: f.text, ...(f.bonus ? { bonus: f.bonus } : {}), ...(f.uses ? { uses: { max: f.uses.max === 'pb' ? pb : f.uses.max, per: f.uses.per, used: used.get(id) } } : {}) }); }
    for (const q of r.resources) { const max = q.max(c.level, m, ed); const same = res.find((x) => x.id === q.id); if (max > 0 && !same) res.push({ id: q.id, name: ed === '2014' && q.id === 'fokus' ? 'Ki' : q.name, max, used: Math.min(max, usedRes.get(q.id) ?? 0), per: q.per(c.level, ed) }); else if (same) same.max = Math.max(same.max, max); }
  }
  const own = (x: { id?: string }) => !!x.id?.startsWith('eigen:');
  return { ...d, features: [...out, ...(d.features ?? []).filter(own)], resources: [...res, ...(d.resources ?? []).filter(own)] };
}
export const resourceDie = (d: CharacterData, id: string) => { for (const c of d.classes) { const q = classRule(c.id)?.resources.find((x) => x.id === id); if (q?.dice) return q.dice(c.level, edition(d)); } return undefined; };
const oneBack = (d: CharacterData, id: string) => d.classes.some((c) => classRule(c.id)?.resources.find((x) => x.id === id)?.oneOnShort?.(edition(d)));

// ---------------------------------------------------------------- rest
export function shortRest(d: CharacterData, dice: number, heal: number): CharacterData {
  return { ...d, hp: Math.min(d.maxHp, d.hp + Math.max(0, heal)), hitDiceUsed: Math.min(totalLevel(d), (d.hitDiceUsed ?? 0) + dice), pactUsed: 0, deathSaves: heal > 0 ? { success: 0, fail: 0 } : d.deathSaves,
    resources: d.resources.map((r) => (r.per === 'kurz' ? { ...r, used: 0 } : oneBack(d, r.id) ? { ...r, used: Math.max(0, r.used - 1) } : r)),
    features: d.features.map((f) => (f.uses?.per === 'kurz' ? { ...f, uses: { ...f.uses, used: 0 } } : f)) };
}
/** Eight hours are longer than any wild shape. A curse stays on, only its numbers are full again. */
export function longRest(x: CharacterData): CharacterData {
  const d: CharacterData = x.gestalt?.art === 'wild' ? { ...x, ...zurueck(x) } : x, g = d.gestalt?.tp === 'tausch' ? { ...d.gestalt, ueber: undefined, eigen: { ...d.gestalt.eigen, hp: d.gestalt.eigen.maxHp } } : d.gestalt;
  const level = totalLevel(d), ed = edition(d);
  return { ...d, ...(d.gestalt ? { gestalt: g } : {}), hp: d.maxHp, tempHp: 0, hitDiceUsed: ed === '2024' ? 0 : Math.max(0, (d.hitDiceUsed ?? 0) - Math.max(1, Math.floor(level / 2))), pactUsed: 0, slotsUsed: {}, deathSaves: { success: 0, fail: 0 }, exhaustion: Math.max(0, (d.exhaustion ?? 0) - 1), concentration: null,
    inspiration: d.inspiration || (ed === '2024' && speciesOf(d)?.id === 'mensch'),
    resources: d.resources.map((r) => ({ ...r, used: 0 })), features: d.features.map((f) => (f.uses ? { ...f, uses: { ...f.uses, used: 0 } } : f)) };
}

// ---------------------------------------------------------------- damage
export interface HitResult { data: CharacterData; /** difficulty of the concentration save */ concentrationDc?: number; dead?: boolean; down?: boolean; /** the shape this hit ended */ shape?: Gestalt }
export function takeDamage(d: CharacterData, amount: number, crit = false): HitResult {
  const n = Math.max(0, Math.floor(amount)), t = treffe({ hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp ?? 0, gestalt: d.gestalt }, n), rest = n - Math.min(d.tempHp ?? 0, n), { gestalt, ...body } = t.leib;
  const next: CharacterData = { ...d, ...body, ...(d.gestalt ? { gestalt } : {}) }, shape = t.beendet ?? undefined;
  if (!n) return { data: next };
  // the shape is used up and waits for the game master: nobody falls yet
  if (t.wartet && d.gestalt?.tp === 'tausch') return { data: next, concentrationDc: dcOf(d, n) };
  if (d.hp === 0 && rest > 0) { const fail = Math.min(3, d.deathSaves.fail + (crit ? 2 : 1)); const dead = rest >= d.maxHp || fail >= 3; next.deathSaves = { ...d.deathSaves, fail: dead ? 3 : fail }; return { data: next, dead }; }
  if (next.hp === 0) { const dead = t.uebrig >= next.maxHp; next.concentration = null; next.deathSaves = { success: 0, fail: dead ? 3 : 0 }; return { data: next, down: true, dead, shape }; }
  return { data: next, concentrationDc: dcOf(d, n), shape };
}
const dcOf = (d: CharacterData, n: number) => (d.concentration ? Math.min(edition(d) === '2024' ? 30 : 999, Math.max(10, Math.floor(n / 2))) : undefined);
export const heal = (d: CharacterData, amount: number): CharacterData => ({ ...d, hp: Math.min(d.maxHp, d.hp + Math.max(0, Math.floor(amount))), deathSaves: amount > 0 ? { success: 0, fail: 0 } : d.deathSaves });

// ---------------------------------------------------------------- abilities at creation
export const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const pointsSpent = (a: Record<Ability, number>) => ABILITIES.reduce((s, x) => s + (POINT_COST[a[x.id]] ?? 0), 0);
export const cantripDice = (dice: string, level: number) => dice.replace(/^(\d+)d/, (_, n) => `${Number(n) * steps(level, [1, 1], [5, 2], [11, 3], [17, 4])}d`);
export const featsFor = (ed: Edition, group?: string, campaign?: string | null) => [...FEATS, ...offered(OWN.feats, campaign)].filter((f) => (f.edition === ed || f.edition === 'beide') && (!group || f.group === group));
export const backgroundsFor = (ed: Edition, campaign?: string | null) => [...offered(OWN.backgrounds, campaign), ...BACKGROUNDS.filter((b) => b.edition === ed)];
export const speciesFor = (ed: Edition, campaign?: string | null) => [...offered(OWN.species, campaign), ...SPECIES.filter((b) => b.edition === ed)];
export const classesFor = (campaign?: string | null) => [...offered(OWN.classes, campaign), ...CLASSES];
/** ids to look for in the spell library */
export const spellListOf = (classId: string) => classRule(classId)?.caster?.list ?? classRule(classId)?.id ?? classId;

// ---------------------------------------------------------------- level up
export interface LevelUpChoice { classId: string; /** gained without constitution */ hpRoll: number; asi?: Partial<Record<Ability, number>>; feat?: { name: string; text?: string }; subclass?: string; subclassId?: string; skills?: Record<string, number>; spells?: CharacterData['spells'] }
export function levelUpInfo(d: CharacterData, classId: string) {
  const r = classRule(classId), ed = edition(d), now = levelIn(d, classId), next = now + 1, c = d.classes.find((x) => classRule(x.id)?.id === classId);
  if (!r) return null;
  const sub = subclassOf(r, ed, c), hasSub = c?.subclass, kind = kindOf(r)!, choices = subclassesOf(r, ed).filter((x) => !('gone' in x && x.gone));
  const after = d.classes.some((x) => classRule(x.id)?.id === classId) ? d.classes.map((x) => (classRule(x.id)?.id === classId ? { ...x, level: next } : x)) : [...d.classes, { id: r.id, name: r.name, level: 1, hitDie: r.hitDie }];
  const m = Object.fromEntries(ABILITIES.map(({ id }) => [id, mod(d.abilities[id])])) as Mods;
  return {
    rule: r, next, hitDie: r.hitDie, features: r.features[ed].filter((f) => f.level === next), needsSubclass: !hasSub && next >= r.subclassLevel[ed] && choices.length > 0, subclasses: choices,
    subFeatures: sub ? sub.features.filter((f) => f.level === next) : [], asi: r.asi.includes(next), epic: ed === '2024' && next === 19,
    expertise: r.features[ed].some((f) => f.level === next && f.name === 'Expertise') ? 2 : ed === '2024' && next === 2 && ['waldlaeufer', 'magier'].includes(kind) ? 1 : 0, style: ed === '2024' ? ({ kaempfer: 1, paladin: 2, waldlaeufer: 2 } as Record<string, number>)[kind] === next : ({ kaempfer: 1, paladin: 2, waldlaeufer: 2 } as Record<string, number>)[kind] === next,
    slots: spellSlots(after, ed), slotsBefore: spellSlots(d.classes, ed), maxLevel: r.caster ? maxSpellLevel(r.id, next, ed) : 0,
    newCantrips: r.caster ? r.caster.cantrips(next) - (now ? r.caster.cantrips(now) : 0) : 0, newSpells: r.caster ? Math.max(0, r.caster.prepared(next, m, ed) - (now ? r.caster.prepared(now, m, ed) : 0)) : 0, classes: after,
  };
}
export function applyLevelUp(x: CharacterData, c: LevelUpChoice): CharacterData {
  const d: CharacterData = x.gestalt ? { ...x, ...zurueck(x) } : x;
  const info = levelUpInfo(d, c.classId);
  if (!info || totalLevel(d) >= 20 && d.classes.length) return d;
  const before = bonusHp(d), oldCon = mod(d.abilities.con), oldLevel = totalLevel(d), cap = info.epic ? 30 : 20;
  const next: CharacterData = { ...structuredClone(d), classes: info.classes.map((x) => (classRule(x.id)?.id === info.rule.id && c.subclass ? { ...x, subclass: c.subclass, ...(c.subclassId ? { subclassId: c.subclassId } : {}) } : { ...x })) };
  for (const [a, n] of Object.entries(c.asi ?? {})) next.abilities[a as Ability] = Math.min(Math.max(cap, d.abilities[a as Ability]), d.abilities[a as Ability] + (n ?? 0));
  // the capstones of barbarian and monk raise two abilities by 4
  if (info.next === 20 && info.rule.id === 'barbar') for (const a of ['str', 'con'] as const) next.abilities[a] = Math.max(next.abilities[a], Math.min(edition(d) === '2024' ? 25 : 24, next.abilities[a] + 4));
  if (info.next === 20 && info.rule.id === 'moench' && edition(d) === '2024') for (const a of ['dex', 'wis'] as const) next.abilities[a] = Math.max(next.abilities[a], Math.min(25, next.abilities[a] + 4));
  if (c.feat) next.feats = [...(d.feats ?? []), c.feat];
  if (c.skills) next.skills = { ...d.skills, ...c.skills };
  if (c.spells?.length) next.spells = [...(d.spells ?? []), ...c.spells];
  const con = mod(next.abilities.con), gain = Math.max(1, c.hpRoll + con) + (con - oldCon) * oldLevel + bonusHp(next) - before;
  next.maxHp = d.maxHp + gain; next.hp = Math.min(next.maxHp, d.hp + gain);
  return applyRules(next);
}
