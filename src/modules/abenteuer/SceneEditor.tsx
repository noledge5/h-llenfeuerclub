import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { DAY, DEFAULT_CALENDAR, formatDate, formatTime, campaignCalendar } from '@/core/clock';
import { db, newId, updateEntity } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id, SceneData } from '@/core/types';
import { Button, Chip, ConfirmButton, Drawer, EntityChip, EntityPicker, Field, IconButton, ImagePicker, MarkdownEditor, NumberInput, Select, Tabs, TagsInput, TextArea, TextInput } from '@/ui';
import Play from '~icons/lucide/play';
import Close from '~icons/lucide/x';
import Plus from '~icons/lucide/plus';
import Text from '~icons/game-icons/scroll-unfurled';
import Flow from '~icons/game-icons/crossroad';
import Links from '~icons/game-icons/linked-rings';
import Past from '~icons/game-icons/hourglass';
import { TRIGGERS } from './boot';
import { editEdge, playHref, record, removeParts, setType } from './data';
import { Emblem, TYPE_LIST, TYPES } from './Emblem';
import { type Scene, teaser } from './logic';

/** Mood ids of the sound engine (contract of src/core/sound.ts: an unknown id stays silent). */
export const MOODS = [['dorf', 'Dorf'], ['reise', 'Reise'], ['staunen', 'Staunen'], ['geheimnis', 'Geheimnis'], ['unheimlich', 'Unheimlich'], ['kampf', 'Kampf'], ['boss', 'Boss'], ['sieg', 'Sieg'], ['ruhe', 'Ruhe']].map(([value, label]) => ({ value, label }));
type Tab = 'text' | 'ablauf' | 'verknuepft' | 'verlauf';

