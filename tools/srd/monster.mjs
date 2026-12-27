// Builds src/modules/bestiarium/srd.json from the SRD data packages.
//
//   mkdir <leer> && cd <leer> && npm pack @rpgengine/system-5e && tar xzf *.tgz --one-top-level=rpg     (SRD 5.1, official German text, CC BY 4.0)
//   npm pack @opencharacter/5e-srd-5.2 && tar xzf opencharacter-5e-srd-5.2-*.tgz --one-top-level=p52   (SRD 5.2.1, CC BY 4.0)
//   node tools/srd/monster.mjs <leer>
//
// The packages are only read as data, nothing of them runs. Numbers of the creatures that exist in both editions come from
// SRD 5.1 together with the official German text; creatures that are new in SRD 5.2 come from there with our own German text (monster52.mjs).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { alignmentDe, armorDe, conditionIds, damageType, feet, normDice, parseAction, parseCr, sizeId, skillId, abilityId, TYPES, typeId } from '../../src/modules/bestiarium/parse.ts';

const root = process.argv[2];
if (!root) { console.error('Aufruf: node tools/srd/monster.mjs <Ordner mit rpg/ und p52/>'); process.exit(1); }
const EN = join(root, 'rpg/package/world/creatures'), DE = join(root, 'rpg/package/translations/de/world/creatures');

export const slug = (s) => s.toLowerCase().replace(/ \(creature\)/, '').replace(/ \(svirfneblin\)/, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const front = (t) => {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t); const out = {};
  for (const l of (m?.[1] ?? '').split('\n')) {
    const k = /^([\w-]+):\s*(.*)$/.exec(l); if (!k) continue;
    let v = k[2];
    if (v.startsWith('[') && !v.startsWith('[[')) v = [...v.slice(1, -1).matchAll(/"([^"]*)"|([^,]+)/g)].map((x) => (x[1] ?? x[2]).trim()).filter(Boolean);
    else v = v.replace(/^"|"$/g, '');
    out[k[1]] = v;
  }
  return { head: out, body: m?.[2] ?? t };
};
const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const dist = (v) => (v === undefined ? undefined : feet(Number(/\d+/.exec(v)?.[0] ?? 0)));

const SUB = { goblinoid: 'Goblinoid', demon: 'Dämon', devil: 'Teufel', shapechanger: 'Gestaltwandler', 'any race': 'jedes Volk', gnome: 'Gnom', elf: 'Elf', dwarf: 'Zwerg', gnoll: 'Gnoll', grimlock: 'Grimlock', human: 'Mensch', kobold: 'Kobold', titan: 'Titan', lizardfolk: 'Echsenmensch', merfolk: 'Meervolk', orc: 'Ork', sahuagin: 'Sahuagin' };
export const LANG = [
  [/understands commands given in any language but can’t speak/i, 'versteht Befehle in jeder Sprache, kann aber nicht sprechen'], [/understands the languages of its creator but can’t speak/i, 'versteht die Sprachen des Erschaffers, kann aber nicht sprechen'],
  [/understands (?:all|the) languages it knew in life but can’t speak/i, 'versteht die zu Lebzeiten bekannten Sprachen, kann aber nicht sprechen'], [/(?:any|the) languages it knew in life/i, 'die zu Lebzeiten bekannten Sprachen'], [/one language known by its creator/i, 'eine Sprache des Erschaffers'],
  [/any one language \(usually Common\)/i, 'eine beliebige Sprache (meist Gemeinsprache)'], [/any one language/i, 'eine beliebige Sprache'], [/Common plus up to five other languages/i, 'Gemeinsprache und bis zu fünf weitere Sprachen'], [/Thieves’ cant plus any two languages/i, 'Diebessprache und zwei beliebige Sprachen'], [/Druidic plus any two languages/i, 'Druidisch und zwei beliebige Sprachen'],
  [/any (two|four|six) languages/i, (_, n) => `${{ two: 'zwei', four: 'vier', six: 'sechs' }[n]} beliebige Sprachen`],
  [/understands ([\w, ]+?) but (?:can’t|doesn’t) speak(?: it| them)?/i, (_, l) => `versteht ${l}, kann aber nicht sprechen`], [/\(can’t speak in \w+ form\)/i, '(nicht in Tiergestalt)'], [/telepathy (\d+) ft/i, (_, n) => `Telepathie ${String(feet(Number(n))).replace('.', ',')} m`], [/\(works only with creatures that understand Abyssal\)/i, '(nur mit Kreaturen, die Abyssisch verstehen)'],
  [/Deep Speech/g, 'Tiefensprache'], [/Undercommon/g, 'Gemeinsprache des Unterreichs'], [/\bCommon\b/g, 'Gemeinsprache'], [/Draconic/g, 'Drakonisch'], [/Auran/g, 'Aural'], [/Ignan/g, 'Ignal'], [/Terran/g, 'Terral'], [/Aquan/g, 'Aqual'], [/Abyssal/g, 'Abyssisch'], [/Infernal/g, 'Infernalisch'], [/Blink Dog/g, 'Flimmerhund'], [/Goblin/g, 'Goblinisch'], [/Elvish/g, 'Elfisch'], [/Sylvan/g, 'Sylvanisch'],
  [/Giant Eagle/g, 'Riesenadler'], [/Giant Elk/g, 'Riesenwapiti'], [/Giant Owl/g, 'Rieseneule'], [/\bGiant\b/g, 'Riesisch'], [/\ball\b/g, 'alle'], [/Gnomish/g, 'Gnomisch'], [/Dwarvish/g, 'Zwergisch'], [/\bOrc(?:ish)?\b/g, 'Orkisch'], [/Halfling/g, 'Halblingisch'], [/Celestial/g, 'Celestisch'], [/Primordial/g, 'Urtümlich'], [/Druidic/g, 'Druidisch'], [/Winter Wolf/g, 'Winterwolf'], [/Worg/g, 'Worg'], [/ and /g, ' und '],
];
const langDe = (s) => LANG.reduce((t, [r, d]) => t.replace(r, d), s);

