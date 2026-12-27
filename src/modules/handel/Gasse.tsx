import type { ComponentType } from 'react';
import Bag from '~icons/game-icons/knapsack';
import Anvil from '~icons/game-icons/anvil-impact';
import Flask from '~icons/game-icons/round-bottom-flask';
import Magic from '~icons/game-icons/crystal-ball';
import Herbs from '~icons/game-icons/herbs-bundle';
import Needle from '~icons/game-icons/sewing-needle';
import Horse from '~icons/game-icons/horse-head';
import Ring from '~icons/game-icons/diamond-ring';
import Book from '~icons/game-icons/book-cover';
import Mask from '~icons/game-icons/domino-mask';
import Gavel from '~icons/game-icons/gavel';
import Wagon from '~icons/game-icons/old-wagon';
import { iconOf } from '@/modules/gegenstaende/icons';
import type { ShopData } from './markt';
import { typeOf } from './markt';

export const SIGN: Record<string, ComponentType<any>> = { Gemischtwaren: Bag, Schmiede: Anvil, Alchemie: Flask, Magisches: Magic, Kräuter: Herbs, Schneiderei: Needle, 'Stall und Fuhrwerk': Horse, Juwelier: Ring, 'Bücher und Karten': Book, Schwarzmarkt: Mask, Auktionshaus: Gavel, 'Fahrendes Volk': Wagon };
const PLASTER = ['#d9c6a0', '#cdb48c', '#dccbb4', '#c9bfa4', '#d3b795'], WOOD = ['#4a2f1d', '#5a3a22', '#3f2a1f'], ROOF = ['#7a3b2c', '#8a4a30', '#5f4238', '#6b4a3a', '#54474a'];
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const Window = ({ x, y, w = 26, h = 34, lit, shutter }: { x: number; y: number; w?: number; h?: number; lit: boolean; shutter?: string }) => <g>
  {shutter && <><path d={`M${x - 11} ${y}h9v${h}h-9z M${x + w + 2} ${y}h9v${h}h-9z`} fill={shutter} /><path d={`M${x - 10} ${y + 7}h7 M${x - 10} ${y + 14}h7 M${x - 10} ${y + 21}h7 M${x + w + 3} ${y + 7}h7 M${x + w + 3} ${y + 14}h7 M${x + w + 3} ${y + 21}h7`} stroke="#0005" strokeWidth="1.5" /></>}
  <rect x={x} y={y} width={w} height={h} fill={lit ? '#ffcf7a' : '#33414f'} stroke="#2a1a10" strokeWidth="3" /><path d={`M${x + w / 2} ${y}v${h} M${x} ${y + h * 0.42}h${w}`} stroke="#2a1a10" strokeWidth="2" />{!lit && <path d={`M${x + 4} ${y + h - 5}L${x + w - 6} ${y + 5}`} stroke="#ffffff2e" strokeWidth="4" />}
</g>;