export function SceneEditor({ scene, scenes, onClose }: { scene: Scene; scenes: Scene[]; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('text'), d = scene.data, adv = d.adventureId ?? '';
  const set = (data: Partial<SceneData>) => void updateEntity<'scene'>(scene.id, { data }), put = (p: Partial<Scene>) => void updateEntity(scene.id, p as any);
  return <Drawer title="Szene bearbeiten" width={580} onClose={onClose}><div data-bereich="planen" className="ab-editor stapel">
    <div className="ab-kopfzeile"><Emblem type={d.type} image={scene.image} size={76} state={d.done ? 'erledigt' : 'offen'} /><div><TextInput key={scene.id} className="ab-gross" aria-label="Titel der Szene" value={scene.name} onChange={(name) => put({ name: name || 'Ohne Titel' })} /><Button size="klein" variant="haupt" icon={Play} onClick={() => navigate(playHref(scene.id))}>Am Tisch spielen</Button></div></div>
    <div className="ab-arten" role="group" aria-label="Art der Szene">{TYPE_LIST.map((t) => <button key={t} type="button" className="ab-art" aria-pressed={d.type === t} title={TYPES[t].hint} onClick={() => void (adv ? setType(adv, [scene.id], t) : set({ type: t }))}><Emblem type={t} size={38} /><span>{TYPES[t].name}</span></button>)}</div>
    {!d.adventureId && <Field label="Gehört zu keinem Abenteuer. Wähle eines:"><EntityPicker kind="adventure" filter={isAdventure} value={null} onChange={(id) => set({ adventureId: id })} /></Field>}
    <Tabs value={tab} onChange={setTab} tabs={[{ value: 'text', label: 'Text', icon: Text }, { value: 'ablauf', label: 'Ablauf', icon: Flow }, { value: 'verknuepft', label: 'Verknüpft', icon: Links }, { value: 'verlauf', label: 'Verlauf', icon: Past }]} />
    <div key={scene.id + tab} className="stapel" style={{ '--s': '16px' } as any}>
      {tab === 'text' && <>
        <Field label="Zum Vorlesen"><TextArea className="ab-pergament" rows={7} value={d.readAloud} placeholder="Was sehen, hören und riechen die Heldinnen und Helden?" onChange={(readAloud) => set({ readAloud })} /></Field>
        <Field label="Nur für dich" className="ab-geheimfeld"><TextArea rows={4} value={scene.secret} placeholder="Wahrheit, Fallen, Proben, was hier wirklich vorgeht" onChange={(secret) => put({ secret })} /></Field>
        <div><h4>Beschreibung und Notizen</h4><MarkdownEditor value={scene.body} onChange={(body) => put({ body })} label="Beschreibung und Notizen" /></div>
        <Field label="Bild"><ImagePicker value={scene.image} onChange={(image) => put({ image })} height={150} /></Field>
      </>}
      {tab === 'ablauf' && <Flowing scene={scene} scenes={scenes} set={set} />}
      {tab === 'verknuepft' && <>
        <Field label="Ort"><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => set({ placeId })} /></Field>
        <Many label="Personen" kind="npc" ids={d.npcIds ?? []} onChange={(npcIds) => set({ npcIds })} />
        <Field label="Karte"><EntityPicker kind="map" value={d.mapId} onChange={(mapId) => set({ mapId })} /></Field>
        <Field label="Begegnung"><EntityPicker kind="encounter" value={d.encounterId} onChange={(encounterId) => set({ encounterId })} /></Field>
        <MusicField value={d.music} onChange={(music) => set({ music })} />
        <Many label="Handouts" kind="handout" ids={d.handoutIds ?? []} onChange={(handoutIds) => set({ handoutIds })} />
        <Field label="Das weiß die Gruppe danach" hint="Beim Spielen gibst du es mit einem Tipp als Notiz an die Gruppe weiter."><TextArea rows={3} value={d.playerNotes} onChange={(playerNotes) => set({ playerNotes })} /></Field>
        <div className="feld"><span>Schlagwörter</span><TagsInput value={scene.tags} onChange={(tags) => put({ tags })} /></div>
      </>}
      {tab === 'verlauf' && <Versions scene={scene} />}
    </div>
    <div className="reihe ab-fuss"><ConfirmButton size="klein" onConfirm={() => { onClose(); void (adv ? removeParts(adv, [scene.id], []) : db.entities.update(scene.id, { deletedAt: Date.now() })); }}>Szene löschen</ConfirmButton></div>
  </div></Drawer>;
}
const isAdventure = (e: Entity<any>) => e.data.level === 'abenteuer';

