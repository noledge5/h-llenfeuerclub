import { useEffect, useState } from 'react';
import type { WidgetProps } from '@/core/registry';
import { useEntities, useSetting } from '@/core/hooks';
import { Button } from '@/ui';
import DiceIcon from '~icons/game-icons/perspective-dice-six-faces-random';
import Pencil from '~icons/lucide/settings-2';
import type { GenResult } from './engine';
import { GEN_ICON } from './icons';
import { GENERATORS, metaOf } from './meta';
import { rollOwn, runGenerator } from './run';
import './generatoren.css';

const START = ['name', 'npc', 'geruecht', 'taschen', 'wildmagie', 'taverne'];
/** Favourites as buttons, one tap rolls. */
export default function Widget(_: WidgetProps) {
  const [favs, setFavs] = useSetting<string[]>('zufall-schirm', START);
  const own = useEntities('table');
  const [edit, setEdit] = useState(false);
  const [result, setResult] = useState<{ name: string; lines: { label?: string; text: string }[] } | null>(null);
  const show = (r: GenResult) => setResult({ name: r.name, lines: r.parts.map((p) => ({ label: p.label, text: p.text })) });
  const go = async (id: string) => { if (metaOf(id)) show(await runGenerator(id)); else { const t = own?.find((x) => x.id === id); if (t) setResult({ name: t.name, lines: [{ text: (await rollOwn(t)).text || 'Diese Tabelle hat noch keine Zeilen.' }] }); } };
  useEffect(() => { void runGenerator('geruecht').then(show); }, []);
  const toggle = (id: string) => setFavs(favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id]);
  const all = [...GENERATORS.map((g) => ({ id: g.id, title: g.title })), ...(own ?? []).map((t) => ({ id: t.id, title: t.name }))];
  if (edit) return <div className="zufall-mini"><div className="zufall-mini-tasten" style={{ overflow: 'auto', flex: 1 }}>{all.map((g) => <button type="button" key={g.id} aria-pressed={favs.includes(g.id)} style={favs.includes(g.id) ? { borderColor: 'var(--glut)', background: 'color-mix(in srgb, var(--glut) 24%, var(--nacht-3))' } : undefined} onClick={() => toggle(g.id)}>{g.title}</button>)}</div><Button size="klein" variant="haupt" onClick={() => setEdit(false)}>Fertig</Button></div>;
  return <div className="zufall-mini">
    <div className="zufall-mini-tasten">{all.filter((g) => favs.includes(g.id)).map((g) => { const I = GEN_ICON[g.id] ?? DiceIcon; return <button type="button" key={g.id} onClick={() => void go(g.id)}><I aria-hidden />{g.title}</button>; })}<button type="button" aria-label="Auswahl ändern" title="Auswahl ändern" onClick={() => setEdit(true)}><Pencil aria-hidden /></button></div>
    {result && <div className="zufall-mini-karte" aria-live="polite"><h4>{result.name}</h4>{result.lines.map((l, i) => <p key={i}>{l.label && <b>{l.label}: </b>}{l.text}</p>)}</div>}
  </div>;
}
