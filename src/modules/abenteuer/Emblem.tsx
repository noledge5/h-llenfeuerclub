import { useId } from 'react';
import { useAssetUrl } from '@/core/assets';
import type { IconType } from '@/core/registry';
import type { Id, SceneType } from '@/core/types';
import Curtain from '~icons/game-icons/theater-curtains';
import Swords from '~icons/game-icons/crossed-swords';
import Storm from '~icons/game-icons/lightning-storm';
import Talk from '~icons/game-icons/conversation';
import Cross from '~icons/game-icons/crossroad';
import Laurel from '~icons/game-icons/laurel-crown';
import { TYPE_NAMES, type SceneState } from './logic';

const ring = (n: number, a: number, b: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, t = (i / n) * Math.PI - Math.PI / 2; return `${(50 + r * Math.cos(t)).toFixed(1)} ${(50 + r * Math.sin(t)).toFixed(1)}`; }).join('L')}Z`;
const seal = (n: number) => { const p = (i: number, r: number) => { const t = (i / n) * Math.PI * 2 - Math.PI / 2; return `${(50 + r * Math.cos(t)).toFixed(1)} ${(50 + r * Math.sin(t)).toFixed(1)}`; }; return `M${p(0, 42)}${Array.from({ length: n }, (_, i) => `Q${p(i + 0.5, 56)} ${p(i + 1, 42)}`).join('')}Z`; };

/** Every type has its own shape, colour and sign. */
export const TYPES: Record<SceneType, { name: string; color: string; icon: IconType; path: string; hint: string }> = {
  szene: { name: TYPE_NAMES.szene, color: 'var(--amethyst)', icon: Curtain, path: 'M50 4a46 46 0 1 1-.1 0z', hint: 'Ort, Stimmung, Erkundung' },
  begegnung: { name: TYPE_NAMES.begegnung, color: 'var(--blut)', icon: Swords, path: 'M50 3L91 15V50C91 74 73 90 50 98C27 90 9 74 9 50V15Z', hint: 'Kampf oder Gefahr' },
  ereignis: { name: TYPE_NAMES.ereignis, color: 'var(--glut)', icon: Storm, path: ring(10, 48, 38), hint: 'Kommt von selbst' },
  dialog: { name: TYPE_NAMES.dialog, color: 'var(--gruenspan)', icon: Talk, path: 'M50 5C77 5 97 23 97 46S77 87 50 87C45 87 40 86.400 35.500 85L15 98L20.500 78C10 70 3 59 3 46C3 23 23 5 50 5Z', hint: 'Gespräch, Verhandlung' },
  entscheidung: { name: TYPE_NAMES.entscheidung, color: 'var(--gold)', icon: Cross, path: 'M50 1L99 50L50 99L1 50Z', hint: 'Die Gruppe wählt den Weg' },
  ende: { name: TYPE_NAMES.ende, color: 'var(--glut-hell)', icon: Laurel, path: seal(12), hint: 'Ein möglicher Schluss' },
};
export const TYPE_LIST = Object.keys(TYPES) as SceneType[];
export const STATE_NAMES: Record<SceneState, string> = { offen: 'offen', laeuft: 'läuft', erledigt: 'erledigt' };

export function Emblem({ type, state = 'offen', image, size = 96, title }: { type: SceneType; state?: SceneState; image?: Id; size?: number; title?: string }) {
  const t = TYPES[type] ?? TYPES.szene, I = t.icon, url = useAssetUrl(image), id = useId();
  return <span className="ab-emblem" data-stand={state} data-art={type} style={{ width: size, height: size, '--art': t.color } as React.CSSProperties} title={title}>
    <svg viewBox="-8 -8 116 116" aria-hidden>
      <defs><radialGradient id={`g${id}`} cx="50%" cy="32%" r="75%"><stop offset="0" stopColor="color-mix(in srgb, var(--art) 46%, var(--nacht-2))" /><stop offset="1" stopColor="var(--nacht-0)" /></radialGradient><clipPath id={`c${id}`}><path d={t.path} /></clipPath></defs>
      {state === 'laeuft' && <circle className="ab-puls" cx="50" cy="50" r="54" />}
      <path className="ab-form" d={t.path} fill={`url(#g${id})`} />
      {url && <image href={url} x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clipPath={`url(#c${id})`} />}
      <path className="ab-rand" d={t.path} />
      <path className="ab-rand innen" d={t.path} transform="translate(50 50) scale(.88) translate(-50 -50)" />
    </svg>
    {!url && <I aria-hidden className="ab-zeichen" />}
    {url && size >= 60 && <span className="ab-klein"><I aria-hidden /></span>}
  </span>;
}
