import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '@/core/db';
import type { Entity, Id, MapData, Token } from '@/core/types';
import { combatForPlayers, mapForPlayers } from '@/core/visibility';
import { showOnly } from '@/modules/effekte/fx';
import type { Tisch } from '@/modules/spieltisch/tisch';
import { tokenPicture } from '@/modules/spieltisch/bild';
import * as F from './film';
import { type Fertigfilm, useFilm } from './filmTaten';
import { Medaillon, nummer } from './Medaillon';
import './film.css';

const MapView = lazy(() => import('@/modules/spieltisch/MapView'));

/** Runs the clock. Returns how many steps have happened; the picture changes only then. */
export function useLauf(plan: F.Plan, steuer: F.Steuer, onZeit?: (ms: number) => void, onEnde?: () => void): number {
  const [n, setN] = useState(() => F.standBei(plan, F.ortBei(steuer, Date.now(), plan.ende))), cb = useRef({ onZeit, onEnde }); cb.current = { onZeit, onEnde };
  useEffect(() => {
    let raf = 0;
    const tick = () => { const ms = F.ortBei(steuer, Date.now(), plan.ende); setN(F.standBei(plan, ms)); cb.current.onZeit?.(ms); if (!steuer.an) return; if (ms >= plan.ende) cb.current.onEnde?.(); else raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, [plan, steuer]);
  return n;
}

/** One figure of the film in the shape both views need. Players get only what they could see. */
export interface Zeig { id: Id; name: string; side: Token['side']; kind?: string; entityId?: Id | null; tokenId?: Id | null; hp?: number; maxHp?: number; wort?: string; weg?: boolean; tot?: boolean; hidden?: boolean; boss?: boolean; conditions: { id: any }[]; gestalt?: { name: string; image?: Id | null } }
export function werIstDa(b: F.Bild, offen: boolean): { reihe: Zeig[]; dran: Id | null } {
  if (offen) { const p = combatForPlayers({ id: 'film', data: F.standZu(b) } as Entity<'combat'>)!; return { dran: p.activeId, reihe: p.order.map((c) => { const r = b.wer.find((x) => x.id === c.id); return { id: c.id, name: c.name, side: c.side, kind: c.hero ? 'character' : undefined, entityId: c.entityId, tokenId: c.tokenId, hp: c.hp, maxHp: c.maxHp, wort: c.state, tot: c.state === 'besiegt' && (!c.hero || !!r?.dead), weg: !!r?.fled, conditions: c.conditions.map((id) => ({ id })), gestalt: c.hero ? r?.gestalt : undefined }; }) }; }
  return { dran: b.dran, reihe: b.wer.map((c) => ({ id: c.id, name: c.name, side: c.side, kind: c.kind, entityId: c.entityId, tokenId: c.tokenId, hp: c.hp, maxHp: c.maxHp, tot: !!c.dead, weg: !!c.fled, hidden: !!c.hidden, boss: !!c.boss, conditions: (c.conditions ?? []).map((id: string) => ({ id })), gestalt: c.gestalt })) };
}

export interface LeinwandProps { f: Fertigfilm; plan: F.Plan; steuer: F.Steuer; /** players are watching */ offen?: boolean; raum?: boolean; folgen?: boolean; arena?: boolean; ton?: boolean; onZeit?: (ms: number) => void; onEnde?: () => void; onStand?: (n: number) => void }
/** The film itself: map or arena, the one whose turn it is, rolls, hits and one line of text. */
export function Leinwand({ f, plan, steuer, offen = false, raum, folgen = true, arena, ton, onZeit, onEnde, onStand }: LeinwandProps) {
  const n = useLauf(plan, steuer, onZeit, onEnde), b = f.bilder[n], schritt = n > 0 ? f.film.schritte[n - 1] : undefined, mapId = `film:${f.film.combatId}${offen ? ':offen' : ''}`;
  const { reihe, dran } = useMemo(() => werIstDa(b, offen), [b, offen]), sieht = useMemo(() => (offen ? new Set(reihe.map((c) => c.id)) : undefined), [offen, reihe]);
  const tisch = useRef<Tisch | null>(null), [bereit, setBereit] = useState(0), karte = !arena && !!f.kulisse && f.bilder[0].figuren.length + b.figuren.length > 0;
  useEffect(() => onStand?.(n), [n]);

  // pictures of figures that borrow them from their entry
  const leihen = useMemo(() => { const m = new Map<string, { figureId: Id | null; entityId: Id | null }>(); for (const p of f.bilder) for (const t of p.figuren) if (!t.image && (t.figureId || t.entityId)) m.set(`${t.figureId ?? ''}:${t.entityId ?? ''}`, { figureId: t.figureId ?? null, entityId: t.entityId ?? null }); return [...m]; }, [f.bilder]);
  const geliehen = useLiveQuery(async () => new Map(await Promise.all(leihen.map(async ([k, t]) => [k, await tokenPicture({ image: null, ...t })] as const))), [leihen]);

  // the way of a figure that went around a corner: point by point
  const strecke = schritt?.weg, lang = strecke ? Math.max(...Object.values(strecke).map((p) => p.length)) : 0, [punkt, setPunkt] = useState(0);
  useEffect(() => {
    setPunkt(1); if (lang < 3 || !steuer.an) { setPunkt(lang); return; }
    const t = setInterval(() => setPunkt((p) => { if (p >= lang - 1) clearInterval(t); return p + 1; }), Math.max(60, (plan.zeit[n] - plan.zeit[n - 1]) * 0.85 / (lang - 1) / steuer.tempo)); return () => clearInterval(t);
  }, [n, lang]);
  const daten = useMemo<MapData | undefined>(() => {
    if (!karte || !f.kulisse) return undefined;
    const figuren = b.figuren.map((t) => { const p = strecke?.[t.id], q = p && p[Math.min(p.length - 1, Math.max(0, punkt))], image = t.image ?? (raum ? undefined : geliehen?.get(`${t.figureId ?? ''}:${t.entityId ?? ''}`)); return { ...t, ...(q ? { x: q[0], y: q[1] } : {}), ...(image ? { image } : {}) }; });
    const m = F.karteZu(f.kulisse, { ...b, figuren }); return offen ? mapForPlayers(m) : m;
  }, [karte, f.kulisse, b, strecke, punkt, geliehen, raum, offen]);
  const sicht = useRef(daten); sicht.current = daten;

  // what happens on the way from one picture to the next. A jump on the time line stays silent.
  const vor = useRef(n), [blitz, setBlitz] = useState<{ key: number; t: F.Treffer[] } | null>(null);
  useEffect(() => {
    const alt = vor.current; vor.current = n; if (!steuer.an || n <= alt || n - alt > 4) return;
    for (let i = alt; i < n; i++) {
      const s = f.film.schritte[i], bild = f.bilder[i + 1]; if (steuer.kurz && plan.zeit[i + 1] === plan.zeit[i]) continue;
      const treffer = (s.t ?? []).filter((t) => !sieht || (!!t.id && sieht.has(t.id))); if (treffer.length) setBlitz({ key: i, t: treffer });
      const da = (id?: Id | null) => !!id && (!offen || !!sicht.current?.tokens.some((k) => k.id === id));
      for (const t of treffer) if (da(t.tokenId)) { const hp = bild.wer.find((c) => c.id === t.id), p = { mapId, tokenId: t.tokenId, name: t.name, amount: t.n ?? 0, type: t.typ, crit: t.krit, hp: hp?.hp ?? 0, maxHp: hp?.maxHp ?? 1, side: t.seite, boss: t.boss }; showOnly(t.art === 'schaden' ? 'creature.damaged' : t.art === 'heilung' ? 'creature.healed' : 'creature.defeated', p); }
      if (s.fx && karte && (!offen || [s.fx.from, s.fx.to].some((q) => q && sicht.current?.tokens.some((k) => Math.hypot(k.x - q[0], k.y - q[1]) < k.size)))) showOnly('fx.play', { ...s.fx, mapId });
      if (ton) void import('@/modules/klang/reactions').then(({ klangZu }) => {
        if (s.fx) void klangZu('effekt', { effect: s.fx.effect }); if (s.w?.krit && !s.w.geheim) void klangZu('krit', { gut: s.w.krit === 'treffer' });
        for (const t of s.t ?? []) if (t.art === 'schaden' && t.n) { const c = bild.wer.find((x) => x.id === t.id); void klangZu('schaden', { typ: t.typ, krit: t.krit, staerke: t.n / Math.max(1, c?.maxHp ?? 20) }); } else if (t.art === 'tod') void klangZu('tod', { held: t.seite === 'held', boss: t.boss });
      });
    }
  }, [n]);
  useEffect(() => { if (blitz && n <= blitz.key) setBlitz(null); }, [n]);

  // the camera looks where something happens
  useEffect(() => {
    const t = tisch.current; if (!t || !daten) return; if (!folgen) { t.fit(); return; }
    const ids = [...(schritt?.t ?? []).map((x) => x.tokenId), ...Object.keys(schritt?.d?.figuren?.neu ?? {}), reihe.find((c) => c.id === dran)?.tokenId].filter(Boolean), pts = ids.map((id) => daten.tokens.find((k) => k.id === id)).filter((k): k is Token => !!k);
    if (!pts.length) return; const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), breit = Math.max(...xs) - Math.min(...xs), hoch = Math.max(...ys) - Math.min(...ys), form = t.W / Math.max(1, t.H);
    const zellen = Math.min(daten.w * 1.1, Math.max(raum ? 13 : 15, breit * 1.7, hoch * 1.9 * form)); // no empty space beside the map as long as there is map to show
    const rand = (m: number, sicht: number, ganz: number) => (raum ? m : sicht >= ganz ? ganz / 2 : Math.max(sicht / 2 - 0.4, Math.min(ganz - sicht / 2 + 0.4, m)));
    t.look(rand((Math.max(...xs) + Math.min(...xs)) / 2, zellen, daten.w), rand((Math.max(...ys) + Math.min(...ys)) / 2, zellen / form, daten.h), t.W / zellen);
  }, [n, folgen, bereit, !!daten, raum]);

  const akt = reihe.find((c) => c.id === dran), text = F.satz(schritt, b, sieht), wurf = schritt?.w && !(offen && (schritt.w.geheim || !text)) ? schritt.w : null;
  return <div className={`film-wand${karte ? '' : ' ist-arena'}${offen ? ' offen' : ''}`} data-schritt={n}>
    {karte && daten ? <Suspense fallback={null}><MapView key={`${mapId}${raum ? '3' : '2'}`} mapId={mapId} data={daten} role={offen ? 'spieler' : 'dm'} interactive={false} drei={!!raum} camera={undefined} activeTokenId={akt?.tokenId ?? null} onReady={(t) => { tisch.current = t; if (t) setBereit((x) => x + 1); }} /></Suspense>
      : <Arena reihe={reihe} dran={dran} blitz={blitz} von={schritt?.t?.find((t) => t.art === 'schaden' && !(sieht && b.wer.some((c) => c.name === t.von && !sieht.has(c.id))))?.von} />}
    {n === 0 && <div className="film-titel" key="titel"><span>Rückblick</span><h2>{offen ? 'Der Kampf beginnt' : f.film.name}</h2></div>}
    {!!schritt?.d?.runde && !schritt.t && <div className="film-tafel" key={`r${n}`}><h2>Runde {b.runde}</h2></div>}
    {!!schritt?.d?.fertig && <div className="film-tafel ende" key="ende"><h2>{b.sieg ? 'Sieg!' : 'Der Kampf ist vorbei'}</h2></div>}
    {wurf && <div key={`w${n}`} className={`film-wurf${wurf.krit ? ` ${wurf.krit}` : ''}`}><b>{wurf.total}</b><span>{wurf.label ?? wurf.von}{wurf.krit && <em>{wurf.krit === 'treffer' ? 'Kritisch!' : 'Patzer!'}</em>}</span></div>}
    {text && !wurf && !schritt?.d?.fertig && !(schritt?.d?.runde && !schritt.t) && <p className="film-satz" key={`s${n}`}>{text}</p>}
    {offen && <ol className="film-leute">{reihe.filter((c) => !c.weg).slice(0, 14).map((c) => <li key={c.id} className={c.id === dran ? 'dran' : ''}><Medaillon entityId={c.entityId} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} dead={c.tot} bild={c.gestalt?.image} art={c.gestalt?.name} nr={nummer(c.name)} size={56} /><b>{c.name}</b></li>)}</ol>}
  </div>;
}