function Many({ label, kind, ids, onChange }: { label: string; kind: 'npc' | 'handout'; ids: Id[]; onChange: (ids: Id[]) => void }) {
  return <div className="feld"><span>{label}</span>{!!ids.length && <div className="reihe">{ids.map((id) => <Chip key={id} onRemove={() => onChange(ids.filter((x) => x !== id))}><EntityChip id={id} fallback="Gelöscht" /></Chip>)}</div>}<EntityPicker key={ids.length} kind={kind} exclude={ids} onChange={(id) => { if (id) onChange([...ids, id]); }} /></div>;
}
function MusicField({ value, onChange }: { value?: string | null; onChange: (v: string | null) => void }) {
  const lists = useEntities('playlist') ?? [], own = lists.map((l) => ({ value: l.id, label: `Playlist: ${l.name}` }));
  return <Field label="Musik"><Select label="Musik" empty="Keine, laufende Musik bleibt" value={value?.replace(/^eingebaut:/, '')} onChange={(v) => onChange(v || null)} options={[...MOODS, ...own]} /></Field>;
}
function Flowing({ scene, scenes, set }: { scene: Scene; scenes: Scene[]; set: (d: Partial<SceneData>) => void }) {
  const d = scene.data, adv = d.adventureId ?? '', list = d.checklist ?? [], [item, setItem] = useState('');
  const add = () => { if (item.trim()) { set({ checklist: [...list, { id: newId(), text: item.trim(), done: false }] }); setItem(''); } };
  const to = scenes.filter((s) => s.id !== scene.id && !d.next.some((n) => n.to === s.id)).map((s) => ({ value: s.id, label: s.name }));
  return <>
    <div className="feld"><span>Checkliste</span>{list.map((c) => <div key={c.id} className="ab-punkt"><input type="checkbox" checked={c.done} aria-label={`${c.text} erledigt`} onChange={(e) => set({ checklist: list.map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x)) })} /><TextInput aria-label="Punkt" value={c.text} onChange={(text) => set({ checklist: list.map((x) => (x.id === c.id ? { ...x, text } : x)) })} /><IconButton size="klein" icon={Close} label="Punkt entfernen" onClick={() => set({ checklist: list.filter((x) => x.id !== c.id) })} /></div>)}
      <div className="ab-punkt"><input className="eingabe" value={item} placeholder="Neuer Punkt, Enter" aria-label="Neuer Punkt" onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} /><IconButton size="klein" icon={Plus} label="Punkt hinzufügen" onClick={add} /></div></div>
    <div className="feld"><span>Wie geht es weiter?</span>{d.next.map((n) => <div key={n.id} className="ab-wahlzeile"><b>{scenes.find((s) => s.id === n.to)?.name ?? 'Szene in einem anderen Abenteuer oder gelöscht'}</b><IconButton size="klein" icon={Close} label="Verbindung lösen" onClick={() => void removeParts(adv, [], [{ from: scene.id, id: n.id }])} /><TextInput aria-label="Wahl der Gruppe" placeholder="Wahl der Gruppe" value={n.label} onChange={(label) => void editEdge(adv, scene.id, n.id, { label })} /><TextInput aria-label="Nur wenn" placeholder="Nur wenn …" value={n.condition} onChange={(condition) => void editEdge(adv, scene.id, n.id, { condition })} /></div>)}
      {!!to.length && <Select label="Weiter mit Szene" empty="Mit einer Szene verbinden" value="" options={to} onChange={(id) => { if (id) void record(adv, 'Verbinden', [scene.id], async () => { await updateEntity<'scene'>(scene.id, (e) => { e.data.next.push({ id: newId(), to: id }); }); }); }} />}</div>
    <Field label="Voraussetzung" hint="Was muss passiert sein, damit diese Szene spielt?"><TextInput value={d.condition} onChange={(condition) => set({ condition })} /></Field>
    <Field label="Folge" hint="Wird nach der Szene gezeigt und ins Protokoll geschrieben."><TextArea rows={2} value={d.consequence} onChange={(consequence) => set({ consequence })} /></Field>
    <Trigger scene={scene} set={set} />
    <div className="feld"><span>Geschätzte Dauer in Minuten</span><NumberInput label="Dauer in Minuten" min={0} step={5} value={d.minutes ?? 0} onChange={(minutes) => set({ minutes })} /></div>
  </>;
}
function Trigger({ scene, set }: { scene: Scene; set: (d: Partial<SceneData>) => void }) {
  const t = scene.data.trigger, campaign = useCampaign(), now = campaign?.data.time ?? 0;
  const cal = useLiveQuery(() => campaignCalendar(campaign), [campaign?.data.calendarId]) ?? DEFAULT_CALENDAR;
  const at = t?.at ?? now, day = Math.floor(at / DAY) - Math.floor(now / DAY), minute = ((at % DAY) + DAY) % DAY;
  const time = (dd: number, m: number) => set({ trigger: { kind: 'zeit', at: (Math.floor(now / DAY) + dd) * DAY + m } });
  return <div className="feld"><span>Beginnt von selbst</span><Select label="Auslöser" empty="Nein, nur über die Geschichte" value={t?.kind} onChange={(k) => set({ trigger: !k ? null : k === 'zeit' ? { kind: k, at: now + 60 } : k === 'zufall' ? { kind: k, chance: 10 } : { kind: k, event: TRIGGERS[0].value } })} options={[{ value: 'zeit', label: 'Zu einer Zeit in der Spielwelt' }, { value: 'zufall', label: 'Zufällig, während Zeit vergeht' }, { value: 'ausloeser', label: 'Wenn etwas geschieht' }]} />
    {t?.kind === 'zeit' && <><div className="reihe"><span>In</span><NumberInput label="Tage ab heute" value={day} onChange={(v) => time(v, minute)} /><span>Tagen um</span><input type="time" className="eingabe" style={{ width: 130 }} aria-label="Uhrzeit" value={formatTime(at, cal)} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (Number.isFinite(h + m)) time(day, h * 60 + m); }} /></div><small>{formatDate(at, cal)}, {formatTime(at, cal)} Uhr{at <= now ? '. Dieser Zeitpunkt ist schon vorbei.' : ''}</small></>}
    {t?.kind === 'zufall' && <div className="reihe"><NumberInput label="Chance in Prozent" min={1} max={100} step={5} value={t.chance} onChange={(chance) => set({ trigger: { ...t, chance } })} /><span>Prozent je Stunde Spielzeit</span></div>}
    {t?.kind === 'ausloeser' && <><Select label="Ereignis" value={t.event} onChange={(event) => set({ trigger: { ...t, event } })} options={TRIGGERS} /><TextInput aria-label="Nur bei diesem Namen" placeholder="Nur bei diesem Namen (leer: immer)" value={scene.data.triggerName} onChange={(triggerName) => set({ triggerName })} /></>}
  </div>;
}