const BIOME = [
  [/drag/, []], [/wolf|bear|boar|elk|deer|stag|treant|dryad|owlbear|ettercap|sprite|satyr|centaur|unicorn|pseudodragon|druid|weasel|badger|panther|awakened|spider|goblin|bugbear|werewolf|worg/, ['wald']],
  [/wolf|goblin|orc|ogre|giant-goat|griffon|hippogriff|harpy|manticore|wyvern|roc|stone-giant|eagle|peryton|hill-giant|ettin|troll/, ['gebirge', 'huegel']],
  [/ape|constrictor|tiger|panther|couatl|flying-snake|poisonous-snake|crocodile|lizard|yuan/, ['dschungel']],
  [/shark|octopus|whale|merfolk|merrow|sahuagin|kraken|sea-|crab|dragon-turtle|plesiosaurus|water-elemental|aboleth|quipper|storm-giant|chuul/, ['wasser', 'kueste']],
  [/frost|white|winter|polar|ice|mammoth|remorhaz|yeti/, ['arktis']], [/camel|scorpion|sphinx|mummy|blue|brass|vulture|jackal|lamia|gnoll|djinni|efreeti|hyena|dust/, ['wueste']],
  [/hydra|crocodile|frog|toad|lizardfolk|black|will-o|shambling|hag|stirge|otyugh|bullywug|insects|troll/, ['sumpf']],
  [/horse|lion|elephant|rhino|hyena|axe-beak|bulette|ankheg|cockatrice|triceratops|tyrannosaurus|gorgon|pegasus|eagle|goat|gnoll|hawk/, ['grasland']],
  [/drow|duergar|deep-gnome|grimlock|roper|purple-worm|cloaker|darkmantle|drider|minotaur|gibbering|rust|xorn|umber|grick|kobold|shrieker|violet|hook|gargoyle|basilisk|ooze|pudding|jelly|cube|bat|giant-spider|phase-spider|behir|green-slime/, ['unterreich', 'hoehle']],
  [/skeleton|zombie|ghoul|ghast|ghost|specter|wight|wraith|shadow|lich|mummy|vampire|mimic|animated|flying-sword|rug|golem|gelatinous|naga|minotaur|rust|cultist|cult-|homunculus|shield-guardian/, ['ruine', 'dungeon']],
  [/bandit|thug|spy|assassin|noble|guard|commoner|acolyte|priest|knight|mage|archmage|veteran|gladiator|cult|wererat|rat|raven|cat|mastiff|doppelganger|pony|mule|draft|warhorse|scout|imp|gargoyle/, ['stadt']],
  [/fire|red-|magma|magmin|azer|salamander|hell|efreeti|steam/, ['vulkan']],
  [/devil|demon|balor|marilith|vrock|hezrou|glabrezu|nalfeshnee|dretch|quasit|imp$|lemure|erinyes|pit-fiend|solar|planetar|deva|elemental|djinni|night|succubus|rakshasa|xorn|mephit|invisible/, ['ebenen']],
  [/red|gold|silver|bronze|copper/, ['gebirge']], [/green/, ['wald']], [/copper/, ['huegel']], [/bronze/, ['kueste']],
];
const DEFAULT_BIOME = { Tier: ['wald', 'grasland'], Untoter: ['ruine'], Humanoid: ['stadt'], Drache: ['gebirge'], Unhold: ['ebenen'], Elementar: ['ebenen'], 'Himmlisches Wesen': ['ebenen'], Konstrukt: ['ruine'], Pflanze: ['wald'], Feenwesen: ['wald'], Riese: ['gebirge'], Schlick: ['hoehle'], Monstrosität: ['wildnis'], Aberration: ['unterreich'] };
export function habitat(id, type) { const out = new Set(); for (const [r, h] of BIOME) if (r.test(id)) h.forEach((x) => out.add(x)); return out.size ? [...out].slice(0, 4) : DEFAULT_BIOME[type] ?? ['wildnis']; }

