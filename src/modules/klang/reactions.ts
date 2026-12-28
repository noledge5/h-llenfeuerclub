import { on } from '@/core/bus';
import { db, getSetting } from '@/core/db';
import { campaignId, toast } from '@/core/store';
import type { DamageType, Entity, Id, WeatherKind } from '@/core/types';
import { PLACE_PLATE, WEATHER_LAYERS, plateById } from './catalog';
import { playAtmosphere, playFx, playMusic, playedWithin, setLayers, useKlang } from './engine';
import { effectFor, normalizeMusic } from './names';

/** What the sound does by itself. Every line has its own switch in the module. */
export const REACTIONS = [
  { id: 'kampf', name: 'Kampfmusik', text: 'Beginnt ein Kampf, wechselt die Musik, danach kommt das alte Stück zurück.' },
  { id: 'krit', name: 'Kritische Würfe', text: 'Eine 20 klingt nach Magie, eine 1 nach Falle. Verdeckte Würfe bleiben stumm.' },
  { id: 'schaden', name: 'Treffer', text: 'Schaden klingt nach seiner Art: Feuer, Eis, Blitz oder Klinge.' },
  { id: 'tod', name: 'Besiegte', text: 'Gegner brüllen ein letztes Mal, bei Heldinnen und Helden schlägt das Herz.' },
  { id: 'zauber', name: 'Zauber und Effekte', text: 'Zauber und Effekte auf der Karte bekommen ihren Klang.' },
  { id: 'tueren', name: 'Türen', text: 'Türen auf der Karte knarren.' },
  { id: 'wetter', name: 'Wetter', text: 'Regen, Sturm und Gewitter mischen sich dazu, solange Klang läuft.' },
  { id: 'szene', name: 'Szenen', text: 'Eine gestartete Szene ruft ihre Musik oder deine Stimmung auf.' },
  { id: 'ort', name: 'Orte', text: 'Am neuen Ort spielt die zugewiesene Stimmung. Ohne Zuweisung kommt ein Vorschlag.' },
  { id: 'erfolg', name: 'Erfolge', text: 'Fanfare für erledigte Quests und neue Stufen.' },
] as const;
export type ReactionId = (typeof REACTIONS)[number]['id'];
export const REACTION_KEY = 'klang:reaktionen';
const active = async (id: ReactionId) => (await getSetting<Record<string, boolean>>(REACTION_KEY, {}))[id] !== false;

const DAMAGE: Partial<Record<DamageType, string>> = { feuer: 'feuerball', kaelte: 'eis', blitz: 'blitz', donner: 'donner', strahlend: 'heilung', energie: 'magie', psychisch: 'magie', nekrotisch: 'magie', gift: 'magie', saeure: 'magie', stich: 'treffer', hieb: 'treffer', wucht: 'treffer' };
/** The own sound of an effect or spell, else a guess from its name. */
async function soundOf(...ids: (string | undefined)[]): Promise<string> {
  for (const id of ids) if (id) { const e = (await db.entities.get(id)) as Entity<any> | undefined; if (e?.data?.sound) return e.data.sound; }
  for (const id of ids) { const hit = effectFor(id); if (hit) return hit; }
  return 'magie';
}
const play = (id: string, o: { volume?: number; pan?: number } = {}, gap = 300) => { if (!playedWithin(effectFor(id) ?? id, gap) && !playedWithin(id, gap)) playFx(id, o); };
const presets = async () => ((await db.entities.where('kind').equals('sound').toArray()) as Entity<'sound'>[]).filter((e) => !e.deletedAt && e.data.type === 'stimmung' && e.campaignId === campaignId());
const music = () => useKlang.getState().music?.id ?? null;

/** Remembers what played before the fight. Pure enough for a test. */
export class FightMusic {
  private before: string | null = null; private fight: string | null = null;
  start(now: string | null, fight: string) { if (this.fight === null) this.before = now; this.fight = fight; return fight; }
  /** undefined = leave the music alone, the game master chose something else meanwhile */
  end(now: string | null): string | null | undefined { const mine = this.fight !== null && now === this.fight, back = this.before; this.fight = null; this.before = null; return mine ? back : undefined; }
}
export const fightMusic = new FightMusic();
let sceneAt = 0;

/** The sounds of a fight without the fight: for the replay, which must not tell the bus that somebody was hit. Same switches. */
export async function klangZu(type: 'schaden' | 'tod' | 'effekt' | 'krit', p: { typ?: string; staerke?: number; krit?: boolean; held?: boolean; boss?: boolean; effect?: string; gut?: boolean }) {
  if (type === 'krit') { if (await active('krit')) play(p.gut ? 'magie' : 'falle', { volume: 0.7 }); }
  else if (type === 'schaden') { if (await active('schaden')) play(DAMAGE[p.typ as DamageType] ?? 'treffer', { volume: Math.min(1, 0.45 + (p.staerke ?? 0.2) * 0.8 + (p.krit ? 0.2 : 0)) }, 500); }
  else if (type === 'tod') { if (await active('tod')) play(p.held ? 'herzschlag' : 'bruellen', { volume: p.boss ? 1 : 0.5 }); }
  else if (await active('zauber')) play(await soundOf(p.effect), { volume: 0.8 }, 600);
}