const LABELS: Record<string, string> = { name: 'Titel', secret: 'Nur für dich', body: 'Beschreibung', image: 'Bild', tags: 'Schlagwörter', readAloud: 'Vorlesetext', checklist: 'Checkliste', next: 'Wege', type: 'Art', consequence: 'Folge', condition: 'Voraussetzung', placeId: 'Ort', npcIds: 'Personen', mapId: 'Karte', encounterId: 'Begegnung', music: 'Musik', trigger: 'Auslöser', minutes: 'Dauer', playerNotes: 'Wissen der Gruppe', handoutIds: 'Handouts' };
const differs = (a: Entity<any>, b: Entity<any>) => Object.keys(LABELS).filter((k) => { const g = (e: any) => JSON.stringify(k in e && e[k] !== undefined ? e[k] : e.data[k]) ?? ''; return g(a) !== g(b); }).map((k) => LABELS[k]);
function Versions({ scene }: { scene: Scene }) {
  const list = useLiveQuery(async () => (await db.versions.where('entityId').equals(scene.id).sortBy('at')).reverse(), [scene.id]);
  if (!list) return null;
  const rows = list.map((v) => ({ v, diff: differs(v.snapshot, scene) })).filter((x) => x.diff.length);
  if (!rows.length) return <p className="leise">Noch keine frühere Fassung. Die App merkt sich beim Schreiben höchstens eine je Minute.</p>;
  const restore = async (snap: Entity<any>) => {
    const before = structuredClone(scene), back = (s: Entity<any>) => updateEntity<'scene'>(scene.id, (e) => { for (const k of ['name', 'secret', 'body', 'image', 'tags'] as const) (e as any)[k] = structuredClone(s[k]); const { x, y, done, chosen, adventureId, order } = e.data; e.data = { ...structuredClone(s.data), x, y, done, chosen, adventureId, order }; });
    await back(snap); toast('Fassung wiederhergestellt.', { tone: 'gut', action: { label: 'Rückgängig', run: () => void back(before) } });
  };
  return <div className="stapel">{rows.map(({ v, diff }) => <article key={v.id} className="ab-fassung"><header><b>{new Date(v.at).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b><Button size="klein" onClick={() => void restore(v.snapshot)}>Wiederherstellen</Button></header><p>Anders als jetzt: {diff.join(', ')}</p>{(v.snapshot.data as SceneData).readAloud && <blockquote>{teaser((v.snapshot.data as SceneData).readAloud, 160)}</blockquote>}</article>)}</div>;
}
