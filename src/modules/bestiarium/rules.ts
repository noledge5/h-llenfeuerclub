import { pbForCr, XP_BY_CR } from '@/core/rules';
import type { Action, Feature, MonsterData, Size } from '@/core/types';
import { normDice } from './parse';

/** Challenge ratings in order; a "step" is one place in this list. */
export const CRS = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)];
export const stepOf = (cr: number) => { let b = 0; CRS.forEach((c, i) => { if (Math.abs(c - cr) < Math.abs(CRS[b] - cr)) b = i; }); return b; };
const clampStep = (n: number) => Math.max(0, Math.min(CRS.length - 1, Math.round(n)));

/**
 * What a typical monster of a challenge rating looks like: hit points, armour class, attack bonus, damage per round, save DC.
 * Own table, smoothed from the medians of the SRD monsters in srd.json.
 */
const TABLE: [number, number, number, number, number][] = [
  [3, 11, 2, 1, 10], [9, 12, 3, 4, 11], [13, 12, 4, 6, 11], [21, 12, 4, 8, 11], [29, 13, 4, 11, 11], [45, 13, 5, 16, 12], [60, 14, 5, 21, 12], [80, 14, 6, 26, 13], [95, 15, 7, 32, 14], [113, 15, 7, 36, 15], [126, 16, 7, 40, 15], [138, 16, 8, 44, 15], [157, 17, 9, 54, 16], [172, 17, 10, 62, 17], [180, 17, 10, 68, 17], [186, 18, 10, 75, 17], [192, 18, 11, 84, 18], [200, 18, 11, 92, 18], [212, 19, 11, 99, 19], [228, 19, 12, 106, 19], [250, 19, 13, 112, 20], [260, 19, 13, 117, 20], [272, 19, 14, 122, 20], [300, 20, 14, 129, 21], [350, 21, 15, 136, 22], [420, 22, 16, 143, 23], [470, 22, 17, 151, 24], [530, 22, 17, 159, 24], [560, 23, 17, 168, 24], [590, 23, 18, 177, 24], [610, 24, 18, 187, 24], [635, 24, 18, 197, 25], [655, 25, 19, 208, 25], [676, 25, 19, 222, 25],
];
export const expected = (cr: number) => { const [hp, ac, attack, dpr, dc] = TABLE[stepOf(cr)]; return { hp, ac, attack, dpr, dc }; };

export function avgDice(expr: string): number {
  let s = 0;
  for (const m of normDice(expr).matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/g)) { const g = m[1] === '-' ? -1 : 1; s += g * (m[4] !== undefined ? Number(m[4]) : (Number(m[2] || 1) * (Number(m[3]) + 1)) / 2); }
  return s;
}
const dmgOf = (d?: { dice: string }[]) => (d ?? []).reduce((s, x) => s + avgDice(x.dice), 0);
/** average damage of one use; poison after a hit counts for a bit more than half, saves succeed sometimes */
export const actionDamage = (a: Action) => dmgOf(a.damage) + dmgOf(a.saveDamage) * 0.6;

