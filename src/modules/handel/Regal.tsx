import type { CSSProperties, ReactNode } from 'react';
import Coins from '~icons/game-icons/two-coins';
import Hidden from '~icons/lucide/eye-off';
import Hand from '~icons/lucide/hand';
import type { Id } from '@/core/types';
import type { PublicShop } from '@/core/visibility';
import { iconOf } from '@/modules/gegenstaende/icons';
import { priceText } from '@/modules/gegenstaende/logic';
import { CALLS } from './auktion';
import { SIGN } from './Gasse';
import './handel.css';

export interface ShelfWare { id: Id; name: string; qty: number; price: number; category?: string; hidden?: boolean; wanted?: string[]; glow?: string }
const TONE: Record<string, string> = { waffe: '#cfd7e2', ruestung: '#c3ccd9', schild: '#d8c08f', schriftrolle: '#f0dfb6', magisch: '#c4aeff', schmuck: '#ffd77a', munition: '#c9b291', werkzeug: '#d3a877', behaelter: '#bf9163', ausruestung: '#dcc39c', reittier: '#c8986a', quest: '#ffd77a' };
/** Steel looks like steel, and no two potions have the same colour. */
export const toneOf = (name: string, category?: string) => { if (category === 'trank' || category === 'material' || /öl|säure|feuer|gift|wasser/i.test(name)) { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 72% 68%)`; } return TONE[category ?? ''] ?? '#dcc39c'; };
/** Wooden shelves with the goods on them. The same shelves for the game master, the beamer and the phones. */
export function Shelf({ wares, picked, onPick, mine }: { wares: ShelfWare[]; picked?: Id | null; onPick?: (w: ShelfWare) => void; mine?: Id[] }) {
  return <ul className="hd-regal">{wares.map((w) => { const I = iconOf(w.name, w.category ? { category: w.category as any } : undefined), body = <><span className="hd-ding" style={{ '--farbe': toneOf(w.name, w.category), '--schein': w.glow } as CSSProperties}><I aria-hidden />{w.qty > 1 && <i>{w.qty}</i>}{w.hidden && <Hidden className="hd-verdeckt" aria-label="unter dem Ladentisch" />}</span><span className="hd-name">{w.name}</span><span className="hd-preis">{priceText(w.price)}</span>{!!w.wanted?.length && <span className="hd-hand"><Hand aria-hidden />{w.wanted.join(', ')}</span>}</>;
    return <li key={w.id} className={`${w.qty ? '' : 'leer'}${mine?.includes(w.id) ? ' meins' : ''}`}>{onPick ? <button type="button" aria-pressed={picked === w.id || !!mine?.includes(w.id)} aria-label={`${w.name}, ${priceText(w.price)}${w.qty ? '' : ', ausverkauft'}`} onClick={() => onPick(w)}>{body}</button> : <div>{body}</div>}</li>; })}</ul>;
}
/** The podium: what is being sold, the bid and the hammer. */
export function Podium({ a, children, me }: { a: NonNullable<PublicShop['auction']>; children?: ReactNode; me?: Id | null }) {
  const I = iconOf(a.name, a.category ? { category: a.category as any } : undefined);
  return <div className="hd-podium" data-ruf={a.call}><div className="hd-los" style={{ '--farbe': toneOf(a.name, a.category) } as CSSProperties}><I aria-hidden /></div><div className="hd-gebot"><h2>{a.name}</h2><strong>{a.by ? priceText(a.bid) : `ab ${priceText(a.next)}`}</strong><p>{a.by ? (me && a.by.heroId === me ? 'Das ist dein Gebot' : `Gebot von ${a.by.name}`) : a.call >= 3 ? 'Niemand hat geboten' : 'Noch kein Gebot'}</p>
    <div className="hd-rufe" role="status">{[1, 2, 3].map((n) => <span key={n} className={a.call >= n ? 'an' : ''}>{CALLS[n]}</span>)}</div>{children}</div></div>;
}
/** The shop on the stage. `onWish` and `onBid` exist on a phone, the beamer only shows. */
export function Theke({ shop, heroId, money, onWish, onBid }: { shop: PublicShop; heroId?: Id | null; money?: number; onWish?: (id: Id) => void; onBid?: (n: number) => void }) {
  // the big screen shows everything at once: two or three boards, as wide as needed
  const big = !onWish && !onBid && money === undefined, wares = big ? shop.wares.slice(0, 30) : shop.wares, rows = wares.length <= 6 ? 1 : wares.length <= 14 ? 2 : 3;
  const Sign = SIGN[shop.type] ?? SIGN.Gemischtwaren, a = shop.auction, mine = shop.wishes.filter((w) => heroId && w.heroId === heroId).map((w) => w.ware), wanted = (id: Id) => shop.wishes.filter((w) => w.ware === id).map((w) => w.name.split(' ')[0]);
  return <div className={`hd-theke${big ? '' : ' handy'}`} style={{ '--laden': shop.color, '--bretter': rows, '--spalten': Math.max(4, Math.ceil(wares.length / rows)) } as CSSProperties}>
    <header><span className="hd-emblem"><Sign aria-hidden /></span><div><h1>{shop.name}</h1><p>„{shop.greeting}“</p></div>{money !== undefined && <b className="hd-boerse"><Coins aria-hidden />{priceText(money) || '0 GM'}</b>}</header>
    {a ? <Podium a={a} me={heroId}>{onBid && a.call < 3 && <div className="reihe">{[a.next, a.next * 1.25, a.next * 1.5].map((n) => Math.ceil(n * 10) / 10).map((n) => n >= 10 ? Math.ceil(n) : n).filter((n, i, l) => l.indexOf(n) === i).map((n) => <button key={n} type="button" className="knopf haupt" disabled={(money ?? 0) < n || a.by?.heroId === heroId} onClick={() => onBid(n)}>{priceText(n)}</button>)}</div>}{onBid && a.call < 3 && (money ?? 0) < a.next && a.by?.heroId !== heroId && <p>Dafür reicht dein Gold nicht.</p>}</Podium>
      : <>{onWish && <p className="hd-anleitung">Tippe an, was du haben möchtest. Noch einmal tippen legt es zurück.</p>}<Shelf wares={wares.map((w) => ({ ...w, wanted: wanted(w.id) }))} mine={mine} onPick={onWish ? (w) => onWish(w.id) : undefined} /></>}
  </div>;
}
