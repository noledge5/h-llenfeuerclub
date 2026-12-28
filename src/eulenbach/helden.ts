import type { Ability, CharacterData, Entity, InventoryEntry } from '@/core/types';
import { itemKey } from '@/modules/charaktere/daten/ausruestung';
import { classRule, slug } from '@/modules/charaktere/daten/klassen';
import { featRule } from '@/modules/charaktere/daten/spezies';
import { applyRules, deriveCharacter, shortForm } from '@/modules/charaktere/regeln';
import { designFromEquipment, randomDesign } from '@/modules/figuren/design';
import inhalt from './inhalt.json';
import raw from './klassen.json';
import { make } from './basis';

interface ClassInfo { name: string; hd: number; ab: number[]; bg: string; role: string; saves: number[]; skills: string[]; expertise?: string[]; feat: string; cast?: number; defense?: number; cantrips: string[]; packs: Record<'A' | 'B', { items: string[]; gold: number; armor: string; weapons: string[] }> }
export const CLASSES = raw.klassen as unknown as Record<string, ClassInfo>;
export const SPECIES = raw.voelker as unknown as Record<string, { name: string; label: string; hpBonus?: number; humanFeat?: number; extraSkill?: string[] | null; cantrips: string[] }>;
const FEATS = raw.talente as Record<string, string[]>;

const AB: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const mod = (n: number) => Math.floor((n - 10) / 2);
const CLASS_ID: Record<string, string> = { barbarin: 'barbar', bardin: 'barde', druidin: 'druide', hexenmeisterin: 'hexenmeister', kaempferin: 'kaempfer', klerikerin: 'kleriker', magierin: 'magier', moenchin: 'moench', paladinin: 'paladin', schurkin: 'schurke', waldlaeuferin: 'waldlaeufer', zauberin: 'zauberer' };
/** species of the helper in the words of the rules, with the variant */
const SPECIES_AS: Record<string, [species: string, option?: string]> = { mensch: ['Mensch'], elfin: ['Elf', 'Hochelf'], zwergin: ['Zwerg'], halbling: ['Halbling'], gnomin: ['Gnom', 'Waldgnom'], orkin: ['Ork'], drachenbluetige: ['Drachenblütige'], tieflingin: ['Tiefling', 'Infernalisch'], goliath: ['Goliath', 'Steinriese'], aasimar: ['Aasimar'] };
const FEAT_ID: Record<string, string> = { wild: 'wilder-angreifer', wach: 'wachsam', geuebt: 'geuebt' };
const SKILL: Record<string, string> = { Einsicht: 'motiv-erkennen', Überlebenskunst: 'ueberleben' };
export const skillId = (s: string) => SKILL[s] ?? slug(s);
const SPELL: Record<string, string> = { Feuerblitz: 'Feuerpfeil', 'Schauriger Strahl': 'Unheimlicher Strahl', Jägermal: 'Zeichen des Jägers', Hexenfluch: 'Verhexen' };
/** Spells of grade 1 the helper gives each class. Names of the rules in this app. */
const FIRST: Record<string, string[]> = { bardin: ['Heilendes Wort', 'Wunden heilen', 'Donnerwoge', 'Feenfeuer'], druidin: ['Wunden heilen', 'Gute Beeren', 'Verstricken', 'Donnerwoge'], hexenmeisterin: ['Verhexen', 'Höllischer Tadel', 'Vertrauten finden'], klerikerin: ['Segnen', 'Wunden heilen', 'Heilendes Wort', 'Schild des Glaubens'], magierin: ['Magisches Geschoss', 'Brennende Hände', 'Schild', 'Magierrüstung'], paladinin: ['Segnen', 'Wunden heilen'], waldlaeuferin: ['Zeichen des Jägers', 'Wunden heilen', 'Gute Beeren'], zauberin: ['Magisches Geschoss', 'Schild'] };