const COUNT: Record<string, number> = { ein: 1, eine: 1, einen: 1, einem: 1, einmal: 1, zwei: 2, zweimal: 2, drei: 3, dreimal: 3, vier: 4, viermal: 4, fünf: 5, sechs: 6, sieben: 7, one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const COUNTS = new RegExp(`(?<![a-zäöüß])(${Object.keys(COUNT).join('|')})(?![a-zäöüß])`, 'gi');
const stem = (s: string) => s.toLowerCase().replace(/\s*\(.*$/, '').replace(/(e[nr]?|s)$/, '').slice(0, 12);
export const isMulti = (a: { name: string }) => /mehrfach|multiattack/i.test(a.name);

/** How often each attack is made in one turn, read from the multiattack text. */
export function routine(d: Pick<MonsterData, 'actions'>): { name: string; count: number; damage: number }[] {
  const attacks = (d.actions ?? []).filter((a) => a.attack && a.damage?.length);
  if (!attacks.length) return [];
  const best = attacks.reduce((x, a) => (actionDamage(a) > actionDamage(x) ? a : x));
  const multi = d.actions!.find(isMulti);
  if (!multi) return [{ name: best.name, count: 1, damage: actionDamage(best) }];
  const t = multi.text.toLowerCase().split(/alternativ|stattdessen|, oder |\boder zwei|\bentweder/)[0] || multi.text.toLowerCase();
  const nums = [...t.matchAll(COUNTS)].map((m) => ({ at: m.index!, n: COUNT[m[1].toLowerCase()] }));
  const out: { name: string; count: number; damage: number }[] = [];
  let end = -1;
  for (const { a, at } of attacks.map((x) => ({ a: x, at: t.indexOf(stem(x.name)) })).filter((x) => x.at >= 0).sort((x, y) => x.at - y.at)) {
    const next = { name: a.name, count: nums.filter((x) => x.at < at).pop()?.n ?? 1, damage: actionDamage(a) };
    // "zwei Angriffe mit Krummsäbel oder Kurzbogen": one of them, not both
    const between = end >= 0 ? t.slice(end, at) : '', last = out[out.length - 1];
    if (last && /(?<![a-zäöüß])(oder|or)(?![a-zäöüß])/.test(between) && !nums.some((x) => x.at > end && x.at < at)) { if (next.damage > last.damage) out[out.length - 1] = next; } else out.push(next);
    end = at;
  }
  if (out.length) return out;
  return [{ name: best.name, count: nums[0]?.n ?? 2, damage: actionDamage(best) }];
}

export interface CrEstimate { cr: number; defensive: number; offensive: number; hp: number; ac: number; dpr: number; attack: number; dc: number | null; lines: string[] }
const byTable = (v: number, col: 0 | 3) => { let i = 0; while (i < TABLE.length - 1 && v > (TABLE[i][col] + TABLE[i + 1][col]) / 2) i++; return i; };
const n1 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const crT = (c: number) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' } as Record<number, string>)[c] ?? String(c);

export function estimateCr(d: Partial<MonsterData>): CrEstimate {
  const lines: string[] = [];
  // ---- defence
  let hp = d.hp ?? 1;
  const phys = (l?: string[]) => ['hieb', 'stich', 'wucht'].every((x) => l?.includes(x));
  const guess = d.cr ?? 1;
  const factor = phys(d.immunities) ? (guess > 10 ? 1.25 : 1.6) : phys(d.resistances) ? (guess > 10 ? 1.1 : guess > 4 ? 1.3 : 1.6) : (d.immunities?.length ?? 0) + (d.resistances?.length ?? 0) >= 4 ? 1.2 : 1;
  hp = Math.round(hp * factor);
  if (factor > 1) lines.push(`Resistenzen und Immunitäten: ${d.hp} TP zählen wie ${hp} TP.`);
  const regen = (d.traits ?? []).find((t) => /regeneration/i.test(t.name));
  if (regen) { const r = Number(/(\d+)\s*Trefferpunkte|(\d+)\s*Hit Points/i.exec(regen.text)?.[1] ?? 10); hp += r * 3; lines.push(`Regeneration über drei Runden: +${r * 3} TP.`); }
  const leg = (d.traits ?? []).find((t) => /legendäre resistenz|legendary resistance/i.test(t.name));
  if (leg) { const plus = guess > 16 ? 60 : guess > 10 ? 40 : 20; hp += plus; lines.push(`Legendäre Resistenz: +${plus} TP.`); }
  const dStep = byTable(hp, 0), dAc = (d.ac ?? 10) - TABLE[dStep][1];
  const defStep = clampStep(dStep + Math.trunc(dAc / 2));
  lines.push(`Verteidigung: ${hp} TP passen zu HG ${crT(CRS[dStep])}. RK ${d.ac ?? 10} liegt ${dAc === 0 ? 'genau im Schnitt' : `${Math.abs(dAc)} ${dAc > 0 ? 'über' : 'unter'} dem Schnitt`}, das ergibt HG ${crT(CRS[defStep])}.`);
  // ---- offence
  const rt = routine({ actions: d.actions });
  const normal = rt.reduce((s, r) => s + r.count * r.damage, 0);
  if (rt.length) lines.push(`Angriffe je Runde: ${rt.map((r) => `${r.count} × ${r.name} (${n1(r.damage)})`).join(', ')} = ${n1(normal)} Schaden.`);
  const areas = (d.actions ?? []).filter((a) => a.save && a.damage?.length && !a.attack);
  const area = areas.length ? areas.reduce((x, a) => (actionDamage(a) > actionDamage(x) ? a : x)) : undefined;
  let dpr = normal;
  if (area) {
    const v = actionDamage(area) * (area.area ? 2 : 1), limited = !!(area.recharge || area.uses);
    const mixed = limited ? (v + 2 * normal) / 3 : Math.max(v, normal);
    if (mixed > dpr) { dpr = mixed; lines.push(`${area.name}: ${n1(actionDamage(area))} Schaden${area.area ? ' an zwei Zielen' : ''}${limited ? ', einmal in drei Runden' : ''}, im Schnitt ${n1(dpr)} je Runde.`); }
  }
  const attacks = (d.actions ?? []).filter((a) => a.attack);
  if (d.legendary?.actions.length) {
    const one = (a: Action) => { const own = actionDamage(a); if (own) return own; const t = a.text.toLowerCase(); const hit = attacks.find((x) => t.includes(stem(x.name))); return hit ? actionDamage(hit) : 0; };
    const best = Math.max(0, ...d.legendary.actions.map((a) => one(a) * Math.floor(d.legendary!.count / (a.cost ?? 1))));
    if (best) { dpr += best; lines.push(`Legendäre Aktionen: +${n1(best)} Schaden je Runde.`); }
  }
  if ([...(d.traits ?? []), ...(d.actions ?? [])].some((t) => /zauberwirken|spellcasting/i.test(t.name))) lines.push('Zauber sind nicht eingerechnet. Rechne bei starken Zaubern mit 1 bis 3 Stufen mehr.');
  const oStep = byTable(dpr, 3);
  const attack = attacks.length ? Math.max(...attacks.map((a) => a.attack!.bonus)) : 0;
  const dcs = (d.actions ?? []).filter((a) => a.save).map((a) => a.save!.dc), dc = dcs.length ? Math.max(...dcs) : null;
  const useDc = !attacks.length || (!!area && dc !== null && actionDamage(area) > normal * 1.5 && !area.recharge);
  const diff = useDc && dc !== null ? dc - TABLE[oStep][4] : attacks.length ? attack - TABLE[oStep][2] : 0;
  const offStep = clampStep(oStep + Math.trunc(diff / 2));
  lines.push(`Angriff: ${n1(dpr)} Schaden je Runde passen zu HG ${crT(CRS[oStep])}. ${useDc && dc !== null ? `SG ${dc}` : `Angriffsbonus +${attack}`} liegt ${diff === 0 ? 'genau im Schnitt' : `${Math.abs(diff)} ${diff > 0 ? 'über' : 'unter'} dem Schnitt`}, das ergibt HG ${crT(CRS[offStep])}.`);
  const cr = CRS[clampStep((defStep + offStep) / 2)];
  lines.push(`Mittelwert aus Verteidigung und Angriff: HG ${crT(cr)}.`);
  return { cr, defensive: CRS[defStep], offensive: CRS[offStep], hp, ac: d.ac ?? 10, dpr, attack, dc, lines };
}

// ---------------------------------------------------------------- scaling
export const HIT_DIE: Record<Size, number> = { winzig: 4, klein: 6, mittel: 8, gross: 10, riesig: 12, gigantisch: 20 };
const mod = (n: number) => Math.floor((n - 10) / 2);
/** Hit dice for a wished number of hit points; the result is the average the dice really give. */
export function hitDiceFor(hp: number, size: Size, con: number): { hp: number; hitDice: string } {
  const die = HIT_DIE[size] ?? 8, per = (die + 1) / 2 + mod(con);
  const n = Math.max(1, Math.round(hp / Math.max(1, per))), bonus = n * mod(con);
  return { hp: Math.max(1, Math.floor((n * (die + 1)) / 2 + bonus)), hitDice: `${n}d${die}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}` };
}
const LADDER = [4, 6, 8, 10, 12];
/** Same die, more or fewer of it; below one die the die shrinks. */
export function scaleDice(dice: string, factor: number, plus = 0): string {
  const e = normDice(dice), target = Math.max(1, avgDice(e) * factor);
  const m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(e);
  if (!m) return /^\d+$/.test(e) ? String(Math.max(1, Math.round(target))) : e;
  let die = Number(m[2]); const bonus = Math.max(-1, Number(m[3] ?? 0) + plus);
  const count = () => (target - bonus) / ((die + 1) / 2);
  while (count() < 0.75 && LADDER.indexOf(die) > 0) die = LADDER[LADDER.indexOf(die) - 1];
  const n = Math.max(1, Math.round(count()));
  return `${n}d${die}${bonus ? (bonus > 0 ? `+${bonus}` : bonus) : ''}`;
}
const german = (s: string) => s.replace(/d/g, 'W');
/** Numbers inside the rule text follow the new values. */
export function rewriteText(text: string, k: { factor: number; hit: number; dc: number; plus?: number }): string {
  const sg = (n: string) => String(Math.max(8, Number(n) + k.dc));
  return text
    .replace(/(\d+) \((\d+\s*[WwDd]\s*\d+(?:\s*[+\-−]\s*\d+)?)\)/g, (_, _a, dice) => { const d = scaleDice(dice, k.factor, /[+\-−]/.test(dice) ? k.plus : 0); return `${Math.max(1, Math.floor(avgDice(d)))} (${/[Ww]/.test(dice) ? german(d) : d})`; })
    .replace(/([+−-])(\d+)( auf Treffer| to hit)/g, (_, s, n, r) => { const v = (s === '+' ? 1 : -1) * Number(n) + k.hit; return `${v < 0 ? '−' : '+'}${Math.abs(v)}${r}`; })
    .replace(/((?:angriff|Attack Roll):\*?\s*)\+(\d+)(?!\d| auf| to)/g, (_, r, n) => `${r}+${Number(n) + k.hit}`)
    .replace(/(SG[- ]|DC )(\d+)/g, (_, r, n) => `${r}${sg(n)}`);
}
export function scaleAction(a: Action, k: { factor: number; hit: number; dc: number; plus?: number }): Action {
  const b: Action = { ...a, text: rewriteText(a.text, k) };
  const dice = (l?: Action['damage']) => l?.map((d) => ({ ...d, dice: scaleDice(d.dice, k.factor, /[+-]/.test(d.dice) ? k.plus : 0) }));
  if (a.attack) b.attack = { ...a.attack, bonus: a.attack.bonus + k.hit };
  if (a.damage) b.damage = dice(a.damage);
  if (a.saveDamage) b.saveDamage = dice(a.saveDamage);
  if (a.save) b.save = { ...a.save, dc: Math.max(8, a.save.dc + k.dc) };
  return b;
}
export const mapActions = (d: MonsterData, f: (a: Action) => Action): Partial<MonsterData> => ({
  traits: d.traits?.map((t) => f(t as Action)) as Feature[] | undefined, actions: d.actions?.map(f), bonusActions: d.bonusActions?.map(f), reactions: d.reactions?.map(f), lair: d.lair?.map(f),
  legendary: d.legendary ? { ...d.legendary, actions: d.legendary.actions.map(f) } : undefined,
});

/** New challenge rating with hit points, AC, attack, damage and DC moved along the table. */
export function scaleMonster(d: MonsterData, cr: number): MonsterData {
  const from = expected(d.cr), to = expected(cr), pb = pbForCr(cr) - pbForCr(d.cr);
  const hit = to.attack - from.attack, dc = to.dc - from.dc, ability = hit - pb;
  const main = d.abilities.str >= d.abilities.dex ? 'str' : 'dex';
  const abilities = { ...d.abilities, [main]: Math.max(1, Math.min(30, d.abilities[main] + ability * 2)) };
  const shift = (o?: Record<string, number>) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v + pb])) : undefined);
  return {
    ...d, ...mapActions(d, (a) => scaleAction(a, { factor: to.dpr / from.dpr, hit, dc, plus: ability })),
    ...hitDiceFor((d.hp * to.hp) / from.hp, d.size, abilities.con), ac: Math.max(8, d.ac + to.ac - from.ac), abilities,
    saves: shift(d.saves as any) as MonsterData['saves'], skills: shift(d.skills), cr, pb: pbForCr(cr), xp: XP_BY_CR[cr] ?? d.xp,
  };
}