/** Roofs of the town far behind the street. */
export const Daecher = () => <svg className="hd-daecher" viewBox="0 0 1200 200" preserveAspectRatio="xMidYMax slice" aria-hidden><path d="M0 200V120l40-44 38 44h30V96l30-34 34 34v30h40V70l12-46 12 46v50h44l36-40 40 40h50V90l44-46 42 46v24h36V60h10V36l14-26 14 26v24h10v60h60l34-38 38 38h44V98l36-40 38 40v22h50V76l14-50 14 50v44h46l38-42 36 42h50V94l40-42 40 42v106z" /></svg>;
/** The front of a shop, grown from its id and its trade. */
export function Fassade({ id, data, night }: { id: string; data: ShopData; night: boolean }) {
  const t = typeOf(data), h = hash(id), Sign = SIGN[t.name] ?? Bag, wood = WOOD[h % 3], wall = PLASTER[(h >> 3) % 5], roof = ROOF[(h >> 6) % 5], up = (h >> 9) % 3, top = 92 - up * 12, g = `hd${h.toString(36)}`;
  const show = (data.stock ?? []).filter((w) => !w.hidden && w.qty > 0).slice(0, 4), goods = show.map((w) => iconOf(w.name));
  const sign = <g className="hd-schild"><path d="M178 158h36" stroke="#191316" strokeWidth="4" /><path d="M184 158v8 M208 158v8" stroke="#191316" strokeWidth="2" /><circle cx="196" cy="185" r="20" fill="#2b1c12" stroke="#d9ad5b" strokeWidth="3" /><Sign x={183} y={172} width={26} height={26} color="#f3d28b" /></g>;
  const lamp = (x: number, y: number) => <g>{night && <circle cx={x} cy={y} r="42" fill={`url(#${g}l)`} />}<path d={`M${x - 5} ${y - 7}h10l2 13h-14z`} fill={night ? '#ffdf9a' : '#8b8672'} stroke="#191316" strokeWidth="2" /><path d={`M${x} ${y - 13}v6`} stroke="#191316" strokeWidth="2" /></g>;
  const defs = <defs>
    <radialGradient id={`${g}l`}><stop offset="0" stopColor="#ffc768" stopOpacity=".75" /><stop offset="1" stopColor="#ff9b3d" stopOpacity="0" /></radialGradient>
    <linearGradient id={`${g}s`} x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".34" /><stop offset=".25" stopColor="#000" stopOpacity="0" /><stop offset=".8" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></linearGradient>
    <pattern id={`${g}d`} width="16" height="12" patternUnits="userSpaceOnUse"><rect width="16" height="12" fill={roof} /><path d="M0 0a8 9 0 0 0 16 0 M-8 6a8 9 0 0 0 16 0 M8 6a8 9 0 0 0 16 0" fill="none" stroke="#0004" strokeWidth="1.6" /></pattern>
    <pattern id={`${g}m`} width="26" height="16" patternUnits="userSpaceOnUse"><rect width="26" height="16" fill="#7d7468" /><path d="M0 8h26 M0 0h26 M9 0v8 M21 8v8" stroke="#4d463e" strokeWidth="1.6" /></pattern>
  </defs>;
  const pane = <><rect x="40" y="206" width="88" height="54" fill={night ? '#e09a44' : '#46382c'} stroke={wood} strokeWidth="5" /><rect x="42" y="238" width="84" height="4" fill={wood} />{goods.map((I, i) => <I key={i} x={46 + i * 20} y={215} width={20} height={20} color={night ? '#2b1608' : '#f0cf8d'} />)}{goods.slice(0, 3).map((I, i) => <I key={`u${i}`} x={52 + i * 24} y={243} width={14} height={14} color={night ? '#3a1f0c' : '#c9a468'} />)}</>;
  if (t.name === 'Fahrendes Volk') return <svg viewBox="0 -36 240 336" className="hd-haus" aria-hidden>{defs}
    <path d="M36 128q84-62 168 0v104H36z" fill={t.color} /><path d="M36 128q84-62 168 0v14q-84-58-168 0z" fill="#f0d9a8" /><path d="M36 128q84-62 168 0v104H36z" fill={`url(#${g}s)`} /><path d="M30 226h180v14H30z" fill={wood} /><path d="M50 156h70v58H50z" fill={night ? '#e39b45' : '#3d2b20'} stroke="#f0d9a8" strokeWidth="4" />
    {goods.map((I, i) => <I key={i} x={55 + (i % 2) * 32} y={160 + Math.floor(i / 2) * 26} width={26} height={26} color={night ? '#2b1608' : '#f0cf8d'} />)}<path d="M138 152h44v74h-44z" fill="#6b3a24" stroke="#f0d9a8" strokeWidth="4" /><circle cx="174" cy="192" r="3" fill="#f0d9a8" />
    {[72, 168].map((x) => <g key={x}><circle cx={x} cy="252" r="28" fill="none" stroke="#3a2415" strokeWidth="8" /><circle cx={x} cy="252" r="28" fill="none" stroke="#c98b45" strokeWidth="2" /><path d={`M${x - 26} 252h52 M${x} 226v52 M${x - 18} 234l36 36 M${x + 18} 234l-36 36`} stroke="#5a3a22" strokeWidth="4" /><circle cx={x} cy="252" r="6" fill="#c98b45" /></g>)}{lamp(128, 176)}{sign}</svg>;
  if (t.name === 'Auktionshaus') return <svg viewBox="0 -36 240 336" className="hd-haus" aria-hidden>{defs}
    <path d="M20 118L120 62l100 56z" fill="#cbbd9c" stroke="#8f8061" strokeWidth="4" /><path d="M50 108l70-38 70 38z" fill="#a8976f" /><Sign x={102} y={78} width={36} height={30} color="#5a4a2c" /><rect x="22" y="118" width="196" height="16" fill="#d9cba9" /><rect x="34" y="134" width="172" height="130" fill={night ? '#5b3b1c' : '#6f6148'} /><rect x="94" y="164" width="52" height="100" fill={night ? '#ffc870' : '#38291c'} stroke="#d9ad5b" strokeWidth="4" /><path d="M120 164v100" stroke="#d9ad5b" strokeWidth="2" />
    {[34, 66, 152, 184].map((x) => <g key={x}><rect x={x} y="140" width="22" height="118" fill="#e0d3b4" /><path d={`M${x + 6} 142v114 M${x + 11} 142v114 M${x + 16} 142v114`} stroke="#a89a78" strokeWidth="1.6" /><rect x={x - 4} y="134" width="30" height="8" fill="#eee2c5" /><rect x={x - 4} y="256" width="30" height="8" fill="#eee2c5" /></g>)}<path d="M14 264h212v10H14z M6 274h228v10H6z" fill="#b9ab8a" />{lamp(82, 176)}{lamp(158, 176)}</svg>;
  if (t.black) return <svg viewBox="0 -36 240 336" className="hd-haus" aria-hidden>{defs}
    <rect x="20" y="70" width="200" height="214" fill={`url(#${g}m)`} /><rect x="20" y="70" width="200" height="214" fill="#151021" opacity=".58" /><path d="M20 70l24-16h152l24 16z" fill="#2b2233" /><path d="M66 284V164a54 54 0 0 1 108 0v120z" fill="#0c0812" stroke="#4d4354" strokeWidth="8" /><path d="M72 284V168q14 22 6 58t8 58z M168 284V168q-14 22-6 58t-8 58z" fill={t.color} /><circle cx="110" cy="208" r="3" fill="#ffce6b" /><circle cx="124" cy="208" r="3" fill="#ffce6b" />
    <Window x={38} y={96} lit={false} /><Window x={176} y={96} lit={night} /><Sign x={106} y={122} width={28} height={28} color="#b8a6c9" />{lamp(120, 246)}</svg>;
  return <svg viewBox="0 -36 240 336" className="hd-haus" aria-hidden>{defs}
    <rect x="164" y={top - 60} width="18" height="54" fill={`url(#${g}m)`} />{night && <path className="hd-rauch" d={`M173 ${top - 64}q-12-14 2-26t0-26`} fill="none" stroke="#d8cfe0" strokeOpacity=".3" strokeWidth="7" strokeLinecap="round" />}
    <path d={`M120 ${top - 74}L222 ${top + 22}H18z`} fill={`url(#${g}d)`} stroke={wood} strokeWidth="5" strokeLinejoin="round" /><path d={`M120 ${top - 44}L168 ${top + 20}H72z`} fill={wall} stroke={wood} strokeWidth="5" /><Window x={108} y={top - 14} w={24} h={26} lit={night && up !== 1} />
    <rect x="28" y={top + 20} width="184" height={174 - top} fill={wall} /><g stroke={wood} strokeWidth="7" fill="none"><path d={`M31 ${top + 20}V194 M209 ${top + 20}V194 M28 ${top + 23}h184 M28 191h184 M120 ${top + 23}V191`} />{h % 2 ? <path d={`M34 188L64 ${top + 26} M206 188L176 ${top + 26}`} /> : <path d={`M34 ${top + 26}L56 188 M206 ${top + 26}L184 188`} />}</g>
    <Window x={70} y={134 - up * 5} lit={night} shutter={t.color} /><Window x={144} y={134 - up * 5} lit={night && h % 3 > 0} shutter={t.color} />
    <rect x="24" y="192" width="192" height="92" fill={`url(#${g}m)`} />{pane}<path d="M148 284v-58a24 24 0 0 1 48 0v58z" fill="#50301c" stroke={wood} strokeWidth="5" /><path d="M164 208v76 M180 208v76" stroke="#0004" strokeWidth="2" /><circle cx="186" cy="250" r="3.4" fill="#d9ad5b" />
    <path d="M26 190h116l12 24H14z" fill="#ead8b0" />{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${26 + i * 23} 190h11.5l${(i - 2) * 1.6 + 1} 24h-12z`} fill={t.color} />)}<path d="M14 214q7 11 14 0t14 0 14 0 14 0 14 0 14 0 14 0 14 0 14 0 14 0" fill="#ead8b0" stroke={t.color} strokeWidth="2" />
    <rect x="24" y={top + 20} width="192" height={264 - top} fill={`url(#${g}s)`} />{night && <rect x="24" y={top + 20} width="192" height={264 - top} fill="#140c2c" opacity=".36" />}{lamp(136, 176)}{sign}</svg>;
}