const ITEM: Record<string, string> = { handaxt: 'beil', handaexte: 'beil', brecheisen: 'brechstange', fellruestung: 'fell', grossaxt: 'zweihandaxt', grossschwert: 'zweihandschwert', bolzen: 'armbrustbolzen', schleudersteine: 'schleuderkugeln', wurfspeere: 'wurfspeer', wurfpfeile: 'wurfpfeil', fackeln: 'fackel', kerzen: 'kerze', 'trank-der-heilung': 'heiltrank', traenke: 'heiltrank', 'kraeuterkunde-ausruestung': 'kraeuterkundeausruestung', 'tinte-und-feder': 'tinte-flasche-30-ml' };
const OWN: Record<string, string> = { Eulenbrosche: 'eul-ding-brosche', Silberspiegel: 'eul-ding-spiegel', Rindenschuh: 'eul-ding-schuh', 'Schwarzer Samen': 'eul-ding-samen', 'Heddas Tagebuch': 'eul-ding-tagebuch', 'Schulabzeichen (Lehrling)': 'eul-ding-abzeichen' };
/** "8 Wurfspeere", "Seil (15 m)", "Kampfstab (Arkaner Fokus)": number, name and the entry of the library. */
export function gear(texts: string[], library: ReadonlySet<string>, worn: readonly string[] = []): InventoryEntry[] {
  let hand = false;
  return texts.map((text, i) => {
    const m = text.match(/^(\d+)\s*×?\s+(.+)$/), qty = m ? +m[1] : 1, name = m ? m[2] : text, bare = name.replace(/\s*\([^)]*\)$/, '');
    const own = OWN[name] ?? OWN[bare], key = itemKey(ITEM[slug(bare)] ?? slug(bare)), itemId = own ?? (library.has(`srd-ding-${key}`) ? `srd-ding-${key}` : null);
    const armor = /rüstung$|^Beschlagenes Leder|^Kettenpanzer|^Kettenhemd|^Schild$/.test(bare), weapon = worn.some((w) => bare.startsWith(w)) && !hand; if (weapon) hand = true;
    return { id: `g${i + 1}`, itemId, name, qty, equipped: armor || weapon };
  });
}
const base = (): Partial<CharacterData> => ({ rules: '2024', xp: 0, skills: {}, saves: [], languages: ['Gemeinsprache'], proficiencies: [], feats: [], features: [], tempHp: 0, hitDiceUsed: 0, deathSaves: { success: 0, fail: 0 }, exhaustion: 0, inspiration: false, conditions: [], concentration: null, slotsUsed: {}, resources: [], spells: [], coins: { gm: 10, sm: 0, km: 0 }, speed: 9 });

export interface Plan { cls: string; sp: string; background: string; abilities: number[]; ac: number; hp: number; feats: CharacterData['feats']; skills: string[]; expertise: string[]; spells: [string, number][]; items: string[]; weapons: string[]; gold: number }
/** One class, one species, one pack: the same numbers as the character builder of the helper. */
export function plan(cls: string, sp: string, pack: 'A' | 'B'): Plan | null {
  const C = CLASSES[cls], S = SPECIES[sp]; if (!C || !S) return null;
  const P = C.packs[pack], m = C.ab.map(mod), feats = [C.feat]; if (S.humanFeat) feats.push(C.feat === 'zaeh' ? 'wach' : 'zaeh');
  const extra = S.extraSkill?.find((x) => !C.skills.includes(x)), [body, shield] = P.armor.split('+'), [kind, n] = body.split(':'), b = +(n || 0);
  let ac = kind === 'light' ? b + m[1] : kind === 'medium' ? b + Math.min(m[1], 2) : kind === 'heavy' ? b : cls === 'barbarin' ? 10 + m[1] + m[2] : cls === 'moenchin' && !shield ? 10 + m[1] + m[4] : 10 + m[1];
  if (shield) ac += 2; if (C.defense && kind !== 'none') ac += 1;
  const list = feats.map((f) => { const r = featRule(FEAT_ID[f]); return r ? { name: r.name, text: r.text } : { name: FEATS[f][0], text: FEATS[f][1] }; });
  if (C.defense) list.push({ name: 'Verteidigung', text: featRule('verteidigung')!.text });
  return { cls, sp, background: C.bg, abilities: C.ab, ac, hp: C.hd + m[2] + (S.hpBonus ?? 0) + (feats.includes('zaeh') ? 2 : 0), feats: list, skills: extra ? [...C.skills, extra] : C.skills, expertise: C.expertise ?? [], spells: [...new Set([...C.cantrips, ...S.cantrips])].map((x): [string, number] => [SPELL[x] ?? x, 0]).concat((FIRST[cls] ?? []).map((x): [string, number] => [x, 1])), items: [...P.items, 'Schulabzeichen (Lehrling)'], weapons: P.weapons, gold: P.gold };
}
const HAIR = ['zopf', 'locken', 'lang', 'zoepfe', 'pferd', 'wellen', 'bob', 'dutt'];
const HAIR_MALE = ['kurz', 'seite', 'wild', 'locken', 'wellen', 'stoppel'];
/** A figure that carries what the sheet lists. The seed keeps the look of a class and species. */
export function heroFigure(h: Entity<'character'>, seed: number, male = false) {
  const hair = male ? HAIR_MALE : HAIR, design = designFromEquipment(randomDesign({ spezies: h.data.species, klasse: classRule(h.data.classes[0].id)!.name, seed }), h.data.inventory.map((i) => ({ ...i, item: undefined }) as any));
  return make('figure', h.data.figureId!, { name: h.name, data: { design: { ...design, bart: 'keiner', frisur: hair[seed % hair.length], gesicht: male ? 'kantig' : 'oval', koerper: male ? 'sportlich' : 'schmal', ausdruck: 'froh', pose: 'stand' } } });
}
/** Character of this app. Where our rules count differently, the number of the helper wins. */
export function hero(id: string, name: string, p: Plan, more: { summary?: string; body?: string; player?: string; tags?: string[] }, lib: { ids: ReadonlySet<string>; items: Entity<'item'>[]; spells: ReadonlySet<string> }): Entity<'character'> {
  const r = classRule(CLASS_ID[p.cls])!, C = CLASSES[p.cls], [species, speciesOption] = SPECIES_AS[p.sp];
  const d = applyRules({
    ...base(), player: more.player, species, speciesOption, background: p.background, classes: [{ id: r.id, name: C.name, level: 1, hitDie: C.hd }], abilities: Object.fromEntries(AB.map((a, i) => [a, p.abilities[i]])) as Record<Ability, number>,
    skills: Object.fromEntries(p.skills.map((s) => [skillId(s), p.expertise.includes(s) ? 2 : 1])), saves: C.saves.map((i) => AB[i]), feats: p.feats, hp: p.hp, maxHp: p.hp, inventory: gear(p.items, lib.ids, p.weapons), coins: { gm: p.gold, sm: 0, km: 0 },
    spells: p.spells.map(([n, level]) => { const s = `srd-zauber-${slug(n)}`; return { name: n, level, prepared: true, ...(lib.spells.has(s) ? { spellId: s } : {}) }; }), ...(C.cast != null ? { spellAbility: AB[C.cast] } : {}),
  } as CharacterData);
  const x = deriveCharacter({ data: d }, lib.items);
  if (x.ac !== p.ac) d.acBonus = p.ac - x.ac;
  d.figureId = id.replace('eul-held-', 'eul-figur-held-');
  d.derived = shortForm(deriveCharacter({ data: d }, lib.items));
  return make('character', id, { name, visibility: 'players', tags: ['Gruppe', ...(more.tags ?? [])], summary: more.summary, body: more.body, data: d });
}

