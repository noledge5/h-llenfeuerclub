import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import { checkStory, edgesOf, layoutGraph } from './logic';
import { buildTemplate, fill, TEMPLATES } from './templates';

describe('templates', () => {
  it.each(TEMPLATES.map((t) => [t.name, t] as const))('%s is a sound story without gaps', (_, t) => {
    const { adventure, scenes } = buildTemplate(t, {});
    expect(JSON.stringify([adventure, scenes])).not.toMatch(/\{\w+(:\d)?\}/);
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
  it('bends articles and adjectives', () => {
    const w = { m: 'die alte Mühle', k: 'der steinerne König', s: 'ein abgebrochener Schlüssel', r: 'die Grauen Reiter', n: 'Schulzin Marta', t: 'der Rabenturm', b: 'ein altes Buch' };
    expect(fill('Weg zu {m:3}, Kampf gegen {k:4}, Angst vor {k:3}', w)).toBe('Weg zur alten Mühle, Kampf gegen den steinernen König, Angst vor dem steinernen König');
    expect(fill('hat {s:4}, vor {r:3}, mit {n:3}, Alarm in {t:3}, hat {b:4}', w)).toBe('hat einen abgebrochenen Schlüssel, vor den Grauen Reiter, mit Schulzin Marta, Alarm im Rabenturm, hat ein altes Buch');
  });
  it('fills in words, with a capital at the start of a sentence', () => {
    expect(fill('{x} ist fort. {x} fehlt, sucht {x}!', { x: 'die Glocke' })).toBe('Die Glocke ist fort. Die Glocke fehlt, sucht die Glocke!');
    expect(fill('{y} bleibt', {})).toBe('{y} bleibt');
  });
});