// ---------------------------------------------------------------- templates
export interface MonsterTemplate { id: 'elite' | 'boss' | 'schwach'; name: string; text: string; apply: (d: MonsterData) => MonsterData }
const step = (cr: number, by: number) => CRS[clampStep(stepOf(cr) + by)];
export const TEMPLATES: MonsterTemplate[] = [
  { id: 'schwach', name: 'Schwächling', text: 'Fällt schnell, trifft leichter Rüstung nicht mehr. Gut für Horden.', apply: (d) => {
    const x = scaleMonster(d, step(d.cr, -2));
    return { ...x, morale: Math.max(10, (d.morale ?? 50) - 25), ...hitDiceFor(Math.max(1, Math.round(d.hp / 4)), d.size, d.abilities.con) };
  } },
  { id: 'elite', name: 'Elite', text: 'Mehr Trefferpunkte, bessere Werte und eine zweite Luft.', apply: (d) => {
    const x = scaleMonster(d, step(d.cr, 2));
    const heal = Math.max(5, Math.round(x.hp / 5));
    return { ...x, morale: Math.min(100, (d.morale ?? 50) + 15), traits: [...(x.traits ?? []), { name: 'Zähigkeit der Elite', text: `Wenn das Wesen einen Rettungswurf nicht schafft, darf der Wurf wiederholt werden. Das neue Ergebnis gilt.`, uses: { max: 1, per: 'tag' } }], bonusActions: [...(x.bonusActions ?? []), { name: 'Zweite Luft', text: `Das Wesen erhält ${heal} Trefferpunkte zurück, sobald höchstens die Hälfte der Trefferpunkte übrig ist.`, uses: { max: 1, per: 'tag' } }] };
  } },
  { id: 'boss', name: 'Boss', text: 'Drei legendäre Aktionen, legendäre Resistenz und eine zweite Phase bei halben Trefferpunkten.', apply: (d) => {
    const x = scaleMonster(d, step(d.cr, 3));
    const attack = x.actions?.filter((a) => a.attack).sort((a, b) => actionDamage(b) - actionDamage(a))[0];
    const dc = expected(x.cr).dc, dice = scaleDice('2d6', Math.max(1, expected(x.cr).dpr / 30));
    const legendary = x.legendary ?? { count: 3, text: `Das Wesen hat drei legendäre Aktionen je Runde. Jede wird am Ende des Zugs einer anderen Kreatur eingesetzt. Verbrauchte Aktionen kommen zu Beginn des eigenen Zugs zurück.`, actions: [
      { name: 'Bewegung', text: `Das Wesen bewegt sich bis zur halben Bewegungsrate, ohne Gelegenheitsangriffe auszulösen.` },
      ...(attack ? [{ name: attack.name, text: `Das Wesen führt einen Angriff aus: ${attack.name}.` }] : []),
      { name: 'Machtwelle (kostet 2 Aktionen)', cost: 2, text: `Jede Kreatur im Abstand von bis zu 3 Metern muss einen SG-${dc}-Stärkerettungswurf bestehen, oder sie erleidet ${Math.floor(avgDice(dice))} (${german(dice)}) Wuchtschaden und wird umgestoßen.`, save: { ability: 'str' as const, dc }, damage: [{ dice, type: 'wucht' as const }], area: { shape: 'aura' as const, size: 3 } },
    ] };
    const res = (x.traits ?? []).some((t) => /Legendäre Resistenz/.test(t.name));
    return { ...x, ...hitDiceFor(Math.round(x.hp * 1.5), x.size, x.abilities.con), morale: 100, legendary, traits: res ? x.traits : [{ name: 'Legendäre Resistenz', text: `Wenn das Wesen einen Rettungswurf nicht schafft, kann der Wurf in einen Erfolg verwandelt werden.`, uses: { max: 3, per: 'tag' } }, ...(x.traits ?? [])], phases: x.phases?.length ? x.phases : [{ atHpPercent: 50, name: 'Entfesselt', text: `Das Wesen beendet alle Zustände auf sich, bewegt sich sofort bis zur vollen Bewegungsrate und hat bis zum Ende des nächsten Zugs Vorteil auf Angriffswürfe.` }] };
  } },
];
