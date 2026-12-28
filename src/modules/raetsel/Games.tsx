import { useLiveQuery } from 'dexie-react-hooks';
import { type ComponentType, type ReactNode, useEffect, useState } from 'react';
import { saveFace } from '@/core/portrait';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { newId } from '@/core/db';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, ConfirmButton, EntityPicker, Field, IconButton, NumberInput, PortraitButton, Segmented, TextInput, Toggle } from '@/ui';
import { useAssetUrl } from '@/core/assets';
import Cup from '~icons/game-icons/rolling-dice-cup';
import Jester from '~icons/game-icons/jester-hat';
import DragonEye from '~icons/game-icons/dragon-head';
import Arm from '~icons/game-icons/biceps';
import Soup from '~icons/game-icons/cauldron';
import Knife from '~icons/game-icons/thrown-knife';
import Frog from '~icons/game-icons/frog';
import Lock from '~icons/game-icons/combination-lock';
import Back from '~icons/lucide/arrow-left';
import Cast from '~icons/lucide/cast';
import Close from '~icons/lucide/x';
import Next from '~icons/lucide/skip-forward';
import Photo from '~icons/lucide/image-plus';
import Plus from '~icons/lucide/plus';
import Undo from '~icons/lucide/undo-2';
import { GameBoard, SEAT_COLORS } from './kneipe/Brett';
import { GAMES, type GameId, infoOf, list, type Mut, RULES, type Seat } from './kneipe/regeln';
import { balance, book, broke, clearTable, due, editTable, endOf, goOn, hideGame, loadTable, playMove, publicGame, showGame, startTable, type Table, takeBack, turnOf } from './kneipe/tisch';
import { pictureOf, refresh, valuesOf } from './kneipe/werte';
import { LockPick } from './Schloss';

const ICONS: Record<GameId | 'schloss', ComponentType<any>> = { becher: Cup, narr: Jester, auge: DragonEye, arm: Arm, suppe: Soup, messer: Knife, rennen: Frog, schloss: Lock };
const GUESTS = ['Der Wirt', 'Die alte Hanne', 'Klaas der Leise', 'Die Frau mit dem Hut', 'Rolf Einauge', 'Schwester Unwirsch', 'Der Müllerbursche', 'Tante Grimma'];
const guest = (used: string[]): Seat => ({ id: newId(), name: GUESTS.find((n) => !used.includes(n)) ?? 'Noch ein Gast', auto: true, mut: '1', bonus: 2, guard: 12 });

export function Games() {
  const campaignId = useCampaignId(), t = useLiveQuery(() => loadTable(campaignId), [campaignId]), [open, setOpen] = useState<GameId | 'schloss' | 'tisch' | 'auswahl' | null>(null);
  if (t === undefined) return null;
  // whoever comes back finds the table as it was left
  const show = open ?? (t && !endOf(t) ? 'tisch' : null);
  if (show === 'tisch' && t) return <Running t={t} again={(g) => setOpen(g)} leave={() => setOpen('auswahl')} />;
  if (show === 'schloss') return <><div><Button icon={Back} variant="geist" onClick={() => setOpen(null)}>Alle Spiele</Button></div><LockPick /></>;
  if (show && show in RULES) return <Setup key={show} game={show as GameId} last={t} campaignId={campaignId} leave={() => setOpen(null)} start={() => setOpen('tisch')} />;
  return <>
    {t && <div className="kn-weiter"><span>{endOf(t) ? 'Zuletzt gespielt' : 'Am Tisch läuft noch'}: <b>{infoOf(t.game).name}</b> mit {list(t.seats.map((s) => s.name))}</span><Button variant="haupt" onClick={() => setOpen('tisch')}>{endOf(t) ? 'Ansehen' : 'Weiterspielen'}</Button></div>}
    <div className="kn-deckel">{[...GAMES, { id: 'schloss' as const, name: 'Schloss knacken', line: 'Ruhige Hand gegen kalten Stahl' }].map((g) => { const I = ICONS[g.id]; return <button key={g.id} type="button" onClick={() => setOpen(g.id)}><span><I aria-hidden /></span><b>{g.name}</b><small>{g.line}</small></button>; })}</div>
  </>;
}

