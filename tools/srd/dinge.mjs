// SRD equipment and magic items -> src/modules/gegenstaende/srd.json. Same sources as zauber.mjs. All CC BY 4.0.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CLASS, DAMAGE, dice, firstSentence, folders, germanText, kg, metres, norm, pack, pages, slug } from './lib.mjs';
import { EIGEN, NOTIZ, PLUS_RUESTUNG, PLUS_WAFFEN, VARIANTE, VORLAGE, WAREN } from './dinge-texte.mjs';

export const PROPERTY = { ammunition: 'geschosse', finesse: 'finesse', heavy: 'schwer', light: 'leicht', loading: 'laden', reach: 'weitreichend', thrown: 'wurfwaffe', 'two-handed': 'zweihaendig', versatile: 'vielseitig' };
export const MASTERY = { cleave: 'Spalten', graze: 'Streifen', nick: 'Einkerben', push: 'Stoßen', sap: 'Auslaugen', slow: 'Verlangsamen', topple: 'Umstoßen', vex: 'Plagen' };
const RARITY = { common: 'gewoehnlich', uncommon: 'ungewoehnlich', rare: 'selten', 'very-rare': 'sehr-selten', legendary: 'legendaer', artifact: 'artefakt' };
/** SRD 5.2: value of magic items; consumables cost half */
const VALUE = { gewoehnlich: 100, ungewoehnlich: 400, selten: 4000, 'sehr-selten': 40000, legendaer: 200000 };
const AMMO = { arrow: 'Pfeile', bolt: 'Bolzen', needle: 'Nadeln', 'firearm-bullet': 'Bleikugeln', 'sling-bullet': 'Schleuderkugeln' };
const CONTAINER = { Backpack: 15, Sack: 15, Pouch: 3, Chest: 150, Barrel: 150, Basket: 20, Bucket: 12, Quiver: 1, 'Map or Scroll Case': 1, 'Crossbow Bolt Case': 1, Saddlebags: 15, 'Component Pouch': 3 };
const CONSUMABLE = /^(Acid|Alchemist's Fire|Holy Water|Antitoxin|Oil|Basic Poison|Torch|Candle|Rations|Perfume)$/;
const THROWN = { Acid: { damage: [{ dice: '2d6', type: 'saeure' }], effect: 'saeure' }, "Alchemist's Fire": { damage: [{ dice: '1d4', type: 'feuer' }], effect: 'feuerpfeil' }, 'Holy Water': { damage: [{ dice: '2d8', type: 'strahlend' }], effect: 'strahlendes-leuchten' } };

export function weapon(f, tags) {
  const p = tags.filter((t) => PROPERTY[t]).map((t) => PROPERTY[t]);
  const w = { damage: dice(f.damage), type: DAMAGE[f.damageType], properties: p, group: f.category === 'simple' ? 'einfach' : 'krieg' };
  if (f.versatileDamage) w.versatile = dice(f.versatileDamage);
  if (f.normalRange) w.range = [metres(f.normalRange), metres(f.longRange)];
  if (f.mastery) w.mastery = MASTERY[f.mastery];
  if (f.ammunition) w.ammunition = AMMO[f.ammunition];
  w.ranged = f.range === 'ranged'; w.ability = w.ranged ? 'dex' : 'str';
  return w;
}
export function armor(f) {
  const kind = { light: 'leicht', medium: 'mittel', heavy: 'schwer', shield: 'schild' }[f.category];
  return { base: f.baseAc, kind, maxDex: kind === 'leicht' ? null : kind === 'mittel' ? 2 : 0, ...(f.strength ? { strength: f.strength } : {}), ...(f.stealthDisadvantage ? { stealthDisadvantage: true } : {}) };
}
/** Automatic bonuses the character sheet can add up. Only unconditional ones. */
export function bonuses(c) {
  const b = {}, f = c.fields ?? {};
  if (typeof f.attackBonus === 'number' && c.type === 'template') b.attack = f.attackBonus;
  if (typeof f.damageBonus === 'number') b.damage = f.damageBonus;
  if (typeof f.acBonus === 'number') b.ac = f.acBonus;
  for (const e of c.effects ?? []) {
    const plain = !e.when || /^self\.equipped$/.test(e.when.trim()), v = e.value;
    if (typeof e.target === 'string') {
      const a = e.target.match(/^abilities\.(\w+)\.score$/)?.[1];
      if (a && e.op === 'atLeast' && plain) b[`ability:${a}`] = v;
      if (a && e.op === 'add' && plain) b[`abilityPlus:${a}`] = 2;
      if (e.target === 'combat.ac' && e.op === 'add' && typeof v === 'number' && (plain || /equipment\.tags/.test(e.when))) b.ac = v;
      if (e.target === 'proficiency.bonus' && plain) b.pb = v;
      if (e.target === 'senses.darkvision' && plain) b.darkvision = metres(v);
      if (e.target === 'skills.sleightOfHand') b['skill:fingerfertigkeit'] = v;
    } else if (e.target?.fields?.where?.includes("'save' in item.tags") && typeof v === 'number') b.saves = v;
    else if (e.target?.fields?.where?.includes("'skill' in item.tags") && typeof v === 'number') b.checks = v;
    else if (e.target?.rolls?.includes('attack.spell') && typeof v === 'number') b.spellAttack = v;
    else if (e.target?.fields?.where?.includes('spellcasting.wizard.dc') && typeof v === 'number') { b.spellDc = v; b.spellAttack ??= v; }
  }
  return Object.keys(b).length ? b : undefined;
}
const RECHARGE = (r, n) => (r == null ? undefined : `${String(r).replace(/\s+/g, '').replace(/d/g, 'W')} ${String(r) === '1' && n !== 1 ? 'Ladung' : 'Ladungen'} zur Morgendämmerung`);
const SLOT = [[/cloak|cape|mantle|wings/i, 'ruecken'], [/boots|slippers/i, 'fuesse'], [/glove|gauntlet|bracers/i, 'haende'], [/belt|girdle/i, 'taille'], [/helm|hat|headband|circlet|cap|eyes of|goggles|crown/i, 'kopf'], [/amulet|necklace|periapt|medallion|brooch|scarab|talisman/i, 'hals'], [/robe/i, 'koerper'], [/ring/i, 'finger']];
const slotOf = (n) => SLOT.find(([r]) => r.test(n))?.[1];

export function convert(p52, p51, rpg) {
  const { content, text } = pack(p52), items = pages(rpg, 'items'), rows = [], used = new Set(), missing = [];
  const nameOf = (c) => text[`${c.id}.name`];
  const find = (n) => items.get(norm(n));
  const section = (body, key) => { const intro = body.split(/\n\n(?=\*{2,3}[^*]+\*{2,3})/)[0], hit = body.split(/\n\n(?=\*{2,3}[^*]+\*{2,3})/).slice(1).find((s) => new RegExp(key, 'i').test(s.slice(0, 60))); return hit ? hit.replace(/^\*{2,3}[^*]+\*{2,3}\s*/, '') : intro; };
  const clean = (s) => germanText(s.replace(/^\*Ionensteine\* tragen ihren Namen[^\n]*\n\n/, '').replace(/\*(?!\*)([^*\n]+)\*(?!\*)/g, '$1'));
  const lookup = (en, name) => {
    const own = EIGEN[en], v = VARIANTE[en], hit = v ? find(v[1]) : find(name ?? en);
    if (hit) used.add(hit.en);
    if (own) return { name: own[0], body: own[1] };
    if (v) return { name: v[0], body: hit?.deBody ? clean(v[2] ? section(hit.deBody, v[2]) : hit.deBody) : NOTIZ[en] ?? '' };
    if (hit?.deName) return { name: hit.deName, body: clean(hit.deBody) || NOTIZ[en] || NOTIZ[hit.en] || '' };
    return null;
  };
  const add = (en, found, data, extra = {}) => {
    const name = found?.name ?? en, tags = [...(extra.tags ?? [])];
    let body = found?.body ?? '';
    if (!found) { missing.push(en); tags.push('englischer-text'); body = extra.english ?? ''; }
    if (!body && NOTIZ[en]) body = NOTIZ[en];
    rows.push({ id: `srd-ding-${slug(name)}`, name, ...(extra.summary || body ? { summary: extra.summary ?? firstSentence(body) } : {}), tags, ...(body ? { body } : {}), source: extra.source ?? 'srd-5.2', data: { ...data, en: en.replace('{base}', '').replace(/\s+/g, ' ').trim() } });
  };
  const W = {}, A = {};
  const magicFields = (c, consumable) => {
    const f = c.fields, rarity = RARITY[f.rarity] ?? 'ungewoehnlich', charges = f.maxCharges ? { max: f.maxCharges, ...(f.recharge != null ? { recharge: RECHARGE(f.recharge, f.recharge) } : {}) } : undefined, bonus = bonuses(c);
    const english = text[`${c.id}.description`] ?? '';
    return { rarity, price: f.cost ?? (rarity === 'artefakt' ? undefined : VALUE[rarity] * (consumable ? 0.5 : 1)), magic: true, ...(f.requiresAttunement ? { attunement: true } : {}), ...(f.attunementClasses ? { attunementClasses: f.attunementClasses.map((x) => CLASS[x.slice(8)]) } : {}), ...(charges ? { charges } : {}), ...(bonus ? { bonus } : {}), ...(/\*\*\*?Curse/.test(english) ? { cursed: true } : {}), ...(f.saveDc ? { saveDc: f.saveDc } : {}) };
  };
  for (const c of content) {
    const f = c.fields ?? {}, en = nameOf(c);
    if (c.type === 'weapon') {
      const w = weapon(f, c.tags), two = w.properties.includes('zweihaendig');
      const data = { category: 'waffe', weight: kg(f.weight ?? 0), price: f.cost, weapon: w, slot: two ? 'beidhaendig' : 'haupthand' };
      const found = lookup(en); W[en] = { data, name: found?.name ?? en };
      add(en, found, data, { summary: `${w.group === 'krieg' ? 'Kriegswaffe' : 'Einfache Waffe'}, ${w.ranged ? 'Fernkampf' : 'Nahkampf'}` });
    } else if (c.type === 'armor') {
      const a = armor(f), data = { category: a.kind === 'schild' ? 'schild' : 'ruestung', weight: kg(f.weight ?? 0), price: f.cost, armor: a, slot: a.kind === 'schild' ? 'nebenhand' : 'koerper' };
      const found = lookup(en); A[en] = { data, name: found?.name ?? en };
      add(en, found, data);
    } else if (c.type === 'gear') {
      const sub = f.category, cap = CONTAINER[en];
      const data = { category: sub === 'ammunition' ? 'munition' : cap ? 'behaelter' : sub === 'tack' ? 'reittier' : 'ausruestung', weight: kg(f.weight ?? 0), price: f.cost, ...(cap ? { capacity: cap } : {}), ...(f.bundle ? { bundle: f.bundle } : {}), ...(CONSUMABLE.test(en) || sub === 'ammunition' ? { consumable: true } : {}), ...(THROWN[en] ?? {}) };
      if (['holy-symbol', 'arcane-focus', 'druidic-focus'].includes(sub)) data.focus = { 'holy-symbol': 'heiliges Symbol', 'arcane-focus': 'arkaner Fokus', 'druidic-focus': 'druidischer Fokus' }[sub];
      if (f.ammunition) data.ammunition = AMMO[f.ammunition];
      const adds = (c.actions ?? []).flatMap((a) => a.steps ?? []).flatMap((s) => s.changes ?? []).filter((x) => x.type === 'addItem');
      if (sub === 'equipment-pack' && adds.length) data.contents = adds.map((x) => ({ en: text[`${String(x.entry.item).replace(/'/g, '')}.name`], qty: x.entry.quantity ?? 1 })).filter((x) => x.en);
      add(en, lookup(en), data);
    } else if (c.type === 'tool') add(en, lookup(en), { category: 'werkzeug', weight: kg(f.weight ?? 0), price: f.cost, ability: f.ability, tool: { 'artisans-tools': 'Handwerk', 'musical-instrument': 'Musik', 'gaming-set': 'Spiel', other: 'Werkzeug' }[f.category] });
    else if (c.type === 'mount') add(en, lookup(en), { category: 'reittier', price: f.cost, capacity: kg(f.carryingCapacity) });
    else if (c.type === 'vehicle') add(en, lookup(en), { category: 'reittier', price: f.cost, vehicle: { drawn: 'Gespann', waterborne: 'Schiff', airborne: 'Luftschiff' }[f.category], ...(f.weight ? { weight: kg(f.weight) } : {}), ...(f.cargoTons ? { capacity: f.cargoTons * 1000 } : {}), ...(f.hp ? { hp: f.hp, ac: f.ac, crew: f.crew, passengers: f.passengers } : {}) });
    else if (c.type === 'magicItem') {
      const cat = f.category, slot = cat === 'ring' ? 'finger' : cat === 'wondrous-item' ? slotOf(en) : undefined;
      if (cat === 'scroll' && f.spellLevel != null) {
        const lv = f.spellLevel, hit = find('Spell Scroll'); used.add(hit?.en);
        add(en, { name: lv ? `Zauberschriftrolle (${lv}. Grad)` : 'Zauberschriftrolle (Zaubertrick)', body: `Eine Zauberschriftrolle mit einem ${lv ? `Zauber des ${lv}. Grades` : 'Zaubertrick'}. Steht er auf der Liste deiner Klasse, kannst du ihn ablesen und ohne Material wirken. Rettungswurf-SG ${f.saveDc ?? '?'}, Angriffsbonus +${f.spellAttackBonus ?? '?'}. Ist der Grad für dich zu hoch, brauchst du einen Wurf mit deinem Zauberattribut gegen SG ${10 + lv}. Danach zerfällt die Schrift zu Staub.` }, { category: 'schriftrolle', ...magicFields(c, false), price: VALUE[RARITY[f.rarity]] / 2, consumable: true, spellLevel: lv, weight: 0.01 });
        continue;
      }
      const potion = cat === 'potion', cap = { 'Bag of Holding': 250, 'Handy Haversack': 450, 'Portable Hole': 8000, 'Efficient Quiver': 30 }[en];
      const data = { category: potion ? 'trank' : cat === 'scroll' ? 'schriftrolle' : cat === 'ring' || slot === 'hals' ? 'schmuck' : cap ? 'behaelter' : 'magisch', ...magicFields(c, potion), weight: f.weight ? kg(f.weight) : potion ? 0.25 : 0.1, ...(slot ? { slot } : {}), ...(potion || cat === 'scroll' ? { consumable: true } : {}), ...(cap ? { capacity: cap, weightless: true } : {}), ...(f.healing ? { heal: dice(f.healing), effect: 'heilung' } : {}), ...(cat === 'wand' || cat === 'rod' ? { slot: 'haupthand', form: cat === 'wand' ? 'zauberstab' : 'zepter' } : {}) };
      if (f.spells?.length) data.spells = f.spells.map((s) => text[`${s}.name`]).filter(Boolean);
      add(en, lookup(en), data, { english: text[`${c.id}.description`] });
    }
  }
  // magic weapons and armour as finished items
  const baseOf = (en) => W[en] ?? A[en];
  for (const c of content.filter((x) => x.type === 'template' && VORLAGE[x.id.split('.')[1]])) {
    const [pattern, bases, pageName] = VORLAGE[c.id.split('.')[1]], en = nameOf(c), own = EIGEN[en], hit = pageName ? find(pageName) : null;
    if (hit) used.add(hit.en);
    for (const b of bases) {
      const base = baseOf(b) ?? { data: { category: 'munition', weight: 0.025, consumable: true }, name: 'Pfeil' };
      const name = pattern ? pattern.replace('{b}', base.name) : hit?.deName ?? en.replace('{base}', base.name);
      add(en.replace('{base}', b), { name, body: own?.[1] ?? clean(hit?.deBody ?? '') }, { ...structuredClone(base.data), ...magicFields(c, base.data.category === 'munition'), base: base.name });
    }
  }
  for (const n of [1, 2, 3]) {
    const rarityW = ['ungewoehnlich', 'selten', 'sehr-selten'][n - 1], rarityA = ['selten', 'sehr-selten', 'legendaer'][n - 1];
    for (const en of PLUS_WAFFEN) { const b = W[en]; if (b) add(`${en} +${n}`, { name: `${b.name} +${n}`, body: `Diese magische Waffe gibt dir einen Bonus von +${n} auf Angriffs- und Schadenswürfe.` }, { ...structuredClone(b.data), rarity: rarityW, price: VALUE[rarityW] + (b.data.price ?? 0), magic: true, bonus: { attack: n, damage: n }, base: b.name }); }
    for (const en of PLUS_RUESTUNG) { const b = A[en]; if (!b) continue; const shield = en === 'Shield', r = shield ? rarityW : rarityA; add(`${en} +${n}`, { name: `${b.name} +${n}`, body: shield ? `Hältst du diesen Schild, steigt deine RK zusätzlich zum normalen Bonus um ${n}.` : `Trägst du diese Rüstung, steigt deine RK um ${n}.` }, { ...structuredClone(b.data), rarity: r, price: VALUE[r] + (b.data.price ?? 0), magic: true, bonus: { ac: n }, base: b.name }); }
    add(`Arrows +${n}`, { name: `Pfeile +${n}`, body: `Ein Geschoss mit einem Bonus von +${n} auf Angriffs- und Schadenswürfe. Trifft es, verliert es seine Magie.` }, { category: 'munition', rarity: rarityW, price: VALUE[rarityW] / 20, weight: 0.025, magic: true, consumable: true, bonus: { attack: n, damage: n }, ammunition: 'Pfeile' });
  }
  for (const w of ['Shield, +1, +2, or +3', 'Weapon, +1, +2, or +3', 'Armor, +1, +2, or +3', 'Ammunition, +1, +2, or +3', 'Potion of Healing']) { const h = find(w); if (h) used.add(h.en); }
  // items that only the 2014 rules know
  for (const p of new Set(items.values())) {
    if (used.has(p.en) || !p.deName || rows.some((r) => r.data.en === p.en || r.name === p.deName)) continue;
    const m = p.meta, cat = m.category ?? '', cost = m.cost?.match(/([\d,.]+)\s*(cp|sp|gp)/), lb = m.weight?.match(/^(\d+)?\s*(½|1\/2|1\/4)?\s*lb/);
    const weight = lb ? kg(Number(lb[1] ?? 0) + (lb[2] === '1/4' ? 0.25 : lb[2] ? 0.5 : 0)) : undefined, rarity = m.rarity ? RARITY[m.rarity.split(/ or |,| \(/)[0].trim().replace(' ', '-')] : undefined;
    const slot = /wondrous/.test(cat) ? slotOf(p.en) : /^ring/.test(cat) ? 'finger' : undefined;
    const category = /potion/.test(cat) ? 'trank' : /^ring/.test(cat) || slot === 'hals' ? 'schmuck' : /tool|instrument|gaming/.test(cat) ? 'werkzeug' : /ammunition/.test(cat) ? 'munition' : /vehicle|tack|saddle/.test(cat) ? 'reittier' : /^weapon/.test(cat) ? 'waffe' : /^armor/.test(cat) ? 'ruestung' : m.rarity ? 'magisch' : 'ausruestung';
    add(p.en, { name: p.deName, body: clean(p.deBody) || NOTIZ[p.en] || '' }, { category, ...(cost ? { price: Number(cost[1].replace(/,/g, '')) * { cp: 0.01, sp: 0.1, gp: 1 }[cost[2]] } : rarity ? { price: VALUE[rarity] } : {}), ...(weight ? { weight } : {}), ...(m.rarity ? { magic: true, rarity: rarity ?? 'selten' } : {}), ...(m.attunement ? { attunement: true } : {}), ...(m.charges ? { charges: { max: Number(m.charges.split('/')[1]) } } : {}), ...(slot ? { slot } : {}) }, { source: 'srd-5.1' });
  }
  for (const [name, price, weight, note] of WAREN) add(name, { name, body: note ? `Schmuckstein im Wert von ${price.toLocaleString('de-DE')} GM. Leicht zu tragen, leicht zu tauschen.` : `Handelsware, Preis je 500 Gramm.` }, { category: 'material', price, weight, ...(note ? { gem: true } : {}) }, { source: 'srd-5.1' });
  const byId = new Map();
  for (const r of rows) { let id = r.id, n = 2; while (byId.has(id)) id = `${r.id}-${n++}`; if (id !== r.id && byId.get(r.id).name === r.name && !r.data.magic) continue; byId.set(id, { ...r, id }); }
  const out = [...byId.values()], idOf = new Map(out.map((r) => [r.data.en, r]));
  for (const r of out) if (r.data.contents) { r.data.contents = r.data.contents.map((x) => ({ itemId: idOf.get(x.en)?.id, name: idOf.get(x.en)?.name ?? x.en, qty: x.qty })); r.body = `${r.body ? `${r.body}\n\n` : ''}**Inhalt:** ${r.data.contents.map((x) => (x.qty > 1 ? `${x.qty}× ${x.name}` : x.name)).join(', ')}`; r.summary = firstSentence(`Inhalt: ${r.data.contents.map((x) => x.name).join(', ')}`); }
  for (const r of out) weightFromText(r);
  return { rows: out.sort((a, b) => a.name.localeCompare(b.name, 'de')), missing };
}
/** The two SRD versions disagree on some weights. The German text is what people read, so its number wins. */
export function weightFromText(r) {
  const m = /wiegt[^.]{0,60}?(\d[\d.,]*) (?:Kilogramm|kg)/i.exec((r.body ?? '').replace(/\n/g, ' '));
  if (m && r.data.weight != null) r.data.weight = Number(m[1].replace(/\.(?=\d{3})/g, '').replace(',', '.'));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { rows, missing } = convert(...folders());
  writeFileSync(new URL('../../src/modules/gegenstaende/srd.json', import.meta.url), `[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
  const count = {}; for (const r of rows) count[r.data.category] = (count[r.data.category] ?? 0) + 1;
  console.log(`${rows.length} Gegenstände`, count, `ohne deutschen Text: ${missing.length ? missing.join(', ') : 'keiner'}`);
}
