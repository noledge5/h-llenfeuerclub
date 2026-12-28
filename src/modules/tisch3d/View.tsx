import { useEffect, useMemo, useRef, useState } from 'react';
import { saveAsset } from '@/core/assets';
import { db } from '@/core/db';
import { useCampaignId, useEntities, useEntity, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import type { Entity, Id, Token } from '@/core/types';
import { hasWebgl } from '@/core/webgl';
import { toast } from '@/core/store';
import { assetUrl } from '@/core/assets';
import { useReducedMotion } from '@/modules/effekte/layer';
import { SIDE } from '@/modules/spieltisch/zeichnen';
import { Button, EmptyState, EntityImage, EntityRow, LinkButton, Page, PageHead, SearchInput, Segmented, Select } from '@/ui';
import CubeIcon from '~icons/lucide/box';
import DownIcon from '~icons/lucide/download';
import CameraIcon from '~icons/lucide/camera';
import UpIcon from '~icons/lucide/upload';
import BinIcon from '~icons/lucide/trash-2';
import Icon from '~icons/game-icons/3d-meeple';
import { Drehteller } from './drehteller';
import { type Finish, FINISHES } from './figur';
import { miniFor, MODELS } from './gestalten';
import { readModel } from './mini';
import './tisch3d.css';

const KINDS = ['character', 'figure', 'npc', 'monster'] as const;
const SIZES: { value: string; label: string }[] = [{ value: '28', label: '28 mm, üblich am Tisch' }, { value: '32', label: '32 mm, etwas größer' }, { value: '54', label: '54 mm, zum Bemalen' }, { value: '75', label: '75 mm, für die Vitrine' }];
const tokenOf = (e: Entity<any>): Token => ({ id: e.id, name: e.name, x: 0, y: 0, size: 1, entityId: e.id, figureId: e.kind === 'figure' ? e.id : e.data.figureId, image: null, side: e.kind === 'monster' ? 'gegner' : e.kind === 'npc' ? 'neutral' : 'held' });
const save = (b: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const fileName = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Miniatur';

export default function View({ id }: ModuleViewProps) {
  const campaign = useCampaignId(), all = useEntities(KINDS as any, { scope: 'kampagne' }) as Entity<any>[] | undefined, maps = useEntities('map', { scope: 'kampagne', sort: (a, b) => b.updatedAt - a.updatedAt });
  const party = (useEntity<'campaign'>(campaign)?.data.party ?? []) as Id[], [q, setQ] = useState('');
  const list = useMemo(() => { const n = q.trim().toLowerCase(), rank = (e: Entity<any>) => (party.includes(e.id) ? 0 : KINDS.indexOf(e.kind as any) + 1); const worn = new Set((all ?? []).filter((e) => e.kind !== 'figure').map((e) => e.data.figureId)); return (all ?? []).filter((e) => !(e.kind === 'figure' && worn.has(e.id))).filter((e) => !n || e.name.toLowerCase().includes(n)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'de')); }, [all, q, party.join()]);
  const chosen = all?.find((e) => e.id === id) ?? list[0];
  if (!hasWebgl()) return <Page><PageHead title="3D-Tisch" icon={Icon} /><EmptyState icon={CubeIcon} title="Dieser Browser zeichnet kein 3D">Schalte in den Einstellungen des Browsers die Hardwarebeschleunigung ein oder nimm einen anderen Browser. Der flache Spieltisch kann alles, was du zum Spielen brauchst.</EmptyState></Page>;
  const enter = async (map: Id) => { await db.kv.put({ key: 'tisch3d:an', value: true } as any); navigate(`m/spieltisch/${map}`); };
  return <Page className="t3-seite">
    <PageHead title="3D-Tisch" icon={Icon} lead="Jede Karte steht auch im Raum. Hier siehst du die Miniaturen dazu." />
    <div className="t3-raum">
      {chosen ? <Vitrine key={chosen.id} e={chosen} /> : <div className="t3-vitrine leer-da" />}
      <aside className="t3-auswahl"><SearchInput value={q} onChange={setQ} placeholder="Figur suchen" />
        <div className="t3-liste">{list.slice(0, 80).map((e) => <EntityRow key={e.id} entity={e} active={e.id === chosen?.id} onClick={() => navigate(`m/tisch3d/${e.id}`, true)} />)}{list.length > 80 && <p className="leise">{list.length - 80} weitere findest du über die Suche.</p>}{all && !list.length && <p className="leise">Keine Figur heißt so.</p>}</div></aside>
    </div>
    <h2>Karten im Raum</h2>
    {maps && !maps.length ? <EmptyState title="Noch keine Karte" action={<LinkButton href="#/m/karteneditor">Karte erzeugen</LinkButton>}>Der Karteneditor würfelt dir in Sekunden einen Dungeon, eine Stadt oder eine ganze Welt.</EmptyState>
      : <div className="t3-karten">{maps?.slice(0, 12).map((m) => <button key={m.id} type="button" onClick={() => void enter(m.id)}><EntityImage entity={m} size="100%" /><b>{m.name}</b></button>)}</div>}
  </Page>;
}

function Vitrine({ e }: { e: Entity<any> }) {
  const host = useRef<HTMLDivElement>(null), plate = useRef<Drehteller | null>(null), input = useRef<HTMLInputElement>(null), calm = useReducedMotion();
  const [finish, setFinish] = useState<Finish>('bemalt'), [size, setSize] = useSetting('tisch3d:druck', '32'), [models, setModels] = useSetting<Record<Id, Id>>(MODELS, {}), own = models[e.id], [busy, setBusy] = useState(false), [cast, setCast] = useState(false);
  useEffect(() => { try { plate.current = new Drehteller(host.current!, calm); } catch { /* the page itself says that 3D is missing */ } if (import.meta.env.DEV) (window as any).__teller = plate.current; return () => { plate.current?.destroy(); plate.current = null; }; }, [calm]);
  useEffect(() => { let on = true; setCast(false); const t = tokenOf(e); void miniFor(t, assetUrl).then((s) => plate.current?.show(s, SIDE[t.side])).then(() => { if (on) setCast(true); }).catch(() => { if (on) toast('Diese Miniatur lässt sich nicht aufstellen.', { tone: 'gefahr' }); }); return () => { on = false; }; }, [e.id, e.updatedAt, own, calm]);
  useEffect(() => plate.current?.dress(finish), [finish]);
  const load = async (f?: File) => {
    if (!f) return; if (!/\.(stl|glb|gltf)$/i.test(f.name)) { toast('Bitte eine Datei mit der Endung .stl oder .glb.', { tone: 'gefahr' }); return; } setBusy(true);
    try { await readModel(f, f.name); const a = await saveAsset(new File([f], f.name, { type: /\.stl$/i.test(f.name) ? 'model/stl' : 'model/gltf-binary' }), { folder: '3D-Modelle', tags: ['Miniatur'] }); setModels({ ...models, [e.id]: a.id }); toast(`${e.name} trägt jetzt dein Modell.`, { tone: 'gut' }); } catch (x) { console.warn(x); toast('Diese Datei lässt sich nicht als Körper lesen. Speichere sie als STL oder als GLB in einer einzigen Datei.', { tone: 'gefahr' }); } finally { setBusy(false); }
  };
  const print = async () => { setBusy(true); try { const b = await plate.current?.stl(Number(size)); if (b) save(new Blob([b], { type: 'model/stl' }), `${fileName(e.name)}-${size}mm.stl`); } finally { setBusy(false); } };
  return <section className="t3-vitrine" aria-label={`Miniatur: ${e.name}`}>
    <div className="t3-buehne" ref={host} role="img" aria-label={`${e.name} auf dem Drehteller`} data-fertig={cast || undefined} /><h2>{e.name}</h2>
    <div className="t3-taten">
      <Segmented label="Ausführung" value={finish} onChange={setFinish} options={FINISHES.map((f) => ({ value: f.id, label: f.name }))} />
      <div className="reihe"><Button icon={CameraIcon} onClick={() => void plate.current?.photo().then((b) => b && save(b, `${fileName(e.name)}.png`))}>Bild speichern</Button>
        <Button icon={UpIcon} disabled={busy} onClick={() => input.current?.click()}>{own ? 'Anderes Modell' : 'Eigenes Modell'}</Button>{own && <Button icon={BinIcon} onClick={() => { const { [e.id]: _, ...rest } = models; setModels(rest); }}>Modell abnehmen</Button>}
        <input ref={input} type="file" accept=".stl,.glb,.gltf" hidden onChange={(x) => { const f = x.target.files?.[0]; x.target.value = ''; void load(f); }} /></div>
      <div className="reihe t3-druck"><Select label="Größe für den Druck" value={size} onChange={setSize} options={SIZES} /><Button icon={DownIcon} disabled={busy || !cast} onClick={() => void print()}>STL für den 3D-Drucker</Button></div>
      <p className="leise">Die Miniaturen sind flach gewölbt wie alte Zinnfiguren und stehen auf ihrem Sockel. Schau die Datei vor dem Druck im Programm deines Druckers an.</p>
    </div>
  </section>;
}
