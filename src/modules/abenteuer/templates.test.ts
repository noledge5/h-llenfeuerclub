import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import { checkStory, edgesOf, layoutGraph } from './logic';
import { buildTemplate, fill, TEMPLATES } from './templates';

describe('templates', () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))('%s is a sound story without gaps', (_, t) => {
    const { adventure, scenes } = buildTemplate(t, {});
    expect(JSON.stringify([adventure, scenes])).not.toMatch(/\{\w+\}/);
    const keys = new Set(scenes.map((s) => s.key));
    expect(keys.size).toBe(scenes.length);
    for (const s of scenes) for (const [to] of s.next ?? []) expect(keys.has(to)).toBe(true);
    const list = scenes.map((s) => draftEntity('scene', { id: s.key, name: s.name, data: { type: s.type, next: (s.next ?? []).map(([to], i) => ({ id: `${s.key}${i}`, to })), trigger: s.trigger } }));
    const pos = layoutGraph(list.map((s) => s.id), edgesOf(list));
    for (const s of list) Object.assign(s.data, pos.get(s.id));
    const c = checkStory(list, scenes[0].key);
    expect(c.unreachable.map((s) => s.name)).toEqual([]);
    expect(c.deadEnds.map((s) => s.name)).toEqual([]);
    expect(c.endings.length).toBeGreaterThan(1);
  });
  it('fills in words, with a capital at the start of a sentence', () => {
    expect(fill('{x} ist fort. {x} fehlt, sucht {x}!', { x: 'die Glocke' })).toBe('Die Glocke ist fort. Die Glocke fehlt, sucht die Glocke!');
    expect(fill('{y} bleibt', {})).toBe('{y} bleibt');
  });
});
