import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '@/core/assets';
import { conditionName } from '@/core/rules';
import type { Id } from '@/core/types';
import type { PublicCombat } from '@/core/visibility';
import { inCopper } from '@/modules/handel/markt';
import type { Move } from '@/modules/raetsel/moves';
import { IconButton } from '@/ui';
import Locate from '~icons/lucide/locate-fixed';
import Whole from '~icons/lucide/maximize';
import { Buehne, GameBoard, MapView, PuzzleBoard, Theke } from '../Buehne';
import type { Teile } from '../typen';
import { type Bitte, meter } from './teile';

/** Pictures arrive over the network a moment after the map does. */
const laden = async (id: Id) => { for (let i = 0; i < 80; i++) { const u = await assetUrl(id); if (u) return u; await new Promise((r) => setTimeout(r, 250)); } return undefined; };
/** Cells across the screen when the map looks at one's own figure: big enough to grab it. */
const NAH = 9;

/** The order of the fight in letters a hand can read: one row to swipe, the one who acts in view. */
export function Zugfolge({ combat }: { combat: PublicCombat }) {
  const box = useRef<HTMLOListElement>(null), akt = combat.order.findIndex((c) => c.active);
  useEffect(() => { const l = box.current, x = l?.querySelector<HTMLElement>('[aria-current]'); if (l && x) l.scrollTo({ left: x.offsetLeft - l.clientWidth / 2 + x.clientWidth / 2, behavior: 'smooth' }); }, [akt, combat.round]);
  return <ol className="rd-folge" ref={box} aria-label="Reihenfolge im Kampf">{combat.order.filter((c) => c.state !== 'besiegt' || c.hero).map((c) => <li key={c.id} className={`ist-${c.side}`} aria-current={c.active || undefined}><b>{c.name}</b><small>{c.conditions.length ? c.conditions.slice(0, 2).map(conditionName).join(', ') : c.hero ? `${c.hp} von ${c.maxHp} TP` : c.state}</small></li>)}</ol>;
}

export function Szene({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const v = teile.buehne, k = teile.karte, cid = teile.runde!.du.characterId, table = useRef<any>(null), [bereit, setBereit] = useState(false);
  // a move that was refused comes back as the same data in a new object, so the figure jumps back
  const data = useMemo(() => k?.karte.data, [k]), max = k?.zug?.max ?? 0, folge = k?.zuege ?? [], weit = Math.max(max, ...folge.map((z) => z.max)), jede = Object.fromEntries([...(k?.zug ? [k.zug] : []), ...folge].map((z) => [z.tokenId, z.max])), jedeKey = JSON.stringify(jede), combat = v?.combat, unit = data?.grid.unit || 1.5;
  const sicht = useMemo(() => v && { ...v, combat: null, roll: null }, [v]), ich = data?.tokens.find((t) => cid && t.entityId === cid), dran = !!teile.kampf?.dran;
  const zuMir = () => { const t = table.current; if (t && ich) t.look(ich.x, ich.y, Math.max(24, Math.min(t.W, t.H) / NAH)); };
  useEffect(() => { table.current?.setSpeed(max, jede); }, [max, jedeKey]);
  // first look and every own turn: go where one's own figure stands
  useEffect(() => { if (!bereit || !ich) return; const t = setTimeout(zuMir, 350); return () => clearTimeout(t); }, [bereit, k?.id, ich?.id, dran]);
  if (!v || !sicht) return null;
  if (v.mode === 'raetsel' && v.puzzle && PuzzleBoard) {
    const p = v.puzzle, darf = teile.runde!.du.rechte.raetseln;
    return <main className="rd-seite"><header className="rd-ratekopf"><h1>{p.name}</h1>{p.intro && !p.solved && <p>{p.intro}</p>}{!darf && !p.solved && <p className="rd-zuschauen">Du schaust gerade zu. Sag den anderen, was dir auffällt.</p>}</header>
      <Suspense fallback={null}><PuzzleBoard key={p.id} puzzle={p} move={darf ? (zug: Move) => bitte({ a: 'raetsel', id: p.id, zug }) : undefined} /></Suspense></main>;
  }
  if (v.mode === 'spiel' && v.game && GameBoard) {
    const g = v.game, darf = teile.runde!.du.rechte.spielen;
    return <main className="rd-seite rd-schaenke">{!darf && g.me && !g.over && <p className="rd-zuschauen">Gerade spielt die Spielleitung für dich.</p>}<Suspense fallback={null}><GameBoard key={g.id} view={g} rules move={darf && g.me ? (zug: unknown) => bitte({ a: 'spiel', id: g.id, zug }) : undefined} /></Suspense></main>;
  }
  if (v.mode === 'laden' && v.shop && Theke) {
    const darf = teile.runde!.du.rechte.handeln && !!cid, id = v.shop.id, geld = teile.bogen ? inCopper(teile.bogen.data.coins) / 100 : undefined;
    return <main className="rd-seite"><Suspense fallback={null}><Theke shop={v.shop} heroId={cid} money={geld} onWish={darf ? (ware: Id) => bitte({ a: 'kauf', id, ware }) : undefined} onBid={darf ? (betrag: number) => bitte({ a: 'gebot', id, betrag }) : undefined} /></Suspense>{!darf && <p className="rd-zuschauen">{cid ? 'Du schaust dich gerade nur um.' : 'Wähle zuerst deine Figur, dann kannst du einkaufen.'}</p>}</main>;
  }
  if (v.mode !== 'karte' || !k || !data || !MapView) return <main className="rd-seite voll">{combat && <Zugfolge combat={combat} />}<div className="rd-bild"><Buehne view={sicht} /></div></main>;
  const fuss = max <= 0 && weit > 0 ? `Zieh ${folge.filter((z) => z.max > 0).map((z) => data.tokens.find((t) => t.id === z.tokenId)?.name).filter(Boolean).slice(0, 3).join(', ')}` : max > 0 ? `Zieh deine Figur, bis zu ${meter(max * unit)}` : k.zug?.grund;
  return <main className="rd-seite voll">{combat && <Zugfolge combat={combat} />}
    <div className="rd-bild"><Buehne view={sicht} karte={<Suspense fallback={null}><MapView key={k.id} mapId={k.id} role="spieler" characterId={weit > 0 ? cid : null} data={data} loadAsset={laden} camera={null} interactive activeTokenId={combat?.order.find((c) => c.active)?.tokenId ?? null}
      onTokenMove={(tokenId: Id, x: number, y: number) => bitte({ a: 'zug', mapId: k.id, tokenId, x, y })} events={{ ping: (x: number, y: number) => bitte({ a: 'ping', mapId: k.id, x, y }) }} onReady={(t: any) => { table.current = t; setBereit(!!t); t?.setSpeed(max, jede); }} /></Suspense>} />
      <div className="rd-blick">{ich && <IconButton icon={Locate} variant="normal" label="Zu meiner Figur" onClick={zuMir} />}<IconButton icon={Whole} variant="normal" label="Ganze Karte" onClick={() => table.current?.fit()} /></div></div>
    {(k.zug || weit > 0) && fuss && <p className="rd-kartenfuss">{fuss}</p>}
  </main>;
}
