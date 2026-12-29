import { type ComponentType, lazy, Suspense, useState } from 'react';
import { deleteEntity, getSetting, restoreEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { spielHref, useFaden } from '@/core/faden';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { setStage, STAGE_DEFAULT } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, ConfirmButton, EmptyState, IconButton, LinkButton, NumberInput, Page, PageHead, Panel, Toggle } from '@/ui';
import Swords from '~icons/game-icons/crossed-swords'; import Dice from '~icons/game-icons/dice-twenty-faces-twenty'; import Flame from '~icons/game-icons/fluffy-flame'; import Film from '~icons/game-icons/film-spool'; import Tomb from '~icons/game-icons/tombstone'; import Curtain from '~icons/game-icons/theater-curtains'; import Close from '~icons/lucide/x'; import Plus from '~icons/lucide/plus';
import { bereiteKampf, tu, useAktiverKampf } from './aktionen';
import { Bilanz } from './Ende';
import { useHatFilm } from './filmTaten';
import { GegnerWahl } from './GegnerWahl';
import * as L from './logik';
import { Medaillon, nummer } from './Medaillon';
import { Dazu, Platz } from './Platz';
import './kampf.css';

const Replay = lazy(() => import('./Replay'));
/** The phones of the round can roll for their heroes, when that module is there. */
const handyFiles = Object.values(import.meta.glob<{ HandyInitiative: ComponentType<{ kampf: Entity<'combat'> }> }>('../spieler/HandyInitiative.tsx'))[0], HandyInitiative = handyFiles ? lazy(async () => ({ default: (await handyFiles()).HandyInitiative })) : null;

export default function KampfView({ id, query }: ModuleViewProps) {
  const e = useEntity<'combat'>(id), aktiv = useAktiverKampf();
  const neu = query.get('neu') === '1';
  const k = id ? e : neu ? undefined : aktiv, film = useHatFilm(k);
  if (id && !e) return null;
  if (!k) return <Start laufend={aktiv} />;
  if (query.get('film') === '1' && k.data.status !== 'vorbereitung') return <Suspense fallback={null}><Replay key={k.id} kampf={k} runde={Number(query.get('runde')) || undefined} /></Suspense>;
  if (k.data.status === 'vorbereitung') return <Vorbereitung key={k.id} kampf={k} />;
  if (k.data.status === 'fertig') return <Rollen><PageHead icon={Tomb} title={k.name} lead={`${k.data.victory ? 'Die Gruppe hat gesiegt.' : 'Der Kampf ist vorbei.'} ${k.data.handedOut ? '' : 'Verteile unten noch die Belohnung.'}`} actions={<><ZurGeschichte />{film && <LinkButton href={`#/m/kampf/${k.id}?film=1`} icon={Film}>Noch einmal ansehen</LinkButton>}<LinkButton href="#/m/kampf?neu=1" icon={Swords}>Neuer Kampf</LinkButton></>} /><Panel><Bilanz kampf={k} /></Panel></Rollen>;
  return <Platz key={k.id} kampf={k} />;
}
/** After the fight the story goes on. */
function ZurGeschichte() { const f = useFaden(useCampaignId()); return f?.scene ? <LinkButton href={spielHref(f.scene.id)} variant="haupt" icon={Curtain}>Zurück zur Geschichte</LinkButton> : null; }
const Rollen = ({ children }: { children: React.ReactNode }) => <div className="kampf-rollen"><Page>{children}</Page></div>;

