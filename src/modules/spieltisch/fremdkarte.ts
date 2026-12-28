import { newId } from '@/core/db';
import type { Light, MapData, Pt, Wall } from '@/core/types';

/**
 * Universal VTT files (.dd2vtt, .uvtt, .df2vtt) as Dungeondraft, DungeonFog and Dungeon Alchemist write them:
 * JSON with the picture inside, sight lines, doors and lights, all measured in cells.
 */
export const FOREIGN = /\.(dd2vtt|uvtt|df2vtt)$/i;
export interface ForeignMap { image: Blob; data: Partial<MapData> & { w: number; h: number; cell: number } }
interface P { x: number; y: number }
const num = (n: unknown, d = 0) => (typeof n === 'number' && Number.isFinite(n) ? n : d);
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** 'aarrggbb' or 'rrggbb' */
const colour = (c: unknown, d: string) => { const s = String(c ?? '').replace('#', ''); return /^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(s) ? `#${s.slice(-6).toLowerCase()}` : d; };
const bright = (c: string) => (parseInt(c.slice(1, 3), 16) * 3 + parseInt(c.slice(3, 5), 16) * 6 + parseInt(c.slice(5, 7), 16)) / 2550;

export function readForeign(text: string): ForeignMap {
  let j: any;
  try { j = JSON.parse(text); } catch { throw new Error('Die Datei ist beschädigt.'); }
  const size = j?.resolution?.map_size, w = Math.round(num(size?.x)), h = Math.round(num(size?.y));
  if (!w || !h || w > 400 || h > 400 || typeof j.image !== 'string' || !j.image) throw new Error('In der Datei steckt keine Karte.');
  const ox = num(j.resolution.map_origin?.x), oy = num(j.resolution.map_origin?.y), at = (p: P): Pt => [r3(num(p?.x) - ox), r3(num(p?.y) - oy)];
  const raw = atob(j.image.replace(/^data:[^,]*,/, '').replace(/\s/g, '')), bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  const type = raw.startsWith('RIFF') ? 'image/webp' : raw.startsWith('\xff\xd8') ? 'image/jpeg' : 'image/png';
  const walls: Wall[] = [], seen = new Set<string>();
  const add = (a: Pt, b: Pt, more: Pick<Wall, 'kind'> & Partial<Wall>) => { const key = [a, b].map(String).sort().join('|'); if (String(a) === String(b) || seen.has(key)) return; seen.add(key); walls.push({ id: newId(), a, b, ...more }); };
  // doors first: where a wall runs through a door, the door counts
  for (const p of Array.isArray(j.portals) ? j.portals : []) if (Array.isArray(p?.bounds) && p.bounds.length === 2) add(at(p.bounds[0]), at(p.bounds[1]), { kind: 'tuer', open: p.closed === false });
  const lines = (list: unknown, kind: Wall['kind']) => { for (const l of Array.isArray(list) ? list : []) if (Array.isArray(l)) for (let i = 1; i < l.length; i++) add(at(l[i - 1]), at(l[i]), { kind }); };
  lines(j.line_of_sight, 'wand'); lines(j.objects_line_of_sight, 'wand');
  const lights: Light[] = (Array.isArray(j.lights) ? j.lights : []).map((l: any) => { const [x, y] = at(l?.position), dim = Math.max(1, Math.min(60, num(l?.range, 6))); return { id: newId(), x, y, bright: r3(dim / 2), dim: r3(dim), color: colour(l?.color, '#ffb066'), flicker: 'fackel', on: true } satisfies Light; });
  const env = j.environment ?? {}, day = bright(colour(env.ambient_light, '#ffffff'));
  // light that is painted into the picture must not be darkened a second time
  const ambient = env.baked_lighting ? 1 : lights.length ? Math.min(0.35, day) : 1;
  return { image: new Blob([bytes], { type }), data: { type: 'battlemap', w, h, cell: num(j.resolution.pixels_per_grid, 70), walls, lights, ambient: r3(ambient), vision: walls.length > 0 } };
}
