import type { Id } from '@/core/types';
import { priceText } from '@/modules/gegenstaende/logic';
import { type Auction, type Bidder, nice } from './markt';

/** An auction as a small machine. Everybody in the room has a secret limit, only the game master sees it. */
export const step = (bid: number) => (bid < 1 ? 0.1 : bid < 10 ? 1 : bid < 50 ? 5 : bid < 200 ? 10 : bid < 1000 ? 50 : bid < 5000 ? 250 : 1000);
export const minimum = (a: Auction) => (a.by ? nice(a.bid + step(a.bid)) : a.start);

const NAMES = ['Dame mit Schleier', 'Herr im Pelz', 'Der stille Zwerg', 'Junge Frau in Grün', 'Bote eines Grafen', 'Kapitän im Ruhestand', 'Sammler mit Monokel', 'Zwei Schwestern', 'Mönch, sehr nervös', 'Fremder in Reihe drei', 'Witwe Dornwall', 'Lachender Kaufmann'];
export function room(worth: number, rnd: () => number, newId: () => Id, n = 3 + Math.floor(rnd() * 3)): Bidder[] {
  const names = [...NAMES].sort(() => rnd() - 0.5);
  return names.slice(0, n).map((name) => ({ id: newId(), name, limit: nice(worth * (0.55 + rnd() * 0.85)) }));
}
export const openAuction = (ware: { id: Id; name: string; price: number }, bidders: Bidder[]): Auction => ({ ware: ware.id, name: ware.name, start: nice(ware.price * 0.4), bid: 0, by: null, call: 0, bidders, log: [] });

const say = (a: Auction, text: string): string[] => [text, ...a.log].slice(0, 40);
/** null = the bid does not count. */
export function bid(a: Auction, by: NonNullable<Auction['by']>, amount: number): Auction | null {
  if (a.call >= 3 || !Number.isFinite(amount) || amount < minimum(a) - 1e-9) return null;
  if (a.by && (by.heroId ? a.by.heroId === by.heroId : by.bidder ? a.by.bidder === by.bidder : false)) return null;
  return { ...a, bid: nice(amount), by, call: 0, log: say(a, `${by.name} bietet ${priceText(nice(amount))}`) };
}
/** One of the others raises, or nobody dares and the hammer comes closer. */
export function roomTurn(a: Auction, rnd: () => number): Auction {
  if (a.call >= 3) return a;
  const need = minimum(a), able = a.bidders.filter((b) => b.limit >= need && b.id !== a.by?.bidder);
  if (!able.length) return knock(a);
  const b = able[Math.floor(rnd() * able.length)], jump = rnd() < 0.2 ? step(need) : 0;
  return bid(a, { name: b.name, bidder: b.id }, Math.min(b.limit, nice(need + jump))) ?? knock(a);
}
export const CALLS = ['', 'Zum Ersten', 'Zum Zweiten', 'Zum Dritten'];
export const knock = (a: Auction): Auction => { if (a.call >= 3) return a; const call = a.call + 1; return { ...a, call, log: say(a, call < 3 ? `${CALLS[call]}!` : a.by ? `Zum Dritten! Zuschlag für ${a.by.name}` : 'Niemand wollte es haben') }; };
