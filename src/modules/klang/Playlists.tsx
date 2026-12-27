import { useState } from 'react';
import Plus from '~icons/lucide/plus'; import Play from '~icons/lucide/play'; import Stop from '~icons/lucide/square'; import Up from '~icons/lucide/arrow-up'; import Down from '~icons/lucide/arrow-down'; import X from '~icons/lucide/x'; import Trash from '~icons/lucide/trash'; import Notes from '~icons/game-icons/musical-notes';
import { createEntity, deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, PlaylistData } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityRow, Field, IconButton, ListDetail, Panel, Select, Slider, TextInput, Toggle } from '@/ui';
import { MOODS } from './catalog';
import { playMusic, useKlang } from './engine';

export function Playlists({ openId }: { openId?: string }) {
  const campaign = useCampaignId(), lists = useEntities('playlist'), e = lists?.find((l) => l.id === openId), s = useKlang();
  const add = async () => { const n = await createEntity('playlist', { name: 'Neue Playlist', campaignId: campaign }); navigate(`m/klang/${n.id}`); };
  if (!lists) return null;
  if (!lists.length) return <EmptyState icon={Notes} title="Noch keine Playlist" action={<Button variant="haupt" icon={Plus} onClick={add}>Playlist anlegen</Button>}>Reihe eingebaute Stücke und eigene Musik aneinander, gemischt oder der Reihe nach.</EmptyState>;
  return <ListDetail open={!!e} list={<><Button icon={Plus} onClick={add}>Playlist anlegen</Button>{lists.map((l) => <EntityRow key={l.id} entity={l} href={`#/m/klang/${l.id}`} active={l.id === openId} sub={`${l.data.tracks.length} ${l.data.tracks.length === 1 ? 'Stück' : 'Stücke'}${s.music?.id === l.id ? ', spielt gerade' : ''}`} />)}</>}>
    {e ? <Editor key={e.id} e={e} /> : <EmptyState icon={Notes} title="Wähle links eine Playlist" />}</ListDetail>;
}
function Editor({ e }: { e: Entity<'playlist'> }) {
  const own = (useEntities('sound', { filter: (x) => x.data.type === 'datei' && x.data.channel === 'musik' }) ?? []) as Entity<'sound'>[], [pick, setPick] = useState(''), d = e.data, s = useKlang();
  const change = (f: (d: PlaylistData) => void) => void updateEntity<'playlist'>(e.id, (x) => f(x.data)), playing = s.music?.id === e.id;
  const options = [...own.map((o) => ({ value: o.id, label: o.name })), ...MOODS.map((m) => ({ value: `eingebaut:${m.id}`, label: `${m.name} (eingebaut)` }))];
  const move = (i: number, by: number) => change((x) => { const [t] = x.tracks.splice(i, 1); x.tracks.splice(i + by, 0, t); });
  return <Panel title={e.name} actions={<><Button variant="haupt" icon={playing ? Stop : Play} disabled={!d.tracks.length} onClick={() => void playMusic(playing ? null : e.id)}>{playing ? 'Ausblenden' : 'Abspielen'}</Button><ConfirmButton icon={Trash} onConfirm={() => { void deleteEntity(e.id); navigate('m/klang?ansicht=listen'); toast(`„${e.name}“ gelöscht.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></>}>
    <div className="stapel"><Field label="Name"><TextInput value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /></Field>
      <div className="reihe" style={{ gap: 20 }}><Toggle checked={d.shuffle} onChange={(v) => change((x) => { x.shuffle = v; })}>Mischen</Toggle><Toggle checked={d.loop !== false} onChange={(v) => change((x) => { x.loop = v; })}>Von vorn beginnen</Toggle><label className="kl-inline"><span>Lautstärke</span><Slider label="Lautstärke der Playlist" min={0} max={1.5} step={0.05} value={d.volume ?? 1} onChange={(v) => change((x) => { x.volume = v; })} /></label></div>
      <ol className="kl-stuecke">{d.tracks.map((t, i) => <li key={t.id}><b>{t.name}</b><Slider label={`Lautstärke von ${t.name}`} min={0} max={1.5} step={0.05} value={t.volume ?? 1} onChange={(v) => change((x) => { x.tracks[i].volume = v; })} /><IconButton size="klein" icon={Up} label="Nach oben" disabled={!i} onClick={() => move(i, -1)} /><IconButton size="klein" icon={Down} label="Nach unten" disabled={i === d.tracks.length - 1} onClick={() => move(i, 1)} /><IconButton size="klein" icon={X} label="Aus der Playlist nehmen" onClick={() => change((x) => { x.tracks.splice(i, 1); })} /></li>)}</ol>
      <div className="reihe" style={{ flexWrap: 'nowrap' }}><Select label="Stück wählen" value={pick} empty="Stück wählen" options={options} onChange={setPick} /><Button icon={Plus} disabled={!pick} onClick={() => { const o = options.find((x) => x.value === pick)!; change((x) => { x.tracks.push({ id: newId(), src: o.value, name: o.label.replace(' (eingebaut)', '') }); }); }}>Anhängen</Button></div>
      <p className="leise">Zwischen zwei Stücken wird 3 Sekunden überblendet. Szenen und Begegnungen können diese Playlist als Musik nutzen.</p></div>
  </Panel>;
}
