import { useEffect, useMemo, useState } from 'react';
import { createEntity } from '@/core/db';
import { type GeneratorDef, generators } from '@/core/generate';
import { moduleById } from '@/core/registry';
import { toast } from '@/core/store';
import type { WidgetProps } from '@/core/registry';
import { Button, EmptyState, IconButton, LinkButton } from '@/ui';
import Dice from '~icons/game-icons/perspective-dice-six-faces-random';
import Copy from '~icons/lucide/copy';
import Save from '~icons/lucide/save';
import Again from '~icons/lucide/refresh-cw';
import { readResult, type Found } from '../result';

export default function Zufall({ campaignId }: WidgetProps) {
  const [, tick] = useState(0), [list, setList] = useState<(Found & { id: number; gen: GeneratorDef })[]>([]), [busy, setBusy] = useState('');
  // generators register while the app starts: look again until some are there
  useEffect(() => { if (generators().length) return; const t = setInterval(() => { tick((n) => n + 1); if (generators().length) clearInterval(t); }, 700); return () => clearInterval(t); }, []);
  const all = generators(), groups = useMemo(() => { const m = new Map<string, GeneratorDef[]>(); for (const g of all) m.set(g.group ?? 'Allgemein', [...(m.get(g.group ?? 'Allgemein') ?? []), g]); return [...m]; }, [all.length]);
  const run = async (g: GeneratorDef) => { setBusy(g.id); try { const r = readResult(await g.run({}), g.title); setList((l) => [{ ...r, id: Date.now() + Math.random(), gen: g }, ...l].slice(0, 6)); } catch (e) { toast(`${g.title}: ${(e as Error).message}`, { tone: 'gefahr' }); } setBusy(''); };
  if (!all.length) return <EmptyState icon={Dice} title="Noch kein Generator bereit" action={moduleById('generatoren') ? <LinkButton href="#/m/generatoren">Zum Zufall</LinkButton> : undefined}>Sobald ein Modul Zufallsgeneratoren mitbringt, stehen sie hier als Knöpfe.</EmptyState>;
  const [now, ...before] = list;
  return <div className="zufall">
    {now && <article className="zufall-fund"><div className="reihe"><b>{now.title}</b><span className="rechts" /><IconButton size="klein" icon={Again} label="Nochmal" onClick={() => void run(now.gen)} /><IconButton size="klein" icon={Copy} label="Kopieren" onClick={() => { void navigator.clipboard?.writeText(`${now.title}\n${now.text}`); toast('Kopiert'); }} /><IconButton size="klein" icon={Save} label="Als Notiz sichern" onClick={async () => { await createEntity('note', { name: now.title, body: now.text, campaignId, tags: ['Zufall'] }); toast('Als Notiz gesichert', { tone: 'gut' }); }} /></div>{now.text && <p>{now.text}</p>}</article>}
    <div className="zufall-knoepfe">{groups.map(([name, gs]) => <div key={name}>{groups.length > 1 && <small>{name}</small>}<div>{gs.map((g) => <Button key={g.id} size="klein" disabled={busy === g.id} onClick={() => void run(g)}>{g.title}</Button>)}</div></div>)}</div>
    {before.length > 0 && <ul className="zufall-vorher">{before.map((b) => <li key={b.id}><button type="button" onClick={() => setList((l) => [b, ...l.filter((x) => x.id !== b.id)])}><b>{b.title}</b> {b.text.slice(0, 90)}</button></li>)}</ul>}
  </div>;
}
