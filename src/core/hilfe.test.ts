import { describe, expect, it } from 'vitest';
import { erklaere, HILFE, WOERTER, wortFuer } from './hilfe';
import { MODULES } from './registry';

describe('Hilfe', () => {
  it('hat für jede Seite einen Zweck, erste Schritte und nur bekannte Wörter', () => {
    expect(MODULES.length).toBeGreaterThan(30);
    for (const m of MODULES) { const h = HILFE[m.id]; expect(h?.wozu, m.id).toBeTruthy(); expect(h.so.length, m.id).toBeGreaterThan(0); for (const w of h.woerter ?? []) expect(wortFuer(w), `${m.id}: ${w}`).toBeTruthy(); }
    expect(Object.keys(HILFE).filter((id) => !MODULES.some((m) => m.id === id))).toEqual([]);
  });
  it('zeigt in jedem Bereich zuerst höchstens fünf Werkzeuge', () => { for (const a of new Set(MODULES.map((m) => m.area))) { const n = MODULES.filter((m) => m.area === a && HILFE[m.id].kern).length; expect(n, a).toBeGreaterThan(1); expect(n, a).toBeLessThanOrEqual(5); } });
  it('erkennt Kürzel in einer Zeile und ganze Wörter, aber keine Wortteile', () => {
    const kurz = (t: string) => erklaere(t).map((w) => w.kurz ?? w.wort);
    expect(kurz('HG 1/4, RK 12, 16 TP')).toEqual(['HG', 'RK', 'TP']); expect(kurz('Initiative')).toEqual(['Initiative']); expect(kurz('von 9 TP')).toEqual(['TP']);
    for (const t of ['HTTPS', 'Die Taverne', 'EPOS', '', 'x'.repeat(200)]) expect(kurz(t)).toEqual([]);
    expect(new Set(WOERTER.map((w) => w.wort)).size).toBe(WOERTER.length);
  });
});
