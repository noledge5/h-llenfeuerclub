import Play from '~icons/lucide/play'; import Trash from '~icons/lucide/trash'; import Copy from '~icons/lucide/save'; import X from '~icons/lucide/x'; import Notes from '~icons/game-icons/musical-notes';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { useEntities, useSetting } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityChip, EntityPicker, Field, IconButton, Panel, TextInput, Toggle } from '@/ui';
import { moodById } from './catalog';
import { layerName, playMusic, useKlang } from './engine';
import { REACTIONS, REACTION_KEY } from './reactions';

export function Automatik({ openId }: { openId?: string }) {
  const [on, setOn] = useSetting<Record<string, boolean>>(REACTION_KEY, {}), presets = useEntities('sound', { scope: 'kampagne', filter: (e) => e.data.type === 'stimmung' }) as Entity<'sound'>[] | undefined;
  return <div className="kl-automatik"><Panel title="Was von selbst klingt"><div className="kl-schalter">{REACTIONS.map((r) => <Toggle key={r.id} checked={on[r.id] !== false} onChange={(v) => setOn({ ...on, [r.id]: v })}><b>{r.name}</b><small>{r.text}</small></Toggle>)}</div></Panel>
    <Panel title="Gespeicherte Stimmungen">{presets && !presets.length ? <EmptyState icon={Notes} title="Noch keine Stimmung gespeichert" action={<a className="knopf haupt" href="#/m/klang">Zum Klangpult</a>}>Stell am Klangpult Musik und Umgebung ein und tippe auf „Stimmung speichern“. Hier weist du sie dann Orten und Szenen zu.</EmptyState> : <div className="stapel">{presets?.map((e) => <Stimmung key={e.id} e={e} open={e.id === openId} />)}</div>}</Panel></div>;
}
function Stimmung({ e, open }: { e: Entity<'sound'>; open: boolean }) {
  const s = useKlang(), put = (data: Partial<Entity<'sound'>['data']>) => void updateEntity<'sound'>(e.id, { data }), d = e.data;
  const list = (key: 'placeIds' | 'sceneIds', kind: 'place' | 'scene', label: string) => { const ids = d[key] ?? []; return <Field label={label}><div className="stapel" style={{ gap: 4 }}>{ids.length > 0 && <div className="reihe">{ids.map((id) => <span key={id} className="marke"><EntityChip id={id} fallback="Gelöscht" /><IconButton size="klein" icon={X} label="Zuweisung lösen" onClick={(ev) => { ev.preventDefault(); put({ [key]: ids.filter((x) => x !== id) }); }} /></span>)}</div>}<EntityPicker kind={kind} allowCreate={false} exclude={ids} onChange={(id) => id && put({ [key]: [...ids, id] })} /></div></Field>; };
  return <div className={`kl-stimmung${open ? ' an' : ''}`}><div className="reihe" style={{ flexWrap: 'nowrap' }}><TextInput aria-label="Name der Stimmung" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /><IconButton icon={Play} label={`${e.name} spielen`} onClick={() => void playMusic(e.id)} /></div>
    <p>{[d.music ? moodById(d.music)?.name ?? 'Eigene Musik' : 'Ohne Musik', ...(d.layers ?? []).map((l) => `${layerName(l.id)} ${Math.round(l.volume * 100)} %`)].join(', ')}</p>
    <div className="kl-zuweisen">{list('placeIds', 'place', 'Spielt an diesen Orten')}{list('sceneIds', 'scene', 'Spielt in diesen Szenen')}</div>
    <div className="reihe"><Button size="klein" icon={Copy} disabled={!s.music && !s.layers.length} onClick={() => { put({ music: s.music?.id ?? null, layers: s.layers, musicLevel: s.musicLevel }); toast(`„${e.name}“ spielt jetzt, was gerade läuft.`); }}>Mit dem Laufenden überschreiben</Button><ConfirmButton size="klein" icon={Trash} onConfirm={() => { void deleteEntity(e.id); toast(`„${e.name}“ gelöscht.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div></div>;
}
