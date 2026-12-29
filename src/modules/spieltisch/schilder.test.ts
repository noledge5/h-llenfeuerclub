import { describe, expect, it } from 'vitest';
import { kuerze, kurzname, legeSchilder, type Schild, type Wer } from './schilder';

const mass = (t: string, z: number) => t.length * z * 0.52;
const reihe = (names: string[], y: number, x0 = 100, r = 21): Wer[] => names.map((text, i) => ({ id: `${y}:${i}`, x: x0 + i * (r / 0.47), y, r, text }));
const clash = (l: Schild[]) => l.some((a, i) => l.some((b, k) => k > i && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2));

describe('Namensschilder', () => {
  it('steht frei, dann der ganze Name darunter', () => {
    const [s] = legeSchilder(reihe(['Oma Wurzelzahn'], 200), 14, mass);
    expect(s.text).toBe('Oma Wurzelzahn'); expect(s.y).toBeGreaterThan(200 + 21);
  });
  it('kürzt auf das tragende Wort und behält die Nummer', () => {
    expect(kurzname('Goblin-Krieger 2')).toBe('Goblin 2'); expect(kurzname('Oma Wurzelzahn')).toBe('Oma'); expect(kurzname('Der alte Müller')).toBe('Müller'); expect(kurzname('Bo')).toBe('Bo');
    const k = kuerze('Rankenhirte 12', 60, (t) => mass(t, 12)); expect(k).toMatch(/^R.*\. 12$/); expect(mass(k, 12)).toBeLessThanOrEqual(60);
  });
  it('im Gedränge liegt kein Schild auf einem anderen, und niemand bleibt ohne', () => {
    const l = [...reihe(['Funkel', 'Magierin 2', 'Ronja', 'Schurkin'], 200), ...reihe(['Goblin-Krieger 1', 'Rankenhirte 1', 'Snirk 1', 'Zweigling 1'], 245), ...reihe(['Goblin-Krieger 2', 'Rankenhirte 2', 'Snirk 2', 'Zweigling 2'], 290)], s = legeSchilder(l, 14, mass);
    expect(s).toHaveLength(l.length); expect(clash(s)).toBe(false);
  });
  it('der gewählte Name steht immer ganz da und zuoberst', () => {
    const l = reihe(['Goblin-Krieger 1', 'Goblin-Krieger 2', 'Goblin-Krieger 3'], 200); l[1].hot = true; l[1].text += '  10/10';
    const s = legeSchilder(l, 14, mass); expect(s.at(-1)?.text).toBe('Goblin-Krieger 2  10/10'); expect(clash(s)).toBe(false);
  });
  it('winzige Figuren im Gedränge zeigen lieber nichts als Krümel', () => { expect(legeSchilder([...reihe(['Kobold 1', 'Kobold 2', 'Kobold 3'], 100, 100, 9), ...reihe(['Kobold 4', 'Kobold 5', 'Kobold 6'], 119, 100, 9), ...reihe(['Kobold 7', 'Kobold 8', 'Kobold 9'], 138, 100, 9)], 14, mass).length).toBeLessThan(9); });
});
