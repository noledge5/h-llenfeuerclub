import { faceOf } from '@/core/portrait';
import type { CSSProperties } from 'react';
import { useAssetUrl } from '@/core/assets';
import { useEntity } from '@/core/hooks';
import { CONDITIONS } from '@/core/rules';
import type { Combatant, Id } from '@/core/types';
import Skull from '~icons/game-icons/death-skull';
import Hidden from '~icons/lucide/eye-off';
import Crown from '~icons/game-icons/queen-crown';
import { symbolFuer } from './symbole';
import './kampf.css';

const RAHMEN = {
  held: 'M50 4a46 46 0 1 1 0 92a46 46 0 1 1 0-92z',
  gegner: 'M50 3L91 26.500V73.500L50 97L9 73.500V26.500z',
  verbuendet: 'M50 3L92 15V52C92 75 73 90 50 98C27 90 8 75 8 52V15z',
  neutral: 'M50 2L98 50L50 98L2 50z',
};
export const SEITE = { held: 'Heldin oder Held', gegner: 'Gegner', verbuendet: 'Verbündet', neutral: 'Neutral' } as const;
/** Portrait in a frame that tells the side by its shape (circle, hexagon, shield, diamond). The rim shows the hit points. */
export function Medaillon({ entityId, name, side = 'gegner', hp, maxHp, dead, hidden, boss, size = 72, nr, kind, zustaende, bild, art, style }: { entityId?: Id | null; name: string; side?: Combatant['side']; hp?: number; maxHp?: number; dead?: boolean; hidden?: boolean; boss?: boolean; size?: number; nr?: string; kind?: string; /** conditions change the picture: stone, poison, invisible, lying */ bild?: Id | null; /** name of the shape somebody wears */ art?: string; zustaende?: { id: string }[]; style?: CSSProperties }) {
  const e = useEntity(entityId), url = useAssetUrl(art ? bild : faceOf(e));
  const I = art ? symbolFuer(undefined, art, false) : symbolFuer(e, name, kind === 'character' || e?.kind === 'character');
  const p = maxHp ? Math.max(0, Math.min(1, (hp ?? maxHp) / maxHp)) : 1;
  const hat = (id: string) => !dead && !!zustaende?.some((z) => z.id === id);
  return <span data-stein={hat('versteinert') || undefined} data-gift={hat('vergiftet') || undefined} data-weg={hat('unsichtbar') || undefined} data-liegt={hat('liegend') || hat('bewusstlos') || (!dead && !!maxHp && hp === 0) || undefined} className={`med med-${side}${dead ? ' med-tot' : ''}${hidden ? ' med-versteckt' : ''}`} style={{ width: size, height: size, '--p': p, ...style } as CSSProperties} data-stand={p > .5 ? 'gut' : p > .25 ? 'wund' : 'schlecht'}>
    <span className="med-bild">{url ? <img src={url} alt="" /> : <I aria-hidden />}</span>
    <svg viewBox="0 0 100 100" aria-hidden><path d={RAHMEN[side]} className="med-grund" /><path d={RAHMEN[side]} className="med-tp" pathLength={100} strokeDasharray={`${p * 100} 100`} /></svg>
    {nr && <b className="med-nr">{nr}</b>}
    {boss && !dead && <Crown className="med-krone" aria-hidden />}
    {hidden && <Hidden className="med-auge" aria-hidden />}
    {dead && <Skull className="med-schaedel" aria-hidden />}
  </span>;
}
export const nummer = (name: string) => name.match(/ (\d+)$/)?.[1];
export function ZustandPunkte({ c }: { c: Combatant }) {
  if (!c.conditions.length && !c.concentration) return null;
  return <span className="med-punkte">{c.conditions.slice(0, 5).map((z) => { const k = CONDITIONS.find((x) => x.id === z.id); return <i key={z.id} title={k?.name ?? z.id} style={{ background: k?.color ?? 'var(--gold)' }}>{z.rounds ?? ''}</i>; })}{c.concentration && <i title={`Konzentration: ${c.concentration}`} style={{ background: 'var(--arkan)' }}>K</i>}</span>;
}
