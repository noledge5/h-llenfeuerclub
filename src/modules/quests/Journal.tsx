import { useState } from 'react';
import Book from '~icons/game-icons/open-book';
import Flag from '~icons/game-icons/flag-objective';
import Quill from '~icons/game-icons/quill-ink';
import Glass from '~icons/game-icons/magnifying-glass';
import Scroll from '~icons/game-icons/tied-scroll';
import Diary from '~icons/game-icons/notebook';
import Show from '~icons/lucide/monitor-up';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import { formatDate } from '@/core/clock';
import { createEntity, newId, updateEntity } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { CalendarData, Entity, Id } from '@/core/types';
import { forPlayers } from '@/core/visibility';
import { Button, Chip, ConfirmButton, EntityPicker, IconButton, Markdown, Panel, Select, TextArea, TextInput } from '@/ui';
import { byImportance, isClosed, type Quest, rewardText, statusInfo } from './logic';
import { Seal } from './meta';
import { showQuest } from './QuestDetail';

export interface JournalEntry { id: Id; at: number; text: string; by?: string }
/** Older or foreign data may hold plain text. */
export const entries = (v: unknown): JournalEntry[] => (Array.isArray(v) ? v.filter((x) => x && typeof x.text === 'string') : typeof v === 'string' && v.trim() ? [{ id: 'alt', at: 0, text: v }] : []);
const real = (at: number) => (at ? new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : '');

function NoteList({ list, onAdd, onRemove, label, by }: { list: JournalEntry[]; onAdd: (text: string) => void; onRemove: (id: Id) => void; label: string; by?: boolean }) {
  const [t, setT] = useState('');
  const add = () => { if (t.trim()) { onAdd(t.trim()); setT(''); } };
  return <div>
    <div className="quests-notiz"><input className="eingabe" aria-label={label} placeholder={label} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} /><Button icon={Plus} onClick={add} disabled={!t.trim()}>Notieren</Button></div>
    {[...list].reverse().slice(0, 60).map((n) => <article key={n.id}><div className="kopfzeile"><time style={{ flex: 1 }}>{[by && n.by, real(n.at)].filter(Boolean).join(', ')}</time><ConfirmButton size="klein" variant="geist" icon={Trash} aria-label="Notiz entfernen" ask="Weg damit" onConfirm={() => onRemove(n.id)} /></div><p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></article>)}
  </div>;
}

