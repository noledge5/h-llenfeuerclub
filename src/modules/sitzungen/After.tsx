import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import Book from '~icons/game-icons/open-book';
import Star from '~icons/game-icons/laurel-crown';
import Coins from '~icons/game-icons/two-coins';
import Flag from '~icons/game-icons/flag-objective';
import Scroll from '~icons/game-icons/scroll-unfurled';
import Next from '~icons/lucide/arrow-right';
import Show from '~icons/lucide/monitor-up';
import Wand from '~icons/lucide/wand-sparkles';
import { emit } from '@/core/bus';
import { db, updateEntity } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, QuestData } from '@/core/types';
import { Button, EntityChip, Markdown, NumberInput, Panel, Segmented, Select, TextArea, Toggle } from '@/ui';
import { carryOver, createSession, giveXp, minutesText, openXp, played, type Session } from './logic';
import { Protocol, useNames, useSessionLog } from './parts';
import { countNames, summarize } from './summary';

const STATUS: { value: QuestData['status']; label: string }[] = [{ value: 'geruecht', label: 'Gerücht' }, { value: 'offen', label: 'Offen' }, { value: 'aktiv', label: 'Aktiv' }, { value: 'gescheitert', label: 'Gescheitert' }];
/** Plain text for the players' screen: Markdown marks and links go. */
export const plain = (t: string) => t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a).replace(/^#{1,4} /gm, '').replace(/^- /gm, '• ').replace(/(\*\*|__)(.*?)\1/g, '$2');
export function After({ session: s, sessions }: { session: Session; sessions: Session[] }) {
  const d = s.data, campaign = useCampaign(), log = useSessionLog(s) ?? [], names = useNames();
  const heroes = useEntities('character', { scope: 'kampagne' }) ?? [], party = heroes.filter((h) => !campaign?.data.party?.length || campaign.data.party.includes(h.id));
  const quests = useEntities('quest', { scope: 'kampagne', filter: (q) => ['offen', 'aktiv', 'geruecht'].includes(q.data.status) }) ?? [];
  const handed = useLiveQuery(async () => new Set((await db.entities.where('kind').equals('combat').toArray()).filter((c) => (c.data as any).handedOut).map((c) => c.id)), []);
  const [style, setStyle] = useState<'erzaehlt' | 'stichpunkte'>('erzaehlt'), [notes, setNotes] = useState(false), [each, setEach] = useState<number | null>(null), [edit, setEdit] = useState(false);
  const foes = log.filter((e) => e.type === 'creature.defeated' && e.payload?.side === 'gegner').map((e) => e.payload.name as string), xp = handed ? openXp(log, handed) : 0;
  const share = each ?? (party.length ? Math.floor(xp / party.length) : 0);
  const loot = log.filter((e) => e.type === 'item.gained'), gold = log.filter((e) => e.type === 'gold.changed').reduce((n, e) => n + (e.payload?.amount ?? 0), 0);
  const draft = () => { const text = summarize({ log, heroes: party.map((h) => h.name.split(' ')[0]), style, notes, names }); if (!text) { toast('Im Protokoll steht zu wenig für einen Entwurf. Schreib die Zusammenfassung selbst.', { tone: 'warnung' }); return; } const old = d.recap; void updateEntity<'session'>(s.id, { data: { recap: text } }); setEdit(false); if (old) toast('Neuer Entwurf eingesetzt.', { action: { label: 'Alten Text zurück', run: () => void updateEntity<'session'>(s.id, { data: { recap: old } }) } }); };
  const show = async () => { await setStage({ mode: 'titel', title: 'Was bisher geschah', text: plain(d.recap ?? ''), entityId: null }); toast('„Was bisher geschah“ ist auf dem Spielerbildschirm.', { tone: 'gut' }); };
  const give = async () => { const undo = await giveXp(party.map((h) => h.id), share); await updateEntity<'session'>(s.id, { data: { xp: share * party.length, xpGiven: true } }); toast(`${party.length} × ${share} EP verteilt.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => { void undo(); void updateEntity<'session'>(s.id, { data: { xp: undefined, xpGiven: false } }); } } }); };
  const follow = sessions.find((x) => x.data.status === 'geplant' && x.data.number > d.number);
  const next = async () => { const scenes = ((await db.entities.bulkGet(d.sceneIds ?? [])) as (Entity<'scene'> | undefined)[]).filter((x) => !x || x.data.done || x.deletedAt); const gone = new Set((d.sceneIds ?? []).filter((id, i, a) => scenes.some((x) => x?.id === id) || a.indexOf(id) !== i)); const n = await createSession(s.campaignId!, sessions, carryOver(s, gone, Math.max(...sessions.map((x) => x.data.number)) + 1)); navigate(`m/sitzungen/${n.id}`); toast('Offene Szenen, Fragen und Punkte sind übernommen.', { tone: 'gut' }); };
  const minutes = d.durationMin ?? Math.round(played(d, Date.now()) / 60_000);
  return <>
    <section className="sitz-chronik vorlesen"><header><h2>Was bisher geschah</h2><span>{d.startedAt ? new Date(d.startedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}{minutes ? `, ${minutesText(minutes)} gespielt` : ''}</span></header>
      {d.recap && !edit ? <Markdown text={d.recap} /> : <TextArea rows={9} aria-label="Zusammenfassung" placeholder="Schreib selbst, oder lass Dir unten einen Entwurf aus dem Protokoll bauen." value={d.recap} onChange={(recap) => void updateEntity<'session'>(s.id, { data: { recap } })} />}</section>
    <div className="reihe sitz-entwurf"><Segmented label="Stil" value={style} onChange={setStyle} options={[{ value: 'erzaehlt', label: 'Erzählt' }, { value: 'stichpunkte', label: 'Stichpunkte' }]} /><Toggle checked={notes} onChange={setNotes}>Meine Notizen einbauen</Toggle><Button icon={Wand} onClick={draft}>{d.recap ? 'Neuer Entwurf' : 'Entwurf erstellen'}</Button>{d.recap && <Button pressed={edit} onClick={() => setEdit(!edit)}>{edit ? 'Fertig' : 'Bearbeiten'}</Button>}<Button variant="haupt" className="rechts" icon={Show} disabled={!d.recap} onClick={() => void show()}>Am Spielerbildschirm zeigen</Button></div>
    {notes && <p className="leise">Deine Notizen können Geheimnisse enthalten. Lies den Entwurf, bevor Du ihn zeigst.</p>}
    <div className="sitz-spalten">
      <Panel title="Erfahrung" icon={Star}><div className="stapel">{foes.length ? <p>Besiegt: {countNames(foes).join(', ')}.</p> : <p className="leise">Kein Gegner wurde besiegt.</p>}<p>{d.xpGiven ? `Verteilt: ${d.xp} EP.` : xp ? `${xp} EP sind noch nicht verteilt.` : 'Aus Kämpfen und Quests ist nichts mehr offen. Für gutes Rollenspiel kannst Du trotzdem EP geben.'}</p>
        {party.length ? !d.xpGiven && <div className="reihe"><NumberInput label="EP je Charakter" min={0} step={25} value={share} onChange={setEach} /><span>EP für jede der {party.length} Figuren</span><Button variant="haupt" disabled={!share} onClick={() => void give()}>Verteilen</Button></div> : <p className="leise">Die Kampagne hat noch keine Charaktere.</p>}</div></Panel>
      <Panel title="Beute" icon={Coins}><div className="stapel"><p>{gold > 0 ? `${gold.toLocaleString('de-DE')} GM eingenommen.` : gold < 0 ? `${(-gold).toLocaleString('de-DE')} GM ausgegeben.` : 'Kein Gold bewegt.'}</p>{loot.map((e) => <Loot key={e.id} entry={e} names={names} heroes={party} />)}{!loot.length && <p className="leise">Keine Gegenstände gefunden.</p>}</div></Panel>
      {!!quests.length && <Panel title="Stand der Quests" icon={Flag}>{quests.slice(0, 40).map((q) => <div key={q.id} className="sitz-quest"><EntityChip id={q.id} /><Select label={`Status von ${q.name}`} value={q.data.status} options={STATUS} onChange={async (status) => { await updateEntity<'quest'>(q.id, { data: { status } }); emit('quest.updated', { questId: q.id, name: q.name, status }); }} /></div>)}<p className="leise" style={{ marginTop: 8 }}>Geschaffte Quests schließt Du in der Quest selbst ab, dort liegt auch die Belohnung.</p></Panel>}
      <Panel title="Nächster Abend" icon={Book}><div className="stapel">{follow ? <><p>{follow.name} ist schon angelegt.</p><Button icon={Next} onClick={() => navigate(`m/sitzungen/${follow.id}`)}>Zur nächsten Sitzung</Button></> : <><p>Offene Szenen, Fragen und Punkte wandern mit, der Termin rückt eine Woche weiter.</p><Button variant="haupt" icon={Next} onClick={() => void next()}>Nächste Sitzung vorbereiten</Button></>}</div></Panel>
      <Panel title="Protokoll" icon={Scroll} className="sitz-breit"><Protocol session={s} /></Panel>
    </div></>;
}
/** Items found without an owner can be handed out here. */
function Loot({ entry: e, names, heroes }: { entry: any; names: Map<string, string>; heroes: Entity<'character'>[] }) {
  const p = e.payload ?? {};
  const give = async (id: string) => { await updateEntity<'character'>(id, (c) => { c.data.inventory = [...(c.data.inventory ?? []), { id: `${e.id}-${Date.now()}`, itemId: p.itemId ?? null, name: p.name, qty: 1 }]; }); await db.log.update(e.id, { payload: { ...p, characterId: id } } as any); toast(`${names.get(id)} bekommt ${p.name}.`, { tone: 'gut' }); };
  return <div className="sitz-quest"><b>{p.name}</b>{p.characterId ? <span>{names.get(p.characterId) ?? 'vergeben'}</span> : <Select label={`Wer bekommt ${p.name}?`} value="" empty="Wer bekommt es?" options={heroes.map((h) => ({ value: h.id, label: h.name }))} onChange={(id) => id && void give(id)} />}</div>;
}
