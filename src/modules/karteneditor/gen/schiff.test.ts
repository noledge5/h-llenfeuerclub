import { describe, expect, it } from 'vitest';
import type { Pt } from '@/core/types';
import { blocksMove, mapForPlayers } from '@/core/visibility';
import { CRAFT, GUNS, REFITS } from '@/modules/schiffe/schiff';
import { mapDataOf, tokensFor } from '../karte';
import { compile, type Doc } from '../model';
import { STAMP } from '../render/stamps';
import { boarding, gunsOn, PLANS, shipDecks } from './schiff';

const hits = (a: Pt, b: Pt, c: Pt, d: Pt) => { const s = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
/** half cells reached on foot, doors open */
function walk(d: Doc, from: Pt) {
  const start: Pt = [from[0] + 0.01337, from[1] + 0.01711]; // never exactly through a corner
  const walls = compile(d).walls.filter((w) => w.kind !== 'tuer' && blocksMove(w)), seen = new Set<string>(), todo: Pt[] = [start];
  while (todo.length) { const p = todo.pop()!, k = p.map((v) => v.toFixed(3)).join(); if (seen.has(k)) continue; seen.add(k); for (const [x, y] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const q: Pt = [p[0] + x, p[1] + y]; if (q[0] < 0 || q[1] < 0 || q[0] > d.w || q[1] > d.h || walls.some((w) => hits(p, q, w.a, w.b))) continue; todo.push(q); } }
  return { has: (p: Pt) => { const X = Math.round(p[0] * 2 - 0.02) / 2, Y = Math.round(p[1] * 2 - 0.02) / 2; return [[0, 0], [0.5, 0], [0, 0.5], [-0.5, 0], [0, -0.5]].some(([a, b]) => [...near(start, [X + a, Y + b])].some((q) => seen.has(q))); } };
}
const near = (s: Pt, p: Pt) => { const f = (v: number, o: number) => (Math.round((v - o) * 2) / 2 + o).toFixed(3); return [[f(p[0], s[0]), f(p[1], s[1])].join()]; };
const types = Object.keys(PLANS), decks = (type: string, seed = 4, more = {}) => { const r = shipDecks({ type, seed, danger: true, ...more }); return { r, all: r.decks! }; };

describe('Schiffsdecks', () => {
  it('für jede Bauart gibt es einen Plan mit demselben Namen', () => { expect(types.sort()).toEqual(CRAFT.map((c) => c.id).sort()); for (const c of CRAFT) { expect(PLANS[c.id].title).toBe(c.name); expect(PLANS[c.id].realm).toBe(c.realm); } });
  it('alle Decks sind gleich groß, alle Zeichen gibt es', () => { for (const t of types) for (const { res } of decks(t).all) { expect([res.doc.w, res.doc.h]).toEqual([decks(t).r.doc.w, decks(t).r.doc.h]); for (const s of res.doc.stamps) expect(STAMP.has(s.t), s.t).toBe(true); } });
  it('jede Treppe hat ihr Gegenstück an derselben Stelle', () => {
    for (const t of types) { const { all } = decks(t); all.forEach(({ res }, i) => { for (const s of res.stairs!) { const m = res.doc.marks.find((k) => k.id === s.mark)!, back = all[s.to].res.stairs!.find((k) => k.to === i)!, n = all[s.to].res.doc.marks.find((k) => k.id === back.mark)!; expect([m.type, n.type]).toEqual(['treppe', 'treppe']); expect([m.x, m.y]).toEqual([n.x, n.y]); } if (all.length > 1) expect(res.stairs!.length).toBeGreaterThan(0); }); }
  });
  it('von der Treppe aus kommt man in jeden Raum, aber nicht ins Wasser', () => {
    for (const t of types) for (const seed of [1, 2, 3]) { const { all } = decks(t, seed); if (all.length < 2) continue; for (const { res } of all) { const d = res.doc, f = walk(d, res.stairs![0].at); for (const p of d.marks.filter((m) => m.type === 'pin' || m.type === 'treppe')) expect(f.has([p.x, p.y]), `${t} ${seed} ${p.name}`).toBe(true); for (const at of [[1, 1], [d.w - 0.5, d.h - 1]] as Pt[]) expect(f.has(at), `${t} ${seed} ${d.gen!.opts.deck} ${at} über Bord`).toBe(false); } }
  }, 30_000);
  it('jedes Geschütz, das man kaufen kann, bekommt einen Platz', () => { for (const c of CRAFT) for (const g of GUNS) { const guns = Array.from({ length: c.guns }, () => g.id); expect(gunsOn(decks(c.id, 2, { guns }).r), `${c.name}: ${g.name}`).toBe(c.guns); } });
  it('Umbauten, Fracht und Schäden sind zu sehen', () => {
    const has = (r: ReturnType<typeof decks>, t: string) => r.all.some((d) => d.res.doc.stamps.some((s) => s.t === t)), calm = decks('segler', 3, { hull: 1, sail: 1 }), sad = decks('segler', 3, { hull: 0.1, sail: 0.1, refits: REFITS.map((x) => x.id), cargo: [{ name: 'Salzhering', tons: 12 }] });
    expect(has(calm, 'maststumpf') || has(calm, 'leck')).toBe(false); expect(has(sad, 'maststumpf')).toBe(true); for (const t of ['rammsporn', 'galionsfigur', 'enterhaken']) { expect(has(calm, t), t).toBe(false); expect(has(sad, t), t).toBe(true); }
    const names = sad.all.flatMap((d) => d.res.doc.marks.map((m) => m.name)); expect(names).toContain('Fracht: Salzhering'); expect(names).toContain('Geheimer Laderaum');
  });
  it('Spielende erfahren weder von Räumen noch von den anderen Decks', () => { const { all } = decks('kriegsschiff'), m = { ...mapDataOf(all[1].res), levels: [{ id: 'd0', name: 'Oberdeck', mapId: 'x' }], back: { href: '#/m/schiffe/y', label: 'Geheimname' } }, text = JSON.stringify(mapForPlayers(m)); for (const w of ['Kapitänskajüte', 'Seekiste', 'Brandgefahr', 'Oberdeck', 'Geheimname']) expect(text).not.toContain(w); });
  it('beim Entern verbinden Planken beide Decks und alle haben Platz', () => {
    for (const a of types) for (const e of types) if (PLANS[a].realm === PLANS[e].realm) { const { res, ours, theirs } = boarding({ type: a, seed: 1 }, { type: e, seed: 2 }, 3); expect(ours.length, `${a} ${e}`).toBeGreaterThan(1); expect(theirs.length, `${a} ${e}`).toBeGreaterThan(1); if (PLANS[a].realm === 'land') continue; expect(res.doc.stamps.some((s) => s.t === 'planke')).toBe(true); expect(walk(res.doc, ours[0]).has(theirs[0]), `${a} an ${e}`).toBe(true); for (const p of [...ours, ...theirs]) { expect(p[0]).toBeGreaterThan(0); expect(p[0]).toBeLessThan(res.doc.w); } }
  }, 30_000);
  it('An Bord warten Leute oder Untote, keine Krabben. Nur ohne Auswahl nimmt der Karteneditor, was da ist', () => {
    const m = (name: string, type: string) => ({ id: name, name, data: { type, cr: 0.5, hp: 5, size: 'mittel' } }) as any, deck = shipDecks({ type: 'luftschiff', seed: 11, danger: true }).decks![0].res;
    const names = (list: any[]) => new Set(tokensFor(deck.spawns, list, [0, 2], 3, deck.folk).map((t) => t.name.replace(/ \d+$/, '')));
    expect(deck.spawns.length).toBeGreaterThan(0); expect([...names([m('Krabbe', 'Tier'), m('Bandit', 'Humanoid (beliebig)')])]).toEqual(['Bandit']); expect([...names([m('Krabbe', 'Tier')])]).toEqual(['Krabbe']);
  });
});