/** For fights without a map: both sides face to face, whoever acts steps forward. */
function Arena({ reihe, dran, blitz, von }: { reihe: Zeig[]; dran: Id | null; blitz: { key: number; t: F.Treffer[] } | null; von?: string }) {
  const da = reihe.filter((c) => !c.weg), links = da.filter((c) => c.side !== 'gegner'), rechts = da.filter((c) => c.side === 'gegner'), gross = Math.max(links.length, rechts.length);
  const lager = (list: Zeig[], seite: string) => <ul className={seite} style={{ '--n': list.length < 4 ? list.length || 1 : Math.ceil(list.length / 2) } as any}>{list.map((c) => { const t = blitz?.t.filter((x) => x.id === c.id) ?? []; return <li key={c.id} className={`${c.id === dran ? 'dran' : ''}${c.name === von ? ' schlaegt' : ''}${c.tot ? ' tot' : ''}${t.some((x) => x.art === 'schaden') ? ' getroffen' : ''}`}>
    <span className="film-kopf" key={t.length ? `b${blitz!.key}` : 'r'}><Medaillon entityId={c.entityId} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} dead={c.tot} hidden={c.hidden} boss={c.boss} zustaende={c.conditions} bild={c.gestalt?.image} art={c.gestalt?.name} nr={nummer(c.name)} size={gross > 5 ? 84 : 112} />{t.filter((x) => x.n).map((x, i) => <strong key={i} className={`${x.art}${x.krit ? ' krit' : ''}`}>{x.art === 'heilung' ? '+' : '−'}{x.n}</strong>)}</span>
    <b>{c.name}</b><small>{c.maxHp !== undefined ? `${c.hp} von ${c.maxHp} TP` : c.wort}</small></li>; })}</ul>;
  return <div className="film-arena"><i className="film-licht" aria-hidden />{lager(links, 'links')}{lager(rechts, 'rechts')}</div>;
}

/** The film on the players' screen. The game master holds the controls, this window only follows. */
export function Filmbuehne({ id, steuer, raum, folgen, arena }: { id: Id; steuer: F.Steuer; raum?: boolean; folgen?: boolean; arena?: boolean }) {
  const e = useLiveQuery(() => db.entities.get(id), [id]), f = useFilmFest(id), plan = useMemo(() => f && F.plane(f.film, f.bilder, steuer.kurz ? F.kurzfassung(f.film, f.momente) : undefined), [f, steuer.kurz]);
  return f && plan && e ? <Leinwand f={f} plan={plan} steuer={steuer} offen raum={raum} folgen={folgen} arena={arena} /> : null;
}
/** A running fight goes on recording. Whoever watches keeps the film as it was at the beginning. */
export function useFilmFest(id?: Id | null): Fertigfilm | null | undefined { const f = useFilm(id), fest = useRef<{ id?: Id | null; f: Fertigfilm } | null>(null); if (f && fest.current?.id !== id) fest.current = { id, f }; return fest.current?.id === id ? fest.current!.f : f; }
