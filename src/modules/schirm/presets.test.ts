import { describe, expect, it } from 'vitest';
import { overlaps } from './layout';
import { fillPreset, PRESETS } from './presets';

const OWN = ['regel-spickzettel', 'zufall', 'notizzettel', 'geheimnisse', 'stoppuhr', 'spielerbildschirm'].map((id) => ({ id, moduleId: 'schirm' }));
const ALL = [...OWN, { id: 'tracker', moduleId: 'tracker' }, { id: 'initiative', moduleId: 'kampf' }, { id: 'schnellwuerfel', moduleId: 'wuerfel' }, { id: 'quests', moduleId: 'quests' }, { id: 'szenennotizen', moduleId: 'abenteuer' }, { id: 'weiter', moduleId: 'abenteuer' }, { id: 'runde', moduleId: 'spieler' }];
const eps = (w: { x: number; y: number; w: number; h: number }) => ({ x: w.x + 1e-6, y: w.y + 1e-6, w: w.w - 2e-6, h: w.h - 2e-6 });

describe('presets of the DM screen', () => {
  for (const p of PRESETS) for (const [name, widgets] of [['only own widgets', OWN], ['all widgets', ALL]] as const) it(`${p.name}: ${name}, no overlaps, no widget twice`, () => {
    const list = fillPreset(p, widgets);
    expect(list.length).toBe(Math.min(p.slots.length, widgets.length));
    expect(new Set(list.map((w) => w.widget)).size).toBe(list.length);
    list.forEach((a, i) => { expect(a.x + a.w).toBeLessThanOrEqual(1.0001); expect(a.y + a.h).toBeLessThanOrEqual(1.0001); list.forEach((b, j) => { if (i < j) expect(overlaps(eps(a), eps(b))).toBe(false); }); });
  });
  it('uses the initiative list in the fight layout when the module is there', () => { expect(fillPreset(PRESETS[1], ALL)[0].widget).toBe('initiative'); });
});
