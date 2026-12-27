import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import Notes from '~icons/game-icons/musical-notes'; import Off from '~icons/lucide/volume-x'; import Voice from '~icons/lucide/mic'; import Save from '~icons/lucide/save'; import Keys from '~icons/lucide/keyboard'; import Plus from '~icons/lucide/plus'; import Next from '~icons/lucide/skip-forward'; import Play from '~icons/lucide/play';
import { createEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, Modal, Page, PageHead, Panel, Select, Slider, Tabs } from '@/ui';
import { Automatik } from './Automatik';
import { AMBIENCE, BOARD_DEFAULT, BOARD_KEYS, CHANNELS, CREDITS, EFFECTS, PLATES, effectById } from './catalog';
import { MAX_LAYERS, RECORDINGS, advance, inPlaylist, layerName, level, playAtmosphere, playFx, playMusic, setDuck, setLayer, setLevel, setMuted, stopAll, useKlang, wake } from './engine';
import { Eigene } from './Eigene';
import { FX_ICONS, iconFor } from './icons';
import { Landscape } from './Art';
import { Playlists } from './Playlists';
import { Rad } from './Rad';
import './klang.css';

const TABS = [{ value: 'pult', label: 'Klangpult' }, { value: 'eigene', label: 'Eigene Klänge' }, { value: 'listen', label: 'Playlists' }, { value: 'automatik', label: 'Automatik' }, { value: 'nachweise', label: 'Nachweise' }] as const;
type Tab = (typeof TABS)[number]['value'];
const v = (o: Record<string, string | number>) => o as CSSProperties;

export default function View({ id, query }: ModuleViewProps) {
  const s = useKlang(), entity = useEntity(id), wish = query.get('ansicht') as Tab | null;
  const tab: Tab = id ? (entity?.kind === 'playlist' ? 'listen' : entity?.data.type === 'stimmung' ? 'automatik' : 'eigene') : wish && TABS.some((t) => t.value === wish) ? wish : 'pult';
  const on = !!s.music || s.layers.length > 0;
  return <Page className="kl">
    <PageHead title="Musik & Klang" icon={Notes} lead="Ein Tipp auf eine Szene stimmt Musik, Umgebung und Pegel ab." actions={<>
      {s.status === 'wartet' && <Button variant="haupt" icon={Play} onClick={wake}>Ton aktivieren</Button>}
      {inPlaylist() && <Button icon={Next} onClick={() => void advance(1)}>Nächstes Stück</Button>}
      <Button icon={Voice} pressed={s.ducked} onClick={() => setDuck(!s.ducked)}>Leiser zum Vorlesen</Button><Button icon={Off} disabled={!on} onClick={stopAll}>Alles aus</Button></>} />
    <Tabs value={tab} tabs={[...TABS]} onChange={(t) => navigate(`m/klang${t === 'pult' ? '' : `?ansicht=${t}`}`)} />
    {!RECORDINGS && tab === 'pult' && <p className="kl-hinweis">In der Einzeldatei fehlen die eingebauten Aufnahmen, die gibt es nur in der Web-Fassung. Hier spielt das Klangpult selbst erzeugte Musik und Geräusche, eigene Dateien kannst du wie gewohnt hinzufügen. <a href="#/m/klang?ansicht=eigene">Eigene Klänge</a></p>}
    {tab === 'pult' ? <Pult /> : tab === 'eigene' ? <Eigene openId={id} /> : tab === 'listen' ? <Playlists openId={id} /> : tab === 'automatik' ? <Automatik openId={id} /> : <Nachweise />}
  </Page>;
}

