import { knownKey, wornKey } from './garderobe';
import { describe, expect, it } from 'vitest';
import { complete, designFromEquipment, findClass, findOption, KLASSEN, OPTIONS, preset, randomDesign, randomPart, SPEZIES, TIERE, TYPEN, wildform, withState } from './design';
import { ap, at, LAYERS, tf } from './geo';
import { buildFigure } from './koerper';

const paths = (d: Record<string, any>) => { const b = buildFigure(complete(d)); return LAYERS.flatMap((l) => b.stack[l].map((s) => s.d)); };

describe('Zeichnen', () => {
  it('jede Option ergibt gültige Pfade und ein eigenes Bild', () => {
    for (const [k, list] of Object.entries(OPTIONS)) {
      const seen = new Set<string>();
      for (const [v] of list!) {
        const p = paths({ ...complete({}), hoerner: k === 'hoerner' ? 'keine' : 'keine', links: 'schild', [k]: k === 'zubehoer' ? [v] : v });
        expect(p.length, `${k} ${v}`).toBeGreaterThan(30);
        for (const d of p) expect(d, `${k} ${v}`).toMatch(/^M(?!.*(NaN|undefined|Infinity))/);
        if (k !== 'tattoo' || v !== 'keins') seen.add(p.join(''));
      }
      expect(seen.size, `${k} hat gleiche Bilder`).toBeGreaterThanOrEqual(list!.length - (k === 'tattoo' ? 1 : 0));
    }
  });
  it('steht auf dem Boden, Zwerge sind kleiner als Goliaths', () => {
    const h = (spezies: string) => buildFigure(complete({ ...SPEZIES[spezies], spezies, pose: 'stand' })).height;
    expect(h('goliath')).toBeGreaterThan(h('mensch')); expect(h('mensch')).toBeGreaterThan(h('zwerg')); expect(h('zwerg')).toBeGreaterThan(h('gnom'));
  });
  it('verschiebt Pfade wie Punkte', () => { const m = at(10, 5, 90, 2); expect(ap(m, [1, 0]).map(Math.round)).toEqual([10, 7]); expect(tf('M1 0L0 1Z', m)).toBe('M 10 7L 8 5Z'); });
  it('alte oder leere Entwürfe zeichnen trotzdem', () => { expect(paths({}).length).toBeGreaterThan(30); expect(paths({ frisur: 'gibtsnicht', kleidung: 'neu', pose: 'sitzen' }).length).toBeGreaterThan(20); });
});
describe('Zufall', () => {
  it('hält Festgehaltenes und die gewünschte Spezies und Klasse', () => {
    for (let seed = 1; seed < 40; seed++) {
      const d = randomDesign({ seed, spezies: 'Zwerg', klasse: 'Kämpfer', keep: { haar: '#123456' } });
      expect(d.spezies).toBe('zwerg'); expect(d.haar).toBe('#123456'); expect(d.kleidung).toBe('platte');
      for (const [k, l] of Object.entries(OPTIONS)) if (k !== 'zubehoer') expect(l!.map(([v]) => v), k).toContain((d as any)[k]);
    }
  });
  it('würfelt nur eine Gruppe neu', () => { const d = preset({}), n = randomPart(d, ['frisur', 'haar'], 5); expect({ ...n, frisur: d.frisur, haar: d.haar }).toEqual(d); });
  it('kennt Namen aus dem Bogen', () => { expect(findClass('Wizard')?.id).toBe('magier'); expect(findClass('Waldläufer')?.id).toBe('waldlaeufer'); expect(findOption('spezies', 'Halb-Ork')).toBe('ork'); expect(findOption('spezies', 'Drachenblütige')).toBe('drachenbluetig'); expect(KLASSEN).toHaveLength(12); expect(TYPEN).toHaveLength(8); });
});
describe('Ausrüstung und Zustand', () => {
  const inv = (name: string, equipped = true, data: any = {}) => ({ id: name, qty: 1, name, equipped, item: { name, data } });
  it('zeigt nur Angelegtes', () => {
    const d = designFromEquipment(preset({}), [inv('Kettenhemd', true, { category: 'ruestung', armor: { base: 16, kind: 'schwer' } }), inv('Schild', true, { category: 'schild' }), inv('Streitaxt', true, { category: 'waffe' }), inv('Langbogen', false, { category: 'waffe' })]);
    expect([d.kleidung, d.links, d.rechts]).toEqual(['kette', 'schild', 'axt']);
  });
  it('Zweihänder brauchen beide Hände, ohne Angelegtes bleibt alles', () => { expect(designFromEquipment(preset({ links: 'buch' }), [inv('Großschwert')])).toMatchObject({ rechts: 'grossschwert', links: 'nichts' }); const d = preset({ rechts: 'hammer' }); expect(designFromEquipment(d, [])).toEqual(d); });
  it('Wildgestalt behält Person und Haarfarbe', () => { const d = preset({ haar: '#3a2519', rechts: 'stab' }), w = wildform(d, 'wolf'); expect(w).toMatchObject({ spezies: 'wolf', haut: '#3a2519', rechts: 'stab' }); expect(wildform(d, 'einhorn')).toEqual(d); expect(randomDesign({ spezies: 'Roter Drache' }).spezies).toBe('drache'); for (const t of TIERE) expect(paths(preset({ ...t.w, pose: 'gefallen' })).length).toBeGreaterThan(30); });
  it('Zustände ändern Pose und Aussehen', () => { expect(withState({}, { hp: 0, maxHp: 10 })).toMatchObject({ pose: 'gefallen', bewusstlos: true }); expect(withState({}, { hp: 4, maxHp: 10, conditions: ['unsichtbar'], size: 2 })).toMatchObject({ pose: 'stand', verwundet: true, unsichtbar: true, vergroessert: true }); });
});

describe('Garderobe', () => {
  const hero = (itemId?: string) => ({ inventory: [{ id: 'a', name: 'Streitaxt', qty: 1, equipped: true, slot: 'rechts', itemId }, { id: 'b', name: 'Seil', qty: 1, equipped: false }] }) as any;
  it('merkt nur echtes An- und Ablegen, nicht den nachgereichten Bibliothekseintrag', () => {
    expect(wornKey(hero())).toBe(wornKey(hero('srd-streitaxt')));
    expect(wornKey({ inventory: [] } as any)).not.toBe(wornKey(hero()));
  });
  it('versteht den alten Merker', () => { expect(knownKey('srd-streitaxt/Streitaxt/rechts')).toBe(wornKey(hero())); expect(knownKey('')).toBe(wornKey({} as any)); expect(knownKey(undefined)).toBeUndefined(); });
});
