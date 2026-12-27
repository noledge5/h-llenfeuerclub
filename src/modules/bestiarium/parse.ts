import type { Ability, Action, Area, ConditionId, DamageType, Feature, MonsterData, Size } from '@/core/types';

/**
 * Reads attacks, saves, areas and whole statblocks out of plain text, German or English, 2014 or 2024 wording.
 * No imports at runtime: tools/srd/monster.mjs runs this file with node as well.
 */
declare module '@/core/types' {
  interface Action {
    /** damage that belongs to the save after a hit (poison of a bite), not to the hit itself */
    saveDamage?: { dice: string; type: DamageType }[];
    /** legendary actions: how many uses it costs */
    cost?: number;
  }
}

const WORDS: Record<string, number> = { ein: 1, einem: 1, einen: 1, eine: 1, einer: 1, eineinhalb: 1.5, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12 };
const NUM = '(\\d+(?:[.,]\\d+)?|ein(?:em|en|er|e)?|eineinhalb|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)';
export const toNumber = (s: string) => WORDS[s.toLowerCase()] ?? Number(s.replace(/\.(?=\d{3})/g, '').replace(',', '.'));
/** 5 ft = 1.5 m */
export const feet = (ft: number) => Math.round(ft * 0.3 * 100) / 100;
export const metres = (n: number) => String(n).replace('.', ',');
export const normDice = (s: string) => s.replace(/\s+/g, '').replace(/[WwD]/g, 'd').replace(/[−–]/g, '-');
export const showDice = (s: string) => s.replace(/d(?=\d|%)/g, 'W').replace(/-/g, '−').replace(/([+−])/g, ' $1 ');

const DMG: [RegExp, DamageType][] = [
  [/hieb|slashing/i, 'hieb'], [/stich|piercing/i, 'stich'], [/wucht|bludgeoning/i, 'wucht'], [/feuer|fire/i, 'feuer'], [/kälte|cold/i, 'kaelte'], [/blitz|lightning/i, 'blitz'], [/schall|donner|thunder/i, 'donner'],
  [/gift|poison/i, 'gift'], [/säure|acid/i, 'saeure'], [/nekrotisch|necrotic/i, 'nekrotisch'], [/gleißend|strahlend|radiant/i, 'strahlend'], [/psych/i, 'psychisch'], [/energie|force/i, 'energie'],
];
export const damageType = (s: string): DamageType | undefined => DMG.find(([r]) => r.test(s))?.[1];

const ABIL: [RegExp, Ability][] = [[/^(st[äa]r|str|stä)/i, 'str'], [/^(ges|dex)/i, 'dex'], [/^(kon|con)/i, 'con'], [/^int/i, 'int'], [/^(wei|wis)/i, 'wis'], [/^cha/i, 'cha']];
export const abilityId = (s: string): Ability | undefined => ABIL.find(([r]) => r.test(s.trim()))?.[1];

const COND: [RegExp, ConditionId][] = [
  [/betäubt|stunned/i, 'betaeubt'], [/bewusstlos|unconscious/i, 'bewusstlos'], [/bezaubert|charmed/i, 'bezaubert'], [/blind(?!sicht)|geblendet/i, 'blind'], [/erschöpf|exhaust/i, 'erschoepft'], [/festgesetzt|restrained/i, 'festgesetzt'],
  [/gelähmt|paralyzed/i, 'gelaehmt'], [/gepackt|grappled/i, 'gepackt'], [/kampfunfähig|incapacitated/i, 'kampfunfaehig'], [/liegend|umgestoßen|prone/i, 'liegend'], [/taub|deafened/i, 'taub'], [/unsichtbar|invisible/i, 'unsichtbar'],
  [/verängstigt|frightened/i, 'veraengstigt'], [/vergiftet|poisoned/i, 'vergiftet'], [/versteinert|petrified/i, 'versteinert'],
];
export const conditionIds = (s: string): ConditionId[] => COND.filter(([r]) => r.test(s)).map(([, id]) => id);