type Template = (typeof inhalt.heroes)[number] & { items: string[] };
export const TEMPLATES = inhalt.heroes as Template[];
export const TEMPLATE_KEY: Record<string, [id: string, cls: string, sp: string]> = { Kämpferin: ['eul-held-kaempferin', 'kaempferin', 'zwergin'], Schurkin: ['eul-held-schurkin', 'schurkin', 'halbling'], Magierin: ['eul-held-magierin', 'magierin', 'elfin'], Bardin: ['eul-held-bardin', 'bardin', 'mensch'], Waldläuferin: ['eul-held-waldlaeuferin', 'waldlaeuferin', 'mensch'] };
const TEMPLATE_SPELLS: Record<string, [string[], string[]]> = { Magierin: [['Feuerpfeil', 'Licht', 'Magierhand', 'Taschenspielerei'], ['Magisches Geschoss', 'Brennende Hände', 'Schild', 'Magierrüstung']], Bardin: [['Gehässiger Spott'], ['Heilendes Wort', 'Wunden heilen', 'Donnerwoge', 'Feenfeuer']], Waldläuferin: [[], ['Zeichen des Jägers', 'Wunden heilen', 'Gute Beeren']] };
/** "Athletik +5, Wahrnehmung +5 (Expertise) · Rettungswürfe …" */
export const skillsOf = (sk: string) => sk.split(' · ')[0].split(', ').map((s) => ({ name: s.replace(/ [+−-]\d+.*$/, ''), bonus: +(s.match(/[+−-]\d+/)?.[0].replace('−', '-') ?? 0) }));
const SKILL_AB: Record<string, number> = { Athletik: 0, Akrobatik: 1, Fingerfertigkeit: 1, Heimlichkeit: 1, 'Arkane Kunde': 3, Geschichte: 3, Nachforschungen: 3, Naturkunde: 3, Religion: 3, Einsicht: 4, Überlebenskunst: 4, Wahrnehmung: 4, Heilkunde: 4 };
export function templatePlan(t: Template): Plan {
  const [, cls, sp] = TEMPLATE_KEY[t.n], skills = skillsOf(t.sk), [tricks, first] = TEMPLATE_SPELLS[t.n] ?? [[], []];
  return { cls, sp, background: t.s.split(' · ')[1], abilities: t.ab, ac: t.ac, hp: t.hp, feats: t.n === 'Kämpferin' ? [{ name: 'Verteidigung', text: featRule('verteidigung')!.text }] : [], skills: skills.map((s) => s.name), expertise: skills.filter((s) => s.bonus - mod(t.ab[SKILL_AB[s.name] ?? 5]) >= 4).map((s) => s.name), spells: [...tricks.map((s): [string, number] => [s, 0]), ...first.map((s): [string, number] => [s, 1])], items: [...t.items, ...(t.items.includes('Schulabzeichen (Lehrling)') ? [] : ['Schulabzeichen (Lehrling)'])], weapons: t.a.map((a) => a.split(/ [+−(]/)[0]), gold: 10 };
}
/** The sheet of the helper in its own words, below the rules of the app. */
export const sheetText = (t: { sk: string; a: string[]; f: string[] }) => `**Angriffe**\n\n${t.a.map((x) => `- ${x}`).join('\n')}\n\n**Merkmale**\n\n${t.f.map((x) => `- ${x}`).join('\n')}\n\n**Geübt**\n\n${t.sk}`;
export const heroes = (lib: Parameters<typeof hero>[4]) => TEMPLATES.map((t) => hero(TEMPLATE_KEY[t.n][0], t.n, templatePlan(t), { summary: t.s, body: sheetText(t) }, lib));
