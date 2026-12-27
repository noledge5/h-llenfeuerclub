// SRD spells -> src/modules/zauber/srd.json. Values: SRD 5.2.1 (npm @opencharacter/5e-srd-5.2), 2014 differences from
// @opencharacter/5e-srd-5.1, German texts: official German SRD 5.1 (npm @rpgengine/system-5e) or our own words. All CC BY 4.0.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CLASS, DAMAGE, dice, firstSentence, folders, germanText, metres, norm, pack, pages, rangeText, slug } from './lib.mjs';
import { FIX, MATERIAL, NEU } from './zauber-texte.mjs';

const SCHOOL = { abjuration: 'bannmagie', conjuration: 'beschwoerung', divination: 'erkenntnis', enchantment: 'verzauberung', evocation: 'hervorrufung', illusion: 'illusion', necromancy: 'nekromantie', transmutation: 'verwandlung' };
const TIME = { action: 'Aktion', 'bonus-action': 'Bonusaktion', reaction: 'Reaktion', '1-minute': '1 Minute', '10-minutes': '10 Minuten', '1-hour': '1 Stunde', '8-hours': '8 Stunden', '12-hours': '12 Stunden', '24-hours': '24 Stunden' };
const UNIT = { round: ['Runde', 'Runden'], minute: ['Minute', 'Minuten'], hour: ['Stunde', 'Stunden'], day: ['Tag', 'Tage'] };
const SHAPE = { sphere: 'kreis', cylinder: 'kreis', emanation: 'aura', cone: 'kegel', cube: 'wuerfel', line: 'linie' };
const SHAPE_TEXT = { kreis: 'Radius', aura: 'Aura', kegel: 'Kegel', wuerfel: 'Würfel', linie: 'Linie' };

export function duration(f) {
  if (f.durationUnit === 'instantaneous') return 'Unmittelbar';
  if (f.durationUnit === 'until-dispelled') return 'Bis aufgehoben';
  if (f.durationUnit === 'special') return 'Besonders';
  const n = f.durationAmount ?? 1, t = `${n} ${UNIT[f.durationUnit][n === 1 ? 0 : 1]}`;
  return f.concentration ? `Konzentration, bis zu ${t}` : t;
}
export function area(f) {
  if (!f.areaShape || !f.areaSize) return undefined;
  return { shape: SHAPE[f.areaShape], size: metres(f.areaSize), ...(f.areaShape === 'line' ? { width: 1.5 } : {}) };
}
export function range(f) {
  const a = area(f);
  switch (f.rangeKind) {
    case 'self': return { range: a ? `Selbst (${SHAPE_TEXT[a.shape]} ${String(a.size).replace('.', ',')} m)` : 'Selbst', rangeM: 0 };
    case 'touch': return { range: 'Berührung', rangeM: 1.5 };
    case 'sight': return { range: 'Sichtweite', rangeM: 1500 };
    case 'unlimited': return { range: 'Unbegrenzt' };
    case 'special': return { range: 'Besonders' };
    default: return { range: rangeText(f.range), rangeM: metres(f.range) };
  }
}
/** Values the card, the casting dialog and the table compute with. */
export function values(f, fix = {}) {
  const v = { ...range(f), castingTime: TIME[f.castingTime] ?? f.castingTime, duration: duration(f) };
  if (f.concentration) v.concentration = true;
  const a = fix.area ? { shape: fix.area[0], size: metres(fix.area[1]), ...(fix.area[0] === 'linie' ? { width: 1.5 } : {}) } : area(f);
  if (a) v.area = a;
  const attack = fix.attack ?? (f.attack ? (f.attack === 'melee' ? 'nah' : 'fern') : undefined);
  if (attack) v.attack = attack;
  const save = fix.save ?? f.save;
  if (save) { v.save = save; if (fix.half ?? f.saveEffect === 'half') v.halfOnSave = true; }
  const dmg = [];
  const base = fix.damage ?? (f.damage ? `${dice(f.damage)}${f.damageBonus ? `+${f.damageBonus}` : ''}` : f.damageBonus ? String(f.damageBonus) : '');
  if (base) dmg.push({ dice: base, type: DAMAGE[fix.type ?? f.damageType] ?? 'energie' });
  const two = fix.damage2 ?? (f.damage2 ? [dice(f.damage2), f.damage2Type] : null);
  if (two) dmg.push({ dice: two[0], type: DAMAGE[two[1]] });
  if (dmg.length) v.damage = dmg;
  const heal = fix.heal ?? (f.heal ? `${dice(f.heal)}${f.healBonus ? `+${f.healBonus}` : ''}` : f.healBonus ? String(f.healBonus) : '');
  if (heal) v.heal = heal;
  if (f.healAddsMod || f.damageAddsMod) v.addMod = true;
  const die = base.match(/d(\d+)/)?.[1], up = { ...(fix.up ?? {}) };
  if (!fix.up) {
    if (f.upcastDice && die) up.damage = `${f.upcastDice}d${die}`;
    if (f.upcast2Dice && f.damage2) up.damage2 = `${f.upcast2Dice}d${f.damage2.match(/d(\d+)/)[1]}`;
    if (f.upcastHealDice && f.heal) up.heal = `${f.upcastHealDice}d${f.heal.match(/d(\d+)/)[1]}`;
    if (f.upcastHealBonus && heal) up.heal = String(f.upcastHealBonus);
    if (f.upcastEvery) up.every = f.upcastEvery;
  }
  if (f.upcastTargets) up.targets = 1;
  if (Object.keys(up).length) v.up = up;
  if (f.level === 0 && (f.cantripScaling || fix.cantrip)) v.cantrip = 'schaden';
  if (fix.beams) v.cantrip = 'strahlen';
  if (fix.missiles) v.missiles = fix.missiles;
  return v;
}