/** `12 (2d6 + 5) slashing damage`, `7 (2W4+2) Stichschaden`, `1 Stichschaden` */
const DAMAGE = /(\d+)(?:\s*\((\d+\s*[dDwW]\s*\d+(?:\s*[+\-−–]\s*\d+)?)\))?\s*(?:Punkte?\s+)?((?:nekrotisch|gleißend|strahlend|psychisch)e[rnsm]*\s+Schaden|(?:Hieb|Stich|Wucht|Feuer|Kälte|Blitz|Schall|Donner|Gift|Säure|Energie)schaden|(?:slashing|piercing|bludgeoning|fire|cold|lightning|thunder|poison|acid|necrotic|radiant|psychic|force)\s+damage)/gi;
function damages(s: string) {
  const out: { dice: string; type: DamageType }[] = [];
  for (const m of s.matchAll(DAMAGE)) { const type = damageType(m[3]); if (type) out.push({ dice: m[2] ? normDice(m[2]) : m[1], type }); }
  return out;
}

const plain = (s: string) => s.replace(/[*_]/g, '').replace(/[ \t]+/g, ' ');

function parseAttack(t: string): Action['attack'] {
  const m = /(Nahkampf-?\s*oder\s*Fernkampf|Nahkampf|Fernkampf|Melee or Ranged|Melee|Ranged)[-\s]*(waffen|zauber|weapon|spell)?[-\s]*(?:angriffswurf|angriff|attack(?: roll)?)\s*:?\s*([+\-−]\s*\d+)/i.exec(t);
  if (!m) return undefined;
  const rest = t.slice(m.index, m.index + 260);
  const both = /oder|or/i.test(m[1]), far = /^(fern|ranged)/i.test(m[1]);
  const spell = /zauber|spell/i.test(m[2] ?? '');
  const bonus = Number(m[3].replace(/\s/g, '').replace('−', '-'));
  const metric = /Reichweite/i.test(rest);
  const scale = (s: string) => (metric ? toNumber(s) : feet(Number(s)));
  const reach = /(?:Reichweite|reach)\s+(\d+(?:[.,]\d+)?)\s*(?:m\b|Metern?|ft|feet)(?!\s*\/)/i.exec(rest);
  const range = /(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(?:m\b|Metern?|ft|feet)/i.exec(rest) ?? (far ? /(?:Reichweite|range)\s+(\d+(?:[.,]\d+)?)\s*(?:m\b|Metern?|ft|feet)/i.exec(rest) : null);
  const a: NonNullable<Action['attack']> = { bonus, kind: spell ? 'zauber' : far ? 'fern' : 'nah' };
  if (!far) a.reach = reach ? scale(reach[1]) : 1.5;
  if (range && (far || both || !reach)) a.range = [scale(range[1]), scale(range[2] ?? range[1])];
  return a;
}

const SAVE = [
  /SG[\s-]*(\d+)[\s-]*(Stärke|Geschicklichkeits?|Konstitutions?|Intelligenz|Weisheits?|Charisma)-?\s*rettungsw/i,
  /DC\s*(\d+)\s*(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s*(?:saving throw|save)/i,
];
const SAVE2 = [
  /(Stärke|Geschicklichkeits?|Konstitutions?|Intelligenz|Weisheits?|Charisma)-?\s*rettungsw[üu]rf\w*\s*:?\s*\(?SG\s*(\d+)/i,
  /(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s*saving throw\s*:?\s*DC\s*(\d+)/i,
];
export function parseSave(t: string): Action['save'] {
  let ability: Ability | undefined, dc = 0;
  for (const r of SAVE) { const m = r.exec(t); if (m) { ability = abilityId(m[2]); dc = Number(m[1]); break; } }
  if (!ability) for (const r of SAVE2) { const m = r.exec(t); if (m) { ability = abilityId(m[1]); dc = Number(m[2]); break; } }
  if (!ability) return undefined;
  const half = /ander(?:e)?nfalls\s+(?:nur\s+)?(?:die Hälfte|halb)|sonst die Hälfte|halben? Schaden|Hälfte des Schadens|half as much|half damage/i.test(t);
  return half ? { ability, dc, half } : { ability, dc };
}

export function parseArea(t: string): Area | undefined {
  const de = (r: string) => new RegExp(r.replace(/NUM/g, NUM), 'i').exec(t);
  let m = de('Kegel(?:s)?\\s+(?:von|mit(?: einer)? (?:Länge|Größe) von)\\s+NUM\\s*M') ?? de('NUM[\\s-]*Meter[\\s-]*(?:langen?r?s?\\s+)?Kegel') ?? de('NUM\\s*m[\\s-]*(?:langen?r?s?\\s+)?Kegel');
  if (m) return { shape: 'kegel', size: toNumber(m[1]) };
  m = /(\d+)-foot(?:-long)?[ -]cone/i.exec(t); if (m) return { shape: 'kegel', size: feet(Number(m[1])) };
  m = de('NUM\\s*M(?:etern?)?\\s+lange?[nrms]?(?:\\s+und|,)?\\s+NUM\\s*M(?:etern?)?\\s+breite?[nrms]?\\s+Linie') ?? de('Linie\\s+(?:von|mit)\\s+NUM\\s*M(?:etern?)?\\s+Länge\\s+und\\s+NUM\\s*M(?:etern?)?\\s+Breite') ?? de('Linie[^.]{0,30}?NUM\\s*M(?:etern?)?\\s+lang\\w*[^.]{0,20}?NUM\\s*M(?:etern?)?\\s+breit');
  if (m) return { shape: 'linie', size: toNumber(m[1]), width: toNumber(m[2]) };
  m = de('NUM\\s*M(?:etern?)?\\s+breite?[nrms]?(?:\\s+und|,)?\\s+NUM\\s*M(?:etern?)?\\s+lange?[nrms]?\\s+Linie') ?? de('Linie[^.]{0,30}?Breite von\\s+NUM\\s*M(?:etern?)?[^.]{0,20}?Länge von\\s+NUM');
  if (m) return { shape: 'linie', size: toNumber(m[2]), width: toNumber(m[1]) };
  m = /(\d+)-foot(?:-long)?[ -]line(?:[^.]*?(\d+) feet wide)?/i.exec(t) ?? /(\d+)-foot-long, (\d+)-foot-wide line/i.exec(t); if (m) return { shape: 'linie', size: feet(Number(m[1])), width: m[2] ? feet(Number(m[2])) : 1.5 };
  m = /line that is (\d+) feet long and (\d+) feet wide/i.exec(t); if (m) return { shape: 'linie', size: feet(Number(m[1])), width: feet(Number(m[2])) };
  m = de('(?:Würfel|Kubus)[^.]{0,40}?NUM\\s*M') ?? de('NUM[\\s-]*Meter[\\s-]*Würfel'); if (m) return { shape: 'wuerfel', size: toNumber(m[1]) };
  m = /(\d+)-foot cube/i.exec(t); if (m) return { shape: 'wuerfel', size: feet(Number(m[1])) };
  m = de('Radius\\s+von\\s+(?:bis zu\\s+)?NUM\\s*M') ?? de('NUM[\\s-]*Meter[\\s-]*Radius'); if (m) return { shape: 'kreis', size: toNumber(m[1]) };
  m = /(\d+)-foot[ -](?:radius|emanation)/i.exec(t); if (m) return { shape: /emanation/i.test(m[0]) ? 'aura' : 'kreis', size: feet(Number(m[1])) };
  m = de('[Jj]ede[rns]?\\s+(?:andere\\s+|feindliche\\s+)?(?:Kreatur|Humanoide)[^.]{0,60}?Abstand von (?:bis zu )?NUM\\s*M') ?? de('Emanation von NUM\\s*M'); if (m) return { shape: 'aura', size: toNumber(m[1]) };
  m = /each (?:other )?creature[^.]{0,60}?within (\d+) feet/i.exec(t); if (m) return { shape: 'aura', size: feet(Number(m[1])) };
  return undefined;
}

/** "Feuerodem (Aufladung 5–6)" -> clean name plus recharge, uses, cost */
export function parseName(raw: string): { name: string; recharge?: string; uses?: Feature['uses']; cost?: number } {
  const out: ReturnType<typeof parseName> = { name: raw.trim().replace(/[.:]$/, '') };
  const cut = (r: RegExp) => { const m = r.exec(out.name); if (m) out.name = out.name.replace(m[0], ' ').replace(/\s{2,}/g, ' ').replace(/\(\s*[,;]?\s*\)/, '').trim(); return m; };
  let m = cut(/\(?(?:Aufladung|Recharge)\s*(\d)(?:\s*[–-]\s*(\d))?\)?/i);
  if (m) out.recharge = m[2] ? `${m[1]}-${m[2]}` : m[1];
  else if ((m = cut(/\((?:Aufladung|lädt sich|Recharges?)[^)]*(kurze|short)[^)]*\)/i))) out.recharge = 'kurze Rast';
  else if ((m = cut(/\((?:Aufladung|lädt sich|Recharges?)[^)]*(lange|long)[^)]*\)/i))) out.recharge = 'lange Rast';
  if ((m = cut(/\(?(\d+)\s*(?:-?mal täglich|\/\s*(?:Tag|Day)(?:\s+each)?)\)?/i))) out.uses = { max: Number(m[1]), per: 'tag' };
  if ((m = /\((?:kostet|costs)\s+(\d+)\s+(?:Aktionen|actions)\)/i.exec(out.name))) out.cost = Number(m[1]);
  return out;
}

