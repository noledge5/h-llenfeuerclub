import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import type { SceneData } from '@/core/types';
import { applyPatch, backEdges, buildTree, canDrop, checkStory, diffEntity, dueScenes, History, hitChance, layoutGraph, moveInTree, NODE_H, passages, placeLabels, startScene, storyOrder, teaser, toMarkdown, type Scene } from './logic';

const to = (...ids: string[]) => ids.map((id, i) => ({ id: `e${i}${id}`, to: id }));
const scene = (id: string, next: string[] = [], data: Partial<SceneData> = {}): Scene => draftEntity('scene', { id, name: `Szene ${id}`, data: { adventureId: 'a', next: to(...next), ...data } });

describe('layout', () => {
  it('puts every scene right of the scene it follows', () => {
    const edges = [['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd'], ['a', 'd'], ['d', 'e']].map(([from, t]) => ({ from, to: t }));
    const p = layoutGraph(['a', 'b', 'c', 'd', 'e'], edges);
    for (const e of edges) expect(p.get(e.to)!.x).toBeGreaterThan(p.get(e.from)!.x);
  });
  it('never lets two scenes overlap', () => {
    const ids = Array.from({ length: 40 }, (_, i) => `n${i}`);
    const edges = ids.flatMap((id, i) => [i * 2 + 1, i * 2 + 2, (i * 7) % 40].filter((t) => t < 40 && t !== i).map((t) => ({ from: id, to: `n${t}` })));
    const all = [...layoutGraph(ids, edges).values()];
    expect(all).toHaveLength(40);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(a.x !== b.x || Math.abs(a.y - b.y) >= NODE_H).toBe(true)));
  });
  it('survives circles, self links and unknown targets', () => {
    const edges = [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }, { from: 'b', to: 'b' }, { from: 'c', to: 'weg' }];
    expect(layoutGraph(['a', 'b', 'c'], edges).size).toBe(3);
    expect(backEdges(['a', 'b', 'c'], edges.slice(0, 3)).size).toBe(1);
  });
  it('keeps the start in the first column and sets side entrances before their target', () => {
    const p = layoutGraph(['side', 'a', 'b', 'c'], [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'side', to: 'c' }], { start: 'a' });
    expect(p.get('a')!.x).toBe(0);
    expect(p.get('side')!.x).toBe(p.get('b')!.x);
  });
  it('sets lonely scenes below the story', () => {
    const p = layoutGraph(['a', 'b', 'x', 'y'], [{ from: 'a', to: 'b' }]);
    expect(p.get('x')!.y).toBeGreaterThan(p.get('a')!.y);
    expect(p.get('x')).not.toEqual(p.get('y'));
  });
  it('moves a label away from a scene that stands on the line', () => {
    const named = (id: string, x: number, y: number, next: string[] = []) => { const s = scene(id, next, { x, y }); s.data.next.forEach((n) => { n.label = 'Weiter so'; }); return s; };
    expect(placeLabels([named('a', 0, 0, ['b']), named('b', 900, 0)]).get('e0b')).toBe(0.5);
    expect(placeLabels([named('a', 0, 0, ['b']), named('b', 900, 0), named('c', 450, 100)]).get('e0b')).not.toBe(0.5);
  });
  it('is empty for an empty adventure', () => expect(layoutGraph([], []).size).toBe(0));
});

describe('check', () => {
  it('finds unreachable scenes and dead ends', () => {
    const c = checkStory([scene('a', ['b', 'c']), scene('b', ['z'], { x: 10 }), scene('c', [], { x: 10 }), scene('z', [], { x: 20, type: 'ende' }), scene('u', ['z'], { x: 90 })]);
    expect(c.start?.id).toBe('a');
    expect(c.unreachable.map((s) => s.id)).toEqual(['u']);
    expect(c.deadEnds.map((s) => s.id)).toEqual(['c']);
    expect(c.noEnding).toBe(false);
  });
  it('treats scenes with a trigger as entrances', () => {
    const c = checkStory([scene('a', ['z']), scene('z', [], { type: 'ende', x: 5 }), scene('t', [], { x: 9, trigger: { kind: 'zeit', at: 10 } })]);
    expect(c.unreachable).toEqual([]);
    expect(c.deadEnds).toEqual([]);
  });
  it('takes the start chosen by hand', () => expect(startScene([scene('a', ['b']), scene('b')], 'b')?.id).toBe('b'));
  it('reads the story in order, circles included', () => expect(storyOrder([scene('c', ['a'], { x: 3 }), scene('b', ['c'], { x: 2 }), scene('a', ['b'], { x: 1 })], 'a').map((s) => s.id)).toEqual(['a', 'b', 'c']));
  it('numbers both ways of a fork before what follows', () => expect(storyOrder([scene('a', ['b', 'c']), scene('b', ['d'], { x: 1 }), scene('c', ['d'], { x: 1 }), scene('d', [], { x: 2 })]).map((s) => s.id)).toEqual(['a', 'b', 'c', 'd']));
});

