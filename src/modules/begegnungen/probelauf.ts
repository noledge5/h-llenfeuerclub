import { mod, pbForLevel } from '@/core/rules';
import type { Ability, Action, Entity, MonsterData } from '@/core/types';
import { mehrfach } from '../kampf/klug';
import { stufeVon } from './rechnen';

/** Trial run: plays the fight many times with simple tactics. An estimate, not a promise. */
type Formel = [n: number, seiten: number, plus: number][];
export interface SimHeld { id: string; name: string; ac: number; hp: number; dex: number; saves: Partial<Record<Ability, number>>; bonus: number; schaden: Formel; angriffe: number; /** area spells per fight */ flaeche?: { mal: number; formel: Formel; dc: number }; heilt?: number }
export interface SimGegner { name: string; ac: number; hp: number; dex: number; saveDex: number; angriffe: { bonus: number; schaden: Formel; mal: number }[]; flaeche?: { dc: number; ability: Ability; half: boolean; schaden: Formel; ziele: number; ab: number }; welle?: number; gezielt: number }
export interface Ergebnis { laeufe: number; sieg: number; runden: number; helden: { id: string; name: string; schaden: number; boden: number }[] }

const prng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function formel(texte: string[]): Formel {
  const out: Formel = [];
  for (const t of texte) for (const m of t.replace(/−/g, '-').matchAll(/([+-]?)\s*(?:(\d*)[dw](\d+)|(\d+))/gi)) { const s = m[1] === '-' ? -1 : 1; out.push(m[3] ? [s * Number(m[2] || 1), Number(m[3]), 0] : [0, 0, s * Number(m[4])]); }
  return out;
}
export function simuliere(helden: SimHeld[], gegner: SimGegner[], laeufe = 200, seed = 7): Ergebnis {
  const r = prng(seed), w = (n: number) => 1 + Math.floor(r() * n);
  const wurf = (f: Formel, krit = false) => { let sum = 0; for (const [n, s, p] of f) { sum += p; for (let i = 0; i < Math.abs(n) * (krit ? 2 : 1); i++) sum += Math.sign(n) * w(s); } return Math.max(0, sum); };
  const summe = helden.map(() => ({ schaden: 0, boden: 0 }));
  let sieg = 0, runden = 0;
  for (let l = 0; l < laeufe; l++) {
    const H = helden.map((h) => ({ h, hp: h.hp, nahm: 0, fiel: false, flaeche: h.flaeche?.mal ?? 0, heil: h.heilt ? 1 + Math.floor(h.heilt / 3) : 0 })), G = gegner.map((g) => ({ g, hp: g.hp, bereit: true }));
    const order = [...H.map((x) => ({ i: w(20) + x.h.dex, x, held: true as const })), ...G.map((x) => ({ i: w(20) + x.g.dex, x, held: false as const }))].sort((a, b) => b.i - a.i);
    let runde = 0;
    const steht = () => H.some((x) => x.hp > 0), droht = () => G.some((x) => x.hp > 0);
    const trifft = (x: (typeof H)[number], n: number) => { const d = Math.min(x.hp, n); x.nahm += d; x.hp -= d; if (x.hp <= 0) x.fiel = true; };
    while (runde < 25 && steht() && droht()) {
      runde++;
      for (const o of order) {
        if (!steht() || !droht()) break;
        if (o.held) {
          const x = o.x as (typeof H)[number];
          if (x.hp <= 0) continue;
          const da = G.filter((y) => y.hp > 0 && (y.g.welle ?? 1) <= runde);
          const liegt = x.heil > 0 ? H.find((y) => y.hp <= 0) : undefined;
          if (liegt) { liegt.hp = Math.min(liegt.h.hp, w(8) + 3 + Math.floor((x.h.heilt ?? 1) / 2)); x.heil--; continue; }
          if (!da.length) continue;
          if (x.flaeche > 0 && x.h.flaeche && da.length >= 3) { x.flaeche--; const n = wurf(x.h.flaeche.formel); for (const y of da.slice(0, 3)) y.hp -= w(20) + y.g.saveDex >= x.h.flaeche.dc ? Math.floor(n / 2) : n; continue; }
          for (let a = 0; a < x.h.angriffe; a++) { const z = da.filter((y) => y.hp > 0).sort((p, q) => p.hp - q.hp)[0]; if (!z) break; const d = w(20); if (d === 20 || (d > 1 && d + x.h.bonus >= z.g.ac)) z.hp -= wurf(x.h.schaden, d === 20); }
        } else {
          const x = o.x as (typeof G)[number];
          if (x.hp <= 0 || (x.g.welle ?? 1) > runde) continue;
          const f = x.g.flaeche;
          if (f && !x.bereit && w(6) >= f.ab) x.bereit = true;
          if (f && x.bereit) { x.bereit = f.ab <= 1; const n = wurf(f.schaden); const ziele = H.filter((y) => y.hp > 0).sort(() => r() - 0.5).slice(0, f.ziele); for (const y of ziele) { const ok = w(20) + (y.h.saves[f.ability] ?? 0) >= f.dc; trifft(y, ok ? (f.half ? Math.floor(n / 2) : 0) : n); } continue; }
          for (const a of x.g.angriffe) for (let k = 0; k < a.mal; k++) { const da = H.filter((y) => y.hp > 0); if (!da.length) break; const z = r() < x.g.gezielt ? da.sort((p, q) => p.hp - q.hp)[0] : da[Math.floor(r() * da.length)]; const d = w(20); if (d === 20 || (d > 1 && d + a.bonus >= z.h.ac)) trifft(z, wurf(a.schaden, d === 20)); }
        }
      }
    }
    if (!droht()) sieg++;
    runden += runde;
    H.forEach((x, i) => { summe[i].schaden += x.nahm; if (x.fiel) summe[i].boden++; });
  }
  return { laeufe, sieg: sieg / laeufe, runden: runden / laeufe, helden: helden.map((h, i) => ({ id: h.id, name: h.name, schaden: summe[i].schaden / laeufe, boden: summe[i].boden / laeufe })) };
}