const EFFECT: Partial<Record<DamageType, string>> = { feuer: 'feuer', kaelte: 'frost', blitz: 'blitz', gift: 'gift', saeure: 'saeure', strahlend: 'licht', nekrotisch: 'schatten', donner: 'schall', energie: 'arkan', psychisch: 'arkan' };

/** One action or trait. Numbers are read from the text, the text itself stays. */
export function parseAction(rawName: string, text: string): Action {
  const { name, recharge, uses, cost } = parseName(rawName);
  const t = plain(text);
  const a: Action = { name, text: text.trim() };
  const attack = parseAttack(t);
  if (attack) {
    a.attack = attack;
    const hit = /(?:Treffer|Hit)\s*:\s*([\s\S]*)/i.exec(t)?.[1] ?? t;
    // the hit itself: up to the first sentence end or to the clause that starts the save
    const first = /^([\s\S]*?)(?:\.(?=\s|$)|,?\s+und (?:das Ziel|die Kreatur) muss|,? and the target must|;)/i.exec(hit)?.[1] ?? hit;
    const versatile = first.split(/,?\s+(?:oder|or)\s+(?=\d+\s*\()/i)[0];
    const d = damages(versatile);
    if (d.length) a.damage = d;
    const rest = hit.slice(first.length);
    const save = parseSave(hit);
    if (save) {
      a.save = { ability: save.ability, dc: save.dc };
      const later = /Scheitert|misslingt|failed save|or take|erleidet|Failure/i.test(rest) ? damages(rest) : [];
      if (later.length) { a.saveDamage = [later[0]]; if (save.half) a.save.half = true; }
    }
  } else {
    const save = parseSave(t);
    if (save) { a.save = save; const d = damages(t); if (d.length) { a.damage = d.slice(0, /plus|und \d/.test(t) ? 2 : 1); a.effect = EFFECT[d[0].type]; if (!a.effect) delete a.effect; } }
    const area = save ? parseArea(t) : undefined;
    if (area) a.area = area;
  }
  if (recharge) a.recharge = recharge;
  if (uses) a.uses = uses;
  if (cost) a.cost = cost;
  return a;
}

// ---------------------------------------------------------------- whole statblock
export const TYPES: { id: string; genus: 'm' | 'f' | 'n'; en: string; plural: string }[] = [
  { id: 'Aberration', genus: 'f', en: 'aberration', plural: 'Aberrationen' }, { id: 'Drache', genus: 'm', en: 'dragon', plural: 'Drachen' }, { id: 'Elementar', genus: 'm', en: 'elemental', plural: 'Elementare' }, { id: 'Feenwesen', genus: 'n', en: 'fey', plural: 'Feenwesen' },
  { id: 'Himmlisches Wesen', genus: 'n', en: 'celestial', plural: 'Himmlische Wesen' }, { id: 'Humanoid', genus: 'm', en: 'humanoid', plural: 'Humanoide' }, { id: 'Konstrukt', genus: 'n', en: 'construct', plural: 'Konstrukte' }, { id: 'Monstrosität', genus: 'f', en: 'monstrosity', plural: 'Monstrositäten' },
  { id: 'Pflanze', genus: 'f', en: 'plant', plural: 'Pflanzen' }, { id: 'Riese', genus: 'm', en: 'giant', plural: 'Riesen' }, { id: 'Schlick', genus: 'm', en: 'ooze', plural: 'Schlicke' }, { id: 'Tier', genus: 'n', en: 'beast', plural: 'Tiere' },
  { id: 'Unhold', genus: 'm', en: 'fiend', plural: 'Unholde' }, { id: 'Untoter', genus: 'm', en: 'undead', plural: 'Untote' },
];
export const typeId = (s: string): string | undefined => {
  if (/himmlisch|celestial/i.test(s)) return 'Himmlisches Wesen';
  if (/untot|undead/i.test(s)) return 'Untoter';
  if (/unhold|fiend/i.test(s)) return 'Unhold';
  if (/schlick|schleim|ooze/i.test(s)) return 'Schlick';
  if (/bestie|\btiere?\b|beast/i.test(s)) return 'Tier';
  return TYPES.find((t) => new RegExp(`${t.id.slice(0, 6)}|${t.en}`, 'i').test(s))?.id;
};
const SIZE: [RegExp, Size][] = [[/winzig|tiny/i, 'winzig'], [/klein|small/i, 'klein'], [/mittel|medium/i, 'mittel'], [/gigantisch|gargantuan/i, 'gigantisch'], [/riesig|huge/i, 'riesig'], [/groß|gross|large/i, 'gross']];
export const sizeId = (s: string): Size | undefined => SIZE.find(([r]) => r.test(s))?.[1];

export const parseCr = (s: string): number => { const m = /(\d+)\s*\/\s*(\d+)/.exec(s); if (m) return Number(m[1]) / Number(m[2]); const n = /(\d+(?:[.,]\d+)?)/.exec(s); return n ? Number(n[1].replace(',', '.')) : 0; };

const ALIGN: [RegExp, string][] = [
  [/rechtschaffen|lawful/i, 'rechtschaffen'], [/chaotisch|chaotic/i, 'chaotisch'],
];
export function alignmentDe(s: string): string {
  const t = s.trim();
  if (/unaligned|gesinnungslos/i.test(t)) return 'gesinnungslos';
  if (/any|jede/i.test(t)) {
    if (/non-good|nicht gut/i.test(t)) return 'jede nicht gute Gesinnung';
    if (/non-lawful|nicht rechtschaffen/i.test(t)) return 'jede nicht rechtschaffene Gesinnung';
    if (/chaotic|chaotisch/i.test(t)) return 'jede chaotische Gesinnung';
    if (/evil|böse/i.test(t)) return 'jede böse Gesinnung';
    return 'jede Gesinnung';
  }
  if (/50/.test(t)) return 'neutral gut (50 %) oder neutral böse (50 %)';
  const a = ALIGN.find(([r]) => r.test(t))?.[1] ?? 'neutral';
  const b = /good|\bgut/i.test(t) ? 'gut' : /evil|böse/i.test(t) ? 'böse' : /neutral/i.test(t) && a !== 'neutral' ? 'neutral' : '';
  return `${a}${b ? ` ${b}` : ''}`;
}

const SKILL: [RegExp, string][] = [
  [/akrobat|acrobat/i, 'akrobatik'], [/arkan|arcana/i, 'arkane-kunde'], [/athlet/i, 'athletik'], [/auftreten|perform/i, 'auftreten'], [/einschücht|intimid/i, 'einschuechtern'], [/fingerf|sleight/i, 'fingerfertigkeit'], [/geschicht|history/i, 'geschichte'],
  [/heilkunde|medizin|medicine/i, 'heilkunde'], [/heimlich|stealth/i, 'heimlichkeit'], [/tieren|animal/i, 'mit-tieren-umgehen'], [/motiv|insight/i, 'motiv-erkennen'], [/nachforsch|investig/i, 'nachforschungen'], [/naturk|nature/i, 'naturkunde'], [/religion/i, 'religion'],
  [/täusch|decept/i, 'taeuschen'], [/überleben|surviv/i, 'ueberleben'], [/überzeug|persua/i, 'ueberzeugen'], [/wahrnehm|percept/i, 'wahrnehmung'],
];
export const skillId = (s: string) => SKILL.find(([r]) => r.test(s))?.[1];

export interface ParsedStatblock { name: string; data: Partial<MonsterData>; /** what could not be read */ missing: string[]; found: string[] }

const SECTIONS: [RegExp, 'traits' | 'actions' | 'bonusActions' | 'reactions' | 'legendary' | 'lair'][] = [
  [/^(merkmale|eigenschaften|traits)$/i, 'traits'], [/^(aktionen|actions)$/i, 'actions'], [/^(bonusaktionen|bonus actions?)$/i, 'bonusActions'], [/^(reaktionen|reactions?)$/i, 'reactions'], [/^(legendäre aktionen|legendary actions?)$/i, 'legendary'], [/^(hortaktionen|lair actions?)$/i, 'lair'],
];
const HEAD = /^(rüstungsklasse|armor class|rk\b|ac\b|trefferpunkte|hit points|tp\b|hp\b|bewegungsrate|bewegung|speed|rettungswürfe|saving throws|fertigkeiten|skills|sinne|senses|sprachen|languages|herausforderungsgrad|herausforderung|challenge|hg\b|cr\b|schadensresistenz|damage resist|schadensimmunit|damage immun|schadensanfällig|damage vulner|zustandsimmunit|condition immun|resistenzen|resistances|immunitäten|immunities|anfälligkeiten|vulnerabilities|übungsbonus|proficiency bonus|initiative|ausrüstung|gear)/i;
const TYPE_LINE = /(winzig|klein|mittel|groß|riesig|gigantisch|tiny|small|medium|large|huge|gargantuan)/i;

/** Plain text statblock as people paste it from a book or a website. */
export function parseStatblock(input: string): ParsedStatblock {
  const lines = input.replace(/\r/g, '').split('\n').map((l) => l.replace(/^#+\s*/, '').replace(/^\s*>\s?/, '').replace(/\*{2,3}|__/g, '').trim()).filter(Boolean);
  const found: string[] = [], missing: string[] = [];
  const typeAt = lines.findIndex((l, i) => i < 6 && TYPE_LINE.test(l) && !!typeId(l));
  const name = (typeAt > 0 ? lines[typeAt - 1] : lines[0] ?? '').replace(/^[*_]+|[*_]+$/g, '') || 'Neues Monster';
  const data: Partial<MonsterData> = {};
  const note = (k: string, ok: boolean) => (ok ? found : missing).push(k);
  if (typeAt >= 0) {
    const l = lines[typeAt].replace(/[*_]/g, '');
    data.size = sizeId(l) ?? 'mittel'; data.type = typeId(l) ?? 'Monstrosität';
    const sub = /\(([^)]+)\)/.exec(l)?.[1]; if (sub) data.subtype = sub[0].toUpperCase() + sub.slice(1);
    const al = l.split(',').slice(1).join(',').trim(); if (al) data.alignment = alignmentDe(al);
  }
  note('Größe und Art', typeAt >= 0);
  // the head runs until the first section title or the first feature
  const secAt = lines.map((l) => SECTIONS.find(([r]) => r.test(l.replace(/[:.]$/, '')))?.[1]);
  const metric = !/\bft\b|feet/i.test(input) || /\d\s*m\b/.test(input);
  const dist = (s: string) => (metric ? toNumber(s) : feet(Number(s)));
  const row = (r: RegExp) => { const l = lines.find((x) => r.test(x)); return l?.replace(r, '').replace(/^[:\s]+/, ''); };
  const ac = row(/^(Rüstungsklasse|Armor Class|RK|AC)\b/i);
  if (ac) { data.ac = Number(/\d+/.exec(ac)?.[0] ?? 10); const n = /\(([^)]+)\)/.exec(ac)?.[1]; if (n) data.acNote = armorDe(n); }
  note('Rüstungsklasse', !!ac);
  const hp = row(/^(Trefferpunkte|Hit Points|TP|HP)\b/i);
  if (hp) { data.hp = Number(/\d+/.exec(hp)?.[0] ?? 1); const d = /\(([^)]*[dDwW]\d[^)]*)\)/.exec(hp)?.[1]; if (d) data.hitDice = normDice(d); }
  note('Trefferpunkte', !!hp);
  const sp = row(/^(Bewegungsrate|Bewegung|Speed)\b/i);
  if (sp) {
    const speed: MonsterData['speed'] = {};
    const get = (r: RegExp) => { const m = r.exec(sp); return m ? dist(m[1]) : undefined; };
    const N = '(\\d+(?:[.,]\\d+)?)';
    const walk = get(new RegExp(`^${N}`)) ?? get(new RegExp(`(?:Gehen|Walk)\\s*${N}`, 'i')); if (walk !== undefined) speed.gehen = walk;
    const fl = get(new RegExp(`(?:Fliegen|Flug\\w*|fly)\\s*${N}`, 'i')); if (fl) speed.fliegen = fl;
    const sw = get(new RegExp(`(?:Schwimm\\w*|swim)\\s*${N}`, 'i')); if (sw) speed.schwimmen = sw;
    const cl = get(new RegExp(`(?:Kletter\\w*|climb)\\s*${N}`, 'i')); if (cl) speed.klettern = cl;
    const bu = get(new RegExp(`(?:Grab\\w*|burrow)\\s*${N}`, 'i')); if (bu) speed.graben = bu;
    data.speed = speed; if (/schweb|hover/i.test(sp)) data.hover = true;
  }
  note('Bewegungsrate', !!sp);
  const abilities = readAbilities(lines);
  if (abilities) data.abilities = abilities;
  note('Attributswerte', !!abilities);
  const bonuses = (s: string) => [...s.matchAll(/([A-Za-zÄÖÜäöüß' ]+?)\s*([+\-−]\s*\d+)/g)].map((m) => [m[1].trim(), Number(m[2].replace(/\s/g, '').replace('−', '-'))] as const);
  const sv = row(/^(Rettungswürfe|Saving Throws|Saves)\b/i);
  if (sv) { data.saves = {}; for (const [k, v] of bonuses(sv)) { const id = abilityId(k); if (id) data.saves[id] = v; } }
  const sk = row(/^(Fertigkeiten|Skills)\b/i);
  if (sk) { data.skills = {}; for (const [k, v] of bonuses(sk)) { const id = skillId(k); if (id) data.skills[id] = v; } }
  const dmg = (s?: string) => (s ? DMG.filter(([r]) => r.test(s)).map(([, id]) => id) : undefined);
  const res = row(/^(Schadensresistenzen|Damage Resistances|Resistenzen|Resistances)\b/i); if (res) data.resistances = dmg(res);
  const imm = row(/^(Schadensimmunitäten|Damage Immunities|Immunitäten|Immunities)\b/i); if (imm) { data.immunities = dmg(imm.split(';')[0]); const c = conditionIds(imm); if (c.length) data.conditionImmunities = c; }
  const vul = row(/^(Schadensanfälligkeiten|Damage Vulnerabilities|Anfälligkeiten|Vulnerabilities)\b/i); if (vul) data.vulnerabilities = dmg(vul);
  const ci = row(/^(Zustandsimmunitäten|Condition Immunities)\b/i); if (ci) data.conditionImmunities = conditionIds(ci);
  const se = row(/^(Sinne|Senses)\b/i);
  if (se) {
    const g = (r: RegExp) => { const m = r.exec(se); return m ? dist(m[1]) : undefined; };
    const senses: NonNullable<MonsterData['senses']> = { passiv: Number(/(?:passive?r?\s*(?:Wahrnehmung|Perception))\s*(\d+)/i.exec(se)?.[1] ?? 10) };
    const dv = g(/(?:Dunkelsicht|darkvision)\s*(\d+(?:[.,]\d+)?)/i); if (dv) senses.dunkelsicht = dv;
    const bv = g(/(?:Blindsicht|blindsight)\s*(\d+(?:[.,]\d+)?)/i); if (bv) senses.blindsicht = bv;
    const tv = g(/(?:Wahre? ?[Ss]icht\w*|Wahrsicht|truesight)\s*(\d+(?:[.,]\d+)?)/i); if (tv) senses.wahrsicht = tv;
    const ts = g(/(?:Erschütterungssinn|tremorsense)\s*(\d+(?:[.,]\d+)?)/i); if (ts) senses.erschuetterungssinn = ts;
    data.senses = senses;
  }
  const la = row(/^(Sprachen|Languages)\b/i); if (la) data.languages = la.replace(/^[–—-]$/, '');
  const cr = row(/^(Herausforderungsgrad|Herausforderung|Challenge Rating|Challenge|HG|CR)\b/i);
  if (cr) { data.cr = parseCr(cr); const xp = /([\d.,]+)\s*(?:EP|XP)|(?:EP|XP)\s*([\d.,]+)/i.exec(cr); if (xp) data.xp = Number((xp[1] ?? xp[2]).replace(/[.,]/g, '')); }
  note('Herausforderungsgrad', !!cr);

  // features: "Name. Text" lines, continued lines belong to the one before
  let sec: (typeof SECTIONS)[number][1] = 'traits';
  let lastHead = -1;
  lines.forEach((l, i) => { if (HEAD.test(l) && (secAt.findIndex(Boolean) < 0 || i < secAt.findIndex(Boolean))) lastHead = i; });
  const items: { sec: typeof sec; name: string; text: string }[] = [];
  let legendText = '';
  for (let i = Math.max(lastHead + 1, typeAt + 1); i < lines.length; i++) {
    if (secAt[i]) { sec = secAt[i]!; continue; }
    if (HEAD.test(lines[i]) && !/[.!]\s/.test(lines[i])) continue;
    if (isAbilityLine(lines[i])) continue;
    const l = lines[i].replace(/^[*_]+/, '');
    const m = /^([A-ZÄÖÜ][^.!?:]{1,70}?(?:\([^)]*\))?)[.:][*_]*\s+(.+)$/.exec(l);
    const words = m ? m[1].replace(/\([^)]*\)/g, '').trim().split(/\s+/).length : 99;
    const sentence = m && /^(Der|Die|Das|Ein|Eine|Wenn|Jede|If|The|Each|A|An|On|As|Treffer|Hit|Scheitert|Failure|Success|Fehlschlag|Erfolg)\b/.test(m[1]) && words > 3;
    if (m && words <= 8 && !sentence && !/^(Treffer|Hit|Failure|Success|Fehlschlag|Erfolg|Fehlschlag oder Erfolg)$/i.test(m[1])) items.push({ sec, name: m[1], text: m[2] });
    else if (sec === 'legendary' && !items.some((x) => x.sec === 'legendary')) legendText += (legendText ? ' ' : '') + l;
    else if (items.length && items[items.length - 1].sec === sec) items[items.length - 1].text += `\n${l}`;
  }
  const of = (s: typeof sec) => items.filter((x) => x.sec === s).map((x) => parseAction(x.name, x.text));
  const tr = of('traits'); if (tr.length) data.traits = tr;
  data.actions = of('actions');
  const ba = of('bonusActions'); if (ba.length) data.bonusActions = ba;
  const re = of('reactions'); if (re.length) data.reactions = re;
  const le = of('legendary'); if (le.length) data.legendary = { count: Number(/(\d+)/.exec(legendText)?.[1] ?? 3), text: legendText || undefined, actions: le };
  const lr = of('lair'); if (lr.length) data.lair = lr;
  note('Aktionen', !!data.actions.length);
  return { name, data, missing, found };
}

const isAbilityLine = (l: string) => /^(STR|STÄ|ST|GES|GE|DEX|KON|KO|CON|INT|IN|WEI|WE|WIS|CHA|CH)\b[\s\d()+−\-,|A-ZÄÖÜa-zäöü]*$/.test(l) && !/[a-zäöüß]{5,}/.test(l) || /^\d+\s*\([+−-]\d+\)/.test(l);
function readAbilities(lines: string[]): MonsterData['abilities'] | undefined {
  const ORDER: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const text = lines.join('\n');
  // one line per ability or all in one: "STR 16 (+3)", "Str 16 +3 +5"
  const out: Partial<Record<Ability, number>> = {};
  for (const m of text.matchAll(/\b(STR|STÄ|Stärke|Str|GES|Geschicklichkeit|DEX|Dex|KON|Konstitution|CON|Con|INT|Intelligenz|Int|WEI|Weisheit|WIS|Wis|CHA|Charisma|Cha)[:.]?\s+(\d{1,2})\b/g)) { const id = abilityId(m[1]); if (id && out[id] === undefined) out[id] = Number(m[2]); }
  if (ORDER.every((k) => out[k] !== undefined)) return out as MonsterData['abilities'];
  // header line, then "16 (+3) 12 (+1) …"
  const i = lines.findIndex((l) => /\b(STR|STÄ|ST)\b.*\b(GES|GE|DEX)\b/i.test(l));
  if (i >= 0) { const nums = [...lines.slice(i + 1, i + 8).join(' ').matchAll(/(\d{1,2})\s*\([+−-]?\s*\d+\)/g)].slice(0, 6).map((m) => Number(m[1])); if (nums.length === 6) return Object.fromEntries(ORDER.map((k, n) => [k, nums[n]])) as MonsterData['abilities']; }
  return undefined;
}

const ARMOR: [RegExp, string][] = [
  [/natural armor/gi, 'natürliche Rüstung'], [/studded leather(?: armor)?/gi, 'beschlagenes Leder'], [/leather armor|leather/gi, 'Lederrüstung'], [/hide armor|hide/gi, 'Fellrüstung'], [/chain shirt/gi, 'Kettenhemd'], [/scale mail/gi, 'Schuppenpanzer'], [/chain mail/gi, 'Kettenpanzer'],
  [/breastplate/gi, 'Brustplatte'], [/half plate/gi, 'Halbplatte'], [/\bplate\b/gi, 'Plattenrüstung'], [/splint/gi, 'Schienenpanzer'], [/patchwork armor/gi, 'Flickenrüstung'], [/armor scraps/gi, 'Rüstungsreste'], [/barding scraps/gi, 'Reste eines Rossharnischs'], [/\bshield\b/gi, 'Schild'],
  [/with mage armor/gi, 'mit Magierrüstung'], [/with barkskin/gi, 'mit Rindenhaut'], [/while prone/gi, 'wenn liegend'], [/in humanoid form/gi, 'in humanoider Gestalt'], [/in (bear|boar|wolf|tiger|rat) (?:and|or) hybrid form/gi, 'in Tier- und Hybridgestalt'],
];
export const armorDe = (s: string) => ARMOR.reduce((t, [r, d]) => t.replace(r, d), s);