describe('history', () => {
  it('takes back only the touched fields', () => {
    const a = scene('a', [], { x: 1, y: 1 }), moved = { ...a, data: { ...a.data, x: 50 } };
    const c = diffEntity(a, moved)!;
    expect(c.before).toEqual({ top: {}, data: { x: 1 } });
    const written = { ...moved, name: 'Neuer Titel', data: { ...moved.data, readAloud: 'Text' } };
    const back = applyPatch(written, c.before!);
    expect([back.data.x, back.name, back.data.readAloud]).toEqual([1, 'Neuer Titel', 'Text']);
  });
  it('removes a field that was not there before', () => {
    const a = scene('a'), b = { ...a, data: { ...a.data, chosen: 'e1' } };
    expect('chosen' in applyPatch(b, diffEntity(a, b)!.before!).data).toBe(false);
  });
  it('ignores the time stamp and marks new entities', () => {
    const a = scene('a');
    expect(diffEntity(a, { ...a, updatedAt: 1 })).toBeNull();
    expect(diffEntity(undefined, a)?.before).toBeNull();
  });
  it('goes back and forth, a new step clears the way forward', () => {
    const h = new History(2), step = (label: string) => ({ label, changes: [{ id: 'a', before: null, after: null }] });
    h.push(step('1')); h.push(step('2')); h.push(step('3'));
    expect(h.past.map((s) => s.label)).toEqual(['2', '3']);
    expect(h.undo()?.label).toBe('3');
    expect(h.redo()?.label).toBe('3');
    h.undo(); h.push(step('4'));
    expect(h.redo()).toBeUndefined();
    h.push({ label: 'leer', changes: [] });
    expect(h.past.at(-1)?.label).toBe('4');
  });
});

describe('tree', () => {
  const adv = (id: string, level: 'akt' | 'kapitel' | 'abenteuer', parentId: string | null, order: number) => draftEntity('adventure', { id, name: id, data: { level, parentId, order } });
  const all = [adv('A1', 'akt', null, 1), adv('A2', 'akt', null, 2), adv('K', 'kapitel', 'A1', 1), adv('T', 'abenteuer', 'K', 1), scene('s1', [], { adventureId: 'T', order: 1, done: true }), scene('s2', [], { adventureId: 'T', order: 2 })];
  it('nests and counts progress per branch', () => {
    const t = buildTree(all);
    expect(t.map((b) => b.e.id)).toEqual(['A1', 'A2']);
    expect([t[0].done, t[0].total]).toEqual([1, 2]);
    expect(t[0].kids[0].kids[0].kids.map((b) => b.e.id)).toEqual(['s1', 's2']);
  });
  it('knows what may lie in what', () => {
    expect(canDrop(all, 'K', 'A2', 'in')).toBe(true);
    expect(canDrop(all, 'A1', 'K', 'in')).toBe(false);
    expect(canDrop(all, 's1', 'A2', 'in')).toBe(false);
    expect(canDrop(all, 's1', 'A2', 'vor')).toBe(false);
    expect(canDrop(all, 'A2', 'A1', 'in')).toBe(false);
  });
  it('sorts new', () => expect(moveInTree(all, 's2', 's1', 'vor')).toEqual([{ id: 's2', parentId: 'T', order: 1 }, { id: 's1', parentId: 'T', order: 2 }]));
});

describe('triggers', () => {
  const s = [scene('t', [], { trigger: { kind: 'zeit', at: 100 } }), scene('r', [], { trigger: { kind: 'zufall', chance: 50 } }), scene('d', [], { done: true, trigger: { kind: 'zeit', at: 100 } })];
  it('fires once when time passes', () => {
    expect(dueScenes(s, 99, 100, () => 1).map((x) => x.id)).toEqual(['t']);
    expect(dueScenes(s, 100, 200, () => 1)).toEqual([]);
    expect(dueScenes(s, 0, 60, () => 0.49).map((x) => x.id)).toEqual(['r']);
    expect(dueScenes(s, 200, 90, () => 0)).toEqual([]);
  });
  it('turns the chance per hour into any time', () => { expect(hitChance(50, 60)).toBeCloseTo(0.5); expect(hitChance(50, 120)).toBeCloseTo(0.75); expect(hitChance(0, 999)).toBe(0); });
});

describe('texts', () => {
  it('cuts at a sentence', () => expect(teaser('Es regnet stark. Die Tür der [[Schenke]] steht offen und niemand ist da.', 30)).toBe('Es regnet stark.'));
  it('writes Markdown, secrets only on request', () => {
    const a = draftEntity('adventure', { id: 'a', name: 'Test' }), list = [{ ...scene('a', ['b'], { readAloud: 'Zeile 1\nZeile 2' }), secret: 'Der Wirt lügt.' }, scene('b', [], { type: 'ende', x: 9 })];
    const name = (id: string) => list.find((s) => s.id === id)?.name;
    expect(toMarkdown(a, list, name)).toContain('> Zeile 1\n> Zeile 2');
    expect(toMarkdown(a, list, name)).toContain('Der Wirt lügt.');
    expect(toMarkdown(a, list, name)).toContain('→ 2. Szene b');
    expect(toMarkdown(a, list, name, { secrets: false })).not.toContain('Der Wirt lügt.');
  });
});

describe('passages', () => {
  it('cuts the notes at every text to read aloud', () => {
    expect(passages('Vorher\n\n> [!quote] Vorlesen\n> Zeile eins\n> Zeile zwei\n\n> [!danger] Kampf\n> 3 Zweiglinge')).toEqual([{ aloud: false, text: 'Vorher' }, { aloud: true, text: 'Zeile eins\nZeile zwei' }, { aloud: false, text: '> [!danger] Kampf\n> 3 Zweiglinge' }]);
    expect(passages('')).toEqual([]); expect(passages('> nur ein Zitat')).toHaveLength(1);
  });
});