export function Journal({ quests, cal }: { quests: Quest[]; cal?: CalendarData }) {
  const campaign = useCampaign();
  const heroes = useEntities('character', { scope: 'kampagne' }) ?? [];
  const [who, setWho] = useState<Id>('');
  const clues = useEntities('note', { scope: 'kampagne', filter: (e) => e.tags.includes('hinweis'), sort: (a, b) => b.createdAt - a.createdAt }) ?? [];
  const handouts = useEntities('handout', { scope: 'kampagne', sort: (a, b) => b.updatedAt - a.updatedAt }) ?? [];
  const hero = heroes.find((h) => h.id === who);
  const open = <T extends Entity<any>>(l: T[]) => l.map((e) => forPlayers(e, who || null)).filter((e): e is Entity<any> => !!e);
  const known = open([...quests].sort(byImportance)), found = open(clues), letters = open(handouts).slice(0, 40);
  const hidden = clues.filter((c) => !found.some((f) => f.id === c.id));
  const cid = campaign?.id ?? null;
  const shared = entries(campaign?.data.journal), own = entries(hero?.data.journal);
  const [title, setTitle] = useState('');
  const clue = async () => { if (!title.trim()) return; await createEntity('note', { name: title.trim(), campaignId: cid, tags: ['hinweis'], source: 'eigen' }); setTitle(''); };
  const find = async (e: Entity<any>) => { await updateEntity(e.id, (x: Entity<any>) => { x.data.foundAt = campaign?.data.time ?? null; if (who) x.knownBy = [...new Set([...(x.knownBy ?? []), who])]; else x.visibility = 'players'; }); toast(`Hinweis gefunden: ${e.name}`, { tone: 'gut' }); };
  const showAll = async () => {
    const text = known.filter((q) => !isClosed(q.data.status)).slice(0, 8).map((q) => `${q.name}\n${(q.data.goals as any[]).map((g) => `${g.done ? '✓' : '•'} ${g.text}`).join('\n')}`).join('\n\n');
    await setStage({ mode: 'titel', title: 'Eure Aufgaben', text, entityId: null });
    toast('Die offenen Quests sind auf dem Spielerbildschirm.', { tone: 'gut' });
  };
  return <>
    <div className="reihe"><Select label="Sicht von" value={who} onChange={(v) => setWho(v as Id)} empty="Sicht der ganzen Gruppe" className="quests-sicht" options={heroes.map((h) => ({ value: h.id, label: `Sicht von ${h.name}` }))} />
      <Button icon={Show} variant="haupt" className="rechts" disabled={!known.some((q) => !isClosed(q.data.status))} onClick={() => void showAll()}>Am Spielerbildschirm zeigen</Button></div>
    <div className="quests-buch" data-testid="journal">
      <div>
        <section><h2><Flag aria-hidden />Unsere Aufgaben</h2>
          {known.map((q) => <article key={q.id}><div className="kopfzeile"><Seal type={q.data.type} seed={q.id} size={38} /><h3>{q.name}</h3><Chip>{statusInfo(q.data.status).label}</Chip><IconButton size="klein" icon={Show} label={`${q.name} am Spielerbildschirm zeigen`} onClick={() => void showQuest(quests.find((x) => x.id === q.id)!)} /></div>
            {q.summary && <p>{q.summary}</p>}{!!q.data.goals.length && <ul className="haken">{(q.data.goals as any[]).map((g) => <li key={g.id} className={g.done ? 'fertig' : undefined}><i aria-hidden /><span>{g.text}{g.optional ? ' (wenn möglich)' : ''}</span></li>)}</ul>}{rewardText(q.data.reward) && <p><b>Belohnung:</b> {rewardText(q.data.reward)}</p>}</article>)}
          {!known.length && <p>Noch weiß die Gruppe von nichts. Öffne eine Quest und schalte „Steht im Spielerjournal“ ein.</p>}</section>
        {!!letters.length && <section><h2><Scroll aria-hidden />Schriftstücke</h2>{letters.map((h) => <article key={h.id}><h3>{h.name}</h3>{h.summary && <p>{h.summary}</p>}</article>)}</section>}
      </div>
      <div>
        <section><h2><Glass aria-hidden />Gefundene Hinweise</h2>
          {found.map((c) => <article key={c.id}><h3>{c.name}</h3>{c.summary && <p>{c.summary}</p>}<Markdown text={c.body} />{clues.find((x) => x.id === c.id)?.data.foundAt != null && <time>gefunden am {formatDate((clues.find((x) => x.id === c.id) as Entity<any>).data.foundAt, cal)}</time>}</article>)}
          {!found.length && <p>Noch kein Hinweis gefunden.</p>}</section>
        <section><h2><Book aria-hidden />Gemeinsame Notizen</h2><NoteList by label="Was die Gruppe festhalten will" list={shared} onAdd={(text) => cid && void updateEntity<'campaign'>(cid, (c) => { c.data.journal = [...entries(c.data.journal), { id: newId(), at: Date.now(), text }]; })} onRemove={(id) => cid && void updateEntity<'campaign'>(cid, (c) => { c.data.journal = entries(c.data.journal).filter((x) => x.id !== id); })} /></section>
        {hero && <section><h2><Diary aria-hidden />Privat: {hero.name}</h2><NoteList label={`Nur ${hero.name} und du sehen das`} list={own} onAdd={(text) => void updateEntity<'character'>(hero.id, (c) => { c.data.journal = [...entries(c.data.journal), { id: newId(), at: Date.now(), text }]; })} onRemove={(id) => void updateEntity<'character'>(hero.id, (c) => { c.data.journal = entries(c.data.journal).filter((x) => x.id !== id); })} /></section>}
      </div>
    </div>
    <Panel title="Hinweise, die noch versteckt sind" icon={Quill}><div className="stapel">
      <div className="reihe" style={{ flexWrap: 'nowrap' }}><input className="eingabe" aria-label="Neuer Hinweis" placeholder="Neuer Hinweis: zerrissener Vertrag, Kratzspuren, ein Name im Wirtshausbuch" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void clue(); }} /><Button icon={Plus} disabled={!title.trim()} onClick={() => void clue()}>Hinweis</Button></div>
      {hidden.map((c) => <Clue key={c.id} clue={c} onFound={() => void find(c)} label={hero ? `${hero.name} findet ihn` : 'Gefunden'} />)}
      {!hidden.length && <p className="leise">Leg Hinweise vorab an. Sobald die Gruppe einen findet, tippst du „Gefunden“, und er steht im Journal.</p>}
    </div></Panel>
  </>;
}
function Clue({ clue, onFound, label }: { clue: Entity<any>; onFound: () => void; label: string }) {
  const quest = clue.links.find((l) => l.rel === 'hinweis zu')?.to;
  return <div className="quests-hinweis"><TextInput aria-label="Hinweis" value={clue.name} onChange={(name) => void updateEntity(clue.id, { name: name || 'Hinweis' })} /><TextArea rows={1} aria-label="Was darin steht" placeholder="Was die Gruppe liest oder sieht" value={clue.body} onChange={(body) => void updateEntity(clue.id, { body })} />
    <EntityPicker kind="quest" placeholder="Gehört zu Quest" value={quest} onChange={(id) => void updateEntity(clue.id, (e: Entity<any>) => { e.links = [...e.links.filter((l) => l.rel !== 'hinweis zu'), ...(id ? [{ to: id, rel: 'hinweis zu' }] : [])]; })} /><Button variant="haupt" icon={Glass} onClick={onFound}>{label}</Button></div>;
}
