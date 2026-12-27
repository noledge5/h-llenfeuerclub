import { useRef } from 'react';
import { createEntity, updateEntity } from '@/core/db';
import { useEntity, useSetting } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import type { Id } from '@/core/types';
import { useDraft } from '@/ui';
import { useInstance } from '../instance';

const COLORS = [{ id: 'pergament', name: 'Pergament' }, { id: 'glut', name: 'Glut' }, { id: 'moos', name: 'Moos' }, { id: 'nebel', name: 'Nebel' }];
/** Free note. Saved as a normal note of the campaign, so the search finds it. */
export default function Notizzettel({ campaignId }: WidgetProps) {
  const { key } = useInstance();
  const [note, setNote] = useSetting<{ id: Id | null; color: string }>(`zettel:${campaignId}:${key}`, { id: null, color: 'pergament' });
  const e = useEntity(note.id), making = useRef<Promise<Id> | null>(null);
  const title = (t: string) => t.trim().split('\n')[0].replace(/^[#\-*\s]+/, '').slice(0, 60) || 'Notizzettel';
  const [text, setText, flush] = useDraft(e && !e.deletedAt ? e.body ?? '' : '', (v) => { void (async () => {
    if (e && !e.deletedAt) { await updateEntity(e.id, { name: title(v), body: v }); return; }
    if (making.current) { await updateEntity(await making.current, { name: title(v), body: v }); return; }
    if (!v.trim()) return;
    making.current = createEntity('note', { name: title(v), body: v, campaignId, tags: ['Notizzettel'] }).then((n) => n.id);
    setNote({ ...note, id: await making.current });
  })(); });
  return <div className={`zettel ${note.color}`}>
    <textarea aria-label="Notizzettel" placeholder="Schnell notieren: Namen, Schulden, Drohungen …" value={text} onChange={(ev) => setText(ev.target.value)} onBlur={flush} />
    <div className="zettel-farben" role="group" aria-label="Papier">{COLORS.map((c) => <button key={c.id} type="button" className={c.id} aria-label={c.name} aria-pressed={note.color === c.id} onClick={() => setNote({ ...note, color: c.id })} />)}</div>
  </div>;
}