/** Order before the first blow: foes have rolled, the heroes say their number. */
function Vorbereitung({ kampf }: { kampf: Entity<'combat'> }) {
  const s = kampf.data, [dazu, setDazu] = useState(false);
  const wurf = (dex = 0) => roll(`1d20${dex < 0 ? dex : `+${dex}`}`, { silent: true }).total;
  const offen = s.combatants.filter((c) => c.initiative == null).length;
  return <Rollen><PageHead icon={Dice} title="Initiative!" lead={offen ? `Wer handelt zuerst? Jede Person würfelt einen W20 und zählt den Bonus dazu. Trag die Summe ein, ${offen === 1 ? 'eine fehlt' : `${offen} fehlen`} noch.` : 'Alle haben gewürfelt. Die höchste Zahl fängt an.'} actions={<><Button icon={Plus} onClick={() => setDazu(true)}>Hinzufügen</Button>{HandyInitiative && <Suspense fallback={null}><HandyInitiative kampf={kampf} /></Suspense>}{!!offen && <Button icon={Dice} onClick={() => void tu(kampf.id, (x) => ({ ...x, combatants: L.sortiert(x.combatants.map((c) => (c.initiative == null ? { ...c, initiative: wurf(c.dex) } : c))) }), { undo: false })}>App würfeln lassen</Button>}</>} />
    {!s.combatants.length && <EmptyState icon={Swords} title="Noch niemand auf dem Feld" action={<Button variant="haupt" onClick={() => setDazu(true)}>Kämpfende hinzufügen</Button>} />}
    <ol className="kampf-vor">{[...s.combatants].sort((a, b) => Number(L.istHeld(b)) - Number(L.istHeld(a)) || a.name.localeCompare(b.name, 'de', { numeric: true })).map((c) => <li key={c.id} className={`ks-${c.side}`}><Medaillon entityId={c.entityId} name={c.name} kind={c.kind} side={c.side} hp={c.hp} maxHp={c.maxHp} hidden={c.hidden} boss={c.boss} nr={nummer(c.name)} size={64} /><div><b>{c.name}</b><small>{c.initiative == null ? `W20 ${(c.dex ?? 0) < 0 ? '−' : '+'} ${Math.abs(c.dex ?? 0)}` : `${c.hp} TP, RK ${c.ac}`}</small></div><NumberInput label={`Initiative ${c.name}`} value={c.initiative} onChange={(v) => void tu(kampf.id, (x) => L.setzeInitiative(x, c.id, v), { undo: false })} plain /><IconButton size="klein" icon={Close} label={`${c.name} entfernen`} onClick={() => void tu(kampf.id, (x) => L.entferne(x, c.id), { undo: false })} /></li>)}</ol>
    {!!s.reserve?.length && <p className="leise">Später: {s.reserve.map((w) => `Welle ${w.wave}${w.round ? ` ab Runde ${w.round}` : ''} (${L.zusammengefasst(w.combatants)})`).join(', ')}</p>}
    <div className="kampf-start"><Button variant="haupt" size="gross" icon={Flame} disabled={!s.combatants.length} onClick={() => void tu(kampf.id, (x) => L.starte(x), { undo: false }).then(async () => { navigate(`m/kampf/${kampf.id}`); const stage = await getSetting('stage', STAGE_DEFAULT); if (s.mapId && !(stage.mode === 'karte' && stage.mapId === s.mapId)) toast('Der Kampf läuft. Die Spielenden sehen die Karte noch nicht.', { action: { label: 'Karte zeigen', run: () => void setStage({ mode: 'karte', mapId: s.mapId!, title: undefined, text: undefined, entityId: null, assetId: null, camera: null }) } }); })}>Der Kampf beginnt</Button>
      <ConfirmButton variant="geist" onConfirm={() => { void deleteEntity(kampf.id); navigate('m/kampf?neu=1'); toast('Kampf verworfen.', { action: { label: 'Rückgängig', run: () => void restoreEntity(kampf.id) } }); }}>Verwerfen</ConfirmButton></div>
    {dazu && <Dazu kampf={kampf} onClose={() => setDazu(false)} />}</Rollen>;
}

