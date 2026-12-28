import { useEffect, useMemo, useRef, useState } from 'react';
import { useCampaignId } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import { Button, Field, LinkButton, NumberInput, Segmented, Select, TextInput, Toggle } from '@/ui';
import BackIcon from '~icons/lucide/arrow-left';
import DiceIcon from '~icons/lucide/dices';
import PenIcon from '~icons/lucide/brush';
import TableIcon from '~icons/game-icons/checkered-diamond';
import { createFromGenerator } from './backen';
import { createDecks } from './decks';
import { GENERATORS, generatorById, initialOptions } from './gen';
import { freshSeed } from './rng';
import { fontsReady, renderAll } from './render/compose';

export function Erzeugen({ type, seed: first }: { type: string; seed?: number }) {
  const g = generatorById(type)!, campaign = useCampaignId(), [deck, setDeck] = useState(0), [seed, setSeed] = useState(first ?? freshSeed()), [opts, setOpts] = useState<Record<string, any>>(() => initialOptions(g)), [name, setName] = useState<string | null>(null), [cr, setCr] = useState<[number, number]>([0, 2]), [busy, setBusy] = useState(false);
  const all = useMemo(() => g.run(seed, opts), [g, seed, opts]), decks = all.decks ?? [], res = decks[Math.min(deck, decks.length - 1)]?.res ?? all, canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let on = true; void fontsReady().then(() => { const c = canvas.current; if (!on || !c) return; const k = Math.min(48, Math.ceil(2200 / res.doc.w)); c.width = res.doc.w * k; c.height = res.doc.h * k; renderAll(c.getContext('2d')!, res.doc, k); }); return () => { on = false; }; }, [res]);
  const title = name ?? res.name, foes = opts.gefahr && (decks.length ? decks.some((d) => d.res.spawns.length) : res.spawns.length > 0);
  const take = async (to: 'spieltisch' | 'karteneditor') => {
    if (busy) return; setBusy(true);
    try {
      const label = title.trim() || res.name, many = decks.length > 1, made = many ? await createDecks(all, label, campaign, foes ? cr : null) : await createFromGenerator(all, label, campaign, foes ? cr : null), { foes: n, empty } = made, map = 'maps' in made ? made.maps[Math.min(deck, decks.length - 1)] : made.map, what = many ? `${decks.length} Decks angelegt, die Treppen führen hin und her` : 'Karte angelegt';
      toast(empty ? `${what}. Im Bestiarium passt kein Monster zu dieser Stärke, deshalb stehen keine Gegner darauf.` : n ? `${what}. ${n} Gegner warten versteckt.` : `${what}.`, { tone: empty ? 'warnung' : 'gut' });
      navigate(`m/${to}/${map.id}`);
    } catch (e) { toast((e as Error).message, { tone: 'gefahr' }); setBusy(false); }
  };
  return <div className="ke-erzeugen">
    <div className="ke-schau"><canvas ref={canvas} role="img" aria-label={`Vorschau: ${title}`} data-zahl={seed} /></div>
    <aside><div className="ke-aside">
      <div className="reihe"><LinkButton size="klein" variant="geist" icon={BackIcon} href="#/m/karteneditor">Alle Karten</LinkButton></div>
      <nav className="ke-arten" aria-label="Kartenart">{GENERATORS.map((x) => <a key={x.id} href={`${moduleHref('karteneditor', 'neu')}/${x.id}`} aria-current={x.id === type ? 'page' : undefined}>{x.title}</a>)}</nav>
      <Button className="ke-wurf" size="gross" icon={DiceIcon} onClick={() => { setSeed(freshSeed()); setName(null); }}>Neu würfeln</Button>
      {decks.length > 1 && <div className="feld"><span>Deck</span><Segmented label="Deck" value={String(Math.min(deck, decks.length - 1))} onChange={(v) => setDeck(Number(v))} options={decks.map((d, i) => ({ value: String(i), label: d.title }))} /></div>}
      {g.options.map((o) => o.type === 'schalter' ? <Toggle key={o.key} checked={opts[o.key]} onChange={(v) => setOpts({ ...opts, [o.key]: v })}>{o.label}</Toggle> : <div key={o.key} className="feld"><span>{o.label}</span>{o.values!.length > 5 ? <Select label={o.label} value={opts[o.key]} onChange={(v) => setOpts({ ...opts, [o.key]: v })} options={o.values!} /> : <Segmented label={o.label} value={opts[o.key]} onChange={(v) => setOpts({ ...opts, [o.key]: v })} options={o.values!} />}</div>)}
      {foes && <div className="feld"><span>Stärke der Gegner (HG)</span><div className="reihe"><NumberInput label="HG von" min={0} max={30} value={cr[0]} onChange={(v) => setCr([v, Math.max(v, cr[1])])} /><span>bis</span><NumberInput label="HG bis" min={0} max={30} value={cr[1]} onChange={(v) => setCr([Math.min(v, cr[0]), v])} /></div></div>}
      <Field label="Name"><TextInput value={title} onChange={setName} /></Field>
      <Field label="Zahl der Karte" hint="Gleiche Zahl, gleiche Karte. So findest Du sie wieder."><NumberInput plain className="ke-zahl" label="Zahl der Karte" min={1} max={999_999} value={seed} onChange={(v) => setSeed(Math.round(v))} /></Field>
    </div>
      <footer><Button variant="haupt" size="gross" icon={TableIcon} disabled={busy} onClick={() => take('spieltisch')}>{busy ? 'Wird gezeichnet' : 'Auf den Spieltisch'}</Button><Button icon={PenIcon} disabled={busy} onClick={() => take('karteneditor')}>Im Editor ausarbeiten</Button></footer>
    </aside>
  </div>;
}