const FAMILY = [
  [/dragon-wyrmling|(young|adult|ancient)-.*dragon|dragon-turtle|pseudodragon|wyvern/, 'Drachen'], [/goblin|bugbear/, 'Goblinoide'], [/^orc|half-orc/, 'Orks'], [/wolf|worg|hound|dog|mastiff|jackal|hyena/, 'Wölfe und Hunde'], [/spider|ettercap|drider|scorpion|centipede|insects|wasp|beetle|ankheg/, 'Spinnen und Insekten'],
  [/skeleton/, 'Skelette'], [/zombie/, 'Zombies'], [/ghoul|ghast/, 'Ghule'], [/vampire/, 'Vampire'], [/mummy/, 'Mumien'], [/ghost|specter|wraith|shadow|wight|will-o|banshee/, 'Geister und Schatten'], [/^were/, 'Lykanthropen'], [/golem|shield-guardian/, 'Golems'], [/animated|flying-sword|rug|homunculus/, 'Belebte Dinge'],
  [/elemental|mephit|magmin|azer|salamander|xorn|djinni|efreeti|invisible/, 'Elementarwesen'], [/hag/, 'Vetteln'], [/snake|crocodile|lizard|naga|frog|toad|triceratops|tyrannosaurus|plesiosaurus/, 'Echsen und Schlangen'], [/shark|octopus|whale|quipper|sea-|crab|merrow|merfolk|sahuagin|kraken|chuul/, 'Meereswesen'], [/bear|boar|elk|deer|badger|weasel|ape|baboon|lion|tiger|panther|elephant|mammoth|rhino/, 'Wildtiere'],
  [/horse|pony|mule|camel|nightmare|pegasus|unicorn/, 'Rösser'], [/eagle|hawk|owl$|raven|vulture|bat|griffon|hippogriff|roc|harpy|manticore|stirge/, 'Geflügelte'], [/ooze|pudding|jelly|cube/, 'Schlicke'], [/bandit|thug|spy|assassin|scout/, 'Gesetzlose'], [/cult|acolyte|priest/, 'Kult und Tempel'], [/guard$|knight|veteran|gladiator|noble|tribal|berserker/, 'Krieger und Wachen'], [/mage|druid/, 'Magiekundige'], [/treant|shrub|awakened|fungus|shrieker|shambling|dryad|satyr|sprite/, 'Wald und Feen'], [/lizardfolk|kobold|gnoll|grimlock|drow|duergar|deep-gnome/, 'Völker der Tiefe'],
];
export function family(id, type, sub) { if (/Dämon/.test(sub)) return 'Dämonen'; if (/Teufel/.test(sub)) return 'Teufel'; if (type === 'Riese') return 'Riesen'; if (type === 'Himmlisches Wesen') return 'Himmelswesen'; return FAMILY.find(([r]) => r.test(id))?.[1]; }
export function nature(d, id) {
  const int = d.abilities.int, type = d.type;
  const behaviour = /goblin|kobold|spy|assassin|doppelganger|mimic|hag|imp|quasit|spider|ghost|will-o|succubus|rakshasa|shadow/.test(id) ? 'hinterhaeltig' : /guard|golem|shield|naga|sphinx|unicorn|treant|knight|dryad/.test(id) ? 'beschuetzend' : /commoner|deer|rat$|goat|frog|cat$|lizard$|weasel|owl$|raven|pony|mule|crab$|sea-horse|noble/.test(id) ? 'aengstlich' : int >= 12 ? 'taktisch' : /elephant|rhino|mammoth|boar|bear|elk|horse|camel|triceratops/.test(id) ? 'defensiv' : 'aggressiv';
  const morale = type === 'Untoter' || type === 'Konstrukt' || type === 'Schlick' ? 100 : Math.max(20, Math.min(95, Math.round((behaviour === 'aengstlich' ? 25 : behaviour === 'hinterhaeltig' ? 40 : 55) + (d.abilities.wis - 10) * 2 + Math.min(20, d.cr * 2))));
  return { behaviour, morale };
}
const SIZE_ADJ = { winzig: ['Winziger', 'Winzige', 'Winziges'], klein: ['Kleiner', 'Kleine', 'Kleines'], mittel: ['Mittelgroßer', 'Mittelgroße', 'Mittelgroßes'], gross: ['Großer', 'Große', 'Großes'], riesig: ['Riesiger', 'Riesige', 'Riesiges'], gigantisch: ['Gigantischer', 'Gigantische', 'Gigantisches'] };
export const typeLine = (d) => { const g = TYPES.find((t) => t.id === d.type)?.genus ?? 'n'; return d.swarm ? `Schwarm (${d.type})` : `${SIZE_ADJ[d.size][{ m: 0, f: 1, n: 2 }[g]]} ${d.type}${d.subtype ? ` (${d.subtype})` : ''}`; };
const crText = (c) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' })[c] ?? String(c);
export const summary = (d) => `${typeLine(d)}, HG ${crText(d.cr)}`;

