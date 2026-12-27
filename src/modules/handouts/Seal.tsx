import { type ComponentType, useId } from 'react';
import Crown from '~icons/game-icons/crown';
import Skull from '~icons/game-icons/skull-crossed-bones';
import Wolf from '~icons/game-icons/wolf-head';
import Dragon from '~icons/game-icons/dragon-head';
import Leaf from '~icons/game-icons/oak-leaf';
import Sun from '~icons/game-icons/sun';
import Moon from '~icons/game-icons/moon';
import Owl from '~icons/game-icons/owl';
import Raven from '~icons/game-icons/raven';
import Rose from '~icons/game-icons/rose';
import Key from '~icons/game-icons/key';
import Swords from '~icons/game-icons/crossed-swords';
import Beer from '~icons/game-icons/beer-stein';
import Scales from '~icons/game-icons/scales';
import Anchor from '~icons/game-icons/anchor';
import Stag from '~icons/game-icons/stag-head';
import Flame from '~icons/game-icons/flame';
import Snake from '~icons/game-icons/snake';

type Icon = ComponentType<any>;
export const SIGILS: { id: string; name: string; icon: Icon }[] = [
  { id: 'krone', name: 'Krone', icon: Crown }, { id: 'wolf', name: 'Wolf', icon: Wolf }, { id: 'drache', name: 'Drache', icon: Dragon }, { id: 'rabe', name: 'Rabe', icon: Raven }, { id: 'eule', name: 'Eule', icon: Owl }, { id: 'hirsch', name: 'Hirsch', icon: Stag },
  { id: 'schlange', name: 'Schlange', icon: Snake }, { id: 'eiche', name: 'Eichenblatt', icon: Leaf }, { id: 'rose', name: 'Rose', icon: Rose }, { id: 'sonne', name: 'Sonne', icon: Sun }, { id: 'mond', name: 'Mond', icon: Moon }, { id: 'flamme', name: 'Flamme', icon: Flame },
  { id: 'schwerter', name: 'Schwerter', icon: Swords }, { id: 'schluessel', name: 'Schlüssel', icon: Key }, { id: 'waage', name: 'Waage', icon: Scales }, { id: 'anker', name: 'Anker', icon: Anchor }, { id: 'krug', name: 'Krug', icon: Beer }, { id: 'schaedel', name: 'Schädel', icon: Skull },
];
export const WAX: { id: string; name: string; color: string }[] = [{ id: 'rot', name: 'Rot', color: '#a3161c' }, { id: 'gruen', name: 'Grün', color: '#1f6b3c' }, { id: 'blau', name: 'Blau', color: '#24468f' }, { id: 'violett', name: 'Violett', color: '#5a2a86' }, { id: 'schwarz', name: 'Schwarz', color: '#2a2530' }, { id: 'gold', name: 'Gold', color: '#a8781c' }];

/** Outline of poured wax, always the same for the same seed. */
function blob(seed: number) {
  const n = 14, pts = Array.from({ length: n }, (_, i) => { const x = Math.sin(seed * 9.1 + i * 57.3) * 4375.3, r = 49 + (x - Math.floor(x)) * 9, a = (i / n) * Math.PI * 2; return [60 + Math.cos(a) * r, 60 + Math.sin(a) * r]; });
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  return `M${m0}${pts.map((p, i) => `Q${p} ${mid(p, pts[(i + 1) % n])}`).join('')}Z`;
}
/** Wax seal. `sigil` is an id from SIGILS or up to two letters. */
export function Seal({ sigil, color = 'rot', size = 104, seed = 3 }: { sigil: string; color?: string; size?: number; seed?: number }) {
  const id = useId().replace(/[^a-z0-9]/gi, ''), I = SIGILS.find((s) => s.id === sigil)?.icon, wax = WAX.find((w) => w.id === color)?.color ?? color;
  const Mark = ({ fill, o, dx }: { fill: string; o: number; dx: number }) => (I ? <I x={34 + dx} y={34 + dx} width={52} height={52} style={{ color: fill, opacity: o }} /> : <text x={60 + dx} y={77 + dx} textAnchor="middle" fontFamily="'Grenze Gotisch Variable','Grenze Gotisch',Georgia,serif" fontSize={sigil.length > 1 ? 42 : 52} fontWeight="600" fill={fill} opacity={o}>{sigil.slice(0, 2)}</text>);
  return <svg className="ho-siegel" viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={`Siegel: ${SIGILS.find((s) => s.id === sigil)?.name ?? sigil}`}>
    <defs>
      <filter id={`w${id}`} x="-15%" y="-15%" width="130%" height="135%"><feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b" /><feSpecularLighting in="b" surfaceScale="6" specularConstant=".85" specularExponent="22" lightingColor="#fff" result="s"><fePointLight x="28" y="6" z="70" /></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s" /><feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="s" /></feMerge></filter>
      <radialGradient id={`g${id}`} cx="42%" cy="36%" r="70%"><stop offset="0" stopColor={`color-mix(in srgb, ${wax} 78%, #fff)`} /><stop offset=".55" stopColor={wax} /><stop offset="1" stopColor={`color-mix(in srgb, ${wax} 55%, #000)`} /></radialGradient>
    </defs>
    <ellipse cx="62" cy="66" rx="54" ry="52" fill="#1a0a04" opacity=".38" style={{ filter: 'blur(3px)' }} />
    <path d={blob(seed)} fill={`url(#g${id})`} filter={`url(#w${id})`} />
    <circle cx="60" cy="60" r="37" fill={`color-mix(in srgb, ${wax} 80%, #000)`} opacity=".55" />
    <circle cx="60" cy="60" r="37" fill="none" stroke="#000" strokeOpacity=".38" strokeWidth="2.4" /><circle cx="61" cy="61.4" r="38.4" fill="none" stroke="#fff" strokeOpacity=".26" strokeWidth="1.5" />
    <Mark fill="#000" o={0.45} dx={-1.2} /><Mark fill="#fff" o={0.3} dx={1.1} /><Mark fill={`color-mix(in srgb, ${wax} 88%, #fff)`} o={1} dx={0} />
  </svg>;
}
