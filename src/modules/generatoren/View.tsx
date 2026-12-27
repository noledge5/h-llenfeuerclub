import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import type { ModuleViewProps } from '@/core/registry';
import { useCampaignId, useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Kind } from '@/core/types';
import { Button, IconButton, SearchInput, Select, Tabs } from '@/ui';
import Ball from '~icons/game-icons/crystal-ball';
import Table from '~icons/game-icons/scroll-quill';
import CopyIcon from '~icons/lucide/copy';
import Lock from '~icons/lucide/lock';
import LockOpen from '~icons/lucide/lock-open';
import Redo from '~icons/lucide/refresh-cw';
import Save from '~icons/lucide/save';
import Screen from '~icons/lucide/monitor';
import Star from '~icons/lucide/star';
import EyeOff from '~icons/lucide/eye-off';
import ArrowLeft from '~icons/lucide/arrow-left';
import type { GenResult, Vars } from './engine';
import { GEN_ICON, GROUP_COLOR } from './icons';
import { GENERATORS, GROUPS, metaOf } from './meta';
import { OwnTables } from './OwnTables';
import { defaults, runGenerator } from './run';
import { saveKinds, saveLabel, saveResult, showResult } from './save';
import './generatoren.css';

/** Results of this session, newest first. Lives as long as the page. */
let history: GenResult[] = [];

export default function View({ id, query }: ModuleViewProps) {
  const [mode, setMode] = useState<'orakel' | 'tabellen'>(id || query.get('ansicht') === 'tabellen' ? 'tabellen' : 'orakel');
  useEffect(() => { if (id) setMode('tabellen'); else if (query.get('g')) setMode('orakel'); }, [id, query]);
  return <div className="seite zufall">
    <Tabs value={mode} onChange={(m) => { setMode(m); navigate(m === 'tabellen' ? 'm/generatoren?ansicht=tabellen' : 'm/generatoren', true); }} tabs={[{ value: 'orakel', label: 'Orakel', icon: Ball }, { value: 'tabellen', label: 'Eigene Tabellen', icon: Table }]} />
    {mode === 'orakel' ? <Oracle start={query.get('g')} /> : <OwnTables id={id} />}
  </div>;
}

