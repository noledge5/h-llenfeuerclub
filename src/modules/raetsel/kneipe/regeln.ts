/**
 * Rules of the tavern games, no DOM. Dice arrive as `rng`, so every game can be tested and replayed.
 * A game never trusts a move: `move` returns null when it is not allowed right now.
 * `view` is all a seat may know. The house plays from the same view, so it cannot peek under a cup.
 */
export type GameId = 'auge' | 'becher' | 'narr' | 'arm' | 'suppe' | 'messer' | 'rennen';
export type Mut = '0' | '1' | '2';
export interface Seat { id: string; name: string; entityId?: string | null; image?: string | null; hero?: boolean; /** plays by itself */ auto: boolean; /** temper: 0 careful, 2 bold */ mut: Mut; /** the check this game asks for */ bonus: number; /** passive value against being read, only for the cups */ guard: number }
export type Rng = (min: number, max: number) => number;
export type Sfx = 'wuerfel' | 'treffer' | 'pfeil' | 'glocke' | 'feuerball' | 'bruellen' | 'muenzen';
export interface Step<S> { s: S; say?: string; sfx?: Sfx }
export interface Rules<S = any, M = any, V = any> {
  seats: [number, number];
  /** what the bonus of a seat means */
  bonus?: string;
  start: (seats: Seat[], rng: Rng) => S;
  /** who may act now */
  turn: (s: S, seats: Seat[]) => string[];
  move: (s: S, seats: Seat[], by: string, m: M, rng: Rng) => Step<S> | null;
  /** goes on without a player: next round, next step of the race */
  tick?: (s: S, seats: Seat[], rng: Rng) => Step<S> | null;
  /** milliseconds until the tick, long enough to look */
  wait?: (s: S) => number;
  view: (s: S, seats: Seat[], me: string | null) => V;
  bot: (v: V, seats: Seat[], me: Seat, rng: Rng) => M;
  /** winners once it is over; empty = nobody */
  ends: (s: S, seats: Seat[]) => string[] | null;
  /** what a seat gets back for a stake of 1, only where it is not simply the pot */
  pays?: (s: S, seat: string) => number;
}
type Per<T> = Record<string, T>;
const per = <T,>(seats: Seat[], f: (s: Seat, i: number) => T): Per<T> => Object.fromEntries(seats.map((s, i) => [s.id, f(s, i)]));
const nameOf = (seats: Seat[], id: string) => seats.find((x) => x.id === id)?.name ?? '';
const after = (seats: Seat[], id: string, ok: (id: string) => boolean = () => true) => { const at = seats.findIndex((x) => x.id === id); for (let i = 1; i <= seats.length; i++) { const n = seats[(at + i) % seats.length].id; if (ok(n)) return n; } return id; };
const best = (ids: string[], v: (id: string) => number) => { const top = Math.max(...ids.map(v)); return ids.filter((x) => v(x) === top); };
export const list = (names: string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`);
const chance = (rng: Rng, p: number) => rng(1, 1000) <= p * 1000;

// ------------------------------------------------------------------ Drachenauge: push your luck with two dice
export const EYE_GOAL = 50;
export interface Eye { score: Per<number>; pot: number; at: string; dice: [number, number]; n: number; over: boolean }
export type EyeMove = { t: 'wurf' | 'sichern' };
const auge: Rules<Eye, EyeMove, Eye> = {
  seats: [2, 6],
  start: (seats) => ({ score: per(seats, () => 0), pot: 0, at: seats[0].id, dice: [6, 6], n: 0, over: false }),
  turn: (s) => (s.over ? [] : [s.at]),
  move(s, seats, by, m, rng) {
    if (s.over || by !== s.at) return null;
    const who = nameOf(seats, by), next = after(seats, by);
    if (m.t === 'sichern') {
      if (!s.pot) return null;
      const sum = s.score[by] + s.pot, over = sum >= EYE_GOAL;
      return { s: { ...s, score: { ...s.score, [by]: sum }, pot: 0, over, at: over ? by : next }, say: `${who} sichert ${s.pot} und hat ${sum}.`, sfx: 'muenzen' };
    }
    if (m.t !== 'wurf') return null;
    const a = rng(1, 6), b = rng(1, 6), x = { ...s, dice: [a, b] as [number, number], n: s.n + 1 };
    if (a === 1 && b === 1) return { s: { ...x, score: { ...s.score, [by]: 0 }, pot: 0, at: next }, say: `Drachenaugen! ${who} verliert alles.`, sfx: 'bruellen' };
    if (a === 1 || b === 1) return { s: { ...x, pot: 0, at: next }, say: `Der Drache blinzelt. ${who} verliert den Topf${s.pot ? ` mit ${s.pot}` : ''}.`, sfx: 'wuerfel' };
    return { s: { ...x, pot: s.pot + a + b }, say: `${who} wirft ${a} und ${b}. Im Topf liegen ${s.pot + a + b}.`, sfx: 'wuerfel' };
  },
  view: (s) => s,
  bot: (v, seats, me) => { const danger = seats.some((x) => x.id !== me.id && v.score[x.id] > 38), limit = [12, 17, 24][+me.mut] + (danger ? 8 : 0); return { t: v.pot && (v.score[me.id] + v.pot >= EYE_GOAL || v.pot >= limit) ? 'sichern' : 'wurf' }; },
  ends: (s) => (s.over ? [s.at] : null),
};

// ------------------------------------------------------------------ Lügenbecher: dice under cups, bid or doubt
export interface Bid { by: string; n: number; face: number }
export interface Cups {
  dice: Per<number[]>; at: string; bid: Bid | null; open: { by: string; count: number; loser: string; bid: Bid } | null; round: number;
  /** who has used the one look into another face */ read: Per<boolean>;
  /** what that look told, only for the one who looked */ hint: Per<{ of: string; face: number; n: number } | { of: string; failed: true }>;
}
export type CupMove = { t: 'bieten'; n: number; face: number } | { t: 'luege' } | { t: 'lesen' };
export interface CupView { at: string; bid: Bid | null; counts: Per<number>; total: number; mine: number[] | null; hint: Cups['hint'][string] | null; canRead: boolean; open: (NonNullable<Cups['open']> & { dice: Per<number[]> }) | null; round: number }
/** Ones are dragons and count as every face. */
export const cupCount = (dice: number[], face: number) => dice.filter((d) => d === 1 || d === face).length;
export const cupSize = (seats: number) => (seats <= 3 ? 5 : seats <= 4 ? 4 : 3);
/** Higher number of dice, or the same number with a higher face. */
export const higher = (bid: Bid | null, n: number, face: number) => !bid || n > bid.n || (n === bid.n && face > bid.face);
export const FACE = ['', 'Einsen', 'Zweien', 'Dreien', 'Vieren', 'Fünfen', 'Sechsen'];
const ONE = ['', 'Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'];
export const bidText = (n: number, face: number) => (n === 1 ? `eine ${ONE[face]}` : `${n} ${FACE[face]}`);
const shake = (counts: Per<number>, rng: Rng): Per<number[]> => Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, Array.from({ length: n }, () => rng(1, 6)).sort((a, b) => a - b)]));
/** Chance that at least k of n unseen dice fit, each with one third. */
export function atLeast(k: number, n: number): number { if (k <= 0) return 1; if (k > n) return 0; let sum = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) sum += c * (1 / 3) ** i * (2 / 3) ** (n - i); c = (c * (n - i)) / (i + 1); } return sum; }
const alive = (s: Cups) => (id: string) => s.dice[id].length > 0;
const becher: Rules<Cups, CupMove, CupView> = {
  seats: [2, 6], bonus: 'Motiv erkennen',
  start: (seats, rng) => ({ dice: shake(per(seats, () => cupSize(seats.length)), rng), at: seats[0].id, bid: null, open: null, round: 1, read: {}, hint: {} }),
  turn: (s, seats) => (s.open || seats.filter((x) => s.dice[x.id].length).length < 2 ? [] : [s.at]),
  move(s, seats, by, m, rng) {
    if (s.open || by !== s.at || !alive(s)(by)) return null;
    const who = nameOf(seats, by), total = Object.values(s.dice).flat().length;
    if (m.t === 'bieten') {
      const { n, face } = m;
      if (!Number.isInteger(n) || !Number.isInteger(face) || face < 2 || face > 6 || n < 1 || n > total || !higher(s.bid, n, face)) return null;
      return { s: { ...s, bid: { by, n, face }, at: after(seats, by, alive(s)) }, say: `${who} bietet ${bidText(n, face)}.`, sfx: 'wuerfel' };
    }
    if (!s.bid) return null;
    const bid = s.bid;
    if (m.t === 'lesen') {
      if (s.read[by]) return null;
      const me = seats.find((x) => x.id === by)!, other = seats.find((x) => x.id === bid.by)!, ok = rng(1, 20) + me.bonus >= other.guard;
      return { s: { ...s, read: { ...s.read, [by]: true }, hint: { ...s.hint, [by]: ok ? { of: other.id, face: bid.face, n: cupCount(s.dice[other.id], bid.face) } : { of: other.id, failed: true } } }, say: `${who} mustert ${other.name} ganz genau.` };
    }
    if (m.t !== 'luege') return null;
    const count = cupCount(Object.values(s.dice).flat(), bid.face), loser = count >= bid.n ? by : bid.by;
    return { s: { ...s, open: { by, count, loser, bid } }, say: `„Lüge!“, ruft ${who}. Geboten waren ${bidText(bid.n, bid.face)}, es ${count === 1 ? 'ist' : 'sind'} ${count || 'keine'}. ${nameOf(seats, loser)} verliert einen Würfel.`, sfx: count >= bid.n ? 'glocke' : 'bruellen' };
  },
  tick(s, seats, rng) {
    if (!s.open) return null;
    const lost = s.open.loser, left = per(seats, (x) => s.dice[x.id].length - (x.id === lost ? 1 : 0));
    if (seats.filter((x) => left[x.id]).length < 2) return null;
    return { s: { ...s, dice: shake(left, rng), bid: null, open: null, hint: {}, round: s.round + 1, at: left[lost] ? lost : after(seats, lost, (x) => left[x] > 0) }, say: left[lost] ? `Runde ${s.round + 1}. Alle schütteln ihre Becher.` : `${nameOf(seats, lost)} ist raus. Runde ${s.round + 1}.`, sfx: 'wuerfel' };
  },
  wait: () => 6500,
  view: (s, _, me) => ({
    at: s.at, bid: s.bid, counts: Object.fromEntries(Object.entries(s.dice).map(([k, d]) => [k, d.length])), total: Object.values(s.dice).flat().length,
    mine: me ? s.dice[me] ?? null : null, hint: (me && s.hint[me]) || null, canRead: !!me && s.at === me && !!s.bid && !s.read[me] && !s.open, open: s.open ? { ...s.open, dice: s.dice } : null, round: s.round,
  }),
  bot(v, _, me, rng) {
    const own = v.mine ?? [], others = v.total - own.length, sure = (n: number, f: number) => atLeast(n - cupCount(own, f), others), bold = +me.mut;
    const h = v.hint && 'n' in v.hint ? v.hint : null, bid = v.bid;
    // what the look into the other's face told counts as if those dice lay open
    const truth = bid ? (h && h.of === bid.by ? atLeast(bid.n - cupCount(own, bid.face) - h.n, others - (v.counts[bid.by] ?? 0)) : sure(bid.n, bid.face)) : 1;
    if (bid && v.canRead && truth > 0.15 && truth < 0.5 && chance(rng, 0.5)) return { t: 'lesen' };
    const options: { n: number; face: number; p: number }[] = [];
    for (let face = 2; face <= 6; face++) { const n = !bid ? Math.max(1, Math.floor(cupCount(own, face) + others / 4)) : face > bid.face ? bid.n : bid.n + 1; if (n <= v.total && higher(bid, n, face)) options.push({ n, face, p: sure(n, face) }); }
    options.sort((a, b) => b.p - a.p);
    if (bid && (!options.length || (truth < [0.42, 0.32, 0.22][bold] && truth < options[0].p + 0.12))) return { t: 'luege' };
    // now and then a bluff, otherwise the cups are an open book
    const pick = options.length > 1 && chance(rng, [0.05, 0.16, 0.32][bold]) ? options[rng(1, Math.min(2, options.length - 1))] : options[0];
    return { t: 'bieten', n: pick.n, face: pick.face };
  },
  ends(s, seats) { const left = seats.filter((x) => s.dice[x.id].length - (s.open?.loser === x.id ? 1 : 0) > 0); return left.length < 2 ? left.map((x) => x.id) : null; },
};

// ------------------------------------------------------------------ Narrenkönig: everybody plays one card at the same time
export const CARDS = ['Narr', 'Bettler', 'Bauer', 'Wache', 'Ritter', 'Königin', 'König'];
const WITH = ['dem Narren', 'dem Bettler', 'dem Bauern', 'der Wache', 'dem Ritter', 'der Königin', 'dem König'];
export interface Fool { hands: Per<number[]>; played: Per<number | null>; deck: number[]; on: number[]; won: Per<number>; round: number; open: { taker: string | null; loot: number } | null }
export type FoolMove = { t: 'karte'; k: number };
export interface FoolView { round: number; on: number[]; won: Per<number>; ready: Per<boolean>; hand: number[] | null; mine: number | null; open: (NonNullable<Fool['open']> & { cards: Per<number> }) | null }
/** Equal cards cancel each other, the highest card left takes it. A single fool beats every king. */
export function foolTaker(cards: Per<number>): string | null {
  const all = Object.entries(cards), fools = all.filter(([, c]) => c === 0);
  if (fools.length === 1 && all.some(([, c]) => c === 6)) return fools[0][0];
  const single = all.filter(([, c]) => c > 0 && all.filter(([, d]) => d === c).length === 1).sort((a, b) => b[1] - a[1]);
  return single[0]?.[0] ?? null;
}
const shuffled = (a: number[], rng: Rng) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = rng(0, i); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const narr: Rules<Fool, FoolMove, FoolView> = {
  seats: [2, 6],
  start: (seats, rng) => { const [first, ...deck] = shuffled([1, 2, 3, 4, 5, 6, 7], rng); return { hands: per(seats, () => [0, 1, 2, 3, 4, 5, 6]), played: per(seats, () => null), deck, on: [first], won: per(seats, () => 0), round: 1, open: null }; },
  turn: (s, seats) => (s.open ? [] : seats.filter((x) => s.played[x.id] === null).map((x) => x.id)),
  move(s, seats, by, m) {
    if (s.open || m.t !== 'karte' || s.played[by] !== null || !s.hands[by]?.includes(m.k)) return null;
    const played = { ...s.played, [by]: m.k }, hands = { ...s.hands, [by]: s.hands[by].filter((c) => c !== m.k) };
    if (seats.some((x) => played[x.id] === null)) return { s: { ...s, played, hands }, say: `${nameOf(seats, by)} legt eine Karte verdeckt ab.` };
    const cards = played as Per<number>, taker = foolTaker(cards), loot = s.on.reduce((a, b) => a + b, 0), trick = taker && cards[taker] === 0;
    return {
      s: { ...s, played, hands, won: taker ? { ...s.won, [taker]: s.won[taker] + loot } : s.won, open: { taker, loot } }, sfx: taker ? (trick ? 'bruellen' : 'muenzen') : 'glocke',
      say: taker ? (trick ? `Der Narr stürzt den König! ${nameOf(seats, taker)} nimmt ${loot}.` : `${nameOf(seats, taker)} nimmt ${loot} mit ${WITH[cards[taker]]}.`)
        : 'Alle Karten heben sich auf. Die Beute bleibt liegen.',
    };
  },
  tick: (s, seats) => (s.open && s.deck.length ? { s: { ...s, played: per(seats, () => null), on: [...(s.open.taker ? [] : s.on), s.deck[0]], deck: s.deck.slice(1), round: s.round + 1, open: null }, say: `Runde ${s.round + 1} von 7. Neue Beute: ${s.deck[0]}.` } : null),
  wait: () => 5000,
  view: (s, _, me) => ({ round: s.round, on: s.on, won: s.won, ready: Object.fromEntries(Object.entries(s.played).map(([k, c]) => [k, c !== null])), hand: me ? s.hands[me] ?? null : null, mine: me ? s.played[me] ?? null : null, open: s.open ? { ...s.open, cards: s.played as Per<number> } : null }),
  bot(v, _, me, rng) {
    const hand = v.hand ?? [], loot = v.on.reduce((a, b) => a + b, 0);
    // big loot draws the kings, so it is also the hour of the fool
    if (hand.includes(0) && (hand.length === 1 || (loot >= 5 && chance(rng, [0.12, 0.2, 0.32][+me.mut])) || (loot <= 1 && chance(rng, 0.2)))) return { t: 'karte', k: 0 };
    const rest = hand.filter((c) => c > 0), aim = Math.min(6, loot - 1) + rng(-1, 1) + (+me.mut - 1) * 0.5;
    return { t: 'karte', k: rest.reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a), rest[0] ?? 0) };
  },
  ends: (s, seats) => (s.open && !s.deck.length ? best(seats.map((x) => x.id), (x) => s.won[x]) : null),
};

// ------------------------------------------------------------------ Armdrücken: two checks against each other, chosen in secret
export type Tactic = 'halten' | 'druecken' | 'alles';
export const TACTICS: { id: Tactic; name: string; text: string; bonus: number; cost: number }[] = [
  { id: 'halten', name: 'Halten', text: '+4 auf den Wurf, 2 Kraft zurück. Der Arm bleibt, wo er ist.', bonus: 4, cost: -2 },
  { id: 'druecken', name: 'Drücken', text: 'Kostet 1 Kraft. Ein Sieg bewegt den Arm.', bonus: 0, cost: 1 },
  { id: 'alles', name: 'Alles geben', text: '+5 auf den Wurf, kostet 3 Kraft. Ein Sieg bewegt den Arm doppelt. Hält der andere dagegen, gibt der Arm nach.', bonus: 5, cost: 3 },
];
const tactic = (t: Tactic) => TACTICS.find((x) => x.id === t)!;
export const ARM_END = 5, ARM_POWER = 6, ARM_ROUNDS = 12;
export interface Arm { /** above 0: the first seat is pushing the other down */ pos: number; power: Per<number>; pick: Per<Tactic | null>; round: number; open: { t: Per<Tactic>; d: Per<number>; total: Per<number>; delta: number } | null }
export interface ArmView { pos: number; power: Per<number>; ready: Per<boolean>; mine: Tactic | null; round: number; open: Arm['open'] }
const arm: Rules<Arm, { t: Tactic }, ArmView> = {
  seats: [2, 2], bonus: 'Athletik',
  start: (seats) => ({ pos: 0, power: per(seats, () => ARM_POWER), pick: per(seats, () => null), round: 1, open: null }),
  turn: (s, seats) => (s.open || arm.ends(s, seats) ? [] : seats.filter((x) => !s.pick[x.id]).map((x) => x.id)),
  move(s, seats, by, m, rng) {
    const t = TACTICS.find((x) => x.id === m.t);
    if (s.open || !t || s.pick[by] !== null || s.power[by] < t.cost) return null;
    const pick = { ...s.pick, [by]: t.id }, [a, b] = seats;
    if (!pick[a.id] || !pick[b.id]) return { s: { ...s, pick }, say: `${nameOf(seats, by)} ist bereit.` };
    const p = pick as Per<Tactic>, d = per(seats, () => rng(1, 20)), total = per(seats, (x) => d[x.id] + x.bonus + tactic(p[x.id]).bonus);
    const power = per(seats, (x) => Math.max(0, Math.min(ARM_POWER, s.power[x.id] - tactic(p[x.id]).cost)));
    const win = total[a.id] === total[b.id] ? null : total[a.id] > total[b.id] ? a : b, lose = win === a ? b : a;
    let step = 0;
    if (win) { const by = Math.abs(total[a.id] - total[b.id]); step = p[win.id] === 'halten' ? (p[lose.id] === 'alles' ? 1 : 0) : (p[win.id] === 'alles' ? 2 : 1) + (by >= 8 ? 1 : 0); }
    const delta = win === a ? step : -step, pos = Math.max(-ARM_END, Math.min(ARM_END, s.pos + delta));
    return {
      s: { ...s, pick, power, pos, open: { t: p, d, total, delta } }, sfx: Math.abs(pos) >= ARM_END ? 'treffer' : step ? 'glocke' : undefined,
      say: `${a.name} ${total[a.id]}, ${b.name} ${total[b.id]}. ${!win ? 'Nichts bewegt sich, nur die Adern.' : !step ? `${win.name} hält dagegen.` : p[win.id] === 'halten' ? `${lose.name} überzieht, ${win.name} kontert.` : step > 2 ? `${win.name} reißt den Arm herum!` : `${win.name} drückt.`}`,
    };
  },
  tick: (s, seats) => (s.open && !arm.ends(s, seats) ? { s: { ...s, open: null, pick: per(seats, () => null), round: s.round + 1 } } : null),
  wait: () => 3600,
  view: (s, seats, me) => ({ pos: s.pos, power: s.power, ready: per(seats, (x) => !!s.pick[x.id]), mine: me ? s.pick[me] ?? null : null, round: s.round, open: s.open }),
  bot(v, seats, me, rng) {
    const own = v.power[me.id], foe = v.power[seats.find((x) => x.id !== me.id)!.id], lead = me.id === seats[0].id ? v.pos : -v.pos, bold = +me.mut;
    const w = { halten: own < 2 ? 5 : lead <= -3 ? 3 : 1.6 - bold * 0.5, druecken: own >= 1 ? 3 : 0, alles: own >= 3 ? (lead >= 3 || foe < 3 ? 2.5 : 0.5) + bold * 0.8 : 0 };
    let x = rng(1, 1000) / 1000 * (w.halten + w.druecken + w.alles);
    for (const t of ['halten', 'druecken', 'alles'] as const) if ((x -= w[t]) <= 0) return { t };
    return { t: 'halten' };
  },
  ends(s, seats) { const [a, b] = seats, done = Math.abs(s.pos) >= ARM_END || (!!s.open && s.round >= ARM_ROUNDS); return !done ? null : s.pos === 0 ? [a.id, b.id] : [s.pos > 0 ? a.id : b.id]; },
};

// ------------------------------------------------------------------ Höllensuppe: who puts the spoon down last
export const SOUPS = ['Lauwarme Brühe', 'Mit einem Hauch Pfeffer', 'Drachenzahn-Eintopf', 'Glutkessel', 'Lava mit Einlage', 'Sud der sieben Tränen', 'Zorn des Kochs', 'Direkt aus der Hölle', 'Es leuchtet', 'Es atmet'];
export const soupName = (round: number) => SOUPS[Math.min(SOUPS.length, round) - 1];
export const soupDc = (round: number) => 8 + round * 2;
export const HEAT_OUT = 3;
export interface Soup { round: number; at: string; heat: Per<number>; bread: Per<number>; out: Per<number>; done: string[]; last: { by: string; d: number[]; total: number; dc: number; add: number } | null; over: string[] | null; n: number }
export type SoupMove = { t: 'essen' | 'brot' | 'raus' };
const REACT = [['löffelt, als wäre nichts.', 'nickt anerkennend und isst weiter.', 'tupft sich den Mund ab.', 'fragt nach Salz.'], ['bekommt rote Ohren.', 'hustet einen kleinen Funken.', 'sieht plötzlich sehr weit weg.', 'atmet hörbar durch die Nase.'], ['spuckt eine Stichflamme.', 'greift nach der Blumenvase.', 'spricht kurz in einer alten Sprache.', 'steckt den Kopf ins Regenfass.']];
const suppe: Rules<Soup, SoupMove, Omit<Soup, 'done'>> = {
  seats: [2, 6], bonus: 'Rettungswurf auf Konstitution',
  start: (seats) => ({ round: 1, at: seats[0].id, heat: per(seats, () => 0), bread: per(seats, () => 2), out: {}, done: [], last: null, over: null, n: 0 }),
  turn: (s) => (s.over ? [] : [s.at]),
  move(s, seats, by, m, rng) {
    if (s.over || by !== s.at || !['essen', 'brot', 'raus'].includes(m.t) || (m.t === 'brot' && !s.bread[by])) return null;
    const me = seats.find((x) => x.id === by)!, dc = soupDc(s.round), x: Soup = { ...s, done: [...s.done, by], n: s.n + 1 };
    let say: string, sfx: Sfx | undefined;
    if (m.t === 'raus') { x.out = { ...s.out, [by]: s.round }; x.last = null; say = `${me.name} legt den Löffel weg. Klüger so.`; } else {
      const d = m.t === 'brot' ? [rng(1, 20), rng(1, 20)] : [rng(1, 20)], top = Math.max(...d), total = top + me.bonus, add = top === 20 ? -1 : total >= dc ? 0 : dc - total >= 5 ? 2 : 1;
      const heat = Math.max(0, s.heat[by] + add), out = heat >= HEAT_OUT;
      x.heat = { ...s.heat, [by]: heat }; x.last = { by, d, total, dc, add }; if (m.t === 'brot') x.bread = { ...s.bread, [by]: s.bread[by] - 1 }; if (out) x.out = { ...s.out, [by]: s.round };
      sfx = out ? 'bruellen' : add > 0 ? 'feuerball' : undefined;
      say = `${me.name}${m.t === 'brot' ? ' nimmt Brot dazu,' : ''} würfelt ${total} gegen ${dc} und ${add < 0 ? 'bittet um Nachschlag. Die Hitze lässt nach.' : REACT[out ? 2 : add > 0 ? 1 : 0][rng(0, 3)]}${out ? ` ${me.name} ist raus.` : ''}`;
    }
    const left = seats.filter((p) => x.out[p.id] === undefined).map((p) => p.id), todo = left.filter((p) => !x.done.includes(p));
    if (todo.length) return { s: { ...x, at: todo[0] }, say, sfx };
    // a round is always eaten to the end, so nobody wins only by sitting further back
    if (left.length < 2) return { s: { ...x, over: left.length ? left : seats.filter((p) => x.out[p.id] === s.round).map((p) => p.id) }, say, sfx };
    return { s: { ...x, round: s.round + 1, done: [], at: left[0] }, say: `${say} Der Koch bringt: ${soupName(s.round + 1)}, SG ${soupDc(s.round + 1)}.`, sfx };
  },
  view: ({ done: _, ...s }) => s,
  bot(v, _, me) { const fail = Math.max(0.05, Math.min(0.95, (soupDc(v.round) - me.bonus - 1) / 20)); return { t: v.bread[me.id] && fail > 0.3 && (v.heat[me.id] === HEAT_OUT - 1 || fail > [0.4, 0.5, 0.65][+me.mut]) ? 'brot' : 'essen' }; },
  ends: (s) => s.over,
};

// ------------------------------------------------------------------ Messerwerfen: how much do you dare
export type Aim = 'brett' | 'ring' | 'auge';
export const AIMS: { id: Aim; name: string; dc: number; points: number }[] = [{ id: 'brett', name: 'Aufs Brett', dc: 8, points: 1 }, { id: 'ring', name: 'In den Ring', dc: 13, points: 3 }, { id: 'auge', name: 'Ins Auge', dc: 20, points: 5 }];
export const KNIVES = 3;
/** Every round everybody takes a step back, and a hit counts more. */
export const knifeDc = (aim: Aim, round: number) => AIMS.find((a) => a.id === aim)!.dc + (Math.min(round, KNIVES) - 1) * 2;
export interface Knife { by: string; x: number; y: number; points: number; round: number }
export interface Throw { round: number; at: string; hits: Knife[]; sum: Per<number>; still: string[]; done: string[]; last: { by: string; d: number; total: number; dc: number; points: number } | null; over: string[] | null }
const messer: Rules<Throw, { t: Aim }, Throw> = {
  seats: [2, 6], bonus: 'Angriff mit dem Messer',
  start: (seats) => ({ round: 1, at: seats[0].id, hits: [], sum: per(seats, () => 0), still: seats.map((x) => x.id), done: [], last: null, over: null }),
  turn: (s) => (s.over ? [] : [s.at]),
  move(s, seats, by, m, rng) {
    const i = AIMS.findIndex((a) => a.id === m.t);
    if (s.over || by !== s.at || i < 0) return null;
    const me = seats.find((x) => x.id === by)!, d = rng(1, 20), total = d + me.bonus, dc = knifeDc(m.t, s.round);
    // a near miss still lands one ring further out
    const land = d === 1 ? -1 : d === 20 ? 2 : total >= dc ? i : dc - total <= 3 ? i - 1 : -1, points = land < 0 ? 0 : AIMS[land].points * Math.min(s.round, KNIVES);
    const [r0, r1] = [[50, 85], [18, 42], [0, 10], [104, 116]][land < 0 ? 3 : land], r = rng(r0, r1) / 100, a = (rng(0, 359) * Math.PI) / 180;
    const x: Throw = { ...s, hits: [...s.hits, { by, x: Math.round(Math.cos(a) * r * 100) / 100, y: Math.round(Math.sin(a) * r * 100) / 100, points, round: s.round }], sum: { ...s.sum, [by]: s.sum[by] + points }, done: [...s.done, by], last: { by, d, total, dc, points } };
    const say = `${me.name} zielt ${{ brett: 'aufs Brett', ring: 'in den Ring', auge: 'ins Auge' }[m.t]}: ${total} gegen ${dc}. ${d === 1 ? 'Das Messer steckt im Balken, gleich neben dem Wirt.' : land === 2 ? `Mitten ins Auge, ${points} Punkte!` : land < 0 ? 'Daneben.' : `${land < i ? 'Knapp verrissen, aber es steckt. ' : ''}${points} ${points === 1 ? 'Punkt' : 'Punkte'}.`}`, sfx: Sfx = land < 0 ? 'pfeil' : 'treffer';
    const next = s.still.find((p) => !x.done.includes(p));
    if (next) return { s: { ...x, at: next }, say, sfx };
    if (s.round < KNIVES) return { s: { ...x, round: s.round + 1, done: [], at: s.still[0], hits: x.hits }, say: `${say} Alle gehen einen Schritt zurück.`, sfx };
    const top = best(s.still, (p) => x.sum[p]);
    if (top.length === 1 || s.round >= KNIVES + 5) return { s: { ...x, over: top }, say, sfx };
    return { s: { ...x, round: s.round + 1, still: top, done: [], at: top[0], hits: [] }, say: `${say} Gleichstand! ${list(top.map((p) => nameOf(seats, p)))} werfen noch einmal.`, sfx };
  },
  view: (s) => s,
  bot(v, seats, me, rng) {
    const worth = (a: (typeof AIMS)[number], i: number) => { const need = knifeDc(a.id, v.round) - me.bonus, p = Math.max(0.05, Math.min(0.95, (21 - need) / 20)), near = Math.max(0, Math.min(0.95, (24 - need) / 20) - p); return p * a.points + (i ? near * AIMS[i - 1].points : 0); };
    const behind = Math.max(...seats.filter((x) => x.id !== me.id).map((x) => v.sum[x.id])) - v.sum[me.id], all = AIMS.map((a, i) => ({ t: a.id, w: worth(a, i) + i * ((+me.mut - 1) * 0.35 + (v.round >= KNIVES && behind > 6 ? 0.8 : 0)) + rng(0, 30) / 100 }));
    return { t: all.sort((a, b) => b.w - a.w)[0].t };
  },
  ends: (s) => s.over,
};

// ------------------------------------------------------------------ Krötenrennen: bets with odds
export const TRACK = 24;
/** Weights for 0, 1, 2, 3 and 4 fields in one step. The odds leave the house a small edge, a test runs the races to make sure. */
export const TOADS: { id: string; name: string; text: string; color: string; pace: number[]; odds: number }[] = [
  { id: 'baron', name: 'Baron Quak', text: 'Zieht durch und schaut nie zurück', color: '#7fb35a', pace: [1, 3, 5, 4, 0], odds: 2.5 },
  { id: 'moos', name: 'Moosbart', text: 'Alt, aber mit Plan', color: '#4f8f7a', pace: [2, 3, 3, 4, 0], odds: 5 },
  { id: 'warze', name: 'Donnerwarze', text: 'Schläft oder fliegt', color: '#c2703d', pace: [5, 1, 1, 1, 3], odds: 4 },
  { id: 'grete', name: 'Grüne Grete', text: 'Lässt sich von Fliegen ablenken', color: '#a9b949', pace: [6, 6, 6, 2, 4], odds: 5 },
  { id: 'fuerst', name: 'Fürst Schlamm', text: 'Hat mal gewonnen, sagt er', color: '#8a6fb0', pace: [3, 3, 2, 1, 1], odds: 18 },
];
export const CHEER_DC = 13;
export interface Race { bets: Per<number>; cheer: Per<boolean>; pos: number[]; off: boolean; step: number; event: { toad: number; text: string } | null; first: number | null }
export type RaceMove = { t: 'wette'; k: number } | { t: 'anfeuern' };
export function pace(i: number, rng: Rng) { const w = TOADS[i].pace; let x = rng(1, w.reduce((a, b) => a + b, 0)); for (let k = 0; k < w.length; k++) if ((x -= w[k]) <= 0) return k; return 0; }
/** One step of the race. The furthest across the line wins, a draw is decided by the longer tongue. */
export function run(pos: number[], rng: Rng): { pos: number[]; hop: number[]; first: number | null } {
  const hop = pos.map((_, i) => pace(i, rng)), next = pos.map((p, i) => p + hop[i]), top = Math.max(...next), ahead = next.flatMap((p, i) => (p === top ? [i] : []));
  return { pos: next, hop, first: top >= TRACK ? ahead[rng(0, ahead.length - 1)] : null };
}
const rennen: Rules<Race, RaceMove, Race> = {
  seats: [1, 6], bonus: 'Auftreten, fürs Anfeuern',
  start: () => ({ bets: {}, cheer: {}, pos: TOADS.map(() => 0), off: false, step: 0, event: null, first: null }),
  turn: (s, seats) => (s.first !== null ? [] : s.off ? seats.filter((x) => !s.cheer[x.id]).map((x) => x.id) : seats.filter((x) => s.bets[x.id] === undefined).map((x) => x.id)),
  move(s, seats, by, m, rng) {
    const me = seats.find((x) => x.id === by);
    if (!me || s.first !== null) return null;
    if (m.t === 'wette') {
      if (s.off || s.bets[by] !== undefined || !TOADS[m.k]) return null;
      const bets = { ...s.bets, [by]: m.k }, off = seats.every((x) => bets[x.id] !== undefined);
      return { s: { ...s, bets, off }, say: `${me.name} setzt auf ${TOADS[m.k].name}.${off ? ' Die Klappe geht auf!' : ''}`, sfx: off ? 'glocke' : 'muenzen' };
    }
    if (m.t !== 'anfeuern' || !s.off || s.cheer[by]) return null;
    const k = s.bets[by], total = rng(1, 20) + me.bonus, ok = total >= CHEER_DC, pos = s.pos.map((p, i) => (ok && i === k ? Math.min(TRACK - 1, p + 1) : p));
    return { s: { ...s, cheer: { ...s.cheer, [by]: true }, pos, event: { toad: k, text: ok ? 'macht einen Satz!' : 'guckt nur blöd.' } }, say: `${me.name} feuert ${TOADS[k].name} an (${total}). Die Kröte ${ok ? 'macht einen Satz!' : 'guckt nur blöd.'}` };
  },
  tick(s, _, rng) {
    if (!s.off || s.first !== null) return null;
    const r = run(s.pos, rng), wild = r.hop.findIndex((h) => h === 4), lazy = r.hop.findIndex((h) => h === 0), top = r.pos.indexOf(Math.max(...r.pos));
    const event = wild >= 0 ? { toad: wild, text: 'fliegt förmlich!' } : lazy >= 0 && rng(1, 3) === 1 ? { toad: lazy, text: ['fängt eine Fliege.', 'schläft ein.', 'betrachtet das Publikum.'][rng(0, 2)] } : { toad: top, text: 'liegt vorn.' };
    return { s: { ...s, pos: r.pos.map((p) => Math.min(TRACK, p)), step: s.step + 1, event, first: r.first }, say: r.first !== null ? `${TOADS[r.first].name} gewinnt das Rennen!` : undefined, sfx: r.first !== null ? 'glocke' : undefined };
  },
  wait: () => 1150,
  view: (s) => s,
  bot(v, _, me, rng) {
    if (v.off) return { t: 'anfeuern' };
    const w = [[6, 3, 2, 0, 0], [3, 3, 3, 1, 0], [1, 2, 3, 3, 2]][+me.mut]; let x = rng(1, w.reduce((a, b) => a + b, 0));
    for (let k = 0; k < w.length; k++) if ((x -= w[k]) <= 0) return { t: 'wette', k };
    return { t: 'wette', k: 0 };
  },
  ends: (s, seats) => (s.first === null ? null : seats.filter((x) => s.bets[x.id] === s.first).map((x) => x.id)),
  pays: (s, seat) => (s.bets[seat] === s.first ? TOADS[s.first!].odds : 0),
};

export const RULES: Record<GameId, Rules> = { auge, becher, narr, arm, suppe, messer, rennen };
export interface Info { id: GameId; name: string; line: string; how: string[]; /** hands must stay covered on a shared screen */ secret?: string }
export const GAMES: Info[] = [
  { id: 'becher', name: 'Lügenbecher', line: 'Würfel unter Bechern, bieten und bluffen', secret: 'Becher lüften', how: ['Alle würfeln verdeckt. Reihum sagst du, wie viele Würfel mit einer Zahl unter allen Bechern zusammen liegen. Jedes Gebot muss höher sein als das davor: mehr Würfel, oder gleich viele mit höherer Zahl.', 'Drachen (Einsen) zählen als jede Zahl.', 'Glaubst du ein Gebot nicht, ruf „Lüge!“. Dann werden alle Becher gehoben, und wer falsch lag, verliert einen Würfel.', 'Einmal im Spiel darfst du dein Gegenüber durchschauen: W20 + Motiv erkennen gegen 10 + Täuschen. Gelingt es, siehst du, wie viele passende Würfel die Person wirklich hat.'] },
  { id: 'narr', name: 'Narrenkönig', line: 'Sieben Karten, sieben Schätze, ein Narr', secret: 'Karten aufnehmen', how: ['Jede Runde liegt eine Beute aus. Alle legen gleichzeitig eine Karte verdeckt ab, jede Karte hast du nur einmal.', 'Gleiche Karten heben sich auf. Die höchste Karte, die übrig bleibt, nimmt die Beute.', 'Der Narr ist die schwächste Karte. Liegt aber irgendwo ein König, schlägt ein einzelner Narr alle.', 'Nimmt niemand die Beute, bleibt sie liegen und die nächste kommt dazu.'] },
  { id: 'auge', name: 'Drachenauge', line: 'Zwei Würfel, ein Topf, zu viel Mut', how: [`Wirf zwei Würfel, so oft du willst. Alles wandert in den Topf. Wer zuerst ${EYE_GOAL} gesichert hat, gewinnt.`, 'Bei einer Eins ist der Topf weg, bei zwei Einsen alles, was du schon hattest.'] },
  { id: 'arm', name: 'Armdrücken', line: 'Zwei Leute, ein Tisch, viel Stolz', secret: 'Verdeckt wählen', how: ['Beide wählen verdeckt: halten, drücken oder alles geben. Dann würfeln beide W20 + Athletik.', 'Drücken und alles geben kosten Kraft, halten bringt Kraft zurück.', 'Wer alles gibt und gegen Halten verliert, wird gekontert.', `Nach ${ARM_ROUNDS} Runden gewinnt, wer vorn liegt.`] },
  { id: 'suppe', name: 'Höllensuppe', line: 'Wer legt den Löffel zuletzt weg?', how: ['Jede Runde kommt eine schärfere Suppe. Du würfelst einen Rettungswurf auf Konstitution gegen den SG der Suppe.', `Misslingt er, steigt deine Hitze um 1, bei 5 oder mehr daneben um 2. Bei ${HEAT_OUT} bist du raus. Eine 20 kühlt.`, 'Zweimal darfst du Brot dazunehmen und mit Vorteil würfeln.'] },
  { id: 'messer', name: 'Messerwerfen', line: 'Brett, Ring oder mitten ins Auge', how: ['Drei Messer pro Person. Du sagst vorher an, wohin du zielst, und würfelst W20 + Angriff.', 'Jede Runde geht es einen Schritt zurück: Der SG steigt um 2, dafür zählen Treffer doppelt und dann dreifach.', 'Bis zu 3 daneben steckt das Messer noch einen Ring weiter außen. Bei Gleichstand wird weitergeworfen.'] },
  { id: 'rennen', name: 'Krötenrennen', line: 'Fünf Kröten, eine Bahn, hohe Quoten', how: ['Alle setzen auf eine Kröte. Gewinnt sie, zahlt der Wirt deinen Einsatz mal Quote.', `Einmal darfst du deine Kröte anfeuern: W20 + Auftreten gegen SG ${CHEER_DC}. Gelingt es, macht sie einen Satz nach vorn.`] },
];
export const infoOf = (id: GameId) => GAMES.find((g) => g.id === id)!;

