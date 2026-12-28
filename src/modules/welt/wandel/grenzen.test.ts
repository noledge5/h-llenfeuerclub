import { describe, expect, it } from 'vitest';
import { currentStand, fieldsOf, fill, grow, isPublic, labelSpot, landFrom, mixFields, neighbours, ownerAt, pack, paint, pathsOf, placeAt, rasterFor, an4, realmInfo, shares, takeOver, unpack, whatIf, type Macht, type Stand } from './grenzen';

const gw = 60, gh = 40, half = () => { const c = new Uint8Array(gw * gh); for (let i = 0; i < c.length; i++) c[i] = i % gw < 30 ? 1 : 2; return c; };
const count = (c: Uint8Array, k: number) => c.reduce((n, v) => n + Number(v === k), 0);
const stand = (id: string, at: number, x: Partial<Stand> = {}): Stand => ({ id, at, name: id, cells: '', ...x });

describe('Zeit', () => {
  const m: Macht = { gw, gh, realms: [], staende: [stand('b', 200), stand('plan', 250, { geplant: true }), stand('a', 100), stand('spaeter', 900)] };
  it('nimmt den letzten Stand, der wirklich eingetreten ist', () => { expect(currentStand(m, 300)?.id).toBe('b'); expect(currentStand(m, 150)?.id).toBe('a'); expect(currentStand(m, 50)).toBeUndefined(); expect(currentStand(undefined, 5)).toBeUndefined(); });
  it('zeigt Geplantes, Geheimes und Zukünftiges nie her', () => { expect(isPublic(m.staende[0], 300)).toBe(true); expect(isPublic(m.staende[1], 300)).toBe(false); expect(isPublic(stand('x', 1, { geheim: true }), 300)).toBe(false); expect(isPublic(m.staende[3], 300)).toBe(false); });
  it('kennt Gebiete so gut wie die Fraktion dahinter', () => { const r = { k: 1, name: 'x', color: '#fff', factionId: 'f' }, e = (id: string, visibility: string) => ({ id, name: `Echt ${id}`, visibility, data: {} }), look = (x: Partial<typeof r> & Record<string, any>, ...l: ReturnType<typeof e>[]) => realmInfo({ ...r, ...x }, (id) => l.find((q) => q.id === id));
    expect(look({}, e('f', 'dm'))).toMatchObject({ known: false, name: 'Echt f' }); expect(look({}, e('f', 'players')).known).toBe(true); expect(look({})).toMatchObject({ known: false, name: 'x' }); expect(look({ factionId: null } as any).known).toBe(true); expect(look({ geheim: true }, e('f', 'players')).known).toBe(false);
    expect(look({ placeId: 'p' }, e('f', 'dm'), e('p', 'players'))).toMatchObject({ known: true, name: 'Echt p', faction: { id: 'f' } }); });
  it('weiß, wann ein Ort stand und wie es ihm ging', () => {
    const d = { state: 'zerstoert', seit: 50, stateLog: [{ at: 300, state: 'zerstoert' }, { at: 100, state: 'bluehend' }] };
    expect(placeAt(d, 20, 400).da).toBe(false); expect(placeAt(d, 60, 400)).toEqual({ da: true, state: undefined }); expect(placeAt(d, 200, 400).state).toBe('bluehend'); expect(placeAt(d, 350, 400).state).toBe('zerstoert'); expect(placeAt({ state: 'friedlich' }, 400, 400)).toEqual({ da: true, state: 'friedlich' });
  });
});
describe('Malen', () => {
  it('packt und entpackt ohne Verlust', () => { const c = half(); c[77] = 24; expect(unpack(pack(c), { gw, gh })).toEqual(c); expect(rasterFor(64, 40)).toEqual({ gw: 240, gh: 150 }); });
  it('malt einen Strich und bleibt an Land', () => {
    const c = new Uint8Array(gw * gh), land = new Uint8Array(gw * gh).fill(1); for (let i = 0; i < land.length; i++) if (i % gw > 40) land[i] = 0;
    expect(paint(c, gw, gh, [5, 20], [55, 20], 3, 2, land)).toBe(true); expect(c[20 * gw + 20]).toBe(2); expect(c[20 * gw + 45]).toBe(0); expect(count(c, 2)).toBeGreaterThan(150);
    expect(paint(c, gw, gh, [5, 20], [55, 20], 3, 2, land)).toBe(false); paint(c, gw, gh, [20, 20], [20, 20], 2, 0, land); expect(c[20 * gw + 20]).toBe(0);
  });
  it('füllt nur, was zusammenhängt', () => { const c = half(); for (let y = 0; y < gh; y++) c[y * gw + 10] = 3; expect(fill(c, gw, gh, [2, 2], 5)).toBe(10 * gh); expect(c[5]).toBe(5); expect(c[15]).toBe(1); expect(fill(c, gw, gh, [2, 2], 5)).toBe(0); expect(fill(c, gw, gh, [-2, 2], 5)).toBe(0); });
  it('ordnet einen Hafen dem Land daneben zu', () => { const c = new Uint8Array(gw * gh); c[20 * gw + 22] = 4; expect(ownerAt(c, gw, gh, 20.5, 20.5)).toBe(4); expect(ownerAt(c, gw, gh, 10, 20)).toBe(0); const h = half(); expect(ownerAt(h, gw, gh, 29.5, 20)).toBe(1); });
});
describe('Entwürfe', () => {
  it('lässt Reiche wachsen, das starke weiter, keines ins Meer', () => {
    const land = new Uint8Array(gw * gh).fill(1); for (let i = 0; i < gw * 6; i++) land[i] = 0;
    const c = grow(gw, gh, [{ x: 15, y: 22, k: 1, macht: 90 }, { x: 45, y: 22, k: 2, macht: 10 }], land, 3, 0.6);
    expect(count(c, 1)).toBeGreaterThan(count(c, 2)); expect(count(c, 2)).toBeGreaterThan(80); expect(c.slice(0, gw * 6).every((v) => !v)).toBe(true); expect(grow(gw, gh, [{ x: 15, y: 22, k: 1 }], land, 3)).toEqual(grow(gw, gh, [{ x: 15, y: 22, k: 1 }], land, 3));
  });
  it('gibt mit einem Ort das Land darum weiter, die Nachbarn bleiben', () => {
    const c = half(), pins: [number, number][] = [[24, 20], [6, 8], [50, 20]], n = takeOver(c, gw, gh, pins, 0, 2);
    expect(ownerAt(n, gw, gh, 24, 20)).toBe(2); expect(ownerAt(n, gw, gh, 6, 8)).toBe(1); expect(count(n, 2)).toBeGreaterThan(count(c, 2) + 40); expect(count(c, 1)).toBe(30 * gh); expect(takeOver(c, gw, gh, pins, 0, 1)).toEqual(c);
    expect(count(takeOver(c, gw, gh, pins, 0, 0), 0)).toBeGreaterThan(40);
  });
  it('zählt Anteile und Grenzen', () => { expect(shares(half()).get(1)).toBeCloseTo(0.5); const n = neighbours(half(), gw, gh); expect(n.get(1)!.get(2)).toBe(n.get(2)!.get(1)); });
  it('schlägt Züge vor, die zu Grenze und Streit passen', () => {
    const c = half(), kraft = (feud: number) => [{ k: 1, name: 'Nord', macht: 80, zu: () => feud }, { k: 2, name: 'Süd', macht: 30, zu: () => feud }], pins = [{ x: 33, y: 20, name: 'Grenzdorf' }, { x: 58, y: 4, name: 'Hauptstadt', capital: true }];
    const z = whatIf(c, gw, gh, pins, kraft(-60), () => 0.5); expect(z[0]).toMatchObject({ von: 1, an: 2, place: 0, art: 'angriff' }); expect(z.some((x) => x.art === 'aufstand')).toBe(true);
    expect(whatIf(c, gw, gh, pins, kraft(60), () => 0.5).some((x) => x.art === 'angriff')).toBe(false); expect(whatIf(c, gw, gh, [], kraft(0), () => 0.5)).toEqual([]);
  });
});
describe('Küste', () => {
  const picture = (sea: number[], land: number[], isLand: (x: number, y: number) => boolean) => { const d = new Uint8ClampedArray(gw * 3 * gh * 3 * 4); for (let y = 0; y < gh * 3; y++) for (let x = 0; x < gw * 3; x++) { const c = isLand(x / 3, y / 3) ? land : sea, n = ((x * 31 + y * 17) % 9) - 4, i = (y * gw * 3 + x) * 4; for (let q = 0; q < 3; q++) d[i + q] = c[q] + n; d[i + 3] = 255; } return d; };
  const island = (x: number, y: number) => Math.hypot(x - 30, y - 20) < 14;
  it('findet das Meer am Bildrand', () => { const m = landFrom(picture([190, 180, 150], [230, 212, 170], island), gw, gh)!; expect(m[20 * gw + 30]).toBe(1); expect(m[0]).toBe(0); expect(Math.abs(count(m, 1) - Math.PI * 196)).toBeLessThan(60); });
  it('hört auf einen Fingerzeig und gibt ohne Meer auf', () => {
    const lake = picture([60, 90, 140], [90, 140, 70], (x, y) => !island(x, y)); expect(landFrom(lake, gw, gh, [30, 20])![20 * gw + 30]).toBe(0); expect(landFrom(lake, gw, gh, [30, 20])![0]).toBe(1);
    expect(landFrom(picture([120, 120, 90], [120, 120, 90], island), gw, gh)).toBeNull();
  });
});
describe('Linien', () => {
  it('zeichnet jedes Reich als geschlossene Fläche', () => { const p = pathsOf(fieldsOf(half(), gw, gh), gw, gh); expect([...p.keys()].sort()).toEqual([1, 2]); expect(p.get(1)).toMatch(/^M.*Z$/); const xs = [...p.get(1)!.matchAll(/([\d.]+) [\d.]+/g)].map((m) => +m[1]); expect(Math.max(...xs)).toBeCloseTo(30, 0); expect(Math.min(...xs)).toBe(0); });
  it('lässt eine Grenze zwischen zwei Ständen wandern', () => {
    const a = half(), b = a.slice(); for (let i = 0; i < b.length; i++) b[i] = i % gw < 40 ? 1 : 2; const A = fieldsOf(a, gw, gh), B = fieldsOf(b, gw, gh);
    const right = (t: number) => Math.max(...[...pathsOf(mixFields(A, B, t), gw, gh).get(1)!.matchAll(/([\d.]+) [\d.]+/g)].map((m) => +m[1])); expect(right(0.5)).toBeGreaterThan(33); expect(right(0.5)).toBeLessThan(37); expect(right(0)).toBeLessThan(right(0.3)); expect(right(1)).toBeCloseTo(40, 0);
  });
  it('lässt ein neues Reich aus dem Nichts wachsen', () => { const a = new Uint8Array(gw * gh), b = a.slice(); paint(b, gw, gh, [30, 20], [30, 20], 9, 3); const f = (t: number) => pathsOf(mixFields(fieldsOf(a, gw, gh), fieldsOf(b, gw, gh), t), gw, gh).get(3); expect(f(0)).toBeUndefined(); expect(f(1)).toBeTruthy(); });
  it('findet Platz für den Namen neben den Nadeln', () => { const F = fieldsOf(half(), gw, gh), s = labelSpot(F.get(1), gw, gh, 9)!; expect(s.x).toBeLessThan(28); expect(s.size).toBeGreaterThan(2); const t = labelSpot(F.get(1), gw, gh, 9, [[s.x, s.y + 2]])!; expect(Math.hypot(t.x - s.x, t.y - s.y)).toBeGreaterThan(3); expect(labelSpot(undefined, gw, gh, 5)).toBeNull(); });
});
it('Namen mit Artikel beugen sich im Satz', () => { expect(['Die Südfürsten', 'Der Kult', 'Das Haus Raben', 'Falkenmark', 'Dieburg'].map(an4)).toEqual(['die Südfürsten', 'den Kult', 'das Haus Raben', 'Falkenmark', 'Dieburg']); });