function Oracle({ start }: { start: string | null }) {
  const campaign = useCampaignId();
  const [last, setLast] = useSetting('zufall-letzter', 'taverne');
  const [favs, setFavs] = useSetting<string[]>('zufall-favoriten', []);
  const [picked, setPicked] = useState<string | null>(start && metaOf(start) ? start : null);
  const gen = picked ?? (metaOf(last) ? last : GENERATORS[0].id), meta = metaOf(gen)!;
  const [opts, setOpts] = useState<Record<string, Vars>>({});
  const [result, setResult] = useState<GenResult | null>(null);
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [spin, setSpin] = useState(0);
  const [open, setOpen] = useState(!!start);
  const [q, setQ] = useState('');
  const [as, setAs] = useState<Kind | null>(null);
  const machine = useRef<HTMLDivElement>(null);
  const Icon = GEN_ICON[gen];
  const values = { ...defaults(gen), ...opts[gen] };

  useEffect(() => { if (start && metaOf(start)) { setPicked(start); setOpen(true); } }, [start]);
  const roll = async (g = gen, o: { keep?: Set<string>; prev?: GenResult | null; opts?: Vars } = {}) => {
    const k = o.keep ?? (g === gen ? keep : new Set<string>()), prev = o.prev === undefined ? result : o.prev;
    const r = await runGenerator(g, o.opts ?? { ...defaults(g), ...opts[g] }, k.size && prev?.gen === g ? { prev, keep: k } : {});
    setResult(r); setSpin((n) => n + 1); setAs(null);
    history = [r, ...history.filter((h) => h !== prev || !k.size)].slice(0, 30);
    sound.sfx('wuerfel');
  };
  useEffect(() => { setKeep(new Set()); void roll(gen, { keep: new Set(), prev: null }); if (picked) setLast(picked); }, [gen]);
  const choose = (g: string) => { setPicked(g); setOpen(true); machine.current?.scrollTo({ top: 0 }); if (g === gen) void roll(g); };
  const lock = (k: string) => setKeep((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const reroll = (k: string) => { if (!result) return; void roll(gen, { keep: new Set(result.parts.map((p) => p.k).filter((x) => x !== k)), prev: result }); };
  const shown = useMemo(() => GENERATORS.filter((g) => g.title.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const kinds = saveKinds(gen), kind = as ?? kinds[0];
  const color = GROUP_COLOR[meta.group];

  return <div className={`zufall-raum${open ? ' offen' : ''}`}>
    <nav className="zufall-wahl" aria-label="Generatoren">
      <SearchInput value={q} onChange={setQ} placeholder="Generator suchen" />
      {favs.some((f) => shown.some((g) => g.id === f)) && <Group title="Favoriten" list={shown.filter((g) => favs.includes(g.id))} gen={gen} choose={choose} />}
      {GROUPS.map((g) => <Group key={g} title={g} color={GROUP_COLOR[g]} list={shown.filter((x) => x.group === g)} gen={gen} choose={choose} />)}
      {!shown.length && <p className="leise">Kein Generator heißt so. Unter „Eigene Tabellen“ baust du dir einen.</p>}
    </nav>

    <section className="zufall-maschine" style={{ '--bereich': color } as CSSProperties} aria-label={meta.title}>
      <Gear className="zufall-rad links" key={`l${spin}`} /><Gear className="zufall-rad rechts" key={`r${spin}`} />
      <header className="zufall-giebel">
        <Button className="zufall-zurueck" variant="geist" size="klein" icon={ArrowLeft} onClick={() => setOpen(false)}>Alle</Button>
        <span className="zufall-auge"><Icon aria-hidden /></span>
        <div><h1>{meta.title}</h1>
          <div className="reihe zufall-regler">{meta.options?.map((o) => <label key={o.key}><span>{o.label}</span><Select label={o.label} value={String(values[o.key])} options={o.values} onChange={(v) => { const next = { ...values, [o.key]: v }; setOpts((x) => ({ ...x, [gen]: next })); void roll(gen, { opts: next }); }} /></label>)}</div>
        </div>
        <IconButton icon={Star} label={favs.includes(gen) ? 'Favorit entfernen' : 'Als Favorit merken'} pressed={favs.includes(gen)} onClick={() => setFavs(favs.includes(gen) ? favs.filter((f) => f !== gen) : [...favs, gen])} />
      </header>

      <div className="zufall-kern" ref={machine}>
        {result && <h2 className="zufall-titel" key={`t${spin}`}>{result.name}</h2>}
        <div className="zufall-trommeln">
          {result?.parts.map((p, i) => <div key={p.k} className={`zufall-trommel${p.secret ? ' geheimfach' : ''}${keep.has(p.k) ? ' fest' : ''}`}>
            <button type="button" className="zufall-riegel" aria-pressed={keep.has(p.k)} aria-label={`${p.label} ${keep.has(p.k) ? 'lösen' : 'festhalten'}`} title={keep.has(p.k) ? 'Lösen' : 'Festhalten'} onClick={() => lock(p.k)}>{keep.has(p.k) ? <Lock aria-hidden /> : <LockOpen aria-hidden />}</button>
            <div className="zufall-fenster"><div className={keep.has(p.k) ? '' : 'dreht'} key={keep.has(p.k) ? 'fest' : p.text} style={{ '--i': i } as CSSProperties}><span className="zufall-etikett">{p.label}{p.secret && <em><EyeOff aria-hidden /> nur für dich</em>}</span><p>{p.text}</p></div></div>
            <button type="button" className="zufall-neu" aria-label={`${p.label} neu drehen`} title="Nur diese Walze drehen" onClick={() => reroll(p.k)}><Redo aria-hidden /></button>
          </div>)}
        </div>
      </div>

      <footer className="zufall-pult">
        <div className="reihe zufall-ablage">
          {result && <><Select className="zufall-als" label="Speichern als" value={kind} onChange={setAs} options={kinds.map((k) => ({ value: k, label: `als ${saveLabel(k)}` }))} />
            <Button icon={Save} onClick={() => void saveResult(result, kind, campaign)}>Speichern</Button>
            {meta.show && <Button icon={Screen} onClick={() => void showResult(result, campaign)}>Zeigen</Button>}
            <IconButton icon={CopyIcon} label="Text kopieren" onClick={() => { void navigator.clipboard?.writeText(`${result.name}\n\n${result.parts.map((p) => `${p.label}: ${p.text}`).join('\n')}`).then(() => toast('Text kopiert', { tone: 'gut' })); }} /></>}
        </div>
        <button type="button" className="zufall-wurf" onClick={() => void roll()}><D20 key={spin} /><span>Würfeln</span></button>
      </footer>
    </section>

    {history.length > 1 && <section className="zufall-verlauf" aria-label="Verlauf dieser Sitzung">
      <h3>Schon gezogen</h3>
      <div>{history.map((h, i) => { const I = GEN_ICON[h.gen]; return <button type="button" key={h.seed + i} className={h === result ? 'an' : ''} style={{ '--bereich': GROUP_COLOR[metaOf(h.gen)!.group] } as CSSProperties} onClick={() => { setPicked(h.gen); setTimeout(() => { setKeep(new Set()); setResult(h); setSpin((n) => n + 1); }, 60); }}><I aria-hidden /><b>{h.name}</b><small>{metaOf(h.gen)!.title}</small></button>; })}</div>
    </section>}
  </div>;
}

function Group({ title, list, gen, choose, color }: { title: string; list: typeof GENERATORS; gen: string; choose: (g: string) => void; color?: string }) {
  if (!list.length) return null;
  return <div className="zufall-gruppe" style={color ? ({ '--bereich': color } as CSSProperties) : undefined}><h3>{title}</h3><div>{list.map((g) => { const I = GEN_ICON[g.id]; return <button type="button" key={g.id} aria-current={g.id === gen} onClick={() => choose(g.id)}><I aria-hidden /><span>{g.title}</span></button>; })}</div></div>;
}
function Gear({ className }: { className: string }) {
  const teeth = Array.from({ length: 16 }, (_, i) => <rect key={i} x="-7" y="-100" width="14" height="22" rx="3" transform={`rotate(${i * 22.5})`} />);
  return <svg className={className} viewBox="-104 -104 208 208" aria-hidden><g fill="url(#zufall-bronze)"><defs><linearGradient id="zufall-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#b98a4a" /><stop offset=".5" stopColor="#6d4a22" /><stop offset="1" stopColor="#2f1f10" /></linearGradient></defs>{teeth}<path fillRule="evenodd" d="M0-84a84 84 0 1 1-.1 0zM0-58a58 58 0 1 0 .1 0z" />{[0, 60, 120].map((a) => <rect key={a} x="-6" y="-62" width="12" height="124" transform={`rotate(${a})`} />)}<circle r="17" /></g><circle r="8" fill="#1b162a" /></svg>;
}
export function D20() {
  return <svg className="zufall-d20" viewBox="0 0 100 100" aria-hidden><g fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"><path d="M50 4 90 27v46L50 96 10 73V27z" fill="rgba(255,255,255,.14)" /><path d="M50 24 76 66H24zM50 4v20M90 27 50 24 10 27M90 27 76 66l14 7M10 27l14 39-14 7M24 66l26 30 26-30" /></g></svg>;
}