const EFFECT = {
  'fireball delayed-blast-fireball flame-strike fire-storm meteor-swarm incendiary-cloud': 'feuerball', 'fire-bolt scorching-ray produce-flame burning-hands flame-blade flaming-sphere heat-metal wall-of-fire fire-shield searing-smite continual-flame dragons-breath hellish-rebuke': 'feuerpfeil',
  'lightning-bolt call-lightning shocking-grasp storm-of-vengeance': 'blitz', 'chain-lightning': 'kettenblitz', 'ray-of-frost cone-of-cold ice-knife freezing-sphere': 'eisstrahl', 'ice-storm sleet-storm wall-of-ice': 'eissturm', 'magic-missile eldritch-blast disintegrate mind-spike arcane-sword spiritual-weapon': 'magisches-geschoss',
  'acid-arrow acid-splash vitriolic-sphere chromatic-orb': 'saeure', 'poison-spray cloudkill stinking-cloud ray-of-sickness insect-plague': 'giftwolke', 'fog-cloud': 'rauch',
  'cure-wounds healing-word mass-cure-wounds mass-healing-word mass-heal heal prayer-of-healing lesser-restoration greater-restoration revivify raise-dead resurrection true-resurrection regenerate goodberry aid power-word-heal aura-of-life spare-the-dying false-life heroes-feast': 'heilung',
  'shield mage-armor shield-of-faith sanctuary globe-of-invulnerability protection-from-energy protection-from-evil-and-good wall-of-force resilient-sphere stoneskin barkskin antilife-shell antimagic-field tiny-hut warding-bond death-ward resistance counterspell dispel-magic': 'schutzschild',
  'bless guidance divine-favor holy-aura beacon-of-hope enhance-ability heroism magic-weapon haste': 'segen', 'misty-step dimension-door teleport word-of-recall tree-stride': 'teleport', 'gate plane-shift teleportation-circle arcane-gate transport-via-plants astral-projection etherealness blink rope-trick magnificent-mansion demiplane maze': 'portal',
  'light daylight dancing-lights faerie-fire starry-wisp guiding-bolt sacred-flame moonbeam': 'strahlendes-leuchten', 'sunbeam sunburst divine-smite shining-smite dawn guardian-of-faith spirit-guardians prismatic-spray prismatic-wall color-spray': 'lichtstrahl', 'thunderwave shatter': 'donnerwelle', 'whirlwind wind-wall gust-of-wind wind-walk control-weather': 'tornado',
  'glyph-of-warding magic-circle symbol arcane-lock alarm forbiddance guards-and-wards hallow private-sanctum': 'runenkreis', earthquake: 'erdbeben', 'darkness blindness-deafness': 'verdunkelung', 'entangle ensnaring-strike spike-growth plant-growth wall-of-thorns black-tentacles grasping-vine web': 'ranken',
};
const EFFECT_OF = Object.fromEntries(Object.entries(EFFECT).flatMap(([k, e]) => k.split(' ').map((s) => [s, e])));
const BY_TYPE = { feuer: 'feuerpfeil', kaelte: 'eisstrahl', blitz: 'blitz', donner: 'donnerwelle', saeure: 'saeure', gift: 'giftwolke', nekrotisch: 'nekromantie', strahlend: 'strahlendes-leuchten', energie: 'magisches-geschoss', psychisch: 'runenkreis' };
const BY_SCHOOL = { bannmagie: 'schutzschild', beschwoerung: 'beschwoerung', erkenntnis: 'runenkreis', verzauberung: 'segen', hervorrufung: 'magisches-geschoss', illusion: 'rauch', nekromantie: 'nekromantie', verwandlung: 'runenkreis' };
const SOUND = { feuerball: 'feuerball', feuerpfeil: 'feuerball', explosion: 'feuerball', blitz: 'blitz', kettenblitz: 'blitz', eisstrahl: 'eis', eissturm: 'eis', heilung: 'heilung', segen: 'heilung', donnerwelle: 'donner', erdbeben: 'donner', tornado: 'donner', teleport: 'teleport', portal: 'teleport', beschwoerung: 'teleport' };
export const effectFor = (id, v, school) => EFFECT_OF[id] ?? (v.heal ? 'heilung' : v.damage ? (BY_TYPE[v.damage[0].type] ?? 'magisches-geschoss') : BY_SCHOOL[school]);

