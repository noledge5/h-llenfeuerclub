import { newId } from '@/core/db';
import { blockAus, inGestalt, type NeueGestalt, tempo } from '@/core/gestalt';
import { crLabel } from '@/core/rules';
import type { Begleiter, CharacterData, Entity, Gestalt, Id, MonsterData } from '@/core/types';
import { classLevel, type Derived, edition, totalLevel } from './regeln';
import type { Edition } from './daten/typen';

/** Which shapes and companions the rules offer (SRD 5.1 / 5.2). Pure. The game master may always go beyond. */
export const WILD = 'wilde-gestalt';
export interface Grenzen { cr: number; fliegen: boolean; schwimmen: boolean; stunden: number; /** number of known forms, only 5.2 */ bekannt?: number; temp: number }
/** null: this hero has no wild shape. */
export function wildGrenzen(d: CharacterData): Grenzen | null {
  const l = classLevel(d, 'druide');
  if (l < 2) return null;
  const neu = edition(d) === '2024';
  return { cr: l >= 8 ? 1 : l >= 4 ? 0.5 : 0.25, fliegen: l >= 8, schwimmen: neu || l >= 4, stunden: Math.floor(l / 2), bekannt: neu ? (l >= 8 ? 8 : l >= 4 ? 6 : 4) : undefined, temp: neu ? l : 0 };
}
type Tier = Pick<Entity<'monster'>, 'id' | 'name'> & { data: Pick<MonsterData, 'type' | 'cr' | 'speed'> & Record<string, any> };
/** One single animal: a swarm is many of them and no shape for anybody. */
export const istTier = (m: { name?: string; data: Record<string, any> }) => m.data.type === 'Tier' && !/schwarm\b/i.test(m.name ?? '');
/** Why the rules say no, or null. */
export function wildNein(m: Tier, g: Grenzen): string | null {
  if (!istTier(m)) return 'kein Tier';
  if (m.data.cr > g.cr) return `HG ${crLabel(m.data.cr)}, erlaubt bis ${crLabel(g.cr)}`;
  if (m.data.speed?.fliegen && !g.fliegen) return 'fliegt, erlaubt ab Druidenstufe 8';
  if (m.data.speed?.schwimmen && !g.schwimmen) return 'schwimmt, erlaubt ab Druidenstufe 4';
  return null;
}
/** Polymorph: a beast, at most as dangerous as the target. */
export const zauberNein = (m: Tier, stufe: number): string | null => (!istTier(m) ? 'kein Tier' : m.data.cr > stufe ? `HG ${crLabel(m.data.cr)}, erlaubt bis ${crLabel(stufe)}` : null);

export interface GestaltWunsch { art: Gestalt['art']; edition: Edition; auto?: boolean; bild?: Id | null; bis?: number | null; vonId?: Id | null; temp?: number; kostet?: boolean }
export const gestaltAus = (m: Pick<Entity<'monster'>, 'id' | 'name' | 'data'>, w: GestaltWunsch): NeueGestalt => ({
  id: newId(), name: m.name, art: w.art, tp: w.edition === '2014' ? 'tausch' : w.art === 'wild' ? 'zugabe' : 'puffer', block: blockAus(m.data), monsterId: m.id, image: w.bild ?? null,
  auto: w.auto !== false, bis: w.bis ?? null, vonId: w.vonId ?? null, ...(w.temp ? { temp: w.temp } : {}), ...(w.kostet ? { kostet: true } : {}),
});
/** The sheet afterwards. A wild shape costs one use, if there is one left. */
export function verwandle(d: CharacterData, g: NeueGestalt, kostet = g.art === 'wild'): CharacterData {
  return { ...d, ...inGestalt({ hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp ?? 0, gestalt: d.gestalt }, g), resources: kostet ? d.resources.map((r) => (r.id === WILD ? { ...r, used: Math.min(r.max, r.used + 1) } : r)) : d.resources };
}
export const wildFrei = (d: CharacterData) => { const r = d.resources?.find((x) => x.id === WILD); return r ? r.max - r.used : 0; };
export const zauberStufe = (d: CharacterData) => totalLevel(d);

const WEGE: Record<string, string> = { fliegen: 'fliegt', schwimmen: 'schwimmt', klettern: 'klettert', graben: 'gräbt' };
const m1 = (n: number) => String(n).replace('.', ',');
/** "12 m, fliegt 18 m" */
export const wegText = (speed: Record<string, number | undefined> = {}) => [`${m1(speed.gehen ?? 0)} m`, ...Object.entries(speed).filter(([k, v]) => k !== 'gehen' && v).map(([k, v]) => `${WEGE[k] ?? k} ${m1(v!)} m`)].join(', ');
export const speedText = (x: Pick<Derived, 'speeds'>) => Object.entries(x.speeds ?? {}).map(([k, v]) => `${WEGE[k] ?? k} ${m1(v)} m`).join(', ');

// ------------------------------------------------------------------ companions
export const BEGLEITER: Record<Begleiter['art'], { name: string; text: string; passt: (m: { data: Record<string, any> }) => boolean }> = {
  vertrauter: { name: 'Vertrauter', text: 'Ein kleiner Geist in Tiergestalt. Er hilft, spioniert und überbringt Berührungszauber, greift aber nicht an.', passt: (m) => istTier(m) && m.data.cr === 0 },
  gefaehrte: { name: 'Tiergefährte', text: 'Ein treues Tier, das mitkämpft.', passt: (m) => istTier(m) && m.data.cr <= 0.25 && !['riesig', 'gigantisch'].includes(m.data.size) },
  reittier: { name: 'Reittier', text: 'Trägt dich und bestimmt, wie weit ihr kommt.', passt: (m) => ['gross', 'riesig'].includes(m.data.size) && (m.data.speed?.gehen ?? 0) >= 12 && (istTier(m) || /ross|pferd|pegasus|greif|hippogreif|einhorn|nachtmahr/i.test((m as any).name ?? '')) && m.data.cr <= 3 },
  haustier: { name: 'Haustier', text: 'Gehört einfach dazu.', passt: (m) => istTier(m) && m.data.cr === 0 },
  soeldner: { name: 'Söldner', text: 'Eine Person, die mitzieht und mitkämpft.', passt: (m) => /Humanoid/.test(m.data.type ?? '') && m.data.cr <= 3 },
};
export const begleiterAus = (von: Id, art: Begleiter['art'], d: Record<string, any>): Begleiter => ({ von, art, hp: d.hp ?? 1, maxHp: d.hp ?? 1, ac: d.ac ?? 10, size: d.size ?? 'mittel', dabei: art !== 'haustier', nach: art !== 'soeldner' });
export { tempo };
