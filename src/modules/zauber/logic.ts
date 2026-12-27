import type { Area, CharacterData, DamageType, Entity, Feature, RuleProfile, SpellData } from '@/core/types';

export type School = SpellData['school'];
/** `ink` is the colour on parchment, `light` the glow on the dark ground. */
export const SCHOOLS: { id: School; name: string; motto: string; ink: string; light: string }[] = [
  { id: 'bannmagie', name: 'Bannmagie', motto: 'Schützen und brechen', ink: '#24508f', light: '#8fb6ff' },
  { id: 'beschwoerung', name: 'Beschwörung', motto: 'Rufen und versetzen', ink: '#80570b', light: '#e5bd68' },
  { id: 'erkenntnis', name: 'Erkenntnis', motto: 'Sehen, was verborgen ist', ink: '#3d5560', light: '#a9d8e6' },
  { id: 'verzauberung', name: 'Verzauberung', motto: 'Herzen und Köpfe lenken', ink: '#97235f', light: '#ff8ad4' },
  { id: 'hervorrufung', name: 'Hervorrufung', motto: 'Reine Kraft entfesseln', ink: '#9c3207', light: '#ff8a3c' },
  { id: 'illusion', name: 'Illusion', motto: 'Trug für alle Sinne', ink: '#5b3ea8', light: '#b9a1ff' },
  { id: 'nekromantie', name: 'Nekromantie', motto: 'Leben, Tod und dazwischen', ink: '#3d5a17', light: '#a8d35f' },
  { id: 'verwandlung', name: 'Verwandlung', motto: 'Formen neu schreiben', ink: '#12604a', light: '#63cdaa' },
];
export const schoolOf = (id: School) => SCHOOLS.find((s) => s.id === id) ?? SCHOOLS[4];
export const CLASSES: [string, string][] = [['barde', 'Barde'], ['druide', 'Druide'], ['hexenmeister', 'Hexenmeister'], ['kleriker', 'Kleriker'], ['magier', 'Magier'], ['paladin', 'Paladin'], ['waldlaeufer', 'Waldläufer'], ['zauberer', 'Zauberer'], ['kaempfer', 'Kämpfer'], ['schurke', 'Schurke'], ['moench', 'Mönch'], ['barbar', 'Barbar']];
export const className = (id: string) => CLASSES.find((c) => c[0] === id)?.[1] ?? id;
export const EFFECTS: [string, string][] = [['feuerball', 'Feuerball'], ['feuerpfeil', 'Feuerpfeil'], ['blitz', 'Blitz'], ['kettenblitz', 'Kettenblitz'], ['eisstrahl', 'Eisstrahl'], ['eissturm', 'Eissturm'], ['magisches-geschoss', 'Magisches Geschoss'], ['saeure', 'Säure'], ['giftwolke', 'Giftwolke'], ['heilung', 'Heilung'], ['schutzschild', 'Schutzschild'], ['segen', 'Segen'], ['teleport', 'Teleport'], ['portal', 'Portal'], ['beschwoerung', 'Beschwörung'], ['nekromantie', 'Nekromantie'], ['lichtstrahl', 'Lichtstrahl'], ['strahlendes-leuchten', 'Strahlendes Leuchten'], ['donnerwelle', 'Donnerwelle'], ['tornado', 'Tornado'], ['runenkreis', 'Runenkreis'], ['explosion', 'Explosion'], ['rauch', 'Rauch'], ['erdbeben', 'Erdbeben'], ['verdunkelung', 'Verdunkelung'], ['ranken', 'Ranken']];
export const SOUNDS: [string, string][] = [['magie', 'Magie'], ['feuerball', 'Feuer'], ['blitz', 'Blitz'], ['eis', 'Eis'], ['donner', 'Donner'], ['heilung', 'Heilung'], ['teleport', 'Teleport'], ['treffer', 'Aufprall'], ['bruellen', 'Gebrüll'], ['glocke', 'Glocke'], ['herzschlag', 'Herzschlag'], ['falle', 'Knacken']];
export const SHAPES: { id: Area['shape']; name: string; word: string }[] = [{ id: 'kreis', name: 'Kreis', word: 'Radius' }, { id: 'kegel', name: 'Kegel', word: 'Kegel' }, { id: 'linie', name: 'Linie', word: 'Linie' }, { id: 'wuerfel', name: 'Würfel', word: 'Würfel' }, { id: 'aura', name: 'Aura', word: 'Aura' }];
export const german = (expr: string) => expr.replace(/d(?=\d)/g, 'W').replace(/-/g, '−');
const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
export const metres = (n: number) => `${num(n)} m`;
export const areaText = (a: Area) => `${SHAPES.find((s) => s.id === a.shape)?.word} ${metres(a.size)}`;
export const levelText = (n: number) => (n ? `${n}. Grad` : 'Zaubertrick');
export const levelLine = (d: SpellData) => (d.level ? `${schoolOf(d.school).name} des ${d.level}. Grades` : `Zaubertrick der ${schoolOf(d.school).name}`);
export const componentText = (c: SpellData['components']) => [c.v && 'V', c.s && 'G', c.m && `M (${c.m})`].filter(Boolean).join(', ') || 'keine';

