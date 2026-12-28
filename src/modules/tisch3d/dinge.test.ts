import { describe, expect, it } from 'vitest';
import { STAMP } from '@/modules/karteneditor/render/stamps';
import { hasThing, modelOf, STAMPS, thingOf } from './dinge';
import { PEAK } from './gelaende';

/** painted on the ground, nothing that stands up */
const FLAT = ['teppich', 'rundteppich', 'runenkreis', 'netz', 'blut', 'gitter', 'schiene', 'seerosen', 'hoehle', 'anker', 'ungeheuer', 'kompass', 'leck', 'brandfleck', 'ballonschatten'];
describe('models', () => {
  it('every stamp of the map editor stands up, grows out of the ground or is flat on purpose', () => { for (const k of STAMP.keys()) expect(STAMPS.includes(k) || k in PEAK || FLAT.includes(k), k).toBe(true); for (const k of STAMPS) expect(STAMP.has(k), k).toBe(true); });
  it('stands on the ground, inside its field, without broken corners', () => {
    for (const key of STAMPS) { const m = modelOf(key)!, g = m.geometry, s = STAMP.get(key)!; g.computeBoundingBox(); const b = g.boundingBox!; expect([...g.attributes.position.array].every(Number.isFinite), key).toBe(true); expect(b.min.y, key).toBeGreaterThan(key.startsWith('fels') ? -0.45 : -0.2); if (key !== 'ketten') expect(b.min.y, key).toBeLessThan(0.1); expect(b.max.x - b.min.x, key).toBeLessThan(s.w * 1.5 + 0.35); expect(b.max.z - b.min.z, key).toBeLessThan(s.h * 1.6 + 0.45); }
  });
  it('objects of the table', () => { expect(hasThing('truhe')).toBe(true); expect(hasThing('falle')).toBe(false); expect(hasThing('gegenstand', 'genommen')).toBe(false); expect(thingOf('truhe', 'offen')).not.toBe(thingOf('truhe')); expect(thingOf('falle')).toBeNull(); });
});
