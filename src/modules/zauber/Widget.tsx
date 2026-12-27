import { useMemo, useState } from 'react';
import Tome from '~icons/game-icons/spell-book';
import { useCampaign, useEntities } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { EmptyState, LinkButton, SearchInput } from '@/ui';
import { Blatt } from './Blatt';
import { levelText, schoolOf } from './logic';
import { Sigil } from './Sigil';
import './zauber.css';

/** Look up a spell on the dashboard or the DM screen. Favourites come first. */
export default function Widget() {
  const all = useEntities('spell'), rules = useCampaign()?.data.rules, [q, setQ] = useState(''), [id, setId] = useState('');
  const s = q.trim().toLowerCase(), hits = useMemo(() => (all ?? []).filter((e) => (s ? `${e.name} ${e.data.en ?? ''}`.toLowerCase().includes(s) : e.favorite)).sort((a, b) => Number(b.name.toLowerCase().startsWith(s)) - Number(a.name.toLowerCase().startsWith(s))).slice(0, 30), [all, s]);
  const open = all?.find((e) => e.id === id);
  if (open) return <div className="stapel zb-widget"><div className="reihe"><button type="button" className="knopf klein" onClick={() => setId('')}>Zurück</button><LinkButton size="klein" href={moduleHref('zauber', open.id)}>Im Grimoire öffnen</LinkButton></div><Blatt spell={open} rules={rules} small /></div>;
  return <div className="stapel zb-widget"><SearchInput value={q} onChange={setQ} placeholder="Zauber suchen" />{hits.map((e) => <button key={e.id} type="button" className="zb-zeile frei" style={{ '--schein': schoolOf(e.data.school).light } as any} onClick={() => setId(e.id)}><Sigil school={e.data.school} size={34} /><div><b>{e.name}</b><small>{levelText(e.data.level)}, {e.data.range}</small></div></button>)}
    {all && !hits.length && <EmptyState icon={Tome} title={s ? 'Nichts gefunden' : 'Nachschlagen'}>{s ? 'Kein Zauber heißt so.' : 'Tippe einen Namen ein. Gemerkte Zauber stehen hier von selbst.'}</EmptyState>}</div>;
}
