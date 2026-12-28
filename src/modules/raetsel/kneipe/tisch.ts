import { emit } from '@/core/bus';
import { db, getSetting, newId, setSetting, updateEntity } from '@/core/db';
import { randomInt } from '@/core/dice';
import { sound } from '@/core/sound';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { gameForPlayers, type PublicGame } from '@/core/visibility';
import { changeCoins, inCopper } from '@/modules/handel/markt';
import { type GameId, infoOf, list, type Rng, RULES, type Seat, type Sfx } from './regeln';

/** The running game of a campaign. There is one table, it lives in the settings and not among the entries: nobody searches for last week's dice. */
export interface Table {
  id: string; campaignId: Id | null; game: GameId; seats: Seat[];
  /** what everybody puts in, in gold, and whatever else is at stake */
  stake: { gold: number; text: string };
  s: any; /** counts the moves, so that two windows never play the same one twice */ n: number;
  say: string[]; /** the house and the pauses run by themselves */ auto: boolean;
  /** states before, for taking a move back */ past: { s: any; say: string[] }[];
  booked?: boolean;
}
export const tableKey = (campaignId: Id | null | undefined) => `kneipe:${campaignId ?? ''}`;
export const loadTable = (campaignId: Id | null | undefined) => getSetting<Table | null>(tableKey(campaignId), null);
const PAST = 24;

// ------------------------------------------------------------------ pure
export const endOf = (t: Table) => RULES[t.game].ends(t.s, t.seats);
export const turnOf = (t: Table) => RULES[t.game].turn(t.s, t.seats);
export function openTable(o: Pick<Table, 'campaignId' | 'game' | 'seats' | 'stake'>, rng: Rng = randomInt): Table {
  return { ...o, id: newId(), s: RULES[o.game].start(o.seats, rng), n: 0, say: [], auto: true, past: [] };
}
const put = (t: Table, x: { s: any; say?: string }): Table => ({ ...t, s: x.s, n: t.n + 1, say: x.say ? [...t.say, x.say].slice(-60) : t.say, past: [...t.past, { s: t.s, say: t.say }].slice(-PAST) });
export type Played = { t: Table; sfx?: Sfx } | null;
export function movedTable(t: Table, seat: string, m: unknown, rng: Rng = randomInt): Played {
  if (!m || typeof m !== 'object' || !turnOf(t).includes(seat)) return null;
  const x = RULES[t.game].move(t.s, t.seats, seat, m, rng);
  return x && { t: put(t, x), sfx: x.sfx };
}
/** What happens next without anybody touching the table: the house plays, a pause ends, the toads hop. */
export function due(t: Table): { ms: number; run: (rng?: Rng) => Played } | null {
  const r = RULES[t.game]; if (endOf(t)) return null;
  const turn = turnOf(t), bots = t.seats.filter((x) => x.auto && turn.includes(x.id)), waits = !!r.tick?.(t.s, t.seats, (min) => min);
  const tick = (rng: Rng = randomInt): Played => { const x = r.tick!(t.s, t.seats, rng); return x && { t: put(t, x), sfx: x.sfx }; };
  const bot = (rng: Rng = randomInt): Played => { const me = bots[rng(0, bots.length - 1)]; return movedTable(t, me.id, r.bot(r.view(t.s, t.seats, me.id), t.seats, me, rng), rng); };
  // during the race the house cheers somewhere in the middle
  if (waits) return { ms: r.wait?.(t.s) ?? 3000, run: (rng = randomInt) => (bots.length && t.s.step >= 3 && rng(1, 4) === 1 ? bot(rng) : tick(rng)) };
  return bots.length ? { ms: { auge: 1100, becher: 2200, narr: 700, arm: 600, suppe: 2000, messer: 1900, rennen: 600 }[t.game], run: bot } : null;
}
export const stakeText = (t: Pick<Table, 'stake'>) => [t.stake.gold ? `${t.stake.gold.toLocaleString('de-DE')} GM` : '', t.stake.text.trim()].filter(Boolean).join(' und ');
/** Won or lost gold per seat. The pot is split to the copper, whatever cannot be split stays with the host. */
export function balance(t: Table): { seat: Seat; gold: number }[] {
  const won = endOf(t), r = RULES[t.game], each = Math.round(t.stake.gold * 100);
  if (!won || !each) return [];
  const share = won.length ? Math.floor((each * t.seats.length) / won.length) : 0;
  return t.seats.map((seat) => ({ seat, gold: ((r.pays ? Math.round(each * r.pays(t.s, seat.id)) : won.includes(seat.id) ? share : 0) - each) / 100 }));
}
export function resultText(t: Table): string {
  const won = endOf(t) ?? [], names = (x: Seat[]) => list(x.map((s) => s.name)), w = t.seats.filter((s) => won.includes(s.id)), l = t.seats.filter((s) => !won.includes(s.id)), name = infoOf(t.game).name;
  return !w.length ? `${name}: Der Wirt behält alles.` : t.game !== 'rennen' && w.length > 1 && !l.length ? `${name}: Unentschieden zwischen ${names(w)}.` : `${name}: ${names(w)} ${w.length > 1 ? 'gewinnen' : 'gewinnt'}${l.length ? ` gegen ${names(l)}` : ''}.`;
}
/** The only way of a game to beamer and phones. `hero` is who holds the phone: covered things are only for that seat. */
export function publicGame(t: Table | null | undefined, hero: Id | null = null, as?: string | null): PublicGame | null {
  if (!t) return null;
  const me = as ?? (hero ? t.seats.find((x) => x.entityId === hero)?.id ?? null : null);
  return gameForPlayers(t, me, { turn: turnOf(t), stake: stakeText(t) || undefined, over: endOf(t), board: RULES[t.game].view(t.s, t.seats, me) });
}