function Pult() {
  const s = useKlang(), campaign = useCampaignId();
  const own = (useEntities('sound', { filter: (e) => e.data.type === 'stimmung' }) ?? []) as Entity<'sound'>[];
  const layerKey = (l: { id: string }[]) => l.map((x) => x.id).sort().join();
  const playing = (p: { music?: string | null; layers?: { id: string }[]; id: string }) => s.music?.id === (p.music ?? undefined) && layerKey(s.layers) === layerKey(p.layers ?? []);
  const keep = async () => {
    const base = [s.music?.title, ...s.layers.map((l) => layerName(l.id))].filter(Boolean).slice(0, 2).join(' und ');
    const e = await createEntity('sound', { name: base || 'Stimmung', campaignId: campaign, data: { type: 'stimmung', music: s.music?.id ?? null, musicLevel: s.musicLevel, layers: s.layers, placeIds: [], sceneIds: [] } });
    toast(`„${e.name}“ gespeichert.`, { tone: 'gut', action: { label: 'Benennen und zuweisen', run: () => navigate(`m/klang/${e.id}`) } });
  };
  return <>
    <div className="kl-oben"><Rad />
      <div className="kl-szenen">
        {own.length > 0 && <div className="kl-eigene-szenen">{own.map((e) => <Button key={e.id} size="klein" icon={iconFor(e.data.music ?? e.data.layers?.[0]?.id ?? '')} pressed={playing({ ...e.data, id: e.id })} onClick={() => void playMusic(e.id)}>{e.name}</Button>)}</div>}
        <div className="kl-platten">{PLATES.map((p) => { const an = playing(p); return <button type="button" key={p.id} className="kl-platte" aria-pressed={an} style={v({ '--f': `var(--kl-${p.mood})` })} onClick={() => (an ? stopAll() : void playAtmosphere(p))}><Landscape kind={p.art} /><b>{p.name}</b></button>; })}</div>
      </div></div>
    <div className="kl-mitte"><Kolben onSave={keep} canSave={!!campaign && (!!s.music || s.layers.length > 0)} /><Regler /></div>
    <Tasten />
  </>;
}

/** Flasks: the liquid is the volume. Drag inside the glass, tap the name to switch. */
function Kolben({ onSave, canSave }: { onSave: () => void; canSave: boolean }) {
  const s = useKlang(), own = (useEntities('sound', { filter: (e) => e.data.type === 'datei' && e.data.channel === 'umgebung' && !e.data.slot }) ?? []) as Entity<'sound'>[], memory = useRef<Record<string, number>>({});
  const all = [...AMBIENCE, ...own.slice(0, 40).map((e) => ({ id: e.id, name: e.name, hint: 'Eigene Datei', color: 'var(--text-2)' }))];
  return <Panel title="Umgebung" className="kl-kolbenbrett" actions={<><span className="leise">{s.layers.length} von {MAX_LAYERS}</span><Button size="klein" icon={Save} disabled={!canSave} title={canSave ? undefined : 'Erst etwas spielen lassen'} onClick={onSave}>Stimmung speichern</Button></>}>
    <div className="kl-regal">{all.map((a) => { const now = s.layers.find((l) => l.id === a.id)?.volume ?? 0, I = iconFor(a.id), put = (x: number) => { if (x > 0) memory.current[a.id] = x; setLayer(a.id, x); }; return <div key={a.id} className={`kl-kolben${now ? ' an' : ''}`} style={v({ '--f': a.color, '--h': now })}>
      <div className="kl-glas"><svg viewBox="0 0 80 120" aria-hidden><clipPath id={`k-${a.id}`}><path d="M32 6V42L10 92Q4 114 24 114H56Q76 114 70 92L48 42V6Z" /></clipPath><g clipPath={`url(#k-${a.id})`}><rect width="80" height="120" className="leer-glas" /><g className="saft"><path d="M-80 114q10-5 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0V240H-80Z" />{now > 0 && [22, 38, 54].map((x, i) => <circle key={x} cx={x} cy={150} r={2 + i} className="blase" style={{ animationDelay: `${-i * 0.9}s` }} />)}</g></g><path d="M32 6V42L10 92Q4 114 24 114H56Q76 114 70 92L48 42V6M28 6H52" className="glas" /><path d="M38 48L20 90" className="glanz" /></svg><I aria-hidden />
        <input type="range" min={0} max={1} step={0.01} value={now} aria-label={`${a.name}, Lautstärke`} onChange={(e) => put(Number(e.target.value))} /></div>
      <button type="button" aria-pressed={now > 0} title={a.hint} onClick={() => put(now ? 0 : memory.current[a.id] ?? 0.65)}>{a.name}</button></div>; })}</div>
  </Panel>;
}

function Regler() {
  const s = useKlang(), bars = useRef<Record<string, HTMLElement | null>>({});
  useEffect(() => { let raf = 0; const shown: Record<string, number> = {}; const f = () => { raf = requestAnimationFrame(f); for (const c of CHANNELS) { const x = level(c.id); shown[c.id] = Math.max(x, (shown[c.id] ?? 0) * 0.93); const el = bars.current[c.id]; if (el) el.style.transform = `scaleX(${shown[c.id].toFixed(3)})`; } }; f(); return () => cancelAnimationFrame(raf); }, []);
  return <Panel title="Pegel" className="kl-regler" actions={<Button size="klein" icon={Off} pressed={s.muted} onClick={() => setMuted(!s.muted)}>Stumm</Button>}>
    {CHANNELS.map((c) => <div key={c.id} className={`kl-kanal ${c.id}`}><span>{c.name}</span><Slider label={`${c.name}, Lautstärke`} min={0} max={1} step={0.01} value={s.levels[c.id]} onChange={(x) => setLevel(c.id, x)} /><output>{Math.round(s.levels[c.id] * 100)}</output><i className="kl-pegel"><i ref={(el) => { bars.current[c.id] = el; }} /></i></div>)}
  </Panel>;
}