// ------------------------------------------------------------------ who sits down
function Setup({ game, last, campaignId, leave, start }: { game: GameId; last: Table | null; campaignId: Id | null; leave: () => void; start: () => void }) {
  const info = infoOf(game), [min, max] = RULES[game].seats, heroes = useEntities('character', { scope: 'kampagne' }), campaign = useCampaign();
  const [seats, setSeats] = useState<Seat[] | null>(null), [gold, setGold] = useState(last?.stake.gold ?? 1), [text, setText] = useState(last?.stake.text ?? '');
  const party = (heroes ?? []).filter((h) => !campaign?.data.party?.length || campaign.data.party.includes(h.id));
  useEffect(() => {
    if (!heroes || seats) return;
    void (async () => {
      // the same people as last time, otherwise the heroes and the host
      const old = last?.seats.filter((s) => !s.hero || heroes.some((h) => h.id === s.entityId)).slice(0, max) ?? [];
      // two sit across from each other: the strongest hero against the host
      const values = max === 2 ? await Promise.all(party.map(async (h) => ({ h, v: (await valuesOf(game, h.id)).bonus }))) : [], first = max === 2 ? values.sort((a, b) => b.v - a.v).slice(0, 1).map((x) => x.h) : party.slice(0, max - 1);
      const all: Seat[] = old.length >= min ? old : first.map((h) => ({ id: newId(), name: h.name, entityId: h.id, hero: true, auto: false, mut: '1', bonus: 0, guard: 10 }));
      while (all.length < min || (old.length < min && all.length < 2)) all.push(guest(all.map((s) => s.name)));
      setSeats(await Promise.all(all.map((s) => refresh(game, s))));
    })();
  }, [heroes, seats]);
  if (!seats) return null;
  const set = (id: string, p: Partial<Seat>) => setSeats((x) => x!.map((s) => (s.id === id ? { ...s, ...p } : s))), full = seats.length >= max, away = party.filter((h) => !seats.some((s) => s.entityId === h.id));
  const add = async (e: Entity<any>) => { const hero = e.kind === 'character', v = await valuesOf(game, e.id), image = await pictureOf(e.id); setSeats((x) => (x!.length >= max || x!.some((s) => s.entityId === e.id) ? x : [...x!, { id: newId(), name: e.name, entityId: e.id, hero, image, auto: !hero, mut: '1', ...v }])); };
  const poor = broke(seats, gold, heroes ?? []), go = async () => { await startTable({ campaignId, game, seats: await Promise.all(seats.map(async (s) => (s.entityId ? { ...s, image: await pictureOf(s.entityId) } : s))), stake: { gold, text } }); start(); };
  return <><div><Button icon={Back} variant="geist" onClick={leave}>Alle Spiele</Button></div>
    <div className="kn-aufbau"><section><h2>{info.name}</h2><p className="kn-zeile">{info.line}</p>
      <ul className="kn-gaeste">{seats.map((s, i) => <SeatRow key={s.id} s={s} color={SEAT_COLORS[i]} game={game} set={(p) => set(s.id, p)} remove={() => setSeats(seats.filter((x) => x.id !== s.id))} />)}</ul>
      {!full && <div className="kn-dazu">{away.map((h) => <Button key={h.id} size="klein" icon={Plus} onClick={() => void add(h)}>{h.name}</Button>)}<Button size="klein" icon={Plus} onClick={() => setSeats([...seats, guest(seats.map((s) => s.name))])}>Gast</Button><div><EntityPicker kind="npc" value={null} placeholder="Person aus der Kampagne" allowCreate={false} exclude={seats.flatMap((s) => (s.entityId ? [s.entityId] : []))} onChange={(_, e) => { if (e) void add(e); }} /></div></div>}
      {full && <p className="leise">{max === 2 ? 'Hier sitzen sich zwei gegenüber.' : 'Mehr Leute passen nicht an den Tisch.'}</p>}
    </section>
    <aside className="stapel"><h3>Einsatz</h3><Field label="Gold pro Person" hint="Ändert sich erst auf den Bögen, wenn du am Ende verbuchst."><NumberInput label="Gold pro Person" value={gold} min={0} max={100000} onChange={setGold} /></Field><Field label="Außerdem geht es um"><TextInput value={text} wait={0} placeholder="ein Gerücht, den Abwasch, die Ehre" onChange={setText} /></Field>
      {!!poor.length && <p className="kn-warnung">{list(poor)} {poor.length > 1 ? 'haben' : 'hat'} weniger als {gold.toLocaleString('de-DE')} GM dabei.</p>}
      <Button variant="haupt" size="gross" disabled={seats.length < min || seats.some((s) => !s.name.trim())} onClick={() => void go()}>{seats.length < min ? 'Es fehlt noch jemand' : 'An den Tisch'}</Button>
      <Rules game={game} /></aside></div></>;
}
const Rules = ({ game }: { game: GameId }) => <><h3>So geht es</h3>{infoOf(game).how.map((x) => <p key={x}>{x}</p>)}</>;
function SeatRow({ s, color, game, set, remove }: { s: Seat; color: string; game: GameId; set: (p: Partial<Seat>) => void; remove: () => void }) {
  const e = useEntity(s.entityId), live = useLiveQuery(() => pictureOf(s.entityId), [s.entityId]), url = useAssetUrl(s.entityId ? live ?? undefined : s.image), bonus = RULES[game].bonus;
  const upload = async (f?: File) => { if (!f) return; try { set({ image: await saveFace(f, s.name) }); } catch { toast('Dieses Bild kann der Browser nicht öffnen.', { tone: 'warnung' }); } };
  return <li><span className="kn-gesicht" style={{ '--platz': color } as any}>{url ? <img src={url} alt="" /> : <b aria-hidden>{(s.name.replace(/^(Der|Die|Das) /, '')[0] ?? '?').toUpperCase()}</b>}</span>
    <div className="kn-wer"><TextInput aria-label="Name am Tisch" value={s.name} wait={0} onChange={(name) => set({ name })} />{e ? <PortraitButton entity={e} /> : <label className="knopf klein" title="Eigenes Bild"><Photo aria-hidden /><input type="file" accept="image/*" className="sr" aria-label={`Eigenes Bild für ${s.name}`} onChange={(x) => { void upload(x.target.files?.[0]); x.target.value = ''; }} /></label>}<IconButton size="klein" icon={Close} label={`${s.name} steht auf`} onClick={remove} /></div>
    <div className="kn-wie"><Toggle checked={s.auto} onChange={(auto) => set({ auto })}>Spielt von selbst</Toggle>{s.auto && <Temper s={s} set={set} />}
      {bonus && <label><span>{bonus}</span><NumberInput label={`${bonus} von ${s.name}`} value={s.bonus} min={-5} max={20} onChange={(v) => set({ bonus: v })} /></label>}{game === 'becher' && <label><span>10 + Täuschen</span><NumberInput label={`10 + Täuschen von ${s.name}`} value={s.guard} min={1} max={35} onChange={(guard) => set({ guard })} /></label>}</div></li>;
}
const Temper = ({ s, set }: { s: Seat; set: (p: Partial<Seat>) => void }) => <Segmented label={`Temperament von ${s.name}`} value={s.mut} onChange={(mut: Mut) => set({ mut })} options={[{ value: '0', label: 'Vorsichtig' }, { value: '1', label: 'Normal' }, { value: '2', label: 'Kühn' }]} />;