// ------------------------------------------------------------------ writing
/** One change at a time, counted from what is stored now. */
async function change(campaignId: Id | null, id: string, f: (t: Table) => Played): Promise<Table | null> {
  let done: Played = null;
  await db.transaction('rw', db.kv, async () => { const t = await loadTable(campaignId); done = t?.id === id ? f(t) : null; if (done) await setSetting(tableKey(campaignId), done.t); });
  const x = done as Played; if (!x) return null;
  if (x.sfx) sound.sfx(x.sfx);
  return x.t;
}
const finish = (before: boolean, t: Table | null) => { if (!t || before || !endOf(t)) return; sound.sfx('fanfare'); const st = stakeText(t); emit('note.logged', { text: `${resultText(t)}${st ? ` Einsatz: ${st}.` : ''}` }, t.campaignId); };
export async function startTable(o: Pick<Table, 'campaignId' | 'game' | 'seats' | 'stake'>) { const t = openTable(o); await setSetting(tableKey(o.campaignId), t); return t; }
/** null = this move does not count. */
export async function playMove(campaignId: Id | null, id: string, seat: string, m: unknown): Promise<Table | null> { const t = await change(campaignId, id, (x) => movedTable(x, seat, m)); finish(false, t); return t; }
/** The next step without a player. With `n` only if nobody was faster. */
export async function goOn(campaignId: Id | null, id: string, n?: number) { const t = await change(campaignId, id, (x) => (n !== undefined && (x.n !== n || !x.auto) ? null : due(x)?.run() ?? null)); finish(false, t); return t; }
/** Takes a move back and stops the clock, otherwise the house would play on at once. */
export const takeBack = (campaignId: Id | null, id: string) => change(campaignId, id, (t) => { const p = t.past.at(-1); return p && !t.booked ? { t: { ...t, ...p, n: t.n + 1, past: t.past.slice(0, -1), auto: false } } : null; });
export const editTable = (campaignId: Id | null, id: string, f: (t: Table) => Partial<Table>) => change(campaignId, id, (t) => ({ t: { ...t, ...f(t), n: t.n + 1 } }));
export async function clearTable(campaignId: Id | null) { await hideGame(); await db.kv.delete(tableKey(campaignId)); }

const BEFORE = 'kneipe:davor';
export async function showGame() {
  const now = await getSetting<StageState>('stage', STAGE_DEFAULT);
  if (now.mode !== 'spiel') await setSetting(BEFORE, now);
  await setStage({ mode: 'spiel', entityId: null, assetId: null, title: undefined, text: undefined, camera: null });
}
export async function hideGame() {
  if ((await getSetting<StageState>('stage', STAGE_DEFAULT)).mode !== 'spiel') return;
  await setStage({ mode: 'titel', entityId: null, assetId: null, title: undefined, text: undefined, ...(await getSetting<StageState | null>(BEFORE, null)) });
}

// ------------------------------------------------------------------ gold
/** Heroes who cannot pay what they put in. */
export const broke = (seats: Seat[], gold: number, heroes: Entity<any>[]) => (gold > 0 ? heroes.filter((h) => seats.some((s) => s.entityId === h.id) && inCopper(h.data.coins) < Math.round(gold * 100)).map((h) => h.name) : []);
/** Writes wins and losses into the purses of the heroes, all or nothing. Everybody else has no purse to write into. Returns the reason when it does not work. */
export async function book(campaignId: Id | null, id: string): Promise<string | null> {
  const t = await loadTable(campaignId); if (!t || t.id !== id || t.booked) return 'Diese Runde ist schon verbucht.';
  const rows = balance(t).filter((r) => r.gold && r.seat.hero && r.seat.entityId), move = async (sign: 1 | -1) => {
    let no: string | null = null;
    await db.transaction('rw', db.entities, db.versions, db.kv, async () => {
      const all = (await db.entities.bulkGet(rows.map((r) => r.seat.entityId!))) as (Entity<any> | undefined)[], next = rows.map((r, i) => (all[i] ? changeCoins(all[i]!.data.coins ?? { gm: 0, sm: 0, km: 0 }, sign * r.gold) : null)), poor = rows.filter((_, i) => all[i] && !next[i]).map((r) => r.seat.name);
      if (poor.length) { no = `${list(poor)} ${poor.length > 1 ? 'haben' : 'hat'} nicht genug Gold dabei.`; return; }
      for (let i = 0; i < rows.length; i++) if (next[i]) await updateEntity(rows[i].seat.entityId!, (e: Entity<any>) => { e.data.coins = next[i]; });
      const now = await loadTable(campaignId); if (now?.id === id) await setSetting(tableKey(campaignId), { ...now, booked: sign > 0, n: now.n + 1 });
    });
    return no;
  };
  const no = await move(1); if (no) return no;
  sound.sfx('muenzen');
  toast(`Verbucht: ${rows.map((r) => `${r.seat.name} ${r.gold > 0 ? '+' : '−'}${Math.abs(r.gold).toLocaleString('de-DE')} GM`).join(', ')}`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void move(-1).then((x) => { if (x) toast(x, { tone: 'warnung' }); }) } });
  return null;
}