function Start({ laufend }: { laufend?: Entity<'combat'> }) {
  const campaign = useCampaign(), campaignId = useCampaignId();
  const helden = useEntities('character', { scope: 'kampagne' }) ?? [], begegnungen = useEntities('encounter', { scope: 'kampagne', filter: (e) => !e.data.playedAt && e.data.foes?.length > 0 }) ?? [];
  const alt = useEntities('combat', { scope: 'kampagne', filter: (e) => e.data.status === 'fertig', sort: (a, b) => (b.data.endedAt ?? 0) - (a.data.endedAt ?? 0) }) ?? [];
  const [wahl, setWahl] = useState<{ m: Entity<'monster'>; n: number }[]>([]), [ohne, setOhne] = useState<Id[]>([]), [selbst, setSelbst] = useState(false);
  const party = helden.filter((h) => (campaign?.data.party?.length ? campaign.data.party.includes(h.id) : true));
  const los = async (encounter?: Entity<'encounter'>) => { const k = await bereiteKampf({ campaignId, encounter, gegner: encounter ? encounter.data.foes : wahl.map((x) => ({ id: x.m.id, monsterId: x.m.id, count: x.n })), party: party.filter((h) => !ohne.includes(h.id)).map((h) => h.id), mapId: encounter?.data.mapId, heldenWuerfeln: selbst }); navigate(`m/kampf/${k.id}`); };
  const add = (m: Entity<'monster'>) => setWahl((w) => (w.some((x) => x.m.id === m.id) ? w.map((x) => (x.m.id === m.id ? { ...x, n: x.n + 1 } : x)) : [...w, { m, n: 1 }]));
  return <Rollen><PageHead icon={Swords} title="Zu den Waffen" lead="Gegner antippen, Gruppe prüfen, Initiative würfeln." actions={laufend && <LinkButton href={moduleHref('kampf', laufend.id)} variant="haupt" icon={Flame}>Zurück in den Kampf: {laufend.name}</LinkButton>} />
    <div className="kampf-auswahl"><section className="kampf-front">
      <div className="kampf-heer ks-held"><h3>Die Gruppe</h3>{party.length ? <div className="kampf-helden">{party.map((h) => <button type="button" key={h.id} aria-pressed={!ohne.includes(h.id)} onClick={() => setOhne((o) => (o.includes(h.id) ? o.filter((x) => x !== h.id) : [...o, h.id]))}><Medaillon entityId={h.id} name={h.name} kind="character" side="held" hp={h.data.hp} maxHp={h.data.maxHp} size={82} /><b>{h.name}</b></button>)}</div> : <p className="leise">Noch keine Charaktere in dieser Kampagne. <a href="#/m/charaktere">Charakter anlegen</a> oder nur die Gegner verwalten.</p>}</div>
      <div className="kampf-gegen"><i /><Swords aria-hidden /><i /></div>
      <div className="kampf-heer ks-gegner"><h3>Die Gegner</h3>{wahl.length ? <ul>{wahl.map((x) => <li key={x.m.id}><Medaillon entityId={x.m.id} name={x.m.name} size={58} /><b>{x.m.name}</b><NumberInput label={`Anzahl ${x.m.name}`} value={x.n} min={1} max={30} onChange={(n) => setWahl((w) => w.map((y) => (y.m.id === x.m.id ? { ...y, n } : y)))} /><IconButton size="klein" icon={Close} label={`${x.m.name} entfernen`} onClick={() => setWahl((w) => w.filter((y) => y.m.id !== x.m.id))} /></li>)}</ul> : <p className="leise">Tippe in der Liste an, wer sich der Gruppe in den Weg stellt.</p>}</div>
      <div className="kampf-start"><Button variant="haupt" size="gross" icon={Dice} disabled={!wahl.length} onClick={() => void los()}>Initiative würfeln</Button><Toggle checked={selbst} onChange={setSelbst}>Auch für die Gruppe würfeln</Toggle></div>
      {!!begegnungen.length && <><h3>Vorbereitete Begegnungen</h3><div className="reihe">{begegnungen.slice(0, 12).map((b) => <Button key={b.id} icon={Swords} onClick={() => void los(b)}>{b.name}</Button>)}</div></>}
      {!!alt.length && <><h3>Vergangene Kämpfe</h3><div className="reihe">{alt.slice(0, 10).map((k) => <LinkButton key={k.id} href={moduleHref('kampf', k.id)} variant="geist" size="klein" icon={Tomb}>{k.name}, {k.data.round} {k.data.round === 1 ? 'Runde' : 'Runden'}</LinkButton>)}</div></>}
    </section><Panel title="Bestiarium" className="kampf-bestiarium"><GegnerWahl onAdd={add} /></Panel></div></Rollen>;
}