export function listen() {
  on('combat.started', async (p) => {
    if (!(await active('kampf'))) return;
    const [enc, map] = await Promise.all([p.encounterId, p.mapId].map((id) => (id ? db.entities.get(id) : undefined))) as (Entity<any> | undefined)[];
    const wish = normalizeMusic(enc?.data.music) ?? (p.boss ? 'boss' : normalizeMusic(map?.data.music) ?? 'kampf');
    void playMusic(fightMusic.start(music(), wish));
  });
  on('combat.ended', async (p) => {
    const back = fightMusic.end(music()); if (back === undefined || !(await active('kampf'))) return;
    if (p.victory) play('fanfare', { volume: 0.7 }); void playMusic(back);
  });
  on('dice.rolled', async (p) => { if (p.crit && !p.secret && (await active('krit'))) setTimeout(() => play(p.crit === 'treffer' ? 'magie' : 'falle', { volume: 0.7 }), 350); });
  on('creature.damaged', async (p) => { if (p.amount > 0 && (await active('schaden'))) play(DAMAGE[p.type as DamageType] ?? 'treffer', { volume: Math.min(1, 0.45 + (p.amount / Math.max(1, p.maxHp)) * 0.8 + (p.crit ? 0.2 : 0)) }, 900); });
  on('creature.defeated', async (p) => { if (await active('tod')) play(p.side === 'held' ? 'herzschlag' : 'bruellen', { volume: p.boss || (p.cr ?? 0) >= 5 ? 1 : 0.5 }); });
  on('spell.cast', async (p) => { if (await active('zauber')) play(await soundOf(p.spellId, p.effect, p.name), { volume: 0.8 }, 1200); });
  on('fx.play', async (p) => {
    if (!(await active('zauber'))) return; let pan = 0; const at = p.to ?? p.from;
    if (at && p.mapId) { const m = (await db.entities.get(p.mapId)) as Entity<'map'> | undefined; if (m) pan = Math.max(-0.75, Math.min(0.75, (at[0] / m.data.w) * 1.5 - 0.75)); }
    play(await soundOf(p.effect), { volume: 0.8, pan }, 1200);
  });
  on('sfx.play', (p) => playFx(p.sound, { volume: p.volume }));
  on('map.door', async () => { if (await active('tueren')) play('tuer', { volume: 0.8 }); });
  on('weather.changed', async (p) => {
    const s = useKlang.getState(); if (s.paused || (!s.music && !s.layers.length) || !(await active('wetter'))) return;
    const fresh = WEATHER_LAYERS[p.kind as WeatherKind] ?? [], old = weather; weather = fresh.map((l) => l.id).filter((id) => !s.layers.some((l) => l.id === id) || old.includes(id));
    setLayers([...s.layers.filter((l) => !old.includes(l.id) || fresh.some((f) => f.id === l.id)), ...fresh.filter((f) => !s.layers.some((l) => l.id === f.id))]);
  });
  on('scene.started', async (p) => {
    sceneAt = Date.now(); if (!(await active('szene'))) return;
    const [scene, all] = await Promise.all([db.entities.get(p.sceneId) as Promise<Entity<'scene'> | undefined>, presets()]);
    const place = scene?.data.placeId, hit = all.find((e) => e.data.sceneIds?.includes(p.sceneId)) ?? (scene?.data.music ? undefined : all.find((e) => !!place && e.data.placeIds?.includes(place)));
    if (hit) void playMusic(hit.id); else if (scene?.data.music) void playMusic(scene.data.music);
  });
  on('party.moved', async (p) => {
    if (Date.now() - sceneAt < 2500 || !(await active('ort'))) return;
    const hit = (await presets()).find((e) => e.data.placeIds?.includes(p.placeId)); if (hit) { void playMusic(hit.id); return; }
    const type = ((await db.entities.get(p.placeId as Id)) as Entity<'place'> | undefined)?.data.type, plate = plateById(PLACE_PLATE[type ?? ''] ?? '');
    if (plate && useKlang.getState().used) toast(`Angekommen: ${p.name}. Passend wäre „${plate.name}“.`, { action: { label: 'Spielen', run: () => void playAtmosphere(plate) } });
  });
  on('quest.completed', async () => { if (await active('erfolg')) play('fanfare', { volume: 0.7 }, 3000); });
  on('character.levelup', async () => { if (await active('erfolg')) play('fanfare', { volume: 0.7 }, 3000); });
}
let weather: string[] = [];
