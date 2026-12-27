import { useEffect, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { newId, updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { openPlayerWindow, setStage, type StageState } from '@/core/stage';
import type { Entity, Id } from '@/core/types';
import { Button, ConfirmButton, Field, IconButton, ImagePicker, NumberInput, Page, Panel, Select, TextArea, TextInput, Toggle } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Play from '~icons/lucide/play';
import Stop from '~icons/lucide/square';
import Plus from '~icons/lucide/plus';
import Trash from '~icons/lucide/trash';
import Left from '~icons/lucide/arrow-left';
import Right from '~icons/lucide/arrow-right';
import Screen from '~icons/lucide/monitor-up';
import { clearStage, dataOf, trash } from './actions';
import type { CameraMove, SequenceStep } from './types';

const MOVES: { value: CameraMove; label: string }[] = [{ value: 'ruhig', label: 'Steht still' }, { value: 'rein', label: 'Fährt hinein' }, { value: 'raus', label: 'Fährt hinaus' }, { value: 'links', label: 'Schwenkt nach links' }, { value: 'rechts', label: 'Schwenkt nach rechts' }];
const MUSIC = [['', 'Musik läuft weiter'], ['stille', 'Stille'], ['dorf', 'Dorf'], ['reise', 'Reise'], ['staunen', 'Staunen'], ['geheimnis', 'Geheimnis'], ['unheimlich', 'Unheimlich'], ['kampf', 'Kampf'], ['boss', 'Boss'], ['sieg', 'Sieg'], ['ruhe', 'Ruhe']].map(([value, label]) => ({ value, label }));
type Cam = NonNullable<StageState['camera']>;
/** Camera of a still picture: x and y are the point in the middle (0 … 1), zoom 1 = whole picture. */
const CAMS: Record<CameraMove, [Cam, Cam]> = { ruhig: [{ x: .5, y: .5, zoom: 1 }, { x: .5, y: .5, zoom: 1 }], rein: [{ x: .5, y: .5, zoom: 1 }, { x: .5, y: .5, zoom: 1.25 }], raus: [{ x: .5, y: .5, zoom: 1.25 }, { x: .5, y: .5, zoom: 1 }], links: [{ x: .58, y: .5, zoom: 1.2 }, { x: .42, y: .5, zoom: 1.2 }], rechts: [{ x: .42, y: .5, zoom: 1.2 }, { x: .58, y: .5, zoom: 1.2 }] };
const stageOf = (s: SequenceStep, cam: Cam): Partial<StageState> => (s.black && !s.assetId && !s.title && !s.text ? { mode: 'schwarz' } : s.assetId ? { mode: 'bild', assetId: s.assetId, entityId: null, title: s.title || undefined, text: s.text || undefined, camera: cam } : { mode: 'titel', assetId: null, entityId: null, title: s.title || ' ', text: s.text || ' ', camera: null });

export function SequenceEditor({ entity: e }: { entity: Entity<'handout'> }) {
  const steps = dataOf(e).steps ?? [], [sel, setSel] = useState<Id | undefined>(steps[0]?.id), [run, setRun] = useState<number | null>(null), [beamer, setBeamer] = useState(true);
  const lists = useEntities('playlist') ?? [], live = useRef(steps); live.current = steps;
  const cur = run !== null ? steps[run] : steps.find((s) => s.id === sel) ?? steps[0], i = steps.indexOf(cur);
  const save = (f: (s: SequenceStep[]) => SequenceStep[]) => void updateEntity<'handout'>(e.id, (x) => { x.data.steps = f((x.data.steps ?? []) as SequenceStep[]); });
  const set = (p: Partial<SequenceStep>) => save((l) => l.map((s) => (s.id === cur.id ? { ...s, ...p } : s)));
  const move = (by: number) => save((l) => { const n = [...l], a = n.findIndex((s) => s.id === cur.id), b = a + by; if (b < 0 || b >= n.length) return l; [n[a], n[b]] = [n[b], n[a]]; return n; });
  useEffect(() => {
    if (run === null) return;
    const s = live.current[run];
    if (!s) { setRun(null); if (beamer) void clearStage(); return; }
    setSel(s.id);
    if (s.music === 'stille') sound.music(null); else if (s.music) sound.music(s.music);
    let second: any;
    if (beamer) void setStage(stageOf(s, CAMS[s.move][0])).then(() => { if (s.assetId && s.move !== 'ruhig') second = setTimeout(() => void setStage(stageOf(s, CAMS[s.move][1])), 120); });
    const t = setTimeout(() => setRun(run + 1), Math.max(1, s.duration) * 1000);
    return () => { clearTimeout(t); clearTimeout(second); };
  }, [run]);
  const stop = () => { setRun(null); if (beamer) void clearStage(); };
  const add = () => { const s: SequenceStep = { id: newId(), title: '', text: '', duration: 7, move: steps.length % 2 ? 'raus' : 'rein' }; save((l) => [...l, s]); setSel(s.id); };
  return <Page>
    <div className="reihe"><Button variant="geist" icon={Back} onClick={() => navigate('m/handouts?art=sequenzen')}>Sequenzen</Button><div style={{ flex: '1 1 220px', maxWidth: 420 }}><TextInput aria-label="Name der Sequenz" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} /></div>
      <span className="rechts reihe"><Toggle checked={beamer} onChange={setBeamer}>Auf dem Spielerbildschirm</Toggle><IconButton icon={Screen} label="Spielerbildschirm öffnen" onClick={() => openPlayerWindow()} />{run === null ? <Button variant="haupt" icon={Play} disabled={!steps.length} onClick={() => setRun(0)}>Abspielen</Button> : <Button variant="gefahr" icon={Stop} onClick={stop}>Anhalten</Button>}</span></div>
    <div className="hd-kino">{cur ? <Frame key={`${cur.id}${run}`} s={cur} running={run !== null} /> : <div className="hd-leinwand"><p>Noch kein Bild. Füge unten eines hinzu.</p></div>}</div>
    <div className="hd-streifen">{steps.map((s, n) => <button type="button" key={s.id} aria-pressed={s === cur} onClick={() => run === null && setSel(s.id)}><Thumb s={s} /><span>{n + 1}. {s.title || s.text?.slice(0, 24) || (s.black ? 'Schwarz' : 'Bild')}</span><small>{s.duration} s</small></button>)}<button type="button" className="neu" onClick={add}><Plus aria-hidden />Bild anfügen</button></div>
    {cur && run === null && <Panel title={`Bild ${i + 1}`} actions={<span className="reihe"><IconButton size="klein" icon={Left} label="Früher" disabled={i === 0} onClick={() => move(-1)} /><IconButton size="klein" icon={Right} label="Später" disabled={i === steps.length - 1} onClick={() => move(1)} /><ConfirmButton size="klein" icon={Trash} onConfirm={() => { save((l) => l.filter((s) => s.id !== cur.id)); setSel(steps[i ? i - 1 : 1]?.id); }}>Entfernen</ConfirmButton></span>}>
      <div className="hd-schritt" key={cur.id}><ImagePicker value={cur.assetId} onChange={(assetId) => set({ assetId: assetId ?? null })} height={200} />
        <div className="stapel"><Field label="Titel"><TextInput value={cur.title} onChange={(title) => set({ title })} /></Field><Field label="Text"><TextArea rows={3} value={cur.text} onChange={(text) => set({ text })} /></Field>{!cur.assetId && !cur.title && !cur.text && <Toggle checked={cur.black} onChange={(black) => set({ black })}>Schwarzer Bildschirm</Toggle>}</div>
        <div className="stapel"><Field label="Kamera"><Select value={cur.move} onChange={(m) => set({ move: m })} options={MOVES} /></Field><Field label="Musik"><Select value={cur.music ?? ''} onChange={(music) => set({ music })} options={[...MUSIC, ...lists.map((l) => ({ value: l.id, label: l.name }))]} /></Field><div className="reihe"><span>Dauer in Sekunden</span><NumberInput label="Dauer in Sekunden" min={1} max={180} value={cur.duration} onChange={(duration) => set({ duration })} /></div></div></div>
    </Panel>}
    <div className="reihe"><ConfirmButton icon={Trash} onConfirm={() => { void trash(e); navigate('m/handouts?art=sequenzen'); }}>Sequenz löschen</ConfirmButton></div>
  </Page>;
}
function Frame({ s, running }: { s: SequenceStep; running: boolean }) {
  const url = useAssetUrl(s.assetId);
  return <div className="hd-leinwand">{url && <img src={url} alt="" className={`k-${s.move}`} style={{ animationDuration: `${s.duration}s` }} />}<div>{s.title && <h2>{s.title}</h2>}{s.text && <p>{s.text}</p>}</div>{running && <i style={{ animationDuration: `${s.duration}s` }} />}</div>;
}
function Thumb({ s }: { s: SequenceStep }) { const url = useAssetUrl(s.assetId); return <span className="hd-bildchen">{url ? <img src={url} alt="" /> : s.title || ''}</span>; }