const PB = (cr) => (cr < 5 ? 2 : 2 + Math.floor((cr - 1) / 4));
function sections(body) {
  const out = {}; let cur = null, item = null; const intro = [];
  for (const l of body.split('\n')) {
    let m;
    if ((m = /^## (.*)/.exec(l))) { cur = m[1].trim(); out[cur] = { text: '', items: [] }; item = null; }
    else if ((m = /^### (.*)/.exec(l))) { item = { name: m[1].trim(), text: '' }; if (cur) out[cur].items.push(item); }
    else if (item) item.text += `${l}\n`;
    else if (cur) out[cur].text += `${l}\n`;
    else intro.push(l);
  }
  for (const s of Object.values(out)) { s.text = s.text.trim(); s.items.forEach((i) => { i.text = i.text.trim(); }); }
  return { intro: intro.join('\n').trim(), sec: out };
}

function from51(file) {
  const en = front(readFileSync(join(EN, file), 'utf8')), de = front(readFileSync(join(DE, file), 'utf8'));
  const h = en.head; if (!h.cr || h.category === 'race') return null;
  const id = slug(file.replace(/\.md$/, ''));
  const swarm = /^swarm/i.test(h.category), [, base, sub] = /^([^(]+?)(?:\s*\(([^)]*)\))?$/.exec(h.category);
  const type = swarm ? 'Tier' : typeId(base) ?? 'Monstrosität';
  const n = (k) => Number(h[k]);
  const d = {
    size: sizeId(h.size), type, subtype: sub ? sub.split(', ').map((x) => SUB[x] ?? x).join(', ') : undefined, swarm: swarm || undefined, alignment: alignmentDe(h.alignment),
    ac: Number(/\d+/.exec(h.ac)[0]), acNote: h.armor ? armorDe(h.armor) : undefined, hp: Number(String(h.hp).split('/')[0]), hitDice: normDice(h['hp-dice'] ?? ''),
    speed: { gehen: dist(h.speed), fliegen: dist(h.fly), schwimmen: dist(h.swim), klettern: dist(h.climb), graben: dist(h.burrow) }, hover: /hover/.test(h.fly ?? '') || undefined,
    abilities: { str: n('str'), dex: n('dex'), con: n('con'), int: n('int'), wis: n('wis'), cha: n('cha') },
    cr: parseCr(h.cr), xp: Number(h['xp-value']),
  };
  d.pb = PB(d.cr);
  if (h.saves) d.saves = Object.fromEntries(list(h.saves).map((x) => [abilityId(x), Number(/[+-]\d+/.exec(x)[0])]));
  if (h.skills) d.skills = Object.fromEntries(list(h.skills).map((x) => [skillId(x), Number(/[+-]\d+/.exec(x)[0])]).filter(([k]) => k));
  const dmg = (k) => { const v = list(h[k]).join(' | '); const t = [...new Set(v.split('|').flatMap((p) => p.split(/,| and /)).map((p) => damageType(p)).filter(Boolean))]; return t.length ? t : undefined; };
  d.resistances = dmg('damage-resistances'); d.immunities = dmg('damage-immunities'); d.vulnerabilities = dmg('damage-vulnerabilities');
  const phys = `${list(h['damage-resistances'])} ${list(h['damage-immunities'])}`;
  if (/nonmagical|magic weapons/.test(phys)) d.damageNote = /silver/.test(phys) ? 'Hieb, Stich und Wucht nur durch nichtmagische, nicht versilberte Angriffe' : /adamantin/.test(phys) ? 'Hieb, Stich und Wucht nur durch nichtmagische Angriffe ohne Adamant' : 'Hieb, Stich und Wucht nur durch nichtmagische Angriffe';
  const ci = conditionIds(list(h['condition-immunities']).join(' ')); if (ci.length) d.conditionImmunities = ci;
  d.senses = { passiv: n('passive-perception'), dunkelsicht: dist(h.darkvision), blindsicht: dist(h.blindsight), wahrsicht: dist(h.truesight), erschuetterungssinn: dist(h.tremorsense) };
  d.languages = h.languages ? langDe(list(h.languages).join(', ')) : undefined;
  const { intro, sec } = sections(de.body);
  const items = (k) => { const s = sec[k]?.items ?? []; return s.length ? s.map((i) => parseAction(i.name, i.text)) : undefined; };
  d.traits = items('Merkmale'); d.actions = items('Aktionen') ?? []; d.reactions = items('Reaktionen');
  if (sec['Legendäre Aktionen']) d.legendary = { count: Number(h['legendary-actions'] ?? 3), text: sec['Legendäre Aktionen'].text || undefined, actions: items('Legendäre Aktionen') ?? [] };
  d.family = family(id, type, d.subtype ?? ''); d.habitat = habitat(id, type); Object.assign(d, nature(d, id));
  let name = de.head.name.replace(/^./, (c) => c.toUpperCase());
  return { id: `srd-monster-${id}`, name, summary: summary(d), source: 'srd-5.1', body: intro ? intro.replace(/\*\*/g, '') : undefined, tags: [], data: d };
}

const out = readdirSync(EN).filter((f) => f.endsWith('.md')).map(from51).filter(Boolean);
const extra = new URL('./monster52.mjs', import.meta.url);
if (existsSync(extra) && existsSync(join(root, 'p52'))) { const { from52 } = await import(extra); out.push(...from52(root, out, { family, habitat, nature, summary })); }
const clean = (o) => { if (Array.isArray(o)) return o.map(clean); if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !(typeof v === 'number' && Number.isNaN(v))).map(([k, v]) => [k, clean(v)])); return o; };
const file = new URL('../../src/modules/bestiarium/srd.json', import.meta.url);
writeFileSync(file, `[\n${out.map((e) => JSON.stringify(clean(e))).join(',\n')}\n]\n`);
console.log(`${out.length} Monster, ${Math.round(readFileSync(file).length / 1024)} KB`);
// quality report
const acts = out.flatMap((m) => [...(m.data.actions ?? []), ...(m.data.legendary?.actions ?? [])].map((a) => ({ m: m.name, ...a })));
const attackText = acts.filter((a) => /auf Treffer|angriff:/i.test(a.text));
console.log(`Aktionen ${acts.length}, mit Angriff ${acts.filter((a) => a.attack).length}/${attackText.length}, Angriff ohne Schaden ${acts.filter((a) => a.attack && !a.damage).length}, mit Rettungswurf ${acts.filter((a) => a.save).length}, Fläche ${acts.filter((a) => a.area).length}, Aufladung ${acts.filter((a) => a.recharge).length}`);
if (process.argv.includes('--liste')) {
  console.log('ANGRIFF FEHLT', attackText.filter((a) => !a.attack).map((a) => `${a.m}: ${a.name}: ${a.text.slice(0, 90)}`).join('\n'));
  console.log('SCHADEN FEHLT', acts.filter((a) => a.attack && !a.damage).map((a) => `${a.m}: ${a.name}: ${a.text.slice(0, 200)}`).join('\n'));
  console.log('AUFLADUNG OHNE FLÄCHE', acts.filter((a) => a.recharge && !a.area && !a.attack).map((a) => `${a.m}: ${a.name}: ${a.text.slice(0, 160)}`).join('\n'));
  console.log('SG IM TEXT, KEIN WURF', acts.filter((a) => /SG-\d+/.test(a.text) && !a.save).map((a) => `${a.m}: ${a.name}: ${a.text.slice(0, 160)}`).join('\n'));
}