function Tasten() {
  const campaign = useCampaignId(), [board, setBoard] = useSetting<string[]>(`klang:tasten:${campaign ?? 'alle'}`, BOARD_DEFAULT), hit = useKlang((s) => s.hit), [edit, setEdit] = useState<number | null>(null), [assign, setAssign] = useState(false);
  const own = (useEntities('sound', { filter: (e) => e.data.type === 'datei' && (e.data.channel === 'effekt' || e.data.channel === 'stimme') }) ?? []) as Entity<'sound'>[], [flash, setFlash] = useState<string | null>(null);
  const name = (id: string) => effectById(id)?.name ?? own.find((e) => e.id === id)?.name, ref = useRef(board); ref.current = board;
  useEffect(() => { if (!hit) return; setFlash(hit.id); const t = setTimeout(() => setFlash(null), 380); return () => clearTimeout(t); }, [hit]);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input:not([type=range]), textarea, select, [role=dialog], [contenteditable]')) return; const i = BOARD_KEYS.indexOf(e.key.toUpperCase()); if (i >= 0 && ref.current[i]) { e.stopImmediatePropagation(); e.preventDefault(); playFx(ref.current[i]); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  const options = useMemo(() => [...own.map((e) => ({ value: e.id, label: `${e.name} (eigen)` })), ...EFFECTS.map((e) => ({ value: e.id, label: e.name }))], [own]);
  return <Panel title="Effekte" className="kl-brett" actions={<><span className="leise kl-tastenhinweis">Tasten 1 bis 8 und Q bis I</span><Button size="klein" icon={Keys} pressed={assign} onClick={() => setAssign(!assign)}>Tasten belegen</Button></>}>
    <div className="kl-tasten">{BOARD_KEYS.map((k, i) => { const id = board[i], n = id && name(id), I = n ? FX_ICONS[id] ?? Notes : Plus; return <button type="button" key={k} className={`kl-taste${flash && flash === id ? ' hell' : ''}${assign ? ' belegen' : ''}`} onClick={() => (assign || !n ? setEdit(i) : playFx(id))}><kbd>{k}</kbd><I aria-hidden /><span>{n || 'Belegen'}</span></button>; })}</div>
    {edit !== null && <Modal title={`Taste ${BOARD_KEYS[edit]} belegen`} width={440} onClose={() => setEdit(null)} footer={<><Button onClick={() => board[edit] && playFx(board[edit])} icon={Play}>Anhören</Button><Button variant="haupt" onClick={() => setEdit(null)}>Fertig</Button></>}>
      <div className="stapel"><Select label="Klang" value={name(board[edit]) ? board[edit] : ''} empty="Leer" options={options} onChange={(x) => { const next = BOARD_KEYS.map((_, i) => board[i] ?? ''); next[edit] = x; setBoard(next); if (x) playFx(x); }} /><p className="leise">Eigene Geräusche fügst du unter „Eigene Klänge“ hinzu.</p></div></Modal>}
  </Panel>;
}

function Nachweise() {
  return <div className="kl-nachweise"><Panel title="Musik"><p>Fünf Stücke von <a href="https://incompetech.com" target="_blank" rel="noreferrer">Kevin MacLeod (incompetech.com)</a>, Lizenz <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">Creative Commons Namensnennung 4.0</a>, für die App verkleinert.</p><ul>{CREDITS.music.map((m) => <li key={m.title}>„{m.title}“, Stimmung {m.mood}</li>)}</ul><p>Reise, Boss, Sieg und Ruhe komponiert und spielt die App selbst.</p></Panel>
    <Panel title="Geräusche"><p>Aufnahmen von freesound.org, gemeinfrei (CC0). Alles Übrige erzeugt die App selbst.</p><div className="rollt"><table className="liste"><tbody>{CREDITS.sounds.map(([use, title, by, no]) => <tr key={no}><td>{use}</td><td><a href={`https://freesound.org/s/${no}/`} target="_blank" rel="noreferrer">{title}</a></td><td>{by}</td></tr>)}</tbody></table></div></Panel></div>;
}