const ALLE: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
/** Typical values of a class at its level. Exact builds differ, so the result is a guide. */
export function simHeld(e: Entity<'character'>): SimHeld {
  const d = e.data, level = stufeVon(e), pb = d.derived?.pb ?? pbForLevel(level), k = (d.classes ?? []).map((c) => `${c.id} ${c.name}`).join(' ').toLowerCase();
  const magie = /magier|zauberer|hexen|druid|barde|klerik|wizard|sorcer|warlock|cleric|bard/.test(k), schurke = /schurk|rogue/.test(k), stark = /kämpf|kaempf|barbar|paladin|waldl|mönch|moench|fighter|ranger|monk/.test(k), heiler = /klerik|druid|barde|paladin|cleric|bard/.test(k);
  const m = Math.max(...ALLE.filter((a) => (magie ? a === 'int' || a === 'wis' || a === 'cha' : a === 'str' || a === 'dex')).map((a) => mod(d.abilities?.[a] ?? 10)), 0);
  const stufenW = level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;
  return {
    id: e.id, name: e.name, ac: d.derived?.ac ?? 10 + mod(d.abilities?.dex ?? 10), hp: Math.max(1, d.maxHp), dex: d.derived?.initiative ?? mod(d.abilities?.dex ?? 10), saves: Object.fromEntries(ALLE.map((a) => [a, mod(d.abilities?.[a] ?? 10) + (d.saves?.includes(a) ? pb : 0)])),
    bonus: pb + m, angriffe: stark && level >= 5 ? (level >= 11 && /kämpf|kaempf|fighter/.test(k) ? 3 : 2) : 1,
    schaden: magie ? formel([`${stufenW}d10`]) : schurke ? formel([`1d6+${m}`, `${Math.ceil(level / 2)}d6`]) : formel([`1d8+${m + 1}`]),
    flaeche: magie ? { mal: Math.max(1, Math.floor((level + 1) / 2)), formel: formel([level >= 5 ? '8d6' : level >= 3 ? '3d8' : '3d6']), dc: 8 + pb + m } : undefined, heilt: heiler ? level : undefined,
  };
}
export const simBeispiel = (n: number, level: number): SimHeld[] => Array.from({ length: n }, (_, i) => { const k = ['Kämpfer', 'Magier', 'Kleriker', 'Schurke'][i % 4], magie = k === 'Magier'; return { ...simHeld({ id: String(i), name: `${k} ${level}`, data: { classes: [{ id: k, name: k, level, hitDie: 8 }], abilities: { str: 16, dex: 14, con: 14, int: 16, wis: 16, cha: 10 }, maxHp: (magie ? 6 : 8) + 2 + (level - 1) * (magie ? 6 : 7), derived: { ac: magie ? 13 : 16, initiative: 2, passive: 12, pb: pbForLevel(level), level }, saves: [] } } as any) }; });
const GEZIELT: Record<string, number> = { taktisch: 0.7, hinterhaeltig: 0.7, aggressiv: 0.25, defensiv: 0.3, beschuetzend: 0.3, aengstlich: 0.4 };
export function simGegner(name: string, d: MonsterData, o: { welle?: number; behaviour?: string } = {}): SimGegner {
  const f = (d.actions ?? []).filter((a: Action) => a.save && a.area && a.damage?.length)[0];
  return { name, ac: d.ac, hp: d.hp, dex: mod(d.abilities?.dex ?? 10), saveDex: d.saves?.dex ?? mod(d.abilities?.dex ?? 10), welle: o.welle, gezielt: GEZIELT[o.behaviour ?? d.behaviour ?? ''] ?? 0.35,
    angriffe: mehrfach(d).map((x) => ({ bonus: x.action.attack?.bonus ?? 0, mal: x.count, schaden: formel((x.action.damage ?? []).map((y) => y.dice)) })),
    flaeche: f ? { dc: f.save!.dc, ability: f.save!.ability, half: !!f.save!.half, schaden: formel(f.damage!.map((x) => x.dice)), ziele: Math.max(1, Math.min(4, Math.round(f.area!.size / 4.5))), ab: Number(/(\d)/.exec(f.recharge ?? '')?.[1] ?? (f.recharge ? 5 : 1)) } : undefined };
}