// ------------------------------------------------------------------ at the table
function Running({ t, again, leave }: { t: Table; again: (g: GameId) => void; leave: () => void }) {
  const c = t.campaignId, info = infoOf(t.game), over = endOf(t), turn = turnOf(t), stage = useStage(), shown = stage.mode === 'spiel', [who, setWho] = useState<string | null>(null), [lifted, setLifted] = useState<{ seat: string; until: number } | null>(null);
  // the game master may act for anybody, and does so for everybody whom nobody else plays
  const free = t.seats.filter((s) => turn.includes(s.id)), me = (who && turn.includes(who) ? who : (t.auto ? free.find((s) => !s.auto) : free[0])?.id) ?? null, seat = t.seats.find((s) => s.id === me), covered = !!info.secret && !(lifted?.seat === me && t.n <= lifted.until), next = due(t);
  // covered again as soon as the own move is on the table, a look into another face keeps the cup up
  const move = (m: unknown) => { if (!me) return; if (lifted && (m as any).t !== 'lesen') setLifted({ ...lifted, until: t.n }); void playMove(c, t.id, me, m); };
  const hand: ReactNode = !over && me && covered ? <div className="kn-hand"><p className="kn-wartet">{seat!.name} ist dran. Alle anderen schauen kurz weg.</p><div className="kn-knoepfe"><Button variant="haupt" size="gross" onClick={() => setLifted({ seat: me, until: Infinity })}>{info.secret}: {seat!.name}</Button></div></div> : undefined;
  return <><div className="kn-leiste"><Button icon={Back} variant="geist" onClick={leave}>Alle Spiele</Button><span /><Button icon={Undo} disabled={!t.past.length || t.booked} onClick={() => void takeBack(c, t.id)}>Zug zurück</Button><Button icon={Cast} pressed={shown} onClick={() => void (shown ? hideGame() : showGame())}>{shown ? 'Von der Bühne nehmen' : 'Der Gruppe zeigen'}</Button></div>
    <div className="kn-laeuft" data-zug={t.n}><GameBoard key={t.id} view={publicGame(t, null, covered ? null : me)!} move={move}>{hand}</GameBoard>
      <aside className="stapel">{over ? <Bill t={t} again={again} /> : <>
        {free.length > 1 && <Segmented label="Du spielst für" value={me ?? ''} onChange={(v) => { setWho(v); setLifted(null); }} options={free.map((s) => ({ value: s.id, label: s.name }))} />}
        <Toggle checked={t.auto} onChange={(auto) => void editTable(c, t.id, () => ({ auto }))}>Der Tisch läuft von selbst</Toggle>
        {!t.auto && <><p className="leise">Du bestimmst das Tempo. Auch Gäste, die sonst von selbst spielen, warten auf dich.</p><Button icon={Next} disabled={!next} onClick={() => void goOn(c, t.id)}>{next ? 'Nächster Schritt' : 'Jemand ist am Zug'}</Button></>}
        <ul className="kn-wer-spielt">{t.seats.map((s) => <li key={s.id}><b>{s.name}</b><Toggle checked={s.auto} onChange={(auto) => void editTable(c, t.id, (x) => ({ seats: x.seats.map((y) => (y.id === s.id ? { ...y, auto } : y)) }))}>Spielt von selbst</Toggle></li>)}</ul>
        <p className="leise">Steht das Spiel auf der Bühne, spielen Helden auf ihrem Handy selbst mit. Du kannst jederzeit für sie ziehen.</p></>}
        <Rules game={t.game} />
        {!over && <ConfirmButton variant="geist" ask="Spiel wegräumen?" onConfirm={() => { void clearTable(c); }}>Abbrechen</ConfirmButton>}</aside></div></>;
}
const gm = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('de-DE')} GM`;
function Bill({ t, again }: { t: Table; again: (g: GameId) => void }) {
  const [no, setNo] = useState<string | null>(null), rows = balance(t), pays = rows.some((r) => r.gold && r.seat.hero);
  const rematch = async () => { await startTable({ campaignId: t.campaignId, game: t.game, stake: t.stake, seats: await Promise.all(t.seats.map(async (s) => (s.entityId ? { ...s, image: await pictureOf(s.entityId) } : s))) }); };
  return <><h3>Abrechnung</h3>{rows.length ? <ul className="kn-rechnung">{rows.map((r) => <li key={r.seat.id}><b>{r.seat.name}</b><span className={r.gold > 0 ? 'plus' : r.gold < 0 ? 'minus' : ''}>{gm(r.gold)}</span></li>)}</ul> : <p>Es ging nicht um Gold.</p>}{t.stake.text && <p>Dazu: {t.stake.text}</p>}
    {pays && (t.booked ? <p className="leise">Steht auf den Bögen.</p> : <><Button variant="haupt" onClick={() => void book(t.campaignId, t.id).then(setNo)}>Auf den Bögen verbuchen</Button><p className="leise">Nur Helden haben einen Geldbeutel in der App.</p></>)}{no && <p className="kn-warnung" role="alert">{no}</p>}
    <Button onClick={() => void rematch()}>Revanche</Button><Button variant="geist" onClick={() => again(t.game)}>Andere Leute, anderer Einsatz</Button></>;
}