/** The library holds the 2024 values, `alt2014` what was different before. null = did not exist. */
export function forEdition(e: Pick<Entity<'spell'>, 'data' | 'body'>, rules: RuleProfile = '2024'): { data: SpellData; body: string; changed: boolean } {
  const alt = e.data.alt2014 as Record<string, any> | undefined;
  if (rules !== '2014' || !alt) return { data: e.data, body: e.body ?? '', changed: !!alt };
  const { body, ...diff } = alt, data: any = { ...e.data };
  for (const [k, v] of Object.entries(diff)) if (v === null) delete data[k]; else data[k] = v;
  // the old text brings its own scaling paragraph
  if (body) delete data.higher;
  return { data, body: body ?? e.body ?? '', changed: true };
}

/** 8d6 + 2 × 1d6 = 10d6. Different dice are appended. */
export function addDice(base: string, more: string | undefined, times = 1): string {
  if (!more || times <= 0) return base;
  const parts = new Map<string, number>();
  let flat = 0;
  const read = (expr: string, k: number) => { for (const m of expr.replace(/\s|−/g, (c) => (c === '−' ? '-' : '')).matchAll(/([+-]?)(\d*)d(\d+)|([+-]?\d+)/g)) { if (m[3]) parts.set(m[3], (parts.get(m[3]) ?? 0) + (m[1] === '-' ? -1 : 1) * Number(m[2] || 1) * k); else flat += Number(m[4]) * k; } };
  read(base, 1); read(more, times);
  const dice = [...parts].filter(([, n]) => n).map(([s, n]) => `${n}d${s}`).join('+');
  return `${dice}${flat ? `${dice && flat > 0 ? '+' : ''}${flat}` : ''}` || '0';
}
export const cantripTier = (level: number) => 1 + Number(level >= 5) + Number(level >= 11) + Number(level >= 17);

export interface Caster { level: number; mod: number; attack: number; dc: number }
export interface Casting { damage: { expr: string; type: DamageType }[]; heal?: string; /** how often the damage is rolled: darts, beams */ count: number; /** extra targets from a higher slot */ targets: number }
/** What a spell does at this slot level and caster level. */
export function casting(d: SpellData, slot: number, who: Pick<Caster, 'level' | 'mod'>): Casting {
  const over = Math.max(0, slot - d.level), up = (d.up ?? {}) as { damage?: string; damage2?: string; heal?: string; every?: number; targets?: number; missiles?: number };
  const steps = Math.floor(over / (up.every || 1)), tier = d.level === 0 ? cantripTier(who.level) : 1;
  const withMod = (expr: string) => (d.addMod && who.mod ? addDice(expr, String(who.mod)) : expr);
  const damage = (d.damage ?? []).map((x, i) => {
    let expr = addDice(x.dice, i === 0 ? up.damage : up.damage2, steps);
    if (d.cantrip === 'schaden' && tier > 1) expr = addDice(x.dice, x.dice, tier - 1);
    return { expr: i === 0 ? withMod(expr) : expr, type: x.type };
  });
  return { damage, heal: d.heal ? withMod(addDice(d.heal, up.heal, steps)) : undefined, count: d.cantrip === 'strahlen' ? tier : d.missiles ? d.missiles + (up.missiles ?? 0) * over : 1, targets: (up.targets ?? 0) * over };
}
/** Values of a hero, taken from the cached sheet. */
export function casterOf(c?: CharacterData): Caster {
  const level = c?.derived?.level ?? (c?.classes.reduce((s, x) => s + x.level, 0) || 1), pb = c?.derived?.pb ?? 2 + Math.floor((level - 1) / 4);
  const attack = c?.derived?.spellAttack ?? pb + 3;
  return { level, mod: attack - pb, attack, dc: c?.derived?.spellDc ?? 8 + attack };
}
/** Slots double as damage dice on a critical hit. */
export const critical = (expr: string) => expr.replace(/(\d*)d(\d+)/g, (_, n, s) => `${Number(n || 1) * 2}d${s}`);
export const summaryOf = (d: SpellData) => [levelText(d.level), d.damage?.length && d.damage.map((x) => german(x.dice)).join(' + '), d.heal && `heilt ${german(d.heal)}`, d.range].filter(Boolean).join(', ');

