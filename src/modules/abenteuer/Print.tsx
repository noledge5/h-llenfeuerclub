import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '@/core/db';
import type { Id } from '@/core/types';
import { Button, LinkButton, Markdown, Toggle } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Down from '~icons/lucide/file-down';
import Printer from '~icons/lucide/printer';
import { TYPES } from './Emblem';
import { type Adventure, type Scene, storyOrder, sumMinutes, toMarkdown } from './logic';

/** The whole adventure on paper or as Markdown, with or without secrets. */
export function Print({ adventure: a, scenes }: { adventure: Adventure; scenes: Scene[] }) {
  const [secrets, setSecrets] = useState(true), order = storyOrder(scenes, a.data.startId), nr = new Map(order.map((s, i) => [s.id, i + 1]));
  const ids = [...new Set(scenes.flatMap((s) => [s.data.placeId, ...(s.data.npcIds ?? []), ...s.data.next.map((n) => n.to)]).filter((x): x is Id => !!x))];
  const names = useLiveQuery(async () => new Map((await db.entities.bulkGet(ids)).filter(Boolean).map((e) => [e!.id, e!.name as string])), [ids.join()]) ?? new Map<Id, string>();
  const save = () => { const url = URL.createObjectURL(new Blob([toMarkdown(a, scenes, (id) => names.get(id), { secrets })], { type: 'text/markdown' })), l = document.createElement('a'); l.href = url; l.download = `${a.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Abenteuer'}.md`; l.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
  return <div className="ab-druck">
    <div className="ab-druckleiste reihe"><LinkButton href={`#/m/abenteuer/${a.id}`} icon={Back} variant="geist">Zur Sternenkarte</LinkButton><Button variant="haupt" icon={Printer} onClick={() => print()}>Drucken</Button><Button icon={Down} onClick={save}>Als Markdown sichern</Button><Toggle checked={secrets} onChange={setSecrets}>Mit Geheimnissen</Toggle></div>
    <article className="ab-papier"><h1>{a.name}</h1>{a.summary && <p className="ab-vorspann">{a.summary}</p>}<p className="ab-angaben">{order.length} Szenen{sumMinutes(scenes) > 0 && `, zusammen etwa ${(sumMinutes(scenes) / 60).toFixed(1).replace('.', ',')} Stunden, wenn alles gespielt wird`}</p>
      <Markdown text={a.body} />{secrets && a.secret && <div className="ab-papiergeheim"><b>Nur für die Spielleitung</b><Markdown text={a.secret} /></div>}
      {order.map((s) => <section key={s.id}><h2><span>{nr.get(s.id)}</span>{s.name}</h2><p className="ab-angaben">{[TYPES[s.data.type]?.name, s.data.placeId && names.get(s.data.placeId), s.data.minutes && `etwa ${s.data.minutes} Min.`, s.data.condition && `nur wenn: ${s.data.condition}`].filter(Boolean).join(' · ')}</p>
        {s.data.readAloud && <blockquote>{s.data.readAloud}</blockquote>}<Markdown text={s.body} />
        {!!s.data.npcIds?.length && <p><b>Personen:</b> {s.data.npcIds.map((i) => names.get(i)).filter(Boolean).join(', ')}</p>}
        {secrets && s.secret && <div className="ab-papiergeheim"><b>Nur für die Spielleitung</b><Markdown text={s.secret} /></div>}
        {!!s.data.checklist?.length && <ul className="ab-kaestchen">{s.data.checklist.map((c) => <li key={c.id}>{c.done ? '☒' : '☐'} {c.text}</li>)}</ul>}
        {!!s.data.next.length && <ul className="ab-weiter">{s.data.next.map((n) => <li key={n.id}>{n.label || 'Weiter'}{n.condition && ` (nur wenn: ${n.condition})`}: <b>{nr.has(n.to) && `${nr.get(n.to)}. `}{names.get(n.to)}</b></li>)}</ul>}
        {secrets && s.data.consequence && <p><b>Folge:</b> {s.data.consequence}</p>}</section>)}
    </article></div>;
}