const RENAME = { 'Faithful Hound': 'Arcane Hound' };
export function convert(p52, p51, rpg) {
  const now = pack(p52), old = pack(p51), topics = pages(rpg, 'topics');
  const before = Object.fromEntries(old.content.filter((c) => c.type === 'spell').map((c) => [c.id, c]));
  const missing = [];
  const rows = now.content.filter((c) => c.type === 'spell').map((c) => {
    const id = c.id.slice(7), f = c.fields, en = now.text[`${c.id}.name`], own = NEU[id];
    const find = (n) => n && (topics.get(norm(`${n} (spell)`)) ?? topics.get(norm(n)));
    const hit = find(en) ?? find(old.text[`${c.id}.name`]) ?? find(RENAME[en]);
    const name = own?.[0] ?? hit?.deName ?? en;
    let body = own?.[1] ?? hit?.deBody ?? '', higher = own?.[2];
    if (!own && hit?.deBody) { const m = body.match(/\n*\*{2,3}(?:Auf höheren Graden|Auf höheren Stufen)[:.]*\*{2,3}\s*/); if (m) { higher = body.slice(m.index + m[0].length).trim(); body = body.slice(0, m.index).trim(); } }
    if (own && !own[2] && !own[0]) higher = undefined;
    const english = !body;
    if (english) { body = now.text[`${c.id}.description`] ?? ''; missing.push(en); }
    const v = values(f, FIX[id]);
    const school = SCHOOL[f.school], effect = effectFor(id, v, school);
    const data = { level: f.level, school, ...v, components: { ...(f.verbal ? { v: true } : {}), ...(f.somatic ? { s: true } : {}), ...(f.material ? { m: MATERIAL[id] ?? now.text[`${c.id}.texts.material`] ?? 'ein Zauberfokus' } : {}) },
      ...(f.ritual ? { ritual: true } : {}), classes: f.classes.map((x) => CLASS[x.slice(8)]).sort(), ...(higher ? { higher: germanText(higher) } : {}), effect, sound: SOUND[effect] ?? 'magie', en };
    // the 2014 version only as a difference
    const o = before[c.id];
    if (o) {
      const w = { ...values(o.fields, o.fields.damage || !FIX[id] ? {} : FIX[id]), school: SCHOOL[o.fields.school] }, diff = {};
      for (const k of ['castingTime', 'range', 'duration', 'concentration', 'area', 'attack', 'save', 'halfOnSave', 'damage', 'heal', 'up', 'school']) {
        const x = w[k] ?? null, y = data[k] ?? null;
        if (JSON.stringify(x) !== JSON.stringify(y) && !(x === null && FIX[id])) diff[k] = x;
      }
      if (own && hit?.deBody) diff.body = hit.deBody;
      if (Object.keys(diff).length) data.alt2014 = diff;
    }
    if (!own && !english) data.textEdition = '5.1';
    return { id: `srd-zauber-${slug(name)}`, name, summary: firstSentence(body), tags: english ? ['englischer-text'] : [], body: germanText(body), source: 'srd-5.2', data };
  });
  const seen = new Set();
  for (const r of rows) { if (seen.has(r.id)) throw new Error(`doppelte id ${r.id}`); seen.add(r.id); }
  return { rows: rows.sort((a, b) => a.data.level - b.data.level || a.name.localeCompare(b.name, 'de')), missing };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { rows, missing } = convert(...folders());
  writeFileSync(new URL('../../src/modules/zauber/srd.json', import.meta.url), `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
  console.log(`${rows.length} Zauber, ohne deutschen Text: ${missing.length ? missing.join(', ') : 'keiner'}`);
}