// ------------------------------------------------------------------ own abilities
export interface AbilityData { text?: string; uses?: Feature['uses'] | null; damage?: { dice: string; type: DamageType }[]; owner?: string; effect?: string; sound?: string }
declare module '@/core/types' { interface DataMap { feature: AbilityData } }
export const PER: [NonNullable<Feature['uses']>['per'], string][] = [['runde', 'je Runde'], ['kurz', 'je kurze Rast'], ['lang', 'je lange Rast'], ['tag', 'je Tag']];
export const resetsOn: Record<string, NonNullable<Feature['uses']>['per'][]> = { 'rest.short': ['kurz', 'runde'], 'rest.long': ['lang', 'kurz', 'tag', 'runde'], 'time.day': ['tag'], 'combat.round': ['runde'], 'combat.ended': ['runde'] };

const A = ['Flammen', 'Schatten', 'Sternen', 'Knochen', 'Dornen', 'Sturm', 'Spiegel', 'Asche', 'Mond', 'Wurzel', 'Frost', 'Glocken', 'Tinten', 'Blut', 'Nebel'], B = ['klinge', 'gesang', 'mantel', 'pakt', 'auge', 'kette', 'tanz', 'fessel', 'ruf', 'krone', 'schleier', 'speer', 'schwarm', 'siegel', 'hauch'];
const TWIST = ['Kostet Dich beim Wirken 1W4 Trefferpunkte.', 'Wirkt nur bei Mondlicht mit voller Kraft.', 'Das Ziel hört danach eine Stunde lang fernes Flüstern.', 'Hinterlässt eine Spur aus leuchtendem Staub.', 'Beim dritten Einsatz am selben Tag verlangt der Zauber einen Preis.', 'Tiere in der Nähe verstummen sofort.', 'Dein Schatten bewegt sich dabei einen Augenblick zu spät.'];
const TYPES: [DamageType, School, string][] = [['feuer', 'hervorrufung', 'feuerpfeil'], ['kaelte', 'hervorrufung', 'eisstrahl'], ['nekrotisch', 'nekromantie', 'nekromantie'], ['psychisch', 'verzauberung', 'runenkreis'], ['energie', 'beschwoerung', 'magisches-geschoss'], ['gift', 'verwandlung', 'giftwolke'], ['strahlend', 'bannmagie', 'lichtstrahl']];
/** An idea to start from: name, values that fit the level, a twist. */
export function spellIdea(pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): { name: string; body: string; data: Partial<SpellData> } {
  const level = 1 + pick(5), [type, school, effect] = TYPES[pick(TYPES.length)], area = pick(2) === 1, saves = ['dex', 'con', 'wis'] as const, dice = area ? `${level + 2}d6` : `${level + 1}d10`;
  const save = area ? saves[pick(3)] : undefined, size = 1.5 * (2 + pick(3)), shape = (['kreis', 'kegel', 'aura'] as const)[pick(3)];
  return {
    name: A[pick(A.length)] + B[pick(B.length)], body: `${area ? 'Magie bricht aus einem Punkt hervor und erfasst alle im Wirkungsbereich.' : 'Du triffst ein Ziel in Reichweite mit gebündelter Magie.'} ${TWIST[pick(TWIST.length)]}`,
    data: { level, school, castingTime: 'Aktion', range: shape === 'aura' && area ? 'Selbst' : '18 m', rangeM: shape === 'aura' && area ? 0 : 18, duration: 'Unmittelbar', components: { v: true, s: true }, classes: ['magier'], damage: [{ dice, type }], up: { damage: area ? '1d6' : '1d10' }, effect, sound: 'magie', ...(area ? { save, halfOnSave: true, area: { shape, size } } : { attack: 'fern' }) } as Partial<SpellData>,
  };
}
